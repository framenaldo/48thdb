/* Is a group's YouTube channel on air right now?
 *
 * The page cannot ask youtube.com itself — no CORS header — so this Worker
 * asks and passes the answer on. data/live-now.json, written by a GitHub job,
 * is the fallback for when this is unreachable; that job's cron fires only a
 * few percent of the time it is asked to, which is why the Worker exists.
 *
 * It used to answer for iAM48 lives too. It cannot: app.bnk48.com publishes
 * the Catch-up archive, where an entry appears only once a live has ended,
 * and the `isLive` flag on it is never true. The lives themselves happen in
 * the iAM48 mobile app, over an API that is not public. Checked 21 Sep 2026
 * against a live in progress: the member's own page carried no sign of it.
 *
 * Deploy: see worker/README.md.
 */

/* A channel's /live page says plainly whether it is carrying a stream, which
 * costs no API quota at all — unlike search.list, at 100 of the 10,000 daily
 * units a call. (The GitHub job has to use the API: YouTube turns away plain
 * page requests from GitHub's runners. Cloudflare's are not GitHub's, and if
 * YouTube ever refuses these too the page still has the committed file.) */
const YT_CHANNELS = {
  cgm48: { handle: 'CGM48OFFICIAL', name: 'CGM48 OFFICIAL' },
  bnk48: { handle: 'BNK48OfficialYoutube', name: 'BNK48 Official' },   // @bnk48official is an empty channel: watched until 25 Dec 2026, it never saw a BNK48 live
};
const YT_KEY = 'https://live.state/youtube-v1';
const YT_TTL_MS = 30000;              // one look per channel per half minute, shared by everyone
const KEEP_MS = 5 * 60 * 1000;        // how long a refused check may stand on the last answer

import { pushRoute, pushTick, clipTick } from './push.js';
import { checkinRoute } from './checkin.js';
import { roomRoute } from './room.js';
import { socialRoute } from './social.js';
import { onlineRoute, onlineTick } from './online.js';
import { statsRoute, statsTick, did } from './stats.js';
import { campaignRoute, campaignTick } from './campaign.js';
import { cardsRoute } from './cards.js';
import { backTick, oldTick, BACK_CRON } from './cardback.js';
import { netIs, tooMany, overDay } from './few.js';
export { CatRoom } from './room.js';
export { Online } from './online.js';
export { Campaigns } from './campaign.js';
export { CardBank } from './cards.js';
export { CheckinPhotos } from './photos.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  // browsers may reuse an answer this old; the page asks more often than this
  'cache-control': 'public, max-age=15',
};

/* Cache API entries are not subrequests, so keeping the last answer costs
 * nothing against the budget. They are per-colocation, which is fine: a colo
 * that has not looked yet simply looks on the next request. */
async function readCache(key) {
  const hit = await caches.default.match(new Request(key));
  if (!hit) return null;
  try { return await hit.json(); } catch (e) { return null; }
}
function writeCache(key, value, ttl) {
  return caches.default.put(new Request(key), new Response(JSON.stringify(value), {
    headers: { 'content-type': 'application/json', 'cache-control': `max-age=${ttl}` },
  }));
}

/* A channel's /live page is about the stream it carries, or the next one waiting. Its video is read from what the page says
 * of itself: the first "videoId" in it may be any video beside it (BNK48's page gave another one at every look, 25 Dec 2026).
 * None found: the channel's own /live address is the link. */
const PAGE_VIDEO = [
  /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/,
  /<meta property="og:url" content="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/,
  /"currentVideoEndpoint":\{[\s\S]{0,700}?"watchEndpoint":\{"videoId":"([\w-]{11})"/,
  /"videoDetails":\{"videoId":"([\w-]{11})"/,
];
async function youtubeLive(key, env, saw) {
  const ch = YT_CHANNELS[key];
  const res = await fetch(`https://www.youtube.com/@${ch.handle}/live`, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/126 Safari/537.36',
      'accept-language': 'en',
    },
    redirect: 'follow',
    cf: { cacheTtl: 0 },
  });
  if (!res.ok) throw new Error(`YouTube said ${res.status}`);
  const html = await res.text();
  const on = /"isLiveNow":true/.test(html) || /"isLive":true/.test(html);
  const id = PAGE_VIDEO.reduce((got, re) => got || (html.match(re) || [])[1], null) || null;
  // the page of a stream still waiting for its hour says "isLive" too: YouTube's record of the video settles it, and has its
  // title (no answer, and the page's word stands)
  const rec = id ? (await streamStates([id], env)).streams[id] : null;
  if (saw) saw.push({ group: key, kb: Math.round(html.length / 1024), on, id, rec: rec || null,
    canonical: (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || null });
  if (rec ? !rec.live : !on) return null;
  let title = (rec && rec.title) || (html.match(/<meta name="title" content="([^"]+)"/) || [])[1] || null;
  if (title && !(rec && rec.title)) title = title.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return {
    group: key, channel: ch.name, title: title || ch.name,
    videoId: id,
    url: id ? `https://www.youtube.com/watch?v=${id}` : `https://www.youtube.com/@${ch.handle}/live`,
  };
}

/* Both channels, at most once a bucket between them however many people ask. */
async function check(force, env, saw, open) {   // `open`: asked by a visitor, not by the clock
  const now = Date.now();
  const cached = (await readCache(YT_KEY)) || { at: 0, live: [] };
  if ((!force && now - cached.at < YT_TTL_MS) || (open && cached.at && await tooMany(env.RATE_YT, 'live'))) return { live: cached.live, at: cached.at, fresh: false };

  const found = [];
  let failed = 0;
  for (const key of Object.keys(YT_CHANNELS)) {
    try {
      const l = await youtubeLive(key, env, saw);
      if (l) found.push({ ...l, seen: now });
    } catch (e) {
      // A refusal is not an answer: leave the last one standing for a while — counted from when it was seen,
      // not from the last look, or it stood for as long as YouTube went on refusing.
      failed++;
      const before = cached.live.find((x) => x.group === key);
      if (before && now - (before.seen || cached.at) < KEEP_MS) found.push(before);
    }
  }
  await writeCache(YT_KEY, { at: now, live: found }, 300);
  return { live: found, at: now, fresh: true, failed };
}

/* Videos' own live state, for events whose stream link is one video.
 *
 * videos.list with liveStreamingDetails gives actualStartTime and, once the
 * stream is over, actualEndTime (1 unit of quota for up to 50 videos). The
 * watch page says the same for free, but YouTube answers Cloudflare's
 * requests for it with 429. The page uses this to close the event the moment
 * the stream ends, and to keep it open while a stream runs late. An ended
 * stream never changes again, so that answer is kept a day; a live or
 * upcoming one a minute. */
const STREAM_KEY = 'https://live.state/stream-v2/';
const STREAM_TTL_S = 60;
// how long an answer holds: a day once the stream is over, ten minutes while it is more than an hour off (one has gone on air
// half an hour before its time), else a minute
const streamHolds = ({ end, live, planned }) => (end ? 86400000 : !live && Date.parse(planned) - Date.now() > 3600000 ? 600000 : STREAM_TTL_S * 1000);
const STREAM_MAX = 6;

async function streamStates(ids, env, open) {
  const out = {}, ask = [], old = {};
  for (const id of ids) {
    const hit = await readCache(STREAM_KEY + id);
    if (hit && Date.now() - hit.at < streamHolds(hit.state)) out[id] = hit.state;
    else { ask.push(id); if (hit) old[id] = hit; }
  }
  if (!ask.length) return { streams: out };
  try {
    if (!env.YOUTUBE_API_KEY) throw new Error('no-key');
    if (open && await tooMany(env.RATE_YT, 'stream')) throw new Error('slow');
    const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,snippet&id=${ask.join(',')}&key=${env.YOUTUBE_API_KEY}`,
      { cf: { cacheTtl: 0 } });
    if (!res.ok) throw new Error(`YouTube said ${res.status}`);
    const d = await res.json();
    const got = {};
    for (const it of d.items || []) {
      const l = it.liveStreamingDetails, { title = null, channelTitle: channel = null } = it.snippet || {};
      got[it.id] = !l ? { live: false, vod: true, title, channel }
        : { live: !!l.actualStartTime && !l.actualEndTime, start: l.actualStartTime || null,
            end: l.actualEndTime || null, planned: l.scheduledStartTime || null, title, channel };
    }
    for (const id of ask) {
      if (!got[id]) continue;   // private or removed: no answer
      out[id] = got[id];
      await writeCache(STREAM_KEY + id, { at: Date.now(), state: got[id] }, got[id].end ? 86400 : 660);
    }
    return { streams: out };
  } catch (e) {
    // a refusal is not an answer: the last one stands a while, else none
    for (const id of ask) if (old[id] && Date.now() - old[id].at < KEEP_MS) out[id] = old[id].state;
    return { streams: out, error: String((e && e.message) || e) };
  }
}

/* iAM48 lives that ended since last night.
 *
 * data/lives.json is rebuilt once a night from every member's catch-up list.
 * Between those runs this keeps watching the same lists: a cron comes every
 * five minutes and looks at a third of the members each time, so everyone is
 * looked at every quarter of an hour (a third keeps each run well under the
 * free plan's 50 requests). Whatever each of them published in the last three
 * days is kept in KV, and the page adds the lives newer than its own copy of
 * lives.json. The list of members and their iAM ids comes from lives.json
 * itself, so the two never disagree about who is counted. */
const IAM_SLICES = 1;   // was 3 on the free plan (50 requests a run); on Workers Paid everyone is looked at every run
const IAM_KEEP_MS = 3 * 86400000;
const IAM_KEY = 'https://live.state/iam-v1';
const IDS_FROM = ['https://48thdb.com/data/lives.json',
  'https://raw.githubusercontent.com/framenaldo/48thdb/main/data/lives.json'];

async function iamIds(env) {
  const got = await env.IAM.get('ids', 'json');
  if (got && Date.now() - got.at < 12 * 3600000) return got.ids;
  for (const url of IDS_FROM) {
    try {
      const res = await fetch(url, { cf: { cacheTtl: 0 } });
      if (!res.ok) continue;
      const d = await res.json();
      const ids = {};
      // graduates are in the file for their history; they no longer go live
      for (const [id, v] of Object.entries(d.members || {})) if (v && v.iam && !v.grad) ids[id] = v.iam;
      if (!Object.keys(ids).length) continue;
      await env.IAM.put('ids', JSON.stringify({ at: Date.now(), ids }));
      return ids;
    } catch (e) { /* try the next copy */ }
  }
  if (got) return got.ids;
  throw new Error('no member list');
}

async function iamLook(env, slice) {
  const ids = await iamIds(env);
  const mine = Object.keys(ids).sort().filter((_, i) => i % IAM_SLICES === slice);
  const before = (await env.IAM.get(`slice:${slice}`, 'json')) || { members: {} };
  const since = Date.now() - IAM_KEEP_MS;
  const members = {};
  let failed = 0;
  await Promise.all(mine.map(async (id) => {
    try {
      const res = await fetch(`https://app.bnk48.com/member/${ids[id]}/videocontent?skip=0&take=10`, {
        headers: { 'user-agent': 'Mozilla/5.0 (48thDb live stats; 48thdb.com)', accept: 'application/json' },
        cf: { cacheTtl: 0 },
      });
      if (!res.ok) throw new Error(`iAM48 said ${res.status}`);
      const list = await res.json();
      const recent = [];
      for (const x of list) {
        const v = x && x.videoContent;
        const at = v && new Date(v.publishedAt);
        if (!at || isNaN(at) || at.getTime() < since) continue;
        recent.push({ id: v.id, at: at.toISOString(), text: String(v.content || '').trim().slice(0, 120) });
      }
      if (recent.length) members[id] = recent;
    } catch (e) {
      // one bad answer should not make her lives vanish until the next look
      failed++;
      if (before.members[id]) members[id] = before.members[id];
    }
  }));
  await env.IAM.put(`slice:${slice}`, JSON.stringify({ at: Date.now(), members, failed }));
  return { looked: mine.length, failed };
}

