# Four runs over The Board of Sand: receipts (2026-12-23)

`main` is the version the artifact shows. Each run is a branch on top of the one before it. Nothing was pushed, merged or put into the artifact.

| Run | Branch | Fixes | Checks |
|---|---|---|---|
| invariants | `delulu/invariants` | `e16d2f9` | `ab1004b` |
| ui-fuzz | `delulu-ux/ui-fuzz` | `82cb224` | `9718183` |
| tactile | `delulu-ux/tactile` | `4d810b2` | `a7f4829` |
| 100x | `delulu/100x` | `12a3581` `ea3a5bc` `e524b48` `c195386` `5438713` `ece80ff` `9f4dddc` `4ff7a63` | `b0e9ad6` |

## 1. invariants
Ten laws, tried on the real page with a pretended clock (`tools/laws.mjs`, `tools/laws.mjs deep`) and in a real browser (`tools/interrupt.mjs`).

- First version: all ten break. 69 wins lost in play, 76 or more in the opening, 30 boards locked for ever, 13 visitors carried off by an old win.
- Now: all hold. Deep run: opening 5250 checks, play 3286, liveness 1522, addresses 168238, restoring 553, damaged saves 387, full storage 161, random visits 260 (11043 checks).
- 17 guards were taken out one at a time; the matching check fails each time.
- Cost: saving 900 boards takes 6 to 18 ms, 34 to 102 ms on a processor four times slower.
- Not covered: the laws ask that a board can be won *somehow*. They count a win inside a cell as a way, so they do not notice a board that taps alone cannot win. The council did (see council/).

## 2. ui-fuzz
`tools/fit.mjs` (16 screens), `tools/keys.mjs`, `tools/chaos.mjs <seconds> <seed> [flat]`.

- Fit: 855 faults in 640 looks before, 0 in 704 now. The board on a phone held sideways: 24 to 304 px (568 x 320), 94 to 374 (844 x 390), 64 to 344 (640 x 360).
- Chaos: 24 runs of 150 to 200 s, and four more at the end; every kind of fault was really hit (graphics lost, storage full or denied, fonts, sculptures and games failing with 500, offline). Two bugs found and fixed. The first version fails on all 4 seeds tried.
- Every game can be played with the keyboard alone.

## 3. tactile
`tools/feel.mjs [reduced]`, `tools/grip.mjs`. The first version fails 18 and 9 of these checks; now none.

| What | Numbers | Where | With less motion asked for |
|---|---|---|---|
| Hurry a flight or a win with any press or key | rest x .4 (120 ms at least), not in the first 250 ms of a flight or 900 ms of a win; never in the opening | `engine.js` `hurry`, `step`, `cascade` | flights take 1 ms, waits at most 250 ms |
| Presses that come early are kept | 2 kept, 1500 ms | `engine.js` `later`; `main.js` `ready` | the same |
| What an early press meant | the cell under the finger, not the one being left | `engine.js` `meant`, `bound` | not needed |
| Turn a flight round, or catch it | 220 to 500 ms, keeps its speed | `engine.js` `fly`, `out`, `grasp` | at once |
| A double tap is one tap | 24 px, 350 ms | `main.js` | the same |
| Near misses | finger 16 px, mouse 6 px, nearest cell | `main.js` `cellAt`; `engine.js` `slotBy` | the same |
| The lit cell does not flicker at edges | 3 px | `cellAt`, `slotBy` | the same |
| Tap or drag | finger 16 px, mouse 9 px; swipe 26 px | `main.js` | the same |
| Two thumbs are two taps | a pinch only after 10 px | `main.js` `pair` | the same |

- Lamp tapped while climbing: 0 of 11 heard, now 11 of 11. Escape in a fall: 0 of 8 turned round, now 8 of 8. A tap that slips 10 to 20 px: 35 of 225, now 218 of 225. A tap 2 to 10 px beside the board threw you out 36 of 36 times, now never. Taps in the seams between cells: 16 of 17 dead, now none.
- A cascade of five boards, hurried: 8.6 s to 4.5 s. Watched: unchanged.

## 4. 100x
`node tools/flights.mjs [phone|desktop] [site,site] 4 [rounds]`: old and new in turns (A B B A), processor four times slower. ms of script per frame.

| | phone before | phone now | | desktop before | desktop now | |
|---|---|---|---|---|---|---|
| boards seen for the first time, p50 | 20.7 | 12.7 | 1.6x | 23.9 | 14.0 | 1.7x |
| p95 | 38.3 | 20.4 | 1.9x | 41.2 | 21.9 | 1.9x |
| worst | 95.4 | 49.9 | 1.9x | 62.3 | 48.5 | 1.3x |
| boards seen before, p50 | 22.3 | 12.2 | 1.8x | 26.2 | 14.4 | 1.8x |
| p95 | 32.9 | 19.2 | 1.7x | 39.1 | 23.4 | 1.7x |
| time between frames, p50 (first time) | 21.6 | 16.7 | | 25.0 | 16.7 | |
| frames in one flight (first time) | 40 | 51 | | 33 | 51 | |
| control (chess player thinks; code untouched) | 18.2 | 18.3 | 1.0x | 22.1 | 17.7 | 1.2x |

The desktop control moved by 1.2x, so the machine was not equally busy; read the desktop gains with that in mind.

| Layer | What it brought | Cost |
|---|---|---|
| 1. No throwaway objects | nothing that can be measured | - |
| 2. One draw call for all stones | p50 1.4x, p95 1.4x (243 calls to 1 in a pass) | graphics buffers 14 to 17.5 MB (phone), 16.7 to 26.2 MB (desktop) |
| 3. Small pictures painted by a second thread | together with layer 2: p50 1.7x | 90 lines |
| 4. Boards cut in slices and ahead of time; four in a row deals 3x as fast | frames over 26 ms: about 3 in 100 to under 2 in 100 | about 50 lines |

- Whole branch: 338 lines more, 121 fewer in `site/`.
- Same pictures: `tools/same.mjs`, 5106 frames each on phone and desktop, 5.7 and 7.5 million stones: 0 frames differ. For layer 4 this holds once three rules that depend on who came first are made the same in both copies (rounding of mixed colours, bevel of a shape that two sizes share, order of stones in one plane). Without that, some frames differ by up to about 12 of 255 along edges.
- Pictures from the second thread: 9445 (phone) and 13256 (desktop), 0 wrong. A thread that is silent, missing or broken: all pictures still come.
- Boards cut in slices: 1500, 0 wrong. Four in a row: 9000 deals and 17035 hints and replies, 0 differ.
- The wall: no single big thing is left. The rest is three.js itself, laying stones, and the browser's own cleaning up.
- The slowed processor does not slow the second thread, so layer 3 may bring a little less on a real phone.

## Not tried
A real phone or tablet, Safari, screen readers, the graphics chip of a phone, the sound by ear.
