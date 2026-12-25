/* การ์ดเมมเบอร์ (the owner's word, 18 Dec 2026): packs to open, an album, trades and gifts between readers.
 *
 * The cards live here, not in the reader's own Firestore record, because a reader can write that record: anyone could
 * give themselves every Gold card, and with trades the fakes would reach other people. One Durable Object (CardBank,
 * binding CARDS) keeps every album and does every swap, one request at a time, so a trade never leaves one side with
 * both cards. Readers are known by a hash of their Firebase uid (the sign-in token is checked in cardsRoute); no name,
 * e-mail or uid is kept, and nothing here can tell anyone who owns which card. Nothing costs money.
 *
 * The sets and the members' facts come from the site's own data/cards.json (scripts/make-cards-data.mjs).
 * A card is "<set>:<member id>:<finish>", the finish c (Common), h (Holo) or g (Gold). Every member in a set comes out at
 * the same odds; only the finish is rare.
 *
 * Packs, five cards each, from the newest open set:
 *   day  one a day (Thai date)
 *   ck   one for each event the reader checked in at by photo (checkin.js keeps ck:<event>:<uid> in KV IAM)
 *   cat  every five days, for five days in a row with all the cat's bars over 90 (told by the page: the cat lives on the
 *        reader's device, so this one can be fibbed; at most one pack in five days, which is why it is allowed)
 *   ch   the daily challenge passed: the quiz (10 of 10), on Mondays the photo game (5 in a row), on Thursdays the
 *        ordering game (2 of 2). Same questions for everyone on a day, one try, answers checked and timed here.
 *
 *   GET  /cards/me                         -> { album, packs, offers, today }
 *   POST /cards/open     { kind, e?, days? } -> { cards:[{ k, no }], album, packs }
 *   POST /cards/ch/start                   -> { type, n, i, q, limit }
 *   POST /cards/ch/answer { a }            -> { ok, i, next?, passed?, right? }
 *   GET  /cards/img?t=<token>              -> a photo for the photo game, by a token that does not name her
 *   POST /cards/trade/new  { give:[k], want:[k] } -> { code }     (want empty: a gift)
 *   GET  /cards/trade?c=<code>             -> { give, want, mine, can, exp }
 *   POST /cards/trade/accept { c }         -> { ok, album }
 *   POST /cards/trade/cancel { c }         -> { ok }
 */

const SITE = 'https://48thdb.com';
// A copy of data/cards.json, built into the Worker: used only when the site's own copy can't be read (the preview link,
// or before the cards reach 48thdb.com). The site's copy wins whenever it is there, so new sets need no Worker deploy.
import BUILT from '../data/cards.json';
const DAY = 86400e3, TRADE_TTL = 7 * DAY, OPEN_MAX = 5, NEW_PER_DAY = 10, TAKE_PER_DAY = 10, CAT_EVERY = 5;
const ODDS = { normal: { g: .05, h: .2 }, cat: { g: .15, h: .45 } };
const thDay = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
const thWeekday = (ms = Date.now()) => new Date(ms + 7 * 3600e3).getUTCDay();
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const KEY = /^s\d{1,3}:[a-z]+-[\w-]{1,40}:[chg]$/;
const M_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

/* a small seeded generator, so a day's questions are the same for everyone */
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, r) => a[Math.floor(r() * a.length)];
const code8 = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

/* ---------- the daily challenge ---------- */
const CH = {
  quiz: { n: 10, limit: 12, need: 10 },
  photo: { n: 5, limit: 15, need: 5 },
  order: { n: 2, limit: 45, need: 2 },
};
export const chType = (ms = Date.now()) => ({ 1: 'photo', 4: 'order' }[thWeekday(ms)] || 'quiz');

