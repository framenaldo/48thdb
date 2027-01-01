/* The Legend cards' sheets, drawn by legend-art.js beside this file: node scripts/cards/make-legend.mjs http://localhost:8824/ [folder]
 * Writes bg/legend/<group>-<far|front|far-mask|front-mask>-<N>.webp. A changed picture needs a new number (`sheets` in lib/three/card3d.js). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', out = 'bg/'] = process.argv, N = 1, c = await openChrome();
mkdirSync(out + 'legend', { recursive: true });
try { await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  for (const [n, d] of JSON.parse(await c.run(`(async () => { const { legendArt } = await import('/scripts/cards/legend-art.js'), out = []; for (const g of ['bnk', 'cgm']) { const a = legendArt(g); for (const [n, k] of [['far', 'far'], ['front', 'front'], ['far-mask', 'farMask'], ['front-mask', 'frontMask']]) out.push([g + '-' + n, a[k].toDataURL('image/webp', .94)]); } return JSON.stringify(out); })()`))) { const b = Buffer.from(d.split(',')[1], 'base64'); writeFileSync(`${out}legend/${n}-${N}.webp`, b); console.log(n, Math.round(b.length / 1024) + ' KB'); }
} finally { await c.close(); }
