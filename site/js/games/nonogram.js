// Nonogram. The numbers are runs; the runs make a picture. A puzzle with no opponent.
import { M, palette, tray, tile, line, disc, mix, lab, fine, fade, text, rr, clamp, easeOut } from '../lib.js';

/* ---------- pictures: each one solves by line logic alone (checked) ---------- */
const PICTURES = `
an amphora: .###. ..#.. ##### .###. ..#..
a fish: ..#.. .##.# ##### .##.# ..#..
a bull's head: #...# ##### .#.#. .###. .###.
a star: #.#.# .###. ##### .###. #.#.#
a key: ###.. #.#.. ##### #.#.# ###..
a ladder: #...# ##### #...# ##### #...#
the moon: .###. ##... ##... ##..# .###.
a spiral: ##### ....# ###.# #...# #####
a hand: .#.#. .#### ##### .###. .###.
a scorpion: ##.## #.#.# .###. ##### #.#..
a temple: ..#.. .###. .###. ##### ##.##
a wave: .###. ##.## #.... ##... #####
a lotus: ..#.. #.#.# ##### .###. ..#..
a duck: .##.. ###.. .#..# .#### .###.
a double axe: #.#.# ##### #.#.# ..#.. ..#..
a palm: .#.#. ##### #.#.# ..#.. .###.
an ear of barley: ..#.. #.#.# .###. #.#.# .###.
a gate: ##### ##### #...# #.#.# #.#.#
a snake: .###. .#.## .#... .###. ####.
a dog: #...# ##..# ####. .###. .#.#.
a tortoise: .###. ##### ##### .#.#. ##.##
a crown: #.#.# #.#.# ##### ##### .###.
a comb: ##### ##### #.#.# #.#.# #.#.#
a cup: ##### ##### .###. ..#.. .###.
a goose: ##... .#... .#### .#### ..#..
a lamp: ..#.. ...#. #..## ##### .###.
a sickle: .###. ...## ....# #..## ####.
a drum: ##### .###. ..#.. .###. #####
a rosette: .#.#. ##### .#.#. ##### .#.#.
a scarab: #...# .###. ##### ##### .#.#.
a tree: .###. ##### .###. ..#.. .###.
an anchor: ..#.. .###. ..#.. #.#.# .###.
a horse and rider: .#... .##.. ##### .#### .#..#
a camel: .#.## .#### ####. .#.#. .#.#.
a jackal: #.#.. ###.. .##.# .#### .#.#.
an owl: #...# ##### #.#.# ##### .###.
an ankh: .###. .#.#. ##### ..#.. ..#..
an ibex: ###.. #.##. ..##. .#### .#..#
a pyramid: ..#.. ..##. .###. .#### #####
a brazier: .#.#. ..#.. ##### .###. #...#
a mask: .###. ##### #.#.# ##### .#.#.

an eye: .####. ##..## #.##.# #.##.# ##..## .####.
a fish: .##..# ####.# ###### ###### ####.# .##..#
an amphora: .####. ..##.. #.##.# ###### .####. ..##..
a boat: ...#.. ...##. ...### ...#.. ###### .####.
a bird: .##... ###... ..###. ..#### ...##. ..#.#.
the moon: ..###. .##... ##.... ##.... .##..# ..####
a hand: ..#.#. #.#.#. #.#### ###### .##### ..###.
a lyre: #....# ###### #.##.# #.##.# ###### .####.
a scorpion: ##..## #.##.# .####. ###### .####. #..###
a temple: ..##.. .####. .####. ###### ##..## ##..##
a wave: .###.. ##.##. #..##. ##.... ###..# ######
a spiral: ###### .....# ####.# #..#.# #....# ######
a lotus: ..##.. #.##.# ###### .####. ..##.. .####.
a horse: ..##.. .####. ##.##. ..#### ..#..# ..#..#
a lion: .##... ####.. ###### .##### .#..#. .#..#.
an elephant: .####. ###### ###### #.#### #.#..# #.#..#
a duck: .##... ###..# .##### .##### ..###. ..#...
a palm: .#..#. ###### #.##.# ..##.. ..##.. .####.
an anchor: ..##.. .####. ..##.. #.##.# ###### .####.
an ankh: .####. .#..#. .####. ###### ..##.. ..##..
a star: #.##.# .####. ###### ###### .####. #.##.#
a gate: ###### ###### ##..## #....# #....# #....#
a snail: .####. ##..## #.##.# #.#..# #.#### ##....
an owl: #....# ###### #.##.# ###### .####. .#..#.
a beetle: #.##.# .####. ###### .####. ###### #.##.#
a cup: ###### ###### .####. ..##.. ..##.. .####.
a jug: ####.. .##.#. #####. ###### .####. ..##..
a butterfly: ##..## ###### .####. ..##.. ###### ##..##
a horse's head: ..##.. .####. ###### ##.##. ..###. .#####
a frog: ##..## ###### #.##.# .####. ###### #....#
a jackal: #.#... ###... ##.... .###.# .####. .#.##.
a ship: ..#... ..###. ..#### ..#... ###### .####.
a double axe: ##..## ###### ###### ##..## ..##.. ..##..
a harp: #..... ##.... #.#... #..#.. #.#.#. ######
a pomegranate: .#.#.. ..##.. .####. ###### .####. ..##..

an eye: ..###.. .#...#. #.###.# #.###.# #.###.# .#...#. ..###..
an amphora: ..###.. ...#... .#####. #.###.# #.###.# .#####. ..###..
an amphora: .#####. ...#... .#####. ####### #.###.# ..###.. ...#...
a fish: ..##... .####.# ##.#### ####### ######. .####.# ..##..#
a bull's head: #.....# ##...## ####### .#.#.#. .#####. ..###.. ..###..
a scorpion: ##...## #..#..# ##.#.## .#####. #.###.# .#####. #..####
a scorpion: ##...## #.....# .##.##. ..###.. ####### ..###.. ...####
a lyre: ##...## .#...#. .#####. .#.#.#. .#.#.#. .#####. ..###..
a stag: #.#.#.# ##...## .##.##. ..###.. .##.##. ..###.. ...#...
a boat: ...#... ...##.. ...###. ...#### ...#... ####### .#####.
a temple: ...#... ..###.. ..###.. .#####. .#####. ###.### ###.###
a spiral: ####### ......# #####.# #...#.# #.###.# #.....# #######
the moon: ..####. .##.... ##..... ##..... ##....# .##..## ..####.
a rosette: .##.##. ###.### ##.#.## ..###.. ##.#.## ###.### .##.##.
a hand: ..#.#.. ..#.#.# #.#.#.# #.##### ####### .###### ..####.
a wave: .####.. ##..##. #..#.#. #..###. ##..... ###...# #######
a horse's head: ..##... .####.. ######. ##.###. ...###. ..####. .######
a horse: .##.... ####... ..##### ..##### ..####. ..#..#. ..#..#.
an elephant: ..####. .###### ####### #.##### #.##### #.#..## ..#..##
a palm: .##.##. ###.### #.###.# ...#... ...#... ..###.. .#####.
a lotus: ...#... .#.#.#. ##.#.## ####### .#####. ...#... ..###..
a gate: ####### .#####. .#.#.#. .#.#.#. .#.#.#. .#####. #######
an owl: #.....# ####### #..#..# ##.#.## ####### .#####. ..#.#..
a beetle: #.###.# .#####. ###.### .##.##. ###.### .##.##. #.###.#
a snake: ..####. ..#.##. ..##... ...###. .....## ###..## .#####.
a double axe: ##...## ###.### ####### ###.### ##.#.## ...#... ...#...
an anchor: ...#... ..#.#.. ...#... .#####. #..#..# ##.#.## .#####.
a wheel: ..###.. .#.#.#. #..#..# ####### #..#..# .#.#.#. ..###..
a mask: .#####. ####### #..#..# ###.### #.....# ##.#.## .#####.
a lamp: .#..... ##..... .#..##. ##.#..# ####### .#####. ..###..
a labyrinth: ####### #.....# #.###.# #.#...# #.#.### #.#.... #.#####
a frog: .##.##. ####### #.###.# ####### .#####. ##.#.## #.....#
a butterfly: ##...## ###.### ####### ..###.. .#####. ###.### ##...##
a snail: ..###.# .#...## #.##.## #..#.#. ##.#.#. .###.## #######
a lion: .###... ##.##.# #####.# .###### ..##### ..#..#. .##.##.
a harp: #...... ##..... #.##... #.#.#.. #.#.##. #.#.#.# #######
a tortoise: ...#... ##.#.## .#####. .#.#.#. .#####. ##.#.## #.....#
a chariot: ......# #....## ##..##. ####### .#####. .#.#.#. ..#.#..
the sun: ...#... .#.#.#. ..###.. ###.### ..###.. .#.#.#. ...#...
a mountain: ...#... ..###.. .##.#.. .#..##. ##.##.# #..#..# #######
`.trim().split('\n').filter(Boolean).map(l => {
  const [name, rows] = l.split(': '), r = rows.split(' ');
  return { name, n: r.length, r: r.map(w => [...w].reduce((a, c, i) => a | (c === '#' ? 1 << i : 0), 0)) };
});
const BY = { 5: [], 6: [], 7: [] };
PICTURES.forEach(p => BY[p.n].push(p));

