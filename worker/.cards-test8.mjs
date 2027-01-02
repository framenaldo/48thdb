// badges and Center cards (the owner, 27 Dec 2026). Every figure here is made up for the test
import { CardBank, cardsRoute } from './cards.js';
import { badges, tally, uses, filled } from '../badges.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url)));
globalThis.fetch = async () => ({ ok: true, json: async () => data });
const mem = new Map();
const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const o = { headers: {}, claims: async (r) => { const t = (r.headers.get('authorization') || '').slice(7); return t ? { sub: t, email_verified: true } : null; }, owner: async (r) => r.headers.get('authorization') === 'Bearer OWNER' };
const call = async (who, path, body) => { const url = new URL('https://api.test/cards' + path), r = await cardsRoute(new Request(url, { method: body ? 'POST' : 'GET', headers: who ? { authorization: 'Bearer ' + who } : {}, body: body ? JSON.stringify(body) : undefined }), env, url, o); return [r.status, await r.json()]; };
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const hash = async (who) => { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + who)); return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); };
const hold = async (who, keys, from = 500) => { const k = 'm:' + await hash(who), u = mem.get(k) || { c: {}, s: {}, ck: [], n: 0 }; keys.forEach((x, i) => { u.s[x] = [...(u.s[x] || []), from + i]; u.c[x] = u.s[x].length; }); mem.set(k, u); return u; };
const rec = async (who) => mem.get('m:' + await hash(who)), S = (id) => data.series.find((s) => s.id === id), song = (id, f = 'c') => S(id).members.map((m) => `${id}:${m}:${f}`);
let s, r;

/* what the badges ask for */
const every = badges(data, data.series.map((x) => x.id), true), all = every.filter((b) => b.fam !== 'oshi'), by = Object.fromEntries(all.map((b) => [b.id, b])), T = (keys, did) => Object.fromEntries(tally(all, keys, did).map((b) => [b.id, b]));
ok(all.length === 147 && new Set(all.map((b) => b.id)).size === 147, '147 badges, each its own'); ok(!badges(data, ['kimi'], false).some((b) => b.id === 'first-x'), 'no Center out: none is asked for');
ok(T(song('s2565')).s2565 === undefined && T(song('s2565'))['song-s2565'].got && !T(song('s2565').slice(1))['song-s2565'].got, 'a song needs everyone in it');
ok(!T(S('cnx').members.map((m) => `cnx:${m}:x`))['song-cnx'].have, 'a Center fills no place in a song'); ok(T(['cnx:cgm-prae:x'])['first-x'].got, 'but it is a first Center');
ok(all.every((b) => { const full = data.series.flatMap((q) => q.members.flatMap((m) => [...'chg'].map((f) => `${q.id}:${m}:${f}`))).concat('cnx:cgm-prae:x'), t = tally([b], full, ['oshi', 'bday', 'swap', 'give', 'ace', 'cat', 'act', 'ny', ...[...Array(10)].map((_, i) => 'ev' + (i + 1))])[0]; return t.full && (b.fam === 'secret' || b.alone || uses(b, full).length === b.steps[0]); }), 'every badge can be had, and knows the cards it stands on');
const tens = [...S('debut').members.filter((m) => m.startsWith('bnk')).slice(0, 10), ...S('debut').members.filter((m) => m.startsWith('cgm')).slice(0, 10)].map((m) => `debut:${m}:c`); ok(new Set(uses(by.two, tens)).size === 20, 'ten of each group: twenty different cards');

