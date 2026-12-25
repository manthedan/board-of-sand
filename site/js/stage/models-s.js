// Sculptor S: jars that pour, and the carts of a caravan. Units: a jar 1 = the height of its four layers, standing along y; a cart 1 = one cell. z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';
import { LIT, ROOM } from './light.js';
import { WINDOW } from './window.js';
import { workshop, made } from './place.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt, PI } = Math;
let seed = 11; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296, jit = a => (rnd() - .5) * 2 * a;

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m); for (const x of o.a) this.a.push(x); for (const i of o.i) this.i.push(i + k);
    for (const [to, from, w] of [[this.p, o.p, m], [this.n, o.n, N]]) if (!m) for (const x of from) to.push(x); else for (let i = 0; i < from.length; i += 3) { v.fromArray(from, i); w === N ? v.applyMatrix3(N).normalize() : v.applyMatrix4(m); to.push(v.x, v.y, v.z); } return this;
  }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['ao', this.a, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z);
/** A net of n by m meshes through f(i / n, j / m, i, j) = [x, y, z, ao]. loop: j goes all the way round. Seen from where j runs right and i runs up. */
function net(n, m, f, loop = false) {
  const c = new Cut(), W = m + 1, N = c.n; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = f(i / n, j / m, i, j); c.p.push(q[0], q[1], q[2]); c.a.push(q[3] ?? 1); N.push(0, 0, 0); }
  const P = c.p, tri = (a, b, d) => { a *= 3; b *= 3; d *= 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, d]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * W + j; tri(k, k + 1, k + W + 1); tri(k, k + W + 1, k + W); c.i.push(k, k + 1, k + W + 1, k, k + W + 1, k + W); }
  if (loop) for (let i = 0; i <= n; i++) { const a = i * W * 3, b = a + m * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; }
  for (let k = 0; k < N.length; k += 3) { const l = hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; } return c;
}
/** Through a profile of [r, z, ao], round and round. A point with a fourth number is a sharp edge. shape(angle, r, z) may push it about. */
function lathe(prof, seg, shape) {
  const c = new Cut(); let from = 0; for (let k = 1; k < prof.length; k++) if (prof[k][3] || k === prof.length - 1) { const P = prof.slice(from, k + 1); from = k; c.add(net(P.length - 1, seg, (_, u, i) => { const [r, z, a = 1] = P[i], t = u * TAU, q = shape ? shape(t, r, z) : r; return [q * cos(t), q * sin(t), z, a]; }, true)); } return c;
}
/** A profile made smooth: k points between each two. */
function soft(pts, k = 4) { const o = []; for (let i = 0; i < pts.length - 1; i++) { const b = pts[i], c = pts[i + 1], a = b[3] ? b : pts[i - 1] || b, d = c[3] ? c : pts[i + 2] || c; for (let j = 0; j < k; j++) { const t = j / k, q = [0, 1, 2].map(m => { const [p, q, r, s] = [a, b, c, d].map(x => x[m] ?? 1); return .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t); }); if (!j && b[3]) q.push(1); o.push(q); } } o.push(pts[pts.length - 1]); return o; }
/** Not a circle but a stone cut square, rubbed round at the corners. */
const square = p => (t, r) => r / (abs(cos(t)) ** p + abs(sin(t)) ** p) ** (1 / p);
/** A cord through points [x, y, z]; r a number or f(t). */
function cord(pts, r, seg, steps) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), F = c.computeFrenetFrames(steps), R = r.call ? r : () => r;
  return net(steps, seg, (t, u, i) => { const p = c.getPointAt(t), a = u * TAU, q = R(t), A = F.normals[i], B = F.binormals[i]; return [p.x + (A.x * cos(a) + B.x * sin(a)) * q, p.y + (A.y * cos(a) + B.y * sin(a)) * q, p.z + (A.z * cos(a) + B.z * sin(a)) * q]; }, true);
}
const heap = () => new Cut(), parts = o => Object.fromEntries(Object.entries(o instanceof Cut ? { color: o } : o).map(([k, c]) => [k, c.geo()]));
/** A bar with rubbed edges: its middle at x, y, its foot on z; w, d, h. */
const box = (x, y, z, w, d, h, seg = 20, p = 9, e = .06) => [lathe([[.5, 0, .45], [.5, 1 - e, .85], [.5 - min(.12, e * h / max(w, d)), 1, 1, 1], [.0005, 1]], seg, square(p)), at(x, y, z, 0, 0, 0, w, d, h)];

