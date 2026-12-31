/* The New Year cards' pictures (the owner, 31 Dec 2026), drawn by ny-art.js beside this file:
 *   node scripts/cards/make-ny.mjs http://localhost:8824/ [folder]
 * Writes bg/ny/<look>-<group>-<sheet>-<N>.webp, the four sheets the 3D card is put together from, then, off that very card, the small cards' two
 * pictures: bg/card-n<look>-<group>-<N>.webp behind her and bg/card-nf<look>-<group>-<N>.webp in front. A changed picture needs a new number
 * (`sheets` in lib/three/card3d.js; `ground` and `front` in cardpack.js; make-og.mjs). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', out = 'bg/'] = process.argv, N = 1, W = 416, H = 591, c = await openChrome();
const keep = (l) => { for (const [n, d] of l) { const b = Buffer.from(d.split(',')[1], 'base64'); writeFileSync(`${out}${n}-${N}.webp`, b); console.log(n, Math.round(b.length / 1024) + ' KB'); } };
mkdirSync(out + 'ny', { recursive: true });
try {
  await device(c, { width: 500, height: 700, scale: 1, mobile: false }); await load(c, site);
  keep(JSON.parse(await c.run(`(async () => { const { boxArt } = await import('/scripts/cards/ny-art.js'); return JSON.stringify([1, 2, 3, 4].map((l) => ['ny/box-' + l, boxArt(l).toDataURL('image/webp', .9)])); })()`)));   // the gift boxes they come in
  for (const look of [1, 2, 3, 4]) for (const g of ['bnk', 'cgm']) keep(JSON.parse(await c.run(`(async () => { const { festArt } = await import('/scripts/cards/ny-art.js'), a = festArt(${look}, '${g}');
    /* the mask in fewer steps, so it packs to a third: nothing of it is seen by itself */
    const x = a.mask.getContext('2d'), I = x.getImageData(0, 0, a.mask.width, a.mask.height), D = I.data; for (let i = 0; i < D.length; i += 4) { D[i] = Math.round(D[i] / 17) * 17; D[i + 1] = Math.round(D[i + 1] / 5) * 5; D[i + 2] = Math.round(D[i + 2] / 17) * 17; } x.putImageData(I, 0, 0);
    return JSON.stringify([['far', .86], ['mid', .9], ['front', .92], ['mask', 1]].map(([n, q]) => ['ny/${look}-${g}-' + n, a[n].toDataURL('image/webp', q)])); })()`)));
  for (const look of [1, 2, 3, 4]) keep(JSON.parse(await c.run(`(async () => { const W = ${W}, H = ${H}, at = location.origin + '/lib/three/', src = await (await fetch(at + 'card3d.js')).text(), mark = 'if(pearl){                                                    /* the enamel plate', end = '/* print and raised metal lettering */';
    if (src.split(mark).length !== 2 || src.split(end).length !== 2) throw new Error('the shader has changed: look for where the frame goes on');
    const load3 = (t) => import(URL.createObjectURL(new Blob([t.replace(/from '\\.\\//g, "from '" + at).replace('/bg/ny/', location.origin + '/bg/ny/')], { type: 'text/javascript' }))), none = document.createElement('canvas'); none.width = 40; none.height = 45; const cut = none.toDataURL();
    /* behind her: the shader stopped before the plate. In front: the rest over black and over white, and the difference is how clear it is */
    const back = await load3(src.replace(mark, 'if(p.x < 9.){ gl_FragColor = vec4(done(col), 1.); return; } ' + mark)), over = (v) => load3(src.replace(mark, 'col = vec3(' + v + '); ' + mark).replace(end, 'if(p.x < 9.){ gl_FragColor = vec4(col, 1.); return; } ' + end)), mb = await over('0.'), mw = await over('1.'), out = [];
    for (const g of ['bnk', 'cgm']) { const o = { id: 'x', f: 'n', look: ${look}, g, name: 'X', th: '', facts: [], series: '', fin: '', cut, photo: cut, rows: [], foot: '', font: 'sans-serif' };
      const px = async (m) => { const s = await m.stillCard(o, { W: W * 2, HH: H * 2, cy: H, h: H * 2, flat: true }), v = document.createElement('canvas'); v.width = W; v.height = H; const x = v.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, H); return [v, x, x.getImageData(0, 0, W, H)]; };
      out.push(['card-n${look}-' + g, (await px(back))[0].toDataURL('image/webp', .84)]); const [v, x, A] = await px(mb), [, , B] = await px(mw), a = A.data, w = B.data;
      for (let i = 0; i < a.length; i += 4) { const k = 255 - Math.max(0, Math.min(255, ((w[i] - a[i]) + (w[i + 1] - a[i + 1]) + (w[i + 2] - a[i + 2])) / 3)); a[i + 3] = k < 3 ? 0 : k; if (k >= 3) for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, a[i + j] * 255 / k); }
      x.putImageData(A, 0, 0); out.push(['card-nf${look}-' + g, v.toDataURL('image/webp', .88)]); }
    return JSON.stringify(out); })()`)));
} finally { await c.close(); }