/* the Center cards go out by the owner's hand */
await call('OWNER', '/lot', { id: '*', g: 1, h: 2, c: 3 });
[s, r] = await call('A', '/ctr', { ids: ['cnx'], n: 2 }); ok(s === 403, 'a reader cannot release them');
[s, r] = await call('OWNER', '/ctr', { ids: ['debut'], n: 2 }); ok(s === 400, 'a song with no centre has none'); [s, r] = await call('OWNER', '/ctr', { ids: ['cnx'], n: 0 }); ok(s === 400, 'none is no number');
[s, r] = await call('OWNER', '/ctr', { ids: ['cnx', 'rabbit'], n: 2 }); ok(s === 200 && r.n === 6, 'two songs: three faces, two of each'); [s, r] = await call('OWNER', '/ctr', { ids: ['cnx'], n: 2 }); ok(s === 409, 'once out, never again');
[s, r] = await call('OWNER', '/me'); const L = r.lot.find((x) => x.id === 'cnx'); ok(L.x.each === 2 && L.x.left === 4 && L.left.g + L.left.h + L.left.c === L.n * 6, 'the owner sees them, apart from the lot');
[s, r] = await call('A', '/me'); ok(!r.lot && !/"each"|"left"/.test(JSON.stringify(r)) && r.packs.x.join() === 'rabbit,cnx', 'a reader is told which songs have one, never how many');

/* the odds */
const D = data, heap = async () => bank.lot(D); let hit = 0, n = 0; const h0 = await heap(); for (let i = 0; i < 4000; i++) { const Q = structuredClone({ rest: h0.rest.slice(0, 200), left: 9999, xs: h0.xs }); const g = bank.draw(Q, 'wk', 5); n += 5; hit += g.filter((x) => x.k.endsWith(':x')).length; if (new Set(g.map((x) => x.k.split(':')[1])).size !== 5) { ok(false, 'someone twice in a pack'); break; } }
ok(hit > 0 && hit / n < .004, 'rare in a full heap'); hit = 0; for (let i = 0; i < 20000; i++) { const Q = { rest: [{ ...h0.rest[0], n: 5, out: {}, back: {} }], left: 5, xs: h0.xs.map((x) => ({ ...x, out: {}, back: {} })) }; hit += bank.draw(Q, 'ch', 1)[0].k.endsWith(':x'); } ok(hit > 100 && hit < 300, 'and never given away by a low one (' + hit + ' of 20000)');
hit = 0; for (let i = 0; i < 20000; i++) { const Q = { rest: [{ ...h0.rest[0], n: 5, out: {}, back: {} }], left: 5, xs: h0.xs.map((x) => ({ ...x, out: {}, back: {} })) }; hit += bank.draw(Q, 'bd', 1)[0].k.endsWith(':x'); } ok(hit === 0, "never in a badge's pack");

/* badges are kept, and five make a pack */
const five = [...song('s2565'), ...song('sansei'), ...song('yume'), ...song('lipgloss'), ...song('lovetrip')];
await hold('B', five); [s, r] = await call('B', '/me'); const b0 = r.badges; ok(['s2565', 'sansei', 'yume', 'lipgloss', 'lovetrip'].every((x) => b0.got.includes('song-' + x)), 'five songs, five badges'); ok(b0.fresh.length === b0.got.length && b0.n === b0.got.length && r.packs.bd === Math.floor(b0.n / 5), 'all of them count: ' + b0.n + ', packs ' + r.packs.bd);
[s, r] = await call('B', '/me'); ok(!r.badges.fresh.length && r.badges.n === b0.n, 'and are news only once');
const due = r.packs.bd, nextDay = async (w) => { const x = mem.get('m:' + await hash(w)); if (x.bo) x.bo = '2020-01-01'; }; ok(due > 1 && r.packs.bdOn, 'packs to open: ' + due); for (let i = 0; i < due; i++) { if (i) { const [q, x] = await call('B', '/open', { kind: 'bd' }); ok(q === 409 && x.error === 'used' && !r.packs.bdOn && r.packs.bd === due - i, 'one a day, the rest kept'); } await nextDay('B'); [s, r] = await call('B', '/open', { kind: 'bd' }); if (s !== 200 || r.cards.length !== 1) ok(false, 'the pack opens'); } const more = r.packs.bd; if (!more) { await nextDay('B'); [s, r] = await call('B', '/open', { kind: 'bd' }); ok(s === 409 && r.error === 'not-yet', 'no more than were earned'); }

