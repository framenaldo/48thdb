/* การ์ดเมมเบอร์ (the owner's word, 18 Dec 2026): the /cards page, loaded only when it is opened (index.html: cardsMount).
 * Packs to open (a pack a day, one per check-in, the cat's five days, the daily challenge), the album (every member of a
 * set, and the reader's oshi in each finish), the challenge games, and trades and gifts by a link. The cards are held by
 * api.48thdb.com/cards (worker/cards.js); this file only draws them. Never shows who owns what, never ranks anyone,
 * nothing costs money. */
(() => {
'use strict';
const FIN = { c: ['Common', '●'], h: ['Holo', '◆'], g: ['Gold', '★'] };
const PACK_COLORS = { day: ['#E4457E', '#B5206A'], ch: ['#3B4BE0', '#5B2BD0'], cat: ['#E8A23B', '#C9702A'], ck: ['#2E8C82', '#1A5F6A'] };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let X = null, root = null, me = null, view = 'packs', albumTab = 'all', busy = false, ch = null, data = null;

const T = (th, en) => (X && X.en ? en : th);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, body) {
  const tok = await X.token();
  if (path === '/me') path += '?ck=' + encodeURIComponent(ckIds().join(','));   // the Worker says which stamps will open a pack
  const r = await fetch(`${X.api}/cards${path}`, { method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { authorization: `Bearer ${tok}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || r.status); e.status = r.status; e.body = j; throw e; }
  return j;
}
const ckIds = () => Object.keys(X.stamps()).filter((e) => /^ev-[\w-]{1,100}$/.test(e)).slice(-40);
const parse = (k) => { const [s, id, f] = k.split(':'); return { s, id, f }; };
const thDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/* ---------- sounds: made on the spot with WebAudio, no files; one switch on the pack screen turns them off, and the
   choice is kept on this device ---------- */
const SND = (() => {
  let ac = null, buf = null, on = true;
  try { on = localStorage.getItem('cp-sound') !== '0'; } catch (e) { /* private mode */ }
  const ctx = () => {
    if (!on) return null;
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ac = new A(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };
  const noise = (a) => { if (!buf) { buf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = a.createBufferSource(); n.buffer = buf; return n; };
  const env = (a, g, t, at, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dec); };
  /* a burst of filtered noise: paper tearing, a card swishing round */
  const hiss = (dur, f0, f1, q, peak, type = 'bandpass') => { const a = ctx(); if (!a) return; const t = a.currentTime;
    const n = noise(a), f = a.createBiquadFilter(), g = a.createGain(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(a, g, t, Math.min(.012, dur / 4), peak, dur); n.connect(f); f.connect(g); g.connect(a.destination);
    n.start(t, Math.random() * .5); n.stop(t + dur + .05); };
  /* bell-like notes, one after another */
  const notes = (fs, gap, peak, dec, type = 'sine') => { const a = ctx(); if (!a) return; const t0 = a.currentTime;
    fs.forEach((fr, i) => { const t = t0 + i * gap; [1, 2.01].forEach((h, j) => { const o = a.createOscillator(), g = a.createGain();
      o.type = j ? 'sine' : type; o.frequency.value = fr * h; env(a, g, t, .008, peak * (j ? .25 : 1), dec); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dec + .05); }); }); };
  return {
    get on() { return on; },
    set(v) { on = v; try { localStorage.setItem('cp-sound', v ? '1' : '0'); } catch (e) { /* kept for this visit only */ } if (v) ctx(); },
    wake: () => { ctx(); },
    tick: () => hiss(.045, 2600 + Math.random() * 1400, 1500, 1.4, .22),
    rip: () => { hiss(.26, 3800, 900, .9, .32); setTimeout(() => hiss(.12, 1200, 400, .7, .2, 'lowpass'), 60); },
    swish: () => hiss(.2, 500, 2600, .8, .16),
    tell: (f) => notes(f === 'g' ? [392, 494] : [440], .09, .06, .35, 'triangle'),
    chime: (f) => f === 'g' ? notes([1047, 1319, 1568, 2093, 2637], .07, .11, 1.1) : notes([1319, 1760, 2637], .06, .09, .8),
  };
})();
const sndIcon = () => SND.on
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/* ---------- a picture of the Gold cards from a pack, for the person to share if they like ---------- */
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="3.43 32.73 153.43 90.06"><defs><path id="d" d="M15.09,105.82c1.3.66,2.29,1.6,2.98,2.83.69,1.23,1.04,2.67,1.04,4.33s-.35,3.1-1.04,4.32c-.69,1.22-1.69,2.15-2.98,2.8-1.3.64-2.83.97-4.6.97h-5.06v-16.24h5.06c1.77,0,3.3.33,4.6.99ZM15.29,117.66c1.1-1.11,1.65-2.67,1.65-4.67s-.56-3.6-1.67-4.73c-1.11-1.13-2.71-1.7-4.79-1.7h-2.94v12.77h2.94c2.1,0,3.7-.56,4.8-1.67ZM27.35,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85s-1.8.73-2.9.73-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35-.53-1.01-.79-2.16-.79-3.45s.26-2.45.79-3.44ZM36.79,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.38.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM51.14,110.05v7.53c0,.62.13,1.06.4,1.32.26.26.72.38,1.37.38h1.56v1.79h-1.91c-1.18,0-2.07-.27-2.66-.82-.59-.54-.89-1.44-.89-2.68v-7.53h-1.65v-1.75h1.65v-3.22h2.12v3.22h3.33v1.75h-3.33ZM62.49,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85s-1.8.73-2.9.73-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35-.53-1.01-.79-2.16-.79-3.45s.26-2.45.79-3.44ZM71.93,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.38.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM87.72,108.81c.84-.48,1.79-.72,2.87-.72,1.15,0,2.18.27,3.1.82.92.54,1.64,1.31,2.17,2.29s.79,2.13.79,3.44-.26,2.44-.79,3.45-1.25,1.79-2.18,2.35c-.92.56-1.95.84-3.09.84s-2.07-.24-2.9-.72-1.46-1.09-1.88-1.84v2.35h-2.12v-17.24h2.12v6.85c.43-.76,1.07-1.38,1.91-1.86ZM93.9,112.12c-.39-.71-.91-1.26-1.57-1.63-.66-.37-1.39-.56-2.18-.56s-1.5.19-2.16.57c-.66.38-1.19.93-1.58,1.65-.4.72-.59,1.56-.59,2.5s.2,1.81.59,2.53c.4.72.92,1.27,1.58,1.65.66.38,1.38.57,2.16.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.55s-.19-1.8-.58-2.52ZM104.89,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85-.83.49-1.8.73-2.9.73s-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35s-.79-2.16-.79-3.45.26-2.45.79-3.44ZM114.33,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.37.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM127.98,120.78c-.78-.33-1.39-.8-1.84-1.4-.45-.6-.7-1.29-.75-2.06h2.19c.06.64.36,1.16.9,1.56.54.4,1.24.61,2.11.61.81,0,1.44-.18,1.91-.54s.7-.81.7-1.35-.25-.97-.75-1.25-1.27-.54-2.31-.8c-.95-.25-1.72-.5-2.32-.76-.6-.26-1.11-.64-1.54-1.14-.43-.5-.64-1.17-.64-1.99,0-.65.19-1.25.58-1.79s.94-.97,1.65-1.29,1.53-.48,2.45-.48c1.41,0,2.56.36,3.43,1.07.87.71,1.33,1.69,1.4,2.94h-2.12c-.05-.67-.31-1.2-.8-1.61-.49-.4-1.15-.61-1.97-.61-.76,0-1.37.16-1.82.49-.45.33-.68.75-.68,1.28,0,.42.14.77.41,1.04.27.27.61.49,1.03.65s.98.35,1.71.55c.92.25,1.66.49,2.24.73.57.24,1.07.6,1.48,1.08s.62,1.11.64,1.89c0,.7-.19,1.33-.58,1.89-.39.56-.94,1-1.64,1.32-.71.32-1.52.48-2.43.48-.98,0-1.86-.17-2.63-.5ZM155.29,115.48h-10.21c.08,1.26.51,2.24,1.29,2.95s1.74,1.06,2.85,1.06c.92,0,1.68-.21,2.29-.64.61-.43,1.04-1,1.29-1.71h2.28c-.34,1.23-1.03,2.22-2.05,2.99-1.02.77-2.3,1.15-3.82,1.15-1.21,0-2.29-.27-3.25-.82-.96-.54-1.7-1.32-2.25-2.32s-.82-2.16-.82-3.48.26-2.48.79-3.47,1.27-1.76,2.23-2.29c.96-.54,2.05-.8,3.3-.8s2.28.26,3.21.79,1.65,1.25,2.16,2.18.76,1.97.76,3.13c0,.4-.02.83-.07,1.28ZM152.63,111.67c-.36-.58-.84-1.03-1.46-1.33-.61-.3-1.29-.45-2.04-.45-1.07,0-1.98.34-2.74,1.03-.75.68-1.18,1.63-1.29,2.84h8.06c0-.81-.18-1.5-.54-2.08Z"/><path id="e" d="M39.39,86.48H6.5v-2.21l31.95-48.44h3.48v48.35h6.37v2.29h-6.37v12.24h-2.55v-12.24ZM39.39,84.19v-45.29l-29.91,45.29h29.91ZM51.03,49.43c0-7.82,6.8-14.7,15.13-14.7s15.13,6.54,15.13,14.79c0,5.86-3.82,11.3-9.18,13.6,7.56,2.38,13,9.35,13.17,17.85-.25,10.54-8.58,18.86-19.12,18.86s-18.86-8.33-19.12-18.86c.17-8.41,5.52-15.38,13.17-17.85-5.35-2.29-9.18-7.73-9.18-13.6v-.08ZM49.58,81.04c0,9.18,7.31,16.48,16.57,16.48s16.57-7.31,16.57-16.57-7.31-16.57-16.57-16.57-16.57,7.31-16.57,16.57v.08ZM53.58,49.69c0,6.88,5.52,12.41,12.58,12.41s12.58-5.52,12.58-12.49-5.52-12.58-12.58-12.58-12.58,5.52-12.58,12.58v.08Z"/></defs><use href="#d" xlink:href="#d" fill="#fff"/><use href="#d" xlink:href="#d" fill="none" stroke="#fff" stroke-width=".3"/><use href="#e" xlink:href="#e" fill="#fff"/><use href="#e" xlink:href="#e" fill="none" stroke="#fff" stroke-width="3"/><path fill="#fff" d="M111.61 52.52C103.86 53.42 96.26 55.36 96.53 58.47C96.74 60.68 99.09 62.00 100.20 62.00C98.40 60.96 102.48 57.64 109.05 56.33C106.49 59.71 104.49 62.76 102.62 65.59C94.11 78.73 91.00 85.51 91.00 87.59C91.00 88.35 91.14 88.48 91.21 88.62C91.62 89.66 93.14 91.11 93.70 91.39C94.32 91.73 95.01 92.01 95.91 91.67C100.06 90.14 112.09 77.56 115.48 73.68C115.69 73.48 115.41 72.92 115.00 73.27C110.92 77.00 99.44 88.28 96.46 87.93C98.12 83.50 103.31 74.72 109.33 65.59C112.09 61.51 114.38 58.05 116.94 54.87C128.48 53.14 141.14 53.07 154.83 54.25C155.66 54.32 155.39 54.18 154.83 54.04C144.94 51.97 130.35 51.41 119.22 51.97C122.26 48.03 126.34 42.49 128.55 43.53C129.87 44.29 127.10 40.28 123.23 40.49C122.61 40.49 121.71 41.04 120.67 41.87C118.94 43.25 117.00 45.47 111.61 52.52ZM139.14 47.68C141.76 44.71 143.84 43.25 145.22 43.95C146.54 44.71 143.84 40.63 139.97 40.63C139.41 40.63 138.44 41.04 137.34 41.87C134.36 44.36 130.84 48.58 128.97 51.14C122.47 59.78 113.06 73.34 109.40 81.71C107.32 86.27 107.18 88.48 107.39 89.04C107.88 90.14 109.40 91.60 109.88 91.80C110.57 92.22 111.33 92.50 112.16 92.15C110.57 91.94 110.43 90.97 111.06 89.59C111.75 87.93 113.27 85.86 115.34 83.64C115.34 83.64 118.11 80.74 118.80 80.12C123.78 75.41 129.66 71.19 133.74 69.33C130.14 72.58 122.74 83.64 122.74 87.59C122.74 88.83 124.34 91.25 125.72 91.73C126.20 91.87 126.48 91.80 126.76 91.73C127.52 91.53 128.55 91.04 129.11 90.70C134.29 87.65 142.52 79.01 147.50 73.68C147.71 73.48 147.37 72.92 146.88 73.27C142.52 77.35 132.70 86.96 128.42 88.14C128.62 84.89 139.20 70.30 141.00 68.91C141.83 68.15 139.62 64.42 138.03 64.42C135.68 64.42 123.78 72.72 115.90 81.08C121.50 69.95 132.36 55.36 139.14 47.68Z"/></svg>`;
const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fitText(g, text, max, size, weight) { let fs = size; g.font = `${weight} ${fs}px "Noto Sans Thai", sans-serif`;
  while (fs > 12 && g.measureText(text).width > max) { fs -= 2; g.font = `${weight} ${fs}px "Noto Sans Thai", sans-serif`; } return fs; }
async function goldShot(keys) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  try { if (document.fonts) await Promise.all(['800 64px "Noto Sans Thai"', '600 30px "Noto Sans Thai"'].map((f) => document.fonts.load(f))); } catch (e) { /* the fallback font will do */ }
  const ms = keys.map((k) => X.member(parse(k).id) || { nick: parse(k).id, nameTh: '' });
  const [ims, logo] = await Promise.all([Promise.all(keys.map((k, i) => { const d = data && data.members[parse(k).id]; return loadImg((d && d.cut) || X.photo(ms[i])); })), loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO))]);
  /* the same night sky as the card backs: deep plum, pink from above, teal from below, a fine diamond weave */
  let gr = g.createLinearGradient(0, 0, W * .4, H); gr.addColorStop(0, '#3d2160'); gr.addColorStop(.55, '#1a1236'); gr.addColorStop(1, '#2b1548'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  glow(W / 2, -120, 900, 'rgba(228,69,126,.55)'); glow(W / 2, H + 140, 900, 'rgba(46,140,130,.6)');
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1.5; g.beginPath();
  for (let i = -H; i < W + H; i += 22) { g.moveTo(i, 0); g.lineTo(i + H, H); g.moveTo(i, H); g.lineTo(i + H, 0); } g.stroke();
  /* gold light behind the cards */
  const cy = 700; glow(W / 2, cy, 560, 'rgba(255,200,80,.42)');
  g.save(); g.translate(W / 2, cy); g.fillStyle = 'rgba(255,222,120,.08)';
  for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -900); g.lineTo(34, -900); g.closePath(); g.fill(); } g.restore();
  /* the heading */
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const head = keys.length > 1 ? T(`ได้การ์ด Gold ${keys.length} ใบ!`, `${keys.length} Gold cards!`) : T('ได้การ์ด Gold!', 'I pulled a Gold!');
  fitText(g, head, W - 160, 76, 800); gr = g.createLinearGradient(0, 70, 0, 160); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(.6, '#f2c862'); gr.addColorStop(1, '#d19a32');
  g.fillStyle = gr; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 18; g.fillText(head, W / 2, 150); g.shadowBlur = 0;
  const set = data && data.series.find((x) => x.id === parse(keys[0]).s);
  g.font = '600 30px "Noto Sans Thai", sans-serif'; g.fillStyle = 'rgba(233,201,122,.85)';
  g.fillText(`★  MEMBER CARDS${set ? ' · ' + set.name.toUpperCase() : ''}  ★`, W / 2, 205);
  /* the cards, side by side */
  const n = keys.length, gap = 34, cw = Math.min(560, (W - 120 - gap * (n - 1)) / n), ch = cw * 1.42, x0 = (W - (cw * n + gap * (n - 1))) / 2, y0 = cy - ch / 2;
  keys.forEach((k, i) => {
    const m = ms[i], im = ims[i], x = x0 + i * (cw + gap), s = cw / 560, tilt = n > 1 ? (i - (n - 1) / 2) * .035 : 0;
    g.save(); g.translate(x + cw / 2, cy); g.rotate(tilt); g.translate(-cw / 2, -ch / 2);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50 * s; g.shadowOffsetY = 24 * s;
    /* drawn like the card itself: black and gold, the photo edge to edge, a gold frame, gold lettering */
    const r0 = 40 * s, gold = (y1, y2) => { const q = g.createLinearGradient(0, y1, 0, y2); q.addColorStop(0, '#fff7d1'); q.addColorStop(.45, '#f1c75a'); q.addColorStop(.7, '#b9821f'); q.addColorStop(1, '#ffe7a0'); return q; };
    gr = g.createRadialGradient(cw / 2, ch * .18, 0, cw / 2, ch * .18, ch * .9); gr.addColorStop(0, '#3a2a08'); gr.addColorStop(.75, '#0b0803'); gr.addColorStop(1, '#0b0803');
    g.fillStyle = gr; rr(g, 0, 0, cw, ch, r0); g.fill(); g.shadowColor = 'transparent';
    g.save(); rr(g, 0, 0, cw, ch, r0); g.clip();
    const phH = ch * .8;
    if (im) { const sc = Math.max(cw / im.width, phH / im.height), iw = im.width * sc, ih = im.height * sc; g.drawImage(im, (cw - iw) / 2, (phH - ih) * .12, iw, ih); }
    gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(11,8,3,.35)'); gr.addColorStop(.18, 'rgba(11,8,3,0)'); gr.addColorStop(.5, 'rgba(11,8,3,0)'); gr.addColorStop(.78, 'rgba(11,8,3,1)'); gr.addColorStop(1, 'rgba(11,8,3,1)');
    g.fillStyle = gr; g.fillRect(0, 0, cw, ch); g.restore();
    /* the gold frame, inset from the edge */
    const fi = 18 * s; gr = g.createLinearGradient(0, 0, cw, ch); [['#fff6c9', 0], ['#d9a83a', .2], ['#fff0b0', .38], ['#a8741c', .6], ['#ffe39a', .8], ['#c48f2a', 1]].forEach(([c2, o]) => gr.addColorStop(o, c2));
    g.strokeStyle = gr; g.lineWidth = 7 * s; rr(g, fi, fi, cw - fi * 2, ch - fi * 2, 28 * s); g.stroke();
    /* top: the group pill and the set */
    const grp = /^cgm/.test(parse(k).id) ? 'CGM' : 'BNK', px = 42 * s, py = 40 * s;
    g.font = `800 ${34 * s}px "Noto Sans Thai", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const pw = g.measureText(grp + '48').width + 40 * s; g.fillStyle = 'rgba(0,0,0,.5)'; rr(g, px, py, pw, 52 * s, 26 * s); g.fill();
    g.strokeStyle = 'rgba(245,210,122,.7)'; g.lineWidth = 2 * s; g.stroke();
    g.fillStyle = '#fff'; g.fillText(grp, px + 20 * s, py + 27 * s); g.fillStyle = '#f5d27a'; g.fillText('48', px + 20 * s + g.measureText(grp).width, py + 27 * s);
    const no = set ? set.members.indexOf(parse(k).id) + 1 : 0;
    g.textAlign = 'right'; g.font = `700 ${24 * s}px "Noto Sans Thai", sans-serif`; g.fillStyle = 'rgba(255,255,255,.88)';
    g.fillText(`${set ? set.name.toUpperCase() : ''}${no ? ' · №' + String(no).padStart(3, '0') : ''}`, cw - px, py + 27 * s);
    /* the nameplate */
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const nx = 46 * s;
    g.fillStyle = gr; g.fillRect(nx, ch - 236 * s, 150 * s, 4 * s);
    const nm = X.nick(m).toUpperCase(); fitText(g, nm, cw - nx * 2, 84 * s, 800);
    g.font = g.font.replace('800 ', 'italic 800 '); g.fillStyle = gold(ch - 210 * s, ch - 130 * s);
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12 * s; g.fillText(nm, nx, ch - 140 * s); g.shadowBlur = 0;
    g.font = `600 ${34 * s}px "Noto Sans Thai", sans-serif`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(m.nameTh || '', nx, ch - 92 * s);
    g.font = `700 ${27 * s}px "Noto Sans Thai", sans-serif`; g.fillStyle = '#f5d27a'; g.fillText(facts(parse(k).id, m).join('  ·  '), nx, ch - 54 * s);
    g.textAlign = 'right'; g.font = `800 ${22 * s}px "Noto Sans Thai", sans-serif`; g.fillText('★ GOLD', cw - px, ch - 30 * s);
    g.restore();
  });
  /* sparkles round them */
  let seed = 48; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 26; i++) { const x = rnd() * W, y = 240 + rnd() * 900, r = 4 + rnd() * 12; if (Math.abs(x - W / 2) < cw * n / 2 + 10 && Math.abs(y - cy) < ch / 2 + 10) continue;
    g.fillStyle = i % 3 ? 'rgba(255,224,138,.9)' : 'rgba(255,255,255,.85)'; g.beginPath();
    for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, rad = j % 2 ? r * .28 : r; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } g.closePath(); g.fill(); }
  /* the site's mark and address */
  if (logo) g.drawImage(logo, 64, H - 150, 160, 94);
  g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '600 32px "Noto Sans Thai", sans-serif'; g.fillStyle = 'rgba(255,255,255,.8)';
  g.fillText('48thdb.com/cards', W - 64, H - 103);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  return blob ? new File([blob], '48thdb-gold.png', { type: 'image/png' }) : null;
}
async function shareGold(el, b) {
  const file = el._goldFile || await el._gold; if (!file) { X.toast(T('ทำรูปไม่สำเร็จ', "Couldn't make the picture")); return; }
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: T('การ์ด Gold จาก 48thDB', 'A Gold card from 48thDB') }); return; }
  } catch (err) { if (err && err.name === 'AbortError') return; }
  const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); X.toast(T('บันทึกรูปแล้ว', 'Picture saved'));
}

/* ---------- a card ---------- */
const TEAM = { biii: 'Team BIII', nv: 'Team NV', teamc: 'Team C', 'trainee-bnk': 'Trainee', 'trainee-cgm': 'Trainee' };
/* the card's facts in one order everywhere: group, then generation, then team */
const facts = (id, m) => { const d = (data && data.members[id]) || {}, g = /^cgm/.test(id) ? 'CGM48' : 'BNK48', gen = m.gen || d.gen;
  return [g, gen ? T(`รุ่น ${gen}`, `Gen ${gen}`) : '', TEAM[m.teamId] || d.tm || ''].filter(Boolean); };
function cardHtml(k, extra = '') {
  const { id, f } = parse(k), m = X.member(id) || { nick: id, nameTh: '' }, g = /^cgm/.test(id) ? 'cgm' : 'bnk';
  const set = data && data.series.find((s) => s.id === parse(k).s), no = set ? set.members.indexOf(id) + 1 : 0, cut = data && data.members[id] && data.members[id].cut;
  return `<div class="cp-card is-${f} is-${g}${cut ? ' is-cut' : ''}" data-k="${esc(k)}" ${extra}><div class="cp-in">
    <div class="cp-ph"><img src="${esc(cut || X.photo(m))}" alt="" decoding="async" loading="lazy"></div><i class="cp-fr"></i>
    <div class="cp-top"><span class="cp-gp">${g === 'cgm' ? 'CGM' : 'BNK'}<b>48</b></span><span class="cp-no">${set ? esc(set.name) : ''}${no ? ` · №${String(no).padStart(3, '0')}` : ''}</span></div>
    <div class="cp-tx"><b class="cp-nm" data-noloc>${esc(X.nick(m))}</b><span class="cp-th" data-noloc>${esc(m.nameTh || '')}</span>
    <span class="cp-mt">${facts(id, m).map((x) => `<span>${esc(x)}</span>`).join('')}</span></div>
    <span class="cp-rr">${FIN[f][1]} ${FIN[f][0]}</span>
  </div></div>`;
}
function cardBack(id) {
  const m = X.member(id) || {}, d = data && data.members[id] || {}, [grp] = facts(id, m);
  const bd = d.bd ? new Date(d.bd + 'T00:00:00') : null;
  const rows = [
    [T('วง', 'Group'), grp], [T('รุ่น', 'Generation'), (m.gen || d.gen) || ''], [T('ทีม', 'Team'), TEAM[m.teamId] || d.tm || ''],
    [T('วันเกิด', 'Birthday'), bd ? bd.toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : ''],
    [T('ส่วนสูง', 'Height'), d.h ? d.h + ' cm' : ''], [T('บ้านเกิด', 'Hometown'), d.home || '']].filter((r) => r[1]);
  return `<div class="cp-back is-${/^cgm/.test(id) ? 'cgm' : 'bnk'}"><b data-noloc>${esc(X.nick(m))}</b><span data-noloc>${esc(m.nameTh || '')}</span>
    <dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><i>48thDb · ${esc((data && data.series[data.series.length - 1].name) || '')}</i></div>`;
}

/* ---------- the page ---------- */
function totals() {
  const set = data ? data.series[data.series.length - 1] : null, al = (me && me.album) || {};
  const have = new Set(Object.keys(al).filter((k) => al[k] > 0).map((k) => parse(k).id));
  return { set, have, n: set ? set.members.filter((id) => have.has(id)).length : 0, of: set ? set.members.length : 0 };
}
function packList() {
  const p = me.packs, out = [], st = X.stamps(), today = thDay();
  out.push({ kind: 'day', on: p.day, title: T('ซองประจำวัน', 'Daily pack'), sub: p.day ? T('เปิดได้ 1 ซอง', '1 pack to open') : T('พรุ่งนี้มีซองใหม่', 'A new one tomorrow') });
  const chName = { quiz: T('แบบทดสอบ 48', '48 quiz'), photo: T('ทายจากรูป', 'Guess the photo'), order: T('เรียงลำดับ', 'Put in order') }[p.chType];
  out.push({ kind: 'ch', on: p.ch === 'passed', play: p.ch === 'ready' || p.ch === 'playing', title: T('ภารกิจวันนี้', "Today's challenge") + ' · ' + chName,
    sub: { ready: T('ผ่านครบทุกข้อ ได้ 1 ซอง · เล่นได้ครั้งเดียว', 'Get every one right for a pack · one try'), playing: T('เล่นต่อ', 'Carry on'),
      passed: T('ผ่านแล้ว! เปิดซองได้', 'Passed! Open your pack'), failed: T('วันนี้ไม่ผ่าน พรุ่งนี้ลองใหม่', 'Not today — try again tomorrow'),
      opened: T('วันนี้ได้ซองแล้ว', 'Done for today') }[p.ch] });
  const cat = X.catDays(), streak = catStreak(cat), catReady = streak.length >= 5 && p.cat <= today;
  out.push({ kind: 'cat', on: catReady, title: T('ซองเลี้ยงแมว', 'Cat-care pack'), days: Math.min(5, streak.length),
    sub: !X.hasCat ? T('รับแมวมาเลี้ยงก่อน แล้วดูแลให้ทุกหลอดเกิน 90 ทุกวัน 5 วันติด', 'Adopt a cat, keep every bar over 90 five days running')
      : catReady ? T('ครบ 5 วัน! ลุ้น Holo และ Gold มากขึ้น', 'Five days! Better odds of Holo and Gold')
      : p.cat > today ? T(`ซองถัดไปได้ตั้งแต่ ${p.cat}`, `Next one from ${p.cat}`)
      : T(`ทุกหลอดเกิน 90 ติดกัน ${Math.min(5, streak.length)}/5 วัน`, `Every bar over 90: ${Math.min(5, streak.length)}/5 days`) });
  const cks = Object.keys(st).filter((e) => !p.ck.includes(e) && (!p.ckOk || p.ckOk.includes(e)));
  out.push({ kind: 'ck', on: cks.length > 0, e: cks[0], n: cks.length, title: T('ซองเช็กอินงาน', 'Check-in pack'),
    sub: cks.length ? T(`เช็กอิน ${X.evTitle(cks[0]) || ''}`, `Checked in at ${X.evTitle(cks[0]) || ''}`) : T('เช็กอินด้วยรูปที่งานจริง ได้ 1 ซองต่องาน', 'Check in with a photo at an event: a pack each') });
  return out;
}
/* days in a row, ending today or yesterday, on which every bar of the cat was over 90 at once */
function catStreak(days) {
  const set = new Set(days), out = [];
  let d = thDay();
  if (!set.has(d)) d = new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);
  while (set.has(d)) { out.unshift(d); d = new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10); }
  return out;
}
export_badge();
function export_badge() { window.cardsAvail = (p, stamps, catDays) => (p.day ? 1 : 0) + (p.ch === 'passed' ? 1 : 0)
  + (catStreak(catDays).length >= 5 && p.cat <= thDay() ? 1 : 0) + Object.keys(stamps).filter((e) => !p.ck.includes(e) && (!p.ckOk || p.ckOk.includes(e))).length; }

function draw() {
  if (!root) return;
  if (!X.uid) {
    root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
      <p class="cp-lead">${T('แกะซองสะสมการ์ดเมมเบอร์ทุกคน แลกกับเพื่อนได้ ฟรีทุกซอง', 'Open packs, collect every member, trade with friends. Every pack is free.')}</p>
      <button class="cp-btn is-big" data-cp="signin">${T('เข้าสู่ระบบเพื่อเริ่มสะสม', 'Sign in to start')}</button></div>`;
    return;
  }
  if (!me) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('กำลังโหลด…', 'Loading…')}</p></div>`; return; }
  const t = totals();
  root.innerHTML = `<div class="cp-wrap">
    <h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
    <p class="cp-lead">${esc(t.set ? t.set.name : '')} · ${T('สะสมแล้ว', 'Collected')} <b>${t.n}</b> / ${t.of}</p>
    <div class="cp-bar"><i style="width:${t.of ? (t.n / t.of * 100).toFixed(1) : 0}%"></i></div>
    <div class="cp-tabs" role="tablist">${[['packs', T('ซอง', 'Packs')], ['album', T('อัลบั้ม', 'Album')], ['trade', T('แลกการ์ด', 'Trades')]].map(([k, l]) =>
      `<button role="tab" aria-selected="${view === k}" class="${view === k ? 'is-on' : ''}" data-cp="tab" data-v="${k}">${l}</button>`).join('')}</div>
    ${view === 'packs' ? drawPacks() : view === 'album' ? drawAlbum() : drawTrades()}
  </div>`;
}
function drawPacks() {
  return `<div class="cp-packs">${packList().map((p) => `<button class="cp-pk${p.on ? ' is-on' : ''}${p.play ? ' is-play' : ''}" data-cp="${p.play ? 'play' : p.on ? 'open' : 'nop'}" data-kind="${p.kind}"${p.e ? ` data-e="${esc(p.e)}"` : ''}
      style="--p1:${PACK_COLORS[p.kind][0]};--p2:${PACK_COLORS[p.kind][1]}">
      <span class="cp-pk-ic">${p.on ? '<i class="cp-dot"></i>' : ''}${{ day: '☀', ch: '✎', cat: '🐾', ck: '📍' }[p.kind]}</span>
      <span class="cp-pk-t"><b>${p.title}${p.n > 1 ? ` ×${p.n}` : ''}</b><small>${esc(p.sub)}</small>
      ${p.kind === 'cat' ? `<span class="cp-days">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < p.days ? 'is-on' : ''}"></i>`).join('')}</span>` : ''}</span>
      <span class="cp-pk-go">${p.play ? T('เล่น', 'Play') : p.on ? T('เปิด', 'Open') : ''}</span></button>`).join('')}</div>
    <p class="cp-note">${T('ทุกคนมีโอกาสออกเท่ากัน ความหายากอยู่ที่ลายการ์ด: ● Common · ◆ Holo · ★ Gold · ทุกซองได้ Holo หรือ Gold อย่างน้อย 1 ใบ', 'Every member comes out at the same odds; only the finish is rare: ● Common · ◆ Holo · ★ Gold. Every pack has at least one Holo or Gold.')}</p>`;
}
function bestOf(id) {
  const al = me.album, set = data.series[data.series.length - 1];
  let best = null, n = 0;
  for (const f of ['g', 'h', 'c']) { const c = al[`${set.id}:${id}:${f}`] || 0; n += c; if (c && !best) best = f; }
  return { best, n, set };
}
function drawAlbum() {
  const set = data.series[data.series.length - 1], oshi = X.oshi().filter((id) => set.members.includes(id));
  const tabs = `<div class="cp-sub">${[['all', T('ทุกคน', 'Everyone')], ['oshi', T('โอชิฉัน', 'My oshi')]].map(([k, l]) =>
    `<button class="${albumTab === k ? 'is-on' : ''}" data-cp="atab" data-v="${k}">${l}</button>`).join('')}</div>`;
  if (albumTab === 'oshi') {
    if (!oshi.length) return tabs + `<p class="cp-empty">${T('ยังไม่มีโอชิ กดดาว ☆ ที่หน้าเมมเบอร์เพื่อเพิ่ม', 'No oshi yet: star ☆ a member on her page')}</p>`;
    return tabs + oshi.map((id) => { const m = X.member(id);
      return `<div class="cp-oshi"><h3 data-noloc>${esc(X.nick(m))}</h3><div class="cp-grid is-three">${['c', 'h', 'g'].map((f) => { const k = `${set.id}:${id}:${f}`, n = me.album[k] || 0;
        return n ? `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${n > 1 ? `<span class="cp-n">×${n}</span>` : ''}</div>`
          : `<div class="cp-slot is-miss"><div class="cp-ghost">${FIN[f][1]}<small>${FIN[f][0]}</small></div></div>`; }).join('')}</div></div>`; }).join('');
  }
  return tabs + `<div class="cp-grid">${set.members.map((id) => { const b = bestOf(id);
    if (!b.best) { const m = X.member(id); return `<div class="cp-slot is-miss"><div class="cp-ghost"><span data-noloc>${esc(X.nick(m))}</span><small>${String(set.members.indexOf(id) + 1).padStart(3, '0')}</small></div></div>`; }
    const k = `${set.id}:${id}:${b.best}`;
    return `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${b.n > 1 ? `<span class="cp-n">×${b.n}</span>` : ''}</div>`; }).join('')}</div>`;
}
function drawTrades() {
  const offers = me.offers || [];
  return `<p class="cp-note is-top">${T('แตะการ์ดในอัลบั้ม แล้วเลือก "แลก" หรือ "ให้เพื่อน" จะได้ลิงก์ไปส่งให้เพื่อน ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน', 'Tap a card in your album and pick Trade or Gift: you get a link to send. One use, within 7 days.')}</p>
    ${offers.length ? offers.map((o) => `<div class="cp-offer"><div class="cp-offer-row"><span>${T('ให้', 'Give')}</span>${o.give.map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}
      ${o.want.length ? `<span>${T('แลกกับ', 'For')}</span>${o.want.map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}` : `<span class="cp-gift">🎁 ${T('ให้ฟรี', 'A gift')}</span>`}</div>
      <div class="cp-offer-go"><button class="cp-btn" data-cp="share" data-c="${o.c}">${T('ส่งลิงก์', 'Send link')}</button><button class="cp-btn is-quiet" data-cp="cancel" data-c="${o.c}">${T('ยกเลิก', 'Cancel')}</button></div></div>`).join('')
      : `<p class="cp-empty">${T('ยังไม่มีข้อเสนอที่เปิดอยู่', 'No open offers')}</p>`}`;
}

/* ---------- overlays ---------- */
function sheet(html, cls = '') {
  closeSheet();
  const el = document.createElement('div'); el.className = 'cp-ov ' + cls; el.innerHTML = `<div class="cp-dim" data-cp="close"></div><div class="cp-sheet">${html}</div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('is-on'));
  document.documentElement.classList.add('cp-locked');
  return el;
}
function closeSheet() { document.querySelectorAll('.cp-ov').forEach((o) => o.remove()); document.documentElement.classList.remove('cp-locked'); }

function openCard(k) {
  const { id, f, s } = parse(k), n = me.album[k] || 0;
  const el = sheet(`<div class="cp-big"><div class="cp-flip" data-cp="flip">${cardHtml(k)}${cardBack(id)}</div></div>
    <p class="cp-hint">${T('แตะการ์ดเพื่อพลิก · มีอยู่', 'Tap to turn it over · You have')} ${n} ${T('ใบ', '')}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="trade" data-k="${k}">${T('แลกกับการ์ดอื่น', 'Trade it')}</button>
    <button class="cp-btn is-quiet" data-cp="gift" data-k="${k}">${T('ให้เพื่อน', 'Gift it')}</button>
    <button class="cp-btn is-quiet" data-cp="member" data-id="${id}">${T('ดูหน้าเมมเบอร์', 'Her page')}</button></div>`, 'is-card');
  tiltOn(el.querySelector('.cp-flip'));
}
function tiltOn(box) {
  if (!box || RM) return;
  box.addEventListener('pointermove', (e) => {
    const r = box.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    box.style.setProperty('--ry', ((px - .5) * 22).toFixed(1) + 'deg'); box.style.setProperty('--rx', (-(py - .5) * 22).toFixed(1) + 'deg');
    box.style.setProperty('--hx', (px * 100).toFixed(0) + '%'); box.style.setProperty('--hy', (py * 100).toFixed(0) + '%');
  });
  box.addEventListener('pointerleave', () => { box.style.setProperty('--rx', '0deg'); box.style.setProperty('--ry', '0deg'); });
}

/* trade: the card to give, then what is wanted for it (any member, any finish) */
function openTrade(k) {
  const set = data.series[data.series.length - 1];
  const el = sheet(`<h2 class="cp-sh">${T('แลกการ์ดใบนี้', 'Trade this card')}</h2><div class="cp-offer-row is-center"><div class="cp-mini">${cardHtml(k)}</div><span>→</span><div class="cp-mini cp-want-slot"><div class="cp-ghost">?</div></div></div>
    <p class="cp-hint">${T('อยากได้การ์ดของใคร แบบไหน?', 'Whose card do you want, which finish?')}</p>
    <div class="cp-fins">${['c', 'h', 'g'].map((f, i) => `<button class="${i ? '' : 'is-on'}" data-cp="wfin" data-f="${f}">${FIN[f][1]} ${FIN[f][0]}</button>`).join('')}</div>
    <input class="cp-find" type="search" placeholder="${T('ค้นชื่อเมมเบอร์', 'Find a member')}" data-cp-find>
    <div class="cp-pick">${set.members.map((id) => { const m = X.member(id); return `<button data-cp="wmem" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" loading="lazy"><span data-noloc>${esc(X.nick(m))}</span></button>`; }).join('')}</div>
    <div class="cp-acts"><button class="cp-btn" data-cp="mktrade" data-k="${k}" disabled>${T('สร้างลิงก์แลก', 'Make the link')}</button></div>`, 'is-trade');
  el.dataset.f = 'c';
  el.querySelector('[data-cp-find]').addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase();
    el.querySelectorAll('[data-cp="wmem"]').forEach((b) => { const m = X.member(b.dataset.id); b.hidden = !!q && !(`${X.nick(m)} ${m.nameTh || ''}`.toLowerCase().includes(q)); }); });
}
async function makeOffer(give, want) {
  try {
    const r = await api('/trade/new', { give: [give], want: want ? [want] : [] });
    me = await api('/me'); closeSheet(); view = 'trade'; draw(); shareLink(r.code, !want);
  } catch (e) { X.toast(e.message === 'busy' ? T('เปิดข้อเสนอได้สูงสุด 5 อัน และวันละ 10 ครั้ง', 'At most 5 open offers, 10 a day') : T('สร้างไม่ได้ ลองใหม่อีกครั้ง', 'Could not make it, try again')); }
}
function linkOf(c) { return `${location.origin}/cards/trade/${c}`; }
async function shareLink(c, gift) {
  const url = linkOf(c), text = gift ? T('ฉันมีการ์ดเมมเบอร์จะให้ 🎁 กดรับได้เลย', 'A member card for you 🎁') : T('มาแลกการ์ดเมมเบอร์กัน', "Let's trade member cards");
  try { if (navigator.share) { await navigator.share({ title: '48thDb', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); X.toast(T('คัดลอกลิงก์แล้ว', 'Link copied')); } catch (e) { prompt(T('คัดลอกลิงก์นี้', 'Copy this link'), url); }
}

/* someone's link: what is offered, and accept */
async function openOffer(c) {
  let o;
  try { o = await api('/trade?c=' + encodeURIComponent(c)); }
  catch (e) { sheet(`<h2 class="cp-sh">${T('ลิงก์นี้ใช้ไม่ได้แล้ว', 'This link has gone')}</h2><p class="cp-hint">${T('อาจมีคนรับไปแล้ว ถูกยกเลิก หรือเกิน 7 วัน', 'Taken, cancelled, or older than 7 days')}</p><div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`); X.clearTrade(); return; }
  const gift = !o.want.length;
  sheet(`<h2 class="cp-sh">${gift ? T('มีคนให้การ์ดคุณ 🎁', 'A card for you 🎁') : T('มีคนขอแลกการ์ด', 'A trade for you')}</h2>
    <div class="cp-offer-row is-center"><div><small>${T('คุณจะได้', 'You get')}</small>${o.give.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>
    ${gift ? '' : `<span>⇄</span><div><small>${T('คุณให้', 'You give')}</small>${o.want.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>`}</div>
    ${o.mine ? `<p class="cp-hint">${T('นี่คือลิงก์ของคุณเอง ส่งให้เพื่อนเพื่อให้เขากดรับ', 'This is your own link: send it to a friend')}</p>`
      : !o.still ? `<p class="cp-hint">${T('เจ้าของลิงก์ไม่มีการ์ดใบนี้แล้ว', 'They no longer have this card')}</p>`
      : !o.can ? `<p class="cp-hint">${T('คุณยังไม่มีการ์ดที่เขาขอ', "You don't have the card they asked for")}</p>` : ''}
    <div class="cp-acts">${!o.mine && o.still && o.can ? `<button class="cp-btn" data-cp="accept" data-c="${esc(c)}">${gift ? T('รับการ์ด', 'Take it') : T('ตกลงแลก', 'Trade')}</button>` : ''}
    <button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`);
}

/* ---------- opening a pack ----------
 * The owner, 18 Dec 2026 ("ไม่สวยเลย", after a clip of holo card packs): a real foil pack that catches the light as it
 * tilts; a rip that follows the finger along the top with a ragged edge; a rainbow and confetti that pour out of the
 * opening; the five cards dealt face down, then turned one by one, a Holo or Gold with a burst of light. */
const PW = 210, PH = 300, TEAR_Y = 38, SLICE = 10;
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
/* the foil: one picture for the pack and every strip of its top, so the rip lines up. Crinkles from noise lit from one
   side, crimped seals top and bottom, darker sides where the pack bends away, a soft bulge in the middle. */
function foilUrl(a, b) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">
<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>
<filter id="c" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.034" numOctaves="4" seed="11" result="n"/>
<feDiffuseLighting in="n" surfaceScale="3.2" lighting-color="#fff" result="l"><feDistantLight azimuth="230" elevation="48"/></feDiffuseLighting>
<feComponentTransfer in="l" result="k"><feFuncA type="linear" slope="0" intercept=".55"/></feComponentTransfer><feBlend in="k" in2="SourceGraphic" mode="soft-light"/></filter>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".13" stop-color="#000" stop-opacity="0"/><stop offset=".87" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
<radialGradient id="p" cx=".5" cy=".46" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2=".35"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<pattern id="r" width="3" height="10" patternUnits="userSpaceOnUse"><rect width="1" height="10" fill="#fff" fill-opacity=".3"/><rect x="1.5" width="1" height="10" fill="#000" fill-opacity=".2"/></pattern>
<filter id="f"><feGaussianBlur stdDeviation="1.4"/></filter></defs>
<rect width="${PW}" height="${PH}" fill="url(#b)" filter="url(#c)"/>
<g filter="url(#f)" fill="none" stroke-linecap="round"><path d="M-10 92 L220 64" stroke="#fff" stroke-opacity=".16" stroke-width="3"/><path d="M-10 96 L220 68" stroke="#000" stroke-opacity=".12" stroke-width="3"/>
<path d="M30 310 L170 20" stroke="#fff" stroke-opacity=".1" stroke-width="5"/><path d="M-10 232 L220 250" stroke="#000" stroke-opacity=".12" stroke-width="3"/><path d="M-10 228 L220 246" stroke="#fff" stroke-opacity=".12" stroke-width="2"/></g>
<rect width="${PW}" height="${PH}" fill="url(#p)"/><rect width="${PW}" height="${PH}" fill="url(#g)"/><rect width="${PW}" height="${PH}" fill="url(#s)"/>
<rect width="${PW}" height="26" fill="url(#r)"/><rect width="${PW}" height="26" fill="#000" fill-opacity=".1"/><rect y="26" width="${PW}" height="1.5" fill="#fff" fill-opacity=".35"/>
<rect y="${PH - 20}" width="${PW}" height="20" fill="url(#r)"/><rect y="${PH - 20}" width="${PW}" height="20" fill="#000" fill-opacity=".14"/><rect y="${PH - 21.5}" width="${PW}" height="1.5" fill="#fff" fill-opacity=".3"/>
</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\n/g, ''))}")`;
}
/* the rip's line, drawn anew for every pack: a point every 5px, never quite straight */
function tearLine() {
  const pts = []; let y = TEAR_Y;
  for (let x = 0; x <= PW; x += 5) { y = Math.max(TEAR_Y - 4, Math.min(TEAR_Y + 4, y + (Math.random() - .5) * 4.5)); pts.push([x, +(y + (x / 5 % 2 ? 1.6 : -1.6)).toFixed(1)]); }
  return pts;
}
const crimp = (x0, x1) => { const out = []; for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) out.push([x, x % 10 ? 5 : 0]); return out; };
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${(+x).toFixed(1)}px ${(+y).toFixed(1)}px`).join(',')})`;
function packHtml(kind) {
  const [a, b] = PACK_COLORS[kind], label = { day: T('ซองประจำวัน', 'DAILY'), ch: T('ภารกิจ', 'CHALLENGE'), cat: T('เลี้ยงแมว', 'CAT CARE'), ck: T('เช็กอิน', 'CHECK-IN') }[kind];
  const line = tearLine(), foil = foilUrl(a, b), set = data.series[data.series.length - 1];
  const bottom = []; for (let x = PW; x >= 0; x -= 5) bottom.push([x, PH - (x % 10 ? 5 : 0)]);
  const body = poly([...line, ...bottom]);
  const slices = [];
  for (let x0 = 0; x0 < PW; x0 += SLICE) {
    const x1 = Math.min(PW, x0 + SLICE), over = x1 < PW ? .7 : 0;   // a hair's overlap, so no seam shows before the rip
    const top = crimp(x0, x1).map(([x, y]) => [x - x0, y]), bot = line.filter(([x]) => x >= x0 && x <= x1).map(([x, y]) => [x - x0, y]).reverse();
    const pts = [[0, top[0] ? top[0][1] : 0], ...top, [x1 - x0 + over, top[top.length - 1][1]], [x1 - x0 + over, bot[0][1]], ...bot];
    slices.push(`<i class="cp-sl" style="left:${x0}px;width:${x1 - x0 + 1}px;background-position:${-x0}px 0;clip-path:${poly(pts)};--c:${x0 + (x1 - x0) / 2}"></i>`);
  }
  return `<div class="cp-stage" style="--pw:${PW}px;--ph:${PH}px;--ty:${TEAR_Y}px">
    <div class="cp-pack is-float" style="--p1:${a};--p2:${b};--foil:${foil.replace(/"/g, "'")}"><i class="cp-pshadow"></i>
      <div class="cp-pk3">
        <div class="cp-body" style="clip-path:${body}">
          <div class="cp-art"><em>${esc(label)}</em>
            <div class="cp-emb"><b>48</b><small>th</small><span class="cp-spk is-a">✦</span><span class="cp-spk is-b">✦</span><span class="cp-spk is-c">✧</span></div>
            <strong>MEMBER CARDS</strong><i>${esc(set.name)} · 5 CARDS</i></div>
          <i class="cp-glare"></i><i class="cp-holo"></i></div>
        <i class="cp-leak"></i>
        <div class="cp-flap">${slices.join('')}</div>
        <i class="cp-guide"></i>
      </div>
      <div class="cp-tear-zone" aria-label="${T('ลากเพื่อฉีกซอง', 'Drag to tear it open')}"></div></div>
    <div class="cp-cards"></div></div>
    <canvas class="cp-fx"></canvas>
    <p class="cp-hint cp-tear-hint">${T('ลากนิ้วไปตามขอบบนเพื่อฉีกซอง', 'Drag along the top edge to tear it open')}</p>
    <p class="cp-hint cp-turn-hint" hidden>${T('แตะการ์ดเพื่อเปิดทีละใบ', 'Tap a card to turn it over')}</p>
    <div class="cp-acts cp-all" hidden><button class="cp-btn is-quiet" data-cp="turn-all">${T('เปิดที่เหลือทั้งหมด', 'Turn the rest over')}</button></div>
    <div class="cp-acts cp-after" hidden><button class="cp-btn is-gold" data-cp="share-gold" hidden>${T('แชร์การ์ด Gold', 'Share the Gold')}</button><button class="cp-btn" data-cp="close-pack">${T('เก็บเข้าอัลบั้ม', 'Into the album')}</button></div>
    <button class="cp-snd" data-cp="sound" aria-label="${T('เปิดหรือปิดเสียง', 'Sound on or off')}" aria-pressed="${SND.on}">${sndIcon()}</button>`;
}

/* light and paper flying about: one canvas over the screen, one loop while anything is left */
function fxOf(el) {
  if (el._fx) return el._fx;
  const cv = el.querySelector('.cp-fx'), cx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const cr = cv.getBoundingClientRect(), W = innerWidth, H = innerHeight; cv.width = cr.width * dpr; cv.height = cr.height * dpr; cx.setTransform(dpr, 0, 0, dpr, -cr.left * dpr, -cr.top * dpr);
  const glow = Array.from({ length: 24 }, (_, i) => {   // soft round lights, one a hue, drawn once
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `hsla(${i * 15},100%,78%,1)`); r.addColorStop(.35, `hsla(${i * 15},100%,62%,.55)`); r.addColorStop(1, `hsla(${i * 15},100%,55%,0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; });
  let ps = [], run = false, last = 0;
  const loop = (t) => {
    const dt = Math.min(2.5, last ? (t - last) / 16.7 : 1); last = t;
    cx.clearRect(cr.left, cr.top, cr.width, cr.height);
    ps = ps.filter((p) => p.age < p.life && p.y < H + 40);
    for (const p of ps) {
      p.age += dt; const k = p.age / p.life;
      if (p.kind === 'mist') {
        p.vy *= Math.pow(.985, dt); p.x += (p.vx + Math.sin(p.age * .09 + p.ph) * .9) * dt; p.y += p.vy * dt;
        cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.15)) * p.a;
        const s = p.s * (1 + k * 1.6); cx.drawImage(glow[p.h], p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'spark') {
        p.vx *= Math.pow(.93, dt); p.vy = p.vy * Math.pow(.93, dt) + .05 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 1 - k; star(p.x, p.y, p.s * (1 - k * .5), p.c);
      } else {   // a scrap of paper: up, slowing, then fluttering down
        p.vy += .2 * dt; p.vx *= Math.pow(.975, dt); p.vy *= Math.pow(.975, dt); p.x += (p.vx + Math.sin(p.age * .12 + p.ph) * .6) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = Math.min(1, (1 - k) * 3);
        const fl = Math.cos(p.age * p.fs + p.ph);
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, fl);
        cx.fillStyle = p.foil ? `hsl(${p.hue},${p.sat}%,${55 + 35 * Math.abs(fl)}%)` : p.c;
        if (p.shape === 0) cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        else if (p.shape === 1) { cx.beginPath(); cx.arc(0, 0, p.h * .7, 0, 7); cx.fill(); }
        else cx.fillRect(-p.w, -1.2, p.w * 2, 2.4);
        cx.restore();
      }
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    if (ps.length && cv.isConnected) requestAnimationFrame(loop); else { run = false; last = 0; cx.clearRect(cr.left, cr.top, cr.width, cr.height); }
  };
  function star(x, y, s, c) {
    cx.fillStyle = c; cx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; cx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    cx.fill();
  }
  const add = (list) => { ps.push(...list); if (!run) { run = true; requestAnimationFrame(loop); } };
  return (el._fx = { add, W, H });
}
const CONF = ['#ff4f7b', '#ff9a3c', '#ffd23f', '#5be37d', '#3fc5ff', '#7b6bff', '#c45bff', '#ffffff'];
/* the opening pours: a rainbow of light rising and drifting (left to right, red to violet), then the confetti */
function pour(el) {
  if (RM) return;
  const fx = fxOf(el), r = el.querySelector('.cp-pk3').getBoundingClientRect(), y0 = r.top + TEAR_Y, x0 = r.left + 8, w = r.width - 16;
  let n = 0;
  const tick = () => {
    const mist = [];
    for (let i = 0; i < 7; i++) { const u = Math.random();
      mist.push({ kind: 'mist', x: x0 + u * w, y: y0 + 4, vx: (u - .5) * 1.6, vy: -(2.6 + Math.random() * 2.6), s: 34 + Math.random() * 30, h: Math.min(23, Math.floor((u * 270 + n * 2) / 15) % 24),
        a: .16 + Math.random() * .1, ph: Math.random() * 6, age: 0, life: 70 + Math.random() * 40 }); }
    if (n < 26) for (let i = 0; i < (n < 6 ? 9 : 3); i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.5, v = 7 + Math.random() * 7, sh = Math.random();
      mist.push({ kind: 'paper', x: x0 + w * (.2 + Math.random() * .6), y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 3, shape: sh < .62 ? 0 : sh < .8 ? 1 : 2, c: CONF[Math.floor(Math.random() * CONF.length)],
        foil: Math.random() < .3, hue: Math.random() < .5 ? 45 : 300, sat: Math.random() < .5 ? 90 : 20, fs: .15 + Math.random() * .2, ph: Math.random() * 6, age: 0, life: 200 }); }
    if (n % 3 === 0) mist.push({ kind: 'spark', x: x0 + Math.random() * w, y: y0, vx: (Math.random() - .5) * 3, vy: -3 - Math.random() * 4, s: 5 + Math.random() * 5, c: '#fff', age: 0, life: 45 });
    fx.add(mist);
    if (++n < 46 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function openPack(kind, e) {
  if (busy) return; busy = true;
  let res;
  const body = { kind };
  if (kind === 'ck') body.e = e;
  if (kind === 'cat') body.days = catStreak(X.catDays()).slice(-5);
  const el = sheet(packHtml(kind), 'is-pack');
  el.appendChild(el.querySelector('.cp-fx'));   // the sheet slides in with translate, which would hold a fixed canvas inside it
  { const [r, g, b] = hexRgb(PACK_COLORS[kind][0]); el.style.setProperty('--glow', `rgba(${r},${g},${b},.5)`); }
  const pack = el.querySelector('.cp-pack'), k3 = el.querySelector('.cp-pk3'), zone = el.querySelector('.cp-tear-zone'), flap = el.querySelector('.cp-flap');
  const sls = [...flap.children].map((s) => ({ s, c: +s.style.getPropertyValue('--c'), a: 0 })), leak = el.querySelector('.cp-leak');
  let fetched = null;   // asked only once the pack is torn: closing it unopened keeps it
  let down = null, dir = 0, front = 0, torn = false, over = null, shake = 0, lastSl = 0;
  let rx = 0, ry = 0;
  /* the tilt: follows the finger or the mouse over the pack, and sways by itself when left alone */
  const t0 = performance.now();
  const frame = (t) => {
    if (!el.isConnected) return;
    const idle = (t - t0) / 1000;
    let tx = Math.sin(idle * .9) * 7, ty = Math.sin(idle * 1.3 + 1) * 11;
    if (over) { tx = over[1]; ty = over[0]; }
    if (down || front > 0) { tx = 0; ty = 0; }
    rx += (tx - rx) * .12; ry += (ty - ry) * .12;
    shake *= .8;
    k3.style.transform = `translate(${(Math.random() - .5) * shake}px, ${(Math.random() - .5) * shake}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    k3.style.setProperty('--mx', (50 + ry * 3.2).toFixed(1) + '%'); k3.style.setProperty('--my', (50 - rx * 3.2).toFixed(1) + '%');
    /* the strips behind the finger lift and curl back; a jump races along rather than pops */
    let moving = false;
    for (const q of sls) {
      const behind = dir > 0 ? front - q.c : dir < 0 ? q.c - (PW - front) : -1, target = behind > 0 ? Math.min(1, behind / 70) : 0;
      if (q.a !== target) { q.a += Math.max(-.08, Math.min(.16, target - q.a)); if (Math.abs(q.a - target) < .01) q.a = target; moving = true;
        const d = q.a, dd = dir || 1;
        q.s.style.transform = d ? `translate(${(dd * -d * 6).toFixed(1)}px, ${(-d * 26).toFixed(1)}px) rotate(${(dd * -d * 24).toFixed(1)}deg)` : ''; q.s.classList.toggle('is-up', d > 0); }
    }
    if (!torn || moving || Math.abs(rx) + Math.abs(ry) > .05) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  pack.addEventListener('pointermove', (ev) => { if (down || ev.pointerType === 'touch' && !ev.isPrimary) return;
    const r = pack.getBoundingClientRect(); over = [((ev.clientX - r.left) / r.width - .5) * 26, -((ev.clientY - r.top) / r.height - .5) * 20]; });
  pack.addEventListener('pointerleave', () => { over = null; });
  const done = async () => {
    await fetched;
    if (res.error) { closeSheet(); busy = false; X.toast(T('เปิดซองไม่ได้ ลองใหม่อีกครั้ง', "Couldn't open it, try again")); me = await api('/me').catch(() => me); draw(); return; }
    reveal(el, res.cards); me.album = res.album; me.packs = { ...res.packs, ckOk: me.packs.ckOk }; X.badge(me.packs); busy = false;
  };
  const finish = () => {
    torn = true; down = null;
    fetched = api('/open', body).then((r) => { res = r; }).catch((err) => { res = { error: err }; });
    flap.style.setProperty('--d', dir || 1); flap.classList.add('is-off'); pack.classList.add('is-open'); el.querySelector('.cp-tear-hint').hidden = true;
    if (navigator.vibrate) navigator.vibrate([8, 30, 18]);
    SND.rip(); pour(el);
    setTimeout(done, RM ? 0 : 900);
  };
  zone.addEventListener('pointerdown', (ev) => { if (torn) return; ev.preventDefault();
    const r = pack.getBoundingClientRect(); down = { x: ev.clientX - r.left, left: r.left }; zone.setPointerCapture(ev.pointerId);
    pack.classList.add('is-held'); over = null; SND.wake(); });
  zone.addEventListener('pointermove', (ev) => { if (!down || torn) return;
    const fx = Math.max(0, Math.min(PW, ev.clientX - down.left));
    if (!dir) { if (Math.abs(fx - down.x) < 6) return; dir = fx > down.x ? 1 : -1; }
    const reach = dir > 0 ? fx : PW - fx;
    if (reach > front) { front = reach;
      const n = Math.floor(front / SLICE); if (n > lastSl) { lastSl = n; shake = 2.2; SND.tick(); if (navigator.vibrate) navigator.vibrate(4); }
      leak.style.setProperty('--w', front + 'px'); leak.style.setProperty('--x', (dir > 0 ? 0 : PW - front) + 'px'); leak.classList.add('is-on');
      if (front >= PW - 6) finish(); } });
  const up = () => { if (!down) return; down = null; if (!torn && !front) pack.classList.remove('is-held'); };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
}

/* the five cards: up out of the opening face down, spread out, then the person turns each one with a tap */
function reveal(el, cards) {
  const box = el.querySelector('.cp-cards'), pack = el.querySelector('.cp-pack');
  const list = cards.map((c) => ({ ...c, f: parse(c.k).f }));
  el._golds = list.filter((c) => c.f === 'g').map((c) => c.k);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }   // where a card lies says nothing about it
  box.innerHTML = list.map((c) => `<div class="cp-deal is-${c.f}" data-cp="turn">${c.f !== 'c' ? `<i class="cp-rays"></i>` : ''}<div class="cp-turn">
    <div class="cp-fc">${cardHtml(c.k)}${(me.album[c.k] || 0) <= 1 ? `<span class="cp-new">NEW</span>` : ''}</div>
    <div class="cp-cb"><span class="cp-cb-t">MEMBER CARDS</span><i class="cp-cb-m"></i><span class="cp-cb-u">48thdb.com</span></div></div></div>`).join('');
  const ds = [...box.children], W = innerWidth, cw = W < 640 ? Math.min(118, (W - 48) / 3) : 150, chh = cw * 1.42;
  box.style.setProperty('--cw', cw + 'px');
  ds.forEach((d, i) => { const r = list[i].f; if (r === 'h') d.querySelector('.cp-rays').style.background = `conic-gradient(${Array.from({ length: 24 }, (_, k) =>
    `hsla(${k * 15},100%,70%,.95) ${k * 15}deg ${k * 15 + 4}deg, transparent ${k * 15 + 4}deg ${k * 15 + 15}deg`).join(',')})`; });
  const place = (i) => { if (W < 640) { const row = i < 3 ? 0 : 1, col = row ? i - 3 : i, n = row ? 2 : 3; return [(col - (n - 1) / 2) * (cw + 10), (row ? .5 : -.5) * (chh + 12) - 16]; }
    return [(i - 2) * (cw + 18), (i - 2) * (i - 2) * 6 - 20]; };
  const tilt = [-2, 1, 2, -1.5, 1.5];
  if (RM) {
    pack.classList.add('is-gone'); box.classList.add('is-front');
    ds.forEach((d, i) => { const [x, y] = place(i); d.style.transform = `translate(${x}px, ${y}px)`; d.classList.add('is-up'); });
    allUp(el, 0); return;
  }
  const ready = () => { box.classList.add('is-tap'); el._turnQ = ds; const h = el.querySelector('.cp-turn-hint'); if (h) h.hidden = false;
    const all = el.querySelector('.cp-all'); if (all) all.hidden = false; };
  const inY = -PH / 2 + TEAR_Y + chh / 2 + 8, outY = -PH / 2 + TEAR_Y - chh / 2 + 18;
  ds.forEach((d) => { d.style.transition = 'none'; d.style.transform = `translate(0, ${inY}px)`; });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ds.forEach((d, i) => { d.style.transition = `transform .6s cubic-bezier(.2,.9,.3,1) ${i * 110}ms`; d.style.transform = `translate(${(i - 2) * 7}px, ${outY - i * 3}px) rotate(${(i - 2) * 3}deg)`; });
    setTimeout(() => {
      box.classList.add('is-front'); pack.classList.add('is-gone');
      ds.forEach((d, i) => { const [x, y] = place(i); d.style.transition = `transform .7s cubic-bezier(.2,1.15,.35,1) ${i * 60}ms, scale .18s ease`; d.style.transform = `translate(${x}px, ${y}px) rotate(${tilt[i]}deg)`; });
      setTimeout(ready, 750);
    }, 1050);
  }));
}
function turnOne(el, d) {
  if (d.classList.contains('is-up') || d.classList.contains('is-turning') || d.classList.contains('is-tell')) return;
  const f = [...d.classList].find((c) => /^is-[chg]$/.test(c)).slice(3);
  if (f === 'c') { flip(el, d, f); return; }
  d.classList.add('is-tell');   // a rare one gives itself away as it is touched: a glow round its back and a little shake
  SND.tell(f); if (navigator.vibrate) navigator.vibrate(8);
  setTimeout(() => flip(el, d, f), 750);
}
function flip(el, d, f) {
  d.classList.remove('is-tell'); d.classList.add('is-turning', 'is-up'); SND.swish();
  const left = (el._turnQ || []).filter((x) => !x.classList.contains('is-up')).length;
  if (!left) allUp(el, f === 'c' ? 600 : 1100);
  if (f === 'c') return;
  setTimeout(() => {   // halfway round: the light bursts out behind it
    d.classList.add('is-burst');
    const r = d.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, fx = fxOf(el), ps = [];
    for (let i = 0; i < (f === 'g' ? 34 : 28); i++) { const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 6;
      ps.push({ kind: 'spark', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 4 + Math.random() * 7, c: f === 'g' ? (i % 3 ? '#ffd75e' : '#fff6d0') : `hsl(${Math.random() * 360},100%,75%)`, age: 0, life: 55 + Math.random() * 25 }); }
    fx.add(ps); SND.chime(f);
    if (navigator.vibrate) navigator.vibrate(f === 'g' ? [20, 40, 30] : 18);
  }, 260);
}

/* every card is face up: the hints go, the picture of any Gold is made ready (so the share menu opens at once on a tap),
   and the buttons come up */
function allUp(el, wait) {
  const h = el.querySelector('.cp-turn-hint'), all = el.querySelector('.cp-all'); if (h) h.hidden = true; if (all) all.hidden = true;
  if (el._golds && el._golds.length && !el._gold) el._gold = goldShot(el._golds).then((f) => (el._goldFile = f)).catch(() => null);
  setTimeout(() => { if (!el.isConnected) return; const a = el.querySelector('.cp-after'); if (!a) return; a.hidden = false;
    const sb = a.querySelector('[data-cp="share-gold"]'); if (sb && el._gold) el._gold.then((f) => { if (f && el.isConnected) sb.hidden = false; }); }, wait);
}
/* turns the cards still face down, one after another; a rare one still gives itself away first */
function turnAll(el) {
  const rest = (el._turnQ || []).filter((d) => !d.classList.contains('is-up') && !d.classList.contains('is-turning') && !d.classList.contains('is-tell'));
  const all = el.querySelector('.cp-all'); if (all) all.hidden = true;
  rest.forEach((d, i) => setTimeout(() => { if (el.isConnected) turnOne(el, d); }, i * 260));
}

/* ---------- the daily challenge ---------- */
async function play() {
  let q;
  try { q = await api('/ch/start', {}); }
  catch (e) { me = await api('/me').catch(() => me); draw(); X.toast(T('วันนี้เล่นไปแล้ว', 'Already played today')); return; }
  ch = { q, lives: 1 };
  showQ();
}
function showQ() {
  const q = ch.q, en = X.en, title = q.type === 'order' ? (en ? q.q.qEn : q.q.q) : (en ? q.q.qEn : q.q.q);
  const head = `<div class="cp-ch-h"><span>${q.i + 1} / ${q.n}</span><div class="cp-timer"><i style="animation-duration:${(q.left || q.limit * 1000)}ms"></i></div></div><h2 class="cp-sh">${esc(title)}</h2>`;
  let body;
  if (q.type === 'order') {
    body = `<p class="cp-hint">${T('แตะตามลำดับ แตะซ้ำเพื่อเอาออก', 'Tap them in order; tap again to take one out')}</p><div class="cp-ord">${q.q.items.map((id) => { const m = X.member(id);
      return `<button data-cp="ord" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" ><span data-noloc>${esc(X.nick(m))}</span><b class="cp-ord-n"></b></button>`; }).join('')}</div>
      <div class="cp-acts"><button class="cp-btn" data-cp="ordok" disabled>${T('ส่งคำตอบ', 'Answer')}</button></div>`;
  } else {
    const opt = (o, i) => o.m ? (() => { const m = X.member(o.m); return `<button data-cp="ans" data-a="${i}"><img src="${esc(X.photoSm(m))}" alt=""><span data-noloc>${esc(X.nick(m))}</span></button>`; })()
      : `<button data-cp="ans" data-a="${i}" class="is-text"><span>${esc(en && o.tEn ? o.tEn : o.t)}</span></button>`;
    body = (q.type === 'photo' ? `<div class="cp-zoom" style="--zx:${(q.q.zoom.x * 100).toFixed(0)}%;--zy:${(q.q.zoom.y * 100).toFixed(0)}%;--dur:${q.limit * 1000}ms"><img src="${X.api}/cards/img?t=${esc(q.q.img)}" alt="${T('รูปที่ต้องทาย', 'The photo to guess')}"></div>` : '')
      + `<div class="cp-opts${q.q.opts[0].m ? ' is-faces' : ''}">${q.q.opts.map(opt).join('')}</div>`;
  }
  sheet(head + body, 'is-ch');
  ch.order = [];
  clearTimeout(ch.to); ch.to = setTimeout(() => answer(q.type === 'order' ? ch.order : -1), (q.left || q.limit * 1000) + 400);
}
async function answer(a) {
  clearTimeout(ch.to);
  document.querySelectorAll('.cp-ov [data-cp="ans"], .cp-ov [data-cp="ord"], .cp-ov [data-cp="ordok"]').forEach((b) => { b.disabled = true; });
  let r;
  try { r = await api('/ch/answer', { a }); } catch (e) { r = { ok: false }; }
  if (r.ok && r.next) { const b = document.querySelector(`.cp-ov [data-a="${a}"]`); if (b) b.classList.add('is-good'); setTimeout(() => { ch.q = r.next; showQ(); }, 450); return; }
  if (r.ok && r.passed) {
    sheet(`<h2 class="cp-sh">${T('ผ่านครบทุกข้อ! 🎉', 'Every one right! 🎉')}</h2><p class="cp-hint">${T('ได้ 1 ซอง เปิดได้เลย', 'You won a pack')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="open" data-kind="ch">${T('เปิดซอง', 'Open it')}</button></div>`);
    me = await api('/me').catch(() => me); X.badge(me.packs); draw(); return;
  }
  const q = ch.q;
  if (q.type !== 'order' && r.right != null) { const good = document.querySelector(`.cp-ov [data-a="${r.right}"]`), bad = document.querySelector(`.cp-ov [data-a="${a}"]`); if (good) good.classList.add('is-good'); if (bad && bad !== good) bad.classList.add('is-bad'); }
  setTimeout(() => {
    const right = q.type === 'order' && r.right ? `<div class="cp-ord is-right">${r.right.map((id, i) => { const m = X.member(id); return `<span><b>${i + 1}</b><img src="${esc(X.photoSm(m))}" alt=""><em data-noloc>${esc(X.nick(m))}</em></span>`; }).join('')}</div>` : '';
    sheet(`<h2 class="cp-sh">${r.late ? T('หมดเวลา', "Time's up") : T('ยังไม่ถูก', 'Not quite')}</h2>${right}<p class="cp-hint">${T('วันนี้ยังไม่ได้ซองจากภารกิจ พรุ่งนี้มาลองใหม่นะ', 'No challenge pack today. Try again tomorrow!')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`);
    api('/me').then((m) => { me = m; X.badge(me.packs); draw(); }).catch(() => {});
  }, q.type === 'order' ? 0 : 1100);
}

/* ---------- events ---------- */
function onClick(e) {
  const b = e.target.closest('[data-cp]'); if (!b) return;
  const a = b.dataset.cp;
  if (a === 'signin') return X.signIn();
  if (a === 'tab') { view = b.dataset.v; draw(); return; }
  if (a === 'atab') { albumTab = b.dataset.v; draw(); return; }
  if (a === 'open') { closeSheet(); openPack(b.dataset.kind, b.dataset.e); return; }
  if (a === 'play') { play(); return; }
  if (a === 'card') { openCard(b.dataset.k); return; }
  if (a === 'flip') { b.classList.toggle('is-back'); return; }
  if (a === 'turn') { const ov = b.closest('.cp-ov'); SND.wake(); if (ov && ov._turnQ) turnOne(ov, b); return; }
  if (a === 'turn-all') { const ov = b.closest('.cp-ov'); SND.wake(); if (ov) turnAll(ov); return; }
  if (a === 'share-gold') { const ov = b.closest('.cp-ov'); if (ov) shareGold(ov, b); return; }
  if (a === 'sound') { SND.set(!SND.on); b.innerHTML = sndIcon(); b.setAttribute('aria-pressed', SND.on); return; }
  if (a === 'close') { closeSheet(); X.clearTrade(); return; }
  if (a === 'close-pack') { closeSheet(); view = 'album'; draw(); return; }
  if (a === 'member') { closeSheet(); X.openMember(b.dataset.id); return; }
  if (a === 'gift') { if (confirm(T('ให้การ์ดใบนี้กับเพื่อน? ได้ลิงก์ไปส่ง เพื่อนกดรับแล้วการ์ดจะย้ายไป', 'Gift this card? You get a link; it moves when your friend takes it.'))) makeOffer(b.dataset.k, null); return; }
  if (a === 'trade') { openTrade(b.dataset.k); return; }
  if (a === 'wfin' || a === 'wmem') {
    const ov = b.closest('.cp-ov');
    if (a === 'wfin') { ov.dataset.f = b.dataset.f; ov.querySelectorAll('[data-cp="wfin"]').forEach((x) => x.classList.toggle('is-on', x === b)); }
    else { ov.dataset.m = b.dataset.id; ov.querySelectorAll('[data-cp="wmem"]').forEach((x) => x.classList.toggle('is-on', x === b)); }
    if (ov.dataset.m) { const k = `${data.series[data.series.length - 1].id}:${ov.dataset.m}:${ov.dataset.f}`; ov.dataset.want = k;
      ov.querySelector('.cp-want-slot').innerHTML = cardHtml(k); ov.querySelector('[data-cp="mktrade"]').disabled = false; }
    return;
  }
  if (a === 'mktrade') { const ov = b.closest('.cp-ov'); makeOffer(b.dataset.k, ov.dataset.want); return; }
  if (a === 'share') { shareLink(b.dataset.c, false); return; }
  if (a === 'cancel') { api('/trade/cancel', { c: b.dataset.c }).then(() => api('/me')).then((m) => { me = m; draw(); }).catch(() => {}); return; }
  if (a === 'accept') {
    b.disabled = true;
    api('/trade/accept', { c: b.dataset.c }).then(async (r) => { X.clearTrade(); me = await api('/me'); view = 'album'; draw();
      sheet(`<h2 class="cp-sh">${T('ได้การ์ดแล้ว!', 'Done!')}</h2><div class="cp-offer-row is-center">${r.got.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>
        <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ดูอัลบั้ม', 'See the album')}</button></div>`); })
      .catch((err) => { b.disabled = false; X.toast(err.message === 'busy' ? T('วันนี้รับแลกครบ 10 ครั้งแล้ว', '10 trades today already') : T('แลกไม่ได้ การ์ดอาจไม่อยู่แล้ว', "Couldn't trade: the cards may have moved")); });
    return;
  }
  if (a === 'ans') { answer(+b.dataset.a); return; }
  if (a === 'ord') {
    const id = b.dataset.id, i = ch.order.indexOf(id);
    if (i >= 0) ch.order.splice(i, 1); else ch.order.push(id);
    document.querySelectorAll('.cp-ov [data-cp="ord"]').forEach((x) => { const n = ch.order.indexOf(x.dataset.id); x.querySelector('.cp-ord-n').textContent = n >= 0 ? n + 1 : ''; x.classList.toggle('is-on', n >= 0); });
    document.querySelector('.cp-ov [data-cp="ordok"]').disabled = ch.order.length !== ch.q.q.items.length;
    return;
  }
  if (a === 'ordok') { answer([...ch.order]); return; }
}

/* ---------- the way in ---------- */
async function mount(el, ctx) {
  X = ctx; root = el;
  if (!root.dataset.cpBound) { document.addEventListener('click', onClick); root.dataset.cpBound = '1'; }
  draw();
  if (!data) data = await fetch('/data/cards.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => null);
  if (!X.uid) { draw(); return; }
  try { me = await api('/me'); X.badge(me.packs); } catch (e) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('ตอนนี้โหลดการ์ดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load the cards just now")}</p></div>`; return; }
  draw();
  if (X.trade) openOffer(X.trade);
}
window.CardPack = { mount, catStreak };
})();