export function quizQuestions(D, day) {
  const r = rng('quiz:' + day), ids = Object.keys(D.members), M = D.members, out = [], used = new Set();
  const name = (id) => M[id].n;
  const four = (good, pool, key) => {      // the answer and three others that differ from it and from each other
    const others = shuffle(pool.filter((x) => key(x) !== key(good)), r), seen = new Set([key(good)]), pickd = [];
    for (const o of others) { if (seen.has(key(o))) continue; seen.add(key(o)); pickd.push(o); if (pickd.length === 3) break; }
    return pickd.length === 3 ? [good, ...pickd] : null;
  };
  const makers = [
    () => { const id = pick(ids, r), m = M[id]; if (!m.gen) return null;
      const gens = [...new Set(ids.filter((x) => M[x].g === m.g).map((x) => M[x].gen).filter(Boolean))];
      const o = four(m.gen, gens.length >= 4 ? gens : [...gens, ...[1, 2, 3, 4, 5, 6, 7]], (x) => x); if (!o) return null;
      return { q: `${name(id)} เป็นสมาชิกรุ่นที่เท่าไร?`, qEn: `Which generation is ${name(id)} in?`, opts: o.map((g) => ({ t: `รุ่น ${g}`, tEn: `Gen ${g}` })), id }; },
    () => { const id = pick(ids.filter((x) => M[x].bd), r), m = M[id], md = m.bd.slice(5);
      const o = four(id, ids.filter((x) => M[x].bd), (x) => M[x].bd.slice(5)); if (!o) return null;
      const [mm, dd] = md.split('-').map(Number);
      return { q: `ใครเกิดวันที่ ${dd} ${M_TH[mm - 1]}?`, qEn: `Whose birthday is ${dd}/${mm}?`, opts: o.map((x) => ({ m: x })), id }; },
    () => { const id = pick(ids.filter((x) => M[x].home), r), m = M[id];
      const homes = [...new Set(ids.map((x) => M[x].home).filter(Boolean))];
      const o = four(m.home, homes, (x) => x); if (!o) return null;
      return { q: `${name(id)} มาจากจังหวัดอะไร?`, qEn: `Which province is ${name(id)} from?`, opts: o.map((h) => ({ t: h })), id }; },
    () => { if (!D.centres.length) return null; const c = pick(D.centres, r), good = pick(c.ids, r);
      const o = four(good, ids.filter((x) => !c.ids.includes(x)).concat([good]), (x) => x); if (!o) return null;
      return { q: `ใครเป็นเซ็นเตอร์เพลง ${c.song}?`, qEn: `Who was centre of ${c.song}?`, opts: o.map((x) => ({ m: x })), id: 'c:' + c.song }; },
    () => { const pool = shuffle(ids.filter((x) => M[x].h), r).slice(0, 12), hs = new Set(), four4 = [];
      for (const x of pool) { if ([...hs].some((h) => Math.abs(h - M[x].h) < 2)) continue; hs.add(M[x].h); four4.push(x); if (four4.length === 4) break; }
      if (four4.length < 4) return null; const good = four4.reduce((a, b) => (M[b].h > M[a].h ? b : a));
      return { q: 'ใครสูงที่สุดในสี่คนนี้?', qEn: 'Who is the tallest of these four?', opts: [good, ...four4.filter((x) => x !== good)].map((x) => ({ m: x })), id: 'h:' + four4.sort().join() }; },
    () => { const pool = shuffle(ids.filter((x) => M[x].bd), r).slice(0, 12), seen = new Set(), four4 = [];
      for (const x of pool) { if (seen.has(M[x].bd)) continue; seen.add(M[x].bd); four4.push(x); if (four4.length === 4) break; }
      if (four4.length < 4) return null; const good = four4.reduce((a, b) => (M[b].bd < M[a].bd ? b : a));
      return { q: 'ใครอายุมากที่สุดในสี่คนนี้?', qEn: 'Who is the oldest of these four?', opts: [good, ...four4.filter((x) => x !== good)].map((x) => ({ m: x })), id: 'a:' + four4.sort().join() }; },
  ];
  for (let tries = 0; out.length < CH.quiz.n && tries < 400; tries++) {
    const q = makers[out.length % makers.length]() || makers[Math.floor(r() * makers.length)]();
    if (!q || used.has(q.q)) continue;
    used.add(q.q); out.push(q);       // the first option is the answer; each reader gets them in an order of their own
  }
  return out;
}

