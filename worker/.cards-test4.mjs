// the lots after the first: a ceiling, a few sets or levels at a time, never twice for one request. The figures here are made up
import { CardBank } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), all = data.series.slice(-3), D3 = { ...data, series: all };
globalThis.fetch = async () => ({ ok: true, json: async () => D3 });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage }), OWN = { 'x-own': '1' }, sum = (o) => o.g + o.h + o.c;
const call = async (who, path, body, x = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...x }, body: body && JSON.stringify(body) })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LOT = { g: 2, h: 3, c: 6 }, [A, B, C] = all.map((x) => x.id), size = (id) => (all.find((x) => x.id === id) || { members: [] }).members.length, made = (...ids) => ids.reduce((a, id) => a + (mem.get('lots')?.[id] ? sum(mem.get('lots')[id]) : 0) * size(id), 0), more = (b, x = OWN) => call('O', '/lot/more', { made: made(...(b.ids || [])), ...b }, x), at = (r, id) => r.lot.find((l) => l.id === id);
let [s, r] = await more({ lot: 1, ids: [A], c: 1 }); ok(s === 400, 'no ceiling before the first lot');
await call('O', '/lot', { id: A, ...LOT }, OWN); await call('O', '/lot', { id: B, ...LOT }, OWN);
[s, r] = await call('O', '/me', null, OWN); ok(at(r, A).lot === 2 && same(at(r, A).room, LOT) && at(r, A).runs.length === 1, 'lots released before there were several count as lot 1, full');
ok(at(r, C).lot === 1 && !at(r, C).each && same(at(r, C).room, LOT), 'a set not released waits for its lot 1, with the same ceiling');
[s, r] = await call('O', '/lot', { id: C, g: 3, h: 0, c: 0 }, OWN); ok(s === 400 && r.error === 'cap', 'nor can lot 1 be typed past the ceiling');
[s, r] = await call('R', '/me'); ok(!('lot' in r), 'a reader is sent no figures'); [s] = await more({ lot: 2, ids: [A], c: 1 }, {}); ok(s === 403, 'and cannot release');
const was = structuredClone(mem.get('lots'));
for (const [b, m] of [[{ lot: 2, ids: [A], g: 3 }, 'past the ceiling'], [{ lot: 2, ids: [A], c: -1 }, 'less'], [{ lot: 2, ids: [A], c: 1.5 }, 'half a card'], [{ lot: 2, ids: [A] }, 'nothing'], [{ lot: 2, ids: [], c: 1 }, 'no set'], [{ lot: 2, ids: [A, 'nope'], c: 1 }, 'an unknown set'], [{ lot: 2, ids: [A, A], c: 1 }, 'a set twice over']]) { [s] = await more(b); ok(s === 400, 'refused: ' + m); }
[s, r] = await more({ lot: 3, ids: [A], c: 1 }); ok(s === 409, 'refused: lot 3 before lot 2 is full'); ok(same(was, mem.get('lots')), 'and nothing changed');
let m0 = made(A); [s, r] = await more({ lot: 2, ids: [A], c: 4 }); ok(s === 200 && r.n === 4 * size(A) && at(r, A).lot === 2 && same(at(r, A).room, { g: 2, h: 3, c: 2 }) && same(at(r, A).each, { g: 2, h: 3, c: 10 }), 'a part of lot 2: one set, one level');
ok(same(mem.get('lots')[B], LOT), 'the other sets as they were');
[s, r] = await more({ lot: 2, ids: [A], c: 4, made: m0 }); ok(s === 409, 'the same request again adds nothing');
[s, r] = await more({ lot: 2, ids: [A], c: 3 }); ok(s === 400 && r.error === 'cap', 'the rest of lot 2 is 2, not 3');
[s, r] = await more({ lot: 2, ids: [A, B], ...LOT }); ok(s === 200 && r.n === (2 + 3 + 2) * size(A) + sum(LOT) * size(B), 'the whole of lot 2 for both: the one released in part is only filled up');
ok([A, B].every((id) => same(mem.get('lots')[id], { g: 4, h: 6, c: 12 }) && at(r, id).lot === 3 && at(r, id).runs.length === 2 && at(r, id).runs.every((x) => same(x, LOT))), 'two lots each, both full, lot 3 next');
[s, r] = await more({ lot: 1, ids: [C], ...LOT }); ok(s === 200 && at(r, C).lot === 2 && same(at(r, C).each, LOT), 'a new set comes out by the same way, as its lot 1');
let n = 0; const nums = {}; for (let i = 0; i < 900; i++) { [s, r] = await call('N' + i, '/open', { kind: 'wk' }); if (s !== 200) break; n += r.cards.length; }
for (const [k, u] of mem) if (k.startsWith('m:')) for (const [c, a] of Object.entries(u.s)) (nums[c] = nums[c] || []).push(...a);
ok(n === 22 * (size(A) + size(B)) + 11 * size(C), 'the packs give exactly what was released: ' + n);
ok(Object.entries(nums).every(([, a]) => new Set(a).size === a.length && Math.max(...a) === a.length), 'no number twice, none skipped');
