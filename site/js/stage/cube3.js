// The cube in the round.
//
// In a mixed world a cube is 26 blocks of tar stone with thick polished stickers, hanging corner first
// above its tray; the stickers are the cells. In a world of nothing but cubes each block IS the cube
// inside it: one walk goes down from the outermost cube in sight, and every block that is big enough on
// screen comes apart into the 26 blocks it is made of. Falling into one, the others drift off and let you by.
//
// Everything here is in cube space: the cube's centre is the origin, a block is 1 wide, x right, y up, z front.
// A place in space is 12 numbers, three rows of a matrix, like the stones themselves.
import * as THREE from 'three';
import cube, { stand as hand, state, pose, read, hit, pt, m3, on, spin, HOME, DIRS, ROT, MUL, INV, DIR, AT, V, FRAME, COL } from '../games/cube.js';
import { Rng, hash, clamp, lerp, ss, M } from '../lib.js';
import { mineral } from './pool.js';

/* ---------- how a cube hangs ---------- */
const TILT = .52, CT = Math.cos(TILT), ST = Math.sin(TILT);          // the eye looks down at the board by this much
/** Cube space -> board space: the flat picture's own view, hung in front of the eye. */
const HANG = [V[0], V[1], V[2], ...[0, 1, 2].map(i => -V[3 + i] * CT - V[6 + i] * ST), ...[0, 1, 2].map(i => -V[3 + i] * ST + V[6 + i] * CT)];
const KP = .186;                                                     // a block, in boards, when the cube is the whole board
const KM = .148, LIFT = .45;                                         // and when it hangs over a tray: how far out towards the eye
// a block: its body reaches HALF, its stickers TOP; the cube inside a block reaches OUT. SELF: a block of the cube inside, in blocks.
const HALF = .478, TOP = .517, OUT = .476, SELF = OUT / (1 + TOP), WIDE = .88;
const MTOP = .552, MWIDE = .885;                                     // mixed worlds have thicker stickers, boards stand on them
const APART = .9;                                                    // how far the others drift off when you are inside one

/* ---------- places ---------- */
const at = (U, R, s, x, y, z, o = new Float64Array(12)) => {
  for (let i = 0; i < 12; i += 4) {
    const a = U[i], b = U[i + 1], c = U[i + 2];
    o[i] = (a * R[0] + b * R[3] + c * R[6]) * s; o[i + 1] = (a * R[1] + b * R[4] + c * R[7]) * s; o[i + 2] = (a * R[2] + b * R[5] + c * R[8]) * s; o[i + 3] = a * x + b * y + c * z + U[i + 3];
  }
  return o;
};
const rows = m => { const e = m.elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; };
const matrix = U => new THREE.Matrix4().set(U[0], U[1], U[2], U[3], U[4], U[5], U[6], U[7], U[8], U[9], U[10], U[11], 0, 0, 0, 1);
const STILL = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** A turn by a about any axis. */
const about = (x, y, z, a) => { const n = Math.hypot(x, y, z) || 1, c = Math.cos(a), s = Math.sin(a), k = 1 - c; x /= n; y /= n; z /= n; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, x * y * k + z * s, c + y * y * k, y * z * k - x * s, x * z * k - y * s, y * z * k + x * s, c + z * z * k]; };
const turnT = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** Lies flat on side d: x to its right, y up, z out of the stone. */
const FACE = FRAME.map(([r, d], n) => { const u = DIRS[r], w = DIRS[d], q = DIRS[n]; return [u[0], -w[0], q[0], u[1], -w[1], q[1], u[2], -w[2], q[2]]; });
const hang = (W, pure, k = 1) => (pure ? at(W, HANG, KP, 0, 0, 0) : at(W, HANG, KM * k, 0, -ST * LIFT * k, CT * LIFT * k));

/* ---------- shapes ---------- */
/** A box with its edges and corners rolled over. n: steps of the roll. */
function block(r, n) {
  const t = []; for (let i = 0; i < n; i++) t.push(-.5 + r * (1 - Math.tan(Math.PI / 4 * (1 - i / n)))); t.push(-.5 + r); const g = [...t, ...t.slice().reverse().map(x => -x)], N = g.length;
  const pos = [], nor = [], ao = [], idx = [];
  for (const F of FACE) {
    const o = pos.length / 3;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = on(F, [g[i], g[j], .5]), q = p.map(x => clamp(x, -.5 + r, .5 - r)), d = p.map((x, k) => x - q[k]), l = Math.hypot(...d);
      pos.push(...q.map((x, k) => x + d[k] / l * r)); nor.push(...d.map(x => x / l)); ao.push(Math.max(Math.abs(g[i]), Math.abs(g[j])) > .5 - r * .9 ? 1 : .62);
    }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = o + j * N + i; idx.push(a, a + 1, a + N + 1, a, a + N + 1, a + N); }
  }
  return shape(pos, nor, ao, idx);
}
/** A thick tile with round corners and a rolled edge, its top at z = 0 and its foot at -T. dome: how much it swells. */
function sticker({ T = .2, r = .13, roll = .05, turn = 6, k = 4, dome = 0, rings = 0 }) {
  const pos = [], nor = [], ao = [], idx = [], prof = [[0, -T, 0, .25], [0, -roll - .02, 0, .9]];   // inset, height, lean of the normal, ao
  for (let i = 0; i <= k; i++) { const a = i / k * Math.PI / 2, e = dome && i === k ? .985 : 1; prof.push([roll * (1 - Math.cos(a)), -roll + roll * Math.sin(a), Math.sin(a * e), 1]); }
  const far = .5 - roll; for (let i = 1; i <= rings; i++) { const x = i / rings * .62; prof.push([roll + far * x, dome * (1 - (1 - x) ** 2), Math.cos(Math.atan(dome * 2 * (1 - x) / far)), 1]); }
  const n = 4 * (turn + 1);
  for (const [d, z, up, a] of prof) {
    const R = Math.max(r - d, .02), h = .5 - d - R, side = Math.sqrt(Math.max(0, 1 - up * up));
    for (let c = 0; c < 4; c++) for (let i = 0; i <= turn; i++) { const q = (c + i / turn) * Math.PI / 2, x = Math.cos(q), y = Math.sin(q), sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1; pos.push(sx * h + x * R, sy * h + y * R, z); nor.push(x * side, y * side, up); ao.push(a); }
  }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const o = (prof.length - 1) * n, m = pos.length / 3; pos.push(0, 0, dome); nor.push(0, 0, 1); ao.push(1); for (let i = 0; i < n; i++) idx.push(o + i, o + (i + 1) % n, m);
  return shape(pos, nor, ao, idx);
}
function shape(pos, nor, ao, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx); return g;
}

