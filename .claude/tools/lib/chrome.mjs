/* Headless Chrome for the tools beside this folder (phone-shot, phone-clip). No packages: Node's own fetch and
 * WebSocket talk to Chrome's DevTools port. Every run is a fresh profile, so nothing of the owner's (sign-in, storage,
 * the cat) is used or touched; a signed-in reader is only ever faked inside the page (`signIn`), and nothing is saved.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const PHONE = { width: 390, height: 844, scale: 2, mobile: true };     // an iPhone 12–16; 375×667 is a small one
export const DESKTOP = { width: 1280, height: 900, scale: 2, mobile: false };

export async function openChrome(){
  const port = 9300 + Math.floor(Math.random() * 600);
  const dir = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  let tab;
  for(let i = 0; i < 150 && !tab; i++){
    try{ tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(x => x.type === 'page'); }catch{}
    if(!tab) await sleep(200);
  }
  if(!tab){ proc.kill(); throw new Error('Chrome did not start: ' + CHROME); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
  let seq = 0; const waiting = new Map(), listeners = new Set(), errors = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if(m.id && waiting.has(m.id)){ waiting.get(m.id)(m); waiting.delete(m.id); return; }
    if(m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
    if(m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    for(const fn of listeners) fn(m);
  });
  const send = (method, params = {}) => new Promise((ok, no) => {
    const id = ++seq; waiting.set(id, m => m.error ? no(new Error(method + ': ' + m.error.message)) : ok(m.result || {}));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if(r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 400));
    return r.result?.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  const close = async () => {
    try{ ws.close(); }catch{}
    proc.kill(); await new Promise(r => { proc.once('exit', r); setTimeout(r, 1500); });
    try{ rmSync(dir, { recursive: true, force: true }); }catch{}
  };
  return { send, run, errors, on: fn => listeners.add(fn), off: fn => listeners.delete(fn), close };
}

/* The screen: its size, touch or mouse, light or dark (the page follows prefers-color-scheme until a reader picks one). */
export async function device(c, { width = 390, height = 844, scale = 2, mobile = true, theme = 'light', reduced = false } = {}){
  await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  await c.send('Emulation.setTouchEmulationEnabled', mobile ? { enabled:true, maxTouchPoints:5 } : { enabled:false });   // Chrome refuses 0 touch points
  await c.send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: theme === 'dark' ? 'dark' : 'light' },
    { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
}

/* What the page reads from storage as it boots, set before any of its own scripts run: the language
 * (localStorage 48thdb-lang2 'th' | 'en'; none = the EN/TH mix everyone gets first) and the look
 * (48thdb-ui 'new' | 'glass', what ?ui= keeps; none = the look everyone sees). `extra` is more script to run first. */
