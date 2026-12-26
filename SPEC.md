# The Board of Sand: how to write a game

An endless fractal of board games. Every cell, tile or piece of every board holds
another live board. You zoom in and out for ever. **Winning inside a cell becomes a
move on the board around it.** Each game is one ES module in `site/js/games/<id>.js`
with a default export. Read `site/js/lib.js`, then the two reference modules
`games/tictactoe.js` (has an opponent) and `games/lights.js` (a puzzle). Skim
`engine.js` if you want to know who calls what. Do not edit any file but your own
game modules; if the engine blocks you, say so in your report.

## Space
Every board is square: 1000 x 1000 units, y down. Keep about 40 units of frame
(`tray(g, pal)` draws it; `grid(cols, rows)` gives matching cells). Every *slot* is
also its own 1000 x 1000 space: `cell` and `face` draw in slot-local coordinates.

## Module
```js
export default {
  id, name,                 // 'chess', 'Chess'
  age,                      // where and when: 'Egypt, about 1300 BC'. Must be true.
  rule,                     // how to play and win, at most 2 short sentences, second person
  boonRule,                 // one sentence: what winning inside a cell does here
  keys: ['left', ...],      // optional: keys the game handles itself: left right up down space enter, or lower-case letters (not e h r m)
  drag: true,               // optional: get {type:'drag'} events instead of {type:'swipe'}
  tween: 190,               // optional: ms for slots to glide to new places
  noTween: true,            // optional: you animate slots yourself
  press: true,              // optional: for games on a clock that need to feel a finger or a key for as long as it is down. See Hands that stay
  ambient: false,           // optional: set if auto() is too slow or silly for background play

  init(rng, {hard, pure}) -> s      // fresh board. s is plain JSON. hard is 0..1
  near(rng, {hard, pure}) -> {s, home}  // a board that is exactly one boon from won: boon(s, home) must make status 'won'
  slots(s, pal, v, now) -> [slot]   // every cell/piece that holds a board, back to front
  base(g, s, pal, v, now)           // the board under the slots (call tray first)
  cell(g, s, slot, pal, v, now)     // slot-local: the ground of one slot. Must cover the slot in slot.tint
  face(g, s, slot, pal, v, now)     // slot-local: the piece, number or symbol, drawn over the nested board
  over(g, s, pal, v, now)           // optional: on top of everything (cursor, clock, dice)
  act(s, action, ctx) -> bool       // the player does something; mutate s; true if s changed
  pending(s) -> ms                  // optional: >0 when the board must move by itself (opponent, cascade)
  step(s, ctx)                      // optional: that move. Player input is ignored while pending
  tick(s, dt, ctx) -> bool          // optional: real time. Runs only while this board is in focus and after the first successful act
  status(s) -> null | 'won' | 'lost' | 'draw'
  boon(s, slotId, ctx) -> string    // the player won inside that slot: a strong, helpful, immediate effect. Returns what happened, one short sentence. The slot may be gone by then (a man taken since), but it was there when the board was dealt or is there now: for any other the world picks one (`stands` in world.js, checked by tools/ghosts.mjs)
  stake(s, slotId) -> string        // finishes the sentence "Win here, and ___." seen from inside the slot, no capital, no full stop
  auto(s, rng) -> action | null     // a good next action: used for hints, for boards that play themselves, and for tests
  toward(s, slotId, dir) -> slotId  // optional, for the keyboard's cursor: the next slot 'left', 'right', 'up' or 'down' of this one, where the nearest on the screen is not it (cells that lie aslant)
}
```

