// The pieces of ziggurat and babel: a building in bricks and plaster, somebody who carries water up it, and what lies in the way.
// Everything is cut at load. Units: 1 = one cell; what belongs to a figure is a hundred units of the board long. z up, y away from you.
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
  /** The same, looking the other way. */
  flip() { const c = new Cut(); c.p = this.p.map((x, i) => (i % 3 ? x : -x)); c.n = this.n.map((x, i) => (i % 3 ? x : -x)); c.a = this.a.slice(); for (let i = 0; i < this.i.length; i += 3) c.i.push(this.i[i], this.i[i + 2], this.i[i + 1]); return c; }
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
/** One that looks to the right and its twin that looks to the left. */
const pair = (pool, name, parts) => { put(pool, name + ' r', parts); put(pool, name + ' l', Object.fromEntries(Object.entries(parts).map(([k, c]) => [k, c.flip()]))); };

/* ---------- the ziggurat: blocks ---------- */
const TALL = .46, IN = .405, OUT = .492;
function block(low, out = box(OUT, OUT, .035, 0, 0, low ? .8 : .4), b = .03) {
  const inn = box(IN, IN, .025, 0, 0, low ? .8 : .5), c = new Cut(); wall(c, out, edge(0, TALL, b, low ? 1 : 3, .2)); floor(c, out, b, TALL, [[inn, .012]]); wall(c, inn, [[0, TALL - .035, 1, 0, .4], [0, TALL - .012, 1, 0, .85], [.012, TALL, .5, .8, 1]], -1); floor(c, inn, 0, TALL - .035, [], .55);
  return low ? c : c.knead((x, y, z) => .0045 * sin(x * 19 + y * 7) * sin(y * 15 - z * 11));
}
function daisy(c, x, y, z, r, n = 8, h = .02) { const p = (a, q, u) => [x + sin(a) * q, y + cos(a) * q, z + u]; for (let i = 0; i < n; i++) { const a = i * TAU / n, d = PI / n * .86, tip = p(a, r, .1 * h), rib = p(a, r * .7, h), foot = p(a, r * .26, h * .7), l = p(a - d, r * .8, .1 * h), k = p(a + d, r * .8, .1 * h); c.facet([foot, rib, l], .8); c.facet([l, rib, tip], .95); c.facet([tip, rib, k], .95); c.facet([k, rib, foot], .8); } blob(c, x, y, z + h * .5, r * .24, r * .24, h, 0, 8); return c; }
function blocks(pool) {
  const whole = block(), plain = block(1); put(pool, 'ziggurat block', { color: whole }, { color: plain });
  const trim = low => { const c = bead(box(OUT, OUT, .035, 0, 0, low ? .8 : .4), .046, .016, TALL - .003, low ? 2 : 4); if (!low) for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) daisy(c, x * .445, y * .445, TALL + .004, .062); return c; };
  put(pool, 'ziggurat glazed', { color: whole, rim: trim() }, { color: plain, rim: trim(1) });
  const torn = low => block(low, round([[-OUT, -OUT], [-.22, -OUT], [-.16, -.455], [-.05, -.462], [-.02, -OUT], [.30, -OUT], [.34, -.46], [.41, -.455], [OUT, -.40], [OUT, -.05], [.457, .03], [.462, .16], [OUT, .20], [OUT, .40], [.42, .455], [.36, OUT], [.12, OUT], [.06, .455], [-.05, .462], [-.09, OUT], [-.38, OUT], [-.455, .43], [-OUT, .34], [-OUT, .30], [-.457, .22], [-OUT, .10], [-OUT, -.30], [-.46, -.36], [-OUT, -.42]], .012, .9)), dark = new Cut();
  const crack = P => { for (let i = 0; i + 1 < P.length; i++) { const [x, y] = P[i], [u, v] = P[i + 1], l = hypot(u - x, v - y), w = .012, nx = -(v - y) / l * w, ny = (u - x) / l * w; dark.facet([[x + nx, y + ny, TALL + .003], [x - nx, y - ny, TALL + .003], [u - nx, v - ny, TALL + .003], [u + nx, v + ny, TALL + .003]], .1); } }; const split = P => { for (let i = 0; i + 1 < P.length; i++) { const [x, z] = P[i], [u, v] = P[i + 1], w = .016 * (1 - i / P.length) + .006; dark.facet([[x - w, -OUT - .004, z], [x + w, -OUT - .004, z], [u + w, -OUT - .004, v], [u - w, -OUT - .004, v]].reverse(), .1); } }; split([[-.10, .44], [-.14, .33], [-.05, .24], [-.10, .10]]); split([[-.14, .33], [-.26, .26], [-.29, .15]]); split([[.36, .44], [.30, .34], [.37, .22], [.33, .05]]); split([[.30, .34], [.19, .29], [.15, .18]]);
  crack([[-.12, -.455], [-.10, -.425], [-.13, -.405]]); crack([[.455, .1], [.43, .13], [.41, .09]]); crack([[-.455, .22], [-.43, .24], [-.41, .19]]); crack([[.02, .455], [.05, .43], [.03, .41]]); crack([[.37, -.46], [.40, -.435], [.41, -.41]]); crack([[-.45, -.36], [-.43, -.37], [-.41, -.35]]);
  put(pool, 'ziggurat brittle', { color: torn(), [INK]: dark }, { color: torn(1), [INK]: dark });
  const plank = new Cut(), nails = new Cut(); for (const [x, w] of [[-.335, .155], [0, .165], [.335, .155]]) plank.add(slab(box(w, .485, .02, x, 0, .8), 0, .40, .02)); for (const y of [-.44, .44]) { plank.add(slab(box(.5, .05, .015, 0, y, .8), .36, TALL, .012)); for (const x of [-.335, 0, .335]) nails.add(lathe([[.035, 0, .5], [.030, .018], [0, .026]], 8), T(x, y, TALL)); } plank.knead((x, y, z) => .004 * sin(y * 13 + x * 40) * (z > .2)); put(pool, 'ziggurat plank', { color: plank, [GOLD]: nails });
  // a bay of the wall behind: a niche in a niche, as on every temple front between the rivers, and a row of cones of coloured clay above
  const bay = new Cut(), cones = new Cut(), arch = (w, h, u, v) => round([[-w, -1], [-u, -1], [-u, v], [u, v], [u, -1], [w, -1], [w, h], [-w, h]], .014, .8), back = (w, h, z, ao) => bay.facet([[-w, -1, z], [w, -1, z], [w, h, z], [-w, h, z]], ao);
  for (const [P, z0, z1] of [[arch(.5, 1, .30, .58), .10, .20], [arch(.31, .59, .17, .44), .02, .11]]) { wall(bay, P, [[0, z0, 1, 0, .3], [0, z1 - .012, 1, 0, .8], [.012, z1, .6, .7, 1]]); floor(bay, P, .012, z1); } back(.18, .45, .02, .34);
  bay.soot((x, y) => .62 + .38 * ss(1, .35, y)); bay.knead((x, y, z) => .006 * sin(x * 11 + 1) * sin(y * 9 + x * 4)); const cone = lathe([[.036, 0, .4], [.034, .018, .9], [.012, .034], [0, .036]], 7); for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) cones.add(cone, T(-.43 + i * .143, .72 + ((i + j) & 1) * .10 + j * .02, .198)); put(pool, 'ziggurat bay', { color: bay, rim: cones });
}
/** The house on top: a white front with pilasters, a dark door with a warm room behind it, horns at the corners. */
function temple(pool) {
  const c = new Cut(), blue = new Cut(), dark = new Cut(), glow = new Cut(), front = round([[-1.52, 0], [-.36, 0], [-.36, 1.02], [.36, 1.02], [.36, 0], [1.52, 0], [1.46, 1.24], [-1.46, 1.24]], .024, .8);
  c.add(slab(front, 0, .26, .02)); for (const x of [-1.30, -.92, -.52, .52, .92, 1.30]) c.add(slab(box(.085, .60, .02, x, .61, .8), .2, .36, .02)); c.add(slab(box(1.54, .055, .02, 0, 1.24, .8), 0, .40, .02)); c.add(slab(box(.44, .06, .02, 0, 1.06, .8), .1, .38, .02));
  for (const s of [-1, 1]) for (const [x, h] of [[1.36, .26], [.84, .17]]) c.add(slab(round((s > 0 ? P => P : P => P.map(([u, v]) => [-u, v]).reverse())([[x - .13, 1.28], [x + .13, 1.28], [x + .15, 1.28 + h], [x + .03, 1.28 + h * .5]]), .02, .8), .04, .30, .02));
  c.soot((x, y) => .7 + .3 * ss(0, .5, y)); blue.add(bead(round([[-.41, -.02], [.41, -.02], [.41, 1.0], [-.41, 1.0]], .02, .8), 0, .028, .25)); for (const x of [-1.11, -.72, .72, 1.11]) { daisy(blue, x, .86, .262, .125, 8, .03); } for (let i = 0; i < 13; i++) if (abs(i - 6) > 1) blue.add(slab(box(.055, .055, .01, (i - 6) * .225, 1.24, 1.6), .38, .415, .01, 1));
  dark.facet([[-.37, 0, .02], [.37, 0, .02], [.37, 1.03, .02], [-.37, 1.03, .02]], .3); glow.facet([[-.15, .02, .05], [.15, .02, .05], [.13, .62, .05], [-.13, .62, .05]], 1); glow.facet([[-.13, .62, .05], [.13, .62, .05], [0, .76, .05]], 1); put(pool, 'ziggurat temple', { color: c, rim: blue, '#3d1d0f': dark, '#7a3a14': glow });
  const g = daisy(new Cut(), 0, 0, .10, .30, 8, .10), plate = lathe([[.36, 0, .4], [.36, .07], [.33, .10], [.31, .085, .6], [0, .085, .8]], 28); put(pool, 'ziggurat rosette', { color: g, rim: plate });
  const m = new Cut(), at = i => { const a = -PI - .3 + (PI + .6) * i / 24, w = .20 * sin(PI * i / 24) ** .8, p = (r, z) => [cos(a) * r, sin(a) * r, z]; return [p(.40, 0), p(.40 - w * .45, .03 + w * .4), p(.40 - w, 0)]; }; for (let i = 0; i < 24; i++) { const a = at(i), b = at(i + 1); for (const [q, r] of [[1, 0], [2, 1]]) m.facet([a[q], a[r], b[r], b[q]]); } put(pool, 'ziggurat moon', { color: m });
  const lamp = new Cut(); lamp.add(lathe([[.03, 0], [.09, .02, .6], [.17, .10], [.18, .15], [.15, .15], [.10, .10, .5], [0, .08, .4]], 18), T(0, -.14, .12, 0, 1, -PI / 2)); for (const x of [-.16, .16]) rod(lamp, [[x, .01, .12, .008], [x * .3, .38, .12, .008], [0, .5, .12, .010]], 5); rod(lamp, [[0, .5, .12, .010], [0, .95, .12, .010]], 5); put(pool, 'ziggurat lamp', { color: lamp });
}

