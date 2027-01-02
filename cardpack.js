/* การ์ดเมมเบอร์ (the owner's word, 18 Dec 2026): the /cards page, loaded only when it is opened (index.html: cardsMount).
 * Packs to open (a pack a day, one per check-in, the cat's five days, the daily challenge), the album (every member of a
 * set, and the reader's oshi in each finish), the challenge games, and trades and gifts by a link. The cards are held by
 * api.48thdb.com/cards (worker/cards.js); this file only draws them. Never shows who owns what, never ranks anyone,
 * nothing costs money. */
(() => {
'use strict';
/* x is the card of a song's centre (the owner, 27 Dec 2026): a role, not a finish every member has, so it stands above Gold and is counted apart */
const CROWN = 'M2 6.2l5.1 5.6L12 2.6l4.9 9.2L22 6.2l-2 13.2H4z', FIN = { c: ['Common', '●'], h: ['Holo', '◆'], g: ['Gold', '★'], x: ['Center', `<svg class="cp-crown" viewBox="0 0 24 22" aria-hidden="true"><path d="${CROWN}"/></svg>`], get n() { return [T('การ์ดปีใหม่', 'New Year'), '✦']; } };   // `n`, a New Year card (the owner, 31 Dec 2026): off the ladder, four looks, each a set of its own in data.ny. A crown of our own: not every phone has the letter
const HI = 'xghc', LO = 'chgx', ALL = 'nxghc', byHi = (a, b) => ALL.indexOf(a) - ALL.indexOf(b), byLo = (a, b) => byHi(b, a);   // HI and LO are the ladder; ALL has the New Year cards too, which stand first
const PACK_COLORS = { wk: ['#E4457E', '#B5206A'], dy: ['#B35BD6', '#74318F'], ch: ['#3B4BE0', '#5B2BD0'], cat: ['#E8A23B', '#C9702A'], ck: ['#2E8C82', '#1A5F6A'], bx: ['#3BA7DC', '#1F63A8'], gift: ['#E8503F', '#A81F45'], bd: ['#5BA84A', '#23703F'], ny: ['#C9952F', '#3A1A5E'] };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let X = null, root = null, me = null, view = 'packs', albumTab = 'all', busy = false, ch = null, data = null, bound = false, albumSet = 'mine', just = [], albumQ = '', setTab = 'all', step = false;   /* albumSet 'mine': every card held, from every set; 'members': a pile for each member; 'songs': a pile for each set; 'm-<id>': hers; else a set; albumQ: what is typed in the search; step: the next draw is a page of its own to come back from; just: the cards that came last */

const T = (th, en) => (X && X.en ? en : th);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* a random number of this device's own, sent with what the cards page asks (never by the other pages): worker/gate.js, "probably one person" (the owner, 29 Dec 2026) */
const DEV = (() => { let d = ''; try { d = localStorage.getItem('48thdb-card-dev') || ''; if (!/^[a-z0-9]{16}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => (x % 36).toString(36)).join(''); localStorage.setItem('48thdb-card-dev', d); } } catch (e) { d = ''; } return d; })();
let sameOf = null;   // the account the bank has turned away for its mailbox: until they sign in again the sign-in may not know the address is verified, and /me says nothing of it
async function api(path, body, turn = 0) {
  const tok = await X.token();
  const ask = path; if (path === '/me') path += '?ck=' + encodeURIComponent(ckIds().join(',')) + '&o=' + encodeURIComponent(X.oshi().join(',')) + '&dv=' + DEV;   // the Worker says which stamps will open a pack; two of the secret badges are about an oshi
  const r = await fetch(`${X.api}/cards${path}`, { method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { authorization: `Bearer ${tok}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify({ ...body, dv: DEV }) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 429 && j.error === 'slow' && turn < 3) { await new Promise((ok) => setTimeout(ok, 5000 * (turn + 1))); return api(ask, body, turn + 1); }   // asked too often: turned away before anything was done, so it is safe to ask again in a while
  if (r.status === 403 && j.error === 'hold') { if (me) me.hold = j.why; if (document.visibilityState !== 'hidden') setTimeout(() => { busy = false; if (root && root.isConnected) draw(); holdSheet(); }); }   // whatever was asked for, the reader is told why
  if (r.status === 403 && j.error === 'same-box') { sameOf = X.uid; if (me) me.same = true; }
  if (ask === '/me' && r.ok && sameOf && sameOf === X.uid) j.same = true;
  if (j.packs && j.packs.now) skew = j.packs.now - Date.now();
  if (!r.ok) { const e = new Error(j.error || r.status); e.status = r.status; e.body = j; throw e; }
  return j;
}
/* a friend may take an offer while this page stands open: what they put up is in the album already, but the page went on showing the old card and
   the old offer, and a reader thought both were lost (27 Dec 2026). Asked again when the page comes back to the front, never over a sheet or typing */
const more = (was, now) => Object.keys(now).filter((k) => now[k] > (was[k] || 0));
let freshAt = 0, skew = 0;   // skew: the Worker's clock less this device's
const nowS = () => Date.now() + skew;
const still = () => !!(me && X && X.uid && root && root.isConnected && !busy && !document.hidden && !document.querySelector('.cp-ov') && !(document.activeElement && root.contains(document.activeElement) && document.activeElement.matches('input')));
async function freshen() {
  if (!still() || Date.now() - freshAt < 4000) return; freshAt = Date.now();
  const was = me, m = await api('/me').catch(() => null); if (!m || me !== was || !still()) return;
  const open = (l) => (l || []).map((o) => o.c).join(), got = more(was.album, m.album); if (open(was.offers) === open(m.offers) && JSON.stringify([was.album, was.acts, was.packs.out, was.hold, was.packs.nyoff, was.packs.nyb, was.packs.wkAt, was.packs.wkTo]) === JSON.stringify([m.album, m.acts, m.packs.out, m.hold, m.packs.nyoff, m.packs.nyb, m.packs.wkAt, m.packs.wkTo])) return;
  const taken = (was.offers || []).filter((o) => o.exp > Date.now() && !(m.offers || []).some((x) => x.c === o.c)), swap = taken.some((o) => o.want.length || o.any) && got.length;
  me = m; if (got.length) just = got; X.badge(me.packs, me.album, me.badges); draw();
  if (swap) X.toast(T('เพื่อนรับแลกแล้ว การ์ดใหม่อยู่ในอัลบั้ม', 'Your friend took the trade: the new card is in your album')); else if (taken.length && more(m.album, was.album).length) X.toast(T('เพื่อนรับการ์ดที่คุณให้แล้ว', 'Your friend took your gift'));
}
const ckIds = () => Object.keys(X.stamps()).filter((e) => /^ev-[\w-]{1,100}$/.test(e)).slice(-40);
const setOf = (k) => data && (data.series.find((x) => x.id === k.split(':')[0]) || (data.ny || []).find((x) => x.id === k.split(':')[0]));
const setName = (s) => (s ? (X.en && s.en) || s.name : '');
const cardLine = (s) => (s && s.look ? T('ปีใหม่ 2027', 'New Year 2027') : setName(s));   // the small line at a card's foot: a New Year card says the year, not its look (the owner, 31 Dec 2026)
/* the sets a reader knows of: those whose lot the owner has opened, and any they hold a card of */
const mySets = () => (data ? data.series.filter((s) => ((me && me.packs.sets) || []).includes(s.id) || Object.keys((me && me.album) || {}).some((k) => k.startsWith(s.id + ':'))).reverse() : []);   // the newest first
/* the New Year looks that are out, and any the reader holds: never among the songs, nor counted with them */
const nySets = () => (data ? (data.ny || []).filter((s) => ((me && me.packs.ny) || []).includes(s.id) || (me && (me.packs.nyb || []).some((b) => b.id === s.id && b.at <= nowS())) || Object.keys((me && me.album) || {}).some((k) => k.startsWith(s.id + ':'))) : []);
const curSet = () => { const l = mySets(); return [...l, ...nySets()].find((s) => s.id === albumSet) || l[0] || null; };
const cutOf = (k, end = '') => { const s = setOf(k); const [, id, f] = k.split(':'); return s && s.cut ? '/' + s.cut + id + (s.page && f === 'x' ? '-x' : '') + end + '.webp' : ''; };   // `page`: a picture for the whole card, its scene and all, and the Center's of its own
const parse = (k) => { const [s, id, f] = k.split(':'); return { s, id, f }; };
/* the one hashtag readers find each other by to swap cards (the owner, 27 Dec 2026): changed here, it changes everywhere */
const TAG = '#48thDbCard', TAG_URL = `https://x.com/search?q=${encodeURIComponent(TAG)}&f=live`;
const thDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/* ---------- sounds: made on the spot with WebAudio, no files; one switch on the pack screen turns them off, and the
   choice is kept on this device ---------- */
const SND = (() => {
  let ac = null, buf = null, on = true;
  try { on = localStorage.getItem('cp-sound') !== '0'; } catch (e) { /* private mode */ }
  const ctx = () => {
    if (!on) return null;
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ac = new A(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };
  const noise = (a) => { if (!buf) { buf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = a.createBufferSource(); n.buffer = buf; return n; };
  const env = (a, g, t, at, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dec); };
  /* a burst of filtered noise: paper tearing, a card swishing round */
  const hiss = (dur, f0, f1, q, peak, type = 'bandpass') => { const a = ctx(); if (!a) return; const t = a.currentTime;
    const n = noise(a), f = a.createBiquadFilter(), g = a.createGain(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(a, g, t, Math.min(.012, dur / 4), peak, dur); n.connect(f); f.connect(g); g.connect(a.destination);
    n.start(t, Math.random() * .5); n.stop(t + dur + .05); };
  /* The tear is a real one (the owner's choice, 24 Dec 2026, after eight made here were turned down): a sweet's foil wrapper by MrFossy,
     freesound.org/people/MrFossy/sounds/590221, CC0, its top end turned down. The file is the small ticks of the foil giving way
     (0 to .168 s) and then the rip that ends it. */
  const CUT = .168, TICKS = [[0, .072], [.028, .076], [.056, .078], [.084, .08], [.012, .1]];
  let tearRaw = null, tearBuf = null, lastTick = -1, tickAt = 0;
  const tearLoad = () => { if (!tearRaw) tearRaw = fetch('/sounds/pack-tear-1.wav').then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { tearRaw = null; return null; }); return tearRaw; };
  const tearReady = (a) => { if (!tearBuf) tearLoad().then((d) => { if (d && !tearBuf) a.decodeAudioData(d.slice(0), (b) => { tearBuf = b; }, () => {}); }); };
  const piece = (a, from, len, v, rate) => { const t = a.currentTime, n = a.createBufferSource(), g = a.createGain(), d = len / rate; n.buffer = tearBuf; n.playbackRate.value = rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .002); g.gain.setValueAtTime(v, t + Math.max(.003, d - .008)); g.gain.linearRampToValueAtTime(0, t + d);
    n.connect(g); g.connect(a.destination); n.start(t, from, len); };
  /* bell-like notes, one after another */
  const notes = (fs, gap, peak, dec, type = 'sine') => { const a = ctx(); if (!a) return; const t0 = a.currentTime;
    fs.forEach((fr, i) => { const t = t0 + i * gap; [1, 2.01].forEach((h, j) => { const o = a.createOscillator(), g = a.createGain();
      o.type = j ? 'sine' : type; o.frequency.value = fr * h; env(a, g, t, .008, peak * (j ? .25 : 1), dec); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dec + .05); }); }); };
  return {
    get on() { return on; },
    set(v) { on = v; try { localStorage.setItem('cp-sound', v ? '1' : '0'); } catch (e) { /* kept for this visit only */ } if (v) ctx(); },
    load: tearLoad, wake: () => { const a = ctx(); if (a) tearReady(a); },      // ready before the finger is
    /* under the finger: one tick of the foil a slip, never the same one twice running */
    tick: (k = .6) => { const a = ctx(); if (!a || !tearBuf || a.currentTime - tickAt < .035) return; tickAt = a.currentTime;
      let i = Math.floor(Math.random() * (TICKS.length - 1)); if (i >= lastTick && lastTick >= 0) i++; i %= TICKS.length; lastTick = i;
      piece(a, TICKS[i][0], TICKS[i][1], .42 + k * .4, .86 + Math.random() * .16); },
    /* the last of it: the rip itself, whole */
    rip: () => { const a = ctx(); if (a && tearBuf) piece(a, CUT, tearBuf.duration - CUT, 1, .94); },
    swish: () => hiss(.2, 500, 2600, .8, .16),
    /* a gift box: satin drawn through a bow, and a lid coming off with a soft pop */
    satin: () => { hiss(.5, 900, 3600, .7, .07); setTimeout(() => hiss(.34, 2600, 1100, .6, .05), 460); },
    lid: () => { const a = ctx(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(92, t + .13); env(a, g, t, .006, .34, .16); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .25); hiss(.3, 420, 1500, .7, .1); },
    chime: (f) => f === 'n' ? notes([1047, 1319, 1568, 2093, 2637, 3136], .075, .1, 1.3) : f === 'x' ? notes([784, 1047, 1319, 1568, 2093, 2637, 3136], .08, .1, 1.5) : f === 'g' ? notes([1047, 1319, 1568, 2093, 2637], .07, .11, 1.1) : notes([1319, 1760, 2637], .06, .09, .8),
  };
})();
const sndIcon = () => SND.on
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/* ---------- a picture of the cards, for the person to share if they like ---------- */
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="3.43 32.73 153.43 90.06"><defs><path id="d" d="M15.09,105.82c1.3.66,2.29,1.6,2.98,2.83.69,1.23,1.04,2.67,1.04,4.33s-.35,3.1-1.04,4.32c-.69,1.22-1.69,2.15-2.98,2.8-1.3.64-2.83.97-4.6.97h-5.06v-16.24h5.06c1.77,0,3.3.33,4.6.99ZM15.29,117.66c1.1-1.11,1.65-2.67,1.65-4.67s-.56-3.6-1.67-4.73c-1.11-1.13-2.71-1.7-4.79-1.7h-2.94v12.77h2.94c2.1,0,3.7-.56,4.8-1.67ZM27.35,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85s-1.8.73-2.9.73-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35-.53-1.01-.79-2.16-.79-3.45s.26-2.45.79-3.44ZM36.79,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.38.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM51.14,110.05v7.53c0,.62.13,1.06.4,1.32.26.26.72.38,1.37.38h1.56v1.79h-1.91c-1.18,0-2.07-.27-2.66-.82-.59-.54-.89-1.44-.89-2.68v-7.53h-1.65v-1.75h1.65v-3.22h2.12v3.22h3.33v1.75h-3.33ZM62.49,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85s-1.8.73-2.9.73-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35-.53-1.01-.79-2.16-.79-3.45s.26-2.45.79-3.44ZM71.93,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.38.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM87.72,108.81c.84-.48,1.79-.72,2.87-.72,1.15,0,2.18.27,3.1.82.92.54,1.64,1.31,2.17,2.29s.79,2.13.79,3.44-.26,2.44-.79,3.45-1.25,1.79-2.18,2.35c-.92.56-1.95.84-3.09.84s-2.07-.24-2.9-.72-1.46-1.09-1.88-1.84v2.35h-2.12v-17.24h2.12v6.85c.43-.76,1.07-1.38,1.91-1.86ZM93.9,112.12c-.39-.71-.91-1.26-1.57-1.63-.66-.37-1.39-.56-2.18-.56s-1.5.19-2.16.57c-.66.38-1.19.93-1.58,1.65-.4.72-.59,1.56-.59,2.5s.2,1.81.59,2.53c.4.72.92,1.27,1.58,1.65.66.38,1.38.57,2.16.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.55s-.19-1.8-.58-2.52ZM104.89,111.2c.53-.99,1.25-1.75,2.18-2.29.92-.54,1.95-.82,3.09-.82s2.09.24,2.91.72c.82.48,1.44,1.09,1.84,1.82v-2.33h2.14v12.77h-2.14v-2.38c-.42.75-1.04,1.36-1.88,1.85-.83.49-1.8.73-2.9.73s-2.16-.28-3.08-.84c-.92-.56-1.64-1.34-2.17-2.35s-.79-2.16-.79-3.45.26-2.45.79-3.44ZM114.33,112.15c-.39-.71-.91-1.26-1.57-1.64-.66-.38-1.39-.57-2.18-.57s-1.51.19-2.17.56c-.65.37-1.17.92-1.56,1.63-.39.71-.58,1.55-.58,2.52s.19,1.83.58,2.55c.39.72.91,1.27,1.56,1.65.65.38,1.37.57,2.17.57s1.52-.19,2.18-.57c.66-.38,1.18-.93,1.57-1.65.39-.72.58-1.57.58-2.53s-.19-1.8-.58-2.52ZM127.98,120.78c-.78-.33-1.39-.8-1.84-1.4-.45-.6-.7-1.29-.75-2.06h2.19c.06.64.36,1.16.9,1.56.54.4,1.24.61,2.11.61.81,0,1.44-.18,1.91-.54s.7-.81.7-1.35-.25-.97-.75-1.25-1.27-.54-2.31-.8c-.95-.25-1.72-.5-2.32-.76-.6-.26-1.11-.64-1.54-1.14-.43-.5-.64-1.17-.64-1.99,0-.65.19-1.25.58-1.79s.94-.97,1.65-1.29,1.53-.48,2.45-.48c1.41,0,2.56.36,3.43,1.07.87.71,1.33,1.69,1.4,2.94h-2.12c-.05-.67-.31-1.2-.8-1.61-.49-.4-1.15-.61-1.97-.61-.76,0-1.37.16-1.82.49-.45.33-.68.75-.68,1.28,0,.42.14.77.41,1.04.27.27.61.49,1.03.65s.98.35,1.71.55c.92.25,1.66.49,2.24.73.57.24,1.07.6,1.48,1.08s.62,1.11.64,1.89c0,.7-.19,1.33-.58,1.89-.39.56-.94,1-1.64,1.32-.71.32-1.52.48-2.43.48-.98,0-1.86-.17-2.63-.5ZM155.29,115.48h-10.21c.08,1.26.51,2.24,1.29,2.95s1.74,1.06,2.85,1.06c.92,0,1.68-.21,2.29-.64.61-.43,1.04-1,1.29-1.71h2.28c-.34,1.23-1.03,2.22-2.05,2.99-1.02.77-2.3,1.15-3.82,1.15-1.21,0-2.29-.27-3.25-.82-.96-.54-1.7-1.32-2.25-2.32s-.82-2.16-.82-3.48.26-2.48.79-3.47,1.27-1.76,2.23-2.29c.96-.54,2.05-.8,3.3-.8s2.28.26,3.21.79,1.65,1.25,2.16,2.18.76,1.97.76,3.13c0,.4-.02.83-.07,1.28ZM152.63,111.67c-.36-.58-.84-1.03-1.46-1.33-.61-.3-1.29-.45-2.04-.45-1.07,0-1.98.34-2.74,1.03-.75.68-1.18,1.63-1.29,2.84h8.06c0-.81-.18-1.5-.54-2.08Z"/><path id="e" d="M39.39,86.48H6.5v-2.21l31.95-48.44h3.48v48.35h6.37v2.29h-6.37v12.24h-2.55v-12.24ZM39.39,84.19v-45.29l-29.91,45.29h29.91ZM51.03,49.43c0-7.82,6.8-14.7,15.13-14.7s15.13,6.54,15.13,14.79c0,5.86-3.82,11.3-9.18,13.6,7.56,2.38,13,9.35,13.17,17.85-.25,10.54-8.58,18.86-19.12,18.86s-18.86-8.33-19.12-18.86c.17-8.41,5.52-15.38,13.17-17.85-5.35-2.29-9.18-7.73-9.18-13.6v-.08ZM49.58,81.04c0,9.18,7.31,16.48,16.57,16.48s16.57-7.31,16.57-16.57-7.31-16.57-16.57-16.57-16.57,7.31-16.57,16.57v.08ZM53.58,49.69c0,6.88,5.52,12.41,12.58,12.41s12.58-5.52,12.58-12.49-5.52-12.58-12.58-12.58-12.58,5.52-12.58,12.58v.08Z"/></defs><use href="#d" xlink:href="#d" fill="#fff"/><use href="#d" xlink:href="#d" fill="none" stroke="#fff" stroke-width=".3"/><use href="#e" xlink:href="#e" fill="#fff"/><use href="#e" xlink:href="#e" fill="none" stroke="#fff" stroke-width="3"/><path fill="#fff" d="M111.61 52.52C103.86 53.42 96.26 55.36 96.53 58.47C96.74 60.68 99.09 62.00 100.20 62.00C98.40 60.96 102.48 57.64 109.05 56.33C106.49 59.71 104.49 62.76 102.62 65.59C94.11 78.73 91.00 85.51 91.00 87.59C91.00 88.35 91.14 88.48 91.21 88.62C91.62 89.66 93.14 91.11 93.70 91.39C94.32 91.73 95.01 92.01 95.91 91.67C100.06 90.14 112.09 77.56 115.48 73.68C115.69 73.48 115.41 72.92 115.00 73.27C110.92 77.00 99.44 88.28 96.46 87.93C98.12 83.50 103.31 74.72 109.33 65.59C112.09 61.51 114.38 58.05 116.94 54.87C128.48 53.14 141.14 53.07 154.83 54.25C155.66 54.32 155.39 54.18 154.83 54.04C144.94 51.97 130.35 51.41 119.22 51.97C122.26 48.03 126.34 42.49 128.55 43.53C129.87 44.29 127.10 40.28 123.23 40.49C122.61 40.49 121.71 41.04 120.67 41.87C118.94 43.25 117.00 45.47 111.61 52.52ZM139.14 47.68C141.76 44.71 143.84 43.25 145.22 43.95C146.54 44.71 143.84 40.63 139.97 40.63C139.41 40.63 138.44 41.04 137.34 41.87C134.36 44.36 130.84 48.58 128.97 51.14C122.47 59.78 113.06 73.34 109.40 81.71C107.32 86.27 107.18 88.48 107.39 89.04C107.88 90.14 109.40 91.60 109.88 91.80C110.57 92.22 111.33 92.50 112.16 92.15C110.57 91.94 110.43 90.97 111.06 89.59C111.75 87.93 113.27 85.86 115.34 83.64C115.34 83.64 118.11 80.74 118.80 80.12C123.78 75.41 129.66 71.19 133.74 69.33C130.14 72.58 122.74 83.64 122.74 87.59C122.74 88.83 124.34 91.25 125.72 91.73C126.20 91.87 126.48 91.80 126.76 91.73C127.52 91.53 128.55 91.04 129.11 90.70C134.29 87.65 142.52 79.01 147.50 73.68C147.71 73.48 147.37 72.92 146.88 73.27C142.52 77.35 132.70 86.96 128.42 88.14C128.62 84.89 139.20 70.30 141.00 68.91C141.83 68.15 139.62 64.42 138.03 64.42C135.68 64.42 123.78 72.72 115.90 81.08C121.50 69.95 132.36 55.36 139.14 47.68Z"/></svg>`;
const LOGO_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO.replace('<svg ', '<svg width="920" height="540" '));
const loadGround = (k) => Promise.all([loadImg(ground(k)), front(k) ? loadImg(front(k)) : null]).then(([g, t]) => { if (g && t) g._ft = t; return g; });
const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
/* the font a line was set in, as it was written: some browsers leave the weight out when a canvas is asked for its font, and the names and the heading came out thin and upright
   (the owner's picture, 29 Dec 2026). Never read g.font back to set it again */
const setFont = (g, f) => { g._f = f; g.font = f; }, pxOf = (f) => parseFloat((/([\d.]+)px/.exec(f) || [0, 16])[1]), fontOf = (g) => (g._f && Math.abs(pxOf(g._f) - pxOf(g.font)) < .1 ? g._f : g.font);
/* how wide a line is. Safari once answered 0 for a Thai line whose font had only just come, and then drew the heading from the middle
   and cut it after a letter (a reader's picture, 27 Dec 2026): an answer that small is asked of the page itself */
function wide(g, text) { const w = g.measureText(text).width, fs = parseFloat((/([\d.]+)px/.exec(g.font) || [0, 16])[1]); if (w > fs * text.length * .15 || !text) return w;
  const e = document.createElement('span'); e.textContent = text; e.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:pre;letter-spacing:0'; e.style.font = fontOf(g); document.body.append(e); const d = e.getBoundingClientRect().width; e.remove(); return Math.max(w || 0, d); }
/* a line in the middle, placed by that width; and a line in a run of colours, coloured on a sheet of its own: Safari cuts a line filled
   with a gradient to the width it believes in */
const midText = (g, text, x, y) => { g.textAlign = 'left'; g.fillText(text, x - wide(g, text) / 2, y); g.textAlign = 'center'; };
function hueText(g, text, x, y, y0, y1, stops) { const fs = parseFloat(/([\d.]+)px/.exec(g.font)[1]), p = Math.ceil(fs), e = document.createElement('canvas'), k = 2;
  e.width = Math.ceil(wide(g, text) + p * 2) * k; e.height = p * 3 * k; const q = e.getContext('2d'); q.scale(k, k); q.font = fontOf(g); q.fillStyle = '#fff'; q.fillText(text, p, p * 2);
  const c = q.createLinearGradient(0, y0 - y + p * 2, 0, y1 - y + p * 2); stops.forEach(([a, o]) => c.addColorStop(o, a)); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, e.width, e.height);
  g.drawImage(e, x - p, y - p * 2, e.width / k, e.height / k); }
function fitText(g, text, max, size, weight) { let fs = size; setFont(g, `${weight} ${fs}px ${font3()}`);
  while (fs > 12 && wide(g, text) > max) { fs -= 2; setFont(g, `${weight} ${fs}px ${font3()}`); } return fs; }
/* how each level is drawn in the picture: the same colours as the page's own cards */
const LOOK = {
  x: (cg) => ({ gilt: true, bg: cg ? ['#fbfff9', '#073f39'] : ['#fffaf4', '#5d0a36'], ac: cg ? '#0f7a6c' : '#c2185b', line: '#d3a963', lv: '#fff', fr: [['#fff1cf', 0], ['#c99c55', .2], ['#ffe9b8', .4], ['#96692c', .62], ['#fbdc9c', .8], ['#c99c55', 1]] }),
  g: () => ({ bg: ['#3a2a08', '#0b0803'], ac: '#f5d27a', line: 'rgba(245,210,122,.7)', lv: '#f5d27a', fr: [['#fff6c9', 0], ['#d9a83a', .2], ['#fff0b0', .38], ['#a8741c', .6], ['#ffe39a', .8], ['#c48f2a', 1]] }),
  h: (cg) => ({ bg: cg ? ['#123a4a', '#04121a'] : ['#2b1446', '#0c0618'], ac: cg ? '#86e6d6' : '#ff9cc2', line: 'rgba(233,215,255,.6)', lv: '#e9d7ff', fr: [['#ff7ab6', 0], ['#ffd66b', .18], ['#7dffb2', .36], ['#6bd8ff', .54], ['#b48cff', .72], ['#ff7ab6', 1]] }),
  c: (cg) => ({ bg: cg ? ['#0b3b35', '#031412'] : ['#3a0f2a', '#12040d'], ac: cg ? '#86e6d6' : '#ff9cc2', line: 'rgba(255,255,255,.35)', lv: 'rgba(255,255,255,.86)', fr: [['#fbfbfd', 0], ['#a7a9b0', .22], ['#eef0f4', .4], ['#7c7f87', .62], ['#e6e8ec', .8], ['#9a9ca4', 1]] }),
};
/* one card at 0,0, cw wide: the photo edge to edge, the level's frame and lettering */
const nyPic = (k, w) => `/bg/card-${w}${setOf(k).look}-${/^cgm/.test(parse(k).id) ? 'cgm' : 'bnk'}-1.webp`;
const ground = (k) => { const { id, f } = parse(k); return f === 'n' ? nyPic(k, 'n') : `/bg/card-${f === 'g' ? f : `${f}-${/^cgm/.test(id) ? 'cgm' : 'bnk'}`}-2.webp`; };   // what lies behind her, as on the page (.cp-gd)
const front = (k) => { const { id, f } = parse(k); return f === 'n' ? nyPic(k, 'nf') : f === 'x' ? `/bg/card-xf-${/^cgm/.test(id) ? 'cgm' : 'bnk'}-2.webp` : ''; };   // and what stands in front of her on a Center card (.cp-ft)
/* a New Year card in a picture: its two drawn sheets, and her name as the 3D card prints it (`printFest` in lib/three/card3d.js), in hundredths of its width */
const NYP = [0,
  { plate: 'rgba(8,6,34,.72)', rim: 'rgba(240,200,120,.85)', text: '#fff', lv: '#ffdf9a', ac: ['#ffb3d4', '#a4f2de'], th: 'rgba(255,255,255,.86)', facts: ['#ffc4de', '#b6f5e4'], song: 'rgba(255,255,255,.72)', bg: '#12124a' },
  { plate: 'rgba(255,250,241,.94)', rim: '#dba848', text: ['#5b1d3d', '#0d4f4a'], lv: '#b06f10', ac: ['#d23b78', '#12867a'], th: 'rgba(255,250,240,.94)', facts: ['#ffdca6', '#ffe9ae'], song: 'rgba(255,250,240,.82)', bg: '#c84a80' },
  { plate: '#fffdf8', rim: '#2f2436', text: '#2f2436', lv: ['#e4457e', '#1f8577'], ac: ['#e4457e', '#1f8577'], name: ['#e4457e', '#1f8577'], th: '#4a3b52', facts: ['#b32a60', '#15695e'], song: 'rgba(47,36,54,.72)', bg: '#ffe3ee' },
  { plate: '#f7ead0', rim: '#b98a35', text: ['#4a1230', '#093a38'], lv: ['#7a1c48', '#0f5f56'], ac: ['#c2356a', '#12867a'], th: 'rgba(255,246,226,.92)', facts: ['#f6cf86', '#f6d894'], song: 'rgba(255,246,226,.76)', bg: '#4a1230' }];
function paintNy(g, k, m, im, cw, gd) {
  const { id } = parse(k), set = setOf(k), look = set.look, L = NYP[look], cg = /^cgm/.test(id), c = (v) => (Array.isArray(v) ? v[+cg] : v), ch = cw * 1.42, u = cw / 100, F = font3(), gold = [['#fff3cf', 0], ['#ecc47c', .45], ['#b98440', .72], ['#ffe6ae', 1]];
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 9 * u; g.shadowOffsetY = 4.3 * u; g.fillStyle = L.bg; rr(g, 0, 0, cw, ch, 7 * u); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.save(); rr(g, 0, 0, cw, ch, 7 * u); g.clip(); if (gd) g.drawImage(gd, 0, 0, cw, ch);
  if (im) { const sc = Math.max(cw / im.width, ch * .8 / im.height), iw = im.width * sc; g.drawImage(im, (cw - iw) / 2, cw * .037, iw, im.height * sc); }
  if (gd && gd._ft) g.drawImage(gd._ft, 0, 0, cw, ch); g.restore();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.strokeStyle = L.rim; g.lineWidth = .4 * u; const pill = (x, w) => { g.fillStyle = L.plate; rr(g, x * u, 7.2 * u, w * u, 10 * u, 5 * u); g.fill(); g.stroke(); };
  g.font = `800 ${6 * u}px ${F}`; const grp = cg ? 'CGM' : 'BNK', a = g.measureText(grp).width / u, b = g.measureText('48').width / u; pill(7.6, a + b + 8); g.fillStyle = c(L.text); g.fillText(grp, 11.6 * u, 14.35 * u); g.fillStyle = c(L.ac); g.fillText('48', (11.6 + a) * u, 14.35 * u);
  g.font = `800 ${4.2 * u}px ${F}`; const w = g.measureText('NEW YEAR').width / u + 7.6; pill(92.4 - w, w); g.fillStyle = c(L.lv); g.fillText('NEW YEAR', (92.4 - w + 3.8) * u, 13.7 * u);
  const x = (look === 4 ? 11 : 8) * u, max = (look === 4 ? 77 : look === 3 ? 70 : 83) * u, dy = look === 4 ? -2 : 0, y = (look === 4 ? 110.4 : 112) * u, nm = X.nick(m).toUpperCase(), z = (look === 4 ? 13.6 : 15.5) * u;
  const fs = fitText(g, nm, max, z, 800); setFont(g, `italic 800 ${fs}px ${F}`);
  if (L.name) { g.lineJoin = 'round'; g.lineWidth = 3 * u; g.strokeStyle = '#fff'; g.strokeText(nm, x, y); g.fillStyle = c(L.name); g.fillText(nm, x, y); }
  else { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 1.6 * u; g.shadowOffsetY = .5 * u; hueText(g, nm, x, y, y - fs * .82, y + fs * .1, gold); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; }
  g.font = `500 ${6.2 * u}px ${F}`; g.fillStyle = c(L.th); g.fillText(m.nameTh || '', x, (119.8 + dy) * u); const fa = facts(id, m).join('  ·  '); fitText(g, fa, max, 4.9 * u, 700); g.fillStyle = c(L.facts); g.fillText(fa, x, (127.2 + dy) * u);
  fitText(g, cardLine(set), max, 3.9 * u, 600); g.fillStyle = c(L.song); g.fillText(cardLine(set), x, (134.2 + dy) * u);
}
function paintCard(g, k, m, im, cw, gd) {
  if (parse(k).f === 'n') { paintNy(g, k, m, im, cw, gd); return; }
  const { id, f } = parse(k), cg = /^cgm/.test(id), L = LOOK[f](cg), gilt = !!L.gilt, ink = (a) => gilt ? `rgba(255,248,236,${a})` : `rgba(255,255,255,${a})`, plate = gilt ? 'rgba(255,255,255,.86)' : 'rgba(0,0,0,.6)', ch = cw * 1.42, s = cw / 560, r0 = 40 * s, [b1, b2] = L.bg, rgb = hexRgb(b2).join(',');
  const lin = (x1, y1, x2, y2, st) => { const q = g.createLinearGradient(x1, y1, x2, y2); st.forEach(([c, o]) => q.addColorStop(o, c)); return q; };
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50 * s; g.shadowOffsetY = 24 * s;
  let q = g.createRadialGradient(cw / 2, ch * .18, 0, cw / 2, ch * .18, ch * .9); q.addColorStop(0, b1); q.addColorStop(.75, b2); q.addColorStop(1, b2);
  g.fillStyle = q; rr(g, 0, 0, cw, ch, r0); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.save(); rr(g, 0, 0, cw, ch, r0); g.clip();
  if (gd) g.drawImage(gd, 0, 0, cw, ch); else {   // no picture of it: drawn, near enough
  if (f !== 'g') { q = g.createRadialGradient(cw / 2, ch * .34, 0, cw / 2, ch * .34, cw * .62); const [r, gg, b] = hexRgb(L.ac); q.addColorStop(0, `rgba(${r},${gg},${b},.38)`); q.addColorStop(1, `rgba(${r},${gg},${b},0)`); g.fillStyle = q; g.fillRect(0, 0, cw, ch); }
  if (f === 'c') { const st = cw * .032, a = .819, b = .574; g.beginPath(); for (let d = 0; d < cw * a + ch * b; d += st) { const x = d * a, y = d * b; g.moveTo(x - b * 2 * ch, y + a * 2 * ch); g.lineTo(x + b * 2 * ch, y - a * 2 * ch); } g.strokeStyle = 'rgba(255,255,255,.085)'; g.lineWidth = cw * .007; g.stroke(); }   /* Common's fine slanted lines, as on the page */
  if (f === 'g') { const x0 = cw / 2, y0 = ch * .34; q = g.createRadialGradient(x0, y0, cw * .08, x0, y0, ch * .8); q.addColorStop(0, 'rgba(255,205,95,.42)'); q.addColorStop(1, 'rgba(255,205,95,.03)'); g.fillStyle = q; g.beginPath(); for (let i = 0; i < 48; i++) { const t = i * Math.PI / 24, w = Math.PI / 48; g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(t) * ch, y0 + Math.sin(t) * ch); g.lineTo(x0 + Math.cos(t + w) * ch, y0 + Math.sin(t + w) * ch); g.closePath(); } g.fill(); }   /* Gold's sunburst */
  if (f === 'h') { let sd = 48; const rnd = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296, nx = 7, ny = 10, w = cw / (nx - 1), hh = ch / (ny - 1);   /* the prism, behind her only */
    const pt = Array.from({ length: ny + 1 }, (_, y) => Array.from({ length: nx + 1 }, (_, x) => [(x - .5 + (rnd() - .5) * .8) * w, (y - .5 + (rnd() - .5) * .8) * hh])), cols = cg ? [165, 60] : [270, 90];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (const t of [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]]) { g.fillStyle = `hsla(${(cols[0] + (rnd() - .5) * 2 * cols[1]).toFixed(0)},75%,${(48 + rnd() * 26).toFixed(0)}%,${(.12 + rnd() * .42).toFixed(2)})`;
      g.beginPath(); t.forEach(([a, b]) => g.lineTo(...pt[y + b][x + a])); g.closePath(); g.fill(); } } }
  const pg = !!(im && cutOf(k) && setOf(k).page); if (pg) g.drawImage(im, 0, 0, cw, ch);   /* its picture is the whole card's */
  const phH = ch * .8, off = cutOf(k) ? cw * .037 : 0;   /* a hat or a bow that ran off the photo ends under the frame, as on the page */
  if (im && !pg) { const sc = Math.max(cw / im.width, phH / im.height), iw = im.width * sc, ih = im.height * sc; g.drawImage(im, (cw - iw) / 2, off || (phH - ih) * .12, iw, ih); }
  if (gilt) { if (gd && gd._ft) g.drawImage(gd._ft, 0, 0, cw, ch); else { g.fillStyle = L.bg[1]; g.fillRect(0, ch * .665, cw, ch); g.fillStyle = lin(0, 0, cw, 0, L.fr); g.fillRect(0, ch * .662, cw, 6 * s); } }   /* Center: the enamel plate, the frame, the crown and the seal */
  else if (pg) { const m = hexRgb(b1).map((v, i) => Math.round((v * .55 + hexRgb(b2)[i] * .45) * .9)).join(','); g.fillStyle = lin(0, 0, 0, ch, [[`rgba(${m},0)`, 0], [`rgba(${m},0)`, .62], [`rgba(${m},.45)`, .687], [`rgba(${m},.9)`, .754], [`rgba(${m},.94)`, 1]]); g.fillRect(0, 0, cw, ch); }
  else { g.fillStyle = lin(0, 0, 0, ch, [[`rgba(${rgb},.35)`, 0], [`rgba(${rgb},0)`, .18], [`rgba(${rgb},0)`, .5], [`rgba(${rgb},1)`, .78], [`rgba(${rgb},1)`, 1]]); g.fillRect(0, 0, cw, ch); }
  if (f === 'h') { const e = document.createElement('canvas'), y = ch * .66, eh = ch - y; e.width = Math.ceil(cw); e.height = Math.ceil(eh); const x = e.getContext('2d');   /* the shimmer, below her face */
    q = x.createLinearGradient(0, eh, cw, eh * .4); L.fr.forEach(([c, o]) => q.addColorStop(o, c)); x.fillStyle = q; x.fillRect(0, 0, cw, eh);
    x.globalCompositeOperation = 'destination-in'; q = x.createLinearGradient(0, 0, 0, eh); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.6, '#000'); x.fillStyle = q; x.fillRect(0, 0, cw, eh);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = .3; g.drawImage(e, 0, y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.restore();
  const fi = 18 * s, fr = lin(0, 0, cw, ch, L.fr); g.strokeStyle = fr; g.lineWidth = 7 * s; rr(g, fi, fi, cw - fi * 2, ch - fi * 2, 28 * s); if (!(gd && gd._ft)) g.stroke();
  /* top: the group and the level */
  const grp = cg ? 'CGM' : 'BNK', px = 42 * s, py = 40 * s, lvt = f === 'x' ? 'CENTER' : `${FIN[f][1]} ${FIN[f][0]}`.toUpperCase(), cr = f === 'x' ? 30 * s : 0;
  g.font = `800 ${34 * s}px ${font3()}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.strokeStyle = L.line; g.lineWidth = 2 * s;
  const pw = g.measureText(grp + '48').width + 40 * s; g.fillStyle = plate; rr(g, px, py, pw, 52 * s, 26 * s); g.fill(); g.stroke();
  g.fillStyle = gilt ? '#2b1420' : '#fff'; g.fillText(grp, px + 20 * s, py + 27 * s); g.fillStyle = L.ac; g.fillText('48', px + 20 * s + g.measureText(grp).width, py + 27 * s);
  g.font = `800 ${23 * s}px ${font3()}`; const lw = g.measureText(lvt).width + 40 * s + cr; g.fillStyle = gilt ? L.ac : plate; if (gilt) g.strokeStyle = '#e2bd78'; rr(g, cw - px - lw, py, lw, 52 * s, 26 * s); g.fill(); g.stroke();
  g.fillStyle = L.lv; g.fillText(lvt, cw - px - lw + 20 * s + cr, py + 27 * s);
  if (cr) { g.save(); g.translate(cw - px - lw + 16 * s, py + 15 * s); g.scale(s, s); g.fill(new Path2D(CROWN)); g.restore(); }
  /* the nameplate */
  g.textBaseline = 'alphabetic'; const nx = 46 * s, set = setOf(k), nm = X.nick(m).toUpperCase();
  if (!gilt) { g.fillStyle = fr; g.fillRect(nx, ch - 246 * s, 150 * s, 4 * s); }
  setFont(g, `italic 800 ${fitText(g, nm, cw - nx * 2, 84 * s, 800)}px ${font3()}`);
  g.fillStyle = '#fff';
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12 * s; g.shadowOffsetY = 3 * s;
  if (f === 'g' || gilt) hueText(g, nm, nx, ch - 150 * s, ch - 220 * s, ch - 140 * s, [['#fff7d1', 0], ['#f1c75a', .45], ['#b9821f', .7], ['#ffe7a0', 1]]); else g.fillText(nm, nx, ch - 150 * s); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.font = `600 ${34 * s}px ${font3()}`; g.fillStyle = ink(gilt ? .9 : .8); g.fillText(m.nameTh || '', nx, ch - 104 * s);
  g.font = `700 ${27 * s}px ${font3()}`; g.fillStyle = gilt ? '#f3d49a' : L.ac; if (gilt) fitText(g, facts(id, m).join('  ·  '), cw * .69, 27 * s, 700); g.fillText(facts(id, m).join('  ·  '), nx, ch - 66 * s);
  fitText(g, setName(set), cw - nx - px, 20 * s, 600); g.fillStyle = ink(gilt ? .8 : .7); g.fillText(setName(set), nx, ch - 35 * s);
}
/* the picture to share: every card of a pack, or the one held up (`own`); any level (the owner, 26 Dec 2026; only Gold before),
   or the reader's album (`alb`: its heading and the line under it; the owner, 26 Dec 2026): up to nine, the picture taller past six */
const ALB_MAX = 9;
async function cardShot(keys, own, alb, bare) {
  const W = 1080, H = (alb && alb.h) || (alb && keys.length > 6 ? 1660 : 1350), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  try { if (document.fonts) await Promise.all(['800', '700', '600'].map((w) => document.fonts.load(`${w} 64px ${font3()}`, 'AAกขที่'))); } catch (e) { /* the fallback font will do */ }
  const n = keys.length, golds = keys.filter((k) => parse(k).f === 'g').length, top = [...ALL].find((f) => keys.some((k) => parse(k).f === f)) || 'c';
  const ms = keys.map((k) => X.member(parse(k).id) || { nick: parse(k).id, nameTh: '' });
  const [ims, gds, logo] = await Promise.all([Promise.all(keys.map((k, i) => loadImg(cutOf(k) || X.photo(ms[i])))), Promise.all(keys.map((k) => cutOf(k) ? loadGround(k) : null)), loadImg(LOGO_URL)]);
  const dr = alb && /^o-/.test(alb.frame || '') ? await (await import('/cardframes.js?v=4')).dress(alb.look, { g, W, H, ...badgeLib.dressed(alb.frame, badgeCtx()), C: badgeCtx(), head: alb.head, sub: alb.sub, k: { loadImg, rr, fitText, wide, font: font3(), tag: TAG, logo } }) : null;
  if (dr) dr.ground();
  /* the same night sky as the card backs: deep plum, pink from above, teal from below, a fine diamond weave */
  const cy = alb ? (H + 80) / 2 : 700;
  if (!dr) {
  let gr = g.createLinearGradient(0, 0, W * .4, H); gr.addColorStop(0, '#3d2160'); gr.addColorStop(.55, '#1a1236'); gr.addColorStop(1, '#2b1548'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  glow(W / 2, -120, 900, 'rgba(228,69,126,.55)'); glow(W / 2, H + 140, 900, 'rgba(46,140,130,.6)');
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1.5; g.beginPath();
  for (let i = -H; i < W + H; i += 22) { g.moveTo(i, 0); g.lineTo(i + H, H); g.moveTo(i, H); g.lineTo(i + H, 0); } g.stroke();
  /* light behind the cards, in the colour of the best one */
  glow(W / 2, cy, alb ? 700 : 560, { x: 'rgba(255,205,225,.5)', n: 'rgba(255,214,130,.46)', g: 'rgba(255,200,80,.42)', h: 'rgba(180,140,255,.42)', c: 'rgba(255,190,220,.22)' }[top]);
  if (top !== 'c') { g.save(); g.translate(W / 2, cy); g.fillStyle = top === 'g' ? 'rgba(255,222,120,.08)' : 'rgba(215,200,255,.07)';
    for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(-34 * H / 1350, -H / 1.5); g.lineTo(34 * H / 1350, -H / 1.5); g.closePath(); g.fill(); } g.restore(); }
  /* the heading */
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const fn = FIN[top][0];
  const head = alb ? alb.head : top === 'n' ? own ? T('การ์ดปีใหม่ของฉัน', 'My New Year Card') : T('ได้การ์ดปีใหม่!', 'I Got a New Year Card!') : own ? T(`การ์ด ${fn} ของฉัน`, `My ${fn} Card`) : top === 'x' ? T('ได้การ์ด Center!', 'I Pulled a Center!') : golds > 1 ? T(`ได้การ์ด Gold ${golds} ใบ!`, `${golds} Gold Cards!`) : top === 'g' ? T('ได้การ์ด Gold!', 'I Pulled a Gold!') : top === 'h' ? T('ได้การ์ด Holo!', 'I Pulled a Holo!') : n > 1 ? T(`แกะซองได้ ${n} ใบ`, `My Pack of ${n}`) : T('ได้การ์ดใหม่!', 'A New Card!');
  fitText(g, head, W - 160, 76, 800); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 18;
  hueText(g, head, W / 2 - wide(g, head) / 2, 150, 70, 160, top === 'g' || top === 'n' ? [['#fff3c4', 0], ['#f2c862', .6], ['#d19a32', 1]] : [['#ffffff', 0], [top === 'h' ? '#dccbff' : top === 'x' ? '#ffb8d2' : '#ffd9e8', 1]]); g.shadowBlur = 0; g.shadowColor = 'transparent';
  g.font = `600 30px ${font3()}`; g.fillStyle = top === 'g' || top === 'n' ? 'rgba(233,201,122,.85)' : 'rgba(255,255,255,.7)'; if (alb) fitText(g, alb.sub, W - 160, 32, 600); midText(g, alb ? alb.sub : top === 'n' ? '✦  HAPPY NEW YEAR  ✦' : '★  MEMBER CARDS  ★', W / 2, 208);
  }
  /* up to three side by side; a whole pack in two rows, the best of it last; an album in rows of two or three */
  const cut = alb && { 3: dr && [1, 2], 4: [2, 2], 5: [2, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] }[n], rows = cut ? cut.map((w, y) => { const a = cut.slice(0, y).reduce((q, v) => q + v, 0); return keys.slice(a, a + w); }) : n > 3 ? [keys.slice(0, 3), keys.slice(3)] : [keys],
    most = Math.max(...rows.map((l) => l.length)), gap = n > (dr ? 2 : 3) ? 26 : 34, cw = Math.min(560, dr && most > 2 ? 276 : dr && n > 2 ? 318 : dr && n > 1 ? 400 : n > 6 ? 276 : n > 4 ? 300 : n > 3 ? 318 : 999, (W - 120 - gap * (most - 1)) / most), ch = cw * 1.42, all = ch * rows.length + gap * (rows.length - 1);
  /* one card held up is the very card on the screen, in 3D; a device that cannot, and a pack or an album, has it drawn */
  let still = null; if (own && !alb && !bare && n === 1) try { const m = await lib3d(); if (m) still = await m.stillCard(spec3(keys[0]), { W, HH: H, cy, h: ch }); } catch (e) { /* the drawn card, then */ }
  if (still) { g.drawImage(still, 0, 0); still.width = still.height = 0; } else if (!bare) { let i = 0; rows.forEach((l, y) => l.forEach((k, x) => { const wd = cw * l.length + gap * (l.length - 1), tilt = rows.length < 2 && n > 1 ? (x - (n - 1) / 2) * .035 : 0;
    g.save(); g.translate((W - wd) / 2 + x * (cw + gap) + cw / 2, cy - all / 2 + y * (ch + gap) + ch / 2); g.rotate(tilt); g.translate(-cw / 2, -ch / 2); paintCard(g, k, ms[i], ims[i], cw, gds[i]); g.restore(); i++; })); }
  /* sparkles round them, for a Holo or a Gold */
  const bw = cw * most + gap * (most - 1); let seed = 48; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; !dr && top !== 'c' && j < 26; j++) { const x = rnd() * W, y = 240 + rnd() * 900, r = 4 + rnd() * 12; if (Math.abs(x - W / 2) < bw / 2 + 10 && Math.abs(y - cy) < all / 2 + 10) continue;
    g.fillStyle = j % 3 ? (top === 'g' || top === 'n' ? 'rgba(255,224,138,.9)' : top === 'x' ? 'rgba(255,196,218,.95)' : 'rgba(214,196,255,.9)') : 'rgba(255,255,255,.85)'; g.beginPath();
    for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, rad = q % 2 ? r * .28 : r; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } g.closePath(); g.fill(); }
  /* the site's mark and address */
  if (dr) { dr.front(); return pngOf(c, '48thdb-album.png'); }
  if (logo) g.drawImage(logo, 64, H - 150, 160, 94);
  g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `600 32px ${font3()}`; g.fillStyle = 'rgba(255,255,255,.8)';
  g.fillText('48thdb.com/cards', W - 64, H - 80);
  g.font = `700 36px ${font3()}`; g.fillStyle = '#fff'; g.fillText(TAG, W - 64, H - 126);
  if (alb && alb.frame) await badgeLib.drawFrame(g, W, H, alb.frame, badgeCtx(), { loadImg, rr, fitText, midText, wide, font: font3() });
  if (bare) return { bg: c, cy, h: ch };   // the ground of the clip: everything but the card
  return pngOf(c, alb ? '48thdb-album.png' : '48thdb-card.png');
}
/* toBlob waits for the page to be idle, up to 7 seconds on a computer busy drawing: past .7 s it is made on the spot */
async function pngOf(c, name) {
  const blob = await new Promise((ok) => { const t = setTimeout(() => { try { const b = atob(c.toDataURL('image/png').split(',')[1]), u = new Uint8Array(b.length); for (let j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); ok(new Blob([u], { type: 'image/png' })); } catch (e) { /* toBlob's own answer, then */ } }, 700);
    c.toBlob((b) => { clearTimeout(t); ok(b); }, 'image/png'); });
  c.width = c.height = 0;   // its memory goes at once, not when Safari gets round to it
  return blob ? new File([blob], name, { type: 'image/png' }) : null;
}
/* made ready beforehand, so the share menu opens at once on a tap */
const shotReady = (el, keys, own) => { if (!el._shot) el._shot = cardShot(keys, own).then((f) => (el._file = f)).catch(() => { el._shot = null; return null; }); return el._shot; };
/* on a computer the picture is copied by the page itself: the Copy of the Mac's own share menu pasted it twice (the owner, 27 Dec 2026) */
const canCopy = () => !!(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) && matchMedia('(hover:hover) and (pointer:fine)').matches;
const shareBtns = (cls, label, off = '') => (canCopy() ? `<button class="cp-btn${cls}" data-cp="share-cards"${off}>${T('คัดลอกรูป', 'Copy picture')}</button><button class="cp-btn is-quiet" data-cp="save-cards"${off}>${T('บันทึกรูป', 'Save')}</button>` : `<button class="cp-btn${cls}" data-cp="share-cards"${off}>${label}</button>`);
function saveShot(file) {
  const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); X.toast(/^video/.test(file.type) ? T('บันทึกคลิปแล้ว', 'Clip saved') : T('บันทึกรูปแล้ว', 'Picture saved'));
}
async function copyShot(el, b) {   // the picture is promised, not waited for: Safari copies only while the press still counts
  b.disabled = true; const pic = (el._file ? Promise.resolve(el._file) : shotReady(el, el._keys, el._own)).then((f) => f || Promise.reject(new Error('none')));
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pic })]); X.toast(T('คัดลอกรูปแล้ว วางในโพสต์ได้เลย', 'Copied: paste it in your post')); }
  catch (e) { const f = await pic.catch(() => null); if (f) saveShot(f); else X.toast(T('ทำรูปไม่สำเร็จ', "Couldn't make the picture")); }
  b.disabled = false;
}
async function shareCards(el, b, save) {
  if (!save && canCopy()) { copyShot(el, b); return; }
  b.disabled = true; const file = el._file || await shotReady(el, el._keys, el._own); b.disabled = false; if (!file) { X.toast(T('ทำรูปไม่สำเร็จ', "Couldn't make the picture")); return; }
  if (save) { saveShot(file); return; }
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: T('การ์ดเมมเบอร์จาก 48thDb', 'Member cards from 48thDb') }); return; }
  } catch (err) { if (err && err.name === 'AbortError') return; }
  saveShot(file);
}

/* ---------- a card ---------- */
const TEAM = { biii: 'Team BIII', nv: 'Team NV', teamc: 'Team C', 'trainee-bnk': 'Trainee', 'trainee-cgm': 'Trainee' };
/* the card's facts in one order everywhere: group, then generation, then team */
const facts = (id, m) => { const d = (data && data.members[id]) || {}, g = /^cgm/.test(id) ? 'CGM48' : 'BNK48', gen = m.gen || d.gen;
  return [g, gen ? T(`รุ่น ${gen}`, `Gen ${gen}`) : '', TEAM[m.teamId] || d.tm || ''].filter(Boolean); };
function cardHtml(k) {
  const { id, f } = parse(k), m = X.member(id) || { nick: id, nameTh: '' }, g = /^cgm/.test(id) ? 'cgm' : 'bnk';
  const set = setOf(k), cut = cutOf(k, '-s');
  return `<div class="cp-card is-${f}${f === 'n' ? ` is-n${set.look}` : ''} is-${g}${cut ? ' is-cut' : ''}${cut && set.page ? ' is-page' : ''}" data-k="${esc(k)}"><div class="cp-in">${cut ? `<img class="cp-gd" src="${ground(k)}" alt="">` : ''}
    <div class="cp-ph"><img src="${esc(cut || X.photo(m))}" alt="" decoding="async" loading="lazy"></div><i class="cp-fr"></i>${f === 'x' || f === 'n' ? `<img class="cp-ft" src="${front(k)}" alt="">` : ''}
    <div class="cp-top"><span class="cp-gp">${g === 'cgm' ? 'CGM' : 'BNK'}<b>48</b></span></div>
    <div class="cp-tx"><b class="cp-nm${X.nick(m).length > 9 ? ' is-long' : ''}" data-noloc>${esc(X.nick(m))}</b><span class="cp-th" data-noloc>${esc(m.nameTh || '')}</span>
    <span class="cp-mt">${facts(id, m).map((x) => `<span>${esc(x)}</span>`).join('')}</span></div>
    <span class="cp-sn" data-noloc>${esc(cardLine(set))}</span><span class="cp-rr">${f === 'n' ? 'New Year' : `${FIN[f][1]} ${FIN[f][0]}`}</span>
  </div></div>`;
}
function backRows(id, m) {
  const d = data && data.members[id] || {}, [grp] = facts(id, m);
  const bd = d.bd ? new Date(d.bd + 'T00:00:00') : null;
  return [
    [T('วง', 'Group'), grp], [T('รุ่น', 'Generation'), (m.gen || d.gen) || ''], [T('ทีม', 'Team'), TEAM[m.teamId] || d.tm || ''],
    [T('วันเกิด', 'Birthday'), bd ? bd.toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : ''],
    [T('ส่วนสูง', 'Height'), d.h ? d.h + ' cm' : ''], [T('จังหวัด', 'Hometown'), d.home || '']].filter((r) => r[1]).map(([a, b]) => [a, String(b)]);
}
function cardBack(id, k) {
  const m = X.member(id) || {}, rows = backRows(id, m);
  return `<div class="cp-back is-${/^cgm/.test(id) ? 'cgm' : 'bnk'}"><b data-noloc>${esc(X.nick(m))}</b><span data-noloc>${esc(m.nameTh || '')}</span>
    <dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><i data-noloc>48thDb · ${esc(cardLine(setOf(k)))}</i></div>`;
}

/* ---------- the page ---------- */
/* the Center cards that are out, and any the reader holds: counted by themselves, never among the rest */
const ctrOut = (s) => ((me && me.packs.x) || []).includes(s.id), ctrKeys = () => mySets().flatMap((s) => (s.x || []).map((id) => `${s.id}:${id}:x`).filter((k) => ctrOut(s) || (me && me.album[k] > 0)));
function totals() {
  const al = (me && me.album) || {}, have = new Set(Object.keys(al).filter((k) => al[k] > 0 && !/[xn]$/.test(k)).map((k) => k.slice(0, k.lastIndexOf(':')))), l = mySets(), cs = ctrKeys();
  return { x: cs.filter((k) => al[k] > 0).length, xof: cs.length, n: have.size, of: l.reduce((a, s) => a + s.members.length, 0), name: l.length === 1 ? setName(l[0]) : l.length ? T(`${l.length} ชุด`, `${l.length} sets`) : '' };
}
/* today and the days after it up to Friday; none at the weekend */
const daysLeft = () => { const wd = new Date(thDay() + 'T00:00:00Z').getUTCDay(); return wd > 0 && wd < 6 ? 6 - wd : 0; };
/* the hour the week's pack opens is the owner's to set (2 Jan 2027; `wkAt` while this Saturday's is still shut, `wkTo` the next one's): told where the pack stands, counted down on the
   day, and the page opens it by itself (`wkWatch`) */
const hmOf = (t) => new Date(t + 7 * 36e5).toISOString().slice(11, 16), hm0 = (t) => !!t && hmOf(t) !== '00:00';
const wkNew = (p) => (hm0(p.wkTo) ? T(`วันเสาร์ ${hmOf(p.wkTo)}\u00a0น.`, `Saturday, ${hmOf(p.wkTo)} Thai time`) : T('วันเสาร์', 'Saturday'));
const wkSay = (t) => T(`วันนี้ ${hmOf(t)}\u00a0น. · เปิดในอีก ${nyLeft(t - nowS())}`, `Today at ${hmOf(t)} Thai time · in ${nyLeft(t - nowS())}`);
let wkT = 0;
function wkWatch() {
  clearTimeout(wkT); const at = me && me.packs.wkAt; if (!at || !root || !root.isConnected) return;
  const s = root.querySelector('.cp-pk[data-kind="wk"] small');
  const tick = () => {
    if (!me || me.packs.wkAt !== at || !root || !root.isConnected) return;
    if (nowS() >= at) { me.packs.wk = true; me.packs.wkAt = 0; X.badge(me.packs, me.album, me.badges); if (view === 'packs') draw(); if (me.packs.out) setTimeout(freshen, Math.random() * 20000); return; }   // more cards may have been let out just before
    if (s && s.isConnected && !me.packs.out) { const t = wkSay(at); if (s.textContent !== t) s.textContent = t; }
    wkT = setTimeout(tick, document.hidden ? 5000 : 1000 - nowS() % 1000 + 20); };
  wkT = setTimeout(tick, 1000 - nowS() % 1000 + 20);
}
function packList() {
  const p = me.packs, out = [], today = thDay();
  const gone = p.out === 'soon' ? T('ยังไม่เปิดให้แกะ เร็ว ๆ นี้', 'Not open yet: coming soon') : T('รอปล่อยการ์ด', 'Waiting for more cards');
  /* the week's five at once, or one a day from Monday to Friday: one or the other, picked anew every Saturday (the owner, 30 Dec 2026) */
  out.push({ kind: 'wk', on: p.wk, pick: p.wk && !!p.dy, title: T('ซองประจำสัปดาห์', 'Weekly pack'), sub: p.wk ? T('เปิดได้ 1 ซอง มี 5 ใบ', '1 pack to open, five cards') : p.wkAt ? wkSay(p.wkAt) : p.dyOn ? T(`รับแบบรายวันอยู่ เลือกใหม่${wkNew(p)}`, `You take a daily pack: choose again on ${wkNew(p)}`) : hm0(p.wkTo) ? T(`ซองใหม่มา${wkNew(p)}`, `The next one on ${wkNew(p)}`) : T('ซองใหม่มาทุกวันเสาร์', 'A new one every Saturday') });
  if (p.dy) out.push({ kind: 'dy', on: p.dy === 'ready', pick: p.dy === 'ready' && !p.dyOn, title: T('ซองรายวัน', 'Daily pack'), sub: { ready: p.dyOn ? T('เปิดได้ 1 ซอง มี 1 ใบ', '1 pack to open, one card') : T('วันละ 1 ใบ จันทร์ถึงศุกร์', 'A card a day, Monday to Friday'), off: T('วันละ 1 ใบ เริ่มวันจันทร์', 'A card a day, from Monday'),
    opened: daysLeft() > 1 ? T('วันนี้เปิดแล้ว ซองใหม่มาพรุ่งนี้', 'Opened today: the next one tomorrow') : T('เปิดแล้ว วันเสาร์เลือกแบบใหม่ได้', 'Opened: choose again on Saturday'), week: T('รับแบบรายสัปดาห์แล้ว เลือกใหม่วันเสาร์', 'You took the weekly pack: choose again on Saturday') }[p.dy] });
  if (p.bx) out.push({ kind: 'bx', on: p.bx === 'won', play: p.bx === 'ready', title: T('ซองอยู่กล่องไหน?', 'Which box is it in?'), sub: { ready: T('เลือกถูกได้การ์ด 1 ใบ · จันทร์ถึงศุกร์', 'Pick one of two: right is a card · once a day, Monday to Friday'), won: T('เลือกถูก! เปิดซองได้', 'You picked right! Open your pack'),
    off: T('เล่นได้จันทร์ถึงศุกร์', 'Open Monday to Friday'), lost: bxMon() ? T('วันนี้เจอน้องแมว วันจันทร์เลือกใหม่', 'A cat today: pick again on Monday') : T('วันนี้เจอน้องแมว พรุ่งนี้เลือกใหม่', 'A cat today: pick again tomorrow'), opened: T('วันนี้ได้ซองแล้ว', 'Done for today') }[p.bx] });
  if (p.bd !== undefined) { const n = (me.badges || {}).n || 0, less = 5 - n % 5;
    out.push({ kind: 'bd', on: p.bdOn, n: p.bdOn ? p.bd : 0, book: !p.bdOn, title: T('ซองจากสมุดตรา', 'Badge pack'), sub: p.bdOn ? p.bd > 1 ? T(`มี ${p.bd} ซอง เปิดได้วันละ 1 ซอง`, `${p.bd} waiting: one a day`) : T('เปิดได้ 1 ซอง มี 1 ใบ', '1 pack to open, one card') : p.bd ? T(`วันนี้เปิดแล้ว เหลือ ${p.bd} ซอง เปิดได้อีกพรุ่งนี้`, `Opened today: ${p.bd} left, the next one tomorrow`) : T(`อีก ${less} ตรา ได้ 1 ซอง`, `${less} more badge${less === 1 ? '' : 's'} for a pack`) }); }
  (p.gift || []).forEach((g) => out.unshift({ kind: 'gift', on: true, c: g.c, each: g.each, title: g.name ? `<span data-noloc>${esc(g.name)}</span>` : T('ซองของขวัญ', 'Gift pack'), sub: T(`รับมาแล้ว ข้างในมีการ์ด ${g.each} ใบ`, `Yours to open: ${g.each} card${g.each > 1 ? 's' : ''}`) }));
  const chName = { quiz: T('แบบทดสอบ 48', '48 quiz'), photo: T('ทายจากรูป', 'Guess the photo'), order: T('เรียงลำดับ', 'Put in order'), shadow: T('ทายเงา', 'Guess the shadow') }[p.chType];
  out.push({ kind: 'ch', sum: p.chSum && p.ch !== 'passed', on: p.ch === 'passed', play: p.ch === 'ready' || p.ch === 'playing', title: `${T('ภารกิจวันนี้', "Today's challenge")} · <span class="cp-nw">${chName}</span>`,
    sub: { ready: T('ผ่านครบทุกข้อ ได้การ์ด 1 ใบ · เล่นได้ครั้งเดียว', 'Get every one right for a card · one try'), playing: T('เล่นต่อ', 'Carry on'),
      passed: T('ผ่านแล้ว! เปิดซองได้', 'Passed! Open your pack'), failed: T('วันนี้ไม่ผ่าน พรุ่งนี้ลองใหม่', 'Not today — try again tomorrow'),
      opened: T('วันนี้ได้ซองแล้ว', 'Done for today') }[p.ch] });
  const days = catDue(X.catDays(), p), care = days.length, catReady = care >= 5 && p.cat <= today;
  out.push({ kind: 'cat', on: catReady, title: T('ซองเลี้ยงแมว', 'Cat-care pack'), days: Math.min(5, care),
    sub: !X.hasCat ? T('รับแมวมาเลี้ยงก่อน แล้วดูแลให้ทุกหลอด 85 ขึ้นไป ครบ 5 วัน ไม่ต้องติดกัน', 'Adopt a cat, then bring every bar to 85 or more on five days, in a row or not')
      : catReady ? T('ครบ 5 วัน! ลุ้น Holo และ Gold มากขึ้น', 'Five days! Better odds of Holo and Gold')
      : p.cat > today ? T(`ซองถัดไปได้ตั้งแต่ ${p.cat}`, `Next one from ${p.cat}`)
      : days.includes(today) ? T(`สะสม ${Math.min(5, care)}/5 วัน · วันนี้นับแล้ว ✓`, `${Math.min(5, care)}/5 days · today is counted ✓`)
      : T(`ทุกหลอด 85 ขึ้นไป สะสม ${Math.min(5, care)}/5 วัน ไม่ต้องติดกัน`, `Every bar at 85 or more: ${Math.min(5, care)}/5 days, in a row or not`) });
  const cks = ckLeft(p);
  out.push({ kind: 'ck', how: true, on: cks.length > 0, d: cks[0] && cks[0].d, e: cks[0] && cks[0].e, n: cks.length, title: T('ซองเช็กอินงาน', 'Check-in pack'),
    sub: cks.length ? T(`เช็กอิน ${X.evTitle(cks[0].e) || ''}`, `Checked in at ${X.evTitle(cks[0].e) || ''}`) : T('เช็กอินด้วยรูปที่งานจริง ได้วันละ 1 ใบ สุ่มทุกระดับ', 'Check in with a photo at an event: a card a day, of any level') });
  if (p.out) out.forEach((x) => { x.on = false; x.play = false; x.pick = false; x.n = 0; x.sub = x.kind === 'bd' && p.bd ? T(`รอปล่อยการ์ด เก็บไว้ให้ ${p.bd} ซอง ไม่หายไปไหน`, `Waiting for more cards: ${p.bd} kept for you`) : x.kind === 'bd' ? x.sub : gone; });
  return out;
}
/* the days checked in on whose pack is still to open: one a day (the owner, 24 Dec 2026) */
/* what the bank says of the packs, with what only `/me` tells kept */
const keepP = (p) => ({ ...p, ckOk: me.packs.ckOk, nyb: me.packs.nyb, nyoff: me.packs.nyoff });
const ckLeft = (p) => (p.ckOk || []).filter((x) => !p.ck.includes(x.d));
/* the days on which every bar of the cat was at 85 or more at once and no pack has used yet, the oldest first: counted in all, so a day missed takes nothing
   away (the owner, 31 Dec 2026; five in a row before). A pack uses the five oldest, and any after them count for the next. index.html counts the same way (cardCatDue) */
const catDue = (days, p) => [...new Set(days)].filter((d) => d > (p.catTo || '') && d <= thDay()).sort();
export_badge();
function export_badge() { window.cardsAvail = (p, catDays) => nyReady(p) + (p.out ? 0 : (p.wk || (p.wkAt && nowS() >= p.wkAt) || (p.dyOn && p.dy === 'ready') ? 1 : 0) + (p.ch === 'passed' ? 1 : 0)
  + (p.bx === 'won' ? 1 : 0) + (catDue(catDays, p).length >= 5 && p.cat <= thDay() ? 1 : 0) + ckLeft(p).length + (p.gift || []).length + (p.bdOn ? 1 : 0)); }

/* what a reader who has not signed in sees, and Google with them (the owner, 27 Dec 2026): a card of each level, how it goes, and one card
 * of every set that is out, each a link to its plain page (card/<set>, scripts/make-card-pages.mjs, which also writes card/sets.json) */
let outSets = null, guestSure = true;
function drawGuest() {
  if (!guestSure) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('กำลังโหลด…', 'Loading…')}</p></div>`; return; }
  const l = (data && outSets ? outSets.map((o) => ({ ...o, s: data.series.find((x) => x.id === o.id) })).filter((o) => o.s) : []), pick = l.slice(0, 3).map((o, i) => `${o.id}:${o.pic}:${'hgc'[i]}`);   /* the newest three sets' own faces, never another card: the rest are for the packs to show (the owner, 27 Dec 2026) */
  const go = `<button class="cp-btn is-big" data-cp="signin">${T('เข้าสู่ระบบเพื่อเริ่มสะสม', 'Sign in to start')}</button>`;
  root.innerHTML = `<div class="cp-wrap is-guest"><header class="cp-g-top"><div><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
      <p class="cp-lead">${T('แกะซองสะสมการ์ดเมมเบอร์ BNK48 และ CGM48 แลกกับเพื่อนได้ ฟรีทุกซอง', 'Open packs, collect the members of BNK48 and CGM48, trade with friends. Every pack is free.')}</p>${go}</div>
      <div class="cp-g-fan">${pick.length ? pick.map((k) => `<div>${cardHtml(k).replace('-s.webp', '.webp')}</div>`).join('') : ''}</div></header>
    ${nyZone()}<ol class="cp-g-how">${[[T('แกะซอง', 'Open packs'), T('ซองใหม่ทุกวันเสาร์ ซองละ 5 ใบ หรือเลือกรับวันละใบ จันทร์ถึงศุกร์ และได้เพิ่มจากภารกิจประจำวัน เลี้ยงแมว และเช็กอินงาน', 'A new pack every Saturday, five cards in each, or a card a day from Monday to Friday. More from the daily challenge, caring for your cat and event check-ins.')],
      [T('สะสมให้ครบ', 'Collect'), T('ทุกคนมี 3 ระดับ Common, Holo และ Gold แยกชุดตามซิงเกิล', 'Every member comes in Common, Holo and Gold, a set for each single.')],
      [T('แลกกับเพื่อน', 'Trade'), T('ใบไหนซ้ำ ส่งลิงก์หรือโค้ดให้เพื่อนแลกได้เลย', 'Got a double? Send a friend a link or a code.')]].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
    ${fairPlay()}
    ${l.length ? `<h2 class="cp-g-h">${T('ชุดการ์ด', 'Sets')} <span>${T(`${l.length} ชุด`, l.length)}</span></h2>
    <ul class="cp-g-sets">${l.map(({ s, pic }) => `<li><a href="/card/${s.id}"><img src="/photos/cards-2/${s.id}/${pic}.webp" width="480" height="682" alt="${T('การ์ด', 'Card:')} ${esc(data.members[pic].n)} ${esc(setName(s))}" loading="lazy" decoding="async"><b data-noloc>${esc(setName(s))}</b><span>${T(`${s.members.length} คน`, `${s.members.length} members`)}</span></a></li>`).join('')}</ul>` : ''}</div>`;
  nyWatch();
}
function draw() {
  if (!root) return;
  if (!X.uid) { drawGuest(); return; }
  if (!me) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('กำลังโหลด…', 'Loading…')}</p></div>`; return; }
  X.at(view, albumSet, step); step = false;
  const t = totals();
  root.innerHTML = `<div class="cp-wrap is-in"><header class="cp-head">
    <div class="cp-hd"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
    <p class="cp-lead">${t.name ? `<span data-noloc>${esc(t.name)}</span> · ` : ''}${T('สะสมแล้ว', 'Collected')} <b>${t.n}</b> / ${t.of}${t.xof ? ` · <span class="cp-lead-x">${FIN.x[1]} Center <b>${t.x}</b> / ${t.xof}</span>` : ''}</p></div>
    <div class="cp-bar"><i style="width:${t.of ? (t.n / t.of * 100).toFixed(1) : 0}%"></i></div>
    <div class="cp-tabs" role="tablist">${[['packs', T('ซอง', 'Packs')], ['album', T('อัลบั้ม', 'Album')], ['badges', T('ตรา', 'Badges')], ['trade', T('แลกการ์ด', 'Trades')]].map(([k, l]) =>
      `<button role="tab" aria-selected="${view === k}" class="${view === k ? 'is-on' : ''}" data-cp="tab" data-v="${k}">${l}${k === 'badges' && view !== 'badges' && newBadges().length ? `<i class="cp-tab-n" aria-label="${T('มีตราใหม่', 'New badges')}"></i>` : ''}</button>`).join('')}</div></header>
    ${view === 'packs' ? drawPacks() : view === 'album' ? drawAlbum() : view === 'badges' ? drawBadges() : drawTrades()}
  </div>`;
  lotWatch(); histLoad(); actTell(); nyWatch(); wkWatch();
  const code = root.querySelector('.cp-code'); if (code) code.onsubmit = (e) => { e.preventDefault(); useCode(code); };
}
/* สมุดตรา (the owner, 27 Dec 2026): cardbadges.js draws it, badges.js says what each badge asks for */
let badgeLib = null;
const badgeCtx = () => ({ X, T, esc, D: data, cardHtml, setName, keys: mineKeys().filter((k) => parse(k).f !== 'n'), sets: mySets().map((s) => s.id).filter((s) => !me || !me.packs.sets || me.packs.sets.includes(s)), ctr: ((me && me.packs.x) || []).length > 0, did: [], bd: me && !me.packs.out ? me.packs.bd || 0 : 0, bdOn: !!(me && !me.packs.out && me.packs.bdOn), hold: me && me.packs.out ? me.packs.bd || 0 : 0, ...((me && me.badges) || {}), fresh: freshB });
const badges = () => badgeLib && !badgeLib.page ? badgeLib : badgeLib ? Promise.resolve(badgeLib) : (badgeLib = import('/cardbadges.js?v=17').then((m) => (badgeLib = m)).catch(() => (badgeLib = null)));
/* the badges come since the book was last open on this device: a dot on the tab, and NEW on each while the book is open */
let freshB = []; const seenAt = () => '48thdb-badges-seen:' + X.uid;
const newBadges = () => { const l = (me && me.badges && me.badges.got) || []; let seen = []; try { seen = JSON.parse(localStorage.getItem(seenAt()) || '[]'); } catch (e) { /* none seen, then */ } return l.filter((b) => !seen.includes(b)); };
const seeBadges = () => { const l = newBadges(); if (!l.length) return; try { if (localStorage.getItem(seenAt())) freshB = [...new Set([...freshB, ...l])];   // the first look at the book marks none: they would all be new
    localStorage.setItem(seenAt(), JSON.stringify(me.badges.got)); } catch (e) { /* the dot stays */ } };
/* under the cards of a pack: the badges they brought */
const freshHtml = (l) => l && l.length && badgeLib && badgeLib.page ? `<button class="mb-fresh" data-cp="to-badges"><span>${l.slice(0, 3).map((id) => badgeLib.mini(id, badgeCtx())).join('')}</span><b>${T(`ได้ตราใหม่ ${l.length} ตรา`, `${l.length} new badge${l.length > 1 ? 's' : ''}`)}</b><i aria-hidden="true">›</i></button>` : '';
function drawBadges() {
  if (badgeLib && badgeLib.page) { seeBadges(); return badgeLib.page(badgeCtx()); }
  badges().then((m) => { if (m && view === 'badges') draw(); });
  return `<p class="cp-empty">${T('กำลังโหลด…', 'Loading…')}</p>`;
}
/* the owner's own card: how many each lot has and has left. Nobody else is sent the figures (the owner, 24 Dec 2026), so
 * none may be written in this file. A released lot is never typed over; the next
 * lot goes out for every set or a few at a time, up to a lot's ceiling (`moreForm`, the owner, 27 Dec 2026). */
const num = (n) => n.toLocaleString('en-US'), sum3 = (o) => o.g + o.h + o.c;
const folds = {};   // which of the owner's folded lists are open: each by its own name
let lotAsk = null, moreAsk = null;
function lotForm(id, go) {
  return `<form class="cp-lot-f" data-id="${esc(id)}">${['g', 'h', 'c'].map((f) => `<label class="is-${f}"><em>${FIN[f][1]} ${FIN[f][0]}</em><input name="${f}" type="number" inputmode="numeric" min="0" max="9999" step="1" required></label>`).join('')}
      <button class="cp-btn" type="submit">${go}</button></form>`;
}
const lotBars = (L) => `<div class="cp-lot-g">${['g', 'h', 'c'].map((f) => `<div class="is-${f}"><em>${FIN[f][1]} ${FIN[f][0]}</em><strong>${num(L.left[f])}</strong><small>${T('เหลือจาก', 'left of')} ${num(L.of[f])}</small><i><u style="transform:scaleX(${(L.of[f] ? L.left[f] / L.of[f] : 0).toFixed(4)})"></u></i></div>`).join('')}</div>`;
const lotLock = () => `<span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you')}</span>`;
/* every set together, in one short box (the owner, 31 Dec 2026: the page had grown very long, and a set just made could not be found in it): what is left, a set
   not released yet with its own button, the two ways to release, and the rest a line each, opened in a sheet (`lotSheet`). A new kind of figure is a line
   there, not another block here */
function lotCard() {
  if (!Array.isArray(me.lot) || !me.lot.length) return '';
  const on = me.lot.filter((L) => L.each), free = me.lot.filter((L) => !L.each), all = { of: { g: 0, h: 0, c: 0 }, left: { g: 0, h: 0, c: 0 } };
  for (const L of on) for (const f of 'ghc') { all.of[f] += L.of[f] + ((L.sp || {})[f] || 0); all.left[f] += L.left[f]; }
  return `<section class="cp-lot is-all"><div class="cp-lot-h"><b>${T('ล็อตการ์ด', 'Card lots')}${on.length ? '' : ` · ${T('ยังไม่ปล่อย', 'not released yet')}`}</b>${lotLock()}</div>
    ${on.length ? `${lotAll(on)}<h3 class="cp-lot-o">${T('การ์ดเพลง แยกตามระดับ', 'Song cards, level by level')}</h3>${lotBars(all)}` : ''}
    ${!on.length ? `${lotForm('*', T(`ปล่อยทุกชุด (${free.length} ชุด)`, `Release every set (${free.length})`))}
    <p>${T('จำนวนต่อเมมเบอร์ 1 คนในแต่ละชุด ปล่อยแล้วลดไม่ได้ และเป็นเพดานของทุกล็อตต่อไป', 'How many of each member in a set. Once released it cannot be cut, and it is the ceiling of every lot after.')}</p>` : ''}
    ${on.length ? `<button class="cp-btn is-big cp-go" data-cp="lk" data-k="go">${T('ปล่อยการ์ด', 'Release cards')}</button>${goSay(free)}` : ''}
    <div class="cp-lot-k">${lotKinds().map(([k, t, p, c]) => `<button class="cp-ac" data-cp="lk" data-k="${k}"><span><b>${t}</b>${p ? `<small>${p}</small>` : ''}</span><strong>${c}</strong></button>`).join('')}</div></section>`;
}
/* every kind of card, released, in the albums and left, together and apart (the owner, 1 Jan 2027). Released is the other two together: the songs' lots with the cards given for
   activities ahead of them (`sp`), every Center let out, and of New Year only the cards opened, as the rest are never made. In the albums: a song's went out of its lots or was given for an activity ahead of
   them (`sp`); a New Year card is made as its box is opened, so there are as many as the boxes opened. Left: what is released and not found yet. The New Year row tells only
   the box open now, which the total leaves out: a box takes what is left in it with it when it shuts, and the total would fall by all of that at each one's hour */
function lotAll(on) {
  const x = (l, f) => l.reduce((a, L) => a + f(L), 0), c = on.filter((L) => L.x), N = me.ny && me.ny.sets.length ? me.ny : null, b = nyNow();
  const song = [x(on, (L) => sum3(L.of) + (L.sp ? L.sp.g + L.sp.h : 0)), 0, x(on, (L) => sum3(L.left))], ctr = [x(c, (L) => L.x.who.length * L.x.each), x(c, (L) => x(L.x.out || [], (n) => n)), x(c, (L) => L.x.left || 0)]; song[1] = song[0] - song[2];
  const ny = N ? x(N.sets, (q) => q.n) : 0;
  const row = (t, o, n, l, say = '') => `<tr><th scope="row">${t}</th><td><strong>${num(o)}</strong></td><td><strong>${num(n)}</strong></td><td>${l === null ? `<small>${say}</small>` : `<strong>${num(l)}</strong>`}</td></tr>`;
  return `<table class="cp-lot-t"><thead><tr><td></td><th scope="col">${T('ปล่อยแล้ว', 'Released')}</th><th scope="col">${T('อยู่ในอัลบั้ม', 'In albums')}</th><th scope="col">${T('เหลือ', 'Left')}</th></tr></thead><tbody>${row(T('รวม', 'Total'), song[0] + ctr[0] + ny, song[1] + ctr[1] + ny, song[2] + ctr[2])}${row(T('เพลง', 'Songs'), ...song)}${ctrSets().length ? row('Center', ctr[0], ctr[1], ...(c.some((L) => L.x.each) ? [ctr[2]] : [null, T('ยังไม่ปล่อย', 'not released yet')])) : ''}${!N ? '' : b && N.cap ? row(T('ปีใหม่', 'New Year'), ny, ny, Math.max(0, N.cap - N.sets.find((q) => q.id === b.id).n)) + `<tr class="is-say"><td colspan="4">${N.off ? T('เหลือ: หยุดแจกไว้ ไม่นับในยอดรวม', 'Left: stopped, and not in the total') : T(`เหลือ: กล่องที่เปิดอยู่ ถึง ${nyHm(b.till)} น. ไม่นับในยอดรวม`, `Left: the box open until ${nyHm(b.till)}, not in the total`)}<br>${T('ปล่อยแล้ว: นับเฉพาะใบที่แฟน ๆ เปิดแล้ว', 'Released: only the cards readers have opened')}</td></tr>` : row(T('ปีใหม่', 'New Year'), ny, ny, null, nySoon() ? T('ยังไม่เปิด', 'not open yet') : T('แจกจบแล้ว', 'over'))}</tbody></table>`;
}
const nySoon = () => (me.packs.nyb || []).some((b) => b.till > nowS()), nyNow = () => (me.packs.nyb || []).find((b) => b.at <= nowS() && nowS() < b.till);
/* everything that lets cards out is behind one button (the owner, 1 Jan 2027, who got lost between the buttons, the lines and the sets): what can go out, what waits for its hour,
   which sets rest and what has gone out on time, in one sheet (`goLot`). A new way to let cards out is a row there, never a button somewhere else */
const waitN = (l) => l.reduce((a, x) => a + x.n, 0), inSch = (id, kind) => schOn().find((x) => x.kind === kind && x.body.ids.includes(id));
function goSay(free) {
  const on = schOn(), at = on.length && on[0].at, q = on.filter((x) => x.at === at), rest = on.length - q.length, l = free.filter((L) => !inSch(L.id, 'more'));
  return on.length || l.length ? `<p class="cp-lot-w">${on.length ? `${T(`ตั้งเวลาไว้: <b>${whenWord(at)}</b> ${num(waitN(q))} ใบ`, `Set for <b>${whenWord(at)}</b>: ${num(waitN(q))} cards`)}${rest ? T(` และหลังจากนั้นอีก ${rest} รายการ`, `, and ${rest} more after`) : ''}` : ''}${on.length && l.length ? '<br>' : ''}${l.length ? `${T('ชุดใหม่ยังไม่ปล่อย:', 'New, not released:')} ${lotNames(l)}` : ''}</p>` : '';
}
function goLot() {
  const on = me.lot.filter((L) => L.each), free = me.lot.filter((L) => !L.each), pool = evenPool(), lots = openLots().filter((n) => on.some((L) => L.lot === n)), ctr = ctrSets().filter((L) => !L.x.each), off = on.filter(resting), sch = schOn();
  const row = (cp, t, p, more = '') => `<button class="cp-ac" data-cp="${cp}"${more}><span><b>${t}</b><small>${p}</small></span></button>`;
  const set = (x) => x ? ` · ${T(`ตั้งไว้แล้ว ${whenWord(x.at)}`, `set for ${whenWord(x.at)}`)}` : '', late = free.filter((L) => !inSch(L.id, 'more'));
  const behind = lots.length > 1 ? on.filter((L) => L.lot < lots[lots.length - 1]) : [];
  return `<h3 class="cp-go-h">${T('จะปล่อยอะไร', 'What to release')}</h3><div class="cp-go-l">
    ${free.length ? row('more', T('ชุดใหม่', 'A new set'), `${lotNames(free)}${late.length ? '' : set(inSch(free[0].id, 'more'))}`, free.length === 1 ? ` data-id="${esc(free[0].id)}"` : ' data-new="1"') : ''}
    ${pool.length ? row('even', T('เติมทุกเพลงเท่า ๆ กัน (รอบสมดุล)', 'Every song alike (a balanced round)'), T(`${pool.length} เพลง ใช้อันนี้เป็นหลัก มีจำนวนแนะนำให้ จะปล่อย Holo หรือ Common อย่างเดียวก็ได้`, `${pool.length} songs. The usual one: it says how much is wanted, and can be Holo or Common alone`)) : ''}
    ${lots.length ? row('more', T('เลือกบางเพลง (ทีละล็อต)', 'Some songs (lot by lot)'), behind.length ? T(`เพลงที่ยังปล่อยน้อยกว่าเพลงอื่น: ${lotNames(behind)}`, `Behind the others: ${lotNames(behind)}`) : T('เลือกเพลงและจำนวนต่อคนเอง', 'Pick the songs and how many of each member'), ` data-lot="${lots[0]}"`) : ''}
    ${ctr.length ? row('ctr', T('การ์ด Center', 'Center cards'), T(`ยังไม่ปล่อย ${ctr.length} เพลง`, `${ctr.length} songs not released`)) : ''}</div>
    <h3 class="cp-go-h">${T('ตั้งเวลาไว้', 'Set for later')}</h3>${schLot(off)}
    <h3 class="cp-go-h">${T('พักชุดการ์ด', 'Rest a set')}</h3>${restLot()}
    <h3 class="cp-go-h">${T('เวลาเปิดซองสัปดาห์', "The weekly pack's hour")}</h3>${wkLot()}
    ${schDone()}`;
}
/* how long what is left and what waits will last; the bank is asked once, as it reads every reader for it */
const goPlan = (el) => { if (!evenPlan && schOn().length) api('/plan').then((P) => { evenPlan = P; if (el.isConnected) lotPaint(); }, () => {}); };
function goEnd() {
  const P = evenPlan; if (!P) return ''; const sch = schOn(), have = stockOf(me.lot.filter((L) => !resting(L))) + waitN(sch), lack = Math.ceil((evenNeed(P, 7) - have) / 100) * 100, end = evenEnd(P, have);
  return `<div class="cp-go-e${lack > 0 ? ' is-low' : ''}"><p>${T('รวมกับที่เหลืออยู่', 'With what is left')} <b>${T(`${num(have)} ใบ`, `${num(have)} cards`)}</b></p><p>${T('น่าจะหมดราว', 'Gone by about')} <b>${end ? dayWord(end) : T('เกิน 2 เดือน', '2 months +')}</b></p>${lack > 0 ? `<p>${T(`ถ้าอยากให้พอ 7 วัน ยังขาดราว <b>${num(lack)} ใบ</b>`, `To last 7 days, about <b>${num(lack)}</b> more`)}</p>` : `<p>${T('พอใช้ 7 วันแล้ว', 'Enough for 7 days')}</p>`}</div>`;
}
/* the lines under the buttons: [which, its name, what it says, its figure] */
function lotKinds() {
  const on = me.lot.filter((L) => L.each), ctr = ctrSets(), out = ctr.filter((L) => L.x.each), N = nyLot(), last = Math.max(0, ...on.map((L) => (L.runs || []).length)), R = last && lotRun(last);
  return [['sets', T('ดูทีละชุด', 'One set at a time'), '', T(`${me.lot.length} ชุด`, `${me.lot.length} sets`)],
    ...(R ? [['runs', T('ปล่อยไปแล้วเท่าไหร่', 'How much is out'), R.r ? T(`${lotName(last)} ปล่อยแล้ว ${num(R.o)} จาก ${num(R.o + R.r)} ใบ`, `${lotName(last)}: ${num(R.o)} of ${num(R.o + R.r)} cards out`) : T(`${lotName(last)} ปล่อยครบแล้ว`, `${lotName(last)} is all out`), T(`${last} ล็อต`, `${last} lot${last > 1 ? 's' : ''}`)]] : []),
    ...(ctr.length ? [['ctr', `${FIN.x[1]} ${T('การ์ด Center', 'Center cards')}`, '', T(`${out.length}/${ctr.length} เพลง`, `${out.length} of ${ctr.length}`)]] : []),
    ...(pickRows().length ? [['pick', T('รับซองแบบไหนมากกว่า', 'Weekly or daily'), T('สัปดาห์นี้', 'This week'), pickSay(pickRows()[0])]] : []),
    ...(N ? [['ny', `${FIN.n[1]} ${T('กล่องปีใหม่', 'New Year boxes')}`, '', nyState()]] : [])];
}
/* how many took five at once and how many a card a day, a week a row (the owner, 1 Jan 2027): counts only, theirs alone to see */
const pickRows = () => Object.entries((me && me.pick) || {}).map(([w, [a, b]]) => ({ w, a, b, n: a + b })).filter((r) => r.n).sort((x, y) => (x.w < y.w ? 1 : -1));
const pickPc = (r) => { const p = r.a / r.n * 100; return r.a && r.b ? Math.min(99, Math.max(1, Math.round(p))) : p; };   // never 100 while somebody took the other
const pickSay = (r) => (r.a === r.b ? T('เท่ากัน', 'even') : r.a > r.b ? T(`ซองสัปดาห์ ${pickPc(r)}%`, `weekly ${pickPc(r)}%`) : T(`ซองรายวัน ${100 - pickPc(r)}%`, `daily ${100 - pickPc(r)}%`));
function pickLot() {
  const l = pickRows(), day = (w, n) => new Date(Date.parse(w + 'T00:00:00Z') + n * 864e5).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' }), now = new Date(nowS() + 7 * 36e5).toISOString().slice(0, 10), on = (r) => now < new Date(Date.parse(r.w + 'T00:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
  const row = (r, t, s) => `<div class="cp-pick"><p><b>${t}</b><span>${s}</span></p><div class="cp-pick-b"><u style="transform:scaleX(${(r.a / r.n).toFixed(4)})"></u></div>
      <div class="cp-pick-n"><div class="is-wk"><em>${T('ซองประจำสัปดาห์', 'Weekly pack')}</em><strong>${num(r.a)}</strong><small>${T('คน', 'people')} · ${pickPc(r)}%</small></div><div class="is-dy"><em>${T('ซองรายวัน', 'Daily pack')}</em><strong>${num(r.b)}</strong><small>${T('คน', 'people')} · ${100 - pickPc(r)}%</small></div></div></div>`;
  const all = l.reduce((q, r) => ({ a: q.a + r.a, b: q.b + r.b, n: q.n + r.n }), { a: 0, b: 0, n: 0 });
  return `${l.length > 1 ? row(all, T('รวมทุกสัปดาห์', 'Every week together'), T(`${l.length} สัปดาห์`, `${l.length} weeks`)) : ''}${l.slice(0, 12).map((r) => row(r, on(r) ? T('สัปดาห์นี้', 'This week') : `${day(r.w, 0)} – ${day(r.w, 6)}`, on(r) ? `${day(r.w, 0)} – ${day(r.w, 6)}` : '')).join('')}
    <p class="cp-ac-n">${T('นับคนที่เลือกแล้วในสัปดาห์นั้น คนละครั้ง', 'Each account counts once a week, when it has chosen.')}${l.some((r) => r.w === '2026-12-26') ? `<br>${T('สัปดาห์ 26 ธ.ค. ซองรายวันเพิ่งเริ่มวันที่ 30 ตัวเลขเลยน้อยกว่าปกติ', 'In the week of 26 Dec the daily pack only began on the 30th, so its figure is low.')}` : ''}</p>`;
}
/* let out at an hour the owner sets (their word, 1 Jan 2027, for everywhere cards are let out): the sheet that asks once more takes it, now or later, Thai time. The bank does
   it at the hour by itself (`setOut`, `onTime` in worker/cards.js); until then it is a line in the box and can be called off. Readers are told nothing of it */
const SCH_FAR = 60, schOn = () => ((me && me.sch) || []).filter((x) => !x.end), schNames = (x) => lotNames(me.lot.filter((L) => x.body.ids.includes(L.id)));
const whenWord = (t) => { const d = new Date(t), o = { timeZone: 'Asia/Bangkok' }, day = d.toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { ...o, weekday: 'short', day: 'numeric', month: 'short' }), hm = d.toLocaleTimeString('en-GB', { ...o, hour: '2-digit', minute: '2-digit' }); return T(`${day} เวลา ${hm}\u00a0น.`, `${day}, ${hm} Thai time`); };
const whenIn = (t) => { const m = Math.max(1, Math.round((t - nowS()) / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? T(`อีก ${d} วัน${h % 24 ? ` ${h % 24} ชม.` : ''}`, `in ${d} d${h % 24 ? ` ${h % 24} h` : ''}`) : h ? T(`อีก ${h} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}`, `in ${h} h${m % 60 ? ` ${m % 60} min` : ''}`) : T(`อีก ${m} นาที`, `in ${m} min`); };
function whenHtml() {
  const n = schOn().length, r = (v, on, t) => `<label><input type="radio" name="when" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`;
  return `<div class="cp-gf cp-when"><em>${T('ปล่อยเมื่อไหร่', 'When')}</em><div class="cp-gf-p" role="radiogroup" aria-label="${T('ปล่อยเมื่อไหร่', 'When')}">${r('', true, T('ปล่อยตอนนี้', 'Now'))}${r('1', false, T('ตั้งเวลา', 'Later'))}</div>
      <div class="cp-when-t" hidden><input name="at" type="datetime-local" aria-label="${T('วันและเวลาที่ปล่อย เวลาไทย', 'The day and time, Thai time')}"><p></p></div>${n ? `<p>${T(`มีที่ตั้งเวลาไว้แล้ว ${n} รายการ`, `${n} already set for later`)}</p>` : ''}</div>`;
}
function whenSet(el) {
  const w = el.querySelector('.cp-when'), i = w.querySelector('[name="at"]'), box = w.querySelector('.cp-when-t'), b = el.querySelector('.cp-acts .cp-btn'), last = el.querySelector('.cp-hint b'), was = last.textContent, go = b.textContent;
  i.min = thLocal(nowS() + 6e4); i.max = thLocal(nowS() + SCH_FAR * DAYMS); i.value = thLocal(satAfter(nowS()));
  const say = () => { const later = w.querySelector('[name="when"]:checked').value, t = ofLocal(i.value), ok = t > nowS() && t <= nowS() + SCH_FAR * DAYMS; box.hidden = !later; b.disabled = !!later && !ok; b.textContent = later ? T('ตั้งเวลาปล่อย', 'Set it') : go;
    box.querySelector('p').innerHTML = ok ? `<b>${whenWord(t)}</b> · ${whenIn(t)}` : t <= nowS() ? T('เวลานี้ผ่านไปแล้ว เลือกใหม่', 'That time has passed: pick another') : i.value ? T(`ตั้งล่วงหน้าได้ไม่เกิน ${SCH_FAR} วัน`, `${SCH_FAR} days ahead at most`) : T('เลือกวันและเวลา', 'Pick a day and time');
    last.textContent = later ? T('ยกเลิกได้จนกว่าจะถึงเวลา ปล่อยแล้วเอาคืนไม่ได้', 'It can be called off until then. Once released, they cannot be taken back.') : was; };
  w.addEventListener('input', (e) => { e.stopPropagation(); say(); }); say();
}
/* the hour picked, 0 for now, false when it has just gone by */
function whenOf(b) { const w = b.closest('.cp-ov').querySelector('.cp-when'); if (!w || !w.querySelector('[name="when"]:checked').value) return 0; const t = ofLocal(w.querySelector('[name="at"]').value); if (t > nowS()) return t; X.toast(T('เวลานี้ผ่านไปแล้ว เลือกใหม่', 'That time has passed: pick another')); return false; }
const whenKey = (b) => { const o = b.closest('.cp-ov'); return o._when = o._when || Math.random().toString(36).slice(2) + Date.now().toString(36); };   // one a sheet: sent again after a dropped line it is the same one, and the same round set again on purpose is another
const whenSaid = (t) => T(`ตั้งเวลาแล้ว: ${whenWord(t)}`, `Set for ${whenWord(t)}`), whenBad = (e) => (e.message === 'time' ? T('เวลานี้ผ่านไปแล้ว เลือกใหม่', 'That time has passed: pick another') : e.message === 'many' ? T('ตั้งไว้เยอะแล้ว ยกเลิกบางรายการก่อน', 'Too many are waiting: call one off first') : '');
const schName = (x) => (x.kind === 'ctr' ? T('การ์ด Center', 'Center cards') : x.body.even ? x.body.only ? T(`${FIN[x.body.only][0]} ล้วน`, `${FIN[x.body.only][0]} only`) : T('รอบสมดุล', 'Balanced round') : `${Number(x.body.lot) === 1 ? T('ชุดใหม่', 'New set') : T('บางเพลง', 'Some songs')} · ${lotName(x.body.lot)}`);
/* hour by hour, what goes out then with its total; the same thing set more than once is one row with how many times */
function schLot(off = []) {
  const on = schOn(), hours = [...new Set(on.map((x) => x.at))]; if (!on.length) return `<p class="cp-lk-s">${T('ยังไม่มี เลือกข้างบนแล้วกด “ตั้งเวลา” ในหน้ายืนยัน', 'Nothing yet. Pick something above, then “Later” on the last step.')}</p>`;
  return `${hours.map((t) => { const l = on.filter((x) => x.at === t), add = {}, rows = []; for (const x of l) { for (const f in x.add) add[f] = (add[f] || 0) + x.add[f]; const k = x.kind + JSON.stringify(x.body), r = rows.find((y) => y.k === k); if (r) { r.l.push(x); } else rows.push({ k, l: [x] }); }
    const shut = off.filter((L) => (!L.rest || L.rest > t) && l.some((x) => x.body.ids.includes(L.id)));
    return `<div class="cp-sch"><p><b>${whenWord(t)}</b><span>${whenIn(t)}</span></p><strong>${T(`${num(waitN(l))} ใบ`, `${num(waitN(l))} cards`)}</strong><small>${[...'ghcx'].filter((f) => add[f]).map((f) => `${FIN[f][0]} ${num(add[f])}`).join(' · ')}</small>
      ${rows.map(({ l: q }) => `<div class="cp-sch-1"><div><b>${schName(q[0])}${q.length > 1 ? ` × ${q.length}` : ''}</b><small>${schNames(q[0])}</small><small>${T(`${num(waitN(q))} ใบ`, `${num(waitN(q))} cards`)}${schEach(q[0]) ? ` · ${schEach(q[0])}` : ''}</small></div><button class="cp-btn is-quiet" data-cp="sch-off" data-id="${q[q.length - 1].id}">${T('ยกเลิก', 'Call off')}</button></div>`).join('')}
      ${shut.length ? `<p class="cp-sch-w">${T(`${lotNames(shut)} ยังพักอยู่ตอนนั้น ซองจะสุ่มไม่เจอจนกว่าจะเปิด`, `${lotNames(shut)} will still be resting then: packs draw none until opened`)}</p>` : ''}</div>`; }).join('')}${goEnd()}`;
}
const schEach = (x) => (x.kind === 'ctr' ? T(`แบบละ ${x.body.n} ใบ`, `${x.body.n} of each`) : !x.body.even ? '' : x.body.only ? T(`คนละ ${x.body.amt} ใบ`, `${x.body.amt} a member`) : T(`${x.body.amt} รอบ`, `${x.body.amt} round${x.body.amt > 1 ? 's' : ''}`));
function schDone() {
  const done = ((me && me.sch) || []).filter((x) => x.end).sort((a, b) => b.at - a.at); if (!done.length) return '';
  return `<h3 class="cp-go-h">${T('ปล่อยตามเวลาไปแล้ว', 'Gone out on time')}</h3>${done.map((x) => `<div class="cp-sch is-end"><p><b>${schName(x)}</b><span>${whenWord(x.at)}</span></p><strong>${x.got ? T(`${num(x.got)} ใบ`, `${num(x.got)} cards`) : T('ไม่ได้ปล่อย', 'not released')}</strong>${x.got ? '' : `<small>${x.late ? T('เลยเวลาไปนานแล้ว เลยไม่ปล่อยให้เอง', 'Found long after its time, so it was left') : T('ถูกปล่อยไปก่อนถึงเวลาแล้ว', 'They had gone out before then')}</small>`}</div>`).join('')}`;
}
function schAsk(id) {
  const x = schOn().find((y) => y.id === id); if (!x) { lotDone(); return; }
  sheet(`<h2 class="cp-sh">${T('ยกเลิกที่ตั้งเวลาไว้ไหม?', 'Call it off?')}</h2><p class="cp-hint"><b>${schName(x)} · ${T(`${num(x.n)} ใบ`, `${num(x.n)} cards`)}</b><br>${whenWord(x.at)}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="sch-go" data-id="${x.id}">${T('ยกเลิกรายการนี้', 'Call it off')}</button><button class="cp-btn is-quiet" data-cp="close">${T('เก็บไว้', 'Keep it')}</button></div>`, 'is-lots');
}
async function schOff(b) {
  b.disabled = true;
  try { const r = await api('/lot/off', { id: b.dataset.id }); me.sch = r.sch; lotDone(); X.toast(T('ยกเลิกแล้ว', 'Called off')); }
  catch (e) { b.disabled = false; if (e.message !== 'gone') { X.toast(T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); return; } me = await api('/me').catch(() => me); lotDone(); X.toast(T('รายการนี้ปล่อยหรือยกเลิกไปแล้ว', 'It has gone out, or was called off already')); }
}
/* one of those lines, opened. Its figures go down as the box's do (`lotPaint`), and a thing done from it comes back to it (`lotDone`) */
let lotFrom = '', lotQ = '', lotTop = 0;
const lotBody = (k) => ({ go: goLot, sets: lotSets, runs: lotRuns, ctr: ctrLot, ny: nyLot, pick: pickLot }[k]());
function lotSheet(k, back) {
  if (!back) { lotQ = ''; for (const x in folds) if (x.startsWith('set-')) delete folds[x]; }
  const el = sheet(`<h2 class="cp-sh">${k === 'go' ? T('ปล่อยการ์ด', 'Release cards') : (lotKinds().find((x) => x[0] === k) || [])[1] || ''}</h2>${k === 'sets' ? albumFind().replace(/value="[^"]*"/, 'value=""').replace(/placeholder="[^"]*"/, `placeholder="${T('ค้นชื่อเพลง', 'Find a song')}"`).replace(/(type="search"[^>]*?)aria-label="[^"]*"/, `$1aria-label="${T('ค้นชื่อเพลง', 'Find a song')}"`) : ''}<div class="cp-lot cp-lk">${lotBody(k)}</div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-alm is-lk'), q = el.querySelector('.cp-q input'); el._k = k; if (k === 'go') goPlan(el);
  if (q) { q.value = lotQ; q.addEventListener('input', (e) => { e.stopPropagation(); lotQ = q.value; lotFind(el); }); kbFit(el, q); lotFind(el); }
  if (back) { el.classList.add('is-on'); el.querySelector('.cp-sheet').scrollTop = lotTop; }
}
const lotFind = (el) => { const q = lotQ.trim().toLowerCase(); let n = 0; el.querySelectorAll('.cp-lot-s').forEach((d) => { d.hidden = !!q && !d.dataset.q.includes(q); n += !d.hidden; }); const no = el.querySelector('.cp-lot-no'); if (no) no.hidden = n > 0; };
const lotAt = (b) => { const ov = b.closest('.cp-ov.is-lk'); lotFrom = ov ? ov._k : ''; lotTop = ov ? ov.querySelector('.cp-sheet').scrollTop : 0; };
const lotDone = () => { closeSheet(); draw(); if (lotFrom) lotSheet(lotFrom, true); lotFrom = ''; };
/* every set, a line each: those not released yet first, then the newest first */
function lotSets() {
  const l = [...me.lot.filter((L) => !L.each), ...me.lot.filter((L) => L.each)];
  return l.map((L) => { const s = data.series.find((x) => x.id === L.id) || {}, k = 'set-' + L.id;
    return `<details class="cp-lot-s" data-fold="${esc(k)}" data-q="${esc([s.name, s.en].filter(Boolean).join(' ').toLowerCase())}"${folds[k] ? ' open' : ''}><summary><span><b data-noloc>${esc(lotNm(L))}</b><small>${L.each ? `${resting(L) ? `${T('พักอยู่', 'resting')} · ` : ''}${T(`เหลือ ${num(sum3(L.left))} จาก ${num(sum3(L.of))} ใบ`, `${num(sum3(L.left))} left of ${num(sum3(L.of))}`)}` : T('ยังไม่ปล่อย', 'not released yet')}</small></span>${L.each ? `<i><u style="transform:scaleX(${(sum3(L.of) ? sum3(L.left) / sum3(L.of) : 0).toFixed(4)})"></u></i>` : ''}</summary>${lotOne(L)}</details>`; }).join('') + `<p class="cp-lot-no" hidden>${T('ไม่มีชุดชื่อนี้', 'No set of that name')}</p>`;
}
/* the figures go down by themselves while the owner looks (their word, 27 Dec 2026): asked for every three seconds, only on this tab and
   while the page is in front, and written in where they stand, so nothing folded open or typed is lost */
let lotT = 0, lotV = '', lotBad = 0, lotNy = '';   // lotNy: the New Year box open when last looked, so its row turns over at the hour with nothing opened meanwhile
const lotOn = () => !!(root && root.isConnected && !document.hidden && view === 'packs' && me && Array.isArray(me.lot) && me.lot.some((L) => L.each));
function lotWatch() { clearTimeout(lotT); lotT = lotOn() ? setTimeout(lotLook, 3000 * 2 ** lotBad) : 0; }
async function lotLook() {
  if (lotOn() && !busy) {
    try { const r = await api('/left?v=' + encodeURIComponent(lotV)); lotBad = 0; if (!busy && lotOn()) { if (r.lot) { me.lot = r.lot; if (r.sch) me.sch = r.sch; if (r.ny) me.ny = r.ny; if (r.pick) me.pick = r.pick; } const b = (nyNow() || {}).id || ''; if (r.lot || b !== lotNy) { lotNy = b; lotPaint(); } if (r.acts) { me.acts = r.acts; actPaint(); } lotV = r.v; } }
    catch (e) { lotBad = Math.min(4, lotBad + 1); }
  }
  if (lotOn() && !root.querySelector('.cp-bell') && X.bell && X.bell() !== 'wait') actPaint();   // the switch, once it is known what this device can do
  lotWatch();
}
/* which of them have been found: the card and its song, never whose it is (the owner, 28 Dec 2026) */
const ctrOut1 = (on) => { const l = on.flatMap((L) => L.x.who.map((id, i) => ({ L, id, n: (L.x.out || [])[i] || 0 }))).filter((x) => x.n); return l.length ? `<div class="cp-ctr-o"><em>${T('มีคนเจอแล้ว', 'Found')}</em><div>${l.map(({ L, id, n }) => `<div>${cardHtml(`${L.id}:${id}:x`)}<b data-noloc>${esc(X.nick(X.member(id)))}</b><small data-noloc>${esc(setName(data.series.find((x) => x.id === L.id)))}</small>${L.x.each > 1 ? `<small>${T(`${n} จาก ${L.x.each} ใบ`, `${n} of ${L.x.each}`)}</small>` : ''}</div>`).join('')}</div></div>` : ''; };
/* the Center cards, let out a few songs at a time (the owner's word, 27 Dec 2026): how many of each is typed once and is theirs alone, as every
   figure here is. Once out, a song's are never changed */
const ctrSets = () => me.lot.filter((L) => L.each && L.x);
function ctrLot() {
  const l = ctrSets(), on = l.filter((L) => L.x.each), who = (q) => q.reduce((a, L) => a + L.x.who.length, 0); if (!l.length) return '';
  return `<div class="cp-ctr"><p class="cp-lk-s">${on.length ? T(`ปล่อยแล้ว ${on.length}/${l.length} เพลง`, `${on.length} of ${l.length} songs`) : T('ยังไม่ปล่อย', 'not released yet')}</p>
    ${on.length ? `<div class="cp-lot-g is-one"><div class="is-x"><strong>${num(on.reduce((a, L) => a + L.x.left, 0))}</strong><small>${T('ยังไม่มีใครเจอ จาก', 'not found yet, of')} ${num(on.reduce((a, L) => a + L.x.who.length * L.x.each, 0))}</small><i><u style="transform:scaleX(${(on.reduce((a, L) => a + L.x.left, 0) / on.reduce((a, L) => a + L.x.who.length * L.x.each, 0)).toFixed(4)})"></u></i></div></div>` : ''}
    ${ctrOut1(on)}</div>`;
}
let ctrAsk = null;
/* the New Year boxes (the owner, 31 Dec 2026): how many have been opened, theirs alone to see, and a switch that stops them for a while */
const nyName = (id) => setName((data.ny || []).find((s) => s.id === id)).split(' · ').pop();
const nyPast = () => (data.ny || []).filter((s) => Date.parse(s.to) < nowS());   // their hours are over: a link of the owner's can still open one (`giftForm`)
const nyState = () => me.ny.off ? T('หยุดไว้', 'stopped') : (me.packs.nyb || []).some((b) => b.till > nowS()) ? T('เปิดเองตามเวลา', 'by themselves') : T('จบแล้ว', 'over');
function nyLot() {
  const N = me.ny; if (!N || !N.sets.length) return '';
  const live = (me.packs.nyb || []).some((b) => b.till > nowS()); if (!N.cap && live) return '';   // told on its own, above everything (`nyNeed`)
  return `<div class="cp-ctr cp-nyl"><p class="cp-lk-s">${N.off ? T('หยุดไว้ชั่วคราว', 'stopped for now') : live ? T('เปิดและปิดเองตามเวลา', 'open and shut by themselves') : T('จบแล้ว', 'over')}</p>
    <div class="cp-nyl-g">${N.sets.map((s) => `<div><em>${esc(nyName(s.id))}</em><strong>${num(s.n)}</strong><small>${T('เปิดแล้ว จาก', 'opened of')} ${num(N.cap)}</small></div>`).join('')}</div>${live ? `<button class="cp-btn is-quiet cp-more-b" data-cp="ny-cap">${T('เปลี่ยนจำนวนต่อกล่อง', 'Change how many a box gives')}</button><button class="cp-btn is-quiet cp-more-b" data-cp="ny-off" data-v="${N.off ? 0 : 1}">${N.off ? T('แจกต่อ', 'Carry on') : T('หยุดแจกชั่วคราว', 'Stop them for now')}</button>` : ''}${N.cap && nyPast().length ? `<button class="cp-btn is-quiet cp-more-b" data-cp="gift-new" data-ny="${nyPast()[0].id}">${T('ทำลิงก์ให้คนที่พลาด', 'A link for those who missed one')}</button>` : ''}</div>`;
}
/* the number a box may give is typed here and kept by the bank, never in this file: until it is, no box opens, so it is asked for before all else */
const nyNeed = () => (me.ny && !me.ny.cap && (me.packs.nyb || []).some((b) => b.till > nowS()) ? `<section class="cp-nyn"><h2>${T('ใส่จำนวนการ์ดปีใหม่ก่อนเที่ยงคืน', 'Set how many New Year cards before midnight')}</h2><p>${T('กล่องปีใหม่จะยังไม่เปิดให้ใคร จนกว่าคุณจะใส่จำนวน<br>มีแค่คุณที่เห็นข้อความนี้', 'No box opens for anyone until you set it.<br>Only you see this.')}</p><button class="cp-btn is-big" data-cp="ny-cap">${T('ใส่จำนวน', 'Set the number')}</button></section>` : '');
function nyCapForm() {
  const N = me.ny, m = data.ny[0].members.length, el = sheet(`<h2 class="cp-sh">${T('แต่ละกล่องแจกได้กี่ใบ?', 'How many may each box give?')}</h2><form class="cp-nyc"><input name="n" type="text" inputmode="numeric" autocomplete="off" maxlength="7" value="${N.cap ? num(N.cap) : ''}" aria-label="${T('จำนวนต่อกล่อง', 'Cards a box')}"><p class="cp-hint" role="status"></p><button class="cp-btn is-big">${T('บันทึก', 'Save')}</button><p class="cp-hint">${T('ใช้กับทั้ง 4 กล่อง เปลี่ยนได้ตลอด แฟน ๆ ไม่เห็นตัวเลขนี้', 'For all four boxes. It can be changed at any time, and readers never see it.')}</p></form>`, 'is-gift'), f = el.querySelector('form'), i = f.elements.n, say = f.querySelector('p'), go = f.querySelector('button');
  const val = () => Number(i.value.replace(/\D/g, '')), show = () => { const n = val(), most = Math.max(...N.sets.map((s) => s.n)); if (i.value) i.value = n ? num(n) : ''; go.disabled = !n || n > 999999; say.innerHTML = !n ? T('กล่องละ 1 ใบต่อบัญชี ใส่เท่ากับจำนวนบัญชีที่อยากให้ได้', 'One a box for each account: as many as the accounts to have one') : T(`พอสำหรับ ${num(n)} บัญชี · เมมเบอร์ละประมาณ ${num(Math.round(n / m))} ใบต่อลาย<br>ครบ 4 กล่อง ไม่เกิน ${num(n * 4)} ใบ`, `Enough for ${num(n)} accounts, about ${num(Math.round(n / m))} of each member a look<br>${num(n * 4)} at most in the four boxes`) + (n < most ? `<br>${T('น้อยกว่าที่แจกไปแล้ว กล่องจะขึ้นว่าหมด', 'Fewer than are out already: the box will say it is all given')}` : ''); };
  i.addEventListener('input', show); show(); if (matchMedia('(pointer: fine)').matches) i.focus();
  f.onsubmit = async (e) => { e.preventDefault(); const n = val(); if (!n || go.disabled) return; go.disabled = true;
    try { const r = await api('/ny/cap', { n }); me.ny = r.ny; me = await api('/me').catch(() => me); lotDone(); X.toast(T(`บันทึกแล้ว กล่องละ ${num(n)} ใบ`, `Saved: ${num(n)} a box`)); }
    catch (x) { go.disabled = false; X.toast(T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); } };
}
async function nyStop(b) {
  const off = b.dataset.v === '1'; if (off && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('กดอีกครั้งเพื่อหยุดแจก', 'Press again to stop them'); return; }
  b.disabled = true;
  try { const r = await api('/ny/off', { off }); me.ny = r.ny; me.packs.nyoff = r.ny.off ? 1 : 0; lotAt(b); lotDone(); X.toast(r.ny.off ? T('หยุดแจกแล้ว กดแจกต่อได้ทุกเมื่อ', 'Stopped. Carry on whenever you like') : T('แจกต่อแล้ว', 'Carrying on')); }
  catch (e) { b.disabled = false; X.toast(T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); }
}
/* a few sets rested (the owner, 29 Dec 2026, after two went out sooner than meant): packs draw nothing from them until the day picked, or until they are
   opened again. Nothing else about them changes: cards already found stay with whoever has them, and can be swapped and shown as before */
const resting = (L) => L.rest !== undefined && (!L.rest || L.rest > Date.now()), stockOf = (l) => l.reduce((a, L) => a + (L.left ? sum3(L.left) : 0), 0), lotNm = (L) => setName(data.series.find((x) => x.id === L.id)) || L.id;
const tillWord = (t) => t ? T(`เปิดเอง${new Date(t).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })}`, `opens by itself on ${new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })}`) : T('จนกว่าจะกดเปิด', 'until you open it');
function restLot() {
  const l = me.lot.filter((L) => L.each && resting(L)), can = me.lot.filter((L) => L.each && !resting(L)).length;
  return `<div class="cp-ctr cp-rest"><p class="cp-lk-s">${l.length ? T(`พักอยู่ ${l.length} ชุด`, `${l.length} resting`) : T('ซองจะไม่สุ่มเจอชุดที่พักไว้ ตอนนี้ไม่ได้พักชุดไหน', 'Packs draw nothing from a set that rests. None is resting now')}</p>
    ${l.map((L) => `<div class="cp-rest-1"><div><b data-noloc>${esc(lotNm(L))}</b><small>${tillWord(L.rest)}</small></div><button class="cp-btn is-quiet" data-cp="rest-open" data-id="${esc(L.id)}">${T('เปิดอีกครั้ง', 'Open again')}</button></div>`).join('')}
    ${can ? `<button class="cp-btn is-quiet cp-more-b" data-cp="rest">${T('เลือกชุดที่จะพัก', 'Pick sets to rest')}</button>` : ''}</div>`;
}
/* the hour the week's pack opens (the owner, 2 Jan 2027): every Saturday, or one Saturday alone */
const satWord = (t) => new Date(t).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
function wkLot() {
  const W = me.wko; if (!W) return ''; const every = `${String(Math.floor(W.m / 60)).padStart(2, '0')}:${String(W.m % 60).padStart(2, '0')}`;
  return `<div class="cp-rest-1 cp-wko"><div><b>${W.one ? T(`เสาร์ ${satWord(W.at)} เวลา ${hmOf(W.at)}\u00a0น.`, `Sat ${satWord(W.at)}, ${hmOf(W.at)} Thai time`) : T(`ทุกวันเสาร์ ${every}\u00a0น.`, `Every Saturday, ${every} Thai time`)}</b><small>${W.one ? T(`เฉพาะเสาร์นี้ เสาร์ต่อไปกลับเป็น ${every}\u00a0น.`, `That Saturday alone, then ${every} again`) : T(`ครั้งต่อไป ${satWord(W.at)}`, `Next: ${satWord(W.at)}`)}</small></div><button class="cp-btn is-quiet" data-cp="wk-at">${T('เปลี่ยนเวลา', 'Change')}</button></div>`;
}
function wkForm() {
  const W = me.wko, day = satWord(W.at), midnight = Date.parse(W.w + 'T00:00:00+07:00'), r = (v, on, t) => `<label><input type="radio" name="one" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`;
  const el = sheet(`<h2 class="cp-sh">${T('ซองสัปดาห์เปิดกี่โมง', 'When the weekly pack opens')}</h2><form class="cp-gf cp-more cp-wkf">
    <div><em>${T('ใช้กับ', 'For')}</em><div class="cp-gf-p" role="radiogroup" aria-label="${T('ใช้กับ', 'For')}">${r('', !W.one, T('ทุกวันเสาร์', 'Every Saturday'))}${r('1', W.one, T(`เฉพาะเสาร์ ${day}`, `Sat ${day} alone`))}</div></div>
    <div class="cp-when"><em>${T('เวลา (ไทย)', 'Thai time')}</em><input name="t" type="time" required value="${hm0(W.at) ? hmOf(W.at) : '20:00'}" aria-label="${T('เวลาที่เปิด เวลาไทย', 'The hour it opens, Thai time')}"></div>
    <p class="cp-hint"></p><button class="cp-btn is-big">${T('บันทึก', 'Save')}</button>${hm0(W.at) ? `<button type="button" class="cp-btn is-quiet cp-wk0">${T('กลับไปเปิดเที่ยงคืน', 'Back to midnight')}</button>` : ''}</form>`, 'is-lots is-more');
  const f = el.querySelector('form'), go = f.querySelector('.is-big'), read = () => { const m = /^(\d\d):(\d\d)/.exec(f.elements.t.value); return m ? m[1] * 60 + Number(m[2]) : -1; };
  const say = () => { const m = read(), one = f.elements.one.value === '1', at = midnight + m * 6e4, late = schOn().some((x) => x.at > at && x.at < midnight + DAYMS); go.disabled = m < 0;
    f.querySelector('.cp-hint').innerHTML = m < 0 ? T('เลือกเวลา', 'Pick a time') : `<b>${one ? T(`เฉพาะเสาร์ ${day} เวลา ${hmOf(at)}\u00a0น.`, `Sat ${day} alone, at ${hmOf(at)}`) : T(`ทุกวันเสาร์ ${hmOf(at)}\u00a0น. เริ่ม ${day}`, `Every Saturday at ${hmOf(at)}, from ${day}`)}</b><br>${at <= nowS() ? T('เวลานี้ผ่านไปแล้ว บันทึกแล้วซองจะเปิดทันที', 'That time has passed: the pack opens as soon as you save') : m ? T('ก่อนถึงเวลา หน้าการ์ดจะนับถอยหลังให้ทุกคนเห็น', 'Until then everyone sees a countdown on the cards page') : T('เปิดเที่ยงคืนเหมือนเดิม', 'At midnight, as before')}${late ? `<br>${T('วันนั้นมีการ์ดที่ตั้งเวลาปล่อยไว้หลังซองเปิด', 'Cards are set to be let out that day after the pack opens')}` : ''}`; };
  f.addEventListener('input', say); say(); f.onsubmit = (e) => { e.preventDefault(); if (read() >= 0) saveWk(read(), f.elements.one.value === '1', go); };
  const z = f.querySelector('.cp-wk0'); if (z) z.onclick = () => saveWk(0, f.elements.one.value === '1', z);
}
async function saveWk(m, one, b) {
  b.disabled = true;
  try { const r = await api('/wk/at', { m, one, w: me.wko.w }); me.wko = r.wko; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); lotDone(); X.toast(T(`บันทึกแล้ว เสาร์ ${satWord(r.wko.at)} เปิด ${hmOf(r.wko.at)} น.`, `Saved: Sat ${satWord(r.wko.at)} at ${hmOf(r.wko.at)}`)); }
  catch (e) { b.disabled = false; if (e.message !== 'moved') { X.toast(T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); return; } me = await api('/me').catch(() => me); lotDone(); X.toast(T('ซองของเสาร์นั้นเปิดไปแล้ว ตั้งของเสาร์ถัดไปได้', 'That Saturday’s pack has opened: set the next one')); }
}
function restForm() {
  const l = me.lot.filter((L) => L.each && !resting(L)).sort((a, b) => (sum3(a.of) - sum3(a.left)) / a.n - (sum3(b.of) - sum3(b.left)) / b.n), sat = satAfter(Date.now());   // the least found first: those just let out
  const pill = (v, on, t) => `<label><input type="radio" name="till" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`;
  const el = sheet(`<h2 class="cp-sh">${T('พักชุดการ์ด', 'Rest a set')}</h2><form class="cp-gf cp-more is-some">
    <div><em>${T('ชุดไหน', 'Which sets')}</em><div class="cp-more-l">${l.map((L) => `<label><input type="checkbox" name="set" value="${esc(L.id)}"><i></i><b data-noloc>${esc(lotNm(L))}</b><small>${T(`มีคนได้ไป ${num(sum3(L.of) - sum3(L.left))}`, `${num(sum3(L.of) - sum3(L.left))} found`)}</small></label>`).join('')}</div></div>
    <div><em>${T('พักถึงเมื่อไหร่', 'Until when')}</em><div class="cp-gf-p" role="radiogroup">${pill(sat, true, T(`ถึง${new Date(sat).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })}`, `Until ${dayWord(sat)}`))}${pill(0, false, T('จนกว่าจะกดเปิด', 'Until I open it'))}</div></div>
    <p class="cp-hint"></p><button class="cp-btn is-big">${T('พักเลย', 'Rest them')}</button></form>`, 'is-lots is-more'), f = el.querySelector('form'), go = f.querySelector('.is-big');
  const read = () => l.filter((L) => f.querySelector(`[name="set"][value="${L.id}"]`).checked);
  const say = () => { const p = read(), was = stockOf(l), now = was - stockOf(p), h = f.querySelector('.cp-hint'); go.disabled = !p.length; h.classList.toggle('is-over', !!p.length && !now);
    h.innerHTML = !p.length ? T('เลือกอย่างน้อย 1 ชุด', 'Pick at least one set') : `${T(`การ์ดที่ซองสุ่มเจอได้จาก ${num(was)} เหลือ ${num(now)} ใบ`, `Packs will draw from ${num(now)} cards, not ${num(was)}`)}<br>${now ? T('ใบที่มีคนได้ไปแล้วยังเป็นของเขา', 'Cards already found stay with whoever has them') : T('ไม่เหลือการ์ดให้สุ่ม หน้าเว็บจะขึ้นว่าการ์ดหมดคลัง', 'Nothing is left to draw: the page will say the cards are all gone')}`; };
  f.addEventListener('input', say); say(); f.onsubmit = (e) => { e.preventDefault(); const p = read(); if (p.length) saveRest(p.map((L) => L.id), Number(f.elements.till.value), go); };
}
async function saveRest(ids, till, b) {
  b.disabled = true;
  try { const r = await api('/lot/rest', { ids, till }); me.lot = r.lot; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); lotDone(); X.toast(till === null ? T('เปิดแล้ว ซองสุ่มเจอได้อีกครั้ง', 'Open again: packs can draw it') : T(`พักแล้ว ${ids.length} ชุด`, `${ids.length} resting`)); }
  catch (e) { b.disabled = false; X.toast(T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); }
}
function ctrForm(was) {
  const l = ctrSets().filter((L) => !L.x.each), at = was || { ids: [], n: '' }, nm = (L) => setName(data.series.find((x) => x.id === L.id)) || L.id;
  const el = sheet(`<h2 class="cp-sh">${T('ปล่อยการ์ด Center', 'Release Center cards')}</h2><form class="cp-gf cp-more is-some">
    <div><em>${T('เพลงไหน', 'Which songs')}</em><div class="cp-more-l">${l.map((L) => `<label><input type="checkbox" name="set" value="${esc(L.id)}"${at.ids.includes(L.id) ? ' checked' : ''}><i></i><b data-noloc>${esc(nm(L))}</b><small data-noloc>${esc(L.x.who.map((id) => X.nick(X.member(id))).join(', '))}</small></label>`).join('')}</div></div>
    <div><em>${T('แบบละกี่ใบ', 'How many of each')}</em><input class="cp-ctr-n" name="n" type="number" inputmode="numeric" min="1" max="99" step="1" value="${at.n}" aria-label="${T('แบบละกี่ใบ', 'How many of each')}"></div>
    <p class="cp-hint"></p><button class="cp-btn is-big">${T('ต่อไป', 'Next')}</button></form>`, 'is-lots is-more'), f = el.querySelector('form');
  const read = () => { const ids = [...f.querySelectorAll('[name="set"]:checked')].map((x) => x.value), n = Number(f.elements.n.value), k = l.filter((L) => ids.includes(L.id)).reduce((a, L) => a + L.x.who.length, 0); return { ids, n, k, ok: ids.length > 0 && Number.isInteger(n) && n > 0 && n < 100 }; };
  const say = () => { const p = read(); f.querySelector('.is-big').disabled = !p.ok; f.querySelector('.cp-hint').textContent = !p.ids.length ? T('เลือกอย่างน้อย 1 เพลง', 'Pick at least one song') : !p.ok ? T('ใส่จำนวน', 'Type the number') : T(`รวม ${p.k * p.n} ใบ จาก ${p.ids.length} เพลง`, `${p.k * p.n} cards from ${p.ids.length} songs`); };
  f.addEventListener('input', say); say(); f.onsubmit = (e) => { e.preventDefault(); const p = read(); if (p.ok) askCtr(p); };
}
function askCtr(p) {
  ctrAsk = p; const l = ctrSets().filter((L) => p.ids.includes(L.id));
  const el = sheet(`<h2 class="cp-sh">${T(`ปล่อยการ์ด Center ${p.k} แบบไหม?`, `Release ${p.k} Center cards?`)}</h2><div class="cp-ctr-p">${l.flatMap((L) => L.x.who.map((id) => `<div>${cardHtml(`${L.id}:${id}:x`)}</div>`)).join('')}</div>
    ${whenHtml()}
    <p class="cp-hint">${T(`แบบละ ${p.n} ใบ สุ่มเจอได้ในซองปกติ ยกเว้นซองจากสมุดตรา`, `${p.n} of each, found by chance in any pack but a badge pack.`)}<br><b>${T('ปล่อยแล้วแก้จำนวนหรือเอาคืนไม่ได้', 'Once released, the number cannot be changed or taken back.')}</b></p>
    <div class="cp-acts"><button class="cp-btn" data-cp="ctr-go">${T('ปล่อยเลย', 'Release')}</button><button class="cp-btn is-quiet" data-cp="ctr-edit">${T('กลับไปแก้', 'Change it')}</button></div>`, 'is-lots is-when'); whenSet(el);
}
async function saveCtr(b) {
  const p = ctrAsk, at = whenOf(b); if (at === false) return; b.disabled = true;
  try { const r = await api('/ctr', { ids: p.ids, n: p.n, ...(at ? { at, key: whenKey(b) } : {}) }); ctrAsk = null; me.sch = r.sch; me.lot = r.lot; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); lotDone(); X.toast(at ? whenSaid(at) : T(`ปล่อยแล้ว ${r.n} ใบ`, `${r.n} released`)); }
  catch (e) { b.disabled = false; X.toast(whenBad(e) || (e.message === 'fixed') ? whenBad(e) || T('มีเพลงที่ปล่อยไปแล้ว หรือตั้งเวลาไว้แล้ว', 'One of them is out already, or set for later') : T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); }
}
function lotPaint() {
  const card = root.querySelector('.cp-lot.is-all'), ov = document.querySelector('.cp-ov.is-lk'), list = ov && ov.querySelector('.cp-lk'), box = document.createElement('div');
  if (card) { box.innerHTML = lotCard(); lotPut(card, box.firstElementChild); }
  if (list) { const now = list.cloneNode(false); now.innerHTML = lotBody(ov._k); lotPut(list, now); lotFind(ov); }
}
function lotPut(old, now) {
  const words = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode); return l; };
  const a = words(old), b = words(now), bars = old.querySelectorAll('u'), to = now.querySelectorAll('u');
  if (a.length !== b.length || bars.length !== to.length) { old.replaceWith(now); return; }   // a lot was released: other rows
  b.forEach((n, i) => { const p = a[i].parentNode; if (p.tagName === 'STRONG' && /^[\d,]+$/.test(n.data)) roll(p, Number(n.data.replace(/,/g, ''))); else if (a[i].data !== n.data) a[i].data = n.data; });
  to.forEach((u, i) => { if (bars[i].style.transform !== u.style.transform) bars[i].style.transform = u.style.transform; });
}
function roll(el, n) {
  const from = Number(el.textContent.replace(/,/g, '')); if ((el._to === undefined ? from : el._to) === n) return;
  el._to = n; if (RM || !el.offsetWidth) { el.textContent = num(n); return; }
  const t0 = performance.now(), step = (t) => { if (el._to !== n || !el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = num(Math.round(from + (n - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function lotOne(L) {
  return `<div class="cp-lot-1">${L.each ? `${lotBars(L)}<div class="cp-run">${runLine(L)}</div><p>${T(`${L.n} คน คนละ ${num(sum3(L.each))} ใบ: Gold ${L.each.g} · Holo ${L.each.h} · Common ${L.each.c}`, `${L.n} member${L.n > 1 ? 's' : ''}, ${num(sum3(L.each))} of each: ${L.each.g} Gold · ${L.each.h} Holo · ${L.each.c} Common`)}</p>`
    : L.cap ? `<p>${T('ยังไม่ปล่อย ปล่อยได้จากปุ่ม “ปล่อยการ์ด”', 'Not released yet: “Release cards” lets it out')}</p>` : lotForm(L.id, T('ปล่อยชุดนี้', 'Release this set'))}</div>`;
}
/* asked about first, with what it comes to, because it cannot be taken back */
function askLots(form) {
  const v = Object.fromEntries(['g', 'h', 'c'].map((f) => [f, Number(form.elements[f].value)])), id = form.dataset.id, free = me.lot.filter((L) => !L.each && (id === '*' || L.id === id)), n = free.reduce((a, L) => a + L.n, 0);
  if (!sum3(v)) { X.toast(T('ใส่จำนวนก่อน', 'Type the numbers first')); return; }
  const set = id !== '*' && data.series.find((x) => x.id === id);
  lotAsk = { id, v }; lotAt(form);
  sheet(`<h2 class="cp-sh">${set ? T(`ปล่อย <span data-noloc>${esc(setName(set))}</span> เลยไหม?`, `Release <span data-noloc>${esc(setName(set))}</span>?`) : T(`ปล่อย ${free.length} ชุดเลยไหม?`, `Release ${free.length} sets?`)}</h2>
    <div class="cp-lot-g is-ask">${['g', 'h', 'c'].map((f) => `<div class="is-${f}"><em>${FIN[f][1]} ${FIN[f][0]}</em><strong>${num(v[f] * n)}</strong><small>${T(`คนละ ${num(v[f])} ใบ`, `${num(v[f])} of each`)}</small></div>`).join('')}</div>
    <p class="cp-hint">${T(`รวม ${num(sum3(v) * n)} ใบ แฟน ๆ จะเปิดซองได้ทันที`, `${num(sum3(v) * n)} cards in all. Packs can be opened straight away.`)}<br><b>${T('ปล่อยแล้วลดจำนวนไม่ได้', 'Once released, the numbers can never be cut.')}</b></p>
    <div class="cp-acts"><button class="cp-btn" data-cp="lots-go">${T('ปล่อยเลย', 'Release')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-lots');
}
/* the next lot: every set at once or some of them, as many as the lot before unless the owner takes a level down; asked about before it goes */
const openLots = () => [...new Set(me.lot.map((L) => L.lot))].sort((a, b) => a - b), lotName = (n) => T(`ล็อต ${n}`, `Lot ${n}`);
/* which songs a lot goes out for, by name (the owner, 29 Dec 2026: "lot 3, 2 sets" did not say which, and two had gone out by mistake). A few are named;
   nearly all of them, those left out; anything between, the first few */
function lotNames(l) {
  const out = me.lot.filter((L) => !l.includes(L)), nm = (x) => x.map((L) => `<b data-noloc>${esc(lotNm(L))}</b>`).join(', ');
  return l.length <= 6 ? nm(l) : !out.length ? T(`ทุกเพลง (${l.length})`, `Every song (${l.length})`) : out.length <= 6 ? T(`ทุกเพลง ยกเว้น ${nm(out)}`, `Every song but ${nm(out)}`) : T(`${nm(l.slice(0, 4))} และอีก ${l.length - 4} เพลง`, `${nm(l.slice(0, 4))} and ${l.length - 4} more`);
}
function moreForm(id, was) {
  const at = was ? { ...was } : { lot: id ? me.lot.find((L) => L.id === id).lot : openLots()[0], ids: id ? [id] : null, set: {} };
  const el = sheet(`<h2 class="cp-sh"></h2><form class="cp-gf cp-more"></form>`, 'is-lots is-more'), f = el.querySelector('form');
  const pool = () => me.lot.filter((L) => L.lot === at.lot), picked = () => pool().filter((L) => !at.ids || at.ids.includes(L.id));
  const top = (l, k) => Math.max(0, ...l.map((L) => L.room[k])), val = (l, k) => Math.min(at.set[k] === undefined ? Infinity : at.set[k], top(l, k));
  const count = () => { const l = picked(), v = {}, add = {}; for (const k of 'ghc') { v[k] = val(l, k); add[k] = l.reduce((a, L) => a + Math.min(v[k], L.room[k]) * L.n, 0); } return { l, v, add, all: sum3(add) }; };
  const pill = (name, v, on, t) => `<label><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`;
  const sum = () => { const p = count(), hint = f.querySelector('.cp-hint'); f.classList.toggle('is-some', !!at.ids); f.querySelector('.is-big').disabled = !p.all;
    for (const k of 'ghc') { const i = f.elements[k], d = i.closest('div'), m = top(p.l, k); if (document.activeElement !== i || Number(i.value) > m) i.value = p.v[k]; i.max = m; d.classList.toggle('is-0', !p.add[k]);
      const [less, more] = d.querySelectorAll('button'); less.disabled = !p.v[k]; more.disabled = p.v[k] >= m;
      d.querySelector('small').innerHTML = `${p.add[k] ? `<b>+${num(p.add[k])} ${T('ใบ', 'cards')}</b>` : p.l.length && !m ? T('ครบแล้ว', 'full') : T('ไม่ปล่อย', 'none')}${m ? `<br>${T(`สูงสุด ${m}`, `${m} at most`)}` : ''}`; }
    hint.innerHTML = !p.l.length ? T('เลือกอย่างน้อย 1 ชุด', 'Pick at least one set') : !p.all ? T('ใส่จำนวนอย่างน้อย 1 ระดับ', 'Set a number for at least one level') : `${T(`รวม ${num(p.all)} ใบ ใน ${p.l.length} ชุด`, `${num(p.all)} cards in ${p.l.length} sets`)}${p.add.g && at.lot > 1 ? `<br>${T('Gold ที่แฟน ๆ มีอยู่แล้วจะหายากน้อยลง', 'The Gold cards readers hold become less rare')}` : ''}`; };
  const fill = () => { const l = pool(), lots = openLots(); el.querySelector('.cp-sh').textContent = T(`ปล่อยล็อต ${at.lot}`, `Release lot ${at.lot}`);
    f.innerHTML = `${lots.length > 1 ? `<div><em>${T('ล็อตไหน', 'Which lot')}</em><div class="cp-gf-p" role="radiogroup">${lots.map((n) => pill('lot', n, n === at.lot, `${lotName(n)} · ${T(`${me.lot.filter((L) => L.lot === n).length} ชุด`, `${me.lot.filter((L) => L.lot === n).length} sets`)}`)).join('')}</div></div>` : ''}
    <div><em>${T('ชุดไหน', 'Which sets')}</em><div class="cp-gf-p" role="radiogroup">${pill('all', 1, !at.ids, T(`ทุกชุด (${l.length})`, `Every set (${l.length})`))}${pill('all', '', !!at.ids, T('เลือกชุดเอง', 'Pick the sets'))}</div><p class="cp-more-w">${lotNames(l)}</p>
      <div class="cp-more-l">${l.map((L) => `<label><input type="checkbox" name="set" value="${esc(L.id)}"${at.ids && at.ids.includes(L.id) ? ' checked' : ''}><i></i><b data-noloc>${esc(setName(data.series.find((x) => x.id === L.id)) || L.id)}</b><small>${L.runs.length >= at.lot ? T('ปล่อยแล้วบางส่วน', 'released in part') : L.left ? T(`เหลือ ${num(sum3(L.left))}`, `${num(sum3(L.left))} left`) : ''}</small></label>`).join('')}</div></div>
    <div><em>${T('เมมเบอร์คนละกี่ใบ', 'How many of each member')}</em><div class="cp-lot-g cp-more-n">${['g', 'h', 'c'].map((k) => `<div class="is-${k}"><em>${FIN[k][1]} ${FIN[k][0]}</em><span class="cp-qty"><button type="button" data-d="-1" aria-label="${T('ลด', 'Less')} ${FIN[k][0]}">−</button><input name="${k}" type="number" inputmode="numeric" min="0" step="1" aria-label="${FIN[k][0]}"><button type="button" data-d="1" aria-label="${T('เพิ่ม', 'More')} ${FIN[k][0]}">+</button></span><small></small></div>`).join('')}</div></div>
    <p class="cp-hint"></p><button class="cp-btn is-big">${T('ต่อไป', 'Next')}</button>`; sum(); };
  fill();
  f.addEventListener('input', (e) => { const i = e.target;
    if (i.name === 'lot') { at.lot = Number(i.value); at.ids = null; at.set = {}; fill(); return; }
    if (i.name === 'all') at.ids = i.value ? null : [...f.querySelectorAll('[name="set"]:checked')].map((x) => x.value);
    else if (i.name === 'set') at.ids = [...f.querySelectorAll('[name="set"]:checked')].map((x) => x.value);
    else at.set[i.name] = Math.max(0, Math.floor(Number(i.value) || 0));
    sum(); });
  f.addEventListener('focusout', sum);
  f.addEventListener('click', (e) => { const b = e.target.closest('.cp-qty button'); if (!b) return; const k = b.parentNode.querySelector('input').name, l = picked(); at.set[k] = Math.max(0, Math.min(top(l, k), val(l, k) + Number(b.dataset.d))); sum(); });
  f.onsubmit = (e) => { e.preventDefault(); const p = count(); if (p.all) askMore({ ...p, at: { ...at } }); };
}
function askMore(p) {
  moreAsk = p; const one = p.l.length === 1 && data.series.find((x) => x.id === p.l[0].id), n = p.at.lot;
  const el = sheet(`<h2 class="cp-sh">${one ? T(`ปล่อยล็อต ${n} ของ <span data-noloc>${esc(setName(one))}</span> ไหม?`, `Release lot ${n} of <span data-noloc>${esc(setName(one))}</span>?`) : T(`ปล่อยล็อต ${n} จำนวน ${p.l.length} ชุดไหม?`, `Release lot ${n} of ${p.l.length} sets?`)}</h2>${one ? '' : `<p class="cp-more-w">${lotNames(p.l)}</p>`}
    <div class="cp-lot-g is-ask">${['g', 'h', 'c'].map((f) => `<div class="is-${f}${p.add[f] ? '' : ' is-0'}"><em>${FIN[f][1]} ${FIN[f][0]}</em><strong>${p.add[f] ? '+' + num(p.add[f]) : '–'}</strong><small>${p.add[f] ? T(`คนละ ${num(p.v[f])} ใบ`, `${num(p.v[f])} of each`) : T('ไม่ปล่อย', 'none')}</small></div>`).join('')}</div>
    ${whenHtml()}
    <p class="cp-hint">${T(`รวม ${num(p.all)} ใบ รวมกับที่เหลืออยู่<br>ซองทุกแบบสุ่มเจอได้ตั้งแต่ตอนที่ปล่อย`, `${num(p.all)} cards join what is left. Every pack can draw them from then on.`)}<br><b>${T('ปล่อยแล้วเอาคืนไม่ได้', 'Once released, they cannot be taken back.')}</b></p>
    <div class="cp-acts"><button class="cp-btn" data-cp="more-go">${T('ปล่อยเลย', 'Release')}</button><button class="cp-btn is-quiet" data-cp="more-edit">${T('กลับไปแก้', 'Change it')}</button></div>`, 'is-lots is-when'); whenSet(el);
}
/* a balanced round (the owner, 28 Dec 2026): one lot's worth of each set at once, what is still to go out of the lot under way and the rest off
   the next, so the levels keep lot 1's proportions. Let out alone, the Gold and Holo of a lot whose Common is nearly gone would fill the packs.
   How much to let out is worked out from how fast the cards go (`/cards/plan`): enough to last as long as the owner says, the sets this round has
   not reached yet first, then those with the least left */
const evenPool = () => me.lot.filter((L) => L.each && L.cap && !resting(L)), evenSize = (l) => l.reduce((a, L) => a + (evenOnly ? 1 : sum3(L.cap)) * evenN() * L.n, 0);
let evenPlan = null;
const evenName = () => evenOnly ? T(`ปล่อย ${FIN[evenOnly][0]} ล้วน`, `Release ${FIN[evenOnly][0]} only`) : T('ปล่อยรอบสมดุล', 'Release a balanced round');
const DAYMS = 864e5, satAfter = (t) => { const d = new Date(t + 7 * 36e5), n = (6 - d.getUTCDay() + 7) % 7 || 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n) - 7 * 36e5; };   // the next Saturday, 00:00 Thai time
const evenNow = (P) => P.wait + (P.w - P.wn) * 5, dayWord = (t) => new Date(t).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
/* cards wanted in so many days: gift packs and the week's not opened yet, the daily ones, and five a reader for each Saturday on the way */
function evenNeed(P, days) { let n = evenNow(P) + P.day * days; for (let t = satAfter(Date.now()); t <= Date.now() + days * DAYMS; t += 7 * DAYMS) n += P.w * 5; return Math.round(n); }
/* the day so many cards would be gone, or null when they last two months and more */
function evenEnd(P, stock) {
  let t = Date.now(), n = stock - evenNow(P); const end = t + 60 * DAYMS; if (n <= 0) return t;
  for (;;) { const s = satAfter(t), use = P.day * (s - t) / DAYMS; if (P.day && n <= use) return t + n / P.day * DAYMS; if (s > end) return null; n -= use; t = s; if (n <= P.w * 5) return t; n -= P.w * 5; }
}
const MORE_MAX = 3, evenAmt = { c: 0, h: 0, all: 1 };   // how much at one press (the owner, 28 Dec 2026): so many Common (or Holo) a member, or so many whole rounds, since a round cannot be split and keep lot 1's proportions; three lots' worth at most
const evenCap = () => (evenPool()[0] || {}).cap || { g: 0, h: 0, c: 0 }, evenN = () => evenOnly ? evenAmt[evenOnly] || evenCap()[evenOnly] : evenAmt.all, evenTop = () => (evenOnly ? evenCap()[evenOnly] : 1) * MORE_MAX;
let evenOnly = '';   // 'c': Common alone (the owner, 28 Dec 2026, who did not want more Gold and Holo about); 'h': Holo alone (theirs too, 30 Dec 2026); kept while the page is open
const evenLv = () => evenOnly || 'ghc';
function evenRec(want) {
  const got = [], q = evenPool().sort((a, b) => (evenOnly ? a.each[evenOnly] - b.each[evenOnly] : sum3(a.each) - sum3(b.each)) || sum3(a.left) / a.n - sum3(b.left) / b.n);
  for (const L of q) if (evenSize(got) < want) got.push(L); return got;
}
/* Holo alone is not let out by how many days the cards should last (they would be Holo and nothing else): as many as make it come as often as in lot 1 */
function evenHolo(l) { const c = evenCap(), q = c.h / sum3(c), h = l.reduce((a, L) => a + L.left.h, 0), all = l.reduce((a, L) => a + sum3(L.left), 0); return Math.max(0, Math.ceil((q * all - h) / (1 - q) / 100) * 100); }
function evenSum(l) {
  const lots = {}, add = { g: 0, h: 0, c: 0 }, put = (n, f, k) => { if (k) { (lots[n] = lots[n] || { g: 0, h: 0, c: 0 })[f] += k; add[f] += k; } };
  for (const L of l) for (const f of evenLv()) for (let i = 0, m = evenOnly ? evenN() : L.cap[f] * evenN(); m > 0; i++) { const k = Math.min(m, Math.max(0, L.cap[f] - ((L.runs[i] || {})[f] || 0))); put(i + 1, f, k * L.n); m -= k; }   // as the bank does it: each level into the first lot with room, then on
  const left = { g: 0, h: 0, c: 0 }; for (const L of me.lot) if (L.left && !resting(L)) for (const f of 'ghc') left[f] += L.left[f];
  return { l, lots, add, all: sum3(add), left };
}
/* how near what packs draw from is to lot 1's proportions, now and after: 100% is the same, and the level furthest off decides (half as many Gold
   as there should be, or twice as many, is 50%). Center cards are apart from it */
function evenMix(o, cap) {
  const n = sum3(o), c = sum3(cap), pc = {}; let far = 'g', bal = 1; if (!n) return null;
  for (const f of 'ghc') { pc[f] = o[f] / n; const q = cap[f] / c, r = q && pc[f] ? Math.min(pc[f] / q, q / pc[f]) : q || pc[f] ? 0 : 1; if (r < bal) { bal = r; far = f; } }
  return { pc, bal, far, more: pc[far] > cap[far] / c };
}
const pct = (v) => `${v && v < .0995 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`;
function evenBal(p) {
  const cap = p.l[0].cap, a = evenMix(p.left, cap), z = evenMix(Object.fromEntries([...'ghc'].map((f) => [f, p.left[f] + p.add[f]])), cap), one = evenMix(cap, cap), ok = z.bal >= .9;
  const row = (t, m, c = '') => `<tr class="${c}"><th scope="row">${t}</th>${[...'ghc'].map((f) => `<td>${m ? pct(m.pc[f]) : '–'}</td>`).join('')}</tr>`;
  const P = evenPlan, end = P && [sum3(p.left), sum3(p.left) + p.all].map((n) => evenEnd(P, n)), word = (t) => t ? dayWord(t) : T('เกิน 2 เดือน', '2 months +');
  const table = `<div class="cp-runs is-pc"><table><caption>${T('โอกาสเจอต่อการ์ด 1 ใบ', 'The chance of each, a card')}</caption><tbody>${row(T('ตอนนี้', 'Now'), a)}${row(T('หลังปล่อย', 'After'), z, 'is-to')}${row(T('ล็อต 1', 'Lot 1'), one)}</tbody></table></div>`;
  const holo = evenOnly === 'h', rare = (m) => !m ? 0 : holo ? m.pc.h : m.pc.g + m.pc.h, ends = end ? `<span class="is-end">${T('การ์ดน่าจะหมดราว', 'The cards would run out about')}</span><b class="is-d">${word(end[0])}</b><i aria-hidden="true">→</i><b class="is-d">${word(end[1])}</b>` : '';
  if (evenOnly) return [`<div class="cp-even-o is-ok"><span>${holo ? T('โอกาสเจอ Holo ต่อการ์ด 1 ใบ', 'The chance of a Holo, a card') : T('โอกาสเจอ Gold หรือ Holo ต่อการ์ด 1 ใบ', 'The chance of a Gold or a Holo, a card')}</span><b>${a ? pct(rare(a)) : '–'}</b><i aria-hidden="true">→</i><b class="is-now">${pct(rare(z))}</b><small>${T('ตอนนี้', 'now')}</small><small>${T('หลังปล่อย', 'after')}</small>
    <p>${holo ? T('Gold และ Common ที่เหลือ เก็บไว้ปล่อยทีหลังได้', 'The Gold and Common not let out stay in their own lots for later') : T('Gold และ Holo ที่เหลือ เก็บไว้ปล่อยทีหลังได้', 'The Gold and Holo not let out stay in their own lots for later')}</p>${ends}</div>`, table];
  return [`<div class="cp-even-o${ok ? ' is-ok' : ''}"><span>${T('ความสมดุลของการ์ดในคลัง', 'How balanced the cards left are')}</span><b>${a ? pct(a.bal) : '–'}</b><i aria-hidden="true">→</i><b class="is-now">${pct(z.bal)}</b><small>${T('ตอนนี้', 'now')}</small><small>${T('หลังปล่อย', 'after')}</small>
    <p>${ok ? T('ใกล้เคียงล็อต 1', 'Close to lot 1') : z.more ? T(`${FIN[z.far][0]} ยังออกง่ายกว่าล็อต 1`, `${FIN[z.far][0]} still comes easier than in lot 1`) : T(`${FIN[z.far][0]} ยังออกยากกว่าล็อต 1`, `${FIN[z.far][0]} is still harder to find than in lot 1`)}</p>${ends}</div>`, table];
}
function evenForm(was) {
  const at = was || { mode: 'rec', ids: [], days: 7 }, l = evenPool(), left = l.reduce((a, L) => a + sum3(L.left), 0), one = () => evenSize(l) / evenN();
  const el = sheet(`<h2 class="cp-sh">${evenName()}</h2><form class="cp-gf cp-more"></form>`, 'is-lots is-more'), f = el.querySelector('form');
  const pill = (name, v, on, t) => `<label><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`, want = () => evenOnly === 'h' ? evenHolo(l) : evenPlan ? Math.max(0, Math.ceil((evenNeed(evenPlan, at.days) - left - due()) / 100) * 100) : 0, due = () => waitN(schOn().filter((x) => x.at <= Date.now() + at.days * DAYMS));   // what is set to go out by then is not asked for again
  const setAmt = (n) => { evenAmt[evenOnly || 'all'] = Math.max(1, Math.min(evenTop(), Math.floor(n) || 1)); };
  const advise = () => Math.max(1, Math.min(evenTop(), Math.ceil(want() / one())));
  const picked = () => at.mode === 'all' ? l : at.mode === 'rec' ? evenRec(want()) : l.filter((L) => at.ids.includes(L.id));
  f.innerHTML = `<div><em>${T('ปล่อยระดับไหน', 'Which levels')}</em><div class="cp-gf-p" role="radiogroup">${pill('only', '', !evenOnly, T('สมดุลทุกระดับ', 'All, balanced'))}${pill('only', 'h', evenOnly === 'h', T('Holo ล้วน', 'Holo only'))}${pill('only', 'c', evenOnly === 'c', T('Common ล้วน', 'Common only'))}</div></div>
    <div class="cp-even-p"></div>
    <div><em>${T('ชุดไหน', 'Which sets')}</em><div class="cp-gf-p" role="radiogroup">${pill('mode', 'rec', at.mode === 'rec', T('แนะนำ', 'Advised'))}${pill('mode', 'all', at.mode === 'all', T(`ทุกชุด (${l.length})`, `All (${l.length})`))}${pill('mode', 'pick', at.mode === 'pick', T('เลือกเอง', 'Pick'))}</div>
      <div class="cp-more-l">${l.map((L) => `<label><input type="checkbox" name="set" value="${esc(L.id)}"${at.ids.includes(L.id) ? ' checked' : ''}><i></i><b data-noloc>${esc(setName(data.series.find((x) => x.id === L.id)) || L.id)}</b><small>${T(`เหลือ ${num(sum3(L.left))}`, `${num(sum3(L.left))} left`)}</small></label>`).join('')}</div><p class="cp-hint cp-even-s" hidden></p></div>
    <div class="cp-even-n1"><em></em><span class="cp-qty"><button type="button" data-d="-1" aria-label="${T('ลด', 'Less')}">−</button><input name="amt" type="number" inputmode="numeric" min="1" step="1"><button type="button" data-d="1" aria-label="${T('เพิ่ม', 'More')}">+</button></span><small></small></div>
    <div class="cp-even"></div><button class="cp-btn is-big">${T('ต่อไป', 'Next')}</button>`;
  /* what the cards are used at, and so how many are wanted */
  const plan = (bad) => { const P = evenPlan, w = want(), t = (v, n, small) => `<div><small>${n}</small><b>${v}</b><small>${small}</small></div>`;
    f.querySelector('.cp-even-p').innerHTML = !P ? `<p class="cp-hint">${bad ? T('คำนวณไม่ได้ตอนนี้ ลองเปิดใหม่อีกครั้ง หรือเลือกชุดเอง', 'Could not work it out just now. Open this again, or pick the sets') : T('กำลังคำนวณจากการ์ดที่ใช้ไป…', 'Working it out from the cards used…')}</p>` : `<em>${T('การ์ดถูกใช้ไปเท่าไหร่', 'How fast the cards go')}</em>
      <div class="cp-even-u">${t(num(left), T('เหลือตอนนี้', 'Left now'), T('ใบ', 'cards'))}${t(num(P.day), T('ใช้วันละราว', 'A day, about'), T('ไม่รวมซองเสาร์', 'Saturdays apart'))}${t(num(P.w * 5), T('ทุกวันเสาร์ราว', 'Each Saturday'), T(`${num(P.w)} คน × 5 ใบ`, `${num(P.w)} readers × 5`))}</div>
      ${evenOnly === 'h' ? '' : `<em>${T('อยากให้พอใช้กี่วัน', 'To last how many days')}</em><div class="cp-gf-p" role="radiogroup">${[3, 7, 14].map((d) => pill('days', d, d === at.days, T(`${d} วัน`, `${d} days`))).join('')}</div>`}
      ${due() && evenOnly !== 'h' ? `<p class="cp-hint cp-even-d">${T(`นับที่ตั้งเวลาไว้แล้ว ${num(due())} ใบให้ด้วย`, `${num(due())} set for later are counted in`)}</p>` : ''}<p class="cp-even-r">${w ? `${T('ควรปล่อยราว', 'Let out about')} <b>${num(w)}</b> ${T('ใบ', 'cards')}<small>${evenOnly === 'h' ? T('ให้ Holo ออกบ่อยเท่าล็อต 1', 'so a Holo comes as often as in lot 1') + '<br>' : ''}${evenOnly ? T(`ทุกชุด คนละ ${advise()} ใบ`, `every set, ${advise()} a member`) : T(`ทุกชุด ${advise()} รอบ`, `every set, ${advise()} round${advise() > 1 ? 's' : ''}`)}${advise() * one() < w ? ` ${T(`(มากสุดต่อครั้ง ได้ ${num(advise() * one())} ใบ)`, `(the most at once: ${num(advise() * one())})`)}` : ''}</small><button type="button" class="cp-btn is-quiet" data-use>${T('ใช้จำนวนนี้', 'Use this')}</button>` : evenOnly === 'h' ? T('Holo ออกบ่อยเท่าล็อต 1 แล้ว ยังไม่ต้องปล่อย', 'A Holo comes as often as in lot 1: nothing to let out yet') : T('การ์ดที่เหลือพอแล้ว ยังไม่ต้องปล่อย', 'What is left is enough: nothing to let out yet')}</p>`; };
  const from = (p) => (p.l.reduce((a, L) => a + sum3(L.left), 0) + p.all) / (sum3(p.left) + p.all);   // a few sets let out fill most of what is left
  const sum = () => { const p = evenSum(picked()), row = (t, v, c) => `<tr class="${c}"><th scope="row">${t}</th>${[...'ghc'].map((k) => `<td${v[k] ? '' : ' class="is-0"'}>${v[k] ? num(v[k]) : '–'}</td>`).join('')}</tr>`;
    const n = evenPlan ? evenRec(want()).length : -1, same = f.querySelector('.cp-even-s');   // when what is wanted is a whole round or more the two buttons are one and the same, and it says so
    f.querySelector('[name="mode"][value="rec"]').nextElementSibling.textContent = T('แนะนำ', 'Advised') + (n < 0 ? '' : ` (${n})`);
    same.hidden = n < l.length || at.mode === 'pick'; same.innerHTML = same.hidden ? '' : T('ตอนนี้แนะนำทุกชุด สองปุ่มนี้จึงได้ผลเท่ากัน', 'Every set is suggested now, so the two buttons give the same');
    { const q = f.querySelector('.cp-even-n1'), i = q.querySelector('input'), n = evenN(), top = evenTop(), c = evenCap(), k = q.querySelectorAll('button'); if (document.activeElement !== i || Number(i.value) > top) i.value = n; i.max = top; k[0].disabled = n <= 1; k[1].disabled = n >= top;
      const t = evenOnly ? T('เมมเบอร์คนละกี่ใบ', 'How many of each member') : T('กี่รอบ', 'How many rounds'); q.querySelector('em').textContent = t; i.setAttribute('aria-label', t);
      q.querySelector('small').innerHTML = evenOnly ? T(`${c[evenOnly]} ใบ = ${FIN[evenOnly][0]} เต็ม 1 ล็อต · สูงสุด ${top}`, `${c[evenOnly]} = a whole lot of ${FIN[evenOnly][0]} · ${top} at most`) : T(`1 รอบ = คนละ Gold ${c.g} · Holo ${c.h} · Common ${c.c} · สูงสุด ${top}`, `A round is Gold ${c.g}, Holo ${c.h}, Common ${c.c} a member · ${top} at most`); }
    f.classList.toggle('is-some', at.mode === 'pick'); f.querySelector('.is-big').disabled = !p.all;
    f.querySelector('.cp-even').innerHTML = !p.all ? `${at.mode === 'pick' ? `<p class="cp-hint">${T('เลือกอย่างน้อย 1 ชุด', 'Pick at least one set')}</p>` : ''}` : `${evenBal(p)[0]}<div class="cp-runs"><table><thead><tr><td></td>${[...'ghc'].map((k) => `<th scope="col" class="is-${k}">${FIN[k][1]} ${FIN[k][0]}</th>`).join('')}</tr></thead><tbody>${Object.keys(p.lots).map((n) => row(lotName(n), p.lots[n], '')).join('')}${row(T('รวม', 'Total'), p.add, 'is-to')}</tbody></table></div>${evenBal(p)[1]}<p class="cp-hint">${T(`รวม ${num(p.all)} ใบ ใน ${p.l.length} ชุด`, `${num(p.all)} cards in ${p.l.length} ${p.l.length === 1 ? 'set' : 'sets'}`)}${p.l.length < l.length ? `<br>${T(`การ์ดที่แกะได้ราว ${pct(from(p))} จะมาจากชุดเหล่านี้`, `About ${pct(from(p))} of cards drawn will be from these sets`)}` : ''}</p>`; };
  plan(); sum();
  api('/plan').then((r) => { evenPlan = r; if (el.isConnected) { plan(); sum(); } }, () => { if (!el.isConnected) return; plan(true); if (!evenPlan && at.mode === 'rec') f.querySelector('[value="all"]').click(); });
  f.addEventListener('input', (e) => { if (e.target.name === 'only') { evenOnly = e.target.value; el.querySelector('.cp-sh').textContent = evenName(); plan(); } else if (e.target.name === 'amt') { setAmt(Number(e.target.value)); } else if (e.target.name === 'days') { at.days = Number(e.target.value); plan(); f.querySelector('[name="days"]:checked').focus(); } else if (e.target.name === 'mode') { if (e.target.value === 'pick') { at.ids = picked().map((L) => L.id); f.querySelectorAll('[name="set"]').forEach((x) => { x.checked = at.ids.includes(x.value); }); } at.mode = e.target.value; } else at.ids = [...f.querySelectorAll('[name="set"]:checked')].map((x) => x.value); sum(); });
  f.addEventListener('focusout', sum);
  f.addEventListener('click', (e) => { const b = e.target.closest('.cp-even-n1 button'); if (b) { setAmt(evenN() + Number(b.dataset.d)); f.elements.amt.value = evenN(); sum(); } else if (e.target.closest('[data-use]')) { setAmt(advise()); f.elements.amt.value = evenN(); f.querySelector('[name="mode"][value="all"]').checked = true; at.mode = 'all'; sum(); f.querySelector('.cp-even-n1').scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); } });
  f.onsubmit = (e) => { e.preventDefault(); const p = evenSum(picked()); if (p.all) askEven({ ...p, even: true, only: evenOnly, amt: evenN(), at: { ...at, ids: [...at.ids] } }); };
}
function askEven(p) {
  moreAsk = p;
  const el = sheet(`<h2 class="cp-sh">${T(`${evenName()} ${p.l.length} ชุดไหม?`, `${evenName()}: ${p.l.length} sets?`)}</h2>
    <div class="cp-lot-g is-ask">${['g', 'h', 'c'].map((f) => `<div class="is-${f}${p.add[f] ? '' : ' is-0'}"><em>${FIN[f][1]} ${FIN[f][0]}</em><strong>${p.add[f] ? '+' + num(p.add[f]) : '–'}</strong></div>`).join('')}</div>
    ${whenHtml()}
    <p class="cp-hint">${T(`รวม ${num(p.all)} ใบ ปล่อยพร้อมกันในครั้งเดียว<br>ซองทุกแบบสุ่มเจอได้ตั้งแต่ตอนที่ปล่อย`, `${num(p.all)} cards, all in one go. Every pack can draw them from then on.`)}<br><b>${T('ปล่อยแล้วเอาคืนไม่ได้', 'Once released, they cannot be taken back.')}</b></p>
    <div class="cp-acts"><button class="cp-btn" data-cp="more-go">${T('ปล่อยเลย', 'Release')}</button><button class="cp-btn is-quiet" data-cp="more-edit">${T('กลับไปแก้', 'Change it')}</button></div>`, 'is-lots is-when'); whenSet(el);
}
async function saveMore(b) {
  const p = moreAsk, at = whenOf(b); if (at === false) return; const made = p.l.reduce((a, L) => a + (L.of ? sum3(L.of) : 0), 0); b.disabled = true;
  try { const r = await api('/lot/more', { ...(p.even ? { even: true, amt: p.amt, ...(p.only ? { only: p.only } : {}) } : { lot: p.at.lot, ...p.v }), ids: p.l.map((L) => L.id), made, ...(at ? { at, key: whenKey(b) } : {}) }); moreAsk = null; me.lot = r.lot; me.sch = r.sch; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); lotDone(); X.toast(at ? whenSaid(at) : p.even ? T(`ปล่อย${p.only ? ` ${FIN[p.only][0]} ` : 'รอบสมดุล'}แล้ว ${num(r.n)} ใบ`, `${num(r.n)} cards released`) : T(`ปล่อยล็อต ${p.at.lot} แล้ว ${num(r.n)} ใบ`, `Lot ${p.at.lot}: ${num(r.n)} cards released`)); }
  catch (e) { b.disabled = false;
    if (e.message !== 'changed') { X.toast(whenBad(e) || T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); return; }
    moreAsk = null; try { me = await api('/me'); } catch (x) { /* the old figures stay until the next look */ } closeSheet(); draw(); X.toast(T('ล็อตนี้เพิ่งเปลี่ยนไป ดูจำนวนล่าสุดก่อน', 'This lot has just changed: look at the new figures first')); }
}
/* every lot so far: how many cards of it are out and how many are still to go out, level by level (the owner, 28 Dec 2026). A lot all out is
   one line; a set not begun yet counts as still to go out */
const spAt = (L, f, n) => { let s = (L.sp || {})[f] || 0, k = 0; for (let i = L.lot - 1; s > 0 && i < n && i < (L.runs || []).length; i++) { k = Math.min(s, Math.max(0, L.cap[f] - L.runs[i][f]) * L.n); s -= k; if (i === n - 1) return k; } return 0; };   // cards given for an activity, counted in the first lots with room for them
const lotCap = () => (me.lot.find((L) => L.cap) || {}).cap;
function lotRun(n) {
  const cap = lotCap(); if (!cap) return null;
  const l = me.lot.filter((L) => (L.runs || []).length >= n), out = {}, to = {};
  for (const f of 'ghc') { out[f] = l.reduce((a, L) => a + Math.min(L.runs[n - 1][f], cap[f]) * L.n, 0); to[f] = me.lot.reduce((a, L) => a + cap[f] * L.n, 0) - out[f]; if (f !== 'c') { const sp = me.lot.reduce((a, L) => a + spAt(L, f, n), 0); out[f] += sp; to[f] -= sp; } }   // `sp`: given for an activity
  return { l, out, to, o: sum3(out), r: sum3(to) };
}
function lotRuns() {
  const most = Math.max(1, ...me.lot.map((L) => (L.runs || []).length)); if (!lotCap()) return '';
  const row = (n) => { const { l, out, to, o, r } = lotRun(n), late = me.lot.filter((L) => !l.includes(L)), full = !r || r === late.reduce((a, L) => a + sum3(L.cap) * L.n, 0);   // `full`: all out but for sets that have not come to this lot; they are named, and there is no table to read
    const line = (t, v, c, none) => `<tr class="${c}"><th scope="row">${t}</th>${[...'ghc'].map((f) => `<td${v[f] ? '' : ' class="is-0"'}>${v[f] ? num(v[f]) : none}</td>`).join('')}</tr>`;
    return `<div><p><b>${lotName(n)}</b><span>${full ? T(`ปล่อยครบแล้ว ${num(o)} ใบ`, `all ${num(o)} cards out`) : T(`ปล่อยแล้ว ${num(o)} จาก ${num(o + r)} ใบ`, `${num(o)} of ${num(o + r)} cards out`)}</span></p>${full ? '' : `<table><thead><tr><td></td>${[...'ghc'].map((f) => `<th scope="col" class="is-${f}">${FIN[f][1]} ${FIN[f][0]}</th>`).join('')}</tr></thead>
      <tbody>${line(T('ปล่อยแล้ว', 'Released'), out, '', '0')}${line(T('ยังไม่ปล่อย', 'Not released'), to, 'is-to', T('ครบแล้ว', 'full'))}</tbody></table>`}${late.length ? `<small>${late.length <= 6 ? T(`ยังไม่ถึงล็อตนี้: ${lotNames(late)}`, `Not at this lot yet: ${lotNames(late)}`) : T(`เริ่มปล่อยแล้ว ${l.length} จาก ${me.lot.length} ชุด`, `begun in ${l.length} of ${me.lot.length} sets`)}</small>` : ''}</div>`; };
  return `<div class="cp-runs">${Array.from({ length: most }, (_, i) => row(most - i)).join('')}</div>`;
}
const runLine = (L) => L.runs.map((r, i) => `<span>${lotName(i + 1)}${[...'ghc'].some((f) => r[f] < L.cap[f]) ? `: Gold ${r.g}/${L.cap.g} · Holo ${r.h}/${L.cap.h} · Common ${r.c}/${L.cap.c}` : ` ${T('ครบ', 'full')}`}</span>`).join('');
async function saveLot(b) {
  const { id, v } = lotAsk; b.disabled = true;
  try { const r = await api('/lot', { id, ...v }); lotAsk = null; me.lot = r.lot; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); lotDone(); X.toast(T(`ปล่อยแล้ว ${r.sets} ชุด`, `${r.sets} released`)); }
  catch (e) { b.disabled = false; X.toast(e.message === 'fixed' ? T('ปล่อยไปแล้ว แก้จำนวนไม่ได้', 'Already released: it is fixed') : T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); }
}
document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('.cp-lot-f'); if (!f) return; e.preventDefault(); askLots(f); });
document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.fold; if (k) folds[k] = e.target.open; }, true);
/* what there is to collect (the owner, 27 Dec 2026): one member's card in all three finishes, the highest first, then her card in three of the
   sets, since a set is the profile photos of one song. The reader's oshi when there is one with cards, else a different member of either group
   each day: nobody stands for a level. They are samples, not cards held, so they open nothing, and how many are made is never said. */
function levels() {
  const sets = mySets(), all = [...new Set(sets.flatMap((s) => s.members))].sort(); if (!all.length) return '';
  const id = X.oshi().find((x) => all.includes(x)) || all[Math.floor(Date.parse(thDay()) / 864e5) * 17 % all.length], hers = sets.filter((s) => s.members.includes(id));
  let songs = hers.filter((s) => s.id !== 'debut'); if (songs.length > 3) songs = songs.slice(1);   // songs only, and not the card just shown above
  const n = songs.length, xs = sets.filter((s) => ctrOut(s) && (s.x || []).length), xk = xs.length ? xs.find((s) => s.x.includes(id)) || xs[0] : null, four = !!xk;   // hers when she has been a centre, else the newest song's that is out
  const L = { x: [T('Special', 'Special'), T('ของเซ็นเตอร์เท่านั้น', 'Centres only'), T('พื้นมุก แผ่น\u2060ลงยา กรอบทอง', 'Pearl, enamel and gold')], g: [four ? T('หายาก', 'Rare') : T('สูงสุด', 'Highest'), four ? T('หายากมาก', 'Very rare') : T('หายากที่สุด', 'Rarest'), T('กรอบทอง ชื่อสีทอง', 'Gold frame, gold name')], h: [T('ระดับกลาง', 'Middle'), T('หายาก', 'Rare'), T('กรอบสีรุ้ง เหลือบแสง', 'Rainbow frame, a shimmer')], c: [T('ต่ำสุด', 'Lowest'), T('เจอบ่อยที่สุด', 'Easiest to find'), T('กรอบสีเงิน', 'Silver frame')] };
  const lines = (l) => l.map((x) => `<span>${x}</span>`).join('');
  return `<div class="cp-tier"><div class="cp-tier-2"><div><h2>${four ? T('การ์ดมี 4 ระดับ', 'Four levels of card') : T('การ์ดมี 3 ระดับ', 'Three levels of card')}</h2><p>${T('ดูระดับได้ที่มุมขวาบนของการ์ด', 'The level is at the top right of a card')}</p>
    <div class="cp-tier-g${four ? ' is-4' : ''}">${[...(four ? HI : 'ghc')].map((f) => `<div class="is-${f}"><em>${L[f][0]}</em>${cardHtml(f === 'x' ? `${xk.id}:${xk.x.includes(id) ? id : xk.x[0]}:x` : `${hers[0].id}:${id}:${f}`)}<b>${FIN[f][1]} ${FIN[f][0]}</b><strong>${L[f][1]}</strong><small>${L[f][2]}</small></div>`).join('')}</div></div>
    ${n > 2 ? `<div class="is-sets"><h2>${T(`มีให้สะสม ${sets.length} ชุด`, `${sets.length} sets to collect`)}</h2><p>${lines([T('เพลงละชุด ใช้รูปโปรไฟล์ของเพลงนั้น', 'One set a song, with its profile photos'), T('มีเกือบทุกเพลงที่มีรูปโปรไฟล์', 'Nearly every song that has them is here')])}</p>
    <div class="cp-tier-g">${[songs[0], songs[n >> 1], songs[n - 1]].map((s) => `<div>${cardHtml(`${s.id}:${id}:c`)}<strong data-noloc>${esc(setName(s))}</strong></div>`).join('')}</div></div>` : ''}</div>
    <p class="cp-tier-n">${lines([T('การ์ดในภาพเป็นตัวอย่าง', 'These cards are samples.'), four ? T('เมมเบอร์ทุกคนมี Gold, Holo และ Common เท่ากันทุกคน', 'Every member comes in Gold, Holo and Common, and none is rarer than another.') : T('เมมเบอร์ทุกคนมีครบ 3 ระดับ ผลิตเท่ากันทุกคน', 'Every member comes in all three, and none is rarer than another.'), ...(four ? [T('Center มีเฉพาะเพลงที่น้องเป็นเซ็นเตอร์ นับแยกจากชุดปกติ', 'Center is only for the songs she led, and is counted apart.')] : []), T('ทุกซองสุ่มจากการ์ดที่เหลือในล็อต', 'Every pack draws from what is left of the lot.')])}</p></div>`;
}
/* the New Year cards, once they are out (the owner, 31 Dec 2026): the four looks side by side, and how they differ from the rest. Never how many */
function nyTier() {
  const l = nySets(); if (!l.length) return '';
  const os = X.oshi(), at = Math.floor(Date.parse(thDay()) / 864e5), who = (s, i) => { const l = os.filter((id) => s.members.includes(id)); return l.length ? l[i % l.length] : s.members[(at * 7 + i * 19) % s.members.length]; };
  return `<div class="cp-tier is-ny"><h2>${T(l.length > 1 ? `การ์ดปีใหม่ ${l.length} ลาย` : 'การ์ดปีใหม่', l.length > 1 ? `New Year cards, ${l.length} looks` : 'New Year cards')}</h2><p>${T('ได้จากกล่องปีใหม่วันที่ 1 ม.ค. 2027 เท่านั้น สุ่มเมมเบอร์จากทั้งสองวง', 'Only from the New Year boxes of 1 January 2027, a member of either group by chance')}</p>
    <div class="cp-tier-g is-4">${l.map((s, i) => `<div>${cardHtml(`${s.id}:${who(s, i)}:n`)}<strong>${esc(setName(s).split(' · ').pop())}</strong></div>`).join('')}</div>
    <p class="cp-tier-n"><span>${T('แลกได้กับการ์ดปีใหม่ด้วยกัน หรือให้เพื่อนฟรี', 'Swapped for another New Year card, or given to a friend')}</span><span>${T('นับแยกจากชุดเพลง ไม่มีผลกับตราและจำนวนที่สะสม', 'Counted apart from the songs: badges and your total stay as they are')}</span></p></div>`;
}
/* every card let out is in an album: said once, big, over the packs (the owner, 28 Dec 2026, who asked for the face) */
const soldOut = () => me.packs.out !== 'gone' ? '' : `<section class="cp-out"><div class="cp-out-a" aria-hidden="true"><span>😏</span><img src="/bg/card-pack-2.webp" width="260" height="371" alt="" decoding="async"></div>
    <div class="cp-out-t"><h2>${T('การ์ดหมดคลังแล้ว', 'The cards are all gone')}</h2><p><b>${T('รอปล่อย', 'More are on the way')}</b>${T('ระหว่างนี้แลกการ์ดกับเพื่อนได้', 'Until then you can still trade with friends')}</p><button class="cp-btn" data-cp="tab" data-v="trade">${T('ไปแลกการ์ด', 'Go to trades')}</button></div></section>`;
/* never for sale (the owner, 30 Dec 2026): under the packs, by the ways to find a swap, and for a reader not signed in */
const fairPlay = () => `<aside class="cp-fair" role="note"><i aria-hidden="true">฿</i><div><b>${T('ห้ามซื้อขายทุกรูปแบบ', 'Never for sale')}</b><p>${T('การ์ดนี้แฟนทำขึ้นให้เล่นฟรีเพื่อความสนุก ใช้\u2060สะสม แลก หรือ\u2060ให้\u2060กันเท่านั้น', 'These cards are made by a fan, free and just for fun: to collect, swap or give away, never to buy or sell.')}</p><p>${T('สนับสนุนเมมเบอร์ผ่านช่องทาง Official เสมอ', 'Support the members through official channels, always.')}</p></div></aside>`;
/* ---------- the New Year boxes (the owner, 31 Dec 2026) ----------
   A gift box for each of the four looks, open to every reader once, free, only in its own hours of 1 January (`from` and `to` in data/cards.json, `nyGive` in
   worker/cards.js, which goes by its own clock). `/me` tells all four at once, so a page left open turns a box over by itself at its hour and asks nothing. */
const NYC = { 1: ['#6a55d6', '#2c2169'], 2: ['#ff9f7a', '#d9604e'], 3: ['#4fb4e6', '#e4457e'], 4: ['#b8436f', '#651a40'] };
const nyBoxes = () => { const mine = me && me.packs.nyb, l = X.uid ? mine || [] : ((data && data.ny) || []).map((s) => ({ id: s.id, at: Date.parse(s.from), till: Date.parse(s.to) })); return l.length && data && nowS() < Math.max(...l.map((b) => b.till)) ? l : []; };
const nySt = (b) => (b.k ? 'got' : nowS() < b.at ? 'soon' : nowS() > b.till ? 'over' : b.gone ? 'gone' : 'on');
const nyReady = (p) => (p.nyoff ? 0 : (p.nyb || []).filter((b) => !b.k && !b.gone && b.at <= nowS() && nowS() < b.till).length);
const nyHm = (t) => new Date(t + 7 * 36e5).toISOString().slice(11, 16), nyHrs = (b) => T(`${nyHm(b.at)}–${nyHm(b.till)} น.`, `${nyHm(b.at)}–${nyHm(b.till)}`);
const nyLeft = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? T(`${h} ชม. ${m} นาที`, `${h} h ${m} min`) : `${m}:${String(s % 60).padStart(2, '0')}`; };
const nyImg = (b) => `/bg/ny/box-${data.ny.find((s) => s.id === b.id).look}-1.webp`;
function nySay(b, l) {
  const st = nySt(b), first = l.find((x) => nowS() < x.at);
  return st === 'on' ? me && me.packs.nyoff ? T('พักแจกชั่วคราว รอสักครู่', 'Stopped for a while') : T(`ปิดในอีก ${nyLeft(b.till - nowS())}`, `Shuts in ${nyLeft(b.till - nowS())}`) : st === 'soon' ? b === first ? T(`เปิดในอีก ${nyLeft(b.at - nowS())}`, `Opens in ${nyLeft(b.at - nowS())}`) : T('ยังไม่ถึงเวลา', 'Not yet') : st === 'got' ? T('ได้การ์ดแล้ว ✓', 'You have it ✓') : st === 'gone' ? T('การ์ดหมดแล้ว แลกกับเพื่อนได้', 'All given out: swap with a friend for it') : X.uid ? T('หมดเวลาแล้ว แลกกับเพื่อนได้', 'Over: swap with a friend for it') : T('หมดเวลาแล้ว', 'Over');
}
const nyIn = () => { const l = nyBoxes(); return `<h2>${T('กล่องของขวัญปีใหม่ 2027', 'New Year gift boxes, 2027')}</h2><p>${T('เปิดฟรี กล่องละ 1 ใบ วันที่ 1 มกราคมวันเดียว<br>แต่ละกล่องเปิดได้เฉพาะในช่วงเวลาของกล่องนั้น การ์ดมีจำนวนจำกัด มาก่อนได้ก่อน', 'Free, a card in each, on 1 January only.<br>Each box can be opened only in its own hours, Thai time, while its cards last.')}</p>
    <ol>${l.map((b) => { const st = nySt(b), off = me && me.packs.nyoff; return `<li class="is-${st}"><span class="cp-nyz-p">${st === 'got' ? me.album[b.k] ? `<button data-cp="card" data-k="${esc(b.k)}" aria-label="${T('ดูการ์ด', 'See the card')}">${cardHtml(b.k)}</button>` : cardHtml(b.k) : `<img src="${nyImg(b)}" width="360" height="360" alt="">`}</span><span class="cp-nyz-t"><b>${esc(nyName(b.id))}</b><strong>${nyHrs(b)}</strong><small>${nySay(b, l)}</small></span>${st === 'on' && !off ? `<button class="cp-btn" data-cp="${X.uid ? 'nyo' : 'signin'}" data-id="${b.id}">${X.uid ? T('เปิดกล่อง', 'Open it') : T('เข้าสู่ระบบ', 'Sign in')}</button>` : ''}</li>`; }).join('')}</ol>
    <p class="cp-nyz-n">${T('พลาดกล่องไหน แลกลายนั้นกับเพื่อนได้<br>การ์ดปีใหม่แลกกันเองได้ทุกลาย 1 ใบต่อ 1 ใบ', 'Missed one? Swap with a friend for that look:<br>any New Year card for any other, one for one.')}</p>`; };
const nyZone = () => (nyBoxes().length ? `<section class="cp-nyz">${nyIn()}</section>` : '');
/* the hours left are written in where they stand; the boxes are drawn again only when one opens or shuts */
let nyT = 0, nyWas = '', nyAsked = 0;
const nyKey = () => nyBoxes().map((b) => nySt(b)).join() + (me && me.packs.nyoff ? 'x' : '');
function nyWatch() {
  clearTimeout(nyT); const el = root && root.querySelector('.cp-nyz'); if (!el) return; nyWas = nyKey();
  const tick = () => { if (!el.isConnected) return; const k = nyKey(), l = nyBoxes();
    if (k !== nyWas) { nyWas = k; if (!l.length) { el.remove(); return; } el.innerHTML = nyIn(); if (me) X.badge(me.packs, me.album, me.badges); }
    else [...el.querySelectorAll('li small')].forEach((s, i) => { const t = nySay(l[i], l); if (s.textContent !== t) s.textContent = t; });
    if (me && me.packs.nyoff && !document.hidden && l.some((b) => nySt(b) === 'on') && Date.now() > nyAsked) { nyAsked = Date.now() + 40000 + Math.random() * 30000; freshen(); }   // stopped: looked at again now and then, so a page left open learns when they go on
    nyT = setTimeout(tick, document.hidden ? 5000 : 1000 - nowS() % 1000 + 20); };
  nyT = setTimeout(tick, 1000 - nowS() % 1000 + 20);
}
function nyBox(id, c) {   // `c`: by a link of the owner's, after its hours
  if (me.same) { boxSheet(); return; }
  const b = c ? { id, c } : (me.packs.nyb || []).find((x) => x.id === id), set = b && data.ny.find((x) => x.id === id); if (!set || (!c && nySt(b) !== 'on') || busy) return;
  SND.wake(); SND.load(); const pic = nyImg(b), [c1, c2] = NYC[set.look];
  const el = sheet(`<div class="cp-nyo-h"><h2>${T('เฉลิมฉลอง', 'Celebrating')} <em>2027</em></h2><p>${c ? T(`กล่อง${esc(nyName(id))} เปิดย้อนหลัง`, `The ${esc(nyName(id))} box, opened late`) : T('มีให้สะสม 4 ลาย 4 ช่วงเวลา <span>วันเดียวเท่านั้น</span>', 'Four looks at four times of day, <span>for one day only</span>')}</p><p class="is-s">${T('เป็นการ์ดพิเศษสำหรับปีใหม่', 'A special card for the New Year')}</p></div>
    <div class="cp-stage"><button class="cp-nyo-b${RM ? '' : ' is-wait'}" data-cp="nyo-go" aria-label="${T('เปิดกล่อง', 'Open the box')}"><i style="background-image:url(${pic})"></i><i style="background-image:url(${pic})"></i></button><div class="cp-cards"></div></div><canvas class="cp-fx"></canvas>
    <p class="cp-hint cp-nyo-w" role="status">${c ? T('แตะกล่องเพื่อเปิด', 'Tap the box to open it') : T(`แตะกล่องเพื่อเปิด · เปิดได้ถึง ${nyHm(b.till)} น.`, `Tap the box to open it, until ${nyHm(b.till)}`)}</p>
    <div class="cp-acts cp-after" hidden><p class="cp-hint cp-nyo-n">${nyNext(b)}</p>${shareBtns(' is-quiet', T('แชร์การ์ด', 'Share'))}<button class="cp-btn is-quiet" data-cp="close-pack">${T('ดูอัลบั้ม', 'The album')}</button><button class="cp-btn" data-cp="pack-ok">${T('ตกลง', 'Done')}</button></div>
    <button class="cp-snd" data-cp="sound" aria-label="${T('เปิดหรือปิดเสียง', 'Sound on or off')}" aria-pressed="${SND.on}">${sndIcon()}</button>`, 'is-pack is-nyo');
  el.appendChild(el.querySelector('.cp-snd')); el.insertBefore(el.querySelector('.cp-fx'), el.querySelector('.cp-sheet')); /* the paper flies behind the box, the card and the words: nothing lies over her face */ { const [r, g, q] = hexRgb(c1); el.style.setProperty('--glow', `rgba(${r},${g},${q},.55)`); }
  const bx = el.querySelector('.cp-nyo-b'); el._ny = { id, b, hint: el.querySelector('.cp-nyo-w').textContent };
  /* the 3D card gets ready while the box is looked at, and the look's own pictures with it */
  for (const g of ['bnk', 'cgm']) for (const w of ['far', 'mid', 'front', 'mask']) new Image().src = `/bg/ny/${set.look}-${g}-${w}-1.webp`;
  el._g3 = RM ? Promise.resolve(null) : lib3d().then((m) => (m && el.isConnected ? m.mountPack(el, el.querySelector('.cp-stage'), { box: set.look, colors: [c1, c2], label: '', set: '', logo: null, stick: [], font: font3(), on: nyOn(el) }) : null)).then((g) => { if (g && (!el.isConnected || el._late)) { g.stop(); return null; } el._gl = g; if (g) bx.classList.add('is-3d'); return g; }).catch(() => null).then((g) => { bx.classList.remove('is-wait'); return g; });
  setTimeout(() => { if (bx.classList.contains('is-wait')) { el._late = 1; bx.classList.remove('is-wait'); } }, 2600);   // a slow phone or line: the drawn box, and no wait for the other
}
/* the owner's number for a box is all given out (31 Dec 2026): told kindly, with when the next one opens, and never how many there were */
const nyGone = (b) => sheet(`<img class="cp-nyg" src="${nyImg(b)}" width="360" height="360" alt=""><h2 class="cp-sh">${T('การ์ดในกล่องนี้หมดแล้ว', 'This box is all given out')}</h2><p class="cp-hint">${T(`ขอบคุณที่มาฉลองด้วยกัน<br>ลาย${esc(nyName(b.id))}แลกกับเพื่อนได้`, `Thank you for celebrating with us.<br>You can swap with a friend for ${esc(nyName(b.id))}.`)}</p>${nyAfter(b) ? `<p class="cp-hint"><b>${nyNext(b)}</b></p>` : ''}
    <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ตกลง', 'OK')}</button></div>`, 'is-gift');
const nyAfter = (b) => (me.packs.nyb || []).find((x) => !x.k && (b.c ? x.till > nowS() : x.at > b.at));
const nyNext = (b) => { const n = nyAfter(b); return b.c && !n ? T('ลายที่ยังขาดแลกกับเพื่อนได้', 'Swap with friends for the looks you miss') : n ? T(`กล่องต่อไป ${esc(nyName(n.id))} ${nyHrs(n)}`, `Next box: ${esc(nyName(n.id))}, ${nyHrs(n)}`) : T('กล่องสุดท้ายของวันแล้ว ลายที่ยังขาดแลกกับเพื่อนได้', 'That was the last box of the day: swap with friends for the looks you miss'); };
const nyOn = (el) => ({ pile: () => {}, toss: () => {}, hold: () => {}, free: () => {}, slip: () => {}, torn: () => {}, moved: () => {}, grid: () => allUp(el, 500), look: (l, one) => { if (!el.querySelector('.cp-tw:not(.is-off)')) twinkle(el, l, one ? 250 : 750); },
  top: (i, f) => { const s = el.querySelector('.cp-stage').getBoundingClientRect(), w = Math.min(innerWidth * .72, (s.height - 40) / 1.42, 330), at = { left: s.left + s.width / 2 - w / 2, top: s.top + s.height / 2 - 8 - w * .71, width: w, height: w * 1.42 }; twinkle(el, [{ f, ...at }], 300); sparkle(el, f, at); },
  box: { bow: () => { SND.satin(); if (navigator.vibrate) navigator.vibrate(12); }, lid: () => { SND.lid(); nyPour(el); if (navigator.vibrate) navigator.vibrate([18, 30, 10]); } },
  lost: () => { el._gl = null; el._g3 = Promise.resolve(null); el.querySelector('.cp-nyo-b').classList.remove('is-3d', 'is-wait'); if (el._list) reveal(el, el._list, true); } });
const nyPour = (el) => { const q = el.querySelector('.cp-stage').getBoundingClientRect(), w = Math.min(innerWidth * .5, 210); pour(el, { left: q.left + q.width / 2 - w / 2, top: q.top + q.height * .5, width: w, box: 1 }); };
/* everyone comes in the same minute: a call that finds the bank busy, or no line at all, is asked again by itself after a while that grows and is never the same
   for two readers. The bank keeps which card a box gave, so asking twice brings the same one */
async function nyAsk(id, c) {
  for (let i = 0; ; i++) {
    try { return await api('/ny', { id, o: X.oshi(), ...(c ? { c } : {}) }); }
    catch (e) { const early = e.message === 'soon' && e.body && e.body.from - e.body.now < 5000; if ((e.status && e.status !== 429 && e.status < 500 && !early) || i >= 8) throw e;
      await new Promise((ok) => setTimeout(ok, early ? e.body.from - e.body.now + 200 + Math.random() * 800 : Math.min(9000, 700 * 1.7 ** i) * (.6 + Math.random() * .8))); }
  }
}
async function nyOpen(el) {
  if (!el || !el._ny || el._ny.go || busy) return; const { id, b, hint } = el._ny, w = el.querySelector('.cp-nyo-w'), bx = el.querySelector('.cp-nyo-b'), say = (t) => { if (el.isConnected) w.textContent = t; };
  el._ny.go = busy = true; SND.wake(); bx.classList.add('is-go'); if (el._gl) el._gl.shake(true); w.textContent = T('กำลังเปิดกล่อง…', 'Opening it…'); if (navigator.vibrate) navigator.vibrate([8, 60, 8]);
  const slow = setTimeout(() => say(T('คนเปิดพร้อมกันเยอะ กำลังต่อคิวให้ ไม่ต้องกดซ้ำ', 'Many are opening at once: you are in the queue, no need to press again')), 2600);
  let r, err; [r] = await Promise.all([nyAsk(id, b.c).catch((e) => { err = e; }), new Promise((ok) => setTimeout(ok, RM ? 0 : 950))]); clearTimeout(slow); busy = false;
  if (err) {
    bx.classList.remove('is-go'); el._ny.go = false; if (el._gl) el._gl.shake(false);
    if (!err.status || err.status === 429 || err.status >= 500) { say(T('คนเปิดพร้อมกันเยอะมาก กล่องยังอยู่ แตะเพื่อลองอีกครั้ง', 'Very many are opening at once. Your box is still here: tap it to try again')); return; }
    if (err.message === 'hold') return; if (err.message === 'same-box') { boxSheet(); return; }   // told by `api`
    if (b.c && ['out', 'ended', 'none'].includes(err.message)) { if (el.isConnected) { closeSheet(); openGift(b.c); } return; }
    if (err.message === 'gone') { const x = (me.packs.nyb || []).find((q) => q.id === id); if (x) x.gone = 1; X.badge(me.packs, me.album, me.badges); draw(); if (el.isConnected) nyGone(b); return; }
    if (el.isConnected) closeSheet(); me = await api('/me').catch(() => me); draw();
    X.toast(err.message === 'over' ? T('กล่องนี้หมดเวลาแล้ว แลกลายนี้กับเพื่อนได้', 'This box has shut: swap with a friend for its card') : err.message === 'off' ? T('พักแจกชั่วคราว ลองใหม่อีกสักครู่', 'Stopped for a while: try again a little later') : err.message === 'soon' ? T('กล่องนี้ยังไม่ถึงเวลาเปิด', 'This box is not open yet') : err.message === 'verify' ? T('ยืนยันอีเมลก่อน แล้วเปิดกล่องได้เลย', 'Confirm your e-mail first, then open the box') : T('เปิดกล่องไม่ได้ ลองใหม่อีกครั้ง', "Couldn't open it, try again"));
    return;
  }
  me.album = r.album; just = [r.k]; const mine = (me.packs.nyb || []).find((x) => x.id === id) || b; mine.k = r.k; if (b.c) { X.clearTrade(); if (r.gifts) me.gifts = r.gifts; if (r.ny) me.ny = r.ny; } if (r.badges) me.badges = r.badges; X.badge(me.packs, me.album, me.badges); draw();
  if (!el.isConnected) { X.toast(T('เปิดกล่องแล้ว การ์ดอยู่ในอัลบั้ม', 'Opened: the card is in your album')); return; }
  const list = el._list = pile([{ k: r.k }]); el._keys = [r.k]; w.hidden = true;
  const g = await Promise.race([el._g3, new Promise((ok) => setTimeout(() => ok(null), 1500))]); if (!el.isConnected) return;
  /* the box opens; and whatever becomes of that, the card is up a few seconds later */
  const flat = () => { const x = el._gl; el._gl = null; if (x) x.stop(); if (el.isConnected && !el._up) { el._up = 1; reveal(el, list, true); } };
  bx.classList.add('is-off');
  if (g && el._gl) { setTimeout(() => { if (el.isConnected && el.querySelector('.cp-after').hidden) flat(); }, 7000); g.deal(list.map((c) => ({ ...spec3(c.k), fresh: c.fresh }))).then(() => SND.swish()).catch(flat); }
  else { el._late = 1; if (el._gl) { el._gl.stop(); el._gl = null; } SND.satin(); setTimeout(() => { if (!el.isConnected) return; bx.classList.add('is-up'); SND.lid(); nyPour(el); }, RM ? 0 : 420); setTimeout(() => { if (el.isConnected && !el._up) { el._up = 1; reveal(el, list); } }, RM ? 0 : 760); }
}
function drawPacks() {
  if (me.badges) badges();   // the badges a pack may bring are shown under its cards
  if (packList().some((p) => p.on)) SND.load();
  if (!RM && packList().some((p) => p.on)) setTimeout(lib3d, 600);   // on its way before a pack is picked up
  const clips = me.lot && (me.acts || []).some((a) => a.n && a.n.wait);   // clips waiting come first of all
  const own = (clips ? actCard() + lotCard() : lotCard() + actCard()) + giftCard() + guardCard() + foundCard() + netCard();   // on a computer the owner's own figures stand in a column beside the packs
  return `<div class="cp-cols is-packs${own ? ' has-own' : ''}">${own ? `<aside class="cp-aside">${own}</aside>` : ''}<div class="cp-main">${holdCard()}${nyNeed()}${nyZone()}${soldOut()}${actZone()}<div class="cp-packs">${packList().map((p) => `<button class="cp-pk${p.on ? ' is-on' : ''}${p.play ? ' is-play' : ''}${p.sum || p.book || p.how ? ' is-sum' : ''}" data-cp="${p.play ? p.kind === 'bx' ? 'box' : 'play' : p.pick ? 'wk-pick' : p.on ? 'open' : p.sum ? 'sum' : p.book ? 'tab' : p.how ? 'ck-how' : 'nop'}"${p.book ? ' data-v="badges"' : ''} data-kind="${p.kind}"${p.d ? ` data-d="${esc(p.d)}" data-e="${esc(p.e)}"` : ''}${p.c ? ` data-c="${esc(p.c)}" data-n="${p.each}"` : ''}
      style="--p1:${PACK_COLORS[p.kind][0]};--p2:${PACK_COLORS[p.kind][1]}">
      <span class="cp-pk-ic">${p.on && !(p.kind === 'dy' && p.pick) ? '<i class="cp-dot"></i>' : ''}${{ wk: '✦', dy: '☀\uFE0E', bx: '?', ch: '✎', cat: '🐾', ck: '📍', gift: '🎁', bd: '<img src="/bg/badges/pin-2.webp" width="110" height="110" alt="">' }[p.kind]}</span>
      <span class="cp-pk-t"><b>${p.title}${p.n > 1 ? ` ×${p.n}` : ''}</b><small>${esc(p.sub)}</small>
      ${p.kind === 'cat' ? `<span class="cp-days">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < p.days ? 'is-on' : ''}"></i>`).join('')}</span>` : ''}</span>
      <span class="cp-pk-go${p.sum || p.book || (p.how && !p.on) ? ' is-sum' : ''}">${p.play ? p.kind === 'bx' ? T('เลือก', 'Pick') : T('เล่น', 'Play') : p.kind === 'dy' && p.pick ? T('เลือก', 'Choose') : p.on ? T('เปิด', 'Open') : p.sum ? T('ดูสรุป', 'Summary') : p.book ? T('ดูตรา', 'Badges') : p.how ? T('ดูวิธี', 'How') : ''}</span></button>`).join('')}</div>
    ${fairPlay()}${nyTier()}${levels() || `<p class="cp-note">${T('เมมเบอร์ทุกคนผลิตเท่ากัน ความหายากอยู่ที่ลายการ์ดเท่านั้น ทุกซองสุ่มจากการ์ดที่เหลือในล็อต', 'Every member in a set has the same number made; only the finish is rare. Every pack draws from what is left of the lot.')}</p>`}</div></div>`;
}
function bestOf(id, set) {
  const al = me.album;
  let best = null, n = 0;
  for (const f of set.look ? ['n'] : ['g', 'h', 'c']) { const c = al[`${set.id}:${id}:${f}`] || 0; n += c; if (c && !best) best = f; }
  return { best, n };
}
/* every card the reader holds, in one place: the ones that just came first, then the rarest (the owner, 26 Dec 2026: going through the sets
   one by one, nobody knew what they had) */
const mineKeys = () => { const l = [...nySets(), ...mySets()].map((s) => s.id), at = (k) => { const i = just.indexOf(k); return i < 0 ? 99 : i; };
  return Object.keys(me.album).filter((k) => me.album[k] > 0 && l.includes(parse(k).s)).sort((a, b) => at(a) - at(b) || byHi(parse(a).f, parse(b).f) || l.indexOf(parse(a).s) - l.indexOf(parse(b).s)); };
/* the order of the cards held is the reader's to choose (a reader's wish, 31 Dec 2026): as above, by her name as the page shows it, or by single, the
   newest first; kept on this device. A Thai name goes by its consonant (เฟม under ฟ), so it is never compared letter by letter */
const SORT_AT = '48thdb-card-sort', SORTS = () => [['', T('หายากก่อน', 'Rarest first')], ['name', T('ชื่อเมมเบอร์', 'Member name')], ['set', T('ซิงเกิลใหม่ก่อน', 'Newest single')]], abc = new Intl.Collator(['th', 'en'], { numeric: true });
let albumSort = ''; try { const v = localStorage.getItem(SORT_AT); if (v === 'name' || v === 'set') albumSort = v; } catch (e) { /* the usual order */ }
const inOrder = (l) => { if (!albumSort) return l; const nick = new Map(l.map((k) => [parse(k).id, X.nick(X.member(parse(k).id))])), at = mySets().map((s) => s.id), name = (a, b) => abc.compare(nick.get(a.id), nick.get(b.id)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0), set = (a, b) => at.indexOf(a.s) - at.indexOf(b.s);
  return [...l].sort((x, y) => { const a = parse(x), b = parse(y); return albumSort === 'name' ? name(a, b) || byHi(a.f, b.f) || set(a, b) : set(a, b) || byHi(a.f, b.f) || name(a, b); }); };
const sortBtn = (n) => n < 2 ? '' : `<label class="cp-sort"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5v15M4 16l3.5 3.5L11 16M16.5 19.5v-15M13 8l3.5-3.5L20 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span aria-hidden="true">${SORTS().find(([v]) => v === albumSort)[1]}</span><select aria-label="${T('เรียงการ์ด', 'Sort the cards')}">${SORTS().map(([v, l]) => `<option value="${v}"${v === albumSort ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
/* the cards alone are laid out anew: the button the reader has just used stays where it is */
function sortBy(el) {
  albumSort = SORTS().some(([v]) => v === el.value) ? el.value : ''; try { if (albumSort) localStorage.setItem(SORT_AT, albumSort); else localStorage.removeItem(SORT_AT); } catch (e) { /* kept for this visit only */ }
  el.closest('.cp-sort').querySelector('span').textContent = SORTS().find(([v]) => v === albumSort)[1]; const box = document.createElement('div'), was = root && root.querySelector('.cp-grid.is-mine'); box.innerHTML = drawAlbum(); const now = box.querySelector('.cp-grid.is-mine'); if (was && now) was.replaceWith(now);
}
const heldIn = (id) => new Set(Object.keys(me.album).filter((k) => me.album[k] > 0 && parse(k).s === id && parse(k).f !== 'x').map((k) => parse(k).id)).size;
/* the album by member, and a search in it (a reader's wish, 27 Dec 2026): `albMem` is whose page is open, `albSet` the set, if one is */
const albMem = () => (/^m-/.test(albumSet) ? albumSet.slice(2) : ''), albSet = () => (/^(mine|members|songs|ny|m-.*)$/.test(albumSet) ? null : curSet());
const albumFind = () => `<label class="cp-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input type="search" enterkeyhint="search" autocomplete="off" value="${esc(albumQ)}" placeholder="${T('ค้นชื่อเมมเบอร์หรือเพลง', 'Find a member or a song')}" aria-label="${T('ค้นการ์ดที่มี', 'Find a card you have')}"></label>`;
/* three ways in and no more (the owner, 27 Dec 2026: a chip a song ran on too long): the cards held, by member, by song */
const albumPick = (on) => { const all = mineKeys(), n = (i) => new Set(all.filter((k) => i !== 's' || parse(k).f !== 'n').map((k) => parse(k)[i])).size, ny = nySets().length; return `${all.length ? albumFind() : ''}<div class="cp-sets${ny ? ' is-4' : ''}">${[['mine', T('การ์ดที่มี', 'My cards'), all.length], ['members', T('เมมเบอร์', 'Members'), n('id')], ['songs', T('เพลง', 'Songs'), n('s')], ...(ny ? [['ny', T('ปีใหม่', 'New Year'), all.filter((k) => parse(k).f === 'n').length]] : [])].map(([k, l, x]) =>
  `<button class="${k === on ? 'is-on' : ''}" data-cp="aset" data-v="${k}">${l}<i>${x}</i></button>`).join('')}</div>`; };
/* whose cards: everyone's, the oshi's or one group's; the same choice for the cards held and for the members */
const inTab = (id) => albumTab === 'oshi' ? X.oshi().includes(id) : albumTab === 'all' || id.startsWith(albumTab);
const subTabs = (l, on, act) => `<div class="cp-sub${l.length > 2 ? ' is-four' : ''}">${l.map(([k, x]) => `<button class="${on === k ? 'is-on' : ''}" data-cp="${act}" data-v="${k}">${x}</button>`).join('')}</div>`;
const TWO = () => [['all', T('ทุกคน', 'Everyone')], ['oshi', T('โอชิฉัน', 'My oshi')]];
const noneYet = () => `<p class="cp-empty">${!mineKeys().length ? T('ยังไม่มีการ์ด แกะซองแรกได้ที่แท็บซอง', 'No cards yet: open your first pack in the Packs tab') : albumTab !== 'oshi' ? T(`ยังไม่มีการ์ดของ ${albumTab === 'cgm' ? 'CGM48' : 'BNK48'}`, `No ${albumTab === 'cgm' ? 'CGM48' : 'BNK48'} cards yet`) : X.oshi().length ? T('ยังไม่มีการ์ดของโอชิ', 'No cards of your oshi yet') : T('ยังไม่มีโอชิ กดดาว ☆ ที่หน้าเมมเบอร์เพื่อเพิ่ม', 'No oshi yet: star ☆ a member on her page')}</p>`;
/* over the cards: the way to share them, for whatever the page is showing (every set or one, everyone or the oshi) */
const albBar = (n, sort = '') => n ? `<div class="cp-albbar">${sort}<button class="cp-btn is-quiet" data-cp="alb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5L12 3.5l4 4M6 11.5H5v8.5h14v-8.5h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${albMem() || albSet() ? T('แชร์', 'Share') : T('แชร์อัลบั้มของฉัน', 'Share my album')}</button></div>` : '';
const albKeys = () => { const os = X.oshi(), set = albSet(), who = albMem(); const l = mineKeys().filter((k) => { const { s, id } = parse(k); return who ? id === who : set ? s === set.id && (setTab !== 'oshi' || os.includes(id)) : inTab(id); }); return who || set ? l : inOrder(l); };
function drawMine() { const l = albKeys(); return l.length ? albBar(l.length, sortBtn(l.length)) + mineGrid(l) : noneYet(); }
const mineGrid = (l, nm = setName) => `<div class="cp-grid is-mine">${l.map((k) => { const n = me.album[k], set = setOf(k);
    return `<div><div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${n > 1 ? `<span class="cp-n">×${n}</span>` : ''}${just.includes(k) ? '<span class="cp-new">NEW</span>' : ''}${lockMark(k)}</div><button class="cp-of" data-cp="aset" data-v="${set.id}" data-noloc>${esc(nm(set))}</button></div>`; }).join('')}</div>`;
const pileOf = (ks, act, v, name, foot) => `<button class="cp-mpile${ks.reduce((a, k) => a + me.album[k], 0) > 1 ? ' is-many' : ''}" data-cp="${act}" data-v="${v}"><span class="cp-gw">${cardHtml(ks[0])}</span><span class="cp-mpile-t"><b data-noloc>${esc(name)}</b> ${foot}</span></button>`;
const pilesBy = (i) => { const by = new Map(); for (const k of mineKeys()) { const x = parse(k)[i]; by.set(x, [...(by.get(x) || []), k]); } return by; };
/* a pile for each member the reader has a card of, a team at a time (the owner, 27 Dec 2026: by group and by team), those who have
   graduated last; in a team the oshi first, then the biggest piles. A tap lays hers out */
function drawPiles() {
  const os = X.oshi(), by = pilesBy('id'), n = (id) => (by.get(id) || []).reduce((a, k) => a + me.album[k], 0), nick = (id) => X.nick(X.member(id)), ts = Object.keys(TEAM), teams = new Map();
  const key = (id) => { const m = X.member(id) || {}, t = ts.indexOf(m.teamId); return m.graduated ? '9' : (/^cgm/.test(id) ? 'c' : 'b') + (t < 0 ? 'z' : String.fromCharCode(97 + t)); };
  for (const id of new Set(mySets().flatMap((s) => s.members))) if (inTab(id) && X.member(id)) teams.set(key(id), [...(teams.get(key(id)) || []), id]);
  const out = [...teams].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, ids]) => [k, ids, ids.filter((id) => by.has(id))]).filter(([, , l]) => l.length);
  return out.length ? out.map(([k, ids, l]) => { const id = ids[0], g = /^cgm/.test(id) ? 'cgm' : 'bnk', t = k === '9' ? T('จบการศึกษาแล้ว', 'Graduated') : `${g.toUpperCase()}48 · ${TEAM[X.member(id).teamId] || ''}`.replace(/ · $/, '');
    return `<section class="cp-team is-${k === '9' ? 'grad' : g}"><h3><span${k === '9' ? '' : ' data-noloc'}>${esc(t)}</span><small>${T(`มี ${l.length}/${ids.length} คน`, `${l.length} of ${ids.length}`)}</small></h3>
      <div class="cp-grid is-piles">${l.sort((a, b) => os.includes(b) - os.includes(a) || n(b) - n(a) || nick(a).localeCompare(nick(b))).map((id) => pileOf(by.get(id), 'amem', id, nick(id), `${n(id)}${T(' ใบ', '')}`)).join('')}</div></section>`; }).join('') : noneYet();
}
/* a pile for each song the reader has a card from, the newest first, and the rest by name */
function drawSongs() {
  const by = pilesBy('s'), sets = mySets(), l = sets.filter((s) => by.has(s.id)), miss = sets.filter((s) => !by.has(s.id));
  return `${l.length ? `<div class="cp-grid is-piles is-songs">${l.map((s) => pileOf(by.get(s.id), 'aset', s.id, setName(s), `<em>${heldIn(s.id)}/${s.members.length}${T(' คน', '')}</em>`)).join('')}</div>` : ''}
    ${miss.length ? `<div class="cp-lack"><h3>${T(`ยังไม่มีการ์ดอีก ${miss.length} เพลง`, `${miss.length} song${miss.length === 1 ? '' : 's'} with no card yet`)}</h3><p>${miss.map((s) => `<button data-cp="aset" data-v="${s.id}" data-noloc>${esc(setName(s))}</button>`).join(' ')}</p></div>` : ''}`;
}
/* the New Year cards: every one held laid out, look by look (the owner, 1 Jan 2027; a pile a look before). The look's name under a card opens that look, with who is still to be found */
function drawNy() {
  const by = pilesBy('s'), l = nySets(), miss = l.filter((s) => !by.has(s.id)), nm = (s) => setName(s).split(' · ').pop();
  return `${nyFull() ? `<button class="cp-ny4" data-cp="ny4"><img src="/bg/frames/ny4-1-s.webp" width="180" height="282" alt=""><span><b>${T('ครบ 4 ลายแล้ว', 'You have all four')}</b><small>${T('แชร์ในกรอบรวมปีใหม่', 'Share them in one New Year frame')}</small></span><i aria-hidden="true">›</i></button>` : ''}${miss.length < l.length ? mineGrid(l.flatMap((s) => by.get(s.id) || []), nm) : `<p class="cp-empty">${T('ยังไม่มีการ์ดปีใหม่ ได้จากกล่องปีใหม่ หรือแลกกับเพื่อน', 'No New Year cards yet: they come from a New Year box, or a friend')}</p>`}
    ${miss.length ? `<div class="cp-lack"><h3>${T(`ยังไม่มีอีก ${miss.length} ลาย`, `${miss.length} look${miss.length === 1 ? '' : 's'} still to find`)}</h3><p>${miss.map((s) => `<button data-cp="aset" data-v="${s.id}">${esc(nm(s))}</button>`).join(' ')}</p></div>` : ''}`;
}
const pageHead = (name, line, share) => `<div class="cp-one"><button class="back-btn is-cap" data-cp="aback"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${T('กลับ', 'Back')}</button>
    <div class="cp-one-h"><div><h2 data-noloc>${esc(name)}</h2><p>${line}</p></div>${albBar(share)}</div></div>`;
/* one member's cards from every set, and the sets she is still to be found in, by name only */
function drawHers(id) {
  const ks = albKeys(), sets = mySets().filter((s) => s.members.includes(id)), has = new Set(ks.filter((k) => !/[xn]$/.test(k)).map((k) => parse(k).s)), xs = ctrKeys().filter((k) => parse(k).id === id && !me.album[k]), miss = sets.filter((s) => !has.has(s.id)), n = ks.reduce((a, k) => a + me.album[k], 0), nick = `<span data-noloc>${esc(X.nick(X.member(id)))}</span>`;
  return `${pageHead(X.nick(X.member(id)), T(`มี ${n} ใบ จาก ${has.size}/${sets.length} ชุด`, `${n} card${n === 1 ? '' : 's'} from ${has.size} of ${sets.length} sets`), ks.length)}
    ${ks.length ? mineGrid(ks) : `<p class="cp-empty">${T(`ยังไม่มีการ์ดของ ${nick}`, `No cards of ${nick} yet`)}</p>`}
    ${miss.length ? `<div class="cp-lack"><h3>${T(`ยังไม่มีอีก ${miss.length} ชุด`, `${miss.length} set${miss.length === 1 ? '' : 's'} still to find`)}</h3><p>${miss.map((s) => `<span data-noloc>${esc(setName(s))}</span>`).join(' ')}</p></div>` : ''}
    ${xs.length ? `<div class="cp-lack is-x"><h3>${FIN.x[1]} ${T('การ์ด Center ที่ยังไม่มี', 'Center cards still to find')}</h3><p>${xs.map((k) => `<span data-noloc>${esc(setName(setOf(k)))}</span>`).join(' ')}</p></div>` : ''}`;
}
/* what is typed looks among the cards held, in every set: her name in Thai or English, a song, or the two together */
function drawFound() {
  const ws = albumQ.toLowerCase().split(/\s+/).filter(Boolean), rate = (id, s) => { const m = X.member(id) || {}, a = X.nick(m).toLowerCase(), b = (m.nameTh || '').toLowerCase(), sn = s ? `${s.name} ${s.en || ''}`.toLowerCase() : ''; let r = 0;
    for (const w of ws) { const q = a === w || b === w ? 0 : a.startsWith(w) || b.startsWith(w) ? 1 : a.includes(w) || b.includes(w) ? 2 : sn.includes(w) ? 3 : 9; if (q === 9) return 9; r += q; } return Math.min(r, 8); };
  const l = inOrder(mineKeys()).map((k) => [k, rate(parse(k).id, setOf(k))]).filter(([, r]) => r < 9).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  if (l.length) return `<div class="cp-qh"><p class="cp-qn" aria-live="polite">${T(`พบ ${l.length} แบบ`, `${l.length} found`)}</p>${sortBtn(l.length)}</div>${mineGrid(l)}`;
  const id = [...new Set(mySets().flatMap((s) => s.members))].find((x) => rate(x) < 2);
  return `<p class="cp-empty" aria-live="polite">${id ? T(`ยังไม่มีการ์ดของ <span data-noloc>${esc(X.nick(X.member(id)))}</span>`, `No cards of <span data-noloc>${esc(X.nick(X.member(id)))}</span> yet`) : T('ไม่พบในการ์ดที่มี', 'Not among your cards')}</p>`;
}
const albCols = (pick, body) => `<div class="cp-cols is-album${(albMem() || albSet()) && !albumQ ? ' is-sub' : ''}"><div class="cp-albtop">${pick}</div><div class="cp-main">${body}</div></div>`;
/* one song's cards: everyone in the set, those not found by name only, or the oshi in all three levels */
function drawSet(set) {
  const oshi = X.oshi().filter((id) => set.members.includes(id)), h = heldIn(set.id), head = pageHead(setName(set), T(`มี ${h} จาก ${set.members.length} คน`, `${h} of ${set.members.length} members`), albKeys().length) + subTabs(TWO(), setTab, 'stab');
  if (setTab === 'oshi') return head + (oshi.length ? oshi.map((id) => `<div class="cp-oshi"><h3 data-noloc>${esc(X.nick(X.member(id)))}</h3><div class="cp-grid is-three${ctrKeys().includes(`${set.id}:${id}:x`) ? ' is-four' : ''}">${[...(set.look ? 'n' : ctrKeys().includes(`${set.id}:${id}:x`) ? LO : 'chg')].map((f) => { const k = `${set.id}:${id}:${f}`, n = me.album[k] || 0;
    return n ? `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${n > 1 ? `<span class="cp-n">×${n}</span>` : ''}${lockMark(k)}</div>`
      : `<div class="cp-slot is-miss"><div class="cp-ghost">${FIN[f][1]}<small>${FIN[f][0]}</small></div></div>`; }).join('')}</div></div>`).join('')
    : `<p class="cp-empty">${X.oshi().length ? T('โอชิของคุณไม่มีการ์ดในชุดนี้', 'Your oshi has no card in this set') : T('ยังไม่มีโอชิ กดดาว ☆ ที่หน้าเมมเบอร์เพื่อเพิ่ม', 'No oshi yet: star ☆ a member on her page')}</p>`);
  const xs = ctrKeys().filter((k) => parse(k).s === set.id);   // her Center card, in a row of its own over the rest
  return head + (xs.length ? `<div class="cp-xrow"><h3>${FIN.x[1]} ${T('เซ็นเตอร์ของเพลงนี้', 'The centre of this song')}</h3><div class="cp-grid is-all">${xs.map((k) => me.album[k] ? `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${me.album[k] > 1 ? `<span class="cp-n">×${me.album[k]}</span>` : ''}${lockMark(k)}</div>`
    : `<div class="cp-slot is-miss"><div class="cp-ghost is-x">${FIN.x[1]}<span data-noloc>${esc(X.nick(X.member(parse(k).id)))}</span></div></div>`).join('')}</div></div>` : '') + `<div class="cp-grid is-all">${set.members.map((id) => { const b = bestOf(id, set);
    if (!b.best) return `<div class="cp-slot is-miss"><div class="cp-ghost"><span data-noloc>${esc(X.nick(X.member(id)))}</span></div></div>`;
    const k = `${set.id}:${id}:${b.best}`;
    return `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${b.n > 1 ? `<span class="cp-n">×${b.n}</span>` : ''}${lockMark(k)}</div>`; }).join('')}</div>`;
}
function drawAlbum() {
  if (!curSet()) return `<p class="cp-empty">${T('ยังไม่มีการ์ดให้สะสม เร็ว ๆ นี้', 'No cards yet: coming soon')}</p>`;
  if (albMem() && !X.member(albMem())) albumSet = 'members'; if (albumSet === 'ny' && !nySets().length) albumSet = 'mine';
  const who = albMem(), set = albSet(), tabs = subTabs([['all', T('ทั้งหมด', 'All')], TWO()[1], ['bnk', 'BNK48'], ['cgm', 'CGM48']], albumTab, 'atab');
  return albCols(albumPick(who ? 'members' : set ? set.look ? 'ny' : 'songs' : albumSet), albumQ.trim() ? drawFound() : who ? drawHers(who) : set ? drawSet(set) : albumSet === 'songs' ? drawSongs() : albumSet === 'ny' ? drawNy() : tabs + (albumSet === 'members' ? drawPiles() : drawMine()));
}
/* ---------- sharing the album (the owner, 26 Dec 2026) ----------
 * Up to nine cards in one picture: drawn for the reader with the rarest first (chance picks among cards of a level, and another
 * draw is a tap away), or the ones they pick. The picture on show is the very file that goes out. */
const mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const albDraw = (all) => ALL.split('').flatMap((f) => mix(all.filter((k) => parse(k).f === f))).slice(0, ALB_MAX);
function openAlb() {
  const all = albKeys(); if (!all.length) return;
  const rare = [...all].sort((a, b) => byHi(parse(a).f, parse(b).f)), set = albSet(), who = albMem(), oshi = !who && (set ? setTab : albumTab) === 'oshi', grp = !who && !set && /bnk|cgm/.test(albumTab) ? albumTab.toUpperCase() + '48' : '';
  const el = sheet(`<h2 class="cp-sh">${T('แชร์อัลบั้มของฉัน', 'Share my album')}</h2>
    <div class="cp-alb-pv"><img alt="${T('ตัวอย่างรูปที่จะแชร์', 'The picture to share')}" hidden><p hidden>${T('แตะการ์ดที่อยากโชว์', 'Tap the cards to show')}</p></div>
    ${all.length > 1 ? `<div class="cp-sub">${[['rnd', all.length > ALB_MAX ? T('สุ่มให้', 'Pick for me') : T('ทั้งหมด', 'All of them')], ['own', T('เลือกเอง', 'I choose')]].map(([k, l]) => `<button class="${k === 'rnd' ? 'is-on' : ''}" data-cp="alb-how" data-v="${k}">${l}</button>`).join('')}</div>` : ''}
    <div class="cp-alb-own" hidden><div class="cp-alb-h"><span aria-live="polite"></span><button class="cp-link" data-cp="alb-none">${T('ล้างที่เลือก', 'Clear')}</button></div>
      ${all.length > 24 ? `<input class="cp-find" type="search" placeholder="${T('ค้นชื่อเมมเบอร์', 'Find a member')}">` : ''}<div class="cp-found is-give"></div></div>
    <div class="cp-alb-fr" hidden></div>
    ${tagBtn()}<div class="cp-acts cp-alb-go">${all.length > ALB_MAX ? `<button class="cp-btn is-quiet" data-cp="alb-again">${T('สุ่มใหม่', 'Draw again')}</button>` : ''}${shareBtns('', T('แชร์รูป', 'Share'), ' disabled')}</div>`, 'is-alb');
  el._all = rare; el._how = 'rnd'; if ((me.badges || {}).got) badges().then((m) => m && el.isConnected && albFrames(el, who));
  el._alb = (n) => ({ frame: el._fr || '', look: badgeLib && badgeLib.look ? badgeLib.look() : 'A', head: who ? T(`การ์ด ${X.nick(X.member(who))} ของฉัน`, `My ${X.nick(X.member(who))} Cards`) : oshi ? T('การ์ดโอชิของฉัน', 'My Oshi Cards') : T('อัลบั้มการ์ดของฉัน', 'My Card Album'),
    sub: `${set || grp ? (grp || setName(set)) + '  ·  ' : ''}${n < all.length ? T(`โชว์ ${n} จาก ${all.length} ใบ`, `${n} of ${all.length} cards`) : T(`${n} ใบ`, `${n} card${n > 1 ? 's' : ''}`)}` });
  el._keys = albDraw(rare); albPaint(el, 380);
  const q = el.querySelector('.cp-find'); if (q) kbFit(el, q);
  if (q) findOwn(el, q);
}
/* what a whole generation, team or member's songs earned: a frame for the picture, in their colour (the owner, 27 Dec 2026) */
function albFrames(el, who) {
  const C = badgeCtx(), l = badgeLib.frames(C), box = el.querySelector('.cp-alb-fr'); if (!l.length) return;
  if (who) l.sort((a, b) => (b.who === who) - (a.who === who));
  box.innerHTML = `<b>${T('กรอบ', 'Frame')}</b><div><button class="is-on" aria-pressed="true" data-cp="alb-fr" data-v="">${T('ไม่ใส่', 'None')}</button>${l.map((b) => `<button aria-pressed="false" data-cp="alb-fr" data-v="${b.id}">${badgeLib.frBtn(b, C)}</button>`).join('')}</div>`; box.hidden = false;
  /* a member's frame comes in three looks; the one picked last is kept */
  if (l.some((b) => b.fam === 'oshi')) box.insertAdjacentHTML('afterend', `<div class="cp-alb-fr is-look" hidden><b>${T('สไตล์', 'Look')}</b><div>${[['A', T('สติกเกอร์', 'Stickers')], ['B', T('โปสเตอร์', 'Poster')], ['C', T('ทาโรต์', 'Tarot')]].map(([v, t]) => `<button class="${v === badgeLib.look() ? 'is-on' : ''}" aria-pressed="${v === badgeLib.look()}" data-cp="alb-look" data-v="${v}">${t}</button>`).join('')}</div></div>`);
}
/* the badge book as a picture: the stickers themselves, on its own dotted page */
function openBook() {
  const el = sheet(`<h2 class="cp-sh">${T('แชร์สมุดตรา', 'Share my badges')}</h2><div class="cp-alb-pv"><img alt="${T('ตัวอย่างรูปที่จะแชร์', 'The picture to share')}" hidden><p hidden></p></div>
    <div class="cp-acts cp-alb-go">${shareBtns('', T('แชร์รูป', 'Share'), ' disabled')}</div>`, 'is-alb');
  el._keys = ['x']; el._draw = async () => pngOf(await badgeLib.poster(badgeCtx(), { loadImg, rr, fitText, midText, font: font3(), logo: LOGO_URL }), '48thdb-badges.png'); albPaint(el, 380);
}
/* the New Year cards together in one picture, on champagne paper with a sign of each look (the owner, 1 Jan 2027). For whoever has a card of every look: it opens with one of
   each, and the reader taps the cards themselves, one to nine, as in the album's picture; the rows follow from how many there are. The ground is scripts/cards/ny-art.js's `fourArt`: the cards stand in the room it leaves, a layout for each number: [x, y, width] */
const nyRows = (rows) => { const w = rows.length > 2 ? 245 : 290, h = w * 1.42, gap = 20, top = 800 - (rows.length * (h + gap) - gap) / 2; return rows.flatMap((n, j) => Array.from({ length: n }, (_, i) => [540 - (n * (w + gap) - gap) / 2 + i * (w + gap), top + j * (h + gap), w])); };
const NY4 = { W: 1080, H: 1690, at: [[], [[190, 295, 700]], [[90, 285, 440], [550, 690, 440]], [[155, 260, 370], [555, 260, 370], [355, 815, 370]], [[155, 260, 370], [555, 260, 370], [155, 815, 370], [555, 815, 370]], ...[[3, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3]].map(nyRows)] };
const nyAll = () => (data && data.ny || []).map((s) => mineKeys().filter((k) => parse(k).s === s.id)), nyFull = () => { const l = nyAll(); return l.length === 4 && l.every((x) => x.length); };
function openNy4() {
  const l = nyAll(); if (!nyFull()) return;
  const el = sheet(`<h2 class="cp-sh">${T('แชร์การ์ดปีใหม่', 'Share my New Year cards')}</h2><div class="cp-alb-pv"><img alt="${T('ตัวอย่างรูปที่จะแชร์', 'The picture to share')}" hidden><p hidden>${T('แตะการ์ดที่อยากโชว์', 'Tap the cards to show')}</p></div>
    <div class="cp-alb-own"><div class="cp-alb-h"><span aria-live="polite"></span><div><button class="cp-link" data-cp="ny4-all">${l.flat().length > ALB_MAX ? T(`เลือกให้ ${ALB_MAX} ใบ`, `Pick ${ALB_MAX}`) : T('เลือกทั้งหมด', 'Select all')}</button><button class="cp-link" data-cp="alb-none">${T('ล้างที่เลือก', 'Clear')}</button></div></div><div class="cp-found is-give">${l.flat().map((k) => ownTile(k, 1, 0, 'alb-own')).join('')}</div></div>
    ${tagBtn()}<div class="cp-acts cp-alb-go">${shareBtns('', T('แชร์รูป', 'Share'), ' disabled')}</div>`, 'is-alb is-own is-ny4');
  el._draw = () => ny4Shot(el._keys); el._keys = l.map((x) => x[0]); albMarks(el); albPaint(el, 380);
}
/* every card, or as many as go in: those picked stay, and the rest come from the look with the fewest there */
function ny4Full(el) {
  const ks = el._keys, l = nyAll().map((x) => [...x]), left = l.map((x) => x.filter((k) => !ks.includes(k)));
  while (ks.length < ALB_MAX && left.some((x) => x.length)) { const n = (i) => l[i].length - left[i].length, i = l.map((_, j) => j).filter((j) => left[j].length).sort((a, b) => n(a) - n(b))[0]; ks.push(left[i].shift()); }
  albMarks(el); albPaint(el);
}
async function ny4Shot(keys) {
  const { W, H } = NY4, at = NY4.at[keys.length], [bg, logo, ims, gds] = await Promise.all([loadImg(`/bg/frames/ny4-1-${T('th', 'en')}.webp`), loadImg(LOGO_URL), Promise.all(keys.map((k) => loadImg(cutOf(k)))), Promise.all(keys.map(loadGround)), fontsIn()]); if (!bg || ims.some((x) => !x) || gds.some((x) => !x)) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(bg, 0, 0, W, H); g.textBaseline = 'alphabetic';
  /* the heading is in the picture */
  setFont(g, `600 27px ${font3()}`); g.fillStyle = '#8a5a2b'; midText(g, new Set(keys.map((k) => parse(k).s)).size === 4 ? T('ครบทั้ง 4 ลาย  ·  2027', 'All four looks  ·  2027') : T('สวัสดีปีใหม่  ·  2027', 'Happy New Year  ·  2027'), W / 2, 220);
  keys.forEach((k, i) => { const [x, y, cw] = at[i], ch = cw * 1.42, m = X.member(parse(k).id) || { nick: '', nameTh: '' };
    g.save(); g.shadowColor = 'rgba(80,25,50,.5)'; g.shadowBlur = 26; g.shadowOffsetY = 10; rr(g, x + 2, y + 2, cw - 4, ch - 4, cw * .07); g.fillStyle = '#6a2547'; g.fill(); g.restore();
    g.save(); g.translate(x, y); paintCard(g, k, m, ims[i], cw, gds[i]); g.restore(); });
  if (logo) g.drawImage(logo, 62, H - 112, 130, 76); g.textAlign = 'left'; setFont(g, `700 31px ${font3()}`); g.fillStyle = '#fff'; g.fillText(TAG, W - 62 - wide(g, TAG), H - 76); setFont(g, `600 25px ${font3()}`); g.fillStyle = '#f8dfe2'; g.fillText('48thdb.com/cards', W - 62 - wide(g, '48thdb.com/cards'), H - 42);
  return pngOf(c, '48thdb-newyear.png');
}
const fontsIn = () => document.fonts ? Promise.all(['800', '700', '600'].map((w) => document.fonts.load(`${w} 64px ${font3()}`, 'AAกขที่'))).catch(() => {}) : null;
/* a name typed leaves only her cards in a grid of the reader's own */
function findOwn(el, q) {
  q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); el.querySelectorAll('.cp-own button, .cp-found.is-give button').forEach((b) => { const m = X.member(parse(b.dataset.k).id) || {}; b.hidden = !!v && !`${X.nick(m)} ${m.nameTh || ''}`.toLowerCase().includes(v); }); });
}
/* draws the picture for the cards now chosen; one asked for since makes an older one count for nothing */
function albPaint(el, wait = 60) {
  const my = el._seq = (el._seq || 0) + 1, pv = el.querySelector('.cp-alb-pv'), im = pv.querySelector('img'), go = { set disabled(v) { el.querySelectorAll('[data-cp="share-cards"], [data-cp="save-cards"]').forEach((x) => { x.disabled = v; }); } }, keys = [...el._keys];
  el._file = null; go.disabled = true; pv.querySelector('p').hidden = keys.length > 0; pv.classList.toggle('is-wait', keys.length > 0); if (!keys.length) { im.hidden = true; return; }
  setTimeout(async () => {
    if (el._seq !== my || !el.isConnected) return;
    const f = await (el._draw ? el._draw() : cardShot(keys, false, el._alb(keys.length))).catch(() => null); if (el._seq !== my || !el.isConnected) return;
    pv.classList.remove('is-wait'); if (!f) { X.toast(T('ทำรูปไม่สำเร็จ', "Couldn't make the picture")); return; }
    el._file = f; go.disabled = false; if (el._url) URL.revokeObjectURL(el._url); el._url = im.src = URL.createObjectURL(f); im.hidden = false;
  }, wait);
}
function albMarks(el) {
  el.querySelectorAll('.cp-alb-own .cp-found button').forEach((b) => { const i = el._keys.indexOf(b.dataset.k); b.classList.toggle('is-on', i >= 0); b.setAttribute('aria-pressed', i >= 0); b.querySelector('em').textContent = i >= 0 ? i + 1 : ''; });
  el.querySelector('.cp-alb-h span').textContent = T(`เลือกแล้ว ${el._keys.length} ใบ (ได้ไม่เกิน ${ALB_MAX})`, `${el._keys.length} picked (up to ${ALB_MAX})`); el.querySelector('[data-cp="alb-none"]').disabled = !el._keys.length;
  const all = el.querySelector('[data-cp="ny4-all"]'); if (all) all.disabled = el._keys.length >= Math.min(ALB_MAX, nyAll().flat().length);
}
function albHow(el, how) {
  el._how = how; el.classList.toggle('is-own', how === 'own'); el.querySelectorAll('[data-cp="alb-how"]').forEach((b) => b.classList.toggle('is-on', b.dataset.v === how));
  const box = el.querySelector('.cp-alb-own'), again = el.querySelector('[data-cp="alb-again"]'); box.hidden = how !== 'own'; if (again) again.hidden = how === 'own';
  if (how === 'own') { const g = box.querySelector('.cp-found'); if (!g.childElementCount) g.innerHTML = el._all.map((k) => ownTile(k, 1, 0, 'alb-own')).join(''); albMarks(el); return; }
  el._keys = albDraw(el._all); albPaint(el);
}
function albTap(el, k) {
  const i = el._keys.indexOf(k); if (i >= 0) el._keys.splice(i, 1); else if (el._keys.length < ALB_MAX) el._keys.push(k); else { X.toast(T(`เลือกได้ไม่เกิน ${ALB_MAX} ใบ เอาใบอื่นออกก่อน`, `Up to ${ALB_MAX}: take one out first`)); return; }
  albMarks(el); albPaint(el, 220);
}
/* what one card may be swapped for (the same rule as `fair` in worker/cards.js): like for like, or three for one a step apart */
const DEALS = { x: ['x', 'g'], g: ['g', 'h', 'x'], h: ['h', 'g', 'c'], c: ['c', 'h'], n: ['n'] }, STEP = { c: 0, h: 1, g: 2, x: 3, n: 0 };
/* a Center card is spoken of once one is out, or in the reader's own hands */
const anyCtr = () => ctrKeys().length > 0, deals = (f) => DEALS[f].filter((w) => w !== 'x' || anyCtr());
const three = (f, w) => STEP[w] > STEP[f] ? 'give' : STEP[w] < STEP[f] ? 'any' : '';
const lv = (f, n) => `<span class="cp-lv is-${f}"><b data-noloc>${FIN[f][1]} ${FIN[f][0]}</b> ${n}${T(' ใบ', '')}</span>`;
/* how many the other puts up when no card is named (`payOf` in worker/cards.js) */
const needOf = (give, any) => STEP[any] < STEP[parse(give[0]).f] ? 3 : 1;
const anyHtml = (f, n = 3, cls = '') => n < 2 ? `<div class="cp-mini ${cls}"><div class="cp-ghost">${FIN[f][1]}<small>${FIN[f][0]}<br>${T('ใบไหนก็ได้', 'any one')}</small></div></div>` : `<div class="cp-stack">${[0, 1, 2].map((i) => `<div class="cp-mini"><div class="cp-ghost">${i < 2 ? '' : `${FIN[f][1]}<small>${FIN[f][0]} 3${T(' ใบ', '')}</small>`}</div></div>`).join('')}</div>`;
const sideHtml = (ks, any, cls = '', n = 3) => any ? anyHtml(any, n, cls) : ks.length > 1 ? `<div class="cp-stack">${ks.map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}</div>` : ks.map((k) => `<div class="cp-mini ${cls}">${cardHtml(k)}</div>`).join('');
/* what became of the reader's swaps and gifts (the owner, 28 Dec 2026): theirs alone to see, the cards and when, never with whom. Asked for when the trades
   tab is drawn, and again when anything has changed; it lies under the offers, so nothing is pushed down as it comes. NEW: a friend took it since the last look */
let hist = null, histFor = null, histN = 6, histSeen = 0;
const histKey = () => '48thdb-card-hist:' + X.uid, histDay = (t) => new Date(t).toLocaleString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }) + (X.en ? '' : ' น.'), histWhen = (x) => (x.a ? T('ราว ', 'about ') : '') + histDay(x.at);
const HIST = { swap: ['แลกแล้ว', 'Traded'], gave: ['เพื่อนรับแล้ว', 'Gift taken'], got: ['ได้รับการ์ด', 'Received'], name: ['เปลี่ยนชื่อแมว', 'Cat renamed'], look: ['เปลี่ยนลายแมว', 'Cat’s new look'], off: ['ยกเลิกแล้ว', 'Cancelled'], end: ['หมดอายุ', 'Expired'] };
const histNames = (ks) => { const l = [...new Set([...ks].sort((a, b) => byHi(parse(a).f, parse(b).f)).map((k) => X.nick(X.member(parse(k).id) || {})))]; return `<span data-noloc>${esc(l.slice(0, 3).join(', '))}</span>${l.length > 3 ? T(` +${l.length - 3} คน`, ` +${l.length - 3}`) : ''}`; };
const histSide = (ks, any) => any ? `<span class="cp-lv">${lv(any)}</span>` : `<div class="cp-hs">${[...new Set(ks)].sort((a, b) => byLo(parse(a).f, parse(b).f)).slice(-3).map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}${ks.length > 1 ? `<i>${ks.length}</i>` : ''}</div>`;
function histRow(x, i) {
  const swap = !!(x.in && x.out) || x.any, done = !/^(off|end)$/.test(x.t), what = x.t === 'swap' ? `${T('ให้', 'Gave')} ${histNames(x.out)}<br>${T('ได้', 'Got')} ${histNames(x.in)}` : x.t === 'got' ? histNames(x.in) : histNames(x.out);
  return `<button type="button" class="cp-hr is-${x.t}" data-cp="hist" data-i="${i}"><div class="cp-hr-c">${histSide(x.out || x.in)}${swap && done ? `<span class="cp-hr-a" aria-hidden="true">→</span>${histSide(x.in)}` : ''}</div>
    <div class="cp-hr-t"><b>${T(...HIST[x.t])}${x.f && x.at > histSeen ? `<em>${T('ใหม่', 'NEW')}</em>` : ''}</b><span>${what}</span><small>${histWhen(x)}</small></div></button>`;
}
function histHtml() {
  const l = hist && hist.l;
  return `<div class="cp-hist-h"><h2>${T('ประวัติการแลก', 'Your trades')}</h2><span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you see this')}</span></div>${!hist ? `<p class="cp-hist-e">${T('กำลังโหลด…', 'Loading…')}</p>` : hist.err ? `<p class="cp-hist-e">${T('โหลดประวัติไม่ได้ ลองเปิดแท็บนี้ใหม่', "Couldn't load it: open this tab again")}</p>`
    : l.length ? `<div class="cp-hist-l">${l.slice(0, histN).map(histRow).join('')}</div>${l.length > histN ? `<button class="cp-btn is-quiet cp-hist-m" data-cp="hist-all">${T(`ดูเพิ่ม · เหลือ ${l.length - histN} รายการ`, `See more · ${l.length - histN} left`)}</button>` : ''}${l.slice(0, histN).some((x) => x.a) ? `<p class="cp-hint cp-hist-a">${T('รายการที่ขึ้นว่า "ราว" เกิดก่อนเว็บเริ่มจดประวัติ<br>เวลาจึงเป็นโดยประมาณ', 'Those marked "about" are from before the site kept a history,<br>so the time is close, not exact')}</p>` : ''}` : `<p class="cp-hist-e">${T('ยังไม่มีการแลกหรือให้การ์ด', 'No trades or gifts yet')}</p>`}`;
}
function histPaint() { const el = root && root.querySelector('.cp-hist'); if (el) el.innerHTML = histHtml(); }
async function histLoad() {
  if (view !== 'trade' || !me || histFor === me) return; const at = histFor = me, uid = X.uid;
  let r; try { r = await api('/trade/log'); } catch (e) { r = hist && !hist.err && hist.uid === uid ? hist : { err: 1 }; if (histFor === at) histFor = null; }
  if (X.uid !== uid) return; if (!hist || hist.uid !== uid) histSeen = Number(localStorage.getItem(histKey())) || 0;
  hist = { ...r, uid }; histPaint();
  if (hist.l && hist.l.length) try { localStorage.setItem(histKey(), hist.l[0].at); } catch (e) { /* no room: NEW shows once more */ }
}
function histOpen(x) {
  const part = (h, ks, any, n) => (ks && ks.length) || any ? `<h3 class="cp-step">${h}${ks && ks.length > 1 ? ` <small>${ks.length}${T(' ใบ', '')}</small>` : ''}</h3>${ks && ks.length ? pileHtml(ks) : `<p class="cp-hint">${lv(any, n)} ${T('ใบไหนก็ได้', 'of any kind')}</p>`}` : '', done = !/^(off|end)$/.test(x.t), gift = !x.in && !x.any;
  sheet(`<h2 class="cp-sh">${T(...HIST[x.t])}</h2><p class="cp-hint">${histWhen(x)}</p>
    ${x.t === 'got' ? part(T('ได้รับ', 'Received'), x.in) : x.t === 'name' || x.t === 'look' ? part(T('คืนเข้าคลังของเว็บ', "Put back in the site's lot"), x.out) : part(done ? T('ให้ไป', 'Given') : gift ? T('การ์ดที่จะให้ ยังอยู่กับคุณ', 'Still yours') : T('การ์ดของคุณ ยังอยู่กับคุณ', 'Yours, and still with you'), x.out) + part(done ? T('ได้มา', 'Received') : T('ที่ขอแลก', 'Asked for'), x.in, x.any, x.any ? needOf(x.out, x.any) : 0)}
    ${x.fee ? part(T('คืนกองกลางของเว็บ', "Put back in the site's lot"), x.fee) : ''}<div class="cp-acts"><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-hist');
}
/* how to check in at an event (the owner, 28 Dec 2026), from the pack's row: what to press, what comes of it, and the next event it can be done at.
   It never says how a photo is looked at (the owner's word): only to show the logo clearly */
function ckHow() {
  const nx = X.ckNext && X.ckNext(), li = (a, b) => `<li><b>${a}</b>${b ? `<span>${b}</span>` : ''}</li>`;
  sheet(`<h2 class="cp-sh">${T('วิธีเช็กอินหน้างาน', 'How to check in')}</h2>
    <ol class="cp-ckh">${li(T('เปิดหน้างานที่คุณไป', "Open the event's page"), T('จากหน้าแรกหรือปฏิทิน', 'From the home page or the calendar'))}
      ${li(`${T('กด', 'Press')} <i class="cp-ckh-b">📸 ${T('เช็กอิน', 'Check in')}</i>`, T('อยู่ข้างวันและเวลาของงาน', "Beside the event's date and time"))}
      ${li(T('ถ่ายรูปที่มีโลโก้วง', "Photograph the group's logo"), T('ป้ายงาน แบ็กดรอป หรือจอ ให้เห็นโลโก้ BNK48 หรือ CGM48 ชัด ๆ', 'On a sign, backdrop or screen, with BNK48 or CGM48 easy to see'))}
      ${li(T('กลับมาแกะซอง', 'Come back for your pack'), T('ซองเช็กอินจะรออยู่ในหน้านี้', 'It waits on this page'))}</ol>
    <div class="cp-ckh-g"><div><span>🎴</span><b>${T('การ์ด 1 ใบ', '1 card')}</b><small>${T('สุ่มทุกระดับ', 'Any level')}</small></div><div><span>🔖</span><b>${T('แสตมป์งาน', 'A stamp')}</b><small>${T('ในโปรไฟล์', 'On your profile')}</small></div><div><span>🍪</span><b>${T('ขนมแมว', 'Cat snacks')}</b><small>${T('ให้เหมียว', 'For your cat')}</small></div></div>
    ${nx ? `<button type="button" class="cp-ckh-n" data-cp="ck-ev" data-id="${esc(nx.id)}"><span><small>${nx.open ? T('เช็กอินได้ตอนนี้', 'Open for check-in now') : T('งานถัดไปที่เช็กอินได้', 'Next event to check in at')}</small><b>${esc(nx.title)}</b><small>${nx.open ? T('ถึง ', 'Until ') + histDay(nx.to) : nx.from ? T('เปิดให้กด ', 'Opens ') + histDay(nx.from) : new Date(nx.day).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short' }) + T(' · รอประกาศเวลา', ' · time to be announced')}</small></span><i aria-hidden="true">›</i></button>` : ''}
    <ul class="cp-ckh-f"><li>${T('กดได้ 1 ชั่วโมงครึ่งก่อนเริ่ม ถึงครึ่งชั่วโมงหลังจบ', 'Open from an hour and a half before the start to half an hour after the end')}</li><li>${T('ได้ซองวันละ 1 ซอง งานหลายวันเช็กอินได้ทุกวัน', 'One pack a day; an event of several days can be checked in at on each')}</li><li>${T('งานออนไลน์เช็กอินไม่ได้', 'Not for online events')}</li><li>${T('รูปใช้ตรวจแล้วลบทิ้ง ไม่เก็บและไม่แสดงบนเว็บ', 'Your photo is checked and thrown away: never kept or shown')}</li></ul>
    <div class="cp-acts"><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-ckh');
}
const RULES = () => `<dl class="cp-rules">${nySets().length ? `<div><dt>${lv('n', 1)}</dt><dd>${T('แลกกับ', 'for')} ${lv('n', 1)} <span class="cp-lv">${T('ลายไหนก็ได้ หรือให้เพื่อนฟรี', 'of any look, or as a gift')}</span></dd></div>` : ''}${anyCtr() ? `<div><dt>${lv('x', 1)}</dt><dd>${T('แลกกับ', 'for')} ${lv('x', 1)} ${T('หรือ', 'or')} ${lv('g', 3)} <span class="cp-lv">${T('หรือให้เพื่อนฟรี', 'or as a gift')}</span></dd></div>` : ''}<div><dt>${lv('g', 1)}</dt><dd>${T('แลกกับ', 'for')} ${lv('g', 1)} ${T('หรือ', 'or')} ${lv('h', 3)} <span class="cp-lv">${T('หรือให้เพื่อนฟรี', 'or as a gift')}</span></dd></div>
  <div><dt>${lv('h', 1)}</dt><dd>${T('แลกกับ', 'for')} ${lv('h', 1)} ${T('หรือ', 'or')} ${lv('c', 3)} <span class="cp-lv">${T('หรือให้เพื่อนฟรี', 'or as a gift')}</span></dd></div>
  <div><dt>${lv('c', 1)}</dt><dd>${T('แลกกับ', 'for')} ${lv('c', 1)} <span class="cp-lv">${T('หรือให้เพื่อนฟรี', 'or as a gift')}</span></dd></div></dl>`;
function drawTrades() {
  const offers = me.offers || [];
  return `${holdCard()}<div class="cp-cols is-trade"><aside class="cp-aside"><form class="cp-code"><label for="cp-code">${T('มีโค้ดจากเพื่อน?', 'Got a code from a friend?')}</label><div><input id="cp-code" type="text" placeholder="${T('ใส่โค้ด 8 ตัว', '8 characters')}" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="cp-btn">${T('ดูการ์ด', 'See it')}</button></div></form><section class="cp-give"><div><b>🎁 ${T('ให้การ์ดเพื่อน', 'Give cards to a friend')}</b><span>${T('เลือกหลายใบ ส่งในลิงก์เดียว', 'Pick many, send one link')}</span></div><button class="cp-btn" data-cp="gift">${T('เลือกการ์ด', 'Pick cards')}</button></section><section class="cp-tag"><h2>${T('หาคนแลก', 'Find someone to trade with')}</h2><b data-noloc>${TAG}</b><p>${T('ทำรูปการ์ดที่ตามหากับที่มีให้แลก แล้วโพสต์พร้อมแท็กนี้ <span class="cp-nw">แนบลิงก์แลกได้</span> <span class="cp-nw">ใครกดก่อนได้ก่อน</span>', 'Make a picture of what you want and what you have, and post it with this tag. You can add your trade link: the first to take it gets it.')}</p><button class="cp-btn cp-look-go" data-cp="look">${T('ทำรูปหาแลก', 'Make a trade picture')}</button><div><a class="cp-btn is-quiet" href="${TAG_URL}" target="_blank" rel="noopener">${T('ดูโพสต์ใน X', 'See posts on X')}</a><button class="cp-btn is-quiet" data-cp="tag">${T('คัดลอกแท็ก', 'Copy tag')}</button></div></section>${fairPlay()}${RULES()}<p class="cp-note is-top">${T('แตะการ์ดในอัลบั้มแล้วเลือก "แลก" ระบุใบที่อยากได้ หรือให้เพื่อนเลือกก็ได้ แล้วส่งโค้ดหรือลิงก์ให้เพื่อน ใช้ได้ครั้งเดียว ภายใน 7 วัน', 'Tap a card in your album and pick Trade: name the card you want or let your friend choose, then send the code or the link. One use, within 7 days.')}</p></aside><div class="cp-main">
    ${offers.length ? offers.map((o) => `<div class="cp-offer"><div class="cp-offer-row"><span>${T('ให้', 'Give')}</span>${sideHtml(o.want.length || o.any ? o.give : [...new Set(o.give)].sort((a, b) => byLo(parse(a).f, parse(b).f)).slice(-3))}
      ${o.want.length || o.any ? `<span>${T('แลกกับ', 'For')}</span>${sideHtml(o.want, o.any, '', o.any ? needOf(o.give, o.any) : 0)}` : `<span class="cp-gift">🎁 ${T('ให้ฟรี', 'A gift')}${o.give.length > 1 ? ` ${o.give.length}${T(' ใบ', ' cards')}` : ''}</span>`}</div>
      ${codeHtml(o.c)}<div class="cp-offer-go"><button class="cp-btn" data-cp="share" data-c="${o.c}" data-g="${o.want.length || o.any ? '' : o.give.length}">${T('ส่งลิงก์', 'Send link')}</button><button class="cp-btn is-quiet" data-cp="cancel" data-c="${o.c}">${T('ยกเลิก', 'Cancel')}</button></div></div>`).join('')
      : `<p class="cp-empty">${T('ยังไม่มีข้อเสนอที่เปิดอยู่', 'No open offers')}</p>`}<section class="cp-hist">${histHtml()}</section></div></div>`;
}

/* ---------- the card as a real thing (lib/three/card3d.js, the owner's word, 23 Dec 2026) ----------
 * Fetched only when a card is held up or a pack opened. A phone without WebGL, or one that loses it, keeps the CSS card. */
let _3d = null, _can = null;
const lib3d = () => _3d || (_3d = import('/lib/three/card3d.js?v=18').then((m) => { if (_can === null) _can = m.can3d(); return _can ? m : null; }).catch(() => { _3d = null; return null; }));   // raise v with every change to that file
const font3 = () => X.font || '"Noto Sans Thai", sans-serif';
function spec3(k) {
  const { id, f, s } = parse(k), m = X.member(id) || { nick: id, nameTh: '' }, d = (data && data.members[id]) || {}, set = setOf(k);
  return { id, f, look: (set && set.look) || 0, g: /^cgm/.test(id) ? 'cgm' : 'bnk', name: X.nick(m) || id, th: m.nameTh || '', facts: facts(id, m), series: cardLine(set),
    fin: `${FIN[f][1]} ${FIN[f][0]}`, cut: cutOf(k), page: !!(set && set.page), deep: set && set.deep && f !== 'x' ? { f: cutOf(k, '-f'), b: cutOf(k, '-b') } : null, photo: X.photo(m), rows: backRows(id, m), foot: `48thDb · ${cardLine(set)}`, font: font3() };
}

/* ---------- overlays ---------- */
function sheet(html, cls = '') {
  closeSheet();
  const el = document.createElement('div'); el.className = 'cp-ov ' + cls; el.innerHTML = `<div class="cp-dim" data-cp="close"></div><div class="cp-sheet">${html}</div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('is-on'));
  document.documentElement.classList.add('cp-locked');
  if (!/is-(pack|ch)\b/.test(cls)) pullShut(el);   // not a pack being opened, nor a game under way
  return el;
}
/* a sheet pulled down goes away (the owner, 27 Dec 2026): from the strip above it or its upper edge, or anywhere on it while it stands at its top. It follows the
   finger, and shuts on a long pull or a quick one; a short one lets it back. The screen's sides are left to the phone's own back swipe */
function pullShut(el) {
  const sh = el.querySelector('.cp-sheet'), dim = el.querySelector('.cp-dim'); let y0 = null, x0 = 0, on = false, d = 0, v = 0, at = 0;
  const free = (t, y) => { if (t === dim || y - sh.getBoundingClientRect().top < 32) return true; if (sh.scrollTop > 0 || t.closest('.cp-hold, input, textarea, select')) return false; for (let n = t; n && n !== sh; n = n.parentElement) if (n.scrollTop > 0) return false; return true; };
  const back = () => { on = false; y0 = null; el.classList.remove('is-pull'); sh.style.translate = dim.style.opacity = ''; };
  el.addEventListener('touchstart', (e) => { if (el._shut) return; const t = e.touches[0]; if (on) back(); y0 = e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 28 && free(e.target, t.clientY) ? t.clientY : null; x0 = t.clientX; d = v = 0; at = e.timeStamp; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return; const t = e.touches[0], dy = t.clientY - y0, dx = Math.abs(t.clientX - x0);
    if (!on) { if (Math.abs(dy) < 4 && dx < 4) return; if (dy <= 0 || dy < dx * 1.2 || !e.cancelable) { y0 = null; return; } on = true; el.classList.add('is-pull'); if (sh.contains(document.activeElement)) document.activeElement.blur(); }
    if (e.cancelable) e.preventDefault(); const n = Math.max(0, dy), dt = Math.max(1, e.timeStamp - at); v = v * .4 + (n - d) / dt * .6; d = n; at = e.timeStamp;
    sh.style.translate = `0 ${n}px`; dim.style.opacity = Math.max(0, 1 - n / sh.offsetHeight).toFixed(3);
  }, { passive: false });
  el.addEventListener('touchend', (e) => {
    if (!on) { y0 = null; return; } if (e.timeStamp - at > 90) v = 0;   // held still before letting go
    if (!(d > Math.min(150, sh.offsetHeight * .3) || (v > .5 && d > 24))) { back(); return; }
    el._shut = true; on = false; el.classList.remove('is-pull'); sh.style.opacity = 1; sh.style.translate = `0 ${el.offsetHeight - sh.offsetTop}px`; dim.style.opacity = 0;
    setTimeout(() => { if (el.isConnected) dim.click(); }, RM ? 0 : 230);
  });
  el.addEventListener('touchcancel', () => { if (on) back(); y0 = null; });
}
function closeSheet() { document.querySelectorAll('.cp-ov').forEach((o) => { if (o._gl) o._gl.stop(); [o._url, o._curl].forEach((u) => { if (u) URL.revokeObjectURL(u); }); o.remove(); }); document.documentElement.classList.remove('cp-locked'); }

/* a phone's keyboard lies over the foot of a sheet: while it is up, the sheet stands in what is left of the screen, the field at its top */
function kbFit(el, q) {
  const vv = window.visualViewport, sh = el.querySelector('.cp-sheet'); if (!vv || !matchMedia('(pointer: coarse)').matches) return;
  const full = el.offsetHeight, up = () => sh.scrollTo(0, sh.scrollTop + q.getBoundingClientRect().top - sh.getBoundingClientRect().top - 16);
  const fit = () => { if (!el.isConnected) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); return; } const on = document.activeElement === q && vv.height < full - 120, was = el.classList.contains('is-kb');
    el.classList.toggle('is-kb', on); el.style.padding = on ? `${vv.offsetTop}px 0 ${Math.max(0, full - vv.offsetTop - vv.height)}px` : ''; if (on && !was) { up(); setTimeout(() => { if (el.classList.contains('is-kb')) up(); }, 320); } };
  if (el._kb) el._kb(); el._kb = () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); q.addEventListener('blur', () => setTimeout(fit, 60));
}
/* a card locked (a reader's wish, the owner's word, 2 Jan 2027): one of it always stays, so a card kept for a badge is not swapped away by a slip. Doubles still go.
   Kept by the Worker (`packs.lk`), which holds to it too; a Worker from before it sends none, and nothing of this is shown. Never the 🔒 sign: that is the owner's own */
const canLock = () => !!(me && Array.isArray(me.packs.lk)), isLocked = (k) => canLock() && me.packs.lk.includes(k), heldOf = (k) => (me.offers || []).reduce((a, o) => a + o.give.filter((x) => x === k).length, 0);
const spare = (k) => (isLocked(k) ? Math.max(0, me.album[k] - 1 - heldOf(k)) : me.album[k] || 0);
const LOCK_IC = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"/><path d="${on ? 'M8 10.5V8a4 4 0 0 1 8 0v2.5' : 'M8 10.5V7.5a4 4 0 0 1 7.6-1.8'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const lockMark = (k) => (isLocked(k) ? `<span class="cp-lkm" role="img" aria-label="${T('ล็อกอยู่', 'Locked')}">${LOCK_IC(true)}</span>` : '');
const lockBtn = (k) => { const on = isLocked(k); return `<button class="cp-lkb${on ? ' is-on' : ''}" data-cp="lock" data-k="${esc(k)}" aria-pressed="${on}">${LOCK_IC(on)}<span>${on ? T('ล็อกอยู่', 'Locked') : T('ล็อก', 'Lock')}</span></button>`; };
const LOCK_SAY = () => T('ใบนี้ล็อกอยู่ แตะแม่กุญแจเพื่อปลดก่อน', 'This card is locked: tap the lock to let it go first');
/* how many are left out of a list to pick from, being locked */
const lockLine = (f) => { const n = canLock() ? me.packs.lk.filter((k) => me.album[k] && (!f || parse(k).f === f) && !spare(k)).length : 0; return n ? `<p class="cp-lkn">${LOCK_IC(true)}${T(`ล็อกไว้ ${n} ใบ ไม่แสดงตรงนี้`, `${n} locked card${n > 1 ? 's are' : ' is'} not shown`)}</p>` : ''; };
async function lockTap(b) {
  const k = b.dataset.k, on = !isLocked(k); b.disabled = true;
  try {
    const r = await api('/lock', { k, on }); me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges);
    document.querySelectorAll('.cp-slot').forEach((x) => { if (x.dataset.k !== k) return; const m = x.querySelector('.cp-lkm'); if (m) m.remove(); x.insertAdjacentHTML('beforeend', lockMark(k)); });
    const ov = b.closest('.cp-ov'); b.outerHTML = lockBtn(k); if (ov) { const nb = ov.querySelector('.cp-lkb'); nb.focus({ preventScroll: true }); ov.querySelectorAll('[data-cp="trade"], [data-cp="gift"]').forEach((x) => x.classList.toggle('is-lkd', on && !spare(k))); }
    X.toast(on ? (me.album[k] > 1 ? T('ล็อกแล้ว เก็บไว้ 1 ใบเสมอ ใบซ้ำยังแลกได้', 'Locked: one always stays, doubles can still go') : T('ล็อกแล้ว ใบนี้จะไม่ถูกแลกหรือให้ใคร', 'Locked: it will not be swapped or given')) : T('ปลดล็อกแล้ว', 'Unlocked'));
  } catch (e) { b.disabled = false; X.toast(e.message === 'offer' ? T('ใบนี้อยู่ในโค้ดที่เปิดอยู่ ยกเลิกโค้ดในแท็บแลกการ์ดก่อน', 'It is in an open code: cancel that in the Trades tab first') : e.message === 'many' ? T('ล็อกได้ไม่เกิน 500 แบบ', 'Up to 500 cards can be locked') : T('ล็อกไม่ได้ ลองใหม่อีกครั้ง', "Couldn't do it, try again")); }
}
/* what giving these away would take from the badges being collected, said where they are picked (the same day): a birth month, a generation or a team not whole yet */
async function warnLast(el, out) {
  const box = el.querySelector('.cp-last') || (() => { const p = document.createElement('p'); p.className = 'cp-last'; p.hidden = true; p.setAttribute('role', 'status'); el.querySelector('.cp-alb-go').prepend(p); return p; })(), key = out.join(); box._k = key;
  const m = out.length ? await badges() : null; if (box._k !== key) return; const left = { ...me.album }; out.forEach((k) => { left[k]--; });
  const C = badgeCtx(), l = m && m.hurts ? m.hurts(C, C.keys.filter((k) => left[k] > 0)) : []; box.hidden = !l.length;
  box.innerHTML = l.length ? `<b>${T('ตราที่กำลังเก็บจะลดลง', 'This sets back badges you are collecting')}</b>${l.slice(0, 2).map((x) => `<span>${esc(x.t)} <em>${x.a} → ${x.b}</em>/${x.of}</span>`).join('')}${l.length > 2 ? `<span>${T(`และอีก ${l.length - 2} ตรา`, `and ${l.length - 2} more`)}</span>` : ''}` : '';
}
function openCard(k) {
  const { id } = parse(k), n = me.album[k] || 0, nm = X.nick(X.member(id) || {});
  const el = sheet(`<button class="cp-x" data-cp="close" aria-label="${T('ปิด', 'Close')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <div class="cp-hold" role="button" tabindex="0" aria-label="${T('พลิกการ์ด', 'Turn the card over')} ${esc(nm)}"><div class="cp-big"><div class="cp-flip" data-cp="flip">${cardHtml(k)}${cardBack(id, k)}</div></div></div>
    <p class="cp-hint">${T('ลากเพื่อหมุน แตะเพื่อพลิก · มีอยู่', 'Drag to turn it, tap to flip · You have')} ${n}${T(' ใบ', '')}</p>
    <div class="cp-acts"><button class="cp-btn${isLocked(k) && !spare(k) ? ' is-lkd' : ''}" data-cp="trade" data-k="${k}">${T('แลกกับการ์ดอื่น', 'Trade it')}</button>
    <button class="cp-btn is-quiet${isLocked(k) && !spare(k) ? ' is-lkd' : ''}" data-cp="gift" data-k="${k}">${T('ให้เพื่อน', 'Gift it')}</button>
    <button class="cp-btn is-quiet" data-cp="send" data-k="${k}">${T('แชร์', 'Share')}</button>
    ${root ? `<button class="cp-btn is-quiet" data-cp="member" data-id="${id}">${T('ดูหน้าเมมเบอร์', 'Her page')}</button>` : `<button class="cp-btn is-quiet" data-cp="album">${T('ดูอัลบั้ม', 'The album')}</button>`}</div>
    ${Array.isArray(me.lot) ? `<div class="cp-acts is-own"><button class="cp-link" data-cp="back" data-k="${k}">🔒 ${T('คืนเข้าล็อต', 'Put it back in the lot')}</button></div>` : ''}`, `is-hold is-f-${parse(k).f}`);
  el._keys = [k]; el._own = true;
  el.appendChild(el.querySelector('.cp-x'));   // out of the sheet, whose translate would hold it in the middle of the screen
  if (canLock() && n) el.insertAdjacentHTML('beforeend', lockBtn(k));
  const hold = el.querySelector('.cp-hold'), css = el.querySelector('.cp-big'), box = el.querySelector('.cp-flip');
  tiltOn(box);
  hold.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (el._gl) el._gl.flip(); else box.classList.toggle('is-back'); });
  const back = () => { el._gl = null; el.classList.remove('is-3d'); css.hidden = false; };
  lib3d().then((m) => (m && el.isConnected ? m.mountCard(hold, { ...spec3(k), onLost: back }) : null)).then((g) => { if (!g) return; if (!el.isConnected) { g.stop(); return; } el._gl = g; css.hidden = true; el.classList.add('is-3d'); })
    .catch(() => { back(); });
}
/* the card held up, to share as a picture or as a clip of it turning (the owner, 27 Dec 2026). Both are made here, before the press: a phone
   opens its share menu only straight after a tap. The clip is made on the reader's own device and sent nowhere. */
const canSend = (f) => { try { return !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
function openSend(k, pre) {
  const el = sheet(`<button class="cp-ret" data-cp="card" data-k="${k}" aria-label="${T('กลับไปที่การ์ด', 'Back to the card')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <h2 class="cp-sh">${T('แชร์การ์ดใบนี้', 'Share this card')}</h2>
    <div class="cp-alb-pv is-wait"><img alt="${T('ตัวอย่างรูปที่จะแชร์', 'The picture to share')}" hidden><video muted loop playsinline ${RM ? 'controls' : 'autoplay'} hidden aria-label="${T('ตัวอย่างคลิปที่จะแชร์', 'The clip to share')}"></video><span class="cp-pv-t" aria-live="polite"></span></div>
    <div class="cp-sub">${[['pic', T('รูป', 'Picture')], ['clip', T('คลิป', 'Clip')]].map(([v, l]) => `<button class="${v === 'pic' ? 'is-on' : ''}" data-cp="send-as" data-v="${v}" aria-pressed="${v === 'pic'}">${l}</button>`).join('')}</div>
    ${tagBtn()}<div class="cp-acts cp-alb-go"></div>`, 'is-alb is-send');
  el.querySelector('video').muted = true; el._k = k; el._as = 'pic'; el._keys = [k]; el._own = true; if (pre) el._shot = pre; sendPaint(el);
  shotReady(el, el._keys, true).then((f) => { if (!el.isConnected) return; if (f) { el._file = f; el._url = el.querySelector('img').src = URL.createObjectURL(f); } else el._noPic = true; sendPaint(el); return sendClip(el); });
}
async function sendClip(el) {
  try {
    const m = await lib3d(); if (!el.isConnected) return; if (!m || !m.canClip()) throw new Error('none');
    const at = await cardShot(el._keys, true, null, true); let was = -1;
    const c = await m.clipCard(spec3(el._k), { ...at, live: () => el.isConnected, step: (x) => { const p = Math.floor(x * 100); if (p !== was) { was = p; el._pc = p; if (el._as === 'clip') sendSay(el); } } });
    at.bg.width = at.bg.height = 0; if (!el.isConnected) return; el._clip = new File([c.blob], `48thdb-card.${c.ext}`, { type: c.blob.type }); el._curl = el.querySelector('video').src = URL.createObjectURL(c.blob);
  } catch (e) { if (!el.isConnected) return; el._noClip = true; }
  sendPaint(el);
}
function sendSay(el) {
  const clip = el._as === 'clip', got = clip ? el._clip : el._file, no = clip ? el._noClip : el._noPic;
  el.querySelector('.cp-pv-t').textContent = got ? '' : no ? (clip ? T('เครื่องนี้ทำคลิปไม่ได้ แชร์เป็นรูปแทนได้', "This device can't make the clip. The picture works.") : T('ทำรูปไม่สำเร็จ', "Couldn't make the picture")) : clip ? `${T('กำลังทำคลิป', 'Making the clip')} ${el._pc || 0}%` : T('กำลังทำรูป', 'Making the picture');
}
function sendPaint(el) {
  const clip = el._as === 'clip', got = clip ? el._clip : el._file, v = el.querySelector('video'), copy = canCopy(), off = got ? '' : ' disabled';
  v.hidden = !(clip && got); el.querySelector('img').hidden = !el._file || !v.hidden; el.querySelector('.cp-alb-pv').classList.toggle('is-wait', !got); if (v.hidden) v.pause(); else if (!RM) v.play().catch(() => {});
  el.querySelectorAll('[data-cp="send-as"]').forEach((b) => { const on = b.dataset.v === el._as; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
  const btn = (a, l, q) => `<button class="cp-btn${q ? ' is-quiet' : ''}" data-cp="${a}"${off}>${l}</button>`, send = got && canSend(got);
  el.querySelector('.cp-acts').innerHTML = copy ? `${clip ? btn('send-save', T('บันทึกคลิป', 'Save clip')) : btn('share-cards', T('คัดลอกรูป', 'Copy picture')) + btn('send-save', T('บันทึกรูป', 'Save'), 1)}${send ? btn('send-go', T('แชร์', 'Share'), 1) : ''}`
    : btn('send-go', clip ? T('แชร์คลิป', 'Share the clip') : T('แชร์รูป', 'Share the picture'));
  sendSay(el);
}
async function sendGo(el) {
  const f = el._as === 'clip' ? el._clip : el._file; if (!f) return;
  try { if (canSend(f)) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  saveShot(f);
}
/* the owner's own cards may go back where they came from, to be drawn by someone else (their word, 26 Dec 2026) */
function askBack(k) {
  const { id } = parse(k), n = me.album[k] || 0, f = parse(k).f;
  sheet(`<h2 class="cp-sh">${T('คืนการ์ดเข้าล็อตไหม?', 'Put it back in the lot?')}</h2><div class="cp-offer-row is-center"><div class="cp-mini is-l">${cardHtml(k)}</div></div>
    <p class="cp-hint"><span data-noloc>${esc(X.nick(X.member(id) || {}))} · ${FIN[f][0]} · ${esc(setName(setOf(k)))}</span><br>${T('การ์ดจะออกจากอัลบั้มของคุณ และคนอื่นสุ่มเจอได้อีก', 'It leaves your album, and anyone may draw it again.')}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="back-go" data-k="${k}" data-n="1">${n > 1 ? T('คืน 1 ใบ', 'Put 1 back') : T('คืนเลย', 'Put it back')}</button>${n > 1 ? `<button class="cp-btn is-quiet" data-cp="back-go" data-k="${k}" data-n="${n}">${T(`คืนทั้ง ${n} ใบ`, `All ${n}`)}</button>` : ''}
      <button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`);
}
async function putBack(b) {
  document.querySelectorAll('[data-cp="back-go"]').forEach((x) => { x.disabled = true; });
  try { const r = await api('/return', { k: b.dataset.k, n: +b.dataset.n }); me.album = r.album; me.lot = r.lot; if (r.ny) me.ny = r.ny; me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); closeSheet(); draw(); X.toast(T(`คืนเข้าล็อตแล้ว ${r.n} ใบ`, `${r.n} put back`)); }
  catch (e) { document.querySelectorAll('[data-cp="back-go"]').forEach((x) => { x.disabled = false; }); X.toast(e.message === 'locked' ? LOCK_SAY() : e.message === 'offer' ? T('การ์ดนี้อยู่ในข้อเสนอแลก ยกเลิกข้อเสนอก่อน', 'It is in an open offer: cancel that first') : T('คืนไม่ได้ ลองใหม่อีกครั้ง', "Couldn't put it back, try again")); }
}
function tiltOn(box) {
  if (!box || RM) return;
  box.addEventListener('pointermove', (e) => {
    const r = box.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    box.style.setProperty('--ry', ((px - .5) * 22).toFixed(1) + 'deg'); box.style.setProperty('--rx', (-(py - .5) * 22).toFixed(1) + 'deg');
    box.style.setProperty('--hx', (px * 100).toFixed(0) + '%'); box.style.setProperty('--hy', (py * 100).toFixed(0) + '%');
  });
  box.addEventListener('pointerleave', () => { box.style.setProperty('--rx', '0deg'); box.style.setProperty('--ry', '0deg'); });
}

/* whose card, and from which single, in one go (the owner, 26 Dec 2026: no choosing a set first): a name typed, or a face tapped, brings up
   every card of hers from every set, in the level wanted. A single's name works too, alone or beside hers ("janry pony") */
const folk = () => { const os = X.oshi(), ids = [...new Set(mySets().flatMap((x) => x.members))]; return [...ids.filter((id) => os.includes(id)), ...ids.filter((id) => !os.includes(id))]; };
function findCards(v, who, f, not) {
  const ws = v.toLowerCase().split(/\s+/).filter(Boolean), out = []; if (!ws.length && !who) return out;
  (f === 'n' ? nySets() : mySets()).forEach((x, n) => { const sn = `${x.name} ${x.en || ''}`.toLowerCase(); (f === 'x' ? ctrOut(x) ? x.x || [] : [] : x.members).forEach((id) => {
    if (`${x.id}:${id}:${f}` === not) return; if (!ws.length) { if (id === who) out.push([0, n, x.id, id]); return; }
    const m = X.member(id) || {}, a = X.nick(m).toLowerCase(), b = (m.nameTh || '').toLowerCase(); let r = 0;
    for (const w of ws) { const q = a === w || b === w ? 0 : a.startsWith(w) || b.startsWith(w) ? 1 : a.includes(w) || b.includes(w) ? 2 : sn.includes(w) ? 3 : 9; if (q === 9) return; r += q; }
    out.push([r, n, x.id, id]); }); });
  return out.sort((a, b) => a[0] - b[0] || (a[3] === b[3] ? a[1] - b[1] : 0)).map((x) => `${x[2]}:${x[3]}`);
}
function wantList(el) {
  const f = el.dataset.f, q = el.querySelector('.cp-find'), v = q.value.trim(), box = el.querySelector('.cp-found'), l = findCards(v, el._who, f, el._k), who = el.querySelector('.cp-who');
  who.hidden = !!v; who.querySelectorAll('button').forEach((b) => { b.classList.toggle('is-on', b.dataset.id === el._who); b.hidden = f === 'x' && !mySets().some((x) => ctrOut(x) && (x.x || []).includes(b.dataset.id)); });
  box.innerHTML = l.slice(0, 60).map((c) => { const on = el._want ? el._want.includes(`${c}:${f}`) : c === el._w; return `<button data-cp="want" data-v="${esc(c)}" aria-pressed="${on}" class="${on ? 'is-on' : ''}">${cardHtml(`${c}:${f}`)}<small data-noloc>${esc(setName(setOf(c)))}</small></button>`; }).join('')
    || `<p class="cp-hint">${v ? T('ไม่พบการ์ดชื่อนี้', 'No card by that name') : T('พิมพ์ชื่อ หรือแตะเมมเบอร์ แล้วการ์ดทุกชุดของคนนั้นจะขึ้นให้เลือก', 'Type a name or tap a member to see her cards from every set')}</p>`;
}
/* the reader's own cards of one finish, to put up three of them: the ones held more than once first. `less` is a card already in */
const ownCount = (f) => Object.keys(me.album).reduce((a, k) => a + (parse(k).f === f ? spare(k) : 0), 0);
function ownHtml(f, less) {
  const l = Object.keys(me.album).map((k) => [k, spare(k) - (k === less ? 1 : 0)]).filter(([k, n]) => n > 0 && parse(k).f === f).sort((a, b) => b[1] - a[1]);
  return `<div class="cp-own">${l.map(([k, n]) => ownTile(k, n)).join('')}</div>${lockLine(f)}`;
}
/* a tap puts one more of that card in, and past the last of them (or a full hand) takes it out again */
function ownTap(ov, b) {
  const k = b.dataset.k, l = ov._pick, n = l.filter((x) => x === k).length;
  if (ov._room === 1) ov._pick = n ? [] : [k]; else if (n && (n >= +b.dataset.n || l.length >= ov._room)) ov._pick = l.filter((x) => x !== k); else if (l.length < ov._room) l.push(k); else { if (ov._give) X.toast(T(`ลิงก์ละไม่เกิน ${ov._room} ใบ เอาใบอื่นออกก่อน`, `Up to ${ov._room} in a link: take one out first`)); return; }
  ownMarks(ov);
}
function ownMarks(ov) {
  ov.querySelectorAll('[data-cp="own"]').forEach((x) => { const c = ov._pick.filter((y) => y === x.dataset.k).length; x.classList.toggle('is-on', c > 0); x.setAttribute('aria-pressed', c > 0); x.querySelector('em').textContent = c && ov._give && +x.dataset.n > 1 ? `${c}/${x.dataset.n}` : c > 1 ? c : c ? '✓' : ''; });
}
/* trade: the card to give, then what is wanted for it: one like it, one a step up for three, or any three a step down */
function openTrade(k) {
  const f = parse(k).f;
  const el = sheet(`<h2 class="cp-sh">${T('แลกการ์ดใบนี้', 'Trade this card')}</h2><div class="cp-offer-row is-center cp-swap"></div>
    <div class="cp-fins">${deals(f).map((w) => `<button data-cp="wfin" data-f="${w}">${FIN[w][1]} ${FIN[w][0]} ${three(f, w) === 'any' ? 3 : 1}${T(' ใบ', '')}</button>`).join('')}</div><div class="cp-swap-b"></div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn" data-cp="mktrade" disabled>${T('สร้างโค้ดแลก', 'Make the code')}</button></div>`, 'is-trade is-make');
  el._k = k; el._w = ''; el._who = X.oshi().find((id) => folk().includes(id)) || ''; tradeFor(el, f);
}
function tradeFor(el, w) {
  const k = el._k, f = parse(k).f, how = three(f, w), have = ownCount(f), typed = (el.querySelector('.cp-find') || {}).value || '';
  el.dataset.f = w; el._how = how; el._pick = []; el._room = how === 'give' ? 2 : 0; el._short = how === 'give' && have < 3; el.classList.toggle('is-give', how === 'give' && !el._short); el.classList.toggle('is-bare', how === 'any' || el._short || !!el._open); if (`${el._w}:${w}` === k) el._w = '';
  el.querySelectorAll('[data-cp="wfin"]').forEach((x) => x.classList.toggle('is-on', x.dataset.f === w));
  el.querySelector('.cp-swap-b').innerHTML = how === 'any' ? `<p class="cp-hint">${T(`เพื่อนเลือก ${FIN[w][0]} ใบไหนก็ได้ของเขา 3 ใบมาแลก`, `Your friend picks any three of their ${FIN[w][0]} cards`)}</p>`
    : el._short ? `<p class="cp-hint">${T(`ต้องใช้ ${FIN[f][0]} 3 ใบ ตอนนี้คุณมี ${have} ใบ`, `It takes three ${FIN[f][0]} cards: you have ${have}`)}</p>`
    : `${how === 'give' ? `<p class="cp-step">${T(`เลือก ${FIN[f][0]} ของคุณเพิ่มอีก 2 ใบ`, `Pick two more of your ${FIN[f][0]} cards`)}</p>${ownHtml(f, k)}` : ''}<div class="cp-sub cp-open">${[['', T('ระบุการ์ด', 'Name a card')], ['1', T('ให้เพื่อนเลือก', 'Friend chooses')]].map(([v, l]) => `<button class="${!!v === !!el._open ? 'is-on' : ''}" data-cp="wopen" data-v="${v}">${l}</button>`).join('')}</div>
    ${el._open ? `<p class="cp-hint">${T(`เพื่อนเลือก ${FIN[w][0]} ใบไหนก็ได้ของเขามาแลก 1 ใบ<br>พอเพื่อนกดตกลง การ์ดจะสลับกันทันที`, `Your friend picks any one of their ${FIN[w][0]} cards.<br>The cards change hands as soon as they agree.`)}</p>` : `<p class="cp-step">${T(`อยากได้ ${FIN[w][0]} ของใคร`, `Whose ${FIN[w][0]} do you want?`)}</p>
    <input class="cp-find" type="search" placeholder="${T('พิมพ์ชื่อเมมเบอร์', 'Type a name')}" value="${esc(typed)}" autocomplete="off" autocorrect="off" enterkeyhint="search">
    <div class="cp-who">${folk().map((id) => { const m = X.member(id) || {}; return `<button data-cp="who" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" loading="lazy"><span data-noloc>${esc(X.nick(m))}</span></button>`; }).join('')}</div><div class="cp-found"></div>`}`;
  const q = el.querySelector('.cp-find'); if (q) { q.addEventListener('input', () => wantList(el)); kbFit(el, q); wantList(el); }
  tradeRow(el);
}
/* the two sides as they stand, and the button once both are whole */
function tradeRow(el) {
  const w = el.dataset.f, how = el._how, q = (ch) => `<div class="cp-mini"><div class="cp-ghost">${ch}</div></div>`, want = el._w ? `${el._w}:${w}` : '';
  const give = [el._k, ...el._pick], f = parse(el._k).f;
  el.querySelector('.cp-swap').innerHTML = `${how === 'give' ? `<div class="cp-stack">${[0, 1, 2].map((i) => give[i] ? `<div class="cp-mini">${cardHtml(give[i])}</div>` : q(i < 2 ? '' : FIN[f][1])).join('')}</div>` : sideHtml(give)}<span>→</span>${how === 'any' || el._open ? anyHtml(w, how === 'any' ? 3 : 1) : want ? sideHtml([want]) : q('?')}`;
  el._offer = how === 'any' || el._open ? { give, want: [], any: w } : { give, want: [want] };
  warnLast(el, give); el.querySelector('[data-cp="mktrade"]').disabled = !(how === 'any' || ((want || el._open) && give.length === (how === 'give' ? 3 : 1)));
}
/* one of the reader's own cards to pick, as the card itself */
const ownTile = (x, n, held, act = 'own') => `<button data-cp="${act}" data-k="${esc(x)}" data-n="${n}" data-held="${held || 0}" aria-pressed="false"><span class="cp-gw">${cardHtml(x)}${n > 1 ? `<span class="cp-n">×${n}</span>` : ''}<em></em></span><small data-noloc>${esc(setName(setOf(x)))}</small></button>`;
/* ---------- a picture to find a swap with (the owner, 27 Dec 2026) ----------
 * What is looked for on one side, what there is to swap on the other, up to six each, with the tag on it. The reader's doubles are put in
 * to begin with; what they look for is remembered on the device. Nothing is sent anywhere, and no name is on it. */
const LOOK_MAX = 6, LOOK_AT = '48thdb-card-look';
function openLook() {
  const held = {}, sets = new Set([...mySets(), ...nySets()].map((x) => x.id)); (me.offers || []).forEach((o) => o.give.forEach((x) => { held[x] = (held[x] || 0) + 1; }));
  const own = Object.entries(me.album).map(([x, n]) => [x, n - (held[x] || 0) - isLocked(x)]).filter(([, n]) => n > 0).sort((a, b) => (b[1] > 1) - (a[1] > 1) || byHi(parse(a[0]).f, parse(b[0]).f));
  let kept = []; try { kept = JSON.parse(localStorage.getItem(LOOK_AT) || '[]'); } catch (e) { /* nothing remembered */ }
  const el = sheet(`<h2 class="cp-sh">${T('รูปหาแลก', 'Trade picture')}</h2>
    <div class="cp-alb-pv"><img alt="${T('ตัวอย่างรูปที่จะแชร์', 'The picture to share')}" hidden><p>${T('เลือกการ์ดที่ตามหา หรือการ์ดที่มีให้แลก', 'Pick the cards you want, or the ones you have to swap')}</p></div>
    ${tagBtn()}<div class="cp-look-b"><div class="cp-sub cp-look-t">${['want', 'have'].map((k) => `<button data-cp="look-t" data-v="${k}"></button>`).join('')}</div><div class="cp-look-on"></div><div class="cp-look-p"></div></div>
    <div class="cp-acts cp-alb-go">${shareBtns('', T('แชร์รูป', 'Share'), ' disabled')}</div>`, 'is-trade is-look');
  el._own = false; el._cards = own; el.dataset.f = 'c'; el._who = X.oshi().find((id) => folk().includes(id)) || '';
  el._want = (Array.isArray(kept) ? kept : []).filter((k) => { const s = setOf(String(k)), p = parse(String(k)); return s && sets.has(s.id) && s.members.includes(p.id) && FIN[p.f] && (p.f === 'n') === !!s.look && (p.f !== 'x' || (ctrOut(s) && (s.x || []).includes(p.id))); }).slice(0, LOOK_MAX);
  el._have = own.filter(([, n]) => n > 1).map(([x]) => x).slice(0, LOOK_MAX);
  el._draw = () => lookShot(el._want, el._have); lookTab(el, 'want'); lookRow(el, 380);
}
function lookTab(el, tab) {
  el._tab = tab; const box = el.querySelector('.cp-look-p');
  if (tab === 'want') { box.innerHTML = `<div class="cp-fins">${[...(anyCtr() ? LO : 'chg'), ...(nySets().length ? 'n' : '')].map((f) => `<button data-cp="look-f" data-f="${f}">${FIN[f][1]} ${FIN[f][0]}</button>`).join('')}</div>
    <input class="cp-find" type="search" placeholder="${T('พิมพ์ชื่อเมมเบอร์', 'Type a name')}" autocomplete="off" autocorrect="off" enterkeyhint="search">
    <div class="cp-look-l"><div class="cp-who">${folk().map((id) => { const m = X.member(id) || {}; return `<button data-cp="who" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" loading="lazy"><span data-noloc>${esc(X.nick(m))}</span></button>`; }).join('')}</div><div class="cp-found"></div></div>`; lookFin(el, el.dataset.f); }
  else box.innerHTML = el._cards.length ? `${el._cards.length > 12 ? `<input class="cp-find" type="search" placeholder="${T('ค้นชื่อเมมเบอร์', 'Find a member')}" autocomplete="off" autocorrect="off">` : ''}<div class="cp-found is-give">${el._cards.map(([x, n]) => ownTile(x, n)).join('')}</div>` : `<p class="cp-hint">${T('ยังไม่มีการ์ดให้แลกตอนนี้', 'No cards to swap right now')}</p>`;
  const q = box.querySelector('.cp-find'); if (q) { kbFit(el, q); if (tab === 'want') q.addEventListener('input', () => wantList(el)); else findOwn(el, q); }
  lookMarks(el);
}
function lookFin(el, f) { el.dataset.f = f; el.querySelectorAll('[data-cp="look-f"]').forEach((b) => { const on = b.dataset.f === f; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); wantList(el); }
function lookMarks(el) {
  const l = el['_' + el._tab];
  el.querySelectorAll('[data-cp="look-t"]').forEach((b) => { const k = b.dataset.v, n = el['_' + k].length, on = k === el._tab; b.textContent = `${k === 'want' ? T('ตามหา', 'Looking for') : T('มีให้แลก', 'Have to swap')}${n ? ` ${n}` : ''}`; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
  el.querySelectorAll('.cp-look-p [data-cp="want"], .cp-look-p [data-cp="own"]').forEach((b) => { const on = l.includes(b.dataset.k || `${b.dataset.v}:${el.dataset.f}`), em = b.querySelector('em'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); if (em) em.textContent = on ? '✓' : ''; });
  el.querySelector('.cp-look-on').innerHTML = l.map((k) => { const { id, f } = parse(k), m = X.member(id) || {}; return `<button data-cp="look-x" data-k="${esc(k)}" aria-label="${T('เอาออก', 'Take out')} ${esc(X.nick(m))} ${FIN[f][0]}">${cardHtml(k)}<i aria-hidden="true">✕</i></button>`; }).join('');
}
function lookTap(el, k) {
  const l = el['_' + el._tab], i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else if (l.length < LOOK_MAX) l.push(k); else { X.toast(T(`ใส่ได้ฝั่งละ ${LOOK_MAX} ใบ เอาใบอื่นออกก่อน`, `Up to ${LOOK_MAX} a side: take one out first`)); return; }
  if (el._tab === 'want') try { localStorage.setItem(LOOK_AT, JSON.stringify(l)); } catch (e) { /* kept for this visit only */ }
  lookMarks(el); lookRow(el, 220);
}
const lookRow = (el, wait) => { el._keys = [...el._want, ...el._have]; albPaint(el, wait); };
/* the picture: the two sides next to each other, or the one there is across the whole width; the single's name under every card */
async function lookShot(want, have) {
  const W = 1080, CAP = 64, sides = [['want', want], ['have', have]].filter((x) => x[1].length), two = sides.length > 1, pw = two ? 482 : 992;
  const fit = (n) => { const cols = two ? (n > 2 ? 2 : 1) : n > 4 ? 3 : n === 4 ? 2 : n, cw = two ? { 1: 380, 2: 290 }[n] || 212 : { 1: 480, 2: 400, 4: 300 }[n] || 300; return { cols, cw, ch: cw * 1.42, rows: Math.ceil(n / cols) }; };
  const tall = (n) => { const q = fit(n); return q.rows * (q.ch + CAP) + (q.rows - 1) * 16; }, ph = 108 + Math.max(...sides.map((x) => tall(x[1].length))) + 18, H = Math.max(1350, Math.round(ph + 236 + 186));
  /* a side with few cards has them larger, up to the height the other side needs */
  const grow = (n) => { const q = fit(n); if (q.cols > 1 || !two) return q; const cw = Math.max(q.cw, Math.min(420, ((ph - 126 - (q.rows - 1) * 16) / q.rows - CAP) / 1.42)); return { ...q, cw, ch: cw * 1.42 }; };
  const all = [...want, ...have], ms = all.map((k) => X.member(parse(k).id) || { nick: parse(k).id, nameTh: '' });
  const [{ bg: c }, ims, gds] = await Promise.all([cardShot([], false, { h: H, head: T('มาแลกการ์ดกัน', "Let's Trade Cards"), sub: T('ทักมาได้เลย', 'Message me') }, true), Promise.all(all.map((k, i) => loadImg(cutOf(k) || X.photo(ms[i])))), Promise.all(all.map((k) => (cutOf(k) ? loadGround(k) : null)))]);
  const g = c.getContext('2d'), top = 236 + (H - 236 - 186 - ph) / 2; let i = 0;
  sides.forEach(([kind, l], y) => {
    const x0 = 44 + y * (pw + 28), q = grow(l.length), gap = 14, h = q.rows * (q.ch + CAP) + (q.rows - 1) * 16, mint = kind === 'have';
    g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, x0, top, pw, ph, 40); g.fill(); g.strokeStyle = mint ? 'rgba(140,232,216,.45)' : 'rgba(255,160,196,.45)'; g.lineWidth = 2; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = mint ? '#a5efe2' : '#ffb3cd'; const t = mint ? T('มีให้แลก', 'Have') : T('ตามหา', 'Looking for'); fitText(g, t, pw - 90, 52, 800); midText(g, t, x0 + pw / 2, top + 72);
    l.forEach((k, j) => { const r = Math.floor(j / q.cols), in_ = Math.min(q.cols, l.length - r * q.cols), wd = in_ * q.cw + (in_ - 1) * gap, x = x0 + (pw - wd) / 2 + (j % q.cols) * (q.cw + gap), cy = top + 108 + (ph - 126 - h) / 2 + r * (q.ch + CAP + 16);
      g.save(); g.translate(x, cy); paintCard(g, k, ms[i], ims[i], q.cw, gds[i]); g.restore();
      /* the single, in two lines when it is long */
      const nm = setName(setOf(k)); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,255,255,.88)'; g.font = `600 22px ${font3()}`;
      let ls = [nm]; if (wide(g, nm) > q.cw + 6 && nm.includes(' ')) { const ws = nm.split(' '), cut = ws.map((_, z) => [ws.slice(0, z).join(' '), ws.slice(z).join(' ')]).slice(1).sort((a, b) => Math.max(...a.map((v) => wide(g, v))) - Math.max(...b.map((v) => wide(g, v)))); ls = cut[0]; }
      const long = ls.reduce((a, b) => (wide(g, a) > wide(g, b) ? a : b)); fitText(g, long, q.cw + 6, 22, 600); ls.forEach((v, z) => midText(g, v, x + q.cw / 2, cy + q.ch + 30 + z * 25)); i++; });
  });
  if (two) { const x = W / 2, y = top + 56; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.strokeStyle = '#E4457E'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); [[1, -8], [-1, 8]].forEach(([d, v]) => { g.moveTo(x - 15 * d, y + v); g.lineTo(x + 15 * d, y + v); g.moveTo(x + 7 * d, y + v - 8); g.lineTo(x + 15 * d, y + v); g.lineTo(x + 7 * d, y + v + 8); }); g.stroke(); }
  return pngOf(c, '48thdb-trade.png');
}
/* cards for a friend, as many as one likes and of any finish, all in one link (the owner, 27 Dec 2026, from a reader's wish). What is already in
   an open offer is not shown: a link whose card has gone elsewhere would not open */
const GIVE_MAX = 500, GET_FREE = 10;   // the same in worker/cards.js
/* an account takes ten cards for nothing a week, so a link holds no more (the owner, 27 Dec 2026: over thirty accounts had been made to feed one). The owner's own links are outside it */
const giveMax = () => (me.lot ? GIVE_MAX : GET_FREE);
function openGive(k) {
  const held = {}; (me.offers || []).forEach((o) => o.give.forEach((x) => { held[x] = (held[x] || 0) + 1; }));
  const l = Object.entries(me.album).map(([x, n]) => [x, n - (held[x] || 0) - isLocked(x)]).filter(([, n]) => n > 0).sort((a, b) => (b[0] === k) - (a[0] === k) || b[1] - a[1] || byLo(parse(a[0]).f, parse(b[0]).f));
  const total = l.reduce((a, [, n]) => a + n, 0), fs = [...LO, 'n'].filter((f) => l.some(([x]) => parse(x).f === f)), dup = l.some(([x]) => me.album[x] - (held[x] || 0) > 1);
  const el = sheet(`<h2 class="cp-sh">${T('ให้การ์ดเพื่อน', 'Give cards to a friend')}</h2>
    <p class="cp-hint">${total ? me.lot ? T('เลือกกี่ใบก็ได้ ส่งไปในลิงก์เดียว<br>แตะซ้ำถ้าอยากให้ใบเดิมหลายใบ', 'Pick as many as you like: one link carries them all.<br>Tap again to add another copy.') : T(`ลิงก์ละไม่เกิน ${GET_FREE} ใบ แตะซ้ำถ้าอยากให้ใบเดิมหลายใบ<br>แต่ละคนรับการ์ดฟรีได้สัปดาห์ละ ${GET_FREE} ใบ<br>ถ้าเพื่อนรับครบแล้ว ให้ใช้การแลกแทน`, `Up to ${GET_FREE} in a link. Tap again to add another copy.<br>Each person can take ${GET_FREE} free cards a week.<br>Past that, swap with them instead.`) : T('ยังไม่มีการ์ดที่ให้ได้ตอนนี้', 'No cards to give right now')}</p>
    ${fs.length > 1 ? `<div class="cp-sub cp-give-f">${['', ...fs].map((f) => `<button data-cp="give-f" data-f="${f}">${f ? `${FIN[f][1]} ${FIN[f][0]}` : T('ทั้งหมด', 'All')}</button>`).join('')}</div>` : ''}
    ${l.length > 12 ? `<input class="cp-find" type="search" placeholder="${T('ค้นชื่อเมมเบอร์', 'Find a member')}" autocomplete="off" autocorrect="off">` : ''}
    <div class="cp-alb-h cp-give-h"><span aria-live="polite"></span>${dup ? `<button class="cp-link" data-cp="give-dup">${T('เลือกใบซ้ำทั้งหมด', 'All my doubles')}</button>` : ''}<button class="cp-link" data-cp="give-none">${T('ล้างที่เลือก', 'Clear')}</button></div>
    <div class="cp-found is-give">${l.map(([x, n]) => ownTile(x, n, (held[x] || 0) + isLocked(x))).join('')}</div>${lockLine()}
    <div class="cp-acts cp-alb-go"><button class="cp-btn is-big" data-cp="give-go" disabled></button></div>`, 'is-trade is-give-many');
  el._give = true; el._room = giveMax(); el._f = ''; el._pick = l.some(([x]) => x === k) ? [k] : [];
  const q = el.querySelector('.cp-find'); if (q) { kbFit(el, q); q.addEventListener('input', () => giveShow(el)); }
  giveShow(el); ownMarks(el); giveRow(el);
}
/* the cards on show: of the finish picked above, and of the name typed. What was picked stays picked */
function giveShow(el) {
  const q = el.querySelector('.cp-find'), v = q ? q.value.trim().toLowerCase() : '';
  el.querySelectorAll('.cp-give-f button').forEach((b) => { const on = b.dataset.f === el._f; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
  el.querySelectorAll('.cp-found button').forEach((b) => { const { id, f } = parse(b.dataset.k), m = X.member(id) || {}; b.hidden = !!(el._f && f !== el._f) || !!(v && !`${X.nick(m)} ${m.nameTh || ''}`.toLowerCase().includes(v)); });
}
function giveRow(el) {
  const n = el._pick.length, go = el.querySelector('[data-cp="give-go"]'), by = [...ALL].map((f) => [f, el._pick.filter((k) => parse(k).f === f).length]).filter((x) => x[1]);
  el.querySelector('.cp-give-h span').innerHTML = n ? by.map(([f, x]) => `${FIN[f][1]} ${x}`).join('   ') : T('ยังไม่ได้เลือก', 'None picked');
  warnLast(el, el._pick); el.querySelector('[data-cp="give-none"]').disabled = !n; go.disabled = !n; go.textContent = n ? T(`สร้างลิงก์ให้ ${n} ใบ`, `Make a link for ${n} card${n > 1 ? 's' : ''}`) : T('สร้างลิงก์', 'Make the link');
}
/* many cards at once: each kind once with how many, the highest finish first */
function pileHtml(ks) {
  const n = {}; ks.forEach((k) => { n[k] = (n[k] || 0) + 1; });
  const l = Object.keys(n).sort((a, b) => byHi(parse(a).f, parse(b).f)), on = l.slice(0, 60), rest = l.slice(60).reduce((a, k) => a + n[k], 0);
  return `<div class="cp-pile">${on.map((k) => `<div class="cp-mini">${cardHtml(k)}${n[k] > 1 ? `<i>×${n[k]}</i>` : ''}</div>`).join('')}</div>${rest ? `<p class="cp-hint">${T(`และอีก ${rest} ใบ`, `and ${rest} more`)}</p>` : ''}`;
}
async function makeOffer(o) {
  const gift = !o.want.length && !o.any;
  try {
    const r = await api('/trade/new', o);
    me = await api('/me'); view = 'trade'; draw(); codeSheet(r.code, gift ? o.give.length : 0);
  } catch (e) {
    X.toast(e.message === 'locked' ? LOCK_SAY() : e.message === 'busy' && gift ? T('มีลิงก์ให้การ์ดเปิดค้างอยู่เยอะมาก รอเพื่อนรับหรือยกเลิกบางอันก่อน', 'Too many gift links are still open: wait for a friend to take one, or cancel some') : e.message === 'busy' ? T('มีโค้ดแลกเปิดค้างอยู่ 50 อันแล้ว ยกเลิกบางอันในแท็บแลกการ์ดก่อน', '50 trade codes are open already: cancel some in the Trades tab first') : T('สร้างไม่ได้ ลองใหม่อีกครั้ง', 'Could not make it, try again')); }
}
/* an offer goes by its code or by its link, whichever is easier to send (the owner, 26 Dec 2026): the code is typed in on the trades tab */
const codeHtml = (c) => `<button class="cp-codeb" data-cp="copy" data-c="${esc(c)}" aria-label="${T('คัดลอกโค้ด', 'Copy the code')} ${esc([...c].join(' '))}"><b data-noloc>${esc(c.slice(0, 4))}<i></i>${esc(c.slice(4))}</b>${COPY_IC}</button>`;
const COPY_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h10v11H9zM15 9V4H5v11h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const tagBtn = () => `<button class="cp-tagb" data-cp="tag" aria-label="${T('คัดลอกแท็ก', 'Copy the tag')} ${TAG}"><span>${T('อยากหาแลก ติดแท็ก', 'Looking to trade? Tag it')}</span> <b data-noloc>${TAG}</b>${COPY_IC}</button>`;
function codeSheet(c, gift) {
  sheet(`<h2 class="cp-sh">${gift ? T(`โค้ดรับการ์ด${gift > 1 ? ` ${gift} ใบ` : ''}พร้อมแล้ว`, `Your gift code is ready${gift > 1 ? `: ${gift} cards` : ''}`) : T('โค้ดแลกพร้อมแล้ว', 'Your trade code is ready')}</h2>${codeHtml(c)}
    <p class="cp-hint">${T('เพื่อนใส่โค้ดนี้ในแท็บแลกการ์ด หรือกดลิงก์ที่คุณส่งให้<br>ใช้ได้ครั้งเดียว ภายใน 7 วัน', 'Your friend types this code in the Trades tab, or opens the link you send.<br>One use, within 7 days.')}</p>
    ${gift ? '' : `<p class="cp-hint is-tag">${T(`ลิงก์มีแท็ก <b data-noloc>${TAG}</b> ติดไปให้<br>โพสต์สาธารณะได้ ใครกดแลกก่อนได้ก่อน`, `The link goes with the tag <b data-noloc>${TAG}</b><br>Post it in public if you like: the first to take it gets it`)}</p>`}
    <div class="cp-acts"><button class="cp-btn" data-cp="copy" data-c="${esc(c)}">${T('คัดลอกโค้ด', 'Copy the code')}</button><button class="cp-btn is-quiet" data-cp="share" data-c="${esc(c)}" data-g="${gift || ''}">${T('ส่งลิงก์', 'Send link')}</button></div>`, 'is-code');
}
async function copyCode(c) { try { await navigator.clipboard.writeText(c); X.toast(T('คัดลอกโค้ดแล้ว', 'Code copied')); } catch (e) { prompt(T('คัดลอกโค้ดนี้', 'Copy this code'), c); } }
/* a code as people type or paste it: small letters, a space or a dash in the middle, or the whole link */
function readCode(v) { const m = /trade\/([a-z0-9]{8})/i.exec(v); return (m ? m[1] : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function useCode(f) {
  const q = f.querySelector('input'), g = /gift\/([a-z0-9]{8})/i.exec(q.value), c = g ? g[1].toUpperCase() : readCode(q.value); if (c.length !== 8) { X.toast(T('โค้ดมี 8 ตัว ลองดูอีกครั้ง', 'A code has 8 characters')); q.focus(); return; }
  q.blur(); if (g) openGift(c); else openOffer(c);
}
function linkOf(c) { return `${location.origin}/cards/trade/${c}`; }
async function shareLink(c, gift) {
  const url = linkOf(c), text = gift > 1 ? T(`ฉันมีการ์ดเมมเบอร์จะให้ ${gift} ใบ 🎁 กดรับได้เลย`, `${gift} member cards for you 🎁`) : gift ? T('ฉันมีการ์ดเมมเบอร์จะให้ 🎁 กดรับได้เลย', 'A member card for you 🎁') : `${T('มาแลกการ์ดเมมเบอร์กัน', "Let's trade member cards")} ${TAG}`;   // a gift goes to one friend, so it carries no tag
  try { if (navigator.share) { await navigator.share({ title: '48thDb', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  if (gift) copyText(url, T('คัดลอกลิงก์แล้ว', 'Link copied')); else copyText(`${text} ${url}`, T('คัดลอกลิงก์กับแท็กแล้ว', 'Link and tag copied'));
}

/* ---------- packs handed out by a link (the owner, 27 Dec 2026) ----------
   The owner says how many packs and how many cards in each; the cards are drawn when a pack is opened. One an account, and
   when the last is taken the link says so. Only the owner sees how many are gone. */
let mounts = 0;
const giftLink = (c) => `${location.origin}/cards/gift/${c}`;
const giftDay = (ms) => new Date(ms).toLocaleString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
async function copyText(t, said) { try { await navigator.clipboard.writeText(t); X.toast(said); } catch (e) { prompt(said, t); } }
async function sendGift(c) {
  const g = (me.gifts || []).find((x) => x.c === c), url = giftLink(c), text = `${g && g.name ? g.name + ' ' : ''}${g && g.ny ? T(`เปิดกล่องการ์ดปีใหม่ ลาย${nyName(g.ny)} ย้อนหลัง 🎁 มีจำนวนจำกัด คนละ 1 ใบ`, `A New Year card box you may have missed: ${nyName(g.ny)} 🎁 While they last, one each`) : T('รับซองการ์ดเมมเบอร์ฟรี 🎁 มีจำนวนจำกัด คนละ 1 ซอง', 'A free pack of member cards 🎁 While they last, one each')}`;
  try { if (navigator.share) { await navigator.share({ title: '48thDb', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  copyText(url, T('คัดลอกลิงก์แล้ว', 'Link copied'));
}
function giftCard() {
  if (!me.gifts) return '';
  const on = me.gifts.filter((g) => g.st === 'ok'), off = me.gifts.filter((g) => g.st !== 'ok');
  const row = (g) => `<div class="cp-gv"><div class="cp-lot-h"><b>${g.name ? `<span data-noloc>${esc(g.name)}</span>` : g.ny ? T('กล่องปีใหม่', 'New Year box') : T('แจกซอง', 'Giveaway')}</b><small>${g.ny ? esc(nyName(g.ny)) : T(`ซองละ ${g.each} ใบ`, `${g.each} per pack`)}</small></div>
      <div class="cp-gv-n"><strong>${num(g.got)}</strong><span>/ ${num(g.n)} ${g.ny ? T('กล่อง', 'boxes') : T('ซอง', 'packs')}</span><em class="${g.st === 'ok' ? 'is-on' : ''}">${g.st === 'ok' ? T('กำลังแจก', 'Open') : g.st === 'out' ? T('หมดแล้ว', 'All taken') : T('ปิดแล้ว', 'Closed')}</em></div>
      <div class="cp-gv-b"><i style="transform:scaleX(${(g.got / g.n).toFixed(3)})"></i></div>
      ${g.st === 'ok' ? `<small class="cp-gv-u">${T('รับได้ถึง', 'Until')} ${giftDay(g.exp)}</small><div class="cp-gv-a"><button class="cp-btn" data-cp="gift-send" data-c="${g.c}">${T('ส่งลิงก์', 'Send link')}</button><button class="cp-btn is-quiet" data-cp="gift-copy" data-c="${g.c}">${T('คัดลอก', 'Copy')}</button><button class="cp-btn is-quiet" data-cp="gift-end" data-c="${g.c}">${T('ปิด', 'Close')}</button></div>` : ''}</div>`;
  return `<section class="cp-lot is-gv"><div class="cp-lot-h"><b>${T('แจกซองด้วยลิงก์', 'Give packs by a link')}</b><span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you see this')}</span></div>
    ${on.map(row).join('')}<button class="cp-btn cp-gv-new${on.length ? ' is-quiet' : ''}" data-cp="gift-new">${T('สร้างลิงก์แจก', 'Make a link')}</button>
    ${off.length ? `<details class="cp-lot-each" data-fold="gifts"${folds.gifts ? ' open' : ''}><summary>${T(`ที่จบแล้ว (${off.length})`, `Finished (${off.length})`)}</summary>${off.map(row).join('')}</details>` : ''}</section>`;
}
/* activities (the owner, 28 Dec 2026): do something the owner asks for (a dance clip first), put it up in public, send its link. The owner looks at it
   and has a card drawn for it, a Gold or a Holo that is not in the packs. The reader sees where theirs stands and, when it is passed, the card */
const actDay = (ms) => new Date(ms).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const ACT_AT = { tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', 'fb.watch': 'Facebook', youtu: 'YouTube', 'x.com': 'X', twitter: 'X' };
const actWhere = (u) => { const h = (/^https:\/\/([^/]+)/.exec(u) || [])[1] || ''; return (Object.entries(ACT_AT).find(([k]) => h.includes(k)) || [])[1] || h; };
const actSafe = (u) => /^https:\/\/[^\s"'<>]+$/.test(u || '');   // the bank checks it too: only ever a plain https address
/* only a clip put up on this day or after it counts (the owner, 28 Dec 2026) */
const actFrom = (a) => `<p class="cp-act-d1">${T(`นับเฉพาะคลิปที่ลงตั้งแต่ ${actDay(Date.parse(a.from + 'T12:00:00+07:00'))}`, `Only clips posted from ${actDay(Date.parse(a.from + 'T12:00:00+07:00'))}`)}</p>`;
/* the owner writes an activity in Thai: its words for a reader in English (the owner, 30 Dec 2026), found whatever its spaces and line breaks. A new one's words go here too */
const ACT_EN = { 'เต้นMyujikkii': 'Dance to Myujikkii',
  'ถ่ายคลิปเต้นเพลงMyujikkiiลงโซเชียลแบบสาธารณะแล้วส่งลิงก์มาที่นี่': 'Film yourself dancing to Myujikkii, post it publicly, then send the link here',
  'ถ่ายคลิปใหม่เต้นเพลงMyujikkiiลงโซเชียลแบบสาธารณะแล้วส่งลิงก์มาที่นี่': 'Film a new clip of yourself dancing to Myujikkii, post it publicly, then send the link here' };
const actSay = (t) => (X.en && ACT_EN[String(t || '').normalize('NFC').replace(/[\s\u200B-\u200D\uFEFF]/g, '')]) || t || '';
function actZone() {
  return (me.acts || []).filter((a) => a.open || a.mine).map((a) => {
    const m = a.mine, st = m ? m.st : '', done = st === 'ok' || st === 'no';
    return `<section class="cp-act${st ? ' is-' + st : ''}"><div class="cp-act-h"><span>${T('กิจกรรม', 'Activity')}</span><small>${a.open ? T(`ส่งได้ถึง ${actDay(a.exp)}`, `Until ${actDay(a.exp)}`) : T('ปิดรับแล้ว', 'Closed')}</small></div>
      <h2 data-noloc>${esc(actSay(a.name))}</h2>${st === 'ok' ? '' : `<p data-noloc>${esc(actSay(a.how))}</p><p class="cp-act-r">${FIN.g[1]} ${FIN.h[1]} ${T('ผ่านแล้วสุ่มการ์ด Gold หรือ Holo ให้ 1 ใบ', 'Pass for a Gold or a Holo card, drawn at random')}</p>${a.open ? actFrom(a) : ''}`}
      ${m ? `<ol class="cp-act-s">${[T('ส่งแล้ว', 'Sent'), done ? T('ตรวจแล้ว', 'Looked at') : T('รอตรวจ', 'Being looked at'), st === 'ok' ? T('ผ่าน', 'Passed') : st === 'no' ? T('ยังไม่ผ่าน', 'Not yet') : T('ผลตรวจ', 'Answer')].map((t, i) => `<li class="${i < (done ? 3 : 1) ? 'is-done' : i === 1 ? 'is-now' : ''}"><i></i>${t}</li>`).join('')}</ol>` : ''}
      ${st === 'ok' ? `<div class="cp-act-ok"><button data-cp="card" data-k="${esc(m.k)}" data-act="${a.c}" aria-label="${T('ดูการ์ดที่ได้', 'See the card')}">${cardHtml(m.k)}</button><div><b>${T('คลิปผ่านแล้ว', 'Your clip passed')}</b><span>${T('การ์ดใบนี้เป็นของคุณ อยู่ในอัลบั้มแล้ว', 'This card is yours, and in your album')}</span><button class="cp-btn" data-cp="card" data-k="${esc(m.k)}" data-act="${a.c}">${T('ดูการ์ด', 'See the card')}</button></div></div>`
      : st === 'wait' ? `<p class="cp-act-n">${T(`ส่งคลิปจาก ${actWhere(m.url)} เมื่อ ${giftDay(m.at)}`, `Your ${actWhere(m.url)} clip, sent ${giftDay(m.at)}`)}<br>${T('ผลตรวจจะขึ้นตรงนี้', 'The answer will show here')}</p>${a.open ? `<button class="cp-btn is-quiet" data-cp="act-send" data-c="${a.c}">${T('เปลี่ยนลิงก์', 'Change the link')}</button>` : ''}`
      : st === 'no' ? `<div class="cp-act-no"><b>${T('คลิปนี้ยังไม่ผ่าน', 'This clip did not pass')}</b>${m.why ? `<span data-noloc>${esc(m.why)}</span>` : ''}</div>${a.open ? `<button class="cp-btn" data-cp="act-send" data-c="${a.c}">${T('ส่งคลิปใหม่', 'Send another')}</button>` : ''}`
      : `<button class="cp-btn" data-cp="act-send" data-c="${a.c}">${T('ส่งลิงก์คลิป', 'Send your clip')}</button>`}</section>`; }).join('');
}
function actSend(c) {
  const a = (me.acts || []).find((x) => x.c === c); if (!a) return; if (me.same) { boxSheet(); return; }
  const el = sheet(`<h2 class="cp-sh">${T('ส่งลิงก์คลิป', 'Send your clip')}</h2><p class="cp-hint" data-noloc>${esc(actSay(a.name))}</p><form class="cp-gf cp-act-f">
    <label><em>${T('ลิงก์คลิป', 'Link to the clip')}</em><input name="url" type="text" inputmode="url" maxlength="600" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" value="${esc((a.mine && a.mine.url) || '')}" required></label>
    <p class="cp-act-e" role="alert" hidden></p>
    <ul>${[T(`ต้องเป็นคลิปที่ลงตั้งแต่ ${actDay(Date.parse(a.from + 'T12:00:00+07:00'))}`, `Posted on ${actDay(Date.parse(a.from + 'T12:00:00+07:00'))} or later`), T('ตั้งคลิปเป็นสาธารณะ ไม่อย่างนั้นแอดมินเปิดดูไม่ได้', 'Make it public, or it cannot be looked at'), T('ลงได้ที่ TikTok, Instagram, Facebook, YouTube หรือ X', 'On TikTok, Instagram, Facebook, YouTube or X')].map((t) => `<li>${t}</li>`).join('')}</ul>
    <button class="cp-btn is-big">${T('ส่งให้ตรวจ', 'Send')}</button></form>`, 'is-act'), f = el.querySelector('form'), q = f.elements.url, err = f.querySelector('.cp-act-e'), go = f.querySelector('.is-big');
  kbFit(el, q); q.addEventListener('input', () => { err.hidden = true; });
  f.onsubmit = async (e) => { e.preventDefault(); go.disabled = true;
    try { me.acts = (await api('/act/send', { c, url: q.value })).acts; closeSheet(); draw(); X.toast(T('ส่งแล้ว รอแอดมินตรวจ', 'Sent. The answer will show here')); }
    catch (x) { go.disabled = false; err.hidden = false; err.textContent = x.message === 'link' ? T('ลิงก์นี้ใช้ไม่ได้ ก๊อปลิงก์คลิปจากแอปมาวางอีกครั้ง', 'That link will not do: copy it from the app once more') : x.message === 'ended' ? T('กิจกรรมนี้ปิดรับแล้ว', 'This one has closed') : x.message === 'had' ? T('คลิปของคุณผ่านไปแล้ว', 'Your clip has passed already') : T('ส่งไม่ได้ ลองใหม่อีกครั้ง', 'Could not send it, try again'); } };
}
const actSeen = (c) => { const a = (me.acts || []).find((x) => x.c === c); if (a && a.mine && a.mine.nw) { a.mine.nw = 0; api('/act/seen', { c }).catch(() => {}); } };

/* the owner's side: make one, look at the clips, have a card drawn */
let actGot = null, actC = '';   // what was sent to the activity being looked at, and how many cards there are to give
function actCard() {
  if (!me.lot) return '';
  const on = (me.acts || []).filter((a) => a.open || (a.n && a.n.wait)), off = (me.acts || []).filter((a) => !on.includes(a));
  const row = (a) => `<div class="cp-gv"><div class="cp-lot-h"><b data-noloc>${esc(actSay(a.name))}</b><small>${a.open ? T(`ถึง ${actDay(a.exp)}`, `Until ${actDay(a.exp)}`) : T('ปิดรับแล้ว', 'Closed')}</small></div>
    <div class="cp-act-u">${[['wait', T('รอตรวจ', 'Waiting')], ['ok', T('ผ่าน', 'Passed')], ['no', T('ไม่ผ่าน', 'Turned down')]].map(([k, t]) => `<div class="is-${k}${a.n[k] ? '' : ' is-0'}"><b>${num(a.n[k])}</b><small>${t}</small></div>`).join('')}</div>
    <div class="cp-gv-a"><button class="cp-btn${a.n.wait ? '' : ' is-quiet'}" data-cp="act-look" data-c="${a.c}">${T('ตรวจคลิป', 'Look at clips')}</button><button class="cp-btn is-quiet" data-cp="act-edit" data-c="${a.c}">${T('แก้ไข', 'Edit')}</button>${a.open ? `<button class="cp-btn is-quiet" data-cp="act-end" data-c="${a.c}">${T('ปิดรับ', 'Close')}</button>` : ''}</div></div>`;
  return `<section class="cp-lot is-gv is-acts"><div class="cp-lot-h"><b>${T('กิจกรรมรับการ์ด', 'Activities')}</b><span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you see this')}</span></div>${on.map(row).join('')}
    ${actBell()}<button class="cp-btn cp-gv-new${on.length ? ' is-quiet' : ''}" data-cp="act-new">${T('สร้างกิจกรรม', 'Make an activity')}</button>
    ${off.length ? `<details class="cp-lot-each" data-fold="acts"${folds.acts ? ' open' : ''}><summary>${T(`ที่จบแล้ว (${off.length})`, `Finished (${off.length})`)}</summary>${off.map(row).join('')}</details>` : ''}</section>`;
}
/* told on this device when a clip comes (the owner, 28 Dec 2026) */
function actBell() {
  const st = X.bell ? X.bell() : 'none', say = { home: T('บน iPhone เปิดเว็บจากไอคอนหน้าโฮมก่อน จึงจะเปิดแจ้งเตือนได้', 'On an iPhone, open the site from its Home Screen icon to turn this on'), no: T('เครื่องนี้ปิดการแจ้งเตือนของเว็บไว้ เปิดได้ในการตั้งค่าเครื่อง', 'This device blocks notifications from the site: allow them in its settings'), none: T('เบราว์เซอร์นี้รับแจ้งเตือนไม่ได้', 'This browser cannot show notifications') }[st];
  return st === 'wait' ? '' : `<button class="cp-bell" role="switch" aria-checked="${st === 'on'}" data-cp="act-bell"${say ? ' disabled' : ''}><span><b>${T('แจ้งเตือนเมื่อมีคนส่งคลิป', 'Tell me when a clip comes')}</b><small>${say || (st === 'on' ? T('เปิดอยู่บนเครื่องนี้', 'On, for this device') : T('เตือนเข้าเครื่องนี้ แม้ปิดเว็บอยู่', 'On this device, even with the site closed'))}</small></span><i aria-hidden="true"></i></button>`;
}
function actPaint() { const old = root && root.querySelector('.is-acts'); if (old && old.outerHTML !== actCard()) old.outerHTML = actCard(); actTell(); }
const actTell = () => { if (me && me.lot && X.clips) X.clips((me.acts || []).reduce((a, x) => a + (x.n ? x.n.wait : 0), 0)); };
async function ringBell(b) {
  const on = b.getAttribute('aria-checked') !== 'true'; b.disabled = true;
  try { const st = await X.bellSet(on, true); X.toast(st === 'on' ? T('เปิดแจ้งเตือนแล้ว', 'Notifications are on') : on ? T('ยังไม่ได้อนุญาตการแจ้งเตือน', 'Notifications were not allowed') : T('ปิดแจ้งเตือนแล้ว', 'Notifications are off')); }
  catch (e) { X.toast(T('ตั้งแจ้งเตือนไม่ได้ ลองใหม่อีกครั้ง', 'Could not set it, try again')); }
  const now = root && root.querySelector('.cp-bell'); if (now) now.outerHTML = actBell();
}
function actForm() {
  const el = sheet(`<h2 class="cp-sh">${T('สร้างกิจกรรม', 'Make an activity')}</h2><form class="cp-gf cp-act-f">
    <label><em>${T('ชื่อกิจกรรม', 'Its name')}</em><input name="name" type="text" maxlength="60" autocomplete="off" value="เต้น Myujikkii" required></label>
    <label><em>${T('ให้ทำอะไร', 'What to do')}</em><textarea name="how" rows="3" maxlength="300" required>ถ่ายคลิปใหม่ เต้นเพลง Myujikkii ลงโซเชียลแบบสาธารณะ แล้วส่งลิงก์มาที่นี่</textarea></label>
    <label><em>${T('นับคลิปที่ลงตั้งแต่วันที่', 'Count clips posted from')}</em><input name="from" type="date" value="${thDay() < '2026-12-29' ? '2026-12-29' : thDay()}" required></label>
    <div><em>${T('เปิดรับนานแค่ไหน', 'Open for')}</em><div class="cp-gf-p" role="radiogroup">${[3, 7, 14, 30].map((d) => `<label><input type="radio" name="days" value="${d}"${d === 14 ? ' checked' : ''}><span>${T(`${d} วัน`, `${d} days`)}</span></label>`).join('')}</div></div>
    <p class="cp-hint">${T('ส่งได้บัญชีละ 1 คลิป คุณตรวจแล้วกดสุ่มการ์ดให้', 'One clip an account. You look at it, then draw a card')}</p><button class="cp-btn is-big">${T('เปิดรับเลย', 'Open it')}</button></form>`, 'is-act'), f = el.querySelector('form'), go = f.querySelector('.is-big');
  f.onsubmit = async (e) => { e.preventDefault(); go.disabled = true;
    try { me.acts = (await api('/act/new', { name: f.elements.name.value, how: f.elements.how.value, from: f.elements.from.value, days: Number(f.elements.days.value) })).acts; closeSheet(); draw(); X.toast(T('เปิดรับแล้ว', 'It is open')); }
    catch (x) { go.disabled = false; X.toast(T('สร้างไม่ได้ ลองใหม่อีกครั้ง', 'Could not make it, try again')); } };
}
/* its words or its last day put right after it was opened (the owner, 30 Dec 2026). The last day counts to 23:59, Thai time; one whose time ran out opens again
   with a later day, one closed by hand does not. The words are shown as written, not in their English */
function actEdit(c) {
  const a = (me.acts || []).find((x) => x.c === c); if (!a) return; const last = new Date(a.exp + 7 * 3600e3).toISOString().slice(0, 10), today = thDay(), top = new Date(Date.now() + 365 * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
  const el = sheet(`<h2 class="cp-sh">${T('แก้ไขกิจกรรม', 'Edit the activity')}</h2><form class="cp-gf cp-act-f" novalidate>
    <label><em>${T('ชื่อกิจกรรม', 'Its name')}</em><input name="name" type="text" maxlength="60" autocomplete="off" value="${esc(a.name)}"></label>
    <label><em>${T('ให้ทำอะไร', 'What to do')}</em><textarea name="how" rows="4" maxlength="300">${esc(a.how)}</textarea></label>
    <label><em>${T('นับคลิปที่ลงตั้งแต่วันที่', 'Count clips posted from')}</em><input name="from" type="date" value="${esc(a.from)}"></label>
    ${a.end ? '' : `<label><em>${T('วันสุดท้ายที่รับคลิป', 'Last day for clips')}</em><input name="to" type="date" min="${last < today ? last : today}" max="${top}" value="${last}"></label>`}
    <p class="cp-hint" aria-live="polite"></p><p class="cp-act-e" role="alert" hidden></p><button class="cp-btn is-big">${T('บันทึก', 'Save')}</button></form>`, 'is-act'), f = el.querySelector('form'), go = f.querySelector('.is-big'), q = f.elements, hint = f.querySelector('.cp-hint'), err = f.querySelector('.cp-act-e');
  const to = () => (!q.to || (!a.open && q.to.value === last) ? '' : q.to.value);   // one that has ended, its day not touched, stays ended
  const tell = () => { err.hidden = true; const t = to(), d = t && actDay(Date.parse(t + 'T12:00:00+07:00')); hint.classList.remove('is-over');
    hint.innerHTML = `${a.end ? T('กิจกรรมนี้คุณกดปิดรับไว้ แก้ข้อความได้ แต่เปิดรับใหม่ไม่ได้', 'You closed this one: its words can change, but it cannot be opened again')
      : !t ? T('หมดเวลารับแล้ว เลือกวันใหม่เพื่อเปิดรับต่อ', 'Its time is up. Pick a new day to open it again')
      : a.open ? T(`รับคลิปถึง ${d} เวลา 23:59 น. เวลาไทย`, `Clips are taken until 23:59 on ${d}, Thai time`) : T(`จะเปิดรับต่อถึง ${d} เวลา 23:59 น. เวลาไทย`, `It opens again, until 23:59 on ${d}, Thai time`)}<br>${T('คลิปที่ส่งมาแล้วและผลตรวจไม่เปลี่ยน', 'Clips already sent and their answers stay as they are')}`; };
  const no = (t) => { err.hidden = false; err.textContent = t; };
  const why = { past: T('วันสุดท้ายผ่านไปแล้ว ถ้าจะหยุดรับตอนนี้ให้กดปิดรับแทน', 'That day has gone. To stop now, press Close instead'), order: T('วันสุดท้ายต้องไม่มาก่อนวันที่เริ่มนับคลิป', 'The last day cannot come before the day clips count from'), far: T('เลือกวันสุดท้ายได้ไม่เกิน 1 ปีจากวันนี้', 'The last day can be a year from today at most'), gone: T('ไม่พบกิจกรรมนี้แล้ว โหลดหน้าใหม่อีกครั้ง', 'This activity is no longer here: load the page again') };
  f.addEventListener('input', tell); f.addEventListener('change', tell); tell();
  f.onsubmit = async (e) => { e.preventDefault(); const t = to();
    if (!q.name.value.trim() || !q.how.value.trim() || !q.from.value || (q.to && !q.to.value)) { no(T('กรอกให้ครบทุกช่องก่อน', 'Fill in every field first')); return; }
    if (t && t < today) { no(why.past); return; } if (t && t > top) { no(why.far); return; } if (t && q.from.value > t) { no(why.order); return; }
    go.disabled = true;
    try { me.acts = (await api('/act/edit', { c, name: q.name.value, how: q.how.value, from: q.from.value, ...(t ? { to: t } : {}) })).acts; closeSheet(); draw(); X.toast(T('บันทึกแล้ว', 'Saved')); }
    catch (x) { go.disabled = false; no(why[x.message] || T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save it, try again')); } };
}
function actEndAsk(c) {
  sheet(`<h2 class="cp-sh">${T('ปิดรับคลิปเลยไหม?', 'Close it now?')}</h2><p class="cp-hint">${T('จะส่งคลิปเพิ่มไม่ได้อีก และเปิดใหม่ไม่ได้<br>คลิปที่ส่งมาแล้วยังตรวจต่อได้', 'No more clips can be sent, and it cannot be opened again.<br>Those already sent can still be looked at.')}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="act-end-go" data-c="${c}">${T('ปิดรับ', 'Close it')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-gift');
}
/* the same reader once more (the owner, 29 Dec 2026): which time this is, and the clip before it with why it was turned down */
const actTry = (x) => (x.tries > 1 ? `<span class="cp-act-n">${T(`ส่งครั้งที่ ${num(x.tries)}`, `Sent ${num(x.tries)} times`)}</span>` : '');
const actOld = (x) => { const o = x.tries > 1 && (x.old || [])[x.old.length - 1]; if (!o) return ''; const same = o.url === x.url;
  return `<div class="cp-act-o"><b>${T('ครั้งก่อนไม่ผ่าน', 'Turned down before')}</b>${o.why ? `<span data-noloc>${esc(o.why)}</span>` : `<span>${T('ไม่ได้เขียนเหตุผลไว้', 'No reason was given')}</span>`}${same ? `<em>${T('รอบนี้ส่งลิงก์เดิมมา', 'The same link this time')}</em>` : `${o.same ? `<em>${T('รอบนี้ส่งคลิปเดิมมา แต่คนละลิงก์', 'The same clip this time, by another link')}</em>` : ''}${actLink(o, T('ดูคลิปครั้งก่อน', 'See the clip before'))}`}</div>`; };
/* a clip's link, with whose channel it is on once that is known, and the link as it was sent (the owner, 31 Dec 2026) */
const actName = (x) => (x.n ? `<span data-noloc>${actWhere(x.url) === 'Facebook' ? '' : '@'}${esc(x.n)}</span>` : ''), actText = (x) => `<span data-noloc>${esc(String(x.url || '').replace(/^https:\/\/(www\.)?/, ''))}</span>`;
const actLink = (x, t) => (actSafe(x.url) ? `<a class="cp-act-l" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer nofollow"><b>${t} · ${x.n ? actName(x) : actWhere(x.url)}</b><small>${actText(x)}</small></a>` : '');
const actWho = (x, act) => `<b data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'No address'))}</b><small>${giftDay(x.at)}${act ? ` · <span data-noloc>${esc(actSay(act))}</span>` : ''}</small>`;
const actDone = (x, act) => `<div class="cp-act-d">${x.k ? cardHtml(x.k) : `<i aria-hidden="true">${x.st === 'wait' ? '…' : '✕'}</i>`}<div class="cp-act-x">${actWho(x, act)}${actTry(x)}<span>${x.st === 'wait' ? T('รอตรวจ', 'Waiting') : x.st === 'ok' ? `${T('ผ่าน', 'Passed')} · ${FIN[parse(x.k).f][0]} <span data-noloc>${esc(X.nick(X.member(parse(x.k).id)))} · ${esc(setName(setOf(x.k)))}</span>` : `${x.past ? T('ไม่ผ่านรอบก่อน', 'Turned down before') : T('ไม่ผ่าน', 'Turned down')}${x.why ? ` · <span data-noloc>${esc(x.why)}</span>` : ''}`}</span>${actLink(x, T('ดูคลิป', 'See the clip'))}</div></div>`;
async function actLook(c, still) {
  actC = c; const a = me.acts.find((x) => x.c === c);
  if (!still) { sheet(`<h2 class="cp-sh">${T('ตรวจคลิป', 'Look at clips')}</h2><p class="cp-hint">${T('กำลังโหลด…', 'Loading…')}</p>`, 'is-act is-list'); try { actGot = await api('/act/list?c=' + c); } catch (e) { closeSheet(); X.toast(T('โหลดไม่ได้ ลองใหม่อีกครั้ง', 'Could not load it, try again')); return; } }
  const el = sheet(`<h2 class="cp-sh">${T('ตรวจคลิป', 'Look at clips')}</h2><p class="cp-hint"><span data-noloc>${esc(actSay(a.name))}</span></p>${actFrom(a)}<p class="cp-act-g">${T('การ์ดที่สุ่มให้ได้', 'Cards to draw from')} <b>${FIN.g[1]} Gold ${num(actGot.stock.g)}</b> <b>${FIN.h[1]} Holo ${num(actGot.stock.h)}</b></p>
    <form class="cp-gf cp-act-q" novalidate><label for="cp-act-q">${T('เช็กว่าคลิปนี้เคยส่งมาไหม', 'Has this clip been sent before?')}</label><div><input id="cp-act-q" name="url" type="text" inputmode="url" maxlength="600" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${T('วางลิงก์คลิป', 'Paste its link')}"><button class="cp-btn">${T('เช็ก', 'Check')}</button></div><div class="cp-act-qr" aria-live="polite"></div></form>
    <div class="cp-act-ls">${actRows()}</div>`, 'is-act is-list'), f = el.querySelector('form');
  kbFit(el, f.elements.url); f.onsubmit = (e) => { e.preventDefault(); actFind(f); };
  if (!still && actGot.ask) actRead = actNames(c);
}
function actRows() {
  const w = actGot.list.filter((x) => x.st === 'wait'), d = actGot.list.filter((x) => x.st !== 'wait');
  return `${w.length ? w.map((x) => `<div class="cp-act-i"><div class="cp-act-w">${actWho(x)}${actTry(x)}</div>${x.twin ? `<p class="cp-act-t">${T('มีอีกบัญชีส่งคลิปเดียวกัน', 'Another account sent the same clip')}</p>` : ''}${actOld(x)}
      <a class="cp-act-a" href="${actSafe(x.url) ? esc(x.url) : '#'}" target="_blank" rel="noopener noreferrer nofollow"><b>▶ ${T(`เปิดคลิปใน ${actWhere(x.url)}`, `Open on ${actWhere(x.url)}`)}</b><small>${x.n ? actName(x) + ' · ' : ''}${actText(x)}</small></a>
      <div class="cp-gv-a"><button class="cp-btn" data-cp="act-ok" data-a="${x.a}">${T('ผ่าน', 'Pass')}</button><button class="cp-btn is-quiet" data-cp="act-no" data-a="${x.a}">${T('ไม่ผ่าน', 'Turn down')}</button></div></div>`).join('') : `<p class="cp-empty">${T('ไม่มีคลิปรอตรวจ', 'No clip is waiting')}</p>`}
    ${d.length ? `<h3 class="cp-step">${T(`ตรวจแล้ว ${num(d.length)}`, `Answered ${num(d.length)}`)}</h3>${d.map((x) => actDone(x)).join('')}` : ''}`;
}
/* the short links not followed yet: the bank does some at a time and the list, already open, is told as they come. Only what is known of the links changes, never an answer given meanwhile */
let actRead = Promise.resolve();
async function actNames(c) {
  try {
    for (let i = 0; i < 20; i++) {
      const r = await api('/act/names', { c }), by = new Map(r.list.map((x) => [x.a + x.at, x]));
      if (actC !== c || !actGot) return;
      for (const x of actGot.list) { const y = by.get(x.a + x.at); if (y) { if (y.n) x.n = y.n; x.twin = y.twin; if (y.old) x.old = y.old; } }
      const el = document.querySelector('.cp-ov.is-list .cp-act-ls'), h = actRows(); if (el && el._h !== h) { el.innerHTML = h; el._h = h; }
      if (!r.ask) return;
    }
  } catch (e) { /* the list stands as it is */ }
}
async function actFind(f) {
  const box = f.querySelector('.cp-act-qr'), go = f.querySelector('button'), u = f.elements.url.value.trim(), say = (t) => { box.innerHTML = `<p>${t}</p>`; }; if (!u) { f.elements.url.focus(); return; }
  go.disabled = true; say(T('กำลังเช็ก…', 'Checking…')); f.elements.url.blur();
  try {
    await actRead; const r = await api('/act/find', { url: u });
    box.innerHTML = `<p class="${r.hits.length ? 'is-had' : ''}"><b>${r.hits.length ? T(`เคยส่งมาแล้ว ${num(r.hits.length)} ครั้ง`, `Sent before: ${num(r.hits.length)}`) : T('ไม่พบคลิปนี้ในรายการที่ส่งมา', 'Not among the clips sent')}</b>${r.n ? ` · ${actName({ n: r.n, url: u })}` : ''}</p>
      ${r.hits.map((x) => actDone(x, x.name)).join('')}${r.read ? '' : `<small>${T('อ่านไม่ออกว่าลิงก์นี้เป็นคลิปไหน จึงเทียบได้แค่ตัวลิงก์ ลองวางลิงก์เต็มจากเบราว์เซอร์', 'Could not tell which clip this link is, so only the link itself was compared. Try the full link from a browser')}</small>`}
      ${r.left ? `<small>${T(`มี ${num(r.left)} ลิงก์ที่ส่งมาแล้วเปิดอ่านไม่ได้ จึงยังไม่ได้เทียบ`, `${num(r.left)} of the links sent could not be read, so they were not compared`)}</small>` : ''}`;
  } catch (e) { say(e.message === 'link' ? T('ลิงก์นี้ใช้ไม่ได้ ก๊อปลิงก์คลิปจากแอปมาวางอีกครั้ง', 'That link will not do: copy it from the app once more') : T('เช็กไม่ได้ ลองใหม่อีกครั้ง', 'Could not check it, try again')); }
  go.disabled = false;
}
/* passed: a card is drawn by the bank, Gold and Holo together, and is theirs at once (the owner, 28 Dec 2026: drawn, not picked) */
function actAsk(a) {
  const x = actGot.list.find((y) => y.a === a), n = actGot.stock.g + actGot.stock.h;
  sheet(`<h2 class="cp-sh">${T('ให้คลิปนี้ผ่าน', 'Pass this clip')}</h2><div class="cp-act-2" aria-hidden="true"><i class="is-h">${FIN.h[1]}</i><i class="is-g">${FIN.g[1]}</i></div>
    <p class="cp-hint">${n ? `${T('สุ่ม 1 ใบ จาก Gold และ Holo รวมกัน', 'One card, from the Gold and the Holo together')}<br>${T('ส่งให้', 'To')} <span data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'No address'))}</span> ${T('ทันที เปลี่ยนใบไม่ได้', 'at once; it cannot be changed')}` : T('ไม่มี Gold หรือ Holo ที่ยังไม่ปล่อยเหลือให้สุ่ม', 'No Gold or Holo is waiting to go out')}</p>
    <div class="cp-acts"><button class="cp-btn is-big" data-cp="act-go" data-a="${a}"${n ? '' : ' disabled'}>${T('สุ่มการ์ดให้', 'Draw a card')}</button><button class="cp-btn is-quiet is-big" data-cp="act-list">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-gift is-act');
}
function actGave(k, x) {
  const { id, f } = parse(k), left = actGot.list.filter((y) => y.st === 'wait').length;
  sheet(`<h2 class="cp-sh">${T('สุ่มได้ใบนี้', 'This card came')}</h2><div class="cp-act-1">${cardHtml(k)}</div><p class="cp-hint"><b>${FIN[f][1]} ${FIN[f][0]} <span data-noloc>${esc(X.nick(X.member(id)))} · ${esc(setName(setOf(k)))}</span></b><br>${T('ส่งให้', 'Sent to')} <span data-noloc>${esc(x.m || '')}</span> ${T('แล้ว', '')}</p>
    <div class="cp-acts"><button class="cp-btn is-big" data-cp="act-list">${left ? T(`ตรวจต่อ (${num(left)})`, `Next (${num(left)})`) : T('เสร็จแล้ว', 'Done')}</button></div>`, 'is-gift is-act');
}
function actNo(a) {
  const say = ['เปิดคลิปไม่ได้ ตั้งเป็นสาธารณะแล้วส่งใหม่', 'คลิปไม่ตรงกับกิจกรรม', 'คลิปนี้ลงก่อนวันที่กำหนด'];
  const el = sheet(`<h2 class="cp-sh">${T('ไม่ผ่านเพราะอะไร', 'Why not?')}</h2><form class="cp-gf cp-act-f"><div class="cp-act-y">${say.map((t) => `<button type="button" data-noloc>${esc(t)}</button>`).join('')}</div>
    <label><em>${T('ข้อความที่คนส่งจะเห็น', 'What they will read')}</em><textarea name="why" rows="2" maxlength="160" required></textarea></label><button class="cp-btn is-big">${T('ส่งผล', 'Send the answer')}</button></form>`, 'is-act'), f = el.querySelector('form');
  f.querySelectorAll('.cp-act-y button').forEach((b) => { b.onclick = () => { f.elements.why.value = b.textContent; }; }); kbFit(el, f.elements.why);
  f.onsubmit = (e) => { e.preventDefault(); actJudge(f.querySelector('.is-big'), a, { ok: false, why: f.elements.why.value }); };
}
async function actJudge(b, a, body) {
  const x = actGot.list.find((y) => y.a === a); b.disabled = true;
  try { const r = await api('/act/judge', { c: actC, a, at: x.at, ...body }); actGot = { list: r.list, stock: r.stock }; me.lot = r.lot; me.acts = r.acts; draw(); if (r.k) { actGave(r.k, x); return; } actLook(actC, true); X.toast(T('ส่งผลแล้ว', 'The answer is sent')); }
  catch (e) { b.disabled = false; X.toast(e.message === 'none-left' ? T('ไม่มีการ์ดเหลือให้สุ่ม', 'No card is left to draw') : e.message === 'changed' ? T('คลิปนี้เพิ่งเปลี่ยน โหลดรายการใหม่ให้แล้ว', 'This one has just changed: here is the list again') : T('บันทึกไม่ได้ ลองใหม่อีกครั้ง', 'Could not save, try again')); if (e.message === 'changed') actLook(actC); }
}
/* or a New Year box whose hours are over, for those who missed it (the owner, 1 Jan 2027): inside the owner's own number for a box */
function giftForm(ny = '') {
  const past = me.ny && me.ny.cap ? nyPast() : [], nyFree = (id) => Math.max(0, me.ny.cap - (me.ny.sets.find((s) => s.id === id) || { n: 0 }).n - me.gifts.filter((g) => g.ny === id && g.st === 'ok').reduce((a, g) => a + g.n - g.got, 0));
  const packs = me.lot.reduce((a, L) => a + (L.left && !resting(L) ? sum3(L.left) : 0), 0), pills = (name, l, at) => `<div class="cp-gf-p" role="radiogroup">${l.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${v === at ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const el = sheet(`<h2 class="cp-sh">${T('สร้างลิงก์แจก', 'A link to give')}</h2><form class="cp-gf">
    ${past.length ? `<div class="cp-gf-w"><em>${T('แจกอะไร', 'What to give')}</em>${pills('ny', [['', T('ซองการ์ด', 'Card packs')], ...past.map((s) => [s.id, `${T('กล่อง', '')}${esc(nyName(s.id))}`])], past.some((s) => s.id === ny) ? ny : '')}</div>` : ''}
    <label class="cp-gf-n"><em></em><input name="n" type="number" inputmode="numeric" min="1" max="1000" step="1" value="20" required></label>
    <div class="cp-gf-e"><em>${T('ในซองมีกี่ใบ (สุ่ม)', 'Cards in each (drawn by chance)')}</em>${pills('each', [[1, T('1 ใบ', '1 card')], [5, T('5 ใบ', '5 cards')]], 1)}</div>
    <div><em>${T('เปิดให้รับนานแค่ไหน', 'Open for')}</em>${pills('days', [[1, T('1 วัน', '1 day')], [3, T('3 วัน', '3 days')], [7, T('7 วัน', '7 days')], [30, T('30 วัน', '30 days')]], 7)}</div>
    <label><em>${T('ชื่อที่ขึ้นบนลิงก์ ไม่ใส่ก็ได้', 'A name for it, if you like')}</em><input name="name" type="text" maxlength="40" autocomplete="off" placeholder="${T('เช่น ของขวัญปีใหม่', 'e.g. New Year gift')}"></label>
    <p class="cp-hint"></p><button class="cp-btn is-big">${T('สร้างลิงก์', 'Make the link')}</button></form>`, 'is-gift');
  const f = el.querySelector('form'), say = f.querySelector('.cp-hint'), go = f.querySelector('button');
  const sum = () => { const box = f.elements.ny ? f.elements.ny.value : '', n = Number(f.elements.n.value) * (box ? 1 : Number(f.elements.each.value)), left = box ? nyFree(box) : packs, over = n > left;
    f.querySelector('.cp-gf-n em').textContent = box ? T('ให้กี่คน', 'For how many') : T('แจกกี่ซอง', 'How many packs'); f.querySelector('.cp-gf-e').hidden = !!box; say.classList.toggle('is-over', over); go.disabled = over;
    say.innerHTML = over ? T(`การ์ดเหลือ ${num(left)} ใบ ไม่พอสำหรับ ${num(n)} ใบ`, `Only ${num(left)} cards are left: not enough for ${num(n)}`) : T(`ใช้การ์ดรวม ${num(n)} ใบ จากที่เหลือ ${num(left)} ใบ<br>รับได้บัญชีละ 1 ซอง`, `${num(n)} cards of the ${num(left)} left<br>One pack an account`);
    if (box && !over) say.innerHTML = T(`เปิดได้บัญชีละ 1 ใบ ใครเปิดลายนี้ไปแล้วเปิดซ้ำไม่ได้<br>ลายนี้ยังให้ได้อีก ${num(left)} ใบ`, `One an account, and none for who has opened this box<br>${num(left)} more can be given of this look`); };
  f.addEventListener('input', sum); if (ny) f.elements.n.value = 1; sum();
  f.onsubmit = async (e) => { e.preventDefault(); go.disabled = true; const box = f.elements.ny ? f.elements.ny.value : '';
    try { const r = await api('/gift/new', { n: Number(f.elements.n.value), ...(box ? { ny: box } : { each: Number(f.elements.each.value) }), days: Number(f.elements.days.value), name: f.elements.name.value }); me.gifts = r.gifts; draw(); giftMade(r.code); }
    catch (err) { go.disabled = false; X.toast(err.message === 'lot' ? T('การ์ดในล็อตเหลือไม่พอ', 'Not enough cards are left') : err.message === 'many' ? T('มีลิงก์ที่ยังแจกอยู่ครบ 30 อันแล้ว ปิดบางอันก่อน', '30 links are open: close some first') : T('สร้างไม่ได้ ลองใหม่อีกครั้ง', 'Could not make it, try again')); } };
}
function giftMade(c) {
  const g = me.gifts.find((x) => x.c === c);
  sheet(`<h2 class="cp-sh">${T('ลิงก์พร้อมแจกแล้ว', 'The link is ready')}</h2>${giftPic(g)}
    <p class="cp-hint">${g.ny ? T(`เปิดกล่อง${esc(nyName(g.ny))}ได้ ${num(g.n)} คน คนละ 1 ใบ<br>รับได้ถึง ${giftDay(g.exp)}`, `${num(g.n)} can open the ${esc(nyName(g.ny))} box, one card each<br>Until ${giftDay(g.exp)}`) : T(`แจก ${num(g.n)} ซอง ซองละ ${g.each} ใบ ใครกดก่อนได้ก่อน<br>รับได้ถึง ${giftDay(g.exp)}`, `${num(g.n)} packs of ${g.each}, first come first served<br>Until ${giftDay(g.exp)}`)}</p>
    <button class="cp-gf-l" data-cp="gift-copy" data-c="${c}" data-noloc>${esc(giftLink(c).replace(/^https?:\/\//, ''))}</button>
    <div class="cp-acts"><button class="cp-btn" data-cp="gift-send" data-c="${c}">${T('ส่งลิงก์', 'Send link')}</button><button class="cp-btn is-quiet" data-cp="gift-copy" data-c="${c}">${T('คัดลอกลิงก์', 'Copy link')}</button></div>`, 'is-gift');
}
function giftEndAsk(c) {
  sheet(`<h2 class="cp-sh">${T('ปิดลิงก์นี้ไหม?', 'Close this link?')}</h2><p class="cp-hint">${T('คนที่ยังไม่ได้รับจะกดรับไม่ได้อีก และเปิดใหม่ไม่ได้<br>คนที่รับไปแล้วยังแกะซองได้ตามปกติ', 'Nobody more can take a pack, and it cannot be opened again.<br>Packs already taken stay with their owners.')}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="gift-end-go" data-c="${c}">${T('ปิดลิงก์', 'Close it')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-gift');
}
/* what the reader finds behind the link */
const giftPic = (g, off) => g && g.ny && data && data.ny ? `<img class="cp-nyg is-l${off ? ' is-off' : ''}" src="${nyImg({ id: g.ny })}" width="360" height="360" alt="">${g.name ? `<p class="cp-gift-nm" data-noloc>${esc(g.name)}</p>` : ''}` : `<div class="cp-gift-p${off ? ' is-off' : ''}" style="--p1:${PACK_COLORS.gift[0]};--p2:${PACK_COLORS.gift[1]}" aria-hidden="true"><span class="cp-pk-ic">🎁</span></div>${g && g.name ? `<p class="cp-gift-nm" data-noloc>${esc(g.name)}</p>` : ''}`;
function giftSheet(c, g) {
  if (g && g.ny && g.st !== 'none') { nyLate(c, g); return; }
  const st = g ? g.st : 'none', mine = me && (me.packs.gift || []).find((x) => x.c === c);
  const [h, p] = st === 'ok' ? [T('มีซองการ์ดให้คุณ', 'A pack of cards for you'), T(`สุ่มการ์ดเมมเบอร์ ${g.each} ใบ รับได้คนละ 1 ซอง<br>มีจำนวนจำกัด ใครกดก่อนได้ก่อน`, `${g.each} member card${g.each > 1 ? 's' : ''}, drawn by chance. One pack each<br>First come, first served`)]
    : st === 'had' ? (mine ? [T('ซองนี้เป็นของคุณแล้ว', 'This pack is yours'), T('ยังไม่ได้แกะ เปิดได้เลย', 'Not opened yet: go ahead')] : [T('คุณรับซองนี้ไปแล้ว', 'You have had this one'), T('รับได้คนละ 1 ซอง การ์ดอยู่ในอัลบั้มของคุณ', 'One pack each. The cards are in your album')])
    : st === 'out' ? [T('หมดแล้ว', 'All gone'), T('ซองถูกรับไปครบทุกซองแล้ว ไว้เจอกันรอบหน้า', 'Every pack has been taken. See you next time')]
    : st === 'ended' ? [T('ปิดรับแล้ว', 'This one has closed'), T('ลิงก์นี้หมดเวลารับซองแล้ว', 'The time to take a pack is over')]
    : [T('ลิงก์นี้ใช้ไม่ได้', 'This link does not work'), T('ลองเช็กลิงก์อีกครั้ง', 'Check the link once more')];
  sheet(`<h2 class="cp-sh">${h}</h2>${giftPic(g, st !== 'ok' && !mine)}<p class="cp-hint">${p}</p><div class="cp-acts">${
    st === 'ok' ? (X.uid ? `<button class="cp-btn is-big" data-cp="gift-take" data-c="${esc(c)}">${T('รับซอง', 'Take the pack')}</button>` : `<button class="cp-btn is-big" data-cp="signin">${T('เข้าสู่ระบบเพื่อรับซอง', 'Sign in to take it')}</button>`)
    : mine ? `<button class="cp-btn is-big" data-cp="open" data-kind="gift" data-c="${esc(c)}" data-n="${mine.each}">${T('เปิดซอง', 'Open the pack')}</button>`
    : `<button class="cp-btn is-quiet" data-cp="close">${X.uid ? T('ดูซองอื่นของฉัน', 'See my other packs') : T('ปิด', 'Close')}</button>`}</div>${st === 'ok' && !X.uid ? `<p class="cp-hint is-foot">${T('ยังไม่มีบัญชีก็สมัครได้ฟรี', 'No account yet? Making one is free')}</p>` : ''}`, 'is-gift');
}
/* a New Year box opened after its hours, by the owner's link (1 Jan 2027): opened as on the night, `nyBox` */
function nyLate(c, g) {
  const st = g.st, nm = esc(nyName(g.ny)), had = st === 'had' && g.k && me && me.album[g.k];
  const [h, p] = st === 'ok' ? [T(`กล่อง${nm}ยังรอคุณอยู่`, `The ${nm} box waited for you`), T('เปิดย้อนหลังได้ คนละ 1 ใบ<br>มีจำนวนจำกัด ใครเปิดก่อนได้ก่อน', 'Open it late: one card each<br>First come, first served')]
    : st === 'had' ? [T('คุณเปิดกล่องนี้ไปแล้ว', 'You have opened this box'), T(`ลาย${nm}เปิดได้บัญชีละ 1 ครั้ง`, `${nm}: once for each account`)]
    : st === 'out' ? [T('หมดแล้ว', 'All gone'), T('กล่องจากลิงก์นี้ถูกเปิดครบแล้ว<br>ลายนี้ยังแลกกับเพื่อนได้', 'Every box of this link has been opened<br>You can still swap with a friend for this look')]
    : [T('ปิดรับแล้ว', 'This one has closed'), T('ลิงก์นี้หมดเวลาแล้ว<br>ลายนี้ยังแลกกับเพื่อนได้', 'The time for this link is over<br>You can still swap with a friend for this look')];
  sheet(`<h2 class="cp-sh">${h}</h2>${giftPic(g, st !== 'ok')}<p class="cp-hint">${p}</p><div class="cp-acts">${
    st === 'ok' ? (X.uid ? `<button class="cp-btn is-big" data-cp="nyo" data-id="${esc(g.ny)}" data-c="${esc(c)}">${T('เปิดกล่อง', 'Open the box')}</button>` : `<button class="cp-btn is-big" data-cp="signin">${T('เข้าสู่ระบบเพื่อเปิดกล่อง', 'Sign in to open it')}</button>`)
    : `${had ? `<button class="cp-btn" data-cp="card" data-k="${esc(g.k)}">${T('ดูการ์ดของฉัน', 'See my card')}</button>` : ''}<button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button>`}</div>${st === 'ok' && !X.uid ? `<p class="cp-hint is-foot">${T('ยังไม่มีบัญชีก็สมัครได้ฟรี', 'No account yet? Making one is free')}</p>` : ''}`, 'is-gift');
}
async function openGift(c) {
  let g = null;
  try { g = await api('/gift?c=' + encodeURIComponent(c)); } catch (e) { if (e.message !== 'none') { X.toast(T('เปิดลิงก์ไม่ได้ ลองใหม่อีกครั้ง', "Couldn't open the link, try again")); return; } }
  giftSheet(c, g);
}
/* signed out: told only once it is sure nobody is signed in, or a reader's own page would ask them to sign in for a moment */
async function guestGift(turn) {
  for (let i = 0; i < 40 && !X.guest(); i++) await new Promise((ok) => setTimeout(ok, 200));
  if (turn !== mounts || !X.guest()) return;
  const r = await fetch(`${X.api}/cards/gift?c=${encodeURIComponent(X.gift)}`, { cache: 'no-store' }).catch(() => null);
  if (!r || turn !== mounts || !root.isConnected || !(r.ok || r.status === 404)) return;
  giftSheet(X.gift, r.ok ? await r.json() : null);
}
async function takeGift(b) {
  const c = b.dataset.c; if (me.same) { boxSheet(); return; }
  b.disabled = true; SND.wake();
  try { const r = await api('/gift/take', { c }); me.packs = keepP(r.packs); if (r.gifts) me.gifts = r.gifts; X.badge(me.packs, me.album, me.badges); draw(); X.clearTrade();
    if (me.packs.out) { closeSheet(); X.toast(T('รับซองแล้ว เก็บไว้ในแท็บซอง', 'Yours: it waits in the Packs tab')); return; }
    const g = me.packs.gift.find((x) => x.c === c); closeSheet(); openPack('gift', { c, n: g.each }); }
  catch (e) { if (['out', 'ended', 'had', 'none'].includes(e.message)) openGift(c); else if (e.message === 'same-box') boxSheet(); else { b.disabled = false; X.toast(T('รับไม่ได้ ลองใหม่อีกครั้ง', "Couldn't take it, try again")); } }
}

/* ---------- against spare accounts (the owner, 27 Dec 2026) ----------
   One mailbox opens packs for one account; the Worker holds to it, this only says so. The e-mail itself is verified when the account is made
   (`renderVerify` in index.html), never here (the owner, the same day). */
/* a mailbox opens packs for one account only: a.b@gmail.com and ab+1@gmail.com are the same box */
function boxSheet() {
  sheet(`<h2 class="cp-sh">${T('อีเมลนี้ใช้แกะซองกับบัญชีอื่นแล้ว', 'This mailbox already opens packs')}</h2><p class="cp-vf-m" data-noloc>${esc(X.mail())}</p><p class="cp-hint">${T('อีเมลที่เข้ากล่องเดียวกันแกะซองได้บัญชีเดียว<br>เข้าสู่ระบบด้วยบัญชีแรกที่เคยแกะซองนะ', 'Addresses that reach one mailbox open packs with one account<br>Sign in with the account that opened them first')}</p>
    <div class="cp-acts"><button class="cp-btn is-quiet" data-cp="close">${T('เข้าใจแล้ว', 'Got it')}</button></div>`, 'is-gift');
}
/* an account that gets no new cards for now (worker/gate.js; the owner, 29 Dec 2026): held by the owner, or at a throw-away mail service or one the owner has shut.
   It keeps its album, gives, takes and swaps. How many of one name may play is never said here */
const HOLD = new Set(['open', 'wk-pick', 'play', 'box', 'gift-take', 'act-send']);
const holdSay = () => (me.hold === 'mail' ? [T('ใช้อีเมลนี้เปิดซองยังไม่ได้', 'This address cannot open packs yet'), T('ระบบการ์ดรับ Gmail, Hotmail, Outlook, iCloud, Yahoo และอีเมลสถานศึกษาไทย อีเมลอื่นให้เชื่อมบัญชี Google ก่อน การ์ดที่มีอยู่ไม่หาย และยังให้ รับ และแลกกับเพื่อนได้', 'The cards take Gmail, Hotmail, Outlook, iCloud, Yahoo and Thai school addresses. With any other, link a Google account first. The cards you have stay yours, and you can still give, take and trade.')]
  : [T('บัญชีนี้เปิดซองใหม่ไม่ได้', 'This account cannot open new packs'), (me.hold === 'many' ? T('ดูเหมือนบัญชีนี้เป็นหนึ่งในหลายบัญชีของคนเดียวกัน ', 'This looks like one of several accounts of one person. ') : T('มีหลายบัญชีที่ชื่ออีเมลคล้ายกับบัญชีนี้ ', 'Several accounts have an address much like this one. ')) + T('ตอนนี้เปิดซองใหม่ไม่ได้ แต่ยังให้ รับ และแลกการ์ดกับเพื่อนได้ตามปกติ ถ้าคุณใช้บัญชีเดียว แจ้งอีเมลนี้มาทางช่องความคิดเห็นในหน้าโปรไฟล์', 'You cannot open new packs for now, but you can still give, take and trade cards with friends. If this is your only account, tell us this address in the feedback box on your profile.')]);
const holdGo = () => (me.hold === 'mail' ? `<button class="cp-btn" data-cp="google">${T('เชื่อมบัญชี Google', 'Link Google')}</button>` : '');
const holdCard = () => { if (!me.hold) return ''; const [h, p] = holdSay(); return `<section class="cp-held"><h2>${h}</h2><p>${p}</p>${holdGo()}</section>`; };
function holdSheet() { if (!me || !me.hold) return; const [h, p] = holdSay(); sheet(`<h2 class="cp-sh">${h}</h2><p class="cp-vf-m" data-noloc>${esc(X.mail())}</p><p class="cp-hint">${p}</p><div class="cp-acts">${holdGo()}<button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-gift'); }
async function holdGoogle(b) {   // the Google window is asked for first of all on the press, or Safari blocks it
  const go = X.linkGoogle(); b.disabled = true; const err = await go; b.disabled = false; if (err) { X.toast(err); return; }
  me = await api('/me').catch(() => me); X.badge(me.packs, me.album, me.badges); closeSheet(); draw(); if (!me.hold) X.toast(T('เชื่อมแล้ว เปิดซองได้เลย', 'Linked: you can open packs now'));
}
/* the owner's: accounts whose addresses look alike, the mail services and all on hold. Asked for only when the card is unfolded; the Worker sends them with the middle hidden */
let alike = null;
/* and who gets cards for nothing from others and never gives any back (the owner, 27 Dec 2026): counted since that day */
let gave = null;
/* a reader says a card is lost (27 Dec 2026): every card given out counted against the albums, and where one of them is. The owner's alone, and it only reads */
let found = null, foundOpen = false, foundQ = '', foundK = '';
function foundCard() {
  if (!me.lot) return '';
  const r = found, who = (m) => `<span data-noloc>${esc(m || T('ไม่ทราบอีเมล', 'No address'))}</span>`, bad = r && !r.err ? r.miss.reduce((a, x) => a + Math.abs(x.n), 0) + r.twice : 0;
  return `<section class="cp-lot"><details class="cp-lot-each cp-al" data-al="find"${foundOpen ? ' open' : ''}><summary>${T('ตามหาการ์ด', 'Find a card')}<span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you see this')}</span></summary>${!r ? `<p>${T('กำลังโหลด…', 'Loading…')}</p>` : r.err ? `<p>${T('โหลดไม่ได้ ปิดแล้วเปิดใหม่อีกครั้ง', "Couldn't load it: fold and unfold to try again")}</p>`
    : `<p><b>${bad ? T(`จำนวนไม่ตรง ${num(bad)} ใบ`, `${num(bad)} do not add up`) : T('การ์ดอยู่ครบทุกใบ', 'Every card is there')}</b><br>${T(`ออกไปแล้ว ${num(r.out)} ใบ อยู่ในอัลบั้ม ${num(r.held)} ใบ`, `${num(r.out)} given out, ${num(r.held)} in albums`)}</p>
      <input class="cp-find cp-fc" type="search" placeholder="${T('ชื่อเมมเบอร์ และชื่อเพลง', 'A member, and a song')}" autocomplete="off" autocorrect="off" value="${esc(foundQ)}"><div class="cp-fc-l">${foundList()}</div>`}</details></section>`;
  function foundList() { return foundRows() + (foundK ? foundAt(who) : ''); }
}
const foundName = (k) => { const { f, id } = parse(k); return `<span data-noloc>${esc(X.nick(X.member(id) || {}) || id)} · ${esc(setName(setOf(k)))}</span><small>${FIN[f][1]} ${FIN[f][0]}</small>`; };
const foundRows = () => { const q = foundQ.trim(); return !q || foundK ? '' : [...ALL].flatMap((f) => findCards(q, '', f).map((x) => `${x}:${f}`)).slice(0, 24).map((k) => `<button type="button" class="cp-fc-b" data-cp="find-k" data-k="${esc(k)}">${foundName(k)}</button>`).join('') || `<p>${T('ไม่พบการ์ดนี้', 'No such card')}</p>`; };
function foundAt(who) {
  const c = found.card; if (!c || c.k !== foundK) return `<div class="cp-al-g"><div>${foundName(foundK)}</div><small>${T('กำลังโหลด…', 'Loading…')}</small></div>`;
  const miss = c.out - c.at.reduce((a, x) => a + x.n, 0), line = (l, h) => l.length ? `<b>${h}</b>${l.join('')}` : '';
  return `<div class="cp-al-g"><div>${foundName(foundK)}</div>${line(c.at.map((x) => `<div>${who(x.m)}<small>${num(x.n)}${T(' ใบ', '')}</small></div>`), T(`อยู่ในอัลบั้ม (ออกไปแล้ว ${num(c.out)} ใบ)`, `In albums (${num(c.out)} given out)`)) || `<b>${c.out ? '' : T('ยังไม่มีใครได้ใบนี้', 'Nobody has drawn it')}</b>`}${miss > 0 ? `<b>${T(`หาไม่เจอ ${num(miss)} ใบ`, `${num(miss)} not found`)}</b>` : miss ? `<b>${T(`เกินมา ${num(-miss)} ใบ`, `${num(-miss)} too many`)}</b>` : ''}</div>
    ${c.offers.length ? `<div class="cp-al-g">${line(c.offers.map((x) => `<div>${who(x.m)}<small>${x.gift ? T('ให้ฟรี', 'A gift') : T('แลก', 'A swap')}${x.n > 1 ? ` · ${num(x.n)}${T(' ใบ', '')}` : ''}</small></div>`), T('อยู่ในลิงก์ที่ยังไม่มีคนรับ', 'In links nobody has taken yet'))}</div>` : ''}
    ${c.given.length ? `<div class="cp-al-g">${line(c.given.map((x) => `<div>${who(x.from)}<span>→</span>${who(x.to)}<small>${new Date(x.at).toLocaleString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })}</small></div>`), T('เคยให้ฟรี', 'Given for nothing'))}</div>` : ''}`;
}
async function findK(k) {
  foundK = k; foundPaint(); try { const r = await api('/find?k=' + encodeURIComponent(k)); found = { ...r, card: { ...r.card, k } }; } catch (e) { foundK = ''; X.toast(T('โหลดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load it, try again")); }
  foundPaint();
}
function foundPaint() { const l = root.querySelector('.cp-fc-l'), box = document.createElement('div'); if (!l) return; box.innerHTML = foundCard(); l.innerHTML = box.querySelector('.cp-fc-l').innerHTML; }
/* the albums' copies, and turning the whole bank back (the owner, 28 Dec 2026; worker/cardback.js). The owner's alone */
let net = null, netOpen = false, netTo = null;
const bkDay = (t) => new Date(t).toLocaleString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }) + (X.en ? '' : ' น.');
function netCard() {
  if (!me.lot) return '';
  const r = net, l = r && r.last, c = r && r.copies && r.copies[0], g = r && r.log && r.log[0], late = !c || Date.now() - c.at > 13 * 36e5;
  return `<section class="cp-lot"><details class="cp-lot-each cp-al" data-al="net"${netOpen ? ' open' : ''}><summary>${T('สำรองอัลบั้ม', 'Copies of the albums')}<span>🔒 ${T('เห็นเฉพาะคุณ', 'Only you see this')}</span></summary>${!r ? `<p>${T('กำลังโหลด…', 'Loading…')}</p>` : r.err ? `<p>${T('โหลดไม่ได้ ปิดแล้วเปิดใหม่อีกครั้ง', "Couldn't load it: fold and unfold to try again")}</p>`
    : `<p><b${late || (l && l.err) ? ' class="cp-bad"' : ''}>${l && l.err ? T('สำรองครั้งล่าสุดไม่สำเร็จ', 'The last copy failed') : !c ? T('ยังไม่มีสำเนา', 'No copy yet') : late ? T('ไม่ได้สำรองนานเกินไป', 'No copy for too long') : T('สำรองไว้เรียบร้อย', 'All copied')}</b>${c ? `<br>${T(`ล่าสุด ${bkDay(c.at)}`, `Last ${bkDay(c.at)}`)}<br>${T(`${num(c.m)} บัญชี การ์ด ${num(c.held)} ใบ${c.fit ? ' ครบทุกใบ' : ''}`, `${num(c.m)} accounts, ${num(c.held)} cards${c.fit ? ', every one there' : ''}`)}` : ''}</p>
      <div class="cp-al-g"><div><span>${T('สำเนาที่เก็บไว้', 'Copies kept')}</span><small>${T(`${num(r.copies.length)} ชุด`, num(r.copies.length))}</small></div><div><span>${T('ลองกู้คืนจริงล่าสุด', 'Last tried out')}</span><small${r.tried && r.tried.err ? ' class="cp-bad"' : ''}>${r.tried ? `${r.tried.ok ? T('ผ่าน', 'Passed') : T('ไม่ผ่าน', 'Failed')} · ${bkDay(r.tried.at)}` : T('ยังไม่ได้ลอง', 'Not yet')}</small></div></div>
      ${g ? `<div class="cp-al-g"><b>${g.how === 'undo' ? T('ยกเลิกการย้อนแล้ว', 'The turn was undone') : T(`ย้อนกลับไป ${bkDay(g.to)}`, `Turned back to ${bkDay(g.to)}`)}</b><div><small>${T(`ทำเมื่อ ${bkDay(g.at)}`, `Done ${bkDay(g.at)}`)}</small></div>${g.un && g.how !== 'undo' ? `<button class="cp-btn is-quiet cp-gvb" data-cp="net-undo" data-at="${g.at}">${T('ยกเลิกการย้อน', 'Undo it')}</button>` : ''}</div>` : ''}
      <div class="cp-bk"><button class="cp-btn is-quiet" data-cp="net-copy">${T('สำรองตอนนี้', 'Copy now')}</button><button class="cp-btn is-quiet" data-cp="net">${T('ย้อนเวลา', 'Turn back')}</button></div>
      <p>${T('สำรองเองวันละ 4 ครั้ง เก็บไว้ 14 วัน<br>ย้อนได้ไม่เกิน 29 วัน อาจกลับไปก่อนเวลาที่เลือกราว 2 นาที', 'Copied four times a day and kept 14 days<br>Can be turned back up to 29 days, landing up to two minutes before the time picked')}</p>`}</details></section>`;
}
const thLocal = (t) => new Date(t + 7 * 36e5).toISOString().slice(0, 16), ofLocal = (s) => Date.parse(s + ':00+07:00');
function netForm() {
  if (!net || !net.copies) return;
  const now = Date.now(), quick = [[10, T('10 นาทีก่อน', '10 minutes ago')], [60, T('1 ชั่วโมงก่อน', '1 hour ago')], [1440, T('เมื่อวานเวลานี้', 'This time yesterday')]];
  const el = sheet(`<h2 class="cp-sh">${T('ย้อนระบบการ์ดกลับไปเวลาไหน', 'Turn the cards back to when?')}</h2><form class="cp-gf">
    <div><em>${T('เลือกเร็ว', 'Quickly')}</em><div class="cp-gf-p" role="radiogroup">${quick.map(([v, t]) => `<label><input type="radio" name="q" value="${v}"${v === 60 ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    <label><em>${T('หรือเลือกวันและเวลา (เวลาไทย)', 'Or a day and time (Thailand)')}</em><input name="at" type="datetime-local" min="${thLocal(net.from + 6e4)}" max="${thLocal(now)}" value="${thLocal(now - 36e5)}" required></label>
    <p class="cp-hint">${T('ใช้ตอนข้อมูลเสียหาย หรือกดปล่อยล็อตผิด<br>มีผลกับการ์ดของทุกคน ไม่ใช่บัญชีเดียว', 'For damaged data, or a lot let out by mistake<br>It changes everyone\'s cards, not one account\'s')}</p><button class="cp-btn is-big">${T('ต่อไป', 'Next')}</button>
    ${net.copies.length ? `<details class="cp-bk-c"><summary>${T('ย้อนเวลาไม่ได้? ใช้สำเนาแทน', "Can't turn back? Use a copy")}</summary>${net.copies.slice(0, 12).map((c) => `<button type="button" data-cp="net-key" data-k="${esc(c.key)}"><span>${bkDay(c.at)}</span><small>${T(`${num(c.m)} บัญชี · ${num(c.held)} ใบ`, `${num(c.m)} accounts · ${num(c.held)} cards`)}</small></button>`).join('')}</details>` : ''}</form>`, 'is-gift is-net');
  const f = el.querySelector('form');
  f.addEventListener('input', (e) => { if (e.target.name === 'q') f.elements.at.value = thLocal(Date.now() - e.target.value * 6e4); else if (e.target.name === 'at') f.querySelectorAll('[name="q"]').forEach((x) => { x.checked = false; }); });
  f.onsubmit = (e) => { e.preventDefault(); const at = ofLocal(f.elements.at.value); if (!(at > net.from && at < Date.now())) { X.toast(T('ย้อนไปเวลานั้นไม่ได้', 'That time is out of reach')); return; } askNet({ act: 'turn', at }, at); };
}
/* asked once more, with what is lost said first */
function askNet(b, t) {
  netTo = b; const undo = b.act === 'undo';
  const el = sheet(`<h2 class="cp-sh">${undo ? T('ยกเลิกการย้อนครั้งล่าสุดไหม?', 'Undo the last turn?') : T(`ย้อนกลับไป ${bkDay(t)} ไหม?`, `Turn back to ${bkDay(t)}?`)}</h2>
    <p class="cp-hint">${undo ? T('การ์ดของทุกคนจะกลับไปเป็นเหมือนก่อนย้อน<br>สิ่งที่เกิดขึ้นหลังจากย้อนจะหายไป', "Everyone's cards go back to how they were before it<br>What has happened since is lost") : T('ทุกอย่างหลังเวลานี้จะหายไป ทั้งซองที่แกะ<br>การแลก การ์ดที่ให้กัน ตรา และล็อตที่ปล่อย', 'Everything after it is lost: packs opened,<br>swaps, gifts, badges and lots let out')}<br>${T('แฟน ๆ จะไม่ได้รับแจ้ง ควรประกาศบอกก่อน', 'Nobody is told, so say so first')}</p>
    <label class="cp-bk-ok"><input type="checkbox"><span>${T('เข้าใจแล้ว มีผลกับการ์ดของทุกคน', "I understand: this changes everyone's cards")}</span></label>
    <div class="cp-acts"><button class="cp-btn" data-cp="net-go" disabled>${undo ? T('ยกเลิกการย้อน', 'Undo it') : T('ย้อนเลย', 'Turn back')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-gift');
  el.querySelector('.cp-bk-ok input').onchange = (e) => { el.querySelector('[data-cp="net-go"]').disabled = !e.target.checked; };
}
async function goNet(b) {
  if (!netTo || b.disabled) return; b.disabled = true; b.textContent = T('กำลังทำ…', 'Working…'); let said;
  try { net = await api('/back', netTo); said = T('เรียบร้อย การ์ดกลับไปตามเวลาที่เลือกแล้ว', 'Done: the cards are as they were then'); }
  catch (e) { said = e.message === 'copy' ? T('สำรองก่อนย้อนไม่สำเร็จ จึงยังไม่ได้ย้อน', 'No copy could be made first, so nothing was changed') : e.message === 'changed' ? T('มีการย้อนครั้งใหม่กว่านี้แล้ว', 'It has been turned back again since') : T('ทำไม่สำเร็จ ดูสถานะล่าสุดก่อนลองใหม่', 'It did not go through: look again before trying'); net = await api('/back').catch(() => ({ err: 1 })); }
  netTo = null; me = await api('/me').catch(() => me); X.badge(me.packs, me.album, me.badges); closeSheet(); if (view === 'packs') draw(); X.toast(said);
}
async function netCopy(b) {
  b.disabled = true; b.textContent = T('กำลังสำรอง…', 'Copying…');
  try { net = await api('/back', { act: 'copy' }); X.toast(T('สำรองแล้ว', 'Copied')); } catch (e) { net = await api('/back').catch(() => ({ err: 1 })); X.toast(T('สำรองไม่สำเร็จ ลองใหม่อีกครั้ง', 'The copy failed, try again')); }
  if (view === 'packs') draw();
}
const gvDay = (t) => new Date(t).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
function gaveList() {
  const who = (x) => `<span data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'No address'))}</span>`, fins = (x) => [...HI].filter((f) => x[f]).map((f) => `${FIN[f][1]} ${num(x[f])}`).concat(x.ny ? `${FIN.n[1]} ${num(x.ny)}` : []).join('  ');
  return `${gave.to.map((g) => `<div class="cp-al-g is-gave"><b>${who(g)}</b><div><small>${T(`ได้ฟรี ${num(g.sum)} ใบ จาก ${num(g.by || g.from.length)} บัญชี · แกะเอง ${num(g.n)} ซอง`, `Given ${num(g.sum)} by ${num(g.by || g.from.length)} account${(g.by || g.from.length) > 1 ? 's' : ''} · ${num(g.n)} packs of their own`)}</small></div>
      ${g.from.map((x) => `<div class="cp-gvf"><span>← ${who(x)}${x.like ? ` <i>${T('อีเมลคล้ายกัน', 'looks alike')}</i>` : ''}</span><small>${fins(x)} · ${gvDay(x.at)}${x.back ? ` · ${T(`ให้กลับ ${num(x.back)}`, `${num(x.back)} back`)}` : ''}</small></div>`).join('')}${g.by > g.from.length ? `<div class="cp-gvf"><small>${T(`และอีก ${num(g.by - g.from.length)} บัญชี`, `and ${num(g.by - g.from.length)} more`)}</small></div>` : ''}${g.can && sum3(g.can) + (g.can.x || 0) ? `<button class="cp-btn is-quiet cp-gvb" data-cp="gave-back" data-a="${esc(g.a)}">${T('ดึงการ์ดคืน', 'Take the cards back')}</button>` : ''}</div>`).join('')}
      <p class="cp-ac-n">${T('นับเฉพาะการ์ดที่ให้ฟรีตั้งแต่ 27 ธ.ค. 2569 ไม่นับการแลก ขึ้นเมื่อได้ตั้งแต่ 3 ใบโดยไม่เคยให้กลับ หรืออีเมลคล้ายกัน เพื่อนให้กันก็เป็นแบบนี้ได้', 'Cards given for nothing since 27 Dec 2026, never swaps. Shown from 3 cards with none given back, or when the addresses look alike. Friends do this too.')}</p>`;
}
/* the owner takes back what an account was given one way (their word, 27 Dec 2026): asked once more, since it cannot be undone */
function askGave(a) {
  const g = gave && gave.to && gave.to.find((x) => x.a === a); if (!g) return;
  const n = sum3(g.can) + (g.can.x || 0), rest = g.sum - n;
  sheet(`<h2 class="cp-sh">${T(`ดึงการ์ดคืน ${num(n)} ใบไหม?`, `Take ${num(n)} card${n > 1 ? 's' : ''} back?`)}</h2><p class="cp-gvm" data-noloc>${esc(g.m)}</p><p class="cp-gvn">${[...ALL].filter((f) => g.can[f]).map((f) => `<span>${FIN[f][1]} ${FIN[f][0]} <b>${num(g.can[f])}</b></span>`).join('')}</p>
    <p class="cp-hint">${T('การ์ดจะออกจากอัลบั้มของบัญชีนี้ กลับเข้าล็อตให้คนอื่นสุ่มเจอได้<br>ทำแล้วย้อนกลับไม่ได้ และระบบไม่ได้แจ้งเจ้าของบัญชี', 'They leave this album for the lot, where anyone may draw them.<br>This cannot be undone, and the account is not told.')}${rest > 0 ? `<br>${T(`อีก ${num(rest)} ใบไม่อยู่กับบัญชีนี้แล้ว ดึงคืนไม่ได้`, `${num(rest)} more are no longer there`)}` : ''}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="gave-go" data-a="${esc(a)}" data-n="${g.sum}">${T(`ดึงคืน ${num(n)} ใบ`, `Take ${num(n)} back`)}</button><button class="cp-btn is-quiet" data-cp="gd" data-k="gave">${T('ยังก่อน', 'Not yet')}</button></div>`);
}
async function takeGave(b) {
  b.disabled = true; let said;
  try { const r = await api('/gave/back', { a: b.dataset.a, sum: +b.dataset.n }); me.lot = r.lot; said = T(`ดึงคืนเข้าล็อตแล้ว ${num(r.n)} ใบ`, `${num(r.n)} back in the lot`); }
  catch (e) { if (e.message !== 'changed') { b.disabled = false; X.toast(T('ดึงคืนไม่ได้ ลองใหม่อีกครั้ง', "Couldn't take them back, try again")); return; } said = T('จำนวนเพิ่งเปลี่ยนไป ดูรายการล่าสุดก่อน', 'The figures have just changed: look again first'); }
  gave = await api('/gave').catch(() => ({ err: 1 })); if (view === 'packs') draw(); gdSheet('gave'); X.toast(said);
}
const alDay = (t) => new Date(t).toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const alWhy = (y) => ({ own: T('คุณพักเอง', 'by you'), dev: T('เครื่องเดียวกับบัญชีอื่น', 'shares a device'), gone: T('ไม่เหลือการ์ดเลย', 'no card left'), go: T('ชื่อคล้ายกัน', 'a name alike') }[y] || '');
const alSt = (x, go) => (go && x.y === 'go' && x.st === 'hold' ? x.mail ? ` <i>${T('ต้องเชื่อม Google', 'needs Google')}</i>` : '' : x.st === 'hold' ? ` <i class="is-hold">${alWhy(x.y) || T('พักอยู่', 'on hold')}</i>` : x.st === 'ok' ? ` <i>${T('อนุญาตแล้ว', 'let through')}</i>` : x.mail ? ` <i class="is-hold">${T('กันที่เมล', 'mail shut')}</i>` : '');
const alRow = (x, go) => `<span data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'No address'))}${alSt(x, go)}</span><small>${T(`แกะ ${num(x.n)} ซอง`, `${num(x.n)} opened`)} · ${T(`มี ${num(x.c)} ใบ`, `${num(x.c)} cards`)} · <time data-a="${esc(x.a || '')}">${T('มา', 'since')} ${alDay(x.t)}</time></small>`;
/* probably one person (the owner, 29 Dec 2026): accounts on one device, or on one network at one time, whatever they are called. Clues to look at: nobody is held by it */
let same = null;
const sameLoad = () => { if (!guardOpen) { same = null; return Promise.resolve(); } return api('/same').then((r) => { same = r; }, () => { same = { err: 1 }; }).then(() => { if (view === 'packs') draw(); gdPaint(); }); };
const sameWhy = (g) => [g.dev ? T('เครื่องเดียวกัน', 'One device') : '', g.ip ? T('เน็ตเดียวกันในเวลาใกล้กัน', 'One network, close in time') : '', g.name ? T('ชื่ออีเมลคล้ายกัน', 'Names alike') : '', g.odd ? T(`เมลที่ระบบไม่รู้จัก ${num(g.odd)}`, `${num(g.odd)} at unknown mail services`) : '',
  ...g.to.map((x) => T(`${num(x.n)} บัญชีให้การ์ดฟรีกับ `, `${num(x.n)} gave cards to `) + `<b data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'no address'))}</b>`)].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
const more3 = (g, n) => `${g.slice(0, n).map((x) => `<div>${alRow(x)}</div>`).join('')}${g.length > n ? `<div><small>${T(`และอีก ${num(g.length - n)} บัญชี`, `and ${num(g.length - n)} more`)}</small></div>` : ''}`;
const heldN = (g) => g.filter((x) => x.st === 'hold').length, groupHead = (g) => `<b>${T(`${num(g.length)} บัญชี`, `${num(g.length)} accounts`)}${heldN(g) ? ` · ${T(`พักอยู่ ${num(heldN(g))}`, `${num(heldN(g))} on hold`)}` : ''}</b>`;
const sameWait = (g) => g.sure && g.l.filter((x) => !x.st && !x.mail).length > 1;   // two or more of them that still open packs and the owner has not decided on
function sameList() {
  const l = same.groups, row = (g, i) => `<div class="cp-al-g is-alike">${groupHead(g.l)}<div class="cp-doms cp-sm-w">${sameWhy(g)}</div>${more3(g.l, 3)}<button class="cp-btn is-quiet cp-gvb" data-cp="al-g" data-src="same" data-i="${i}">${T('จัดการกลุ่มนี้', 'Manage')}</button></div>`;
  const of = (f) => l.map((g, i) => (f(g) ? row(g, i) : '')).join(''), n = (f) => l.filter(f).length, done = (g) => g.sure && !sameWait(g), weak = (g) => !g.sure, fold = (k, f, t, p) => (n(f) ? `<details class="cp-sm-l" data-fold="${k}"${folds[k] ? ' open' : ''}><summary>${t}</summary>${p ? `<p>${p}</p>` : ''}${of(f)}</details>` : '');
  return `${of(sameWait) || `<p class="cp-ac-0">${T('ไม่มีกลุ่มที่รอคุณดู', 'No group waits for you')}</p>`}${fold('done', done, T(`จัดการแล้ว ${num(n(done))} กลุ่ม`, `Dealt with (${num(n(done))})`))}${fold('same', weak, T(`เน็ตเดียวกันอย่างเดียว ${num(n(weak))} กลุ่ม`, `One network and nothing more (${num(n(weak))})`), T('เบาะแสนี้อ่อน คนละคนก็ใช้เน็ตมือถือ เน็ตบ้าน หรือ Wi‑Fi ที่งานร่วมกันได้', 'A weak clue: strangers share a phone company, a home or the Wi‑Fi at an event.'))}
    <p class="cp-ac-n">${T(`${same.from ? `เริ่มจดตั้งแต่ ${alDay(same.from)} ` : ''}เก็บไว้ 14 วัน พี่น้องหรือเพื่อนที่ใช้เครื่องเดียวกันก็ขึ้นที่นี่ได้`, `${same.from ? `Noted since ${alDay(same.from)}, ` : ''}kept 14 days. Family or friends on one device show here too.`)}</p>`;
}
/* one address looked up (the owner, 30 Dec 2026, who could not find one in the list). What is typed stays in the page */
let mailQ = '', mailR = null, mailBusy = false;
function mailSay() {
  if (mailBusy) return `<p>${T('กำลังค้น…', 'Looking…')}</p>`;
  const r = mailR; if (!r) return '';
  if (r.err) return `<p>${r.err === 'bad' ? T('พิมพ์อีเมลให้ครบ เช่น name@gmail.com', 'Type the whole address, such as name@gmail.com') : T('ค้นไม่ได้ ลองใหม่อีกครั้ง', "Couldn't look, try again")}</p>`;
  const list = (l, n) => `${l.slice(0, 12).map((x) => `<div>${alRow(x)}</div>`).join('')}${n > 12 ? `<div><small>${T(`และอีก ${num(n - 12)} บัญชี`, `and ${num(n - 12)} more`)}</small></div>` : ''}`, h = r.hand;
  return `<div class="cp-al-g is-alike"><b>${r.me ? T('บัญชีนี้', 'This account') : T('ไม่พบเมลนี้ในระบบการ์ด', 'This address is not among the cards')}</b>${r.me ? `<div>${alRow(r.me)}</div>${r.me.mail ? `<div><small>${T('เปิดซองไม่ได้ เพราะใช้เมลที่กันไว้ เชื่อม Google แล้วเปิดได้เลย', 'Cannot open packs: its mail service is held. Linking Google opens them.')}</small></div>` : ''}<button class="cp-btn is-quiet cp-gvb" data-cp="mq-set">${r.me.mail ? T('ให้บัญชีนี้เปิดซองได้', 'Let this account through') : r.me.st === 'hold' ? T('ปลดพักบัญชีนี้', 'Let this account through') : T('พักบัญชีนี้', 'Put this account on hold')}</button>` : `<div><small data-noloc>${esc(r.m)}</small></div>`}</div>
    <div class="cp-al-g is-alike"><b>${r.short ? T('ชื่ออีเมลสั้นเกินไป เทียบชื่อไม่ได้', 'The name is too short to compare') : r.n ? T(`ชื่อคล้ายกัน ${num(r.n)} บัญชี`, `${num(r.n)} with a name like it`) : T('ไม่มีบัญชีชื่อคล้ายกัน', 'No name like it')}</b>${list(r.l, r.n)}</div>
    ${r.me ? `<div class="cp-al-g is-alike"><b>${h ? T(`อาจเป็นคนเดียวกัน ${num(h.l.length)} บัญชี`, `${num(h.l.length)} may be the same person`) : T('ไม่พบบัญชีที่ใช้เครื่องหรือเน็ตเดียวกัน', 'No account on the same device or network')}</b>${h ? `<div class="cp-doms cp-sm-w">${sameWhy(h)}</div>${list(h.l, h.l.length)}` : ''}</div>` : ''}`;
}
const mailPaint = () => { const l = root && root.querySelector('.cp-mq-l'); if (l) l.innerHTML = mailSay(); };
async function mailAsk(f) {
  mailQ = f.querySelector('input').value.trim(); if (!mailQ || mailBusy) return;
  mailBusy = true; mailPaint(); f.querySelector('input').blur();
  try { mailR = await api('/alike', { mail: mailQ }); } catch (e) { mailR = { err: e.message === 'bad' ? 'bad' : 1 }; }
  mailBusy = false; mailPaint();
}
/* the account looked up is let through, or held, there and then (the owner, 30 Dec 2026): the list below shows a hundred names at most, and it may not be among them */
async function mailSet(b) {
  const x = mailR && mailR.me; if (!x) return; const ok = x.st === 'hold' || !!x.mail; b.disabled = true;
  try { alike = await api('/hold', { ids: [x.a], ok }); me.held = alike.held; } catch (e) { b.disabled = false; X.toast(T('ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 'It did not go through, try again')); return; }
  x.st = ok ? 'ok' : 'hold'; delete x.mail; sameLoad(); if (view === 'packs') draw(); X.toast(ok ? T('ปลดพักแล้ว เปิดซองได้', 'Let through: it can open packs again') : T('พักบัญชีนี้แล้ว', 'On hold'));
}
const mailForm = () => `<form class="cp-mq" novalidate><label for="cp-mq">${T('เช็กอีเมลว่าซ้ำใครไหม', 'Look up an address')}</label><div><input id="cp-mq" type="email" inputmode="email" placeholder="name@gmail.com" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" maxlength="190" value="${esc(mailQ)}"><button class="cp-btn">${T('ค้น', 'Look')}</button></div></form><div class="cp-mq-l" aria-live="polite">${mailSay()}</div>`;
document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('.cp-mq'); if (f) { e.preventDefault(); mailAsk(f); } });
document.addEventListener('input', (e) => { if (e.target.id === 'cp-mq') mailQ = e.target.value; });
/* ---------- one place to look after the accounts (the owner, 30 Dec 2026: จัดระบบใหม่ให้ฉันดูง่าย ๆ) ----------
 * There were three folded cards of long lists. Now one: an address to look up, then what waits for the owner's word, what is shut by itself, and what is there
 * only to be looked at; a line each, with its number, and the list a tap away in a sheet (`gdSheet`). A thing with nothing left to decide moves down by itself */
let guardOpen = false;
const guardLoad = () => Promise.all([api('/alike').then((r) => { alike = r; me.held = r.held; }, () => { alike = { err: 1 }; }), api('/same').then((r) => { same = r; }, () => { same = { err: 1 }; }), api('/gave').then((r) => { gave = r; }, () => { gave = { err: 1 }; })]).then(() => { if (view === 'packs') draw(); gdPaint(); });
const accN = (n) => T(`${num(n)} บัญชี`, `${num(n)} account${n === 1 ? '' : 's'}`), grpN = (n) => T(`${num(n)} กลุ่ม`, `${num(n)} group${n === 1 ? '' : 's'}`), srvN = (n) => T(`${num(n)} เจ้า`, `${num(n)} service${n === 1 ? '' : 's'}`);
/* those the owner is asked to let go together: by name, so the ones alike stand by each other */
const goAt = () => alike.holds.filter((x) => x.y === 'go').sort((a, b) => a.m.localeCompare(b.m));
const lookAt = () => alike.holds.filter((x) => x.y === 'dev' || x.y === 'gone');
/* [key, title, a line about it, its number, 1 when it waits for the owner, 2 when it goes by itself] */
function guardRows() {
  const L = []; if (alike && !alike.err) {
    const g = alike.gate, x = alike.left, bin = g.list.filter((d) => d.tmp && d.s !== 'ok'), odd = g.list.filter((d) => !d.tmp), fresh = odd.filter((d) => !d.s), sus = lookAt().length;
    if (x.n) L.push(['left', T('ปลดพักคนชื่อคล้ายกัน', 'Let go those with names alike'), T('พักไว้ตอนที่ระบบยังดูจากชื่อ ตอนนี้เลิกแล้ว', 'Held while names were a reason, which is over'), accN(x.n), 1]);
    if (sus) L.push(['look', T('พักไว้ให้คุณดู', 'Kept on hold for you to look at'), T('ใช้เครื่องเดียวกับบัญชีอื่น หรือเปิดซองแล้วไม่เหลือการ์ด', 'On one device with another, or opened packs and has no card left'), accN(sus), 1]);
    if (same && !same.err) { const w = same.groups.filter(sameWait).length; if (same.groups.length) L.push(['same', T('น่าจะเป็นคนเดียวกัน', 'Probably one person'), w ? T('หลายบัญชีบนเครื่องเดียว หรือส่งการ์ดไปที่เดียวกัน', 'Several accounts on one device, or giving to the same one') : T('ไม่มีกลุ่มที่รอคุณดู', 'No group waits for you'), grpN(w || same.groups.length), w ? 1 : 0]); }
    if (odd.length || g.all) L.push(['new', T('เมลที่ระบบไม่รู้จัก', 'Mail services not known'), fresh.length ? T('ไม่อยู่ในรายชื่อใช้แล้วทิ้ง เลือกว่าจะให้เล่นไหม', 'On no throw-away list: may they play?') : T('คุณเลือกไว้ครบแล้ว', 'You have been through them all'), srvN(fresh.length || odd.length), fresh.length ? 1 : 0]);
    L.push(['bin', T('เมลใช้แล้วทิ้ง', 'Throw-away mail'), !g.tmp ? T('ตอนนี้โหลดรายชื่อไม่ได้ เมลที่กันไปแล้วยังกันอยู่', 'The list did not load just now. Those already shut stay shut') : bin.length ? T(`${srvN(bin.length)} เชื่อม Google แล้วเปิดซองได้`, `${srvN(bin.length)}, till Google is linked`) : T('ยังไม่มีใครใช้', 'Nobody uses one yet'), accN(bin.reduce((a, d) => a + d.n, 0)), 2]);
    if (alike.held) L.push(['held', T('บัญชีที่พักอยู่ทั้งหมด', 'Every account on hold'), T('ดูเหตุผลและปลดพักได้', 'Why, and a way to let them go'), accN(alike.held), 0]);
    if (alike.groups.length) L.push(['name', T('ชื่ออีเมลคล้ายกัน', 'Names that look alike'), T('ดูไว้เฉย ๆ ไม่มีใครถูกพักเพราะชื่อ', 'Only to look at: nobody is held for a name'), alike.groups.length > 99 ? T('100+ กลุ่ม', '100+ groups') : grpN(alike.groups.length), 0]);
  }
  if (gave && !gave.err && gave.to.length) L.push(['gave', T('ได้การ์ดฟรีฝั่งเดียว', 'Given cards one way'), T('รับจากคนอื่นแต่ไม่เคยให้กลับ', 'Takes from others and never gives back'), accN(gave.to.length), 0]);
  return L;
}
function guardCard() {
  if (!me.lot) return '';
  const wait = !alike || !same || !gave, L = guardRows(), of = (v) => L.filter((x) => x[4] === v), n = of(1).length, held = me.held || 0, bad = [alike, same, gave].some((x) => x && x.err);
  const row = ([k, t, p, c, v]) => `<button class="cp-ac${v === 1 ? ' is-wait' : ''}" data-cp="gd" data-k="${k}"><span><b>${t}</b><small>${p}</small></span><strong>${c}</strong></button>`, part = (t, l) => (l.length ? `<h3 class="cp-ac-h">${t}</h3>${l.map(row).join('')}` : '');
  return `<section class="cp-lot"><details class="cp-lot-each cp-al" data-al="guard"${guardOpen ? ' open' : ''}><summary>${T('ดูแลบัญชี', 'Look after accounts')}<span>🔒 ${alike && !wait ? n ? T(`รอคุณ ${num(n)} เรื่อง`, `${num(n)} for you`) : T('ไม่มีอะไรรอคุณ', 'Nothing waits') : held ? T(`พักอยู่ ${num(held)} บัญชี`, `${num(held)} on hold`) : T('เห็นเฉพาะคุณ', 'Only you see this')}</span></summary>${mailForm()}${wait ? `<p>${T('กำลังโหลด…', 'Loading…')}</p>`
    : `${bad ? `<p>${T('โหลดได้ไม่ครบ ปิดแล้วเปิดใหม่อีกครั้ง', "Couldn't load it all: fold and unfold to try again")}</p>` : ''}${n || bad ? part(T('รอคุณตัดสินใจ', 'For you to decide'), of(1)) : `<p class="cp-ac-0"><b>${T('ไม่มีอะไรรอคุณตัดสินใจ', 'Nothing waits for you')}</b></p>`}${part(T('ระบบกันให้เอง', 'Shut by itself'), of(2))}${part(T('ดูเพิ่มเมื่ออยากรู้', 'There to look at'), of(0))}`}</details></section>`;
}
/* one of those lists, in a sheet. Coming back to it from an account keeps the place */
let gdTops = {};
const gdBody = (k) => { const x = k === 'gave' ? gave : k === 'same' ? same : alike; return !x ? `<p class="cp-ac-0">${T('กำลังโหลด…', 'Loading…')}</p>` : x.err ? `<p class="cp-ac-0">${T('โหลดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load it, try again")}</p>` : k === 'gave' ? gaveList() : k === 'same' ? sameList() : nameList(); };
function gdSheet(k, back) {
  if (k === 'left') { askLeft(); return; } if (k === 'new' || k === 'bin') { askGate(gateNow(k)); return; } if (k === 'held' || k === 'look') { alSheet(0, k); return; }
  const el = sheet(`<h2 class="cp-sh">${{ same: T('น่าจะเป็นคนเดียวกัน', 'Probably one person'), name: T('ชื่ออีเมลคล้ายกัน', 'Names that look alike'), gave: T('ได้การ์ดฟรีฝั่งเดียว', 'Given cards one way') }[k]}</h2><div class="cp-ac-l">${gdBody(k)}</div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-alm is-gd'); el._k = k;
  if (back) { el.classList.add('is-on'); el.querySelector('.cp-sheet').scrollTop = gdTops[k] || 0; } else gdTops[k] = 0;
}
function gdPaint() { const el = document.querySelector('.cp-ov.is-gd'); if (el) el.querySelector('.cp-ac-l').innerHTML = gdBody(el._k); }
const nameList = () => `${alike.groups.map((g, i) => `<div class="cp-al-g is-alike">${groupHead(g)}${more3(g, 3)}<button class="cp-btn is-quiet cp-gvb" data-cp="al-g" data-src="name" data-i="${i}">${T('จัดการกลุ่มนี้', 'Manage')}</button></div>`).join('')}
    <p class="cp-ac-n">${T(`จาก ${num(alike.seen)} บัญชีในระบบการ์ด ชื่อเหมือนกันเมื่อตัดตัวเลข จุด และขีดออก อาจเป็นคนละคนที่ชื่อเหมือนกัน`, `From ${num(alike.seen)} accounts. The names match once digits, dots and dashes are left out. They may be different people.`)}</p>`;
/* those still held since names were held by themselves, a day in December 2026: let go together, at the owner's word. What stays is for the owner to look at */
function askLeft() {
  const x = alike.left, row = (n, a, b) => (n ? `<div><span>${a}<small>${b}</small></span><b>${T(`${num(n)} บัญชี`, num(n))}</b></div>` : '');
  sheet(`<h2 class="cp-sh">${T(`ปลดพัก ${num(x.n)} บัญชีไหม?`, `Let ${num(x.n)} accounts go?`)}</h2><p class="cp-hint">${T('เปิดซองได้ทันที การ์ดที่มีอยู่เท่าเดิม<br>ถ้าเจอบัญชีไหนน่าสงสัยทีหลัง กดพักเองได้', 'They can open packs at once, and keep their cards.<br>You can still hold any of them by hand.')}</p>
    ${x.dev + x.gone + x.tmp ? `<div class="cp-left"><b>${T('ยังเปิดซองไม่ได้เหมือนเดิม', 'Still cannot open packs')}</b>${row(x.dev, T('ใช้เครื่องเดียวกับบัญชีอื่น', 'On one device with another account'), T('พักไว้ให้คุณดูเอง', 'Kept on hold for you to look at'))}${row(x.gone, T('เปิดซองแล้วแต่ไม่เหลือการ์ดเลย', 'Opened packs and has no card left'), T('พักไว้ให้คุณดูเอง', 'Kept on hold for you to look at'))}${row(x.tmp, T('ใช้เมลที่พักอยู่', 'At a mail service on hold'), T('อยู่ในจำนวนที่ปลด แต่ต้องเชื่อม Google ก่อน', 'Among those let go, but Google must be linked first'))}</div>` : ''}
    <button class="cp-btn is-quiet cp-left-l" data-cp="left-list">${T(`ดูรายชื่อ ${num(x.n)} บัญชี`, `See the ${num(x.n)} accounts`)}</button>
    <div class="cp-acts cp-alb-go"><button class="cp-btn" data-cp="left-go">${T('ปลดพัก', 'Let them go')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ยังก่อน', 'Not yet')}</button></div>`);
}
async function leftGo(b) {
  b.disabled = true; let r; try { r = await api('/hold/free', {}); } catch (e) { b.disabled = false; X.toast(T('ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 'It did not go through, try again')); return; }
  alike = r; me.held = r.held; if (mailR && mailR.me) mailR = null; closeSheet(); sameLoad(); if (view === 'packs') draw(); X.toast(T(`ปลดพักแล้ว ${num(r.n)} บัญชี`, `${num(r.n)} let go`));
}
/* which mail services may play (the owner, 29 Dec 2026: one by one, rather than all the unknown ones at once), and every account of each to look at */
/* going in to see a service's accounts and back again keeps the ticks not saved yet, and the place in the list; saving leaves the list open (the owner, 30 Dec 2026: to hold many quickly) */
let gateAt = null;
const gateOwn = (k) => alike.gate.list.filter((x) => !!x.tmp === (k === 'bin')), gateNow = (k) => ({ k, on: gateOwn(k).filter((x) => x.no).map((x) => x.d), all: alike.gate.all, top: 0, saved: false });
const gateSame = (at) => { const g = gateNow(at.k); return at.all === g.all && at.on.length === g.on.length && at.on.every((d) => g.on.includes(d)); };   // the ticks are what the bank has
function gateRows({ k, on, all }) {   // `k`: 'bin' for those on the public list, 'new' for the rest
  const row = (x) => `<label class="cp-al-p"><input type="checkbox" value="${esc(x.d)}"${on.includes(x.d) ? ' checked' : ''}><div><span data-noloc>${esc(x.d)}</span><small>${T(`${num(x.l.length)} บัญชี · แกะซองแล้ว ${num(x.open)}`, `${num(x.l.length)} account${x.l.length > 1 ? 's' : ''} · ${num(x.open)} opened a pack`)}${heldN(x.l) ? T(` · พักอยู่ก่อนแล้ว ${num(heldN(x.l))}`, ` · ${num(heldN(x.l))} already on hold`) : ''}</small></div>${x.l.length ? `<button type="button" class="cp-link cp-al-see" data-cp="gate-see" data-i="${alike.gate.list.indexOf(x)}">${T('ดูบัญชี ›', 'Accounts ›')}</button>` : ''}</label>`;
  const l = gateOwn(k); if (k === 'bin') return l.map(row).join('') || `<p class="cp-ac-0">${T('ยังไม่มีใครใช้', 'Nobody uses one yet')}</p>`;
  const a = l.filter((x) => !x.s), b = l.filter((x) => x.s);
  return `${a.length ? `<h3 class="cp-ac-h">${T(`ยังไม่ได้เลือก ${num(a.length)} เจ้า`, `Not looked at yet (${num(a.length)})`)}</h3>${a.map(row).join('')}` : ''}${b.length ? `<h3 class="cp-ac-h">${T('เลือกไว้แล้ว', 'Decided')}</h3>${b.map(row).join('')}` : ''}
    <h3 class="cp-ac-h">${T('เมลที่จะเจอต่อไป', 'Those still to come')}</h3><label class="cp-al-p is-new"><input type="checkbox" data-all${all ? ' checked' : ''}><div><span>${T('พักเมลใหม่ทุกเจ้าไว้ก่อน', 'Hold any not seen before')}</span><small>${T('เมลที่ทำงานและเมลส่วนตัวที่ไม่ค่อยมีคนใช้จะโดนด้วย', 'Work addresses and small services are held too')}</small></div></label>`;
}
function askGate(at) {
  const bin = at.k === 'bin', g = alike.gate;
  const el = sheet(`<h2 class="cp-sh">${bin ? T('เมลใช้แล้วทิ้ง', 'Throw-away mail') : T('เมลที่ระบบไม่รู้จัก', 'Mail services not known')}</h2><p class="cp-hint">${bin ? T('อยู่ในรายชื่อสาธารณะ ระบบจึงกันให้เอง<br>เชื่อม Google แล้วเปิดซองได้ การ์ดที่มีไม่หาย<br>เอาติ๊กออก ถ้าอยากให้เมลนั้นเปิดซองได้เลย', 'On a public list, so they are shut by themselves.<br>Linking Google opens packs again, and no card is lost.<br>Untick one to let it play as it is.') : T('ติ๊ก = เปิดซองไม่ได้จนกว่าจะเชื่อม Google<br>ไม่ติ๊ก = เปิดซองได้ตามปกติ', 'Ticked: no packs till Google is linked.<br>Not ticked: plays as usual.')}</p>
    ${bin && !g.tmp ? `<p class="cp-hint cp-tmp-n">${T('ตอนนี้โหลดรายชื่อไม่ได้ เมลใหม่บางเจ้าอาจยังไม่ขึ้นที่นี่', 'The list did not load just now, so a new one may be missing here.')}</p>` : ''}
    <div class="cp-alb-h"><span></span>${bin ? '' : '<button class="cp-link" data-cp="gate-all"></button>'}</div>
    <div class="cp-al-l">${gateRows(at)}</div>
    ${bin ? '' : `<p class="cp-hint">${T('Gmail, Hotmail, Outlook, iCloud, Yahoo<br>และอีเมลสถานศึกษาไทย เปิดซองได้เสมอ', 'Gmail, Hotmail, Outlook, iCloud, Yahoo and Thai schools<br>always play.')}</p>`}
    <div class="cp-acts cp-alb-go"><button class="cp-btn" data-cp="gate-go"></button><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-alm');
  el._k = at.k; el.querySelector('.cp-al-l').onchange = () => gateCount(el); gateCount(el, bin ? gateSame(at) : at.saved && gateSame(at));
  if (at.top) { el.classList.add('is-on'); el.querySelector('.cp-sheet').scrollTop = at.top; }
}
const gateAll = (el) => { const x = el.querySelector('[data-all]'); return x ? x.checked : alike.gate.all; };
const gateTicks = (el) => ({ k: el._k, on: gateBox(el).filter((x) => x.checked).map((x) => x.value), all: gateAll(el), top: el.querySelector('.cp-sheet').scrollTop, saved: el.querySelector('[data-cp="gate-go"]').disabled });
const gateBox = (el) => [...el.querySelectorAll('.cp-al-p input:not([data-all])')];
function gateCount(el, saved) {
  const go = el.querySelector('[data-cp="gate-go"]'); go.disabled = !!saved; go.textContent = saved && el._k !== 'bin' ? T('บันทึกแล้ว', 'Saved') : T('บันทึก', 'Save');
  const l = gateBox(el), on = l.filter((x) => x.checked).map((x) => x.value), n = alike.gate.list.filter((x) => on.includes(x.d)).reduce((a, x) => a + x.n, 0), h = el.querySelector('.cp-alb-h'), b = h.querySelector('button'); if (el._k === 'bin') go.disabled = gateSame({ k: 'bin', on, all: alike.gate.all });
  h.querySelector('span').textContent = T(`กัน ${num(on.length)} เจ้า · ${num(n)} บัญชี`, `${num(on.length)} shut · ${num(n)} accounts`); if (b) b.hidden = l.length < 2; if (b) b.textContent = on.length === l.length ? T('ไม่เลือกเลย', 'None') : T('เลือกทั้งหมด', 'All');
}
function gateSave(b) {
  /* what this sheet doesn't show stays as it was; one on the public list needs no tick kept, only the owner's word when it may play */
  const el = b.closest('.cp-ov'), bin = el._k === 'bin', l = gateBox(el), of = (v) => l.filter((x) => x.checked === v).map((x) => x.value), rest = (s) => gateOwn(bin ? 'new' : 'bin').filter((x) => x.s === s).map((x) => x.d), own = gateOwn('bin').filter((x) => x.s === 'own').map((x) => x.d); b.disabled = true;
  api('/gate', { no: [...(bin ? of(true).filter((d) => own.includes(d)) : of(true)), ...rest('own')], yes: bin ? rest('yes') : of(false), ok: bin ? of(false) : rest('ok'), all: gateAll(el) }).then((r) => {
    alike = r; if (view === 'packs') draw();
    if (el.isConnected) { const at = gateTicks(el); el.querySelector('.cp-al-l').innerHTML = gateRows(at); gateCount(el, gateSame(at)); } X.toast(T('บันทึกแล้ว', 'Saved')); }, () => { b.disabled = false; X.toast(T('ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 'It did not go through, try again')); });
}
/* are they one person (the owner, 2 Jan 2027)? What the bank can tell of a group of one name, put in a sentence over the list, with the clues under it. The word is only as strong as
   the best clue: a device or a mailbox shared by half of them or more says it, one network, one day or sign-ups minutes apart only hint at it */
const clueHtml = (r, gap = Infinity) => {
  if (!r) return `<b>${T('กำลังดูว่าคนเดียวกันไหม…', 'Looking for one hand behind them…')}</b>`; if (r.err) return `<b>${T('ดูให้ไม่ได้ตอนนี้ ลองเปิดใหม่อีกครั้ง', "Couldn't look just now, open it again")}</b>`;
  const half = (n) => n > 1 && n * 2 >= r.n, far = r.n > 9 && ((r.ip * 2 >= r.n && r.day * 2 >= r.n) || gap < 6e5), sure = half(r.box) || half(r.dev), part = !sure && (r.box > 1 || r.dev > 1), fed = r.to && half(r.to.n);
  const row = (n, th, en, none) => `<div class="${n > 1 ? 'is-on' : ''}"><span>${T(th, en)}</span><small>${n > 1 ? T(`${num(n)} จาก ${num(r.n)}`, `${num(n)} of ${num(r.n)}`) : none || T('ไม่พบ', 'None')}</small></div>`;
  return `<b class="${sure ? 'is-yes' : ''}">${sure ? T('น่าจะคนเดียวกัน', 'Very likely one person') : far || fed ? T('มีแววว่าคนเดียวกัน', 'Looks like one person') : part ? T('บางบัญชีน่าจะคนเดียวกัน', 'Some of them are likely one person') : T('ยังบอกไม่ได้', "Can't tell yet")}</b>
    ${row(r.box, 'เมลกล่องเดียวกัน', 'One mailbox', r.boxes < r.n ? T(`รู้แล้ว ${num(r.boxes)} บัญชี`, `${num(r.boxes)} known so far`) : '')}${row(r.dev, 'เครื่องเดียวกัน', 'One device')}${row(r.ip, 'เน็ตเดียวกันในเวลาใกล้กัน', 'One network, close in time')}${row(r.day, 'มาวันเดียวกัน', 'Came on one day')}${r.to ? row(r.to.n, `ให้การ์ดฟรีกับ <i data-noloc>${esc(r.to.m || '…')}</i>`, `Gave cards to <i data-noloc>${esc(r.to.m || '…')}</i>`, T('1 บัญชี', '1 account')) : ''}`;
};
/* when each signed up (the owner, the same day): the bank knows only the first visit to this page, so the real hour is read from the site's own note of sign-ups (`signups`, the owner's alone
   to read), matched here by the same hash the bank keeps. Only notes from about the days these came are asked for; one with no note there keeps the first visit, and says so */
const alTime = (t) => new Date(t).toLocaleString(X.en ? 'en-GB' : 'th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
async function joinedOf(g) {
  const at = {}, t = g.map((x) => x.t).filter(Boolean); if (!t.length || typeof fbDb === 'undefined' || typeof firebase === 'undefined') return at;
  const T0 = firebase.firestore.Timestamp, snap = await fbDb.collection('signups').where('joined', '>=', T0.fromMillis(Math.min(...t) - 2 * 864e5)).where('joined', '<=', T0.fromMillis(Math.max(...t) + 36e5)).get(), want = new Set(g.map((x) => x.a));
  await Promise.all(snap.docs.map(async (d) => { const k = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + d.id)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''), x = d.data(); if (want.has(k) && x.joined) at[k] = { t: x.joined.toMillis(), p: x.provider || '' }; }));
  return at;
}
async function clueLoad(el) {
  const b = el.querySelector('.cp-clue'); if (!b) return;
  const [r, at] = await Promise.all([api('/same', { ids: el._g.map((x) => x.a) }).catch(() => ({ err: 1 })), joinedOf(el._g).catch(() => ({}))]);
  const t = Object.values(at).map((x) => x.t).sort((x, y) => x - y), gap = t.slice(1).map((x, i) => x - t[i]).sort((x, y) => x - y)[Math.floor((t.length - 1) / 2)];
  b.innerHTML = clueHtml(r, t.length > 9 && t.length * 2 >= el._g.length ? gap : Infinity) + (t.length > 2 ? `<p>${T(`สมัคร ${alTime(t[0])} ถึง ${alTime(t[t.length - 1])}`, `Signed up ${alTime(t[0])} to ${alTime(t[t.length - 1])}`)}<br>${T(`ส่วนใหญ่ห่างกัน${gap < 6e4 ? 'ไม่ถึง 1 นาที' : gap < 36e5 ? `ราว ${num(Math.round(gap / 6e4))} นาที` : gap < 864e5 ? `ราว ${num(Math.round(gap / 36e5))} ชั่วโมง` : `ราว ${num(Math.round(gap / 864e5))} วัน`}`, `Mostly ${gap < 6e4 ? 'under a minute' : gap < 36e5 ? `about ${num(Math.round(gap / 6e4))} min` : gap < 864e5 ? `about ${num(Math.round(gap / 36e5))} h` : `about ${num(Math.round(gap / 864e5))} days`} apart`)}</p>` : '');
  el._g.forEach((x) => { const e = el.querySelector(`time[data-a="${x.a}"]`), j = at[x.a]; if (e) e.textContent = j ? `${T('สมัคร', 'signed up')} ${alTime(j.t)}${j.p === 'google.com' ? ' · Google' : ''}` : `${T('เข้าครั้งแรก', 'first here')} ${alTime(x.t)}`; });
}
/* one group: which accounts, and what to do with them. Those on hold are picked to begin with */
const alOf = (src) => (src === 'same' ? ((same && same.groups) || []).map((g) => g.l) : !alike || alike.err ? [] : src === 'dom' ? alike.gate.list.map((x) => x.l) : src === 'held' ? [alike.holds] : src === 'look' ? [lookAt()] : src === 'go' ? [goAt()] : alike.groups);
/* `src`: 'name' or 'same' (a group; in the second the oldest account is left out to begin with), 'dom' (a mail service's accounts), 'held' or 'look' (those on hold, none picked), 'go' (those about to be let go: looked at, and any of them kept on hold) */
function alSheet(i, src) {
  const g = alOf(src)[i]; if (!g) return; const one = src === 'same', dom = src === 'dom', go = src === 'go', all = src === 'held' || src === 'look' || go, some = heldN(g) > 0, of = src === 'held' ? alike.held : go ? alike.left.n : 0;
  const h = one ? T(`${num(g.length)} บัญชี น่าจะคนเดียวกัน`, `${num(g.length)}, probably one person`) : dom ? `<span data-noloc>${esc(alike.gate.list[i].d)}</span>` : src === 'held' ? T('บัญชีที่พักอยู่', 'Accounts on hold') : go ? T(`จะปลด ${num(g.length)} บัญชี`, `${num(g.length)} to let go`) : all ? T('พักไว้ให้คุณดู', 'On hold for you to look at') : T(`${num(g.length)} บัญชีชื่อคล้ายกัน`, `${num(g.length)} of one name`);
  const el = sheet(`<h2 class="cp-sh">${all && !go ? h : `<button class="back-btn is-cap" data-cp="${dom ? 'gate-back' : 'gd-back'}"${dom ? '' : ` data-k="${go ? 'left' : src}"`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${T('กลับ', 'Back')}</button>${dom ? h : `<span>${h}</span>`}`}</h2>${go ? `<p class="cp-hint">${T('ติ๊กเฉพาะคนที่ยังอยากพักไว้<br>ที่เหลือกดปลดพักได้ที่หน้าก่อน', 'Tick any you would rather keep on hold.<br>The rest are let go from the page before.')}</p>` : ''}<div class="cp-alb-h"><span></span><button class="cp-link" data-cp="al-all"></button></div>
    <div class="cp-al-l">${!one && !dom && !all ? `<div class="cp-clue">${clueHtml()}</div>` : ''}${(one ? `<p class="cp-hint cp-sm-w">${sameWhy(same.groups[i])}</p>` : '') + g.map((x, j) => `<label class="cp-al-p"><input type="checkbox" value="${esc(x.a)}"${!all && ((!some && !dom && !(one && !j)) || x.st === 'hold') ? ' checked' : ''}><div>${alRow(x, go)}</div></label>`).join('')}${of > g.length ? `<p class="cp-ac-n">${T(`แสดง ${num(g.length)} จาก ${num(of)} บัญชี`, `${num(g.length)} of ${num(of)} shown`)}</p>` : ''}</div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn" data-cp="al-hold">${src === 'look' || go ? T('พักต่อ', 'Keep on hold') : T('พัก', 'Hold')}</button>${go ? '' : `<button class="cp-btn is-quiet" data-cp="al-ok">${all ? T('ปลดพัก', 'Let go') : T('อนุญาต', 'Let through')}</button><button class="cp-btn is-quiet" data-cp="al-back">${T('ดึงการ์ดคืน', 'Take cards back')}</button>`}</div>`, all && !go ? 'is-alm' : 'is-alm is-dom'); if (!all || go) el.classList.add('is-on');
  el._g = g; el._at = { src, a: (g[0] || {}).a }; el.querySelector('.cp-al-l').onchange = () => alCount(el); alCount(el); clueLoad(el);
}
/* the same group once more, after the sheet about taking cards back: found by its first account, since the groups may have changed places. The same ones are picked */
function alAgain(at) {
  const i = alOf(at.src).findIndex((g) => g.some((x) => x.a === at.a)); if (i < 0) { closeSheet(); return; } alSheet(i, at.src);
  const el = document.querySelector('.cp-ov.is-alm'); el.querySelectorAll('.cp-al-p input').forEach((x) => { x.checked = at.ids.includes(x.value); }); alCount(el);
}
const alIds = (el) => [...el.querySelectorAll('.cp-al-p input:checked')].map((x) => x.value);
function alCount(el) {
  const ids = alIds(el), l = el._g.filter((x) => ids.includes(x.a)), cards = l.reduce((a, x) => a + x.c, 0), off = (a, v) => { const b = el.querySelector(`[data-cp="${a}"]`); if (b) b.disabled = v; };
  el.querySelector('.cp-alb-h span').textContent = T(`เลือก ${num(l.length)} บัญชี · การ์ด ${num(cards)} ใบ`, `${num(l.length)} picked · ${num(cards)} cards`); el.querySelector('[data-cp="al-all"]').textContent = l.length === el._g.length ? T('ไม่เลือกเลย', 'None') : T('เลือกทั้งหมด', 'All');
  off('al-back', !cards); off('al-hold', !l.some((x) => x.st !== 'hold' || (x.y && x.y !== 'own'))); off('al-ok', !l.some((x) => x.st !== 'ok'));
}
async function alSet(b, ok) {   // the list stays where it is (the owner, 29 Dec 2026): what changed is written in its rows, and the page behind is drawn anew
  const el = b.closest('.cp-ov'), ids = alIds(el); b.disabled = true;
  try { alike = await api('/hold', { ids, ok }); me.held = alike.held; } catch (e) { b.disabled = false; X.toast(T('ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 'It did not go through, try again')); return; }
  el._g.forEach((x) => { if (ids.includes(x.a)) { x.st = ok ? 'ok' : 'hold'; if (x.y) x.y = 'own'; } });
  el.querySelectorAll('.cp-al-p').forEach((p) => { p.querySelector('div').innerHTML = alRow(el._g.find((x) => x.a === p.querySelector('input').value), el._at.src === 'go'); }); alCount(el);
  sameLoad(); if (view === 'packs') draw(); X.toast(ok ? T(`อนุญาตแล้ว ${num(ids.length)} บัญชี`, `${num(ids.length)} let through`) : T(`พักแล้ว ${num(ids.length)} บัญชี`, `${num(ids.length)} on hold`));
}
/* what they hold, and where cards have gone already; then once more before it is done, since it cannot be undone */
let alTake = null;
async function alBack(b) {
  const ov = b.closest('.cp-ov'), ids = alIds(ov), at = { ...ov._at, ids }; b.disabled = true; let r;
  try { r = await api('/hold/see', { ids }); } catch (e) { b.disabled = false; X.toast(T('โหลดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load it, try again")); return; }
  alTake = { ids, sum: r.sum, at }; const out = r.to.reduce((a, x) => a + x.n, 0);
  sheet(`<h2 class="cp-sh">${T(`ดึงการ์ดคืน ${num(r.sum)} ใบไหม?`, `Take ${num(r.sum)} card${r.sum > 1 ? 's' : ''} back?`)}</h2><p class="cp-gvm">${T(`จาก ${num(r.n)} บัญชี`, `From ${num(r.n)} account${r.n > 1 ? 's' : ''}`)}</p><p class="cp-gvn">${[...HI].filter((f) => r.c[f]).map((f) => `<span>${FIN[f][1]} ${FIN[f][0]} <b>${num(r.c[f])}</b></span>`).join('')}</p>
    <p class="cp-hint">${T('การ์ดทุกใบในอัลบั้มของบัญชีเหล่านี้จะกลับเข้าล็อต<br>ให้คนอื่นสุ่มเจอได้ และบัญชีจะถูกพักไว้<br>ทำแล้วย้อนกลับไม่ได้', 'Every card in these albums goes back in the lot,<br>where anyone may draw it, and the accounts stay on hold.<br>This cannot be undone.')}</p>
    <div class="cp-al-to"><b>${out ? T(`ให้การ์ดออกไปแล้ว ${num(out)} ใบ`, `${num(out)} already given away`) : T('ยังไม่เคยให้การ์ดฟรีกับบัญชีอื่น', 'None given to anyone else')}</b>${r.to.slice(0, 12).map((x) => `<div><span data-noloc>${esc(x.m || T('ไม่ทราบอีเมล', 'No address'))}</span><small>${num(x.n)}${T(' ใบ', '')}</small></div>`).join('')}${r.to.length > 12 ? `<div><small>${T(`และอีก ${num(r.to.length - 12)} บัญชี`, `and ${num(r.to.length - 12)} more`)}</small></div>` : ''}
      <small>${T('การ์ดที่ให้ออกไปแล้วไม่ได้ถูกดึงคืนด้วย ดูและดึงต่อได้ที่ “ได้การ์ดฟรีฝั่งเดียว” ส่วนการ์ดที่แลกออกไปดูย้อนหลังไม่ได้', 'Those are not taken back here: see “Cards given one way”. Cards that went in a swap cannot be traced.')}</small></div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn" data-cp="al-back-go">${T(`ดึงคืน ${num(r.sum)} ใบ`, `Take ${num(r.sum)} back`)}</button><button class="cp-btn is-quiet" data-cp="al-again">${T('ยังก่อน', 'Not yet')}</button></div>`, 'is-alm');
}
async function alBackGo(b) {
  if (!alTake) return; const { at, ids, sum } = alTake; b.disabled = true; b.textContent = T('กำลังดึงคืน…', 'Working…'); let said;
  try { const r = await api('/hold/back', { ids, sum }); me.lot = r.lot; me.held = r.held; alike = r; said = T(`ดึงคืนเข้าล็อตแล้ว ${num(r.n)} ใบ`, `${num(r.n)} back in the lot`); }
  catch (e) { said = e.message === 'changed' ? T('จำนวนเพิ่งเปลี่ยนไป ดูรายการล่าสุดก่อน', 'The figures have just changed: look again first') : T('ทำไม่สำเร็จ ดูรายการล่าสุดก่อนลองใหม่', 'It did not go through: look again before trying'); alike = await api('/alike').catch(() => ({ err: 1 })); }
  alTake = null; if (guardOpen) gave = await api('/gave').catch(() => ({ err: 1 })); await sameLoad(); if (view === 'packs') draw(); alAgain(at); X.toast(said);
}
document.addEventListener('toggle', (e) => {
  if (!e.target.classList || !e.target.classList.contains('cp-al')) return;
  if (e.target.dataset.al === 'find') { if (e.target.open === foundOpen) return; foundOpen = e.target.open; if (foundOpen) api('/find').then((r) => { found = r; foundK = ''; }, () => { found = { err: 1 }; }).then(() => { if (view === 'packs') draw(); }); return; }
  if (e.target.dataset.al === 'net') { if (e.target.open === netOpen) return; netOpen = e.target.open; if (netOpen) api('/back').then((r) => { net = r; }, () => { net = { err: 1 }; }).then(() => { if (view === 'packs') draw(); }); return; }
  if (e.target.dataset.al !== 'guard' || e.target.open === guardOpen) return;
  guardOpen = e.target.open; if (guardOpen) guardLoad();
}, true);
/* someone's link: what is offered, and accept */
async function openOffer(c) {
  let o;
  try { o = await api('/trade?c=' + encodeURIComponent(c)); }
  catch (e) { sheet(`<h2 class="cp-sh">${T('โค้ดหรือลิงก์นี้ใช้ไม่ได้', 'This code or link does not work')}</h2><p class="cp-hint">${T('ลองเช็กตัวโค้ดอีกครั้ง ถ้าถูกแล้ว อาจมีคนรับไปแล้ว ถูกยกเลิก หรือเกิน 7 วัน', 'Check the code once more. If it is right, it was taken, cancelled, or is older than 7 days')}</p><div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`); X.clearTrade(); return; }
  const gift = !o.want.length && !o.any, full = gift && !o.mine && o.still && o.free < o.give.length,   // past the week's free cards: nothing more for free, a swap instead (the owner, 28 Dec 2026)
    pay = o.any && !o.mine && o.still && o.can, need = o.any ? needOf(o.give, o.any) : 0, many = pay && Object.keys(me.album).filter((k) => spare(k) > 0 && parse(k).f === o.any).length > 6;
  const el = sheet(`<h2 class="cp-sh">${gift ? (o.give.length > 1 ? T(`มีคนให้การ์ดคุณ ${o.give.length} ใบ 🎁`, `${o.give.length} cards for you 🎁`) : T('มีคนให้การ์ดคุณ 🎁', 'A card for you 🎁')) : T('มีคนขอแลกการ์ด', 'A trade for you')}</h2>
    ${gift && o.give.length > 1 ? pileHtml(o.give) : `<div class="cp-offer-row is-center"><div><small>${T('คุณจะได้', 'You get')}</small>${sideHtml(o.give, '', 'is-l')}</div>
    ${gift ? '' : `<span>⇄</span><div class="cp-pay"><small>${T('คุณให้', 'You give')}</small>${sideHtml(o.want, o.any, 'is-l', need)}</div>`}</div>`}
    ${pay ? `<p class="cp-step">${need < 2 ? T(`เลือก ${FIN[o.any][0]} ของคุณใบไหนก็ได้ 1 ใบ`, `Pick any one of your ${FIN[o.any][0]} cards`) : T(`เลือก ${FIN[o.any][0]} ของคุณ 3 ใบ`, `Pick three of your ${FIN[o.any][0]} cards`)}</p>${many ? `<input class="cp-find" type="search" placeholder="${T('พิมพ์ชื่อเมมเบอร์', 'Type a name')}" autocomplete="off" autocorrect="off">` : ''}<div class="cp-found is-give">${Object.keys(me.album).map((k) => [k, spare(k)]).filter(([k, n]) => n > 0 && parse(k).f === o.any).sort((a, b) => b[1] - a[1]).map(([k, n]) => ownTile(k, n)).join('')}</div>${lockLine(o.any)}` : ''}
    ${o.mine ? `<p class="cp-hint">${T('นี่คือโค้ดของคุณเอง ส่งให้เพื่อนเพื่อให้เขากดรับ', 'This is your own offer: send it to a friend')}</p>`
      : !o.still ? `<p class="cp-hint">${o.give.length > 1 ? T('เจ้าของลิงก์มีการ์ดไม่ครบแล้ว', 'They no longer have all of these cards') : T('เจ้าของลิงก์ไม่มีการ์ดใบนี้แล้ว', 'They no longer have this card')}</p>`
      : full ? `<p class="cp-hint is-full">${o.free ? T(`สัปดาห์นี้คุณรับการ์ดฟรีได้อีก ${o.free} ใบ<br>แต่ลิงก์นี้มี ${o.give.length} ใบ`, `You can take ${o.free} more free card${o.free > 1 ? 's' : ''} this week,<br>and this link has ${o.give.length}.`) : T(`สัปดาห์นี้คุณรับการ์ดฟรีครบ ${GET_FREE} ใบแล้ว`, `You have taken your ${GET_FREE} free cards this week.`)}<br><b>${T('ให้ใช้การแลกแทน', 'Swap for it instead')}</b>${o.free ? `<br>${T(`หรือให้เพื่อนส่งลิงก์ใหม่ไม่เกิน ${o.free} ใบ`, `Or ask for a new link of up to ${o.free}.`)}` : ''}<br>${T('รับฟรีได้ใหม่วันเสาร์', 'Free cards start again on Saturday.')}</p>`
      : o.lock ? `<p class="cp-hint">${T('การ์ดที่เขาขอ คุณล็อกไว้<br>ถ้าจะแลก ปลดล็อกที่การ์ดก่อน', 'You have locked the card they asked for.<br>Let it go first if you want to trade.')}</p>` : !o.can ? `<p class="cp-hint">${o.any ? T(`ต้องใช้ ${FIN[o.any][0]} ${need} ใบ ตอนนี้คุณมี ${ownCount(o.any)} ใบ`, `It takes ${need} ${FIN[o.any][0]}: you have ${ownCount(o.any)}`) : T('คุณยังไม่มีการ์ดที่เขาขอ', "You don't have the card they asked for")}</p>` : ''}
    <div class="cp-acts cp-alb-go">${o.lock && o.still ? `<button class="cp-btn" data-cp="card" data-k="${esc(o.want.find((k) => isLocked(k)) || o.want[0])}">${T('ไปที่การ์ด', 'Go to the card')}</button>` : !o.mine && o.still && o.can && !full ? `<button class="cp-btn" data-cp="accept" data-c="${esc(c)}"${pay ? ' disabled' : ''}>${gift ? (o.give.length > 1 ? T(`รับทั้ง ${o.give.length} ใบ`, `Take all ${o.give.length}`) : T('รับการ์ด', 'Take it')) : T('ตกลงแลก', 'Trade')}</button>` : full ? `<button class="cp-btn" data-cp="swap-for">${T('แลกการ์ดแทน', 'Swap instead')}</button>` : ''}
    <button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, `is-trade is-take${pay ? ` is-pay${many ? '' : ' is-few'}` : ''}`);
  if (pay) { el._pick = []; el._room = need; el._any = o.any; } else if (!gift && !o.mine && o.still && o.can && !o.lock) warnLast(el, o.want); if (full) el._gift = o.give;
  const q = el.querySelector('.cp-find'); if (q) { kbFit(el, q); findOwn(el, q); }
}

/* past the week's free cards: a swap for a card in the friend's link, made there and then (the owner, 28 Dec 2026). The card first, when the link has several;
   then one of the reader's own of the same finish, or three of the one below when they have none. It ends in a code to send back */
function swapFor(ks) {
  const l = [...new Set(ks)].sort((a, b) => byHi(parse(a).f, parse(b).f));
  if (l.length > 1) { sheet(`<h2 class="cp-sh">${T('อยากแลกใบไหน', 'Which card do you want?')}</h2><p class="cp-hint">${T('โค้ดแลก 1 อัน แลกได้ 1 ใบ', 'One card for each trade code')}</p><div class="cp-found is-give">${l.map((k) => ownTile(k, 1, 0, 'swap-k')).join('')}</div>
    <div class="cp-acts cp-alb-go"><button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, 'is-trade is-take'); return; }
  const k = l[0], f = parse(k).f, low = { x: 'g', g: 'h', h: 'c' }[f], mine = (x) => Object.keys(me.album).map((y) => [y, spare(y)]).filter(([y, n]) => n > 0 && y !== k && parse(y).f === x).sort((a, b) => b[1] - a[1]), same = mine(f), enough = low && ownCount(low) >= 3, w = same.length ? f : enough ? low : '', own = w ? w === f ? same : mine(w) : [], need = w === f ? 1 : 3;
  const el = sheet(`<h2 class="cp-sh">${T('แลกการ์ดกับเพื่อน', 'Swap with your friend')}</h2>
    <div class="cp-offer-row is-center"><div><small>${T('คุณจะได้', 'You get')}</small>${sideHtml([k], '', 'is-l')}</div>${w ? `<span>⇄</span><div class="cp-pay"><small>${T('คุณให้', 'You give')}</small>${anyHtml(w, need, 'is-l')}</div>` : ''}</div>
    ${w ? `<p class="cp-step">${need < 2 ? T(`เลือก ${FIN[w][0]} ของคุณ 1 ใบ`, `Pick one of your ${FIN[w][0]} cards`) : T(`เลือก ${FIN[w][0]} ของคุณ 3 ใบ`, `Pick three of your ${FIN[w][0]} cards`)}</p>${own.length > 6 ? `<input class="cp-find" type="search" placeholder="${T('พิมพ์ชื่อเมมเบอร์', 'Type a name')}" autocomplete="off" autocorrect="off">` : ''}<div class="cp-found is-give">${own.map(([x, n]) => ownTile(x, n)).join('')}</div>${lockLine(w)}`
      : `<p class="cp-hint">${T(`ต้องใช้ ${FIN[f][0]} ใบอื่น 1 ใบ${low ? ` หรือ ${FIN[low][0]} 3 ใบ` : ''}<br>ตอนนี้คุณมีไม่พอ`, `It takes another ${FIN[f][0]}${low ? `, or three ${FIN[low][0]} cards` : ''}.<br>You don't have enough yet.`)}</p>`}
    <div class="cp-acts cp-alb-go">${w ? `<button class="cp-btn" data-cp="mktrade" disabled>${T('สร้างโค้ดแลก', 'Make the code')}</button>` : ''}<button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`, `is-trade is-take${w ? ` is-pay${own.length > 6 ? '' : ' is-few'}` : ''}`);
  if (w) { el._pick = []; el._room = need; el._any = w; el._for = k; }
  const q = el.querySelector('.cp-find'); if (q) { kbFit(el, q); findOwn(el, q); }
}

/* ---------- opening a pack ----------
 * The owner, 18 Dec 2026 ("ไม่สวยเลย", after a clip of holo card packs): a real foil pack that catches the light as it
 * tilts; a rip that follows the finger along the top with a ragged edge; a rainbow and confetti that pour out of the
 * opening; the five cards dealt face down, then turned one by one, a Holo or Gold with a burst of light. */
const PW = 210, PH = 300, TEAR_Y = 38, SLICE = 10;
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
/* the foil: one picture for the pack and every strip of its top, so the rip lines up. Crinkles from noise lit from one
   side, crimped seals top and bottom, darker sides where the pack bends away, a soft bulge in the middle. */
function foilUrl(a, b) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">
<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>
<filter id="c" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.034" numOctaves="4" seed="11" result="n"/>
<feDiffuseLighting in="n" surfaceScale="3.2" lighting-color="#fff" result="l"><feDistantLight azimuth="230" elevation="48"/></feDiffuseLighting>
<feComponentTransfer in="l" result="k"><feFuncA type="linear" slope="0" intercept=".55"/></feComponentTransfer><feBlend in="k" in2="SourceGraphic" mode="soft-light"/></filter>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".07" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".88" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
<radialGradient id="p" cx=".5" cy=".46" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2=".35"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<pattern id="r" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="1.4" height="1.4" fill="#fff" fill-opacity=".26"/><rect x="1.6" y="1.6" width="1.4" height="1.4" fill="#000" fill-opacity=".2"/></pattern>
<filter id="f"><feGaussianBlur stdDeviation="1.4"/></filter></defs>
<rect width="${PW}" height="${PH}" fill="url(#b)" filter="url(#c)"/>
<g filter="url(#f)" fill="none" stroke-linecap="round"><path d="M-10 92 L220 64" stroke="#fff" stroke-opacity=".16" stroke-width="3"/><path d="M-10 96 L220 68" stroke="#000" stroke-opacity=".12" stroke-width="3"/>
<path d="M30 310 L170 20" stroke="#fff" stroke-opacity=".1" stroke-width="5"/><path d="M-10 232 L220 250" stroke="#000" stroke-opacity=".12" stroke-width="3"/><path d="M-10 228 L220 246" stroke="#fff" stroke-opacity=".12" stroke-width="2"/></g>
<rect width="${PW}" height="${PH}" fill="url(#p)"/><rect width="${PW}" height="${PH}" fill="url(#g)"/><rect x="18" y="18" width="${PW - 36}" height="${PH - 36}" fill="url(#s)"/>
<path fill-rule="evenodd" d="M0 0H${PW}V${PH}H0ZM18 18V${PH - 18}H${PW - 18}V18Z" fill="${b}"/><path fill-rule="evenodd" d="M0 0H${PW}V${PH}H0ZM18 18V${PH - 18}H${PW - 18}V18Z" fill="url(#r)"/>
<path d="M18 ${PH - 18}V18H${PW - 18}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/><path d="M18 ${PH - 18}H${PW - 18}V18" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/>
</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\n/g, ''))}")`;
}
/* the rip's line: one clean, slow curve, as foil parts (a point every 5px, for the slices) */
function tearLine() {
  const pts = [], a = Math.random() * 6;
  for (let x = 0; x <= PW; x += 5) pts.push([x, +(TEAR_Y + Math.sin(x / 60 + a) * 1.5).toFixed(2)]);
  return pts;
}
const crimp = (x0, x1) => [[x0, 0], [x1, 0]];   // cut straight, as a sachet is (the owner, 27 Dec 2026)
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${(+x).toFixed(1)}px ${(+y).toFixed(1)}px`).join(',')})`;
let giftEach = 1;   // how many cards the gift pack in hand holds
const inPack = (kind) => (kind === 'wk' || (kind === 'gift' && giftEach === 5) ? '5 CARDS' : '1 CARD');
const packLabel = (kind) => ({ wk: T('ซองประจำสัปดาห์', 'WEEKLY'), dy: T('ซองรายวัน', 'DAILY'), ch: T('ภารกิจ', 'CHALLENGE'), cat: T('เลี้ยงแมว', 'CAT CARE'), ck: T('เช็กอิน', 'CHECK-IN'), gift: T('ของขวัญ', 'GIFT'), bd: T('สมุดตรา', 'BADGES'), bx: T('เลือกกล่อง', 'WHICH BOX') })[kind];
/* from ten badges on, a reader's packs come printed with stickers of their own: the last six they earned (the ladder in badges.js) */
const packStick = () => { const b = me && me.badges; return badgeLib && badgeLib.art && b && b.n >= 10 ? b.got.slice(-6).map((id) => badgeLib.art(id, badgeCtx())).filter(Boolean) : []; };
function packHtml(kind) {
  const [a, b] = PACK_COLORS[kind], label = packLabel(kind);
  const line = tearLine(), foil = foilUrl(a, b);
  const y0 = line[0][1], y1 = line[line.length - 1][1], body = poly([[0, y0 + 6], [5, y0], ...line.slice(1, -1), [PW - 5, y1], [PW, y1 + 6], [PW, PH], [0, PH]]);   // a notch each side, where the tear starts
  const slices = [];
  for (let x0 = 0; x0 < PW; x0 += SLICE) {
    const x1 = Math.min(PW, x0 + SLICE), over = x1 < PW ? .7 : 0;   // a hair's overlap, so no seam shows before the rip
    const top = crimp(x0, x1).map(([x, y]) => [x - x0, y]), bot = line.filter(([x]) => x >= x0 && x <= x1).map(([x, y]) => [x - x0, y]).reverse();
    if (!x0) bot.splice(-1, 1, [5, y0], [0, y0 - 6]); if (x1 === PW) bot.splice(0, 1, [x1 - x0, y1 - 6], [x1 - x0 - 5, y1]);
    const pts = [...top, [x1 - x0 + over, 0], [x1 - x0 + over, bot[0][1]], ...bot];
    slices.push(`<i class="cp-sl" style="left:${x0}px;width:${x1 - x0 + 1}px;background-position:${-x0}px 0;clip-path:${poly(pts)};--c:${x0 + (x1 - x0) / 2}"></i>`);
  }
  return `<div class="cp-stage" style="--pw:${PW}px;--ph:${PH}px;--ty:${TEAR_Y}px">
    <div class="cp-pack is-float" style="--p1:${a};--p2:${b};--foil:${foil.replace(/"/g, "'")}"><i class="cp-pshadow"></i>
      <div class="cp-pk3">
        <div class="cp-body" style="clip-path:${body}">
          <div class="cp-art"><em>${esc(label)}</em>
            <div class="cp-emb"><img src="${LOGO_URL}" alt="48th Database" width="94" height="55"><span class="cp-spk is-a">✦</span><span class="cp-spk is-b">✦</span><span class="cp-spk is-c">✧</span></div>${packStick().map((u, i) => `<img class="cp-stk is-${i}" src="${u}" alt="">`).join('')}
            <strong>MEMBER CARDS</strong><i>BNK48 &amp; CGM48 · ${inPack(kind)}</i></div>
          <i class="cp-glare"></i><i class="cp-holo"></i></div>
        <i class="cp-leak"></i>
        <div class="cp-flap">${slices.join('')}</div>
        <i class="cp-guide"></i>
      </div>
      <div class="cp-tear-zone" aria-label="${T('ลากเพื่อฉีกซอง', 'Drag to tear it open')}"></div></div>
    <div class="cp-cards"></div></div>
    <canvas class="cp-fx"></canvas>
    <p class="cp-hint cp-tear-hint">${T('ลากนิ้วไปตามขอบบนเพื่อฉีกซอง', 'Drag along the top edge to tear it open')}</p>
    <p class="cp-hint cp-turn-hint" hidden><b class="cp-count"></b><span>${T('ปัดหรือแตะเพื่อดูใบถัดไป', 'Swipe or tap for the next one')}</span></p>
    <div class="cp-acts cp-all" hidden><button class="cp-btn is-quiet" data-cp="turn-all">${T('ดูทั้งหมดเลย', 'Show them all')}</button></div>
    <div class="cp-acts cp-after" hidden>${tagBtn()}${shareBtns(' is-quiet', T('แชร์การ์ด', 'Share'))}<button class="cp-btn is-quiet" data-cp="close-pack">${T('ดูอัลบั้ม', 'The album')}</button><button class="cp-btn" data-cp="pack-ok">${T('ตกลง', 'Done')}</button></div>
    <button class="cp-snd" data-cp="sound" aria-label="${T('เปิดหรือปิดเสียง', 'Sound on or off')}" aria-pressed="${SND.on}">${sndIcon()}</button>`;
}

/* light and paper flying about: one canvas over the screen, one loop while anything is left */
function fxOf(el) {
  if (el._fx) return el._fx;
  const cv = el.querySelector('.cp-fx'), cx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const cr = cv.getBoundingClientRect(), W = innerWidth, H = innerHeight; cv.width = cr.width * dpr; cv.height = cr.height * dpr; cx.setTransform(dpr, 0, 0, dpr, -cr.left * dpr, -cr.top * dpr);
  const glow = Array.from({ length: 24 }, (_, i) => {   // soft round lights, one a hue, drawn once
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `hsla(${i * 15},100%,78%,1)`); r.addColorStop(.35, `hsla(${i * 15},100%,62%,.55)`); r.addColorStop(1, `hsla(${i * 15},100%,55%,0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; });
  let ps = [], run = false, last = 0;
  const loop = (t) => {
    const dt = Math.min(2.5, last ? (t - last) / 16.7 : 1); last = t;
    cx.clearRect(cr.left, cr.top, cr.width, cr.height);
    ps = ps.filter((p) => p.age < p.life && p.y < H + 40);
    for (const p of ps) {
      p.age += dt; const k = p.age / p.life;
      if (p.kind === 'mist') {
        p.vy *= Math.pow(.985, dt); p.x += (p.vx + Math.sin(p.age * .09 + p.ph) * .9) * dt; p.y += p.vy * dt;
        cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.15)) * p.a;
        const s = p.s * (1 + k * 1.6); cx.drawImage(glow[p.h], p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'spark') {
        p.vx *= Math.pow(.93, dt); p.vy = p.vy * Math.pow(.93, dt) + .05 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 1 - k; star(p.x, p.y, p.s * (1 - k * .5), p.c);
      } else {   // a scrap of paper: up, slowing, then fluttering down
        p.vy += .2 * dt; p.vx *= Math.pow(.975, dt); p.vy *= Math.pow(.975, dt); p.x += (p.vx + Math.sin(p.age * .12 + p.ph) * .6) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = Math.min(1, (1 - k) * 3);
        const fl = Math.cos(p.age * p.fs + p.ph);
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, fl);
        cx.fillStyle = p.foil ? `hsl(${p.hue},${p.sat}%,${55 + 35 * Math.abs(fl)}%)` : p.c;
        if (p.shape === 0) cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        else if (p.shape === 1) { cx.beginPath(); cx.arc(0, 0, p.h * .7, 0, 7); cx.fill(); }
        else cx.fillRect(-p.w, -1.2, p.w * 2, 2.4);
        cx.restore();
      }
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    if (ps.length && cv.isConnected) requestAnimationFrame(loop); else { run = false; last = 0; cx.clearRect(cr.left, cr.top, cr.width, cr.height); }
  };
  function star(x, y, s, c) {
    cx.fillStyle = c; cx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .22 : s; cx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    cx.fill();
  }
  const add = (list) => { ps.push(...list); if (!run) { run = true; requestAnimationFrame(loop); } };
  return (el._fx = { add, W, H });
}
const CONF = ['#ff4f7b', '#ff9a3c', '#ffd23f', '#5be37d', '#3fc5ff', '#7b6bff', '#c45bff', '#ffffff'];
/* the opening pours: a rainbow of light rising and drifting (left to right, red to violet), then the confetti */
function pour(el, at) {
  if (RM) return;
  if (!at) { const r = el.querySelector('.cp-pk3').getBoundingClientRect(); at = { left: r.left, top: r.top + TEAR_Y, width: r.width }; }
  const fx = fxOf(el), y0 = at.top, x0 = at.left + 8, w = at.width - 16;
  let n = 0;
  const tick = () => {
    const mist = [];
    for (let i = 0; i < (at.box ? 0 : 7); i++) { const u = Math.random();   // no mist out of a gift box: it would lie over her face
      mist.push({ kind: 'mist', x: x0 + u * w, y: y0 + 4, vx: (u - .5) * 1.6, vy: -(2.6 + Math.random() * 2.6), s: 34 + Math.random() * 30, h: Math.min(23, Math.floor((u * 270 + n * 2) / 15) % 24),
        a: .12 + Math.random() * .07, ph: Math.random() * 6, age: 0, life: 38 + Math.random() * 22 }); }
    if (n < 26) for (let i = 0; i < (n < 6 ? 9 : 3); i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.5, v = 7 + Math.random() * 7, sh = Math.random();
      mist.push({ kind: 'paper', x: x0 + w * (.2 + Math.random() * .6), y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 3, shape: sh < .62 ? 0 : sh < .8 ? 1 : 2, c: CONF[Math.floor(Math.random() * CONF.length)],
        foil: Math.random() < .3, hue: Math.random() < .5 ? 45 : 300, sat: Math.random() < .5 ? 90 : 20, fs: .15 + Math.random() * .2, ph: Math.random() * 6, age: 0, life: 200 }); }
    if (n % 3 === 0) mist.push({ kind: 'spark', x: x0 + Math.random() * w, y: y0, vx: (Math.random() - .5) * 3, vy: -3 - Math.random() * 4, s: 5 + Math.random() * 5, c: '#fff', age: 0, life: 45 });
    fx.add(mist);
    if (++n < 26 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const noOpen = (e) => e.message === 'shut' ? T('ซองนี้ยังไม่ถึงเวลาเปิด', 'This pack is not open yet') : e.message === 'sold-out' ? T('การ์ดเพิ่งหมดคลัง ซองนี้ยังไม่ถูกใช้', 'The cards have just run out: this pack is not used up') : T('เปิดซองไม่ได้ ลองใหม่อีกครั้ง', "Couldn't open it, try again");
/* a pack that did not open: one mailbox with two accounts is told in the sheet of its own from the first try (the owner, 2 Jan 2027: it said only "try again"), and `api` tells of a hold */
async function notOpen(el, e) {
  if (el.isConnected) closeSheet(); busy = false; if (e.message === 'same-box') boxSheet(); else if (e.message !== 'hold') X.toast(noOpen(e));
  me = await api('/me').catch(() => me); draw();
}
async function openPack(kind, ck, flat) {
  if (me.same) { boxSheet(); return; }
  SND.wake();   // an iPhone lets sound begin only from a tap, and a finger put down to tear is not one
  if (busy) return; busy = true;
  let res;
  const body = { kind, o: X.oshi() };
  if (kind === 'gift') { body.c = ck.c; giftEach = +ck.n || 1; }
  if (kind === 'ck') { body.d = ck.d; body.e = ck.e; }
  if (kind === 'cat') body.days = catDue(X.catDays(), me.packs).slice(0, 5);
  const el = sheet(packHtml(kind), 'is-pack' + (flat || RM ? '' : ' is-wait'));
  el.appendChild(el.querySelector('.cp-snd'));
  el.appendChild(el.querySelector('.cp-fx'));   // the sheet slides in with translate, which would hold a fixed canvas inside it
  { const [r, g, b] = hexRgb(PACK_COLORS[kind][0]); el.style.setProperty('--glow', `rgba(${r},${g},${b},.5)`); }
  if (!flat && !RM && await pack3(el, kind, body)) return;
  busy = false;   // closed again unopened, a pack can still be picked up
  if (!el.isConnected) return;
  const pack = el.querySelector('.cp-pack'), k3 = el.querySelector('.cp-pk3'), zone = el.querySelector('.cp-tear-zone'), flap = el.querySelector('.cp-flap');
  const sls = [...flap.children].map((s) => ({ s, c: +s.style.getPropertyValue('--c'), a: 0 })), leak = el.querySelector('.cp-leak');
  let fetched = null;   // asked only once the pack is torn: closing it unopened keeps it
  let down = null, dir = 0, front = 0, torn = false, over = null, shake = 0, lastSl = 0;
  let rx = 0, ry = 0;
  /* the tilt: follows the finger or the mouse over the pack, and sways by itself when left alone */
  const t0 = performance.now();
  const frame = (t) => {
    if (!el.isConnected) return;
    const idle = (t - t0) / 1000;
    let tx = Math.sin(idle * .9) * 7, ty = Math.sin(idle * 1.3 + 1) * 11;
    if (over) { tx = over[1]; ty = over[0]; }
    if (down || front > 0) { tx = 0; ty = 0; }
    rx += (tx - rx) * .12; ry += (ty - ry) * .12;
    shake *= .8;
    k3.style.transform = `translate(${(Math.random() - .5) * shake}px, ${(Math.random() - .5) * shake}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    k3.style.setProperty('--mx', (50 + ry * 3.2).toFixed(1) + '%'); k3.style.setProperty('--my', (50 - rx * 3.2).toFixed(1) + '%');
    /* the strips behind the finger lift and curl back; a jump races along rather than pops */
    let moving = false;
    for (const q of sls) {
      const behind = dir > 0 ? front - q.c : dir < 0 ? q.c - (PW - front) : -1, target = behind > 0 ? Math.min(1, behind / 70) : 0;
      if (q.a !== target) { q.a += Math.max(-.08, Math.min(.16, target - q.a)); if (Math.abs(q.a - target) < .01) q.a = target; moving = true;
        const d = q.a, dd = dir || 1;
        q.s.style.transform = d ? `translate(${(dd * -d * 6).toFixed(1)}px, ${(-d * 26).toFixed(1)}px) rotate(${(dd * -d * 24).toFixed(1)}deg)` : ''; q.s.classList.toggle('is-up', d > 0); }
    }
    if (!torn || moving || Math.abs(rx) + Math.abs(ry) > .05) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  pack.addEventListener('pointermove', (ev) => { if (down || ev.pointerType === 'touch' && !ev.isPrimary) return;
    const r = pack.getBoundingClientRect(); over = [((ev.clientX - r.left) / r.width - .5) * 26, -((ev.clientY - r.top) / r.height - .5) * 20]; });
  pack.addEventListener('pointerleave', () => { over = null; });
  const done = async () => {
    await fetched;
    if (res.error) { notOpen(el, res.error); return; }
    got(res); reveal(el, res.cards);
  };
  const finish = () => {
    torn = true; down = null;
    fetched = api('/open', body).then((r) => { res = r; }).catch((err) => { res = { error: err }; });
    flap.style.setProperty('--d', dir || 1); flap.classList.add('is-off'); pack.classList.add('is-open'); el.querySelector('.cp-tear-hint').hidden = true;
    if (navigator.vibrate) navigator.vibrate([8, 30, 18]);
    SND.rip(); pour(el);
    setTimeout(done, RM ? 0 : 900);
  };
  zone.addEventListener('pointerdown', (ev) => { if (torn) return; ev.preventDefault();
    const r = pack.getBoundingClientRect(); down = { x: ev.clientX - r.left, left: r.left }; zone.setPointerCapture(ev.pointerId);
    pack.classList.add('is-held'); over = null; SND.wake(); });
  zone.addEventListener('pointermove', (ev) => { if (!down || torn) return;
    const fx = Math.max(0, Math.min(PW, ev.clientX - down.left));
    if (!dir) { if (Math.abs(fx - down.x) < 6) return; dir = fx > down.x ? 1 : -1; }
    const reach = dir > 0 ? fx : PW - fx;
    if (reach > front) { front = reach;
      const n = Math.floor(front / SLICE); if (n > lastSl) { lastSl = n; shake = 2.2; SND.tick(); if (navigator.vibrate) navigator.vibrate(4); }
      leak.style.setProperty('--w', front + 'px'); leak.style.setProperty('--x', (dir > 0 ? 0 : PW - front) + 'px'); leak.classList.add('is-on');
      if (front >= PW - 6) finish(); } });
  const up = () => { if (!down) return; down = null; if (!torn && !front) pack.classList.remove('is-held'); };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
}

/* what the bank answered, kept: the album with the new cards in it */
const toMine = () => { albumQ = ''; view = 'album'; albumSet = 'mine'; albumTab = 'all'; };
function got(res) { just = [...new Set(pileOrder(res.cards).map((c) => c.k))].reverse(); me.album = res.album; me.lot = res.lot; if (res.badges) me.badges = res.badges; me.packs = keepP(res.packs); X.badge(me.packs, me.album, me.badges); busy = false; }
/* the pile goes from the plainest to the rarest, so the best of a pack is the last one seen (the owner, 23 Dec 2026: face up,
   the first on top, one after another till they are gone; no blank backs, a card's back is her facts) */
const pileOrder = (cards) => cards.map((c) => ({ ...c, f: parse(c.k).f })).sort((a, b) => byLo(a.f, b.f));
const pile = (cards) => cards.map((c) => ({ ...c, f: parse(c.k).f, fresh: (me.album[c.k] || 0) <= 1 })).sort((a, b) => byLo(a.f, b.f));
function counted(el, i, n) { if (n < 2) return; const h = el.querySelector('.cp-turn-hint'), all = el.querySelector('.cp-all'); if (h) { h.hidden = false; h.querySelector('.cp-count').textContent = `${i + 1} / ${n}`; } if (all) all.hidden = i >= n - 1; }
function sparkle(el, f, r) {
  if (navigator.vibrate) navigator.vibrate(f === 'x' || f === 'n' ? [20, 40, 20, 40, 60] : f === 'g' ? [20, 40, 30] : 18);
  SND.chime(f); if (RM) return;
  const fx = fxOf(el), ps = [], cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < (f === 'x' || f === 'n' ? 64 : f === 'g' ? 40 : 32); i++) { const a = Math.random() * Math.PI * 2, v = 5 + Math.random() * 9;   // from round its edge, so nothing covers her
    ps.push({ kind: 'spark', x: cx + Math.cos(a) * r.width * .52, y: cy + Math.sin(a) * r.height * .52, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 4 + Math.random() * 7, c: f === 'x' || f === 'n' ? TW[f][i % 4] : f === 'g' ? (i % 3 ? '#ffd75e' : '#fff6d0') : `hsl(${Math.random() * 360},100%,75%)`, age: 0, life: 50 + Math.random() * 30 }); }
  fx.add(ps);
}
/* stars that twinkle round a Holo, a Gold or a Center for as long as it is up (the owner, 27 Dec 2026): along its edge and just outside it, never on
   her face; each comes up somewhere else the next time. `list`: where the cards are on the screen, [{ f, left, top, width, height }] */
const TW = { n: ['#ffe2a0', '#ffffff', '#ffc4de', '#b6f5e4'], x: ['#ff8fb8', '#ffffff', '#8fe6d5', '#ffd1e2'], g: ['#ffd75e', '#ffe9a6', '#ffffff'], h: ['#ff9ed2', '#c9b3ff', '#8fe9ff', '#ffffff'] };
const twStar = (c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><defs><radialGradient id="g"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><circle r="50" fill="url(#g)"/><path d="M0-46Q4-4 46 0Q4 4 0 46Q-4 4-46 0Q-4-4 0-46Z" fill="${c}"/><circle r="6" fill="#fff"/></svg>`)}")`;
function twinkle(el, list, wait = 0) {
  el.querySelectorAll('.cp-tw').forEach((o) => { o.classList.add('is-off'); setTimeout(() => o.remove(), 260); });
  const rare = (list || []).filter((r) => r.f !== 'c'); if (RM || !rare.length) return;
  const at = el.getBoundingClientRect(), box = document.createElement('div'); box.className = 'cp-tw'; box.setAttribute('aria-hidden', 'true');
  for (const r of rare) { const big = r.width > 200, rich = r.f !== 'h', n = big ? (rich ? 24 : 15) : (rich ? 10 : 6), out = big ? 26 : 9;
    for (let i = 0; i < n; i++) { const s = document.createElement('i'), cols = TW[r.f], size = big ? (i % 5 ? 12 + Math.random() * 14 : 30 + Math.random() * 14) : 9 + Math.random() * 10;
      const put = () => { let q = Math.random() * (r.width + r.height) * 2, x, y; const d = Math.random() * (out + 4) - 4;   // a place along the edge, and how far out of it
        if (q < r.width) { x = q; y = -d; } else if ((q -= r.width) < r.height) { x = r.width + d; y = q; } else if ((q -= r.height) < r.width) { x = q; y = r.height + d; } else { x = -d; y = q - r.width; }
        s.style.translate = `${(r.left - at.left + x - size / 2).toFixed(1)}px ${(r.top - at.top + y - size / 2).toFixed(1)}px`; };
      s.style.cssText = `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;background-image:${twStar(cols[i % cols.length])};animation-duration:${(1.5 + Math.random() * 1.5).toFixed(2)}s;animation-delay:${(wait / 1000 + Math.random() * 1.6).toFixed(2)}s`;
      put(); s.addEventListener('animationiteration', put); box.appendChild(s); } }
  el.appendChild(box);
  /* the buttons come up under the cards and lift them: the stars go along */
  const st = el.querySelector('.cp-stage'), pos = () => { const a = st.getBoundingClientRect(), b = el.getBoundingClientRect(); return [a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top]; }, was = pos();
  const ro = new ResizeObserver(() => { if (!box.isConnected) { ro.disconnect(); return; } const p = pos(); box.style.translate = `${p[0] - was[0]}px ${p[1] - was[1]}px`; }); [st.parentElement, ...st.parentElement.children].forEach((o) => ro.observe(o));   // the row of buttons too: the sheet itself keeps its height
}
/* the pack and its cards in 3D (mountPack); false when this phone can't, or the files are slow, and the drawn pack takes over */
async function pack3(el, kind, body) {
  const label = packLabel(kind);
  let g = null, list = null, late = false;
  const stageOf = () => el.querySelector('.cp-stage'), guide = document.createElement('i'); guide.className = 'cp-guide is-3d';
  const fail = (e) => notOpen(el, e);
  const on = {
    moved: (r) => { guide.style.cssText = `left:${r.left + 6}px;top:${r.top - 7}px;--pw:${r.width}px`; },   // the dot that shows where to tear
    hold: (near) => { if (near) guide.hidden = true; SND.wake(); }, free: (begun) => { if (!begun) guide.hidden = false; },
    slip: (k) => { SND.tick(k); if (navigator.vibrate) navigator.vibrate(k > .6 ? 7 : 4); },
    torn: async (at) => {
      guide.remove(); el.querySelector('.cp-tear-hint').hidden = true; SND.rip(); pour(el, at); if (navigator.vibrate) navigator.vibrate([8, 30, 18]);
      const [res] = await Promise.all([api('/open', body).catch((error) => ({ error })), new Promise((ok) => setTimeout(ok, 620))]);
      if (!el.isConnected) { busy = false; if (!res.error) got(res); return; }
      if (res.error) { fail(res.error); return; }
      got(res); list = pile(res.cards); el._keys = list.map((c) => c.k);
      if (el._gl) el._gl.deal(list.map((c) => ({ ...spec3(c.k), fresh: c.fresh }))).then(() => SND.swish()).catch(() => { const x = el._gl; on.lost('cards'); if (x) x.stop(); }); else reveal(el, res.cards);
    },
    pile: () => {}, toss: () => { SND.swish(); if (navigator.vibrate) navigator.vibrate(5); },
    top: (i, f) => { counted(el, i, list.length); if (f === 'c') twinkle(el); else { const s = stageOf().getBoundingClientRect(), w = Math.min(innerWidth * .72, 330), k = Math.min(w, (s.height - 40) / 1.42); twinkle(el, [{ f, left: s.left + s.width / 2 - k / 2, top: s.top + s.height / 2 - 8 - k * .71, width: k, height: k * 1.42 }], 300); sparkle(el, f, { left: s.left + s.width / 2 - w / 2, top: s.top + s.height / 2 - w * .71, width: w, height: w * 1.42 }); } },
    grid: () => allUp(el, 500), look: (l, one) => { if (list.length > 1 || !el.querySelector('.cp-tw:not(.is-off)')) twinkle(el, l, one ? 250 : 750); },
    lost: (at) => { el._gl = null; if (at === 'pack') { busy = false; closeSheet(); openPack(kind, body, true); } else if (list) reveal(el, list, true); },
  };
  const [logo, stick] = await Promise.all([loadImg(LOGO_URL), Promise.race([Promise.all(packStick().map(loadImg)), new Promise((ok) => setTimeout(() => ok([]), 1200))])]);
  const m = await Promise.race([lib3d(), new Promise((ok) => setTimeout(() => ok(null), 2500))]);
  if (m && el.isConnected) g = await Promise.race([m.mountPack(el, stageOf(), { colors: PACK_COLORS[kind], label, set: `BNK48 & CGM48 · ${inPack(kind)}`, logo, stick: stick.filter(Boolean), font: font3(), on }).then((x) => { if (late && x) { x.stop(); return null; } return x; }).catch(() => null), new Promise((ok) => setTimeout(() => { ok(null); }, 2500))]);
  late = true; el.classList.remove('is-wait');
  if (!g) return false;
  if (!el.isConnected) { g.stop(); busy = false; return true; }
  el._gl = g; el.querySelector('.cp-pack').remove(); busy = false;   // the screen may be closed again: the pack is spent only once it is torn
  on.moved(g.mouth()); el.appendChild(guide);
  return true;
}
/* the same pile drawn with the page's own cards, for a phone without WebGL; all of them at once with reduced motion */
function reveal(el, cards, all) {
  const box = el.querySelector('.cp-cards'), pack = el.querySelector('.cp-pack'), list = pile(cards), n = list.length;
  el._keys = list.map((c) => c.k); const th = el.querySelector('.cp-tear-hint'); if (th) th.hidden = true;
  box.innerHTML = list.map((c) => `<div class="cp-deal is-${c.f}">${cardHtml(c.k)}${c.fresh ? `<span class="cp-new">NEW</span>` : ''}</div>`).join('');
  const ds = [...box.children], W = innerWidth, big = Math.min(W * .72, 300), cw = W < 640 ? Math.min(118, (W - 66) / 3) : 150, chh = cw * 1.42;
  const place = (i) => { if (n === 1) return [0, 0]; if (W < 640) { const row = i < 3 ? 0 : 1, col = row ? i - 3 : i, m = row ? 2 : 3; return [(col - (m - 1) / 2) * (cw + 10), (row ? .5 : -.5) * (chh + 12) - 16]; } return [(i - 2) * (cw + 18), (i - 2) * (i - 2) * 6 - 20]; };
  let top = 0, drag = null, done = false;
  const grid = () => { done = true; ds.forEach((d, i) => { const [x, y] = place(i); d.style.transition = RM ? 'none' : `transform .6s cubic-bezier(.2,.9,.3,1) ${i * 60}ms, opacity .2s`; d.style.opacity = 1; d.style.zIndex = i; d.style.transform = `translate(${x}px, ${y}px) scale(${n === 1 ? 1 : cw / big})`; }); allUp(el, RM ? 0 : 500);
    const b = box.getBoundingClientRect(), w = n === 1 ? big : cw; twinkle(el, list.map((c, i) => { const [x, y] = place(i); return { f: c.f, left: b.left + b.width / 2 + x - w / 2, top: b.top + b.height / 2 + y - w * .71, width: w, height: w * 1.42 }; }), 750); };
  const lay = () => ds.forEach((d, i) => { const j = i - top; if (j < 0) return; d.style.zIndex = n - i; d.style.transition = 'transform .35s cubic-bezier(.2,.9,.3,1)'; d.style.transform = `translate(0, ${j * 6}px) scale(${1 - j * .014})`; });
  const next = (dx = 1, dy = -.2) => { if (done || top >= n) return; const d = ds[top], l = Math.hypot(dx, dy) || 1; d.style.transition = 'transform .4s ease-in, opacity .2s .25s'; d.style.transform = `translate(${dx / l * W}px, ${dy / l * W}px) rotate(${dx / l * 24}deg)`; d.style.opacity = 0;
    twinkle(el); SND.swish(); top++; if (top >= n) { grid(); return; } lay(); show(); };
  const show = () => { counted(el, top, n); if (list[top].f !== 'c') { const f = list[top].f, r = ds[top].getBoundingClientRect(); sparkle(el, f, r); if (n > 1) twinkle(el, [{ f, left: r.left, top: r.top, width: r.width, height: r.height }], 300); } };
  box.style.setProperty('--cw', big + 'px'); box.classList.add('is-front'); if (pack) pack.classList.add('is-gone');
  if (all || RM) { grid(); return; }
  if (n === 1) { show(); grid(); return; }
  el._next = next; el._all = grid; lay(); show();
  box.addEventListener('pointerdown', (e) => { if (done) return; drag = { x: e.clientX, y: e.clientY }; try { box.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } });
  box.addEventListener('pointermove', (e) => { if (!drag || done) return; const d = ds[top], x = e.clientX - drag.x; d.style.transition = 'none'; d.style.transform = `translate(${x}px, ${(e.clientY - drag.y) * .8}px) rotate(${x * .06}deg)`; });
  box.addEventListener('pointerup', (e) => { if (!drag || done) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; drag = null; if (Math.hypot(x, y) < 7) next(); else if (Math.hypot(x, y) > 70) next(x, y); else lay(); });
  box.addEventListener('pointercancel', () => { drag = null; if (!done) lay(); });
}

/* every card is face up: the hints go, the picture to share is made ready (so the share menu opens at once on a tap),
   and the buttons come up */
function allUp(el, wait) {
  const h = el.querySelector('.cp-turn-hint'), all = el.querySelector('.cp-all'); if (h) h.hidden = true; if (all) all.hidden = true;
  if (el._keys) setTimeout(() => { if (el.isConnected) shotReady(el, el._keys); }, wait + 300);
  setTimeout(() => { if (!el.isConnected) return; const a = el.querySelector('.cp-after'); if (!a) return; a.hidden = false;
    const fr = freshHtml((me.badges || {}).fresh); if (fr && !a.querySelector('.mb-fresh')) a.insertAdjacentHTML('afterbegin', fr);
    const top = [...ALL].find((f) => (el._keys || []).some((k) => parse(k).f === f)); if (top === 'g' || top === 'n') a.querySelector('[data-cp="share-cards"]').classList.replace('is-quiet', 'is-gold'); else if (top === 'x') a.querySelector('[data-cp="share-cards"]').classList.remove('is-quiet'); }, wait);
}
/* ---------- the daily challenge ---------- */
/* the day's two boxes (the owner, 28 Dec 2026: instead of a pack a day for everyone, one or nothing, half and half): a pack in one, a cat asleep in the other. The bank
   settles it when one is picked. Pixels like the cat's own things, each picture drawn once and moved by the browser */
const BX_ROWS = {
  back: ['oooooooooooooooooooooo', 'onnnnnnnnnnnnnnnnnnnno', 'onnnnnnnnnnnnnnnnnnnno', 'onnnnnnnnnnnnnnnnnnnno'],
  body: ['oooooooooooooooooooooo', 'ollllllllllllllllllllo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'oxxxxxxxxxxxxxxxxxxxxo', 'osssssssssssssssssssso', 'oooooooooooooooooooooo'],
  lid: ['oooooooooooooooooooooooo', 'olllllllllltttlllllllllo', 'oxxxxxxxxxxtttxxxxxxxxxo', 'osssssssssstttssssssssso', 'oooooooooooooooooooooooo'],
  pack: ['oooooooooooo', 'ommmmmmmmmmo', 'okkkkkkkkkko', 'okjkkkkkkkko', 'okjkkwwkkkko', 'okkkwwwwkkko', 'okkwwwwwwkko', 'okkkwwwwkkko', 'okkkkwwkkkko', 'okkkkkkkkkko', 'okjjjjjjjjko', 'okkkkkkkkkko', 'ommmmmmmmmmo', 'oooooooooooo'] };
/* told apart by what is drawn on them, never by a colour: pink and green read as the two groups (the owner, 28 Dec 2026) */
const BX_MARK = {
  fish: ['............', '...mmmmm....', '..mmmmmmm..m', '.mm.mmmmm.mm', 'mmm.mmmmmmmm', 'mmmmmmmmmmm.', '.mmmmmmmm.mm', '..mmmmmmm..m', '...mmmmm....', '............'],
  paw: ['...mm..mm...', '...mm..mm...', 'mm.mm..mm.mm', 'mm........mm', 'mm..mmmm..mm', '...mmmmmm...', '..mmmmmmmm..', '..mmmmmmmm..', '...mm..mm...', '............'] };
const BX_TWO = { l: ['fish', 'กล่องปลา', 'The fish box'], r: ['paw', 'กล่องอุ้งเท้า', 'The paw box'] };
const bxMon = () => new Date(thDay() + 'T00:00:00Z').getUTCDay() === 5;   // Friday: the next go is on Monday
function bxPic(k, m) {
  const rows = BX_ROWS[k], cv = document.createElement('canvas'), pal = { o: '#4A2E22', n: '#6B4426', l: '#F0C588', x: '#DDA86A', s: '#BF8748', w: '#FFF6E6', t: '#FFF6E6', m: '#8ED3F2', k: '#3BA7DC', j: '#BDE7FA' };
  cv.width = rows[0].length; cv.height = rows.length; cv.className = 'is-' + k; const g = cv.getContext('2d'); rows.forEach((r, y) => [...r].forEach((q, x) => { g.fillStyle = pal[q]; g.fillRect(x, y, 1, 1); }));
  if (k === 'body') { g.fillStyle = pal.w; g.fillRect(4, 2, 14, 12); g.fillStyle = pal.n; BX_MARK[m].forEach((r, y) => [...r].forEach((q, x) => { if (q === 'm') g.fillRect(x + 5, y + 3, 1, 1); })); } return cv;
}
/* which of the two this week: opening one is choosing it, and what each comes to is said before (the owner, 30 Dec 2026) */
function weekPick() {
  if (me.same) { boxSheet(); return; }
  const n = daysLeft(), ic = (k, t) => `<span class="cp-pk-ic" style="--p1:${PACK_COLORS[k][0]};--p2:${PACK_COLORS[k][1]}" aria-hidden="true">${t}</span>`;
  sheet(`<h2 class="cp-sh">${T('สัปดาห์นี้รับซองแบบไหน?', 'Which pack this week?')}</h2><div class="cp-wp">
    <button data-cp="open" data-kind="wk">${ic('wk', '✦')}<b>${T('ซองประจำสัปดาห์', 'Weekly pack')}</b><strong>${T('5 ใบ', '5 cards')}</strong><small>${T('เปิดตอนนี้ทีเดียวครบ', 'All at once, now')}</small></button>
    <button data-cp="${n ? 'dy-ask' : 'dy-wait'}" data-kind="dy">${ic('dy', '☀\uFE0E')}<b>${T('ซองรายวัน', 'Daily pack')}</b><strong>${T('วันละ 1 ใบ', '1 card a day')}</strong><small>${!n ? T('จันทร์ถึงศุกร์ เริ่มวันจันทร์', 'Monday to Friday, from Monday') : n > 1 ? T(`ถึงวันศุกร์ ได้อีก ${n} ใบ`, `Till Friday: ${n} more`) : T('วันนี้วันสุดท้าย ได้ 1 ใบ', 'The last day: one card')}</small></button></div>
    <p class="cp-hint">${T('เลือกได้แบบเดียว เลือกใหม่ได้ทุกวันเสาร์<br>ซองรายวัน วันไหนไม่ได้เปิดจะไม่เก็บไว้ให้', 'One or the other. Choose again every Saturday.<br>A daily pack not opened that day is not kept.')}</p>`, 'is-gift');
}
/* a daily pack shuts the week's five cards, so it is asked once more, and only as the week is chosen (the owner, 1 Jan 2027) */
function dayAsk() {
  const n = daysLeft(); if (!n) { weekPick(); return; }
  sheet(`<h2 class="cp-sh">${T('เลือกซองรายวันนะ?', 'The daily pack, then?')}</h2><p class="cp-hint">${T(`สัปดาห์นี้จะเปิดซอง 5 ใบไม่ได้แล้ว<br>${n > 1 ? `ซองรายวันได้อีกไม่เกิน <b>${n} ใบ</b> ถึงวันศุกร์` : 'วันนี้วันสุดท้ายของซองรายวัน จะได้แค่ <b>1 ใบ</b>'}`, `The pack of five cannot be opened this week any more.<br>${n > 1 ? `Daily packs bring <b>${n} cards</b> at most, till Friday` : 'It is the last day of the daily packs: <b>one card</b> only'}`)}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="open" data-kind="dy">${T('เลือกรายวัน', 'Take the daily one')}</button><button class="cp-btn is-quiet" data-cp="wk-pick">${T('กลับไปเลือกใหม่', 'Choose again')}</button></div>`, 'is-gift');
}
function boxGame() {
  if (me.same) { boxSheet(); return; }
  if (X.catPic) X.catPic();   // she is fetched now, so she is there when a box opens
  const el = sheet(`<h2 class="cp-sh">${T('ซองอยู่กล่องไหน?', 'Which box is it in?')}</h2><p class="cp-bx-p" role="status">${T('กล่องหนึ่งมีซอง อีกกล่องน้องแมวนอนอยู่<br>เลือกได้วันละครั้ง จันทร์ถึงศุกร์', 'A pack is in one, a cat is asleep in the other.<br>One go a day, Monday to Friday.')}</p>
    <div class="cp-bx">${['l', 'r'].map((s) => [s, T(BX_TWO[s][1], BX_TWO[s][2])]).map(([s, n]) => `<button data-cp="box-pick" data-s="${s}"><span class="cp-bx-a" aria-hidden="true"><i></i></span><b>${n}</b></button>`).join('')}</div><div class="cp-acts cp-bx-e" hidden></div>`, 'is-bx');
  el.querySelectorAll('.cp-bx button').forEach((b) => { const a = b.querySelector('.cp-bx-a'), c = BX_TWO[b.dataset.s][0]; a.prepend(bxPic('back', c)); a.append(bxPic('body', c), bxPic('lid', c)); });
}
async function boxPick(b) {
  const el = b.closest('.cp-ov'), all = [...el.querySelectorAll('.cp-bx button')], other = all.find((x) => x !== b), p = el.querySelector('.cp-bx-p'); if (el._at) return; el._at = 1;
  SND.wake(); all.forEach((x) => { x.disabled = true; }); b.classList.add('is-pick'); other.classList.add('is-other');
  let r; try { [r] = await Promise.all([api('/box', { side: b.dataset.s }), new Promise((ok) => setTimeout(ok, RM ? 0 : 1100))]); }
  catch (e) { me = await api('/me').catch(() => me); if (el.isConnected) closeSheet(); draw(); if (e.message === 'hold') return; if (e.message === 'same-box') { boxSheet(); return; } X.toast(e.message === 'tried' ? me.packs.bx === 'off' ? T('เล่นได้จันทร์ถึงศุกร์', 'Open Monday to Friday') : T('วันนี้เลือกไปแล้ว', 'You have picked today') : e.message === 'sold-out' ? T('การ์ดเพิ่งหมดคลัง วันนี้ยังเลือกได้เมื่อมีการ์ด', 'The cards have just run out: your pick waits') : T('เลือกไม่ได้ ลองใหม่อีกครั้ง', "Couldn't pick, try again")); return; }
  me.packs = keepP(r.packs); X.badge(me.packs, me.album, me.badges); draw(); if (!el.isConnected) return;
  const put = (x, pack) => { const i = x.querySelector('.cp-bx-a i'), c = pack ? bxPic('pack') : X.catPic && X.catPic(); if (c) i.append(c); i.className = pack ? 'is-p' : 'is-c'; x.classList.add('is-open'); };
  put(b, r.win); if (navigator.vibrate) navigator.vibrate(r.win ? [8, 40, 18] : 10); if (r.win) SND.chime('h');
  setTimeout(() => { if (el.isConnected) put(other, !r.win); }, RM ? 0 : 900);
  el.querySelector('.cp-sh').textContent = r.win ? T('เจอซองแล้ว!', 'You found it!') : T('เหมียว~', 'Meow~'); p.innerHTML = r.win ? T('ได้ซองการ์ด 1 ใบ เปิดเลยหรือเก็บไว้ก่อนก็ได้', 'A pack of one card: open it now, or keep it for later') : bxMon() ? T('กล่องนี้น้องแมวนอนอยู่<br>วันจันทร์มาเลือกใหม่ได้', 'A cat is asleep in this one.<br>Come and pick again on Monday') : T('กล่องนี้น้องแมวนอนอยู่<br>พรุ่งนี้มาเลือกใหม่ได้', 'A cat is asleep in this one.<br>Come and pick again tomorrow');
  const acts = el.querySelector('.cp-bx-e'); acts.innerHTML = r.win ? `<button class="cp-btn" data-cp="open" data-kind="bx">${T('เปิดซอง', 'Open it')}</button><button class="cp-btn is-quiet" data-cp="close">${T('ไว้ทีหลัง', 'Later')}</button>` : `<button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button>`; acts.hidden = false;
}
async function play() {
  let q;
  try { q = await api('/ch/start', { sh: 1 }); await shLoad(q); }
  catch (e) { me = await api('/me').catch(() => me); draw(); X.toast(T('วันนี้เล่นไปแล้ว', 'Already played today')); return; }
  ch = { q, lives: 1 };
  showQ();
}
/* the shadow game (the owner, 29 Dec 2026): a card's cut-out all black to the last second (the owner's word), and her in colour once it is answered.
   The picture is here before the question is shown, so a slow line does not eat the time */
const shImg = (q) => `${X.api}/cards/img?t=${encodeURIComponent(q.q.img)}`;
const shLoad = (q) => (q && q.type === 'shadow' ? Promise.race([loadImg(shImg(q)).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]) : Promise.resolve());
/* the seconds left, beside the bar */
function shTick(ms) {
  const b = document.querySelector('.cp-ov .cp-sec'), end = Date.now() + ms; if (!b) return;
  const go = () => { if (!b.isConnected || document.querySelector('.cp-ov .cp-shd.is-seen')) return; const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); b.textContent = T(`${s} วิ`, `${s}s`); b.classList.toggle('is-low', s <= 5); if (s) setTimeout(go, 200); }; go();
}
const shPic = (q) => { const u = esc(shImg(q)); return `<div class="cp-shd"><img src="${u}" alt="${T('เงาที่ต้องทาย', 'The shadow to guess')}" draggable="false"><img class="is-dark" src="${u}" alt="" draggable="false"></div>${q.q.from ? `<p class="cp-shd-n">${T('จากชุด', 'From')} <b data-noloc>${esc(q.q.from)}</b></p>` : ''}`; };
function showQ() {
  const q = ch.q, en = X.en, title = q.type === 'order' ? (en ? q.q.qEn : q.q.q) : (en ? q.q.qEn : q.q.q);
  const head = `<div class="cp-ch-h"><span>${q.i + 1} / ${q.n}</span><div class="cp-timer"><i style="animation-duration:${(q.left || q.limit * 1000)}ms"></i></div>${q.type === 'shadow' ? '<b class="cp-sec"></b>' : ''}</div><h2 class="cp-sh">${esc(title)}</h2>`;
  let body;
  if (q.type === 'order') {
    body = `<p class="cp-hint">${T('แตะตามลำดับ แตะซ้ำเพื่อเอาออก', 'Tap them in order; tap again to take one out')}</p><div class="cp-ord">${q.q.items.map((id) => { const m = X.member(id);
      return `<button data-cp="ord" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" ><span data-noloc>${esc(X.nick(m))}</span><b class="cp-ord-n"></b></button>`; }).join('')}</div>
      <div class="cp-acts"><button class="cp-btn" data-cp="ordok" disabled>${T('ส่งคำตอบ', 'Answer')}</button></div>`;
  } else {
    const opt = (o, i) => o.m ? (() => { const m = X.member(o.m); return `<button data-cp="ans" data-a="${i}"><img src="${esc(X.photoSm(m))}" alt=""><span data-noloc>${esc(X.nick(m))}</span></button>`; })()
      : `<button data-cp="ans" data-a="${i}" class="is-text"><span>${esc(en && o.tEn ? o.tEn : o.t)}</span></button>`;
    body = (q.type === 'photo' ? `<div class="cp-zoom" style="--zx:${(q.q.zoom.x * 100).toFixed(0)}%;--zy:${(q.q.zoom.y * 100).toFixed(0)}%;--dur:${q.limit * 1000}ms"><img src="${X.api}/cards/img?t=${esc(q.q.img)}" alt="${T('รูปที่ต้องทาย', 'The photo to guess')}"></div>` : q.type === 'shadow' ? shPic(q) : '')
      + `<div class="cp-opts${q.q.opts[0].m ? ' is-faces' : ''}">${q.q.opts.map(opt).join('')}</div>`;
  }
  sheet(head + body, 'is-ch' + (q.type === 'shadow' ? ' is-shd' : ''));
  ch.order = [];
  if (q.type === 'shadow') shTick(q.left || q.limit * 1000);
  clearTimeout(ch.to); ch.to = setTimeout(() => answer(q.type === 'order' ? ch.order : -1), (q.left || q.limit * 1000) + 400);
}
async function answer(a) {
  clearTimeout(ch.to);
  document.querySelectorAll('.cp-ov [data-cp="ans"], .cp-ov [data-cp="ord"], .cp-ov [data-cp="ordok"]').forEach((b) => { b.disabled = true; });
  let r;
  try { r = await api('/ch/answer', { a }); } catch (e) { r = { ok: false }; }
  if (ch.q.type === 'shadow') { const d = document.querySelector('.cp-ov .cp-shd'); if (d) d.classList.add('is-seen'); document.querySelectorAll('.cp-ov .cp-timer i').forEach((i) => { i.style.animationPlayState = 'paused'; }); }
  if (r.ok && r.next && r.next.type === 'shadow') { const b = document.querySelector(`.cp-ov [data-a="${a}"]`), n = r.next; if (b) b.classList.add('is-good'); await Promise.all([shLoad(n), new Promise((ok) => setTimeout(ok, 1200))]); ch.q = n; showQ(); return; }
  if (r.ok && r.next) { const b = document.querySelector(`.cp-ov [data-a="${a}"]`); if (b) b.classList.add('is-good'); setTimeout(() => { ch.q = r.next; showQ(); }, 450); return; }
  if (r.ok && r.passed) {
    if (ch.q.type === 'shadow') { const b = document.querySelector(`.cp-ov [data-a="${a}"]`); if (b) b.classList.add('is-good'); await new Promise((ok) => setTimeout(ok, 1200)); }
    if (r.sum) { sumSheet(r.sum, true); me = await api('/me').catch(() => me); X.badge(me.packs, me.album, me.badges); draw(); return; }
    sheet(`<h2 class="cp-sh">${T('ผ่านครบทุกข้อ! 🎉', 'Every one right! 🎉')}</h2><p class="cp-hint">${T('ได้การ์ด 1 ใบ เปิดซองได้เลย', 'You won a card: open the pack')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="open" data-kind="ch">${T('เปิดซอง', 'Open it')}</button></div>`);
    me = await api('/me').catch(() => me); X.badge(me.packs, me.album, me.badges); draw(); return;
  }
  const q = ch.q, after = () => api('/me').then((m) => { me = m; X.badge(me.packs, me.album, me.badges); draw(); }).catch(() => {});
  if (q.type !== 'order' && r.right != null) { const good = document.querySelector(`.cp-ov [data-a="${r.right}"]`), bad = document.querySelector(`.cp-ov [data-a="${a}"]`); if (good) good.classList.add('is-good'); if (bad && bad !== good) bad.classList.add('is-bad'); }
  setTimeout(() => {
    if (r.sum) { sumSheet(r.sum); after(); return; }
    const right = q.type === 'order' && r.right ? `<div class="cp-ord is-right">${r.right.map((id, i) => { const m = X.member(id); return `<span><b>${i + 1}</b><img src="${esc(X.photoSm(m))}" alt=""><em data-noloc>${esc(X.nick(m))}</em></span>`; }).join('')}</div>` : '';
    sheet(`<h2 class="cp-sh">${r.late ? T('หมดเวลา', "Time's up") : T('ยังไม่ถูก', 'Not quite')}</h2>${right}<p class="cp-hint">${T('วันนี้ยังไม่ได้ซองจากภารกิจ พรุ่งนี้มาลองใหม่นะ', 'No challenge pack today. Try again tomorrow!')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`);
    after();
  }, q.type === 'order' ? 0 : q.type === 'shadow' ? 1800 : 1100);
}

/* ---------- the day's answers gone over (the owner, 27 Dec 2026) ----------
 * Only to look at: no share button and no picture of it (the owner, the same day). */
const CHN = () => ({ quiz: T('แบบทดสอบ 48', 'The 48 quiz'), photo: T('ทายจากรูป', 'Guess the photo'), order: T('เรียงลำดับ', 'Put in order'), shadow: T('ทายเงา', 'Guess the shadow') });
const secs = (ms) => { const s = ms / 1000; return s < 10 ? s.toFixed(1) : String(Math.round(s)); }, clockOf = (ms) => (ms < 60e3 ? T(`${secs(ms)} วิ`, `${secs(ms)}s`) : `${Math.floor(ms / 60e3)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`);
const dayOf = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { timeZone: 'UTC', ...o });
function sumOf(s) { const right = s.list.filter((x) => x.ok), all = s.list.reduce((a, x) => a + x.ms, 0), fast = right.reduce((a, x) => (a && a.ms <= x.ms ? a : x), null);
  return { right: right.length, all, fast, at: fast ? s.list.indexOf(fast) + 1 : 0, marks: Array.from({ length: s.n }, (_, i) => (s.list[i] ? (s.list[i].ok ? 'y' : 'n') : '')) }; }
/* what there is to know about her for this question: her birthday, her height */
function factOf(kd, id) { const m = (data && data.members[id]) || {};
  return kd === 'h' ? (m.h ? T(`${m.h} ซม.`, `${m.h} cm`) : '') : (kd === 'a' || kd === 'bd') && m.bd ? dayOf(m.bd, { day: 'numeric', month: 'short', year: kd === 'a' ? 'numeric' : undefined }) : ''; }
function sumRow(x, i) {
  const nick = (id) => X.nick(X.member(id) || { nick: id }), face = (id) => esc(X.photoSm(X.member(id) || {})), say = (o) => (o ? (o.m ? nick(o.m) : X.en && o.tEn ? o.tEn : o.t) : '');
  const head = `<small>${i + 1}. ${esc(X.en ? x.qEn : x.q)}${x.from ? ` <span data-noloc>${esc(x.from)}</span>` : ''}</small>`, end = `<span class="cp-sr-t">${x.late ? T('หมดเวลา', 'Time up') : clockOf(x.ms)}</span>`, mark = `<i class="is-${x.ok ? 'y' : 'n'}" aria-label="${x.ok ? T('ถูก', 'Right') : T('ผิด', 'Wrong')}">${x.ok ? '✓' : '✕'}</i>`;
  if (Array.isArray(x.right)) return `<li class="is-line"><div class="cp-sr-h">${mark}<div>${head}</div>${end}</div><ol>${x.right.map((id, j) => `<li class="${x.a[j] === id ? '' : 'is-off'}"><u>${j + 1}</u><img src="${face(id)}" alt="" loading="lazy"><b data-noloc>${esc(nick(id))}</b><small>${esc(factOf(x.kd, id))}</small></li>`).join('')}</ol>${x.ok ? '' : `<p class="cp-sr-u">${T('กรอบแดงคือตำแหน่งที่วางไม่ตรง', 'Ringed in red: not where you put her')}</p>`}</li>`;
  const good = x.opts[x.right], bad = x.ok ? null : x.opts[x.a], id = x.who || (good && good.m) || '', fact = good && good.m ? factOf(x.kd, good.m) : '', bf = bad && bad.m ? factOf(x.kd, bad.m) : '';
  return `<li><span class="cp-sr-f">${id ? `<img src="${face(id)}" alt="" loading="lazy">` : ''}${mark}</span><div>${head}<b>${esc(say(good))}${fact ? ` <em>${esc(fact)}</em>` : ''}</b>${bad ? `<span class="cp-sr-u">${T('คุณตอบ', 'You said')} ${esc(say(bad))}${bf ? ` · ${esc(bf)}` : ''}</span>` : ''}</div>${end}</li>`;
}
function sumSheet(s, fresh) {
  const t = sumOf(s), rest = s.n - s.list.length, open = fresh || (me && me.packs.ch === 'passed');
  sheet(`<p class="cp-hint cp-sum-k">${CHN()[s.type]} · ${dayOf(s.day, { day: 'numeric', month: 'short' })}</p>
    <h2 class="cp-sum-s"><b>${t.right}</b><span>/${s.n}</span></h2><p class="cp-sum-w">${s.pass ? T('ถูกครบทุกข้อ! 🎉', 'Every one right! 🎉') : s.list[s.list.length - 1].late ? T(`หมดเวลาที่ข้อ ${s.list.length}`, `Out of time at number ${s.list.length}`) : T(`ไปได้ถึงข้อ ${s.list.length}`, `You got as far as number ${s.list.length}`)}</p>
    <div class="cp-sum-m" style="--n:${Math.min(s.n, 10)}" aria-hidden="true">${t.marks.map((m, i) => `<i class="${m ? 'is-' + m : ''}" style="--i:${i}">${m === 'y' ? '✓' : m === 'n' ? '✕' : ''}</i>`).join('')}</div>
    <dl class="cp-sum-d"><div><dt>${T('เวลารวม', 'Total time')}</dt><dd>${clockOf(t.all)}</dd></div><div><dt>${T('เฉลี่ยต่อข้อ', 'Per question')}</dt><dd>${clockOf(t.all / s.list.length)}</dd></div><div><dt>${t.fast ? T(`ไวสุด ข้อ ${t.at}`, `Fastest: no. ${t.at}`) : T('ไวสุด', 'Fastest')}</dt><dd>${t.fast ? clockOf(t.fast.ms) : '–'}</dd></div></dl>
    <h3 class="cp-sum-h">${T('เฉลย', 'The answers')}</h3><ul class="cp-sr">${s.list.map(sumRow).join('')}</ul>
    ${rest > 0 ? `<p class="cp-hint">${T(`อีก ${rest} ข้อยังไม่ได้ตอบ พรุ่งนี้มีชุดใหม่`, `${rest} more you did not get to. A new set tomorrow`)}</p>` : ''}
    <div class="cp-acts cp-alb-go">${open ? `<button class="cp-btn" data-cp="open" data-kind="ch">${T('เปิดซอง', 'Open the pack')}</button>` : `<button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button>`}</div>`, 'is-sum' + (fresh ? ' is-new' : ''));
}
/* ---------- events ---------- */
function onClick(e) {
  const b = e.target.closest('[data-cp]'); if (!b) return;
  const a = b.dataset.cp;
  if (me && me.hold && HOLD.has(a)) { holdSheet(); return; }
  if (a === 'google') { holdGoogle(b); return; }
  if (a === 'left') { askLeft(); return; }
  if (a === 'left-list') { alSheet(0, 'go'); return; }
  if (a === 'left-go') { leftGo(b); return; }
  if (a === 'mq-set') { mailSet(b); return; }
  if (a === 'gd') { gdSheet(b.dataset.k); return; }
  if (a === 'gd-back') { gdSheet(b.dataset.k, true); return; }
  if (a === 'al-g') { gdTops[b.dataset.src] = b.closest('.cp-sheet').scrollTop; alSheet(+b.dataset.i, b.dataset.src); return; }
  if (a === 'al-all') { const el = b.closest('.cp-ov'), l = [...el.querySelectorAll('.cp-al-p input')], v = !l.every((x) => x.checked); l.forEach((x) => { x.checked = v; }); alCount(el); return; }
  if (a === 'al-hold' || a === 'al-ok') { alSet(b, a === 'al-ok'); return; }
  if (a === 'al-back') { alBack(b); return; }
  if (a === 'al-again') { const at = alTake && alTake.at; alTake = null; if (at) alAgain(at); else closeSheet(); return; }
  if (a === 'al-back-go') { alBackGo(b); return; }
  if (a === 'gate-go') { gateSave(b); return; }
  if (a === 'gate-all') { const el = b.closest('.cp-ov'), l = gateBox(el), v = !l.every((x) => x.checked); l.forEach((x) => { x.checked = v; }); gateCount(el); return; }
  if (a === 'gate-back') { askGate(gateAt || gateNow('new')); return; }
  if (a === 'gate-see') { gateAt = gateTicks(b.closest('.cp-ov')); gateAt.top = gateAt.top || 1; alSheet(+b.dataset.i, 'dom'); return; }
  if (a === 'signin') { closeSheet(); return X.signIn(); }
  if (a === 'tab') { albumQ = ''; view = b.dataset.v; draw(); return; }
  if (a === 'amem') { step = true; albumSet = 'm-' + b.dataset.v; draw(); return; }   // a page of its own, so going back lands on the piles where they were
  if (a === 'aback') { X.back(() => { albumSet = albMem() ? 'members' : (albSet() || {}).look ? 'ny' : 'songs'; draw(); }); return; }
  if (a === 'aset') { albumQ = ''; albumSet = b.dataset.v; if (albSet()) { step = true; setTab = 'all'; } draw(); return; }   // a song is a page of its own as well
  if (a === 'bfam') { badgeLib.pick(b.dataset.v); draw(); const y = root.querySelector('.mb-fams').getBoundingClientRect().top; if (y < 60) scrollBy(0, y - 76); return; }
  if (a === 'bray') { const on = badgeLib.xray(b.dataset.v); draw(); const r = root.querySelector(on ? '.mb-rayon' : '.mb-sum'); if (r) { const y = r.getBoundingClientRect().top; if (on || y < 60) scrollBy({ top: y - 84, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } return; }
  if (a === 'badge') { sheet(`<div class="mb-sheet">${badgeLib.sheet(b.dataset.v, badgeCtx())}</div>`, 'is-badge'); return; }
  if (a === 'stab') { setTab = b.dataset.v; draw(); return; }
  if (a === 'atab') { albumTab = b.dataset.v; draw(); return; }
  if (a === 'open') { closeSheet(); openPack(b.dataset.kind, b.dataset); return; }
  if (a === 'act-bell') { ringBell(b); return; }
  if (a === 'act-send') { actSend(b.dataset.c); return; }
  if (a === 'act-new') { actForm(); return; }
  if (a === 'act-edit') { actEdit(b.dataset.c); return; }
  if (a === 'act-look') { actLook(b.dataset.c); return; }
  if (a === 'act-end') { actEndAsk(b.dataset.c); return; }
  if (a === 'act-end-go') { b.disabled = true; api('/act/end', { c: b.dataset.c }).then((r) => { me.acts = r.acts; closeSheet(); draw(); X.toast(T('ปิดรับแล้ว', 'Closed')); }).catch(() => { b.disabled = false; X.toast(T('ปิดไม่ได้ ลองใหม่อีกครั้ง', 'Could not close it, try again')); }); return; }
  if (a === 'act-ok') { actAsk(b.dataset.a); return; }
  if (a === 'act-no') { actNo(b.dataset.a); return; }
  if (a === 'act-list') { actLook(actC, true); return; }
  if (a === 'act-go') { actJudge(b, b.dataset.a, { ok: true }); return; }
  if (a === 'ny-off') { nyStop(b); return; }
  if (a === 'ny-cap') { lotAt(b); nyCapForm(); return; }
  if (a === 'nyo') { nyBox(b.dataset.id, b.dataset.c); return; }
  if (a === 'nyo-go') { nyOpen(b.closest('.cp-ov')); return; }
  if (a === 'gift-new') { giftForm(b.dataset.ny); return; }
  if (a === 'gift-copy') { copyText(giftLink(b.dataset.c), T('คัดลอกลิงก์แล้ว', 'Link copied')); return; }
  if (a === 'gift-send') { sendGift(b.dataset.c); return; }
  if (a === 'gift-end') { giftEndAsk(b.dataset.c); return; }
  if (a === 'gift-end-go') { b.disabled = true; api('/gift/end', { c: b.dataset.c }).then((r) => { me.gifts = r.gifts; if (r.ny) me.ny = r.ny; closeSheet(); draw(); X.toast(T('ปิดลิงก์แล้ว', 'Link closed')); }).catch(() => { b.disabled = false; X.toast(T('ปิดไม่ได้ ลองใหม่อีกครั้ง', 'Could not close it, try again')); }); return; }
  if (a === 'gift-take') { takeGift(b); return; }
  if (a === 'play') { play(); return; }
  if (a === 'wk-pick') { weekPick(); return; }
  if (a === 'dy-ask') { dayAsk(); return; }
  if (a === 'dy-wait') { closeSheet(); X.toast(T('ยังไม่ต้องเปิดซองประจำสัปดาห์ วันจันทร์มาเปิดซองรายวันได้เลย', 'Leave the weekly pack shut, and open the first daily one on Monday')); return; }
  if (a === 'box') { boxGame(); return; }
  if (a === 'box-pick') { boxPick(b); return; }
  if (a === 'sum') { b.disabled = true; api('/ch/sum').then((s) => sumSheet(s)).catch(() => X.toast(T('ยังไม่มีสรุปของวันนี้', 'No summary for today yet'))).finally(() => { b.disabled = false; }); return; }
  if (a === 'card' && b.dataset.act) actSeen(b.dataset.act);
  if (a === 'card') { openCard(b.dataset.k); return; }
  if (a === 'flip') { b.classList.toggle('is-back'); return; }
  if (a === 'turn-all') { const ov = b.closest('.cp-ov'); SND.wake(); if (ov && ov._gl) ov._gl.all(); else if (ov && ov._all) ov._all(); return; }
  if (a === 'alb') { openAlb(); return; }
  if (a === 'alb-how') { const ov = b.closest('.cp-ov'); if (ov._how !== b.dataset.v) albHow(ov, b.dataset.v); return; }
  if (a === 'alb-again') { const ov = b.closest('.cp-ov'); ov._keys = albDraw(ov._all); albPaint(ov); return; }
  if (a === 'alb-own') { albTap(b.closest('.cp-ov'), b.dataset.k); return; }
  if (a === 'alb-none') { const ov = b.closest('.cp-ov'); ov._keys = []; albMarks(ov); albPaint(ov); return; }
  if (a === 'send') { const ov = b.closest('.cp-ov'); openSend(b.dataset.k, ov && ov._shot); return; }
  if (a === 'send-as') { const ov = b.closest('.cp-ov'); if (ov._as !== b.dataset.v) { ov._as = b.dataset.v; sendPaint(ov); } return; }
  if (a === 'send-save') { const ov = b.closest('.cp-ov'), f = ov._as === 'clip' ? ov._clip : ov._file; if (f) saveShot(f); return; }
  if (a === 'send-go') { sendGo(b.closest('.cp-ov')); return; }
  if (a === 'save-cards') { const ov = b.closest('.cp-ov'); if (ov) shareCards(ov, b, true); return; }
  if (a === 'share-cards') { const ov = b.closest('.cp-ov'); if (ov) shareCards(ov, b); return; }
  if (a === 'sound') { SND.set(!SND.on); b.innerHTML = sndIcon(); b.setAttribute('aria-pressed', SND.on); return; }
  if (a === 'close') { const ov = b.closest('.cp-ov'); if (lotFrom && ov && ov.classList.contains('is-lots')) { lotSheet(lotFrom, true); lotFrom = ''; return; } closeSheet(); X.clearTrade(); return; }   // left without doing it: back to the list it was opened from
  if (a === 'to-badges') { closeSheet(); view = 'badges'; draw(); scrollTo(0, 0); return; }
  if (a === 'ny4') { openNy4(); return; }
  if (a === 'ny4-all') { ny4Full(b.closest('.cp-ov')); return; }
  if (a === 'badges-share') { openBook(); return; }
  if (a === 'alb-fr') { const ov = b.closest('.cp-ov'); ov._fr = b.dataset.v; ov.querySelectorAll('[data-cp="alb-fr"]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }); const lk = ov.querySelector('.is-look'); if (lk) lk.hidden = !/^o-/.test(ov._fr); albPaint(ov); return; }
  if (a === 'alb-look') { const ov = b.closest('.cp-ov'); try { localStorage.setItem('48thdb-card-frame', b.dataset.v); } catch (e) { /* not kept, then */ } ov.querySelectorAll('.mb-fr img:last-child').forEach((x) => { x.src = x.src.replace(/frames\/./, 'frames/' + b.dataset.v); }); ov.querySelectorAll('[data-cp="alb-look"]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }); albPaint(ov); return; }
  if (a === 'pack-ok') { closeSheet(); draw(); return; }   // stays where the pack was opened (a reader's ask, 30 Dec 2026: every pack ended in the album)
  if (a === 'close-pack') { closeSheet(); toMine(); draw(); return; }
  if (a === 'album') { closeSheet(); view = 'album'; X.openCards(); return; }
  if (a === 'member') { closeSheet(); X.openMember(b.dataset.id); return; }
  if (a === 'lock') { lockTap(b); return; }
  if ((a === 'gift' || a === 'trade') && b.dataset.k && isLocked(b.dataset.k) && !spare(b.dataset.k)) { X.toast(LOCK_SAY()); return; }
  if (a === 'gift') { openGive(b.dataset.k); return; }
  if (a === 'look') { openLook(); return; }
  if (a === 'look-t') { const ov = b.closest('.cp-ov'); if (ov._tab !== b.dataset.v) lookTab(ov, b.dataset.v); return; }
  if (a === 'look-f') { lookFin(b.closest('.cp-ov'), b.dataset.f); return; }
  if (a === 'look-x') { lookTap(b.closest('.cp-ov'), b.dataset.k); return; }
  if (a === 'give-f') { const ov = b.closest('.cp-ov'); ov._f = b.dataset.f; giveShow(ov); return; }
  if (a === 'give-dup') { const ov = b.closest('.cp-ov'); ov._pick = [...ov.querySelectorAll('[data-cp="own"]')].flatMap((x) => Array(Math.max(0, me.album[x.dataset.k] - (isLocked(x.dataset.k) ? 0 : 1) - (+x.dataset.held || 0))).fill(x.dataset.k)).slice(0, ov._room); ownMarks(ov); giveRow(ov); return; }
  if (a === 'give-none') { const ov = b.closest('.cp-ov'); ov._pick = []; ownMarks(ov); giveRow(ov); return; }
  if (a === 'give-go') { b.disabled = true; makeOffer({ give: b.closest('.cp-ov')._pick, want: [] }).then(() => { b.disabled = false; }); return; }
  if (a === 'trade') { openTrade(b.dataset.k); return; }
  if (a === 'wfin') { tradeFor(b.closest('.cp-ov'), b.dataset.f); return; }
  if (a === 'wopen') { const ov = b.closest('.cp-ov'); if (!!ov._open === !!b.dataset.v) return; const l = ov._pick, y = ov.querySelector('.cp-sheet').scrollTop; ov._open = !!b.dataset.v; tradeFor(ov, ov.dataset.f); if (l.length) { ov._pick = l; ownMarks(ov); tradeRow(ov); } ov.querySelector('.cp-sheet').scrollTop = y; return; }
  if (a === 'who') { const ov = b.closest('.cp-ov'); ov._who = b.dataset.id; wantList(ov); return; }
  if (a === 'want') { const ov = b.closest('.cp-ov'); if (ov._want) { lookTap(ov, `${b.dataset.v}:${ov.dataset.f}`); return; } ov._w = ov._w === b.dataset.v ? '' : b.dataset.v; ov.querySelectorAll('[data-cp="want"]').forEach((x) => { const on = x.dataset.v === ov._w; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
    const q = ov.querySelector('.cp-find'); if (document.activeElement === q) q.blur(); tradeRow(ov); if (ov._w) ov.querySelector('.cp-sheet').scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); return; }
  if (a === 'own') {
    const ov = b.closest('.cp-ov'); if (ov._want) { lookTap(ov, b.dataset.k); return; } ownTap(ov, b);
    if (ov._give) giveRow(ov);
    else if (ov._k) tradeRow(ov);
    else { const l = ov._pick; (ov.querySelector('.cp-pay .cp-stack') || ov.querySelector('.cp-pay > div')).outerHTML = ov._room < 2 ? (l[0] ? `<div class="cp-mini is-l">${cardHtml(l[0])}</div>` : anyHtml(ov._any, 1, 'is-l')) : `<div class="cp-stack">${[0, 1, 2].map((i) => `<div class="cp-mini">${l[i] ? cardHtml(l[i]) : `<div class="cp-ghost">${i < 2 ? '' : FIN[ov._any][1]}</div>`}</div>`).join('')}</div>`; ov.querySelector('[data-cp="accept"], [data-cp="mktrade"]').disabled = l.length !== ov._room; warnLast(ov, l); if (ov._for) ov._offer = { give: [...l], want: [ov._for] }; }
    return;
  }
  if (a === 'swap-for') { swapFor(b.closest('.cp-ov')._gift); return; }
  if (a === 'swap-k') { swapFor([b.dataset.k]); return; }
  if (a === 'mktrade') { b.disabled = true; makeOffer(b.closest('.cp-ov')._offer).then(() => { b.disabled = false; }); return; }
  if (a === 'tag') { copyText(TAG, T('คัดลอกแท็กแล้ว', 'Tag copied')); return; }
  if (a === 'copy') { copyCode(b.dataset.c); return; }
  if (a === 'share') { shareLink(b.dataset.c, +b.dataset.g || 0); return; }
  if (a === 'back') { askBack(b.dataset.k); return; }
  if (a === 'back-go') { putBack(b); return; }
  if (a === 'find-k') { findK(b.dataset.k); return; }
  if (a === 'gave-back') { askGave(b.dataset.a); return; }
  if (a === 'gave-go') { takeGave(b); return; }
  if (a === 'ck-how') { ckHow(); return; }
  if (a === 'ck-ev') { closeSheet(); X.openEv(b.dataset.id); return; }
  if (a === 'hist') { const x = hist && hist.l && hist.l[+b.dataset.i]; if (x) histOpen(x); return; }
  if (a === 'hist-all') { histN += 40; histPaint(); return; }
  if (a === 'net') { netForm(); return; }
  if (a === 'net-copy') { netCopy(b); return; }
  if (a === 'net-undo') { askNet({ act: 'undo', at: +b.dataset.at }); return; }
  if (a === 'net-key') { const c = net.copies.find((x) => x.key === b.dataset.k); if (c) askNet({ act: 'load', key: c.key }, c.at); return; }
  if (a === 'net-go') { goNet(b); return; }
  if (a === 'lk') { lotSheet(b.dataset.k); return; }
  if (['more', 'even', 'rest', 'rest-open', 'ctr', 'sch-off', 'wk-at'].includes(a)) lotAt(b);   // opened from a list: back to it when it is done
  if (a === 'more') { const l = b.dataset.new && me.lot.filter((L) => !L.each); moreForm(b.dataset.id, l ? { lot: l[0].lot, ids: l.map((L) => L.id), set: {} } : b.dataset.lot ? { lot: +b.dataset.lot, ids: null, set: {} } : null); return; }
  if (a === 'even') { evenForm(); return; }
  if (a === 'more-edit' && moreAsk && moreAsk.even) { evenForm(moreAsk.at); return; }
  if (a === 'more-edit') { moreForm('', moreAsk && moreAsk.at); return; }
  if (a === 'rest') { restForm(); return; }
  if (a === 'wk-at') { wkForm(); return; }
  if (a === 'rest-open') { saveRest([b.dataset.id], null, b); return; }
  if (a === 'ctr') { ctrForm(); return; }
  if (a === 'ctr-edit') { ctrForm(ctrAsk); return; }
  if (a === 'ctr-go') { if (ctrAsk) saveCtr(b); return; }
  if (a === 'sch-off') { schAsk(b.dataset.id); return; }
  if (a === 'sch-go') { schOff(b); return; }
  if (a === 'more-go') { if (moreAsk) saveMore(b); return; }
  if (a === 'lots-go') { if (lotAsk) saveLot(b); return; }
  if (a === 'cancel') { api('/trade/cancel', { c: b.dataset.c }).then(() => api('/me')).then((m) => { me = m; draw(); }).catch(() => {}); return; }
  if (a === 'accept') {
    b.disabled = true;
    api('/trade/accept', { c: b.dataset.c, ...(b.closest('.cp-ov')._any ? { pay: b.closest('.cp-ov')._pick } : {}) }).catch(async (err) => {   // the line dropped: the trade may have gone through all the same, so the album is asked before anything is said
      if (err.status && err.status < 500) throw err;
      const was = me.album, m = await api('/me').catch(() => null); if (!m) throw new Error('line');
      const g = more(was, m.album); me = m; if (!g.length) throw err; return { got: g, album: m.album, packs: m.packs, badges: m.badges };
    }).then(async (r) => { X.clearTrade(); me = await api('/me').catch(() => ({ ...me, album: r.album, packs: r.packs, badges: r.badges })); X.badge(me.packs, me.album, me.badges); just = [...new Set(r.got)]; toMine(); draw();
      sheet(`<h2 class="cp-sh">${T('ได้การ์ดแล้ว!', 'Done!')}</h2>${r.got.length > 3 ? pileHtml(r.got) : `<div class="cp-offer-row is-center">${r.got.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>`}
        <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ดูอัลบั้ม', 'See the album')}</button></div>`); })
      .catch((err) => { if (err.message === 'free') { openOffer(b.dataset.c); return; } b.disabled = false; X.toast(err.message === 'line' ? T('เน็ตหลุด ดูในอัลบั้มก่อนว่าได้การ์ดหรือยัง', 'The line dropped: look in your album before trying again') : !err.status || err.status > 499 ? T('ยังไม่ได้แลก ลองใหม่อีกครั้ง', 'Not traded yet: try again') : err.message === 'locked' ? LOCK_SAY() : T('แลกไม่ได้ การ์ดอาจไม่อยู่แล้ว', "Couldn't trade: the cards may have moved")); });
    return;
  }
  if (a === 'ans') { answer(+b.dataset.a); return; }
  if (a === 'ord') {
    const id = b.dataset.id, i = ch.order.indexOf(id);
    if (i >= 0) ch.order.splice(i, 1); else ch.order.push(id);
    document.querySelectorAll('.cp-ov [data-cp="ord"]').forEach((x) => { const n = ch.order.indexOf(x.dataset.id); x.querySelector('.cp-ord-n').textContent = n >= 0 ? n + 1 : ''; x.classList.toggle('is-on', n >= 0); });
    document.querySelector('.cp-ov [data-cp="ordok"]').disabled = ch.order.length !== ch.q.q.items.length;
    return;
  }
  if (a === 'ordok') { answer([...ch.order]); return; }
}

/* ---------- the way in ---------- */
async function mount(el, ctx) {
  X = ctx; root = el; view = X.tab || 'packs'; albumSet = X.set || 'mine';
  if (!bound) { document.addEventListener('click', onClick); bound = true;
    document.addEventListener('input', (e) => { if (!e.target.closest || !e.target.closest('.cp-q') || !root) return; const was = !!albumQ.trim(); albumQ = e.target.value;   // only the cards are drawn anew: the keyboard stays up
      if (!was && !albumQ.trim()) return; const box = document.createElement('div'); box.innerHTML = drawAlbum(); const a = root.querySelector('.cp-cols'), b = box.firstElementChild; a.className = b.className; root.querySelector('.cp-main').replaceWith(b.querySelector('.cp-main')); });
    document.addEventListener('change', (e) => { if (root && e.target.matches && e.target.matches('.cp-sort select')) sortBy(e.target); });
    document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('.cp-fc') && root) { foundQ = e.target.value; foundK = ''; foundPaint(); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.cp-q')) e.target.blur(); });
    document.addEventListener('visibilitychange', freshen); window.addEventListener('focus', freshen); window.addEventListener('pageshow', freshen);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && lotOn()) { clearTimeout(lotT); lotLook(); } });
    document.addEventListener('keydown', (e) => { const ov = document.querySelector('.cp-ov.is-pack'); if (!ov || e.target.closest('button') || ![' ', 'Enter', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
      if (ov._gl && ov._gl.next) { ov._gl.tear(); ov._gl.next(); } else if (ov._next) ov._next(); }); }   // once for the visit: the page's own element is made anew on a redraw
  /* a device that has held an album waits to hear nobody is signed in, or its reader would see the guests' page for a moment */
  guestSure = !!X.uid || X.guest() || !(X.known && X.known());
  draw();
  if (!data) data = await fetch('/data/cards.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => null);
  const turn = ++mounts;
  if (!X.uid) {
    if (!outSets) outSets = await fetch('/card/sets.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => null);
    if (turn !== mounts || !root.isConnected) return;
    draw(); if (X.gift) guestGift(turn);
    for (let i = 0; i < 25 && !guestSure; i++) { await new Promise((ok) => setTimeout(ok, 200)); if (turn !== mounts || !root.isConnected) return; if (X.guest() || i === 24) { guestSure = true; draw(); } }
    return;
  }
  try { me = await api('/me'); X.badge(me.packs, me.album, me.badges); } catch (e) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('ตอนนี้โหลดการ์ดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load the cards just now")}</p></div>`; return; }
  draw();
  if (X.trade) openOffer(X.trade); else if (X.gift) openGift(X.gift);
}
/* one card held up on another page (a member's): the same sheet, with nothing drawn under it */
async function show(ctx, k) {
  X = ctx; if (!bound) { document.addEventListener('click', onClick); bound = true; }
  if (root && !root.isConnected) root = null;
  if (!data) data = await fetch('/data/cards.json', { cache: 'no-cache' }).then((r) => r.json());
  me = await api('/me'); X.badge(me.packs, me.album, me.badges); openCard(k);
}
/* gone back or forward: the tab and the part of the album the address now names */
function sync(tab, set) { const v = tab || 'packs', s = set || 'mine'; if (!root || !root.isConnected || !me || (v === view && (v !== 'album' || s === albumSet))) return; view = v; if (v === 'album') albumSet = s; albumQ = ''; draw(); }
/* the cat's own row drawn anew: her days came from the account, or today was counted, after the page was drawn */
function cat() { const a = root && root.isConnected && me && view === 'packs' && root.querySelector('.cp-pk[data-kind="cat"]'); if (!a) return; const d = document.createElement('div'); d.innerHTML = drawPacks(); const b = d.querySelector('.cp-pk[data-kind="cat"]'); if (b && b.outerHTML !== a.outerHTML) a.replaceWith(b); }
window.CardPack = { mount, cat, show, sync, fresh: () => { freshAt = 0; freshen(); }, catDue, card: cardHtml };
})();
