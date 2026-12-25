// The turning cube. A true cube in 3D, seen without perspective, so that every sticker
// is an exact parallelogram and a small cube is exactly the picture of a big one.
//
// In a mixed world the slots are the stickers. In a world of nothing but cubes the
// slots are the blocks, and each block IS the cube inside it: same outline, same
// colours, turned the same way. For that, a block hands down `pass`: how it is held.
//
// This file knows the cube and paints it flat. On the Stage it stands in the round:
// stage/cube3.js takes the same tables, twists and hands, and builds it out of stone.
import { M, mul, inv, scaleOf, clamp, ss, easeOut, easeInOut, tray, mix, shade, fade } from '../lib.js';

/* ---------- the 24 ways to hold a cube ----------
   x right, y up, z towards you. Matrices are 3x3, row by row. */
export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];   // right left up down front back
const [RIGHT, LEFT, UP, DOWN, FRONT, BACK] = [0, 1, 2, 3, 4, 5];
export const m3 = (a, b) => {
  const o = Array(9);
  for (let r = 0; r < 9; r += 3) for (let c = 0; c < 3; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6];
  return o;
};
export const on = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
export const spin = (ax, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return ax === 0 ? [1, 0, 0, 0, c, -s, 0, s, c] : ax === 1 ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
};
const quarter = ax => spin(ax, Math.PI / 2).map(Math.round);
const same = (a, b) => a.every((x, i) => x === b[i]);
export const ROT = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];                // number 0 is "as it stands"
for (let i = 0; i < ROT.length; i++) for (let ax = 0; ax < 3; ax++) {
  const r = m3(quarter(ax), ROT[i]).map(x => x + 0);
  if (!ROT.some(q => same(q, r))) ROT.push(r);
}
const find = m => ROT.findIndex(q => same(q, m));
export const MUL = ROT.map(a => ROT.map(b => find(m3(a, b))));
export const INV = ROT.map((_, i) => MUL[i].indexOf(0));
export const DIR = ROT.map(r => DIRS.map(d => DIRS.findIndex(e => same(e, on(r, d)))));       // where a direction goes
export const TURN = [0, 1, 2].map(ax => { const q = find(quarter(ax)); return [0, q, MUL[q][q], MUL[q][MUL[q][q]]]; });
const OPP = d => d ^ 1;

// the 27 blocks, numbered by where they belong; block 13 is the hidden heart
export const HOME = Array.from({ length: 27 }, (_, i) => [((i / 9) | 0) - 1, ((i / 3) | 0) % 3 - 1, i % 3 - 1]);
const num = p => (p[0] + 1) * 9 + (p[1] + 1) * 3 + p[2] + 1;
export const AT = ROT.map(r => HOME.map(p => num(on(r, p))));
const kind = i => HOME[i].filter(Boolean).length;          // 3 corner, 2 edge, 1 centre, 0 heart

/* ---------- twists ----------
   A twist is one letter: axis, layer, and quarter turns (1 to 3, by the right hand). */
const code = (ax, lay, n) => String.fromCharCode(65 + ax * 9 + (lay + 1) * 3 + n - 1);
export const read = ch => { const c = ch.charCodeAt(0) - 65; return [(c / 9) | 0, ((c / 3) | 0) % 3 - 1, c % 3 + 1]; };
/** Add a twist to a list of twists, letting twists about the same axis merge and cancel. */
function add(list, ax, lay, n) {
  let k = list.length; const run = [0, 0, 0];
  while (k && read(list[k - 1])[0] === ax) { const [, l, q] = read(list[--k]); run[l + 1] += q; }
  run[lay + 1] += n;
  return list.slice(0, k) + run.map((q, l) => (q & 3 ? code(ax, l - 1, q & 3) : '')).join('');
}
const twist = (R, ax, lay, n) => R.map((r, i) => (HOME[AT[r][i]][ax] === lay ? MUL[TURN[ax][n]][r] : r));
const START = Array(27).fill(0);
const states = new Map();
/** How every block is held after these twists: {R, by: which block is at each place, solved} */
export function state(list) {
  let c = states.get(list);
  if (!c) {
    let R = START; for (const ch of list) R = twist(R, ...read(ch));
    const by = Array(27); R.forEach((r, i) => { by[AT[r][i]] = i; });
    if (states.size > 3000) states.clear();
    states.set(list, c = { R, by, solved: name(R) === DONE });
  }
  return c;
}
// A cube up to how it is held and the unseen spin of its centres: its name is the same if it looks the same.
const PIECES = HOME.map((_, i) => i).filter(i => kind(i) > 1);
const UPC = num(DIRS[UP]), FRC = num(DIRS[FRONT]), HELD = new Map(ROT.map((_, r) => [AT[r][UPC] * 27 + AT[r][FRC], r]));
const name = R => { const g = INV[HELD.get(AT[R[UPC]][UPC] * 27 + AT[R[FRC]][FRC])]; return String.fromCharCode(...PIECES.map(i => 65 + MUL[g][R[i]])); };
const DONE = name(START);

