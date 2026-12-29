/* The cats' rooms tried out (worker/catlife.js), a few seconds for hours of the room's time: every place used, nobody in the water or walking on air, no two on one place.
 *   node worker/.room-test.mjs <home|thai|space|library|stage> [cats: 40] [hours: 5]
 * What it may still say: "leap", when an owner left while she was on her way (she stops short, as she always has); "far jump" in the first four rooms, from one shelf to the next;
 * "wades" at x 434–470 on the stage, which is only the corner of its step. */
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), { makeLife, VISIT } = await import(pathToFileURL(root + '/worker/catlife.js')), J = (f) => JSON.parse(readFileSync(root + '/bg/catroom/' + f)), M = J('spots-2.json'), A = J('spots.json');
const LAY = { home: { ...A }, thai: M.thai, space: M.space, library: M.library, stage: M.stage }, [, , look, N = '40', HRS = '5'] = process.argv, L = makeLife([LAY[look]]), V = L.LAY[0];
const names = ['ข้าว', 'Mochi', 'ส้มโอหวาน', 'ถุงเงิน', 'Ivy', 'น้องเหมียวจอมซน'], day = 864e5, t0 = 1.8e12, cats = {}; for (let i = 0; i < +N; i++) cats['c' + i] = { n: names[i % 6], sp: 'cow', col: '#123456', born: t0 - [5, 30, 90, 200, 90, 90, 90][i % 7] * day, w: i % 9 === 0 ? .6 : 0 };
const who = () => Object.keys(cats), stay = Object.assign(() => true, { here: () => true }), bad = {}, used = {}, acts = {}, MV = /^(walk|run|stalk|jump|drift)$/, dep = (y) => (256 - y) / (672 / 15.6 * .342) - .35; const err = (k, x) => { (bad[k] = bad[k] || [0, x])[0]++; };
let st = L.begin(who(), (id) => cats[id], t0), seen = {}, most = 0, clock = performance.now(), full = 0;
for (let t = t0; t < t0 + HRS * 36e5; t += 3e4) {
  const c0 = performance.now(); L.run(st, t, who, stay, (id) => cats[id]); most = Math.max(most, performance.now() - c0);
  // a page left and came back
  if (t % 9e5 === 0) { const id = 'c' + Math.floor(Math.random() * N), q = st.rooms[0].cats[id]; if (q) L.off(st, id, t); } for (const id in cats) if (L.has(st, id) < 0) L.enter(st, id, cats[id], t);
  const Q = Object.entries(st.rooms[0].cats); full += Q.length;
  for (const [id, q] of Q) { let p = null; for (const it of q.tl) { const [a0, a1, a, x, y, dir, d, tx, ty, nd] = it, key = id + a0 + a; if (p) { const ex = MV.test(p[2]) ? p[7] : p[3], ey = MV.test(p[2]) ? p[8] : p[4]; if (Math.hypot(ex - x, ey - y) > 1.5 && p[1] >= a0 - 5) err('leap', [look, p, it]); if (Math.abs(p[1] - a0) > 5) err('gap', [p, it]); } p = it; if (seen[key]) continue; seen[key] = 1; acts[a] = (acts[a] || 0) + (a1 - a0) / 1000; if (a1 < a0) err('back in time', it);
      if (/walk|run|stalk/.test(a)) { const level = Math.abs(y - ty) < 1 && V.S.some((s) => s.run && Math.abs(s.y - y) < 1); if (!level && Math.min(y, ty) < 180) err('walks on air', it); if (!level) for (const [lx, ld] of V.land) for (let k = 0; k <= 1; k += .05) { const X = x + (tx - x) * k, D = dep(y + (ty - y) * k); if (X > lx + 1 && X < 690 && D > ld + .12 && !V.S.some((s) => s.s === 'step' && X < 452)) { err('wades', it); break; } } }
      if (a === 'jump' && Math.hypot(tx - x, ty - y) > 105) err('far jump', [Math.round(Math.hypot(tx - x, ty - y)), x, y, tx, ty]); if (!MV.test(a)) { const s = V.S.find((s) => Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1); if (s) used[s.i] = (used[s.i] || 0) + 1; } } }
  const R = Q.filter(([, q]) => q.q <= t && q.u > t && q.p.i >= 0); for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) if (R[i][1].p.i === R[j][1].p.i) err('two on one place', R[i][1].p); L.trim(st, t);
}
const never = V.S.filter((s) => !used[s.i]).map((s) => s.s); console.log(look.padEnd(8), 'places', V.S.length, 'never used', never.join() || '-', '| in', (full / (HRS * 120)).toFixed(1), '| worst step', most.toFixed(0) + 'ms', '| all', ((performance.now() - clock) / 1000).toFixed(1) + 's'); console.log('   ', Object.entries(acts).sort((a, b) => b[1] - a[1]).map(([a, s]) => a + ' ' + Math.round(s / 60)).join(' · ')); for (const k in bad) console.log('   !!', k, bad[k][0], JSON.stringify(bad[k][1]));
