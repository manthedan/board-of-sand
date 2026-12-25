// Sculptor K: the stone table of Billiards with its six bronze mouths, its rod and its balls; the table of Pinball.
// Everything is cut at load from outlines and profiles, z up, front is -y. The two tables are one unit wide and one unit deep, with the middle of the board at 0, 0.
import * as THREE from 'three';
import { M, mix, clamp, lerp, ss } from '../lib.js';
import { CUSHIONS, HOLES, SHELF as HIGH, L, E, T, D, R } from '../games/billiards.js';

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

export const sculpt = pool => { billiards(pool); };
