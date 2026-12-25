// Sculptor R: the dark temple with its mirrors, eyes and the ray of the sun; the golden lyre. Units: 1 = one cell (the lyre: one board), z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';
import { LIT, ROOM } from './light.js';
import { workshop, made } from './place.js';

const TAU = Math.PI * 2, { exp, sin, cos, abs, min, max, hypot, sign, PI, round } = Math;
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
const VARY = `attribute vec4 iR0, iR1, iR2, iCol, iFx; uniform float uTime; uniform vec3 uEye; varying vec3 vW; varying vec4 vFx, vCol; varying vec2 vP; varying float vL, vPh;
  #define O vec3(iR0.w, iR1.w, iR2.w)
  #define CX vec3(iR0.x, iR1.x, iR2.x)
  #define CZ vec3(iR0.z, iR1.z, iR2.z)
  vec3 to(vec3 p) { vec4 q = vec4(p, 1.); return vec3(dot(iR0, q), dot(iR1, q), dot(iR2, q)); }
  void put(vec3 w, vec2 p, float l) { vW = w; vP = p; vL = l; vFx = iFx; vCol = iCol; vPh = floor(iFx.z) * .173; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }
  void main(){ `;
const RAY = [`${VARY} float s = length(CX), L = length(CZ) / s; vec3 ax = CZ / (L * s); float u = position.z * L + (position.z > .5 ? .30 : -.30); vec3 c = O + ax * u * s, side = normalize(cross(ax, uEye - c)); put(c + side * position.x * .46 * s, vec2(position.x * .46, u), L); }`,
  `${AIR} void main(){ float v = vP.x, u = vP.y, a = seen(), px = fwidth(v); vec2 on = run(clamp(u, 0., vL)); if (a * on.x < .004) discard; float t = uTime, out_ = max(0., max(-u, u - vL)), d = length(vec2(v, out_)), in_ = smoothstep(.016 + px, 0., out_);
    vec4 dust = n0(vec3(u * .42 - t * .012, v * .9 + t * .007, vPh + t * .016)), fine = n0(vec3(u * 1.3 + t * .02, v * 3.1 - t * .011, vPh * 1.7 - t * .02)); float hang = clamp(.80 + .62 * dust.w + .34 * fine.w, .12, 1.7), silk = .84 + .30 * n0(vec3(u * .05 - t * .006, v * 7., vPh)).w;
    float core = exp(-v * v * 950.) * in_, body = exp(-v * v * 105.) * mix(exp(-out_ * out_ * 260.), 1., in_) * silk, halo = exp(-d * d * 17.) * .70 + .10 / (1. + d * d * 90.); halo *= smoothstep(.46, .26, d) * smoothstep(.30, .12, out_);
    // motes: each has its own slow way, and shows only while the ray is on it
    float spark = 0.; for (int k = 0; k < 2; k++) { float g = k == 0 ? .155 : .098; vec2 q = vec2(u - t * (k == 0 ? .013 : -.009), v + t * .004) / g + float(k) * 17.3 + vPh, id = floor(q); float r = h1(id), r2 = h1(id + 7.7); if (r > .45) { vec2 c = .5 + .32 * vec2(sin(t * (.21 + r2 * .5) + r * 40.), cos(t * (.17 + r * .4) + r2 * 40.)); float w = (k == 0 ? .0105 : .0075) * (.6 + r2), e = length(fract(q) - c) * g; w = max(w, px * .75); spark += smoothstep(w, w * .25, e) * (.35 + .65 * pow(.5 + .5 * sin(t * (.7 + r * 1.9) + r2 * 30.), 2.)); } }
    vec3 hot = mix(vCol.rgb, vec3(1., .96, .88), .62), c = hot * core * 2.3 * (.9 + .1 * fine.w) + vCol.rgb * body * .62 * hang + vCol.rgb * halo * .22 * hang + mix(hot, vCol.rgb, .3) * spark * (body * 1.5 + halo * .55) * step(out_, .1);
    c *= on.x * (1. + 1.6 * on.y); gl_FragColor = vec4(min(c * a, vec3(9.)), 1.); }`];