/* ---------- colours ---------- */
const DARK = mineral(M.bitumen), GOLD = mineral(M.gold);
const HUE = COL.map(c => mineral(c));
const views = new Map(); let seen = 0;
/** What shows on a cube: colour of side d of the block at place a, seen with bearing hue. */
function view(m, hue) {
  let all = views.get(m); if (!all) views.set(m, all = []); let o = all[hue]; if (o) return o;
  const { R, by } = state(m), ci = INV[hue]; o = new Uint8Array(27 * 6);
  for (let a = 0; a < 27; a++) for (let d = 0; d < 6; d++) o[a * 6 + d] = DIR[ci][DIR[INV[R[by[a]]]][d]];
  if (++seen > 4000) { views.clear(); seen = 1; views.set(m, all = []); } return all[hue] = o;
}

/* ---------- the walk ---------- */
let stage, box, tile, now = 0, ex = 0, ey = 0, ez = 0, focal = 1, size = 1, tone = null, ta = 0, hush = 1, fine = 110, LO = .13, HI = .185;
const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), sun = [-.405, .5, .763];
function look(st) {
  now = st.now; const e = st.eye.position; ex = e.x; ey = e.y; ez = e.z; focal = st.focal; size = st.frame.size; fine = st.low ? 230 : 110; LO = st.low ? .15 : .13; HI = LO * 1.22;
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(st.eye.projectionMatrix, st.eye.matrixWorldInverse));
  const l = st.lamps.key.position, n = Math.hypot(l.x, l.y, l.z); sun[0] = l.x / n; sun[1] = l.y / n; sun[2] = l.z / n;
}
const inSight = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return frustum.intersectsSphere(ball); };
const shapes = (px, all) => all[px > fine ? 0 : px > fine * .24 ? 1 : 2];

