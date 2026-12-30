/* The pictures already used to check in (checkin.js), remembered by their marks and never kept themselves (likeness.js).
 *
 * One Durable Object for every event, so the same picture is known at another event too, and two people who send it at the same moment are taken
 * one after the other. A picture is written down as "being looked at" before the vision model is asked, and stays or goes with its answer:
 *
 *   POST /claim?e=<event>&u=<account>&d=<day>   the JPEG   -> { ok:true, id } | { ok:false }   used before: the same file, or a copy of it
 *   POST /keep?id=   the check-in went through
 *   POST /drop?id=   it did not: the picture may be sent again
 *
 * One entry: p:<id> -> { e, u, d, t, h, m, w }   u: the account's hash, h: the file's hash, m: the marks (about 3 KB), w: still being looked at.
 * Gone after 120 days. Hashes from before this file (ckh:<event>:<hash> in KV IAM) are taken over once, as o:<hash> -> their last day.
 * The account that sent a picture may send it again at the same event on the same day, as its first answer may have been lost on the way. */
import { gray, look, pack, unpack, alike } from './likeness.js';

const KEEP = 120 * 86400e3, WAIT = 180e3;
const MOST = 8000;                             // pictures remembered, the newest: about 30 MB in memory
const WORK = 20000;                            // how much comparing one check-in may cost, about four seconds; past it the picture is let through
const COST = [1, 5, 40, 120];                  // by how far likeness.js had to look (`end`)

const hex = async (b, n) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, n).map((x) => x.toString(16).padStart(2, '0')).join('');

export class CheckinPhotos {
  constructor(state, env) { this.state = state; this.env = env; this.all = null; this.old = null; this.n = 0; }

  async load() {
    if (this.all) return;
    if (!this.loading) this.loading = (async () => {
      const st = this.state.storage, all = new Map(), old = new Map();
      if (!await st.get('took')) {
        let cursor; do { const r = await this.env.IAM.list({ prefix: 'ckh:', cursor }); for (const k of r.keys) await st.put('o:' + k.name.slice(k.name.lastIndexOf(':') + 1), (k.expiration || 0) * 1000 || Date.now() + KEEP); cursor = r.list_complete ? '' : r.cursor; } while (cursor);
        await st.put('took', Date.now());
      }
      for (const [k, t] of await st.list({ prefix: 'o:' })) old.set(k.slice(2), t);
      for (let last = 'p:', n = 500; n === 500;) { const l = await st.list({ prefix: 'p:', startAfter: last, limit: 500 }); n = l.size; for (const [k, x] of l) { last = k; all.set(k.slice(2), { ...x, m: x.m ? unpack(x.m) : null }); } }
      this.old = old; this.all = all;
    })().finally(() => { this.loading = null; });
    await this.loading;
  }

  async forget() {
    const now = Date.now(), gone = []; await this.load();
    const l = [...this.all].sort((a, b) => b[1].t - a[1].t);
    l.forEach(([id, x], i) => { if (i >= MOST || now - x.t > (x.w ? WAIT : KEEP)) { this.all.delete(id); gone.push('p:' + id); } });
    for (const [h, t] of this.old) if (t < now) { this.old.delete(h); gone.push('o:' + h); }
    for (let i = 0; i < gone.length; i += 100) await this.state.storage.delete(gone.slice(i, i + 100));
  }
  async alarm() { await this.forget(); if (this.all.size || this.old.size) await this.state.storage.setAlarm(Date.now() + 86400e3); }

  /* everything from the first line to `set` runs without a pause: whoever comes second finds the first one's picture */
  claim(e, u, d, h, k) {
    const now = Date.now(), mine = (x) => x.u === u && x.e === e && x.d === d;
    if ((this.old.get(h) || 0) > now) return '';
    const l = [...this.all.values()].filter((x) => !(x.w && now - x.t > WAIT) && !mine(x));
    if (l.some((x) => x.h === h)) return '';
    if (k) {
      l.sort((a, b) => (b.e === e) - (a.e === e) || b.t - a.t);   // this event's first, then the newest
      let work = 0; for (const x of l) { if (!x.m) continue; if (work > WORK) break; const r = alike(x.m, k); if (r.hit) return ''; work += COST[r.end]; }
    }
    const id = `${now.toString(36)}-${(this.n++).toString(36)}-${h.slice(0, 8)}`;
    for (const [i, x] of this.all) if (x.w && mine(x) && x.h === h) this.all.delete(i);
    this.all.set(id, { e, u, d, t: now, h, m: null, w: 1 });
    return id;
  }

  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams, st = this.state.storage, id = q.get('id') || '';
    await this.load();
    if (url.pathname === '/claim') {
      const b = new Uint8Array(await request.arrayBuffer()), u = await hex(new TextEncoder().encode('checkin:' + q.get('u')), 9), h = await hex(b, 16), g = gray(b), k = g && look(g); if (!g) console.warn('photos: a picture that could not be read, known by its file alone');
      const got = this.claim(q.get('e'), u, q.get('d'), h, k); if (!got) return Response.json({ ok: false });
      const x = this.all.get(got), m = k ? pack(k) : null; x.m = m && unpack(m);
      await st.put('p:' + got, { ...x, m });
      if (!await st.getAlarm()) await st.setAlarm(Date.now() + 86400e3);
      return Response.json({ ok: true, id: got });
    }
    const x = this.all.get(id);
    if (x && url.pathname === '/keep') { const y = await st.get('p:' + id); delete x.w; if (y) { delete y.w; await st.put('p:' + id, y); } }
    if (x && url.pathname === '/drop' && x.w) { this.all.delete(id); await st.delete('p:' + id); }
    return Response.json({ ok: !!x });
  }
}