const SPILL = [`${VARY} float L = length(CZ) / length(CX), u = position.z * L + (position.z > .5 ? .42 : -.42); put(to(vec3(position.xy, u / L)), vec2(position.x, u), L); }`,
  `${AIR} void main(){ float u = vP.y, out_ = max(0., max(-u, u - vL)), a = seen(); vec2 on = run(clamp(u, 0., vL)); vec2 q = vec2(vP.x, out_); float d2 = dot(q, q), l = exp(-d2 * 60.) * 1.1 + exp(-d2 * 13.) * .8; l *= smoothstep(.5, .3, sqrt(d2)); a *= l * on.x * (1. + on.y); if (a < .004) discard; gl_FragColor = vec4(vCol.rgb * a * 3.6, 1.); }`];
/** Where the ray strikes: a star that bursts and stays. How far it is stretched upwards (kz) says how long its points are: long on bronze, short on an eye. */
const STAR = [`${VARY} float s = length(CX); vec3 V = normalize(uEye - O), X = normalize(cross(vec3(0., 1., 0.), V)), Y = cross(V, X); put(O + V * s * .10 + (X * position.x + Y * position.y) * s, position.xy, length(CZ) / s); }`,
  `${AIR} void main(){ float a = seen(), t = uTime, age = t - vFx.y, on = vFx.y > 0. ? smoothstep(0., .06, age) * (1. + 1.5 * exp(-max(age, 0.) * 5.)) : vFx.y < 0. ? 1. - smoothstep(0., .10, t + vFx.y) : 1.; vec2 q = vP; float d = length(q); if (a * on < .004 || d > 1.) discard;
    float w = .9 + .1 * sin(t * 1.7 + vPh) * sin(t * .53 + vPh * 2.), core = exp(-d * d * 420.) * 2.6, halo = .055 / (.05 + d * d * 6.) * smoothstep(1., .35, d); vec2 r = mat2(.924, -.383, .383, .924) * q; float rays = (exp(-abs(q.x) * 62.) * exp(-abs(q.y) * 5.2) + exp(-abs(q.y) * 62.) * exp(-abs(q.x) * 5.2)) * .85 + (exp(-abs(r.x + r.y) * 66.) * exp(-abs(r.x - r.y) * 9.) + exp(-abs(r.x - r.y) * 66.) * exp(-abs(r.x + r.y) * 9.)) * .30;
    vec3 hot = mix(vCol.rgb, vec3(1., .97, .9), .6), c = (hot * (core + rays * vL * w) + vCol.rgb * halo * .34) * on; gl_FragColor = vec4(min(c * a, vec3(12.)), 1.); }`];
