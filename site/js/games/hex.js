// Hex. A floor of six-sided pillars, five to seven in a row. You join left and right, they join top and bottom, and
// one of you always does: whoever is stopped is stopped by the other's chain.
// s.b: a cell for every pillar, row by row, 0 free, 1 yours, 2 theirs. A slot is the square on top of a pillar.
import { M, tray, tile, disc, ring, line, poly, mix, shade, lab, fine, clamp, lerp, easeOut } from '../lib.js';

/* ---------- the floor ---------- */
// The rhombus lies askew, its long axis along the diagonal of the board: so the pillars are a fifth larger than if it lay flat.
const RAD = Math.PI / 180, dir = a => [Math.cos(a * RAD), Math.sin(a * RAD)], W = Math.sqrt(3), U = dir(15), V = dir(75), CORNERS = [45, 105, 165, 225, 285, 345].map(dir);
const GAP = .1, BAND = .4;                            // between the pillars and the border, and how wide that is, in radii of a pillar
/** The border of the left side in radii, drawn from the sharp corner of the rhombus to the blunt one. */
function border(at, n) {
  const e = dir(165), g = GAP * 1.155, on = (p, a, r) => { const d = dir(a); return [p[0] + d[0] * r, p[1] + d[1] * r]; }, out = [], push = (p, a) => { const q = on(p, a, 1); out.push([q[0] + e[0] * g, q[1] + e[1] * g]); };
  const first = at(0, 0), last = at(n - 1, 0), far = 1 + g + BAND, t = GAP * .5; push(first, 225); for (let r = 0; r < n; r++) { push(at(r, 0), 165); if (r < n - 1) push(at(r, 0), 105); }
  const mid = on(last, 135, W / 2 + GAP), side = (p, a) => { const d = dir(a); return [p[0] + d[0] * t, p[1] + d[1] * t]; }; out.push(side(mid, 225));
  // the blunt end is cut along the line where the two borders meet; the sharp one loses its tip
  const tip = far / Math.cos(30 * RAD); out.push(side(on(last, 135, tip), 225)); const D = 1 + g + BAND * 1.25; out.push(on(on(first, 225, D), 135, (far - D * .5) / Math.cos(30 * RAD))); out.push(side(on(first, 225, D), 135)); out[0] = side(on(first, 225, 1 + GAP), 135); return out;
}
function make(n) {
  const m = (n - 1) / 2, unit = (r, c) => [((c - m) * U[0] + (r - m) * V[0]) * W, ((c - m) * U[1] + (r - m) * V[1]) * W], left = border(unit, n), N = n * n;
  const R = 474 / Math.max(...left.flat().map(Math.abs)), P = Array.from({ length: N }, (_, i) => unit(i / n | 0, i % n).map(x => 500 + x * R)), near = P.map((_, i) => { const r = i / n | 0, c = i % n; return [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]].map(([a, b]) => [r + a, c + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => a * n + b); });
  // two cells that share two others hold together: whoever cuts one way leaves the other
  const span = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [a, b, p, q] of [[1, 1, [1, 0], [0, 1]], [2, -1, [1, 0], [1, -1]], [1, -2, [0, -1], [1, -1]]]) { const x = r + a, y = c + b; if (x < n && y >= 0 && y < n) span.push([r * n + c, x * n + y, (r + p[0]) * n + c + p[1], (r + q[0]) * n + c + q[1]]); }
  const bands = [left, left.map(([x, y]) => [-x, -y]), left.map(([x, y]) => [y, x]), left.map(([x, y]) => [-y, -x])].map(l => l.map(([x, y]) => [500 + x * R, 500 + y * R]));
  const e = dir(165), studs = Array.from({ length: n - 1 }, (_, r) => { const p = unit(r, 0), k = .5 + (.5 + BAND) * .52 + GAP * .6; return [p[0] + V[0] * W / 2 + e[0] * k, p[1] + V[1] * W / 2 + e[1] * k]; });
  const nails = [studs, studs.map(([x, y]) => [-x, -y]), studs.map(([x, y]) => [y, x]), studs.map(([x, y]) => [-y, -x])].map(l => l.map(([x, y]) => [500 + x * R, 500 + y * R]));
  return { n, N, R, S: R * 1.19, P, near, span, bands, nails, links: P.flatMap((_, i) => near[i].filter(j => j > i).map(j => [i, j])), high: P.map((_, i) => ((Math.imul(i + 3, 2654435761) >>> 13) % 97) / 97) };
}
const BOARD = { 5: make(5), 6: make(6), 7: make(7) };

