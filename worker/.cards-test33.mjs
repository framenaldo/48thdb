// the seconds a question has: the ordering game's 25 (31 Dec 2026), and a game under way when they change keeps the ones it began with
import { CardBank, chType } from './cards.js'; import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), mem = new Map([['lots', { kimi: { g: 3, h: 9, c: 40 } }]]);   // made-up figures
globalThis.fetch = async () => ({ ok: true, json: async () => D });
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k) };
const bank = new CardBank({ storage }), ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
let t = Date.parse('2026-12-31T03:00:00Z'); Date.now = () => t; const wait = (s) => { t += s * 1000; };
const call = async (who, path, body) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-ev': '1', 'x-u': who }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
const right = (w, i) => mem.get('cq:' + w).qs[i].right, start = async (w) => (await call(w, '/ch/start', { sh: 1 }))[1]; let s, r;
ok(chType(t) === 'order', 'Thursday 31 December is the ordering game'); r = await start('A'); ok(r.limit === 25 && r.n === 2, '25 seconds a question');
wait(24); [s, r] = await call('A', '/ch/answer', { a: right('A', 0) }); ok(r.ok && r.next.limit === 25, 'answered at 24 seconds: right'); wait(26.8); [s, r] = await call('A', '/ch/answer', { a: right('A', 1) }); ok(r.passed && r.sum.limit === 25 && r.sum.list[1].ms === 25000, 'sent as the bar ran out, the line slow: still counted');
await start('B'); wait(28); [s, r] = await call('B', '/ch/answer', { a: right('B', 0) }); ok(!r.ok && r.late, 'past it: out of time');
await start('C'); wait(10); r = await start('C'); ok(r.limit === 25 && r.left === 15000, 'opened again after 10 seconds: 15 left'); wait(20); [s] = await call('C', '/ch/start', { sh: 1 }); ok(s === 409, 'opened again too late: over');
/* begun before the change: the bank had noted no seconds */
const old = async (w) => { await start(w); const u = mem.get('m:' + w); delete u.ch.lim; mem.set('m:' + w, u); };
await old('D'); wait(40); [s, r] = await call('D', '/ch/answer', { a: right('D', 0) }); ok(r.ok && r.next.limit === 45, 'a game under way: its first question at 40 seconds is right, and the next has 45 too'); wait(44); [s, r] = await call('D', '/ch/answer', { a: right('D', 1) }); ok(r.passed && r.sum.limit === 45, 'and it is passed');
await old('E'); wait(30); r = await start('E'); ok(r.limit === 45 && r.left === 15000, 'opened again at 30 seconds: 15 left of 45');
for (const [d, k, n] of [['2027-01-04', 'photo', 15], ['2027-01-06', 'shadow', 15], ['2027-01-08', 'quiz', 12]]) { t = Date.parse(d + 'T03:00:00Z'); r = await start('A'); ok(r.type === k && r.limit === n, `${k}: ${n} seconds, as before`); }
