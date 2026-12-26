# The Board of Sand: independent review

Folder:. The pictures are in its `shots/review/`. The folder was not a checkout of the project, so I exported `main` at commit 04efeef into it, without `notes/` or the history. `main.js`, `engine.js` and `world.js` on the public site are byte for byte the same.

I played for about 45 minutes of the 90 allowed. Most play was in WebKit (Safari's engine), drawn without a graphics card. Speed was measured in Chromium on an RTX 3090.

## 1. VERDICT

Yes, I would send it to a friend tonight, and I would tell them to watch the first fifteen seconds without touching anything after the first click. It is what the owner asked for: a win inside a cell really is a move on the board around it, and the camera makes you believe it. The looks are far beyond what a browser game normally offers. I would come back tomorrow for the well and the daily shaft, less for the endless labyrinth itself, where many outer boards are dealt almost finished. Two small bugs hit the two worst places: the gesture the title teaches fails about half the time in Safari's engine, and the Aleph, the emotional centre, says "I saw the undefined you left on floor eleven".

## 2. MARKS

| | Mark | Why |
|---|---|---|
| First minutes | 9 | One click, six boards fall, the title forms in sand. Nothing to read first. |
| Clarity | 7 | Every board states its rule and its stake. The hold gesture, the pearl and the ziggurat's controls let it down. |
| The games in themselves | 7 | Real rules, fair opponents, hints everywhere. Most boards are over in a minute, and a few are chores. |
| The world and its recursion | 9 | The best working version of this idea I know of. Losing, rescue and self-containing boards all follow from one rule. |
| Reasons to go on | 8 | The well (18 tablets, lamps, gifts) and one shaft a day are strong. Climbing outwards has no aim of its own. |
| Looks | 9 | Many frames do pass for film stills. |
| Motion and feel | 9 | Flights, cascades and the tablet coming up through the boards are superb. |
| Phone | 7 | The layout is excellent. The broken hold costs a point; no real phone was tested. |
| Access | 7 | Keyboard, reduced motion and a 2D version all work. The spoken cell label goes stale after a move. |
| Speed | 8 | Locked at 60 frames a second and 5.2 MB, but only proven on a very strong card. |
| Code | 7 | Careful, documented, heavily tested. Also very dense, with facts about each game scattered over several files. |
| Whole | 8 | Beside the best indie games. The first three fixes would bring it close to 9. |

## 3. AS A NEWCOMER

**Desktop, 1440x900.** After about 6 seconds a glowing tic-tac-toe appears with "Finish the line." One click, and it crumbles to gold. The camera pulls out through 2048, falling stones, the cube, chess, Ur and lamps, each finished by the one before. Then the title stands there in sand. **This is where I was most taken** (n10.png to n17.png).

Next came a board of oil lamps. Six clicks solved it, four more boards fell, and I stood before a ziggurat. There I tried what the title had taught me, "Hold a cell to fall into it". Nothing happened, on this board or the next. **This is where I was most lost.** The buttons "Climb out" and "Fall in" saved me.

After that it opened up:
- I fell into a chess square, won in 11 seconds, and a pawn of mine appeared on e6 of the outer board, giving check (w3.png).
- In the well I lost a tic-tac-toe and a lamp went out. I won a 2048 inside one of the enemy's circles, and both the board and the lamp came back (v5.png, x2.png).
- Two floors later the gold tablet rose through every board I had won.

**Phone, 390x844.** The same opening works. Text sits on top, the board in the middle, large buttons at the bottom, and nothing overlaps. Holding a cell failed three times out of three. "Fall in" then framed every cell and said "Choose a cell to fall into", which is perfectly clear. The month as a tray of little boards, one per day, is a lovely thing to find (t3.png).

**Most bored:** turning channels in Canals, about 50 taps for one board.

## 4. WHAT IS WRONG

### Defects

1. **Hold-to-fall fails about half the time in Safari's engine.**
   - *Reproduce:* `/site/index.html#mixed-6` in WebKit, either size. Hold a lamp for two seconds.
   - *Result:* 6 of 10 holds failed in my last run. The board neither opens nor takes the tap. In Chromium 8 of 8 worked, at both sizes.
   - *Cause:* `hold()` starts with the goal at 0 (`site/js/main.js:423-434`). WebKit's clock moves in whole milliseconds, so the goal is often still exactly 0 on the next frame. `site/js/engine.js:504` then takes the camera as arrived and throws the hold away. When I gave the page a finer clock, 10 of 10 worked.
   - *Sure:* seen in play, cause proven. iPhones use this engine. Firefox may have it too (guess).

2. **The Aleph says "undefined".**
   - *Reproduce:* in a fresh browser open `#mixed2-11` (Patience), press Play, make one move, open `#mixed2-6`, and fall into the lamp with the pearl.
   - *Result:* "I saw the undefined you left on floor eleven. It had kept your place." It came on the first try.
   - *Cause:* the list of names at `site/js/stage/aleph-words.js:67` knows 18 of the 50 games. The other 32 print "undefined" when left, lost or won. The label for catching a board there (`aleph-hand.js:131`) uses the same list. For those 32 games the lines about rescued and unlocked boards are silently dropped.
   - *How often:* in a simulation with ten random boards behind you, 87% of passages contained it.
   - *Sure:* seen in play. undefined-clean.png

3. **The label of a cell is wrong after you play on it.**
   - *Reproduce:* `#lights-41`, press Tab, Right, Enter.
   - *Result:* the lamp goes dark and the label still says "A lit lamp". It is the same with mouse and finger. For someone using a screen reader this label is the only news of their own move, and it is false.
   - *Cause:* `hoverAt` (`main.js:483`) refreshes the label only when the pointer reaches another cell, and the `change` hook (`main.js:259`) does not refresh it at all.
   - *Sure:* seen in play and read in code. kb2.png

4. **The title promises the hold on every board, but ten games take the finger for themselves.** They are pinball, ziggurat, rally, babel, boxes, crossing, locusts, lyre, palace and stars (`press: true` in each file). The ziggurat is the first new board after the lamps, so the gesture fails exactly when it is first tried. *Sure:* failure seen on the ziggurat, the list read in code.

5. **The ziggurat never says how to move.** Its rule is "Run and jump up the terraces" (`site/js/games/ziggurat.js:190`), with no word about keys or fingers. Bricks, rally, pinball and the boat all name theirs. *Sure:* seen in play. zh.png

6. **Words run over the burning rim on desktop.** At 1440x900, on any board that is about to fall, the ends of the rule and the gold line lie on moving fire. *Reproduce:* `#mixed2-6` or `#mixed2-7`. *Sure:* seen in play. rim-text2.png, rim-text.png

7. **Gifts flash by after a rescue.** When a win inside a lost board also lays out three gifts, the panel shows for about half a second before the camera leaves. They are still there later, but it reads like something missed. *Sure:* seen once. x0.png

8. **Some surroundings turn into a blank slab.** At `#mixed-42` the lower half behind the board is one flat, pale surface with a hard edge: the wall of a labyrinth two boards out, seen from too close. *Sure:* seen in play. d1.png

### Matters of taste

9. **The best scene is behind an unexplained marble.** Nothing tells you what the pearl is until you hover over it. On a phone you may never learn.
10. **Many outer boards are nearly won when you arrive.** It makes cascades possible (`world.js:85`), but climbing can feel like collecting presents. The cube is also three of the first ten floors.
11. **King, queen and bishop are hard to tell apart on a phone.** They are beautiful figures, but you must know the headgear. king-queen.png
12. **Channels in Canals turn one way only,** so a wrong turn costs three more taps.

## 5. MY GAMES

Times are from boards I finished by following hints, or with a small script that had a human-like delay. A person thinking for themselves will take longer.

| Game | Mark | Minutes | Best or worst thing |
|---|---|---|---|
| tictactoe | 4 | 0.1–0.3 | Trivial alone, ideal as the unit of this world. The cracks when you lose are superb. |
| four | 4 | 0.4 | A fair opponent. I lost one of two while following hints. |
| 2048 | 4 | 0.7 | A small goal on the frame makes it a real short game. |
| pinball | 5 | 1.2 | Gorgeous, and a ball lost early comes back. |
| ziggurat | 4 | 0.2–1 | Proper platform-game craft, but it does not name its controls. |
| backgammon | 3 | 0.3–1 | Handsome and clear. Dice decide a lot in so short a game. |
| chess | 4 | 0.2–0.5 | Endgames that finish. The pieces are hard to tell apart when small. |
| maze | 4 | 0.3 | Keys, doors and a real thread lying behind you. |
| patience | 4 | 0.8 | Smooth, quick and readable. |
| kin | 4 | 1–2 (estimate) | Good word families, for example words without vowels. English only. |
| rally | 5 | 0.6–0.8 | Exciting at once. |
| bricks | 4 | 0.9 | Solid, fair and good-looking. |
| canals | 2 | 0.9 | About 50 taps with little thought. |
| mancala | 4 | 0.3 | The seeds are a pleasure to watch. |
| bridges | 4 | 0.3 | Clean logic and lovely water. |
| draughts | 4 | 0.4–0.7 | A small, sharp version. |

The project's own fairness tool, run on eight of these, gave a careless player about half of the fresh boards. A careful one won 90% or more, except in backgammon (68%) and tic-tac-toe (60%).

## 6. WHAT IS TRULY GOOD

1. **The opening cascade.** It explains the whole idea without explaining it.
2. **The promise on every board,** in the words of the game around it: "Win here, and a pawn of yours appears on this square." It then happens.
3. **Losing leads inwards.** A lost board can be won back inside the cell that beat you. This is the best design idea here.
4. **The well:** lamps, gifts, and a tablet you carry up through your own victories.
5. **The Aleph.** Hundreds of boards around a light, and lines like "I saw a lost game of tic-tac-toe get up again, because of a game of 2048 inside a circle", which was true (a5.png).
6. **The care for the hand.** Tapping a tall piece's head picks that piece, and in the code early presses are kept until the camera lands.

## 7. WHAT TO DO NEXT

1. **Fix defects 1 to 3.** They are a few lines each and do the most damage. Check with ten holds in WebKit before and after, and one passage through the pearl after touching each of the 50 games.
2. **Make a missing game impossible.** Move each game's short name and similar facts into its own file, and add a test that builds every sentence for every game and fails on "undefined". Small to medium. Try the test first: it should fail for 32 games today. Fifty games are enough, so stop adding more.
3. **Lead people to the pearl.** One line the first time it is in sight, or a short pull of the camera, would do. Small. To find out if it matters, watch five strangers for fifteen minutes on their own phones and count who reaches the Aleph and who reaches the well.
4. **Give the way out some weight.** After the first cascade, deal fewer finished boards, and now and then a large one worth ten minutes. Medium. Change the pattern in `world.js` in a private copy first and see whether two players climb further or stop sooner.
5. **Test on an old iPhone and a mid-range Android.** The scene is redrawn every frame until 90 seconds after the last touch, so heat and battery are the open question. An afternoon, if the phones are at hand.

**Cut or trim:** the line about the well and its two buttons on every floor once they have been used, and the one-way turning in Canals.

## 8. WHAT I DID NOT LOOK AT

- Real phones, Firefox, and a real screen reader.
- Sound by ear. From the code, everything is made at run time: plucked strings in an ancient tuning, and an endless glide for the zoom.
- The 34 games that are not mine, beyond passing through some.
- The deeper well: later tablets, the bottomless shaft and the ending. I brought one tablet home and played one floor of today's shaft.
- The board inside itself as its own world, the sharing server (not in use), offline play and very long sessions.
- Swipes and two-finger play in the action games on a touch screen.
- Phone shadows look grainy in my pictures (t1c.png). I cannot say whether a real phone shows that.
- Most of the drawing code. I read the input, camera, saving, world and Aleph text closely, and the rest only in part.

I changed nothing under `site/`, uploaded nothing, and closed every browser I started.
