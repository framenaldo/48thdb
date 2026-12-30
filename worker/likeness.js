/* Is this picture one that was used before? For the check-in (checkin.js): a copy of a photo is told from another photo of the same sign.
 *
 * What is kept of a picture is its marks: about 160 points, each a place, a size and 128 yes-or-no answers ("is it brighter here than there?")
 * about the few pixels round it, 3 KB in all. No picture, no colour, nothing it could be drawn again from.
 *
 * A copy (saved again, made smaller, cropped, a screenshot) is the old picture moved and scaled, so every mark of the old one that falls inside
 * the new one is found again exactly where that move puts it. Another photo of the same backdrop, even from the next seat, is turned and bent a
 * little and its people have moved: the marks agree roughly, not to a part of a pixel. When it is not clear it is NOT called a copy.
 *
 *   gray(jpeg bytes)   -> { w, h, d } brightness only, or null (not a plain JPEG, or too large)
 *   look(gray)         -> { at, pts }: the picture at eight sizes and its marks, held in memory while it is compared
 *   pack(look)         -> Uint8Array to keep;  unpack(bytes) -> marks
 *   alike(marks, look) -> { hit, end, … }: whether `look` is a copy of what `marks` were taken from; `end`, how far it had to look (0 to 3)
 */

/* ---- a plain (baseline) JPEG's brightness; the page always sends one ---- */
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const COS = Float32Array.from({ length: 64 }, (_, i) => Math.cos(((2 * (i >> 3) + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) ? 0.5 : Math.SQRT1_2 / 2));
const MOST = 1600;                             // the page sends 1024 on the long side

function huff(lens, vals) {                    // code -> length << 8 | value, by the next 16 bits
  const t = new Uint16Array(65536); let code = 0, k = 0;
  for (let l = 1; l <= 16; l++) { for (let i = 0; i < lens[l - 1]; i++, k++, code++) { const a = code << (16 - l), b = (code + 1) << (16 - l); if (b > 65536) throw new Error('jpeg'); t.fill((l << 8) | vals[k], a, b); } code <<= 1; }
  return t;
}

export function gray(b) {
  try { return luma(b); } catch (e) { return null; }
}
function luma(b) {
  const u16 = (i) => (b[i] << 8) | b[i + 1], Q = [], DC = [], AC = []; let p = 2, F = null, every = 0;
  while (p < b.length) {
    if (b[p] !== 0xff) throw new Error('jpeg');
    const m = b[p + 1]; if (m === 0xff) { p++; continue; }
    const n = u16(p + 2), end = p + 2 + n; let i = p + 4; if (n < 2 || end > b.length) throw new Error('jpeg');
    if (m === 0xdb) while (i < end) { const c = b[i++], t = new Float32Array(64); for (let k = 0; k < 64; k++) { t[ZZ[k]] = c >> 4 ? u16(i) : b[i]; i += c >> 4 ? 2 : 1; } Q[c & 15] = t; }
    else if (m === 0xc4) while (i < end) { const c = b[i], lens = b.subarray(i + 1, i + 17), s = lens.reduce((x, y) => x + y, 0); (c >> 4 ? AC : DC)[c & 15] = huff(lens, b.subarray(i + 17, i + 17 + s)); i += 17 + s; }
    else if (m === 0xdd) every = u16(i);
    else if (m === 0xc0 || m === 0xc1) {
      if (b[i] !== 8) return null;
      F = { h: u16(i + 1), w: u16(i + 3), c: [] }; for (let k = 0, j = i + 6; k < b[i + 5]; k++, j += 3) F.c.push({ id: b[j], x: b[j + 1] >> 4, y: b[j + 1] & 15, q: b[j + 2], dc: 0 });
    } else if (m > 0xc1 && m < 0xd0 && m !== 0xc8 && m !== 0xcc) return null;
    else if (m === 0xda) {
      if (!F || F.w < 64 || F.h < 64 || F.w > MOST || F.h > MOST || b[i] !== F.c.length || (F.c.length !== 1 && F.c.length !== 3)) return null;
      for (let k = 0; k < b[i]; k++) { const c = F.c.find((x) => x.id === b[i + 1 + 2 * k]), t = b[i + 2 + 2 * k]; c.d = DC[t >> 4]; c.a = AC[t & 15]; if (!c.d || !c.a) return null; }
      return scan(b, end, F, Q, every);
    }
    p = end;
  }
  return null;
}
function scan(b, p, F, Q, every) {
  const Y = F.c[0], one = F.c.length === 1; if (one) Y.x = Y.y = 1;
  const mx = Math.max(...F.c.map((c) => c.x)), my = Math.max(...F.c.map((c) => c.y)); if (Y.x !== mx || Y.y !== my || mx > 4 || my > 4 || !mx || !my) return null;
  const W = Math.ceil(F.w / (8 * mx)), H = Math.ceil(F.h / (8 * my)), sw = W * mx * 8, d = new Float32Array(sw * H * my * 8), q = Q[Y.q], co = new Float32Array(64), tmp = new Float32Array(64);
  if (!q) return null;
  let acc = 0, bits = 0, over = 0;
  const need = (n) => { while (bits < n) { let x = 0; if (p < b.length) { x = b[p]; if (x === 0xff) { if (b[p + 1] === 0) p += 2; else { x = 0; over++; } } else p++; } else over++; if (over > 64) throw new Error('jpeg'); acc = ((acc << 8) | x) & 0xffffff; bits += 8; } };
  const peek = () => { need(16); return (acc >> (bits - 16)) & 0xffff; };
  const get = (n) => { if (!n) return 0; need(n); bits -= n; const v = (acc >> bits) & ((1 << n) - 1); return v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };
  const sym = (t) => { const x = t[peek()]; if (!x) throw new Error('jpeg'); bits -= x >> 8; return x & 255; };
  let left = every;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (every && !left) { bits = 0; acc = 0; over = 0; while (p < b.length && !(b[p] === 0xff && b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7)) p++; p += 2; left = every; for (const k of F.c) k.dc = 0; }
    left--;
    for (const k of F.c) for (let y = 0; y < k.y; y++) for (let x = 0; x < k.x; x++) {
      const s = sym(k.d); if (s > 11) throw new Error('jpeg'); k.dc += get(s);
      const mine = k === Y; if (mine) { co.fill(0); co[0] = k.dc * q[0]; }
      for (let i = 1; i < 64;) { const rs = sym(k.a), z = rs & 15; if (!z) { if (rs === 0xf0) { i += 16; continue; } break; } i += rs >> 4; if (i > 63) throw new Error('jpeg'); const v = get(z); if (mine) co[ZZ[i]] = v * q[ZZ[i]]; i++; }
      if (!mine) continue;
      for (let v = 0; v < 8; v++) for (let i = 0; i < 8; i++) { let t = 0; for (let u = 0; u < 8; u++) t += co[v * 8 + u] * COS[i * 8 + u]; tmp[v * 8 + i] = t; }
      const at = (r * k.y + y) * 8 * sw + (c * k.x + x) * 8;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { let t = 128; for (let v = 0; v < 8; v++) t += tmp[v * 8 + i] * COS[j * 8 + v]; d[at + j * sw + i] = t < 0 ? 0 : t > 255 ? 255 : t; }
    }
  }
  const out = new Float32Array(F.w * F.h); for (let y = 0; y < F.h; y++) out.set(d.subarray(y * sw, y * sw + F.w), y * F.w);
  return { w: F.w, h: F.h, d: out };
}

