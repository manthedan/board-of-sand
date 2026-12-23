// Sculptor B: tetrominoes with boards set in them, the serpent and its fruit, the monuments of 2048,
// the picture that slides, turned rings on their rods, and the drilled board with its beads.
// Everything here is cut at load from outlines and profiles. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';
import { workshop } from './place.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt, exp, PI, atan2 } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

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
  /** Darken by a function of the place. */
  shade(f) { for (let i = 0; i < this.a.length; i++) this.a[i] *= clamp(f(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2])); return this; }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g;
  }
}
/** A polygon, counterclockwise, with its corners rounded: [x, y, nx, ny] all the way round. rc for corners that stick out, ri for those that go in. */
function round(poly, rc, ri = rc, step = .32) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]);
    const u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la], w = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb], cr = u[0] * w[1] - u[1] * w[0], ang = atan2(abs(cr), u[0] * w[0] + u[1] * w[1]), n0 = [u[1], -u[0]];
    if (ang < 1e-3) { out.push([...p, ...n0]); continue; }
    const sg = cr > 0 ? 1 : -1, tn = Math.tan(ang / 2), t = min((sg > 0 ? rc : ri) * tn, la * .499, lb * .499), r = t / tn, s = [p[0] - u[0] * t, p[1] - u[1] * t], o = [s[0] - sg * n0[0] * r, s[1] - sg * n0[1] * r], k = max(1, Math.ceil(ang / step));
    for (let j = 0; j <= k; j++) { const h = sg * ang * j / k, c = cos(h), q = sin(h), m = [n0[0] * c - n0[1] * q, n0[0] * q + n0[1] * c]; out.push([o[0] + sg * m[0] * r, o[1] + sg * m[1] * r, ...m]); }
  }
  return out;
}
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), s = sin(a); return [x + r * c, y + r * s, c, s]; });
const box = (w, h = w, r = .05, x = 0, y = 0, step) => round([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], r, r, step);
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null, wr = null;
  for (const r of rows) {
    const now = path.map(([x, y, nx, ny]) => c.v(x - dir * nx * r[0], y - dir * ny * r[0], r[1], dir * nx * r[2], dir * ny * r[2], r[3], r[4]));
    if (was && (abs(wr[0] - r[0]) + abs(wr[1] - r[1]) > 1e-6)) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } }
    was = now; wr = r;
  }
}
/** A flat floor inside a path, with holes left open. */
function floor(c, path, inset, z, holes = [], ao = 1, dirs = -1) {
  const P = path.map(([x, y, nx, ny]) => new THREE.Vector2(x - nx * inset, y - ny * inset)), H = holes.map(([h, i]) => h.map(([x, y, nx, ny]) => new THREE.Vector2(x + nx * i, y + ny * i)).reverse());
  const k = c.a.length; for (const q of [P, ...H]) for (const p of q) c.v(p.x, p.y, z, 0, 0, 1, ao);
  for (const f of THREE.ShapeUtils.triangulateShape(P, H)) c.tri(k + f[0], k + f[1], k + f[2]);
}
/** A flat rim between two outlines about the origin, zipped together by angle: earcut loses its way among round holes. */
function rim(c, out, a, inn, b, z, ao = 1) {
  const put = (path, i) => path.map(([x, y, nx, ny]) => { const X = x - nx * i, Y = y - ny * i; return [atan2(Y, X), c.v(X, Y, z, 0, 0, 1, ao)]; }).sort((p, q) => p[0] - q[0]), A = put(out, a), B = put(inn, b), n = A.length, m = B.length, at = (L, i) => L[i % L.length][0] + (i >= L.length ? TAU : 0);
  for (let i = 0, j = 0; i < n || j < m;) if (j >= m || (i < n && at(A, i) + at(A, i + 1) <= at(B, j) + at(B, j + 1))) { c.tri(A[i % n][1], A[(i + 1) % n][1], B[j % m][1]); i++; } else { c.tri(A[i % n][1], B[(j + 1) % m][1], B[j % m][1]); j++; }
}
/** Rows of a wall that ends in a rounded edge: from z0 up to z1, edge b. */
const edge = (z0, z1, b, k = 4, ao0 = .3) => { const o = [[0, z0, 1, 0, ao0]]; const m = z0 + (z1 - z0) * .3; if (z1 - z0 > .12) o.push([0, m, 1, 0, .78]); for (let i = 0; i <= k; i++) { const f = i / k * PI / 2; o.push([b * (1 - cos(f)), z1 - b + b * sin(f), cos(f), sin(f), 1]); } return o; };
/** A rounded slab with a path for its outline. */
function slab(path, z0, z1, b, k = 4, holes = [], ao0 = .3) { const c = new Cut(); wall(c, path, edge(z0, z1, b, k, ao0)); floor(c, path, b, z1, holes); return c; }
let coarse = false;      // while this is set everything is cut with fewer strokes, for boards far off
const rough = f => { coarse = true; try { return f(); } finally { coarse = false; } };
/** Through a profile of [r, z, ao], round and round. Corners sharper than `crease` stay sharp. lobes(theta, r, z) -> r. */
function lathe(prof, seg, { crease = .72, lobes = null, a0 = 0, a1 = TAU } = {}) {
  if (coarse) seg = max(5, Math.ceil(seg * .42)); const c = new Cut(), n = prof.length, dir = []; const full = a1 - a0 > TAU - 1e-6, S = full ? seg : seg + 1;
  for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = [];
  for (let i = 0; i < n; i++) {
    const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]);
    if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < crease) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); }
  }
  let was = null, wr = null;
  for (const r of rows) {
    const now = []; for (let s = 0; s < S; s++) { const t = a0 + (a1 - a0) * s / seg, C = cos(t), D = sin(t); let R = r[0], nt = 0; if (lobes) { const e = .01; R = lobes(t, r[0], r[1]); nt = -(lobes(t + e, r[0], r[1]) - lobes(t - e, r[0], r[1])) / (2 * e) / max(R, .02); }
      const l = hypot(r[2], r[2] * nt, r[3]) || 1; now.push(c.v(R * C, R * D, r[1], (r[2] * C - r[2] * nt * D) / l, (r[2] * D + r[2] * nt * C) / l, r[3] / l, r[4])); }
    if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % S; if (r[0] > 1e-6 || wr[0] > 1e-6) { if (wr[0] > 1e-6) c.tri(was[s], was[j], now[r[0] > 1e-6 ? j : s]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } }
    was = now; wr = r;
  }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

