/* The booth viewer around lib/three/booths.js: day, round and booth pickers, the round's three members and where else each is
   that day. It reads the event's own `rota` and `booths`, so the schedule is kept in one place. mountBooths(el, …) fills el. */
import { createBooths } from './booths.js?v=13';   // raise v with every change to that file

const CSS = `
.b3{ --b3-c:#C01A2B; --b3-ink:#3A1418; --b3-soft:#7E5A5C; --b3-card:#fff; --b3-line:rgba(58,20,24,.12); --b3-fill:rgba(192,26,43,.07); container:b3 / inline-size; text-align:left; color:var(--b3-ink); font-family:var(--font); -webkit-tap-highlight-color:transparent; }
.b3.is-night{ --b3-c:#FF6B78; --b3-ink:#FBEDEE; --b3-soft:#CDAFB2; --b3-card:#2B1719; --b3-line:rgba(251,237,238,.16); --b3-fill:rgba(255,107,120,.14); }
.b3 *{ box-sizing:border-box; }
.b3 button{ font:inherit; color:inherit; border:0; background:none; padding:0; cursor:pointer; touch-action:manipulation; transition:scale .15s; }
.b3 button:active{ scale:.96; } .b3 button:focus-visible, .b3 canvas:focus-visible{ outline:3px solid var(--b3-c); outline-offset:2px; }
.b3-days{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
.b3 .b3-day{ min-height:54px; border-radius:16px; background:var(--b3-card); box-shadow:inset 0 0 0 1px var(--b3-line); line-height:1.25; font-weight:600; font-size:16px; padding:6px 4px; }
.b3-day small{ display:block; font-weight:500; font-size:13px; color:var(--b3-soft); }
.b3 .b3-day.on{ background:var(--dg); color:var(--di); box-shadow:none; } .b3-day.on small{ color:inherit; }
.b3-row{ display:flex; gap:7px; overflow-x:auto; scrollbar-width:none; margin:10px calc(var(--b3-gut,16px) * -1) 0; padding:2px var(--b3-gut,16px); scroll-padding:0 var(--b3-gut,16px); } .b3-row::-webkit-scrollbar{ display:none; }
.b3 .b3-t{ flex:none; min-height:44px; padding:0 15px; border-radius:22px; background:var(--b3-card); box-shadow:inset 0 0 0 1px var(--b3-line); font-weight:600; font-size:15px; font-variant-numeric:tabular-nums; }
.b3 .b3-t.on{ background:var(--b3-ink); color:var(--b3-card); box-shadow:none; } .b3-t.is-done:not(.on){ opacity:.5; } .b3-t.is-now::before{ content:''; display:inline-block; width:8px; height:8px; border-radius:50%; background:#E4457E; margin-right:7px; }
.b3-stage{ position:relative; margin-top:12px; border-radius:26px; overflow:hidden; background:#8FC6E8; aspect-ratio:1/.96; isolation:isolate; } .b3.is-night .b3-stage{ background:#1D2F5C; }
.b3-stage canvas{ display:block; width:100%; height:100%; cursor:grab; }
.b3 .b3-go{ position:absolute; top:50%; width:44px; height:44px; margin-top:-22px; border-radius:50%; background:rgba(255,255,255,.9); color:#3A1418; display:grid; place-items:center; box-shadow:0 2px 10px rgba(30,20,40,.18); } .b3-go svg, .b3-tool svg{ width:20px; height:20px; }
.b3-go.is-l{ left:8px; } .b3-go.is-r{ right:8px; } .b3-stage.is-wide .b3-go{ top:auto; bottom:12px; }   /* a day with a fourth cabinet: at its edges they would lie on the faces */
.b3-tools{ position:absolute; top:10px; right:10px; display:flex; gap:8px; } .b3 .b3-tool{ width:44px; height:44px; border-radius:50%; background:rgba(255,255,255,.9); color:#3A1418; display:grid; place-items:center; box-shadow:0 2px 10px rgba(30,20,40,.18); }
.b3-mock{ position:absolute; left:12px; top:14px; padding:6px 12px; border-radius:16px; background:rgba(58,20,24,.78); color:#fff; font-size:13px; font-weight:600; pointer-events:none; }
.b3-wait{ position:absolute; inset:0; display:grid; place-items:center; align-content:center; gap:4px; text-align:center; padding:24px 64px; color:#17374F; font-weight:600; pointer-events:none; animation:b3-wait .25s .35s both; } @keyframes b3-wait{ from{ opacity:0; } } .b3.is-night .b3-wait{ color:#E6EDFB; } .b3-wait[hidden], .b3.is-flat :is(.b3-tools, .b3-mock){ display:none; }
.b3-chips{ --n:8; } .b3 .b3-k{ flex:none; min-height:44px; padding:0 15px; border-radius:22px; font-weight:600; font-size:15px; background:var(--b3-card); box-shadow:inset 0 0 0 1px var(--b3-line); white-space:nowrap; }
.b3-k i{ display:inline-block; width:9px; height:9px; border-radius:50%; background:var(--k); margin-right:8px; } .b3 .b3-k.on{ background:var(--k); color:#fff; box-shadow:none; } .b3-k.on i{ background:#fff; }
.b3-info{ margin-top:14px; background:var(--b3-card); border-radius:22px; padding:16px; box-shadow:0 1px 2px rgba(58,20,24,.05), 0 8px 24px rgba(58,20,24,.06); }
.b3-info h4{ margin:0; font-size:21px; line-height:1.2; font-weight:700; text-wrap:balance; } .b3-info p{ margin:4px 0 0; font-size:15px; line-height:1.5; color:var(--b3-soft); } .b3-info p b{ color:var(--b3-ink); font-weight:600; }
.b3-faces{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:14px; max-width:460px; } .b3 .b3-f{ text-align:center; font-weight:600; font-size:15px; line-height:1.3; }
.b3-f img{ display:block; width:100%; aspect-ratio:1; object-fit:cover; border-radius:14px; margin-bottom:6px; background:var(--b3-fill); }
/* the ring of the one picked lies inside her picture, and her button does not shrink: a ring outside it was left half drawn by Safari on the iPhone (the owner, 22 Dec 2026) */
.b3 .b3-f{ position:relative; transition:none; } .b3 .b3-f:active{ scale:none; } .b3-f:active img{ opacity:.8; }
.b3-f.on::after{ content:''; position:absolute; top:0; left:0; right:0; aspect-ratio:1; border-radius:14px; box-shadow:inset 0 0 0 4px var(--b3-c), inset 0 0 0 6px var(--b3-card); pointer-events:none; }
/* the special lane's cabinet: one tile the card's width under the booth's three */
.b3 .b3-lane{ display:flex; align-items:center; gap:14px; width:100%; max-width:460px; margin-top:12px; padding:8px; border-radius:18px; background:var(--b3-fill); text-align:left; font-size:17px; } .b3-lane img{ flex:none; width:64px; margin:0; } .b3-lane small{ display:block; font-size:14px; font-weight:600; color:var(--b3-c); } .b3-lane em{ display:block; font-style:normal; font-size:14px; font-weight:500; color:var(--b3-soft); } .b3-lane em b{ color:var(--b3-ink); font-weight:600; } .b3-lane.on::after{ inset:0; aspect-ratio:auto; border-radius:18px; box-shadow:inset 0 0 0 3px var(--b3-c); }
.b3-faces:empty{ display:none; }
.b3-her{ margin-top:16px; padding-top:14px; border-top:1px solid var(--b3-line); } .b3-her[hidden]{ display:none; } .b3-her > b{ display:block; font-size:16px; }
.b3-her ol{ list-style:none; margin:8px 0 0; padding:0; display:grid; gap:6px; } .b3-her li button{ width:100%; min-height:44px; display:flex; align-items:center; gap:10px; padding:0 14px; border-radius:14px; background:var(--b3-fill); text-align:left; font-size:15px; font-weight:500; }
.b3-her time{ font-weight:700; font-variant-numeric:tabular-nums; flex:none; } .b3-her li i{ width:9px; height:9px; border-radius:50%; background:var(--k); flex:none; } .b3 .b3-her li button.on{ background:var(--b3-c); color:#fff; } .b3.is-night .b3-her li button.on{ color:#2B1719; } .b3-her .on i{ background:currentColor; }
.b3-note{ margin:14px 2px 0; font-size:14px; line-height:1.55; color:var(--b3-soft); }
.b3-shot{ position:fixed; inset:0; z-index:9999; background:rgba(20,8,10,.82); display:grid; place-items:center; align-content:center; gap:14px; padding:20px; } .b3-shot img{ max-width:min(100%,460px); max-height:74vh; border-radius:18px; } .b3-shot p{ margin:0; color:#fff; font-weight:600; text-align:center; } .b3 .b3-shot button{ min-height:46px; padding:0 26px; border-radius:23px; background:#fff; color:#3A1418; font-weight:700; }
@container b3 (min-width:760px){ .b3-main{ display:grid; grid-template-columns:minmax(0,1.55fr) minmax(0,1fr); gap:18px; align-items:start; margin-top:12px; } .b3-main .b3-stage, .b3-main .b3-info{ margin-top:0; } }
@container b3 (min-width:560px){ .b3-row{ flex-wrap:wrap; margin-inline:0; padding-inline:0; } }
@media (prefers-reduced-motion:reduce){ .b3 *{ transition:none !important; } }`;