/* ---------- who is joined ---------- */
/** The shortest chain of `who` from side to side, or null. */
function chain(b, n, who) {
  const G = BOARD[n], from = new Int8Array(G.N).fill(-2), todo = []; for (let k = 0; k < n; k++) { const i = who === 1 ? k * n : k; if (b[i] === who) { from[i] = -1; todo.push(i); } }
  for (let q = 0; q < todo.length; q++) { const i = todo[q]; if (who === 1 ? i % n === n - 1 : i >= G.N - n) { const out = []; for (let j = i; j >= 0; j = from[j]) out.push(j); return out.reverse(); } for (const j of G.near[i]) if (b[j] === who && from[j] === -2) { from[j] = i; todo.push(j); } }
  return null;
}
const joined = (b, n, who) => { for (let k = 0; k < n; k++) if (b[who === 1 ? k * n : k] === who) return !!chain(b, n, who); return false; };

/* ---------- thinking ---------- */
// The board as an electric circuit: a current runs from side to side, through your stones easily, through free cells not so well, through theirs not at all.
// Whoever has the stronger current is ahead, and the cells that carry most of both are the ones to fight for.
const BW = 14, A = new Float64Array(49 * BW), X = new Float64Array(49), F = [null, new Float64Array(49), new Float64Array(49)], E1 = new Float64Array(49), E2 = new Float64Array(49);
/** The current of `who` from side to side. flow: also how much of it each cell carries. */
function current(b, n, who, flow) {
  const G = BOARD[n], N = G.N, foe = 3 - who, res = i => (b[i] === who ? .06 : 1); A.fill(0); X.fill(0); E1.fill(0); E2.fill(0);
  const tie = (i, j, g) => { A[i * BW] += g; A[j * BW] += g; A[i * BW + j - i] -= g; };
  for (const [i, j] of G.links) if (b[i] !== foe && b[j] !== foe) tie(i, j, 1 / (res(i) + res(j)));
  for (const [i, j, p, q] of G.span) if (b[i] !== foe && b[j] !== foe && !b[p] && !b[q]) tie(i, j, 1 / (res(i) + res(j) + .35));
  for (let k = 0; k < n; k++) { const i = who === 1 ? k * n : k, j = who === 1 ? k * n + n - 1 : N - n + k; if (b[i] !== foe) { E1[i] += 1 / res(i); } if (b[j] !== foe) { E2[j] += 1 / res(j); } }
  for (let k = 0; k < n - 1; k++) {        // from the second row the side can be reached in two ways
    const i = who === 1 ? k * n + 1 : n + k, p = who === 1 ? k * n : k, q = p + (who === 1 ? n : 1); if (b[i] !== foe && !b[p] && !b[q]) E1[i] += 1 / (res(i) + .35);
    const j = who === 1 ? (k + 1) * n + n - 2 : N - 2 * n + k + 1, r = who === 1 ? k * n + n - 1 : N - n + k, s = r + (who === 1 ? n : 1); if (b[j] !== foe && !b[r] && !b[s]) E2[j] += 1 / (res(j) + .35);
  }
  for (let i = 0; i < N; i++) { A[i * BW] += E1[i] + E2[i]; X[i] = E1[i]; }
  for (let j = 0; j < N; j++) { const D = A[j * BW]; if (D < 1e-9) continue; const top = Math.min(BW - 1, N - 1 - j); for (let d = 1; d <= top; d++) { const a = A[j * BW + d]; if (!a) continue; const l = a / D; for (let k = d; k <= top; k++) A[(j + d) * BW + k - d] -= l * A[j * BW + k]; X[j + d] -= l * X[j]; } }
  for (let j = N - 1; j >= 0; j--) { const D = A[j * BW]; if (D < 1e-9) { X[j] = 0; continue; } let x = X[j]; const top = Math.min(BW - 1, N - 1 - j); for (let k = 1; k <= top; k++) x -= A[j * BW + k] * X[j + k]; X[j] = x / D; }
  let I = 0; for (let i = 0; i < N; i++) I += E1[i] * (1 - X[i]);
  if (flow) { flow.fill(0); if (I > 1e-9) { const run = (i, j, g) => { const c = Math.abs(X[i] - X[j]) * g; flow[i] += c; flow[j] += c; }; for (const [i, j] of G.links) if (b[i] !== foe && b[j] !== foe) run(i, j, 1 / (res(i) + res(j))); for (const [i, j, p, q] of G.span) if (b[i] !== foe && b[j] !== foe && !b[p] && !b[q]) { const g = 1 / (res(i) + res(j) + .35), c = Math.abs(X[i] - X[j]) * g; flow[i] += c; flow[j] += c; flow[p] += c * .5; flow[q] += c * .5; } for (let i = 0; i < N; i++) flow[i] = (flow[i] + E1[i] * (1 - X[i]) + E2[i] * X[i]) / I; } }
  return I;
}
/** How far ahead `who` is: 0 even, 1 a good deal. Orders the free cells by how much hangs on them. */
function worth(b, n, who, order) {
  const a = current(b, n, who, order && F[1]), z = current(b, n, 3 - who, order && F[2]); if (order) { order.length = 0; for (let i = 0; i < b.length; i++) if (!b[i]) order.push(i); const p = F[1], q = F[2]; order.sort((i, j) => p[j] + q[j] - p[i] - q[i]); }
  return Math.log((a + 1e-4) / (z + 1e-4));
}
const WON = 50;
/** What the board is worth to `who`, who is to move, `wide[d]` cells tried at each depth. */
function seek(b, n, who, wide, d, lo, hi) {
  const order = []; const v = worth(b, n, who, d < wide.length ? order : null); if (d >= wide.length || !order.length) return v;
  let top = -1e9; for (let k = 0; k < order.length && k < wide[d]; k++) { const i = order[k]; b[i] = who; const w = k < 3 && joined(b, n, who) ? WON - d : -seek(b, n, 3 - who, wide, d + 1, -hi, -lo); b[i] = 0; if (w > top) { top = w; if (w > lo) lo = w; if (lo >= hi) break; } }
  return top;
}
/** The best cell for `who`. slip(): how wrong it is about each. */
function best(b, n, who, wide, slip) {
  b = b.slice(); const order = []; worth(b, n, who, order); let at = order[0] ?? -1, top = -1e9;
  for (const i of order) { b[i] = who; const j = joined(b, n, who); b[i] = 0; if (j) return { i, score: WON }; }
  for (let k = 0; k < order.length && k < wide[0]; k++) { const i = order[k], e = slip ? slip() : 0; b[i] = who; const v = e - seek(b, n, 3 - who, wide, 1, -1e9, slip ? 1e9 : -top); b[i] = 0; if (v > top) { top = v; at = i; } }
  return { i: at, score: top };
}
function reply(s, rng) {
  const h = s.hard, free = s.b.map((p, i) => i).filter(i => !s.b[i]);
  for (const who of [2, 1]) for (const i of free) { s.b[i] = who; const j = joined(s.b, s.n, who); s.b[i] = 0; if (j) return i; }      // whoever nods off now and then still sees the last stone of a chain
  if (rng.chance(clamp(.66 - h * .8, .02))) { const l = free.filter(i => BOARD[s.n].near[i].some(j => s.b[j])); return rng.pick(l.length ? l : free); }
  return best(s.b, s.n, 2, h < .35 ? [8] : h < .6 ? [8, 4] : h < .85 ? [9, 5, 3] : [10, 6, 4, 3], () => (rng.f() - .5) * 1.1 * (1 - h) ** 1.5).i;
}

