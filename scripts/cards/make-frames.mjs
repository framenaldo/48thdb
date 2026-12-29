/* The small pictures of the member frames (cardframes.js), with nothing written on them: node scripts/cards/make-frames.mjs http://localhost:8824/
 * Writes bg/frames/<look>-<kind>-<group>-<N>.webp; a changed picture needs a new number (N here and in `framed`, cardbadges.js). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/'] = process.argv, N = 2, c = await openChrome(); mkdirSync('bg/frames', { recursive: true }); let sum = 0;
try { await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site + 'members');
  for (const look of 'ABC') { const l = JSON.parse(await c.run(`(async () => { const m = await import('/cardframes.js?z=${Date.now()}'), out = [], rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, loadImg = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
    for (const kind of 'tschgxa') for (const gr of ['bnk', 'cgm']) { const v = document.createElement('canvas'), g = v.getContext('2d'), W = v.width = 1080, H = v.height = 1350, d = await m.dress('${look}', { g, W, H, bare: true, b: { kind, g: gr, who: 'x', of: 1 }, what: '', head: '', sub: '', C: { X: { nick: () => '', member: () => null } }, k: { loadImg, rr, fitText() {}, font: 'Inter, -apple-system, sans-serif', tag: '', logo: null } });
      d.ground(); d.front(); const s = document.createElement('canvas'); s.width = 240; s.height = 300; const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(v, 0, 0, 240, 300); out.push([kind + '-' + gr, s.toDataURL('image/webp', .84).split(',')[1]]); } return JSON.stringify(out); })()`));
    for (const [n, d] of l) { const b = Buffer.from(d, 'base64'); sum += b.length; writeFileSync(`bg/frames/${look}-${n}-${N}.webp`, b); } }
  console.log(Math.round(sum / 1024) + ' KB in all');
} finally { await c.close(); }