/* ---------- tetris ---------- */
/** Height of a stone, depth of the pocket each board lies in, half its width: tetris.js reads these. */
export const MINO = { h: .60, deep: .034, half: .405, pitch: 90 / 84 };
/** Every shape of up to four cells: [[dx, dy]...] from its first cell, reading order, y down. */
function shapes() {
  const seen = new Map(), name = c => { c.sort((a, b) => a[1] - b[1] || a[0] - b[0]); const [x, y] = c[0]; return c.map(q => q[0] - x + ',' + (q[1] - y)).join(' '); };
  let ring = [[[0, 0]]]; seen.set('0,0', ring[0]);
  for (let n = 1; n < 4; n++) { const next = []; for (const s of ring) for (const [x, y] of s) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (s.some(q => q[0] === x + dx && q[1] === y + dy)) continue; const c = [...s.map(q => q.slice()), [x + dx, y + dy]], k = name(c), [ox, oy] = c[0]; if (!seen.has(k)) { const o = c.map(q => [q[0] - ox, q[1] - oy]); seen.set(k, o); next.push(o); } } ring = next; }
  return seen;
}
function outlineOf(cells) {           // the outer edge of a set of cells, counterclockwise with y up, pulled in to leave a gap
  const has = (x, y) => cells.some(c => c[0] === x && c[1] === y), next = new Map(), P = MINO.pitch, g = (P - 1) / 2;
  for (const [x, y] of cells) { const Y = -y, e = (a, b, c, d) => next.set(a + ',' + b, [c, d]);      // corners count in half cells
    if (!has(x, y + 1)) e(2 * x - 1, 2 * Y - 1, 2 * x + 1, 2 * Y - 1); if (!has(x + 1, y)) e(2 * x + 1, 2 * Y - 1, 2 * x + 1, 2 * Y + 1);
    if (!has(x, y - 1)) e(2 * x + 1, 2 * Y + 1, 2 * x - 1, 2 * Y + 1); if (!has(x - 1, y)) e(2 * x - 1, 2 * Y + 1, 2 * x - 1, 2 * Y - 1); }
  const first = next.keys().next().value, pts = []; let k = first; do { const q = next.get(k); pts.push(q); k = q[0] + ',' + q[1]; } while (k !== first);
  const turn = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
  return turn.map((p, i) => { const n = turn.length, a = turn[(i + n - 1) % n], b = turn[(i + 1) % n], s = Math.sign, ux = s(p[0] - a[0]), uy = s(p[1] - a[1]), wx = s(b[0] - p[0]), wy = s(b[1] - p[1]); return [p[0] * P / 2 - (uy + wy) * g, p[1] * P / 2 + (ux + wx) * g]; });
}
function minoes(pool) {
  const { h, deep, half, pitch } = MINO;
  for (const [name, cells] of shapes()) for (const part of ['mino ', 'lands ']) workshop.cut.set(part + name, () => {
    const poly = outlineOf(cells), path = round(poly, .15, .11, .3), c = new Cut(), b = .062, holes = [];
    if (part === 'mino ') { for (const [x, y] of cells) {
      const q = box(half, half, .07, x * pitch, -y * pitch, .42), e = .016; holes.push([q, e]);
      wall(c, q, [[0, h - deep, 1, 0, .35], [0, h - e, 1, 0, .8], [e * .3, h - e * .3, .7, .7, 1], [e, h, 0, 1, 1]], -1);
      floor(c, q, 0, h - deep, [], .55);
    }
    wall(c, path, edge(0, h, b, 5, .22)); floor(c, path, b, h, holes); pool.model('mino ' + name, c.geo()); return; }
    // the mark on the floor where it will land
    const m = new Cut(), o = .026; wall(m, path.map(([x, y, nx, ny]) => [x - nx * .02, y - ny * .02, nx, ny]), [[0, 0, 1, 0, .7], [0, o - .008, 1, 0, 1], [.01, o, 0, 1, 1]]); const inn = path.map(([x, y, nx, ny]) => [x - nx * .085, y - ny * .085, nx, ny]);
    wall(m, inn, [[0, 0, 1, 0, .5], [0, o - .008, 1, 0, 1], [.01, o, 0, 1, 1]], -1); floor(m, path, .03, o, [[inn, .01]]); pool.model('lands ' + name, m.geo());
  });
  // the floor of the well: a hundred shallow stones, laid close
const f = new Cut(); for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) tessera(f, T(x - 4.5, y - 4.5), .47, .47, .02, .028, .03); pool.model('well floor', f.geo());
}

/* ---------- things every tray can use ---------- */
/** A square moulding round a tray, mitred at the corners. prof: [inset, z, ao], from the outer edge in. */
function moulding(prof, crease = .8) {
  const c = new Cut(), n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dq = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dq, dz); dir.push([dz / l, dq / l]); }   // out, up
  const nor = (i, side) => { const a = dir[i - 1] || dir[i], b = dir[i] || dir[i - 1]; if (a[0] * b[0] + a[1] * b[1] < crease) return side ? b : a; const l = hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
  for (let s = 0; s < 4; s++) { const C = [1, 0, -1, 0][s], S = [0, 1, 0, -1][s], put = (t, q, z, m, ao) => { const y = -(.5 - q), x = t * (.5 - q); return c.v(x * C - y * S, x * S + y * C, z, m[0] * S, -m[0] * C, m[1], ao); };
    for (let i = 0; i < n - 1; i++) { const [q0, z0, a0 = 1] = prof[i], [q1, z1, a1 = 1] = prof[i + 1], m0 = nor(i, 1), m1 = nor(i + 1, 0), k = put(-1, q0, z0, m0, a0); put(1, q0, z0, m0, a0); put(1, q1, z1, m1, a1); put(-1, q1, z1, m1, a1); c.tri(k, k + 1, k + 2); c.tri(k, k + 2, k + 3); } }
  return c;
}
/** A small inlaid stone lying in a groove: only its top and the slopes of its edge. */
function tessera(c, m, hw, hh, z, b = .0016, dz = .0022) {
  const P = (x, y, q) => { const v = new THREE.Vector3(x, y, q).applyMatrix4(m); return [v.x, v.y, v.z]; }, N = (x, y, q) => { const v = new THREE.Vector3(x, y, q).transformDirection(m); return [v.x, v.y, v.z]; }, up = N(0, 0, 1), i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.v(...P(x * (hw - b), y * (hh - b), z), ...up)); c.tri(i[0], i[1], i[2]); c.tri(i[0], i[2], i[3]); if (coarse) return;
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, ny], k) => { const n = N(nx, ny, .9), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = q[k], d = q[(k + 1) % 4], j = c.v(...P(a[0] * hw, a[1] * hh, z - dz), ...n, .55); c.v(...P(d[0] * hw, d[1] * hh, z - dz), ...n, .55); c.v(...P(d[0] * (hw - b), d[1] * (hh - b), z), ...n); c.v(...P(a[0] * (hw - b), a[1] * (hh - b), z), ...n); c.tri(j, j + 1, j + 2); c.tri(j, j + 2, j + 3); });
}
/** The frame of a tray: a rounded lip outside, a strip of inlaid stones, a lip inside that falls to the floor. w: how wide, h: how high, d: how deep the floor lies. The last side, along the top, may stay empty for marks. */
function frame(pool, name, ...o) { const f = () => framed(...o); pool.model(name, f(), rough(f)); }
function framed(w, h, d, n = 22, sides = 4) {
  const r = .0065, a = w * .3, b = w * .74, z = h - .0045, c = moulding([[0, -.02, .5], [0, h - r], [r * .3, h - r * .3], [r, h], [a - .002, h], [a, z, .5], [b, z, .5], [b + .002, h], [w - r * .8, h], [w - r * .2, h - r * .25], [w, h - r], [w, -d, .3]]);
  const A = new Cut(), B = new Cut(), m = (a + b) / 2, hw = (b - a) / 2 - .0014, L = 1 - 2 * m - 2 * hw, st = L / n, q = .0036;      // long bars, a sliver of shell between them, a square of shell in each corner
  for (const s of [0, 1, 3, 2].slice(0, sides)) { const R = T(0, 0, 0, s * PI / 2), at = x => new THREE.Matrix4().multiplyMatrices(R, T(x, -.5 + m, 0)); for (let i = 0; i < n; i++) { tessera(A, at(-L / 2 + (i + .5) * st), st / 2 - q - .0012, hw, h - .001); if (i) tessera(B, at(-L / 2 + i * st), q, hw, h - .001); } tessera(B, at(-L / 2 - hw - .0002), hw - .0006, hw, h - .001); }
  return { color: c.geo(), rim: A.geo(), '#ece4d3': B.geo() };
}
function common(pool) {
  pool.model('b slab', slab(box(.5, .5, .06, 0, 0, .5), -.12, .08, .022, 2, [], .4).geo());                                            // the plain stone of a cell
  const dome = n => lathe([[.56, 0], [.55, .1], [.4, .3], [.2, .4], [.001, .43]], n), ring = n => lathe([[.98, 0, .4], [1, .1], [.92, .2], [.72, .2], [.62, .1, .6], [.6, -.02, .3]], n, { crease: .5 }); const stud = () => ({ color: dome(14).geo(), rim: ring(18).geo() }); pool.model('b stud', stud(), rough(stud));      // a nail head in its collar
  frame(pool, 'frame 50', .05, .024, .01); frame(pool, 'frame well', .045, .012, .05, 24, 3); frame(pool, 'frame 24', .024, .009, .004, 36);
}

