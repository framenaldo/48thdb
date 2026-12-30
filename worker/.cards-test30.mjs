// one address the owner looks up: whose it is, whose names are like it, and what the bank is told of it
import { CardBank, cardsRoute } from './cards.js';
import { known, odd } from './gate.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
globalThis.fetch = async (u) => ({ ok: true, json: async () => (/accounts:lookup/.test(u) ? { users: [{ createdAt: String(Date.parse('2027-06-01')), emailVerified: false }] } : data), body: 'img' });
const mem = new Map();
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') { if (Object.keys(k).length > 128) throw new Error('too many keys'); for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); } else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const o = { headers: {}, claims: async (r) => { const t = (r.headers.get('authorization') || '').slice(7), g = t.startsWith('G:'); return { sub: t.replace(/^G:/, ''), email_verified: true, email: t.replace(/^G:/, ''), firebase: { identities: g ? { 'google.com': [t] } : {} } }; }, owner: async (r) => r.headers.get('authorization') === 'Bearer owner@gmail.com' };
const OWN = 'owner@gmail.com', call = async (who, path, body) => { const url = new URL('https://api.test/cards' + path), r = await cardsRoute(new Request(url, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + who }, body: body ? JSON.stringify(body) : undefined }), env, url, o); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + t)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
const outs = () => [...mem].filter(([k]) => k.startsWith('lot:')).reduce((a, [, v]) => a + Object.values(v).reduce((x, y) => x + y, 0), 0), held = () => [...mem].filter(([k]) => k.startsWith('m:')).reduce((a, [, v]) => a + Object.values(v.s).flat().length, 0);
let s, r;
await call(OWN, '/me'); await call(OWN, '/lot', { id: '*', g: 1, h: 2, c: 5 });
for (const m of ['somchai53@hotmail.co.th', 'som.chai@gmail.com', 'somchai.k@gmail.com', 'other@gmail.com', 'abc1@gmail.com', 'abc2@gmail.com']) await call(m, '/me?dv=' + (m[0] === 'o' || m === 'somchai53@hotmail.co.th' ? 'aaaaaaaaaaaaaaaaaaaa' : 'b'.repeat(18) + m.length));
[s, r] = await call(OWN, '/alike', { mail: ' SomChai53@Hotmail.co.th ' }); ok(s === 200 && r.me && r.me.a === await hash('somchai53@hotmail.co.th') && r.me.m === 'somc•••53@hotmail.co.th', 'the account is found, before it opens a pack');
ok(r.n === 1 && r.l[0].a === await hash('som.chai@gmail.com'), 'one name like it; another letter is another name');
await call('somchai53@hotmail.co.th', '/open', { kind: 'wk' }); [s, r] = await call(OWN, '/alike', { mail: 'somchai53+x@hotmail.co.th' }); ok(r.me && r.me.n === 1 && r.me.c === 5, 'and after, by its mailbox, a +tag or not');
[s, r] = await call(OWN, '/alike', { mail: 'somchai99@yahoo.com' }); ok(!r.me && r.n === 2 && !r.hand, 'one never here: the two names like it');
[s, r] = await call(OWN, '/alike', { mail: 'nobody@yahoo.com' }); ok(!r.me && !r.n, 'none'); [s, r] = await call(OWN, '/alike', { mail: 'abc1@gmail.com' }); ok(r.me && r.short === 1 && !r.n, 'a short name is not compared');
for (const mail of ['', 'somchai', 'a b@c.d', '@x.co', 7]) { [s, r] = await call(OWN, '/alike', { mail }); ok(s === 400 && r.error === 'bad', 'not an address: ' + mail); }
[s, r] = await call('other@gmail.com', '/alike', { mail: 'somchai53@hotmail.co.th' }); ok(s === 403 && !r.me, 'nobody but the owner'); [s, r] = await call(OWN, '/alike'); ok(s === 200 && r.groups.length === 1, 'the list as before');
ok(![...mem].some(([k, v]) => /somchai|nobody/i.test(k + JSON.stringify(v))), 'no address is kept');
