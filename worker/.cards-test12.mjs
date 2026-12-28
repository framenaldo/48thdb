// a balanced round: one lot's worth of each set at once, over two lots when one is begun, never twice for one request. The figures here are made up
import { CardBank } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), all = data.series.slice(-3), D3 = { ...data, series: all };
globalThis.fetch = async () => ({ ok: true, json: async () => D3 });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k) };
const bank = new CardBank({ storage }), OWN = { 'x-own': '1' }, sum = (o) => o.g + o.h + o.c;
const call = async (who, path, body, x = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...x }, body: body && JSON.stringify(body) })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LOT = { g: 2, h: 3, c: 6 }, [A, B, C] = all.map((x) => x.id), size = (id) => (all.find((x) => x.id === id) || { members: [] }).members.length, made = (...ids) => ids.reduce((a, id) => a + (mem.get('lots')?.[id] ? sum(mem.get('lots')[id]) : 0) * size(id), 0), more = (b, x = OWN) => call('O', '/lot/more', { made: made(...(b.ids || [])), ...b }, x), at = (r, id) => r.lot.find((l) => l.id === id);
let s, r; const even = (ids, x = OWN, m = made(...ids)) => call('O', '/lot/more', { even: true, ids, made: m }, x), put = (a, b) => Object.fromEntries([...'ghc'].map((f) => [f, a[f] + b[f]]));
[s, r] = await even([A]); ok(s === 400, 'nothing to balance before the first lot');
await call('O', '/lot', { id: A, ...LOT }, OWN); await call('O', '/lot', { id: B, ...LOT }, OWN);
[s] = await even([A], {}); ok(s === 403, 'a reader cannot'); [s] = await even([A, C]); ok(s === 400, 'nor a set not released yet'); [s] = await even([A, 'nope'], OWN); ok(s === 400, 'nor an unknown set'); [s] = await even([]); ok(s === 400, 'nor no set');
await more({ lot: 2, ids: [A, B], h: 1, c: 6 }); const m0 = made(A);
[s, r] = await even([A]); ok(s === 200 && r.n === sum(LOT) * size(A), 'exactly one lot of cards'); ok(same(at(r, A).each, { g: 4, h: 7, c: 18 }), 'each level by lot 1’s own figure');
ok(same(at(r, A).runs, [LOT, LOT, { g: 0, h: 1, c: 6 }]) && at(r, A).lot === 3 && same(at(r, A).room, { g: 2, h: 2, c: 0 }), 'lot 2 filled up, the rest off lot 3'); ok(same(mem.get('lots')[B], { g: 2, h: 4, c: 12 }), 'the other set as it was');
[s] = await even([A], OWN, m0); ok(s === 409, 'the same request again adds nothing'); ok(same(mem.get('lots')[A], { g: 4, h: 7, c: 18 }), 'and nothing changed');
[s, r] = await even([A, B]); ok(s === 200 && at(r, A).runs.length === 4 && at(r, B).runs.length === 3 && [...at(r, A).runs, ...at(r, B).runs].every((x) => [...'ghc'].every((f) => x[f] <= LOT[f])), 'sets at different lots in one go, no lot past its ceiling');
[s, r] = await more({ lot: 4, ids: [A], g: 2, h: 2 }); ok(s === 200 && at(r, A).lot === 5 && same(at(r, A).room, LOT), 'the usual way goes on from there');
[s, r] = await even([A]); ok(s === 200 && at(r, A).runs.length === 5 && same(at(r, A).runs[4], LOT), 'with nothing under way it is the next lot, whole');
let n = 0, want = 0; for (const id of [A, B]) want += sum(mem.get('lots')[id]) * size(id); const nums = {}; for (let i = 0; i < 4000; i++) { [s, r] = await call('N' + i, '/open', { kind: 'wk' }); if (s !== 200) break; n += r.cards.length; }
for (const [k, u] of mem) if (k.startsWith('m:')) for (const [c, a] of Object.entries(u.s)) (nums[c] = nums[c] || []).push(...a);
ok(n === want, 'the packs give exactly what was released: ' + n); ok(Object.entries(nums).every(([, a]) => new Set(a).size === a.length && Math.max(...a) === a.length), 'no number twice, none skipped');
