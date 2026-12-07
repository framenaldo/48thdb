---
name: event
description: Add or update an event, shop, booth, pre-order or birthday T-shirt on 48thDb (SEED_SCHEDULE in index.html) from a poster, an X post, a link or the owner's own words, then check it, push it to main and confirm it is live. Use this whenever the owner sends a poster or schedule picture, a link to a @BNK48Official or @CGM48official post, or writes things like เพิ่มงาน, ลงงาน, อัปเดตงาน, แก้เวลา, แก้วัน, ใส่ไลน์อัป, ใส่รายชื่อ, ใส่เซ็ตลิสต์, ใส่ลิงก์, ลิงก์ไลฟ์, ลิงก์บัตร, งานยกเลิก, เลื่อนงาน, เช็กทวิตเตอร์, เพิ่มร้าน, พรีออเดอร์, เสื้อวันเกิด, บูธ, ป๊อปอัป, โรดโชว์, ผังโซน — even when the word "event" never comes up.
---

# /event: ลงงานใหม่หรืออัปเดตงาน

**สำหรับเจ้าของเว็บ:** ส่งโปสเตอร์ ลิงก์โพสต์ X หรือพิมพ์บอกว่างานอะไร วันไหน ใครไป ผมจะดูก่อนว่ามีงานนี้อยู่แล้วไหม
(ส่วนใหญ่เป็นงาน TBA ที่รอเติม) ลงข้อมูลตามกฎของเว็บ ทำรูปย่อและสีชีต ตรวจทุกหน้า แล้วขึ้นเว็บทันที เพราะข้อมูลไม่ต้องรออนุมัติ
จากนั้นบอกลิงก์ 48thdb.com/event/… พร้อมสิ่งที่ยังขาด ถ้ามีลิงก์ไหนที่ผมเติมเอง จะบอกชื่อลิงก์ให้เช็ก

---

The owner's rules that matter here (they are in CLAUDE.md; this is the short form):

- **Data goes live without asking** once `check-site.mjs` passes; say afterwards what went live. Anything that changes
  how the site *looks* (a new banner word, a scene, a new layout) is not data: hand that part to /preview.
- **Commit only your own files.** Other sessions share the main checkout, so work in a worktree.
- **Links** only from the owner or printed on the poster. If you fill one in yourself, name it in the reply so it can be
  swapped. The owner also corrects links on the event sheet (Firestore `eventlinks/<id>`, laid over the code): when
  you learn of such a correction, write it into the entry too, so the two agree.
- **Never identify a member from a face.** Names come from text on the poster or post, or from the owner.
- **Language:** everything in Thai, except member names (English), song titles exactly as the official MV titles them
  (`SONG_MIX`), and venue names as the poster writes them, never translated.
- For current BNK48 members bnk48.com wins outright. A graduation is dated by her last day with the group.

## 1. Start in a worktree

```sh
REPO=$(git rev-parse --show-toplevel); S=<this session's scratchpad>; W="$S/ev"
git -C "$REPO" fetch -q origin && git -C "$REPO" worktree add -q --detach "$W" origin/main
node "$REPO/.claude/tools/test-root.mjs" a "$W"      # then preview_start "48thDb test A" if it is not running
```
Every edit below is in `$W`. See `.claude/tools/README.md` for the tools.

## 2. Gather the facts

- **A picture from the owner** (in the chat, or in `~/Documents/48TH/Schedule/` or `~/Documents/48TH/web/`): read all
  of its text: title, dates, times, venue, who, prices, rules, the small print.
- **A link to an X post:** read only. `curl -s "https://cdn.syndication.twimg.com/tweet-result?id=<post id>&token=4"`
  gives the text and `mediaDetails[].media_url_https` (add `?name=orig` for the full picture). Downloading its
  pictures is a download: ask once (file, where from, size) unless the owner's message already asks for the poster.
- **"เช็กทวิตเตอร์":** read @BNK48Official and @CGM48official in the owner's Chrome (Claude in Chrome), only reading:
  never like, follow, reply or post. List what is new against `SEED_SCHEDULE`, then add or update each.
- **The owner's words:** they are the source. If a fact is missing (a time, who is on), leave it out and say so in the
  reply. Don't guess it.

## 3. Find the entry before writing one

Most announcements fill a placeholder or update a known event. Look by date, title and release:
`grep -n "start:'2026-12-12'" index.html`, `grep -n "tba:true" index.html`, the release name, the venue.

- **Update in place and keep the id.** Ids live in public addresses (/event/<id>, /e/<id>), the calendar feeds, the
  push schedule, check-in stamps and the owner's link corrections. Never rename one.
- **A new id** follows its siblings: `ev-<group or release>-<what>[-<place>]-<mmdd>`, lowercase with hyphens.
  Put the entry among events of the same date and link siblings both ways with `related`.

## 4. Write it

Read `references/entry.md`: every field, the rules for each, and **which existing entry to copy for each kind**
(online pop-up, roadshow, pre-order, birthday T-shirt, exhibition, audition, series episode, booth, placeholder).
Copying the nearest sibling is the surest way to get the shape right.

