/* The only code in front of the site's files, and only for a link to a card swap or to a pack handed out (run_worker_first in site.wrangler.toml):
 * a chat that opens /cards/gift/<code> is given that giveaway's title (the owner, 27 Dec 2026), and one that opens /cards/trade/<code> is given the page with that offer's own title and picture (worker/cardog.js; the owner, 26 Dec 2026). The page
 * itself is the same; an offer that is gone, or a slow answer, and it goes out just as it is. A change here goes out with the next
 * "Deploy site": a push of this file alone starts none, so run it by hand. */
const API = 'https://api.48thdb.com/cards';
/* these links are for the one they were sent to and soon run out: chats show them, search engines leave them (27 Dec 2026) */
const quiet = (r) => { const res = new Response(r.body, r); res.headers.set('x-robots-tag', 'noindex'); return res; };
export default {
  async fetch(request, env) {
    const url = new URL(request.url), m = /^\/cards\/(trade|gift)\/([A-Za-z0-9]{8})\/?$/.exec(url.pathname);
    if (!m || request.method !== 'GET') return env.ASSETS.fetch(request);
    const gift = m[1] === 'gift', code = m[2].toUpperCase(), ask = fetch(gift ? `${API}/gift?c=${code}` : `${API}/peek/${code}`, { signal: AbortSignal.timeout(1500) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [page, o] = await Promise.all([env.ASSETS.fetch(new Request(new URL('/', url), { headers: { accept: 'text/html' } })), ask]);
    if (gift && o) {
      o.title = o.name ? `${o.name} 🎁 ซองการ์ดเมมเบอร์` : 'รับซองการ์ดเมมเบอร์ฟรี 🎁';
      o.desc = `สุ่มการ์ดเมมเบอร์ ${o.each} ใบ คนละ 1 ซอง มีจำนวนจำกัด`;
      if (o.ny) {   // a New Year box opened late, for those who missed it
        const nm = { 'ny-fire': 'พลุเที่ยงคืน', 'ny-dawn': 'แสงแรก', 'ny-party': 'ปาร์ตี้สติกเกอร์', 'ny-goat': 'ไพ่ปีแพะ' }[o.ny] || '';
        o.title = `${o.name ? o.name + ' ' : ''}🎁 กล่องการ์ดปีใหม่${nm ? ` ลาย${nm}` : ''}`; o.desc = 'เปิดย้อนหลังได้ คนละ 1 ใบ มีจำนวนจำกัด';
      }
    }
    if (!o || !o.title || !page.ok) return quiet(page);
    const set = (v) => ({ element(e) { e.setAttribute('content', v); } }), pic = gift ? `${url.origin}/og-image2.jpg` : `${API}/og/${code}.jpg`;
    const out = new HTMLRewriter()
      .on('meta[property="og:title"]', set(o.title)).on('meta[name="twitter:title"]', set(o.title)).on('meta[property="og:image:alt"]', set(o.title))
      .on('meta[property="og:description"]', set(o.desc)).on('meta[name="twitter:description"]', set(o.desc))
      .on('meta[property="og:image"]', set(pic)).on('meta[name="twitter:image"]', set(pic))
      .on('meta[property="og:url"]', set(`${url.origin}/cards/${m[1]}/${code}`)).transform(page);
    const res = quiet(out); res.headers.delete('etag'); return res;
  },
};
