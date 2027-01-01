/* The frame for the four New Year cards together (the owner, 1 Jan 2027), drawn by `fourArt` in ny-art.js:
 *   node scripts/cards/make-ny-frames.mjs http://localhost:8824/ [look,look]
 * Writes bg/frames/ny4-<N>-<look>-th.webp and -en.webp, the picture the cards are laid on with its heading in it, and ny4-<N>-<look>-s.webp for its button. A changed picture needs a new number (`NY4` in cardpack.js, which also
 * holds where the cards go: the same figures as NY4 in ny-art.js). */
import { writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const site = process.argv[2] || 'http://localhost:8824/', N = 1, c = await openChrome();
try {
  await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  const looks = JSON.parse(await c.run(`(async () => { for (const [n, f] of [['Inter', 'inter-latin-1'], ['Anuphan', 'anuphan-thai-1']]) document.fonts.add(await new FontFace(n, 'url(/fonts/' + f + '.woff2)', { weight: '100 900' }).load()); return JSON.stringify((await import('/scripts/cards/ny-art.js')).NY4_LOOKS); })()`));
  for (const k of looks.filter((x) => !process.argv[3] || process.argv[3].split(',').includes(x))) {
    const l = JSON.parse(await c.run(`(async () => { const { fourArt } = await import('/scripts/cards/ny-art.js'), s = document.createElement('canvas'), r = s.getContext('2d'); s.width = 180; s.height = 282; r.imageSmoothingQuality = 'high'; r.drawImage(fourArt('${k}', ''), 0, 0, 180, 282);
      return JSON.stringify([['-th', fourArt('${k}', 'การ์ดปีใหม่ของฉัน').toDataURL('image/webp', .9)], ['-en', fourArt('${k}', 'My New Year Cards').toDataURL('image/webp', .9)], ['-s', s.toDataURL('image/webp', .86)]]); })()`));
    for (const [n, d] of l) { const b = Buffer.from(d.split(',')[1], 'base64'), f = `bg/frames/ny4-${N}-${k}${n}.webp`; writeFileSync(f, b); console.log(f, Math.round(b.length / 1024) + ' KB'); }
  }
} finally { await c.close(); }
