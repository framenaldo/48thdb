---
name: phone-bug
description: Chase and fix something that goes wrong for the owner on a phone (iPhone Safari or the Home Screen app) on 48thDb. Reproduce it on real WebKit in the iOS Simulator and at phone width in headless Chrome, measure it, find the cause in index.html, fix it, prove it before and after, push the fix and confirm it is live. Use this whenever the owner reports, on a phone, anything stuck, slow, unresponsive, flickering, jumping, reloading by itself, cut off, overflowing, misplaced or missing (ค้าง, ช้า, ตอบสนองช้า, กดไม่ได้, กดไม่ติด, กดแล้วไม่ขึ้น, กระพริบ, กระตุก, เด้ง, รีเฟรชเอง, หน้าขาว, ภาพไม่ขึ้น, ล้นจอ, ตัวหนังสือตกบรรทัด, เลื่อนไม่ได้, บนมือถือ, บน iPhone, ใน Safari, แอปหน้าโฮม), or sends a phone screenshot of something broken, even when they don't call it a bug.
---

# /phone-bug: แก้อาการที่เจอบนมือถือ

**สำหรับเจ้าของเว็บ:** เล่าอาการที่เจอ เช่น ค้าง ช้า กดไม่ติด กระพริบ หรือล้นจอ ส่งภาพหน้าจอหรือคลิปมาด้วยถ้ามี (วงสีแดงตรงที่มีปัญหาได้)
ผมจะทำให้อาการเกิดซ้ำบน iOS Simulator ซึ่งใช้ WebKit ตัวเดียวกับ Safari บน iPhone และบนจอขนาดมือถือ
วัดเป็นตัวเลข หาสาเหตุในโค้ด แก้ แล้วส่งคลิปหรือตัวเลขก่อน/หลังให้ดู จากนั้นขึ้นเว็บทันที เพราะการแก้บั๊กไม่ต้องรออนุมัติ
ยกเว้นการแก้ที่ทำให้หน้าตาเปลี่ยน อันนั้นจะส่งภาพให้ดูก่อน

---

## 1. Pin down what the owner saw

- **Where and what:** which page, what was pressed, what happened, what should have. In a screenshot, "ตรงที่วง" means red
  circles drawn on it; if there are none, ask which part rather than guess.