/** Any smooth sheet f(u, v) -> [x, y, z], seen from the side its normals point to: u x v, or the other way. */
function sheet(f, nu, nv, { ao = () => 1, flip = false } = {}) {
  if (coarse) { nu = Math.ceil(nu * .4); nv = max(2, Math.ceil(nv * .4)); } const c = new Cut(), e = 1e-3, sg = flip ? -1 : 1;
  for (let j = 0; j <= nu; j++) for (let i = 0; i <= nv; i++) {
    const u = j / nu, v = i / nv, a = f(min(1, u + e), v), b = f(max(0, u - e), v), p = f(u, min(1, v + e)), q = f(u, max(0, v - e)), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = hypot(...n);
    c.v(...f(u, v), ...(l < 1e-10 ? [0, 0, 1] : n.map(x => sg * x / l)), ao(u, v));
  }
  const W = nv + 1; for (let j = 0; j < nu; j++) for (let i = 0; i < nv; i++) { const k = j * W + i; if (flip) { c.tri(k, k + W + 1, k + W); c.tri(k, k + 1, k + W + 1); } else { c.tri(k, k + W, k + W + 1); c.tri(k, k + W + 1, k + 1); } }
  return c;
}
/** A carved petal from the origin along +x: long, half its width, high; `sharp` 0 round .. 1 pointed; a furrow down its middle. */
const petal = (L, W, H, { sharp = .5, furrow = .25, rise = 0, nu = 8, nv = 6, base = 0 } = {}) => sheet((u, v) => { const q = v * 2 - 1, w = lerp(sqrt(max(0, 1 - (2 * max(0, u - .5)) ** 2.4)), 1 - max(0, u - .42) / .58, sharp) * ss(-.35, .55, u) , d = max(0, 1 - q * q) ** .55; return [u * L, q * W * w, base + rise * u * u + H * (.35 + .65 * sin(PI * min(1, .18 + u * .82) ** .9)) * d * (1 - furrow * exp(-((q / .2) ** 2)) * ss(0, .2, u) * ss(1, .7, u)) - .004]; }, nu, nv, { ao: (u, v) => (.45 + .55 * ss(.06, .4, u)) * (.55 + .45 * ss(0, .22, min(v, 1 - v))) });
const around = (one, n, r, a0 = 0, z = 0) => { const c = new Cut(); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; c.add(one, T(r * cos(a), r * sin(a), z, a)); } return c; };
const bead = (r, n = 8) => coarse ? lathe([[r, 0, .5], [r * .8, r * .6], [.0005, r]], 4, { crease: .1 }) : lathe([[r * .9, -r * .3, .35], [r, r * .1, .7], [r * .78, r * .66], [r * .4, r * .94], [.0005, r]], n, { crease: .1 });

