/* The clips sent to an activity (cards.js): which clip a link is, and whose channel, so the owner's list can say so (the owner, 31 Dec 2026).
   A full link says both by itself. A link shared from an app is a short one, and is followed to the full one: only on the sites a clip may be on, each hop looked at
   before it is asked, a few seconds at most. One that will not open is shown as it was sent */
export const ACT_HOSTS = /(^|\.)(tiktok\.com|instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be|x\.com|twitter\.com)$/;
const on = (h, d) => h === d || h.endsWith('.' + d), NAME = /^[\w.-]{2,50}$/, HOPS = 4, WAIT = 5000;
const link = (t) => { try { const u = new URL(t); return u.protocol === 'https:' && !u.username && !u.password && !u.port && ACT_HOSTS.test(u.hostname) ? u : null; } catch (e) { return null; } };
/* { i: the clip, n: the channel's name or '' }, or null when the link does not say */
export function clipOf(t) {
  const u = link(t); if (!u) return null;
  const h = u.hostname, p = u.pathname, q = (k) => u.searchParams.get(k) || ''; let m;
  const is = (s, i, n) => ({ i: `${s}:${i}`, n: NAME.test(n || '') ? n : '' });
  if (on(h, 'tiktok.com')) return (m = /^\/@([^/]*)\/(?:video|photo)\/(\d{8,25})(?:\/|$)/.exec(p)) ? is('tt', m[2], m[1]) : (m = /^\/(?:v|embed(?:\/v\d)?|player\/v\d)\/(\d{8,25})(?:\.html|\/|$)/.exec(p)) ? is('tt', m[1]) : null;
  if (on(h, 'youtu.be')) return (m = /^\/([\w-]{11})(?:\/|$)/.exec(p)) ? is('yt', m[1]) : null;
  if (on(h, 'youtube.com')) return (m = /^\/(?:shorts|live|embed|v)\/([\w-]{11})(?:\/|$)/.exec(p) || (p === '/watch' && /^([\w-]{11})$/.exec(q('v')))) ? is('yt', m[1]) : null;
  if (on(h, 'instagram.com')) return (m = /^\/(?:([\w.]+)\/)?(?:p|reels?|tv)\/([\w-]{5,60})(?:\/|$)/.exec(p)) && m[1] !== 'share' ? is('ig', m[2], m[1]) : null;
  if (on(h, 'facebook.com')) return (m = /^\/reel\/(\d{6,25})(?:\/|$)/.exec(p) || (/^\/(?:watch\/?|video\.php)$/.test(p) && /^(\d{6,25})$/.exec(q('v')))) ? is('fb', m[1]) : (m = /^\/([\w.]+)\/videos\/(?:[^/]+\/)?(\d{6,25})(?:\/|$)/.exec(p)) ? is('fb', m[2], /^\d+$/.test(m[1]) ? '' : m[1]) : null;
  if (on(h, 'x.com') || on(h, 'twitter.com')) return (m = /^\/(\w+)\/(?:web\/)?status\/(\d{5,25})(?:\/|$)/.exec(p)) ? is('x', m[2], m[1] === 'i' ? '' : m[1]) : null;
  return null;
}
/* a link that only another page can say the clip of */
export function short(t) {
  const u = link(t); if (!u) return false; const h = u.hostname, p = u.pathname;
  return on(h, 'fb.watch') || /^v[mt]\.tiktok\.com$/.test(h) || (on(h, 'tiktok.com') && /^\/t\/\w/.test(p)) || ((on(h, 'facebook.com') || on(h, 'instagram.com')) && /^\/share\/\w/.test(p));
}
/* where it leads, as clipOf says it, or null. Asks for the short link alone, never for the clip's own page */
export async function follow(t, ask = fetch) {
  const stop = AbortSignal.timeout(WAIT); let at = t;
  try {
    for (let i = 0; i < HOPS && link(at); i++) {
      const r = await ask(at, { redirect: 'manual', signal: stop, headers: { 'user-agent': 'Mozilla/5.0 (48thDb clips; 48thdb.com)' } }); if (r.body) r.body.cancel().catch(() => {});
      const to = r.status >= 300 && r.status < 400 && r.headers.get('location'); if (!to) return null;
      const u = new URL(to, at); if (u.protocol === 'http:') u.protocol = 'https:'; at = u.href; const c = clipOf(at); if (c) return c;
    }
  } catch (e) { /* no answer in time */ }
  return null;
}
/* many of them, a few at a time: [[link, what it is or null]] */
export async function followAll(l, ask = fetch) { const out = [], left = [...l]; await Promise.all(Array.from({ length: Math.min(6, left.length) }, async () => { for (let t; (t = left.shift());) out.push([t, await follow(t, ask)]); })); return out; }
