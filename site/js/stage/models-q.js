// Sculptor Q: the men and the bone dice of Backgammon; the sea, the reed boats, the stones, the fires and the wrecks of The fleet.
// Everything is cut at load from outlines and profiles. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mixv = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const luck = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the chisel (as in models-n.js) ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** One flat facet through these corners, seen from its left hand side. ao: one for all, or one for each. */
  facet(P, ao = 1) { const [a, b, c] = P, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = P.map((p, i) => this.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, ao[i] ?? ao)); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]); return this; }
  /** Put another shape in. m: where. A mirror turns its faces round. */
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m), flip = m && m.determinant() < 0;
    for (let i = 0; i < o.a.length; i++) { v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]); }
    for (let i = 0; i < o.i.length; i += 3) flip ? this.i.push(o.i[i] + k, o.i[i + 2] + k, o.i[i + 1] + k) : this.i.push(o.i[i] + k, o.i[i + 1] + k, o.i[i + 2] + k); return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g; }
}
/** A square with round corners, counterclockwise: [x, y, nx, ny] all the way round. */
function box(w, h, r, step = 4) { const out = []; for (const [sx, sy, a0] of [[1, -1, -PI / 2], [1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI]]) for (let i = 0; i <= step; i++) { const a = a0 + i / step * PI / 2; out.push([sx * (w - r) + cos(a) * r, sy * (h - r) + sin(a) * r, cos(a), sin(a)]); } return out; }
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null;
  for (const r of rows) { const now = path.map(([x, y, nx, ny]) => c.v(x - dir * nx * r[0], y - dir * ny * r[0], r[1], dir * nx * r[2], dir * ny * r[2], r[3], r[4])); if (was) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } } was = now; }
}
function floor(c, path, inset, z, holes = [], ao = 1) {
  const P = path.map(([x, y, nx, ny]) => new THREE.Vector2(x - nx * inset, y - ny * inset)), H = holes.map(([h, i]) => h.map(([x, y, nx, ny]) => new THREE.Vector2(x + nx * i, y + ny * i)).reverse()), k = c.a.length;
  for (const q of [P, ...H]) for (const p of q) c.v(p.x, p.y, z, 0, 0, 1, ao); for (const f of THREE.ShapeUtils.triangulateShape(P, H)) c.tri(k + f[0], k + f[1], k + f[2]);
}
/** Through a profile of [r, z, ao], round and round. Corners sharper than about forty degrees stay sharp. */
function lathe(prof, seg, c = new Cut()) {
  const n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); now.push(c.v(r[0] * C, r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1), both = c => new Cut().add(c).add(c, MIRROR);
/** A ball about its middle, or an egg. */
const ball = (seg, rings = Math.ceil(seg / 2)) => { const p = []; for (let i = 0; i <= rings; i++) { const a = -PI / 2 + PI * i / rings; p.push([max(0, cos(a)), sin(a)]); } return lathe(p, seg); };
/** Something that has its length along z, laid from a to b. */
function along(a, b, s = 1) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(s, s, l)); }
/** A rod through these points, r(t) thick. */
function tube(P, r, seg, steps, c = new Cut(), ao = 1) {
  const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p))), up = new THREE.Vector3(.13, .21, 1).normalize(), n = new THREE.Vector3(), b = new THREE.Vector3(); let was = null;
  for (let i = 0; i <= steps; i++) { const t = i / steps, p = curve.getPoint(t), d = curve.getTangent(t); n.crossVectors(up, d).normalize(); b.crossVectors(d, n); const R = r(t), now = []; for (let s = 0; s < seg; s++) { const a = TAU * s / seg, x = n.x * cos(a) + b.x * sin(a), y = n.y * cos(a) + b.y * sin(a), z = n.z * cos(a) + b.z * sin(a); now.push(c.v(p.x + x * R, p.y + y * R, p.z + z * R, x, y, z, ao)); } if (was) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; c.tri(was[s], was[j], now[j]); c.tri(was[s], now[j], now[s]); } was = now; }
  return c;
}
const pool3 = (pool, name, parts, low) => pool.model(name, Object.fromEntries(Object.entries(parts).map(([k, c]) => [k, c.geo()])), low && Object.fromEntries(Object.entries(low).map(([k, c]) => [k, c.geo()])));

