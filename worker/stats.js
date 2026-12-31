/* The site's figures, kept for good (the owner's word, 1 Jan 2027). Cloudflare forgets: Web Analytics after six months (and thins it out after a week),
 * the screens opened (Analytics Engine) after three. So each day of Thailand's is read once it is over and put down as one small row, in the Durable
 * Object of online.js, beside the most at once. Counts only, never who; the owner alone may read them, and no figure goes in this public repo.
 *
 *   GET /stats      the owner's sign-in -> { since, rows:{ <day>:[visits, page views, most at once] }, of:{ all, <year>, <month>: the same shape each } }
 *                   { from, to, visits, views, days:[[day, visits]], hours:[24, page views], pages:[[screen, n]], items:[[member|event|single, id, n]],
 *                     did:[[kind, n]], didFrom:{ kind: day }, refs, countries, devices:[[name, visits]], online:{ n, at, look } | null, tot:{ fav, going, oshi } | null }
 *   GET /stats/ok   anyone -> whether it is being kept, and how many days are; never a figure. Looked at after a deploy
 *
 * Rows in the object: s:<day> { v, n, hn, pg, ref, cc, dev, did, tot, at, f }, i:<day> what was opened [[screen, id, n]], sx { day: { f, w, t, l, b } } which days are
 * done (f: taken again a day later, when the last of it has come in; w: not had yet; t, l: tries, the last one; b: a part of it could not be had), sh what was counted before `cut` from what was still there.
 *
 * What people do is told by the Worker itself as it happens (`did`): a word and no more, into a dataset of its own (did_48thdb), read back with the day. */
const DAY = 864e5, TH = 7 * 36e5, START = '2026-09-21', HITS_FROM = '2026-10-05', PER_RUN = 8, GIVE_UP = 4, ITEMS = ['member', 'event', 'single'];
const thDay = (ms) => new Date(ms + TH).toISOString().slice(0, 10), next = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const begins = (d) => Date.parse(d + 'T00:00:00+07:00'), sql = (ms) => `toDateTime('${new Date(ms).toISOString().slice(0, 19).replace('T', ' ')}')`;
const sumOf = (o) => Object.values(o || {}).reduce((a, n) => a + (Number(n) || 0), 0), add = (o, k, n) => { if (n) o[k] = (o[k] || 0) + n; };
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);

export const DIDS = ['pack', 'game', 'swap', 'give', 'ny', 'cat', 'fav', 'going', 'ck', 'oshi'];
export function did(env, kind) { try { if (env.DID && DIDS.includes(kind)) env.DID.writeDataPoint({ blobs: [kind], indexes: [kind] }); } catch (e) {} }

