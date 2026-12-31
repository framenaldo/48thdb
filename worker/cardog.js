/* The picture a chat shows for a swap's link: the cards themselves, side by side (the owner, 26 Dec 2026). It is put together here, on
 * the server, from the offer and the site's own files, so nobody can put a picture of their own under this address: Cloudflare Images
 * (binding IMAGES, free up to 5,000 different pictures a month; past that, or on any trouble, the site's usual picture goes out instead).
 * The layers are in og/cards-2/, cut out of the page's own cards by scripts/cards/make-og.mjs: run it after a new set or a new member,
 * and give the folder a new number when a layer that is already out changes. */
export const DIR = 'og/cards-2/', W = 1200, H = 630, CW = 400, CH = 568, PAD = 30, TOP = 31, PH = { top: 15, h: 454 };
const FIN = { c: 'Common', h: 'Holo', g: 'Gold', x: 'Center', n: 'ปีใหม่' }, RANK = { c: 0, h: 1, g: 2, n: 2.5, x: 3 }, part = (k) => { const [set, id, f] = k.split(':'); return { set, id, f, g: /^cgm/.test(id) ? 'cgm' : 'bnk' }; };

/* one card, on a ground of its own with room for its shadow: what is behind her, her picture, the frame and pills over it, her name, the set's name */
export function card(k, D) {
  const p = part(k), s = [...D.series, ...(D.ny || [])].find((q) => q.id === p.set); if (s && s.look) p.f = 'n' + s.look;   // a New Year card: a ground, a front and a name for each look
 
  return [{ src: `${DIR}under-${p.g}-${p.f}.webp` }, ...(s && s.cut ? [s.page ? { src: `${s.cut}${p.id}${p.f === 'x' ? '-x' : ''}-s.webp`, left: PAD, top: PAD, w: CW, h: CH } : { src: `${s.cut}${p.id}-s.webp`, left: PAD, top: PAD + PH.top, w: CW, h: PH.h }] : []),
    ...[`over-${p.g}-${p.f}${s && s.page && p.f !== 'x' ? '-page' : ''}`, `name-${p.id}-${p.f}`, `set-${p.set}${p.f === 'x' ? '-x' : ''}`].map((n) => ({ src: `${DIR}${n}.webp`, left: PAD, top: PAD }))];
}
/* the whole picture: the ground, then cards (`k`) and layers (`src`) where they stand */
export function layers(o) {
  const give = o.give, any = o.any, one = give.length === 1, at = (k, x) => ({ k, left: x - PAD, top: TOP - PAD });
  if (!o.want.length && !any) {   // several given at once: three of them, the highest finish in front
    if (one) return [{ src: `${DIR}base-gift.jpg` }, at(give[0], 130)];
    const top = [...new Set(give)].sort((a, b) => RANK[part(b).f] - RANK[part(a).f]).slice(0, 3).reverse(), gz = .72, gw = Math.round((CW + 2 * PAD) * gz), gh = Math.round((CH + 2 * PAD) * gz), step = 118, x0 = Math.round((640 - gw - step * (top.length - 1)) / 2);
    return [{ src: `${DIR}base-gifts.jpg` }, ...top.map((k, i) => ({ k, left: x0 + i * step, top: Math.round((H - gh) / 2), w: gw, h: gh }))];
  }
  const x2 = one ? 710 : 772, n = any && RANK[any] < RANK[part(give[0]).f] ? 3 : 1, z = .58, w = Math.round((CW + 2 * PAD) * z), h = Math.round((CH + 2 * PAD) * z);
  return [{ src: `${DIR}base-${one ? 'swap' : 'three'}.jpg` }, ...(one ? [at(give[0], 90)] : give.slice(0, 3).map((k, i) => ({ k, left: Math.round(28 - PAD * z) + i * 196, top: Math.round((H - h) / 2), w, h }))),
    any ? { src: `${DIR}any-${any}-${n}.webp`, left: x2, top: TOP } : at(o.want[0], x2)];
}
/* the words under the picture */
export function words(o, D) {
  const nm = (k) => { const p = part(k); return `${(D.members[p.id] || {}).n || ''} ${FIN[p.f]}`.trim(); }, one = o.give.every((k) => part(k).f === part(o.give[0]).f), give = o.give.length > 1 ? `${one ? FIN[part(o.give[0]).f] + ' ' : ''}${o.give.length} ใบ` : nm(o.give[0]);
  if (!o.want.length && !o.any) return { title: `มีการ์ด ${give} ให้คุณ`, desc: 'กดรับเข้าอัลบั้มของคุณได้เลย' };
  const n = o.any && RANK[o.any] < RANK[part(o.give[0]).f] ? 3 : 1, want = o.any ? `${FIN[o.any]} ใบไหนก็ได้${n > 1 ? ` ${n} ใบ` : ''}` : nm(o.want[0]);
  return { title: `แลกการ์ด ${give} ⇄ ${want}`, desc: 'กดดูการ์ดแล้วตกลงแลกได้เลย' };
}
/* Cloudflare Images takes ten steps a picture at most, so each card is put together first, then the cards are laid on the ground */
export async function picture(o, D, env, site) {
  const got = new Map(), file = (s) => { if (!got.has(s)) got.set(s, fetch(`${site}/${s}`, { cf: { cacheTtl: 86400 } }).then((r) => { if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('no ' + s); return r.arrayBuffer(); })); return got.get(s); };
  const draw = async (L, format) => {
    const bytes = await Promise.all(L.map((l) => l.k ? draw(card(l.k, D), 'image/png').then((r) => r.arrayBuffer()) : file(l.src))), open = (i) => env.IMAGES.input(new Response(bytes[i]).body);
    let im = open(0);
    L.forEach((l, i) => { if (i) im = im.draw(l.w ? open(i).transform({ width: l.w, height: l.h, fit: 'cover' }) : open(i), { left: l.left, top: l.top }); });
    return (await im.output({ format, ...(format === 'image/jpeg' ? { quality: 86 } : {}) })).response();
  };
  return draw(layers(o), 'image/jpeg');
}