/* ---------- moves ---------- */
const at = id => +id.slice(1), over = s => (joined(s.b, s.n, 1) ? 1 : joined(s.b, s.n, 2) ? 2 : 0);
/** A stone of `who` comes to cell i, in place of theirs or on a free one. The chain it may close is lit from side to side. */
function lay(s, i, who, ctx, wait = 0) {
  const was = s.b[i]; s.b[i] = who; if (who === 2) s.last = i;
  if (ctx) { (ctx.v.set ||= {})[i] = { t0: ctx.now + wait, was }; if (joined(s.b, s.n, who)) ctx.v.lit = ctx.now + wait + DROP * .6; }
}
/** What `who` gets out of having cell i. */
function gain(s, i, who) { const was = s.b[i]; s.b[i] = who; const v = joined(s.b, s.n, who) ? WON : worth(s.b, s.n, who); s.b[i] = was; return v; }
/** The cell that helps you most to have, beside i if any of those is not yours yet. */
function gift(s, i) {
  const pick = l => { let to = -1, top = -1e9; for (const j of l) if (s.b[j] !== 1) { const v = gain(s, j, 1); if (v > top) { top = v; to = j; } } return to; }, by = i < 0 ? -1 : pick(BOARD[s.n].near[i]); return by < 0 ? pick(s.b.map((_, j) => j)) : by;
}