/* ---------- lines as bitmasks ---------- */
const runsOf = (m, n) => {
  const o = []; let k = 0;
  for (let i = 0; i <= n; i++) { if (i < n && m >> i & 1) k++; else if (k) { o.push(k); k = 0; } }
  return o;
};
const RUNS = {}, FITS = {};       // RUNS[n][mask] = its clue; FITS[n][mask] = every mask with that clue
for (const n of [5, 6, 7]) {
  const by = {}; RUNS[n] = []; FITS[n] = [];
  for (let m = 0; m < 1 << n; m++) { const r = runsOf(m, n); RUNS[n].push(r); FITS[n].push(by[r] ||= []); by[r].push(m); }
}
const columns = (rows, n) => {
  const o = Array(n).fill(0);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (rows[r] >> c & 1) o[c] |= 1 << r;
  return o;
};
/** Line logic from what is known. fresh(cells) sees each round's new filled cells and may stop it. */
function deduce(rows, n, F, E, fresh) {
  const L = [...rows, ...columns(rows, n)], all = (1 << n) - 1;
  for (let rounds = 0; ; rounds++) {
    let moved = false; const got = [];
    for (let l = 0; l < 2 * n; l++) {
      let must = all, may = 0;
      for (const p of FITS[n][L[l]]) if ((p & F[l]) === F[l] && !(p & E[l])) { must &= p; may |= p; }
      const f = must & ~F[l], e = all & ~may & ~E[l];
      if (!(f | e)) continue;
      moved = true; F[l] |= f; E[l] |= e;
      for (let i = 0; i < n; i++) {
        const q = l < n ? n + i : i, b = 1 << (l < n ? l : l - n);
        if (f >> i & 1) { F[q] |= b; got.push(l < n ? l * n + i : i * n + l - n); }
        if (e >> i & 1) E[q] |= b;
      }
    }
    if (got.length && fresh && fresh(got)) return rounds;
    if (!moved) return rounds;
  }
}
const solvable = (rows, n) => {
  const F = Array(2 * n).fill(0), E = Array(2 * n).fill(0);
  deduce(rows, n, F, E);
  return rows.every((m, r) => F[r] === m && (F[r] | E[r]) === (1 << n) - 1);
};

