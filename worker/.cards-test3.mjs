// packs handed out by a link: the bank and its route with a storage in memory (every figure here is made up for the test)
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
let s, r; const mk = { n: 3, each: 1, days: 7, name: 'ของขวัญ' };
[s, r] = await call('A', '/gift/new', mk); ok(s === 403, 'a reader cannot make a link');
[s, r] = await call('OWNER', '/gift/new', mk); ok(s === 409 && r.error === 'lot', 'no link before a lot is released');
[s, r] = await call('', '/sets'); ok(s === 200 && !r.sets.length, 'no set is named before it is released');
await call('OWNER', '/lot', { id: 'kimi', g: 1, h: 2, c: 3 });
[s, r] = await call('', '/sets'); ok(s === 200 && JSON.stringify(r) === '{"sets":["kimi"]}', 'signed out: which sets are out, and not a figure more');
for (const bad of [{ n: 0 }, { n: 1.5 }, { n: 1001 }, { each: 2 }, { days: 9 }, { n: 'x' }]) { [s] = await call('OWNER', '/gift/new', { ...mk, ...bad }); ok(s === 400, 'refused: ' + JSON.stringify(bad)); }
[s, r] = await call('OWNER', '/gift/new', { ...mk, n: 1000, each: 5 }); ok(s === 409, 'never more than the lot has left');
[s, r] = await call('OWNER', '/gift/new', mk); const c = r.code; ok(s === 200 && /^[A-Z0-9]{8}$/.test(c) && r.gifts[0].got === 0, 'the owner makes one');
[s, r] = await call('', '/gift?c=' + c); ok(s === 200 && r.st === 'ok' && Object.keys(r).sort().join() === 'each,name,st', 'signed out: open or not, and no figures');
[s, r] = await call('anon', '/gift?c=' + c); ok(s === 200 && r.st === 'ok', 'the same for a guest');
[s, r] = await call('anon', '/gift/take', { c }); ok(s === 401, 'a guest cannot take one');
[s, r] = await call('', '/gift?c=ZZZZZZZZ'); ok(s === 404, 'no such link');
[s, r] = await call('A', '/open', { kind: 'gift', c }); ok(s === 409, 'nothing to open before it is taken');
[s, r] = await call('A', '/gift/take', { c }); ok(s === 200 && r.packs.gift.length === 1 && !r.gifts, 'A takes a pack');
[s, r] = await call('A', '/gift/take', { c }); ok(s === 409 && r.error === 'had', 'only one an account');
[s, r] = await call('A', '/me'); ok(r.packs.gift[0].c === c && !('gifts' in r) && !('lot' in r), 'it waits in the list; a reader is sent none of the owner\'s figures');
[s, r] = await call('A', '/open', { kind: 'gift', c }); ok(s === 200 && r.cards.length === 1 && !r.packs.gift.length, 'and opens to one card');
[s, r] = await call('A', '/open', { kind: 'gift', c }); ok(s === 409, 'once only');
[s, r] = await call('A', '/gift?c=' + c); ok(r.st === 'had', 'the link remembers');
const all = await Promise.all(['B', 'C', 'D', 'E'].map((w) => call(w, '/gift/take', { c }))); ok(all.filter(([x]) => x === 200).length === 2 && all.filter(([, y]) => y.error === 'out').length === 2, 'four at once for the last two: two get one, two are told it is gone');
[s, r] = await call('', '/gift?c=' + c); ok(r.st === 'out', 'then the link says so');
[s, r] = await call('OWNER', '/me'); ok(r.gifts[0].got === 3 && r.gifts[0].st === 'out' && !JSON.stringify(r.gifts).includes('"got":['), 'the owner sees 3 of 3, never who');
[s, r] = await call('OWNER', '/gift/new', { ...mk, each: 5, name: '' }); const c2 = r.code; await call('A', '/gift/take', { c: c2 });
[s, r] = await call('A', '/gift/end', { c: c2 }); ok(s === 403, 'a reader cannot close one');
[s, r] = await call('OWNER', '/gift/end', { c: c2 }); ok(r.gifts[0].st === 'ended', 'the owner closes one');
[s, r] = await call('B', '/gift/take', { c: c2 }); ok(s === 409 && r.error === 'ended', 'nobody more can take from it');
[s, r] = await call('A', '/open', { kind: 'gift', c: c2 }); ok(s === 200 && r.cards.length === 5 && new Set(r.cards.map((x) => x.k.split(':')[1])).size === 5, 'a pack taken before still opens: five cards');
[s, r] = await call('OWNER', '/gift/new', mk); const c3 = r.code; { const g = mem.get('g:' + c3); g.exp = Date.now() - 1; } [s, r] = await call('B', '/gift/take', { c: c3 }); ok(r.error === 'ended', 'past its day');
for (let i = 0; i < 27; i++) [s, r] = await call('OWNER', '/gift/new', { ...mk, n: 1 }); ok(s === 200 && r.gifts.length === 30, 'thirty links kept');
[s, r] = await call('OWNER', '/gift/new', { ...mk, n: 1 }); ok(s === 200 && r.gifts.length === 30 && !mem.has('g:' + c), 'the oldest finished one makes room');
for (let i = 0; i < 3; i++) [s, r] = await call('OWNER', '/gift/new', { ...mk, n: 1 }); ok(s === 409 && r.error === 'many' && (await call('OWNER', '/me'))[1].gifts.every((g) => g.st === 'ok'), 'one still open is never dropped');
/* spare accounts: no pack for an address not verified */
const cg = (await call('OWNER', '/gift/end', { c: (await call('OWNER', '/me'))[1].gifts[0].c }), await call('OWNER', '/gift/new', { ...mk, n: 9 }))[1].code;
[s, r] = await call('NV1', '/me'); ok(s === 200 && r.packs.wk && !('ev' in r), 'not settled: the pack is there');
[s, r] = await call('NV1', '/open', { kind: 'wk' }); ok(s === 403 && r.error === 'verify' && (await call('NV1', '/me'))[1].packs.wk, 'and it does not open, nor is it used up');
[s, r] = await call('NV1', '/gift/take', { c: cg }); ok(s === 403 && r.error === 'verify' && (await call('OWNER', '/me'))[1].gifts[0].got === 0, 'nor can a gift pack be taken');
[s, r] = await call('GG1', '/open', { kind: 'wk' }); ok(s === 200, 'a linked Google account will do');
const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + t)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
const k1 = 'kimi:bnk-hoop:c'; for (const w of ['N1', 'N2']) { await call(w, '/open', { kind: 'wk' }); const x = mem.get('m:' + await hash(w)), at = w === 'N1' ? 91 : 92; x.c[k1] = (x.c[k1] || 0) + 1; x.s[k1] = [...(x.s[k1] || []), at]; }   // a Common each, whatever the pack held
[s, r] = await call('N1', '/trade/new', { give: [k1], want: [], any: 'c' }); const co = r.code; ok(s === 200, 'a new account can offer a swap at once'); [s, r] = await call('N2', '/trade/accept', { c: co, pay: [k1] }); ok(s === 200, 'and take one');

