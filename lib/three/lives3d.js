/* The lives page in 3D (/stats/lives): the ten members with the most lives standing on pillars as tall as their count
   (mountPodium).
   Drag sideways to turn; a finger going up or down still scrolls the page. Nothing is drawn while nothing moves, and nothing
   at all while it is off the screen. Loaded only when the page comes near it (lvSync in index.html). */
import * as THREE from './three.module.min.js';
import { loadModel } from './model.js?v=1';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - t, 3), eBack = t => 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2);
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
/* a slab with round corners seen from above, standing on y = 0, one unit tall (scaled to its height) */
const slab = (w, d, r) => { const g = new THREE.ExtrudeGeometry(rr(w, d, r), { depth:1, bevelEnabled:false, curveSegments:6 }); g.rotateX(-Math.PI / 2); return g; };

/* the stage: the canvas, the light, turning by a finger and drawing only when something has changed */
function stage(host, o){
  const canvas = document.createElement('canvas'); canvas.className = 'lv3-c'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', o.label || ''); host.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'low-power' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(o.fov || 26, 1, .5, 200), spin = new THREE.Group(); scene.add(spin);
  const hemi = new THREE.HemisphereLight('#ffffff', '#cbb8cf', 2.1), sun = new THREE.DirectionalLight('#fff4ea', 2.2);
  sun.position.set(...(o.sun || [5, 11, 8])); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  const R = o.reach || 7; Object.assign(sun.shadow.camera, { left:-R, right:R, top:R, bottom:-R, near:1, far:40 }); scene.add(hemi, sun);

  let yaw = STILL ? (o.yaw || 0) : (o.yaw || 0) + (o.from || 0), aim = o.yaw || 0, vel = 0, raf = 0, dirty = true, seen = true, alive = true, last = 0, W = 0;
  const jobs = new Set();   // what is moving: f(now) → true while it still is
  const kick = () => { dirty = true; if(!raf && alive && seen) raf = requestAnimationFrame(frame); };
  function frame(now){ raf = 0; if(!alive || !seen) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let more = false;
    for(const j of [...jobs]) if(j(now)) more = true; else jobs.delete(j);
    if(!down){ if(Math.abs(vel) > .02){ aim = clamp(aim + vel * dt, -o.turn, o.turn); vel *= Math.exp(-4 * dt); more = true; } }
    if(Math.abs(aim - yaw) > .0008){ yaw += (aim - yaw) * (1 - Math.exp(-(down ? 26 : 5) * dt)); more = true; } else yaw = aim;
    spin.rotation.y = yaw; if(o.onYaw) o.onYaw(yaw);
    renderer.render(scene, camera); dirty = false; if(more) kick(); else last = 0; }
  const size = () => { const w = host.clientWidth; if(!w) return; const h = Math.round(o.height(w)); if(w !== W){ W = w; canvas.style.height = h + 'px'; renderer.setSize(w, h, false); camera.aspect = w / h; }
    o.frame(camera, w, h); camera.updateProjectionMatrix(); kick(); };
  const ro = new ResizeObserver(size); ro.observe(host);
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if(seen){ last = 0; kick(); } }, { rootMargin:'80px 0px' }); io.observe(host);

  /* a finger: sideways turns it (touch-action leaves up and down to the page), a short press picks */
  let down = null; const ray = new THREE.Raycaster();
  const at = e => { const b = canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); };
  const cast = e => { ray.setFromCamera(at(e), camera); return o.pick ? o.pick(ray) : null; };
  canvas.addEventListener('pointerdown', e => { if(e.button) return; down = { x:e.clientX, y:e.clientY, px:e.clientX, t:performance.now(), moved:false }; vel = 0; aim = yaw; });
  const move = e => { if(!down){ if(e.pointerType === 'mouse' && e.target === canvas) canvas.style.cursor = cast(e) ? 'pointer' : 'grab'; return; }
    if(Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 && !down.moved){ down.moved = true; try{ canvas.setPointerCapture(e.pointerId); }catch(x){} }
    if(!down.moved) return; const d = (e.clientX - down.px) / Math.max(200, W) * 3.1, dt = Math.max(8, performance.now() - down.t); down.px = e.clientX; down.t = performance.now();
    aim = clamp(aim + d, -o.turn, o.turn); vel = lerp(vel, clamp(d / dt * 1000, -5, 5), .5); kick(); };
  const up = e => { if(!down) return; const d = down; down = null; if(!d.moved && e.type === 'pointerup' && e.target === canvas){ const h = cast(e); if(h && o.tap) o.tap(h); } else if(performance.now() - d.t > 90) vel = 0; if(STILL) vel = 0; kick(); };
  canvas.addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('webglcontextrestored', () => kick());
  return { scene, spin, camera, renderer, hemi, sun, kick, size, canvas, job:f => { jobs.add(f); kick(); }, ro,
    dispose(){ alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      scene.traverse(x => { if(x.geometry) x.geometry.dispose(); [].concat(x.material || []).forEach(m => { if(m.map) m.map.dispose(); m.dispose(); }); }); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
}
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const path = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

/* ---------------------------------------------------------------- the podium */
/* Three, four and three: the first in the middle of the back step. Each step stands higher than the one before it, so
   nobody hides behind anybody; a pillar's own height, from its step up, is her count against the first's. */
const SPOTS = [[0, 2], [-1.72, 2], [1.72, 2], [-.88, 1], [.88, 1], [-2.64, 1], [2.64, 1], [0, 0], [-1.76, 0], [1.76, 0]];
const STEP_Y = [.16, 1.92, 3.68], STEP_Z = [1.85, 0, -1.8], TALL = 2.5;
// its steps, pillar and frame, modelled in Blender (scripts/blender/podium.py); should the file not come, plain shapes stand in
let KIT = null; const kit = () => KIT || (KIT = loadModel('./podium-1.bin').catch(e => { console.warn(e); KIT = null; return null; }));
export function mountPodium(host, o){
  const F = o.font || 'system-ui, sans-serif'; let night = o.night, list = [];
  const st = stage(host, { label:o.label, fov:24, turn:1.05, from:-.8, reach:7.5, height:w => clamp(w * 1.2, 330, 580), pick:ray => { const h = ray.intersectObjects([...who.values()].filter(p => !p.out).map(p => p.g), true).find(x => x.object.userData.id); return h && h.object.userData.id; }, tap:id => o.open && o.open(id),
    onYaw:y => who.forEach(p => { p.card.rotation.y = -y * .92; }),
    frame:(cam, w, h) => { const half = 3.75, t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(half / (t * w / h), 4.75 / t) + 2.2; cam.position.set(0, 3.7 + d * .2, d * .98); cam.lookAt(0, 3.5, 0); } });
  const who = new Map(), { spin } = st;
  const stepM = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ roughness:.8 })), lineM = new THREE.MeshBasicMaterial({ color:'#FF6C9F' });
  let K = null, begun = false, dead = false, first0 = o.rows; const tint = c => { if(K) c.vertexColors = true; return c; };
  function begin(m){ if(begun || dead) return; begun = true; K = m; if(!m) steps0(); else { stepM.forEach(tint); [0, 1, 2].forEach(i => m['step' + i].forEach(({ g, skin }) => { const e = new THREE.Mesh(g, skin === 'glow' ? lineM : stepM[i]); if(skin !== 'glow'){ e.castShadow = i > 0; e.receiveShadow = true; } spin.add(e); })); }
    light(night); set(first0, true); }
  const steps0 = () => [[6.1, 2.1], [8, 1.9], [6.2, 1.9]].forEach(([w, d], i) => { const y0 = i ? STEP_Y[i - 1] : 0, m = new THREE.Mesh(slab(w, d, .5), stepM[i]); m.position.set(0, 0, STEP_Z[i]); m.scale.y = STEP_Y[i]; m.castShadow = i > 0; m.receiveShadow = true; spin.add(m);
    const l = new THREE.Mesh(slab(w - .9, .05, .02), lineM); l.scale.y = .035; l.position.set(0, STEP_Y[i] - .05, STEP_Z[i] + d / 2 - .008); if(STEP_Y[i] - y0 > .1) spin.add(l); });
  const shade = new THREE.ShadowMaterial({ opacity:.16 }), ground = new THREE.Mesh(new THREE.CircleGeometry(11, 40), shade); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; spin.add(ground);
  const pillarG = slab(1.42, 1.3, .2), capG = slab(1.5, 1.38, .22), backG = new THREE.ExtrudeGeometry(rr(1.28, 1.28, .28), { depth:.09, bevelEnabled:false, curveSegments:8 }), faceG = new THREE.PlaneGeometry(1.28, 1.28), nameG = new THREE.PlaneGeometry(1.36, .68), badgeG = new THREE.PlaneGeometry(.5, .5);
  const pics = new Map(), pic = src => { if(!pics.has(src)) pics.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return pics.get(src); };

  function person(d){
    const g = new THREE.Group(), body = tint(new THREE.MeshStandardMaterial({ color:d.c, roughness:.5 })), top = tint(new THREE.MeshStandardMaterial({ color:new THREE.Color(d.c).lerp(new THREE.Color('#fff'), .35), roughness:.4 }));
    const pillar = new THREE.Mesh(K ? K.shaft[0].g : pillarG, body), cap = new THREE.Mesh(K ? K.cap[0].g : capG, top), foot = K && new THREE.Mesh(K.foot[0].g, body); if(!K) cap.scale.y = .09; else { foot.castShadow = foot.receiveShadow = true; g.add(foot); }
    pillar.castShadow = pillar.receiveShadow = cap.castShadow = cap.receiveShadow = true;
    const card = new THREE.Group(), back = new THREE.Mesh(K ? K.frame[0].g : backG, top); if(!K) back.position.z = -.1; back.castShadow = true;
    const faceM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), face = new THREE.Mesh(faceG, faceM); face.position.z = .002; face.visible = false; card.add(back, face);
    const nameM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), name = new THREE.Mesh(nameG, nameM); name.position.z = .656;
    const badgeM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), badge = new THREE.Mesh(badgeG, badgeM); badge.position.set(-.56, .53, K ? .06 : .03); badge.renderOrder = 2; card.add(badge);
    g.add(pillar, cap, card, name); g.traverse(x => { x.userData.id = d.id; }); spin.add(g);
    pic(d.p || '').then(im => { if(!who.has(d.id)) return; faceM.map = canvasTex(384, 384, (c, w) => { path(c, 0, 0, w, w, 84); c.fillStyle = d.c; c.fill(); path(c, 11, 11, w - 22, w - 22, 74); c.clip();
      if(im) c.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, 11, 11, w - 22, w - 22); else { c.fillStyle = '#fff'; c.font = `600 150px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.name[0], w / 2, w / 2); } });
      faceM.needsUpdate = true; face.visible = true; st.kick(); });
    return { g, pillar, cap, foot, card, name, nameM, badgeM, x:0, z:0, y:0, h:.02, s:.001 };
  }
  const put = p => { p.g.position.set(p.x, p.y, p.z); p.g.scale.setScalar(p.s); p.pillar.scale.y = Math.max(.01, p.h); p.cap.position.y = p.h - .01; if(p.foot) p.foot.scale.y = Math.min(1, p.h * 2); p.card.position.set(0, p.h + (K ? .79 : .75), 0); p.name.position.y = p.h - .37; };
  const label = (p, d) => { if(p.nameM.map) p.nameM.map.dispose(); p.nameM.map = canvasTex(320, 160, (c, w) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      let f = 58; do{ c.font = `600 ${f}px ${F}`; f -= 2; }while(c.measureText(d.name).width > w - 22 && f > 26); c.fillText(d.name, w / 2, 62); c.font = `600 70px ${F}`; c.fillText(d.n.toLocaleString(), w / 2, 130); }); p.nameM.needsUpdate = true;
    if(p.badgeM.map) p.badgeM.map.dispose(); p.badgeM.map = canvasTex(128, 128, (c, w) => { c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fillStyle = d.r === 1 ? '#F2BE4A' : '#fff'; c.fill(); c.fillStyle = d.r === 1 ? '#4A3206' : '#1C1329'; c.font = `700 ${d.r > 9 ? 62 : 74}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.r, 64, 68); }); p.badgeM.needsUpdate = true; };
  function set(rows, first){ if(!begun){ first0 = rows; return; }
    list = rows.slice(0, SPOTS.length); const max = Math.max(1, ...list.map(d => d.n)), t0 = performance.now();
    who.forEach((p, id) => { if(!list.some(d => d.id === id)) go(p, { s:.001, h:.02 }, t0, 0, 380, () => { spin.remove(p.g); who.delete(id); }, eOut), p.out = true; });
    list.forEach((d, i) => { const [x, k] = SPOTS[i], to = { x, y:STEP_Y[k], z:STEP_Z[k], h:Math.max(.8, TALL * d.n / max), s:1 }; let p = who.get(d.id); const fresh = !p;
      if(fresh){ p = person(d); who.set(d.id, p); Object.assign(p, { x, y:to.y, z:to.z }); } p.out = false; label(p, d);
      go(p, to, t0, first ? (list.length - 1 - i) * 90 : fresh ? 260 : i * 25, fresh ? 820 : 760, null, eBack); });
    st.kick();
  }
  function go(p, to, t0, wait, ms, done, ease){ const from = { x:p.x, y:p.y, z:p.z, h:p.h, s:p.s }, me = p.job = {}, end = { ...from, ...to };
    if(STILL){ Object.assign(p, end); put(p); if(done) done(); st.kick(); return; } put(p);
    st.job(now => { if(p.job !== me) return false; const t = clamp((now - t0 - wait) / ms, 0, 1), e = ease(t), m = eOut(t); p.x = lerp(from.x, end.x, m); p.z = lerp(from.z, end.z, m); p.y = lerp(from.y, end.y, m); p.h = Math.max(.02, lerp(from.h, end.h, e)); p.s = Math.max(.001, lerp(from.s, end.s, Math.min(1, m * 1.6)));
      put(p); if(t < 1) return true; if(done) done(); return false; }); }
  function light(n){ night = n; const c = n ? K ? ['#372B50', '#312547', '#2B203F'] : ['#2C2140', '#261C38', '#201730'] : ['#FDEEF4', '#FAE3EC', '#F6D6E3']; stepM.forEach((m, i) => m.color.set(c[i])); shade.opacity = n ? .45 : .15;
    st.hemi.intensity = n ? 1.35 : 2.1; st.hemi.groundColor.set(n ? '#2a1f3a' : '#d9c3d2'); st.sun.intensity = n ? 1.7 : 2.0; st.kick(); }
  light(night); st.size(); kit().then(begin); setTimeout(() => begin(null), 3500);
  return { set:r => set(r), night:light, back:st.size, dispose(){ dead = true; st.dispose(); } };
}