/* ---------- dealing ---------- */
const flip = (m, n) => { let o = 0; for (let i = 0; i < n; i++) if (m >> i & 1) o |= 1 << (n - 1 - i); return o; };
/** A woven pattern with a symmetry, not dull and not ambiguous. */
function pattern(rng, n) {
  for (let t = 0; t < 120; t++) {
    const kind = rng.int(4), p = .5 + rng.f() * .16, on = Array(n * n).fill(-1), z = n - 1;
    for (let i = 0; i < n * n; i++) {
      if (on[i] >= 0) continue;
      const v = rng.chance(p) ? 1 : 0; let r = (i / n) | 0, c = i % n;
      const put = (a, b) => { on[a * n + b] = v; };
      if (kind === 0) { put(r, c); put(r, z - c); }
      else if (kind === 1) { put(r, c); put(r, z - c); put(z - r, c); put(z - r, z - c); }
      else if (kind === 2) for (let k = 0; k < 4; k++) { put(r, c); [r, c] = [c, z - r]; }
      else { put(r, c); put(c, r); put(z - r, z - c); put(z - c, z - r); }
    }
    const rows = [...Array(n)].map((_, r) => on.slice(r * n, r * n + n).reduce((a, v, c) => a | v << c, 0));
    const all = [...rows, ...columns(rows, n)], d = on.reduce((a, v) => a + v, 0) / (n * n), full = (1 << n) - 1;
    if (d < .45 || d > .72 || all.includes(0) || all.filter(m => m === full).length > 2) continue;
    if (new Set(rows).size < 3 || new Set(all.slice(n)).size < 3) continue;
    if (solvable(rows, n)) return rows;
  }
  return null;
}
function deal(rng, hard) {
  const n = hard < .5 ? 5 : hard < .72 ? 6 : 7;
  let r = rng.chance(.36) ? pattern(rng, n) : null, pic = '';
  if (!r) { const p = rng.pick(BY[n]); pic = p.name; r = rng.chance(.5) ? p.r.map(m => flip(m, n)) : p.r.slice(); }
  // r: the solution, one bitmask a row. g: cells row by row, 0 empty, 1 filled, 2 marked empty
  const s = { n, r, g: Array(n * n).fill(0), hue: rng.int(40), pic };
  // One line is already in place, so that every board shows its stone: the fullest, or any one if it should be hard.
  const luck = hard < .75 ? .9 : 20;
  const [, l, m] = [...r, ...columns(r, n)].map((m, l) => [RUNS[n][m].reduce((a, k) => a + k, 0) + rng.f() * luck, l, m]).sort((a, b) => b[0] - a[0])[0];
  for (let i = 0; i < n; i++) if (m >> i & 1) s.g[l < n ? l * n + i : i * n + l - n] = 1;
  return s;
}

