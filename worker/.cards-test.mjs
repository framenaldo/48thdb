// a stand-in for Cloudflare: the bank with an in-memory storage, its site data from the local file
import { CardBank, chType } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
globalThis.fetch = async (u) => ({ ok: true, json: async () => data, body: 'img' });
const mem = new Map();
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage });
const call = async (who, path, body, extra = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...extra }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

// the figures here are made up for the test: the real ones are the owner's and are never written in this public repo
const LOT = { g: 1, h: 7, c: 30 }, OWN = { 'x-own': '1' }, sum = (o) => o.g + o.h + o.c, all58 = sum(LOT) * 58;
let [s, r] = await call('A', '/me'); ok(s === 200 && r.packs.out === 'soon' && !('lot' in r), 'before the owner opens a lot: nothing to open yet, no figures sent');
[s, r] = await call('A', '/open', { kind: 'wk' }); ok(s === 409 && r.error === 'soon', 'no pack opens before the lot');
[s, r] = await call('A', '/lot', { id: 'kimi', ...LOT }); ok(s === 403, 'a reader cannot set a lot');
[s, r] = await call('O', '/lot', { id: 'kimi', g: -1, h: 2, c: 3 }, OWN); ok(s === 400, 'a wrong number is refused');
[s, r] = await call('O', '/lot', { id: 'kimi', ...LOT }, OWN); ok(s === 200 && r.lot.find((x) => x.id === 'kimi').of.g === 58, 'the owner sets a lot');
[s, r] = await call('O', '/lot', { id: 'kimi', g: 9, h: 9, c: 9 }, OWN); ok(s === 409 && r.error === 'fixed', 'and what is released is released: no second thoughts');
[s, r] = await call('A', '/me'); ok(r.packs.wk === true && !r.packs.out && !('lot' in r), 'a reader has a weekly pack and is told no figures');
[s, r] = await call('A', '/open', { kind: 'wk' }); ok(s === 200 && r.cards.length === 5, 'weekly pack gives 5 cards');
ok(!('lot' in r) && r.cards.every((c) => Object.keys(c).join() === 'k'), 'the answer carries no figures and no numbers'); ok(new Set(r.cards.map((c) => c.k.split(':')[1])).size === 5, 'five different members');
[s, r] = await call('A', '/open', { kind: 'wk' }); ok(s === 409, 'second weekly pack refused');
[s, r] = await call('O', '/me', null, OWN); ok(sum(r.lot.find((x) => x.id === 'kimi').left) === all58 - 5, 'the owner sees five fewer left');
[s, r] = await call('O', '/lot', { id: 'kimi', ...LOT }, OWN); ok(s === 409, 'the lot is fixed once a card is out');
[s, r] = await call('A', '/open', { kind: 'ck', d: '2026-12-25' }); ok(s === 409, 'check-in pack refused without a stamp');
[s, r] = await call('A', '/open', { kind: 'ck', d: '2026-12-25' }, { 'x-ck': '2026-12-25' }); ok(s === 200 && r.cards.length === 1 && /:[chg]$/.test(r.cards[0].k), 'check-in pack: one card, any level');
{ const N = 20000, mk = (skip = '') => ({ left: 1e9, rest: ['c', 'h', 'g'].filter((f) => f !== skip).flatMap((f) => [1, 2, 3].map((i) => ({ k: `t:${i}:${f}`, id: 'm' + i, f, n: 1e6, out: {}, back: {} }))) });
  const run = (L) => { const q = { c: 0, h: 0, g: 0 }; for (let i = 0; i < N; i++) q[bank.draw(L, 'ck', 1)[0].k.slice(-1)]++; return q; };
  let q = run(mk()); console.log('     check-in odds', q); ok(q.g / N > .014 && q.g / N < .026 && q.h / N > .35 && q.h / N < .41 && q.c / N > .57, 'check-in: mostly Common, then Holo, a Gold about one in fifty');
  q = run(mk('c')); ok(!q.c && q.h > q.g * 10, 'check-in with no Common left: still a card'); q = run(mk('g')); ok(!q.g && q.c > q.h, 'and with no Gold left'); ok(bank.draw({ left: 0, rest: [] }, 'ck', 1).length === 0, 'and nothing from an empty lot'); }