/* ---------- 2048 ---------- */
/** How high each stone stands, 2 to 512: 2048.js reads this. */
export const STAND = [0, .075, .105, .145, .19, .24, .295, .35, .405, .46];
/** The outline of a wall with buttresses, as every temple in the land between the rivers had. */
function buttressed(h, n, d) {
  const p = [], w = 2 * h / (2 * n + 1); for (const [ax, ay, bx, by] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const ux = (bx - ax) / 2, uy = (by - ay) / 2, nx = uy, ny = -ux, at = (t, q) => [ax * h + ux * t - nx * q, ay * h + uy * t - ny * q]; p.push(at(0, 0)); for (let i = 0; i < n; i++) { const t = (2 * i + 1) * w; p.push(at(t, 0), at(t, d), at(t + w, d), at(t + w, 0)); } }
  return p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], ax = q[0] - a[0], ay = q[1] - a[1], bx = b[0] - q[0], by = b[1] - q[1]; return [...q, 0, 0, ax, ay, bx, by]; });
}
/** A stage of the temple: straight walls (each side its own normal), a ledge above. */
function stage(h, n, d, z0, z1) {
  if (coarse) n = 2; const c = new Cut(), P = buttressed(h, n, d), N = P.length, b = .008, nor = i => { const a = P[i], q = P[(i + 1) % N], x = q[0] - a[0], y = q[1] - a[1], l = hypot(x, y); return [y / l, -x / l]; }, mit = P.map((_, i) => { const a = nor((i + N - 1) % N), e = nor(i); return [a[0] + e[0], a[1] + e[1]]; });
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = P[i], q = P[j], m = nor(i), deep = (i % (4 * n + 1)) % 4 === 2 ? .5 : 1, k = c.v(a[0], a[1], z0, ...m, 0, .3 * deep); c.v(q[0], q[1], z0, ...m, 0, .3 * deep); c.v(q[0], q[1], z1 - b, ...m, 0, .95 * deep); c.v(a[0], a[1], z1 - b, ...m, 0, .95 * deep); const s = SQ; c.v(a[0], a[1], z1 - b, m[0] * s, m[1] * s, s, 1); c.v(q[0], q[1], z1 - b, m[0] * s, m[1] * s, s, 1); c.v(q[0] - mit[j][0] * b, q[1] - mit[j][1] * b, z1, m[0] * s, m[1] * s, s, 1); c.v(a[0] - mit[i][0] * b, a[1] - mit[i][1] * b, z1, m[0] * s, m[1] * s, s, 1); for (const o of [0, 4]) { c.tri(k + o, k + o + 1, k + o + 2); c.tri(k + o, k + o + 2, k + o + 3); } }
  const F = P.map((p, i) => new THREE.Vector2(p[0] - mit[i][0] * b, p[1] - mit[i][1] * b)), k = c.a.length; for (const p of F) c.v(p.x, p.y, z1, 0, 0, 1, 1); for (const f of THREE.ShapeUtils.triangulateShape(F, [])) c.tri(k + f[0], k + f[1], k + f[2]); return c;
}
const SQ = Math.SQRT1_2;
function monuments(pool) {
  const R = .305, cap = (z0, z1, r = R) => lathe([[r * .97, z0, .3], [r * .97, z1 - .034, .8], [r * 1.02, z1 - .026], [r * 1.035, z1 - .014], [r * 1.015, z1 - .003], [r * .975, z1], [r * .94, z1 - .003], [r * .925, z1 - .009, .7], [.001, z1 - .009]], 40);
  const ring = (r, z, w = .013) => lathe([[r - w, z - .004, .5], [r + w * .4, z], [r + w, z + w * .9], [r + w * .4, z + w * 1.8], [r - w, z + w * 2]], 40), beads = (n, r, z, b) => around(bead(b, 7), n, r, 0, z), H = STAND, put = (n, f) => workshop.cut.set('stone ' + n, () => { const g = () => { const [c, r] = f(); return { color: c.geo(), rim: r.geo() }; }; pool.model('stone ' + n, g(), rough(g)); }), disc = (r, z0, z1, k = .012) => lathe([[r, z0, .3], [r, z1 - k], [r - k * .3, z1 - k * .3], [r - k, z1], [r * .6, z1]], 40);
  put(1, () => [disc(.355, 0, .034).add(cap(.02, H[1])), ring(.325, .032, .006)]);
  put(2, () => [disc(.36, 0, .034).add(cap(.02, H[2])), beads(26, .343, .036, .02)]);
  put(3, () => [lathe([[.37, 0, .3], [.385, .03], [.375, .058], [.34, .072], [.3, .072, .6]], 72, { lobes: (t, r) => r * (.955 + .045 * abs(cos(t * 7)) ** .7) }).add(cap(.05, H[3])), ring(.325, .07, .009)]);
  put(4, () => [around(petal(.2, .1, .062, { sharp: .15 }), 8, .245, PI / 8).add(disc(.33, 0, .06)).add(cap(.05, H[4])), around(petal(.17, .032, .05, { sharp: .95, furrow: 0, nu: 5, nv: 4 }), 8, .26).add(ring(.322, .1, .011))]);
  put(5, () => [around(petal(.215, .088, .07, { sharp: .7 }), 8, .245, 0).add(disc(.34, 0, .075)).add(cap(.06, H[5])), around(petal(.17, .05, .055, { sharp: .3 }), 8, .245, PI / 8).add(beads(28, .325, .096, .0175)).add(ring(.316, .165, .009))]);
  put(6, () => [around(petal(.22, .066, .062, { sharp: .2 }), 12, .24).add(around(petal(.17, .086, .075, { sharp: .55, base: .075 }), 8, .22, PI / 8)).add(disc(.34, 0, .1)).add(cap(.09, H[6])), around(petal(.19, .026, .06, { sharp: .9, furrow: 0, nu: 5, nv: 4 }), 12, .255, PI / 12).add(beads(30, .322, .172, .0165)).add(ring(.316, .222, .009))]);
  const horn = () => lathe(coarse ? [[.034, 0, .4], [.026, .05], [.0005, .117]] : [[.034, 0, .4], [.036, .02], [.028, .03], [.026, .05], [.016, .09], [.004, .115], [.0005, .117]], 8, { crease: .5 }), four = (one, r, z) => { const c = new Cut(); for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) c.add(one, T(x * r, y * r, z)); return c; }, band = (h, z, n) => { const c = new Cut(); for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const w = 2 * h / n; c.add(slab(box(w * .36, .006, .002, 0, 0, 2), -.003, .003, .002, 1, [], 1), T(0, 0, 0, s * PI / 2).multiply(T(-h + (i + .5) * w, -h, z, 0, 1, PI / 2))); } return c; };
  put(7, () => [stage(.4, 5, .018, 0, .1).add(stage(.352, 5, .014, .09, .185)).add(cap(.18, H[7])), four(bead(.034, 10), .372, .1).add(beads(30, .322, .2, .0165)).add(ring(.316, .27, .01))]);
  put(8, () => [stage(.41, 6, .018, 0, .095).add(stage(.37, 5, .016, .085, .18)).add(stage(.332, 5, .014, .17, .255)).add(cap(.25, H[8])), four(horn(), .386, .095).add(four(horn(), .347, .18)).add(ring(.318, .325, .011)).add(beads(30, .322, .262, .0165))]);
  put(9, () => [stage(.42, 6, .018, 0, .09).add(stage(.382, 6, .016, .08, .165)).add(stage(.344, 5, .014, .155, .235)).add(around(petal(.12, .05, .035, { sharp: .3, rise: .05 }), 16, .255, 0, .285)).add(cap(.23, H[9])), four(horn(), .398, .09).add(four(horn(), .36, .165)).add(four(horn(), .322, .235)).add(around(petal(.1, .02, .03, { sharp: .9, furrow: 0, rise: .04, nu: 4, nv: 4 }), 16, .265, PI / 16, .29)).add(ring(.318, .385, .012)).add(beads(32, .322, .25, .0155))]);
}
/** The plate of 2048: sixteen hollows sunk in it. Its tiles slide over them. */
function plate16(pool) {
  const h = .0985, c = new Cut(), flat = (x0, y0, x1, y1) => { const k = c.v(x0, y0, 0, 0, 0, 1); c.v(x1, y0, 0, 0, 0, 1); c.v(x1, y1, 0, 0, 0, 1); c.v(x0, y1, 0, 0, 0, 1); c.tri(k, k + 1, k + 2); c.tri(k, k + 2, k + 3); }, o = box(.5, .5, .0001, 0, 0, 2); wall(c, o, [[0, -.05, 1, 0, .4], [0, -.007, 1, 0, 1]]); wall(c, box(.5, .5, .008, 0, 0, 2), [[0, -.007, 1, 0], [.002, -.002, .7, .7], [.007, 0, 0, 1]]);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = -.44 + .22 * (x + .5), Y = .41 - .22 * (y + .5), q = box(h, h, .012, X, Y, .5); floor(c, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [X + a * .11, Y + b * .11, 0, 0]), 0, 0, [[q, .006]]); wall(c, q, [[0, -.05, 1, 0, .12], [0, -.006, 1, 0, .8], [.0018, -.0018, .7, .7], [.006, 0, 0, 1]], -1); }
  flat(-.493, .41, .493, .493); flat(-.493, -.493, .493, -.47); flat(-.493, -.47, -.44, .41); flat(.44, -.47, .493, .41); pool.model('hollows', c.geo());
  const t = box(.5, .5, .06, 0, 0, .4), i = box(.449, .449, .03, 0, 0, .8), k = new Cut(); wall(k, t, edge(0, .1, .02, 3, .3)); floor(k, t, .02, .1, [[i, .008]]); wall(k, i, [[0, .084, 1, 0, .5], [0, .094, 1, 0], [.008, .1, .3, .95]], -1); floor(k, i, 0, .084, [], .7); pool.model('tray tile', k.geo());
}

