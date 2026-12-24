// The games of the labyrinth. To add one: write a module (see SPEC.md) and list it here.
import ur from './ur.js';
import chess from './chess.js';
import cube from './cube.js';
import tetris from './tetris.js';
import g2048 from './2048.js';
import mancala from './mancala.js';
import tictactoe from './tictactoe.js';
import lights from './lights.js';
import snake from './snake.js';
import fifteen from './fifteen.js';
import mines from './mines.js';
import nonogram from './nonogram.js';
import reversi from './reversi.js';
import four from './four.js';
import pegs from './pegs.js';
import hanoi from './hanoi.js';
import sokoban from './sokoban.js';
import maze from './maze.js';
import well from './well.js';

// [game, how often it turns up]
const LIST = [[ur, 1.3], [chess, 1.4], [cube, 1.4], [tetris, 1.4], [g2048, 1.2], [mancala, 1.1], [tictactoe, .7], [lights, .7], [snake, .9],
  [fifteen, 1], [mines, 1.1], [nonogram, .9], [reversi, 1.1], [four, 1], [pegs, .9], [hanoi, .8], [sokoban, 1.1], [maze, 1.1]];

export const GAMES = Object.fromEntries(LIST.map(([g]) => [g.id, g]));
export const WELL = well;      // a board, but not a game: it is in none of these lists
export const IDS = LIST.map(([g]) => g.id);
export const WEIGHTS = LIST.map(([, w]) => w);
