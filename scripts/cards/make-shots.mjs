/* A finished picture of one card a set, its face (faces.mjs; the owner, 27 Dec 2026: all of them would spoil the packs), for the plain pages search engines read (scripts/make-card-pages.mjs), taken off the page's own cards:
 *   node scripts/cards/make-shots.mjs http://localhost:8824/ [set …]
 * Writes photos/cards-2/<set>/<member>.webp and og/card-2/<set>.jpg, the picture a chat shows for card/<set>. Files already there are kept, so a new set costs only its own;
 * a picture that has to change needs a new folder name (DIR here and in make-card-pages.mjs). Run it by hand after a new set. */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { faces } from './faces.mjs';
import { openChrome, device, prepare, load, sleep } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', ...only] = process.argv, D = JSON.parse(readFileSync('data/cards.json', 'utf8')), DIR = 'photos/cards-2/', FIN = 'h';
const face = faces(D, existsSync('card/sets.json') ? JSON.parse(readFileSync('card/sets.json', 'utf8')) : []);
const gd = ['c-bnk', 'c-cgm', 'h-bnk', 'h-cgm', 'g'].map((n) => `/bg/card-${n}-1.webp`);   // the backdrops, in hand before a picture is taken: they come from the stylesheet, which nothing waits for
const W = 480, H = Math.round(W * 1.42), c = await openChrome();
try {
  await device(c, { width: W, height: H, scale: 1, mobile: false, reduced: true }); await prepare(c, { lang: 'mix' }); await load(c, site); await sleep(400);
  await c.run(`(async () => { state.view = 'cards'; render(); await cardsLoad(); await window.CardPack.mount(document.getElementById('cards-page'), cardsCtx()); await document.fonts.ready; })()`);
  await c.run(`(() => { const f = getComputedStyle(document.body).fontFamily; document.body.innerHTML = '<div id="og"></div>'; document.head.insertAdjacentHTML('beforeend', '<style>html,body{ background:transparent !important; background-image:none !important; margin:0; padding:0; overflow:hidden; } body::before,body::after,html::before,html::after{ display:none !important; } #og{ position:fixed; left:0; top:0; z-index:99999; } #og .cp-card{ width:${W}px !important; height:${H}px !important; aspect-ratio:auto; } #og *{ animation:none !important; transition:none !important; }</style>'); document.getElementById('og').style.fontFamily = f; })()`);
  await c.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  let n = 0;
  for (const s of D.series) { if (only.length && !only.includes(s.id)) continue; mkdirSync(DIR + s.id, { recursive: true });
    for (const id of [face.get(s.id)]) { const file = `${DIR}${s.id}/${id}.webp`; if (existsSync(file)) continue;
      const ok = await c.run(`(async () => { const o = document.getElementById('og'); o.innerHTML = window.CardPack.card(${JSON.stringify(`${s.id}:${id}:${FIN}`)}).replace('-s.webp', '.webp').replace('loading="lazy"', ''); const i = o.querySelector('img'); await i.decode().catch(() => {}); await Promise.all(${JSON.stringify(gd)}.map(async (u) => { const x = new Image(); x.src = u; await x.decode(); })); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return i.naturalWidth; })()`);
      if (!ok) throw new Error('no picture for ' + file);
      const r = (await c.send('Page.captureScreenshot', { format: 'webp', quality: 82, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })).data;
      writeFileSync(file, Buffer.from(r, 'base64')); n++; } }
  let m = 0; mkdirSync('og/card-2', { recursive: true });
  await device(c, { width: 1200, height: 630, scale: 1, mobile: false, reduced: true });
  for (const s of D.series) { const file = `og/card-2/${s.id}.jpg`, f = face.get(s.id); if (!f || existsSync(file) || (only.length && !only.includes(s.id))) continue;
    const g = new Set(s.members.map((i) => D.members[i].g)), side = [D.members[f].g, g.size > 1 ? (D.members[f].g === 'bnk' ? 'cgm' : 'bnk') : D.members[f].g], tone = { bnk: ['#8a2c58', '#1d0814'], cgm: ['#1d6f64', '#04201c'] };
    const shut = (k, x, y, r, w) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${Math.round(w * 1.42)}px;rotate:${r}deg;border-radius:7%/5%;overflow:hidden;box-shadow:0 26px 46px -18px rgba(60,10,40,.6);background:url(/logos/48thdb-white.svg) 50% 45%/44% auto no-repeat,repeating-linear-gradient(125deg,rgba(255,255,255,.05) 0 .6%,transparent .6% 3.2%),radial-gradient(75% 48% at 50% 45%,${tone[k][0]},transparent 72%),${tone[k][1]}"><i style="position:absolute;inset:${w * .032}px;border:${w * .0115}px solid rgba(255,255,255,.34);border-radius:${w * .05}px"></i></div>`;
    const src = (i) => `/${DIR}${s.id}/${i}.webp`;
    const card = (i, x, y, r, w) => `<img src="${src(i)}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;rotate:${r}deg;border-radius:7%/5%;box-shadow:0 26px 46px -18px rgba(60,10,40,.6)">`;
    await c.run(`(async () => { const o = document.getElementById('og'); o.innerHTML = ${JSON.stringify(`<div style="position:relative;width:1200px;height:630px;overflow:hidden;background:linear-gradient(120deg,#fbd3e2,#fff4f8 48%,#d8f0ec);color:#1d1d1f">
      <div style="position:absolute;left:64px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center"><b style="font-size:34px;font-weight:600;color:#E4457E">การ์ดเมมเบอร์</b><strong style="margin-top:8px;font-size:${s.name.length > 18 ? 56 : 68}px;line-height:1.16;font-weight:600;letter-spacing:-.02em">${s.name.replace(/&/g, '&amp;')}</strong><span style="margin-top:20px;font-size:28px;color:#6e6e73">${s.members.length} คน · 48thdb.com</span></div>
      ${shut(side[0], 540, 128, -9, 268)}${shut(side[1], 896, 128, 9, 268)}${card(f, 700, 78, 0, 318)}</div>`)}; await Promise.all([...o.querySelectorAll('img')].map((i) => i.decode())); const lg = new Image(); lg.src = '/logos/48thdb-white.svg'; await lg.decode(); await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })()`);
    writeFileSync(file, Buffer.from((await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 84, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } })).data, 'base64')); m++; }
  console.log(`${n} cards and ${m} chat pictures drawn`);
} finally { await c.close(); }