/* ---------- the carrier ---------- */
function carrier(pool) {
  const skin = new Cut(), hair = new Cut(), white = new Cut(), band = new Cut(), D = .15;
  blob(skin, .005, .118, D, .092, .112, .092, 0, 18); blob(skin, .030, .062, D, .072, .062, .080, .2); blob(skin, .098, .096, D, .034, .020, .024, -.35, 10); blob(skin, .086, .122, D, .022, .044, .022, .15, 10); blob(skin, .084, .053, D, .020, .010, .026, 0, 8); blob(skin, .080, .036, D, .020, .012, .024, 0, 8); blob(skin, -.030, .098, D + .088, .017, .030, .012, .1, 8); rod(skin, [[-.012, -.02, D, .036], [0, .05, D, .034]], 8);
  blob(hair, -.022, .150, D - .004, .104, .094, .106, .25, 18); blob(hair, -.072, .088, D - .004, .056, .078, .088, 0, 14); blob(hair, -.115, .072, D, .044, .048, .048, 0, 10); hair.knead((x, y) => .0035 * sin((x * .9 + y * .5) * 150)); blob(hair, .048, .118, D + .083, .036, .023, .010, 0, 10); rod(hair, [[.018, .150, D + .088, .006], [.048, .161, D + .082, .007], [.078, .150, D + .064, .005]], 6);
  blob(white, .050, .117, D + .091, .029, .016, .008, 0, 10); blob(hair, .057, .117, D + .098, .013, .0135, .006, 0, 8);
  const belt = []; for (let i = 0; i <= 10; i++) { const a = 1.25 - i * .245, x = -.022 + .110 * sin(a), y = .150 + .055 * sin(a * .9) - .012; belt.push([x, y + .004, D + .108 * cos(a) * .98 + .004, .011]); } rod(band, belt, 6); blob(band, -.030, .060, D + .092, .013, .013, .010, 0, 8);
  pair(pool, 'ziggurat head', { color: skin, [INK]: hair, [SHELL]: white, rim: band });
  const body = new Cut(), sash = new Cut(); blob(body, 0, .080, D, .066, .125, .062, 0, 16); blob(body, -.004, .150, D, .078, .062, .066, 0, 16); body.soot((x, y) => .75 + .25 * ss(-.02, .08, y)); rod(sash, [[-.080, .180, D + .030, .016], [-.045, .150, D + .062, .020], [.005, .095, D + .070, .022], [.050, .035, D + .052, .020]], 7); put(pool, 'ziggurat body', { color: body, rim: sash });
  // a skirt of fleece: tufts in three rows
  const fl = new Cut(), prof = [], rows = 13; for (let i = 0; i <= rows; i++) { const t = i / rows; prof.push([.134 - .070 * t + .010 * (1 - t) * (1 - t), t * .235, .7 + .3 * t]); } lathe([[0, .012, .3], [.12, .004, .4], ...prof, [.05, .238]], 28, fl); fl.knead((x, y, z) => { const a = atan2(y, x), r = z / .235 * 3, f = r - Math.floor(r); return .012 * (1 - f) * (.55 + .45 * abs(sin(a * 7 + Math.floor(r) * 1.57))) - .006; }, .004); const sk = new Cut().add(fl, T(0, -.172, D, 0, [1, .80, .74], -PI / 2)); const be = new Cut().add(lathe([[.058, 0, .5], [.072, .004], [.074, .022], [.064, .030], [.05, .030, .5]], 18), T(0, -.018, D, 0, [1, .85, 1], -PI / 2)); blob(be, .02, -.004, D + .062, .018, .018, .010, 0, 8); put(pool, 'ziggurat skirt', { color: sk, rim: be });
  const limb = new Cut(); rod(limb, [[0, 0, .10, .036], [0, -.05, .10, .035], [0, -.115, .10, .027]], 9); put(pool, 'ziggurat limb', { color: limb });
  const arm = new Cut(); rod(arm, [[0, 0, .10, .031], [0, -.05, .10, .028], [0, -.10, .10, .021]], 9); blob(arm, 0, -.128, .10, .026, .032, .022, 0, 10); put(pool, 'ziggurat arm', { color: arm }); const foot = new Cut(), sole = new Cut(); blob(foot, .022, -.004, .10, .052, .021, .032, -.05, 10); foot.add(slab(box(.05, .006, .005, .024, -.025, 1.6), .07, .13, .005)); pair(pool, 'ziggurat foot', { color: foot });
  put(pool, 'ziggurat bead', { color: new Cut().add(ball(9), T(0, 0, .9, 0, [.62, .62, .55])) });
  const jar = [[0, 0, .4], [.040, 0, .5], [.046, .012], [.078, .045], [.100, .088], [.096, .128], [.066, .165], [.044, .182], [.042, .200], [.062, .218], [.066, .228], [.056, .232], [.036, .215, .3], [0, .205, .2]], ring = (r, z, h) => lathe([[r, z - h, .6], [r + .007, z - h * .5], [r + .007, z + h * .5], [r, z + h]], 22); const J = new Cut().add(lathe(jar, 22), T(0, 0, D, 0, 1, -PI / 2)), R = new Cut(); for (const [r, z, h] of [[.098, .104, .012], [.090, .066, .006], [.084, .142, .006], [.062, .224, .007]]) R.add(ring(r, z, h), T(0, 0, D, 0, 1, -PI / 2)); put(pool, 'ziggurat jar', { color: J, rim: R });
  const ch = new Cut(), lap = new Cut(); ch.add(lathe([[.10, 0, .5], [.10, .03], [.085, .045], [.066, .034, .6]], 16)); blob(lap, 0, 0, .03, .068, .068, .040, 0, 12); blob(ch, 0, 0, .06, .026, .026, .018, 0, 8); put(pool, 'ziggurat charm', { color: lap, rim: ch });
}
/** A scorpion as it is on the boundary stones: all claws and sting. */
function scorpion(pool) {
  const c = new Cut(), r = new Cut(), D = .12; for (let i = 0; i < 6; i++) blob(c, -.165 + i * .058, .105 + .010 * sin(i * .8), D, .044, .044 + .004 * i, .070 + .007 * i, -.12, 10); blob(c, .155, .112, D, .062, .050, .080, .1, 12);
  for (const [z, y, s] of [[D - .05, .055, .9], [D + .055, 0, 1]]) { const X = .285, Y = .150 + y; rod(c, [[.17, .11 + y * .5, z, .020], [.225, .080 + y, z + .012, .022], [X - .03, Y - .02, z, .026]], 7); blob(c, X, Y, z, .058 * s, .046 * s, .040, .7, 12); rod(c, [[X - .01, Y + .035, z, .026 * s], [X + .030, Y + .082 * s, z, .022 * s], [X + .085, Y + .096 * s, z, .014 * s], [X + .120, Y + .070 * s, z, .004]], 7); rod(c, [[X + .035, Y - .005, z, .022 * s], [X + .085, Y + .005, z, .016 * s], [X + .122, Y + .040 * s, z, .004]], 7); }
  blob(r, .188, .142, D + .060, .014, .014, .012, 0, 8); for (let i = 0; i < 5; i++) blob(r, -.140 + i * .058, .140 + i * .003, D + .048, .008, .015, .012, 0, 6); c.soot((x, y) => .55 + .45 * ss(.04, .14, y)); pair(pool, 'ziggurat scorpion', { color: c, rim: r });
  const t = new Cut(), s = new Cut(), P = [[0, 0], [-.066, .035], [-.112, .098], [-.118, .176], [-.080, .244], [-.012, .278]]; P.forEach(([x, y], i) => blob(t, x, y, .10, .043 - .002 * i, .050 - .003 * i, .046 - .002 * i, [1.2, .9, .4, 0, -.7, -1.2][i], 10)); blob(s, .040, .276, .10, .036, .030, .030, -.3, 10); rod(s, [[.055, .272, .10, .020], [.095, .250, .10, .013], [.112, .206, .10, .003]], 7); pair(pool, 'ziggurat tail', { color: t, rim: s });
  for (const q of [0, 1]) { const l = new Cut(); for (let i = 0; i < 4; i++) { const x = -.10 + i * .072, e = (i + q) & 1 ? .034 : -.026, o = (i - 1.5) * .045; rod(l, [[x, .10, D + .055, .017], [x + o + e * .5, .150, D + .095, .016], [x + o * 1.7 + e, .075, D + .110, .013], [x + o * 2 + e * 1.3, .005, D + .095, .006]], 6); } put(pool, 'ziggurat legs ' + q, { color: l }); }
  const g = new Cut(); for (let i = -2; i <= 2; i++) g.add(lathe([[.062, 0, .4], [.058, .05, .8], [.030, .20 - abs(i) * .02], [0, .33 - abs(i) * .035]], 6), T(i * .135, 0, .14 + (i & 1) * .05, 0, 1, -PI / 2)); g.add(slab(box(.33, .022, .01, 0, .02, 1.6), .06, .24, .01)); put(pool, 'ziggurat points', { color: g });
  const u = luck(5); put(pool, 'ziggurat crumb', { color: lump(() => .34 + .2 * u(), [1, .8, .7]) });
}