/* ---------- the picture that slides ---------- */
/** Reliefs one board wide, sawn into n by n pieces, each about its own middle, with walls where the saw went. */
function sawn(list, n) {
  const all = Array.from({ length: n * n }, () => new Cut()); for (const g of list) saw(g, n, all); return all;
}
function saw(g, n, out) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.ao.array, I = g.index.array, maps = out.map(() => new Map()), eps = 1e-7;
  const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], A[i]], tileOf = x => clamp(Math.floor((x + .5) * n), 0, n - 1);
  for (let t = 0; t < I.length; t += 3) {
    const q = [I[t], I[t + 1], I[t + 2]], X = q.map(i => P[i * 3]), Y = q.map(i => -P[i * 3 + 1]), c0 = tileOf(min(...X)), c1 = tileOf(max(...X)), r0 = tileOf(min(...Y)), r1 = tileOf(max(...Y));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const k = r * n + c, o = out[k], mx = (c + .5) / n - .5, my = .5 - (r + .5) / n, h = .5 / n;
      if (c0 === c1 && r0 === r1) { o.tri(...q.map(i => { let j = maps[k].get(i); if (j === undefined) { const v = at(i); v[0] -= mx; v[1] -= my; maps[k].set(i, j = o.v(...v)); } return j; })); continue; }
      let poly = q.map(i => { const v = at(i); v[0] -= mx; v[1] -= my; return v; });
      for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const was = poly, side = v => h - s * v[ax]; poly = []; for (let i = 0; i < was.length; i++) { const p = was[i], e = was[(i + 1) % was.length], dp = side(p), de = side(e); if (dp >= 0) poly.push(p); if ((dp >= 0) !== (de >= 0)) { const f = dp / (dp - de), v = p.map((x, j) => lerp(x, e[j], f)); v[ax] = s * h; poly.push(v); } } if (poly.length < 3) break; }
      if (poly.length < 3) continue; const ids = poly.map(v => o.v(...v)); for (let i = 1; i < ids.length - 1; i++) o.tri(ids[0], ids[i], ids[i + 1]);
      for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let i = 0; i < poly.length; i++) { const p = poly[i], e = poly[(i + 1) % poly.length]; if (abs(p[ax] - s * h) < eps && abs(e[ax] - s * h) < eps) { const m = ax ? [0, s, 0] : [s, 0, 0], j = o.v(p[0], p[1], 0, ...m, .4); o.v(e[0], e[1], 0, ...m, .4); o.v(e[0], e[1], e[2], ...m, .9); o.v(p[0], p[1], p[2], ...m, .9); o.tri(j, j + 1, j + 2); o.tri(j, j + 2, j + 3); } }
    }
  }
}
/** The border every picture has: a strip with saw teeth cut like little pyramids, and a line of bitumen. */
function teeth() {
  const e = moulding([[.002, 0, .4], [.002, .038], [.005, .042], [.041, .042], [.0435, .038], [.0435, 0, .4]]), t = new Cut(), k = moulding([[.0435, 0, .4], [.0435, .03], [.052, .03], [.0535, .027], [.0535, 0, .4]]);
  for (let s = 0; s < 4; s++) { const R = T(0, 0, 0, s * PI / 2); for (let i = 0; i < 16; i++) { const o = new Cut(), x = (i - 8) * .057, q = [[x + .002, -.494], [x + .055, -.494], [x + .0285, -.4595]], m = [x + .0285, -.4825]; for (let j = 0; j < 3; j++) { const a = q[j], b = q[(j + 1) % 3], d = [b[1] - a[1], a[0] - b[0]], l = hypot(...d), u = [d[0] / l * .75, d[1] / l * .75, .66], v = o.v(a[0], a[1], .042, ...u, .7); o.v(b[0], b[1], .042, ...u, .7); o.v(m[0], m[1], .068, ...u); o.tri(v, v + 1, v + 2); } t.add(o, R); } }
  return { color: [e.geo()], rim: [t.geo()], line: k.geo() };
}
function puzzle(pool, B) {
  const t = box(.5, .5, .05, 0, 0, .4), i = box(.47, .47, .03, 0, 0, .8), k = new Cut(); wall(k, t, edge(0, .2, .016, 3, .25)); floor(k, t, .016, .2, [[i, .006]]); wall(k, i, [[0, .16, 1, 0, .5], [0, .195, 1, 0], [.006, .2, .3, .95]], -1); floor(k, i, 0, .16, [], .7); pool.model('sliding tile', k.geo());
  frame(pool, 'frame 40', .04, .012, .05, 26);
  const done = new Set(), { line, ...edgeOf } = teeth(), cut = (name, near, far, n) => { const saws = parts => { const list = Object.entries(parts).map(([paint, g]) => [paint, sawn(g, n)]); return i => { const o = {}; for (const [paint, c] of list) if (c[i].i.length) o[paint] = c[i].geo(); return Object.keys(o).length ? o : null; }; }, hi = saws(near), lo = far && saws(far); for (let i = 0; i < n * n; i++) { const o = hi(i); if (o) pool.model(name + (i + 1), o, lo ? lo(i) : null); } };
  workshop.picture = (d, n) => { const name = `picture ${d} ${n} `; if (!done.has(name)) { done.add(name); const of = q => ({ color: [B[`p${d}/color${q}`]], rim: [B[`p${d}/rim${q}`]], '#17120f': [B[`p${d}/#17120f${q}`], line] }); cut(name, of(''), of('-'), n); if (!done.has('teeth ' + n)) { done.add('teeth ' + n); cut(`teeth ${n} `, edgeOf, null, n); } } return name; };
  const idle = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 900), todo = [0, 1, 2, 3].flatMap(d => [[d, 3], [d, 4]]), next = () => { const q = todo.shift(); if (q) { workshop.picture(...q); idle(next); } }; if (globalThis.document) idle(next);      // the rest when nothing else needs doing
}