async function iamRecent(env) {
  const hit = await readCache(IAM_KEY);
  if (hit) return hit;
  const slices = await Promise.all([...Array(IAM_SLICES).keys()].map((i) => env.IAM.get(`slice:${i}`, 'json')));
  const members = {};
  let checked = null;
  for (const s of slices) {
    if (!s) { checked = null; break; }
    Object.assign(members, s.members);
    if (!checked || s.at < checked) checked = s.at;      // everyone has been looked at since then
  }
  const body = { checked: checked ? new Date(checked).toISOString() : null, members, source: 'worker' };
  await writeCache(IAM_KEY, body, 60);
  return body;
}

/* iAM48 timeline posts: what members post in the app.
 *
 * Each post has a public page, app.bnk48.com/timeline/content-member-timeline/<n>,
 * but there is no list of them: the numbers run in one sequence with the lives
 * and everything else the app holds (posts are about one number in twenty), and
 * a number that is not a member's post answers 404. So this walks the sequence
 * on a cron of its own, every five minutes: the 16 numbers after the highest one
 * settled, all at once, and three further ahead to learn how far the sequence
 * has got. A 404 under the highest number known to exist was something else and
 * is passed for good; one above it may simply not exist yet, and is asked again
 * next time. Numbers known to exist further on — a post seen ahead, or the
 * newest lives from the catch-up slices — move the walk on 16 at a time, so
 * every number is asked at least once on the way.
 *
 * Kept per post: who, roughly when (the page says "40 mins ago"), the first 200
 * characters of the text, up to three picture links, whether it is a clip, and
 * whether it is locked to the app ("Exclusive on iAM48"), whose content is not
 * asked for. The gift senders' pictures on the page are fans' — never kept. */
const TL_KEY = 'tl-v1', TL_CACHE = 'https://live.state/tl-v1', MAIN_CRON = '*/5 * * * *', PUSH_CRON = '4-59/5 * * * *', CHECK_CRON = '0 2,8,14 * * *';
// Workers Paid (10 Nov 2026): the walk runs every minute instead of every five, so a post shows about a minute after it goes up
const TL_STEP = 16, TL_FAR = [30, 60, 100, 200], TL_KEEP = 120, TL_KEEP_MS = 7 * 86400000;
// far behind (the cron stopped firing for most of a day once, 3–4 Nov 2026): twice the step a run until caught up,
// still well inside the free plan's 50 requests a run
const TL_CATCHUP = 48, TL_BEHIND = 64, TL_STALE_MS = 5 * 60000;
// blind: no number is known to exist past the walk's, and the numbers right after it are empty (a post's number can sit a hundred
// numbers on: 7 Nov 2026 the walk waited at 849322 for twelve hours while posts 849375 and 849460 existed). Then each run asks 12 numbers
// in a row and a sweep every TL_SWEEP numbers out to TL_REACH, its starting point moving a step each run, so every number up to
// TL_REACH is asked within TL_SWEEP runs; the first one that exists tells the walk where the sequence has got to.
const TL_BLIND_NEAR = 12, TL_SWEEP = 6, TL_REACH = 150, TL_BLIND_FAR = [200, 260], TL_SAVE_MS = 30 * 60000;
// quiet for a while (the app's numbers go on counting through the night, but nobody posts): the next post may sit further than
// TL_REACH. 13 Nov 2026 the walk waited at 851310 for eighteen hours while posts 851505, 851506 and 851519 existed, 195 numbers
// on — out of the sweep's reach, and between the far looks at +200 and +260. So the longer nothing has been seen, the further the
// sweep goes (and slower round, a residue every TL_WIDE_SWEEP runs, to spare the app): [minutes idle, reach, sweep period].
const TL_BATCH = 16;
const TL_WIDE = [[30, 400, 12], [180, 900, 20], [720, 1800, 30]];
export function tlReach(idleMs) {
  let r = [TL_REACH, TL_SWEEP];
  for (const [min, reach, sweep] of TL_WIDE) if (idleMs >= min * 60000) r = [reach, sweep];
  return r;
}
const TL_URL = (n) => `https://app.bnk48.com/timeline/content-member-timeline/${n}`;
// Special Thanks: a member's letter to her fans, numbered in the same sequence but on a page of its own (two in the week of 13 Dec 2026);
// asked for every number the walk passes that is not an ordinary post, and kept with `ty`
const TL_TY_URL = (n) => `https://app.bnk48.com/timeline/content-member-batch-thankyou/${n}`;

