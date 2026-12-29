/* The life of the cats' room (ห้องรวมแมว): who is in, which room, where each one is and what she does there for the next minute or so.
 * The Durable Object in room.js runs this only when a page asks for more; a page draws what it is given by the clock, so every screen shows the
 * same cats doing the same things, and nothing runs while nobody is watching. No storage and no sockets in here: plain functions over a state.
 *
 *   state  { h, v, come:[[t, id]], rooms:[{ cats:{ id:cat } }] }    h: worked out up to here (ms) · v: the visit reckoned with (see VISIT)
 *   cat    { c:{n, sp, col, born, w, sex}, tl:[item], u, p, q, bye }   u: when she next makes up her mind · p: her place · q: until when she is on her way
 *   item   [from, to, act, x, y, dir, depth, …]   resting: act is a pose
 *          walk, run, stalk, jump, drift add [toX, toY, depth when there, dots walked before | height of the jump] · ride adds how far it takes her and back [toX, toY]
 *
 *          slip adds where she lands and how far in that is
 *
 * Every room looks its own way (LOOKS in catroom.js, in the same order as the layouts given to makeLife). The first four share their places to the dot; from the
 * fifth on a room has places of its own (bg/catroom/spots-2.json, the owner's word, 29 Dec 2026: more varied to climb and to play):
 *   spots  s: its name, x, y, d (how far in) · fd: the depth on the floor she jumps up from · soft: low and round, stepped on from the side · floor, own · run: places on one
 *          level she walks between (a beam, a roof, a truss), got on to at the end nearest the step before · glide: she drifts between them · '@…': only for the page
 *   via    from which place each is reached · do: what she does there · lanes: the depths she walks along · door: how far in the two doors are
 *   land   [x, d]: right of x she keeps to the first d of the floor, for the rest is water, or a stage · moon: right of it she jumps high and slow
 */
