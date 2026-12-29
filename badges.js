/* The badges of /cards (the owner, 27 Dec 2026): what each one asks for. Pure, read by the page (cardbadges.js) and by the bank (worker/cards.js), so the two
 * always count alike; raise its ?v= with a change. A badge is a list of places to fill (`slots`), and a card fills the ones it fits, whatever its level: none asks
 * for a Gold or a Center by name, since there may be only one of it. A Center counts for nothing but its own "first": 38 members have none.
 * One marked `alone` (the owner, 28 Dec 2026) is kept for its own sake: it counts towards no pack, nor for the collars, the yarn and the stickers on the packs.
 * D: data/cards.json. sets: the sets that are out; ctr: is any Center card out yet. */
const uniq = (l) => [...new Set(l)];
export const EVERY = 5;   // a pack for every so many badges
export const LADDER = [[10, 'pack'], [25, 'collar'], [50, 'toy']];   // and what dresses the pack and the cat, which takes nothing from the lots
export const FRAMES = 'tschgxa';   // what one member's cards earn a frame for (the owner, 29 Dec 2026): all three levels, all three of one song, every song in Common, in Holo, in Gold, all her Centers, and every card of hers
export const FAMS = ['start', 'song', 'gen', 'team', 'member', 'month', 'more', 'play', 'secret'];
export function badges(D, sets, ctr) {
  const M = D.members, S = D.series.filter((s) => sets.includes(s.id)), ids = uniq(S.flatMap((s) => s.members)).filter((id) => M[id]), out = [];
  const grp = (l) => { const g = uniq(l.map((id) => M[id].g)); return g.length === 1 ? g[0] : 'both'; };
  const add = (id, fam, g, slots, x = {}) => { if (slots.length) out.push({ id, fam, g, slots, of: slots.length, steps: [slots.length], ...x }); };
  const people = (id, fam, l, x) => add(id, fam, grp(l), l.map((m) => ({ m })), x);
  const day = (id) => new Date(M[id].bd + 'T00:00:00Z').getUTCDay(), born = ids.filter((id) => M[id].bd), month = (id) => +M[id].bd.slice(5, 7);
  add('week', 'start', 'both', [1, 2, 3, 4, 5, 6, 0].map((d) => ({ day: d, any: born.filter((id) => day(id) === d) })));
  add('year', 'start', 'both', [...Array(12)].map((_, i) => ({ mon: i + 1, any: born.filter((id) => month(id) === i + 1) })));
  add('two', 'start', 'both', ['bnk', 'cgm'].flatMap((g) => [...Array(10)].map((_, i) => ({ g, nth: i, any: ids.filter((id) => M[id].g === g) }))));
  for (const f of ctr ? 'hgx' : 'hg') add('first-' + f, 'start', 'both', [{ f }]);
  for (const s of [...S].reverse()) people('song-' + s.id, 'song', s.members.filter((id) => M[id]), { set: s.id, only: s.id });
  for (const g of ['bnk', 'cgm']) for (const n of uniq(ids.filter((id) => M[id].g === g).map((id) => M[id].gen)).filter(Boolean).sort((a, b) => a - b)) people(`gen-${g}-${n}`, 'gen', ids.filter((id) => M[id].g === g && M[id].gen === n), { n });
  for (const t of uniq(ids.map((id) => M[id].team)).filter(Boolean)) people('team-' + t, 'team', ids.filter((id) => M[id].team === t && !M[id].out), { team: t });
  for (const id of ids) { const l = S.filter((s) => s.members.includes(id)), n = l.length; add('m-' + id, 'member', M[id].g, l.map((s) => ({ m: id, s: s.id })), { who: id, steps: uniq([Math.min(3, n), Math.max(3, Math.ceil(n / 2)), n].filter((x) => x <= n)).sort((a, b) => a - b) }); }
  for (let m = 1; m <= 12; m++) people('month-' + m, 'month', born.filter((id) => month(id) === m), { n: m });
  people('cnx', 'more', ids.filter((id) => M[id].home === 'เชียงใหม่'));
  const homes = uniq(ids.map((id) => M[id].home).filter(Boolean)); add('thai', 'more', 'both', homes.map((h) => ({ home: h, any: ids.filter((id) => M[id].home === h) })), { steps: [5, 10, homes.length] });
  add('three', 'more', 'both', [...'chg'].map((f) => ({ same: f })));
  /* nine for their own sake (the owner, 28 Dec 2026): a card from every song, the centres in their own songs, both centres of one, those born on one day; then what a reader has done */
  const own = { alone: 1 }, up = (l, n) => uniq([...l, n].filter((x) => x <= n)), cen = S.flatMap((s) => (s.x || []).filter((id) => M[id]).map((id) => ({ m: id, s: s.id }))), duo = S.filter((s) => (s.x || []).length === 2);
  add('songs', 'more', 'both', S.map((s) => ({ set: s.id })), { ...own, steps: up([10, 20], S.length) });
  add('mid', 'more', 'both', cen, { ...own, steps: up([3, 10], cen.length) });
  if (duo.length) add('duo', 'more', 'both', [{ duo: 0 }, { duo: 1 }], { ...own, pairs: duo.map((s) => ({ s: s.id, l: s.x })) });
  const md = (id) => M[id].bd.slice(5), twin = born.filter((id) => born.some((x) => x !== id && md(x) === md(id))).sort((a, b) => (md(a) < md(b) ? -1 : md(a) > md(b) ? 1 : 0));
  people('twin', 'more', twin, own);
  for (const s of ['ace', 'cat', 'act', 'ny']) add('p-' + s, 'play', 'both', [{ did: s }], own);
  add('p-ev', 'play', 'both', [...Array(10)].map((_, i) => ({ did: 'ev' + (i + 1) })), { ...own, steps: [1, 3, 10] });
  /* a frame each for one member's cards: kept apart from the book's own count (`fam` oshi, not in FAMS), and towards no pack. Here a certain Gold is asked for, at the owner's word */
  for (const id of ids) { const l = S.filter((s) => s.members.includes(id)), at = (f) => l.map((s) => ({ m: id, s: s.id, l: f })), cx = ctr ? S.filter((s) => (s.x || []).includes(id)).map((s) => ({ m: id, s: s.id, l: 'x' })) : [];
    const q = { t: [...'chg'].map((f) => ({ m: id, l: f })), s: [...'chg'].map((f) => ({ best: f })), c: at('c'), h: at('h'), g: at('g'), x: cx, a: [...'chg'].flatMap(at) };
    for (const k of FRAMES) add(`o-${k}-${id}`, 'oshi', M[id].g, q[k], { ...own, who: id, kind: k }); }
  for (const s of ['oshi', 'bday', 'swap', 'give']) add('s-' + s, 'secret', 'both', [{ did: s }]);
  return out;
}
/* which places of a badge are filled by the cards held (keys `set:member:level`) and by what has been done (`did`) */
export function filled(b, keys, did = []) {
  const c = keys.map((k) => { const [s, id, f] = k.split(':'); return { s, id, f }; }), std = c.filter((x) => x.f !== 'x'), have = new Set(std.map((x) => x.id));
  if (b.id === 'three') { const by = {}; for (const x of std) (by[x.id] = by[x.id] || new Set()).add(x.f); const top = Object.values(by).sort((p, q) => q.size - p.size)[0]; return b.slots.map((s) => !!top && top.has(s.same)); }
  if (b.pairs) { const n = Math.max(...b.pairs.map((p) => p.l.filter((id) => std.some((x) => x.s === p.s && x.id === id)).length)); return b.slots.map((s) => s.duo < n); }
  if (b.kind === 's') { const by = {}; for (const x of std) if (x.id === b.who) (by[x.s] = by[x.s] || new Set()).add(x.f); const top = Object.values(by).sort((p, q) => q.size - p.size)[0]; return b.slots.map((s) => !!top && top.has(s.best)); }
  return b.slots.map((s) => s.l ? c.some((x) => x.id === s.m && x.f === s.l && (!s.s || x.s === s.s)) : s.set ? std.some((x) => x.s === s.set) : s.did ? did.includes(s.did) : s.f ? c.some((x) => x.f === s.f) : s.nth !== undefined ? s.any.filter((id) => have.has(id)).length > s.nth
    : s.any ? s.any.some((id) => have.has(id)) : std.some((x) => x.id === s.m && (!(s.s || b.only) || x.s === (s.s || b.only))));
}
export function tally(list, keys, did) {
  return list.map((b) => { const on = filled(b, keys, did), have = on.filter(Boolean).length, step = b.steps.filter((n) => have >= n).length; return { ...b, on, have, step, got: step > 0, full: step === b.steps.length, next: b.steps[Math.min(step, b.steps.length - 1)] }; });
}
/* the cards a badge stands on, one to a place, as far as its first step: what the bank marks once a badge has counted towards a pack (worker/cards.js) */
export function uses(b, keys) {
  const c = keys.map((k) => { const [s, id, f] = k.split(':'); return { k, s, id, f }; }), std = c.filter((x) => x.f !== 'x'), on = filled(b, keys), had = new Set(), out = [];
  const three = b.id === 'three' && std.map((x) => x.id).find((id) => [...'chg'].every((f) => std.some((x) => x.id === id && x.f === f)));
  b.slots.forEach((s, i) => { if (!on[i] || out.length >= b.steps[0] || s.did) return;
    const x = s.f ? c.find((y) => y.f === s.f) : s.same ? std.find((y) => y.id === three && y.f === s.same) : s.any ? std.find((y) => s.any.includes(y.id) && !(s.nth !== undefined && had.has(y.id))) : std.find((y) => y.id === s.m && (!(s.s || b.only) || y.s === (s.s || b.only)));
    if (x) { had.add(x.id); out.push(x.k); } });
  return out;
}