/* ---- the marks ---- */
const STEP = 1.3, SIZES = 8, BASE = 640, R = 12;       // eight sizes, the largest 640 on the long side; a mark looks 12 pixels round itself
const KEEP = 160, SEEK = 420;                          // marks kept of a picture; marks looked for in a new one
const PAIRS = (() => {                                 // where the 128 questions look: the same for ever, or what is kept means nothing
  let s = 48; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const g = () => { const r = R * 0.45 * Math.sqrt(-2 * Math.log(1 - rnd() * 0.9999)), a = 2 * Math.PI * rnd(); return [r * Math.cos(a), r * Math.sin(a)].map((v) => Math.max(-R, Math.min(R, Math.round(v)))); };
  const out = []; while (out.length < 512) { const a = g(), c = g(); if (Math.hypot(a[0] - c[0], a[1] - c[1]) > 4) out.push(...a, ...c); } return Int8Array.from(out);
})();

function blur(d, w, h) {                               // 1 4 6 4 1, both ways
  const t = new Float32Array(w * h), o = new Float32Array(w * h), c = (v, m) => (v < 0 ? 0 : v > m ? m : v);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w; t[i + x] = (d[i + c(x - 2, w - 1)] + d[i + c(x + 2, w - 1)] + 4 * (d[i + c(x - 1, w - 1)] + d[i + c(x + 1, w - 1)]) + 6 * d[i + x]) / 16; }
  for (let y = 0; y < h; y++) { const a = c(y - 2, h - 1) * w, b = c(y - 1, h - 1) * w, e = c(y + 1, h - 1) * w, f = c(y + 2, h - 1) * w, m = y * w; for (let x = 0; x < w; x++) o[m + x] = (t[a + x] + t[f + x] + 4 * (t[b + x] + t[e + x]) + 6 * t[m + x]) / 16; }
  return o;
}
function sums(g) {                                     // so any box's mean is four look-ups
  const W = g.w + 1, s = new Float64Array(W * (g.h + 1));
  for (let y = 0; y < g.h; y++) { let r = 0; for (let x = 0; x < g.w; x++) { r += g.d[y * g.w + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + r; } }
  return s;
}
/* the picture with k of its pixels to one, k any number */
function shrink(g, s, k) {
  const w = Math.floor(g.w / k), h = Math.floor(g.h / k), W = g.w + 1, d = new Float32Array(w * h);
  const at = (x, y) => { const i = Math.min(g.w - 1, x | 0), j = Math.min(g.h - 1, y | 0), u = x - i, v = y - j, p = j * W + i; return (1 - v) * ((1 - u) * s[p] + u * s[p + 1]) + v * ((1 - u) * s[p + W] + u * s[p + W + 1]); };
  let up = new Float64Array(w + 1), dn = new Float64Array(w + 1); for (let x = 0; x <= w; x++) up[x] = at(x * k, 0);
  for (let y = 0; y < h; y++) { for (let x = 0; x <= w; x++) dn[x] = at(x * k, (y + 1) * k); for (let x = 0; x < w; x++) d[y * w + x] = (dn[x + 1] - dn[x] - up[x + 1] + up[x]) / (k * k); [up, dn] = [dn, up]; }
  return { w, h, k, d: blur(d, w, h) };
}
/* the 128 answers round a point of one size, four numbers of 32 */
function ask(L, x, y, out, o) {
  const w = L.w, d = L.d, ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, e = u * v, m = iy * w + ix;
  for (let q = 0, i = 0; q < 4; q++) { let r = 0; for (let k = 0; k < 32; k++, i += 4) { const p = m + PAIRS[i + 1] * w + PAIRS[i], s = m + PAIRS[i + 3] * w + PAIRS[i + 2];
    if (a * (d[p] - d[s]) + b * (d[p + 1] - d[s + 1]) + c * (d[p + w] - d[s + w]) + e * (d[p + w + 1] - d[s + w + 1]) > 0) r |= 1 << k; } out[o + q] = r; }
}
const inside = (L, x, y) => x >= R + 1 && y >= R + 1 && x < L.w - R - 2 && y < L.h - R - 2;

/* corners: where the picture changes both ways, the strongest first, spread out */
function corners(L, most) {
  const { w, h, d } = L, xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = d[i + 1] - d[i - 1], b = d[i + w] - d[i - w]; xx[i] = a * a; yy[i] = b * b; xy[i] = a * b; }
  const A = blur(xx, w, h), B = blur(yy, w, h), C = blur(xy, w, h), r = new Float32Array(w * h), out = [];
  for (let i = 0; i < r.length; i++) { const t = (A[i] + B[i]) / 2, e = (A[i] - B[i]) / 2; r[i] = t - Math.sqrt(e * e + C[i] * C[i]); }
  for (let y = R + 2; y < h - R - 3; y++) for (let x = R + 2; x < w - R - 3; x++) {
    const i = y * w + x, v = r[i]; if (v < 6 || v <= r[i - 1] || v < r[i + 1] || v <= r[i - w] || v < r[i + w] || v <= r[i - w - 1] || v < r[i + w + 1] || v <= r[i - w + 1] || v < r[i + w - 1]) continue;
    const a = r[i - 1], b = r[i + 1], c = r[i - w], e = r[i + w]; out.push([v, x + (a - b) / (2 * (a - 2 * v + b)) || 0, y + (c - e) / (2 * (c - 2 * v + e)) || 0]);
  }
  out.sort((a, b) => b[0] - a[0]);
  const got = [], gap = Math.max(4, Math.sqrt((w * h) / most) * 0.45), cell = new Map(), key = (x, y) => (y | 0) * 4096 + (x | 0);
  for (const p of out) {
    const X = p[1] / gap, Y = p[2] / gap; let near = false;
    for (let j = -1; j < 2 && !near; j++) for (let i = -1; i < 2 && !near; i++) for (const q of cell.get(key(X + i, Y + j)) || []) if (Math.hypot(q[1] - p[1], q[2] - p[2]) < gap) { near = true; break; }
    if (near) continue;
    got.push(p); const k = key(X, Y); if (cell.has(k)) cell.get(k).push(p); else cell.set(k, [p]); if (got.length >= most) break;
  }
  return got;
}