Games that came after the first eighteen also have:
```js
  against: true,            // somebody sits on the other side (the gifts of a descent ask)
  cap: .7,                  // optional: how hard it may get in a descent, if people find it harder than `auto` does
  types: true,              // optional: letters are typed on this board. a to z come as {type:'key', key}, before the page takes E, H, R and M, small or capital: whoever writes a capital R does not mean to lose the board
  sign(g, ink, gap)         // the mark of the game in a square of 1000, like those in signs.js: few strong shapes in one colour, legible at 24 px
```
They stand in the list `NEW` of `games/index.js`, round by round. **Rounds**: 0 is the first eighteen games, and every round after it takes over a share of the boards (`World.pickType`, `World.taken`).
A board stays in the round it was played in (`World.settle`, kept in `mem.worlds.mixed.stay`), and an address says which rounds its boards belong to (`World.rounds`): `#mixed1-12-c4`, or a figure for each board from
the outermost in, the last standing for the rest. `#mixed-12-c4` is from before the second round, `mixed9-` in the tools means the newest. So a link never leads to another board, however many games have come since.
A round people have played in is closed: more games are another round. `node tools/rounds.mjs` holds all that, with a round nobody has seen yet.
What a game is called in addresses where that is not its id: `PLACES`.

### slot
`{ id, x, y, s, tint, label }`: square of side `s`, top-left at x, y. Optional: `m` (an affine
`[a,b,c,d,e,f]` mapping slot-local 1000-space to board space, instead of x, y, s; determinant
positive), `hide: true`, `solid: true` (never show the nested board), `enter: 'none'` (no pop-in),
`from: {x, y, s}` (glide in from there on creation), `pass` (any object handed to the nested board as `v.pass`).
- `id` must match `/^[a-z][a-z0-9]*$/`, be unique, and **follow the thing it belongs to**. If a piece
  moves, its slot keeps its id, so the world inside travels with it and the engine glides it to the new
  spot. Never reuse an id for a different thing on the same board; use a counter in `s`.
- `tint` is a `#rrggbb` colour: the colour of that cell seen from afar, and the colour scheme of the
  board inside it. Use minerals `M.*` or `pal.*`, or `mix`/`shade` of them. Vary tints where the game allows: they are what
  makes the labyrinth colourful.
- `label`: with article, lower case: "a dark lamp", "the white knight". Shown as "in a dark lamp".
- Every cell that a player could want to enter should be a slot, empty ones too. About 4 to 81 slots.
  Slots do not overlap at rest.

### actions
`{type:'tap', x, y, slot}` (slot may be null), `{type:'swipe', dir, x, y, slot}`,
`{type:'key', key}`, `{type:'drag', phase:'start'|'move'|'end', x, y, x0, y0, slot}`. Coordinates are
board units. The game must be fully playable by touch alone (tap/swipe/drag), and by keyboard: either
through `keys`, or because taps on slots are enough (the engine has its own cursor that taps slots).
`auto` may add `dir`, or `to: slotId` as information for the hint drawing.
Every hint must be an action that `act` accepts. For moves that need two taps, `act` keeps a selection in
`s`, and `auto` returns the next tap needed.

### hands that stay
For a game with `press: true` (a flipper, a jump that is higher the longer you press):
- A finger or the mouse is offered to `act` the moment it lands: `{type:'press', x, y, slot, id}`. Return true, and it is the game's until it lifts: no tap, no drag, no swipe, and no way in by holding. Return false,
  and it is a finger like any other. A second finger is offered too, so two thumbs can play. While the board runs you should take every press; on a board at rest think about what a tap on a cell ought to mean.
  `still: true` says that a finger which only lies there does nothing in this game: while the board is at rest it then goes into the cell under it after all (`ziggurat.js`).
- Presses **beside** the board are offered as well (x, y outside 0..1000, slot null): on a phone held upright there is room for two thumbs below it. If you refuse, such a tap means "out" as it always did.
- A key in `keys` comes once, when it goes down, never repeated.
- `ctx.hands` says what is down now: `{ keys: {left: since when}, fingers: [{id, x, y, x0, y0, t}] }`, only what this game has taken, already empty when the board is left, another cell is being chosen, the window loses the
  keyboard or two fingers take the camera. Read it in `tick`, always with `?.` (the checks have none), and never keep it in `s`. There is no event for letting go: `tick` sees that nothing is down any more.
- `tick` stands still while somebody chooses a cell or reads the Atlas, and `ctx.now` goes on. Count your own time in `dt`.
- `auto` cannot hold anything down: it returns an action with a mark of your own (`step: 1`) that plays a whole move at once, as `bricks.js` does.