export const VISIT = 12 * 60e3;
const W = 672, H = 256, U = W / 15.6, floorY = (d) => H - (d + .35) * U * .342, depth = (y) => (H - y) / (U * .342) - .35, BASE = floorY(3.02);
const SOFT = 20, FULL = 24, ROOMS = 16;                     // a room is comfortable at 20; the next one opens then
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length; i > 1;) { const j = Math.floor(Math.random() * i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// the page works out the same from the clock and her id alone (index.html: roomHash, roomIn), to know when she is away from its cards
export function roomHash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
export const roomIn = (id, t) => roomHash(id + '#' + Math.floor(t / VISIT)) < .4;

/* what she does where, as a cat would: on a high place she lies and lets a leg hang, at the window she turns her back to us, on a cushion she kneads
   before she curls up. A plan is steps of [pose, seconds]. */
const VIA = { t2: 't1', t3: 't1', t4: 't2', w1: 't2', w2: 'w1', w0: 't3', case: 'sofaback', sofaback: 'sofa', bough: 'bench', bough2: 'bough', l1: 'sofaback', l2: 'l1', l3: 'l2', h1: 'seat', h2: 'h1' };
const HIGH = ['loaf', 'curl', 'sphinx', 'sleep', 'groom', 'sit'], DO = {
  floor: ['sit', 'sit', 'loaf', 'look', 'groom', 'groom', 'front', 'side', 'sphinx', 'scratch', 'belly', 'up', 'bug', 'bug', 'tail', 'sploot', 'slouch', 'wai', 'meerkat', 'plant', 'shrimp', 'crab'], seat: ['back', 'back', 'back', 'curl', 'loaf', 'sphinx', 'side'], sofa: ['curl', 'side', 'loaf', 'knead', 'belly', 'groom'], pouf: ['knead', 'knead', 'curl', 'loaf', 'belly'],
  bough: ['hang', 'hang', 'sphinx'], bough2: ['hang', 'hang', 'sphinx'], h1: ['hang', 'curl', 'loaf'], h2: ['hang', 'curl', 'sleep'], t4: ['hang', 'curl', 'sphinx'], t3: ['curl', 'hang', 'loaf'], sofaback: ['loaf', 'hang', 'sphinx', 'groom'], bench: ['loaf', 'sphinx', 'side', 'groom'],
  eat: ['eat'], drink: ['eat'], post: ['post'], house: ['peek'], ball: ['hunt'] };
const PLAN = { groom: () => [['wash', rnd(4, 7)], [pick(['cello', 'cello', 'rub', 'washtail']), rnd(3, 6)], [pick(['wash', 'rub']), rnd(2, 4)], ['sit', rnd(2, 5)]], knead: () => [['knead', rnd(4, 7)], ['curl', rnd(14, 34)]], up: () => [['lookup', rnd(2, 4)], ['sit', rnd(2, 4)]], look: () => [['turn', rnd(3, 6)], ['sit', rnd(2, 5)]],
  scratch: () => [['scratch', rnd(2, 3.4)], ['sit', rnd(2, 5)]], post: () => [['post', rnd(4, 7)], ['reachback', 1.6]], eat: () => [['eat', rnd(6, 11)], ['wash', rnd(3, 5)]], hunt: () => [['wiggle', rnd(1.6, 2.6)], ['pounce', 1.5], ['wiggle', 1.1], ['pounce', 1.3], ['sit', rnd(2, 4)]],
  wake: () => [['yawn', 1.7], ['bow', 1.8], ['reachback', 1.4], ['sit', rnd(2, 4)]], romp: () => [['wiggle', rnd(.9, 1.6)], ['pounce', .9], ['arch', .9], ['wiggle', 1], ['pounce', .8], ['belly', rnd(3, 5)], ['sit', rnd(1.5, 3)]], arch: () => [['arch', 1.8], ['sit', 2]],
  // a fly, a star, a note: whatever flits about in that room · her own tail
  bug: () => [['lookup', rnd(1.4, 2.4)], ['bug', rnd(6, 11)], ['wiggle', 1.1], ['pounce', .9], ['sit', rnd(2, 5)]], tail: () => [['turn', 1.2], ['tail', rnd(2.2, 3.8)], ['sit', rnd(2, 4)]],
  swing: () => [['swing', rnd(15, 28)], ['loaf', rnd(3, 7)]], ride: () => [['sit', 1.2], ['ride', rnd(26, 38)], ['sit', rnd(1, 3)]], float: () => [['float', rnd(12, 26)]], fish: () => [['peer', rnd(2, 3.5)], ['fish', rnd(4, 8)], ['wash', rnd(3, 5)]], peer: () => [['peer', rnd(3, 6)], ['sit', rnd(3, 7)]],
  sing: () => [['sing', rnd(12, 24)], ['bow', 1.8], ['sit', rnd(2, 4)]], dance: () => [['dance', rnd(14, 28)], ['front', rnd(3, 5)]], drum: () => [['drum', rnd(12, 22)], ['sit', rnd(2, 5)]], cheer: () => [['cheer', rnd(12, 26)], ['sit', rnd(2, 4)]], wave: () => [['wave', rnd(3, 5)], ['front', rnd(3, 6)]], salute: () => [['wave', 1.6], ['front', rnd(4, 8)], ['wave', 1.4]],
  read: () => [['read', rnd(15, 32)]], spin: () => [['spin', rnd(5, 9)], ['sit', rnd(2, 4)], ['spin', rnd(3, 6)], ['loaf', rnd(4, 9)]], press: () => [['press', rnd(5, 9)], ['lookup', 2], ['press', rnd(2, 4)], ['back', rnd(6, 12)]], mirror: () => [['mirror', rnd(6, 11)], ['wash', rnd(3, 5)], ['mirror', rnd(4, 8)]], box: () => [['wiggle', .9], ['box', rnd(14, 34)]],
  // at a game, over a table of air hockey, once round on the big wheel (TURN in catroom.js), twice round on a horse (ROUND there), running on a globe till she slips off it, sliding on the ice
  wai: () => [['wai', rnd(3, 5)], ['front', rnd(2, 5)]], meerkat: () => [['meerkat', rnd(3, 6)], ['sit', rnd(2, 4)]], crab: () => [['crab', rnd(1.2, 2)], ['sit', rnd(2, 4)]],
  game: () => [['game', rnd(14, 30)], ['back', rnd(3, 7)]], hockey: () => [['hockey', rnd(16, 30)], ['sit', rnd(2, 5)]], wheel: () => [['sit', rnd(.8, 2)], ['wheel', 40], ['front', rnd(2, 4)]], bob: () => [['sit', rnd(.8, 2)], ['bob', 40], ['front', rnd(2, 4)]], globe: () => [['spin', rnd(4.5, 8)]], skate: () => [['skate', rnd(14, 26)], ['sit', rnd(2, 5)]] };
const LONG = { sit: [5, 12], loaf: [8, 20], front: [4, 8], side: [12, 28], sphinx: [7, 16], belly: [6, 12], sleep: [16, 40], curl: [18, 44], hang: [14, 34], back: [10, 26], peek: [7, 16], sploot: [10, 24], slouch: [8, 18], plant: [14, 34], shrimp: [14, 34] }, SLEEPS = /^(sleep|curl|side|hang|cuddle|plant|shrimp)$/;
const MOVE = /^(walk|run|stalk|jump|drift|slip)$/, WHOLE = /^(ride|swing|float|wheel|skate|bob)$/, RIDE = 26;   // RIDE: dots a second, there and back

const GROW = [[0, .56], [3, .64], [10, .78], [30, .93], [60, 1]];
const size = (d) => { for (let i = 1; i < GROW.length; i++) if (d <= GROW[i][0]) return GROW[i - 1][1] + (GROW[i][1] - GROW[i - 1][1]) * (d - GROW[i - 1][0]) / (GROW[i][0] - GROW[i - 1][0]); return 1; };
// what her age and weight make of her: how fast she goes, whether she climbs, how wide the tag with her name is
function body(c, t) {
  const d = c.born ? Math.max(0, (t - c.born) / 864e5) : 90, heavy = (c.w || 0) > .4, age = d < 12 ? 'kit' : d < 40 ? 'teen' : d > 160 ? 'old' : 'adult';
  return { age, heavy, low: age === 'kit' || age === 'old' || heavy, pace: (age === 'old' ? .68 : heavy ? .78 : 1) * (.55 + .45 * size(d)), wide: Math.max(22, (String(c.n).replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length * 6.4 + 15) / 2.5) };
}

export function makeLife(layouts) {
  const at = (s, x, y, d, dir) => ({ s, x, y, d, dir, floor: 1, own: 1 });
  const LAY = layouts.map((l) => {
    // the first four rooms: the bowls, the post, the little house, the ball of wool
    const first = !l.via, via = l.via || VIA, S = [...l.spots.filter((s) => s.s[0] !== '@'), ...(first ? [at('eat', 350, 215, 2.4, 1), at('drink', 389, 215, 2.4, -1), at('ball', 401, 234, 1.1, 1), at('post', 445, 188, 3.6, -1), { s: 'house', x: 394, y: 188, d: 3.6, floor: 1, own: 1, dir: 1 }] : [])].map((s, i) => ({ ...s, i }));
    const steps = (n) => { let k = 0; while (via[n]) { n = via[n]; k++; } return k; }, d = l.door || [1.5, 1.5], to = l.spots.find((s) => s.s === '@ride2');
    return { S, via, do: first ? DO : { floor: DO.floor, eat: DO.eat, drink: DO.drink, ...l.do }, shy: (s) => (first ? 170 : s.run ? 0 : 30), up: (s) => !s.glide && steps(s.s) > 1, land: l.land || [], lanes: l.lanes || [.95, 2, 1.45, .4, 2.6], moon: l.moon || 1e9, ride: to && [to.x, to.y],
      door: [-26, W + 26].map((x, i) => ({ s: 'door', i: -2, x, y: floorY(d[i]), d: d[i], floor: 1 })) };
  }), of = (room) => LAY[room.k % LAY.length];
  const list = (room) => Object.values(room.cats);
  const rect = (q, s) => { const w = q.b.wide / 2; return [s.x - w, s.y - 17, s.x + w, s.y + 7]; };
  const hit = (room, q, r, but) => list(room).some((c) => { if (c === q || c === but || !c.p) return false; const o = rect(c, c.p); return r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]; });
  // one at a time up the same way: whose jumps start from the same first step
  const root = (room, s) => { const v = of(room).via; let n = s.s; while (v[n]) n = v[n]; return n; };
  const busy = (room, q, s, t) => !s.floor && list(room).some((c) => c !== q && c.q > t && (c.way === root(room, s) || c.way2 === root(room, s)));
  const near = (room, q, k, n) => { let b = null, bw = 0; for (const s of of(room).S) { if (s.s !== k) continue; const w = Math.abs(s.x - n.x) + (list(room).some((c) => c !== q && c.p && c.p.i === s.i) ? of(room).shy(s) : 0); if (!b || w < bw) { b = s; bw = w; } } return b; };
  // the places she goes by from `n` down to her first step off the floor; along a beam, from the end that is nearest the step before
  function chain(room, q, n) {
    const { via, S } = of(room), a = []; if (n.floor) return a;
    while (n) { a.push(n); const v = via[n.s] ? near(room, q, via[n.s], n) : null; if (n.run && v) { const e = S.reduce((b, s) => (s.run === n.run && (!b || Math.abs(s.x - v.x) < Math.abs(b.x - v.x)) ? s : b), null); if (e.i !== n.i) a.push(e); } n = v; }
    return a;
  }
  const between = (room, q, a, b) => list(room).some((c) => c !== q && c.p && c.p.run === b.run && c.p.i !== b.i && c.p.x >= Math.min(a.x, b.x) && c.p.x <= Math.max(a.x, b.x));
  // somebody lies on the beam, or floats, in the way there
  function shut(room, q, s) {
    if (s.run && q.p && q.p.run === s.run) return between(room, q, q.p, s); if (!s.run && !s.glide) return false;
    const c = chain(room, q, s); return s.run ? between(room, q, c.filter((n) => n.run === s.run).pop(), s) : c.some((n) => n.i !== s.i && n.glide && list(room).some((o) => o !== q && o.p && o.p.i === n.i));
  }
  // the strip of floor between two places with the fewest cats on it
  function lane(room, q, a, b, t, lanes) {
    const lo = Math.min(a, b), hi = Math.max(a, b); let best = 0, bw = 99;
    for (const d of shuffle(lanes)) { const y = floorY(d); let w = 0; for (const c of list(room)) { if (c === q || !c.p || c.p.x < lo - 14 || c.p.x > hi + 14) continue; const on = c.q > t, cy = on ? c.ly : c.p.y, g = Math.abs(cy - y); if (cy > 195 && g < 13) w += on ? 2 : 1 - g / 26; } if (w < bw) { bw = w; best = y; } }
    return best;
  }
  function free(room, q, t) {
    const took = new Set(list(room).map((c) => c.p && c.p.i)); let all = shuffle(of(room).S.filter((s) => !took.has(s.i)));
    if (Math.random() < .55) all = [...all.filter((s) => !s.floor || s.own), ...all.filter((s) => s.floor && !s.own)];
    for (const s of all) { if (busy(room, q, s, t) || (q.b.low && of(room).up(s))) continue; const r = rect(q, s); if (r[0] < 1 || r[2] > W - 1 || r[3] > H) continue; if (!hit(room, q, r) && !shut(room, q, s)) return s; }
    return null;
  }
  // ---- what goes on her timeline
  const last = (q) => q.tl[q.tl.length - 1];
  const clip = (q, t) => { while (q.tl.length > 1 && last(q)[0] >= t) q.tl.pop(); last(q)[1] = t; };
  function rest(room, q, t, act) {
    const p = q.p, V = of(room); if (!act) { const L = V.do[p.floor && !p.own ? 'floor' : p.s] || HIGH, r = Math.random(); act = pick(L);
      if (L === DO.floor) { if (q.b.age === 'kit') act = r < .34 ? 'romp' : r < .5 ? 'belly' : r < .62 ? 'arch' : pick(['sit', 'side', 'up', 'curl', 'look']); else if (q.b.age === 'old' && r < .6) act = pick(['loaf', 'curl', 'side', 'sleep', 'loaf']); else if (q.b.heavy && r < .55) act = pick(['side', 'loaf', 'belly', 'front']); } }
    if (p.dir) q.dir = p.dir;
    for (const [a, s] of PLAN[act] ? PLAN[act]() : [[act]]) { const e = Math.round(t + 1000 * (a === 'ride' && V.ride ? 1.7 + 2 * Math.max(Math.abs(V.ride[0] - p.x) / RIDE, 9) : s || rnd(...(LONG[a] || [3, 6])))); q.tl.push([Math.round(t), e, a, p.x, p.y, q.dir, p.d, ...(a === 'ride' && V.ride ? V.ride : [])]); t = e; }
    q.u = Math.round(t);
  }
  /* the way there: down the steps she came up by, along the floor, up the steps to the new place; if the two ways meet higher up she never comes down to the floor.
     Answers when she arrives. */
  function go(room, q, s, t, run) {
    const V = of(room), from = q.p, P = [], g = run ? 'run' : 'walk', a = chain(room, q, from), b = chain(room, q, s), soft = (l) => l.soft || l.s === 'pouf', foot = (l, k) => (soft(l) ? [l.x + 24 * k, l.y + 6] : [l.x, l.fd ? floorY(l.fd) : BASE]);
    let { x, y } = from, dots = 0; clip(q, t); q.way = s.floor ? 0 : root(room, s); q.way2 = from.floor ? 0 : root(room, from);
    const steps = (way) => way.reduce((p, n) => { P.push([p && p.run && p.run === n.run ? 'walk' : p && p.glide && n.glide ? 'drift' : 'jump', n.x, n.y, n.d]); return n; }), meet = a.findIndex((n) => b.some((o) => o.i === n.i));
    if (from.run && from.run === s.run) steps([from, s]);
    else if (meet >= 0) steps([from, ...a.slice(1, meet + 1), ...b.slice(0, b.findIndex((o) => o.i === a[meet].i)).reverse()]);
    else {
      if (a.length) { steps(a); const l = a[a.length - 1]; [x, y] = foot(l, 1); P.push(['jump', x, y, depth(y)]); }
      const [bx, by] = b.length ? foot(b[b.length - 1], -1) : [s.x, s.y], to = bx > x ? 1 : -1, wet = V.land.find((l) => Math.max(x, bx) > l[0] - 8), over = wet && Math.min(x, bx) < wet[0]; q.ly = by;
      if (over || Math.abs(bx - x) > 100) {
        q.ly = lane(room, q, x, bx, t, wet ? V.lanes.filter((d) => d <= wet[1]) : V.lanes); let x1 = x + to * 26, x2 = bx - to * 26;
        if (over) { if (to > 0) x1 = Math.min(x1, wet[0] - 8); else x2 = Math.min(x2, wet[0] - 8); } if ((x2 - x1) * to < 0) { if (over && to < 0) x1 = x2; else x2 = x1; }
        P.push([g, x1, q.ly], [g, x2, q.ly]);
      }
      if (s.s === 'ball') P.push([g, bx - 40, by], ['stalk', bx, by]); else P.push([g, bx, by]);
      if (b.length) { const l = b[b.length - 1]; P.push(['jump', l.x, l.y, l.d]); steps(b.slice().reverse()); }
    }
    let d = from.d; x = from.x; y = from.y;
    for (const [a, tx, ty, nd] of P) {
      const D = Math.hypot(tx - x, (ty - y) * 1.6), far = Math.min(x, tx) > V.moon; if (D < 1) continue; if (Math.abs(tx - x) > 1) q.dir = tx > x ? 1 : -1; let e, k = Math.round(dots);
      if (a === 'jump') { e = t + 1000 * (.46 + (.34 + Math.min(.5, D / 180)) * (far ? 2.1 : 1)); k = Math.round(Math.max(6, (y - ty) * .25 + 6) + (far ? 13 : 0)); if (ty < y) d = nd; } else { if (nd == null) d = depth(Math.max(y, ty)); e = t + 1000 * D / (a === 'drift' ? 13 : (a === 'stalk' ? 9 : a === 'run' ? 66 : 19) * q.b.pace); dots += D; }
      q.tl.push([Math.round(t), Math.round(e), a, x, y, q.dir, d, tx, ty, a === 'jump' ? nd : d, k]); if (a === 'jump') d = nd; t = e; x = tx; y = ty;
    }
    q.p = s; q.q = q.u = Math.round(t); return q.u;
  }
  // the globe turns under her till she loses her feet: down its side on to the floor, and there she washes as if nothing had happened
  function slip(room, q, t) {
    const p = q.p, y = floorY(p.fd), side = shuffle([-1, 1]).find((k) => !hit(room, q, rect(q, { x: p.x + 26 * k, y }))); if (!side) return false;
    let e = Math.round(t + 1700); q.dir = side; q.tl.push([Math.round(t), e, 'slip', p.x, p.y, side, p.d, p.x + 26 * side, y, p.fd, 0]); q.p = { s: 'by', i: -1, x: p.x + 26 * side, y, d: p.fd, floor: 1 }; q.way = q.way2 = 0; q.q = e;
    for (const [a, s] of [['front', rnd(1, 1.8)], ['wash', rnd(4, 7)], ['sit', rnd(1, 3)]]) { const f = Math.round(e + 1000 * s); q.tl.push([e, f, a, q.p.x, y, side, p.fd]); e = f; } q.u = e; return true;
  }
  const still = (o, t) => o.p && o.p.floor && !o.p.own && o.q <= t && o.u > t && !(o.held > t);
  const doing = (o, t) => (o.tl.find((i) => i[1] > t) || last(o))[2];
  // she goes up to another and they touch noses; a sleeping one she lies down beside
  function greet(room, q, t) {
    const o = pick(list(room).filter((c) => c !== q && still(c, t) && Math.abs(c.p.x - q.p.x) < 140)); if (!o) return false;
    const side = o.p.x > q.p.x ? -1 : 1, s = { s: 'by', i: -1, x: o.p.x + side * 23, y: o.p.y, d: o.p.d - .01, floor: 1 }; if (s.x < 17 || s.x > W - 17 || of(room).land.some((l) => s.x > l[0] - 8 && s.d > l[1] + .05) || hit(room, q, rect(q, s), o)) return false;
    const e = go(room, q, s, t), L = o.tl.find((i) => i[1] >= o.u) || last(o), asleep = SLEEPS.test(L[2]);
    if (o.u < e) { last(o)[1] = e; } else clip(o, e);
    if (asleep) { const n = e + 24e3; last(o)[1] = n; o.u = n; o.held = n; q.dir = -side; q.tl.push([e, n, 'cuddle', s.x, s.y, q.dir, s.d]); q.u = n; return true; }
    const n = e + 3000; o.dir = side; q.dir = -side; o.tl.push([e, n, 'greet', o.p.x, o.p.y, side, o.p.d]); q.tl.push([e, n, 'greet', s.x, s.y, -side, s.d, 1]); o.held = n; o.q = 0; rest(room, o, n, 'sit');
    q.q = n; const f = free(room, q, n); if (f) { go(room, q, f, n); } else rest(room, q, n, 'sit'); return true;
  }
  function chase(room, q, t) {
    const o = pick(list(room).filter((c) => c !== q && still(c, t) && !SLEEPS.test(doing(c, t)))); if (!o) return false; const s = free(room, o, t); if (!s) return false;
    go(room, o, s, t, true); const f = free(room, q, t); if (!f) return false; last(q)[1] = t + 260; go(room, q, f, t + 260, true); return true;
  }
  // the last room is nearly empty and the others have the space for everybody in it: they come over, one by one, by the door
  function closing(st, room) { const i = st.rooms.indexOf(room); if (i < 1 || i !== st.rooms.length - 1) return false; let space = 0; for (let j = 0; j < i; j++) space += Math.max(0, SOFT - 2 - list(st.rooms[j]).length); return space >= list(room).length; }
  function think(st, room, id, q, t, stay) {
    if (q.p.s === 'door') { if (q.out) { delete room.cats[id]; if (q.out === 2) enter(st, id, q.c, t + 900); return; } const f = free(room, q, t); if (f) go(room, q, f, t); else { q.p = { ...of(room).door[0], s: 'by', x: rnd(40, 400) }; rest(room, q, t, 'sit'); } return; }
    if (q.p.s === 'globe' && last(q)[2] === 'spin' && slip(room, q, t)) return;
    if (q.q === t) { q.b = body(q.c, t); return rest(room, q, t); }                 // she has just got there
    if (q.bye && t >= q.bye && !stay(id, t)) { q.out = 1; go(room, q, of(room).door[q.p.x < W / 2 ? 0 : 1], t); return; }
    if (q.bye && stay(id, t)) q.bye = 0;
    if (!q.bye && !(stay.here && stay.here(id)) && Math.random() < .4 && closing(st, room)) { q.out = 2; go(room, q, of(room).door[q.p.x < W / 2 ? 0 : 1], t); return; }
    const r = Math.random(), a = last(q)[2], moving = list(room).filter((c) => c.q > t).length;
    if (SLEEPS.test(a) && q.p.floor) return rest(room, q, t, 'wake'); if (moving > 3) return rest(room, q, t);
    if (r < .1 && greet(room, q, t)) return; if (r > .96 && chase(room, q, t)) return;
    if (r < .55 || q.p.own || q.p.i === -1) { const s = free(room, q, t); if (s) { go(room, q, s, t, Math.random() < .1); return; } }
    rest(room, q, t);
  }
  const wake = (c, t) => ({ c, b: body(c, t), tl: [], u: t, q: 0, dir: Math.random() < .5 ? -1 : 1 });

  // ---- the rooms
  const has = (st, id) => st.rooms.findIndex((r) => r.cats[id]);
  // by the door: into the first room with space to spare, else the least full, else a new one
  function enter(st, id, c, t) {
    let i = has(st, id); if (i >= 0) return i; const n = st.rooms.map((r) => list(r).length); i = n.findIndex((x) => x < SOFT); if (i < 0 && st.rooms.length < ROOMS) { i = st.rooms.length; st.rooms.push({ k: i, cats: {} }); } if (i < 0) { i = n.indexOf(Math.min(...n)); if (n[i] >= FULL) return -1; }
    const q = wake(c, t); q.p = of(st.rooms[i]).door[Math.random() < .5 ? 0 : 1]; q.tl.push([t, t, 'sit', q.p.x, q.p.y, 1, q.p.d]); st.rooms[i].cats[id] = q; think(st, st.rooms[i], id, q, t, () => true); return i;
  }
  /* as it would be had somebody been watching all along: everyone who is in, each settled somewhere and part way through what she is doing */
  function begin(who, cat, t) {
    const ids = shuffle(who), n = Math.min(ROOMS, Math.max(1, Math.ceil(ids.length / SOFT))), st = { h: t, v: Math.floor(t / VISIT), l: LAY.length, come: [], rooms: Array.from({ length: n }, (_, k) => ({ k, cats: {} })) };
    ids.slice(0, ROOMS * FULL).forEach((id, i) => { const room = st.rooms[i % n], q = wake(cat(id), t), s = free(room, q, t); if (!s) return; q.p = s; room.cats[id] = q; rest(room, q, t); const back = Math.round(Math.random() * Math.min(9e3, (q.tl[0][1] - t) * .6)); q.tl.forEach((x) => { x[0] -= back; x[1] -= back; }); q.u -= back; });
    return st;
  }
  /* on to `to`. who(t): the ids whose own visit it is then · stay(id, t): her owner is here (stay.here), or it is still her visit · cat(id): how she looks */
  function run(st, to, who, stay, cat) {
    for (let guard = 0; guard < 60000; guard++) {
      let t = (st.v + 1) * VISIT, k = 'visit', at = null; if (st.come.length && st.come[0][0] < t) { t = st.come[0][0]; k = 'come'; }
      st.rooms.forEach((room) => { for (const id in room.cats) if (room.cats[id].u < t) { t = room.cats[id].u; k = 'think'; at = [room, id]; } });
      if (t >= to) break;
      if (k === 'think') think(st, at[0], at[1], at[0].cats[at[1]], t, stay);
      else if (k === 'come') { const [, id] = st.come.shift(), c = cat(id); if (c && stay(id, t)) enter(st, id, c, t); }
      else { st.v++; const now = new Set(who(t)); st.come = [...now].filter((id) => has(st, id) < 0).map((id) => [Math.round(t + rnd(0, 80e3)), id]).sort((a, b) => a[0] - b[0]); st.rooms.forEach((room) => { for (const id in room.cats) if (!now.has(id)) room.cats[id].bye = Math.round(t + rnd(0, 80e3)); }); }
    }
    while (st.rooms.length > 1 && !list(st.rooms[st.rooms.length - 1]).length) st.rooms.pop();
    st.h = Math.max(st.h, to);
  }
  // her owner has gone, and it is not her visit: she makes for the door as soon as she can
  function off(st, id, t) {
    const i = has(st, id); if (i < 0) return; const q = st.rooms[i].cats[id]; let j = q.tl.findIndex((x) => x[1] > t && !MOVE.test(x[2])); if (j < 0) j = q.tl.length - 1; const x = q.tl[j]; q.tl.length = j + 1;
    const S = of(st.rooms[i]).S; if (!WHOLE.test(x[2])) x[1] = Math.max(t + 600, x[0] + 900); const on = S.find((s) => !s.floor && Math.abs(s.x - x[3]) < 2 && Math.abs(s.y - x[4]) < 2); q.p = on || { s: 'by', i: -1, x: x[3], y: x[4], d: x[6], floor: x[4] > BASE - 12 ? 1 : 0 }; if (!on && !q.p.floor) { const s = S.reduce((b, z) => (Math.abs(z.x - x[3]) + Math.abs(z.y - x[4]) < Math.abs(b.x - x[3]) + Math.abs(b.y - x[4]) ? z : b)); q.p = s; } q.u = x[1]; q.q = 0; q.bye = t;
  }
  const drop = (st, id) => { const i = has(st, id); if (i >= 0) delete st.rooms[i].cats[id]; return i; };
  const trim = (st, t) => st.rooms.forEach((room) => list(room).forEach((q) => { while (q.tl.length > 1 && q.tl[0][1] < t - 1500) q.tl.shift(); }));
  // what a page is told of one room: times are hundredths of a second from b
  const show = (st, i, b) => Object.entries((st.rooms[i] || { cats: {} }).cats).map(([id, q]) => [id, q.c, q.tl.map(([t, e, a, x, y, dir, d, ...m]) => [Math.round((t - b) / 10), Math.round((e - b) / 10), a, +x.toFixed(1), +y.toFixed(1), dir, +d.toFixed(2), ...m.map((v) => +v.toFixed(2))])]);
  return { begin, run, enter, off, drop, has, trim, show, count: (st) => st.rooms.map((r) => list(r).length), looks: LAY.length, LAY };
}
