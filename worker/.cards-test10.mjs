// the owner's search for a card said to be lost: the bank and its route with a storage in memory (every figure here is made up for the test)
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
[s] = await call(main, '/find'); ok(s === 403, 'nobody but the owner');
[s, r] = await call('OWNER', '/find'); ok(s === 200 && r.out > 0 && r.out === r.held && !r.miss.length && !r.twice && r.card === null, 'every card is in an album');
await give(sp[0], main, [K[2], K[1]]); [, r] = await call(sp[1], '/trade/new', { give: [K[2]], want: [K[2]] }); [s, r] = await call('OWNER', '/find?k=' + K[2]);
ok(r.card.out === r.card.at.reduce((a, x) => a + x.n, 0) && r.card.offers.length === 1 && !r.card.offers[0].gift && r.card.given.length === 1 && r.card.given[0].n === 1, 'who holds it, the open link, the gift noted'); ok(!JSON.stringify(r).includes('mainone@') && !JSON.stringify(r).includes(H), 'no address whole, no code');
{ const x = mem.get('m:' + H); x.s[K[2]].pop(); x.c[K[2]]--; } const was = JSON.stringify([...mem]); [s, r] = await call('OWNER', '/find?k=' + K[2]); ok(r.miss.length === 1 && r.miss[0].k === K[2] && r.miss[0].n === 1 && r.out - r.held === 1, 'one really lost is seen'); ok(JSON.stringify([...mem]) === was, 'nothing is written');
