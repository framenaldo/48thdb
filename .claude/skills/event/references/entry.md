# An entry in SEED_SCHEDULE

`const SEED_SCHEDULE = [` in index.html (about line 9467), roughly in date order. Find a line with
`grep -n "id:'<id>'" index.html`.

## Copy the nearest sibling

| kind                                   | copy this entry                 | what makes it that kind                               |
|----------------------------------------|---------------------------------|-------------------------------------------------------|
| online pop-up / live                   | `ev-cgm48-popup-live-1203`      | `online:'YouTube CGM48 OFFICIAL'`, `stream:{…}`, no venue |
| roadshow (stage, hi-touch, zones)      | `ev-kimi-roadshow-t21-nov`      | `poster.more`, `seatPlan`, `detail` times, `lineup`, `info` |
| pre-order / merchandise                | `ev-santy-merch-preorder`       | `period:true`, `bar`, `shop:{…}`, `sections`          |
| birthday T-shirt                       | `ev-bday-tee-galeya-2026`       | `shop.kind:'เสื้อวันเกิด'`, `price`, `announce`        |
| exhibition / several days             | `ev-cnx-exhibition`             | `start` + `end`, `gallery`, `poster.more`             |
| application / audition (a run)        | `ev-bnk-7th-gen-audition`       | `period:true`, `links` with `cta:true`, `poster.grad`  |
| series episode / online show           | `ev-shock-me-girls-s2-ep5`      | `time` + `until`, `online:`, `lead`, `links`          |
| booth with rounds by day               | `ev-hachicha-tsukimi`           | `slots:[{ date, time, until, members }]`              |
| placeholder (date known, nothing else) | `ev-media-0905`                 | `title:'To be announced'`, `tag`, `tba:true`          |
| a concert with a setlist               | `ev-concert-2026`              | `setlist` (Journey of Dreams, 14 Nov 2026)           |

Read the one you copy in full before writing (`sed -n '<line>,+40p' index.html`).

## Fields

**When**
- `start:'YYYY-MM-DD'` (the Thai date); `end:'YYYY-MM-DD'` for the last day of several.
- `time:'HH:MM'` when it starts; `until:'HH:MM'` when it ends. A pop-up runs an hour unless `until` says otherwise. A
  day of its own that ends at another time is written in `detail` with the day in front (see below).
- `period:true` for a run (a pre-order, an application window, a sale) rather than a day out; `bar:'…'` is its name on
  the calendar's bar.

**What**
- `title:` in full, as announced, with the release's name exactly as `SONG_MIX` spells it. The home page, the timeline,
  the ticker and the sheet print it in full (the owner wants it read in full).
- `short:` only when the title without the group names and the release would read badly where room is tight
  (`eventShortName`); e.g. `'Santy Factory Merch'`, `'7th Gen Audition'`.
- `logo:'kimi'` or `'cnx'` puts the release's logo on its cards (`SONG_LOGOS`).
- `tag:'media'` / `'partner'`, `tba:true`: placeholders and kinds without a poster.

**Where**
- `venue:'…'` as the poster writes it, place then city (`'LG FLOOR - CARIBBEAN VILLAGE, TERMINAL21 RAMA3, Bangkok'`).
- `online:'<where it streams>'` instead of a venue for an online event.

**Who**
- `groups:['bnk48']`, `['cgm48']` or both.
- `members:[ids]`: everyone on. Every current member (or a whole group) prints itself as "All Members" / "All BNK48
  Members" / "All CGM48 Members": still list the ids.
- `lead:[ids]`: the leads of a series. `lineup:{ 'YYYY-MM-DD': { '<part name in detail>':[ids] } }`: who is on in each
  part, by day (faces show under the timetable rows whose name holds the key). `slots:[…]` for a booth's rounds.
  `rota:{…}` for rounds of several kinds (see `renderRota` and the Busking day).

**Poster**
- `poster:{ accent, surface, ink, img:'posters/<file>', w, h }`. `accent` is the poster's strongest colour, dark enough
  for white type on it; `surface` a very pale wash of it; `ink` a deep shade of it for text. Siblings show the range:
  `{ accent:'#B8232F', surface:'#FBEDEE', ink:'#3A1418' }`.
  A Kimi to Doko roadshow or pop-up with no poster yet still gets its colours, with no `img`:
  `poster:{ accent:'#5A5638', surface:'#EEF3F5', ink:'#34321F' }`; without them its page is cream instead of the sky.
- `th` / `en` name the picture for screen readers; `more:[{ img, w, h, th, en }]` adds pictures to swipe (schedule,
  rules, zones). The cards and the shop show the first only.
- `grad:{ light, dark }` only when the owner wants a wash other than the poster's; `scene:'night'` is the Halloween
  look (a look change: /preview).

**Words on the sheet**
- `detail:[…]`: the timetable. A line that starts with a time draws as a row that follows the clock on the day:
  `'12:00–13:00 Free Mini Concert'`, `'15:00 Group Shot'`, `'28 ส.ค. 10:00 …'` (with its day: counts only that day).
  Keep that shape. A plain line (no time) is a note above it.
- `info:[…]`: plain lines (rules, how to get a ticket, small print), in Thai.
- `sections:[{ head, lines:[…] }]`: a titled list (the goods and prices of a shop).
- `Group Shot N:1 (A+B & C+D)` in a timetable row becomes the group-shot preview (sets by `&`, names by `+`).

**Links**
- `links:[{ label, url }]`: tickets, forms, playlists. `short` / `shortEn` for a corner pill; `cta:true` makes it the
  big button counting the days left (with `sub` / `subEn`, `c` its colour, `flat:true` the calm look).
- `stream:{ label, channel:'bnk48'|'cgm48', url }`: the live. A URL of one YouTube video makes the event follow it.
- Only links from the owner or printed on the poster. Any you fill in yourself: name it in the reply.

**Shops** (`shop:{ name, kind, price, from:'YYYY-MM-DDTHH:MM', to, deliver, shopName, withName }`)
- `kind:'สินค้า'` (goods) or `'เสื้อวันเกิด'`; `price` as written (`'180 – 250 บาท'`); `deliver` in Thai.
- `announce:[{ from, to, th, en }]`: a line on the LED ticker for those days (one for a set, not one per shirt).

**Links between events**: `related:[ids]` both ways among siblings (the days of a tour, a sale and its event).

**Off the list**: `cancelled:'<why, in Thai>'`, plus `postponed:true` when a new date is to come. An upcoming
cancelled event comes off the schedule instead (see SKILL.md).

**Venue plan**: `seatPlan:{ layout:'<SEAT_LAYOUTS key>', head:'ผังโซน', source:'<where it comes from, if not official>',
zones:[{ id, label, sections:[…], color, price | note }] }`.

## Checks before pushing

- The entry lives inside the page's script, so a slip (a missing comma or quote) breaks the whole page: run
  `node .claude/check-site.mjs http://localhost:8824/` and open `/event/<id>` with phone-shot; a slip shows as page
  errors and an empty page.
- Dates are the Thai date; times are Thai time (the page works in Asia/Bangkok).
- Thai UI words you add to the page (not data) need an entry in the `EN` table; event text itself does not.
