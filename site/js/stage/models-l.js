// The pieces of siege and rally: loose blocks with a world in each, an engine that throws stones, and two bows with a ball of fire between them.
// Everything is cut at load. Units: 1 = one cell; what belongs to the engine is a hundred units of the board long. z up, y away from you.
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2, sqrt } = Math, INK = '#17120f', SHELL = '#ece4d3', GOLD = '#dda53a';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const luck = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  facet(P, ao = 1) { const [a, b, c] = P, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = P.map((p, i) => this.v(...p, n[0] / l, n[1] / l, n[2] / l, ao[i] ?? ao)); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]); }
  add(o, m = new THREE.Matrix4()) {
    const k = this.a.length, { p, n } = o, e = m.elements, f = new THREE.Matrix3().getNormalMatrix(m).elements;
    for (let i = 0; i < o.a.length; i++) { const j = i * 3, x = p[j], y = p[j + 1], z = p[j + 2], u = n[j], v = n[j + 1], w = n[j + 2], a = f[0] * u + f[3] * v + f[6] * w, b = f[1] * u + f[4] * v + f[7] * w, c = f[2] * u + f[5] * v + f[8] * w, l = sqrt(a * a + b * b + c * c) || 1; this.v(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], a / l, b / l, c / l, o.a[i]); }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  /** Push every point along its normal by a function of the place, and let the light follow. */
  knead(f, e = .01) { const { p, n } = this; for (let j = 0; j < p.length; j += 3) { const x = p[j], y = p[j + 1], z = p[j + 2], a = n[j], b = n[j + 1], c = n[j + 2], d = f(x, y, z), u = (f(x + e, y, z) - d) / e, v = (f(x, y + e, z) - d) / e, w = (f(x, y, z + e) - d) / e, q = u * a + v * b + w * c, A = a - u + q * a, B = b - v + q * b, D = c - w + q * c, l = hypot(A, B, D) || 1; p[j] += a * d; p[j + 1] += b * d; p[j + 2] += c * d; n[j] = A / l; n[j + 1] = B / l; n[j + 2] = D / l; } return this; }
  /** Dust in the low places. */
  soot(f) { for (let j = 0; j < this.a.length; j++) this.a[j] *= f(this.p[j * 3], this.p[j * 3 + 1], this.p[j * 3 + 2]); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g; }
}
/** A polygon, counterclockwise, with its corners rounded: [x, y, nx, ny] all the way round. */
function round(poly, r0, step = .4) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]), u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la], w = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb], cr = u[0] * w[1] - u[1] * w[0], ang = atan2(abs(cr), u[0] * w[0] + u[1] * w[1]), n0 = [u[1], -u[0]];
    if (ang < 1e-3) { out.push([...p, ...n0]); continue; }
    const sg = cr > 0 ? 1 : -1, tn = Math.tan(ang / 2), t = min(r0 * tn, la * .499, lb * .499), r = t / tn, s = [p[0] - u[0] * t, p[1] - u[1] * t], o = [s[0] - sg * n0[0] * r, s[1] - sg * n0[1] * r], k = max(1, Math.ceil(ang / step));
    for (let j = 0; j <= k; j++) { const h = sg * ang * j / k, c = cos(h), q = sin(h), m = [n0[0] * c - n0[1] * q, n0[0] * q + n0[1] * c]; out.push([o[0] + sg * m[0] * r, o[1] + sg * m[1] * r, ...m]); }
  }
  return out;
}
const box = (w, h = w, r = .05, x = 0, y = 0, step) => round([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], r, step);
/** Walls round a path. rows: [inset, z, how level the normal is, how steep, ao]; dir -1 for the inside of a hole. */
function wall(c, path, rows, dir = 1) {
  const n = path.length; let was = null, wr = null;
  for (const r of rows) {
    const now = path.map(([x, y, nx, ny]) => c.v(x - dir * nx * r[0], y - dir * ny * r[0], r[1], dir * nx * r[2], dir * ny * r[2], r[3], r[4]));
    if (was && abs(wr[0] - r[0]) + abs(wr[1] - r[1]) > 1e-6) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (dir > 0) { c.tri(was[i], was[j], now[j]); c.tri(was[i], now[j], now[i]); } else { c.tri(was[i], now[j], was[j]); c.tri(was[i], now[i], now[j]); } }
    was = now; wr = r;
  }
}
function floor(c, path, inset, z, holes = [], ao = 1) {
  const P = path.map(([x, y, nx, ny]) => new THREE.Vector2(x - nx * inset, y - ny * inset)), H = holes.map(([h, i]) => h.map(([x, y, nx, ny]) => new THREE.Vector2(x + nx * i, y + ny * i)).reverse()), k = c.a.length;
  for (const q of [P, ...H]) for (const p of q) c.v(p.x, p.y, z, 0, 0, 1, ao); for (const f of THREE.ShapeUtils.triangulateShape(P, H)) c.tri(k + f[0], k + f[1], k + f[2]);
}
const edge = (z0, z1, b, k = 3, ao0 = .3) => { const o = [[0, z0, 1, 0, ao0], [0, z0 + (z1 - z0) * .3, 1, 0, .78]]; for (let i = 0; i <= k; i++) { const f = i / k * PI / 2; o.push([b * (1 - cos(f)), z1 - b + b * sin(f), cos(f), sin(f), 1]); } return o; };
function slab(path, z0, z1, b, k = 2, holes = [], ao0 = .3) { const c = new Cut(); wall(c, path, edge(z0, z1, b, k, ao0)); floor(c, path, b, z1, holes); return c; }
function bead(path, d, r, z, k = 3, c = new Cut()) { const rows = []; for (let i = 0; i <= k; i++) { const f = i / k * PI; rows.push([d - r * cos(f), z + r * sin(f) * .8, cos(f), sin(f), i === 0 || i === k ? .45 : 1]); } wall(c, path, rows); return c; }
/** Through a profile of [r, z, ao], round and round. Corners sharper than about forty degrees stay sharp. */
function lathe(prof, seg, c = new Cut()) {
  const n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); now.push(c.v(r[0] * C, r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
function lump(f, s = [1, 1, 1]) { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, c = new Cut(), seen = new Map(), P = i => { const q = [p.getX(i), p.getY(i), p.getZ(i)], k = q.map(x => x.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, f()); const r = seen.get(k); return q.map((x, j) => x * r * s[j]); }; for (let i = 0; i < p.count; i += 3) c.facet([P(i), P(i + 1), P(i + 2)]); return c; }
/** A ball, as fine as it is asked for; pressed and turned by its matrix it is most of what a body is made of. */
const balls = new Map(), ball = (n = 14) => { if (!balls.has(n)) { const m = Math.ceil(n / 2), p = []; for (let i = 0; i <= m; i++) { const a = -PI / 2 + PI * i / m; p.push([max(0, cos(a)), sin(a)]); } balls.set(n, lathe(p, n)); } return balls.get(n); };
const blob = (c, x, y, z, a, b, d, r = 0, n = 14) => c.add(ball(n), T(x, y, z, r, [a, b, d]));
/** A rod along a line of points [x, y, z, r]. */
function rod(c, P, seg = 8) {
  const V = P.map(p => new THREE.Vector3(...p)), rings = P.map((p, i) => { const d = V[min(i + 1, V.length - 1)].clone().sub(V[max(i - 1, 0)]).normalize(), u = new THREE.Vector3(0, 0, 1); if (abs(d.z) > .9) u.set(1, 0, 0); const a = new THREE.Vector3().crossVectors(u, d).normalize(), b = new THREE.Vector3().crossVectors(d, a); return Array.from({ length: seg }, (_, k) => { const t = TAU * k / seg, x = cos(t), y = sin(t), n = a.clone().multiplyScalar(x).addScaledVector(b, y); return c.v(p[0] + n.x * p[3], p[1] + n.y * p[3], p[2] + n.z * p[3], n.x, n.y, n.z); }); });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; c.tri(rings[i - 1][k], rings[i - 1][j], rings[i][j]); c.tri(rings[i - 1][k], rings[i][j], rings[i][k]); }
  for (const e of [0, P.length - 1]) blob(c, P[e][0], P[e][1], P[e][2], P[e][3], P[e][3], P[e][3], 0, seg); return c;
}
const put = (pool, name, parts, low) => pool.model(name, Object.fromEntries(Object.entries(parts).map(([k, c]) => [k, c.geo()])), low && Object.fromEntries(Object.entries(low).map(([k, c]) => [k, c.geo()])));

function daisy(c, x, y, z, r, n = 8, h = .02) { const p = (a, q, u) => [x + sin(a) * q, y + cos(a) * q, z + u]; for (let i = 0; i < n; i++) { const a = i * TAU / n, d = PI / n * .86, tip = p(a, r, .1 * h), rib = p(a, r * .7, h), foot = p(a, r * .26, h * .7), l = p(a - d, r * .8, .1 * h), k = p(a + d, r * .8, .1 * h); c.facet([foot, rib, l], .8); c.facet([l, rib, tip], .95); c.facet([tip, rib, k], .95); c.facet([k, rib, foot], .8); } blob(c, x, y, z + h * .5, r * .24, r * .24, h, 0, 8); return c; }

/* ---------- the siege: blocks ---------- */
/** A block with a shaft in it for the board. */
function hollow(out, z, b, inn, low, deep = .035) { const c = new Cut(); wall(c, out, edge(0, z, b, low ? 1 : 3, .2)); floor(c, out, b, z, [[inn, .012]]); wall(c, inn, [[0, z - deep, 1, 0, .4], [0, z - .012, 1, 0, .85], [.012, z, .5, .8, 1]], -1); floor(c, inn, 0, z - deep, [], .55); return c; }
const worn = (k, d) => (x, y, z) => d * sin(x * k + y * 7) * sin(y * k * .8 - z * 11 + x * 3);
function blocks(pool) {
  const O = .492, hole = low => box(.405, .405, .025, 0, 0, low ? .8 : .5);
  // clay: two finger grooves round the shaft and the maker's stamp, a wedge at each corner
  const brick = low => hollow(box(O, O, .045, 0, 0, low ? .8 : .4), .45, .035, hole(low), low), line = low => { const c = bead(box(.462, .462, .03, 0, 0, low ? .9 : .5), 0, .009, .447, low ? 2 : 3); if (!low) for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) c.facet([[x * .475, y * .43, .455], [x * .43, y * .475, .455], [x * .425, y * .425, .470]].sort((a, b) => 0)); return c; };
  put(pool, 'siege brick', { color: brick().knead(worn(17, .006)), rim: line() }, { color: brick(1), rim: line(1) });
  // a hewn stone: broad drafted margins, and the marks of the point all over it
  const rock = low => hollow(box(O, O, .06, 0, 0, low ? .8 : .4), .49, .055, hole(low), low); const R = rock().knead((x, y, z) => .010 * sin(x * 31 + y * 13) * sin(y * 29 - x * 9 + z * 21) + .008 * sin(x * 9 + 2) * sin(y * 8)); const peg = new Cut(); for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) peg.add(lathe([[.030, 0, .4], [.030, .012], [.020, .022], [0, .022]], 9), T(x * .432, y * .432, .484)); put(pool, 'siege rock', { color: R, rim: peg }, { color: rock(1) });
  // four boards, nailed over each other at the corners
  const wood = new Cut(), nails = new Cut(); for (const s of [-1, 1]) { wood.add(slab(box(.048, O, .012, s * .444, 0, .8), 0, .45, .014)); wood.add(slab(box(.40, .046, .010, 0, s * .446, .8), 0, .425, .012)); } floor(wood, hole(1), 0, .41, [], .5); wood.knead((x, y, z) => .0045 * sin((abs(x) > .39 ? x : y) * 160 + sin((abs(x) > .39 ? y : x) * 9) * 1.4)); for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) nails.add(lathe([[.034, 0, .4], [.030, .016], [0, .026]], 8), T(x * .444, y * .444, .446)); put(pool, 'siege wood', { color: wood, rim: nails });
  // the long ones: three blocks wide and as high as the board in them
  const L = 2.236, plank = low => hollow(box(L, .492, .05, 0, 0, low ? .8 : .5), .64, .045, hole(low), low), hoop = new Cut(); for (const x of [-2.02, -.66, .66, 2.02]) { hoop.add(slab(box(.085, .508, .015, x, 0, .8), .02, .672, .02)); for (const y of [-.3, .3]) hoop.add(lathe([[.045, 0, .4], [.040, .02], [0, .036]], 8), T(x, y, .67)); }
  const long = new Cut(); { const w = box(L, .492, .05, 0, 0, .5), c = long; wall(c, w, edge(0, .64, .045, 3, .2)); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x0 = s > 0 ? .42 + i * .197 : -L + .045 + i * .197, y0 = -.447 + j * .1277, q = (u, v) => [u, v, .64 + .012 * sin(v * 26 + sin(u * 2.1 + s) * 1.6 + Math.floor(v * 3) * 2)]; c.facet([q(x0, y0), q(x0 + .197, y0), q(x0 + .197, y0 + .1277), q(x0, y0 + .1277)], .8 + .2 * sin(y0 * 26) ** 2); } }
  { const c = long, h = hole(); floor(c, box(.425, .447, .001, 0, 0, 2), 0, .64, [[h, .012]]); wall(c, h, [[0, .56, 1, 0, .4], [0, .628, 1, 0, .85], [.012, .64, .5, .8, 1]], -1); floor(c, h, 0, .56, [], .55); } put(pool, 'siege beam', { color: long, rim: hoop }, { color: plank(1), rim: hoop });
  const lint = plank().knead((x, y, z) => .008 * sin(x * 23 + y * 13) * sin(y * 27 - x * 7)), star = new Cut(); for (const s of [-1, 1]) { daisy(star, s * 1.36, 0, .642, .32, 8, .05); star.add(bead(box(.70, .40, .03, s * 1.36, 0, .6), 0, .018, .64, 2)); } put(pool, 'siege lintel', { color: lint, rim: star }, { color: plank(1), rim: star });
  // the idol: a stone with a round head, all gold, and the star of the gate over the board
  const arch = (w, y0, top, st = .3) => { const P = [[-w, y0], [w, y0]], n = 12; for (let i = 0; i <= n; i++) { const a = i * PI / n; P.push([w * cos(a), top - w + w * sin(a)]); } return round(P, .055, st); };
  const body = low => hollow(arch(.55, -.53, .955, low ? 1 : .3), .92, .05, hole(low), low, .05), trim = new Cut(); trim.add(lathe([[.235, 0, .4], [.235, .035], [.215, .05], [.20, .03, .6], [0, .03, .9]], 24), T(0, .655, .90)); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) blob(trim, s * .478, -.42 + i * .165, .915, .026, .044, .022, 0, 7);
  const ray = new Cut(); daisy(ray, 0, .655, .93, .185, 8, .05); const foot = slab(box(.60, .06, .02, 0, -.485, .8), 0, 1.0, .02); put(pool, 'siege idol', { color: body().add(foot).add(ray), rim: trim }, { color: body(1).add(foot), rim: trim });
}