export function tlText(h) {
  return String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
/* "40 mins ago", "an hour ago", "2 days ago" → about when, to the minute */
export function tlWhen(ago, now) {
  const m = String(ago || '').toLowerCase().match(/(\d+|an?|one)\s*(sec|min|hour|day|week)/);
  if (!m) return new Date(now).toISOString();
  const n = /^\d+$/.test(m[1]) ? +m[1] : 1;
  const unit = { sec: 1e3, min: 6e4, hour: 36e5, day: 864e5, week: 6048e5 }[m[2]];
  return new Date(Math.floor((now - n * unit) / 6e4) * 6e4).toISOString();
}
export function tlParse(n, html, now) {
  const prof = html.match(/img\.bnk48cdn\.net\/member\/(\d+)\/profile/);
  if (!prof) return null;
  const iam = +prof[1];
  if (html.indexOf('class="post-card') < 0) return { n, iam, at: new Date(Math.floor(now / 6e4) * 6e4).toISOString(), locked: true };
  const ago = (html.match(/post-card-duration">\s*([^<]*?)\s*</) || [])[1] || '';
  const text = tlText((html.match(/<p class="post-content-new-line">([\s\S]*?)<\/p>/) || [])[1]);
  const imgs = [...new Set([...html.matchAll(/https:\/\/img\.bnk48cdn\.net\/content\/\d+\/(?:image|thumb)-[\w-]+\.(?:jpe?g|png|webp)/gi)].map((m) => m[0]))].slice(0, 3);
  const post = { n, iam, at: tlWhen(ago, now), text: text.length > 200 ? text.slice(0, 199) + '…' : text, imgs };
  if (/class="video-play"/.test(html)) post.video = true;
  return post;
}
async function tlProbe(n, now, ty) {
  const res = await fetch(ty ? TL_TY_URL(n) : TL_URL(n), { headers: { 'user-agent': 'Mozilla/5.0 (48thDb timeline; 48thdb.com)', accept: 'text/html' }, cf: { cacheTtl: 0 } });
  if (res.status === 404) return { n, gone: true };
  if (!res.ok) return { n, failed: true, status: res.status };
  const post = tlParse(n, await res.text(), now);
  if (post && ty) post.ty = 1;
  return { n, post };
}
/* 09:00, 15:00 and 21:00 in Thailand: start the job that compares the site's posts with the app's (check-timeline.yml). GitHub's own
   clock ran it hours late and skipped a turn most days (27 Dec 2026); the job itself stays there, so a missing post still ends in an
   e-mail from GitHub. GH_DISPATCH is a fine-grained token for this one repo with Actions: read and write, nothing else. */
const CHECK_JOB = 'https://api.github.com/repos/framenaldo/48thdb/actions/workflows/check-timeline.yml/dispatches';
export async function checkClock(env, wait = 20000) {
  if (!env.GH_DISPATCH) return { skipped: 'not-configured' };
  let status = 0;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, wait));
    status = await fetch(CHECK_JOB, { method: 'POST', body: '{"ref":"main"}', headers: { authorization: `Bearer ${env.GH_DISPATCH.trim()}`, accept: 'application/vnd.github+json',
      'content-type': 'application/json', 'user-agent': '48thdb-live', 'x-github-api-version': '2022-11-28' } }).then((r) => r.status, () => 0);
    if (status >= 200 && status < 300) return { ok: true, status };
    if (status >= 400 && status < 500 && status !== 429) break;      // the token is wrong or has run out: asking again changes nothing
  }
  console.error(`check-timeline was not started: ${status}`);
  return { ok: false, status };
}
export async function tlScan(env, nowMs) {
  const st = (await env.IAM.get(TL_KEY, 'json')) || { max: 0, posts: [] };
  // the newest lives are numbers known to exist
  const slices = await Promise.all([...Array(IAM_SLICES).keys()].map((i) => env.IAM.get(`slice:${i}`, 'json')));
  let ahead = 0;
  for (const s of slices) for (const list of Object.values((s && s.members) || {})) for (const v of list) if (v.id > ahead) ahead = v.id;
  // and the highest number the walk itself has met, kept from run to run: a far look that found a post
  // past a long run of empty numbers once left the walk waiting at the near end of the gap (18 Oct 2026)
  const topWas = st.top || 0;
  ahead = Math.max(ahead, topWas, ...st.posts.map((p) => p.n));
  if (!st.max) { if (!ahead) return { skipped: 'no-start' }; st.max = ahead - 60; }
  const from = st.max, now = nowMs || Date.now(), blind = ahead <= from;
  const step = blind ? TL_BLIND_NEAR : ahead - from > TL_BEHIND ? TL_CATCHUP : TL_STEP;
  // when the walk last saw something new: the newest post it holds, until it has a time of its own
  const newest = st.posts.reduce((t, p) => Math.max(t, Date.parse(p.at) || 0), 0);
  const movedAt = st.movedAt || newest || now, [reach, period] = tlReach(now - movedAt);
  const phase = Math.floor(now / 60000) % period;   // a step each run (one a minute)
  const sweep = [];
  if (blind) for (let d = TL_BLIND_NEAR + 1 + phase; d <= reach; d += period) sweep.push(d);
  const asks = [...Array(step).keys()].map((i) => from + 1 + i).concat((blind ? sweep.concat(TL_BLIND_FAR) : TL_FAR).map((d) => from + d));
  // in batches: a sweep out to a thousand numbers is dozens of asks, and the app answered a burst of a hundred with 500s and 502s
  // (14 Nov 2026), which would have read as failures
  const got = [];
  for (let i = 0; i < asks.length; i += TL_BATCH)
    got.push(...await Promise.all(asks.slice(i, i + TL_BATCH).map((n) => tlProbe(n, now).catch((e) => ({ n, failed: true, status: String((e && e.message) || e).slice(0, 60) })))));
  const passed = got.filter((r) => r.gone && r.n <= from + step).map((r) => r.n);
  for (let i = 0; i < passed.length; i += TL_BATCH)
    for (const t of await Promise.all(passed.slice(i, i + TL_BATCH).map((n) => tlProbe(n, now, true).catch((e) => ({ n, failed: true, status: String((e && e.message) || e).slice(0, 60) }))))) {
      if (t.gone) continue;
      const at = got.findIndex((r) => r.n === t.n);
      got[at] = t;
    }
  // a number that keeps failing (an error page, a refusal) is given up after three runs, so it cannot hold the walk forever
  st.fails = st.fails || {};
  for (const r of got) if (r.failed && r.n <= from + step) { st.fails[r.n] = (st.fails[r.n] || 0) + 1; if (st.fails[r.n] >= 3) { r.failed = false; r.gone = true; } }
  for (const k of Object.keys(st.fails)) if (+k <= from) delete st.fails[k];
  st.last = { at: new Date(now).toISOString(), blind, reach: blind ? reach : undefined, answers: got.reduce((o, r) => { const k = r.post ? 'post' : r.gone ? '404' : String(r.status || 'failed'); o[k] = (o[k] || 0) + 1; return o; }, {}) };
  const ids = await iamIds(env).catch(() => ({}));
  const who = Object.fromEntries(Object.entries(ids).map(([m, i]) => [i, m]));
  const have = new Set(st.posts.map((p) => p.n));
  const savedAt = st.at ? Date.parse(st.at) : 0;   // when the state was last written to KV: it is only written when something moved, so `at` from KV alone looks stale
  let added = 0, seen = 0;
  for (const r of got) {
    if (!r.post) continue;
    seen = Math.max(seen, r.n); ahead = Math.max(ahead, r.n);
    const m = who[r.post.iam];
    if (have.has(r.n) || !m) continue;     // a graduate's, or someone not on the list
    st.posts.push({ ...r.post, m }); have.add(r.n); added++;
  }
  // settled: everything up to the highest post in the window; and when the
  // sequence is known to run further, the whole window — unless a number in it failed to answer
  const failed = got.find((r) => r.failed && r.n <= from + step);
  let max = Math.max(from, Math.min(seen, from + step));
  if (ahead > from + step && !failed) max = from + step;
  else if (ahead > from && !failed) max = Math.max(max, Math.min(ahead, from + step));
  if (failed) max = Math.min(max, failed.n - 1);
  st.max = Math.max(from, max);
  st.top = Math.max(topWas, ahead);
  // something new: a post kept, the walk moved on, or a higher number met (a first run, with no `top` kept yet, is not news)
  if (added || st.max !== from || (topWas && st.top !== topWas)) st.movedAt = now;
  st.posts = st.posts.filter((p) => now - Date.parse(p.at) < TL_KEEP_MS).sort((a, b) => b.n - a.n).slice(0, TL_KEEP);
  st.at = new Date(now).toISOString();
  if (added || st.max !== from || st.top !== topWas || got.some((r) => r.failed) || now - savedAt > TL_SAVE_MS) await env.IAM.put(TL_KEY, JSON.stringify(st));
  await writeCache(TL_CACHE, { checked: st.at, posts: st.posts, walk: { max: st.max, last: st.last } }, 60);
  return { from, max: st.max, ahead, added };
}
async function tlRecent(env) {
  const hit = await readCache(TL_CACHE);
  if (hit) return hit;
  const st = (await env.IAM.get(TL_KEY, 'json')) || { posts: [] };
  const body = { checked: st.at || null, posts: st.posts || [], walk: { max: st.max, last: st.last || null } };
  await writeCache(TL_CACHE, body, 60);
  return body;
}

/* How many people came: the owner's profile page asks, and this reads
 * Cloudflare Web Analytics (the beacon Cloudflare puts on 48thdb.com) through
 * its GraphQL API. That needs a read-only token, kept as the Worker secret
 * CF_ANALYTICS_TOKEN — set once by the owner, never in this repo.
 *
 * Only the owner may look. The page sends its Firebase ID token; this checks
 * Google's signature on it and that it names the owner's verified address,
 * kept as the Worker secret OWNER_EMAIL so it stays out of this repo — the
 * same test the Firestore rules apply. (Asking Firestore's REST API instead
 * was tried: it answers 429 to requests from here.) */
