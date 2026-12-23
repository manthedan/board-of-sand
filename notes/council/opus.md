# The Board of Sand: council report (Opus)

## 1. What it is like

One tap finishes a line, and for ten seconds six boards fall outward, each turning to gold. A superb opening. Then I landed on the board of lamps, tapped, asked for hints, tapped again, and got nowhere. **That first free board cannot be finished by tapping.** I checked all 65,536 combinations: none works. The opening's last move puts out one lamp and breaks it. Hint does not know, and points at random lamps; I followed it 60 times.

The Aleph won me back: thirteen seconds of boards streaming past, "I saw the 32 you made on floor one", then "Nothing has moved". That is the heart of the game. Then it sagged. Every board is beautiful, but I never needed to go in or out, and losing cost a tap.

## 2. The biggest opportunity

The labyrinth is endless to look at, but not yet to think about. Between floors runs one thin wire: a win makes one helpful move outside. Nothing flows inward, a loss sends nothing, and going in costs a whole game to earn one move. So a sensible player stays on one floor, and the infinity is scenery. It could be a game whose floors need each other: where you leave a board unfinished on purpose, go in because there is no other way, and plan five floors deep. Most of the parts already exist.

## 3. Ideas, strongest first

Sizes are guesses: small is 1 to 3 days, middle 4 to 8.

### 1. The fuse

**Scene.** You are in a small maze. In the list of boards around you, four beads glow like embers, and the gold line reads: "Win here, and four boards fall." The fifth is dark. You climb to it, a Tetris, clear rows until one is missing, and stop. The bead catches. You go back down, win the maze, and five floors go up in gold. You built that.

**Why here.** The falling chain is the best moment in the game, and today it is pure luck. Holding back a win to load a longer chain only makes sense where boards sit inside boards.

**In the code.** `world.js` (`isNear`) already lays chains and never tells anyone. Floors 25 to 35 are eleven boards in a row, each one win from done. I set it off by forcing a win on floor 24: eleven boards fell in 17 seconds, without a fault. Trying `boon()` on a copy tells whether a board is loaded (0.4 ms). Show it in `stake()` and `describe()` in `main.js`.

**Size and risk.** Small to show, middle to balance. Some games, such as Reversi, are hard to load on purpose, and free chains must become rarer.

**Cheapest test.** Print the chain length in the gold line. Watch whether anyone climbs to prepare a board.

### 2. No way on this floor

**Scene.** A fifteen puzzle, perfect except that 14 and 15 are swapped: the most famous impossible puzzle there is. A seal on the frame says "This cannot be finished from here." You slide tiles anyway. Then you understand, fall into the 14, and win the game of Ur inside. "The 14 flies home, and the rest fall into place."

**Why here.** Every puzzle has things its own moves can never change. Only a world with an inside can offer a second kind of move.

**In the code.** I tried exactly that board: one win solves it today, with that sentence. The broken lamp board is the same idea by accident. Win the tic-tac-toe in its top left lamp and it can be solved: three moves, then five taps. It could be the best lesson in the game, and nobody is told. It needs `lights.js` (`solve` already knows), `fifteen.js`, and hints that can say "go in here". Later: a cube with one twisted corner.

**Size and risk.** Small for two games, middle for six. Untold, it feels like a bug, as it does now.

**Cheapest test.** On the first board only, let Hint ring the top left lamp and say "Not from here. Go in." Do this in any case.

### 3. A lost board is a door

**Scene.** Their rook mates you. The stone cracks and sand runs out. But the rook itself is not cracked, and it glows: "Win in here, and it was never there." You fall in and win. The sand runs back up, the cracks close, and it is your move.

**Why here.** Elsewhere this would be an undo button. Here it is a place, and the piece that beat you is the way in.

**In the code.** Today a win inside a lost board does nothing (`cascade()` in `engine.js` stops at any finished board). I lost boards on purpose and applied the present boons: in eight of the eleven games that can be lost, all or nearly all came back to life. Tetris and Snake never did, Reversi rarely. Cracks and leaking sand are already in `sand.js`.

**Size and risk.** Small to middle. If you can always be saved, losing means nothing: allow it once per deal.

**Cheapest test.** Let wins count on lost boards in chess, tic-tac-toe and four in a row.

### 4. The inside knows where it is

**Scene.** You fall into a dark lamp. The hall is black, and your pointer is the only light on the minefield. In a lit lamp, a flame as tall as a house leans over the board, and every shadow moves. Inside their queen, the other side moves first and plays its best, but a win counts double.

**Why here.** You are *inside something*. Now a queen and an empty square hold the same sort of board, in another colour.

**In the code.** `deal()` in `world.js` passes only difficulty. Let a cell name one of four conditions (dark, flame, theirs, rosette), each working for all 18 games: four rules, not hundreds. `dusk` in `stage.js` already dims the hall.

**Size and risk.** Middle. Dark must stay readable, above all on a phone.

**Cheapest test.** Light only: dark lamps dark, lit lamps lit. No rules.

### 5. Catch one

**Scene.** In the Aleph, "I saw the chess game you left on floor nine", and there it comes, turning. You put your hand on it. Everything stops, the light drains away, and you are at that board. It is still your move.

**Why here.** The Aleph shows every place at once. Stepping out into one of them completes the thought, and leads back to what you left.

**In the code.** `aleph-boards.js` (`history`, `keep`) already carries up to eight of your own boards, four on a phone, with their addresses. `aleph.js` needs picking and a way out.

**Size and risk.** Middle. It could spoil the stillness. Never explain it; let people find it.

**Cheapest test.** A click on one of your own boards ends the passage at its address.

### 6. Gold you can see from far away

**Scene.** Weeks in, you climb twenty floors and look down. A hairline of gold runs through the stone, branching, thickest where you won most. It is you. You follow it home.

**Why here.** Only where boards nest can one line be both a map and a biography.

**In the code.** A won board is gold, but three floors out I could not find mine. Outer boards must keep their own count, because `serialize()` in `world.js` forgets beyond 900 boards. The gold is in `sand.js` and `stone.js`.

**Size and risk.** Middle. Gold must keep meaning "won", and must not clutter the board you are playing.

**Cheapest test.** Paint it on one picture. Does it move the owner?

## 4. The mad one: falling is the move

A board in which every cell holds *that same board*. You do not tap a lamp, you fall through it, and that is the press. You come out on the same board, changed, on every floor at once, and fall again. The way you fall is the solution. When it is right, all floors turn gold together, without end.

It is mad because it may only make people dizzy, and because such a board has no outside for the win to reach. I would still try it, because I did, with a few lines patched into the running page: six falls in a row worked, and in each lamp the same lamps burn, tiny and correct (pictures `z-lights-*.png`). It turns zooming into play, and the endless falling tone in `audio.js` seems made for it. Put it behind the Aleph, as a reward.

## 5. Leave alone, take away

**Leave alone**
- The stone and light, the one-tap opening, and the Aleph's sentences.
- The camera on rails.
- The absence of points, coins and daily tasks.
- The number of games: a new bond between floors adds more than a nineteenth.

**Take away**
- The lamp that goes *out* as a reward. On every 4 by 4 lamp board, one win inside makes it impossible to finish by tapping; on 5 by 5, about four times in five. `SPEC.md` says such moves must always help, and this one ends the opening.
- Some free chains, once people can build their own.

**What I did not manage**
- I heard no sound; I only read its code.
- I played by script and pictures, mostly following the game's own hints. On phone size I saw only the opening.
- I did not try the Atlas, reduced motion, the hosted page, or most games at high difficulty.
- I watched no other person play, so what players feel is my judgement.