/* ---------- inside the object ---------- */
export async function statsPart(st, path, request) {
  const say = (x) => Response.json(x), get = (k) => st.get(k);
  if (path === '/s/plan') return say({ sx: (await get('sx')) || {}, sh: (await get('sh')) || null });
  if (path === '/s/put') {
    const { day, row, items, bad } = await request.json(), sx = (await get('sx')) || {}, was = await get('s:' + day);
    if (was && was.tot && !row.tot) row.tot = was.tot;
    sx[day] = { ...(row.f ? { f: 1 } : {}), ...(bad ? { b: 1 } : {}) };
    await st.put({ ['s:' + day]: row, ['i:' + day]: items, sx }); return say({ ok: 1 });
  }
  if (path === '/s/miss') { const { day } = await request.json(), sx = (await get('sx')) || {}; sx[day] = { ...(sx[day] || { w: 1 }), t: ((sx[day] || {}).t || 0) + 1, l: Date.now() }; await st.put({ sx }); return say({ ok: 1 }); }
  if (path === '/s/old') { await st.put({ sh: await request.json() }); return say({ ok: 1 }); }
  if (path === '/s/all') return say(await summed(st));
  return new Response('where', { status: 404 });
}
async function all(st, prefix) { const out = []; for (let last = ''; ;) { const l = await st.list({ prefix, limit: 100, ...(last ? { startAfter: last } : {}) }); for (const [k, v] of l) out.push([k.slice(prefix.length), v]); if (l.size < 100) return out; last = [...l.keys()].pop(); } }
async function summed(st) {
  const sh = (await st.get('sh')) || { days: {} }, S = new Map(await all(st, 's:')), I = new Map(await all(st, 'i:')), H = new Map(await all(st, 'd:')), of = {}, rows = {};
  const days = [...new Set([...S.keys(), ...Object.keys(sh.days)])].filter((d) => S.has(d)).sort();
  for (const d of days) {
    const r = S.get(d), hi = H.get(d); rows[d] = [r.v, r.n, hi ? hi.p : null];
    for (const key of ['all', d.slice(0, 4), d.slice(0, 7)]) {
      const o = of[key] = of[key] || { from: d, visits: 0, views: 0, days: [], hours: Array(24).fill(0), pages: {}, items: {}, did: {}, didFrom: {}, refs: {}, countries: {}, devices: {}, online: null, tot: null };
      o.to = d; o.visits += r.v; o.views += r.n; o.days.push([d, r.v]); (r.hn || []).forEach((n, h) => { o.hours[h] += n; });
      for (const [k, n] of Object.entries(r.pg || {})) add(o.pages, k, n);
      for (const [p, i, n] of I.get(d) || []) add(o.items, p + ' ' + i, n);
      for (const x of [r.did, sh.days[d]]) for (const [k, n] of Object.entries(x || {})) { add(o.did, k, n); if (n && !o.didFrom[k]) o.didFrom[k] = d; }
      for (const [to, l] of [[o.refs, r.ref], [o.countries, r.cc], [o.devices, r.dev]]) for (const [k, n] of l || []) add(to, k, n);
      if (hi && (!o.online || hi.p > o.online.n)) o.online = { n: hi.p, at: hi.at, look: hi.l };
      if (r.tot) o.tot = { ...(o.tot || {}), ...r.tot };
    }
  }
  for (const o of Object.values(of)) {
    const it = Object.entries(o.items).map(([k, n]) => [...k.split(' '), n]).sort((a, b) => b[2] - a[2]); o.items = ITEMS.flatMap((p) => it.filter((x) => x[0] === p).slice(0, 15));
    o.pages = top(o.pages, 200); o.did = top(o.did, 50); o.refs = top(o.refs, 12); o.countries = top(o.countries, 12); o.devices = top(o.devices, 5);
  }
  return { since: days[0] || null, cut: sh.cut || null, rows, of };
}

/* ---------- outside it ---------- */
const box = async (env, path, body) => { const r = await env.ONLINE.get(env.ONLINE.idFromName('site')).fetch('https://online/s/' + path, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) }); if (!r.ok) throw new Error('store ' + r.status); return r.json(); };
const bank = async (env, path, body) => { const r = await env.CARDS.get(env.CARDS.idFromName('bank')).fetch('https://bank/job/' + path, { method: 'POST', headers: { 'x-job': '1' }, body: JSON.stringify(body || {}) }); if (!r.ok) throw new Error('bank ' + r.status); return r.json(); };
const json = async (env, k) => { try { return JSON.parse((await env.IAM.get(k)) || 'null'); } catch (e) { return null; } };