/* ---------- dealing ---------- */
const size = hard => (hard < .2 ? 5 : hard < .5 ? 6 : 7), fresh = (n, b, hard) => ({ n, b, turn: 1, last: -1, hard: +hard.toFixed(2) });
/** How many stones `who` still needs to join, if nobody were in the way. */
function short(b, n, who) {
  const G = BOARD[n], far = new Int8Array(G.N).fill(99), foe = 3 - who; let now = [], next = [], least = 99; const come = (i, d) => { if (b[i] === foe) return; if (!b[i]) d++; if (d < far[i]) { far[i] = d; (b[i] ? now : next).push(i); } };
  for (let k = 0; k < n; k++) come(who === 1 ? k * n : k, 0); for (let d = 0; now.length || next.length; d++) { for (let q = 0; q < now.length; q++) { const i = now[q]; if (far[i] === d) for (const j of G.near[i]) come(j, d); } now = next; next = []; }
  for (let k = 0; k < n; k++) least = Math.min(least, far[who === 1 ? k * n + n - 1 : G.N - n + k]); return least;
}
/** How far the board is from a fight in which you, to move, stand `want` ahead: 0 the best. Nobody is about to join, and there is room to move. */
function tilt(s, want) { const { b, n } = s, a = short(b, n, 1), z = short(b, n, 2), away = n - 3 + (n < 6); return over(s) ? 1e4 : 2 * Math.max(0, away - a) + 2.5 * Math.max(0, away - z) + Math.abs(worth(b, n, 1) - want); }
/** What you are given: from a good start to a little less than even, for whoever moves first has the better of it. */
const WANT = h => lerp(.3, -.8, clamp(h));

/* ---------- colours ---------- */
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) { const a = lab(tint); let d = 9; for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.slate]) { const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (q > .06 && q < d) { d = q; k = m; } } kinOf.set(tint, k); }
  return k;
}
const trim = (pal, who) => (who === 1 ? (pal.me === M.shell ? M.lapis : M.shell) : pal.foe === M.bitumen ? M.shell : M.bitumen), hue = (pal, who) => (who === 1 ? pal.me : pal.foe), edge = (pal, who) => (who === 1 ? pal.meRim : pal.foeRim);
const hexagon = (x, y, r) => CORNERS.map(([a, b]) => [x + a * r, y + b * r]);
const three = (r, x = 500, y = 500) => [-90, 30, 150].map(a => [x + r * Math.cos(a * RAD), y + r * Math.sin(a * RAD)]);
/** The two kinds of stones from above: a round eye, and one with three sides. */
function stone(g, who, pal, r, lit) {
  const c = lit ? pal.accent : hue(pal, who), e = edge(pal, who), t = trim(pal, who);
  if (who === 1) { disc(g, 500, 500, r * 1.1, M.bitumen); disc(g, 500, 500, r, e); disc(g, 500, 500, r * .9, c); if (fine(g, r, 11)) { ring(g, 500, 500, r * .6, r * .12, t); disc(g, 500, 500, r * .24, t); } return; }
  poly(g, three(r * 1.62, 500, 540), M.bitumen); poly(g, three(r * 1.4, 500, 540), e); poly(g, three(r * 1.2, 500, 540), c); if (!fine(g, r, 11)) return;
  const o = three(r * 1.2, 500, 540), q = [500, 540]; poly(g, [o[0], o[1], q], shade(c, .05)); poly(g, [o[2], o[0], q], shade(c, -.06)); poly(g, three(r * .42, 500, 540), t);
}