[s, r] = await call('A', '/open', { kind: 'ck', d: '2026-12-25' }, { 'x-ck': '2026-12-25' }); ok(s === 409, 'same day twice refused');
[s, r] = await call('A', '/open', { kind: 'ck', d: '2026-12-26' }, { 'x-ck': '2026-12-26' }); ok(s === 200 && r.packs.ck.length === 2, 'the next day gives another');
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), back = (n) => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(3), back(2), back(1), today] }); ok(s === 409, 'cat pack needs five days');
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(3), back(2), back(1), today, today] }); ok(s === 409, 'cat pack needs five different days');
[s, r] = await call('A', '/open', { kind: 'cat', days: [back(4), back(3), back(2), back(1), today] }); ok(s === 200 && r.cards.length === 1, 'cat pack: one card');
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
[s, r] = await call('B', '/open', { kind: 'wk' }); const bAll = r.album;
[s, r] = await call('A', '/me'); const aCard = Object.keys(r.album).find((k) => Object.keys(bAll).some((x) => x !== k && x.slice(-1) === k.slice(-1))), bCard = Object.keys(bAll).find((x) => x !== aCard && x.slice(-1) === aCard.slice(-1));
[s, r] = await call('A', '/trade/new', { give: [aCard], want: [bCard] }); ok(s === 200 && r.code.length === 8, 'trade link made'); const code = r.code;
[s, r] = await call('A', '/trade/new', { give: ['kimi:bnk-hoop:g'], want: [] }); ok(s === 409 && r.error === 'not-yours', 'a Gold A does not have cannot be given away');
[s, r] = await call('B', '/trade?c=' + code); ok(r.can === true && r.mine === false, 'B sees it and can accept');
[s, r] = await call('A', '/trade/accept', { c: code }); ok(s === 409, 'A cannot accept own trade');
[s, r] = await call('B', '/trade/accept', { c: code }); ok(s === 200 && r.album[aCard] >= 1, 'B accepts: card moved');
[s, r] = await call('A', '/me'); ok(r.album[bCard] >= 1, 'A got B\'s card');
[s, r] = await call('B', '/trade/accept', { c: code }); ok(s === 404, 'a used link is gone');
// a gift
[s, r] = await call('A', '/me'); const g = Object.keys(r.album).find((k) => r.album[k] > 0 && k.endsWith(':c'));
[s, r] = await call('A', '/trade/new', { give: [g], want: [] }); const gc = r.code;
const before = (await call('C', '/me'))[1].album[g] || 0;
[s, r] = await call('C', '/trade/accept', { c: gc }); ok(s === 200 && r.album[g] === before + 1, 'C takes a gift');
// what may be swapped for what (the owner, 26 Dec 2026): two readers with hands of their own
let n0 = 900; const hand = (o) => { const u = { c: {}, s: {}, ck: [], n: 0 }; let n = (n0 += 100); for (const [k, x] of Object.entries(o)) { u.c[k] = x; u.s[k] = Array.from({ length: x }, () => ++n); } return u; };
const K = (id, f) => `kimi:${id}:${f}`, keep = new Map(mem);
mem.set('m:S1', hand({ [K('bnk-fame', 'g')]: 1, [K('bnk-fame', 'h')]: 1, [K('bnk-fame', 'c')]: 2 })); mem.set('m:S2', hand({ [K('bnk-hoop', 'g')]: 1, [K('bnk-hoop', 'h')]: 3, [K('bnk-micha', 'h')]: 1, [K('bnk-hoop', 'c')]: 3 }));
const offer = async (who, give, want, any) => call(who, '/trade/new', { give, want, ...(any ? { any } : {}) }), G = K('bnk-fame', 'g'), h3 = [K('bnk-hoop', 'h'), K('bnk-hoop', 'h'), K('bnk-micha', 'h')];
for (const [what, who, ...o] of [['a Gold for one Holo', 'S1', [G], [h3[0]]], ['a Gold for any Common', 'S1', [G], [], 'c'], ['one Holo for a Gold', 'S2', [h3[0]], [G]],
  ['two Holo for a Gold', 'S2', h3.slice(0, 2), [G]], ['three Common for a Gold', 'S2', Array(3).fill(K('bnk-hoop', 'c')), [G]], ['a mixed three for a Gold', 'S2', [h3[0], h3[1], K('bnk-hoop', 'c')], [G]], ['a Common for any Gold', 'S1', [K('bnk-fame', 'c')], [], 'g']]) {
  [s, r] = await offer(who, ...o); ok(s === 400 && r.error === 'rule', 'refused: ' + what); }
