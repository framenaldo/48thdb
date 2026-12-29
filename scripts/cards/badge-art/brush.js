/* the hand: SVG paths redrawn as a brush would, the line swelling and wavering, the colour laid a little off it like a cheap print, on a die-cut sticker */
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const noise = (seed) => { const r = rnd(seed * 7919 % 2147483646 + 1), t = [...Array(512)].map(r); return (x) => { x = Math.abs(x) % 511; const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (t[i] * (1 - u) + t[i + 1] * u) * 2 - 1; }; };
const svgp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
const pts = (d) => d.split(/(?=M)/).filter(Boolean).map((s) => { svgp.setAttribute('d', s); const L = svgp.getTotalLength(), n = Math.max(2, Math.ceil(L / .45)); return { L, open: !/Z\s*$/i.test(s), p: [...Array(n + 1)].map((_, i) => { const q = svgp.getPointAtLength(L * i / n); return [q.x, q.y, L * i / n]; }) }; });
const INK = '#2f2436';
window.art = (ops, { size = 240, seed = 5, off = false, border = 5.2 } = {}) => {
  const k = size / 112, mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(k, k); g.translate(6, 6); g.lineJoin = g.lineCap = 'round'; return [c, g]; };
  const [out, o] = mk(), [cc, col] = mk(), [ic, ink] = mk(), [bc, base] = mk(); let n = seed;
  const wob = (s, a) => { const nx = noise(++n), ny = noise(++n); return s.p.map(([x, y, l]) => [x + nx(l / 13 + n) * a, y + ny(l / 13 + n) * a, l]); };
  const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  for (const [d, fill, w = 2.5, line = INK, still] of ops) for (const s of pts(d)) {
    const p = wob(s, still ? .2 : .55);
    if (fill) { base.fillStyle = base.strokeStyle = '#fff'; base.lineWidth = border * 2; poly(base, p); base.fill(); base.stroke();
      /* what stands in front hides the lines behind it, not the colour alone (the owner, 29 Dec 2026: three cards seen through one another) */
      ink.save(); ink.globalCompositeOperation = 'destination-out'; poly(ink, p); ink.fill(); ink.restore(); if (!off) { const q = wob(s, .7).map(([x, y]) => [x + .9, y + .8]); col.fillStyle = fill; poly(col, q); col.fill(); } }
    if (!w) continue; const pr = noise(++n), end = (l) => s.open ? s.L < 6 ? 1 : Math.min(1, .3 + Math.min(l, s.L - l) / 5) : 1; ink.fillStyle = off ? '#8d8794' : line; base.fillStyle = '#fff';
    for (const [x, y, l] of p) { const r = w / 2 * (still ? 1 : (1 + pr(l / 17) * .34) * end(l)); ink.beginPath(); ink.arc(x, y, r, 0, 7); ink.fill(); base.beginPath(); base.arc(x, y, r + border, 0, 7); base.fill(); } }
  /* crayon: the colour misses here and there, where the paper stands up */
  const id = col.getImageData(0, 0, size, size), D = id.data, r = rnd(seed + 3), a = noise(seed + 9), b = noise(seed + 11);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; if (!D[i + 3]) continue; const g = r() * .55 + (a(x * .11 + y * .19) + b(y * .33 - x * .07 + 300)) * .24 + .2; if (g > .74) D[i + 3] *= .5; const t = (r() - .5) * 13; D[i] += t; D[i + 1] += t; D[i + 2] += t; }
  col.putImageData(id, 0, 0);
  const lay = (c) => { o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.drawImage(c, 0, 0); o.restore(); };
  if (off) { o.save(); o.globalAlpha = .75; lay(ic); o.restore(); return out; }
  o.save(); o.shadowColor = 'rgba(40,20,45,.3)'; o.shadowBlur = size * .022; o.shadowOffsetY = size * .011; lay(bc); o.restore(); lay(cc); lay(ic); return out; };

/* a member's own: her card's cut-out, untouched, standing in a blob of her group's colour and cut round as one sticker */
window.artHer = (im, colour, { size = 240, seed = 5, off = false } = {}) => {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')]; }, u = size / 112, nx = noise(seed), ny = noise(seed + 40), blob = [...Array(180)].map((_, i) => { const a = i * Math.PI / 90, r = 41 + nx(Math.abs(Math.sin(a / 2)) * 7) * 1.6; return [56 + Math.cos(a) * r, 63 + Math.sin(a) * r * .97]; });
  const path = (g, k = 0) => { g.beginPath(); blob.forEach(([x, y], i) => i ? g.lineTo((x + k) * u, (y + k) * u) : g.moveTo((x + k) * u, (y + k) * u)); g.closePath(); };
  const [hc, h] = mk(), w = 88 * u, x = 12 * u, y = 9 * u; h.save(); h.beginPath(); h.rect(0, 0, size, 63 * u); path2(h); h.clip(); h.drawImage(im, 0, 0, im.naturalWidth, im.naturalWidth, x, y, w, w); h.restore();
  function path2(g) { blob.forEach(([a, b], i) => i ? g.lineTo(a * u, b * u) : g.moveTo(a * u, b * u)); g.closePath(); }
  const [bc, b] = mk(); b.fillStyle = b.strokeStyle = '#fff'; b.lineWidth = 11 * u; b.lineJoin = 'round'; path(b); b.fill(); b.stroke(); const [wc, wh] = mk(); wh.drawImage(hc, 0, 0); wh.globalCompositeOperation = 'source-in'; wh.fillStyle = '#fff'; wh.fillRect(0, 0, size, size); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20; b.drawImage(wc, Math.cos(a) * 4.6 * u, Math.sin(a) * 4.6 * u); }
  const [ic, k] = mk(); k.fillStyle = off ? '#8d8794' : INK; const pr = noise(seed + 9); for (let i = 0; i < 180; i++) for (let t = 0; t < 1; t += .2) { const p = blob[i], q = blob[(i + 1) % 180], X = p[0] + (q[0] - p[0]) * t, Y = p[1] + (q[1] - p[1]) * t; k.beginPath(); k.arc(X * u, Y * u, 1.35 * u * (1 + pr(Math.abs(90 - i) / 9) * .34), 0, 7); k.fill(); }
  k.globalCompositeOperation = 'destination-out'; k.save(); k.beginPath(); k.rect(0, 0, size, 74 * u); k.clip(); k.drawImage(hc, 0, 0); k.restore();
  const [o, g] = mk(); if (off) { g.globalAlpha = .75; g.drawImage(ic, 0, 0); g.globalAlpha = .34; g.filter = 'grayscale(1)'; g.drawImage(hc, 0, 0); return o; }
  g.save(); g.shadowColor = 'rgba(40,20,45,.3)'; g.shadowBlur = size * .022; g.shadowOffsetY = size * .011; g.drawImage(bc, 0, 0); g.restore();
  const [cc, c2] = mk(); c2.fillStyle = colour; path(c2, .8); c2.fill(); const id = c2.getImageData(0, 0, size, size), D = id.data, r = rnd(seed + 3), a = noise(seed + 9), d = noise(seed + 11); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; if (D[i + 3] && r() * .55 + (a(x * .11 + y * .19) + d(y * .33 - x * .07 + 300)) * .24 + .2 > .74) D[i + 3] *= .5; } c2.putImageData(id, 0, 0);
  g.drawImage(cc, 0, 0); g.drawImage(hc, 0, 0); g.drawImage(ic, 0, 0); return o; };
