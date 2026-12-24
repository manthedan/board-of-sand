// Peg solitaire. Every deal can be won: it is a known shape with a line the solver finds,
// or a position played backwards from a single peg.
import { M, grid, tray, tile, disc, ring, poly, rosette, mix, shade, lab, fine, rr, clamp, easeOut } from '../lib.js';
import { place, raised } from '../stage/place.js';

const DIR = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] };

// Two boards: a small cross of 21 holes for beginners, and the English cross of 33.
function board(n, cut) {
  const on = (r, c) => r >= 0 && c >= 0 && r < n && c < n && ((r >= cut && r < n - cut) || (c >= cut && c < n - cut));
  const cells = [], from = [], bit = [], arm = [], J = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (on(r, c)) {
    const i = r * n + c;
    bit[i] = 2 ** cells.length; cells.push(i);
    const m = (n - 1) / 2;
    arm[i] = r < cut || r >= n - cut ? 0 : c < cut || c >= n - cut ? 1 : r === m || c === m ? 2 : 3;
  }
  for (const a of cells) {
    from[a] = [];
    for (const d in DIR) {
      const r = (a / n) | 0, c = a % n, [y, x] = DIR[d];
      if (on(r + 2 * y, c + 2 * x)) { from[a].push(J.length); J.push({ a, m: a + y * n + x, t: a + 2 * (y * n + x), dir: d }); }
    }
  }
  return { n, cut, on, cells, from, bit, arm, J, G: grid(n) };
}
const BOARDS = [board(5, 1), board(7, 2)];

// Shapes worth dealing, one number per row, bits left to right. All mirror-symmetric, all solvable.
const SHAPES = [[
  [0, 14, 4, 4, 0], [4, 4, 14, 0, 0], [0, 0, 14, 4, 4],   // 5 pegs: a hammer, a nail
  [4, 14, 4, 4, 0], [0, 31, 4, 0, 0], [0, 4, 14, 4, 4],   // 6: a cross, a sword
  [4, 14, 14, 0, 0], [0, 14, 14, 4, 0],   // 7
], [
  [0, 8, 28, 8, 8, 0, 0], [0, 0, 62, 8, 0, 0, 0], [0, 8, 8, 28, 8, 0, 0],   // 6: a cross, a sword
  [28, 28, 8, 0, 0, 0, 0], [0, 0, 28, 28, 8, 0, 0], [0, 0, 0, 8, 28, 28, 0],   // 7: a goblet
  [28, 28, 8, 8, 0, 0, 0], [0, 28, 28, 8, 8, 0, 0], [0, 0, 62, 28, 0, 0, 0],   // 8: an axe
  [0, 8, 8, 62, 8, 8, 0], [0, 28, 62, 8, 0, 0, 0], [0, 0, 62, 28, 8, 0, 0], [0, 0, 28, 62, 8, 0, 0],   // 9: a plus
  [0, 0, 62, 62, 0, 0, 0], [8, 8, 28, 28, 8, 8, 0], [0, 0, 8, 28, 28, 28, 0], [28, 28, 28, 8, 0, 0, 0],   // 10
  [0, 8, 28, 28, 28, 8, 0], [0, 0, 28, 62, 28, 0, 0], [28, 28, 28, 20, 0, 0, 0],   // 11: a lamp, a hearth
  [0, 8, 28, 54, 28, 8, 0], [0, 8, 62, 62, 8, 0, 0], [0, 28, 62, 28, 8, 0, 0],   // 12: a ring
  [8, 8, 28, 28, 28, 8, 8], [0, 0, 54, 62, 54, 0, 0], [0, 28, 28, 8, 28, 28, 0], [0, 20, 28, 28, 28, 20, 0],   // 13: a bow
  [28, 28, 28, 28, 8, 8, 0], [0, 28, 28, 28, 62, 0, 0],   // 14
  [0, 0, 54, 127, 54, 0, 0], [0, 28, 28, 62, 28, 8, 0], [28, 28, 28, 62, 8, 0, 0],   // 15
  [28, 28, 28, 28, 28, 8, 0], [0, 0, 62, 119, 62, 0, 0], [0, 28, 62, 62, 28, 0, 0],   // 16
  [0, 28, 28, 62, 28, 28, 0], [28, 28, 28, 28, 28, 8, 8], [0, 28, 62, 62, 28, 8, 0],   // 17
]];
const count = rows => rows.reduce((k, r) => { for (; r; r &= r - 1) k++; return k; }, 0);
const SIZES = SHAPES.map(l => l.map(count));