const TWISTS = []; for (let ax = 0; ax < 3; ax++) for (const lay of [-1, 1, 0]) for (const n of [1, 3, 2]) TWISTS.push([ax, lay, n]);
const cost = w => w.reduce((c, t) => c + (t[2] === 2 ? 2 : 1), 0), undo = ([ax, lay, n]) => [ax, lay, 4 - n];
let book;                                                  // every cube at most two twists from solved
function openBook() {
  book = new Map([[DONE, []]]);
  for (const a of TWISTS) { const A = twist(START, ...a); const k = name(A), w = [undo(a)]; if (!book.has(k) || cost(book.get(k)) > cost(w)) book.set(k, w); }
  for (const a of TWISTS) { const A = twist(START, ...a);
    for (const b of TWISTS) if (b[0] !== a[0] || b[1] > a[1]) { const k = name(twist(A, ...b)), w = [undo(b), undo(a)]; if (!book.has(k) || cost(book.get(k)) > cost(w)) book.set(k, w); } }
}
/** The next twist toward solved: the short way if there is one of four twists or fewer, else back the way we came. */
function next(list) {
  const { R, solved } = state(list); if (solved) return null;
  const back = [...list].reverse().map(ch => undo(read(ch)));
  if (back.length < 2) return back[0];
  if (!book) openBook();
  let top = back, c = cost(back);
  const look = (w, Q) => { const k = book.get(name(Q)); if (k && cost(w) + cost(k) < c) { top = [...w, ...k]; c = cost(top); } };
  look([], R);
  if (c > 2) for (const a of TWISTS) look([a], twist(R, ...a));
  if (c > 3) for (const a of TWISTS) { const A = twist(R, ...a); for (const b of TWISTS) if (b[0] !== a[0] || b[1] > a[1]) look([a, b], twist(A, ...b)); }
  return top[0];
}

/* ---------- the eye ---------- */
const K = 198, YAW = 36 * Math.PI / 180, PITCH = 30 * Math.PI / 180;                    // K: board units per block
export const V = [Math.cos(YAW), 0, -Math.sin(YAW),                                             // across
  Math.sin(PITCH) * Math.sin(YAW), -Math.cos(PITCH), Math.sin(PITCH) * Math.cos(YAW),    // down
  Math.cos(PITCH) * Math.sin(YAW), Math.sin(PITCH), Math.cos(PITCH) * Math.cos(YAW)];    // towards you
const VT = [V[0], V[3], V[6], V[1], V[4], V[7], V[2], V[5], V[8]];
export const FRAME = [[BACK, DOWN], [FRONT, DOWN], [RIGHT, FRONT], [RIGHT, BACK], [RIGHT, DOWN], [LEFT, DOWN]];   // right and down on each face, so boards sit upright
const STICKER = .88;
const glow = n => .05 * (-.35 * n[0] - .8 * n[1] + .5 * n[2] - .35);                     // light from the upper left
export const pt = (F, p, k = K) => { const q = on(F, p); return [500 + k * q[0], 500 + k * q[1]]; };
const plus = (p, q, k) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
/** The matrix that lays a 1000 x 1000 square of side w on face d, centred at p. */
function lay(F, p, d, w, k = K) {
  const [u, v] = FRAME[d].map(i => on(F, DIRS[i])), o = pt(F, p, k), z = k * w / 1000;
  return [u[0] * z, u[1] * z, v[0] * z, v[1] * z, o[0] - 500 * z * (u[0] + v[0]), o[1] - 500 * z * (u[1] + v[1])];
}

// the outline of a cube, whichever way up
const HEX = [[-1, 1, -1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, 1]].map(p => pt(V, p.map(x => x * 1.5)));

/** The convex outline of some points, clockwise. */
function around(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = l => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  return [...half(p), ...half(p.reverse())];
}

/* ---------- colours ---------- */
export const COL = [shade(M.carnelian, -.035), mix(M.jasper, M.gold, .22), M.shell, mix(M.gold, '#ecd06a', .5), M.lapis, M.malachite];
const NAMES = ['a carnelian sticker', 'a jasper sticker', 'a shell sticker', 'a gold sticker', 'a lapis sticker', 'a malachite sticker'];
const PLASTIC = M.bitumen;

/* ---------- how a board is held inside its block ----------
   v.pass comes from the board around: {R, a, rel, show, from, id, key}. R is the turn (a is its number, or -1
   while it moves). rel says how the colours were dealt. Colours only make sense against the board around, and
   there is always another board around, so the outermost one painted takes its colours from the one inside. */