const CF_ACCOUNT = '8e5e921b23884747506b07a3ba030dcf';
const SITE_HOST = '48thdb.com';
const FIREBASE_PROJECT = 'thdatabase';
const VISITS_KEY = 'https://live.state/visits-v1';
const VISITS_TTL = 120;
const GOOGLE_JWK = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const b64url = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), (c) => c.charCodeAt(0));
/* The Firebase ID token the page sends, checked against Google's signature: its claims, or null. */
async function firebaseClaims(request) {
  const m = (request.headers.get('authorization') || '').match(/^Bearer\s+([\w-]+)\.([\w-]+)\.([\w-]+)$/);
  if (!m) return null;
  const head = JSON.parse(new TextDecoder().decode(b64url(m[1])));
  const body = JSON.parse(new TextDecoder().decode(b64url(m[2])));
  const now = Date.now() / 1000;
  if (head.alg !== 'RS256' || body.aud !== FIREBASE_PROJECT || body.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`
    || !(body.exp > now) || !(body.iat < now + 300) || !body.sub) return null;
  const keys = await (await fetch(GOOGLE_JWK, { cf: { cacheTtl: 3600, cacheEverything: true } })).json();
  const jwk = (keys.keys || []).find((k) => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  return ok ? body : null;
}
async function isOwner(request, env) {
  if (!env.OWNER_EMAIL) return false;
  const c = await firebaseClaims(request);
  return !!c && c.email_verified === true && String(c.email || '').toLowerCase() === env.OWNER_EMAIL.trim().toLowerCase();
}

/* Web Analytics samples a long query: 31 days by the hour in one go came back with one page view standing for up to
 * 35 (10 Nov 2026, once the site had a few thousand visits a day), so the card showed 0 visits and page views in round
 * 10,000s. Three days or less come back unsampled, so the month is asked in windows of at most three days, in parallel,
 * and added up. Each window carries the hours, and — where it overlaps the last 7 / 15 days — the lists and refDays. */
const VISITS_WIN_MS = 3 * 86400000;
const RUM = (name, limit, filter, fields, order) =>
  `${name}: rumPageloadEventsAdaptiveGroups(limit: ${limit}${order ? ', orderBy: [sum_visits_DESC]' : ''}, filter: { requestHost: $host, ${filter} }) { ${fields} }`;
function visitsWinQuery(lists, refs) {
  const parts = [RUM('hours', 1000, 'datetime_geq: $s, datetime_lt: $e', 'count sum { visits } dimensions { datetimeHour }')];
  if (lists) for (const [k, dim] of [['countries', 'countryName'], ['referers', 'refererHost'], ['devices', 'deviceType']])
    parts.push(RUM(k, 40, 'datetime_geq: $w, datetime_lt: $e', `count sum { visits } dimensions { ${dim} }`, true));
  if (refs) parts.push(RUM('refDays', 5000, 'datetime_geq: $f, datetime_lt: $e', 'sum { visits } dimensions { datetimeHour refererHost }'));
  return `query ($a: String!, $host: String!, $s: Time!, $e: Time!${lists ? ', $w: Time!' : ''}${refs ? ', $f: Time!' : ''}) {
  viewer { accounts(filter: { accountTag: $a }) { ${parts.join('\n    ')} } } }`;
}

/* Which screen people open. The site is one page and Web Analytics keeps the
 * path without its query, so every screen is "/" there; the page says which
 * screen it drew instead (/hit, below), and it is counted in Workers Analytics
 * Engine (the binding HITS). Only a screen's name and the member or event id
 * on it are kept — nothing about who looked. Read back with the SQL API under
 * the same CF_ANALYTICS_TOKEN. */
const HITS_DATASET = 'hits_48thdb';
const hitOk = (v, max) => typeof v === 'string' && v.length <= max && /^[a-z0-9:_.-]*$/i.test(v);
async function hitsSql(env, sql) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/analytics_engine/sql`, {
    method: 'POST', headers: { authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` }, body: `${sql} FORMAT JSON`,
  });
  if (!r.ok) throw new Error(`Analytics Engine ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return (await r.json()).data || [];
}
async function hitsSummary(env) {
  const week = `timestamp > NOW() - INTERVAL '7' DAY`, day = `timestamp > NOW() - INTERVAL '1' DAY`;
  const [pages, items, itemsDay, since] = await Promise.all([
    hitsSql(env, `SELECT blob1 AS p, SUM(_sample_interval) AS n FROM ${HITS_DATASET} WHERE ${week} GROUP BY p ORDER BY n DESC LIMIT 100`),
    hitsSql(env, `SELECT blob1 AS p, blob2 AS i, SUM(_sample_interval) AS n FROM ${HITS_DATASET} WHERE ${week} AND (blob1 = 'member' OR blob1 = 'event') AND blob2 != '' GROUP BY p, i ORDER BY n DESC LIMIT 20`),
    hitsSql(env, `SELECT blob1 AS p, blob2 AS i, SUM(_sample_interval) AS n FROM ${HITS_DATASET} WHERE ${day} AND (blob1 = 'member' OR blob1 = 'event') AND blob2 != '' GROUP BY p, i ORDER BY n DESC LIMIT 20`),
    hitsSql(env, `SELECT MIN(timestamp) AS t FROM ${HITS_DATASET}`),
  ]);
  return {
    pages: pages.map((r) => [r.p, Number(r.n)]),                 // [screen, opens] over 7 days
    pageItems: items.map((r) => [r.p, r.i, Number(r.n)]),        // the members and events opened most
    pageItemsDay: itemsDay.map((r) => [r.p, r.i, Number(r.n)]),  // the same over the last 24 hours
    pagesSince: (since[0] && since[0].t) || null,
  };
}

/* Google Search: what people searched before they found the site, how often it
 * showed in the results and how often they clicked. Read from the Search
 * Console API with the owner's own read-only consent: scripts/gsc-auth.mjs
 * runs the sign-in once and puts {client_id, client_secret, refresh_token} in
 * the Worker secret GSC_OAUTH (service-account keys are blocked by the owner's
 * Google Cloud organisation policy, so GSC_KEY, a service account's JSON key,
 * is only the fallback). Never in this repo. Google's numbers trail by two or
 * three days and change once a day, so they are kept half an hour. */
const GSC_SITE = 'sc-domain:48thdb.com';
const GSC_KEY_CACHE = 'https://live.state/gsc-v1';
const GSC_TOKEN_CACHE = 'https://live.state/gsc-token-v1';
const b64urlText = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function gscToken(env) {
  const hit = await readCache(GSC_TOKEN_CACHE);
  if (hit && hit.token) return hit.token;
  if (env.GSC_OAUTH) {
    const o = JSON.parse(env.GSC_OAUTH);
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', client_id: o.client_id, client_secret: o.client_secret, refresh_token: o.refresh_token }) });
    const d = await r.json();
    if (!d.access_token) throw new Error(`Google sign-in: ${d.error_description || d.error || r.status}`);
    await writeCache(GSC_TOKEN_CACHE, { token: d.access_token }, Math.max(60, (d.expires_in || 3600) - 300));
    return d.access_token;
  }
  const sa = JSON.parse(env.GSC_KEY);
  const now = Math.floor(Date.now() / 1000);
  const enc = (o) => b64urlText(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${unsigned}.${b64urlText(sig)}` });
  const d = await r.json();
  if (!d.access_token) throw new Error(`Google sign-in: ${d.error_description || d.error || r.status}`);
  await writeCache(GSC_TOKEN_CACHE, { token: d.access_token }, Math.max(60, (d.expires_in || 3600) - 300));
  return d.access_token;
}
async function gscSummary(env) {
  if (!env.GSC_KEY && !env.GSC_OAUTH) return { searchErr: 'no-key' };
  const hit = await readCache(GSC_KEY_CACHE);
  if (hit) return hit;
  const token = await gscToken(env);
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const end = day(Date.now()), start = day(Date.now() - 27 * 86400000);
  const ask = async (dimensions, rowLimit) => {
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_SITE)}/searchAnalytics/query`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ startDate: start, endDate: end, dimensions, rowLimit, dataState: 'all' }) });
    const d = await r.json();
    if (!r.ok) throw new Error(`Search Console ${r.status}: ${(d.error && d.error.message) || ''}`.slice(0, 200));
    return d.rows || [];
  };
  const [tot, days, queries, pages] = await Promise.all([ask([], 1), ask(['date'], 60), ask(['query'], 15), ask(['page'], 10)]);
  const t = tot[0] || { clicks: 0, impressions: 0, position: 0 };
  const body = { search: {
    from: start, to: end,
    total: [t.clicks, t.impressions, Math.round((t.position || 0) * 10) / 10],
    days: days.map((r) => [r.keys[0], r.clicks, r.impressions]),           // [date, clicks, times shown]
    queries: queries.map((r) => [r.keys[0], r.clicks, r.impressions, Math.round(r.position * 10) / 10]),
    pages: pages.map((r) => [r.keys[0].replace(/^https?:\/\/[^/]+/, '') || '/', r.clicks, r.impressions]),
  } };
  await writeCache(GSC_KEY_CACHE, body, 1800);
  return body;
}