/** What the stones of one cube share, for as long as it hangs still in this frame: how a stone lies that is turned like the cube itself (6) or like one of its sides (0 to 5), and which way that side looks and how much light it must hold itself. Worked out when the first stone asks for it. */
class Lie {
  constructor() { this.way = Array.from({ length: 7 }, () => new Float64Array(12)); this.side = new Float64Array(24); this.done = 0; }
  of(U) { this.U = U; this.done = 0; return this; }
  turn(d) { const o = this.way[d]; if (!(this.done >> d & 1)) { this.done |= 1 << d; at(this.U, d === 6 ? STILL : FACE[d], 1, 0, 0, 0, o); } return o; }
  /** Is side d turned to the eye where it goes through this point? Then its light, or else -1. Where the lamp does not reach, the stone must hold some itself. */
  facing(d, x, y, z) {
    const U = this.U, S = this.side, o = d * 4; if (!(this.done >> d + 8 & 1)) { this.done |= 1 << d + 8; const n = DIRS[d], nx = U[0] * n[0] + U[1] * n[1] + U[2] * n[2], ny = U[4] * n[0] + U[5] * n[1] + U[6] * n[2], nz = U[8] * n[0] + U[9] * n[1] + U[10] * n[2]; S[o] = nx; S[o + 1] = ny; S[o + 2] = nz; S[o + 3] = .035 + .2 * ss(.55, -.35, (nx * sun[0] + ny * sun[1] + nz * sun[2]) / Math.hypot(nx, ny, nz)); }
    const fx = U[0] * x + U[1] * y + U[2] * z + U[3], fy = U[4] * x + U[5] * y + U[6] * z + U[7], fz = U[8] * x + U[9] * y + U[10] * z + U[11]; return (ex - fx) * S[o] + (ey - fy) * S[o + 1] + (ez - fz) * S[o + 2] <= 0 ? -1 : S[o + 3];
  }
}
/** Every cube on the way down has two of its own: one for itself, one for its layer that turns. */
const lies = []; let storey = 0;
const lie = (n, U) => (lies[n] ||= new Lie()).of(U);
/** Set one stone down. L, d: how it lies. s: its width, c: colour and mineral. */
function put(b, L, d, s, x, y, z, c, dim, veil, glow, seed, unit, own) {
  const o = b.next(), a = b.a, U = L.U, R = L.turn(d);
  a[o] = R[0] * s; a[o + 1] = R[1] * s; a[o + 2] = R[2] * s; a[o + 3] = U[0] * x + U[1] * y + U[2] * z + U[3]; a[o + 4] = R[4] * s; a[o + 5] = R[5] * s; a[o + 6] = R[6] * s; a[o + 7] = U[4] * x + U[5] * y + U[6] * z + U[7]; a[o + 8] = R[8] * s; a[o + 9] = R[9] * s; a[o + 10] = R[10] * s; a[o + 11] = U[8] * x + U[9] * y + U[10] * z + U[11];
  if (tone) { a[o + 12] = lerp(c[0], tone[0], ta) * dim; a[o + 13] = lerp(c[1], tone[1], ta) * dim; a[o + 14] = lerp(c[2], tone[2], ta) * dim; } else { a[o + 12] = c[0] * dim; a[o + 13] = c[1] * dim; a[o + 14] = c[2] * dim; }
  a[o + 15] = c[3]; a[o + 16] = veil; a[o + 17] = glow; a[o + 18] = (seed & 511) + unit; a[o + 19] = own;
}
const BLOCK = Array.from({ length: 27 }, (_, i) => 'k' + i);
/** Where the cube in the block at hand hangs: one place for each storey, written over by the next block. */
const room = [];
/** The board inside block i, without waking it: a cube nobody has touched is just its deal. */
function inside(core, i) {
  const W = stage.world, id = BLOCK[i], real = core.kids && core.kids.get(id); if (real) return real;
  const kin = core.kin ||= new Map(); let k = kin.get(id);
  if (!k) { const addr = W.childAddr(core, id); k = { addr, light: 1, game: cube, type: 'cube', s: null, v: {}, over: null, loop: !addr.startsWith(core.addr + '-') }; kin.set(id, k); }
  if (!k.addr.includes('-') || W.saved[k.addr]) return core.light ? W.core(k.addr) : W.child(core, id);
  const c = W.cores.get(k.addr); if (c) return c;
  if (!k.s) { const hard = clamp((W.level(k.addr) - W.land + 3) / 12); k.s = cube.init(new Rng(hash(`${W.seed}/${k.addr}/0`)), { hard, pure: true, law: W.law }); }
  return k;
}
/** The twist, drag or look round the back that a cube is in. A hint nudges the layer it means. */
function poseOf(v) {
  const h = stage.hint; if (v.tw || v.drag || v.orb) return pose(v, now);
  if (h && h.a.turn && !v.still && stage.settled && stage.cam.place.core.v === v) {
    const t = (now - h.t0) / 2400, [ax, lay, n] = read(h.a.turn); if (t > 0 && t < 1) return { ax, lay, a: (n === 3 ? -1 : 1) * .2 * Math.sin(Math.PI * Math.min(1, t * 3 % 1 * 1.25)) ** 2 * (1 - .4 * t), n: 0, k: 0, orb: null };
  }
  return null;
}
/** How far a sticker or a block stands out: under your hand, in the wave of a win, carried home, or still coming up out of the sand (below 0). */
const lifts = v => v.me && stage.lifts(v.me), lifted = (v, id) => (lifts(v) ? stage.liftOf(v.me, id) : 0);
/** A block that is lifted moves straight away from the heart of the cube. */
const outward = (p, up) => (up > 0 ? 1 + up * 1.1 / (Math.hypot(...p) || 1) : 1);

/** What is between the stickers: tar; and gold, once a cube is whole. The blocks of a whole cube have it from the cube. */
const core3 = (core, seam) => (core.over === 'won' ? GOLD : seam || DARK);

/** One facelet. Its own colour starts as a small gem set in the colour of the block it helps to build, and grows until
    it is the whole sticker. So no two colours are ever mixed, and from afar a block is of one colour. */
function facelet(b, L, s, w, x, y, z, n, own, over, gem, dim, veil, g, seed, k) {
  if (own === over || gem >= 1) { put(b, L, s, w, x, y, z, HUE[own], dim, veil, g, seed, .22, k); return; }
  const low = -.035 * ss(.5, 1, gem), up = .028 * (1 - ss(.6, 1, gem)); put(b, L, s, w, x + n[0] * low, y + n[1] * low, z + n[2] * low, HUE[over], dim, veil, g, seed, .22, k);
  if (gem > .03) put(b, L, s, w * gem, x + n[0] * up, y + n[1] * up, z + n[2] * up, HUE[own], dim, veil, g, seed + 3, .21, k);
}
const gemOf = rb => .42 * ss(.018, .04, rb) + .58 * ss(.072, LO, rb);
/** A cube too small for its blocks to be cubes themselves: a body, and the stickers of its sides.
    q: 0 it is still one block with one sticker a side, 1 it has come apart into nine.
    mask: the sides that show; and in the next six bits, those of them that only show because the cube is opening. */