const FAM = () => getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'system-ui, sans-serif';   // the page's own font
const SHORT = { snap:'Snap & Smile!', stamp:'Magic Stamp', sprinkle:'Sprinkle Party!', tap:'Tap! Tap! Boom!', snowball:'Snowball Go!', roll:'Roll & Hop!', hachi:'Hachi Cha', merch:'Merchandise' };
const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], WD = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์'];
const ME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

export function mountBooths(el, { ev, members, base = '', night = false, en = false, at:was, save, files }){
  const t = (th, e) => en ? e : th; let gone = false;
  if(!document.getElementById('b3-css')){ const s = document.createElement('style'); s.id = 'b3-css'; s.textContent = CSS; document.head.append(s); }
  // a kind with `of` is one more lane of that booth (Snap & Smile!'s special lane), not a booth to stop at: it has a cabinet of its own beside the booth's
  const laneOf = k => (ev.rota.kinds.find(x => x.k === k) || {}).of, extra = ev.rota.rounds.filter(r => laneOf(r.k)), who = r => r.ids[0] || `guest:${r.guest}`; members = { ...members }; extra.forEach(r => { if(r.guest) members[who(r)] = { n:r.guest, p:r.photo, guest:true }; });
  const R = { ...ev.rota, kinds:ev.rota.kinds.filter(K => !K.of), rounds:ev.rota.rounds.filter(r => !laneOf(r.k)) }, kinds = R.kinds, days = [...new Set(R.rounds.map(r => r.d))].sort(), times = d => [...new Set(ev.rota.rounds.filter(r => r.d === d).map(r => r.a))].sort();
  const lane = (d, a, k) => extra.find(r => r.d === d && r.a === a && laneOf(r.k) === k);
  const at = (d, a, k) => { const q = R.rounds.find(r => r.d === d && r.a === a && r.k === k), l = !q && lane(d, a, k); return q || (l ? { ...l, k, ids:[] } : undefined); }, kind = k => kinds.find(x => x.k === k), end = (d, a) => ev.rota.rounds.find(r => r.d === d && r.a === a).b;
  const settle = () => { if(at(S.d, S.a, S.k)) return; const k = kinds.find(K => at(S.d, S.a, K.k)); if(k) S.k = k.k; else S.a = times(S.d)[0]; };   // an hour only the special lane is open
  const clock = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Bangkok', hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { d:`${p.year}-${p.month}-${p.day}`, t:`${p.hour}:${p.minute}` }; };
  const st = (d, a) => { const n = clock(), b = end(d, a); return d < n.d || (d === n.d && b <= n.t) ? 'done' : d === n.d && a <= n.t ? 'now' : ''; };
  const first = () => { const n = clock(), d = days.find(x => x >= n.d) || days[days.length - 1]; return { d, a:times(d).find(a => st(d, a) !== 'done') || times(d)[0] }; };
  const S = { ...first(), k:kinds[0].k, m:null, ...was }, dm = d => { const [y, m, x] = d.split('-').map(Number); return { w:(en ? WE : WD)[new Date(y, m - 1, x).getDay()], t:`${x} ${(en ? ME : M)[m - 1]}` }; };
  const name = id => members[id].n, small = id => files && files[members[id].p] || base + members[id].p.replace(/^photos\/(?=[^/]+$)/, 'photos/s/');
  el.classList.add('b3'); el.classList.toggle('is-night', night);
  el.innerHTML = `<div class="b3-days" role="group" aria-label="${t('เลือกวัน', 'Pick a day')}">${days.map(d => { const T = ev.dayTheme[d], x = dm(d); return `<button class="b3-day" data-d="${d}" style="--dg:${T.bg};--di:${T.ink}">${x.w} ${x.t}<small>${esc(t(T.th.replace('ธีม ', ''), T.en.replace('Theme: ', '')))}</small></button>`; }).join('')}</div>
    <div class="b3-row b3-times" role="group" aria-label="${t('เลือกรอบ', 'Pick a round')}"></div>
    <div class="b3-main"><div><div class="b3-stage"><canvas tabindex="0" role="img"></canvas><span class="b3-mock">${t('บูธจำลอง', 'Mock-up')}</span>
      <div class="b3-tools"><button class="b3-tool" data-act="home" aria-label="${t('กลับมุมเริ่มต้น', 'Back to the first view')}">${svg('M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5')}</button><button class="b3-tool" data-act="save" aria-label="${t('บันทึกเป็นภาพ', 'Save as a picture')}">${svg('M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 20h14')}</button></div>
      <button class="b3-go is-l" data-go="-1" aria-label="${t('บูธก่อนหน้า', 'Previous booth')}">${svg('m15 5-7 7 7 7')}</button><button class="b3-go is-r" data-go="1" aria-label="${t('บูธถัดไป', 'Next booth')}">${svg('m9 5 7 7-7 7')}</button><div class="b3-wait">${t('กำลังตั้งบูธ…', 'Setting up the booth…')}</div></div>
      <div class="b3-row b3-chips" role="group" aria-label="${t('เลือกบูธ', 'Pick a booth')}">${kinds.map(K => `<button class="b3-k" data-k="${K.k}" style="--k:${K.c}"><i></i>${esc(SHORT[K.k] || K.th)}</button>`).join('')}</div></div>
    <div class="b3-info" aria-live="polite"></div></div>
    <p class="b3-note">${t('ลากซ้ายขวาเพื่อหมุนบูธ แตะน้องเพื่อดูรอบอื่นของวันนั้น ตัวบูธปั้นขึ้นจากโปสเตอร์กิจกรรม ไม่ใช่หน้าตาบูธจริง และผู้จัดยังไม่ได้ประกาศตำแหน่งบูธในงาน', 'Drag sideways to turn the booth, tap a member for their other rounds that day. The booths are modelled after the activity posters: they are not what the real ones look like, and where each stands has not been announced.')}</p>`;
  const $ = q => el.querySelector(q), $$ = q => [...el.querySelectorAll(q)], cv = $('canvas'); let V = null;
  const seen = (row, on) => { if(row && on) row.scrollTo({ left:on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior:'smooth' }); };
  function draw(way = 0){
    settle(); const r = at(S.d, S.a, S.k), l = lane(S.d, S.a, S.k), L = l && who(l), K = kind(S.k), B = ev.booths.items.find(x => x.key === S.k), x = dm(S.d); if(S.m && !r.ids.includes(S.m) && S.m !== L) S.m = null;
    $$('.b3-day').forEach(b => { b.classList.toggle('on', b.dataset.d === S.d); b.setAttribute('aria-pressed', b.dataset.d === S.d); });
    $('.b3-stage').classList.toggle('is-wide', extra.some(q => q.d === S.d)); const T = $('.b3-times'); T.innerHTML = times(S.d).map(a => { const s = st(S.d, a); return `<button class="b3-t${a === S.a ? ' on' : ''}${s ? ` is-${s}` : ''}" data-a="${a}" aria-pressed="${a === S.a}">${a}–${end(S.d, a)}</button>`; }).join('');
    $$('.b3-k').forEach(b => { b.classList.toggle('on', b.dataset.k === S.k); b.setAttribute('aria-pressed', b.dataset.k === S.k); });
    seen(T, T.querySelector('.on')); seen($('.b3-chips'), $('.b3-k.on'));
    const price = !B ? '' : (B.opts || [{ tickets:B.tickets }]).map(o => `<b>${o.tickets} ${t('ใบ', o.tickets === 1 ? 'ticket' : 'tickets')}</b> (${(o.tickets * ev.booths.ticket).toLocaleString('en-US')} ${t('บาท', 'THB')})`).join(t(' หรือ ', ' or '));
    $('.b3-info').innerHTML = `<h4>${esc(B ? B.name : K.th)}</h4><p>${B ? `${esc(en && B.full ? B.full.en : B.th)}<br>${t('ใช้บัตรกิจกรรม', 'Costs')} ${price}` : t('เมมเบอร์อยู่เต็ม 1 ชั่วโมง', 'Members stay the full hour')}</p>
      <div class="b3-faces">${r.ids.map(id => `<button class="b3-f${id === S.m ? ' on' : ''}" data-m="${id}" aria-pressed="${id === S.m}"><img src="${small(id)}" alt="">${esc(name(id))}</button>`).join('')}</div>${l ? `<button class="b3-f b3-lane${L === S.m ? ' on' : ''}" data-m="${esc(L)}" aria-pressed="${L === S.m}"><img src="${small(L)}" alt=""><span><small>${t('เลนพิเศษ', 'Special lane')}</small>${esc(name(L))}${l.tickets ? `<em>${t('ราคาพิเศษ', 'Special price:')} <b>${l.tickets} ${t('ใบ', l.tickets === 1 ? 'ticket' : 'tickets')}</b> (${(l.tickets * ev.booths.ticket).toLocaleString('en-US')} ${t('บาท', 'THB')})</em>` : ''}</span></button>` : ''}<div class="b3-her" hidden></div>`;
    cv.setAttribute('aria-label', `${t('บูธจำลอง', 'Mock-up of')} ${B ? B.name : K.th} ${x.t} ${t('รอบ', '')} ${S.a}${t(' มี ', ': ')}${[...r.ids, ...(L ? [L] : [])].map(name).join(', ')}`);
    if(V){ V.show(S.k, r.ids, S.d, way, L || null); if(S.m) V.pick(S.m); } her();
  }
  function her(){
    const H = $('.b3-her'); $$('.b3-f').forEach(b => { b.classList.toggle('on', b.dataset.m === S.m); b.setAttribute('aria-pressed', b.dataset.m === S.m); }); H.hidden = !S.m; if(!S.m) return;
    const L = ev.rota.rounds.filter(r => r.d === S.d && (r.ids.includes(S.m) || r.guest && who(r) === S.m)).sort((p, q) => p.a < q.a ? -1 : 1);
    H.innerHTML = `<b>${esc(name(S.m))} ${t(`อยู่ ${L.length} รอบในวันที่ ${dm(S.d).t}`, `· ${L.length} ${L.length === 1 ? 'round' : 'rounds'} on ${dm(S.d).t}`)}</b><ol>${L.map(r => `<li><button data-to="${r.a}|${laneOf(r.k) || r.k}" class="${r.a === S.a && (laneOf(r.k) || r.k) === S.k ? 'on' : ''}" style="--k:${kind(laneOf(r.k) || r.k).c}"><time>${r.a}</time><i></i>${esc(SHORT[laneOf(r.k) || r.k] || kind(r.k).th)}${laneOf(r.k) ? ` · ${t('เลนพิเศษ', 'special lane')}` : ''}</button></li>`).join('')}</ol>`;
  }
  const pick = id => { S.m = id && id !== S.m ? id : null; V && V.pick(S.m); her(); };
  const go = (k, way) => { const n = kinds.length, i = kinds.findIndex(x => x.k === S.k), j = kinds.findIndex(x => x.k === k); if(i === j) return; S.k = k; S.m = null; if(!at(S.d, S.a, k)) S.a = times(S.d).filter(a => at(S.d, a, k)).pop(); draw(way || (j > i ? 1 : -1)); };
  const step = d => go(kinds[(kinds.findIndex(x => x.k === S.k) + d + kinds.length) % kinds.length].k, d);
  el.addEventListener('click', e => { const b = e.target.closest('button'); if(!b || !el.contains(b)) return; const D = b.dataset;
    if(D.d){ S.d = D.d; if(!times(S.d).includes(S.a)) S.a = times(S.d)[0]; draw(); } else if(D.a){ S.a = D.a; draw(); } else if(D.k) go(D.k); else if(D.go) step(+D.go); else if(D.m) pick(D.m);
    else if(D.to){ const [a, k] = D.to.split('|'), i = kinds.findIndex(x => x.k === S.k), j = kinds.findIndex(x => x.k === k); S.a = a; S.k = k; draw(j < i ? -1 : 1); $('.b3-stage').scrollIntoView({ block:'nearest', behavior:'smooth' }); }
    else if(D.act === 'home'){ S.m = null; if(V){ V.pick(null); V.home(); } her(); } else if(D.act === 'save') shoot(b); });
  cv.addEventListener('keydown', e => { if(!V) return; if(e.key === 'ArrowLeft') V.turn(.25); else if(e.key === 'ArrowRight') V.turn(-.25); else return; e.preventDefault(); });

  async function shoot(btn){ if(!V || !$('.b3-wait').hidden) return; btn.disabled = true;
    try { const W = 1080, H = 1350, P = 1010, K = kind(S.k), r = at(S.d, S.a, S.k), x = dm(S.d); await document.fonts.ready; const logo = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = base + 'logos/santy-factory-2.png'; });
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), F = FAM(); g.fillStyle = '#FBEDEE'; g.fillRect(0, 0, W, H); g.drawImage(V.shot(W, P), 0, 0);
      g.fillStyle = '#C01A2B'; g.fillRect(0, P, W, 10); if(logo){ const h = 210, w = h * logo.width / logo.height; g.drawImage(logo, W - w - 50, P + 62, w, h); }
      g.fillStyle = '#3A1418'; { const l = lane(S.d, S.a, S.k), q = [...r.ids, ...(l ? [who(l)] : [])].map(name).join(' · '); let f = 54; do g.font = `700 ${f}px ${F}`; while(g.measureText(q).width > 660 && --f > 30); g.fillText(q, 56, P + 102, 660); } g.font = `600 38px ${F}`; g.fillText((ev.booths.items.find(b => b.key === S.k) || { name:K.th }).name, 56, P + 166, 660); g.fillText(`${x.w} ${x.t} · ${S.a}–${r.b}${t(' น.', '')}`, 56, P + 222, 660); g.fillStyle = '#7E5A5C'; g.font = `500 28px ${F}`; g.fillText(t('บูธจำลอง ไม่ใช่หน้าตาบูธจริง · 48thdb.com', 'A mock-up, not the real booth · 48thdb.com'), 56, P + 286, 660);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/png')), file = `santy-factory-${S.k}-${S.d}-${S.a.replace(':', '')}.png`; let done = false; try { done = !!(save && await save(blob, file)); } catch(_){}
      if(!done){ const u = URL.createObjectURL(blob), o = document.createElement('div'); o.className = 'b3-shot'; o.innerHTML = `<img alt="${t('ภาพบูธจำลอง', 'The booth mock-up')}"><p>${t('กดค้างที่ภาพเพื่อบันทึก', 'Press and hold the picture to save it')}</p><button>${t('ปิด', 'Close')}</button>`; o.querySelector('img').src = u; o.onclick = q => { if(q.target.tagName !== 'IMG'){ q.stopPropagation(); o.parentNode.remove(); URL.revokeObjectURL(u); } }; const w = document.createElement('div'); w.className = 'b3'; w.append(o); document.body.append(w); }
    } finally { btn.disabled = false; } }

  draw();
  Promise.all([500, 600, 700].map(w => document.fonts.load(`${w} 40px ${FAM()}`, /Mac|iP(hone|ad|od)/.test(navigator.platform) ? 'ก' : 'Aก').catch(() => {}))).then(() => { if(gone) return; try { V = createBooths(cv, { font:FAM(), base, night, files, photo:id => members[id].p, name, onPick:id => pick(id), onWait:on => { $('.b3-wait').hidden = !on; } }); draw(); }
    catch(err){ console.error(err); V = null; el.classList.add('is-flat'); $('.b3-wait').hidden = false; $('.b3-wait').textContent = t('เครื่องนี้เปิดภาพ 3D ไม่ได้ แต่ยังดูรายชื่อน้องแต่ละรอบได้ด้านล่าง', 'This device cannot show the 3D picture, but the members of each round are listed below'); } });
  return { night(on){ el.classList.toggle('is-night', on); V && V.night(on); }, get view(){ return V; }, state:S,
    set(o){ S.m = null; Object.assign(S, o); draw(); },   // opened from the table on its day, or at a member's booth
    back(){ seen($('.b3-times'), $('.b3-t.on')); seen($('.b3-chips'), $('.b3-k.on')); },   // put back on a page drawn anew: its rows return to what is picked
    dispose(){ gone = true; V && V.dispose(); V = null; } };
}
