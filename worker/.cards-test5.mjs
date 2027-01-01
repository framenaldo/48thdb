// the daily challenge's questions: a year of them eight times over (what comes back, and when), then a day of each kind played through the bank
import { CardBank, quizQuestions } from './cards.js';
import { dealQuiz, dealPhoto, dealOrder, dealShadow } from './quiz.js'; import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), M = D.members, nm = (o) => o.m ? M[o.m].n : o.t;
let firstRep = [], gapMin = [], bad = 0, big = 0, ansNear = [];
for (let run = 0; run < 8; run++) { const asked = {}, seen = new Map(); let lastFour = ''; let first = 0, gap = 1e9, qd = 0, fact = 0, tot = 0;
  for (let i = 0; i < 365; i++) { const t = Date.parse('2026-12-28') + i * 864e5, w = new Date(t).getUTCDay(), day = new Date(t).toISOString().slice(0, 10);
    if (w === 1) { const p = dealPhoto(D, day, asked); if (p.length !== 3 || p.some((q) => q.opts.length !== 4 || new Set(q.opts.map((o) => o.t)).size !== 4 || q.opts[0].t !== M[q.photo].n)) { bad++; console.log('photo', day); } for (const q of p) { const k = 'p' + q.photo; if (seen.has(k)) gap = Math.min(gap, 1e9); seen.set(k, i); } continue; }
    if (w === 3) { const p = dealShadow(D, day, asked); const m = day < '2027-01-06' ? 5 : 2; if (p.length !== m || new Set(p.map((q) => q.photo)).size !== m) { bad++; console.log('shadow', day); }
      for (const q of p) { const set = D.series.find((x) => q.cut.startsWith(x.cut)), k = 's' + q.cut, nm = day >= '2027-01-06', of = (o) => nm ? (M[q.photo].n === o.t ? q.photo : set.members.find((x) => M[x].n === o.t)) : o.m; if (q.opts.length !== 4 || of(q.opts[0]) !== q.photo || (nm && q.opts.some((o) => o.m)) || new Set(q.opts.map(of)).size !== 4 || !q.opts.every((o) => set.members.includes(of(o))) || q.from !== set.name || !q.cut.endsWith(`/${q.photo}.webp`)) { bad++; console.log('shadow wrong', q); } if (seen.has(k) && i - seen.get(k) < 70) { bad++; console.log('the same shadow again too soon', k, i - seen.get(k)); } seen.set(k, i); } continue; }
    if (w === 4) { const o = dealOrder(D, day, asked); if (o.length !== 2 || o.some((q) => q.right.length !== 6)) { bad++; console.log('order', day, o.map((q) => q.right.length)); }
      for (const [j, q] of o.entries()) for (let z = 1; z < 6; z++) { const a = M[q.right[z - 1]], b = M[q.right[z]]; if (j ? a.h - b.h < 2 : a.bd >= b.bd) { bad++; console.log('order wrong'); } } continue; }
    const qs = dealQuiz(D, day, asked); if (qs.length !== 5) { bad++; console.log('short', day, qs.length); } { const k = qs.filter((q) => /สี่คนนี้/.test(q.q)); if (k.length !== 1 || k[0].kd === lastFour) { bad++; console.log('four', day, k.length); } lastFour = k[0] && k[0].kd; } qd++; const who = new Set();
    for (const q of qs) { const good = q.opts[0], subj = good.m || q.who; if (q.opts.length !== 4 || new Set(q.opts.map(nm)).size !== 4 || q.opts.some((o) => !nm(o))) { bad++; console.log('opts', q.q, q.opts.map(nm)); }
      const k = /สี่คนนี้/.test(q.q) ? q.q + q.opts.map((o) => o.m).sort() : q.q; tot++; if (seen.has(k)) { if (!first) console.log('  first back:', i, k.slice(0, 60)); first = first || i; gap = Math.min(gap, i - seen.get(k)); } seen.set(k, i);
      if (!/สี่คน/.test(q.q)) { if (who.has(subj)) { bad++; console.log('twice', day, subj); } who.add(subj); }
      if (q.kd === 'h' && q.opts.some((o) => M[o.m].h > M[good.m].h)) { bad++; console.log('tall'); } if (q.kd === 'a') { const old = /มากที่สุด/.test(q.q); if (q.opts.slice(1).some((o) => old ? M[o.m].bd <= M[good.m].bd : M[o.m].bd >= M[good.m].bd)) { bad++; console.log('age'); } }
      if (q.kd === 'centre') { const c = D.centres.find((x) => q.q.endsWith(' ' + x.song + '?')); if (!c.ids.includes(good.m) || q.opts.slice(1).some((o) => c.ids.includes(o.m))) { bad++; console.log('centre'); } }
      if (q.kd === 'song') { const mine = D.centres.filter((c) => c.ids.includes(q.who)).map((c) => c.song); if (!mine.includes(good.t) || q.opts.slice(1).some((o) => mine.includes(o.t))) { bad++; console.log('song'); } }
      if (/^ใครมาจาก/.test(q.q)) { const h = q.q.slice(8, -1); if (M[good.m].home !== h || q.opts.slice(1).some((o) => M[o.m].home === h)) { bad++; console.log('from', q.q); } }
      if (q.kd === 'home' && q.who && M[q.who].home !== good.t || q.kd === 'gen' && 'รุ่น ' + M[q.who].gen !== good.t) { bad++; console.log('fact'); } } }
  firstRep.push(first); gapMin.push(gap); big = Math.max(big, Buffer.byteLength(JSON.stringify(asked))); }
