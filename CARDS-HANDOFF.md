# การ์ดเมมเบอร์: handoff (18 Dec 2026)

Built in one session and kept on this branch, **not live**. The owner saw the preview and wants a separate session for
further polish ("มีแก้ความสวยงามเพิ่ม"). Ask the owner what they want changed, show it at phone width (/preview), and push
only on "ขึ้นเลย". Delete this file when it goes live, and move its substance into CLAUDE.md.

## What the owner decided
- Packs, five cards each, from the newest set: **a daily pack**; **a check-in pack** for each event checked in by photo;
  **a cat pack** every five days for five days in a row with all five of the cat's bars (อิ่ม น้ำ สนุก ขนนุ่ม พลัง) over 90
  at once, with better odds; **a challenge pack** for the daily game passed.
- The daily game, the hardest the owner could get, all three: a 10-question quiz from the site's own data (10 of 10,
  12 s each), on Mondays guess the member from a slowly unzooming photo (5 in a row, 15 s each), on Thursdays put six
  members in order by age and by height (2 of 2, 45 s each). One try a day.
- Current members only; the owner adds new sets later (`CARD_SERIES` in index.html, then `node scripts/make-cards-data.mjs`).
- Collect everyone *and* every finish of one's oshi. Trades and gifts by a link.
- In the ☰ menu with a red count (a new pack every day).

## Rules kept (say them to the owner if a change would break one)
- Every member comes out at the same odds; rarity is the finish only (Common, Holo, Gold). Never a "rare member".
- The holo foil never covers her face (it turned hair rainbow and was taken off the photo).
- Never show who owns what, no ranking, nothing costs money.
- The cards are held by the Worker, not Firestore: a reader can write their own Firestore record, so cards there could be
  faked and spread by trades. The cat pack is the one fibbable thing (the cat lives on the device): at most one in five days.

## Where things are
- `cardpack.js`, `cardpack.css`: the /cards page, loaded only when opened (`cardsMount` in index.html; `?v=1` on both,
  bump it when they change: the service worker serves assets stale-first).
- index.html: `CARD_SERIES`; the glue beside `pushThenDraw` (`cardsCheck`, `cardsCount`, `cardsCtx`, `cardsMount`,
  `cardCatTick` writing localStorage `48thdb-cardcat`); `/cards` and `/cards/trade/<code>` in `applyUrlToState` /
  `urlForSnapshot`; `cardTrade` in state and NAV_KEYS; `nav-cards` in the ☰ menu and the `.set-badge` on its button.
- `worker/cards.js`: Durable Object `CardBank` (binding `CARDS`, migration v4 in wrangler.toml), routed by `cardsRoute`
  in live-worker.js. Endpoints are listed at the top of the file. Card key `<set>:<member>:<c|h|g>`.
- `data/cards.json` from `scripts/make-cards-data.mjs` (members' facts for the quiz, hometowns cut to the province,
  centre songs); the "Event and song pages" workflow now runs it too.
- Tests: `node worker/.cards-test.mjs` (packs, limits, trades) and `node worker/.cards-test2.mjs` (120 days of questions
  checked, each game played to a pass, a late answer refused).

## To go live (after "ขึ้นเลย")
1. Merge this branch into main (the site deploy follows).
2. Run GitHub Actions "Deploy Worker" (`deploy-worker.yml`). The ☰ row appears only once `GET api.48thdb.com/cards`
   answers 405, so the order does not matter.
3. Check on a phone: sign in, open a pack, play the game, make a gift link and open it from another account.

## The owner's first ask for the next session (18 Dec 2026): the pack opening "ไม่สวยเลย"
The owner disliked all four parts of the pack animation in `cardpack.js` (`openPack`, `packHtml`, `burst`, `reveal`) and
its CSS (`.cp-pack*`, `.cp-burst`, `.cp-deal`). Their reference is a clip of "holo" card packs (X post by @Yassshhu,
status 2119775071082557870; ask the owner to attach it again, this machine could not reach X). Redo, and show a phone-width
clip before anything goes live:
1. **The pack**: it reads flat. Make it a real foil pack: depth, crinkle and shading, a shine that follows the tilt.
2. **The tear**: now the strip just flies off. The rip should follow the finger along the top, a ragged edge, a light buzz.
3. **The rainbow and confetti**: the rainbow looks like stiff bars; the confetti too much or too little. Make them flow out of the opening.
4. **The cards coming out**: deal them face down first, then turn each one over one by one; a rare one (Holo, Gold)
   gets a burst of light as it turns.

**Redone on this branch (18 Dec 2026), not live yet.** `packHtml` now draws an SVG foil (crinkle lighting, creases, crimped
seals) whose glare and holo follow the tilt; the top strip is 21 slices that peel off as the finger drags along the top, with a
ragged clip-path edge and a short buzz per slice; `pour` sends rainbow mist, confetti and sparks out of the opening on a
canvas (`.cp-fx`, on the overlay root because `.cp-sheet` uses translate); `reveal` deals the cards face down in a shuffled order and
spreads them; the owner asked that nothing turns by itself, so each one waits for a tap (`turnOne`), and a Holo or Gold
shakes and glows as it is touched, then bursts with rays as it turns. The album button shows after the last one. Reduced motion shows them face up at
once. A face-down card hides its face in Safari too (visibility swaps at the half turn, Safari's backface bug). The card back
(`.cp-cb`) mixes the two looks the owner liked: deep plum with a diamond weave, a gold frame, pink light from the top and teal from
below, and a medallion in the app icon's pink-to-teal with the white 48th Database mark (a CSS mask from LOGO_SVG), MEMBER CARDS
and 48thdb.com in gold. "เปิดที่เหลือทั้งหมด" (`turnAll`) turns the rest one after another, rare ones still giving themselves away.
When the pack has a Gold, `goldShot` draws a 1080×1350 picture of it (the photo is never covered) ahead of time, and
"แชร์การ์ด Gold" opens the phone's share menu, or saves the picture where there is none. Sounds are made with WebAudio, no files
(`SND`: a tick per torn slice, the rip, a swish per turn, a chime for Holo and Gold); the switch in the top corner of the pack
screen turns them off, kept in localStorage `cp-sound`. `?v=2` on both files in `cardsMount`. A private preview page with a stand-in API was shown to the owner; waiting on
their "ขึ้นเลย".

## Not done yet
- No card row on the profile page (the album is on /cards).
- No matching board for trades (by link only).