/* ---------- motion, kept in v only ---------- */
const DROP = 300, PACE = [0, 55, 105];       // yours lights fast, before the gold comes; theirs you may watch
const since = (v, t0, now, T) => (v.calm || t0 === undefined ? 1 : clamp((now - t0) / T));
/** Which cells of the winning chain are lit, and how brightly: they light one after another from side to side. */
function lights(s, v, now) { const w = over(s); if (!w) return null; const c = chain(s.b, s.n, w), out = new Map(); c.forEach((i, k) => { const t = v && v.lit !== undefined && !v.calm ? clamp((now - v.lit - k * PACE[w]) / 240) : 1; if (t > 0) out.set(i, t); }); return { w, c, out }; }

/* ---------- in the round, in units of the board ---------- */
const tall = (B, i) => B.R * (.6 + .13 * B.high[i]), LIP = R => R * .076;        // a pillar, and the plate that makes it somebody's
const upper = (B, s, i) => tall(B, i) + (s.b[i] ? LIP(B.R) : 0);

const game = {
  id: 'hex', name: 'Hex', age: 'Copenhagen, 1942', against: true,
  rule: 'Take turns to lay a stone. Join your two sides, left and right, before they join top and bottom.',
  boonRule: 'Win inside an empty cell or one of their stones and it is yours, inside your own stone and the best cell beside it is yours too.',
  relief: { tile: 60, piece: 60, pieceStep: 20, bevel: 10, few: true },

  init(rng, { hard }) {
    const n = size(hard), B = BOARD[n], want = WANT(hard), k = n === 5 ? 1 : 2; let keep = null, miss = 1e9;
    for (let t = 0; t < 14 && miss > .08; t++) {
      const b = Array(B.N).fill(0), s = fresh(n, b, hard);
      for (let q = 0; q < k * 2; q++) for (let z = 0; z < 30; z++) { const i = rng.int(B.N), r = i / n | 0, c = i % n; if (b[i] || r < 1 || c < 1 || r > n - 2 || c > n - 2 || (z < 20 && B.near[i].some(j => b[j]))) continue; b[i] = q & 1 ? 2 : 1; break; }
      const d = Math.abs(worth(b, n, 1) - want); if (d < miss) { miss = d; keep = s; }
    }
    return keep;
  },
  near(rng, { hard }) {
    const n = size(hard), B = BOARD[n];
    for (let k = 0; k < 60; k++) {
      // a way for you from left to right, with one of their stones in the middle of it
      const b = Array(B.N).fill(0), way = []; let r = rng.int(n), c = 0; way.push(r * n); while (c < n - 1) { const q = rng.f(); if (q < .3 && r < n - 1 && !way.includes((r + 1) * n + c)) r++; else if (q < .62 && r > 0) { r--; c++; } else c++; way.push(r * n + c); }
      const home = way[rng.range(1, way.length - 2)]; for (const i of way) b[i] = i === home ? 2 : 1; const free = rng.shuffle(b.map((_, i) => i).filter(i => !b[i])).sort((i, j) => B.near[j].includes(home) - B.near[i].includes(home));
      let m = way.length - 1 - 1; for (const i of free) { if (m <= 0) break; b[i] = 2; if (joined(b, n, 2)) b[i] = 0; else m--; }
      const s = fresh(n, b, hard); if (over(s) || b.some((p, i) => { if (p) return false; b[i] = 1; const a = joined(b, n, 1); b[i] = 2; const z = joined(b, n, 2); b[i] = 0; return a || z; })) continue;
      return { s, home: 'c' + home };
    }
    const b = Array(25).fill(0); [10, 11, 13, 14].forEach(i => { b[i] = 1; }); [12, 7, 8, 16, 17].forEach(i => { b[i] = 2; }); return { s: fresh(5, b, hard), home: 'c12' };
  },

  live(s, v, now) {
    if (v.set) for (const i in v.set) if (now > v.set[i].t0 + DROP + 60) delete v.set[i];
    return !!(v.set && Object.keys(v.set).length) || v.lit !== undefined && now < v.lit + s.n * 2 * PACE[2] + 500;
  },

  slots(s, pal) {
    const B = BOARD[s.n], by = kin(pal.tint), mine = mix(pal.me, pal.tint, .42), theirs = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22);
    return s.b.map((p, i) => ({ id: 'c' + i, x: B.P[i][0] - B.S / 2, y: B.P[i][1] - B.S / 2, s: B.S, tint: p === 1 ? mine : p === 2 ? theirs : mix(pal.tint, by, .08 + .34 * B.high[i]), label: p === 1 ? 'your stone' : p === 2 ? 'their stone' : 'an empty cell' }));
  },

  base(g, s, pal, v, now) {
    tray(g, pal); const B = BOARD[s.n], { R, n } = B, lit = lights(s, v, now), dark = mix(mix(M.slate, pal.tint, .3), M.bitumen, .42);
    // the causeway goes on beyond the board, lower and lower, until it is gone
    if (fine(g, R, 9)) for (let r = -n; r < 2 * n; r++) for (let c = -n; c < 2 * n; c++) {
      if (r >= 0 && c >= 0 && r < n && c < n) continue; const m = (n - 1) / 2, x = 500 + ((c - m) * U[0] + (r - m) * V[0]) * W * R, y = 500 + ((c - m) * U[1] + (r - m) * V[1]) * W * R, far = Math.max(-r, -c, r - n + 1, c - n + 1, -r - c, r + c - 2 * n + 2), h = ((Math.imul(r * 31 + c * 7 + 97, 2654435761) >>> 11) % 101) / 101;
      if (Math.abs(x - 500) > 466 - R || Math.abs(y - 500) > 466 - R) continue;
      if (g.carve) g.solid('hex pillar ' + ((r + 40) * 3 + c + 40) % 4, { x, y, s: 2 * R * .955, z: 0, kz: clamp(.92 - far * .13 - h * .34, .14, 1), turn: (h * 6 | 0) * Math.PI / 3, color: shade(dark, (h - .5) * .05) });
      else poly(g, hexagon(x, y, R * .93), shade(dark, (h - .5) * .05 - far * .012));
    }
    // two sides are yours, two are theirs: a border of your stone or of theirs, with small stones of the same kind on it
    B.bands.forEach((b, k) => {
      const who = k < 2 ? 1 : 2, z = R * .68, c = lit && lit.w === who && who === 1 && lit.c.length === lit.out.size ? pal.accent : hue(pal, who); if (g.carve) g.at(0, z); poly(g, b, c); if (!fine(g, R, 14)) return; if (g.carve) g.at(z - 1, 2.2);
      const p = b.at(-3), q = b.at(-2), l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l * R, (q[1] - p[1]) / l * R], o = [500 - (p[0] + q[0]) / 2, 500 - (p[1] + q[1]) / 2], m = R * .11 / Math.hypot(...o), on = (a, f) => [a[0] + u[0] * f + o[0] * m, a[1] + u[1] * f + o[1] * m]; line(g, [on(p, .3), on(q, -.3)], R * .035, trim(pal, who), 'butt');
      B.nails[k].forEach(([x, y]) => { if (g.carve) g.solid(who === 1 ? 'hex eye' : 'hex fang', { x, y, s: R * .62, z: z - 1, color: c, rim: trim(pal, who) }); else { const q = R * .2; g.save(); g.translate(x - q, y - q); g.scale(q / 500, q / 500); const px = g.px; g.px = px * q / 500; stone(g, who, pal, 380); g.restore(); g.px = px; } });
    });
    if (g.carve) g.at();
    // between two stones of one kind the gap is filled: what hangs together is one piece
    const seam = (i, j, w, c, z) => { const [a, b] = [B.P[i], B.P[j]], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], p = R * .42; if (g.carve) g.at(z[0], z[1]); poly(g, [[-w, -p], [w, -p], [w, p], [-w, p]].map(([q, t]) => [x + u[0] * q - u[1] * t, y + u[1] * q + u[0] * t]), c); };
    for (const [i, j] of B.links) if (s.b[i] && s.b[i] === s.b[j]) { const k = lit ? Math.min(lit.out.get(i) || 0, lit.out.get(j) || 0) : 0, on = k > 0 && Math.abs(lit.c.indexOf(i) - lit.c.indexOf(j)) === 1, h = Math.min(upper(B, s, i), upper(B, s, j)); if (g.carve) g.glow = !on ? 0 : (lit.w === 1 ? 1.1 : 1.7) * k; seam(i, j, R * (g.carve ? .1 : .13), on && lit.w === 1 ? pal.accent : hue(pal, s.b[i]), [h * .4, h * .6 - 1.5]); }
    g.glow = 0; g.at?.();
  },

  cell(g, s, slot, pal, v, now) {
    const B = BOARD[s.n], i = at(slot.id), p = s.b[i], k = 1000 / B.S, r = B.R * k;
    if (!g.carve) { poly(g, hexagon(500, 500, r * .95), p ? hue(pal, p) : shade(slot.tint, pal.dark ? -.04 : -.06)); g.fillStyle = slot.tint; g.fillRect(0, 0, 1000, 1000); return; }
    const w = 2 * r * .955, z = tall(B, i) * k; g.solid('hex pillar ' + i * 7 % 4, { x: 500, y: 500, s: w, z: 0, kz: z / (.4 * w), turn: (i * 5 % 6) * Math.PI / 3, color: mix(slot.tint, M.bitumen, .22) });
    const l = p && lights(s, v, now), on = l && l.out.get(i) || 0, c = p && mix(hue(pal, p), M.bitumen, p === 1 ? .1 : .3); if (p) g.solid('hex cap', { x: 500, y: 500, s: w, z: z - 2, color: on ? mix(c, p === 1 ? pal.accent : hue(pal, p), on) : c, rim: trim(pal, p), glow: on * (p === 1 ? .25 : .5) });
    g.top = z + (p ? LIP(B.R) * k : 3);
  },

  face(g, s, slot, pal, v, now) {
    const B = BOARD[s.n], i = at(slot.id), p = s.b[i]; if (!p) return; const l = lights(s, v, now), on = l && l.out.get(i) || 0;
    if (!g.carve) { stone(g, p, pal, 330, on > .5 && p === 1); return; }
    const k = 1000 / B.S, z = (tall(B, i) + LIP(B.R)) * k + 6, e = v.set && v.set[i], t = e ? since(v, e.t0, now, DROP) : 1, who = e && e.was && t < .5 ? e.was : p, up = t < 1 ? (e.was ? 620 * Math.sin(Math.PI * t) : 900 * (1 - t) ** 2) : 0;
    g.solid(who === 1 ? 'hex eye' : 'hex fang', { x: 500, y: who === 1 ? 500 : 530, s: who === 1 ? 1180 : 1300, z: z + up, tilt: e && e.was && t < 1 ? Math.PI * (t < .5 ? t : t - 1) : 0, color: who === 2 ? shade(pal.foe, .035) : on ? mix(pal.me, pal.accent, on) : pal.me, rim: trim(pal, who), glow: on * (who === 1 ? .2 : .4) });
    if (i === s.last && !l) { g.at(z, 26); g.glow = .8; ring(g, 500, 500, 474, 40, pal.accent); g.glow = 0; g.at(); }
    g.top = z + 300;
  },
  /** The mark of your hand goes round the whole pillar. */
  mark3(stage, core, id, col, w, z, glow) {
    if (id[0] !== 'c') return false; const B = BOARD[core.s.n], i = at(id), [x, y] = B.P[i], C = stage.carver; C.reset(1); C.strokeStyle = col; C.lineWidth = Math.max(4, w * .13); C.lineJoin = 'round'; C.glow = glow; C.at(upper(B, core.s, i) + 1, 5); C.beginPath(); hexagon(x, y, B.R * .93).forEach(([a, b], j) => (j ? C.lineTo(a, b) : C.moveTo(a, b))); C.closePath(); C.stroke();
    stage.put(stage.flat(C.ops, col, 6), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true;
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || s.turn !== 1 || over(s)) return false; const B = BOARD[s.n];
    let i = a.slot ? at(a.slot) : -1; if (i < 0) { let d = B.R; B.P.forEach(([x, y], j) => { const q = Math.hypot(x - a.x, y - a.y); if (q < d) { d = q; i = j; } }); } if (!(i >= 0 && i < B.N)) return false;
    if (s.b[i]) { ctx.sound('no'); ctx.say(s.b[i] === 1 ? 'Your stone lies there already.' : 'Their stone lies there. Win inside it to make it yours.'); return false; }
    lay(s, i, 1, ctx); s.turn = 2; ctx.sound('place'); return true;
  },
  pending(s) { return s.turn === 2 && !over(s) ? 620 : 0; },
  step(s, ctx) { const i = reply(s, ctx.rng); s.turn = 1; if (i < 0) return; lay(s, i, 2, ctx); ctx.sound('reply'); },
  status(s) { const w = over(s); return w === 1 ? 'won' : w === 2 ? 'lost' : null; },

  boon(s, id, ctx) {
    const i = at(id), was = s.b[i]; if (was !== 1) { lay(s, i, 1, ctx); return was ? 'Their stone becomes yours.' : 'Your stone lies there.'; }
    const j = gift(s, i); if (j < 0) return 'All of it is yours already.'; const had = s.b[j]; lay(s, j, 1, ctx); return BOARD[s.n].near[i].includes(j) ? (had ? 'Their stone beside it becomes yours.' : 'Your stone gets a second one beside it.') : had ? 'The stone that stood most in your way becomes yours.' : 'A stone of yours lies where you needed it most.';
  },
  stake(s, id) { const p = s.b[at(id)]; return p === 2 ? 'the stone around you becomes yours' : p === 1 ? 'the best cell beside your stone becomes yours too' : 'your stone lies in this cell'; },
  /** The stone that joined their sides. */
  wound(s) { const cuts = i => { if (s.b[i] !== 2) return false; s.b[i] = 0; const j = joined(s.b, s.n, 2); s.b[i] = 2; return !j; }; if (s.last >= 0 && cuts(s.last)) return 'c' + s.last; const i = s.b.findIndex((_, i) => cuts(i)); return 'c' + (i < 0 ? Math.max(0, s.b.indexOf(2)) : i); },
  revive(s, id, ctx) {
    const w = at(this.wound(s)), i = at(id); let say;
    if (i === w) { lay(s, w, 1, ctx); say = 'The stone that joined them is yours'; } else { say = this.boon(s, id, ctx).slice(0, -1); if (s.b[w] === 2) { s.b[w] = 0; say += ', and the one that joined them was never there'; } }
    s.turn = 1; s.last = -1; delete ctx.v.lit;
    // stones lift off, theirs and yours, until it is a fight again: your own that you have just won stays if it can
    let k = 0; const want = WANT(s.hard) + .3; for (let now = tilt(s, want); k < s.b.length && now > .3; k++) { let pick = -1, least = now - .02; for (let j = 0; j < s.b.length; j++) if (s.b[j] && j !== i) { const p = s.b[j]; s.b[j] = 0; const v = tilt(s, want); s.b[j] = p; if (v < least) { least = v; pick = j; } } if (pick < 0) break; s.b[pick] = 0; now = least; }
    return say + (k ? `. ${k === 1 ? 'One other stone lifts' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][k] || 'Many'} other stones lift`} off, and it is a fight again.` : '.');
  },
  auto(s) { if (s.turn !== 1 || over(s)) return null; const { i } = best(s.b, s.n, 1, [8, 4]); return i < 0 ? null : { type: 'tap', slot: 'c' + i }; },
  sign(g, c) { for (const [r, q] of [[0, 0], [0, 1], [1, 0], [1, 1]]) poly(g, hexagon(500 + ((q - .5) * U[0] + (r - .5) * V[0]) * W * 205, 500 + ((q - .5) * U[1] + (r - .5) * V[1]) * W * 205, 178), c); },
};
export default game;
