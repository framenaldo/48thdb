// the hour the week's pack opens, set by the owner (2 Jan 2027): /cards/wk/at. Made-up figures
import { CardBank } from './cards.js'; import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), xs = data.series.filter((s) => (s.x || []).length).slice(0, 2).map((s) => s.id), D = { ...data, series: data.series.filter((s) => [...xs, 'sawmhuay'].includes(s.id)) }; globalThis.fetch = async () => ({ ok: true, json: async () => D });
let now = Date.parse('2027-01-02T10:00:00+07:00'); Date.now = () => (now += 5); const T = (t) => Date.parse(t + ':00+07:00');
const tick = () => new Promise((y) => setTimeout(y, 0)), mem = new Map(), storage = { get: async (k) => { await tick(); return structuredClone(mem.get(k)); }, put: async (k, v) => { await tick(); if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix, limit = 1e9, startAfter = '' }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit)) };
let bank = new CardBank({ storage }); const call = async (who, p, b) => { const r = await bank.fetch(new Request('https://bank' + p, { method: b ? 'POST' : 'GET', headers: { 'x-u': who, 'x-h': who, 'x-uid': who, 'x-ev': '1', ...(who === 'own' ? { 'x-own': '1' } : {}) }, body: b && JSON.stringify(b) })); return [r.status, await r.json()]; };
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); }, sum = (l) => l.reduce((a, x) => a + (x.of ? x.of.g + x.of.h + x.of.c : 0), 0);
const all = D.series.map((x) => x.id), N = D.series.reduce((a, x) => a + x.members.length, 0); let s, r;
for (const id of all) await call('own', '/lot', { id, g: 2, h: 5, c: 20 });
await call('own', '/lot', { id: all[0], g: 60, h: 60, c: 60 });
[s] = await call('a', '/wk/at', { m: 60, w: '2027-01-09' }); ok(s === 403, 'the owner alone'); [s, r] = await call('a', '/me'); ok(r.packs.wk && !r.packs.wkAt && !('wko' in r), 'a reader: open now, and nothing of the owner\'s', r.packs);
[, r] = await call('own', '/me'); ok(r.wko.w === '2027-01-09' && r.wko.m === 0 && r.wko.at === T('2027-01-09T00:00'), 'midnight till it is set, and the next Saturday is the one to set', r.wko);
for (const m of [-1, 1440, 1.5, '20', null]) { [s] = await call('own', '/wk/at', { m, w: '2027-01-09' }); ok(s === 400, 'no such time ' + m); }
[s, r] = await call('own', '/wk/at', { m: 1200, w: '2027-01-02' }); ok(s === 409 && r.error === 'moved', 'a pack that is open is never shut again');
[s, r] = await call('own', '/wk/at', { m: 1200, w: '2027-01-09' }); ok(s === 200 && r.wko.at === T('2027-01-09T20:00') && r.packs.wk, 'every Saturday at 20:00, and this week stays open', r);
[s] = await call('a', '/open', { kind: 'wk' }); ok(s === 200, 'this week opens as before'); [, r] = await call('a', '/me'); ok(!r.packs.wk && !r.packs.wkAt && r.packs.wkTo === T('2027-01-09T20:00'), 'then told when the next one comes', r.packs);
now = T('2027-01-08T23:59'); [, r] = await call('b', '/me'); ok(r.packs.wk, 'last week\'s can be opened to the last minute of Friday');
now = T('2027-01-09T00:00') + 5; bank = new CardBank({ storage }); [, r] = await call('a', '/me'); ok(!r.packs.wk && r.packs.wkAt === T('2027-01-09T20:00'), 'shut from midnight, the bank started anew', r.packs); [, r] = await call('b', '/me'); ok(!r.packs.wk && r.packs.wkAt, 'whoever did not open last week\'s waits too');
[s, r] = await call('a', '/open', { kind: 'wk' }); ok(s === 409 && r.error === 'shut', 'and the bank holds to it', r);
[s, r] = await call('own', '/wk/at', { m: 1140, w: '2027-01-09', one: true }); ok(s === 200 && r.wko.one && r.wko.m === 1200 && r.wko.at === T('2027-01-09T19:00'), 'this Saturday alone, an hour sooner', r.wko);
now = T('2027-01-09T19:00') - 2000; [s] = await call('a', '/open', { kind: 'wk' }); ok(s === 409, 'two seconds early: no'); now = T('2027-01-09T19:00'); [s] = await call('a', '/open', { kind: 'wk' }); ok(s === 200, 'at the hour it opens'); [s] = await call('a', '/open', { kind: 'wk' }); ok(s === 409, 'once');
[, r] = await call('b', '/me'); ok(r.packs.wk && r.packs.wkTo === T('2027-01-16T20:00'), 'the Saturday after is 20:00 again', r.packs);
[s, r] = await call('own', '/wk/at', { m: 0, w: '2027-01-16' }); ok(r.wko.m === 0 && !r.wko.one && mem.get('wko').length === 3, 'back to midnight', [r.wko, mem.get('wko')]);
[, r] = await call('b', '/me'); ok(r.packs.wk, 'and what is open stays open'); now = T('2027-01-16T00:00') + 5; [, r] = await call('a', '/me'); ok(r.packs.wk, 'midnight, as before');
await call('own', '/wk/at', { m: 1200, w: '2027-01-23' }); await call('own', '/wk/at', { m: 600, w: '2027-01-23', one: true }); [, r] = await call('own', '/wk/at', { m: 660, w: '2027-01-23' }); ok(!r.wko.one && r.wko.m === 660, 'every Saturday goes before the one alone when it is set after it', r.wko);
now = T('2027-01-23T09:00'); [, r] = await call('b', '/me'); ok(!r.packs.wk, 'shut in the morning'); await call('own', '/wk/at', { m: 480, w: '2027-01-23' }); [s] = await call('b', '/open', { kind: 'wk' }); ok(s === 200, 'an hour gone by opens it at once');
console.log(bad ? bad + ' FAILED' : 'all fine');