const hue = v => (v.my ? MUL[v.my.rel][hue(v.my.from)] : v.hue0 || 0);
function take(v, now) {
  const q = v.pass;
  if (!q || !q.cube || q === v.seen) return;
  v.seen = q;
  for (let u = q.from, i = 0; u && i < 12; u = u.my && u.my.from, i++) if (u === v) return;   // a cube inside itself keeps its own bearing
  const old = v.my || v.hue0 !== undefined ? hue(v) : -1;
  v.my = q;
  if (old < 0) return;
  let top = v, way = 0; while (top.my) { way = MUL[way][top.my.rel]; top = top.my.from; }
  if (top.born === now) { top.hue0 = MUL[INV[way]][old]; top.born = -1; }
}
const held = new WeakMap();        // the same, for auto(), which is not shown v

/* ---------- motion: v.tw a twist running out, v.drag a layer under the finger, v.orb a look round the back ---------- */
export function pose(v, now) {
  const p = { ax: 0, lay: 9, a: 0, n: 0, k: 0, orb: null };
  if (v.still || now === undefined) return p;
  if (v.drag && v.drag.ax !== undefined) Object.assign(p, { ax: v.drag.ax, lay: v.drag.lay, a: v.drag.a });
  else if (v.tw) {
    const { ax, lay, n, from, t0, dur } = v.tw, e = 1 - (dur > 300 ? easeInOut : easeOut)(clamp((now - t0) / dur));
    if (e > 0) Object.assign(p, { ax, lay, n, a: from * e, k: e });
  }
  if (v.orb) {
    const { y, p: q, t0, in0 } = v.orb, e = (t0 === undefined ? 1 : 1 - easeInOut(clamp((now - t0) / 380))) * (in0 === undefined ? 1 : easeInOut(clamp((now - in0) / 380)));
    if (e > 0) { const c = Math.cos(q * e), s = Math.sin(q * e); p.orb = m3(m3(VT, m3([1, 0, 0, 0, c, s, 0, -s, c], V)), spin(1, y * e)); }
  }
  return p;
}
function settle(v, now) {
  if (v.tw && now - v.tw.t0 >= v.tw.dur) v.tw = null;
  if (v.orb && v.orb.t0 !== undefined && now - v.orb.t0 >= 380) v.orb = null;
  if (v.drag && now - v.drag.t > 5000) letGo(v, now);                  // the finger went away without saying so
  if (v.orb && v.orb.t0 === undefined && now - v.orb.t > 9000) { v.orb.t0 = now; v.grip = false; }
}
function letGo(v, now) {            // the layer springs back
  const { ax, lay, a } = v.drag; v.drag = null; v.grip = false;
  if (ax !== undefined) v.tw = { ax, lay, n: 0, from: a, t0: now, dur: 90 + 130 * Math.min(1, Math.abs(a)) };
}

/* ---------- the opening ----------
   Falling into a block, the blocks in front of it make way. The engine says which and how far:
   v.way = {slot, t, size}, set just before a board is painted; slot is null when nobody is falling into it. */
const round = { stage: null };     // the Stage, when there is one: it does all this in the round
export const stand = stage => { round.stage = stage; };
function opening(v, by) {
  const w = v.way, L = w && w.slot && !v.still && !round.stage ? ss(.2, .85, w.t) : 0;
  if (L <= 0) return null;
  const at = by.indexOf(+w.slot.slice(1));
  return at < 0 ? null : { at, L };
}

/* ---------- pictures: black faces and the stickers on them, gathered by colour so they are cheap to paint ---------- */
const picture = k => ({ k, faces: [], groups: new Map() });
/** A black face, hu by hw half blocks, centred at o. */
function blackFace(pic, F, f, o, hu, hw) {
  const [u, w] = FRAME[f.d].map(i => DIRS[i]);
  pic.faces.push({ c: shade(M.bitumen, .03 + f.glow * .7), q: [[-hu, -hw], [hu, -hw], [hu, hw], [-hu, hw]].flatMap(([i, j]) => pt(F, plus(plus(o, u, i), w, j), pic.k)) });
}
function sticker(pic, F, f, o, col) {
  const c = shade(COL[col], f.glow); let l = pic.groups.get(c); if (!l) pic.groups.set(c, l = []);
  l.push(lay(F, o, f.d, STICKER, pic.k));
}
const soft = (g, m, r) => {
  const [a, b, c, d, e, f] = m, R = 1000 - r, x = (u, v) => a * u + c * v + e, y = (u, v) => b * u + d * v + f;
  g.moveTo(x(0, r), y(0, r));
  if (!r) { g.lineTo(x(1000, 0), y(1000, 0)); g.lineTo(x(1000, 1000), y(1000, 1000)); g.lineTo(x(0, 1000), y(0, 1000)); g.closePath(); return; }
  g.quadraticCurveTo(x(0, 0), y(0, 0), x(r, 0), y(r, 0)); g.lineTo(x(R, 0), y(R, 0)); g.quadraticCurveTo(x(1000, 0), y(1000, 0), x(1000, r), y(1000, r));
  g.lineTo(x(1000, R), y(1000, R)); g.quadraticCurveTo(x(1000, 1000), y(1000, 1000), x(R, 1000), y(R, 1000)); g.lineTo(x(r, 1000), y(r, 1000)); g.quadraticCurveTo(x(0, 1000), y(0, 1000), x(0, R), y(0, R));
  g.closePath();
};
const strip = (g, m, v0, v1) => { const p = [[90, v0], [910, v0], [910, v1], [90, v1]]; p.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5])); g.closePath(); };
function stones(g, pic) {
  const r = g.px * pic.k > 9 ? 150 : 0;
  for (const [c, l] of pic.groups) { g.fillStyle = c; g.beginPath(); for (const m of l) soft(g, m, r); g.fill(); }
}
function paint(g, pic) {
  for (const { c, q } of pic.faces) { g.fillStyle = c; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.lineTo(q[4], q[5]); g.lineTo(q[6], q[7]); g.fill(); }
  stones(g, pic);
  if (g.px * pic.k < 60) return;
  const all = [...pic.groups.values()].flat(), pass = (c, a, fn) => fade(g, a, () => { g.fillStyle = c; g.beginPath(); fn(); g.fill(); });
  pass(M.bitumen, .07, () => all.forEach((m, i) => { if (i * 7 % 5 < 2) soft(g, m, 150); }));      // no two stones quite alike
  pass(M.shell, .2, () => all.forEach(m => strip(g, m, 14, 34)));
  pass(M.bitumen, .2, () => all.forEach(m => strip(g, m, 966, 986)));
}

