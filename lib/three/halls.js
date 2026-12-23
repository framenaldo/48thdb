/* The seat and zone plans in 3D (seatPlan on an event, its hall in SEAT_LAYOUTS): the same data as the drawn plan, built as real
   solids with light and shadow. index.html loads this when a sheet with a plan comes near the screen (hallSync) and lays it over the
   drawn plan, which stays as the 2D view and as what a phone without WebGL sees. Turning, tilting and zooming come from the plan's own
   state (draw), so the page's gestures and buttons work on both. A block says what it is with `k` (led, stage, stack, truss …); one
   with none is a plain box. `dress` is what is drawn here only. Nothing is drawn while nothing moves. */
import * as THREE from './three.module.min.js';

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
const slab = (pts, h, bevel = 0) => { const g = new THREE.ExtrudeGeometry(shapeOf(bevel ? inset(pts, bevel) : pts), { depth:Math.max(.001, h - bevel), bevelEnabled:bevel > 0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:2, curveSegments:4 });
  g.rotateX(-Math.PI / 2); if(bevel){ g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); } return g; };
const flat = pts => { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateX(-Math.PI / 2); g.computeBoundingBox();
  const b = g.boundingBox, p = g.attributes.position, u = g.attributes.uv; for(let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), 1 - (p.getZ(i) - b.min.z) / (b.max.z - b.min.z)); return g; };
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
const rod = (a, b, r, s = 6) => { const d = new V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), s, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };

/* chairs face the stage (-z); each comes plain, for a whole hall, and fine, for the ones round a pair of eyes */
const CHAIR = {
  // the folding chair of a floor: a shell seat and back on steel legs
  event:{ w:.45,
    lo:() => [merge([bx(.44, .05, .42, 0, .45, 0), bx(.42, .4, .035, 0, .7, .22, .14)]), merge([-.19, .19].flatMap(x => [bx(.025, .44, .025, x, .22, -.17), bx(.025, .88, .025, x, .44, .2)]))],
    hi:() => [merge([soft(.44, .055, .42, .026, 0, .455, 0), soft(.43, .36, .035, .017, 0, .72, .22, .16, .035)]),
      merge([-.2, .2].flatMap(x => [rod(new V3(x, 0, -.2), new V3(x, .44, -.12), .012), rod(new V3(x, 0, .25), new V3(x, .44, .1), .012), rod(new V3(x, .4, .14), new V3(x * .98, .86, .25), .012), rod(new V3(x, .08, -.18), new V3(x, .08, .23), .009)]).concat([rod(new V3(-.2, .41, -.12), new V3(.2, .41, -.12), .011), rod(new V3(-.2, .1, .23), new V3(.2, .1, .23), .009)]))] },
  // a hall's: a thick seat, a tall padded back, arms
  hall:{ w:.54,
    lo:() => [merge([bx(.46, .13, .45, 0, .42, 0), bx(.46, .56, .1, 0, .73, .25, .18)]), merge([-.255, .255].map(x => bx(.05, .6, .4, x, .3, .04)))],
    hi:() => [merge([soft(.46, .14, .46, .05, 0, .42, 0), soft(.47, .58, .1, .045, 0, .74, .25, .18, .03)]), merge([-.262, .262].flatMap(x => [soft(.055, .045, .38, .02, x, .63, .04), soft(.045, .6, .22, .02, x, .3, .1)]).concat([soft(.46, .5, .03, .014, 0, .68, .32, .18)]))] },
};
// someone standing: a plain figure, clothes and then head and hands, so a zone keeps its colour
const FAN = () => { const ball = (r, x, y, z) => { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(x, y, z); return g; }, limb = (a, b, r0, r1) => { const d = new V3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  const pts = new THREE.SplineCurve([[0, .8], [.12, .81], [.152, .9], [.128, 1.07], [.158, 1.24], [.168, 1.33], [.13, 1.415], [.06, 1.455], [.045, 1.5]].map(q => new THREE.Vector2(...q))).getPoints(13), tor = new THREE.LatheGeometry(pts, 14); tor.scale(1.12, 1, .72);
  const legs = [-1, 1].flatMap(s => [limb(new V3(s * .082, .9, 0), new V3(s * .088, .48, -.01), .082, .058), ball(.058, s * .088, .48, -.01), limb(new V3(s * .088, .48, -.01), new V3(s * .09, .06, .02), .058, .04), bx(.08, .06, .21, s * .092, .03, -.035)]);
  const arms = [-1, 1].flatMap(s => [ball(.054, s * .178, 1.355, 0), limb(new V3(s * .178, 1.355, 0), new V3(s * .222, 1.09, .015), .054, .041), ball(.041, s * .222, 1.09, .015), limb(new V3(s * .222, 1.09, .015), new V3(s * .19, .87, -.08), .041, .03), ball(.036, s * .187, .85, -.088)]);
  const head = new THREE.SphereGeometry(.105, 14, 10); head.scale(.9, 1.16, 1); head.translate(0, 1.61, 0);
  return [merge([tor, ...legs, ...arms, limb(new V3(0, 1.44, 0), new V3(0, 1.56, 0), .05, .045)]), head]; };
const CAMERA = () => merge([soft(.17, .12, .09, .02, 0, 1.55, -.24), (() => { const g = new THREE.CylinderGeometry(.05, .055, .22, 12); g.rotateX(Math.PI / 2); g.translate(0, 1.55, -.38); return g; })()].concat([-.17, .17].map(x => rod(new V3(x, 1.28, -.02), new V3(x * .5, 1.5, -.22), .035))));

/* The two settings: a hall in the dark for a concert or a cinema, and a bright one for อยากจะไปกับเธอ (o.sky), whose screens run its
   posters' own sky, meadow and dandelions (bg/kimi3d/, cut from the posters by the owner's word, 23 Dec 2026) */
const LOOK = {
  night:{ sky:[[0, '#262335'], [.45, '#17151f'], [1, '#0d0c12']], ground:'#15131b', base:'#2c2934', floor:'#26232d', tile:'rgba(255,255,255,.035)', hemi:['#eef0ff', '#4c4656', 1.35], sun:['#fff1e2', 2.7], env:['#121019', .6], skirt:['#17141b', '#332e3a'], deck:'#211d28', ink:'#ffffff', edge:'#ff86b6', pool:.55, glow:.34, expo:1.05, tint:.08 },
  day:{ sky:[[0, '#a9d2ee'], [.42, '#d3e7f3'], [1, '#e6eff2']], ground:'#d3dfe6', base:'#ffffff', floor:'#efede7', tile:'rgba(120,110,80,.10)', hemi:['#ffffff', '#cfc8b6', 1.55], sun:['#fff4e0', 2.35], env:['#e6eef4', .5], skirt:['#3f3b2d', '#665f49'], deck:'#e3ded1', ink:'#4a4532', edge:'#ffffff', pool:0, glow:.2, expo:1, tint:0 },
};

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

  /* ---- a dark room for the shiny things to mirror ---- */
  { const env = new THREE.Scene(), wall = (c, k, w, h, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(k), side:THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    env.background = new THREE.Color(T0.env[0]); wall('#fff4ea', 5, 5, 2, -4, 9, 2, 0, Math.PI / 2); wall('#ffd9ea', 4, 8, 2, 3, 9, -3, 0, Math.PI / 2); if(!DAY){ wall('#F06C9B', 2.4, 9, 4, 0, 3, -10); wall('#7fd6d0', 1.6, 6, 5, 10, 3, 0, Math.PI / 2); wall('#b7a6ff', 1.4, 6, 5, -10, 3, 0, Math.PI / 2); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .05).texture; scene.environmentIntensity = T0.env[1]; pm.dispose(); env.traverse(q => { if(q.geometry){ q.geometry.dispose(); q.material.dispose(); } }); }
  scene.background = cv(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); T0.sky.forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); });

  /* ---- floor ---- */
  const F = PT(L.floor), xs = F.map(p => p[0]), zs = F.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), SPAN = Math.max(x1 - x0, z1 - z0);
  const k = SPAN / 14;   // light and marks grow with the hall
  const base3 = .16 * Math.max(1, k * .8);   // the hall stands on a plate, as a model does
  { const g = new THREE.CircleGeometry(SPAN * 1.7, 64); g.rotateX(-Math.PI / 2);
    add(g, new THREE.MeshStandardMaterial({ color:T0.ground, roughness:.9, transparent:true, alphaMap:memo('fade', () => cv(256, 256, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, w * .16, w / 2, w / 2, w / 2); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); c.fillStyle = r; c.fillRect(0, 0, w, w); })) }), hall, 2, 0, -base3 - .04 * k, 0);
    const F2 = round(F, .5 * Math.max(1, k * .8)), bev = Math.min(.05 * k, base3 / 3); add(slab(F2, base3, bev), new THREE.MeshStandardMaterial({ color:T0.base, roughness:.7 }), hall, 3, 0, -base3 - .006 * k, 0);
    const step = SPAN > 30 ? 4 : 1.2, map = cv(128, 128, (g2, w) => { g2.fillStyle = T0.floor; g2.fillRect(0, 0, w, w); g2.strokeStyle = T0.tile; g2.lineWidth = 2; g2.strokeRect(0, 0, w, w); }); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set((x1 - x0) / step, (z1 - z0) / step); map.anisotropy = 8;
    add(flat(inset(F2, bev)), new THREE.MeshStandardMaterial({ map, roughness:DAY ? .34 : .4, metalness:0 }), hall, 2, 0, 0, 0); }

  /* ---- light: a soft key from above the crowd's left, the stage's own wash ---- */
  scene.add(new THREE.HemisphereLight(...T0.hemi));
  const sun = new THREE.DirectionalLight(...T0.sun); sun.position.set(-SPAN * .42, SPAN * .95, SPAN * .3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005 * Math.max(1, k * .7); sun.shadow.normalBias = .03 * Math.max(1, k); sun.shadow.radius = 6;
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
  const grille = memo('gr', () => cv(128, 128, (g, w) => { g.fillStyle = '#1b181d'; g.fillRect(0, 0, w, w); g.fillStyle = '#322d35'; for(let y = 0; y < w; y += 8) for(let x = (y / 8 % 2) * 4; x < w; x += 8){ g.beginPath(); g.arc(x + 2, y + 2, 1.7, 0, 7); g.fill(); } g.strokeStyle = '#0d0b0e'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, w - 6); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w * .6, w * .27, 0, 7); g.stroke(); g.beginPath(); g.arc(w / 2, w * .2, w * .09, 0, 7); g.stroke(); }));
  const cabinet = (w, h, d, x, y, z, rx = 0) => { const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.x = rx; hall.add(G); add(soft(w, h, d, Math.min(.035, d / 5)), mat('#201c22', { roughness:.55 }), G); add(new THREE.PlaneGeometry(w * .9, h * .9), memo('grm', () => new THREE.MeshStandardMaterial({ map:grille, roughness:.7 })), G, 2, 0, 0, d / 2 + .006); return G; };
  const steel = () => mat('#c3c8cf', { roughness:.32, metalness:.75 });
  function lattice(a, b, s){   // a box truss from a to b
    const d = new V3().subVectors(b, a), n = Math.max(1, Math.round(d.length() / (s * 1.25))), up = Math.abs(d.y) > .5 * d.length() ? new V3(1, 0, 0) : new V3(0, 1, 0), u = new V3().crossVectors(d, up).normalize().multiplyScalar(s / 2), v = new V3().crossVectors(u, d).normalize().multiplyScalar(s / 2), C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], r = Math.max(.016, s * .07), g = [];
    const at = (t, c) => new V3().copy(a).addScaledVector(d, t).addScaledVector(u, c[0]).addScaledVector(v, c[1]);
    C.forEach((c, i) => { g.push(rod(at(0, c), at(1, c), r)); for(let j = 0; j < n; j++){ const c2 = C[(i + 1) % 4]; g.push(rod(at(j / n, j % 2 ? c2 : c), at((j + 1) / n, j % 2 ? c : c2), r * .55, 4)); } });
    add(merge(g), steel()); }
  const beamTex = memo('beam', () => cv(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.25, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }));
  const beams = [];
  function beam(from, to, c, r = .5, op = .2){ if(DAY) return; const d = new V3().subVectors(to, from), l = d.length(), g = new THREE.CylinderGeometry(.05, r, l, 20, 1, true); g.translate(0, -l / 2, 0); const q = add(g, light(c, beamTex, op, { side:THREE.DoubleSide }), hall, 0, from.x, from.y, from.z); q.quaternion.setFromUnitVectors(new V3(0, -1, 0), d.normalize()); q.renderOrder = 3; beams.push(q); }
  const COLS = ['#ff6fae', '#8fd8ff', '#ffd9a0', '#b79bff'];
  function mover(x, y, z, aim, c, hang){ const G = new THREE.Group(); G.position.set(x, y, z); hall.add(G); const s = hang ? -1 : 1, m = mat('#221d25', { roughness:.45, metalness:.2 });
    add(soft(.3, .1, .26, .03), m, G, 3, 0, s * .05, 0); [-1, 1].forEach(i => add(new THREE.BoxGeometry(.035, .26, .1), m, G, 3, i * .15, s * .2, 0));
    const h = new THREE.CylinderGeometry(.1, .125, .28, 16); h.rotateX(Math.PI / 2); const q = add(h, m, G, 3, 0, s * .28, 0), from = new V3(x, y + s * .28, z); q.lookAt(aim); const e = add(new THREE.CircleGeometry(.09, 16), new THREE.MeshBasicMaterial({ color:c, toneMapped:false }), q, 0, 0, 0, .142); e.renderOrder = 1; beam(from.addScaledVector(new V3().subVectors(aim, from).normalize(), .14), aim, c, .34 * Math.max(1, k * .55)); }

  const names = [];   // [text, x, y, z, kind]
  let stageAt = new V3(0, 1.2, z0), stageH = 0, stageW = (x1 - x0) * .8; { const c = L.blocks.find(q => q.k === 'cinema'); if(c){ stageAt.set(0, 0, Z(c.pts[2][1])); stageH = .9; } } { const b = L.blocks.find(q => q.text === 'STAGE'); if(b) stageH = b.h / UP; }
  function stage(b){ const p = PT(b.pts), h = b.h / UP, y = b.z0 ? b.z0 / UP : 0, X0 = Math.min(...p.map(q => q[0])), X1 = Math.max(...p.map(q => q[0])), Z0 = Math.min(...p.map(q => q[1])), Z1 = Math.max(...p.map(q => q[1])); stageH = h;
    const skirt = memo('skirt', () => { const t = cv(64, 8, (g, w, H) => { const q = g.createLinearGradient(0, 0, w, 0); [[0, T0.skirt[0]], [.4, T0.skirt[1]], [1, T0.skirt[0]]].forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, H); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1); return new THREE.MeshStandardMaterial({ map:t, roughness:.95 }); });
    const top = b.deck ? new THREE.MeshStandardMaterial({ roughness:.38, map:cv(256, 256, (g, w) => { for(let i = 0; i < 8; i++){ g.fillStyle = ['#4a3831', '#43322c', '#503d35', '#463530'][i * 5 % 4]; g.fillRect(0, i * 32, w, 31); g.fillStyle = '#2b201c'; g.fillRect(0, i * 32 + 31, w, 1); } }) }) : new THREE.MeshStandardMaterial({ color:T0.deck, roughness:.28, metalness:.05 });
    add(slab(p, h), skirt, hall, 3, 0, y, 0); add(flat(p), top, hall, 2, 0, y + h + .004, 0);
    const line = p.map((a, i) => { const c = p[(i + 1) % p.length]; return rod(new V3(a[0], h, a[1]), new V3(c[0], h, c[1]), .013 * Math.max(1, k * .55)); }); add(merge(line), new THREE.MeshBasicMaterial({ color:T0.edge, toneMapped:false }), hall, 0, 0, y, 0);
    // pools of light on it
    const pool = cv(512, 256, (g, w, H) => { g.globalCompositeOperation = 'lighter'; [[.2, .5, '#ff5f9d'], [.42, .55, '#ffd2a6'], [.62, .5, '#9fc6ff'], [.84, .5, '#c08bff']].forEach(([x, y2, c]) => { const r = g.createRadialGradient(w * x, H * y2, 0, w * x, H * y2, H * .62); r.addColorStop(0, c); r.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = .75; g.fillStyle = r; g.fillRect(0, 0, w, H); }); });
    const q = add(flat(p), light('#ffffff', pool, T0.pool), hall, 0, 0, y + h + .01, 0); q.renderOrder = 1;
    { const dz = Z1 - Z0, th = Math.min(dz * .42, (X1 - X0) * .1, 3.4), zc = dz < 2.4 ? (Z0 + Z1) / 2 : Z(b.at[1]), t = cv(1024, 200, (g, w, H) => { g.font = `700 150px ${FAMILY}`; if('letterSpacing' in g) g.letterSpacing = '34px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.deck ? '#fff' : T0.ink; g.fillText('STAGE', w / 2 + 17, H / 2 + 8); });   // lettered on the deck itself
      const g = new THREE.PlaneGeometry(th * 1024 / 200, th); g.rotateX(-Math.PI / 2); const s = add(g, new THREE.MeshBasicMaterial({ map:t, transparent:true, opacity:.92, depthWrite:false, toneMapped:false }), hall, 0, X(b.at[0]), y + h + .014 * Math.max(1, k), zc); s.renderOrder = 2; } stageAt = new V3((X0 + X1) / 2, h, Math.min(Z1, Z0 + 4)); stageW = X1 - X0; }
  function draw3(b){ const p = PT(b.pts), w = p[1][0] - p[0][0], d = p[2][1] - p[1][1], y = (b.z0 || 0) / UP, h = b.h / UP, cx = p[0][0] + w / 2, cz = p[1][1] + d / 2, K = b.k || (b.text === 'STAGE' ? 'stage' : '');
    if(K === 'stage') return stage(b);
    if(K === 'led' || K === 'cinema' || K === 'print') return screen(b, K);
    if(K === 'stack') return cabinet(w, h, d, cx, y + h / 2, cz);
    if(K === 'array'){ const n = Math.max(3, Math.round(h / .3)); for(let i = 0; i < n; i++) cabinet(w, h / n * .96, d, cx, y + h - (i + .5) * h / n, cz + i * i * .012, .02 + i * .035); return; }
    if(K === 'mon'){ const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, h), new THREE.Vector2(d * .1, h)]), { depth:w, bevelEnabled:false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return add(g, mat('#241f27', { roughness:.55 }), hall, 3, cx, y, cz); }
    if(K === 'truss'){ const s = Math.min(w, d, .4); return h > Math.max(w, d) ? lattice(new V3(cx, y, cz), new V3(cx, y + h, cz), s) : lattice(new V3(p[0][0], y + h / 2, cz), new V3(p[1][0], y + h / 2, cz), Math.max(.24, h)); }
    if(K === 'par'){ const a = b.aim ? new V3(X(b.aim[0]), b.aim[2] || .9, Z(b.aim[1])) : new V3(0, 1, z0); return mover(cx, y, cz, a, COLS[b.c || 0], b.hang); }
    if(K === 'mover'){ const a = new V3(cx * 1.35, y + 3.6, cz + 1.7); return mover(cx, y, cz, a, COLS[Math.abs(Math.round(cx * 2)) % 4]); }
    if(K === 'bar'){ add(soft(w, h * .7, d, .03), mat('#231e26', { roughness:.5 }), hall, 3, cx, y + h * .35, cz); return add(new THREE.BoxGeometry(w * .94, .025, d * .5), new THREE.MeshBasicMaterial({ color:'#9ff0bd', toneMapped:false }), hall, 0, cx, y + h * .72, cz); }
    if(K === 'pole'){ return add(new THREE.CylinderGeometry(w / 2, w / 2, h, 12), steel(), hall, 3, cx, y + h / 2, cz); }
    if(K === 'post'){ add(new THREE.CylinderGeometry(.03, .03, h, 12), steel(), hall, 3, cx, y + h / 2, cz); return add(new THREE.CylinderGeometry(.15, .17, .035, 20), steel(), hall, 3, cx, .02, cz); }
    if(K === 'seat') return add(merge([soft(w, .07, d, .03, 0, h, 0)].concat([-1, 1].flatMap(i => [-1, 1].map(j => rod(new V3(i * w * .42, 0, j * d * .4), new V3(i * w * .42, h, j * d * .4), .012))))), mat('#38313b', { roughness:.6 }), hall, 3, cx, y, cz);
    if(K === 'back') return add(soft(w, h * .8, .05, .02), mat('#38313b', { roughness:.6 }), hall, 3, cx, y + h * .6, cz);
    if(K === 'desk'){ add(slab(p, h, .02), mat('#2c2530', { roughness:.7 }), hall, 3, 0, y, 0); const n = Math.max(2, Math.round(w / 2.6)); for(let i = 0; i < n; i++){ const x = p[0][0] + w * (i + .5) / n; add(soft(1.7, .72, .6, .03), mat('#1b171e', { roughness:.6 }), hall, 3, x, y + h + .36, cz); add(bx(1.4, .04, .42, 0, 0, 0, .12), mat('#3b3440', { roughness:.4, metalness:.3 }), hall, 3, x, y + h + .75, cz + .05); [-.38, .38].forEach(q => add(bx(.56, .34, .02), new THREE.MeshBasicMaterial({ color:'#6fb5d8', toneMapped:false }), hall, 0, x + q, y + h + 1, cz - .2)); } if(b.text) names.push([b.text, X(b.at[0]), y + h + 1, Z(b.at[1]), 'dark']); return; }
    const col = K === 'wall' ? '#6f6672' : K === 'step' ? '#a59ca3' : K === 'rope' ? '#3f5fe0' : K === 'dark' ? '#2a232d' : b.side && b.side[0] === '#' ? b.side : '#3a3139';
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
  // the soft dark under whatever stands on a floor
  function foot(q, s, P){ const g = memo('ft' + s, () => { const a = new THREE.PlaneGeometry(s, s); a.rotateX(-Math.PI / 2); a.translate(0, .012, 0); return a; }), I = new THREE.InstancedMesh(g, memo('ftm', () => new THREE.MeshBasicMaterial({ color:'#1b1a24', map:blob, transparent:true, opacity:DAY ? .34 : .5, depthWrite:false, toneMapped:false })), P.length); P.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(p[3] || 1); dummy.updateMatrix(); I.setMatrixAt(i, dummy.matrix); }); I.userData.foot = true; I.renderOrder = 1; return I; }
  for(const [name, sec] of Object.entries(L.sections)){ const z = zoneOf[name]; if(!z) continue;
    const q = Q[z.id], G = new THREE.Group(); G.userData.zone = z.off ? '' : z.id; q.g.add(G); picks.push(G);
    const lv = L.levels[sec.level], base = Math.max(.05, (sec.m != null && !lv.rise ? sec.m : lv.m) || 0), S = L.seats && L.seats[name], pts = S && lv.rise ? PT(sec.pts) : round(PT(sec.pts), .22 * Math.max(1, k * .8)), props = (L.props || []).filter(p => p.sec === name && p.k === 'seat'), seated = !!(S || props.length);
    const side = own(q, new THREE.MeshStandardMaterial({ color:deep(z.color, S ? .5 : .22), roughness:.75 })), top = own(q, new THREE.MeshStandardMaterial({ color:deep(z.color, S ? .58 : T0.tint), roughness:.8 })), edge = own(q, new THREE.MeshStandardMaterial({ color:z.color, roughness:.5, emissive:z.color, emissiveIntensity:DAY ? .12 : .35 }));
    edge.userData.e = DAY ? .12 : .35;
    const spots = [];
    const rim = (p, y) => { const w = .05 * Math.max(1, k * .8), s = shapeOf(p); s.holes.push(new THREE.Path(inset(p, w).map(a => new THREE.Vector2(a[0], -a[1])))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); add(g, edge, G, 2, 0, y, 0); };
    if(S && lv.rise){   // a stand: a step to each row
      const [px, py] = S.p, from = sec.from || 0, T = [];
      S.g.forEach((row, r) => { const zc = Z(S.o[1] + r * py), half = py / M / 2, y = lv.m + (from + r) * lv.rise, zmin = Math.min(...pts.map(a => a[1])), zmax = Math.max(...pts.map(a => a[1]));
        const b = band(pts, r ? zc - half : zmin, r === S.g.length - 1 ? zmax : zc + half); if(b.length > 2){ T.push(slab(b, y)); const e = [Math.min(...b.map(a => a[0])), Math.max(...b.map(a => a[0])), Math.min(...b.map(a => a[1]))]; add(bx(e[1] - e[0], .03, .05, (e[0] + e[1]) / 2, y, e[2] + .02), edge, G, 0); }
        for(let j = 0; j < row.length; j++) if(row[j] === 'x') spots.push([X(S.o[0] + j * px), y, zc, r]); });
      add(merge(T), side, G);
    } else { add(slab(pts, base, .025), side, G); add(flat(inset(pts, .03)), top, G, 2, 0, base + .003, 0); rim(pts, base + .006);
      if(S) S.g.forEach((row, r) => { for(let j = 0; j < row.length; j++) if(row[j] === 'x') spots.push([X(S.o[0] + j * S.p[0]), base, Z(S.o[1] + r * S.p[1]), r]); });
      props.forEach(p => { const b = PT(p.pts); spots.push([(b[0][0] + b[1][0]) / 2, base, (b[1][1] + b[2][1]) / 2, 0]); }); }
    if(seated){ const C = CHAIR[S ? 'hall' : 'event'], s = S ? clamp(S.p[0] / M / C.w * .9, .7, 1.25) : 1, sz = S ? Math.min(s, S.p[1] / M / .7) : 1, body = own(q, new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:S ? .82 : .55 })), leg = own(q, new THREE.MeshStandardMaterial({ color:S ? deep(z.color, .72) : '#b9bec6', roughness:.45, metalness:S ? 0 : .6 }));
      const lo = memo('lo' + !!S, C.lo), n = spots.length, rnd = seed(name.charCodeAt(0) * 91 + name.length), I = [new THREE.InstancedMesh(lo[0], body, n), new THREE.InstancedMesh(lo[1], leg, n)], tint = new THREE.Color(S ? z.color : DAY ? '#f4f1ea' : '#EEE8DA');
      spots.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, S ? 0 : (rnd() - .5) * .05, 0); dummy.scale.set(s, s, sz); dummy.updateMatrix(); I.forEach(m => m.setMatrixAt(i, dummy.matrix)); I[0].setColorAt(i, col.copy(tint).multiplyScalar(.94 + rnd() * .1)); });
      if(!S) I.push(foot(q, .82, spots.map(p => [p[0], p[1], p[2] + .03, 1])));
      I.forEach(m => { m.castShadow = m.receiveShadow = !m.userData.foot; m.frustumCulled = false; G.add(m); }); q.many.push({ I, spots, C, body, leg, tint, s, hall:!!S });
      spots.forEach(p => q.spots.push({ x:p[0], y:p[1], z:p[2], eye:1.19 * Math.max(1, s), sec:name })); }
    if(sec.stand){ const b = [Math.min(...pts.map(a => a[0])), Math.max(...pts.map(a => a[0])), Math.min(...pts.map(a => a[1])), Math.max(...pts.map(a => a[1]))], rnd = seed(name.charCodeAt(name.length - 1) * 131 + 7), step = sec.gap || .82, P = [];
      const nx = Math.max(1, Math.floor((b[1] - b[0] - .3) / step)), nz = Math.max(1, Math.floor((b[3] - b[2] - .3) / step)), inn = inset(pts, .28), has = (x, z) => { let c = false; for(let i = 0, j = inn.length - 1; i < inn.length; j = i++){ const a = inn[i], e = inn[j]; if((a[1] > z) !== (e[1] > z) && x < (e[0] - a[0]) * (z - a[1]) / (e[1] - a[1]) + a[0]) c = !c; } return c; };
      for(let i = 0; i < nz; i++) for(let j = 0; j < nx; j++){ const gx = (b[1] - b[0]) / nx, gz = (b[3] - b[2]) / nz, x = b[0] + (j + .5 + (i % 2 ? .18 : -.18)) * gx, zz = b[2] + (i + .5) * gz; q.spots.push({ x:clamp(x, b[0] + .35, b[1] - .35), y:base, z:zz, eye:1.56, sec:name }); if(rnd() < (sec.fill || .62)){ const px = x + (rnd() - .5) * .2, pz = zz + (rnd() - .5) * .2; if(has(px, pz)) P.push([px, base, pz, (sec.kids && rnd() < .4 ? .68 : .93) + rnd() * .1, rnd()]); } }
      const fan = memo('fan', FAN), cloth = own(q, new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.85 })), skin = own(q, new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.7 })), I = [new THREE.InstancedMesh(fan[0], cloth, P.length), new THREE.InstancedMesh(fan[1], skin, P.length)]; if(sec.cams) I.push(new THREE.InstancedMesh(memo('cam', CAMERA), own(q, new THREE.MeshStandardMaterial({ color:'#26212a', roughness:.5 })), P.length));
      const white = new THREE.Color('#fffaf4'), zc = new THREE.Color(z.color);
      P.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, Math.atan2(p[0] - stageAt.x, p[2] - stageAt.z) * .8 + (p[4] - .5) * .5, 0); dummy.scale.setScalar(p[3]); dummy.updateMatrix(); I.forEach(m => m.setMatrixAt(i, dummy.matrix));
        I[0].setColorAt(i, col.copy(zc).lerp(white, (DAY ? .42 : .5) + p[4] * .4)); I[1].setColorAt(i, col.copy(zc).lerp(white, .82)); });
      I.push(foot(q, .9, P)); I.forEach(m => { m.castShadow = m.receiveShadow = !m.userData.foot; m.frustumCulled = false; G.add(m); }); q.many.push({ I, spots:P }); }
    else if(!seated) for(let x = -2; x <= 2; x++) for(let i = 0; i < 3; i++){ const xx = pts.map(a => a[0]), zz = pts.map(a => a[1]), l = Math.min(...xx), r = Math.max(...xx), t = Math.min(...zz), b = Math.max(...zz); q.spots.push({ x:lerp(l, r, .5 + x * .19), y:base, z:lerp(t, b, .2 + i * .3), eye:1.14, sec:name }); }
    const hTop = seated ? 1 : .3, rise = lv.rise && S ? ((sec.from || 0) + S.g.length / 2) * lv.rise : 0;
    names.push([sec.text || name, X(sec.at[0]), base + rise + hTop, Z(sec.at[1]), 'zone', z, sec]); }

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
    return Promise.all([load(o.logo), ...(DAY ? [load(o.sky.bg), load(o.sky.clocks), load(o.sky.seeds)] : [])]).then(([l, a, c, s]) => { if(!alive) return; Object.assign(SKY, { bg:a, clocks:c }); if(l || a) lit.forEach(f => f(l));
      if(s){ const t = new THREE.Texture(s); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; seeds.forEach(e => { e.m.map = t; e.m.needsUpdate = true; e.q.visible = true; }); } kick(); }); })();

  /* ---- the camera: over the hall, by the plan's own yaw, tilt and window; or a pair of eyes in a zone ---- */
  const FIT = []; Object.values(L.sections).forEach(q => PT(q.pts).forEach(p => FIT.push(new V3(p[0], .6, p[1])))); for(const b of L.blocks.concat(L.dress || [])) if(b.k !== 'par') { const top = b.k === 'led' || b.k === 'print' ? span(b).reduce((a, c) => a + c) : ((b.z0 || 0) + b.h) / UP; PT(b.pts).forEach(p => FIT.push(new V3(p[0], top, p[1]))); }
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
      q.mats.forEach(m => { m.color.copy(m.userData.c).multiplyScalar(q.dim); if(DAY && !m.userData.e) m.emissive.set('#dfe8ec').multiplyScalar((1 - q.dim) * .72); if(m.userData.e) m.emissiveIntensity = pick === q.z.id && !eye ? 1.1 : m.userData.e * q.dim; }); });
    let c = eye ? eyeCam() : set(last.st, last.v); if(fly){ const t = clamp((now - fly.t) / fly.ms, 0, 1); c = mix(fly.from, c, eIO(t)); if(t < 1) more = true; else fly = null; }
    use(c); const over = !eye || !!fly, z = 1 / c.h, px = 2 * Math.tan(c.fov * RAD / 2) / H / Math.pow(z, over ? .72 : 1); lift = (over ? Math.pow(z, .28) : 1) * (eye ? .82 : 1);
    tags.forEach(s => { const u = s.userData; s.visible = over; s.scale.set(u.w * px * (eye ? .82 : 1), u.h * px * (eye ? .82 : 1), 1); s.position.y = u.y + (u.zone && Q[u.zone] ? Q[u.zone].g.position.y : 0); s.material.opacity = (u.off ? .4 : u.zone ? .25 + .75 * clamp((Q[u.zone].dim - .28) / .72, 0, 1) : pick && !eye ? .5 : 1); });
    if(seeds.length){ blow(now / 1000); if(!STILL && seen && !document.hidden && !canvas.closest('.is-flat') && !gust) gust = setTimeout(() => { gust = 0; kick(); }, 42); }
    if(shade || !shaded){ renderer.shadowMap.needsUpdate = true; shaded = true; } part(); renderer.render(scene, camera); if(more) kick(); }
  // names that would cover one another move apart, up and down
  const v1 = new V3(); let said1 = [];
  function part(){ camera.updateMatrixWorld(); const T = tags.filter(s => { s.center.set(.5, .5); return s.visible && s.userData.kind !== 'stage'; }).map(s => { v1.copy(s.position).project(camera); return { s, x:v1.x * W / 2, y:v1.y * H / 2, y0:v1.y * H / 2, w:(s.userData.w - 12) * lift, h:(s.userData.h - 11) * lift }; });
    for(let n = 0; n < 6; n++) for(let i = 0; i < T.length; i++) for(let j = i + 1; j < T.length; j++){ const a = T[i], b = T[j], ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y); if(ox > 2 && oy > 0){ const d = oy / 2 * (a.y0 >= b.y0 ? 1 : -1); a.y += d; b.y -= d; } }
    said1 = T; T.forEach(q => { if(q.y !== q.y0) q.s.center.set(.5, .5 - (q.y - q.y0) / ((q.s.userData.h) * lift)); }); }
  let lift = 1, gust = 0, seen = true;   // the seeds move only while the plan is on the screen
  const eyes2 = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if(seen) kick(); }); if(DAY) eyes2.observe(canvas); const back = () => { if(!document.hidden) kick(); }; if(DAY) document.addEventListener('visibilitychange', back);
  let shaded = false;
  function kick(){ if(!raf && alive) raf = requestAnimationFrame(render); }

  /* round a pair of eyes: the fine chairs, and nothing in the seat they are in */
  function settle(){ if(near){ near.forEach(f => f()); near = null; } if(!eye) return; near = [];
    for(const q of Object.values(Q)) for(const m of q.many){ const d = m.spots.map((p, i) => [Math.hypot(p[0] - eye.s.x, p[2] - eye.s.z), i]).filter(a => a[0] < 7).sort((a, b) => a[0] - b[0]); if(!d.length) continue;
      const hide = m.C ? d.slice(0, 150) : d.filter(a => a[0] < 2.7), old = hide.map(([, i]) => { const a = new THREE.Matrix4(); m.I[0].getMatrixAt(i, a); return [i, a]; }); if(!hide.length) continue;
      old.forEach(([i]) => m.I.forEach(I => I.setMatrixAt(i, NIL))); m.I.forEach(I => { I.instanceMatrix.needsUpdate = true; }); let F2 = [];
      if(m.C){ const hi = memo('hi' + m.hall, m.C.hi), show = old.filter(([i]) => Math.hypot(m.spots[i][0] - eye.s.x, m.spots[i][2] - eye.s.z) > .3); F2 = [m.body, m.leg].map((mt, j) => { const I = new THREE.InstancedMesh(hi[j], mt, show.length); show.forEach(([i, a], n) => { I.setMatrixAt(n, a); if(!j){ m.I[0].getColorAt(i, col); I.setColorAt(n, col); } }); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; q.g.add(I); return I; }); }
      near.push(() => { old.forEach(([i, a]) => m.I.forEach(I => I.setMatrixAt(i, a))); m.I.forEach(I => { I.instanceMatrix.needsUpdate = true; }); F2.forEach(I => { I.removeFromParent(); I.dispose(); }); }); }
    shaded = false; }
  const face = s => { const t = new V3(clamp(s.x * .35, -2, 2) + stageAt.x, stageH + 1.35, stageAt.z), dx = t.x - s.x, dz = t.z - s.z, far = Math.hypot(dx, dz), fov = clamp(2 * Math.atan(stageW * .62 / far * H / W) / RAD, 38, 68);   // as wide as takes in the stage
    return { fov, yaw:Math.atan2(-dx, -dz), pitch:Math.atan2(t.y - s.y - s.eye, far) - fov * RAD * .09 }; };
  const go = ms => { fly = STILL || !cur ? null : { from:cur, t:performance.now(), ms }; settle(); kick(); };

  const api = { ready,
    get eye(){ return eye && eye.zone; },
    resize(){ const w = canvas.clientWidth, h = canvas.clientHeight; if(!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); frame(); if(last) render(); },
    draw(st, v){ last = { st, v }; if(eye && !fly) return; kick(); },
    // the zone under a spot of the picture (shares of its width and height), by its name or its floor
    pick(x, y){ if(!cur || eye) return ''; const nx = (x - .5) * W, ny = (.5 - y) * H, tag = said1.find(q => q.s.userData.zone && !q.s.userData.off && Math.abs(q.x - nx) < q.w / 2 + 2 && Math.abs(q.y - ny) < q.h / 2 + 2); if(tag) return tag.s.userData.zone;
      use(cur); camera.updateMatrixWorld(); const r = new THREE.Raycaster(), at = (dx, dy) => { r.setFromCamera(new THREE.Vector2((nx + dx) * 2 / W, (ny + dy) * 2 / H), camera); let n = (r.intersectObjects(picks, true).find(a => a.object.isMesh) || {}).object; while(n && !('zone' in n.userData)) n = n.parent; return n ? n.userData.zone : ''; };
      for(const [dx, dy] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [11, 0], [-11, 0], [0, 11], [0, -11]]){ const z = at(dx, dy); if(z) return z; } return ''; },   // a finger that lands in a gap means the zone beside it
    sit(zone){ const q = Q[zone]; if(!q || !q.spots.length) return false; const secs = [...new Set(q.spots.map(s => s.sec))], first = secs.length === 3 ? secs[1] : secs[0], S = q.spots.filter(s => s.sec === first), cx = S.reduce((t, s) => t + s.x, 0) / S.length, cz = S.reduce((t, s) => t + s.z, 0) / S.length;
      const s = S.reduce((a, b) => Math.hypot(b.x - cx, b.z - cz) < Math.hypot(a.x - cx, a.z - cz) ? b : a); eye = { zone, s, ...face(s) }; go(1100); return true; },
    step(dx, dz){ if(!eye) return; const s = eye.s; let best = null, bv = 1e9; for(const t of Q[eye.zone].spots){ const a = t.x - s.x, b = t.z - s.z, on = dx ? a * dx : b * dz, off = Math.abs(dx ? b : a); if(on < .12) continue; const v = on + off * 3.2; if(v < bv){ bv = v; best = t; } } if(!best) return false; eye.s = best; Object.assign(eye, face(best)); go(320); return true; },
    look(dx, dy){ if(!eye) return; const f = eye.fov * RAD / H; eye.yaw += dx * f; eye.pitch = clamp(eye.pitch + dy * f, -1, 1); fly = null; kick(); },
    front(){ if(eye){ Object.assign(eye, face(eye.s)); go(420); } },
    leave(){ if(eye){ eye = null; go(900); } },
    shot(w){ const h = Math.round(w * H / W), pr = renderer.getPixelRatio(), W0 = W, H0 = H, c = document.createElement('canvas'); c.width = w; c.height = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); use(cur); renderer.render(scene, camera); c.getContext('2d').drawImage(canvas, 0, 0); renderer.setPixelRatio(pr); renderer.setSize(W0, H0, false); render(); return c; },
    dispose(){ alive = false; cancelAnimationFrame(raf); clearTimeout(gust); eyes2.disconnect(); document.removeEventListener('visibilitychange', back); scene.traverse(q => { if(q.geometry) q.geometry.dispose(); if(q.isInstancedMesh) q.dispose(); (Array.isArray(q.material) ? q.material : q.material ? [q.material] : []).forEach(m => { if(m.map) m.map.dispose(); m.dispose(); }); }); if(scene.environment) scene.environment.dispose(); if(scene.background && scene.background.dispose) scene.background.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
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
    zone(id){ zone = id; see.querySelector('b').textContent = t('ดูจาก ', 'See from ') + nameOf(id); if(hall.eye){ if(id && hall.sit(id)) eyes(true); else { hall.leave(); eyes(false); } } else see.hidden = !id; },
    leave(){ if(hall.eye){ hall.leave(); eyes(false); } }, dispose(){ ro.disconnect(); hall.dispose(); el.remove(); } };
}
