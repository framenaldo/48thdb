/* การ์ดเมมเบอร์ (the owner's word, 18 Dec 2026): packs to open, an album, trades and gifts between readers.
 *
 * The cards live here, not in the reader's own Firestore record, because a reader can write that record: anyone could
 * give themselves every Gold card, and with trades the fakes would reach other people. One Durable Object (CardBank,
 * binding CARDS) keeps every album and does every swap, one request at a time, so a trade never leaves one side with
 * both cards. Readers are known by a hash of their Firebase uid (the sign-in token is checked in cardsRoute); no name,
 * full e-mail or uid is kept, and nothing here can tell anyone who owns which card. Nothing costs money.
 *
 * Against spare accounts made to farm cards (the owner, 27 Dec 2026): a pack is opened, and a gift pack taken, only by an account with a
 * settled account (`x-ev`, `settled`: a verified e-mail, Google, or made before the sign-up verified them; else error `verify`, which the page never
 * gets to, for such an account is not signed in there). A new account may swap and give at once (the owner, the same day).
 * One mailbox is one reader: a.b@gmail.com, ab+1@gmail.com and ab@gmail.com are the same box (`mailOf`), and only the first account that opens
 * a pack with it goes on opening them (`box:<hash>`; else error `same-box`). Accounts whose addresses only look alike (fan01, fan02) may be
 * different people: they are listed for the owner (GET /cards/alike), and past the first two of a name they are held (gate.js, the owner,
 * 29 Dec 2026, with which mail services may play). Kept under `em:`: two hashes and the address with its middle hidden, never the address.
 * Cards given for nothing are counted between two accounts (`gv:<who got>:<who gave>`, how many of each finish and when last), since that is what
 * a spare account is for: the owner sees who gathers cards from others and never gives any back (GET /cards/gave). Nobody is stopped by it,
 * and a count is dropped 120 days after the last card. What the owner gives, or is given, is not counted.
 * An account takes GET_FREE cards for nothing a week, a new week every Saturday (the owner, 27 Dec 2026, when more than thirty accounts had given
 * one over 150 cards in an evening; `u.fr`, `freeOf`). Past them there is nothing more for free till Saturday and the page says to swap instead
 * (their word, 28 Dec 2026; for a day a card more could be had for one of the reader's own put back in the lot, and readers thought their friend
 * got it). A link is taken whole or not at all. Swaps and the owner's own gifts are outside it. The owner may also take such cards back (POST
 * /cards/gave/back, `freeCards`): they leave the album for the lot they came from, under the numbers they had.
 *
 * The sets and the members' facts come from the site's own data/cards.json (scripts/make-cards-data.mjs).
 * A card is "<set>:<member id>:<finish>", the finish c (Common), h (Holo) or g (Gold); only the finish is rare.
 *
 * Every set is a lot with a fixed print run, the same number of each member (the owner, 24 Dec 2026). How many is the
 * owner's own knowledge: it is never written in this public repo, a commit message or data/cards.json, and never sent to
 * anyone else. The owner types it on the cards page (POST /cards/lot); it is kept in storage under `lots`, and a set with
 * none there is not open yet. Once typed in it is released and never changes (the owner, 26 Dec 2026). Packs draw from
 * what is left in all the open lots together, and when a lot is gone it is sold out for good. `lot:<set>` in storage counts how many of
 * each have been given out. Each card also has its number (`u.s`), sent to no page: the owner wants none on the cards,
 * and a number not kept could never be worked out later.
 *
 * Packs:
 *   wk   five cards, one pack a week (from Saturday, Thai time; the owner, 27 Dec 2026, Monday before)
 *   dy   one card a day, Monday to Friday, in place of the week's pack (the owner, 30 Dec 2026): whichever of the two is opened first is that week's, and the other
 *        stays shut till Saturday. The same five cards in all, so nothing more leaves the lots; a day not opened is gone. `u.dy` = { w: its Saturday, d: the last day }
 *   ck   one card, Holo or Gold while there are any, one a day for a check-in by photo, however many events that day; an
 *        event of several days gives one each day (checkin.js keeps ckd:<uid>:<day> in KV IAM, and ck:<event>:<uid> with
 *        the time of the latest)
 *   cat  one card, Holo and Gold likelier, every five days, for five days with all the cat's bars at 85 or more, in all and not in a row: a day
 *        missed takes nothing away (the owner, 31 Dec 2026; five running before). A day is used once: `u.catTo`, the last one used, goes to the page (told by
 *        the page: the cat lives on the reader's device, so this one can be fibbed; at most one in five days, which is why
 *        it is allowed)
 *   ch   one card for the daily challenge passed: the quiz (5 of 5; 10 until the owner's word, 1 Jan 2027), on Mondays the photo game (3 in a row; 5 until the owner's word, 30 Dec 2026), on Wednesdays
 *        the shadow game (5 in a row, 2 from 6 Jan 2027: `shadowN`; the owner, 29 and 30 Dec 2026), on Thursdays the ordering game (2 of 2). Each reader has questions of their own, one try a day, answers checked and timed here.
 *
 *   gift one card or five, from a link the owner made (the owner, 27 Dec 2026): drawn as a weekly pack's are, from the same lots
 *
 * Center (the owner, 27 Dec 2026), a level above Gold: the song's own centre, for the sets that name one (`x` in data/cards.json). The owner releases it set
 * by set and types how many (POST /cards/ctr, kept under `ctr`, once and for good; as secret as a lot's figures). Any pack but a badge's may hold one: as
 * likely as any card in the heap, and never likelier than X_TOP, so a heap run low does not give them all away. They are not counted in what is left.
 *
 * Badges (the owner, 27 Dec 2026; what each asks for: badges.js, shared with the page). `u.bg` has every badge ever earned: 1, or 2 once it has counted
 * towards a pack, and none is ever taken back, though its cards go. A pack of one card (kind `bd`, never a Center) for every EVERY badges counted; `u.bk` is how
 * many have been opened. A card stands for one reader's packs only: as a badge counts, its cards are marked with the reader (`u.mk`), the mark goes along when
 * a card changes hands, and a badge that stands on somebody else's marked cards is earned but counts for no pack. So the same few cards sent round
 * friends bring nobody free packs.
 *
 *   GET  /cards/me                         -> { album, packs, offers, today, lot?, gifts? }   (lot, gifts: to the owner only)
 *   POST /cards/open     { kind, d?, e?, days? } -> { cards:[{ k }], album, packs, badges, lot? }     (o: the reader's oshi, for two of the secret badges)
 *   POST /cards/lot      { id, g, h, c }   -> { lot }     (the owner: how many of each member, once and for good; id '*' is every set not released yet)
 *   POST /cards/ctr      { ids, n }        -> { n, lot, packs }     (the owner: the Center cards of these sets, n of each, once and for good)
 *   POST /cards/lock     { k, on }        -> { packs }     (a card of theirs locked, or let go: one of it always stays, whatever they swap or give)
 *   POST /cards/return   { k, n? }         -> { album, lot, packs, n }     (the owner only: cards of their own put back in the lot they came from)
 *   GET  /cards/alike                      -> { groups:[[{ a, m, t, n, c, st }]], seen, held, gate:{ on, n, open, maybe, doms } }     (the owner: addresses that look
 *        alike; n: packs opened, c: cards held, st: 'hold' or 'ok'. gate: whether it is on, and how many accounts are at a mail service it does not know)
 *   POST /cards/alike { mail } -> { m, me, short, l:[as above], hand }     (the owner asks after one address: whether it has been here, every account of the same letters, and those
 *        that are probably the same person's, as in /same. The address goes no further than this file's door: the bank gets its hashes, and keeps none of it)
 *   POST /cards/gate      { no, yes, ok, all } -> as /alike     (the owner: the mail services held, those looked at and left, those let play though on the public list, and whether one never seen is held; gate.list has each, `s` as standOf)          POST /cards/hold { ids, ok } -> as /alike     (the owner: held, or let through)
 *   POST /cards/hold/see  { ids }          -> { n, sum, c, to:[{ m, n }] }     (the owner: what these hold, and to whom they gave cards for nothing)
 *   POST /cards/hold/back { ids, sum }     -> { n, lot, ...as /alike }     (the owner: every card these hold back in its lot, and the accounts held)
 *   GET  /cards/same                       -> { from, groups:[{ dev, ip, name, odd, to:[{ m, n }], l:[as in alike] }] }     (the owner: accounts that are probably one person's, and why)
 *        An account that is stopped has `hold` in /me ('name', 'mail', or 'many' when the owner held it) and gets error `hold` with `why` for what gate.js shuts
 *   GET  /cards/gave                       -> { to:[{ a, m, n, sum, by, can, from:[{ m, n, g, h, c, back, like, at }] }], pairs }     (the owner: cards given
 *        one way; a: which account, for the next line; by: how many accounts gave, of which 30 are listed; can: how many can be taken back)
 *   POST /cards/gave/back { a, sum }       -> { n, lot }     (the owner: those cards back in the lot; sum: what the page showed, so nothing is taken twice)
 *   GET  /cards/sets -> { sets }         which sets are out, signed out too; never how many
 *   GET  /cards/left?v= -> { v, lot?, acts? }                             (the owner: the lots as they stand now, and the clips; only when something moved since `v`)
 *   POST /cards/lot/more { lot, ids, g, h, c, made } -> { n, lot }         (the owner: the next lot, for the sets and the levels chosen, up to a lot's ceiling)
 *   POST /cards/box { side:'l'|'r' }     -> { win, packs }                (once a day, Monday to Friday: a pack is in one of the two)
 *     with `at` (ms) and `key` (any word, new for each one set), /cards/lot/more and /cards/ctr set it for then instead: -> { n, sch }; POST /cards/lot/off { id } -> { sch } calls one off (the owner, 1 Jan 2027)
 *   POST /cards/lot/rest { ids, till } -> { lot }          (the owner: packs leave these sets alone till then, 0 for as long as they like; `till` null: draw from them again)
 *   POST /cards/lot/more { even:true, only?:'c'|'h', amt?, ids, made } -> { n, lot }          (the owner: one lot's worth of each of these sets, all levels at once: what is still to go
 *        out of the lot under way, the rest off the next. In one write, so no pack is ever drawn between the two)
 *   POST /cards/gift/new { n, each, days, name? } -> { code, gifts }     (the owner: a link that hands out n packs of 1 or 5 cards, one an account)
 *   GET  /cards/gift?c=<code>              -> { name, each, st }     (st: ok, out, ended, or had: this account has taken its pack)
 *   POST /cards/gift/take { c }            -> { packs }     (the pack waits in the reader's own list; opened with kind 'gift')
 *        with { ny: '<look>' } the link opens a New Year box whose hours are over, for those who missed it (the owner, 1 Jan 2027): one card of that look,
 *        POST /cards/ny { id, c }. Inside the owner's number for a box, and one a box for each account all the same. GET says { ny }, and `k` once had
 *   POST /cards/gift/end  { c }            -> { gifts }     (the owner: nobody more can take one; packs taken stay)
 *   GET  /cards/me also has                -> { acts:[{ c, name, how, from, exp, open, mine:{ st, at, why, k, nw } }] }     (activities: a dance clip and the like; the owner, 28 Dec 2026)
 *   POST /cards/act/new  { name, how, from, days } -> { acts }     (the owner)      POST /cards/act/end { c } -> { acts }     (the owner: no more clips; those sent can still be looked at)
 *   POST /cards/act/edit { c, name, how, from, to? } -> { acts }     (the owner: its words and its last day, `to`, a Thai day that counts to its end; what was sent and answered stays as it is)
 *   POST /cards/act/send { c, url }        -> { acts }     (a link to a public clip; one an account, changed while it waits, sent again when turned down)
 *   POST /cards/act/seen { c }             -> { acts }     (the answer has been read)
 *   GET  /cards/act/list?c=                -> { list:[{ a, m, at, st, url, n?, why, k, twin }], stock:{ g, h }, ask }     (the owner: what was sent, and how many Gold and Holo there are to give; n: the
 *        channel, when it is known; ask: how many short links, of every activity, have yet to be followed)
 *   POST /cards/act/names { c }            -> { list, ask }     (the owner: some of those are followed now)
 *   POST /cards/act/find { url }           -> { hits:[{ c, name, a, m, at, st, url, n?, why, k, past? }], n, read, left }     (the owner: has this clip been sent, to any activity; read: whether the link
 *        said which clip it is; left: how many links sent do not; past: a clip turned down, another sent since)
 *   POST /cards/act/judge { c, a, at, ok, why? } -> { k?, list, stock, lot }     (the owner: passed, and a card is drawn for it, or turned down and why)
 *   POST /cards/ch/start                   -> { type, n, i, q, limit }
 *   POST /cards/ch/answer { a }            -> { ok, i, next?, passed?, right? }
 *   GET  /cards/ch/sum                     -> { type, day, n, pass, list }     (today's, once it is done)
 *   GET  /cards/img?t=<token>              -> a photo for the photo game, by a token that does not name her
 *   POST /cards/trade/new  { give:[k], want:[k], any? } -> { code }     (any: a finish: whichever of theirs the
 *        other reader picks, `payOf` of them; neither want nor any: a gift, of any cards and as many as one likes). What may be swapped for what is `fair` below; else error `rule`
 *   GET  /cards/trade?c=<code>             -> { give, want, any, mine, can, exp }
 *        (a gift: free, how many more may be taken for nothing this week)
 *   POST /cards/trade/accept { c, pay? }   -> { ok, album }     (pay: the cards picked, when the offer asks for any)
 *   POST /cards/trade/cancel { c }         -> { ok }
 *   GET  /cards/plan                       -> { w, wn, day, wait, from }     (the owner, to know how much to let out: w readers open the week's pack, wn of them
 *        have this week's; day: cards a day from every other pack; wait: gift cards not opened yet; from: since when `day` is counted. Counts only, of nobody)
 *   GET  /cards/find?k=<card>              -> { out, held, miss:[{ k, n }], twice, card? }     (the owner, when a reader says a card is lost: every card given
 *        out counted against the albums; `card`: who holds this one, whose open offers it is in, what is noted of it given for nothing. Only reads)
 */

const SITE = 'https://48thdb.com';
// A copy of data/cards.json, built into the Worker: used only when the site's own copy can't be read (the preview link,
// or before the cards reach 48thdb.com). The site's copy wins whenever it is there, so new sets need no Worker deploy.
import { bankJob, backRoute, backOk } from './cardback.js';
import BUILT from '../data/cards.json';
import { picture, words } from './cardog.js';
import { dealQuiz, dealPhoto, dealShadow, dealOrder } from './quiz.js';
import { badges, tally, uses, EVERY } from '../badges.js';
import { ACT_HOSTS, clipOf, followAll, short } from './clips.js';
import { unseal } from './seal.js';
import { did } from './stats.js';
import { NOTED, SHUT, domOf, freed, gateOf, hands, known, netOf, noteIn, odd, shutTo, standOf, THROW_URL, thrown } from './gate.js';
const DAY = 86400e3, TRADE_TTL = 7 * DAY, CAT_EVERY = 5, GIFT_MAX = 1000, GIFT_KEEP = 30;
const GAVE_KEEP = 120 * DAY, GAVE_MIN = 3;   // one-way giving is shown to the owner from three cards on, or any at all between addresses that look alike
/* activities: where a clip may be, so what the owner opens is never just any address */
const ACT_KEEP = 20, ACT_SHOW = 30 * DAY, CLIP_ASK = 18, CLIP_TRY = 4;   // short links followed at a time, and how often one that does not open is tried, a day apart
const clipUrl = (t) => { try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); if (!/^https?:$/.test(u.protocol) || u.username || u.port || !ACT_HOSTS.test(u.hostname) || u.pathname.length < 2) return '';
  u.protocol = 'https:'; u.hash = ''; for (const k of [...u.searchParams.keys()]) if (/^(utm_|si$|igsh|igshid|fbclid|_r$|_t$|s$|t$|feature$|mibextid|is_from|sender_)/.test(k)) u.searchParams.delete(k); return u.href.length > 300 ? '' : u.href; } catch (e) { return ''; } };
const line = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
const GET_FREE = 10;   // a week, and so in one link (the page has it too)
const LOCKS = 500;   // cards one reader may keep locked
const LOG_MAX = 500, ended = (t, o, at) => ({ t, c: o.c, out: o.give, ...(o.want.length ? { in: o.want } : {}), ...(o.any ? { any: o.any } : {}), at });
/* cards are given to a friend many at once and with no limit on sending (the owner, 27 Dec 2026, from a reader's wish), and swaps are made and taken as often
   as one likes (the owner, 28 Dec 2026; five open, ten made and ten taken a day before, and calling one off did not give it back): fifty open at a
   time, gifts and swaps apart, is only what the storage bears */
const GIVE_MAX = 500, GIVE_OPEN = 50, isGift = (t) => !t.want.length && !t.any;
const weekOf = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 1) % 7));   // its Saturday
const hadWeek = (u, day) => u.wk === weekOf(day) || (u.wk === '2026-12-21' && weekOf(day) === '2026-12-26');   // the first packs, opened on 26 and 27 Dec, were noted under that week's Monday
const byDay = (u, day) => !!u.dy && u.dy.w === weekOf(day);   // this week is taken a card a day
/* the hour the week's pack opens on its Saturday (the owner, 2 Jan 2027; 00:00 till then): `wko` holds [{ w, m, one? }], minutes after midnight from the week `w` on, or for that
   week alone. An hour is never changed for a pack that is open already, so nobody is shut out of one they were offered */
const wkOpen = (l, w) => Date.parse(w + 'T00:00:00+07:00') + (l.find((r) => r.one && r.w === w) || l.filter((r) => !r.one && r.w <= w).pop() || { m: 0 }).m * 6e4;
const wkNext = (l) => { const w = weekOf(thDay()); return Date.now() < wkOpen(l, w) ? w : addDays(w, 7); };   // the first Saturday whose pack has not opened yet
const wkSet = (l, w, m, one) => [...l.filter((r) => !r.one && r.w < w).slice(-1), ...l.filter((r) => r.one && r.w === addDays(w, -7)) /* the week now open stays as it is */, ...(one ? [...l.filter((r) => !r.one && r.w === w), { w, m, one: 1 }] : [{ w, m }])];
const daySt = (u, day) => { const wd = new Date(day + 'T00:00:00Z').getUTCDay(); return hadWeek(u, day) ? 'week' : wd < 1 || wd > 5 ? 'off' : byDay(u, day) && u.dy.d === day ? 'opened' : 'ready'; };
const OPENED = Date.parse('2026-12-26T18:00:00+07:00'), USE_KEEP = 60;   // when the first packs could be opened; how many days of the cards used a day are kept (`use`)
const MORE_MAX = 3;   // lots' worth let out at one press, at most (MORE_MAX in cardpack.js: change both)
const SCH_MAX = 20, SCH_KEEP = 10, SCH_FAR = 60 * 864e5, SCH_LATE = 30 * 6e4;   // lots set for later: how many at once, how many done are remembered, how far ahead, and how late one may still go out
const NONE = { g: 0, h: 0, c: 0 }, sum3 = (o) => o.g + o.h + o.c;
const thDay = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
const thWeekday = (ms = Date.now()) => new Date(ms + 7 * 3600e3).getUTCDay();
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/* a day of the calendar, and the last of the cat's days a pack has used ('' for none yet) */
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && addDays(d, 0) === d, catUsed = (u) => u.catTo || u.cat || '';
/* The rule for swaps (the owner's word, 26 Dec 2026): like for like, one for one; three of a finish for one of the finish above it.
   Any cards can be given away, whatever their finish and however many (the owner, 27 Dec 2026; before, only a Common could, so that a Holo or a Gold was not sold by a gift link). */
