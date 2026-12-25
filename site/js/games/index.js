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
import ziggurat from './ziggurat.js';
import babel from './babel.js';
import pinball from './pinball.js';
import billiards from './billiards.js';
import siege from './siege.js';
import rally from './rally.js';
import crossing from './crossing.js';
import palace from './palace.js';
import locusts from './locusts.js';
import stars from './stars.js';
import draughts from './draughts.js';
import tafl from './tafl.js';
import go from './go.js';
import boxes from './boxes.js';
import backgammon from './backgammon.js';
import fleet from './fleet.js';
import beams from './beams.js';
import lyre from './lyre.js';
import vessels from './vessels.js';
import caravan from './caravan.js';

// [game, how often it turns up]. Which of these lies at an address comes from the order and the numbers here: change neither, or every board there is moves somewhere else.
const LIST = [[ur, 1.3], [chess, 1.4], [cube, 1.4], [tetris, 1.4], [g2048, 1.2], [mancala, 1.1], [tictactoe, .7], [lights, .7], [snake, .9],
  [fifteen, 1], [mines, 1.1], [nonogram, .9], [reversi, 1.1], [four, 1], [pegs, .9], [hanoi, .8], [sokoban, 1.1], [maze, 1.1]];

/** Those that came later, round by round. Each round stands in for some of the boards there were and leaves the rest where they lay (World.pickType). A round that people have played in is closed: to add games, begin another. */
const NEW = [[[word, 1.1], [kin, .7], [sudoku, 1.1], [towers, 1], [canals, 1.1], [bridges, 1], [mahjong, 1.1], [patience, 1], [morris, 1], [hex, 1], [bricks, .9], [gems, 1]],
  [[ziggurat, 1], [babel, 1], [pinball, 1], [billiards, 1], [siege, 1], [rally, 1], [crossing, 1], [palace, 1], [locusts, 1], [stars, 1],
    [draughts, 1], [tafl, 1], [go, 1], [boxes, 1], [backgammon, 1], [fleet, 1], [beams, 1], [lyre, 1], [vessels, 1], [caravan, 1]]].map(l => l.filter(([g]) => g)).filter(l => l.length);      // what is not made yet is left out

const ALL = [...LIST, ...NEW.flat()];
export const GAMES = Object.fromEntries(ALL.map(([g]) => [g.id, g]));
export const WELL = well;      // a board, but not a game: it is in none of these lists
export const IDS = ALL.map(([g]) => g.id), OFTEN = ALL.map(([, w]) => w);
export const FIRST = LIST.map(([g]) => g.id), WEIGHTS = LIST.map(([, w]) => w);      // the eighteen that have a shaft in the well
/** share: how many of all boards the games of a round have taken over. salt: what sets its dice apart from those of the other rounds. */
export const ROUNDS = NEW.map((l, i) => ({ ids: l.map(([g]) => g.id), weights: l.map(([, w]) => w), share: [.4, .4][i], salt: i ? i + 1 : '' }));
/** What a game is called in an address, where that is not its id. */
export const PLACES = { tetris: 'stones', sokoban: 'storehouse' };
