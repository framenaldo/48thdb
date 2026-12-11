#!/usr/bin/env node
/* Plain pages for the questions fans type into Google about the members (the owner, 11 Dec 2026):
 *   f/birthdays.html, f/birthdays-<MM>.html   "วันเกิดเมมเบอร์ BNK48 เดือนธันวาคม"
 *   f/height.html     "ส่วนสูงเมมเบอร์ BNK48"          f/age.html        "อายุเมมเบอร์ BNK48"
 *   f/hometown.html   "เมมเบอร์ BNK48 จังหวัด…"         f/gen.html        "BNK48 รุ่น 1 มีใครบ้าง"
 *   f/graduated.html  "BNK48 จบการศึกษา"               f/blood.html      "กรุ๊ปเลือดเมมเบอร์"
 *   f/index.html      all of them                       sitemap-facts.xml (robots.txt names it)
 * Like e/ and m/ these are what search engines read; each member links to her /m/<id> page.
 * Current members only, except the graduates' page. Ages are counted on the day the script runs
 * (Thai time), so the "Event and song pages" workflow also runs it every night.
 * Needs the site served locally (.claude/launch.json, port 8823) and Chrome. Files that come out the same are left untouched.
 *   node scripts/make-fact-pages.mjs
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SITE || 'http://localhost:8823/';
const ORIGIN = 'https://48thdb.com';
const PORT = 9558, sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', ...(process.env.CI ? ['--no-sandbox'] : []),
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
let tab; for(let i = 0; i < 80 && !tab; i++){ try{ tab = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(x => x.type === 'page'); }catch{} if(!tab) await sleep(200); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if(m.id && waiting.has(m.id)){ waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(res => { const id = ++seq; waiting.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const run = async expr => { const r = (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result;
  if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600)); return r.result.value; };
await send('Page.navigate', { url: SITE + '?sw=off' }); await sleep(3000);
await send('Page.navigate', { url: SITE }); await sleep(6000);   // Firestore's member list lands
await run(`new Promise(r => { const w = () => (typeof SEED_SCHEDULE !== 'undefined' && state.members && state.members.length && document.readyState === 'complete') ? r() : setTimeout(w, 200); w(); })`);

const people = JSON.parse(await run(`JSON.stringify(state.members.map(m => { const g = getGroup(m.groupId) || {};
  return { id:m.id, nick:nickName(m), th:m.nameTh || '', group:g.name || '', gen:m.gen || null, birthday:m.birthday || '', height:+m.height || null,
    blood:m.blood || '', hometown:m.hometown || '', graduated:m.graduated || '' }; }))`));
ws.close(); chrome.kill();

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const M_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const M_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const ymd = s => s.slice(0, 10).split('-').map(Number);
const day = s => { const [y, m, d] = ymd(s); return `${d} ${M_TH[m - 1]} ${y}`; };
const TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const age = (b, on = TODAY) => { const [y, m, d] = ymd(b), [Y, M, D] = ymd(on); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };
let wrote = 0;
function put(rel, data){
  const f = join(ROOT, rel);
  if(existsSync(f) && Buffer.compare(readFileSync(f), Buffer.from(data)) === 0) return;
  mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); wrote++;
}

const now = people.filter(p => !p.graduated && p.group);
const GROUPS = ['BNK48', 'CGM48'].filter(g => now.some(p => p.group === g));
const COLOR = { BNK48:'#CB96C2', CGM48:'#5DC2B5' };
const who = p => `<a href="/m/${esc(p.id)}">${esc(p.nick)}</a>${p.th ? ` <span class="th">(${esc(p.th)})</span>` : ''}`;
const tag = p => `<span class="chip g" style="--c:${COLOR[p.group] || '#E4457E'}">${esc(p.group)}</span>${p.gen ? `<span class="chip">รุ่น ${p.gen}</span>` : ''}`;

const CSS = `:root{--pink:#E4457E;--teal:#2E8C82;--ink:#231B2B;--soft:#6E6478;--line:#EADDE6;--card:#fff;--bg:#FBF5F8}
@media (prefers-color-scheme:dark){:root{--ink:#F4EEF6;--soft:#B6AABD;--line:#3A2F42;--card:#1E1824;--bg:#141018}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 'Noto Sans Thai',system-ui,sans-serif}
a{color:inherit}.wrap{max-width:760px;margin:0 auto;padding:20px 16px 48px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.top a{font-weight:800;text-decoration:none}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;box-shadow:0 4px 0 var(--line);padding:22px}
h1{margin:0 0 6px;font-size:28px;line-height:1.25}.sub{margin:0 0 4px;color:var(--soft);font-weight:700}
h2{font-size:18px;margin:24px 0 8px}p{margin:8px 0}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}.chip{display:inline-block;padding:2px 10px;border-radius:99px;font-size:13px;font-weight:700;border:1px solid var(--line);text-decoration:none;margin-left:6px}
.chips .chip{margin-left:0;font-size:14px;padding:3px 12px}.chip.g{background:var(--c);color:#fff;border-color:transparent}.chip.on{background:var(--pink);color:#fff;border-color:transparent}
.list{list-style:none;padding:0;margin:0}.list li{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 0;padding:9px 0;border-bottom:1px solid var(--line)}
.list a{text-decoration:none;font-weight:800}.list .th{color:var(--soft);font-weight:400;margin-left:4px}
.list .k{flex:0 0 auto;min-width:74px;font-weight:800;color:var(--pink);font-variant-numeric:tabular-nums}.list .v{margin-left:auto;color:var(--soft);font-size:14px;padding-left:8px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0 0}.stat{border:1px solid var(--line);border-radius:16px;padding:10px 14px}
.stat b{display:block;font-size:22px;color:var(--pink)}.stat span{color:var(--soft);font-size:14px}
.go{display:block;margin:20px 0 0;padding:14px 18px;border-radius:16px;background:var(--pink);color:#fff;text-align:center;font-weight:800;text-decoration:none;box-shadow:0 4px 0 #B32F60}
.go:active{transform:translateY(3px);box-shadow:0 1px 0 #B32F60}
.foot{margin-top:28px;font-size:13px;color:var(--soft);text-align:center}`;
const HEAD = (title, desc, url) => `<!doctype html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<!-- Made by scripts/make-fact-pages.mjs from the site's own member list. -->
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="48thDb">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${ORIGIN}/og-image2.jpg">
<meta property="og:locale" content="th_TH">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>`;
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const FOOT = '<p class="foot">48thDb · เว็บฐานข้อมูล BNK48 และ CGM48 ที่จัดทำโดยแฟนคลับ ไม่ใช่เว็บทางการ · ข้อมูลเมมเบอร์จาก bnk48.com</p>';
const PAGES = [['birthdays', 'วันเกิด'], ['age', 'อายุ'], ['height', 'ส่วนสูง'], ['hometown', 'จังหวัด'], ['gen', 'รุ่น'], ['blood', 'กรุ๊ปเลือด'], ['graduated', 'จบการศึกษา']];
const nav = on => `<div class="chips">${PAGES.map(([k, th]) => `<a class="chip${k === on ? ' on' : ''}" href="/f/${k}">${th}</a>`).join('')}</div>`;
const list = (name, url, ps) => ld({ '@context':'https://schema.org', '@type':'ItemList', name, url,
  itemListElement:ps.map((p, i) => ({ '@type':'ListItem', position:i + 1, item:{ '@type':'Person', name:p.nick, url:`${ORIGIN}/m/${p.id}`, memberOf:{ '@type':'MusicGroup', name:p.group } } })) });
const page = (rel, title, h1, sub, desc, on, body, schema = '') => put(`f/${rel}.html`, `${HEAD(title, desc, `${ORIGIN}/f/${rel === 'index' ? '' : rel}`)}
${schema}
</head><body><div class="wrap">
<div class="top"><a href="/">48thDb</a><a href="/f/">ข้อมูลเมมเบอร์</a></div>
<main class="card">
  <h1>${esc(h1)}</h1>
  <p class="sub">${esc(sub)}</p>
  ${nav(on)}
  ${body}
  <a class="go" href="/members">ดูโปรไฟล์เมมเบอร์ทุกคนบน 48thDb →</a>
</main>
${FOOT}
</div></body></html>
`);
const asOf = `ข้อมูล ณ วันที่ ${day(TODAY)}`;
const byGroup = (ps, row) => GROUPS.map(g => { const l = ps.filter(p => p.group === g); return l.length ? `<h2>${g} · ${l.length} คน</h2><ul class="list">${l.map(row).join('')}</ul>` : ''; }).join('');
const avg = l => l.length ? (l.reduce((a, b) => a + b, 0) / l.length) : 0;

// ---- birthdays: every month, and a page a month
const born = now.filter(p => p.birthday).sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)) || a.nick.localeCompare(b.nick));
const yr = +TODAY.slice(0, 4);
const turns = p => ({ y:yr, n:yr - +p.birthday.slice(0, 4) });   // the age she turns this calendar year, as a birthday list reads
const bdRow = p => { const [, m, d] = ymd(p.birthday), t = turns(p);
  return `<li><span class="k">${d} ${M_TH[m - 1]}</span>${who(p)}${tag(p)}<span class="v">${p.birthday.slice(5) === TODAY.slice(5) ? 'วันนี้! ' : ''}ปี ${t.y} ครบ ${t.n} ปี</span></li>`; };
const next = born.slice().sort((a, b) => ((a.birthday.slice(5) < TODAY.slice(5)) - (b.birthday.slice(5) < TODAY.slice(5))) || a.birthday.slice(5).localeCompare(b.birthday.slice(5)))[0];
for(let m = 1; m <= 12; m++){
  const mm = String(m).padStart(2, '0'), l = born.filter(p => p.birthday.slice(5, 7) === mm);
  const prev = String((m + 10) % 12 + 1).padStart(2, '0'), nx = String(m % 12 + 1).padStart(2, '0');
  page(`birthdays-${mm}`, `วันเกิดเมมเบอร์ BNK48 และ CGM48 เดือน${M_FULL[m - 1]} | 48thDb`, `วันเกิดเมมเบอร์ BNK48 และ CGM48 เดือน${M_FULL[m - 1]}`,
    `${l.length} คน · ${asOf}`,
    `เมมเบอร์ BNK48 และ CGM48 ที่เกิดเดือน${M_FULL[m - 1]} ${l.length} คน: ${l.map(p => `${p.nick} (${+p.birthday.slice(8)} ${M_TH[m - 1]})`).join(', ')}`.slice(0, 300), 'birthdays',
    `${l.length ? `<ul class="list" style="margin-top:14px">${l.map(bdRow).join('')}</ul>` : '<p>เดือนนี้ไม่มีเมมเบอร์ปัจจุบันเกิด</p>'}
  <div class="chips" style="margin-top:16px"><a class="chip" href="/f/birthdays-${prev}">← ${M_FULL[+prev - 1]}</a><a class="chip" href="/f/birthdays">ทุกเดือน</a><a class="chip" href="/f/birthdays-${nx}">${M_FULL[+nx - 1]} →</a></div>`,
    list(`วันเกิดเมมเบอร์ BNK48 และ CGM48 เดือน${M_FULL[m - 1]}`, `${ORIGIN}/f/birthdays-${mm}`, l));
}
page('birthdays', 'วันเกิดเมมเบอร์ BNK48 และ CGM48 ทุกคน เรียงตามเดือน | 48thDb', 'วันเกิดเมมเบอร์ BNK48 และ CGM48',
  `${born.length} คน · ${asOf}`,
  `วันเกิดเมมเบอร์ BNK48 และ CGM48 ทุกคน เรียงตามเดือน${next ? ` · คนถัดไป: ${next.nick} ${+next.birthday.slice(8)} ${M_TH[+next.birthday.slice(5, 7) - 1]}` : ''}`, 'birthdays',
  `${next ? `<p>วันเกิดคนถัดไป: <b>${who(next)}</b> · ${+next.birthday.slice(8)} ${M_TH[+next.birthday.slice(5, 7) - 1]} (ครบ ${next.birthday.slice(5) < TODAY.slice(5) ? turns(next).n + 1 : turns(next).n} ปี)</p>` : ''}
  ${M_FULL.map((mn, i) => { const mm = String(i + 1).padStart(2, '0'), l = born.filter(p => p.birthday.slice(5, 7) === mm);
    return l.length ? `<h2><a href="/f/birthdays-${mm}">${mn}</a> · ${l.length} คน</h2><ul class="list">${l.map(bdRow).join('')}</ul>` : ''; }).join('')}`,
  list('วันเกิดเมมเบอร์ BNK48 และ CGM48', `${ORIGIN}/f/birthdays`, born));

// ---- age, youngest first
const aged = born.slice().sort((a, b) => b.birthday.localeCompare(a.birthday));
const ageRow = p => `<li><span class="k">${age(p.birthday)} ปี</span>${who(p)}${tag(p)}<span class="v">เกิด ${day(p.birthday)}</span></li>`;
const ageStats = GROUPS.map(g => { const l = aged.filter(p => p.group === g).map(p => age(p.birthday)); return `<div class="stat"><b>${avg(l).toFixed(1)} ปี</b><span>อายุเฉลี่ย ${g}</span></div>`; }).join('');
page('age', 'อายุเมมเบอร์ BNK48 และ CGM48 ทุกคน ใครเด็กสุด ใครโตสุด | 48thDb', 'อายุเมมเบอร์ BNK48 และ CGM48',
  `${aged.length} คน · เรียงจากอายุน้อยสุด · ${asOf}`,
  `อายุเมมเบอร์ BNK48 และ CGM48 ทุกคน (${asOf}) · อายุน้อยสุด ${aged[0].nick} ${age(aged[0].birthday)} ปี · อายุมากสุด ${aged.at(-1).nick} ${age(aged.at(-1).birthday)} ปี`, 'age',
  `<div class="stats"><div class="stat"><b>${esc(aged[0].nick)}</b><span>อายุน้อยสุด · ${age(aged[0].birthday)} ปี</span></div><div class="stat"><b>${esc(aged.at(-1).nick)}</b><span>อายุมากสุด · ${age(aged.at(-1).birthday)} ปี</span></div>${ageStats}</div>
  ${byGroup(aged, ageRow)}`, list('อายุเมมเบอร์ BNK48 และ CGM48', `${ORIGIN}/f/age`, aged));

// ---- height, tallest first
const tall = now.filter(p => p.height).sort((a, b) => b.height - a.height || a.nick.localeCompare(b.nick));
const hRow = p => `<li><span class="k">${p.height} ซม.</span>${who(p)}${tag(p)}</li>`;
const hStats = GROUPS.map(g => { const l = tall.filter(p => p.group === g).map(p => p.height); return `<div class="stat"><b>${avg(l).toFixed(1)} ซม.</b><span>ส่วนสูงเฉลี่ย ${g}</span></div>`; }).join('');
page('height', 'ส่วนสูงเมมเบอร์ BNK48 และ CGM48 ทุกคน เรียงจากสูงสุด | 48thDb', 'ส่วนสูงเมมเบอร์ BNK48 และ CGM48',
  `${tall.length} คน · เรียงจากสูงสุด`,
  `ส่วนสูงเมมเบอร์ BNK48 และ CGM48 ทุกคน · สูงสุด ${tall[0].nick} ${tall[0].height} ซม. · เตี้ยสุด ${tall.at(-1).nick} ${tall.at(-1).height} ซม.`, 'height',
  `<div class="stats"><div class="stat"><b>${esc(tall[0].nick)}</b><span>สูงสุด · ${tall[0].height} ซม.</span></div><div class="stat"><b>${esc(tall.at(-1).nick)}</b><span>ตัวเล็กสุด · ${tall.at(-1).height} ซม.</span></div>${hStats}</div>
  ${byGroup(tall, hRow)}`, list('ส่วนสูงเมมเบอร์ BNK48 และ CGM48', `${ORIGIN}/f/height`, tall));

// ---- hometown, by province
const prov = {}; for(const p of now.filter(p => p.hometown)) (prov[p.hometown] = prov[p.hometown] || []).push(p);
const provs = Object.entries(prov).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'th'));
const pRow = p => `<li>${who(p)}${tag(p)}</li>`;
page('hometown', 'เมมเบอร์ BNK48 และ CGM48 มาจากจังหวัดไหน บ้านเกิดทุกคน | 48thDb', 'เมมเบอร์ BNK48 และ CGM48 มาจากจังหวัดไหน',
  `${provs.length} จังหวัด · ${provs.reduce((a, b) => a + b[1].length, 0)} คน`,
  `บ้านเกิดเมมเบอร์ BNK48 และ CGM48 แยกตามจังหวัด: ${provs.map(([k, l]) => `${k} ${l.length} คน`).join(', ')}`.slice(0, 300), 'hometown',
  provs.map(([k, l]) => `<h2>${esc(k)} · ${l.length} คน</h2><ul class="list">${l.map(pRow).join('')}</ul>`).join(''),
  list('บ้านเกิดเมมเบอร์ BNK48 และ CGM48', `${ORIGIN}/f/hometown`, provs.flatMap(x => x[1])));

// ---- generations: who is in each, and how many of that generation have graduated
const gens = GROUPS.flatMap(g => [...new Set(people.filter(p => p.group === g && p.gen).map(p => p.gen))].sort((a, b) => a - b).map(n => ({ g, n,
  now:now.filter(p => p.group === g && p.gen === n).sort((a, b) => a.nick.localeCompare(b.nick)), gone:people.filter(p => p.group === g && p.gen === n && p.graduated).length })));
page('gen', 'เมมเบอร์ BNK48 และ CGM48 แต่ละรุ่น รุ่น 1 ถึงรุ่นล่าสุด มีใครบ้าง | 48thDb', 'เมมเบอร์ BNK48 และ CGM48 แต่ละรุ่น',
  'เมมเบอร์ปัจจุบันของแต่ละรุ่น และจำนวนที่จบการศึกษาแล้ว',
  `เมมเบอร์ BNK48 และ CGM48 แต่ละรุ่น: ${gens.map(x => `${x.g} รุ่น ${x.n} ${x.now.length} คน`).join(', ')}`.slice(0, 300), 'gen',
  gens.map(x => `<h2>${x.g} รุ่น ${x.n} · ${x.now.length} คน${x.gone ? ` <span class="th">(จบการศึกษาแล้ว ${x.gone} คน)</span>` : ''}</h2>${x.now.length ? `<ul class="list">${x.now.map(p => `<li>${who(p)}</li>`).join('')}</ul>` : '<p>จบการศึกษาครบทุกคนแล้ว</p>'}`).join(''),
  list('เมมเบอร์ BNK48 และ CGM48 แต่ละรุ่น', `${ORIGIN}/f/gen`, gens.flatMap(x => x.now)));

// ---- blood type
const BT = ['A', 'B', 'O', 'AB'], typed = now.filter(p => BT.includes(p.blood));
page('blood', 'กรุ๊ปเลือดเมมเบอร์ BNK48 และ CGM48 ทุกคน | 48thDb', 'กรุ๊ปเลือดเมมเบอร์ BNK48 และ CGM48', `${typed.length} คน`,
  `กรุ๊ปเลือดเมมเบอร์ BNK48 และ CGM48: ${BT.map(b => `กรุ๊ป ${b} ${typed.filter(p => p.blood === b).length} คน`).join(', ')}`, 'blood',
  `<div class="stats">${BT.map(b => `<div class="stat"><b>${typed.filter(p => p.blood === b).length} คน</b><span>กรุ๊ป ${b}</span></div>`).join('')}</div>
  ${BT.map(b => { const l = typed.filter(p => p.blood === b).sort((x, y) => x.nick.localeCompare(y.nick)); return l.length ? `<h2>กรุ๊ป ${b} · ${l.length} คน</h2><ul class="list">${l.map(pRow).join('')}</ul>` : ''; }).join('')}`,
  list('กรุ๊ปเลือดเมมเบอร์ BNK48 และ CGM48', `${ORIGIN}/f/blood`, typed));

// ---- graduated, latest first, by year (dated by her last day with the group)
const grads = people.filter(p => p.graduated && p.group).sort((a, b) => b.graduated.localeCompare(a.graduated));
const years = [...new Set(grads.map(p => p.graduated.slice(0, 4)))];
page('graduated', 'เมมเบอร์ BNK48 และ CGM48 ที่จบการศึกษาแล้ว ทุกคน เรียงตามวัน | 48thDb', 'เมมเบอร์ BNK48 และ CGM48 ที่จบการศึกษาแล้ว',
  `${grads.length} คน · ล่าสุดก่อน · นับวันสุดท้ายที่อยู่กับวง`,
  `เมมเบอร์ BNK48 และ CGM48 ที่จบการศึกษาแล้ว ${grads.length} คน · ล่าสุด: ${grads.slice(0, 5).map(p => `${p.nick} (${day(p.graduated)})`).join(', ')}`.slice(0, 300), 'graduated',
  years.map(y => { const l = grads.filter(p => p.graduated.startsWith(y));
    return `<h2>${y} · ${l.length} คน</h2><ul class="list">${l.map(p => `<li><span class="k">${+p.graduated.slice(8)} ${M_TH[+p.graduated.slice(5, 7) - 1]}</span>${who(p)}${tag(p)}</li>`).join('')}</ul>`; }).join(''),
  list('เมมเบอร์ BNK48 และ CGM48 ที่จบการศึกษาแล้ว', `${ORIGIN}/f/graduated`, grads));

// ---- the hub
page('index', 'ข้อมูลเมมเบอร์ BNK48 และ CGM48: วันเกิด อายุ ส่วนสูง จังหวัด รุ่น | 48thDb', 'ข้อมูลเมมเบอร์ BNK48 และ CGM48',
  `เมมเบอร์ปัจจุบัน ${now.length} คน · ${asOf}`,
  'รวมข้อมูลเมมเบอร์ BNK48 และ CGM48 ทุกคน: วันเกิดแต่ละเดือน อายุ ส่วนสูง บ้านเกิด รุ่น กรุ๊ปเลือด และเมมเบอร์ที่จบการศึกษาแล้ว', '',
  `<ul class="list" style="margin-top:14px">${[['birthdays', 'วันเกิดเมมเบอร์ทุกคน เรียงตามเดือน'], ['age', 'อายุเมมเบอร์ ใครเด็กสุด ใครโตสุด'], ['height', 'ส่วนสูงเมมเบอร์ เรียงจากสูงสุด'],
    ['hometown', 'เมมเบอร์มาจากจังหวัดไหน'], ['gen', 'เมมเบอร์แต่ละรุ่น'], ['blood', 'กรุ๊ปเลือดเมมเบอร์'], ['graduated', 'เมมเบอร์ที่จบการศึกษาแล้ว']]
    .map(([k, t]) => `<li><a href="/f/${k}">${t}</a></li>`).join('')}</ul>
  <h2>วันเกิดแต่ละเดือน</h2><div class="chips">${M_FULL.map((mn, i) => `<a class="chip" href="/f/birthdays-${String(i + 1).padStart(2, '0')}">${mn}</a>`).join('')}</div>`);

put('sitemap-facts.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${ORIGIN}/f/</loc></url>
${PAGES.map(([k]) => `<url><loc>${ORIGIN}/f/${k}</loc></url>`).join('\n')}
${M_FULL.map((_, i) => `<url><loc>${ORIGIN}/f/birthdays-${String(i + 1).padStart(2, '0')}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${now.length} current members · ${grads.length} graduated · ${provs.length} provinces · ${wrote} files written`);
