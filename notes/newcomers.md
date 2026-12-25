# Newcomers: more games for the labyrinth

Eighteen games have shafts in the well and keep them. The newcomers live in the open labyrinth (every round takes over two boards in five of what was there before) and in the daily descent.
What makes a game fit here: it has cells, a win inside a cell has an obvious good effect on the board around it, it is over in twenty seconds to two minutes, it can be
read at 90 pixels, and it wants to be made of stone.

## The first twelve (round 1, public)
| id | name | what you do | what a win inside does |
|---|---|---|---|
| word | The word | find the five letters in five tries | the letter that belongs in this column shows itself |
| kin | Kin | sixteen words, four families of four | the word is led to its family |
| sudoku | Sudoku | every number once in each row, column and box | the right number stands in the cell |
| towers | Towers | raise towers so that each edge sees as many as its number says | the tower takes its true height |
| canals | Canals | turn the channels until water reaches every field | the channel turns right and stays |
| bridges | Bridges | join the islands, each with as many bridges as its number | all bridges of the island are built |
| mahjong | Mahjong | take away pairs that lie free | the tile and its twin go, wherever they lie |
| patience | Patience | take the card one higher or one lower | the card goes, whatever it is |
| morris | Nine men's morris | three in a line takes one of theirs | their man goes, or yours stands there |
| hex | Hex | join your two sides before they join theirs | the cell is yours |
| bricks | Bricks | keep the ball in play until the wall is gone | the brick bursts and takes its neighbours along |
| gems | Gems | swap two neighbours, three in a row burst | the gem bursts with its whole row and column |

## The next twenty (round 2, public)
Built two by two, each pair with one models file. The round is closed: its list and weights never change again, or old links would lead to other boards (`tools/rounds.mjs`). More games make a round of their own.

| models | id | name | what you do | what a win inside does |
|---|---|---|---|---|
| j | ziggurat | The ziggurat | run and jump over terraces, gaps and scorpions to the door at the top | the block gives what it hides, or becomes a bridge |
| j | babel | Babel | let the swinging storey go at the right moment, what hangs over breaks off | the storey sits square, and the tower is as wide as it was |
| k | pinball | Pinball | two flippers, one ball, light every lamp on the table | the target is hit and stays lit, with its neighbours |
| k | billiards | Billiards | pot every ball with a few shots | the ball rolls into the nearest pocket |
| l | siege | The siege | a catapult against a wall of blocks that really fall | the block crumbles, and what stood on it comes down |
| l | rally | Rally | a paddle on each side, a ball, five gates to break | their gate falls, or yours is whole again |
| m | crossing | The crossing | over the road of carts and the river of reed boats, home to five niches | the lane stands still for you |
| m | palace | The palace at night | light every lamp of the palace while demons walk its halls | light spreads from that room, and what walks there flees |
| n | locusts | Locusts | keep the swarm out of the barley | the locust and all beside it fall |
| n | stars | The boat of the stars | a small boat among rocks that break | the rock goes to dust, all its pieces too |
| o | draughts | Draughts | jump over their men | your man is crowned, or theirs is gone |
| o | tafl | Tafl | bring the king to a corner, or stop him | the piece that hems you in is gone |
| p | go | First capture | surround one stone before they surround one of yours | the point is yours, and lies safe |
| p | boxes | Dots and boxes | draw a line; whoever closes a box has it and draws again | the box is yours |
| q | backgammon | Backgammon | run your men home and off the board | the man goes home, or theirs goes to the bar |
| q | fleet | The fleet | find their ships before they find yours | what lies there is hit, and the whole ship shows |
| r | beams | The beam | turn the mirrors until the light reaches every eye | the mirror turns the right way and stays |
| r | lyre | The lyre | hear the tune, play it back | the string plays its own next notes |
| s | vessels | The vessels | pour until every jar holds one colour | the jar sorts itself |
| s | caravan | The caravan | slide the carts until yours can leave the yard | the cart is lifted out |

Rules of a game belong to nobody, but its looks and its name can. Several of these have a famous ancestor in the arcades: take the idea, and nothing that you could see on its screen. No mouth that eats dots, no four ghosts in
four colours, no frog, no rows of pixel invaders, no plumber, no blocks with a question mark, no green pipes. Everything here is Mesopotamia, carved in stone. Nor may a rule text or a comment name such a game.

