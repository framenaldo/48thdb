// sets rested by the owner: /cards/lot/rest (29 Dec 2026). Made-up figures
import { CardBank } from './cards.js'; import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), D = { ...data, series: data.series.filter((s) => ['celeb', 'kangaroo', 'sawmhuay'].includes(s.id)) }; globalThis.fetch = async () => ({ ok: true, json: async () => D });
let now = Date.parse('2026-12-29T22:00:00+07:00'); Date.now = () => (now += 5); const SAT = Date.parse('2027-01-02T00:00:00+07:00');
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix, limit = 1e9, startAfter = '' }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit)) };
const bank = new CardBank({ storage }), call = async (who, p, b) => { const r = await bank.fetch(new Request('https://bank' + p, { method: b ? 'POST' : 'GET', headers: { 'x-u': who, 'x-h': who, 'x-uid': who, 'x-ev': '1', ...(who === 'own' ? { 'x-own': '1' } : {}) }, body: b && JSON.stringify(b) })); return [r.status, await r.json()]; };
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); }, two = ['kangaroo', 'sawmhuay'], sets = () => { const h = {}; for (const [k, v] of mem) if (k.startsWith('lot:')) h[k.slice(4)] = Object.values(v).reduce((a, n) => a + n, 0); return h; };
const open = async (n, from) => { let gone = 0; for (let i = 0; i < n; i++) { const [s, r] = await call(from + i, '/open', { kind: 'wk' }); if (s !== 200) gone = r.error; } return gone; };
let s, r;
for (const id of ['celeb', ...two]) await call('own', '/lot', { id, g: 2, h: 5, c: 20 });
await open(30, 'a'); const was = sets(); ok(two.every((id) => was[id] > 0), 'they come out of packs at first', was);
[s] = await call('a0', '/lot/rest', { ids: two, till: SAT }); ok(s === 403, 'the owner alone');
for (const b of [{ ids: [], till: SAT }, { ids: ['pony'], till: SAT }, { ids: two, till: 5 }, { ids: two }, { ids: two, till: SAT + 90 * 864e5 }]) { [s] = await call('own', '/lot/rest', b); ok(s === 400, 'refused ' + JSON.stringify(b), s); }
[s, r] = await call('own', '/lot/rest', { ids: two, till: SAT }); ok(s === 200 && two.every((id) => r.lot.find((x) => x.id === id).rest === SAT) && r.lot.find((x) => x.id === 'celeb').rest === undefined && r.packs.sets.length === 3, 'rested, and still shown', r);
let [, a0] = await call('a0', '/me'); await open(12, 'b'); let h = sets(); ok(two.every((id) => h[id] === was[id]) && h.celeb > was.celeb, 'nothing more is drawn from them', [was, h]);
[, r] = await call('a0', '/me'); ok(JSON.stringify(r.album) === JSON.stringify(a0.album) && Object.keys(r.album).some((k) => two.includes(k.split(':')[0])), 'what was found stays'); ok(!r.lot, 'readers see no figures');
const gone = await open(40, 'c'); [, r] = await call('zz', '/me'); ok(gone === 'sold-out' && r.packs.out === 'gone', 'with the rest gone, the packs wait', [gone, r.packs.out]);
now = SAT + 1000; [, r] = await call('own', '/me'); ok(r.lot.every((x) => x.rest === undefined) && r.packs.out === '', 'open by themselves on Saturday'); await open(10, 'd'); h = sets(); ok(two.some((id) => h[id] > was[id]), 'and drawn from again', h);
[s, r] = await call('own', '/lot/rest', { ids: two, till: 0 }); now += 50 * 864e5; [, r] = await call('own', '/me'); ok(r.lot.find((x) => x.id === 'kangaroo').rest === 0, 'or for as long as they like');
[s, r] = await call('own', '/lot/rest', { ids: two, till: null }); ok(s === 200 && r.lot.every((x) => x.rest === undefined), 'opened again by hand'); console.log(bad ? bad + ' FAILED' : 'all fine');