- **The conditions that change the page.** Read them off the screenshot where you can, and cover the rest by trying both:
  - the look: `?ui=new` (the owner's preview: IBM Plex type, a floating bottom bar with names under the icons), `?ui=glass`,
    or the look everyone sees;
  - light or dark; the language (EN/TH mix unless they picked TH or EN);
  - signed in, with an oshi (many home-page parts only exist then);
  - Safari or the Home Screen app (its own storage, starts signed out); the phone's size.
- If it may be an old copy on the phone: the service worker is network-first and the page is build-stamped, so a reload
  normally brings the new one; `48thdb.com/?sw=off` is the way out. Offer it before ever suggesting clearing data.

## 2. Two copies of the site

Set up `before` (origin/main, as live) on test A and `after` (where the fix goes) on test B, as in
`.claude/tools/README.md`, and start both servers with preview_start ("48thDb test A", "48thDb test B").
To time presses, serve with the probe: `node .claude/tools/test-root.mjs a "$S/before" --probe --probe-config '<json>'`.

## 3. Reproduce, and put a number on it

Go in this order, and write down what you see before touching any code:

1. **Headless Chrome at phone width** (fast, scriptable, catches most layout bugs):
   `phone-shot.mjs` with the same look, theme, language and `--oshi auto`; `phone-clip.mjs` for anything that moves,
   with `--slow 4` for a slower phone.
2. **Real WebKit, the iOS Simulator**, for anything about touch, timing, selectors, scrolling or Safari's toolbars.
   Chrome passing proves nothing for these. `attach` first, then `open_url` `http://localhost:8824/?ui=new` (Safari),
   `tap` in device points (a screenshot is 3× the points), `screenshot`.
3. **The probe** for "slow / doesn't answer / stuck": watch the thing that should change after a press, e.g.
   `{"watch":"#main .nu-scope","pseudo":"::before","within":"#main .nu-scope","oshi":"auto"}`. In the Simulator, press
   and take a screenshot: each press leaves a line (`#2 tap→click +101 · renderMain 14ms at +116 · watch +132→+516 ·
   frame≤18`, or `NEVER CHANGED`). Headless: phone-clip with a last step `{"js":"window.__probe.lines"}`.
4. **`?dbg=1`** on the page shows what loaded it and who asked for each redraw: for "it refreshes by itself" and
   flickers.

A good repro reads like: "WebKit, ui=new, dark, oshi: thumb NEVER CHANGED on 3 of 3 presses; Chrome moves it in 380 ms".
If it will not reproduce, say exactly what was tried and ask for what is missing (a screen recording, the time, the page).

## 4. Find the cause

- Presses go through one delegated `data-action` click handler: `grep -n "'<action>'" index.html`.
- Redraws: `render()` / `renderMain()` → `morphMain` → `morphKids`, which diffs by outerHTML and keeps the live nodes
  whose HTML is unchanged; `pageSig` decides when only the sheets are swapped. A sheet lives in `.ov-layer`.
- **WebKit traps this site has already hit.** Check these first:
  - `:has()` on a pressed button was not re-evaluated after the morph, so the thumb never moved: put the state on the
    element itself (`data-on`), set at the touch, and redraw after that frame (6 Dec 2026, `scopeSwitchNow`).
  - Reading a canvas back on an iPhone gives blank pixels (`getImageData`): work the colours out beforehand into
    `data/*.json` (poster colours).
  - A blur inside a blurred parent sees nothing (the header's blur sits on `::before`).
  - Blur under a moving sheet, or gradients in many small elements, cost every frame on a phone: flat fills, blur only
    once things settle (`sheetFrost`).
  - Safari's toolbar changes the screen's height as you scroll: a height-only resize must restart nothing.
  - Scroll snap pulled a free row back to a card's edge; a fade on an edge row hid the first card's words.
  - `new Date('YYYY-MM-DD HH:MM')` can be Invalid Date in Safari; write `'YYYY-MM-DDTHH:MM:00+07:00'`.
- Not a bug: the two 405 errors in the console (the page asks `api.48thdb.com/checkin` and `/ask` whether they exist).

## 5. Fix it in `after`

- The smallest change that removes the cause, not one that hides the symptom; the look stays exactly as it was unless
  the look is the bug.
- Keep to CLAUDE.md: motion by transform and opacity, reduced motion respected, three languages, the space rule of
  `morphKids`, nothing late pushing the page under a finger.
- Check the same part on a computer width too (`--desktop`), so the phone fix breaks nothing there.

## 6. Prove it

- The same steps on A (before) and B (after): the probe's lines from the Simulator, and a clip of each put side by side
  (`side-by-side.mjs before.mp4 after.mp4`).
- Re-point B without the probe, then `node .claude/check-site.mjs http://localhost:8825/` must be clean.
- Phone-width pictures in light and dark of the part you touched.

## 7. Push

A bug fix goes to main without asking (the owner's rule, 28 Nov 2026), unless the fix changes how anything looks: then
follow /preview (send the pictures, wait for "ขึ้นเลย").

```sh
cd "$S/after" && git add <only the files you changed>
git commit -m "<what the reader gets now>: <the cause, in a clause>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git fetch -q origin && git rebase origin/main && git push origin HEAD:main
sh .claude/tools/wait-live.sh "<a string only the fix has>"      # run_in_background
```
(Commit 263dd73 is the style: what changed for the reader, then why.) When the cause is a trap the next person could
fall into, add one sentence to CLAUDE.md where that feature is described, with the owner's date, as that fix did.
Then tidy up: remove the worktrees, `test-root.mjs a --off` and `b --off`, and `git -C "$REPO" merge --ff-only -q origin/main`.

## 8. Report, in Thai

- อาการ: สิ่งที่เจ้าของเจอ ในคำของเขาเอง
- สาเหตุ: ภาษาคน ไม่ใช้ศัพท์โค้ด เช่น "Safari บน iPhone ไม่วาดปุ่มใหม่หลังหน้าเว็บอัปเดต"
- แก้แล้ว: ทำอะไรไป และอะไรไม่เปลี่ยน (หน้าตาเหมือนเดิม)
- หลักฐาน: คลิปก่อน/หลัง (SendUserFile) หรือตัวเลข เช่น "ก่อน: ไม่ขยับเลย 3/3 ครั้ง · หลัง: ขยับใน 0.1 วินาที"
- ขึ้นแล้ว: commit … · ลองบนมือถือ: ปิดแท็บแล้วเปิด 48thdb.com ใหม่ (ถ้ายังเป็น ให้เปิด 48thdb.com/?sw=off)