export function photoQuestions(D, day) {
  const r = rng('photo:' + day), ids = Object.keys(D.members), out = [];
  for (const id of shuffle(ids, r).slice(0, CH.photo.n)) {
    const others = shuffle(ids.filter((x) => x !== id && D.members[x].g === D.members[id].g), r).slice(0, 3);
    out.push({ q: 'นี่คือใคร?', qEn: 'Who is this?', photo: id, opts: [id, ...others].map((x) => ({ t: D.members[x].n, th: D.members[x].th })),
      zoom: { x: .3 + r() * .4, y: .2 + r() * .3 } });
  }
  return out;
}

export function orderQuestions(D, day) {
  const r = rng('order:' + day), ids = Object.keys(D.members), M = D.members, out = [];
  const kinds = [
    { q: 'เรียงจากอายุมากที่สุดไปน้อยที่สุด', qEn: 'From the oldest to the youngest', val: (x) => M[x].bd, ok: (x) => !!M[x].bd, asc: true, gap: 0 },
    { q: 'เรียงจากสูงที่สุดไปเตี้ยที่สุด', qEn: 'From the tallest to the shortest', val: (x) => M[x].h, ok: (x) => !!M[x].h, asc: false, gap: 2 },
  ];
  for (const k of kinds) {
    const six = [], vals = [];
    for (const x of shuffle(ids.filter(k.ok), r)) {
      const v = k.val(x);
      if (vals.some((w) => (k.gap ? Math.abs(w - v) < k.gap : w === v))) continue;
      six.push(x); vals.push(v); if (six.length === 6) break;
    }
    const right = [...six].sort((a, b) => (k.val(a) < k.val(b) ? -1 : 1) * (k.asc ? 1 : -1));
    out.push({ q: k.q, qEn: k.qEn, items: shuffle(six, r), right });
  }
  return out;
}

/* what the reader is shown of a question: never the answer */
function showQ(type, q, order, imgToken) {
  if (type === 'order') return { q: q.q, qEn: q.qEn, items: q.items };
  const o = order.map((i) => q.opts[i]);
  return type === 'photo' ? { q: q.q, qEn: q.qEn, img: imgToken, zoom: q.zoom, opts: o } : { q: q.q, qEn: q.qEn, opts: o };
}

/* ---------- the bank ---------- */
export class CardBank {
  constructor(state) { this.state = state; this.data = null; this.dataAt = 0; }

  async site() {
    if (this.data && Date.now() - this.dataAt < 3600e3) return this.data;
    try {
      const r = await fetch(`${SITE}/data/cards.json`, { cf: { cacheTtl: 600 } });
      if (r.ok) { this.data = await r.json(); this.dataAt = Date.now(); }
    } catch (e) { /* keep the last copy */ }
    if (!this.data) { this.data = BUILT; this.dataAt = Date.now() - 3000e3; }   // try the site again in ten minutes
    return this.data;
  }
  openSets(D, day) { return D.series.filter((s) => s.from <= day && s.members.length); }

  async user(h) { return (await this.state.storage.get('u:' + h)) || { c: {}, ck: [], n: 0 }; }
  async saveUser(h, u) { await this.state.storage.put('u:' + h, u); }

  packs(u, day, D) {
    const ch = u.ch && u.ch.day === day ? u.ch.st : 'ready';
    return { day: u.day !== day, ch, chType: chType(), cat: u.cat ? addDays(u.cat, CAT_EVERY) : day, ck: u.ck,
      sets: this.openSets(D, day).map((s) => s.id) };
  }

  draw(D, day, odds, r = Math.random) {
    const sets = this.openSets(D, day), set = sets[sets.length - 1];
    const ids = shuffle(set.members, r).slice(0, 5), o = ODDS[odds];
    const fin = ids.map(() => { const x = r(); return x < o.g ? 'g' : x < o.g + o.h ? 'h' : 'c'; });
    if (!fin.some((f) => f !== 'c')) fin[Math.floor(r() * 5)] = 'h';
    if (odds === 'cat' && fin.filter((f) => f !== 'c').length < 2) fin[fin.indexOf('c')] = r() < .3 ? 'g' : 'h';
    return ids.map((id, i) => ({ k: `${set.id}:${id}:${fin[i]}`, no: set.members.indexOf(id) + 1, of: set.members.length }));
  }