/** Clear stone: its far sides are drawn first and then the near ones; the hall stands in it upside down, its edges catch the light (ao is 0 there), and when the ray is in it, it shines from within. */
const CLEAR = [`attribute float ao; varying float vE; varying vec3 vN, vO; ${VARY} vN = normalize(to(normal) - O); vO = position; vE = 1. - ao; put(to(position), position.xy, 1.); }`,
  `precision highp float; varying float vE; varying vec3 vN, vO; ${AIR.replace('sampler3D;', 'sampler3D; uniform vec4 uPool; uniform float uAmb;')}${LIT}${ROOM} void main(){ float a = seen(), t = uTime, age = t - vFx.y; if (a < .01) discard; vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(uEye - vW), T = vCol.rgb, W = vec3(1., .96, .9); float nv = abs(dot(N, V)), F = .08 + .92 * pow(1. - nv, 4.), pale = min(T.r, min(T.g, T.b)), on = vFx.y == 0. ? 0. : vFx.y > 0. ? smoothstep(0., .15, age) * (1. + .8 * exp(-max(age, 0.) * 4.)) : 1. - smoothstep(0., .2, t + vFx.y);
    vec3 in_ = refract(-V, N, .66), at = vO + in_ * .16; float flaw = smoothstep(.45, .8, n0(at * 2.6 + vPh).w * .5 + .5) + smoothstep(.62, .8, n0(at * vec3(6., 6., 1.6) + vPh).w * .5 + .5), key = max(dot(N, uKey), 0.);
    vec3 c = T * (room(normalize(vec3(in_.xy * -1.3, abs(in_.z) + .15)), .12) * uAmb * 2.4 + uKeyC * (.02 + .24 * key * key + .08 * flaw) + .02); c += room(reflect(-V, N), .06) * F * 2.6 * uAmb + uKeyC * (pow(max(dot(N, normalize(uKey + V)), 0.), 40.) * .5) + mix(T, W, .5) * vE * vE * uKeyC * (.03 + .30 * key);
    if (pale > .4) { vec3 g; float e6 = 1.0472; for (int i = 0; i < 3; i++) { vec3 r = refract(-V, N, .69 - .035 * float(i)); vec2 h = vO.xy * 3.2 + r.xy; float s = floor(atan(h.y, h.x) / e6) * e6 + .52; r = reflect(r, normalize(vec3(-cos(s), -sin(s), .35))); g[i] = dot(room(r, .05), vec3(.34)); } g = g * uAmb * 3.; c = mix(c, c * .3 + g * g * (3. + 9. * g) + uKeyC * pow(max(dot(N, normalize(uKey + V)), 0.), 40.) * .5, .85); }
    c += on * (T * (.45 + .8 * pale + .7 * flaw + .8 * vE) * (1.25 - .6 * nv) + mix(T, W, .5) * exp(-dot(vO.xy, vO.xy) * 60.) * 1.2 * smoothstep(.55, .1, abs(vO.z - .26))); gl_FragColor = vec4(min(c, vec3(9.)), a * (gl_FrontFacing ? clamp(mix(.74, .30, pale) + F * .5 + vE * .4 + on * .1 + pale * (1. - min(on, 1.)) * min(.4, dot(c, vec3(.25))), 0., .95) : .55)); }`];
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
  if (crust) { seed = 31; const lump = heap(); for (let i = 0; i < (fine ? 44 : 14); i++) { const on = rnd() < .62, x = jit(.36), z = on ? .1 + rnd() * .36 : .03, y = on ? jit(.022) : jit(.27), r = .014 + rnd() * rnd() * .045; if (!on && hypot(x, y) > .37) continue; lump.add(lathe(soft([[r, -r * .4, .5], [r * .95, r * .3, .8], [r * .5, r * .75], [.0004, r * .85]], fine ? 2 : 1), fine ? 7 : 4), at(x, y, z, on ? sign(y || 1) * -1.45 : 0, 0, jit(3))); } return { color: plate.add(frame), rim: lump, [mix('#b07f3e', M.bitumen, .4)]: foot, [mix(M.slate, M.bitumen, .4)]: base }; }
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
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const t = (i + (k & 1) / 2) / N * TAU, z = .080 + (k + .5) * (.30 / K), r = .300, w = (fine ? .0275 : .05), dark = ((i * 2 + (k & 1) + (k < K / 2 ? k : K - k) * 2) % 11 + 11) % 11 < 5; (dark ? a : b).add(lathe([[w, 0, .5], [w * .86, .014, .95], [.0004, .022]], fine ? 7 : 4), at(cos(t) * r, sin(t) * r, z, PI / 2, 0, t + PI / 2)); }
  for (const [k, r] of (fine ? [.287, .232, .177, .122, .067, 0] : [.25, .13, 0]).entries()) for (let i = 0, N = max(1, round(TAU * r / (fine ? .056 : .11))); i < N; i++) { const t = (i + (k & 1) / 2) / N * TAU, w = fine ? .0275 : .055; (((round(8 * t / TAU * 2 + k * 1.2) % 4) + 4) % 4 < 2 ? a : b).add(lathe([[w, 0, .5], [w * .86, .014, .95], [.0004, .022]], fine ? 7 : 4), at(cos(t) * r, sin(t) * r, .430)); }
  return { color: body_, rim: a, [mix(M.shell, M.jasper, .16)]: b };
}
/** One cut stone of k sides through a profile of [r, z]. Every face has a narrow rim (ao 0) by which its edges shine. */
const gem = (fine, k, t0, P, wob = 0) => { const c = heap(), E = fine ? [0, .07, .93, 1] : [0, 1], m = E.length - 1; for (let j = 0; j < k; j++) for (let i = 0; i < P.length - 1; i++) c.add(net(m, m, (_, __, a, b) => { const v = E[a], u = E[b], cor = (n, [r, z]) => { const t = t0 + n * TAU / k, w = 1 + wob * ((j * 5) % 3 - 1); return [r * w * cos(t), r * w * sin(t), z]; }, L = [0, 1, 2].map(q => lerp(lerp(cor(j, P[i])[q], cor(j + 1, P[i])[q], u), lerp(cor(j, P[i + 1])[q], cor(j + 1, P[i + 1])[q], u), v)); return [...L, !fine ? .8 : a && (b % m || !wob && i > 2) && (a < m || !wob && i > 2) ? 1 : 0]; })); return c; };
/** Six-sided, pointed at both ends: rock crystal as it grows, three small ones at its foot. */
function crystal(fine) {
  const c = heap(), one = (r, z0, z1, h, ...m) => c.add(gem(fine, 6, .26, [[.0004, z0 - h * .5], [r, z0], [r * .95, z1], [.0004, z1 + h]], .09), at(...m)); one(.205, .13, .40, .23, 0, .02, 0, .06, .05); if (fine) { one(.062, .03, .13, .08, .23, -.13, 0, .5, .45); one(.050, .03, .10, .07, -.24, -.10, 0, .45, -.5); one(.055, .03, .12, .08, .02, .26, 0, -.55, 0); } return c;
}
/** Coloured glass: a prism with three corners, or a block with four, in a claw of bronze. */
function glass(fine, hue) {
  const k = hue === 1 ? 3 : 4, R = hue === 1 ? .33 : .31, t0 = hue === 1 ? PI / 2 : PI / 4, claw = heap(), c = gem(fine, k, t0, [[R * .9, .04], [R, .08], [R, .33], [R * .74, .43], [.0004, .432]]);
  for (let j = 0; j < k; j++) { const t = t0 + j * TAU / k, p = (r, z) => [r * cos(t), r * sin(t), z]; claw.add(cord([p(R * .5, .022), p(R + .02, .030), p(R + .035, .12), p(R + .008, .19)], t => .024 * (1 - .5 * t), fine ? 7 : 4, fine ? 10 : 5)); }
  return [c, claw];
}
/** The slit in the wall: two jambs with stepped niches; the day outside is a model of its own, for only that shines. */
const bar = (fine, sg = 28) => lathe([[.5, 0, .4, 1], [.5, .94, .9], [.48, .985, 1], [.44, 1, 1, 1], [.001, 1]], fine ? sg : 12, square(9));
function gate(fine) { const c = heap(); for (const s of [-1, 1]) for (const [w, d, h, x, y] of [[.15, .52, .46, .165, 0], [.13, .60, .34, .300, .03], [.12, .54, .20, .420, .03]]) c.add(bar(fine), at(s * x, y, 0, 0, 0, 0, w, d, h)); return c; }
const day = fine => ({ light: heap().add(bar(fine, 16), at(0, .14, 0, 0, 0, 0, .19, .04, .43)) });