const FOR = 3, ABOVE = { c: 'h', h: 'g', g: 'x' }, BELOW = { x: 'g', g: 'h', h: 'c' }, fin = (k) => k.slice(-1);
/* an offer that asks for no card by name (`any`, a finish): how many the other reader puts up, of their own choosing. One of the same finish
   (the owner, 26 Dec 2026), or of the one above for three; three of the one below for one. 0: not a fair swap */
const payOf = (give, any) => { const f = fin(give[0]), n = give.length; return any === f ? +(n === 1) : BELOW[f] === any ? (n === 1 ? FOR : 0) : ABOVE[f] === any ? +(n === FOR) : 0; };
function fair(give, want, any) {
  if (!want.length && !any) return give.length <= GIVE_MAX;
  const f = fin(give[0]);
  if (give.some((k) => fin(k) !== f)) return false;
  if (any) return !want.length && payOf(give, any) > 0;
  if (want.length !== 1) return false;
  return fin(want[0]) === f ? give.length === 1 : ABOVE[f] === fin(want[0]) && give.length === FOR;
}
/* the New Year cards (the owner, 31 Dec 2026), four looks, `n`: off the ladder of levels, so one is swapped for another New Year card, one for one (`fair` and
   `payOf` say so by themselves, since `n` stands in neither ABOVE nor BELOW). They are `D.ny`, never in `D.series`: no song set, badge, quiz or daily pack knows of them.
   Each look is a gift box everyone may open once, for its own hours of 1 January, `from` to `to` (CARD_NY in index.html), by this clock and never the reader's */
const cnt = (x) => x.g + x.h + x.c + (x.x || 0) + (x.n || 0), nyOf = (D) => D.ny || [], anySet = (D, id) => D.series.find((s) => s.id === id) || nyOf(D).find((s) => s.id === id);
/* the owner's number for a box, sealed: nobody can read it here (seal.js) */
const NY_CAP = 'BGRj5Zd9hgYDo1RmSa43JNaBN8VoRDrJP0brvWZKjsjs-zG7zvqAXp6UxfIquEA1rHd3SFoTTFLd-iFMZLFcaSw.yOj_Ko-ciGf6_kSM.uTtBqaZV_fq4sX9VZL5KX1XnD01038Co2wsLsA';
const nyOpen = (s, now = Date.now()) => now >= Date.parse(s.from), nyOver = (s, now = Date.now()) => now > Date.parse(s.to), NY_LATE = 3 * 60e3;   // who pressed in time and was kept waiting in the crowd is not turned away: so long after a box has shut on the page, the bank still takes it
const KEY = /^[a-z][a-z0-9-]{0,31}:[a-z]+-[\w-]{1,40}:[chgxn]$/;
const M_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

/* a small seeded generator, so a day's questions are the same for everyone */
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, r) => a[Math.floor(r() * a.length)];
/* a plain throw of the dice, for the order of the choices in a reader's own game */
const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const code8 = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

/* ---------- the daily challenge ---------- */
const CH = {
  quiz: { limit: 10 },   // five questions, all right (`dealQuiz`); ten of 12 seconds until the owner's word, 1 Jan 2027
  photo: { n: 5, limit: 15, need: 5 },
  order: { n: 2, limit: 25, need: 2 },   // 45 seconds until the owner's word, 31 Dec 2026
  shadow: { limit: 15, rest: 1.2 },   // `rest`: the page shows her in colour this long before the next question, and it is not counted
};
/* the seconds a question has. A game keeps those it began with (`lim`), so a change of them reaches nobody half-way; one with none noted was begun before 31 Dec 2026 */
const limOf = (ch) => ch.lim || (ch.type === 'order' ? 45 : CH[ch.type].limit);
export const chType = (ms = Date.now()) => ({ 1: 'photo', 3: 'shadow', 4: 'order' }[thWeekday(ms)] || 'quiz');

/* These three made a day's questions from the day alone, with nothing remembered. Kept only for a game begun before quiz.js took over (27 Dec 2026),
   so it ends and is gone over on the questions it began with; they can go once that day is past. */
export function quizQuestions(D, day) {
  const r = rng('quiz:' + day), ids = Object.keys(D.members), M = D.members, out = [], used = new Set();
  const name = (id) => M[id].n;
  const four = (good, pool, key) => {      // the answer and three others that differ from it and from each other
    const others = shuffle(pool.filter((x) => key(x) !== key(good)), r), seen = new Set([key(good)]), pickd = [];
    for (const o of others) { if (seen.has(key(o))) continue; seen.add(key(o)); pickd.push(o); if (pickd.length === 3) break; }
    return pickd.length === 3 ? [good, ...pickd] : null;
  };
  const makers = [
    () => { const id = pick(ids, r), m = M[id]; if (!m.gen) return null;
      const gens = [...new Set(ids.filter((x) => M[x].g === m.g).map((x) => M[x].gen).filter(Boolean))];
      const o = four(m.gen, gens.length >= 4 ? gens : [...gens, ...[1, 2, 3, 4, 5, 6, 7]], (x) => x); if (!o) return null;
      return { q: `${name(id)} เป็นสมาชิกรุ่นที่เท่าไร?`, qEn: `Which generation is ${name(id)} in?`, opts: o.map((g) => ({ t: `รุ่น ${g}`, tEn: `Gen ${g}` })), id, kd: 'gen' }; },
    () => { const id = pick(ids.filter((x) => M[x].bd), r), m = M[id], md = m.bd.slice(5);
      const o = four(id, ids.filter((x) => M[x].bd), (x) => M[x].bd.slice(5)); if (!o) return null;
      const [mm, dd] = md.split('-').map(Number);
      return { q: `ใครเกิดวันที่ ${dd} ${M_TH[mm - 1]}?`, qEn: `Whose birthday is ${dd}/${mm}?`, opts: o.map((x) => ({ m: x })), id, kd: 'bd' }; },
    () => { const id = pick(ids.filter((x) => M[x].home), r), m = M[id];
      const homes = [...new Set(ids.map((x) => M[x].home).filter(Boolean))];
      const o = four(m.home, homes, (x) => x); if (!o) return null;
      return { q: `${name(id)} มาจากจังหวัดอะไร?`, qEn: `Which province is ${name(id)} from?`, opts: o.map((h) => ({ t: h })), id, kd: 'home' }; },
    () => { if (!D.centres.length) return null; const c = pick(D.centres, r), good = pick(c.ids, r);
      const o = four(good, ids.filter((x) => !c.ids.includes(x)).concat([good]), (x) => x); if (!o) return null;
      return { q: `ใครเป็นเซ็นเตอร์เพลง ${c.song}?`, qEn: `Who was centre of ${c.song}?`, opts: o.map((x) => ({ m: x })), id: 'c:' + c.song, kd: 'centre' }; },
    () => { const pool = shuffle(ids.filter((x) => M[x].h), r).slice(0, 12), hs = new Set(), four4 = [];
      for (const x of pool) { if ([...hs].some((h) => Math.abs(h - M[x].h) < 2)) continue; hs.add(M[x].h); four4.push(x); if (four4.length === 4) break; }
      if (four4.length < 4) return null; const good = four4.reduce((a, b) => (M[b].h > M[a].h ? b : a));
      return { q: 'ใครสูงที่สุดในสี่คนนี้?', qEn: 'Who is the tallest of these four?', opts: [good, ...four4.filter((x) => x !== good)].map((x) => ({ m: x })), id: 'h:' + four4.sort().join(), kd: 'h' }; },
    () => { const pool = shuffle(ids.filter((x) => M[x].bd), r).slice(0, 12), seen = new Set(), four4 = [];
      for (const x of pool) { if (seen.has(M[x].bd)) continue; seen.add(M[x].bd); four4.push(x); if (four4.length === 4) break; }
      if (four4.length < 4) return null; const good = four4.reduce((a, b) => (M[b].bd < M[a].bd ? b : a));
      return { q: 'ใครอายุมากที่สุดในสี่คนนี้?', qEn: 'Who is the oldest of these four?', opts: [good, ...four4.filter((x) => x !== good)].map((x) => ({ m: x })), id: 'a:' + four4.sort().join(), kd: 'a' }; },
  ];
  for (let tries = 0; out.length < 10 && tries < 400; tries++) {
    const q = makers[out.length % makers.length]() || makers[Math.floor(r() * makers.length)]();
    if (!q || used.has(q.q)) continue;
    used.add(q.q); out.push(q);       // the first option is the answer; each reader gets them in an order of their own
  }
  return out;
}

export function photoQuestions(D, day) {
  const r = rng('photo:' + day), ids = Object.keys(D.members), out = [];
  for (const id of shuffle(ids, r).slice(0, CH.photo.n)) {
    const others = shuffle(ids.filter((x) => x !== id && D.members[x].g === D.members[id].g), r).slice(0, 3);
    out.push({ q: 'นี่คือใคร?', qEn: 'Who is this?', photo: id, opts: [id, ...others].map((x) => ({ t: D.members[x].n, th: D.members[x].th })),
      zoom: { x: .3 + r() * .4, y: .2 + r() * .3 } });
  }
  return out;
}

export function orderQuestions(D, day) {
  const r = rng('order:' + day), ids = Object.keys(D.members), M = D.members, out = [];
  const kinds = [
    { q: 'เรียงจากอายุมากที่สุดไปน้อยที่สุด', qEn: 'From the oldest to the youngest', val: (x) => M[x].bd, ok: (x) => !!M[x].bd, asc: true, gap: 0 },
    { q: 'เรียงจากสูงที่สุดไปเตี้ยที่สุด', qEn: 'From the tallest to the shortest', val: (x) => M[x].h, ok: (x) => !!M[x].h, asc: false, gap: 2 },
  ];
  for (const k of kinds) {
    const six = [], vals = [];
    for (const x of shuffle(ids.filter(k.ok), r)) {
      const v = k.val(x);
      if (vals.some((w) => (k.gap ? Math.abs(w - v) < k.gap : w === v))) continue;
      six.push(x); vals.push(v); if (six.length === 6) break;
    }
    const right = [...six].sort((a, b) => (k.val(a) < k.val(b) ? -1 : 1) * (k.asc ? 1 : -1));
    out.push({ q: k.q, qEn: k.qEn, items: shuffle(six, r), right });
  }
  return out;
}

/* what the reader is shown of a question: never the answer */
function showQ(type, q, order, imgToken) {
  if (type === 'order') return { q: q.q, qEn: q.qEn, items: q.items };
  const o = order.map((i) => q.opts[i]);
  if (type === 'shadow') return { q: q.q, qEn: q.qEn, img: imgToken, ...(q.opts[0].m ? { from: q.from } : {}), opts: o };   // the song is not told when the answers are names (the owner, 30 Dec 2026); the summary says it
  return type === 'photo' ? { q: q.q, qEn: q.qEn, img: imgToken, zoom: q.zoom, opts: o } : { q: q.q, qEn: q.qEn, opts: o };
}

/* the day's answers gone over once it is done (the owner, 27 Dec 2026): each question the reader got to, what they said, what was right and how
   long they took. Kept with the reader till the next day's challenge; never sent while they are still playing */
const chOld = (type, D, day) => (type === 'photo' ? photoQuestions : type === 'order' ? orderQuestions : quizQuestions)(D, day);
function summary(c, D, qs) {
  if (!c || !c.log || c.st === 'playing') return null;
  return { type: c.type, day: c.day, n: qs.length, limit: limOf(c), pass: c.st !== 'failed', list: c.log.map(([a, ms, ok, late], i) => { const q = qs[i], o = c.orders[i], e = { q: q.q, qEn: q.qEn, a, ms, ok: !!ok, late: !!late };
    if (c.type === 'order') return { ...e, kd: i ? 'h' : 'a', right: q.right };
    return { ...e, kd: q.kd || 'photo', ...(q.from ? { from: q.from } : {}), who: q.photo || q.who || (/^(gen|home)$/.test(q.kd) ? q.id : ''), opts: o.map((x) => q.opts[x]), right: o.indexOf(0) }; }) };
}

/* the days a reader checked in on, kept with their cards: `cd` { day: event }, `cs` the stamps already looked up (0, or when one with no proof was first asked about: a check-in takes up to a
   minute to be read everywhere, so it is looked for again for a quarter of an hour), `ca` the day it was last looked up: once a day all the same, in case a check-in could not be told here
   (`ckTell`, which an event of several days needs: its stamp is the same one). `ask`: somebody has to look first */
const ckKnown = (u, ids, got, day) => {
  const now = Date.now(), from = addDays(day, -119);
  if (!got) { if (!u.cs || u.ca !== day || ids.some((e) => !(e in u.cs) || (u.cs[e] && now - u.cs[e] < 9e5))) return { ask: 1 }; }
  else { const has = new Set(got.got), cs = u.cs || {}; u.cs = Object.fromEntries([...Object.entries(cs).filter(([e]) => !ids.includes(e)), ...ids.map((e) => [e, has.has(e) ? 0 : cs[e] || now])].slice(-80)); u.cd = { ...u.cd, ...got.days }; u.ca = day; }
  u.cd = Object.fromEntries(Object.entries(u.cd || {}).filter(([d]) => d >= from)); const ok = Object.keys(u.cd).sort().map((d) => ({ d, e: u.cd[d] }));
  return { ok, evs: [...new Set([...ok.map((x) => x.e), ...(got ? got.got : [])].filter((e) => EV.test(e)))].slice(0, 60) };
};

/* ---------- the bank ---------- */
/* a link that hands out packs: taken to the last one, closed or past its day, or still open */
const giftSt = (g, h) => (h && g.got.includes(h) ? 'had' : g.got.length >= g.n ? 'out' : g.end || g.exp < Date.now() ? 'ended' : 'ok');
/* a check-in's card: any level, a Gold hard to come by (the owner, 26 Dec 2026; only Holo or Gold before) */
const CK_ODDS = { c: 60, h: 38, g: 2 }, X_TOP = .01, CROWD = 40;
export class CardBank {
  constructor(state, env) { this.state = state; this.env = env || {}; this.data = null; this.dataAt = 0; this.boot = crypto.randomUUID().slice(0, 8); this.moves = 0; this.sum = null; }
  /* how the lots stand, by a stamp that changes with every card out or back: the owner's page asks every few seconds and is sent the figures only when they moved */
  async leftNow(D) {
    const v = `${this.boot}.${this.moves}.${this.nyN || 0}`;
    if (!this.sum || this.sum.v !== v) this.sum = { v, lot: await this.lotSum(D), sch: await this.sched(), ny: await this.nySum(D), pick: await this.picks(thDay()) };
    return this.sum;
  }

  async site() {
    if (this.data && Date.now() - this.dataAt < 3600e3) return this.data;
    try {
      const r = await fetch(`${SITE}/data/cards.json?at=${Date.now()}`);   // the file as it is now: one bank asks once an hour, and an edge's old copy once hid a new set of cards
      if (r.ok) { this.data = await r.json(); this.dataAt = Date.now(); }
    } catch (e) { /* keep the last copy */ }
    if (!this.data) { this.data = BUILT; this.dataAt = Date.now() - 3000e3; }   // try the site again in ten minutes
    return this.data;
  }

  /* `m:` and `o:`, not the `u:` and `t:` of the first server part (18 Dec 2026, one "Series 01" drawn by odds): what was drawn from that before the
     cards opened is left where it lies and counts for nothing */
  async user(h) { return (await this.state.storage.get('m:' + h)) || { c: {}, s: {}, ck: [], n: 0 }; }
  async saveUser(h, u) { await this.state.storage.put('m:' + h, u); }

