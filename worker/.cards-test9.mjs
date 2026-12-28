// the week's limit on cards taken for nothing, and the owner taking such cards back: the bank and its route with a storage in memory (every figure here is made up for the test)
import { CardBank, cardsRoute } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), real = globalThis.fetch;
globalThis.fetch = async (u) => ({ ok: true, json: async () => (/accounts:lookup/.test(u) ? { users: [{ createdAt: String(Date.parse('2027-06-01')), emailVerified: false }] } : data), body: 'img' });
const mem = new Map();
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const o = { headers: {}, claims: async (r) => { const t = (r.headers.get('authorization') || '').slice(7); return !t ? null : t.startsWith('NV') ? { sub: t, email_verified: false, firebase: { sign_in_provider: 'password', identities: { email: ['x'] } } } : t.startsWith('GG') ? { sub: t, firebase: { sign_in_provider: 'password', identities: { 'google.com': ['1'] } } } : t === 'anon' ? { sub: 'x', firebase: { sign_in_provider: 'anonymous' } } : { sub: t, email_verified: true, ...(t.includes('@') ? { email: t } : {}) }; }, owner: async (r) => r.headers.get('authorization') === 'Bearer OWNER' };
const call = async (who, path, body) => { const url = new URL('https://api.test/cards' + path), r = await cardsRoute(new Request(url, { method: body ? 'POST' : 'GET', headers: who ? { authorization: 'Bearer ' + who } : {}, body: body ? JSON.stringify(body) : undefined }), env, url, o); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
let s, r;
await call('OWNER', '/lot', { id: 'kimi', g: 1, h: 2, c: 3 });
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + t)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
const K = ['kimi:bnk-hoop:c', 'kimi:bnk-hoop:h', 'kimi:bnk-hoop:g']; let no = 500;
const fill = async (w) => { await call(w, '/me'); await call(w, '/open', { kind: 'wk' }); const x = mem.get('m:' + await hash(w)); for (const k of K) for (let i = 0; i < 12; i++) { x.s[k] = [...(x.s[k] || []), ++no]; x.c[k] = x.s[k].length; } const l = mem.get('lot:kimi'); for (const k of K) l[k] = (l[k] || 0) + 12; };   // in the album and in the lot's count alike
const give = async (a, b, ks) => { const [q, x] = await call(a, '/trade/new', { give: ks, want: [] }); if (q !== 200) return [q, x]; return call(b, '/trade/accept', { c: x.code }); };
const main = 'mainone@x.com', sp = ['aa@x.com', 'bb@x.com', 'cc@x.com', 'dd@x.com'], pal = 'pal@y.com'; for (const w of [main, ...sp, pal, 'OWNER']) await fill(w);
const H = await hash(main), album = async (w) => (await call(w, '/me'))[1].album, all = (a) => Object.values(a).reduce((x, y) => x + y, 0), outs = () => Object.values(mem.get('lot:kimi')).reduce((x, y) => x + y, 0), backs = () => Object.values(mem.get('back:kimi') || {}).flat();
[s, r] = await give(sp[0], main, [K[0], K[0], K[1], K[2], K[2]]); ok(s === 200, 'five taken for nothing');
[s, r] = await call(sp[1], '/trade/new', { give: Array(11).fill(K[0]), want: [] }); ok(s === 400 && r.error === 'many', 'nor when they have eleven');
const link = async (w, ks) => (await call(w, '/trade/new', { give: ks, want: [] }))[1].code;
let c = await link(sp[1], [K[0], K[0], K[0], K[0], K[0], K[0]]); [s, r] = await call(main, '/trade?c=' + c); ok(r.free === 5 && r.can, 'the link says five more may be taken');
[s, r] = await call(main, '/trade/accept', { c }); ok(s === 429 && r.error === 'free' && r.free === 5, 'six are too many'); [s, r] = await call(pal, '/trade/accept', { c }); ok(s === 200, 'and the link still stands for a friend');
[s] = await give(sp[1], main, [K[0], K[0], K[0], K[0], K[0]]); ok(s === 200, 'five more fill the week'); [s] = await give(sp[2], main, [K[0]]); ok(s === 429, 'then not one');
{ const [, x] = await call(main, '/trade/new', { give: [K[2]], want: [K[2]] }); [s] = await call(sp[2], '/trade/accept', { c: x.code }); ok(s === 200, 'a swap goes on as before'); }
[s] = await give('OWNER', main, [K[0]]); ok(s === 200, "the owner's gift is outside the limit"); [s, r] = await call('OWNER', '/trade/new', { give: Array(6).fill(K[1]), want: [] }); ok(s === 200, 'and so are their links');
[s, r] = await call('OWNER', '/gave'); let g = r.to.find((x) => x.a === H); ok(g.sum === 10 && g.by === 2 && g.can.g + g.can.h + g.can.c === 9, 'ten given, nine still there (a Gold was swapped on)'); ok(r.to.every((x) => x.a !== undefined && !JSON.stringify(x).includes('mainone@')), 'no address whole');
[s] = await call(main, '/gave/back', { a: H, sum: 10 }); ok(s === 403, 'nobody but the owner takes back'); [s, r] = await call('OWNER', '/gave/back', { a: H, sum: 9 }); ok(s === 409, 'not when the figures have moved');
c = await link(main, [K[2]]); const had = all(await album(main)), out = outs(), nums = backs().length, exact = mem.get(`gv:${H}:${await hash(sp[0])}`).k.map((x) => x.join('#'));
[s, r] = await call('OWNER', '/gave/back', { a: H, sum: 10 }); ok(s === 200 && r.n === 9 && !!r.lot, 'nine back in the lot'); ok(all(await album(main)) === had - 9 && outs() === out - 9 && backs().length === nums + 9, 'the album, the lot and the numbers agree');
{ const x = mem.get('m:' + H); ok(!Object.entries(x.s).some(([k, l]) => l.some((no) => exact.includes(k + '#' + no))), 'the very cards that were given'); ok(Object.keys(x.s).every((k) => x.s[k].length === x.c[k]), 'count and numbers agree'); }
[s] = await call('OWNER', '/gave/back', { a: H, sum: 10 }); ok(s === 409, 'a request sent twice takes nothing more'); [s] = await give(sp[3], main, [K[0]]); ok(s === 429, 'and the week stays full');
[s, r] = await call('OWNER', '/gave'); ok(!r.to.some((x) => x.a === H), 'off the list');
/* counted before the cards themselves were noted: as many of that finish, and the first week starts from the count */
const old = 'old@z.com'; await fill(old); { const O = await hash(old); for (let i = 0; i < 32; i++) mem.set(`gv:${O}:${(100 + i).toString(16)}f`, { g: i ? 0 : 1, h: 0, c: i < 9 ? 1 : 0, at: Date.now() });
  const was = await album(old); [s, r] = await call('OWNER', '/gave'); g = r.to.find((x) => x.a === O); ok(g.by === 32 && g.from.length === 30 && g.sum === 10 && g.can.g === 1 && g.can.c === 9, '32 accounts told, 30 listed');
  [s, r] = await call('OWNER', '/gave/back', { a: O, sum: 10 }); const now = await album(old), of = (a, f) => Object.entries(a).filter(([k]) => k.endsWith(f)).reduce((x, [, n]) => x + n, 0); ok(r.n === 10 && of(was, ':g') - of(now, ':g') === 1 && of(was, ':h') === of(now, ':h') && of(was, ':c') - of(now, ':c') === 9, 'by finish');
  const day = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); if (day >= '2026-12-26' && day < '2027-01-02') { [s] = await give(sp[3], old, [K[0]]); ok(s === 429, 'this first week starts from what was counted'); } mem.get('m:' + O).fr = { w: '2026-12-19', n: 10 }; for (const k of [...mem.keys()]) if (k.startsWith('gv:' + O)) mem.delete(k); [s] = await give(sp[3], old, [K[0]]); ok(s === 200, 'a new week, ten again'); }