function small(core, U, hue, q, mask, rb, dim, veil, own, seed, P, leaf) {
  const F = view(core.s.m, hue), ci = INV[hue], px = rb * size * WIDE, b = shapes(px, tile), seam = core3(core, leaf), gem = gemOf(rb) * q;
  const f = lerp(WIDE / 3 / SELF, 1, q), w = lerp(WIDE / 3 / SELF * .99, WIDE, q), top = lerp(TOP / SELF - 1, TOP, q), bh = lerp(HALF / SELF, 1 + HALF, q), L = lie(0, U);
  if (P && P.a) {                                            // it is being twisted, small as it is
    const T = spin(P.ax, P.a), Lt = lie(1, at(U, T, 1, 0, 0, 0));
    for (let a = 0; a < 27; a++) {
      const p = HOME[a], go = p[P.ax] === P.lay, X = go ? Lt : L; if (a === 13) continue; put(shapes(px, box), X, 6, HALF * 2, p[0], p[1], p[2], seam, dim, veil, 0, seed + a * 7, .24, own);
      for (let d = 0; d < 6; d++) { const n = DIRS[d]; if (p[d >> 1] !== (d & 1 ? -1 : 1)) continue; const g = X.facing(d, n[0] * 1.5, n[1] * 1.5, n[2] * 1.5); if (g >= 0) facelet(b, X, d, w, p[0] + n[0] * top, p[1] + n[1] * top, p[2] + n[2] * top, n, F[a * 6 + d], DIR[ci][d], gem, dim, veil, g, seed + a * 31 + d * 5, own); }
    }
    return;
  }
  const dull = d => (mask >> (d + 6) & 1 ? hush : 1); let shown = 0; const light = [0, 0, 0, 0, 0, 0]; for (let d = 0; d < 6; d++) { if (!(mask >> d & 1)) continue; const n = DIRS[d]; if ((light[d] = L.facing(d, n[0] * 1.5, n[1] * 1.5, n[2] * 1.5)) >= 0) shown |= 1 << d; }
  const apart = ss(.045, .06, rb) * q; put(shapes(px * 3, box), L, 6, bh * 2 * lerp(1, .93, apart), 0, 0, 0, seam, dim, veil, 0, seed, .24, own);
  if (apart > 0) for (let a = 0; a < 27; a++) { const p = HOME[a]; let any = false; for (let j = 0; j < 3; j++) if (p[j] && shown >> (j * 2 + (p[j] < 0 ? 1 : 0)) & 1) any = true; if (any) put(shapes(px, box), L, 6, HALF * 2 * f, p[0] * f, p[1] * f, p[2] * f, seam, dim, veil, 0, seed + a * 7, .24, own); }
  for (let d = 0; d < 6; d++) {
    if (!(shown >> d & 1)) continue; const n = DIRS[d], ax = d >> 1, to = d & 1 ? -1 : 1, over = DIR[ci][d];
    for (let a = 0; a < 27; a++) {
      const p = HOME[a]; if (p[ax] !== to) continue;
      facelet(b, L, d, w, n[0] * top + p[0] * (ax === 0 ? 1 : f), n[1] * top + p[1] * (ax === 1 ? 1 : f), n[2] * top + p[2] * (ax === 2 ? 1 : f), n, F[a * 6 + d], over, gem, dim * dull(d) * (.94 + (a * 7 + d * 5) % 9 * .015), veil, light[d], seed + a * 31 + d * 5, own);
    }
  }
}

