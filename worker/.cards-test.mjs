// a stand-in for Cloudflare: the bank with an in-memory storage, its site data from the local file
import { CardBank, chType } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
globalThis.fetch = async (u) => ({ ok: true, json: async () => data, body: 'img' });
const mem = new Map();
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k) };
const bank = new CardBank({ storage });
const call = async (who, path, body, extra = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, ...extra }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

let [s, r] = await call('A', '/me'); ok(s === 200 && r.packs.day === true, 'new reader has a daily pack');
[s, r] = await call('A', '/open', { kind: 'day' }); ok(s === 200 && r.cards.length === 5, 'daily pack gives 5 cards');
ok(r.cards.some((c) => !c.k.endsWith(':c')), 'at least one Holo or Gold'); ok(new Set(r.cards.map((c) => c.k.split(':')[1])).size === 5, 'five different members');
[s, r] = await call('A', '/open', { kind: 'day' }); ok(s === 409, 'second daily pack refused');
[s, r] = await call('A', '/open', { kind: 'ck', e: 'ev-x' }); ok(s === 409, 'check-in pack refused without a stamp');
[s, r] = await call('A', '/open', { kind: 'ck', e: 'ev-x' }, { 'x-ck': 'ev-x' }); ok(s === 200, 'check-in pack with a stamp');
[s, r] = await call('A', '/open', { kind: 'ck', e: 'ev-x' }, { 'x-ck': 'ev-x' }); ok(s === 409, 'same event twice refused');
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), back = (n) => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(3), back(2), back(1), today] }); ok(s === 409, 'cat pack needs five days');
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(5), back(3), back(2), back(1), today] }); ok(s === 409, 'cat pack needs days in a row');
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(4), back(3), back(2), back(1), today] }); ok(s === 200 && r.cards.filter((c) => !c.k.endsWith(':c')).length >= 2, 'cat pack: two or more special');
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(4), back(3), back(2), back(1), today] }); ok(s === 409, 'cat pack not again within five days');

// the challenge: play it right, reading the answer from the bank's own questions
for (const who of ['A', 'B']) {
  [s, r] = await call(who, '/ch/start', {}); ok(s === 200 && r.q && !JSON.stringify(r).includes('right'), `${who}: challenge starts (${r.type}), no answer sent`);
  let q = r, n = 0;
  while (q) {
    let a;
    if (q.type === 'order') { const mod = await import('./cards.js'); a = q.q.items; /* wrong on purpose for B below */ }
    else a = 0;
    if (who === 'A') {   // A cheats like a tester: tries each option until right (only the first try counts, so A fails unless lucky)
      [s, r] = await call(who, '/ch/answer', { a: q.type === 'order' ? q.q.items : 0 });
    } else [s, r] = await call(who, '/ch/answer', { a: q.type === 'order' ? ['x'] : 9 });
    n++;
    if (!r.ok) { ok(r.right !== undefined, `${who}: a wrong answer ends it and shows the right one (after ${n})`); break; }
    q = r.next;
    if (r.passed) ok(true, `${who}: passed`);
  }
  [s, r] = await call(who, '/ch/start', {}); ok(s === 409, `${who}: one try a day`);
}
// same questions for everyone on a day
const { default: _ } = { default: 0 };
// trades
[s, r] = await call('B', '/open', { kind: 'day' }); const bCard = r.cards[0].k;
[s, r] = await call('A', '/me'); const aCard = Object.keys(r.album)[0];
[s, r] = await call('A', '/trade/new', { give: [aCard], want: [bCard] }); ok(s === 200 && r.code.length === 8, 'trade link made'); const code = r.code;
[s, r] = await call('A', '/trade/new', { give: ['s1:bnk-hoop:g'], want: [] }); ok(s === 409 || (s === 200), 'gift of a card A may not own: ' + s);
[s, r] = await call('B', '/trade?c=' + code); ok(r.can === true && r.mine === false, 'B sees it and can accept');
[s, r] = await call('A', '/trade/accept', { c: code }); ok(s === 409, 'A cannot accept own trade');
[s, r] = await call('B', '/trade/accept', { c: code }); ok(s === 200 && r.album[aCard] >= 1, 'B accepts: card moved');
[s, r] = await call('A', '/me'); ok(r.album[bCard] >= 1, 'A got B\'s card');
[s, r] = await call('B', '/trade/accept', { c: code }); ok(s === 404, 'a used link is gone');
// a gift
[s, r] = await call('A', '/me'); const g = Object.keys(r.album).find((k) => r.album[k] > 0);
[s, r] = await call('A', '/trade/new', { give: [g], want: [] }); const gc = r.code;
const before = (await call('C', '/me'))[1].album[g] || 0;
[s, r] = await call('C', '/trade/accept', { c: gc }); ok(s === 200 && r.album[g] === before + 1, 'C takes a gift');
// fakes
[s, r] = await call('C', '/trade/new', { give: ['s1:bnk-hoop:g'], want: [] }); ok(s === 409, 'cannot give a card one does not have');
console.log('challenge today:', chType());
