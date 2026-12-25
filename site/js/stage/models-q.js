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
  const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p))), up = new THREE.Vector3(.13, .21, 1).normalize(), n = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), Q = Array.from({ length: steps + 1 }, (_, i) => curve.getPoint(i / steps)), k = c.a.length, C = [], S = []; for (let s = 0; s < seg; s++) { C.push(cos(TAU * s / seg)); S.push(sin(TAU * s / seg)); }
  for (let i = 0; i <= steps; i++) { const p = Q[i], R = r(i / steps); d.subVectors(Q[min(steps, i + 1)], Q[max(0, i - 1)]).normalize(); n.crossVectors(up, d).normalize(); b.crossVectors(d, n); for (let s = 0; s < seg; s++) { const x = n.x * C[s] + b.x * S[s], y = n.y * C[s] + b.y * S[s], z = n.z * C[s] + b.z * S[s]; c.v(p.x + x * R, p.y + y * R, p.z + z * R, x, y, z, ao); } }
  for (let i = 0; i < steps; i++) for (let s = 0, o = k + i * seg; s < seg; s++) { const j = (s + 1) % seg; c.tri(o + s, o + j, o + seg + j); c.tri(o + s, o + seg + j, o + seg + s); }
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
const sides = new Map();
/** One side of a die, looking up: [the bone, the pitch]. Both dice take theirs from here. */
function side(n, low) {
  const key = n + (low ? 'l' : ''); if (sides.has(key)) return sides.get(key); const r = .115, h = .5 - r, R = .098, seg = low ? 7 : 16, L = low ? [-.5, -h, h, .5] : [-.5, -.5 + r * .3, -.5 + r * .62, -h, h, .5 - r * .62, .5 - r * .3, .5], m = L.length / 2 - 1;
  const s = new Cut(), e = new Cut(), at = L.map(a => L.map(b => { const x = clamp(a, -h, h), y = clamp(b, -h, h), d = [a - x, b - y, r], l = hypot(...d); return s.v(x + d[0] / l * r, y + d[1] / l * r, h + d[2] / l * r, d[0] / l, d[1] / l, d[2] / l, 1); }));
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j + 1 < L.length; j++) if (i !== m || j !== m) { s.tri(at[i][j], at[i + 1][j], at[i + 1][j + 1]); s.tri(at[i][j], at[i + 1][j + 1], at[i][j + 1]); }
  const k = n === 1 ? 1.35 : 1, hole = EYES[n].map(([x, y]) => round(R * k, seg).map(([a, b, p, q]) => [a + x * .235, b + y * .235, p, q])); floor(s, [[h, -h], [h, h], [-h, h], [-h, -h]].map(p => [...p, 0, 0]), 0, .5, hole.map(q => [q, 0]));
  const pit = lathe([[.030, -.030, .6], [R * .6, -.034, .5], [R * .92, -.020, .7], [R, 0, 1]], seg), pin = lathe([[.034, -.036, .6], [.032, -.010], [.020, -.003], [0, -.001]], 9); for (const [x, y] of EYES[n]) { const at = T(x * .235, y * .235, .5, PI / seg, k); e.add(pit, at); if (!low) s.add(pin, at); }
  sides.set(key, [s, e]); return [s, e];
}
/** faces: what is on top, behind, below, in front, right and left. It lies about its middle, for it tumbles. */
function die(faces, low) {
  const c = new Cut(), g = new Cut(), turn = [T(), T(0, 0, 0, 0, 1, -PI / 2), T(0, 0, 0, 0, 1, PI), T(0, 0, 0, 0, 1, PI / 2), T(0, 0, 0, 0, 1, 0, PI / 2), T(0, 0, 0, 0, 1, 0, -PI / 2)];
  faces.forEach((n, f) => { const [s, e] = side(n, low); c.add(s, turn[f]); g.add(e, turn[f]); }); return { color: c, rim: g };
}

