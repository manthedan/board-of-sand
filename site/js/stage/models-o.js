// Sculptor O: the drums of draughts, and the king of tafl with his men and those who hem him in. Cut at load from profiles and outlines.
// Units: 1 = one cell, z up, front is -y.
//
//   draughts drum    a round drum with reeds down its side and a flower let into its top. color, rim (what is let into it)
//   draughts block   a drum with eight corners, a niche in every side and a star on top. color, rim
//   draughts crown   a wall with eight stepped towers: it stands on the second drum of a king
//   tafl king        a king with his hands clasped, in a skirt of tufts and a crown of towers. color, rim (hair, beard, eyes)
//   tafl guard       one of his men behind a shield with a round top. color, rim (eyes, flower)
//   tafl raider      one of the others: a tower with eight corners, a crested helmet, a round shield. color, rim
//   tafl halo        a wreath round the foot of a man whom nobody can take
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, PI } = Math, hypot = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/* ---------- the chisel (as in models-h.js and models-k.js) ---------- */
const longer = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
class Cut {
  constructor() { this.k = this.m = 0; this.p = new Float32Array(384); this.n = new Float32Array(384); this.a = new Float32Array(128); this.i = new Uint32Array(768); }
  v(x, y, z, nx, ny, nz, a = 1) { const k = this.k++, j = k * 3; if (k === this.a.length) { this.p = longer(this.p, k * 6); this.n = longer(this.n, k * 6); this.a = longer(this.a, k * 2); } const { p, n } = this; p[j] = x; p[j + 1] = y; p[j + 2] = z; n[j] = nx; n[j + 1] = ny; n[j + 2] = nz; this.a[k] = a; return k; }
  tri(a, b, c) { if (this.m + 3 > this.i.length) this.i = longer(this.i, this.m * 2); this.i[this.m++] = a; this.i[this.m++] = b; this.i[this.m++] = c; }
  /** One flat facet through these corners, seen from its left hand side. ao: one for all, or one for each. */
  facet(P, ao = 1) { const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1, k = this.k; for (let i = 0; i < P.length; i++) this.v(P[i][0], P[i][1], P[i][2], x / l, y / l, z / l, ao[i] ?? ao); for (let i = 2; i < P.length; i++) this.tri(k, k + i - 1, k + i); }
  /** Another cut, put where m says (turned, moved, stretched). */
  add(o, m = null) {
    const k = this.k, e = m && m.elements, N = m && new THREE.Matrix3().getNormalMatrix(m).elements, { p, n } = o;
    for (let i = 0; i < o.k; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], u = n[i * 3], v = n[i * 3 + 1], w = n[i * 3 + 2]; if (!m) { this.v(x, y, z, u, v, w, o.a[i]); continue; } const X = N[0] * u + N[3] * v + N[6] * w, Y = N[1] * u + N[4] * v + N[7] * w, Z = N[2] * u + N[5] * v + N[8] * w, l = hypot(X, Y, Z) || 1; this.v(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], X / l, Y / l, Z / l, o.a[i]); }
    for (let i = 0; i < o.m; i += 3) this.tri(o.i[i] + k, o.i[i + 1] + k, o.i[i + 2] + k); return this;
  }
  geo() { const g = new THREE.BufferGeometry(), on = (n, a, w) => g.setAttribute(n, new THREE.BufferAttribute(a.slice(0, this.k * w), w)); on('position', this.p, 3); on('normal', this.n, 3); on('ao', this.a, 1); g.setIndex(new THREE.BufferAttribute(this.k < 65536 ? Uint16Array.from(this.i.subarray(0, this.m)) : this.i.slice(0, this.m), 1)); return g; }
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
  if (lid) { const [, z, ao = 1] = rows.at(-1), t = at.at(-1), k = c.k; for (const [x, y] of t) c.v(x, y, z, 0, 0, 1, ao); for (const f of THREE.ShapeUtils.triangulateShape(t.map(p => new THREE.Vector2(...p)), [])) c.tri(k + f[0], k + f[1], k + f[2]); } return c;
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
  const k = c.k, W = 2 * m + 1; for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) { const t = i / n, e = [at(max(0, i - .5), j), at(min(n, i + .5), j), at(clamp(i, .3, n - .3), j - .5), at(clamp(i, .3, n - .3), j + .5)], u = e[1].map((x, q) => x - e[0][q]), v = e[3].map((x, q) => x - e[2][q]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...N) || 1; c.v(...at(i, j), N[0] / l, N[1] / l, N[2] / l, .55 + .45 * (1 - abs(j) / m) * sin(PI * t) ** .4); }
  for (let i = 0; i < n; i++) for (let j = 0; j < W - 1; j++) { const p = k + i * W + j; c.tri(p, p + W, p + W + 1); c.tri(p, p + W + 1, p + 1); } return c;
}