/** What every board needs is made at once, the rest one by one when nothing else needs doing, or the moment somebody asks for it. */
function shop(pool) {
  const todo = [], idle = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 150), next = () => { const n = todo.shift(); if (n) { made(n); idle(next); } }; if (globalThis.document) idle(next);
  return (now, name, f, then) => { const make = () => { pool.model(name, parts(f(1)), parts(f(0))); then?.(name); }; if (now) make(); else { workshop.cut.set(name, make); todo.push(name); } };
}
function temple(pool, put) {
  // what is clear is there twice: the far side of it (rim) is laid down before the near one. One material for both would be looked up anew in every frame
  const clear = n => { for (const [paint, side, order] of [['rim', THREE.BackSide, 4], ['color', THREE.FrontSide, 4.5]]) dip(pool, n, paint, CLEAR, order, { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side }); }, twice = c => ({ rim: c, color: c });
  put(1, 'beams mirror', mirror); put(1, 'beams socket', socket); put(1, 'beams gate', gate); put(1, 'beams day', day); put(1, 'beams crystal', f => twice(crystal(f)), clear);
  for (const h of [0, 1, 2]) { put(!h, 'beams eye ' + h, f => eye(f, h)); put(!h, 'beams pupil ' + h, f => pupil(f, h)); put(!h, 'beams lid ' + h, f => lid(f, h)); if (h) { put(0, 'beams glass ' + h, f => twice(glass(f, h)[0]), clear); put(0, 'beams claw ' + h, f => glass(f, h)[1]); } }
  put(0, 'beams pillar', pillar); put(0, 'beams rust', f => mirror(f, 1)); put(0, 'beams wheel', wheel); put(0, 'beams shaft', shaft);
}