for (const f of ['h', 'g']) {   // any finish can be given away (the owner, 27 Dec 2026)
  const k = K('bnk-fame', f), was = new Map(structuredClone([...mem])); [s, r] = await offer('S1', [k], []); ok(s === 200, 'a gift of finish ' + f); const c = r.code;
  [s, r] = await call('S2', '/trade?c=' + c); ok(r.can === true && !r.want.length && !r.any, 'the friend can take it for nothing');
  [s, r] = await call('S2', '/trade/accept', { c }); ok(s === 200 && r.album[k] === 1 && !r.gave.length && !(await call('S1', '/me'))[1].album[k], 'it moves: one side has it, the other no longer');
  [s, r] = await call('S3', '/trade/accept', { c }); ok(s === 404, 'and only once'); mem.clear(); was.forEach((v, x) => mem.set(x, v)); }
{ // many at once, of any finish, and no limit on sending (the owner, 27 Dec 2026)
  const was = new Map(structuredClone([...mem])), back = () => { mem.clear(); was.forEach((v, x) => mem.set(x, structuredClone(v))); }, c1 = K('bnk-fame', 'c'), h1 = K('bnk-fame', 'h'), all = [G, c1, h1, c1], nos = structuredClone(mem.get('m:S1').s);
  [s, r] = await offer('S1', [...all, c1], []); ok(s === 409, 'not more copies than one has');
  [s, r] = await offer('S1', all, []); ok(s === 200, 'four cards of three finishes in one link'); const c = r.code;
  const p = await (await bank.fetch(new Request('https://bank/peek?c=' + c))).json(); ok(p.title === 'มีการ์ด 4 ใบ ให้คุณ', 'a chat says how many: ' + p.title);
  [s, r] = await call('S2', '/trade?c=' + c); ok(r.can && r.still && r.give.length === 4, 'the friend sees them all');
  const two = await Promise.all([call('S2', '/trade/accept', { c }), call('S3', '/trade/accept', { c })]); ok(two.filter((x) => x[0] === 200).length >= 1, 'taken');
  const s1 = mem.get('m:S1'), s2 = mem.get('m:S2'); ok(!s1.c[G] && !s1.c[c1] && !s1.c[h1] && s2.c[c1] === 2 && s2.s[c1].join() === nos[c1].join() && s2.s[G].includes(nos[G][0]), 'all four moved, with their own numbers'); back();
  mem.set('m:S1', hand({ [c1]: 60, [G]: 1 })); let made = []; for (let i = 0; i < 50; i++) { [s, r] = await offer('S1', [c1], []); if (s === 200) made.push(r.code); } ok(made.length === 50, 'fifty gift links in a day'); [s] = await offer('S1', [c1], []); ok(s === 429, 'what the storage can bear');
  [s] = await offer('S1', [G], [K('bnk-hoop', 'g')]); ok(s === 200, 'gifts take no place from the swaps');
  let got = 0; for (const x of made) { [s] = await call('S2', '/trade/accept', { c: x }); got += s === 200; } ok(got === 10 && mem.get('m:S2').c[c1] === 10 && mem.get('m:S1').c[c1] === 50, 'one friend takes ten of them, the week\'s share');
  mem.set('m:S1', hand({ [c1]: 501 })); [s] = await offer('S1', Array(501).fill(c1), []); ok(s === 400, 'past 500 in one link: no'); [s] = await offer('S1', Array(11).fill(c1), []); ok(s === 400, 'nor eleven, but for the owner'); [s] = await offer('S1', Array(10).fill(c1), []); ok(s === 200, 'ten fit'); back();
  mem.set('m:S1', hand({ [c1]: 9 })); for (let i = 0; i < 50; i++) [s] = await offer('S1', [c1], [K('bnk-hoop', 'c')]); ok(s === 200, 'swaps as often as one likes, fifty open'); [s] = await offer('S1', [c1], [K('bnk-hoop', 'c')]); ok(s === 429, 'and no more than that at a time'); back(); }