/* ---------- the drilled board ---------- */
/** How the pegs measure up, 1 = a cell: how deep a hole is, where the board lies in the head of a peg, how high the peg stands. pegs.js reads these. */
export const PEG = { hole: .24, seat: .465, top: .51 };
function pegs(pool) {
  const { hole, seat, top } = PEG, R = .418, q = box(.5, .5, .035, 0, 0, .8), drill = (n, few) => { const c = new Cut(), h = circle(R, n);
  // a square of stone with a hole drilled in it, a groove turned round the hole, and a nail in each corner
  wall(c, q, edge(-.33, 0, .022, 2, .2)); const g0 = circle(.468, n), g1 = circle(.444, n); if (few) rim(c, q, .022, h, -.014, 0); else { rim(c, q, .022, g0, 0, 0); wall(c, g0, [[0, -.014, .8, .6, .45], [0, 0, .8, .6, .9]], -1); rim(c, g0, 0, g1, 0, -.014, .45); wall(c, g1, [[0, -.014, .8, .6, .45], [0, 0, .8, .6, .9]]);
  rim(c, g1, 0, h, -.014, 0); } wall(c, h, [[0, -hole, 1, 0, .1], [0, -.1, 1, 0, .5], [0, -.014, 1, 0, .85], [.004, -.004, .7, .7], [.014, 0, 0, 1]], -1); floor(c, h, 0, -hole, [], .3); if (!few) rim(c, q, .01, h, 0, -hole, .5); return c.geo(); };      // solid stone under the rim, for when the rim is worn away around the board you are in
  pool.model('drilled', drill(48), drill(18, true)); pool.model('drilled nail', around(lathe([[.028, -.004, .4], [.026, .008], [.014, .018], [.0005, .021]], 7, { crease: .1 }), 4, .607, PI / 4).geo());
  pool.model('hole ring', lathe([[.47, -.012, .5], [.47, .016], [.46, .028], [.434, .028], [.424, .016], [.424, -.012, .5]], 36, { crease: .5 }).geo());
  // the peg: a stem, a melon bead, a collar, and the bed of the board
  const N = 14, lob = (t, r, z) => r * (1 - .07 * (1 - abs(cos(t * N / 2)) ** .75) * ss(.0, .05, z) * ss(.425, .37, z)), body = (seg, few) => lathe([[.001, -.26, .5], [.25, -.26, .5], [.3, -.22, .6], [.34, -.03, .5], [.36, .004, .4], ...(few ? [[.47, .1, .8], [.49, .23], [.44, .425, .8]] : [[.42, .03, .5], [.462, .08, .75], [.486, .15], [.494, .23], [.488, .31], [.466, .385], [.43, .43, .7]])], seg, { lobes: lob, crease: .4 });
  const torus = (r, z, a, n, k = 6) => lathe(Array.from({ length: k + 1 }, (_, i) => { const t = -PI * .45 + PI * 1.0 * i / k; return [r + a * cos(t), z + a * sin(t), i ? 1 : .5]; }), n, { crease: .2 });
  const collar = n => torus(.438, .442, .024, n).add(lathe([[.44, .45], [.462, .47], [.462, top - .012], [.45, top], [.436, top], [.428, top - .012], [.428, seat, .4]], n, { crease: .55 })), bed = n => { const b = new Cut(); floor(b, circle(.43, n), 0, seat, [], .7); return b; };
  pool.model('peg', { color: body(N * 6).geo(), rim: collar(40).geo(), '#17120f': bed(40).geo() }, { color: body(N * 2, true).geo(), rim: collar(14).geo(), '#17120f': bed(14).geo() });
  pool.model('peg crown', around(petal(.2, .085, .05, { sharp: .75, furrow: .3 }), 12, .43).geo());                 // round the last one
  // the corner stones of the cross: a rosette in a ring, and a ring with an arrow that turns back
  const f = new Cut(), s = box(.5, .5, .03, 0, 0, .8), w = circle(.4, 40); wall(f, s, edge(-.2, 0, .012, 2, .2)); rim(f, s, .012, w, -.008, 0); wall(f, w, [[0, -.03, 1, 0, .4], [0, -.008, 1, 0, .9], [.008, 0, .6, .8]], -1); floor(f, w, 0, -.03, [], .6); pool.model('corner stone', f.geo());
  const flower = () => ({ color: around(petal(.245, .1, .05, { sharp: .3 }), 8, .11, PI / 8).geo(), rim: around(petal(.23, .035, .035, { sharp: .9, furrow: 0, nu: 5, nv: 4 }), 8, .13).add(torus(.375, 0, .014, 40)).add(lathe([[.1, -.01, .4], [.1, .03], [.07, .055], [.001, .066]], 16, { crease: .3 })).geo() }); pool.model('corner flower', flower(), rough(flower));
}

/* ---------- the rods and their rings ---------- */
/** A drum seen from the front: a flattened round of stone, `hw` its half width, one unit from edge to edge of the turning, with a bed for a board on its crown. */
export const DRUM = { z: .5, bed: .515 };
function drum(hw) {
  const Z = DRUM.z, pw = 2 / 2.5, at = (t, y, d) => { const c = cos(t), s = sin(t); return [-(hw - d) * Math.sign(c) * abs(c) ** pw, y, (Z - d) * abs(s) ** pw]; }, A = u => PI * (u + sin(TAU * u) * -.06), n = Math.round(18 + hw * 8), low = (u, y) => .3 + .7 * ss(0, .16, min(u, 1 - u));
  const c = sheet((u, v) => { const y = (v - .5) * .74; return at(A(u), y, .03 - .018 * cos(y * PI / .74)); }, n, 6, { ao: (u, v) => low(u) * (.55 + .45 * ss(0, .14, min(v, 1 - v))) }), r = new Cut();
  for (const q of [-1, 1]) { r.add(sheet((u, v) => { const f = PI * v; return at(A(u), q * .428 - cos(f) * .062, .03 - .036 * sin(f)); }, n, 6, { ao: low })); const k = r.a.length; r.v(0, q * .47, 0, 0, q, 0, .3); for (let i = 0; i <= n; i++) r.v(...at(A(i / n), q * .47, .03), 0, q, 0, .5); for (let i = 0; i < n; i++) q < 0 ? r.tri(k, k + i + 1, k + i + 2) : r.tri(k, k + i + 2, k + i + 1); }
  // lozenges let into the turning, as far as they fit on either side of the bed
  const arc = [0]; for (let i = 1; i <= 200; i++) { const a = at(PI * (i - 1) / 200, 0, 0), b = at(PI * i / 200, 0, 0); arc.push(arc[i - 1] + hypot(b[0] - a[0], b[2] - a[2])); } const L = arc[200], ang = l => { let i = 1; while (i < 200 && arc[i] < l) i++; return PI * (i - 1 + (l - arc[i - 1]) / (arc[i] - arc[i - 1])) / 200; };
  const room = L / 2 - .5 - .1, m = Math.max(1, Math.floor(room / .235)), st = room / m; for (const q of [-1, 1]) for (let i = 0; i < m; i++) { const l = L / 2 + q * (.5 + st * (i + .5)), P = [[0, -.2], [st * .4, 0], [0, .2], [-st * .4, 0]].map(([a, y]) => at(ang(l + a), y, .012)), M = at(ang(l), 0, -.022); for (let j = 0; j < 4; j++) { const a = P[j], b = P[(j + 1) % 4], U = [0, 1, 2].map(x => b[x] - a[x]), V = [0, 1, 2].map(x => M[x] - a[x]), N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], w = hypot(...N), k = r.v(...a, ...N.map(x => x / w), .7); r.v(...b, ...N.map(x => x / w), .7); r.v(...M, ...N.map(x => x / w)); r.tri(k, k + 1, k + 2); } }
  const o = box(.475, .475, .06, 0, 0, .5), i = box(.425, .425, .02, 0, 0, .8), top = Z + .06; wall(r, o, [[-.02, Z - .16, 1, 0, .5], [-.012, top - .03, 1, 0], [0, top - .008, .8, .6], [.01, top, 0, 1]]); wall(r, i, [[0, DRUM.bed - .01, 1, 0, .5], [0, top - .008, 1, 0], [.008, top, .3, .95]], -1); rim(r, o, .01, i, -.008, top); floor(c, i, 0, DRUM.bed - .01, [], .6);
  return { color: c.geo(), rim: r.geo() };
}
/** Half a column clad in lozenges of stone, like those of the temple at Ubaid, lying along y: 1 long. */
function column(R, n) {
  const m = 4, P = { color: new Cut(), rim: new Cut(), '#17120f': new Cut() }, key = Object.values(P), at = (i, j, d) => { const t = PI * j / m; return [-(R - d) * cos(t), -.5 + i / n, (R - d) * sin(t)]; };
  for (let j = 0; j <= m; j++) for (let i = j % 2; i <= n; i += 2) { const o = key[[0, 2, 1, 2][i % 4]], q = [[i - 1, j], [i, j + 1], [i + 1, j], [i, j - 1]].map(([a, b]) => [clamp(a, 0, n), clamp(b, 0, m)]), M = at(i, j, -R * .1), N = [-cos(PI * j / m), 0, sin(PI * j / m)], k = o.v(...M, ...N); for (const [a, b] of q) { const t = PI * b / m, V = [-cos(t) * .6 + N[0] * .4, (a - i) * .35, sin(t) * .6 + N[2] * .4], l = hypot(...V) || 1; o.v(...at(a, b, 0), ...V.map(x => x / l), .55); } for (let x = 0; x < 4; x++) o.tri(k, k + 1 + x, k + 1 + (x + 1) % 4); }
  return Object.fromEntries(Object.entries(P).map(([k, c]) => [k, c.geo()]));
}
function rods(pool) {
  const lie = T(0, 0, 0, 0, 1, -PI / 2), half = (prof, seg) => lathe(prof, seg, { a0: -PI, a1: 0, crease: .5 }), made = new Set();       // lathes stand on z; here they lie along y, and only the upper half is cut
  workshop.drum = (id, hw) => { const name = 'drum ' + id; if (!made.has(name)) { made.add(name); pool.model(name, drum(hw)); } return name; };
  // a rod, 1 = as long as it is: a turned foot, a shaft, two collars under the bud
  workshop.rod = (id, len) => { const name = 'rod ' + id; if (!made.has(name)) { made.add(name); const r = .013 / len, q = 1 / len, ring = (z, a = 1.45) => [[r, z - .008 * q], [r * a, z - .004 * q], [r * a, z + .004 * q], [r, z + .008 * q]]; pool.model(name, { color: new Cut().add(half([[r, 0, .6], [r, 1 - .03 * q], [r * .9, 1 - .02 * q]], 12), lie).geo(), rim: new Cut().add(half([...ring(1 - .05 * q), ...ring(1 - .03 * q, 1.7), [r * 1.1, 1 - .018 * q], [r * 1.5, 1 - .004 * q], [r * 1.2, 1 + .012 * q], [r * .5, 1 + .026 * q], [.0001, 1 + .03 * q]], 12), lie).geo() }); } return name; };
  pool.model('temple column', column(.0125 / .628, 44));
  const star = around(petal(.31, .105, .075, { sharp: .25 }), 8, .17, PI / 8).add(lathe([[.3, 0, .4], [.3, .03], [.27, .05], [.001, .05]], 24)); pool.model('goal star', { color: star.geo(), rim: around(petal(.3, .035, .055, { sharp: .9, furrow: 0, nu: 5, nv: 4 }), 8, .18).add(lathe([[.15, 0, .4], [.155, .08], [.12, .12], [.05, .135], [.0005, .138]], 20, { crease: .3 })).geo() });
}

