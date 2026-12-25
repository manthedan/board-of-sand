# Newcomers: more games for the labyrinth

Branch `experimental`. Eighteen games have shafts in the well and keep them. The newcomers live in the open labyrinth (two boards in five) and in the daily descent.
What makes a game fit here: it has cells, a win inside a cell has an obvious good effect on the board around it, it is over in twenty seconds to two minutes, it can be
read at 90 pixels, and it wants to be made of stone.

## The first twelve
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

## The rest of the net, for later rounds
- **Against somebody:** draughts (a win crowns the man), go to the first capture (a second stone at once), dots and boxes (a box that holds a board is taken from inside: the purest fit of all),
  backgammon, senet, hnefatafl, gomoku, five field kono, fox and geese, konane, dominoes, a sea battle (a win inside the sea says what lies there), mancala's cousins, tablut.
- **One quiet mind:** queens (one to each row, column and colour), slitherlink, masyu, tents and trees, nurikabe, hitori, futoshiki, kakuro, star battle, light and mirrors (a win sets the mirror right),
  a cart in a crowded yard (a win lifts the cart out), Klotski, pentominoes, tangram, the knight's tour, magic squares, a loop of dominoes, a marble in a tilting maze.
- **Words:** a ladder from sand to gold one letter at a time, a word search, a crossword of five by five, anagrams, a hidden saying to decipher.
- **Memory and luck:** pairs face down (a win turns two up), a tune to repeat, dice poker, a bluffing game with three cups.
- **On a clock:** a frog over a river, a paddle and a ball against somebody, falling rocks, a bird through gates, a marble run you build while it rolls.
- **Strange ones:** Conway's Life, whose cells are made of Life; a cellular garden you prune; the prisoner's dilemma against the board above; a game whose rules you find out by losing;
  a board that plays itself backwards.

## What a newcomer brings
Read `SPEC.md` (the contract, look, words) and `STAGE.md` (3D) first, then two or three finished modules near to yours in kind: `lights`, `nonogram`, `mines` (quiet puzzles),
`reversi`, `four`, `tictactoe` (somebody on the other side), `snake`, `tetris` (a clock, and pieces that move), `2048` (cells that glide and merge).

- `site/js/games/<id>.js`, about 12 to 28 KB. `against`, `cap`, `types`, `sign` where SPEC.md says so. `wound` and `revive` for every game that can be lost. `sealed` and `shut` only where they come naturally.
- Sculptures in the models file you were given (`site/js/stage/models-?.js`, exports `sculpt(pool)`), made in code: lathes, extrusions, boxes with real bevels, displaced and with baked `ao`. No baked data files. At most
  30 KB of source and 25 ms at run time for both games together. Prefix the names of your models with the id of the game. `g.solid` for hero pieces, carving (`g.carve`, `g.at`) for the rest.
- True words: `age` must be a fact you have checked. No trademarks: not in names, not in texts, not in the look.
- Text to read is large: 60 units at the least, on a phone the board is about 370 pixels wide. What a finger must hit is 90 units or more wherever possible.
- 3D is what people see; flat (`?flat`) is the fallback and the picture of far boards. Both must be beautiful.

Before you call it done, for each game:
1. `node tools/test.mjs <id>` passes. If it can be lost, `node tools/fair.mjs <id>` too.
2. `node --no-warnings --experimental-vm-modules tools/floors.mjs`, `tools/laws.mjs` and `tools/feel.mjs` hold (they take in every game that is there).
3. Looked at, hard, at least five rounds: `tools/sheet.mjs <id>` (flat, many sizes and tints), `tools/look.mjs <id>-8 shots/<id>-1.png 1200 900 1` and other floors, on a phone (`390 844 3`), nested among others
   (`mixed` worlds), won, lost, in the middle of a move. Compare with `chess-8`, `ur-8`, `cube-8`: it must hold its own beside them.
4. Played to the end by hand through the real page with taps and swipes alone, and with a keyboard alone (`tools/play.mjs`, `tools/deep.mjs`).
5. No errors in the console, no work while it rests (`tools/who.mjs <id>-8`), 60 frames a second in motion (`tools/pace.mjs`).