/* ---------- glass and what is in it ---------- */
const VERT = /* glsl */`
attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform vec3 uEye; uniform float uTime; varying vec3 vW, vN, vO, vE; varying vec4 vFx, vCol, vL; varying float vS, vA; varying vec2 vUp;
#define CX vec3(iR0.x, iR1.x, iR2.x)
#define CY vec3(iR0.y, iR1.y, iR2.y)
#define CZ vec3(iR0.z, iR1.z, iR2.z)
void put(vec3 o, vec3 n) { vec4 p = vec4(o, 1.); vec3 a = CX, b = CY, c = CZ; a /= dot(a, a); b /= dot(b, b); c /= dot(c, c); vO = o; vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vec3 e = vW - uEye; vE = vec3(dot(a, e), dot(b, e), dot(c, e)); vN = normalize(a * n.x + b * n.y + c * n.z); vFx = iFx; vCol = iCol; vS = length(CX); vA = ao; vUp = normalize(vec2(iR1.x, iR1.y)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }
`;
const FRAG = /* glsl */`
precision highp float; precision highp sampler3D; varying vec3 vW, vN, vO, vE; varying vec4 vFx, vCol, vL; varying float vS, vA; varying vec2 vUp;
uniform sampler3D uN0; uniform vec4 uNs, uPool; uniform float uTime, uClear, uAmb; uniform vec3 uEye, uHall, uFog; uniform vec2 uRes; uniform sampler2D uAo;
${LIT}${ROOM}${WINDOW}
vec4 n0(vec3 p) { return texture(uN0, p) * uNs.xxxz + uNs.yyyw; }
float seen(){ float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, vW.z) * (1. - vFx.w) * uClear; return 1. - max(vFx.x, max(cut, 1. - smoothstep(.12, .42, distance(vW, uEye)))); }
/** The lamp as it comes to this spot: dimmer away from its pool, coloured by the window. sh: how much of it is not in shadow. */
vec3 lamp(out float sh) { float rr = length(vW.xy - uPool.xy), pool = mix(1., uHall.z, smoothstep(uPool.z * uHall.x, uPool.w * uHall.y, rr)) * mix(.42, 1., smoothstep(-1., -.02, vW.z)); sh = crisp(vW, vN, ign(gl_FragCoord.xy) * 6.2831853, 4.); return uKeyC * pool * windows(vW, vFx.w); }
vec3 far(vec3 o) {
#ifdef LOW
  float d = distance(vW, uEye); o = mix(o, uFog, 1. - exp(-pow(max(0., d - 2.4) * .16, 1.35)));
#endif
  return min(o, vec3(12.));
}
`;
/** One layer. `glow` says from where to where it reaches, measured against its own weight and not along the jar: however the jar leans, it lies level. */
const BREW = [`${VERT} void main(){ put(position, normal); float g = iFx.y; vec4 q; q.w = mod(g, 2.); g = floor(g * .5); q.z = mod(g, 8.) / 7.; g = floor(g * .125); q.y = mod(g, 1024.) / 1023. * 1.6 - .8; q.x = floor(g / 1024.) / 1023. * 1.6 - .8; vL = q; }`,
  `${FRAG}
float bar(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
/** The mark a liquid carries in each measure: dots, combs, rings, blossoms, waves, wedges, leaves, bars. Below zero: inside. */
float mark(vec2 p, float r, float w, float m) {
  if (m == 2.) { float u = clamp(p.x / (w * 1.32), -1., 1.); return max(abs(p.y - sin(u * 9.42) * r * .62) * .62 - r * .20, abs(p.x) - w * 1.32); } p.x -= w * clamp(floor(p.x / w + .5), -1., 1.);
  if (m == 3.) return length(p) - r * .8; if (m == 8.) return (abs(p.x) + abs(p.y) - r) * .7; if (m == 1.) return abs(length(p) - r * .72) - r * .25; if (m == 10.) return min(bar(p, vec2(r, r * .31)), bar(p, vec2(r * .31, r)));
  if (m == 7.) return max(-p.y * .5 + abs(p.x) * .87 - r * .42, p.y - r * .7); if (m == 5.) return seg(vec2(abs(p.x), p.y), vec2(0., r * .5), vec2(r * .9, -r * .55)) - r * .28; return bar(p, vec2(r * .9, r * .36));
}
void main(){
  float k = seen(); if (k < .01) discard; float t = uTime, R = vA, wave = vL.z, sd = floor(vFx.z) * .37; vec2 up = vUp, side = vec2(up.y, -up.x), o = vO.xy - vec2(0., .6); float h = dot(o, up), x = dot(o, side);
  float swell = (sin(x / R * 3.1 + t * 13. + sd) * .60 + sin(x / R * 5.7 - t * 19. + vO.z / R * 2.) * .40) * wave * .026, a = vL.x + swell * .35, b = vL.y + swell * (vL.w > .5 ? 1. : .35); if (h < a && vL.x > -.79) discard;
  vec3 T = vCol.rgb, V = normalize(uEye - vW), N = normalize(vN), key; float sh, m = floor(vCol.w + .5), lum = dot(T, vec3(.3, .55, .15)), px = fwidth(vO.y); key = lamp(sh); sh = .35 + .65 * sh; T = max(T, vec3(.010)); vec3 rich = T / max(max(T.r, T.g), T.b); vec3 c;
  if (h > b) {      // above its surface: does the look go down onto it, inside the jar?
    if (vL.w < .5) discard; vec3 e = normalize(vE); float dn = dot(e.xy, up); if (dn > -.004) discard; vec3 q = vO + e * (b - h) / dn; float y = q.y, r = R * (y < .075 ? .80 : y < .965 ? .92 : mix(.92, .52, clamp((y - .965) / .155, 0., 1.))); float d = length(q.xz) / r; if (d > 1. || y < 0.) discard;
    float w = n0(vec3(q.xz / R * .5, t * (.05 + wave * .6) + sd)).w; vec3 n = normalize(vec3(side * w * .12 * (1. + 4. * wave), 0.) + vec3(up, 0.)), r3 = reflect(-V, vec3(0., 1., 0.) + n.xzy * vec3(.12, 0., .12)); c = T * (key * sh * .30 + uAmb * .10) * (1.15 + .5 * w) + T * .35 * smoothstep(.6, 1., d) * key * .3 + room(normalize(r3), .10) * uAmb * .30;
  } else {
    float nv = max(dot(N, V), 0.), flow = t * (.018 + .20 * wave); vec3 q = vec3(vO.x / R * .050, vO.y * .115, vO.z / R * .04 + sd);
    vec4 s1 = n0(q * .8 + vec3(sin(vO.y * 7. + t * .11) * .03, flow * .6, t * .008)), s2 = n0(q * vec3(1.9, 1.2, 1.5) + s1.xyz * .16 + vec3(t * .017, -flow * 1.7, .4)); float veil = exp(-abs(s2.w) * 9.), curl = s1.w * .7 + s2.w * .3;
    // The lamp goes in on its own side and comes out opposite, gathered: there a jar of wine shines.
    vec2 K = normalize(vec2(uKey.x > 0. ? -1. : 1., -.35 * uKey.y)); float across = .5 + .5 * dot(N.xy, K), leak = pow(clamp(dot(N, normalize(vec3(K * .80, .60))), 0., 1.), 6.), front = clamp(dot(N, uKey) * .7 + .3, 0., 1.), deep = b - h, foot = smoothstep(0., .10, vO.y);
    vec3 body = pow(T, vec3(1. + .35 * nv + .45 * (1. - across))), glow = body * .34 + rich * (.006 + .03 * lum);      // the way through the middle is the longest: there it is darkest
    c = body * key * .3183 * sh * (.05 + .10 * front + .50 * across * across * across + 2.8 * leak) + body * (uRoom[7] + uRoom[9] + uRoom[8]) * .14 * uAmb + glow * (.07 + 2.0 * across * across * across) * (.25 + .75 * nv);
    c *= exp(clamp(.55 * veil + 1.3 * curl + .8 * s1.y * wave - .22, -.9, .75)) * (.6 + .4 * foot); c += rich * veil * leak * (key * .022 * sh + .012); c = mix(c, c * 1.3 + rich * .02, pow(1. - nv, 3.));
    float rise = smoothstep(.46, .62, n0(vec3(vO.x * 6., vO.y * 6. - t * 1.1, vO.z * 6. + sd)).w) * wave; c += (rich * .5 + .2) * rise * key * .02;
    if (vL.w > .5) c += (c + rich * .02) * (.9 * exp(-deep / max(.0065, px)) + .35 * exp(-deep / .035)); else c *= 1. - .34 * exp(-deep / max(.010, px)); if (vL.x > -.79) c += (c * .5 + rich * .02) * exp(-(h - a) / max(.007, px));
    float still = smoothstep(.985, .998, up.y) * (1. - smoothstep(.15, .5, wave)), r = min(R * .15, .05); if (still > .01) {
      float X = asin(clamp(vO.x / (.925 * R), -1., 1.)) * .925 * R, d = mark(vec2(X, (fract(vO.y * 4.) - .5) * .25), r, R * .5, m), in_ = smoothstep(px * .8, -px * .8, d), rim = smoothstep(px * 1.6 + r * .16, 0., abs(d)); bool pale = lum > .30;
      in_ *= still * smoothstep(0., .4, vO.z / R) * smoothstep(r * .9, r * .4, px); vec3 ink = pale ? c * T * .16 : mix(rich, vec3(1., .93, .82), .62) * (key * .15 * sh * (.6 + .4 * front) + .035); c = mix(c, ink, in_ * .86); c *= 1. - .25 * rim * still * (1. - in_) * smoothstep(0., .4, vO.z / R);
    }
  }
  gl_FragColor = vec4(far(c), k); }`];
