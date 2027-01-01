/* The daily challenge's questions, dealt so that none comes round again while there is one not yet asked (the owner, 27 Dec 2026: drawn afresh each
 * day with nothing remembered, half of three months' questions had been asked before, some within the week).
 *
 * Each reader is dealt questions of their own (the owner, the same day), so nobody can pass the answers on.
 * `asked` is what the bank keeps for that reader: { <question>: <the day it was last asked, counted from 2026> }. A question is a form and what it is about ("home:bnk-fame"), so the
 * same words never come back, not only the same answer. Never asked first; when a form has been round, the ones asked longest ago. Within a day no
 * member is asked about twice, and a fact asked one way (her birthday) is not asked the other way (her birth month) for FACT days.
 * The bank keeps the day's questions as they were dealt, so a change in the data at noon changes nobody's game. */
const M_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const M_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FACT = 21, MET = 90, dayNo = (day) => (Date.parse(day) - Date.parse('2026-01-01')) / 864e5;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniq = (a) => [...new Set(a)];
// the answer first, then `n` others, no two alike by `key`
const with3 = (good, pool, key = (x) => x, n = 3) => { const seen = new Set([key(good)]), o = []; for (const x of shuffle(pool)) { if (seen.has(key(x))) continue; seen.add(key(x)); o.push(x); if (o.length === n) return [good, ...o]; } return null; };
const faces = (a) => a.map((m) => ({ m }));

/* every question that can be asked: its key, the fact behind it, whom it is about, and how to write it (null when three wrong answers cannot be found) */
function facts(D) {
  const M = D.members, ids = Object.keys(M), name = (id) => M[id].n, out = [], add = (form, k, fact, who, make) => out.push({ form, key: `${form}:${k}`, fact, who, make });
  const homes = uniq(ids.map((x) => M[x].home).filter(Boolean));
  for (const id of ids) {
    const m = M[id];
    if (m.gen) add('gen', id, 'gen:' + id, id, () => { const o = with3(m.gen, uniq([...ids.filter((x) => M[x].g === m.g).map((x) => M[x].gen).filter(Boolean), 1, 2, 3, 4, 5])); return o && { q: `${name(id)} เป็นสมาชิกรุ่นที่เท่าไร?`, qEn: `Which generation is ${name(id)} in?`, opts: o.map((g) => ({ t: `รุ่น ${g}`, tEn: `Gen ${g}` })), kd: 'gen', who: id }; });
    if (m.bd) {
      const [mm, dd] = m.bd.slice(5).split('-').map(Number);
      if (!out.some((f) => f.key === 'bd:' + m.bd.slice(5))) add('bd', m.bd.slice(5), 'bd:' + id, id, () => { const o = with3(id, ids.filter((x) => M[x].bd), (x) => M[x].bd.slice(5)); return o && { q: `ใครเกิดวันที่ ${dd} ${M_TH[mm - 1]}?`, qEn: `Whose birthday is ${dd} ${M_EN[mm - 1]}?`, opts: faces(o), kd: 'bd' }; });
      add('month', id, 'bd:' + id, id, () => ({ q: `${name(id)} เกิดเดือนอะไร?`, qEn: `Which month was ${name(id)} born in?`, opts: with3(mm - 1, [...M_TH.keys()]).map((i) => ({ t: M_TH[i], tEn: M_EN[i] })), kd: 'month', who: id }));
    }
    if (m.home) add('home', id, 'home:' + id, id, () => { const o = with3(m.home, homes); return o && { q: `${name(id)} มาจากจังหวัดอะไร?`, qEn: `Which province is ${name(id)} from?`, opts: o.map((t) => ({ t })), kd: 'home', who: id }; });
  }
  /* a province or a song is the question; whom it lands on is drawn with it */
  for (const h of homes) { const id = shuffle(ids.filter((x) => M[x].home === h))[0]; add('from', h, 'home:' + id, id, () => { const o = with3(id, ids.filter((x) => M[x].home && M[x].home !== h)); return o && { q: `ใครมาจาก${h}?`, qEn: `Who is from ${h}?`, opts: faces(o), kd: 'home' }; }); }
  for (const c of D.centres) { const id = shuffle(c.ids.filter((x) => M[x]))[0]; if (!id) continue; add('centre', c.song, 'centre:' + id, id, () => { const o = with3(id, ids.filter((x) => !c.ids.includes(x))); return o && { q: `ใครเป็นเซ็นเตอร์เพลง ${c.song}?`, qEn: `Who was centre of ${c.song}?`, opts: faces(o), kd: 'centre' }; }); }
  for (const id of uniq(D.centres.flatMap((c) => c.ids)).filter((x) => M[x])) add('song', id, 'centre:' + id, id, () => { const mine = D.centres.filter((c) => c.ids.includes(id)).map((c) => c.song), o = with3(shuffle(mine)[0], D.centres.map((c) => c.song).filter((s) => !mine.includes(s))); return o && { q: `${name(id)} เป็นเซ็นเตอร์เพลงไหน?`, qEn: `Which song was ${name(id)} centre of?`, opts: o.map((t) => ({ t })), kd: 'song', who: id }; });
  return out;
}
/* who has been asked about longest ago first, the ones never asked before them all; a tie by chance */
const longest = (a, key, asked) => shuffle(a).sort((x, y) => (asked[key(x)] || 0) - (asked[key(y)] || 0));

