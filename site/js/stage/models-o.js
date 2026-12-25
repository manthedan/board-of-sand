// Sculptor O: the drums of draughts, and the king of tafl with his men and those who hem him in. Cut at load from profiles and outlines.
// Units: 1 = one cell, z up, front is -y.
//
//   draughts drum    a round drum with reeds down its side and a flower let into its top. color, rim (what is let into it)
//   draughts block   a drum with eight corners, a niche in every side and a star on top. color, rim
//   draughts crown   a wall with eight stepped towers: it stands on the second drum of a king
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

export function sculpt(pool) {
  pool.model('draughts drum', drum(), rough(drum)); pool.model('draughts block', block(), rough(block)); pool.model('draughts crown', crown(), rough(crown));
}
