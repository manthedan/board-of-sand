// Sculptor D: the tablet of "The word" with its keys of bone and the seal that is rolled over every try, and the stones of "Kin" with the cords that tie them.
// Everything here is cut at load from outlines and profiles. Units: 1 = one cell (or one board), z up, front is -y.
import * as THREE from 'three';
import { workshop } from './place.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, atan2, PI } = Math, hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z);      // Math.hypot takes ten times as long
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) {
      v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]);
    }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g;
  }
}
/** A rounded rectangle about (x, y), counterclockwise: [x, y, nx, ny] all the way round. w, h: half its sides. */
function box(w, h = w, r = .05, x = 0, y = 0, k = 4) {
  const o = []; for (let q = 0; q < 4; q++) for (let j = 0; j <= k; j++) { const a = (q - 1 + j / (k || 1)) * PI / 2, c = cos(a), s = sin(a); o.push([x + ((q === 0 || q === 1) ? w - r : r - w) + c * r, y + (q === 1 || q === 2 ? h - r : r - h) + s * r, c, s]); } return o;
}
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), s = sin(a); return [x + r * c, y + r * s, c, s]; });
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole, where the inset goes outward. A point of a path may have a fifth and a sixth number: where the inset takes it, if not along its normal. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null, wr = null;
  for (const r of rows) {
    const now = path.map(([x, y, nx, ny, ix = nx, iy = ny]) => c.v(x - dir * ix * r[0], y - dir * iy * r[0], r[1], dir * nx * r[2], dir * ny * r[2], r[3], r[4] ?? 1));
    if (was && abs(wr[0] - r[0]) + abs(wr[1] - r[1]) > 1e-6) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (path[i][0] === path[j][0] && path[i][1] === path[j][1]) continue; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } }
    was = now; wr = r;
  }
}
/** A flat floor inside a path, with holes left open. */
function floor(c, path, inset, z, holes = [], ao = 1) {
  const P = path.map(([x, y, nx, ny, ix = nx, iy = ny]) => new THREE.Vector2(x - ix * inset, y - iy * inset)), H = holes.map(([h, i]) => h.map(([x, y, nx, ny, ix = nx, iy = ny]) => new THREE.Vector2(x + ix * i, y + iy * i)).reverse());
  const k = c.a.length; for (const q of [P, ...H]) for (const p of q) c.v(p.x, p.y, z, 0, 0, 1, ao);
  for (const f of THREE.ShapeUtils.triangulateShape(P, H)) c.tri(k + f[0], k + f[1], k + f[2]);
}
/** Rows of a wall that ends in a rounded edge: from z0 up to z1, edge b. */
const edge = (z0, z1, b, k = 4, ao0 = .3) => { const o = [[0, z0, 1, 0, ao0], [0, z0 + (z1 - z0) * .4, 1, 0, .8]]; for (let i = 0; i <= k; i++) { const f = i / k * PI / 2; o.push([b * (1 - cos(f)), z1 - b + b * sin(f), cos(f), sin(f), 1]); } return o; };
/** A smooth sheet f(u, v) -> [x, y, z], seen from the side of u x v. If f takes long, ao is null: every point is asked for once, gives its own shade as a fourth number, and leans as its neighbours lie. */
function sheet(f, nu, nv, ao = () => 1) {
  const c = new Cut(), e = 2e-3, W = nv + 1, M = nv + 3, P = []; if (!ao) for (let j = -1; j <= nu + 1; j++) for (let i = -1; i <= nv + 1; i++) P.push(f(j / nu, i / nv));
  for (let j = 0; j <= nu; j++) for (let i = 0; i <= nv; i++) {
    const u = j / nu, v = i / nv, k = (j + 1) * M + i + 1, a = ao ? f(u + e, v) : P[k + M], b = ao ? f(u - e, v) : P[k - M], p = ao ? f(u, v + e) : P[k + 1], q = ao ? f(u, v - e) : P[k - 1], o = ao ? f(u, v) : P[k];
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = p[0] - q[0], vy = p[1] - q[1], vz = p[2] - q[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1;
    c.v(o[0], o[1], o[2], x / l, y / l, z / l, ao ? ao(u, v) : o[3]);
  }
  for (let j = 0; j < nu; j++) for (let i = 0; i < nv; i++) { const k = j * W + i; c.tri(k, k + W, k + W + 1); c.tri(k, k + W + 1, k + 1); }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new THREE.Vector3(s, s, s));

/* ---------- the word ---------- */
/** Where everything lies on the tablet, in thousandths: word.js has the same numbers. */
const LAY = { 5: { p: 110, x: 273, y: 42, lane: 219 }, 6: { p: 92, x: 316, y: 40, lane: 270 } };
const KEYS = [[9, 41, 676], [9, 41, 792], [8, 92, 908]];
/** One stroke of a reed in clay: a head of three slopes and a tail. It lies on the face of the stone, but its normals say that it is a pit. */
function wedge(c, x, y, z, a, h, l) {
  const C = cos(a), S = sin(a), at = (u, w) => [x + u * C - w * S, y + u * S + w * C], tri = (P, k) => { const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, [p, q] = P, ex = q[0] - p[0], ey = q[1] - p[1], L = hypot(ex, ey), s = (-ey * (mx - p[0]) + ex * (my - p[1])) > 0 ? 1 : -1, n = [-ey / L * s * .9, ex / L * s * .9, .44], i = P.map(([X, Y], j) => c.v(X, Y, z, ...n, j < 2 ? .85 : k)); s > 0 ? c.tri(...i) : c.tri(i[0], i[2], i[1]); };
  const A = at(0, h), B = at(0, -h), M = at(h * .42, 0), E = at(h * 1.05, h * .24), F = at(h * 1.05, -h * .24), G = at(l, 0), N = at(h * 1.05, 0);
  tri([A, B, M], .3); tri([A, E, M], .3); tri([F, B, M], .3); if (l > h * 1.2) { tri([E, G, N], .35); tri([G, F, N], .35); tri([E, N, M], .3); tri([N, F, M], .3); }
}
/** Lines of writing nobody can read any more, between ruled lines. */
function writing(c, x0, x1, rows, z, seed) {
  let a = seed; const f = () => { a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; };
  for (const [y0, y1] of rows) { const h = y1 - y0, m = (y0 + y1) / 2; let x = x0 + .004; while (x < x1 - .02) { const k = f(), w = h * (.3 + .26 * f()); if (x + w > x1) break;
    if (k < .4) { const n = 1 + (f() * 3 | 0); for (let i = 0; i < n; i++) wedge(c, x + w * (i + .6) / n, y1 - h * (.12 + .1 * f()), z, -PI / 2, h * .1, h * (.5 + .2 * f())); }
    else if (k < .75) { const n = 2 + (f() * 2 | 0); for (let i = 0; i < n; i++) wedge(c, x, y0 + h * (.2 + .6 * i / (n - 1)), z, .06 * (f() - .5), h * .085, w * .95); if (f() < .6) wedge(c, x + w * .72, y1 - h * .1, z, -PI / 2, h * .095, h * .72); }
    else { wedge(c, x + w * .3, m + h * .17, z, -.75, h * .13, h * .2); wedge(c, x + w * .3, m - h * .17, z, -.75, h * .13, h * .2); if (f() < .6) wedge(c, x + w * .75, y1 - h * .14, z, -PI / 2, h * .1, h * .6); } x += w + h * .1; } }
}
/** The tablet: one slab of stone with a hollow for every letter, one for every key, and the furrow in which the seal waits. */
function tablet(n) {
  const c = new Cut(), z = .02, e = .0018, L = LAY[n], X = x => (x - 500) / 1000, Y = y => (500 - y) / 1000, y1 = L.y + n * L.p, l0 = L.lane - 52, x1 = L.x + 5 * L.p;
  const flat = (x0, y0, x1, y1, hole) => floor(c, box((x1 - x0) / 2000, (y1 - y0) / 2000, 0, X((x0 + x1) / 2), Y((y0 + y1) / 2), 0), 0, z, hole ? [[hole, e]] : []);      // field by field: a slab with fifty holes is too much for one cut
  const hole = (path, deep) => { wall(c, path, [[0, deep, 1, 0, .25], [0, z * .5, 1, 0, .6], [0, z - e, 1, 0, .9], [e * .3, z - e * .3, .7, .7], [e, z, 0, 1]], -1); return path; };
  for (let r = 0; r < n; r++) for (let k = 0; k < 5; k++) { const x = L.x + k * L.p, y = L.y + r * L.p; flat(x, y, x + L.p, y + L.p, hole(box(L.p * .00047, L.p * .00047, .008, X(x + L.p / 2), Y(y + L.p / 2), 3), 0)); }
  const lane = box(.041, n * L.p * .0005 - .002, .03, X(L.lane), Y((L.y + y1) / 2), 4); flat(l0, L.y, L.x, y1, hole(lane, -.006)); floor(c, lane, 0, -.006, [], .6);
  flat(22, 22, 978, L.y); flat(22, L.y, l0, y1); flat(x1, L.y, 978, y1); flat(22, y1, 978, KEYS[0][2] - 58); flat(22, 966, 978, 978);
  for (const [m, x, y] of KEYS) { flat(22, y - 58, x, y + 58); flat(x + m * 102, y - 58, 978, y + 58); for (let k = 0; k < m; k++) flat(x + k * 102, y - 58, x + k * 102 + 102, y + 58, hole(box(.0488, .056, .012, X(x + 51 + k * 102), Y(y), 3), 0)); }
  const rows = Array.from({ length: n * 2 }, (_, i) => [Y(L.y + (i + 1) * L.p / 2 - 5), Y(L.y + i * L.p / 2 + 5)]); writing(c, X(44), X(l0 - 4), rows, z + .0006, 77); writing(c, X(x1 + 16), X(956), rows, z + .0006, 4242); return c;
}
/** A stone with a shallow bed on its top in which a board lies: w, h half its sides, up to z = 1 (the game says how tall it stands). */
function bedded(w, h, r, k = 5, deep = .93) {
  const c = new Cut(), out = box(w, h, r, 0, 0, k), inn = box(.41, .41, .045, 0, 0, k), b = .055;
  wall(c, out, [[-.004, 0, 1, 0, .25], [0, .3, 1, 0, .7], ...[0, 1, 2, 3, 4].map(i => { const f = i / 4 * PI / 2; return [b * (1 - cos(f)), 1 - .2 * (1 - sin(f)), cos(f), sin(f) * .6 + .05, 1]; })]);
  wall(c, inn, [[0, deep, 1, 0, .5], [0, .985, .8, .6, .9], [.012, 1, 0, 1, 1]], -1); floor(c, inn, 0, deep, [], .75); floor(c, out, b, 1, [[inn, .012]]); return c;      // the rim: from .422 to .445
}
/** A cord of two strands laid in a ring. */
const cord = (R, r, n, k = 18, nv = 8) => sheet((u, v) => { const a = u * TAU, b = v * TAU, q = r * (.82 + .24 * abs(cos((a * k + b * 1) / 2)) ** .6), d = R + q * cos(b); return [d * cos(a), d * sin(a), r * .8 + q * sin(b)]; }, n, nv, (u, v) => .45 + .55 * clamp(sin(v * TAU) * .8 + .6) * (.55 + .45 * abs(cos((u * TAU * k + v * TAU) / 2)) ** .5));
/** What is cut into the seal, unrolled: x along it from -1 to 1, a round it. How deep, 0 to 1. */
const PALM = [[.82, .36], [.68, .44], [.54, .38]], near = (n, a) => { const t = a / TAU * n; return (t - Math.round(t)) * TAU / n; };
function relief(x, a) {
  let d = 0; const put = q => { if (q < .03) d = max(d, 1 - ss(-.03, .03, q)); };
  for (const e of [-.86, .86]) put(abs(x - e) - .02);
  put(hypot(x - .7, near(12, a) * .55) - .052);                                    // beads along one edge
  put(abs(x + .7 + .05 * (abs(((a / TAU * 12) % 1 + 1) % 1 - .5) * 4 - 1)) - .022);      // and a wave along the other
  const p = near(3, a); { const y = x + .5, u = abs(p); put(max(u - .055, abs(y - .32) - .42)); if (u < .48 && y > 0) for (const [h, w] of PALM) put(max(abs(y - h - .1 * sin(clamp(u / w) * PI) + .16 * (u / w) ** 2) - .045 * (1 - u / w), -u, u - w)); }      // three palms
  const f = near(3, a - TAU / 6); { const r = hypot(f, x - .12), t = atan2(x - .12, f); put(r - .15 - .13 * cos(t * 4) ** 2); if (r < .09) d *= ss(.03, .08, r); put(max(abs(hypot(f, x + .38) - .15) - .035, x + .36)); }      // and between them the star of Ishtar over the moon
  return d;
}
function seal() {
  const R = .34, H = .5, c = sheet((u, v) => { const a = -v * TAU, x = (u * 2 - 1) * H * .96, d = relief(u * 2 - 1, a), r = R * (1 - .085 * d); return [x, r * cos(a), r * sin(a), 1 - .62 * d]; }, 46, 108, null);
  const cap = s => { const prof = [[.96, 1.0, .5], [.96, 1.07], [.985, 1.1], [1.05, 1.1], [1.075, 1.06], [1.075, .8], [1.05, .62], [1.1, .42], [1.16, .3], [1.17, .16], [1.14, 0]]; return sheet((u, v) => { const t = clamp(u, 0, 1) * (prof.length - 1), i = min(prof.length - 2, Math.floor(t)), f = t - i, a = -s * v * TAU, x = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, r = R * (prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f); return [s * x * H, r * cos(a), r * sin(a)]; }, 20, 26); };
  return { color: c.geo(), rim: cap(1).add(cap(-1)).geo() };
}

function theWord(pool) {
  const later = (name, f, low) => workshop.cut.set(name, () => pool.model(name, f(), low?.()));
  for (const n of [5, 6]) later('word tablet ' + n, () => tablet(n).geo());
  pool.model('word stone', bedded(.5, .5, .09).geo(), bedded(.5, .5, .09, 3).geo()); pool.model('word key', bedded(.5, .575, .12).geo(), bedded(.5, .575, .12, 3).geo());
  pool.model('word ring', cord(.41, .068, 180).geo(), cord(.41, .06, 28, 0, 4).geo());
  later('word seal', seal);
}

/* ---------- kin ---------- */
/** A round thing: [radius, height] from its foot to its top. */
const turned = (prof, n, nu = 24, ao) => sheet((u, v) => { const t = clamp(u) * (prof.length - 1), i = min(prof.length - 2, Math.floor(t)), f = t - i, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, a = -v * TAU; return [r * cos(a), r * sin(a), prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f]; }, nu, n, ao);
/** A rope along a path that runs mostly along x: at(u) -> [x, y, z], r(u) how thick. */
const rope = (at, r, nu, nv = 7) => sheet((u, v) => { const [x, y, z] = at(u), q = at(u + .004), dx = q[0] - x, dy = q[1] - y, l = hypot(dx, dy) || 1, a = -v * TAU, k = r(u); return [x - dy / l * cos(a) * k, y + dx / l * cos(a) * k, z + sin(a) * k]; }, nu, nv, (u, v) => .5 + .5 * clamp(.6 - sin(v * TAU)));
/** A label with hollow corners, [x, y, nx, ny] all the way round. Where a corner meets an edge there are two points, one for each side of the arris. */
function label(w, h, r, k = 4) {
  const o = []; for (let q = 0; q < 4; q++) { const X = q < 2 ? 1 : -1, Y = q === 1 || q === 2 ? 1 : -1, arc = []; for (let j = 0; j <= k; j++) { const a = (q + 2 - j / k) * PI / 2, c = cos(a), s = sin(a); arc.push([X * w + r * c, Y * h + r * s, -c, -s]); }
    for (const j of [0, k]) arc[j].push(X, Y); const side = p => (abs(p[2]) > .5 ? [p[0], p[1], 0, Y, X, Y] : [p[0], p[1], X, 0, X, Y]); o.push(side(arc[0]), ...arc, side(arc[k])); } return o;
}
/** The tray: a bed for each row, and below them sockets for the lamps between two cords let into the stone. kin.js has the same numbers. */
function tray() {
  const c = new Cut(), z = .02, e = .002, X = x => (x - 500) / 1000, Y = y => (500 - y) / 1000, lamps = [374, 458, 542, 626];
  const flat = (x0, y0, x1, y1, path, deep) => { floor(c, box((x1 - x0) / 2000, (y1 - y0) / 2000, 0, X((x0 + x1) / 2), Y((y0 + y1) / 2), 0), 0, z, path ? [[path, e]] : []); if (path) { wall(c, path, [[0, deep, 1, 0, .25], [0, z * .6, 1, 0, .6], [0, z - e, 1, 0, .9], [e * .3, z - e * .3, .7, .7], [e, z, 0, 1]], -1); floor(c, path, 0, deep, [], .7); } };
  flat(22, 22, 978, 30); for (let r = 0; r < 4; r++) { const y = 30 + r * 219; flat(22, y, 978, y + 219, box(.4735, .1068, .014, 0, Y(y + 109.5), 4), 0); } flat(22, 906, 332, 978); flat(668, 906, 978, 978);
  for (const x of lamps) flat(x - 42, 906, x + 42, 978, circle(.029, 20, X(x), Y(940)), .004);
  const r = new Cut(); for (const x of [190, 810]) for (const k of [0, 1]) r.add(rope(u => [X(x) + (u - .5) * .24, Y(940) + .0085 * sin(u * TAU * 4 + k * PI), z + .004 + .005 * cos(u * TAU * 4 + k * PI)], u => .0058 * min(1, 12 * u + .3, 12 * (1 - u) + .3), 72, 6));
  return { color: c.geo(), rim: r.geo() };
}
/** How deep the shafts in the stones are, of their height: kin.js has the same number. */
const BED = .22;
/** One stone of a found family: straight where it meets the next. */
function joint(side, k = 5) {
  const w = .5593, h = .5, r = .05, path = []; for (const [x, y, nx, ny] of box(w, h, r, 0, 0, k)) path.push(side === 'l' && x > 0 || side === 'r' && x < 0 || side === 'm' ? [Math.sign(x) * w, Math.sign(y) * h, Math.sign(nx) || Math.sign(x), Math.sign(ny) || Math.sign(y)] : [x, y, nx, ny]);
  const P = path.filter((p, i) => { const q = path[(i + 1) % path.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }).map(p => { const l = hypot(p[2], p[3]); return [p[0], p[1], p[2] / l, p[3] / l]; }), c = new Cut(), b = .009, inn = box(.41, .41, .045, 0, 0, k);
  wall(c, P, [[0, 0, 1, 0, .3], [0, .9, 1, 0, .8], [b * .3, .97, .7, .7], [b, 1, 0, 1]]); wall(c, inn, [[0, BED, 1, 0, .4], [0, 1, 1, 0, .9]], -1); floor(c, inn, 0, BED, [], .6); floor(c, P, b, 1, [[inn, 0]]); return c;
}
/** The label on a stone: a card with a narrow frame. */
function plaque(k = 4) {
  const c = new Cut(), f = new Cut(), out = label(.522, .2, .045, k), a = label(.49, .168, .045, k), z = .05;
  wall(f, out, [[0, 0, 1, 0, .4], [0, z * .7, 1, 0, .9], [.004, z * .93, .6, .8], [.012, z, 0, 1]]); floor(f, out, .012, z, [[a, .003]]); wall(f, a, [[0, z * .5, 1, 0, .5], [0, z * .9, .8, .5, .9], [.003, z, 0, 1]], -1); floor(c, a, 0, z * .72, [], .95); return { color: c.geo(), rim: f.geo() };
}
/** Two stones tied: a peg in each, and a cord of two strands between them with a knot in the middle. */
function bond(low) {
  const c = new Cut(), p = new Cut(), n = low ? 14 : 60, m = low ? 4 : 8, L = .34; for (const k of [0, 1]) c.add(rope(u => { const e = sin(clamp(u) * PI) ** .5; return [(u * 2 - 1) * L, .075 * e * sin(u * TAU * 1.5 + k * PI) * (1 - .55 * Math.exp(-(((u - .5) * 9) ** 2))), .075 + .05 * e * cos(u * TAU * 1.5 + k * PI)]; }, () => .042, n, m));
  for (const x of [-.045, .045]) { const q = low ? sheet((u, v) => ring(u, v, x), 8, 4) : sheet((u, v) => ring(u, v, x), 20, 8); c.add(q); }
  for (const x of [-L, L]) p.add(turned([[.1, -.2], [.1, .03], [.085, .06], [.055, .075], [.05, .13], [.075, .15], [.078, .175], [.05, .2], [.001, .205]], low ? 7 : 18, low ? 8 : 24), T(x)); return { color: c.geo(), rim: p.geo() };
}
/** One turn of the cord round the knot. */
const ring = (u, v, x) => { const a = u * TAU, b = v * TAU, R = .085 + .034 * cos(b); return [x + .034 * sin(b), R * cos(a), .09 + R * sin(a) * .9]; };
function kin(pool) {
  const later = (name, f, low) => workshop.cut.set(name, () => pool.model(name, f(), low?.()));
  later('kin tray', tray); pool.model('kin stone', bedded(.538, .5, .06, 5, BED).geo(), bedded(.538, .5, .06, 2, BED).geo()); for (const q of 'lmr') later('kin row ' + q, () => joint(q).geo(), () => joint(q, 2).geo());
  pool.model('kin plaque', plaque(), plaque(1)); later('kin band', () => { const c = new Cut(), p = [[.5593, -.214, 0, -1], [.5593, .214, 0, 1], [-.5593, .214, 0, 1], [-.5593, -.214, 0, -1]]; wall(c, p, [[0, -.03, 1, 0, .5], [0, .03, .8, .6], [.006, .038, 0, 1]]); floor(c, p, .006, .038); return c.geo(); });
  later('kin tie', () => bond(false), () => bond(true));
  later('kin lamp', () => turned([[.3, 0], [.32, .06], [.46, .2], [.5, .34], [.47, .38], [.42, .34], [.36, .22], [.2, .16], [.001, .15]], 28, 32, u => (u > .62 ? .45 : 1)).geo()); later('kin flame', () => turned([[.001, 0], [.13, .03], [.22, .14], [.24, .3], [.19, .5], [.11, .76], [.05, 1.02], [.001, 1.25]], 16, 21).geo());
}

export function sculpt(pool) { theWord(pool); kin(pool); }
