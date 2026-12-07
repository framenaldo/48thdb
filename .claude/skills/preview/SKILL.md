---
name: preview
description: Change how 48thDb looks (a new look, layout, style, colour, type, spacing, motion, moving or resizing anything, a redesign) and get the owner's OK before it goes live. Build it in a worktree, send phone-width pictures in light and dark, before and after (a clip when something moves), offer options when asked, and push only after the owner says ขึ้นเลย. Use this whenever the owner asks to change, move, enlarge, shrink, recolour, restyle, animate or redesign anything visible (ย้าย, ขยับ, ปรับ, จัดใหม่, ทำให้สวยขึ้น, เปลี่ยนสี, เปลี่ยนฟอนต์, ใหญ่ขึ้น, เล็กลง, ชิดซ้าย, เว้นระยะ, ลองทำ, ขอดูก่อน, ทำ mock-up, ดีไซน์ใหม่, เหมือนเว็บ apple, ใส่แอนิเมชัน), and whenever the owner answers a preview (ขึ้นเลย, เอาอันนี้, เอาแบบ B, แก้ตรงนี้อีกนิด).
---

# /preview: เปลี่ยนหน้าตาเว็บ แบบดูก่อนขึ้น

**สำหรับเจ้าของเว็บ:** บอกว่าอยากเปลี่ยนอะไร ตรงไหน (วงสีแดงบนภาพได้) ผมจะทำในสำเนาแยกที่ยังไม่ขึ้นเว็บ
แล้วส่งภาพขนาดมือถือทั้งโหมดสว่างและมืด เทียบก่อน (ซ้าย) กับหลัง (ขวา) ถ้ามีการเคลื่อนไหวจะส่งคลิปด้วย
ถ้าขอหลายแบบ จะส่งเป็น A / B / C และบอกว่าแนะนำแบบไหนเพราะอะไร
พอใจแล้วพิมพ์ **"ขึ้นเลย"** ผมจะขึ้นเว็บและเช็กว่าขึ้นจริง ถ้ายังไม่ถูกใจ บอกตรงที่อยากแก้ได้เลย

---

## The owner's design rules (from CLAUDE.md, in short)

- **Keep the framed look:** cards, pill buttons and chips with a visible press effect. Flatter redesigns were previewed
  and rejected: don't propose them again. Pink `#E4457E` and teal `#2E8C82` are the accents; the official orchid and
  mint appear only as a swatch on the group history card.
- **Colours come from the stylesheet's variables.** A card reads `--card`, never a hard-coded white. A pane in a dressed
  page sets `--ink`, `--ink-soft`, `--line`, `--card`, `--glass-card` and `--paper-dim`. The liquid glass (`--lg-*`)
  lists its card classes: a new card class goes in those selector lists.
- **Motion:** transform and opacity only. A press is `scale`, a hover lift `translate` inside
  `@media (hover:hover) and (pointer:fine)`. Keep `prefers-reduced-motion`. Keep it smooth on an iPhone: no blur over
  something moving, no gradients inside many small elements.
- Nothing that loads late may push the page down under a finger (a placeholder of the same size, `is-wait`).
- Rows on a phone run to the screen's edge; never put a fade on them.
- `morphKids` moves a space that stands alone between two tags: put the space inside a tag, or use a margin.
- Three languages: a new Thai word on the page needs an entry in the `EN` table. The mix (EN/TH) has the longest lines.
- **Which look:** `?ui=new` is the owner's working preview (the Apple-like look: `html[data-ui="new"]`, its rules in one
  block at the end of the stylesheet); `?ui=glass` another; with neither, the look everyone sees. A change meant for the
  new look goes under `html[data-ui="new"]` only. Ask which look if the owner's words and screenshot don't say.
- **Don't bring back what was turned down:** flat redesigns, the stock-ticker look of the vote page, event art drawn in
  CSS (it needs official art), the realistic cat, the AI summary on the home page, buttons to the member comparison.
- When the design comes from the owner's Figma (the 48thDb file, page "dp") or a mock-up they chose, follow it exactly
  and ask before departing from it.