export function look(g) {
  const s = sums(g), long = Math.max(g.w, g.h), at = [], pts = { n: 0, x: [], y: [], l: [], d: [], w: g.w / long, h: g.h / long };
  for (let l = 0; l < SIZES; l++) at.push(shrink(g, s, (long / BASE) * STEP ** l));
  const q = new Int32Array(4);
  at.forEach((L, l) => { for (const [v, x, y] of corners(L, SEEK / SIZES | 0)) { if (!inside(L, x, y)) continue; ask(L, x, y, q, 0); pts.x.push(((x + 0.5) * L.k) / long); pts.y.push(((y + 0.5) * L.k) / long); pts.l.push(l); pts.d.push(...q); pts.n++; } });
  return { at, long, pts, g, sum: s };
}

/* 21 bytes a mark: x and y in 1/65535 of the long side, the size, the answers */
export function pack(k) {
  const p = k.pts, by = Array.from({ length: SIZES }, () => []), pick = []; for (let i = 0; i < p.n; i++) by[p.l[i]].push(i);
  for (let r = 0; pick.length < KEEP && by.some((x) => x.length > r); r++) for (const x of by) if (x.length > r && pick.length < KEEP) pick.push(x[r]);
  const o = new Uint8Array(8 + pick.length * 21), v = new DataView(o.buffer); v.setUint8(0, 1); v.setUint16(2, Math.round(p.w * 65535)); v.setUint16(4, Math.round(p.h * 65535)); v.setUint16(6, pick.length);
  pick.forEach((i, j) => { const a = 8 + j * 21; v.setUint16(a, Math.round(p.x[i] * 65535)); v.setUint16(a + 2, Math.round(p.y[i] * 65535)); v.setUint8(a + 4, p.l[i]); for (let q = 0; q < 4; q++) v.setInt32(a + 5 + q * 4, p.d[i * 4 + q]); });
  return o;
}
export function unpack(o) {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength), n = v.getUint16(6), m = { n, w: v.getUint16(2) / 65535, h: v.getUint16(4) / 65535, x: new Float32Array(n), y: new Float32Array(n), l: new Uint8Array(n), d: new Int32Array(n * 4) };
  for (let j = 0; j < n; j++) { const a = 8 + j * 21; m.x[j] = v.getUint16(a) / 65535; m.y[j] = v.getUint16(a + 2) / 65535; m.l[j] = v.getUint8(a + 4); for (let q = 0; q < 4; q++) m.d[j * 4 + q] = v.getInt32(a + 5 + q * 4); }
  return m;
}