/** Thin old glass. First what one sees of its far wall, then its near one. */
const PANE = back => [`${VERT} void main(){ put(position, normal); vL = vec4(0.); }`, `${FRAG} void main(){
  float k = seen(); if (k < .01${back ? ' || gl_FrontFacing' : ' || !gl_FrontFacing'}) discard; vec3 N = normalize(vN), V = normalize(uEye - vW), key; float sh; key = lamp(sh); sh = .3 + .7 * sh; ${back ? 'N = -N;' : ''} float nv = max(dot(N, V), 0.), edge = pow(1. - nv, 2.4), w = n0(vec3(vO.xy * vec2(3., 1.1), vO.z * 2.)).w, high = smoothstep(.06, .30, vO.y) * smoothstep(1.04, .93, vO.y);
  vec3 H = normalize(uKey + V), ax = normalize(vec3(vUp.x, vUp.y, 0.)), hp = normalize(H - ax * dot(H, ax)), np = normalize(N - ax * dot(N, ax) + 1e-4); float run = max(dot(np, hp), 0.), line = pow(run, 700.) * (.25 + .75 * smoothstep(.02, .05, abs(vO.y - .70))) + .16 * pow(run, 26.);
  vec3 g = mix(vCol.rgb, vec3(.62, .80, .74), .45), n = normalize(N + vec3(w * .05, w * .03, 0.));
  ${back ? `vec3 c = g * (key * .3183 * sh * (.20 + .5 * pow(clamp(dot(vN, normalize(vec3(uKey.xy, -.4))), 0., 1.), 3.)) + uAmb * .10) * (.25 + 1.1 * edge) ; float a = .10 + .42 * edge;`
    : `float F = .035 + .965 * pow(1. - nv, 5.); vec3 c = room(reflect(-V, n), .05) * (F * 1.7 + .05) * uAmb + key * sh * (line * .085 * high) + g * edge * (key * .20 * sh + .10 * uAmb); float a = clamp(.02 + .62 * edge + F * .3 + line * .34 * high, 0., .9);`}
  gl_FragColor = vec4(far(c), a * k); }`];
/** What a jar throws on the wall behind it: its own shadow, and the light that has gone through it. */
const FLAT = `${VERT} void main(){ put(position, normal); vL = vec4(0.); }`, FALLS = [FLAT, `${FRAG} void main(){ vec2 q = vO.xy; float k = seen() * exp(-q.x * q.x * 3.4 - q.y * q.y * 3.4) * smoothstep(1., .55, max(abs(q.x), abs(q.y))); if (k < .003) discard; float sh; vec3 key = lamp(sh); vec3 T = vCol.rgb; float w = n0(vec3(vO.xy * 1.1, uTime * .05 + vFx.z)).w; gl_FragColor = vec4(far(T * (key * .3183 * (.5 + .5 * sh) + .22) * vFx.y * (1. + .5 * w)) * k, 1.); }`];
const DARK = [FLAT, `${FRAG} void main(){ vec2 q = vO.xy; q.x /= .42; float d = length(vec2(q.x, max(abs(q.y) - .52, 0.) * 2.4)), k = seen() * smoothstep(1.05, .35, d) * .62; if (k < .004) discard; gl_FragColor = vec4(0., 0., 0., k); }`];
/** A stream is a rope: it turns as it falls, and grows thinner the faster it goes. `glow`: how long it is in its own widths. */
const FALLING = [`${VERT} void main(){ float L = iFx.y, z = position.z, u = z * L, a = atan(position.y, position.x), thin = mix(1., .62, sqrt(z)) * (z > .985 ? 1.5 : 1.), tw = u * 1.15 - uTime * 21., r = thin * (1. + .20 * cos(2. * a - tw) + .07 * sin(u * 2.3 - uTime * 31.)); vec3 n = normalize(vec3(cos(a) + .40 * sin(2. * a - tw) * -sin(a), sin(a) + .40 * sin(2. * a - tw) * cos(a), 0.)); put(vec3(cos(a) * r * .5, sin(a) * r * .5, z), n); vL = vec4(u, a, tw, L); }`,
  `${FRAG} void main(){ float k = seen(); if (k < .01) discard; vec3 T = max(vCol.rgb, vec3(.01)), N = normalize(vN), V = normalize(uEye - vW), key, rich = T / max(max(T.r, T.g), T.b); float sh; key = lamp(sh); sh = .5 + .5 * sh; float nv = max(dot(N, V), 0.), leak = pow(clamp(dot(N, normalize(vec3(uKey.x > 0. ? -1. : 1., -.2, .7))), 0., 1.), 2.), H = max(dot(N, normalize(uKey + V)), 0.);
  vec3 c = T * key * .3183 * sh * (.7 * clamp(dot(N, uKey), 0., 1.) + 1.2 * leak) + rich * (.04 + .10 * nv) + key * sh * pow(H, 90.) * .30 + room(reflect(-V, N), .08) * (.04 + .9 * pow(1. - nv, 5.)) * uAmb * 1.4; c *= .85 + .3 * sin(2. * vL.y - vL.z + 1.); gl_FragColor = vec4(far(c), k * mix(.93, 1., nv)); }`];

/** Give one part of a model its own paint. */
function dip(pool, name, paint, [v, f], order, how = {}) {
  if (!pool.alone) return; const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: pool.mat.uniforms, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...how });
  const low = () => { const on = !!pool.mat.defines?.LOW; if (!!m.defines?.LOW === on) return; m.defines = on ? { LOW: 1 } : {}; m.needsUpdate = true; }; low();
  for (const p of pool.models.get(name)) if (p.paint === paint) for (const b of [p.hi, p.lo]) if (b && !b.mesh) { pool.alone(b, m, order); b.mesh.onBeforeRender = low; } pool.brew?.();
}