/* ---------- how near we are ----------
   Two sizes of cube are plenty to look at. Smaller ones wait under the colours of the cube they build, and come
   out as it nears. v.r is this board's size against the frame. A cube that stands inside itself is painted at
   many sizes in one frame: the biggest is the one that counts. */
const see = (g, v, pic) => (v.ref === undefined ? 1 : ss(.13, .3, g.px * 1000 * pic.k / K / v.ref / 3));
const close = v => v.r === undefined || v.r / 3 > .13;
function measure(g, v, now) {
  const c = g.canvas; if (v.still || !c || !(c.width > 0)) return;
  if (v.at !== now) { v.at = now; v.last = v.top || 0; v.top = 0; }
  v.ref = v.way ? v.way.size : Math.min(c.height, c.width);
  v.top = Math.max(v.top, g.px * 1000 / v.ref); v.r = Math.max(v.top, v.last);
}

/* ---------- build: everything that has to be drawn, back to front ----------
   A cube at rest is one slab. A cube being twisted is three, and the far ones are painted first. */
function build(s, v, now) {
  const { R, by } = state(s.m), P = pose(v, now), my = s.pure ? v.my : null;
  const A = my ? my.R : ROT[0], Q = P.orb ? m3(P.orb, A) : A, moving = !!(P.a || P.orb || (my && my.a < 0));
  const W = m3(V, Q), c = s.pure ? hue(v) : 0, ci = INV[c], show = my && !P.orb && !P.a ? my.show : 63;
  const slabs = !P.a ? [9] : on(W, DIRS[P.ax * 2])[2] > 0 ? [-1, 0, 1] : [1, 0, -1];
  const open = s.pure ? opening(v, by) : null, gone = p => !!open && ahead(W, p, HOME[open.at]);
  const out = { m: s.m, slots: [], pics: [], open, moving: moving && !open };
  for (const l of slabs) {
    const turning = P.a && l === P.lay, F = turning ? m3(W, spin(P.ax, P.a)) : W, S = turning ? m3(Q, spin(P.ax, P.a)) : Q;
    const sides = [];
    for (let d = 0; d < 6; d++) { const n = on(F, DIRS[d]); if (n[2] > .02) sides.push({ d, ax: d >> 1, to: d & 1 ? -1 : 1, glow: glow(n) }); }
    const first = out.slots.length, places = [];
    for (let a = 0; a < 27; a++) if (l === 9 || HOME[a][P.ax] === l) places.push(a);

    if (!open) {                                              // the whole slab as one picture
      const pic = picture(K), mid = [0, 0, 0], half = [1.5, 1.5, 1.5]; if (l !== 9) { mid[P.ax] = l; half[P.ax] = .5; }
      for (const f of sides) {
        if (!(show >> f.d & 1)) continue;
        blackFace(pic, F, f, plus(mid, DIRS[f.d], half[f.ax]), half[FRAME[f.d][0] >> 1], half[FRAME[f.d][1] >> 1]);
        for (const a of places) if (HOME[a][f.ax] === f.to) sticker(pic, F, f, plus(HOME[a], DIRS[f.d], .5), DIR[ci][DIR[INV[R[by[a]]]][f.d]]);
      }
      out.pics.push(pic);
    }
    if (!s.pure) {
      for (const f of sides) for (const a of places) {
        const p = HOME[a]; if (p[f.ax] !== f.to) continue;
        const i = by[a], h = DIR[INV[R[i]]][f.d]; let m = lay(F, plus(p, DIRS[f.d], .5), f.d, STICKER);
        if (turning && P.n && P.k) {                          // the board on a carried sticker rights itself as it goes
          const w = TURN[P.ax][P.n & 3], from = DIR[INV[w]][f.d], u = DIR[w][FRAME[from][0]], q = u === FRAME[f.d][0] ? 0 : u === FRAME[f.d][1] ? 1 : u === (FRAME[f.d][0] ^ 1) ? 2 : -1;
          if (q) {
            const t = q * P.k * Math.PI / 2, co = Math.cos(t), si = Math.sin(t), z = 1 / (Math.abs(co) + Math.abs(si));
            m = mul(m, [co * z, si * z, -si * z, co * z, 500 - 500 * z * (co - si), 500 - 500 * z * (si + co)]);
          }
        }
        out.slots.push({ id: 's' + (i * 6 + h), m, tint: COL[h], label: NAMES[h] });
      }
    } else {
      places.sort((a, b) => on(F, HOME[a])[2] - on(F, HOME[b])[2]);
      for (const a of places) {
        const p = HOME[a], i = by[a], away = gone(p), seen = []; let any = away;
        for (const f of sides) {
          const nb = plus(p, DIRS[f.d], 1), edge = Math.abs(nb[f.ax]) > 1;
          if (!edge && !gone(nb) && !(open && num(nb) === open.at) && !(P.a && (nb[P.ax] === P.lay) !== !!turning)) continue;
          any = true;
          if (away || !edge || show >> f.d & 1) seen.push({ f, edge });
        }
        if (!any) continue;
        const r0 = state(s.d).R[i], T = MUL[R[i]][INV[r0]], n = turning || P.orb || (my && my.a < 0) ? -1 : MUL[my ? my.a : 0][T], at = pt(F, p), dim = open && a !== open.at ? .5 * open.L : 0;
        let bare = 0; for (const { f } of seen) bare |= 1 << DIR[INV[T]][f.d];
        let [x, y] = at, z = 1, pic = null;
        if (away) { const q = on(F, plus(p, HOME[open.at], -1)); z = 1 - open.L; x += q[0] * K * .7 * open.L; y += q[1] * K * .7 * open.L; }
        const hide = !seen.length || z < .02; if (z < .02) { z = 1; [x, y] = at; }
        if (open && !hide) {                                  // blocks that part are painted one by one
          pic = picture(3 * K);
          for (const { f, edge } of seen) { const o = plus([0, 0, 0], DIRS[f.d], .5); blackFace(pic, F, f, o, .5, .5); if (edge) sticker(pic, F, f, o, DIR[ci][DIR[INV[R[i]]][f.d]]); }
        }
        out.slots.push({
          id: 'k' + i, flush: true, m: [z / 3, 0, 0, z / 3, x - z * 500 / 3, y - z * 500 / 3], at, pic, sink: open && a === open.at ? open.L : 0, hide, path: HEX, tint: COL[DIR[ci][homeSide(i)]],
          label: ['the heart of the cube', 'a centre block', 'an edge block', 'a corner block'][kind(i)],
          solid: !close(v) || (n < 0 && v.r * v.ref < 630),     // too small to be worth a new picture at every step of a turn
          pass: { cube: 1, R: n < 0 ? m3(S, ROT[T]) : ROT[n], a: n, rel: r0, show: bare, dim, from: v, id: 'k' + i, key: n < 0 ? 'm' + now : n + '.' + MUL[r0][c] + '.' + bare },
        });
      }
    }
    if (first && out.slots.length > first) out.slots[first].slab = out.pics.length - 1;
  }
  if (open && open.L > .98) {                                 // nothing stands before it now, and it may want room to turn
    const j = out.slots.findIndex(k => k.sink); if (j >= 0) out.slots.push(...out.slots.splice(j, 1));
  }
  for (const k of out.slots) k.of = out;                      // a cube can stand inside itself, so v may change while the slots are painted
  return out;
}
/** In the round, what is turned away from you is still there: it may be on the way to where you are. */
function unseen(s, b) {
  const has = new Set(b.slots.map(k => k.id)), out = [], { R } = state(s.m);
  for (let i = 0; i < 27; i++) {
    const p = HOME[AT[R[i]][i]], [x, y] = pt(V, p);
    if (s.pure) { if (!has.has('k' + i)) out.push({ id: 'k' + i, hide: true, flush: true, m: [1 / 3, 0, 0, 1 / 3, x - 500 / 3, y - 500 / 3], tint: COL[homeSide(i)], label: 'a block out of sight', of: b }); continue; }
    for (let h = 0; h < 6; h++) if (HOME[i][h >> 1] === (h & 1 ? -1 : 1) && !has.has('s' + (i * 6 + h))) out.push({ id: 's' + (i * 6 + h), hide: true, m: [.1, 0, 0, .1, x - 50, y - 50], tint: COL[h], label: NAMES[h], of: b });
  }
  return out;
}
const homeSide = i => Math.max(0, DIRS.findIndex(d => HOME[i][0] * d[0] + HOME[i][1] * d[1] + HOME[i][2] * d[2] === 1));
/** Does place p stand between the eye and place q? */
function ahead(W, p, q) {
  let any = false;
  for (let k = 0; k < 3; k++) { const d = (p[k] - q[k]) * Math.sign(W[6 + k]); if (d < 0) return false; if (d > 0) any = true; }
  return any;
}

