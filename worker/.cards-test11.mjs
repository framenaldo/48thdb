// every card of every set can be given and swapped (a set whose id has a hyphen, Kibou Ressha, once could not be): the bank and its route with a storage in memory (every figure here is made up for the test)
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
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + t)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
const keys = data.series.flatMap((x) => [...x.members.flatMap((m) => ['c', 'h', 'g'].map((f) => `${x.id}:${m}:${f}`)), ...(x.x || []).map((m) => `${x.id}:${m}:x`)]), A = 'a@x.com', B = 'b@y.com', HA = 'm:' + await hash(A), HB = 'm:' + await hash(B); let no = 0;
await call('OWNER', '/lot', { id: '*', g: 1, h: 2, c: 3 });
const fill = () => { for (const h of [HA, HB]) { const u = { c: {}, s: {}, ck: [], n: 1 }; for (const k of keys) { u.s[k] = [++no, ++no]; u.c[k] = 2; } mem.set(h, u); } };
fill(); let bad = [];
for (const k of keys) { [s, r] = await call(A, '/trade/new', { give: [k], want: [] }); if (s !== 200) bad.push(k); else await call(A, '/trade/cancel', { c: r.code }); } ok(!bad.length, `all ${keys.length} cards can be given ${bad.join()}`);
bad = []; const other = 'kimi:bnk-hoop:';
for (const x of data.series) { fill(); const c = `${x.id}:${x.members[0]}:c`, h = `${x.id}:${x.members[0]}:h`; let q; [s, r] = await call(A, '/trade/new', { give: [c], want: [c] }); if (s === 200) [s] = await call(B, '/trade/accept', { c: r.code }); [q, r] = await call(A, '/trade/new', { give: [other + 'h'], want: [], any: 'h' }); if (q === 200) [q] = await call(B, '/trade/accept', { c: r.code, pay: [h] }); if (s !== 200 || q !== 200) bad.push(x.id); } ok(!bad.length, `a swap, and a card of one's own picked to pay, in all ${data.series.length} sets ${bad.join()}`);
bad = []; fill(); for (const x of data.series) { [s, r] = await call('OWNER', '/find?k=' + `${x.id}:${x.members[0]}:g`); if (s !== 200 || !r.card) bad.push(x.id); } ok(!bad.length, `the owner can look one up in every set ${bad.join()}`);
for (const k of ['kimi', 'kimi:bnk-hoop:z', '-a:bnk-hoop:c', '../x:bnk-hoop:c', 'KIMI:bnk-hoop:c']) { [s] = await call(A, '/trade/new', { give: [k], want: [] }); ok(s === 400, 'not a card: ' + k); }
