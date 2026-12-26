import { CardBank, quizQuestions, photoQuestions, orderQuestions } from './cards.js';
import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
const nm = (o) => o.m ? D.members[o.m].n : o.t;
for (const day of ['2026-12-18', '2026-12-19']) {
  console.log('== quiz', day);
  for (const q of quizQuestions(D, day)) console.log(' ', q.q, '|', q.opts.map(nm).join(' / '), '  ✓', nm(q.opts[0]));
}
const p = photoQuestions(D, '2026-12-21'); console.log('== photo', p.map((q) => q.photo + ' ← ' + q.opts.map((o) => o.t).join('/')).join('\n  '));
for (const q of orderQuestions(D, '2026-12-24')) console.log('== order', q.q, q.right.map((x) => `${D.members[x].n}(${D.members[x].bd || ''}${D.members[x].h || ''})`).join(' > '));
// checks: tallest/oldest really are the first option; birthdays unique among options
let bad = 0;
for (let d = 0; d < 120; d++) { const day = new Date(Date.UTC(2027, 0, 1) + d * 864e5).toISOString().slice(0, 10);
  const qs = quizQuestions(D, day); if (qs.length !== 10) { bad++; console.log('short', day, qs.length); }
  for (const q of qs) {
    if (q.id.startsWith('h:')) { const hs = q.opts.map((o) => D.members[o.m].h); if (Math.max(...hs) !== hs[0]) { bad++; console.log('tall wrong', day); } }
    if (q.id.startsWith('a:')) { const b = q.opts.map((o) => D.members[o.m].bd); if ([...b].sort()[0] !== b[0]) { bad++; console.log('old wrong', day); } }
    if (q.q.startsWith('ใครเกิด')) { const md = q.opts.map((o) => D.members[o.m].bd.slice(5)); if (new Set(md).size !== 4) { bad++; console.log('bd dup', day); } }
    if (q.q.includes('เซ็นเตอร์')) { const c = D.centres.find((x) => q.q.endsWith(x.song + '?')); if (q.opts.slice(1).some((o) => c.ids.includes(o.m))) { bad++; console.log('centre dup', day); } }
    if (new Set(q.opts.map(nm)).size !== 4) { bad++; console.log('dup opts', day, q.q); }
  }
  for (const q of orderQuestions(D, day)) if (q.right.length !== 6) { bad++; console.log('order short', day); }
}
console.log('problems over 120 days:', bad);
// play each kind to a pass through the bank
const mem = new Map([['lots', { kimi: { g: 3, h: 9, c: 40 } }]]);   // made-up figures globalThis.fetch = async () => ({ ok: true, json: async () => D });
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k) };
const bank = new CardBank({ storage });
const call = async (who, path, body) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-ev': '1', 'x-u': who }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
const realNow = Date.now;
for (const [type, date] of [['quiz', '2026-12-19T03:00:00Z'], ['photo', '2026-12-21T03:00:00Z'], ['order', '2026-12-24T03:00:00Z']]) {
  Date.now = () => Date.parse(date); const day = date.slice(0, 10), who = 'P' + type;
  const qs = type === 'quiz' ? quizQuestions(D, day) : type === 'photo' ? photoQuestions(D, day) : orderQuestions(D, day);
  let [s, r] = await call(who, '/ch/start', {}); let q = r, passed = false;
  while (q) {
    const real = qs[q.i];
    const a = type === 'order' ? real.right : q.q.opts.findIndex((o) => JSON.stringify(o) === JSON.stringify(real.opts[0]));
    [s, r] = await call(who, '/ch/answer', { a });
    if (!r.ok) { console.log(type, 'FAILED at', q.i, r); break; }
    if (r.passed) passed = true; q = r.next;
  }
  const S0 = r.sum; [s, r] = await call(who, '/ch/sum'); console.log(type, 'summary', JSON.stringify(r) === JSON.stringify(S0) && r.pass && r.list.length === qs.length && r.list.every((x) => x.ok) ? 'right' : 'WRONG');
  [s, r] = await call(who, '/me'); const st = r.packs.ch;
  [s, r] = await call(who, '/open', { kind: 'ch' });
  console.log(type, passed ? 'passed' : 'not passed', 'state', st, 'pack', s, r.cards ? r.cards.length : r);
}
// a late answer fails
Date.now = () => Date.parse('2026-12-25T03:00:00Z'); let [s, r] = await call('L', '/ch/start', {});
Date.now = () => Date.parse('2026-12-25T03:00:20Z'); [s, r] = await call('L', '/ch/answer', { a: 0 }); console.log('late answer:', r.ok === false && r.late ? 'refused' : 'NOT refused');
Date.now = realNow;
// the summary: nothing of it while playing, then what was said and what was right
Date.now = () => Date.parse('2026-12-27T03:00:00Z'); { const qs = quizQuestions(D, '2026-12-27'); [s, r] = await call('W', '/ch/start', {}); const q0 = r; [s, r] = await call('W', '/ch/sum'); const hidden = s === 404;
  const at = (q, o) => q.q.opts.findIndex((x) => JSON.stringify(x) === JSON.stringify(o)); Date.now = () => Date.parse('2026-12-27T03:00:03Z'); [s, r] = await call('W', '/ch/answer', { a: at(q0, qs[0].opts[0]) }); const q1 = r.next, none = !r.sum;
  Date.now = () => Date.parse('2026-12-27T03:00:06Z'); [s, r] = await call('W', '/ch/answer', { a: at(q1, qs[1].opts[2]) }); const l = r.sum.list;
  console.log('summary of a wrong one:', hidden && none && !r.sum.pass && l.length === 2 && l[0].ms === 3000 && l[1].ms === 2550 && !l[1].ok && JSON.stringify(l[1].opts[l[1].right]) === JSON.stringify(qs[1].opts[0]) && JSON.stringify(l[1].opts[l[1].a]) === JSON.stringify(qs[1].opts[2]) ? 'right' : 'WRONG'); }
Date.now = realNow;
