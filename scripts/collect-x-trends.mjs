#!/usr/bin/env node
/* X (Twitter) trends in Thailand for กำลังมาแรง — a trial from 7 Dec 2026, only kept, not yet scored on the site.
 * Runs on the owner's Mac (launchd com.48thdb.xtrends, 07:00 and 19:00, ~/Library/Application Support/48thdb-xtrends):
 * trends24.in refuses GitHub's servers (403), so a workflow cannot read it.
 *
 * X's own API is paid, so this reads trends24.in's public page for Thailand (its robots.txt allows it; use=reference,
 * no AI training), which shows the trending list hour by hour for about the last day. Each run keeps every trend that
 * names BNK48 or CGM48 or a current member: a member counts when her English nickname (as a whole word or inside a
 * hashtag) or her Thai nickname appears together with her group's name, or in a hashtag that is plainly hers
 * ("#HBDPraeCGM48", "#ปราดเปรียวBNK48"). Group-only trends (an event, a single) are kept under `group`.
 *
 * Writes scripts/x-trends/<Thai date>.json (scripts/ is not deployed), merged with what the day's earlier run found:
 *   { at, hours:[iso…], trends:{ "<trend>": { first, last, hours, peak, count } }, m:{ id:[trend…] }, group:[trend…] }
 * `hours` = how many hourly lists it was in, `peak` = its best position (1 = top), `count` = the most posts shown.
 *   node scripts/collect-x-trends.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const a = html.indexOf('const SEED_MEMBERS'), b = html.indexOf('const SEED_GRADUATED');
const MEMBERS = new Function(html.slice(a, b) + ';return SEED_MEMBERS')().filter((m) => !m.graduated);
const GROUP = { bnk48: 'BNK48', cgm48: 'CGM48' };
const thDay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

const r = await fetch('https://trends24.in/thailand/', { headers: { 'user-agent': 'Mozilla/5.0 (48thdb trend trial)' } });
if (!r.ok) throw new Error(`trends24 HTTP ${r.status}`);
const page = await r.text();

// one card an hour: <h3 … data-timestamp=…>…</h3><ol class=trend-card__list> <li>…<a …>name</a><span class=tweet-count data-count=N>…
const cards = [];
for (const m of page.matchAll(/data-timestamp="?([\d.]+)"?[^>]*>[^<]*<\/h3>\s*<ol class="?trend-card__list"?>([\s\S]*?)<\/ol>/g)) {
  const at = new Date(Number(m[1]) * 1000).toISOString();
  const items = [...m[2].matchAll(/class="?trend-link"?>([^<]+)<\/a>(?:<span class="?tweet-count"?(?: data-count="?(\d+)"?)?)?/g)]
    .map((x, i) => ({ name: x[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim(), pos: i + 1, count: x[2] ? Number(x[2]) : null }));
  if (items.length) cards.push({ at, items });
}
if (!cards.length) throw new Error('no hourly lists found: the page has changed');

const GROUP_RX = { bnk48: /bnk\s*48|บีเอ็นเค/i, cgm48: /cgm\s*48|ซีจีเอ็ม/i };
const hasGroup = (t, g) => GROUP_RX[g].test(t);
function whoIn(t) {
  const out = [];
  for (const m of MEMBERS) {
    const g = m.groupId;
    const en = m.name.replace(/[^A-Za-z]/g, '');
    // a whole word anywhere (two letters or more), or glued to the group's name ("#PraeCGM48", "#L_BNK48", "L BNK48")
    const enHit = (en.length >= 2 && new RegExp(`(^|[^A-Za-z])${en}([^a-z]|$)`, 'i').test(t))
      || new RegExp(`(^|[^A-Za-z]|HBD)${en}${GROUP[g]}`, 'i').test(t.replace(/[\s_]/g, ''));
    const thHit = m.nameTh && m.nameTh.length >= 2 && t.includes(m.nameTh);
    if ((enHit || thHit) && hasGroup(t, g)) out.push(m.id);
  }
  return out;
}

const day = thDay(Date.now());
const dir = path.join(ROOT, 'scripts', 'x-trends');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${day}.json`);
const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { at: null, hours: [], trends: {}, m: {}, group: [] };
const seenHours = new Set(out.hours);
for (const c of cards) {
  if (seenHours.has(c.at)) continue;
  seenHours.add(c.at);
  for (const it of c.items) {
    const ids = whoIn(it.name);
    const grp = !ids.length && (hasGroup(it.name, 'bnk48') || hasGroup(it.name, 'cgm48'));
    if (!ids.length && !grp) continue;
    const t = (out.trends[it.name] ??= { first: c.at, last: c.at, hours: 0, peak: it.pos, count: null });
    if (c.at < t.first) t.first = c.at;
    if (c.at > t.last) t.last = c.at;
    t.hours++;
    t.peak = Math.min(t.peak, it.pos);
    if (it.count != null) t.count = Math.max(t.count ?? 0, it.count);
    for (const id of ids) { (out.m[id] ??= []); if (!out.m[id].includes(it.name)) out.m[id].push(it.name); }
    if (grp && !out.group.includes(it.name)) out.group.push(it.name);
  }
}
out.at = new Date().toISOString();
out.hours = [...seenHours].sort();
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(`${cards.length} hourly lists; kept ${Object.keys(out.trends).length} trends; members: ${Object.entries(out.m).map(([k, v]) => `${k} ${v.length}`).join(', ') || 'none'}`);
