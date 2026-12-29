/* The badges of /cards as stickers drawn by hand (badge-art/drawings.js, badge-art/brush.js), and each member's from her card's cut-out, which is only placed, never altered:
 *   node scripts/cards/make-badges.mjs http://localhost:8824/ [tape,middle,…: only these]
 * Writes bg/badges/<name>-2.webp and <name>-2-0.webp (a member's -1), the same one still to be earned, in outline. A changed picture needs a new number (N, or HER for the members', here and in cardbadges.js; N in cardframes.js and cardpack.js too). */
import { readFileSync, writeFileSync } from 'node:fs';
import { openChrome, device, load } from '../../.claude/tools/lib/chrome.mjs';
const [,, site = 'http://localhost:8824/', only = ''] = process.argv, few = only ? only.split(',') : null, N = 2, HER = 1, c = await openChrome(), here = (f) => readFileSync(new URL('./badge-art/' + f, import.meta.url), 'utf8');
try { await device(c, { width: 500, height: 500, scale: 1, mobile: false }); await load(c, site); await c.run(`(() => { ${here('brush.js')}\n${here('drawings.js')} })();1`);
  const l = JSON.parse(await c.run(`(async () => { const out = [], put = (n, a, b, v = ${N}) => out.push([n + '-' + v, a.toDataURL('image/webp', .86)], [n + '-' + v + '-0', b.toDataURL('image/webp', .8)]);
    const few = ${JSON.stringify(few)}; Object.keys(ART).forEach((k, i) => (!few || few.includes(k)) && put(k, art(ART[k], { size: 220, seed: i * 13 + 5 }), art(ART[k], { size: 220, seed: i * 13 + 5, off: true })));
    const D = await (await fetch('/data/cards.json')).json(), ids = few ? [] : [...new Set(D.series.flatMap((s) => s.members))], best = (id) => D.series.find((s) => s.id === 'kimi' && s.members.includes(id)) || [...D.series].reverse().find((s) => s.members.includes(id));
    await Promise.all(ids.map((id, i) => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const o = { size: 220, seed: i * 7 + 11 }, g = D.members[id].g === 'cgm' ? '#74cdb9' : '#f58ab4'; put('m-' + id, artHer(im, g, o), artHer(im, g, { ...o, off: true }), ${HER}); ok(); }; im.onerror = no; im.src = '/' + best(id).cut + id + '.webp'; })));
    return JSON.stringify(out); })()`));
  let kb = 0; for (const [n, d] of l) { const b = Buffer.from(d.split(',')[1], 'base64'); kb += b.length / 1024; writeFileSync(new URL(`../../bg/badges/${n}.webp`, import.meta.url), b); } console.log(l.length, 'pictures,', Math.round(kb), 'KB in all'); } finally { await c.close(); }
