// Sculptor H: the men of morris, and the floor of hex with its stones. Cut at load from profiles and outlines.
// Units: 1 = one cell, z up, front is -y.
//
//   morris bone    a turned draughtsman of bone, rings and dots on its face. color, rim (what is let into it)
//   morris thorn   a squat spire with eight sides. color, rim
//   morris crown   what a man wears whom nobody can take
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

/* ---------- the chisel ---------- */
/** Collects triangles. */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  add(o, m) {        // another cut, moved by a Matrix4
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) {
      v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]);
    }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  shade(f) { for (let i = 0; i < this.a.length; i++) this.a[i] *= clamp(f(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2])); return this; }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g;
  }
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz, 'ZXY')), new THREE.Vector3(s, s, s));
let coarse = false;      // fewer strokes, for boards far off
const rough = f => { coarse = true; try { return f(); } finally { coarse = false; } };
/** Through a profile of [r, z, ao], round and round. Corners sharper than `crease` stay sharp. lobes(theta, r, z) -> r. */
function lathe(prof, seg, { crease = .72, lobes = null, a0 = 0 } = {}) {
  if (coarse) seg = max(5, Math.ceil(seg * .4)); const c = new Cut(), n = prof.length, dir = [], rows = [];
  for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  for (let i = 0; i < n; i++) {
    const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]);
    if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < crease) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); }
  }
  let was = null, wr = null;
  for (const r of rows) {
    const now = []; for (let s = 0; s < seg; s++) { const t = a0 + TAU * s / seg, C = cos(t), D = sin(t); let R = r[0], nt = 0; if (lobes) { const e = .01; R = lobes(t, r[0], r[1]); nt = -(lobes(t + e, r[0], r[1]) - lobes(t - e, r[0], r[1])) / (2 * e) / max(R, .02); }
      const l = hypot(r[2], r[2] * nt, r[3]) || 1; now.push(c.v(R * C, R * D, r[1], (r[2] * C - r[2] * nt * D) / l, (r[2] * D + r[2] * nt * C) / l, r[3] / l, r[4])); }
    if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[r[0] > 1e-6 ? j : s]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); }
    was = now; wr = r;
  }
  return c;
}
/** A stone with n flat sides that gets wider and narrower as it rises: rows of [r, z, ao], r to the middle of a side. Its arrises are taken off by `e`. */
function facets(n, rows, e = .05, a0 = 0) {
  const c = new Cut(), H = PI / n;
  for (let i = 0; i < rows.length - 1; i++) {
    const [r0, z0, A0 = 1] = rows[i], [r1, z1, A1 = 1] = rows[i + 1], dr = r1 - r0, dz = z1 - z0, l = hypot(dr, dz) || 1, nr = dz / l, nz = -dr / l;
    for (let k = 0; k < n; k++) {
      const a = a0 + k * TAU / n, C = cos(a), S = sin(a), half = r => max(0, r * Math.tan(H) - (coarse ? 0 : min(e * r, .02))), at = (r, w, z, nx, ny, ao) => c.v(r * C - w * S, r * S + w * C, z, nx, ny, nz, ao), h0 = half(r0), h1 = half(r1);
      const p = at(r0, -h0, z0, nr * C, nr * S, A0); at(r0, h0, z0, nr * C, nr * S, A0); at(r1, h1, z1, nr * C, nr * S, A1); at(r1, -h1, z1, nr * C, nr * S, A1); if (r0 > 1e-5) c.tri(p, p + 1, p + 2); if (r1 > 1e-5) c.tri(p, p + 2, p + 3);
      if (coarse) continue; const b = a + TAU / n, D = cos(b), U = sin(b), m = a + H, M = cos(m) * nr, N = sin(m) * nr, q = c.v(r0 * C - h0 * S, r0 * S + h0 * C, z0, M, N, nz, A0); c.v(r0 * D + h0 * U, r0 * U - h0 * D, z0, M, N, nz, A0); c.v(r1 * D + h1 * U, r1 * U - h1 * D, z1, M, N, nz, A1); c.v(r1 * C - h1 * S, r1 * S + h1 * C, z1, M, N, nz, A1); if (r0 > 1e-5) c.tri(q, q + 1, q + 2); if (r1 > 1e-5) c.tri(q, q + 2, q + 3);
    }
  }
  return c;
}
/** A ring of n of the same thing. */
const around = (c, o, n, r, z, a0 = 0, turn = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; c.add(o, T(cos(a) * r, sin(a) * r, z, a + turn)); } return c; };
/** A small ring let into a face, and a dome. */
const hoop = (r, w, h, seg = 16) => lathe([[r + w, -.004, .5], [r + w * .7, h * .7], [r, h], [r - w * .7, h * .7], [r - w, -.004, .5]], seg, { crease: -1 });
const dome = (r, h, seg = 12) => lathe([[r, -.004, .5], [r * .86, h * .55], [r * .5, h * .9], [0, h]], seg, { crease: -1 });

