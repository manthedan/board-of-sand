// Lights Out. Reference module: a pure puzzle with no opponent.
import { grid, tray, tile, rosette, disc, mix, shade, M, fine, fade } from '../lib.js';

const TOP = 90;                 // thickness of a tile, in relief
const press = (on, n, i, f = 1) => {
  const r = (i / n) | 0, c = i % n;
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const R = r + dr, C = c + dc;
    if (R >= 0 && C >= 0 && R < n && C < n) on[R * n + C] ^= 1;
  }
};
const NIGHT = mix(M.lapis, M.bitumen, .5);      // on a pale board the dark lamps stand on night, so that nobody mistakes them for lit ones
// which presses light everything? Gaussian elimination over GF(2)
function solve(on, n) {
  const N = n * n, rows = [];
  for (let i = 0; i < N; i++) {
    const row = Array(N + 1).fill(0), t = Array(N).fill(0);
    press(t, n, i); t.forEach((v, j) => { row[j] = v; }); row[N] = on[i] ? 0 : 1; rows.push(row);
  }
  const piv = []; let r = 0;
  for (let c = 0; c < N && r < N; c++) {
    const p = rows.findIndex((w, k) => k >= r && w[c]);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < N; k++) if (k !== r && rows[k][c]) for (let j = c; j <= N; j++) rows[k][j] ^= rows[r][j];
    piv.push(c); r++;
  }
  for (let k = r; k < N; k++) if (rows[k][N]) return null;   // a boon can leave a board only another boon can solve
  return piv.filter((c, k) => rows[k][N]);
}

export default {
  id: 'lights', name: 'Lights Out', age: 'New Jersey, 1995',
  rule: 'Tap a lamp to flip it and the lamps beside it. Light them all.',
  boonRule: 'Win inside a lamp and that lamp flips alone, without touching its neighbours.',
  relief: { tile: TOP, inset: .95 }, dusk: .72,        // the room goes dark around the lamps

  init(rng, { hard }) {
    const n = hard < .12 ? 3 : hard < .5 ? 4 : 5, on = Array(n * n).fill(1);
    const all = rng.shuffle([...on.keys()]).slice(0, Math.round(2 + n * (.4 + hard)));
    all.forEach(i => press(on, n, i));
    if (on.every(Boolean)) press(on, n, 0);
    return { n, on };
  },
  near(rng) {
    const n = 4, on = Array(n * n).fill(1), h = rng.int(n * n);
    on[h] = 0;
    return { s: { n, on }, home: 'c' + h };
  },

  slots(s, pal) {
    const G = grid(s.n);
    return s.on.map((v, i) => {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), p = G.s * .02;
      return {
        id: 'c' + i, x: x + p, y: y + p, s: G.s - 2 * p,
        tint: v ? (pal.dark ? M.shell : M.gold) : pal.dark ? pal.sunk : NIGHT,
        label: v ? 'a lit lamp' : 'a dark lamp',
        air: v ? { dusk: 0, warm: 1, flicker: 1 } : { dusk: .35, warm: -1, flicker: 0 },      // what it is like inside (stage/window.js)
      };
    });
  },
  base(g, s, pal) { tray(g, g.carve ? { ...pal, bg: mix(pal.bg, M.bitumen, .5) } : pal); },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 120); },
  face(g, s, slot, pal, v) {
    const on = s.on[+slot.id.slice(1)];
    if (g.carve) return this.lamp(g, slot, +slot.id.slice(1), on, v);
    if (on) {
      disc(g, 500, 500, 330, mix(slot.tint, M.shell, .55));
      rosette(g, 500, 500, 300, mix(slot.tint, M.bitumen, .25), M.shell);
    } else {
      disc(g, 500, 500, 330, mix(slot.tint, M.bitumen, .4));
      disc(g, 500, 500, 90, mix(slot.tint, pal.ink, .3));
    }
  },

  /** A saucer lamp of beaten gold or shell. The fire is painted by the stage: `glow` tells it when the lamp was lit or went out. */
  lamp(g, slot, i, on, v) {
    const turn = ((i * 7) % 5 - 2) * .085, S = 940, r = .425 * S, z = TOP + 1, x = 500, y = 480 + (i % 7) * .4, when = v?.at?.[i] || 0;
    const body = !on ? mix(M.slate, M.bitumen, .15) : slot.tint === M.gold ? M.shell : M.gold, tip = { x: x + Math.sin(turn) * r, y: y + Math.cos(turn) * r, z: z + .25 * S };
    g.solid('lamp', { x, y, s: S, z, turn, color: body });
    g.solid('oil', { x, y, s: S, z, turn, color: M.bitumen, glow: on ? 1 : 0 });
    if (on) { g.solid('pool', { ...tip, z, s: 1000, glow: when }); g.solid('flame', { ...tip, s: 900, glow: when }); }
    else if (when) { g.solid('flame', { ...tip, s: 900, glow: -when }); g.solid('smoke', { ...tip, s: 900, glow: when }); }
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot) return false;
    const i = +a.slot.slice(1), was = s.on.slice(), at = ctx.v.at ||= {}; press(s.on, s.n, i); ctx.sound('place');
    s.on.forEach((x, j) => { if (x !== was[j]) at[j] = (ctx.now + (j === i ? 0 : 90)) / 1000; });       // the draught reaches the neighbours a moment later
    return true;
  },
  status(s) { return s.on.every(Boolean) ? 'won' : null; },
  boon(s, id) {
    const i = +id.slice(1); s.on[i] ^= 1;
    return s.on[i] ? 'One lamp lights, alone.' : 'One lamp goes dark, alone.';
  },
  stake(s, id) { return s.on[+id.slice(1)] ? 'the lamp around you goes dark, alone' : 'the lamp around you lights, alone'; },
  auto(s, rng) {
    const p = solve(s.on, s.n);
    return p ? (p.length ? { type: 'tap', slot: 'c' + rng.pick(p) } : null) : { type: 'tap', slot: 'c' + rng.int(s.n * s.n) };
  },
};
