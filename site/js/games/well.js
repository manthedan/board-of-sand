// The well. Not a game of its own: a board whose cells are shafts, one for each game, and a middle one without a bottom. What can be done in it
// is in descent.js; here is how it looks, and what it remembers. Its rings step down, and as in the ground, what lies deeper is older.
import { tray, disc, ring, mix, shade, tile, M } from '../lib.js';
import { sign } from '../signs.js';

const OUTER = ['fifteen', 'hanoi', 'reversi', 'four', 'cube', 'snake', 'sokoban', 'mines', 'tetris', 'nonogram', 'lights', '2048'], INNER = ['ur', 'tictactoe', 'maze', 'chess', 'mancala', 'pegs'];
const DYE = [M.lapis, M.carnelian, M.malachite, M.amethyst, M.turquoise, M.jasper];
/** How high the three rings lie, and how thick their stones are, in thousandths of the board. */
const HIGH = [250, 126, 14], THICK = 26;
const TAU = Math.PI * 2;
const place = (deg, r, s) => { let t = deg % 90; if (t > 45) t -= 90; const a = t * Math.PI / 180, w = deg * Math.PI / 180, k = s / 1000, c = Math.cos(a) * k, n = Math.sin(a) * k, x = 500 + Math.sin(w) * r, y = 500 - Math.cos(w) * r; return [c, n, -n, c, x - (c - n) * 500, y - (n + c) * 500]; };
const CELLS = [
  ...OUTER.map((id, i) => ({ id: /^\d/.test(id) ? 'g' + id : id, game: id, floor: 0, m: place(i * 30, 392, 148), tint: DYE[i % 6] })),
  ...INNER.map((id, i) => ({ id, game: id, floor: 1, m: place(i * 60, 217, 138), tint: DYE[(i + 3) % 6] })),
  { id: 'deep', game: 'deep', floor: 2, m: place(0, 0, 176), tint: M.slate },
];
const ALL = CELLS.length - 1;
/** A ring of stone, r0 to r1. */
const band = (g, r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(500, 500, r1, 0, TAU); if (r0) { g.moveTo(500 + r0, 500); g.arc(500, 500, r0, 0, TAU, true); } g.fill('evenodd'); };

export default {
  id: 'well', name: 'The well', age: '', relief: { inset: .92 }, noTween: true, ambient: false,
  rule: 'Under each shaft lies a tablet. Win your way down to it, and it comes up through every board you have won.',
  boonRule: '', cells: CELLS,
  init: () => ({ tablets: {}, runs: {}, tries: {}, deep: 0 }),
  heal(s) { const o = { ...this.init(), ...s }; for (const k of ['tablets', 'runs', 'tries']) if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o.deep = +o.deep || 0; return o; },
  slots() { return CELLS.map(c => ({ id: c.id, m: c.m, x: 0, y: 0, s: 148, tint: c.tint, dim: .001, label: c.game === 'deep' ? 'the shaft without a bottom' : 'a shaft' })); },
  base(g, s, pal) {
    tray(g, pal); const stone = mix(M.slate, M.bitumen, .56);
    if (g.carve) {
      g.at(0, HIGH[0] + 44); band(g, 478, 494, shade(stone, .05)); g.at(0, HIGH[0]); band(g, 306, 480, stone); g.at(0, HIGH[1]); band(g, 138, 308, shade(stone, -.03)); g.at(0, HIGH[2]); band(g, 0, 140, shade(stone, -.06)); g.at();
      return;
    }
    band(g, 306, 490, stone); band(g, 138, 306, shade(stone, -.045)); band(g, 0, 138, shade(stone, -.09));
    for (const r of [490, 306, 138]) ring(g, 500, 500, r, 5, shade(stone, r > 400 ? .1 : .06));
  },
  cell(g, s, slot, pal, v) {
    const c = CELLS.find(k => k.id === slot.id), won = s.tablets[slot.id], k = Math.hypot(c.m[0], c.m[1]), z = HIGH[c.floor] / k / 1000 * 1000, col = won ? M.gold : c.game === 'deep' ? M.bitumen : mix(c.tint, M.bitumen, s.runs[slot.id] ? .3 : .52);
    if (g.carve) { const h = THICK / k + (won ? 60 : 0); g.at(z - 10, h + 10); tile(g, 0, 0, 1000, 1000, col, c.game.length, 60); g.top = z + h; return; }
    tile(g, 0, 0, 1000, 1000, col, c.game.length, 60);
  },
  face(g, s, slot, pal, v) {
    const c = CELLS.find(k => k.id === slot.id), won = s.tablets[slot.id], run = s.runs[slot.id], open = c.game !== 'deep' || Object.keys(s.tablets).length > 2, ink = won ? M.bitumen : c.game === 'deep' ? (open ? M.gold : M.slate) : run ? M.shell : mix(M.shell, c.tint, .38), gap = won ? M.gold : mix(c.tint, M.bitumen, .5);
    if (g.carve) { g.save(); g.glow = c.game === 'deep' && open && !won ? .5 : 0; sign(g, c.game, ink, gap); g.glow = 0; g.restore(); return; }
    sign(g, c.game, ink, gap);
  },
  act: () => false, auto: () => null, stake: () => '', boon: () => null,
  status(s) { return CELLS.every(c => c.game === 'deep' || s.tablets[c.id]) ? 'won' : null; },
  ALL,
};