/* ---------- draughts ---------- */
const reeds = t => -.016 * (1 - abs(sin(t * 13)) ** .7);
function drum() {
  const color = lathe([[.36, 0, .15], [.392, .012, .35], [.404, .03, .8], [.4, .046, .9], [.386, .054, .55], [.386, .056, .5, 1], [.392, .066, .8, 1], [.392, .15, .9, 1], [.386, .16, .6, 1], [.386, .162, .5], [.4, .17, .85], [.408, .188], [.408, .208], [.398, .228], [.378, .238], [.35, .236], [.334, .226, .8], [.326, .206, .45], [.118, .204, .6], [.108, .216, .7], [.1, .228], [.074, .234], [.056, .222, .55], [0, .22, .5]], coarse ? 60 : 65, reeds, .8);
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
/** A turned body with things carved on it. bump(f, z, x): how far it stands out at the angle f from the front, at height z; x: how far that is round the side. What lies deeper than -.017 is left away. */
function carved(rows, cols, prof, bump, sy = 1) {
  if (coarse) { rows = Math.ceil(rows * .32); cols = Math.ceil(cols * .32); } const c = new Cut(), n = (rows + 1) * cols, P = new Float64Array(n * 3), H = new Float64Array(n), K = new Int32Array(n).fill(-1), turn = Array.from({ length: cols }, (_, j) => { const u = TAU * (j / cols - .5), f = u - .5 * sin(u); return [f, sin(f), -cos(f) * sy]; }), w = coarse ? 1 : 2;
  for (let i = 0, k = 0; i <= rows; i++) { const [r, z] = prof(i / rows); for (let j = 0; j < cols; j++, k++) { const [f, x, y] = turn[j], d = r > 1e-4 ? bump(f, z, f * r) : 0; H[k] = d; P[k * 3] = (r + d) * x; P[k * 3 + 1] = (r + d) * y; P[k * 3 + 2] = z; } }
  const at = (i, j) => (i < 0 ? 0 : i > rows ? rows : i) * cols + (j + cols) % cols, corner = (i, j) => {
    const k = at(i, j); if (K[k] >= 0) return K[k]; const a = at(i, j - 1) * 3, b = at(i, j + 1) * 3, d = at(i - 1, j) * 3, e = at(i + 1, j) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[d], vy = P[e + 1] - P[d + 1], vz = P[e + 2] - P[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z); if (l < 1e-9) { x = y = 0; z = i ? 1 : -1; l = 1; }
    return K[k] = c.v(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], x / l, y / l, z / l, clamp(.94 + (H[k] - (H[at(i - w, j)] + H[at(i + w, j)] + H[at(i, j - w)] + H[at(i, j + w)]) / 4) * 30, .3));
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { if (max(H[at(i, j)], H[at(i, j + 1)], H[at(i + 1, j)], H[at(i + 1, j + 1)]) < -.017) continue; const p = corner(i, j), q = corner(i, j + 1), r = corner(i + 1, j + 1), t = corner(i + 1, j); c.tri(p, q, r); c.tri(p, r, t); } return c;
}
/** Another stone let into the same body: it comes out where within(f, z, x) > 0, and stands h high there. */
const inlaid = (rows, cols, prof, within, h, wave = null, sy = 1, on = null) => carved(rows, cols, prof, (f, z, x) => { const d = within(f, z, x); return d < -.012 ? -.02 : min(h, d * 1.7) + (wave && d > 0 ? wave(f, z, x) * step(0, .014, d) : 0) + (on ? on(f, z, x) : 0); }, sy);
/** How far (x, z) lies from a line of points. */
const off = (P, x, z) => { let d = 9; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [u, v] = P[i], t = clamp(((x - a) * (u - a) + (z - b) * (v - b)) / ((u - a) ** 2 + (v - b) ** 2)); d = min(d, hypot(x - a - (u - a) * t, z - b - (v - b) * t)); } return d; };
const rod = (d, w, h) => (d < w ? h * Math.sqrt(1 - (d / w) ** 2) : 0);
/** A head that looks up, as it stands between the shoulders: great eyes under one brow, a straight nose, a small mouth. */
const EYE = .46, skull = (a, b) => t => { const s = PI * lerp(b, a, t); return [.146 * sin(s) ** .84, .152 * cos(s)]; }, whole = skull(0, .97), browed = q => .062 - .16 * (q - .52) ** 2;
const features = (f, z, x) => {
  const q = abs(f), a = abs(x); let d = .012 * bell(z - browed(q), .013) * step(1.1, .8, q) - .013 * bell(q - EYE, .25) * bell(z - .012, .034);
  if (z < .062 && z > -.05) d += max(0, 1 - a / (.014 + (.06 - z) * .13)) ** .8 * (.016 + (.06 - z) * .2) * step(-.048, -.036, z);
  d += .008 * bell(a, .032) * (bell(z + .068, .007) + bell(z + .084, .008)) - .008 * bell(z + .076, .004) * bell(a, .034) + .01 * bell(z + .115, .018) * bell(q, .35); return d + .03 * bell(q - 1.3, .1) * bell(z - .004, .036) * (1 - .5 * bell(q - 1.3, .04) * bell(z - .004, .018));
}, once = f => { const made = {}; return () => made[coarse] ||= f(); }, head = once(() => carved(36, 52, whole, features));
const brows = once(() => inlaid(14, 56, skull(.3, .48), (f, z) => min(.0095 - abs(z - browed(abs(f)) - .001), (.98 - abs(f)) * .14), .009, null, 1, features));
/** Two eyes of three stones, one in the other. */
function eyes(white, dark, m, p = .0195) { for (const s of [-1, 1]) { const a = s * EYE, on = new THREE.Matrix4().multiply(m).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(0, -.13, .012)).multiply(new THREE.Matrix4().makeRotationX(PI / 2)), put = (c, r, h, wide) => c.add(lathe([[r, -.02, .6], [r, h * .5], [r * .8, h * .85], [r * .4, h], [0, h]], 18, null, -1), new THREE.Matrix4().multiply(on).multiply(new THREE.Matrix4().makeScale(wide, 1, 1))); put(dark, .041, .008, 1.3); put(white, .0325, .015, 1.28); put(dark, p, .022, 1); } }
const lean = (y, z, a, s = 1) => new THREE.Matrix4().makeTranslation(0, y, z).multiply(new THREE.Matrix4().makeRotationX(-a)).multiply(new THREE.Matrix4().makeScale(s, s, s));
const plinth = (r, c) => c.add(lathe([[r - .03, 0, .15], [r, .012, .4], [r + .008, .028, .9], [r + .002, .044, 1], [r - .014, .052, .8], [r - .02, .058, .4], [r - .05, .06, .4]], 48));
const locks = (f, z, x) => .005 * sin(z * 170 + 2.2 * cos(x * 110)) + .004 * cos(x * 110);
function monarch() {
  const body = through([[.33, .045], [.338, .07], [.31, .2], [.275, .31], [.25, .39], [.255, .46], [.248, .53], [.185, .61], [.1, .65]]), arms = [[.36, .52], [.315, .425], [.03, .425]];
  const c = carved(54, 64, body, (f, z, x) => {
    const q = abs(x); if (z < .395) { const u = (z - .052) / .114, k = Math.floor(u), p = abs(sin(f * 7 + (k & 1 ? PI / 2 : 0))), g = u - k - .34 * (1 - p ** .7); return g > 0 ? .036 * (1 - g) ** 1.3 * step(0, .1, g) + .005 * p : .002; }      // a skirt of three rows of tufts
    return .022 * bell(z - .408, .012) + rod(off(arms, q, z), .046, .052) + .012 * bell(z - .427, .034) * bell(x, .055) * (1 + .5 * sin(x * 230)) + (abs(f) > 1.6 ? .006 * sin(f * 22) * step(.42, .47, z) : 0);      // clasped hands, a cloak
  }, .94), rim = new Cut(), gold = new Cut(), m = lean(-.035, .755, .66, 1.16); plinth(.35, c); c.add(head(), m); eyes(c, rim, m); rim.add(brows(), m);
  // hair and a long beard of lapis, as the kings of old wore them
  rim.add(inlaid(14, 40, skull(0, .5), (f, z) => z - .066 + .075 * step(1.05, 1.5, abs(f)), .014, (f, z) => .004 * sin(f * 26)), m); rim.add(inlaid(18, 52, skull(.42, .97), (f, z) => min((1.34 - abs(f)) * .14, -.098 + .1 * step(.18, 1.25, abs(f)) - z), .026, locks), m);
  rim.add(inlaid(28, 56, body, (f, z, x) => min(.112 - .16 * max(0, .6 - z) - abs(x), z - .475 - .02 * (x / .08) ** 2), .062, locks, .94));
  const ring = lathe([[.13, .05, .4], [.154, .052, .7], [.162, .06], [.162, .082], [.154, .092, .8], [.13, .094, .5]], 40); towers(ring, 7, .13, .158, .088, .085, .8); for (let i = 0; i < 14; i++) leaf(ring, i * PI / 7 + .1, .154, .172, .012, .07, .004); gold.add(ring, new THREE.Matrix4().multiply(m).multiply(new THREE.Matrix4().makeTranslation(0, .004, 0)).multiply(new THREE.Matrix4().makeRotationZ(PI / 14)));
  rim.add(lathe([[.35, .028, .4], [.364, .032], [.364, .044], [.35, .048, .5]], 48)); return { color: c.geo(), rim: rim.geo(), '#dda53a': gold.geo() };
}
/** A shield with a round top, standing before him: how far inside its edge (x, z) lies. */
const inside = (x, z) => min(.158 - abs(x), z < .222 ? 9 : .158 - hypot(x, z - .222));
function guard() {
  const body = through([[.315, .045], [.32, .07], [.292, .17], [.258, .27], [.232, .345], [.18, .405], [.1, .44]]);
  const c = carved(36, 56, body, (f, z, x) => { const s = z > .055 && abs(f) < 1.2 ? inside(x, z) : -1; if (s > 0) return .036 * step(0, .008, s) + .014 * bell(s - .016, .01) + .004 * step(.03, .05, s); return .016 * (abs(sin(f * 7)) ** .5 - .5) * step(.36, .27, z) * step(.05, .09, z) + rod(off([[.3, .37], [.27, .28], [.17, .26]], abs(x), z), .042, .036) * step(.13, .2, abs(x)); }, .96);
  const rim = new Cut(), m = lean(-.03, .53, .72, 1.18), edge = f => .066 + .01 * cos(f * 2); plinth(.335, c); c.add(head(), m); eyes(c, rim, m); rim.add(brows(), m);
  c.add(inlaid(16, 44, skull(0, .5), (f, z) => z - edge(f) + .07 * step(1.1, 1.5, abs(f)), .022, (f, z) => .008 * bell(sin(f * 2), .2)), m); rim.add(inlaid(18, 52, skull(.24, .52), (f, z) => 3 * (.0145 - abs(z - edge(f) - .015 + .07 * step(1.1, 1.5, abs(f)))), .034), m);      // a round cap with a band
  const rose = new Cut(); for (let i = 0; i < 8; i++) leaf(rose, i * PI / 4, .028, .11, .024, 0, .018); rose.add(lathe([[.024, 0, .5], [.019, .016], [0, .022]], 14, null, -1)); rim.add(rose, new THREE.Matrix4().makeTranslation(0, -.324, .185).multiply(new THREE.Matrix4().makeRotationX(1.25))); return { color: c.geo(), rim: rim.geo() };
}
function raider() {
  // a tower of a man: eight corners, three steps
  const c = wall(corners(.365), [[.035, 0, .2], [0, .014, .5], [0, .044, 1], [.014, .056, 1], [.034, .058, .45], [.044, .156, .85], [.03, .162, .7], [.03, .18, 1], [.044, .19, 1], [.066, .192, .45], [.08, .276, .85], [.066, .282, .7], [.066, .3, 1], [.08, .31, 1], [.1, .312, .45], [.106, .34, .8], [.12, .35, 1]]), rim = new Cut(), m = lean(-.03, .53, .7, 1.2);
  const pale = new Cut(); c.add(lathe([[.226, .34, .5], [.226, .366, .9], [.208, .392], [.17, .411], [.1, .42, .7]], 40, null, .5)); c.add(head(), m); eyes(pale, rim, m, .0225);
  // a helmet with plates over the cheeks and a bar before the nose, a crest on it from front to back
  c.add(inlaid(34, 56, skull(0, .86), (f, z, x) => { const q = abs(f); return max(z - .036 + .012 * step(.7, .95, q), min((q - .86 + .5 * max(0, -z - .03)) * .14, z + .1), min(.0135 - abs(x), z + .034)); }, .026, (f, z) => .006 * bell(z - .075, .008)), m);
  const ridge = new Cut(), n = coarse ? 6 : 18, W = .021, at = (i, r) => { const a = lerp(.36, 2.75, i / n); return [-r * cos(a), .152 * 1.04 * sin(a) * r / .146]; };
  for (let i = 0; i < n; i++) { const [a, b, u, v] = [at(i, .15), at(i + 1, .15), at(i, .222), at(i + 1, .222)], [p, q] = [at(i, .236), at(i + 1, .236)], o = i % 3 ? 1 : .5, w = i % 3 === 2 ? .5 : 1; for (const s of [-1, 1]) { const X = s * W, Y = s * W * .45, F = [[X, a[0], a[1]], [X, b[0], b[1]], [X, v[0], v[1]], [X, u[0], u[1]]], G = [[X, u[0], u[1]], [X, v[0], v[1]], [Y, q[0], q[1]], [Y, p[0], p[1]]]; ridge.facet(s > 0 ? F : F.reverse(), [.5, .5, w, o]); ridge.facet(s > 0 ? G : G.reverse(), [o, w, w, o]); } ridge.facet([[W * .45, p[0], p[1]], [W * .45, q[0], q[1]], [-W * .45, q[0], q[1]], [-W * .45, p[0], p[1]]], [o, w, w, o]); }
  for (const i of [0, n]) { const a = at(i, .15), b = at(i, .222), p = at(i, .236), F = [[-W, a[0], a[1]], [W, a[0], a[1]], [W, b[0], b[1]], [W * .45, p[0], p[1]], [-W * .45, p[0], p[1]], [-W, b[0], b[1]]]; ridge.facet(i ? F.reverse() : F); } rim.add(ridge, m);
  // a round shield with a boss: he looks over its edge
  const put = new THREE.Matrix4().makeTranslation(0, -.318, .285).multiply(new THREE.Matrix4().makeRotationX(.98)).multiply(new THREE.Matrix4().makeScale(1.16, 1.16, 1)); c.add(lathe([[.15, -.05, .4], [.172, -.03, .7], [.176, .006], [.168, .02], [.15, .024], [.138, .014, .5]], 44), put); rim.add(lathe([[.142, .008, .5], [.136, .018, .8], [.07, .034, .9], [.062, .03, .5], [0, .03, .5]], 44), put); c.add(lathe([[.058, .028, .5], [.054, .046], [.034, .062], [0, .068]], 28, null, .3), put);
  return { color: c.geo(), rim: rim.geo(), '#d9c9a2': pale.geo() };
}
/** What a man wears whom nobody can take: a wreath that stands off from his foot. */
function halo() { const c = lathe([[.4, .04, .5], [.43, .046, .9], [.436, .058], [.428, .07], [.404, .072, .8], [.396, .058, .5]], 60); for (let i = 0; i < 16; i++) leaf(c, i * PI / 8, .4, .5, .03, .05, .022); return c.geo(); }

/** The two games one after the other, with a breath between them: nobody shall feel it. */
export async function sculpt(pool) {
  for (const [name, f] of [['draughts drum', drum], ['draughts block', block], ['draughts crown', crown], ['tafl king', monarch], ['tafl guard', guard], ['tafl raider', raider], ['tafl halo', halo]]) { if (f === monarch) await new Promise(ok => setTimeout(ok)); pool.model(name, f(), rough(f)); }
}