/* ---------- pointing ---------- */
/** What is under a point of the board: {d: side, p: place}, or null beside the cube. */
export function hit(W, x, y) {
  x = (x - 500) / K; y = (y - 500) / K;
  for (let d = 0; d < 6; d++) {
    if (on(W, DIRS[d])[2] < .02) continue;
    const [u, w] = FRAME[d].map(i => DIRS[i]), a = on(W, u), b = on(W, w), o = on(W, plus([0, 0, 0], DIRS[d], 1.5));
    const D = a[0] * b[1] - a[1] * b[0], X = x - o[0], Y = y - o[1], i = (X * b[1] - Y * b[0]) / D, j = (a[0] * Y - a[1] * X) / D;
    if (Math.abs(i) < 1.5 && Math.abs(j) < 1.5) return { d, p: plus(plus(DIRS[d], u, Math.round(i)), w, Math.round(j)) };
  }
  return null;
}
/** The layer that a stroke (dx, dy) across side d at place p carries, and how far: a is the turn in radians.
    The stroke is taken apart along the two edges of the side, so what you hold stays under your finger. */
function stroke(W, { d, p }, dx, dy, only) {
  const [u, w] = FRAME[d].map(i => on(W, DIRS[i])), D = (u[0] * w[1] - u[1] * w[0]) * K, go = [(dx * w[1] - dy * w[0]) / D, (u[0] * dy - u[1] * dx) / D];
  const len = q => Math.hypot(q[0], q[1]), k = only !== undefined ? FRAME[d].indexOf(only) : Math.abs(go[1]) * len(w) > Math.abs(go[0]) * len(u) ? 1 : 0;
  const i = FRAME[d][k], a = DIRS[d], b = DIRS[i], x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ax = x.findIndex(Boolean);
  return { i, ax, lay: p[ax], a: clamp(x[ax] * go[k] / 1.5, -Math.PI, Math.PI) };
}
/** The side and place an action means. */
function spot(s, v, W, a) {
  const { R, by } = state(s.m), i = a.slot ? +a.slot.slice(1) : -1;
  if (a.x != null) {
    let q = null; if (s.pure && i >= 0 && R[i] !== undefined) q = pt(W, HOME[AT[R[i]][i]]);
    if (!q || Math.hypot(q[0] - a.x, q[1] - a.y) > .5) return hit(W, a.x, a.y);   // else the keyboard cursor is on block i
  }
  if (i < 0) return null;
  if (!s.pure) { const b = (i / 6) | 0; return R[b] === undefined ? null : { d: DIR[R[b]][i % 6], p: HOME[AT[R[b]][b]] }; }
  if (R[i] === undefined) return null;
  const p = HOME[AT[R[i]][i]], A = v.my && v.my.a > 0 ? INV[v.my.a] : 0;
  const d = [FRONT, UP, RIGHT].map(e => DIR[A][e]).find(e => p[e >> 1] === (e & 1 ? -1 : 1));
  return d === undefined ? null : { d, p };
}