/* ---------- the jars ----------  Their measures are those of vessels.js (outline, inside). */
const UP = at(0, 0, 0, -PI / 2), turn = (l, R) => l.map(([y, r, a = 1, e]) => (e ? [r * R, y, a, e] : [r * R, y, a]));      // what is turned about z stands along y
/** What is stone about a jar: the foot with the cup in which the glass sits, the collar, the lip, two small ears. */
function jar(fine, R) {
  const n = fine ? 32 : 13, k = fine ? 3 : 1, c = heap(), r = heap(), L = (o, l, s) => o.add(lathe(soft(turn(l, R), k), n, s), UP);
  L(c, [[-.09, .001, .4, 1], [-.09, .60, .5, 1], [-.080, .66], [-.068, .64, .8], [-.056, .50, .45], [-.040, .49, .5], [-.030, .60, .7], [-.018, .82, .9], [.004, .965], [.030, 1.012], [.058, 1.022, 1, 1], [.060, .975, .7, 1], [.034, .955, .5]]);
  L(c, [[1.030, .945, .5], [1.032, .985, .8, 1], [1.052, .965], [1.082, .82, .95], [1.106, .655, .7], [1.128, .585, .55], [1.150, .575, .6], [1.176, .605, .8], [1.194, .70, .95], [1.206, .755], [1.220, .765], [1.231, .735, 1, 1], [1.229, .575, .8], [1.20, .525, .5], [1.13, .515, .15]]);
  L(r, [[1.118, .60, .5, 1], [1.122, .665], [1.130, .675], [1.138, .665], [1.142, .59, .5, 1]]); L(r, [[-.050, .50, .4, 1], [-.046, .565], [-.040, .57], [-.034, .52, .5, 1]]);
  if (fine) for (const s of [-1, 1]) c.add(cord([[s * .60 * R, 1.166, 0], [s * .86 * R, 1.170, 0], [s * 1.02 * R, 1.128, 0], [s * .95 * R, 1.060, 0], [s * .90 * R, 1.040, 0]], t => .085 * R * (1.1 - .3 * sin(t * PI)), 8, 12)); return { color: c, rim: r };
}
const shell = (fine, R) => { const l = lathe(soft(turn([[.034, .93], [.06, .985], [.10, 1.0], [.5, 1.0], [.94, 1.0], [1.0, .985], [1.05, .935]], R), fine ? 3 : 1), fine ? 40 : 18); return { color: heap().add(l, UP), rim: heap().add(l, UP) }; };
const brew = (fine, R) => { const l = lathe(soft(turn([[.0, .001], [.004, .60], [.03, .86], [.075, .92], [.5, .92], [.965, .92], [1.03, .86], [1.08, .68], [1.12, .52], [1.23, .52]], R), fine ? 3 : 1), fine ? 40 : 18), c = heap().add(l, UP); c.a.fill(R); return c; };
/** Stoppers, 1 = the half width of the jar: a gold one with a rosette on its head, and clay with a cord and two seals pressed in. */
function lid(fine) {
  const n = fine ? 32 : 14, c = lathe(soft([[.001, -.10, .5, 1], [.50, -.10, .5, 1], [.52, .05, .6], [.70, .06, .8, 1], [.80, .10], [.80, .17], [.70, .22, .9, 1], [.42, .27, .7], [.24, .36, .6], [.22, .44, .8], [.33, .52], [.33, .64], [.20, .74], [.001, .77]], fine ? 3 : 1), n, (t, r, z) => (z > .06 && z < .24 ? r * (1 + .035 * cos(t * 14)) : r)); return { color: heap().add(c, UP), rim: heap().add(lathe(soft([[.56, -.02, .4, 1], [.62, .02], [.60, .055, .5, 1]], 2), n), UP) };
}
function clay(fine) {
  const n = fine ? 36 : 14, w = (t, r, z) => r * (1 + .045 * sin(t * 3 + z * 9) + .03 * sin(t * 7 - z * 14)), c = heap().add(lathe(soft([[.60, -.55, .4, 1], [.74, -.42, .7], [.82, -.18], [.86, .02], [.80, .22], [.58, .36], [.30, .43], [.001, .45]], fine ? 4 : 1), n, w), UP), r = heap();
  for (const h of [-.30, -.02]) r.add(lathe(soft([[.80, h - .05, .4, 1], [.89, h - .02], [.89, h + .02], [.80, h + .05, .4, 1]], 2), n, w), UP); for (const [x, y] of [[-.26, .10], [.30, .14]]) c.add(lathe(soft([[.23, -.06, .5], [.20, .05], [.16, .06, 1], [.12, .02, .5], [.001, .02, .7]], 2), fine ? 16 : 8), at(x, y, .74, -.25, x * .5)); return { color: c, rim: r };
}
/** Pegs of burnt clay pushed into a wall: their heads make the pattern. A strip four long and one high. */
function pegs(fine) {
  const o = { [M.carnelian]: heap(), [M.shell]: heap(), [M.bitumen]: heap() }, k = Object.values(o), one = lathe(fine ? [[.5, -.06, .5], [.44, .19, .95], [.001, .31]] : [[.5, -.1, .5], [.001, .3]], fine ? 7 : 4), P = 1 / 7; for (let i = 0; i < 28; i++) for (let j = 0; j < 7; j++) { const z = abs((i % 8) - 4), d = ((j + z) % 8 + 8) % 8; k[d < 3 ? 0 : d < 5 ? 1 : d < 7 ? 2 : 1].add(one, at((i + .5) * P - 2 + (j % 2 - .5) * P * .5, (j + .5) * P - .5, jit(.006), 0, 0, 0, P * .92)); } return o;
}

