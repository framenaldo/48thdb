// Is the iAM48 timeline on the site keeping up with the app? node scripts/check-timeline.mjs [how many numbers past the newest to ask, default 400] [--no-wait]
// Reads api.48thdb.com/timeline, then asks app.bnk48.com for the numbers after the newest post it holds (and a stretch below it) and lists any
// member posts the site is missing. (The Worker's own walk is described in worker/README.md.)
// Exit 0: nothing missing. Exit 1: posts are missing. Exit 2: too many numbers could not be asked, which proves nothing either way.
// It asks gently (28 Dec 2026): 24 pages at once, each asked a single time, may have slowed the app itself, and three runs in a row ended with
// a third to half of the numbers unanswered. Now four at once; when the app falters it rests, longer each time, and then asks only the
// numbers that were not answered, for as long as BUDGET allows.
const reach = +process.argv.slice(2).find(a => /^\d+$/.test(a)) || 400;
const env = process.env, API = env.CHECK_API || 'https://api.48thdb.com/timeline', APP = env.CHECK_APP || 'https://app.bnk48.com', LIVES = env.CHECK_LIVES || 'https://48thdb.com/data/lives.json';   // the CHECK_ ones are for trying it against a stand-in
const URL_OF = (n, ty) => `${APP}/timeline/content-member-${ty ? 'batch-thankyou' : 'timeline'}/${n}`;   // ty: a Special Thanks has a page of its own
const SEC = +env.CHECK_SECOND || 1000, AT_ONCE = 4, TRIES = 4, REST = [20, 40, 80, 160], ANSWER = 35 * SEC, BUDGET = 25 * 60 * SEC;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = await (await fetch(`${API}?c=${Date.now()}`)).json();
const have = new Set(t.posts.map(p => p.n)), top = Math.max(...have), lo = top - 120;
console.log(`site: ${t.posts.length} posts, newest ${top} (${t.posts[0].m}, ${t.posts[0].at}); walk at ${t.walk && t.walk.max}; checked ${t.checked}`);
let todo = []; for (let n = lo; n <= top + reach; n++) if (!have.has(n)) todo.push({ n, tries: 0 });
const total = todo.length, found = [], gaveUp = [], why = {}, start = Date.now();
// true when the app gave a clear answer (a page, or a 404 on both addresses)
async function probe(q){
  try{
    const r = await fetch(URL_OF(q.n, q.ty), { signal:AbortSignal.timeout(ANSWER), headers:{ 'user-agent':'Mozilla/5.0 (48thDb timeline check)', accept:'text/html' } });
    if(r.status === 404){ await r.text(); if(q.ty) return true; q.ty = true; return probe(q); }   // the ordinary page is settled: a second go asks only the other
    if(!r.ok){ await r.text().catch(() => ''); why[r.status] = (why[r.status] || 0) + 1; return false; }
    const h = await r.text(), m = h.match(/img\.bnk48cdn\.net\/member\/(\d+)\/profile/);
    if(m) found.push({ n:q.n, iam:+m[1], locked:h.indexOf('class="post-card') < 0, ago:((h.match(/post-card-duration">\s*([^<]*?)\s*</) || [])[1] || '') });
    return true;
  }catch(e){ const k = e.name === 'TimeoutError' ? 'no answer' : String(e.message || e).slice(0, 40); why[k] = (why[k] || 0) + 1; return false; }
}
let faltered = 0, rests = 0;
while (todo.length && Date.now() - start < BUDGET) {
  const batch = todo.splice(0, AT_ONCE), ok = await Promise.all(batch.map(probe));
  const bad = batch.filter((q, i) => !ok[i]);
  if (!bad.length) { faltered = 0; continue; }
  for (const q of bad) (++q.tries < TRIES ? todo : gaveUp).push(q);
  await sleep(REST[Math.min(faltered++, REST.length - 1)] * SEC); rests++;
}
const unasked = gaveUp.length + todo.length;
// the Worker keeps only members on its list (data/lives.json, graduates left out), so a page by anyone else is not a miss
const lives = await (await fetch(`${LIVES}?c=${Date.now()}`)).json();
const listed = new Set(Object.values(lives.members || {}).filter(v => v && v.iam && !v.grad).map(v => v.iam));
let missing = found.filter(f => listed.has(f.iam)).sort((a, b) => a.n - b.n);
// a post made in the last few minutes may simply not have been reached by the Worker's walk yet (it runs every minute): give it
// seven minutes and look again, and only what is still missing counts. --no-wait skips that.
if (missing.length && !process.argv.includes('--no-wait')) {
  console.log(`${missing.length} not on the site yet; asking again in 7 minutes…`);
  await sleep(7 * 60 * SEC);
  const t2 = await (await fetch(`${API}?c=${Date.now()}`)).json(), have2 = new Set(t2.posts.map(p => p.n));
  missing = missing.filter(f => !have2.has(f.n));
}
// a member's post that is on the app but not on the site; ones from graduates or accounts not on the list are not kept by the site on purpose
console.log(`asked ${total} numbers (${lo}…${top + reach}) in ${Math.round((Date.now() - start) / 60000)} min: ${missing.length} member page(s) the site does not hold${unasked ? `, ${unasked} could not be asked` : ''}`);
if (rests) console.log(`the app faltered: rested ${rests} time(s); ${JSON.stringify(why)}`);
for (const f of missing) console.log(`  ${f.n}  iAM member ${f.iam}  ${f.locked ? 'locked' : f.ago}`);
if (missing.length) process.exit(1);
if (unasked > total * .2) { console.log('too many numbers could not be asked; the check is inconclusive'); process.exit(2); }
process.exit(0);