/* ---------- reading a board ---------- */
const rowMask = (s, r) => { let m = 0; for (let c = 0; c < s.n; c++) if (s.g[r * s.n + c] === 1) m |= 1 << c; return m; };
const colMask = (s, c) => { let m = 0; for (let r = 0; r < s.n; r++) if (s.g[r * s.n + c] === 1) m |= 1 << r; return m; };
const same = (n, a, b) => FITS[n][a] === FITS[n][b];
const rowDone = (s, r) => same(s.n, rowMask(s, r), s.r[r]);
const colDone = (s, c, cols = columns(s.r, s.n)) => same(s.n, colMask(s, c), cols[c]);
function solved(s) {
  for (let r = 0; r < s.n; r++) if (!rowDone(s, r)) return false;
  const cols = columns(s.r, s.n);
  for (let c = 0; c < s.n; c++) if (!colDone(s, c, cols)) return false;
  return true;
}

/* ---------- geometry: numbers left and above, cells in the corner that is left ---------- */
const GEO = {};
for (const [n, side, size, dx, dy] of [[5, 716, 80, 67, 67], [6, 714, 78, 67, 67], [7, 690, 65, 53, 54]])
  GEO[n] = { n, side, size, dx, dy, s: side / n, x0: 964 - side, y0: 964 - side, band: 928 - side };
