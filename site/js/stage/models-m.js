// Sculptor M: what goes over the road and the river of The crossing, the banks and the temple it goes past, and the halls, the lamps and the demons of The palace at night.
// Cut when they are first asked for (workshop in place.js). Units: 1 = a hundredth of a board times ten, so one row of the crossing or one cell of the palace; z up. Whoever walks looks to -y, and axles lie along x.
import * as THREE from 'three';
import { M, mix } from '../lib.js';
import { workshop } from './place.js';
import { LIT, ROOM } from './light.js';
import { WINDOW } from './window.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, atan2, round: near } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The same luck every time. */
const luck = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the chisel (as in models-i.js) ---------- */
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
/** Through a profile of [r, z, ao], round and round. Corners sharper than about forty degrees stay sharp. */
function lathe(prof, seg, c = new Cut()) {
  const n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([prof[i][0], prof[i][1], q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); now.push(c.v(r[0] * C, r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
const T = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
/** A body drawn along a line: [x, y, z, half as wide, half as high, ao], smooth between them and round at both ends. side: which way wide is. seg points round it, sub steps from one to the next. */
function limb(st, seg = 10, sub = 2, side = [1, 0, 0], c = new Cut()) {
  const P = [], n = st.length, V = (x, y, z) => new THREE.Vector3(x, y, z), S = V(...side); for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sub; k++) { const t = k / sub, [a, b, d, e] = [st[max(0, i - 1)], st[i], st[i + 1], st[min(n - 1, i + 2)]]; P.push([0, 1, 2, 3, 4, 5].map(j => { const [A, B, D, E] = [a, b, d, e].map(q => q[j] ?? (j === 4 ? q[3] : 1)); return j > 2 ? B + (D - B) * t : .5 * (2 * B + (D - A) * t + (2 * A - 5 * B + 4 * D - E) * t * t + (3 * B - A - 3 * D + E) * t ** 3); })); }
  const l = st[n - 1]; P.push([l[0], l[1], l[2], l[3], l[4] ?? l[3], l[5] ?? 1]);
  const rings = [], ring = (p, t, f, out) => { const s = S.clone().addScaledVector(t, -S.dot(t)).normalize(), u = t.clone().cross(s), e = out * min(p[3], p[4]); rings.push(Array.from({ length: seg }, (_, j) => { const a = TAU * j / seg; return V(p[0], p[1], p[2]).addScaledVector(t, e).addScaledVector(s, p[3] * f * cos(a)).addScaledVector(u, p[4] * f * sin(a)); })); rings.at(-1).ao = p[5]; };
  P.forEach((p, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), K = seg > 7 ? 2 : 1; if (!i) for (let k = 0; k < K; k++) { const f = k / K * PI / 2; ring(p, t, max(.02, sin(f)), -cos(f)); } ring(p, t, 1, 0); if (i === P.length - 1) for (let k = K - 1; k >= 0; k--) { const f = k / K * PI / 2; ring(p, t, max(.02, sin(f)), cos(f)); } });
  const N = rings.map(r => r.map(() => V(0, 0, 0))), e1 = V(), e2 = V(), m = rings.length; for (let i = 0; i + 1 < m; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; e1.subVectors(rings[i + 1][k], rings[i][j]); e2.subVectors(rings[i + 1][j], rings[i][k]); e1.cross(e2); for (const [a, b] of [[i, j], [i, k], [i + 1, k], [i + 1, j]]) N[a][b].add(e1); }
  const at = rings.map((r, i) => r.map((p, j) => { const q = N[i][j].normalize(); return c.v(p.x, p.y, p.z, q.x, q.y, q.z, r.ao); })); for (let i = 0; i + 1 < m; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; c.tri(at[i][j], at[i][k], at[i + 1][k]); c.tri(at[i][j], at[i + 1][k], at[i + 1][j]); }
  return c;
}
/** The same on the other side as well. */
const both = (f, c = new Cut()) => { for (const s of [1, -1]) f(s, c); return c; };
/** Something thin, seen from both sides. */
const leaf = (c, P, ao = 1) => { c.facet(P, ao); c.facet(P.slice().reverse(), ao); return c; };
/** A square-edged beam or stone: its middle on the ground, half its sizes, its height. */
const block = (x, y, z0, w, h, t, b = .02, k = 2) => { const o = slab(box(w, h, min(w, h) * .3, 0, 0, .8), 0, t, b, k), c = new Cut(); return c.add(o, T(x, y, z0)); };
/** Ground: a net over w by h that follows f(x, y) -> height; shade: how much light gets to a height. */
function ground(w, h, nx, ny, f, shade) {
  const c = new Cut(), at = (i, j) => [(i / nx - .5) * w, (j / ny - .5) * h], Z = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) Z.push(f(...at(i, j))); const z = (i, j) => Z[j * (nx + 1) + i], dx = 2 * w / nx, dy = 2 * h / ny;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (z(min(nx, i + 1), j) - z(max(0, i - 1), j)) / dx, b = (z(i, min(ny, j + 1)) - z(i, max(0, j - 1))) / dy, l = hypot(a, b, 1); c.v(...at(i, j), z(i, j), -a / l, -b / l, 1 / l, shade(z(i, j))); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; c.tri(a, a + 1, a + nx + 2); c.tri(a, a + nx + 2, a + nx + 1); } return c;
}
/** Soft hills and hollows, always the same ones. */
const rough = (x, y) => .5 * sin(x * 3.1 + 1.3 * sin(y * 2.3)) * sin(y * 4.7 + sin(x * 1.9)) + .3 * sin(x * 9.7 + y * 3.3) * sin(y * 11.1 - x * 2.1) + .2 * sin(x * 23 + 2 * sin(y * 7)) * sin(y * 19 + x * 3);
let P, own = 'crossing '; const geo = o => Object.fromEntries(Object.entries(o instanceof Cut ? { color: o } : o).filter(([, c]) => c.i.length).map(([k, c]) => [k, c.geo()]));
/** Cut it when it is asked for. f(1), and f(0) for afar if two; paint: a paint of its own, how it is laid on, and when. Paints are ready at once: a driver that first meets one in the middle of a flight stops the flight. */
const cut = (name, f, two = 1, paint, how, order) => { const all = own + name, make = () => { P.model(all, geo(f(1)), two ? geo(f(0)) : null); if (paint) pour(all, paint, how, order); }; if (paint) make(); else workshop.cut.set(all, make); };

/* ---------- paints ----------
   Water, dust, breath and shadows are flat sheets that move by the clock of the stone (as in models-f.js). `glow` says when they came. */
