// The siege. An engine with a long beam, a castle of loose blocks, and three idols on and in it.
// The blocks are real: squares with weight and friction that lean on each other, tip, slide and come to rest. A pile that nobody touches sleeps, and a sleeping pile does not stir by a hair.
// Time goes in steps of five milliseconds, and after every step the numbers are rounded, so a slow screen, a fast one and a saved game see the same fall.
import { M, clamp, lerp, ss, tray, tile, rosette, disc, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const { abs, min, max, sin, cos, hypot, sqrt, round, PI, atan2 } = Math, D = PI / 180;
const DT = 5, FALL = .0016, GROUND = 884, LEFT = 384, RIGHT = 958, C = 84;      // one step of time; weight, in units a millisecond each millisecond; the floor, the mantlet and the frame, which stop what slides; the side of a block
const KIND = {      // half as wide and half as high as it is, what a square unit of it weighs, how hard it holds on, and the blow that breaks it
  b: { w: C / 2 - .7, h: C / 2, d: 1, f: .62, hard: 1.0 }, s: { w: C / 2 - .7, h: C / 2, d: 2.3, f: .7 }, w: { w: C / 2 - .7, h: C / 2, d: .45, f: .5, hard: .5 },
  l: { w: C * 1.5 - .7, h: 28, d: .5, f: .5, hard: .85 }, r: { w: C * 1.5 - .7, h: 28, d: 1.6, f: .65 }, i: { w: 29, h: 39, d: .8, f: .6, hard: .34 },
};
for (const k of Object.values(KIND)) { k.m = 4 * k.w * k.h * k.d / 7000; k.i = k.m * (k.w * k.w + k.h * k.h) / 3; }      // a brick weighs one
const SHOT = { r: 25, m: 3.4, f: .45 }; SHOT.i = SHOT.m * SHOT.r * SHOT.r / 2;

/* ---------- the pile ---------- */
const SLOP = .25, MARGIN = 1.2, NEARLY = .3, QUIET = 60, STILL = .014, CALM = .00022;      // how deep two may sit in each other; from where they feel each other; how many steps something must be quiet before it sleeps, and what quiet means
const r2 = x => round(x * 100) / 100, r5 = x => round(x * 1e5) / 1e5, r7 = x => round(x * 1e7) / 1e7;
function body(k, e, at) { const K = k === 'o' ? SHOT : KIND[k], [x, y, a, q = QUIET, u = 0, v = 0, w = 0] = at; return { k, e, x, y, a, q, u, v, w, W: K.w, H: K.h, R: K.r || 0, r: K.r || hypot(K.w, K.h), im: 1 / K.m, ii: 1 / K.i, f: K.f, hard: K.hard, c: cos(a), n: sin(a), dead: 0, hit: 0, g: 0, i: 0 }; }
/** The pile as things that can move, made from the state. */
function lift(s) { const b = s.b.map(e => body(e[1], e, e.slice(2))); if (s.o) b.push(body('o', s.o, s.o)); return { b, m: new Map() }; }
/** And back into the state: what sleeps needs three numbers, what moves seven. */
function lay(s, w) {
  s.b = []; s.o = null; for (const b of w.b) { const p = b.q >= QUIET ? [b.x, b.y, b.a] : [b.x, b.y, b.a, b.q, b.u, b.v, b.w]; if (b.k === 'o') s.o = p; else s.b.push([b.e[0], b.k, ...p]); }
}
const touch = (A, B, nx, ny, x, y, sep, id) => ({ A, B, nx, ny, ax: x - A.x, ay: y - A.y, bx: B ? x - B.x : 0, by: B ? y - B.y : 0, sep, id, N: 0, T: 0, mn: 0, mt: 0, mu: 0, e: 0, v0: 0 });
/** Two boxes: the face that keeps them apart best, and the edge of the other cut to its width. The normal points from A to B. */
function boxes(A, B, out) {
  const dx = B.x - A.x, dy = B.y - A.y, co = abs(A.c * B.c + A.n * B.n), si = abs(A.c * B.n - A.n * B.c), ax = A.c * dx + A.n * dy, ay = A.c * dy - A.n * dx, bx = B.c * dx + B.n * dy, by = B.c * dy - B.n * dx;
  const f0 = abs(ax) - A.W - co * B.W - si * B.H; if (f0 > MARGIN) return; const f1 = abs(ay) - A.H - si * B.W - co * B.H; if (f1 > MARGIN) return; const f2 = abs(bx) - B.W - co * A.W - si * A.H; if (f2 > MARGIN) return; const f3 = abs(by) - B.H - si * A.W - co * A.H; if (f3 > MARGIN) return;
  let f = 1, s = f1; if (f0 > s + NEARLY) { f = 0; s = f0; } if (f3 > s + NEARLY) { f = 3; s = f3; } if (f2 > s + NEARLY) f = 2;
  const P = f < 2 ? A : B, Q = f < 2 ? B : A, up = f & 1, g = f < 2 ? 1 : -1, d = f === 0 ? ax : f === 1 ? ay : f === 2 ? -bx : -by, o = d < 0 ? -1 : 1;      // P holds the face, Q leans on it
  const nx = (up ? -P.n : P.c) * o, ny = (up ? P.c : P.n) * o, tx = -ny, ty = nx, hn = up ? P.H : P.W, ht = up ? P.W : P.H;
  const lx = -(nx * Q.c + ny * Q.n), ly = -(ny * Q.c - nx * Q.n), side = abs(lx) > abs(ly) ? (lx > 0 ? 0 : 2) : ly > 0 ? 1 : 3;      // the edge of Q that looks at P
  const p = side === 0 ? [Q.W, -Q.H, Q.W, Q.H] : side === 1 ? [Q.W, Q.H, -Q.W, Q.H] : side === 2 ? [-Q.W, Q.H, -Q.W, -Q.H] : [-Q.W, -Q.H, Q.W, -Q.H];
  let x1 = Q.x + Q.c * p[0] - Q.n * p[1], y1 = Q.y + Q.n * p[0] + Q.c * p[1], x2 = Q.x + Q.c * p[2] - Q.n * p[3], y2 = Q.y + Q.n * p[2] + Q.c * p[3];
  let t1 = (x1 - P.x) * tx + (y1 - P.y) * ty, t2 = (x2 - P.x) * tx + (y2 - P.y) * ty, i1 = 0, i2 = 1; const l = t2 - t1; if (abs(l) < 1e-9) return;
  const cut = t => { const q = (t - t1) / l; return [x1 + (x2 - x1) * q, y1 + (y2 - y1) * q]; }, ends = [[x1, y1, t1, i1], [x2, y2, t2, i2]].map(([x, y, t, i]) => (t > ht ? [...cut(ht), 2 + i] : t < -ht ? [...cut(-ht), 4 + i] : [x, y, i])); if (max(t1, t2) < -ht || min(t1, t2) > ht) return;
  for (const [x, y, i] of ends) { const sep = (x - P.x) * nx + (y - P.y) * ny - hn; if (sep <= MARGIN) out.push(touch(A, B, nx * g, ny * g, x - nx * sep / 2, y - ny * sep / 2, sep, f * 64 + side * 8 + i)); }
}
/** The stone and a box, the normal from the stone to the box. */
function round1(O, B, out) {
  const dx = O.x - B.x, dy = O.y - B.y, x = B.c * dx + B.n * dy, y = B.c * dy - B.n * dx, cx = clamp(x, -B.W, B.W), cy = clamp(y, -B.H, B.H); let nx = x - cx, ny = y - cy, l = hypot(nx, ny), sep;
  if (l > O.R + MARGIN) return; if (l > 1e-6) { nx /= l; ny /= l; sep = l - O.R; } else { const ex = B.W - abs(x), ey = B.H - abs(y); if (ex < ey) { nx = x < 0 ? -1 : 1; ny = 0; sep = -ex - O.R; } else { nx = 0; ny = y < 0 ? -1 : 1; sep = -ey - O.R; } }
  const X = B.c * nx - B.n * ny, Y = B.n * nx + B.c * ny; out.push(touch(O, B, -X, -Y, O.x - X * O.R, O.y - Y * O.R, sep, 1));
}
/** A wall that does not move: everything stays where x * nx + y * ny < d. */
function plane(A, nx, ny, d, id, out) {
  const far = A.x * nx + A.y * ny - d; if (far < -A.r - MARGIN) return; if (A.R) { out.push(touch(A, null, nx, ny, A.x + nx * A.R, A.y + ny * A.R, -far - A.R, id)); return; }
  let a = null, b = null; for (let i = 0; i < 4; i++) { const u = i & 1 ? A.W : -A.W, v = i & 2 ? A.H : -A.H, x = A.x + A.c * u - A.n * v, y = A.y + A.n * u + A.c * v, sep = d - x * nx - y * ny; if (sep > MARGIN) continue; const t = touch(A, null, nx, ny, x, y, sep, id + i); if (!a || sep < a.sep) { b = a; a = t; } else if (!b || sep < b.sep) b = t; }
  if (a) out.push(a); if (b) out.push(b);
}
const close = (A, B) => { const d = A.r + B.r + MARGIN, x = A.x - B.x; if (x > d || x < -d) return false; const y = A.y - B.y; return y <= d && y >= -d && x * x + y * y < d * d; };
const meet = (A, B, out) => { if (A.R) round1(A, B, out); else if (B.R) round1(B, A, out); else boxes(A, B, out); };
/** Something wakes, and with it everything that leans on it. */
function stir(w, b) { const l = [b]; b.q = 0; while (l.length) { const A = l.pop(); for (const B of w.b) if (B !== A && B.q >= QUIET && !B.dead && close(A, B)) { const o = []; meet(A, B, o); if (o.length) { B.q = 0; l.push(B); } } } }
const speed = c => { const { A, B } = c; let x = -(A.u - A.w * c.ay), y = -(A.v + A.w * c.ax); if (B) { x += B.u - B.w * c.by; y += B.v + B.w * c.bx; } return [x, y]; };
function push(c, x, y) { const { A, B } = c, i = A.q < QUIET ? 1 : 0; if (i) { A.u -= x * A.im; A.v -= y * A.im; A.w -= (c.ax * y - c.ay * x) * A.ii; } if (B && B.q < QUIET) { B.u += x * B.im; B.v += y * B.im; B.w += (c.bx * y - c.by * x) * B.ii; } }
function solve(L, soft) {
  for (const c of L) {
    const { nx, ny } = c, tx = -ny, ty = nx; let [x, y] = speed(c); let j = -(x * tx + y * ty) * c.mt; const lim = c.mu * c.N, T = clamp(c.T + j, -lim, lim); j = T - c.T; c.T = T; push(c, tx * j, ty * j);
    [x, y] = speed(c); const b = c.sep > 0 ? c.sep / DT : soft ? max(-.12, .16 * min(0, c.sep + SLOP) / DT) : -c.e, N = max(0, c.N - (x * nx + y * ny + b) * c.mn); j = N - c.N; c.N = N; push(c, nx * j, ny * j);
  }
}
/** One step. see: whoever wants to know what broke and what struck what. Gives true as long as anything moves. */
function step(w, see, drag = 0) {
  const L = [], n = w.b.length; let any = false; for (const b of w.b) if (b.q < QUIET) { any = true; b.v += FALL * DT; if (drag) { const k = 1 - drag; b.u *= k; b.w *= k; if (b.v < 0) b.v *= k; } } if (!any) return false;
  for (let i = 0; i < n; i++) w.b[i].i = i;
  for (let i = 0; i < n; i++) { const A = w.b[i];
    for (let j = i + 1; j < n; j++) { const B = w.b[j], a = A.q < QUIET, b = B.q < QUIET; if (!a && !b || !close(A, B)) continue; const from = L.length; meet(A, B, L); if (a !== b && L.length > from) { const c = L[from], [x, y] = speed(c); if (hypot(x, y) > .05) stir(w, a ? B : A); } }
  }
  for (const A of w.b) if (A.q < QUIET) { if (A.y + A.r > GROUND - MARGIN) plane(A, 0, 1, GROUND, 1000, L); if (A.x + A.r > RIGHT - MARGIN) plane(A, 1, 0, RIGHT, 1010, L); if (!A.R && A.x - A.r < LEFT + MARGIN || A.x - A.r < 60) plane(A, -1, 0, A.R ? -44 : -LEFT, 1020, L); }
  const old = w.m, m = w.m = new Map();
  for (const c of L) {
    const { A, B, nx, ny } = c, a = A.q < QUIET, b = B && B.q < QUIET, key = (A.i * 64 + (B ? B.i : 63)) * 2048 + c.id, was = old.get(key), an = c.ax * ny - c.ay * nx, at = c.ax * nx + c.ay * ny; let k = 0, t = 0; if (a) { k += A.im + an * an * A.ii; t += A.im + at * at * A.ii; }
    if (b) { const bn = c.bx * ny - c.by * nx, bt = c.bx * nx + c.by * ny; k += B.im + bn * bn * B.ii; t += B.im + bt * bt * B.ii; } c.mn = 1 / k; c.mt = 1 / t; c.mu = B ? sqrt(A.f * B.f) : A.f;
    const [x, y] = speed(c); c.v0 = -(x * nx + y * ny); if (c.v0 > .16 && c.sep < c.v0 * DT) c.e = (A.R || B?.R ? .22 : .1) * c.v0; if (was) { c.N = was.N; c.T = was.T; push(c, nx * c.N - ny * c.T, ny * c.N + nx * c.T); } m.set(key, c);
  }
  for (let i = 0; i < 6; i++) solve(L, true);
  for (const b of w.b) if (b.q < QUIET) { b.x = r2(b.x + b.u * DT); b.y = r2(b.y + b.v * DT); b.a = r5(b.a + b.w * DT); b.c = cos(b.a); b.n = sin(b.a); }
  for (let i = 0; i < 3; i++) solve(L, false);
  for (const c of L) if (c.A.R && c.sep < .5) c.A.hit = 1; for (const c of L) if (c.v0 > .12 && c.sep < c.v0 * DT) { const { A, B } = c, hit = c.v0 / (A.im + (B ? B.im : 0)); see?.blow(c, hit); for (const b of [A, B]) if (b?.hard && hit > b.hard && (b.k === 'i' || n > 6)) b.dead = 1; }
  // who leans on whom: a heap sleeps when all of it is quiet
  const up = w.b.map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (const { A, B, sep } of L) if (B && A.q < QUIET && B.q < QUIET && sep < .5) up[root(A.i)] = root(B.i);
  for (const b of w.b) if (b.q < QUIET) { b.u = r5(b.u); b.v = r5(b.v); b.w = r7(b.w); const still = hypot(b.u, b.v) < STILL && abs(b.w) < CALM; b.g = still ? b.q + 1 : 0; }
  const least = new Map(); for (const b of w.b) if (b.q < QUIET) { const r = root(b.i); least.set(r, min(least.get(r) ?? QUIET, b.g)); }
  for (const b of w.b) if (b.q < QUIET) { b.q = b.g < QUIET ? b.g : QUIET - 1; if (least.get(root(b.i)) >= QUIET) { b.q = QUIET; b.u = b.v = b.w = 0; b.x = r2(round(b.x * 10) / 10); b.y = r2(round(b.y * 10) / 10); b.a = round(b.a * 1000) / 1000; } }
  return true;
}

/* ---------- what counts ---------- */
const idols = s => s.b.reduce((n, e) => n + (e[1] === 'i'), 0), moving = s => s.d > 0 || !!s.o || s.b.some(e => e.length > 5), over = s => !idols(s) || (!s.n && !moving(s));
const idOf = (n, k) => (k === 'i' ? 'i' : 'b') + n, find = (s, id) => s.b.findIndex(e => idOf(e[0], e[1]) === id);
const LEAN = .62, SUNK = 40;      // an idol has fallen when it leans so far, or stands so much lower than it was set up
/** One step of the whole thing, and what comes of it: what broke is gone, an idol that fell is gone, and a stone that has done its work crumbles. w.c: steps since the stone left, w.t: steps since it struck. */
function go(w, see) {
  w.c++; if (w.t) w.t++; const on = step(w, see && { blow: (c, hit) => see.blow(c, hit, w) }, w.t > 260 ? min(.03, (w.t - 260) * .0001) : 0);
  for (const b of w.b) {
    if (b.k === 'o') { if (!w.t && b.hit) w.t = 1; if (b.hit) { b.w *= .985; b.u = r5(b.u * .996); } if (w.t > 60 && hypot(b.u, b.v) < .05 || w.t > 420) b.dead = 1; }
    if (b.k === 'i' && b.q < QUIET && (abs(b.a) > LEAN || b.y - w.h[b.e[0]] > SUNK)) b.dead = 1;
    if (b.dead) { see?.gone(b, w); stir(w, b); }
  }
  if (w.b.some(b => b.dead)) { w.b = w.b.filter(b => !b.dead); w.gone = true; }
  return on;
}
const rise = s => { const w = lift(s); w.h = s.h; w.c = s.c; w.t = s.t; return w; };
const down = (s, w) => { lay(s, w); s.c = w.c; s.t = w.t; };

/* ---------- the engine that throws ---------- */
const AXLE = [214, 768], ARM = 142, WAIT = 22, LOW = -6, HIGH = 80;      // where the beam turns, how long it is, how many steps it takes to come over, and how flat and steep it can throw
const force = p => .62 + p * .0082, tip = a => [AXLE[0] - ARM * sin(a * D), AXLE[1] - ARM * cos(a * D)];      // the stone leaves where the beam stands square to its way
const start = (a, p) => { const [x, y] = tip(a), V = force(p); return { x, y, u: V * cos(a * D), v: -V * sin(a * D) }; };
/** Where a stone thrown like this is after t milliseconds. */
const along = (o, t) => [o.x + o.u * t, o.y + o.v * t + FALL * t * t / 2];
/** The angle at which a throw of this strength goes through a point: the flat way, or the steep one. Null if it is too far. */
function angle(p, x, y, steep) { let a = 30; const V = force(p) ** 2; for (let i = 0; i < 6; i++) { const [X, Y] = tip(a), dx = x - X, dy = Y - y; if (dx < 30) return dy > 0 ? HIGH : LOW; const q = V * V - FALL * (FALL * dx * dx + 2 * dy * V); if (q < 0) return null; a = atan2(V + (steep ? 1 : -1) * sqrt(q), FALL * dx) / D; } return a; }
/** How the engine is set for a stone to go through this point: with a good pull, or the hardest if that does not reach. */
function towards(x, y) { for (const p of [78, 88, 100]) { const a = angle(p, x, y); if (a !== null) return [clamp(r2(a), LOW, HIGH), p]; } return [44, 100]; }
const PULL = 270, SHY = 34;      // so far back is all it can bear; less than this is no pull at all
/** A pull, from where the finger landed to where it is. */
function pulled(a) { const x = a.x0 - a.x, y = a.y - a.y0, l = hypot(x, y); return l < SHY || x < -l * .5 ? null : [clamp(r2(atan2(y, max(x, 1)) / D), LOW, HIGH), round(clamp((l - SHY) / (PULL - SHY)) * 100)]; }

/* ---------- castles ----------
   Letter and column, from the left and from the ground up: each piece lies on whatever is there already. b brick, s heavy stone, w wood; l a beam of wood and r one of stone, three columns wide; i an idol. */
const CASTLES = [
  [0, 'b0 b2 b2 b4 b4 b4 i0 i2 i4'], [0, 'b1 b1 b3 b3 i2 l2 i2 b0 i0'],
  [0, 'w0 w0 w2 w2 l1 i.4 i1.6 b4 b4 i4'], [0, 'b0 b0 i1 b2 b2 i2 b3 b3 b3 i3'],
  [0, 'b0 s2 s2 s2 i2 b4 b4 b4 b4 i4 b1 i0'], [0, 'b0 i1 b2 b2 b2 b2 i2 b3 b3 i4 w4'],
  [1, 'b0 b0 b0 i1 s2 s2 s2 i2 b3 s4 s4 i4'], [1, 's0 b0 b0 b0 i1 b2 b2 s3 s3 s3 i3 i4'],
  [1, 's0 b0 i1 s2 b2 l1 i1 b3 b3 b3 s4 s4 i4'], [1, 's0 s0 i1 s2 s2 l1 b0 b2 b3 s3 i3 s4 b4 i4'],
  [1, 'b0 s1 b1 s2 s2 b2 s3 s3 b3 b3 i3 i1 i4'], [1, 's1 s1 s3 s3 r2 b1 b3 i2 l2 i2 i0'],
  [1, 's0 s1 s2 s3 s4 b0 i1 s2 i3 b4 b0 b2 b4 l1 b3.5 i2 b0'],
  [2, 's0 s0 s0 b0 i1 s2 s2 b2 i2 s3 s3 s3 i4 w4'], [2, 's0 s0 i1 s2 s2 l1 b1 s0 i2 b4 b4 b4 s3 i3'],
  [2, 's0 s0 s0 i1 s2 s2 s2 l1 w1 i0 s3 s3 b3 b4 b4 b4 b4 i4'], [2, 's1 s1 s3 s3 i2 r2 b1 b3 b1 b3 i2 l2 i2 w1 w3 b0 b4 b4'],
  [2, 's0 b0 s2 s2 b4 b4 i1 i3 r1 w3 w4 b0 b2 b1 l1 i1 b0 b2'], [2, 's0 s0 b0 b0 i1 b2 s2 b2 b2 l1 w0 i1 w2 b4 b4 b4 b3 i3 b4 i4'],
  [2, 's0 s0 i1 s2 s2 r1 w0 i1 w2 s3 b3 b4 i4 b4'],
];
const COLUMN = 548;
function build(t) { const b = []; for (const p of t.split(' ')) { const k = p[0], x = COLUMN + C * +p.slice(1), K = KIND[k]; let top = GROUND; for (const o of b) if (abs(o[2] - x) < KIND[o[1]].w + K.w - 3) top = min(top, o[3] - KIND[o[1]].h); b.push([b.length, k, r2(x), r2(top - K.h), 0]); } return b; }

/* ---------- what happens in one go ---------- */
/** Everything falls to where it will lie, at once; the eye is shown the same fall in its own time. */
function settle(s, ctx) {
  const v = ctx.v; v.w = null; if (s.d) { s.d = 0; s.n++; } if (!v.calm && moving(s)) v.play = { w: rise(s), t0: ctx.now, k: 0, see: witness(v, ctx.now), of: s }; const w = rise(s); let k = 0; while (go(w) && k++ < 1500); for (const b of w.b) { b.q = QUIET; b.u = b.v = b.w = 0; } w.b = w.b.filter(b => b.k !== 'o'); down(s, w); s.c = s.t = s.r = 0;
}
/** What stands on it notices that a piece is gone. */
function take(s, n, ctx) { const w = rise(s), b = w.b.find(b => b.k !== 'o' && b.e[0] === n); if (!b) return; stir(w, b); w.b = w.b.filter(x => x !== b); dust(ctx.v, ctx.now, b); down(s, w); settle(s, ctx); }
/** The stone leaves. The one before it has been lying about long enough. */
function hurl(s, w, v, now) { const o = start(s.a, s.p); w.b = w.b.filter(b => b.k !== 'o'); w.b.push(body('o', null, [o.x, o.y, 0, 0, o.u, o.v, .004])); w.c = w.t = 0; s.l = [s.a, s.p, 0]; if (v) v.loosed = now; }
const ready = s => !s.d && (!s.o || s.t > 0);
function loose(s, [a, p], ctx) { s.a = a; s.p = p; s.n--; s.d = WAIT; s.r = 0; ctx.v.tk = ctx.now; ctx.v.next = null; ctx.sound('string'); return true; }
/** What a throw would bring: how many idols would be left, how much would have moved, and what it strikes first. */
function trial(s, a, p, most = 420) { const w = rise(s), was = new Map(w.b.map(b => [b, b.x + b.y])); w.b = w.b.filter(b => b.k !== 'o'); s = { a, p }; hurl(s, w); let first = null; const see = { blow(c) { if (!first && c.A.R || !first && c.B?.R) first = c.A.R ? c.B : c.A; }, gone() {} }; for (let k = 0; k < most && go(w, see); k++); let m = 0; for (const b of w.b) if (b.k !== 'o') m += min(80, abs(b.x + b.y - was.get(b))); return { left: w.b.reduce((n, b) => n + (b.k === 'i'), 0), m, first }; }

/* ---------- looks ---------- */
const CLAY = mix(M.jasper, M.shell, .22), ROCK = mix(M.slate, M.shell, .42), CEDAR = mix(M.jasper, M.bitumen, .5), GOLD = mix(M.gold, M.jasper, .14), BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), FIRE = mix(M.jasper, M.shell, .45), DUST = mix(M.shell, M.jasper, .28);
const HUE = { b: CLAY, s: ROCK, w: CEDAR, l: CEDAR, r: ROCK, i: GOLD, o: ROCK }, NAME = { b: 'a brick', s: 'a heavy stone', w: 'a block of wood', l: 'a beam of wood', r: 'a beam of stone', i: 'an idol' }, MODEL = { b: 'brick', s: 'rock', w: 'wood', l: 'beam', r: 'lintel', i: 'idol' };
const EYE = { b: [C, 0], s: [C, 0], w: [C, 0], l: [56, 0], r: [56, 0], i: [52, 11] };      // how large the board in it is, and how far below its middle
const hue = (n, k) => (k === 'b' ? shade(CLAY, ((n * 7) % 5 - 2) * .016) : HUE[k]), sky = pal => mix(mix(mix(M.slate, M.lapis, .3), pal.tint, .04), M.bitumen, .42);
/** The moon and the evening star stand over it. */
function lights(g, c) { g.fillStyle = c; g.beginPath(); g.arc(160, 176, 44, -.56, PI + .56); g.arc(160, 160, 38, PI + .196, -.196, true); g.closePath(); g.fill(); rosette(g, 268, 158, 26, c, c); }
let seed = 0; const h = q => { const e = sin(seed * 12.9898 + q * 78.233) * 43758.5453; return e - Math.floor(e); };
/** Crumbs, and a cloud of dust. */
function fling(v, t0, n, x, y, c, k, size, spread = 8, hot = 0) { const L = v.bits ||= []; if (L.length > 150) L.splice(0, 70); for (let i = 0; i < n; i++) { seed = v.luck = (v.luck || 0) + 1; L.push({ t0, x: x + (h(1) - .5) * 2 * spread, y: y + (h(2) - .5) * 2 * spread, z: 14 + 26 * h(9), dx: (h(3) - .5) * 1.1 * k, dy: -(.15 + .85 * h(4)) * k * .8, up: .08 * h(5), a: h(6) * 6, w: (h(7) - .5) * .024, s: size * (.55 + .9 * h(8)), c, hot }); } }
function puff(v, t0, x, y, size, long = 900) { const L = v.puffs ||= []; if (L.length > 36) L.splice(0, 12); L.push({ t0, x, y, s: size, long, a: (v.luck = (v.luck || 0) + 1) % 7 }); }
/** A piece goes to dust. */
function dust(v, t0, b) { const c = hue(b.e?.[0] || 0, b.k), wide = b.k === 'l' || b.k === 'r', at = (u, w) => [b.x + b.c * u - b.n * w, b.y + b.n * u + b.c * w]; for (const u of wide ? [-84, 0, 84] : [0]) { const [x, y] = at(u, 0); fling(v, t0, b.k === 'i' ? 16 : 10, x, y, c, b.k === 'i' ? .55 : .34, b.k === 'i' ? 13 : 19, 28, b.k === 'i' ? 1.6 : 0); puff(v, t0, x, y, b.k === 'i' ? 120 : 170, 1100); } if (b.k === 'i') { v.fell = { t0, x: b.x, y: b.y }; } v.busy = max(v.busy || 0, t0 + 1100); }
/** What the page sees and hears of it. Without ctx it only sees: that is a fall that has been decided already. */
const witness = (v, t0, ctx) => ({
  now: w => (ctx ? ctx.now : t0 + v.play.k * DT),
  blow(c, hit, w) {
    if (hit < .10) return; const t = this.now(w), x = c.A.x + c.ax, y = c.A.y + c.ay, shot = c.A.R || c.B?.R; if (hit > .16) puff(v, t, x, y, 26 + min(1, hit) * (shot ? 150 : 90), 500 + 500 * min(1, hit)); if (hit > .3) fling(v, t, min(9, hit * 8 | 0), x, y, shot && c.B ? hue(1, (c.A.R ? c.B : c.A).k) : DUST, .12 + .2 * min(1, hit), 9); v.busy = max(v.busy || 0, t + 700);
    if (ctx && !(ctx.now - (v.rang ?? -1e9) < 45)) { v.rang = ctx.now; ctx.sound(shot && hit > .5 ? 'drop' : hit > .3 ? 'place' : 'tick', { k: min(6, hit * 5 | 0) }); }
  },
  gone(b, w) { const t = this.now(w); if (b.k === 'o') { fling(v, t, 6, b.x, b.y, ROCK, .1, 11, 14); puff(v, t, b.x, b.y, 90, 700); } else dust(v, t, b); if (ctx) ctx.sound(b.k === 'i' ? 'turn' : b.k === 'o' ? 'tick' : 'dice'); },
});
const LAST = 1100;
/** Where a crumb is after so long: it flies, falls, and lies on the ground until it is gone. */
function flown(b, now) { const t = now - b.t0, y = b.y + b.dy * t + FALL * .8 * t * t / 2, f = GROUND - b.s * .3; let T = t; if (y > f && b.y < f) T = min(t, (-b.dy + sqrt(b.dy * b.dy + 2 * FALL * .8 * (f - b.y))) / (FALL * .8)); return { x: b.x + b.dx * (T + (t - T) * .15), y: min(y, max(f, b.y)), z: b.z + b.up * T, a: b.a + b.w * T, s: b.s * (1 - ss(LAST * .55, LAST, t)) }; }
/** The pieces as they are to be seen now: the state, or the fall that has been decided and is still being shown. */
function shown(s, v, now) {
  const p = v.play; if (p && p.of === s && now - p.t0 >= 0) { if (now - p.t0 - p.k * DT > 700) v.play = null; else { let on = true; while (on && (p.k + 1) * DT <= now - p.t0) { p.k++; on = go(p.w, p.see); } if (on) return p.w.b; v.play = null; } }
  return null;
}
const pose = (s, v, now) => { const w = shown(s, v, now), r = w ? 0 : s.r || 0, out = (w || s.b).map(e => (w ? { n: e.k === 'o' ? -1 : e.e[0], k: e.k, x: e.x, y: e.y, a: e.a } : { n: e[0], k: e[1], x: e[2] + (e[6] || 0) * r, y: e[3] + (e[7] || 0) * r, a: e[4] + (e[8] || 0) * r })); if (!w && s.o) out.push({ n: -1, k: 'o', x: s.o[0] + (s.o[4] || 0) * r, y: s.o[1] + (s.o[5] || 0) * r, a: s.o[2] }); return out; };
/** How far back the beam leans, in degrees from upright, and how much it is bent. */
const cocked = p => 48 + p * .70;
function lean(s, v, now) {
  const g = v.grip, p = g?.p ?? s.p; if (s.d) { const t = 1 - (s.d - (s.r || 0) / DT) / WAIT, c = cocked(s.p); return [lerp(c, s.a, clamp(t) ** 2.4), 16 * sin(PI * clamp(t)) + s.p * .1 * (1 - t)]; }
  const t = now - (v.loosed ?? -1e9), at = g && g.a === undefined ? cocked(20) : cocked(p), bent = (g?.a !== undefined ? .13 : .06) * p; if (!(t >= 0 && t < 1300) || v.calm) return [at, bent]; const k = ss(420, 1250, t), swing = s.l[0] - 22 * (1 - Math.exp(-t / 40)) * Math.exp(-t / 330) * cos(t / 95); return [lerp(swing, at, k), lerp(-26 * Math.exp(-t / 150) * cos(t / 34), bent, k)];
}
/** Points along the beam, from the axle to the cup: [x, y, angle]. */
function beam(s, v, now, n = 6) { const [a, bent] = lean(s, v, now), out = []; let x = AXLE[0] + kick(v, now), y = AXLE[1]; for (let i = 0; i < n; i++) { const t = (a + bent * ((i + .5) / n - .62) * 1.6) * D, l = ARM / n; out.push([x - sin(t) * l / 2, y - cos(t) * l / 2, t]); x -= sin(t) * l; y -= cos(t) * l; } out.push([x, y, a * D]); return out; }
/** The whole engine jumps back a little when it throws. */
const kick = (v, now) => { const t = now - (v.loosed ?? -1e9); return t >= 0 && t < 900 && !v.calm ? -13 * sin(min(1, t / 90) * PI / 2) * (1 - ss(120, 900, t)) : 0; };