const cellAt = (n, x, y) => {
  const G = GEO[n], c = Math.floor((x - G.x0) / G.s), r = Math.floor((y - G.y0) / G.s);
  return c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1;
};
const idx = slot => +slot.slice(1);

/* ---------- colours ---------- */
const looks = new Map();
const STONES = [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose];
/** Quiet cells hold boards of quiet cells for ever. Give a darkened tint its mineral back, so it never fades to black. */
function lift(tint) {
  const [L, a, b] = lab(tint);
  if (L > .4) return tint;
  const off = c => { const q = lab(c), h = Math.hypot(a, b) * Math.hypot(q[1], q[2]); return -(a * q[1] + b * q[2]) / (h || 1); };
  return mix(tint, STONES.reduce((x, y) => (off(y) < off(x) ? y : x)), .85);
}
/** The palette, plus: ground, the mineral of this picture, and ink for the numbers. */
function look(pal, hue) {
  const key = pal.tint + hue; let o = looks.get(key);
  if (o) return o;
  const p = palette(lift(pal.tint)), ground = p.dark ? p.sunk : mix(p.tint, M.bitumen, .13), [L] = lab(ground), t = lab(p.tint);
  const list = [];
  for (const c of [M.shell, M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose]) {
    const q = lab(c), up = p.dark || q[0] - L > .2;
    if (Math.hypot(q[1] - t[1], q[2] - t[2]) < .07) continue;
    for (let k = 0; k < .75; k += .05) {      // as pure as the ground allows
      const d = mix(c, up ? M.shell : M.bitumen, k);
      if (Math.abs(lab(d)[0] - L) > .3) { list.push([k, d]); break; }
    }
  }
  list.sort((x, y) => x[0] - y[0]);
  const good = list.filter(([k], i) => i < 3 || k <= .3);
  o = { p, ground, fill: good[hue % good.length][1], num: mix(M.shell, p.tint, .08), done: mix(p.bg, M.shell, .26), bed: mix(p.bg, p.tint, .2), mark: mix(ground, p.ink, .5) };
  looks.set(key, o);
  return o;
}

/* ---------- in the round: a bed of pitch, and stones set into it ---------- */
const STONE = 110, BED = 14;
/** How far a stone has come down (1: it lies), or gone up again (0: it is still there). */
const since = (v, i, now, ms) => (v && v.cut && v.cut[i] !== undefined && !v.calm ? clamp((now - v.cut[i]) / ms) : 1);
const drop = t => (t < .55 ? 1 - (t / .55) ** 2 : .07 * Math.sin((t - .55) / .45 * Math.PI) * (1 - t));
/** A finished picture catches the light once, from corner to corner, and keeps a little of it. */
function gleam(s, i, v, now) {
  const n = s.n, q = v && v.done && !v.calm ? (now - v.done - 180) / 1100 * 2.6 - .3 : 9, d = (i % n + ((i / n) | 0)) / (2 * n - 2) * 2 - q;
  return .2 + .85 * Math.exp(-d * d * 14);
}
/** Two strokes of a graver, never quite the same twice. */
function scratch(g, i, c) {
  g.fillStyle = c;
  for (const [k, a] of [[0, .78], [1, -.80]]) {
    const w = j => ((i * 13 + k * 7 + j * 5) % 9 - 4) / 4, t = a + w(1) * .10, L = 250 + w(2) * 26, x = 500 + w(3) * 16, y = 500 + w(4) * 16, X = Math.cos(t), Y = Math.sin(t);
    const at = (u, d) => [x + X * u * L - Y * (d + w(5) * 14 * (1 - u * u)), y + Y * u * L + X * (d + w(5) * 14 * (1 - u * u))];
    g.beginPath(); g.moveTo(...at(-1, 0)); for (const [u, d] of [[-.7, 19], [-.1, 26], [.5, 19], [1, 3], [1, -3], [.5, -17], [-.1, -24], [-.7, -17]]) g.lineTo(...at(u, d)); g.closePath(); g.fill();
  }
}

