#!/usr/bin/env node
/* data/cards.json: what the card bank (worker/cards.js) needs to draw packs and set the daily challenge, read from the
 * page itself: CARD_SERIES, and for each member in a set her names, group, generation, birthday, height, hometown and
 * photo, plus the songs she was centre of (current members only). Run after CARD_SERIES or a member's record changes;
 * the "Event and song pages" workflow runs it too.
 * Needs the site served locally (.claude/launch.json, port 8823) and Chrome.   node scripts/make-cards-data.mjs
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SITE || 'http://localhost:8823/';
const PORT = 9561, sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', ...(process.env.CI || process.env.NO_SANDBOX ? ['--no-sandbox'] : []),
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
let tab; for(let i = 0; i < 80 && !tab; i++){ try{ tab = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(x => x.type === 'page'); }catch{} if(!tab) await sleep(200); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let seq = 0; const waiting = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if(m.id && waiting.has(m.id)){ waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(res => { const id = ++seq; waiting.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const run = async expr => { const r = (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result;
  if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600)); return r.result.value; };
await send('Page.navigate', { url: SITE + '?sw=off' }); await sleep(3000);
await send('Page.navigate', { url: SITE }); await sleep(4000);
await run(`new Promise(r => { const w = () => (typeof CARD_SERIES !== 'undefined' && state.members && state.members.length && document.readyState === 'complete') ? r() : setTimeout(w, 200); w(); })`);

const data = JSON.parse(await run(`JSON.stringify((() => {
  const ids = new Set(CARD_SERIES.flatMap(s => s.members)), members = {};
  for(const id of ids){ const m = getMember(id); if(!m) continue;
    members[id] = { n:nickName(m), th:m.nameTh || '', g:m.groupId === 'cgm48' ? 'cgm' : 'bnk', gen:m.gen || null, bd:(m.birthday || '').slice(0, 10),
      h:+m.height || null, team:m.teamId || '', ...(m.graduated ? { out:1 } : {}), home:m.hometown || '', ph:typeof m.photo === 'string' && !m.photo.startsWith('data:') ? m.photo : 'photos/' + id + '.jpg' }; }
  const centres = [], seen = new Set();
  for(const t of allTracks(true)){ const c = (t.centers || []).filter(id => members[id]);
    if(!c.length || c.length > 2) continue;
    const song = trackShortName(t.track); if(seen.has(song)) continue; seen.add(song);
    centres.push({ song, ids:c }); }
  return { series:CARD_SERIES.map(s => ({ id:s.id, name:s.name, en:s.en, cut:'photos/cardcut/' + (s.cut || s.id) + '/', members:s.members.filter(id => members[id]), ...(s.deep ? { deep:1 } : {}), ...(s.x ? { x:s.x } : {}), ...(s.page ? { page:1 } : {}) })), members, centres,
    ny:(k => CARD_NY.map(s => ({ id:s.id, name:s.name, en:s.en, look:s.look, from:s.from, to:s.to, cut:'photos/cardcut/' + (k.cut || k.id) + '/', members:k.members.filter(id => members[id]) })))(CARD_SERIES.find(s => s.id === 'kimi')) };
})())`));
ws.close(); chrome.kill();

/* a hometown as its province, so the quiz never offers ชลบุรี beside พัทยา จ.ชลบุรี; one that names none is left out */
const PROVINCES = ['กรุงเทพฯ','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่',
  'ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี',
  'ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','อยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร',
  'แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม',
  'สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์',
  'อุทัยธานี','อุบลราชธานี'];
const province = (h) => { if(/กรุงเทพ|Bangkok/i.test(h)) return 'กรุงเทพฯ'; if(/อยุธยา/.test(h)) return 'อยุธยา';
  const hit = PROVINCES.filter((p) => h.includes(p)); return hit.length === 1 ? hit[0] : ''; };
for(const m of Object.values(data.members)) m.home = province(m.home || '');
/* the card face is her cut-out from that single (scripts/cards/make-cuts.mjs): a set with a picture missing must not go out */
for(const s of data.series) for(const id of s.members) for(const end of ['', '-s', ...(s.deep ? ['-f', '-b'] : [])]) if(!existsSync(join(ROOT, s.cut, id + end + '.webp'))){ console.error('no picture:', s.cut + id + end + '.webp'); process.exit(1); }

const out = join(ROOT, 'data/cards.json'), body = JSON.stringify(data) + '\n';
if(existsSync(out) && readFileSync(out, 'utf8') === body) console.log('data/cards.json unchanged');
else { writeFileSync(out, body); console.log(`data/cards.json: ${data.series.length} set(s), ${Object.keys(data.members).length} members, ${data.centres.length} centre songs`); }
