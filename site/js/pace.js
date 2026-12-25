// How hard a board is dealt. A labyrinth says how hard a board should be, from 0 to 1, and means the same by it whatever game lies there: how long somebody who
// knows the rules, and is no master, needs until the board is won, with the tries that were lost counted in. That is 18 seconds at 0, 28 at .25 (where you come in),
// 44 at .5, 69 at .75 and 108 at 1. Every game has a hardness of its own, though, and what it does with it is very unlike: bricks of 1 are down in a
// minute, a cube of 1 takes ten. So this is the table that turns the one into the other. tools/effort.mjs measures it, and says which rows are off.
import { clamp, lerp } from './lib.js';

/** The time a board should take, in seconds. */
export const TIME = h => 18 * 6 ** h;
/** For each game its own hardness where the labyrinth says 0, .25, .5, .75 and 1. A game that is not here takes the number as it is. */
export const PACE = {
  2048: [.1, .25, .45, .7, .9], bricks: [.25, .5, .7, .9, 1], bridges: [.05, .3, .6, .85, 1], canals: [0, .15, .25, .5, .9],
  chess: [0, .1, .25, .5, .7], cube: [0, .1, .2, .25, .3], fifteen: [0, .1, .25, .5, .56], four: [0, .1, .35, .55, .65],
  gems: [0, .05, .35, .7, .9], hanoi: [0, .1, .25, .45, .6], hex: [0, .2, .45, .55, .7], kin: [0, .05, .11, .25, .55],
  lights: [0, .13, .25, .5, .6], mahjong: [0, .1, .3, .62, .9], mancala: [0, .1, .2, .3, .6], maze: [.25, .55, .7, .9, 1],
  mines: [0, .1, .2, .4, .7], morris: [0, .1, .25, .33, .45], nonogram: [0, .15, .4, .6, .75], patience: [0, .1, .2, .5, .75],
  pegs: [.15, .25, .35, .45, .53], reversi: [0, .1, .17, .42, .6], snake: [.05, .35, .6, .8, 1], sokoban: [.03, .2, .38, .55, .7],
  sudoku: [0, .2, .4, .48, .65], tetris: [.05, .15, .4, .6, .8], tictactoe: [.2, .7, .9, .95, 1], towers: [0, .05, .15, .5, .78],
  ur: [0, .1, .18, .3, .6], word: [0, .1, .2, .45, .8],
  babel: [0, .22, .5, .73, .9], beams: [.1, .4, .7, .95, 1], billiards: [0, .1, .3, .6, .95], boxes: [0, .2, .4, .75, .85],
  crossing: [0, .1, .3, .65, 1], draughts: [0, .07, .12, .3, .42], go: [.1, .15, .45, .75, .95], locusts: [.15, .25, .5, .8, 1], lyre: [0, .3, .5, .8, 1], palace: [0, .3, .7, .95, 1], pinball: [0, .05, .3, .65, 1],
  rally: [0, 0, .5, .8, .87], siege: [.1, .3, .7, .95, 1], stars: [0, .3, .65, .95, 1], tafl: [0, .1, .25, .4, .6], ziggurat: [0, .3, .65, .95, 1],
};
/** What a game is dealt with where the labyrinth asks for h. */
export function pace(id, h) {
  const row = PACE[id]; if (!row) return clamp(h); const x = clamp(h) * 4, i = Math.min(3, Math.floor(x)); return lerp(row[i], row[i + 1], x - i);
}
/** Where there is nothing but one game, somebody loves it: far out it goes on to where it is hardest. n: how many levels beyond the place where you come in. */
export function alone(id, n) { const h = pace(id, (n + 3) / 12); return h + (1 - h) * clamp((n - 9) / 24); }