export default {
  relief: { tile: STONE, inset: .82 },
  live(s, v, now) { return !!v.done && now - v.done < 1700; },
  id: 'nonogram', name: 'Nonogram', age: 'Japan, 1987',
  rule: 'Each number is a run of filled cells in its row or column, in order. Tap to fill a cell, tap again to mark it empty, drag to paint a run.',
  boonRule: 'Win inside a cell and its whole row and column are filled in correctly.',
  drag: true,

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), n = s.n, h = rng.int(n * n), R = (h / n) | 0, C = h % n;
    s.g = s.g.map((_, i) => ((i / n) | 0) === R || i % n === C ? 0 : s.r[(i / n) | 0] >> i % n & 1);
    return { s, home: 'c' + h };
  },

  slots(s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), p = solved(s) ? 0 : G.s * .026;
    return s.g.map((v, i) => ({
      id: 'c' + i, x: G.x0 + (i % s.n) * G.s + p, y: G.y0 + ((i / s.n) | 0) * G.s + p, s: G.s - 2 * p,
      tint: v === 1 ? K.fill : K.ground,
      label: v === 1 ? 'a filled cell' : v ? 'a crossed cell' : 'an empty cell',
    }));
  },
  base(g, s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), n = s.n, cols = columns(s.r, n), gap = G.s * .026;
    tray(g, K.p);
    if (g.carve) return this.frame(g, s, K, G, cols);
    for (let l = 0; l < 2 * n; l++) {
      const row = l < n, i = row ? l : l - n, done = row ? rowDone(s, i) : colDone(s, i, cols);
      const at = (row ? G.y0 : G.x0) + i * G.s, u = 36, w = G.band - 8;
      if (!done) {
        g.fillStyle = K.bed;
        if (row) rr(g, u, at + gap, w, G.s - 2 * gap, 10); else rr(g, at + gap, u, G.s - 2 * gap, w, 10);
        g.fill();
      }
      const clue = RUNS[n][row ? s.r[i] : cols[i]], ink = done ? K.done : K.num;
      clue.forEach((k, j) => {
        const back = clue.length - 1 - j, mid = at + G.s / 2;
        const x = row ? G.x0 - 8 - G.dx * .62 - back * G.dx : mid, y = row ? mid : G.y0 - 8 - G.dy * .62 - back * G.dy;
        if (G.size * g.px > 8) text(g, String(k), x, y, G.size, ink);
        else if (g.px > .03) disc(g, x, y, 17, ink);
      });
    }
    // the picture so far, small, as a seal in the corner
    const w = G.band * .64, q = w / n, o = 36 + (G.band - 8 - w) / 2;
    g.fillStyle = K.ground; rr(g, o - 14, o - 14, w + 28, w + 28, 12); g.fill();
    g.fillStyle = K.fill;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (s.g[r * n + c] === 1) g.fillRect(o + c * q - .4, o + r * q - .4, q + .8, q + .8);
  },
  /** The frame: a raised plate under every line that is not done yet, and its numbers standing on it in shell. */
  frame(g, s, K, G, cols) {
    const n = s.n, gap = G.s * .026, won = solved(s);
    for (let l = 0; l < 2 * n; l++) {
      const row = l < n, i = row ? l : l - n, done = row ? rowDone(s, i) : colDone(s, i, cols), at = (row ? G.y0 : G.x0) + i * G.s, w = G.band - 8, z = done ? 0 : 9;
      if (!done) { g.at(0, 9); g.fillStyle = K.bed; if (row) rr(g, 36, at + gap, w, G.s - 2 * gap, 10); else rr(g, at + gap, 36, G.s - 2 * gap, w, 10); g.fill(); }
      const clue = RUNS[n][row ? s.r[i] : cols[i]];
      g.at(z, done ? 5 : 13); g.glow = done ? 0 : .26;
      clue.forEach((k, j) => { const back = clue.length - 1 - j, mid = at + G.s / 2; text(g, String(k), row ? G.x0 - 8 - G.dx * .62 - back * G.dx : mid, row ? mid : G.y0 - 8 - G.dy * .62 - back * G.dy, G.size, done ? mix(K.done, M.shell, .2) : K.num); });
      g.glow = 0;
    }
    const w = G.band * .64, q = w / n, o = 36 + (G.band - 8 - w) / 2;       // the picture so far, as a seal
    g.at(0, 7); g.fillStyle = K.ground; rr(g, o - 14, o - 14, w + 28, w + 28, 12); g.fill();
    g.at(7, 8); g.fillStyle = K.fill; g.glow = won ? .3 : 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (s.g[r * n + c] === 1) g.fillRect(o + c * q - .4, o + r * q - .4, q + .8, q + .8);
    g.glow = 0; g.at();
  },
  /** One place in the picture: a bed of pitch, or the stone set in it. */
  set(g, s, i, K, v, now, won) {
    const on = s.g[i] === 1, t = since(v, i, now, on ? 290 : 260), dir = i * 2.4;
    if (won) { g.at(0, BED); g.fillStyle = K.ground; g.fillRect(-4, -4, 1008, 1008); g.at(); }
    else g.solid('bed', { color: K.ground, rim: mix(K.ground, M.bitumen, .35), z: 0 });
    g.top = BED;
    if (on) {
      const h = drop(t), z = 620 * h; g.solid('tessera', { color: K.fill, z, s: won ? 1016 : 1000, tilt: .5 * h * Math.cos(dir), turn: .3 * h * Math.sin(dir), glow: won ? gleam(s, i, v, now) : .16 }); g.top = STONE + z;
    } else if (s.g[i] === 2 && t < 1 && v.cut[i] !== undefined) {          // it goes back up into the hand
      const e = easeOut(t); g.solid('tessera', { color: K.fill, z: 520 * e, y: 500 + 160 * e, tilt: -.6 * e, turn: .2 * e * Math.sin(dir), s: 1000 * (1 - t * t * t) });
    }
  },
  cell(g, s, slot, pal, v, now) {
    if (g.carve) return this.set(g, s, idx(slot.id), look(pal, s.hue), v, now, solved(s));
    const i = idx(slot.id), K = look(pal, s.hue), won = slot.s > GEO[s.n].s - .01;
    const t = v.cut && v.cut[i] !== undefined && s.g[i] === 1 && fine(g, 1000, 40) ? easeOut(clamp((now - v.cut[i]) / 170)) : 1;
    if (t < 1) {
      tile(g, 0, 0, 1000, 1000, K.ground, i);
      const d = 1000 * (.5 + .5 * t); tile(g, 500 - d / 2, 500 - d / 2, d, d, K.fill, i);
    } else if (won) { g.fillStyle = slot.tint; g.fillRect(-4, -4, 1008, 1008); }
    else tile(g, 0, 0, 1000, 1000, slot.tint, i);
  },
  face(g, s, slot, pal) {
    const v = s.g[idx(slot.id)], K = look(pal, s.hue), won = solved(s);
    if (g.carve) { if (v === 2 && !won) { g.at(BED, 16); scratch(g, idx(slot.id), mix(K.ground, K.p.ink, .62)); g.at(); } return; }
    // let the stone win over the board inside it; a finished picture is one flush inlay
    fade(g, won ? .74 : v === 1 ? .3 : .12, () => { g.fillStyle = slot.tint; g.fillRect(-3, -3, 1006, 1006); });
    if (v !== 2 || won) return;
    line(g, [[400, 400], [600, 600]], 70, K.mark); line(g, [[600, 400], [400, 600]], 70, K.mark);
  },

  act(s, a, ctx) {
    const n = s.n, at = (slot, x, y) => (slot ? idx(slot) : Number.isFinite(x) ? cellAt(n, x, y) : -1);
    let list = [], to = 0;
    if (a.type === 'tap') { const i = at(a.slot, a.x, a.y); if (i < 0) return false; list = [i]; to = (s.g[i] + 1) % 3; }
    else if (a.type === 'drag') {
      const i = at(null, a.x0, a.y0); if (i < 0) return false;
      if (a.phase === 'start') { list = [i]; to = (s.g[i] + 1) % 3; ctx.v.way = null; }
      else if (a.phase === 'move') {
        // every cell between the first and the finger, along the line first taken
        const G = GEO[n], c0 = i % n, r0 = (i / n) | 0;
        const c = clamp(Math.floor((a.x - G.x0) / G.s), 0, n - 1), r = clamp(Math.floor((a.y - G.y0) / G.s), 0, n - 1);
        if (c === c0 && r === r0) return false;
        const way = ctx.v.way ||= Math.abs(a.x - a.x0) >= Math.abs(a.y - a.y0) ? 'row' : 'column';
        if (way === 'row') for (let k = Math.min(c, c0); k <= Math.max(c, c0); k++) list.push(r0 * n + k);
        else for (let k = Math.min(r, r0); k <= Math.max(r, r0); k++) list.push(k * n + c0);
        to = s.g[i];
      }
    }
    list = list.filter(i => s.g[i] !== to);
    if (!list.length) return false;
    const cols = columns(s.r, n), ready = () => s.r.map((_, r) => rowDone(s, r)).concat(cols.map((_, c) => colDone(s, c, cols)));
    const before = ready();
    ctx.v.cut ||= {};
    for (const i of list) { s.g[i] = to; ctx.v.cut[i] = ctx.now; }
    const line = to === 1 && ready().some((d, l) => d && !before[l]);
    ctx.sound(line ? 'clear' : to === 1 ? 'place' : 'tick');
    if (solved(s)) { ctx.v.done = ctx.now; if (s.pic) ctx.say(`It is ${s.pic}.`); }
    return true;
  },
  status(s) { return solved(s) ? 'won' : null; },

  boon(s, id, ctx) {
    const h = idx(id), n = s.n, R = (h / n) | 0, C = h % n; let changed = false;
    for (let i = 0; i < n * n; i++) {
      const r = (i / n) | 0, c = i % n;
      if (r !== R && c !== C) continue;
      const v = s.r[r] >> c & 1 ? 1 : 2;
      if (s.g[i] !== v) { s.g[i] = v; changed = true; }
    }
    if (solved(s)) ctx.v.done = ctx.now;
    if (s.pic && solved(s)) return `The last lines are filled in. It is ${s.pic}.`;
    return changed ? 'Its row and column are filled in.' : 'Its row and column were already right.';
  },
  stake(s, id) {
    const h = idx(id);
    return rowDone(s, (h / s.n) | 0) && colDone(s, h % s.n) ? 'nothing much changes, because this row and column are done' : 'the row and column of this cell are filled in';
  },
  auto(s, rng) {
    const n = s.n, sol = i => s.r[(i / n) | 0] >> i % n & 1;
    const wrong = s.g.findIndex((v, i) => v === 1 && !sol(i) || v === 2 && sol(i));
    if (wrong >= 0) return { type: 'tap', slot: 'c' + wrong };
    const F = Array(2 * n).fill(0), E = Array(2 * n).fill(0); let pick = -1;
    s.g.forEach((v, i) => {
      const r = (i / n) | 0, c = i % n, A = v === 1 ? F : v === 2 ? E : null;
      if (A) { A[r] |= 1 << c; A[n + c] |= 1 << r; }
    });
    deduce(s.r, n, F, E, got => { pick = rng.pick(got); return true; });
    return pick < 0 ? null : { type: 'tap', slot: 'c' + pick };
  },
};
