/* The frame for the four New Year cards together (the owner, 1 Jan 2027), drawn by `fourArt` in ny-art.js:
 *   node scripts/cards/make-ny-frames.mjs http://localhost:8824/
 * Writes bg/frames/ny4-<N>.webp, the picture the cards are laid on, and ny4-<N>-s.webp for its button. A changed picture needs a new number (`NY4` in cardpack.js, which also
 * holds where the cards go: the same figures as NY4 in ny-art.js). */
import { writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const site = process.argv[2] || 'http://localhost:8824/', N = 1, c = await openChrome();
try {
  await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  const l = JSON.parse(await c.run(`(async () => { const { fourArt } = await import('/scripts/cards/ny-art.js'), a = fourArt(), s = document.createElement('canvas'), r = s.getContext('2d'); s.width = 180; s.height = 282; r.imageSmoothingQuality = 'high'; r.drawImage(a, 0, 0, 180, 282); return JSON.stringify([a.toDataURL('image/webp', .9), s.toDataURL('image/webp', .86)]); })()`));
  l.forEach((d, i) => { const b = Buffer.from(d.split(',')[1], 'base64'), f = `bg/frames/ny4-${N}${i ? '-s' : ''}.webp`; writeFileSync(f, b); console.log(f, Math.round(b.length / 1024) + ' KB'); });
} finally { await c.close(); }
