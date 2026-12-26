REVIEW OF "THE BOARD OF SAND"

1. VERDICT

I would send this to a friend tonight, and I would come back tomorrow for Today's Shaft and another descent down The Well. It genuinely delivers on what the owner asked for: a Borgesian, three.js-carved labyrinth of fifty real games nested inside each other's cells, where winning inside a stone, cart, mirror, or scorpion alters the board outside. Rather than chasing photorealism, its Sumerian craft of lapis, bone, bitumen, gold kintsugi, and lamplight creates real awe inside a 6.1 MB zero-build page. A few sharp defects—an uncaught Atlas close crash, stuck Fall-in mode after Hint plus New deal, desktop sidebar text hitting the 3D rim, and 32 newer games locked out of The Well—stop it from feeling finished, yet the artifact itself is already extraordinary.

2. MARKS

- First minutes: 9/10 — One tic-tac-toe tap erupts into a six-floor cascade (2048, Tetris, Rubik's Cube, Chess, Ur) before sand blows into the title; an unforgettable opening.
- Clarity: 7/10 — Carved cues and terse rules teach most boards on sight, though desktop sidebar text hits the 3D rim, hover pills go stale after clicks, and a few controls go unmentioned.
- The games in themselves: 7/10 — Brisk, fair adaptations with bespoke solvers (`beams`, `siege`, `caravan`, `lyre`, `ur`, `crossing`, `mines` shine), diluted by a few rote or luck-heavy boards (`hanoi`, `fleet`, `morris`).
- The world and its recursion: 9/10 — Custom per-game boons, sealed boards (50/50 mines, rusted mirrors, broken wheels, slack strings), and wound-revival make recursion genuine mechanics.
- Reasons to go on: 7/10 — The Well (18 tablets, lamps, gifts) and Today's Shaft (shared 3D stone Advent wall) pull you back, though excluding 32 newer games from The Well hides many of its best boards.
- Looks: 9/10 — Cohesive Mesopotamian stonework, bone, candlelight, and gold cracks make fifty genres feel carved in one ancient workshop.
- Motion and feel: 8/10 — Locked 60 fps dives, springy lifts, and (read in code) an inspired Babylonian Web Audio engine, slightly marred by first-click sync audio stalls and low-FPS hold lag.
- Phone: 7/10 — Clean 390x844 and 375x667 layouts with touch-tailored copy and gestures, though `user-scalable=no` blocks text zoom and hold-to-dive competes slightly with drag gestures.
- Access: 6/10 — Solid keyboard play, `aria-live` updates, and cuneiform plates making `lyre` playable muted, offset by disabled viewport zoom, an Atlas keyboard-close crash, and dim muted text.
- Speed: 8/10 — Cold load under 2 s and 60.2 fps with zero dropped frames, though 170–213 MB JS heap and 114 upfront `modulepreload` tags weigh on modest devices.
- Code: 8/10 — Clean, zero-build vanilla ES modules with deterministic RNG, SHA-256 offline service worker, and serious tests, though 2D-only fit checks missed 3D overlap and resets missed two UI paths.
- Whole: 8/10 — Stands beside the best indie browser games; cure the handful of UI/state bugs and open The Well to all 50 games and it becomes unforgettable.

3. AS A NEWCOMER

Desktop (1440x900, WebKit): The page opens dark, then reveals bone-and-twine tic-tac-toe with live mini-games in its cells, a golden highlight bottom-left, and "Finish the line.". Clicking that cell was the moment I was most taken: the camera rips outward through radial blur into a glowing 2048 "16" tile, cascades through Tetris, a Rubik's Cube with games on every sticker, Chess splitting with golden kintsugi veins, and Ur, then blows sand into "The Board of Sand" over a playable Lights Out board. "Play on" reveals a clean HUD: name, one-line rule, four-level golden ancestor thread on the right, and a hover pill naming what lives inside each lamp. Clicking the center lamp snuffs it with rising smoke; holding or scrolling dives inside.

Where I felt most jarred on desktop: clicking a lamp left the pill still reading "A lit lamp, holding Backgammon" after it went out, and scrolling out twice to "The cube" printed the sidebar copy across the glowing orange 3D board rim.

Phone (390x844, touch, dpr 2): The opening scales cleanly into one column, and the title adapts to "Pinch to fall in or climb out.". After "Play on", the board fills the width with zero overflow, the rule sits above, and the four buttons sit in thumb reach below. Even 375x667 iPhone SE fits cleanly. The main phone hesitation was that without hover, you do not see what lives inside a cell until you tap `Fall in` or hold—making recursion slower to discover than on desktop.

4. WHAT IS WRONG

Defects:

1. Uncaught TypeError closing the Atlas after hovering its Thread canvas.
   - `close()` nulls `this.tree`, then `pointerleave` fires without `if (!this.on || !this.tree) return`, throwing `TypeError: null is not an object (evaluating 'this.tree.glass')`.
   - Repro: `/site/index.html#mixed-6`, `1440x900`. Click `Atlas`, hover the thread canvas, press `Escape`.
   - Certainty: Seen in play and read in code (`site/js/map.js:170`, `231`, `406`, `428`).

2. "New deal" after "Hint" on a sealed board leaves Fall-in peek mode stuck on.
   - `Hint` on a sealed board calls `setChoosing(true)` (lifting a giant peek slab, turning `Fall in` gold). `redeal()` never calls `setChoosing(false)`, leaving dive highlights—and on `caravan`, a huge lifted piece blocking half the fresh deal—stuck so clicks dive instead of playing.
   - Repro: `/site/index.html#caravan-6` or `#pegs-6`, `1440x900`. Click `Hint`, then `New deal`.
   - Certainty: Seen in play (`caravan`, `pegs`, `mahjong`) and read in code (`site/js/engine.js:281-286`).

3. Left sidebar text overlaps the 3D board's glowing orange rim on 1440x900 desktop.
   - `plan()` sets the 2D board left edge at `292px` beside `.where` (`24..280px`), passing `?flat` 2D checks in `tools/fit.mjs`, while 3D perspective pushes the beveled rim left past `280px` behind stake text.
   - Repro: `/site/index.html#mixed2-6`, `1440x900`. Scroll out twice to "The cube".
   - Certainty: Seen in play and read in code (`site/js/main.js:289-294`, `site/css/style.css:30`, `tools/fit.mjs:23`).
   - Picture:.

4. Bottom hover pill (`#inside`) goes stale after acting on a cell without moving the cursor.
   - `hoverAt()` only calls `peek(id)` when `id !== engine.hover`, and `hooks.change` never refreshes it, leaving snuffed lamps labelled "A lit lamp" and filled Sudoku cells labelled "An empty cell".
   - Repro: `/site/index.html#mixed2-6` or `#sudoku-6`, `1440x900`. Hover a cell and click or type a digit without moving the mouse.
   - Certainty: Seen in play and read in code (`site/js/main.js:259`, `480-484`).

5. Four games (`backgammon`, `fleet`, `vessels`, `caravan`) are missing from `PACE`, falling back to raw uncalibrated `h` and breaking the `18 * 6**h` s curve.
   - Repro: Compare `PACE` keys against `IDS` in `site/js/games/index.js`.
   - Certainty: Read in code (`site/js/pace.js:10-25`).

6. Atlas "The games" tab leaves trailing thumbnails blank for >1 s on slower CPUs with no placeholder.
   - `dry()` paints under a 7 ms/frame budget onto transparent canvases, so on WebKit CPU the final six games show blank rectangles at 800 ms.
   - Repro: `/site/index.html#mixed-6`, `1440x900`, WebKit CPU. Open `Atlas` -> `The games`.
   - Certainty: Seen in play and read in code (`site/js/main.js:618`).
   - Picture:.

7. Synchronous audio synthesis can stall the main thread on first click: `unlock()` starts idle synthesis while the cascade immediately calls `_get()` for `gong`, `air`, and `waver`, synchronously draining generators.
   - Repro: Cold visit to `/site/index.html` with audio enabled; click the highlighted cell.
   - Certainty: Read in code (`site/js/audio.js:211-244`, `272`, `332`, `358`, `423`).

8. Hold-to-dive desynchronizes below 20 fps: `hold()` drives `cam.goal` by wall-clock time while `engine.step()` clamps `dt <= 50ms`, lagging visual zoom behind commitment on slow devices.
   - Repro: Hold a cell on a CPU-throttled browser at `/site/index.html#mixed-6`.
   - Certainty: Seen in play and read in code (`site/js/main.js:423-425`, `site/js/engine.js:400`).

9. `<meta name="viewport">` sets `user-scalable=no`, blocking pinch-zoom inside text overlays like the Atlas for low-vision mobile users.
   - Repro: Inspect `site/index.html:7`.
   - Certainty: Read in code (`site/index.html:7`).

10. `caravan` unconditionally flags state changed on zero-movement touch start (`return was !== i || true`), scheduling needless saves.
    - Repro: Touch any cart in `/site/index.html#caravan-6` without dragging.
    - Certainty: Read in code (`site/js/games/caravan.js:267`).

Design flaws and taste:

11. The Well excludes 32 of 50 games: `descent.js` draws only from `FIRST` (18 games), hiding `beams`, `siege`, `caravan`, `crossing`, `lyre`, `mahjong`, `babel`, `go`, `morris`, `sudoku`, and `fleet` (Today's Shaft uses all 50).
    - Repro: `/site/index.html#mixed-6` -> `Go to the well`; `site/js/descent.js:10`, `60`, `69`.
    - Certainty: Seen in play and read in code.

12. `siege` fires on a single tap on any block, contradicting its rule ("Pull back anywhere and let go") and risking accidental ammo loss.
    - Repro: `/site/index.html#siege-6`, `1440x900`. Click once on a block.
    - Certainty: Seen in play and read in code (`site/js/games/siege.js:116`, `263`).

13. Heavy upfront preloading and memory: `index.html` preloads 114 of 116 JS modules immediately; RTX 3090 Chromium heap hit 213 MB desktop and 120 MB phone.
    - Repro: Load `/site/index.html?auto#mixed-6` and inspect `performance.memory` and `index.html`.
    - Certainty: Seen in play and read in code.

14. Small clarity snags: `crossing` bright piers outshine its dark target niches; `lyre` never mentions tapping the bull head or pressing `0` to replay; `sudoku` inner mini-boards clutter empty squares.
    - Certainty: Seen in play and read in code.

5. YOUR GAMES

- `crossing` — 4/5 — 1.5–2 min — Best: vivid Sumerian Frogger with zero-dead-end cycle solver and lane-freezing boon; worst: bright piers outshine dark target niches.
- `siege` — 4/5 — 1–2 min — Best: crisp 2D rigid-body physics, previous-shot ghost arc, and crumble-block boon; worst: single-tapping a block spends a stone unannounced.
- `caravan` — 4/5 — 1–2 min — Best: tactile Rush Hour carts with broken-wheel sealed boards and crane-lift boon; worst: missing from `PACE` and hits the stuck `Hint` + `New deal` bug.
- `lyre` — 4/5 — 1 min — Best: Golden Lyre of Ur with cuneiform plates (playable muted) and 1400 BC Hurrian Hymn easter egg; worst: bull-head tune replay is undocumented.
- `snake` — 3/5 — 1.5–2 min — Best: armoured horned viper with a fair "turn away in time" wound-revive; worst: 20 fruits on a 9x9 grid drags slightly.
- `locusts` — 4/5 — 1–1.5 min — Best: snappy Space Invaders twist with Sumerian slinger, swooping bronze locusts, and mid-flight barley rescue; worst: none major.
- `mahjong` — 4/5 — 1–2 min — Best: carved clay reliefs and clever four-tile sealed deadlocks; worst: shadowed blocked reliefs take a beat to tell from dark icons.
- `go` — 4/5 — 1–2 min — Best: smart small-board Atari Go choice with real ladder-reading AI and tactile stones; worst: slight AI pause on harder boards.
- `morris` — 3/5 — 2–3 min — Best: clear trays and quiet-move lamp timer killing stalemate loops; worst: slower and more attritional than most boards.
- `mines` — 4/5 — 1–2 min — Best: guaranteed guess-free deals plus 50/50 sealed riddle boards forcing recursion; worst: swipe-to-flag is easy to mis-aim on open tiles.
- `beams` — 5/5 — 1–2 min — Best: showpiece puzzle—ruby prisms, splitters, gear-coupled mirrors, rusted sealed mirrors, and stone eyes opening in the beam.
- `ur` — 4/5 — 2–3 min — Best: authentic centerpiece with tumbling tetrahedral dice, clear path arrows, and "next throw is 4" boon; worst: dice luck can stretch close races.
- `babel` — 4/5 — 1 min — Best: crisp crane timing, glowing windows on exact drops, rising sky, and "mend storey square" boon; worst: 17+ storey targets get punishing late.
- `sudoku` — 3/5 — 1.5–2 min — Best: smart 6x6 sizing with floating 3D amethyst pad and gold highlights; worst: mini-boards clutter empty squares and show the stale hover pill.
- `fleet` — 3/5 — 1.5–2 min — Best: mid-game deals and fair Bayesian AI that never peeks at your ships; worst: inherently luck-heavy and missing from `PACE`.
- `hanoi` — 2/5 — 0.5–1 min — Best: gorgeous turned mineral drums and rosette goal rod; worst: mechanically a rote solved algorithm with little replay pull.
- `pegs` — 3/5 — 1–1.5 min — Best: carved undo corner and parity-impossible sealed boards; worst: directly exposes the stuck `Hint` + `New deal` Fall-in bug.

6. WHAT IS TRULY GOOD

1. Cold-open cascade and sand-grain title: one tap unlocking a six-floor fractal plunge is pure showmanship and must stay uncluttered.
2. Sealed boards and wound-revival: impossible states (50/50 mines, rusted mirrors, broken wheels, slack strings, lost pieces) make diving inside a cell essential gameplay.
3. Unified Mesopotamian craft: carved reliefs, mineral palettes, smoke, kintsugi gold waves, and Today's Shaft's 3D stone Advent wall.
4. Procedural Babylonian Web Audio (`site/js/audio.js`): Karplus-Strong strings in *nid qabli* just intonation with Shepard octave wrapping across infinite depth, box resonances, and detuned-string loss cues.
5. Locked 60 fps fractal zoom on GPU: 59.6–60.3 fps and zero dropped frames across rapid dives and heavy physics games in 1–3 instanced draw calls.
6. Offline-first zero-build discipline: 6.1 MB total with a SHA-256 content-addressed service worker (`site/sw.js`) and deterministic JSON state across all 50 games.

7. WHAT TO DO NEXT

1. Fix the five concrete UI/state bugs (Atlas close crash, `redeal()` leaving `choosing` on, 3D desktop sidebar overlap, stale `#inside` pill, four missing `PACE` entries).
   - Why: All five hit ordinary players within ten minutes with zero design risk. Size: Small (1–2 days), plus 3D checks in `tools/fit.mjs`.
   - Cheapest check: Playwright regression test for `Atlas -> Escape`, `Hint -> New deal`, click-without-move tooltip, and 3D `fit()` at `1440x900`.

2. Open The Well beyond `FIRST` (18 games) via a second ring, rotating pool, or "all 50" mode.
   - Why: The Well is the strongest long-term hook yet hides `beams`, `siege`, `caravan`, `lyre`, `crossing`, `mahjong`, `babel`, and `go`. Size: Medium (3–5 days).
   - Cheapest check: Wire a 50-game pool into one shaft and playtest three runs.

3. Lazy-load game modules and model banks instead of preloading 114 files upfront, and avoid sync `_get()` audio stalls on first click.
   - Why: Cuts mobile memory (120–213 MB) and first-click jank without changing visuals. Size: Medium (3–5 days).
   - Cheapest check: Preload only core + opening cascade; compare cold bytes, heap, and first-click frame time on throttled Chromium.

4. Polish clarity edges (`siege` tap-to-fire vs rule copy, `crossing` niche contrast, `lyre` replay note, Atlas thumbnail placeholders, pinch-zoom inside `#book`).
   - Why: Smooths remaining desktop, phone, and accessibility friction. Size: Small (1–2 days).
   - Cheapest check: Re-shoot `crossing`, `siege`, and WebKit `atlas_games_desktop.png`; test `#book` pinch-zoom on mobile WebKit.

5. Demote `hanoi` (and optionally `fleet`) in early random pools rather than cutting them from the Atlas.
   - Why: `hanoi` looks great but is solved on sight; lower early weight raises first-hour delight. Size: Tiny (<1 hour).
   - Cheapest check: Inspect encounter rates across 200 seeds.

8. WHAT YOU DID NOT LOOK AT

- The 33 unassigned games (only glimpsed in the opening cascade, Well hub, Atlas, and `Lights`/`Patience`).
- A full 18-tablet Well finale or reaching the Aleph / Mirror loop in live play.
- Audio on speakers (headless environment; audio judged solely from `site/js/audio.js`).
- Real mobile hardware, battery life, iOS Safari, Firefox, and low-end GPUs (tested in headless WebKit CPU and headless Chromium).
- `notes/` and git history (untouched as instructed).
