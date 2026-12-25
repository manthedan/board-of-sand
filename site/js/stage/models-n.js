// Sculptor N: the locusts, the barley and the slinger of Locusts; the moon boat and the broken rocks of The boat of the stars.
// Everything is cut at load from outlines, profiles and luck that is the same every time. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mixv = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const luck = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the chisel (as in models-b.js) ---------- */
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

/* ---------- paint of their own: wings, light, water (like the fires in models-c.js) ---------- */
const FADE = /* glsl */`uniform vec3 uEye, uKey; uniform float uClear, uTime; varying vec3 vW, vU; varying vec4 vFx; varying vec3 vCol; varying float vS;
float seen() { vec3 w = vW; float z = min(w.z, uEye.z * .93); vec3 e = uEye + (vec3(w.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, w.z) * (1. - vFx.w) * uClear; cut = max(cut, 1. - smoothstep(.12, .42, distance(w, uEye))); return 1. - max(vFx.x, cut); }`;
const HEAD = /* glsl */`attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform float uTime, uClear; uniform vec3 uEye, uKey; varying vec3 vW, vU, vCol; varying vec4 vFx; varying float vS;
void put(vec3 q) { vec4 p = vec4(q, 1.); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vFx = iFx; vCol = iCol.rgb; vU = normal; vS = ao; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const PAINT = {
  /** A wing: a skin as thin as breath between dark veins, that shows a colour of its own where the lamp runs along it. The normal carries where on the wing we are: along, across, and which wing.
      ao: which side, and which of three, one a little behind the other, for a wing that beats is never in one place only. The whole part of glow says whose wing it is, the rest how it beats. */
  wing: [HEAD + /* glsl */`
void main() {
  float n = floor(iFx.y), stir = iFx.y - n, on = 1. - step(.985, stir), side = sign(ao), late = abs(ao) - 1., hind = normal.z, t = uTime * mix(34., 62., stir) + n * 2.4 - late * .55 - hind * .5, a = .36 - hind * .16 + mix(.13, .62, stir) * on * sin(t), d = abs(position.x) - .33; vec3 p = position;
  if (abs(ao) < 4.) { p = vec3(side * (.33 + d * cos(a)), position.y, position.z + d * sin(a) - (position.y + .1) * .32 * on * cos(t) * mix(.3, 1., stir) * d * 2.); } put(p); }`,
  FADE + /* glsl */`
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float wire(float x, float w) { float d = abs(fract(x) - .5), f = fwidth(x); return mix(1. - smoothstep(w, w + f * 1.3 + .02, .5 - d), w * 2.2, smoothstep(.25, .8, f)); }
void main() {
  float k = seen(); if (k < .01) discard; vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(uEye - vW), L = normalize(uKey); if (dot(N, V) < 0.) N = -N; float u = vU.x, v = vU.y, hind = vU.z, lane = hind > .5 ? v * 9. : v * 5. + u * .7, id = floor(lane), late = abs(vS) < 4. ? abs(vS) - 1. : 0.;
  float vein = max(wire(lane, .055), wire((hind > .5 ? u * 7. : u * 15.) + hash(id) * 3., .05) * .75), rib = hind > .5 ? smoothstep(.90, .97, u) * .6 : smoothstep(.16, .05, v) + smoothstep(.93, .99, u); vein = clamp(max(vein, rib), 0., 1.);
  float spot = hind > .5 ? smoothstep(.55, .8, u) * .25 : smoothstep(.30, .62, hash(id + floor(u * 6.) * 7.)) * .35, lit = .30 + .70 * abs(dot(N, L)); float pleat = hind > .5 ? .75 + .5 * abs(fract(lane) - .5) * 2. : 1.;
  vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + dot(N, V) * 1.5 + u * .8 + v * .5)), H = normalize(L + V), skin = mix(vCol * vec3(.95, .56, .24), mix(vCol * vec3(1.0, .66, .30), vCol * vec3(.80, .82, .74), smoothstep(.15, .75, u)), hind) * lit * pleat;
  skin *= mix(vec3(1.), .45 + 1.2 * film, .22); vec3 c = mix(mix(skin, vec3(.13, .06, .02) * lit, spot), vec3(.11, .055, .022) * lit, vein); float s = max(dot(N, H), 0.), al = clamp(mix(.46, .26, hind) + spot * .5 + vein * .6, 0., .95), w = abs(vS) < 4. ? (late < .5 ? .62 : late < 1.5 ? .34 : .20) : 1.;
  vec3 flash = mix(vec3(.95, .80, .58), film * vec3(1.1, 1., .8), .42) * (pow(s, 70.) * 2.6 + pow(s, 16.) * .10) * (1. - vein * .5); al *= w * k; gl_FragColor = vec4(c * al * 1.25 + flash * w * k, al); }`, { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 4],
  /** What a thing that flies fast leaves in the eye. */
  streak: [HEAD + 'void main() { put(position); }', FADE + /* glsl */`