/** A cube, and in its blocks the cubes they are. hop: how many boards it is above the one in view, or -1. */
function large(core, U, hue, mask, dim, veil, own, seed, hop, leaf) {
  const v = core.v; if (!core.light) { v.me = core; core.seen = Math.max(core.seen, stage.tick); if (v.tw || v.drag || v.orb) { cube.live(core.s, v, now); stage.touch(60); } }
  const P = poseOf(v); if (P && P.orb) U = at(U, P.orb, 1, 0, 0, 0);
  const s = Math.hypot(U[0], U[4], U[8]), rb = s * focal / Math.max(.3, Math.hypot(U[3] - ex, U[7] - ey, U[11] - ez)) / size, way = hop >= 0 ? stage.way[hop] : null, into = way && way.slot ? +way.slot.slice(1) : -1;
  if (into < 0 && rb < LO) { small(core, U, hue, 1, mask, rb, dim, veil, own, seed, P, leaf); return; }
  const { R, by } = state(core.s.m), R0 = state(core.s.d).R, F = view(core.s.m, hue), ci = INV[hue], seam = core3(core, leaf), pass = core.over === 'won' ? GOLD : null, t = into < 0 ? 0 : hop ? 1 : stage.cam.t;
  storey += 3; const LU = lie(storey, U), gone = ss(.03, .36, t), spun = P && P.a ? spin(P.ax, P.a) : null, Ut = spun ? at(U, spun, 1, 0, 0, 0) : U, LT = spun ? lie(storey + 1, Ut) : LU, from = into < 0 ? null : HOME[by.indexOf(into)], open = t > .03;
  if (open || spun) mask &= 63;
  for (let a = 0; a < 27; a++) {
    if (a === 13 && !open && !spun) continue;
    const i = by[a], p = HOME[a], turning = spun && p[P.ax] === P.lay, X = turning ? Ut : U, me = i === into; let x = p[0], y = p[1], z = p[2], dm = dim, vl = veil, Q = STILL;
    const up = lifted(v, BLOCK[i]); if (up > 0) { const k = outward(p, up); x *= k; y *= k; z *= k; } else if (up < 0) vl = Math.max(vl, clamp(-up * 2.2));
    if (open && !me) {                                       // the others let go one after the other, tumble a little, and hang still again
      const q = [p[0] - from[0], p[1] - from[1], p[2] - from[2]], n = Math.hypot(...q), late = .05 * n + .012 * (i * 5 % 7), L = ss(.03 + late * .6, .74 + late, t), k = APART * L; x += q[0] * k; y += q[1] * k; z += q[2] * k; dm *= lerp(1, .5, L);
      if (L > 0 && L < 1 && !stage.reduced) Q = about(q[1] / n + .3, -q[0] / n, q[2] / n + .2 * (i % 3 - 1), (i & 1 ? .3 : -.3) * Math.sin(Math.PI * L));
    }
    const cx = X[0] * x + X[1] * y + X[2] * z + X[3], cy = X[4] * x + X[5] * y + X[6] * z + X[7], cz = X[8] * x + X[9] * y + X[10] * z + X[11];
    if (!me && !inSight(cx, cy, cz, s * 1.1)) continue;
    const far = Math.hypot(cx - ex, cy - ey, cz - ez), r = s * focal / Math.max(.25, far) / size;
    if (open && !me) {                                       // whoever stands between you and where you are going turns to sand
      const e = Math.hypot(ex, ey, ez), deep = ((ex - cx) * ex + (ey - cy) * ey + (ez - cz) * ez) / e; if (deep < .1) continue;
      const k = e / deep, lx = (cx - ex) + ex / e * deep, ly = (cy - ey) + ey / e * deep, lz = (cz - ez) + ez / e * deep, gap = Math.hypot(lx, ly, lz) * k - s * .72 * k;
      vl = Math.max(vl, gone * (1 - ss(.36, .62, gap)) * ss(-.12, .16, e - deep)); if (vl > .995) continue;
    }
    let sides = 0; for (let d = 0; d < 6; d++) { const ax = d >> 1, to = d & 1 ? -1 : 1; if (p[ax] === to) sides |= (mask >> d & 65) << d; else if (open || up > .02 || (spun && ax === P.ax && (p[ax] === P.lay || p[ax] + to === P.lay))) sides |= 65 << d; }
    const Y = Q === STILL ? X : at(X, Q, 1, x, y, z); if (Y !== X) { x = y = z = 0; }
    const q = ss(LO, HI, r), T = MUL[R[i]][INV[R0[i]]], sd = seed * 5 + i * 37 + 11;
    if (me || q > 0) {
      const kid = me ? stage.world.child(core, 'k' + i) : inside(core, i), K = at(Y, ROT[T], SELF, x, y, z, room[storey] ||= new Float64Array(12)), h = MUL[R0[i]][hue]; let m = 0; for (let d = 0; d < 6; d++) m |= (sides >> d & 65) << DIR[INV[T]][d];
      if (open || spun) hush = open ? ss(.03, .3, t) : ss(0, .3, Math.abs(P.a)); else if (up > .02) hush = 1;
      if (hop === 0 && !me && r < .6 && !kid.light) stage.visible.push(kid);
      if (hop === 0 && kid.light && stage.budget > 4 && stage.tick > 20) stage.spend(() => stage.world.child(core, 'k' + i));
      if (r * SELF < LO && !me) small(kid, K, h, q, m, r * SELF, dm, vl, own, sd, kid.light ? null : poseOf(kid.v), pass); else large(kid, K, h, m, dm, vl, own, sd, me ? hop - 1 : -1, pass);
      if (!kid.light && (kid.v.tw || kid.v.drag)) { cube.live(kid.s, kid.v, now); stage.touch(60); }
      if (hop >= 0 && stage.world.loopAt(core, 'k' + i) && [0, 1, 2].some(j => p[j] && (turning ? LT : LU).facing(j * 2 + (p[j] < 0 ? 1 : 0), p[0] * 1.5, p[1] * 1.5, p[2] * 1.5) >= 0)) stage.aleph.orb(core, 'k' + i, matrix(at(at(X, STILL, SELF, x + V[6] * .62, y + V[7] * .62, z + V[8] * .62), turnT(HANG), 1 / KP, 0, 0, 0)), .5, me ? 1 - ss(.3, .8, r * 3) : 1 - vl, own);
      continue;
    }
    const L = Y !== X ? lie(storey + 2, Y) : turning ? LT : LU; put(shapes(r * size, box), L, 6, HALF * 2, x, y, z, seam, dm, vl, 0, sd, .24, own);
    for (let d = 0; d < 6; d++) { if (!(sides >> d & 1) || p[d >> 1] !== (d & 1 ? -1 : 1)) continue; const n = DIRS[d], g = L.facing(d, x + n[0] * TOP, y + n[1] * TOP, z + n[2] * TOP); if (g >= 0) put(shapes(r * size, tile), L, d, WIDE, x + n[0] * TOP, y + n[1] * TOP, z + n[2] * TOP, HUE[F[a * 6 + d]], sides >> (d + 6) & 1 ? dm * hush : dm, vl, g, sd + d * 5, .22, own); }
  }
  storey -= 3;
}

/* ---------- colours that hold still while you travel ----------
   A sticker's colour only means something against the cube around it, and there is always another around that.
   Each place on the way remembers its bearing, and a new one takes its own from the place you came by. */
const dealt = (core, slot) => state(core.s.d).R[+slot.slice(1)];
function bearing(p) { return p.hue ??= p.up && p.up.hue !== undefined ? MUL[dealt(p.up.core, p.slot)][p.up.hue] : 0; }
function outermost(p, hops) { let h = bearing(p); for (let i = 0; i < hops; i++) { const u = stage.up(p); u.hue ??= MUL[INV[dealt(u.core, p.slot)]][h]; h = u.hue; p = u; } return h; }

