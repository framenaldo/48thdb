// a set of one: Yume de Kiss me!, her solo single (31 Dec 2026). Every figure here is made up for the test
import { CardBank, cardsRoute } from './cards.js'; import { dealShadow } from './quiz.js'; import { card } from './cardog.js'; import { readFileSync, existsSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), ID = 'yumedekissme', WHO = 'bnk-pancake', D = { ...data, series: data.series.filter((s) => ['celeb', 'pony', ID].includes(s.id)) }; globalThis.fetch = async () => ({ ok: true, json: async () => D });
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix, limit = 1e9, startAfter = '' }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit)) };
const bank = new CardBank({ storage }), env = { CARDS: { idFromName: () => 1, get: () => ({ fetch: (u, o) => bank.fetch(new Request(u, o)) }) }, IAM: { get: async () => null, list: async () => ({ keys: [] }) } };
const o = { headers: {}, claims: async (r) => { const t = (r.headers.get('authorization') || '').slice(7); return t ? { sub: t, email_verified: true } : null; }, owner: async (r) => r.headers.get('authorization') === 'Bearer OWNER' };
const call = async (who, path, body) => { const url = new URL('https://api.test/cards' + path), r = await cardsRoute(new Request(url, { method: body ? 'POST' : 'GET', headers: who ? { authorization: 'Bearer ' + who } : {}, body: body ? JSON.stringify(body) : undefined }), env, url, o); return [r.status, await r.json()]; };
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; process.exitCode = 1; } console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); }, all = (r) => JSON.stringify(r).includes(ID), keys = (r) => Object.keys(r.album || {}).filter((k) => k.startsWith(ID));
let s, r; const S = D.series.find((x) => x.id === ID);
ok(S && S.page === 1 && S.members.join() === WHO && !S.x, 'one member, a picture for the whole card, no Center'); ok(['', '-s'].every((e) => existsSync(new URL(`../${S.cut}${WHO}${e}.webp`, import.meta.url))), 'both of her pictures are there');

/* before its lot nobody sees it or draws from it */
for (const id of ['celeb', 'pony']) await call('OWNER', '/lot', { id, g: 1, h: 2, c: 6 });
let seen = 0; for (let i = 0; i < 30; i++) { [s, r] = await call('a' + i, '/open', { kind: 'wk' }); if (s !== 200 || all(r)) seen++; [s, r] = await call('a' + i, '/me'); if (all(r)) seen++; } ok(!seen, 'before its lot: in no pack, and no reader is told of it', seen);
[s, r] = await call('', '/sets'); ok(!r.sets.includes(ID), 'nor anyone not signed in'); [s, r] = await call('OWNER', '/me'); const w = r.lot.find((x) => x.id === ID); ok(w && w.n === 1 && !w.each && !w.left, 'the owner sees it waiting', w);
[s] = await call('a1', '/lot', { id: ID, g: 1, h: 1, c: 1 }); ok(s === 403, 'a reader cannot let it out');

/* let out alone, the others untouched */
const lots = structuredClone(mem.get('lots')); [s, r] = await call('OWNER', '/lot', { id: ID, g: 1, h: 2, c: 6 }); ok(s === 200 && r.sets === 1, 'the owner lets it out by itself'); ok(['celeb', 'pony'].every((k) => JSON.stringify(mem.get('lots')[k]) === JSON.stringify(lots[k])), 'the other lots stay as they were');
[s, r] = await call('OWNER', '/me'); const l = r.lot.find((x) => x.id === ID); ok(l.of.g + l.of.h + l.of.c === l.each.g + l.each.h + l.each.c && JSON.stringify(l.left) === JSON.stringify(l.of), 'a set of one is one of each number typed', l);
[s, r] = await call('', '/sets'); ok(r.sets.includes(ID), 'and it is shown');
let got = 0, twice = 0, fan = ''; for (let i = 0; i < 90; i++) { [s, r] = await call('b' + i, '/open', { kind: 'wk' }); if (s !== 200) break; [, r] = await call('b' + i, '/me'); const k = keys(r), her = Object.entries(r.album).filter(([x]) => x.split(':')[1] === WHO).reduce((a, [, n]) => a + n, 0); if (k.length) { got++; fan = fan || 'b' + i; } if (her > 1) twice++; }
const out = Object.values(mem.get('lot:' + ID) || {}).reduce((a, n) => a + n, 0); ok(got > 0 && out <= 9, 'it comes out of ordinary packs, never past its lot', [got, out]); ok(!twice, 'and never two of her in one pack', twice);

/* one card is the whole set */
[s, r] = await call(fan, '/me'); ok(r.badges.got.includes('song-' + ID), 'any one card of it fills its badge'); const k = keys(r)[0];
[s, r] = await call(fan, '/trade/new', { give: [k], want: [] }); const c = r.code; [s, r] = await call('zz', '/trade/accept', { c }); ok(s === 200, 'it can be given', [s, r]); [, r] = await call('zz', '/me'); ok(keys(r).length === 1 && r.badges.got.includes('song-' + ID), 'and the friend has it'); [, r] = await call(fan, '/me'); ok(!keys(r).length && r.badges.got.includes('song-' + ID), 'the badge once earned stays');
[s, r] = await call('OWNER', '/lot/rest', { ids: [ID], till: 0 }); ok(s === 200 && r.lot.find((x) => x.id === ID).rest === 0, 'it can be rested'); await call('OWNER', '/lot/rest', { ids: [ID], till: null });
[s, r] = await call('OWNER', '/me'); const q = r.lot.find((x) => x.id === ID); ok(q.lot !== undefined || q.cap !== undefined || q.each, 'and has a place among the lots');

/* the games never ask about it: no shadow of a scene, and nobody to tell her from */
let sh = 0; for (const day of ['2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20']) for (let i = 0; i < 40; i++) if (dealShadow(data, day, {}, undefined, data.series.map((x) => x.id)).some((x) => x.cut.includes(ID))) sh++; ok(!sh, 'never in the shadow game', sh);
const pics = [...'chg'].flatMap((f) => card(`${ID}:${WHO}:${f}`, data).map((x) => x.src)); ok(pics.length === 15 && pics.includes(S.cut + WHO + '-s.webp') && pics.every((x) => existsSync(new URL('../' + x, import.meta.url))), "every layer of a swap link's picture is there", pics);
console.log(bad ? bad + ' FAILED' : 'all fine');
