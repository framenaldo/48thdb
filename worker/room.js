/* The cats' shared room (ห้องรวมแมว): a Durable Object holding the WebSockets of everyone who has the room open, and the life of the cats in it.
 * A cat that has been in keeps coming by on her own (the owner's word, 15 Nov 2026: "น้องจะมาตอนไหนก็ได้"): the room keeps a roster — id, name, look,
 * collar, when her owner last came, strokes she got meanwhile — and which of them are in just now follows from the clock (roomIn in catlife.js).
 * Since 27 Dec 2026 the room is a long one with more rooms behind it, and what every cat does there is worked out here (catlife.js), about a minute
 * ahead, when a page asks for more: each page draws the same cats doing the same things by the clock, and nothing runs while nobody is watching.
 * Gone from the roster 14 days after her owner last came, or at once when they ask (leave). Only the cat is shown, never who owns her; the id is a
 * hash of the account. Sockets hibernate, so an idle room costs nothing.
 *
 *   in   {t:'hi', v:2, cat:{n, sp, col, born, w, sex, nl}}   first, once
 *        {t:'look', r}                                   show me room r (-1: the one my cat is in)
 *        {t:'more', r}                                   what I was told runs out soon
 *        {t:'pet', id}                                   a stroke for somebody's cat
 *        {t:'leave'}                                     take her off the roster
 *   out  {t:'in', me, now, pets}  to the one who came in, then
 *        {t:'cats', r, n:[cats in each room], now, h, b, c:[[id, cat, items]]}   one room up to h (see catlife.js), again whenever something changes
 *        {t:'pet', id, by} · {t:'full'}
 *
 * A page from before that day (no v) moves its own cat and says what she is doing: it is still answered, among its own kind —
 *   in   {t:'st', a, x, tx, dir, d}   out  {t:'room', me, now, pets, live, roster} · {t:'join'} · {t:'st'} · {t:'bye'} · {t:'left'}
 */
import { makeLife, roomIn } from './catlife.js';
import SPOTS from '../bg/catroom/spots.json'; import MORE from '../bg/catroom/spots-2.json';

// in the order of LOOKS in catroom.js: the first four share their places, the others have their own
const LIFE = makeLife([SPOTS, SPOTS, SPOTS, SPOTS, ...['thai', 'space', 'library', 'stage', 'bakery', 'green', 'deep', 'arcade', 'fair', 'train', 'castle', 'cabin'].map((k) => MORE[k])]);
const AHEAD = 75e3, ENOUGH = 35e3, STALE = 4 * 60e3;

const ROOM_MAX = 400, ROSTER_MAX = 800, ROSTER_DAYS = 14;
const ACTS = new Set(['sit', 'walk', 'jump', 'loaf', 'stand', 'sleep', 'purr', 'eat', 'bat']);
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