console.log('problems in 8 years:', bad, '| first repeat after (days):', firstRep.join(' '), '| shortest gap (days):', gapMin.join(' '), '| memory', (big / 1024).toFixed(0), 'KB');
{ let s = 0, n = 0; for (let i = 0; i < 400; i++) { const [a, b] = [{}, {}].map((m) => dealQuiz(D, '2026-12-29', m).map((q) => q.q)); s += a.filter((q) => !/สี่คน/.test(q) && b.includes(q)).length; n++; } console.log('two readers share', (s / n).toFixed(2), 'of 5 questions a day'); }
if (bad || Math.min(...firstRep, ...gapMin) < 40) { console.log('FAIL'); process.exitCode = 1; }
const mem = new Map([['lots', { kimi: { g: 3, h: 9, c: 40 } }]]);   // made-up figures
globalThis.fetch = async () => ({ ok: true, json: async () => D });
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k) };
let bank = new CardBank({ storage }); const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); }, real = Date.now;
const call = async (who, path, body) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-ev': '1', 'x-u': who }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
for (const [type, date] of [['quiz', '2026-12-29'], ['shadow', '2026-12-30'], ['shadow', '2027-01-06'], ['photo', '2027-01-04'], ['order', '2027-01-07'], ['quiz', '2027-01-08']]) {
  Date.now = () => Date.parse(date + 'T03:00:00Z'); let [s, r] = await call('A', '/ch/start', { sh: 1 }), q = r, last; const qs = mem.get('cq:A').qs;
  bank = new CardBank({ storage });   // the Worker restarted in the middle of a game
  while (q) { const x = qs[q.i]; [s, r] = await call('A', '/ch/answer', { a: type === 'order' ? x.right : q.q.opts.findIndex((o) => JSON.stringify(o) === JSON.stringify(x.opts[0])) }); if (!r.ok) break; last = r; q = r.next; }
  ok(last && last.passed && last.sum.list.length === qs.length && last.sum.list.every((x) => x.ok), type + ' ' + date + ' passed, summary right');
  ok(!JSON.stringify(q || {}).includes('"who"'), 'who it is about is not sent while playing');
  [s, r] = await call('A', '/ch/sum'); ok(JSON.stringify(r) === JSON.stringify(last.sum), 'the same summary later in the day');
  [s, r] = await call('B', '/ch/start', { sh: 1 }); { const b = mem.get('cq:B').qs, two = (q) => q.photo || (q.right ? q.right.join() : q.q + q.opts.map((o) => o.m || o.t).sort()), same = b.filter((q) => qs.some((x) => two(x) === two(q))).length; ok(r.i === 0 && b.length === qs.length && same < Math.max(2, qs.length / 2) && mem.get('aq:B') && JSON.stringify(mem.get('cq:A').qs) === JSON.stringify(qs), `another reader has others (${same} the same)`); }
  if (type === 'shadow') { const c = (await call('Z', '/ch/start', {}))[1]; ok(c.type === 'quiz', 'a page from before it gets the quiz'); ok(!/cut|photo/.test(Object.keys(r.q).join()) && r.q.img && (date > '2027-01-05' || r.q.from), 'told the song, never whose'); }
  if (type === 'shadow') ok(r.n === (date === '2027-01-06' ? 2 : 5) && qs.length === r.n && last.sum.n === r.n, `${date}: ${r.n} shadows`);
  if (date === '2027-01-06') { ok(r.q.opts.every((o) => !o.m && o.t), 'from 6 January the answers are names alone'); ok(!r.q.from && last.sum.list.every((x) => x.from), 'and the song is told only in the summary'); ok(last.sum.list.every((x) => x.who), 'and the summary still shows her face'); }
  if (type === 'quiz') ok(r.n === 5 && r.limit === 10 && last.sum.n === 5, 'five questions, ten seconds each');
  if (type === 'photo') ok(r.n === 3 && last.sum.n === 3, 'three photos');
  if (type === 'photo') ok(!JSON.stringify(r.q).includes(qs[0].photo), 'the photo does not name her');
}
// a game begun before the change goes on, and is gone over, on the questions it began with; one not begun that day gets the new ones
Date.now = () => Date.parse('2026-12-27T09:00:00Z'); { const old = quizQuestions(D, '2026-12-27');
  mem.set('m:C', { c: {}, s: {}, ck: [], n: 0, ch: { day: '2026-12-27', st: 'playing', type: 'quiz', i: 1, orders: old.map(() => [2, 0, 1, 3]), t0: Date.now() - 2000, log: [[1, 2000, 1, 0]] } });
  let [s, r] = await call('C', '/ch/start', {}); ok(r.i === 1 && r.q.q === old[1].q, 'back in a game begun before: the same question');
  [s, r] = await call('C', '/ch/answer', { a: 1 }); ok(r.ok && r.next.q.q === old[2].q, 'and it goes on'); [s, r] = await call('C', '/ch/answer', { a: 0 }); ok(!r.ok && r.sum.list.length === 3 && r.sum.list.every((x, i) => x.q === old[i].q && x.right === 1), 'and ends on them');
  [s, r] = await call('C', '/ch/start', {}); ok(s === 409 && !mem.has('cq:C'), 'one try a day still');
  await call('E', '/ch/start', {}); ok(mem.has('cq:E'), 'who had not played that day gets the new ones'); }
