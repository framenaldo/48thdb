/* การ์ดเมมเบอร์ (the owner's word, 18 Dec 2026): the /cards page, loaded only when it is opened (index.html: cardsMount).
 * Packs to open (a pack a day, one per check-in, the cat's five days, the daily challenge), the album (every member of a
 * set, and the reader's oshi in each finish), the challenge games, and trades and gifts by a link. The cards are held by
 * api.48thdb.com/cards (worker/cards.js); this file only draws them. Never shows who owns what, never ranks anyone,
 * nothing costs money. */
(() => {
'use strict';
const FIN = { c: ['Common', '●'], h: ['Holo', '◆'], g: ['Gold', '★'] };
const RANK = { g: 3, h: 2, c: 1 };
const PACK_COLORS = { day: ['#E4457E', '#B5206A'], ch: ['#3B4BE0', '#5B2BD0'], cat: ['#E8A23B', '#C9702A'], ck: ['#2E8C82', '#1A5F6A'] };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let X = null, root = null, me = null, view = 'packs', albumTab = 'all', busy = false, ch = null, data = null;

const T = (th, en) => (X && X.en ? en : th);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, body) {
  const tok = await X.token();
  const r = await fetch(`${X.api}/cards${path}`, { method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { authorization: `Bearer ${tok}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || r.status); e.status = r.status; e.body = j; throw e; }
  return j;
}
const parse = (k) => { const [s, id, f] = k.split(':'); return { s, id, f }; };
const thDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/* ---------- a card ---------- */
function cardHtml(k, extra = '') {
  const { id, f } = parse(k), m = X.member(id) || { nick: id, nameTh: '' }, g = /^cgm/.test(id) ? 'cgm' : 'bnk';
  const set = data && data.series.find((s) => s.id === parse(k).s), no = set ? set.members.indexOf(id) + 1 : 0;
  return `<div class="cp-card is-${f} is-${g}" data-k="${esc(k)}" ${extra}><div class="cp-in">
    <div class="cp-ph"><img src="${esc(X.photo(m))}" alt="" decoding="async" loading="lazy"></div>
    <div class="cp-tx"><div><b class="cp-nm" data-noloc>${esc(X.nick(m))}</b><span class="cp-th" data-noloc>${esc(m.nameTh || '')}${m.gen ? ` · ${T('รุ่น', 'Gen')} ${m.gen}` : ''}</span></div>
    <div class="cp-mt"><span class="cp-gp">${g === 'cgm' ? 'CGM48' : 'BNK48'}</span><span class="cp-no">${no ? String(no).padStart(3, '0') : ''}</span><span class="cp-rr">${FIN[f][1]} ${FIN[f][0]}</span></div></div>
  </div></div>`;
}
function cardBack(id) {
  const m = X.member(id) || {}, d = data && data.members[id] || {};
  const bd = d.bd ? new Date(d.bd + 'T00:00:00') : null;
  const rows = [
    [T('วันเกิด', 'Birthday'), bd ? bd.toLocaleDateString(X.en ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : ''],
    [T('บ้านเกิด', 'Hometown'), d.home || ''], [T('ส่วนสูง', 'Height'), d.h ? d.h + ' cm' : ''], [T('รุ่น', 'Generation'), d.gen || '']].filter((r) => r[1]);
  return `<div class="cp-back is-${/^cgm/.test(id) ? 'cgm' : 'bnk'}"><b data-noloc>${esc(X.nick(m))}</b><span data-noloc>${esc(m.nameTh || '')}</span>
    <dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><i>48thDb · ${esc((data && data.series[data.series.length - 1].name) || '')}</i></div>`;
}

/* ---------- the page ---------- */
function totals() {
  const set = data ? data.series[data.series.length - 1] : null, al = (me && me.album) || {};
  const have = new Set(Object.keys(al).filter((k) => al[k] > 0).map((k) => parse(k).id));
  return { set, have, n: set ? set.members.filter((id) => have.has(id)).length : 0, of: set ? set.members.length : 0 };
}
function packList() {
  const p = me.packs, out = [], st = X.stamps(), today = thDay();
  out.push({ kind: 'day', on: p.day, title: T('ซองประจำวัน', 'Daily pack'), sub: p.day ? T('เปิดได้ 1 ซอง', '1 pack to open') : T('พรุ่งนี้มีซองใหม่', 'A new one tomorrow') });
  const chName = { quiz: T('แบบทดสอบ 48', '48 quiz'), photo: T('ทายจากรูป', 'Guess the photo'), order: T('เรียงลำดับ', 'Put in order') }[p.chType];
  out.push({ kind: 'ch', on: p.ch === 'passed', play: p.ch === 'ready' || p.ch === 'playing', title: T('ภารกิจวันนี้', "Today's challenge") + ' · ' + chName,
    sub: { ready: T('ผ่านครบทุกข้อ ได้ 1 ซอง · เล่นได้ครั้งเดียว', 'Get every one right for a pack · one try'), playing: T('เล่นต่อ', 'Carry on'),
      passed: T('ผ่านแล้ว! เปิดซองได้', 'Passed! Open your pack'), failed: T('วันนี้ไม่ผ่าน พรุ่งนี้ลองใหม่', 'Not today — try again tomorrow'),
      opened: T('วันนี้ได้ซองแล้ว', 'Done for today') }[p.ch] });
  const cat = X.catDays(), streak = catStreak(cat), catReady = streak.length >= 5 && p.cat <= today;
  out.push({ kind: 'cat', on: catReady, title: T('ซองเลี้ยงแมว', 'Cat-care pack'), days: Math.min(5, streak.length),
    sub: !X.hasCat ? T('รับแมวมาเลี้ยงก่อน แล้วดูแลให้ทุกหลอดเกิน 90 ทุกวัน 5 วันติด', 'Adopt a cat, keep every bar over 90 five days running')
      : catReady ? T('ครบ 5 วัน! ลุ้น Holo และ Gold มากขึ้น', 'Five days! Better odds of Holo and Gold')
      : p.cat > today ? T(`ซองถัดไปได้ตั้งแต่ ${p.cat}`, `Next one from ${p.cat}`)
      : T(`ทุกหลอดเกิน 90 ติดกัน ${Math.min(5, streak.length)}/5 วัน`, `Every bar over 90: ${Math.min(5, streak.length)}/5 days`) });
  const cks = Object.keys(st).filter((e) => !p.ck.includes(e));
  out.push({ kind: 'ck', on: cks.length > 0, e: cks[0], n: cks.length, title: T('ซองเช็กอินงาน', 'Check-in pack'),
    sub: cks.length ? T(`เช็กอิน ${X.evTitle(cks[0]) || ''}`, `Checked in at ${X.evTitle(cks[0]) || ''}`) : T('เช็กอินด้วยรูปที่งานจริง ได้ 1 ซองต่องาน', 'Check in with a photo at an event: a pack each') });
  return out;
}
/* days in a row, ending today or yesterday, on which every bar of the cat was over 90 at once */
function catStreak(days) {
  const set = new Set(days), out = [];
  let d = thDay();
  if (!set.has(d)) d = new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);
  while (set.has(d)) { out.unshift(d); d = new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10); }
  return out;
}
export_badge();
function export_badge() { window.cardsAvail = (p, stamps, catDays) => (p.day ? 1 : 0) + (p.ch === 'passed' ? 1 : 0)
  + (catStreak(catDays).length >= 5 && p.cat <= thDay() ? 1 : 0) + Object.keys(stamps).filter((e) => !p.ck.includes(e)).length; }

function draw() {
  if (!root) return;
  if (!X.uid) {
    root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
      <p class="cp-lead">${T('แกะซองสะสมการ์ดเมมเบอร์ทุกคน แลกกับเพื่อนได้ ฟรีทุกซอง', 'Open packs, collect every member, trade with friends. Every pack is free.')}</p>
      <button class="cp-btn is-big" data-cp="signin">${T('เข้าสู่ระบบเพื่อเริ่มสะสม', 'Sign in to start')}</button></div>`;
    return;
  }
  if (!me) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('กำลังโหลด…', 'Loading…')}</p></div>`; return; }
  const t = totals();
  root.innerHTML = `<div class="cp-wrap">
    <h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1>
    <p class="cp-lead">${esc(t.set ? t.set.name : '')} · ${T('สะสมแล้ว', 'Collected')} <b>${t.n}</b> / ${t.of}</p>
    <div class="cp-bar"><i style="width:${t.of ? (t.n / t.of * 100).toFixed(1) : 0}%"></i></div>
    <div class="cp-tabs" role="tablist">${[['packs', T('ซอง', 'Packs')], ['album', T('อัลบั้ม', 'Album')], ['trade', T('แลกการ์ด', 'Trades')]].map(([k, l]) =>
      `<button role="tab" aria-selected="${view === k}" class="${view === k ? 'is-on' : ''}" data-cp="tab" data-v="${k}">${l}</button>`).join('')}</div>
    ${view === 'packs' ? drawPacks() : view === 'album' ? drawAlbum() : drawTrades()}
  </div>`;
}
function drawPacks() {
  return `<div class="cp-packs">${packList().map((p) => `<button class="cp-pk${p.on ? ' is-on' : ''}${p.play ? ' is-play' : ''}" data-cp="${p.play ? 'play' : p.on ? 'open' : 'nop'}" data-kind="${p.kind}"${p.e ? ` data-e="${esc(p.e)}"` : ''}
      style="--p1:${PACK_COLORS[p.kind][0]};--p2:${PACK_COLORS[p.kind][1]}">
      <span class="cp-pk-ic">${p.on ? '<i class="cp-dot"></i>' : ''}${{ day: '☀', ch: '✎', cat: '🐾', ck: '📍' }[p.kind]}</span>
      <span class="cp-pk-t"><b>${p.title}${p.n > 1 ? ` ×${p.n}` : ''}</b><small>${esc(p.sub)}</small>
      ${p.kind === 'cat' ? `<span class="cp-days">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < p.days ? 'is-on' : ''}"></i>`).join('')}</span>` : ''}</span>
      <span class="cp-pk-go">${p.play ? T('เล่น', 'Play') : p.on ? T('เปิด', 'Open') : ''}</span></button>`).join('')}</div>
    <p class="cp-note">${T('ทุกคนมีโอกาสออกเท่ากัน ความหายากอยู่ที่ลายการ์ด: ● Common · ◆ Holo · ★ Gold · ทุกซองได้ Holo หรือ Gold อย่างน้อย 1 ใบ', 'Every member comes out at the same odds; only the finish is rare: ● Common · ◆ Holo · ★ Gold. Every pack has at least one Holo or Gold.')}</p>`;
}
function bestOf(id) {
  const al = me.album, set = data.series[data.series.length - 1];
  let best = null, n = 0;
  for (const f of ['g', 'h', 'c']) { const c = al[`${set.id}:${id}:${f}`] || 0; n += c; if (c && !best) best = f; }
  return { best, n, set };
}
function drawAlbum() {
  const set = data.series[data.series.length - 1], oshi = X.oshi().filter((id) => set.members.includes(id));
  const tabs = `<div class="cp-sub">${[['all', T('ทุกคน', 'Everyone')], ['oshi', T('โอชิฉัน', 'My oshi')]].map(([k, l]) =>
    `<button class="${albumTab === k ? 'is-on' : ''}" data-cp="atab" data-v="${k}">${l}</button>`).join('')}</div>`;
  if (albumTab === 'oshi') {
    if (!oshi.length) return tabs + `<p class="cp-empty">${T('ยังไม่มีโอชิ กดดาว ☆ ที่หน้าเมมเบอร์เพื่อเพิ่ม', 'No oshi yet: star ☆ a member on her page')}</p>`;
    return tabs + oshi.map((id) => { const m = X.member(id);
      return `<div class="cp-oshi"><h3 data-noloc>${esc(X.nick(m))}</h3><div class="cp-grid is-three">${['c', 'h', 'g'].map((f) => { const k = `${set.id}:${id}:${f}`, n = me.album[k] || 0;
        return n ? `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${n > 1 ? `<span class="cp-n">×${n}</span>` : ''}</div>`
          : `<div class="cp-slot is-miss"><div class="cp-ghost">${FIN[f][1]}<small>${FIN[f][0]}</small></div></div>`; }).join('')}</div></div>`; }).join('');
  }
  return tabs + `<div class="cp-grid">${set.members.map((id) => { const b = bestOf(id);
    if (!b.best) { const m = X.member(id); return `<div class="cp-slot is-miss"><div class="cp-ghost"><span data-noloc>${esc(X.nick(m))}</span><small>${String(set.members.indexOf(id) + 1).padStart(3, '0')}</small></div></div>`; }
    const k = `${set.id}:${id}:${b.best}`;
    return `<div class="cp-slot" data-cp="card" data-k="${k}">${cardHtml(k)}${b.n > 1 ? `<span class="cp-n">×${b.n}</span>` : ''}</div>`; }).join('')}</div>`;
}
function drawTrades() {
  const offers = me.offers || [];
  return `<p class="cp-note is-top">${T('แตะการ์ดในอัลบั้ม แล้วเลือก "แลก" หรือ "ให้เพื่อน" จะได้ลิงก์ไปส่งให้เพื่อน ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน', 'Tap a card in your album and pick Trade or Gift: you get a link to send. One use, within 7 days.')}</p>
    ${offers.length ? offers.map((o) => `<div class="cp-offer"><div class="cp-offer-row"><span>${T('ให้', 'Give')}</span>${o.give.map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}
      ${o.want.length ? `<span>${T('แลกกับ', 'For')}</span>${o.want.map((k) => `<div class="cp-mini">${cardHtml(k)}</div>`).join('')}` : `<span class="cp-gift">🎁 ${T('ให้ฟรี', 'A gift')}</span>`}</div>
      <div class="cp-offer-go"><button class="cp-btn" data-cp="share" data-c="${o.c}">${T('ส่งลิงก์', 'Send link')}</button><button class="cp-btn is-quiet" data-cp="cancel" data-c="${o.c}">${T('ยกเลิก', 'Cancel')}</button></div></div>`).join('')
      : `<p class="cp-empty">${T('ยังไม่มีข้อเสนอที่เปิดอยู่', 'No open offers')}</p>`}`;
}

/* ---------- overlays ---------- */
function sheet(html, cls = '') {
  closeSheet();
  const el = document.createElement('div'); el.className = 'cp-ov ' + cls; el.innerHTML = `<div class="cp-dim" data-cp="close"></div><div class="cp-sheet">${html}</div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('is-on'));
  document.documentElement.classList.add('cp-locked');
  return el;
}
function closeSheet() { document.querySelectorAll('.cp-ov').forEach((o) => o.remove()); document.documentElement.classList.remove('cp-locked'); }

function openCard(k) {
  const { id, f, s } = parse(k), n = me.album[k] || 0;
  const el = sheet(`<div class="cp-big"><div class="cp-flip" data-cp="flip">${cardHtml(k)}${cardBack(id)}</div></div>
    <p class="cp-hint">${T('แตะการ์ดเพื่อพลิก · มีอยู่', 'Tap to turn it over · You have')} ${n} ${T('ใบ', '')}</p>
    <div class="cp-acts"><button class="cp-btn" data-cp="trade" data-k="${k}">${T('แลกกับการ์ดอื่น', 'Trade it')}</button>
    <button class="cp-btn is-quiet" data-cp="gift" data-k="${k}">${T('ให้เพื่อน', 'Gift it')}</button>
    <button class="cp-btn is-quiet" data-cp="member" data-id="${id}">${T('ดูหน้าเมมเบอร์', 'Her page')}</button></div>`, 'is-card');
  tiltOn(el.querySelector('.cp-flip'));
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

/* trade: the card to give, then what is wanted for it (any member, any finish) */
function openTrade(k) {
  const set = data.series[data.series.length - 1];
  const el = sheet(`<h2 class="cp-sh">${T('แลกการ์ดใบนี้', 'Trade this card')}</h2><div class="cp-offer-row is-center"><div class="cp-mini">${cardHtml(k)}</div><span>→</span><div class="cp-mini cp-want-slot"><div class="cp-ghost">?</div></div></div>
    <p class="cp-hint">${T('อยากได้การ์ดของใคร แบบไหน?', 'Whose card do you want, which finish?')}</p>
    <div class="cp-fins">${['c', 'h', 'g'].map((f, i) => `<button class="${i ? '' : 'is-on'}" data-cp="wfin" data-f="${f}">${FIN[f][1]} ${FIN[f][0]}</button>`).join('')}</div>
    <input class="cp-find" type="search" placeholder="${T('ค้นชื่อเมมเบอร์', 'Find a member')}" data-cp-find>
    <div class="cp-pick">${set.members.map((id) => { const m = X.member(id); return `<button data-cp="wmem" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" loading="lazy"><span data-noloc>${esc(X.nick(m))}</span></button>`; }).join('')}</div>
    <div class="cp-acts"><button class="cp-btn" data-cp="mktrade" data-k="${k}" disabled>${T('สร้างลิงก์แลก', 'Make the link')}</button></div>`, 'is-trade');
  el.dataset.f = 'c';
  el.querySelector('[data-cp-find]').addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase();
    el.querySelectorAll('[data-cp="wmem"]').forEach((b) => { const m = X.member(b.dataset.id); b.hidden = !!q && !(`${X.nick(m)} ${m.nameTh || ''}`.toLowerCase().includes(q)); }); });
}
async function makeOffer(give, want) {
  try {
    const r = await api('/trade/new', { give: [give], want: want ? [want] : [] });
    me = await api('/me'); closeSheet(); view = 'trade'; draw(); shareLink(r.code, !want);
  } catch (e) { X.toast(e.message === 'busy' ? T('เปิดข้อเสนอได้สูงสุด 5 อัน และวันละ 10 ครั้ง', 'At most 5 open offers, 10 a day') : T('สร้างไม่ได้ ลองใหม่อีกครั้ง', 'Could not make it, try again')); }
}
function linkOf(c) { return `${location.origin}/cards/trade/${c}`; }
async function shareLink(c, gift) {
  const url = linkOf(c), text = gift ? T('ฉันมีการ์ดเมมเบอร์จะให้ 🎁 กดรับได้เลย', 'A member card for you 🎁') : T('มาแลกการ์ดเมมเบอร์กัน', "Let's trade member cards");
  try { if (navigator.share) { await navigator.share({ title: '48thDb', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); X.toast(T('คัดลอกลิงก์แล้ว', 'Link copied')); } catch (e) { prompt(T('คัดลอกลิงก์นี้', 'Copy this link'), url); }
}

/* someone's link: what is offered, and accept */
async function openOffer(c) {
  let o;
  try { o = await api('/trade?c=' + encodeURIComponent(c)); }
  catch (e) { sheet(`<h2 class="cp-sh">${T('ลิงก์นี้ใช้ไม่ได้แล้ว', 'This link has gone')}</h2><p class="cp-hint">${T('อาจมีคนรับไปแล้ว ถูกยกเลิก หรือเกิน 7 วัน', 'Taken, cancelled, or older than 7 days')}</p><div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`); X.clearTrade(); return; }
  const gift = !o.want.length;
  sheet(`<h2 class="cp-sh">${gift ? T('มีคนให้การ์ดคุณ 🎁', 'A card for you 🎁') : T('มีคนขอแลกการ์ด', 'A trade for you')}</h2>
    <div class="cp-offer-row is-center"><div><small>${T('คุณจะได้', 'You get')}</small>${o.give.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>
    ${gift ? '' : `<span>⇄</span><div><small>${T('คุณให้', 'You give')}</small>${o.want.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>`}</div>
    ${o.mine ? `<p class="cp-hint">${T('นี่คือลิงก์ของคุณเอง ส่งให้เพื่อนเพื่อให้เขากดรับ', 'This is your own link: send it to a friend')}</p>`
      : !o.still ? `<p class="cp-hint">${T('เจ้าของลิงก์ไม่มีการ์ดใบนี้แล้ว', 'They no longer have this card')}</p>`
      : !o.can ? `<p class="cp-hint">${T('คุณยังไม่มีการ์ดที่เขาขอ', "You don't have the card they asked for")}</p>` : ''}
    <div class="cp-acts">${!o.mine && o.still && o.can ? `<button class="cp-btn" data-cp="accept" data-c="${esc(c)}">${gift ? T('รับการ์ด', 'Take it') : T('ตกลงแลก', 'Trade')}</button>` : ''}
    <button class="cp-btn is-quiet" data-cp="close">${T('ปิด', 'Close')}</button></div>`);
}

/* ---------- opening a pack ---------- */
async function openPack(kind, e) {
  if (busy) return; busy = true;
  let res;
  const body = { kind };
  if (kind === 'ck') body.e = e;
  if (kind === 'cat') body.days = catStreak(X.catDays()).slice(-5);
  const el = sheet(packHtml(kind), 'is-pack');
  const tear = el.querySelector('.cp-tear-zone'), wrap = el.querySelector('.cp-pack');
  let fetched = null;   // asked only once the pack is torn: closing it unopened keeps it
  let t0 = null, p = 0;
  const done = async () => {
    await fetched;
    if (res.error) { closeSheet(); busy = false; X.toast(T('เปิดซองไม่ได้ ลองใหม่อีกครั้ง', "Couldn't open it, try again")); me = await api('/me').catch(() => me); draw(); return; }
    reveal(el, res.cards); me.album = res.album; me.packs = res.packs; X.badge(me.packs); busy = false;
  };
  tear.addEventListener('pointerdown', (ev) => { t0 = ev.clientX; tear.setPointerCapture(ev.pointerId); wrap.classList.remove('is-float'); });
  tear.addEventListener('pointermove', (ev) => { if (t0 == null || p >= 1) return;
    p = Math.min(1, Math.abs(ev.clientX - t0) / (wrap.offsetWidth * .75)); wrap.style.setProperty('--tear', p);
    if (p >= 1) { t0 = null; fetched = api('/open', body).then((r) => { res = r; }).catch((err) => { res = { error: err }; }); wrap.classList.add('is-torn'); burst(el); if (navigator.vibrate) navigator.vibrate([12, 40, 20]); setTimeout(done, RM ? 0 : 450); } });
  const end = () => { if (t0 != null && p < 1) { p = 0; wrap.style.setProperty('--tear', 0); wrap.classList.add('is-float'); } t0 = null; };
  tear.addEventListener('pointerup', end); tear.addEventListener('pointercancel', end);
}
function packHtml(kind) {
  const [a, b] = PACK_COLORS[kind], label = { day: T('ซองประจำวัน', 'DAILY'), ch: T('ภารกิจ', 'CHALLENGE'), cat: T('เลี้ยงแมว', 'CAT CARE'), ck: T('เช็กอิน', 'CHECK-IN') }[kind];
  return `<div class="cp-stage"><svg class="cp-burst" viewBox="0 0 260 300" preserveAspectRatio="none" aria-hidden="true"></svg>
    <div class="cp-pack is-float" style="--p1:${a};--p2:${b}"><div class="cp-pack-top"></div><div class="cp-pack-body">
    <b>48th</b><small>CARD PACK</small><em>${esc(label)}</em><span class="cp-star">✦</span><i>${esc(data.series[data.series.length - 1].name)} · 5 CARDS</i></div>
    <div class="cp-tearline"></div><div class="cp-tear-zone" aria-label="${T('ลากเพื่อฉีกซอง', 'Drag to tear it open')}"></div></div>
    <div class="cp-cards"></div><canvas class="cp-fx"></canvas></div>
    <p class="cp-hint cp-tear-hint">${T('ลากนิ้วตามรอยปะด้านบนเพื่อฉีกซอง', 'Drag along the dotted line to tear it open')}</p>
    <div class="cp-acts cp-after" hidden><button class="cp-btn" data-cp="close-pack">${T('เก็บเข้าอัลบั้ม', 'Into the album')}</button></div>`;
}
function burst(el) {
  if (RM) return;
  const cols = ['#ff4f7b', '#ff9a3c', '#ffd23f', '#5be37d', '#3fc5ff', '#6a6bff', '#c45bff'], b = el.querySelector('.cp-burst');
  b.innerHTML = cols.map((c, k) => { const x0 = 40 + k * 30, lean = (k - 3) * 9; let d = `M${x0} 300`;
    for (let y = 300; y > 0; y -= 20) { const t = 1 - y / 300; d += ` Q${x0 + lean * t + (y / 20 % 2 ? 11 : -11)} ${y - 10} ${x0 + lean * (t + .07)} ${y - 20}`; }
    return `<path d="${d}" stroke="${c}" stroke-width="22" fill="none" stroke-linecap="round"/>`; }).join('');
  b.classList.add('is-go');
  const cv = el.querySelector('.cp-fx'), cx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = cv.offsetWidth, H = cv.offsetHeight;
  cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pr = el.querySelector('.cp-pack').getBoundingClientRect(), cr = cv.getBoundingClientRect(), ox = pr.left + pr.width / 2 - cr.left, oy = pr.top - cr.top + 20;
  let bits = Array.from({ length: 130 }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 5 + Math.random() * 9;
    return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .4, w: 4 + Math.random() * 6, h: 3 + Math.random() * 4, c: cols[i % 7], l: 0 }; });
  const step = () => { cx.clearRect(0, 0, W, H); bits = bits.filter((q) => q.y < H + 20 && q.l < 240);
    for (const q of bits) { q.l++; q.vy += .22; q.vx *= .985; q.vy *= .985; q.x += q.vx; q.y += q.vy; q.r += q.vr;
      cx.save(); cx.translate(q.x, q.y); cx.rotate(q.r); cx.scale(1, Math.cos(q.l * .2)); cx.fillStyle = q.c; cx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); cx.restore(); }
    if (bits.length && cv.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function reveal(el, cards) {
  const box = el.querySelector('.cp-cards'), wrap = el.querySelector('.cp-pack');
  box.innerHTML = cards.map((c) => `<div class="cp-deal">${cardHtml(c.k)}${(me.album[c.k] || 0) <= 1 ? `<span class="cp-new">NEW</span>` : ''}</div>`).join('');
  el.querySelector('.cp-tear-hint').hidden = true;
  const ds = [...box.children], W = innerWidth, cw = W < 640 ? Math.min(118, (W - 48) / 3) : 150, ch = cw * 1.42;
  box.style.setProperty('--cw', cw + 'px');
  ds.forEach((d) => { d.style.transition = 'none'; d.style.transform = 'translate(0, 40px) scale(.9)'; });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ds.forEach((d, i) => { d.style.transition = `transform .55s cubic-bezier(.2,1.1,.35,1) ${i * 70}ms`; d.style.transform = `translate(${(i - 2) * 10}px, ${-ch * .95}px) rotate(${(i - 2) * 4}deg)`; });
    setTimeout(() => {
      box.classList.add('is-front'); wrap.classList.add('is-gone');
      ds.forEach((d, i) => { d.style.transition = 'transform .75s cubic-bezier(.2,1.25,.35,1)';
        let x, y; if (W < 640) { const row = i < 3 ? 0 : 1, col = row ? i - 3 : i, n = row ? 2 : 3; x = (col - (n - 1) / 2) * (cw + 10); y = (row ? .5 : -.5) * (ch + 10) - 20; }
        else { x = (i - 2) * (cw + 18); y = (i - 2) * (i - 2) * 6 - 20; }
        d.style.transform = `translate(${x}px, ${y}px) rotate(${[-2, 1, 2, -1.5, 1.5][i]}deg)`; });
      setTimeout(() => { const a = el.querySelector('.cp-after'); if (a) a.hidden = false; }, 600);
    }, RM ? 0 : 820);
  }));
}

/* ---------- the daily challenge ---------- */
async function play() {
  let q;
  try { q = await api('/ch/start', {}); }
  catch (e) { me = await api('/me').catch(() => me); draw(); X.toast(T('วันนี้เล่นไปแล้ว', 'Already played today')); return; }
  ch = { q, lives: 1 };
  showQ();
}
function showQ() {
  const q = ch.q, en = X.en, title = q.type === 'order' ? (en ? q.q.qEn : q.q.q) : (en ? q.q.qEn : q.q.q);
  const head = `<div class="cp-ch-h"><span>${q.i + 1} / ${q.n}</span><div class="cp-timer"><i style="animation-duration:${(q.left || q.limit * 1000)}ms"></i></div></div><h2 class="cp-sh">${esc(title)}</h2>`;
  let body;
  if (q.type === 'order') {
    body = `<p class="cp-hint">${T('แตะตามลำดับ แตะซ้ำเพื่อเอาออก', 'Tap them in order; tap again to take one out')}</p><div class="cp-ord">${q.q.items.map((id) => { const m = X.member(id);
      return `<button data-cp="ord" data-id="${id}"><img src="${esc(X.photoSm(m))}" alt="" ><span data-noloc>${esc(X.nick(m))}</span><b class="cp-ord-n"></b></button>`; }).join('')}</div>
      <div class="cp-acts"><button class="cp-btn" data-cp="ordok" disabled>${T('ส่งคำตอบ', 'Answer')}</button></div>`;
  } else {
    const opt = (o, i) => o.m ? (() => { const m = X.member(o.m); return `<button data-cp="ans" data-a="${i}"><img src="${esc(X.photoSm(m))}" alt=""><span data-noloc>${esc(X.nick(m))}</span></button>`; })()
      : `<button data-cp="ans" data-a="${i}" class="is-text"><span>${esc(en && o.tEn ? o.tEn : o.t)}</span></button>`;
    body = (q.type === 'photo' ? `<div class="cp-zoom" style="--zx:${(q.q.zoom.x * 100).toFixed(0)}%;--zy:${(q.q.zoom.y * 100).toFixed(0)}%;--dur:${q.limit * 1000}ms"><img src="${X.api}/cards/img?t=${esc(q.q.img)}" alt="${T('รูปที่ต้องทาย', 'The photo to guess')}"></div>` : '')
      + `<div class="cp-opts${q.q.opts[0].m ? ' is-faces' : ''}">${q.q.opts.map(opt).join('')}</div>`;
  }
  sheet(head + body, 'is-ch');
  ch.order = [];
  clearTimeout(ch.to); ch.to = setTimeout(() => answer(q.type === 'order' ? ch.order : -1), (q.left || q.limit * 1000) + 400);
}
async function answer(a) {
  clearTimeout(ch.to);
  document.querySelectorAll('.cp-ov [data-cp="ans"], .cp-ov [data-cp="ord"], .cp-ov [data-cp="ordok"]').forEach((b) => { b.disabled = true; });
  let r;
  try { r = await api('/ch/answer', { a }); } catch (e) { r = { ok: false }; }
  if (r.ok && r.next) { const b = document.querySelector(`.cp-ov [data-a="${a}"]`); if (b) b.classList.add('is-good'); setTimeout(() => { ch.q = r.next; showQ(); }, 450); return; }
  if (r.ok && r.passed) {
    sheet(`<h2 class="cp-sh">${T('ผ่านครบทุกข้อ! 🎉', 'Every one right! 🎉')}</h2><p class="cp-hint">${T('ได้ 1 ซอง เปิดได้เลย', 'You won a pack')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="open" data-kind="ch">${T('เปิดซอง', 'Open it')}</button></div>`);
    me = await api('/me').catch(() => me); X.badge(me.packs); draw(); return;
  }
  const q = ch.q;
  if (q.type !== 'order' && r.right != null) { const good = document.querySelector(`.cp-ov [data-a="${r.right}"]`), bad = document.querySelector(`.cp-ov [data-a="${a}"]`); if (good) good.classList.add('is-good'); if (bad && bad !== good) bad.classList.add('is-bad'); }
  setTimeout(() => {
    const right = q.type === 'order' && r.right ? `<div class="cp-ord is-right">${r.right.map((id, i) => { const m = X.member(id); return `<span><b>${i + 1}</b><img src="${esc(X.photoSm(m))}" alt=""><em data-noloc>${esc(X.nick(m))}</em></span>`; }).join('')}</div>` : '';
    sheet(`<h2 class="cp-sh">${r.late ? T('หมดเวลา', "Time's up") : T('ยังไม่ถูก', 'Not quite')}</h2>${right}<p class="cp-hint">${T('วันนี้ยังไม่ได้ซองจากภารกิจ พรุ่งนี้มาลองใหม่นะ', 'No challenge pack today. Try again tomorrow!')}</p>
      <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ปิด', 'Close')}</button></div>`);
    api('/me').then((m) => { me = m; X.badge(me.packs); draw(); }).catch(() => {});
  }, q.type === 'order' ? 0 : 1100);
}

/* ---------- events ---------- */
function onClick(e) {
  const b = e.target.closest('[data-cp]'); if (!b) return;
  const a = b.dataset.cp;
  if (a === 'signin') return X.signIn();
  if (a === 'tab') { view = b.dataset.v; draw(); return; }
  if (a === 'atab') { albumTab = b.dataset.v; draw(); return; }
  if (a === 'open') { closeSheet(); openPack(b.dataset.kind, b.dataset.e); return; }
  if (a === 'play') { play(); return; }
  if (a === 'card') { openCard(b.dataset.k); return; }
  if (a === 'flip') { b.classList.toggle('is-back'); return; }
  if (a === 'close') { closeSheet(); X.clearTrade(); return; }
  if (a === 'close-pack') { closeSheet(); view = 'album'; draw(); return; }
  if (a === 'member') { closeSheet(); X.openMember(b.dataset.id); return; }
  if (a === 'gift') { if (confirm(T('ให้การ์ดใบนี้กับเพื่อน? ได้ลิงก์ไปส่ง เพื่อนกดรับแล้วการ์ดจะย้ายไป', 'Gift this card? You get a link; it moves when your friend takes it.'))) makeOffer(b.dataset.k, null); return; }
  if (a === 'trade') { openTrade(b.dataset.k); return; }
  if (a === 'wfin' || a === 'wmem') {
    const ov = b.closest('.cp-ov');
    if (a === 'wfin') { ov.dataset.f = b.dataset.f; ov.querySelectorAll('[data-cp="wfin"]').forEach((x) => x.classList.toggle('is-on', x === b)); }
    else { ov.dataset.m = b.dataset.id; ov.querySelectorAll('[data-cp="wmem"]').forEach((x) => x.classList.toggle('is-on', x === b)); }
    if (ov.dataset.m) { const k = `${data.series[data.series.length - 1].id}:${ov.dataset.m}:${ov.dataset.f}`; ov.dataset.want = k;
      ov.querySelector('.cp-want-slot').innerHTML = cardHtml(k); ov.querySelector('[data-cp="mktrade"]').disabled = false; }
    return;
  }
  if (a === 'mktrade') { const ov = b.closest('.cp-ov'); makeOffer(b.dataset.k, ov.dataset.want); return; }
  if (a === 'share') { shareLink(b.dataset.c, false); return; }
  if (a === 'cancel') { api('/trade/cancel', { c: b.dataset.c }).then(() => api('/me')).then((m) => { me = m; draw(); }).catch(() => {}); return; }
  if (a === 'accept') {
    b.disabled = true;
    api('/trade/accept', { c: b.dataset.c }).then(async (r) => { X.clearTrade(); me = await api('/me'); view = 'album'; draw();
      sheet(`<h2 class="cp-sh">${T('ได้การ์ดแล้ว!', 'Done!')}</h2><div class="cp-offer-row is-center">${r.got.map((k) => `<div class="cp-mini is-l">${cardHtml(k)}</div>`).join('')}</div>
        <div class="cp-acts"><button class="cp-btn" data-cp="close">${T('ดูอัลบั้ม', 'See the album')}</button></div>`); })
      .catch((err) => { b.disabled = false; X.toast(err.message === 'busy' ? T('วันนี้รับแลกครบ 10 ครั้งแล้ว', '10 trades today already') : T('แลกไม่ได้ การ์ดอาจไม่อยู่แล้ว', "Couldn't trade: the cards may have moved")); });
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
  X = ctx; root = el;
  if (!root.dataset.cpBound) { document.addEventListener('click', onClick); root.dataset.cpBound = '1'; }
  draw();
  if (!data) data = await fetch('/data/cards.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => null);
  if (!X.uid) { draw(); return; }
  try { me = await api('/me'); X.badge(me.packs); } catch (e) { root.innerHTML = `<div class="cp-wrap"><h1 class="cp-h">${T('การ์ดเมมเบอร์', 'Member cards')}</h1><p class="cp-lead">${T('ตอนนี้โหลดการ์ดไม่ได้ ลองใหม่อีกครั้ง', "Couldn't load the cards just now")}</p></div>`; return; }
  draw();
  if (X.trade) openOffer(X.trade);
}
window.CardPack = { mount, catStreak };
})();
