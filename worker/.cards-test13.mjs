// how fast the cards go: the week's packs, links and the rest told apart, before and after the days are counted. The clock and the figures are made up
import { CardBank } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), all = data.series.slice(-3), D3 = { ...data, series: all };
globalThis.fetch = async () => ({ ok: true, json: async () => D3 });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix, startAfter = '', limit = 1e9 }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit)) };
let now = Date.parse('2026-12-28T18:00:00+07:00'); Date.now = () => now; const day = (n) => { now += n * 864e5; };
const bank = new CardBank({ storage }), OWN = { 'x-own': '1' }, sum = (o) => o.g + o.h + o.c;
const call = async (who, path, body, x = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...x }, body: body && JSON.stringify(body) })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LOT = { g: 2, h: 3, c: 6 }, [A, B, C] = all.map((x) => x.id), size = (id) => (all.find((x) => x.id === id) || { members: [] }).members.length, made = (...ids) => ids.reduce((a, id) => a + (mem.get('lots')?.[id] ? sum(mem.get('lots')[id]) : 0) * size(id), 0), more = (b, x = OWN) => call('O', '/lot/more', { made: made(...(b.ids || [])), ...b }, x), at = (r, id) => r.lot.find((l) => l.id === id);
let s, r; const D1 = (t) => new Date(t + 7 * 36e5).toISOString().slice(0, 10), cat = (w) => call(w, '/open', { kind: 'cat', days: [5, 4, 3, 2, 1].map((i) => D1(now - i * 864e5)) }), plan = async () => (await call('O', '/plan', null, OWN))[1];
await call('O', '/lot', { id: '*', g: 9, h: 30, c: 90 }, OWN);
[s] = await call('R', '/plan'); ok(s === 403, 'only the owner is told');
for (const w of ['A', 'B', 'C', 'D']) await call(w, '/open', { kind: 'wk' }); for (const w of ['A', 'B', 'E', 'F', 'G', 'H']) { [s, r] = await cat(w); if (s !== 200) console.log(s, r); }
mem.delete('use'); // as if all that was before anything was counted
[s, r] = await call('O', '/gift/new', { n: 3, each: 5, days: 3 }, OWN); const c = r.code; await call('A', '/gift/take', { c }); await call('B', '/gift/take', { c }); [s, r] = await call('A', '/open', { kind: 'gift', c }); ok(s === 200 && mem.get('use').d['2026-12-28'].gift === 5, 'a pack is counted on its day, by its kind');
let p = await plan(); ok(p.w === 4 && p.wn === 4, 'four open the week’s pack, all have this week’s'); ok(p.wait === 10, 'one pack taken and not opened, one not taken yet: ' + p.wait); ok(p.day === 3, 'six other cards in two days: ' + p.day);
await call('I', '/open', { kind: 'cat', days: [5, 4, 3, 2, 1].map((i) => D1(now - i * 864e5)) }); await call('J', '/open', { kind: 'wk' }); p = await plan(); ok(p.day === 4 && p.w === 5, 'and one more is counted once: ' + p.day);
day(1); p = await plan(); ok(p.day === 2, 'a quiet day brings it down: ' + p.day);
day(4); for (const w of ['K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U']) await cat(w); await call('A', '/open', { kind: 'wk' }); p = await plan();
ok(D1(now) === '2027-01-02' && p.w === 5 && p.wn === 1, 'a new Saturday: five are expected, one has come'); ok(p.day === 2, 'eleven cards in the five days counted: ' + p.day);
day(60); await cat('V'); ok(!mem.get('use').d['2026-12-28'] && Object.keys(mem.get('use').d).length === 2, 'the days are kept sixty days');
p = await plan(); ok(p.w === 0 && p.day === 0, 'nobody lately, nothing to expect: ' + JSON.stringify(p));
