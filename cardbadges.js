/* สมุดตรา, the badge book of /cards: the page, and a badge's own sheet. What a badge asks for is in badges.js.
 * Loaded by cardpack.js when the tab is opened; raise its ?v= there with a change. */
import { badges, tally, EVERY, LADDER, FAMS } from './badges.js?v=1';
const DAYS = [['อา', 'Sun', '#e2413e'], ['จ', 'Mon', '#f2c230'], ['อ', 'Tue', '#f08bb4'], ['พ', 'Wed', '#46a866'], ['พฤ', 'Thu', '#ef8a35'], ['ศ', 'Fri', '#4aa3e0'], ['ส', 'Sat', '#8a5cc7']];
const MON = [['ม.ค.', 'Jan'], ['ก.พ.', 'Feb'], ['มี.ค.', 'Mar'], ['เม.ย.', 'Apr'], ['พ.ค.', 'May'], ['มิ.ย.', 'Jun'], ['ก.ค.', 'Jul'], ['ส.ค.', 'Aug'], ['ก.ย.', 'Sep'], ['ต.ค.', 'Oct'], ['พ.ย.', 'Nov'], ['ธ.ค.', 'Dec']];
const MONL = [['มกราคม', 'January'], ['กุมภาพันธ์', 'February'], ['มีนาคม', 'March'], ['เมษายน', 'April'], ['พฤษภาคม', 'May'], ['มิถุนายน', 'June'], ['กรกฎาคม', 'July'], ['สิงหาคม', 'August'], ['กันยายน', 'September'], ['ตุลาคม', 'October'], ['พฤศจิกายน', 'November'], ['ธันวาคม', 'December']];
const TEAMS = { biii: ['BIII', 'Team BIII'], nv: ['NV', 'Team NV'], teamc: ['C', 'Team C'], 'trainee-bnk': ['TR', 'BNK48 Trainee'], 'trainee-cgm': ['TR', 'CGM48 Trainee'] };
/* the drawing on each: hand-drawn stickers, bg/badges/ (scripts/cards/make-badges.mjs) */
const SONG = { debut: 'curtain', sayonara: 'goggles', rabbit: 'rabbit', believers: 'shooting', s2565: 'firework', iiwake: 'bubble', shoujo: 'bow', sansei: 'hand', yume: 'sneaker', promise: 'knot', gingham: 'gingham', lipgloss: 'gloss', kibou: 'refrain', kissme: 'lips', lovetrip: 'lovetrip', borderless: 'globe', mirai: 'crystal', sakura: 'sakura', genchange: 'sprout', suki: 'hash', rumor: 'rumor', gflash: 'sunset', totsuzen: 'bolt', wink: 'wink', hokori: 'hill', lantern: 'lantern', masaka: 'letter', doushitemo: 'balloon', dai: 'thread', hetare: 'plaster', celeb: 'popper', kimiga: 'mugs', pony: 'ponytail', koi: 'flower', 'kibou-ressha': 'ktrain', kimi: 'dandelion', cnx: 'umbrella' };
const MONTH = ['hat', 'rose', 'mango', 'watergun', 'icecream', 'rain', 'candle', 'jasmine', 'mooncake', 'ghost', 'krathong', 'tree'], TEAMART = { biii: 'biii', nv: 'nv', teamc: 'teamc', 'trainee-bnk': 'trb', 'trainee-cgm': 'trc' };
const ONE = { week: 'crayons', year: 'calendar', two: 'sticks', 'first-h': 'gem', 'first-g': 'star', 'first-x': 'crown', cnx: 'bowl', thai: 'tuktuk', three: 'threecards', 's-oshi': 'oshi', 's-bday': 'cake', 's-swap': 'swap', 's-give': 'gift' };
const pic = (n, on = true) => `/bg/badges/${n}-1${on ? '' : '-0'}.webp`, img = (n, on) => `<img src="${pic(n, on)}" width="110" height="110" alt="" loading="lazy" decoding="async">`;
const drawn = (b) => b.fam === 'song' ? SONG[b.set] || 'refrain' : b.fam === 'gen' ? b.g + b.n : b.fam === 'team' ? TEAMART[b.team] || 'trb' : b.fam === 'month' ? MONTH[b.n - 1] : b.fam === 'member' ? 'm-' + b.who : b.fam === 'secret' && !b.got ? 'box' : ONE[b.id];
/* a sticker, stuck in a little askew, each its own way; the steps of one that has them are small stars under it */
export function medal(b) { let h = 7; for (const x of b.id) h = (h * 31 + x.charCodeAt(0)) % 997;
  return `<span class="mb${b.got ? '' : ' is-off'}" style="--r:${b.got ? (h % 9) - 4 : 0}deg">${img(drawn(b), b.got)}${b.steps.length > 1 ? `<i class="mb-pins">${b.steps.map((_, k) => img('pin', k < b.step)).join('')}</i>` : ''}</span>`; }