/* ---------- on a tray ---------- */
const trays = new Map();
/** Is a piece still standing in the cell where this cube is? Then it lies pressed flat, and rises as the piece goes. */
const pressed = (r, under) => lerp(under ? .06 : .13, 1, ss(.26, .72, r));
function onTray(core, W4, { tint, own, fade, hops, px }) {
  const r = px / size, v = core.v, g = hops >= 0 ? 1 : pressed(r, v.under), grown = ss(.012, .07, r); if (grown <= 0) return true;
  let W = W4; if (g < .999) W = new THREE.Matrix4().multiplyMatrices(W4, new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, Math.tan(TILT) * (1 - g), 0, 0, 0, g, 0, 0, 0, 0, 1));
  tone = fade < .98 ? mineral(tint) : null; ta = 1 - fade;
  const U = hang(rows(W), false, grown), P = poseOf(v), X = P && P.orb ? at(U, P.orb, 1, 0, 0, 0) : U, spun = P && P.a ? spin(P.ax, P.a) : null, L = lie(0, X), LT = spun ? lie(1, at(X, spun, 1, 0, 0, 0)) : L;
  const { R, by } = state(core.s.m), one = KM * px * grown, body = shapes(one, box), face = shapes(one, tile), seam = core3(core), seed = core.level * 3 + core.addr.length * 17, up = lifts(v);
  if (one < 9 && !spun) put(body, L, 6, 2 + HALF * 2, 0, 0, 0, seam, 1, 0, 0, seed, .24, own);
  for (let a = 0; a < 27; a++) {
    if (a === 13) continue; const i = by[a], p = HOME[a], go = spun && p[P.ax] === P.lay, Z = go ? LT : L;
    if (one >= 9 || spun) put(body, Z, 6, HALF * 2, p[0], p[1], p[2], seam, 1, 0, 0, seed + i * 37, .24, own);
    for (let d = 0; d < 6; d++) {
      if (p[d >> 1] !== (d & 1 ? -1 : 1)) continue; const n = DIRS[d], h = DIR[INV[R[i]]][d], out = up ? MTOP + lifted(v, 's' + (i * 6 + h)) * MWIDE : MTOP, l = Z.facing(d, n[0] * 1.5, n[1] * 1.5, n[2] * 1.5);
      if (l >= 0) put(face, Z, d, MWIDE, p[0] + n[0] * out, p[1] + n[1] * out, p[2] + n[2] * out, HUE[h], 1, 0, l, seed + i * 31 + h * 5, .22, own);
    }
  }
  if (px > 240) return W;                                    // the Stage lays the tray and the boards on the stickers
  let tray = trays.get(tint); if (!tray) { trays.set(tint, tray = stage.carving({ game: { ...cube, slots: () => [], live: null, over: null }, s: core.s, v: {}, ver: 1 }, tint).base); if (trays.size > 60) trays.delete(trays.keys().next().value); }
  stage.put(tray, rows(W4), 0, own, seed % 50, clamp(r * 4), tone, ta); return true;
}

/* ---------- what the Stage asks ---------- */
const NEAR = new THREE.Matrix4().makeTranslation(0, 0, .3), FAR = new THREE.Matrix4().makeTranslation(0, 0, -.5);     // a cube without a tray: sand flies before it, and light runs over all of it
cube.board3 = (st, core, W4, o) => {
  if (st !== stage) return false; look(st); storey = 0;
  core.v.me = core; if (!core.s.pure) return onTray(core, W4, o);
  st.sand.board(core, new THREE.Matrix4().multiplyMatrices(W4, FAR), o.hops); const N = new THREE.Matrix4().multiplyMatrices(W4, NEAR); if (!o.hops) st.sand.boardM.copy(N); st.sand.motes?.place(core, N);
  tone = null; large(core, hang(rows(W4), true), outermost(st.cam.place, o.hops), 63, 1, 0, 1, 3, o.hops); return true;
};
/** The same for a cube that hangs still: there it depends on nothing but which piece it is and how it is turned, so each of these places is worked out once and serves every cube there is. Only to be read. */
const seats = new Map(), number = new Map(); let nowM = null, nowR = null;
cube.seat3 = (k, s, v) => {
  if (!stage || v.still) return null; if (lifts(v) || v.tw || v.drag || v.orb || stage.hint) return cube.slot3(null, k, null, s, v).elements;
  let n = number.get(k.id); if (n === undefined) number.set(k.id, n = +k.id.slice(1)); if (s.m !== nowM) nowR = state(nowM = s.m).R; const i = s.pure ? n : n / 6 | 0, R = nowR[i], key = s.pure ? -1 - (n * 576 + R * 24 + state(s.d).R[i]) : n * 24 + R;
  let e = seats.get(key); if (!e) seats.set(key, e = cube.slot3(null, k, null, s, v).elements); return e;
};
/** Where the board in this cell lies, in the space of the board. */
cube.slot3 = (_, k, m, s, v) => {
  if (!stage || v.still) return null; now = stage.now;
  const { R } = state(s.m), P = poseOf(v), i = s.pure ? +k.id.slice(1) : (k.id.slice(1) / 6) | 0; let U = hang([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], s.pure);
  const p = HOME[AT[R[i]][i]]; if (P && P.orb) U = at(U, P.orb, 1, 0, 0, 0); if (P && P.a && p[P.ax] === P.lay) U = at(U, spin(P.ax, P.a), 1, 0, 0, 0);
  if (s.pure) { const o = outward(p, lifted(v, k.id)); return matrix(at(at(U, ROT[MUL[R[i]][INV[state(s.d).R[i]]]], SELF, p[0] * o, p[1] * o, p[2] * o), turnT(HANG), 1 / KP, 0, 0, 0)); }
  const h = k.id.slice(1) % 6, d = DIR[R[i]][h], n = DIRS[d], out = MTOP + lifted(v, k.id) * MWIDE; let F = FACE[d], w = MWIDE;
  if (P && P.n && P.k && p[P.ax] === P.lay) {                // the board on a carried sticker rights itself as it goes
    const W = ROT.findIndex(r => r.every((e, j) => e === Math.round(spin(P.ax, P.n * Math.PI / 2)[j]))), from = DIR[INV[W]][d], u = DIR[W][FRAME[from][0]], q = u === FRAME[d][0] ? 0 : u === FRAME[d][1] ? 1 : u === (FRAME[d][0] ^ 1) ? 2 : -1;
    if (q) { const t = q * P.k * Math.PI / 2; F = m3(F, spin(2, -t)); w /= Math.abs(Math.cos(t)) + Math.abs(Math.sin(t)); }
  }
  return matrix(at(U, F, w, p[0] + n[0] * out, p[1] + n[1] * out, p[2] + n[2] * out));
};

