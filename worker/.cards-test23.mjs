// probably one person: what is noted, what the owner is shown, and that it goes after 14 days (every figure here is made up for the test)
import { CardBank, cardsRoute } from './cards.js';
import { hands, netOf, noteIn } from './gate.js';
import { bankJob } from './cardback.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
globalThis.fetch = async (u) => ({ ok: true, json: async () => (/accounts:lookup/.test(u) ? { users: [{ createdAt: '0', emailVerified: true }] } : data), body: 'img' });
let now = Date.parse('2027-07-03T03:00:00Z'); Date.now = () => now; const min = 6e4;
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k),
  list: async ({ prefix = '', limit = 1e9, startAfter = '' } = {}) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit)) };
const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const o = { headers: {}, claims: async (r) => { const t = (r.headers.get('authorization') || '').slice(7); return { sub: t, email_verified: true, email: t }; }, owner: async (r) => r.headers.get('authorization') === 'Bearer owner@gmail.com' };
const OWN = 'owner@gmail.com', call = async (who, path, body, ip = '1.1.1.1', extra = {}) => { const url = new URL('https://api.test/cards' + path), r = await cardsRoute(new Request(url, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + who, 'cf-connecting-ip': ip, ...extra }, body: body ? JSON.stringify(body) : undefined }), env, url, o); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
let s, r; const dev = (c) => c.repeat(16), open = (w, d, ip) => call(w, '/open', { kind: 'wk', dv: dev(d) }, ip);
ok(netOf('203.0.113.9') === '203.0.113.9' && netOf('2001:db8:1:2:aaaa::1') === '2001:db8:1:2' && netOf('2001:0db8:1:2::9') === '2001:db8:1:2' && netOf('2001:db8::1') === '2001:db8:0:0' && netOf('::ffff:1.2.3.4') === '1.2.3.4' && netOf('') === '' && netOf('x') === '', 'a network of an address');
ok(noteIn(undefined, '', '', now) === null && noteIn(noteIn(undefined, 'd', '', now), 'd', '', now + 1000) === null, 'nothing new, nothing written');
{ const g = hands([['a', { d: { x: now } }], ['b', { d: { x: now, y: now } }], ['c', { d: { y: now } }], ['z', { d: { q: now } }]], now); ok(g.length === 1 && g[0].l.length === 3, 'a chain of devices is one group'); }
{ const t = (m) => now - m * min, g = hands([['a', { i: [['n', t(100)]] }], ['b', { i: [['n', t(90)]] }], ['c', { i: [['n', t(80)]] }], ['d', { i: [['n', t(20)]] }]], now); ok(g.length === 1 && g[0].l.join() === 'a,b,c', 'one network, and close in time'); }
await call(OWN, '/me?dv=' + dev('a')); await call(OWN, '/lot', { id: '*', g: 1, h: 2, c: 5 });
/* one device, names that are nothing alike */
for (const [w, i] of [['mango@gmail.com', 0], ['sunday@hotmail.com', 1], ['bluebird@gmail.com', 2]]) { now += min; await call(w, '/me?dv=' + dev('a')); [s] = await open(w, 'a', '9.9.9.' + i); if (s !== 200) ok(false, 'opens'); }
/* one network, each on a device of its own; and strangers there an hour later */
now += 60 * min; for (const [w, d] of [['kiwi@gmail.com', 'k'], ['stone@gmail.com', 's'], ['river@gmail.com', 'r']]) { now += 2 * min; await call(w, '/me?dv=' + dev(d)); await open(w, d, '5.5.5.5'); }
now += 60 * min; for (const [w, d] of [['one1x@gmail.com', '1'], ['twotwo@gmail.com', '2']]) { await call(w, '/me?dv=' + dev(d)); await open(w, d, '5.5.5.5'); }
[s, r] = await call(OWN, '/same'); ok(s === 200 && r.groups.length === 2 && r.groups[0].dev === 1 && r.groups[0].l.length === 3 && r.groups[0].l[0].m.startsWith('man') && !r.groups[1].dev && r.groups[1].ip === 1 && r.groups[1].l.length === 3, 'two groups, the device first; two strangers on one network are no clue');
ok(!JSON.stringify(r).includes('owner') && !JSON.stringify([...mem]).includes('5.5.5.5') && !JSON.stringify([...mem]).includes(dev('a')), 'the owner is not in it, and no address or device number is kept as it is');
[s] = await call('mango@gmail.com', '/same'); ok(s === 403, 'nobody but the owner');
[s, r] = await call('river@gmail.com', '/me'); ok(!r.hold && !JSON.stringify(r).includes('dev'), 'nobody is held by it, or told');
/* gifts to one account */
for (const w of ['kiwi@gmail.com', 'stone@gmail.com']) { const k = Object.keys((await call(w, '/me'))[1].album)[0], x = (await call(w, '/trade/new', { give: [k], want: [] }))[1]; await call('mango@gmail.com', '/trade/accept', { c: x.code }); }
[s, r] = await call(OWN, '/same'); { const g = r.groups.find((x) => !x.dev); ok(g.to.length === 1 && g.to[0].n === 2 && g.to[0].m.startsWith('man'), 'and that their cards went to one account'); }
/* what the owner does */
const g0 = r.groups.find((x) => x.dev).l.map((x) => x.a); await call(OWN, '/hold', { ids: g0.slice(1), ok: false }); [s, r] = await call('sunday@hotmail.com', '/me'); ok(r.hold === 'many', 'held by the owner, and told so'); [s, r] = await call('sunday@hotmail.com', '/box', { side: 'l' }); ok(s === 403 && r.why === 'many', 'no new cards');
[s, r] = await call(OWN, '/same'); ok(r.groups.find((x) => x.dev).l.filter((x) => x.st === 'hold').length === 2, 'the group says so'); await call(OWN, '/hold', { ids: g0.slice(1), ok: true }); [s, r] = await call(OWN, '/same'); ok(!r.groups.some((x) => x.dev), 'let through, it is settled');
await call('newname@gmail.com', '/me?dv=' + dev('a')); [s, r] = await call(OWN, '/same'); ok(r.groups[0].dev && r.groups[0].l.length === 4, 'a new name on that device brings it back');
/* a made-up header, copies, and the end of it */
await call('fake@gmail.com', '/box', { side: 'l', dv: 'x<script>' }, '7.7.7.7', { 'x-ip': '5.5.5.5' }); ok(![...mem].some(([k, v]) => k.startsWith('nt:') && JSON.stringify(v).includes('script')), 'a device number that is not one is left out');
const copy = await (await bankJob(bank, '/job/copy', new Request('https://bank/job/copy', { method: 'POST' }))).text(); ok(!/"nt:|"ntsalt/.test(copy) && copy.includes('"m:'), 'it is in no copy');
ok([...mem.keys()].some((k) => k.startsWith('nt:')), 'still noted'); now += 15 * 864e5; [s, r] = await call(OWN, '/same'); ok(!r.groups.length, 'after 14 days nothing is shown'); await bankJob(bank, '/job/copy', new Request('https://bank/job/copy', { method: 'POST' })); ok(![...mem.keys()].some((k) => k.startsWith('nt:')), 'nor kept');
