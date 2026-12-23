# The Board of Sand · The last dark lamp

## What it felt like

I finished the line, watched the gold run through the boards, and opened the Atlas to discover I’d won six games, including a game of chess I hadn’t played. On desktop I dutifully followed Hint around the lamps until it sent me back to a lamp I’d already pressed. On a 390 × 844 touch screen I fell through the pearl, saw the Aleph remember my 32, changed the lamps inside themselves and climbed back to find my change waiting for me. That made me curious enough to go into an enemy bishop, wind a red thread through a maze and come out to find the bishop gone. That one capture felt more mine than all six opening wins. I used GPU Chromium with simulated touch, didn’t test physical phones or listen to the mix, and didn’t finish all eighteen games.

## The biggest opportunity

Give me the pleasure of **setting up my own avalanche**. The opening shows me what a win can do on its way out. The most exciting moment available here is on the way in, when I know exactly which three things will happen if I can just win this little game. I want to walk away from an almost finished board on purpose, arrange something outside it, then come back for the last move. The first such puzzle is already in the game, exquisitely placed and almost perfectly concealed. I’d spend the next week making it possible to discover by playing.

## Six ideas, in order

### 1. The last dark lamp

After the full opening, tap the third lamp across the top, then the two middle lamps along the bottom. Only the upper left stays dark. Hold it. Play crosses down the middle, centre first, then top, then bottom. The last flame catches and the cube turns. I replayed this on touch all the way to floor seven. It even rhymes with the opening line of crosses.

There’s a catch. Ur flips lamp `c10` alone. I checked all 65,536 combinations of presses on the resulting board. **None wins.** A lone flip at either `c0` or `c10` restores solvability. The latter contains the Ur game you already won. In `games/lights.js`, when the solver finds no solution, `auto` offers a random tap. That’s what `engine.js` gives Hint.

Keep the impossible deal. Let Hint look for a single inner win that makes the rest solvable, prefer an accessible unplayed board, and lead me through the ordinary presses first. Then let the last wick smoke down into the tiny grid. “This one needs a flame from inside.” Small, 1–3 days. Risk of giving away the trick. First try just that sentence and a glint at upper left when Hint is asked. Watch whether people use depth unprompted on the next game.

### 2. Look through the stone

I press Fall in and slide a finger across the chessboard. Over a bishop its shadow comes apart, revealing a maze. Over my knight the shadow takes the shape of the piece it could become. Lift to enter, slide off to cancel. Now I’m weighing the difficulty of one game against the value of a move in another. Sometimes I’d take a pawn because I like the look of the game inside it.

In `main.js`, desktop hover names the occupant and child. Choosing a cell suppresses that message, and the useful gold sentence usually comes after entry. Reuse `stake` from `games/chess.js` and the existing small pictures. Middle, 3–5 days. Risk of stealing drags from the cube. Confine it to Fall in. First try the words alone above a moving finger and see whether players change targets before committing.

### 3. Let the thread take the bishop

When I reach the rosette, the spool keeps paying out. As the camera climbs, the red thread catches around the bishop’s foot. It pulls tight. The bishop falls to sand. A few red fibres stay in the empty square until the next move. I can tell you how I took that piece even with the captions covered.

Today `engine.js` knows both ends of this exchange in `cascade`. Pass the winning game and the last bend of its path to the existing `carry` and `locked` effects in `stage/stage.js`. Start with the cord in `games/maze.js` and the disappearing statue in `games/chess.js`. Middle, 4–7 days. The danger is promising 324 bespoke films. Give each inner game one material it can leave behind. Test one silent capture with a single red curve and the existing crumble.

### 4. One continuous labyrinth

I followed ten successive Labyrinth boards down from the lamps. I wanted to keep hold of the spool. In the all-maze world, let one passage narrow until its paving stones become the walls of the next maze. Keep dragging. The same thread pays out behind me at both scales. Reach the little centre and the thread pulls me through a locked gate upstairs. From there I can look back down at the knot I tied.

The all-cube world already makes a block and the cube inside it agree in space. Borrow its `pass` technique from `games/cube.js` for entrance direction and cord position. Use the key and door rules in `games/maze.js`. Large, 10–16 days. Arbitrary entrances could break generated puzzles. First hand-build two aligned rooms and one gate. See if someone crosses scales without reaching for Fall in.

### 5. What became of the other eight

I play inside two different 8s, then slide them together. The 16 has a fine seam. In the Aleph it opens like a locket and I see both games exactly as I left them. One is unfinished. For once I’m relieved to see a position I was losing.

In `games/2048.js` a merge already names the surviving and departing tile. Save a small, bounded record for pairs I actually visited. `world.js` can lose a valid route when a slot disappears. Show a portrait of the departed game using `stage/aleph-boards.js`, with no promise of a live doorway. Middle, 4–6 days. Risk of cluttering every stone with history. Try one split portrait during the existing line about the small numbers a number was made of. See if the player recognises both.

### 6. Leave the last move for someone

On the same phone I prepare the fifteen burning lamps, play two crosses and hand it to you. You see only “Finish the line.” You discover what I spent my afternoon arranging for you. The next time we pass the pearl it remembers which of us left the line open.

Let me tuck away one local position with its enclosing boards, then replay it in a separate world so my ordinary save stays safe. `world.js` already serialises touched boards. `main.js` has the opening and `stage/aleph-words.js` can tell a true story about a handoff if both players explicitly take part. Middle, 5–8 days. Risk of building a puzzle editor. Test by hiding the controls on the prepared position and physically passing the phone. Watch the giver’s face.

## One probably mad idea

Let me play by the light of the board above. In a dark maze the only illumination comes through the sixteen lamps overhead. I climb, change the pattern and descend to discover a wall casting a long shadow across a passage I missed. Eventually I recognise the maze in the shadows on the lamp tray. Try one fixed pair with sixteen painted pools of light and a readable floor even in darkness. I’d risk the confusion for the instant someone looks up to solve a problem under their feet.

## What I’d leave alone

Keep the first sentence, the silence of the pieces, the short return through the pearl and the freedom to climb away from anything. Keep the Aleph’s insistence on remembering things that really happened. I’d retire the Atlas claim that I’d won six boards after one tap. “Your first line reached Ur” tells me something stranger and more precise.
