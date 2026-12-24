# The Stage: how the 3D works, and how to work on it

The Board of Sand is an endless fractal of board games (read SPEC.md for the games, `site/index.html` for the page).
The Stage renders it as real carved stone. The brief from the person we are making this for, in their words:
"I want AAAAA, Industrial light and magic, Weta studios blender three.js sorcery, I want this game blowing minds,
growing hearts like gazing into the Aleph." Take that literally. Good is not enough; every frame should look like a
film still of a sacred object four and a half thousand years old, lit by one lamp. Never cute, never plastic, never neon.

## Files
| file (site/js/) | what | owner |
|---|---|---|
| engine.js | camera rails, layout, play, cascade (2D painter is the fallback, `?flat`) | lead |
| stage/stage.js | `Stage extends Engine`: lays boards out in 3D, eye, picking | lead |
| stage/carve.js | records Canvas2D calls and turns every fill/stroke/glyph into a bevelled solid | lead |
| stage/pool.js | instancing: one draw call per distinct shape | lead |
| stage/stone.js, light.js, post.js, dust.js | materials, lamps, lens, motes | cinematographer |
| stage/sand.js | crumble, win, boon, title | effects |
| stage/aleph.js | cells that contain their own board | aleph |
| stage/models-a.js, -b.js, -c.js | sculpted pieces | sculptors A, B, C |
| stage/window.js | the light a cell lets in: the shape you fell through, the hour of the floor | light |
| stage/maze3.js | the maze as a place you walk, and the thread that runs through all of them | maze |
| stage/aleph-*.js | what is seen in the Aleph, and the hand that catches it | aleph |
| stage/burden.js, signs.js, games/well.js | the lamps and the tablet you carry; the signs on tablets and gifts; the well itself | the well |
| omens.js, mirror.js, map.js | the words between floors; the board inside itself; the thread through every board you have been to | lead |
| games/*.js | the games (drawing code may branch on `g.carve`) | the sculptor of that game |

Files you do not own: read freely, do not rewrite. If you need a hook in stage.js, engine.js, main.js, index.html or
style.css, make the smallest possible Edit (never Write the whole file; others are editing it too; re-read right before
you edit) and say so in your report.

## Space
Frame space: the board in view is the unit square centred on the origin, x right, y up (away from the viewer), z towards
the lamp. The camera sits near (0, -1.2, 2.1) looking at the origin, tilted about 30 degrees, and the labyrinth is scaled
around it. Boards further out are bigger and lower; everything standing between the eye and the board in view turns to
sand automatically (veil, in stone.js). A board is a slab with its top at z=0; its cells are similarity transforms; a cell's
own space is again a unit square with z up. All relief heights below are in thousandths of that unit (cell units 0..1000,
y DOWN, like the 2D drawing).

## Carving (what games do)
The same `base / cell / face / over` functions that paint in 2D are called with a recorder. Every fill becomes a solid that
stands on whatever it overlaps. `cell()` makes the tile (the inner board lies on top of it), `face()` makes the piece that
stands on the tile, `over()` floats above the cells. In 2D the same code still draws the small pictures of far boards, so
keep the 2D look unchanged and branch only for relief:
```js
export default { relief: { tile: 80, tileStep: 9, piece: 130, pieceStep: 24, base: 5, over: 40, overAt: 230, inset: .95, bevel: 16 }, ... }  // defaults shown; tile/piece/over: thickness of the first layer, ..Step: of each layer standing on another
if (g.carve) {
  g.at(z, h);            // following shapes: bottom at z, h thick (g.at() ends it). Use for wells, bridges, floating things
  g.glow = 1.5;          // following shapes give light (0 = off; bloom starts around 1)
  g.solid('rook', { x: 500, y: 500, s: 900, color: pal.me, rim: pal.meRim, turn: 0, tilt: 0, z: undefined, glow: 0, kz: 1 });  // a sculpted model
}
```
`turn` rotates about z (radians, counterclockwise seen from above), `tilt` about x (tips it over), `kz` stretches height.
Colours choose the mineral: lib.js `M` (bitumen, shell, lapis, carnelian, gold, malachite, turquoise, amethyst, jasper,
slate, rose); a mixed colour gets the nearest mineral's grain. Gold is metal and means "won / goal / the thing to look at".
Animation: drawing functions get `now`; a board is re-cut each frame for 950 ms after a change and whenever `game.live(s, v, now)`
returns true, else it is cached. Cells glide by themselves when their slot moves (`tween`).

## Models (what sculptors make)
`pool.model(name, parts, low)` in your models file. parts: `{ color: geometry, rim: geometry, '#dda53a': geometry, light: geometry }`
or one geometry. `color`/`rim` take the colours passed to `g.solid`, a hex is fixed, `light` glows with `color`.
Geometry: indexed BufferGeometry with position, normal, optionally `ao` (float 0..1 per vertex: bake it, it matters a lot).
It stands on z=0, centred on x=y=0, up is +z, its front faces -y (towards the viewer). 1 unit = one cell at s: 1000;
most pieces want a footprint of .55 to .75 and heights of .3 to 1.3. Hero pieces 3k to 9k triangles, `low` under 900
(used when the cell is under about 130 px). Keep silhouettes readable from above at 30 degrees: that is how they are seen.
Make them any way you like: LatheGeometry, SDF + marching cubes/surface nets in node, or Blender (`pip install bpy` in a
venv under the scratchpad works headless if a wheel exists for the Python you have). Anything baked is stored as a compact
quantised binary or base64 in site/js/stage/ (whole project budget for models: 2 MB), loaded with fetch of a relative URL
or import. No external assets, no copyrighted designs. Runtime generation must stay under ~150 ms per sculptor in total.

## House rules
- Everything must also work with `prefers-reduced-motion` (engine.reduced), on a phone (stage.low is true: no depth of
  field, no clearcoat, half-rate idle), and at any window size.
- Per-frame allocation is the enemy: reuse objects in hot paths. 60 fps on a mid-range laptop is the target.
- three.js r180 is vendored: `import * as THREE from 'three'` (import map in index.html). No other libraries at run time.
- Text shown to people: plain, warm, short. No em dashes.
- Code style: match the files around you. Comments say why, briefly.

## Looking at it (real GPU, headless)
```
node tools/look.mjs chess-6 shots/x.png [w h dpr] [js]     still of any board; <law>-<floor>[-slot...], law = mixed or a game id
node tools/seq.mjs chess-6 pre 600 1500 3000               stills over time after load
node tools/fly.mjs chess-6 <slotId|any|out> pre 8          8 frames through a dive (or a climb), deterministic clock
node tools/try.mjs pre [w h dpr]                           the whole opening
node tools/ev.mjs chess-6 2500 "js" out.png                evaluate js, then shoot. window.sand.engine is the Stage
node tools/perf.mjs chess-6 [w h dpr]                      frame time breakdown
tools/sheet3.sh out.png a.png b.png ...                    contact sheet, two across
node tools/test.mjs <game>                                 rules still hold (run it if you touch a game)
```
Run them from the project root. Look at your images with Read, at full size as well as on sheets, and iterate hard: at
least five rounds of look, criticise like an art director, improve. Prefix your screenshots with your own name.
Other agents share this machine: one browser at a time each, always let the scripts close it, never kill processes you
did not start, and leave no servers running.

## Added while putting it all together

- `slot.dim` (0..1): how loud the board inside this cell is from afar; it comes up to full as you approach. Sokoban's floor uses it so that walls and floor never blur together.
- `relief: { few: true }`: a game with few, large pieces keeps its fine meshes and pictures at any size (noughts and crosses).
- `game.dusk`: how dark the hall is around this board (lamps).
- `game.board3 / slot3 / pick3 / toBoard3 / mark3 / arrow3`: a game that stands in the round and lays or picks itself (Rubik's cube, `stage/cube3.js`).
- `stage.touch(ms)` lays every stone again for that long; `stage.dirty = true` only draws the light once more. While nothing has been touched the stones stay where they lie, which is what keeps a resting board cheap.
- Pictures of far boards are drawn on the CPU with their own smaller versions; never call `gl.generateMipmap` on the picture array, it redoes all its layers.
- `node tools/pace.mjs [cpu slowdown] [w h dpr]` measures frames, `tools/who.mjs <hash>` says who keeps a resting board busy, `tools/prof.mjs <hash> climb|dive|still` where the time goes.

## Added when the floors began to need each other

- `slot.air` (`{ dusk, warm, flicker }`, each 0..1, warm from -1): what it is like inside this cell. `dusk` dims the lamp, `warm` leans it towards a flame or towards the cold end,
  `flicker` makes it breathe. Lamps, the middle of the maze and a covered mine have one. Keep `dusk` under .4: somebody has to read the board in there.
- The pane (`stage/window.js`) is cut from the piece on the cell by itself; a cell with nothing in it gets its game's carved screen. Nothing to do for a new game.
- `g.glow` of ten and more is not light but a coal: ten is cold, eleven glows, and it breathes under its ash (`stone.js`). `stage.rim()` puts one around a board that a single win inside would finish.
- `engine.crack(g, core, map)`: a lost board is dull and cracked, from the piece that beat you outwards, and that piece is the door back in.
- `world.twin(saved)`: an empty copy of a labyrinth, for looking around in without waking anything (the map, the Aleph).
- `stage.cam` is a rail and everything hangs on it: a hand can stop anywhere on it and turn round. Never start a clock of your own for something that happens on the way in or out.
- The mirror (`#mirror-0`) is a labyrinth in which every cell holds the same board. A game takes part by having `mirror` (see SPEC.md).
- The thread is recorded with a `Pen` (`stage/painter.js`), which has no getters and no `transform()`.
- `node tools/deep.mjs <hash> <prefix> <w> <h> <dpr> step ...` plays a little script and takes pictures; `tools/aleph-catch.mjs` a catch, `tools/thread.mjs` the map, `tools/maze-walk.mjs` a walk,
  `tools/outside.mjs` a lost board from inside and outside, `tools/mirror.mjs` and `tools/floors.mjs` hold the laws between floors.

## Added with the well

- `g.brim`: how high the edge around a cell stands, where that is higher than its floor (`g.top`). A board at the bottom of a shaft is laid at `top` and framed at `brim`, so the camera falls down the shaft
  and not through its wall.
- `deepHour(d, floors)` (`light.js`): the hour of a floor. Water, starlight, moon, lapis, ash, and gold on the lowest floor; the shaft without a bottom goes through the five again and again.
- `world.dim` (0..1): how much light is left. The well turns it down when no lamp burns, in both painters.
- `burden.js` lays what you carry beside the board: lamps (burning, smoking, out) and the tablet. They stand in frame space, find room by the shape of the window, and swing a little behind the camera.
- `FIRE.torch` (`models-c.js`): a flame for things near the eye. It writes how sharp it is itself, so depth of field leaves it alone. `flame` is for things that lie on a board.
- `signs.js`: `sign(g, id, ink, gap)` draws the mark of a game or a gift with the same calls in stone, on the page and in the atlas. `token(...)` is a gift as a round piece.