function turn(s, ctx, [ax, lay, n], from, dur = 240) {       // n may be negative here; from: where the layer is now
  const { v, now } = ctx;
  if (!(n & 3)) return false;
  if (s.m.length > 1200) { ctx.sound('no'); ctx.say('This cube is wound up too far. Deal it again.'); return false; }
  s.m = add(s.m, ax, lay, n & 3);
  if (n === 3) n = -1;
  const left = v.tw && v.tw.ax === ax && v.tw.lay === lay ? pose(v, now).a : 0;
  v.tw = { ax, lay, n, from: from ?? left - n * Math.PI / 2, t0: now, dur }; v.drag = null; v.grip = false;
  ctx.sound('turn');
  return true;
}
const clockwise = d => [d >> 1, d & 1 ? -1 : 1, d & 1 ? 1 : 3];

const within = (g, m, fn) => { const p = g.px; g.save(); g.transform(...m); g.px = p * scaleOf(m); fn(); g.px = p; g.restore(); };
const shadow = (g, pic) => { g.fillStyle = M.bitumen; g.beginPath(); for (const { q } of pic.faces) { g.moveTo(q[0], q[1]); for (let i = 2; i < 8; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); } g.fill(); };
const size = g => Math.round(Math.log2(g.px || 1) * 8);         // tells the paintings of a cube inside itself apart
/** The colours of this cube laid thinly over the boards on it, fading as you come near. */
function veil(g, v, pic, a = v.veil / g.globalAlpha) {
  const q = see(g, v, pic); a = clamp(a);
  if (q < 1) fade(g, a * (1 - q), () => paint(g, pic));
  fade(g, a * (.12 + .3 * q), () => stones(g, pic));
}