export function name(b, C) {
  const { T, X, D, setName } = C;
  return b.fam === 'song' ? setName(D.series.find((s) => s.id === b.set)) : b.fam === 'gen' ? `${b.g.toUpperCase()}48 ${T('รุ่น', 'Gen')} ${b.n}` : b.fam === 'team' ? (TEAMS[b.team] || [0, b.team])[1] : b.fam === 'member' ? X.nick(X.member(b.who)) : b.fam === 'month' ? T(...MONL[b.n - 1])
    : b.fam === 'secret' && !b.got ? T('ตราลับ', 'Secret')
    : { week: T('ครบ 7 วัน', 'All seven days'), year: T('ครบ 12 เดือน', 'All twelve months'), two: T('สองวง', 'Both groups'), 'first-h': T('Holo ใบแรก', 'First Holo'), 'first-g': T('Gold ใบแรก', 'First Gold'), 'first-x': T('Center ใบแรก', 'First Center'), cnx: T('สาวเชียงใหม่', 'From Chiang Mai'), thai: T('ทัวร์ทั่วไทย', 'Around Thailand'), three: T('ครบสามระดับ', 'All three levels'),
      's-oshi': T('เจอโอชิ', 'There she is'), 's-bday': T('วันเกิดโอชิ', "Oshi's birthday"), 's-swap': T('แลกครั้งแรก', 'First swap'), 's-give': T('ให้ครั้งแรก', 'First gift') }[b.id];
}
const about = (b, C) => { const { T } = C, n = name(b, C);
  return b.fam === 'song' ? T('มีการ์ดของทุกคนในเพลงนี้ ระดับไหนก็ได้', 'A card of everyone in this song, any level') : b.fam === 'gen' || b.fam === 'team' ? T(`มีการ์ดของทุกคนใน ${n} คนละใบ เพลงไหนก็ได้`, `A card of everyone in ${n}, from any song`)
    : b.fam === 'member' ? T(`เก็บการ์ดของ ${n} จากหลาย ๆ เพลง ระดับไหนก็ได้`, `Cards of ${n} from different songs, any level`) : b.fam === 'month' ? T(`มีการ์ดของทุกคนที่เกิดเดือน${n}`, `A card of everyone born in ${n}`)
    : b.fam === 'secret' && !b.got ? T('เล่นไปเรื่อย ๆ แล้วจะเจอเอง', 'Keep going: you will come upon it')
    : { week: T('มีการ์ดของคนที่เกิดครบทุกวัน จันทร์ถึงอาทิตย์', 'Cards of members born on every day of the week'), year: T('มีการ์ดของคนที่เกิดครบทุกเดือน', 'Cards of members born in every month'), two: T('มีการ์ด BNK48 และ CGM48 วงละ 10 คน', 'Ten members of each group'), cnx: T('มีการ์ดของทุกคนที่บ้านเกิดอยู่เชียงใหม่', 'A card of everyone from Chiang Mai'), thai: T('เก็บการ์ดของเมมเบอร์จากหลายจังหวัด', 'Members from different provinces'), three: T('มี Common, Holo และ Gold ของคนเดียวกัน เพลงไหนก็ได้', 'Common, Holo and Gold of the same member, from any song') }[b.id] || ''; };