  async fetch(request) {
    const url = new URL(request.url), h = request.headers.get('x-u'), path = url.pathname;
    const say = (b, s = 200) => Response.json(b, { status: s });
    if (path === '/img') {
      const t = await this.state.storage.get('pt:' + url.searchParams.get('t'));
      if (!t || t.exp < Date.now()) return new Response('gone', { status: 404 });
      const D = await this.site(), m = D.members[t.id];
      const r = await fetch(`${SITE}/${m.ph}`, { cf: { cacheTtl: 86400 } });
      return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=300' } });
    }
    if (!h) return say({ error: 'who' }, 401);
    const D = await this.site(), day = thDay(), body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    const u = await this.user(h);
    const me = async () => {
      const offers = [];
      for (const c of u.of || []) { const t = await this.state.storage.get('t:' + c); if (t && t.exp > Date.now()) offers.push({ c, give: t.give, want: t.want, exp: t.exp }); }
      u.of = offers.map((o) => o.c);
      return { album: u.c, packs: this.packs(u, day, D), offers, today: day, opened: u.n };
    };

    if (path === '/me') { const r = await me(); await this.saveUser(h, u); return say(r); }

    if (path === '/open') {
      const kind = String(body.kind || '');
      let odds = 'normal';
      if (kind === 'day') { if (u.day === day) return say({ error: 'used' }, 409); u.day = day; }
      else if (kind === 'ch') { if (!u.ch || u.ch.day !== day || u.ch.st !== 'passed') return say({ error: 'not-yet' }, 409); u.ch.st = 'opened'; }
      else if (kind === 'ck') {
        const e = String(body.e || '');
        if (request.headers.get('x-ck') !== e || u.ck.includes(e)) return say({ error: 'no' }, 409);
        u.ck = [...u.ck, e].slice(-500);
      } else if (kind === 'cat') {
        const days = Array.isArray(body.days) ? body.days.map(String).sort() : [];
        const ok = days.length === CAT_EVERY && days.every((d, i) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (!i || addDays(days[i - 1], 1) === d))
          && days[CAT_EVERY - 1] >= addDays(day, -1) && days[CAT_EVERY - 1] <= day;
        if (!ok || (u.cat && addDays(u.cat, CAT_EVERY) > day) || (u.catTo && days[0] <= u.catTo)) return say({ error: 'no' }, 409);
        u.cat = day; u.catTo = days[CAT_EVERY - 1]; odds = 'cat';
      } else return say({ error: 'kind' }, 400);
      const cards = this.draw(D, day, odds);
      for (const c of cards) u.c[c.k] = (u.c[c.k] || 0) + 1;
      u.n = (u.n || 0) + 1;
      await this.saveUser(h, u);
      return say({ cards, odds, album: u.c, packs: this.packs(u, day, D) });
    }

    /* the daily challenge: one try a day, a question at a time, each timed */
    if (path === '/ch/start') {
      if (u.ch && u.ch.day === day && u.ch.st === 'playing') {   // back after a reload: the same question, its clock still running
        if (Date.now() - u.ch.t0 > (CH[u.ch.type].limit + 2) * 1000) { u.ch.st = 'failed'; await this.saveUser(h, u); return say({ error: 'tried', st: 'failed' }, 409); }
        const t = u.ch.type, qq = t === 'photo' ? photoQuestions(D, day) : t === 'order' ? orderQuestions(D, day) : quizQuestions(D, day);
        return say({ ...(await this.ask(t, qq, u, u.ch.i)), left: Math.max(0, CH[t].limit * 1000 - (Date.now() - u.ch.t0)) });
      }
      if (u.ch && u.ch.day === day) return say({ error: 'tried', st: u.ch.st }, 409);
      const type = chType(), qs = type === 'photo' ? photoQuestions(D, day) : type === 'order' ? orderQuestions(D, day) : quizQuestions(D, day);
      const r = rng(day + ':' + h);
      const orders = qs.map((q) => (q.opts ? shuffle(q.opts.map((_, i) => i), r) : null));
      u.ch = { day, st: 'playing', type, i: 0, orders, t0: Date.now() };
      await this.saveUser(h, u);
      return say(await this.ask(type, qs, u, 0));
    }
    if (path === '/ch/answer') {
      if (!u.ch || u.ch.day !== day || u.ch.st !== 'playing') return say({ error: 'no' }, 409);
      const type = u.ch.type, qs = type === 'photo' ? photoQuestions(D, day) : type === 'order' ? orderQuestions(D, day) : quizQuestions(D, day);
      const i = u.ch.i, q = qs[i], late = Date.now() - u.ch.t0 > (CH[type].limit + 2) * 1000;
      let right, good;
      if (type === 'order') {
        right = q.right; const a = Array.isArray(body.a) ? body.a.map(String) : [];
        good = !late && a.length === right.length && a.every((x, j) => x === right[j]);
      } else {
        right = u.ch.orders[i].indexOf(0); good = !late && Number(body.a) === right;
      }
      if (!good) { u.ch.st = 'failed'; await this.saveUser(h, u); return say({ ok: false, late, right, i }); }
      u.ch.i = i + 1;
      if (u.ch.i >= CH[type].n) { u.ch.st = 'passed'; await this.saveUser(h, u); return say({ ok: true, i, passed: true }); }
      u.ch.t0 = Date.now();
      await this.saveUser(h, u);
      return say({ ok: true, i, next: await this.ask(type, qs, u, u.ch.i) });
    }

    /* trades and gifts, by a link */
    if (path === '/trade/new') {
      const give = (Array.isArray(body.give) ? body.give : []).map(String), want = (Array.isArray(body.want) ? body.want : []).map(String);
      if (!give.length || give.length > 5 || want.length > 5 || ![...give, ...want].every((k) => KEY.test(k))) return say({ error: 'bad' }, 400);
      const need = {}; give.forEach((k) => { need[k] = (need[k] || 0) + 1; });
      if (Object.entries(need).some(([k, n]) => (u.c[k] || 0) < n)) return say({ error: 'not-yours' }, 409);
      u.tn = u.tn && u.tn.d === day ? u.tn : { d: day, n: 0 };
      const open = []; for (const c of u.of || []) { const t = await this.state.storage.get('t:' + c); if (t && t.exp > Date.now()) open.push(c); }
      if (open.length >= OPEN_MAX || u.tn.n >= NEW_PER_DAY) return say({ error: 'busy' }, 429);
      const c = code8();
      await this.state.storage.put('t:' + c, { from: h, give, want, exp: Date.now() + TRADE_TTL });
      u.of = [...open, c]; u.tn.n++;
      await this.saveUser(h, u);
      return say({ code: c });
    }
    if (path === '/trade') {
      const c = String(url.searchParams.get('c') || ''), t = await this.state.storage.get('t:' + c);
      if (!t || t.exp < Date.now()) return say({ error: 'gone' }, 404);
      const has = (who, ks) => { const n = {}; ks.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return Object.entries(n).every(([k, x]) => (who.c[k] || 0) >= x); };
      const from = await this.user(t.from);
      return say({ give: t.give, want: t.want, exp: t.exp, mine: t.from === h, can: t.from !== h && has(u, t.want), still: has(from, t.give) });
    }
    if (path === '/trade/accept') {
      const c = String(body.c || ''), t = await this.state.storage.get('t:' + c);
      if (!t || t.exp < Date.now()) return say({ error: 'gone' }, 404);
      if (t.from === h) return say({ error: 'mine' }, 409);
      u.ta = u.ta && u.ta.d === day ? u.ta : { d: day, n: 0 };
      if (u.ta.n >= TAKE_PER_DAY) return say({ error: 'busy' }, 429);
      const from = await this.user(t.from);
      const count = (ks) => { const n = {}; ks.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return n; };
      const g = count(t.give), w = count(t.want);
      if (Object.entries(g).some(([k, n]) => (from.c[k] || 0) < n)) return say({ error: 'gone-cards' }, 409);
      if (Object.entries(w).some(([k, n]) => (u.c[k] || 0) < n)) return say({ error: 'not-yours' }, 409);
      const move = (a, b, ks) => { for (const [k, n] of Object.entries(ks)) { a.c[k] -= n; if (!a.c[k]) delete a.c[k]; b.c[k] = (b.c[k] || 0) + n; } };
      move(from, u, g); move(u, from, w);
      from.of = (from.of || []).filter((x) => x !== c); u.ta.n++;
      await this.state.storage.delete('t:' + c);
      await this.state.storage.put({ ['u:' + t.from]: from, ['u:' + h]: u });
      return say({ ok: true, album: u.c, got: t.give, gave: t.want });
    }
    if (path === '/trade/cancel') {
      const c = String(body.c || ''), t = await this.state.storage.get('t:' + c);
      if (t && t.from === h) await this.state.storage.delete('t:' + c);
      u.of = (u.of || []).filter((x) => x !== c); await this.saveUser(h, u);
      return say({ ok: true });
    }
    return say({ error: 'where' }, 404);
  }