  /* the owner's account, noted when they look: what they give is outside the week's limit */
  async isOwner(h) { return h === await this.state.storage.get('own'); }
  /* gate.js: an account is noted when it comes, so the owner can be shown names that are alike. Nobody is held by a name (the owner, 30 Dec 2026) */
  async seen(h, m, s, g, b) {
    const st = this.state.storage, was = await st.get('em:' + h);
    b = b || (was && was.b) || ''; if (!was || was.m !== m || was.s !== s || was.g !== g || (was.b || '') !== b) await st.put('em:' + h, { m, s, t: was ? was.t : Date.now(), g, ...(b ? { b } : {}) });
  }
  async putAll(o) { const l = Object.entries(o); for (let i = 0; i < l.length; i += 100) await this.state.storage.put(Object.fromEntries(l.slice(i, i + 100))); }
  async stopped(h, far) {
    const st = this.state.storage, x = await st.get('hold:' + h); if (x) return x.ok ? '' : x.by ? 'many' : 'name';
    if (!far) return ''; const set = await st.get('gate'), at = standOf(set, far); if (at === 'ok') return ''; if (at === 'own' || at === 'all') return 'mail';
    return (await this.throwAway([far])).of[far] ? 'mail' : '';
  }
  /* probably one person (gate.js): what is noted, and what the owner is shown of it */
  async salted(s) { const st = this.state.storage; let x = await st.get('ntsalt'); if (!x) { x = { s: crypto.randomUUID(), at: Date.now() }; await st.put('ntsalt', x); }
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x.s + ':' + s)))].slice(0, 9).map((y) => y.toString(16).padStart(2, '0')).join(''); }
  async note(h, dev, net) {
    const st = this.state.storage, d = /^[a-z0-9]{12,24}$/.test(String(dev || '')) ? await this.salted('d:' + dev) : '', n = net ? await this.salted('n:' + net) : ''; if (!d && !n) return;
    const x = noteIn(await st.get('nt:' + h), d, n, Date.now()); if (x) await st.put('nt:' + h, x);
  }
  /* four times a day, with the copies: nothing noted outlives its 14 days, though the reader never comes back */
  async forget() {
    const st = this.state.storage, now = Date.now();
    for (const [k, was] of await st.list({ prefix: 'nt:' })) { const x = noteIn(was, '', '', now); if (!x) continue; if (Object.keys(x).length) await st.put(k, x); else await st.delete(k); }
    /* and what the list of throw-away mail says now: one new on it is shut from here on, one that has left it plays again */
    const t = await this.throwList(), ds = new Set([...await st.list({ prefix: 'em:' })].filter(([, x]) => odd(x)).map(([, x]) => domOf(x.m))), had = [...await st.list({ prefix: 'tw:' })].map(([k]) => k); if (!t) return;
    for (const k of had) if (!ds.has(k.slice(3))) await st.delete(k);
    const got = thrown(t, [...ds]); await this.putAll(Object.fromEntries([...ds].map((d) => ['tw:' + d, { v: got[d], at: now }])));
  }
  /* are these one person (the owner, 2 Jan 2027, who could not tell from the names)? Of the accounts asked about: the most on one device, the most on one network within a
     quarter of an hour of each other, the most in one mailbox, the most come on one day, and the account most of them gave cards to. Counts to look at, nobody is held by them.
     A mailbox is known from an account's first pack, or from its next visit */
  async clues(ids) {
    const st = this.state.storage, mine = new Set(ids), notes = [...await st.list({ prefix: 'nt:' })].map(([k, x]) => [k.slice(3), x]).filter(([a]) => mine.has(a)), now = Date.now(), most = (o) => Math.max(0, ...Object.values(o)), add = (o, k) => { o[k] = (o[k] || 0) + 1; };
    const H = hands(notes, now), by = (k) => Math.max(0, ...H.filter((g) => g[k]).map((g) => g.l.length)), net = hands(notes.map(([a, x]) => [a, { i: x.i }]), now), day = {}, box = {}, of = {}, to = {};
    for (const [k, a] of await st.list({ prefix: 'box:' })) if (mine.has(a)) of[a] = k.slice(4);
    for (const a of mine) { const e = await st.get('em:' + a); if (!e) continue; add(day, thDay(e.t)); const b = of[a] || e.b; if (b) { of[a] = b; add(box, b); } }
    for (const [k, x] of await st.list({ prefix: 'gv:' })) { const [, a, b] = k.split(':'); if (mine.has(b) && a !== b) { const t = to[a] = to[a] || { a, n: 0, c: 0 }; t.n++; t.c += cnt(x); } }
    const own = await st.get('own'), top = Object.values(to).filter((x) => x.a !== own).sort((x, y) => y.n - x.n || y.c - x.c)[0];
    return { n: mine.size, seen: notes.length, dev: by('dev'), ip: Math.max(0, ...net.map((g) => g.l.length)), box: most(box), boxes: Object.keys(of).length, day: most(day), ...(top ? { to: { m: ((await st.get('em:' + top.a)) || {}).m || '', n: top.n, c: top.c, in: mine.has(top.a) } } : {}) };
  }
  async same() {
    const st = this.state.storage, own = await st.get('own'), em = await st.list({ prefix: 'em:' }), hold = await st.list({ prefix: 'hold:' }), gv = await st.list({ prefix: 'gv:' }), to = {};
    for (const k of gv.keys()) { const [, a, b] = k.split(':'); if (a !== own) (to[b] = to[b] || []).push(a); }
    const rows = [...await st.list({ prefix: 'nt:' })].map(([k, x]) => [k.slice(3), x]).filter(([a]) => a !== own && em.has('em:' + a)), out = [];
    const set = await st.get('gate'), far = (a) => { const e = em.get('em:' + a); return odd(e) ? domOf(e.m) : ''; }, T = (await this.throwAway([...new Set(rows.map(([a]) => far(a)).filter(Boolean))])).of;   // `mail` on an account: its service is shut already
    for (const g of hands(rows, Date.now())) {
      const l = g.l.map((a) => { const e = em.get('em:' + a), x = hold.get('hold:' + a); return { a, m: e.m, t: e.t, s: e.s, odd: odd(e), st: x ? x.ok ? 'ok' : 'hold' : '', ...(!x && far(a) && shutTo(set, far(a), T[far(a)]) ? { mail: 1 } : {}) }; });
      l.sort((a, b) => a.t - b.t); if (l.every((x, i) => x.st === 'ok' || !i)) continue;   // the owner has let the others through: settled
      const got = {}; for (const a of g.l) for (const b of to[a] || []) got[b] = (got[b] || 0) + 1;
      const w = { dev: g.dev, ip: g.ip, odd: l.filter((x) => x.odd).length, name: new Set(l.map((x) => x.s).filter(Boolean)).size < l.filter((x) => x.s).length ? 1 : 0,
        to: Object.entries(got).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => ({ m: (em.get('em:' + a) || {}).m || '', n })) };
      w.sure = g.dev * 4 + (w.to.length ? 2 : 0) + w.name + (w.odd > 1 ? 1 : 0); if (l.length < 3 && !w.sure) continue;   // two on one network and nothing more is no clue at all
      out.push({ ...w, l: l.map(({ s, odd: _, ...x }) => x) });
    }
    const groups = out.sort((a, b) => b.sure - a.sure || b.l.length - a.l.length).slice(0, 80);
    await Promise.all(groups.flatMap((g) => g.l).map(async (x) => { const u = (await st.get('m:' + x.a)) || {}; x.n = u.n || 0; x.c = Object.values(u.c || {}).reduce((q, n) => q + n, 0); }));   // the albums of those shown alone
    return { from: ((await st.get('ntsalt')) || {}).at || 0, groups };
  }
  /* which of these mail services are on the public list of throw-away ones. `all` is false when the list did not come and one of them was never asked about: it is taken for a good one meanwhile */
  async throwAway(ds) {
    const st = this.state.storage, of = {}, ask = []; for (const [d, x] of await Promise.all(ds.map(async (d) => [d, await st.get('tw:' + d)]))) if (x) of[d] = x.v; else ask.push(d);
    if (!ask.length) return { of, all: true };
    const t = await this.throwList(); if (!t) return { of, all: false };
    const got = thrown(t, ask); await this.putAll(Object.fromEntries(ask.map((d) => ['tw:' + d, { v: got[d], at: Date.now() }]))); return { of: { ...of, ...got }, all: true };
  }
  /* the list itself, an hour in memory; one that did not come is not asked for again for ten minutes, and those who come together wait for the same answer */
  throwList() {
    const T = this.tw; if (T && Date.now() - T.at < (T.bad ? 6e5 : 36e5)) return T.t;
    const n = this.tw = { at: Date.now(), bad: false, t: null };
    n.t = fetch(THROW_URL, { signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.text() : '')).catch(() => '').then((t) => { if (t.length < 50000) { n.bad = true; return ''; } return t; }); return n.t;
  }
  /* the accounts still held since names were held by themselves (gate.js, `freed`) */
  async leftHeld(gate, T = {}) {
    const st = this.state.storage, l = [...await st.list({ prefix: 'hold:' })].filter(([, x]) => !x.ok && !x.by).map(([k]) => k.slice(5)); if (!l.length) return freed([]);
    const nt = [...await st.list({ prefix: 'nt:' })].map(([k, x]) => [k.slice(3), x]), dev = new Set(hands(nt, Date.now()).filter((g) => g.dev).flatMap((g) => g.l));
    return freed(await Promise.all(l.map(async (a) => { const e = await st.get('em:' + a), u = (await st.get('m:' + a)) || {}, d = odd(e) ? domOf(e.m) : ''; return { a, dev: dev.has(a), gone: !!u.n && !Object.values(u.c || {}).some((n) => n > 0), tmp: !!d && shutTo(gate, d, T[d]) }; })));
  }
  /* one address the owner asks after (30 Dec 2026: the list shows the first hundred names, and two of a name may be past them). `box` is sure; an account that never opened
     a pack has none, so the letters and what is shown of the address stand in for it */
  async askMail(q) {
    const st = this.state.storage, all = [...await st.list({ prefix: 'em:' })].map(([k, x]) => [k.slice(3), x]), sure = await st.get('box:' + q.box);
    const me = all.find(([a]) => a === sure) || all.find(([, x]) => x.m === q.m && x.s === q.s), row = async ([a, x]) => { const h = await st.get('hold:' + a), u = (await st.get('m:' + a)) || {}; return { a, m: x.m, t: x.t, st: h ? h.ok ? 'ok' : 'hold' : '', n: u.n || 0, c: Object.values(u.c || {}).reduce((p, n) => p + n, 0) }; };
    const l = q.s ? all.filter(([a, x]) => x.s === q.s && !(me && a === me[0])).sort((a, b) => a[1].t - b[1].t) : [], hand = me && (await this.same()).groups.find((g) => g.l.some((x) => x.a === me[0]));
    const d = me && odd(me[1]) ? domOf(me[1].m) : '', mail = d && shutTo(await st.get('gate'), d, (await this.throwAway([d])).of[d]) ? 1 : 0, mine = me ? await row(me) : null;   // `mail`: no new cards because of the service it is at
    return { m: q.m, me: mine ? { ...mine, ...(mail && !mine.st ? { mail } : {}) } : null, short: q.s ? 0 : 1, n: l.length, l: await Promise.all(l.slice(0, 60).map(row)), hand: hand ? { ...hand, l: hand.l.filter((x) => x.a !== me[0]) } : null };
  }
  async alike() {
    const st = this.state.storage, all = [...await st.list({ prefix: 'em:' })].map(([k, x]) => [k.slice(3), x]), hold = await st.list({ prefix: 'hold:' }), by = {}, stat = (a) => { const x = hold.get('hold:' + a); return x ? x.ok ? 'ok' : 'hold' : ''; };
    for (const [a, x] of all) if (x.s) (by[x.s] = by[x.s] || []).push({ a, m: x.m, t: x.t, st: stat(a) });
    const held = (l) => l.filter((x) => x.st === 'hold').length, groups = Object.values(by).filter((l) => l.length > 1).sort((a, b) => held(b) - held(a) || b.length - a.length).slice(0, 100);
    const u = async (a) => { const x = (await st.get('m:' + a)) || {}; return { n: x.n || 0, c: Object.values(x.c || {}).reduce((q, n) => q + n, 0) }; };
    const far = all.filter(([a, x]) => odd(x) && !stat(a)), doms = {}; let open = 0; for (const [a, x] of far) { const d = domOf(x.m); doms[d] = (doms[d] || 0) + 1; if ((await u(a)).n) open++; }
    /* the services one by one, each with its accounts; one the owner has set stays in the list with nobody left in it */
    const set = await st.get('gate'), G = gateOf(set), rows = {}; for (const [a, x] of all) if (odd(x)) (rows[domOf(x.m)] = rows[domOf(x.m)] || []).push({ a, m: x.m, t: x.t, st: stat(a) }); for (const d of [...G.no, ...G.ok]) rows[d] = rows[d] || [];
    const T = await this.throwAway(Object.keys(rows)), { ids: _, why, ...left } = await this.leftHeld(set, T.of), at = new Map(all);
    const list = await Promise.all(Object.entries(rows).map(async ([d, l]) => { const w = await Promise.all(l.sort((a, b) => a.t - b.t).map(async (x) => ({ ...x, ...await u(x.a) }))); const s = standOf(set, d, T.of[d]); return { d, s, no: shutTo(set, d, T.of[d]) ? 1 : 0, ...(T.of[d] ? { tmp: 1 } : {}), n: w.filter((x) => !x.st).length, open: w.filter((x) => x.n).length, l: w }; }));
    /* every account on hold, those to be looked at first (`y`: 'dev', 'gone' or 'go' for one held by its name that day, 'own' when the owner held it) */
    /* those held by a name are all here, so the list agrees with the number `/hold/free` lets go (the owner, 30 Dec 2026, who asked who they are); past them the latest held by hand, a thousand in all.
       One not seen since the bank was turned back has no address, and is there all the same. `mail`: its service is shut, so it needs Google once it is let go */
    const holds = [...hold].filter(([, x]) => !x.ok).map(([k, x]) => { const a = k.slice(5), e = at.get(a) || {}, d = odd(e) ? domOf(e.m) : ''; return { a, m: e.m || '', t: e.t || x.at, st: 'hold', y: x.by ? 'own' : why[a] || 'go', ...(d && shutTo(set, d, T.of[d]) ? { mail: 1 } : {}), h: x.at }; })
      .sort((a, b) => (a.y === 'own') - (b.y === 'own') || b.h - a.h).filter((x, i) => x.y !== 'own' || i < 1000);
    return { seen: all.length, held: [...hold.values()].filter((x) => !x.ok).length, left, holds: await Promise.all(holds.map(async ({ h, ...x }) => ({ ...x, ...await u(x.a) }))), gate: { on: G.all || !!G.no.length, all: G.all, tmp: T.all, list: list.sort((a, b) => b.l.length - a.l.length || (a.d < b.d ? -1 : 1)), n: far.length, open, maybe: far.filter(([, x]) => x.g === undefined).length, doms: Object.entries(doms).sort((a, b) => b[1] - a[1]).slice(0, 40) },
      groups: await Promise.all(groups.map((l) => Promise.all(l.sort((a, b) => a.t - b.t).map(async (x) => ({ ...x, ...await u(x.a) }))))) };
  }

  /* how many cards this account has had for nothing this week. The week the limit came in starts from what was already counted that evening */
  async freeOf(u, h, day) {
    const w = weekOf(day); if (u.fr && u.fr.w === w) return u.fr;
    u.fr = { w, n: 0 };
    if (w === '2026-12-26') for (const [k, x] of await this.state.storage.list({ prefix: `gv:${h}:` })) if (!(await this.isOwner(k.split(':')[2]))) u.fr.n += cnt(x);
    return u.fr;
  }
  /* the cards given one way that the account still has. Which they were is noted from 27 Dec 2026 at night (`x.k`); of those before that only how many
     of each finish, so as many of that finish are taken, whichever they are */
  freeCards(u, xs) {
    const got = [], has = new Set(), mine = Object.entries(u.s).flatMap(([k, l]) => l.map((no) => [k, no])), id = (x) => x.join('#');
    const sure = new Set(xs.flatMap((x) => x.k || []).map(id));
    for (const x of mine) if (sure.has(id(x))) { got.push(x); has.add(id(x)); }
    for (const f of 'xghcn') {
      const n = xs.reduce((a, x) => a + (x[f] || 0) - (x.k || []).filter(([k]) => fin(k) === f).length, 0);
      got.push(...shuffle(mine.filter((x) => fin(x[0]) === f && !has.has(id(x))), Math.random).slice(0, Math.max(0, n)));
    }
    return got;
  }

  /* cards out of an album and back in the lots they came from, under their numbers. An open offer that held one of them goes. The answer is what to store */
  async toLot(u, list) {
    const sets = {}, gone = new Set(list.map((x) => x.join('#'))), of = [];
    for (const [k, no] of list) {
      const id = k.split(':')[0], x = (sets[id] = sets[id] || { out: (await this.state.storage.get('lot:' + id)) || {}, back: (await this.state.storage.get('back:' + id)) || {} });
      u.s[k] = u.s[k].filter((y) => y !== no); u.c[k] = u.s[k].length; if (!u.c[k]) { delete u.c[k]; delete u.s[k]; } if ((u.mk || {})[k]) delete u.mk[k][no];
      x.out[k] = (x.out[k] || 1) - 1; x.back[k] = [...(x.back[k] || []), no];
    }
    for (const c of u.of || []) { const t = await this.state.storage.get('o:' + c); if (t && t.give.some((k, i) => gone.has(`${k}#${t.gn[i]}`))) await this.state.storage.delete('o:' + c); else of.push(c); }
    u.of = of; this.moves++;
    return Object.fromEntries(Object.entries(sets).flatMap(([id, x]) => [['lot:' + id, x.out], ['back:' + id, x.back]]));
  }

  /* what became of the reader's own swaps and gifts, the last LOG_MAX of them, the newest first (the owner, 28 Dec 2026; `hs:`): the cards and when, never
     with whom. Read by that reader alone (GET /cards/trade/log). `f`: the friend did it, while they may have been away. Returns what to store */
  async noted(h, ...l) {
    const had = (await this.state.storage.get('hs:' + h)) || [], fresh = l.filter((e) => !had.some((x) => x.c === e.c && x.t === e.t));
    return fresh.length ? { ['hs:' + h]: [...fresh, ...had].sort((a, b) => b.at - a.at).slice(0, LOG_MAX) } : {};
  }
  /* the offers of theirs still open; those that ran out go down in the log */
  async openOf(u, h) {
    const open = [], over = [], now = Date.now();
    for (const c of u.of || []) { const t = await this.state.storage.get('o:' + c); if (t) (t.exp > now ? open : over).push({ c, ...t }); }
    if (over.length) await this.state.storage.put(await this.noted(h, ...over.map((t) => ended('end', t, t.exp))));
    return open;
  }

  /* the day's two boxes: a pack in one, a cat asleep in the other (the owner, 28 Dec 2026). A pack won waits till it is opened, and only then is there a next go */
  /* Monday to Friday (the owner, 28 Dec 2026); a pack won waits and may be opened on any day */
  boxSt(u, day) { const b = u.bx, wd = new Date(day + 'T00:00:00Z').getUTCDay(), go = wd > 0 && wd < 6 ? 'ready' : 'off'; return !b ? go : b.w && !b.o ? 'won' : b.d !== day ? go : b.w ? 'opened' : 'lost'; }
  /* cards the reader has locked (a reader's wish, the owner's word, 2 Jan 2027; `u.lk`): one of each always stays with them, so a card kept for a badge is not
     swapped away by a slip. Doubles of it still go. `keeps`: whether one would be left, neither among `gone` nor promised in an open offer. Only the owner's taking back goes past it */
  locked(u) { return (u.lk || []).filter((k) => (u.s[k] || []).length); }
  keeps(u, open, k, gone) { if (!(u.lk || []).includes(k)) return true; const out = open.flatMap((t) => t.give.flatMap((x, i) => (x === k ? [t.gn[i]] : []))); return (u.s[k] || []).some((n) => !gone.includes(n) && !out.includes(n)); }
  packs(u, day, L) {
    const ch = u.ch && u.ch.day === day ? u.ch.st : 'ready';
    const w = weekOf(day), at = wkOpen(this.wko, w), free = !hadWeek(u, day) && !byDay(u, day), shut = Date.now() < at;
    return { lk: this.locked(u), now: Date.now(), wk: free && !shut, wkAt: free && shut ? at : 0, wkTo: wkOpen(this.wko, addDays(w, 7)), dy: daySt(u, day), dyOn: byDay(u, day), ch, chType: chType(), chSum: !!(ch !== 'ready' && ch !== 'playing' && u.ch.log), cat: u.cat ? addDays(u.cat, CAT_EVERY) : day, catTo: catUsed(u), ck: u.ck, gift: (u.gf || []).map((g) => ({ c: g.c, each: g.each, name: g.name })), bd: this.due(u), bdOn: this.due(u) > 0 && u.bo !== day, bx: this.boxSt(u, day), x: L.x, out: L.none ? 'soon' : L.left ? '' : 'gone', sets: L.sets, ny: L.ny };
  }

  due(u) { return Math.max(0, Math.floor(Object.values(u.bg || {}).filter((x) => x === 2).length / EVERY) - (u.bk || 0)); }
  /* the badges as the cards held now make them: new ones written down, and what counts towards a pack. Returns what the page is told */
  award(u, h, D, L) {
    const at = L.sets.join() + '|' + !!L.x.length; if (this.bAt !== at || this.bD !== D) { this.bl = badges(D, L.sets, L.x.length); this.bAt = at; this.bD = D; }
    const bg = u.bg = u.bg || {}, mk = u.mk = u.mk || {}, did = this.done(u), me = h.slice(0, 10), keys = Object.keys(u.c).filter((k) => fin(k) !== 'n'), fresh = [];
    for (const b of tally(this.bl, keys, did)) if (b.got && !bg[b.id]) { bg[b.id] = 1; fresh.push(b.id); }
    const alone = new Set(this.bl.filter((b) => b.alone).map((b) => b.id)), wait = this.bl.filter((b) => bg[b.id] === 1 && !b.alone), mine = (k, no) => { const m = (mk[k] || {})[no]; return !m || m === me; };
    if (wait.length) { const free = keys.filter((k) => (u.s[k] || []).some((no) => mine(k, no)));
      for (const b of tally(wait, free, did)) if (b.got) { bg[b.id] = 2;
        for (const k of uses(b, free)) { const l = u.s[k].filter((no) => mine(k, no)), no = l.find((x) => (mk[k] || {})[x]) || l[l.length - 1]; (mk[k] = mk[k] || {})[no] = me; } } }
    return { got: Object.keys(bg), n: Object.values(bg).filter((x) => x === 2).length, un: Object.keys(bg).filter((k) => bg[k] === 1 && !alone.has(k)), did, fresh };
  }
  /* a page asked for in a crowd: past so many in a second the badges are told as they were last counted, since counting them is most of what a page costs the bank; the next
     look counts them, and any come meanwhile are new then. Midnight on New Year's Day brings everyone at once (31 Dec 2026) */
  crowd() { const t = Math.floor(Date.now() / 1000); if (this.cwT !== t) { this.cwT = t; this.cwN = 0; } return ++this.cwN > CROWD; }
  told(u) { const bg = u.bg || {}, alone = new Set((this.bl || []).filter((b) => b.alone).map((b) => b.id)); return { got: Object.keys(bg), n: Object.values(bg).filter((x) => x === 2).length, un: Object.keys(bg).filter((k) => bg[k] === 1 && !alone.has(k)), did: this.done(u), fresh: [] }; }
  /* what the badges for things done go by (the owner, 28 Dec 2026): written down as it happens (`did`), or read off what is kept anyway: a pack of the cat's, the events checked in at (`evs`) */
  done(u) { return [...new Set([...(u.did || []), ...(u.cat ? ['cat'] : []), ...(u.ch && ['passed', 'opened'].includes(u.ch.st) ? ['ace'] : []), ...(u.evs || []).map((_, i) => 'ev' + (i + 1))])]; }
  did(u, s) { if (!(u.did = u.did || []).includes(s)) u.did.push(s); }
  /* two of the secret badges: a card of an oshi's, and a pack opened on her birthday. Whose oshi she is, only the page knows */
  oshi(u, D, l, day, opened) {
    const ids = (Array.isArray(l) ? l : String(l || '').split(',')).map(String).filter((id) => D.members[id]).slice(0, 60); if (!ids.length) return;
    const had = new Set(Object.keys(u.c).map((k) => k.split(':')[1])); if (ids.some((id) => had.has(id))) this.did(u, 'oshi');
    if (opened && ids.some((id) => (D.members[id].bd || '').slice(5) === day.slice(5))) this.did(u, 'bday');
  }

  /* sets the owner is resting (their word, 29 Dec 2026, after two went out sooner than meant): until when, 0 for till they say. They are out as they were, in
     albums, swaps and badges; only nothing is drawn from them. A date gone by is as if it were not there */
  async resting() { const o = (await this.state.storage.get('rest')) || {}, now = Date.now(); return Object.fromEntries(Object.entries(o).filter(([, t]) => !t || t > now)); }
  /* what packs draw from: everything left in every lot the owner has opened, as one heap, but for the sets resting; `none`: no lot is open yet */
  async lot(D) {
    const off = await this.resting(), lots = (await this.state.storage.get('lots')) || {}, ctr = (await this.state.storage.get('ctr')) || {}, all = await Promise.all(D.series.filter((s) => lots[s.id]).map((s) => this.heap(s, lots[s.id], ctr[s.id]))), on = all.filter((x) => off[x.set.id] === undefined);
    return { none: !all.length, all, sets: all.map((x) => x.set.id), rest: on.flatMap((x) => x.rest), left: on.reduce((a, x) => a + x.left, 0), xs: on.flatMap((x) => x.xs), x: all.filter((x) => x.nx).map((x) => x.set.id), ny: nyOf(D).filter((s) => nyOpen(s)).map((s) => s.id) };
  }
  /* how many a box may give: what the owner typed, else the number sealed below, which only this Worker can open (seal.js). Opened once, before anything of a box is read */
  async nyCap() { if (this.nyS === undefined) this.nyS = await unseal(this.env.NY_CAP || NY_CAP, 'nycap', this.env); return (await this.state.storage.get('nycap')) || this.nyS; }
  /* the New Year boxes as one reader sees them, and this clock beside them, so the page counts down by it. `nb:<reader>`: which card came out of each */
  async boxes(D, h) {
    const l = nyOf(D); if (l.every((s) => nyOver(s))) return {};   // all four till the last has shut, so a reader sees which they have and which they missed
    const st = this.state.storage, cap = await this.nyCap(), nb = (await st.get('nb:' + h)) || {}, on = l.find((s) => nyOpen(s) && !nyOver(s)), off = !!(await st.get('nyoff')) || !!(on && !cap), gone = on && !nb[on.id] && cap && await this.nyOut(on.id) >= cap;   // `gone` for the box now open, and never how many
    return { nyb: l.map((s) => ({ id: s.id, at: Date.parse(s.from), till: Date.parse(s.to), ...(nb[s.id] ? { k: nb[s.id] } : gone && s === on ? { gone: 1 } : {}) })), now: Date.now(), ...(off ? { nyoff: 1 } : {}) };
  }
  /* for the owner alone: how many of each look have been opened, and whether the boxes are stopped */
  async nySum(D) { return { off: !!(await this.state.storage.get('nyoff')), cap: await this.nyCap(), sets: await Promise.all(nyOf(D).map(async (s) => ({ id: s.id, n: await this.nyOut(s.id) }))) }; }
  async nyOut(id) { return Object.values((await this.state.storage.get('lot:' + id)) || {}).reduce((a, x) => a + x, 0); }
  /* one box opened. Cards are made as they are asked for, up to the owner's number for a box (`nyCap`, theirs alone; with none no box opens): dealt to the member who has gone out least so far, by chance among those level, and never one
     this reader has from another box while there is anyone else. Everything is read and written in one go with nothing waited for in between but the storage, one reader
     after another (`nyLine`), and `nb:` is written with the card: asked again, after a dropped line or a second tap, the same card is told, never a second given */
  nyTake(D, h, id, o, c) { const go = () => this.nyGive(D, h, id, o, c); return (this.nyLine = (this.nyLine || Promise.resolve()).then(go, go)); }
  /* `c`: a link of the owner's for those who missed it. It opens a box whose hours are over; everything else is as on the night */
  async nyGive(D, h, id, o, c) {
    const st = this.state.storage, set = nyOf(D).find((s) => s.id === id); if (!set) return [{ error: 'bad' }, 400]; const cap = await this.nyCap();
    const nb = (await st.get('nb:' + h)) || {}, u = await this.user(h); if (nb[id]) return [{ k: nb[id], again: 1, album: u.c }];
    const g = c ? await st.get('g:' + c) : null, late = !!c; if (late) { const s = g && g.ny === id ? giftSt(g, h) : 'none'; if (s !== 'ok') return [{ error: s }, 409]; if (!cap) return [{ error: 'off' }, 409]; }
    else if (!nyOpen(set)) return [{ error: 'soon', from: Date.parse(set.from), now: Date.now() }, 409]; else if (nyOver(set, Date.now() - NY_LATE)) return [{ error: 'over' }, 409]; else if (!cap || await st.get('nyoff')) return [{ error: 'off' }, 409];
    const out = (await st.get('lot:' + id)) || {}; if (Object.values(out).reduce((a, x) => a + x, 0) >= cap) return [{ error: 'gone' }, 409];
    const back = (await st.get('back:' + id)) || {}, had = new Set(Object.values(nb).map((k) => k.split(':')[1])), n = (m) => out[`${id}:${m}:n`] || 0;
    const free = set.members.filter((m) => !had.has(m)), low = Math.min(...free.map(n)), at = free.filter((m) => n(m) === low), k = `${id}:${at[Math.floor(Math.random() * at.length)]}:n`, { no } = this.take({ k, n: 1, out, back });
    u.c[k] = (u.c[k] || 0) + 1; u.s[k] = [...(u.s[k] || []), no].sort((a, b) => a - b); u.n = (u.n || 0) + 1; nb[id] = k; const day = thDay(); this.oshi(u, D, o, day, true); if (day.slice(5) === '01-01') this.did(u, 'ny'); if (g) g.got.push(h);
    this.nyN = (this.nyN || 0) + 1; await st.put({ ['m:' + h]: u, ['nb:' + h]: nb, ['lot:' + id]: out, ['back:' + id]: back, ...(g ? { ['g:' + c]: g } : {}) });
    return [{ k, album: u.c }];
  }
  async heap(set, of, nx = 0) {
    const out = (await this.state.storage.get('lot:' + set.id)) || {}, back = (await this.state.storage.get('back:' + set.id)) || {}, rest = [], xs = [], sp = (await this.state.storage.get('sp')) || {};   // `sp`: cards the owner gave for an activity out of what is not let out yet. They were never in this heap, so they take nothing from it
    for (const id of nx ? set.x || [] : []) { const k = `${set.id}:${id}:x`, n = nx - (out[k] || 0); if (n > 0) xs.push({ k, id, f: 'x', n, out, back }); }
    for (const id of set.members) for (const f of 'ghc') { const k = `${set.id}:${id}:${f}`, n = of[f] + (sp[k] || 0) - (out[k] || 0); if (n > 0) rest.push({ k, id, f, n, out, back }); }
    return { set, of, out, back, rest, xs, nx, sp, left: rest.reduce((a, x) => a + x.n, 0) };
  }
  /* activities (the owner, 28 Dec 2026): a clip sent by its link, looked at by the owner alone, who has a card drawn for it, Gold and Holo in one heap. `ac:<code>` the activity,
     `as:<code>:<reader>` what was sent. `uh`, a hash of the link, shows when two accounts send the same clip */
  async acts(h, own) {
    const all = [], now = Date.now();
    for (const c of (await this.state.storage.get('acts')) || []) {
      const a = await this.state.storage.get('ac:' + c); if (!a) continue; const open = !a.end && a.exp > now, e = await this.state.storage.get(`as:${c}:${h}`);
      if (!own && !open && !(e && now - Math.max(e.done || e.at, a.exp) < ACT_SHOW)) continue;
      const mine = e && { st: e.st, at: e.at, url: e.url || '', why: e.why || '', k: e.k || '', nw: e.nw ? 1 : 0 }, n = { wait: 0, ok: 0, no: 0 };
      if (own) for (const [, x] of await this.state.storage.list({ prefix: `as:${c}:` })) n[x.st]++;
      all.push({ c, name: a.name, how: a.how, from: a.from, exp: a.exp, open, ...(mine ? { mine } : {}), ...(own ? { n, ...(a.end ? { end: 1 } : {}) } : {}) });
    }
    return all;
  }
  /* which clip each link is and whose channel (clips.js). `cl:<link>` what a short one led to, or how often it did not open, kept apart from what the reader sent, so the list asks nobody twice */
  async clips() {
    const cl = await this.state.storage.list({ prefix: 'cl:' }), of = (u) => { const c = clipOf(u); if (c) return c; const x = cl.get('cl:' + u); return x && x.i ? x : null; };
    return { of, id: (u) => { const c = of(u); return c ? c.i : 'u:' + u; }, ask: (u) => { if (!short(u) || of(u)) return false; const x = cl.get('cl:' + u); return !x || (x.t < CLIP_TRY && Date.now() - x.x > DAY); }, cl };
  }
  async sentLinks() { return [...new Set([...await this.state.storage.list({ prefix: 'as:' })].flatMap(([, x]) => [x.url, ...(x.old || []).map((o) => o.url)]).filter(Boolean))]; }
  async actList(c) {
    const C = await this.clips(), l = [...await this.state.storage.list({ prefix: `as:${c}:` })].map(([k, x]) => ({ a: k.split(':')[2], id: C.id(x.url || ''), ...x })), by = {}; for (const x of l) by[x.id] = (by[x.id] || 0) + 1;
    const top = (x) => (x.st === 'wait' ? 0 : 1), n = (u) => { const y = C.of(u); return y && y.n ? { n: y.n } : {}; };   // those waiting first, the one who sent it first on top; then the answered, the latest first
    return Promise.all(l.sort((x, y) => top(x) - top(y) || (top(x) ? y.done - x.done : x.at - y.at)).slice(0, 300).map(async (x) => ({ a: x.a, m: ((await this.state.storage.get('em:' + x.a)) || {}).m || '', at: x.at, st: x.st, url: x.url || '', ...n(x.url), why: x.why || '', k: x.k || '', twin: !!x.url && by[x.id] > 1,
      ...(x.tries ? { tries: x.tries, old: (x.old || []).map((o) => ({ ...o, ...n(o.url), same: C.id(o.url) === x.id })) } : {}) })));
  }
  async actAsk(C) { C = C || await this.clips(); return (await this.sentLinks()).filter(C.ask); }
  /* has this clip been sent, to any activity: the owner pastes its link. `got`: what a short one led to just now */
  async actFind(u, got) {
    const C = await this.clips(), me = clipOf(u) || got || C.of(u), id = me ? me.i : 'u:' + u, hits = [], names = {}, same = (x) => x === u || C.id(x) === id;
    for (const [k, x] of await this.state.storage.list({ prefix: 'as:' })) {
      const [, c, a] = k.split(':'), o = same(x.url) ? x : (x.old || []).filter((y) => same(y.url)).pop(); if (!o) continue;
      if (!(c in names)) names[c] = ((await this.state.storage.get('ac:' + c)) || {}).name || '';
      const y = C.of(o.url); hits.push({ c, name: names[c], a, m: ((await this.state.storage.get('em:' + a)) || {}).m || '', at: o.at, st: o === x ? x.st : 'no', url: o.url, ...(y && y.n ? { n: y.n } : {}), why: o.why || '', k: o.k || '', ...(o === x ? {} : { past: 1 }) });
    }
    return { hits: hits.sort((x, y) => x.at - y.at).slice(0, 50), n: (me && me.n) || '', read: !!me, left: (await this.sentLinks()).filter((x) => short(x) && !C.of(x)).length };
  }
  /* the Gold and Holo of the lots each set has begun that have not been let out: how many of each member, less those given already */
  async actStock(D) {
    const B = await this.runs(), off = await this.resting(), sets = {}; for (const x of D.series) if (off[x.id] === undefined) { const at = B.at(x.id); const to = (f) => at.runs.reduce((a, r) => a + Math.max(0, B.cap[f] - r[f]), 0); if (B.lots[x.id] && to('g') + to('h') > 0) sets[x.id] = { g: to('g'), h: to('h') }; }
    const sp = (await this.state.storage.get('sp')) || {}, l = D.series.filter((x) => sets[x.id]).flatMap((x) => x.members.flatMap((id) => [...'gh'].map((f) => { const k = `${x.id}:${id}:${f}`; return { k, f, n: sets[x.id][f] - (sp[k] || 0) }; }))).filter((x) => x.n > 0);
    return { l, sp, n: Object.fromEntries([...'gh'].map((f) => [f, l.reduce((a, x) => a + (x.f === f ? x.n : 0), 0)])) };
  }
  /* the links the owner has made, the newest first, with how many packs each has handed out: never who took them */
  async gifts() {
    const all = await Promise.all(((await this.state.storage.get('gifts')) || []).map(async (c) => { const g = await this.state.storage.get('g:' + c); return g && { c, name: g.name, n: g.n, each: g.each, ...(g.ny ? { ny: g.ny } : {}), got: g.got.length, at: g.at, exp: g.exp, st: giftSt(g) }; }));
    return all.filter(Boolean);
  }
  /* what each set's lots hold. A lot's ceiling is the first lot's own numbers, kept here and never written in the code. `lots` is a set's
     total, all its lots together; `runs` one entry a lot, and a set released before there were several has the one */
  async runs() {
    const g = (k) => this.state.storage.get(k), lots = (await g('lots')) || {}, all = (await g('runs')) || {}, l = Object.values(lots);
    const cap = (await g('cap')) || (l.length ? { g: Math.max(...l.map((x) => x.g)), h: Math.max(...l.map((x) => x.h)), c: Math.max(...l.map((x) => x.c)) } : null);
    /* `lot`: the first one with something still to go out. Common let out alone (the owner, 28 Dec 2026) may be lots ahead of the Gold and Holo, which wait where they are */
    const at = (id) => { const runs = structuredClone(all[id] || (lots[id] ? [lots[id]] : [])), i = runs.findIndex((r) => [...'ghc'].some((f) => r[f] < cap[f])), k = i < 0 ? runs.length : i, r = runs[k] || NONE;
      return { runs, lot: k + 1, room: Object.fromEntries([...'ghc'].map((f) => [f, cap ? Math.max(0, cap[f] - r[f]) : 0])) }; };
    return { lots, all, cap, at };
  }
  /* how many cards went out each day, by the kind of pack: counts only */
  async used(day, kind, n) {
    const s = (await this.state.storage.get('use')) || { t0: Date.now(), d: {} }, d = s.d[day] = s.d[day] || {}; d[kind] = (d[kind] || 0) + n;
    for (const k of Object.keys(s.d)) if (k < addDays(day, -USE_KEEP)) delete s.d[k];
    return s;
  }
  /* how many took the week's pack of five and how many a card a day (the owner, 1 Jan 2027): `pick`, a row a week by its Saturday, [five, daily], counted
     as the week is chosen. Counts only, never who. The week it began in is counted once from what each account says it took */
  async picks(day) {
    const st = this.state.storage, had = await st.get('pick'); if (had) return had;
    const n = [0, 0]; for (let last = ''; ;) {
      const l = await st.list({ prefix: 'm:', limit: 400, ...(last ? { startAfter: last } : {}) });
      for (const [, u] of l) if (hadWeek(u, day)) n[0]++; else if (byDay(u, day)) n[1]++;
      if (l.size < 400) break; last = [...l.keys()].pop();
    }
    const p = { [weekOf(day)]: n }; await st.put('pick', p); return p;
  }
  async picked(day, i) { const p = await this.picks(day), w = weekOf(day); p[w] = p[w] || [0, 0]; p[w][i]++; return p; }
  /* how fast the cards go (the owner, 28 Dec 2026). The week's packs come all at once on a Saturday and links are the owner's own doing, so both are apart
     from the daily rate: the last seven days, or, until two days have been counted, everything given out since the first packs less those two */
  async plan(D, day) {
    const get = (k) => this.state.storage.get(k), now = Date.now(), week = weekOf(day), use = (await get('use')) || { t0: now, d: {} }, rest = (d) => Object.entries(d || {}).reduce((a, [k, n]) => a + (k === 'wk' || k === 'gift' ? 0 : n), 0);
    let w = 0, wn = 0, wait = 0, took = 0;
    for (let last = ''; ;) {
      const l = await this.state.storage.list({ prefix: 'm:', limit: 400, ...(last ? { startAfter: last } : {}) });
      for (const [, u] of l) { const n = hadWeek(u, day); if (n) wn++; if (n || hadWeek(u, addDays(week, -1))) w++; for (const g of u.gf || []) wait += g.each; }
      if (l.size < 400) break; last = [...l.keys()].pop();
    }
    const mineWait = wait; for (const c of (await get('gifts')) || []) { const g = await get('g:' + c); if (g && !g.ny) { took += g.got.length * g.each; if (giftSt(g) === 'ok') wait += (g.n - g.got.length) * g.each; } }
    let seed = await get('use0');
    if (seed === undefined) {   // once, in the first week: what went out before anything was counted
      let all = 0; for (const s of D.series) all += Object.values((await get('lot:' + s.id)) || {}).reduce((a, n) => a + n, 0);
      const mine = Object.values(use.d).reduce((a, d) => a + rest(d), 0);
      seed = week === '2026-12-26' ? Math.max(0, all - wn * 5 - (took - mineWait) - mine) : 0; await this.state.storage.put('use0', seed);
    }
    const old = now - use.t0 >= 2 * DAY, from = old ? Math.max(use.t0, Date.parse(addDays(day, -6) + 'T00:00:00+07:00')) : week === '2026-12-26' ? OPENED : use.t0, first = thDay(from);
    const n = Object.entries(use.d).reduce((a, [k, d]) => a + (k >= first ? rest(d) : 0), old ? 0 : seed);
    return { w, wn, wait, day: Math.round(n / Math.max(.25, (now - from) / DAY)), from };
  }
  /* cards let out: a lot, a balanced round (`more`), or the Center cards of a few songs (`ctr`: like a lot, once out never changed). It works out what is to be written and writes nothing.
     `late`: the hour it was set for has come. What was true as the owner looked may not be any more, so what has gone out meanwhile is left out and the rest goes */
  async letOut(D, kind, body, late) {
    const no = (error, s = 400) => ({ error, s }), ids = Array.isArray(body.ids) ? body.ids : [], get = async (k) => (await this.state.storage.get(k)) || {}; let sets = D.series.filter((x) => ids.includes(x.id)); if (!sets.length || (!late && sets.length !== ids.length)) return no('number');
    if (kind === 'ctr') {
      const n = Number(body.n), ctr = await get('ctr'), lots = await get('lots'); if (late) sets = sets.filter((x) => lots[x.id] && !ctr[x.id]);
      if (!Number.isInteger(n) || n < 1 || n > 99 || !sets.length || sets.some((x) => !(x.x || []).length || !lots[x.id])) return no('number');
      if (sets.some((x) => ctr[x.id])) return no('fixed', 409);
      for (const x of sets) ctr[x.id] = n; const sum = sets.reduce((a, x) => a + x.x.length * n, 0);
      return { n: sum, add: { x: sum }, put: { ctr } };
    }
    const add = {}, B = await this.runs(), even = body.even === true, lone = even && (body.only === 'c' || body.only === 'h') ? body.only : '', lv = lone || 'ghc', amt = body.amt === undefined ? (lone && B.cap ? B.cap[lone] : 1) : Number(body.amt);   // how much: so many Common (or Holo) a member, or so many whole rounds
    for (const f of 'ghc') { add[f] = Number(body[f] || 0); if (!Number.isInteger(add[f]) || add[f] < 0) return no('number'); }
    if (late) sets = sets.filter((x) => (even ? B.lots[x.id] : B.at(x.id).lot === Number(body.lot)));
    if (!B.cap || !sets.length) return no('number');
    if (even && ((body.only && !lone) || sets.some((x) => !B.lots[x.id]) || !Number.isInteger(amt) || amt < 1 || amt > (lone ? B.cap[lone] : 1) * MORE_MAX)) return no('number');
    if (!late) {
      if ((!even && sets.some((x) => B.at(x.id).lot !== Number(body.lot))) || sets.reduce((a, x) => a + x.members.length * sum3(B.lots[x.id] || NONE), 0) !== Number(body.made)) return no('changed', 409);
      if (!even && [...'ghc'].some((f) => add[f] > Math.max(...sets.map((x) => B.at(x.id).room[f])))) return no('cap');
    }
    let n = 0; const sp = await get('sp'), out = { g: 0, h: 0, c: 0 };
    for (const x of sets) {
      const at = B.at(x.id), was = B.lots[x.id] || NONE, all = { ...was };
      for (const f of lv) for (let i = even ? 0 : at.lot - 1, m = !even ? Math.min(add[f], at.room[f]) : lone ? amt : B.cap[f] * amt; m > 0; i++) {   // into the first lot with room for this level, and on into the next
        const r = at.runs[i] = { ...(at.runs[i] || NONE) }, k = Math.min(m, Math.max(0, B.cap[f] - r[f])); r[f] += k; all[f] += k; n += k * x.members.length; out[f] += k * x.members.length; m -= k; }
      if (sum3(all) === sum3(was)) continue;
      B.all[x.id] = at.runs; B.lots[x.id] = all;
      for (const id of x.members) for (const f of 'gh') { const k = `${x.id}:${id}:${f}`, y = Math.min(sp[k] || 0, all[f] - was[f]); if (y) { sp[k] -= y; n -= y; out[f] -= y; if (!sp[k]) delete sp[k]; } }   // given already, so it does not go out a second time
    }
    if (!n) return no('number');
    return { n, add: out, put: { lots: B.lots, runs: B.all, cap: B.cap, sp } };
  }
  /* let out later, at an hour the owner sets (their word, 1 Jan 2027): `sch`, each with what was asked for and what it came to on that day. One whose hour has come keeps `end`, and `got`, what went out */
  wkSum() { const l = this.wko, w = wkNext(l), base = l.filter((r) => !r.one && r.w <= w).pop(); return { w, at: wkOpen(l, w), m: base ? base.m : 0, one: l.some((r) => r.one && r.w === w) }; }
  async sched() { return ((await this.state.storage.get('sch')) || []).sort((a, b) => a.at - b.at); }
  async setOut(D, kind, { at, made, key, ...body }) {
    const l = await this.sched(), on = l.filter((x) => !x.end), t = Number(at), o = await this.letOut(D, kind, { ...body, made }), tag = String(key || '').slice(0, 40);
    if (!Number.isInteger(t) || t <= Date.now() || t > Date.now() + SCH_FAR) return { error: 'time', s: 400 };
    if (tag && l.some((x) => x.key === tag)) return { n: 0 };   // sent twice after a dropped line: one is enough. The same round set twice on purpose comes with another key, and counts twice
    if (o.error) return o; if (on.length >= SCH_MAX) return { error: 'many', s: 409 };
    if (kind === 'ctr' && on.some((x) => x.kind === 'ctr' && x.body.ids.some((id) => body.ids.includes(id)))) return { error: 'fixed', s: 409 };
    return { n: o.n, put: { sch: [...l, { id: crypto.randomUUID().slice(0, 8), at: t, kind, key: tag, body, n: o.n, add: o.add }] } };
  }
  /* what is due goes out before anything else is answered, so the first to ask after the hour finds it there already; with nobody asking, nobody waits. One at a time, and
     written together with its mark, so never twice. One found more than SCH_LATE after its hour is not let out, only told: the bank has been turned back to before it */
  onTime(D) { return this.duing || (this.duing = this.letDue(D).finally(() => { this.duing = null; })); }
  async letDue(D) {
    for (let i = 0; i < SCH_MAX; i++) {
      const l = await this.sched(), x = l.find((y) => !y.end && y.at <= Date.now()); if (!x) return;
      const late = Date.now() - x.at > SCH_LATE, o = late ? {} : await this.letOut(D, x.kind, x.body, true); x.end = Date.now(); x.got = o.n || 0; if (late) x.late = 1;
      const old = l.filter((y) => y.end).sort((a, b) => b.end - a.end).slice(SCH_KEEP);
      this.moves++; await this.state.storage.put({ ...(o.put || {}), sch: l.filter((y) => !old.includes(y)) });
    }
  }
  /* for the owner's eyes only: every set, how many are made of each member, how many are left */
  async lotSum(D) {
    const B = await this.runs(), ctr = (await this.state.storage.get('ctr')) || {}, off = await this.resting(), all = [];
    for (const set of [...D.series].reverse()) {
      const each = B.lots[set.id], more = B.cap ? { cap: B.cap, ...B.at(set.id) } : {}; if (!each) { all.push({ id: set.id, n: set.members.length, ...more }); continue; }
      const L = await this.heap(set, each, ctr[set.id]), of = {}, left = { g: 0, h: 0, c: 0 };
      for (const f of 'ghc') of[f] = each[f] * set.members.length;
      for (const x of L.rest) left[x.f] += x.n;
      const sp = { g: 0, h: 0 }; for (const [k, n] of Object.entries(L.sp)) if (k.startsWith(set.id + ':')) sp[fin(k)] += n;   // given for activities: out of what is still to go out
      all.push({ id: set.id, n: set.members.length, each, of, left, ...more, ...(off[set.id] === undefined ? {} : { rest: off[set.id] }), ...(sp.g + sp.h ? { sp } : {}), ...(set.x ? { x: { who: set.x, each: ctr[set.id] || 0, left: L.xs.reduce((a, x) => a + x.n, 0), out: set.x.map((id) => L.out[`${set.id}:${id}:x`] || 0) } } : {}) });
    }
    return all;
  }
  /* cards off the heap: any card left is as likely as any other (three times as likely a Holo or Gold for the cat's; a
     check-in's level is drawn first, by odds of its own, `CK_ODDS`, among the levels still left), no member twice in a pack while there is another to give */
  draw(L, kind, n, r = Math.random) {
    const got = [], had = new Set();
    while (got.length < n) {
      let from = L.rest.filter((x) => x.n > 0 && !had.has(x.id));
      if (!from.length) from = L.rest.filter((x) => x.n > 0);
      const xs = kind === 'bd' || !from.length ? [] : (L.xs || []).filter((x) => x.n > 0 && !had.has(x.id)), xn = xs.reduce((a, x) => a + x.n, 0);
      if (xn && r() < Math.min(X_TOP, xn / (xn + L.left))) { let i = Math.floor(r() * xn); got.push(this.take(xs.find((x) => (i -= x.n) < 0))); had.add(got[got.length - 1].k.split(':')[1]); continue; }
      if (kind === 'ck') { const lv = Object.entries(CK_ODDS).filter(([f]) => from.some((x) => x.f === f)); let a = r() * lv.reduce((q, [, o]) => q + o, 0);
        const f = (lv.find(([, o]) => (a -= o) < 0) || lv[0] || [])[0]; from = from.filter((x) => x.f === f); }
      if (!from.length) break;
      const w = (x) => x.n * (kind === 'cat' && x.f !== 'c' ? 3 : 1);
      let at = r() * from.reduce((a, x) => a + w(x), 0);
      const x = from.find((y) => (at -= w(y)) < 0) || from[from.length - 1];
      had.add(x.id); L.left--; got.push(this.take(x));
    }
    return got;
  }
  /* one the owner put back goes out again under the number it had; else the next number never used */
  take(x) { x.n--; x.out[x.k] = (x.out[x.k] || 0) + 1; const b = x.back[x.k], no = b ? b.pop() : x.out[x.k]; if (b && !b.length) delete x.back[x.k]; return { k: x.k, no }; }

  async fetch(request) {
    const url = new URL(request.url), h = request.headers.get('x-u'), path = url.pathname;
    const say = (b, s = 200) => Response.json(b, { status: s });
    if (path.startsWith('/job/') && request.headers.get('x-job') === '1') return bankJob(this, path, request);   // copies and turning back (cardback.js), never from a reader: cardsRoute writes the headers itself
    if (path === '/img') {
      const t = await this.state.storage.get('pt:' + url.searchParams.get('t'));
      if (!t || t.exp < Date.now()) return new Response('gone', { status: 404 });
      const D = await this.site(), m = D.members[t.id];
      const r = await fetch(`${SITE}/${t.cut || m.ph}`, { cf: { cacheTtl: 86400 } });
      return new Response(r.body, { headers: { 'content-type': t.cut ? 'image/webp' : 'image/jpeg', 'cache-control': 'private, max-age=300' } });
    }
    if (path === '/peek') {   // what a link offers, for its picture and title in a chat: the cards only, never whose
      const t = await this.state.storage.get('o:' + String(url.searchParams.get('c') || ''));
      if (!t || t.exp < Date.now()) return say({ error: 'gone' }, 404);
      const o = { give: t.give, want: t.want, any: t.any || '' };
      return say({ ...o, ...words(o, await this.site()), data: url.searchParams.has('d') ? await this.site() : undefined });
    }
    if (path === '/ny/ok') return say({ ok: !!(await this.nyCap()) && !(await this.state.storage.get('nyoff')) });   // the boxes will open or not, never a figure: looked at after a deploy
    if (path === '/sets') {   // which sets are out, for the plain pages search engines read (scripts/make-card-pages.mjs): their names, never a figure
      const D = await this.site(); await this.onTime(D); return say({ sets: (await this.lot(D)).sets });
    }
    if (path === '/gift') {   // read signed out too, so nobody signs in for a link that has run out. How many are left is the owner's to know
      const g = await this.state.storage.get('g:' + String(url.searchParams.get('c') || ''));
      const k = g && g.ny && h ? ((await this.state.storage.get('nb:' + h)) || {})[g.ny] : '';   // that box opened already, on the night or by a link: nothing more to have here
      return g ? say({ name: g.name, each: g.each, st: k ? 'had' : giftSt(g, h), ...(g.ny ? { ny: g.ny } : {}), ...(k ? { k } : {}) }) : say({ error: 'none' }, 404);
    }
    if (!h) return say({ error: 'who' }, 401);
    const D = await this.site(); await this.onTime(D); if (!this.wko) this.wko = (await this.state.storage.get('wko')) || []; const day = thDay(), body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    let u = await this.user(h); const own = request.headers.get('x-own') === '1', ev = request.headers.get('x-ev') === '1';   // set by cardsRoute, from the sign-in
    const box = request.headers.get('x-box') || '', em = request.headers.get('x-mask') || '';
    /* the mailbox belongs to the first account that opened a pack with it */
    const sameBox = async (ask) => { if (!box || own) return false; const had = await this.state.storage.get('box:' + box); if (!had && !ask) await this.state.storage.put('box:' + box, h); return !!had && had !== h; };
    const me = async () => {
      const offers = (await this.openOf(u, h)).map((t) => ({ c: t.c, give: t.give, want: t.want, any: t.any || '', exp: t.exp }));
      u.of = offers.map((o) => o.c);
      const L = await this.lot(D), acts = await this.acts(h, own), evs = ckN ? ckN.evs : [];
      if (acts.some((a) => a.mine && a.mine.st === 'ok')) this.did(u, 'act');
      if (evs.length) u.evs = [...new Set([...(u.evs || []), ...evs])].slice(0, 60);   // the proof of a check-in goes after 120 days: which events they were stays here
      this.oshi(u, D, url.searchParams.get('o'), day); const bd = u.bg && !own && this.crowd() ? this.told(u) : this.award(u, h, D, L);
      return { album: u.c, badges: bd, ...(stop ? { hold: stop } : {}), ...(own ? { held: [...(await this.state.storage.list({ prefix: 'hold:' })).values()].filter((x) => !x.ok).length, lot: await this.lotSum(D), sch: await this.sched(), ny: await this.nySum(D), pick: await this.picks(day), wko: this.wkSum(), gifts: await this.gifts() } : {}), acts, packs: { ...this.packs(u, day, L), ...await this.boxes(D, h), ...(own ? { act: acts.reduce((a, x) => a + x.n.wait, 0) } : {}) }, offers, today: day, opened: u.n, same: await sameBox(true) };
    };

    const m0 = decodeURIComponent(em), gg = request.headers.get('x-gg') === '1' ? 1 : 0;
    if (em && !own && (path === '/me' || request.method === 'POST')) await this.seen(h, m0, request.headers.get('x-stem') || '', gg, box);
    if (!own && (path === '/me' || request.method === 'POST')) await this.note(h, request.method === 'POST' ? body.dv : url.searchParams.get('dv'), NOTED.has(path) ? netOf(request.headers.get('x-ip')) : '');   // one that is stopped too, so a new name is seen beside it
    const stop = own ? '' : await this.stopped(h, em && odd({ m: m0, g: gg }) ? domOf(m0) : '');
    if (stop && SHUT.has(path)) return say({ error: 'hold', why: stop }, 403);   // nothing is used up
    u = await this.user(h);   // read again: the notes above wait on more than the storage, and another request of theirs may have been let in meanwhile. What was read before it would be written over a card just given
    const ckIds = path === '/me' ? request.headers.get('x-ck-ids') : null, ckNew = request.headers.get('x-ck-days'), ckN = ckIds === null ? null : ckKnown(u, ckIds.split(',').filter(Boolean), ckNew && JSON.parse(decodeURIComponent(ckNew)), day); if (ckN && ckN.ask) return say({ error: 'days' }, 425);
    if (path === '/me' && own && !(await this.isOwner(h))) await this.state.storage.put('own', h);
    if (path === '/alike') { if (!own) return say({ error: 'owner' }, 403); return say(request.method === 'POST' ? body.m ? await this.askMail(body) : { error: 'bad' } : await this.alike(), request.method === 'POST' && !body.m ? 400 : 200); }
    if (path === '/same') { if (!own) return say({ error: 'owner' }, 403); if (request.method !== 'POST') return say(await this.same());
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))]; return ids.length && ids.length <= 5000 && ids.every((a) => /^[0-9a-f]{8,64}$/.test(a)) ? say(await this.clues(ids)) : say({ error: 'bad' }, 400); }
    if (path === '/gate') {
      if (!own) return say({ error: 'owner' }, 403);
      const ds = (l) => [...new Set((Array.isArray(l) ? l : []).map((x) => String(x).toLowerCase()))].filter((x) => /^[a-z0-9.-]{3,100}$/.test(x) && !known(x)).slice(0, 400);
      if (Array.isArray(body.no)) { const no = ds(body.no), play = Array.isArray(body.ok) ? ds(body.ok) : gateOf(await this.state.storage.get('gate')).ok, ok = play.filter((x) => !no.includes(x)), yes = ds(body.yes).filter((x) => !no.includes(x) && !ok.includes(x)); if (no.length || yes.length || ok.length || body.all === true) await this.state.storage.put('gate', { at: Date.now(), all: body.all === true, no, yes, ok }); else await this.state.storage.delete('gate'); }
      else if (body.on === true) await this.state.storage.put('gate', { at: Date.now() }); else if (body.on === false) await this.state.storage.delete('gate'); else return say({ error: 'bad' }, 400);
      return say(await this.alike());
    }
    if (path === '/hold/free') {   // those held by their name alone go free together, at the owner's word; those that share a device or were emptied stay, to be looked at
      if (!own || request.method !== 'POST') return say({ error: 'owner' }, 403);
      const st = this.state.storage, { ids } = await this.leftHeld(await st.get('gate'));
      for (const a of ids) { const x = await st.get('hold:' + a); if (x && !x.ok && !x.by) await st.delete('hold:' + a); }
      return say({ ...await this.alike(), n: ids.length });
    }
    if (path === '/hold' || path === '/hold/see' || path === '/hold/back') {
      if (!own) return say({ error: 'owner' }, 403);
      const st = this.state.storage, ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))]; if (!ids.length || ids.length > 5000 || ids.includes(h)) return say({ error: 'bad' }, 400);
      for (const a of ids) if (!/^[0-9a-f]{8,64}$/.test(a) || !(await st.get('em:' + a) || await st.get('hold:' + a))) return say({ error: 'bad' }, 400);
      if (path === '/hold') {
        if (typeof body.ok !== 'boolean') return say({ error: 'bad' }, 400);
        const put = {}; for (const a of ids) { const x = await st.get('hold:' + a); if (body.ok || !x || !x.by) put['hold:' + a] = { at: Date.now(), ...(body.ok ? { ok: 1 } : { by: 1 }) }; }
        await this.putAll(put); return say(await this.alike());
      }
      const c = { x: 0, g: 0, h: 0, c: 0, n: 0 }; let sum = 0; for (const a of ids) for (const [k, l] of Object.entries((await this.user(a)).s)) { c[fin(k)] += l.length; sum += l.length; }
      if (path === '/hold/see') {   // whom a swap was made with is noted nowhere, so only what went for nothing is told
        const to = {}, mine = new Set(ids); for (const [k, x] of await st.list({ prefix: 'gv:' })) { const [, a, b] = k.split(':'); if (mine.has(b) && !mine.has(a)) to[a] = (to[a] || 0) + cnt(x); }
        return say({ n: ids.length, sum, c, to: await Promise.all(Object.entries(to).sort((a, b) => b[1] - a[1]).map(async ([a, n]) => ({ m: ((await st.get('em:' + a)) || {}).m || '', n }))) });
      }
      /* all they hold goes back where it was drawn from, and they are held first, so nothing moves meanwhile. `sum` is what the owner was shown */
      if (!sum || sum !== Number(body.sum)) return say({ error: 'changed' }, 409);
      { const put = {}; for (const a of ids) { const x = await st.get('hold:' + a); if (!x || !x.by) put['hold:' + a] = { at: Date.now(), by: 1 }; } await this.putAll(put); }
      for (const a of ids) { const v = await this.user(a), l = Object.entries(v.s).flatMap(([k, nos]) => nos.map((no) => [k, no])); if (l.length) await st.put({ ['m:' + a]: v, ...await this.toLot(v, l) }); }
      return say({ ...await this.alike(), n: sum, lot: await this.lotSum(D) });
    }
    if (path === '/left') {
      if (!own) return say({ error: 'owner' }, 403);
      const s = await this.leftNow(D); return say(s.v === url.searchParams.get('v') ? { v: s.v } : { ...s, acts: await this.acts(h, own) });
    }
    if (path === '/plan') { if (!own) return say({ error: 'owner' }, 403); return say(await this.plan(D, day)); }
    if (path === '/find') {
      if (!own) return say({ error: 'owner' }, 403);
      const k = String(url.searchParams.get('k') || ''), L = await this.lot(D), out = {}, held = {}, at = []; let twice = 0;
      for (const x of [...L.all, ...await Promise.all(nyOf(D).map(async (s) => ({ out: (await this.state.storage.get('lot:' + s.id)) || {} })))]) for (const [q, n] of Object.entries(x.out)) if (n > 0) out[q] = n;
      const mask = async (id) => ((await this.state.storage.get('em:' + id)) || {}).m || '';
      for (let last = ''; ;) {   // a few hundred readers at a time: all of them at once would be too much to hold
        const l = await this.state.storage.list({ prefix: 'm:', limit: 400, ...(last ? { startAfter: last } : {}) });
        for (const [id, x] of l) { for (const [q, a] of Object.entries(x.s || {})) { held[q] = (held[q] || 0) + a.length; twice += a.length - new Set(a).size; } if (KEY.test(k) && ((x.s || {})[k] || []).length) at.push({ h: id.slice(2), n: x.s[k].length }); }
        if (l.size < 400) break; last = [...l.keys()].pop();
      }
      const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0), miss = [...new Set([...Object.keys(out), ...Object.keys(held)])].map((q) => ({ k: q, n: (out[q] || 0) - (held[q] || 0) })).filter((x) => x.n);
      let card = null;
      if (KEY.test(k)) {
        const offers = [], given = [];
        for (const [, t] of await this.state.storage.list({ prefix: 'o:' })) if (t.exp > Date.now() && t.give.includes(k)) offers.push({ m: await mask(t.from), gift: isGift(t), n: t.give.length, exp: t.exp });
        for (const [id, x] of await this.state.storage.list({ prefix: 'gv:' })) { const n = (x.k || []).filter((y) => y[0] === k).length; if (n) { const [, to, from] = id.split(':'); given.push({ from: await mask(from), to: await mask(to), n, at: x.at }); } }
        card = { out: out[k] || 0, at: await Promise.all(at.map(async (x) => ({ m: await mask(x.h), n: x.n }))), offers, given: given.sort((a, b) => b.at - a.at) };
      }
      return say({ out: sum(out), held: sum(held), miss, twice, card });
    }
    if (path === '/gave') {
      if (!own) return say({ error: 'owner' }, 403);
      const all = await this.state.storage.list({ prefix: 'gv:' }), old = [], sum = (x) => (x ? cnt(x) : 0), to = {};
      for (const [k, x] of all) { if (x.at < Date.now() - GAVE_KEEP) { old.push(k); all.delete(k); } }
      for (const k of old) await this.state.storage.delete(k);
      const ems = new Map(), em1 = async (id) => { if (!ems.has(id)) ems.set(id, (await this.state.storage.get('em:' + id)) || { m: '', s: '' }); return ems.get(id); };
      for (const [k, x] of all) {
        const [, a, b] = k.split(':'); if (b === h) continue;
        const A = await em1(a), B = await em1(b), like = !!A.s && A.s === B.s, back = sum(all.get(`gv:${b}:${a}`));
        if (like || !back) (to[a] = to[a] || []).push({ id: b, m: B.m, g: x.g, h: x.h, c: x.c, x: x.x || 0, ...(x.n ? { ny: x.n } : {}), back, like, at: x.at });
      }
      const n = async (id) => ((await this.state.storage.get('m:' + id)) || {}).n || 0;
      const can = async (x) => { const l = this.freeCards(await this.user(x.a), x.from.map((y) => all.get(`gv:${x.a}:${y.id}`))), c = { x: 0, g: 0, h: 0, c: 0, n: 0 }; l.forEach(([k]) => { c[fin(k)]++; }); return c; };
      const l = Object.entries(to).map(([a, from]) => ({ a, from, like: from.some((x) => x.like), sum: from.reduce((q, x) => q + sum(x), 0) })).filter((x) => x.like || x.sum >= GAVE_MIN)
        .sort((x, y) => y.like - x.like || y.from.length - x.from.length || y.sum - x.sum).slice(0, 50);
      return say({ pairs: all.size, to: await Promise.all(l.map(async (x) => ({ a: x.a, m: (await em1(x.a)).m, n: await n(x.a), sum: x.sum, by: x.from.length, can: await can(x), from: await Promise.all(x.from.sort((p, q) => q.like - p.like || sum(q) - sum(p)).slice(0, 30).map(async ({ id, ...y }) => ({ ...y, n: await n(id) }))) }))) });
    }
    /* the owner takes back what an account was given one way (their word, 27 Dec 2026). Cards it has passed on stay with whoever has them. An open
       offer that held one of them goes; the week's count stays as it was */
    if (path === '/gave/back') {
      if (!own) return say({ error: 'owner' }, 403);
      const a = String(body.a || ''), rows = /^[0-9a-z]+$/i.test(a) ? [...await this.state.storage.list({ prefix: `gv:${a}:` })] : [], take = [], em1 = async (id) => ((await this.state.storage.get('em:' + id)) || {}).s || '';
      for (const [k, x] of rows) {   // the same accounts the owner was shown
        const b = k.split(':')[2]; if (b === h || x.at < Date.now() - GAVE_KEEP) continue;
        const back = await this.state.storage.get(`gv:${b}:${a}`), like = back && await em1(a); if (!back || (like && like === await em1(b))) take.push([k, x]);
      }
      if (!take.length || a === h || take.reduce((q, [, x]) => q + cnt(x), 0) !== Number(body.sum)) return say({ error: 'changed' }, 409);
      const v = await this.user(a), go = this.freeCards(v, take.map(([, x]) => x)), lots = await this.toLot(v, go);
      await this.freeOf(v, a, day); await this.state.storage.put({ ['m:' + a]: v, ...lots });
      for (const [k] of take) await this.state.storage.delete(k);
      return say({ n: go.length, lot: await this.lotSum(D) });
    }
    if (path === '/me') { const r = await me(); if (ckN) r.packs.ckOk = ckN.ok; await this.saveUser(h, u); return say(r); }

    if (path === '/lot') {
      if (!own) return say({ error: 'owner' }, 403);
      const every = body.id === '*', sets = every ? D.series : D.series.filter((x) => x.id === body.id), of = {};
      for (const f of 'ghc') { of[f] = Number(body[f]); if (!Number.isInteger(of[f]) || of[f] < 0 || of[f] > 9999) return say({ error: 'number' }, 400); }
      if (!sets.length || !(of.g + of.h + of.c)) return say({ error: 'number' }, 400);
      const lots = (await this.state.storage.get('lots')) || {}, free = sets.filter((x) => !lots[x.id]);
      if (!free.length) return say({ error: 'fixed' }, 409);
      const cap = (await this.runs()).cap; if (cap && [...'ghc'].some((f) => of[f] > cap[f])) return say({ error: 'cap' }, 400);   // a released lot is never typed over; the next one is below
      this.moves++; await this.state.storage.put('lots', { ...lots, ...Object.fromEntries(free.map((x) => [x.id, of])) });
      return say({ sets: free.length, lot: await this.lotSum(D), packs: this.packs(u, day, await this.lot(D)) });
    }

    /* the next lot (the owner, 27 Dec 2026): every set at once or a few at a time, the levels they choose, the same number of every member
       in a set. A lot never holds more than its ceiling; one released in part is filled up before the set's next lot begins. `made` is how
       many cards those sets had when the owner looked: a request sent twice is refused, not added twice */
    if (path === '/lot/more' || path === '/ctr') {
      if (!own) return say({ error: 'owner' }, 403);
      const kind = path === '/ctr' ? 'ctr' : 'more', o = body.at === undefined ? await this.letOut(D, kind, body) : await this.setOut(D, kind, body); if (o.error) return say({ error: o.error }, o.s);
      if (o.put) { this.moves++; await this.state.storage.put(o.put); }
      return say({ n: o.n, sch: await this.sched(), lot: await this.lotSum(D), packs: this.packs(u, day, await this.lot(D)) });
    }
    if (path === '/lot/off') {   // one that was set for later, called off before its time
      if (!own) return say({ error: 'owner' }, 403);
      const l = await this.sched(), x = l.find((y) => y.id === String(body.id) && !y.end); if (!x) return say({ error: 'gone' }, 409);
      this.moves++; await this.state.storage.put('sch', l.filter((y) => y !== x)); return say({ sch: await this.sched() });
    }

    /* the hour the week's pack opens, every Saturday from the next one on or for that one alone. `w` is the Saturday the owner was shown: if it has opened meanwhile, nothing is saved */
    if (path === '/wk/at') {
      if (!own) return say({ error: 'owner' }, 403);
      const m = body.m; if (!Number.isInteger(m) || m < 0 || m > 1439) return say({ error: 'time' }, 400);
      if (body.w !== wkNext(this.wko)) return say({ error: 'moved', wko: this.wkSum() }, 409);
      const l = wkSet(this.wko, body.w, m, body.one === true); await this.state.storage.put('wko', l); this.wko = l;
      return say({ wko: this.wkSum(), packs: this.packs(u, day, await this.lot(D)) });
    }

    /* a few sets rested, or drawn from again: nothing is made and nothing taken back, so it can be done and undone as often as the owner likes */
    if (path === '/lot/rest') {
      if (!own) return say({ error: 'owner' }, 403);
      const ids = Array.isArray(body.ids) ? body.ids : [], till = body.till === null ? null : Number(body.till), lots = (await this.state.storage.get('lots')) || {}, sets = D.series.filter((x) => ids.includes(x.id) && lots[x.id]);
      if (!sets.length || sets.length !== ids.length || (till !== null && (!Number.isInteger(till) || till < 0 || (till && (till <= Date.now() || till > Date.now() + 60 * DAY))))) return say({ error: 'number' }, 400);
      const off = await this.resting(); for (const x of sets) { if (till === null) delete off[x.id]; else off[x.id] = till; }
      this.moves++; await this.state.storage.put('rest', off);
      return say({ lot: await this.lotSum(D), packs: this.packs(u, day, await this.lot(D)) });
    }

    /* the owner puts a card of theirs back (their word, 26 Dec 2026): it leaves their album and may be drawn by anyone again. What was
       made never changes, only what is left. A card promised in an open offer stays */
    /* the cat's name, or her look, changed once more than is free (the owner, 29 Dec 2026): a card of the reader's own, any one, goes back in the lot it
       came from. `id` is that cat and that change: asked again after a dropped line, no second card is taken */
    if (path === '/name' || path === '/look') {
      const what = path.slice(1), was = what === 'name' ? 'rn' : 'ln';
      const k = String(body.k || ''), id = String(body.id || ''), set = KEY.test(k) && D.series.find((x) => x.id === k.split(':')[0]);
      if (!set || !/^\d{1,14}-\d{1,4}$/.test(id)) return say({ error: 'bad' }, 400);
      if (u[was] === id) return say({ ok: 1, album: u.c });
      if (!(u.s[k] || []).length) return say({ error: 'not-yours' }, 409);
      const open = await this.openOf(u, h), held = open.flatMap((t) => t.give.flatMap((x, i) => (x === k ? [t.gn[i]] : []))), no = u.s[k].filter((x) => !held.includes(x)).pop();
      if (no === undefined) return say({ error: 'offer' }, 409); if (!this.keeps(u, open, k, [no])) return say({ error: 'locked' }, 409);
      const lots = await this.toLot(u, [[k, no]]); u[was] = id;
      await this.state.storage.put({ ['m:' + h]: u, ...lots, ...await this.noted(h, { t: what, c: what + ':' + id, out: [k], at: Date.now() }) });
      return say({ ok: 1, album: u.c });
    }
    if (path === '/lock') {
      const k = String(body.k || ''); if (!KEY.test(k)) return say({ error: 'bad' }, 400);
      const had = this.locked(u).filter((x) => x !== k);
      if (body.on) { if (!(u.s[k] || []).length) return say({ error: 'not-yours' }, 409); if (had.length >= LOCKS) return say({ error: 'many' }, 409); u.lk = [...had, k]; if (!this.keeps(u, await this.openOf(u, h), k, [])) return say({ error: 'offer' }, 409); }
      else u.lk = had;
      if (!u.lk.length) delete u.lk; await this.saveUser(h, u); return say({ packs: this.packs(u, day, await this.lot(D)) });
    }
    if (path === '/return') {
      if (!own) return say({ error: 'owner' }, 403);
      const k = String(body.k || ''), n = body.n === undefined ? 1 : Number(body.n), set = KEY.test(k) && anySet(D, k.split(':')[0]);
      if (!set || !Number.isInteger(n) || n < 1) return say({ error: 'bad' }, 400);
      if ((u.c[k] || 0) < n) return say({ error: 'not-yours' }, 409);
      const held = []; for (const c of u.of || []) { const t = await this.state.storage.get('o:' + c); if (t && t.exp > Date.now()) t.give.forEach((x, i) => { if (x === k) held.push(t.gn[i]); }); }
      const go = u.s[k].filter((x) => !held.includes(x)).slice(-n);
      if (go.length < n) return say({ error: 'offer' }, 409); if (!this.keeps(u, await this.openOf(u, h), k, go)) return say({ error: 'locked' }, 409);
      const out = (await this.state.storage.get('lot:' + set.id)) || {}, back = (await this.state.storage.get('back:' + set.id)) || {};
      u.s[k] = u.s[k].filter((x) => !go.includes(x)); u.c[k] = u.s[k].length; if (!u.c[k]) { delete u.c[k]; delete u.s[k]; }
      for (const x of go) if ((u.mk || {})[k]) delete u.mk[k][x];
      out[k] -= n; back[k] = [...(back[k] || []), ...go];
      this.moves++; await this.state.storage.put({ ['m:' + h]: u, ['lot:' + set.id]: out, ['back:' + set.id]: back });
      return say({ n, album: u.c, lot: await this.lotSum(D), packs: this.packs(u, day, await this.lot(D)) });
    }

    /* activities */
    if (path === '/act/new') {
      if (!own) return say({ error: 'owner' }, 403);
      const name = line(body.name, 60), how = line(body.how, 300), from = String(body.from || ''), days = Number(body.days), old = (await this.state.storage.get('acts')) || [];
      if (!name || !how || !/^\d{4}-\d{2}-\d{2}$/.test(from) || Number.isNaN(Date.parse(from)) || ![3, 7, 14, 30].includes(days)) return say({ error: 'bad' }, 400);
      if (old.length >= ACT_KEEP) {   // the oldest finished one goes, with what was sent to it, but never one with a clip still waiting
        let drop = ''; for (const c of [...old].reverse()) { const a = await this.state.storage.get('ac:' + c), l = [...await this.state.storage.list({ prefix: `as:${c}:` })]; if ((!a || a.end || a.exp < Date.now()) && !l.some(([, x]) => x.st === 'wait')) { drop = c; for (const [k, x] of l) { await this.state.storage.delete(k); for (const y of [x, ...(x.old || [])]) if (short(y.url)) await this.state.storage.delete('cl:' + y.url); } break; } }
        if (!drop) return say({ error: 'many' }, 409); await this.state.storage.delete('ac:' + drop); old.splice(old.indexOf(drop), 1);
      }
      const c = code8(); await this.state.storage.put({ ['ac:' + c]: { name, how, from, at: Date.now(), exp: Date.now() + days * DAY }, acts: [c, ...old] });
      return say({ acts: await this.acts(h, own) });
    }
    if (path === '/act/end') {
      if (!own) return say({ error: 'owner' }, 403);
      const k = 'ac:' + String(body.c || ''), a = await this.state.storage.get(k); if (a) { a.end = 1; await this.state.storage.put(k, a); }
      return say({ acts: await this.acts(h, own) });
    }
    /* its words or its last day put right after it was opened (the owner, 30 Dec 2026). The last day counts to its end, Thai time; one whose time ran out opens again
       with a later day, one the owner closed by hand stays closed. Nothing sent to it is touched */
    if (path === '/act/edit') {
      if (!own) return say({ error: 'owner' }, 403);
      const k = 'ac:' + String(body.c || ''), a = await this.state.storage.get(k); if (!a) return say({ error: 'gone' }, 404);
      const day = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().slice(0, 10) === t;
      const name = line(body.name, 60), how = line(body.how, 300), from = String(body.from || ''), to = a.end ? '' : String(body.to || ''), exp = to ? Date.parse(to + 'T23:59:59.999+07:00') : a.exp;
      if (!name || !how || !day(from) || (to && !day(to))) return say({ error: 'bad' }, 400);
      if (to && exp < Date.now()) return say({ error: 'past' }, 400);
      if (to && exp > Date.now() + 366 * DAY) return say({ error: 'far' }, 400);
      if (to && from > to) return say({ error: 'order' }, 400);
      await this.state.storage.put(k, { ...a, name, how, from, exp });
      return say({ acts: await this.acts(h, own) });
    }
    if (path === '/act/send') {
      if (!ev) return say({ error: 'verify' }, 403);
      if (await sameBox()) return say({ error: 'same-box' }, 403);
      const c = String(body.c || ''), a = await this.state.storage.get('ac:' + c), k = `as:${c}:${h}`, was = await this.state.storage.get(k), url = clipUrl(line(body.url, 600));
      if (!a || a.end || a.exp < Date.now()) return say({ error: 'ended' }, 409);
      if (was && was.st === 'ok') return say({ error: 'had' }, 409);
      if (!url) return say({ error: 'link' }, 400);
      /* the same reader once more after being turned down (the owner, 29 Dec 2026): the clips before stay with the new one, the last three of them with why, and `tries` says which time this is */
      const again = !!was && was.st === 'no', old = again ? [...(was.old || []), { url: was.url || '', why: was.why || '', at: was.at }].slice(-3) : (was && was.old) || [], tries = again ? (was.tries || 1) + 1 : (was && was.tries) || 1;
      const put = { [k]: { url, uh: await uidHash('clip:' + url), at: Date.now(), st: 'wait', ...(tries > 1 ? { old, tries } : {}) } };
      if (!was || was.st !== 'wait') put.actNew = ((await this.state.storage.get('actNew')) || 0) + 1;   // for the owner's bell (push.js, clipTick); a link changed while it waits is not a new clip
      if (again) put.actRe = ((await this.state.storage.get('actRe')) || 0) + 1;
      await this.state.storage.put(put); this.moves++;
      return say({ acts: await this.acts(h, own) });
    }
    if (path === '/act/seen') {
      const k = `as:${String(body.c || '')}:${h}`, e = await this.state.storage.get(k); if (e && e.nw) { delete e.nw; await this.state.storage.put(k, e); }
      return say({ acts: await this.acts(h, own) });
    }
    if (path === '/act/list') { if (!own) return say({ error: 'owner' }, 403); return say({ list: await this.actList(String(url.searchParams.get('c') || '')), stock: (await this.actStock(D)).n, ask: (await this.actAsk()).length }); }
    /* the short links: which are to be followed, then what they led to. Following is done outside the bank (cardsRoute), so nobody's pack waits for another site */
    if (path === '/act/ask') { if (!own) return say({ error: 'owner' }, 403); return say({ l: (await this.actAsk()).slice(0, CLIP_ASK) }); }
    if (path === '/act/names') {
      if (!own) return say({ error: 'owner' }, 403);
      const C = await this.clips(), may = new Set(await this.actAsk(C));
      for (const [u, x] of Array.isArray(body.got) ? body.got : []) if (may.has(u)) await this.state.storage.put('cl:' + u, x ? { i: x.i, n: x.n } : { x: Date.now(), t: ((C.cl.get('cl:' + u) || {}).t || 0) + 1 });
      return say({ list: await this.actList(String(body.c || '')), ask: (await this.actAsk()).length });
    }
    if (path === '/act/find') { if (!own) return say({ error: 'owner' }, 403); const u = clipUrl(line(body.url, 600)); if (!u) return say({ error: 'link' }, 400); return say(await this.actFind(u, body.got)); }
    /* the owner's answer. A clip passed has a card drawn for it, any Gold or Holo not let out as likely as any other, and it is in the reader's album at once; all in one write */
    if (path === '/act/judge') {
      if (!own) return say({ error: 'owner' }, 403);
      const c = String(body.c || ''), a = String(body.a || ''), key = `as:${c}:${a}`, e = /^[0-9a-z]+$/i.test(a) && await this.state.storage.get(key);
      if (!e || e.st !== 'wait' || e.at !== Number(body.at)) return say({ error: 'changed' }, 409);   // answered already, or another clip has come since the owner looked
      let drawn = ''; const put = {}, mark = { url: e.url, uh: e.uh, at: e.at, done: Date.now(), nw: 1, ...(e.tries ? { old: e.old, tries: e.tries } : {}) };
      if (body.ok === true) {
        const st = await this.actStock(D); let i = Math.floor(Math.random() * (st.n.g + st.n.h)); const x = st.l.find((y) => (i -= y.n) < 0);
        if (!x) return say({ error: 'none-left' }, 409);
        const { k, n } = x, sid = k.split(':')[0]; drawn = k;
        const out = (await this.state.storage.get('lot:' + sid)) || {}, back = (await this.state.storage.get('back:' + sid)) || {}, got = this.take({ k, n, out, back }), v = a === h ? u : await this.user(a);
        v.c[k] = (v.c[k] || 0) + 1; v.s[k] = [...(v.s[k] || []), got.no].sort((x, y) => x - y); st.sp[k] = (st.sp[k] || 0) + 1; this.did(v, 'act'); this.moves++;
        Object.assign(put, { ['m:' + a]: v, ['lot:' + sid]: out, ['back:' + sid]: back, sp: st.sp, [key]: { ...mark, st: 'ok', k } }, await this.noted(a, { t: 'act', c: 'act:' + c, in: [k], at: Date.now(), f: 1 }));
      } else put[key] = { ...mark, st: 'no', why: line(body.why, 160) };
      await this.state.storage.put(put);
      return say({ ...(drawn ? { k: drawn } : {}), list: await this.actList(c), stock: (await this.actStock(D)).n, lot: await this.lotSum(D), acts: await this.acts(h, own) });
    }

    /* packs handed out by a link (the owner, 27 Dec 2026): as many as the owner says, one an account, the first to come. Taking one and
       opening it are two steps, so a pack taken is theirs even if they close the page. Requests come one at a time, so none is given twice */
    if (path === '/gift/new') {
      if (!own) return say({ error: 'owner' }, 403);
      const ny = body.ny ? nyOf(D).find((s) => s.id === body.ny) : null, n = Number(body.n), each = ny ? 1 : Number(body.each), days = Number(body.days), name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40), L = await this.lot(D);
      if (!Number.isInteger(n) || n < 1 || n > GIFT_MAX || ![1, 5].includes(each) || ![1, 3, 7, 30].includes(days)) return say({ error: 'number' }, 400);
      if (body.ny && (!ny || !nyOver(ny))) return say({ error: 'bad' }, 400);   // while its hours last the box is open to everyone
      const old = await this.gifts(); if (n * each > (ny ? await this.nyCap() - await this.nyOut(ny.id) - old.filter((g) => g.ny === ny.id && g.st === 'ok').reduce((a, g) => a + g.n - g.got, 0) : L.left)) return say({ error: 'lot' }, 409);
      const c = code8(), over = old.length + 1 - GIFT_KEEP;
      const drop = over > 0 ? old.filter((g) => g.st !== 'ok').slice(-over).map((g) => g.c) : [];   // the oldest finished ones make room, never one still open
      if (over > drop.length) return say({ error: 'many' }, 409);
      await this.state.storage.put({ ['g:' + c]: { n, each, ...(ny ? { ny: ny.id } : {}), name, at: Date.now(), exp: Date.now() + days * DAY, got: [] }, gifts: [c, ...old.map((g) => g.c).filter((x) => !drop.includes(x))] });
      for (const x of drop) await this.state.storage.delete('g:' + x);
      return say({ code: c, gifts: await this.gifts() });
    }
    if (path === '/gift/end') {
      if (!own) return say({ error: 'owner' }, 403);
      const c = String(body.c || ''), g = await this.state.storage.get('g:' + c);
      if (g) { g.end = 1; await this.state.storage.put('g:' + c, g); }
      return say({ gifts: await this.gifts() });
    }
    if (path === '/gift/take') {
      if (!ev) return say({ error: 'verify' }, 403);
      if (await sameBox()) return say({ error: 'same-box' }, 403);
      const c = String(body.c || ''), g = await this.state.storage.get('g:' + c), st = g && !g.ny ? giftSt(g, h) : 'none';
      if (st !== 'ok') return say({ error: st }, 409);
      g.got.push(h); u.gf = [...(u.gf || []), { c, each: g.each, name: g.name }];
      await this.state.storage.put({ ['g:' + c]: g, ['m:' + h]: u });
      return say({ packs: this.packs(u, day, await this.lot(D)), ...(own ? { gifts: await this.gifts() } : {}) });
    }

    if (path === '/ny') {
      if (!ev) return say({ error: 'verify' }, 403);
      if (await sameBox()) return say({ error: 'same-box' }, 403);
      const [r, s] = await this.nyTake(D, h, String(body.id || ''), body.o, String(body.c || ''));
      return say(own && body.c && !s ? { ...r, gifts: await this.gifts(), ny: await this.nySum(D) } : r, s);
    }
    if (path === '/ny/cap') {   // how many a box may give, typed by the owner and told to nobody else
      if (!own || request.method !== 'POST') return say({ error: 'owner' }, 403);
      if (!Number.isInteger(body.n) || body.n < 1 || body.n > 999999) return say({ error: 'bad' }, 400);
      await this.state.storage.put('nycap', body.n); this.nyN = (this.nyN || 0) + 1; return say({ ny: await this.nySum(D) });
    }
    if (path === '/ny/off') {   // the owner stops the boxes, or lets them go on: for trouble on the night
      if (!own || request.method !== 'POST') return say({ error: 'owner' }, 403);
      if (body.off === true) await this.state.storage.put('nyoff', 1); else await this.state.storage.delete('nyoff'); this.nyN = (this.nyN || 0) + 1;
      return say({ ny: await this.nySum(D) });
    }
    if (path === '/open') {
      if (!ev) return say({ error: 'verify' }, 403);   // nothing is used up: the pack waits
      if (await sameBox()) return say({ error: 'same-box' }, 403);
      const kind = String(body.kind || ''), L = await this.lot(D); let many = kind === 'wk' ? 5 : 1; const pick = kind === 'wk' ? 0 : kind === 'dy' && !byDay(u, day) ? 1 : -1;   // the week is chosen by this one
      if (kind === 'wk' && Date.now() < wkOpen(this.wko, weekOf(day))) return say({ error: 'shut', at: wkOpen(this.wko, weekOf(day)) }, 409);   // before its hour
      if (!L.left) return say({ error: L.none ? 'soon' : 'sold-out' }, 409);   // nothing is used up: the pack waits for the next set
      if (kind === 'wk') { if (hadWeek(u, day) || byDay(u, day)) return say({ error: 'used' }, 409); u.wk = weekOf(day); }
      else if (kind === 'dy') { if (daySt(u, day) !== 'ready') return say({ error: 'used' }, 409); u.dy = { w: weekOf(day), d: day }; }
      else if (kind === 'ch') { if (!u.ch || u.ch.day !== day || u.ch.st !== 'passed') return say({ error: 'not-yet' }, 409); u.ch.st = 'opened'; }
      else if (kind === 'ck') {
        const d = String(body.d || '');   // the day checked in on
        if (!d || request.headers.get('x-ck') !== d || u.ck.includes(d)) return say({ error: 'no' }, 409);
        u.ck = [...u.ck, d].slice(-500);
      } else if (kind === 'cat') {
        const days = Array.isArray(body.days) ? body.days.map(String).sort() : [];   // any five, each its own day, none used before and none still to come
        const ok = days.length === CAT_EVERY && days.every((d, i) => isDay(d) && d <= day && d > (i ? days[i - 1] : catUsed(u)));
        if (!ok || (u.cat && addDays(u.cat, CAT_EVERY) > day)) return say({ error: 'no' }, 409);
        u.cat = day; u.catTo = days[CAT_EVERY - 1];
      } else if (kind === 'gift') {
        const g = (u.gf || []).find((x) => x.c === body.c); if (!g) return say({ error: 'used' }, 409);
        u.gf = u.gf.filter((x) => x !== g); many = g.each;
      } else if (kind === 'bd') {
        this.award(u, h, D, L); if (!this.due(u)) return say({ error: 'not-yet' }, 409); if (u.bo === day) return say({ error: 'used' }, 409); u.bk = (u.bk || 0) + 1; u.bo = day;   // one a day, the rest kept (the owner, 27 Dec 2026)
      } else if (kind === 'bx') {
        if (this.boxSt(u, day) !== 'won') return say({ error: 'not-yet' }, 409); u.bx = { ...u.bx, o: 1 };
      } else return say({ error: 'kind' }, 400);
      const cards = this.draw(L, kind, many);
      for (const c of cards) { u.c[c.k] = (u.c[c.k] || 0) + 1; u.s[c.k] = [...(u.s[c.k] || []), c.no].sort((a, b) => a - b); }
      u.n = (u.n || 0) + 1; this.oshi(u, D, body.o, day, true); if (day.slice(5) === '01-01') this.did(u, 'ny'); const bd = this.award(u, h, D, L);
      this.moves++; await this.state.storage.put({ ['m:' + h]: u, use: await this.used(day, kind, cards.length), ...(pick < 0 ? {} : { pick: await this.picked(day, pick) }), ...Object.fromEntries(L.all.filter((x) => cards.some((c) => c.k.startsWith(x.set.id + ':'))).flatMap((x) => [['lot:' + x.set.id, x.out], ['back:' + x.set.id, x.back]])) });   // the reader's cards and the heap, together
      return say({ cards: cards.map((c) => ({ k: c.k })), album: u.c, badges: bd, ...(own ? { lot: await this.lotSum(D) } : {}), packs: this.packs(u, day, L) });
    }

    /* one of two boxes, once a day: right is a pack, wrong is nothing, and either is as likely. Settled here and only once it has been picked, so nothing sent before gives it away */
    if (path === '/box') {
      if (!ev) return say({ error: 'verify' }, 403);
      if (await sameBox()) return say({ error: 'same-box' }, 403);
      if (body.side !== 'l' && body.side !== 'r') return say({ error: 'bad' }, 400);
      const L = await this.lot(D), st = this.boxSt(u, day); if (st !== 'ready') return say({ error: 'tried', st, packs: this.packs(u, day, L) }, 409);
      if (!L.left) return say({ error: L.none ? 'soon' : 'sold-out' }, 409);
      const w = crypto.getRandomValues(new Uint8Array(1))[0] & 1; u.bx = { d: day, w }; await this.saveUser(h, u);
      return say({ win: !!w, packs: this.packs(u, day, L) });
    }

    /* the daily challenge: one try a day, a question at a time, each timed */
    if (path === '/ch/sum') { const s = u.ch && u.ch.day === day && summary(u.ch, D, await this.chQs(u.ch.type, D, day, h)); return s ? say(s) : say({ error: 'none' }, 404); }
    if (path === '/ch/start') {
      if (u.ch && u.ch.day === day && u.ch.st === 'playing') {   // back after a reload: the same question, its clock still running
        if (Date.now() - u.ch.t0 > (limOf(u.ch) + 2 + (CH[u.ch.type].rest || 0) * 2) * 1000) { u.ch.log = [...(u.ch.log || []), [-1, limOf(u.ch) * 1000, 0, 1]]; u.ch.st = 'failed'; await this.saveUser(h, u); return say({ error: 'tried', st: 'failed' }, 409); }
        const t = u.ch.type, qq = await this.chQs(t, D, day, h);
        return say({ ...(await this.ask(t, qq, u, u.ch.i)), left: Math.max(0, limOf(u.ch) * 1000 - (Date.now() - u.ch.t0)) });
      }
      if (u.ch && u.ch.day === day) return say({ error: 'tried', st: u.ch.st }, 409);
      const type = chType() === 'shadow' && !body.sh ? 'quiz' : chType();   // a page left open from before the shadow game cannot draw it: the quiz, as it was
      const qs = await this.chQs(type, D, day, h, true, (await this.lot(D)).sets);
      const orders = qs.map((q) => (q.opts ? shuffle(q.opts.map((_, i) => i), dice) : null));
      u.ch = { day, st: 'playing', type, lim: CH[type].limit, i: 0, orders, t0: Date.now(), log: [] };
      await this.saveUser(h, u);
      return say(await this.ask(type, qs, u, 0));
    }
    if (path === '/ch/answer') {
      if (!u.ch || u.ch.day !== day || u.ch.st !== 'playing') return say({ error: 'no' }, 409);
      const type = u.ch.type, qs = await this.chQs(type, D, day, h);
      const i = u.ch.i, q = qs[i], rest = i ? (CH[type].rest || .45) * 1000 : 0, late = Date.now() - u.ch.t0 > (limOf(u.ch) + 2 + (CH[type].rest || 0) * 2) * 1000;
      let right, good;
      if (type === 'order') {
        right = q.right; const a = Array.isArray(body.a) ? body.a.map(String) : [];
        good = !late && a.length === right.length && a.every((x, j) => x === right[j]);
      } else {
        right = u.ch.orders[i].indexOf(0); good = !late && Number(body.a) === right;
      }
      /* the time they took, without the moment the page rests on a right answer before the next question */
      const took = Math.min(limOf(u.ch) * 1000, Math.max(100, Date.now() - u.ch.t0 - rest)), said = type === 'order' ? (Array.isArray(body.a) ? body.a : []).map(String).slice(0, right.length) : Number.isInteger(body.a) ? body.a : -1;
      u.ch.log = [...(u.ch.log || []), [said, took, good ? 1 : 0, late || said === -1 || (type === 'order' && said.length < right.length) ? 1 : 0]];
      if (!good) { u.ch.st = 'failed'; await this.saveUser(h, u); return say({ ok: false, late, right, i, sum: summary(u.ch, D, qs) }); }
      u.ch.i = i + 1;
      if (u.ch.i >= qs.length) { u.ch.st = 'passed'; this.did(u, 'ace'); await this.saveUser(h, u); return say({ ok: true, i, passed: true, sum: summary(u.ch, D, qs) }); }
      u.ch.t0 = Date.now();
      await this.saveUser(h, u);
      return say({ ok: true, i, next: await this.ask(type, qs, u, u.ch.i) });
    }

    /* trades and gifts, by a link */
    if (path === '/trade/log') return say({ l: ((await this.state.storage.get('hs:' + h)) || []).map(({ c, ...x }) => x) });
    if (path === '/trade/new') {
      const give = (Array.isArray(body.give) ? body.give : []).map(String), want = (Array.isArray(body.want) ? body.want : []).map(String);
      if (!give.length || give.length > GIVE_MAX || want.length > 5 || ![...give, ...want].every((k) => KEY.test(k))) return say({ error: 'bad' }, 400);
      const any = body.any ? String(body.any) : '';
      if (!fair(give, want, any)) return say({ error: 'rule' }, 400);
      if (!own && isGift({ want, any }) && give.length > GET_FREE) return say({ error: 'many' }, 400);
      const need = {}; give.forEach((k) => { need[k] = (need[k] || 0) + 1; });
      if (Object.entries(need).some(([k, n]) => (u.c[k] || 0) < n)) return say({ error: 'not-yours' }, 409);
      const gift = isGift({ want, any }); let same = 0;   // how many of its own kind are open
      const open = [], out = {}, was = await this.openOf(u, h); for (const t of was) { open.push(t.c); same += isGift(t) === gift; t.give.forEach((k, i) => { (out[k] = out[k] || []).push(t.gn[i]); }); }
      /* which one of several goes: the highest number not already in another open offer, so the low ones stay */
      const mineN = {}, gn = give.map((k) => { const own = [...u.s[k]].reverse().filter((x) => !(mineN[k] || []).includes(x)), n = own.find((x) => !(out[k] || []).includes(x)) || own[0]; (mineN[k] = mineN[k] || []).push(n); return n; });
      if (same >= GIVE_OPEN) return say({ error: 'busy' }, 429);
      if (Object.keys(mineN).some((k) => !this.keeps(u, was, k, mineN[k]))) return say({ error: 'locked' }, 409);
      const c = code8();
      await this.state.storage.put('o:' + c, { from: h, give, gn, want, any, exp: Date.now() + TRADE_TTL });
      u.of = [...open, c];
      await this.saveUser(h, u);
      return say({ code: c });
    }
    if (path === '/trade') {
      const c = String(url.searchParams.get('c') || ''), t = await this.state.storage.get('o:' + c);
      if (!t || t.exp < Date.now()) return say({ error: 'gone' }, 404);
      const has = (who, ks) => { const n = {}; ks.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return Object.entries(n).every(([k, x]) => (who.c[k] || 0) >= x); };
      const from = await this.user(t.from), lk = this.locked(u), lock = t.from !== h && !t.any && t.want.some((k) => lk.includes(k) && (u.c[k] || 0) < 2);
      const enough = t.any ? Object.entries(u.c).reduce((a, [k, n]) => a + (fin(k) === t.any ? n - (lk.includes(k) ? 1 : 0) : 0), 0) >= payOf(t.give, t.any) : has(u, t.want);
      const free = {}; if (isGift(t) && t.from !== h && !own && !(await this.isOwner(t.from))) { free.free = Math.max(0, GET_FREE - (await this.freeOf(u, h, day)).n); }
      return say({ ...free, ...(lock ? { lock } : {}), give: t.give, want: t.want, any: t.any || '', exp: t.exp, mine: t.from === h, can: t.from !== h && enough, still: t.give.every((k, i) => (from.s[k] || []).includes(t.gn[i])) });
    }
    if (path === '/trade/accept') {
      const c = String(body.c || ''), t = await this.state.storage.get('o:' + c);
      if (!t || t.exp < Date.now()) return say({ error: 'gone' }, 404);
      if (t.from === h) return say({ error: 'mine' }, 409);
      const free = isGift(t) && !own && !(await this.isOwner(t.from)) ? await this.freeOf(u, h, day) : null;
      if (free && t.give.length > GET_FREE - free.n) return say({ error: 'free', free: Math.max(0, GET_FREE - free.n) }, 429);
      const from = await this.user(t.from);
      const count = (ks) => { const n = {}; ks.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return n; };
      const want = t.any ? (Array.isArray(body.pay) ? body.pay : []).map(String) : t.want;
      if (t.any && (want.length !== payOf(t.give, t.any) || !want.every((k) => KEY.test(k) && fin(k) === t.any))) return say({ error: 'pay' }, 400);
      const w = count(want);
      if (t.give.some((k, i) => !(from.s[k] || []).includes(t.gn[i]))) return say({ error: 'gone-cards' }, 409);
      if (Object.entries(w).some(([k, n]) => (u.c[k] || 0) < n)) return say({ error: 'not-yours' }, 409);
      const move = (a, b, k, no) => { a.s[k] = a.s[k].filter((x) => x !== no); b.s[k] = [...(b.s[k] || []), no].sort((x, y) => x - y);
        const m = (a.mk || {})[k]; if (m && m[no]) { ((b.mk = b.mk || {})[k] = b.mk[k] || {})[no] = m[no]; delete m[no]; if (!Object.keys(m).length) delete a.mk[k]; }   // whose packs it has counted for goes along
        for (const p of [a, b]) { p.c[k] = p.s[k].length; if (!p.c[k]) { delete p.c[k]; delete p.s[k]; } } };
      const wn = want.map((k, i) => { const at = want.slice(0, i).filter((x) => x === k).length; return u.s[k][u.s[k].length - 1 - at]; });
      if (u.lk && want.length) { const open = await this.openOf(u, h); if (Object.keys(w).some((k) => !this.keeps(u, open, k, wn.filter((_, i) => want[i] === k)))) return say({ error: 'locked' }, 409); }
      t.give.forEach((k, i) => move(from, u, k, t.gn[i])); want.forEach((k, i) => move(u, from, k, wn[i]));
      from.of = (from.of || []).filter((x) => x !== c); if (free) free.n += t.give.length;
      await this.state.storage.delete('o:' + c);
      if (isGift(t)) this.did(from, 'give'); else { this.did(from, 'swap'); this.did(u, 'swap'); }
      const L = await this.lot(D); this.award(from, t.from, D, L); const bd = this.award(u, h, D, L), log = {};
      if (isGift(t) && !own) { const at = `gv:${h}:${t.from}`, x = (await this.state.storage.get(at)) || { g: 0, h: 0, c: 0 }; t.give.forEach((k) => { const f = fin(k); x[f] = (x[f] || 0) + 1; }); x.k = [...(x.k || []), ...t.give.map((k, i) => [k, t.gn[i]])]; x.at = Date.now(); log[at] = x; }
      const now = Date.now(), theirs = await this.noted(t.from, isGift(t) ? { t: 'gave', c, out: t.give, at: now, f: 1 } : { t: 'swap', c, out: t.give, in: want, at: now, f: 1 }), mine = await this.noted(h, isGift(t) ? { t: 'got', c, in: t.give, at: now } : { t: 'swap', c, out: want, in: t.give, at: now });
      await this.state.storage.put({ ['m:' + t.from]: from, ['m:' + h]: u, ...log, ...theirs, ...mine });
      return say({ ok: true, album: u.c, badges: bd, packs: this.packs(u, day, L), got: t.give, gave: want });
    }
    if (path === '/trade/cancel') {
      const c = String(body.c || ''), t = await this.state.storage.get('o:' + c);
      if (t && t.from === h) { await this.state.storage.put(await this.noted(h, t.exp > Date.now() ? ended('off', { c, ...t }, Date.now()) : ended('end', { c, ...t }, t.exp))); await this.state.storage.delete('o:' + c); }
      u.of = (u.of || []).filter((x) => x !== c); await this.saveUser(h, u);
      return say({ ok: true });
    }
    return say({ error: 'where' }, 404);
  }

  /* a reader's questions of the day: dealt when they start, then kept as they are till their next. What they have been asked, and when, is remembered
     for each reader (`aq:`), so none comes round to them again before the rest have (quiz.js) */
  async chQs(type, D, day, h, start, sets) {
    const at = 'cq:' + h, had = await this.state.storage.get(at); if (had && had.day === day && had.type === type) return had.qs;
    if (!start) return chOld(type, D, day);   // begun before the change
    const asked = (await this.state.storage.get('aq:' + h)) || {}, qs = type === 'shadow' ? dealShadow(D, day, asked, undefined, sets) : (type === 'photo' ? dealPhoto : type === 'order' ? dealOrder : dealQuiz)(D, day, asked);
    await this.state.storage.put({ [at]: { day, type, qs }, ['aq:' + h]: asked });
    return qs;
  }

  async ask(type, qs, u, i) {
    let tok = null;
    if (type === 'photo' || type === 'shadow') {
      tok = code8() + code8();
      await this.state.storage.put('pt:' + tok, { id: qs[i].photo, ...(qs[i].cut ? { cut: qs[i].cut } : {}), exp: Date.now() + 5 * 60e3 });
    }
    return { type, n: qs.length, i, limit: limOf(u.ch), q: showQ(type, qs[i], u.ch.orders[i], tok) };
  }
}