void main() { float y = position_y(), x = abs(vU.x) * 2.; float b = smoothstep(1., .0, x / mix(.25, 1., y)) * y * y; float k = seen() * b * vFx.y; if (k < .004) discard; gl_FragColor = vec4(vCol * k * .8, 1.); }`.replace('position_y()', 'vU.y'), { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide }, 5],
  /** What the boat slings: a small star with its light drawn out behind it. */
  bolt: ['', /* glsl */`
void main() { vec2 q = vU.xy; float d = length(q), a = abs(q.x), core = exp(-d * d * 300.), ray = exp(-a * 60.) * exp(-abs(q.y) * 13.) + exp(-abs(q.y) * 60.) * exp(-a * 17.) * .7, tail = q.y < 0. ? exp(-a * a / (.0006 + .0035 * (1. + q.y / .74))) * pow(clamp(1. + q.y / .74, 0., 1.), 1.7) * .55 : 0.;
  float k = seen() * vFx.y; vec3 c = vec3(1., .96, .86) * core * 3.2 + mix(vCol, vec3(1.), .3) * ray * 1.1 + mix(vCol, vec3(1., .5, .14), clamp(-q.y * 1.6, 0., 1.)) * (tail + exp(-d * 13.) * .4); if (k * max(c.r, c.b) < .004) discard; gl_FragColor = vec4(c * k, 1.); }`, 0, 6],
  /** A ring that runs out over still water. */
  ripple: ['', /* glsl */`
void main() { float d = length(vU.xy) * 2., w = fwidth(d) + .02, r = smoothstep(.91 - w, .955, d) * smoothstep(1., .965, d) + .22 * smoothstep(.40, .93, d) * smoothstep(1., .93, d), k = seen() * vFx.y * r; if (k < .003) discard; gl_FragColor = vec4(vCol * k, 1.); }`, 0, 3],
  /** The light round a star; whose star it is says when it trembles. */
  halo: ['', /* glsl */`
void main() { vec2 q = vU.xy * 2.; float d = length(q), n = floor(vFx.y), t = uTime * (1.1 + fract(n * .37)) + n * 2.4, w = .82 + .18 * sin(t * 2.3) * sin(t * 1.27 + n); vec2 a = abs(q), b = abs(vec2(q.x + q.y, q.x - q.y)) * .7071;
  float ray = exp(-a.x * 34.) * exp(-a.y * 4.6) + exp(-a.y * 34.) * exp(-a.x * 4.6), few = exp(-b.x * 40.) * exp(-b.y * 8.) + exp(-b.y * 40.) * exp(-b.x * 8.), k = seen() * smoothstep(1., .55, d) * w; vec3 c = vCol * (ray * .95 + few * .45 + exp(-d * 7.5) * .75) + vec3(1., .97, .9) * exp(-d * d * 260.) * 1.4; if (k * c.r < .003) discard; gl_FragColor = vec4(c * k, 1.); }`, 0, 5],
  /** A shield of light, thin as the skin of a bubble. */
  dome: ['', /* glsl */`
void main() { vec3 V = normalize(uEye - vW), N = normalize(vU); float e = pow(1. - clamp(dot(N, V), 0., 1.), 2.4), run = .72 + .28 * sin(N.z * 16. - uTime * 3.4 + 2. * sin(atan(N.y, N.x) * 3. + uTime * .8)), foot = smoothstep(.16, .0, N.z) * .8, k = seen() * vFx.y; vec3 film = .6 + .4 * cos(6.2832 * (vec3(0., .33, .67) + e * 1.3 + N.z)); gl_FragColor = vec4(vCol * film * (e * .85 * run + foot + .035) * k, 1.); }`, { side: THREE.FrontSide }, 6],
  /** The lamp of the boat on what drifts past it: the whole part of glow says where it stands, all round in 255 parts, the rest how near. It multiplies what is there, as light does. */
  lit: ['', /* glsl */`