/* ---------- the serpent ---------- */
/** Meshes carved offline by tools/bake-b.mjs: a table, then every number as its difference from the last. */
async function baked() {
  const b = (await import('./baked-b.js')).default, n = new DataView(b).getUint32(0, true), out = {}, d = new Uint8Array(await new Response(new Blob([new Uint8Array(b, 4 + n)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  let o = 0; const next = () => { let x = 0, s = 0, c; do { c = d[o++]; x |= (c & 127) << s; s += 7; } while (c > 127); return (x >>> 1) ^ -(x & 1); };
  for (const [name, nv, ni] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) {
    const I = new Uint16Array(ni), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv), g = out[name] = new THREE.BufferGeometry();
    for (let i = 0, hi = 0; i < ni; i++) { const v = I[i] = hi - next(); if (v >= hi) hi = v + 1; }
    for (const [X, k] of [[P, 8192], [N, 63]]) for (let c = 0; c < 3; c++) for (let i = 0, x = 0; i < nv; i++) X[i * 3 + c] = (x += next()) / k;
    for (let i = 0, x = 0; i < nv; i++) A[i] = (x += next()) / 63;
    for (let i = 0; i < nv * 3; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); g.setIndex(new THREE.BufferAttribute(I, 1));
  }
  return out;
}
/** One plate of the armour: 1 wide, looking along +x, its rear edge in three scales over the plate behind. */
function plate(seg, rows) {
  const c = new Cut(), g = new Cut(), H = .8, sc = t => abs(sin(t * 1.5)) ** .7 * .5 + .5, th = i => -.12 + (PI + .24) * i / seg;
  const at = (u, t, k = 0) => { const keel = 1 + .045 * exp(-(((t - PI / 2) / .16) ** 2)) * u, R = (.425 + .07 * u ** .8 + k) * keel, x = .34 - u * (.52 + .2 * sc(t)); return [x, R * cos(t) * (1 + .06 * sin(t) ** 2), H * R * 1.12 * Math.sign(sin(t)) * abs(sin(t)) ** .86]; };
  const nor = (u, t, k) => { const e = .004, a = at(u + e, t, k), b = at(u - e, t, k), p = at(u, t + e, k), q = at(u, t - e, k), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = hypot(...n) || 1; return n.map(x => x / l); };
  const sheet = (o, us, k, ao) => { let was = null; for (let j = 0; j < us.length; j++) { const now = []; for (let i = 0; i <= seg; i++) { const t = th(i), N = nor(clamp(us[j], .01, .99), t, k(j)); now.push(o.v(...at(us[j], t, k(j)), ...N, ao(us[j], t))); } if (was) for (let i = 0; i < seg; i++) { o.tri(was[i], now[i + 1], was[i + 1]); o.tri(was[i], now[i], now[i + 1]); } was = now; } return was; };
  const us = Array.from({ length: rows + 1 }, (_, i) => (i / rows) * .84); sheet(c, us, () => 0, (u, t) => (.25 + .75 * ss(0, .4, u)) * (.35 + .65 * ss(-.1, .5, sin(t))));
  // a cord of gold along the edge
  const r = .03, rim = [[.84, 0], [.845, r * .8], [.88, r * 1.25], [.95, r * 1.1], [.99, r * .5], [1, -.03]]; let was = null;
  rim.forEach(([u, k], j) => { const now = []; for (let i = 0; i <= seg; i++) { const t = th(i), N = nor(.9, t, 0), p = at(u, t, k), f = lerp(1.1, -1.35, j / 5), l = hypot(1, 0); now.push(g.v(...p, N[0] * cos(f) + sin(f) * l * .95, N[1] * cos(f), N[2] * cos(f), j > 4 ? .4 : .35 + .65 * ss(-.1, .4, sin(t)))); } if (was) for (let i = 0; i < seg; i++) { g.tri(was[i], now[i + 1], was[i + 1]); g.tri(was[i], now[i], now[i + 1]); } was = now; });
  for (let i = 0; i < g.a.length; i++) { const l = hypot(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); for (let q = 0; q < 3; q++) g.n[i * 3 + q] /= l; }
  return { color: c.geo(), rim: g.geo() };
}
function serpent(pool, B) {
  pool.model('serpent plate', plate(18, 4), plate(8, 2));
  // the last of the tail: rings of gold, then a point. 1 = its width at the root, pointing along -x
  const lie = c => { for (let i = 0; i < c.a.length; i++) { const [x, y, z] = c.p.slice(i * 3, i * 3 + 3), [a, b, d] = c.n.slice(i * 3, i * 3 + 3); c.p.splice(i * 3, 3, -z, y, max(-.02, x * .74 + .3)); c.n.splice(i * 3, 3, -d, b, a); } return c.shade((x, y, z) => .3 + .7 * ss(0, .3, z)); };
  const pt = [], rg = []; for (let i = 0; i <= 9; i++) { const t = i / 9; pt.push([.43 * (1 - t) ** .8 + .012 * (1 - t), -.2 + 1.55 * t]); }
  pool.model('serpent tail', { color: lie(lathe(pt, 14)).geo(), rim: lie(lathe([[.4, -.02], [.46, .0], [.475, .05], [.46, .1], [.36, .12]], 14)).add(lie(lathe([[.3, .3], [.36, .32], [.365, .36], [.35, .4], [.27, .42]], 14))).add(lie(lathe([[.2, .62], [.255, .64], [.25, .7], [.16, .72]], 12))).geo() });
  pool.model('serpent head', { color: B['head/color'], rim: B['head/rim'] }, { color: B['head/color-'], rim: B['head/rim-'] });
  pool.model('serpent eyes', { rim: B['eyes/rim'], color: B['eyes/color'], '#17120f': B['eyes/#17120f'] });
  const fork = [[-.3, -.016], [.02, -.016], [.16, -.075], [.175, -.06], [.075, 0], [.175, .06], [.16, .075], [.02, .016], [-.3, .016]]; pool.model('serpent tongue', slab(round(fork, .006, .006, 1), 0, .022, .005, 2).geo());
  // the seat of a board on its back: 1 = the board
  const o = box(.56, .56, .15, 0, 0, .4), i = box(.485, .485, .06, 0, 0, .8), s = new Cut(), r = new Cut(), h = .30;
  wall(s, o, [[.06, 0, .95, .31, .3], [0, .1, 1, 0, .8], [0, h - .06, 1, 0, 1]]); floor(s, i, 0, h - .05, [], .6);
  wall(r, o, [[0, h - .06, .92, -.4, .8], [-.018, h - .04, 1, 0], [-.014, h - .012, .8, .6], [.012, h, 0, 1]]); wall(r, i, [[0, h - .05, 1, 0, .5], [0, h - .014, 1, 0], [.012, h, .6, .8]], -1); floor(r, o, .012, h, [[i, .012]]); pool.model('serpent seat', { color: s.geo(), rim: r.geo() });
}
/** A pomegranate one unit across, standing: skin with soft ribs, a gold crown, and a split where the seeds show. */
function pomegranate(pool) {
  const P = [[.02, .015, .3], [.2, .02, .35], [.34, .08, .5], [.45, .2, .8], [.5, .37], [.48, .54], [.4, .69], [.27, .79], [.16, .835], [.13, .87], [.135, .9]], rib = (t, r, z) => r * (1 + .022 * cos(6 * t) * ss(.02, .3, z) * ss(.95, .6, z)); const body = (n, prof) => lathe(prof, n, { lobes: rib, crease: .3 });
  const petal = (t, r, z) => { const k = max(0, cos(3 * t)) ** .8 * 0 + (.5 + .5 * cos(6 * t)); return r * lerp(1, .8 + .24 * k, ss(.95, 1.12, z)); }, crown = n => { const c = lathe([[.1, .84, .5], [.155, .86], [.17, .885], [.15, .905, .7], [.135, .95], [.19, 1.06], [.265, 1.12], [.235, 1.115], [.15, 1.05, .8], [.1, .96, .45], [.02, .945, .4]], n, { lobes: petal, crease: .2 }); for (let i = 0; i < c.a.length; i++) { const z = c.p[i * 3 + 2]; if (z > .96) { const t = atan2(c.p[i * 3 + 1], c.p[i * 3]); c.p[i * 3 + 2] = z - (z - .96) * .85 * (1 - (.5 + .5 * cos(6 * t)) ** .7); } } return c; };
  const seeds = new Cut(), lip = new Cut(), sd = lathe([[.001, -.5], [.3, -.42], [.48, -.15], [.5, .15], [.3, .42], [.001, .5]], 7, { crease: .1 }); const R = (a, h) => { let r = .5; for (let i = 1; i < P.length; i++) if (P[i][1] >= h) { r = lerp(P[i - 1][0], P[i][0], (h - P[i - 1][1]) / (P[i][1] - P[i - 1][1])); break; } return r; };
  for (let j = 0; j < 6; j++) { const h = .3 + j * .075, w = [1, 2, 2, 3, 2, 1][j]; for (let i = 0; i < w; i++) { const a = -PI / 2 + .1 + (i - (w - 1) / 2) * .17, r = R(a, h) * 1.0 - .005; seeds.add(sd, T(r * cos(a), r * sin(a), h, a, [.075, .075, .085])); } }
  const n = 22, ov = Array.from({ length: n }, (_, i) => { const t = i / n * TAU, h = .487 + .275 * sin(t), a = -PI / 2 + .1 + .33 * cos(t) * (1 - .25 * sin(t) ** 2); return [a, h]; }), tube = [[.045, -.02, .3], [.05, .012, .8], [.02, .034, 1], [-.02, .02, .8], [-.03, -.02, .4]];
  let was = null; for (let j = 0; j < 5; j++) { const now = ov.map(([a, h]) => { const [w, up, ao] = tube[j], q = 1 + w / .3, A = -PI / 2 + .1 + (a + PI / 2 - .1) * q, H = .487 + (h - .487) * (1 + w / .3), r = R(A, H) + up, m = [2.4, 1, 0, -1, -2.4][j] * .8, ca = (h - .487) / .3, sa = (a + PI / 2 - .1) / .33; let N = [cos(A) - sin(A) * sa * m, sin(A) + cos(A) * sa * m, ca * m + (H - .37) * .8]; const l = hypot(...N); N = N.map(x => x / l); return lip.v(r * cos(A), r * sin(A), H, ...N, ao); }); if (was) for (let i = 0; i < n; i++) { const k = (i + 1) % n; lip.tri(was[i], was[k], now[k]); lip.tri(was[i], now[k], now[i]); } was = now; }
  const leafy = P.filter((_, i) => i % 2 === 0 || i > 7); pool.model('pomegranate', { color: body(36, P).add(lip).geo(), rim: crown(36).geo(), '#5c1220': seeds.geo() }, { color: body(12, leafy).geo(), rim: crown(12).geo() });
}

export async function sculptB(pool) {
  const t0 = performance.now(); let data = baked();
  minoes(pool); common(pool); pomegranate(pool); monuments(pool); plate16(pool); pegs(pool); rods(pool); const t1 = performance.now(); data = await data; const t2 = performance.now(); serpent(pool, data); puzzle(pool, data);
  if (globalThis.__sb) console.log('sculptB', t1 - t0 + performance.now() - t2);
}
