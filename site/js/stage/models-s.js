// Sculptor S: jars that pour, and the carts of a caravan. Units: a jar 1 = the height of its four layers, standing along y; a cart 1 = one cell. z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';
import { LIT, ROOM } from './light.js';
import { WINDOW } from './window.js';
import { workshop, made } from './place.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI } = Math;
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
  return net(steps, seg, (t, u, i) => { const p = c.getPointAt(t), a = -u * TAU, q = R(t), A = F.normals[i], B = F.binormals[i]; return [p.x + (A.x * cos(a) + B.x * sin(a)) * q, p.y + (A.y * cos(a) + B.y * sin(a)) * q, p.z + (A.z * cos(a) + B.z * sin(a)) * q]; }, true);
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
  const n = fine ? 40 : 16, k = fine ? 3 : 1, c = heap(), r = heap(), L = (o, l, s) => o.add(lathe(soft(turn(l, R), k), n, s), UP);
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
  for (const h of [-.30, -.02]) r.add(lathe(soft([[.80, h - .05, .4, 1], [.89, h - .02], [.89, h + .02], [.80, h + .05, .4, 1]], 2), n, w), UP); for (const [x, y] of [[-.26, .10], [.30, .14]]) c.add(lathe(soft([[.001, .02, .7], [.12, .02, .5], [.16, .06, 1], [.20, .05], [.23, -.06, .5]], 2), fine ? 16 : 8), at(x, y, .74, -.25, x * .5)); return { color: c, rim: r };
}
/** Pegs of burnt clay pushed into a wall: their heads make the pattern. A strip four long and one high. */
function pegs(fine) {
  const o = { [M.carnelian]: heap(), [M.shell]: heap(), [M.bitumen]: heap() }, k = Object.values(o), one = lathe(fine ? [[.5, -.2, .5], [.5, .10, .9], [.40, .24, 1], [.18, .30], [.001, .31]] : [[.5, -.2, .5], [.48, .12, .9], [.001, .3]], fine ? 9 : 5), P = 1 / 7; for (let i = 0; i < 28; i++) for (let j = 0; j < 7; j++) { const z = abs((i % 8) - 4), d = ((j + z) % 8 + 8) % 8; k[d < 3 ? 0 : d < 5 ? 1 : d < 7 ? 2 : 1].add(one, at((i + .5) * P - 2 + (j % 2 - .5) * P * .5, (j + .5) * P - .5, jit(.006), 0, 0, 0, P * .92)); } return o;
}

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

export const sculpt = pool => { const put = shop(pool); cellar(pool, put); };
