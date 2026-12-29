// the cat given another look for a card (POST /cards/look): as her name is, and the two apart from each other
import { CardBank } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), D3 = { ...data, series: data.series.slice(-3) }; globalThis.fetch = async () => ({ ok: true, json: async () => D3 });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix, startAfter = '', limit = 1e9 }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit)) };
let now = Date.parse('2026-12-28T18:00:00+07:00'); Date.now = () => (now += 5); const bank = new CardBank({ storage });
const call = async (who, path, body, x = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...x }, body: body && JSON.stringify(body) })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); }, log = async (w) => (await call(w, '/trade/log'))[1].l, S0 = D3.series[1], M = S0.members, K = (i, f) => `${S0.id}:${M[i]}:${f}`; let no = 100;
const give = (w, ...ks) => { const u = mem.get('m:' + w) || { c: {}, s: {}, ck: [], n: 0 }; for (const k of ks) { u.s[k] = [...(u.s[k] || []), ++no]; u.c[k] = u.s[k].length; } mem.set('m:' + w, u); };
mem.set('lots', { [S0.id]: { g: 9, h: 9, c: 9 } }); mem.set('lot:' + S0.id, { [K(0, 'c')]: 3, [K(1, 'g')]: 1 });
give('A', K(0, 'c'), K(0, 'c'), K(1, 'g')); const nos = mem.get('m:A').s[K(0, 'c')]; let s, r;
[s, r] = await call('A', '/look', { k: K(0, 'c'), id: '1700000000000-1' }); ok(s === 200 && r.album[K(0, 'c')] === 1, 'one card less in the album');
ok(mem.get('lot:' + S0.id)[K(0, 'c')] === 2 && mem.get('back:' + S0.id)[K(0, 'c')][0] === nos[1], 'and back in its lot, under its number');
let l = await log('A'); ok(l.length === 1 && l[0].t === 'look' && l[0].out[0] === K(0, 'c'), 'it is in the reader’s own history');
[s, r] = await call('A', '/look', { k: K(1, 'g'), id: '1700000000000-1' }); ok(s === 200 && r.album[K(1, 'g')] === 1 && (await log('A')).length === 1, 'asked again for the same name: no second card');
[s, r] = await call('A', '/look', { k: K(2, 'c'), id: '1700000000000-2' }); ok(s === 409 && r.error === 'not-yours', 'not with a card they do not hold');
await call('A', '/trade/new', { give: [K(0, 'c')], want: [] }); [s, r] = await call('A', '/look', { k: K(0, 'c'), id: '1700000000000-2' }); ok(s === 409 && r.error === 'offer' && mem.get('m:A').c[K(0, 'c')] === 1, 'not one in an open trade');
[s, r] = await call('A', '/look', { k: K(1, 'g'), id: '1700000000000-2' }); ok(s === 200 && !r.album[K(1, 'g')], 'the next name takes another');
for (const b of [{}, { k: K(0, 'c') }, { k: K(0, 'c'), id: 'x' }, { k: '../:a:c', id: '1-1' }]) { [s] = await call('A', '/look', b); ok(s === 400, 'nonsense is turned away'); }
[s] = await call('', '/look', { k: K(0, 'c'), id: '1-1' }); ok(s === 401, 'nor signed out');
give('B', K(0, 'c'), K(0, 'c')); [s] = await call('B', '/name', { k: K(0, 'c'), id: '1700000000000-1' }); [, r] = await call('B', '/look', { k: K(0, 'c'), id: '1700000000000-1' });
l = await log('B'); ok(s === 200 && !r.album[K(0, 'c')] && l.length === 2 && l.map((x) => x.t).sort().join() === 'look,name', 'a name and a look under the same number are two changes, a card each');
