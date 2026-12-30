// a crowd at one mail service: more accounts at once than a list of hundreds (the owner, 29 Dec 2026: holding a whole service was turned down). Every figure here is made up for the test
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
let s, r; const N = 1200, W = (i) => `${(i * 7919 % 46656).toString(36).padStart(3, 'q')}${(i * 104729) % 90000 + 10000}x@bulkmail.test`, time = async (m, f, most) => { const t = Date.now(), x = await f(), ms = Date.now() - t; ok(ms < most, `${m}: ${ms} ms`); return x; };
await call(OWN, '/me'); await call(OWN, '/lot', { id: '*', g: 2, h: 4, c: 12 });
for (let i = 0; i < N; i++) { [s] = await call(W(i), '/open', { kind: 'wk' }); if (s !== 200) { ok(false, 'a pack: ' + i + ' ' + s); break; } }
const all = held(); ok(all === N * 5 && outs() === all, 'packs opened by all of them'); const ids = await Promise.all([...Array(N).keys()].map((i) => hash(W(i))));
[s, r] = await time('the list', () => call(OWN, '/alike'), 5000); ok(r.gate.list[0].l.length === N, 'every one of them in it');
[s, r] = await time('held at once', () => call(OWN, '/hold', { ids, ok: false }), 5000); ok(s === 200 && r.held === N && r.gate.list[0].l.every((x) => x.st === 'hold'), 'all on hold');
[s, r] = await call(W(5), '/me'); ok(r.hold === 'many' && Object.keys(r.album).length > 0, 'one of them: no new packs, its album there');
[s, r] = await call(OWN, '/hold', { ids, ok: true }); ok(s === 200 && r.held === 0, 'let through at once'); [s] = await call(W(5), '/hold', { ids, ok: true }); ok(s === 403, 'the owner alone');
[s, r] = await time('what they hold', () => call(OWN, '/hold/see', { ids }), 5000); ok(r.n === N && r.sum === all, 'counted');
[s, r] = await time('taken back at once', () => call(OWN, '/hold/back', { ids, sum: all }), 15000); ok(s === 200 && r.n === all && held() === 0 && outs() === 0 && r.held === N, 'every card back in its lot, and all on hold');
/* throw-away services: from a public list, asked for once, and the page goes on without it */
{ const list = '\n'.repeat(50000) + 'bulkmail.test\nother.example\n', old = globalThis.fetch; let n = 0, down = true; bank.tw = null; const got = []; globalThis.fetch = async (u, o) => { if (!/disposable/.test(u)) return old(u, o); n++; got.push(String(u)); if (down) throw new Error('down'); return { ok: true, text: async () => list }; };
  [s, r] = await call(OWN, '/alike'); ok(s === 200 && r.gate.tmp === false && !r.gate.list[0].tmp, 'no list, no marks, and the page is told'); down = false; bank.tw = null; await call('a@real.example', '/me'); await call('b@x.bulkmail.test', '/me'); await call('c@notbulkmail.test', '/me');
  [s, r] = await call(OWN, '/alike'); const of = (d) => r.gate.list.find((x) => x.d === d).tmp; ok(r.gate.tmp && of('bulkmail.test') === 1 && of('x.bulkmail.test') === 1 && !of('real.example') && !of('notbulkmail.test'), 'the ones on the list are marked, those under them too, no others'); await call(OWN, '/alike'); ok(n === 2 && got.every((u) => u === got[0] && !u.includes('?')), 'asked once, and nobody named in it');
  [s, r] = await call('a@real.example', '/me'); ok(!r.hold, 'one on no list plays'); [s, r] = await call('b@x.bulkmail.test', '/me'); ok(r.hold === 'mail', 'one on it is shut'); globalThis.fetch = old; }
[s] = await call(OWN, '/hold', { ids: [...Array(5001).keys()].map((i) => i.toString(16).padStart(24, '0')), ok: false }); ok(s === 400, 'there is still an end to it');