## 1. Understand the ask

Which page and part, what should change, on which look. Use the owner's words for things (CLAUDE.md records their
names for the parts). An open ask ("ทำให้สวยขึ้น", "ลองหลายแบบ") gets two or three real directions within the rules,
with one recommended, rather than one guess.

## 2. Build it in a worktree

```sh
REPO=$(git rev-parse --show-toplevel); S=<this session's scratchpad>
git -C "$REPO" fetch -q origin
git -C "$REPO" worktree add -q --detach "$S/before" origin/main
git -C "$REPO" worktree add -q -b preview/<short-name> "$S/after" origin/main     # a branch, so it outlives the session
node "$REPO/.claude/tools/test-root.mjs" a "$S/before"; node "$REPO/.claude/tools/test-root.mjs" b "$S/after"
```
Start "48thDb test A" and "48thDb test B" with preview_start. For options, one worktree each (`$S/opt-a`, `$S/opt-b`, …,
branches `preview/<name>-a` …) and point test B at each in turn while shooting.

## 3. Pictures, and a clip when something moves

```sh
T=.claude/tools
node $T/phone-shot.mjs "http://localhost:8824/<page>?ui=new" "$S/shots/before" --oshi auto      # light and dark
node $T/phone-shot.mjs "http://localhost:8825/<page>?ui=new" "$S/shots/after"  --oshi auto
node $T/side-by-side.mjs "$S/shots/light.jpg" "$S/shots/before-light.jpg" "$S/shots/after-light.jpg"
node $T/side-by-side.mjs "$S/shots/dark.jpg"  "$S/shots/before-dark.jpg"  "$S/shots/after-dark.jpg"
```
- Frame the part: `--el "<selector>"` or `--scroll "<selector>"`; leave `--oshi` out if the part has nothing to do with
  an oshi; `--langs th,en` too when words change width; `--desktop` when the part has a computer layout (the new look
  from 960px), though the owner checks the phone first.
- Moving things: `phone-clip.mjs` on A and B with the same steps, then `side-by-side.mjs before.mp4 after.mp4`.
- **Look at every picture yourself before sending** (Read them): Thai lines broken mid-word, words over pictures,
  contrast in dark mode, and anything else on the page that moved by accident.

## 4. Send, then wait

- `SendUserFile` the side-by-sides (four files at most), caption in Thai: "ซ้าย = ตอนนี้ · ขวา = ใหม่", options
  labelled A / B / C from left to right.
- In the message: what changed in a sentence or two, which option you recommend and why, and that "ขึ้นเลย" puts it live.
- Run `node .claude/check-site.mjs http://localhost:8825/` now, so the push is quick later.
- **Do not push.** Commit on the branch so the work survives the session (`git -C "$S/after" commit -am "<what>"`, not
  pushed) and name the branch in the reply, so any later session can finish it.

## 5. When the owner answers

- **Changes asked:** make them, reshoot, resend (`-2`, `-3` in the file names), wait again.
- **"ขึ้นเลย"** (or "เอาอันนี้" / "เอาแบบ B") approves that version and nothing else. Then:
  ```sh
  cd "$S/after" && git fetch -q origin && git rebase origin/main && node "$REPO/.claude/check-site.mjs" http://localhost:8825/
  git push origin HEAD:main && sh "$REPO/.claude/tools/wait-live.sh" "<a string only the new version has>"   # background
  ```
  Commit only your own changes, with a message in the log's style (`git log --oneline -15`) and the trailer
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. If the change carries a rule or a choice the owner made
  ("the switch never moves when pressed"), add one sentence to CLAUDE.md where that part is described, with their date.
- Then tell them, in Thai, what went live and where to look; one picture of the new part is enough.

## 6. Tidy up

`git -C "$REPO" worktree remove "$S/before"` (and after, and the options), `git -C "$REPO" branch -D preview/<name>`
once it is on main, `node .claude/tools/test-root.mjs a --off` and `b --off`, `git -C "$REPO" merge --ff-only -q origin/main`.
