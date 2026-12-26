/* The seat and zone plans in 3D (seatPlan on an event, its hall in SEAT_LAYOUTS): the same data as the drawn plan, built as real
   solids with light and shadow. index.html loads this when a sheet with a plan comes near the screen (hallSync) and lays it over the
   drawn plan, which stays as the 2D view and as what a phone without WebGL sees. Turning, tilting and zooming come from the plan's own
   state (draw), so the page's gestures and buttons work on both. A block says what it is with `k` (led, stage, stack, truss …); one
   with none is a plain box. `dress` is what is drawn here only. Nothing is drawn while nothing moves. */
import * as THREE from './three.module.min.js';
import { loadModel } from './model.js?v=1';

const V3 = THREE.Vector3, RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const FOV = 26, UP = 40;   // heights in a layout are 40 units to the metre, whatever its plan's own scale (mpu)

/* ---- geometry helpers ---- */
const shapeOf = pts => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, -z)); s.closePath(); return s; };
const area = p => p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
// the same outline, d further in
function inset(p, d){ const k = area(p) > 0 ? 1 : -1, n = p.length;
  return p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    const n1 = [-u[1] / lu * k, u[0] / lu * k], n2 = [-v[1] / lv * k, v[0] / lv * k], m = [n1[0] + n2[0], n1[1] + n2[1]], q = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] + m[0] / q * d, b[1] + m[1] / q * d]; }); }
// the same outline with its corners rounded
function round(p, r){ const n = p.length, o = []; p.forEach((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, la * .45, lc * .45), A = [b[0] + (a[0] - b[0]) / la * q, b[1] + (a[1] - b[1]) / la * q], C = [b[0] + (c[0] - b[0]) / lc * q, b[1] + (c[1] - b[1]) / lc * q];
  for(let j = 0; j <= 5; j++){ const t = j / 5, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * b[0] + t * t * C[0], u * u * A[1] + 2 * u * t * b[1] + t * t * C[1]]); } }); return o; }
// the part of an outline between two lines across the hall
function band(p, z0, z1){ const cut = (q, z, keep) => { const o = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], ia = keep(a[1]), ib = keep(b[1]); if(ia) o.push(a);
    if(ia !== ib){ const t = (z - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, z]); } }); return o; };
  return cut(cut(p, z0, v => v >= z0 - 1e-6), z1, v => v <= z1 + 1e-6); }
const slab = (pts, h, bevel = 0) => { const g = new THREE.ExtrudeGeometry(shapeOf(bevel ? inset(pts, bevel) : pts), { depth:Math.max(.001, h - bevel * 2), bevelEnabled:bevel > 0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:2, curveSegments:4 });
  g.rotateX(-Math.PI / 2); if(bevel){ g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); } return g; };
const flat = pts => { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateX(-Math.PI / 2); g.computeBoundingBox();
  const b = g.boundingBox, p = g.attributes.position, u = g.attributes.uv; for(let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), 1 - (p.getZ(i) - b.min.z) / (b.max.z - b.min.z)); return g; };
const flatM = pts => { const g = flat(pts), p = g.attributes.position, u = g.attributes.uv; for(let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), -p.getZ(i)); return g; };   // the same, its picture laid out in metres
function merge(list){ const gs = list.map(g => g.index ? g.toNonIndexed() : g), out = new THREE.BufferGeometry();
  for(const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]){ const a = new Float32Array(gs.reduce((t, g) => t + g.attributes.position.count * n, 0)); let o = 0; gs.forEach(g => { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(a, n)); }
  return out; }
const bx = (w, h, d, x = 0, y = 0, z = 0, rx = 0, seg = 1) => { const g = new THREE.BoxGeometry(w, h, d, seg); if(rx) g.rotateX(rx); g.translate(x, y, z); return g; };
// a box with its edges rounded off, by pushing the corners of a finer one onto a radius
function soft(w, h, d, r, x = 0, y = 0, z = 0, rx = 0, bend = 0){ const n = 4, g = new THREE.BoxGeometry(w, h, d, bend ? 8 : n, n, n), p = g.attributes.position, q = g.attributes.normal, a = new V3(), c = new V3();
  const snap = (v, s) => { const m = s / 2; return Math.abs(v) >= m - 1e-6 ? v : Math.abs(v) > m * .4 && !bend ? Math.sign(v) * (m - r * .35) : v; };
  for(let i = 0; i < p.count; i++){ a.set(bend ? p.getX(i) : snap(p.getX(i), w), snap(p.getY(i), h), snap(p.getZ(i), d)); c.set(clamp(a.x, -w / 2 + r, w / 2 - r), clamp(a.y, -h / 2 + r, h / 2 - r), clamp(a.z, -d / 2 + r, d / 2 - r)); a.sub(c); if(a.lengthSq() < 1e-9) a.set(q.getX(i), q.getY(i), q.getZ(i)); a.normalize();
    p.setXYZ(i, c.x + a.x * r, c.y + a.y * r, c.z + a.z * r - (bend ? bend * Math.pow((c.x + a.x * r) / (w / 2), 2) : 0)); q.setXYZ(i, a.x, a.y, a.z); }
  if(rx) g.rotateX(rx); g.translate(x, y, z); return g; }
// a cushion: a rounded outline (corners R) with its edges rolled over (r), bent round the sitter
function pad(w, h, d, R, r, x = 0, y = 0, z = 0, rx = 0, bend = 0){ const g = new THREE.BoxGeometry(2, 2, 2, bend ? 10 : 8, 8, 4), p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, m = [w / 2, h / 2, d / 2];
  const at = (t, s, R) => { const a = Math.abs(t), v = a > .99 ? s : a > .7 ? s - R * .3 : a > .45 ? s - R : (s - R) * a * 2; return Math.sign(t) * v; }, c0 = [0, 0];
  for(let i = 0; i < p.count; i++){ const a = [at(p.getX(i), m[0], R), at(p.getY(i), m[1], R), at(p.getZ(i), m[2], r)], e = [clamp(a[0], r - m[0], m[0] - r), clamp(a[1], r - m[1], m[1] - r)]; let l = 0; for(const j of [0, 1]){ c0[j] = clamp(e[j], R - m[j], m[j] - R); e[j] -= c0[j]; l += e[j] * e[j]; } l = Math.sqrt(l); const f = l > R - r ? (R - r) / l : 1, k = [c0[0] + e[0] * f, c0[1] + e[1] * f, clamp(a[2], r - m[2], m[2] - r)];
    let n = [a[0] - k[0], a[1] - k[1], a[2] - k[2]], o = Math.hypot(...n); if(o < 1e-6){ n = [q.getX(i), q.getY(i), q.getZ(i)]; o = 1; } n = n.map(v => v / o); const X = k[0] + n[0] * r, b = bend * (X / m[0]) ** 2, s = 2 * bend * X / m[0] / m[0], nx = n[0] + n[2] * s, L = Math.hypot(nx, n[1], n[2]); p.setXYZ(i, X, k[1] + n[1] * r, k[2] + n[2] * r - b); q.setXYZ(i, nx / L, n[1] / L, n[2] / L); u.setXY(i, X, k[1]); }
  if(rx) g.rotateX(rx); g.translate(x, y, z); return g; }
// light that does not get down between things, kept on the solid itself
const shade = (g, f) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); for(let i = 0; i < p.count; i++) c.fill(clamp(f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), n.getZ(i)), 0, 1), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const rod = (a, b, r, s = 6) => { const d = new V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), s, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };

/* chairs face the stage (-z); each comes plain, for a whole hall, and fine, for the ones round a pair of eyes */
const low = (x, y, z, ny) => .34 + .66 * clamp(y / .62, 0, 1) ** .8 * (ny < -.4 ? .6 : 1);
const nook = (x, y, z, ny, nz) => low(x, y, z, ny) * (y < .62 && y > .44 && z > .06 ? .62 : 1) * (nz < -.5 && y > .45 ? clamp((y - .32) / .42, .5, 1) : 1);
const CHAIR = {
  // the folding chair of a floor: a shell seat and back on steel legs
  event:{ w:.45,
    lo:() => [shade(merge([bx(.44, .05, .42, 0, .45, 0), bx(.42, .4, .035, 0, .7, .22, .14)]), nook), shade(merge([-.19, .19].flatMap(x => [bx(.025, .44, .025, x, .22, -.17), bx(.025, .88, .025, x, .44, .2)])), low)],
    hi:() => { const seat = pad(.44, .43, .034, .07, .014, 0, 0, 0, 0, -.012); seat.rotateX(-Math.PI / 2 + .05); seat.translate(0, .455, 0); return [shade(merge([seat, pad(.43, .3, .026, .075, .011, 0, .74, .225, .17, .035)]), nook),
      shade(merge([-.205, .205].flatMap(x => [rod(new V3(x, .012, -.23), new V3(x * .985, .62, .185), .0115, 10), rod(new V3(x * .985, .62, .185), new V3(x * .97, .88, .262), .0115, 10), rod(new V3(x * .93, .012, .27), new V3(x * .93, .45, -.1), .0115, 10), ...[[x, -.23], [x * .93, .27]].map(a => { const g = new THREE.CylinderGeometry(.016, .018, .026, 10); g.translate(a[0], .013, a[1]); return g; })]).concat([rod(new V3(-.2, .1, -.165), new V3(.2, .1, -.165), .009, 8), rod(new V3(-.19, .12, .175), new V3(.19, .12, .175), .009, 8), rod(new V3(-.2, .43, .07), new V3(.2, .43, .07), .009, 8)])), low)]; } },
  // a hall's: a thick seat, a tall padded back in a shell, arms
  hall:{ w:.54,
    lo:() => [shade(merge([bx(.46, .13, .45, 0, .42, 0), bx(.46, .56, .1, 0, .73, .25, .18)]), nook), shade(merge([-.255, .255].map(x => bx(.05, .6, .4, x, .3, .04))), low)],
    hi:() => { const seat = pad(.455, .46, .13, .07, .045, 0, 0, 0, 0, -.012); seat.rotateX(-Math.PI / 2 + .07); seat.translate(0, .415, -.01); return [shade(merge([seat, pad(.47, .56, .085, .09, .036, 0, .75, .245, .18, .03)]), nook),
      shade(merge([-.262, .262].flatMap(x => [pad(.058, .34, .034, .026, .013, 0, 0, 0)].map(g => { g.rotateX(-Math.PI / 2); g.translate(x, .635, .04); return g; }).concat([pad(.04, .56, .2, .018, .012, x, .32, .1), pad(.05, .04, .42, .018, .012, x, .022, .1)])).concat([pad(.485, .56, .022, .095, .009, 0, .7, .312, .18, .03), pad(.4, .05, .34, .02, .015, 0, .335, .02)])), (x, y, z, ny) => low(x, y, z, ny) * .95)]; } },
};
/* the people (scripts/make-people.py): seven plain figures, light ones for the view from above and finer ones for near a pair of eyes */
const FOLK = {}, folk = near => FOLK[near] || (FOLK[near] = fetch(new URL(near ? './people-near-2.bin' : './people-2.bin', import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => { const d = new DataView(b), out = []; let o = 4;
  for(let i = d.getUint32(0, true); i > 0; i--){ const nv = d.getUint32(o, true), nt = d.getUint32(o + 4, true); o += 8; const v = new Int16Array(b, o, nv * 3), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 2); o += nv * 6 + nv * 6 % 4; const n = new Int8Array(b, o, nv * 4), a = new Uint8Array(b, o, nv * 4); o += nv * 4; const t = new Uint16Array(b, o, nt * 3); o += nt * 6 + nt * 6 % 4;
    for(let j = 0; j < nv; j++){ for(let k = 0; k < 3; k++){ P[j * 3 + k] = v[j * 3 + k] / 12000; N[j * 3 + k] = n[j * 4 + k] / 127; } A[j * 2] = a[j * 4 + 3] & 7; A[j * 2 + 1] = (a[j * 4 + 3] >> 3) / 15; } out.push({ P, N, A, t }); }
  return out; }).catch(() => { delete FOLK[near]; return null; }));
const TOPS = ['#f4f1ec', '#f1c9d3', '#22222a', '#e9e4da', '#8fb3d4', '#f7f5f2', '#3a4358', '#d86c8c', '#b9b7b2', '#5e6a4e', '#cfd9e6', '#2b2b30', '#e5d6b8', '#7a5a86'], BOTS = ['#31405c', '#23252c', '#4d6283', '#b9ab93', '#1f2026', '#6d7583', '#3b3a40', '#e2dccf'], SKINS = ['#e8b998', '#dca680', '#c98f69', '#efc7a9', '#b87d58'], HAIRS = ['#17120f', '#1f1714', '#2c1d15', '#4a2f20', '#120f0f'];

/* what stands on and round a stage, modelled in Blender (scripts/blender/stage-kit.py): one file for every hall. When it does not come,
   the plainer shapes built below stand in */
let KIT = null; const kit = () => KIT || (KIT = loadModel('./stage-kit-1.bin').then(m => { for(const k in m) if(/-hi$/.test(k)) m[k].forEach(({ g }) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for(let i = 0; i < p.count; i++){ u[i * 2] = p.getX(i); u[i * 2 + 1] = p.getY(i) - p.getZ(i); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }); return m; }).catch(e => { console.warn(e); KIT = null; return null; }));

// the building round a pair of eyes (scripts/blender/rooms.py), fetched when a zone is first picked
let ROOMS = null; const rooms = () => ROOMS || (ROOMS = loadModel('./rooms-1.bin').catch(e => { console.warn(e); ROOMS = null; return null; }));

/* The two settings: a hall in the dark for a concert or a cinema, and a bright one for อยากจะไปกับเธอ (o.sky), whose screens run its
   posters' own sky, meadow and dandelions (bg/kimi3d/, cut from the posters by the owner's word, 23 Dec 2026) */
const LOOK = {
  night:{ sky:[[0, '#262335'], [.45, '#17151f'], [1, '#0d0c12']], ground:'#15131b', base:'#2c2934', floor:'#26232d', tile:'rgba(255,255,255,.035)', hemi:['#eef0ff', '#4c4656', 1.25, 1.45], sun:['#fff1e2', 2.6, 1.15], env:['#121019', .7], stone:'#2f2b35', plain:'#3a3540', skirt:['#17141b', '#332e3a'], deck:'#211d28', ink:'#ffffff', edge:'#ff86b6', pool:.55, glow:.34, expo:1.05, tint:.08 },
  day:{ sky:[[0, '#a9d2ee'], [.42, '#d3e7f3'], [1, '#e6eff2']], ground:'#d3dfe6', base:'#ffffff', floor:'#efede7', tile:'rgba(120,110,80,.10)', hemi:['#ffffff', '#cfc9bd', .8, .62], sun:['#fff1da', 2.35, 1.25], env:['#cfd8de', .42], stone:'#d9d4ca', plain:'#cfc9be', skirt:['#3f3b2d', '#665f49'], deck:'#e3ded1', ink:'#4a4532', edge:'#ffffff', pool:0, glow:.2, expo:1, tint:0 },
};