const pop = (v) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
const apart = (a, i, b, j) => pop(a[i] ^ b[j]) + pop(a[i + 1] ^ b[j + 1]) + pop(a[i + 2] ^ b[j + 2]) + pop(a[i + 3] ^ b[j + 3]);

/* how far from a plain move and scale the picture is bent, as another place or another tilt of the phone bends it: each mark is felt for a pixel
   to every side, and what the slips have in common (turn, stretch, lean) is worked out over all of them. In pixels of a picture 1024 long */
function bend(m, spot, long) {
  const o = new Int32Array(4), N = Array.from({ length: 8 }, () => new Float64Array(9)), P = [];
  for (let i = 0; i < m.n; i++) {
    const [L, x, y] = spot(i); if (!inside(L, x - 1, y - 1) || !inside(L, x + 1, y + 1)) continue;
    const d = (a, b) => { ask(L, x + a, y + b, o, 0); return apart(m.d, i * 4, o, 0); }, c = d(0, 0); if (c > T.found) continue;
    const slip = (a, b) => (a - b) / (2 * Math.max(4, Math.max(a, b) - c)), u = slip(d(-1, 0), d(1, 0)) * L.k * 1024 / long, v = slip(d(0, -1), d(0, 1)) * L.k * 1024 / long;
    const X = ((x + 0.5) * L.k) / long - 0.5, Y = ((y + 0.5) * L.k) / long - 0.5, w = 1 / L.k ** 2; P.push([X, Y, w]);
    for (const [r, t] of [[[1, X, Y, 0, 0, 0, X * X, X * Y], u], [[0, 0, 0, 1, X, Y, X * Y, Y * Y], v]]) for (let a = 0; a < 8; a++) { for (let b = 0; b < 8; b++) N[a][b] += w * r[a] * r[b]; N[a][8] += w * r[a] * t; }
  }
  for (let a = 0; a < 8; a++) N[a][a] += 1e-6 * (N[0][0] + 1);
  for (let a = 0; a < 8; a++) { let g = a; for (let b = a + 1; b < 8; b++) if (Math.abs(N[b][a]) > Math.abs(N[g][a])) g = b; [N[a], N[g]] = [N[g], N[a]]; for (let b = 0; b < 8; b++) if (b !== a) { const z = N[b][a] / N[a][a]; for (let c = a; c < 9; c++) N[b][c] -= z * N[a][c]; } }
  const p = N.map((r, i) => r[8] / r[i]); let e = 0, n = 0; for (const [X, Y, w] of P) { e += w * ((p[0] + p[1] * X + p[2] * Y + p[6] * X * X + p[7] * X * Y) ** 2 + (p[3] + p[4] * X + p[5] * Y + p[6] * X * Y + p[7] * Y * Y) ** 2); n += w; }
  return Math.sqrt(e / n);
}

