/* What lies behind her on a card, one picture a level (and a group), for the small cards of the page: drawn by the very shader of the card held up
 * (lib/three/card3d.js), so the two are the same (the owner, 27 Dec 2026: the small ones all had Common's slanted lines):
 *   node scripts/cards/make-grounds.mjs http://localhost:8824/ [folder]
 * Writes bg/card-<level>[-<group>]-<N>.webp, and for Center what lies in front of her too: plate, frame, crown and seal (card-xf-<group>, clear elsewhere). A changed picture needs a new file name (N here, `miniCard` in index.html, `ground` in cardpack.js, `gd` in make-og.mjs and
 * make-shots.mjs). Keep W × H under 250,000: Safari paints a bigger picture late, and the cards flickered on the iPhone (27 Dec 2026). */
import { writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', out = 'bg/'] = process.argv, N = 2, W = 416, H = 591, c = await openChrome();
try {
  await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  const l = JSON.parse(await c.run(`(async () => {
    const at = new URL('/lib/three/', location.href).href, src = await (await fetch(at + 'card3d.js')).text(), mark = 'if(pearl){                                                    /* the enamel plate', end = '/* print and raised metal lettering */';
    if (src.split(mark).length !== 2 || src.split(end).length !== 2) throw new Error('the shader has changed: look for where the frame goes on');
    /* her photo is a clear picture, and the shader stops before the frame and the lettering */
    const load3 = (t) => import(URL.createObjectURL(new Blob([t.replace(/from '\\.\\//g, "from '" + at)], { type: 'text/javascript' })));
    const m = await load3(src.replace(mark, 'if(p.x < 9.){ gl_FragColor = vec4(done(col * (pearl ? 1.04 : .86)), 1.); return; } ' + mark));
    const none = document.createElement('canvas'); none.width = 40; none.height = 45; const cut = none.toDataURL(), out = [];
    for (const [f, g] of [['c', 'bnk'], ['c', 'cgm'], ['h', 'bnk'], ['h', 'cgm'], ['g', 'bnk'], ['x', 'bnk'], ['x', 'cgm']]) {
      const s = await m.stillCard({ id: 'x', f, g, name: 'X', th: '', facts: [], series: '', fin: '', cut, photo: cut, rows: [], foot: '', font: 'sans-serif' }, { W: ${W * 2}, HH: ${H * 2}, cy: ${H}, h: ${Math.round(H * 2 * 1.08)} });
      const v = document.createElement('canvas'); v.width = ${W}; v.height = ${H}; const x = v.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, ${W}, ${H}); out.push([f === 'g' ? f : f + '-' + g, v.toDataURL('image/webp', .78).split(',')[1]]); }
    /* what is in front, drawn over black and over white: the difference is how clear it is */
    const over = (v) => load3(src.replace(mark, 'col = vec3(' + v + '); ' + mark).replace(end, 'if(p.x < 9.){ gl_FragColor = vec4(col, 1.); return; } ' + end)), [mb, mw] = [await over('0.'), await over('1.')];
    for (const g of ['bnk', 'cgm']) { const o = { id: 'x', f: 'x', g, name: 'X', th: '', facts: [], series: '', fin: '', cut, photo: cut, rows: [], foot: '', font: 'sans-serif' }, z = { W: ${W * 2}, HH: ${H * 2}, cy: ${H}, h: ${Math.round(H * 2 * 1.0)} , flat: true };
      const px = async (m) => { const s = await m.stillCard(o, z), v = document.createElement('canvas'); v.width = ${W}; v.height = ${H}; const x = v.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, ${W}, ${H}); return [v, x, x.getImageData(0, 0, ${W}, ${H})]; };
      const [v, x, A] = await px(mb), [, , B] = await px(mw), a = A.data, w = B.data;
      for (let i = 0; i < a.length; i += 4) { const k = 255 - Math.max(0, Math.min(255, ((w[i] - a[i]) + (w[i + 1] - a[i + 1]) + (w[i + 2] - a[i + 2])) / 3)); a[i + 3] = k < 3 ? 0 : k; if (k >= 3) for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, a[i + j] * 1.34 * 255 / k); }
      x.putImageData(A, 0, 0); out.push(['xf-' + g, v.toDataURL('image/webp', .86).split(',')[1]]); }
    return JSON.stringify(out); })()`));
  for (const [n, d] of l) { const b = Buffer.from(d, 'base64'); writeFileSync(`${out}card-${n}-${N}.webp`, b); console.log(n, Math.round(b.length / 1024) + ' KB'); }
} finally { await c.close(); }