  async ask(type, qs, u, i) {
    let tok = null;
    if (type === 'photo') {
      tok = code8() + code8();
      await this.state.storage.put('pt:' + tok, { id: qs[i].photo, exp: Date.now() + 5 * 60e3 });
    }
    return { type, n: CH[type].n, i, limit: CH[type].limit, q: showQ(type, qs[i], u.ch.orders[i], tok) };
  }
}

/* ---------- the route ---------- */
async function uidHash(uid) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + uid));
  return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function cardsRoute(request, env, url, o) {
  if (!url.pathname.startsWith('/cards')) return null;
  const H = { ...o.headers, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' };
  const say = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
  if (request.method === 'OPTIONS') return new Response(null, { headers: { ...H, 'access-control-max-age': '86400' } });
  if (!env.CARDS) return say({ error: 'not-configured' }, 503);
  const bank = env.CARDS.get(env.CARDS.idFromName('bank')), sub = url.pathname.slice('/cards'.length) || '/';
  try {
    if (sub === '/img') return bank.fetch(`https://bank/img?t=${encodeURIComponent(url.searchParams.get('t') || '')}`);
    if (sub === '/' ) return say({ error: 'POST or GET a part' }, 405);   // the page asks this to know the bank is there
    const claims = await o.claims(request);
    if (!claims || (claims.firebase && claims.firebase.sign_in_provider === 'anonymous')) return say({ error: 'sign-in' }, 401);
    const h = await uidHash(claims.sub), headers = { 'x-u': h, 'content-type': 'application/json' };
    let text = request.method === 'POST' ? await request.text() : '';
    if (sub === '/open') {
      const b = JSON.parse(text || '{}');
      if (b.kind === 'ck' && /^ev-[\w-]{1,100}$/.test(String(b.e || '')) && await env.IAM.get(`ck:${b.e}:${claims.sub}`)) headers['x-ck'] = b.e;
    }
    const r = await bank.fetch(`https://bank${sub}${url.search}`, { method: request.method, headers, body: request.method === 'POST' ? text : undefined });
    if (sub === '/me' && r.ok && url.searchParams.has('ck')) {
      /* which of the page's stamps this account really checked in at (the proof is kept 120 days; the owner's test
         check-ins keep none), so the page offers only check-in packs that will open */
      const ids = [...new Set(String(url.searchParams.get('ck')).split(','))].filter((e) => /^ev-[\w-]{1,100}$/.test(e)).slice(-40);
      const ok = [];
      for (const e of ids) if (await env.IAM.get(`ck:${e}:${claims.sub}`)) ok.push(e);
      const j = await r.json(); j.packs.ckOk = ok;
      return new Response(JSON.stringify(j), { status: 200, headers: H });
    }
    return new Response(await r.text(), { status: r.status, headers: H });
  } catch (e) {
    return say({ error: String((e && e.message) || e) }, 502);
  }
}