/* the same, but a little out of order: people compared together one day are not the same company when they come round again */
const company = (a, key, asked, n) => { const l = longest(a, key, asked); return [...shuffle(l.slice(0, n)), ...l.slice(n)]; };

/* five of them, all to be right (the owner, 1 Jan 2027: ten with none missed were too many, readers said). One sets four faces side by side, the slowest to answer
   in ten seconds: height and age by turns; the rest are asked straight out */
export function dealQuiz(D, day, asked, n = 5) {
  const M = D.members, ids = Object.keys(M), used = new Set(), out = [], now = dayNo(day), mark = (k) => { asked[k] = now; };
  for (const k in asked) if ((k[0] === '~' && now - asked[k] >= FACT) || (k[0] === '=' && now - asked[k] >= MET)) delete asked[k];
  /* four faces to compare: the ones not compared for longest, so the four and the answer are other people each time. Which four stood together is
     remembered too ("=tall:a,b,c,d"), and three of them never do again for MET days (28 Dec 2026: now and then the very same four came back in two weeks) */
  const four = (form, ok, apart, first, q, qEn, kd) => {
    const met = Object.keys(asked).filter((k) => k.startsWith('=' + form + ':')).map((k) => k.slice(form.length + 2).split(','));
    let got = [], least = 9;
    for (let i = 0; i < 40 && least > 2; i++) { const g = [];
      for (const x of company(ids.filter((x) => ok(x) && !used.has(x)), (x) => form + ':' + x, asked, 24)) { if (g.some((y) => !apart(x, y))) continue; g.push(x); if (g.length === 4) break; }
      if (g.length < 4) continue; const same = Math.max(0, ...met.map((s) => g.filter((x) => s.includes(x)).length)); if (same < least) { least = same; got = g; } }
    if (got.length < 4) return; mark('=' + form + ':' + [...got].sort());
    const good = got.reduce((a, b) => (first(b, a) ? b : a)); got.forEach((x) => { mark(form + ':' + x); used.add(x); });
    out.push({ q, qEn, opts: faces([good, ...got.filter((x) => x !== good)]), kd });
  };
  const tall = asked['#four'] !== 'tall'; asked['#four'] = tall ? 'tall' : 'age';
  if (tall) four('tall', (x) => M[x].h, (x, y) => Math.abs(M[x].h - M[y].h) >= 2, (x, y) => M[x].h > M[y].h, 'ใครสูงที่สุดในสี่คนนี้?', 'Who is the tallest of these four?', 'h');
  else { const old = asked['#age'] !== 'old'; asked['#age'] = old ? 'old' : 'young';   // the oldest one time, the youngest the next
    four(asked['#age'], (x) => M[x].bd, (x, y) => M[x].bd !== M[y].bd, (x, y) => (old ? M[x].bd < M[y].bd : M[x].bd > M[y].bd), old ? 'ใครอายุมากที่สุดในสี่คนนี้?' : 'ใครอายุน้อยที่สุดในสี่คนนี้?', old ? 'Who is the oldest of these four?' : 'Who is the youngest of these four?', 'a'); }
  const all = facts(D), per = {}, about = new Set();
  /* a question never asked, by chance: two of a form at most, and not a fact asked the other way lately; those two give way before anything is asked
     again, and then it is what was asked longest ago */
  const two = (f) => (per[f.form] || 0) < 2, apart = (f) => !asked['~' + f.fact], dead = new Set();
  while (out.length < n) {
    const free = all.filter((f) => !about.has(f.who) && !dead.has(f)), fresh = free.filter((f) => !asked[f.key]);
    const f = shuffle(fresh.filter((x) => two(x) && apart(x)))[0] || shuffle(fresh.filter(two))[0] || longest(free.filter((x) => two(x) && apart(x)), (x) => x.key, asked)[0] || longest(free, (x) => x.key, asked)[0];
    if (!f) break;
    const q = f.make(); if (!q) { dead.add(f); continue; }
    about.add(f.who); per[f.form] = (per[f.form] || 0) + 1; mark(f.key); mark('~' + f.fact); out.push(q);
  }
  return shuffle(out);
}