/* ---------- the route ---------- */
/* An account verifies its e-mail as it is made (the owner, 27 Dec 2026), so the cards never ask. Accounts from before the step count as they
   are. The day is `VERIFY_FROM` in index.html too; the key is the site's own public one. Throws when Firebase cannot be asked */
const VERIFY_FROM = Date.parse('2026-12-27T01:54:00+07:00'), FB_KEY = 'AIzaSyDnh4nwoEyJor6GHFyZL8CqWhq5xVcejOg';
async function settled(claims, request) {
  if (claims.email_verified === true || (((claims.firebase || {}).identities || {})['google.com'] || []).length || claims.auth_time * 1000 < VERIFY_FROM) return true;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FB_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') }) });
  const u = r.ok && ((await r.json()).users || [])[0]; if (!u) throw new Error('lookup ' + r.status);
  if (u.emailVerified === true) claims.email_verified = true;   // what Firebase says now goes before what the sign-in said, so `mailOf` knows the mailbox
  return Number(u.createdAt) < VERIFY_FROM || u.emailVerified === true;
}
async function uidHash(uid) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('48thdb-cards:' + uid));
  return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

/* an address boiled down: `box`, the mailbox it lands in (a +tag never changes that, nor do dots at Gmail); `stem`, its letters alone, so
   fan01 and fan.02 meet; `mask`, what the owner is shown. Only the hashes and the mask leave this function */
