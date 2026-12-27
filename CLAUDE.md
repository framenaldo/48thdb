# 48thDb — working notes

A fan-made database for BNK48 and CGM48, live at https://48thdb.com. Everything
the visitor sees is one file, `index.html`: markup, styles, data and script
together. There is no build step.

## How a change reaches the site

Push to `main`. The "Deploy site" workflow uploads the repo (minus `scripts/`,
`worker/`, `.github/`, `.claude/`) to Cloudflare Workers static assets. A deploy
takes about a minute. The page goes out slimmed (`scripts/slim-page.mjs`: comments and spaces out of the inline
style and scripts, about 20% less over the wire), so grep the live page for words, not for a comment or spacing.
Check it landed with
`curl -s https://48thdb.com/ | grep <something you changed>`.

Other pieces: `worker/` holds the YouTube live checker at api.48thdb.com, which
is deployed with wrangler — by hand, or from GitHub Actions "Deploy Worker" (`deploy-worker.yml`, workflow_dispatch, the site's `CLOUDFLARE_API_TOKEN`). An event whose stream link is one YouTube video
follows that video (`/stream`, `STREAMS` in the page): it closes when the stream
ends and stays on while it runs late. Firebase holds the shared member list,
sign-in, the review queue, flash announcements, election results and event-link
corrections. The Firestore rules are **not in this repo** and are deployed with
the Firebase CLI from the owner's machine.

**What the reader keeps with their account is never risked on a bad line** (found and fixed 25 Dec 2026). A read that failed, or Firestore's
empty answer from its own cache, is never taken for "nothing there" (`loadOshiData` → `{ failed:true }`, `loadMembers`, `listenGE`): the page shows
the device's copy, says so or asks again (`accountLater`), and sends nothing of theirs up before their own copy has been read (`_acctRead`,
`accountIn`). A change goes up as the change itself, not as the whole list (oshi: `saveOshiData`, `arrayUnion`/`arrayRemove`; going: `goSave`; hearts
one at a time: `favSend`), and waits on the device until it has arrived. Never put an empty map in a merged write: it replaces the stored one (it had
wiped the tag counts). What others write or a server sends is printed through `escapeHtml`/`escapeAttr`, a zone fed by a server is drawn inside
`zoneSafe`, and a list that could not be loaded says so (`loadAgainNote`), never "none yet".

## 48thForum (forum/)

