// Sculptor I: the glazed bricks, the beam and the burning ball of Bricks, and the cut stones of Gems with the clay they lie on.
// Everything is cut at load from outlines and profiles. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';
import { cutOf } from '../games/gems.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The same luck every time. */
const luck = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the chisel (as in models-b.js) ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** One flat facet through these corners, seen from its left hand side. ao: one for all, or one for each. */
  facet(P, ao = 1) { const [a, b, c] = [P[0], P[1], P[2]], u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1, k = P.map((p, i) => this.v(...p, n[0] / l, n[1] / l, n[2] / l, ao[i] ?? ao)); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]); }
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) { v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]); }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  /** Push every point along its normal by a function of the place, and let the light follow. */
  knead(f, e = .012) {
    const { p, n } = this; for (let j = 0; j < p.length; j += 3) { const x = p[j], y = p[j + 1], z = p[j + 2], a = n[j], b = n[j + 1], c = n[j + 2], d = f(x, y, z), u = (f(x + e, y, z) - d) / e, v = (f(x, y + e, z) - d) / e, w = (f(x, y, z + e) - d) / e, q = u * a + v * b + w * c, A = a - u + q * a, B = b - v + q * b, C = c - w + q * c, l = Math.sqrt(A * A + B * B + C * C) || 1; p[j] += a * d; p[j + 1] += b * d; p[j + 2] += c * d; n[j] = A / l; n[j + 1] = B / l; n[j + 2] = C / l; }
    return this;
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
const box = (w, h = w, r = .05, x = 0, y = 0, step) => round([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], r, step);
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
/** Through a profile of [r, z, ao], round and round. Corners sharper than about forty degrees stay sharp. */
function lathe(prof, seg, c = new Cut()) {
  const n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); now.push(c.v(r[0] * C, r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
/** A lump with flat faces: a ball of few points, each at its own distance. */
function lump(f, s = [1, 1, 1], detail = 0) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, c = new Cut(), seen = new Map(), P = i => { const q = [p.getX(i), p.getY(i), p.getZ(i)], k = q.map(x => x.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, f()); const r = seen.get(k); return q.map((x, j) => x * r * s[j]); }; for (let i = 0; i < p.count; i += 3) c.facet([P(i), P(i + 1), P(i + 2)]); return c; }
const pool3 = (pool, name, parts, low) => pool.model(name, Object.fromEntries(Object.entries(parts).map(([k, c]) => [k, c.geo()])), low && Object.fromEntries(Object.entries(low).map(([k, c]) => [k, c.geo()])));

/* ---------- light of their own: like the fires in models-c.js, these models bring their paint along ---------- */
const HEAD = /* glsl */`attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform float uTime, uClear; uniform vec3 uEye, uKey; varying vec3 vW, vL, vM, vE, vK; varying vec4 vFx; varying float vS;
void main() { vec4 p = vec4(position, 1.); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vec3 x = vec3(iR0.x, iR1.x, iR2.x), y = vec3(iR0.y, iR1.y, iR2.y), z = vec3(iR0.z, iR1.z, iR2.z), e = uEye - vec3(iR0.w, iR1.w, iR2.w); float q = dot(x, x);
  vL = position; vM = normal; vE = vec3(dot(e, x), dot(e, y), dot(e, z)) / q; vK = vec3(dot(uKey, x), dot(uKey, y), dot(uKey, z)) / sqrt(q); vS = ao; vFx = iFx; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FADE = /* glsl */`uniform vec3 uEye; uniform float uClear, uTime; varying vec3 vW, vL, vM, vE, vK; varying vec4 vFx; varying float vS;
float seen() { vec3 w = vW; float z = min(w.z, uEye.z * .93); vec3 e = uEye + (vec3(w.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, w.z) * (1. - vFx.w) * uClear; cut = max(cut, 1. - smoothstep(.12, .42, distance(w, uEye))); return 1. - max(vFx.x, cut); }`;
const PAINT = {
  /** What goes on inside a cut stone: the eye's ray goes in through a facet, off the hidden facets underneath, and comes out towards the lamp or towards the dark.
      It multiplies the light that already lies on the stone, so a gem in the shade stays in the shade. ao carries how many sides the underside has. */
  cut: FADE + /* glsl */`
void main() {
  float k = seen() * smoothstep(.05, .018, max(fwidth(vL.x), fwidth(vL.y))); if (vM.z > .98) k *= smoothstep(.238, .262, max(abs(vL.x), abs(vL.y))); if (k < .01) discard;
  vec3 V = normalize(vE - vL), n = normalize(vM), d = refract(-V, n, .56), p = vL, L = normalize(vK); float m = floor(vS + .5), path = 0.;
  for (int b = 0; b < 3; b++) {
    float t = d.z > 1e-3 ? (.33 - p.z) / d.z : 9.; vec3 w = vec3(0.);
    for (float j = 0.; j < 16.; j++) { if (j >= 2. * m) break; float a = (j * .5 + .25) / m * 6.28318 + 1.5708, o = mod(j, 2.), f = o < .5 ? .72 : .78; vec3 q = vec3(cos(a) * sin(f), sin(a) * sin(f), -cos(f)); float c = dot(d, q); if (c > 1e-3) { float h = -dot(p - vec3(0., 0., -.40), q) / c; if (h > 1e-3 && h < t) { t = h; w = q; } } }
    p += d * min(t, 2.); path += min(t, 2.); if (dot(w, w) < .5) break; d = reflect(d, w);
  }
  vec3 o = normalize(vec3(d.xy * 1.45, abs(d.z) + .05)), S = vec3(dot(o, normalize(L + vec3(.05, 0., 0.))), dot(o, L), dot(o, normalize(L - vec3(.05, 0., 0.)))), R = normalize(vec3(-L.x * .9 + .2, .5, .62));
  vec3 g = pow(max(S, 0.), vec3(9.)) * 3.4 + pow(max(S, 0.), vec3(60.)) * 7. + pow(max(dot(o, R), 0.), 14.) * 2.6 + pow(max(dot(o, normalize(vec3(.75, -.35, .55))), 0.), 18.) * 2.2 + smoothstep(.55, 1., o.z) * .35; g *= exp(-path * .22);
  gl_FragColor = vec4(g * (1. + vFx.y) * k * FORCE, mix(1., KEPT, k)); }`.replace('FORCE', '1.5').replace('KEPT', '.42'),
  /** A coal that never goes out: white where the crust has opened, red where it closes, and it rolls. */
  coal: FADE + /* glsl */`
float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() { if (seen() < .5) discard; vec3 p = vL - vec3(0., 0., .5), V = normalize(vE - vL); float t = uTime, f = max(dot(normalize(vM), V), 0.), a = n3(p * 7. + t * .5) * .6 + n3(p * 15. - t * .9) * .4, open = smoothstep(.62, .30, abs(a - .5) * 3.4);
  vec3 c = mix(vec3(.95, .13, .015), vec3(1.5, .62, .12), open); c = mix(c, vec3(2.6, 1.75, .85), open * smoothstep(.35, .95, f)); c *= .55 + .75 * f; gl_FragColor = vec4(c * vFx.y, 1.); }`,
  /** Light that runs out along a row. The whole part of glow says where it began, in hundredths of the row, the rest how far on it is. */
  ray: FADE + /* glsl */`
void main() {
  float t = fract(vFx.y), from = floor(vFx.y) * .01 - .5, d = abs(vL.x - from), y = abs(vL.y), out1 = 1.15 * sqrt(t), body = smoothstep(out1, out1 - .30, d) * smoothstep(.5, .485, abs(vL.x)), w = mix(.030, .006, smoothstep(0., out1, d)) * (1. - t * .6), fade = (1. - t) * (1. - t);
  float core = exp(-y * y / (w * w * .30)), halo = exp(-y * y / (w * w * 7.)) * smoothstep(.098, .04, y), head = exp(-pow((d - out1 + .22) * 9., 2.)) * .8, star = exp(-dot(vec2(d, y), vec2(d, y)) * 420.) * 1.6;
  vec3 c = vec3(2.6, 2.1, 1.25) * core * (body + head * body) + vec3(1.05, .60, .14) * halo * body * .75 + vec3(1.3, .85, .35) * star; float k = seen() * fade; if (k * max(c.r, c.g) < .004) discard; gl_FragColor = vec4(c * k, 1.); }`,
};
/** Give a model its own paint. It borrows the clock, the eye and the lamp from the stone. The alpha of the picture says how sharp it is (post.js): light leaves it alone. */
function kindle(pool, name, paint, how, order) {
  if (!pool.alone) return; const { uTime, uEye, uClear, uKey } = pool.mat.uniforms, m = new THREE.ShaderMaterial({ vertexShader: HEAD, fragmentShader: PAINT[paint], uniforms: { uTime, uEye, uClear, uKey }, transparent: true, depthWrite: false, toneMapped: false, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...how });
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, order);
  const r = pool.r3, was = r?.getRenderTarget?.(); if (!r?.compile) return; r.setRenderTarget(pool.ahead ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); r.compile(pool.apart.at(-1).mesh, new THREE.PerspectiveCamera(), pool.scene); r.setRenderTarget(was);      // the driver has it before the first stone bursts, not in the middle of it
}

/* ---------- bricks ---------- */
const TALL = .50, DEEP = .03, IN = .395, OUT = .485;      // a brick: how tall, how deep its board lies in it, half as wide as that board, half as wide as itself
function brick(low, broken) {
  const step = low ? .8 : .4, out = broken ? round([[-OUT, -OUT], [.10, -OUT], [.17, -.41], [.29, -.445], [.33, -OUT], [OUT, -OUT], [OUT, .20], [.44, .27], [.455, .37], [.36, .43], [.33, OUT], [-OUT, OUT]], .035, step) : box(OUT, OUT, .055, 0, 0, step), inn = box(IN, IN, .03, 0, 0, step), c = new Cut(), b = .038;
  wall(c, out, edge(0, TALL, b, low ? 1 : 3, .2)); floor(c, out, b, TALL, [[inn, .012]]); wall(c, inn, [[0, TALL - DEEP, 1, 0, .4], [0, TALL - .012, 1, 0, .85], [.012, TALL, .5, .8, 1]], -1); floor(c, inn, 0, TALL - DEEP, [], .55);
  if (!low) c.knead((x, y, z) => .0035 * sin(x * 21 + y * 7) * sin(y * 17 - z * 11) - (z < TALL - .01 && hypot(x, y) > IN ? .002 : 0));      // pressed by hand, glazed and fired: never quite straight
  return c;
}
/** A dark crack drawn over the glaze: a band as wide as w that follows points on the upper face and runs down the side. */
function crack(c, P, w, z) { for (let i = 0; i + 1 < P.length; i++) { const [x, y] = P[i], [u, v] = P[i + 1], l = hypot(u - x, v - y), nx = -(v - y) / l * w, ny = (u - x) / l * w, a = i ? 1 : .2, b = i + 2 < P.length ? 1 : .2; c.facet([[x + nx * a, y + ny * a, z], [x - nx * a, y - ny * a, z], [u - nx * b, v - ny * b, z], [u + nx * b, v + ny * b, z]], .1); } }
/** A daisy of eight petals in relief on the side that looks at you, as on the gate at Babylon. */
function daisy(c, r = .135, z = TALL * .47) {
  const y = -OUT, up = (a, q, h) => [sin(a) * q, y - h, z + cos(a) * q]; for (let i = 0; i < 8; i++) { const a = i * PI / 4, tip = up(a, r, .004), rib = up(a, r * .72, .026), foot = up(a, r * .30, .014), l = up(a - .36, r * .80, .003), k = up(a + .36, r * .80, .003); c.facet([foot, rib, l], .8); c.facet([l, rib, tip], .9); c.facet([tip, rib, k], .9); c.facet([k, rib, foot], .8); }
  for (let i = 0; i < 8; i++) c.facet([up((i + 1) * PI / 4, r * .27, .010), up(i * PI / 4, r * .27, .010), [0, y - .034, z]]); return c;
}
function bricks(pool) {
  const whole = brick(), plain = brick(1), ring = low => bead(box(OUT, OUT, .055, 0, 0, low ? .8 : .4), .052, .017, TALL - .003, low ? 2 : 4);
  pool3(pool, 'bricks brick', { color: whole, rim: daisy(ring()) }, { color: plain, rim: ring(1) });
  const strap = low => { const c = ring(low), nail = lathe([[.021, 0, .6], [.019, .010], [.011, .017], [0, .019]], 8), q = slab(round([[-.115, 0], [0, 0], [0, .115], [-.045, .115], [-.045, .045], [-.115, .045]].map(([a, b]) => [a, b - .115]), .014, low ? 2 : .8), TALL - .07, TALL + .028, .012, low ? 1 : 2); if (!low) c.add(daisy(new Cut())); for (const [x, y, r] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) { c.add(q, T(x * (OUT + .008), y * (OUT + .008), 0, r * PI / 2)); if (!low) c.add(nail, T(x * (OUT - .028), y * (OUT - .028), TALL + .027)); } return c; };
  pool3(pool, 'bricks hard', { color: whole, rim: strap() }, { color: plain, rim: strap(1) });
  const torn = new Cut(), z = TALL + .0025; crack(torn, [[.17, -.42], [.13, -.40]], .02, z); crack(torn, [[.20, -.425], [.205, -.395]], .016, z); crack(torn, [[-.49, .12], [-.45, .16], [-.42, .10], [-.39, .13]], .011, z); crack(torn, [[-.10, .49], [-.14, .45], [-.09, .42], [-.12, .39]], .012, z); crack(torn, [[-.49, -.30], [-.44, -.27], [-.39, -.31]], .008, z);
  pool3(pool, 'bricks cracked', { color: brick(0, 1), '#17120f': torn }, { color: brick(1, 1), '#17120f': torn });

  // the bar: as long as it has to be, of pieces one unit long; the first and the last wear caps
  const half = .56, H = .92, across = [[-half, 0, .3], [-half, .5, .8], [-half + .05, .72], [-half + .20, .86], [-.20, H], [-.17, H - .05, .5], [.17, H - .05, .5], [.20, H], [half - .20, .86], [half - .05, .72], [half, .5, .8], [half, 0, .3]];
  const run = (L, P) => { const c = new Cut(); for (let i = 0; i + 1 < P.length; i++) { const [y, z, a = 1] = P[i], [Y, Z, A = 1] = P[i + 1]; c.facet([[-L, Y, Z], [-L, y, z], [L, y, z], [L, Y, Z]], [A, a, a, A]); } return c; };
  const gem = new Cut(); for (const s of [-1, 1]) for (const t of [-1, 1]) gem.facet(s * t > 0 ? [[0, 0, H + .05], [s * .34, 0, H - .05], [0, t * .15, H - .05]] : [[0, 0, H + .05], [0, t * .15, H - .05], [s * .34, 0, H - .05]]);
  for (const s of [-1, 1]) for (const y of [-.36, .36]) gem.add(lathe([[.052, 0, .5], [.046, .025], [0, .042]], 8), T(s * .25, y, .855));
  pool3(pool, 'bricks beam', { color: run(.525, across), rim: gem }, { color: run(.525, [[-half, 0, .3], [-half, .5], [-.36, .86], [.36, .86], [half, .5], [half, 0, .3]]) });
  const cap = () => { const c = new Cut(), g = new Cut(); for (const [x0, x1, r] of [[-.42, -.24, 1.08], [-.20, -.12, 1.05]]) { const P = across.map(([y, z, a]) => [y * r, z * r, a]); g.add(run((x1 - x0) / 2, P), T((x0 + x1) / 2)); for (const e of [x0, x1]) { const s = e === x1 ? 1 : -1, k = P.map(([y, z]) => g.v(e, y, z, s, 0, 0, .8)); for (let i = 2; i < k.length; i++) s > 0 ? g.tri(k[0], k[i - 1], k[i]) : g.tri(k[0], k[i], k[i - 1]); } }
    c.add(run(.16, across), T(.02)); const R = [[1, 0], [1.02, .10], [.94, .24], [.74, .36], [.42, .44], [0, .47]], rows = []; for (const [k, x] of R) rows.push(across.map(([y, z, a]) => [.16 + x, y * k, H * .42 + (z - H * .42) * k, a])); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < across.length; j++) { const A = rows[i][j], B = rows[i][j + 1], D = rows[i + 1][j], E = rows[i + 1][j + 1]; c.facet(i + 2 < rows.length ? [B, A, D, E].map(p => p.slice(0, 3)) : [B, A, D].map(p => p.slice(0, 3)), .95); }
    return [c, g]; };
  const [c, g] = cap(); pool3(pool, 'bricks cap', { color: c, rim: g });

  const r = luck(5); pool3(pool, 'bricks shard', { color: lump(() => .30 + .22 * r(), [1, .8, .62]) });
  pool3(pool, 'bricks spark', { light: lump(() => .5) });
  const ball = low => { const p = []; for (let i = 0, n = low ? 6 : 14; i <= n; i++) { const a = -PI / 2 + PI * i / n; p.push([max(0, cos(a) * .5), .5 + sin(a) * .5, 1]); } return lathe(p, low ? 10 : 24); };
  pool3(pool, 'bricks ball', { color: ball() }, { color: ball(1) }); kindle(pool, 'bricks ball', 'coal', { transparent: false, depthWrite: true }, 0);
  pool3(pool, 'bricks cup', { color: lathe([[.62, 0, .4], [.66, .16], [.60, .24], [.52, .24], [.48, .16, .5], [.40, .08, .4], [0, .06, .4]], 20) });
}

/* ---------- gems ---------- */
const FOOT = .08, DISH = .300;      // the girdle's height; where the board lies in the table
function gems(pool) {
  for (let k = 0; k < 6; k++) {
    const { F, T: table, G } = cutOf(k), c = new Cut(), q = ([x, y, z]) => [x / 1000 - .5, .5 - y / 1000, FOOT + z / 1000], up = P => { const a = P.map(q); const u = [a[1][0] - a[0][0], a[1][1] - a[0][1]], w = [a[2][0] - a[0][0], a[2][1] - a[0][1]]; return u[0] * w[1] - u[1] * w[0] > 0 ? a : a.reverse(); };
    for (const f of F) { const P = up(f); c.facet(P, P.map(p => .72 + .28 * ss(FOOT, FOOT + .2, p[2]))); }
    const g = up(G), t = up(table), n = g.length, m = t.length; for (let i = 0; i < n; i++) { const a = g[i], b = g[(i + 1) % n]; c.facet([[a[0] * .93, a[1] * .93, 0], [b[0] * .93, b[1] * .93, 0], b, a], [.35, .35, .8, .8]); }
    for (let i = 0; i < m; i++) { const a = t[i], b = t[(i + 1) % m]; c.facet([a, b, [b[0], b[1], DISH], [a[0], a[1], DISH]], [1, 1, .6, .6]); } c.facet(t.map(p => [p[0], p[1], DISH]), .75);
    pool3(pool, 'gems ' + k, { color: c }); const fire = new Cut(), m2 = [8, 4, 8, 8, 8, 6][k]; for (const f of F) fire.facet(up(f), m2); fire.facet(t.map(p => [p[0], p[1], DISH]), m2); pool3(pool, 'gems fire ' + k, { color: fire }); kindle(pool, 'gems fire ' + k, 'cut', { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, 2);
    // the setting: a band of gold round it, and claws
    const o = g.map((p, i) => { const a = g[(i + n - 1) % n], b = g[(i + 1) % n], d = [b[1] - a[1], a[0] - b[0]], l = hypot(...d); return [p[0], p[1], d[0] / l, d[1] / l]; }), s = new Cut(); wall(s, o, [[-.075, 0, 1, 0, .4], [-.075, .10, 1, 0, .9], [-.062, .125, .7, .7, 1], [-.03, .13, 0, 1, 1], [-.012, .115, -.6, .8, .7], [-.004, .06, -1, 0, .4]]);
    for (let i = 0; i < 4; i++) { const w = PI / 4 + i * PI / 2, j = o.reduce((best, p, e) => (p[0] * cos(w) + p[1] * sin(w) > o[best][0] * cos(w) + o[best][1] * sin(w) ? e : best), 0), p = o[j]; s.add(lathe([[.05, 0, .5], [.05, .13], [.043, .165], [.024, .185], [0, .19]], 10), T(p[0] + p[2] * .02, p[1] + p[3] * .02)); }
    pool3(pool, 'gems gold ' + k, { color: s });
  }
  // where a gem lies: a dish in the floor, or a seal of clay
  const S = box(.5, .5, .05), D = box(.42, .42, .10), dish = new Cut(), lip = bead(box(.455, .455, .09), 0, .010, .180, 3); wall(dish, S, [[0, .10, 1, 0, .4], [0, .165, 1, 0, .8], [.015, .18, .3, .9, 1]]); floor(dish, S, .015, .18, [[D, .012]]);
  wall(dish, D, [[.10, .075, .1, 1, .62], [.03, .095, .5, .8, .5], [0, .13, .9, .4, .6], [0, .168, 1, 0, .85], [.012, .18, .4, .9, 1]].map(r => [-r[0], ...r.slice(1)]).map(r => [r[0] === -.012 ? .012 : r[0], ...r.slice(1)]), -1); floor(dish, D, .10, .075, [], .66);
  pool3(pool, 'gems socket', { color: dish, rim: lip });
  pool3(pool, 'gems seal', { color: seal(30) }, { color: seal(12) });
  const beam = new Cut(); beam.facet([[-.5, -.1, 0], [.5, -.1, 0], [.5, .1, 0], [-.5, .1, 0]]); pool3(pool, 'gems ray', { light: beam }); kindle(pool, 'gems ray', 'ray', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, 6);
  const m = bead(box(.47, .47, .07), 0, .018, .12, 4); pool3(pool, 'gems mark', { light: m });
  const r = luck(9); pool3(pool, 'gems splinter', { color: lump(() => .34 + .2 * r(), [1.25, .5, .42]) });
}
/** Wet clay pressed round a stone and left to dry: low under it, high in the four corners, with the marks of a reed. */
function seal(n) {
  const c = new Cut(), r = luck(3), marks = []; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 3; i++) marks.push([x * (.405 - .03 * r()) + (r() - .5) * .10, y * (.405 - .03 * r()) + (r() - .5) * .10, ...(a => [cos(a), sin(a)])(r() * TAU)]);
  const h = (x, y) => { const X = abs(x), Y = abs(y), far = max(X, Y); let z = .165 + .19 * ss(.60, .80, X + Y) + .045 * ss(.40, .455, far) + .010 * sin(x * 19 + y * 5) * sin(y * 23 - x * 4) + .006 * sin(x * 47 + 2) * sin(y * 41); if (X + Y > .6) for (const [a, b, C, D] of marks) { const u = (x - a) * C + (y - b) * D; if (u > -.045 && u < .045) z -= .05 * clamp(1 - abs((y - b) * C - (x - a) * D) / max(.020 * clamp((.045 - u) / .09), .002)) * ss(-.045, -.03, -abs(u)); } return z * (1 - ss(.455, .5, far) * .62); };
  const N = n + 1, k = c.a.length, at = Array.from({ length: N }, (_, i) => { const t = i / n * 2 - 1; return .5 * Math.sign(t) * (1 - (1 - abs(t)) ** 1.35); }), Z = new Float32Array(N * N), z = (i, j) => Z[clamp(j, 0, n) * N + clamp(i, 0, n)];      // finer towards the edges, where there is something to see
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) Z[j * N + i] = h(at[i], at[j]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (z(i + 1, j) - z(i - 1, j)) / (at[min(n, i + 1)] - at[max(0, i - 1)]), b = (z(i, j + 1) - z(i, j - 1)) / (at[min(n, j + 1)] - at[max(0, j - 1)]), l = hypot(a, b, 1), low = (z(i + 2, j) + z(i - 2, j) + z(i, j + 2) + z(i, j - 2)) / 4 - z(i, j); c.v(at[i], at[j], z(i, j), -a / l, -b / l, 1 / l, clamp(1 - low * 9, .3) * .40); }      // so little ao is dust to the shader: dry, and without a shine
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i; c.tri(a, a + 1, a + n + 2); c.tri(a, a + n + 2, a + n + 1); }
  return c;
}
export function sculpt(pool) { bricks(pool); gems(pool); }