/* ---------- the caravan ----------  A cart lies along x, the middle of its first cell at 0; everything it carries stands on z = 0 and is one cell. */
const across = at(0, 0, 0, 0, PI / 2, 0), ball = (fine, k = 0) => lathe(soft([[.001, -1, .4], [.72, -.70, .6], [1, 0, .85], [.72, .70], [.001, 1 + k]], fine ? 2 : 1), fine ? 12 : 6);
const grain = lathe([[.001, -1, .4], [1, 0, .85], [.001, 1]], 5), plank = (c, fine, x, y, z, w, d, h, p = 9) => c.add(...box(x, y, z, w, d, h, fine ? 20 : 8, p));
/** Planks on two beams, a low rail round them, iron at the corners. */
function deck(fine, len, sledge) {
  const c = heap(), r = heap(), x0 = -.5, W = len, m = x0 + W / 2; for (let i = 0; i < 4; i++) plank(c, fine, m + jit(.006), -.255 + .17 * i, .205 + jit(.006), W - .13 + jit(.02), .160, .058, 14);
  for (const s of [-1, 1]) { plank(c, fine, m, s * .345, .19, W - .08, .042, .135, 16); for (let i = 0; i <= len * 2; i += fine ? 1 : 2) plank(r, fine, x0 + .07 + (W - .14) * i / (len * 2), s * .352, .185, .034, .050, .150, 12); plank(c, fine, m + s * (W / 2 - .045), 0, .19, .042, .70, .135, 16); }
  if (sledge) for (const s of [-1, 1]) c.add(cord([[x0 + .03, s * .27, .27], [x0 + .06, s * .27, .175], [x0 + .16, s * .27, .150], [m, s * .27, .148], [x0 + W - .16, s * .27, .150], [x0 + W - .06, s * .27, .175], [x0 + W - .03, s * .27, .27]], .030, fine ? 8 : 5, fine ? 24 : 10)); else for (const x of len === 2 ? [.28, 1.72] : [.28, 1.5, 2.72]) r.add(lathe([[.034, -.445, .5], [.034, .445, .5]], fine ? 10 : 6), at(x0 + x, 0, .185, PI / 2));
  if (fine) for (const s of [-1, 1]) r.add(cord([[m + s * (W / 2 - .03), -.09, .262], [m + s * (W / 2 + .004), -.05, .262], [m + s * (W / 2 + .010), 0, .262], [m + s * (W / 2 + .004), .05, .262], [m + s * (W / 2 - .03), .09, .262]], .013, 6, 10)); return { color: c, rim: r };
}
/** Three planks cut to a round and held by a copper tyre with nails: as in the graves of Ur. Its axle lies along x. */
function wheel(fine) {
  const c = heap(), r = heap(), n = fine ? 26 : 12, W = .034; for (const s of [-1, 1]) c.add(lathe(soft([[.158, 0, .5, 1], [.158, W * .78, .7, 1], [.060, W * .86, .75], [.052, W * 1.35, .8], [.026, W * 1.45, 1, 1], [.0005, W * 1.3]], fine ? 2 : 1), n), at(0, 0, 0, 0, s * PI / 2, 0));
  r.add(lathe([[.155, -W, .5, 1], [.180, -W, .8, 1], [.185, -W * .5, 1], [.185, W * .5, 1], [.180, W, .8, 1], [.155, W, .5]], n), across); const m = fine ? 12 : 7; for (let i = 0; i < m; i++) { const a = i / m * TAU; r.add(lathe([[.018, -.01, .6], [.0005, .011]], fine ? 6 : 4), at(0, -.183 * sin(a), .183 * cos(a), a)); }
  for (const s of [-1, 1]) for (const y of [-.056, .056]) r.add(...((w, d, h) => [lathe([[.5, 0, .5], [.5, 1, .8, 1], [.0005, 1]], 8, square(9)), at(s * W * .72, y, 0, 0, s * PI / 2, 0, w, d, h)])(.26, .011, .012)); return { color: c, rim: r };
}
/** The wheel that broke, taken off and laid on the cart: a third of it has come away, and the fresh wood shows. */
function broken(fine) {
  const c = heap(), r = heap(), e = heap(), R = .30, H = .060, n = fine ? 30 : 10, part = (a, b, m) => {
    const t = u => a + (b - a) * u, k = max(2, Math.round(n * (b - a) / TAU)), ring = (h, l) => h.add(net(l.length - 1, k, (_, u, i) => [l[i][0] * cos(t(u)), l[i][0] * sin(t(u)), l[i][1], l[i][2] ?? 1]), m);
    ring(c, [[R, 0, .5], [R, H, .7]]); ring(c, [[R, H, .8], [.075, H * 1.2]]); ring(r, [[R + .035, 0, .5], [R + .035, H * .9, .9], [R + .025, H * 1.25], [R - .02, H * 1.25, .9], [R - .02, H, .5]]);
    for (const [q, s] of [[a, 1], [b, -1]]) e.add(net(fine ? 9 : 3, 1, (u, v, i) => { const x = .04 + (R - .03) * u, w = (i % 2 ? .026 : -.010) * (u > .05 && u < .95 ? 1 : 0); return [x * cos(q) + s * (w + v * .018) * sin(q), x * sin(q) - s * (w + v * .018) * cos(q), H * 1.26 - v * .06 * 0 - (v ? 0 : .012)]; }), m).add(net(1, 1, (u, v) => [R * (s > 0 ? u : 1 - u) * cos(q), R * (s > 0 ? u : 1 - u) * sin(q), H * 1.1 * (1 - v), .7]), m); };
  part(.5, 4.6); part(4.75, 6.55, at(.045, -.075, .0, .10, .05, -.10)); c.add(lathe(soft([[.075, 0, .6, 1], [.072, H * 1.9, 1, 1], [.030, H * 2, .8, 1], [.028, H, .2]], fine ? 2 : 1), fine ? 16 : 8));
  for (const [x, y, z, a, l] of [[.17, .30, .012, .4, .13], [-.27, -.27, .012, -.7, .16], [.31, .10, .010, 1.5, .09]]) plank(e, false, x, y, z - .012, .026, l, .022); return { color: c, rim: r, [mix(M.jasper, M.shell, .6)]: e };
}
/** The royal wagon: a deep chest with gold along every edge, a prow like the stern of a boat, and the rosette on a drum. */
function royal(fine) {
  const c = heap(), r = heap(), m = .5, seg = fine ? 28 : 8; c.add(lathe(soft([[.40, 0, .5, 1], [.455, .03, .7], [.470, .10], [.475, .16, 1, 1], [.40, .16, .8, 1], [.0005, .15, .6]], fine ? 2 : 1), seg, square(8)), at(m, 0, .165, 0, 0, 0, 2, .80, 1)); for (const x of [-.22, 1.22]) r.add(lathe([[.030, -.445, .5], [.030, .445, .5]], fine ? 10 : 6), at(x, 0, .185, PI / 2));
  const o = (z, q) => { const l = [], X = .950, Y = .380; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let k = 0; k <= 4; k++) { const t = (k / 4) * PI / 2 + Math.atan2(b, a) - PI / 4; l.push([m + a * (X - .08) + .08 * cos(t), b * (Y - .08) + .08 * sin(t), z]); } l.push(l[0]); return cord(l, q, fine ? 7 : 4, fine ? 64 : 20); }; r.add(o(.330, .021)); r.add(o(.185, .015));
  for (const s of [-1, 1]) { for (const x of [-.46, 1.46]) { r.add(lathe(soft([[.034, .15, .5, 1], [.034, .36], [.020, .375, .7], [.040, .41], [.030, .45], [.0005, .468]], fine ? 2 : 1), fine ? 11 : 6), at(x, s * .372, 0)); } if (fine) for (let i = 0; i < 8; i++) r.add(lathe([[.030, 0, .5], [.027, .009], [.011, .012, .7], [.0005, .020]], 9), at(-.32 + i * .234, s * .381, .258, -s * PI / 2)); }
  c.add(lathe(soft([[.365, .30, .5, 1], [.365, .345, .9, 1], [.340, .362], [.30, .362, .8, 1], [.0005, .355, .6]], fine ? 2 : 1), fine ? 40 : 14), at(1, 0, 0)); r.add(lathe(soft([[.362, .345, .5, 1], [.356, .366, .9], [.345, .377], [.330, .372], [.322, .345, .5, 1]], 2), fine ? 44 : 14), at(1, 0, 0));
  const petals = fine ? 12 : 8; for (let i = 0; i < petals; i++) r.add(net(fine ? 6 : 3, fine ? 6 : 4, (u, v) => { const w = .078 * sin(PI * min(1, u * .86 + .10)) ** .8, a = (.5 - v) * 2; return [.075 + .225 * u, a * w, .362 + .040 * (1 - a * a) * sin(PI * (u * .9 + .06)) ** .6 - .010 * exp1(a * 5), .7 + .3 * (1 - a * a)]; }), at(1, 0, 0, 0, 0, i / petals * TAU)); r.add(lathe(soft([[.082, .362, .5, 1], [.074, .395], [.040, .412], [.0005, .418]], fine ? 3 : 1), fine ? 20 : 8), at(1, 0, 0)); return { color: c, rim: r };
}
const exp1 = x => Math.exp(-x * x);
const jars4 = fine => { const c = heap(), r = heap(); for (const [x, y, k] of [[-.16, -.16, 1], [.165, -.15, .94], [-.15, .165, .95], [.16, .165, 1.04]]) { const m = at(x, y, 0, jit(.06), jit(.06), rnd() * 6, k); c.add(lathe(soft([[.05, 0, .3, 1], [.105, .06, .4], [.150, .17, .7], [.146, .25], [.095, .315, .9], [.062, .335, .6], [.060, .36, .7], [.085, .378, 1, 1], [.060, .378, .6]], fine ? 2 : 1), fine ? 18 : 9), m); r.add(lathe(soft([[.062, .350, .5, 1], [.066, .385], [.040, .412], [.0005, .416]], fine ? 2 : 1), fine ? 10 : 6), m); r.add(lathe([[.108, .296, .5], [.112, .304], [.100, .312, .6]], fine ? 20 : 8), m); } return { color: c, rim: r }; };
/** A roll of cloth on its side, two cords round it. */
const bale = fine => { const c = heap(), r = heap(), n = fine ? 20 : 9; c.add(lathe(soft([[.0005, -.29, .5], [.050, -.286, .7], [.078, -.292, .9], [.096, -.272], [.098, -.13], [.090, -.115, .7], [.099, -.09], [.099, .09], [.090, .115, .7], [.098, .13], [.096, .272], [.078, .292, .9], [.050, .286, .7], [.0005, .29, .5]], fine ? 2 : 1), n, (a, r, z) => r * (1 + .02 * sin(a * 3 + z * 8))), across); for (const x of [-.115, .115]) r.add(lathe([[.086, -.014, .5], [.099, -.008], [.099, .008], [.086, .014, .5]], n), at(x, 0, 0, 0, PI / 2, 0)); return { color: c, rim: r }; };
function sacks(fine) { const c = heap(), r = heap(); for (const [x, y, k, l] of [[-.15, -.14, 1, .2], [.15, -.12, .95, -.25], [-.12, .15, .98, -.1], [.17, .16, 1.02, .3], [.02, .02, .86, 0]]) { const z = k === .86 ? .20 : 0, q = rnd() * 9, m = at(x, y, z, l * .5, l, q, k); c.add(lathe(soft([[.09, 0, .3, 1], [.158, .04, .45], [.176, .12, .8], [.150, .20], [.080, .262, .85], [.036, .285, .5], [.050, .310], [.066, .336, .9, 1], [.030, .325, .5]], fine ? 2 : 1), fine ? 22 : 9, (a, r, h) => r * (1 + .05 * sin(a * 3 + q) + (h > .2 ? .10 * sin(a * 9) : .02 * sin(a * 7)))), m); r.add(lathe([[.034, .276, .5], [.046, .284], [.036, .294, .5]], fine ? 12 : 6), m); } return { color: c, rim: r }; }
/** Two woven baskets of figs: the coils are one long rope of reed. */
function figs(fine) { const c = heap(), r = heap(), n = fine ? 28 : 12, one = fine ? lathe([[.001, -.6, .4], [.80, -.55, .6], [1, 0, .85], [.72, .72], [.28, 1.02], [.001, 1.25]], 9) : grain; for (const [x, y, R] of [[-.12, -.11, .225], [.16, .17, .165]]) { const l = []; if (!fine) l.push([R * .80, 0, .4], [R, .21, 1, 1]); else for (let i = 0; i < 6; i++) { const q = R * (.80 + .20 * i / 5); l.push([q - .008, i * .036, .4, 1], [q + .012, i * .036 + .018, 1], [q - .004, i * .036 + .034, .5, 1]); } l.push([R - .03, .21, .6, 1], [R - .06, .15, .3]); c.add(lathe(l, n, (a, r, z) => (fine ? r + .004 * sin(a * 26 + Math.floor(z / .036) * PI) : r)), at(x, y, 0)); const m = R > .2 ? 13 : 7; for (let i = 0; i < m; i++) { const a = i * 2.4, d = (R - .055) * sqrt(i / m); r.add(one, at(x + d * cos(a), y + d * sin(a), .215 - d * .20 + jit(.01), jit(.5), jit(.5), rnd() * 6, .050)); } } return { color: c, rim: r }; }
/** Seven cedar trunks for a temple roof, two cells long, with their bark and their rings, and rope round them. */
function logs(fine) {
  const c = heap(), r = heap(), e = heap(), n = fine ? 15 : 8, L = .90; for (const [y, z, k] of [[-.255, .085, 1], [-.085, .088, 1.03], [.087, .083, .98], [.258, .087, 1.02], [-.172, .232, .97], [.0, .236, 1.02], [.173, .230, .96]]) { const q = rnd() * 9, d = jit(.03), R = .084 * k; c.add(net(fine ? 12 : 3, n, (v, u) => { const x = (v - .5) * 2 * L + d, a = u * TAU; return [x, y + R * cos(a) * (1 + (fine ? .035 * sin(a * 7 + q + x * 5) + .03 * sin(x * 23 + a * 2 + q) : 0)), z + R * sin(a) * (1 + (fine ? .04 * sin(a * 9 + q) : 0)), .55 + .45 * max(0, sin(a))]; }, true)); for (const s of [-1, 1]) e.add(lathe(fine ? [[R * .98, -.004, .6], [R * .84, .006, .8], [R * .58, .002, .9], [R * .48, .008], [.0005, .004]] : [[R, 0, .8], [.0005, .004]], n), at(s * L + d, y, z, 0, s * PI / 2, 0)); }
  for (const x of [-.5, .5]) for (const o of fine ? [-.018, .018] : [0]) r.add(cord([[x + o, -.35, .0], [x + o, -.352, .10], [x + o, -.268, .27], [x + o, -.17, .330], [x + o, 0, .338], [x + o, .17, .328], [x + o, .268, .27], [x + o, .352, .10], [x + o, .35, 0]], .016, fine ? 7 : 4, fine ? 28 : 10)); return { color: c, rim: r, [mix(M.jasper, M.shell, .42)]: e };
}
/** Something along x with a round section: f(t) = [x, half width, low, high]. */
const beast = (f, n, m, y0 = 0) => net(n, m, (t, u) => { const [x, w, lo, hi] = f(t), a = (f(1)[0] > f(0)[0] ? u : -u) * TAU, k = sin(a); return [x, y0 + w * cos(a), (lo + hi) / 2 + (hi - lo) / 2 * k, .5 + .5 * max(0, k + .3)]; }, true), curve = pts => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'), d = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[2], p[3], 0)), false, 'centripetal'); return t => { const a = c.getPoint(t), b = d.getPoint(t); return [a.x, max(.0005, a.y), b.x, b.y]; }; };
/** A lion that does not like it here. He lies along x and looks out at you, to the front. */
function lion(fine) {
  const c = heap(), r = heap(), n = fine ? 16 : 6, m = fine ? 14 : 8; c.add(beast(curve([[.25, .001, .10, .12], [.24, .06, .03, .17], [.15, .105, .01, .215], [.02, .095, .02, .205], [-.10, .105, .01, .225], [-.18, .08, .04, .22], [-.23, .001, .12, .16]]), n, m, .06));
  for (const [x, y, a] of [[-.17, -.08, -.1], [-.06, -.09, .15], [.17, -.06, .5]]) c.add(beast(curve([[-.09, .001, 0, .03], [-.08, .030, 0, .055], [0, .030, 0, .070], [.10, .028, .01, .09], [.12, .001, .03, .05]]), 6, 8), at(x, y, .004, 0, 0, a + PI / 2));
  r.add(lathe(soft([[.001, -.10, .5], [.105, -.08, .5], [.150, 0, .8], [.118, .075, .9], [.062, .105, .6]], fine ? 3 : 1), fine ? 36 : 12, (a, r) => r * (1 + (fine ? .10 * abs(sin(a * 6)) : 0))), at(-.15, -.045, .20, .95)); c.add(ball(fine), at(-.15, -.105, .235, .95, 0, 0, .082, .080, .070)); c.add(ball(fine), at(-.15, -.165, .205, .95, 0, 0, .042, .040, .042));
  for (const s of [-1, 1]) { c.add(ball(fine), at(-.15 + s * .068, -.070, .305, 0, 0, 0, .026, .016, .026)); } const d = heap(); for (const s of [-1, 1]) d.add(grain, at(-.15 + s * .032, -.168, .258, 0, 0, 0, .012)); d.add(ball(fine), at(-.15, -.202, .222, 0, 0, 0, .016, .012, .011)); c.add(cord([[.23, .06, .12], [.29, .0, .08], [.28, -.10, .03], [.20, -.17, .025]], .014, 6, 12)); r.add(ball(fine), at(.185, -.178, .028, 0, 0, .5, .034, .020, .020)); return { color: c, rim: r, [M.bitumen]: d };
}
/** Bars of wood round him, tied with thongs. */
function cage(fine) { const c = heap(), r = heap(), b = (x, y, z, X, Y, Z, q = .014) => c.add(cord([[x, y, z], [(x + X) / 2 + jit(.004), (y + Y) / 2, (z + Z) / 2 + jit(.004)], [X, Y, Z]], q, fine ? 7 : 4, 3)), H = .36, W = .315; for (const [x, y] of [[-W, -W], [W, -W], [W, W], [-W, W]]) plank(c, fine, x, y, 0, .052, .052, H + .02); for (const z of [.02, H]) for (const s of [-1, 1]) { b(-W, s * W, z, W, s * W, z, .022); b(s * W, -W, z, s * W, W, z, .022); } for (let i = 1; i < 5; i++) { const q = -W + 2 * W * i / 5; for (const s of [-1, 1]) { b(q, s * W, 0, q, s * W, H); b(s * W, q, 0, s * W, q, H); } b(q, -W, H, q, W, H, .013); } if (fine) for (const [x, y] of [[-W, -W], [W, -W], [W, W], [-W, W]]) r.add(lathe([[.030, H - .04, .5], [.041, H - .03], [.041, H + .012], [.030, H + .02, .5]], 10, square(5)), at(x, y, 0)); return { color: c, rim: r }; }
/** The winged bull with the face of a man, that will keep a gate. He travels as such stones did: on his side, tied down, two cells long, with the good side up. */
function bull(fine) {
  const c = heap(), r = heap(), d = heap(), w = heap(), H = .115, n = fine ? 18 : 6, m = fine ? 18 : 8, lay = (l, q) => cord(l, q, fine ? 9 : 4, fine ? 12 : 3), one = ball(fine), few = fine ? ball(false) : grain, dot = (h, x, y, z, a, b = a, e = a, q = 0) => h.add(a > .05 && (fine || a > .09) ? one : few, at(x, y, z, 0, 0, q, a, b, e));
  plank(c, fine, 0, 0, 0, 1.80, .74, H, 24); c.add(beast(curve([[-.66, .001, .1, .14], [-.63, .10, .02, .19], [-.50, .135, .02, .23], [-.25, .115, .02, .20], [.02, .135, .02, .22], [.20, .150, .02, .25], [.32, .10, .02, .21], [.38, .001, .1, .14]]), n, m, -.03), at(0, 0, 0));
  // five legs, so that he stands when you meet him and walks when you pass
  for (const [x, k, y] of [[-.60, -.05, 1], [-.44, .05, .96], [.02, -.06, 1], [.17, .02, .97], [.30, .05, 1]]) { c.add(lay([[x * .97, -.08, .15], [x + k * .4, -.19, .155], [x + k, -.245, .14], [x + k * .8, -.31 * y, .14]], s => .052 - .026 * s)); dot(d, x + k * .8 + .014, -.325 * y, .14, .040, .026, .030); }
  c.add(lay([[-.63, .04, .17], [-.72, .02, .15], [-.745, -.08, .14], [-.72, -.19, .14]], .017)); dot(d, -.715, -.225, .14, .030, .055, .028);
  // the wing: long feathers behind, short ones over them, scales on the shoulder; the middle row is painted
  const plume = (h, x, y, L, W, z, up) => h.add(net(fine ? 7 : 2, fine ? 4 : 2, (v, q) => { const e = (q - .5) * 2, k = v > .86 ? sqrt(max(0, 1 - ((v - .86) / .14) ** 2)) + .02 : 1; return [x - v * L, y + v * L * up + e * W * k, z + .016 * (1 - e * e) - v * .012, .45 + .55 * (1 - e * e)]; }));
  for (let i = 0; i < 7; i++) plume(c, -.06 + .012 * i, .045 + i * .043, .66 + .035 * i - .010 * i * i, .0285, .222 - i * .006, .02); for (let i = 0; i < 7; i++) plume(r, .03 + .010 * i, .040 + i * .042, .27, .0275, .238 - i * .006, .01); for (let q = 0; q < 2; q++) for (let i = 0; i < 6 - q; i++) plume(c, .20 - q * .085 - abs(i - 2.5) * .012, .035 + q * .02 + i * .043, .12, .029, .256 - i * .006 - q * .006, 0);
  // the head in profile: a beard in rows of curls, a tall crown with horns, an eye of shell
  c.add(lay([[.24, .02, .16], [.36, .08, .17], [.47, .13, .17]], .105)); dot(c, .52, .155, .17, .105, .100, .085); dot(c, .622, .150, .185, .030, .020, .026); dot(c, .605, .110, .185, .026, .014, .022); for (let y = 0; y < (fine ? 6 : 3); y++) for (let x = 0; x < (fine ? 5 : 3); x++) dot(d, .47 + x * (fine ? .036 : .06) - y * .004, .088 - y * (fine ? .031 : .06), .205 - abs(x - 2) * .008, fine ? .0215 : .036); for (let i = 0; i < 6; i++) dot(d, .415 + (i % 2) * .040, .175 - (i >> 1) * .046, .215, .029);
  r.add(lathe(soft([[.108, 0, .5, 1], [.104, .06], [.112, .115, .9, 1], [.118, .13], [.0005, .135]], fine ? 2 : 1), fine ? 24 : 9), at(.500, .225, .165, -PI / 2, 0, 0, 1, .78, 1)); for (const k of [0, .040]) c.add(lay([[.42, .245 + k, .255], [.53, .238 + k, .262], [.61, .250 + k, .225], [.632, .283 + k, .215]], s => .015 * (1.05 - .8 * s * s))); dot(w, .570, .170, .243, .024, .015, .014); dot(d, .574, .170, .254, .010); d.add(lay([[.525, .192, .243], [.57, .200, .250], [.61, .188, .232]], .007));
  const o = heap(); for (const x of [-.80, .74]) for (const e of fine ? [-.018, .018] : [0]) o.add(cord([[x + e, -.40, -.02], [x + e, -.385, .10], [x + e, -.35, .130], [x + e, 0, .128], [x + e, .35, .130], [x + e, .385, .10], [x + e, .40, -.02]], .015, fine ? 7 : 4, fine ? 24 : 8));
  return { color: c, rim: r, [mix(M.slate, M.bitumen, .45)]: d, [M.shell]: w, [mix(M.jasper, M.shell, .5)]: o };
}

