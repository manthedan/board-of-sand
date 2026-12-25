// Sculptor R: the dark temple with its mirrors, eyes and the ray of the sun; the golden lyre. Units: 1 = one cell (the lyre: one board), z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';
import { LIT, ROOM } from './light.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sign, PI, round } = Math;
let seed = 7; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296, jit = a => (rnd() - .5) * 2 * a;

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
/** A net of n by m meshes through f(i / n, j / m, i, j) = [x, y, z, ao]; its normals are those of its meshes, softly joined. loop: j goes all the way round. Seen from where j runs right and i runs up. */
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

/* ---------- light ----------
   Two paints on one piece of light: the ray itself, a band that always turns its face to you, with dust in it that has hung there for four thousand years; and what it throws on the floor.
   Both run along their piece by the clock: `glow` is the second in which their front set out, or, below zero, in which their end did. They only add to the picture, and leave its sharpness alone. */
const PACE = '.045', AIR = /* glsl */`
precision highp sampler3D; varying vec3 vW; varying vec4 vFx, vCol; varying vec2 vP; varying float vL, vPh; uniform sampler3D uN0; uniform vec4 uNs; uniform float uTime, uClear; uniform vec3 uEye;
vec4 n0(vec3 p) { return texture(uN0, p) * uNs.xxxz + uNs.yyyw; }
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seen() { float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, vW.z) * (1. - vFx.w) * uClear, d = distance(vW, uEye); return (1. - max(vFx.x, max(cut, 1. - smoothstep(.12, .42, d)))) * exp(-pow(max(0., d - 2.4) * .13, 1.35)); }
/** How much of the ray has come (or is still there) u cells along it; y: how fresh its front is there. */
vec2 run(float u) { if (vFx.y > 0.) { float f = (uTime - vFx.y) / ${PACE} - u; return vec2(smoothstep(0., .22, f), f > 0. ? exp(-f * .9) : 0.); } if (vFx.y < 0.) return vec2(1. - smoothstep(-.1, .5, (uTime + vFx.y) / ${PACE} * 2. - u), 0.); return vec2(1., 0.); }
`;
const VARY = 'attribute vec4 iR0, iR1, iR2, iCol, iFx; uniform float uTime; uniform vec3 uEye; varying vec3 vW; varying vec4 vFx, vCol; varying vec2 vP; varying float vL, vPh;';
const RAY = [`${VARY} void main(){ vec3 O = vec3(iR0.w, iR1.w, iR2.w), cx = vec3(iR0.x, iR1.x, iR2.x), cz = vec3(iR0.z, iR1.z, iR2.z); float s = length(cx), L = length(cz) / s; vec3 ax = cz / (L * s);
    float u = position.z * L + (position.z > .5 ? .30 : -.30); vec3 c = O + ax * u * s, side = normalize(cross(ax, uEye - c)); vW = c + side * position.x * .46 * s; vP = vec2(position.x * .46, u); vL = L; vFx = iFx; vCol = iCol; vPh = floor(iFx.z) * .173; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  `${AIR} void main(){ float v = vP.x, u = vP.y, a = seen(), px = fwidth(v); vec2 on = run(clamp(u, 0., vL)); if (a * on.x < .004) discard; float t = uTime, out_ = max(0., max(-u, u - vL)), d = length(vec2(v, out_)), in_ = smoothstep(.016 + px, 0., out_);
    vec4 dust = n0(vec3(u * .42 - t * .012, v * .9 + t * .007, vPh + t * .016)), fine = n0(vec3(u * 1.3 + t * .02, v * 3.1 - t * .011, vPh * 1.7 - t * .02)); float hang = clamp(.80 + .62 * dust.w + .34 * fine.w, .12, 1.7), silk = .84 + .30 * n0(vec3(u * .05 - t * .006, v * 7., vPh)).w;
    float core = exp(-v * v * 950.) * in_, body = exp(-v * v * 105.) * mix(exp(-out_ * out_ * 260.), 1., in_) * silk, halo = exp(-d * d * 17.) * .70 + .10 / (1. + d * d * 90.); halo *= smoothstep(.46, .26, d) * smoothstep(.30, .12, out_);
    // motes: each has its own slow way, and shows only while the ray is on it
    float spark = 0.; for (int k = 0; k < 2; k++) { float g = k == 0 ? .155 : .098; vec2 q = vec2(u - t * (k == 0 ? .013 : -.009), v + t * .004) / g + float(k) * 17.3 + vPh, id = floor(q); float r = h1(id), r2 = h1(id + 7.7); if (r > .45) { vec2 c = .5 + .32 * vec2(sin(t * (.21 + r2 * .5) + r * 40.), cos(t * (.17 + r * .4) + r2 * 40.)); float w = (k == 0 ? .0105 : .0075) * (.6 + r2), e = length(fract(q) - c) * g; w = max(w, px * .75); spark += smoothstep(w, w * .25, e) * (.35 + .65 * pow(.5 + .5 * sin(t * (.7 + r * 1.9) + r2 * 30.), 2.)); } }
    vec3 hot = mix(vCol.rgb, vec3(1., .96, .88), .62), c = hot * core * 2.3 * (.9 + .1 * fine.w) + vCol.rgb * body * .62 * hang + vCol.rgb * halo * .22 * hang + mix(hot, vCol.rgb, .3) * spark * (body * 1.5 + halo * .55) * step(out_, .1);
    c *= on.x * (1. + 1.6 * on.y); gl_FragColor = vec4(min(c * a, vec3(9.)), 1.); }`];
const SPILL = [`${VARY} void main(){ vec4 p = vec4(position, 1.); vec3 cx = vec3(iR0.x, iR1.x, iR2.x), cz = vec3(iR0.z, iR1.z, iR2.z); float L = length(cz) / length(cx), u = position.z * L + (position.z > .5 ? .42 : -.42); p.z = u / L; vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vP = vec2(position.x, u); vL = L; vFx = iFx; vCol = iCol; vPh = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  `${AIR} void main(){ float u = vP.y, out_ = max(0., max(-u, u - vL)), a = seen(); vec2 on = run(clamp(u, 0., vL)); vec2 q = vec2(vP.x, out_); float d2 = dot(q, q), l = exp(-d2 * 60.) * 1.1 + exp(-d2 * 13.) * .8; l *= smoothstep(.5, .3, sqrt(d2)); a *= l * on.x * (1. + on.y); if (a < .004) discard; gl_FragColor = vec4(vCol.rgb * a * 3.6, 1.); }`];
/** Where the ray strikes: a star that bursts and stays. How far it is stretched upwards (kz) says how long its points are: long on bronze, short on an eye. */
const STAR = [`${VARY} void main(){ vec3 O = vec3(iR0.w, iR1.w, iR2.w); float s = length(vec3(iR0.x, iR1.x, iR2.x)); vec3 V = normalize(uEye - O), X = normalize(cross(vec3(0., 1., 0.), V)), Y = cross(V, X); vW = O + V * s * .10 + (X * position.x + Y * position.y) * s; vP = position.xy; vL = length(vec3(iR0.z, iR1.z, iR2.z)) / s; vFx = iFx; vCol = iCol; vPh = fract(floor(iFx.z) * .173) * 6.28; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  `${AIR} void main(){ float a = seen(), t = uTime, age = t - vFx.y, on = vFx.y > 0. ? smoothstep(0., .06, age) * (1. + 1.5 * exp(-max(age, 0.) * 5.)) : vFx.y < 0. ? 1. - smoothstep(0., .10, t + vFx.y) : 1.; vec2 q = vP; float d = length(q); if (a * on < .004 || d > 1.) discard;
    float w = .9 + .1 * sin(t * 1.7 + vPh) * sin(t * .53 + vPh * 2.), core = exp(-d * d * 420.) * 2.6, halo = .055 / (.05 + d * d * 6.) * smoothstep(1., .35, d); vec2 r = mat2(.924, -.383, .383, .924) * q; float rays = (exp(-abs(q.x) * 62.) * exp(-abs(q.y) * 5.2) + exp(-abs(q.y) * 62.) * exp(-abs(q.x) * 5.2)) * .85 + (exp(-abs(r.x + r.y) * 66.) * exp(-abs(r.x - r.y) * 9.) + exp(-abs(r.x - r.y) * 66.) * exp(-abs(r.x + r.y) * 9.)) * .30;
    vec3 hot = mix(vCol.rgb, vec3(1., .97, .9), .6), c = (hot * (core + rays * vL * w) + vCol.rgb * halo * .34) * on; gl_FragColor = vec4(min(c * a, vec3(12.)), 1.); }`];
/** Clear stone: you see through it, the hall stands in it upside down, and when the ray is in it, it shines from within. */
const CLEAR = [`${VARY} varying vec3 vN, vO; void main(){ vec4 p = vec4(position, 1.); vec3 cx = vec3(iR0.x, iR1.x, iR2.x), cy = vec3(iR0.y, iR1.y, iR2.y), cz = vec3(iR0.z, iR1.z, iR2.z); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vN = normalize(cx * normal.x + cy * normal.y + cz * normal.z); vO = position; vP = position.xy; vL = 1.; vFx = iFx; vCol = iCol; vPh = floor(iFx.z) * .173; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  `precision highp float; varying vec3 vN, vO; ${AIR.replace('precision highp sampler3D;', 'precision highp sampler3D; uniform vec4 uPool; uniform float uAmb;').replace('uniform vec3 uEye;', 'uniform vec3 uEye;')}${LIT}${ROOM} void main(){ float a = seen(); if (a < .01) discard; vec3 N = normalize(vN), V = normalize(uEye - vW); float nv = abs(dot(N, V)), F = .05 + .95 * pow(1. - nv, 5.), t = uTime, age = t - vFx.y, on = vFx.y == 0. ? 0. : vFx.y > 0. ? smoothstep(0., .15, age) * (1. + .8 * exp(-max(age, 0.) * 4.)) : 1. - smoothstep(0., .2, t + vFx.y);
    vec4 veil = n0(vO * 1.9 + vPh), fl = n0(vO * vec3(5., 5., 2.) + vPh); vec3 in_ = refract(-V, N, .66), back = room(normalize(vec3(in_.xy * -1.3, abs(in_.z) + .15)), .12) * uAmb; float deep = .35 + .65 * nv, flaw = smoothstep(.35, .8, veil.w) * .5 + smoothstep(.55, .75, abs(fl.w)) * .35;
    vec3 tint = vCol.rgb, c = tint * (back * 2.2 + uKeyC * .075 * (.45 + flaw) + .035) * deep; vec3 H = normalize(uKey + V); c += room(reflect(-V, N), .08) * (F * 2.2 + .10) * uAmb + uKeyC * (pow(max(dot(N, H), 0.), 260.) * 2.2) + uRimC * pow(max(dot(N, normalize(uRim + V)), 0.), 60.) * .5;
    c += on * (tint * (.55 + .8 * flaw + .5 * veil.w) * (1.2 - .5 * nv) + mix(tint, vec3(1.), .5) * exp(-dot(vO.xy, vO.xy) * 60.) * 1.4 * smoothstep(.55, .1, abs(vO.z - .26))); gl_FragColor = vec4(min(c, vec3(9.)), a * clamp(mix(.62, .34, nv) + F * .5 + on * .15 + flaw * .2, 0., .95)); }`];
/** Give one part of a model its own paint. */
function dip(pool, name, paint, [v, f], order, how = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: pool.mat.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...how });
  for (const p of pool.models.get(name)) if (p.paint === paint) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, order); pool.brew?.();
}
function light(pool) {
  const band = (w, y) => net(1, 1, (v, u) => [(u * 2 - 1) * w, y, v]);
  pool.model('beams ray', parts({ color: band(1, 0), rim: band(.5, -.228) })); dip(pool, 'beams ray', 'color', RAY, 6); dip(pool, 'beams ray', 'rim', SPILL, 3, { blendSrc: THREE.DstColorFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  pool.model('beams star', parts(net(1, 1, (v, u) => [u * 2 - 1, v * 2 - 1, 0]))); dip(pool, 'beams star', 'color', STAR, 7);
}

/* ---------- the temple ---------- */
const GEM = [0, mix(M.carnelian, M.jasper, .25), mix(M.turquoise, M.shell, .12)];
/** An upright mirror on its turntable: a plate of polished bronze with an arched top in a thick frame, held by two horns. crust: green rust has eaten it. */
function mirror(fine, crust = 0) {
  const n = fine ? 28 : 12, W = .365, Z0 = .075, H = .40, plate = heap(), frame = heap(), foot = heap(), out = t => { const a = t * TAU, c = cos(a), s = sin(a), k = 1 / (abs(c) ** 5 + abs(s) ** 5) ** .2; return [W * c * k, Z0 + H / 2 + H / 2 * s * k]; }, bite = (x, z) => (crust ? .012 * sin(x * 31 + z * 17) * sin(z * 43 - x * 9) : 0);
  for (const s of [1, -1]) plate.add(net(fine ? 5 : 2, n * 2, (r, u) => { const [x, z] = out(-u * s), q = .93 * (1 - r) + .001, zz = Z0 + H / 2 + (z - Z0 - H / 2) * q; return [x * q, -s * (.013 + .010 * (1 - q * q) + bite(x * q, zz) * .5), zz, .78 + .22 * r]; }, true));
  frame.add(net(n * 2, fine ? 8 : 4, (t, u) => { const [x, z] = out(t), a = u * TAU, r = .030, q = 1 + r * cos(a) / hypot(x, z - Z0 - H / 2) * .95; return [x * q, r * 1.02 * sin(a) + bite(x, z), Z0 + H / 2 + (z - Z0 - H / 2) * q, .8 + .2 * cos(a)]; }, true));
  for (const s of [-1, 1]) foot.add(cord([[s * .17, 0, .03], [s * .30, 0, .045], [s * .395, 0, .13], [s * .405, 0, .24]], t => .026 * (1 - .55 * t), fine ? 7 : 4, fine ? 9 : 4)); foot.add(lathe([[.175, .02, .5], [.170, .046, .8, 1], [.110, .050], [.001, .052]], n));
  const base = lathe([[.405, 0, .35, 1], [.402, .020, .8], [.385, .030, 1], [.345, .031, .9, 1], [.338, .018, .4], [.322, .018, .45, 1], [.316, .034, .95], [.24, .036, .8], [.001, .036, .6]], n * 2);
  if (crust) { seed = 31; const lump = heap(); for (let i = 0; i < (fine ? 64 : 14); i++) { const on = rnd() < .62, x = jit(.36), z = on ? .1 + rnd() * .36 : .03, y = on ? jit(.022) : jit(.27), r = .014 + rnd() * rnd() * .045; if (!on && hypot(x, y) > .37) continue; lump.add(lathe(soft([[r, -r * .4, .5], [r * .95, r * .3, .8], [r * .5, r * .75], [.0004, r * .85]], fine ? 2 : 1), fine ? 7 : 4), at(x, y, z, on ? sign(y || 1) * -1.45 : 0, 0, jit(3))); } return { color: plate.add(frame), rim: lump, [mix('#b07f3e', M.bitumen, .4)]: foot, [mix(M.slate, M.bitumen, .4)]: base }; }
  return { color: plate, rim: frame, [mix('#b07f3e', M.bitumen, .62)]: foot, [mix(M.slate, M.bitumen, .55)]: base };
}
/** What two mirrors on one shaft have in common: a wheel with teeth, and the shaft itself, one cell's half of it. */
const wheel = fine => net(5, 96, (_, u, i) => { const t = u * TAU, r = [.462, .462, .45, .36, .345, .345][i], k = i < 3 ? 1 - .085 * clamp(.5 + 1.6 * cos(t * 16), 0, 1) : 1; return [r * k * cos(t), r * k * sin(t), [0, .040, .052, .052, .044, .02][i], [.4, .8, 1, 1, .8, .4][i]]; }, true);
const shaft = fine => { const c = lathe([[.030, 0], [.030, .5]], fine ? 10 : 6), o = heap().add(c, at(0, 0, .034, -PI / 2, 0, 0)); for (const x of [.14, .40]) o.add(lathe([[.030, -.03, .5], [.046, -.026], [.046, .026], [.030, .03, .5]], fine ? 12 : 6), at(0, x, .034, -PI / 2, 0, 0)); return o; };

/* An eye as the old statues have them: a ball of shell, pointed at both ends, that lies on its side and rolls about its long axis; so do the lids. */
const LONG = .385, ROUND = .232, body = x => ROUND * max(0, 1 - (x / LONG) ** 2) ** .72;
/** Part of that body, from angle a to b about its axis (0 straight up, positive towards you), blown up by k. */
const peel = (a, b, n, m, k = 1, more = 0) => net(n, m, (v, u) => { const x = (u * 2 - 1) * LONG * (1 + more * .5), r = body(x / (1 + more * .5)) * k + more, t = lerp(b, a, v); return [x, -r * sin(t), r * cos(t)]; });
function eye(fine, hue) {
  const n = fine ? 1 : 0, ball = peel(-1.7, 1.9, n ? 20 : 8, n ? 24 : 10), R = .150, on = (rr, u, k) => { const t = u * TAU, q = hue === 2 ? square(5)(t, rr) : hue === 1 ? rr * 1.18 / max(cos(((t - PI / 2 + TAU * 2) % (TAU / 3)) - TAU / 6) * 2, .001) : rr, x = q * cos(t), y = q * sin(t), r = body(x) + k, a = clamp(-y / r, -1.4, 1.4); return [x, -r * sin(a), r * cos(a)]; };
  const iris = heap().add(net(n ? 5 : 2, n ? 40 : 16, (r, u) => { const e = 1 - r, t = u * TAU, x = R * e * cos(t), y = R * e * sin(t), b = body(x) + .010 - .010 * e ** 6 - .006 * (e > .55 ? 0 : 1), a = clamp(-y / b, -1.5, 1.5); return [x, -b * sin(a), b * cos(a), .55 + .45 * abs(sin(e * 7))]; }, true)), ring = net(2, n ? 40 : 16, (r, u) => { const t = u * TAU, q = R * (1.10 - .12 * r), x = q * cos(t), b = body(x) + [.001, .012, .008][round(r * 2)], a = clamp(-q * sin(t) / b, -1.5, 1.5); return [x, -b * sin(a), b * cos(a), .7]; }, true);
  return { color: ball, rim: iris, [M.bitumen]: ring };
}
/** The pupil: round, with three corners or with four, so that nobody has to know a colour. */
const pupil = (fine, hue) => net(fine ? 3 : 2, hue ? 24 : 20, (v, u) => { const t = u * TAU, e = 1 - v, r = .066 * e, tri = 1 / (cos(((t + PI / 2 + TAU * 2) % (TAU / 3)) - PI / 3)) * .74, q = hue === 1 ? r * min(tri, 1.62) : hue === 2 ? square(7)(t, r) * 1.02 : r, x = q * cos(t), y = q * sin(t) - (hue === 1 ? .008 * e : 0), b = body(x) + .016 - .004 * e, a = clamp(-y / b, -1.4, 1.4); return [x, -b * sin(a), b * cos(a), .9]; }, true);
/** A lid: from its edge (angle 0) back and down into the stone, and the dark line of its lashes. hue: a gem on it says what light it waits for. */
function lid(fine, hue) {
  const m = fine ? 24 : 10, o = { color: peel(-2.2, 0, fine ? 18 : 7, m, 1, .017).add(net(1, m, (v, u) => { const x = (u * 2 - 1) * LONG * 1.0085, r = body(x / 1.0085); return [x, 0, r + (v ? .017 : -.004), v ? .9 : .4]; })), rim: cord(Array.from({ length: fine ? 15 : 7 }, (_, i, n = fine ? 14 : 6) => { const x = (i / n * 2 - 1) * LONG * 1.02; return [x, .004, body(x / 1.03) + .014]; }), t => .019 * (.45 + .55 * sin(PI * t) ** .6), fine ? 7 : 4, fine ? 26 : 8) };
  if (hue) o[GEM[hue]] = net(4, hue === 1 ? 24 : 28, (v, u) => { const t = u * TAU, e = [1, .98, .8, .4, 0][round(v * 4)], r = .070 * e, q = hue === 1 ? r * min(1 / cos(((t + PI / 2 + TAU * 2) % (TAU / 3)) - PI / 3) * .78, 1.45) : square(6)(t, r), x = q * cos(t), y = q * sin(t), b = body(x) + .017 + [0, .014, .024, .028, .029][round(v * 4)], a = -.50 - y / b; return [x, -b * sin(a), b * cos(a), v ? 1 : .5]; }, true);
  return o;
}
/** Its bed of pitch, and the brow over it with its herringbone. */
function socket(fine) {
  const n = fine ? 56 : 20, ring = k => (t, up) => { const a = t * TAU, x = cos(a) * LONG * k, s = sin(a); return [x, s * ROUND * k * (1 - .25 * abs(cos(a)) ** 3) - .012, up]; }, prof = [[1.24, 0, .4], [1.22, .020, .9], [1.14, .030], [1.05, .026, .8], [.98, .004, .3]], o = net(4, n, (_, u, i) => [...ring(prof[i][0])(u, prof[i][1]), prof[i][2]], true);
  const arc = t => { const x = (t * 2 - 1) * .43, y = .355 - .62 * x * x - .10 * abs(x) ** 3; return [x, y]; }, brow = net(fine ? 44 : 12, 5, (t, u, i, j) => { const [x, y] = arc(1 - t), w = .040 * (.35 + .65 * sin(PI * clamp(t, .03, .97)) ** .5), k = [-1, -.82, -.2, .3, .84, 1][j], h = [0, .022, .032, .031, .022, 0][j] * (fine && j > 0 && j < 5 ? 1 - .28 * (i % 2) : 1); return [x - .6 * x * k * w, y + k * w, h, j && j < 5 ? 1 - .3 * (i % 2) : .5]; });
  return { color: o, rim: brow };
}
/** A drum of a pillar, set all over with the heads of clay cones in zigzag, as the walls of Uruk were. */
function pillar(fine) {
  const n = fine ? 40 : 16, body_ = lathe(soft([[.36, 0, .35, 1], [.36, .035, .8], [.345, .050, .7, 1], [.300, .052, .6, 1], [.300, .38, .9], [.302, .385, .8, 1], [.350, .392, .8, 1], [.356, .425], [.340, .445, 1, 1], [.318, .445, .8, 1], [.312, .432, .6, 1], [.001, .432, .8]], fine ? 2 : 1), n), a = heap(), b = heap(), N = fine ? 22 : 11, K = fine ? 6 : 3;
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const t = (i + (k & 1) / 2) / N * TAU, z = .080 + (k + .5) * (.30 / K), r = .300, w = (fine ? .0275 : .05), dark = ((i * 2 + (k & 1) + (k < K / 2 ? k : K - k) * 2) % 11 + 11) % 11 < 5; (dark ? a : b).add(lathe([[w, 0, .5], [w * .94, .012, .9], [w * .5, .020], [.0004, .022]], fine ? 7 : 4), at(cos(t) * r, sin(t) * r, z, PI / 2, 0, t + PI / 2)); }
  for (const [k, r] of (fine ? [.287, .232, .177, .122, .067, 0] : [.25, .13, 0]).entries()) for (let i = 0, N = max(1, round(TAU * r / (fine ? .056 : .11))); i < N; i++) { const t = (i + (k & 1) / 2) / N * TAU, w = fine ? .0275 : .055; (((round(8 * t / TAU * 2 + k * 1.2) % 4) + 4) % 4 < 2 ? a : b).add(lathe([[w, 0, .5], [w * .94, .012, .9], [w * .5, .020], [.0004, .022]], fine ? 7 : 4), at(cos(t) * r, sin(t) * r, .430)); }
  return { color: body_, rim: a, [mix(M.shell, M.jasper, .16)]: b };
}
/** Six-sided, pointed at both ends: rock crystal as it grows, three small ones at its foot. */
function crystal(fine) {
  const c = heap(), one = (r, z0, z1, h, m) => { const P = [[.0004, z0 - h * .5], [r, z0], [r * .97, z1], [.0004, z1 + h]]; for (let j = 0; j < 6; j++) for (let k = 0; k < 3; k++) c.add(net(1, 1, (v, u) => { const [q, z] = P[k + v], t = (j + u) * TAU / 6 + .26, w = 1 + .10 * ((j * 5) % 3 - 1); return [q * w * cos(t), q * w * sin(t), z]; }), m); };
  one(.150, .10, .37, .19, at(0, 0, 0, .06, .05)); if (fine) { one(.062, .03, .13, .08, at(.17, -.11, 0, .5, .45)); one(.050, .03, .10, .07, at(-.18, -.08, 0, .45, -.5)); one(.055, .03, .12, .08, at(.02, .19, 0, -.55, 0)); } return c;
}
/** Coloured glass: a prism with three corners, or a block with four, in a claw of bronze. */
function glass(fine, hue) {
  const k = hue === 1 ? 3 : 4, c = heap(), R = hue === 1 ? .315 : .300, t0 = hue === 1 ? PI / 2 : PI / 4, P = [[R * .92, .045], [R, .075], [R, .365], [R * .86, .425], [.0004, .432]], cor = (j, r) => { const t = t0 + j * TAU / k; return [r * cos(t), r * sin(t)]; };
  for (let j = 0; j < k; j++) for (let i = 0; i < 4; i++) c.add(net(1, 1, (v, u) => { const [r, z] = P[i + v], a = cor(j, r), b = cor(j + 1, r); return [lerp(a[0], b[0], .03 + .94 * u), lerp(a[1], b[1], .03 + .94 * u), z]; })); for (let j = 0; j < k; j++) c.add(net(3, 1, (v, u, i) => { const [r, z] = P[i], a = cor(j, r), l = cor(j - 1, r), n = cor(j + 1, r), to = u ? n : l; return [lerp(a[0], to[0], .03), lerp(a[1], to[1], .03), z]; }));
  const claw = heap(); for (let j = 0; j < k; j++) { const [x, y] = cor(j, 1); claw.add(cord([[x * R * .5, y * R * .5, .022], [x * (R + .02), y * (R + .02), .030], [x * (R + .035), y * (R + .035), .12], [x * (R + .008), y * (R + .008), .19]], t => .024 * (1 - .5 * t), fine ? 7 : 4, fine ? 10 : 5)); }
   return { color: c, rim: claw };
}
/** The slit in the wall: two jambs with stepped niches; the day outside is a model of its own, for only that shines. */
const bar = (fine, sg = 28) => lathe([[.5, 0, .4, 1], [.5, .94, .9], [.48, .985, 1], [.44, 1, 1, 1], [.001, 1]], fine ? sg : 12, square(9));
function gate(fine) { const c = heap(); for (const s of [-1, 1]) for (const [w, d, h, x, y] of [[.15, .52, .46, .165, 0], [.13, .60, .34, .300, .03], [.12, .54, .20, .420, .03]]) c.add(bar(fine), at(s * x, y, 0, 0, 0, 0, w, d, h)); return c; }
const day = fine => ({ light: heap().add(bar(fine, 16), at(0, .14, 0, 0, 0, 0, .19, .04, .43)) });

function temple(pool) {
  const two = (name, f, ...a) => pool.model('beams ' + name, parts(f(1, ...a)), parts(f(0, ...a)));
  two('mirror', mirror); two('rust', mirror, 1); two('wheel', wheel); two('shaft', shaft); two('socket', socket); two('pillar', pillar); two('gate', gate); two('day', day);
  for (const h of [0, 1, 2]) { two('eye ' + h, eye, h); two('pupil ' + h, pupil, h); two('lid ' + h, lid, h); if (h) { two('glass ' + h, glass, h); dip(pool, 'beams glass ' + h, 'color', CLEAR, 4, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide }); } }
  two('crystal', crystal); dip(pool, 'beams crystal', 'color', CLEAR, 4, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide });
}

export const sculpt = pool => { light(pool); temple(pool); };