async function mailOf(claims) {
  const mail = String(claims.email || '').trim().toLowerCase(), at = mail.lastIndexOf('@'); if (at < 1) return null;
  let dom = mail.slice(at + 1), loc = mail.slice(0, at).split('+')[0]; if (dom === 'googlemail.com') dom = 'gmail.com';
  const flat = dom === 'gmail.com' ? loc.replace(/\./g, '') : loc, stem = loc.replace(/[^\p{L}]/gu, ''), end = (/\d+$/.exec(loc) || [''])[0].slice(-4), gg = (((claims.firebase || {}).identities || {})['google.com'] || [])[0];
  return { box: claims.email_verified === true ? await uidHash('box:' + flat + '@' + dom) : gg ? await uidHash('google:' + gg) : '',   // an address not verified could be anyone's
    stem: stem.length >= 4 ? await uidHash('stem:' + stem) : '', gg: !!gg, mask: `${loc.slice(0, Math.min(4, Math.ceil(loc.length / 2)))}•••${end}@${dom}` };
}

const EV = /^ev-[\w-]{1,100}$/;
/* the days this account really checked in (the proof is kept 120 days; the owner's test check-ins keep none), from the day keys and, for check-ins made before there were any, from
   the time on the page's own stamps. Looked up once and then kept by the bank (`ckKnown`): asked for with every look at the cards, the lists alone came to most of the bill (2 Jan 2027) */
