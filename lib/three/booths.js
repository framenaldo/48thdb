/* The booths of an event as small 3D models, one at a time, with the round's members as photo cards behind the counter
   (BNK48 & CGM48 Santy Factory; the owner's ask, 22 Dec 2026). The houses are modelled here after the event's key visual; the
   lettering, the drawings in the round window and the characters on the snow are cut from the official posters (bg/santy3d/).
   What a booth really looks like, and where it stands in the hall, is not announced: whoever shows this has to say so.
   Nothing is drawn while nothing moves. */
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - t, 3), eIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  eBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const C = { snow:'#F8F9FE', shade:'#CDD6F0', cream:'#F3E2CF', sign:'#FDEAD2', red:'#C01A2B', deep:'#8E1F27', brown:'#6A3026', wood:'#A9714B', dark:'#4A2C22',
  green:'#3E6B33', pine:'#4B7338', teal:'#2F8C8C', gold:'#F4C25B', pink:'#E8626F', ink:'#2B2024', white:'#FFFFFF' };
const ROOF = { snap:'#BE2F38', stamp:'#9A5534', sprinkle:'#C77A2B', tap:'#7A4FB0', snowball:'#2B7FB8', roll:'#2E8C82', hachi:'#2E7D4F', merch:'#5F55B0' };
const DAY = { '2026-12-25':{ rim:'#C01A2B', top:'santa' }, '2026-12-26':{ rim:'#A3348F', top:'antler' }, '2026-12-27':{ rim:'#D4A22A', top:'crown' } };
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
  const FONT = "'IBM Plex Sans','IBM Plex Sans Thai',system-ui,sans-serif";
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
  const HW = 2.5, WH = 3.3, RISE = 1.6, TH = Math.atan(RISE / HW), SL = (HW + .42) / Math.cos(TH), CX = [-1.52, 0, 1.52];
  const stripe = cv(64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = C.red; for(let y = -h; y < h * 2; y += 64){ g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 64); g.lineTo(w, y + 96); g.lineTo(0, y + 32); g.fill(); } });
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(1, 3); const candy = paint(stripe, { roughness:.45 });
  const cane = (p, x, z, s = 1, ry = 0) => { const pts = [[0, 0], [0, .5], [0, 1.02], [.07, 1.24], [.24, 1.3], [.4, 1.2], [.44, 1.02]].map(q => new THREE.Vector3(q[0], q[1], 0));
    const o = mesh(memo(gc, 'cane', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .085, 10)), candyU, p, x, 0, z); o.scale.setScalar(s); o.rotation.y = ry; return o; };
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
  function yard(B, ax, ay){
    tree(B, -4.1, -1.7, 1.18); tree(B, 4.2, -1.3, 1.02); tree(B, 3.3, -3.2, 1.45); tree(B, -2.9, -3.6, 1.3);
    [-1, 1].forEach(s => { const a = new THREE.Vector3(s * ax, ay, .8), b = s < 0 ? new THREE.Vector3(-4.1, 2.75, -1.7) : new THREE.Vector3(4.2, 2.4, -1.3), mid = a.clone().add(b).multiplyScalar(.5); mid.y -= .55; const cu = new THREE.QuadraticBezierCurve3(a, mid, b);
      mesh(new THREE.TubeGeometry(cu, 16, .016, 5), mat(C.dark), B); for(let i = 1; i < 7; i++){ const p = cu.getPoint(i / 7); ball(B, .085, bulbs[i % 4], p.x, p.y - .1, p.z); } });
  }
  // the sign, in the poster's own lettering
  function sign(B, k, y, z){
    const S = grp(B, 0, y, z); box(S, 4.86, .72, .12, C.red, 0, 0, 0, .16); const face = plane(S, 4.66, .54, paint(cv(1024, 118, (g, w, h) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, h); })), 0, 0, .07, .1);
    pic(`bg/santy3d/name-${k}.png`).then(i => { face.material.map = cv(1864, 216, (g, w, h) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, h); if(i){ const s = Math.min(1600 / i.width, 156 / i.height); g.drawImage(i, (w - i.width * s) / 2, (h - i.height * s) / 2, i.width * s, i.height * s); } }); glow(face.material); kick(); });
    [-1.9, -.7, .8, 2].forEach((x, i) => ball(S, .26, C.snow, x, .37, 0, 1.5 - (i % 2) * .5, .36, .42));
    return S;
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
    const D = grp(B, 0, WH + .82, .7); const ring = cyl(D, .47, .47, .1, C.green, 0, 0, 0, 36); ring.rotation.x = Math.PI / 2; const disc = mesh(new THREE.CircleGeometry(.4, 36), paint(cv(256, 256, (g, w) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, w); })), D, 0, 0, .06, 2);
    (async () => { const src = { hachi:null, merch:null }[k] === null ? null : `bg/santy-booth-${k}-2.png`, i = src && await pic(src); disc.material.map = cv(256, 256, (g, w) => { g.fillStyle = C.sign; g.fillRect(0, 0, w, w);
        if(i){ const s = Math.min(188 / i.width, 188 / i.height); g.drawImage(i, (w - i.width * s) / 2, (w - i.height * s) / 2, i.width * s, i.height * s); }
        else { g.translate(128, 128); g.fillStyle = g.strokeStyle = k === 'hachi' ? '#2E7D4F' : C.red; g.lineWidth = 12; g.lineJoin = 'round';
          if(k === 'hachi'){ g.beginPath(); g.moveTo(-66, -12); g.lineTo(66, -12); g.quadraticCurveTo(60, 62, 22, 66); g.lineTo(-22, 66); g.quadraticCurveTo(-60, 62, -66, -12); g.fill(); [-28, 0, 28].forEach(x => { g.beginPath(); g.moveTo(x, -32); g.bezierCurveTo(x - 16, -48, x + 16, -58, x, -78); g.stroke(); }); }
          else { g.fillRect(-62, -30, 124, 98); g.beginPath(); g.arc(0, -30, 32, Math.PI, 0); g.stroke(); g.fillStyle = C.sign; g.font = `700 60px ${FONT}`; g.textAlign = 'center'; g.fillText('48', 0, 42); } } }); glow(disc.material); kick(); })();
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
    // counter and the plates with their names
    box(B, 4.7, .86, .5, cl, 0, .5, .44, .05); box(B, 4.86, .1, .68, C.wood, 0, .96, .46, .04);
    for(let i = 0; i < 9; i++) ball(B, .22 + r() * .12, C.snow, -2.3 + i * .57 + r() * .1, .02, .86 + r() * .1, 1.4, .5, .8);
    yard(B, 2.85, WH - .2);
  }

  /* ---- what stands at each one ---- */
  /* Snap & Smile! is three photo sticker machines side by side, a member each (the owner's word, 22 Dec 2026), not a house */
  const MX = [-2.02, 0, 2.02], strips = [];
  function machines(k, B){
    yard(B, 3, 3.1); const r = rnd(911), hue = ['#C4303B', '#F4E9DA', '#3F7A54'], trim = ['#F4E9DA', C.red, '#F4E9DA'];
    box(B, 6.3, .14, 2.5, C.wood, 0, .07, -.2, .06);
    MX.forEach((x, i) => { const g = grp(B, x, .14, 0), h = hue[i], t = trim[i], F = .74;
      box(g, 1.86, 3.1, 1.5, h, 0, 1.55, -.42, .07);
      // the front stands proud round an opening, lit from inside, with the curtain drawn back
      [-1, 1].forEach(q => box(g, .17, 3.1, .42, h, q * .845, 1.55, .53, .04)); box(g, 1.86, .3, .42, h, 0, 2.95, .53, .05); box(g, 1.86, 1.2, .42, h, 0, .6, .53, .05);
      plane(g, 1.54, 1.62, paint(cv(128, 128, (q, w) => { const e = q.createRadialGradient(64, 50, 8, 64, 64, 90); e.addColorStop(0, '#FFF3D6'); e.addColorStop(1, '#E8A65E'); q.fillStyle = e; q.fillRect(0, 0, w, w); }), { emissive:'#FFC98A', emissiveIntensity:.25 }), 0, 2, .34);
      for(let a = 0; a < 3; a++) [-1, 1].forEach(q => cyl(g, .05, .06, 1.6, a % 2 ? '#D8323F' : C.red, q * (.73 - a * .055), 2, .62 - a * .05, 10));
      for(let a = 0; a < 9; a++){ const o = ball(g, .13, a % 2 ? '#D8323F' : C.red, -.68 + a * .17, 2.78, .62, .8, .85, .35); o.castShadow = false; }
      // a lit marquee, bulbs round the opening
      box(g, 1.7, .34, .1, t, 0, 2.95, F + .03, .08); const mq = plane(g, 1.6, .26, paint(text('PHOTO STICKER', 640, 104, { bg:t, c:i === 1 ? '#fff' : C.red, s:68 })), 0, 2.95, F + .085, .06); glow(mq.material);
      for(let a = 0; a < 7; a++) [-1, 1].forEach(q => ball(g, .05, bulbs[4], q * .845, 1.36 + a * .225, F + .02));
      // below: the screen, the big button, the coin slot and a strip with her on it coming out
      box(g, .56, .5, .06, C.ink, .16, .46, F + .01, .05); const sc = plane(g, .48, .42, new THREE.MeshBasicMaterial({ map:cv(192, 168, (q, w, H) => { q.fillStyle = ['#7FC4E8', '#F7B6C2', '#FFE08A'][i]; q.fillRect(0, 0, w, H); q.fillStyle = C.brown; q.textAlign = 'center'; q.font = `700 84px ${FONT}`; q.fillText(['3', '2', '1'][i], w / 2, 92); q.font = `700 34px ${FONT}`; q.fillText('SMILE!', w / 2, 140); }) }), .16, .46, F + .055, .03); sc.receiveShadow = false;
      const b1 = cyl(g, .13, .15, .06, C.gold, .66, .56, F + .02, 24); b1.rotation.x = Math.PI / 2; ball(g, .1, i ? '#E5202F' : '#3FA067', .66, .56, F + .06, 1, 1, .6); box(g, .16, .05, .03, C.ink, .66, .28, F + .01, .01);
      box(g, .4, .08, .08, C.ink, -.5, .665, F + .02, .03); const s = grp(g, -.5, .65, F + .05); s.scale.setScalar(.76); s.rotation.set(-.1, 0, .03); const sm = new THREE.MeshBasicMaterial({ color:'#fff', side:THREE.DoubleSide }); mesh(memo(gc, 'strip', () => { const q = new THREE.PlaneGeometry(.3, .76); q.translate(0, -.38, 0); return q; }), sm, s); strips[i] = sm;
      // the way in, on the two outer sides: a curtain with a stool under it
      if(i !== 1){ const q = i ? 1 : -1, w = grp(g, q * .935, 0, -.42, q * Math.PI / 2); plane(w, 1.16, 2.5, mat('#4A1F22'), 0, 1.4, .01, .06); cyl(w, .045, .045, 1.24, C.gold, 0, 2.66, .08, 10).rotation.z = Math.PI / 2; for(let a = 0; a < 9; a++) cyl(w, .07, .085, 1.75, a % 2 ? '#D8323F' : C.red, -.5 + a * .125, 1.78, .07, 10); cyl(w, .2, .2, .08, C.gold, 0, .62, .1, 20); cyl(w, .035, .035, .5, C.ink, 0, .36, .1, 8); }
      // snow on top and running over the edge, a garland under it
      ball(g, 1, C.snow, 0, 3.12, -.1, .98, .17, .92); for(let a = 0; a < 9; a++){ const X = -.84 + a * .21, w = .15 + r() * .06; ball(g, w, C.snow, X, 3.13, .68, 1.1, .75, .85); if(r() > .5) ball(g, .055 + r() * .03, C.snow, X, 3 - r() * .05, .78, 1, 1.8, .5); }
      for(let a = 0; a < 15; a++){ const u = a / 14 * 2 - 1; ball(g, .085, a % 2 ? C.pine : '#557F41', u * .86, 1.3 - (1 - u * u) * .12, F + .04, 1.15, .8, .7); if(a % 3 === 1) ball(g, .05, bulbs[(a + i) % 4], u * .86, 1.27 - (1 - u * u) * .12, F + .11); } });
    [-3.03, -1.01, 1.01, 3.03].forEach(x => { cyl(B, .1, .1, 3.15, candy, x, 1.7, .74, 16); ball(B, .15, C.snow, x, 3.3, .74, 1.1, .7, 1.1); ball(B, .19, C.snow, x, .16, .78, 1.5, .5, 1.2); });
    // the name over all three
    [-1.9, 1.9].forEach(x => box(B, .12, .9, .12, C.wood, x, 3.6, .3, .02)); const S = sign(B, k, 4.24, .4); for(let a = 0; a < 17; a++) [-1, 1].forEach(q => ball(S, .042, bulbs[4], -2.24 + a * .28, q * .315, .08));
    mesh(gc.get('star'), mat(C.gold, { roughness:.4, emissive:'#C98A1E', emissiveIntensity:.35 }), S, 0, .6, 0).scale.setScalar(1.5);
    for(let i = 0; i < 11; i++) ball(B, .2 + r() * .12, C.snow, -2.9 + i * .57 + r() * .1, .04, 1.08 + r() * .08, 1.4, .5, .8);
    gift(B, -3.72, 1, .72, C.pine, C.gold, .3); cane(B, -3.5, 1.75, .8, .3); gift(B, 4, .15, .7, '#7FB2DC', C.red, -.3);
  }
  const holes = [['10', .32], ['5', .38], ['3', .44]];
  const PROPS = {
    stamp(B){ const g = grp(B, 3.3, 0, .9, -.4); g.rotation.z = -.05; box(g, 1.35, .22, .9, C.ink, 0, .13, 0, .08); box(g, 1.3, .3, .86, '#D19A72', 0, .38, 0, .08); box(g, 1.32, .1, .88, C.gold, 0, .56, 0, .04);
        lathe(g, [[0, .6], [.34, .6], [.3, .74], [.17, .95], [.15, 1.3], [.24, 1.55], [.35, 1.78], [.32, 2.02], [.16, 2.16], [0, 2.18]], mat('#C98B62', { roughness:.5 }), 0, 0, 0);
        const s = grp(B, -3.2, 0, .9, .32); box(s, 1.35, 1.75, .09, C.wood, 0, 1.12, 0, .06); [-.5, .5].forEach(x => box(s, .1, .5, .1, C.dark, x, .2, -.02, .02)); plane(s, 1.2, 1.58, paint(cv(360, 474, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); const st = (x, y, r, c, n = 5) => { q.fillStyle = c; q.beginPath(); for(let i = 0; i < n * 2; i++){ const a = i / n * Math.PI - Math.PI / 2, d = i % 2 ? r * .45 : r; q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } q.fill(); };
            q.fillStyle = C.red; q.font = `700 38px ${FONT}`; q.textAlign = 'center'; q.fillText('TATTOO', w / 2, 56); st(80, 150, 46, C.gold); st(280, 290, 40, '#7FC4E8', 6); q.fillStyle = C.pine; [[180, 128], [180, 158]].forEach(([x, y], i) => { q.beginPath(); q.moveTo(x, y - 46); q.lineTo(x + 38 + i * 10, y + 24); q.lineTo(x - 38 - i * 10, y + 24); q.fill(); }); q.fillStyle = C.brown; q.fillRect(172, 182, 16, 20);
            q.fillStyle = C.red; q.beginPath(); q.moveTo(280, 190); q.bezierCurveTo(220, 146, 246, 100, 280, 132); q.bezierCurveTo(314, 100, 340, 146, 280, 190); q.fill(); q.lineWidth = 18; q.lineCap = 'round'; q.strokeStyle = C.red; q.beginPath(); q.moveTo(66, 346); q.lineTo(66, 270); q.arc(90, 270, 24, Math.PI, 0); q.stroke(); q.setLineDash([12, 18]); q.lineCap = 'butt'; q.strokeStyle = '#fff'; q.stroke(); q.setLineDash([]);
            q.fillStyle = C.gold; q.beginPath(); q.arc(180, 290, 34, Math.PI, 0); q.lineTo(222, 326); q.lineTo(138, 326); q.fill(); q.beginPath(); q.arc(180, 332, 11, 0, TAU); q.fill(); st(90, 414, 30, C.pine); st(180, 414, 30, C.red); st(270, 414, 30, C.gold); })), 0, 1.12, .052, .04);
        CX.forEach((x, i) => { box(B, .36, .07, .26, [C.red, C.pine, C.gold][i], x + .7 - (i > 1 ? 1.4 : 0), 1.04, .56, .02); }); },
    sprinkle(B){ const gm = (p, s, x, y, z, ry, rx = 0) => { const g = grp(p, x, y, z, ry); g.rotation.x = rx; const sh = new THREE.Shape(); const P = [[0, 1.92], [.36, 1.8], [.46, 1.5], [.36, 1.24], [.82, 1.3], [1, 1.1], [.86, .86], [.46, .84], [.46, .56], [.66, .16], [.5, -.04], [.22, .04], [0, .38]];
            const all = P.concat(P.slice(1, -1).reverse().map(q => [-q[0], q[1]])); const cu = new THREE.CatmullRomCurve3(all.map(q => new THREE.Vector3(q[0], q[1], 0)), true, 'catmullrom', .5).getPoints(70); cu.forEach((q, i) => sh[i ? 'lineTo' : 'moveTo'](q.x, q.y));
            mesh(memo(gc, 'ginger', () => ext(sh, .2, .05, 2)), mat('#B9743A', { roughness:.9 }), g); const w = mat('#FFF6E8', { roughness:.6 }); [-.16, .16].forEach(a => ball(g, .055, w, a, 1.6, .1)); [[-.12, 1.4], [0, 1.36], [.12, 1.4]].forEach(a => ball(g, .038, w, a[0], a[1], .1)); [.9, .68].forEach(a => ball(g, .065, w, 0, a, .1));
            [[.78, 1.08, .3], [-.78, 1.08, -.3], [.42, .2, .9], [-.42, .2, -.9]].forEach(a => { const o = box(g, .22, .06, .04, w, a[0], a[1], .1, .02); o.rotation.z = a[2] + Math.PI / 2; }); [-1, 1].forEach(a => ball(g, .15, '#D8323F', a * .15, 1.16, .12, 1.15, .8, .5)); ball(g, .07, '#F07480', 0, 1.16, .16); g.scale.setScalar(s); return g; };
        gm(B, 1.12, 3.2, .06, .95, -.35); CX.forEach((x, i) => { cyl(B, .24, .22, .04, '#fff', x + .72 - (i > 1 ? 1.44 : 0), 1.03, .56, 24); gm(B, .19, x + .72 - (i > 1 ? 1.44 : 0), 1.1, .72, 0, -1.4); });
        const g = grp(B, -3.2, 0, .95, .2); lathe(g, [[0, 0], [.5, 0], [.66, .62], [.6, .66], [0, .66]], '#B79AE0', 0, 0, 0); [[.66, .74, .2], [.52, 1, .18], [.36, 1.24, .15], [.2, 1.44, .12]].forEach(([r, y, t]) => { const o = mesh(new THREE.TorusGeometry(r * .62, t, 12, 28), mat('#FFF3F6', { roughness:.55 }), g, 0, y, 0); o.rotation.set(Math.PI / 2 + .08, 0, 0); }); ball(g, .16, '#D8323F', 0, 1.7, 0);
        const r = rnd(5); for(let i = 0; i < 34; i++){ const a = r() * TAU, y = .74 + r() * .7, d = lerp(.62, .2, (y - .74) / .7); const o = box(g, .1, .035, .035, [C.red, C.gold, '#3FA067', '#5BA8DC', C.pink][i % 5], Math.sin(a) * d, y, Math.cos(a) * d, .01); o.rotation.set(r() * 3, a, r() * 3); }
        cane(B, -2.72, 1.75, .9, .3); cane(B, 1.75, 2.3, .8, .2); },
    tap(B){ const btn = (p, s, x, y, z) => { const g = grp(p, x, y, z); cyl(g, .62, .72, .34, '#5B3E9E', 0, .17, 0, 32); cyl(g, .56, .6, .16, C.gold, 0, .4, 0, 32); lathe(g, [[0, .78], [.2, .77], [.38, .7], [.45, .58], [.45, .46], [0, .46]], mat('#E5202F', { roughness:.25 }), 0, 0, 0); g.scale.setScalar(s); return g; };
        btn(B, 1.15, -3.1, 0, 1.05); CX.forEach((x, i) => btn(B, .3, x + .72 - (i > 1 ? 1.44 : 0), 1.01, .56));
        const g = grp(B, 3.3, 0, .8, -.38); box(g, 1.25, 1.05, 1, '#8B6CCB', 0, .52, 0, .07); box(g, 1.15, 1.2, .62, '#A48BDB', 0, 1.6, -.16, .07); box(g, 1.3, .34, .72, '#9ACB3C', 0, 2.24, -.1, .06); const cp = box(g, 1.3, .12, .62, '#D9CDF2', 0, 1.1, .36, .04); cp.rotation.x = .16; [-.35, 0, .35].forEach((x, i) => cyl(g, .1, .1, .1, [C.red, C.gold, '#3FA067'][i], x, 1.2, .42, 18));
        plane(g, .94, .8, new THREE.MeshBasicMaterial({ map:cv(300, 256, (q, w, h) => { q.fillStyle = '#17305E'; q.fillRect(0, 0, w, h); q.font = `700 50px ${FONT}`; q.textAlign = 'center'; q.fillStyle = '#FFE08A'; q.fillText('TAP!', w / 2, 62); [['#E5404C', .82], ['#5BC6EE', .64]].forEach(([c, v], i) => { q.fillStyle = '#0E2044'; q.fillRect(30, 92 + i * 68, 240, 44); q.fillStyle = c; q.fillRect(30, 92 + i * 68, 240 * v, 44); }); }) }), 0, 1.6, .165, .04); plane(g, 1.1, .24, paint(text('TAP! TAP! BOOM!', 512, 112, { bg:'#9ACB3C', s:56 })), 0, 2.24, .265); ball(g, .6, C.snow, 0, 2.42, -.1, 1.05, .2, .6); },
    snowball(B){ const g = grp(B, -3.4, 0, 1.45, .36); g.scale.setScalar(.9); const T = grp(g, 0, .72, 0); T.rotation.x = -.95; box(T, 1.7, 2.1, .14, '#5BA8DC', 0, 0, 0, .14); box(T, 1.54, 1.94, .03, '#EAF4FB', 0, 0, .075, .1);
        holes.forEach(([n, r], i) => { const y = .62 - i * .6, x = [0, -.3, .3][i]; const o = mesh(new THREE.TorusGeometry(r * .62, .05, 10, 30), mat([C.red, C.gold, '#3FA067'][i]), T, x, y, .1); const h = mesh(new THREE.CircleGeometry(r * .6, 28), mat('#233A5C'), T, x, y, .096, 0); plane(T, .34, .3, new THREE.MeshBasicMaterial({ map:text(n, 96, 84, { c:['#C01A2B', '#B47A10', '#2C7A4C'][i], s:74 }), transparent:true }), x + (x > 0 ? -1 : 1) * .52, y, .1); }); [-.7, .7].forEach(x => { const l = box(g, .1, 1.35, .1, C.wood, x, .62, -.62, .02); });
        const s = grp(B, 3.25, 0, .95, -.3); ball(s, .72, C.snow, 0, .62, 0); ball(s, .52, C.snow, 0, 1.55, 0); const tor = mesh(new THREE.TorusGeometry(.38, .11, 10, 28), mat(C.red), s, 0, 1.2, 0); tor.rotation.x = Math.PI / 2; const sc = box(s, .2, .55, .08, C.red, .2, .95, .56, .03); sc.rotation.set(-.25, 0, -.12); cyl(s, .52, .52, .06, C.ink, 0, 1.95, 0, 28); cyl(s, .34, .36, .5, C.ink, 0, 2.2, 0, 28); cyl(s, .365, .375, .12, C.red, 0, 2.03, 0, 28);
        [-.17, .17].forEach(x => ball(s, .055, C.ink, x, 1.66, .48)); const n = cyl(s, .005, .07, .34, '#F08A3C', 0, 1.52, .64, 12); n.rotation.x = Math.PI / 2; [.78, .5].forEach(y => ball(s, .06, C.ink, 0, y, .71)); [-1, 1].forEach(k => { const a = cyl(s, .025, .035, .8, C.dark, k * .85, 1.05, 0, 7); a.rotation.z = -k * 1.05; });
        CX.forEach((x, i) => { const X = x + .72 - (i > 1 ? 1.44 : 0); ball(B, .13, C.snow, X - .13, 1.13, .56); ball(B, .13, C.snow, X + .13, 1.13, .56); ball(B, .13, C.snow, X, 1.34, .56); }); [[-1.6, 2.5, .2], [-1.25, 2.75, .16], [1.7, 2.2, .22]].forEach(([x, z, r]) => ball(B, r, '#E6EDFB', x, r, z)); },
    roll(B){ for(let i = 0; i < 10; i++){ const t = i / 9, x = lerp(-3.05, 2.72, t), z = 2.62 - Math.pow(t * 2 - 1, 2) * .42; const g = grp(B, x, 0, z, (t * 2 - 1) * .16); box(g, .6, .14, .6, i % 2 ? C.red : '#7A4632', 0, .07, 0, .06);
          const f = plane(g, .5, .5, new THREE.MeshBasicMaterial({ map:text(String(i + 1), 96, 96, { c:'#FFF3DF', s:70 }), transparent:true }), 0, .152, 0); f.rotation.x = -Math.PI / 2; if(i === 9){ cyl(g, .025, .025, 1.7, C.dark, .26, .9, -.26, 8); const fl = cv(128, 96, q => { for(let a = 0; a < 4; a++) for(let b = 0; b < 3; b++){ q.fillStyle = (a + b) % 2 ? '#fff' : '#1D1D22'; q.fillRect(a * 32, b * 32, 32, 32); } }); mesh(new THREE.PlaneGeometry(.72, .52), paint(fl, { side:THREE.DoubleSide }), g, -.1, 1.48, -.26); } }
        const d = grp(B, -3.3, .5, .85, .5); box(d, .98, .98, .98, '#E8F1F1', 0, 0, 0, .14); const dots = (n, c, f) => { const o = { 1:[[0, 0]], 4:[[-1, -1], [1, 1], [-1, 1], [1, -1]], 6:[[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }[n]; o.forEach(([u, v]) => { const p = ball(d, n === 1 ? .13 : .1, c, 0, 0, 0); f(p, u * .25, v * .27); }); };
        dots(4, '#2F6FB8', (p, u, v) => { p.position.set(u, v, .49); p.scale.z = .02; }); dots(6, '#E5502A', (p, u, v) => { p.position.set(u, .49, v); p.scale.y = .02; }); dots(1, '#4FA83A', (p, u, v) => { p.position.set(.49, v, u); p.scale.x = .02; }); gift(B, 3.25, .05, .8, '#7FB2DC', '#48637E', -.3); },
    hachi(B){ const cup = (p, s, x, y, z) => { const g = grp(p, x, y, z); lathe(g, [[0, 0], [.3, 0], [.32, .07], [.5, .16], [.66, .42], [.7, .72], [.64, .72], [.58, .46], [0, .44]], mat('#3C5A48', { roughness:.4 }), 0, 0, 0); const o = mesh(memo(gc, 'tea', () => new THREE.CircleGeometry(.62, 32)), mat('#9CBF55', { roughness:.6 }), g, 0, .6, 0); o.rotation.x = -Math.PI / 2; g.scale.setScalar(s); return g; };
        cup(B, 1.05, -3.15, 0, 1); const st = mat('#ffffff', { transparent:true, opacity:.55 }); [-.25, .05, .32].forEach((x, i) => { const c = new THREE.CatmullRomCurve3([0, 1, 2, 3].map(j => new THREE.Vector3(-3.15 + x + (j % 2 ? .09 : -.09), .95 + j * .26 + i * .05, 1))); mesh(new THREE.TubeGeometry(c, 16, .035, 6), st, B, 0, 0, 0, 0); });
        const w = grp(B, 3.25, 0, 1, -.2); w.rotation.z = -.1; cyl(w, .2, .22, .78, '#C9A86A', 0, 1.56, 0, 20); cyl(w, .235, .235, .1, C.green, 0, 1.18, 0, 20); for(let i = 0; i < 26; i++){ const a = i / 26 * TAU, k = i % 2 ? .3 : .38; const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.sin(a) * .2, 1.15, Math.cos(a) * .2), new THREE.Vector3(Math.sin(a) * (k + .16), .55, Math.cos(a) * (k + .16)), new THREE.Vector3(Math.sin(a) * k, .05, Math.cos(a) * k)); mesh(new THREE.TubeGeometry(c, 8, .025, 5), mat('#E0C68C'), w); }
        CX.forEach((x, i) => cup(B, .27, x + .72 - (i > 1 ? 1.44 : 0), 1.01, .56)); },
    merch(B){ const g = grp(B, 3.35, 0, .85, -.34); box(g, 1.5, 2.2, .1, C.wood, 0, 1.2, -.06, .05); [-.6, .6].forEach(x => box(g, .1, .3, .5, C.dark, x, .13, -.06, .02)); [['bnk48', -.36], ['cgm48', .36]].forEach(([k, x]) => { const f = plane(g, .64, .8, paint(cv(8, 8, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 8, 8); })), x, 1.74, .0, .02); pic(`posters/santy-calendar-${k}-s.jpg`).then(i => { if(!i) return; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; f.material.map = t; f.material.needsUpdate = true; kick(); }); });
        const tee = (x, c) => { const s = new THREE.Shape(); [[-.12, .42], [-.36, .32], [-.3, .1], [-.2, .15], [-.2, -.4], [.2, -.4], [.2, .15], [.3, .1], [.36, .32], [.12, .42], [0, .34]].forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](q[0], q[1])); mesh(memo(gc, 'tee', () => ext(s, .06, .015, 2)), mat(c), g, x, .8, .04); }; tee(-.36, C.red); tee(.36, '#2F5A45');
        const b = grp(B, -3.15, 0, .95, .3); gift(b, 0, 0, 1.05, C.deep, C.teal, .1); gift(b, .1, .02, .68, '#7FB2DC', '#48637E', -.4, .97); const bag = (x, z, c) => { const q = grp(b, x, 0, z); box(q, .5, .62, .26, c, 0, .31, 0, .02); [-.1, .1].forEach(d => { const h = mesh(memo(gc, 'hdl', () => new THREE.TorusGeometry(.13, .016, 6, 18, Math.PI)), mat(C.dark), q, 0, .61, d); }); }; bag(.1, 1.0, C.red); bag(-.75, .75, '#2F5A45');
        CX.forEach((x, i) => box(B, .34, .26, .22, [C.red, C.gold, '#2F5A45'][i], x + .72 - (i > 1 ? 1.44 : 0), 1.14, .56, .03)); } };
  const SPOT = { snap:[3.55, 1.3], stamp:[2.05, 2.25], sprinkle:[2.75, 2.35], tap:[2.05, 2.3], snowball:[2.05, 2.35], roll:[3.35, 1.3], hachi:[2.05, 2.3], merch:[2.75, 2.4] };

  /* ---- the members: a photo card each on the counter, dressed for the day's theme ---- */
  const top = kind => { const g = new THREE.Group(); if(kind === 'santa'){ lathe(g, [[0, .5], [.05, .47], [.2, .18], [.26, 0], [0, 0]], C.red, 0, 0, 0).rotation.z = -.12; const t = mesh(memo(gc, 'fur', () => new THREE.TorusGeometry(.25, .075, 10, 26)), mat(C.snow), g, 0, .02, 0); t.rotation.x = Math.PI / 2; ball(g, .085, C.snow, .07, .52, 0); }
    if(kind === 'antler'){ [-1, 1].forEach(s => { const c = new THREE.CatmullRomCurve3([[.05, 0], [.12, .2], [.26, .36], [.3, .56]].map(p => new THREE.Vector3(s * p[0], p[1], 0))); mesh(new THREE.TubeGeometry(c, 14, .032, 7), mat('#7A4A2E'), g); [[.13, .22, .7], [.25, .34, -.5]].forEach(([x, y, r]) => { const o = cyl(g, .02, .03, .2, '#7A4A2E', s * (x + (r < 0 ? .09 : -.06)), y + .08, 0, 7); o.rotation.z = s * (r < 0 ? -.9 : .7); }); }); ball(g, .085, '#E23B46', 0, .02, .05); }
    if(kind === 'crown'){ const s = new THREE.Shape(); [[-.28, 0], [-.32, .34], [-.15, .17], [0, .42], [.15, .17], [.32, .34], [.28, 0]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); mesh(memo(gc, 'crown', () => ext(s, .12, .025, 2)), mat('#F0BE3A', { roughness:.3, metalness:.25, emissive:'#C98A1E', emissiveIntensity:.5 }), g); [[-.32, .36], [0, .44], [.32, .36]].forEach(p => ball(g, .045, C.red, p[0], p[1], 0)); }
    return g; };
  const tops = { santa:top('santa'), antler:top('antler'), crown:top('crown') };
  function Card(B, i, k){
    const snap = k === 'snap', X = (snap ? MX : CX)[i], y0 = snap ? 1.46 : 1.02, z0 = snap ? .56 : -.02, py = snap ? 1.06 : .5, pz = snap ? .8 : .71;
    const g = grp(B, X, y0, z0), turn = grp(g, 0, .74, 0), rim = new THREE.MeshStandardMaterial({ color:C.red, roughness:.6 }), foot = cyl(g, .2, .24, .05, rim, 0, 0, 0, 24); cyl(g, .03, .03, .12, '#fff', 0, .05, 0, 8);
    mesh(memo(gc, 'cardR', () => ext(rr(1.42, 1.42, .16), .07, .02)), rim, turn, 0, 0, 0); mesh(memo(gc, 'cardW', () => ext(rr(1.34, 1.34, .13), .07, .02)), mat('#fff'), turn, 0, 0, .012);
    const ph = plane(turn, 1.24, 1.24, new THREE.MeshBasicMaterial({ color:'#EFE3E0', toneMapped:false, fog:false }), 0, 0, .05, .1); ph.receiveShadow = false;
    const hat = snap ? grp(B, X - .7, 3.36, .86) : grp(turn, -.5, .62, .02); hat.rotation.z = .42; hat.scale.setScalar(.95); let hk = null;   // a machine wears it on its roof
    const pm = new THREE.MeshBasicMaterial({ toneMapped:false }), plate = box(B, 1.4, .42, .05, C.white, X, py, pz, .08), lab = plane(B, 1.34, .36, pm, X, py, pz + .03, .06); lab.receiveShadow = false;
    const card = { g, turn, ph, rim, id:null, lift:0, dim:0, hits:[ph, plate, lab], x:X, y0, z0,
      strip(t){ if(!snap || !t) return; const m = strips[i], q = t.image; if(m.map) m.map.dispose(); m.map = cv(180, 456, (a, w, h) => { a.fillStyle = '#F29A2E'; a.fillRect(0, 0, w, h); for(let n = 0; n < 3; n++){ a.fillStyle = C.red; a.fillRect(12, 12 + n * 146, 156, 140); a.drawImage(q, 24, 20 + n * 146, 132, 124); } }); m.needsUpdate = true; },
      dress(day){ const D = DAY[day] || DAY['2026-12-25']; rim.color.set(D.rim); if(hk !== D.top){ hk = D.top; hat.clear(); hat.add(tops[hk].clone()); } },
      name(s){ if(pm.map) pm.map.dispose(); pm.map = cv(536, 144, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = C.brown; q.textAlign = 'center'; q.textBaseline = 'middle'; let f = 96; do q.font = `700 ${f}px ${FONT}`; while(q.measureText(s).width > w - 36 && (f -= 4) > 40); q.fillText(s, w / 2, h / 2 + 5); }); pm.needsUpdate = true; } };
    ph.userData.card = plate.userData.card = lab.userData.card = card; return card;
  }
  const shots = new Map(), face = id => memo(shots, id, () => pic(opts.photo(id)).then(i => { if(!i) return null; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }));

  const built = new Map(), booth = k => memo(built, k, () => { const B = new THREE.Group(), cards = [0, 1, 2]; k === 'snap' ? machines(k, B) : house(k, B); PROPS[k] && PROPS[k](B); const s = SPOT[k]; if(s) cut(B, CHAR[k], k === 'roll' ? .95 : 1.15, s[0], s[1], s[0] < 0 ? .22 : -.22);
    if(k === 'merch') cut(B, 'rabbit', 1.1, 1.75, 2.55, -.2); const b = { B, cards:cards.map(i => Card(B, i, k)), k }; B.visible = false; scene.add(B); return b; });

  /* ---- movement: springs for the camera, small timed steps for the rest, and a loop that stops ---- */
  const HOME = { yaw:-.3, pitch:.17 }, cam = { yaw:HOME.yaw - .5, pitch:.3, zoom:1.12, tx:0, ty:2.42 }, aim = { ...HOME, zoom:1, tx:0, ty:2.42 };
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
      c.g.position.y = c.y0 + c.lift * .16; c.g.position.z = c.z0 + c.lift * .3; c.g.scale.setScalar(1 + c.lift * .07); if(c.ph.material.map) c.ph.material.color.setScalar(1 - c.dim * .5); }
    if(fall > 0){ fall -= dt; busy = true; for(let i = 0; i < snowN; i++){ let y = snowP[i * 3 + 1] - dt * (.0011 + (i % 7) * .00012); if(y < 0) y += 8; snowP[i * 3 + 1] = y; snowP[i * 3] += Math.sin(now / 900 + i) * .0016; } snowG.attributes.position.needsUpdate = true; snowM.opacity = Math.min(1, fall / 1500, (7000 - fall) / 400) * .95; } else snowM.opacity = 0;
    place(); renderer.render(scene, camera); need = false; if(busy && vis) raf = requestAnimationFrame(frame);
  }
  function kick(){ need = true; if(!raf && vis && !gone){ last = performance.now(); raf = requestAnimationFrame(frame); } }
  function size(){ const w = canvas.clientWidth, h = canvas.clientHeight; if(!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); kick(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); const io = new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; if(vis && need || vis && steps.size) kick(); }); io.observe(canvas);

  /* ---- a finger turns the booth sideways; up and down still scrolls the page ---- */
  const ray = new THREE.Raycaster(), hit = e => { if(!cur) return null; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); const h = ray.intersectObjects(cur.cards.flatMap(c => c.hits), false)[0]; return h ? h.object.userData.card : null; };
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', e => { if(!e.isPrimary) return; drag = { x:e.clientX, y:e.clientY, yaw:aim.yaw, pitch:aim.pitch, v:0, px:e.clientX, t:e.timeStamp, moved:false }; });
  canvas.addEventListener('pointermove', e => { if(!drag){ if(e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if(!drag.moved && Math.hypot(dx, dy) < 6) return; if(!drag.moved){ drag.moved = true; try { canvas.setPointerCapture(e.pointerId); } catch(_){} }
    const n = drag.yaw - dx * .0062; aim.yaw = clamp(n, -1, 1) + (n - clamp(n, -1, 1)) * .15; if(e.pointerType === 'mouse') aim.pitch = clamp(drag.pitch + dy * .004, .04, .75); drag.v = (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.t); drag.px = e.clientX; drag.t = e.timeStamp; kick(); });
  const up = e => { if(!drag) return; const d = drag; drag = null; if(e.type === 'pointerup' && !d.moved){ const c = hit(e); opts.onPick && opts.onPick(c && c.id ? c.id : null); } else aim.yaw = clamp(aim.yaw - d.v * (e.timeStamp - d.t < 60 ? .5 : 0), -1, 1); kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function seat(b, ids, quick){
    b.cards.forEach((c, i) => { const id = ids[i] || null; c.dress(day); if(c.id === id && !quick) return; c.id = id; c.g.visible = !!id; if(!id) return; const set = t => { if(c.id !== id) return; c.ph.material.map = t; c.ph.material.color.set(t ? '#fff' : '#EFE3E0'); c.ph.material.needsUpdate = true; c.name(opts.name(id)); c.strip(t); kick(); };
      if(quick){ c.turn.rotation.y = 0; c.ph.material.map = null; c.ph.material.color.set('#EFE3E0'); c.ph.material.needsUpdate = true; c.name(opts.name(id)); face(id).then(set); }
      else { const p = face(id); run(170, u => { c.turn.rotation.y = u * Math.PI / 2; }, t => t * t, i * 80).then(() => p).then(t => { set(t); run(420, u => { c.turn.rotation.y = (u - 1) * Math.PI / 2; }, eBack); }); } });
  }
  mood();
  return {
    // show booth k with these members; way: 1 from the right, -1 from the left, 0 where it stands
    show(k, ids, d, way = 0){ const b = booth(k); day = d; sel = null; aim.zoom = 1; aim.tx = 0; aim.ty = 2.42;
      if(b === cur){ seat(b, ids); return; }
      const old = cur; cur = b; b.B.visible = true; seat(b, ids, true); fall = still ? 0 : 7000; aim.yaw = HOME.yaw; aim.pitch = HOME.pitch;
      for(const o of built.values()) if(o !== b && o !== old) o.B.visible = false;
      const dir = way || 1, tok = b.tok = (b.tok || 0) + 1; if(old) old.tok = (old.tok || 0) + 1;
      if(old && !still){ const ot = old.tok; run(620, u => { if(old.tok === ot) old.B.position.x = -dir * 15 * u; if(b.tok === tok) b.B.position.x = dir * 15 * (1 - u); far.rotation.y = far.userData.a + dir * .12 * u; }, eIO).then(() => { if(old.tok === ot){ old.B.visible = false; old.B.position.x = 0; } }); far.userData.a = far.rotation.y; }
      else { if(old) old.B.visible = false; b.B.position.x = 0; }
      b.cards.forEach((c, i) => { c.lift = c.dim = 0; run(480, u => { c.turn.position.y = .74 - (1 - u) * 1.5; }, eBack, (old ? 420 : 250) + i * 90); }); kick(); },
    pick(id){ sel = id; const c = id && cur && cur.cards.find(x => x.id === id); aim.zoom = c ? .74 : 1; aim.tx = c ? c.x * .55 : 0; aim.ty = c ? 2 : 2.42; if(c) aim.yaw = clamp(aim.yaw, -.35, .35); kick(); },
    home(){ Object.assign(aim, HOME); kick(); },
    turn(d){ aim.yaw = clamp(aim.yaw + d, -1, 1); kick(); },
    night(on){ night = on; mood(); kick(); },
    // the view as it stands, drawn again at the size of a picture
    shot(w, h){ const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); place(w, h); renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); place(); renderer.render(scene, camera); return c; },
    info:() => ({ ...renderer.info.render }),
    dispose(){ gone = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); renderer.dispose(); }
  };
}