// a ten-question game under way as the rule changed (1 Jan 2027) is played out as it began; and one wrong still ends a game of five
Date.now = () => Date.parse('2027-01-01T09:00:00Z'); { const ten = dealQuiz(D, '2027-01-01', {}, 10);
  mem.set('cq:T', { day: '2027-01-01', type: 'quiz', qs: ten }); mem.set('m:T', { c: {}, s: {}, ck: [], n: 0, ch: { day: '2027-01-01', st: 'playing', type: 'quiz', lim: 12, i: 5, orders: ten.map(() => [0, 1, 2, 3]), t0: Date.now() - 11000, log: ten.slice(0, 5).map(() => [0, 2000, 1, 0]) } });
  let [s, r] = await call('T', '/ch/answer', { a: 0 }); ok(r.ok && !r.passed && r.next.n === 10 && r.next.limit === 12, 'a game of ten begun before goes on as ten, 12 seconds each');
  [s, r] = await call('W', '/ch/start', {}); const o = r.q.opts.findIndex((x) => JSON.stringify(x) !== JSON.stringify(mem.get('cq:W').qs[0].opts[0])); [s, r] = await call('W', '/ch/answer', { a: o }); ok(!r.ok && !r.sum.pass, 'one wrong ends it'); }
{ const z = [...Array(400)].flatMap(() => dealPhoto(D, '2027-01-04', {}).slice(0, 2).map((q) => q.zoom)), top = [...Array(400)].map(() => dealPhoto(D, '2027-01-04', {})[2].zoom); ok(top.every((p) => p.x >= .38 && p.x <= .62 && p.y >= .03 && p.y <= .12), 'and the last of the three is the top of her head'); ok(z.every((p) => (p.x >= .26 && p.x <= .32 || p.x >= .71 && p.x <= .77) && p.y >= .15 && p.y <= .5) && z.some((p) => p.x < .5) && z.some((p) => p.x > .5), 'the photo to guess is held at her side, left or right, never the middle of her face'); }
Date.now = real;