export async function prepare(c, { lang = 'mix', ui = '', extra = '' } = {}){
  if(c._prep) await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: c._prep }).catch(() => {});
  const L = lang === 'th' || lang === 'en' ? `localStorage.setItem('48thdb-lang2','${lang}')` : `localStorage.removeItem('48thdb-lang2')`;
  const U = ui === 'new' || ui === 'glass' ? `localStorage.setItem('48thdb-ui','${ui}')` : ui === 'old' ? `localStorage.setItem('48thdb-ui','old')` : ui === 'off' ? `localStorage.removeItem('48thdb-ui')` : '';
  c._prep = (await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{ ${L}; ${U}; }catch(e){}\n${extra}` })).identifier;
}

/* Open a page of the site and wait until it has drawn: the script up, the fonts in, then `wait` ms for the late
 * redraws (Firebase, the live vote …). ?sw=off keeps the service worker out of it. */
export async function load(c, url, { wait = 1200 } = {}){
  const u = new URL(url); if(!u.searchParams.has('sw')) u.searchParams.set('sw', 'off');
  await c.send('Page.navigate', { url: u.href });
  await sleep(500);
  await c.run(`new Promise(r => { const t0 = Date.now(); const w = () => ((typeof state !== 'undefined' && document.readyState === 'complete') || Date.now() - t0 > 20000) ? r(1) : setTimeout(w, 150); w(); })`);
  await c.run(`document.fonts.ready.then(() => 1)`);
  await sleep(wait);
}

/* A signed-in reader, faked inside this page only: no account, nothing saved anywhere. With an oshi: a member id, or
 * 'auto' for a current member who is on an event today (else the first current member). Returns the oshi's id. */
export async function signIn(c, oshi = ''){
  // after the page knows who is reading: a first visit signs in anonymously and redraws as a guest, undoing a fake made before
  await c.run(`new Promise(r => { const t0 = Date.now(); const w = () => (typeof _authKnown === 'undefined' || _authKnown || Date.now() - t0 > 10000) ? r(1) : setTimeout(w, 200); w(); })`);
  const id = await c.run(`(() => { state.account = Object.assign({}, state.account, { loggedIn: true }); try{ tipDone('signed'); }catch(e){}
    let id = ${JSON.stringify(oshi || '')};
    if(id === 'auto'){ id = null; const iso = toYmd(todayStart());
      for(const m of activeMembers()){ state.oshi = [m.id];
        if(SEED_SCHEDULE.some(e => !shopOnly(e) && !e.noHome && hasMyOshi(e) && !e.cancelled && !e.period && e.start <= iso && eventLastDay(e) >= iso)){ id = m.id; break; } }
      if(!id) id = activeMembers()[0].id; }
    state.oshi = id ? [id] : []; renderMain(); return id || ''; })()`);
  await sleep(500);
  return id;
}

/* Where a finger lands: a CSS selector (its middle, scrolled to the middle of the screen if it is off it) or [x, y]. */
export async function point(c, target){
  if(Array.isArray(target)) return target;
  const p = await c.run(`(() => { const el = document.querySelector(${JSON.stringify(target)}); if(!el) return null;
    const a = el.getBoundingClientRect(); if(a.top < 0 || a.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`);
  if(!p) throw new Error('nothing on the page matches ' + target);
  return p;
}

export async function tap(c, target, { mobile = true, hold = 80 } = {}){
  const [x, y] = await point(c, target);
  if(mobile){
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(hold);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(hold);
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  return [x, y];
}

/* A finger drag from one point to another over `ms`. */
export async function swipe(c, [x1, y1, x2, y2], ms = 300){
  const steps = Math.max(6, Math.round(ms / 16));
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  for(let i = 1; i <= steps; i++){
    const t = i / steps;
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(x1 + (x2 - x1) * t), y: Math.round(y1 + (y2 - y1) * t) }] });
    await sleep(ms / steps);
  }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/* Scroll down by px (negative: up) the way a finger does, or at once when the gesture is not available. */
export async function scroll(c, px, { mobile = true } = {}){
  try{
    const [w, h] = await c.run('[innerWidth, innerHeight]');
    await c.send('Input.synthesizeScrollGesture', { x: Math.round(w / 2), y: Math.round(h / 2), yDistance: -px, speed: 1400,
      gestureSourceType: mobile ? 'touch' : 'mouse', repeatCount: 0 });
  }catch{ await c.run(`scrollBy(0, ${+px})`); }
}

/* A ring where each finger lands, for clips (a headless browser draws no finger). Set before the page loads. */
export const FINGER_RING = `addEventListener('DOMContentLoaded', () => { const st = document.createElement('style');
  st.textContent = '@keyframes tapRing{from{opacity:.6;transform:translate(-50%,-50%) scale(.5)}to{opacity:0;transform:translate(-50%,-50%) scale(1.5)}}'
    + '.tap-ring{position:fixed;width:54px;height:54px;border-radius:50%;background:rgba(40,30,60,.28);border:2px solid rgba(255,255,255,.92);z-index:2147483647;pointer-events:none;animation:tapRing .55s ease-out forwards}';
  document.head.appendChild(st);
  const ring = (x, y) => { const r = document.createElement('div'); r.className = 'tap-ring'; r.style.left = x + 'px'; r.style.top = y + 'px';
    document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700); };
  addEventListener('touchstart', e => { const t = e.touches[0]; if(t) ring(t.clientX, t.clientY); }, { capture: true, passive: true });
  addEventListener('mousedown', e => ring(e.clientX, e.clientY), { capture: true, passive: true }); });`;

/* A JPEG of the screen, the whole page (full) or one element (el). */
export async function shot(c, file, { full = false, el = '', quality = 88 } = {}){
  let clip = null;
  if(el){
    clip = await c.run(`(() => { const e = document.querySelector(${JSON.stringify(el)}); if(!e) return null;
      const a = e.getBoundingClientRect(); if(a.top < 0 || a.bottom > innerHeight) e.scrollIntoView({ block: 'start', behavior: 'instant' });
      const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left + scrollX), y: Math.max(0, r.top + scrollY), width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 }; })()`);
    if(!clip) throw new Error('nothing on the page matches ' + el);
  } else if(full){
    const [w, h] = await c.run(`[innerWidth, Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight))]`);
    clip = { x: 0, y: 0, width: w, height: Math.min(h, 16000), scale: 1 };
  }
  const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality, ...(clip ? { clip, captureBeyondViewport: true } : {}) });
  writeFileSync(file, Buffer.from(r.data, 'base64'));
  return file;
}

/* --name value, --name=value, --flag; the rest in order. */
export function parseArgs(argv, flags = []){
  const pos = [], opt = {};
  for(let i = 0; i < argv.length; i++){
    const a = argv[i];
    if(!a.startsWith('--')){ pos.push(a); continue; }
    const eq = a.indexOf('=');
    if(eq > 0){ opt[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const k = a.slice(2);
    if(flags.includes(k)) opt[k] = true; else opt[k] = argv[++i];
  }
  return { pos, opt };
}

/* The screen the options ask for. */
export function screenOf(opt){
  const base = opt.desktop ? DESKTOP : PHONE;
  return { width: +(opt.width || base.width), height: +(opt.height || base.height), scale: +(opt.scale || base.scale), mobile: !opt.desktop };
}
