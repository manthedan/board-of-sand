# The floors need each other: what was built after the council, and how it was checked (2026-12-23)

The council (`council/`) said: gorgeous, but the floors do not need each other, so the depth is scenery. This is the answer.

| What a player finds | Where |
|---|---|
| A board that one win inside would finish has coals round its rim; the words say how many boards would fall | `world.loaded`, `engine.fuse`, `omens.js`, `stage.embers` |
| Some boards cannot be finished from their own floor, and can prove it. One of their cells holds the way | `sealed`, `shut` in seven games |
| A lost board is not over: the piece that beat you is a door. Win in there and it lets go | `wound`, `revive`, `engine.crack` |
| Inside a piece the light falls through its shape; every floor has its hour; a lamp, a hearth and a mine's lid bring their own air | `stage/window.js`, `stage/light.js` |
| All mazes are one: gates where the room outside has a passage, one red thread through every floor, and you can walk out and in | `games/maze.js`, `stage/maze3.js` |
| In the Aleph your own boards go by, and you can take one in your hand | `stage/aleph-hand.js` |
| A board that holds itself in every cell. Falling through is the move, climbing out takes it back | `mirror.js`, `#mirror-0` |
| The Atlas opens on a thread: every board you have been to, in the order you went | `map.js` |

## Checked on the merged version
| Check | Result |
|---|---|
| Rules of all 18 games (`test.mjs`) | ok; a hinted player wins at least 11 of 24 boards at full difficulty, 7 of 24 in tic-tac-toe |
| Boards that need their cells (`sealed-proof.mjs`) | proven, five games |
| Promises between floors (`floors.mjs long`) | 828 wins, longest chain 11, 646 stakes, 53 boards with no way from their own floor, 85 losses and 85 wins inside them: every promise kept |
| The board inside itself (`mirror.mjs 60`) | 60 runs, up to 16 deep, 111 reloads and crashes: the law holds |
| Ten laws, deep (`laws.mjs deep`) | all hold; about 192 000 checks |
| A hand in the Aleph (`aleph-test.mjs`) | all fine, 136 checks at 1000 x 800 on the final tree |
| Feel, with and without motion (`feel.mjs`) | all as it should be |
| Layout, 16 screens (`fit.mjs`) | 1024 looked at, 0 faults |
| Keyboard, grip, sandboxed frame, second thread, slices | all fine; 3000 boards cut in slices, 0 wrong |
| Lost boards as doors, desktop and phone (`door.mjs`) | all well |
| Walking through mazes (`maze-walk.mjs`), four ways | 8 of 8 each |
| Broken on purpose (`chaos.mjs`), seeds 21 to 24 | nothing wrong |
| Flights on a phone, processor four times slower, against the version before | the same within noise: frame p50 15.5 and 15.7 ms, p95 26.9 and 25.5 ms |

Run `feel`, `laws`, `mirror` and `floors` with `node --no-warnings --experimental-vm-modules`.

- On a machine loaded by other work, `maze-walk` with a drag, and once `aleph-test`, failed because the test's own hand was slower than 0.9 s; on a quieter one they pass.
- Two faults were in the tests: `fit` did not wait for the picture after a resize, and `aleph-test` looked at the Atlas's heading instead of the log.

## A rescue gives back the fight, never the win
Before, a lost board that came back was sometimes won on the spot and sometimes lost again at once. Now `status` is null after every rescue, and what comes back is about as good a fight as a fresh board.
`tools/fair.mjs` measures it with a simulated hand that wins about half of its fresh boards: it loses 300 boards of each game, gets them back, and plays on. In per cent, first a win in the cell that beat it, then a win in any other cell:

| Game | Won by the rescue itself, before | after | The same hand wins: fresh | rescued, not won already, before | rescued, after |
|---|---|---|---|---|---|
| Tic-tac-toe | 0, 25 | 0, 0 | 44 | 85, 92 | 50, 56 |
| Four in a row | 0, 12 | 0, 0 | 46 | 53, 66 | 41, 57 |
| Reversi | 2, 12 | 0, 0 | 55 | 40, 33 | 61, 55 |
| Mancala | 0, 11 | 0, 0 | 50 | 45, 48 | 61, 64 |
| Royal Game of Ur | 0, 4 | 0, 0 | 61 | 71, 81 | 73, 84 |
| Chess | 14, 2 | 0, 0 | 54 | 29, 31 | 43, 40 |
| 2048 | 0, 5 | 0, 0 | 51 | 26, 23 | 35, 37 |
| Tetris | 13, 13 | 0, 0 | 44 | 34, 34 | 43, 42 |
| Snake | 0, 1 | 0, 0 | 60 | 63, 57 | 69, 64 |
| Minesweeper | 0, 3 | 0, 0 | 51 | 72, 72 | 71, 70 |
| Peg solitaire | 51, 39 | 0, 0 | 58 | 83, 84 | 69, 70 |

- The limits in `fair.mjs` are mine, and two were loosened on the way: "over at once" may be 8 points above a fresh board (a board in the middle of a fight is sharper), and length is judged against half a fresh game, at most five moves. "Doomed" was added in return: a hand without careless moves may lose at once hardly more often than on a fresh board.
- With 2048 the hand that wins half is almost a random one, and for that hand a rescued board stays a little harder than a fresh one (12 to 16 points on four sets). More room does not change it. Without careless moves it wins practically every rescued board.
- Checked on four sets of 300 boards per game (seeds k, z, m and the default one). Ur, minesweeper, peg solitaire and mancala come back somewhat easier than fresh ones, up to 23 points.
- No person has been measured.

## Known, and left
- On a cube the light of the cell falls only as dapples. On a bright gold board the coals are hard to see.
- A great spool at the near gate of a maze is cut off flat on a phone.
- The thread of a board with a dozen falls is a tangle. With 900 boards it may drop a few frames just after opening.
- In the middle of a passage through the Aleph, your own boards going by cost 0.3 to 1 ms more a frame on a desktop. The second half of a catch takes 7 to 13 ms of script a frame, once 17.
- In the last seventh of a passage there is nothing of yours to catch. On a very slow machine with reduced motion, your boards can be missing from a passage right after a catch (1 of 24 at a sixth of the speed).
- Not tried: a real phone or tablet, Safari, a screen reader, the sound by ear.