/* past the ten: nothing more for free, whole links only, nothing put back; a swap goes through (made up for the test) */
{ const t1 = 'toll1@x.com', from = 'giver9@x.com'; await fill(t1); await fill(from); const T1 = await hash(t1), F = await hash(from), day = new Date(Date.now() + 7 * 36e5), w = new Date(+day - ((day.getUTCDay() + 1) % 7) * 864e5).toISOString().slice(0, 10); mem.get('m:' + T1).fr = { w, n: 8 };
  const tot = () => all(mem.get('m:' + T1).c), lnk = await link(from, [K[0], K[2], K[0], K[1]]); [s, r] = await call(t1, '/trade?c=' + lnk); ok(r.free === 2 && !('toll' in r), 'two more for free, and no price named');
  const was = tot(), out = outs(), nums = backs().length; [s, r] = await call(t1, '/trade/accept', { c: lnk }); ok(s === 429 && r.error === 'free' && r.free === 2, 'four are too many'); [s, r] = await call(t1, '/trade/accept', { c: lnk, pay: [K[0], K[0]] }); ok(s === 429 && r.error === 'free', 'nor for two put back, as an old page would ask');
  ok(tot() === was && outs() === out && backs().length === nums && mem.has('o:' + lnk), 'nothing has moved, and the link still stands');
  [s, r] = await give(from, t1, [K[0], K[2]]); ok(s === 200 && !('paid' in r) && tot() === was + 2, 'a new link of two is taken'); const g9 = mem.get(`gv:${T1}:${F}`); ok(g9.g === 1 && g9.c === 1 && g9.k.length === 2 && mem.get('m:' + T1).fr.n === 10, 'counted, and the week is full');
  [s, r] = await give(from, t1, [K[0]]); ok(s === 429 && r.free === 0, 'then not one'); { const [, x] = await call(from, '/trade/new', { give: [K[2]], want: [K[2]] }); [s] = await call(t1, '/trade/accept', { c: x.code }); ok(s === 200 && tot() === was + 2, 'but a swap goes through'); }
  { const [, x] = await call(from, '/trade/new', { give: [K[0]], want: [], any: 'c' }); [s] = await call(t1, '/trade/accept', { c: x.code, pay: [K[0]] }); ok(s === 200, 'and so does one of any card'); }
  const u9 = mem.get('m:' + T1); ok(Object.keys(u9.s).every((k) => u9.s[k].length === u9.c[k] && new Set(u9.s[k]).size === u9.c[k]), 'count and numbers agree still'); }