const SHEET = /* glsl */`
attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform float uTime; uniform vec3 uEye; varying vec3 vW, vN; varying vec2 vQ; varying vec4 vFx, vCol; varying float vS, vA;
void main(){ vec4 p = vec4(position, 1.); vec3 O = vec3(iR0.w, iR1.w, iR2.w), cx = vec3(iR0.x, iR1.x, iR2.x), cz = vec3(iR0.z, iR1.z, iR2.z); vS = length(cx); vN = normalize(cz); vQ = position.xy; vFx = iFx; vCol = iCol; vA = uTime - iFx.y;
#ifdef FACING
  vec3 V = normalize(uEye - O), side = normalize(cross(vec3(0., 1., 0.), V)), up = cross(V, side); vW = O + (side * position.x + up * position.y) * vS * GROW + vec3(0., 0., 1.) * vS * RISE;
#else
  vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p));
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const SEEN = /* glsl */`
varying vec3 vW, vN; varying vec2 vQ; varying vec4 vFx, vCol; varying float vS, vA;
uniform float uClear, uTime; uniform vec3 uEye;
float seen(){ float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, vW.z) * (1. - vFx.w) * uClear; return 1. - max(vFx.x, max(cut, 1. - smoothstep(.12, .42, distance(vW, uEye)))); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
`;
const PAINT = {
  /** The river: dark, slow and heavy, and the lamp of the hall lies on it in long broken pieces. */
  river: /* glsl */`precision highp sampler3D; ${SEEN} uniform sampler3D uN0; uniform vec4 uNs, uPool; uniform float uAmb; uniform vec3 uHall, uFog; ${LIT}${ROOM}${WINDOW}
vec4 n0(vec3 p) { return texture(uN0, p) * uNs.xxxz + uNs.yyyw; }
void main(){ float k = seen(); if (k < .01) discard; float t = uTime; vec2 q = vQ; vec3 V = normalize(uEye - vW);
  vec4 a = n0(vec3(q * vec2(.10, .23) + vec2(-t * .010, t * .002), t * .012)), b = n0(vec3(q * vec2(.34, .80) + vec2(-t * .036, .3), .4 + t * .020)), c = n0(vec3(q * vec2(.95, 2.1) + vec2(-t * .085, t * .01), .8 - t * .034));
  float fade = 1. / (1. + fwidth(vQ.x) * 14.); vec2 h = a.xy * .030 + b.xy * .032 + c.xy * .022 * fade; vec3 n = normalize(vN - vec3(h, 0.));
  float rr = length(vW.xy - uPool.xy), pool = mix(1., uHall.z, smoothstep(uPool.z * uHall.x, uPool.w * uHall.y, rr)), th = ign(gl_FragCoord.xy) * 6.2831853, sh = .5 * crisp(vW, vN, th, 2.2) + .5 * crisp(vW, vN, th + 2.1, 5.); vec3 key = uKeyC * pool * windows(vW, vFx.w);
  float nv = max(dot(n, V), .03), F = .03 + .97 * pow(1. - nv, 5.), lee = smoothstep(1.5, 1.28, abs(vQ.y)); vec3 R = reflect(-V, n), up = room(R, .2); float g = max(0., dot(R, uRoom[3]));
  vec3 body = mix(vec3(.003, .018, .028), vec3(.008, .052, .060), clamp(.45 + .8 * a.w + .5 * b.w, 0., 1.)) * (key * max(dot(n, uKey), 0.) * .3183 * sh + uRoom[9] * 1.2 * uAmb);
  vec3 o = body + up * (F * 1.8 + .012) * uAmb + uRoom[2] * (.30 * pow(g, 900.) + .07 * pow(g, 160.) + .03 * pow(g, 30.)) * mix(.4, 1., sh) + key * sh * (pow(max(dot(n, normalize(uKey + V)), 0.), 700.) * .9 + pow(max(dot(n, normalize(uKey + V)), 0.), 90.) * .09);
  float foam = smoothstep(.30, .52, b.w * .7 + c.w * .55) * .5 + (1. - lee) * smoothstep(-.1, .4, c.w); o += vec3(.40, .52, .50) * foam * .05 * (key * .3 * (.3 + .7 * sh) + uAmb * .4);
  gl_FragColor = vec4(min(o, vec3(24.)), k * mix(.97, .86, 1. - lee)); }`,
  /** Water that has been hurt: rings that run out from a fall. */
  rings: SEEN + /* glsl */`void main(){ float a = vA; if (a < 0. || a > 1.6) discard; float d = length(vQ) * 2., k = 0.; for (float i = 0.; i < 3.; i++) { float r = (a - i * .16) * (.95 - .12 * i); if (r > 0.) k += exp(-pow((d - r) * mix(26., 11., a / 1.6), 2.)) * (1. - i * .25); } k *= smoothstep(1., .8, d) * smoothstep(1.6, .5, a) * seen(); if (k < .01) discard; gl_FragColor = vec4(vec3(.46, .58, .56) * .5, k * .75); }`,
  /** What a boat leaves behind it: two lines that part, and the troubled water between them. */
  wake: SEEN + /* glsl */`void main(){ float y = vQ.y + .5, x = abs(vQ.x) * 2., t = uTime; float w = .52 + .40 * y, l = exp(-pow((x - w) * 13., 2.)) * .8 + smoothstep(w, w - .3, x) * smoothstep(.42, .78, n2(vec2(vQ.x * 13., y * 9. - t * 1.6)) * .75 + n2(vec2(vQ.x * 31., y * 20. - t * 2.6)) * .3) * .7; l *= (1. - y) * (1. - y) * smoothstep(0., .06, y) * seen() * vCol.r; if (l < .01) discard; gl_FragColor = vec4(vec3(.40, .52, .50) * .42, l * .55); }`,
  /** A breath of dust, or the black that is left of a demon. */
  puff: SEEN + /* glsl */`void main(){ float a = vA / LONG; if (a < 0. || a > 1.) discard; vec2 q = vQ * 2.; float n = n2(q * 1.7 + vFx.y * 7. + a) * .6 + n2(q * 4.3 - a * 1.5 + vFx.y * 3.) * .4, l = smoothstep(1., .15, length(q) + (n - .5) * .9) * smoothstep(0., .10, a) * pow(1. - a, 1.6) * seen(); if (l < .004) discard; gl_FragColor = vec4(vCol.rgb * (.42 + .5 * n) * (1. + .5 * q.y), l * THICK); }`,
  /** Cold breath that blows from -y: grey threads that hurry. */
  breath: SEEN + /* glsl */`void main(){ float y = .5 - vQ.y, x = vQ.x * 2., w = mix(.10, .80, y), t = uTime; float n = n2(vec2(x / w * 2.6, y * 3. - t * 5.5)) * .6 + n2(vec2(x / w * 6. + 3., y * 7. - t * 9.)) * .4, l = smoothstep(w, w * .3, abs(x)) * smoothstep(.36, .72, n) * smoothstep(0., .12, y) * smoothstep(1., .55, y) * seen(); if (l < .004) discard; gl_FragColor = vec4(vec3(.42, .50, .62) * .55, l * .62); }`,
  /** The light of a flame that goes past somebody with horns, and their shadow in it: feet at -y, and it grows as it goes. It multiplies what is there. */
  shade: SEEN + /* glsl */`float seg(vec2 p, vec2 a, vec2 b, float r, float s) { vec2 d = p - a, e = b - a; float h = clamp(dot(d, e) / dot(e, e), 0., 1.); return length(d - e * h) - mix(r, s, h); }