void main() { vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, uEye - vW) < 0.) N = -N; float a = floor(vFx.y) / 255. * 6.2832, k = fract(vFx.y) * seen(); vec3 L = normalize(vec3(cos(a), sin(a), .42)); float d = max(0., dot(N, L)); if (d * k < .01) discard; gl_FragColor = vec4(vec3(1., .60, .26) * (d * d * 5. + d * 1.2) * k, 1.); }`, { blendSrc: THREE.DstColorFactor }, 2],
};
for (const k of ['bolt', 'ripple', 'halo', 'dome', 'lit']) { const p = PAINT[k]; p[0] = HEAD + 'void main() { put(position); }'; p[1] = FADE + p[1]; p[2] = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, ...p[2] }; }
/** Give a model its own paint. It borrows the clock, the eye and the lamp from the stone. The alpha of the picture says how sharp it is (post.js): light leaves it alone. */
function kindle(pool, name, paint) {
  if (!pool.alone) return; const { uTime, uEye, uClear, uKey } = pool.mat.uniforms, [vertexShader, fragmentShader, how, order] = PAINT[paint], m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime, uEye, uClear, uKey }, transparent: true, depthWrite: false, toneMapped: false, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...how });
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, order);
  pool.brew?.();
}

/* ---------- a locust ---------- */
const IN = .355, OUT = .425, TOP = .372, BED = .335;      // the stone it carries: half as wide as its board, half as wide as itself; how high its edge and its board lie
const tablet = low => {
  const st = low ? 2 : 5, out = box(OUT, OUT, .13, st), inn = box(IN, IN, .05, low ? 1 : 3), c = new Cut(), b = .05, rows = [[.07, .12, .8, -.6, .3], [0, .19, 1, 0, .7]]; for (let i = 0, n = low ? 1 : 3; i <= n; i++) { const f = i / n * PI / 2; rows.push([b * (1 - cos(f)), TOP - b + b * sin(f), cos(f), sin(f), 1]); }
  wall(c, out, rows); floor(c, out, b, TOP, [[inn, .012]]); wall(c, inn, [[0, BED, 1, 0, .45], [0, TOP - .012, 1, 0, .85], [.012, TOP, .5, .8, 1]], -1); floor(c, inn, 0, BED, [], .6);
  const g = new Cut(), r = .021, m = low ? 2 : 5, bead = []; for (let i = 0; i <= m; i++) { const f = i / m * PI; bead.push([-r * cos(f) + .004, .262 + r * sin(f) * .2 - r * cos(f) * .9 + .012, sin(f) * .9, -cos(f) * .4, 1]); }
  wall(g, out, [[.03, .222, 0, -1, .5], [-.022, .232, .7, -.7, .8], [-.030, .252, 1, 0, 1], [-.020, .274, .7, .7, 1], [.004, .280, 0, 1, .7]]); if (!low) for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) g.add(tube([[x * .425, y * .425, .20], [x * .418, y * .418, .33], [x * .372, y * .372, .388]], t => .026 - .010 * t, 6, 5)).add(ball(6, 4), T(x * .372, y * .372, .386, 0, .017));      // four claws hold it
  return { color: c, rim: g };
};
/** Head, tail, legs: all that is alive about it. */
function body(low) {
  const q = low ? 7 : 14, c = new Cut(), g = new Cut(), e = new Cut(), one = new Cut(), two = new Cut(), eye = new Cut();
  c.add(ball(q), T(0, -.505, .215, 0, [.165, .135, .175], -.25)); g.add(ball(low ? 6 : 10), T(0, -.590, .150, 0, [.095, .075, .125], -.35));      // skull and face
  if (!low) { for (const x of [-1, 1]) g.add(ball(6, 4), T(x * .045, -.640, .075, 0, [.030, .035, .045])); g.add(tube([[0, -.60, .345], [0, -.645, .26], [0, -.660, .17]], () => .012, 5, 5)); }
  eye.add(ball(low ? 6 : 12), T(.130, -.535, .275, .3, [.070, .092, .092], .2)); e.add(both(eye));
  one.add(tube([[.055, -.610, .30], [.12, -.74, .40], [.21, -.86, .40], [.31, -.95, .33]], t => .016 - .010 * t, low ? 3 : 5, low ? 4 : 12));
  c.add(tube([[-.33, -.375, .10], [-.25, -.415, .30], [0, -.435, .375], [.25, -.415, .30], [.33, -.375, .10]], t => .055 + .015 * sin(t * PI), low ? 5 : 8, low ? 6 : 16));      // the collar
  c.add(ball(q), T(0, 0, .16, 0, [.38, .42, .10]));      // what the stone rests on
  const n = 7, tail = [], band = new Cut(); for (let k = 0; k < n; k++) { const r0 = .205 * (1 - (k / n) ** 1.7 * .72), z = k * .072; tail.push([r0 * .90, z, .45], [r0, z + .018], [r0 * .985, z + .050], [r0 * .92, z + .070, .6]); if (!low) band.add(lathe([[r0 * .93, z + .058, .6], [r0 * 1.035, z + .066], [r0 * .93, z + .078, .6]], q)); } tail.push([0, n * .072 + .05]);
  const at = T(0, .37, .215, 0, [1, .88, 1], -PI / 2 + .16); c.add(lathe(tail, q), at); if (!low) g.add(band, at); one.add(tube([[.04, .86, .30], [.06, .93, .34], [.10, .97, .35]], t => .014 - .01 * t, 4, 3));
  // the great hind legs: a thigh like a club, a knee, a shin with thorns
  const hip = [.375, .06, .19], knee = [.560, .44, .47], heel = [.455, .86, .07]; two.add(lathe([[.030, 0, .6], [.062, .12], [.078, .32], [.070, .55], [.040, .80], [.028, .92], [.036, .97], [.028, 1.02], [0, 1.04]], low ? 5 : 9), along(hip, knee)); one.add(tube([knee, [.535, .60, .33], heel], t => .024 - .008 * t, low ? 3 : 6, low ? 2 : 6)); one.add(tube([heel, [.47, .93, .035], [.50, 1.00, .03]], t => .014 - .006 * t, 4, 3));
  if (!low) for (let k = 0; k < 5; k++) { const p = mixv([.545, .54, .38], heel, .1 + k * .17); one.add(lathe([[.010, 0], [0, .055]], 4), T(p[0], p[1], p[2], 0, 1, -.9, .5)); }
  for (const [a, b, d] of [[[.33, -.27, .14], [.50, -.42, .27], [.44, -.61, .02]], [[.36, -.04, .12], [.60, -.05, .23], [.66, .09, .0]]]) { one.add(tube([a, mixv(a, b, .6), b], t => .026 - .008 * t, low ? 3 : 6, 3)); one.add(tube([b, d], t => .017 - .008 * t, low ? 3 : 5, 2)); }
  one.add(ball(low ? 5 : 8), T(.355, -.12, .31, 0, [.06, .12, .06])); c.add(both(two)); g.add(both(one)); return { color: c, rim: g, '#8a2412': e };
}
/** Wings. tag: which side; far: how far they are cut (one alone lies flat). */
function wings(c, tag, nu, nv, lift = 0) {
  const side = Math.sign(tag), put = (hind, at) => { let was = null; for (let i = 0; i <= nu; i++) { const u = i / nu, now = []; for (let j = 0; j <= nv; j++) { const v = j / nv, [x, y, z] = at(u, v); now.push(c.v(side * x, y, z + lift, u, v, hind, tag)); } if (was) for (let j = 0; j < nv; j++) { c.tri(was[j], now[j], now[j + 1]); c.tri(was[j], now[j + 1], was[j + 1]); } was = now; } };
  put(1, (u, v) => { const a = -.10 + 1.22 * v, r = (.60 - .13 * v * v) * (1 - .035 * (1 - Math.abs(sin(v * 9 * PI)))) * u; return [.33 + cos(a) * r, -.04 + sin(a) * r, .335 + .02 * sin(v * 18 * PI) * u]; });
  put(0, (u, v) => { const w = .085 + .115 * sin(Math.min(1, u * 1.25) * PI * .62) * (1 - ss(.86, 1, u) * .75); return [.33 + u * .70, -.20 + u * .20 - .10 * sin(u * PI) + (v - .25) * w * 1.5, .365 + .035 * sin(v * PI) * (1 - u * .5)]; });
  return c;
}
const flat = c => { for (let i = 0; i < c.p.length; i += 3) c.p[i] -= .62; return c; };

function insects(pool) {
  const w = new Cut(); for (const s of [-1, 1]) for (let k = 3; k--;) wings(w, s * (1 + k), 9, 10); pool3(pool, 'locusts wings', { light: w }); kindle(pool, 'locusts wings', 'wing');
  pool3(pool, 'locusts loose wing', { light: flat(wings(new Cut(), 5, 9, 10, -.33)) }); kindle(pool, 'locusts loose wing', 'wing');
  pool3(pool, 'locusts tablet', tablet(), tablet(1)); pool3(pool, 'locusts body', body(), body(1));
  const shell = low => { const b = body(1), c = new Cut().add(b.color).add(ball(low ? 7 : 12), T(0, 0, .22, 0, [.36, .42, .16])); return { color: c, rim: b.rim }; }; pool3(pool, 'locusts husk', shell(), shell(1));
  // bronze over the stone, over the head, over the thighs
  const mail = low => {
    const c = new Cut(), g = new Cut(), o = box(.475, .475, .13, low ? 2 : 5), h = box(.392, .392, .07, low ? 1 : 3); wall(c, o, [[0, .24, 1, 0, .5], [0, .395, 1, 0, 1], [.022, .425, .5, .85, 1]]); floor(c, o, .022, .425, [[h, .012]]); wall(c, h, [[0, .355, 1, 0, .4], [0, .405, 1, 0, .8], [.012, .425, .5, .85, 1]], -1);
    c.add(lathe([[1, 0, .6], [.98, .30], [.80, .66], [.45, .92], [0, 1.02]], low ? 7 : 14), T(0, -.50, .235, 0, [.185, .160, .185], .35)); if (!low) { c.add(tube([[0, -.40, .43], [0, -.52, .455], [0, -.655, .345]], t => .020 - .006 * t, 6, 6)); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; g.add(ball(9, 5), T(cos(a) * .565, sin(a) * .565, .425, 0, [.046, .046, .030])); } for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) g.add(ball(7, 4), T(x * .434, y * .434, .425, 0, [.026, .026, .018])); }
    c.add(both(new Cut().add(lathe([[.072, .16, .6], [.096, .20], [.096, .52], [.078, .56, .6]], low ? 5 : 9), along([.375, .06, .19], [.560, .44, .47])))); return { color: c, rim: g };
  }; pool3(pool, 'locusts armour', mail(), mail(1));
  // the queen's: two pairs of horns, as the gods wear them
  const crown = low => { const c = new Cut(), g = new Cut(), h = new Cut(); c.add(lathe([[.155, 0, .5], [.170, .02], [.160, .06], [.145, .07], [.135, .05, .5]], low ? 8 : 18), T(0, -.47, .345, 0, 1, .25)); for (const k of [0, 1]) h.add(tube([[.12, -.48 + k * .05, .40 + k * .04], [.27 - k * .04, -.52 + k * .05, .44 + k * .06], [.39 - k * .07, -.56 + k * .04, .56 + k * .08], [.36 - k * .07, -.60 + k * .03, .72 + k * .08]], t => .040 * (1 - t * .85), low ? 4 : 8, low ? 4 : 12)); c.add(both(h)); g.add(ball(low ? 5 : 10), T(0, -.615, .385, 0, .046)); const o = box(.455, .455, .13, low ? 2 : 5); wall(c, o, [[.05, .365, -1, 0, .5], [.05, .392, -.7, .7, 1], [.035, .402, 0, 1, 1], [.02, .392, .7, .7, 1], [.02, .345, 1, 0, .5]].reverse()); return { color: c, rim: g }; };
  pool3(pool, 'locusts crown', crown(), crown(1));
}

/* ---------- the field, and who keeps it ---------- */
function barley(pool) {
  const ear = low => {
    const c = new Cut(), g = new Cut(), axis = t => [.022 * sin(t * 2.2), .06 + t * .84, .05 + .34 * t - .10 * t * t], grain = lathe([[0, -1, .7], [.55, -.72], [.95, -.15], [.90, .25], [.50, .78], [.12, 1.08]], low ? 4 : 7);
    c.add(tube([[0, 0, -.02], axis(.10), axis(.24), axis(.42)], t => .019 - .005 * t, low ? 3 : 6, low ? 3 : 8)); if (!low) { const leaf = (s, y) => { const p = t => [s * (.02 + .24 * sin(t * 1.7)), y + .30 * t - .10 * t * t, .08 + .16 * t - .22 * t * t]; for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, w = t => .030 * sin((t * .85 + .15) * PI), P = p(a), Q = p(b); const f = [[P[0], P[1] - w(a), P[2]], [Q[0], Q[1] - w(b), Q[2]], [Q[0], Q[1] + w(b), Q[2] + .012], [P[0], P[1] + w(a), P[2] + .012]]; g.facet(s > 0 ? f : f.slice().reverse()); g.facet(s > 0 ? f.slice().reverse() : f); } }; leaf(1, .10); leaf(-1, .16); }
    for (let k = 0; k < 9; k++) { const t = .42 + k * .062, p = axis(t), q = 1 - (k / 9) ** 3 * .45; for (const s of [-1, 0, 1]) { const x = p[0] + s * .052 * q, y = p[1] + (s ? 0 : .03), z = p[2] + (s ? 0 : .035), a = -s * .42; c.add(grain, T(x, y, z, a, [.034 * q, .034 * q, .064 * q], -PI / 2 + .30)); if (low && k % 2) continue; const far = .30 + .10 * cos(k * 2.1 + s), h = s * (.20 + .012 * k) + .05 * sin(k * 5 + s * 2); c.add(tube([[x + s * .02, y + .05, z + .02], [x + s * .02 + h * far * .5, y + .05 + far * .55, z + .07], [x + s * .02 + h * far * 1.25, y + .05 + far, z + .07]], u => .0062 * (1 - u * .8), 3, low ? 1 : 3)); } }
    return { color: c, rim: g };
  }; pool3(pool, 'locusts ear', ear(), ear(1));
  const stub = new Cut(); for (const [x, a, l] of [[0, .1, .26], [.03, -.5, .17], [-.03, .6, .14]]) stub.add(tube([[x, 0, -.02], [x + sin(a) * l * .5, l * .5, .05], [x + sin(a) * l, l, .09]], t => .019 - .004 * t, 6, 4)); pool3(pool, 'locusts stubble', { color: stub });
  // ploughed earth
  const c = new Cut(), r = luck(4), W = 72, H = 16, z = (i, j) => .010 + .010 * cos(j / H * TAU * 4) + .006 * sin(i * .37 + j) * sin(i * .13) + .005 * r(), P = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) P.push([i / W - .5, (j / H - .5) * .105, j === 0 || j === H ? -.02 : z(i, j)]);
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const at = (a, b) => P[clamp(b, 0, H) * (W + 1) + clamp(a, 0, W)], x = at(i + 1, j)[2] - at(i - 1, j)[2], y = at(i, j + 1)[2] - at(i, j - 1)[2], n = [-x / (2 / W), -y / (.21 / H), 1], l = hypot(...n), p = at(i, j); c.v(...p, n[0] / l, n[1] / l, 1 / l, .55 + .45 * ss(.0, .02, p[2])); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * (W + 1) + i; c.tri(k, k + 1, k + W + 2); c.tri(k, k + W + 2, k + W + 1); } pool3(pool, 'locusts field', { color: c });
  // where the last board lies, when the swarm has gone
  const o = box(.5, .5, .08, 4), n = box(.40, .40, .04, 3), s = new Cut(); wall(s, o, [[0, 0, 1, 0, .4], [0, .06, 1, 0, .9], [.02, .08, .5, .85, 1]]); floor(s, o, .02, .08, [[n, .012]]); wall(s, n, [[0, .06, 1, 0, .5], [0, .07, 1, 0, .8], [.012, .08, .5, .85, 1]], -1); floor(s, n, 0, .06, [], .7); pool3(pool, 'locusts seat', { color: s });
}
function slinger(pool) {
  // a small figure of clay in a skirt of wool, with the great eyes they all have
  const make = low => {
    const q = low ? 8 : 18, skin = new Cut(), wool = new Cut(), hair = new Cut(), eyes = new Cut(), blue = new Cut();
    wool.add(lathe([[.25, 0, .4], [.27, .03], [.245, .20], [.20, .38], [.165, .43], [.15, .425, .6]], q), T(0, 0, 0, 0, [1, .86, 1])); if (!low) for (let k = 0; k < 4; k++) { const n = 18, z0 = .045 + k * .095, r0 = .272 - k * .024; for (let i = 0; i < n; i++) { const a = (i + (k % 2) * .5) / n * TAU, w = TAU / n * .46, p = (e, r, z) => [cos(a + e) * r, sin(a + e) * r * .86, z]; wool.facet([p(-w, r0, z0 + .10), p(-w * .7, r0 + .028, z0 + .02), p(0, r0 + .036, z0 - .015), p(0, r0 + .012, z0 + .105)], [.7, 1, 1, .7]); wool.facet([p(0, r0 + .012, z0 + .105), p(0, r0 + .036, z0 - .015), p(w * .7, r0 + .028, z0 + .02), p(w, r0, z0 + .10)], [.7, 1, 1, .7]); } }
    skin.add(lathe([[.145, .42, .6], [.140, .50], [.175, .60], [.185, .655], [.150, .705], [.070, .735, .7], [.060, .76, .6]], q), T(0, 0, 0, 0, [1, .72, 1])); skin.add(ball(q), T(0, -.012, .835, 0, [.112, .118, .128])); skin.add(ball(6, 4), T(0, -.132, .825, 0, [.020, .030, .034]));
    hair.add(ball(q), T(0, .018, .862, 0, [.121, .122, .120])); hair.add(ball(low ? 6 : 10), T(0, .135, .84, 0, [.062, .055, .075])); if (!low) hair.add(lathe([[.112, 0, .6], [.124, .012], [.112, .026, .6]], 18), T(0, .002, .865, 0, 1, .1));
    for (const s of [-1, 1]) { eyes.add(ball(low ? 6 : 10, 5), T(s * .047, -.104, .842, 0, [.031, .022, .026])); blue.add(ball(low ? 5 : 8, 4), T(s * .046, -.122, .842, 0, [.014, .010, .016])); if (!low) hair.add(tube([[s * .012, -.124, .876], [s * .048, -.122, .884], [s * .085, -.100, .872]], () => .008, 4, 4)); }
    const arm = (a, b, d) => { skin.add(tube([a, mixv(a, b, .55), b], t => .048 - .012 * t, low ? 5 : 8, 5)); skin.add(tube([b, mixv(b, d, .5), d], t => .036 - .010 * t, low ? 5 : 8, 4)); skin.add(ball(low ? 5 : 8, 5), T(...d, 0, .034)); }; arm([.165, 0, .655], [.285, -.02, .77], [.115, .0, .935]); arm([-.165, 0, .655], [-.25, -.06, .52], [-.12, -.20, .50]);
    wool.add(ball(low ? 6 : 10), T(-.105, -.235, .455, 0, [.075, .065, .070])); if (!low) wool.add(tube([[-.16, .02, .70], [0, -.135, .62], [.13, -.10, .47]], () => .016, 5, 8));      // a bag of bullets, and its strap
    return { color: skin, rim: wool, '#1c1613': hair, '#efe3c6': eyes, '#22408c': blue };
  }; pool3(pool, 'locusts slinger', make(), make(1));
  const cord = new Cut(), shot = new Cut(); for (const e of [-1, 1]) cord.add(tube([[0, 0, 0], [.22, e * .022, .008], [.40, e * .055, 0], [.50, e * .02, -.01]], t => .008, 5, 8)); cord.add(ball(8, 5), T(.47, 0, -.012, 0, [.062, .070, .022])); shot.add(ball(8, 5), T(.47, 0, .016, 0, [.045, .062, .042])); pool3(pool, 'locusts cord', { color: cord, rim: shot });
  pool3(pool, 'locusts bullet', { color: lathe([[0, -.62], [.14, -.48], [.30, -.20], [.345, .05], [.26, .32], [.12, .52], [0, .62]], 12).geo ? new Cut().add(lathe([[0, -.62], [.14, -.48], [.30, -.20], [.345, .05], [.26, .32], [.12, .52], [0, .62]], 12), T(0, 0, .35, 0, 1, -PI / 2)) : null });
  const s = new Cut(); { const k = [[-.06, -.5, 0], [.06, -.5, 0], [.06, .5, 1], [-.06, .5, 1]].map(([x, y, v]) => s.v(x, y, 0, x / .12, v, 0)); s.tri(k[0], k[1], k[2]); s.tri(k[0], k[2], k[3]); } pool3(pool, 'locusts streak', { light: s }); kindle(pool, 'locusts streak', 'streak');
}

/* ---------- the night, and what drifts in it ---------- */
/** Closed loops, one behind the other, joined with a smooth skin. */
function loft(rows, c = new Cut(), ao = () => 1, ends = true) {
  const n = rows[0].length, m = rows.length, k = c.a.length, at = (i, j) => rows[clamp(i, 0, m - 1)][(j + n) % n]; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const p = at(i, j), a = at(i + 1, j), b = at(i - 1, j), d = at(i, j + 1), e = at(i, j - 1), u = a.map((x, q) => x - b[q]), w = d.map((x, q) => x - e[q]), N = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], l = hypot(...N) || 1; c.v(...p, N[0] / l, N[1] / l, N[2] / l, ao(i, j)); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = k + i * n + j, b = k + i * n + (j + 1) % n; c.tri(a, b, b + n); c.tri(a, b + n, a + n); } if (ends) { c.facet(rows[0].slice().reverse()); c.facet(rows[m - 1]); } return c;
}
/** A rock as it was broken: rings of corners, none like the other, flat between them; sawn off on top, where the board lies; and in some of its edges the fire that is still in it. */
function rock(seed, low) {
  const r = luck(seed), N = 10, HALF = .33, FACE = .48, turn = r(), ring = (z, k, half, rough, lift) => Array.from({ length: N }, (_, i) => { const a = (i + half + (r() - .5) * .42 + turn) / N * TAU, q = .548 + .030 * cos(4 * a + PI) + (r() - .5) * rough; return [cos(a) * q * k, sin(a) * q * k, z + (r() - .5) * lift]; });
  const R = [ring(.02, .55, 0, .10, .04), ring(.15, .93, .5, .09, .08), ring(.335, 1.03, 0, .06, .08), ring(FACE, .955, .5, .02, 0)]; for (const p of R[3]) { const l = hypot(p[0], p[1]), a = max(abs(p[0]), abs(p[1])), need = .365 / a * l; if (l < need) { p[0] *= need / l; p[1] *= need / l; } }
  const c = new Cut(), g = new Cut(), hot = new Cut(), lit = new Cut(), shade = z => .45 + .55 * ss(0, .34, z), face = P => { c.facet(P, P.map(p => shade(p[2]))); lit.facet(P); };
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const a = R[k], b = R[k + 1], j = (i + 1) % N, h = k % 2 ? (i + 1) % N : i; if (k % 2) { face([a[i], b[j], b[i]].map((p, q) => [a[i], b[(i + 1) % N], b[i]][q])); face([a[i], a[j], b[h]]); } else { face([a[i], a[j], b[i]]); face([a[j], b[j], b[i]]); } }
  const top = R[3].map(([x, y]) => { const l = hypot(x, y); return [x, y, x / l, y / l]; }), hole = box(HALF, HALF, .035, low ? 1 : 3), rim = box(HALF + .022, HALF + .022, .05, low ? 1 : 3); floor(c, top, 0, FACE, [[rim, 0]]); { const k = new Cut(); floor(k, top, 0, FACE, [[rim, 0]]); lit.add(k); }
  wall(g, rim, [[0, FACE - .01, 1, 0, .7], [0, FACE + .008, 1, 0, 1], [.006, FACE + .014, .3, .95, 1], [.022, FACE + .010, -.4, .9, 1]]); wall(c, hole, [[0, FACE - .025, 1, 0, .45], [0, FACE + .010, 1, 0, .8]], -1); floor(c, hole, 0, FACE - .025, [], .6);
  // the cracks: along an edge, over the rim and a little way over the sawn face
  const way = (P, w) => { for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), n = i > 1 ? new THREE.Vector3(0, 0, 1) : a.clone().add(b).setZ(.12).normalize(), d = b.clone().sub(a), s = new THREE.Vector3().crossVectors(n, d).normalize(), at = (v, k, e) => v.clone().addScaledVector(s, e * w[k]).addScaledVector(n, .006).toArray(); hot.facet([at(a, i, 1), at(a, i, -1), at(b, i + 1, -1), at(b, i + 1, 1)]); } };
  for (let k = 0, i = r() * N | 0; k < 4; k++, i += 2 + (r() * 2 | 0)) { const j = i % N, a = R[1][j], b = R[2][(j + (r() < .5 ? 1 : 0)) % N], t = R[3][j], l = hypot(t[0], t[1]), e = .40 / max(abs(t[0]), abs(t[1])) * l / l, m = [t[0] * (1 + e) / 2 + (r() - .5) * .05, t[1] * (1 + e) / 2 + (r() - .5) * .05, FACE]; way([a, b, t, m], [.004, .017, .013, .002]); }
  for (let i = 0; i < lit.p.length; i++) lit.p[i] += lit.n[i] * .0035; return { body: { color: c, rim: g }, hot: { color: hot }, lit: { light: lit } };
}
function night(pool) {
  for (let q = 0; q < 3; q++) { const a = rock(11 + q * 17), b = rock(11 + q * 17, 1); pool3(pool, 'stars rock ' + q, a.body, b.body); pool3(pool, 'stars seam ' + q, a.hot); pool3(pool, 'stars lit ' + q, a.lit); kindle(pool, 'stars lit ' + q, 'lit'); }
  // the boat: the moon on its back, seen from above; a lamp hangs between the horns
  const hull = low => {
    const n = low ? 14 : 40, c = new Cut(), g = new Cut(), mid = t => { const a = t * 1.86; return [sin(a) * .385, cos(a) * .385 - .13, .075 + .30 * abs(t) ** 2.8, sin(a), cos(a)]; }, wide = t => .010 + .128 * max(0, 1 - abs(t) ** 2.1) ** .85, S = [[0, -.62], [.62, -.38], [.98, .20], [.94, .46], [.74, .50], [.52, .22], [0, .02], [-.52, .22], [-.74, .50], [-.94, .46], [-.98, .20], [-.62, -.38]], loop = (t, k = 1) => { const [x, y, z, u, v] = mid(t), w = wide(t); return S.map(([o, h]) => [x + u * o * w * k, y + v * o * w * k, z + h * w * k]); };
    c.add(loft(Array.from({ length: n + 1 }, (_, i) => loop(-1 + 2 * i / n)), new Cut(), (i, j) => (j === 6 ? .55 : j === 5 || j === 7 ? .8 : 1)));
    for (const t of low ? [-.5, .5] : [-.80, -.52, -.24, .24, .52, .80]) g.add(loft([-.022, 0, .022].map((d, i) => loop(t + d, i === 1 ? 1.13 : 1.05)), new Cut())); for (const t of [-1, 1]) { const p = mid(t); g.add(ball(low ? 6 : 10), T(p[0], p[1], p[2], 0, .034)); }
    const a = mid(-.60), b = mid(.60); g.add(tube([[a[0], a[1], a[2] + .02], [0, -.075, .085], [b[0], b[1], b[2] + .02]], () => .012, low ? 4 : 7, low ? 4 : 12)); g.add(lathe([[0, .02, .6], [.05, .022], [.092, .06], [.104, .092], [.096, .096], [.070, .066, .6], [0, .05, .5]], low ? 8 : 20), T(0, -.075, .03));
    const p = []; for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, r = i % 2 ? .026 : .070; p.push([cos(q) * r, sin(q) * r]); } for (let i = 0; i < 16; i++) { const [x, y] = p[i], [X, Y] = p[(i + 1) % 16]; g.facet([[x, y + .385, .118], [X, Y + .385, .118], [0, .385, .150]]); } return { color: c, rim: g };
  }; pool3(pool, 'stars boat', hull(), hull(1));
  /** A star as they cut them: eight rays, each with its ridge. */
  const star = (h, tip, low) => { const c = new Cut(), g = new Cut(), P = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i % 2 ? .20 : i % 4 ? .36 : .5; return [cos(a) * r, sin(a) * r, i % 2 ? h * .30 : tip]; }); for (let i = 0; i < 16; i++) c.facet([P[i], P[(i + 1) % 16], [0, 0, h]]); if (!low) g.add(lathe([[.105, h * .55], [.100, h * .98], [.07, h * 1.18], [0, h * 1.25]], 14)); return { color: c, rim: g }; };
  pool3(pool, 'stars star', star(.12, .012), star(.12, .012, 1)); pool3(pool, 'stars inlay', { color: star(.05, .004, 1).color });
  // the brightest of them, with a board in it
  const c = new Cut(), g = new Cut(), P = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = i % 2 ? .59 : i % 4 ? .72 : .86; return [cos(a) * r, sin(a) * r]; }), o = box(.47, .47, .06, 4), n = box(.40, .40, .04, 3); for (let i = 0; i < 16; i++) { const [x, y] = P[i], [X, Y] = P[(i + 1) % 16], z = i % 2 ? .045 : .012, Z = i % 2 ? .012 : .045; c.facet([[x, y, -.02], [X, Y, -.02], [X, Y, Z], [x, y, z]], .8); c.facet([[x, y, z], [X, Y, Z], [0, 0, .10]]); }
  wall(c, o, [[0, 0, 1, 0, .6], [0, .066, 1, 0, .9], [.014, .080, .5, .85, 1]]); floor(c, o, .014, .08, [[n, .012]]); wall(c, n, [[0, .06, 1, 0, .5], [0, .07, 1, 0, .8], [.012, .08, .5, .85, 1]], -1); floor(c, n, 0, .06, [], .7); wall(g, box(.452, .452, .05, 4), [[0, .078, 1, 0], [0, .086, .7, .7], [.010, .086, -.7, .7], [.010, .078, -1, 0]]); pool3(pool, 'stars seat', { color: c, rim: g });
  // light
  const pane = (x, y, Y) => { const s = new Cut(), k = [[-x, y], [x, y], [x, Y], [-x, Y]].map(([a, b]) => s.v(a, b, 0, a, b, 0)); s.tri(k[0], k[1], k[2]); s.tri(k[0], k[2], k[3]); return s; }; for (const [name, paint, c] of [['bolt', 'bolt', pane(.34, -.74, .34)], ['ripple', 'ripple', pane(.5, -.5, .5)], ['halo', 'halo', pane(.5, -.5, .5)], ['dome', 'dome', lathe(Array.from({ length: 11 }, (_, i) => [cos(i / 10 * PI / 2) * .5, sin(i / 10 * PI / 2) * .5]), 40)]]) { pool3(pool, 'stars ' + name, { light: c }); kindle(pool, 'stars ' + name, paint); }
}

export const sculpt = pool => { insects(pool); barley(pool); slinger(pool); night(pool); };