/* ---------- the engine ---------- */
function engine(pool) {
  const u = luck(9), shot = new Cut().add(ball(20), T(0, 0, .5, 0, .5)).knead((x, y, z) => .022 * sin(x * 13 + 1) * sin(y * 12 + z * 5) - .020 * max(0, sin(x * 21 + z * 17) * sin(y * 23 - x * 6))); put(pool, 'siege shot', { color: shot }, { color: new Cut().add(ball(10), T(0, 0, .5, 0, .5)) });
  // sledge, two trestles, a beam across the front with a cushion for the arm to strike
  const c = new Cut(), m = new Cut(), bar = (x0, y0, x1, y1, w, z0, z1, into = c) => { const l = hypot(x1 - x0, y1 - y0); into.add(slab(box(w, l / 2 + w * .5, .014, 0, 0, .8), z0, z1, .016), T((x0 + x1) / 2, (y0 + y1) / 2, 0, atan2(x0 - x1, y1 - y0))); };
  bar(-1.30, -.60, 1.32, -.60, .085, 0, .15); bar(-1.30, -.60, 1.32, -.60, .085, .37, .52); for (const [z0, z1] of [[0, .13], [.39, .52]]) { bar(-.62, -.55, -.03, .05, .06, z0, z1); bar(.66, -.55, .03, .05, .06, z0, z1); bar(-.40, -.30, .42, -.30, .045, z0 + .01, z1 - .01); bar(.62, -.56, .42, .60, .055, z0, z1); }
  c.add(slab(box(.10, .10, .03, .42, .62, .8), .02, .50, .03)); c.add(slab(box(.15, .09, .03, -1.12, -.44, .8), .06, .46, .03)); c.knead((x, y, z) => .006 * sin((x + y) * 55 + sin((x - y) * 6)));
  for (const [x, y] of [[-1.2, -.6], [1.22, -.6], [-.62, -.58], [.66, -.58], [-.78, -.6], [.82, -.6]]) m.add(lathe([[.045, 0, .4], [.040, .02], [0, .038]], 9), T(x, y, .515)); m.add(lathe([[.10, 0, .4], [.10, .05], [.075, .08], [.05, .06, .6], [0, .06]], 18), T(0, 0, .50)); put(pool, 'siege cart', { color: c, rim: m });
  // eight spokes, as on the reliefs, and nails round the tyre
  const w = new Cut(), t = new Cut(); w.add(lathe([[.262, .02, .3], [.345, .02, .5], [.345, .10], [.330, .115], [.272, .115], [.262, .10, .5], [.262, .02, .3]], 32)); for (let i = 0; i < 8; i++) { const a = i * PI / 4; w.add(slab(box(.020, .115, .008, 0, .165, .9), .035, .095, .010), T(0, 0, 0, a)); } w.add(lathe([[.075, .01, .4], [.075, .12], [.055, .15], [0, .15]], 16)); for (let i = 0; i < 24; i++) { const a = i * TAU / 24; t.add(ball(6), T(cos(a) * .306, sin(a) * .306, .115, 0, .015)); } t.add(lathe([[.035, 0, .5], [.035, .03], [0, .045]], 10), T(0, 0, .145)); put(pool, 'siege wheel', { color: w, rim: t });
  const limb = new Cut(), ring = new Cut(); limb.add(slab(box(.056, .150, .02, 0, 0, .8), .06, .19, .025, 2)); limb.knead((x, y) => .004 * sin(x * 90 + sin(y * 11))); for (const y of [-.03, 0, .03]) ring.add(slab(box(.064, .012, .006, 0, y, .9), .055, .20, .01)); put(pool, 'siege limb', { color: limb, rim: ring });
  const heel = new Cut().add(slab(box(.085, .185, .03, 0, -.05, .8), .04, .21, .03, 2)); put(pool, 'siege heel', { color: heel, rim: new Cut().add(slab(box(.093, .02, .006, 0, .06, .9), .035, .222, .01)) });
  put(pool, 'siege cup', { color: lathe([[.06, 0, .3], [.15, .015, .5], [.235, .07], [.262, .13], [.245, .135], [.20, .085, .6], [.10, .055, .4], [0, .05, .4]], 26) });
  // the cords that drive it, wound tight between two bronze cheeks
  const cord = lathe([[.115, 0, .4], [.150, .06, .6], [.155, .2], [.150, .34, .9], [.11, .40, .7], [0, .40, .6]], 40).knead((x, y, z) => .012 * abs(sin(atan2(y, x) * 9 + z * 16)) - .008), pin = new Cut(); pin.add(slab(box(.035, .20, .012, 0, 0, .8), .40, .47, .012)); pin.add(lathe([[.175, 0, .4], [.175, .035], [.15, .045]], 24)); put(pool, 'siege drum', { color: cord, rim: pin });
  // a screen of reeds, bound five times
  const reed = new Cut(), tie = new Cut(); for (let i = 0; i < 9; i++) { const x = -.17 + i * .0425; rod(reed, [[x + .10, .01, .10, .026], [x + .03, .6, .13 + .02 * (i & 1), .027], [x - .06, 1.02 + .05 * sin(i * PI / 8), .16, .024], [x - .14, 1.16 + .06 * sin(i * PI / 8), .20, .015]], 6); } for (const [y, x] of [[.10, .09], [.34, .06], [.58, .03], [.82, -.01], [1.0, -.055]]) rod(tie, [[x - .20, y, .10, .02], [x - .1, y + .012, .175, .022], [x + .1, y - .008, .175, .022], [x + .21, y, .10, .02]], 6); rod(tie, [[.40, .02, .06, .03], [.06, .62, .06, .026]], 6); put(pool, 'siege mantlet', { color: reed, rim: tie });
}
/** What lies behind: hills as the masons of Nineveh cut them, scale over scale. */
function land(pool) {
  const hill = new Cut(), R = .062, top = x => .46 * Math.sqrt(max(0, 1 - (x / .5) ** 2)) * (.86 + .14 * cos(x * 9)); for (let j = 0; j < 9; j++) for (let i = -9; i <= 9; i++) { const x = (i + (j & 1) * .5) * R * .96, y = j * R * .82; if (y > top(x) - R * .4) continue; const P = [], z = .030 - j * .0015; for (let k = 0; k <= 6; k++) { const a = PI * k / 6; P.push([x + cos(a) * R * .56, y + sin(a) * R * .98]); } const m = hill.v(x, y + R * .3, z + .010, 0, .2, 1, 1), e = P.map(([a, b]) => hill.v(a, b, z, (a - x) * 9, (b - y) * 7, .8, .95)), f = P.map(([a, b]) => hill.v(a, b, .004, a - x, b - y, .1, .25)); for (let k = 0; k < 6; k++) { hill.tri(m, e[k], e[k + 1]); hill.tri(f[k], f[k + 1], e[k + 1]); hill.tri(f[k], e[k + 1], e[k]); } hill.tri(m, e[6], hill.v(x, y - R * .1, z, 0, 0, 1, .8)); }
  put(pool, 'siege hill', { color: hill });
  const band = new Cut(), pin = new Cut(); band.add(slab(box(.499, .0045, .001, 0, -.0045, 1.6), 0, .012, .002, 1)); band.add(slab(box(.499, .0028, .001, 0, -.0775, 1.6), 0, .008, .002, 1)); for (let i = 0; i < 17; i++) { const x = -.118 + i * .0365; daisy(pin, x, -.046, .001, .0155, 8, .005); if (i < 16) band.add(slab(box(.0018, .022, .0005, x + .01825, -.046, 1.6), 0, .005, .001, 1)); } put(pool, 'siege band', { color: band, rim: pin });
  put(pool, 'siege nest', { color: lathe([[.50, 0, .4], [.56, .02], [.52, .05], [.42, .02, .4], [0, .01, .3]], 22) });
}