function cleanCat(c) {
  if (!c || typeof c !== 'object') return null;
  const n = String(c.n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12);
  const sp = String(c.sp || '');
  const col = String(c.col || '');
  if (!n || !/^[a-z0-9_-]{1,24}$/i.test(sp) || !/^#[0-9a-f]{6}$/i.test(col)) return null;
  const out = { n, sp, col, born: num(c.born, 0, 4e12, 0) }, w = Math.round(num(c.w, -.3, .8, 0) * 10) / 10;
  if (w) out.w = w; if (c.nl) out.nl = 1; if (c.sex === 'm' || c.sex === 'f') out.sex = c.sex;
  return out;
}
function cleanSt(m) {
  if (!ACTS.has(m.a)) return null;
  return { a: m.a, x: num(m.x, 0, 1, .5), tx: num(m.tx, 0, 1, .5), dir: m.dir < 0 ? -1 : 1, d: num(m.d, 0, 120, 2), f: num(m.f, 0, 2, 0) | 0 };
}

export class CatRoom {
  constructor(state) { this.state = state; }
  async roster() { return (await this.state.storage.get('roster')) || {}; }
  async keep(r) {
    const now = Date.now(); let ids = Object.keys(r);
    for (const id of ids) if (now - (r[id].at || 0) > ROSTER_DAYS * 864e5) delete r[id];
    ids = Object.keys(r);
    if (ids.length > ROSTER_MAX) ids.sort((a, b) => r[a].at - r[b].at).slice(0, ids.length - ROSTER_MAX).forEach((id) => delete r[id]);
    await this.state.storage.put('roster', r);
  }
  // ---- the life of the rooms
  live() { return new Set(this.state.getWebSockets().map((o) => o.deserializeAttachment()).filter((b) => b && b.cat && !b.gone).map((b) => b.id)); }
  /* the rooms worked out far enough ahead. Nobody watching for a few minutes: they are begun afresh, as if somebody had been. */
  async life(now, to = 0) {
    const r = await this.roster(), live = this.live(), cat = (id) => r[id] && r[id].cat;
    const who = (t) => Object.keys(r).filter((id) => live.has(id) || roomIn(id, t)), stay = (id, t) => !!r[id] && (live.has(id) || roomIn(id, t)); stay.here = (id) => live.has(id);
    let st = this.st || (await this.state.storage.get('life'));
    if (!st || !st.rooms || st.l !== LIFE.looks || now - st.h > STALE) st = LIFE.begin(who(now), cat, now);
    st.rooms.forEach((room) => { for (const id in room.cats) if (!room.cats[id].bye && !stay(id, now)) room.cats[id].bye = now; });
    if (st.h < now) to = Math.max(to, now + AHEAD);
    if (to >= st.h) LIFE.run(st, to, who, stay, cat);
    LIFE.trim(st, now); this.st = st; return st;
  }
  async save() { await this.state.storage.put('life', this.st); }
  room(i, now) { const st = this.st, n = LIFE.count(st); i = Math.max(0, Math.min(n.length - 1, i | 0)); return JSON.stringify({ t: 'cats', r: i, n, now, h: st.h, b: now, c: LIFE.show(st, i, now) }); }
  // each page gets the room it is looking at
  tell(now, only) {
    const made = new Map();
    for (const o of this.state.getWebSockets()) {
      const a = o.deserializeAttachment(); if (!a || a.v !== 2 || !a.cat || a.gone || (only && o !== only)) continue;
      const i = Math.min(a.r || 0, this.st.rooms.length - 1); if (!made.has(i)) made.set(i, this.room(i, now)); try { o.send(made.get(i)); } catch (e) {}
    }
  }
  others(ws) { return this.state.getWebSockets().filter((o) => o !== ws); }
  cast(msg, but, all) {
    const s = JSON.stringify(msg);
    for (const o of this.state.getWebSockets()) { if (o !== but && (all || (o.deserializeAttachment() || {}).v !== 2)) { try { o.send(s); } catch (e) {} } }
  }
  async fetch(request) {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ n: this.state.getWebSockets().filter((o) => (o.deserializeAttachment() || {}).cat).length, v: 2, max: ROOM_MAX, known: Object.keys(await this.roster()).length }),
        { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
    }
    const id = request.headers.get('x-cat-id') || '';
    const pair = new WebSocketPair();
    const all = this.state.getWebSockets();
    // the same account again (another tab, a reload): the newer page takes her over
    for (const o of all) { const a = o.deserializeAttachment(); if (a && a.id === id) { a.gone = true; o.serializeAttachment(a); try { o.close(4001, 'again'); } catch (e) {} } }
    this.state.acceptWebSocket(pair[1]);
    if (all.filter((o) => !(o.deserializeAttachment() || {}).gone).length >= ROOM_MAX) {
      pair[1].serializeAttachment({ id, gone: true });
      pair[1].send(JSON.stringify({ t: 'full' })); pair[1].close(4002, 'full');
    } else pair[1].serializeAttachment({ id, lt: 0 });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 600) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment(); if (!a || a.gone || !m) return;
    const now = Date.now();
    if (m.t === 'hi') {
      const cat = cleanCat(m.cat); if (!cat) { ws.close(4003, 'cat'); return; }
      a.cat = cat; a.v = m.v === 2 ? 2 : 1; ws.serializeAttachment(a);
      const r = await this.roster(), pets = (r[a.id] && r[a.id].pets) || 0;
      r[a.id] = { cat, at: now, pets: 0 }; await this.keep(r);
      // she is in already, on a visit of her own, or comes in by the door now
      await this.life(now); const was = LIFE.has(this.st, a.id); if (was < 0) LIFE.enter(this.st, a.id, cat, now + 500); else { const q = this.st.rooms[was].cats[a.id]; q.c = cat; q.bye = 0; }
      await this.life(now, now + AHEAD); a.r = Math.max(0, LIFE.has(this.st, a.id)); ws.serializeAttachment(a); await this.save();
      if (a.v === 2) { ws.send(JSON.stringify({ t: 'in', me: a.id, now, pets })); this.tell(now); this.cast({ t: 'join', id: a.id, cat }, ws); return; }
      this.tell(now);
      const live = this.others(ws).map((o) => o.deserializeAttachment()).filter((b) => b && b.cat && !b.gone).map((b) => ({ id: b.id, st: b.st || null }));
      const roster = Object.keys(r).filter((id) => id !== a.id).map((id) => ({ id, cat: r[id].cat }));
      ws.send(JSON.stringify({ t: 'room', me: a.id, now, pets, live, roster }));
      this.cast({ t: 'join', id: a.id, cat }, ws);
      return;
    }
    if (!a.cat) return;
    if (m.t === 'look' || m.t === 'more') {
      if (now - (a.kt || 0) < 120) return; a.kt = now;
      ws.serializeAttachment(a);
      await this.life(now); if (m.t === 'look') { const w = num(m.r, -1, 30, 0) | 0; a.r = w < 0 ? Math.max(0, LIFE.has(this.st, a.id)) : w; ws.serializeAttachment(a); }
      const far = this.st.h - now > ENOUGH; if (!far) { await this.life(now, now + AHEAD); await this.save(); }
      this.tell(now, far ? ws : null); return;
    }
    if (m.t === 'st') {
      if (now - (a.lt || 0) < 200) return;   // a cat does not change her mind five times a second
      const st = cleanSt(m); if (!st) return;
      if (a.v === 2) return;
      a.lt = now; a.st = st; ws.serializeAttachment(a);
      this.cast({ t: 'st', id: a.id, ...st }, ws);
      return;
    }
    if (m.t === 'pet') {
      if (now - (a.pt || 0) < 700 || typeof m.id !== 'string' || m.id.length > 40) return;
      a.pt = now; ws.serializeAttachment(a);
      this.cast({ t: 'pet', id: m.id, by: a.id }, ws, true);
      // her owner is not here to see it: kept for when they next come
      if (!this.state.getWebSockets().some((o) => { const b = o.deserializeAttachment(); return b && b.id === m.id && b.cat && !b.gone; })) {
        const r = await this.roster(); if (r[m.id]) { r[m.id].pets = Math.min(999, (r[m.id].pets || 0) + 1); await this.state.storage.put('roster', r); }
      }
      return;
    }
    if (m.t === 'leave') {
      const r = await this.roster(); delete r[a.id]; await this.state.storage.put('roster', r);
      this.cast({ t: 'left', id: a.id }, ws); a.gone = true; ws.serializeAttachment(a); try { ws.close(1000, 'left'); } catch (e) {}
      await this.life(now); LIFE.drop(this.st, a.id); await this.save(); this.tell(now);
    }
  }
  // her owner has closed the room: she stays for the rest of her own visit, or makes for the door
  async left(ws) {
    const a = ws.deserializeAttachment(); if (!a || !a.cat || a.gone) return;
    a.gone = true; ws.serializeAttachment(a); this.cast({ t: 'bye', id: a.id }, ws);
    const now = Date.now(); if (roomIn(a.id, now) || !this.state.getWebSockets().some((o) => o !== ws && !(o.deserializeAttachment() || {}).gone)) return;
    await this.life(now); LIFE.off(this.st, a.id, now + 700); await this.life(now, now + AHEAD); await this.save(); this.tell(now);
  }
  async webSocketClose(ws, code) { await this.left(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) {} }
  async webSocketError(ws) { await this.left(ws); }
}

/* /room — how many cats are in (GET), or the socket (GET with Upgrade, ?t=<Firebase ID token>: a WebSocket cannot carry
 * a header from a page). The token is checked here, and the room is given only a hash of the account. */
export async function roomRoute(request, env, url, claims) {
  if (url.pathname !== '/room') return null;
  if (!env.ROOM) return new Response(JSON.stringify({ error: 'not-configured' }), { status: 503, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  const stub = env.ROOM.get(env.ROOM.idFromName('room-1'));
  if (request.headers.get('upgrade') !== 'websocket') return stub.fetch('https://room/count');
  const tok = url.searchParams.get('t') || '';
  const c = await claims(new Request('https://x/', { headers: { authorization: `Bearer ${tok}` } })).catch(() => null);
  if (!c) return new Response('sign in first', { status: 401 });
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`cat-room:${c.sub}`));
  const id = [...new Uint8Array(h)].slice(0, 9).map((b) => b.toString(16).padStart(2, '0')).join('');
  const fwd = new Request('https://room/ws', request); fwd.headers.set('x-cat-id', id);
  return stub.fetch(fwd);
}