/* the scale and the move that bring the first points nearest the second; each row: x, y, x', y', how much it counts */
function fit(S) {
  let n = 0, ax = 0, ay = 0, bx = 0, by = 0, uu = 0, uv = 0;
  for (const [a, b, c, d, w] of S) { n += w; ax += w * a; ay += w * b; bx += w * c; by += w * d; } ax /= n; ay /= n; bx /= n; by /= n;
  for (const [a, b, c, d, w] of S) { uu += w * ((a - ax) ** 2 + (b - ay) ** 2); uv += w * ((a - ax) * (c - bx) + (b - ay) * (d - by)); }
  const s = uv / uu; return [s, bx - s * ax, by - s * ay];
}

/* near: how unlike two marks may be to be tried as a pair; pairs: how many of those there must be. Of the marks asked again: up to `same` of the 128
   answers other is the same picture, up to `found` the same thing in the scene; least: how many the same; share: how many of all found; sure: how
   many of the found are the same; bend: see bend(). Tried 30 Dec 2026 on made-up photos of one backdrop by many people and on real ones */
export const T = { near: 22, pairs: 10, same: 3, found: 12, least: 40, share: 0.5, sure: 0.8, bend: 0.25 };
export function alike(m, k) {
  const q = k.pts, D = q.D || (q.D = Int32Array.from(q.d)), no = { hit: false, share: 0, sure: 0, n: 0, end: 0 };
  const M = [];
  for (let i = 0; i < m.n; i++) { let best = T.near + 1, at = -1; const a0 = m.d[i * 4]; for (let j = 0; j < q.n; j++) { if (pop(a0 ^ D[j * 4]) > 9) continue; const a = apart(m.d, i * 4, D, j * 4); if (a < best) { best = a; at = j; } } if (at >= 0) M.push([best, i, at]); }
  if (M.length < T.pairs) return no;
  M.sort((a, b) => a[0] - b[0]); if (M.length > 60) M.length = 60;
  /* one move and one scale that the most pairs agree on */
  let top = null, most = 0;
  for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) {
    const [, i, j] = M[a], [, e, f] = M[b], ux = m.x[e] - m.x[i], uy = m.y[e] - m.y[i], vx = q.x[f] - q.x[j], vy = q.y[f] - q.y[j], uu = ux * ux + uy * uy; if (uu < 0.02) continue;
    const s = (ux * vx + uy * vy) / uu; if (s < 0.25 || s > 4 || Math.abs(ux * vy - uy * vx) / uu > 0.03 * s) continue;
    const tx = q.x[j] - s * m.x[i], ty = q.y[j] - s * m.y[i], tol = 0.006 * Math.max(1, s); let n = 0;
    for (const [, x, y] of M) if (Math.abs(s * m.x[x] + tx - q.x[y]) < tol && Math.abs(s * m.y[x] + ty - q.y[y]) < tol) n++;
    if (n > most) { most = n; top = [s, tx, ty, tol]; }
  }
  if (most < T.pairs * 0.7) return { ...no, most };
  let [s, tx, ty, tol] = top;
  for (let r = 0; r < 4; r++) {                        // drawn tighter round those that agree
    const S = M.filter(([, x, y]) => Math.abs(s * m.x[x] + tx - q.x[y]) < tol && Math.abs(s * m.y[x] + ty - q.y[y]) < tol); if (S.length < 5) break;
    [s, tx, ty] = fit(S.map(([, x, y]) => [m.x[x], m.y[x], q.x[y], q.y[y], 1])); tol = Math.max(0.002 * Math.max(1, s), tol * 0.6);
  }
  /* a first look, at the sizes already made: most other photos of the same place end here */
  const o = new Int32Array(4), rough = []; let made = new Map(), madeAt = s;
  for (let i = 0; i < m.n; i++) {
    const want = (k.long / BASE) * STEP ** m.l[i] * s; let L = null, off = 0.16; for (const c of k.at) { const z = Math.abs(Math.log(c.k / want)); if (z < off) { off = z; L = c; } } if (!L) continue;
    const x = ((s * m.x[i] + tx) * k.long) / L.k - 0.5, y = ((s * m.y[i] + ty) * k.long) / L.k - 0.5; if (inside(L, x, y)) { ask(L, x, y, o, 0); rough.push(apart(m.d, i * 4, o, 0)); }
  }
  if (rough.length < T.least || rough.filter((v) => v <= 24).length < rough.length * 0.55) return { ...no, most, end: 1 };
  /* then the new picture is brought to just the old one's sizes and every mark that falls inside it is asked again at its place, a little to
     each side too, to set the move right to a part of a pixel: the small sizes first, as they cost little */
  const size = (l) => { if (!made.has(l)) made.set(l, shrink(k.g, k.sum, (k.long / BASE) * STEP ** l * s)); return made.get(l); };
  const spot = (i) => { const L = size(m.l[i]); return [L, ((s * m.x[i] + tx) * k.long) / L.k - 0.5, ((s * m.y[i] + ty) * k.long) / L.k - 0.5]; };
  const closer = (from, by) => {
    const S = [], e = new Float64Array(9);
    for (let i = 0; i < m.n; i++) {
      if (m.l[i] < from) continue; const [L, x, y] = spot(i); if (!inside(L, x - by, y - by) || !inside(L, x + by, y + by)) continue;
      let c = 4; for (let j = 0; j < 9; j++) { ask(L, x + (j % 3 - 1) * by, y + ((j / 3 | 0) - 1) * by, o, 0); e[j] = apart(m.d, i * 4, o, 0); if (e[j] < e[c]) c = j; } if (e[c] > 14) continue;
      const h = c % 3, v = c / 3 | 0, dx = h === 1 ? (e[c - 1] - e[c + 1]) / (2 * Math.max(1, e[c - 1] + e[c + 1] - 2 * e[c])) : 0, dy = v === 1 ? (e[c - 3] - e[c + 3]) / (2 * Math.max(1, e[c - 3] + e[c + 3] - 2 * e[c])) : 0;
      S.push([m.x[i], m.y[i], ((x + (h - 1 + dx) * by + 0.5) * L.k) / k.long, ((y + (v - 1 + dy) * by + 0.5) * L.k) / k.long, 1 / L.k ** 2]);
    }
    if (S.length < 8) return; [s, tx, ty] = fit(S); if (Math.abs(s / madeAt - 1) > 0.002) { made = new Map(); madeAt = s; }
  };
  const tell = (from) => { const far = []; for (let i = 0; i < m.n; i++) { if (m.l[i] < from) continue; const [L, x, y] = spot(i); if (inside(L, x, y)) { ask(L, x, y, o, 0); far.push(apart(m.d, i * 4, o, 0)); } }
    const same = far.filter((v) => v <= T.same).length, found = far.filter((v) => v <= T.found).length; return { n: far.length, same, found, share: far.length ? found / far.length : 0, sure: found ? same / found : 0 }; };
  closer(3, 1); let t = tell(3); if (t.n < 8 || t.sure < 0.35) return { ...no, ...t, end: 2 };
  closer(3, 0.6); t = tell(3); if (t.sure < T.sure - 0.15) return { ...no, ...t, end: 2 };
  closer(0, 0.8); closer(0, 0.5); const f = tell(0); if (f.same < T.least || f.share < T.share || f.sure < T.sure) return { ...no, ...f, hit: false, end: 3 };
  const b = bend(m, spot, k.long);   // felt less surely with fewer marks
  return { ...f, hit: b <= Math.min(0.45, T.bend * (150 / f.n) ** 1.3), s, bend: b, end: 3 };
}
