/* The picture a chat shows for a swap's link: the cards themselves, side by side (the owner, 26 Dec 2026). It is put together here, on
 * the server, from the offer and the site's own files, so nobody can put a picture of their own under this address: Cloudflare Images
 * (binding IMAGES, free up to 5,000 different pictures a month; past that, or on any trouble, the site's usual picture goes out instead).
 * The layers are in og/cards-1/, cut out of the page's own cards by scripts/cards/make-og.mjs: run it after a new set or a new member,
 * and give the folder a new number when a layer that is already out changes. */
export const DIR = 'og/cards-1/', W = 1200, H = 630, CW = 400, CH = 568, PAD = 30, TOP = 31, PH = { top: 15, h: 454 };
const FIN = { c: 'Common', h: 'Holo', g: 'Gold' }, RANK = { c: 0, h: 1, g: 2 }, part = (k) => { const [set, id, f] = k.split(':'); return { set, id, f, g: /^cgm/.test(id) ? 'cgm' : 'bnk' }; };

/* one card at x: what is behind her, her picture, the frame and pills over it, her name, the set's name */
function card(k, x, D, z = 1) {
  const p = part(k), s = D.series.find((q) => q.id === p.set);
  const at = z === 1 ? (l) => l : (l) => { const w = l.w || (l.pad ? CW + 2 * PAD : CW), h = l.h || (l.pad ? CH + 2 * PAD : CH), r = Math.round; return { src: l.src, left: r(x + (l.left - x) * z), top: r((H - CH * z) / 2 + (l.top - TOP) * z), w: r(w * z), h: r(h * z) }; };
  return [{ src: `${DIR}under-${p.g}-${p.f}.webp`, left: x - PAD, top: TOP - PAD, pad: 1 }, ...(s && s.cut ? [{ src: `${s.cut}${p.id}-s.webp`, left: x, top: TOP + PH.top, w: CW, h: PH.h }] : []),
    { src: `${DIR}over-${p.g}-${p.f}.webp`, left: x, top: TOP }, { src: `${DIR}name-${p.id}-${p.f}.webp`, left: x, top: TOP }, { src: `${DIR}set-${p.set}.webp`, left: x, top: TOP }].map(at);
}
export function layers(o, D) {
  const give = o.give, any = o.any, one = give.length === 1;
  if (!o.want.length && !any) return [{ src: `${DIR}base-gift.jpg` }, ...card(give[0], 130, D)];
  const x2 = one ? 710 : 772, n = any && RANK[any] < RANK[part(give[0]).f] ? 3 : 1;
  return [{ src: `${DIR}base-${one ? 'swap' : 'three'}.jpg` }, ...(one ? card(give[0], 90, D) : give.slice(0, 3).flatMap((k, i) => card(k, 28 + i * 196, D, .58))),
    ...(any ? [{ src: `${DIR}any-${any}-${n}.webp`, left: x2, top: TOP }] : card(o.want[0], x2, D))];
}
/* the words under the picture */
export function words(o, D) {
  const nm = (k) => { const p = part(k); return `${(D.members[p.id] || {}).n || ''} ${FIN[p.f]}`.trim(); }, give = o.give.length > 1 ? `${FIN[part(o.give[0]).f]} ${o.give.length} ใบ` : nm(o.give[0]);
  if (!o.want.length && !o.any) return { title: `มีการ์ด ${give} ให้คุณ`, desc: 'กดรับเข้าอัลบั้มของคุณได้เลย' };
  const n = o.any && RANK[o.any] < RANK[part(o.give[0]).f] ? 3 : 1, want = o.any ? `${FIN[o.any]} ใบไหนก็ได้${n > 1 ? ` ${n} ใบ` : ''}` : nm(o.want[0]);
  return { title: `แลกการ์ด ${give} ⇄ ${want}`, desc: 'กดดูการ์ดแล้วตกลงแลกได้เลย' };
}
export async function picture(o, D, env, site) {
  const L = layers(o, D), body = new Map();
  await Promise.all([...new Set(L.map((l) => l.src))].map(async (s) => { const r = await fetch(`${site}/${s}`, { cf: { cacheTtl: 86400 } }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('no ' + s); body.set(s, await r.arrayBuffer()); }));
  const open = (s) => env.IMAGES.input(new Response(body.get(s)).body);
  let im = open(L[0].src);
  for (const l of L.slice(1)) im = im.draw(l.w ? open(l.src).transform({ width: l.w, height: l.h, fit: 'cover' }) : open(l.src), { left: l.left, top: l.top });
  return (await im.output({ format: 'image/jpeg', quality: 86 })).response();
}