/* ---------- the solver: depth first, remembering positions that lead nowhere ---------- */
// -> list of jumps, [] if there is certainly no line, null if it gave up looking
function solve(T, p, max) {
  const b = p.map(v => (v ? 1 : 0)), dead = new Set(), path = [];
  let left = 0, key = 0, nodes = 0;
  for (const c of T.cells) if (b[c]) { left++; key += T.bit[c]; }
  const go = () => {
    if (left === 1) return 1;
    if (dead.has(key)) return 0;
    if (++nodes > max) return -1;
    for (let j = 0; j < T.J.length; j++) {
      const { a, m, t } = T.J[j];
      if (!b[a] || !b[m] || b[t]) continue;
      const d = T.bit[t] - T.bit[a] - T.bit[m];
      b[a] = b[m] = 0; b[t] = 1; key += d; left--; path.push(j);
      const q = go();
      b[a] = b[m] = 1; b[t] = 0; key -= d; left++;
      if (q > 0) return 1;
      path.pop();
      if (q < 0) return -1;
    }
    dead.add(key); return 0;
  };
  const r = go();
  return r > 0 ? path : r < 0 ? null : [];
}

/* ---------- the rule of three ----------
   Colour the holes in slanting stripes, a, b, c, a, b, c. A jump takes a peg from two of the colours and gives one to the third, so all three counts
   change between odd and even together, for ever. One peg alone is one odd and two even: where all three are odd or all three are even, no jumps
   will ever leave a single peg. The same for the stripes that slant the other way. */
function barred(T, p) {
  for (const way of [1, 2]) {
    let odd = 0;
    for (const c of T.cells) if (p[c]) odd ^= 1 << (((c / T.n) | 0) + way * (c % T.n)) % 3;
    if (odd === 0 || odd === 7) return true;
  }
  return false;
}

/* ---------- dealing ---------- */
const lines = new Map();
function shapeLine(k, i) {        // the shapes never change, so each is solved once
  const id = k + '/' + i, T = BOARDS[k];
  if (!lines.has(id)) {
    const p = Array(T.n * T.n).fill(0);
    SHAPES[k][i].forEach((row, r) => { for (let c = 0; c < T.n; c++) if (row >> c & 1) p[r * T.n + c] = 1; });
    lines.set(id, { p, sol: solve(T, p, 20000) });
  }
  return lines.get(id);
}
const turned = (n, i, q) => {     // one of the eight ways to lay a square down
  let r = (i / n) | 0, c = i % n;
  if (q & 1) c = n - 1 - c;
  if (q & 2) r = n - 1 - r;
  return q & 4 ? c * n + r : r * n + c;
};
function backwards(T, rng, jumps) {
  const p = Array(T.n * T.n).fill(0), sol = [];
  p[rng.pick(T.cells.filter(c => T.arm[c] > 1))] = 1;
  while (sol.length < jumps) {
    const can = [];
    T.J.forEach((j, i) => { if (p[j.t] && !p[j.a] && !p[j.m]) can.push(i); });
    if (!can.length) break;
    const i = rng.pick(can), j = T.J[i];
    p[j.t] = 0; p[j.a] = p[j.m] = 1; sol.unshift(i);
  }
  return { p, sol };
}
function grace(T, p) {            // compact and nearly symmetric looks meant
  const on = T.cells.filter(c => p[c]), n = T.n;
  let touch = 0, best = 0;
  for (const c of on) { if (c % n < n - 1 && p[c + 1]) touch++; if (p[c + n]) touch++; }
  for (let ax = n - 3; ax <= n + 1; ax++) {
    let h = 0, v = 0;
    for (const i of on) {
      const r = (i / n) | 0, c = i % n, c2 = ax - c, r2 = ax - r;
      if (c2 >= 0 && c2 < n && p[r * n + c2]) h++;
      if (r2 >= 0 && r2 < n && p[r2 * n + c]) v++;
    }
    best = Math.max(best, h, v);
  }
  return (touch + 1.4 * best) / on.length;
}
// a peg's number is the hole it started from, plus one; it keeps it for life
// `odd` is the number of the one peg too many, on a board that was dealt with one
const fresh = (k, p, sol) => ({ k, p: p.map((v, i) => (v ? i + 1 : 0)), sel: -1, top: 0, hist: [], sol, main: [], dead: 0 });