const FAM = (T) => ({ start: [T('เริ่มต้น', 'First steps')], song: [T('เพลง', 'Songs')], gen: [T('รุ่น', 'Generations')], team: [T('ทีม', 'Teams')], member: [T('เมมเบอร์', 'Members')], month: [T('เดือนเกิด', 'Birth months')], more: [T('พิเศษ', 'Special')], secret: [T('ตราลับ', 'Secret')] });
let fam = 'all';
export const pick = (f) => { fam = f; };
/* as the cards held make them, and as the bank has written them down: one earned stays, though its cards have gone */
let kept = null, keptAt = '';
export const all = (C) => { const at = [C.keys.join(), C.sets.join(), C.ctr, (C.got || []).join(), C.did.join()].join('|'); if (at === keptAt) return kept; keptAt = at;
  return (kept = tally(badges(C.D, C.sets, C.ctr), C.keys, C.did).map((b) => (!b.got && (C.got || []).includes(b.id) ? { ...b, got: true, step: 1 } : b))); };
const one = (id, C) => all(C).find((b) => b.id === id), count = (C) => (C.n === undefined ? all(C).filter((b) => b.got).length : C.n);
export const art = (id, C) => { const b = one(id, C); return b ? pic(drawn({ ...b, got: true })) : ''; };
export const mini = (id, C) => { const b = one(id, C); return b ? `<img src="${pic(drawn({ ...b, got: true }))}" width="110" height="110" alt="${C.esc(name({ ...b, got: true }, C))}">` : ''; };
/* the frames for a shared album: a whole generation or team, or every song of a member's */
export const frames = (C) => all(C).filter((b) => (b.fam === 'gen' || b.fam === 'team') && b.got || b.fam === 'member' && b.full).sort((a, b) => (a.fam === 'member') - (b.fam === 'member') || b.of - a.of);
export async function drawFrame(g, W, H, id, C, k) {
  const b = one(id, C); if (!b) return; const cg = b.g === 'cgm', im = await k.loadImg(art(id, C)), t = name(b, C), w = 34;
  const q = g.createLinearGradient(0, 0, W, H); (cg ? ['#1f6f66', '#8ff0dc', '#2E8C82', '#d5fff5', '#1f6f66'] : ['#a91d57', '#ff9dc0', '#E4457E', '#ffe0ec', '#a91d57']).forEach((c, i) => q.addColorStop(i / 4, c));
  g.save(); g.lineWidth = w; g.strokeStyle = q; k.rr(g, w / 2, w / 2, W - w, H - w, 26); g.stroke(); g.beginPath(); g.rect(0, 0, W, H); g.fillStyle = q;   /* the corners outside the round one */
  [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].forEach(([x, y, a, c]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 * a, y); g.lineTo(x, y + 30 * c); g.closePath(); g.fill(); });
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.75)'; k.rr(g, w + 9, w + 9, W - 2 * w - 18, H - 2 * w - 18, 20); g.stroke();
  /* its sticker and its name, on a tab over the lower edge */
  k.fitText(g, t, 420, 38, 800); const tw = Math.min(420, g.measureText(t).width), pw = tw + 178, x = (W - pw) / 2, y = H - 96; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = '#fffdf8'; k.rr(g, x, y, pw, 76, 38); g.fill(); g.shadowColor = 'transparent';
  if (im) g.drawImage(im, x + 14, y - 26, 118, 118); g.fillStyle = cg ? '#1f6f66' : '#b5205f'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 142, y + 40); g.restore();
}
/* the book as a picture: its dotted page, the hardest stickers first */
export async function poster(C, k) {
  const { T, X } = C, l = all(C), on = l.filter((b) => b.got), rank = { gen: 0, team: 0, song: 1, more: 2, start: 2, secret: 3, member: 4, month: 5 };
  const show = [...on].sort((a, b) => (b.fam === 'member' && b.full) - (a.fam === 'member' && a.full) || rank[a.fam] - rank[b.fam] || b.of - a.of).slice(0, 30), cols = show.length > 20 ? 5 : show.length > 9 ? 4 : 3, rows = Math.ceil(show.length / cols);
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; try { if (document.fonts) await Promise.all(['800', '600'].map((w) => document.fonts.load(`${w} 64px ${k.font}`, 'AAกขที่'))); } catch (e) { /* the fallback font will do */ }
  const [ims, logo] = await Promise.all([Promise.all(show.map((b) => k.loadImg(art(b.id, C)))), k.loadImg(k.logo)]);
  g.fillStyle = '#E4457E'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < H; y += 54) for (let x = (y / 54 % 2) * 27; x < W; x += 54) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  g.save(); g.shadowColor = 'rgba(90,10,45,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#fffdf8'; k.rr(g, 56, 56, W - 112, H - 222, 34); g.fill(); g.restore();
  g.fillStyle = '#e9dfd0'; for (let y = 96; y < H - 190; y += 34) for (let x = 96; x < W - 80; x += 34) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#2b1420'; const head = T('สมุดตราของฉัน', 'My badge book'); k.fitText(g, head, W - 260, 74, 800); k.midText(g, head, W / 2, 168);
  g.font = `600 34px ${k.font}`; g.fillStyle = '#b5205f'; k.midText(g, T(`เก็บได้ ${on.length} จาก ${l.length} ตรา`, `${on.length} of ${l.length} badges`), W / 2, 222);
  const top = 256, bot = H - 196, cw = (W - 180) / cols, ch = Math.min((bot - top) / rows, cw * 1.14), y0 = top + (bot - top - ch * rows) / 2, z = Math.min(cw * .88, ch * .76);
  show.forEach((b, i) => { const r = Math.floor(i / cols), n = Math.min(cols, show.length - r * cols), x = W / 2 + (i % cols - (n - 1) / 2) * cw, y = y0 + r * ch + z / 2; let h = 7; for (const q of b.id) h = (h * 31 + q.charCodeAt(0)) % 997;
    if (ims[i]) { g.save(); g.translate(x, y); g.rotate(((h % 9) - 4) * Math.PI / 180); g.drawImage(ims[i], -z / 2, -z / 2, z, z); g.restore(); } const t = name(b, C); g.fillStyle = '#4a3340'; k.fitText(g, t, cw - 14, 24, 600); k.midText(g, t, x, y + z / 2 + 24); });
  if (logo) g.drawImage(logo, 62, H - 136, 154, 90); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `600 34px ${k.font}`; g.fillText('48thdb.com/cards', W - 62, H - 88); g.textAlign = 'left';
  return c;
}
const EXTRA = (T) => ({ pack: ['packnew', T('ซองลายสติกเกอร์', 'packs with your stickers')], collar: ['collar', T('ปลอกคอสีพิเศษของน้องแมว', 'special collars for your cat')], toy: ['yarn', T('ไหมพรมให้น้องแมว', 'a ball of yarn for your cat')] });
/* the way to the next pack: the badges since the last one, then what waits further on */
function road(n, C) { const { T } = C, un = (C.un || []).length, at = n % EVERY, base = n - at, X2 = EXTRA(T);
  return `<section class="mb-road"><div class="mb-next"><div><b>${T(`อีก ${EVERY - at} ตรา ได้ซองพิเศษ`, `${EVERY - at} more for a special pack`)}</b><span>${T('ทุก 5 ตรา ได้ 1 ซอง มีการ์ด 1 ใบ', 'One pack of one card for every five badges')}</span></div><div class="mb-dots" aria-hidden="true">${[...Array(EVERY)].map((_, i) => img('pin', i < at)).join('')}</div></div>
    <ol class="mb-way">${[...Array(8)].map((_, i) => Math.max(0, base - EVERY) + (i + 1) * EVERY).map((k) => { const e = LADDER.find(([a]) => a === k), got = k <= n; return `<li class="${got ? 'is-got' : k === base + EVERY ? 'is-next' : ''}">${img(e ? X2[e[1]][0] : 'pack', got || k === base + EVERY)}<b>${T(`${k} ตรา`, `${k}`)}</b>${got ? `<small>${T('ได้แล้ว', 'Got it')}</small>` : e ? `<small>${T('ซอง และ', 'A pack and ')}${X2[e[1]][1]}</small>` : ''}</li>`; }).join('')}</ol>
    ${C.bdOn ? `<button class="cp-btn mb-open" data-cp="open" data-kind="bd">${T(`เปิดซองจากสมุดตรา${C.bd > 1 ? ` (มี ${C.bd} ซอง)` : ''}`, `Open a badge pack${C.bd > 1 ? ` (${C.bd} waiting)` : ''}`)}</button>` : ''}
    ${C.bd > 1 || (C.bd && !C.bdOn) ? `<p class="mb-un">${C.bdOn ? T('เปิดได้วันละ 1 ซอง ที่เหลือเก็บไว้ให้ ไม่หายไปไหน', 'One a day: the rest are kept for you') : T(`วันนี้เปิดแล้ว เหลือ ${C.bd} ซอง เปิดได้อีกพรุ่งนี้`, `Opened today: ${C.bd} left, the next one tomorrow`)}</p>` : ''}
    ${un ? `<p class="mb-un">${T(`มี ${un} ตราที่ไม่นับรวมเพื่อรับซอง เพราะการ์ดใบนั้นเคยใช้นับไปแล้ว`, `${un} badge${un > 1 ? 's do' : ' does'} not count towards packs: the same cards counted once already`)}</p>` : ''}</section>`; }
