#!/usr/bin/env node
/* Google Trends for กำลังมาแรง — a one-week trial (from 29 Nov 2026), only kept, not yet scored on the site.
 *
 * For each current member, how much Thailand searched for her in the last 14 days, by day: her English and Thai
 * nickname each with her group's name ("Monet BNK48 + โมเน่ต์ BNK48"), since a nickname alone is often a common word.
 * Google gives no counts, only 0–100 within one request of at most five terms, so every request carries the same
 * anchor (the group's name alone) and a member's figures are read as a share of that anchor: comparable across batches.
 * Google has no official API for this; the page's own endpoints are used, one request every few seconds, and a
 * refusal (429) is waited out and retried. Anything missing is written as null, never guessed.
 *
 * Writes scripts/trends/<Thai date>.json (scripts/ is not deployed): { at, anchor, days:[…], m:{ id:{ term, now, before, daily } } }
 * now / before = the member's searches in the last 7 days and the 7 before, as a percentage of the anchor's last 7 days.
 *   node scripts/collect-trends.mjs            all current members
 *   node scripts/collect-trends.mjs bnk-monet  one or a few, to try
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const a = html.indexOf('const SEED_MEMBERS'), b = html.indexOf('const SEED_GRADUATED');
const MEMBERS = new Function(html.slice(a, b) + ';return SEED_MEMBERS')();
const only = process.argv.slice(2);
const list = MEMBERS.filter((m) => !m.graduated && (!only.length || only.includes(m.id)));

const GROUP = { bnk48: 'BNK48', cgm48: 'CGM48' };
const thDay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
const end = thDay(Date.now() - 864e5), start = thDay(Date.now() - 14 * 864e5);   // yesterday back 14 days: whole days only
const TIME = `${start} ${end}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let cookie = '';
async function getCookie() {
  const r = await fetch('https://trends.google.com/trends/?geo=TH', { headers: { 'user-agent': UA } });
  cookie = (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']).map((c) => c.split(';')[0]).join('; ');
}
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
async function gt(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { 'user-agent': UA, cookie } });
    if (r.ok) return JSON.parse((await r.text()).replace(/^\)\]\}',?\s*/, ''));
    if (r.status === 429 || r.status >= 500) { await sleep(20000 * (i + 1)); await getCookie(); continue; }
    throw new Error(`HTTP ${r.status}`);
  }
  throw new Error('refused');
}
async function series(terms) {
  const req = { comparisonItem: terms.map((keyword) => ({ keyword, geo: 'TH', time: TIME })), category: 0, property: '' };
  const ex = await gt(`https://trends.google.com/trends/api/explore?hl=th&tz=-420&req=${encodeURIComponent(JSON.stringify(req))}`);
  const w = ex.widgets.find((x) => x.id === 'TIMESERIES');
  const d = await gt(`https://trends.google.com/trends/api/widgetdata/multiline?hl=th&tz=-420&req=${encodeURIComponent(JSON.stringify(w.request))}&token=${w.token}`);
  const rows = d.default.timelineData;
  return { days: rows.map((x) => thDay(Number(x.time) * 1000)), vals: terms.map((_, k) => rows.map((x) => x.value[k])) };
}

await getCookie();
const out = { at: new Date().toISOString(), time: TIME, anchor: {}, days: null, m: {} };
for (const g of Object.keys(GROUP)) {
  const mem = list.filter((m) => m.groupId === g);
  for (let i = 0; i < mem.length; i += 4) {
    const batch = mem.slice(i, i + 4), anchor = GROUP[g];
    const terms = [anchor, ...batch.map((m) => [m.name, m.nameTh].filter(Boolean).map((n) => `${n} ${anchor}`).join(' + '))];
    try {
      const { days, vals } = await series(terms);
      out.days = out.days || days;
      const base = vals[0].slice(-7).reduce((s, v) => s + v, 0) || null;
      out.anchor[anchor] = vals[0];
      batch.forEach((m, k) => {
        const v = vals[k + 1], sum = (xs) => xs.reduce((s, x) => s + x, 0);
        out.m[m.id] = { term: terms[k + 1], daily: v,
          now: base ? +(sum(v.slice(-7)) / base * 100).toFixed(2) : null,
          before: base ? +(sum(v.slice(-14, -7)) / base * 100).toFixed(2) : null };
      });
      console.log(batch.map((m) => `${m.id} ${out.m[m.id].now}/${out.m[m.id].before}`).join('  '));
    } catch (e) {
      batch.forEach((m) => { out.m[m.id] = { term: null, now: null, before: null, error: String(e.message || e) }; });
      console.log('failed', batch.map((m) => m.id).join(','), e.message);
    }
    await sleep(6000 + Math.random() * 4000);
  }
}
const dir = path.join(ROOT, 'scripts', 'trends');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${thDay(Date.now())}.json`);
fs.writeFileSync(file, JSON.stringify(out) + '\n');
const bad = Object.values(out.m).filter((x) => x.now == null).length;
console.log(`wrote ${path.relative(ROOT, file)}: ${Object.keys(out.m).length} members, ${bad} without figures`);
if (bad === Object.keys(out.m).length) process.exit(1);