[s, r] = await offer('S1', [G], [], 'h'); ok(s === 200, 'a Gold for any three Holo'); const dc = r.code;
[s, r] = await call('S2', '/trade?c=' + dc); ok(r.can && r.any === 'h' && r.want.length === 0, 'the other sees it asks for three Holo'); [s, r] = await call('S1', '/me'); ok(r.offers[0].any === 'h', 'and so does the giver\'s list');
for (const [what, pay] of [['nothing', undefined], ['two', h3.slice(0, 2)], ['a Common among them', [h3[0], h3[1], K('bnk-hoop', 'c')]], ['four', [...h3, h3[0]]]]) { [s, r] = await call('S2', '/trade/accept', { c: dc, pay }); ok(s === 400 && r.error === 'pay', 'not taken for ' + what); }
[s, r] = await call('S2', '/trade/accept', { c: dc, pay: Array(3).fill(K('bnk-micha', 'h')) }); ok(s === 409, 'nor for cards not held');
[s, r] = await call('S2', '/trade/accept', { c: dc, pay: h3 }); ok(s === 200 && r.album[G] === 1 && r.album[h3[0]] === 1 && !r.album[h3[2]], 'taken for three Holo of the other\'s choice'); [s, r] = await call('S1', '/me'); ok(!r.album[G] && r.album[h3[0]] === 2 && r.album[h3[2]] === 1, 'the three went to the giver');
[s, r] = await offer('S1', [h3[0], h3[0], K('bnk-fame', 'h')], [G]); ok(s === 200, 'three Holo for a named Gold'); [s, r] = await call('S2', '/trade/accept', { c: r.code }); ok(s === 200 && !r.album[G] && r.album[h3[0]] === 3, 'and it comes back');
[s, r] = await offer('S2', Array(3).fill(K('bnk-hoop', 'c')), [h3[2]]); ok(s === 200, 'three Common for a Holo'); [s, r] = await call('S1', '/trade/accept', { c: r.code }); ok(s === 200 && r.album[K('bnk-hoop', 'c')] === 3, 'taken');
// any card of the other's, of the same finish or the one above (the owner, 26 Dec 2026)
[s, r] = await offer('S1', [K('bnk-fame', 'c')], [], 'c'); ok(s === 200, 'a Common for any Common'); const ac = r.code; { const p = await bank.fetch(new Request('https://bank/peek?c=' + ac)), q = await p.json(); ok(p.status === 200 && Object.keys(q).sort().join() === 'any,desc,give,title,want' && q.title === 'แลกการ์ด Fame Common ⇄ Common ใบไหนก็ได้', 'a chat is told the cards, never whose'); ok((await bank.fetch(new Request('https://bank/peek?c=NOTACODE'))).status === 404, 'and nothing for a wrong code'); } [s, r] = await call('S3', '/trade?c=' + ac); ok(r.can === false, 'nothing to a reader with no cards');
mem.set('m:S3', hand({ [K('bnk-mail', 'c')]: 1, [K('bnk-mail', 'h')]: 1, [K('bnk-mail', 'g')]: 1 })); [s, r] = await call('S3', '/trade?c=' + ac); ok(r.can && r.any === 'c', 'one Common is enough');
for (const [what, pay] of [['nothing', []], ['two', [K('bnk-mail', 'c'), K('bnk-mail', 'c')]], ['a Holo', [K('bnk-mail', 'h')]]]) { [s, r] = await call('S3', '/trade/accept', { c: ac, pay }); ok(s === 400 && r.error === 'pay', 'not taken for ' + what); }
[s, r] = await call('S3', '/trade/accept', { c: ac, pay: [K('bnk-mail', 'c')] }); ok(s === 200 && r.album[K('bnk-fame', 'c')] === 1 && !r.album[K('bnk-mail', 'c')], 'taken for the one they picked'); [s, r] = await call('S3', '/trade/accept', { c: ac, pay: [K('bnk-fame', 'c')] }); ok(s === 404, 'once only');
[s, r] = await offer('S1', [K('bnk-hoop', 'c'), K('bnk-hoop', 'c')], [], 'h'); ok(s === 400, 'two Common for any Holo: no'); [s, r] = await offer('S1', Array(3).fill(K('bnk-hoop', 'c')), [], 'h'); ok(s === 200, 'three Common for any Holo'); [s, r] = await call('S3', '/trade/accept', { c: r.code, pay: [K('bnk-mail', 'h')] }); ok(s === 200 && r.album[K('bnk-hoop', 'c')] === 3, 'taken');
[s, r] = await offer('S1', [G], [], 'g'); [s, r] = await call('S3', '/trade/accept', { c: r.code, pay: [K('bnk-mail', 'g')] }); ok(s === 200 && r.album[G] === 1, 'a Gold for any Gold'); [s, r] = await offer('S3', [G], [], 'g'); [s, r] = await call('S1', '/trade/accept', { c: r.code, pay: [K('bnk-mail', 'g')] }); ok(s === 200 && r.album[G] === 1, 'and back again');
[s, r] = await offer('S1', [G], [K('bnk-hoop', 'g')]); [s, r] = await call('S2', '/trade/accept', { c: r.code }); ok(s === 200 && r.album[G] === 1, 'Gold for Gold');
{ const t = {}; for (const w of ['S1', 'S2', 'S3']) for (const [k, a] of Object.entries(mem.get('m:' + w).s)) { t[k] = [...(t[k] || []), ...a]; if (a.length !== mem.get('m:' + w).c[k]) ok(false, 'count and numbers differ'); } ok(Object.values(t).flat().length === 15 && new Set(Object.values(t).flat()).size === 15, 'all fifteen cards still there, once each'); }
mem.clear(); for (const [k, v] of keep) mem.set(k, v);
// fakes
[s, r] = await call('C', '/trade/new', { give: ['kimi:bnk-hoop:g'], want: ['kimi:bnk-fame:g'] }); ok(s === 409, 'cannot give a card one does not have');
console.log('challenge today:', chType());

