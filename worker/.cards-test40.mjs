// how many took the week's five cards and how many a card a day: counted as the week is chosen, the first week from what the accounts say (made up)
import { CardBank, cardsRoute } from './cards.js';
import { card, layers, words } from './cardog.js';
import { existsSync, readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), data = JSON.parse(readFileSync(new URL('data/cards.json', root))), ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => data, text: async () => '' });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k),
  list: async ({ prefix = '', limit = 1e9, startAfter = '' } = {}) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit).map(([k, v]) => [k, structuredClone(v)])) };
let now = Date.parse('2027-01-01T00:05:00+07:00'); Date.now = () => (now += 5); const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const call = async (who, path, body) => { const q = new Request('https://api.x/cards' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body) }), r = await cardsRoute(q, env, new URL(q.url), { headers: {}, claims: async () => (who ? { sub: who, email: who + 'name@made.up', email_verified: true } : null), owner: async () => who === 'own' }); return [r.status, await r.json().catch(() => null)]; };
let s, r; const at = (t) => { now = Date.parse(t + '+07:00'); }, pick = async () => (await call('own', '/me'))[1].pick;
at('2026-12-30T09:00:00'); await call('own', '/lot', { id: 'kimi', g: 5, h: 9, c: 40 });
for (const a of ['a1', 'a2', 'a3']) await call(a, '/open', { kind: 'wk' }); for (const a of ['b1', 'b2']) await call(a, '/open', { kind: 'dy' }); mem.delete('pick');   // as if these were from before it was counted
at('2026-12-31T09:00:00'); [s] = await call('b1', '/open', { kind: 'dy' }); ok(s === 200 && !mem.get('pick'), 'a second day is no new choice'); await call('a4', '/open', { kind: 'wk' }); ok(JSON.stringify(mem.get('pick')) === '{"2026-12-26":[4,2]}', 'those from before are found once, and the new one counted once');
await Promise.all([call('b3', '/open', { kind: 'dy' }), call('a5', '/open', { kind: 'wk' }), call('a5', '/open', { kind: 'wk' }), call('b3', '/open', { kind: 'wk' })]); ok(JSON.stringify(await pick()) === '{"2026-12-26":[5,3]}', 'pressed twice counts once');
at('2027-01-02T09:00:00'); await call('a1', '/open', { kind: 'wk' }); at('2027-01-04T09:00:00'); await call('a2', '/open', { kind: 'dy' }); await call('a3', '/open', { kind: 'dy' }); ok(JSON.stringify(await pick()) === '{"2026-12-26":[5,3],"2027-01-02":[1,2]}', 'a row a week');
[, r] = await call('own', '/left?v='); ok(r.pick['2027-01-02'][1] === 2, 'told as it moves'); [, r] = await call('a1', '/me'); ok(!('pick' in r), 'no reader is told'); [, r] = await call('a5', '/open', { kind: 'wk' }); ok(!('pick' in r), 'nor as a pack is opened');
console.log(process.exitCode ? 'some failed' : 'all as they should be');