/* ---------- morris ---------- */
function bone() {
  const c = lathe([[.36, 0, .2], [.405, .016, .35], [.424, .05, .7], [.424, .074, .9], [.408, .094, .8], [.392, .104, .45], [.392, .146, .45], [.408, .156, .8], [.424, .176], [.424, .212], [.412, .238], [.386, .252], [.352, .252], [.336, .244, .9], [.326, .226, .6], [.314, .222, .62], [.205, .222, .7], [.193, .226, .62], [.184, .244, .92], [.166, .252], [.142, .25, .95], [.128, .238, .6], [0, .236, .75]], 72, { crease: .8 });
  const r = new Cut().add(lathe([[.4, .108, .6], [.412, .118, 1], [.412, .132, 1], [.4, .142, .6]], 72)); around(r, hoop(.034, .009, .008, 14), 8, .26, .222); around(r, dome(.014, .01, 8), 8, .26, .222); r.add(hoop(.1, .012, .012, 32), T(0, 0, .237)).add(dome(.052, .03, 20), T(0, 0, .237));
  return { color: c.geo(), rim: r.geo() };
}
function thorn() {
  const q = PI / 8, c = facets(8, [[.37, 0, .2], [.405, .03, .5], [.405, .085, 1], [.385, .105, 1], [.335, .112, .55], [.33, .128, .55]], .05, q);
  c.add(facets(8, [[.352, .124, .5], [.36, .14, .9], [.262, .33, 1], [.245, .34, 1], [.215, .342, .6], [.212, .36, .55]], .05, q)).add(facets(8, [[.225, .356, .55], [.23, .368, .9], [.105, .515, 1], [0, .555, 1]], .05, q));
  const r = facets(8, [[.352, .106, .5], [.362, .112, 1], [.362, .124, 1], [.35, .13, .5]], .05, q).add(facets(8, [[.228, .34, .5], [.236, .346, 1], [.236, .358, 1], [.226, .364, .5]], .05, q));
  // a drop let into every other side
  const drop = lathe([[.034, -.004, .4], [.03, .009], [.016, .014], [0, .015]], 14, { crease: -1, lobes: (t, r) => r * (1 + .75 * max(0, cos(t)) ** 5) }), slope = atan2(.098, .19); for (let i = 0; i < 4; i++) { const a = q + i * PI / 2 + PI / 4, R = .316; r.add(drop, new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(R, 0, .225)).multiply(new THREE.Matrix4().makeRotationY(PI / 2 - slope)).multiply(new THREE.Matrix4().makeRotationZ(PI))); }
  return { color: c.geo(), rim: r.geo() };
}
function crown() {
  const c = lathe([[.336, .246, .4], [.4, .25, .6], [.414, .262, .9], [.412, .278], [.396, .288], [.37, .284, .8], [.352, .29], [.336, .284], [.33, .262, .7]], 72, { crease: .6 });
  // leaves that point outward, each with a rib, and a small sun in the middle
  const leaf = new Cut(), n = coarse ? 3 : 7, L = .118, W = .043; for (const sg of [-1, 1]) { let was = null; for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.pow(sin(PI * min(1, .12 + t * .88)), .8), x = t * L, z = .017 * sin(PI * (.15 + t * .75)), a = leaf.v(x, 0, z + .012, 0, sg * .35, .93), b = leaf.v(x, sg * w, z - .008, 0, sg * .8, .6, .7), d = leaf.v(x, sg * w, -.03, 0, sg, 0, .3); if (was) { const q = sg > 0 ? (p, q, r) => leaf.tri(p, q, r) : (p, q, r) => leaf.tri(p, r, q); q(was[0], a, b); q(was[0], b, was[1]); q(was[1], b, d); q(was[1], d, was[2]); } was = [a, b, d]; } }
  around(c, leaf, 12, .384, .272); around(c, dome(.017, .02, 10), 12, .372, .283, PI / 12); c.add(dome(.062, .036, 24), T(0, 0, .236)).add(hoop(.1, .014, .016, 32), T(0, 0, .236)); return c.geo();
}

export function sculpt(pool) {
  pool.model('morris bone', bone(), rough(bone)); pool.model('morris thorn', thorn(), rough(thorn)); pool.model('morris crown', crown(), rough(crown));
}
