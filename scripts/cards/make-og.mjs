/* The layers of the picture a swap's link shows in a chat (worker/cardog.js puts them together), taken off the page's own cards:
 *   node scripts/cards/make-og.mjs http://localhost:8824/ [preview folder]
 * Writes og/cards-2/. With a folder it also draws a few whole pictures there, the way the Worker does. Files already there are kept,
 * so a new set or member costs only its own; a layer that has to change needs a new folder name (DIR in worker/cardog.js). */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { openChrome, device, prepare, load, sleep } from '../../.claude/tools/lib/chrome.mjs';
import { DIR, W, H, CW, CH, PAD, TOP, PH, card, layers, words } from '../../worker/cardog.js';
const [,, site = 'http://localhost:8824/', out = ''] = process.argv, D = JSON.parse(readFileSync('data/cards.json', 'utf8'));
const gd = ['c-bnk', 'c-cgm', 'h-bnk', 'h-cgm', 'g', 'x-bnk', 'x-cgm', 'xf-bnk', 'xf-cgm'].map((n) => `/bg/card-${n}-2.webp`).concat([1, 2, 3, 4].flatMap((l) => ['bnk', 'cgm'].flatMap((g) => [`/bg/card-n${l}-${g}-1.webp`, `/bg/card-nf${l}-${g}-1.webp`])));   // the backdrops, in hand before a picture is taken: one layer has them as a background, which nothing waits for
mkdirSync(DIR, { recursive: true });
const c = await openChrome();
try {
  await device(c, { width: W, height: H + 200, scale: 1, mobile: false }); await prepare(c, { lang: 'mix' }); await load(c, site); await sleep(400);
  await c.run(`(async () => { state.view = 'cards'; render(); await cardsLoad(); await window.CardPack.mount(document.getElementById('cards-page'), cardsCtx()); await document.fonts.ready; })()`);
  const css = readFileSync('cardpack.css', 'utf8');
  await c.run(`(() => { const f = getComputedStyle(document.body).fontFamily; document.body.innerHTML = '<div id="og"></div>'; document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>
    html,body{ background:transparent !important; background-image:none !important; margin:0; padding:0; overflow:hidden; } body::before,body::after,html::before,html::after{ display:none !important; }
    #og{ position:fixed; left:0; top:0; z-index:99999; } #og .cp-card{ position:absolute; width:${CW}px !important; height:${CH}px !important; aspect-ratio:auto; } #og *{ animation:none !important; transition:none !important; }
    #og .u .cp-in > :not(.cp-gd), #og .o .cp-gd, #og .t .cp-gd, #og .u .cp-in::before, #og .u .cp-in::after{ display:none !important; } #og .u .cp-in{ box-shadow:0 10px 24px -8px rgba(40,10,30,.5) !important; }
    #og .o .cp-in{ background:none !important; box-shadow:none !important; } #og .o .cp-tx b, #og .o .cp-tx span, #og .o .cp-sn{ visibility:hidden !important; }
    #og .o .cp-ph{ inset:0 !important; height:100% !important; -webkit-mask-image:linear-gradient(to bottom, transparent ${PH.top + PH.h * .62}px, #000 ${PH.top + PH.h * .98}px) !important; mask-image:linear-gradient(to bottom, transparent ${PH.top + PH.h * .62}px, #000 ${PH.top + PH.h * .98}px) !important;
      background:var(--gd) 50% 50%/100% 100% no-repeat, radial-gradient(120% 80% at 50% 18%, var(--bg1), var(--bg2) 75%); } #og .o .cp-ph img{ display:none; }
    #og .o .is-page .cp-ph, #og .o .is-n .cp-ph{ display:none !important; }
    #og .t .cp-in{ background:none !important; box-shadow:none !important; } #og .t .cp-in::before, #og .t .cp-in::after, #og .t .cp-ph, #og .t .cp-fr, #og .t .cp-ft, #og .t .cp-top, #og .t .cp-rr{ display:none !important; } #og .t .cp-tx::before{ visibility:hidden; }
    #og .n .cp-sn{ display:none; } #og .s .cp-tx{ display:none; }
    #og .b{ position:relative; width:${W}px; height:${H}px; background:linear-gradient(120deg, #fdeaf2, #fff6fa 45%, #e6f5f2); color:#1d1d1f; } #og .b *{ position:absolute; }
    #og .ar{ width:92px; height:92px; border-radius:50%; background:#E4457E; display:grid; place-items:center; } #og .ar svg{ position:static; width:50px; height:50px; }
    #og .lb{ width:220px; text-align:center; font-weight:600; font-size:34px; letter-spacing:-.01em; }
    #og .a{ position:relative; box-sizing:border-box; width:${CW}px; height:${CH}px; border-radius:28px; border:4px dashed #c9a9b8; background:rgba(255,255,255,.72); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#1d1d1f; }
    #og .a i{ font:400 92px/1 sans-serif; } #og .a b{ font-size:52px; font-weight:600; margin-top:18px; } #og .a span{ font-size:34px; color:#6e6e73; margin-top:6px; } #og .a.g i{ color:#b9821f; } #og .a.h i{ color:#8a5fe0; } #og .a.n i{ color:#c9952f; }</style>`)}); })()`);
  const png = async (html, w, h) => { await c.run(`document.getElementById('og').innerHTML = ${JSON.stringify(html)}; Promise.all([...[...document.images].map(i => i.decode().catch(() => {})), ...${JSON.stringify(gd)}.map(async u => { const i = new Image(); i.src = u; await i.decode(); })]).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    await c.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); return (await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } })).data; };
  const save = async (name, html, w = CW, h = CH) => { const file = DIR + name; if (existsSync(file)) return; const type = /jpg$/.test(name) ? 'image/jpeg' : 'image/webp', data = await png(html, w, h);
    const b = await c.run(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,${data}'; await i.decode(); const v = document.createElement('canvas'); v.width = ${w}; v.height = ${h}; v.getContext('2d').drawImage(i, 0, 0); return v.toDataURL('${type}', .9).split(',')[1]; })()`);
    writeFileSync(file, Buffer.from(b, 'base64')); n++; };
  let n = 0;
  const cardOf = async (k, cls, pad = 0) => { const h = await c.run(`window.CardPack.card(${JSON.stringify(k)})`); const gd = (h.match(/class="cp-gd" src="([^"]+)"/) || [])[1];
    return `<div class="${cls}" style="position:absolute;left:${pad}px;top:${pad}px;--gd:url(${gd})">${cls === 'x' ? h : h.replace(/(<div class="cp-ph">)<img[^>]*>/, '$1')}</div>`; };
  const last = (id) => D.series.filter((s) => s.members.includes(id)).pop().id, some = { bnk: Object.keys(D.members).find((i) => /^bnk/.test(i)), cgm: Object.keys(D.members).find((i) => /^cgm/.test(i)) };
  for (const g of ['bnk', 'cgm']) for (const f of ['c', 'h', 'g']) { const k = `${last(some[g])}:${some[g]}:${f}`; await save(`under-${g}-${f}.webp`, await cardOf(k, 'u', PAD), CW + 2 * PAD, CH + 2 * PAD); await save(`over-${g}-${f}.webp`, await cardOf(k, 'o')); }
  /* the same front for a set whose pictures are the whole card's (`page`): her own is laid under it, as large as the card */
  for (const g of ['bnk', 'cgm']) { const s = D.series.find((q) => q.page && q.members.some((id) => id.startsWith(g))); if (s) for (const f of ['c', 'h', 'g']) await save(`over-${g}-${f}-page.webp`, await cardOf(`${s.id}:${s.members.find((id) => id.startsWith(g))}:${f}`, 'o')); }
  /* the Center cards: a ground and a front a group, a name for each who has been a centre, and the single in cream */
  const xs = D.series.flatMap((s) => (s.x || []).map((id) => [s.id, id]));
  for (const g of ['bnk', 'cgm']) { const [s, id] = xs.find((q) => q[1].startsWith(g)), k = `${s}:${id}:x`; await save(`under-${g}-x.webp`, await cardOf(k, 'u', PAD), CW + 2 * PAD, CH + 2 * PAD); await save(`over-${g}-x.webp`, await cardOf(k, 'o')); }
  for (const id of new Set(xs.map((q) => q[1]))) await save(`name-${id}-x.webp`, await cardOf(`${xs.find((q) => q[1] === id)[0]}:${id}:x`, 't n'));
  for (const [s, id] of xs) await save(`set-${s}-x.webp`, await cardOf(`${s}:${id}:x`, 't s'));
  for (const id of Object.keys(D.members)) for (const f of ['c', 'h', 'g']) await save(`name-${id}-${f}.webp`, await cardOf(`${last(id)}:${id}:${f}`, 't n'));
  for (const s of D.series) await save(`set-${s.id}.webp`, await cardOf(`${s.id}:${s.members[0]}:c`, 't s'));
  /* the New Year cards: a ground and a front a look and a group, a name a look (each prints it its own way), and the look's name */
  for (const s of D.ny || []) { for (const g of ['bnk', 'cgm']) { const k = `${s.id}:${s.members.find((id) => id.startsWith(g))}:n`; await save(`under-${g}-n${s.look}.webp`, await cardOf(k, 'u', PAD), CW + 2 * PAD, CH + 2 * PAD); await save(`over-${g}-n${s.look}.webp`, await cardOf(k, 'o')); }
    for (const id of s.members) await save(`name-${id}-n${s.look}.webp`, await cardOf(`${s.id}:${id}:n`, 't n')); await save(`set-${s.id}.webp`, await cardOf(`${s.id}:${s.members[0]}:n`, 't s')); }
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/></svg>', heart = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6.2-8.5 11.1-8.5 11.1z"/></svg>';
  await save('base-swap.jpg', `<div class="b"><div class="ar" style="left:554px;top:229px">${arrow}</div><div class="lb" style="left:490px;top:338px">แลกการ์ด</div></div>`, W, H);
  await save('base-three.jpg', `<div class="b"><div class="ar" style="left:666px;top:269px">${arrow}</div></div>`, W, H);
  await save('base-gift.jpg', `<div class="b"><div class="ar" style="left:640px;top:176px">${heart}</div><div class="lb" style="left:640px;top:292px;width:500px;text-align:left;font-size:58px;line-height:1.3">การ์ดใบนี้<br>ให้คุณ</div></div>`, W, H);
  await save('base-gifts.jpg', `<div class="b"><div class="ar" style="left:690px;top:176px">${heart}</div><div class="lb" style="left:690px;top:292px;width:480px;text-align:left;font-size:58px;line-height:1.3">การ์ดพวกนี้<br>ให้คุณ</div></div>`, W, H);
  for (const [f, i, t] of [['c', '●', 'Common'], ['h', '◆', 'Holo'], ['g', '★', 'Gold'], ['x', '<svg width="104" height="96" viewBox="0 0 24 22"><path fill="#c2185b" d="M2 6.2l5.1 5.6L12 2.6l4.9 9.2L22 6.2l-2 13.2H4z"/></svg>', 'Center'], ['n', '✦', 'New Year']]) for (const q of 'xn'.includes(f) ? [1] : [1, 3]) await save(`any-${f}-${q}.webp`, `<div class="a ${f}"><i>${i}</i><b>${t}</b><span>ใบไหนก็ได้${q > 1 ? ' 3 ใบ' : ''}</span></div>`);
  console.log('wrote', n, 'files to', DIR);
  if (out) { mkdirSync(out, { recursive: true });
    for (const [name, o] of Object.entries({ ny: { give: ['ny-fire:bnk-praew:n'], want: ['ny-goat:cgm-lookked:n'], any: '' }, nyany: { give: ['ny-dawn:bnk-pancake:n'], want: [], any: 'n' }, nygift: { give: ['ny-party:cgm-jingjing:n'], want: [], any: '' }, swap: { give: ['kimi:bnk-l:c'], want: ['pony:bnk-janry:c'], any: '' }, holo: { give: ['cnx:cgm-lookked:h'], want: ['rumor:bnk-hoop:h'], any: '' }, gold: { give: ['kimi:bnk-l:g'], want: [], any: 'h' }, center: { give: ['kimi:bnk-praew:x'], want: ['cnx:cgm-lookked:x'], any: '' }, centerany: { give: ['cnx:cgm-lookked:x'], want: [], any: 'x' }, centergold: { give: ['cnx:cgm-lookked:x'], want: [], any: 'g' }, any: { give: ['kimi:cgm-ploen:c'], want: [], any: 'c' }, three: { give: ['kimi:bnk-l:h', 'pony:bnk-janry:h', 'kimi:cgm-ploen:h'], want: ['rumor:bnk-hoop:g'], any: '' }, gift: { give: ['pony:bnk-janry:c'], want: [], any: '' }, gifts: { give: ['pony:bnk-janry:c', 'cnx:cgm-lookked:h', 'kimi:bnk-l:g', 'kimi:cgm-ploen:c'], want: [], any: '' } })) {
      const L = layers(o).map((l) => (l.k ? { ...l, parts: card(l.k, D) } : l)), b = await c.run(`(async () => { const lay = async (L, W, H) => { const v = document.createElement('canvas'); v.width = W; v.height = H; const g = v.getContext('2d');
        for (const l of L) { let i; if (l.parts) i = await lay(l.parts, ${CW + 2 * PAD}, ${CH + 2 * PAD}); else { i = new Image(); i.src = '/' + l.src; await i.decode(); }
          if (l.w) { const s = Math.max(l.w / i.width, l.h / i.height), w = l.w / s, h = l.h / s; g.drawImage(i, (i.width - w) / 2, (i.height - h) / 2, w, h, l.left, l.top, l.w, l.h); } else g.drawImage(i, l.left || 0, l.top || 0); } return v; };
        return (await lay(${JSON.stringify(L)}, ${W}, ${H})).toDataURL('image/jpeg', .86).split(',')[1]; })()`);
      writeFileSync(`${out}/${name}.jpg`, Buffer.from(b, 'base64')); console.log(name, L.length, 'layers', JSON.stringify(words(o, D))); }
    writeFileSync(`${out}/real.png`, Buffer.from(await png(await cardOf('kimi:bnk-l:c', 'x') + `<div style="position:absolute;left:420px">${(await cardOf('kimi:bnk-l:g', 'x'))}</div>`, 830, CH), 'base64')); }
} finally { await c.close(); }