/* the same cards sent round */
/* ten a link and ten a week are the rule for cards given (.cards-test9.mjs): here they go in tens, a week each */
const pass = async (a, b, ks) => { for (let i = 0; i < ks.length; i += 10) { [s, r] = await call(a, '/trade/new', { give: ks.slice(i, i + 10), want: [] }); const x = mem.get('m:' + await hash(b)); if (x && x.fr) x.fr.n = 0; [s, r] = await call(b, '/trade/accept', { c: r.code }); } };
await pass('B', 'C', five); ok(s === 200 && r.badges.got.includes('song-yume'), 'the one who gets them has the badges'); ok(r.badges.n === 0 && !r.packs.bd && r.badges.un.length === r.badges.got.length, 'but no pack comes of them again');
[s, r] = await call('B', '/me'); ok(r.badges.got.includes('song-yume') && r.badges.n >= b0.n && !r.album['yume:cgm-nana:c'], 'the one who gave them keeps the badges'); ok(r.badges.did.includes('give'), 'and has the secret one for giving');
await hold('C', song('yume'), 900); [s, r] = await call('C', '/me'); ok(r.badges.n > 0 && !r.badges.un.includes('song-yume'), 'cards of their own make it count after all');
await pass('C', 'B', song('s2565')); const uB = await rec('B'), uC = await rec('C'); ok(Object.keys(uB.mk['s2565:cgm-nana:c'] || {}).length === 1 && !(uC.mk['s2565:cgm-nana:c']), 'the mark goes where the card goes'); ok(r.badges.n >= b0.n && (await call('B', '/me'))[1].badges.n === r.badges.n, 'and coming home adds nothing');

/* swaps */
await hold('D', ['cnx:cgm-prae:x']); await hold('E', ['rabbit:bnk-hoop:x', 'kimi:bnk-hoop:g', 'pony:bnk-hoop:g', 'koi:cgm-nana:g', 'koi:cgm-nana:h', 'koi:cgm-prae:h', 'koi:cgm-else:h']);
for (const [give, want, any, good, m] of [[['cnx:cgm-prae:x'], ['kimi:bnk-hoop:g'], '', 0, 'a Center for one Gold: no'], [['cnx:cgm-prae:x'], [], 'h', 0, 'for Holo: no'], [['cnx:cgm-prae:x'], [], 'g', 1, 'for any three Gold: yes'], [['cnx:cgm-prae:x'], ['rabbit:bnk-hoop:x'], '', 1, 'for another Center: yes']]) { [s, r] = await call('D', '/trade/new', { give, want, any }); ok((s === 200) === !!good, m); if (s === 200 && any) { const code = r.code; [s, r] = await call('E', '/trade/accept', { c: code, pay: ['koi:cgm-nana:h', 'koi:cgm-prae:h', 'koi:cgm-else:h'] }); ok(s === 400, 'three Holo do not pay for it'); [s, r] = await call('E', '/trade/accept', { c: code, pay: ['kimi:bnk-hoop:g', 'pony:bnk-hoop:g', 'koi:cgm-nana:g'] }); ok(s === 200 && r.album['cnx:cgm-prae:x'] === 1 && r.badges.did.includes('swap'), 'three Gold do'); await hold('D', ['cnx:cgm-prae:x'], 700); } }
[s, r] = await call('E', '/trade/new', { give: ['cnx:cgm-prae:x'], want: [] }); [s, r] = await call('F', '/trade/accept', { c: r.code }); [s, r] = await call('OWNER', '/gave'); const gv = [...mem].find(([k]) => k.startsWith('gv:') && k.endsWith(''))[1]; ok(s === 200 && [...mem].filter(([k]) => k.startsWith('gv:')).every(([, x]) => Object.entries(x).every(([n, q]) => n === 'k' || Number.isFinite(q))), 'a Center given is counted too');