/* ---------- the fleet: paint for water ---------- */
const FADE = /* glsl */`uniform vec3 uEye, uKey; uniform float uClear, uTime; varying vec3 vW, vU; varying vec4 vFx; varying vec3 vCol; varying float vS;
float seen() { vec3 w = vW; float z = min(w.z, uEye.z * .93); vec3 e = uEye + (vec3(w.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, w.z) * (1. - vFx.w) * uClear; cut = max(cut, 1. - smoothstep(.12, .42, distance(w, uEye))); return 1. - max(vFx.x, cut); }`;
const HEAD = /* glsl */`attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform float uTime, uClear; uniform vec3 uEye, uKey; varying vec3 vW, vU, vCol; varying vec4 vFx; varying float vS;
void put(vec3 q) { vec4 p = vec4(q, 1.); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vFx = iFx; vCol = iCol.rgb; vU = normal; vS = ao; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const PAINT = {
  /** The sea: what lies under it is seen through it, darker and bluer, the lamp breaks on slow waves, and a net of light wanders over the ground. The normal carries where on the sea we are. glow: how large the waves are, for the small sea is nearer to a toy, and the lamp must not hide the boats in it. */
  sea: [HEAD + 'void main() { put(position); }', FADE + /* glsl */`
void main() {
  float k = seen(); if (k < .01) discard; vec2 p = vU.xy * mix(26., 62., step(vFx.y, .6)), g = vec2(0.); float t = uTime * .55;
  float big = step(.6, vFx.y); for (int i = 0; i < 5; i++) { float a = float(i) * 2.4 + .4, f = .55 + float(i) * .37; vec2 d = vec2(cos(a), sin(a)); g += d * f * cos(dot(p, d) * f + t * (1.2 + f * .5) + a * 3. + .8 * sin(dot(p, d.yx) * .31 + t * .4)) * (.42 / f); }
  vec2 r = vec2(sin(dot(p, vec2(2.9, 7.3)) + g.x * 4. + t * 2.1), sin(dot(p, vec2(-6.1, 5.2)) + g.y * 4. - t * 1.7)) * big;      // small ripples on the backs of the waves: they break the lamp into sparks
  vec3 N = normalize(vec3(-g * .15 - r * .07, 1.)), V = normalize(uEye - vW), L = normalize(uKey), H = normalize(L + V); float s = max(dot(N, H), 0.), up = 1. - max(dot(N, V), 0.), c = 1. - abs(sin(p.x * .52 + g.x * 1.1 + t * .3) + sin(p.y * .60 + g.y * 1.1 - t * .24) + sin((p.x + p.y) * .37 + t * .2 + g.x)) / 3.;
  vec3 deep = mix(vec3(.004, .026, .095), vec3(.012, .095, .17), smoothstep(-.6, 1.3, g.x + g.y * .6)); float al = clamp(.50 + up * up * .9, 0., .92); vec3 lit = vec3(1., .86, .62) * (pow(s, 260.) * mix(.22, .5, big) + pow(s, 26.) * .05) + vec3(.10, .34, .42) * pow(c, 14.) * .16;
  gl_FragColor = vec4((deep * al + lit) * k, al * k); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 3],
  /** What a stone throws up. glow: how much of it is still in the air. */
  spray: [HEAD + 'void main() { put(position); }', FADE + /* glsl */`
void main() { float a = vU.x * 6.2832, v = vU.y, f = .55 + .45 * sin(a * 11. + 3. * sin(a * 3.)) * sin(a * 7. + 1.), k = seen() * vFx.y * smoothstep(1., .25, v + (1. - f) * .45) * (.35 + .65 * f) * .55; if (k < .004) discard; gl_FragColor = vec4(mix(vec3(.45, .66, .78), vCol, v) * k, k * .35); }`, { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 5],
};
/** Give a model its own paint. It borrows the clock, the eye and the lamp from the stone. The alpha of the picture says how sharp it is (post.js): light leaves it alone. */
function kindle(pool, name, paint) {
  if (!pool.alone) return; const { uTime, uEye, uClear, uKey } = pool.mat.uniforms, [vertexShader, fragmentShader, how, order] = PAINT[paint], m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime, uEye, uClear, uKey }, transparent: true, depthWrite: false, toneMapped: false, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...how });
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, order);
  pool.brew?.();
}