/* ---------- hands ---------- */
const here = (st, core) => { const W = st.rail3(st.cam.place, st.cam.slot, st.cam.t); return hang(rows(W), !!core.s.pure); };
/** The point of the cube under the pointer: {d: side, p: place, P: the point}, in cube space. */
function touch(st, core, x, y) {
  const U = here(st, core), P = poseOf(core.v); let X = U; if (P && P.orb) X = at(U, P.orb, 1, 0, 0, 0);
  const i = matrix(X).invert(), ray = st.ray(x, y), o = ray.origin.clone().applyMatrix4(i), q = ray.direction.clone().transformDirection(i), O = [o.x, o.y, o.z], Q = [q.x, q.y, q.z], edge = 1 + (core.s.pure ? TOP : MTOP); let best = null, near = 1e9;
  for (let d = 0; d < 6; d++) {
    const ax = d >> 1, to = d & 1 ? -1 : 1; if (Q[ax] * to >= 0) continue; const t = (to * edge - O[ax]) / Q[ax]; if (t <= 0 || t >= near) continue;
    const pt3 = O.map((k, j) => k + Q[j] * t); if (pt3.some((k, j) => j !== ax && Math.abs(k) > 1.5)) continue; near = t; best = { d, P: pt3 };
  }
  if (!best) return null;
  best.p = best.P.map((k, j) => (j === best.d >> 1 ? (best.d & 1 ? -1 : 1) : clamp(Math.round(k), -1, 1))); return best;
}
const screen = (st, U, p) => { const v = new THREE.Vector3(U[0] * p[0] + U[1] * p[1] + U[2] * p[2] + U[3], U[4] * p[0] + U[5] * p[1] + U[6] * p[2] + U[7], U[8] * p[0] + U[9] * p[1] + U[10] * p[2] + U[11]).project(st.eye); return [(v.x + 1) / 2 * st.W, (1 - v.y) / 2 * st.H]; };
const flat = (d, P) => pt(V, P.map((k, j) => (j === d >> 1 ? (d & 1 ? -1.5 : 1.5) : clamp(k, -1.49, 1.49))));
cube.pick3 = (st, core, x, y) => {
  const h = touch(st, core, x, y); if (!h) return null;
  const { R, by } = state(core.s.m), i = by[(h.p[0] + 1) * 9 + (h.p[1] + 1) * 3 + h.p[2] + 1]; return core.s.pure ? 'k' + i : 's' + (i * 6 + DIR[INV[R[i]]][h.d]);
};
/** The game thinks in its flat picture, so a point on the cube is told as the same point of the picture.
    While a layer is held, the finger moves along the side it took hold of, at the depth where it took hold. */
cube.toBoard3 = (st, core, x, y) => {
  const v = core.v, D = v.drag;
  if (D && D.d !== undefined) {
    const U = here(st, core), n = DIRS[D.d], [u, w] = FRAME[D.d].map(i => DIRS[i]), e = .05, P = D.at3 ||= grip(v, D), A = screen(st, U, P), B = screen(st, U, P.map((k, j) => k + u[j] * e)), C = screen(st, U, P.map((k, j) => k + w[j] * e));
    const a = [(B[0] - A[0]) / e, (B[1] - A[1]) / e], b = [(C[0] - A[0]) / e, (C[1] - A[1]) / e], dx = x - A[0], dy = y - A[1], k = a[0] * b[1] - a[1] * b[0], g = (dx * b[1] - dy * b[0]) / k, h = (a[0] * dy - a[1] * dx) / k;
    return pt(V, P.map((q, j) => (n[j] ? n[j] * 1.5 : q + u[j] * g + w[j] * h)));
  }
  if (!v.orb) { const h = touch(st, core, x, y); if (h) { v.near3 = h; return flat(h.d, h.P); } }
  return null;                                               // beside it: the Stage's own plane will do
};
const grip = (v, D) => (v.near3 && v.near3.d === D.d ? v.near3.P.slice() : D.p.map((k, j) => (j === D.d >> 1 ? k * 1.5 : k)));