/* ---------- playing ---------- */
const left = s => s.p.reduce((n, v) => n + (v ? 1 : 0), 0);
const legal = (s, i) => { const j = BOARDS[s.k].J[i]; return !!(s.p[j.a] && s.p[j.m] && !s.p[j.t]); };
const jumpsOf = (s, c) => (c < 0 || !s.p[c] ? [] : BOARDS[s.k].from[c].filter(i => legal(s, i)));
const stuck = s => !BOARDS[s.k].J.some((j, i) => legal(s, i));

function think(s, max = 9000) {
  if (left(s) > 1 && barred(BOARDS[s.k], s.p)) { s.sol = []; s.dead = 1; return; }
  const r = left(s) > 1 ? solve(BOARDS[s.k], s.p, max) : [];
  s.sol = r || []; s.dead = r && !r.length && left(s) > 1 ? 1 : 0;
}
function jump(s, i, ctx) {
  const j = BOARDS[s.k].J[i], v = ctx.v;
  if (s.sol[0] === i) s.sol = s.sol.slice(1);
  else {
    if (s.sol.length) s.main = [s.hist.length, ...s.sol];   // where the winning line was left
    s.sol = [];
  }
  const known = s.sol.length;
  s.hist.push(i, s.p[j.m]);
  s.top = s.p[j.t] = s.p[j.a]; s.p[j.a] = s.p[j.m] = 0;
  if (!known && !s.dead) think(s);          // once it is certain, no jump changes it
  s.sel = jumpsOf(s, j.t).length ? j.t : -1;
  v.left = j.a; v.took = ctx.now; ctx.sound('place');
}
function undo(s, ctx) {
  if (!s.hist.length) { ctx.sound('no'); return false; }
  const gone = s.hist.pop(), i = s.hist.pop(), j = BOARDS[s.k].J[i];
  s.top = s.p[j.a] = s.p[j.t]; s.p[j.m] = gone; s.p[j.t] = 0; s.sel = -1;
  if (s.main.length && s.main[0] === s.hist.length) { s.sol = s.main.slice(1); s.main = []; s.dead = 0; }
  else if (s.sol.length) { s.sol = [i, ...s.sol]; }
  else think(s);
  ctx.v.left = j.t; ctx.sound('slide');
  return true;
}
// After a boon there is always a way to win. If the peg taken was one too many, others go with it.
function lift(s, cells) {
  let extra = 0;
  for (const c of cells) if (left(s) > 1) s.p[c] = 0;
  const T = BOARDS[s.k], n = T.n, c0 = cells[0];
  const far = c => Math.hypot(((c / n) | 0) - ((c0 / n) | 0), c % n - c0 % n);
  for (;;) {
    think(s, 5000);
    if (left(s) < 2 || s.sol.length) break;
    const near = T.cells.filter(c => s.p[c]).sort((a, b) => far(a) - far(b) || a - b);
    const ok = near.find(c => { const p = s.p.slice(); p[c] = 0; return left(s) === 2 || (solve(T, p, 800) || []).length; });
    s.p[ok ?? near[0]] = 0; extra++;
  }
  s.sel = -1; s.hist = []; s.main = [];
  return extra;
}
const beside = (s, c) => {
  const T = BOARDS[s.k], n = T.n, r = (c / n) | 0, x = c % n;
  const near = Object.values(DIR).filter(([dy, dx]) => T.on(r + dy, x + dx)).map(([dy, dx]) => (r + dy) * n + x + dx).filter(i => s.p[i]);
  if (near.length) return near;
  const all = T.cells.filter(i => s.p[i]);
  const d = i => Math.hypot(((i / n) | 0) - r, i % n - x);
  return all.sort((a, b) => d(a) - d(b) || a - b).slice(0, 1);
};
/** No single peg can be left any more, and no going back would help either. */
const sealedIn = s => left(s) > 1 && barred(BOARDS[s.k], s.p);
const apart = (n, a, b) => Math.hypot(((a / n) | 0) - ((b / n) | 0), a % n - b % n);
const ways = new Map();
/** The one peg too many: without it the rest can come down to one. The one that was dealt as such, if it stands; else the one whose going leaves the
    finest shape. As a cell. */
