/* The unopened pack as a picture with nothing round it, for the home page's tile, the way in on a member's page and the word that the cards are gone:
 * the very pack a reader tears open (lib/three/card3d.js), held still and seen straight on (the owner, 28 Dec 2026: the picture was still of the older pack):
 *   node scripts/cards/make-pack.mjs http://localhost:8824/ [folder]
 * Writes bg/card-pack-<N>.webp. A changed picture needs a new file name: N here, and wherever index.html and cardpack.js name it. */
import { writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', out = 'bg/'] = process.argv, N = 2, W = 260, c = await openChrome();
try {
  await device(c, { width: 640, height: 900, scale: 2, mobile: false }); await load(c, site);
  const r = JSON.parse(await c.run(`(async () => {
    const at = new URL('/lib/three/', location.href).href; let src = await (await fetch(at + 'card3d.js')).text();
    const swap = (a, b) => { if (src.split(a).length !== 2) throw new Error('card3d.js has changed: ' + a); src = src.replace(a, b); };
    swap('canvas, antialias:true, alpha:true,', 'canvas, antialias:true, alpha:true, preserveDrawingBuffer:true,'); swap(': Math.sin(t * .9) * .11', ': 0'); swap(': Math.sin(t * 1.3 + 1) * .19', ': 0');
    const m = await import(URL.createObjectURL(new Blob([src.replace(/from '\\.\\//g, "from '" + at).replaceAll('import.meta.url', JSON.stringify(at + 'card3d.js'))], { type: 'text/javascript' })));
    const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff'; document.body.append(root);
    (0, eval)((await (await fetch('/cardpack.js')).text()).replace('window.CardPack = {', 'window.packOwn = { LOGO_URL, PACK_COLORS }; window.CardPack = {')); const own = window.packOwn;
    const logo = new Image(); logo.src = own.LOGO_URL; await logo.decode(); const g = await m.mountPack(root, root, { colors: own.PACK_COLORS.wk, label: 'BNK48 & CGM48', set: '', logo, stick: [], font: cardFam(), on: new Proxy({}, { get: () => () => {} }) });
    await new Promise((ok) => setTimeout(ok, 2500)); const cv = root.querySelector('canvas'), v = document.createElement('canvas'); v.width = cv.width; v.height = cv.height; const x = v.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0);
    const a = x.getImageData(0, 0, v.width, v.height).data; let l = v.width, t = v.height, r = 0, b = 0; for (let i = 3, p = 0; i < a.length; i += 4, p++) if (a[i] > 100) { const X = p % v.width, Y = (p / v.width) | 0; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); }
    const w = r - l + 1, h = b - t + 1, o = document.createElement('canvas'); o.width = ${W}; o.height = Math.round(${W} * h / w); const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(v, l, t, w, h, 0, 0, o.width, o.height);
    return JSON.stringify({ d: o.toDataURL('image/webp', .9).split(',')[1], h: o.height, from: w }); })()`));
  const b = Buffer.from(r.d, 'base64'); writeFileSync(`${out}card-pack-${N}.webp`, b); console.log(`card-pack-${N}.webp ${W}x${r.h} from ${r.from}, ${Math.round(b.length / 1024)} KB`);
} finally { await c.close(); }
