/* The lives page in 3D (/stats/lives): the ten members with the most lives standing on pillars as tall as their count
   (mountPodium), and the week's hours as a town, a building an hour, taller the more lives start in it (mountCity).
   Drag sideways to turn; a finger going up or down still scrolls the page. Nothing is drawn while nothing moves, and nothing
   at all while it is off the screen. Loaded only when the page comes near it (lvSync in index.html). */
import * as THREE from './three.module.min.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - t, 3), eBack = t => 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2);
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
/* a slab with round corners seen from above, standing on y = 0, one unit tall (scaled to its height) */
const slab = (w, d, r) => { const g = new THREE.ExtrudeGeometry(rr(w, d, r), { depth:1, bevelEnabled:false, curveSegments:6 }); g.rotateX(-Math.PI / 2); return g; };

/* what both scenes share: the canvas, the light, turning by a finger and drawing only when something has changed */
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
export function mountPodium(host, o){
  const F = o.font || 'system-ui, sans-serif'; let night = o.night, list = [];
  const st = stage(host, { label:o.label, fov:24, turn:1.05, from:-.8, reach:7.5, height:w => clamp(w * 1.2, 330, 580), pick:ray => { const h = ray.intersectObjects([...who.values()].filter(p => !p.out).map(p => p.g), true).find(x => x.object.userData.id); return h && h.object.userData.id; }, tap:id => o.open && o.open(id),
    onYaw:y => who.forEach(p => { p.card.rotation.y = -y * .92; }),
    frame:(cam, w, h) => { const half = 3.75, t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(half / (t * w / h), 4.75 / t) + 2.2; cam.position.set(0, 3.7 + d * .2, d * .98); cam.lookAt(0, 3.5, 0); } });
  const who = new Map(), { spin } = st;
  const stepM = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ roughness:.8 })), lineM = new THREE.MeshBasicMaterial({ color:'#FF6C9F' });
  [[6.1, 2.1], [8, 1.9], [6.2, 1.9]].forEach(([w, d], i) => { const y0 = i ? STEP_Y[i - 1] : 0, m = new THREE.Mesh(slab(w, d, .5), stepM[i]); m.position.set(0, 0, STEP_Z[i]); m.scale.y = STEP_Y[i]; m.castShadow = i > 0; m.receiveShadow = true; spin.add(m);
    const l = new THREE.Mesh(slab(w - .9, .05, .02), lineM); l.scale.y = .035; l.position.set(0, STEP_Y[i] - .05, STEP_Z[i] + d / 2 - .008); if(STEP_Y[i] - y0 > .1) spin.add(l); });
  const shade = new THREE.ShadowMaterial({ opacity:.16 }), ground = new THREE.Mesh(new THREE.CircleGeometry(11, 40), shade); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; spin.add(ground);
  const pillarG = slab(1.42, 1.3, .2), capG = slab(1.5, 1.38, .22), backG = new THREE.ExtrudeGeometry(rr(1.28, 1.28, .28), { depth:.09, bevelEnabled:false, curveSegments:8 }), faceG = new THREE.PlaneGeometry(1.28, 1.28), nameG = new THREE.PlaneGeometry(1.36, .68), badgeG = new THREE.PlaneGeometry(.5, .5);
  const pics = new Map(), pic = src => { if(!pics.has(src)) pics.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return pics.get(src); };

  function person(d){
    const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color:d.c, roughness:.5 }), top = new THREE.MeshStandardMaterial({ color:new THREE.Color(d.c).lerp(new THREE.Color('#fff'), .35), roughness:.4 });
    const pillar = new THREE.Mesh(pillarG, body), cap = new THREE.Mesh(capG, top); cap.scale.y = .09;
    pillar.castShadow = pillar.receiveShadow = cap.castShadow = cap.receiveShadow = true;
    const card = new THREE.Group(), back = new THREE.Mesh(backG, top); back.position.z = -.1; back.castShadow = true;
    const faceM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), face = new THREE.Mesh(faceG, faceM); face.position.z = .002; face.visible = false; card.add(back, face);
    const nameM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), name = new THREE.Mesh(nameG, nameM); name.position.z = .656;
    const badgeM = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false }), badge = new THREE.Mesh(badgeG, badgeM); badge.position.set(-.56, .53, .03); badge.renderOrder = 2; card.add(badge);
    g.add(pillar, cap, card, name); g.traverse(x => { x.userData.id = d.id; }); spin.add(g);
    pic(d.p || '').then(im => { if(!who.has(d.id)) return; faceM.map = canvasTex(384, 384, (c, w) => { path(c, 0, 0, w, w, 84); c.fillStyle = d.c; c.fill(); path(c, 11, 11, w - 22, w - 22, 74); c.clip();
      if(im) c.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, 11, 11, w - 22, w - 22); else { c.fillStyle = '#fff'; c.font = `600 150px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.name[0], w / 2, w / 2); } });
      faceM.needsUpdate = true; face.visible = true; st.kick(); });
    return { g, pillar, cap, card, name, nameM, badgeM, x:0, z:0, y:0, h:.02, s:.001 };
  }
  const put = p => { p.g.position.set(p.x, p.y, p.z); p.g.scale.setScalar(p.s); p.pillar.scale.y = Math.max(.01, p.h); p.cap.position.y = p.h - .01; p.card.position.set(0, p.h + .75, 0); p.name.position.y = p.h - .37; };
  const label = (p, d) => { if(p.nameM.map) p.nameM.map.dispose(); p.nameM.map = canvasTex(320, 160, (c, w) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      let f = 58; do{ c.font = `600 ${f}px ${F}`; f -= 2; }while(c.measureText(d.name).width > w - 22 && f > 26); c.fillText(d.name, w / 2, 62); c.font = `600 70px ${F}`; c.fillText(d.n.toLocaleString(), w / 2, 130); }); p.nameM.needsUpdate = true;
    if(p.badgeM.map) p.badgeM.map.dispose(); p.badgeM.map = canvasTex(128, 128, (c, w) => { c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fillStyle = d.r === 1 ? '#F2BE4A' : '#fff'; c.fill(); c.fillStyle = d.r === 1 ? '#4A3206' : '#1C1329'; c.font = `700 ${d.r > 9 ? 62 : 74}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.r, 64, 68); }); p.badgeM.needsUpdate = true; };
  function set(rows, first){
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
  function light(n){ night = n; const c = n ? ['#2C2140', '#261C38', '#201730'] : ['#FDEEF4', '#FAE3EC', '#F6D6E3']; stepM.forEach((m, i) => m.color.set(c[i])); shade.opacity = n ? .45 : .15;
    st.hemi.intensity = n ? 1.35 : 2.1; st.hemi.groundColor.set(n ? '#2a1f3a' : '#d9c3d2'); st.sun.intensity = n ? 1.7 : 2.0; st.kick(); }
  light(night); set(o.rows, true); st.size();
  return { set:r => set(r), night:light, back:st.size, dispose:st.dispose };
}