function odd(s) {
  const T = BOARDS[s.k], mark = s.odd ? s.p.indexOf(s.odd) : -1, id = s.k + s.p.map((v, i) => (!v ? 0 : i === mark ? 2 : 1)).join('');
  if (ways.has(id)) return ways.get(id);
  const all = T.cells.filter(c => s.p[c]).map(c => { const p = s.p.slice(); p[c] = 0; return { c, p, g: c === mark ? 99 : grace(T, p) }; }), free = all.filter(o => left(s) === 2 || !barred(T, o.p)).sort((a, b) => b.g - a.g || a.c - b.c);
  let nodes = 4000, best = null;
  for (const o of free) { if (left(s) === 2 || (solve(T, o.p, Math.min(900, nodes)) || []).length) { best = o; break; } if ((nodes -= 900) <= 0) break; }
  const c = (best || free[0] || all[0]).c; if (ways.size > 3000) ways.clear(); ways.set(id, c); return c;
}
/** Near the end of a board that cannot come down to one: the peg that is too many, as a cell. A thread of gold lies round its foot. */
const extra = s => (s.dead && left(s) < 5 && sealedIn(s) && !stuck(s) ? odd(s) : -1);
/** The peg that stands most alone. */
function stranded(s) {
  const mark = s.odd ? s.p.indexOf(s.odd) : -1; if (mark >= 0 && sealedIn(s)) return mark;
  const T = BOARDS[s.k], all = T.cells.filter(c => s.p[c]), m = (T.n * T.n - 1) / 2, q = c => Math.min(9, ...all.filter(x => x !== c).map(x => apart(T.n, c, x))) + apart(T.n, c, m) / 100;
  const free = sealedIn(s) && left(s) > 2 ? all.filter(c => { const p = s.p.slice(); p[c] = 0; return !barred(T, p); }) : all;
  return (free.length ? free : all).reduce((a, c) => (q(c) > q(a) + 1e-9 ? c : a));
}
/** Without the pegs in `off`: how many jumps have to be taken back before the rest can come down to one, with five jumps still to find? If there never were as many: the most there are. Null if nothing helps. */
const ENOUGH = 6;
function rewind(s, off, most) {
  const T = BOARDS[s.k], p = s.p.slice(), hist = s.hist.slice(); let few = null;
  for (let back = 0; back <= most; back++) {
    const q = p.map(v => (off.includes(v) ? 0 : v)), n = q.reduce((a, v) => a + (v ? 1 : 0), 0); 
    if (n > 1) {                                                                           // one left at once would be no game: then a jump more is taken back
      if (barred(T, q)) return few;                                                        // and it stays so, however far back
      const sol = solve(T, q, 1500); if (sol && sol.length) { few = { p: q, back, sol, n }; if (n >= ENOUGH) return few; }
    }
    if (!hist.length) return few;
    const gone = hist.pop(), j = T.J[hist.pop()]; p[j.a] = p[j.t]; p[j.m] = gone; p[j.t] = 0;
  }
  return null;
}
const cellOf = (s, id) => (id[0] === 'h' ? +id.slice(1) : s.p.indexOf(+id.slice(1)));

/* ---------- look ---------- */
// a mineral for the upright arms, the level arms, the plus in the middle and its corners;
// the second choice where the board has that colour already
const ARMS = [[M.carnelian, M.amethyst], [M.turquoise, M.rose], [M.shell, M.lapis], [M.jasper, M.malachite]];
const armMemo = new Map();
function minerals(tint) {
  if (!armMemo.has(tint)) {
    const p = lab(tint), far = c => { const q = lab(c); return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > .13; };
    armMemo.set(tint, ARMS.map(l => l.find(far) || l[0]));
  }
  return armMemo.get(tint);
}
const quiet = (pal, t) => mix(pal.bg, pal.tint, t);
// in the round, as fractions of a cell: how deep a hole is, how high in a peg its board lies, how far a chosen peg is drawn out
const HOLE = .24, SEAT = .465, DRAWN = .34, LEAP = .95;
/** 0 to 1 and back, as this peg is chosen or let go. */
function drawn(v, id, on, now) {
  const m = v.drawn ||= new Map(); let q = m.get(id);
  if (!q) m.set(id, q = { on, t0: -1e9 });
  if (q.on !== on) { q.t0 = now - Math.max(0, 170 - (now - q.t0)); q.on = on; }
  const p = v.calm ? 1 : easeOut(clamp((now - q.t0) / 170)); return on ? p : 1 - p;
}

