// Sculptor K: the stone table of Billiards with its six bronze mouths, its rod and its balls; the table of Pinball.
// Everything is cut at load from outlines and profiles, z up, front is -y. The two tables are one unit wide and one unit deep, with the middle of the board at 0, 0.
import * as THREE from 'three';
import { M, mix, clamp, lerp, ss } from '../lib.js';
import { CUSHIONS, HOLES, SHELF as HIGH, L, E, T, D, R } from '../games/billiards.js';
import { BR, EDGE, HIGH as ROOF, BOW, REACH, ROOT, TIP, GUIDES, RAIL, LEDGE, SLING, DRUMS, POST } from '../games/pinball.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2, acos } = Math;

/* ---------- the chisel (as in models-i.js) ---------- */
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
/** A polygon, counterclockwise, with its corners rounded: [x, y, nx, ny] all the way round. */
function round(poly, r0, step = .32) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]), u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la], w = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb], cr = u[0] * w[1] - u[1] * w[0], ang = atan2(abs(cr), u[0] * w[0] + u[1] * w[1]), n0 = [u[1], -u[0]];
    if (ang < 1e-3) { out.push([...p, ...n0]); continue; }
    const sg = cr > 0 ? 1 : -1, tn = Math.tan(ang / 2), t = min(r0 * tn, la * .499, lb * .499), r = t / tn, s = [p[0] - u[0] * t, p[1] - u[1] * t], o = [s[0] - sg * n0[0] * r, s[1] - sg * n0[1] * r], k = max(1, Math.ceil(ang / step));
    for (let j = 0; j <= k; j++) { const h = sg * ang * j / k, c = cos(h), q = sin(h), m = [n0[0] * c - n0[1] * q, n0[0] * q + n0[1] * c]; out.push([o[0] + sg * m[0] * r, o[1] + sg * m[1] * r, ...m]); }
  }
  return out;
}
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => { const t = TAU * i / n, c = cos(t), s = sin(t); return [x + r * c, y + r * s, c, s]; });
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null, wr = null;
  for (const r of rows) {
    const now = path.map(([x, y, nx, ny]) => c.v(x - dir * nx * r[0], y - dir * ny * r[0], r[1], dir * nx * r[2], dir * ny * r[2], r[3], r[4]));
    if (was && (abs(wr[0] - r[0]) + abs(wr[1] - r[1]) > 1e-6)) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } }
    was = now; wr = r;
  }
}
function floor(c, path, inset, z, holes = [], ao = 1) {
  const P = path.map(([x, y, nx, ny]) => new THREE.Vector2(x - nx * inset, y - ny * inset)), H = holes.map(([h, i]) => h.map(([x, y, nx, ny]) => new THREE.Vector2(x + nx * i, y + ny * i)).reverse()), k = c.a.length;
  for (const q of [P, ...H]) for (const p of q) c.v(p.x, p.y, z, 0, 0, 1, ao); for (const f of THREE.ShapeUtils.triangulateShape(P, H)) c.tri(k + f[0], k + f[1], k + f[2]);
}
/** Rows of a wall that ends in a rounded edge: from z0 up to z1, edge b. */
const edge = (z0, z1, b, k = 3, ao0 = .3) => { const o = [[0, z0, 1, 0, ao0], [0, z0 + (z1 - z0) * .3, 1, 0, .78]]; for (let i = 0; i <= k; i++) { const f = i / k * PI / 2; o.push([b * (1 - cos(f)), z1 - b + b * sin(f), cos(f), sin(f), 1]); } return o; };
function slab(path, z0, z1, b, k = 3, holes = [], ao0 = .3) { const c = new Cut(); wall(c, path, edge(z0, z1, b, k, ao0)); floor(c, path, b, z1, holes); return c; }
/** A bead laid round a path: half a round rod, r thick, its middle d inside the path. */
function bead(path, d, r, z, k = 4, c = new Cut()) { const rows = []; for (let i = 0; i <= k; i++) { const f = i / k * PI; rows.push([d - r * cos(f), z + r * sin(f) * .8, cos(f), sin(f), i === 0 || i === k ? .45 : 1]); } wall(c, path, rows); return c; }
/** A thin flat band of metal let into the stone along an open line of points. */
function strip(c, P, w, z, ao = 1) { let was = null; P.forEach(([x, y], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, now = [c.v(x + nx, y + ny, z, 0, 0, 1, ao), c.v(x - nx, y - ny, z, 0, 0, 1, ao)]; if (was) { c.tri(was[0], was[1], now[1]); c.tri(was[0], now[1], now[0]); } was = now; }); }
const ringed = (c, r, w, z, n = 64, x = 0, y = 0, ao = 1) => strip(c, Array.from({ length: n + 1 }, (_, i) => [x + r * cos(TAU * i / n), y + r * sin(TAU * i / n)]), w, z, ao);
/** Through a profile of [r, z, ao], round and round. Corners sharper than about forty degrees stay sharp. shape(angle, r): how far from round. */
function lathe(prof, seg, c = new Cut(), from = 0, to = TAU) {
  const n = prof.length, dir = [], open = to - from < TAU - 1e-6, S = open ? seg + 1 : seg; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < S; s++) { const t = from + (to - from) * s / seg, C = cos(t), D = sin(t); now.push(c.v(r[0] * C, r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % S; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
/** A zone of a ball, from one angle off the pole to another, r from the middle. */
const zone = (r, a, b, k, seg, c) => lathe(Array.from({ length: k + 1 }, (_, i) => { const t = lerp(b, a, i / k); return [max(0, r * sin(t)), r * cos(t)]; }), seg, c);
const turned = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
const pool3 = (pool, name, parts, low) => { const geo = o => Object.fromEntries(Object.entries(o).filter(([, c]) => c.a.length).map(([k, c]) => [k, c.geo()])); pool.model(name, geo(parts), low && geo(low)); };

const BRASS = mix(M.gold, M.shell, .3), BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), SLATE = '#133d2b', BLACK = '#0c0a09';
const X = x => (x - 500) / 1000, Y = y => (500 - y) / 1000;

/* ---------- billiards ---------- */
const SHELF = HIGH / 1000, TOP = .058, BACK = 26, WIDE = [56, 48], OPEN = [50, 43];      // how high the frame stands over the slate; how deep the cushions are; the bays round the mouths and the mouths themselves: in the corners, in the middle
/** The opening of the frame: a square with six bays for the mouths. grow: so much wider. */
function field(grow = 0, step = .16) {
  const x0 = L - BACK - grow, x1 = E + BACK + grow, y0 = T - BACK - grow, y1 = D + BACK + grow, out = [];
  for (const i of [3, 4, 5, 2, 1, 0]) {
    const [hx, hy] = HOLES[i], mid = i % 3 === 1, r = WIDE[mid ? 1 : 0] + grow, low = i > 2, b = (mid ? low ? 1.5 : .5 : low ? i === 3 ? 1.25 : 1.75 : i === 2 ? .25 : .75) * PI, d = mid ? abs(low ? y1 - hy : hy - y0) : hx < 500 ? hx - x0 : x1 - hx, h = mid ? acos(d / r) : PI / 4 + acos(d / r), n = Math.ceil(2 * h / step);
    const nx = mid ? 0 : hx < 500 ? -1 : 1, ny = low ? -1 : 1, first = mid ? [0, ny] : i === 3 || i === 2 ? [nx, 0] : [0, ny], last = mid ? [0, ny] : i === 3 || i === 2 ? [0, ny] : [nx, 0];
    for (let k = 0; k <= n; k++) { const t = b - h + 2 * h * k / n, c = cos(t), s = sin(t), p = [X(hx) + r / 1000 * c, Y(hy) + r / 1000 * s]; if (!k) out.push([...p, ...first]); out.push([...p, c, s]); if (k === n) out.push([...p, ...last]); }
  }
  return out;
}
function table(low) {
  const step = low ? .5 : .14, out = round([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], .02, .5), bay = field(0, step), shelf = round([[X(22), Y(121)], [X(978), Y(121)], [X(978), Y(23)], [X(22), Y(23)]], .0485, low ? .8 : .25), f = new Cut(), b = .003;
  wall(f, out, edge(-.02, TOP, .004, low ? 1 : 3, .5)); floor(f, out, .004, TOP, [[bay, b], [shelf, b]]);
  const inside = (p, z0) => wall(f, p, [[0, z0, 1, 0, .35], [0, TOP - .02, 1, 0, .8], [0, TOP - b, 1, 0, 1], [-b * .3, TOP - b * .3, .7, .7, 1], [-b, TOP, 0, 1, 1]], -1); inside(bay, -.01); inside(shelf, 0);
  const bed = new Cut(), holes = HOLES.map(([x, y], i) => [circle(OPEN[i % 3 === 1 ? 1 : 0] / 1000, low ? 12 : 36, X(x), Y(y)), 0]); floor(bed, bay, -.001, 0, holes);
  const chute = circle(.047, low ? 10 : 28, X(72), Y(72)); floor(bed, shelf, -.001, SHELF, [[chute, 0]], .8); wall(bed, chute, [[0, -.02, 1, 0, .05], [0, SHELF, 1, 0, .7]], -1); const pit = new Cut(); floor(pit, chute, -.001, -.015, [], .05);
  const metal = new Cut(), shell = new Cut(), lapis = new Cut(), red = new Cut(), star = new Cut();
  bead(field(5, step), 0, .0021, TOP, low ? 2 : 4, metal); bead(round([[X(18), Y(125)], [X(982), Y(125)], [X(982), Y(19)], [X(18), Y(19)]], .0525, low ? .8 : .25), 0, .0021, TOP, low ? 2 : 4, metal);
  if (!low) {
    // along the sides a band of small triangles, shell and lapis and red stone, as on the box of the game of Ur
    const band = (ax, ay, bx, by, w, n) => { const lx = (bx - ax) / n, ly = (by - ay) / n, l = hypot(lx, ly), nx = -ly / l * w, ny = lx / l * w, z = TOP + .0004, at = (k, s) => [X(ax + lx * k + nx * s), Y(ay + ly * k + ny * s), z], up = (c, P) => { const [a, b, d] = P; c.facet((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0 ? P : [a, d, b]); };
      for (let k = 0; k < n; k++) { const e = .06; up(shell, [at(k + e, -1 + e), at(k + 1 - e, -1 + e), at(k + .5, 1 - 2.6 * e)]); if (k < n - 1) up(k % 2 ? lapis : red, [at(k + .5 + e, 1 - e), at(k + 1.5 - e, 1 - e), at(k + 1, -1 + 2.6 * e)]); } for (const s of [-1.35, 1.35]) strip(metal, [[ax, ay], [bx, by]].map(([x, y]) => [X(x + nx * s), Y(y + ny * s)]), .0009, z); };
    for (const x of [18.5, 981.5]) band(x, 276, x, 856, 7.5, 40);
    // on the slate the star of eight points inside its ring, let in with thin metal: a table for a king, and the lines help the eye
    const z = .0005, cx = 0, cy = Y(566); ringed(star, .128, .0011, z, 96, cx, cy); ringed(star, .119, .0006, z, 96, cx, cy); for (let i = 0; i < 8; i++) { const a = i * PI / 4, p = (t, r) => [cx + r * sin(t), cy + r * cos(t)], tip = p(a, .112), l = p(a - PI / 8, .044), r = p(a + PI / 8, .044); strip(star, [l, tip], .0009, z); strip(star, [tip, r], .0009, z); } ringed(star, .026, .0009, z, 40, cx, cy); ringed(star, .008, .0025, z, 20, cx, cy);
    for (const [x, y] of [[500, 800]]) { ringed(star, .010, .0008, z, 24, X(x), Y(y)); ringed(star, .003, .003, z, 10, X(x), Y(y)); } strip(star, [[X(L + 40), Y(800)], [X(482), Y(800)]], .0005, z); strip(star, [[X(518), Y(800)], [X(E - 40), Y(800)]], .0005, z);
  }
  return { color: f, [SLATE]: bed, [BLACK]: pit, [BRASS]: metal, [M.shell]: shell, [M.lapis]: lapis, [M.carnelian]: red, [mix(BRASS, SLATE, .35)]: star };
}
/** The cushions: polished red stone with a round nose, the cheeks beside the mouths cut slantwise. */
function rail(k, low) {
  const c = new Cut(), line = new Cut(), form = [[13, 0, .25], [3, .028, .6], [.6, .040, .9], [0, .046], [1.2, .051], [4, .0535], [BACK + 2, TOP - .003]].filter((_, i) => !low || [0, 3, 5, 6].includes(i));
  for (const P of CUSHIONS[k].P) {
    const [a, b, e, d] = P, l = hypot(e[0] - b[0], e[1] - b[1]), ux = (e[0] - b[0]) / l, uy = (e[1] - b[1]) / l, at = (t, z) => [lerp(b[0], a[0], t / 50), lerp(b[1], a[1], t / 50), lerp(e[0], d[0], t / 50), lerp(e[1], d[1], t / 50), z], rows = form.map(([t, z, o = 1]) => [...at(t, z), o]);
    const p = (r, s) => s ? [X(r[2]), Y(r[3]), r[4]] : [X(r[0]), Y(r[1]), r[4]], ccw = (X(e[0]) - X(b[0])) * (Y(a[1]) - Y(b[1])) - (Y(e[1]) - Y(b[1])) * (X(a[0]) - X(b[0])) > 0, put = (Q, o) => c.facet(ccw ? Q : Q.slice().reverse(), ccw ? o : o.slice().reverse());
    // the nose is round: the light has to run over it, so its normals are bent by hand
    const n = [X(b[0]) - X(a[0]) + X(e[0]) - X(d[0]), Y(b[1]) - Y(a[1]) + Y(e[1]) - Y(d[1])], m = hypot(...n), nx = n[0] / m, ny = n[1] / m, steep = low ? [-.3, .2, .95, 1] : [-.35, -.3, -.1, .25, .75, .97, 1];
    let was = null; rows.forEach((r, i) => { const s = steep[i], h = Math.sqrt(max(0, 1 - s * s)), A = p(r, 0), B = p(r, 1), now = [c.v(...A, nx * h, ny * h, s, r[5]), c.v(...B, nx * h, ny * h, s, r[5])]; if (was) for (const t of [[was[0], was[1], now[1]], [was[0], now[1], now[0]]]) ccw ? c.tri(...t) : c.tri(t[0], t[2], t[1]); was = now; });
    for (const s of [0, 1]) { const Q = rows.map(r => p(r, s)); Q.push([...p(rows.at(-1), s).slice(0, 2), 0]); (s ? ccw : !ccw) ? c.facet(Q.slice().reverse(), .8) : c.facet(Q, .8); }
    const r = at(17, TOP - .0036), q = [[X(r[0] + ux * 6), Y(r[1] + uy * 6)], [X(r[2] - ux * 6), Y(r[3] - uy * 6)]]; strip(line, ccw ? q : q.reverse(), .0011, TOP - .0034);
  }
  return { color: c, rim: line };
}
/** A mouth of bronze: a collar like the rays of the sun, open towards the table, and a throat that goes down into the dark. Unit: a hundred of the board. */
function mouth(mid, low) {
  const c = new Cut(), dark = new Cut(), o = OPEN[mid] / 100, w = WIDE[mid] / 100, h = mid ? acos(12 / 48) : PI / 4 + acos(25 / 56), n = low ? 14 : 72, z = TOP * 10, lip = mid ? .52 : .635;
  lathe([[o * .93, -.46, .02], [o * .97, -.25, .15], [o, -.05, .5], [o + .012, .004, .9]], low ? 14 : 40, c); c.i.reverse(); for (let i = 0; i < c.n.length; i++) c.n[i] = -c.n[i];
  dark.add(lathe([[o * .95, -.40, .1], [o * .6, -.47, .06], [0, -.49, .03]], 20));
  // the collar goes round the bay; every ray is a small round rib
  const prof = [[w - .004, -.02, .3], [w - .012, z * .5, .8], [w - .02, z - .02], [w - .012, z + .03], [w + .012, z + .055], [(w + lip) / 2, z + .045], [lip - .006, z + .02], [lip, z, .6]], S = n; let was = null;
  for (let s = 0; s <= S; s++) { const t = -h + 2 * h * s / S, rib = low ? 1 : .55 + .45 * abs(cos((t + h) / (2 * h) * PI * (mid ? 11 : 17))), now = prof.map(([r, q, a = 1], i) => { const f = i > 3 ? rib : 1; return c.v(r * cos(t), r * sin(t), i > 3 ? z + (q - z) * f : q, 0, 0, 1, a * (i > 3 ? .5 + .5 * rib : 1)); }); if (was) for (let i = 0; i + 1 < now.length; i++) { c.tri(was[i], was[i + 1], now[i + 1]); c.tri(was[i], now[i + 1], now[i]); } was = now; }
  const g = c.geo(), keep = g.attributes.normal.array.slice(), first = c.a.length - (S + 1) * prof.length; g.computeVertexNormals(); const N = g.attributes.normal.array; for (let i = 0; i < c.n.length; i++) c.n[i] = i < first * 3 ? keep[i] : N[i];
  if (!low) for (const s of [-1, 1]) c.add(lathe([[.052, 0, .5], [.05, .03], [.036, .055], [.012, .066], [0, .067]], 14), turned((w + .02) * cos(s * h * .985), (w + .02) * sin(s * h * .985), z));
  return { color: c, [mix(BRONZE, M.bitumen, .8)]: dark };
}
function billiards(pool) {
  pool3(pool, 'billiards table', table(), table(1)); for (const k of [0, 1, 2]) pool3(pool, 'billiards rail ' + k, rail(k), rail(k, 1));
  pool3(pool, 'billiards mouth', mouth(0), mouth(0, 1)); pool3(pool, 'billiards mid', mouth(1), mouth(1, 1));
  const cup = new Cut(); bead(circle(.40, 40), 0, .045, 0, 5, cup); for (let i = 0; i < 8; i++) { const a = i * PI / 4, p = (t, r, z) => [r * sin(t), r * cos(t), z]; cup.facet([p(a, .30, .004), p(a - .3, .15, .004), [0, 0, .03]], .8); cup.facet([p(a, .30, .004), [0, 0, .03], p(a + .3, .15, .004)], .9); }
  pool3(pool, 'billiards cup', { color: cup }); const ghost = bead(circle(.47, 56), 0, .022, 0, 4); pool3(pool, 'billiards ghost', { color: ghost });
  // a small lamp of clay and metal: a dish with a spout for the wick
  const lamp = lathe([[.24, 0, .4], [.30, .03, .7], [.44, .16], [.50, .30], [.50, .36], [.455, .37], [.40, .28, .6], [.25, .18, .35], [0, .16, .3]], 24); pool3(pool, 'billiards lamp', { color: lamp }, { color: lathe([[.30, 0, .5], [.5, .32], [.45, .36], [0, .16, .3]], 10) });
  // a ball: stone, cut flat on the crown for its board, with a rim of metal round it, a hoop below, and eyes let in all round, so that one sees it roll. It stands on 0, 0, 0
  const flat = Math.asin(.70), stone = zone(.5, flat, PI, 22, 40, new Cut()), rim = new Cut(), eye = new Cut(), pale = new Cut(), r = .5025, h = .5 * cos(flat); lathe([[.35, h - .004], [.334, h - .003], [0, h - .003]], 40, stone);
  rim.add(lathe([[.364, h - .014, .5], [.366, h - .002], [.357, h + .008], [.343, h + .008], [.335, h - .002, .5]], 44)); zone(r, 1.86, 1.93, 1, 48, rim); zone(r, 1.99, 2.02, 1, 48, rim);
  const star = (c, m, r0, n, a0) => { const one = new Cut(); for (let i = 0; i < n; i++) { const a = i * TAU / n, p = (t, q, up = 0) => { const s = sin(q); return [(r + up) * s * cos(t), (r + up) * s * sin(t), (r + up) * cos(q)]; }; one.facet([p(a, .001, .006), p(a - PI / n, r0 * .45), p(a, r0)], .8); one.facet([p(a, .001, .006), p(a, r0), p(a + PI / n, r0 * .45)]); } c.add(one, m); };
  for (let i = 0; i < 4; i++) { const m = turned(0, 0, 0, i * PI / 2, 1, 1.40); pale.add(zone(r, .115, .235, 2, 28, new Cut()), m); rim.add(zone(r, .235, .285, 1, 28, new Cut()), m); eye.add(zone(r, 0, .115, 2, 24, new Cut()), m); star(rim, turned(0, 0, 0, i * PI / 2 + PI / 4, 1, 1.40), .17, 8); } star(rim, turned(0, 0, 0, 0, 1, PI), .55, 8);
  const ball = {}; for (const [k, c] of [['color', stone], ['rim', rim], [M.shell, pale], [BLACK, eye]]) ball[k] = new Cut().add(c, turned(0, 0, .5)); pool3(pool, 'billiards ball', ball);
  // the rod: dark wood that grows thicker to the end, rings of metal and lapis, a tip of shell
  const lay = turned(0, 0, 0, 0, 1, -PI / 2), rod = new Cut(), hoop = new Cut(), blue = new Cut(), tip = new Cut(); rod.add(lathe([[.0135, .03], [.017, .4], [.024, .66], [.024, .70], [.027, .72], [.031, .96], [.026, 1], [0, 1.004]].map(p => p), 18), lay); hoop.add(lathe([[.0135, .012], [.0155, .02], [.0155, .05], [.0135, .056]], 18), lay); for (const y of [.655, .70, .93]) hoop.add(lathe([[.022, y - .004], [.0275 + (y > .9 ? .006 : 0), y], [.0275 + (y > .9 ? .006 : 0), y + .010], [.022, y + .014]], 18), lay); blue.add(lathe([[.0262, .665], [.0262, .70]], 18), lay); tip.add(lathe([[0, 0], [.008, .001], [.0125, .006], [.0135, .013]], 16), lay);
  pool3(pool, 'billiards rod', { color: rod, rim: hoop, [M.lapis]: blue, [M.shell]: tip });
}

/* ---------- pinball ---------- */
const WALLS = .034, DEEP = mix(M.lapis, M.bitumen, .37), SUN = [500, 628];
/** Points of the game, for either half of the table, counterclockwise. */
const half = (P, i) => { const o = P.map(([x, y]) => [X(i ? 1000 - x : x), Y(y)]); let a = 0; o.forEach(([x, y], k) => { const [u, v] = o[(k + 1) % o.length]; a += x * v - u * y; }); return a < 0 ? o.reverse() : o; };
/** A wall between two points with round ends. */
function rod(c, [ax, ay], [bx, by], r, z = WALLS, i = 0, b = .0035) { const [p, q] = [[ax, ay], [bx, by]].map(([x, y]) => [X(i ? 1000 - x : x), Y(y)]), t = atan2(q[1] - p[1], q[0] - p[0]), n = 7, path = []; r /= 1000; for (let k = 0; k <= n; k++) { const a = t - PI / 2 + PI * k / n; path.push([q[0] + r * cos(a), q[1] + r * sin(a), cos(a), sin(a)]); } for (let k = 0; k <= n; k++) { const a = t + PI / 2 + PI * k / n; path.push([p[0] + r * cos(a), p[1] + r * sin(a), cos(a), sin(a)]); } c.add(slab(path, -.002, z, min(b, r * .8), 3)); }
/** A star let into the ground, with a ridge on every ray. */
function star(c, x, y, r, n, z, h = .0022, in_ = .42) { for (let i = 0; i < n; i++) { const a = i * TAU / n, p = (t, q, u) => [x + q * sin(t), y + q * cos(t), z + u]; c.facet([p(a, r, 0), p(a - PI / n, r * in_, 0), [x, y, z + h]], .85); c.facet([p(a, r, 0), [x, y, z + h], p(a + PI / n, r * in_, 0)]); } }
/** The head of the bull of heaven, as on the lyre of Ur: gold, with a beard of blue stone. In thousandths, from the middle of its ring. */
function bull(gold, blue, pale, black) {
  const at = P => P.map(([x, y]) => [X(SUN[0]) + x / 1000, Y(SUN[1]) + y / 1000]), both = P => [at(P), at(P.map(([x, y]) => [-x, y]).reverse())], lay = (c, P, r, z, b = .0016) => c.add(slab(round(P, r / 1000, .4), 0, z, b, 2, [], .5));
  for (const P of both([[24, 32], [42, 36], [56, 52], [58, 74], [47, 97], [47, 74], [39, 58], [26, 50], [10, 47]])) lay(gold, P, 3, .0050); for (const P of both([[20, 28], [34, 27], [50, 18], [42, 9], [20, 15]])) lay(gold, P, 3, .0044); for (const P of both([[21, 24], [35, 21], [42, 16], [21, 17]])) lay(blue, P, 1, .0050, .0006);
  lay(blue, at([[-13, -26], [-17, -52], [-12, -78], [0, -95], [12, -78], [17, -52], [13, -26]]), 5, .0040); lay(gold, at([[-24, 34], [-22, 8], [-14, -20], [-13, -36], [-7, -46], [7, -46], [13, -36], [14, -20], [22, 8], [24, 34], [12, 47], [-12, 47]]), 5, .0064, .0028);
  for (const [x, y] of [[-12, 40], [0, 43], [12, 40], [-6, 33], [6, 33], [0, 24]]) blue.add(lathe([[.0052, .0058], [.004, .0078], [0, .0086]], 10), turned(X(SUN[0]) + x / 1000, Y(SUN[1]) + y / 1000)); for (const s of [-1, 1]) { const e = turned(X(SUN[0]) + s * .0125, Y(SUN[1]) + .010, 0, s * -.35, [1.5, 1, 1]); pale.add(lathe([[.0046, .0060], [.004, .0080], [0, .0084]], 14), e); black.add(lathe([[.0022, .0082], [.0016, .0092], [0, .0094]], 10), e); black.add(lathe([[.0021, .0062], [0, .0068]], 8), turned(X(SUN[0]) + s * .006, Y(SUN[1]) - .037)); }
  for (const x of [-8, -2.7, 2.7, 8]) strip(gold, Array.from({ length: 9 }, (_, i) => { const u = i / 8; return [X(SUN[0]) + (x * (1 - u * .55) + 1.3 * sin(u * 16)) / 1000, Y(SUN[1]) + (-49 - u * 34) / 1000]; }), .0008, .0044); star(gold, X(SUN[0]), Y(SUN[1]) + .076, .021, 8, .0004, .005);
}
function board(low) {
  const st = low ? .5 : .12, out = round([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], .02, .5), top = .042, x0 = X(EDGE), x1 = -x0, y1 = Y(ROOF), y0 = Y(984), bow = BOW / 1000, n = low ? 6 : 20, hole = [];
  for (const [cx, cy, r, a] of [[x1 - .012, y0 + .012, .012, -PI / 2], [x1 - bow, y1 - bow, bow, 0], [x0 + bow, y1 - bow, bow, PI / 2], [x0 + .012, y0 + .012, .012, PI]]) { const m = r > .1 ? n : 4; for (let k = 0; k <= m; k++) { const t = a + k / m * PI / 2, c = cos(t), s = sin(t); hole.push([cx + r * c, cy + r * s, c, s]); } }
  const f = new Cut(), b = .004; wall(f, out, edge(-.02, top, .006, low ? 1 : 3, .5)); floor(f, out, .006, top, [[hole, b]]); wall(f, hole, [[0, -.002, 1, 0, .35], [0, top - .012, 1, 0, .85], [0, top - b, 1, 0], [-b * .3, top - b * .3, .7, .7], [-b, top, 0, 1]], -1);
  const bed = new Cut(); floor(bed, hole, 0, 0); const rail = new Cut(), gold = new Cut(), blue = new Cut(), pale = new Cut(), black = new Cut(), red = new Cut(), fine = new Cut();
  bead(hole, -.012, .0022, top, low ? 2 : 4, rail); for (const [ax, ay, bx, by, r] of GUIDES) rod(rail, [ax, ay], [bx, by], r);
  for (const i of [0, 1]) { rod(rail, [91, 262], [91, 990], 5, WALLS, i); rod(rail, RAIL[0], RAIL[1], 5, WALLS, i); rod(rail, RAIL[1], RAIL[2], 5, WALLS, i); f.add(slab(round(half([[88, 505], ...LEDGE.slice(1, 2).map(([x, y]) => [x + 1, y]), [88, 552]], i), .004), 0, WALLS, .004)); } rod(rail, [EDGE, 236], [91, 262], 5);
  // the plate at the foot, under which a lost ball goes: a low arch, with the band of triangles from the box of the game of Ur
  const plate = [[.404, -.5], ...Array.from({ length: 13 }, (_, k) => { const u = 1 - k / 6; return [u * .404, Y(950 + 14 * (1 - u * u))]; }), [-.404, -.5]], P = round(plate, .002); f.add(slab(P, .037, .046, .003)); rail.add(bead(P, .005, .0016, .046));
  if (!low) {
    const z = .0465, up = (c, Q) => { const [p, q, r] = Q; c.facet((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0 ? Q : [p, r, q]); }, w = .0094, m = 40, tri = (k, s, e) => [-.38 + (k + e) * .76 / m, -.4835 + s * w, z]; for (let k = 0; k < m; k++) { up(pale, [tri(k, -.9, .06), tri(k, -.9, .94), tri(k, .8, .5)]); if (k < m - 1) up(k % 2 ? blue : red, [tri(k, .9, .56), tri(k, .9, 1.44), tri(k, -.8, 1)]); }
    const lace = (at, n, l) => { for (let k = 0; k < n; k++) { const u = (k + .5) * l / n - l / 2, h = l / n / 2, q = .0072, p = (a, b) => [...at(u + a * h, b * q), top + .0005]; up(pale, [p(-.86, 0), p(0, -.9), p(0, .9)]); up(pale, [p(.86, 0), p(0, .9), p(0, -.9)]); for (const s of [-1, 1]) up((k + (s > 0)) % 2 ? blue : gold, [p(.14, s), p(1, s * .1), p(1.86, s)]); } };
    lace((u, w) => [-.481 + w, u - .03], 34, .90); lace((u, w) => [.481 + w, u - .03], 34, .90); lace((u, w) => [u, .482 + w], 32, .84);
    for (const s of [-1, 1]) { const x = s * .449, y = .453; ringed(rail, .0315, .0022, top, 40, x, y); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, o = turned(x + .0195 * sin(a), y + .0195 * cos(a), 0, -a, [.0042, .0088, 1]); (i % 2 ? red : pale).add(lathe([[1, top, .8], [.7, top + .0016], [0, top + .0022]], 10), o); } gold.add(lathe([[.0085, top, .6], [.0065, top + .003], [0, top + .0042]], 16), turned(x, y)); }
    // the ground: a night sky with its signs, a ring of twelve, and in it the bull
    const cx = X(SUN[0]), cy = Y(SUN[1]), g = .0006; ringed(fine, .118, .0012, g, 90, cx, cy); ringed(fine, .108, .0006, g, 90, cx, cy); for (let i = 0; i < 12; i++) { const a = (i + .5) * PI / 6; star(gold, cx + .126 * sin(a) * 1.02, cy + .126 * cos(a) * 1.02, .0095, i % 3 ? 4 : 8, .0004, .003); } bull(gold, blue, pale, black);
    for (const [x, y] of DRUMS) for (let i = 0; i < 24; i++) { const a = i * TAU / 24, r = i % 2 ? .066 : .078, p = (t, q) => [X(x) + q * sin(t), Y(y) + q * cos(t), g]; (i % 2 ? pale : gold).facet([p(a + .07, .051), p(a, r), p(a - .07, .051)], .8); }
    const sky = [[[214, 300], [262, 392], [236, 470], [286, 540], [330, 612]], [[262, 392], [330, 452], [392, 424]], [[446, 214], [500, 262], [474, 330], [540, 372]], [[330, 230], [282, 214], [240, 150], [180, 190]], [[352, 700], [392, 760], [364, 812]]]; for (const s of [0, 1]) for (const [k, L] of sky.entries()) { if (s && k === 2) continue; const Q = L.map(([x, y]) => [X(s ? 1000 - x : x), Y(y)]); strip(fine, Q, .0005, g, .8); Q.forEach(([x, y], i) => star(i % 2 ? pale : gold, x, y, [.0085, .006, .0072][(i + k) % 3], 4, .0005, .002, .3)); }
    for (const i of [0, 1]) for (const x of [119, 178]) for (let k = 0; k < 3; k++) { const p = half([[x - 7, 690 + k * 20], [x, 700 + k * 20], [x + 7, 690 + k * 20], [x, 696 + k * 20]], i).map(q => [...q, g]); up(x < 150 ? red : pale, [p[0], p[1], p[3]]); up(x < 150 ? red : pale, [p[1], p[2], p[3]]); }
    for (let k = 0; k < 6; k++) up(gold, [[X(925), Y(830 - k * 84), g], [X(945), Y(830 - k * 84), g], [X(935), Y(806 - k * 84), g]]);
  }
  return { color: f, rim: rail, [DEEP]: bed, [M.gold]: gold, [M.turquoise]: blue, [M.shell]: pale, [BLACK]: black, [M.carnelian]: red, [BRASS]: fine };
}
/** The slings over the paws: a wedge of red stone in a frame of metal. */
function sling(i) { const P = half(SLING.map(([x, y]) => [x, y]), i), c = new Cut(), m = new Cut(), path = round(P, .001).map(p => [p[0] + p[2] * .006, p[1] + p[3] * .006, p[2], p[3]]), full = []; for (let k = 0; k < path.length; k++) { const p = path[k], q = path[(k + 1) % path.length]; full.push(p); } c.add(slab(full, 0, WALLS - .003, .003)); bead(full, .0032, .0034, WALLS - .004, 5, m); const g = full.reduce((a, p) => [a[0] + p[0] / full.length, a[1] + p[1] / full.length], [0, 0]); star(m, g[0], g[1], .017, 8, WALLS - .003, .004); return { color: c, rim: m }; }
/** A lion's paw of bronze. Its outline is exactly what the ball feels; on its back the cuff with a red stone, the lines of the fur, the four toes and their claws. Unit: a hundred of the board. */
function paw(i) {
  const l = REACH / 100, a = ROOT / 100, b = TIP / 100, s = Math.asin((a - b) / l), path = [], n = 12, c = new Cut(), m = new Cut(), gem = new Cut(), claw = new Cut(), o = i ? -1 : 1; for (let k = 0; k <= n; k++) { const t = -(PI / 2 - s) + k / n * (PI - 2 * s); path.push([l + b * cos(t), b * sin(t), cos(t), sin(t)]); } for (let k = 0; k <= n; k++) { const t = PI / 2 - s + k / n * (PI + 2 * s); path.push([a * cos(t), a * sin(t), cos(t), sin(t)]); }
  const h = .34; wall(c, path, [[0, .02, 1, 0, .3], [0, .16, 1, 0, .9], [.004, .24, .95, .3], [.018, .295, .7, .7], [.045, .325, .35, .94], [.075, h, 0, 1]]); floor(c, path, .075, h); const z = .335;
  for (const [x, w] of [[.235, .150], [.30, .147]]) m.add(lathe([[.013, 0, .5], [.010, .012], [0, .016]], 6), turned(x, 0, z).multiply(new THREE.Matrix4().makeScale(1, 1, 1))); 
  for (const x of [.20, .33]) { const r = (a - .045) - x * .035; strip(m, [[x, -r], [x, r]], .014, h + .002); } gem.add(lathe([[.075, 0, .5], [.07, .03], [.045, .055], [0, .066]], 20), turned(0, 0, h - .01)); m.add(bead(circle(.088, 24), 0, .016, 0, 4), turned(0, 0, h - .004));
  for (let k = 0; k < 5; k++) for (const u of [-1, 1]) { const x = .42 + k * .13; strip(m, [[x, u * .012], [x + .05, u * .035], [x + .055, u * .058]], .005, h + .0015); }
  for (let k = 0; k < 4; k++) { const q = k - 1.5, y = q * .066, x = l + .035 - abs(q) * .030; c.add(lathe([[.030, -.03, .4], [.040, 0, .8], [.036, .026], [.022, .044], [0, .050]], 12), turned(x - .035, y, h - .03, q * .16, [2.1, .92, 1])); claw.add(lathe([[.013, 0, .6], [.010, .016], [0, .022]], 8), turned(x + .036, y * 1.06, h - .02, q * .16, [2, 1, 1])); }
  const put = q => { const g = new Cut().add(q); if (o < 0) { for (let k = 0; k < g.p.length; k += 3) { g.p[k] = -g.p[k]; g.n[k] = -g.n[k]; } for (let k = 0; k < g.i.length; k += 3) [g.i[k], g.i[k + 1]] = [g.i[k + 1], g.i[k]]; } return g; }; return { color: put(c), rim: put(m), [M.carnelian]: put(gem), [M.shell]: put(claw) };
}
/* The ball: bronze, pierced like the ball of a censer, and a coal in it that never goes out. How bright and how far it has turned about its own axis come in one number: the whole part, in five hundredths of a turn, and the rest. */
const BALL_V = /* glsl */`attribute vec4 iR0, iR1, iR2, iCol, iFx; uniform vec3 uEye, uKey; varying vec3 vW, vP, vN, vE; varying vec4 vFx;
void main() { vec4 p = vec4(position, 1.); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vec3 x = vec3(iR0.x, iR1.x, iR2.x), y = vec3(iR0.y, iR1.y, iR2.y), z = vec3(iR0.z, iR1.z, iR2.z), e = uEye - vec3(iR0.w, iR1.w, iR2.w); float q = dot(x, x);
  vP = position; vN = normalize(x * normal.x + y * normal.y + z * normal.z); vE = vec3(dot(e, x), dot(e, y), dot(e, z)) / q; vFx = iFx; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const BALL_F = /* glsl */`uniform vec3 uEye, uKey; uniform float uClear, uTime; varying vec3 vW, vP, vN, vE; varying vec4 vFx;
float seen() { float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, vW.z) * (1. - vFx.w) * uClear; cut = max(cut, 1. - smoothstep(.12, .42, distance(vW, uEye))); return 1. - max(vFx.x, cut); }
float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/** How far inside a hole this point of the shell is, in radians; below zero: metal. Twelve wide ones and twenty small ones, as the corners and the faces of a body of twenty sides lie. */
float hole(vec3 p) { const float g = 1.618034; vec3 a = abs(p); float w = max(max(dot(a, vec3(0., 1., g)), dot(a, vec3(1., g, 0.))), dot(a, vec3(g, 0., 1.))) / 1.902113, s = max(max(max(dot(a, vec3(0., 1. / g, g)), dot(a, vec3(1. / g, g, 0.))), dot(a, vec3(g, 0., 1. / g))), a.x + a.y + a.z) / 1.7320508; return max(.27 - acos(min(w, 1.)), .125 - acos(min(s, 1.))); }
void main() {
  if (seen() < .5) discard; float t = floor(vFx.y) / 500. * 6.2831853, lit = fract(vFx.y) * 2., c = cos(t), s = sin(t); mat2 R = mat2(c, -s, s, c); vec3 p = normalize(vP), V = normalize(vE - vP); p.xy = R * p.xy; V.xy = R * V.xy;
  vec3 n = normalize(vN), v = normalize(uEye - vW), l = normalize(uKey), r = reflect(-v, n); float d = hole(p), e = max(fwidth(d), .004), in_ = smoothstep(-e, e, d), lip = smoothstep(-.10, -.02, d) * (1. - in_);
  // the metal: a warm room mirrored in it, the lamp, and the edges of the holes worn bright
  float up = r.z * .5 + .5, sp = max(dot(r, l), 0.); vec3 room = mix(vec3(.05, .035, .03), vec3(.62, .40, .20), smoothstep(.35, 1., up)) + vec3(.35, .16, .05) * smoothstep(.55, .0, abs(r.z + .15)) * .5, bronze = vec3(.78, .45, .19);
  vec3 m = bronze * (room + vec3(1., .82, .55) * (pow(sp, 14.) * .9 + pow(sp, 160.) * 7.) + max(dot(n, l), 0.) * .22); m += bronze * lip * (.25 + .8 * pow(sp, 6.)); m *= .82 + .36 * n3(p * 26.); m += vec3(1., .33, .05) * lip * .55 * lit;
  // through a hole: the coal, further in
  vec3 o = p * .5; float b = dot(o, V), q = b * b - (.25 - .115); vec3 f = vec3(.10, .015, .004); if (q > 0.) { vec3 h = o - V * (b - sqrt(q)); float a = n3(h * 13. + uTime * .5) * .6 + n3(h * 27. - uTime * .8) * .4, w = smoothstep(.55, .25, abs(a - .5) * 3.2); f = mix(vec3(1.1, .18, .02), vec3(3.4, 1.7, .5), w); } f *= .25 + 1.1 * lit;
  gl_FragColor = vec4(mix(m, f, in_), 1.); }`;
function pinball(pool) {
  pool3(pool, 'pinball table', board(), board(1)); for (const i of [0, 1]) { pool3(pool, 'pinball sling ' + 'lr'[i], sling(i)); pool3(pool, 'pinball paw ' + 'lr'[i], paw(i)); }
  // the drums of the temple: a waist with two rows of nails, a hoop that strikes, a skin on which the board lies
  const drum = low => { const s = low ? 16 : 44, c = lathe([[.46, 0, .3], [.47, .06, .8], [.455, .10, .9], [.44, .24, .9], [.445, .36], [.47, .46], [.485, .50], [.485, .55], [.468, .575], [.43, .58], [.425, .572, .7], [0, .572, .7]], s), m = lathe([[.452, .115, .5], [.488, .135], [.5, .165], [.5, .205], [.488, .235], [.450, .255, .5]], s); if (!low) for (let i = 0; i < 20; i++) for (const [r, z] of [[.442, .315], [.470, .445]]) m.add(lathe([[.017, 0, .6], [.012, .011], [0, .015]], 7), turned(r * cos(i * TAU / 20), r * sin(i * TAU / 20), z, i * TAU / 20, 1, 0, PI / 2)); return { color: c, rim: m }; };
  pool3(pool, 'pinball drum', drum(), drum(1)); pool3(pool, 'pinball halo', { color: bead(circle(.447, 56), 0, .019, 0, 5) });
  const sq = (r, q, st = .4) => round([[-r, -r], [r, -r], [r, r], [-r, r]], q, st), tile = slab(sq(.49, .06), 0, .032, .010, 2, [[sq(.32, .02), 0]]); wall(tile, sq(.32, .02), [[0, .012, 1, 0, .5], [0, .032, 1, 0]], -1); floor(tile, sq(.32, .02), 0, .012, [], .7); const nails = new Cut(); for (const x of [-1, 1]) for (const y of [-1, 1]) star(nails, x * .415, y * .415, .062, 4, .032, .02, .34); pool3(pool, 'pinball lamp', { color: tile, rim: nails }); pool3(pool, 'pinball rim', { color: bead(sq(.372, .05), 0, .022, 0, 5) });
  pool3(pool, 'pinball post', { color: lathe([[.5, 0, .4], [.5, 1.0], [.44, 1.12], [.30, 1.16], [.28, 1.14, .6], [0, 1.14, .7]], 20), rim: lathe([[.28, 1.13], [.22, 1.24], [0, 1.30]], 16) });
  const bar = new Cut(); { const q = []; for (let k = 0; k <= 6; k++) { const a = -PI / 2 + k * PI / 6; q.push([.31 + .05 * cos(a), .05 * sin(a), cos(a), sin(a)]); } for (let k = 0; k <= 6; k++) { const a = PI / 2 + k * PI / 6; q.push([-.31 + .05 * cos(a), .05 * sin(a), cos(a), sin(a)]); } bar.add(slab(q, 0, .30, .03)); } pool3(pool, 'pinball bar', { color: bar });
  const flap = new Cut(); flap.add(slab(sq(.5, .02).map(([x, y, a, b]) => [x, y * .11, a, b]), .05, .52, .02)); pool3(pool, 'pinball flap', { color: flap });
  const lay = turned(0, 0, .18, 0, 1, PI / 2), pl = new Cut(), knob = new Cut(); pl.add(lathe([[0, .005], [.13, 0], [.155, .02], [.155, .06], [.12, .09], [.05, .11], [.045, .8]].reverse().map(([r, z]) => [r, -z]), 18), turned(0, 0, .18, 0, 1, -PI / 2)); for (let k = 0; k < 6; k++) knob.add(bead(circle(.085, 16), 0, .016, 0, 4), turned(0, -.16 - k * .085, .18, 0, 1, PI / 2)); pool3(pool, 'pinball plunger', { color: pl, rim: knob });
  pool.model('pinball ball', { color: zone(.5, 0, PI, 24, 40, new Cut()).geo() }); if (pool.alone) { const { uTime, uEye, uClear, uKey } = pool.mat.uniforms, m = new THREE.ShaderMaterial({ vertexShader: BALL_V, fragmentShader: BALL_F, uniforms: { uTime, uEye, uClear, uKey }, transparent: false, depthWrite: true, toneMapped: false }); for (const p of pool.models.get('pinball ball')) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, 1); pool.brew?.(); }
}

export const sculpt = pool => { billiards(pool); pinball(pool); };