/* ---------- the yard ---------- */
/** One cell of worn flagstones. The wheels of a thousand years have run where rut is 1: in two lines along x. */
function flags(fine, v, rut) {
  seed = 40 + v * 13; const n = fine ? 22 : 8, X = [.02, -.10, .13][v], cutsA = [[-.5, X, .5], [-.5, -X - .08, .22, .5], [-.5, .08 - X, .5]], Y = [[-.5, -.02, .5], [-.5, .5], [-.5, .06, .5]][v], tone = Array.from({ length: 12 }, () => [jit(.010), jit(.018), jit(.018)]);
  return { color: net(n, n, (b, a) => { const x = a - .5, y = b - .5; let row = 0; while (row < Y.length - 2 && y > Y[row + 1]) row++; const C = cutsA[(row + v) % 3]; let col = 0; while (col < C.length - 2 && x > C[col + 1]) col++; const d = min(x - C[col], C[col + 1] - x, y - Y[row], Y[row + 1] - y), t = tone[row * 4 + col], e = clamp(d / .030), q = 1 - (1 - e) ** 2, g = rut ? exp1((abs(y) - .415) / .040) : 0; return [x, y, -.05 * (1 - q) + t[0] + t[1] * x + t[2] * y + .004 * sin(x * 19 + v) * sin(y * 23) - g * .042, (.30 + .70 * q) * (1 - .35 * g)]; }) };
}
/** A stretch of mud-brick wall, one cell long, with steps for merlons and a band of glazed studs. It looks to -y. */
function rampart(fine) {
  const c = heap(), r = heap(), W = .15, H = .36; const rows = fine ? 5 : 1; for (let i = 0; i < rows; i++) plank(c, fine, 0, 0, H * i / rows, 1.002, W * (1 - .012 * i) - (i % 2 ? .006 : 0), H / rows * .985, 40); plank(c, fine, 0, 0, H, 1.002, W + .02, .035, 40);
  for (const x of [-.333, 0, .333]) { plank(c, fine, x, 0, H + .03, .225, W * .80, .055); plank(c, fine, x, 0, H + .08, .13, W * .80, .050); if (fine) plank(c, fine, x, 0, H + .125, .05, W * .78, .040); } if (fine) for (let i = 0; i < 9; i++) r.add(lathe(soft([[.026, 0, .6, 1], [.024, .010], [.010, .014, .7], [.0005, .020]], 2), 10), at(-.444 + i * .111, -W / 2 - .004, H - .055, PI / 2)); return { color: c, rim: r };
}
const tower = fine => { const c = heap(), r = heap(), s = fine ? 24 : 8; c.add(lathe([[.5, 0, .4], [.46, .82, .9, 1], [.54, .84, .8, 1], [.54, .90, 1, 1], [.44, .90, .7, 1], [.44, .84, .4, 1], [.0005, .84, .5]], s, square(10)), at(0, 0, 0, 0, 0, 0, .27, .27, .62)); for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { plank(c, fine, x * .108, y * .108, .55, .062, .062, .055); if (fine) plank(c, fine, x * .108, y * .108, .60, .034, .034, .034); } r.add(lathe([[.5, .66, .6, 1], [.515, .67], [.515, .73], [.5, .74, .6]], s, square(10)), at(0, 0, 0, 0, 0, 0, .268, .268, .62)); return { color: c, rim: r }; };
/** A leaf of the gate: cedar with bands of beaten bronze, its hinge at 0, half a cell wide. */
const leaf = fine => { const c = heap(), r = heap(), L = .46; for (let i = 0; i < 4; i++) plank(c, fine, .02 + L * (i + .5) / 4, 0, .01, L / 4 * .97, .034, .42 + .012 * i); for (const z of [.06, .20, .34]) { plank(r, fine, .02 + L / 2, 0, z, L, .046, .042, 30); if (fine) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) r.add(lathe([[.010, 0, .6], [.008, .008], [.0005, .011]], 7), at(.06 + i * .095, s * .023, z + .021, -s * PI / 2)); } r.add(lathe([[.026, 0, .5], [.026, .47, .9, 1], [.0005, .485]], fine ? 12 : 6)); return { color: c, rim: r }; };
/** A well: a ring of stones, a beam on two forks, a rope and a bucket. */
function well(fine) {
  const c = heap(), r = heap(), n = fine ? 11 : 7; for (const [k, z] of [[0, 0], [.5, .11]]) for (let i = 0; i < n; i++) c.add(net(fine ? 4 : 2, fine ? 7 : 3, (v, u) => { const a = (i + k + (.5 - u) * .95) / n * TAU, q = v * PI, e = .5 + .5 * cos((u - .5) * TAU), R = .335 + .085 * -cos(q) * (.86 + .14 * e); return [R * cos(a), R * sin(a), z + (.125 + .008 * sin(i * 5)) * sin(q) ** .55 * (.90 + .10 * e), .45 + .55 * sin(q)]; })); for (const s of [-1, 1]) r.add(cord([[s * .37, 0, 0], [s * .36, 0, .28], [s * .355, .01, .46]], .026, fine ? 8 : 5, 6)); r.add(cord([[-.44, 0, .455], [0, 0, .47], [.44, 0, .455]], .024, fine ? 9 : 5, 6)); r.add(cord([[.02, 0, .47], [.02, -.02, .36], [.02, -.015, .26]], .009, 5, 5)); r.add(lathe([[.045, .15, .4, 1], [.062, .26, .8, 1], [.050, .26, .5, 1], [.040, .18, .3], [.0005, .18, .3]], fine ? 14 : 7), at(.02, -.015, 0)); return { color: c, rim: r };
}
/** What a crane lets down: a hook, a ring and four ropes. The hook is at 0, the deck of the load 1.4 below. */
const sling = (fine, L) => { const c = heap(), r = heap(); for (const x of [-1, 1]) for (const y of [-1, 1]) c.add(cord([[0, 0, 0], [x * .24 * L, y * .19, -.7], [x * .47 * L, y * .39, -1.4]], .013, 6, 6)); r.add(net(fine ? 20 : 8, 7, (v, u) => { const a = v * TAU, b = u * TAU, q = .070 + .020 * cos(b); return [q * cos(a), .020 * sin(b), .06 + q * sin(a)]; }, true)); c.add(cord([[0, 0, .12], [0, 0, 1], [0, 0, 3]], .020, 7, 4)); return { color: c, rim: r }; };

