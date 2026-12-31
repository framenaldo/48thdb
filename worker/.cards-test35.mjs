// the cat's pack: five good days in all, not in a row (the owner, 31 Dec 2026). The page's own count (catDue) is run beside the bank's rule, so what the page offers the bank opens
import { CardBank } from './cards.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
globalThis.fetch = async () => ({ ok: true, json: async () => data, text: async () => '' });
let now; const RealNow = Date.now; Date.now = () => now; const at = (d, t = '12:00') => { now = Date.parse(`${d}T${t}:00+07:00`); };
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) mem.set(a, structuredClone(b)); else mem.set(k, structuredClone(v)); }, delete: async (k) => mem.delete(k), list: async ({ prefix }) => new Map([...mem].filter(([k]) => k.startsWith(prefix))) };
const bank = new CardBank({ storage }), call = async (who, path, body, extra = {}) => { const r = await bank.fetch(new Request('https://bank' + path, { method: body ? 'POST' : 'GET', headers: { 'x-u': who, 'x-ev': '1', ...extra }, body: body ? JSON.stringify(body) : undefined })); return [r.status, await r.json()]; };
/* the two counts as the pages have them, taken from their files */
const thDay = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), page = readFileSync(new URL('../cardpack.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const catDue = new Function('thDay', /const catDue = .*;/.exec(page)[0] + ' return catDue;')(thDay); let kept = [];
const cardCatDue = new Function('cardThDay', 'cardCatDays', /const cardCatDue = .*;/.exec(html)[0] + ' return cardCatDue;')(thDay, () => kept);
const packs = async (w) => (await call(w, '/me'))[1].packs, due = async (w, l) => { const p = await packs(w); kept = l; const d = catDue(l, p); ok(cardCatDue(p) === d.length, `both pages count ${d.length}`); return [d, p]; };
const open = async (w, l) => { const [d] = await due(w, l); return call(w, '/open', { kind: 'cat', days: d.slice(0, 5) }); }, raw = (w, days) => call(w, '/open', { kind: 'cat', days });
at('2027-01-01'); await call('O', '/me', null, { 'x-own': '1' }); await call('O', '/lot', { id: data.series[0].id, g: 1, h: 1, c: 5 }, { 'x-own': '1' });
const D = (...n) => n.map((x) => new Date(Date.parse('2027-01-01') + (x - 1) * 864e5).toISOString().slice(0, 10)); let s, r, d, p;

at('2027-01-06'); [d, p] = await due('A', D(1, 2, 4, 5)); ok(d.length === 4 && p.catTo === '', 'a day missed in the middle: the count goes on, 4 of 5'); [s] = await open('A', D(1, 2, 4, 5)); ok(s === 409, 'four are not enough');
[s, r] = await open('A', D(1, 2, 4, 5, 6)); ok(s === 200 && r.cards.length === 1 && r.packs.catTo === D(6)[0] && r.packs.cat === D(11)[0], 'the fifth opens it, one card, and the page is told the last day used');
[d] = await due('A', D(1, 2, 4, 5, 6)); ok(d.length === 0, 'right after a pack the count is at nothing, though the days are still on the device'); [s] = await raw('A', D(1, 2, 4, 5, 6)); ok(s === 409, 'not again the same day');
at('2027-01-20'); [s] = await raw('A', D(1, 2, 4, 5, 6)); ok(s === 409, 'nor later: a day is used once'); [s] = await raw('A', D(6, 7, 8, 9, 10)); ok(s === 409, 'not even one of them'); [s] = await open('A', D(1, 2, 4, 5, 6, 7, 9, 12, 20)); ok(s === 409, 'four new ones are four'); [s, r] = await open('A', D(1, 2, 4, 5, 6, 7, 9, 12, 16, 20)); ok(s === 200, 'five new ones open the next');

at('2027-03-31'); [s, r] = await open('B', [...D(1, 3), '2027-02-10', '2027-03-01', '2027-03-31']); ok(s === 200, 'weeks between them: they count all the same');
at('2027-01-09'); [d] = await due('C', D(1, 2, 3, 4, 5, 6, 7, 8)); ok(d.length === 8, 'more than five kept'); [s, r] = await open('C', D(1, 2, 3, 4, 5, 6, 7, 8)); ok(s === 200 && r.packs.catTo === D(5)[0], 'the five oldest are used'); [d] = await due('C', D(1, 2, 3, 4, 5, 6, 7, 8)); ok(d.join() === D(6, 7, 8).join(), 'and the three after them count for the next');
at('2027-01-13'); [s] = await open('C', D(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)); ok(s === 409, 'five days are there, but a pack comes at most every five'); at('2027-01-14'); [s] = await open('C', D(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)); ok(s === 200, 'and then it opens');

at('2027-01-06'); for (const [l, m] of [[D(1, 2, 3, 4, 7), 'a day still to come'], [D(1, 2, 3, 3, 4), 'one day twice'], [D(1, 2, 3, 4), 'four'], [D(1, 2, 3, 4, 5, 6), 'six'], [[...D(1, 2, 3, 4), '2026-02-30'], 'no such day'], [[...D(1, 2, 3, 4), '2026-99-99'], 'no such month'], [[...D(1, 2, 3, 4), 'x'], 'not a day'], [[...D(1, 2, 3, 4), null], 'nothing'], ['2027-01-01', 'no list'], [undefined, 'not sent']]) { [s] = await raw('E', l); ok(s === 409, 'refused: ' + m); }
[d] = await due('E', [...D(1, 2, 9), '2027-01-02']); ok(d.length === 2, 'the page counts none still to come and none twice'); [s] = await raw('E', D(5, 1, 3, 2, 4)); ok(s === 200, 'in any order');
/* the Thai midnight */
at('2027-01-05', '23:59'); [d] = await due('F', D(1, 2, 3, 4, 5)); ok(d.length === 5, 'the fifth day counts to its last minute'); [s] = await raw('F', D(2, 3, 4, 5, 6)); ok(s === 409, 'tomorrow is not yet'); at('2027-01-06', '00:01'); [s] = await raw('F', D(2, 3, 4, 5, 6)); ok(s === 200, 'and two minutes on it is');
/* a page still open from before: it sends the last five in a row, ending today or yesterday */
at('2027-01-06'); [s] = await raw('G', D(1, 2, 3, 4, 5)); ok(s === 200, 'an older page, ending yesterday'); at('2027-01-11'); [s] = await raw('G', D(7, 8, 9, 10, 11)); ok(s === 200, 'and again five days on'); at('2027-01-12'); [s] = await raw('G', D(8, 9, 10, 11, 12)); ok(s === 409, 'not the next day');
/* a reader who opened one before, by the old rule, and one whose record knows only when */
const key = [...mem.keys()].find((k) => k.startsWith('m:') && mem.get(k).catTo === D(11)[0]), u = mem.get(key); mem.set(key, { ...u, cat: '2026-12-31', catTo: '2026-12-30' }); at('2027-01-06'); [d, p] = await due('G', ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', ...D(1, 3)]); ok(d.length === 3 && d[0] === '2026-12-31', 'good days kept from before go on counting, those used do not');
const o = { ...u, cat: '2026-12-31' }; delete o.catTo; mem.set(key, o); [d, p] = await due('G', ['2026-12-31', ...D(1, 3)]); ok(p.catTo === '2026-12-31' && d.length === 2, 'no last day written down: the day it was opened stands for it');
Date.now = RealNow;