/* ---------- dust ----------
   One square that always turns towards you, with a cloud painted on it. The whole part of glow says which cloud it is, the rest how old. */
const DUST = [`
attribute vec4 iR0, iR1, iR2, iCol, iFx; uniform vec3 uEye; varying vec2 q; varying vec3 vW, vC; varying vec4 vFx;
void main() { vec3 O = vec3(iR0.w, iR1.w, iR2.w); float s = length(vec3(iR0.x, iR1.x, iR2.x)); vec3 V = normalize(uEye - O), side = normalize(cross(vec3(0., 1., 0.), V)), top = cross(V, side); q = position.xy * 2.; vFx = iFx; vC = iCol.rgb; vW = O + (side * position.x + top * position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, `
uniform vec3 uEye; uniform float uClear, uTime; varying vec2 q; varying vec3 vW, vC; varying vec4 vFx;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float cloud(vec2 p) { return n2(p) * .5 + n2(p * 2.1 + 3.7) * .28 + n2(p * 4.3 + 9.1) * .15 + n2(p * 8.7) * .07; }
void main() {
  float t = fract(vFx.y), id = floor(vFx.y) * 7.3, r = length(q); vec2 p = q * (1.7 - .5 * t) + id; p += (vec2(cloud(p * 1.3 + t), cloud(p * 1.3 + 5. - t)) - .5) * 1.1;
  float d = cloud(p + vec2(0., -t * .7)), a = smoothstep(.30 + .28 * t, .78, d + .40 * (1. - r)) * smoothstep(1., .45, r) * (1. - t) * (1. - t * .5) * smoothstep(0., .05, t);
  float lit = clamp(.55 + (cloud(p + vec2(-.16, .22)) - d) * -2.4 + q.y * .22 - q.x * .12, .12, 1.3); vec3 c = vC * mix(vec3(.16, .14, .15), vec3(1.05, .86, .64), lit) * .78;
  float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * (1. - vFx.w) * uClear;      // what stands between the eye and the board in view is not there (stone.js)
  a *= .8 * (1. - max(vFx.x, cut)); if (a < .004) discard; gl_FragColor = vec4(c, a); }`];
function clouds(pool) {
  const c = new Cut(); c.facet([[-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0]]); put(pool, 'siege dust', { color: c }); if (!pool.alone) return; const { uTime, uEye, uClear } = pool.mat.uniforms, m = new THREE.ShaderMaterial({ vertexShader: DUST[0], fragmentShader: DUST[1], uniforms: { uTime, uEye, uClear }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  for (const p of pool.models.get('siege dust')) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, 5); pool.brew?.();
}

/* ---------- rally: gates of glazed brick, two shields, a pillar that turns ---------- */
function rally(pool) {
  const O = .492, hole = low => box(.405, .405, .025, 0, 0, low ? .8 : .5), u = luck(31);
  // a gate: courses of glazed brick, a row of teeth towards the field, daisies on the other three sides
  const course = (x, y, z) => { const a = max(abs(x), abs(y)) > .40 ? 1 : 0, along = abs(x) > abs(y) ? y : x, low = z < .30 ? abs(sin(z * 34)) : 1; return -.010 * a * (1 - ss(.0, .16, abs(sin(along * 22.5)))) - .012 * (1 - ss(0, .3, low)); };
  const gate = low => hollow(box(O, O, .04, 0, 0, low ? .8 : .35), .33, .032, hole(low), low), deco = () => { const c = new Cut(); for (let i = 0; i < 9; i++) { const x = -.40 + i * .1; c.facet([[x - .044, .418, .331], [x + .044, .418, .331], [x, .474, .340]]); c.facet([[x - .044, .418, .331], [x, .474, .340], [x - .05, .474, .331]], .5); } for (let i = 0; i < 6; i++) for (const s of [-1, 1]) daisy(c, s * .447, -.42 + i * .15, .328, .034, 7, .018); for (let i = 1; i < 6; i++) daisy(c, -.42 + i * .14, -.447, .328, .034, 7, .018); return c; };
  put(pool, 'rally gate', { color: gate().knead(course), rim: deco() }, { color: gate(1), rim: bead(box(.455, .455, .03, 0, 0, .9), 0, .012, .328, 2) });
  // struck once: a corner is gone, and there are cracks to the edge
  const torn = low => { const c = hollow(round([[-O, -O], [O, -O], [O, .20], [.45, .27], [.46, .36], [.35, .43], [.27, O], [-.10, O], [-.14, .455], [-.20, O], [-O, O]], .02, low ? .8 : .4), .33, .018, hole(low), low); return low ? c : c.knead(course); }, rift = new Cut();
  for (const P of [[[.40, .08], [.43, .05], [.45, .09], [.492, .06]], [[-.17, .40], [-.14, .43], [-.18, .455]], [[-.40, -.12], [-.44, -.16], [-.46, -.11], [-.492, -.15]], [[.10, -.40], [.13, -.44], [.08, -.46], [.11, -.492]], [[.38, .40], [.40, .37], [.44, .35]]]) for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = hypot(c - a, d - b), n = [-(d - b) / l * .009, (c - a) / l * .009]; rift.facet([[a - n[0], b - n[1], .333], [c - n[0], d - n[1], .333], [c + n[0], d + n[1], .333], [a + n[0], b + n[1], .333]]); }
  put(pool, 'rally cracked', { color: torn(), [INK]: rift }, { color: torn(1), [INK]: rift });
  // a gate that stops one more: bound in gold, with a clasp at each corner
  const bars = bead(box(.448, .448, .03, 0, 0, .7), 0, .022, .328, 3); for (const x of [-1, 1]) for (const y of [-1, 1]) { bars.add(slab(box(.075, .075, .02, x * .44, y * .44, .7), .26, .358, .018)); daisy(bars, x * .44, y * .44, .356, .055, 8, .03); } put(pool, 'rally bars', { color: bars });
  // and what is left of one
  const ruin = hollow(box(.47, .47, .10, 0, 0, .8), .135, .02, hole(1), 1); for (let i = 0; i < 26; i++) { const s = i & 3, a = -.45 + .9 * u(), b = .43 + .05 * u(), e = .035 + .035 * u(); ruin.add(lump(() => .8 + .3 * u(), [e * 1.4, e * .8, e * .8]), T(s < 2 ? (s ? b : -b) : a, s < 2 ? a : (s & 1 ? b : -b), .12 + .03 * u(), u() * 6)); } put(pool, 'rally ruin', { color: ruin });
  // a tower between two gates, with four horns
  const pier = slab(box(.096, .496, .02, 0, 0, .7), 0, .40, .02), horn = new Cut(); pier.knead((x, y, z) => -.008 * (1 - ss(0, .2, abs(sin(y * 19)))) * (z > .2 ? 1 : .4)); for (const y of [-.42, -.14, .14, .42]) { pier.add(slab(box(.086, .085, .012, 0, y, .8), .39, .455, .012)); pier.add(slab(box(.056, .052, .010, 0, y, .8), .45, .505, .012)); horn.add(lathe([[.034, 0, .5], [.030, .014], [0, .022]], 10), T(0, y, .504)); } put(pool, 'rally pier', { color: pier, rim: horn });
  // the pillar: four sides, bronze at the head and the foot, a stud on every corner
  const post = low => hollow(box(O, O, .07, 0, 0, low ? .8 : .4), .74, .05, hole(low), low, .05), hoops = new Cut(); for (const z of [.16, .56]) hoops.add(slab(box(.512, .512, .08, 0, 0, .5), z, z + .07, .015)); hoops.add(bead(box(.447, .447, .04, 0, 0, .5), 0, .014, .737)); for (const x of [-1, 1]) for (const y of [-1, 1]) blob(hoops, x * .435, y * .435, .745, .034, .034, .03, 0, 10); put(pool, 'rally post', { color: post().knead(worn(19, .005)), rim: hoops }, { color: post(1), rim: hoops });
  // a shield from above: a crescent of hammered bronze, thin at the horns, with a boss of glaze
  const brow = x => .082 - .25 * x * x, back = x => -.062 - .02 * x * x, N = 22, out = [], X = i => -.5 + i / N; for (let i = 0; i <= N; i++) out.push([X(i), back(X(i)) - .012]); for (let i = N; i >= 0; i--) out.push([X(i), brow(X(i)) + .006]);
  const path = round(out, .012, .9), sh = slab(path, 0, .150, .012, 3), gem = new Cut(); sh.knead((x, y, z) => (z > .13 ? .0035 * sin(x * 150) * ss(.09, .14, abs(x)) : .003 * sin(x * 75))); for (const s of [-1, 1]) { rod(sh, Array.from({ length: 9 }, (_, i) => { const x = s * (.10 + i * .046); return [x, brow(x) - .012, .150, .0095]; }), 6); for (let i = 0; i < 4; i++) { const x = s * (.155 + i * .085); blob(gem, x, (brow(x) + back(x)) / 2, .150, .017 - i * .002, .017 - i * .002, .012, 0, 10); } sh.add(lathe([[.030, 0, .4], [.032, .15], [.022, .172], [0, .178]], 14), T(s * .487, -.008 + back(.487) * .3 + brow(.487) * .5, 0)); }
  sh.add(lathe([[.078, .10, .4], [.080, .160], [.066, .172], [.058, .160, .6], [0, .160, .5]], 26), T(0, .018, 0)); gem.add(lathe([[.056, .15, .5], [.046, .182], [.024, .196], [0, .200]], 22), T(0, .018, 0)); put(pool, 'rally shield', { color: sh, rim: gem });
  // the field: a sun in the middle, with its waves, and a cord from wall to wall
  const f = new Cut(), g = new Cut(), R0 = .19; for (const [r, w] of [[R0, .0065], [R0 - .018, .0025], [.072, .0035]]) f.add(lathe([[r - w, 0, .5], [r - w * .5, .0036], [r + w * .5, .0036], [r + w, 0, .5]], 56)); for (let i = 0; i < 8; i++) { const a = i * PI / 4, P = (r, d, z) => [cos(a + d) * r, sin(a + d) * r, z]; if (!(i & 1)) { f.facet([P(.074, -.36, 0), P(R0 - .022, 0, .0005), P(.085, 0, .007)], .7); f.facet([P(.085, 0, .007), P(R0 - .022, 0, .0005), P(.074, .36, 0)]); } else for (const o of [-.16, 0, .16]) rod(f, [0, 1, 2, 3, 4, 5].map(k => { const r = .084 + k * .0155; return [...P(r, o * (1.2 - k * .1) + .05 * sin(k * 2.1), .0004), .0024]; }), 4); }
  daisy(g, 0, 0, 0, .06, 12, .008); for (const s of [-1, 1]) { for (const d of [-1, 1]) rod(f, Array.from({ length: 37 }, (_, i) => { const x = R0 + .008 + i * .0081; return [s * x, d * .0072 * sin(i * PI / 4), .0004 + .0010 * (1 + d * cos(i * PI / 4)), .0028]; }), 5); for (let i = 0; i < 9; i++) g.add(ball(7), T(s * (R0 + .008 + .0162 + i * .0324), 0, .001, 0, .0036)); }
  put(pool, 'rally field', { color: f, rim: g });
}

export const sculpt = pool => { blocks(pool); engine(pool); land(pool); clouds(pool); rally(pool); };