export default {
  id: 'siege', name: 'The siege', age: 'Lachish, 701 BC',
  rule: 'Pull back anywhere and let go: the stone flies the other way. Bring down all three idols before your stones run out.',
  boonRule: 'Win inside a block and it goes to dust, and what stood on it comes down. Inside an idol, the idol falls.',
  keys: ['left', 'right', 'up', 'down', 'space', 'enter'], drag: true, noTween: true, ambient: false, cap: .8,

  init(rng, { hard }) {
    const step = hard < .25 ? 0 : hard < .65 ? 1 : 2, k = rng.pick(CASTLES.map((c, i) => i).filter(i => CASTLES[i][0] === step)), b = build(CASTLES[k][1]);
    return { k, b, h: Object.fromEntries(b.filter(e => e[1] === 'i').map(e => [e[0], e[3]])), n: [6, 5, 5][step], N: [6, 5, 5][step], a: 30, p: 62, d: 0, o: null, c: 0, t: 0, r: 0, l: null, z: Math.round(lerp(13, 6, hard)) };
  },
  near(rng, o) { const s = this.init(rng, o), i = rng.pick(s.b.filter(e => e[1] === 'i')); s.b = s.b.filter(e => e[1] !== 'i' || e === i); s.n = 2; return { s, home: 'i' + i[0] }; },

  live: (s, v, now) => now - (v.tk ?? -1e9) < 90 || !!v.grip || !!v.play && v.play.of === s && now - v.play.t0 < 9000 || now - (v.loosed ?? -1e9) < 1400 || now - (v.busy ?? -1e9) < 60 && now - (v.busy ?? 0) > -5000,
  slots(s, pal, v, now) {
    const at = new Map(pose(s, v, now).map(b => [b.n, b])); return s.b.map(e => { const b = at.get(e[0]), k = e[1], [q, low] = EYE[k], c = cos(b?.a || 0) * q, n = sin(b?.a || 0) * q, x = (b?.x ?? e[2]) - n / q * low, y = (b?.y ?? e[3]) + c / q * low; return { id: idOf(e[0], k), m: [c / 1000, n / 1000, -n / 1000, c / 1000, x - (c - n) / 2, y - (c + n) / 2], tint: hue(e[0], k), enter: 'none', label: NAME[k], k, n: e[0], hide: !b, dim: k === 'i' ? .5 : .8 }; }).concat(s.b.length ? [] : [{ id: 'heart', x: 640, y: GROUND - 170, s: 150, tint: ROCK, label: 'a board under the rubble', k: 's', n: 99 }]);
  },
  relief: { inset: .78 },
  slot3: (THREE, k, m, s, v, now) => place(THREE, m, raised(v, k.id) * EYE[k.k][0] / 1000),

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const night = sky(pal); g.fillStyle = night; g.fillRect(38, 38, 924, 924); if (fine(g, 60, 5)) for (const [x, r] of [[250, 180], [560, 226], [790, 168]]) { g.fillStyle = mix(night, CLAY, .14); g.beginPath(); g.arc(x, GROUND, r, PI, 0); g.fill(); } lights(g, mix(night, M.shell, .4));
    g.fillStyle = mix(pal.bg, pal.tint, .34); g.fillRect(38, GROUND, 924, 962 - GROUND); g.fillStyle = mix(pal.bg, pal.tint, .55); g.fillRect(38, GROUND, 924, 5);
    for (let i = 0; i < s.N; i++) { const x = 82 + i * 46; disc(g, x, 926, 17, i < this.heap(s, v, now) ? ROCK : mix(pal.bg, M.bitumen, .4)); }
    const w = mix(CEDAR, M.shell, .12); g.fillStyle = CEDAR; g.fillRect(LEFT - 34, GROUND - 104, 18, 104);
    if (fine(g, 100, 6)) { const x = kick(v, now); line(g, [[90 + x, 832], [342 + x, 832]], 18, w); line(g, [[148 + x, 832], [AXLE[0] + x, AXLE[1]], [284 + x, 832]], 14, w); for (const q of [136, 296]) { disc(g, q + x, 852, 32, CEDAR); disc(g, q + x, 852, 22, night); line(g, [[q + x - 24, 852], [q + x + 24, 852]], 7, CEDAR); line(g, [[q + x, 828], [q + x, 876]], 7, CEDAR); disc(g, q + x, 852, 8, BRONZE); } } else { g.fillStyle = w; g.fillRect(96, 800, 240, 80); }
  },
  /** How many stones lie on the heap: the next one is in the cup already. */
  heap: (s, v, now) => max(0, s.n - (s.d || now - (v.loosed ?? -1e9) < 900 ? 0 : 1)),
  base3(g, s, pal, v, now) {
    const night = sky(pal); g.fillStyle = night; g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at(-10, 6); lights(g, mix(night, M.shell, .55)); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    for (const [x, y, q, z] of [[250, 884, 380, -14], [600, 884, 520, -12], [842, 884, 236, -13], [440, 884, 200, -8]]) g.solid('siege hill', { x, y, s: q, z, color: mix(night, M.shell, .15) });
    g.fillStyle = mix(pal.bg, pal.tint, .42); g.at(-12, 52); g.fillRect(36, GROUND, 928, 82); g.at(); g.solid('siege band', { x: 500, y: GROUND, s: 924, z: 36, color: mix(pal.bg, pal.tint, .62), rim: BRONZE });
    for (let i = 0; i < s.N; i++) { const x = 82 + i * 50; g.solid('siege nest', { x, y: 930, s: 46, z: 38, color: mix(pal.bg, M.bitumen, .3) }); if (i < this.heap(s, v, now)) g.solid('siege shot', { x, y: 930, s: 42, z: 34, color: ROCK, turn: i * 1.7 }); }
    g.solid('siege mantlet', { x: LEFT - 28, y: GROUND, s: 100, z: -10, color: mix(CEDAR, M.gold, .22), rim: CEDAR });
    const x = AXLE[0] + kick(v, now); g.solid('siege cart', { x, y: AXLE[1], s: 100, z: -10, color: CEDAR, rim: BRONZE }); for (const q of [-78, 82]) g.solid('siege wheel', { x: x + q, y: 850, s: 100, z: -10, color: mix(CEDAR, M.shell, .10), rim: BRONZE, turn: -(x - AXLE[0]) / 34 });
  },

  cell(g, s, k, pal) {
    const [q] = EYE[k.k]; if (g.carve) { g.solid('siege ' + MODEL[k.k], { z: 0, glow: k.k === 'i' ? .22 : 0, color: k.tint, rim: k.k === 'i' ? M.lapis : k.k === 'w' || k.k === 'l' ? BRONZE : mix(k.tint, M.bitumen, .3) }); [g.top, g.brim] = { b: [415, 450], s: [450, 490], w: [415, 450], l: [560, 640], r: [600, 690], i: [900, 960] }[k.k]; return; }
    this.block(g, k.k, k.tint, k.n);
  },
  /** A piece from the front, in the measure of its own cell. */
  block(g, k, c, n) {
    const [q, low] = EYE[k], u = 1000 / q, K = KIND[k], x = 500 - K.w * u, y = 500 - (K.h + low) * u, w = 2 * K.w * u, hh = 2 * K.h * u;
    if (k === 'i') { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x, y + w / 2); g.arc(500, y + w / 2, w / 2, PI, 0); g.lineTo(x + w, y + hh); g.closePath(); g.fill(); if (fine(g, 300, 5)) rosette(g, 500, y + w * .30, w * .2, M.lapis, c); return; }
    tile(g, x, y, w, hh, c, n, 50); if (!fine(g, 1000, 22)) return; const d = mix(c, M.bitumen, .35); g.strokeStyle = d; g.lineWidth = 26; g.strokeRect(x + 40, y + 40, w - 80, hh - 80); if (k === 'w' || k === 'l') for (const e of [.33, .67]) line(g, [[x + 30, y + hh * e], [x + w - 30, y + hh * e]], 18, d);
  },
  face(g, s, k) { if (g.carve) { g.solid('ziggurat crumb', { z: 60, s: 60, color: k.tint }); return; } const [, low] = EYE[k.k], u = k.tint; g.strokeStyle = mix(u, M.bitumen, .25); g.lineWidth = 60; if (fine(g, 1000, 22)) g.strokeRect(80, 80, 840, 840); },

  over(g, s, pal, v, now) {
    const stone = g.carve, all = pose(s, v, now), has = new Set(s.b.map(e => e[0])), dot = (x, y, r, k) => { if (stone) { g.at(64, 5); g.glow = 1.2 * k; disc(g, x, y, r, GOLD); g.glow = 0; g.at(); } else fade(g, k, () => disc(g, x, y, r, GOLD)); };
    if (stone) for (const b of all) if (b.k === 'i') { const x = b.x + sin(b.a) * 46, y = b.y - cos(b.a) * 46; g.solid('flame', { x, y: y + 4, s: 44, z: 30, color: FIRE }); g.solid('pool', { x: b.x, y: b.y - 18, s: 118, z: 4, glow: 0 }); }
    for (const b of all) if (b.k !== 'o' && !has.has(b.n)) { const [q, low] = EYE[b.k]; if (stone) g.solid('siege ' + MODEL[b.k], { x: b.x - sin(b.a) * low, y: b.y + cos(b.a) * low, s: q, z: 0, turn: -b.a, color: hue(b.n, b.k), rim: b.k === 'i' ? M.lapis : BRONZE }); else { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(q / 1000, q / 1000); g.translate(-500, -500 + low * 1000 / q); this.block(g, b.k, hue(b.n, b.k), b.n); g.restore(); } }
    // where the last one went, and where this one would begin to go
    if (g.px > .3) {
      if (s.l && s.l[2] > 0 && !v.play) { const o = start(s.l[0], s.l[1]), n = min(26, s.l[2] * DT / 55 | 0); for (let i = 1; i <= n; i++) { const [x, y] = along(o, i * 55); if (stone) { g.at(4, 3); g.glow = .16; disc(g, x, y, 3.4, M.shell); g.glow = 0; g.at(); } else fade(g, .35, () => disc(g, x, y, 4, M.shell)); } }
      const G = v.grip, a = G ? G.a : s.a, p = G ? G.p : s.p; if (a !== undefined && s.n && !s.d && ready(s) && !over(s)) { const o = start(a, p); for (let i = 1; i <= s.z; i++) { const [x, y] = along(o, i * 42 + (G ? 0 : 0)); if (x > 950 || y > GROUND - 8) break; dot(x, y, 7.5 - 4 * i / s.z, (G ? 1 : .55) * (1 - .6 * i / s.z)); } }
    }
    // the beam, the cup, the stone
    const B = beam(s, v, now), [cx, cy, ca] = B[6], full = s.d || s.n && now - (v.loosed ?? -1e9) >= 760; if (stone) { for (let i = 0; i < 6; i++) g.solid(i ? 'siege limb' : 'siege heel', { x: B[i][0], y: B[i][1], s: 100, z: 14, turn: B[i][2], color: mix(CEDAR, M.shell, .16), rim: BRONZE }); g.solid('siege cup', { x: cx, y: cy, s: 100, z: 12, turn: ca, color: BRONZE }); g.solid('siege drum', { x: B[0][0] + sin(B[0][2]) * ARM / 12, y: AXLE[1], s: 100, z: 6, turn: B[0][2], color: mix(M.shell, M.jasper, .3), rim: BRONZE }); } else { line(g, B.map(b => [b[0], b[1]]), 13, mix(CEDAR, M.shell, .2)); disc(g, AXLE[0] + kick(v, now), AXLE[1], 15, BRONZE); disc(g, cx, cy, 15, BRONZE); }
    if (full) { const q = clamp((now - (v.loosed ?? -1e9) - 760) / 160); if (stone) g.solid('siege shot', { x: cx, y: cy, s: 50 * (s.d ? 1 : q), z: 22, color: ROCK, turn: ca }); else disc(g, cx, cy, 25 * (s.d ? 1 : q), ROCK); }
    for (const b of all) if (b.k === 'o') { if (stone) { g.solid('siege shot', { x: b.x, y: b.y, s: 50, z: 6, color: ROCK, turn: -b.a }); } else { disc(g, b.x, b.y, 25, ROCK); if (fine(g, 25, 6)) disc(g, b.x - 6, b.y - 7, 12, shade(ROCK, .08)); } }
    for (const b of v.bits || []) if (now >= b.t0 && now - b.t0 < LAST) { const p = flown(b, now); if (stone) g.solid('bricks shard', { x: p.x, y: p.y, s: p.s, z: p.z, color: b.c, turn: p.a, tilt: p.a * 1.7 + b.a, glow: b.hot * Math.exp(-(now - b.t0) / 170) }); else poly(g, [0, 1, 2, 3].map(i => [p.x + cos(p.a + i * 1.6) * p.s * .5, p.y + sin(p.a + i * 1.6) * p.s * .5]), b.c); }
    for (const f of v.puffs || []) { const t = (now - f.t0) / f.long; if (t < 0 || t >= 1) continue; if (stone) g.solid('siege dust', { x: f.x, y: f.y - 26 * t, s: f.s * (.5 + .9 * sqrt(t)), z: 46 + 20 * t, glow: t + f.a, color: DUST }); else fade(g, .30 * (1 - t), () => disc(g, f.x, f.y - 26 * t, f.s * (.25 + .3 * sqrt(t)), DUST)); }
    if (v.fell && now >= v.fell.t0 && now - v.fell.t0 < 500 && stone) g.solid('pool', { x: v.fell.x, y: v.fell.y, s: 380 * (1 - (now - v.fell.t0) / 500) + 60, z: 50, glow: 0 });
  },

  act(s, a, ctx) {
    const v = ctx.v; if (a.type === 'drag') { const p = !over(s) && s.n ? pulled(a) : null; if (a.phase !== 'end') { if (!over(s) && s.n) { v.grip = p ? { a: p[0], p: p[1] } : {}; const k = p ? p[1] / 8 | 0 : 0; if (k !== v.notch) { v.notch = k; ctx.sound('tick'); } } return false; } v.grip = null; return p ? this.throw(s, p, ctx) : false; }
    if (over(s)) return false; if (a.step) return this.whole(s, a, ctx); const key = a.type === 'key' ? a.key : '';
    if (key === 'left' || key === 'right') { const p = clamp(s.p + (key === 'left' ? -1 : 1) * (a.again ? 4 : 2), 0, 100); if (p === s.p) return false; s.p = p; ctx.sound('tick'); return true; }
    if (key === 'up' || key === 'down') { const q = clamp(round(s.a) + (key === 'up' ? 1 : -1) * (a.again ? 3 : 1), LOW, HIGH); if (q === s.a) return false; s.a = q; ctx.sound('tick'); return true; }
    if (key === 'space' || key === 'enter') return this.throw(s, [s.a, s.p], ctx);
    if (a.type !== 'tap' || a.x == null) return false; return this.throw(s, a.x < LEFT && a.y > 520 ? [s.a, s.p] : towards(a.x, a.y), ctx);
  },
  /** A stone that is still on its way is not overtaken: the next one waits in the cup until it has struck. */
  throw(s, to, ctx) { if (!s.n) return false; if (ready(s)) return loose(s, to, ctx); ctx.v.next = to; return false; },
  whole(s, a, ctx) { if (!s.n) return false; const v = ctx.v; if (s.d) s.d = 0; loose(s, a.aim, ctx); s.d = 0; const w = rise(s); hurl(s, w, v, ctx.now); down(s, w); settle(s, ctx); return true; },
  tick(s, dt, ctx) {
    const v = ctx.v; if (over(s) || !moving(s)) return false; v.tk = ctx.now; if (v.next && s.n && ready(s)) loose(s, v.next, ctx);
    const w = v.w && v.w.of === s && v.w.c === s.c && v.w.b.length === s.b.length + (s.o ? 1 : 0) ? v.w : rise(s), see = witness(v, 0, ctx), n = idols(s); let did = false, on = true; w.of = s; v.w = w; s.r += min(dt, 100);
    while (s.r >= DT && on) { s.r = r2(s.r - DT); if (s.d && !--s.d) hurl(s, w, v, ctx.now); on = go(w, see) || s.d > 0; if (s.l && !w.t && !s.d) s.l[2] = w.c; if (!w.b.some(b => b.k === 'i')) break; }
    if (w.gone || !on) { did = true; w.gone = false; } down(s, w); if (!on) { s.r = s.c = s.t = 0; v.w = null; }
    if (!idols(s)) { ctx.sound('clear'); settle(s, ctx); } else if (idols(s) < n) ctx.sound('turn', { k: 3 - idols(s) }); return did;
  },
  status: s => (!idols(s) ? 'won' : over(s) ? 'lost' : null),

  boon(s, id, ctx) {
    const i = find(s, id); if (i < 0) return 'That one is dust already.'; const [n, k] = s.b[i], had = idols(s); take(s, n, ctx); const fell = had - idols(s);
    return k === 'i' ? (fell > 1 ? 'The idol falls, and takes another along.' : 'The idol falls.') : `The ${k === 's' || k === 'r' ? 'stone' : k === 'b' ? 'brick' : 'wood'} goes to dust, and ${!fell ? 'what stood on it comes down.' : fell === 1 ? 'an idol comes down with it.' : 'the idols on it come down.'}`;
  },
  /** What the last idol stands on; if it stands on the ground, the idol. */
  wound(s) { let best = null; for (const i of s.b) if (i[1] === 'i') { let on = null, d = 30; for (const e of s.b) if (e !== i) { const K = KIND[e[1]], x = abs(e[2] - i[2]), y = e[3] - i[3]; if (y > 0 && x < K.w + 20) { const gap = y - hypot(K.w, K.h) * .5 - 39 + x * .2; if (gap < d) { d = gap; on = e; } } } best = on || best || i; if (on) break; } return idOf(best[0], best[1]); },
  revive(s, id = this.wound(s), ctx) {
    const i = find(s, id), more = min(s.N - 1, 1 + idols(s)); let t = 'You have '; if (i >= 0) { const c = JSON.parse(JSON.stringify(s)); take(c, s.b[i][0], { ...ctx, v: { calm: true }, sound() {} }); if (idols(c)) { const k = s.b[i][1]; take(s, s.b[i][0], ctx); t = k === 'i' ? 'The idol falls, and you have ' : 'It goes to dust, and you have '; } }
    s.n = more; s.l = null; return t + ['', 'one stone', 'two stones', 'three stones', 'four stones', 'five stones'][more] + ' again.';
  },
  stake: (s, id) => (id[0] === 'i' ? 'this idol falls' : 'this goes to dust, and what stands on it comes down'),

  auto(s, rng) {
    if (over(s) || !s.n) return null; const mark = s.b.filter(e => e[1] === 'i'), had = mark.length, tries = []; for (const e of rng.shuffle(mark.slice())) { tries.push(towards(e[2], e[3])); const a = angle(100, e[2], e[3] - 10, true); if (a) tries.push([clamp(r2(a), LOW, HIGH), 100]); tries.push(towards(e[2] - 10, e[3] + 80)); const f = angle(100, e[2], e[3]); if (f) tries.push([clamp(r2(f), LOW, HIGH), 100]); }
    let best = null, top = -1; for (const [a, p] of tries.slice(0, 7)) { const t = trial(s, a, p), w = (had - t.left) * 1000 + t.m; if (w > top) { top = w; best = { a, p, t }; } if (!t.left || t.left < had && best.t === t && tries.indexOf(best) > 2) break; }
    const f = best.t.first, [x, y] = f ? [f.x, f.y] : along(start(best.a, best.p), 500), e = f && s.b.find(b => b[0] === f.e?.[0]); return { type: 'tap', step: 1, aim: [best.a, best.p], x: r2(clamp(e ? e[2] : x, 60, 940)), y: r2(clamp(e ? e[3] : y, 60, 940)), ...(e ? { slot: idOf(e[0], e[1]) } : {}) };
  },
  sign(g, ink) { g.fillStyle = ink; for (const [x, y] of [[560, 700], [740, 700], [650, 530]]) { rr(g, x, y, 160, 150, 20); g.fill(); } line(g, [[170, 830], [330, 640], [470, 830]], 46, ink); line(g, [[330, 640], [250, 300]], 46, ink); disc(g, 240, 250, 76, ink); for (const [x, y] of [[400, 200], [530, 230], [640, 320]]) disc(g, x, y, 26, ink); },
};