void main(){ float y = vQ.y + .5, w = mix(.62, 1.25, y), x = abs(vQ.x) / w; vec2 p = vec2(x, y); float d = min(seg(p, vec2(0., .06), vec2(0., .44), .115, .15), seg(p, vec2(0., .50), vec2(0., .58), .125, .115)); d = min(d, min(seg(p, vec2(.07, .60), vec2(.215, .72), .042, .036), seg(p, vec2(.215, .72), vec2(.125, .97), .036, .006))); d = min(d, seg(p, vec2(.12, .34), vec2(.24, .20), .045, .03));
  float b = mix(.012, .060, y), a = vCol.r * seen(), k = smoothstep(b, -b, d) * smoothstep(1., .6, y), l = max(1. - y, 0.) * smoothstep(0., .16, y) * smoothstep(.64, .30, abs(vQ.x)); if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1.), mix(1. + vec3(8.4, 4.1, 1.3) * l, vec3(.2), k), a), 1.); }`,
};
const OVER = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, TIMES = { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor };
function pour(name, paint, how, order) {
  if (!P.alone) return; const { defines, ...rest } = how, m = new THREE.ShaderMaterial({ vertexShader: SHEET, fragmentShader: PAINT[paint], uniforms: P.mat.uniforms, defines: { ...defines }, transparent: true, depthWrite: false, toneMapped: false, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...rest });
  for (const p of P.models.get(name)) for (const b of [p.hi, p.lo]) if (b && !b.mesh) P.alone(b, m, order); P.brew?.();
}
const quad = (w = 1, h = w) => { const c = new Cut(); c.facet([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]]); return c; };

/* ---------- beasts ---------- */
const DARK = '#1d1511', RED = M.carnelian, CLAY = mix(M.jasper, M.shell, .42);
/** An ass: small, big-eared, patient. */
function ass(f) {
  const n = f ? 12 : 6, s = f ? 3 : 1, c = limb([[0, .37, .37, .05, .06, .8], [0, .30, .39, .112, .115], [0, .10, .365, .122, .125, .9], [0, -.08, .37, .118, .13], [0, -.20, .41, .085, .11], [0, -.26, .46, .05, .07]], n, s), d = new Cut();
  limb([[0, -.18, .43, .062, .10], [0, -.29, .54, .048, .075], [0, -.37, .655, .042, .055]], n, s, undefined, c); limb([[0, -.335, .67, .040, .045], [0, -.40, .655, .054, .058], [0, -.48, .585, .038, .044], [0, -.535, .535, .035, .036]], n, s, undefined, c);
  both((e, c) => { limb([[e * .030, -.35, .70, .014, .018], [e * .062, -.325, .79, .010, .032], [e * .085, -.30, .88, .004, .008]], f ? 7 : 4, f ? 2 : 1, undefined, c); }, c); limb([[0, .39, .40, .014], [0, .44, .30, .013], [0, .445, .22, .012]], f ? 6 : 4, 1, undefined, c);
  limb([[0, -.18, .53, .012, .03], [0, -.28, .63, .015, .035], [0, -.35, .73, .010, .025]], f ? 6 : 4, s, undefined, d); limb([[0, .445, .23, .018], [0, .45, .15, .022], [0, .445, .10, .006]], f ? 6 : 4, 1, undefined, d); if (f) both((e, c) => limb([[e * .046, -.41, .672, .008], [e * .050, -.425, .665, .008]], 5, 1, undefined, c), d);
  return { color: c, [DARK]: d };
}
/** An ox of the plain: all shoulder, and horns like a new moon. */
function ox(f) {
  const n = f ? 14 : 6, s = f ? 3 : 1, c = limb([[0, .36, .37, .06, .07, .8], [0, .29, .385, .125, .135], [0, .08, .35, .138, .15, .9], [0, -.10, .38, .135, .165], [0, -.20, .43, .115, .15], [0, -.28, .44, .075, .10]], n, s), h = new Cut(), d = new Cut();
  limb([[0, -.22, .44, .07, .09], [0, -.31, .455, .075, .075], [0, -.40, .39, .050, .055], [0, -.455, .345, .047, .042]], n, s, undefined, c); both((e, c) => { limb([[e * .05, -.29, .485, .015, .022], [e * .11, -.285, .46, .010, .03], [e * .15, -.28, .43, .004, .01]], 5, 1, undefined, c); }, c); limb([[0, .39, .42, .014], [0, .43, .28, .012], [0, .43, .16, .012]], 5, 1, undefined, c);
  both((e, c) => limb([[e * .035, -.315, .515, .028], [e * .115, -.325, .545, .025], [e * .175, -.36, .625, .017], [e * .160, -.39, .72, .005]], f ? 8 : 5, s, [0, 1, 0], c), h); limb([[0, -.435, .335, .042, .02], [0, -.475, .335, .040, .022]], 6, 1, undefined, d); limb([[0, .43, .17, .02], [0, .435, .10, .022], [0, .43, .06, .005]], 5, 1, undefined, d);
  return { color: c, rim: h, [DARK]: d };
}
/** One leg, from the hip at the origin down. It swings about its hip. */
const leg = (st, hoof) => f => ({ color: limb(st, f ? 8 : 4, f ? 2 : 1), [DARK]: limb(hoof, f ? 8 : 4, 1) });
/** The messenger: a gazelle with a tablet on its back. */
function gazelle(f) {
  const n = f ? 16 : 6, s = f ? 4 : 1, c = limb([[0, .305, .52, .035, .05, .9], [0, .25, .525, .080, .095], [0, .10, .505, .083, .092, .9], [0, -.05, .49, .088, .110, .85], [0, -.17, .52, .080, .115], [0, -.245, .57, .050, .080]], n, s), h = new Cut(), d = new Cut(), t = new Cut(), r = new Cut();
  limb([[0, -.165, .55, .058, .088], [0, -.25, .66, .040, .056], [0, -.315, .79, .031, .040], [0, -.335, .875, .031, .036]], n, s, undefined, c); limb([[0, -.285, .895, .026, .032], [0, -.345, .905, .043, .046], [0, -.425, .872, .032, .034], [0, -.495, .835, .021, .022], [0, -.515, .825, .016, .016]], n, s, undefined, c);
  both((e, c) => limb([[e * .032, -.315, .925, .012, .010], [e * .092, -.298, .955, .024, .008], [e * .150, -.285, .970, .005, .004]], f ? 8 : 4, f ? 3 : 1, [0, 1, 0], c), c); limb([[0, .325, .545, .016], [0, .365, .50, .014], [0, .375, .455, .012]], f ? 7 : 4, f ? 2 : 1, undefined, c);
  both((e, c) => { const st = [[e * .020, -.330, .935], [e * .042, -.292, 1.025], [e * .072, -.238, 1.115], [e * .070, -.195, 1.205], [e * .046, -.185, 1.285]], w = [.0175, .0165, .014, .010, .003]; limb(st.map((p, i) => [...p, w[i]]), f ? 9 : 4, s, undefined, c); if (f) for (let i = 0; i < 9; i++) { const u = i / 9 * 3, k = u | 0, q = u - k, p = [0, 1, 2].map(j => st[k][j] + (st[k + 1][j] - st[k][j]) * q), v = [0, 1, 2].map(j => (st[k + 1][j] - st[k][j]) * .045), R = (w[k] + (w[k + 1] - w[k]) * q) * 1.22; limb([[...p, R], [p[0] + v[0], p[1] + v[1], p[2] + v[2], R]], 7, 1, undefined, c); } }, h);
  both((e, c) => { limb([[e * .039, -.36, .912, .007], [e * .041, -.372, .908, .007]], f ? 6 : 3, 1, undefined, c); if (f) limb([[e * .079, .20, .475, .004, .016], [e * .086, .06, .455, .004, .020], [e * .087, -.08, .455, .004, .016]], 6, 2, undefined, c); }, d); limb([[0, -.512, .832, .014, .010], [0, -.527, .826, .010, .008]], 5, 1, undefined, d); limb([[0, .375, .47, .015], [0, .378, .42, .013], [0, .375, .39, .004]], 5, 1, undefined, d);
  t.add(slab(box(.082, .115, .03, 0, 0, f ? .4 : 1), 0, .046, .018, f ? 3 : 1), T(0, .085, .600, 0, 1, -.04)); if (f) for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const x = -.052 + k * .032 + (i % 2) * .008, y = .165 - i * .036; d.facet([[x, y - .006, .6485], [x + .017, y, .6485], [x, y + .006, .6485]], .5); }
  for (const y of [.03, .145]) r.add(limb([[.087, y, .53, .006, .014], [.080, y, .60, .006, .014], [.05, y, .650, .006, .014], [-.05, y, .650, .006, .014], [-.080, y, .60, .006, .014], [-.087, y, .53, .006, .014]], 5, f ? 2 : 1, [0, 1, 0]));
  return { color: c, rim: h, [DARK]: d, [CLAY]: t, [RED]: r };
}
/** Half goat, half carp: it carries you as long as it likes. */
function goatfish(f) {
  const n = f ? 18 : 8, s = f ? 4 : 1, c = limb([[0, .56, -.02, .035, .04], [0, .44, -.02, .12, .07], [0, .22, .00, .30, .13], [0, -.06, .02, .345, .15], [0, -.27, .03, .24, .15], [0, -.38, .06, .12, .13]], n, s), h = new Cut(), r = new Cut(), d = new Cut();
  limb([[0, -.31, .08, .12, .12], [0, -.40, .20, .075, .085], [0, -.445, .31, .056, .062], [0, -.45, .37, .045, .05]], n, s, undefined, c); limb([[0, -.415, .38, .042, .045], [0, -.475, .375, .058, .056], [0, -.555, .325, .042, .042], [0, -.605, .285, .034, .032]], n, s, undefined, c);
  both((e, c) => { limb([[e * .045, -.43, .40, .014, .012], [e * .11, -.42, .375, .024, .009], [e * .165, -.415, .345, .004, .004]], f ? 7 : 4, 2, [0, 1, 0], c); limb([[e * .13, -.30, .04, .05, .06], [e * .19, -.42, .03, .035, .04], [e * .17, -.53, -.02, .025, .025]], f ? 8 : 4, 2, undefined, c); }, c);
  both((e, c) => limb([[e * .030, -.44, .425, .026], [e * .075, -.40, .515, .023], [e * .150, -.355, .555, .018], [e * .215, -.350, .505, .012], [e * .225, -.375, .440, .003]], f ? 9 : 5, s, undefined, c), h); limb([[0, -.565, .275, .016], [0, -.56, .22, .014], [0, -.545, .175, .003]], 6, 1, undefined, h);
  both((e, c) => { leaf(c, [[0, .50, .0], [e * .06, .54, .05], [e * .24, .70, .12], [e * .12, .68, .02]], .9); leaf(c, [[e * .30, .02, .02], [e * .40, .12, .00], [e * .46, .28, -.03], [e * .31, .18, -.02]], .8); }, r); leaf(r, [[0, .34, .08], [0, .44, .16], [0, .54, .13], [0, .52, .01]]);
  if (f) for (let i = 0; i < 6; i++) for (let k = -3; k <= 3; k++) { const y = .30 + i * .034, w = (.30 - i * .042), a = (k + (i % 2) * .5) / 3.6, x = w * sin(a * 1.25), z = .005 + (.125 - i * .012) * cos(a * 1.25); r.facet([[x - .030, y - .012, z + .010], [x, y - .026, z + .006], [x + .030, y - .012, z + .010], [x, y + .026, z + .022]], .85); }
  both((e, c) => limb([[e * .052, -.485, .395, .009], [e * .055, -.497, .39, .009]], 5, 1, undefined, c), d); return { color: c, rim: h, [mix(M.turquoise, M.shell, .3)]: r, [DARK]: d };
}

/* ---------- what is drawn and what floats ---------- */
/** A wheel as they were at Ur: three planks held together by two bars, shod with nails. It rolls about x; both its faces are alike. */
function wheel(f) {
  const R = .5, k = f ? 26 : 10, arc = (y0, y1) => { const o = [], a = Math.asin(clamp(y0 / R, -1, 1)), b = Math.asin(clamp(y1 / R, -1, 1)), m = max(2, near((b - a) / TAU * k)); for (let i = 0; i <= m; i++) { const t = a + (b - a) * i / m; o.push([cos(t) * (R - .035), sin(t) * (R - .035)]); } for (let i = m; i >= 0; i--) { const t = a + (b - a) * i / m; o.push([-cos(t) * (R - .035), sin(t) * (R - .035)]); } return round(o.filter((p, i) => !i || hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > .02), .012, 1); };
  const w = new Cut(), d = new Cut(), r = new Cut(), up = T(0, 0, 0, 0, 1, 0, PI / 2), dn = T(0, 0, 0, 0, 1, 0, -PI / 2), put = (c, o) => { c.add(o, up); c.add(o, dn); }; for (const [a, b] of [[-.499, -.185], [-.165, .165], [.185, .499]]) put(w, slab(arc(a, b), 0, .085, .016, f ? 2 : 1)); put(d, slab(round(Array.from({ length: k }, (_, i) => [cos(TAU * i / k) * .47, sin(TAU * i / k) * .47]), .01, 1), 0, .06, .01, 1));
  if (f) for (const x of [-.25, .25]) put(w, block(x, 0, .08, .032, .36, .03, .008, 1)); put(w, lathe([[.13, .08, .5], [.125, .15], [.09, .19], [.045, .20], [.045, .16, .4], [0, .16, .3]], f ? 14 : 7));
  const rim = lathe([[.44, .075, .6], [.462, .095], [.505, .085], [.51, 0, .9]], k); put(r, rim); if (f) for (let i = 0; i < 18; i++) { const a = TAU * i / 18; for (const x of [-.05, .05]) r.add(lathe([[.016, 0, .6], [.010, .016], [0, .020]], 5), new THREE.Matrix4().makeRotationX(a).multiply(T(x, 0, .506))); }
  return { color: w, rim: r, [DARK]: d };
}
/** A cart with four wheels: planks, posts, and a pole with a yoke that goes forward to the beasts. The board lies in it at .30. */
function cart(f) {
  const c = new Cut(), r = new Cut(), d = new Cut(), k = f ? 2 : 1; c.add(block(0, 0, .13, .435, .47, .15, .02, k)); for (const e of [-1, 1]) { c.add(block(e * .445, 0, .16, .022, .485, .20, .012, k)); c.add(block(0, e * .475, .16, .425, .020, .18, .012, k)); d.add(block(0, e * .27, .10, .50, .022, .05, .01, 1)); if (f) for (const y of [-.45, -.15, .15, .45]) r.add(block(e * .468, y, .14, .010, .026, .27, .008, 1)); for (const y of [-.475, .475]) { r.add(lathe([[.030, .16, .6], [.030, .40], [.038, .42], [.030, .455], [0, .465]], f ? 10 : 5), T(e * .445, y)); } }
  limb([[0, -.46, .22, .026], [0, -.80, .33, .022], [0, -1.08, .50, .020], [0, -1.17, .56, .018]], f ? 8 : 4, f ? 3 : 1, undefined, c); limb([[-.37, -1.12, .565, .020], [-.22, -1.12, .605, .026], [0, -1.12, .585, .024], [.22, -1.12, .605, .026], [.37, -1.12, .565, .020]], f ? 8 : 4, f ? 3 : 1, [0, 1, 0], r); return { color: c, rim: r, [DARK]: d };
}
/** The chariot: a high shield in front, low sides, a standard with a star behind. The board lies in it at .34. */
function war(f) {
  const c = new Cut(), r = new Cut(), g = new Cut(), k = f ? 2 : 1, m = f ? 10 : 4; c.add(block(0, .01, .22, .36, .37, .10, .02, k)); const shield = Array.from({ length: m + 1 }, (_, i) => { const a = -1 + 2 * i / m; return [a * .38, -.37 - .07 * (1 - a * a), .74 - .15 * a * a - .05 * a ** 4]; });
  for (let i = 0; i < m; i++) { const [a, b] = [shield[i], shield[i + 1]]; for (const [y, s] of [[-.012, 1], [.012, -1]]) c.facet(s > 0 ? [[a[0], a[1] + y, .24], [b[0], b[1] + y, .24], [b[0], b[1] + y, b[2]], [a[0], a[1] + y, a[2]]] : [[b[0], b[1] + y, .24], [a[0], a[1] + y, .24], [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]]], [.6, .6, 1, 1]); }
  limb(shield.map(p => [...p, .020]), f ? 8 : 4, 1, [0, 0, 1], r); both((e, c) => { for (const x of [.368, .392]) { const P = [[e * x, -.37, .24], [e * x, .36, .24], [e * x, .36, .40], [e * x, .10, .42], [e * x, -.20, .50], [e * x, -.37, .53]]; c.facet((x > .38) === (e > 0) ? P : P.slice().reverse(), [.6, .6, 1, 1, 1, 1]); } }, c); both((e, c) => limb([[e * .38, -.37, .545, .017], [e * .38, -.20, .505, .017], [e * .38, .10, .425, .017], [e * .38, .37, .405, .017], [e * .38, .375, .24, .015]], f ? 7 : 4, f ? 3 : 1, undefined, c), r);
  limb([[0, -.38, .28, .024], [0, -.62, .34, .020], [0, -.86, .50, .018], [0, -.93, .57, .016]], f ? 8 : 4, f ? 3 : 1, undefined, c); limb([[-.31, -.90, .56, .016], [-.19, -.90, .60, .022], [0, -.90, .585, .020], [.19, -.90, .60, .022], [.31, -.90, .56, .016]], f ? 8 : 4, f ? 3 : 1, [0, 1, 0], r);
  limb([[.33, .335, .24, .014], [.33, .335, 1.12, .011]], f ? 7 : 4, 1, undefined, c); const star = new Cut(); for (let i = 0; i < 8; i++) { const p = (a, q, h) => [sin(a) * q, cos(a) * q, h], a = i * PI / 4; for (const s of [1, -1]) { const A = [[0, 0, .022 * s], p(a - PI / 8, .055, .008 * s), p(a, .125, 0), p(a + PI / 8, .055, .008 * s)]; star.facet(s > 0 ? A.reverse() : A); } } g.add(star, T(.33, .335, 1.22, 0, 1.05, PI / 2 - .5)); return { color: c, rim: r, [M.gold]: g };
}
const LASH = [.38, .13, -.12, -.35];
/** Boats of bundled reed, tarred, in pieces as long as a cell: the end that curls up, and the middle. The board lies in it at .13. */
const reed = end => f => {
  const c = new Cut(), r = new Cut(), k = f ? 9 : 5, s = f ? 3 : 1, tip = end ? [[.445, .52, .115, .058], [.445, -.20, .115, .060], [.410, -.40, .135, .062], [.250, -.545, .200, .062], [.085, -.625, .330, .055], [.030, -.650, .500, .044], [.020, -.590, .640, .030], [.015, -.515, .675, .012]] : [[.445, .52, .115, .058], [.445, 0, .115, .062], [.445, -.52, .115, .058]];
  both((e, c) => { limb(tip.map(p => [e * p[0], ...p.slice(1)]), k, s, [0, 0, 1], c); limb(tip.slice(0, end ? 6 : 3).map(([x, y, z, w]) => [e * max(.01, x - .010 - (end && y < -.3 ? .03 : 0)), y + (end && y < -.3 ? .05 : 0), z - .095, w * 1.15, w, .7]), k, s, [0, 0, 1], c); }, c);
  c.add(slab(end ? round([[-.43, .5], [-.43, -.36], [-.25, -.50], [.25, -.50], [.43, -.36], [.43, .5]].reverse(), .06, .5) : box(.43, .5, .01), -.05, .085, .01, 1, [], .8)); for (const y of end ? LASH.slice(0, 3) : LASH) both((e, c) => { limb([[e * .445, y - .022, .113, .070], [e * .445, y + .022, .113, .070]], k, 1, [0, 0, 1], c); }, r); if (end) for (const [y, z, w] of [[-.628, .36, .098], [-.650, .47, .082]]) limb([[-w, y, z, .040, .058], [w, y, z, .040, .058]], k, 1, [0, 0, 1], r); return { color: c, rim: r };
};
/** The round boat of the river: a basket, tarred outside. The board lies on it at .19. */
function quffa(f) {
  const n = f ? 40 : 14, p = [[.02, -.16, .5], [.30, -.15, .6]]; for (let i = 0; i < 7; i++) { const a = i / 7, r = .36 + .135 * sin(a * 1.75), z = -.11 + .27 * a; p.push([r, z, .6], [r + .014, z + .018, 1]); if (!f && i % 2) p.splice(-2); } p.push([.48, .16, .9], [.43, .16, .8], [.41, .06, .5], [0, .02, .5]); const r = new Cut(), m = f ? 34 : 0; r.add(lathe([[.462, .155, .6], [.500, .150, .8], [.512, .172], [.497, .196], [.470, .196], [.458, .176, .8]], n));
  for (let i = 0; i < m; i++) { const a = TAU * i / m, e = .10; r.add(limb([[cos(a) * .505, sin(a) * .505, .148, .010], [cos(a + e) * .488, sin(a + e) * .488, .202, .010], [cos(a + 1.6 * e) * .455, sin(a + 1.6 * e) * .455, .170, .010]], 4, 1)); } return { color: lathe(p, n), rim: r };
}
/** A raft: poles on blown-up goatskins. The board lies on it at .17. */
function raft(f) {
  const c = new Cut(), r = new Cut(), s = new Cut(), l = luck(4); for (let i = 0; i < 6; i++) { const x = -.405 + i * .162, a = .49 + .02 * l(), b = -.49 - .02 * l(); limb([[x, a, .085, .070, .062], [x + .01 * (l() - .5), 0, .088, .078, .064], [x, b, .085, .068, .060]], f ? 9 : 5, f ? 2 : 1, undefined, c); } for (const y of [-.36, .36]) { limb([[-.47, y, .150, .020], [0, y, .158, .022], [.47, y, .150, .020]], f ? 7 : 4, 1, [0, 1, 0], c); if (f) for (let i = 0; i < 6; i++) limb([[-.405 + i * .162 - .014, y - .034, .152, .012], [-.405 + i * .162 + .014, y + .034, .186, .012]], 5, 1, undefined, r), limb([[-.405 + i * .162 + .014, y - .034, .152, .012], [-.405 + i * .162 - .014, y + .034, .186, .012]], 5, 1, undefined, r); }
  both((e, c) => { for (const y of [-.25, .25]) limb([[e * .43, y + .20, -.01, .035], [e * .45, y + .13, -.01, .080, .075], [e * .46, y, -.01, .095, .085], [e * .45, y - .13, -.01, .080, .075], [e * .43, y - .20, -.01, .035]], f ? 10 : 5, f ? 2 : 1, undefined, c); }, s); return { color: c, rim: r, [mix(M.jasper, M.shell, .3)]: s };
}

/* ---------- banks, gates and the temple ---------- */
function banks() {
  const ROAD = (x, y) => { let z = .012 * rough(x, y); for (const [m, g, d] of [[1, .27, .5], [0, .455, 1], [-1, .375, .8]]) for (const e of [-1, 1]) z -= .062 * d * Math.exp(-(((y - m - e * g - .012 * sin(x * 2.2 + m)) / .055) ** 2)); return z - .02 * ss(1.40, 1.5, abs(y)); };
  cut('road', f => { const c = ground(9, 3, f ? 48 : 9, f ? 60 : 12, ROAD, z => .30 * clamp(.95 + 9 * z, .3, 1)), s = new Cut(), r = luck(12); if (f) for (let i = 0; i < 60; i++) { const x = (r() - .5) * 8.8, y = [.5, -.5, 1.42, -1.42][i & 3] + (r() - .5) * .16, w = .018 + .035 * r() * r(); s.add(lathe([[w, -.01, .5], [w * .9, w * .5], [w * .5, w * .9], [0, w]], 6), T(x, y, ROAD(x, y), r() * 6, [1, .7 + .4 * r(), .8])); } return { color: c, rim: s }; });
  const SOFT = (x, y) => .16 + .020 * rough(x * .8, y * 1.3) + .010 * sin(y * 26 + 2.5 * sin(x * 1.3) + x * 1.5) * ss(.45, .2, abs(y)) - .15 * ss(.44, .5, abs(y)) - .1 * ss(4.44, 4.5, abs(x));
  cut('bank', f => { const c = ground(9, 1, f ? 64 : 9, f ? 24 : 5, SOFT, z => .21 * clamp(1 + (z - .17) * 9, .3, 1)), s = new Cut(), r = luck(5); for (let i = 0; i < (f ? 23 : 0); i++) { const w = .195, x = -4.4 + i * .4 + .02 * (r() - .5); for (const y of [-.462, .462]) s.add(block(x, y, .0, w - .006, .040, .185 + .02 * r(), .016, 2), T(0, 0, 0, 0, 1, .02 * (r() - .5))); } if (!f) for (const y of [-.462, .462]) s.add(block(0, y, 0, 4.5, .04, .19, .016, 1)); return { color: c, rim: s }; });
  cut('water', () => quad(9.06, 3), 0, 'river', OVER, 1); cut('rings', () => quad(), 0, 'rings', OVER, 4); cut('wake', () => quad(1, 1), 0, 'wake', OVER, 2);
  // a gate in the wall at the end of a lane, looking to +x: what goes in goes down behind it
  cut('gate', f => {
    const c = new Cut(), r = new Cut(), d = new Cut(), k = f ? 2 : 1, step = f ? .35 : 1; c.add(slab(box(.27, .475, .02, 0, 0, step), -.1, .56, .02, k, [], .35)); c.add(slab(box(.30, .49, .02, 0, 0, step), -.1, .07, .015, k)); r.add(slab(box(.295, .492, .02, 0, 0, step), .485, .535, .012, k, [], .8));
    for (const y of [-.40, -.135, .135, .40]) { c.add(block(.215, y, .55, .055, .092, .09, .010, k)); c.add(block(.215, y, .63, .055, .050, .08, .010, k)); }
    const A = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; A.push([.272, cos(a) * .33, .13 + sin(a) * .29]); } A.push([.272, -.33, -.05], [.272, .33, -.05]); d.facet(A.map(p => [p[0] + .003, p[1], p[2]]), .3); for (let i = 0; i < 12; i++) { const a = PI * i / 12, b = PI * (i + .86) / 12, p = (t, q, x) => [x, cos(t) * q, .13 + sin(t) * q * .88]; r.facet([p(a, .335, .292), p(a, .395, .292), p(b, .395, .292), p(b, .335, .292)]); r.facet([p(a, .395, .292), p(a, .395, .270), p(b, .395, .270), p(b, .395, .292)], .8); } return { color: c, rim: r, '#0d0a08': d };
  });
  // the front of the temple: half round columns stuck with cones of clay in three colours, steps in the sky above them
  cut('column', f => { const c = new Cut(), r = new Cut(), d = new Cut(), n = f ? 14 : 6, H = 3.1; c.add(lathe([[.56, 0, .4], [.56, .16, .9], [.47, .20, .7], [.46, H, 1], [.40, H + .05]], n)); if (f) for (let i = 0; i < 15; i++) for (let k = 0; k < 9; k++) { const a = -PI * k / 8, z = .32 + i * .185, m = (i + (k < 5 ? k : 8 - k)) % 4; if (m === 1) continue; const o = lathe([[.072, 0, .7], [.066, .030], [.030, .038], [0, .038]], 5); (m ? r : d).add(o, new THREE.Matrix4().makeRotationZ(a).multiply(T(.455, 0, z, 0, 1, 0, PI / 2))); } return { color: c, rim: r, [DARK]: d }; });
  cut('merlon', f => { const c = new Cut(), k = f ? 2 : 1; for (const [w, z, h] of [[.48, 0, .34], [.31, .33, .30], [.15, .62, .28]]) c.add(block(0, 0, z, w, .42, h, .03, k)); return c; });
  cut('plank', f => { const c = new Cut(), r = new Cut(), l = luck(8); for (let i = 0; i < 4; i++) c.add(block(-.36 + i * .24 + .01 * l(), 0, .06 + .012 * l(), .110, .27, .035, .010, f ? 2 : 1)); for (const y of [-.20, .20]) c.add(block(0, y, .025, .5, .03, .04, .01, 1)); for (const y of [-.29, .29]) r.add(lathe([[.040, -.4, .3], [.040, .16], [.030, .185], [0, .19]], f ? 9 : 5), T(-.5, y)); return { color: c, rim: r }; });
  cut('tablet', f => { const c = slab(box(.40, .50, .13, 0, 0, f ? .25 : .8), 0, .17, .075, f ? 5 : 2), d = new Cut(), l = luck(3); if (f) for (let i = 0; i < 8; i++) { const y = .40 - i * .112; d.facet([[-.33, y - .050, .1715], [.33, y - .050, .1715], [.33, y - .043, .1715], [-.33, y - .043, .1715]], .6); for (let x = -.31; x < .28; x += .055 + .035 * l()) { const q = l(), w = .018, h = .055 + .02 * l(); d.facet(q < .55 ? [[x - w, y + .028, .172], [x, y - h + .025, .172], [x + w, y + .028, .172]] : [[x - .01, y - w, .172], [x + h, y, .172], [x - .01, y + w, .172]], .5); } } return { color: c, '#4a2414': d }; });
  cut('reeds', f => { const c = new Cut(), r = new Cut(), l = luck(21); for (let i = 0; i < (f ? 15 : 6); i++) { const x = (l() - .5) * .5, y = (l() - .5) * .22, a = l() * TAU, h = .55 + .45 * l(), b = .10 + .18 * l(), P = t => [x + cos(a) * b * t * t, y + sin(a) * b * t * t, -.1 + h * t], w = .016; if (i % 3) { const n = [-sin(a) * w, cos(a) * w]; for (let k = 0; k < 4; k++) { const p = P(k / 4), q = P((k + 1) / 4), u = 1 - k / 4, v = 1 - (k + 1) / 4; leaf(c, [[p[0] - n[0] * u, p[1] - n[1] * u, p[2]], [p[0] + n[0] * u, p[1] + n[1] * u, p[2]], [q[0] + n[0] * v, q[1] + n[1] * v, q[2]], [q[0] - n[0] * v, q[1] - n[1] * v, q[2]]].slice(0, k === 3 ? 3 : 4), .5 + .5 * k / 4); } } else { limb([[...P(0), .008, .008, .5], [...P(.5), .007], [...P(1), .005]], 4, 1, undefined, c); limb([[...P(.80), .018], [...P(.98), .016]], 6, 1, undefined, r); } } return { color: c, rim: r }; });
}

/* ---------- the palace ---------- */
/** Him who carries the flame: a skirt of fleece in five flounces, a cap, both hands round a bowl. */
function bearer(f) {
  const n = f ? 32 : 10, c = new Cut(), r = new Cut(), b = new Cut(), s = new Cut(), prof = [[.20, 0, .4]]; for (let i = 0; i < 5; i++) { const a = .218 - i * .022, z = .012 + i * .088; prof.push([a, z, .9], [a - .012, z + .055, 1], [a - .034, z + .086, .55]); } prof.push([.095, .465, .8]); const skirt = lathe(prof, n); if (f) for (let i = 0; i < skirt.p.length; i += 3) { const a = atan2(skirt.p[i + 1], skirt.p[i]), z = skirt.p[i + 2], k = 1 + .045 * abs(sin(a * 9 + floorOf(z) * 1.57)) * (z < .45 ? 1 : 0); skirt.p[i] *= k; skirt.p[i + 1] *= k * .92; } c.add(skirt);
  limb([[0, .01, .44, .098, .080, .8], [0, .015, .53, .112, .085], [0, .015, .61, .128, .080], [0, .005, .665, .085, .060], [0, -.005, .70, .042, .042]], f ? 16 : 6, f ? 3 : 1, undefined, b); limb([[0, -.005, .70, .040, .042], [0, -.015, .755, .066, .070], [0, -.012, .81, .066, .070], [0, .0, .85, .045, .050]], f ? 14 : 6, f ? 3 : 1, undefined, b);
  limb([[0, -.050, .735, .048, .030], [0, -.070, .670, .042, .026], [0, -.075, .610, .028, .018]], f ? 9 : 4, f ? 2 : 1, undefined, s); r.add(lathe([[.070, .795, .6], [.086, .805], [.090, .830], [.080, .850], [.070, .848, .7], [.064, .890], [.040, .918], [0, .925]], f ? 20 : 7), T(0, -.004));
  both((e, c) => limb([[e * .115, .015, .625, .040], [e * .172, -.055, .555, .036], [e * .150, -.150, .525, .030], [e * .092, -.215, .540, .026], [e * .078, -.240, .545, .024]], f ? 9 : 4, f ? 3 : 1, [0, 0, 1], c), b);
  r.add(lathe([[.030, .475, .5], [.050, .485], [.090, .520], [.108, .560], [.104, .570], [.090, .556, .7], [.050, .530, .4], [0, .525, .3]], f ? 20 : 7), T(0, -.265)); return { color: c, [mix(M.jasper, M.shell, .34)]: b, [DARK]: s, rim: r };
}
const floorOf = z => Math.floor((z - .012) / .088);
/** One of the brood: haunches, claws, a tail with a sting, and more horn than head. It looks to -y, bent as if it listened. */
function demon(f) {
  const n = f ? 12 : 6, s = f ? 3 : 1, c = limb([[0, .13, .10, .085, .09, .7], [0, .10, .20, .135, .125, .9], [0, .02, .34, .125, .115], [0, -.045, .44, .142, .105], [0, -.075, .51, .085, .075]], n, s), h = new Cut(), w = new Cut();
  limb([[0, -.055, .52, .068, .070], [0, -.115, .585, .108, .092], [0, -.190, .575, .092, .076], [0, -.262, .535, .060, .050], [0, -.300, .515, .044, .034]], n, s, undefined, c);
  both((e, c) => { limb([[e * .10, .09, .20, .065, .08], [e * .155, -.02, .145, .048, .06], [e * .150, .045, .06, .030, .035], [e * .155, -.02, .018, .034, .018], [e * .160, -.12, .012, .030, .010]], f ? 9 : 5, f ? 2 : 1, undefined, c); limb([[e * .125, -.045, .455, .050], [e * .215, -.060, .365, .038], [e * .205, -.170, .300, .030], [e * .165, -.235, .305, .026]], f ? 9 : 5, f ? 2 : 1, undefined, c); limb([[e * .085, -.095, .625, .016, .012], [e * .165, -.070, .640, .030, .008], [e * .225, -.045, .665, .004, .004]], f ? 7 : 4, f ? 2 : 1, [0, 1, 0], c); }, c);
  limb([[0, .16, .13, .045], [0, .27, .075, .034], [0, .37, .11, .028], [0, .425, .22, .024], [0, .40, .335, .020], [0, .335, .375, .018]], f ? 8 : 4, s, undefined, c); limb([[0, .345, .372, .026], [0, .295, .380, .022], [0, .245, .345, .003]], f ? 8 : 4, f ? 2 : 1, undefined, h);
  both((e, c) => { limb([[e * .055, -.115, .650, .040, .038], [e * .125, -.095, .715, .036], [e * .190, -.090, .800, .029], [e * .200, -.115, .905, .019], [e * .150, -.150, 1.000, .004]], f ? 10 : 5, f ? 4 : 1, undefined, c); for (const k of f ? [-1, 0, 1] : []) { limb([[e * (.165 + k * .022), -.235 - (k ? 0 : .01), .300, .010], [e * (.160 + k * .030), -.285, .275, .009], [e * (.155 + k * .030), -.300, .240, .001]], 5, 1, undefined, c); limb([[e * (.160 + k * .022), -.115, .014, .011], [e * (.162 + k * .030), -.165, .012, .003]], 5, 1, undefined, c); } }, h); both((e, c) => limb([[e * .026, -.300, .500, .010], [e * .030, -.312, .460, .002]], 4, 1, undefined, c), h);
  both((e, c) => { const a = [e * .060, .075, .46], b = [e * .205, .165, .760], t = [[e * .335, .275, .600], [e * .285, .285, .420], [e * .205, .265, .300], [e * .110, .205, .230]]; let was = t[0]; leaf(c, [a, b, t[0]]); for (const p of t.slice(1)) { const m = [0, 1, 2].map(j => (was[j] + p[j]) / 2 * .82 + a[j] * .18); leaf(c, [a, was, m], .85); leaf(c, [a, m, p], .85); was = p; } limb([[...a, .018], [...b, .014], [e * .270, .215, .690, .010], [...t[0], .003]], 5, 1, undefined, c); }, w);
  return { color: c, rim: h, [mix(M.bitumen, M.carnelian, .30)]: w };
}
function halls() {
  cut('bearer', bearer); cut('demon', demon); cut('eyes', f => ({ light: both((e, c) => limb([[e * .044, -.248, .598, .021, .013], [e * .064, -.222, .612, .018, .010]], f ? 7 : 4, 1, undefined, c)) }));
  cut('flag', f => { const c = new Cut(), l = luck(6), k = f ? 2 : 1; if (!f) return slab(box(.482, .482, .02, 0, 0, 1), 0, .10, .02, 1); for (const [x, y, w, h] of [[-.245, .245, .240, .240], [.245, .165, .240, .320], [-.245, -.245, .240, .240], [.245, -.325, .240, .160]]) c.add(block(x, y, 0, w, h, .096 + .008 * l(), .016, k), T(0, 0, 0, 0, 1, .006 * (l() - .5), .006 * (l() - .5))); return c; });
  // a block of wall: niches all round, as every great house has them, and on it a flower in a frame
  const side = [[-.47, -.47], [-.30, -.47], [-.30, -.425], [-.20, -.425], [-.20, -.47], [-.06, -.47], [-.06, -.425], [.06, -.425], [.06, -.47], [.20, -.47], [.20, -.425], [.30, -.425], [.30, -.47]], turn = (p, k) => { let [x, y] = p; for (; k--;) [x, y] = [-y, x]; return [x, y]; };
  for (const kind of [0, 1]) cut('wall ' + kind, f => {
    const c = new Cut(), r = new Cut(), path = f ? round([0, 1, 2, 3].flatMap(k => side.map(p => turn(p, k))), .008, 2) : box(.47, .47, .02, 0, 0, 1), inn = box(.335, .335, .03, 0, 0, f ? .5 : 1), H = .40; wall(c, path, edge(0, H, .018, f ? 2 : 1, .25)); floor(c, path, .018, H, [[inn, 0]]); wall(c, inn, [[0, H - .055, 1, 0, .45], [0, H - .012, 1, 0, .9], [.010, H, .5, .8, 1]].map(q => [q[0], ...q.slice(1)]), -1); floor(c, inn, 0, H - .055, [], .62); c.add(slab(box(.49, .49, .02, 0, 0, 1), -.02, .055, .012, 1));
    if (!kind) { for (let i = 0; i < 8; i++) { const a = i * PI / 4, p = (q, t, h) => [sin(a + t) * q, cos(a + t) * q, H - .055 + h], tip = p(.265, 0, .004), rib = p(.17, 0, .036), foot = p(.075, 0, .018), l = p(.205, -.30, .004), k = p(.205, .30, .004); r.facet([foot, rib, l]); r.facet([l, rib, tip]); r.facet([tip, rib, k]); r.facet([k, rib, foot]); } r.add(lathe([[.070, H - .055, .5], [.066, H - .02], [.035, H - .008], [0, H - .006]], f ? 16 : 6)); }
    else { r.add(block(0, 0, H - .055, .215, .215, .035, .012, f ? 2 : 1)); c.add(block(0, 0, H - .03, .105, .105, .045, .012, f ? 2 : 1)); } return { color: c, rim: r };
  });
  // a lamp: a saucer of clay with a pinched lip, on a foot
  cut('lamp', f => { const n = f ? 18 : 7, c = lathe([[.36, 0, .4], [.38, .10, .9], [.20, .20, .7], [.17, .50], [.30, .62, .8], [.50, .78], [.52, .88], [.46, .90], [.36, .80, .6], [0, .76, .4]], n); for (let i = 0; i < c.p.length; i += 3) if (c.p[i + 2] > .6 && c.p[i + 1] < -.2) c.p[i + 1] *= 1.18; return c; });
  own = 'crossing '; cut('puff', () => quad(), 0, 'puff', { ...OVER, defines: { FACING: 1, GROW: '(.35 + .9 * sqrt(clamp(vA / .9, 0., 1.)))', RISE: '(.42 * clamp(vA / .9, 0., 1.))', LONG: '.9', THICK: '.34' } }, 5); own = 'palace '; cut('soot', () => quad(), 0, 'puff', { ...OVER, defines: { FACING: 1, GROW: '(.30 + 1.1 * sqrt(clamp(vA / 1.6, 0., 1.)))', RISE: '(.7 * clamp(vA / 1.6, 0., 1.))', LONG: '1.6', THICK: '.85' } }, 5);
  cut('breath', () => quad(), 0, 'breath', OVER, 5); cut('shade', () => quad(1.3, 1), 0, 'shade', TIMES, 2);
}
const FORE = leg([[0, 0, .06, .034, .060], [0, .005, -.07, .024, .034], [0, -.004, -.19, .0165, .019], [0, .002, -.31, .012, .0125], [0, -.002, -.40, .013, .014]], [[0, -.004, -.400, .015, .018], [0, -.016, -.440, .018, .022]]), HIND = leg([[0, -.01, .06, .044, .085], [0, -.020, -.06, .034, .060], [0, .030, -.17, .019, .026], [0, .058, -.225, .015, .020], [0, .034, -.33, .0125, .013], [0, .012, -.425, .013, .014]], [[0, .010, -.425, .015, .018], [0, -.004, -.465, .018, .022]]);
export function sculpt(pool) {
  P = pool; own = 'crossing '; cut('ass', ass); cut('ox', ox); cut('gazelle', gazelle); cut('fallen', f => { const c = {}, lie = T(0, 0, .10, 0, 1, 0, PI / 2), put = (o, m) => { for (const [k, p] of Object.entries(o)) (c[k] ||= new Cut()).add(p, new THREE.Matrix4().multiplyMatrices(lie, m)); }; put(gazelle(f), T(0, 0, -.50)); for (const e of [-1, 1]) { put(FORE(f), T(e * .05, -.17, -.06, 0, 1, -.7 - .25 * e)); put(HIND(f), T(e * .055, .22, -.04, 0, 1, .5 + .3 * e)); } return c; }); cut('goatfish', goatfish);
  cut('leg', leg([[0, 0, .05, .050, .075], [0, .005, -.08, .034, .046], [0, -.005, -.17, .022, .026], [0, 0, -.27, .018, .019], [0, -.004, -.315, .024, .026]], [[0, -.006, -.315, .026, .030], [0, -.014, -.350, .030, .036]]));
  cut('fore', FORE); cut('hind', HIND);
  cut('wheel', wheel); cut('cart', cart); cut('war', war); cut('prow', reed(1)); cut('reed', reed(0)); cut('quffa', quffa); cut('raft', raft); banks(); own = 'palace '; halls();
}
