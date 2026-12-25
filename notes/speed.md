# The speed round: receipts (2026-12-24)

Three things were asked for: win back what the descent had cost, take the stutter out of its ending, and try `specialize`. Then another model (Codex) read all of it.

| Part | Branch | Commits |
|---|---|---|
| 1. The ending without a stutter | `delulu/descent-cost` | `f64ed8d` |
| 2. Only what is in sight is laid | `delulu/descent-cost` | `de75d02` |
| 3. specialize | `delulu/specialize` | `e4e8120` `43776d0`, tools `85280ce` `ca9539c` |
| 4. What the second reader found | `review` | `ff415a7` `29aa221` |

All times: a pretended phone (390 x 844) or desktop in Chrome, processor four times slower, versions in turns. The machine was shared and busy with other work, so a difference under about 15 % means nothing here. The control is code nobody touched.

## Before and after

| | before the descent | with the descent | now |
|---|---|---|---|
| phone, boards not seen before: script per frame, p50 / p95 | 13.5 / 22.8 ms | 14.9 / 27.6 | 12.6 / 24.9 |
| phone, boards seen before | 13.5 / 23.5 | 13.1 / 21.7 | 11.6 / 20.6 |
| desktop, boards not seen before | 16.1 / 31.1 | 16.5 / 32.3 | 14.7 / 25.8 |
| desktop, boards seen before | 15.0 / 25.1 | 15.3 / 27.7 | 13.3 / 23.8 |
| control, phone / desktop | 17.1 / 19.2 | 18.9 / 14.9 | 17.6 / 20.4 |
| boards that are still blank in flight, phone | 29 % | 28 to 30 % | 7 to 12 % |
| the same, desktop | 10 to 12 % | 10 to 12 % | 5 to 7 % |
| the ending on a phone: longest frame of script | - | 133 ms | 50 ms |
| the ending on a phone: longest time between two frames | - | 215 ms | 109 ms |
| at rest with three gifts held out: the page's work in a second | - | 422 ms | 239 ms |

- The worst single frame of a flight did not get better (59, 71, now 64 ms on the phone; on the desktop one of 149 ms was seen). It is mostly the browser compiling a shader or cleaning up.
- `node tools/sight.mjs`: 584 to 1378 frames drawn with and without the culling, 0 in which it can be seen.
- `node tools/rest.mjs`: ten places, phone and desktop: no blank board at rest.

## specialize
Two things are done over and over in a frame of flight: the stones of every board in sight are laid, and small pictures are written down for the painter.

| Fixed | For how long | Work that is gone |
|---|---|---|
| the way each stroke is written | always | choosing by name for every stroke |
| a colour's number, and the mix of two colours | until the table of colours is emptied | the long way for 85 of 100 colours |
| a labyrinth's plan | while it is the same labyrinth | 860 000 lookups, 3 200 plans |
| where a board sits on a cube, seen from one bearing | one state of the cube | 96 000 asked, 283 worked out |
| what the stones of a cube share | one laying | 2.9 million turns, 290 000 worked out |

- **Inner loop** (`node tools/lay-cost.mjs phone`): two runs on a busy machine. A small picture 0.32 to 0.12 ms and 0.29 to 0.16 ms (1.9x to 2.6x; every game gains). Laying: mixed boards 1.3x to 1.5x, chess 1.1x and 1.3x; a cube, a labyrinth and ur 0.9x to 1.1x, which is no gain that can be shown. An earlier, quieter run had shown more (2.5x; 1.1x to 1.7x), but with two bugs still in it.
- **What is around it**: frames of flight on the phone 13.7 to 12.6 ms and 12.0 to 11.6 ms at p50; on the desktop 13.8 to 14.7 and 13.7 to 13.3. That is inside the noise. Small pictures are only a few hundredths of a flight.
- **Same result**: `node tools/same.mjs`, 5106 frames each on phone, desktop and flat, 4.5 and 5.9 million stones: 0 differ. **Prepared things do not outlive their reason**: `node tools/prepared.mjs` (A, B, A again): 160 000 questions, 0 wrong; seven mutants that forget to throw something away all fail on an assertion.
- **Break-even**: small pictures pay from the first one. The first laying of a board costs up to 0.3 ms more, won back after one to four layings where laying gains at all; a board in a flight is laid about fifty times. **Cost**: 107 lines more, 61 fewer; 0.5 to 2.7 MB of 65 after a tour of four worlds.
- **Keep it?** The writers and the colours yes. The tables for the cube earn little; they stay because they are proven and small. The wall is three.js and the graphics driver, not our own arithmetic.

## Two bugs made on the way, and what stops the next ones
- `Stage` got two fields with the names of methods of `Engine` (`lean`, `later`): the mouse no longer tilted the board and early taps were lost. `Sand` got a second method called `begin`: falling sand was not drawn. The old suites found both. `node tools/names.mjs` now finds any name that hides another.
- The caches of colours outlived the table they were read from: 1292 of 5106 frames differed by a shade. They are emptied together now.

## What the second reader found
Ten findings. Eight fixed; `node tools/edges.mjs` asks for them and fails on the version before.

| Finding | Before | Now |
|---|---|---|
| Leaving while the well's win rises | wins counted twice (20 became 32), buttons stay hidden | every board once, buttons back |
| The lid over the shaft without a bottom | open to a hold, the wheel and an address | shut for all of them |
| Storage denied | 37 of 40 played boards forgotten while the page is open | none |
| No raw deflate, no bright pictures, no canvas behind the scenes | boards without pieces, or nothing | flat boards, or an ordinary canvas |
| Boards made ready before the sculptures came | stay without pieces | cut again |
| Boards made ready ahead did not know their neighbours | a small picture was sometimes made twice | once |
| A title let go in its first frame | stays | goes |
| `#constructor-6` | the page does not start | starts |

- Not changed: which of several won positions a Reversi board shows after the ending is another one than before (on purpose, it is found faster). A strict content policy would stop the second thread; neither place we serve from sets one.
- The sixth fix gives some small pictures another place to be kept, and with it another grain: up to 53 of 255 in single pixels, the picture itself is the same. Without that one line 0 of 5106 frames differ.

## Where it is served
- Since the evening of 2026-12-24: Cloudflare Pages, https://board-of-sand.pages.dev (`npx wrangler pages deploy --branch main`, settings in `wrangler.toml`). A push does not deploy. The Netlify page before it was taken down the same evening. A labyrinth is kept in the browser under the address it was played at, so keep this address.
- Netlify (before that) adds a badge to pages on its free plan. On a phone it lay over the Atlas and Sound buttons. The page now sees it (`badge()` in `main.js`) and keeps 50 px free under the buttons; without a badge nothing moves. `BADGE=1 node tools/fit.mjs`: 1848 faults before, 2 now, both on the smallest phone held sideways (568 x 320), where it touches a line of text and no button.

## Not tried
A real phone or tablet, Safari, Firefox, a screen reader, the sound by ear. The slowed processor does not slow the graphics card or the second thread.