### ctx
`ctx.rng` (deterministic; use it for all chance), `ctx.v`, `ctx.now` (ms), `ctx.hands` (above),
`ctx.say(text)`, `ctx.sound(name)` with name one of: `place` (your ordinary move), `reply` (the
opponent's), `slide`, `turn` (rotate), `clear` (something good: a line, a capture), `tick` (tiny), `no`
(refused), `dice`, `drop`, `string` (one note of a tune: `ctx.sound('string', { k })`, k from 0 to 13 up the scale). `{ k }` with `place` and `clear` makes each of a run a step higher. `v.exitTo = {[slotId]: {x, y, s}}` set during act makes a slot that disappears
glide there first (2048 merges).
`v` is scratch space for this board's look only. It is never saved and may vanish at any time.

## Rules of the house
- `s` must survive `JSON.parse(JSON.stringify(s))`. No functions, undefined, NaN, Maps. Keep it under 2 KB.
- Never use Math.random, Date, DOM, timers, imports other than `../lib.js`. No globals. Functions other than
  `init`, `near`, `act`, `step`, `tick`, `boon` never mutate `s`. Same inputs, same outputs.
- `init` and `near`: under 3 ms on average, 20 ms worst. `slots`: well under 0.3 ms. `auto`: under 8 ms (or `ambient: false`, under 60 ms). `step`: under 60 ms.
- **Never assign `g.globalAlpha`**; use `fade(g, a, () => ...)`. Restore anything you change with save/restore
  (clip, dash, transform). Do not call `setTransform` or `resetTransform`; `g.translate/scale/rotate` inside save/restore is fine. No shadows, no filters, no gradients: flat inlay.
- A board is drawn at 1000 px one moment and 30 px the next. Use `fine(g, size, minPx)` to drop detail.
  At 90 px it must still read as that game at a glance: strong shapes, few of them.
- The labyrinth wants short games. A good player should finish in 20 seconds to 2 minutes at `hard` 0.3.
  `hard` near 0 is a toy, near 1 a real challenge, always winnable (puzzles must be solvable by construction).
- Boons must always help (or at worst be harmless), must never crash on any slot in any state, and should be the
  obvious thing a player stuck at that spot would wish for. They must work while it is anybody's turn.

## Look: stone inlay, after the Royal Game of Ur
Flat pieces of lapis, shell, carnelian, malachite, turquoise, jasper, amethyst, slate and rose set in dark bitumen.
Colours come only from `M` and `pal`. `pal` changes with the cell the board sits in, so test on dark
(lapis, carnelian, amethyst, slate) and light tints (shell, gold, rose). You are `pal.me`, the opponent is
`pal.foe`, each with its rim. `pal.accent` marks goals and what to look at. Gold means "won" or "goal": use it
for nothing else. Build tiles with `tile(...)`, round pieces with `piece(...)`, goals with `rosette(...)`, text with
`text(...)`. Silhouettes should be drawn, solid and a little archaic, never emoji or font symbols.
Everything stays sharp and legible: no text under about 60 units, and no words on the board unless the game needs them.

## Between floors
What makes this a labyrinth and not eighteen toys: some things on a board can only be done from inside it. All optional:
```js
  sealed(rng, {hard, pure}) -> {s, key}   // a board that no move of its own can ever finish, though it looks as if it could; a win inside cell `key` makes it
                                          // possible again, or finishes it. Visible to someone who looks: the key that lies behind its own door
  shut(s) -> null | slotId                // can this board no longer be won from its own floor, however well it is played? null: it can, or nobody can tell.
                                          // Else the best cell to go into: after a win there `shut` is null, or the board is won. Under 8 ms, never mutates
  wound(s) -> slotId                      // games that can be lost: on a lost or drawn board, the one cell that did it (their mating queen, the disc that made four)
  revive(s, slotId, ctx) -> string        // a win inside `slotId` of a lost or drawn board. Leave it out if `boon` alone brings every lost board back to life
```
- After `revive` on a lost or drawn board, `status(s)` is null for **every** slot, and it is the player's move. A rescue gives the fight back, never the win: the page
  says "this board goes on", and means it. What comes back is about as good a fight as a fresh board of that game: some way from the end, not lost already and not
  won already. The sentence says what happened: "Their queen was never there."
- `tools/fair.mjs` measures it: it looks for the hand that wins half of its fresh boards, lets that hand lose, and lets it play on what comes back. Run it after touching
  `revive`; `test.mjs` only sees that no rescue ends a board.
- `wound` is the obvious culprit, and a win inside it undoes exactly that.
- A sealed board has something to do first: the player can bring everything else in order, sees what will not go, and then understands.
- Sealed boards sit only where the board around them is not sealed, and `init` still never deals one.

What the page makes of it (`omens.js` finds the words, `engine.js` the way in, `stage.js` and `sand.js` the fire):
- **The chain.** `engine.fuse(place)`: which boards around would fall with this one. Told ("Win here, and four boards fall, one after another."), shown (beads that burn on the thread,
  coals in the rim: a `glow` of ten and more is fire under ash), and heard once on arrival. A chain of three or more ends with its gold coming down and a line that says how many fell.
- **The way in.** `engine.door(core, 'wound' | 'shut')`: the cell the game names, unless it holds this very board or one already won; then the nearest that helps as well.
  A hint on such a board leads inside, never to a move.
- **Choosing a cell** lifts it out as a pane of glass with its board alive in it, and says what a win there would do. Cells that finish the board burn.
- `tools/floors.mjs` holds all of these promises against what really happens. Run it after touching `boon`, `revive`, `shut` or `wound`.

## The board inside itself
`mirror.js`, `#mirror-0`: a world with one board per stage, whose every cell holds that same board. Falling through a cell is the move, climbing out takes it back, so
the place you are in and the state of the board are one fact: `s.path` is both. `PLAYED` says how a game is played by falling: `plan, deal, fall, back, won, tells`, and
`push` for keys and swipes. A new game there needs only that. `tools/mirror.mjs` holds the law under random hands, reloads and crashes.

## The descent
`descent.js` (`class Well`), `games/well.js`, `signs.js`: the one part of the labyrinth with a bottom, in one cell of the first open board. Everybody finds it with
"Go to the well". The rules in short:
- **Shafts.** The well has a shaft for every game, and a middle one without a bottom that opens after three tablets. A shaft is an ordinary piece of labyrinth, so its boards
  have ordinary addresses; `well.where(addr)` says which shaft and which floor. Its first and its lowest board are the game it is named after.
- **Down and up.** You may fall through any cell at any time. Winning the lowest board gives you the tablet, and it rises only through boards that are won: coming up
  is the work. `next(core, above)` tells the engine what a win does here: `stay`, `pass`, `home`, or its ordinary move.
- **Lamps.** `lamps(T)`: three, two from the sixth tablet on, one from the twelfth. A lost board puts one out until it is won back from inside. A new deal costs one for
  good. Losing in the dark ends the descent, and the shaft is dealt anew. Tablets that are home stay home.
- **Gifts.** A board you win before going under it lays out three of the eleven in `GIFTS`, and you take one by falling through its cell. A board that was helped from below has
  nothing to give. Both ways are worth something: that is the choice.
- **Harder as you go.** Floors (`floors(T)`, 3 to 7) and hardness (`hard()`) grow with the tablets that are home. Inside a lost board everything is easier.
- **The last tablet.** When all eighteen are home the well is won, and `engine.flood` takes that win up through one board for every tablet: `well.filled(core)` pours wins into each of
  them until it is won, by steps that a win inside or a player could make, and `pour` lets them fall as the camera passes. If the page goes away on the way, the well still owes its win and it begins
  again. Then `finale()` in `main.js` writes the end in sand.
- **Where it is kept.** All of it in the state of the well's own board (`hub.s`: `tablets, runs, tries, deep`); boards carry the `try` they belong to. `mend` makes the lamps agree with
  the boards after loading, `meet` joins what two windows did.
- A new game takes part by itself. It needs a sign in `signs.js`, a place in the rings of `games/well.js` and a name in `CALLED`; if people find it harder than `auto` does, a `CAP`.
- `tools/descent.mjs [part ...] [long]` holds the rules under whole descents, random hands, reloads, crashes, two windows and a full memory. `tools/well.mjs [site] [keys|finger|still|flat]`
  is a visitor in a real browser. `tools/chaos.mjs 240 <seed> well` is one with bad manners. `tools/odds.mjs [descents=40] [home=0] [hand=.06]` plays whole descents and says how many tablets come home, how long it takes and where the lamps go
  out. Run it after touching `lamps`, `floors`, `hard` or a gift.

## The days
`day.js` (`class Day extends World`, `class Shafts extends Well`) and `games/month.js`: a labyrinth of its own beside the great one, under the law `day`. Its outermost boards are months, each with the month
before it in its last cell, and under every day lies a shaft that is **the same for everybody**: `#day` opens today. Nothing is asked of a server; a day is worked out from its date.
- **One try.** Whatever ends a descent ends the day: `s.days[id]` keeps how it went, and there is no way back in. A day that was missed can still be gone down into, and is marked `late`. The lamps, the hints and
  the hardness depend on the weekday only (`WEEK`), never on what somebody has won in the labyrinth. Nothing that is dealt in there may depend on the player, the screen or the clock.
- **Told.** `told(id, d)` is the row of lamps that people send each other: a lamp for a floor that was won, smoke for a floor where one went out. It says nothing about what lay there.
- **The clock** is `clock.now` in `games/month.js`; checks set it. At midnight `Day.follow` notices.
- **A new game** changes every day that is still to come. Add a line to `SINCE` in `games/month.js` for a month that has not begun, or the days people have told each other about change under them.
- `tools/days.mjs [part ...]` holds all this under two strangers, two windows, midnight, reloads and random hands. `tools/day.mjs [desk|phone|land|flat|sent]` is a visitor in a real browser.

## The lamps of strangers
**Not in use.** Written and tried out, but no server runs, and without `<meta name="lamps">` in `index.html` the page never asks for one: `lamps.on` is false, nothing is drawn, nothing is said.
- `lamps.js` asks and tells. Whoever has won a board of the great labyrinth can leave a lamp on it, and it burns there for everybody: one, a few (two) or many (three) on the corner of the cell (`dish`), a word
  when you come to such a board, a number in the label of the cell. Only the board you are on and the one around it are asked about, a few minutes at a time. The well belongs to each player alone, and has none.
- **Nobody is counted who has not said yes.** The first win asks, once; the Atlas can change it. `mem.lamps = { yes, mine: { addr: 1 (not told yet) or 2 } }`. Reading needs no consent: it says nothing but addresses of boards.
- Days: how many went down and how many came up, under your own row of lamps, once more than one has.
- `server/lamps.js` with `server/schema.sql`: two tables of numbers. No names, cookies, times or addresses of machines (`cf-connecting-ip` stays in memory for a minute, against floods). Anybody can light two lamps; that is
  the price of knowing nobody. It lies in `server/` and not in `functions/` so that no deploy can take it along by accident.
- **To put it into service** (it then keeps what visitors send, so this is the owner's decision): `wrangler d1 create lamps`; `wrangler d1 execute lamps --remote --file server/schema.sql`; name the database `LAMPS` under
  `d1_databases` in `wrangler.toml`; `functions/lamps.js` with `export { onRequestGet, onRequestPost } from '../server/lamps.js';` (with `export *` Pages finds nothing); `<meta name="lamps" content="/lamps">` in `index.html`; `node tools/seal.mjs`. And a line for visitors on what is kept.
- `node tools/lamps.mjs [rules|desk|flat|phone|land]`: the rules of the server, and two visitors, with a database in memory. `node tools/lamps.mjs serve 8123` to try it by hand.

## Words
Plain, short, specific. Sentence case. No exclamation marks, no em dashes, no jargon.
Boon: "The knight becomes a bishop." Stake: "the knight around you becomes a bishop".

## Test
- `node tools/test.mjs <id>`: contract, determinism, solvability by `auto`, fuzzing, timing. Must pass.
- `node tools/sheet.mjs <id> [out.png]`: a contact sheet of the game at several sizes, tints and stages. Look at it with
  your image reader, critically, and iterate until it is beautiful and legible, both at 700 px and at 90 px.
- `node tools/play.mjs <id> [out.png] ['{"type":"tap","slot":"c1"}' ...]`: opens the real app on a world made only of that game, sends the
  actions, takes a screenshot. The nested boards show here.
Both load your module directly, so `games/index.js` does not need to list it.

The whole labyrinth (and for the well, see The descent):
- `node --no-warnings --experimental-vm-modules tools/laws.mjs [deep] [law ...]`: the laws (every win makes its move, nothing locks, an address
  is a place, nothing is forgotten) on the real page with a pretended clock. 30 s; deep, 10 min. `tools/interrupt.mjs`: the same in a real browser.
- `node tools/fit.mjs [folder]`: every game on 16 screens: words, buttons and board inside the window and clear of each other.
- `node tools/keys.mjs`: the game from the first board on with a keyboard and nothing else.
- `node tools/words.mjs`: capital letters, keys let go in flight, the words under the board after a move, the Atlas closing. `node tools/holds.mjs`:
  a cell held goes in, in every game on a board nobody has touched. Run both with `BY=webkit` too: the iPhone's engine counts time in whole milliseconds.
- `node --no-warnings tools/said.mjs`: every sentence the Aleph can say about every game. A new game needs its line in `NOUN` (stage/aleph-words.js).
- `xvfb-run -a node tools/others.mjs [webkit firefox]`: the same game in the engines of Safari and Firefox. `BY=webkit` in front of most other tools does it too.
- `node tools/offline.mjs [chromium webkit firefox]`: without a network; a new version behind the old one; half a version. `node tools/seal.mjs` writes the
  list in `site/sw.js` and has to be run after every change to `site/`; `tools/deploy.mjs` refuses to go on if it is not true.
- `node tools/sent.mjs`: the Share button, and a stranger who opens a link to a board. `node tools/oldsave.mjs [commit]`: a labyrinth begun in an older version, opened in this one.
- `node tools/rounds.mjs`: links and old labyrinths after more games have come.
- `node tools/promo.mjs share | lamps | icons`: the picture a link shows and the icons, made from the game itself, into `site/share/`.
- `node tools/film.mjs fall [w=1920 h=1080 fps=60 dpr=2] [out=…]`: the film, drawn frame by frame on a held clock, with the game's own sounds to the same clock.
- `node tools/deploy.mjs`: checks, puts `site/` where people play it, then looks at it there (`tools/live.mjs`). `node tools/deploy.mjs preview` on another branch gives that branch an address of its own.
- `node --no-warnings --experimental-vm-modules tools/feel.mjs [reduced]`: how it feels in the hand, in numbers: presses that come before the camera
  or the other side is ready, fingers that slip or miss, a flight hurried or turned round. `tools/grip.mjs [folder]`: the same hands in a real browser.
- `node tools/chaos.mjs <seconds> <seed> [flat]`: a visitor with bad manners and worse luck.
- `node tools/flights.mjs [phone|desktop] [site,site] [slowdown] [rounds]`: what a flight costs, one version against another in turns, with a control.
  `node tools/same.mjs <old> <new> [phone|desktop]`: do both versions put the same stones and the same pixels on the screen? 5106 frames on a pretended clock;
  `WITHOUT=Worker` for the small pictures. Three things in it depend on who came first (the memory of mixed colours, the bevel of a shape two sizes share, the
  order of coplanar stones): when the order of work changes, make those the same in both copies before comparing.
- `node tools/pictures.mjs [phone|desktop]`: pictures from the second thread against our own painting, and a thread that is silent, missing or broken.
  `node tools/ahead.mjs [phone|desktop]`: boards cut in slices against boards cut in one go, and moves made halfway.
