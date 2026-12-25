// Sculptor O: the drums of draughts, and the king of tafl with his men and those who hem him in. Cut at load from profiles and outlines.
// Units: 1 = one cell, z up, front is -y.
//
//   draughts drum    a round drum with reeds down its side and a flower let into its top. color, rim (what is let into it)
//   draughts block   a drum with eight corners, a niche in every side and a star on top. color, rim
//   draughts crown   a wall with eight stepped towers: it stands on the second drum of a king
//   tafl king        a bearded king with his hands clasped, in a skirt of tufts and a crown of towers. color, rim (eyes)
//   tafl guard       one of his men behind a shield with a round top. color, rim (eyes, flower)
//   tafl raider      one of the others: eight corners, a pointed helmet, a shield like a spearhead. color, rim
//   tafl halo        a wreath round the foot of a man whom nobody can take
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/* ---------- the chisel (as in models-h.js and models-k.js) ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** One flat facet through these corners, seen from its left hand side. ao: one for all, or one for each. */
  facet(P, ao = 1) { const [a, b, c] = P, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = P.map((p, i) => this.v(...p, n[0] / l, n[1] / l, n[2] / l, ao[i] ?? ao)); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]); }
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) { v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]); }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g; }
}
let coarse = false;      // fewer strokes, for boards far off
const rough = f => { coarse = true; try { return f(); } finally { coarse = false; } };
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz, 'ZXY')), new THREE.Vector3(s, s, s));
/** Through a profile of [r, z, ao, how much of the shape], round and round. Corners sharper than `crease` stay sharp. shape(angle) -> how much further out. */
function lathe(prof, seg, shape = null, crease = .72) {
  if (coarse) seg = max(8, Math.ceil(seg * .3)); const c = new Cut(), n = prof.length, dir = [], rows = [];
  for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i, prof[i][3] || 0]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < crease) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null;
  for (const r of rows) {
    const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); let R = r[0], nt = 0, a = r[4]; if (shape && r[6]) { const e = .004, d = shape(t) * r[6]; R += d; nt = -(shape(t + e) - shape(t - e)) * r[6] / (2 * e) / R; a *= clamp(1 + d * 16, .3); } const l = hypot(r[2], r[2] * nt, r[3]) || 1; now.push(c.v(R * C, R * D, r[1], (r[2] * C - r[2] * nt * D) / l, (r[2] * D + r[2] * nt * C) / l, r[3] / l, a)); }
    if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[r[0] > 1e-6 ? j : s]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); }
    was = now; wr = r;
  }
  return c;
}
/** An upright wall round an outline [[x, y], ...] (counterclockwise), every side flat, through rows of [how far in, z, ao]. closed: with a lid. */
function wall(P, rows, lid = true, c = new Cut()) {
  const n = P.length, N = P.map((p, i) => { const q = P[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
  const out = d => P.map((p, i) => { const a = N[(i + n - 1) % n], b = N[i], k = d / max(.3, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k]; }), at = rows.map(r => out(r[0]));
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rows[r - 1], b = rows[r], A = at[r - 1], B = at[r]; c.facet([[...A[i], a[1]], [...A[j], a[1]], [...B[j], b[1]], [...B[i], b[1]]], [a[2] ?? 1, a[2] ?? 1, b[2] ?? 1, b[2] ?? 1]); }
  if (lid) { const [, z, ao = 1] = rows.at(-1), t = at.at(-1), k = c.a.length; for (const [x, y] of t) c.v(x, y, z, 0, 0, 1, ao); for (const f of THREE.ShapeUtils.triangulateShape(t.map(p => new THREE.Vector2(...p)), [])) c.tri(k + f[0], k + f[1], k + f[2]); } return c;
}
const corners = (r, n = 8, a0 = PI / 8) => Array.from({ length: n }, (_, i) => [r * cos(a0 + i * TAU / n), r * sin(a0 + i * TAU / n)]);
/** A block bent round the middle: from angle a to b, r0 to r1 out, z0 to z1 up, its upper edges taken off by e. */
function bent(c, a, b, r0, r1, z0, z1, e, k = 4) {
  if (coarse) { k = 1; e = 0; } const at = (t, r, z) => [r * cos(t), r * sin(t), z], q = e / r1, step = (b - a) / k;
  for (let i = 0; i < k; i++) {
    const s = a + i * step, t = s + step, S = i ? s : s + q, U = i < k - 1 ? t : t - q; c.facet([at(s, r1, z0), at(t, r1, z0), at(t, r1, z1 - e), at(s, r1, z1 - e)], [.5, .5, 1, 1]); c.facet([at(t, r0, z0), at(s, r0, z0), at(s, r0, z1 - e), at(t, r0, z1 - e)], [.35, .35, .9, .9]);
    c.facet([at(S, r0 + e, z1), at(S, r1 - e, z1), at(U, r1 - e, z1), at(U, r0 + e, z1)]); if (!e) continue; c.facet([at(s, r1, z1 - e), at(t, r1, z1 - e), at(U, r1 - e, z1), at(S, r1 - e, z1)]); c.facet([at(t, r0, z1 - e), at(s, r0, z1 - e), at(S, r0 + e, z1), at(U, r0 + e, z1)]);
  }
  c.facet([at(a, r0, z0), at(a, r1, z0), at(a, r1, z1 - e), at(a, r0, z1 - e)], .7); c.facet([at(b, r1, z0), at(b, r0, z0), at(b, r0, z1 - e), at(b, r1, z1 - e)], .7); if (e) { c.facet([at(a, r0, z1 - e), at(a, r1, z1 - e), at(a + q, r1 - e, z1), at(a + q, r0 + e, z1)]); c.facet([at(b, r1, z1 - e), at(b, r0, z1 - e), at(b - q, r0 + e, z1), at(b - q, r1 - e, z1)]); }
  return c;
}
/** Towers that rise in steps, n of them round a ring. */
function towers(c, n, r0, r1, z, h, wide = .78, steps = 3) { const w = PI / n * wide; for (let i = 0; i < n; i++) for (let k = 0; k < steps; k++) { const a = i * TAU / n, q = w * (1 - k / steps); bent(c, a - q, a + q, r0, r1, z + h * k / steps, z + h * (k + 1) / steps, .008, 3); } return c; }
/** A leaf of stone lying along x, from r0 to r1, w wide on each side, swelling to h. */
function leaf(c, a, r0, r1, w, z, h) {
  const n = coarse ? 3 : 8, m = coarse ? 2 : 4, C = cos(a), S = sin(a), at = (i, j) => { const t = i / n, u = j / m, q = w * sin(PI * t ** 1.35) ** .8, x = lerp(r0, r1, t), y = u * q; return [x * C - y * S, x * S + y * C, z + h * (1 - u * u) * sin(PI * clamp(t, .04, .96)) ** .5]; };
  const k = c.a.length, W = 2 * m + 1; for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) { const t = i / n, e = [at(max(0, i - .5), j), at(min(n, i + .5), j), at(clamp(i, .3, n - .3), j - .5), at(clamp(i, .3, n - .3), j + .5)], u = e[1].map((x, q) => x - e[0][q]), v = e[3].map((x, q) => x - e[2][q]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...N) || 1; c.v(...at(i, j), N[0] / l, N[1] / l, N[2] / l, .55 + .45 * (1 - abs(j) / m) * sin(PI * t) ** .4); }
  for (let i = 0; i < n; i++) for (let j = 0; j < W - 1; j++) { const p = k + i * W + j; c.tri(p, p + W, p + W + 1); c.tri(p, p + W + 1, p + 1); } return c;
}

/* ---------- draughts ---------- */
const reeds = t => -.016 * (1 - abs(sin(t * 13)) ** .7);
function drum() {
  const color = lathe([[.36, 0, .15], [.392, .012, .35], [.404, .03, .8], [.4, .046, .9], [.386, .054, .55], [.386, .056, .5, 1], [.392, .066, .8, 1], [.392, .15, .9, 1], [.386, .16, .6, 1], [.386, .162, .5], [.4, .17, .85], [.408, .188], [.408, .208], [.398, .228], [.378, .238], [.35, .236], [.334, .226, .8], [.326, .206, .45], [.118, .204, .6], [.108, .216, .7], [.1, .228], [.074, .234], [.056, .222, .55], [0, .22, .5]], coarse ? 60 : 78, reeds, .8);
  const rim = lathe([[.328, .2, .5], [.324, .211, .9], [.3, .211, .9], [.296, .2, .5]], 60); for (let i = 0; i < 8; i++) leaf(rim, i * PI / 4 + PI / 8, .118, .288, .052, .2, .028); rim.add(lathe([[.052, .218, .5], [.044, .232], [.024, .24], [0, .242]], 20, null, -1));
  rim.add(lathe([[.4, .098, .5], [.408, .102], [.408, .114], [.4, .118, .5]], 60)); return { color: color.geo(), rim: rim.geo() };
}
/** Eight sides, each with a niche that goes in by two steps. */
const niched = r => corners(r).flatMap(([x, y], i, all) => { if (coarse) return [[x, y]]; const [u, v] = all[(i + 1) % 8], q = .984 - .5, n = [(y - v), -(x - u)].map(t => t / hypot(x - u, y - v)), at = (t, d) => [lerp(x, u, t) + n[0] * d, lerp(y, v, t) + n[1] * d]; return [[x, y], at(.24, 0), at(.24, .016), at(.36, .016), at(.36, .036), at(.64, .036), at(.64, .016), at(.76, .016), at(.76, 0)]; });
function block() {
  const c = wall(corners(.43), [[.03, 0, .2], [0, .016, .5], [0, .044, 1], [.014, .056, 1], [.03, .056, .5]], false); wall(niched(.402), [[0, .05, .45], [0, .172, .8]], false, c);
  wall(corners(.434), [[.034, .166, .35], [.004, .17, .7], [0, .18, 1], [0, .214, 1], [.022, .238, 1], [.062, .238, 1], [.076, .226, .8], [.084, .206, .5]], true, c);
  // a star with eight points, every point cut to a ridge
  const r = new Cut(), R = .312, Q = .15, z = .2; for (let i = 0; i < 8; i++) { const a = i * PI / 4, p = [R * cos(a), R * sin(a), z + .012], q = s => [Q * cos(a + s * PI / 8), Q * sin(a + s * PI / 8), z + .01], m = [0, 0, z + .062]; r.facet([m, p, q(1)], [1, 1, .7]); r.facet([m, q(-1), p], [1, .7, 1]); for (const [u, v] of [[q(-1), p], [p, q(1)]]) r.facet([[u[0], u[1], z - .002], [v[0], v[1], z - .002], v, u], [.4, .4, .8, .8]); }
  wall(corners(.42), [[.02, .108, .5], [-.004, .112, 1], [-.004, .126, 1], [.02, .13, .5]].map(([d, h, a]) => [d + .014, h, a]), false, r);
  c.add(lathe([[.072, .22, .4], [.07, .262, .8], [.056, .272], [.036, .274], [0, .278]], 24)); return { color: c.geo(), rim: r.geo() };
}
function crown() {
  const c = lathe([[.35, 0, .4], [.362, .008, .8], [.362, .036, 1], [.35, .046, 1], [.29, .046, 1], [.278, .036, .8], [.278, 0, .4]], 60); towers(c, 8, .286, .354, .044, .118); return c.geo();
}

/* ---------- tafl: figures as they are carved out of a tusk, everything lying close to the body ---------- */
const bell = (x, w) => Math.exp(-((x / w) ** 2)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A smooth line through [r, z] points: f(0..1). */
const through = P => t => { const n = P.length - 1, x = clamp(t) * n, i = min(n - 1, x | 0), f = x - i, q = k => P[clamp(k, 0, n)], g = j => { const a = q(i - 1)[j], b = q(i)[j], c = q(i + 1)[j], d = q(i + 2)[j]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }; return [max(0, g(0)), g(1)]; };
/** A turned body with things carved on it. bump(f, z, x): how far it stands out at the angle f from the front, at height z; x: how far that is round the side. */
function carved(rows, cols, prof, bump, sy = 1, m = null) {
  if (coarse) { rows = Math.ceil(rows * .32); cols = Math.ceil(cols * .32); } const c = new Cut(), P = [], H = [];
  for (let i = 0; i <= rows; i++) { const [r, z] = prof(i / rows); for (let j = 0; j < cols; j++) { const u = j / cols - .5, f = TAU * u - .5 * sin(TAU * u), d = r > 1e-4 ? bump(f, z, f * r) : 0, R = r + d; H.push(d); P.push([R * sin(f), -R * cos(f) * sy, z]); } }
  const at = (i, j) => clamp(i, 0, rows) * cols + (j + cols) % cols;
  for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) {
    const a = P[at(i, j - 1)], b = P[at(i, j + 1)], d = P[at(i - 1, j)], e = P[at(i + 1, j)], u = b.map((x, k) => x - a[k]), v = e.map((x, k) => x - d[k]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n); if (l < 1e-9) { n = [0, 0, i ? 1 : -1]; l = 1; }
    const h = H[at(i, j)], w = coarse ? 1 : 2, mean = (H[at(i - w, j)] + H[at(i + w, j)] + H[at(i, j - w)] + H[at(i, j + w)]) / 4; c.v(...P[at(i, j)], n[0] / l, n[1] / l, n[2] / l, clamp(.94 + (h - mean) * 34, .28));
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = at(i, j), q = at(i, j + 1), r = at(i + 1, j + 1), s = at(i + 1, j); c.tri(p, q, r); c.tri(p, r, s); } return m ? new Cut().add(c, m) : c;
}
/** How far (x, z) lies from a line of points. */
const off = (P, x, z) => { let d = 9; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [u, v] = P[i], t = clamp(((x - a) * (u - a) + (z - b) * (v - b)) / ((u - a) ** 2 + (v - b) ** 2)); d = min(d, hypot(x - a - (u - a) * t, z - b - (v - b) * t)); } return d; };
const rod = (d, w, h) => (d < w ? h * Math.sqrt(1 - (d / w) ** 2) : 0);
/** A head that looks up: great eyes under one brow, a straight nose, a beard in waves. cap: what covers the hair. */
const EYE = .47, HEAD = .152;
function face(cap, beard = 1) {
  const skull = t => { const a = PI * lerp(.03, 1, t); return [.142 * sin(a) ** .82, -HEAD * cos(a)]; };
  return carved(44, 60, skull, (f, z, x) => {
    const q = abs(f), brow = .05 - .055 * (q - .5) ** 2 * 4; let d = .021 * bell(z - brow, .011) * step(1.15, .85, q) - .014 * bell(q - EYE, .22) * bell(z - .012, .03); if (z < .05 && z > -.05) d += (.036 - (z + .02) * .16) * bell(x, .013 + (.05 - z) * .12) * step(-.05, -.035, z);
    const jaw = step(-.02, -.05, z + .03 * bell(q, .34)) * step(1.35, 1.15, q); d += beard * jaw * (.02 + .005 * sin(z * 190 + 2.4 * cos(q * 9))) - .022 * bell(z + .062, .007) * bell(x, .032) + .009 * bell(z + .05, .008) * bell(q, .3);
    if (q > 1.15) d += step(1.15, 1.35, q) * (.016 + .005 * sin(z * 130 + q * 4)); d += .026 * bell(q - 1.22, .1) * bell(z - .005, .032); return d + (cap ? cap(f, z, x) : 0);
  });
}
/** Two eyes of three stones, one in the other. */
function eyes(color, rim, m) { for (const s of [-1, 1]) { const a = s * EYE, on = new THREE.Matrix4().multiply(m).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(0, -.127, .012)).multiply(new THREE.Matrix4().makeRotationX(PI / 2)), ball = (r, h) => lathe([[r, -.02, .6], [r, h * .5], [r * .8, h * .85], [r * .4, h], [0, h]], 18, null, -1), put = (c, r, h, wide) => c.add(ball(r, h), new THREE.Matrix4().multiply(on).multiply(new THREE.Matrix4().makeScale(wide, 1, 1))); put(rim, .038, .008, 1.3); put(color, .029, .014, 1.24); put(rim, .0165, .021, 1); } }
const plinth = (r, c) => c.add(lathe([[r - .03, 0, .15], [r, .012, .4], [r + .008, .028, .9], [r + .002, .044, 1], [r - .014, .052, .8], [r - .02, .058, .4], [r - .05, .06, .4]], 48));
const lean = (y, z, a) => new THREE.Matrix4().makeTranslation(0, y, z).multiply(new THREE.Matrix4().makeRotationX(-a));
function monarch() {
  const body = through([[.33, .045], [.335, .07], [.3, .2], [.262, .32], [.235, .4], [.243, .48], [.236, .55], [.175, .62], [.1, .655]]), arms = [[.33, .53], [.3, .435], [.03, .44]];
  const c = carved(62, 76, body, (f, z, x) => {
    let d = 0; const q = abs(x);
    if (z < .4) { const u = (z - .055) / .086, k = Math.floor(u), petal = (f, k) => abs(sin(f * 8 + (k & 1 ? PI / 2 : 0))), p = petal(f, k), g = u - k - .3 * (1 - p ** .6); if (g > 0) d = .03 * (1 - g) ** 1.4 + .006 * p; else d = .004; }      // a skirt of four rows of tufts
    d += .02 * bell(z - .412, .014); d += rod(off(arms, q, z), .047, .05); d += .012 * bell(z - .44, .034) * bell(x, .05) * (1 + .5 * sin(x * 260));
    const w = .098 - .1 * max(0, .56 - z), in1 = step(w + .008, w - .008, q) * step(.468, .482, z); if (in1) d = max(d, in1 * (.052 + .006 * sin(z * 190 + 2.6 * cos(x * 62)))); return d + (abs(f) > 1.7 && z > .42 ? .005 * sin(f * 24) * step(.42, .47, z) : 0);      // clasped hands, a long beard, a cloak
  }, .94), rim = new Cut(), gold = new Cut(), m = lean(-.03, .735, .56); plinth(.35, c); c.add(face(null), m); eyes(c, rim, m);
  const ring = lathe([[.128, .05, .4], [.152, .052, .7], [.16, .06], [.16, .082], [.152, .092, .8], [.128, .094, .5]], 40); towers(ring, 7, .128, .156, .088, .085, .8); ring.add(lathe([[.13, .08, .4], [.12, .1, .7], [.07, .135], [0, .15]], 28)); gold.add(ring, new THREE.Matrix4().multiply(m).multiply(new THREE.Matrix4().makeTranslation(0, .006, -.004)).multiply(new THREE.Matrix4().makeRotationZ(PI / 14)));
  rim.add(lathe([[.35, .03, .4], [.362, .034], [.362, .042], [.35, .046, .5]], 48)); return { color: c.geo(), rim: rim.geo(), '#dda53a': gold.geo() };
}
/** A shield with a round top, standing before him: how far inside its edge (x, z) lies. */
const inside = (x, z) => min(.158 - abs(x), z < .27 ? 9 : .158 - hypot(x, z - .27));
function guard() {
  const body = through([[.315, .045], [.32, .07], [.29, .17], [.252, .28], [.222, .36], [.165, .42], [.1, .45]]);
  const c = carved(46, 64, body, (f, z, x) => { const s = z > .055 && abs(f) < 1.2 ? inside(x, z) : -1; if (s > 0) return .03 + .014 * bell(s - .014, .011) + .004 * step(.03, .05, s); const cloak = .012 * abs(sin(f * 7)) ** .6 * step(.4, .3, z); return cloak + rod(off([[.27, .37], [.24, .3], [.16, .3]], abs(x), z), .045, .036); }, .96);
  const rim = new Cut(), m = lean(-.02, .515, .62); plinth(.335, c); const helm = (f, z) => { const e = .058 + .012 * cos(f * 2), on = step(e - .006, e + .006, z); return on * .012 + .012 * bell(z - e - .01, .01) + on * .008 * bell(sin(f), .16) + .012 * bell(z - .152, .03); };
  c.add(face(helm, .7), m); eyes(c, rim, m); const rose = new Cut(); for (let i = 0; i < 8; i++) leaf(rose, i * PI / 4, .026, .098, .021, 0, .016); rose.add(lathe([[.021, 0, .5], [.017, .014], [0, .02]], 14, null, -1)); rim.add(rose, new THREE.Matrix4().makeTranslation(0, -.312, .2).multiply(new THREE.Matrix4().makeRotationX(1.25))); return { color: c.geo(), rim: rim.geo() };
}
function raider() {
  const oct = f => { const a = ((f + PI / 8) % (PI / 4) + PI / 4) % (PI / 4) - PI / 8; return .955 / cos(a); }, body = through([[.33, .045], [.335, .07], [.305, .18], [.262, .3], [.22, .38], [.16, .44], [.1, .46]]);
  const c = carved(40, 64, body, (f, z, x) => { const r = body(clamp((z - .045) / .415))[0]; let d = r * (oct(f) - 1) * step(.44, .34, z); d += .01 * step(0, .3, (z * 11) % 1) * step(1, .8, (z * 11) % 1) * (z < .33 ? 1 : 0); return d + rod(off([[.26, .4], [.22, .31], [.1, .27]], abs(x), z), .045, .04); }, .96);
  const rim = new Cut(), m = lean(-.02, .53, .6), helm = (f, z) => { const on = step(.05, .062, z); return on * .014 + .012 * bell(z - .064, .01); }; wall(corners(.36), [[.035, 0, .2], [0, .014, .5], [0, .042, 1], [.02, .056, 1], [.05, .058, .5]], true, c); c.add(face(helm), m); eyes(c, rim, m);
  // a pointed helmet, and a shield like the head of a spear
  c.add(lathe([[.142, .066, .5], [.15, .078], [.148, .1], [.118, .16], [.072, .23], [.032, .29], [.014, .32], [.018, .334], [.012, .35], [0, .356]], 8, null, .95), m); rim.add(lathe([[.148, .098, .5], [.155, .103], [.151, .116], [.14, .118, .5]], 28), m);
  const kite = [[0, -.2], [.12, .02], [.085, .13], [0, .17], [-.085, .13], [-.12, .02]], put = new THREE.Matrix4().makeTranslation(0, -.335, .185).multiply(new THREE.Matrix4().makeRotationX(1.2)), k = new Cut(), e = new Cut(); wall(kite, [[0, -.05, .4], [0, .018, .9], [.012, .028], [.026, .028], [.03, .02, .5]], true, e); const top = [0, .02, .062]; const P = kite.map(([x, y]) => [x * .74, y * .76 + .004, .02]); for (let i = 0; i < 6; i++) k.facet([P[i], P[(i + 1) % 6], top], [.7, .7, 1]);
  c.add(e, put); rim.add(k, put); return { color: c.geo(), rim: rim.geo() };
}
/** What a man wears whom nobody can take: a wreath that stands off from his foot. */
function halo() { const c = lathe([[.4, .04, .5], [.43, .046, .9], [.436, .058], [.428, .07], [.404, .072, .8], [.396, .058, .5]], 60); for (let i = 0; i < 16; i++) leaf(c, i * PI / 8, .4, .5, .03, .05, .022); return c.geo(); }

export function sculpt(pool) {
  for (const [name, f] of [['draughts drum', drum], ['draughts block', block], ['draughts crown', crown], ['tafl king', monarch], ['tafl guard', guard], ['tafl raider', raider], ['tafl halo', halo]]) pool.model(name, f(), rough(f));
}