const tile = (b, C) => { const { T } = C, sec = b.fam === 'secret' && !b.got; return `<button class="mb-it${b.got ? ' is-got' : ''}" data-cp="badge" data-v="${b.id}">${medal(b, C)}${(C.fresh || []).includes(b.id) ? '<em class="mb-new">NEW</em>' : ''}<b${b.fam === 'month' ? '' : ' data-noloc'}>${C.esc(name(b, C))}</b>${sec || b.full ? '' : `<small>${b.have}/${b.next}</small>`}</button>`; };
export function page(C) {
  const { T, esc } = C, l = all(C), got = l.filter((b) => b.got), F = FAM(T);
  const near = l.filter((b) => !b.full && b.have > 0 && b.fam !== 'secret' && b.of > 1).map((b) => [b, b.next - b.have]).sort((a, b) => a[1] - b[1] || b[0].have / b[0].next - a[0].have / a[0].next).filter(([b], i, q) => q.findIndex(([x]) => x.fam === b.fam) === i || i < 2).slice(0, 4).map(([b]) => b);
  return `<div class="mb-page"><div class="mb-side"><section class="mb-top"><div><h2>${T('สมุดตรา', 'Badge book')}</h2><p><strong>${got.length}</strong> / ${l.length} ${T('ตรา', 'badges')}</p></div>${got.length ? `<button class="cp-btn is-quiet" data-cp="badges-share">${T('แชร์', 'Share')}</button>` : ''}</section>
    ${road(count(C), C)}</div>
    ${near.length && fam === 'all' ? `<section><h3 class="mb-h">${T('ใกล้ได้แล้ว', 'Nearly there')}</h3><div class="mb-near">${near.map((b) => `<button data-cp="badge" data-v="${b.id}">${medal(b, C)}<span><b data-noloc>${esc(name(b, C))}</b><small>${T(`ขาดอีก ${b.next - b.have} ใบ`, `${b.next - b.have} to go`)}</small><i><u style="width:${(b.have / b.next * 100).toFixed(0)}%"></u></i></span></button>`).join('')}</div></section>` : ''}
    <div class="mb-fams">${[['all', T('ทั้งหมด', 'All')], ...FAMS.map((f) => [f, F[f][0]])].map(([f, t]) => `<button class="${fam === f ? 'is-on' : ''}" data-cp="bfam" data-v="${f}">${t}</button>`).join('')}</div>
    ${FAMS.filter((f) => fam === 'all' || fam === f).map((f) => { const q = l.filter((b) => b.fam === f), on = q.filter((b) => b.got).length, s = [...q].sort((a, b) => (C.fresh || []).includes(b.id) - (C.fresh || []).includes(a.id) || b.got - a.got), cut = fam === 'all' && s.length > 8 ? s.slice(0, 8) : s;
      return `<section><h3 class="mb-h">${F[f][0]}<small>${on}/${q.length}</small>${cut.length < s.length ? `<button data-cp="bfam" data-v="${f}">${T('ดูทั้งหมด', 'See all')} ›</button>` : ''}</h3><div class="mb-grid">${cut.map((b) => tile(b, C)).join('')}</div></section>`; }).join('')}</div>`;
}
/* a badge's own sheet: the cards of the reader's that count, and by name only what is still to find */
export function sheet(id, C) {
  const { T, esc, X, D, keys, cardHtml, setName } = C, b = all(C).find((x) => x.id === id); if (!b) return ''; const sec = b.fam === 'secret' && !b.got, std = keys.filter((k) => !k.endsWith(':x')), at = (k) => k.split(':');
  const fit = (s) => std.find((k) => { const [q, m] = at(k); return s.any ? s.any.includes(m) : m === s.m && (!(s.s || b.only) || q === (s.s || b.only)); });
  const lab = (s) => s.s ? setName(D.series.find((x) => x.id === s.s)) : s.m ? X.nick(X.member(s.m)) : s.day !== undefined ? T('วัน' + ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][s.day], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.day]) : s.mon ? T(...MONL[s.mon - 1]) : s.home || '';
  const seen = new Set(), rows = b.slots.map((s, i) => { let k = b.on[i] && (s.any || s.m) ? fit(s) : null; if (s.nth !== undefined && b.on[i]) k = std.find((q) => { const m = at(q)[1]; return s.any.includes(m) && !seen.has(m); }); if (k) seen.add(at(k)[1]); return { s, on: b.on[i], k }; });
  const hers = rows.filter((r) => r.k), miss = rows.filter((r) => !r.on && r.s.nth === undefined && lab(r.s)), frame = b.fam === 'gen' || b.fam === 'team' || b.fam === 'member';
  return `<div class="mb-one">${medal(b, C)}<h2 data-noloc>${esc(name(b, C))}</h2><p>${about(b, C)}</p>${sec || b.of < 2 ? '' : `<div class="mb-prog"><i><u style="width:${(b.have / b.of * 100).toFixed(0)}%"></u>${b.steps.slice(0, -1).map((n) => `<s style="left:${n / b.of * 100}%"></s>`).join('')}</i><span>${b.have}/${b.of}${b.steps.length > 1 && !b.full ? ` · ${T(`ขั้นถัดไปที่ ${b.next}`, `next step at ${b.next}`)}` : ''}</span></div>`}
    ${(C.un || []).includes(b.id) ? `<p class="mb-un">${T('ตรานี้ไม่นับรวมเพื่อรับซอง เพราะการ์ดใบนั้นเคยใช้นับไปแล้ว', 'It does not count towards a pack: the same cards counted once already')}</p>` : ''}
    ${frame ? `<p class="mb-gift">${T(b.fam === 'member' ? 'ครบทุกเพลง ได้กรอบชื่อเธอไว้ใช้ตอนแชร์อัลบั้ม' : 'ครบแล้วได้กรอบอัลบั้มสีของกลุ่มนี้', b.fam === 'member' ? 'Every song: a frame with her name for sharing your album' : "Complete it for an album frame in this group's colour")}</p>` : ''}</div>
    ${hers.length ? `<h3 class="mb-h">${T('ที่มีแล้ว', 'You have')}</h3><div class="mb-cards">${hers.map((r) => `<div>${cardHtml(r.k)}</div>`).join('')}</div>` : ''}
    ${!sec && miss.length ? `<div class="cp-lack"><h3>${T(`ยังขาดอีก ${miss.length}`, `${miss.length} still to find`)}</h3><p>${miss.map((r) => `<span${r.s.day !== undefined || r.s.mon ? '' : ' data-noloc'}>${esc(lab(r.s))}</span>`).join(' ')}</p></div>` : ''}`;
}
