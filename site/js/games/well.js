// The well. Not a game of its own: a board whose cells are shafts, one for each game, and a middle one without a bottom. What can be done in it
// is in descent.js; here is how it looks, and what it remembers. Its rings step down, and as in the ground, what lies deeper is older.
// Through an open shaft you see its first board. A tablet that has come home lies over its shaft, in gold.
import { tray, disc, mix, shade, tile, M } from '../lib.js';
import { sign } from '../signs.js';

const OUTER = ['fifteen', 'hanoi', 'reversi', 'four', 'cube', 'snake', 'sokoban', 'mines', 'tetris', 'nonogram', 'lights', '2048'], INNER = ['ur', 'tictactoe', 'maze', 'chess', 'mancala', 'pegs'];
const DYE = [M.lapis, M.carnelian, M.malachite, M.amethyst, M.turquoise, M.jasper], CLAY = mix(M.shell, M.bitumen, .4);
/** How high the three rings lie, and how deep a shaft can be seen, in thousandths of the board. */
const HIGH = [176, 110, 46], DEEP = 40;
const TAU = Math.PI * 2;
/** A square cell of size s at distance r from the middle, square to it. */
const place = (deg, r, s) => { let t = deg % 90; if (t > 45) t -= 90; const a = t * Math.PI / 180, w = deg * Math.PI / 180, k = s / 1000, c = Math.cos(a) * k, n = Math.sin(a) * k, x = 500 + Math.sin(w) * r, y = 500 - Math.cos(w) * r, o = w - a; return { m: [c, n, -n, c, x - (c - n) * 500, y - (n + c) * 500], out: [Math.round(Math.sin(o)), -Math.round(Math.cos(o))] }; };
const CELLS = [
  ...OUTER.map((id, i) => ({ id: /^\d/.test(id) ? 'g' + id : id, game: id, ring: 0, deg: i * 30, ...place(i * 30, 394, 140), tint: DYE[i % 6] })),
  ...INNER.map((id, i) => ({ id, game: id, ring: 1, deg: i * 60, ...place(i * 60, 215, 134), tint: DYE[(i + 3) % 6] })),
  { id: 'deep', game: 'deep', ring: 2, deg: 0, ...place(0, 0, 160), tint: M.slate },
], BY = new Map(CELLS.map(c => [c.id, c]));
const home = s => Object.keys(s.tablets).length, open = (s, c) => !s.tablets[c.id] && (c.game !== 'deep' || home(s) > 2), lamps = r => (r ? Math.max(0, r.cap - r.out - r.dead.length) : 0);
/** The square of a cell, a little wider than what lies in it. (Between a shaft and the edge of its stone there is no room for a broad bevel.) */
const hole = (g, m, e = 14) => { [[-e, -e], [1000 + e, -e], [1000 + e, 1000 + e], [-e, 1000 + e]].forEach(([x, y], i) => { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
/** One stone of a ring, with its shaft cut through it. */
function stone(g, c, r0, r1, half, colour) {
  const a = (c.deg - 90) * Math.PI / 180, j0 = 2.2 / r0, j1 = 2.2 / r1; g.fillStyle = colour; g.beginPath(); g.arc(500, 500, r1, a - half + j1, a + half - j1); g.arc(500, 500, r0, a + half - j0, a - half + j0, true); g.closePath(); hole(g, c.m); g.fill('evenodd');
}

export default {
  id: 'well', name: 'The well', age: '', relief: { inset: .94, bevel: 4 }, noTween: true, ambient: false,
  rule: 'Under each shaft lies a tablet. Win your way down to it, and it comes up through every board you have won.',
  boonRule: '', cells: CELLS,
  init: () => ({ tablets: {}, runs: {}, tries: {}, deep: 0 }),
  heal(s) { const o = { ...this.init(), ...s }; for (const k of ['tablets', 'runs', 'tries']) if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o.deep = +o.deep || 0; return o; },
  // a shaft nobody has been down lies half in the dark; a lid shows nothing
  slots(s) { return CELLS.map(c => ({ id: c.id, m: c.m, x: 0, y: 0, s: 140, tint: s.tablets[c.id] ? M.gold : c.tint, dim: open(s, c) ? (s.runs[c.id] ? 1 : .8) : .001, label: c.game === 'deep' ? 'the shaft without a bottom' : 'a shaft', air: { dusk: .3, warm: s.runs[c.id] ? .2 : -.3, flicker: 0 } })); },
  base(g, s, pal) {
    const at = (z, h) => g.carve && g.at(z, h), lay = [c => shade(CLAY, ((c.deg / 30 * 5) % 7 - 3) * .006), c => shade(CLAY, -.045 + ((c.deg / 60 * 3) % 5 - 2) * .007)];
    tray(g, { ...pal, bg: mix(M.slate, M.bitumen, .62), tint: M.slate });
    if (!g.carve) disc(g, 500, 500, 492, mix(CLAY, M.bitumen, .62));
    for (const c of CELLS) if (c.ring === 0) { at(0, HIGH[0]); stone(g, c, 303, 490, Math.PI / 12, lay[0](c)); } else if (c.ring === 1) { at(0, HIGH[1]); stone(g, c, 136, 302, Math.PI / 6, lay[1](c)); }
    at(0, HIGH[2]); g.fillStyle = shade(CLAY, -.09); g.beginPath(); g.arc(500, 500, 134, 0, TAU); hole(g, CELLS[18].m); g.fill('evenodd'); at();
  },
  cell(g, s, slot, pal, v) {
    const c = BY.get(slot.id), k = Math.hypot(c.m[0], c.m[1]), top = HIGH[c.ring] / k, won = s.tablets[slot.id], through = open(s, c);
    if (g.carve) {
      if (through) { const z = (HIGH[c.ring] - DEEP) / k; g.at(z - 60, 60); tile(g, -13, -13, 1026, 1026, mix(c.tint, M.bitumen, .45), c.game.length, 8); g.top = z; g.brim = top; return; }
      const z = top + (won ? 26 : -40); g.at(z - 120, 120); tile(g, won ? -30 : 0, won ? -30 : 0, won ? 1060 : 1000, won ? 1060 : 1000, won ? M.gold : shade(CLAY, -.12), c.game.length, won ? 90 : 20); g.top = z; g.brim = Math.max(z, top); return;
    }
    if (through) { g.fillStyle = mix(c.tint, M.bitumen, .55); g.fillRect(-14, -14, 1028, 1028); } else tile(g, 0, 0, 1000, 1000, won ? M.gold : shade(CLAY, -.12), c.game.length, 60);
  },
  face(g, s, slot, pal, v) {
    const c = BY.get(slot.id), k = Math.hypot(c.m[0], c.m[1]), won = s.tablets[slot.id], r = s.runs[slot.id], top = HIGH[c.ring] / k;
    if (!open(s, c)) { if (g.carve) g.at((won ? top + 26 : top - 40) - 2, won ? 46 : 24); sign(g, c.game, won ? M.bitumen : mix(CLAY, M.bitumen, .5), won ? M.gold : CLAY); if (g.carve) g.at(); }
    // somebody has been down there: as many flames as lamps still burn, on the edge of the shaft
    const n = Math.min(5, lamps(r)); if (!r) return;
    for (let i = 0; i < n; i++) { const [ox, oy] = c.out, a = (i - (n - 1) / 2) * 300, x = 500 + ox * 575 - oy * a, y = 500 + oy * 575 + ox * a; if (g.carve) { g.at(top - 2, 30); disc(g, x, y, 62, M.gold); g.at(); g.solid('flame', { x, y, z: top + 20, s: 330, glow: 0 }); } else { disc(g, x, y, 60, mix(M.gold, M.shell, .3)); } }
  },
  act: () => false, auto: () => null, stake: () => '', boon: () => null,
  status(s) { return CELLS.every(c => c.game === 'deep' || s.tablets[c.id]) ? 'won' : null; },
};