/* ---------- the fleet: boats of reed ---------- */
/** A net of points becomes a skin. P[i][j]: [x, y, z]; it is seen from the side where i, j and the outside make a right hand. */
function skin(c, P, ao) {
  const n = P.length, m = P[0].length, k = c.a.length, m1 = m - 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = P[i][j], A = P[min(n - 1, i + 1)][j], B = P[max(0, i - 1)][j], C = P[i][min(m1, j + 1)], D = P[i][max(0, j - 1)], a = A[0] - B[0], b = A[1] - B[1], d = A[2] - B[2], e = C[0] - D[0], f = C[1] - D[1], g = C[2] - D[2], x = b * g - d * f, y = d * e - a * g, z = a * f - b * e, l = Math.sqrt(x * x + y * y + z * z) || 1; c.v(p[0], p[1], p[2], x / l, y / l, z / l, ao(i, j)); }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) { const a = k + i * m + j; c.tri(a, a + m, a + m + 1); c.tri(a, a + m + 1, a + 1); }
}
/** A boat n cells long: bundles of reed bound with cord, both ends drawn up high and curled in, as the crescent lies on its back. */
function boat(n, low) {
  const c = new Cut(), g = new Cut(), L = n * .5 - .05, B = n === 1 ? .25 : .29, D = .17, H = .34 + .05 * n, N = low ? 8 + n * 2 : 16 + n * 6, M = low ? 5 : 21, at = t => { const e = abs(t), q = e ** (2 + n * .55); return { x: Math.sign(t) * L * (e - .10 * ss(.8, 1, e) * e / n), z: D + H * q, b: max(.018, B * (1 - e ** 2.6) ** .75), d: max(.022, D * (1 - e ** 3.4) ** .6) }; };
  const out = [], deck = []; for (let i = 0; i <= N; i++) { const t = -1 + 2 * i / N, s = at(t), row = [], top = []; for (let j = 0; j <= M; j++) { const a = PI * j / M, r = low ? 1 : 1 + .05 * abs(sin(a * 7)); row.push([s.x, -s.b * cos(a) * r, s.z - s.d * sin(a) * r]); } for (let j = 0, m = low ? 2 : 6; j <= m; j++) { const a = -1 + 2 * j / m; top.push([s.x, -a * s.b * .99, s.z - s.d * .42 * (1 - a * a)]); } out.push(row); deck.push(top); }
  skin(c, out, (i, j) => .45 + .55 * (1 - sin(PI * j / M)) ** .7); skin(c, deck, (i, j) => (low ? .7 : .45 + .5 * abs(j / 3 - 1)));
  if (!low) for (const y of [-1, 1]) c.add(tube(Array.from({ length: 11 }, (_, i) => { const s = at(-.96 + 1.92 * i / 10); return [s.x, y * s.b, s.z + .008]; }), t => .026 - .013 * abs(2 * t - 1) ** 3, 6, 10 + n * 5));      // the edge is a thinner bundle of its own
  for (const e of [-1, 1]) { const s = at(e), l = low ? 4 : 7; c.add(tube([[s.x * .985, 0, s.z - .03], [s.x - e * .005, 0, s.z + .03], [s.x - e * .055, 0, s.z + .065], [s.x - e * .10, 0, s.z + .045]], t => .030 - .012 * t, l, low ? 3 : 8)); }
  const ties = low ? 0 : 3 + n * 2; for (let i = 0; i < ties; i++) { const s = at(-.86 + 1.72 * i / (ties - 1)), P = []; for (let j = 0; j <= 10; j++) { const a = PI * j / 10; P.push([s.x, -(s.b * 1.05 + .006) * cos(a), s.z + .012 - (s.d * 1.06 + .014) * sin(a)]); } g.add(tube(P, () => .009, 4, 12)); }
  if (n > 2) {      // a hut of mats amidships
    const l = n === 3 ? .20 : .27, h = .17, w = .135, hut = [], k = low ? 5 : 12, m = low ? 1 : 10; for (let i = 0; i <= m; i++) { const x = -l + 2 * l * i / m, r = low ? 1 : 1 + .035 * (i & 1); hut.push(Array.from({ length: k + 1 }, (_, j) => { const a = PI * j / k; return [x, w * cos(a) * r, .115 + h * sin(a) ** .8 * r]; })); } skin(c, hut, (i, j) => .55 + .45 * sin(PI * j / k));
    for (const e of [-1, 1]) { const q = c.a.length; for (let j = 0; j <= k; j++) { const a = PI * j / k; c.v(e * l * .99, w * cos(a), .115 + h * sin(a) ** .8, e, 0, 0, .35); } for (let j = 1; j < k; j++) e > 0 ? c.tri(q, q + j, q + j + 1) : c.tri(q, q + j + 1, q + j); if (!low) { const d = new Cut(), o = Array.from({ length: 9 }, (_, j) => { const a = PI * j / 8; return [e * l * 1.02, .055 * cos(a), .12 + .10 * sin(a)]; }); d.facet(e > 0 ? o : o.reverse(), .5); g.add(d); } }
  }
  if (n > 1) { const x = n === 2 ? 0 : n === 3 ? -.42 : .62; g.add(tube([[x, 0, .10], [x + .01, 0, .32], [x, 0, .56]], t => .017 - .006 * t, low ? 3 : 6, 3)); if (!low) { g.add(tube([[x, -.15, .47], [x, 0, .485], [x, .15, .47]], () => .010, 5, 4)); c.add(tube([[x + .012, -.14, .445], [x + .02, 0, .452], [x + .012, .14, .445]], t => .024 + .006 * sin(t * PI * 9), 7, 18)); } }      // a mast with its sail rolled up
  if (!low && n > 1) for (let i = 0; i < n * 2 - 1; i++) for (const y of [-1, 1]) { const x = (i - n + 1) * .34, s = at(x / L); if (abs(x / L) > .78) continue; g.add(tube([[x, y * (s.b - .07), s.z + .05], [x + .03, y * (s.b + .05), s.z - .02], [x + .06, y * (s.b + .17), s.z - .13]], t => .009 + .012 * ss(.72, .95, t), 4, 5)); }
  return { color: c, rim: g };
}
/** What floats where a boat has been struck: broken bundles, a torn mat. */
function flotsam(low) {
  const c = new Cut(), g = new Cut(), r = luck(5), q = low ? 4 : 7; for (let i = 0; i < (low ? 4 : 9); i++) { const a = r() * TAU, l = .10 + r() * .17, x = (r() - .5) * .34, y = (r() - .5) * .30, z = .05 + r() * .06, w = .016 + r() * .022, e = (r() - .5) * .16; (i % 3 ? c : g).add(tube([[x - cos(a) * l, y - sin(a) * l, z - e], [x, y, z + .02], [x + cos(a) * l, y + sin(a) * l, z + e]], t => w * (.75 + .25 * sin(t * PI)), q, low ? 2 : 5)); } return { color: c, rim: g };
}
function sling(low) { const c = new Cut().add(ball(low ? 7 : 16), T(0, 0, .33, 0, [.48, .35, .33])); for (let i = 0; i < c.p.length; i += 3) { const k = 1 + .05 * sin(c.p[i] * 9 + 1) * sin(c.p[i + 1] * 11) * sin(c.p[i + 2] * 8 + 2); c.p[i] *= k; c.p[i + 1] *= k; } return { color: c }; }
function seas(pool) {
  const s = new Cut(), k = 1; for (const [x, y] of [[-.5, -.375], [.5, -.375], [.5, .375], [-.5, .375]]) s.v(x, y, 0, x, y, 0, 1); s.tri(0, 1, 2 * k); s.tri(0, 2, 3); pool3(pool, 'fleet sea', { light: s }); kindle(pool, 'fleet sea', 'sea');
  const p = new Cut(), n = 40; let was = null; for (let j = 0; j <= 5; j++) { const v = j / 5, now = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * TAU, h = .42 * (.72 + .28 * sin(a * 5) * sin(a * 3 + 1)), r = .15 + .20 * v ** 1.6; now.push(p.v(cos(a) * r, sin(a) * r, v * h, u, v, 0, 1)); } if (was) for (let i = 0; i < n; i++) { p.tri(was[i], was[i + 1], now[i + 1]); p.tri(was[i], now[i + 1], now[i]); } was = now; } pool3(pool, 'fleet splash', { light: p }); kindle(pool, 'fleet splash', 'spray');
}

export const sculpt = pool => {
  seas(pool); for (const n of [1, 2, 3, 4]) pool3(pool, 'fleet boat ' + n, boat(n), boat(n, 1)); pool3(pool, 'fleet flotsam', flotsam(), flotsam(1)); pool3(pool, 'fleet stone', sling(), sling(1));
  pool3(pool, 'backgammon man', man(), man(1)); pool3(pool, 'backgammon die 0', die([1, 2, 6, 5, 3, 4]), die([1, 2, 6, 5, 3, 4], 1)); pool3(pool, 'backgammon die 1', die([3, 2, 4, 5, 1, 6]), die([3, 2, 4, 5, 1, 6], 1)); sides.clear();
};