export async function visits(env) {
  const hit = await readCache(VISITS_KEY);
  if (hit) return hit;
  const now = Date.now(), hour = 3600000;
  // 31 Bangkok days back, whole hours, so the oldest day is complete
  const end = new Date(Math.ceil(now / hour) * hour);
  const start = new Date(end.getTime() - 31 * 24 * hour);
  const week = new Date(end.getTime() - 7 * 24 * hour);
  const fortnight = new Date(end.getTime() - 15 * 24 * hour);
  const hitsP = env.HITS ? hitsSummary(env).catch((e) => ({ pagesErr: String((e && e.message) || e) })) : Promise.resolve({ pagesErr: 'no-binding' });
  const searchP = gscSummary(env).catch((e) => ({ searchErr: String((e && e.message) || e) }));
  const wins = [];
  for (let t = start.getTime(); t < end.getTime(); t += VISITS_WIN_MS) wins.push([t, Math.min(t + VISITS_WIN_MS, end.getTime())]);
  const accs = await Promise.all(wins.map(async ([s, e]) => {
    const lists = e > week.getTime(), refs = e > fortnight.getTime();
    const vars = { a: CF_ACCOUNT, host: SITE_HOST, s: new Date(s).toISOString(), e: new Date(e).toISOString() };
    if (lists) vars.w = new Date(Math.max(s, week.getTime())).toISOString();
    if (refs) vars.f = new Date(Math.max(s, fortnight.getTime())).toISOString();
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` },
      body: JSON.stringify({ query: visitsWinQuery(lists, refs), variables: vars }),
    });
    const d = await res.json();
    if (d.errors && d.errors.length) throw new Error(d.errors.map((x) => x.message).join('; '));
    const one = d.data && d.data.viewer && d.data.viewer.accounts && d.data.viewer.accounts[0];
    if (!one) throw new Error('no analytics for this account');
    return one;
  }));
  // the windows' lists added together, biggest first
  const merged = (k, key, limit) => {
    const m = new Map();
    for (const one of accs) for (const r of one[k] || []) {
      const id = r.dimensions[key] || '', o = m.get(id) || { dimensions: { [key]: id }, sum: { visits: 0 }, count: 0 };
      o.sum.visits += r.sum.visits; o.count += r.count; m.set(id, o);
    }
    return [...m.values()].sort((x, y) => y.sum.visits - x.sum.visits).slice(0, limit);
  };
  const acc = {
    hours: accs.flatMap((one) => one.hours || []),
    countries: merged('countries', 'countryName', 8),
    referers: merged('referers', 'refererHost', 8),
    devices: merged('devices', 'deviceType', 5),
    refDays: accs.flatMap((one) => one.refDays || []),
  };
  const rows = (list, key) => (list || []).map((r) => [r.dimensions[key] || '', r.sum.visits, r.count]);
  const body = {
    at: new Date(now).toISOString(),
    hours: rows(acc.hours, 'datetimeHour'),         // [hour (UTC), visits, page views]
    countries: rows(acc.countries, 'countryName'),  // the last 7 days
    referers: rows(acc.referers, 'refererHost'),
    devices: rows(acc.devices, 'deviceType'),
    // [hour (UTC), referring site, visits], only the hours someone arrived
    refDays: (acc.refDays || []).filter((r) => r.sum.visits > 0).map((r) => [r.dimensions.datetimeHour, r.dimensions.refererHost || '', r.sum.visits]),
    ...(await hitsP),
    ...(await searchP),
  };
  await writeCache(VISITS_KEY, body, VISITS_TTL);
  return body;
}

/* Song videos passing a round number of views — every 100,000 to a million,
 * then every million — noticed within minutes instead of whenever GitHub's
 * hourly job gets to run (it is throttled to every few hours). The cron asks
 * the YouTube Data API for every video the site links to (50 a call, about
 * four calls, a unit each), compares with the last round number seen, and
 * keeps what passed in KV. The page reads /yt and lays it over
 * data/youtube.json. Needs the Worker secret YOUTUBE_API_KEY (set by the
 * owner); without it this does nothing and the page has the file alone. */
const YT_VIEWS_KEY = 'https://live.state/yt-views-v1';
const YT_IDS_KEY = 'https://live.state/yt-ids-v1';
const ytMark = (n) => (n < 100000 ? 0 : n < 1000000 ? Math.floor(n / 100000) * 100000 : Math.floor(n / 1000000) * 1000000);
// "2026-10-05T14:23+07:00", the way the nightly script writes it
const bkkMinute = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(0, 16) + '+07:00';

async function ytBase() {
  const hit = await readCache(YT_IDS_KEY);
  if (hit) return hit;
  for (const url of ['https://48thdb.com/data/youtube.json', 'https://raw.githubusercontent.com/framenaldo/48thdb/main/data/youtube.json']) {
    try {
      const r = await fetch(url, { cf: { cacheTtl: 0 } });
      if (!r.ok) continue;
      const d = await r.json();
      const views = {};
      for (const [vid, v] of Object.entries(d.videos || {})) views[vid] = v.views || 0;
      if (!Object.keys(views).length) continue;
      const body = { views };
      await writeCache(YT_IDS_KEY, body, 6 * 3600);
      return body;
    } catch (e) { /* the next copy */ }
  }
  return null;
}

async function ytCheck(env) {
  if (!env.YOUTUBE_API_KEY) return { skipped: 'no-key' };
  const base = await ytBase();
  if (!base) return { skipped: 'no-list' };
  const ids = Object.keys(base.views), views = {};
  for (let i = 0; i < ids.length; i += 50) {
    const q = new URLSearchParams({ part: 'statistics', id: ids.slice(i, i + 50).join(','), key: env.YOUTUBE_API_KEY });
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${q}`);
    if (!r.ok) throw new Error(`YouTube said ${r.status}`);
    for (const it of (await r.json()).items || []) views[it.id] = +((it.statistics || {}).viewCount || 0);
  }
  const now = Date.now();
  const marks = (await env.IAM.get('yt-marks', 'json')) || {};
  const ms = (await env.IAM.get('yt-milestones', 'json')) || {};
  let changed = false;
  for (const [vid, n] of Object.entries(views)) {
    const was = marks[vid] != null ? marks[vid] : ytMark(base.views[vid] || 0);
    if (marks[vid] == null) { marks[vid] = was; changed = true; }
    const mark = ytMark(n);
    if (mark > was) { marks[vid] = mark; ms[vid] = { mark, at: bkkMinute(now) }; changed = true; }
  }
  for (const [vid, m] of Object.entries(ms)) {
    if (now - Date.parse(m.at) > 30 * 86400000) { delete ms[vid]; changed = true; }
  }
  if (changed) {
    await env.IAM.put('yt-marks', JSON.stringify(marks));
    await env.IAM.put('yt-milestones', JSON.stringify(ms));
  }
  const body = { at: new Date(now).toISOString(), views, milestones: ms };
  // the Cache API is per data centre, so the counts also go to KV — every
  // quarter hour, to stay well inside the free plan's 1,000 writes a day
  if (Math.floor(now / 300000) % 3 === 0) await env.IAM.put('yt-views', JSON.stringify({ at: body.at, views }));
  await writeCache(YT_VIEWS_KEY, body, 600);
  return { videos: Object.keys(views).length };
}

async function ytRecent(env) {
  const hit = await readCache(YT_VIEWS_KEY);
  if (hit) return hit;
  // a data centre the cron has not run in reads KV, then keeps it a minute
  const [ms, v] = await Promise.all([env.IAM.get('yt-milestones', 'json'), env.IAM.get('yt-views', 'json')]);
  const body = { at: (v && v.at) || null, views: (v && v.views) || {}, milestones: ms || {} };
  await writeCache(YT_VIEWS_KEY, body, 60);
  return body;
}

/* Members' biographies in the other language. When the owner saves or
 * approves one, the page sends it here and Workers AI writes it in the other
 * of Thai and English — SEA-LION first, a model made for the languages of
 * South-East Asia, Thai among them. The page's markup (@{…} mentions, #{…}
 * tags, [words](links)) is swapped for numbered placeholders before and put
 * back after, so names and addresses come through untouched and only words
 * are translated; an answer that loses or invents a placeholder is refused.
 * Owner only, like /visits. */
const TR_MODELS = ['@cf/aisingapore/gemma-sea-lion-v4-27b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
const TR_MAX = 6000;
const BIO_RE = /@\{([mwe]):([\w.-]+)(?:\|([^{}\n]*))?\}|#\{([^{}|\n]+)(?:\|([^{}\n]*))?\}|\[([^\[\]\n]{1,300})\]\((https?:\/\/[^\s()<>"]+)\)/g;
const trPrompt = (to) => `You translate short fan-written biographies of BNK48 and CGM48 members (Thai idol groups) into ${to === 'en' ? 'English' : 'Thai'}.
Rules:
- Translate the whole text naturally, in the neutral tone of an encyclopedia or a fan database.${to === 'th' ? '\n- Write Thai without polite particles (no ค่ะ, ครับ, นะคะ). A generation is รุ่น (รุ่นที่ 3), a team is ทีม, graduating is จบการศึกษา.' : '\n- A รุ่น is a generation ("3rd generation"), จบการศึกษา is graduating from the group.'}
- Placeholders like <m1/> stand for names of members, songs or events. Keep each one exactly once, where it fits in the translated sentence. Never translate, change or drop them.
- Paired tags like <t2>…</t2> (a hashtag) and <a3>…</a3> (a link) must stay, each exactly once. Translate only the words inside. Inside a <t…> tag write one short tag with no spaces and no # sign${to === 'en' ? ' (CamelCase)' : ''}; leave a name or a word that is already ${to === 'en' ? 'English' : 'Thai'} as it is.
- Keep group names (BNK48, CGM48) and proper nouns as they are usually written in ${to === 'en' ? 'English' : 'Thai'}.
- Keep every number, date and year exactly as written: never move a year to the Buddhist era (2026 stays 2026).
- Keep the line breaks and blank lines.
- Reply with the translation only.`;
function bioToTagged(text) {
  const slots = [null];
  const tagged = text.replace(BIO_RE, (all, k, id, fb, tag, lab, words, href) => {
    const i = slots.length;
    if (k) { slots.push({ kind: 'm', raw: all }); return `<m${i}/>`; }
    if (tag) { slots.push({ kind: 't', key: tag.trim() }); return `<t${i}>${(lab || tag).trim()}</t${i}>`; }
    slots.push({ kind: 'a', href }); return `<a${i}>${words}</a${i}>`;
  });
  return { tagged, slots };
}
function taggedToBio(out, slots) {
  for (let i = 1; i < slots.length; i++) {
    const k = slots[i].kind;
    const n = k === 'm' ? out.split(`<m${i}/>`).length - 1 : (out.match(new RegExp(`<${k}${i}>[\\s\\S]*?</${k}${i}>`, 'g')) || []).length;
    if (n !== 1) return null;
  }
  const rest = out.replace(/<m(\d+)\/>|<([ta])(\d+)>[\s\S]*?<\/\2\3>/g, '');
  if (/<\/?[mta]\d+\/?>/.test(rest)) return null;
  return out
    .replace(/<m(\d+)\/>/g, (a, i) => slots[i].raw)
    .replace(/<t(\d+)>([\s\S]*?)<\/t\1>/g, (a, i, w) => {
      const lab = w.replace(/[\s#{}|]+/g, '');
      return lab && lab !== slots[i].key ? `#{${slots[i].key}|${lab}}` : `#{${slots[i].key}}`;
    })
    .replace(/<a(\d+)>([\s\S]*?)<\/a\1>/g, (a, i, w) => `[${w.replace(/[\[\]\n]/g, '').trim() || slots[i].href}](${slots[i].href})`);
}
async function translateBio(env, text, to) {
  const { tagged, slots } = bioToTagged(text);
  for (const model of TR_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await env.AI.run(model, {
          messages: [{ role: 'system', content: trPrompt(to) }, { role: 'user', content: tagged }],
          max_tokens: 3000, temperature: attempt ? 0 : 0.2,
        });
        let out = String((r && (r.response ?? r.choices?.[0]?.message?.content)) || '');
        out = out.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^```\w*\n?|\n?```$/g, '').trim();
        const back = out && taggedToBio(out, slots);
        if (back) return { text: back.replace(/\n{3,}/g, '\n\n'), model };
      } catch (e) { /* the next try, or the next model */ }
    }
  }
  return null;
}

const W_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const W_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ถามเว็บได้ — a question typed into the site's search (POST /ask, the question
 * as plain text). Workers AI only reads it into a query — what is asked about,
 * whom, when — and the page answers from its own data, so no answer is made up.
 * The same question is read once a week at most (cached); a visitor asking
 * very fast is told to slow down. */