/* where the photo is held close, five times over (the owner, 30 Dec 2026): the side of her, hair, ear, bow and the edge of a cheek, never the eyes, nose and mouth
   in the middle. Measured on all the profile photos: further out it is wall for the short-haired */
const edge = () => ({ x: (Math.random() < .5 ? .26 : .71) + Math.random() * .06, y: .15 + Math.random() * .35 });
/* three photos, not five (the owner, 30 Dec 2026, now that they are held close), and the last is the top of her head: a parting and a fringe, and hardly anything else (the owner, the same day, for the fun of it) */
const crown = () => ({ x: .38 + Math.random() * .24, y: .03 + Math.random() * .09 });
export function dealPhoto(D, day, asked, n = 3) {
  const M = D.members, ids = Object.keys(M);
  return longest(ids, (x) => 'photo:' + x, asked).slice(0, n).map((id, i) => { asked['photo:' + id] = dayNo(day);
    return { q: 'นี่คือใคร?', qEn: 'Who is this?', photo: id, opts: with3(id, ids.filter((x) => M[x].g === M[id].g)).map((x) => ({ t: M[x].n, th: M[x].th })), zoom: i === n - 1 ? crown() : edge() }; });
}

/* the shadow game (the owner, 29 Dec 2026): a card's cut-out as a shadow, with the song it is from. The four are of one group and all in that set, so the
   song gives nobody away. The set her profile photo is from (FACE) is left out while there is another: the answers show that very photo, and so is a set whose cards have a scene (`page`): it would be a shadow too. No member twice in a day; a member comes back in another song before the same one again */
const FACE = { bnk: 'kimi', cgm: 'cnx' };
/* the answers are names alone, with no photo to hold the shadow against (the owner, 30 Dec 2026), from the next Wednesday on: that day's had been played with photos already */
const NAMED = '2027-01-06';
/* and two of them, not five (the owner, the same day: five by name alone were too many to get every one of) */
export const shadowN = (day) => (day < NAMED ? 5 : 2);
export function dealShadow(D, day, asked, n = shadowN(day), sets) {
  const S = D.series.filter((s) => s.cut && !s.page && s.members.length > 3 && (!sets || !sets.length || sets.includes(s.id))), M = D.members, now = dayNo(day), out = [];
  const mates = (s, id) => { const l = s.members.filter((x) => M[x]), g = l.filter((x) => M[x].g === M[id].g); return g.length > 3 ? g : l; };
  for (const id of longest(uniq(S.flatMap((s) => s.members)).filter((x) => M[x]), (x) => 'shadow:' + x, asked)) {
    const l = longest(S.filter((x) => x.members.includes(id) && mates(x, id).length > 3), (x) => `shadow:${x.id}/${id}`, asked), s = l.find((x) => x.id !== FACE[M[id].g]) || l[0]; if (!s) continue;
    asked['shadow:' + id] = now; asked[`shadow:${s.id}/${id}`] = now;
    out.push({ q: 'เงานี้คือใคร?', qEn: 'Whose shadow is this?', photo: id, cut: s.cut + id + '.webp', from: s.name, opts: day < NAMED ? faces(with3(id, mates(s, id))) : with3(id, mates(s, id), (x) => M[x].n).map((x) => ({ t: M[x].n, th: M[x].th })), kd: 'shadow' });
    if (out.length === n) break;
  }
  return out;
}

export function dealOrder(D, day, asked) {
  const M = D.members, ids = Object.keys(M), used = new Set();
  return [
    { f: 'ages', q: 'เรียงจากอายุมากที่สุดไปน้อยที่สุด', qEn: 'From the oldest to the youngest', val: (x) => M[x].bd, asc: true, apart: (a, b) => a !== b },
    { f: 'heights', q: 'เรียงจากสูงที่สุดไปเตี้ยที่สุด', qEn: 'From the tallest to the shortest', val: (x) => M[x].h, asc: false, apart: (a, b) => Math.abs(a - b) >= 2 },
  ].map((k) => { const six = [];
    for (const x of company(ids.filter((y) => k.val(y) && !used.has(y)), (y) => k.f + ':' + y, asked, 24)) { if (six.some((y) => !k.apart(k.val(x), k.val(y)))) continue; six.push(x); if (six.length === 6) break; }
    six.forEach((x) => { asked[k.f + ':' + x] = dayNo(day); used.add(x); });
    return { q: k.q, qEn: k.qEn, items: shuffle(six), right: [...six].sort((a, b) => (k.val(a) < k.val(b) ? -1 : 1) * (k.asc ? 1 : -1)) }; });
}