async function stampDays(env, uid, ids) {
  const pre = `ckd:${uid}:`, days = {}, [keys, old] = await Promise.all([env.IAM.list({ prefix: pre }), Promise.all(ids.map(async (e) => [e, await stampDay(env, e, uid)]))]);
  for (const [e, d] of old) if (d) days[d] = e;
  await Promise.all(keys.keys.map(async ({ name }) => { days[name.slice(pre.length)] = await env.IAM.get(name) || ''; }));
  return { days, got: old.filter(([, d]) => d).map(([e]) => e) };
}
/* a check-in just made, told to the bank at once (checkin.js) */
export const ckTell = async (env, uid, d, e) => { try { await env.CARDS.get(env.CARDS.idFromName('bank')).fetch('https://bank/job/ck', { method: 'POST', headers: { 'x-job': '1' }, body: JSON.stringify({ h: await uidHash(uid), d, e }) }); } catch (x) { console.log('ck', String(x && x.message || x)); } };
const stampDay = async (env, e, uid) => { const t = Number(await env.IAM.get(`ck:${e}:${uid}`)) || 0; return t ? thDay(t) : ''; };

/* the picture for a chat (cardog.js): kept a week at the edge; whatever goes wrong, the site's usual picture */
async function offerPicture(request, env, url, bank, c) {
  const key = new Request(`${url.origin}/cards/og/${c}.jpg`), store = caches.default, hit = await store.match(key);
  if (hit) return hit;
  try {
    const r = await bank.fetch(`https://bank/peek?c=${c}&d=1`);
    if (r.ok) {
      const o = await r.json(), p = await picture(o, o.data, env, SITE), out = new Response(await p.arrayBuffer(), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=604800', 'x-robots-tag': 'noindex' } });
      await store.put(key, out.clone()); return out;
    }
  } catch (e) { console.log('og', String(e && e.message || e)); }
  return new Response(null, { status: 302, headers: { location: `${SITE}/og-image2.jpg`, 'cache-control': 'no-store' } });
}

/* how often one may ask (the owner, 28 Dec 2026): a program could else keep the one bank busy for everyone. An account 120 times a minute, far above
   what a hand can do; what is read signed out 600 a minute from one address, since a phone company puts many readers behind one. Turned away here,
   before the bank hears of it. If the counter itself fails, everyone goes in. `RATE_ME` and `RATE_IP` are in wrangler.toml */
const tooFast = async (counter, key) => { try { return !!counter && !(await counter.limit({ key })).success; } catch (e) { return false; } };

/* a word for the site's own count of what people do (stats.js): what it was, never whose. A game gone back to after a reload (`left`) and a box asked about again are not another */
function told(env, sub, text) {
  if (!['/open', '/ny', '/ch/start', '/trade/accept'].includes(sub)) return;
  try { const j = JSON.parse(text); if (sub === '/open') did(env, 'pack'); else if (sub === '/ny') { if (!j.again) did(env, 'ny'); } else if (sub === '/ch/start') { if (j.left === undefined) did(env, 'game'); } else did(env, (j.gave || []).length ? 'swap' : 'give'); } catch (e) {}
}

export async function cardsRoute(request, env, url, o) {
  if (!url.pathname.startsWith('/cards')) return null;
  const H = { ...o.headers, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' };
  const say = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
  if (request.method === 'OPTIONS') return new Response(null, { headers: { ...H, 'access-control-max-age': '86400' } });
  if (!env.CARDS) return say({ error: 'not-configured' }, 503);
  const bank = env.CARDS.get(env.CARDS.idFromName('bank')), sub = url.pathname.slice('/cards'.length) || '/';
  const slow = () => new Response(JSON.stringify({ error: 'slow' }), { status: 429, headers: { ...H, 'retry-after': '10' } });
  const byIp = () => tooFast(env.RATE_IP, request.headers.get('cf-connecting-ip') || '-');
  try {
    if (sub === '/back/ok') return say(await backOk(env));   // the safety net holds or not, never a figure (cardback.js)
    if ((sub === '/img' || sub === '/sets' || sub === '/ny/ok' || /^\/(peek|og)\//.test(sub)) && await byIp()) return slow();
    if (sub === '/img') return bank.fetch(`https://bank/img?t=${encodeURIComponent(url.searchParams.get('t') || '')}`);
    const seen = /^\/(?:peek|og)\/([A-Z0-9]{8})(?:\.jpg)?$/.exec(sub);
    if (seen && sub.startsWith('/peek')) { const r = await bank.fetch(`https://bank/peek?c=${seen[1]}`); return say(await r.json(), r.status); }
    if (seen) return await offerPicture(request, env, url, bank, seen[1]);
    if (sub === '/' ) return say({ error: 'POST or GET a part' }, 405);   // the page asks this to know the bank is there
    if (sub === '/ny/ok') { const r = await bank.fetch('https://bank/ny/ok'); return say(await r.json(), r.status); }
    if (sub === '/sets') { const r = await bank.fetch('https://bank/sets'); return say(await r.json(), r.status); }
    const claims = await o.claims(request);
    if (!claims || (claims.firebase && claims.firebase.sign_in_provider === 'anonymous')) {
      if (sub !== '/gift') return say({ error: 'sign-in' }, 401);
      if (await byIp()) return slow();
      const r = await bank.fetch(`https://bank/gift?c=${encodeURIComponent(url.searchParams.get('c') || '')}`); return say(await r.json(), r.status);
    }
    const h = await uidHash(claims.sub), headers = { 'x-u': h, 'content-type': 'application/json', ...(NOTED.has(sub) ? { 'x-ip': request.headers.get('cf-connecting-ip') || '' } : {}) };
    if (o.owner && await o.owner(request, env)) headers['x-own'] = '1';
    else if (await tooFast(env.RATE_ME, h)) return slow();
    if (sub === '/back') { if (!headers['x-own']) return say({ error: 'owner' }, 403); return say(...await backRoute(env, request.method === 'POST' ? await request.json() : null)); }
    if ((sub === '/open' || sub === '/gift/take' || sub === '/act/send' || sub === '/box' || sub === '/ny') && await settled(claims, request)) headers['x-ev'] = '1';
    const mail = await mailOf(claims); if (mail) { if (mail.box) headers['x-box'] = mail.box; if (mail.stem) headers['x-stem'] = mail.stem; headers['x-mask'] = encodeURIComponent(mail.mask); if (mail.gg) headers['x-gg'] = '1'; }
    let text = request.method === 'POST' ? await request.text() : '';
    if (sub === '/alike' && text) { const at = String(JSON.parse(text).mail || '').trim(), q = headers['x-own'] && /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/.test(at) && at.length < 200 ? await mailOf({ email: at, email_verified: true }) : null; text = JSON.stringify(q ? { m: q.mask, s: q.stem, box: q.box } : {}); }   // the address itself stops here
    if (sub === '/open') {
      const b = JSON.parse(text || '{}');
      if (b.kind === 'ck' && /^\d{4}-\d{2}-\d{2}$/.test(String(b.d || ''))
        && (await env.IAM.get(`ckd:${claims.sub}:${b.d}`) || (EV.test(String(b.e || '')) && await stampDay(env, b.e, claims.sub) === b.d))) headers['x-ck'] = b.d;
    }
    const ck = sub === '/me' && url.searchParams.has('ck') ? [...new Set(String(url.searchParams.get('ck')).split(','))].filter((e) => EV.test(e)).slice(-40) : null; if (ck) headers['x-ck-ids'] = ck.join(',');
    if (sub === '/act/ask' || ((sub === '/act/names' || sub === '/act/find') && !(headers['x-own'] && text))) return say({ error: 'owner' }, 403);
    if (sub === '/act/names') { const r = await bank.fetch('https://bank/act/ask', { headers }), l = r.ok ? (await r.json()).l : []; text = JSON.stringify({ c: String(JSON.parse(text).c || ''), got: await followAll(l) }); }
    if (sub === '/act/find') { const u = clipUrl(line(JSON.parse(text).url, 600)); text = JSON.stringify({ url: u, got: u && short(u) ? (await followAll([u]))[0][1] : null }); }
    let r = await bank.fetch(`https://bank${sub}${url.search}`, { method: request.method, headers, body: request.method === 'POST' ? text : undefined });
    if (ck && r.status === 425) { headers['x-ck-days'] = encodeURIComponent(JSON.stringify(await stampDays(env, claims.sub, ck))); r = await bank.fetch(`https://bank${sub}${url.search}`, { headers }); }   // a stamp the bank has not heard of, or an account it has not asked for yet
    text = await r.text(); if (r.ok && request.method === 'POST' && !headers['x-own']) told(env, sub, text);
    return new Response(text, { status: r.status, headers: H });
  } catch (e) {
    if (e && (e.overloaded || e.retryable)) return new Response(JSON.stringify({ error: 'busy' }), { status: 503, headers: { ...H, 'retry-after': '5' } });   // too many at the bank at once: the page waits its turn and asks again
    return say({ error: String((e && e.message) || e) }, 502);
  }
}