const ASK_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const ASK_MAX = 140;
const ASK_ENUMS = {
  intent: ['events', 'birthdays', 'members', 'songs', 'other'],
  group: ['bnk48', 'cgm48'],
  when: ['today', 'tomorrow', 'yesterday', 'this_week', 'this_weekend', 'next_week', 'this_month', 'next_month', 'past', 'upcoming'],
  sort: ['tallest', 'shortest', 'youngest', 'oldest', 'latest'],
};
const askPrompt = (today) => `You read one question typed into the search box of 48thDb, a fan database of BNK48 and CGM48 (Thai idol groups), and turn it into a query. You never answer the question yourself.
Today is ${today}.
Reply with JSON only:
- intent: "events" (shows, events, lives, who performs where or when), "birthdays" (birthdays, ages, who was born when), "members" (finding members by group, generation, team, hometown, hobby, height, blood type), "songs" (songs, singles, albums, who is the center, who sings a song), or "other".
- members: every member named, copied exactly as typed, letter for letter (Thai or English nicknames). Never translate or romanise a name. [] if none.
- group: "bnk48" or "cgm48" only when the question names the group, else null.
- when: "today", "tomorrow", "yesterday", "this_week", "this_weekend", "next_week", "this_month", "next_month", "past", "upcoming" or null.
- month: 1-12 when a calendar month is named (พฤศจิกายน, พ.ย., November, เดือน 11), else null.
- gen: the generation (รุ่น 3, 3rd gen → 3) or null.
- place: a venue, mall or city where an event is held, as typed, else null.
- center: true only when the question is about being the center (เซ็นเตอร์).
- hometown: a province or city asked as someone's hometown (มาจาก, บ้านเกิด), else null.
- hobby: a hobby or thing liked, as typed, else null.
- sort: "tallest", "shortest", "youngest", "oldest", "latest" or null.
- words: the name of a song, single, album or event if one is named, else null.`;
const ASK_SCHEMA = { type: 'object', properties: {
  intent: { type: 'string', enum: ASK_ENUMS.intent }, members: { type: 'array', items: { type: 'string' } },
  group: { type: ['string', 'null'] }, when: { type: ['string', 'null'] }, month: { type: ['integer', 'null'] },
  gen: { type: ['integer', 'null'] }, place: { type: ['string', 'null'] }, center: { type: 'boolean' },
  hometown: { type: ['string', 'null'] }, hobby: { type: ['string', 'null'] }, sort: { type: ['string', 'null'] }, words: { type: ['string', 'null'] } },
  required: ['intent', 'members'] };
const askSeen = new Map();            // per isolate: ip → [asks, since]
export function askClean(o) {
  const s = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : null);
  const pick = (k) => (ASK_ENUMS[k].includes(o[k]) ? o[k] : null);
  const n = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
  return {
    intent: pick('intent') || 'other',
    members: (Array.isArray(o.members) ? o.members : []).map(s).filter(Boolean).slice(0, 6),
    group: pick('group'), when: pick('when'), month: n(o.month, 1, 12), gen: n(o.gen, 1, 9),
    place: s(o.place), center: o.center === true, hometown: s(o.hometown), hobby: s(o.hobby), sort: pick('sort'), words: s(o.words),
  };
}
const ASK_A_DAY = 3000;                // questions read in a day, all readers together; past that the search goes on without it
async function askRead(env, q, ip, net) {
  const key = `https://live.state/ask-v1/${encodeURIComponent(q.toLowerCase())}`;
  const hit = await readCache(key);
  if (hit) return hit;
  const now = Date.now(), seen = askSeen.get(ip) || [0, now];
  if (now - seen[1] > 600000) { seen[0] = 0; seen[1] = now; }
  if (++seen[0] > 40) throw Object.assign(new Error('slow down'), { status: 429 });
  askSeen.set(ip, seen);
  if (askSeen.size > 5000) askSeen.clear();
  if (await tooMany(env.RATE_FEW, 'ask:' + net) || (env.IAM && await overDay(env, 'askn', ASK_A_DAY))) throw Object.assign(new Error('slow down'), { status: 429 });
  const d = new Date(now + 7 * 36e5);
  const r = await env.AI.run(ASK_MODEL, {
    messages: [{ role: 'system', content: askPrompt(`${W_DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${W_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`) }, { role: 'user', content: q }],
    max_tokens: 200, temperature: 0, response_format: { type: 'json_schema', json_schema: ASK_SCHEMA },
  });
  const raw = r && r.response;
  const body = askClean(typeof raw === 'string' ? JSON.parse(raw) : raw || {});
  await writeCache(key, body, 7 * 86400);
  return body;
}

/* The GE vote on the chain, read for the page (POST /chain). TokenX's explorer
   turned visitors from Thailand away on 13 Oct 2026 (410 Gone, every page),
   while it still answers from abroad — so the page asks here and the Worker
   asks the explorer. Only the two calls the page makes, eth_blockNumber and
   eth_getLogs, and only for the GE polls and the GE6 token. The tip is kept two
   seconds; a range of logs that ended well before the tip never changes and is
   kept a day, so many viewers reading the same history cost one look. */
