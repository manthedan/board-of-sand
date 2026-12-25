// Sculptor G: bone tiles with a coloured back, and cards of thick clay.
// Everything is cut at load from outlines and profiles. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI } = Math;

/* ---------- the chisel ---------- */
/** Collects triangles. */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  geo() {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('ao', this.a, 1); g.setIndex(this.i); return g;
  }
}
/** A square with round corners, counterclockwise: [x, y, nx, ny]. k: strokes to a corner. */
const square = (h, r, k) => [[1, -1, -1], [1, 1, 0], [-1, 1, 1], [-1, -1, 2]].flatMap(([x, y, q]) => Array.from({ length: k + 1 }, (_, i) => { const a = (q + i / k) * PI / 2, c = cos(a), s = sin(a); return [x * (h - r) + c * r, y * (h - r) + s * r, c, s]; }));
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null;
  for (const [q, z, l, s, ao] of rows) {
    const now = path.map(([x, y, nx, ny]) => c.v(x - dir * nx * q, y - dir * ny * q, z, dir * nx * l, dir * ny * l, s, ao));
    if (was) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } }
    was = now;
  }
}
/** A flat floor inside a path; with a hole, the rim between two paths with as many points each. */
function floor(c, path, z, ao = 1, hole = null) {
  const n = path.length, a = path.map(p => c.v(p[0], p[1], z, 0, 0, 1, ao)); if (hole) { const b = hole.map(p => c.v(p[0], p[1], z, 0, 0, 1, ao)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; c.tri(a[i], a[j], b[j]); c.tri(a[i], b[j], b[i]); } return; }
  const m = c.v(0, 0, z, 0, 0, 1, ao); for (let i = 0; i < n; i++) c.tri(m, a[i], a[(i + 1) % n]);
}
const inset = (path, q) => path.map(([x, y, nx, ny]) => [x - nx * q, y - ny * q, nx, ny]);
/** The rows of a rounded edge that ends level at z1. */
const edge = (z1, b, k, q = 0) => Array.from({ length: k + 1 }, (_, i) => { const f = i / k * PI / 2; return [q + b * (1 - cos(f)), z1 - b + b * sin(f), cos(f), sin(f), 1]; });

/* ---------- mahjong ---------- */
/** A tile: a back of dyed stone, a hair of shadow, and a thick body of bone with a shallow panel for its sign. */
function tile(k) {
  const back = new Cut(), body = new Cut(), o = square(.5, .085, k), h = .35, b = .046, p = .43, e = .012, s = square(p, .05, k);
  wall(back, o, [[.018, 0, 1, 0, .35], [.004, .012, .8, -.4, .6], [0, .026, 1, 0, .8], [0, .118, 1, 0, .95], [.006, .13, .7, .7, .8], [.02, .134, 0, 1, .3]]);
  wall(body, o, [[.02, .13, 1, 0, .25], [.004, .142, .8, -.5, .6], [0, .156, 1, 0, .85], ...edge(h, b, k)]); floor(body, inset(o, b), h, 1, inset(s, 0));
  wall(body, s, [[0, h, 0, 1, 1], [e * .5, h - e * .3, .7, .7, .9], [e, h - e, 1, .2, .6]].map(([q, ...r]) => [-q, ...r]), -1); floor(body, inset(s, e), h - e - .002, .92);
  return { color: body.geo(), rim: back.geo() };
}

/* ---------- patience ---------- */
/** A card: a thick tablet of bone with a field of coloured stone let into it. */
function card(k) {
  const body = new Cut(), field = new Cut(), o = square(.5, .1, k), h = .215, b = .05, s = square(.436, .066, k), e = .01;
  wall(body, o, [[.02, 0, 1, 0, .3], [0, .02, .9, -.3, .7], ...edge(h, b, k)]); floor(body, inset(o, b), h, 1, s);
  wall(body, s, [[0, h, 0, 1, 1], [-e * .5, h - e * .3, .7, .7, .85], [-e, h - e, 1, .2, .45]].map(([q, ...r]) => [-q, ...r]), -1);
  const f = inset(s, .013); wall(field, f, [[-.002, h - .014, .8, .5, .4], [.004, h - .007, .5, .85, .9], [.009, h - .005, 0, 1, 1]]); floor(field, inset(f, .009), h - .005);
  return { color: field.geo(), rim: body.geo() };
}

/** Thirteen beads in a circle, n of them raised and bright: one stone instead of thirteen, for there are many cards. */
function pips(n, k) {
  const on = new Cut(), off = new Cut();
  for (let i = 0; i < 13; i++) {
    const a = (.25 - i / 13) * TAU, x = .414 * cos(a), y = .414 * sin(a), up = i < n, c = up ? on : off, r = up ? .041 : .027, h = up ? .036 : .012, m = up ? k : k - 2; let was = null;
    for (const [q, z, l, s, ao] of [[1, 0, 1, 0, .4], [.97, h * .45, .93, .36, .9], [.72, h * .86, .55, .83, 1]]) { const now = Array.from({ length: m }, (_, j) => { const b = j / m * TAU; return c.v(x + cos(b) * r * q, y + sin(b) * r * q, z, cos(b) * l, sin(b) * l, s, ao); }); if (was) for (let j = 0; j < m; j++) { const o = (j + 1) % m; c.tri(was[j], was[o], now[o]); c.tri(was[j], now[o], now[j]); } was = now; }
    const top = c.v(x, y, h, 0, 0, 1); for (let j = 0; j < m; j++) c.tri(top, was[j], was[(j + 1) % m]);
  }
  return n < 13 ? { color: on.geo(), rim: off.geo() } : { color: on.geo() };
}

export function sculpt(pool) {
  for (let n = 1; n < 14; n++) pool.model('pt pips ' + n, pips(n, 12), pips(n, 6));
  pool.model('pt card', card(6), card(2));
  pool.model('mj tile', tile(6), tile(2));
}