const SPANOF = L => { const M = L.mpu || UP, a = L.floor.map(p => p[0] / M), b = L.floor.map(p => p[1] / M); return Math.max(Math.max(...a) - Math.min(...a), Math.max(...b) - Math.min(...b)); };

export function createHall(canvas, o){
  const DAY = !!o.sky, T0 = LOOK[DAY ? 'day' : 'night'];
  const { L, zones } = o, M = L.mpu || UP, X = x => (x - L.cx) / M, Z = y => (y - L.cy) / M, PT = p => p.map(([x, y]) => [X(x), Z(y)]);
  const zoneOf = {}; zones.forEach(z => z.sections.forEach(n => { zoneOf[n] = z; }));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'low-power' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = T0.expo;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 400), hall = new THREE.Group(); scene.add(hall);
  const FAMILY = o.font || 'system-ui, sans-serif';
  let alive = true;

  const mc = new Map(), memo = (k, f) => mc.has(k) ? mc.get(k) : (mc.set(k, f()), mc.get(k));
  const mat = (c, q = {}) => memo('m' + c + JSON.stringify(q), () => new THREE.MeshStandardMaterial({ color:c, roughness:.8, metalness:0, ...q }));
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const add = (g, m, p = hall, sh = 3, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = !!(sh & 1); q.receiveShadow = !!(sh & 2); p.add(q); return q; };
  const seed = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
  const light = (c, map, op, q = {}) => new THREE.MeshBasicMaterial({ color:c, map, transparent:true, opacity:op, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false, ...q });
  const blob = memo('blob', () => cv(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));

  /* ---- surfaces: what a floor knows of the light round it (bake), what it mirrors (mirror), and how the zones' colours calm down to
     real ones for a pair of eyes in the hall (uReal) ---- */
  const U = { tLM:{ value:null }, uBox:{ value:new THREE.Vector4(0, 0, 1, 1) }, uLM:{ value:0 }, uReal:{ value:0 } }, MIR = { floor:null, deck:null }, floors = [];
  const grain = (w, f, rep) => { const t = cv(w, w, (g, n) => { const im = g.createImageData(n, n), rnd = seed(97 + n); for(let i = 0; i < n * n; i++){ const v = f(i % n, i / n | 0, rnd); im.data.set([v, v, v, 255], i * 4); } g.putImageData(im, 0, 0); }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
  const weave = () => memo('weave', () => grain(128, (x, y, q) => 110 + 60 * Math.sin(x * Math.PI / 4) * Math.sin(y * Math.PI / 4) + q() * 70, 14)), pile = () => memo('pile', () => grain(256, (x, y, q) => 90 + q() * 130, 1.1));
  // stone: big polished squares, no two quite the same, with fine joints
  const STEP = SPANOF(L) > 30 ? 1.6 : .8, stone = () => memo('stone', () => { const t = cv(1024, 1024, (g, w) => { const q = seed(31), n = 4, s = w / n; for(let i = 0; i < n * n; i++){ const x = i % n * s, y = (i / n | 0) * s, v = 250 - q() * 17 | 0; g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.fillStyle = `rgb(${v},${v},${v - 1})`; g.fillRect(x, y, s, s);
      for(let j = 0; j < 46; j++){ const a = x + q() * s, b = y + q() * s, R = (6 + q() * 46), c = g.createRadialGradient(a, b, 0, a, b, R), d = q() < .5 ? '120,116,108' : '255,255,255'; c.addColorStop(0, `rgba(${d},${.02 + q() * .035})`); c.addColorStop(1, `rgba(${d},0)`); g.fillStyle = c; g.fillRect(a - R, b - R, R * 2, R * 2); }
      g.strokeStyle = 'rgba(110,98,84,.2)'; g.lineWidth = 1.3; for(let j = 0; j < 2; j++){ g.beginPath(); let a = x + q() * s, b = y, e = (q() - .5) * 60; g.moveTo(a, b); for(let m = 0; m < 7; m++){ a += e * .5 + (q() - .5) * 46; b += s / 7; g.lineTo(a, b); } g.stroke(); } g.restore(); }
      g.strokeStyle = 'rgba(84,78,70,.62)'; g.lineWidth = 3; for(let i = 0; i <= n; i++){ g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, w); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / STEP / 4, 1 / STEP / 4); t.anisotropy = 8; return t; });
  // m: a floor (lit by the bake), with the mirror it lies in and the share of its zone's colour that is left for the eyes
  function ground(m, { mir = '', gloss = 0, plain = null, keep = .3, lm = true } = {}){ m.customProgramCacheKey = () => 'gr' + mir + !!plain + lm; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uGloss:{ value:gloss }, uKeep:{ value:keep }, uPlain:{ value:new THREE.Color(plain || '#888') } }); if(mir) Object.assign(s.uniforms, { tMir:MIR[mir].t, uMir:MIR[mir].m });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.); \n#ifdef USE_INSTANCING\n q = instanceMatrix * q; \n#endif\n vW = (modelMatrix * q).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D tLM; uniform vec4 uBox; uniform float uLM, uReal, uKeep; uniform vec3 uPlain; ${mir ? 'uniform sampler2D tMir; uniform mat4 uMir; uniform float uGloss;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${plain ? `{ vec3 tx = vec3(1.); \n#ifdef USE_MAP\n tx = sampledDiffuseColor.rgb; \n#endif\n float dm = clamp(max(diffuse.r, max(diffuse.g, diffuse.b)), .05, 1.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uPlain, diffuse, uKeep) * tx, uReal); }` : ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        ${lm ? `{ vec2 uvL = (vW.xz - uBox.xy) / uBox.zw; vec2 b = texture2D(tLM, uvL).rg * uLM; if(abs(uvL.x - .5) > .5 || abs(uvL.y - .5) > .5) b = vec2(0.); reflectedLight.directDiffuse *= 1. - b.g; reflectedLight.directSpecular *= 1. - b.g; reflectedLight.indirectDiffuse *= 1. - b.r * .92; reflectedLight.indirectSpecular *= 1. - b.r * .7; }` : ''}`)
      .replace('#include <opaque_fragment>', `${mir ? `{ vec4 mp = uMir * vec4(vW, 1.); vec2 q = mp.xy / mp.w; vec3 r = texture2D(tMir, q, 2.2).rgb * .5 + texture2D(tMir, q + vec2(.004, .002), 3.2).rgb * .25 + texture2D(tMir, q - vec2(.003, .004), 3.2).rgb * .25; float f = uGloss * ${plain ? 'mix(.4, 1., uReal)' : '1.'} * (.34 + .66 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.)); outgoingLight = mix(outgoingLight, r, clamp(f, 0., .85)); }` : ''}
        #include <opaque_fragment>`); }; return m; }
  // cloth: its own weave, and the calmer colour close to
  const cloth = m => { m.customProgramCacheKey = () => 'cl'; m.onBeforeCompile = s => { s.uniforms.uReal = U.uReal; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uReal;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3, .59, .11)); diffuseColor.rgb = mix(c, mix(vec3(l), c, .56) * .46 + .012, uReal); }`); }; return m; };

  /* ---- a room for the shiny things to mirror ---- */
  { const env = new THREE.Scene(), wall = (c, k, w, h, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(k), side:THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.background = new THREE.Color(T0.env[0]); wall('#fff4ea', 5, 5, 2, -4, 9, 2, 0, Math.PI / 2); wall('#ffd9ea', 4, 8, 2, 3, 9, -3, 0, Math.PI / 2); if(DAY){ wall('#8f8a80', 1, 30, 30, 0, -6, 0, 0, Math.PI / 2); wall('#ffffff', 3.4, 1.4, 9, -7, 5, 0, Math.PI / 2); wall('#ffffff', 2.6, 14, 1.2, 0, 7, 9); wall('#dfe9f2', 2.2, 16, 5, 0, 3, -11); } else { wall('#F06C9B', 2.4, 9, 4, 0, 3, -10); wall('#7fd6d0', 1.6, 6, 5, 10, 3, 0, Math.PI / 2); wall('#b7a6ff', 1.4, 6, 5, -10, 3, 0, Math.PI / 2); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .05).texture; scene.environmentIntensity = T0.env[1]; pm.dispose(); env.traverse(q => { if(q.geometry){ q.geometry.dispose(); q.material.dispose(); } }); }
  scene.background = cv(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); T0.sky.forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); });

  /* ---- floor ---- */
  const F = PT(L.floor), xs = F.map(p => p[0]), zs = F.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), SPAN = Math.max(x1 - x0, z1 - z0);
  const k = SPAN / 14;   // light and marks grow with the hall
  const base3 = .16 * Math.max(1, k * .8);   // the hall stands on a plate, as a model does
  { const g = new THREE.CircleGeometry(SPAN * 1.7, 64); g.rotateX(-Math.PI / 2);
    add(g, new THREE.MeshStandardMaterial({ color:T0.ground, roughness:.9, transparent:true, alphaMap:memo('fade', () => cv(256, 256, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, w * .16, w / 2, w / 2, w / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); c.fillStyle = r; c.fillRect(0, 0, w, w); })) }), hall, 2, 0, -base3 - .04 * k, 0);
    const F2 = round(F, .5 * Math.max(1, k * .8)), bev = Math.min(.05 * k, base3 / 3); add(slab(F2, base3, bev), new THREE.MeshStandardMaterial({ color:T0.base, roughness:.7 }), hall, 3, 0, -base3 - .006 * k, 0);
    MIR.floor = DAY ? mirrorOf(.052) : null; const F3 = inset(F2, bev), fl = DAY ? new THREE.MeshStandardMaterial({ color:T0.stone, map:stone(), roughness:.32 }) : new THREE.MeshStandardMaterial({ color:T0.stone, roughness:.72, bumpMap:pile(), bumpScale:.6 });
    floors.push(add(flatM(F3), ground(fl, DAY ? { mir:'floor', gloss:.42 } : {}), hall, 0, 0, 0, 0)); }

  /* ---- light: a soft key from above the crowd's left, the stage's own wash ---- */
  const sky = new THREE.HemisphereLight(...T0.hemi.slice(0, 3)); scene.add(sky);
  const wash = new THREE.PointLight(L.blocks.some(b => b.k === 'cinema') ? '#9a86d8' : DAY ? '#dcecff' : '#cf86b4', 0, 0, 1.6); scene.add(wash);   // what the screens throw into the hall
  const sun = new THREE.DirectionalLight(...T0.sun.slice(0, 2)); sun.position.set(-SPAN * .42, SPAN * .95, SPAN * .3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005 * Math.max(1, k * .7); sun.shadow.normalBias = .03 * Math.max(1, k); sun.shadow.radius = 3;
  const R = SPAN * .74; Object.assign(sun.shadow.camera, { left:-R, right:R, top:R, bottom:-R, near:.5, far:SPAN * 2.6 }); scene.add(sun);

  /* ---- what is on the screens ---- */
  const lit = [];   // made again when the event's own lettering has arrived
  const SKY = {};
  // the song's own: its posters' sky over the meadow, the lettering in their ink, a dandelion clock leaning in from each side
  function meadow(g, w, h, logo, side){ g.fillStyle = '#cfe5f4'; g.fillRect(0, 0, w, h); const i = SKY.bg; if(!i) return; const s = Math.max(w / i.width, h / i.height), sw = w / s, sh = h / s; g.drawImage(i, (i.width - sw) * (side == null ? .5 : side), i.height - sh, sw, sh, 0, 0, w, h);
    if(!logo) return; const c = SKY.clocks; if(c){ const q = h * .5 / 280; g.drawImage(c, 0, 0, 312, 280, -w * .012, h * .4, 312 * q, 280 * q); g.drawImage(c, 320, 0, 250, 280, w - 250 * q + w * .012, h * .5, 250 * q, 280 * q); }
    const s2 = Math.min(w * .6 / logo.width, h * .6 / logo.height), lw = logo.width * s2, lh = logo.height * s2, t = document.createElement('canvas'); t.width = lw; t.height = lh; const tg = t.getContext('2d'); tg.drawImage(logo, 0, 0, lw, lh); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#4a4532'; tg.fillRect(0, 0, lw, lh);
    for(const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) g.drawImage(t, (w - lw) / 2 + a * w * .0014, h * .43 - lh / 2 + b * w * .0014); }
  function art(c, w, h, logo, print){ if(DAY) return meadow(c, w, h, logo, h > w ? print : null);
    const g = c, q = g.createLinearGradient(0, 0, w, h); (o.logo && !o.logoWhite ? [[0, '#120f2e'], [.5, '#2b1a55'], [1, '#5a1f5c']] : [[0, '#3b1d5e'], [.45, '#a3316f'], [.75, '#e4457e'], [1, '#f39a7b']]).forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    const dim = o.logo && !o.logoWhite ? .38 : 1, glow = (x, y, r, col) => { g.globalAlpha = dim; const a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, col); a.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = a; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; };
    glow(w * .16, h * .85, h * 1.1, 'rgba(70,140,220,.75)'); glow(w * .86, h * .1, h * 1.0, 'rgba(255,196,120,.6)'); glow(w * .52, h * .45, h * .8, 'rgba(255,150,205,.45)');
    g.globalCompositeOperation = 'lighter'; for(let i = 0; i < 7; i++){ g.save(); g.translate(w * (.1 + i * .135), h * 1.05); g.rotate((i - 3) * .13); const a = g.createLinearGradient(0, 0, 0, -h * 1.2); a.addColorStop(0, 'rgba(255,255,255,.2)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.beginPath(); g.moveTo(-w * .006, 0); g.lineTo(w * .006, 0); g.lineTo(w * .05, -h * 1.2); g.lineTo(-w * .05, -h * 1.2); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over';
    if(logo){ const s = Math.min(w * .74 / logo.width, h * .72 / logo.height), lw = logo.width * s, lh = logo.height * s; const t = document.createElement('canvas'); t.width = lw; t.height = lh; const tg = t.getContext('2d'); tg.drawImage(logo, 0, 0, lw, lh);
      if(o.logoWhite){ tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#fff'; tg.fillRect(0, 0, lw, lh); }
      g.shadowColor = 'rgba(70,10,50,.55)'; g.shadowBlur = h * .05; g.drawImage(t, (w - lw) / 2, (h - lh) / 2); g.shadowBlur = 0; }
    if(!print && w > 200){ g.fillStyle = 'rgba(0,0,0,.13)'; for(let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1); for(let x = 0; x < w; x += 5) g.fillRect(x, 0, 1, h); }
  }
  const screenTex = (w, h, kind, logo) => { const W = 900, H = Math.max(64, Math.round(900 * h / w)); return cv(W, H, (g, a, b) => {
    if(kind === 'cinema'){ const q = g.createLinearGradient(0, 0, 0, b); q.addColorStop(0, '#120f1d'); q.addColorStop(1, '#2b1f3e'); g.fillStyle = q; g.fillRect(0, 0, a, b); if(logo){ const s = Math.min(a * .5 / logo.width, b * .8 / logo.height); g.drawImage(logo, (a - logo.width * s) / 2, (b - logo.height * s) / 2, logo.width * s, logo.height * s); } }
    else art(g, a, b, logo, DAY ? (nth++ % 2 ? .93 : .06) : kind === 'print'); }); };
  let nth = 0;
  // from where to where a screen shows: by day nothing of the meadow is lost behind the stage, and the main one stands a little taller
  function span(b){ let y = (b.z0 || 0) / UP, h = b.h / UP; if(DAY && b.k !== 'cinema' && y < stageH){ h -= stageH - y; y = stageH; const p = PT(b.pts); if(p[1][0] - p[0][0] > h * 1.4) h *= 1.3; } return [y, h]; }
  function screen(b, kind){   // a face towards the hall in a dark frame
    const p = PT(b.pts), w = p[1][0] - p[0][0], d = p[2][1] - p[1][1], [y, h] = span(b), cx = (p[0][0] + p[1][0]) / 2, zf = p[2][1], s = h > 2 ? h : 2;
    const wide = w > h * 1.4 || kind === 'cinema';
    add(new THREE.BoxGeometry(w, h, Math.max(.1, d)), mat(DAY ? '#f7f7f4' : '#17131a', { roughness:.5, metalness:DAY ? 0 : .3 }), hall, 3, cx, y + h / 2, zf - Math.max(.1, d) / 2);
    const m = kind === 'print' ? new THREE.MeshStandardMaterial({ map:screenTex(w, h, kind, null), roughness:.75, emissive:'#ffffff', emissiveIntensity:.16 }) : new THREE.MeshBasicMaterial({ map:screenTex(w, h, kind, null), toneMapped:false }); if(kind === 'print') m.emissiveMap = m.map;
    add(new THREE.PlaneGeometry(w - .08, h - .08), m, hall, 0, cx, y + h / 2, zf + .012 * Math.max(1, k)); if(DAY || (wide && !b.plain)) lit.push(l => { nth = cx > 0 ? 1 : 0; fill(wide && !b.plain ? l : null); }); if(DAY && wide && !b.plain) wind(cx, y, zf, w, h); const fill = (logo => { m.map.dispose(); m.map = screenTex(w, h, kind, logo); if(m.emissiveMap) m.emissiveMap = m.map; m.needsUpdate = true; });
    if(kind !== 'print'){ const c = kind === 'cinema' ? '#8f7bd0' : DAY ? '#9fd0ff' : '#e2629a';
      if(!DAY) add(new THREE.PlaneGeometry(w * 1.35, h * 1.8), light(c, blob, .32), hall, 0, cx, y + h / 2, zf - .2 - d);
      const f = new THREE.PlaneGeometry(w * 1.25, s * 1.9); f.rotateX(-Math.PI / 2); const q = add(f, light(c, blob, w > h ? T0.glow : T0.glow / 2), hall, 0, cx, (kind === 'cinema' ? 0 : stageH) + .02, zf + s * .55); q.renderOrder = 2; }
  }

  // dandelion seeds crossing the screen on the wind: a few small panes just before it, moved a little at a time
  const seeds = [];
  function wind(cx, y, zf, w, h){ const rnd = seed(4711); for(let i = 0; i < 13; i++){ const s = h * (.15 + rnd() * .2), kind = i % 4 ? 0 : 1, g = new THREE.PlaneGeometry(s, s), u = g.attributes.uv; for(let j = 0; j < 4; j++) u.setX(j, u.getX(j) * .5 + kind * .5);
      const m = new THREE.MeshBasicMaterial({ color:i % 4 === 1 ? '#8f8a6c' : '#ffffff', transparent:true, opacity:0, depthWrite:false, toneMapped:false }), q = add(g, m, hall, 0, cx, y, zf + .03 * Math.max(1, k)); q.renderOrder = 1; q.visible = false; seeds.push({ q, m, cx, w:w - s, y:y + h * (.34 + rnd() * .46), h, s, at:rnd(), v:1 / (11 + rnd() * 11), r:rnd() * 6, a:i % 4 === 1 ? .55 : 1 }); } }
  function blow(t){ for(const e of seeds){ const u = STILL ? e.at : (e.at + t * e.v) % 1; e.q.position.x = e.cx + (u - .5) * e.w; e.q.position.y = clamp(e.y + Math.sin(u * 7 + e.r) * e.h * .07 + (u - .5) * e.h * .16, e.y - e.h * .5, e.y + e.h * .22); e.q.rotation.z = Math.sin(u * 5 + e.r) * .5; e.m.opacity = e.a * Math.min(1, Math.sin(Math.PI * u) * 3); } }

  /* ---- things of a stage ---- */
  // set down by name, drawn in one go a kind when the models are here; `old` draws the plain shape when they are not
  const GEAR = {}, wait = [], later = (now, old) => { wait.push(m => m ? now() : old()); };
  const M4 = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz));
  const place = (name, m, c) => { (GEAR[name] || (GEAR[name] = [])).push([m, c]); };
  const SKIN = g => memo('skin' + g, () => g === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false }) : g === 'cloth' ? new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.92 }) : new THREE.MeshStandardMaterial({ vertexColors:true, ...(/steel|leg|alu/.test(g) ? { roughness:.34, metalness:.7 } : { roughness:.5, metalness:.05 }) }));
  function dress(m){ wait.forEach(f => f(m)); wait.length = 0; if(!m) return;
    for(const k in GEAR) m[k].forEach(({ g, skin }) => { const L2 = GEAR[k], I = new THREE.InstancedMesh(g, SKIN(skin), L2.length), white = new THREE.Color('#fff'); L2.forEach(([a, c], i) => { I.setMatrixAt(i, a); if(c && !/steel/.test(skin)) I.setColorAt(i, new THREE.Color(c)); else if(L2.some(q => q[1])) I.setColorAt(i, white); }); I.castShadow = skin !== 'glow'; I.receiveShadow = true; I.frustumCulled = false; hall.add(I); });
    Object.values(Q).forEach(q => q.many.forEach(c => { if(!c.C) return; const lo = m[(c.hall ? 'hall' : 'event') + '-lo']; c.fine = m[(c.hall ? 'hall' : 'event') + '-hi']; c.I.forEach((I, i) => { I.geometry.dispose(); I.geometry = lo.find(a => a.skin === (i ? 'leg' : 'body')).g; }); c.leg.color.set('#ffffff'); c.leg.userData.c.set('#ffffff'); if(!c.hall) c.leg.metalness = .6; })); }
  // speakers by the room there is for them: one lying down, one alone, or a stack of low ones with a full one on top
  function speaker(w, h, d, x, y, z){ const r = h / w, put = (k, H, y0) => place(k, M4(x, y0, z, H, H, d / (k === 'sub' ? .6 : .5))); if(r < .62) return place('sub2', M4(x, y, z, w / 1.35, h / .65, d / .75)); if(r < 1.15) return put('sub', h / .6, y); if(r < 1.75) return put('top', h / .78, y);
    const n = Math.max(1, Math.round((h - w * 1.3) / w)), s = h / (n * .6 + .78); for(let i = 0; i < n; i++) put('sub', s, y + i * .6 * s); put('top', s, y + n * .6 * s); }
  const grille = memo('gr', () => cv(128, 128, (g, w) => { g.fillStyle = '#1b181d'; g.fillRect(0, 0, w, w); g.fillStyle = '#322d35'; for(let y = 0; y < w; y += 8) for(let x = (y / 8 % 2) * 4; x < w; x += 8){ g.beginPath(); g.arc(x + 2, y + 2, 1.7, 0, 7); g.fill(); } g.strokeStyle = '#0d0b0e'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, w - 6); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w * .6, w * .27, 0, 7); g.stroke(); g.beginPath(); g.arc(w / 2, w * .2, w * .09, 0, 7); g.stroke(); }));
  const cabinet = (w, h, d, x, y, z, rx = 0) => { const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.x = rx; hall.add(G); add(soft(w, h, d, Math.min(.035, d / 5)), mat('#201c22', { roughness:.55 }), G); add(new THREE.PlaneGeometry(w * .9, h * .9), memo('grm', () => new THREE.MeshStandardMaterial({ map:grille, roughness:.7 })), G, 2, 0, 0, d / 2 + .006); return G; };
  const steel = () => mat('#c3c8cf', { roughness:.32, metalness:.75 });
  function lattice(a, b, s){ later(() => { const d = new V3().subVectors(b, a), l = d.length(), n = Math.max(1, Math.round(l / (s * 3.3))), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()); for(let i = 0; i < n; i++) place('truss', new THREE.Matrix4().compose(new V3().copy(a).addScaledVector(d, i / n), q, new V3(s / .3, l / n, s / .3)));
      if(Math.abs(d.y) > l * .9) place('foot', M4(a.x, Math.min(a.y, b.y), a.z, s / .3 * .85, 1)); }, () => lattice0(a, b, s)); }
  function lattice0(a, b, s){   // a box truss from a to b
    const d = new V3().subVectors(b, a), n = Math.max(1, Math.round(d.length() / (s * 1.25))), up = Math.abs(d.y) > .5 * d.length() ? new V3(1, 0, 0) : new V3(0, 1, 0), u = new V3().crossVectors(d, up).normalize().multiplyScalar(s / 2), v = new V3().crossVectors(u, d).normalize().multiplyScalar(s / 2), C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], r = Math.max(.016, s * .07), g = [];
    const at = (t, c) => new V3().copy(a).addScaledVector(d, t).addScaledVector(u, c[0]).addScaledVector(v, c[1]);
    C.forEach((c, i) => { g.push(rod(at(0, c), at(1, c), r)); for(let j = 0; j < n; j++){ const c2 = C[(i + 1) % 4]; g.push(rod(at(j / n, j % 2 ? c2 : c), at((j + 1) / n, j % 2 ? c : c2), r * .55, 4)); } });
    add(merge(g), steel()); }
  const beamTex = memo('beam', () => cv(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.25, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }));
  const beams = [];
  function beam(from, to, c, r = .5, op = .2){ if(DAY) return; const d = new V3().subVectors(to, from), l = d.length(), g = new THREE.CylinderGeometry(.05, r, l, 20, 1, true); g.translate(0, -l / 2, 0); const q = add(g, light(c, beamTex, op, { side:THREE.DoubleSide }), hall, 0, from.x, from.y, from.z); q.quaternion.setFromUnitVectors(new V3(0, -1, 0), d.normalize()); q.renderOrder = 3; beams.push(q); }
  const COLS = ['#ff6fae', '#8fd8ff', '#ffd9a0', '#b79bff'];
  function mover(...q){ later(() => mover1(...q), () => mover0(...q)); }
  function mover1(x, y, z, aim, c, hang){ const s = hang ? -1 : 1, at = new V3(x, y + s * .32, z), d = new V3().subVectors(aim, at).normalize(), rz = hang ? Math.PI : 0; place('mbase', M4(x, y, z, 1, 1, 1, 0, 0, rz)); if(hang) place('mclamp', M4(x, y, z));
    place('myoke', M4(x, y, z, 1, 1, 1, 0, 0, rz).multiply(M4(0, 0, 0, 1, 1, 1, 0, Math.atan2(d.x * s, d.z)))); const G = new THREE.Group(); G.position.copy(at); hall.add(G); G.lookAt(aim); G.updateMatrix(); place('mhead', G.matrix.clone());
    add(new THREE.CircleGeometry(.097, 20), new THREE.MeshBasicMaterial({ color:c, toneMapped:false }), G, 0, 0, 0, .134).renderOrder = 1; if(!DAY) add(new THREE.PlaneGeometry(.7, .7), light(c, blob, .55), G, 0, 0, 0, .19).renderOrder = 3; beam(at.addScaledVector(d, .15), aim, c, .34 * Math.max(1, k * .55)); }
  function mover0(x, y, z, aim, c, hang){ const G = new THREE.Group(); G.position.set(x, y, z); hall.add(G); const s = hang ? -1 : 1, m = mat('#221d25', { roughness:.45, metalness:.2 });
    add(soft(.3, .1, .26, .03), m, G, 3, 0, s * .05, 0); [-1, 1].forEach(i => add(new THREE.BoxGeometry(.035, .26, .1), m, G, 3, i * .15, s * .2, 0));
    const h = new THREE.CylinderGeometry(.1, .125, .28, 16); h.rotateX(Math.PI / 2); const q = add(h, m, G, 3, 0, s * .28, 0), from = new V3(x, y + s * .28, z); q.lookAt(aim); const e = add(new THREE.CircleGeometry(.09, 16), new THREE.MeshBasicMaterial({ color:c, toneMapped:false }), q, 0, 0, 0, .142); e.renderOrder = 1; beam(from.addScaledVector(new V3().subVectors(aim, from).normalize(), .14), aim, c, .34 * Math.max(1, k * .55)); }

  const names = [];   // [text, x, y, z, kind]
  let stageAt = new V3(0, 1.2, z0), stageH = 0, stageW = (x1 - x0) * .8; { const c = L.blocks.find(q => q.k === 'cinema'); if(c){ stageAt.set(0, 0, Z(c.pts[2][1])); stageH = .9; } } { const b = L.blocks.find(q => q.text === 'STAGE'); if(b) stageH = b.h / UP; }
  function stage(b){ const p = PT(b.pts), h = b.h / UP, y = b.z0 ? b.z0 / UP : 0, X0 = Math.min(...p.map(q => q[0])), X1 = Math.max(...p.map(q => q[0])), Z0 = Math.min(...p.map(q => q[1])), Z1 = Math.max(...p.map(q => q[1])); stageH = h;
    const skirt = memo('skirt', () => { const t = cv(64, 8, (g, w, H) => { const q = g.createLinearGradient(0, 0, w, 0); [[0, T0.skirt[0]], [.4, T0.skirt[1]], [1, T0.skirt[0]]].forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, H); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1); return new THREE.MeshStandardMaterial({ map:t, roughness:.95 }); });
    const top = b.deck ? new THREE.MeshStandardMaterial({ roughness:.38, map:cv(256, 256, (g, w) => { for(let i = 0; i < 8; i++){ g.fillStyle = ['#4a3831', '#43322c', '#503d35', '#463530'][i * 5 % 4]; g.fillRect(0, i * 32, w, 31); g.fillStyle = '#2b201c'; g.fillRect(0, i * 32 + 31, w, 1); } }) }) : b.carpet ? new THREE.MeshStandardMaterial({ color:b.carpet, roughness:.95, bumpMap:pile(), bumpScale:.7 }) : new THREE.MeshStandardMaterial({ color:T0.deck, roughness:DAY ? .4 : .5, metalness:.05, map:memo('ply', () => { const t = cv(512, 512, (g, w) => { const q = seed(5); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for(let i = 0; i < 8; i++){ g.fillStyle = `rgba(0,0,0,${q() * .035})`; g.fillRect(i % 2 * w / 2, (i / 2 | 0) * w / 4, w / 2, w / 4); } for(let i = 0; i < 260; i++){ g.strokeStyle = `rgba(0,0,0,${q() * .05})`; g.lineWidth = .7; const x = q() * w, y = q() * w, a = q() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 40 * q(), y + Math.sin(a) * 40 * q()); g.stroke(); } g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.6; for(let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(0, i * w / 4); g.lineTo(w, i * w / 4); g.stroke(); } for(let i = 0; i <= 2; i++){ g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, w); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 4.88, 1 / 4.88); t.anisotropy = 8; return t; }) });
    if(!MIR.deck) MIR.deck = mirrorOf(y + h); const own1 = b.deck ? .3 : DAY ? .3 : .62;
    add(slab(p, h), skirt, hall, 3, 0, y, 0); floors.push(add(b.deck ? flat(p) : flatM(p), ground(top, { mir:'deck', gloss:own1 }), hall, 0, 0, y + h + .004, 0));
    const line = p.map((a, i) => { const c = p[(i + 1) % p.length]; return rod(new V3(a[0], h, a[1]), new V3(c[0], h, c[1]), .013 * Math.max(1, k * .55)); }); add(merge(line), new THREE.MeshBasicMaterial({ color:T0.edge, toneMapped:false }), hall, 0, 0, y, 0);
    later(() => { const turn = area(p) > 0 ? 1 : -1, c = DAY ? '#827a5e' : '#4a4354'; p.forEach((a, i) => { const e = p[(i + 1) % p.length], dx = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dx, dz); if(l < .05) return; const n = Math.max(1, Math.round(l / .6)), ry = Math.atan2(dz * turn, -dx * turn);
      for(let j = 0; j < n; j++) place('skirt', M4(a[0] + dx * (j + .5) / n, y, a[1] + dz * (j + .5) / n, l / n / .6, h - .03, 1, 0, ry), c); place('edge', M4(a[0] + dx / 2, y + h + .001, a[1] + dz / 2, l, 1, 1, 0, ry)); }); }, () => {});
    // pools of light on it
    const pool = cv(512, 256, (g, w, H) => { g.globalCompositeOperation = 'lighter'; [[.2, .5, '#ff5f9d'], [.42, .55, '#ffd2a6'], [.62, .5, '#9fc6ff'], [.84, .5, '#c08bff']].forEach(([x, y2, c]) => { const r = g.createRadialGradient(w * x, H * y2, 0, w * x, H * y2, H * .62); r.addColorStop(0, c); r.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = .75; g.fillStyle = r; g.fillRect(0, 0, w, H); }); });
    const q = add(flat(p), light('#ffffff', pool, T0.pool), hall, 0, 0, y + h + .01, 0); q.renderOrder = 1;
    { const dz = Z1 - Z0, th = Math.min(dz * .42, (X1 - X0) * .1, 3.4), zc = dz < 2.4 ? (Z0 + Z1) / 2 : Z(b.at[1]), t = cv(1024, 200, (g, w, H) => { g.font = `700 150px ${FAMILY}`; if('letterSpacing' in g) g.letterSpacing = '34px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.deck ? '#fff' : T0.ink; g.fillText('STAGE', w / 2 + 17, H / 2 + 8); });   // lettered on the deck itself
      const g = new THREE.PlaneGeometry(th * 1024 / 200, th); g.rotateX(-Math.PI / 2); const s = add(g, new THREE.MeshBasicMaterial({ map:t, transparent:true, opacity:.92, depthWrite:false, toneMapped:false }), hall, 0, X(b.at[0]), y + h + .014 * Math.max(1, k), zc); s.renderOrder = 2; } stageAt = new V3((X0 + X1) / 2, h, Math.min(Z1, Z0 + 4)); stageW = X1 - X0; }
  function draw3(b){ const p = PT(b.pts), w = p[1][0] - p[0][0], d = p[2][1] - p[1][1], y = (b.z0 || 0) / UP, h = b.h / UP, cx = p[0][0] + w / 2, cz = p[1][1] + d / 2, K = b.k || (b.text === 'STAGE' ? 'stage' : '');
    if(K === 'stage') return stage(b);
    if(K === 'led' || K === 'cinema' || K === 'print') return screen(b, K);
    if(K === 'stack') return later(() => speaker(w, h, d, cx, y, cz), () => cabinet(w, h, d, cx, y + h / 2, cz));
    if(K === 'array') return later(() => { const n = Math.max(3, Math.round(h / w / .45)), t = h / n, s = w / .6, f = Math.min(1, 5 / n); for(let i = 0; i < n; i++) place('line', M4(cx, y + h - (i + .5) * t, cz + i * i * .012 * f * s, s, t / .275, d / .44, .02 + i * .035 * f)); place('fly', M4(cx, y + h, cz, s, 1, d / .5)); }, () => array0());
    function array0(){ const n = Math.max(3, Math.round(h / .3)); for(let i = 0; i < n; i++) cabinet(w, h / n * .96, d, cx, y + h - (i + .5) * h / n, cz + i * i * .012, .02 + i * .035); }
    if(K === 'mon') return later(() => place('wedge', M4(cx, y, cz, w / .55, h / .3, d / .42)), () => mon0());
    function mon0(){ const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, h), new THREE.Vector2(d * .1, h)]), { depth:w, bevelEnabled:false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return add(g, mat('#241f27', { roughness:.55 }), hall, 3, cx, y, cz); }
    if(K === 'truss'){ const s = Math.min(w, d, .4); return h > Math.max(w, d) ? lattice(new V3(cx, y, cz), new V3(cx, y + h, cz), s) : lattice(new V3(p[0][0], y + h / 2, cz), new V3(p[1][0], y + h / 2, cz), Math.max(.24, h)); }
    if(K === 'par'){ const a = b.aim ? new V3(X(b.aim[0]), b.aim[2] || .9, Z(b.aim[1])) : new V3(0, 1, z0); return mover(cx, y, cz, a, COLS[b.c || 0], b.hang); }
    if(K === 'mover'){ const a = new V3(cx * 1.35, y + 3.6, cz + 1.7); return mover(cx, y, cz, a, COLS[Math.abs(Math.round(cx * 2)) % 4]); }
    if(K === 'bar') return later(() => place('batten', M4(cx, y, cz, w, h / .12, d / .11), '#9ff0bd'), () => bar0());
    function bar0(){ add(soft(w, h * .7, d, .03), mat('#231e26', { roughness:.5 }), hall, 3, cx, y + h * .35, cz); return add(new THREE.BoxGeometry(w * .94, .025, d * .5), new THREE.MeshBasicMaterial({ color:'#9ff0bd', toneMapped:false }), hall, 0, cx, y + h * .72, cz); }
    if(K === 'pole'){ return add(new THREE.CylinderGeometry(w / 2, w / 2, h, 12), steel(), hall, 3, cx, y + h / 2, cz); }
    if(K === 'mast'){   // a lamp stand in white cloth: four lamps on a bar, turned to the stage
      later(() => place('sleeve', M4(cx, y, cz, w, h, w)), () => add(new THREE.CylinderGeometry(w * .42, w * .5, h, 20), mat('#f3f1ed', { roughness:.9 }), hall, 3, cx, y + h / 2, cz)); const a = new V3(X(b.aim[0]), b.aim[2], Z(b.aim[1])), g = new THREE.Group(); g.position.set(cx, y + h + .06, cz); g.rotation.y = Math.atan2(cx - a.x, cz - a.z); hall.add(g);
      g.updateMatrix(); later(() => place('tbar', g.matrix), () => add(merge([rod(new V3(-.75, 0, 0), new V3(.75, 0, 0), .022, 10), rod(new V3(0, -.1, 0), new V3(0, .02, 0), .03, 10)]), steel(), g, 1)); const tip = Math.atan2(y + h + .2 - a.y, Math.hypot(cx - a.x, cz - a.z));
      [-.63, -.21, .21, .63].forEach(q => { const c = new THREE.CylinderGeometry(.13, .11, .16, 24); c.rotateX(-Math.PI / 2); const l = new THREE.Group(); l.position.set(q, .19, 0); l.rotation.x = -tip; g.add(l); l.updateMatrix(); later(() => place('lamp', g.matrix.clone().multiply(l.matrix).multiply(M4(0, 0, 0, 1, 1, 1, 0, Math.PI))), () => { add(c, mat('#1c191f', { roughness:.5 }), l, 1); add(rod(new V3(0, -.19, .02), new V3(0, -.02, .02), .014, 6), steel(), l, 0); }); const f = new THREE.CircleGeometry(.105, 24); f.rotateY(Math.PI); add(f, new THREE.MeshBasicMaterial({ color:'#fff8ea', toneMapped:false }), l, 0, 0, 0, -.082); const s = new THREE.PlaneGeometry(.62, .62); s.rotateY(Math.PI); add(s, light('#ffe9c4', blob, .5), l, 0, 0, 0, -.1); }); return; }
    if(K === 'post') return later(() => place('post', M4(cx, y, cz, 1, h / .945, 1)), () => post0());
    function post0(){ add(new THREE.CylinderGeometry(.03, .03, h, 12), steel(), hall, 3, cx, y + h / 2, cz); return add(new THREE.CylinderGeometry(.15, .17, .035, 20), steel(), hall, 3, cx, .02, cz); }
    if(K === 'seat' || K === 'back') return later(() => { if(K === 'seat') place('event-hi', M4(cx, y, cz, w / .44, h / .455, w / .44, 0, Math.PI), '#4b444f'); }, () => seat0());
    function seat0(){ if(K === 'seat') return add(merge([soft(w, .07, d, .03, 0, h, 0)].concat([-1, 1].flatMap(i => [-1, 1].map(j => rod(new V3(i * w * .42, 0, j * d * .4), new V3(i * w * .42, h, j * d * .4), .012))))), mat('#38313b', { roughness:.6 }), hall, 3, cx, y, cz);
      return add(soft(w, h * .8, .05, .02), mat('#38313b', { roughness:.6 }), hall, 3, cx, y + h * .6, cz); }
    if(K === 'desk'){ add(slab(p, h, .02), mat('#2c2530', { roughness:.7 }), hall, 3, 0, y, 0); const n = Math.max(2, Math.round(w / 2.6)); later(() => { for(let i = 0; i < n; i++) place('console', M4(p[0][0] + w * (i + .5) / n, y + h, cz)); }, () => { for(let i = 0; i < n; i++){ const x = p[0][0] + w * (i + .5) / n; add(soft(1.7, .72, .6, .03), mat('#1b171e', { roughness:.6 }), hall, 3, x, y + h + .36, cz); add(bx(1.4, .04, .42, 0, 0, 0, .12), mat('#3b3440', { roughness:.4, metalness:.3 }), hall, 3, x, y + h + .75, cz + .05); [-.38, .38].forEach(q => add(bx(.56, .34, .02), new THREE.MeshBasicMaterial({ color:'#6fb5d8', toneMapped:false }), hall, 0, x + q, y + h + 1, cz - .2)); } }); if(b.text) names.push([b.text, X(b.at[0]), y + h + 1, Z(b.at[1]), 'dark']); return; }
    const col = K === 'wall' ? '#6f6672' : K === 'step' ? '#a59ca3' : K === 'rope' ? b.c || '#3f5fe0' : K === 'dark' ? '#2a232d' : b.side && b.side[0] === '#' ? b.side : '#3a3139';
    add(slab(p, h, Math.min(.03, h / 4, w / 4, d / 4)), mat(col, { roughness:K === 'step' ? .6 : .8 }), hall, 3, 0, y, 0);
    if(b.text) names.push([b.text, X(b.at[0]), y + h + .1, Z(b.at[1]), 'dark']); }
  for(const b of L.blocks.concat(L.dress || [])) draw3(b);
  for(const b of L.blocks) if(b.k === 'cinema' && b.text) names.push([b.text, X(b.at[0]), ((b.z0 || 0) + b.h) / UP + .3, Z(b.at[1]), 'thing']);

  /* ---- the zones, their chairs and the people standing in them ---- */
  const Q = {}, dummy = new THREE.Object3D(), col = new THREE.Color(), NIL = new THREE.Matrix4().makeScale(0, 0, 0), picks = [];
  for(const z of zones) Q[z.id] = { z, g:new THREE.Group(), mats:[], spots:[], many:[], lift:0, dim:z.off ? .3 : 1 };
  const deep = (c, t) => '#' + new THREE.Color(c).lerp(new THREE.Color('#120d14'), t).getHexString();
  const own = (q, m) => { m.userData.c = m.color.clone(); q.mats.push(m); return m; };
  Object.values(Q).forEach(q => hall.add(q.g));
  // the people come in when their figures have loaded: a figure each, clothes drawn from a small wardrobe
  const crowd = [], stuff = m => { m.customProgramCacheKey = () => 'folk'; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP; attribute vec3 iTop, iBot, iSkin, iHair, iThing; varying vec3 vC, vG;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 c = aP.x < .5 ? iSkin : aP.x < 1.5 ? iTop : aP.x < 2.5 ? iBot : aP.x < 3.5 ? mix(vec3(.82), iBot, step(.5, fract(iTop.r * 7.))) : aP.x < 4.5 ? iHair : iThing; float top = max(c.r, max(c.g, c.b)); vG = aP.x > 4.5 && top > 1.05 ? c : vec3(0.); vC = min(c, 1.) * (.3 + .7 * aP.y); }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC, vG;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vC;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vG;'); }; return m; };
  const figure = (f, n, A) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.N, 3)); g.setAttribute('aP', new THREE.BufferAttribute(f.A, 2)); g.setIndex(new THREE.BufferAttribute(f.t, 1)); for(const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k], 3)); return g; };
  // what the photographers bring: a step ladder to stand on (h, how high), a tall tripod with a camera and a long lens
  const RIG = { ladder:() => merge([...[-1, 1].flatMap(s => [rod(new V3(s * .235, 0, .25), new V3(s * .17, .86, -.1), .017, 8), rod(new V3(s * .225, 0, -.33), new V3(s * .165, .84, -.13), .014, 8)]), ...[.29, .57].map(y => bx(.4, .028, .13, 0, y, .25 - y * .407)), bx(.37, .035, .22, 0, .865, -.12), rod(new V3(-.2, .3, -.26), new V3(.2, .3, -.26), .009, 6)]),
    tripod:() => merge([...[[0, -.80], [-.47, -.13], [.47, -.13]].flatMap(([x, z]) => { const a = new V3(0, 1.2, -.36), b = new V3(x, .015, z), m = a.clone().lerp(b, .5); return [rod(a, m, .019, 8), rod(m, b, .012, 8), bx(.045, .03, .045, x, .015, z)]; }), rod(new V3(0, 1.1, -.36), new V3(0, 1.45, -.36), .016, 8), bx(.09, .07, .09, 0, 1.23, -.36)]),
    head:() => merge([bx(.075, .09, .09, 0, 1.475, -.36), rod(new V3(.03, 1.47, -.33), new V3(.12, 1.40, -.10), .008, 6), bx(.15, .105, .075, 0, 1.585, -.275), bx(.066, .045, .06, 0, 1.655, -.27), rod(new V3(0, 1.585, -.30), new V3(0, 1.585, -.40), .042, 16), rod(new V3(0, 1.585, -.62), new V3(0, 1.585, -.74), .062, 16)]),
    lens:() => { const c = new THREE.CircleGeometry(.05, 16); c.rotateY(Math.PI); c.translate(0, 1.585, -.625); return merge([rod(new V3(0, 1.585, -.40), new V3(0, 1.585, -.52), .045, 16), rod(new V3(0, 1.585, -.52), new V3(0, 1.585, -.63), .054, 16), bx(.03, .06, .06, 0, 1.53, -.44)]); } };
  function rigs(q, G, P){ const up = P.filter(p => p.h), on = P.filter(p => p.k === 6), lay = (key, S, m, f) => { if(!S.length) return; const I = new THREE.InstancedMesh(memo('rig' + key, RIG[key]), m, S.length); S.forEach((p, i) => { dummy.position.set(p[0], p.g, p[2]); dummy.rotation.set(0, p.r, 0); dummy.scale.set(1, 1, 1); f(p, i, I); dummy.updateMatrix(); I.setMatrixAt(i, dummy.matrix); }); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; G.add(I); q.many.push({ I:[I], spots:S, gear:true }); };
    if(KITS){ const own2 = {}, skin = g => own2[g] || (own2[g] = own(q, new THREE.MeshStandardMaterial({ vertexColors:true, ...(g === 'alu' ? { roughness:.36, metalness:.65 } : { roughness:.5, metalness:.05 }) }))), all = (key, S, f) => KITS[key].forEach((p, j) => { memo('rig' + key + j, () => p.g); lay(key + j, S, skin(p.skin), f); });
      all('ladder', up, p => { dummy.scale.y = p.h / .584; }); all('tripod', on, p => { dummy.scale.y = (1.45 + (p.h || 0)) / 1.45; }); all('cam', on, p => { dummy.position.y += p.h || 0; }); all('lens', on, (p, i, I) => { dummy.position.y += p.h || 0; I.setColorAt(i, col.set(p.w ? '#efece4' : '#34323a')); }); return; }
    const alu = own(q, new THREE.MeshStandardMaterial({ color:'#cfd2d6', roughness:.34, metalness:.75 })), blk = own(q, new THREE.MeshStandardMaterial({ color:'#1b1a1e', roughness:.45, metalness:.2 })), len = own(q, new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.5 })); blk.side = len.side = THREE.DoubleSide;
    lay('ladder', up, alu, p => { dummy.scale.y = p.h / .584; }); lay('tripod', on, blk, p => { dummy.scale.y = (1.45 + (p.h || 0)) / 1.45; }); lay('head', on, blk, p => { dummy.position.y += p.h || 0; }); lay('lens', on, len, (p, i, I) => { dummy.position.y += p.h || 0; I.setColorAt(i, col.set(p.w ? '#e4e0d6' : '#26252a')); }); }
  let KITS = null;
  function enter(figs){ for(const { q, G, P, cams, rnd } of crowd){ if(cams) rigs(q, G, P); const by = figs.map(() => []); P.forEach(p => by[p.k != null ? p.k : cams ? 5 : p[3] < .8 ? 3 : Math.min(4, p[4] * 5 | 0)].push(p)); const m = own(q, stuff(new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.86 })));
      by.forEach((S, kind) => { if(!S.length) return; const A = {}, any = a => a[rnd() * a.length | 0]; for(const k of ['iTop', 'iBot', 'iSkin', 'iHair', 'iThing']) A[k] = new Float32Array(S.length * 3); const I = new THREE.InstancedMesh(null, m, S.length);
        S.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, p.r != null ? p.r : Math.atan2(p[0] - stageAt.x, p[2] - stageAt.z) * .8 + (rnd() - .5) * .5, 0); dummy.scale.set(p[3] * (.95 + rnd() * .1), p[3], p[3]); dummy.updateMatrix(); I.setMatrixAt(i, dummy.matrix); for(const [k, l] of [['iTop', TOPS], ['iBot', BOTS], ['iSkin', SKINS], ['iHair', HAIRS]]) col.set(any(l)).toArray(A[k], i * 3); ((kind === 1 && p.k == null) || kind === 8 ? col.set(rnd() < .5 ? '#ff7fb4' : '#8ff0e2').multiplyScalar(DAY ? 1.35 : 2.2) : col.set(kind === 2 ? '#d9cdb8' : kind === 3 ? any(['#23232a', '#48536a', '#6d5a4a']) : '#17171b')).toArray(A.iThing, i * 3); });
        I.geometry = figure(figs[kind], S.length, A); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; G.add(I); q.many.push({ I:[I], spots:S, kind, A, m }); }); } }
  for(const [name, sec] of Object.entries(L.sections)){ const z = zoneOf[name]; if(!z) continue;
    const q = Q[z.id], G = new THREE.Group(); G.userData.zone = z.off ? '' : z.id; q.g.add(G); picks.push(G);
    const lv = L.levels[sec.level], base = Math.max(.05, (sec.m != null && !lv.rise ? sec.m : lv.m) || 0), S = L.seats && L.seats[name], pts = S && lv.rise ? PT(sec.pts) : round(PT(sec.pts), .22 * Math.max(1, k * .8)), props = (L.props || []).filter(p => p.sec === name && p.k === 'seat'), seated = !!(S || props.length);
    const side = own(q, ground(new THREE.MeshStandardMaterial({ color:deep(z.color, S ? .5 : .22), roughness:.85 }), { plain:S ? '#2b2831' : T0.plain, keep:S ? .035 : .16 })), top = own(q, ground(DAY && !sec.carpet ? new THREE.MeshStandardMaterial({ color:deep(z.color, T0.tint), map:stone(), roughness:.36 }) : new THREE.MeshStandardMaterial({ color:deep(z.color, S ? .58 : T0.tint), roughness:.92, bumpMap:pile(), bumpScale:.8 }), { mir:DAY && !sec.carpet ? 'floor' : '', gloss:.34, plain:sec.carpet || (S ? '#2b2831' : T0.plain), keep:sec.carpet ? 0 : DAY ? .16 : S ? .05 : .16 })), edge = own(q, new THREE.MeshStandardMaterial({ color:z.color, roughness:.5, emissive:z.color, emissiveIntensity:DAY ? .12 : .35 }));
    edge.userData.e = DAY ? .12 : .35;
    const spots = [];
    const rim = (p, y) => { const w = .05 * Math.max(1, k * .8), s = shapeOf(p); s.holes.push(new THREE.Path(inset(p, w).map(a => new THREE.Vector2(a[0], -a[1])))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); add(g, edge, G, 2, 0, y, 0); };
    if(S && lv.rise){   // a stand: a step to each row
      const [px, py] = S.p, from = sec.from || 0, T = [];
      S.g.forEach((row, r) => { const zc = Z(S.o[1] + r * py), half = py / M / 2, y = lv.m + (from + r) * lv.rise, zmin = Math.min(...pts.map(a => a[1])), zmax = Math.max(...pts.map(a => a[1]));
        const b = band(pts, r ? zc - half : zmin, r === S.g.length - 1 ? zmax : zc + half); if(b.length > 2){ T.push(slab(b, y)); const e = [Math.min(...b.map(a => a[0])), Math.max(...b.map(a => a[0])), Math.min(...b.map(a => a[1]))]; add(bx(e[1] - e[0], .03, .05, (e[0] + e[1]) / 2, y, e[2] + .02), edge, G, 0); }
        for(let j = 0; j < row.length; j++) if(row[j] === 'x') spots.push([X(S.o[0] + j * px), y, zc, r]); });
      floors.push(add(merge(T), side, G, 1));
    } else { add(slab(pts, base, .025), side, G); floors.push(add(flatM(inset(pts, .03)), top, G, 0, 0, base + .003, 0)); rim(pts, base + .006);
      if(S) S.g.forEach((row, r) => { for(let j = 0; j < row.length; j++) if(row[j] === 'x') spots.push([X(S.o[0] + j * S.p[0]), base, Z(S.o[1] + r * S.p[1]), r]); });
      props.forEach(p => { const b = PT(p.pts); spots.push([(b[0][0] + b[1][0]) / 2, base, (b[1][1] + b[2][1]) / 2, 0]); }); }
    if(seated){ const C = CHAIR[S ? 'hall' : 'event'], s = S ? clamp(S.p[0] / M / C.w * .9, .7, 1.25) : 1, sz = S ? Math.min(s, S.p[1] / M / .7) : 1, body = own(q, S ? cloth(new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.95, vertexColors:true, bumpMap:weave(), bumpScale:.28 })) : new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.42, vertexColors:true })), leg = own(q, new THREE.MeshStandardMaterial({ color:S ? '#4c4a54' : '#c9cdd3', roughness:S ? .5 : .28, metalness:S ? .1 : .85, vertexColors:true }));
      const lo = memo('lo' + !!S, C.lo), n = spots.length, rnd = seed(name.charCodeAt(0) * 91 + name.length), I = [new THREE.InstancedMesh(lo[0], body, n), new THREE.InstancedMesh(lo[1], leg, n)], tint = new THREE.Color(S ? z.color : DAY ? '#f4f1ea' : '#EEE8DA');
      spots.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, S ? 0 : (rnd() - .5) * .05, 0); dummy.scale.set(s, s, sz); dummy.updateMatrix(); I.forEach(m => m.setMatrixAt(i, dummy.matrix)); I[0].setColorAt(i, col.copy(tint).multiplyScalar(.94 + rnd() * .1)); });
      I.forEach(m => { m.castShadow = m.receiveShadow = !m.userData.foot; m.frustumCulled = false; G.add(m); }); q.many.push({ I, spots, C, body, leg, tint, s, hall:!!S });
      spots.forEach(p => q.spots.push({ x:p[0], y:p[1], z:p[2], eye:1.19 * Math.max(1, s), sec:name })); }
    if(sec.stand && sec.cams){   // the photographers: a row on the floor, most behind a tripod, and a row behind them up on ladders
      const xx = pts.map(a => a[0]), zz = pts.map(a => a[1]), l = Math.min(...xx) + .55, r2 = Math.max(...xx) - .55, t = Math.min(...zz), b = Math.max(...zz), rnd = seed(977), P = [];
      const one = (x, z, h, tri) => { const p = [x, base + h, z, .97 + rnd() * .04, rnd()]; p.h = h; p.g = base; p.k = tri ? 6 : 5; p.w = rnd() < .5; p.r = Math.atan2(x - stageAt.x, z - stageAt.z) + (rnd() - .5) * .12; P.push(p); };
      const row = (z, gap, h, tri, fill, off) => { const n = Math.max(1, Math.floor((r2 - l) / gap)); for(let i = 0; i <= n; i++){ const x = l + (r2 - l) * clamp((i + off) / n, 0, 1); q.spots.push({ x, y:base, z, eye:1.56 + h, sec:name, up:h > 0 }); if(rnd() < fill && !(off && i === n)) one(x + (rnd() - .5) * .1, z + (rnd() - .5) * .08, h ? h * (rnd() < .3 ? 1.36 : 1) : 0, rnd() < tri); } };
      row(Math.min(t + 1, b - .95), 1.02, 0, .72, .8, 0); row(b - .42, .98, .584, .42, .9, .5); crowd.push({ q, G, P, cams:true, rnd }); }
    else if(sec.stand || sec.sit){ const b = [Math.min(...pts.map(a => a[0])), Math.max(...pts.map(a => a[0])), Math.min(...pts.map(a => a[1])), Math.max(...pts.map(a => a[1]))], rnd = seed(name.charCodeAt(name.length - 1) * 131 + 7), step = sec.gap || .82, P = [];
      const nx = Math.max(1, Math.floor((b[1] - b[0] - .3) / step)), nz = Math.max(1, Math.floor((b[3] - b[2] - .3) / step)), inn = inset(pts, .28), has = (x, z) => { let c = false; for(let i = 0, j = inn.length - 1; i < inn.length; j = i++){ const a = inn[i], e = inn[j]; if((a[1] > z) !== (e[1] > z) && x < (e[0] - a[0]) * (z - a[1]) / (e[1] - a[1]) + a[0]) c = !c; } return c; };
      for(let i = 0; i < nz; i++) for(let j = 0; j < nx; j++){ const gx = (b[1] - b[0]) / nx, gz = (b[3] - b[2]) / nz, x = b[0] + (j + .5 + (i % 2 ? .18 : -.18)) * gx, zz = b[2] + (i + .5) * gz; q.spots.push({ x:clamp(x, b[0] + .35, b[1] - .35), y:base, z:zz, eye:sec.sit ? .8 : 1.56, sec:name, low:sec.sit }); if(rnd() < (sec.fill || .62)){ const px = x + (rnd() - .5) * .2, pz = zz + (rnd() - .5) * .2; if(has(px, pz) && !(L.dress || []).some(d => d.k === 'mast' && Math.hypot(X(d.pts[0][0] + 6) - px, Z(d.pts[0][1] + 6) - pz) < .42)) P.push([px, base, pz, (sec.kids && rnd() < .4 ? .68 : .92) + rnd() * .1, rnd()]); } }
      if(sec.sit) P.forEach(p => { p.k = 7 + (rnd() * 3 | 0); p[3] = .95 + rnd() * .08; });   // sitting on the floor, legs crossed
      crowd.push({ q, G, P, cams:!!sec.cams, rnd }); }
    else if(!seated) for(let x = -2; x <= 2; x++) for(let i = 0; i < 3; i++){ const xx = pts.map(a => a[0]), zz = pts.map(a => a[1]), l = Math.min(...xx), r = Math.max(...xx), t = Math.min(...zz), b = Math.max(...zz); q.spots.push({ x:lerp(l, r, .5 + x * .19), y:base, z:lerp(t, b, .2 + i * .3), eye:1.14, sec:name }); }
    const hTop = seated ? 1 : .3, rise = lv.rise && S ? ((sec.from || 0) + S.g.length / 2) * lv.rise : 0;
    names.push([sec.text || name, X(sec.at[0]), base + rise + hTop, Z(sec.at[1]), 'zone', z, sec]); }

  /* ---- the mirrors: the hall seen from under a polished floor and from under the stage, drawn again only when the camera has moved ---- */
  function mirrorOf(y){ const rt = new THREE.WebGLRenderTarget(4, 4, { type:THREE.HalfFloatType, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter }); return { y, rt, t:{ value:rt.texture }, m:{ value:new THREE.Matrix4() }, cam:new THREE.PerspectiveCamera() }; }
  const vA = new V3(), vB = new V3(), pl = new THREE.Plane(), v4 = new THREE.Vector4(), qv = new THREE.Vector4();
  function reflect(){ camera.updateMatrixWorld(); const off = []; const hide = q => { if(q.visible){ q.visible = false; off.push(q); } }; floors.forEach(hide); tags.forEach(hide);
    for(const key of ['floor', 'deck']){ const M = MIR[key]; if(!M || camera.position.y < M.y + .02) continue; const c = M.cam, e = camera.matrixWorld.elements; if(key === 'deck') Object.values(Q).forEach(q => hide(q.g));
      c.position.set(e[12], 2 * M.y - e[13], e[14]); c.up.set(e[4], -e[5], e[6]); vA.set(-e[8], e[9], -e[10]).add(c.position); c.lookAt(vA); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(camera.projectionMatrix); const P = c.projectionMatrix.elements; P[8] *= -1;
      M.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(vB.set(0, 1, 0), vA.set(0, M.y, 0)).applyMatrix4(c.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); qv.set((Math.sign(v4.x) + P[8]) / P[0], (Math.sign(v4.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); v4.multiplyScalar(2 / v4.dot(qv)); P[2] = v4.x; P[6] = v4.y; P[10] = v4.z + 1 - .003; P[14] = v4.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      const s = Math.min(1, (thrift ? 300 : 640) / Math.max(W, H)), w = Math.round(W * s), h2 = Math.round(H * s); if(M.rt.width !== w || M.rt.height !== h2) M.rt.setSize(w, h2); renderer.setRenderTarget(M.rt); renderer.clear(); renderer.render(scene, c); }
    renderer.setRenderTarget(null); off.forEach(q => { q.visible = true; }); }

  /* ---- the bake: every floor asked, from many sides, what stands between it and the light. Red: the light from all round, green: the
     lamp overhead, a wide one, so shadows are dark at the foot of a thing and soft further off ---- */
  function bake(){ const lots = Object.values(Q).reduce((t, q) => t + q.spots.length, 0) > 900, N = lots ? 26 : 44, NS = lots ? 8 : 14, B = [x0 - .6, z0 - .6, x1 - x0 + 1.2, z1 - z0 + 1.2], big = SPAN > 30 ? 1536 : 1024, rt = new THREE.WebGLRenderTarget(Math.round(big * Math.min(1, B[2] / B[3])), Math.round(big * Math.min(1, B[3] / B[2])), { type:THREE.HalfFloatType });
    const cam = new THREE.OrthographicCamera(-B[2] / 2, B[2] / 2, B[3] / 2, -B[3] / 2, 1, 120); cam.position.set(B[0] + B[2] / 2, 100, B[1] + B[3] / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z); U.uBox.value.set(B[0], B[1] + B[3], B[2], -B[3]);
    const lamp = new THREE.DirectionalLight('#fff', 1), sc = lamp.shadow; lamp.castShadow = true; sc.mapSize.set(1024, 1024); sc.bias = -.0006 * Math.max(1, k * .7); sc.normalBias = .014 * Math.max(1, k); Object.assign(sc.camera, { left:-R, right:R, top:R, bottom:-R, near:.5, far:SPAN * 2.8 }); scene.add(lamp); sun.visible = false;
    const ghost = new THREE.MeshBasicMaterial({ colorWrite:false, depthWrite:false }), deep0 = new THREE.MeshBasicMaterial({ colorWrite:false }), red = new THREE.ShadowMaterial({ color:'#ff0000', opacity:1 / N, blending:THREE.AdditiveBlending, depthWrite:false }), green = new THREE.ShadowMaterial({ color:'#00ff00', opacity:1 / NS, blending:THREE.AdditiveBlending, depthWrite:false }), was = [], isF = new Set(floors), bg = scene.background; scene.background = null;
    scene.traverse(q => { if(q.isMesh || q.isSprite){ was.push([q, q.material, q.visible, q.receiveShadow]); if(isF.has(q)){ q.material = deep0; q.receiveShadow = true; } else if(q.castShadow) q.material = ghost; else q.visible = false; } });
    const auto = renderer.autoClear; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
    const shot1 = (d, m) => { lamp.position.copy(d).multiplyScalar(SPAN * 1.3); floors.forEach(q => { q.material = m; }); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); };
    for(let i = 0; i < N; i++){ const a = Math.sqrt((i + .5) / N) * .97, t = i * 2.39996; shot1(vA.set(a * Math.cos(t), Math.sqrt(1 - a * a), a * Math.sin(t)), red); }
    const S0 = sun.position.clone().normalize(); for(let i = 0; i < NS; i++){ const a = Math.sqrt((i + .5) / NS) * .13, t = i * 2.39996; shot1(vA.set(S0.x + a * Math.cos(t), S0.y, S0.z + a * Math.sin(t)).normalize(), green); }
    renderer.autoClear = auto; renderer.setRenderTarget(null); scene.background = bg; scene.remove(lamp); lamp.dispose(); sun.visible = true; was.forEach(([q, m, v, s]) => { q.material = m; q.visible = v; q.receiveShadow = s; }); [ghost, deep0, red, green].forEach(m => m.dispose()); if(U.tLM.value) U.tLM.value.dispose(); U.tLM.value = rt.texture; lmRT = rt; U.uLM.value = 1; shaded = false; }
  let lmRT = null;

  /* ---- the building round it, only for a pair of eyes in the hall: no venue in particular (a mall's open floor, a dark hall, a cinema) ---- */
  const room = new THREE.Group(); room.visible = false; scene.add(room); const roomMats = [];
  const paint = (t, q = {}) => { const m = new THREE.MeshBasicMaterial({ map:t && t.isTexture ? t : null, color:t && t.isTexture ? (DAY ? '#e0dbd5' : '#ffffff') : t, transparent:true, opacity:0, ...q }); m.userData.o = q.opacity || 1; roomMats.push(m); return m; };
  const put = (g, m, x, y, z, ry = 0, rx = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); q.renderOrder = -5; room.add(q); return q; };
  const many = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  // the modelled pieces, set down side by side: name → where each goes
  function lay3(m, L3, tone = 1){ for(const [k, at, no] of L3){ if(!at.length) continue; m[k].forEach(({ g, skin }) => { if(no && no === skin) return; const gl = skin === 'glass', M = memo('room' + skin + tone, () => { const c = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:0, side:gl || skin === 'leaf' ? THREE.DoubleSide : THREE.FrontSide, depthWrite:!gl }); c.color.setScalar(skin === 'glow' ? 1 : tone); c.userData.o = gl ? .3 : 1; roomMats.push(c); return c; });
      const I = new THREE.InstancedMesh(g, M, at.length); at.forEach((a, i) => I.setMatrixAt(i, a)); I.renderOrder = gl ? -4 : -5; room.add(I); }); } }
  // it goes up when a zone is picked; should its file be slow, the plain one stands by the time the eyes have come down
  let built = 0; const raise = m => { if(built === 2 || !alive) return; built = 2; build(m); shown = -1; seenAt = ''; kick(); }, prep = () => { if(!built){ built = 1; ready.then(rooms).then(raise); } };
  function build(m3){ const q = seed(77), cin = L.blocks.some(b => b.k === 'cinema'), pw = DAY ? 7 : cin ? 1.6 : 5, X0 = x0 - pw, X1 = x1 + pw, Z0 = z0 - (cin ? .6 : DAY ? 5 : 2.5), Z1 = z1 + (DAY ? 9 : 4), w = X1 - X0, d = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    const walls = [[cx, Z0, w, 0], [cx, Z1, w, Math.PI], [X0, cz, d, Math.PI / 2], [X1, cz, d, -Math.PI / 2]];   // before the hall, behind it, its left and its right
    const row = (wall, unit, f) => { const [x, z, len, ry] = wall, n = Math.max(1, Math.round(len / unit)), B0 = M4(x, 0, z, 1, 1, 1, 0, ry); return f(n, (j, y = 0, sy = 1, dz = 0, edge = 0) => B0.clone().multiply(M4(-len / 2 + (j + (edge ? 0 : .5)) * len / n, y, dz, edge ? 1 : len / n / unit, sy, 1))); };
    if(DAY){ const HH = 4.8, N = 3, deepW = 3.2;
      if(m3) walls.forEach((wl, i) => { const A = [], B = [], U3 = [], E = [], EU = [], rail = [], post = [], pot = [];   // a wall at a time, so those out of sight are not drawn. E: past a corner, the walk goes on without its edge
        row(wl, 8, (n, at) => { for(let y = 0; y < N; y++) for(let j = -1; j <= n; j++){ const out = j < 0 || j === n; (y ? (out ? EU : U3) : out ? E : (i + j) % 2 ? A : B).push(at(j, y * HH)); if(y && !out) rail.push(at(j, y * HH)); if(!out) post.push(at(j, y * HH, 1, -.55, 1)); if(!y && !out && j % 2) pot.push(at(j, 0, 1, .42, 1)); } });
        lay3(m3, [['mallA', A], ['mallB', B], ['mallU', U3], ['mallA', E, 'band'], ['mallU', EU, 'band'], ['rail', rail], ['column', post], ['planter', pot]]); });
      else {
      // shop fronts, seen softly: lit panes between pale walls
      const shop = v => cv(512, 128, (g, W2, H2) => { const s = document.createElement('canvas'); s.width = 128; s.height = 32; const c = s.getContext('2d'); c.save(); c.fillStyle = '#d9d3c9'; c.fillRect(0, 0, 128, 32); let x = 2; while(x < 126){ const a = 12 + q() * 16, warm = ['#fff3df', '#fbe6cc', '#f4efe8', '#e9f0f4', '#ffeede'][q() * 5 | 0]; c.fillStyle = '#6f6a63'; c.fillRect(x - .6, 5.4, a + 1.2, 27); const e = c.createLinearGradient(0, 6, 0, 32); e.addColorStop(0, '#fffdf8'); e.addColorStop(.4, warm); e.addColorStop(1, '#d3c2ab'); c.fillStyle = e; c.fillRect(x, 6, a, 26); for(let y = 13; y < 30; y += 5.5){ let u = 1; while(u < a - 1.5){ const e2 = .8 + q() * 2.4; c.globalAlpha = .05 + q() * .1; c.fillStyle = ['#7a5e4a', '#b98078', '#7d8a94', '#d8c4a4', '#5c5650', '#94a294'][q() * 6 | 0]; c.fillRect(x + u, y + q() * 1.2, e2, 3.6); u += e2 + q() * .8; } c.globalAlpha = .1; c.fillStyle = '#8b7a66'; c.fillRect(x, y + 4.6, a, .7); } c.globalAlpha = 1; for(let u = 3; u < a - 1; u += 5){ const L1 = c.createRadialGradient(x + u, 8, 0, x + u, 9, 6); L1.addColorStop(0, 'rgba(255,255,250,.95)'); L1.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = L1; c.fillRect(x, 6, a, 14); } c.fillStyle = '#f7f4ee'; c.fillRect(x, 1.6, a, 3); x += a + 2.5; }
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W2, H2); const e = g.createLinearGradient(0, 0, 0, H2); e.addColorStop(0, 'rgba(60,50,40,.28)'); e.addColorStop(.25, 'rgba(60,50,40,0)'); e.addColorStop(1, 'rgba(60,50,40,.12)'); g.fillStyle = e; g.fillRect(0, 0, W2, H2); });
      const soff = paint(cv(256, 64, (g, a, b) => { g.fillStyle = '#d5d1ca'; g.fillRect(0, 0, a, b); for(let i = 0; i < 4; i++){ const c = g.createRadialGradient(32 + i * 64, 32, 0, 32 + i * 64, 32, 26); c.addColorStop(0, '#ffffff'); c.addColorStop(.18, '#fffaf0'); c.addColorStop(.3, 'rgba(255,248,235,.35)'); c.addColorStop(1, 'rgba(255,248,235,0)'); g.fillStyle = c; g.fillRect(i * 64, 0, 64, b); } }), { side:THREE.DoubleSide }), band1 = paint(cv(8, 64, (g, a, b) => { const e = g.createLinearGradient(0, 0, 0, b); e.addColorStop(0, '#fbfaf7'); e.addColorStop(.75, '#ebe8e2'); e.addColorStop(1, '#c9c4bb'); g.fillStyle = e; g.fillRect(0, 0, a, b); })), glass = paint('#cfe0e6', { opacity:.26, depthWrite:false, side:THREE.DoubleSide }), hand = paint('#8d9196');
      many(soff.map, 3, 1);
      for(const [x, z, len, ry] of walls){ const G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; room.add(G); const at = (g, m, a, b, c, rx = 0) => { const e = put(g, m, a, b, c, 0, rx); G.add(e); return e; }, L2 = len + deepW * 2;
        for(let i = 0; i < N; i++){ const t = many(shop(i), Math.max(1, Math.round(L2 / 17)), 1); at(new THREE.PlaneGeometry(L2, HH - .5), paint(t), 0, i * HH + (HH - .5) / 2, -deepW); at(new THREE.PlaneGeometry(L2, deepW), soff, 0, (i + 1) * HH - .5, -deepW / 2, Math.PI / 2); at(new THREE.PlaneGeometry(len, .62), band1, 0, (i + 1) * HH - .19, 0);
          if(i){ at(new THREE.PlaneGeometry(len, 1.05), glass, 0, i * HH + .12 + .53, .02).renderOrder = -4; at(new THREE.BoxGeometry(len, .06, .07), hand, 0, i * HH + 1.2, .02); } }
        const n = Math.max(1, Math.round(len / 8)); for(let i = 0; i <= n; i++) at(new THREE.CylinderGeometry(.42, .42, HH * N, 20, 1, true), colm(), -len / 2 + len * i / n, HH * N / 2, -.55); } }
      put(new THREE.PlaneGeometry(w, d), paint(cv(512, 512, (g, a) => { g.fillStyle = '#e6e4df'; g.fillRect(0, 0, a, a); g.fillStyle = '#d2cfc8'; g.fillRect(a * .17, a * .1, a * .66, a * .8); for(let i = 0; i < 4; i++) for(let j = 0; j < 7; j++){ g.fillStyle = '#fdfeff'; g.fillRect(a * (.19 + i * .157), a * (.115 + j * .111), a * .145, a * .1); } for(let i = 0; i < 12; i++) for(const x of [.07, .93]){ const c = g.createRadialGradient(a * x, a * (i + .5) / 12, 0, a * x, a * (i + .5) / 12, 13); c.addColorStop(0, '#fff'); c.addColorStop(.3, '#fffaf0'); c.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = c; g.fillRect(a * x - 14, a * (i + .5) / 12 - 14, 28, 28); } })), cx, HH * N, cz, 0, Math.PI / 2);
      const far = new THREE.MeshStandardMaterial({ color:T0.stone, map:stone(), roughness:.32, transparent:true, opacity:0 }); far.userData.o = 1; roomMats.push(ground(far, { mir:'floor', gloss:.42, lm:true })); const g = new THREE.PlaneGeometry(w + deepW * 2, d + deepW * 2), u = g.attributes.uv; for(let i = 0; i < 4; i++) u.setXY(i, g.attributes.position.getX(i) + cx, g.attributes.position.getY(i) - cz); const f = put(g, far, cx, -.004, cz, 0, -Math.PI / 2); f.renderOrder = -6; floors.push(f); return; }
    const HH = cin ? 7.5 : clamp(SPAN * .26, 7, 15), tone = cin ? ['#221a22', '#0d0a0f'] : ['#26222d', '#0b0a0f'];
    if(m3){ const D2 = [], G2 = [], u = cin ? 3.2 : 4, tone3 = cin ? .55 : .5; walls.forEach((wl, i) => row(wl, i ? u : 4, (n, at) => { const S2 = []; for(let j = 0; j < n; j++) (i ? S2 : D2).push(at(j, 0, HH / (i && cin ? 7.5 : 10))); lay3(m3, [[cin ? 'cinema' : 'hall', S2]], tone3); }));
      const a = Math.ceil(w / 5), b = Math.ceil(d / 5); for(let i = 0; i < a; i++) for(let j = 0; j < b; j++) G2.push(M4(X0 + (i + .5) * w / a, HH, Z0 + (j + .5) * d / b, w / a / 5, 1, d / b / 5));
      lay3(m3, [['drape', D2], ['grid', G2]], tone3); }
    // panels up the walls, washed from above by small lamps
    const wall = (front) => cv(512, 256, (g, a, b) => { const e = g.createLinearGradient(0, 0, 0, b); e.addColorStop(0, tone[1]); e.addColorStop(.55, tone[0]); e.addColorStop(1, tone[1]); g.fillStyle = e; g.fillRect(0, 0, a, b);
      if(front){ for(let i = 0; i < 64; i++){ const c = g.createLinearGradient(i * 8, 0, i * 8 + 8, 0); c.addColorStop(0, 'rgba(0,0,0,.55)'); c.addColorStop(.5, 'rgba(255,255,255,.035)'); c.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = c; g.fillRect(i * 8, 0, 8, b); } return; }
      for(let i = 0; i < 8; i++){ g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(i * 64, 0, 2.5, b); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(i * 64 + 2.5, 0, 1.5, b); if(i % 2 === 0){ const c = g.createRadialGradient(i * 64 + 32, b * .3, 0, i * 64 + 32, b * .42, b * .42); c.addColorStop(0, cin ? 'rgba(255,196,130,.5)' : 'rgba(210,190,255,.2)'); c.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = c; g.fillRect(i * 64 - 24, 0, 112, b); if(cin){ g.fillStyle = '#ffe2b8'; g.fillRect(i * 64 + 28, b * .27, 8, 15); } } } for(const y of [.36, .7]){ g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, b * y, a, 2); } });
    if(!m3) walls.forEach(([x, z, len, ry], i) => put(new THREE.PlaneGeometry(len, HH), paint(many(wall(i === 0), Math.max(1, Math.round(len / 16)), 1)), x, HH / 2, z, ry));
    if(!m3) put(new THREE.PlaneGeometry(w, d), paint(cv(512, 512, (g, a) => { g.fillStyle = '#0c0b10'; g.fillRect(0, 0, a, a); g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for(let i = 0; i <= 16; i++){ g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, a); g.moveTo(0, i * 32); g.lineTo(a, i * 32); g.stroke(); } const e = g.createLinearGradient(0, a, 0, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.4)'); for(let i = 0; i < 5; i++) for(let j = 0; j < 6; j++){ const x = a * (i + .5) / 5, y = a * (j + .7) / 6.4, c = g.createRadialGradient(x, y, 0, x, y, 15); c.addColorStop(0, 'rgba(255,232,205,.85)'); c.addColorStop(.18, 'rgba(255,225,195,.4)'); c.addColorStop(1, 'rgba(255,220,190,0)'); g.fillStyle = c; g.fillRect(x - 15, y - 15, 30, 30); } })), cx, HH, cz, 0, Math.PI / 2);
    const g0 = put(new THREE.PlaneGeometry(w, d), paint('#16141b'), cx, -.02, cz, 0, -Math.PI / 2); g0.renderOrder = -6;
    if(!cin){ const s = light('#c86aa8', blob, .0); s.userData.o = .34; roomMats.push(s); const e = put(new THREE.PlaneGeometry(stageW * 1.5, HH * 1.7), s, stageAt.x, HH * .5, Z0 + .3); e.renderOrder = -4; } }
  const colm = () => memo('colm', () => paint(cv(128, 8, (g, a, b) => { const e = g.createLinearGradient(0, 0, a, 0); [[0, '#e9e6e0'], [.25, '#fbfaf7'], [.5, '#cfcac1'], [.75, '#b5afa5'], [1, '#e9e6e0']].forEach(s => e.addColorStop(...s)); g.fillStyle = e; g.fillRect(0, 0, a, b); })));

  /* ---- names: always face the reader, one size whatever the zoom ---- */
  const tags = names.map(n => { const [text, x, y, z, kind, zone, sec] = n; const zn = kind === 'zone', dot = zn, px = zn ? (sec.small || text.length > 7 ? 10.5 : 11.5) : 10, S = 4, th = /[\u0E00-\u0E7F]/.test(text), sp = th ? 0 : kind === 'stage' ? 3 : .3;
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = `${kind === 'stage' || zn ? 700 : 600} ${px * S}px ${FAMILY}`; g.font = font; if('letterSpacing' in g) g.letterSpacing = sp * S + 'px'; const tw = g.measureText(text).width, dw = dot ? 10.5 * S : 0, pad = (zn ? 7.5 : 6) * S, H = Math.round((px + (zn ? 8.5 : 7)) * S), W = Math.round(Math.max(H, tw + dw + pad * 2)), mg = 6 * S; c.width = W + mg * 2; c.height = H + mg * 2;
    g.font = font; if('letterSpacing' in g) g.letterSpacing = sp * S + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = c.width / 2, cy = c.height / 2, pill = () => { g.beginPath(); g.roundRect(mg, mg, W, H, H / 2); };
    if(zn){ g.shadowColor = 'rgba(20,16,30,.32)'; g.shadowBlur = 5 * S; g.shadowOffsetY = 1.5 * S; g.fillStyle = '#fff'; pill(); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = zone.color; g.beginPath(); g.arc(mg + pad + 3.6 * S, cy, 3.6 * S, 0, 7); g.fill(); g.strokeStyle = 'rgba(20,16,30,.18)'; g.lineWidth = .6 * S; g.stroke(); g.fillStyle = '#1d1a22'; }
    else { g.fillStyle = DAY ? 'rgba(255,255,255,.8)' : 'rgba(20,17,26,.6)'; pill(); g.fill(); g.fillStyle = DAY ? '#4a4532' : '#DAD5E2'; }
    g.fillText(text, cx + dw / 2 + sp * S / 2, cy + px * S * (th ? .1 : .045));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:t, transparent:true, depthTest:false, depthWrite:false, sizeAttenuation:false, toneMapped:false })); s.position.set(x, y, z); s.renderOrder = 20 + (zn ? 2 : 0); s.userData = { w:c.width / S, h:c.height / S, zone:zone && zone.id, off:zone && zone.off, y, kind }; hall.add(s); return s; });

  const ready = (() => { const load = src => new Promise(ok => { if(!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    return Promise.all([Promise.all([kit(), crowd.length ? folk(false) : null]).then(([m, f]) => { if(!alive) return; KITS = m; dress(m); if(f) enter(f); }), load(o.logo), ...(DAY ? [load(o.sky.bg), load(o.sky.clocks), load(o.sky.seeds)] : [])]).then(([, l, a, c, s]) => { if(!alive) return; bake(); Object.assign(SKY, { bg:a, clocks:c }); if(l || a) lit.forEach(f => f(l));
      if(s){ const t = new THREE.Texture(s); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; seeds.forEach(e => { e.m.map = t; e.m.needsUpdate = true; e.q.visible = true; }); } kick(); }); })();

  /* ---- the camera: over the hall, by the plan's own yaw, tilt and window; or a pair of eyes in a zone ---- */
  const FIT = []; Object.values(L.sections).forEach(q => PT(q.pts).forEach(p => FIT.push(new V3(p[0], .6, p[1])))); for(const b of L.blocks.concat(L.dress || [])) if(b.k !== 'par' && b.k !== 'mast') { const top = b.k === 'led' || b.k === 'print' ? span(b).reduce((a, c) => a + c) : ((b.z0 || 0) + b.h) / UP; PT(b.pts).forEach(p => FIT.push(new V3(p[0], top, p[1]))); }
  let W = 0, H = 0, fit = null, last = null, eye = null, fly = null, raf = 0, near = null;
  const q0 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const pose = (yaw, pitch, D) => { const a = yaw * RAD, p = pitch * RAD; camera.position.set(D * Math.sin(p) * Math.sin(a), D * Math.cos(p), D * Math.sin(p) * Math.cos(a)); eu.set(-(Math.PI / 2 - p), a, 0); camera.quaternion.setFromEuler(eu); };
  function frame(){ const v = new V3(); let D = SPAN * 2.4, mx = 0, my = 0; camera.clearViewOffset(); camera.fov = FOV; camera.aspect = W / H; camera.updateProjectionMatrix();
    for(let n = 0; n < 14; n++){ let a = 9, b = -9, c = 9, d = -9; for(const yaw of [-20, -12, 0, 12, 20]){ pose(yaw, o.pitch || 46, D); camera.updateMatrixWorld(); for(const p of FIT){ v.copy(p).project(camera); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); d = Math.max(d, v.y); } }
      mx = (a + b) / 2; my = (c + d) / 2; const e = Math.max((b - a) / 1.94, (d - c) / 1.92); D *= lerp(1, e, .9); if(Math.abs(e - 1) < .004) break; }
    fit = { D, mx, my }; }
  const wide = () => ({ fov:FOV, x:0, y:0, w:1, h:1 });
  function set(st, v){   // v: the window onto the scene, as shares of the whole view
    pose(st.yaw, st.pitch, fit.D); const w = v ? v.w : 1, h = v ? v.h : 1; return { p:camera.position.clone(), q:camera.quaternion.clone(), fov:FOV, x:(v ? v.x : 0) + fit.mx / 2, y:(v ? v.y : 0) - fit.my / 2, w, h }; }
  function use(c){ camera.position.copy(c.p); camera.quaternion.copy(c.q); camera.fov = c.fov; camera.near = clamp((c.p.y - 3) * .3, .08, 60); camera.far = SPAN * 6; camera.aspect = W / H; camera.setViewOffset(W, H, c.x * W, c.y * H, c.w * W, c.h * H); camera.updateProjectionMatrix(); cur = c; }
  let cur = null;
  const eyeCam = () => { eu.set(eye.pitch, eye.yaw, 0); return { p:new V3(eye.s.x, eye.s.y + eye.s.eye, eye.s.z + .04), q:q0.clone().setFromEuler(eu), fov:eye.fov, x:0, y:0, w:1, h:1 }; };
  const mix = (a, b, t) => ({ p:a.p.clone().lerp(b.p, t), q:a.q.clone().slerp(b.q, t), fov:lerp(a.fov, b.fov, t), x:lerp(a.x, b.x, t), y:lerp(a.y, b.y, t), w:lerp(a.w, b.w, t), h:lerp(a.h, b.h, t) });

  function render(){ raf = 0; if(!alive || !W || !last) return; const now = performance.now(); let more = false, shade = false;
    const pick = last.st.pick; Object.values(Q).forEach(q => { const y = pick === q.z.id && !eye ? .42 * Math.max(1, k * .75) * last.st.lift : 0; if(y !== q.g.position.y){ q.g.position.y = y; shade = true; }
      const want = q.z.off ? .3 : pick && !eye && pick !== q.z.id ? .28 : 1; if(Math.abs(q.dim - want) > .01){ q.dim = STILL ? want : lerp(q.dim, want, .22); more = true; } else q.dim = want;
      q.mats.forEach(m => { m.color.copy(m.userData.c).multiplyScalar(q.dim); if(DAY && !m.userData.e) m.emissive.set('#dfe8ec').multiplyScalar((1 - q.dim) * .72); if(m.userData.e) m.emissiveIntensity = pick === q.z.id && !eye ? 1.1 : m.userData.e * q.dim * (1 - amt * .85); }); });
    let c = eye ? eyeCam() : set(last.st, last.v); if(fly){ const t = clamp((now - fly.t) / fly.ms, 0, 1); c = mix(fly.from, c, eIO(t)); if(t < 1) more = true; else fly = null; }
    { const to = eye ? 1 : 0; amt = fly ? lerp(fly.a, to, clamp((now - fly.t) / fly.ms, 0, 1)) : to; const e = eIO(amt), inn = clamp((amt - .5) / .4, 0, 1); U.uReal.value = DAY ? e : lerp(.18, 1, e); sky.intensity = lerp(T0.hemi[2], T0.hemi[3], e); sun.intensity = lerp(T0.sun[1], T0.sun[2], e); wash.intensity = lerp(.12, 1, e) * WASH; scene.environmentIntensity = T0.env[1] * lerp(1, DAY ? 1 : .55, e); room.visible = inn > 0; if(inn !== shown){ shown = inn; roomMats.forEach(m => { m.opacity = m.userData.o * inn; }); } }
    use(c); const over = !eye || !!fly, z = 1 / c.h, px = 2 * Math.tan(c.fov * RAD / 2) / H / Math.pow(z, over ? .72 : 1); lift = (over ? Math.pow(z, .28) : 1) * (eye ? .82 : 1);
    tags.forEach(s => { const u = s.userData; s.visible = over; s.scale.set(u.w * px * (eye ? .82 : 1), u.h * px * (eye ? .82 : 1), 1); s.position.y = u.y + (u.zone && Q[u.zone] ? Q[u.zone].g.position.y : 0); s.material.opacity = (u.off ? .4 : u.zone ? .25 + .75 * clamp((Q[u.zone].dim - .28) / .72, 0, 1) : pick && !eye ? .5 : 1); });
    if(seeds.length){ blow(now / 1000); if(!STILL && seen && !document.hidden && !canvas.closest('.is-flat') && !gust) gust = setTimeout(() => { gust = 0; kick(); }, 42); }
    if(shade || !shaded){ renderer.shadowMap.needsUpdate = true; shaded = true; seenAt = ''; } part(); const mk = camera.matrixWorld.elements.concat(camera.projectionMatrix.elements).map(v => v.toFixed(4)).join() + pick + U.uLM.value + shown; if(mk !== seenAt && (MIR.floor || MIR.deck)){ seenAt = mk; reflect(); pace(now, true); } else pace(now, false); renderer.render(scene, camera); if(more) kick(); }
  // names that would cover one another move apart, up and down
  const v1 = new V3(); let said1 = [];
  function part(){ camera.updateMatrixWorld(); const T = tags.filter(s => { s.center.set(.5, .5); return s.visible && s.userData.kind !== 'stage'; }).map(s => { v1.copy(s.position).project(camera); return { s, x:v1.x * W / 2, y:v1.y * H / 2, y0:v1.y * H / 2, w:(s.userData.w - 12) * lift, h:(s.userData.h - 11) * lift }; });
    for(let n = 0; n < 6; n++) for(let i = 0; i < T.length; i++) for(let j = i + 1; j < T.length; j++){ const a = T[i], b = T[j], ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y); if(ox > 2 && oy > 0){ const d = oy / 2 * (a.y0 >= b.y0 ? 1 : -1); a.y += d; b.y -= d; } }
    said1 = T; T.forEach(q => { if(q.y !== q.y0) q.s.center.set(.5, .5 - (q.y - q.y0) / ((q.s.userData.h) * lift)); }); }
  let lift = 1, gust = 0, seen = true;   // the seeds move only while the plan is on the screen
  const eyes2 = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if(seen) kick(); }); if(DAY) eyes2.observe(canvas); const back = () => { if(!document.hidden) kick(); }; if(DAY) document.addEventListener('visibilitychange', back);
  let shaded = false, amt = 0, shown = 0, seenAt = ''; wash.position.set(stageAt.x, stageH + (L.blocks.some(b => b.k === 'cinema') ? 2 : 2.4), stageAt.z + 1.5); const WASH = DAY ? 6 : 12 * Math.pow(Math.max(1, k), 2);
  // a phone that cannot keep up while the plan is turned gets a slightly coarser picture and smaller mirrors
  let t9 = 0, late = 0, thrift = false; const pace = (now, on) => { const dt = now - t9; t9 = on ? now : 0; if(!on || dt === now || thrift || window.__hallFull) return; late = dt > 38 && dt < 500 ? late + 1 : Math.max(0, late - 1); if(late > 14){ thrift = true; renderer.setPixelRatio(Math.min(1.35, window.devicePixelRatio || 1)); renderer.setSize(W, H, false); } };
  function kick(){ if(!raf && alive) raf = requestAnimationFrame(render); }

  /* round a pair of eyes: the fine chairs, and nothing in the seat they are in */
  function settle(){ if(near){ near.forEach(f => f()); near = null; } if(!eye) return; near = [];
    // who steps aside for the reader's eyes: whoever is close by; among the photographers only who is in the way
    const s0 = eye.s, gone = p => { const a = p[0] - s0.x, b = p[2] - s0.z, d = Math.hypot(a, b); return s0.low ? d < .5 || (d < 1.1 && b < 0 && Math.abs(a) < .5) : s0.up == null ? d < 2.7 : d < .8 || (d < 2.7 && b < 0 && Math.abs(a) < 1.15); };
    const fine = FOLK.fine || null; if(!fine) folk(true).then(f => { if(!f) return; FOLK.fine = f; if(alive && eye){ settle(); kick(); } });
    for(const q of Object.values(Q)) for(const m of q.many){ const man = m.kind != null || m.gear, d = m.spots.map((p, i) => [Math.hypot(p[0] - eye.s.x, p[2] - eye.s.z), i]).filter(a => a[0] < (man ? 13 : 7)).sort((a, b) => a[0] - b[0]); if(!d.length) continue;
      const hide = man ? d.filter(a => (fine && !m.gear) || gone(m.spots[a[1]])) : d.slice(0, 110), old = hide.map(([, i]) => { const a = new THREE.Matrix4(); m.I[0].getMatrixAt(i, a); return [i, a]; }); if(!hide.length) continue;
      old.forEach(([i]) => m.I.forEach(I => I.setMatrixAt(i, NIL))); m.I.forEach(I => { I.instanceMatrix.needsUpdate = true; }); const show = old.filter(([i]) => man ? !gone(m.spots[i]) : Math.hypot(m.spots[i][0] - eye.s.x, m.spots[i][2] - eye.s.z) > .3); let F2 = [];
      const set3 = I => { show.forEach(([, a], n) => I.setMatrixAt(n, a)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; q.g.add(I); return I; };
      if(man && !m.gear && fine && show.length){ const A = {}; for(const key in m.A){ A[key] = new Float32Array(show.length * 3); show.forEach(([i], n) => A[key].set(m.A[key].subarray(i * 3, i * 3 + 3), n * 3)); } F2 = [set3(new THREE.InstancedMesh(figure(fine[m.kind], show.length, A), m.m, show.length))]; F2[0].userData.own = true; }
      else if(m.C && show.length){ const hi = m.fine ? ['body', 'leg'].map(k => m.fine.find(a => a.skin === k).g) : memo('hi' + m.hall, m.C.hi); F2 = [m.body, m.leg].map((mt, j) => { const I = set3(new THREE.InstancedMesh(hi[j], mt, show.length)); if(!j) show.forEach(([i], n) => { m.I[0].getColorAt(i, col); I.setColorAt(n, col); }); return I; }); }
      near.push(() => { old.forEach(([i, a]) => m.I.forEach(I => I.setMatrixAt(i, a))); m.I.forEach(I => { I.instanceMatrix.needsUpdate = true; }); F2.forEach(I => { I.removeFromParent(); if(I.userData.own) I.geometry.dispose(); I.dispose(); }); }); }
    shaded = false; }
  const face = s => { const t = new V3(clamp(s.x * .35, -2, 2) + stageAt.x, stageH + 1.35, stageAt.z), dx = t.x - s.x, dz = t.z - s.z, far = Math.hypot(dx, dz), fov = clamp(2 * Math.atan(stageW * .62 / far * H / W) / RAD, 38, 68);   // as wide as takes in the stage
    return { fov, yaw:Math.atan2(-dx, -dz), pitch:Math.atan2(t.y - s.y - s.eye, far) - fov * RAD * .09 }; };
  const go = ms => { prep(); if(built < 2) setTimeout(() => raise(null), ms + 900); fly = STILL || !cur ? null : { from:cur, t:performance.now(), ms, a:amt }; settle(); kick(); };

  const api = { ready, prep,
    get eye(){ return eye && eye.zone; },
    resize(){ const w = canvas.clientWidth, h = canvas.clientHeight; if(!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); frame(); if(last) render(); },
    draw(st, v){ last = { st, v }; if(eye && !fly) return; kick(); },
    // the zone under a spot of the picture (shares of its width and height), by its name or its floor
    pick(x, y){ if(!cur || eye) return ''; const nx = (x - .5) * W, ny = (.5 - y) * H, tag = said1.find(q => q.s.userData.zone && !q.s.userData.off && Math.abs(q.x - nx) < q.w / 2 + 2 && Math.abs(q.y - ny) < q.h / 2 + 2); if(tag) return tag.s.userData.zone;
      use(cur); camera.updateMatrixWorld(); const r = new THREE.Raycaster(), at = (dx, dy) => { r.setFromCamera(new THREE.Vector2((nx + dx) * 2 / W, (ny + dy) * 2 / H), camera); let n = (r.intersectObjects(picks, true).find(a => a.object.isMesh) || {}).object; while(n && !('zone' in n.userData)) n = n.parent; return n ? n.userData.zone : ''; };
      for(const [dx, dy] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [11, 0], [-11, 0], [0, 11], [0, -11]]){ const z = at(dx, dy); if(z) return z; } return ''; },   // a finger that lands in a gap means the zone beside it
    sit(zone){ const q = Q[zone]; if(!q || !q.spots.length) return false; const secs = [...new Set(q.spots.map(s => s.sec))], first = secs.length === 3 ? secs[1] : secs[0], T = q.spots.filter(s => s.sec === first), up = T.filter(s => s.up), S = up.length ? up : T, cx = S.reduce((t, s) => t + s.x, 0) / S.length, cz = S.reduce((t, s) => t + s.z, 0) / S.length;
      const s = S.reduce((a, b) => Math.hypot(b.x - cx, b.z - cz) < Math.hypot(a.x - cx, a.z - cz) ? b : a); eye = { zone, s, ...face(s) }; go(1100); return true; },
    step(dx, dz){ if(!eye) return; const s = eye.s; let best = null, bv = 1e9; for(const t of Q[eye.zone].spots){ const a = t.x - s.x, b = t.z - s.z, on = dx ? a * dx : b * dz, off = Math.abs(dx ? b : a); if(on < .12) continue; const v = on + off * 3.2; if(v < bv){ bv = v; best = t; } } if(!best) return false; eye.s = best; Object.assign(eye, face(best)); go(320); return true; },
    look(dx, dy){ if(!eye) return; const f = eye.fov * RAD / H; eye.yaw += dx * f; eye.pitch = clamp(eye.pitch + dy * f, -1, 1); fly = null; kick(); },
    front(){ if(eye){ Object.assign(eye, face(eye.s)); go(420); } },
    leave(){ if(eye){ eye = null; go(900); } },
    shot(w){ const h = Math.round(w * H / W), pr = renderer.getPixelRatio(), W0 = W, H0 = H, c = document.createElement('canvas'); c.width = w; c.height = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); use(cur); renderer.render(scene, camera); c.getContext('2d').drawImage(canvas, 0, 0); renderer.setPixelRatio(pr); renderer.setSize(W0, H0, false); render(); return c; },
    dispose(){ alive = false; cancelAnimationFrame(raf); clearTimeout(gust); eyes2.disconnect(); document.removeEventListener('visibilitychange', back); scene.traverse(q => { if(q.geometry) q.geometry.dispose(); if(q.isInstancedMesh) q.dispose(); (Array.isArray(q.material) ? q.material : q.material ? [q.material] : []).forEach(m => { if(m.map) m.map.dispose(); m.dispose(); }); }); [MIR.floor && MIR.floor.rt, MIR.deck && MIR.deck.rt, lmRT].forEach(t => t && t.dispose()); mc.forEach(v => v && v.isTexture && v.dispose()); if(scene.environment) scene.environment.dispose(); if(scene.background && scene.background.dispose) scene.background.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
    stats:() => ({ ...renderer.info.render }),
  };
  return api;
}

/* ---- the live element laid over the drawn plan: the picture, and the buttons that sit on it ---- */
const CSS = `.hl{ position:absolute; inset:0; opacity:0; transition:opacity .4s ease; pointer-events:none; border-radius:inherit; overflow:hidden; } .hl.on{ opacity:1; } .sp.is-flat .hl{ opacity:0; visibility:hidden; transition:opacity .35s ease, visibility 0s .35s; }
.hl canvas{ display:block; width:100%; height:100%; } .hl.is-eye{ pointer-events:auto; } .hl.is-eye canvas{ touch-action:none; cursor:grab; }
.hl button{ pointer-events:auto; border:1px solid rgba(255,255,255,.2); background:rgba(26,18,28,.82); color:#fff; font:600 13px/1 var(--font); min-height:38px; padding:0 14px; border-radius:19px; display:inline-flex; align-items:center; gap:7px; cursor:pointer; transition:scale .15s; -webkit-tap-highlight-color:transparent; } .hl button:active{ scale:.94; } .hl button:focus-visible{ outline:2px solid #fff; outline-offset:2px; } .hl button svg{ width:17px; height:17px; }
.hl [hidden]{ display:none !important; } .hl-see{ position:absolute; right:8px; bottom:8px; white-space:nowrap; } .sp .hl-see{ background:#E4457E; border-color:rgba(255,255,255,.35); }
.hl-top{ position:absolute; left:8px; right:8px; top:8px; display:flex; align-items:center; justify-content:space-between; gap:8px; } .hl-top span{ font-size:12.5px; font-weight:600; color:#fff; background:rgba(26,18,28,.72); padding:8px 12px; border-radius:16px; }
.hl-pad{ position:absolute; left:50%; bottom:8px; translate:-50% 0; display:flex; gap:6px; } .hl .hl-pad button{ width:42px; min-height:42px; padding:0; justify-content:center; border-radius:21px; }`;
const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export function mountHall(el, o){
  if(!document.getElementById('hl-css')){ const s = document.createElement('style'); s.id = 'hl-css'; s.textContent = CSS; document.head.append(s); }
  const t = (th, en) => o.en ? en : th; el.className = 'hl'; el.setAttribute('data-noloc', '');
  el.innerHTML = `<canvas aria-hidden="true"></canvas><button class="hl-see" hidden>${ic('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z')}<b></b></button>
    <div class="hl-top" hidden><button data-h="out">${ic('M15 5l-7 7 7 7')}${t('ผังรวม', 'Whole plan')}</button><span></span></div>
    <div class="hl-pad" hidden><button data-h="l" aria-label="${t('ขยับไปทางซ้าย', 'Move left')}">${ic('M15 5l-7 7 7 7')}</button><button data-h="f" aria-label="${t('ขยับไปข้างหน้า', 'Move forward')}">${ic('M5 15l7-7 7 7')}</button><button data-h="c" aria-label="${t('หันไปทางเวที', 'Face the stage')}">${ic('M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3')}</button><button data-h="b" aria-label="${t('ขยับไปข้างหลัง', 'Move back')}">${ic('M5 9l7 7 7-7')}</button><button data-h="r" aria-label="${t('ขยับไปทางขวา', 'Move right')}">${ic('M9 5l7 7-7 7')}</button></div>`;
  const cv = el.querySelector('canvas'), hall = createHall(cv, o), see = el.querySelector('.hl-see'), top = el.querySelector('.hl-top'), pad = el.querySelector('.hl-pad'); let zone = '';
  const nameOf = id => { const z = o.zones.find(q => q.id === id); return z ? /zone|โซน/i.test(z.label || '') ? z.label : t('โซน ', 'Zone ') + (z.label || z.id) : ''; };
  const eyes = on => { el.classList.toggle('is-eye', on); top.hidden = pad.hidden = !on; see.hidden = on || !zone; if(on) top.querySelector('span').textContent = t('มุมมองจำลอง · ', 'A mock view · ') + nameOf(hall.eye); if(o.onEye) o.onEye(on); };
  see.addEventListener('click', e => { e.stopPropagation(); if(hall.sit(zone)) eyes(true); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if(!b) return; e.stopPropagation(); const a = b.dataset.h; if(a === 'out'){ hall.leave(); eyes(false); } else if(a === 'c') hall.front(); else hall.step(a === 'l' ? -1 : a === 'r' ? 1 : 0, a === 'f' ? -1 : a === 'b' ? 1 : 0); });
  let at = null; cv.addEventListener('pointerdown', e => { if(!hall.eye) return; at = [e.clientX, e.clientY, e.pointerId]; try{ cv.setPointerCapture(e.pointerId); }catch(_){} });
  cv.addEventListener('pointermove', e => { if(!at || at[2] !== e.pointerId) return; hall.look(e.clientX - at[0], e.clientY - at[1]); at[0] = e.clientX; at[1] = e.clientY; }); ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { at = null; }));
  const ro = new ResizeObserver(() => hall.resize()); ro.observe(el);
  return { hall, start(st, v){ hall.resize(); hall.draw(st, v); Promise.race([hall.ready, new Promise(ok => setTimeout(ok, 2500))]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')))); },   // once its screens have their picture
    zone(id){ zone = id; if(id) hall.prep(); see.querySelector('b').textContent = t('ดูจาก ', 'See from ') + nameOf(id); if(hall.eye){ if(id && hall.sit(id)) eyes(true); else { hall.leave(); eyes(false); } } else see.hidden = !id; },
    leave(){ if(hall.eye){ hall.leave(); eyes(false); } }, dispose(){ ro.disconnect(); hall.dispose(); el.remove(); } };
}
