/* The members' birthday campaigns in the iAM48 app (the owner's word, 13 Dec 2026).
 *
 * Fans give cookies in the app towards a member's birthday billboards. Every campaign has a public page,
 * app.bnk48.com/campaign/<n>, with the total, how many gave and the time left; the numbers run in one sequence and there
 * is no list. One Durable Object reads those pages for everyone and keeps the open campaigns. While a page of the site that
 * shows them is open (a hibernating WebSocket, GET /campaigns with Upgrade) it looks every 20 seconds, every 10 for ten
 * minutes after a total has moved, and tells every screen only when something changed; with nobody looking, the five-minute
 * cron does. GET /campaigns answers the same list. The page shows totals only: never who gave, and one total may be several
 * gifts at once. The tiers are read off each page, because the two groups' differ (BNK48's third is 600,000, CGM48's 500,000, and
 * their billboards are not the same). A page that does not read as expected is left out rather than shown wrong. */

const PAGE = (n) => `https://app.bnk48.com/campaign/${n}`;
const FIRST = 509;                             // the first run reads on from here
const QUIET = 20000, BUSY = 10000, BUSY_FOR = 600000, FIND_EVERY = 600000, SEEN = 120000, OLD = 180000, LOST = 6 * 3600000;

/* what each tier adds to the one before: the three things in the app, then the billboards by place */
export function readTiers(text) {
  const out = [], had = new Set();
  for (const part of text.split(/Tier\s*\d+\s*:/).slice(1)) {
    const m = part.match(/ครบ\s*([\d,]+)\s*คุกกี้([^\n<]*)/);
    if (!m) return null;
    const [inApp, boards = ''] = m[2].split(/Billboards/), got = ['Splash Screen', 'Banner', 'Balloon Message'].filter((k) => inApp.includes(k));
    const places = boards.replace(/ที่/g, ' ').split(/,|และ|พิเศษ|&(?:amp;)?/).map((x) => x.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim())
      .filter((x) => /^[A-Za-z0-9ก-๙ .'-]{3,40}$/.test(x)).map((x) => x.replace(/\b[a-z]/g, (c) => c.toUpperCase()));
    if (boards && !places.length) return null;
    const add = [...new Set([...got, ...places])].filter((x) => !had.has(x));
    add.forEach((x) => had.add(x));
    out.push({ at: +m[1].replace(/,/g, ''), app: add.filter((x) => got.includes(x)), place: add.filter((x) => !got.includes(x)) });
  }
  return out.length && out.every((t, i) => t.at > (i ? out[i - 1].at : 0)) ? out : null;
}

export function readCampaign(html, now) {
  const num = (re) => { const m = html.match(re); return m ? +m[1].replace(/,/g, '') : null; };
  const text = html.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
  const sum = num(/>\s*([\d,]+) Funded\s*</), sup = num(/>\s*([\d,]+) Supporters?\s*</);
  const left = text.match(/Days to go\s*:\s*(\d+)\s*Days?\s*(\d+)\s*hrs?\s*(\d+)\s*mins?/i);
  const iam = (text.match(/img\.bnk48cdn\.net\/member\/(\d+)\//) || [])[1];
  const tiers = readTiers((text.match(/pre-line[^>]*>([\s\S]*?)<\/small>/) || [])[1] || '');
  if (sum == null || sup == null || !left || !iam || !tiers || !/Happy Birthday/i.test(text)) return null;
  const ms = +left[1] * 864e5 + +left[2] * 36e5 + +left[3] * 6e4;
  // the page counts in whole minutes to midnight, so the closing time is the nearest five minutes
  return { iam: +iam, sum, sup, tiers, open: ms > 0, end: Math.round((now + ms) / 3e5) * 3e5 };
}

export class Campaigns {
  constructor(state, env) {
    this.state = state; this.env = env; this.s = null; this.busy = null;
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'o')); } catch (e) {}
  }
  async load() {
    if (!this.s) this.s = (await this.state.storage.get('s')) || { at: 0, tried: 0, found: 0, moved: 0, top: FIRST, known: [], list: [] };
    return this.s;
  }
  body() {
    const s = this.s, now = Date.now();
    // one whose page has not read for six hours is not shown, but still asked for: it comes back by itself
    return { at: new Date(s.at).toISOString(), ok: now - s.at < OLD, top: s.top,
      list: s.list.filter((c) => c.end > now && !(c.badAt && now - c.badAt > LOST)).map((c) => ({ n: c.n, m: c.m, sum: c.sum, sup: c.sup, end: new Date(c.end).toISOString(), tiers: c.tiers })) };
  }
  sig() { const b = this.body(); return JSON.stringify([b.ok, b.list]); }
  async page(n) {
    const res = await fetch(PAGE(n), { headers: { 'user-agent': 'Mozilla/5.0 (48thDb campaigns; 48thdb.com)', accept: 'text/html' },
      cf: { cacheTtl: 0 }, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`iAM48 said ${res.status}`);
    return res.text();
  }
  look(find) { return (this.busy = this.busy || this.run(find).finally(() => { this.busy = null; })); }
  async run(find) {
    const s = await this.load(), now = Date.now(), was = this.sig();
    s.tried = now;
    let good = 0;
    await Promise.all(s.list.map(async (c) => {
      try {
        const html = await this.page(c.n), r = html && readCampaign(html, Date.now());
        if (!r) throw new Error('unread');
        good++; delete c.bad; delete c.badAt;
        c.tiers = r.tiers;
        if (r.sum !== c.sum || r.sup !== c.sup) { c.sum = r.sum; c.sup = r.sup; s.moved = now; }
        if (!r.open) c.end = Math.min(c.end, now); else if (Math.abs(r.end - c.end) > 6e5) c.end = r.end;
      } catch (e) { c.badAt = c.badAt || now; }
    }));
    // kept until it closes, however long the app is down: dropped after 40 bad looks, ten minutes of maintenance took a card off for good
    s.list = s.list.filter((c) => c.end > now);
    let found = false;
    if (find || now - s.found > FIND_EVERY) found = await this.find(now);
    if (good || (found && !s.list.length)) s.at = Date.now();
    await this.state.storage.put('s', s);
    if (this.sig() !== was) this.tell();
  }
  /* new campaigns: the numbers after the highest one known, and the few before it that answered 404 last time */
  async find(now) {
    const s = this.s, ids = ((await this.env.IAM.get('ids', 'json')) || {}).ids || {}, who = {};
    for (const [m, iam] of Object.entries(ids)) who[iam] = m;
    if (!Object.keys(who).length) return false;
    const ask = [];
    for (let n = Math.max(FIRST + 1, s.top - 5); n <= s.top + 12; n++) if (!s.known.includes(n)) ask.push(n);
    let failed = 0;
    await Promise.all(ask.map(async (n) => {
      try {
        const html = await this.page(n);
        // a maintenance page answers for every number: taken for campaigns, it moved the walk past the real ones for good
        if (!html || !/\bFunded\b/.test(html)) return;
        s.top = Math.max(s.top, n);
        const r = readCampaign(html, Date.now());
        if (r && r.open && !who[r.iam]) return;      // someone the member list does not have yet: asked again next time
        s.known.push(n);
        if (r && r.open) s.list.push({ n, m: who[r.iam], sum: r.sum, sup: r.sup, end: r.end, tiers: r.tiers });
      } catch (e) { failed++; }
    }));
    s.list.sort((a, b) => a.n - b.n);
    s.known = s.known.filter((n) => n >= s.top - 8);
    if (failed < ask.length) s.found = now;
    return failed < ask.length;
  }
  tell() {
    const msg = JSON.stringify(this.body());
    for (const ws of this.state.getWebSockets()) try { ws.send(msg); } catch (e) {}
  }
  /* the sockets still pinging; one a phone froze is let go, and its page opens a new one when it comes back */
  watching() {
    const now = Date.now(); let n = 0;
    for (const ws of this.state.getWebSockets()) {
      let seen = (ws.deserializeAttachment() || {}).at || 0;
      try { const t = this.state.getWebSocketAutoResponseTimestamp(ws); if (t) seen = Math.max(seen, t.getTime()); } catch (e) {}
      if (now - seen > SEEN) { try { ws.close(1000, 'idle'); } catch (e) {} } else n++;
    }
    return n;
  }
  async alarm() {
    if (!this.watching()) return;
    try { await this.look(); } catch (e) {}
    await this.state.storage.setAlarm(Date.now() + (Date.now() - this.s.moved < BUSY_FOR ? BUSY : QUIET));
  }
  async fetch(request) {
    const s = await this.load(), path = new URL(request.url).pathname;
    if (path === '/tick') { await this.look(); return new Response('ok'); }
    if (path === '/ws') {
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ at: Date.now() });
      pair[1].send(JSON.stringify(this.body()));
      if ((await this.state.storage.getAlarm()) == null) await this.state.storage.setAlarm(Date.now() + 500);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (Date.now() - s.tried > QUIET) await this.look();
    return Response.json(this.body());
  }
  webSocketMessage() {}
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {} }
  webSocketError() {}
}

const stubOf = (env) => env.CAMPAIGNS.get(env.CAMPAIGNS.idFromName('site'));
export const campaignTick = (env) => env.CAMPAIGNS ? stubOf(env).fetch('https://campaigns/tick') : Promise.resolve();

export async function campaignRoute(request, env, url, headers) {
  if (url.pathname !== '/campaigns') return null;
  if (!env.CAMPAIGNS) return new Response(JSON.stringify({ error: 'not-configured' }), { status: 503, headers });
  if (request.headers.get('upgrade') === 'websocket') {
    if (!/^https:\/\/(www\.)?48thdb\.com$/.test(request.headers.get('origin') || '')) return new Response('not from the site', { status: 403 });
    return stubOf(env).fetch(new Request('https://campaigns/ws', request));
  }
  if (request.method !== 'GET') return new Response(JSON.stringify({ error: 'GET only' }), { status: 405, headers });
  try {
    const r = await stubOf(env).fetch('https://campaigns/list');
    return new Response(await r.text(), { status: r.status, headers: { ...headers, 'cache-control': 'public, max-age=10' } });
  } catch (e) { return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 502, headers }); }
}