/* one mailbox, one reader; addresses that only look alike are listed, and the third is held (gate.js, .cards-test22.mjs) */
[s, r] = await call('fan.smg+a@gmail.com', '/open', { kind: 'wk' }); ok(s === 200, 'the first account of a mailbox opens'); for (const m of ['fansmg@gmail.com', 'FanSMG+2@googlemail.com']) { [s, r] = await call(m, '/open', { kind: 'wk' }); ok(s === 403 && ['same-box', 'hold'].includes(r.error), 'the same mailbox again: ' + m); [s, r] = await call(m, '/gift/take', { c: cg }); ok(s === 403 && ['same-box', 'hold'].includes(r.error), 'no gift pack either'); }
[s, r] = await call('fan.smg+a@gmail.com', '/ch/sum'); for (const m of ['oshi.fan01@gmail.com', 'oshifan02@gmail.com', 'oshi_fan3@hotmail.com', 'somebody@gmail.com', 'ab@x.com', 'ab1@x.com']) { await call(m, '/me'); [s, r] = await call(m, '/open', { kind: 'wk' }); ok(m.startsWith('oshi_fan3') ? s === 403 && r.error === 'hold' : s === 200, 'opens, but for the third of a name: ' + m); }
[s, r] = await call('A', '/alike'); ok(s === 403, 'nobody but the owner sees the list'); [s, r] = await call('OWNER', '/alike'); console.log('    ', JSON.stringify(r)); ok(r.groups.length === 2 && r.groups.some((g) => g.length === 3 && g.filter((x) => x.n === 1).length === 2), 'three that look alike, in one group');
ok(![...mem].some(([k, v]) => /oshifan|oshi\.fan01|somebody/.test(k + JSON.stringify(v))), 'no address is kept whole');

/* the lot runs out under a pack already taken: it waits */
const c4 = (await call('OWNER', '/me'))[1].gifts[0].c; await call('Z', '/gift/take', { c: c4 }); const lots = mem.get('lots'), out = {}; for (const id of data.series.find((x) => x.id === 'kimi').members) for (const f of 'ghc') out[`kimi:${id}:${f}`] = lots.kimi[f]; mem.set('lot:kimi', out); mem.delete('back:kimi');
[s, r] = await call('Z', '/open', { kind: 'gift', c: c4 }); ok(s === 409 && r.error === 'sold-out' && (await call('Z', '/me'))[1].packs.gift.length === 1, 'an empty lot uses no gift up');