const CHAIN_RPC = 'https://scan.tokenx.finance/api/eth-rpc';
const CHAIN_ADDRS = new Set([
  '0x86a1f49e1b1cbd69971e99b66123264c75ac2c8f',   // GE2026 poll
  '0x674ab311c94780207a1357de9bcdd357d23f459e',   // GE2025 poll
  '0x2f5c60bde7a5ebd2b116bb03cb5232fa1ea55f1c',   // the GE6 token
]);
const CHAIN_HEADERS = { ...JSON_HEADERS, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' };
const chainHex = (v) => typeof v === 'string' && /^0x[0-9a-f]{1,16}$/i.test(v);
async function chainUp(method, params) {
  const r = await fetch(CHAIN_RPC, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (!r.ok) throw new Error(`explorer ${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'rpc');
  return j.result;
}
async function chainCached(key, ttl, get, ctx) {
  const cache = caches.default, req = new Request('https://api.48thdb.com/__chain/' + key);
  const hit = await cache.match(req);
  if (hit) return hit.json();
  const val = await get();
  ctx.waitUntil(cache.put(req, new Response(JSON.stringify(val), { headers: { 'cache-control': `public, max-age=${ttl}` } })));
  return val;
}
const chainHead = (ctx) => chainCached('head', 2, () => chainUp('eth_blockNumber', []), ctx);
async function chainCall(body, ctx) {
  const { method, params } = body || {};
  if (method === 'eth_blockNumber') return chainHead(ctx);
  if (method !== 'eth_getLogs' || !Array.isArray(params) || params.length !== 1) throw Object.assign(new Error('not allowed'), { status: 400 });
  const f = params[0] || {};
  const addr = String(f.address || '').toLowerCase();
  if (!CHAIN_ADDRS.has(addr) || !chainHex(f.fromBlock) || !chainHex(f.toBlock)) throw Object.assign(new Error('not allowed'), { status: 400 });
  const topics = Array.isArray(f.topics) ? f.topics.slice(0, 4).map((t) => (t == null ? null : String(t).toLowerCase())) : [];
  if (topics.some((t) => t != null && !/^0x[0-9a-f]{64}$/.test(t))) throw Object.assign(new Error('not allowed'), { status: 400 });
  const from = parseInt(f.fromBlock, 16), to = parseInt(f.toBlock, 16);
  if (!(to >= from) || to - from > 1500000) throw Object.assign(new Error('range'), { status: 400 });
  const head = parseInt(await chainHead(ctx), 16);
  // more than ten minutes behind the tip: indexed for good
  const ttl = to < head - 200 ? 86400 : 2;
  const filter = { address: addr, fromBlock: '0x' + from.toString(16), toBlock: '0x' + to.toString(16), topics };
  return chainCached(`logs/${addr}/${from}-${to}/${topics.map((t) => t || '-').join(',')}`, ttl, () => chainUp('eth_getLogs', [filter]), ctx);
}

/* GET /chain/tail: everything a look needs in one answer — the tip, and the
   last twenty minutes of the GE2026 poll's logs and the GE6 token's transfers —
   so a page following the vote every three seconds costs one request a look.
   Worked out once per block for everyone. */
const CHAIN_TAIL = 400;
async function chainTail(ctx) {
  const headHex = await chainHead(ctx), head = parseInt(headHex, 16), from = head - CHAIN_TAIL;
  return chainCached(`tail/${head}`, 3, async () => {
    const range = { fromBlock: '0x' + from.toString(16), toBlock: headHex };
    const [poll, token] = await Promise.all([
      chainUp('eth_getLogs', [{ address: '0x86a1f49e1b1cbd69971e99b66123264c75ac2c8f', ...range }]),
      chainUp('eth_getLogs', [{ address: '0x2f5c60bde7a5ebd2b116bb03cb5232fa1ea55f1c', ...range,
        topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'] }]),
    ]);
    return { head: headHex, from, poll, token };
  }, ctx);
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/chain/tail') {
      try {
        return new Response(JSON.stringify(await chainTail(ctx)), { headers: CHAIN_HEADERS });
      } catch (err) {
        return new Response(JSON.stringify({ error: String((err && err.message) || err) }), { status: 502, headers: CHAIN_HEADERS });
      }
    }
    if (new URL(request.url).pathname === '/chain') {
      if (request.method === 'OPTIONS') return new Response(null, { headers: { ...CHAIN_HEADERS, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
      if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'POST only' }), { status: 405, headers: CHAIN_HEADERS });
      try {
        const result = await chainCall(await request.json().catch(() => null), ctx);
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }), { headers: CHAIN_HEADERS });
      } catch (err) {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { message: String((err && err.message) || err) } }),
          { status: err && err.status || 502, headers: CHAIN_HEADERS });
      }
    }
    const roomed = await roomRoute(request, env, new URL(request.url), firebaseClaims);   // the cats' shared room (room.js)
    if (roomed) return roomed;
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: { ...JSON_HEADERS, 'access-control-allow-headers': 'authorization, content-type',
        'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400' } });
    }
    const online = await onlineRoute(request, env, new URL(request.url), { owner: isOwner, headers: JSON_HEADERS });   // who is on the site now, for the owner (online.js)
    if (online) return online;
    const kept = await statsRoute(request, env, new URL(request.url), { owner: isOwner, headers: JSON_HEADERS });   // the site's figures day by day, for the owner (stats.js)
    if (kept) return kept;
    const camp = await campaignRoute(request, env, new URL(request.url), JSON_HEADERS);   // the birthday campaigns in iAM48 (campaign.js)
    if (camp) return camp;
    const pushed = await pushRoute(request, env, new URL(request.url), { owner: isOwner });
    if (pushed) return pushed;
    const checked = await checkinRoute(request, env, new URL(request.url), { claims: firebaseClaims, owner: isOwner, headers: JSON_HEADERS });
    if (checked) return checked;
    const carded = await cardsRoute(request, env, new URL(request.url), { claims: firebaseClaims, owner: isOwner, headers: JSON_HEADERS });   // การ์ดเมมเบอร์ (cards.js)
    if (carded) return carded;
    const social = await socialRoute(request, env, new URL(request.url), { claims: firebaseClaims, headers: JSON_HEADERS });   // going / check-in / oshi counts (social.js)
    if (social) return social;
    if (new URL(request.url).pathname === '/translate') {
      const own = { ...JSON_HEADERS, 'cache-control': 'private, no-store' };
      const say = (body, status) => new Response(JSON.stringify(body), { status, headers: own });
      if (request.method !== 'POST') return say({ error: 'POST only' }, 405);
      try {
        if (!(await isOwner(request, env))) return say({ error: 'owner only' }, 403);
        if (!env.AI) return say({ error: 'no-ai' }, 503);
        const body = await request.json().catch(() => ({}));
        const text = String(body.text || ''), to = body.to;
        if (!text.trim() || text.length > TR_MAX || !['th', 'en'].includes(to)) return say({ error: 'bad request' }, 400);
        const done = await translateBio(env, text, to);
        return done ? say(done, 200) : say({ error: 'translation-failed' }, 502);
      } catch (err) {
        return say({ error: String((err && err.message) || err) }, 502);
      }
    }
    if (new URL(request.url).pathname === '/ask') {
      const say = (body, status) => new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, 'cache-control': 'no-store' } });
      if (request.method !== 'POST') return say({ error: 'POST only' }, 405);
      try {
        if (!env.AI) return say({ error: 'no-ai' }, 503);
        const q = (await request.text()).replace(/\s+/g, ' ').trim();
        if (!q || q.length > ASK_MAX) return say({ error: 'bad request' }, 400);
        return say(await askRead(env, q, request.headers.get('cf-connecting-ip') || '', netIs(request)), 200);
      } catch (err) {
        return say({ error: String((err && err.message) || err) }, err && err.status || 502);
      }
    }
    if (request.method !== 'GET' && !(request.method === 'POST' && new URL(request.url).pathname === '/gevoters')) {
      return new Response('Method not allowed', { status: 405, headers: JSON_HEADERS });
    }
    const url = new URL(request.url);
    if (url.pathname === '/hit') {
      const p = url.searchParams.get('p') || '', i = url.searchParams.get('i') || '';
      if (p === 'did:cat') did(env, 'cat');   // a cat cared for, all her bars up: told once a day by the page (stats.js)
      else if (env.HITS && p && hitOk(p, 40) && hitOk(i, 80)) env.HITS.writeDataPoint({ blobs: [p, i], indexes: [p] });
      return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
    }
    /* Who voted for a GE2026 candidate — the owner only. The lists (wallet code, address, Token, votes) were put in KV by hand
       with wrangler (`gev:<member id>`); they are in no file of the repo and no one else is answered. */
    if (url.pathname === '/gevoters') {
      const own = { ...JSON_HEADERS, 'cache-control': 'private, no-store' };
      const say = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: own });
      try {
        const owner = await isOwner(request, env);
        const me = owner ? null : await firebaseClaims(request);
        /* Sharing by code (the owner's wish, 16 Nov 2026): the owner makes a code (`gek:<code>`, good for 7 days, one use);
           a signed-in reader redeems it on their own account and that account may read (`gea:<uid>`), until the owner takes it back. */
        if (request.method === 'POST') {
          const body = await request.json().catch(() => ({}));
          if (body.act === 'redeem') {
            if (!me) return say({ error: 'sign-in' }, 403);
            const tries = +(await env.IAM.get('ger:' + me.sub)) || 0;
            if (tries >= 10) return say({ error: 'slow' }, 429);
            const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            const k = /^[A-Z0-9]{8}$/.test(code) ? await env.IAM.get('gek:' + code) : null;
            if (!k) { await env.IAM.put('ger:' + me.sub, String(tries + 1), { expirationTtl: 3600 }); return say({ error: 'bad-code' }, 404); }
            await env.IAM.put('gea:' + me.sub, JSON.stringify({ email: me.email || '', name: me.name || '', at: Date.now(), code }));
            await env.IAM.delete('gek:' + code);
            return say({ ok: true });
          }
          if (!owner) return say({ error: 'owner only' }, 403);
          if (body.act === 'new') {
            const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8));
            const code = Array.from(r, (x) => A[x % A.length]).join('');
            await env.IAM.put('gek:' + code, JSON.stringify({ at: Date.now(), note: String(body.note || '').slice(0, 60) }), { expirationTtl: 7 * 86400 });
            return say({ code });
          }
          if (body.act === 'revoke') {
            const k = String(body.key || '');
            if (!/^(gea|gek):[\w-]{1,128}$/.test(k)) return say({ error: 'bad request' }, 400);
            await env.IAM.delete(k);
            return say({ ok: true });
          }
          if (body.act === 'list') {
            const out = { codes: [], people: [] };
            for (const [p, to] of [['gek:', out.codes], ['gea:', out.people]]) {
              const l = await env.IAM.list({ prefix: p, limit: 100 });
              for (const k of l.keys) { let v = {}; try { v = JSON.parse((await env.IAM.get(k.name)) || '{}'); } catch (e) {} to.push({ key: k.name, ...v }); }
            }
            return say(out);
          }
          return say({ error: 'bad request' }, 400);
        }
        const may = owner || (!!me && !!(await env.IAM.get('gea:' + me.sub)));
        if (!may) return say({ error: owner ? 'owner only' : (me ? 'no-access' : 'owner only') }, 403);
        if (url.searchParams.get('can') === '1') return say({ ok: true });
        const id = url.searchParams.get('id') || '';
        // ?w=<wallet address or wallet code>: whom that wallet voted for (gew:<address>, gewc:<code> → address)
        let wq = (url.searchParams.get('w') || '').trim().toLowerCase();
        if (/^\d{4,20}$/.test(wq)) wq = (await env.IAM.get('gewc:' + wq)) || '';
        const v = /^0x[0-9a-f]{40}$/.test(wq) ? await env.IAM.get('gew:' + wq)
          : /^(bnk|cgm)-[a-z0-9]{1,30}$/.test(id) ? await env.IAM.get('gev:' + id) : null;
        return say(v || { error: 'none' }, v ? 200 : 404);
      } catch (err) {
        return say({ error: String((err && err.message) || err) }, 502);
      }
    }
    if (url.pathname === '/visits') {
      const own = { ...JSON_HEADERS, 'cache-control': 'private, no-store' };
      try {
        if (!(await isOwner(request, env))) return new Response(JSON.stringify({ error: 'owner only' }), { status: 403, headers: own });
        if (!env.CF_ANALYTICS_TOKEN) return new Response(JSON.stringify({ error: 'no-token' }), { status: 503, headers: own });
        return new Response(JSON.stringify(await visits(env)), { headers: own });
      } catch (err) {
        return new Response(JSON.stringify({ error: String((err && err.message) || err) }), { status: 502, headers: own });
      }
    }
    if (url.pathname === '/yt') {
      try {
        return new Response(JSON.stringify(await ytRecent(env)), { headers: { ...JSON_HEADERS, 'cache-control': 'public, max-age=60' } });
      } catch (err) {
        return new Response(JSON.stringify({ error: String((err && err.message) || err), milestones: {} }), { status: 502, headers: JSON_HEADERS });
      }
    }
    if (url.pathname === '/stream') {
      const ids = [...new Set((url.searchParams.get('v') || '').split(','))]
        .filter((v) => /^[\w-]{11}$/.test(v)).slice(0, STREAM_MAX);
      const got = ids.length ? await streamStates(ids, env, true) : { streams: {} };
      const body = { checked: new Date().toISOString(), streams: got.streams };
      if (got.error) body.error = got.error;
      return new Response(JSON.stringify(body),
        { headers: { ...JSON_HEADERS, 'cache-control': `public, max-age=${STREAM_TTL_S / 2}` } });
    }
    if (url.pathname === '/timeline') {
      try {
        const body = await tlRecent(env);
        // a stand-in for the cron: if the walk has not run for a quarter of an hour, a visitor's request runs it
        // once (one at a time per data centre, by a short-lived mark in its cache)
        if (!body.checked || Date.now() - Date.parse(body.checked) > TL_STALE_MS) {
          const lock = 'https://live.state/tl-run';
          if (!(await readCache(lock))) { await writeCache(lock, { at: Date.now() }, 240); ctx.waitUntil(tlScan(env).catch(() => {})); }
        }
        return new Response(JSON.stringify(body), { headers: { ...JSON_HEADERS, 'cache-control': 'public, max-age=60' } });
      } catch (err) {
        return new Response(JSON.stringify({ error: String((err && err.message) || err), posts: [] }), { status: 502, headers: JSON_HEADERS });
      }
    }
    if (url.pathname === '/iam') {
      try {
        return new Response(JSON.stringify(await iamRecent(env)), { headers: { ...JSON_HEADERS, 'cache-control': 'public, max-age=60' } });
      } catch (err) {
        return new Response(JSON.stringify({ error: String((err && err.message) || err), members: {} }),
          { status: 502, headers: JSON_HEADERS });
      }
    }
    try {
      const saw = url.searchParams.get('debug') ? [] : null;
      const yt = await check(url.searchParams.get('force') === 'yt', env, saw, true);
      const body = {
        checked: new Date(yt.at).toISOString(),
        youtube: yt.live.map(({ seen, ...l }) => l),   // `seen` changes with every look, and the page redraws when the answer does
        source: 'worker',
      };
      if (saw) body.debug = { fresh: yt.fresh, failed: yt.failed || 0, saw };
      return new Response(JSON.stringify(body), { headers: JSON_HEADERS });
    } catch (err) {
      // The page falls back to the committed file, so say so plainly and stop.
      return new Response(JSON.stringify({ error: String((err && err.message) || err), youtube: [] }),
        { status: 502, headers: JSON_HEADERS });
    }
  },

  /* Every five minutes: a third of the members' iAM48 lists, every song
     video's view count, and in the evening (Thailand) a YouTube answer kept
     warm for the first visitor. Two minutes after, on its own cron: the iAM48 timeline. */
  async scheduled(event, env, ctx) {
    // the timeline walk has a cron of its own, so its requests have a budget of their own. Any
    // schedule but the main one is the walk's: after a change of schedule Cloudflare kept firing
    // the old one for over half an hour, under its old name
    if (event.cron === PUSH_CRON) { ctx.waitUntil(pushTick(env, event.scheduledTime).catch(() => {})); ctx.waitUntil(clipTick(env).catch((e) => console.log('clips', String(e)))); return; }
    if (event.cron === CHECK_CRON) { ctx.waitUntil(checkClock(env)); return; }
    if (event.cron === BACK_CRON) { ctx.waitUntil(backTick(env, event.scheduledTime).catch((e) => console.log('card back', String(e)))); return; }   // the cards' copies (cardback.js)
    if (event.cron !== MAIN_CRON) { ctx.waitUntil(tlScan(env).catch(() => {})); ctx.waitUntil(onlineTick(env).catch((e) => console.log('online tick', String(e)))); return; }   // and a look at how many are on the site (online.js)
    const at = new Date(event.scheduledTime);
    const h = at.getUTCHours();
    if (h >= 10 && h <= 16) ctx.waitUntil(check(true, env).catch(() => {}));
    ctx.waitUntil(iamLook(env, Math.floor(event.scheduledTime / 300000) % IAM_SLICES).catch(() => {}));
    ctx.waitUntil(ytCheck(env).catch(() => {}));
    ctx.waitUntil(campaignTick(env).catch(() => {}));
    ctx.waitUntil(statsTick(env, { account: CF_ACCOUNT, host: SITE_HOST, hits: HITS_DATASET, sql: hitsSql }).catch((e) => console.log('stats', String(e))));   // the days kept for good (stats.js)
    ctx.waitUntil(oldTick(env).catch((e) => console.log('card old', String(e))));
  },
};