/* one day of Web Analytics: its hours, and where they came from. A day by itself is not thinned out by the asking (live-worker.js, VISITS_WIN_MS) */
async function web(env, day, o) {
  const g = (name, lim, dim) => `${name}: rumPageloadEventsAdaptiveGroups(limit: ${lim}, orderBy: [sum_visits_DESC], filter: { requestHost: $h, datetime_geq: $s, datetime_lt: $e }) { count sum { visits } dimensions { ${dim} } }`;
  const s = begins(day), r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` }, body: JSON.stringify({
    query: `query ($a: String!, $h: String!, $s: Time!, $e: Time!) { viewer { accounts(filter: { accountTag: $a }) { ${g('hours', 30, 'datetimeHour')} ${g('ref', 12, 'refererHost')} ${g('cc', 12, 'countryName')} ${g('dev', 5, 'deviceType')} } } }`,
    variables: { a: o.account, h: o.host, s: new Date(s).toISOString(), e: new Date(s + DAY).toISOString() } }) });
  const d = await r.json(); if (d.errors && d.errors.length) throw new Error('web ' + d.errors[0].message); const a = d.data.viewer.accounts[0]; if (!a) throw new Error('web none');
  const hn = Array(24).fill(0); let v = 0, n = 0; for (const x of a.hours) { v += x.sum.visits; n += x.count; hn[new Date(Date.parse(x.dimensions.datetimeHour) + TH).getUTCHours()] += x.count; }
  const l = (k, dim) => a[k].filter((x) => x.sum.visits > 0).map((x) => [x.dimensions[dim] || '', x.sum.visits]);
  return { v, n, hn, ref: l('ref', 'refererHost'), cc: l('cc', 'countryName'), dev: l('dev', 'deviceType') };
}
const during = (from, to) => `timestamp >= ${sql(from)} AND timestamp < ${sql(to)}`;
async function screens(env, day, o) {
  const s = begins(day), l = await o.sql(env, `SELECT blob1 AS p, blob2 AS i, SUM(_sample_interval) AS n FROM ${o.hits} WHERE ${during(s, s + DAY)} GROUP BY p, i ORDER BY n DESC LIMIT 3000`), pg = {}, items = [];
  for (const { p, i, n } of l) { add(pg, p, Number(n)); if (i && ITEMS.includes(p)) items.push([p, i, Number(n)]); }
  return { pg, items };
}
async function acts(env, day, cut, o) {
  const from = Math.max(begins(day), cut), to = begins(day) + DAY, out = {}; if (from >= to) return out;
  for (const { k, n } of await o.sql(env, `SELECT blob1 AS k, SUM(_sample_interval) AS n FROM did_48thdb WHERE ${during(from, to)} GROUP BY k LIMIT 50`)) if (DIDS.includes(k)) out[k] = Number(n);
  return out;
}
/* what stands at the end of a day: hearts, "going" and oshi there are, not how many were pressed that day */
async function standing(env) {
  let going = 0, cursor; for (let i = 0; i < 10; i++) { const l = await env.IAM.list({ prefix: 'gs:', cursor }); for (let j = 0; j < l.keys.length; j += 20) for (const x of await Promise.all(l.keys.slice(j, j + 20).map((k) => json(env, k.name)))) going += (x || []).length; if (l.list_complete) break; cursor = l.cursor; }
  return { fav: sumOf(await json(env, 'fvc')), going, oshi: sumOf(await json(env, 'osc')) };
}
/* what people did before anyone counted, from what was still there on the first day: packs opened by the day (the bank's `use`; a link's packs are left out, it notes
   cards and not packs), the New Year boxes so far, the readers' own swaps and gifts, a page of them at a time, and the days checked in on */
async function before(env, sh) {
  if (!sh) {
    const u = await bank(env, 'use'), days = {}; for (const [d, o] of Object.entries(u.d || {})) { let n = 0; for (const [k, x] of Object.entries(o)) if (k !== 'gift') n += k === 'wk' ? x / 5 : x; if (n) days[d] = { pack: Math.round(n) }; }
    if (u.ny) (days[thDay(u.now)] = days[thDay(u.now)] || {}).ny = u.ny;
    return box(env, 'old', { cut: u.now, days, half: {}, step: 'hs', after: '' });
  }
  if (sh.step === 'hs') for (let i = 0; i < 8 && sh.step === 'hs'; i++) {
    const r = await bank(env, 'swaps', { after: sh.after, cut: sh.cut }); for (const [d, x] of Object.entries(r.d)) { const o = sh.half[d] = sh.half[d] || {}; add(o, 'swap', x.swap); add(o, 'give', x.give); }
    delete sh.err; sh.after = r.last; if (!r.last) { for (const [d, x] of Object.entries(sh.half)) { const o = sh.days[d] = sh.days[d] || {}; if (x.swap) o.swap = Math.round(x.swap / 2); if (x.give) o.give = x.give; } delete sh.half; delete sh.after; sh.step = 'ck'; }   // a swap is in both readers' lists
    await box(env, 'old', sh);
  }
  else if (sh.step === 'ck') {
    const seen = new Set(), names = async (prefix, f) => { let cursor; do { const l = await env.IAM.list({ prefix, cursor }); await f(l.keys.map((k) => k.name)); cursor = l.list_complete ? '' : l.cursor; } while (cursor); };
    if ((sh.tries = (sh.tries || 0) + 1) > 4) sh.step = 'done'; await box(env, 'old', sh); if (sh.step === 'done') return;   // tried and never managed: gone on without them
    await names('ckd:', (l) => { for (const n of l) seen.add(n.slice(4)); });
    await names('ck:', async (l) => { for (let i = 0; i < l.length; i += 40) await Promise.all(l.slice(i, i + 40).map(async (n) => { const t = Number(await env.IAM.get(n)); if (t) seen.add(n.split(':').pop() + ':' + thDay(t)); })); });
    const by = {}; for (const x of seen) { const d = x.slice(-10); if (begins(d) < sh.cut && d >= START) add(by, d, 1); }
    for (const [d, n] of Object.entries(by)) (sh.days[d] = sh.days[d] || {}).ck = n; sh.step = 'done'; delete sh.tries; delete sh.err; await box(env, 'old', sh);
  }
}
/* which days are still to be written: yesterday first (from twenty past midnight), then the days before it; and a day again once it is a day old and more */
export function due(sx, now) {
  const out = [], last = thDay(now - DAY - 20 * 6e4), again = (d) => now - begins(d) > 2 * DAY + 2 * 36e5, rested = (x) => !x || !(x.t > 2) || now - x.l > Math.min(24, x.t) * 36e5;
  for (let d = last; d >= START; d = next(d, -1)) { const x = sx[d]; if ((!x || x.w || (!x.f && again(d))) && rested(x)) out.push(d); }
  return out.sort((a, b) => (((sx[a] || {}).t || 0) - ((sx[b] || {}).t || 0)) || (a < b ? 1 : -1));
}
export async function statsTick(env, o, now = Date.now()) {
  if (!env.ONLINE || !env.CF_ANALYTICS_TOKEN) return;
  const { sx, sh } = await box(env, 'plan'); if (!sh || sh.step !== 'done') await before(env, sh).catch(async (e) => { console.log('stats before', String(e)); if (sh) await box(env, 'old', { ...sh, err: String((e && e.message) || e).slice(0, 80) }); });   // what stopped it is kept for /stats/ok; the next look tries again from where it was
  if (!sh) return;   // the first time: from the next look on, `cut` is known
  for (const day of due(sx, now).slice(0, PER_RUN)) {
    const tries = (sx[day] || {}).t || 0, yes = day === thDay(now - DAY), part = await Promise.allSettled([web(env, day, o), day >= HITS_FROM ? screens(env, day, o) : { pg: {}, items: [] }, acts(env, day, sh.cut, o),
      yes ? standing(env) : json(env, 'osc:' + next(day)).then((x) => (x ? { oshi: sumOf(x) } : null))]);
    const err = part.filter((x) => x.status === 'rejected'), [w, s, a, tot] = part.map((x) => (x.status === 'fulfilled' ? x.value : null));
    if (err.length) { console.log('stats', day, err.map((x) => String((x.reason && x.reason.message) || x.reason).slice(0, 120)).join(' | ')); if (tries < GIVE_UP || !w) { await box(env, 'miss', { day }); continue; } }
    await box(env, 'put', { day, bad: err.length ? 1 : 0, items: (s && s.items) || [], row: { ...w, pg: (s && s.pg) || {}, did: a || {}, ...(tot ? { tot } : {}), at: now, ...(now - begins(day) > 2 * DAY + 2 * 36e5 ? { f: 1 } : {}) } });
  }
}
export async function statsRoute(request, env, url, { owner, headers }) {
  if (url.pathname !== '/stats' && url.pathname !== '/stats/ok') return null;
  const say = (x, status = 200) => new Response(typeof x === 'string' ? x : JSON.stringify(x), { status, headers: { ...headers, 'cache-control': 'private, no-store' } });
  if (request.method !== 'GET') return say({ error: 'GET only' }, 405); if (!env.ONLINE) return say({ error: 'not-configured' }, 503);
  try {
    if (url.pathname === '/stats/ok') {
      if (env.RATE_IP && !(await env.RATE_IP.limit({ key: 'st:' + (request.headers.get('cf-connecting-ip') || '-') }).catch(() => ({ success: true }))).success) return say({ error: 'slow' }, 429);
      const { sx, sh } = await box(env, 'plan'), l = Object.values(sx), kept = l.filter((x) => !x.w).length, left = due(sx, Date.now()).filter((d) => !sx[d] || sx[d].w).length;
      return say({ ok: !!sx[thDay(Date.now() - DAY - 36e5)] && !sx[thDay(Date.now() - DAY - 36e5)].w, days: kept, left, parts: l.filter((x) => x.b).length, tries: Math.max(0, ...l.map((x) => x.t || 0)), before: sh ? sh.step : 'no', ...(sh && sh.step === 'hs' ? { through: Math.round(parseInt(String(sh.after || '').slice(3, 5) || '0', 16) / 2.56) } : {}), ...(sh && sh.err ? { err: sh.err } : {}) });   // `through`: how far down the readers' lists, in a hundred, by the first letters of a hash
    }
    if (!(await owner(request, env))) return say({ error: 'owner only' }, 403);
    return say(await box(env, 'all'));
  } catch (e) { return say({ error: String((e && e.message) || e) }, 502); }
}
