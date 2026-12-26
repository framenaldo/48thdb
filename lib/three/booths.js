/* The booths of an event as small 3D models, one at a time, with the round's members as photo cards behind the counter
   (BNK48 & CGM48 Santy Factory; the owner's ask, 22 Dec 2026). The houses are modelled here after the event's key visual; the
   lettering, the drawings in the round window and the characters on the snow are cut from the official posters (bg/santy3d/).
   What a booth really looks like, and where it stands in the hall, is not announced: whoever shows this has to say so.
   Nothing is drawn while nothing moves. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - t, 3), eIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  eBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const C = { snow:'#F8F9FE', shade:'#CDD6F0', cream:'#F3E2CF', sign:'#FDEAD2', red:'#C01A2B', deep:'#8E1F27', brown:'#6A3026', wood:'#A9714B', dark:'#4A2C22',
  green:'#3E6B33', pine:'#4B7338', teal:'#2F8C8C', gold:'#F4C25B', pink:'#E8626F', ink:'#2B2024', white:'#FFFFFF' };
const ROOF = { snap:'#BE2F38', stamp:'#9A5534', sprinkle:'#C77A2B', tap:'#7A4FB0', snowball:'#2B7FB8', roll:'#2E8C82', hachi:'#2E7D4F', merch:'#5F55B0' };
const DAY = { '2026-12-25':{ rim:'#C01A2B', top:'santa' }, '2026-12-26':{ rim:'#A3348F', top:'antler' }, '2026-12-27':{ rim:'#D4A22A', top:'crown' } };
// booths modelled in Blender (scripts/blender/); a changed model needs a new file name
const MODEL = k => `lib/three/booth-${k}-1.bin`;
const CHAR = { snap:'rabbit', stamp:'rabbit', sprinkle:'gnome', tap:'mouse', snowball:'blob', roll:'gnome', hachi:'blob', merch:'mouse' };

export function createBooths(canvas, opts = {}){
  const base = opts.base || '', still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let night = !!opts.night;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'low-power' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .5, 120);
  scene.fog = new THREE.Fog('#ffffff', 17, 46);

  /* ---- small helpers: shapes and materials are shared ---- */
  const gc = new Map(), mc = new Map(), memo = (m, k, f) => m.has(k) ? m.get(k) : (m.set(k, f()), m.get(k));
  const mat = (c, o = {}) => memo(mc, c + JSON.stringify(o), () => new THREE.MeshStandardMaterial({ color:c, roughness:.82, metalness:0, ...o }));
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2 - .001, h / 2 - .001);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const ext = (shape, d, b = .03, seg = 6) => { const g = new THREE.ExtrudeGeometry(shape, { depth:Math.max(.001, d - 2 * b), bevelEnabled:b > 0, bevelSize:b, bevelThickness:b, bevelOffset:-b, bevelSegments:2, curveSegments:seg });
    g.translate(0, 0, -(d - 2 * b) / 2); return g; };
  const mesh = (g, m, p, x = 0, y = 0, z = 0, sh = 3) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !!(sh & 1); o.receiveShadow = !!(sh & 2); if(p) p.add(o); return o; };
  const box = (p, w, h, d, c, x, y, z, r = .05) => mesh(memo(gc, `b${w},${h},${d},${r}`, () => ext(rr(w, h, r), d, Math.min(.035, d / 3))), typeof c === 'string' ? mat(c) : c, p, x, y, z);
  const cyl = (p, r1, r2, h, c, x, y, z, s = 24) => mesh(memo(gc, `c${r1},${r2},${h},${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s)), typeof c === 'string' ? mat(c) : c, p, x, y, z);
  const ball = (p, r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(memo(gc, 's', () => new THREE.SphereGeometry(1, 20, 14)), typeof c === 'string' ? mat(c) : c, p, x, y, z); o.scale.set(r * sx, r * sy, r * sz); return o; };
  const lathe = (p, pts, c, x, y, z) => mesh(new THREE.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(q => new THREE.Vector2(q[0], q[1])), 32), typeof c === 'string' ? mat(c) : c, p, x, y, z);
  const grp = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if(p) p.add(g); return g; };
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const paint = (t, o = {}) => new THREE.MeshStandardMaterial({ map:t, roughness:.85, ...o });
  const pics = new Map();
  const pic = src => memo(pics, src, () => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = opts.files && opts.files[src] || base + src; }));   // files: pictures carried by the page itself (a stand-alone preview)
  const FONT = opts.font || 'system-ui, sans-serif';
  const plane = (p, w, h, m, x, y, z, r = 0) => { const g = memo(gc, `p${w},${h},${r}`, () => { if(!r) return new THREE.PlaneGeometry(w, h);
      const q = new THREE.ShapeGeometry(rr(w, h, r), 6), u = q.attributes.uv, v = q.attributes.position; for(let i = 0; i < u.count; i++) u.setXY(i, v.getX(i) / w + .5, v.getY(i) / h + .5); return q; });
    return mesh(g, m, p, x, y, z, 2); };
  const text = (s, w, h, o = {}) => cv(w, h, (g, W, H) => { if(o.bg){ g.fillStyle = o.bg; g.fillRect(0, 0, W, H); } g.fillStyle = o.c || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${o.s || H * .7}px ${FONT}`; g.fillText(s, W / 2, H / 2 + H * .04); });

  /* ---- sky, snow, hills and light ---- */
  const skyMat = new THREE.MeshBasicMaterial({ side:THREE.BackSide, fog:false, depthWrite:false, dithering:true });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), skyMat); scene.add(sky);
  const groundMat = new THREE.MeshStandardMaterial({ color:'#EDF1FA', roughness:.95 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const far = grp(scene);
  { const r = rnd(7), hill = new THREE.MeshStandardMaterial({ color:C.snow, roughness:1 });
    for(let i = 0; i < 16; i++){ const a = i / 16 * TAU, d = 24 + r() * 8, o = new THREE.Mesh(gc.get('s') || memo(gc, 's', () => new THREE.SphereGeometry(1, 20, 14)), hill); o.position.set(Math.sin(a) * d, -2.2, -Math.cos(a) * d); o.scale.set(6 + r() * 4, 4 + r() * 3.4, 6); far.add(o); }
    const n = 46, cone = new THREE.ConeGeometry(1, 2.4, 9), inst = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:1 }), n * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for(let i = 0; i < n; i++){ const a = r() * TAU, d = 13 + r() * 11, s = .8 + r() * .9, x = Math.sin(a) * d, z = -Math.cos(a) * d;
      m.compose(new THREE.Vector3(x, s * 1.1, z), q, new THREE.Vector3(s, s, s)); inst.setMatrixAt(i * 2, m); inst.setColorAt(i * 2, c.set(r() > .5 ? '#5C8450' : '#6E9563'));
      m.compose(new THREE.Vector3(x, s * 2.02, z), q, new THREE.Vector3(s * .34, s * .4, s * .34)); inst.setMatrixAt(i * 2 + 1, m); inst.setColorAt(i * 2 + 1, c.set(r() > .6 ? '#EEF3FB' : '#7BA06E')); }
    inst.frustumCulled = false; far.add(inst); }
  const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1), sun = new THREE.DirectionalLight('#ffffff', 1), lamp = new THREE.PointLight('#FFC98A', 0, 9, 1.6);
  sun.position.set(-5.5, 9, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left:-7, right:7, top:7, bottom:-4, near:1, far:28 }); lamp.position.set(0, 2.5, .4); scene.add(hemi, sun, lamp);
  const lit = [];   // the sign and the round window light up at night
  const glow = m => { if(!lit.includes(m)) lit.push(m); m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = night ? .62 : 0; m.needsUpdate = true; };
  const bulbs = [0, 1, 2, 3].map(i => new THREE.MeshStandardMaterial({ color:['#E23B46', '#F4C25B', '#3FA067', '#5BA8DC'][i], roughness:.35, emissive:['#E23B46', '#F4A53B', '#3FA067', '#5BA8DC'][i] })); bulbs.push(new THREE.MeshStandardMaterial({ color:'#FFF1CC', roughness:.35, emissive:'#FFC24D' }));
  function mood(){
    skyMat.map = cv(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); (night ? [[0, '#0D1733'], [.38, '#1D2F5C'], [.505, '#4A5E92'], [1, '#4A5E92']] : [[0, '#4E9BCF'], [.36, '#7DBCE4'], [.47, '#BFE0F3'], [.505, '#E6F2FA'], [1, '#E6F2FA']]).forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    skyMat.needsUpdate = true; scene.fog.color.set(night ? '#4A5E92' : '#EAF4FB');
    hemi.color.set(night ? '#8FA6E0' : '#F2F8FF'); hemi.groundColor.set(night ? '#3A4470' : '#E6DFEA'); hemi.intensity = night ? 1.25 : 1.9;
    sun.color.set(night ? '#B9CBFF' : '#FFF3E0'); sun.intensity = night ? 1.1 : 2.1; lamp.intensity = night ? 16 : 0;
    bulbs.forEach(b => b.emissiveIntensity = night ? 1.6 : .25); lit.forEach(m => m.emissiveIntensity = night ? .62 : 0);
  }

  /* ---- the house every booth has ---- */
  const HW = 2.5, WH = 3.3, RISE = 1.6, TH = Math.atan(RISE / HW), SL = (HW + .42) / Math.cos(TH), CX = [-1.52, 0, 1.52],
    ONE = CX;   // what lies on a counter: one to each member, right in front of her, over her name (the owner, 22 Dec 2026)
  const stripe = cv(64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = C.red; for(let y = -h; y < h * 2; y += 64){ g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 64); g.lineTo(w, y + 96); g.lineTo(0, y + 32); g.fill(); } });
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(1, 3); const candy = paint(stripe, { roughness:.45 });
  const cane = (p, x, z, s = 1, ry = 0) => { const pts = [[0, 0], [0, .5], [0, 1.02], [.07, 1.24], [.24, 1.3], [.4, 1.2], [.44, 1.02]].map(q => new THREE.Vector3(q[0], q[1], 0));
    const o = mesh(memo(gc, 'cane', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .085, 10)), candyU, p, x, 0, z); o.scale.setScalar(s); o.rotation.y = ry; return o; };
  const st = stripe.clone(); st.repeat.set(1, 9); const thin = paint(st, { roughness:.45 });
  const su = stripe.clone(); su.rotation = Math.PI / 2; su.repeat.set(1, 6); const candyU = paint(su, { roughness:.45 });
  const tree = (p, x, z, s) => { const t = grp(p, x, 0, z); cyl(t, .16, .2, .5, C.dark, 0, .2, 0, 10);
    [[1, .95, .85], [.78, 1.55, .8], [.54, 2.1, .75]].forEach(([r, y, h], i) => { cyl(t, .05, r, h, i % 2 ? '#557F41' : C.pine, 0, y - .1, 0, 14); cyl(t, .03, r * .55, h * .42, C.snow, 0, y + h * .24, 0, 14); });
    for(let i = 0; i < 9; i++){ const a = i * 2.4, k = i / 9, r = lerp(.86, .3, k); ball(t, .075, bulbs[i % 4], Math.sin(a) * r, lerp(.72, 2, k), Math.cos(a) * r); }
    const st = new THREE.Shape(); for(let i = 0; i < 10; i++){ const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .1 : .23; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    mesh(memo(gc, 'star', () => ext(st, .1, .02, 1)), mat(C.gold, { roughness:.4, emissive:'#C98A1E', emissiveIntensity:.35 }), t, 0, 2.62, 0); t.scale.setScalar(s); return t; };
  const gift = (p, x, z, s, c, rib, ry = 0, y = 0) => { const g = grp(p, x, y, z, ry); box(g, 1, .8, 1, c, 0, .4, 0, .06); box(g, 1.1, .16, 1.1, c, 0, .84, 0, .05); box(g, .18, .97, 1.12, rib, 0, .47, 0, .02); box(g, 1.12, .97, .18, rib, 0, .47, 0, .02);
    [-1, 1].forEach(k => { const b = mesh(memo(gc, 'bow', () => new THREE.TorusGeometry(.17, .055, 8, 18)), mat(rib), g, k * .17, 1.05, 0); b.rotation.set(0, k * .5, k * .5); b.scale.set(1.2, .8, 1); }); g.scale.setScalar(s); return g; };
  const cut = (p, k, h, x, z, ry = 0) => { const g = grp(p, x, 0, z, ry); pic(`bg/santy3d/cut-${k}.webp`).then(i => { if(!i) return; const w = h * i.width / i.height, t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      const o = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map:t, alphaTest:.5, side:THREE.DoubleSide, roughness:.9 }), g, 0, h / 2, 0);
      o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, map:t, alphaTest:.5 }); kick(); });
    box(g, h * .5, .07, .3, C.snow, 0, .03, 0, .03); return g; };

  // bulbs from the two front corners to the trees behind
  const FIRS = out => [[-4.1 - out, -1.7, 1.18], [4.2 + out, -1.3, 1.02], [3.3, -3.2, 1.45], [-2.9, -3.6, 1.3]];
  function yard(B, ax, ay, out = 0, firs = true){
    if(firs) B.userData.firs = FIRS(out).map(t => tree(B, ...t));
    B.userData.wires = [-1, 1].map(s => wire(B, [s * ax, ay, .8], s < 0 ? [-4.1 - out, 2.75, -1.7] : [4.2 + out, 2.4, -1.3]));
  }
  function wire(B, from, to, n = 7, dip = .55){
    const g = grp(B), a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), mid = a.clone().add(b).multiplyScalar(.5); mid.y -= dip; const cu = new THREE.QuadraticBezierCurve3(a, mid, b);
    mesh(new THREE.TubeGeometry(cu, 16, .016, 5), mat(C.dark), g); for(let i = 1; i < n; i++){ const p = cu.getPoint(i / n); ball(g, .085, bulbs[i % 4], p.x, p.y - .1, p.z); } return g;
  }
  // the sign, in the poster's own lettering
  function sign(B, k, y, z, snowy = true){
    const S = grp(B, 0, y, z); box(S, 4.86, .72, .12, C.red, 0, 0, 0, .16); const face = plane(S, 4.66, .54, paint(cv(1024, 118, (g, w, h) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, h); })), 0, 0, .07, .1);
    pic(`bg/santy3d/name-${k}.png`).then(i => { face.material.map = cv(1864, 216, (g, w, h) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, h); if(i){ const s = Math.min(1600 / i.width, 156 / i.height); g.drawImage(i, (w - i.width * s) / 2, (h - i.height * s) / 2, i.width * s, i.height * s); } }); glow(face.material); kick(); });
    if(snowy) [-1.9, -.7, .8, 2].forEach((x, i) => ball(S, .26, C.snow, x, .37, 0, 1.5 - (i % 2) * .5, .36, .42));
    return S;
  }
  // the round window in the gable, with the poster's drawing in it
  function porthole(k, D){
    const disc = mesh(new THREE.CircleGeometry(.4, 36), paint(cv(256, 256, (g, w) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, w); })), D, 0, 0, .06, 2);
    (async () => { const src = { hachi:null, merch:null }[k] === null ? null : `bg/santy-booth-${k}-2.png`, i = src && await pic(src); disc.material.map = cv(256, 256, (g, w) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, w);
        if(i){ const s = Math.min(188 / i.width, 188 / i.height); g.drawImage(i, (w - i.width * s) / 2, (w - i.height * s) / 2, i.width * s, i.height * s); }
        else { g.translate(128, 128); g.fillStyle = g.strokeStyle = k === 'hachi' ? '#2E7D4F' : C.red; g.lineWidth = 12; g.lineJoin = 'round';
          if(k === 'hachi'){ g.beginPath(); g.moveTo(-66, -12); g.lineTo(66, -12); g.quadraticCurveTo(60, 62, 22, 66); g.lineTo(-22, 66); g.quadraticCurveTo(-60, 62, -66, -12); g.fill(); [-28, 0, 28].forEach(x => { g.beginPath(); g.moveTo(x, -32); g.bezierCurveTo(x - 16, -48, x + 16, -58, x, -78); g.stroke(); }); }
          else { g.fillRect(-62, -30, 124, 98); g.beginPath(); g.arc(0, -30, 32, Math.PI, 0); g.stroke(); g.fillStyle = C.sign; g.font = `700 60px ${FONT}`; g.textAlign = 'center'; g.fillText('48', 0, 42); } } }); glow(disc.material); kick(); })();
  }
  function house(k, B){
    const c = ROOF[k] || C.red, r = rnd(k.length * 97 + k.charCodeAt(1)), cd = '#' + new THREE.Color(c).multiplyScalar(.82).getHexString(), cl = '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .28).getHexString();
    box(B, 5.5, .14, 2.9, C.wood, 0, .07, -.35, .06);
    box(B, 5, WH, .14, C.cream, 0, WH / 2, -1.5, .02); [-1, 1].forEach(s => { box(B, .14, WH, 2.1, C.cream, s * 2.43, WH / 2, -.45, .02);
      const w = grp(B, s * 2.52, 1.55, -.45, s * Math.PI / 2); box(w, .86, 1.02, .08, C.green, 0, 0, 0, .05); plane(w, .68, .84, mat('#DDEBF3', { roughness:.25, emissive:'#FFD79A', emissiveIntensity:.0 }), 0, 0, .06); box(w, .05, .84, .05, C.dark, 0, 0, .07, .01); box(w, .68, .05, .05, C.dark, 0, 0, .07, .01); ball(w, .4, C.snow, 0, -.55, .05, 1.2, .2, .35);
      cyl(B, .13, .13, WH, candy, s * 2.43, WH / 2, .72, 16); ball(B, .2, C.snow, s * 2.43, .16, .74, 1.5, .5, 1.3); });
    // the gable, with the poster's drawing in its round window
    const tri = new THREE.Shape(); tri.moveTo(-HW, 0); tri.lineTo(HW, 0); tri.lineTo(0, RISE); tri.closePath(); const tg = memo(gc, 'tri', () => ext(tri, .14, .01, 1));
    mesh(tg, mat(C.cream), B, 0, WH, .62); mesh(tg, mat(C.cream), B, 0, WH, -1.5);
    const D = grp(B, 0, WH + .82, .7); const ring = cyl(D, .47, .47, .1, C.green, 0, 0, 0, 36); ring.rotation.x = Math.PI / 2; porthole(k, D);
    // roof: two slopes of scalloped tiles, a scalloped board along the front, snow over all
    const tile = memo(gc, 'tile', () => new THREE.CylinderGeometry(.3, .3, .06, 18)), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.1)), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    [1, -1].forEach(s => { const S = grp(B, 0, WH + RISE + .02, 0); S.rotation.z = -s * TH; S.scale.x = s; const I = grp(S);
      box(I, SL, .1, 2.95, cd, SL / 2, .03, -.38, .02);
      const rows = 8, cols = 6, T = new THREE.InstancedMesh(tile, new THREE.MeshStandardMaterial({ roughness:.8 }), rows * (cols + 1)); let n = 0;
      for(let a = 0; a < rows; a++) for(let b = 0; b < cols + (a % 2); b++){ m.compose(new THREE.Vector3(SL - .2 - a * .43, .12 + a * .001, -1.6 + (b + (a % 2 ? 0 : .5)) * (2.45 / cols)), q, one); T.setMatrixAt(n, m); T.setColorAt(n++, col.set(c).multiplyScalar(.9 + r() * .2)); }
      T.count = n; T.castShadow = T.receiveShadow = true; I.add(T);
      box(I, SL + .04, .24, .12, cl, SL / 2, .02, 1.12, .03); for(let i = 0; i < 11; i++){ const o = cyl(I, .165, .165, .1, cl, .2 + i * (SL - .28) / 10, -.1, 1.12, 18); o.rotation.x = Math.PI / 2; }
      for(let i = 0; i < 13; i++){ const x = SL * (i + .3) / 13, w = .2 + r() * .16; ball(I, w, C.snow, x, .17, 1.08 + r() * .05, 1.1, .5 + r() * .18, .72); if(r() > .45) ball(I, .07 + r() * .04, C.snow, x, .02 - r() * .1, 1.19, 1, 1.9, .5); }
      [[.9, -.5, .75, 1.1], [2.3, -1.1, .55, .7], [1.9, .25, .5, .5], [.5, .4, .6, .7]].forEach(([x, z, w, d]) => ball(I, 1, C.snow, x + r() * .3, .15, z, w, .1, d)); });
    for(let i = 0; i < 9; i++) ball(B, .24 + r() * .08, C.snow, 0, WH + RISE + .1, -1.7 + i * .34, 1.5, .62, 1);
    sign(B, k, WH - .06, .84);
    // counter and the plates with their names; Roll & Hop! has none, its lanes run in
    if(k !== 'roll'){
      box(B, 4.7, .86, .5, cl, 0, .5, .44, .05); box(B, 4.86, .1, .68, C.wood, 0, .96, .46, .04);
      for(let i = 0; i < 9; i++) ball(B, .22 + r() * .12, C.snow, -2.3 + i * .57 + r() * .1, .02, .86 + r() * .1, 1.4, .5, .8);
    }
    yard(B, 2.85, WH - .2);
  }

  /* The booths are modelled in Blender (24 Dec 2026): one file each, of points, colours with the soft shade already in them, and a mesh for
     each kind of surface (scripts/blender/kit.py writes it). The sign, the drawing in the round window, the cards, the strings of light and
     every picture, number and word on a prop are put in here. If a file does not come, the booth is built whole in code, as before
     (house() and what is marked `solid` below). */
  const SKIN = memo.bind(null, new Map()), skin = g => g[0] === 'b' ? bulbs[+g[1]] : SKIN(g, () => { const m = new THREE.MeshStandardMaterial({ vertexColors:true, metalness:0, roughness:{ gloss:.38, white:.45, snow:.95, cloth:.95, glass:.3 }[g] || .84 });
    if(g === 'glass'){ m.emissive.set('#FFB95A'); m.emissiveIntensity = night ? .62 : 0; lit.push(m); }
    if(g === 'cloth'){ m.emissive.set('#FFF2E0'); m.emissiveIntensity = .2; m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; }   // the photo booths' curtains, lit from inside in their own colours
    return m; });
  const TOLIN = new Uint16Array(256).map((_, i) => { const c = i / 255; return Math.round(65535 * (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4))); });
  const model = async (src, signal) => fetch(base + src, { signal }).then(r => { if(!r.ok) throw new Error(src + ' ' + r.status); return r.body.pipeThrough(new DecompressionStream('gzip')); }).then(z => new Response(z).arrayBuffer()).then(b => {
    const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), B = new Uint8Array(b), out = {}; let at = 4 + n;
    // each channel is kept as the step from the point before: low bytes then high bytes, or single bytes
    const two = (c, f) => { for(let i = 0; i < c; i++) f(B[at + i] | B[at + c + i] << 8, i); at += c * 2; }, ones = (v, T, f) => { const a = new T(v * 3); for(let k = 0; k < 3; k++){ let q = 0; for(let i = 0; i < v; i++) a[i * 3 + k] = f((q = q + B[at++] & 255) << 24 >> 24); } return a; };
    for(const k in head.parts) out[k] = head.parts[k].map(({ g:kind, v, t }) => { const P = new Int16Array(v * 3), I = new Uint16Array(t * 3), g = new THREE.BufferGeometry(); let top = 0;
      for(let c = 0; c < 3; c++){ let q = 0; two(v, (d, i) => { P[i * 3 + c] = q += d & 1 ? -(d + 1 >> 1) : d >> 1; }); } two(t * 3, (d, i) => { if((I[i] = top - d) === top) top++; });
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('normal', new THREE.BufferAttribute(ones(v, Int8Array, q => q * 5), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(ones(v, Uint16Array, q => TOLIN[Math.min(255, Math.round(q * 255 / 127))]), 3, true));
      return { g, skin:kind, s:1 / head.s }; });
    return out; });
  function baked(k, B, stop){
    const G = grp(B), cab = k === 'snap', out = cab ? .55 : 0, stand = (p, list, x = 0, z = 0, s = 1, ry = 0) => list.forEach(q => { const o = mesh(q.g, skin(q.skin), p, x, 0, z); o.scale.setScalar(q.s * s); o.rotation.y = ry; });
    return model(MODEL(k), stop.signal).then(m => { stand(G, m.house); G.userData.firs = FIRS(out).map(([x, z, s], i) => { const t = grp(G, x, 0, z); stand(t, m.tree, 0, 0, s * .98, i * 1.3); return t; }); return false; }, err => { if(stop.left) throw err; console.warn(err); return true; }).then(solid => {
      if(cab) machines(k, G, solid); else if(solid) house(k, G); else { sign(G, k, WH - .05, .86, false).scale.setScalar(.9); porthole(k, grp(G, 0, WH + .82, .7)); yard(G, 2.85, WH - .2, 0, false); }
      if(PROPS[k]) PROPS[k](G, solid); B.userData.yard = G.userData; kick(); });
  }

  /* ---- what stands at each one ---- */
  /* Snap & Smile! is three photo booths side by side, a member each, not a house. Their shape is that of the booths used at an
     earlier event, from the owner's photo (22 Dec 2026): a plain white cabinet, a solid panel on the left with a poster and a print
     tray, a lit doorway with a white pleated curtain to the knee, and a long lightbox on the roof. Christmas is put on top of that. */
  const KX = [-2.28, 0, 2.28], KW = 2.24, KH = 3.2, KF = .74, KB = -.68, PW = .66, DX = .28, strips = [...KX, 0].map(() => new THREE.MeshBasicMaterial({ color:'#fff', vertexColors:true, shadowSide:THREE.DoubleSide }));   // her photo may be here before the model is
  // a pleated curtain: a sheet pushed in and out, fuller towards the hem
  const pleats = (w, y0, y1, n, lift = 0) => { const g = new THREE.PlaneGeometry(w, y0 - y1, n * 8, 6), p = g.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i) + (y0 + y1) / 2, t = clamp((2.98 - y) / 2.2, 0, 1), a = (x / w + .5) * n * TAU; p.setXYZ(i, x + Math.sin(a * .5) * .012 * t, y, Math.sin(a) * lerp(.035, .07, t) + Math.sin(a * .37 + 1) * .03 * t + lift); } g.computeVertexNormals(); return g; };
  // a print comes straight out of the slot, arches over and hangs by its own weight, each a little differently (the owner, 22 Dec 2026: humped, and starting inside the slot, or it floats)
  const back = mat('#F6F1EA', { side:THREE.BackSide });
  const curl = i => { const N = 28, H = .76, IN = .07, L = H + IN, g = new THREE.PlaneGeometry(.3, L, 4, N), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), hump = [2.3, 1.9, 2.7, 2.1][i], tw = [.1, -.07, .14, -.1][i]; let y = 0, z = -IN;
    for(let r = 0; r <= N; r++){ const d = r / N * L - IN, u = Math.max(0, d / H), a = d <= 0 ? 1.5 : 1.5 * (1 - u) ** hump; if(r){ y -= Math.cos(a) * L / N; z += Math.sin(a) * L / N; }
      for(let c = 0; c < 5; c++){ const n = r * 5 + c, x = p.getX(n); p.setXYZ(n, x, y, z + x * tw * u * 2); uv.setY(n, 1 - u); col.fill(.84 + .16 * Math.sin(a), n * 3, n * 3 + 3); } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
  const TRIM = [C.red, '#2F7A4C', '#D09A2A', '#E9AE34'], G1 = [[C.pine, C.gold], [C.red, '#FFF3DC'], ['#7FB2DC', C.red], ['#FFF3DC', C.red]], G2 = [[C.red, C.gold], null, [C.gold, C.red], [C.pine, C.gold]];
  // one cabinet: i its place in the row (3 is the special lane's), W its walls, poster what hangs in its frame, name(q, w, h) paints its lightbox
  function cabinet(B, i, x, W, poster, solid, name){
    const r = rnd(911 + i * 7), T = TRIM[i], D = KF - KB, Z = (KF + KB) / 2, inside = new THREE.MeshBasicMaterial({ color:'#FFF4DF' }), fold = (n, a, b) => { const t = cv(64, 4, (g, w, h) => { const e = g.createLinearGradient(0, 0, w, 0); [[0, .45], [.25, 0], [.5, .55], [.75, 1], [1, .45]].forEach(([u, v]) => e.addColorStop(u, '#' + new THREE.Color(a).lerp(new THREE.Color(b), v).getHexString())); g.fillStyle = e; g.fillRect(0, 0, w, h); }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = n; return new THREE.MeshStandardMaterial({ map:t, roughness:.95, side:THREE.DoubleSide, emissive:'#ffffff', emissiveMap:t, emissiveIntensity:.22 }); }, cloth = solid && fold(9, '#FFFEFB', '#D3C6BA'), cloth2 = solid && fold(4, '#FFFEFB', '#C9BBAE');
    const cw = KW - PW - .14, drape = pleats(cw, 2.98, .66, 9), hem = pleats(cw, .88, .75, 9, .012), hem2 = pleats(cw, .725, .69, 9, .012), side = pleats(.3, 2.98, .66, 4), sHem = pleats(.3, .88, .75, 4, .012), sHem2 = pleats(.3, .725, .69, 4, .012);
    { const g = grp(B, x, .14, 0), L = -KW / 2, R = KW / 2;
      // the light inside: the back wall and the floor glow
      const bw = mesh(new THREE.PlaneGeometry(KW - PW, KH), inside, g, PW / 2, KH / 2, KB + .02, 0); bw.receiveShadow = false; plane(g, KW - PW - .1, D, mat('#FFF4DF', { emissive:'#FFE3B8', emissiveIntensity:.35 }), DX, .102, Z).rotation.x = -Math.PI / 2;
      // the poster, and the strip with her on it
      plane(g, .515, .755, poster, L + PW / 2 + .02, 2.2, KF + .03, .01); const s = grp(g, L + PW / 2 + .01, 1.415, KF + .15); s.rotation.set(0, 0, .02); s.scale.setScalar(.82);
      const cg = curl(i); mesh(cg, strips[i], s); mesh(cg, back, s, 0, 0, 0, 0);
      // the lettering on the lightbox, which stands on the roof over the doorway side
      const bx = grp(g, .12, KH + .24, .36), f = plane(bx, 1.74, .37, new THREE.MeshBasicMaterial({ color:'#FFF6E4' }), 0, 0, .178, .03); f.receiveShadow = false;
      pic(name).then(n => { if(!n) return; f.material.map = cv(1044, 222, (q, w, h) => { const e = q.createLinearGradient(0, 0, 0, h); e.addColorStop(0, '#FFFFFF'); e.addColorStop(1, '#FFEBC6'); q.fillStyle = e; q.fillRect(0, 0, w, h); const v = i === 3 ? 850 : 940, u = v / n.width; q.drawImage(n, (w - v) / 2, (h - n.height * u) / 2 + (i === 3 ? 0 : 6), v, n.height * u); }); f.material.color.set('#fff'); f.material.needsUpdate = true; kick(); });
      if(!solid) return;
      // the cabinet: solid panel, doorway with its wall, roof and floor
      box(g, PW, KH, D, W, L + PW / 2, KH / 2, Z, .03); box(g, .1, KH, D, W, R - .05, KH / 2, Z, .02); box(g, KW, .2, D, W, 0, KH - .1, Z, .03); box(g, KW - PW, .1, D, '#FFFFFF', PW / 2, .05, Z, .02);
      // stool, rail and curtain
      cyl(g, .22, .22, .08, T, DX + .3, .56, .05, 24); cyl(g, .035, .035, .46, '#C9CCD3', DX + .3, .32, .05, 10); cyl(g, .18, .2, .04, '#C9CCD3', DX + .3, .12, .05, 24);
      cyl(g, .025, .025, 1.4, '#C9CCD3', DX, 2.955, .6, 8).rotation.z = Math.PI / 2; const hm = mat(T, { side:THREE.DoubleSide }); mesh(drape, cloth, g, DX, 0, .36); mesh(hem, hm, g, DX, 0, .36); mesh(hem2, hm, g, DX, 0, .36);
      // the other half is drawn aside, so she looks out past it
      mesh(side, cloth2, g, KW / 2 - .23, 0, .68); mesh(sHem, hm, g, KW / 2 - .23, 0, .68); mesh(sHem2, hm, g, KW / 2 - .23, 0, .68);
      box(g, .54, .785, .03, C.ink, L + PW / 2 + .02, 2.2, KF + .01, .02); box(g, .4, .2, .16, W, L + PW / 2, 1.36, KF + .06, .03); box(g, .32, .06, .02, C.ink, L + PW / 2, 1.41, KF + .145, .01);
      box(bx, 1.86, .48, .34, T, 0, 0, 0, .05); for(let a = 0; a < 6; a++) ball(bx, .16 + r() * .06, C.snow, -.78 + a * .31, .26, -.02, 1.35, .42, .95);
      // garland and bulbs along the roof, snow over it, gifts at the foot of the panel
      for(let a = 0; a < 25; a++){ const X = L + .06 + a * (KW - .12) / 24, sag = Math.abs(Math.sin(a / 24 * Math.PI * 3)) * .1; ball(g, .088, a % 2 ? C.pine : '#557F41', X, KH - .06 - sag, KF + .03, 1.1, .85, .75); if(a % 3 === 1) ball(g, .055, bulbs[(a + i) % 4], X, KH - .12 - sag, KF + .1); }
      ball(g, 1, C.snow, 0, KH + .01, Z, KW / 2, .11, D * .5); for(let a = 0; a < 10; a++) ball(g, .13 + r() * .05, C.snow, L + .1 + a * (KW - .2) / 9, KH + .04, KF - .05, 1.15, .62, .85);
      gift(g, L + .3, KF + .4, .42, ...G1[i], .25, 0); if(G2[i]) gift(g, L + .66, KF + .5, .26, ...G2[i], -.3); }
  }
  function machines(k, B, solid){
    yard(B, 3.42, 3.1, .55, solid); const r = rnd(912), W = '#FBF8F2', D = KF - KB, Z = (KF + KB) / 2; if(solid) box(B, 7.1, .14, 2.3, C.wood, 0, .07, .02, .06);
    const poster = paint(cv(8, 8, g => { g.fillStyle = '#7A1420'; g.fillRect(0, 0, 8, 8); }), { roughness:.5 });
    Promise.all([pic('logos/santy-factory-2.png'), pic(`bg/santy3d/name-${k}.png`), pic(`bg/santy-booth-${k}-2.png`)]).then(([logo, nm, art]) => { poster.map = cv(464, 680, (g, w, h) => {
        g.fillStyle = '#6E101C'; g.fillRect(0, 0, w, h); g.strokeStyle = C.gold; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32); g.fillStyle = C.sign; g.beginPath(); g.roundRect(34, 34, w - 68, 236, 18); g.fill(); if(logo){ const q = Math.min(340 / logo.width, 214 / logo.height); g.drawImage(logo, (w - logo.width * q) / 2, 152 - logo.height * q / 2, logo.width * q, logo.height * q); }
        if(nm){ const c = document.createElement('canvas'); c.width = 400; c.height = Math.round(400 * nm.height / nm.width); const q = c.getContext('2d'); q.drawImage(nm, 0, 0, c.width, c.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#FFF3DC'; q.fillRect(0, 0, c.width, c.height); g.drawImage(c, (w - 400) / 2, 292); }
        if(art){ const q = 196 / art.height; g.drawImage(art, 52, 358, art.width * q, 196); } g.textAlign = 'center'; [['6 TICKETS', 376], ['10 TICKETS', 462]].forEach(([t, y]) => { g.fillStyle = C.gold; g.beginPath(); g.roundRect(204, y, 212, 66, 10); g.fill(); g.fillStyle = '#6E101C'; g.font = `700 34px ${FONT}`; g.fillText(t, 310, y + 45); });
        g.fillStyle = '#FFF3DC'; g.font = `600 31px ${FONT}`; g.fillText('ถ่าย Photo Booth กับเมมเบอร์', w / 2, 616, w - 64); }); poster.needsUpdate = true; glow(poster); kick(); });
    const print = cv(300, 660, (g, w, h) => { g.fillStyle = W; g.fillRect(0, 0, w, h); const q = rnd(77), f = (x, y, R, c) => { g.strokeStyle = c; g.lineWidth = R * .13; g.lineCap = 'round'; for(let a = 0; a < 6; a++){ g.save(); g.translate(x, y); g.rotate(a * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.moveTo(0, -R * .55); g.lineTo(R * .28, -R * .82); g.moveTo(0, -R * .55); g.lineTo(-R * .28, -R * .82); g.stroke(); g.restore(); } };
      for(let a = 0; a < 22; a++) f(34 + (a % 4) * 78 + (Math.floor(a / 4) % 2) * 26 - 8, 60 + Math.floor(a / 4) * 112 + q() * 26, 20 + q() * 16, [C.red, '#2F7A4C', C.gold][a % 3]); });
    KX.forEach((x, i) => cabinet(B, i, x, W, poster, solid, `bg/santy3d/name-${k}.png`));
    [[-1, KX[0] - KW / 2 - .006], [1, KX[2] + KW / 2 + .006]].forEach(([q, x]) => { const o = plane(B, 1.24, 2.72, paint(print), x, 1.7, Z, .04); o.rotation.y = q * Math.PI / 2; });
    if(!solid) return;
    // candy sticks where the cabinets meet and at both ends
    [-3.42, -1.14, 1.14, 3.42].forEach(x => { cyl(B, .058, .058, KH + .04, candy, x, .14 + KH / 2, KF + .05, 14); ball(B, .15, C.snow, x, .16, KF + .1, 1.5, .5, 1.2); });
    for(let i = 0; i < 13; i++) ball(B, .2 + r() * .1, C.snow, -3.4 + i * .565 + r() * .1, .04, 1.22 + r() * .06, 1.4, .45, .8);
  }
  /* The special lane of 27 Dec 2026 is a cabinet of its own beside the three (the owner, 26 Dec): the same make in the red and gold of its poster, which
     hangs in its frame, SPECIAL! from that poster on its lightbox. It is fetched and put up only on a day that has the lane. */
  const LANE = { x:5.05, z:.22, ry:-.26, tx:1.42, zoom:1.28 };
  function addLane(b){
    const O = grp(b.B), G = grp(O, LANE.x, 0, LANE.z, LANE.ry), L = { O, G, up:false }, stop = new AbortController(), late = setTimeout(() => stop.abort(), 9000); O.visible = false;
    L.card = Card(G, 3, 'snap', 0); L.card.x = LANE.x; L.card.lane = true;
    L.wait = model('lib/three/booth-snapx-1.bin', stop.signal).then(m => { m.house.forEach(q => mesh(q.g, skin(q.skin), G).scale.setScalar(q.s)); return false; }, err => { console.warn(err); return true; }).then(solid => {
      const p = paint(cv(8, 8, g => { g.fillStyle = '#C01A2B'; g.fillRect(0, 0, 8, 8); }), { roughness:.5 }); pic('posters/santy-snap-special-2-s.webp').then(i => { if(!i) return; p.map = cv(464, 680, (g, w, h) => { g.fillStyle = '#C01A2B'; g.fillRect(0, 0, w, h); const q = w * i.height / i.width; g.drawImage(i, 0, 0, w, q); }); p.needsUpdate = true; glow(p); kick(); });
      if(solid){ box(G, 2.44, .14, 2.3, C.wood, 0, .07, .02, .06); [-1.14, 1.14].forEach(x => { cyl(G, .058, .058, KH + .04, candy, x, .14 + KH / 2, KF + .05, 14); ball(G, .15, C.snow, x, .16, KF + .1, 1.5, .5, 1.2); }); }
      cabinet(G, 3, 0, '#C4202F', p, solid, 'bg/santy3d/name-snapx.webp'); wire(O, [3.42, 3.18, .8], [3.95, 3.2, .62], 3, .16); wire(O, [6, 3.1, 1.1], [7.05, 2.5, -1.3]); }, err => console.error(err)).then(() => { clearTimeout(late); L.up = true; kick(); });
    return L;
  }
  // the lane is there or not: the tree, the lights and the rabbit at the right end make room for it
  function setLane(b, on){
    const L = b.lane, Y = b.B.userData.yard || {}; if(L) L.O.visible = on; b.cards = on ? [...b.three, L.card] : b.three; b.wide = on;
    if(Y.firs) Y.firs[1].position.set(on ? 7.05 : 4.75, 0, on ? -1.3 : -1.3); if(Y.wires) Y.wires[1].visible = !on; if(b.pet) b.pet.position.x = on ? 6.62 : SPOT.snap[0];
    sun.shadow.camera.right = on ? 9.5 : 7; sun.shadow.camera.updateProjectionMatrix();
  }
  const holes = [['10', .32], ['5', .38], ['3', .44]];
  const PROPS = {
    stamp(B, solid){ if(solid){ const g = grp(B, 3.3, 0, .9, -.4); g.rotation.z = -.05; box(g, 1.35, .22, .9, C.ink, 0, .13, 0, .08); box(g, 1.3, .3, .86, '#D19A72', 0, .38, 0, .08); box(g, 1.32, .1, .88, C.gold, 0, .56, 0, .04);
        lathe(g, [[0, .6], [.34, .6], [.3, .74], [.17, .95], [.15, 1.3], [.24, 1.55], [.35, 1.78], [.32, 2.02], [.16, 2.16], [0, 2.18]], mat('#C98B62', { roughness:.5 }), 0, 0, 0); }
        const s = grp(B, -3.2, 0, .9, .32); if(solid){ box(s, 1.35, 1.75, .09, C.wood, 0, 1.12, 0, .06); [-.5, .5].forEach(x => box(s, .1, .5, .1, C.dark, x, .2, -.02, .02)); } plane(s, 1.2, 1.58, paint(cv(360, 474, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); const st = (x, y, r, c, n = 5) => { q.fillStyle = c; q.beginPath(); for(let i = 0; i < n * 2; i++){ const a = i / n * Math.PI - Math.PI / 2, d = i % 2 ? r * .45 : r; q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } q.fill(); };
            q.fillStyle = C.red; q.font = `700 38px ${FONT}`; q.textAlign = 'center'; q.fillText('TATTOO', w / 2, 56); st(80, 150, 46, C.gold); st(280, 290, 40, '#7FC4E8', 6); q.fillStyle = C.pine; [[180, 128], [180, 158]].forEach(([x, y], i) => { q.beginPath(); q.moveTo(x, y - 46); q.lineTo(x + 38 + i * 10, y + 24); q.lineTo(x - 38 - i * 10, y + 24); q.fill(); }); q.fillStyle = C.brown; q.fillRect(172, 182, 16, 20);
            q.fillStyle = C.red; q.beginPath(); q.moveTo(280, 190); q.bezierCurveTo(220, 146, 246, 100, 280, 132); q.bezierCurveTo(314, 100, 340, 146, 280, 190); q.fill(); q.lineWidth = 18; q.lineCap = 'round'; q.strokeStyle = C.red; q.beginPath(); q.moveTo(66, 346); q.lineTo(66, 270); q.arc(90, 270, 24, Math.PI, 0); q.stroke(); q.setLineDash([12, 18]); q.lineCap = 'butt'; q.strokeStyle = '#fff'; q.stroke(); q.setLineDash([]);
            q.fillStyle = C.gold; q.beginPath(); q.arc(180, 290, 34, Math.PI, 0); q.lineTo(222, 326); q.lineTo(138, 326); q.fill(); q.beginPath(); q.arc(180, 332, 11, 0, TAU); q.fill(); st(90, 414, 30, C.pine); st(180, 414, 30, C.red); st(270, 414, 30, C.gold); })), 0, 1.12, .052, .04);
        // temporary tattoos laid out on the counter for her to pick from and put on the fan, as at the earlier event (the owner, 22 Dec 2026): small
        // sheets lying loose on the wood, one of each design in front of each member, no tray (the owner's word). The designs are the board's outside, not the official ones
        const pts = (q, l) => { q.beginPath(); l.forEach(([x, y], n) => q[n ? 'lineTo' : 'moveTo'](x, y)); q.closePath(); q.fill(); }, star = (q, x, y, r) => pts(q, Array.from({ length:10 }, (_, n) => { const a = n * Math.PI / 5 - Math.PI / 2, d = n % 2 ? r * .46 : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
        const ART = [q => { q.fillStyle = '#EDB02E'; star(q, 64, 67, 46); },
          q => { q.fillStyle = '#2F7A4C'; pts(q, [[64, 18], [96, 60], [32, 60]]); pts(q, [[64, 40], [106, 94], [22, 94]]); q.fillStyle = C.brown; q.fillRect(56, 94, 16, 18); q.fillStyle = C.gold; star(q, 64, 20, 12); q.fillStyle = C.red; [[52, 78], [76, 84], [64, 58]].forEach(([x, y]) => { q.beginPath(); q.arc(x, y, 5, 0, TAU); q.fill(); }); },
          q => { q.fillStyle = '#D8233A'; q.beginPath(); q.moveTo(64, 108); q.bezierCurveTo(-6, 58, 30, 6, 64, 42); q.bezierCurveTo(98, 6, 134, 58, 64, 108); q.fill(); },
          q => { q.lineWidth = 20; q.strokeStyle = C.red; const l = () => { q.beginPath(); q.moveTo(46, 112); q.lineTo(46, 46); q.arc(66, 46, 20, Math.PI, 0); q.lineTo(86, 56); q.stroke(); }; l(); q.setLineDash([10, 14]); q.strokeStyle = '#fff'; l(); q.setLineDash([]); },
          q => { q.strokeStyle = '#3E9BD6'; q.lineWidth = 9; q.lineCap = 'round'; for(let n = 0; n < 6; n++){ q.save(); q.translate(64, 64); q.rotate(n * Math.PI / 3); q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -46); q.moveTo(-13, -42); q.lineTo(0, -28); q.lineTo(13, -42); q.stroke(); q.restore(); } },
          q => { q.fillStyle = '#E3A021'; q.beginPath(); q.arc(64, 54, 32, Math.PI, 0); q.lineTo(108, 92); q.lineTo(20, 92); q.fill(); q.beginPath(); q.arc(64, 98, 11, 0, TAU); q.fill(); q.fillStyle = C.red; pts(q, [[64, 24], [36, 10], [36, 38]]); pts(q, [[64, 24], [92, 10], [92, 38]]); },
          q => { q.fillStyle = C.red; pts(q, [[24, 88], [58, 22], [104, 88]]); q.fillStyle = '#C9D3E8'; q.beginPath(); q.roundRect(14, 84, 100, 24, 12); q.fill(); q.beginPath(); q.arc(58, 22, 13, 0, TAU); q.fill(); },
          q => { q.fillStyle = '#2F8C8C'; q.fillRect(26, 50, 76, 58); q.fillStyle = C.red; q.fillRect(56, 50, 16, 58); q.fillRect(20, 40, 88, 16); pts(q, [[64, 40], [34, 16], [28, 38]]); pts(q, [[64, 40], [94, 16], [100, 38]]); }]
          .map(f => paint(cv(128, 128, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 128, 128); f(q); q.setLineDash([]); q.strokeStyle = '#D5DAE6'; q.lineWidth = 4; q.strokeRect(2, 2, 124, 124); }), { color:'#E6E4E1' }));
        const t = rnd(63), tilt = .09; ONE.forEach((x, i) => { for(let n = 0; n < 8; n++){ const c = n % 4, w = n > 3 ? 1 : 0, h = grp(B, x + (c - 1.5) * .325 + (t() - .5) * .05, 1.017 + .126 * Math.sin(tilt) + n * .0006, .265 + w * .37 + (t() - .5) * .02, (t() - .5) * .36);
            plane(h, .25, .25, ART[(n * 3 + i * 2) % 8], 0, 0, 0, .014).rotation.x = -Math.PI / 2 + tilt; } }); },   // the far edge a hair up, as paper lies: dead flat, the designs cannot be read from the front
    sprinkle(B, solid){ if(!solid) return; const gm = (p, s, x, y, z, ry, rx = 0) => { const g = grp(p, x, y, z, ry); g.rotation.x = rx; const sh = new THREE.Shape(); const P = [[0, 1.92], [.36, 1.8], [.46, 1.5], [.36, 1.24], [.82, 1.3], [1, 1.1], [.86, .86], [.46, .84], [.46, .56], [.66, .16], [.5, -.04], [.22, .04], [0, .38]];
            const all = P.concat(P.slice(1, -1).reverse().map(q => [-q[0], q[1]])); const cu = new THREE.CatmullRomCurve3(all.map(q => new THREE.Vector3(q[0], q[1], 0)), true, 'catmullrom', .5).getPoints(70); cu.forEach((q, i) => sh[i ? 'lineTo' : 'moveTo'](q.x, q.y));
            mesh(memo(gc, 'ginger', () => ext(sh, .2, .05, 2)), mat('#B9743A', { roughness:.9 }), g); const w = mat('#FFF6E8', { roughness:.6 }); [-.16, .16].forEach(a => ball(g, .055, w, a, 1.6, .1)); [[-.12, 1.4], [0, 1.36], [.12, 1.4]].forEach(a => ball(g, .038, w, a[0], a[1], .1)); [.9, .68].forEach(a => ball(g, .065, w, 0, a, .1));
            [[.78, 1.08, .3], [-.78, 1.08, -.3], [.42, .2, .9], [-.42, .2, -.9]].forEach(a => { const o = box(g, .22, .06, .04, w, a[0], a[1], .1, .02); o.rotation.z = a[2] + Math.PI / 2; }); [-1, 1].forEach(a => ball(g, .15, '#D8323F', a * .15, 1.16, .12, 1.15, .8, .5)); ball(g, .07, '#F07480', 0, 1.16, .16); g.scale.setScalar(s); return g; };
        gm(B, 1.12, 3.2, .06, .95, -.35); ONE.forEach((x, i) => { cyl(B, .24, .22, .04, '#fff', x, 1.03, .56, 24); gm(B, .19, x, 1.068, .739, 0, -Math.PI / 2); });   // flat on the plate, whose top is at 1.05: tilted, it hung in the air (the owner, 22 Dec 2026)
        const g = grp(B, -3.2, 0, .95, .2); lathe(g, [[0, 0], [.5, 0], [.66, .62], [.6, .66], [0, .66]], '#B79AE0', 0, 0, 0); [[.66, .74, .2], [.52, 1, .18], [.36, 1.24, .15], [.2, 1.44, .12]].forEach(([r, y, t]) => { const o = mesh(new THREE.TorusGeometry(r * .62, t, 12, 28), mat('#FFF3F6', { roughness:.55 }), g, 0, y, 0); o.rotation.set(Math.PI / 2 + .08, 0, 0); }); ball(g, .16, '#D8323F', 0, 1.7, 0);
        const r = rnd(5); for(let i = 0; i < 34; i++){ const a = r() * TAU, y = .74 + r() * .7, d = lerp(.62, .2, (y - .74) / .7); const o = box(g, .1, .035, .035, [C.red, C.gold, '#3FA067', '#5BA8DC', C.pink][i % 5], Math.sin(a) * d, y, Math.cos(a) * d, .01); o.rotation.set(r() * 3, a, r() * 3); }
        cane(B, -2.72, 1.75, .9, .3); cane(B, 1.75, 2.3, .8, .2); },
    tap(B, solid){ const g = grp(B, 3.3, 0, .8, -.38); if(solid){ const btn = (p, s, x, y, z) => { const g = grp(p, x, y, z); cyl(g, .62, .72, .34, '#5B3E9E', 0, .17, 0, 32); cyl(g, .56, .6, .16, C.gold, 0, .4, 0, 32); lathe(g, [[0, .78], [.2, .77], [.38, .7], [.45, .58], [.45, .46], [0, .46]], mat('#E5202F', { roughness:.25 }), 0, 0, 0); g.scale.setScalar(s); return g; };
        btn(B, 1.15, -3.1, 0, 1.05); ONE.forEach((x, i) => btn(B, .3, x, 1.01, .56));
        box(g, 1.25, 1.05, 1, '#8B6CCB', 0, .52, 0, .07); box(g, 1.15, 1.2, .62, '#A48BDB', 0, 1.6, -.16, .07); box(g, 1.3, .34, .72, '#9ACB3C', 0, 2.24, -.1, .06); const cp = box(g, 1.3, .12, .62, '#D9CDF2', 0, 1.1, .36, .04); cp.rotation.x = .16; [-.35, 0, .35].forEach((x, i) => cyl(g, .1, .1, .1, [C.red, C.gold, '#3FA067'][i], x, 1.2, .42, 18)); ball(g, .6, C.snow, 0, 2.42, -.1, 1.05, .2, .6); }
        plane(g, .94, .8, new THREE.MeshBasicMaterial({ map:cv(300, 256, (q, w, h) => { q.fillStyle = '#17305E'; q.fillRect(0, 0, w, h); q.font = `700 50px ${FONT}`; q.textAlign = 'center'; q.fillStyle = '#FFE08A'; q.fillText('TAP!', w / 2, 62); [['#E5404C', .82], ['#5BC6EE', .64]].forEach(([c, v], i) => { q.fillStyle = '#0E2044'; q.fillRect(30, 92 + i * 68, 240, 44); q.fillStyle = c; q.fillRect(30, 92 + i * 68, 240 * v, 44); }); }) }), 0, 1.6, .165, .04); const top = paint(text('TAP! TAP! BOOM!', 512, 112, { bg:'#9ACB3C', s:56 })); glow(top); plane(g, 1.1, .24, top, 0, 2.24, .265); },
    snowball(B, solid){ const g = grp(B, -3.4, 0, 1.45, .36); g.scale.setScalar(.9); const T = grp(g, 0, .72, 0); T.rotation.x = -.95; if(solid){ box(T, 1.7, 2.1, .14, '#5BA8DC', 0, 0, 0, .14); box(T, 1.54, 1.94, .03, '#EAF4FB', 0, 0, .075, .1); }
        holes.forEach(([n, r], i) => { const y = .62 - i * .6, x = [0, -.3, .3][i]; if(solid){ mesh(new THREE.TorusGeometry(r * .62, .05, 10, 30), mat([C.red, C.gold, '#3FA067'][i]), T, x, y, .1); mesh(new THREE.CircleGeometry(r * .6, 28), mat('#233A5C'), T, x, y, .096, 0); } plane(T, .34, .3, new THREE.MeshBasicMaterial({ map:text(n, 96, 84, { c:['#C01A2B', '#B47A10', '#2C7A4C'][i], s:74 }), transparent:true }), x + (x > 0 ? -1 : 1) * .52, y, .1); }); if(!solid) return; [-.7, .7].forEach(x => box(g, .1, 1.35, .1, C.wood, x, .62, -.62, .02));
        const s = grp(B, 3.25, 0, .95, -.3); ball(s, .72, C.snow, 0, .62, 0); ball(s, .52, C.snow, 0, 1.55, 0); const tor = mesh(new THREE.TorusGeometry(.38, .11, 10, 28), mat(C.red), s, 0, 1.2, 0); tor.rotation.x = Math.PI / 2; const sc = box(s, .2, .55, .08, C.red, .2, .95, .56, .03); sc.rotation.set(-.25, 0, -.12); cyl(s, .52, .52, .06, C.ink, 0, 1.95, 0, 28); cyl(s, .34, .36, .5, C.ink, 0, 2.2, 0, 28); cyl(s, .365, .375, .12, C.red, 0, 2.03, 0, 28);
        [-.17, .17].forEach(x => ball(s, .055, C.ink, x, 1.66, .48)); const n = cyl(s, .005, .07, .34, '#F08A3C', 0, 1.52, .64, 12); n.rotation.x = Math.PI / 2; [.78, .5].forEach(y => ball(s, .06, C.ink, 0, y, .71)); [-1, 1].forEach(k => { const a = cyl(s, .025, .035, .8, C.dark, k * .85, 1.05, 0, 7); a.rotation.z = -k * 1.05; });
        ONE.forEach((x, i) => { const X = x; ball(B, .13, C.snow, X - .13, 1.13, .56); ball(B, .13, C.snow, X + .13, 1.13, .56); ball(B, .13, C.snow, X, 1.34, .56); }); [[-1.6, 2.5, .2], [-1.25, 2.75, .16], [1.7, 2.2, .22]].forEach(([x, z, r]) => ball(B, r, '#E6EDFB', x, r, z)); },
    /* one big booth split into three lanes, each with its squares 1 to 10 running in to the member on square 10
       (the owner's word, 22 Dec 2026: the real one is laid out so; the poster gives the ten squares and who stands on the last) */
    roll(B, solid){ const Z1 = 4.15, dz = .5, r = rnd(41), ends = [Z1 + .42, .62]; if(solid) box(B, 5.3, .14, 4.3, '#C98B5E', 0, .068, 2.62, .05);
        const nums = Array.from({ length:10 }, (_, i) => new THREE.MeshBasicMaterial({ map:text(String(i + 1), 160, 92, { c:i === 9 ? '#6A3026' : '#FFF3DF', s:88 }), transparent:true }));
        const chk = paint(cv(320, 32, q => { for(let a = 0; a < 20; a++) for(let b = 0; b < 2; b++){ q.fillStyle = (a + b) % 2 ? '#fff' : '#1D1D22'; q.fillRect(a * 16, b * 16, 16, 16); } }));
        CX.forEach(x => { for(let i = 0; i < 10; i++){ const g = grp(B, x, .14, Z1 - i * dz); if(solid) box(g, 1.06, .08, .46, i === 9 ? C.gold : i % 2 ? C.red : '#7A4632', 0, .04, 0, .05); const f = plane(g, .8, .46, nums[i], 0, .083, 0); f.rotation.x = -Math.PI / 2; f.receiveShadow = false; }
          const l = plane(B, 1.06, .07, chk, x, .226, Z1 - 9 * dz + .25); l.rotation.x = -Math.PI / 2; });
        if(!solid) return;
        // the rails between the lanes: candy posts with a garland slung from one to the next
        [-2.32, -.76, .76, 2.32].forEach((x, k) => { const out = k % 3 === 0, n = 4; for(let i = 0; i < n; i++){ const z = lerp(ends[0], ends[1], i / (n - 1)); cyl(B, .055, .055, .46, candy, x, .37, z, 12); ball(B, .085, i ? C.snow : C.gold, x, .62, z);
            if(i < n - 1) for(let a = 0; a < 9; a++){ const t = (a + .5) / 9, z2 = lerp(z, lerp(ends[0], ends[1], (i + 1) / (n - 1)), t), y = .5 - Math.sin(t * Math.PI) * .12; ball(B, .06, a % 2 ? C.pine : '#557F41', x, y, z2, .8, .8, 1.35); if(a % 4 === 2) ball(B, .045, bulbs[(a + i + k) % 4], x, y - .05, z2, 1, 1, 1); } }
          if(out) for(let i = 0; i < 8; i++) ball(B, .2 + r() * .1, C.snow, x + Math.sign(x) * .36, .04, .9 + i * .54, .9, .5, 1.5); });
        [-1, 1].forEach(q => { cyl(B, .025, .025, 1.9, C.dark, q * 2.86, .95, 1, 8); mesh(new THREE.PlaneGeometry(.72, .5), paint(cv(128, 96, g => { for(let a = 0; a < 4; a++) for(let b = 0; b < 3; b++){ g.fillStyle = (a + b) % 2 ? '#fff' : '#1D1D22'; g.fillRect(a * 32, b * 32, 32, 32); } }), { side:THREE.DoubleSide }), B, q * 3.23, 1.64, 1); });
        const d = grp(B, -3.42, .5, 2.35, .5); box(d, .98, .98, .98, '#E8F1F1', 0, 0, 0, .14); const dots = (n, c, f) => { const o = { 1:[[0, 0]], 4:[[-1, -1], [1, 1], [-1, 1], [1, -1]], 6:[[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }[n]; o.forEach(([u, v]) => { const p = ball(d, n === 1 ? .13 : .1, c, 0, 0, 0); f(p, u * .25, v * .27); }); };
        dots(4, '#2F6FB8', (p, u, v) => { p.position.set(u, v, .49); p.scale.z = .02; }); dots(6, '#E5502A', (p, u, v) => { p.position.set(u, .49, v); p.scale.y = .02; }); dots(1, '#4FA83A', (p, u, v) => { p.position.set(.49, v, u); p.scale.x = .02; }); gift(B, 3.65, 1.25, .72, '#7FB2DC', '#48637E', -.3); },
    hachi(B, solid){ const cup = (p, s, x, y, z) => { const g = grp(p, x, y, z); lathe(g, [[0, 0], [.3, 0], [.32, .07], [.5, .16], [.66, .42], [.7, .72], [.64, .72], [.58, .46], [0, .44]], mat('#3C5A48', { roughness:.4 }), 0, 0, 0); const o = mesh(memo(gc, 'tea', () => new THREE.CircleGeometry(.62, 32)), mat('#9CBF55', { roughness:.6 }), g, 0, .6, 0); o.rotation.x = -Math.PI / 2; g.scale.setScalar(s); return g; };
        if(solid) cup(B, 1.05, -3.15, 0, 1); const st = mat('#ffffff', { transparent:true, opacity:.55 }); [-.25, .05, .32].forEach((x, i) => { const c = new THREE.CatmullRomCurve3([0, 1, 2, 3].map(j => new THREE.Vector3(-3.15 + x + (j % 2 ? .09 : -.09), .95 + j * .26 + i * .05, 1.05))); mesh(new THREE.TubeGeometry(c, 16, .035, 6), st, B, 0, 0, 0, 0); });
        if(!solid) return; const w = grp(B, 3.25, 0, 1, -.2); w.rotation.z = -.1; cyl(w, .2, .22, .78, '#C9A86A', 0, 1.56, 0, 20); cyl(w, .235, .235, .1, C.green, 0, 1.18, 0, 20); for(let i = 0; i < 26; i++){ const a = i / 26 * TAU, k = i % 2 ? .3 : .38; const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.sin(a) * .2, 1.15, Math.cos(a) * .2), new THREE.Vector3(Math.sin(a) * (k + .16), .55, Math.cos(a) * (k + .16)), new THREE.Vector3(Math.sin(a) * k, .05, Math.cos(a) * k)); mesh(new THREE.TubeGeometry(c, 8, .025, 5), mat('#E0C68C'), w); }
        ONE.forEach((x, i) => cup(B, .27, x, 1.01, .56)); },
    merch(B, solid){ const g = grp(B, 3.35, 0, .85, -.34); if(solid){ box(g, 1.5, 2.2, .1, C.wood, 0, 1.2, -.06, .05); [-.6, .6].forEach(x => box(g, .1, .3, .5, C.dark, x, .13, -.06, .02)); } [['bnk48', -.36], ['cgm48', .36]].forEach(([k, x]) => { const f = plane(g, .64, .8, paint(cv(8, 8, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 8, 8); })), x, 1.74, .0, .02); pic(`posters/santy-calendar-${k}-s.jpg`).then(i => { if(!i) return; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; f.material.map = t; f.material.needsUpdate = true; kick(); }); });
        if(solid){ const tee = (x, c) => { const s = new THREE.Shape(); [[-.12, .42], [-.36, .32], [-.3, .1], [-.2, .15], [-.2, -.4], [.2, -.4], [.2, .15], [.3, .1], [.36, .32], [.12, .42], [0, .34]].forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](q[0], q[1])); mesh(memo(gc, 'tee', () => ext(s, .06, .015, 2)), mat(c), g, x, .8, .04); }; tee(-.36, C.red); tee(.36, '#2F5A45');
        const b = grp(B, -3.15, 0, .95, .3); gift(b, 0, 0, 1.05, C.deep, C.teal, .1); gift(b, .1, .02, .68, '#7FB2DC', '#48637E', -.4, .97); const bag = (x, z, c) => { const q = grp(b, x, 0, z); box(q, .5, .62, .26, c, 0, .31, 0, .02); [-.1, .1].forEach(d => { const h = mesh(memo(gc, 'hdl', () => new THREE.TorusGeometry(.13, .016, 6, 18, Math.PI)), mat(C.dark), q, 0, .61, d); }); }; bag(.1, 1.0, C.red); bag(-.75, .75, '#2F5A45'); }
        // the counter as the groups' real merchandise tables are (the owner, 22 Dec 2026): a basket of photosets in white envelopes, a basket of folded shirts in
        // clear bags, and a little rack of charms; the charm is this event's own air freshener, cut from the poster
        const Y = 1.017, Z = .47, W = 1.14, D = .42, r = rnd(29);
        const slots = memo(mc, 'slots', () => paint(cv(256, 64, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 256, 64); q.globalCompositeOperation = 'destination-out'; for(let n = 0; n < 16; n++) [10, 36].forEach(y => { q.beginPath(); q.roundRect(n * 16 + 4, y, 8, 19, 4); q.fill(); }); }), { alphaTest:.5, side:THREE.DoubleSide }));
        const basket = (x, c) => { const g = grp(B, x, Y, Z), H = .17, m = slots.clone(); if(!solid) return g; m.color.set(c); box(g, W - .02, .02, D - .02, c, 0, .01, 0, .008);
          [[W, 0, D / 2, 0], [W, 0, -D / 2, 0], [D, W / 2, 0, Math.PI / 2], [D, -W / 2, 0, Math.PI / 2]].forEach(([w, X, z, ry]) => { plane(g, w, H, m, X, H / 2, z).rotation.y = ry; const e = grp(g, X, H, z, ry); box(e, w + .03, .03, .03, c, 0, 0, 0, .012); }); return g; };
        const a = basket(ONE[0], '#F1F3F8'), env = paint(cv(128, 170, (q, w, h) => { q.fillStyle = '#FDFDFF'; q.fillRect(0, 0, w, h); q.strokeStyle = '#C3CADB'; q.lineWidth = 3; q.strokeRect(1.5, 1.5, w - 3, h - 3); q.beginPath(); q.moveTo(0, 30); q.lineTo(w, 30); q.stroke(); q.fillStyle = C.red; q.textAlign = 'center'; q.font = `700 17px ${FONT}`; q.fillText('PHOTOSET', w / 2, 62); }));
        for(let c = 0; c < 4; c++) for(let n = 0; n < 7; n++){ const e = grp(a, (c - 1.5) * .272 + (r() - .5) * .014, .02, -.15 + n * .048); e.rotation.set(-.24, 0, (r() - .5) * .05); const h = r(); if(solid) box(e, .24, .3, .012, '#EEF1F7', 0, .15 + h * .012, 0, .004); if(n === 6) plane(e, .236, .296, env, 0, .156, .0075); }
        const t = basket(ONE[1], C.red), shirt = c => paint(cv(192, 192, (q, w) => { q.fillStyle = c; q.fillRect(0, 0, w, w); q.strokeStyle = 'rgba(0,0,0,.2)'; q.lineWidth = 3; [26, w - 26].forEach(X => { q.beginPath(); q.moveTo(X, 0); q.lineTo(X, w); q.stroke(); });
            q.fillStyle = 'rgba(0,0,0,.45)'; q.beginPath(); q.ellipse(w / 2, 14, 38, 24, 0, 0, TAU); q.fill(); q.strokeStyle = 'rgba(255,255,255,.55)'; q.lineWidth = 6; q.beginPath(); q.ellipse(w / 2, 14, 42, 29, 0, 0, TAU); q.stroke(); }));
        const film = paint(cv(192, 224, (q, w, h) => { q.fillStyle = 'rgba(255,255,255,.16)'; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,255,255,.26)'; [[22, 26], [62, 9], [142, 16]].forEach(([X, k]) => { q.beginPath(); q.moveTo(X + 34, 0); q.lineTo(X + 34 + k, 0); q.lineTo(X + k - 20, h); q.lineTo(X - 20, h); q.fill(); }); q.strokeStyle = 'rgba(255,255,255,.95)'; q.lineWidth = 5; q.strokeRect(2.5, 2.5, w - 5, h - 5); q.beginPath(); q.moveTo(0, 24); q.lineTo(w, 24); q.stroke(); }), { transparent:true, depthWrite:false, roughness:.25 });
        const tees = [C.red, '#F4F1EA', '#2F5A45'].map(c => [c, shirt(c)]);
        for(let c = 0; c < 3; c++) for(let n = 0; n < 4; n++){ const [col, m] = tees[(c + n) % 3], e = grp(t, (c - 1) * .362 + (r() - .5) * .012, .055, -.12 + n * .086); e.rotation.set(-.3, 0, (r() - .5) * .04); if(solid) box(e, .31, .28, .05, col, 0, .14, 0, .02); plane(e, .3, .27, m, 0, .14, .027, .015); plane(e, .335, .31, film, 0, .15, .034).castShadow = false; }
        const k = grp(B, ONE[2], Y, Z); if(solid){ box(k, W, .035, .3, C.wood, 0, .018, 0, .012); [-.53, .53].forEach(x => cyl(k, .016, .016, .39, C.gold, x, .215, 0, 12)); cyl(k, .014, .014, 1.1, C.gold, 0, .4, 0, 12).rotation.z = Math.PI / 2; }
        const tree = new THREE.MeshStandardMaterial({ alphaTest:.5, side:THREE.DoubleSide, roughness:.7, visible:false });
        pic('bg/santy3d/cut-charm.png').then(i => { if(!i) return; const q = new THREE.Texture(i); q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; tree.map = tree.emissiveMap = q; tree.emissive.set('#ffffff'); tree.emissiveIntensity = .3; tree.visible = true; tree.needsUpdate = true; kick(); });
        for(let n = 0; n < 6; n++){ const e = grp(k, (n - 2.5) * .172, .4, .018, (r() - .5) * .3); e.rotation.z = (r() - .5) * .08; if(solid) mesh(memo(gc, 'loop', () => new THREE.TorusGeometry(.05, .005, 6, 20)), mat('#F4F1EA'), e, 0, -.03, 0).scale.set(.45, .9, 1); plane(e, .158, .27, tree, 0, -.2, 0); } } };
  const SPOT = { snap:[3.95, 1.05], stamp:[2.05, 2.25], sprinkle:[2.75, 2.35], tap:[2.05, 2.3], snowball:[2.05, 2.35], roll:[3.12, 2.1], hachi:[2.05, 2.3], merch:[2.75, 2.4] };

  /* ---- the members: a photo card each on the counter, dressed for the day's theme ---- */
  const top = kind => { const g = new THREE.Group(); if(kind === 'santa'){ lathe(g, [[0, .5], [.05, .47], [.2, .18], [.26, 0], [0, 0]], C.red, 0, 0, 0).rotation.z = -.12; const t = mesh(memo(gc, 'fur', () => new THREE.TorusGeometry(.25, .075, 10, 26)), mat(C.snow), g, 0, .02, 0); t.rotation.x = Math.PI / 2; ball(g, .085, C.snow, .07, .52, 0); }
    if(kind === 'antler'){ [-1, 1].forEach(s => { const c = new THREE.CatmullRomCurve3([[.05, 0], [.12, .2], [.26, .36], [.3, .56]].map(p => new THREE.Vector3(s * p[0], p[1], 0))); mesh(new THREE.TubeGeometry(c, 14, .032, 7), mat('#7A4A2E'), g); [[.13, .22, .7], [.25, .34, -.5]].forEach(([x, y, r]) => { const o = cyl(g, .02, .03, .2, '#7A4A2E', s * (x + (r < 0 ? .09 : -.06)), y + .08, 0, 7); o.rotation.z = s * (r < 0 ? -.9 : .7); }); }); ball(g, .085, '#E23B46', 0, .02, .05); }
    if(kind === 'crown'){ const s = new THREE.Shape(); [[-.28, 0], [-.32, .34], [-.15, .17], [0, .42], [.15, .17], [.32, .34], [.28, 0]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); mesh(memo(gc, 'crown', () => ext(s, .12, .025, 2)), mat('#F0BE3A', { roughness:.3, metalness:.25, emissive:'#C98A1E', emissiveIntensity:.5 }), g); [[-.32, .36], [0, .44], [.32, .36]].forEach(p => ball(g, .045, C.red, p[0], p[1], 0)); }
    return g; };
  const tops = { santa:top('santa'), antler:top('antler'), crown:top('crown') };
  // her card stands on a candy stick of its own, from a round foot on the floor up behind the counter, tied with a bow in the day's colour
  function stick(B, turn, rim, x, z){
    cyl(turn, .058, .058, 3, thin, 0, -1.3, -.09, 16);
    const b = grp(turn, 0, -.77, .02); b.scale.setScalar(.8); [-1, 1].forEach(s => { const o = ball(b, .1, rim, s * .125, .015, 0, 1.25, .72, .5); o.rotation.z = s * .3; const t = box(b, .075, .2, .03, rim, s * .07, -.13, 0, .01); t.rotation.z = s * .38; }); ball(b, .058, C.gold, 0, .01, .04);
    cyl(B, .3, .34, .07, rim, x, .2, z - .08, 28); cyl(B, .1, .16, .08, C.gold, x, .27, z - .08, 20);
  }
  function Card(B, i, k, at = KX[i]){
    const snap = k === 'snap', X = snap ? at + .185 : CX[i], [s0, y0, z0, py, pz] = snap ? [.88, 1.4, .56, 1.22, .62] : k === 'roll' ? [.93, .62, -.95, .42, -.88] : [.9, 1.29, -.08, .5, .71];
    const g = grp(B, X, y0, z0), turn = grp(g, 0, .74, 0), rim = new THREE.MeshStandardMaterial({ color:C.red, roughness:.6 });
    if(!snap && k !== 'roll') stick(B, turn, rim, X, z0);
    const pole = snap ? [cyl(B, .03, .03, 1, '#C9CCD3', X, .72, .54, 10), cyl(B, .19, .21, .04, '#C9CCD3', X, .27, .52, 24)] : [];
    mesh(memo(gc, 'cardR', () => ext(rr(1.42, 1.42, .16), .07, .02)), rim, turn, 0, 0, 0); mesh(memo(gc, 'cardW', () => ext(rr(1.34, 1.34, .13), .07, .02)), mat('#fff'), turn, 0, 0, .012);
    const ph = plane(turn, 1.24, 1.24, new THREE.MeshBasicMaterial({ color:'#EFE3E0', toneMapped:false, fog:false }), 0, 0, .05, .1); ph.receiveShadow = false;
    const hat = snap ? grp(B, at - .72, 3.86, .42) : grp(turn, -.5, .62, .02); hat.rotation.z = .42; hat.scale.setScalar(.95); let hk = null;   // a machine wears it on its roof
    const pm = new THREE.MeshBasicMaterial({ toneMapped:false }), plate = box(B, 1.4, .42, .05, C.white, X, py, pz, .08), lab = plane(B, 1.34, .36, pm, X, py, pz + .03, .06); lab.receiveShadow = false; if(snap || k === 'roll') [plate, lab].forEach(o => o.scale.setScalar(snap ? .84 : .92));
    const card = { g, turn, ph, rim, id:null, fwd:snap || k === 'roll', lift:0, dim:0, hits:[ph, plate, lab], x:X, y0, z0, s0,
      // nobody in this cabinet this hour: its curtain, and no card, name or print
      here(on){ [g, plate, lab, ...pole].forEach(o => { o.visible = on; }); if(snap) strips[i].visible = on; },
      strip(t){ if(!snap || !t) return; const m = strips[i], q = t.image; if(m.map) m.map.dispose(); m.map = cv(180, 456, (a, w, h) => { a.fillStyle = '#F29A2E'; a.fillRect(0, 0, w, h); for(let n = 0; n < 3; n++){ a.fillStyle = C.red; a.fillRect(12, 12 + n * 146, 156, 140); a.drawImage(q, 24, 20 + n * 146, 132, 124); } }); m.needsUpdate = true; },
      dress(day){ const D = DAY[day] || DAY['2026-12-25']; rim.color.set(D.rim); if(hk !== D.top){ hk = D.top; hat.clear(); hat.add(tops[hk].clone()); } },
      name(s){ if(pm.map) pm.map.dispose(); pm.map = cv(536, 144, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = C.brown; q.textAlign = 'center'; q.textBaseline = 'middle'; let f = 96; do q.font = `700 ${f}px ${FONT}`; while(q.measureText(s).width > w - 36 && (f -= 4) > 40); q.fillText(s, w / 2, h / 2 + 5); }); pm.needsUpdate = true; } };
    ph.userData.card = plate.userData.card = lab.userData.card = card; return card;
  }
  const shots = new Map(), face = id => memo(shots, id, () => pic(opts.photo(id)).then(i => { if(!i) return null; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }));

  const built = new Map(), booth = k => memo(built, k, () => { const B = new THREE.Group(), cards = [0, 1, 2]; const s = SPOT[k], pet = s && cut(B, CHAR[k], k === 'roll' ? 1 : 1.15, s[0], s[1], s[0] < 0 ? .22 : -.22);
    if(k === 'merch') cut(B, 'rabbit', 1.1, 1.75, 2.55, -.2); const three = cards.map(i => Card(B, i, k)), b = { B, cards:three, three, pet, k, up:false, stop:new AbortController() }; B.visible = false; scene.add(B); const late = setTimeout(() => b.stop.abort(), 9000);
    b.wait = baked(k, B, b.stop).catch(err => { if(!b.stop.left) console.error(err); }).then(() => { clearTimeout(late); b.up = true; }); return b; });

  /* ---- movement: springs for the camera, small timed steps for the rest, and a loop that stops ---- */
  const HOME = { yaw:-.3, pitch:.17 }, cam = { yaw:HOME.yaw - .5, pitch:.3, zoom:1.12, tx:0, ty:2.42 }, aim = { ...HOME, zoom:1, tx:0, ty:2.42 };
  // where the camera rests: the machines are lower than the houses, and the lanes are looked down into
  const VIEW = { snap:{ ty:2.15 }, roll:{ ty:1.42, pitch:.4, yaw:-.2, zoom:1.07 } }, view = () => ({ ty:2.42, zoom:1, tx:0, ...HOME, ...(cur && VIEW[cur.k]), ...(cur && cur.wide && { tx:LANE.tx, zoom:LANE.zoom }) }), TY = () => view().ty;
  let cur = null, day = null, sel = null, W = 0, H = 0, raf = 0, last = 0, drag = null, vis = true, gone = false, need = false; const steps = new Set();
  const run = (ms, f, ease = eOut, wait = 0) => new Promise(ok => { if(still){ f(1); kick(); return ok(); } steps.add({ t:-wait, ms, f, ease, ok }); kick(); });
  const snowN = 150, snowP = new Float32Array(snowN * 3), snowG = new THREE.BufferGeometry(); { const r = rnd(33); for(let i = 0; i < snowN; i++) snowP.set([(r() - .5) * 13, r() * 8, (r() - .5) * 10 + 1.5], i * 3); }
  snowG.setAttribute('position', new THREE.BufferAttribute(snowP, 3)); const snowM = new THREE.PointsMaterial({ color:'#ffffff', size:.11, transparent:true, opacity:0, depthWrite:false, map:cv(32, 32, g => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(.5, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }) }), snow = new THREE.Points(snowG, snowM); snow.frustumCulled = false; scene.add(snow); let fall = 0;
  function place(w = W, h = H){
    camera.aspect = w / h; const t = Math.tan(camera.fov * Math.PI / 360), need = Math.max(2.85 / t, (w / h > 1.25 ? 4.4 : 3.85) / (t * camera.aspect)); const d = need * cam.zoom + 1.2;
    camera.position.set(cam.tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, cam.ty + Math.sin(cam.pitch) * d, Math.cos(cam.yaw) * Math.cos(cam.pitch) * d); camera.lookAt(cam.tx, cam.ty, 0); camera.updateProjectionMatrix(); sky.position.copy(camera.position);
  }
  function frame(now){
    raf = 0; if(gone || !W) return; const dt = Math.min(48, now - last || 16); last = now; let busy = false;
    const k = still ? 1 : 1 - Math.exp(-dt / (drag ? 55 : 170)); for(const a in aim){ const d = aim[a] - cam[a]; if(Math.abs(d) > .0006){ cam[a] += d * k; busy = true; } else cam[a] = aim[a]; }
    for(const s of [...steps]){ s.t += dt; if(s.t < 0){ busy = true; continue; } const u = Math.min(1, s.t / s.ms); s.f(s.ease(u)); if(u === 1){ steps.delete(s); s.ok(); } busy = true; }
    if(cur) for(const c of cur.cards){ const L = sel && c.id === sel ? 1 : 0, D = sel && c.id !== sel ? 1 : 0, q = still ? 1 : 1 - Math.exp(-dt / 110); if(Math.abs(L - c.lift) + Math.abs(D - c.dim) > .004){ c.lift += (L - c.lift) * q; c.dim += (D - c.dim) * q; busy = true; } else { c.lift = L; c.dim = D; }
      c.g.position.y = c.y0 + c.lift * (c.fwd ? .16 : .03); c.g.position.z = c.z0 + c.lift * (c.fwd ? .3 : .04); c.g.scale.setScalar(c.s0 * (1 + c.lift * (c.fwd ? .07 : .05))); if(c.ph.material.map) c.ph.material.color.setScalar(1 - c.dim * .5); }
    if(fall > 0){ fall -= dt; busy = true; for(let i = 0; i < snowN; i++){ let y = snowP[i * 3 + 1] - dt * (.0011 + (i % 7) * .00012); if(y < 0) y += 8; snowP[i * 3 + 1] = y; snowP[i * 3] += Math.sin(now / 900 + i) * .0016; } snowG.attributes.position.needsUpdate = true; snowM.opacity = Math.min(1, fall / 1500, (7000 - fall) / 400) * .95; } else snowM.opacity = 0;
    place(); renderer.render(scene, camera); need = false; if(busy && vis) raf = requestAnimationFrame(frame);
  }
  function kick(){ need = true; if(!raf && vis && !gone){ last = performance.now(); raf = requestAnimationFrame(frame); } }
  function size(){ const w = canvas.clientWidth, h = canvas.clientHeight; if(!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); kick(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); const io = new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; if(vis && need || vis && steps.size) kick(); }); io.observe(canvas);

  /* ---- a finger turns the booth sideways; up and down still scrolls the page ---- */
  const ray = new THREE.Raycaster(), hit = e => { if(!cur) return null; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); const h = ray.intersectObjects(cur.cards.filter(c => c.id).flatMap(c => c.hits), false)[0]; return h ? h.object.userData.card : null; };
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('webglcontextrestored', () => kick());
  canvas.addEventListener('pointerdown', e => { if(!e.isPrimary) return; drag = { x:e.clientX, y:e.clientY, yaw:aim.yaw, pitch:aim.pitch, v:0, px:e.clientX, t:e.timeStamp, moved:false }; });
  canvas.addEventListener('pointermove', e => { if(!drag){ if(e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if(!drag.moved && Math.hypot(dx, dy) < 6) return; if(!drag.moved){ drag.moved = true; try { canvas.setPointerCapture(e.pointerId); } catch(_){} }
    const n = drag.yaw - dx * .0062; aim.yaw = clamp(n, -1, 1) + (n - clamp(n, -1, 1)) * .15; if(e.pointerType === 'mouse') aim.pitch = clamp(drag.pitch + dy * .004, .04, .75); drag.v = (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.t); drag.px = e.clientX; drag.t = e.timeStamp; kick(); });
  const up = e => { if(!drag) return; const d = drag; drag = null; if(e.type === 'pointerup' && !d.moved){ const c = hit(e); opts.onPick && opts.onPick(c && c.id ? c.id : null); } else aim.yaw = clamp(aim.yaw - d.v * (e.timeStamp - d.t < 60 ? .5 : 0), -1, 1); kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function seat(b, ids, quick){
    b.cards.forEach((c, i) => { const id = ids[i] || null; c.dress(day); if(c.id === id && !quick) return; c.id = id; c.here(!!id); if(!id) return; const set = t => { if(c.id !== id) return; c.ph.material.map = t; c.ph.material.color.set(t ? '#fff' : '#EFE3E0'); c.ph.material.needsUpdate = true; c.name(opts.name(id)); c.strip(t); kick(); };
      if(quick){ c.turn.rotation.y = 0; c.ph.material.map = null; c.ph.material.color.set('#EFE3E0'); c.ph.material.needsUpdate = true; c.name(opts.name(id)); face(id).then(set); }
      else { const p = face(id); run(170, u => { c.turn.rotation.y = u * Math.PI / 2; }, t => t * t, i * 80).then(() => p).then(t => { set(t); run(420, u => { c.turn.rotation.y = (u - 1) * Math.PI / 2; }, eBack); }); } });
  }
  mood();
  return {
    // show booth k with these members; way: 1 from the right, -1 from the left, 0 where it stands; lane: who is in its special lane, null for a day without one
    show(k, ids, d, way = 0, lane = null){ const b = booth(k), old = cur; day = d; sel = null; cur = b; const L = lane && (b.lane = b.lane || addLane(b)), turn = b.turn = (b.turn || 0) + 1, all = [0, 1, 2].map(i => ids[i] || null).concat(lane || []), fit = () => { const v = view(); aim.zoom = v.zoom; aim.tx = v.tx; aim.ty = v.ty; };
      if(b === old){ seat(b, ids);
        if(!L){ if(b.wide) setLane(b, false); fit(); return; }
        L.card.dress(day); if(b.wide){ fit(); seat(b, all); return; }
        fit(); Promise.all([b.wait, L.wait]).then(() => { if(gone || b.turn !== turn || cur !== b) return; setLane(b, true); seat(b, all); seat({ cards:[L.card] }, [lane], true); if(!sel) fit(); run(620, u => { L.G.position.x = LANE.x + 7 * (1 - u); }); });
        return; }
      if(!L) setLane(b, false); else { b.cards = [...b.three, L.card]; b.wide = true; L.G.position.x = LANE.x; } fit();
      seat(b, L ? all : ids, true); fall = still ? 0 : 7000; aim.yaw = view().yaw; aim.pitch = view().pitch;
      for(const o of built.values()) if(o !== b && o !== old) o.B.visible = false;
      for(const [q, o] of built) if(o !== b && !o.up){ o.stop.left = true; o.stop.abort(); scene.remove(o.B); built.delete(q); }   // passed by before its file came: the line is for the one on show
      const dir = way || 1, tok = b.tok = (b.tok || 0) + 1; if(old) old.tok = (old.tok || 0) + 1;
      if(old && !still){ const ot = old.tok; run(620, u => { if(old.tok === ot) old.B.position.x = -dir * 15 * u; far.rotation.y = far.userData.a + dir * .12 * u; }, eIO).then(() => { if(old.tok === ot){ old.B.visible = false; old.B.position.x = 0; } }); far.userData.a = far.rotation.y; }
      else if(old) old.B.visible = false;
      // it comes in whole, once its file has: on a slow line the cards stood in the snow without a house (24 Dec 2026)
      const come = () => { if(gone || b.tok !== tok) return; setLane(b, !!b.wide); opts.onWait && opts.onWait(false); b.B.visible = true; b.B.position.x = old && !still ? dir * 15 : 0;
        if(old && !still) run(620, u => { if(b.tok === tok) b.B.position.x = dir * 15 * (1 - u); }, eIO);
        b.cards.forEach((c, i) => { c.lift = c.dim = 0; run(480, u => { c.turn.position.y = .74 - (1 - u) * 1.5; }, eBack, (old ? 420 : 250) + i * 90); }); kick(); };
      if(b.up && (!L || L.up)) come(); else { b.B.visible = false; opts.onWait && opts.onWait(true); Promise.all([b.wait, L && L.wait]).then(come); } kick(); },
    pick(id){ sel = id; const c = id && cur && cur.cards.find(x => x.id === id); aim.zoom = c ? .74 : view().zoom; aim.tx = c ? (c.lane ? LANE.x - .35 : c.x * .55) : view().tx; aim.ty = c ? (cur.k === 'roll' ? 1.45 : 2) : TY(); if(c) aim.yaw = clamp(aim.yaw, -.35, .35); kick(); },
    home(){ const v = view(); aim.yaw = v.yaw; aim.pitch = v.pitch; kick(); },
    turn(d){ aim.yaw = clamp(aim.yaw + d, -1, 1); kick(); },
    night(on){ night = on; mood(); kick(); },
    // the view as it stands, drawn again at the size of a picture
    shot(w, h){ const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); place(w, h); renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); place(); renderer.render(scene, camera); return c; },
    info:() => ({ ...renderer.info.render }),
    dispose(){ gone = true; for(const o of built.values()) if(!o.up){ o.stop.left = true; o.stop.abort(); } cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }   // the phone gets its 3D memory back at once: Safari keeps few contexts open
  };
}