/* ---------- the lyre ----------
   A string is two bands. One turns to you: the gut itself, and when it is plucked the blur of its swing, brightest at both ends of the way, for there it is slowest. The other lies on it like
   light: it multiplies what is under it. `glow` is the second in which it was plucked, or, below zero, in which a hand was laid on it. */
const HUM = `float hum(float t, float g) { return abs(g - .5) < .01 ? .42 + .08 * sin(t * 2.6) : g > 0. ? step(0., t - g) * exp(-max(t - g, 0.) * 2.1) : g < 0. ? .5 * exp(-(t + g) * 16.) : 0.; }`;
const GUT = [`${VARY} float s = length(CX), L = length(CZ) / s; vec3 ax = CZ / (L * s), c = O + CZ * position.z, side = normalize(cross(ax, uEye - c)); put(c + side * position.x * .5 * s, vec2(position.x * .5, position.z), L); }`,
  `${AIR}${HUM} uniform vec3 uKeyC; uniform float uAmb; void main(){ float a = seen(), t = uTime, g = vFx.y, e = hum(t, g), age = t - abs(g), x = vP.x, px = fwidth(x) * .75, w = max(.026, px); if (a < .01) discard; vec3 col = vCol.rgb;
    float bend = pow(max(sin(3.1416 * vP.y), 0.), .8) + .22 * sin(6.2832 * vP.y) * sin(age * 31.), A = abs(g - .5) < .01 ? 0. : .20 * e * bend, at = A * sin(age * 71.), d = abs(x - at), gut = smoothstep(w + px, w - px, d), up = sqrt(max(0., 1. - (d / w) * (d / w)));
    float q = x / max(abs(A), 1e-3), blur = abs(A) > px ? smoothstep(1.12, .98, abs(q)) * .30 / sqrt(max(.05, 1.02 - q * q)) * min(1., w * 5. / abs(A)) : 0.;
    vec3 bone = mix(vec3(.80, .66, .46), col, .30) * (uKeyC * .20 * up + .05 * uAmb + .02), hot = mix(col, vec3(1., .95, .85), .55); float halo = exp(-x * x * 62.) * smoothstep(.5, .3, abs(x)) * smoothstep(0., .05, vP.y) * smoothstep(1., .95, vP.y);
    vec3 c = gut * (bone * (.55 + .45 * up) + hot * e * 2.6) + (1. - gut) * (mix(col, vec3(1.), .25) * blur * (.35 + 3.4 * e) + col * halo * e * 1.3); gl_FragColor = vec4(min(c * a, vec3(9.)), a * max(gut, blur * .5)); }`];