Member ids: `grep -o "{ id:'[a-z]*-[a-z0-9]*', name:'[^']*', nameTh:'[^']*'" index.html | grep -i "<name>"`, and check
the record has no `graduated`. Names shared by two members (จีจี้ Jeje/Gygee, ไข่มุก, มีน, Pim of BNK48 and of CGM48)
are told apart by group and id. "รินะ" is cgm-izurina; "smg" is Shock Me Girls.

## 5. Posters

1. Copy the original into `$W/posters/` under a **new** file name (`<event>-<n>.jpg`; never overwrite: phones keep
   the old picture). Keep it as it came; only the small copies are shrunk.
2. `sips -g pixelWidth -g pixelHeight <file>` for `w` and `h`; choose `accent` / `surface` / `ink` from the poster
   (see entry.md).
3. In `$W`: `sh scripts/make-event-thumbs.sh && SITE=http://localhost:8824/ node scripts/make-poster-webp.mjs &&
   SITE=http://localhost:8824/ node scripts/make-poster-grads.mjs`. These write `<poster>-s.jpg`, `-s.webp`, a line
   in `POSTER_WEBP` and `data/poster-grads.json`.

## 6. Check it as the owner would

```sh
node .claude/check-site.mjs http://localhost:8824/            # must report no errors
node .claude/tools/phone-shot.mjs "http://localhost:8824/event/<id>" "$S/shots/<id>"     # light and dark
```
Look at the pictures (Read them): the title in full, the date pill, the timetable (lines that start with a time draw
as one), the faces of the line-up, the links, the poster's colours. If the event is today or this week, also shoot
the home page (`http://localhost:8824/`) and the calendar (`/calendar`). A shop or pre-order shows on `/shop`.

## 7. Push

```sh
cd "$W" && git add index.html posters/<new files> data/poster-grads.json      # only what this change made
git commit -m "<one sentence a reader of the log understands>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git fetch -q origin && git rebase origin/main && git push origin HEAD:main
```
Write the message like the log (`git log --oneline -15`): what changed for a reader, not which lines. If the rebase
stops on index.html, another session changed something nearby: keep both, rerun check-site, continue. After the push
the bots add "Rebuild calendar feeds" and "Rebuild event and song pages" commits; that is normal.

## 8. Confirm it is live, then tidy up

```sh
sh .claude/tools/wait-live.sh "<a string only the new entry has>"     # run_in_background
git -C "$REPO" merge --ff-only -q origin/main        # brings the main checkout up; skip it if it refuses
git -C "$REPO" worktree remove "$W"; node "$REPO/.claude/tools/test-root.mjs" a --off
```

## 9. Report, in Thai

- ขึ้นแล้ว: <ชื่องาน>, 48thdb.com/event/<id>
- สิ่งที่ใส่: วัน เวลา สถานที่ ใครไป ลิงก์ ราคา
- ลิงก์ที่เติมเอง (ถ้ามี): ชื่อลิงก์ + URL ให้เจ้าของเช็ก
- ที่ยังขาด: เวลายังไม่ประกาศ, line-up รอบสอง, รูปผังโซน …

Keep it short. Never say it is live before wait-live says so.

## Special cases

- **Cancelled** (an upcoming event): take it out of `SEED_SCHEDULE` and add one entry to
  `scripts/cancelled-events.json` (`id, title, dates, venue, groups, members, reason, cancelledNoted, stillOnSite`, as
  the ones there). **Postponed with a new date to come**: keep it, with `cancelled:'<why>'` and `postponed:true`.
- **CGM48 Pop Up Live on a Thursday** is usually behind closed doors: an online event (`online:'YouTube CGM48
  OFFICIAL'`, no venue). Never write that it is closed-door. Any "pop up" runs an hour unless `until:` says otherwise.
- **A YouTube stream link** (`stream:`): only the owner's or the poster's; one video id makes the event follow the
  stream (it ends when the stream ends).
- **Setlist** for a mini concert: `setlist:[{ date, img, parts:[{ s, th, en, songs:[…] }] }]` (copy the one on
  `ev-concert-2026`, Journey of Dreams); the owner's own card goes in `setlists/<event>-<day>.jpg` (or .png) with a
  small `-s.jpg`.
- **Who is on in each part** goes in `lineup` (`{ day: { 'Mini Concert':[ids], 'Group Hi-Touch':[ids] } }`), never as
  text lines in `detail`. A whole group prints itself as All Members: still list the ids.
- **A zone plan**: reuse a hall in `SEAT_LAYOUTS` (`layout:'<key>'`; on file: mcc-bangkapi, muanmore-popup,
  t21-roadshow, rama9-roadshow, union-roadshow, mbk-roadshow, mbk-roadshow-kl, cnx-roadshow, major-t6). A new hall is a
  drawing job; a plan pieced together from photos says so in `source`.
- **A new look for an event** (a banner word in `FEST_EVENT`, a scene, official lettering): that is /preview.
- Events before September 2026 are missing from the schedule, so never add a stat counted from `SEED_SCHEDULE`.