/* ---------- backgammon: a man ---------- */
const HI = .30, WIN = .334, BED = HI - .032;      // how thick he is, half the width of the window in him, how high the board in it lies
const round = (r, n) => Array.from({ length: n }, (_, i) => { const a = TAU * (i + .5) / n; return [cos(a) * r, sin(a) * r, cos(a), sin(a)]; });
function man(low) {
  const n = low ? 20 : 56, c = new Cut(), g = new Cut(), out = round(.5, n), win = box(WIN, WIN, .05, low ? 1 : 4);
  wall(c, out, [[.030, 0, .5, -.8, .25], [.006, .022, 1, -.2, .45], [0, .040, 1, 0, .7], [0, .098, 1, 0, .8]]); wall(c, out, [[.016, .098, .3, .9, .45], [.016, .176, 1, 0, .5]]); wall(c, out, [[0, .176, 1, -.1, .7], [0, HI - .040, 1, 0, 1], ...(low ? [] : [[.004, HI - .022, .93, .36, 1], [.013, HI - .008, .6, .8, 1]]), [.028, HI, .1, 1, 1]]);
  floor(c, out, .028, HI, [[win, .012]]); wall(c, win, [[0, BED - .004, 1, 0, .45], [0, HI - .012, 1, 0, .85], [.012, HI, .5, .8, 1]], -1); floor(g, win, 0, BED - .004, [], .55);      // the ground of the window is the colour of the inlay: a small board is a thin picture, and on white it would look pale
  wall(g, out, [[.012, .102, 1, 0, .6], [.004, .118, .9, -.4, .9], [.002, .137, 1, 0, 1], [.004, .156, .9, .4, .9], [.012, .172, 1, 0, .6]]);      // the band round his waist
  for (let q = 0; q < 4; q++) {      // between window and edge a sliver of inlay on each side
    const m = T(0, 0, 0, q * PI / 2), s = new Cut(), k = low ? 5 : 12, A = .60, X = .366, P = []; for (let i = 0; i <= k; i++) { const a = -A + 2 * A * i / k; P.push([.448 * cos(a), .448 * sin(a), HI + .004]); } const e = .448 * sin(A); P.push([X, e, HI + .004], [X, -e, HI + .004]); const o = s.a.length; for (const p of P) s.v(...p, 0, 0, 1, 1); for (let i = 1; i < P.length - 1; i++) s.tri(o, o + i, o + i + 1); g.add(s, m);
  }
  return { color: c, rim: g };
}
/* ---------- a die of bone: every eye is drilled, filled with pitch, and has a pin of bone in the middle ---------- */
const EYES = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, 1], [0, 0], [1, -1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
/** faces: what is on top, behind, below, in front, right and left. It lies about its middle, for it tumbles. */
function die(faces, low) {
  const c = new Cut(), g = new Cut(), r = .115, h = .5 - r, R = .098, seg = low ? 7 : 16, L = low ? [-.5, -h, h, .5] : [-.5, -.5 + r * .3, -.5 + r * .62, -h, h, .5 - r * .62, .5 - r * .3, .5], m = L.length / 2 - 1;
  const turn = [T(), T(0, 0, 0, 0, 1, -PI / 2), T(0, 0, 0, 0, 1, PI), T(0, 0, 0, 0, 1, PI / 2), T(0, 0, 0, 0, 1, 0, PI / 2), T(0, 0, 0, 0, 1, 0, -PI / 2)];
  faces.forEach((n, f) => {
    const s = new Cut(), e = new Cut(), at = L.map(a => L.map(b => { const x = clamp(a, -h, h), y = clamp(b, -h, h), d = [a - x, b - y, r], l = hypot(...d); return s.v(x + d[0] / l * r, y + d[1] / l * r, h + d[2] / l * r, d[0] / l, d[1] / l, d[2] / l, 1); }));
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j + 1 < L.length; j++) if (i !== m || j !== m) { s.tri(at[i][j], at[i + 1][j], at[i + 1][j + 1]); s.tri(at[i][j], at[i + 1][j + 1], at[i][j + 1]); }
    const hole = EYES[n].map(([x, y]) => round(n === 1 ? R * 1.35 : R, seg).map(([a, b, p, q]) => [a + x * .235, b + y * .235, p, q])); floor(s, [[h, -h], [h, h], [-h, h], [-h, -h]].map(p => [...p, 0, 0]), 0, .5, hole.map(q => [q, 0]));
    EYES[n].forEach(([x, y]) => { const k = n === 1 ? 1.35 : 1, M4 = T(x * .235, y * .235, .5, PI / seg, k); e.add(lathe([[.030, -.030, .6], [R * .6, -.034, .5], [R * .92, -.020, .7], [R, 0, 1]].reverse().map(p => [p[0], p[1], p[2]]).reverse(), seg), M4); if (!low) s.add(lathe([[.034, -.036, .6], [.032, -.010], [.020, -.003], [0, -.001]], 9), M4); });
    c.add(s, turn[f]); g.add(e, turn[f]);
  });
  return { color: c, rim: g };
}

export const sculpt = pool => {
  pool3(pool, 'backgammon man', man(), man(1)); pool3(pool, 'backgammon die 0', die([1, 2, 6, 5, 3, 4]), die([1, 2, 6, 5, 3, 4], 1)); pool3(pool, 'backgammon die 1', die([3, 2, 4, 5, 1, 6]), die([3, 2, 4, 5, 1, 6], 1));
};