const WASH = [`${VARY} float L = length(CZ) / length(CX), u = mix(-1.75, L + .2, position.z); put(to(vec3(position.xy, u / L)), vec2(position.x * 1.5, u), L); }`,
  `${AIR}${HUM} void main(){ float e = hum(uTime, vFx.y); if (e < .004) discard; float a = seen(), x = vP.x, u = vP.y, o = max(0., max(-u, u - vL)), l = (exp(-x * x * 7.) * .8 + exp(-x * x * 40.)) * exp(-o * o * 1.1) * smoothstep(1.5, 1., abs(x)) * smoothstep(-1.75, -1.2, u) * smoothstep(vL + .2, vL, u); gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), .12) * l * e * a * 6., 1.); }`];
/** The tune is home: a ring of light goes out from the bull's mouth, through the wood, the shell and the gold. It only multiplies what is there. */
const HOME = [`${VARY} put(to(position), position.xy, 1.); }`,
  `${AIR} void main(){ float t = uTime - vFx.y; if (t < 0. || t > 3.6) discard; float d = distance(vP, vec2(-.34, -.33)), l = 0., n = n0(vec3(vP * 1.7, .3)).w * .05; for (int i = 0; i < 3; i++) { float f = (t - float(i) * .42) * .78 - d - n; l += exp(-f * f * (f > 0. ? 34. : 900.)) * step(0., t - float(i) * .42) * (1. - .28 * float(i)); } l = l * smoothstep(3.6, 1.8, t) + .30 * smoothstep(0., 1.2, t) * smoothstep(3.6, 2.4, t); float e = max(abs(vP.x), abs(vP.y)); gl_FragColor = vec4(mix(vCol.rgb, vec3(1., .93, .8), .35) * l * seen() * smoothstep(.5, .485, e) * 3.2, 1.); }`];
