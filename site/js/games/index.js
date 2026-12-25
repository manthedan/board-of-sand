// The games of the labyrinth. To add one: write a module (see SPEC.md) and list it among the newcomers.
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
import word from './word.js';
import kin from './kin.js';
import sudoku from './sudoku.js';
import towers from './towers.js';
import canals from './canals.js';
import bridges from './bridges.js';
import mahjong from './mahjong.js';
import patience from './patience.js';
import morris from './morris.js';
import hex from './hex.js';
import bricks from './bricks.js';
import gems from './gems.js';

// [game, how often it turns up]. Which of these lies at an address comes from the order and the numbers here: change neither, or every board there is moves somewhere else.
const LIST = [[ur, 1.3], [chess, 1.4], [cube, 1.4], [tetris, 1.4], [g2048, 1.2], [mancala, 1.1], [tictactoe, .7], [lights, .7], [snake, .9],
  [fifteen, 1], [mines, 1.1], [nonogram, .9], [reversi, 1.1], [four, 1], [pegs, .9], [hanoi, .8], [sokoban, 1.1], [maze, 1.1]];

/** Those that came later. They stand in for some of the boards above and leave the rest where they were (World.pickType). */
const NEW = [[word, 1.1], [kin, .7], [sudoku, 1.1], [towers, 1], [canals, 1.1], [bridges, 1], [mahjong, 1.1], [patience, 1], [morris, 1], [hex, 1], [bricks, .9], [gems, 1]].filter(([g]) => g);

export const GAMES = Object.fromEntries([...LIST, ...NEW].map(([g]) => [g.id, g]));
export const WELL = well;      // a board, but not a game: it is in none of these lists
export const IDS = [...LIST, ...NEW].map(([g]) => g.id);
export const FIRST = LIST.map(([g]) => g.id), WEIGHTS = LIST.map(([, w]) => w);      // the eighteen that have a shaft in the well
export const LATER = NEW.map(([g]) => g.id), LATER_WEIGHTS = NEW.map(([, w]) => w);
export const SHARE = .4;      // of all boards: how many are newcomers