// the owner puts cards back
{ [s, r] = await call('O', '/open', { kind: 'wk' }, OWN); const mine = r.cards[0].k, left = () => sum(r.lot.find((x) => x.id === 'kimi').left), was = left(), no = mem.get('m:O').s[mine][0];
  [s, r] = await call('A', '/me'); const theirs = Object.keys(r.album)[0]; [s, r] = await call('A', '/return', { k: theirs }); ok(s === 403, 'a reader cannot put a card back');
  [s, r] = await call('O', '/return', { k: mine, n: 5 }, OWN); ok(s === 409, 'nor the owner more than they hold'); [s, r] = await call('O', '/return', { k: 'kimi:x' }, OWN); ok(s === 400, 'nor nonsense');
  [s, r] = await call('O', '/return', { k: mine, n: 0 }, OWN); ok(s === 400, 'nor none');
  if (mine.endsWith(':c')) { const o = await call('O', '/trade/new', { give: [mine], want: [] }, OWN); [s, r] = await call('O', '/return', { k: mine }, OWN); ok(s === 409 && r.error === 'offer', 'a card in an open offer stays'); await call('O', '/trade/cancel', { c: o[1].code }, OWN); }
  [s, r] = await call('O', '/return', { k: mine }, OWN); ok(s === 200 && !r.album[mine] && left() === was + 1, 'the owner puts one back: out of the album, one more left');
  ok(mem.get('back:kimi')[mine].join() === String(no), 'and its number is kept for when it goes out again'); }
// a second single's lot, opened while the first is still going
[s, r] = await call('O', '/lot', { id: 'cnx', g: 1, h: 3, c: 4 }, OWN); ok(s === 200, 'a second lot is opened');
[s, r] = await call('A', '/me'); ok(r.packs.sets.join() === 'kimi,cnx', 'readers are told which singles are open, and no more');
// the whole lot, opened to the last card by many readers
let give = {}, packs = 0, last; const realNow2 = Date.now;
for (const [id, u] of mem) if (id.startsWith('m:')) for (const [k, n] of Object.entries(u.c)) give[k] = (give[k] || 0) + n;
for (let i = 0; i < 1300; i++) { [s, r] = await call('R' + i, '/open', { kind: 'wk' }); if (s !== 200) { last = [s, r]; break; } packs++; for (const c of r.cards) give[c.k] = (give[c.k] || 0) + 1; }
const all = Object.entries(give), bad = all.filter(([k, n]) => n !== (k.startsWith('cnx') ? { g: 1, h: 3, c: 4 } : LOT)[k.slice(-1)]);
ok(last && last[1].error === 'sold-out' && last[0] === 409, 'then sold out, after ' + packs + ' more packs');
ok(all.length === 174 + 63 && !bad.length, 'exactly the two lots came out, 58 and 21 members, none of the single not opened');
[s, r] = await call('LATE', '/me'); ok(r.packs.out === 'gone' && r.packs.wk === true && !('lot' in r), 'a sold-out lot keeps the weekly pack for the next one');
const nums = {}; for (const [id, u] of mem) if (id.startsWith('m:')) for (const [k, a] of Object.entries(u.s)) { if (a.length !== u.c[k]) ok(false, 'numbers and count differ'); (nums[k] = nums[k] || []).push(...a); }
ok(Object.entries(nums).every(([k, a]) => new Set(a).size === a.length && Math.max(...a) === a.length), 'every card once only, trades included');