## What the first twelve taught
- **The first meeting must be smooth.** `tools/first.mjs <id>` opens a page, flies to your game and says which frames came late. Every shape and every paint of yours has to be ready in `sculpt`: whoever makes a paint of their
  own (`pool.model(...)` with a material, `pool.apart`) calls `pool.brew?.()` after it. Letters are cut when they are first needed: few sizes, short words. Aim: no frame over 50 ms, at most two over 20.
- **A thing that burns, bursts or vanishes needs an end.** `live` must become false again, or the board never rests (`tools/who.mjs`).
- **Everything a player has to know stands on the board itself**, large. Do not count on the sentence under it: people do not read it.
- **A wound must be a cell one can see on a lost board**, and `revive` through any other cell must help as well.
- **The number of colours**: `M` has few. Two sides, or two kinds, differ in shape as well as in colour.
- **Weight**: at start all games are loaded and all models cut. Two games together: 60 KB of source, 30 KB of models, 25 ms.

## The rest of the net, for later rounds
- **Against somebody:** senet, gomoku, five field kono, fox and geese, konane, dominoes, mancala's cousins.
- **One quiet mind:** queens (one to each row, column and colour), slitherlink, masyu, tents and trees, nurikabe, hitori, futoshiki, kakuro, star battle, Klotski, pentominoes, tangram, the knight's tour, magic squares, a loop of dominoes, a marble in a tilting maze.
- **Words:** a ladder from sand to gold one letter at a time, a word search, a crossword of five by five, anagrams, a hidden saying to decipher.
- **Memory and luck:** pairs face down (a win turns two up), dice poker, a bluffing game with three cups.
- **On a clock:** a bird through gates, a marble run you build while it rolls.
- **Strange ones:** Conway's Life, whose cells are made of Life; a cellular garden you prune; the prisoner's dilemma against the board above; a game whose rules you find out by losing;
  a board that plays itself backwards.

## What a newcomer brings
Read `SPEC.md` (the contract, look, words) and `STAGE.md` (3D) first, then two or three finished modules near to yours in kind: `lights`, `nonogram`, `mines` (quiet puzzles),
`reversi`, `four`, `morris`, `tictactoe` (somebody on the other side), `snake`, `tetris`, `bricks` (a clock, and pieces that move), `2048`, `gems` (cells that glide and merge).

- `site/js/games/<id>.js`, about 12 to 28 KB. `against`, `cap`, `types`, `sign` where SPEC.md says so. `wound` and `revive` for every game that can be lost. `sealed` and `shut` only where they come naturally.
- Sculptures in the models file you were given (`site/js/stage/models-?.js`, exports `sculpt(pool)`), made in code: lathes, extrusions, boxes with real bevels, displaced and with baked `ao`. No baked data files. At most
  30 KB of source and 25 ms at run time for both games together. Prefix the names of your models with the id of the game. `g.solid` for hero pieces, carving (`g.carve`, `g.at`) for the rest.
- True words: `age` must be a fact you have checked. No trademarks: not in names, not in texts, not in the look.
- Text to read is large: 60 units at the least, on a phone the board is about 370 pixels wide. What a finger must hit is 90 units or more wherever possible.
- 3D is what people see; flat (`?flat`) is the fallback and the picture of far boards. Both must be beautiful.

Before you call it done, for each game:
1. `node tools/test.mjs <id>` passes. If it can be lost, `node tools/fair.mjs <id>` too.
2. `node --no-warnings --experimental-vm-modules tools/floors.mjs`, `tools/laws.mjs` and `tools/feel.mjs` hold (they take in every game that is there).
3. `node tools/names.mjs` and `node tools/fit.mjs` with your game among the others: no two cells of one name where a name matters, words and board inside the window.
4. Looked at, hard, at least five rounds: `tools/sheet.mjs <id>` (flat, many sizes and tints), `tools/look.mjs <id>-8 shots/<id>-1.png 1200 900 1` and other floors, on a phone (`390 844 3`), nested among others
   (`mixed` worlds), won, lost, in the middle of a move. Compare with `chess-8`, `ur-8`, `cube-8`: it must hold its own beside them.
5. Played to the end by hand through the real page with taps and swipes alone, and with a keyboard alone (`tools/play.mjs`, `tools/deep.mjs`).
6. Games that feel a finger as long as it is down (`press` in SPEC.md): played on a phone's screen (390 844) with one thumb and with two, by pretended fingers through the page, not only by calling `act`.
7. `tools/first.mjs <id>` is smooth.
8. No errors in the console, no work while it rests (`tools/who.mjs <id>-8`), 60 frames a second in motion (`tools/pace.mjs`).