/* ---------- marks ---------- */
const rings = new Map(), ringOf = (st, col, w, glow) => {
  const key = col + Math.round(w); let l = rings.get(key); if (!l) { const C = st.carver; C.reset(1); C.strokeStyle = col; C.lineWidth = w; C.at(-30, 48); C.beginPath(); C.roundRect(w / 2 - 14, w / 2 - 14, 1028 - w, 1028 - w, 150); C.stroke(); rings.set(key, l = st.flat(C.ops, col, 12)); if (rings.size > 40) rings.delete(rings.keys().next().value); }
  for (const p of l) p[10] = glow; return l;
};
const LEVEL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const low = (m, k) => { m[2] *= k; m[6] *= k; m[10] *= k; return m; };          // pressed flat against its side
cube.mark3 = (st, core, id, col, w, z, glow) => {
  look(st); const k = { id }, l = ringOf(st, col, w, glow), s = core.s, v = core.v; if (!/^[sk]\d+$/.test(id)) return true;
  if (!s.pure) { const X = rows(cube.slot3(0, k, null, s, v)); st.put(l, low(at(X, STILL, 1, 0, 0, z / 1000), .55), 0, 1, 3); return true; }
  const { R } = state(s.m), i = +id.slice(1), p = HOME[AT[R[i]][i]], P = poseOf(v), up = outward(p, lifted(v, id)); let U = hang(LEVEL, true); if (P && P.orb) U = at(U, P.orb, 1, 0, 0, 0); if (P && P.a && p[P.ax] === P.lay) U = at(U, spin(P.ax, P.a), 1, 0, 0, 0); const L = lie(0, U);
  for (let d = 0; d < 6; d++) { const n = DIRS[d], o = TOP + z / 1000; if (p[d >> 1] !== (d & 1 ? -1 : 1) || L.facing(d, n[0] * 1.5, n[1] * 1.5, n[2] * 1.5) < 0) continue; st.put(l, low(at(U, FACE[d], .965, p[0] * up + n[0] * o, p[1] * up + n[1] * o, p[2] * up + n[2] * o), .22), 0, 1, 3); }
  return true;
};
let arrows = null;
/** A hint: an arrow of gold lies along the layer that should turn, or round the side. */
cube.arrow3 = (st, core, a, glow) => {
  if (!a.turn) return false; look(st); const C = st.carver;
  if (!arrows) {
    C.reset(1); C.fillStyle = M.gold; C.at(0, 70); C.beginPath(); C.moveTo(120, 440); C.lineTo(600, 440); C.lineTo(600, 330); C.lineTo(880, 500); C.lineTo(600, 670); C.lineTo(600, 560); C.lineTo(120, 560); C.closePath(); C.fill(); const one = st.flat(C.ops, M.gold, 16);
    C.reset(1); C.at(0, 70); C.beginPath(); const p = []; for (let i = 0; i <= 26; i++) { const t = -.5 + i / 26 * 4.2; p.push([500 + 400 * Math.cos(t), 500 + 400 * Math.sin(t)]); } for (let i = 26; i >= 0; i--) { const t = -.5 + i / 26 * 4.2; p.push([500 + 300 * Math.cos(t), 500 + 300 * Math.sin(t)]); }
    const t = 3.7, h = (r, q) => [500 + r * Math.cos(q), 500 + r * Math.sin(q)]; p.splice(27, 0, h(480, t), h(350, t + .55), h(220, t)); C.fillStyle = M.gold; p.forEach((q, i) => (i ? C.lineTo(...q) : C.moveTo(...q))); C.closePath(); C.fill(); arrows = [one, st.flat(C.ops, M.gold, 16)];
  }
  const [ax, lay, n] = read(a.turn), way = n === 3 ? -1 : 1, h = hit(V, a.x, a.y); if (!h) return true; const q = DIRS[h.d], w = [0, 0, 0]; w[ax] = way; let dir = [w[1] * q[2] - w[2] * q[1], w[2] * q[0] - w[0] * q[2], w[0] * q[1] - w[1] * q[0]], U = hang(LEVEL, !!core.s.pure); const P = poseOf(core.v); if (P && P.a) U = at(U, spin(P.ax, P.a), 1, 0, 0, 0);
  const o = (core.s.pure ? TOP : MTOP) + 1.06, set = (l, F, s, x, y, z) => { for (const e of l) e[10] = glow * .45; st.put(l, at(U, F, s, x, y, z), 0, 1, 3); };
  if (dir.some(Boolean)) { const s = .3 * Math.sin(now / 160), y = [q[1] * dir[2] - q[2] * dir[1], q[2] * dir[0] - q[0] * dir[2], q[0] * dir[1] - q[1] * dir[0]]; set(arrows[0], [dir[0], y[0], q[0], dir[1], y[1], q[1], dir[2], y[2], q[2]], 1.5, ...h.p.map((k, j) => (q[j] ? q[j] * o : dir[j] ? dir[j] * s : k))); }
  else { const F = FACE[h.d], cw = way * (h.d & 1 ? -1 : 1) < 0; set(arrows[1], m3(cw ? F : m3(F, [-1, 0, 0, 0, 1, 0, 0, 0, -1]), spin(2, (cw ? -1 : -1) * (now / 500 % (2 * Math.PI)))), 2.2, q[0] * o, q[1] * o, q[2] * o); }
  return true;
};

export function stand(st) {
  stage = st; hand(st);
  box = [block(.085, 5), block(.085, 2), block(.09, 1)].map((g, i) => st.pool.bucket('Mcubebody' + i, () => g));
  tile = [sticker({ roll: .055, k: 7, turn: 9, dome: .012, rings: 5 }), sticker({ roll: .055, k: 3, turn: 4, dome: .012, rings: 2 }), sticker({ roll: .06, k: 1, turn: 1 })].map((g, i) => st.pool.bucket('Mcubetile' + i, () => g));
}