/** What every board needs is made at once, the rest one by one when nothing else needs doing, or the moment somebody asks for it. */
function shop(pool) {
  const todo = [], idle = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 150), next = () => { const n = todo.shift(); if (n) { made(n); idle(next); } }; if (globalThis.document) idle(next);
  return (name, f, then) => { workshop.cut.set(name, () => { pool.model(name, parts(f(1)), parts(f(0))); then?.(name); }); todo.push(name); };
}
function cellar(pool, put) {
  const ADD = { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, flat = () => net(1, 1, (v, u) => [u * 2 - 1, v * 2 - 1, 0]);
  for (const n of [16, 27, 33]) { const R = n / 100; put('vessels jar ' + n, f => jar(f, R)); put('vessels glass ' + n, f => shell(f, R), m => { dip(pool, m, 'rim', PANE(true), 4, { side: THREE.BackSide }); dip(pool, m, 'color', PANE(false), 4.5); }); put('vessels brew ' + n, f => brew(f, R), m => dip(pool, m, 'color', BREW, 4.2, { depthWrite: true })); }
  put('vessels halo', flat, m => dip(pool, m, 'color', FALLS, 3.2, ADD)); put('vessels shade', flat, m => dip(pool, m, 'color', DARK, 3)); put('vessels stream', f => net(f ? 40 : 14, f ? 16 : 8, (z, u) => [cos(u * TAU) * .5, sin(u * TAU) * .5, z], true), m => dip(pool, m, 'color', FALLING, 4.6, { depthWrite: true }));
  put('vessels lid', lid); put('vessels clay', clay); put('vessels pegs', pegs);
}

function yard(put) {
  for (const n of [2, 3]) { put('caravan cart ' + n, f => deck(f, n)); put('caravan sling ' + n, f => sling(f, n)); } put('caravan sledge', f => deck(f, 3, 1)); put('caravan wheel', wheel); put('caravan broken', broken); put('caravan royal', royal); put('caravan roller', f => ({ color: heap().add(lathe([[.0005, -.44, .5], [.052, -.44, .7, 1], [.058, -.42], [.056, 0], [.058, .42], [.052, .44, .7, 1], [.0005, .44, .5]], f ? 12 : 7, (a, r) => r * (1 + .04 * sin(a * 3))), across) }));
  for (const [n, f] of Object.entries({ jars: jars4, bale, sacks, figs, logs, lion, cage, bull, wall: rampart, tower, leaf, well })) put('caravan ' + n, f); for (const v of [0, 1, 2]) for (const r of [0, 1]) put('caravan ' + (r ? 'rut ' : 'flags ') + v, f => flags(f, v, r));
}

export const sculpt = pool => { const put = shop(pool); cellar(pool, put); yard(put); };
