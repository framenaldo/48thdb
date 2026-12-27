/* What lies behind her on a card, one picture a level (and a group), for the small cards of the page: drawn by the very shader of the card held up
 * (lib/three/card3d.js), so the two are the same (the owner, 27 Dec 2026: the small ones all had Common's slanted lines):
 *   node scripts/cards/make-grounds.mjs http://localhost:8824/ [folder]
 * Writes bg/card-<level>[-<group>]-<N>.webp. A changed picture needs a new file name (N here, `miniCard` in index.html, `ground` in cardpack.js, `gd` in make-og.mjs and
 * make-shots.mjs). Keep W × H under 250,000: Safari paints a bigger picture late, and the cards flickered on the iPhone (27 Dec 2026). */
import { writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', out = 'bg/'] = process.argv, N = 2, W = 416, H = 591, c = await openChrome();
try {
  await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  const l = JSON.parse(await c.run(`(async () => {
    const at = new URL('/lib/three/', location.href).href, src = await (await fetch(at + 'card3d.js')).text(), mark = 'col = frame(col, p, V, uFin, .5);';
    if (src.split(mark).length !== 2) throw new Error('the shader has changed: look for where the frame goes on');
    /* her photo is a clear picture, and the shader stops before the frame and the lettering */
    const m = await import(URL.createObjectURL(new Blob([src.replace(mark, 'if(p.x < 9.){ gl_FragColor = vec4(done(col * .86), 1.); return; } ' + mark).replace(/from '\\.\\//g, "from '" + at)], { type: 'text/javascript' })));
    const none = document.createElement('canvas'); none.width = 40; none.height = 45; const cut = none.toDataURL(), out = [];
    for (const [f, g] of [['c', 'bnk'], ['c', 'cgm'], ['h', 'bnk'], ['h', 'cgm'], ['g', 'bnk']]) {
      const s = await m.stillCard({ id: 'x', f, g, name: 'X', th: '', facts: [], series: '', fin: '', cut, photo: cut, rows: [], foot: '', font: 'sans-serif' }, { W: ${W * 2}, HH: ${H * 2}, cy: ${H}, h: ${Math.round(H * 2 * 1.08)} });
      const v = document.createElement('canvas'); v.width = ${W}; v.height = ${H}; const x = v.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, ${W}, ${H}); out.push([f === 'g' ? f : f + '-' + g, v.toDataURL('image/webp', .78).split(',')[1]]); }
    return JSON.stringify(out); })()`));
  for (const [n, d] of l) { const b = Buffer.from(d, 'base64'); writeFileSync(`${out}card-${n}-${N}.webp`, b); console.log(n, Math.round(b.length / 1024) + ' KB'); }
} finally { await c.close(); }