/** The bull of Ur, as he looks at you. x to his left, y towards his horns, z out of his face. */
function bull(fine) {
  const gold = heap(), blue = heap(), eye = heap(), dark = heap(), N = fine ? 64 : 18, Q = fine ? 52 : 18, row = [], bump = (x, y, a, b, r, q = r) => exp(-(((x - a) / r) ** 2) - ((y - b) / q) ** 2);
  const P = [[.36, .10, .10], [.34, .185, .20], [.27, .220, .265], [.17, .212, .285], [.07, .190, .30], [-.03, .156, .315], [-.12, .144, .34], [-.20, .166, .358], [-.265, .168, .334], [-.31, .138, .275], [-.335, .05, .17]], along = t => { const f = t * (P.length - 1), i = min(P.length - 2, f | 0), e = f - i, s = (a, b, c, d) => .5 * (2 * b + (c - a) * e + (2 * a - 5 * b + 4 * c - d) * e * e + (3 * b - a - 3 * c + d) * e ** 3); return [0, 1, 2].map(k => s((P[i - 1] || P[i])[k], P[i][k], P[i + 1][k], (P[i + 2] || P[i + 1])[k])); };
  // soft all over: where gold bends sharply the leaf is worn through to the red clay. Nostrils, mouth and lids are laid on it instead
  const swell = (x, y) => { const X = abs(x); return -.030 * bump(X, y, .150, .150, .075, .062) + .012 * bump(X, y, .140, .235, .09, .065) + .008 * bump(X, y, .090, -.170, .065, .060) + .018 * bump(x, y, 0, -.02, .04, .16) - .012 * bump(X, y, .11, -.10, .03, .10); };
  const skin = (x, y) => { let l = 0, h = 1; for (let i = 0; i < 14; i++) { const m = (l + h) / 2; if (along(m)[0] > y) l = m; else h = m; } const [, w, d] = along(l), q = min(1, abs(x) / w) ** (1 / .86); return d * (1 - q * q) ** .31 + swell(x, y); };
  gold.add(net(N, Q, (t, u, i) => {
    const [y, w, d] = row[i] ||= along(1 - t), a = (u - .5) * PI * 1.12, x = w * sign(sin(a)) * abs(sin(a)) ** .86, h = swell(x, y);
    return [x, y, d * sign(cos(a)) * abs(cos(a)) ** .62 + h, clamp(.80 + .20 * cos(a) + h * 4, .5, 1)];
  }));
  const on = (x, y, k = .001) => [x, y, skin(x, y) + k]; dark.add(cord(Array.from({ length: 11 }, (_, i) => { const x = (i / 5 - 1) * .148; return on(x, -.268 + x * x * 1.5, .003); }), t => .0078 * sin(PI * (.06 + .88 * t)) ** .5, 6, fine ? 24 : 8)); dark.add(cord([-.210, -.232, -.258].map(y => on(0, y, .001)), .0042, 5, 4));
  for (const s of [-1, 1]) {
    gold.add(cord([[s * .11, .315, .15], [s * .235, .335, .165], [s * .340, .395, .185], [s * .365, .500, .215], [s * .305, .600, .245]], t => .058 * (1 - t) ** .62 + .004, fine ? 12 : 7, fine ? 20 : 8));
    const ear = net(fine ? 14 : 6, fine ? 14 : 7, (t, u) => { const a = u * TAU, r = .072 * sin(PI * min(1, .12 + t * .88)) ** .8 * (1 - .25 * t) + .002, front = cos(a) > 0 ? 1 : 0; return [s * (.17 + .255 * t), .200 + .03 * sin(t * 3) + r * sin(a) * s, .150 - .05 * t + r * .42 * cos(a) - front * .055 * sin(PI * t) * cos(a) ** 2 * (1 - abs(sin(a))), front ? .7 + .3 * abs(sin(a)) : .9]; }, true); gold.add(ear);
    dark.add(net(fine ? 4 : 2, fine ? 24 : 10, (v, u) => { const a = u * TAU * s, r = 1 - v, c = r * cos(a) * .035, q = r * sin(a) * .021; return [...on(s * (.080 + c * .9 - q * .5), -.186 + q + c * .55 + c * c * 9, .005 + .003 * v), .4]; }, true));
    const E = at(s * .144, .150, .176, -.10, s * .50, s * .10), dome = (x, y, k) => { const q = new THREE.Vector3(x, y, .062 * Math.sqrt(max(0, 1 - (x / .072) ** 2 - (y / .056) ** 2)) + k).applyMatrix4(E); return [q.x, q.y, q.z]; };
    eye.add(lathe(soft([[.062, 0, .5], [.056, .026], [.036, .043], [.0004, .050]], fine ? 4 : 2), fine ? 26 : 12), E.clone().multiply(at(0, 0, 0, 0, 0, 0, 1, .64, 1))); blue.add(lathe(soft([[.034, .030, .6], [.031, .046], [.018, .054], [.0004, .056]], 2), fine ? 20 : 10), E); dark.add(lathe([[.016, .050], [.013, .0585], [.0004, .060]], fine ? 12 : 7), E);
    blue.add(net(fine ? 5 : 2, fine ? 20 : 9, (v, u) => { const a = PI * u, c = cos(a), q = sin(a); return [...dome(.071 * c, lerp(.054, .015, v) * q, .003), .75]; }));      // the upper lid: he is calm
    dark.add(net(2, fine ? 30 : 14, (v, u) => { const a = u * TAU, r = 1.22 - .12 * v; return [...dome(.062 * r * cos(a), .044 * r * sin(a), [.002, .014, -.004][round(v * 2)]), .6]; }, true));
  }
  for (let r = 0; r < (fine ? 4 : 2); r++) for (let i = -3; i <= 3; i++) { const x = (i + (r & 1) / 2) * .046, y = .345 - r * .036; if (abs(x) > .15 - r * .012) continue; blue.add(lathe(soft([[.025, 0, .4], [.024, .014, .8], [.012, .024], [.0004, .021]], 2), fine ? 10 : 6), at(x, y, skin(x, y) - .006, -.9 + r * .22, x * 2, 0)); }
  for (const [K, len, up, y0] of (fine ? [[9, .33, 0, -.24], [8, .23, .040, -.25]] : [[7, .33, 0, -.24]])) for (let i = 0; i < K; i++) {
    const q = (i - (K - 1) / 2) / ((K - 1) / 2), e = q < 0 ? -1 : 1, l = len * (1 - .26 * q * q), pts = Array.from({ length: 9 }, (_, j) => { const t = j / 8; return [q * (.118 + .075 * t) + .008 * sin(t * 9.4) * e, y0 + .06 * q * q - t * l, .235 + up + .045 * sin(t * 2.6) - .06 * q * q - .03 * t]; }), [ex, ey, ez] = pts[8];
    for (let j = 1; j < 10; j++) { const a = j * .62, r = .021 * (1 - j / 12); pts.push([ex + e * (.021 - r * cos(a)), ey - r * sin(a) * 1.1, ez + .002 * j]); }
    blue.add(cord(pts, t => (t < .62 ? .0205 : .0205 * (1 - (t - .62) * 1.35)) * (fine ? .93 + .07 * sin(t * 62) : 1), fine ? 6 : 4, fine ? 34 : 12));
  }
  return { color: gold, rim: blue, [M.shell]: eye, [M.bitumen]: dark };
}
/** The yoke, a round beam with gold on both its ends; and what a string is wound on. */
const across = at(0, 0, 0, 0, PI / 2, 0), yoke = fine => ({ color: heap().add(lathe([[.021, -.44], [.0225, 0], [.021, .44]], fine ? 22 : 10), across), rim: heap().add(lathe(soft([[.0004, -.492, .8, 1], [.022, -.492, .9, 1], [.029, -.486, 1, 1], [.030, -.45], [.026, -.444, .7, 1], [.026, -.42], [.028, -.412, .8, 1], [.022, -.408, .5]], 2), fine ? 24 : 10), across).add(lathe(soft([[.022, .408, .5], [.028, .412, .8, 1], [.026, .42], [.026, .444, .7, 1], [.030, .45], [.029, .486, 1, 1], [.022, .492, .9, 1], [.0004, .492, .8]], 2), fine ? 24 : 10), across) });
const spool = fine => { const c = heap(), n = fine ? 7 : 4; for (let i = 0; i < n; i++) c.add(net(6, fine ? 24 : 12, (v, u) => { const a = v * TAU, t = u * TAU, r = .245 + .030 * cos(a); return [(i - (n - 1) / 2) * .30 / n * 1.6 + .030 * (fine ? 1 : 1.6) * sin(a), -r * cos(t), r * sin(t), .6 + .4 * cos(a)]; }, true)); const o = heap(); for (const s of [-1, 1]) o.add(lathe([[.23, -.02], [.31, -.018, 1, 1], [.315, 0], [.31, .018, 1, 1], [.23, .02]], fine ? 24 : 12), at(s * .285, 0, 0, 0, PI / 2, 0)); return { color: c, rim: o }; };
function lyre(pool, put) {
  const over = { blendDst: THREE.OneMinusSrcAlphaFactor }, times = { blendSrc: THREE.DstColorFactor }, band = (w, y) => net(1, 1, (v, u) => [(u * 2 - 1) * w, y, v]);
  pool.model('lyre string', parts({ color: band(1, 0), rim: band(1, -.30) })); dip(pool, 'lyre string', 'color', GUT, 5, over); dip(pool, 'lyre string', 'rim', WASH, 3, times);
  pool.model('lyre ring', parts(net(1, 1, (v, u) => [u - .5, v - .5, 0]))); dip(pool, 'lyre ring', 'color', HOME, 8, times);
  for (const [n, f] of [['bull', bull], ['yoke', yoke], ['spool', spool]]) put(0, 'lyre ' + n, f);
}

export const sculpt = pool => { const put = shop(pool); light(pool); temple(pool, put); lyre(pool, put); };