/** In the round the cube hangs over its tray; let into the stone under it is a ring for it to hang over. */
function inlay(g, pal) {
  g.strokeStyle = mix(pal.bg, M.gold, .72); g.at(0, 4); g.lineWidth = 7; g.beginPath(); g.arc(500, 500, 452, 0, 7); g.stroke();
  g.strokeStyle = mix(pal.bg, pal.tint, .6); g.lineWidth = 4; g.beginPath(); g.arc(500, 500, 424, 0, 7); g.stroke();
  for (const [x, y] of [[70, 70], [930, 70], [70, 930], [930, 930]]) { g.fillStyle = mix(pal.bg, M.gold, .72); g.at(0, 9); g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); }
  g.at();
}

const scramble = (rng, n) => { let m = '', was = -1; while (m.length < n) { let ax = rng.int(3); if (ax === was) ax = (ax + 1 + rng.int(2)) % 3; m += code(ax, rng.chance(.5) ? 1 : -1, rng.chance(.5) ? 1 : 3); was = ax; } return m; };
const fresh = (m, pure) => (pure ? { m, pure: 1, d: m } : { m });

export default {
  id: 'cube', name: 'The cube', age: 'Budapest, 1974',
  rule: 'Drag a sticker to twist its layer, until every face is one colour. Drag beside the cube to look behind it.',
  boonRule: 'Win inside any part of the cube and it takes back one twist, a true step toward solved.',
  relief: { inset: .8 },                                   // a broad rim of its own colour stays round the board on a sticker
  unhurried: s => (s.pure && round.stage ? 2.2 : 1),       // from cube to cube is a short way, and worth looking at
  drag: true, noTween: true, keys: ['u', 'd', 'l', 'f', 'b', 'v'],

  init(rng, { hard, pure }) {
    const n = pure ? 1 + (rng.chance(.2 + .7 * hard) ? 1 : 0) + (hard > .7 ? rng.int(3) : 0) : hard < .1 ? 1 + rng.int(2) : Math.round(1.5 + 3.5 * hard + 4 * hard * hard);
    return fresh(scramble(rng, n), pure);
  },
  near(rng, { pure }) {
    const s = fresh(scramble(rng, 1), pure), [ax, l] = read(s.m);
    // a part that the last twist carries along, if it can be seen before and after
    const then = new Set(build({ ...s, m: '' }, {}).slots.map(k => k.id)), all = build(s, {}).slots;
    const { R, by } = state(s.m), ride = all.filter(k => then.has(k.id) && HOME[by.indexOf(s.pure ? +k.id.slice(1) : (k.id.slice(1) / 6) | 0)][ax] === l);
    return { s, home: rng.pick(ride.length ? ride : all).id };
  },

  /** In a world of cubes the board is the cube and nothing else. */
  outline(s, v) {
    if (!s.pure || !v.my) return null;
    return v.built && v.built.moving ? around(v.built.pics.flatMap(p => p.faces.flatMap(({ q }) => [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]]))) : HEX;
  },
  live(s, v, now) {
    v.still = v.map === null;                       // the engine is taking a small picture: hold still
    if (v.still) return false;
    if (s.pure) take(v, now);
    settle(v, now);
    if (v.tw || v.drag || v.orb) return true;
    const w = s.pure && !round.stage && v.way && v.way.slot ? v.way : null, sign = s.pure ? (v.my ? v.my.key : '') + '/' + hue(v) + '/' + (w && w.t > .2 ? w.slot + ss(.2, .85, w.t).toFixed(3) : '') + close(v) : '';
    if (sign === v.sign) return false;
    v.sign = sign; return true;
  },
  slots(s, pal, v, now) {
    if (s.pure) { take(v, now); held.set(s, v.my ? v.my.a : 0); }
    const b = build(s, v, now);
    if (now !== undefined) v.built = b;
    return round.stage && v.map !== null ? b.slots.concat(unseen(s, b)) : b.slots;
  },
  base(g, s, pal, v, now) {
    if (g.carve) { if (!s.pure) { tray(g, pal); inlay(g, pal); } return; }
    if (s.pure) {
      take(v, now);
      if (!v.my && v.hue0 === undefined) { v.hue0 = 0; v.born = now; }
      measure(g, v, now);
    }
    if (!s.pure || (!v.my && !(v.r > 1.4))) tray(g, pal);        // in a world of cubes there is no tray, only more cube
    const e = v.map && v.map.values().next().value;            // paint what the engine has laid out
    if (e && e.k.of) v.built = e.k.of;
    if (!v.built || v.built.m !== s.m) v.built = build(s, v, now);
    v.veil = 0; if (!v.sizes || v.sizes.size > 9) v.sizes = new Map(); v.sizes.set(size(g), v.built);
    if (!v.built.open) paint(g, v.built.pics[0]);
  },
  cell(g, s, k, pal, v) {                                     // the ground of the slots is painted slab by slab
    if (g.carve) return;
    if (k.pic) fade(g, 1 - k.sink, () => paint(g, k.pic));     // the block we fall into gives way to the cube in it
    else if (k.slab) within(g, inv(k.m), () => { veil(g, v, k.of.pics[k.slab - 1]); paint(g, k.of.pics[k.slab]); });
  },
  face(g, s, k, pal, v) {
    if (g.carve) return;
    if (k.pic) veil(g, v, k.pic, 1); else v.veil = g.globalAlpha;
  },
  over(g, s, pal, v) {
    if (g.carve) return;
    const b = (v.sizes && v.sizes.get(size(g))) || v.built; if (!b || b.open) return;
    if (!s.pure || close(v)) veil(g, v, b.pics[b.pics.length - 1]);
    if (s.pure && v.my && v.my.dim) for (const pic of b.pics) fade(g, v.my.dim, () => shadow(g, pic));     // blocks round the one we are in stand back
  },

  act(s, a, ctx) {
    const { v, now } = ctx, W = m3(V, s.pure && v.my ? v.my.R : ROT[0]);
    if (a.turn) return turn(s, ctx, read(a.turn));
    if (a.type === 'drag') {
      if (a.phase === 'start') {
        const h = round.stage && !a.slot ? null : hit(W, a.x0, a.y0); v.tw = v.drag = v.orb = null; v.grip = true;
        if (h) v.drag = { ...h, a: 0, t: now }; else v.orb = { y: 0, p: 0, t: now };
        return true;                                   // nothing has changed yet, but this wakes the engine, and live() keeps it awake
      }
      const x = a.x - a.x0, y = a.y - a.y0, h = v.drag, o = v.orb;
      if (o && o.t0 === undefined) {
        if (a.phase === 'end') { o.t0 = now; v.grip = false; } else Object.assign(o, { y: x * .0085, p: clamp(y * .006, -1.9, 1.9), t: now });
        return false;
      }
      if (!h) return false;
      const far = Math.hypot(x, y), t = stroke(W, h, x, y, h.i);
      if (far > 45) h.i = t.i;                           // by now the direction is meant
      Object.assign(h, { ax: t.ax, lay: t.lay, a: t.a, t: now });
      if (a.phase !== 'end') return false;
      const q = t.a / (Math.PI / 2), n = Math.abs(q) < .22 ? 0 : Math.sign(q) * Math.max(1, Math.round(Math.abs(q)));
      const from = h.a - n * Math.PI / 2, dur = 90 + 130 * Math.min(1, Math.abs(from));
      if (n) return turn(s, ctx, [h.ax, h.lay, n], from, dur);
      letGo(v, now); return false;
    }
    const hold = s.pure && v.my && v.my.a > 0 ? INV[v.my.a] : 0;
    if (a.type === 'key') {
      if (a.key === 'v') { v.orb = { y: Math.PI, p: -1.05, in0: now, t0: now + 1900 }; return true; }
      const d = { u: UP, d: DOWN, l: LEFT, f: FRONT, b: BACK }[a.key];
      return d === undefined ? false : turn(s, ctx, clockwise(DIR[hold][d]));
    }
    const h = spot(s, v, W, a); if (!h) return false;
    if (a.type === 'tap') return turn(s, ctx, clockwise(h.d));
    const t = a.type === 'swipe' && stroke(W, h, ...{ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a.dir]);
    return t ? turn(s, ctx, [t.ax, t.lay, t.a < 0 ? -1 : 1]) : false;
  },
  status(s) { return state(s.m).solved ? 'won' : null; },

  boon(s, id, ctx) {
    const w = next(s.m); if (!w) return 'The cube was already whole.';
    turn(s, ctx, w, undefined, 620);
    return state(s.m).solved ? 'The last twist comes undone.' : 'The cube takes one twist back.';
  },
  stake() { return 'the cube turns one step back toward solved'; },

  /** One stroke along a layer we can see, or a tap on the face that has to turn. */
  auto(s) {
    const w = next(s.m); if (!w) return null;
    const a0 = (s.pure && held.get(s)) || 0, back = INV[Math.max(0, a0)], { R, by } = state(s.m);
    const e = DIR[Math.max(0, a0)][w[0] * 2], ax = e >> 1, flip = e & 1 ? -1 : 1, l = w[1] * flip, n = (w[2] === 3 ? -1 : 1) * flip;   // as the player sees it
    let side = ax === 2 ? RIGHT : FRONT, p = [[l, 0, 1], [0, l, 1], [1, 0, l]][ax], act = { type: 'swipe', dir: [['up', 'down'], ['left', 'right'], ['down', 'up']][ax][n > 0 ? 1 : 0] }, q = n;
    if (s.pure && ax === 2 && l === 1) { side = FRONT; p = [0, 0, 1]; act = { type: 'tap' }; q = -1; }
    const [x, y] = pt(V, plus(p, DIRS[side], .5)), i = by[AT[back][num(p)]], h = DIR[INV[R[i]]][DIR[back][side]];
    return { ...act, slot: s.pure ? 'k' + i : 's' + (i * 6 + h), x, y, turn: code(w[0], w[1], (q * flip) & 3) };
  },
};