export default {
  id: 'pegs', name: 'Peg solitaire', age: 'Versailles, 1697',
  rule: 'Jump a peg over its neighbour into an empty hole to take the neighbour off. Leave a single peg.',
  boonRule: 'Win inside a peg to lift it off, or inside a hole to clear the pegs beside it, and the board can always still be won.',
  keys: ['z'],
  undo: a => a.type === 'key' ? a.key === 'z' : a.type === 'tap' && !a.slot && a.x < 330 && a.y > 670,   // may take back even the losing jump

  init(rng, { hard }) {
    const jumps = Math.round(hard < .3 ? 3 + 10 * hard : 6 + 11 * (hard - .3)) + rng.int(2);
    const k = hard < .2 ? 0 : 1, T = BOARDS[k];
    const near = SIZES[k].map((c, i) => [Math.abs(c - 1 - jumps), i]).filter(([d]) => d < 2).map(([, i]) => i);
    if (near.length && rng.chance(.62)) {
      const { p, sol } = shapeLine(k, rng.pick(near)), q = rng.int(8), out = p.map(() => 0);
      p.forEach((v, i) => { if (v) out[turned(T.n, i, q)] = 1; });
      return fresh(k, out, sol.map(i => { const j = T.J[i], a = turned(T.n, j.a, q), t = turned(T.n, j.t, q); return T.from[a].find(x => T.J[x].t === t); }));
    }
    let best = null, top = -1;
    for (let i = 0; i < 26; i++) {
      const d = backwards(T, rng, jumps), g = grace(T, d.p) + (d.sol.length < jumps ? -9 : 0);
      if (g > top || !best) { best = d; top = g; }
    }
    return fresh(k, best.p, best.sol);
  },
  near(rng, { hard }) {
    const k = hard < .2 ? 0 : 1, T = BOARDS[k], i = rng.int(T.J.length), j = T.J[i];
    const p = Array(T.n * T.n).fill(0); p[j.a] = p[j.m] = 1;
    return { s: fresh(k, p, [i]), home: 'p' + (rng.pick([j.a, j.m]) + 1) };
  },

  /** One peg too many. All the jumps can be made, and it is still there. */
  sealed(rng, { hard }) {
    for (;;) {
      const s = this.init(rng, { hard }), T = BOARDS[s.k], n = T.n, used = new Set(s.sol.map(i => T.J[i].t)), on = T.cells.filter(c => s.p[c]);
      const can = T.cells.filter(c => { if (s.p[c] || used.has(c) || !on.some(x => apart(n, c, x) < 2.3)) return false; const p = s.p.slice(); p[c] = 1; return barred(T, p); });
      if (!can.length) continue;
      const c = rng.pick(can); s.p[c] = c + 1; s.sol = []; s.dead = 1; s.odd = c + 1;
      const t = { ...s, p: s.p.slice(), hist: [], main: [] }; if (odd(s) !== c || lift(t, [c])) continue;
      return { s, key: 'p' + s.odd };
    }
  },
  shut(s) { return s.dead && left(s) > 1 ? 'p' + s.p[odd(s)] : null; },
  wound(s) { return 'p' + s.p[stranded(s)]; },
  /** The peg comes off, and as many jumps are taken back as it needs for the rest to come down to one. */
  revive(s, id, ctx) {
    const T = BOARDS[s.k], c = cellOf(s, id), cells = c >= 0 && s.p[c] ? [c] : beside(s, Math.max(0, c)), off = cells.map(i => s.p[i]);
    let best = rewind(s, off, 99), k = off.length;
    if (!best || best.back > 4) for (const x of T.cells.filter(i => s.p[i] && !off.includes(s.p[i])).sort((a, b) => apart(T.n, a, cells[0]) - apart(T.n, b, cells[0]) || a - b)) {
      const q = rewind(s, [...off, s.p[x]], best ? best.back - 3 : 99); if (q && (!best || q.n >= Math.min(ENOUGH, best.n))) { best = q; k = off.length + 1; }      // another one goes with it, where that saves three jumps
    }
    if (!best || best.n < ENOUGH) { const q = rewind(s, [], 99); if (q && (!best || q.n > best.n)) { best = q; k = 0; } }      // too few would be left: they all stay, and only the jumps are taken back
    if (!best) { lift(s, cells); return 'The board opens again.'; }
    Object.assign(s, { p: best.p, sol: best.sol, sel: -1, top: 0, hist: [], main: [], dead: 0 }); delete ctx.v.left;
    const back = best.back > 1 ? `the last ${best.back} jumps are taken back` : 'the last jump is taken back';
    if (!k) return back[0].toUpperCase() + back.slice(1) + '.';
    return (k === 1 ? 'The peg is lifted off' : `${k === 2 ? 'Two' : k === 3 ? 'Three' : k} pegs are lifted off`) + (best.back ? `, and ${back}.` : ', and there is a jump again.');
  },

  slots(s, pal, v) {
    const T = BOARDS[s.k], G = T.G, pad = G.s * .025, col = minerals(pal.tint), holes = [], pegs = [];
    for (const c of T.cells) {
      const [x, y] = G.at(c % T.n, (c / T.n) | 0), at = { x: x + pad, y: y + pad, s: G.s - 2 * pad }, id = s.p[c];
      if (id) {
        const e = { id: 'p' + id, ...at, tint: col[T.arm[id - 1]], label: 'a peg' };
        id === s.top ? pegs.push(e) : pegs.unshift(e);
      } else holes.push({ id: 'h' + c, ...at, tint: T.arm[c] > 1 ? pal.cell2 : pal.cell, label: 'an empty hole', ...(v && v.left === c ? { enter: 'none' } : {}) });
    }
    return holes.concat(pegs);
  },

  relief: { inset: .585 },
  slot3(THREE, k, m, s, v, now) {
    const id = k.id, u = k.s / 1000, lift = raised(v, id) * u;
    if (id[0] === 'h') return place(THREE, m, lift * .15);
    const c = cellOf(s, id), G = BOARDS[s.k].G, d = Math.hypot(m[4] - k.x, m[5] - k.y) / (2 * G.s), hop = v.calm ? 0 : clamp(d);
    if (c < 0) return place(THREE, m, lift + (v.calm ? 0 : .7 * u * ((now - v.took) / 260) ** 2));                        // taken: it is drawn out as it goes
    return place(THREE, m, lift + u * (DRAWN * drawn(v, id, s.sel === c, now) * (1 - hop) + LEAP * 4 * hop * (1 - hop)), 1, hop * (1 - hop) * .5);
  },
  /** The board in the round: squares of stone laid close, each with a hole drilled in it. */
  base3(g, s, pal) {
    const T = BOARDS[s.k], { cut, G } = T, w = G.s * cut, e = 960 - w, hand = s.sel >= 0 ? jumpsOf(s, s.sel).map(i => T.J[i].t) : [], can = s.hist.length, back0 = s.dead && !sealedIn(s), x0 = extra(s);
    g.fillStyle = mix(pal.bg, M.bitumen, .5); g.at(-60, 11); g.fillRect(0, 0, 1000, 1000); g.at();
    g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    for (const c of T.cells) {
      const [x, y] = G.at(c % T.n, (c / T.n) | 0), o = { x: x + G.s / 2, y: y + G.s / 2, s: G.s * .985, z: 0 };
      g.solid('drilled', { ...o, color: mix(T.arm[c] > 1 ? pal.cell2 : pal.cell, pal.tint, .12) }); g.solid('drilled nail', { ...o, color: hand.includes(c) ? M.gold : mix(pal.tint, M.shell, .5) });
      if (c === x0) { g.at(1, 5); g.glow = 1; ring(g, o.x, o.y, G.s * .452, G.s * .026, M.gold); g.glow = 0; g.at(); }
    }
    for (const [x, y] of [[40, 40], [e, 40], [e, e], [40, e]]) {
      const back = x === 40 && y === e, o = { x: x + w / 2, y: y + w / 2, s: w * .985, z: 0 }; g.solid('corner stone', { ...o, color: quiet(pal, .3) });
      if (!back) { g.solid('corner flower', { ...o, z: -.03 * o.s, color: quiet(pal, .62), rim: mix(pal.tint, M.shell, .55) }); continue; }
      const c = back0 ? pal.accent : can ? pal.ink : quiet(pal, .6), r = w * .17, a = -Math.PI * .6, cx = o.x, cy = o.y;
      g.at(-.032 * w, .04 * w); g.glow = back0 ? .8 : 0; if (back0 || can) ring(g, cx, cy, w * .345, w * .022, back0 ? c : mix(pal.tint, M.shell, .5));
      g.at(-.032 * w, .075 * w); g.strokeStyle = c; g.lineWidth = w * .075; g.lineCap = 'butt'; g.beginPath(); g.arc(cx, cy, r, a, Math.PI * .8); g.stroke();
      g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.rotate(-Math.PI * .1); poly(g, [[-w * .14, 0], [w * .03, -w * .11], [w * .03, w * .11]], c); g.restore(); g.at(); g.glow = 0;
    }
  },
  base(g, s, pal) {
    if (g.carve) return this.base3(g, s, pal);
    tray(g, pal);
    const { cut, G } = BOARDS[s.k], w = G.s * cut, o = 40, e = 1000 - o - w, p = w * .06, back0 = s.dead && !sealedIn(s);
    // the corners of the cross are free: three quiet flowers, and the way back
    for (const [x, y] of [[o, o], [e, o], [e, e], [o, e]]) {
      const back = x === o && y === e, can = back && s.hist.length;
      const cx = x + w / 2, cy = y + w / 2, low = quiet(pal, .12), mark = quiet(pal, .36);
      g.fillStyle = low; rr(g, x + p, y + p, w - 2 * p, w - 2 * p, w * .1); g.fill();
      if (fine(g, w, 14)) ring(g, cx, cy, w * .33, w * .025, mark);
      if (back) {
        const c = back0 ? pal.accent : can ? pal.ink : mark, r = w * .145, a = -Math.PI * .6;
        if (can) disc(g, cx, cy, w * .33, !back0 ? quiet(pal, .4) : lab(c)[0] > .6 ? mix(pal.bg, M.bitumen, .6) : quiet(pal, .85));
        if (back0) ring(g, cx, cy, w * .33, w * .03, c);            // no way to win from here: go back
        g.strokeStyle = c; g.lineWidth = w * .06; g.lineCap = 'butt';
        g.beginPath(); g.arc(cx, cy, r, a, Math.PI * .8); g.stroke();
        g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.rotate(-Math.PI * .1);
        poly(g, [[-w * .12, 0], [w * .025, -w * .095], [w * .025, w * .095]], c);
        g.restore();
      } else if (fine(g, w, 14)) rosette(g, cx, cy, w * .25, mark, low);
    }
  },

  cell(g, s, slot, pal, v) {
    if (g.carve) {
      if (slot.id[0] === 'h') { g.top = -1000 * HOLE + 6; return; }
      const c = cellOf(s, slot.id), up = s.sel >= 0 && s.sel === c, last = left(s) === 1, t = slot.tint, dark = lab(t)[0] < .64;
      g.solid('peg', { z: 0, color: t, rim: up || last ? M.gold : mix(t, dark ? M.shell : M.bitumen, dark ? .6 : .55) });
      if (last) g.solid('peg crown', { z: 0, color: M.gold, glow: .4 }); g.top = 1000 * SEAT; return;
    }
    tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 130); },

  face(g, s, slot, pal, v, now) {
    const c = cellOf(s, slot.id), T = BOARDS[s.k], t = slot.tint;
    if (slot.id[0] === 'h') {
      const aim = s.sel >= 0 && jumpsOf(s, s.sel).some(i => T.J[i].t === c);
      if (g.carve) { if (aim) g.solid('hole ring', { z: 0, color: pal.accent, glow: 1.1 }); g.top = 0; return; }
      disc(g, 500, 500, 332, mix(t, pal.dark ? M.shell : M.bitumen, .16));      // the worn lip, then the hollow
      disc(g, 500, 500, 304, mix(t, M.bitumen, .52));
      if (fine(g, 304, 10)) disc(g, 500, 524, 268, mix(t, M.bitumen, .64));
      if (aim) { ring(g, 500, 500, 328, 84, pal.accent); disc(g, 500, 500, 100, pal.accent); }
      return;
    }
    if (g.carve) { g.top = 510; return; }
    const up = s.sel >= 0 && s.sel === c, last = left(s) === 1, dark = mix(t, M.bitumen, .68), y = up ? 455 : 490, r = up ? 378 : 350;
    const no = v && v.no && v.no.c === c && now ? clamp((now - v.no.t0) / 320) : 1;
    g.save(); if (no < 1) g.translate(Math.sin(no * 19) * 60 * (1 - no), 0);
    disc(g, 500, y + (up ? 90 : 38), r, dark);
    disc(g, 500, y, r, shade(t, .035));
    if (fine(g, r, 10)) {                       // polish: a paler belly, a glint
      disc(g, 500, y + r * .1, r * .8, shade(t, -.02));
      disc(g, 500, y + r * .02, r * .72, shade(t, .035));
      g.strokeStyle = mix(t, '#ffffff', .6); g.lineWidth = r * .13; g.lineCap = 'round';
      g.beginPath(); g.arc(500, y, r * .74, Math.PI * 1.1, Math.PI * 1.42); g.stroke();
    }
    if (c === extra(s)) ring(g, 500, 528, 392, 22, M.gold);
    if (up) ring(g, 500, y, r, 62, jumpsOf(s, c).length ? pal.accent : pal.soft);
    if (last) { const on = lab(pal.accent)[0] > .6 ? dark : shade(t, .035); disc(g, 500, y, r * .86, on); rosette(g, 500, y, r * .78, pal.accent, on); }
    g.restore();
  },

  act(s, a, ctx) {
    const T = BOARDS[s.k], refuse = c => { ctx.v.no = { c, t0: ctx.now }; ctx.sound('no'); };
    if (a.type === 'key') return a.key === 'z' && undo(s, ctx);
    const c = a.slot ? cellOf(s, a.slot) : -1;
    if (a.type === 'swipe') {
      const i = jumpsOf(s, c).find(i => T.J[i].dir === a.dir);
      if (i !== undefined) jump(s, i, ctx);
      else if (c >= 0 && s.p[c]) { s.sel = c; refuse(c); }
      else return false;
      return true;
    }
    if (a.type !== 'tap') return false;
    if (c < 0) {
      const w = T.G.s * T.cut + 40;
      return a.x < w && a.y > 1000 - w ? undo(s, ctx) : false;
    }
    if (s.p[c]) {
      s.sel = s.sel === c ? -1 : c;
      if (s.sel >= 0 && !jumpsOf(s, c).length) refuse(c); else ctx.sound('tick');
      return true;
    }
    const i = jumpsOf(s, s.sel).find(i => T.J[i].t === c);
    if (i !== undefined) { jump(s, i, ctx); return true; }
    if (s.sel < 0) return false;
    s.sel = -1; ctx.sound('no'); return true;
  },
  status(s) { return left(s) < 2 ? 'won' : stuck(s) ? 'lost' : null; },

  boon(s, id) {
    const c = cellOf(s, id);
    if (left(s) < 2 || c < 0) return 'Only one peg was left already.';
    const cells = s.p[c] ? [c] : beside(s, c), n = left(s), was = s.dead, k = lift(s, cells), off = n - left(s);
    if (left(s) === 1) return n === 2 && was ? 'The one peg too many is gone.' : 'Only one peg is left.';
    if (was && !k) return `${off > 1 ? 'The pegs around the hole come' : 'The peg comes'} off, and now the rest can come down to one.`;
    if (s.p[c] || id[0] === 'h') return off === 1 ? 'The nearest peg comes off the board.' : `${off} pegs around the hole come off.`;
    return k ? `The peg is lifted off, and ${k === 1 ? 'one more goes' : k + ' more go'} with it to keep the board winnable.` : 'The peg is lifted off the board.';
  },
  stake(s, id) {
    if (left(s) < 2) return 'nothing changes, because only one peg is left';
    if (s.dead && left(s) > 2 && id === this.shut(s)) return 'the one peg too many comes off, and the rest can come down to one';
    if (id[0] === 'p') return left(s) === 2 ? 'the peg around you comes off, leaving a single peg' : 'the peg around you is lifted off the board';
    return beside(s, cellOf(s, id)).length > 1 ? 'the pegs beside this hole come off the board' : 'the peg nearest this hole comes off the board';
  },
  auto(s) {
    if (!s.sol.length) return null;
    const T = BOARDS[s.k], j = T.J[s.sol[0]];
    return s.sel === j.a ? { type: 'tap', slot: 'h' + j.t } : { type: 'tap', slot: 'p' + s.p[j.a], to: 'h' + j.t };
  },
};