/* ---------- the tower. A hundred units of the board long, but the gate, which is a cell ---------- */
function babel(pool) {
  const arch = (w, y, h, r = .01) => { const P = [[-w, y], [w, y]]; for (let i = 0; i <= 6; i++) { const a = i * PI / 6; P.push([w * cos(a), h - w + w * sin(a)]); } return round(P, r, .9); };
  const win = new Cut(), pane = new Cut(); win.add(slab(arch(.092, -.03, .37, .018), 0, .08, .012, 2, [[arch(.060, .02, .332, .006), .002]])); wall(win, arch(.060, .02, .332, .006), [[0, 0, 1, 0, .2], [0, .078, 1, 0, .8], [.002, .08, .6, .7, .9]], -1); win.add(slab(box(.115, .022, .008, 0, -.02, .9), 0, .10, .01));
  { const P = arch(.062, .018, .334, .006), k = pane.v(0, .17, .014, 0, 0, 1, 1); for (const [x, y] of P) pane.v(x, y, .014, 0, 0, 1, .75); for (let i = 0; i < P.length; i++) pane.tri(k, k + 1 + i, k + 1 + (i + 1) % P.length); } put(pool, 'babel window', { color: pane, rim: win });
  // the gate: a shaft with a glazed band round it, between two piers, under a lintel with a row of discs
  const gate = low => { const st = low ? .8 : .4, out = box(.5, .5, .03, 0, 0, st), hole = box(.40, .40, .02, 0, 0, st), c = new Cut(), b = new Cut(), Z = .20; wall(c, out, edge(0, Z, .02, low ? 1 : 2, .3)); floor(c, out, .02, Z, [[hole, .012]]); wall(c, hole, [[0, .05, 1, 0, .4], [0, Z - .012, 1, 0, .85], [.012, Z, .5, .8, 1]], -1); floor(c, hole, 0, .05, [], .6);
    for (const x of [-.565, .565]) { c.add(slab(box(.07, .56, .015, x, .02, .8), 0, .30, .02)); c.add(slab(box(.09, .035, .012, x, .56, .8), 0, .35, .02)); } c.add(slab(box(.52, .055, .015, 0, .54, .8), 0, .27, .02)); c.soot((x, y) => .7 + .3 * ss(-.55, -.2, y));
    if (low) b.add(slab(box(.49, .03, .01, 0, .45, .9), .1, .215, .01)); else { bead(box(.462, .462, .02, 0, 0, st), 0, .024, Z, 3, b); for (let i = -4; i <= 4; i++) b.add(lathe([[.036, 0, .5], [.036, .012], [.02, .024], [0, .02, .7]], 9), T(i * .108, .54, .27)); } return { color: c, rim: b }; };
  put(pool, 'babel gate', gate(), gate(1));
  const star = new Cut(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, q = (t, r, z) => [sin(a + t) * r, cos(a + t) * r, z], r = i & 1 ? .33 : .42; for (const d of [-1, 1]) { const P = [q(0, r, .03), q(d * PI / 8, .15, .03), [0, 0, .15]]; star.facet(d > 0 ? [P[0], P[2], P[1]] : P); } } star.add(lathe([[.10, .06, .5], [.10, .13], [.07, .16], [0, .17]], 14)); put(pool, 'babel star', { color: star });
  const wallz = new Cut(), hole = new Cut(); for (const [x, w, h, d] of [[-.12, .30, .52, .30], [.24, .20, .36, .22]]) { wallz.add(slab(box(w, h / 2, .02, x, h / 2, .8), 0, d, .025)); wallz.add(slab(box(w + .02, .03, .012, x, h - .01, .8), 0, d + .03, .012)); hole.add(slab(arch(.055, .0, .23), d - .01, d + .008, .004), T(x - .05)); for (const u of [-.13, .10]) hole.add(slab(box(.028, .034, .008, x + u * w * 4, h * .7, .9), d - .01, d + .008, .004)); } put(pool, 'babel house', { color: wallz, rim: hole });
  const leaf = new Cut(), stem = new Cut(); rod(stem, [[0, 0, .12, .045], [.02, .28, .12, .034], [-.01, .62, .12, .030], [.01, .86, .13, .036]], 7); for (let i = 0; i < 7; i++) stem.add(ball(7), T(.012 * sin(i), .08 + i * .115, .13, 0, [.046, .012, .044])); for (let i = 0; i < 9; i++) { const a = -2.1 + i * .525, l = .40 - .05 * abs(i - 4) / 4, z = .16 + (i & 1) * .05, P = []; for (let k = 0; k <= 5; k++) { const t = k / 5; P.push([.01 + sin(a) * l * t, .87 + cos(a) * l * t - .30 * t * t, z + .05 * sin(t * PI), .030 * sin(PI * (.18 + .8 * t))]); } rod(leaf, P, 5); } for (const x of [-.04, .05]) blob(stem, x, .80, .2, .032, .045, .03, 0, 7); put(pool, 'babel palm', { color: leaf, rim: stem });
  for (const up of [0, 1]) { const c = new Cut(), h = new Cut(); c.add(lathe([[.085, 0, .5], [.088, .03], [.06, .17], [.05, .20], [0, .21]], 12), T(0, 0, .09, 0, [1, 1, .8], -PI / 2)); blob(h, 0, .255, .10, .045, .052, .046, 0, 10); for (const x of [-1, 1]) rod(h, up ? [[x * .05, .18, .1, .018], [x * .095, .25, .11, .016], [x * .085, .34, .11, .016]] : [[x * .05, .18, .1, .018], [x * .085, .12, .12, .016], [x * .03, .10, .16, .016]], 6); put(pool, up ? 'babel folk up' : 'babel folk', { color: c, rim: h }); }
  const rope = new Cut(); for (let i = 0; i < 4; i++) blob(rope, 0, -.375 + i * .25, .08, .10, .17, .08, .55, 7); put(pool, 'babel rope', { color: rope });
  // a cloud: many balls, but the light takes them for one soft thing
  const mist = new Cut(), puffs = [[-.70, .09, .10], [-.52, .16, .15], [-.30, .24, .21], [-.05, .30, .25], [.18, .25, .22], [.38, .17, .18], [.56, .13, .13], [.72, .07, .08], [-.40, .08, .14], [-.16, .10, .17], [.08, .09, .18], [.30, .08, .15]]; for (const [x, y, r] of puffs) blob(mist, x, y, .02, r * 1.15, r, r * .55, 0, 16);
  { const { p, n, a } = mist; for (let i = 0; i < p.length; i += 3) { let u = 0, v = 0, w = 0; for (const [x, y, r] of puffs) { const d = (p[i] - x) / (r * 1.15), e = (p[i + 1] - y) / r, f = (p[i + 2] - .02) / (r * .55), k = Math.exp(3.2 * (1 - d * d - e * e - f * f)); u += k * d / r; v += k * e / r; w += k * (f + .35) / r; } const l = hypot(u, v, w) || 1; n[i] = u / l; n[i + 1] = v / l; n[i + 2] = w / l; a[i / 3] = .62 + .38 * ss(-.05, .34, p[i + 1]); } }
  pair(pool, 'babel cloud', { color: mist });
  const bob = new Cut(); bob.add(lathe([[0, 0], [.03, .03], [.085, .16], [.085, .20], [.04, .23], [.02, .30], [0, .30]], 12), T(0, .16, .1, 0, 1, PI / 2)); put(pool, 'babel bob', { color: bob });
  put(pool, 'babel brick', { color: slab(box(.49, .49, .06, 0, 0, .8), 0, .62, .05, 1).knead((x, y, z) => .012 * sin(x * 9 + z * 7) * sin(y * 8 + 1)) });
}

export const sculpt = pool => { blocks(pool); temple(pool); carrier(pool); scorpion(pool); babel(pool); };
