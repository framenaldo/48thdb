/* The Legend cards' pictures (a trial, 1 Jan 2027): mother-of-pearl set in black lacquer. Measured as the cards are, in hundredths of the width.
   far and front are the lacquer, but where a mask says there is shell their colour is how that piece lies (r and g its tilt, b its own hue); farMask and
   frontMask: red is shell, green is gold. */
const TAU = Math.PI * 2, W = 1024, OVER = 1.12;
const LAC = { bnk: ['#3a0f2b', '#17060f', '#080207'], cgm: ['#0c3b36', '#05191a', '#02090a'] };
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const canvas = (over, fill) => { const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * 1.42); const g = c.getContext('2d'); if(fill){ g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); } const k = W / 100 / (over ? OVER : 1); g.scale(k, k); if(over) g.translate(6, 8.52); g.lineJoin = g.lineCap = 'round'; return g; };
/* a pair: what is seen, and its mask */
class Lay { constructor(over, fill, seed){ this.a = canvas(over, fill); this.m = canvas(over, '#000'); this.r = rnd(seed); }
  shell(d, ang, k = 1){ const r = this.r, t = ang ?? r() * TAU, s = .32 + r() * .18, q = v => Math.round(255 * Math.max(0, Math.min(1, v))); this.a.fillStyle = `rgb(${q(.5 + Math.cos(t) * s)},${q(.5 - Math.sin(t) * s)},${q(r())})`; this.a.fill(d); this.m.fillStyle = `rgb(${q(k)},0,0)`; this.m.fill(d); }
  gold(d, w, k = 1){ for(const [g, c] of [[this.a, '#e9bd6c'], [this.m, `rgba(0,255,0,${k})`]]){ g.globalAlpha = g === this.a ? k : 1; if(w){ g.lineWidth = w; g.strokeStyle = c; g.stroke(d); } else { g.fillStyle = c; g.fill(d); } g.globalAlpha = 1; } } }
const P = s => new Path2D(s), at = (d, x, y, a, s = 1) => { const q = new Path2D(); q.addPath(d, new DOMMatrix().translate(x, y).rotate(a * 360 / TAU).scale(s, s)); return q; };
const circle = (x, y, r) => { const d = new Path2D(); d.arc(x, y, r, 0, TAU); return d; };
/* a lotus petal, its foot at 0 and its point l away, in two halves of shell */
const half = (l, w, s) => P(`M0 0C${l * .18} ${s * w * 1.05} ${l * .62} ${s * w * 1.1} ${l} 0Z`), whole = (l, w) => P(`M0 0C${l * .18} ${w * 1.05} ${l * .62} ${w * 1.1} ${l} 0C${l * .62} ${-w * 1.1} ${l * .18} ${-w * 1.05} 0 0Z`);
const petal = (L, x, y, a, l, w, line) => { for(const s of [-1, 1]) L.shell(at(half(l, w, s), x, y, a), a + s * .9); if(line) L.gold(at(whole(l, w), x, y, a), line); L.gold(at(P(`M0 0L${l} 0`), x, y, a), line || .14); };
/* ประจำยาม, the four-petalled flower of Thai inlay */
const yam = (L, x, y, s, a0 = 0, line = .16) => { for(let i = 0; i < 4; i++) petal(L, x, y, a0 + i * TAU / 4, s, s * .42, line); L.gold(circle(x, y, s * .17)); };
export function legendArt(grp){ const C = LAC[grp], X = 50, Y = 44, far = new Lay(true, C[2], 11), F = far.a;
  const l = F.createRadialGradient(X, Y, 6, X, Y, 92); C.forEach((c, i) => l.addColorStop([0, .5, 1][i], c)); F.fillStyle = l; F.fillRect(-9, -12, 118, 168);
  /* the halo: a lotus opening behind her */
  const ring = (n, r, len, w, off, line) => { for(let i = 0; i < n; i++){ const a = (i + off) * TAU / n - TAU / 4; petal(far, X + Math.cos(a) * r, Y + Math.sin(a) * r, a, len, w, line); } };
  ring(28, 33.4, 7.6, 2.5, .5, .2); ring(28, 27.6, 8.8, 2.9, 0, .24);
  for(const [r, w] of [[27, .34], [25.6, .18]]) far.gold(circle(X, Y, r), w);
  for(let i = 0; i < 28; i++){ const a = (i + .5) * TAU / 28 - TAU / 4; far.gold(circle(X + Math.cos(a) * 43.2, Y + Math.sin(a) * 43.2, .42)); }
  const fr = new Lay(false, null, 29), G = fr.a;
  /* the lacquer her name stands on */
  const p = G.createLinearGradient(0, 74, 0, 98); [[0, 0], [.35, .34], [.7, .84], [.95, 1], [1, 1]].forEach(([t, k]) => p.addColorStop(t, C[2] + Math.round(k * 255).toString(16).padStart(2, '0'))); G.fillStyle = p; G.fillRect(0, 74, 100, 68);
  for(const s of [-1, 1]) fr.gold(P(`M${50 + s * 5} 96L${50 + s * 40} 96`), .26); yam(fr, 50, 96, 2.9, 0, .18);
  /* the border: a band of shell lozenges between two gold lines */
  const e0 = 1.5, e1 = 5.3, band = new Path2D(); band.roundRect(-1, -1, 102, 144, 7); band.roundRect(e1, e1, 100 - e1 * 2, 142 - e1 * 2, 3.4); G.fillStyle = C[2]; G.fill(band, 'evenodd');
  const mid = (e0 + e1) / 2, h = (e1 - e0) / 2 - .35, loz = (x, y, a, w) => { const d = P(`M${-w} 0L0 ${-h}L${w} 0L0 ${h}Z`); fr.shell(at(P(`M${-w} 0L0 ${-h}L0 ${h}Z`), x, y, a), a + 2.6); fr.shell(at(P(`M${w} 0L0 ${-h}L0 ${h}Z`), x, y, a), a + .5); void d; };
  const run = (x0, y0, len, a, n) => { const s = len / n; for(let i = 0; i < n; i++){ const t = (i + .5) * s; loz(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, a, s / 2 - .28); } };
  run(9, mid, 82, 0, 20); run(9, 142 - mid, 82, 0, 20); run(mid, 9, 124, TAU / 4, 30); run(100 - mid, 9, 124, TAU / 4, 30);
  for(const e of [e0 - .35, e1]){ const d = new Path2D(); d.roundRect(e, e, 100 - e * 2, 142 - e * 2, e > 3 ? 3.4 : 6); fr.gold(d, e > 3 ? .42 : .3); }
  for(const x of [5.4, 94.6]) for(const y of [5.4, 136.6]){ G.fillStyle = C[2]; G.fill(circle(x, y, 3.9)); fr.gold(circle(x, y, 3.9), .3); yam(fr, x, y, 3.3, TAU / 8, .16); }
  return { far:F.canvas, farMask:far.m.canvas, front:G.canvas, frontMask:fr.m.canvas }; }