A web board for fans, its own site (the owner's choice, 26 Nov 2026: build it, keep it apart from
48thDb for now, join parts later). A classic board — forum index, forums, topics with replies /
views / last post, a poster's box beside each post — in violet with a speech bubble and a light stick for a logo (named 48thForum by the owner, 26 Nov, after OshiTalk and 48thHako); the
look was approved from a mock-up of phpBB's layout redrawn in its own colours. One Worker renders
every page on the server, D1 keeps the board, R2 its pictures, own accounts (no e-mail kept). The one thing
shared with 48thDb is the sign-in (the owner's word, 27 Nov): a 48thdb.com account signs in there too and its
oshi comes along, read from Firestore with the reader's own token, so 48thDb's rules are unchanged; the
board's address has to be on Firebase's Authorized domains for the Google button. The site deploy skips the folder; it goes out by hand from Actions "Deploy 48thForum".
Everything else is in forum/README.md.

## Shape of index.html

- Every view has a clean address — 48thdb.com/gallery, /vote, /results,
  /stats, /members, /works, /ge2026 … (`VIEW_SLUG`, `urlForSnapshot`,
  `applyUrlToState`). The host hands any address that is not a file to
  index.html (`not_found_handling` in site.wrangler.toml); the older `?v=<view>`
  links still open and are rewritten. An event, member, song or tag is /event/<id>,
  /member/<id>, /song/<id>, /tag/<name> (a GE candidate's poster /ge2026/<id>); the old `?e=` `?m=` `?s=`
  `?t=` `?p=` forms still open and are rewritten. /m/<id> is the static profile page for search engines. /e/<id> (every event) and /s/<id> (every release) are the same for search, with /e/ and /s/ lists and `sitemap-pages.xml` (named in robots.txt): `scripts/make-event-pages.mjs` writes them, and the "Event and song pages" workflow reruns it on every index.html push — before them Google sent about 27 visits a week (28 Nov 2026). /f/ answers what fans type about the members (the owner's word, 11 Dec 2026): birthdays by month (/f/birthdays-12), age, height, hometown, generation, blood type and the graduates, with `sitemap-facts.xml`; `scripts/make-fact-pages.mjs` writes them, in the same workflow, which also runs every night so the ages keep up. Fans search a member's Thai name with วันเกิด or ประวัติ (the owner, 11 Dec 2026), so each /m/ page's title starts with her Thai name and its first line and description answer in one sentence: real name, birthday, hometown. Don't name a folder after a view slug unless it has no index.html.
  Each view sets its own title, description and canonical (`PAGE_META`,
  `applyPageMeta`); index.html carries no static canonical. A new view needs
  a `PAGE_META` row and a place in `VIEWS` in scripts/make-member-pages.mjs,
  which writes sitemap.xml. An event and a release are shared by their plain pages, /e/<id>?go and /s/<id>?go, so a chat shows the poster or
  the cover. A link to an event no longer on the schedule opens the calendar with a word about it; one folded into another goes in `MOVED_EVENTS`,
  and its link opens the one that stands (25 Dec 2026).

- A page's tab is in its address so a reload lands on it: `/works/film`, `/works/concert`, `/works/event`, `/works/series`, `/works/special`,
  `/works/mv`, `/works/ad` for the Works categories (`WORKS_SLUGS`; the songs are `/works/songs`; `/works` still opens), `/works/songs/albums` (its list), `/stats/songs` (the stats tab; the old
  `?d=` `?c=` `?st=` forms still open and are rewritten) (`urlForSnapshot`, `applyUrlToState`). The cards page's are `/cards/album`, `/cards/album/<set>` and `/cards/trades` (27 Dec 2026).
  A new tab on a page needs the same.
- Closing or going back from a page that was opened from a link or a reload (nothing of ours to go back to, `goBack`'s
  fallback) rewrites the address to what is now on screen (`replaceHistory` after the redraw): it stayed on the closed
  sheet, so the next reload opened it again (the owner, 16 Dec 2026).
- `state` + `render()` / `renderMain()`, one delegated `data-action` click
  handler, and views switched on `state.view`. Sheets (member, event, day,
  poster…) are drawn into `.ov-layer` at the end of `#main`; when only a sheet
  opens or closes over a page that has not changed (`pageSig`, which leaves out
  what refreshes itself in place: the "x minutes ago" and the home page's live
  vote, plus the saved arrangement), `renderMain` swaps the sheets alone and runs
  only their set-up — never while a page is being arranged (zones move on screen
  without a draw, so ค่าเดิม and hiding need the full draw) — and
  going back from a sheet calls `renderMain`, not `render`. Rebuilding the page
  under a sheet was the stutter on opening one. On phones sheets are solid, and
  the page behind blurs only once the sheet has come up (`sheetFrost`, 29 Nov 2026):
  blurring the page under a moving sheet cost every frame.
- **The header** is the logo, the search and one menu button (`renderSetMenu`:
  GE2026, calendar, gallery and shop, then light/dark and the language), with the
  season's pill and sign-in under it. "+ เพิ่มสมาชิก" lives on the members page.
  The home page opens on a slim date-and-share card (its "วันนี้ที่ 48" heading is
  kept only for search engines and screen readers), the live vote, then the
  **dashboard** (`renderHomeDash`, zone `dash`): between election rounds the
  latest round as a square with its top three, and tiles for หาโอชิจากดวง (it took
  the square that counted down to the concert and results), the next 7 days'
  events, the open shops and the gallery.
  While a round is read out, the results card takes its full size and the tiles
  sit under it in one row.
- **My layout.** A signed-in reader can move, hide or add zones on the home
  page and their profile, pick the bottom menu's four tabs (profile is always
  last), a background and their profile's colour (`LAYOUT_ZONES`,
  `applyLayout`, `renderMyStyleCard`). It lives in `users/<uid>.layout` with a
  copy in localStorage for the first paint; guests get the site as it comes.
  Zones are matched by class (home) or `data-zone` (profile) and ordered with
  CSS `order`, so a new home section needs a row in `LAYOUT_ZONES.home` or it
  can't be moved.
- **กำลังมาแรงสัปดาห์นี้** (zone `trend`, `renderTrendZone`, `trendPick`): seven faces with names, no ranks, no numbers and no reason shown (not even on hover — the owner's word; a screen reader says it). Scored from birthdays this week, events with her in the next 7 days (not whole-group line-ups), new releases (centre more), video milestones, iAM48 posts, and from api.48thdb.com/social/trend: sheet opens this week vs last (`trendView`, once a day per address) and new oshi.
- **เพลงโปรด** (`favBtn`, `renderFavTop`, worker/social.js `/social/fav`; the owner's word, 11 Dec 2026): a heart on every song (by track), stage, concert, film and series; signed-in readers heart as many as they like; a count shows from 5 hearts and the Works tab ที่แฟนรักที่สุด (/works/top) shows the top 20 only. Hearts, never stars or any low mark: the owner asked whether ratings would hurt the members and chose this. Never show who hearted what, and never a bottom of the table.
- **ไปงานนี้ · เช็กอินแล้ว · โอชิเดียวกัน** (`renderGoingBtn`, `renderCheckinCount`, `renderOshiCount`, worker/social.js): counts only, never who; going needs sign-in and is kept in `users/<uid>.going`; a reader with reminders on gets one for every event they are going to (push prefs `ev`). The words say คน, never แฟน (the owner's word).
- **Dashboard tiles** are arranged one by one while arranging the home page:
  `layout.dash = { order, hidden }` over `DASH_TILES` (results, quiz, calendar,
  shop, gallery), picked up where it is — a held press on a phone, a drag with a mouse —
  and carried over the others (`tileDown`…`tileDrop`), with an eye in its corner
  (`applyDash`, `dash-toggle`). Each small slot (quiz, cal, shop, gal) also takes
  another kind of tile — a way into another part of the site (members, singles,
  stats, groups, the GE2026 page, my oshi, ask) and nothing the
  home page already shows — from a sheet behind the ⇄ button
  (`DASH_KINDS`, `openDashKindSheet`, `layout.dash.kinds`); the shop's slot shows the
  stats by default (`DASH_DEFAULT`; the member of the day came off the dashboard on 28 Nov 2026, when กำลังมาแรงสัปดาห์นี้ took its part); the big results square also
  takes a look of its own (`DASH_BIG`, `bigKinds`, `layout.dash.kinds.ge`): my oshi, GE2026 countdown, all members, latest releases, the
  quiz; ค่าเดิม on the home page resets them too. A new tile needs a
  `data-tile` and a row in `DASH_TILES`.
- **Back buttons** are one capsule everywhere, the member and event pages' `evp-back` (`.back-btn.is-cap` on the song, tag and gallery pages; the owner liked the capsule, 20 Dec 2026).
- **Biographies.** Each member's sheet has a short biography (IMDb-style)
  that anyone signed in can write: the owner's goes up at once, everyone
  else's waits in `pending/` (kind `bio`). Stored in Firestore
  `bios/<member id>` as `{src, th, en, tags, at}` — `src` is the language it
  was written in, and the other is made by `api.48thdb.com/translate`
  (Workers AI) when the owner saves or approves; `bios/_tags` counts tags.
  The text is a small markup: `@{m:<id>|Name}` (or `w:` a release, `e:` an
  event) for mentions, which print in pink with no picture; `#{tag}` or
  `#{tag|label}` for tags; `[words](https://…)` for links. Nobody's name is
  shown as the writer, and a bio shows nothing about who mentions whom.
  Tag pages are `/tag/<tag>` (view `tag`). Bio text carries `data-noloc`, so
  the language passes leave it as written. Search engines read the bio from
  the static /m/<id> pages, so rerun `node scripts/make-member-pages.mjs`
  after bios change.
- **Seasons are off unless the owner turns them on**: a switch on the owner's profile ("ธีมตามฤดูกาล", `renderSiteThemeCard`) sets Firestore `ge/theme.on`, which every visitor follows (`FEST.siteOn`, with a localStorage copy `48thdb-fest-site` for the first paint). Off by default. Any page opened with `?fest=on` previews them. What follows describes how the themes work when on.
- **Seasons on the home page** (`FEST`): by the Thai date the home page wears a
  theme — Kimi to Doko ka e Ikitai to 23 Oct, Halloween 24 Oct – 1 Nov, the GE
  results night 2–15 Nov, Yi Peng 16–30 Nov (Loy Krathong 24 Nov 2026), winter in
  December, and the birthday theme on any current member's birthday (but 14 Nov,
  results night, stays GE: `FIRM`). A theme sets `data-fest` on the root and
  dresses whichever mode the reader picked — the light/dark switch keeps working:
  each theme has a sky and colours for both (`NIGHT` in the script; the night
  themes by day, the day themes at night, in the CSS beside each).
  Things on `.today-hero` and `.ev-card` move with the scroll. The meadow's grass is
  switched off (`GRASS_ON` false, its CSS display:none — Safari's bottom edge never let it sit right); it was
  its own strip at the foot of the screen (`#fest-grass`, in front of the page, under
  the menu bar): three depths of flat-coloured tapered blades on springs, a rolling
  breeze, passing gusts, the page's fling and a finger parting them, with daisies
  and dandelion clocks. Gradients inside every blade halved the frame rate on a
  slow phone — keep the blades flat. The theme's word
  and its off switch are a pill in the header beside "+ เพิ่มสมาชิก" (`#fest-slot`,
  the word shrinks to the room left), home page only; turned off it reads
  "เปิดธีม" (localStorage `48thdb-fest-off`). Keep it smooth on the iPhone:
  only the two canvases redraw (the sky one at 1×), the sky, stars, moon, beams and
  fog are CSS or drawn once, nothing blurs over the sky while a theme is on, and a
  height-only resize (Safari's toolbar) restarts nothing. `window.__festDay`
  pretends another day for testing. Next year's dated themes need new dates.
- Nothing on the home page may arrive late and push the page down under a finger: what comes from the network
  is drawn on the first paint from the copy the phone kept last time (localStorage: `48thdb-ge` the election
  rounds, `48thdb-tl` the iAM48 posts, `48thdb-gec-home` the vote card's figures), and on a first visit a
  placeholder of the same size holds its place (`is-wait`). A new home section that loads late needs the same.
- The GE2026 page's hero has no frame or box: the artwork runs edge to edge as the first screen's own backdrop, with
  no solid colour, and dissolves downward into the page (a mask, top and bottom only, so the text stays inside the
  solid part — mind the padding; the date pills carry their own dark wash for legibility), the picture drifts slowly, the logo glints, the countdown number breathes,
  and one canvas (`geHeroFx`) draws embers rising and a small firework now and then. It runs only while the hero is on
  screen and the tab visible, and not at all with reduced motion. Not drawn in the slim hero of a live results read-out. That dissolve is for dark mode only: in light mode a dark picture melting into a pale page was just fog, so there it is a clean banner (rounded corners, a soft shadow, no mask).
- `SEED_ALL_MEMBERS` draws the page immediately; Firebase catches up after and
  redraws only when something actually differs. Keep that first paint fast.
- `SEED_SCHEDULE` holds events; `TIMELINES` and `GE_PAGE` the election pages.
  An event written but not yet to be shown (its times not out) waits in `HELD_EVENTS`, outside `SEED_SCHEDULE`, id kept; move it back to publish (Japan Expo 2027, the owner, 19 Dec 2026). `noHome:true` keeps an event off the home page; `noHome:'<date>'` from that day on (`offHome`), still in the calendar and its sheet. `dateOnly:true` leaves the time out of the date on the event's sheet, for an event whose timetable gives each day's time (the Original Stage, the owner's word, 15 Dec 2026); the time still counts everywhere else.
  Where room is tight (a member's card, the calendar's month cells and bars, a
  day's timeline) an event goes by `eventShortName`: its `short:` if it has one,
  else the title without the group names and the release in front ("Roadshow").
  The home page, the election timeline, the ticker and the event's own sheet
  keep the full title — the owner wants those read in full.
- What a ticket or a bought set brings (a souvenir photo, prizes to win, Hi-Bye, a postcard, a badge with its Hi-Touch ticket) goes in `perks:[{ for, price, items:[…], note? }]`, drawn as the สิ่งที่จะได้รับ card (`renderPerks`), never as lines in `info` (the owner's word, 19 Dec 2026: one standard across the site); something bought on the side to join a part, not brought by a ticket (a roadshow's Badge & Group Hi-Touch Ticket), takes its own heading with `perksHead` (บัตรเข้าร่วม Group Hi-Touch, the owner, same day).
- A venue plan is `seatPlan` on the event (zones, colours, and a price, or a
  `note` for a free event) drawn from a hall in `SEAT_LAYOUTS` (3D SVG, turns
  and lies flat). Union Mall's roadshow floor is a sketch in metres (`SP_RM`,
  40 units to the metre) pieced together from the owner's photos and clips —
  keep it marked as a sketch (`source`) unless the organiser publishes one.
  A hall can carry its chairs (`seats` on the layout: a grid of x's a section,
  counted off the organiser's chart): drawn as little chairs in 3D, rings in
  2D, and counted on each zone's row. Chairs only, never what is sold. MCC
  Hall's are 2,350.
- **The plans in real 3D** (the owner's word, 23 Dec 2026; `lib/three/halls.js`, `hallSync`, `hallLoad`): three.js draws the same
  `SEAT_LAYOUTS` with light and shadow over the SVG, which stays as the 2D view and for a phone without WebGL. It loads when a plan
  comes near the screen; raise its `?v=` in `hallLoad` with every change. A block says what it is with `k` (stage, led, truss …),
  `dress` is what only the 3D shows, `mpu` a hall's units to the metre, `stand` a zone of people standing. "ดูจาก โซน…" looks at
  the stage from a zone. The people, screens, lamps and speakers are drawn for scale, and the line under every plan says so: keep it. **Closer to the real thing** (the owner's word "ขึ้นเลย", 24 Dec 2026): the people are ten plain figures in clothes, nobody in particular, modelled by `scripts/make-people.py` into `lib/three/people-2.bin` (light) and `people-near-2.bin` (fine, fetched on the first "ดูจาก"); floors are stone or carpet with soft shadows baked once when the plan loads (`bake`) and mirrors on the floor and the stage (`reflect`); in the view from a zone the zone colours calm down and a general mall, dark hall or cinema stands round it (`build`), no venue in particular. A slow phone gets a coarser picture by itself (`pace`). A changed `.bin` needs a new file name. **What stands in a hall and round it is modelled in Blender** (the owner's word, 25 Dec 2026): speakers, truss, lamps, chairs, ladders, the stage's skirt and edge in `scripts/blender/stage-kit.py` → `lib/three/stage-kit-1.bin`; the mall, dark hall and cinema round a view from a zone in `rooms.py` → `rooms-1.bin`, its light baked in, fetched when a zone is first picked (no shop has a name, no make is copied); built with `sh scripts/blender/build.sh <script> <out.bin>`, read by `lib/three/model.js`. The shapes built in code stay as the stand-in when a file does not come: keep them. Paradise Park's plan follows the owner's photo of 19–20 Dec: 30 chairs a side, three rows of ten; Big C Rajdamri's their photo of 28–29 Nov: Zone 1 sits on the floor, no chairs (`sit:true` on a zone). Zone 2, the photographers', has step ladders and tall tripods on every plan with people (`rigs`), and "ดูจาก Zone 2" starts from a ladder; Zone 3 has none, its rules forbid them.
  An event of อยากจะไปกับเธอ (`spSky`) gets a bright setting, and its screens show the posters' sky and meadow with dandelion seeds
  drifting by, cut from the official art (`bg/kimi3d/`), as the real screens do (the owner, same day); other halls are dark.
- **The Works page is dressed as a CD shop, for everyone** (the owner's choice, 8 Nov 2026; `?cdshop=off` turns it off on one device, kept, `?cdshop=on` back): a drawn shop wall behind the page (`bg/cd-shop-7.jpg`, made by `node scripts/cdshop/make.mjs ~/Documents/48TH/web/cover <folder of MV thumbnails>` from `scripts/cdshop/scene.html`: a drawn wall whose covers are the groups' real CD covers from the owner's folder (all 47 go up) and, for songs with no cover there, the groups' MV thumbnails filling the rest of the ~150 places; each centre-cut square and shuffled; seeded; a remade picture needs a new file name, the service worker serves images stale-first) and the lists as panes of liquid glass (`html[data-cdshop="1"]`, `cdShopSync` in `renderMain`; one blurred pane per list, never per row — a phone scrolls them without a cost).
- **Birthday T-shirts that open and close together are one round in the calendar** (the owner's word, 15 Dec 2026; `teeFold`, `isTee`): one bar in the month ("Pre-Order: เสื้อวันเกิด ×10"), one row in its list, one chip in a day's sheet, and a tap opens the shop — ten shirts counted one by one put +12 under every day and filled a day's sheet.
- **The calendar is dressed as a cork notice board, for everyone** (the owner's choice, 8 Nov 2026; `?board=off` turns it off on one device, kept, `=on` back): a drawn cork notice board behind the page (`bg/cork-board-1.jpg`, made by `node scripts/board/make.mjs` from `scripts/board/scene.html`: the small copies of the real event posters in posters/ pinned and taped up, sticky notes written line by line so a Thai word is never cut, ticket stubs; seeded; a remade picture needs a new file name), the header, the month and the list as liquid-glass panes like the Works page (`html[data-board="1"]`, set by `cdShopSync`); the day cells and list rows inside are only tinted, never blurred. 
- **The members page hangs on a gallery wall and the shop stands at a merch booth, for everyone** (the owner's choice, 8 Nov 2026; `?wall=off` / `?booth=off` turns one off on a device, kept, `=on` back): drawn backgrounds made by `node scripts/scenes/make.mjs scripts/scenes/wall.html bg/photo-wall-2.jpg photos` and `… shop.html bg/merch-booth-3.jpg photos` — the members' own profile photos in gold, black and white frames on a plum wall, and printed on T-shirts, photoset packs and badges on a pegboard over a pink-clothed table (price tags as the goods sell: a shirt ฿480, a towel ฿350, a photoset ฿270) — behind the same liquid-glass panes (`html[data-wall]`, `html[data-booth]`, set in `cdShopSync`, `--pane-tint`). The members table's sticky name column keeps a nearly solid tint and its sticky header stays `position:sticky`. On a computer the row under the mouse is one rounded wash in her group's colour, photo to star, no glow (the owner, 16 Dec 2026: the colour broke cell by cell and the name cell stayed white). On a phone the row held down is the same wash, set in a little from the screen's edges, and a held press does not select her name (the owner, same day). A CGM48 row by day is a mint of its own (`.row.is-cgm`): her teal mixed into the pink page came out grey (the owner, 20 Dec 2026).
- **The stats page stands on a stage LED wall and the profile on a fan's desk, for everyone** (the owner's choice, 8 Nov 2026; `?stage=off` / `?desk=off` turns one off on a device, kept, `=on` back): drawn backgrounds from `scripts/scenes/stats.html` (`bg/stage-wall-1.jpg`: panels of glowing charts, a ranking board with the members' photos, LED pixel grid, beams, the audience's heads) and `desk.html` (`bg/fan-desk-1.jpg`: a desk from above with photocards, a light stick, tickets, notebook, notes), behind one liquid-glass pane per top-level block of the page whatever it holds (`#main > *`), cards inside only tinted. **The glass follows the reader's mode** (8 Nov): `--g-ink`, `--g-soft`, `--g-line`, `--g-card`, `--g-hover`, `--g-shadow`, `--g-wash1/2`, `--pane-tint`, `--g-chip`, `--g-sticky` are set once for light and once for `:root[data-theme="dark"]` (dark dims the scene and keeps white ink on smoked glass; light brightens it and puts dark ink on frosted white glass) — a new pane uses them, never a hard-coded `#fff`. **She never lengthens the page** (8 Nov): her floor is the page's natural height (`meowDocH`, from `#main`), not `scrollHeight`, and her layer is clipped to it (`meowFitPage`) — measuring `scrollHeight` counted her own box, a toy or the bowl at the foot, and the page could grow without end. The glass is kept clear on purpose (the owner asked for it clearer, 8 Nov): tint alpha about .14–.2, blur 13px (9px on phones), a soft `text-shadow` on the pane for legibility; the members' wall (`bg/photo-wall-2.jpg`) hangs small frames, zoomed out, because the faces behind the table were too sharp. A pane in a dressed page must set `--ink`, `--ink-soft`, `--line`, `--card`, `--glass-card` and `--paper-dim` all (a pane that missed `--paper-dim` turned a hovered song row pale pink under white text, 8 Nov). Every picture script refuses to write a black picture (a `//` comment in a scene file once swallowed the rest of its line and two black backgrounds went live: look at a picture before pushing it, and after a change in a scene file run the check in the script). 
- **The home page has a blurred backdrop, for everyone** (the owner's choice, 8 Nov 2026; `?home=off` turns it off on one device, kept, `=on` back): the other pages' scenes blurred into a field of colour (`bg/home-collage-2.jpg` from `scripts/scenes/collage.html`, made by `node scripts/scenes/make.mjs scripts/scenes/collage.html bg/home-collage-2.jpg bg "^(cd-shop-7|cork-board-1|photo-wall-2|merch-booth-3|stage-wall-1|fan-desk-1)"` — rename it when a scene's file name changes) with a wash in the reader's own light or dark over it (`--home-wash`), the cards keeping their own colours and each `.section-label` on a small glass capsule: no scene behind the home page's text, because it is dense and colourful. 
- The Works page (/works/songs, once /music; view `discography`) holds everything the groups made
  or took part in: the songs, then concerts, events, films, series, shows, other
  artists' MVs and ads from `SEED_MEDIA`, picked by category (`WORKS_CATS`). A
  concert or event carries its `date` (and `end`), venue as `by`, and `ev` when
  the schedule has it, so a new one in SEED_SCHEDULE can be linked from here. The same entries
  fill "ผลงานอื่น" on a member's sheet, so a credit only counts while she was
  in the group. `own` marks the group's own productions; `whole` a whole-group
  work with no names on record (ads, channel shows). A `whole` concert counts on the sheet of every member in the group that day (`wholeHas`: not graduated before it, her generation in by then — `GEN_START` from the AKB48 wiki, else the first record on the site), marked ทั้งวง (the owner's word, 29 Nov 2026).
- **Every song, counted** (`songCatalog()`, the stats page's "เพลงทั้งหมด"): each song the groups put out, each version once —
  singles, albums, specials, digital singles and the theater stages (`SEED_STAGES`, kind `stage`, the Works page's fourth tab
  "สเตจ"), 242 on 22 Nov 2026 — the remixes and Bualoy Khaiwaan's soundtrack take are listed but not counted (`skip`). The stats page shows those left out beside the total (`songExtras()`, "+ เวอร์ชันอื่น N เพลง"): Special and remix versions, Bualoy Khaiwaan's soundtrack take, eRAA's songs. Kimi to Doko ka e Ikitai's Live Session is a YouTube video only, not a release: not listed (the owner's word). Built from the 242-song list (OTA STORY on X) with the owner's corrections: Touch By Heart's
  Grab version counts; a live take of a released song is the same song, but a stage's "Original Stage ver." counts as a version of
  its own (`stageOf:` the release, nothing written under it); overture of a
  the overtures count (Mimigumo's too); a "Special ver." does not (`special:true`, still listed); and so does every studio version released on its own
  (Charaline's, the remixes, Na Yak's special version, Touch By Heart's languages); anything on Independent Records (eRAA and the like — the owner counts หมกกบ and มนต์รักจิ้งหรีด as eRAA's, though the wiki has them on Platform Makkasan) is not counted for now (`ir:` on a stage track).
  An album's copy of a digital single carries `dup:true`; a stage song that is also on a release carries `again:` that
  release's id, and the stage page links to it. Stage tracks name no one (the cast changes show to show) and go by their setlist
  number (`no:`). The other statistics still read only the main releases (`allTracks()`). A new song goes in its release, a new
  stage in `SEED_STAGES`.
- A roadshow's mini concert setlist is `setlist` on the event, a day each
  (`renderSetlist`): sessions, the MCs between, a song's release to open and a
  unit song's members. It folds under the "Mini Concert" row of กำหนดการ
  (`slFolds`) — the row's เซ็ตลิสต์ pill opens it; an event with no such row
  shows it as its own section. The owner's own setlist card for
  the day is `setlists/<event>-<day>.jpg` (or `.png`, as the owner exported it), kept as
  the original file, with a small `-s.jpg` for the button. An `encore:true` part is the encore.
- An event's `detail` (กำหนดการ) lines that start with a time — "12:00–13:00
  Mini Concert", "15:00 …", "28 ส.ค. 10:00 …" — draw as a timetable that follows
  the clock on the day (`renderSchedule`, `schedTick` in `tickClock`): over,
  on now with time left, next. Keep writing them in that shape. In the new look a row's time is on one line in its dark stub, and a day written with it ("17:00 · 29 ม.ค.") is its own lighter block of the stub beside it (the owner chose this, 16 Dec 2026: two lines read as one blur). An event whose page lays out its own times
  (such a timetable, a `rota`, booth `slots`, or `dateOnly:true`) prints no start time beside its date at the top of
  its sheet (`evTimed`; the owner's word, 16 Dec 2026). A line that starts
  with its day counts only on that day when the site works out when a day ends
  (`eventUntil(ev, iso)`, `schedDay`; `untilOf` in scripts/build-calendar.mjs keeps
  the same rule), so the days of an event can end at different times (Lanna Smile
  Station: 20:30, then 19:30).
  Who is on in each part goes in `lineup` on the event, `{ day: { 'Mini Concert':[ids],
  'Group Hi-Touch':[ids] } }`: day pills over the timetable and faces under the
  rows whose name contains the key — not as text lines in `detail`. A Merchandise & Hachi Cha hour names them too: everyone there that day, or only the group the row names when the two sell apart (`'BNK48 @ Merchandise'`; the owner, 20 Dec 2026). A row written with its own day shows that day's faces only, with no pills, for rounds that differ from day to day (the Original Stage, 15 Dec 2026).
- **Group Shot rows, on for everyone** (the owner's idea and word, 19 Nov 2026; `?gshot=off` turns it off on one device,
  kept, `=on` back; `gsOn`): a timetable row reading `Group Shot N:1 (A+B & C+D)` is a button with a camera pill (จำลอง) that
  opens a pop-up (`openGroupShot`, `gsStageHtml`, `gsSpots`): the fan's shadow comes up in the middle, the members pop up at
  its sides (a member each side in front, the rest in a row behind with their names at the top), a phone camera's frame,
  the flash, the date printed in the corner; pills switch between the sets; the event's own logo (`FEST_EVENT[id].img`)
  repeats on the backdrop. Names come from the brackets (sets by `&`, names by `+`), else the event's `members` when there
  are N of them. The lines of `info`, `sections` and seat perks that name the shot are listed under it. Only transform
  and opacity move.
- Every event sheet opens on a banner (`renderEventBanner`), made like the
  birthday one: a script word for the kind of event (`festKind`, `FEST_KINDS`),
  the release named in the title underneath, a scatter that suits the kind,
  and the faces of who is on. A poster lends it its colours. An event the title
  does not explain, or with its own wording, goes in `FEST_EVENT`.
  `poster.scene:'night'` makes the sheet and its home cards night black into red
  in either mode (the Halloween pop-up); its banner word is set in FC Jong Pen
  Suk (Fontcraft, free for non-commercial use), cut down to Thai and Latin in
  `fonts/fc-jong-pen-suk.woff2`.
  Every banner word is TT Ricordi Allegria from Adobe Fonts (kit `umx5wsc`, its stylesheet fetched when a banner is
  drawn; the owner's word, 10 Dec 2026 — Pacifico before), the Halloween ones excepted. Book + Fansign's reads
  "Exhibition Book + Fansign", broken before the plus.
- Events dressed like Shock Me Girls (`evScene`, `FX2_EVENT`, `data-fx` on the root, on for everyone; `?fx=off`
  turns it off on one device): the release's own lettering on the banner, the sheet in its artwork's colours, only a
  little movement. The Original Stage "สถานีเชียงใหม่" (scene `cnxstage`, the owner's word, 15 Dec 2026) wears its key visual: grey paper and navy (navy at night), the poster's own train, cloud, plane, umbrellas, songthaew and seeds cut from it (`bg/cnx-stage-*`, `STAGE_ART`) round the banner logo, the train pulling in once; the page rebuilds the sheet several times as it loads, so `stageArtPlay` carries the motion on where it was; who is on in each round is small square photos with spaced capital names, as its posters show them. Kimi to Doko's roadshows, pop-ups and Meeting You Online wear its sky (scene `kimi`, clouds drifting
  across the whole sheet) and the wavy lettering lifted off the Busking poster (`SONG_LOGOS.kimiwavy`; the title line
  then drops its own logo; the sky needs a `poster` on the event, so one whose poster is not out yet carries its colours alone, `poster:{ accent, surface, ink }` with no `img`: without it the sheet came out cream, the owner, 24 Dec 2026); Journey of Dreams its gold logo cut from the poster (`logos/journey-of-dreams.png`), the
  results night the GE2026 logo, both with a passing shine (`glint`). These three logos are *written* when the sheet
  opens (`penWrite`, WebGL): beside each is a time map `logos/…-t.png` from `scripts/make-writing-map.mjs` (a pen
  going along the strokes, line by line), and the ink fades in just behind the pen; without WebGL it is the old
  wipe. A Latin-script banner word is written letter by letter (`festWordHtml`). Shock Me Girls's logo is written
  by the pen too (`logos/shock-me-girls-t.png`, asked for 5 Nov; `BANDFIX` in the script puts the L and last S with GIRLS: BANDFIX='[[560,300,2],[470,480,2]]', bands [270,400,540], min area 60, overlap .5) and
  nothing else about its banner changes. An event with a release's logo (`logo:` on the event) that is not dressed otherwise wears that logo on its banner, the kind of
  event written under it in capitals as ROADSHOW is (`logoBanner`, `logoSub`: the title's words after the release's name, or `LOGO_SUB`), and its
  title line drops its own copy (the owner's word, 10 Dec 2026: Chiang Mai Station, School Tour, Live Talk …). The GE2026 page's own logo is NOT written (the owner asked for it off the vote page) — only the Kimi logo on a sheet's title line (`.evm-logo`, `logos/kimi-to-doko-ka-e-ikitai-v2-t.png`) are written too — the owner likes it as is. A new one needs official art — not shapes drawn
  in CSS: six drawn ones (train, embers, hearts…) were previewed and rejected.
- A work in the Works page can carry `watch: [{svc, url}]` for a streaming service that still has it (`STREAM_NAME`, `STREAM_LOGO` (a service shows its name as text until its logo files are in `streaming/`; Prime Video's wordmark is `streaming/prime-wordmark.svg`; a small spot falls back to the name unless `STREAM_ICON` has the service); the owner's logo files in `streaming/` — `<svc>-wordmark.png` on a long button, `<svc>-n.png` in a round icon on a member's row); when the title leaves that service, take the entry out. It can carry `yt` (a trailer, a first episode, a live; not kept where `film` is set — the owner wants only the whole film there), `film` (the whole film, from the owner) and `chan` (a channel of its own, e.g. `@theskaxbnk4868`) on its SEED_MEDIA row, the id of a video
  on the groups' own YouTube channels (BNK48, CGM48, BNK48 and CGM48): a trailer for a
  film, the full live for a concert or election, the first episode of a show. They were
  found by searching YouTube by title and taken only from those channels (31 of 187 the
  first time); a TV show, ad or guest spot on another channel has none. Check a link
  before trusting one found this way. A show or series whose episodes sit in a
  playlist on the groups' own channels lists every one under its card
  ("ดูทุกตอน"): `data/episodes.json`, by the work's title, `[label, video id, length]`,
  read from the channels' playlists (BNK48's ids start PLPW9IgM1jwd, CGM48's PL8aEdSGJXUm)
  and loaded when the Works page is drawn (`mediaEps`). Add a new episode there; such a
  work carries no single `yt`.
- Who is on, wherever it is shown, is a photo tile with her name over it (`rotaTile`, `rt-f`); a tap lights her in every
  round of that block, a second tap on her or a tap anywhere else lets go (`rota-hl`, `rotaClearHl`; the owner's word, 9 Nov), and while she is lit a pill at the foot of the sheet opens her page (`rotaGo`). A rota with `lanes:true` is a table instead, lanes down and rounds across, one table a kind (`rotaCell`, `laneTable`: the owner found rows of big tiles bulky, 9 Nov); โอชิฉัน keeps the same page and dims everyone else (`is-oshi-only`; the owner's word, 9 Nov). Its motion (9 Nov, `rotaAnim`, off with reduced motion): `rt-wave` dims column by column going in and out of โอชิฉัน and pops the oshi with a shine, `rt-in` cascades the lanes when the tab or day changes, a tap rings the face (`rt-tap`) and pings her other tables (`rt-ping`), and the round on now has a time bar under its heading and a soft light down its column. Many cells move only by opacity and transform. On a phone the rota wears apple.com's manner (the owner's word, 12 Dec 2026): cards with no rim and a soft shadow, plain titles with a dot of the kind's colour, square tiles 3px apart, and a booth's round (HACHICHA) lays its faces on the lane table's four columns, so every face in the sheet is the same size. A booth grid (`grid` on the rota, `.rt-grid.is-x`) has one faint hairline, unbroken from the booths' names to the card's edge, each booth's name a block of its own colour round at four corners, and the table and the pills over it run to the card's and the screen's edge (the owner, 14 Dec 2026: dashed lines that stopped short of the names looked broken). Its names stand with no pill (the owner, same day): the ring round her face says her group, only the one tapped keeps a gold pill, and a tap changes no size. In the new look's squares the one tapped (and the oshi) wears the gold ring round her photo alone: the old round face's float grew a square over the row above (the owner, 22 Dec 2026). In any rota with the โอชิฉัน tab the reader's oshi wears her gold only while that tab is picked, never left on in the others (the owner, 16 Dec 2026; `renderRota` turns her `is-oshi` into `is-mine`, and `rotaShow` swaps it back while โอชิฉัน is on); a line-up with no such tab keeps the gold. A lane table's round times stand on one line under its รอบ N, at one size for the whole row, the largest that fits every column (the owner, 16 Dec 2026; `--tf`, set in `rotaFitNames`). **Lanes are shared as a picture** (the owner's word, 22 Dec 2026; `share-lanes`, `laneShare`, `lanePills`, `nsLaneCard`): from the bar at the foot of the sheet while a face is lit, from โอชิฉัน, or from the table's heading; the share sheet picks whose (my oshi, the member tapped, everyone) and which (every round or one), and the link `/event/<id>?lane=<day>[.<member>]` opens on that day with her lit (`rotaArrive`). A table with no lanes shares her times and booths instead. Everyone can be shared there too (the owner, 22 Dec 2026): a day as one table, one booth or one hour, and the heading's share button is there for every reader, oshi or not. One member's rounds are a block a day, the day once on a grey strip and a bar of the booth's colour before each round (the owner chose it over grey alone and full colour, 26 Dec 2026). A long list goes a day at a time and no share picture is taller than 4,000 px, its clip 1,920: nine oshi over the Santy Factory's three days once came to 20,000 px and took Safari down (22 Dec 2026) — try a share card with many oshi on the longest event before it goes out. An event with rounds of several kinds and/or days
  carries `rota: { day?, head, where, kinds:[{k,th,en,c}], rounds:[{d?,k,n,a,b,ids}] }` (`renderRota`: day pills when the
  rounds span days, tabs by kind and "โอชิฉัน", rounds past or on now marked by the clock) — the Busking day and the
  Haunted Graveyard. A kind with `of:'<kind>'` is one more lane of that booth (Santy Factory's special Snap & Smile! lane, 27 Dec 2026), with `row` its short name in the table; in the 3D booths it is a fourth cabinet beside the three, red and gold with its poster in the frame (the owner, 26 Dec 2026; `addLane`, `LANE` in booths.js, `booth-snapx-1.bin`), fetched and put up only on a day that has the lane, and an hour only the lane is open (18:30) can be picked. A round's `guest:'<name>'` with `photo` (in `photos/guests/`, cut from the official poster) is somebody outside the groups: a tile like the others', in everyone's share pictures too, with no page to open. A roadshow's `lineup` and a booth's `slots` keep their own tables but draw the same tiles.
- **Booths in 3D** (the owner's word, 22 Dec 2026; Santy Factory): `booths.three:true` on an event with a `rota` puts a switch ตาราง | บูธ 3D over its member schedule (`rotaView`; the owner, 22 Dec 2026: the two take turns in one place, the table first; the day goes along both ways, and a member lit in the table is found at her booth): one booth at a time, turned with a finger, with that round's members in it (`b3Sync`, `b3Load` in index.html; `lib/three/booths-ui.js` the pickers and the words in Thai and English, `lib/three/booths.js` the models). It reads the event's own `rota`, `booths` and `dayTheme`, so a changed schedule needs no second edit. three.js loads only when the reader picks 3D; the viewer is one live element put back after each redraw and let go when the sheet closes. Snap & Smile! is three real photo-booth cabinets dressed for Christmas and Roll & Hop! three lanes of squares 1–10 leading in, both as the owner said the real ones are; the other booths are modelled after the posters and where each stands is not announced, so the page says บูธจำลอง: keep that. The lettering and the characters are cut from the official posters (`bg/santy3d/`), never drawn. **All eight are modelled in Blender** (the owner's word, 24 Dec 2026, after a trial on Santy Sprinkle Party!): `scripts/blender/santy-sprinkle.py` and `santy-booths.py` (the other seven; `santy_parts.py` the house they share, `kit.py` the tools and the writer) each write a whole booth, with its soft shade baked into its colours, to `lib/three/booth-<kind>-1.bin` (gzip, 230–390 KB, fetched only when that booth is shown): `Blender -b --factory-startup --python scripts/blender/santy-booths.py -- <kind> lib/three/booth-<kind>-1.bin`, a few seconds each (`SHADE=8` for a rough try). The page still puts in the members, their names, the lettering and every picture and number on a prop, so nothing written is ever in a model. A booth comes in whole, once its file has (กำลังตั้งบูธ… meanwhile), and one passed by before that stops loading; a file that has not come in 9 seconds gives way to the booth built in code (`house()` and what is marked `solid` in booths.js: keep them). A new event's booths need models of their own, and their pictures and numbers in `PROPS` by the rota's kind. A changed `.bin` needs a new file name.
- **An event in parts** (the owner's word, 15 Dec 2026: The Original Stage "สถานีเชียงใหม่" is its stage rounds and its Cheki rounds): one card in every list; `parts:[{id, th, en, sub, subEn}]` on the event, and a tap on its card opens a small sheet with each part's first poster (`openEvParts`); each part is a page of its own, and a switch at the top of each page goes to the other (`evPartSwitch`, the same place in history), staying where it was on the screen with no pop-in (the owner, 15 Dec 2026: it jumped to the top). A part other than the event itself lives in `EVENT_PARTS` with `partOf`, never in `SEED_SCHEDULE`, so it has no card, calendar bar or /e/ page; `SEED_SCHEDULE.find` falls back to `EVENT_PARTS`, so lookups by id (the sheet, its address /event/<id>, the poster viewer) find it — use `find`, not `some`, to ask whether an id is an event. A lanes rota's round can carry `wait:[ids]`, a name the official table marks WAITING with no lane yet: a รอเลน row under the lanes.
- An event can carry more pictures to swipe through under its first: `poster.more = [{ img, w, h, th, en }]`
  (`posterSlides`, `fitTrack`: clear dots under it and the swipe takes the shown picture's height; `th`/`en` name each dot for screen readers, the first by `poster.th`/`poster.en`; each opens the viewer as
  `pm:<event>:<n>`). The card and the shop show the first only. A photo print sold on a plain poster (the Birthday Fanmeet souvenir photos) carries `turn:[x,y,w,h]`, its place on the picture: opened full size, the print alone turns round in 3D as the GE posters do (`bindPoster3D`, `data-box`), white on the back, while the poster and its words stay put (the owner, 24 Dec 2026: depth inside the photo and a mere tilt were both turned down). Things sold as a piece each get a page each: the pack in `shop.packs` names it (`page`), the pages are `parts` in `EVENT_PARTS`, the sale stays one bar in the calendar, and there is no switch between them (the owner, 24 Dec 2026: two cards that opened one page with both photos read as a mistake). No redraw lands on a row being moved sideways — posters, today's cards, the iAM48 posts, a deck, a lane table: one that comes while a finger is on such a row, or while it still glides or snaps, waits until it settles (`swipeBusy` at the top of `renderMain`; a press, a key or going back is drawn at once), and a row built anew is put back where it was (`rowKeep`/`rowPut`, beside `trackKeep` for the sheet's posters). On a computer the posters turn one at a time: a trackpad swipe of any length moves exactly one and its glide is spent on it, and a mouse can drag them (`trackTurn`; left to the snap, a short trackpad swipe was pulled back, the owner, 12 Dec 2026). The owner, 12 Dec 2026, a third time: the earlier fixes only put the posters back after the redraw had broken the swipe off.
- A link the whole event is about (the audition's application form) carries `cta:true` (with `sub`/`subEn`, a line under its label): one big button in the poster's colour under the title on the event sheet, counting the days left to the event's end (`renderEventCta`, `evCtaOn`, `.ev-cta`; the owner asked for it loud, 16 Nov 2026). After the event it goes back to a plain chip among the links. `c` on the link is its own colour and `flat:true` the calm look (one flat colour, squarer): the audition's is the plum of audition.bnk48.com's own button, at the owner's word. `poster.grad:{light,dark}` on an event is a wash written by hand that wins over the one read off the poster (`data/poster-grads.json`): the audition's sheet is the application site's pale lavender, not the poster's violet.
- An event poster (`poster.img`) shows on its card from a small copy,
  `<poster>-s.jpg` (or the lighter `<poster>-s.webp`, `POSTER_WEBP`): run `sh scripts/make-event-thumbs.sh` after adding one,
  then `node scripts/make-poster-webp.mjs` and `node scripts/make-poster-grads.mjs` for its sheet colours.
  A line-up of every current member (or a whole group) prints as "All Members"
  / "All BNK48 Members" / "All CGM48 Members" by itself — still list the ids.
- Three languages: `EN/TH` (mix, the default), TH and EN. New Thai UI strings
  need an entry in the `EN` table.
- Member photos: files under `photos/<member id>.jpg`, about 400×400 (the
  owner's 1500px originals live in Documents/48TH/…/Profile). A few still carry
  a base64 `photo:` — either form works. A replaced photo needs a new file name. Where a photo is shown small it comes from a 192px copy in `photos/s/`
  (`photoSm`; run `sh scripts/make-photo-thumbs.sh` after adding a photo; a missing copy falls back to the full one).
- A member's education is `edu:{ u, f, h }` on her record (university, faculty and major, honours), drawn as การศึกษา on her sheet and her /m/ page (the owner's word, 16 Dec 2026). A fact the site does not have (hobby, likes, height …) is left off her sheet, never drawn as a dash (the owner, same day). Only from the groups' official congratulation posts for a degree finished, never a school she still attends.

## iAM48 posts

The home page's "iAM48 ล่าสุด" row (zone `iamtl`, `renderTimelineZone`) shows what
members post in the iAM48 app, from `api.48thdb.com/timeline`. The Worker walks the
app's public post pages (`tlScan`, its own cron, every minute since the Workers Paid plan on 10 Nov 2026 — see worker/README.md):
there is no list of posts, only numbers shared with lives and everything else.
A card shows the first three lines and one small picture and opens the post on
iAM48; a Special Thanks (her letter to her fans, two in the week it was added, on a page address of its own; `ty`, the owner's ask, 14 Dec 2026) is in the row too and stays three days, and stands out as it does in the app: a cream card with a gold rim, SPECIAL THANKS on a gold banner (`.tl-card.is-ty`, the owner, 19 Dec 2026); posts locked to the app ("Exclusive on iAM48") are a strip of names only and
their content is never asked for. A tagged account comes as `@**NAME|121**` and is printed @NAME in bold, as in the app (`iamText`, the owner, 27 Dec 2026): print the app's text through it. Never show or keep the gift senders' pictures. The walk once stalled twelve hours at a gap in the numbers (7 Nov 2026), not at a Cloudflare limit — see `blind` in `tlScan` and worker/README.md; a change to the Worker reaches visitors only when it is deployed with wrangler. A GitHub Actions job (`.github/workflows/check-timeline.yml`, 09:00, 15:00 and 21:00 Thai time) runs `node scripts/check-timeline.mjs`, which compares the site's posts with the app's pages and fails — so GitHub emails the owner — when a listed member's post is still missing seven minutes after first seen; run it by hand any time.

**Champ of the Week on her page** (the owner's word, 20 Dec 2026; `renderMemberThanks`, `.thx-card`): every Special Thanks letter she has written, newest first, above her lives, under the heading "Champ of the Week" in every language; a member with none has no such section. The timeline holds a week, so the nightly job (`scripts/collect-thanks.mjs` in lives.yml) keeps the letters for good in `data/thanks.json`: first lines, one picture, the number that opens it on iAM48. The app has no list of older ones; those from 1 Jan to 13 Dec 2026 were found by asking number by number (50 letters, 39 members), each day pinned by reading the app's "N days ago" at midnight. A few of them thank fans for a birthday (Special Fans Day) and never say Champ of the Week: they are the same thing, every Special Thanks is kept (the owner's word, 21 Dec 2026). Her photo stays as she put it up, never turned or cropped upright (the owner, same day). Two letters or more lie in one row to swipe, the next card peeking in at the screen's edge (`.thx-list.is-row`; the owner chose it over folding, 21 Dec 2026, and asked the same day for two to swipe too: stacked, two ran long).

**แคมเปญวันเกิดใน iAM48** (the owner's word, 13 Dec 2026; `renderBdc`, `renderBdcZone`, `openBdcSheet`, worker/campaign.js): fans give
cookies in the app towards a member's birthday billboards, each campaign a public page (app.bnk48.com/campaign/<n>, numbers in one sequence,
no list). One Durable Object reads the open ones (every 20 s while a page that shows them is open, 10 s for ten minutes after a move, else
the five-minute cron) and sends the open pages a new total over a WebSocket; the figure is written in where it stands, no redraw. Her
sheet has the full card; her birthday chip a 🎂🍪 pill with the days left; under the chips every open campaign as a card in a row to
swipe (`.bdc-row`, the other card rows' snap and motion; the owner's word, 14 Dec 2026, replacing one card and a "see all" line): the
one closing soonest first, the reader's oshi included (the owner, same day). The tiers are read off each page: BNK48's third is 600,000 and CGM48's 500,000, with
other billboards, so never write them in the page. Never rank the campaigns (the row and the list go by closing day, never by total),
and nothing urges anyone to give: cookies cost money. The pages name no givers, and one move may be several gifts.

## Notifications: แจ้งเตือนงาน

A reminder about 30 minutes before an event starts, from the ☰ menu (`openPushSheet`, `pushSubscribe`; hidden
until `GET api.48thdb.com/push/key` answers, so the page can ship before the Worker). Web push: the browser's
subscription goes to the Worker (`POST /push/sub`, KV `ps:<hash>`, with `mode` all or oshi and the reader's oshi
ids); `scripts/build-calendar.mjs` writes `data/push-schedule.json` (every start time, from SEED_SCHEDULE) with the
calendars; the Worker's own cron (`4-59/5`, `pushTick` in worker/push.js) picks starts 25–35 minutes away, queues a
message (`pm:<hash>`) and wakes the browser with an empty VAPID-signed push — nothing is encrypted; `sw.js` then
`POST /push/msg` for the text and shows it. iPhone allows web push only from the Home Screen app, so there the
button first sends the reader to "เพิ่มเว็บไว้หน้าโฮม". Setting up: the private VAPID key is the Worker secret
`VAPID_PRIVATE` (file `worker/.vapid-private`, gitignored; `npx wrangler secret put VAPID_PRIVATE <
.vapid-private`), the public half `VAPID_PUBLIC` is in wrangler.toml. At most 40 pushes a run (the free plan's
subrequest limit). Not sent yet: live-now and election results.

## Check-in by photo: เช็กอินงาน · สมุดแสตมป์

At an official event with a venue (not online, not a period) a signed-in reader photographs a sign, backdrop or screen that
carries the BNK48 or CGM48 logo (the owner's rule, 9 Nov 2026) and the event is stamped in their book. The button is
`renderCheckinBtn`, a small pill right after the date and time on the event sheet (the owner's choice, 9 Nov; once stamped it reads เช็กอินแล้ว), open from 45 minutes before the start to 30 minutes after the end
(`ckOpenNow`); the owner may try it on any physical event at any time. The sheet is `openCheckin`; the book is the profile zone
`stamps` (`renderStampBook`, a row in `LAYOUT_ZONES.profile`); a stamp is an ink stamp in the colour of the kind of event
(`ckStampHtml`, `ckColor`; the owner chose this look over a gradient coin and a ticket, 9 Nov). Hidden until `GET api.48thdb.com/checkin`
answers 405 (`checkCheckin`), so the page can ship before the Worker. **Never tell the reader what is checked** (the owner's word):
the sheet says to show the logo clearly, a refusal says no sign was found, nothing more. The photo is shrunk in the browser
(1024px JPEG), sent to `worker/checkin.js` and **never kept**; the Worker keeps only `ck:<event>:<uid>` and `ckh:<event>:<hash>` in KV
IAM for 120 days. It verifies the Firebase token (`firebaseClaims`, shared with `isOwner`), the event's window in
`data/push-schedule.json` (45 min before to 7 h after a start, no online event), one stamp per account per event, one
picture per event (SHA-256), 8 tries an hour, and asks a vision model (`MODELS` in checkin.js, tried in order) whether the picture
shows the logo or name. The model has not been tried on real event photos: the owner can test it from their own account (the answer
shows `[model: word]` after a refusal) and change `MODELS`/`PROMPT`. The logo alone is not proof of being there (it is on every
official post), so the real guards are the window, one per account and the picture hash; stamps are for fun, nothing is redeemed.
Stamps live in localStorage `48thdb-stamps:<uid>` and `users/<uid>.stamps` (no new Firestore rule: `users/<uid>` is the reader's own),
joined by union (`ckFromAccount`). A new stamp gives the cat `CK_COOKIES` (3) snacks, the 🍪 in her home (`_meow.snacks`, cap 99).
Deploy the Worker with wrangler (`worker/`) for the button to appear; no secret or binding is new (it uses `AI` and `IAM`).

## การ์ดเมมเบอร์ (/cards)

Collectable cards of the members (the owner's word, Dec 2026): `cardpack.js` + `cardpack.css` (the page), `lib/three/card3d.js` (cards and pack in 3D), `worker/cards.js`
(Durable Object `CardBank`, binding `CARDS`: holds every album and does every pack and swap, so nothing can be faked), `CARD_SERIES` in the page. Raise the `?v=` of a
changed file; a changed picture, `.bin` or sound needs a new name. Tests: `worker/.cards-test.mjs`, `.cards-test2.mjs` (Node needs a loader for the JSON import).
- **One single = one set**, named by the single, no "Series", no numbers anywhere on a card. Every member the same number in a set; the level (Common ●, Holo ◆, Gold ★, at the
  top right) is the finish only. The foil never covers her face. Cards are thin, their back is her facts (group, generation, team), never dealt face down.
- **How many are made is the owner's alone**: typed once on the cards page (🔒, `lotCard`; `id:'*'` releases every set), kept by the Worker, never written in this public repo, a
  commit, a page or public data. A released lot is never cut. **Lots go one after another** (the owner, 27 Dec 2026; `moreForm`, `/lot/more`, `runs` in the Worker): lot 2 goes out as big as lot 1 for every set at once, or a few sets and levels at a time, never past a lot's ceiling, which is lot 1's own numbers, kept by the Worker alone; a set's next lot begins when the one before is full. Asked once more before it goes, and a request sent twice adds once (`made`). A new single's set goes out by the same sheet as its lot 1. So no page says that no more are made, nor that a new lot may come (the owner, the same day). A set not released is not shown to readers.
- **Packs**: one a week with five cards, a new one every Saturday (the owner, 27 Dec 2026; Monday before); one card for the day's challenge, for five days running with every bar of the cat at 85 or more (the owner, 26 Dec 2026), and for a check-in (one a day, any level by odds of its own, `CK_ODDS`, with a Gold hard to come by; the owner, 26 Dec 2026). Everything is free. Never show who owns
  what, never a ranking.
- **Packs handed out by a link** (the owner, 27 Dec 2026; `giftCard`, `giftForm`, `openGift`, `/cards/gift/<code>`, `g:<code>` in the Worker): the owner alone makes one on the cards page: how many packs, 1 or 5 cards in each (drawn by chance from the lot when opened), for how long, a name if they like. One pack an account, the first to come; when the last is taken the link says หมดแล้ว. A pack taken waits in the reader's list. How many are gone is the owner's to see, never who took them; a reader is only told open, gone or closed, before signing in too. Signing in from the link comes back to it (`_authTo`). Tests: `worker/.cards-test3.mjs`.
- **Against spare accounts** (the owner, 27 Dec 2026, who asked whether cards can be farmed): a pack is opened, and a gift pack taken, only by a verified e-mail or a Google account (`settled`, `x-ev`). The e-mail is verified **once, as the last step of making an account, and nowhere else** (the owner, the same day: not on the cards page; `renderVerify`, `halfIn` in index.html): until then the site treats the new account as a guest. Accounts made before `VERIFY_FROM` (in index.html and worker/cards.js: change both) count as they are and are never asked; one mailbox opens packs for one account (`mailOf`: dots and +tags at Gmail are the same box, `box:`). A new account swaps at once: a seven-day wait was built and the owner did not want it (the same day; don't bring it back unasked). Addresses that only look alike may be different people: never stopped, only listed for the owner (`alikeCard`, `/cards/alike`), kept as hashes and an address with its middle hidden, never whole; privacy.html says so. The cat's pack still takes the device's word: one card in five days.
- **The day's challenge ends on a summary** (`sumSheet`, `/ch/sum`; the owner, 27 Dec 2026): the score, the time and every answer gone over, there again from the pack's row (ดูสรุป) till the day is out; the Worker keeps what was said and sends nothing of it while they play. It is only to look at: a share picture was drawn and the owner did not want it (the same day).
- **The album** opens on การ์ดที่มี: every card held, from every set, the newest and the rarest first, with counts on the sets' chips; any card or a whole pack can be shared as a
  picture (`cardShot`; only Gold before). **The whole album** can be shared too (`openAlb`, the owner, 26 Dec 2026): up to nine cards in one picture, drawn by chance from the highest level down (all the Gold, then Holo, then Common) with another draw a tap away, or picked one by one; it follows what the page shows (every set or one, everyone or my oshi). No name on it, and never how many were made. The owner alone sees how many are left (`lotCard`, tab ซอง) and may put cards of their own back in the lot (`/cards/return`, `back:<set>` keeps
  their numbers, so a number is never out twice): putting one back never changes what was made, only what is left (the owner, 26 Dec 2026).
- **The small cards have the same backdrop as the card held up** (the owner, 27 Dec 2026: they all had Common's slanted lines): Common's lines, Holo's cracked ice, Gold's sunburst, as pictures `bg/card-*-1.webp` drawn by the 3D card's own shader (`scripts/cards/make-grounds.mjs`; `--gd` in cardpack.css and on `.mc` in index.html, `ground` in cardpack.js for the drawn share pictures). After a change to the shader's backdrop, draw them again under a new number.
- **Which level is the highest** is shown under the packs (the owner, 27 Dec 2026; `levels`, `.cp-tier`): one member's card in all three finishes, Gold สูงสุด to Common ต่ำสุด, the reader's oshi, else another member each day, so nobody stands for a level. Beside it (under it on a phone) how many sets there are and what a set is, เพลงละชุด with that song's profile photos, with her card from three songs (the owner, the same day). Samples, marked so, and never how many are made.
- **A card held up has one แชร์** (the owner, 27 Dec 2026; `openSend`): a sheet with the picture or a clip of it, seven seconds, turning to its back and round again so it loops (`clipCard` in card3d.js, `lib/three/mp4.js` puts the file together). The clip is made on the reader's own device and sent nowhere, begun as the sheet opens so it is ready when pressed. Each encoder must write a dozen frames before it is trusted: Safari in the Simulator says yes to H.264 High and then writes nothing. The picture is the very card on the screen too, a 3D still turned a little (`stillCard`; the owner, 27 Dec 2026: the drawn one had no pattern behind her); a pack, an album and a device without WebGL are drawn (`paintCard`), each level with its own backdrop: slanted lines, prism, sunburst. A line in colours or in the middle there goes through `hueText`/`midText`, never a gradient on `fillText`: on a reader's phone the Thai heading was placed as if it had no width and cut after one letter (27 Dec 2026).
- **On a computer** (from 1024px; the owner, 27 Dec 2026) the page is as wide as the home page and the shop, 1440px, and laid out for it (the block at the end of cardpack.css; `cp-cols`, `cp-aside`, `cp-main`): packs stand up as tiles, the owner's own figures in a column beside them, the album's sets a list down the side that stays while the cards scroll, the swap's rules beside the offers. A phone's page is untouched by it. The trade sheet (`.is-make`) is laid out for it too: the swap and its button on the left, the members a list to scroll, her cards beside it.
- **Found on Google** (the owner, 27 Dec 2026): a plain page for every released set, `/card/<set>` (the folder is `card/`, never `cards/`) and `/card/` with all of them, with
  `sitemap-cards.xml` and `og/card-2/<set>.jpg` for chats. **One card a set is shown** (its face, `scripts/cards/faces.mjs`, `photos/cards-2/`), the others closed with the member's name alone: showing them all would spoil the packs (the owner, the same day); the home page's tile shows faces too (`CARD_FACES`). `scripts/make-card-pages.mjs` writes them in the "Event and song pages" workflow, every night too; which sets are out comes from the bank (`GET /cards/sets`,
  names only). After a new set is drawn run `scripts/cards/make-shots.mjs`, then `make-card-pages.mjs`: a set with no picture waits. A reader not signed in sees three faces, how it goes
  and every set on /cards (`drawGuest`, from `card/sets.json`). The ways in are real links (`<a href="/cards">`). Swap and gift links answer `noindex`: they are for the one they were sent to.
- **Swaps** go by a link or by its code of 8 characters, typed in on the trades tab (`codeSheet`, `useCode`; the owner, 26 Dec 2026), and the giver names the card wanted or lets the friend choose any of theirs of that finish (`any`, `payOf` in the Worker, `needOf` in the page) (`fair` in the Worker, `DEALS` in the page: change both; the owner, 26 Dec 2026): Gold for Gold or any three Holo, Holo for Holo or any three Common, Common
  for Common. Only a Common can be given away, so a Holo or a Gold cannot simply be sold through a gift link. The card wanted is found by a name typed or a face tapped: every card of hers from every set comes up at once, never a set to choose first (`findCards`, the owner, 26 Dec 2026); while a phone's keyboard is up the sheet stands above it (`kbFit`).
- **A swap's link in a chat** shows the cards themselves (the owner, 26 Dec 2026): `scripts/site-worker.js`, the only code in front of the site and only for `/cards/trade/*`, gives the page that offer's title and picture
  (`/cards/peek/<code>`, the cards only, never whose), and `worker/cardog.js` puts the picture together with Cloudflare Images (binding `IMAGES`; free up to 5,000 different pictures a month, past that the usual picture) from the layers
  in `og/cards-2/`. After a new set or member run `scripts/cards/make-og.mjs`; a changed layer needs a new folder name. A reader's own picture is never taken for it.
- **Ways in**: the ☰ menu with a count, a tile on the home dashboard (`cardsTile`, it can be moved and hidden), a row of the reader's own cards on each member's page
  (`renderMemberCards`), the check-in. They draw from the device's copy (`48thdb-cards:<uid>`), so nothing arrives late.
- **The pack** is a sachet like the ones photocards are sold in (the owner's photo, 27 Dec 2026: the shape, not the sticker on it): a flat seal all the way round, a notch each side where the tear starts, the middle blown up and glossy, the logo printed on the foil. It is simulated in Blender (`scripts/blender/pack.py`, `studio.py`, `pack-maps.py` → `lib/three/pack-2.*`, the room it mirrors still `pack-1-room.webp`), drawn in code when the files do not come; the packs' rows show it small (`.cp-pk-ic`). It carries the
  site's own logo, tears along one clean line, and the cards rise from inside it. The tearing sound is a CC0 recording (MrFossy, freesound 590221).
- **Cut-outs** (`photos/cardcut/<set>/<member>.webp`, `-s` small): `scripts/cards/matte.py` and `make-cuts.mjs`, from the official profiles in the owner's folder. Hair clean, white
  bows, flowers and earrings kept. A better cut can replace one at any time: the card held stays the same card. `scripts/make-cards-data.mjs` writes `data/cards.json`.
- The Worker keeps readers under `m:` and offers under `o:`; `u:`/`t:` are from the first server part (18 Dec 2026) and count for nothing.

## AI in the search: ถามเว็บได้

A question typed into the search (`renderAskBlock`, `askAnswer`). The Worker's
`/ask` (Workers AI) only turns it into a query (intent, names as typed, when,
month, group …); the page finds the answer in its own data and draws its own
cards, so nothing in it is made up. Names are found in the question first
(`askMembers` — the model misspells Thai names, and a two-letter Thai name or a
short English one counts only when the model read it as a name too). It answers
events, birthdays, members (group, generation, hometown, hobby, tallest, youngest)
and songs (who sings, centres, the latest single); anything else says so. A question about a named member's age, height, birthday, team, generation, hometown, hobby, blood type or real name is read from its own words (`ASK_TOPICS`, `askFacts`) and wins over the AI's intent: two names give the age gap in years, months and days, or the height gap ("ฮูพอายุห่างจากลูกเกดเท่าไหร่" came back as their songs, 7 Dec 2026). Captains' posts too (`role`; the site has no appointment dates, so "who was first" is said to be unknown). A nickname that is an everyday word (ก่อน, เมษา, นาย … `ASK_WORDY`) counts only when the AI read it as a name, and never as the question's last word ("…กัปตันก่อน?" found Korn). A question about someone the data cannot answer says so (`askDunno`) instead of "0 songs". A province in a question that is not about events is read as a hometown even when the AI took it for an event's place ("เมมเบอร์จังหวัดชลบุรี", 7 Dec 2026). Hidden
until `GET /ask` answers 405 (`checkAI`). A morning summary written by AI on the
home page (สรุปวันนี้) was tried and taken off at the owner's word — don't bring it
back unasked.

## เหมียว (the pixel cat)
The stretch pose is drawn by `meowStretch` (rump up, head low and joined to the shoulders, thin reaching front legs; the far hind leg is letter `d`, a shade darker than `f`), not from the shared pose tables. The owner chose it over the older stretch and kept the older belly-up; her sit keeps the old body but has a straighter back and no front legs, only two small feet peeking out under the chest (`MEOW_SIT`, the `'offooffo'` feet; one foot when a paw is up) — a taller redrawn sit and a redrawn belly-up were tried and turned down; 16/32-bit versions were tried and turned down too. Change a pose only when the owner says it is unclear, and show old beside new first.

**She is drawn by `catposes.js` everywhere** (the owner's word "ใช้แมวแบบใหม่ทุกที่", 27 Dec 2026): on the pages, over a popup, in her home, on the pill, the profile card, the adopt sheet and in the shared room. Still pixel art at the size she always had, some 40 poses drawn part by part (washing, a leg up to lick, scratching, kneading, on her side, stretching, stalking, a leap and a landing …), each frame of a pose drawn once and kept. A cat's look is worked out from her birth time (`lookOf`), so no two are alike and every screen agrees: a shade of her coat, the lie of her patches or stripes, and birthmarks (`MARK`: white chin, socks, a tail tip, one odd eye, a kinked tail …), named in her home as ตำหนิ. She grows from a kitten in a box to a grown cat in about two months, slows down when old, and fills out or thins with her weight. `catLoad` fetches the file (raise its `?v=` with a change); until it comes, or if it does not, `meowSprite` in the page draws her the old way: keep it. Her sit, loaf, belly-up and stretch are the ones the owner liked: don't redraw those unasked.

A reader's own pixel cat (`MEOW_*`, `meowInit`; adopt from ☰ "เหมียวของฉัน": 47 looks in `MEOW_BREEDS` grouped as
Thai cats, coats and breeds (`MEOW_GROUPS`) — a breed is a palette, a pattern drawn per pixel by `meowColor` (tabby,
calico, cow, points, saddle "สะพายเป้", bicolor, tortie, mask, spots, ticked, classic…) and optional shape (`legs:'short'`,
`tail:'bob'|'fluff'`, `ears:'fold'`); a box knocked 48 times, a name). Old pets keep their key, so never rename one.
Needs อิ่ม/สนุก/ขนนุ่ม/พลัง run down by the hour; snacks come from coming back and opening events/members.
Kept in localStorage `48thdb-meow` and `users/<uid>.meow`. On every page she lives on her own (`MeowRoamer`) **in the
page itself**: her coordinates are page coordinates (`meowLedgeBox`), her layer scrolls with the page (`_meowPage`), and
scrolling never moves or drops her — the reader scrolls to find her (or "เรียกน้องมาตรงนี้" in her home). Her floors are
the tops of the cards over the whole page, nearest her first, and the page's foot (`meowScanLedges`); `think()` weighs
what she wants (explore, sniff a member's name — her oshi gets hearts —, nap, groom, zoomies, come to the mouse, ask
for food, wander off the screen) and `meowRoute` finds the way: hops, drops off a card's end, climbs up a card's side,
or up the screen's edge. Jumps and falls are under gravity. She notices a moving mouse, a tap near her, a butterfly
(`MeowBug`), and can be dragged and dropped; one tap pets her and opens a ring of buttons around her (`meowRingOpen`: feed kibble, ball, wand, brush, pet, and 🏠 for her home), done right there on the page (`meowDo`). She lives on **one page at a time**: `pet.page` keeps the view she is on (set on first mount); on any other view she is not drawn and a paw pill in the corner says where she is and brings her over (`meowHere`, `meowCallPaint`, `meowBringHere`; "เรียกน้องมาตรงนี้" in her home does the same). When she is off the screen, every 6–11 s (4–7 hungry) a meow — only cat sounds, never words — shows at the top or bottom edge on her side, with an arrow (`meowEdgeTick`). **Body and nature** (`meowGenes`, once per cat): a sex — calico and tortoiseshell are female (a male about 1 in 3,000), orange ones about 4 in 5 male — and a nature `pet.trait` {act, play, love, food, cur, bite, vocal} drawn with breed leanings (`MEOW_BIAS`: orange greedy and nibbly, Siamese chatty, Ragdoll/Persian lazy, Bengal/Abyssinian busy) that weighs everything she chooses in `think()`: how much she roams or naps, plays, asks for attention, meows, gnaws card corners and toys (`chew`), love-bites or walks off when petted too much. **Weight in kg** (`meowKg` = breed/sex ideal from `MEOW_KG`, scaled while she grows, + `pet.fat`): food she did not need adds fat at 7,700 kcal a kilo (wet treats most, `meowEats`), play and an active nature take it off slowly, starving loses it; builds by weight against ideal (`MEOW_SHAPES`, `meowFatten` at 1.18 and 1.38). Two wet treats a day while not hungry put on about a kilo a month. Shown under her name at home with her sex and two words for her nature. A greedy cat takes food until fuller and sooner than a picky one (`meowWontEat`). **Nobody puts her to bed, and there is no bedtime**: no sleep or wake button. Like a real cat she sleeps 12–16 hours a day in bouts of about an hour, mostly in the middle of the day; most awake at dusk and dawn (crepuscular), and often up at night to run about (`MEOW_AWAKE` by the Thai hour, `meowAwakeOdds`, `meowNightOwl`: night zoomies weigh ×3 in `think()`). While she is out of sight (`meowUnseen`) `meowAdvance` sleeps and wakes her in bouts and lets her drink; found asleep, she sleeps the bout out on the page. A stroke while she sleeps may wake her (`meowNudge`). **Thirst** (`p.water`, the น้ำ bar): −3 an hour awake, wet food +15, kibble −4; one water bowl (`_meow.bowl` {page, fx, fy, lvl, at}) set down beside her by the ring's เติมน้ำ (or a tap on the bowl) and drawn with her toys (`meowFillBowl`, `meowDrinkPlan`, `meowBowlRx` puts her muzzle at the rim); she drinks by herself when thirsty, day-old water only when really thirsty; a day dry counts as sick. **Meddling** (`meowThings`, the `poke` choice, weighed by curiosity and play): anything on screen is hers — buttons, links and chips she paws so they wobble (`meowPoke`, CSS `meow-poked`, transform only), pictures she stares at, pats or curls up on, things that move or blink (`MEOW_MOVE_SEL`: the ticker, live badges, live clocks) that she watches and chatters at; when the reader types she comes over and sometimes ‘types’ too. **She is free to be on any page — she does not always follow the reader** (the owner's word): out of sight she rolls every 1–3 min (`rollPage`): a clingy cat (`trait.love`) often comes over to the reader's page (first roll 3–9 s after a page change), an independent one rarely (30–90 s, ~10% a roll), and otherwise she may wander to another page (`meowOtherPage`); leaving the screen (`goAway`) she may also not come back to this page. The paw pill says where she is and brings her over. **Mouse** (`MeowMouse`, `meowMouseMaybe`, every 25 s): comes up from behind the top edge of a card — or of an open popup, when one is open — (a `.meow-hole` box clips what is below the edge), looks about, may run a little way, ducks the moment the cat is near and awake; the cat then goes and stares at its hole (`think` case `mouse`, `_meowHole`). **Popups**: while a `.modal-glass-card` is open her head comes up over its top edge (`MeowPeek`, `meowPopCheck`; on a tall phone popup only her ears) and the roamer hides; mice come out over the popup too and run from her head. A member or event that has just come onto the page (`fresh` in `think`) is stared at (`inspect`, then `watch`). The profile has an adopt/visit card (`renderMeowAdopt`, `.meow-adopt`, action `open-meow`). **Visitors** that come by for her to stalk (`MeowBug`, `MEOW_VISITORS`, `meowBugMaybe`): a butterfly, dragonfly or bee by day (the bee stings back half the time), a moth at night, a bird that crosses high up (she can only watch it and chatter) and a leaf drifting down; a new pixel kind is a row in that table. **Toys** (`MEOW_TOYS`: ball, toy mouse, box, cushion, catnip): from the ring's วางของเล่น tray the reader taps the top of a card to leave one (up to four a page, kept in `_meow.toys` as shares of the page's width and height and drawn on the nearest card); she goes to them when she likes or when one is tapped (`meowToyPlan`: bats, stalks, sits in the box, naps on the cushion, rolls in catnip). Toys and the water bowl can be dragged like her (`meowToyDrag`, `touch-action:none` on `.meow-toy`): dropped over a card's top they stay there, dropped in mid-air they fall to the next card below; a moved ball or mouse may catch her eye. `meowToysPaint` holds off while one is in hand (`_meowToyDragging`) — the 4-second `meowPlace` redraw used to drop it. **Like a real cat** she mostly rests: long naps (1½–7 minutes), long loafs, little exploring, about a third of visits she is found asleep, and on a lazy day (`pet.lazy`, 30% of days) she hardly gets up. **One cat per account, on every device.** Signed in, her cloud copy `users/<uid>.meow` is the cat: after sign-in `meowFromAccount` makes it the device's cat (a different cat found on the device is put aside in localStorage `48thdb-meow-aside`, not lost; the same cat keeps the newer copy; an account with no cat takes the device's). Nothing is uploaded before the account's copy has been read (`_meowCloudRead`) and an empty cat is never uploaded, and adopting a new cat is held back while it is being fetched — so a new device, a Home Screen or Dock app (own storage, signed out at first) can never overwrite her or start a second cat. Guests' cats stay on their device; the profile card says to sign in first. Her home shows how the last upload went (`_meowSync`, `meowPushNow`: ☁ saved at HH:MM / the error code, tap to retry), and a signed-in reader with no cat on the device gets "ดึงน้องจากบัญชี" on the profile card (`meowPullCloud`) which reads the account's copy again or says the account holds none. **She learns from the reader** (`p.mem`, `meowMem`; shown as a line in her home by `meowLearned`): the hours she is fed (`mem.meals`) and the hours the reader comes (`mem.visits`, one per visit after 2+ hours away) become a habit (`meowHabit`, a circular mean once 4+ fall within about 1½ h) — before the fed hour she comes onto the screen, faces front and meows (`think` case `wait`), and at the usual visit hour she is likelier awake (`meowAwakeOdds` +.35, also while out of sight); the toys played with (`mem.toyFav`, she picks them in `think` by that) and the food given most (`mem.foodFav`: a bit more fun, and she takes it even soon after a meal, `meowWontEat(p, f)`); taps on her (`mem.taps`) and `p.bond` scale how readily she comes to the pointer. Away 3+ days (`mem.seen`, kept on pagehide) she turns shy (`p.shy`: bond halved, `bondPeak` kept; she keeps to herself, `hide`) until she is stroked, then bond returns to 90% of its peak (`meowPurr`). A reload finds her where she was (`meowSpotSave` every 5 s and on leaving, localStorage `48thdb-meow-spot`: page, x as a share of the width, the card's y, and a nap or loaf still under way; `meowSpotRestore` tries again as the cards settle for the first 8 s). A new page: she leaps in onto a
card in view (`reenter`). Some 30 looks (front-facing sit, slow blink, beckon, belly roll, knead, ear scratch, arch,
reach, look back, tail chase, sneeze, curl or belly-up sleep, hanging off an edge, flips). Night 23:00–07:00 she sleeps
where she is. Reduced motion: she only sits and loafs. Pixel art only. Island, friends and the rainbow bridge are not
built (they would need Firestore rules from the owner's machine).

**Kibble bowl, on for everyone** (the owner's word, 4 Dec 2026; `?bowl=off` turns it off on one device, kept; `MEOW_BOWL`): kibble goes into a bowl set down on the page (`_meow.food`, `meowFillFood`) and she comes to eat it later when she is hungry (`meowEatPlan`, `meowEatBowl`; while away `meowAdvance` eats from it); the lick treat can be given any time and is never refused.

**ห้องรวมแมว, on for everyone** (the owner's word, 16 Nov 2026; `?room=off` turns it off on one device, kept, `=on` back; asked for live, 15 Nov; made a long pixel room with more rooms behind it on 27 Dec 2026, "ขยายห้องน้องแมว"): a row in her home opens it (`openMeowRoom` → `catroom.js`, fetched then; raise its `?v=`). One room is 672 × 256 dots to swipe across — living room, window, cat tree, garden — by day or, in dark mode, by night (`bg/catroom/room-px-*.png`, made by `scripts/catroom/pixel.py` from the model in `scripts/blender/cat-room.py`; a new picture needs a new file name), one dot of it being one dot of a cat. **The Worker works out what every cat does** (`worker/catlife.js`, pure functions; `worker/room.js` keeps the state and the sockets, Durable Object `CatRoom`, binding `ROOM`): who is in, which room, and a timeline a cat about 75 seconds ahead (walks, jumps up by the steps, naps, washing, eating, noses touched, a chase), asked for again as it runs out, so every screen draws the same by the clock and nothing runs while nobody watches. The places to sit are `bg/catroom/spots.json`, read by the Worker; two cats never rest on one place. A room is comfortable at 20 cats and full at 24; the next one opens by itself, up to 16, and a nearly empty last room is walked out of. The room pills show only when there is more than one room; หาน้องของฉัน goes to whichever she is in. A tap strokes anyone's cat and her owner sees the hearts, or is told on their next visit. Only the cat's name, look and collar are shown, never whose she is (the id is a hash of the account). **She comes by on her own, any time** (the owner's word, 15 Nov): the room keeps a roster in the Durable Object's storage (id, name, look, collar, when her owner last came, strokes got meanwhile; gone 14 days after the owner last came, or at once by ไม่ให้น้องแวะมาห้องนี้อีก, behind the ⓘ; 800 at most), and the clock and her id alone say who is in just now (`roomIn`, the same lines in index.html and catlife.js — change both: 12-minute visits, about two in five). **She is the same cat** (the owner's word, 16 Nov): while she is at the room — on one of her own visits, or with the room open — she is not on the pages (`_meowAtRoom`, `meowRoomSync` every 5 s, part of `meowHere`); the paw pill says she is at the room and opens it, and พาน้องมาอยู่หน้านี้ / เรียกน้องมาตรงนี้ calls her back for the rest of that visit (`48thdb-room-skip`). Only for a cat that has been in (`48thdb-room-me`). A page from before 27 Dec (no `v` in its `hi`) is still answered the old way. A real-looking or 3D cat was tried and turned down: pixels only. Not built yet: the owner taking a cat with a bad name out, more than one cat a reader.

## หาโอชิจากดวง (/quiz)

A horoscope quiz, reached from the ☰ menu (`renderQuiz`, view `quiz`). reader's birthday (kept in localStorage; for a signed-in reader also in their own `users/<uid>.quiz` — the birthday, last match and finished answers of both tabs, stamped, newer copy wins after sign-in, `quizFromAccount` / `quizStamp`; a guest's stays on the device; the rules let only that account read it) against each current
member's by three systems Thai fans know: the birth weekday by ทักษา (คู่มิตร
1–5 2–4 3–6 7–8, คู่สมพล 1–6 2–8 3–5 4–7, คู่ศัตรู 1–3 2–5 4–8 6–7, 8 = ราหู =
Wednesday after 18:00 — members' Wednesdays count as by day), ราศีแบบไทย
(sidereal, เมษ from 13 Apr) and the year animal counted from ตรุษจีน (`QZ_CNY`,
1950–2026: extend it before 2027). Five questions on moments every fan knows
(fan type, three seconds at hi-touch, a late live, where to stand at a roadshow),
emoji tiles, each answer one of the four elements, then a grid of 64 emoji to tap
(sixteen sorted to each element); the most-picked element names the reader's fan type (`QZ_FAN`).
The last match is kept on the device (`48thdb-quiz-last`) for the home
dashboard's quiz tile (`renderQuizTile`): three faces of the day, or the member it
found with her % and, while the vote is open, the next good hour to vote for the
Kami Oshi. Only good reasons are printed about a
member, never a clash. It says it is for fun: no school of horoscope has been
shown to work, so don't call any "the accurate one". **Fan and artist, never a
couple**: no สมพงษ์, เนื้อคู่, สเปก or dates with her — the reader's stars are
ถูกโฉลก with a member, the questions are about watching and cheering her.
Under the result, ดวงวันประกาศผล (`renderResultsDay`, until the GE results
day): a shirt to cheer a member (her Kami Oshi first) in her เดช colour, else her
มนตรี or ศรี, the reader's own ศรี, and colours to skip — the results day's
กาลกิณี (green on a Saturday) and the reader's — by the ทักษา wheel 1 2 3 4 7 5 8 6
(`qzHouse`). Above it, while the vote is open, ฤกษ์ดีกดโหวต: the next good ยาม
by ยามอัฐกาล (`qzYams`: 1½-hour watches from 06:00 and 18:00 Thai time, by day
1 6 4 2 7 5 3, by night 1 5 2 6 3 7 4, from the day's planet) ruled by her เดช
planet or the reader's ศรี, none between midnight and 06:00. It says when, never
how much to vote: tokens cost money. แชร์ผล opens the share sheet with a card of
its own (`drawQuizCard`): the reader's fan type and stars, the member in a ring of
the eight ทักษา colours with her %, two reasons, the next two at her sides. The
finished answers are kept on the device (`48thdb-quiz-done`), so the page opens on
the last result; ทำใหม่ starts over, and leaving half way keeps the old result.

## The GE vote on the chain

Public since 1 Oct 2026: the GE2026 page's "ยอดโหวตสด" tab (`/vote`) and a
teaser on its overview. (`?v=gechain`, the owner's old copy, now opens that tab;
the baht figure is fixed at 68 a token — `gecPrice`.)
The block between `GEC-CORE START` and `GEC-CORE END` in index.html is run on its own by `scripts/collect-chain.mjs`: a call there to a function defined elsewhere in the page breaks it silently (a preview's `todaySlideOn()` did, 8–17 Nov 2026), so guard such calls with `typeof`. Once the vote is closed and every copy is read past the close and the burn (`gecDone`), the page asks the chain nothing more: the copies in data/ are final. A cold start reads `data/chain-ge2025.json` (final) and `data/chain-ge2026.json`
(the final copy: the vote is over, so the nightly job no longer reads it, the owner, 22 Dec 2026; written by `scripts/collect-chain.mjs`, which runs the page's own
GEC-CORE block), then follows the chain. The home page shows a light card
(`data/chain-summary.json`, then votes since, every 15 s). Share cards draw on
the owner's art, `posters/ge2026/share-bg.jpg` (1080×1350); it then follows the chain: near the tip, one read of GE6
transfers a look updates both the votes and the token tally. Since 13 Oct 2026 TokenX's explorer answers visitors from Thailand with 410,
so the browser reads it through the Worker (`POST api.48thdb.com/chain`,
`gecRpc` tries it first, the explorer straight second; the nightly job, abroad,
goes straight). It reads the iAM48 vote off TokenX
(`GEC_POLLS`, POST `eth_getLogs` to scan.tokenx.finance — its paged GET lists
are cached by its CDN and repeat page 1) and keeps running sums in
localStorage. The explorer's websocket (`GEC_WS`, Phoenix: `blocks:new_block` and the
poll's `addresses:` topic) only says *when* to look; the 3-second poll is the fallback. Each vote carries a salted hash, so there are no per-member
counts on the chain; don't promise them. A new election needs its poll
address and start/end blocks from the ElectionFactory's `createPoll`, and its
token's address and mint block in `GEC_TOKEN` (the supply card follows every
Transfer: mint → organiser's vault → sales channels → buyers; it checks out exactly
against the votes). A sales channel is a wallet the vault gave 1,000 tokens or more
(`GEC_CHAN_MIN`): the vault also sends a few tokens straight to fans, who are buyers.


**Volume card** (`gecVolumeCard`, under the headline of the vote tab; it replaced the older hour-by-hour list, which said the same thing). Tokens voted as bars from the first hour of voting to now, by the hour (891 columns) or by the day (a day = 24 hours from the opening, as in the day-by-day card) with a switch (`gecVolMode`, action `gec-volmode`). Four cells for what is shown: busiest, quietest not counting zero, average, and the unfinished current hour/day; gold = the tallest bar, pink = the one still running. Each bar carries its token count above it and its time (and date) under it; the bars scroll sideways, opening on the newest, and a redraw keeps where the reader scrolled to (`gecVolX`, `gecVolSet`). It is what is left of a stock-market and then coin-exchange look for the page (ticker tape, GE6/THB pair header, mono numbers, dark panel) that the owner previewed and put back ("ตัวเลขมันดูยาก") — don't bring that theme back unasked; the page keeps its normal look.
## House rules

**Pushing** (the owner's word, 28 Nov 2026). Data, content and fixes — schedule and shop updates, links, corrections, bug
fixes — go to `main` as soon as they are checked (`check-site.mjs` passes), without asking; say afterwards what went live.
Anything that changes how the site looks (a new look, layout, style, a redesign) waits: send phone-width screenshots and push
only on the owner's "ขึ้นเลย". Either way commit only your own changes — other sessions share this working tree.

**Sources.** For current BNK48 members, bnk48.com wins outright — overwrite what
the database holds. Date a graduation by the member's last day with the group,
never the announcement day.

**Links.** Only use a stream, ticket or shop link that came from the owner or is
printed on the poster. If you must fill one in yourself, say so in your reply and
name the link, so it can be swapped before the event. The owner can also correct
any event link from the event sheet; those corrections live in Firestore
(`eventlinks/`) and are laid over what is written here — when you learn of one,
fix the code too so the two agree.

**Cancelled events.** An upcoming event that is cancelled comes off the schedule (out of `SEED_SCHEDULE`, the owner's word,
27 Nov 2026), but is logged in `scripts/cancelled-events.json` (one entry: id, title, dates, venue, groups, members and line-up as
announced, reason, when noted, and whether it is still on the site). The log is never shown on the site (`scripts/` is not
deployed); it is there for the owner's questions ("how many were cancelled", "who was in them"). A postponement with a new date to
come keeps the `cancelled` + `postponed` marking. Fashion Island's roadshow (26–27 Sep) stays on the site marked, as it was.

**Pop-ups.** A CGM48 Pop Up Live held on a Thursday is usually behind closed
doors — no audience, only the YouTube stream — so it is an online event (`online:`,
no venue); the ones on tour have a venue and an audience. Don't write on the page
that it is closed-door — the missing venue says enough. A Pop Up Live (and the Halloween "POP UP หลอน", on tour or not — any title with "pop up") runs an hour unless it
says `until:` (`eventUntil`); one that follows its YouTube video ends, on the
home page and in the calendar's day sheet, when the stream does.

**Language.** Member names in English; song titles exactly as the official MV
titles them (`SONG_MIX`); venue names in whatever language the poster uses, never
translated. Everything else in Thai.

**Senbatsu Round of the thank-you event** (a rota round with `ge:true`): lane = rank from the final results (`ge2026-final`), live: it is also the last column of the Heart to Heart lane table, as on the poster (`laneTable` takes the `ge` round of the kind before it; its own row `.rt-only` shows only in the Senbatsu Round tab, `data-only`), and a lane says its rank until her name is entered, then her face pops in on every open sheet at once, without a redraw (`rotaLiveGe`; the listener compares `geFinalTopKey`).

**GE2026 final count (14 Nov 2026).** The total voted is the official one, 1,672,642.55 GE6 (`GEC_FINAL.sum`): the 58 candidates' scores add up to 1,672,642.57 (the 36 in `ge2026-final`, the other 22 in `GE_REST`, from iAM48's own page, shown under the 36 once all are read out). The poll burned 1,672,643.55 after the close, one more — a vote 1 second past the close that the scoreboard does not count — shown on the supply card as its own row. The explorer's list of transfers is 76.20 short of the poll's balance, so the vote count and the charts come from the list and the totals from the balance. Taking the burn as the total was a mistake (13 Nov).

**A candidate's facts sheet, on for everyone** (the owner's word, 15 Nov 2026; `?gefact=off` turns it off on one device, kept, `=on` back): a row of the Final Results opens a sheet of her figures and facts instead of her profile (`openGeFact`, `geFactList`, `geFactData`) — score, share, gaps, the three rounds, her earlier elections, her form, and facts counted from the page's data (first to be No. 1 or a centre twice, the song and whose choice it was, firsts, streaks, bests). Only good news is written as a fact; a missed aim or a fall shows only in the plain tables. One line is the owner's own knowledge, not counted: the first time two centres wanted one song. **Voters** (16 Nov 2026): the organiser's own list of every vote (43,581 votes, 5,649 wallets, each with the candidate's name — the chain itself still shows only salted hashes) gave `GE_VOTERS` [votes cast, wallets] a candidate, shown as two cells and a fact. Who voted is private: the wallets and wallet codes are in KV only (`gev:<member id>`, put there by hand with `wrangler kv bulk put`), never in the page or this public repo, and `GET api.48thdb.com/gevoters?id=` answers only the owner's sign-in (the sheet's 🔒 row, drawn only when `state.isOwner`). Never print a wallet or its code anywhere a visitor can see. **Shared by code** (the owner's wish, 16 Nov 2026): the owner makes a code on their profile (`openGevCode`, POST `/gevoters` `act:new|list|revoke`; KV `gek:<code>`, 8 characters, one use, 7 days), a signed-in reader types it on their own profile (`act:redeem`, 10 tries an hour) and that account may read the wallets too (`gea:<uid>`) until the owner takes it back; `gevMay()` (the owner, or localStorage `48thdb-gev` = the uid) only decides what is drawn — the Worker decides who is answered. The owner's list sorts, searches by code or address, opens a row to the full code and address and whom that wallet voted for (`geWalletWho`, `?w=` an address or a wallet code; KV `gew:<address>`, `gewc:<code>`), and links to the wallet's card on the vote page, where the owner alone also sees "โหวตให้ใคร" and may type a wallet code in the look-up box.

**The home page's GE2026 summary** (the owner's choice, 18 Nov 2026): short — the Kami 7 and the link to all 36 (`GE_HOME_SHORT`) — and gone by itself on 1 Dec 2026 (`GE_HOME_UNTIL`, `geHomeOver`); from then the dashboard's big square shows the latest releases (by date, digital and special singles too) unless the reader picked another, and a dashboard slot never repeats what the big square or an earlier slot shows.

**General Election (9 Dec 2026, the owner's word)**: the menus say General Election (GE on the bottom bar) and open `/elections` (view `elections`, `renderElections`): every election as a card, No. 1 each year, most often in the Senbatsu, and a page a year (`/elections/2025` …, `state.geYear`, drawn by `renderGEHistory(en, id)`); 2026 opens the GE2026 page, which wears the same bar with the years in it (`nuLocalNav('elections')`, the owner, 27 Dec 2026; the old look keeps a way back, `.ge-allel`). A new election goes in `GE_HISTORY`.

**After the GE2026 (16 Nov 2026)** the owner took the candidate card (poster and clip) off the member sheet; past results stay ("ผลเลือกตั้งที่ผ่านมา" on the sheet, the GE page's results tab). Other GE2026 spots (header menu, home tile, the page itself) are not yet taken off: ask which.

**Election results.** The three rounds of 2026 are written in the page (`GE_DONE`), so they show on a first visit and with no line; the database's own
document wins over them. The rounds are called **ผลด่วน 1 / ผลด่วน 2 / ผลสุดท้าย** —
never "เบื้องต้น". A rank whose score is known but whose name is not says
"กำลังประกาศ". Bands: Senbatsu 1–12, Under Girls 13–24, Next Girls 25–36, with
Senbatsu always on top.

**Design.** Keep the framed look: cards, pill buttons and chips with a visible
press effect. Flatter redesigns were previewed and rejected — don't propose them
again. Keep the pink (#E4457E) and teal (#2E8C82) accents; the official orchid
and mint appear only as a swatch on the group history card. An event sheet with a
poster is washed top to bottom in that poster's colours (`sheetGrad`), kept in
`data/poster-grads.json` — run `node scripts/make-poster-grads.mjs` after
adding a poster, because Safari on the iPhone will not let the page read a
canvas back; `poster.scene` (MYO's meadow) is the hand-made exception.

**Hidden on purpose.** Member-vs-member comparison stays reachable only by a
`?vs=` link — no buttons, no links to it. The site is web only; native apps were
cancelled over store fees, so don't re-pitch them.

**The stats page's timeline** (/stats/timeline, `renderStatsTimeline`; the owner, 20 Dec 2026) is a branching tree, in the order things happened: a trunk down the years, newest first and newest first within a year, each happening a leaf with its day on a curved branch (BNK48's left, CGM48's right from 900px, the two together on the trunk), releases with their pictures and people with their faces; what happened to one group on one day is one leaf. BNK48's first generation is one leaf of 29 on 12 Feb 2017, the day it was presented, though the wiki has them joining on three days (the owner, 20 Dec 2026); their own pages keep their own days. The year stands on the trunk itself, on its side on a phone, and sticks under the bars for as long as its year is on screen (the owner, 20 Dec 2026); the trunk is the two groups' colours blended in a year both had something, BNK48's pink while it was alone, and each branch runs from the trunk's colour into its group's (`--tj` to `--c`, masked to the curve). A card grows with its origin on the trunk, or its branch comes off the line. Singles and albums are placed by their release day (`RELEASE_DATES`, from the AKB48 wiki), not the MV's year the records carry, so five of them sit a year later there than on the Works page.

**The stats page's lives** (/stats/lives, `renderStatsLives`; the owner's word, 22 Dec 2026): from the top, the latest lives as cards to swipe, each with the cover she put up for it (`img.bnk48cdn.net/content/<id>/screenshot.jpg`, full size, so lazy; her photo when there is none) and her face beside her name, that open the watch-back on iAM48 (everyone or my oshi), my oshi's card with a share picture (`nsLivesCard`), who usually goes live at this hour (counted from past lives, and the page says it is not a timetable), then the four figures set large, all lives first in pink and the biggest (`.lvs`; the owner chose it over four equal ones, 22 Dec 2026: small, they were scrolled past; its size comes from the room and the digits, `--n`), and the rankings with a face on every row. Past lives (`/stats/lives/<YYYY-MM>`, `?who=oshi` or a member's id; `renderLvPast`; the owner's ask, 22 Dec 2026) list every live by month back to Nov 2018, graduates too, from `data/lives/<month>.json`, which the nightly `scripts/collect-lives.py` writes, so only the month on show is fetched; no covers there, they are full-size files. The ten with the most lives stand on a 3D podium (`lib/three/lives3d.js`, loaded only when the page comes near it; a phone without WebGL keeps the list; its steps, pillars and frames modelled in Blender, `scripts/blender/podium.py` → `lib/three/podium-1.bin`, the plain shapes standing in when it does not come) and race month by month (`lvRace`). A town of the week's hours in 3D was built and turned down: the table reads better, so the podium is the page's only 3D piece. The app does not say who is live now, how many watched or how long a live ran: never show any of them. A bar's height comes from `--h` on `.lv-bar`; a `max-height` cap once drew 234 and 372 the same.

**Stats.** A new stat on the stats page usually deserves a short card on the
ภาพรวม tab too (`ovCard()`), except anything counted from `SEED_SCHEDULE` —
events before September 2026 are missing, so such counts mislead.

**Screenshots.** "ตรงที่วง" means the owner drew red circles on the image. If
there are no circles, ask instead of guessing which part they meant.

**Analytics.** Cloudflare Web Analytics is set up with automatic injection —
never add a beacon snippet to the page, or every visit is counted twice. **Who is on the site now** (the owner's word, 10 Dec 2026): each open page holds one hibernating WebSocket to `api.48thdb.com/online` (`onlineOpen`, `onlineView`, worker/online.js, Durable Object `Online`) naming only a random device id, the screen and whether the tab is hidden; the owner's visitors card reads the count every 15 s (`loadOnline`, `renderOnlineNow`). Owner only, nothing stored, the owner's own tabs not counted. **The visitors card is easy to read** (the owner, 27 Dec 2026, who found every page on its own line with thick gold bars dizzying): the pages are counted by the part of the site they belong to (`PAGE_GROUPS`; six shown, the rest and each part's own pages a tap away), the backgrounds apart from them, a row's bar a soft wash behind its words, the daily sources' split shown when asked. A new view needs a name in `PAGE_NAMES` and a place in `PAGE_GROUPS`.

**On a computer a share picture is copied by the page itself** (`canCopyPic`, `canCopy` in cardpack.js; the owner, 27 Dec 2026): the Copy of the Mac's own share menu pasted it twice, so there the button says คัดลอกรูป, with บันทึกรูป beside it; a phone keeps its share menu.

**Share cards in the new look, for everyone** (the owner's word, 10 Dec 2026; `?share=old` keeps the old cards on one device, kept, `?share=new` back; `shareLook`): apple.com's manner in the page's own font (every card, the GE2026 and plan cards and the 3D booths' picture too, reads `--font` through `cardF`, never a font by name; the owner, 22 Dec 2026) — a quiet ground, panels with no rim, the pink only as an accent. Light (#F5F5F7) or dark (black) follows the reader's mode, and the share sheet's สว่าง | มืด pills pick the other for that card (`_shareDark`, `nsTheme`; the owner liked both and asked for both). Member, event, today, release (`nsSingleCard`, the title song's MV on top), view milestone and page cards are drawn anew (`ns…Card`); the stats cards, a stats box and หาโอชิ keep their layout and read colour and type from `SK` (`shareSkinNs`; `SK.w(a)` is what was white at alpha a). The GE2026 cards, the gallery's room and the booth and lane plans keep their own artwork, as their pages do.

## Service worker

`sw.js` keeps the page network-first so a deploy reaches everyone; Firestore is
never cached. When the host answers an error (it did for a moment after two deploys on 14 Dec 2026) the page is asked for once more, then the kept copy is shown, never the error. Bump `VERSION` when editing it. Own images are served stale-first,
so **give a replaced image a new file name** rather than overwriting it, or
devices that already hold it keep showing the old picture. `?sw=off` unregisters
the worker and clears its caches — offer that link before suggesting anyone
clear browser data.

The page is stamped with its build so an unchanged page costs nothing on a revisit (21 Nov 2026, held for after results night): each deploy writes a prefix of the page's sha256 into `<meta name="build">` (the repo keeps the `dev` placeholder; the workflow refuses to deploy if the stamp did not go in) and publishes the same stamp as `version.txt` (a few bytes, `no-store`). A visit asks only for version.txt — never cached, a 1.2-second ceiling (`LIVE_WAIT`); when it names the build of the copy kept on the phone, that copy is served and the ~700 KB page is not downloaded again. An answer that is not a stamp, a different stamp, no copy kept — and the page is fetched from the network exactly as before, so a deploy reaches everyone on their next visit. No answer at all in 1.2 s (a slow or dead line) shows the kept copy at once and refreshes it in the background for the next visit (16 Dec 2026, the owner wanted the site faster: it used to wait 3 s and then download the whole page down the same slow line). VERSION was not bumped for that: a bump empties the image cache on every phone, and the caches' contents did not change. The kept stamp is read out of the kept page itself, never from version.txt, so the two cannot disagree. Served from a dev server the stamp stays `dev`, the check never matches, and every visit fetches the page fresh — nothing to do there.

## Chasing a flicker or a refresh on a phone

Open the site with `?dbg=1` (`dbgOverlay`): a small green log sits over the page — what loaded it (reload / navigate /
back_forward), how many times this visit it has loaded, and the last redraws with who asked for them. It stays on for
the visit (sessionStorage `dbg-on`, through a reload); `?dbg=0` turns it off. Nothing is sent anywhere.

## Before you say it works

Serve the folder (`.claude/launch.json` starts a static server on port 8823) and
open `/?sw=off`. `node .claude/check-site.mjs` walks every view in three languages,
the sheets and the 3D poster headlessly and reports page errors. Walk every view in all three languages, plus a member sheet and
an event sheet, and check the console is clean. Take a screenshot for anything
visual — the owner reviews on a phone, so check it at phone width.

Three project skills carry the owner's most frequent asks (built at the owner's word, 7 Dec 2026): `/event` (add or
update an event, shop or booth; data, so it goes live once checked), `/phone-bug` (reproduce a phone problem on real
WebKit in the iOS Simulator, fix, prove before/after) and `/preview` (a look change, shown at phone width and pushed
only on "ขึ้นเลย"), in `.claude/skills/`. Their tools are in `.claude/tools/` (its README): phone-width pictures and
clips in light and dark, test servers A (8824) and B (8825) for a before and an after side by side, and a probe that
times each press on screen.

**Background choice (My layout).** The default is `plain` (the pink & mint look, also what an empty `bg` means): the owner thinks most readers like it plain (8 Nov). "ฉากประจำหน้า" (`bg:'scene'`) is an opt-in swatch for signed-in readers and turns the dressed pages' scenes on (`bgScenes()` gates the `data-*` flags in `cdShopSync`, which `applyBackground` calls); guests see no scenes. Any colour/photo swatch also keeps them off. Usage is counted anonymously through /hit: `bg-pick:<key>` per tap and `bg-now:<key>` once a day per signed-in device (`bgHit`); the owner's visitors card labels them with `bgLabel`. Counts start from 8 Nov 2026. The `?cdshop=off`-style switches still apply on top.

**Rows on a phone run to the screen's edge; on a wide screen they are laid out for the mouse** (the owner's choice, 8 Nov 2026). Today's events (`.today-slide`, `todaySlideOn`, `bindTodaySlides`) are a row of cards to swipe with dots under it, the iAM48 posts (`.tl-frame`) have no frame and the birthday row (`.bday-next.is-bleed`) has no fade: each row gets `margin 0 -20px` and the same padding back (main's side padding is 20px), so the next card is cut by the screen, never by an invisible wall. From 1024px up today's events lie in a grid, the birthday chips sit in the side column and wrap, and the iAM48 posts stay in a framed panel (the rows slide under its rounded edge). Never put a fade on these rows — it made the first card's text unreadable. `?evslide=off` turns the swipe row off on one device (kept, `=on` back).

**Clearer glass on the home page's cards, for everyone** (the owner's choice, 8 Nov 2026; `?clear=off` turns it off on one device, kept, `=on` back; `html[data-clear="1"]`, set in `cdShopSync`): today's event cards (by day a see-through light fill; at night smoked glass with light type — the scene rules set `--ink` with more weight, so the night rule sets `--ink` and friends `!important`, and the member chips `.ev-person` stay white pills with dark type), the iAM48 cards and chips and the birthday chips get a see-through fill with a light blur and a thinner, softer rim. Only put it on a card whose text colour is chosen for the fill behind it; a card on a busy picture needs its own pane.

**Own photo as the background** (My layout, "＋" first in the background row): the file is shrunk in the browser (long side 1100px, JPEG, ≤ about 400KB) and kept as `layout.bgImg` with `bg:'mine'`, so it goes to `users/<uid>.layout` and follows the account; "ลบรูปพื้นหลังของฉัน" clears it. Usage counts as `bg-pick:mine`.

**Glass cards on every page, for everyone** (the owner's choice, 8 Nov 2026; `?glassall=off` turns it off on one device, kept, `=on` back; `html[data-gall="1"]`): the page's own area (`#main`) redefines `--card` as a see-through fill (white 55% by day, `#1E1729` 55% at night) with a light blur on the main card classes, so every card that reads `--card` is glass at once; sheets and popups (`.ov-layer`) put the solid `--card` back. A new card should read `--card`, not a hard-coded white. A fill must sit on one layer only (the members table had it on the table, the row and each cell: three see-through layers made it solid again). At night the glass looks dark because the page behind it is dark; it shows its colour over a colourful background (a scene or the reader's own photo).

**One liquid glass for every card, pill and sheet, for everyone** (the owner's Figma, 21 Nov 2026, page "dp" of the 48thDb Figma file; `?lg=off` turns it off on one device, kept, `=on` back; `html[data-lg="1"]`, set in `cdShopSync`; one block at the end of the stylesheet): one rim everywhere (`--lg-rim`, white 32% at 1px, inside), one soft shadow (`--lg-drop`), a catch of light on the top edge (`--lg-hi`); page cards frosted (`--lg-card`, blur 14px), anything inside a card or a sheet a lighter veil with no blur (`--lg-veil`); event cards keep their poster's colours see-through (Kimi's sky too; at night a see-through dusk sky with light ink, and its sheet at night the same dusk, solid on a phone, its accent dusk blue); scenes, the GE red and Kami 7's gold stay as they are; a sheet on a phone is nearly solid and never blurs (`--lg-sheet-ph`). A new card class goes in its selector lists. "ดูรายละเอียด" sits centred. Anything pressable lifts under a mouse (`translate`, inside `@media (hover:hover) and (pointer:fine)`; cards 3px with a deeper shadow, pills 2px; a text link, the sheet's dim, the ticker, the menu bar, table rows and the cat stay still). With one run open, ช่วงที่เปิดอยู่ shows its poster across the row at its own shape, the frame exactly the poster's edge (`.per-list.is-one`; a banner wider than the poster was turned down), and a `cta` link's `short` (the audition's "สมัคร") is its corner pill with the days left in pink under the dates.

**The new look, on for everyone** (the owner's word, 7 Dec 2026, after a walk of every page: one look everywhere except the GE2026 page and the gallery, and event sheets keep their poster's colours; `?ui=old` keeps the old look on one device, kept, `?ui=new` back; `html[data-ui="new"]`, `uiNew`). The home page is drawn with the pieces of the Apple-like mock-up the owner chose (claude.ai/artifact/MR33zATVgWYBtGvAXCAWdr, 6 Dec 2026; `renderFeedNew` and the `nu…` renderers beside it): IBM Plex Sans + IBM Plex Sans Thai, a flat pink page, white cards, big type. A phone gets one column (520px at most, up to 959px). The all / my oshi switch sits in the head's top row beside จัดหน้า and แชร์, above everything it filters, so a press never moves it (the owner, 6 Dec 2026: under the countdown it jumped); on a phone it reads ทั้งหมด | โอชิฉัน and the two buttons are round icons. Its thumb follows `data-on` on the switch itself, set at the touch (`scopeSwitchNow`), and the page under it is drawn after that frame (`scopeRedrawSoon`; `morphKids` keeps the live switch): a `:has()` on the pressed button left the thumb standing on Safari on the iPhone (the owner, 6 Dec 2026). On a computer the home page and the shop are 1440px wide with the header out to the same edges (the owner chose this over the whole screen, 7 Dec 2026: stretched edge to edge the cards looked empty). A computer gets a page laid out for it from 960px (the owner's word, 6 Dec 2026: the phone's column looked like a phone there; the block at the very end of the stylesheet): the head runs across the page (the day, what is on and the countdown on the left, today's posters on the right), then two columns — the page's own (`.feed-main`) and a narrower side (`.feed-side`: the week's faces, birthdays, on this day, the calendar, the invitation, the feedback card), a zone moving within its own column when the page is arranged; today's cards and the open runs lie in a grid, and from 1100px the dashboard is a big square with its tiles two by two beside it. The iAM48 posts there show whole cards only — two to the column, three from 1280px — with ‹ › beside the heading that page on by as many cards as are on show (`nuTlPage`, `nuTlNav`; shown only while the row runs past the column, each greyed at its end, hidden while arranging); a trackpad or wheel moves the row freely, with no scroll snap (it pulled the row back to a card's edge: the owner, 6 Dec 2026, as on the phone on 28 Nov), and the cards do not lift while anything scrolls; the row's edge sits half the gap (8px) from the cards and their shadow is a short one, or the row cuts a shadow into a line (the owner, 6 Dec 2026: a card cut by the column's edge read as broken). A phone still swipes the row to the screen's edge. Every zone keeps its class and every tile its `data-tile`, so arranging, hiding and tile kinds work as before. On every page in that look the LED line is a one-line ribbon above the header that changes every 4 s (`renderTicker`, `nuRibShow`), and the bottom bar floats with names under line icons on a phone, a tablet and any touch screen (`NU_NAV_ICONS`; the rail is kept only for a phone on its side). On a computer with a mouse, from 960px, the menu stands at the top instead, as on apple.com (the owner's word, 6 Dec 2026; `renderNuGn`, `NU_GN`, `nuFlyCols`): the sections in a row in the header, and while the pointer rests on one (140 ms, so passing over the row opens nothing) a panel comes down under the header with its parts, the first column in large type, the page blurred behind (`nuGnOpen`, `.nu-gn-veil`); a click on a section's name goes to the section, and the keyboard opens a panel with the small arrow beside a focused section. The ☰ menu then leaves out GE2026, the calendar, the gallery and the shop, and the menu's words never lift under the mouse. Motion is tied to the scroll (`animation-timeline`); a press is `scale`, a hover lift `translate`, motion `transform`, so none undoes another. `morphKids` moves a space that stands alone between two tags to the front of its parent, so markup must never rely on one: put the space inside a tag, or use a margin. The members, Works and stats pages wear apple.com's local nav instead of a header card and a row of tabs (the owner's word, 7 Dec 2026; `nuLocalNav`, `.nu-ln`): a slim bar stuck under the header with the page's name, the tab it is on and a chevron that drops the tabs as a list over a blurred page; the stats page's share is a round pink button in the bar; the Works page's category tiles are hidden and their counts stand beside each name in the list (the owner's word, 7 Dec 2026); from 960px the tabs lie in the bar; the page's own tab rows are only hidden. The bar sits flush under the header at all times and its background runs to both edges of the screen, its words on the page's edges (the owner, 7 Dec 2026). In that look the calendar page draws two lanes of bars a week at most and counts the rest on each day as +N (`LANE_CAP`, the owner, 7 Dec 2026), the song page wears the shared page header, and the Works page's lists sit in a card. Today's events are in one place, the head (the owner's word, 11 Dec 2026: posters up there and cards further down said it twice, and three posters left some out): every event of the day as a deck to swipe (the owner's word, 11 Dec 2026; `.nu-stack.is-deck`, `deckPaint`, `deckGo`; `?deck=off` keeps the old fan `.is-fan` on one device, kept): the middle card in front, its neighbours leaning out behind, a swipe moves one card and the next comes to the middle on a spring (a transition with overshoot), three or more go round, a tap on a side card brings it round and a tap on the middle one opens it, dots underneath; on a computer with a mouse the deck opens a little under the pointer, the card under it rises and straightens, the front one leans toward the pointer with a glint (`deckTilt` sets `--mx`/`--my`) and sinks when pressed, and the leaning cards stay inside the page's right edge (the owner, 20 Dec 2026: it looked stiff and did nothing under the mouse); no red on-now dot on the posters (the owner took it off, 11 Dec 2026); a card with its time and name when it has no poster, and no งานวันนี้ / จบไปแล้ววันนี้ lists below (`headHas`; they come back only while arranging). Next year's events stay in sight on the home page under the coming-up list, under their year (`nextYear`, `.nu-ny`; the owner's word, 8 Dec 2026). A calendar day gone by is `is-gone` (`is-past` is a zone's class, with an order of its own). On a phone or tablet held upright an event's page is the page itself (the owner's word, 13 Dec 2026: the sheet still read as a framed card): the document scrolls it, with no frame, the page and menus behind it hidden (`html.evp-page`, `evpSync`; the page's place is kept and restored on going back), and its top bar tucks away on a scroll down and comes back on a scroll up, like the home page's menu bar (`evp-tuck`). The site's own header (logo, search, menu) stays at the top above it the whole time (the owner, 14 Dec 2026), and the bar's middle is the banner's own logo, small (`evpMark`), which floats up out of the banner into the bar with the scroll, rising fast and settling in (`evpFly`; the bar does not tuck away while it is on its way). The browser moves it, tied to the scroll (`evp-css`: CSS scroll-driven animations, the script only measures once): moved by the script on every scroll event it lagged several frames behind the page on the iPhone (the owner's recording, 14 Dec 2026); the script keeps the same path only where the browser cannot, and the bar's classes sit on the bar itself, never on the page or the sheet; an event with no logo shows its short name there.

**One look on every page, on for everyone** (the owner's word, 14 Dec 2026, replacing the framed mastheads, figure tables and list boxes the other pages still had; the rules are one block at the end of the stylesheet, under `html[data-ui="new"]`). A thing that can be picked up (a chart, a song, a piece of merchandise, the calendar's month) is the home page's white card, 26px corners; a long list or a set of figures lies straight on the page with hairlines between and no frame. A page opens with large two-tone words (`nuLead`, `.nu-lead`); their Thai is plain and names what is there, never a phrase carried over from English ("ทั้งสองวง ในตัวเลข" and "ใครร้องบ่อย" were turned down: she *ติดเพลง*). Works are parted by year (`nuYears`). A shop card keeps its picture small, beside the name (a picture the card's whole width showed too few to a screen). On a phone or an upright tablet a member's page is the page itself, as an event's is (`.is-evp`, `evpCard`, `evpSync`): the document scrolls it and the bar names her once her own name has gone under it; on a computer it is still a sheet. A reader on ฉากประจำหน้า sees the scene behind a wash of the page's colour. Left as they were: the GE2026 page, the gallery, an event's own colours, Kami 7's gold. **An event's page in that look** (the owner's word, 16 Dec 2026, one block at the end of the stylesheet under `.is-event-sheet`): every face on it — the banner, a timetable row's line-up, a booth's rounds, a lane table, a setlist's unit song — is the Original Stage's small square (3px corners, a hairline, the name under it in spaced capitals, 54px at most; 44px on a computer with a mouse, where a timetable row's line-up of more than six lies in one row when the sheet has room, else two even rows — the owner, 16 Dec 2026: it looked big there; shrinking the whole site with `zoom` was tried and not done, it puts every position the script measures 10% off), the oshi or a tapped face in a gold ring; its headings are the member page's (22px, no bar); งานที่เกี่ยวข้อง is the member page's white card of rows with the date in a pill and the title in full; สมาชิกที่ร่วมงาน is names only, no photos (the faces are all higher up the page; the owner, 16 Dec 2026: 58 photos ran on for screens): a whole group is its All … Members line alone, only those outside a whole group are named, each with a dot of her group's colour, her oshi first in gold, and a member who comes on one day only has that day small beside her name (`.evm-names`). A booth's table puts each face in the middle of its round's column and the round's time on one line. A whole group there (All CGM48 Members) is plain words with a dot of the group's colour, no coloured pill (the owner, same day); the cards elsewhere keep the pill.

**Apple's manner, in the site's own colours, on for everyone** (the owner's apple.design.md and word "ขึ้นเลย", 21 Dec 2026; `?apple=off` turns it off on one device, kept, `=on` back; `html[data-apple]`, one block at the end of the stylesheet): the system's type for Latin (SF Pro on Apple devices; Inter elsewhere, `fonts/inter-latin-1.woff2`, SIL OFL, which an Apple device never fetches — the owner, 22 Dec 2026) and Anuphan for Thai on every device (`fonts/anuphan-thai-1.woff2`, SIL OFL from Google Fonts, Thai range only; the owner's choice, 21 Dec 2026, as the nearest free face to apple.co.th's SF Pro TH, which Apple keeps to itself — the iPhone's own Thai has loops and did not look like Apple's site), headlines at 600 with tight tracking, cards with a hairline, no shadow and 18px corners, the only shadow under posters, the pink as the one colour for what is pressed (each button keeps its own press: a blanket `:active` scale shrank the whole event page under a finger put down to scroll on the iPhone, the owner's recording, 21 Dec 2026), and on a phone the home page's sections as edge-to-edge bands — the pink page, white, and กำลังมาแรง near-black — each section keeping its band wherever it is moved. Only the home page has bands: the stats page, General Election, the shop, the profile, the Works lists, a member's page and an event's page wore them for an afternoon (21 Dec 2026) and the owner had them taken off — pink against white is too faint to read as a band, and long lists cut into slabs of every height looked like mistakes. Don't put them back unasked.

**The bottom menu bar tucks away on a touch screen, for everyone** (the owner's word, 7 Dec 2026; `navTuck`, `html.nav-tuck`): scrolling down more than 36 px slides it below the screen's edge (`translate`, so it composes with its own centring transform and `navPin`), 24 px back up brings it back, and it stays out near the top (80 px), at the page's end, while arranging and after going back; reduced motion only fades it. Computers with a mouse are unchanged. On a touch screen the bar is also pinned to the visible screen (`navPin`, so it rides over the keyboard); with nothing taking typing a keyboard-sized gap is the phone's stale figure after the keyboard closes or the app comes back, and the bar is left to the CSS (the owner's screenshot, 17 Dec 2026: it stood over the home page's countdown).

