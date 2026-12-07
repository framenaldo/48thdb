# Tools for checking the site the way the owner sees it

Shared by the project's skills (`.claude/skills/event`, `phone-bug`, `preview`). They need Node 22+, Google Chrome
and ffmpeg (`brew install ffmpeg`). They never touch the live site: they run against a local copy served on this Mac.
Every browser they open is a fresh profile, so nothing of the owner's (sign-in, storage, the cat) is used, and a
signed-in reader is only ever faked inside the page.

## Three local servers (`.claude/launch.json`; start with preview_start, never with Bash)

| launch config   | address                | serves                                                    |
|-----------------|------------------------|-----------------------------------------------------------|
| 48thDb site     | http://localhost:8823  | this checkout, as it is on disk                           |
| 48thDb test A   | http://localhost:8824  | `.claude/test-a`: whatever `test-root.mjs a` points it at |
| 48thDb test B   | http://localhost:8825  | `.claude/test-b`: whatever `test-root.mjs b` points it at |

The iOS Simulator reaches all three at `localhost` too. The browser pane on these addresses may hold the owner's own
sign-in: look in it, but test anything that saves in headless Chrome (the tools below), never by clicking in the pane.

## A before and an after

```sh
REPO=$(git rev-parse --show-toplevel); S=<this session's scratchpad>
git -C "$REPO" fetch -q origin
git -C "$REPO" worktree add -q --detach "$S/before" origin/main     # the site as it is live
git -C "$REPO" worktree add -q --detach "$S/after"  origin/main     # make the change here
node "$REPO/.claude/tools/test-root.mjs" a "$S/before"
node "$REPO/.claude/tools/test-root.mjs" b "$S/after"               # add --probe to time presses (below)
```
Clean up after: `git -C "$REPO" worktree remove "$S/before"` (and after), `node .claude/tools/test-root.mjs a --off` (and b).

## The tools (`node .claude/tools/<tool> …`; each prints how to use it when run without arguments)

- **phone-shot.mjs** `<url> <out prefix>` — phone-width pictures (390×844 at 2×) in light and dark (`--themes`), any of
  the three languages (`--langs mix,th,en`), a look (`--ui new|glass|off`), signed in with an oshi (`--oshi auto|<id>`),
  after running something in the page (`--js "<expr>"`), scrolled (`--scroll`), one element (`--el`), the whole page
  (`--full`), or a computer screen (`--desktop`). Prints the files and any page errors. Look at every picture (Read)
  before sending it.
- **phone-clip.mjs** `<url> <out.mp4> --steps '<json>'` — a clip of taps, scrolls, swipes and waits, with a ring where
  the finger lands. Same page options (one theme, one language). A `{"js": …}` step's answer is printed: read the
  probe's lines with `{"js":"window.__probe && window.__probe.lines"}`.
- **side-by-side.mjs** `<out.jpg|out.mp4> <a> <b> [more]` — before | after, or options A | B | C, in one picture or clip.
- **test-root.mjs** `<a|b> <folder> [--probe [--probe-config '<json>']] | <a|b> --off` — what test A / B serve.
- **probe.js** — loaded by `test-root.mjs --probe` into a copy of the page (never the site): a small log over the page
  with one line per press: when the click came, how long each redraw took, when the watched thing started and stopped
  changing (or NEVER CHANGED), the longest frame. Config, e.g.
  `{"watch":"#main .nu-scope","pseudo":"::before","prop":"transform","within":"#main .nu-scope","oshi":"auto"}`;
  `prop` may be any computed style, `rect`, `text` or `attr:<name>`. It is the way to see timings on a real iPhone
  screen (the iOS Simulator), where there is no console. The page rewrites its own address as it boots, so never make
  a test depend on the address (and `?t=` is the old tag link).
- **wait-live.sh** `"<text only the new version has>" [path] [minutes]` — after a push, waits until 48thdb.com has it
  (curl only, so Cloudflare Web Analytics counts no visit). Run it in the background.
- `node .claude/check-site.mjs http://localhost:8824/` — every view in three languages plus the sheets; must be clean
  before a push. Run it on a root without the probe.

## The iOS Simulator (real WebKit, what an iPhone runs)

`mcp__Claude_Code_iOS_Simulator__control`: `attach` first (it boots one), then `open_url` with
`http://localhost:8825/?ui=new` (or whatever the owner uses), `screenshot`, `tap` in device points (a screenshot is 3×
the points: divide by 3). Safari on the Simulator keeps its storage per address like a phone does; a Home Screen app
has storage of its own.
