// Somebody who has been here for a while: a save with boards of many games, played by the games' own hands. Always the same one.
//   node tools/aleph-mem.mjs [n]      prints it, n: how often they have been through the Aleph (0)
import { World } from '../site/js/world.js'; import { GAMES } from '../site/js/games/index.js'; import { palette, M } from '../site/js/lib.js'; import { fileURLToPath } from 'node:url';
export const INTRO = ['tictactoe', '2048', 'tetris', 'cube', 'chess', 'ur'];
export const make = (law = 'mixed', saved = {}) => new World({ seed: 'ur', law, intro: law === 'mixed' ? INTRO : ['', ''], landing: law === 'mixed' ? 'lights' : null, saved });
const T0 = 1766400000000;
/** Play a board for some moves, or to its end. */
function play(w, addr, moves, t) {
  const c = w.core(addr), ctx = () => ({ rng: w.rng(c), v: c.v, now: 0, level: c.level, sound() {}, say() {} });
  for (let i = 0; i < moves && !c.over; i++) { const a = c.game.auto(c.s, ctx().rng); if (!a) break; c.game.act(c.s, a, ctx()); c.n++; for (let k = 0; k < 60 && !c.game.status(c.s) && c.game.pending?.(c.s); k++) { c.game.step(c.s, ctx()); c.n++; } c.over = c.game.status(c.s); }
  c.touched = true; c.ver++; c.t = T0 + t * 60000; return c;
}
/** The first board of this game in a cell of one of these boards. */
function find(w, type, from, not) { for (const a of from) { const c = w.core(a); for (const k of c.game.slots(c.s, palette(M.lapis), {})) { if (k.hide || w.loopAt(c, k.id)) continue; const b = w.childAddr(c, k.id); if (b.includes('-') && !not.has(b) && w.typeOf(b) === type) return b; } } return null; }
/** types: [[game, moves], ...] instead of the usual ones; fewer than none: lost after so many. */
export function rich({ n = 0, boards = 8, other = true, deeds = true, seen = [], types } = {}) {
  const w = make(), used = new Set(), out = { law: 'mixed', worlds: {}, wins: {}, sound: true, begun: true, aleph: { n, seen } }; let t = 0;
  for (const [type, moves] of types || [['chess', 24], ['2048', 40], ['ur', 9], ['maze', 400], ['reversi', 12], ['tetris', 30], ['mancala', 5], ['four', 8], ['snake', 25], ['cube', 4]].slice(0, boards)) { const a = find(w, type, ['7', '8', '9', '10'], used); if (!a) continue; used.add(a); const c = play(w, a, Math.abs(moves), ++t); if (moves < 0) c.over = 'lost'; if (c.over === 'won') out.wins[type] = 1; }
  out.worlds.mixed = { at: '6', boards: w.serialize() };
  if (other) { const p = make('pegs'); play(p, p.childAddr(p.core('3'), p.core('3').game.slots(p.core('3').s, palette(M.lapis), {}).filter(k => !k.hide)[4].id), 6, 99); out.worlds.pegs = { at: '3', boards: p.serialize() }; }
  if (deeds) out.deeds = { chain: 5, back: { game: 'chess', cell: 'the enemy queen', by: 'maze' }, key: { game: 'fifteen', cell: 'the 14', by: 'ur' }, mirror: 2 };
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(rich({ n: +process.argv[2] || 0 })));