/* ---------------------------------------------------------------- the town */
const CX = .43, CZ = .92, BW = .33, BD = .64, HIGH = 4.3;
export function mountCity(host, o){
  const F = o.font || 'system-ui, sans-serif'; let heat = o.heat, sel = null, night = o.night, max = 1;
  const N = 168, X = h => (h - 11.5) * CX, Z = d => (d - 3) * CZ, now = new Float32Array(N), goal = new Float32Array(N), from = new Float32Array(N);
  const st = stage(host, { label:o.label, fov:24, yaw:-.62, from:-.7, turn:1.15, reach:8, sun:[6, 10, 7], height:w => clamp(w * .9, 280, 520),
    pick:ray => { const h = ray.intersectObject(town, false)[0]; return h ? { i:h.instanceId } : null; }, tap:h => { choose(h.i); if(o.onPick) o.onPick(Math.floor(h.i / 24), h.i % 24); },
    onYaw:y => { mark.rotation.y = -y; },
    frame:(cam, w, h) => { const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(6.15 / (t * w / h), 4.1 / t) + 2.6; cam.position.set(0, 1 + d * .5, d * .86); cam.lookAt(0, 1.05, 0); } });
  const { spin } = st, uni = { uNight:{ value:0 } };
  const g = new THREE.BoxGeometry(BW, 1, BD); g.translate(0, .5, 0);
  const m = new THREE.MeshStandardMaterial({ roughness:.62 });
  /* rows of windows as many as the building is tall, some of them lit at night */
  m.onBeforeCompile = s => { s.uniforms.uNight = uni.uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vQ; varying float vH; varying float vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vQ = normal; vH = length(instanceMatrix[1].xyz); vI = float(gl_InstanceID);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vP; varying vec3 vQ; varying float vH; varying float vI;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(abs(vQ.y) < .5 && vH > .22){ float side = abs(vQ.x) > .5 ? vP.z / ${BD} + .5 : vP.x / ${BW} + .5, n = 2., fl = vP.y * vH / .17; vec2 q = vec2(fract(side * n), fract(fl)), id = vec2(floor(side * n), floor(fl));
        float w = smoothstep(.2, .27, q.x) * smoothstep(.8, .73, q.x) * smoothstep(.24, .34, q.y) * smoothstep(.8, .7, q.y) * step(fl, vH / .17 - .4), on = step(.42, fract(sin(dot(id, vec2(12.9898, 78.233)) + vI * 3.7 + vQ.x * 5.) * 43758.5453));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.0 + .34, diffuseColor.rgb * .45, uNight), w * .85); totalEmissiveRadiance += vec3(1., .82, .5) * w * on * uNight * .95; }`); };
  const town = new THREE.InstancedMesh(g, m, N); town.castShadow = town.receiveShadow = true; town.frustumCulled = false; spin.add(town);
  const landM = new THREE.MeshStandardMaterial({ roughness:.95 }), land = new THREE.Mesh(slab(CX * 24 + .5, CZ * 7 + .5, .3), landM); land.scale.y = .14; land.position.y = -.14; land.receiveShadow = true; spin.add(land);
  const shade = new THREE.ShadowMaterial({ opacity:.14 }), ground = new THREE.Mesh(new THREE.CircleGeometry(12, 40), shade); ground.rotation.x = -Math.PI / 2; ground.position.y = -.14; ground.receiveShadow = true; spin.add(ground);
  const words = new THREE.Group(); spin.add(words);
  const mark = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 4), new THREE.MeshBasicMaterial({ color:'#F2BE4A' })); mark.rotation.x = Math.PI; mark.visible = false; spin.add(mark);
  const write = (s, w, x, z, al) => { const t = canvasTex(w * 200, 100, (c, W) => { c.fillStyle = night ? '#CFC3DC' : '#5E5369'; c.font = `600 66px ${F}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, al === 'right' ? W - 4 : W / 2, 54); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.45, .725), new THREE.MeshBasicMaterial({ map:t, transparent:true, toneMapped:false })); p.rotation.x = -Math.PI / 2; p.position.set(x, -.12, z); words.add(p); };
  function signs(){ words.children.slice().forEach(p => { p.material.map.dispose(); p.material.dispose(); p.geometry.dispose(); words.remove(p); });
    for(let h = 0; h < 24; h += 3) write(String(h).padStart(2, '0'), .8, X(h), Z(6) + 1.08, 'center'); o.days.forEach((d, i) => write(d, .9, X(0) - 1.24, Z(i), 'right')); }
  const M4 = new THREE.Matrix4(), col = new THREE.Color(), A = new THREE.Color(), B = new THREE.Color(), D = new THREE.Color();
  const paint = () => { for(let i = 0; i < N; i++){ M4.makeScale(1, Math.max(.03, now[i]), 1); M4.setPosition(X(i % 24), 0, Z(Math.floor(i / 24))); town.setMatrixAt(i, M4);
      const a = clamp(goal[i] / HIGH, 0, 1); if(i === sel) col.set('#F2BE4A'); else if(a < .5) col.copy(A).lerp(B, a * 2); else col.copy(B).lerp(D, a * 2 - 1); town.setColorAt(i, col); }
    town.instanceMatrix.needsUpdate = true; if(town.instanceColor) town.instanceColor.needsUpdate = true; town.boundingSphere = null;
    if(sel != null){ mark.visible = true; mark.position.set(X(sel % 24), now[sel] + .3, Z(Math.floor(sel / 24))); } };
  const choose = i => { sel = i; paint(); st.kick(); };
  function set(h){ heat = h; max = Math.max(1, ...h.flat()); from.set(now); h.forEach((r, d) => r.forEach((n, x) => { goal[d * 24 + x] = n ? .06 + (HIGH - .06) * n / max : .02; }));
    if(STILL){ now.set(goal); paint(); st.kick(); return; }
    const t0 = performance.now(), me = set.job = {}; st.job(t => { if(set.job !== me) return false; let more = false; for(let i = 0; i < N; i++){ const u = clamp((t - t0 - (i % 24) * 28 - Math.floor(i / 24) * 22) / 700, 0, 1); now[i] = Math.max(.02, lerp(from[i], goal[i], eBack(u))); if(u < 1) more = true; } paint(); return more; }); }
  function light(n){ night = n; uni.uNight.value = n ? 1 : 0; A.set(n ? '#4B3A66' : '#EBD6E4'); B.set(n ? '#A8487F' : '#EE82AB'); D.set(n ? '#FF5C93' : '#C2306A'); landM.color.set(n ? '#241A35' : '#FBF1F5'); shade.opacity = n ? .45 : .14;
    st.hemi.intensity = n ? 1.0 : 2.2; st.hemi.groundColor.set(n ? '#1c1428' : '#d9c3d2'); st.sun.intensity = n ? 1.25 : 2.0; signs(); paint(); st.kick(); }
  light(night); if(o.sel) sel = o.sel[0] * 24 + o.sel[1]; set(heat); st.size();
  return { set, night:light, pick:(d, h) => choose(d * 24 + h), back:st.size, dispose:st.dispose };
}
