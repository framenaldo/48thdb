#!/usr/bin/env node
/* A plain page for every set of member cards, for search engines and Google Images (the owner, 27 Dec 2026):
 *   card/<set>.html   "การ์ดเมมเบอร์ Kimi to Doko ka e Ikitai": one card of the set, the others closed, each member's name in both languages, a way to her page.
 *                     Only one is shown: all of them would spoil the pack (the owner, 27 Dec 2026)
 *   card/index.html   every set, the newest first
 *   card/sets.json    the sets on show, read by the cards page for a reader who is not signed in (cardpack.js)
 *   sitemap-cards.xml with the set's one picture (robots.txt names it)
 * Only sets the owner has released: the bank says which (GET /cards/sets); when it does not answer, card/sets.json stays as it was.
 * A set whose card is not drawn yet waits too (scripts/cards/make-shots.mjs). Never how many of a card were made, how many are
 * left, or who has one. Needs neither the site served nor Chrome.   node scripts/make-card-pages.mjs
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { faces } from './cards/faces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), ORIGIN = 'https://48thdb.com', API = 'https://api.48thdb.com', DIR = 'photos/cards-2';
const D = JSON.parse(readFileSync(join(ROOT, 'data/cards.json'), 'utf8'));
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let wrote = 0;
function put(rel, data){
  const f = join(ROOT, rel);
  if(existsSync(f) && Buffer.compare(readFileSync(f), Buffer.from(data)) === 0) return;
  mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); wrote++;
}
// the release a set is named after, for its other title and a way to its songs; a set of a song with no page of its own has none
const SONG = { sayonara:'bnk-s11', believers:'bnk-s12', s2565:'cgm-s5', iiwake:'bnk-s13', sansei:'cgm-s6', promise:'bnk-s14', gingham:'bnk-a4', lipgloss:'cgm-a2', kibou:'bnk-s15', kissme:'bnk-s16',
  lovetrip:'cgm-s7', borderless:'bnk-s17', sakura:'cgm-s8', suki:'bnk-a5', rumor:'bnk-sp-rumor', gflash:'bnk-s18', totsuzen:'cgm-s9', wink:'bnk-s19', hokori:'cgm-a3', lantern:'bnk-sp-skylantern', masaka:'bnk-s20',
  dai:'cgm-s10', celeb:'bnk-sp-celebration', kimiga:'bnk-sp-kimigairu', pony:'bnk-a6', yumedekissme:'bnk-sp-yumedekissme', kangaroo:'bnk-sp-kangaroo', shot:'bnk-sp-shot', cry:'bnk-sp-cry', sawmhuay:'bnk-sp-sawmhuay', koi:'cgm-s11', kimi:'bnk-sp-kimitodoko', cnx:'cgm-sp-chiangmaistation' };
const songOf = id => { const s = SONG[id], f = s && join(ROOT, 's', s + '.html'); if(!f || !existsSync(f)) return null;
  const t = /<title>([^<]*?) — /.exec(readFileSync(f, 'utf8')); return { url:`/s/${s}`, title:t ? t[1] : '' }; };   // already escaped in its own page

const kept = existsSync(join(ROOT, 'card/sets.json')) ? JSON.parse(readFileSync(join(ROOT, 'card/sets.json'), 'utf8')) : [], face = faces(D, kept);
const told = await fetch(`${API}/cards/sets`, { signal:AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
const open = told && Array.isArray(told.sets) ? told.sets : kept.map(x => x.id);
if(!told) console.warn('the bank did not say which sets are out: the ones shown before stay');
const pic = (s, id) => `${DIR}/${s.id}/${id}.webp`;
const has = s => { const ok = existsSync(join(ROOT, pic(s, face.get(s.id)))); if(!ok) console.warn(`${s.id} waits: its card is not drawn yet (scripts/cards/make-shots.mjs)`); return ok; };
const sets = D.series.filter(s => open.includes(s.id) && has(s)).reverse();   // the newest first
if(!sets.length){ console.error('no set to show'); process.exit(1); }

put('card/sets.json', JSON.stringify(sets.map(s => ({ id:s.id, pic:face.get(s.id) }))) + '\n');

const GRP = { bnk:'BNK48', cgm:'CGM48' }, both = s => ['bnk', 'cgm'].map(g => [GRP[g], s.members.filter(id => D.members[id].g === g).length]).filter(x => x[1]);
const groups = s => both(s).map(x => x[0]).join(' และ ');
const CSS = `@font-face{font-family:Anuphan;font-weight:100 700;font-display:swap;src:url(/fonts/anuphan-thai-1.woff2) format('woff2');unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC}
@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin-1.woff2) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
:root{color-scheme:light dark;--pink:#E4457E;--ink:#1d1d1f;--soft:#6e6e73;--line:rgba(0,0,0,.1);--card:#fff;--bg:#FBF0F5}
@media (prefers-color-scheme:dark){:root{--ink:#f5f5f7;--soft:#a1a1a6;--line:rgba(255,255,255,.14);--card:#1c1c1e;--bg:#0d0a0c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 Inter,Anuphan,system-ui,sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-decoration:none}.wrap{max-width:1120px;margin:0 auto;padding:16px 20px 56px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0 26px;font-weight:600;font-size:15px}.top a:last-child{color:var(--soft)}
h1{margin:0;font-size:clamp(32px,6vw,52px);line-height:1.15;letter-spacing:-.02em;font-weight:600;text-wrap:balance}h1 small{display:block;font-size:.5em;line-height:1.4;letter-spacing:0;color:var(--pink)}
.sub{margin:10px 0 0;color:var(--soft);font-size:18px;max-width:42em}.sub a{color:var(--pink)}.sub{text-wrap:pretty}.sub.is-song{margin-top:4px}
.go{display:inline-block;margin:22px 0 0;padding:14px 28px;border-radius:99px;background:var(--pink);color:#fff;font-weight:600;transition:scale .12s}.go:active{scale:.96}
h2{margin:52px 0 16px;font-size:26px;line-height:1.25;letter-spacing:-.01em;font-weight:600}h2 span{color:var(--soft)}
.cards,.sets{display:grid;gap:22px 14px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin:0;padding:0;list-style:none}
.cards img,.sets img{display:block;width:100%;height:auto;border-radius:7%/5%;box-shadow:0 12px 26px -14px rgba(0,0,0,.55)}
.cards a,.sets a{display:block;transition:scale .12s}.cards a:active,.sets a:active{scale:.97}
.cards b,.sets b{display:block;margin-top:10px;font-weight:600;font-size:16px;line-height:1.35}.cards span,.sets span{display:block;color:var(--soft);font-size:14px}
.sub.is-hint{margin:-8px 0 18px;font-size:16px}
.shut{position:relative;display:flex;align-items:flex-end;aspect-ratio:480/682;border-radius:7%/5%;overflow:hidden;color:#fff;font-style:normal;container-type:inline-size;box-shadow:0 12px 26px -14px rgba(0,0,0,.55);background:url(/logos/48thdb-white.svg) 50% 40%/44% auto no-repeat,repeating-linear-gradient(125deg,rgba(255,255,255,.05) 0 .6%,transparent .6% 3.2%),radial-gradient(75% 48% at 50% 40%,var(--c1),transparent 72%),var(--c2)}
.shut.is-bnk{--c1:#8a2c58;--c2:#1d0814}.shut.is-cgm{--c1:#1d6f64;--c2:#04201c}
.shut::after{content:'';position:absolute;inset:3.2cqw;border-radius:5cqw;border:1.15cqw solid rgba(255,255,255,.34)}
.shut em{position:relative;padding:0 9cqw 11cqw;font-size:11.5cqw;line-height:1;font-weight:800;font-style:italic;text-transform:uppercase}.shut em.is-long{font-size:9cqw}
.lv{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin:0;padding:0;list-style:none}.lv li{padding:18px 20px;border-radius:18px;background:var(--card);border:1px solid var(--line)}
.lv b{display:block;font-weight:600}.lv span{color:var(--soft);font-size:15px}
.foot{margin-top:56px;padding-top:18px;border-top:1px solid var(--line);font-size:13px;color:var(--soft)}
@media (hover:hover) and (pointer:fine){.cards a,.sets a{transition:scale .12s,translate .2s}.cards a:hover,.sets a:hover{translate:0 -3px}}
@media (max-width:420px){.cards,.sets{grid-template-columns:1fr 1fr}}@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const page = ({ rel, title, desc, img, w, h, first, schema, body }) => { const url = `${ORIGIN}/card/${rel === 'index' ? '' : rel}`; put(`card/${rel}.html`, `<!doctype html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<!-- Made by scripts/make-card-pages.mjs from data/cards.json. -->
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="48thDb">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${ORIGIN}/${img}">
<meta property="og:image:width" content="${w}"><meta property="og:image:height" content="${h}">
<meta property="og:locale" content="th_TH">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon-192.png">
<link rel="preload" as="font" type="font/woff2" href="/fonts/anuphan-thai-1.woff2" crossorigin>
<style>${CSS}</style>
${ld(schema(url))}
</head><body><div class="wrap">
<nav class="top"><a href="/">48thDb</a><a href="/card/">การ์ดทุกชุด</a></nav>
<main>${body}</main>
<p class="foot">48thDb · เว็บฐานข้อมูล BNK48 และ CGM48 ที่จัดทำโดยแฟนคลับ ไม่ใช่เว็บทางการ · การ์ดเป็นของสะสมบนเว็บ ฟรีทุกใบ</p>
</div></body></html>
`); };
const LEVELS = `<h2>การ์ดมี 3 ระดับ</h2>
<ul class="lv"><li><b>● Common</b><span>กรอบเงิน พบบ่อยที่สุด</span></li><li><b>◆ Holo</b><span>กรอบสีรุ้ง ลายวิบวับเมื่อเอียงการ์ด</span></li><li><b>★ Gold</b><span>กรอบทอง หายากที่สุด</span></li></ul>`;
const tiles = l => `<ul class="sets">${l.map(s => `<li><a href="/card/${s.id}"><img src="/${pic(s, face.get(s.id))}" width="480" height="682" alt="การ์ด ${esc(D.members[face.get(s.id)].n)} ชุด ${esc(s.name)}" loading="lazy" decoding="async"><b>${esc(s.name)}</b><span>${s.members.length} คน · ${both(s).map(x => x[0]).join(' · ')}</span></a></li>`).join('')}</ul>`;
const shut = m => `<i class="shut is-${m.g}" aria-hidden="true"><em${m.n.length > 9 ? ' class="is-long"' : ''}>${esc(m.n)}</em></i>`;   // a card not seen yet: her name and no more
const alt = (s, id) => { const m = D.members[id]; return `การ์ด ${m.n}${m.th ? ` (${m.th})` : ''} ${GRP[m.g]} ชุด ${s.name}`; };
const ogOf = s => (existsSync(join(ROOT, `og/card-2/${s.id}.jpg`)) ? { img:`og/card-2/${s.id}.jpg`, w:1200, h:630 } : { img:'og-image2.jpg', w:1200, h:630 });

for(const s of sets){
  const song = songOf(s.id), n = s.members.length, name = s.name, names = s.members.map(id => D.members[id].n), other = song && song.title && !song.title.startsWith(esc(name) + ' —') && song.title !== esc(name) ? song.title : '';
  const i = sets.indexOf(s), more = [...sets.slice(i + 1), ...sets.slice(0, i)].slice(0, 6);
  const what = s.id === 'debut' ? 'รูปโปรไฟล์ตอนเปิดตัว' : `รูปโปรไฟล์ชุด ${name}`;
  page({ rel:s.id, title:`การ์ด ${name} — การ์ดเมมเบอร์ ${groups(s)} ${n} คน | 48thDb`,
    desc:`การ์ดเมมเบอร์ ${groups(s)} ชุด ${name} มี ${n} คน: ${names.slice(0, 12).join(', ')}${n > 12 ? ' และอีกหลายคน' : ''} · แกะซองสะสมและแลกกับเพื่อนได้ฟรีบน 48thDb`, ...ogOf(s),
    schema:url => ({ '@context':'https://schema.org', '@type':'CollectionPage', name:`การ์ดเมมเบอร์ ชุด ${name}`, url, inLanguage:'th', isPartOf:{ '@type':'WebSite', name:'48thDb', url:`${ORIGIN}/` },
      primaryImageOfPage:{ '@type':'ImageObject', contentUrl:`${ORIGIN}/${pic(s, face.get(s.id))}`, name:alt(s, face.get(s.id)), width:480, height:682 },
      mainEntity:{ '@type':'ItemList', numberOfItems:n, itemListElement:s.members.map((id, k) => ({ '@type':'ListItem', position:k + 1, item:{ '@type':'Person', name:D.members[id].n, alternateName:D.members[id].th || undefined, url:`${ORIGIN}/m/${id}`, memberOf:{ '@type':'MusicGroup', name:GRP[D.members[id].g] } } })) } }),
    body:`<h1><small>การ์ดเมมเบอร์</small>${esc(name)}</h1>
  <p class="sub">${what.replace(name, esc(name))} ของ ${both(s).map(([g, k]) => `${g} ${k} คน`).join(' และ ')} ทำเป็นการ์ดสะสม</p>${song ? `
  <p class="sub is-song"><a href="${song.url}">ดูเพลง ${other || esc(name)}</a></p>` : ''}
  <a class="go" href="/cards">แกะซองฟรี</a>
  <h2>เมมเบอร์ในชุดนี้ <span>${n} คน</span></h2>
  <p class="sub is-hint">เปิดให้ดูก่อน 1 ใบ ใบอื่นแกะซองเพื่อดูการ์ด</p>
  <ul class="cards">${[face.get(s.id), ...s.members.filter(id => id !== face.get(s.id))].map((id, k) => { const m = D.members[id]; return `<li><a href="/m/${id}">${k ? shut(m) : `<img src="/${pic(s, id)}" width="480" height="682" alt="${esc(alt(s, id))}" decoding="async">`}<b>${esc(m.n)}${m.th ? ` ${esc(m.th)}` : ''}</b><span>${GRP[m.g]}${m.gen ? ` รุ่น ${m.gen}` : ''}</span></a></li>`; }).join('')}</ul>
  ${LEVELS}
  <h2>ชุดอื่น</h2>${tiles(more)}<a class="go" href="/card/">ดูครบ ${sets.length} ชุด</a>` });
}
page({ rel:'index', title:'การ์ดเมมเบอร์ BNK48 และ CGM48 ครบทุกชุด — แกะซอง สะสม แลกฟรี | 48thDb',
  desc:`การ์ดเมมเบอร์ BNK48 และ CGM48 ทั้ง ${sets.length} ชุด ตามซิงเกิล: ${sets.slice(0, 6).map(s => s.name).join(', ')} และชุดอื่น · แกะซองสะสมและแลกกับเพื่อนได้ฟรีบน 48thDb`, ...ogOf(sets[0]),
  schema:url => ({ '@context':'https://schema.org', '@type':'CollectionPage', name:'การ์ดเมมเบอร์ BNK48 และ CGM48', url, inLanguage:'th',
    mainEntity:{ '@type':'ItemList', itemListElement:sets.map((s, i) => ({ '@type':'ListItem', position:i + 1, name:s.name, url:`${ORIGIN}/card/${s.id}` })) } }),
  body:`<h1>การ์ดเมมเบอร์ BNK48 และ CGM48</h1>
  <p class="sub">การ์ดสะสมของเมมเบอร์ทุกคน แยกชุดตามซิงเกิล แกะซองได้ทุกสัปดาห์และแลกกับเพื่อนได้ ฟรีทุกซอง</p>
  <a class="go" href="/cards">แกะซองฟรี</a>
  <h2>ทุกชุด <span>${sets.length} ชุด</span></h2>${tiles(sets)}
  ${LEVELS}` });

put('sitemap-cards.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<url><loc>${ORIGIN}/card/</loc></url>
${sets.map(s => `<url><loc>${ORIGIN}/card/${s.id}</loc><image:image><image:loc>${ORIGIN}/${pic(s, face.get(s.id))}</image:loc></image:image></url>`).join('\n')}
</urlset>
`);
console.log(`${sets.length} sets · ${wrote} files written`);