/* the secret ones that the page must help with, and the owner's cards going back */
[s, r] = await call('E', '/me?o=bnk-fame'); ok(!r.badges.did.includes('oshi'), 'no card of hers yet'); [s, r] = await call('E', '/me?o=bnk-hoop,nobody'); ok(r.badges.did.includes('oshi') && r.badges.got.includes('s-oshi'), 'a card of the oshi');
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(5, 10), who = 'bnk-fame', was = data.members[who].bd; data.members[who].bd = '2004-' + today; [s, r] = await call('G', '/open', { kind: 'wk', o: [who] }); ok(r.badges.did.includes('bday'), 'a pack opened on her birthday'); data.members[who].bd = was;
await call('OWNER', '/ctr', { ids: ['kimi'], n: 1 }); let uo = await hold('OWNER', [], 1); uo.s['kimi:bnk-praew:x'] = [1]; uo.c['kimi:bnk-praew:x'] = 1; const lk = mem.get('lot:kimi') || {}; lk['kimi:bnk-praew:x'] = 1; mem.set('lot:kimi', lk); const lf = async () => (await call('OWNER', '/me'))[1].lot.find((x) => x.id === 'kimi').x.left; ok(await lf() === 1, 'one of the two is out'); { const x = (await call('OWNER', '/me'))[1].lot.find((q) => q.id === 'kimi').x; ok(x.out.length === x.who.length && x.out[x.who.indexOf('bnk-praew')] === 1 && x.out.reduce((p, q) => p + q, 0) === 1, 'and the owner is told which'); ok(!JSON.stringify((await call('A', '/me'))[1]).includes('"out":['), 'a reader is not'); } [s, r] = await call('OWNER', '/return', { k: 'kimi:bnk-praew:x' }); ok(s === 200 && await lf() === 2, 'and can be put back');

/* nothing left: the badges' packs wait */
for (const x of data.series) { const l = {}; for (const m of x.members) { l[`${x.id}:${m}:g`] = 1; l[`${x.id}:${m}:h`] = 2; l[`${x.id}:${m}:c`] = 3; } mem.set('lot:' + x.id, l); mem.delete('back:' + x.id); }
await hold('H', five, 3000); [s, r] = await call('H', '/me'); const w = r.packs.bd; ok(w > 0 && r.packs.out === 'gone', 'the lots are empty'); [s, r] = await call('H', '/open', { kind: 'bd' }); ok(s === 409 && r.error === 'sold-out' && (await call('H', '/me'))[1].packs.bd === w, 'a pack of badges waits for the next lot'); [s, r] = await call('H', '/open', { kind: 'wk' }); ok(s === 409, 'and no Center is handed out alone');
[s, r] = await call('H', '/me'); ok(!('mk' in r) && !JSON.stringify(r).includes(await hash('B')), 'nobody is told whose cards they were');

/* past the week's free cards nothing more comes for free, and nothing of the reader's own is asked for */
{ const T = 'toll@t.com', X = 'cnx:cgm-prae:x', Y = 'kimi:bnk-hoop:c'; await hold('V', [X, Y], 7000); await hold(T, [X, Y], 7100); await call(T, '/me'); [s, r] = await call('V', '/trade/new', { give: [X, Y], want: [] }); const c = r.code; await call(T, '/trade?c=' + c);
  const day = new Date(Date.now() + 7 * 36e5), w = new Date(+day - ((day.getUTCDay() + 1) % 7) * 864e5).toISOString().slice(0, 10); mem.get('m:' + await hash(T)).fr = { w, n: 10 }; [s, r] = await call(T, '/trade?c=' + c); ok(r.free === 0 && !('toll' in r), 'a full week, and no price named');
  [s, r] = await call(T, '/trade/accept', { c, pay: [X, Y] }); const v = mem.get('m:' + await hash(T)); ok(s === 429 && r.error === 'free' && v.s[X].join() === '7100' && v.s[Y].join() === '7101', 'a Center is not to be had for one put back'); }
