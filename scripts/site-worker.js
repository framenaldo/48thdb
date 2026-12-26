/* The only code in front of the site's files, and only for a card swap's link (run_worker_first in site.wrangler.toml): a chat that opens
 * /cards/trade/<code> is given the page with that offer's own title and picture (worker/cardog.js; the owner, 26 Dec 2026). The page
 * itself is the same; an offer that is gone, or a slow answer, and it goes out just as it is. A change here goes out with the next
 * "Deploy site": a push of this file alone starts none, so run it by hand. */
const API = 'https://api.48thdb.com/cards';
export default {
  async fetch(request, env) {
    const url = new URL(request.url), m = /^\/cards\/trade\/([A-Za-z0-9]{8})\/?$/.exec(url.pathname);
    if (!m || request.method !== 'GET') return env.ASSETS.fetch(request);
    const code = m[1].toUpperCase(), ask = fetch(`${API}/peek/${code}`, { signal: AbortSignal.timeout(1500) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [page, o] = await Promise.all([env.ASSETS.fetch(new Request(new URL('/', url), { headers: { accept: 'text/html' } })), ask]);
    if (!o || !o.title || !page.ok) return page;
    const set = (v) => ({ element(e) { e.setAttribute('content', v); } }), pic = `${API}/og/${code}.jpg`;
    const out = new HTMLRewriter()
      .on('meta[property="og:title"]', set(o.title)).on('meta[name="twitter:title"]', set(o.title)).on('meta[property="og:image:alt"]', set(o.title))
      .on('meta[property="og:description"]', set(o.desc)).on('meta[name="twitter:description"]', set(o.desc))
      .on('meta[property="og:image"]', set(pic)).on('meta[name="twitter:image"]', set(pic))
      .on('meta[property="og:url"]', set(`${url.origin}/cards/trade/${code}`)).transform(page);
    const res = new Response(out.body, out); res.headers.delete('etag'); return res;
  },
};
