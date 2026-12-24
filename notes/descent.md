# The descent: what was built, and how it was checked (2026-12-24)

The labyrinth had no destination. Now it has one place with a bottom: a well with eighteen shafts, one for each game. How it works is in `SPEC.md`, "The descent"; how it is drawn is in `STAGE.md`, "Added with the well".

| What a player finds | Where |
|---|---|
| "Go to the well": a board of shafts in one cell of the first open board | `descent.js`, `games/well.js`, `main.js` |
| A tablet under the lowest floor, and the way back up with it, through boards that must be won | `next` in `descent.js`, `cascade` in `engine.js` |
| Lamps that light the shaft; each lost board puts one out until it is won back from inside. In the dark the descent ends | `lit`, `stage/burden.js`, `FIRE.torch` |
| Three gifts on a board you win yourself; the cell you fall through is the one you take | `GIFTS`, `offers`, `signs.js` |
| Deeper and harder shafts, and fewer lamps, as more tablets come home | `floors`, `hard`, `lamps` |
| The eighteenth tablet wins the well, and that win rises through eighteen boards | `flood`, `pour`, `finale()` |

## Checked
| Check | Result |
|---|---|
| Whole descents under the rules, with reloads, crashes, two windows and a full memory (`descent.mjs long`) | all is well |
| A visitor in Chrome, five ways: keys, finger, less motion, flat, flat by finger (`well.mjs`) | all fine |
| The older laws of the labyrinth (`laws`, `floors`, `mirror`, `feel`, `sealed-proof`, `test`, `fair`) | all pass |
| The older browser checks | `interrupt`, `door` (desktop and phone), `grip`, `fit` (1024 screens, 0 faults), `keys`, `aleph-test`, `pictures`, `chaos` seeds 11 and 12 flat: all fine |
| Broken on purpose, inside the well (`chaos.mjs 240 <seed> well`) | seeds 24, 25, 26 and 27 flat: nothing wrong in 528 acts, among them about 114 boards won and 38 lost out of hand, 56 wounds, 86 gifts, down to floor 6, with storage full or forbidden, reloads, no network and no graphics |
| A labyrinth played in the version before, opened in this one | 3 of 3: every board is still there, and the well takes a cell nobody has played in |
| The last climb, frame times | desktop 1440 x 900: middle 17 ms, p95 20, worst 48. Phone size, processor four times slower: middle 17 ms, p95 28, worst 154, once, at the start |
| Boards that can be finished by legal steps for the last climb | 1080 of 1080, slowest 114 ms |

## How hard is it
`tools/odds.mjs`: 120 descents for each number. The hand plays like the hint does, and one move in so many is random.

| Tablets already home | Lamps | 6 % random | 15 % | 30 % |
|---|---|---|---|---|
| 5 | 3 | 100 % | 100 % | 100 % |
| 6 | 2 | 100 % | 100 % | 99 % |
| 11 | 2 | 100 % | 100 % | 98 % |
| 12 | 1 | 99 % | 97 % | 93 % |
| 17 | 1 | 99 % | 94 % | 91 % |

The first descent is about 3 boards and 24 moves; the last ones 7 to 11 boards and 120 to 170 moves.

- This hand is very good at the puzzles, so people will lose more often than these numbers say. How much more is not known: no person has played a descent yet.
- If it is too easy or too hard, `lamps(T)`, `floors(T)` and `hard()` in `descent.js` are the three things to turn, and `odds.mjs` shows what it does.

## A fault worth remembering
While this was being built, "Fall in" froze the picture on every board outside the well, because the well answered for boards that were not its own. All the new checks passed: they never left the well. `keys.mjs`, an old one, found it. `descent.mjs outside` now asks every method of the well about boards that are not in it.

## Not tried
A real phone or tablet, Safari, a screen reader, the sounds by ear.
