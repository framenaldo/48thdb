/* Who is on the site just now — for the owner's visitors card only (the owner's word, 10 Dec 2026).
 *
 * Every open page of 48thdb.com holds one WebSocket here (GET /online with Upgrade). The page names only a random
 * device id it made itself (localStorage, nothing about the reader), the screen it is on, and whether the tab is
 * hidden. The sockets hibernate: a ping every 45 s is answered by the runtime without waking the object
 * (setWebSocketAutoResponse), and its time tells a live page from one a phone froze without closing.
 * GET /online (no Upgrade) answers the owner's sign-in only: people (devices), of them looking right now (a tab in
 * front), and the screens they are on. Nothing is stored; the count is the sockets open at that moment. */

const FRESH = 120000;   // a socket counts while its last ping is under two minutes old

export class Online {
  constructor(state) {
    this.state = state;
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'o')); } catch (e) {}
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/count') return Response.json(this.count());
    const pair = new WebSocketPair();
    this.state.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ d: request.headers.get('x-d'), v: request.headers.get('x-v') || '', h: 0, at: Date.now() });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  count() {
    const now = Date.now(), devs = new Map();
    let tabs = 0;
    for (const ws of this.state.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (!a.d) continue;
      let seen = a.at || 0;
      try { const t = this.state.getWebSocketAutoResponseTimestamp(ws); if (t) seen = Math.max(seen, t.getTime()); } catch (e) {}
      if (now - seen > FRESH) continue;
      tabs++;
      const o = devs.get(a.d) || { v: a.v, look: false };
      if (!a.h && !o.look) { o.look = true; o.v = a.v; }
      devs.set(a.d, o);
    }
    const views = {};
    let look = 0;
    for (const o of devs.values()) { if (o.look) look++; const k = o.v || 'feed'; views[k] = (views[k] || 0) + 1; }
    return { at: now, people: devs.size, look, tabs, views: Object.entries(views).sort((x, y) => y[1] - x[1]) };
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 200) return;
    let m; try { m = JSON.parse(msg); } catch (e) { return; }
    const a = ws.deserializeAttachment() || {};
    if (typeof m.v === 'string') a.v = m.v.slice(0, 40);
    if ('h' in m) a.h = m.h ? 1 : 0;
    a.at = Date.now();
    ws.serializeAttachment(a);
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {} }
  webSocketError() {}
}

/* /online: the page's socket (Upgrade, ?d=<device id>&v=<screen>), or the owner's count. */
export async function onlineRoute(request, env, url, { owner, headers }) {
  if (url.pathname !== '/online') return null;
  const own = { ...headers, 'cache-control': 'private, no-store' };
  if (!env.ONLINE) return new Response(JSON.stringify({ error: 'not-configured' }), { status: 503, headers: own });
  const stub = env.ONLINE.get(env.ONLINE.idFromName('site'));
  if (request.headers.get('upgrade') === 'websocket') {
    const origin = request.headers.get('origin') || '';
    if (!/^https:\/\/(www\.)?48thdb\.com$/.test(origin)) return new Response('not from the site', { status: 403 });
    const d = url.searchParams.get('d') || '';
    if (!/^[a-z0-9]{8,24}$/.test(d)) return new Response('bad device', { status: 400 });
    const fwd = new Request('https://online/ws', request);
    fwd.headers.set('x-d', d);
    fwd.headers.set('x-v', (url.searchParams.get('v') || '').slice(0, 40));
    return stub.fetch(fwd);
  }
  if (request.method !== 'GET') return new Response(JSON.stringify({ error: 'GET only' }), { status: 405, headers: own });
  if (!(await owner(request, env))) return new Response(JSON.stringify({ error: 'owner only' }), { status: 403, headers: own });
  const r = await stub.fetch('https://online/count');
  return new Response(await r.text(), { headers: own });
}
