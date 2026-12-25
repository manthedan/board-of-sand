// Sculptor C: lamps and their fire, the storeroom and its worshipper, the labyrinth, scorpions, set stones.
// Turned and built shapes are made here at load; the worshipper and the scorpion come from baked-c.js.
import * as THREE from 'three';
import { solidGeometry } from './carve.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, exp, hypot, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- making shapes ---------- */
function geo(pos, idx, ao, nor) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao || new Float32Array(pos.length / 3).fill(1), 1)); return g;
}
/** A sheet f(u, v) -> [x, y, z, ao], u and v from 0 to 1. wrap: u goes all the way round. */
function sheet(nu, nv, f, wrap = false, flip = false) {
  const pos = [], ao = [], idx = [], U = wrap ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) { const p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); ao.push(p[3] ?? 1); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * U + i, b = j * U + (i + 1) % U, c = a + U, d = b + U; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  return geo(pos, idx, ao);
}
/** Through a profile of [r, z, ao] points, round and round. shape(theta, r, z, k) may push the point about. */
function lathe(prof, seg, shape) {
  const n = prof.length - 1;
  return sheet(seg, n, (u, v) => { const [r, z, o] = prof[Math.round(v * n)], a = u * TAU; return shape ? shape(a, r, z, o ?? 1, Math.round(v * n)) : [r * cos(a), r * sin(a), z, o ?? 1]; }, true);
}
/** A smooth profile through a few points (Catmull-Rom), k steps between each. A point with a 4th value is a corner. */
function smooth(pts, k = 4) {
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const b = pts[i], c = pts[i + 1], a = b[3] ? b : pts[i - 1] || b, d = c[3] ? c : pts[i + 2] || c;
    for (let j = 0; j < k; j++) { const t = j / k; o.push([0, 1, 2].map(m => { const [p, q, r, s] = [a, b, c, d].map(x => x[m] ?? 1); return .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t); })); }
  }
  const l = pts[pts.length - 1]; o.push([l[0], l[1], l[2] ?? 1]); return o;
}
function merge(...list) {
  const L = list.flat(), n = L.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), idx = new Uint32Array(L.reduce((a, g) => a + g.index.count, 0)); let v = 0, k = 0;
  for (const { attributes: A, index } of L) { pos.set(A.position.array, v * 3); nor.set(A.normal.array, v * 3); ao.set(A.ao.array, v); for (const i of index.array) idx[k++] = i + v; v += A.position.count; }
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['ao', ao, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size));
  return g.setIndex(new THREE.BufferAttribute(idx, 1));
}
const M4 = new THREE.Matrix4(), EU = new THREE.Euler();
function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { M4.makeRotationFromEuler(EU.set(rx, ry, rz, 'XYZ')).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z); return g.applyMatrix4(M4); }
/** Darker towards the ground, and wherever k(x, y, z) says so. */
function shadeAo(g, h = .12, low = .45, k) { const p = g.attributes.position, a = g.attributes.ao; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); a.setX(i, a.getX(i) * lerp(low, 1, ss(0, h, z)) * (k ? k(p.getX(i), p.getY(i), z) : 1)); } return g; }
/** A block with rounded edges, standing on z = 0. */
function block(w, d, h, r = .02, n = 2, only = null) {
  const pos = [], nor = [], ao = [], idx = [], X = w / 2 - r, Y = d / 2 - r, Z = h / 2 - r;
  // a rounded cube: a sphere pulled apart along its axes. The bend begins gently, or the stone, which wears where it is bent, would show the seam
  const Q = Math.PI / 4, ease = a => Math.sign(a) * Q * (abs(a) / Q) ** 1.7;
  const face = (ax, s) => {
    const base = pos.length / 3, m = 2 * n + 2, at = []; for (let i = 0; i <= n; i++) at.push([-1, -Math.PI / 4 + i / n * Math.PI / 4]); for (let i = 0; i <= n; i++) at.push([1, i / n * Math.PI / 4]);
    for (const [sb, b] of at) for (const [sa, a] of at) {
      const on = f => { const v = [0, 0, 0]; v[ax] = s; v[(ax + 1) % 3] = Math.tan(f(a)) * s; v[(ax + 2) % 3] = Math.tan(f(b)); const l = hypot(...v); return v.map(q => q / l); }, N = on(a => a), sg = [0, 0, 0]; sg[ax] = s; sg[(ax + 1) % 3] = sa * s; sg[(ax + 2) % 3] = sb;
      pos.push(sg[0] * X + N[0] * r, sg[1] * Y + N[1] * r, sg[2] * Z + N[2] * r + h / 2); nor.push(...on(ease)); ao.push(1);
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = base + j * m + i; idx.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
  };
  for (const ax of [0, 1, 2]) for (const s of [1, -1]) if (only ? only.includes((s < 0 ? '-' : '+') + 'xyz'[ax]) : !(ax === 2 && s < 0)) face(ax, s);
  return geo(pos, idx, ao, nor);
}
/** A cord through points [x, y, z]; r may be a function of (t, angle). */
function tube(pts, r, seg = 8, steps = pts.length * 4, caps = true) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), P = [], up = new THREE.Vector3(0, 0, 1), f = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= steps; i++) { const t = i / steps, p = c.getPoint(t), d = c.getTangent(t), s = new THREE.Vector3().crossVectors(d, up); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); P.push([p, s, new THREE.Vector3().crossVectors(s, d)]); }
  const n = steps + (caps ? 2 : 0);
  return sheet(seg, n, (u, v) => { let j = Math.round(v * n), k = 1; if (caps) { if (j === 0 || j === n) k = .02; j = clamp(j - 1, 0, steps); } const a = u * TAU, [p, s, b] = P[j], R = f(j / steps, a) * k; return [p.x + (s.x * cos(a) + b.x * sin(a)) * R, p.y + (s.y * cos(a) + b.y * sin(a)) * R, p.z + (s.z * cos(a) + b.z * sin(a)) * R, .62 + .38 * ss(-1, .4, sin(a))]; }, true, true);
}

/* ---------- fire: three quads and a little weather, no CPU at all ----------
   They live in the pool like any stone, with their own paint. `glow` carries the time (in seconds) when a lamp was lit or went out. */
const HEAD = /* glsl */`
attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; uniform float uTime, uClear; uniform vec3 uEye;
varying vec2 q; varying vec3 vW, vO, vN; varying vec4 vFx; varying float vS, vH, vPh;
`;
const NOISE = /* glsl */`
float h1(float n){ return fract(sin(n) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float flicker(float t, float p){ return .80 + .22 * n1(t * 2.3 + p) + .13 * n1(t * 7.1 + p * 1.7) - .30 * smoothstep(.80, .97, n1(t * .9 + p * .6)); }   // now and then it ducks
`;
const FRAME = /* glsl */`
vec3 O = vec3(iR0.w, iR1.w, iR2.w), cx = vec3(iR0.x, iR1.x, iR2.x), cz = vec3(iR0.z, iR1.z, iR2.z); float s = length(cx), hh = length(cz); vec3 N = cz / max(hh, 1e-6);
vO = O; vN = N; vS = s; vH = clamp(hh / max(s, 1e-6), 0., 1.); vFx = iFx; vPh = dot(O.xy, vec2(9.7, 13.3)) + floor(iFx.z) * .37;
`;
const FADE = /* glsl */`
uniform vec3 uEye; uniform float uClear, uTime; varying vec2 q; varying vec3 vW, vO, vN; varying vec4 vFx; varying float vS, vH, vPh;
float seen(){ vec3 w = vW; float z = min(w.z, uEye.z * .93); vec3 e = uEye + (vec3(w.xy, z) - uEye) * uEye.z / (uEye.z - z);
  float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, w.z) * (1. - vFx.w) * uClear; cut = max(cut, 1. - smoothstep(.12, .42, distance(w, uEye)));
  float d = distance(w, uEye); return (1. - max(vFx.x, cut)) * exp(-pow(max(0., d - 2.4) * .13, 1.35)); }
`;
const FIRE = {
  /** the flame itself: a leaf of light that always turns towards you */
  flame: [HEAD + NOISE + 'varying float vP, vAge;' + `void main(){ ${FRAME}
    vec3 V = normalize(uEye - O), side = normalize(cross(N, V)), top = normalize(mix(N, cross(V, side), .42)); float gust = smoothstep(.62, .95, n1(uTime * .33 - O.x * .9 + O.y * .3));
    vAge = uTime - iFx.y; float born = iFx.y == 0. ? 1. : iFx.y < 0. ? 1. - smoothstep(0., .16, uTime + iFx.y) : clamp(vAge * 5., 0., 1.) * (1. + .55 * exp(-vAge * 4.) * sin(vAge * 15.)); vP = flicker(uTime, vPh) * (1. - .22 * gust);
    q = vec2(position.x * 2., position.y); float lean = (n1(uTime * 1.1 + vPh) - .5) * .26 + gust * .5, y = position.y;
    vec3 w = O + (side * (position.x * .74 + lean * y * y * .42) + top * (y * 1.02 * mix(.72, 1.06, vP)) * vH) * s * born * (iFx.y > 0. && vAge < 0. ? 0. : 1.); vW = w; vS = s; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  FADE + NOISE + `varying float vP, vAge; void main(){ float y = q.y, t = uTime; vec2 p = q;
    p.x += (n2(vec2(p.x * 1.3 + vPh, y * 2.6 - t * 2.4)) - .5) * .62 * y; p.x += (n2(vec2(p.x * 3.1, y * 6. - t * 5.2 + vPh)) - .5) * .2 * y;
    float w = .53 * pow(max(y - .015, 0.) * 2.6, .55) * pow(max(1. - y, 0.), .85) + .004, d = abs(p.x) / w;
    float body = smoothstep(1.05, .30, d), core = smoothstep(.80, .05, d + abs(y - .36) * 1.25), foot = smoothstep(.20, .02, y);
    float shell = smoothstep(1.05, .82, d) * smoothstep(.35, .85, d);                     // brightest just inside its skin
    vec3 c = mix(vec3(.85, .13, .012), vec3(1., .40, .055), body) * body * 1.05 + vec3(1., .66, .24) * core * 2.1 + vec3(1., .42, .08) * shell * .55;
    c *= mix(1., .16, foot); c += vec3(.03, .15, .9) * foot * smoothstep(1.35, .6, d) * .75;
    c *= smoothstep(0., .02, y) * smoothstep(1., .82, y); float k = seen() * vH; if (k < .004) discard; gl_FragColor = vec4(c * k * (.8 + .4 * vP) * 1.12, 1.); }`],
  /** its light on the stones around it: multiplies whatever is there, so shell glows and bitumen stays dark */
  pool: [HEAD + NOISE + `varying float vP; void main(){ ${FRAME}
    float age = uTime - iFx.y; vP = flicker(uTime, vPh) * (iFx.y <= 0. ? 1. : age < 0. ? 0. : clamp(age * 4., 0., 1.) * (1. + .5 * exp(-age * 5.))); vec4 lp = vec4(position, 1.); vec3 w = vec3(dot(iR0, lp), dot(iR1, lp), dot(iR2, lp)); vW = w; q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  FADE + `varying float vP; void main(){ vec3 r = normalize(vW - uEye); vec3 f = vO + vN * vS * .03; float k = dot(f - uEye, vN) / dot(r, vN); vec3 P = uEye + r * k; float d = distance(P, vO) / vS;
    float l = exp(-d * d * 3.1) * 1.0 + .34 / (1. + d * d * 7.); l *= smoothstep(1.24, .55, d) * smoothstep(1.3, 1.05, max(abs(q.x), abs(q.y))); float a = seen() * vH; if (a * l < .003) discard;
    gl_FragColor = vec4(mix(vec3(1., .40, .10), vec3(1., .66, .30), smoothstep(.1, .8, l)) * l * a * vP * 3.0, 1.); }`],
  /** what is left when a lamp goes out */
  smoke: [HEAD + `varying float vAge; void main(){ ${FRAME}
    vec3 V = normalize(uEye - O), side = normalize(cross(N, V)), top = normalize(mix(N, cross(V, side), .3)); vAge = uTime - iFx.y; q = vec2(position.x * 2., position.y); vec3 w = O + (side * position.x * .62 + top * position.y * 1.9 * vH) * s; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  FADE + NOISE + `varying float vAge; void main(){ float a = vAge, y = q.y; if (a < 0. || a > 5.) discard; float t = uTime, rise = smoothstep(0., .05, y) * smoothstep(a * .9 + .05, a * .9 - .25, y);
    float x = q.x + sin(y * 9. - t * 2.6 + vPh) * .16 * smoothstep(.0, .5, y) + (n2(vec2(y * 3.5 - t * .8, vPh)) - .5) * .9 * y; float w = mix(.035, .26, y);
    float d = abs(x) / w, l = smoothstep(1., 0., d) * .55 + smoothstep(.5, .0, abs(d - .72)) * .35; l *= rise * smoothstep(1., .35, y) * smoothstep(5., 1.6, a) * .62; float e = seen() * vH * l;
    vec3 c = mix(vec3(.30, .31, .36), vec3(2.6, .8, .2), smoothstep(.35, .0, a) * smoothstep(.12, .0, y)); if (e < .004) discard; gl_FragColor = vec4(c, e); }`],
  /** oil: honey with the flame standing in it upside down. glow > 0 when the lamp burns */
  oil: [HEAD + `varying vec3 vA, vB; void main(){ ${FRAME} vec4 lp = vec4(position, 1.); vW = vec3(dot(iR0, lp), dot(iR1, lp), dot(iR2, lp)); q = position.xy; vec4 a = vec4(0., -.42, .30, 1.), b = vec4(0., -.42, .95, 1.); vA = vec3(dot(iR0, a), dot(iR1, a), dot(iR2, a)); vB = vec3(dot(iR0, b), dot(iR1, b), dot(iR2, b)); vN = N; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  FADE + NOISE + `varying vec3 vA, vB; void main(){ float k = seen(); if (h2(gl_FragCoord.xy) > k * 1.02) discard; vec3 V = normalize(vW - uEye); float t = uTime, lit = step(.001, vFx.y);
    vec2 g = vec2(n2(q * 7. + t * .7), n2(q * 7. + 9. - t * .6)) - .5; vec3 n = normalize(vN + vec3(g * .06 * lit, 0.) + vec3(q * -.10, 0.)), R = reflect(V, n), m = (vA + vB) * .5 - vW, ab = normalize(vB - vA);
    float h = length(vB - vA) * .5; vec3 c = cross(R, ab); float cl = max(length(c), 1e-4), dist = abs(dot(m, c)) / cl; float along = dot(cross(m, R), c) / (cl * cl); dist = length(vec2(dist, max(0., abs(along) - h * .6))) / vS;
    float f = pow(1. - max(0., dot(-V, n)), 4.); vec3 col = mix(vec3(.020, .022, .030), vec3(.30, .105, .012), lit); col *= .7 + .6 * n2(q * 9. + 3.); col += vec3(.05, .09, .2) * (.10 + f) * (1. - lit * .7);
    col += lit * (vec3(1.6, .95, .32) * exp(-dist * dist * 420.) + vec3(.9, .30, .04) * exp(-dist * 9.) * .5); col *= smoothstep(.262, .235, length(q)) * .75 + .25; gl_FragColor = vec4(col, 1.); }`],
};
/** a flame carried close to the eye (burden.js): it is sharp, whatever lies behind it */
FIRE.torch = [FIRE.flame[0], FIRE.flame[1].replace('* 1.12, 1.)', '* 1.12, clamp(body * 2.2, 0., 1.))')];
/** Give a pool model its own paint. It borrows the clock and the eye from the stone. */
function kindle(pool, name, blend, order) {
  const [v, f] = FIRE[name], { uTime, uEye, uClear } = pool.mat.uniforms;
  // the alpha of the picture is not see-through, it is how sharp the pixel is (post.js): light must leave it alone
  const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { uTime, uEye, uClear }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...blend });
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b) pool.alone(b, m, order);      // not among those whose depth is laid down first: fire hides nothing
  pool.brew?.();
}
const quad = (x0, x1, y0, y1, z = 0, upright = false) => geo([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z], [0, 1, 2, 0, 2, 3], null, [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);

/* ---------- the saucer lamp ----------
   Beaten from one sheet: a fluted bowl, its lip pinched into a spout for the wick, as in the graves of Ur. */
function lamp(seg, k) {
  const spout = a => { let d = a + Math.PI / 2; d = Math.atan2(sin(d), cos(d)); return exp(-((d / .40) ** 2)); };
  const bend = (fl) => (a, r, z, o) => {
    const n = spout(a), rr = ss(.12, .33, r); let d = a + Math.PI / 2; d = Math.atan2(sin(d), cos(d));
    const th = -Math.PI / 2 + d * (1 - .30 * exp(-((d / .7) ** 2)) * rr), w = cos(a * 22), g = fl * ss(.10, .22, r) * (1 - .82 * ss(.29, .325, r)) * (1 - .8 * n), R = r * (1 + .034 * w * g) * (1 + .40 * n * rr);
    return [R * cos(th), R * sin(th) + .025, z + rr * (.035 * (1 - cos(d)) / 2 - .028 * n) + .007 * w * g, o * (1 - .22 * g * (1 - w) / 2)];
  };
  const body = lathe(smooth([[.0, .012, .4], [.12, .0, .35], [.15, .0, .4, 1], [.152, .03, .5], [.135, .045, .5], [.20, .058, .55], [.275, .105, .75], [.318, .175, .95], [.340, .222, 1], [.338, .238, 1], [.316, .236, 1], [.300, .20, .9], [.262, .140, .7], [.20, .100, .55], [.12, .078, .5], [.0, .072, .5]], k), seg, bend(1));
  const oil = lathe([[.250, .108, .5], [.236, .114, .8], [.215, .116, 1], [.12, .117, 1], [0, .117, 1]], seg, bend(0));
  const wick = tube([[.05, .07, .112], [-.03, -.02, .122], [-.035, -.14, .128], [.014, -.25, .150], [0, -.385, .212], [0, -.422, .262]], (t, a) => .021 * (1 + .16 * sin(a * 2 + t * 30)), 7, 16 * k / 4 | 0);
  return [{ color: body, '#1d1510': wick }, oil];
}
function lamps(pool) {
  const [a, oilA] = lamp(88, 2), [b, oilB] = lamp(44, 1); pool.model('lamp', a, b); pool.model('oil', oilA, oilB);
  pool.model('ember', lathe([[.03, 0], [.034, .018], [.022, .04], [0, .046]], 10));
  pool.model('flame', quad(-.5, .5, 0, 1)); pool.model('torch', quad(-.5, .5, 0, 1)); pool.model('pool', quad(-1.3, 1.3, -1.3, 1.3, .34)); pool.model('smoke', quad(-.5, .5, 0, 1));
  kindle(pool, 'pool', { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }, 3);
  kindle(pool, 'oil', { transparent: false, depthWrite: true, side: THREE.FrontSide }, 0);
  kindle(pool, 'smoke', { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 5);
  kindle(pool, 'flame', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, 6);
  kindle(pool, 'torch', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }, 6);
}

/* ---------- baked pieces: tools/sc-bake.mjs writes them ---------- */
async function baked(pool) {
  const b = (await import('./baked-c.js')).default, u = new Uint8Array(b), n0 = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n0))), base = 4 + n0, sgn = x => (x > 127 ? x - 256 : x) / 127;
  const cut = ([, o, n, m, x, y, z, k]) => {
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), idx = new Uint16Array(m), q = base + o, lo = [x, y, z];
    for (let a = 0; a < 3; a++) for (let i = 0, p = q + a * 2 * n; i < n; i++) pos[i * 3 + a] = lo[a] + (u[p + i] | u[p + n + i] << 8) * k;
    for (let i = 0, p = q + 6 * n; i < n; i++) { let a = sgn(u[p + i]), b = sgn(u[p + n + i]); const c = 1 - abs(a) - abs(b); if (c < 0) [a, b] = [(1 - abs(b)) * (a < 0 ? -1 : 1), (1 - abs(a)) * (b < 0 ? -1 : 1)]; const l = hypot(a, b, c); nor[i * 3] = a / l; nor[i * 3 + 1] = b / l; nor[i * 3 + 2] = c / l; ao[i] = u[p + 2 * n + i] / 255; }
    for (let i = 0, p = q + 9 * n, last = 0; i < m; i++) { let v = 0, s = 0, c; do { c = u[p++]; v |= (c & 127) << s; s += 7; } while (c & 128); idx[i] = last += v & 1 ? -(v + 1) / 2 : v / 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  };
  const parts = name => head[name] && Object.fromEntries(head[name].map(p => [p[0], cut(p)]));
  for (const name in head) if (!name.endsWith('-')) pool.model(name, parts(name), parts(name + '-'));
}

/* ---------- the storeroom ---------- */
const rnd = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };
const CORD = '#8f7a62', CLAY = '#9a6a48', GOLD = '#dda53a';
/** One cell of wall: courses of glazed brick round a core, the last course worn by hands. The middle is left low for the board that lies there. */
function wall(low) {
  const R = rnd(7), H = .42, C = 4, h = H / C, bricks = [], turned = (g, a, x, y) => place(g, 0, 0, 0, 0, 0, a);
  for (let side = 0; side < 4; side++) for (let c = 0; c < C; c++) {
    const last = c === C - 1, off = (c + side) & 1 ? .5 : 0, w = 1 / 3;
    for (let i = -1; i < 3; i++) {
      let a = -.5 + (i + off) * w, b = a + w; a = max(a, -.4985); b = min(b, .4985); if (b - a < .05) continue;
      if (last) { a = max(a, -.4985 + (side & 1 ? .098 : 0)); b = min(b, .4985 - (side & 1 ? .098 : 0)); if (b - a < .07) continue; }
      const d = last ? .094 : .05, g = block(b - a - .010, d, h - .008 + (last ? R() * .014 - .007 : 0), last ? .020 + R() * .008 : .012, last && !low ? 2 : 1, last ? low ? ['+z', '-y'] : ['+z', '-y', '+y', '+x', '-x'] : ['-y']);
      place(g, (a + b) / 2, -.4985 + d / 2 + R() * .007, c * h, last ? (R() - .5) * .05 : 0, last ? (R() - .5) * .04 : 0, (R() - .5) * .02); bricks.push(place(g, 0, 0, 0, 0, 0, side * Math.PI / 2));
    }
  }
  const core = block(.980, .980, H - .022, .004, 1, ['-x', '+x', '-y', '+y']), floor = place(block(.98, .98, .02, .004, 1, ['+z']), 0, 0, H - .075);
  return { color: shadeAo(merge(bricks), .3, .5), rim: shadeAo(merge(core, floor), .3, .35) };
}
/** A strongbox: posts, two bands, studs, and a rim that holds the board on its lid. */
function chest(low) {
  const n = low ? 1 : 2, H = .44, all = [], dark = [], stud = [], turn4 = (l, f) => { for (let i = 0; i < 4; i++) l.push(place(f(), 0, 0, 0, 0, 0, i * Math.PI / 2)); };
  all.push(place(block(.86, .86, .372, .02, 1), 0, 0, .012));
  turn4(all, () => place(block(.80, .080, .085, .020, n), 0, -.428, H - .082));                                      // the rim
  turn4(all, () => place(block(.135, .135, H + .022, .030, n), -.412, -.412, 0));                                      // the posts
  turn4(dark, () => place(block(.78, .040, .060, .012, 1), 0, -.432, .085)); turn4(dark, () => place(block(.78, .040, .045, .012, 1), 0, -.432, .250));
  const dome = (x, y, z, r) => place(lathe(smooth([[1, 0, .5], [.92, .38], [.55, .72], [.02, .86]], low ? 1 : 2), low ? 8 : 14), x, y, z, 0, 0, 0, r);
  turn4(stud, () => dome(-.412, -.412, H + .016, .040)); if (!low) turn4(stud, () => merge(...[-.24, 0, .24].map(x => place(dome(0, 0, 0, .022), x, -.450, .115, Math.PI / 2))));
  return { color: shadeAo(merge(all), .16, .45), rim: shadeAo(merge(dark), .1, .6), [GOLD]: merge(stud) };
}
/** Two cords over the lid and a lump of clay where they cross, rolled with a seal. It has never been opened. */
function sealed(low) {
  const rope = (t, a) => .0165 * (1 + (low ? 0 : .20 * sin(a * 2 + t * 90))), H = .452, line = pts => tube(pts, rope, low ? 5 : 9, low ? 10 : 90, false);
  const run = [[-.478, .012, .02], [-.480, .010, .25], [-.462, .008, H + .012], [-.40, .004, H + .022], [-.2, 0, H + .026], [0, 0, H + .044], [.2, 0, H + .026], [.40, -.004, H + .022], [.462, -.008, H + .012], [.480, -.010, .25], [.478, -.012, .02]];
  const lump = lathe(smooth([[.118, 0, .5], [.140, .022, .8], [.128, .050], [.094, .066], [.045, .064], [.001, .062]], low ? 1 : 3), low ? 12 : 40, (a, r, z, o, k) => { const w = 1 + .05 * sin(a * 3 + 1) + .03 * sin(a * 7), x = r * cos(a) * w, y = r * sin(a) * w * .92, q = low ? 0 : ss(.105, .085, hypot(x, y)); return [x, y, z - q * .010 + q * .006 * (sin(x * 150) > .2 && abs(y) < .05 ? 1 : 0), o * (1 - .3 * q)]; });
  return { [CORD]: merge(line(run), place(line(run.map(([x, y, z]) => [x, y, z + .006])), 0, 0, 0, 0, 0, Math.PI / 2)), [CLAY]: place(lump, 0, 0, H + .008) };
}
function storeroom(pool) { pool.model('wall', wall(false), wall(true)); pool.model('chest', chest(false), chest(true)); pool.model('sealed', sealed(false), sealed(true)); }

/* ---------- the labyrinth. One unit is the way from the middle of a room to the middle of the next ---------- */
const BRONZE = '#b07f3e', OPEN = .42;
/** A slab cut from an outline, in thousandths, y down (see carve.js). */
const slab = (outer, holes, t, bevel) => solidGeometry({ outer, holes, x: 0, y: 0, t }, bevel, 1000);
const ring = (r, n, a0 = 0, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + r * cos(a0 + i / n * TAU), cy + r * sin(a0 + i / n * TAU)]);
/** Two courses of squared stone and a coping, from one corner post to the next. */
function span(low) {
  const R = rnd(3), L = .86, T = .132, h = (OPEN - .055) / 3, body = [];
  for (const s of [1, -1]) for (let c = 0; c < (low ? 1 : 3); c++) { const n = low ? 1 : 3, cut = [-L / 2]; for (let i = 1; i < n; i++) cut.push(-L / 2 + L * ((i - (c & 1 ? .32 : 0)) / n) + (R() - .5) * .05); cut.push(L / 2);
    for (let i = 0; i < n; i++) { const w = cut[i + 1] - cut[i] - (low ? 0 : .008), g = block(w, .05, (low ? h * 3 : h) - .007, .010, 1, ['-y']); place(g, (cut[i] + cut[i + 1]) / 2, -T / 2 + .025 - (2 - c) * .004 + R() * .004, c * h); body.push(place(g, 0, 0, 0, 0, 0, s > 0 ? 0 : Math.PI)); } }
  body.push(shadeAo(place(block(L, T - .022, OPEN - .02, .004, 1, ['-y', '+y'])), .1, .3, () => .4));
  const cope = low ? [place(block(L, .165, .056, .014, 1), 0, 0, OPEN - .056)] : [-1, 0, 1].map(i => place(block(L / 3 - .005, .165 + R() * .006, .056 + R() * .008, .015, 2), i * L / 3, 0, OPEN - .056));
  return { rim: shadeAo(merge(body), .3, .42), color: merge(cope) };
}
function post(low) { return { rim: shadeAo(place(block(.160, .160, OPEN, .012, 1, ['-x', '+x', '-y', '+y'])), .3, .42), color: merge(place(block(.196, .196, .062, .015, low ? 1 : 2), 0, 0, OPEN - .050), place(block(.120, .120, .040, .016, low ? 1 : 2), 0, 0, OPEN + .006)) }; }

/** Ariadne's thread: two strands laid round each other. At the edge of a room one lies on the other, so every piece meets every other. */
function rope(path, turns, low, [r0, r1, z0] = [.026, .034, .058]) {
  const N = low ? 12 : 48, strand = k => { const pts = []; for (let i = 0; i <= N; i++) { const t = i / N, [x, y] = path(t), [a, b] = path(min(1, t + .01)), [c, d] = path(max(0, t - .01)), l = hypot(a - c, b - d), nx = -(b - d) / l, ny = (a - c) / l, q = Math.PI * (turns * t + k); pts.push([x + nx * sin(q) * r0, y + ny * sin(q) * r0, z0 + cos(q) * r0]); } return tube(pts, r1, low ? 4 : 7, N, true); };
  return { color: strand(0), rim: strand(1) };
}
// from the far side (+y) of a room: straight on, to its middle, or round to the right (+x)
const CORD_RUN = t => [.018 * sin(t * TAU), .5 - t], CORD_END = t => [.02 * sin(t * 5), .5 - t * .5], CORD_BEND = t => { const a = t * Math.PI / 2; return [.5 - .5 * cos(a), .5 - .5 * sin(a)]; };

/** The spool, lying on its side, turning about x. Its middle is the origin, so that it can roll. */
function reel(low) {
  const n = low ? 12 : 36, disc = smooth([[.001, .044], [.09, .046], [.10, .030, 1, 1], [.225, .026, .8], [.240, .040, 1], [.272, .040], [.284, .022, .9], [.284, -.006], [.26, -.018], [.001, -.018, .5]], low ? 1 : 2);
  const face = a => merge(place(lathe(disc.map(p => [p[0], p[1], p[2]]).reverse(), n), 0, 0, 0), ...Array.from({ length: low ? 0 : 8 }, (_, i) => { const g = lathe(smooth([[1, 0, .6], [.8, .5], [.02, .8]], 1), 8); return place(g, .162 * cos(i / 8 * TAU), .162 * sin(i / 8 * TAU), .022, 0, 0, i / 8 * TAU, .052, .022, .030); })), side = s => { const g = face(); return place(g, .150 * s, 0, 0, 0, s * Math.PI / 2, 0); };
  const rimed = s => place(lathe(smooth([[.300, -.008], [.300, .022], [.288, .046], [.270, .046], [.276, .020]].reverse(), low ? 1 : 2), n), .150 * s, 0, 0, 0, s * Math.PI / 2, 0);
  return { color: merge(side(1), side(-1)), rim: merge(rimed(1), rimed(-1)) };
}
/** What is wound on it: k from 0 (nearly bare) to 1. */
function wound(k, low) {
  const R = lerp(.115, .238, k), m = low ? 6 : 8, st = low ? 3 : 7, prof = []; for (let i = 0; i <= m * st; i++) { const t = i / (m * st), a = t * m * Math.PI; prof.push([R + .020 * abs(sin(a)) - .016 * (2 * abs(t - .5)) ** 6, (t - .5) * .272, .25 + .75 * abs(sin(a))]); }
  return place(lathe(prof, low ? 12 : 30), 0, 0, 0, 0, Math.PI / 2, 0);
}

/** A leaf of coloured stone in a bronze frame; the same boss sits on the door and in the bow of its key. */
const SIGN = [r => ring(r, 28), r => ring(r * 1.22, 4), r => ring(r * 1.2, 4, Math.PI / 4)];
function leaf(low) {
  const T = .110, H = .36, b = [], p = (w, d, h, x, y, z, r = .012) => b.push(place(block(w, d, h, r, 1), x, y, z)), stud = (x, z, s) => place(lathe(smooth([[1, 0, .5], [.8, .45], [.02, .75]], 1), 8), x, s * -T / 2, z, s * Math.PI / 2, 0, 0, .020);
  for (const s of [1, -1]) p(.070, .150, H + .02, s * .400, 0, 0); p(.86, .140, .050, 0, 0, H - .03); if (!low) { for (const s of [1, -1]) { p(.74, .018, .040, 0, s * T / 2, .05, .006); p(.74, .018, .040, 0, s * T / 2, .23, .006); for (const x of [-.26, -.09, .09, .26]) for (const z of [.07, .25]) b.push(stud(x, z, s * 1.12)); } }
  return { color: shadeAo(place(block(.76, T, H - .02, .010, 1)), .2, .5), [BRONZE]: shadeAo(merge(b), .2, .5) };
}
function boss(c, low) {
  const b = low ? 10 : 16, base = slab(SIGN[c](205), [], 52, b), top = place(slab(SIGN[c](160), [], 60, b), 0, 0, .030), hole = merge(place(slab(ring(40, 14), [], 12, 3), 0, .022, .089), place(slab([[-17, 0], [17, 0], [26, 84], [-26, 84]], [], 12, 3), 0, .010, .089));
  return { color: top, [BRONZE]: base, '#17120f': hole };
}
function token(c, low) {
  const bow = place(slab(SIGN[c](200), [ring(88, 20)], 84, low ? 10 : 24), -.24, 0, 0), bar = (w, d, h, x, y, z, r) => place(block(w, d, h, r, low ? 1 : 2), x, y, z);
  const shaft = merge(bar(.54, .084, .084, .170, 0, 0, .030), bar(.082, .17, .070, .398, -.095, .006, .018), bar(.076, .145, .070, .245, -.085, .006, .018)), col = merge(...[.005, .06].map(x => bar(.030, .122, .112, x, 0, -.010, .014)), place(slab(ring(112, 24), [ring(86, 20)], 104, 10), -.24, 0, 0));
  return { color: merge(bow, shaft), [GOLD]: col };
}
/* Where a maze lies in a room of a maze: gates, and the thread of the great one. */
const OLD = [.046, .062, -.042];      // its strands, and how deep they lie
/** A gatepost: half as high again as the wall, leaning in on itself, with bronze about its neck. */
function pylon(low) {
  const H = .66, taper = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .16 * p.getZ(i) / H; p.setXY(i, p.getX(i) * k, p.getY(i) * k); } return g; };
  return { rim: shadeAo(taper(place(block(.236, .236, H, .016, low ? 1 : 2, ['-x', '+x', '-y', '+y']))), .3, .42), color: merge(place(block(.262, .262, .070, .018, low ? 1 : 2), 0, 0, H - .020), place(block(.170, .170, .050, .020, low ? 1 : 2), 0, 0, H + .046)), [BRONZE]: place(block(.218, .218, .044, .012, 1, ['-x', '+x', '-y', '+y', '+z']), 0, 0, H - .110) };
}
/** Steps from a gate (y = 0) down to the floor of the great maze, between two cheeks. One unit high: how far down it is depends on the maze. */
function stair(low) {
  const n = 5, run = .105, b = []; for (let i = 0; i < n; i++) { const top = -(i + 1) / (n + 1); b.push(place(block(.80, run * (i + 1) + .05, 1 + top, .010, low ? 1 : 2, ['+x', '-x', '+y', '+z']), 0, (run * (i + 1) - .05) / 2, -1)); }
  const cheek = s => [place(block(.085, .36, 1.06, .014, low ? 1 : 2), s * .445, .13, -1), place(block(.085, run * n + .06, .62, .014, low ? 1 : 2), s * .445, (run * n + .06) / 2 - .04, -1)];
  return { rim: merge(b), color: merge(...cheek(1), ...cheek(-1)) };
}
/** The great thread comes to a gate: a rope as thick as the passage is wide runs out to the thread that goes in. In board units, from the wall (y = .46) out to where the next room's rope begins. off: how far the gate is from the middle of the passage. r: radii of the thread inside. */
export function ropeEnd(off, out, thick, [r0, r1, z0], z1, low) {
  // a horn with straight sides, twisted the tighter the thinner it is: no matter how close you are, it looks the same. Whole turns, and turned like the rooms' own cords, so that it goes on from the one and into the other
  const y0 = .46, R0 = r0 + r1, K = 400, wide = t => R0 + (thick - R0) * t ** 1.15, sum = [0]; for (let i = 0; i < K; i++) sum.push(sum[i] + (out - y0) / K / wide((i + .5) / K));
  const turns = 1 + Math.round(sum[K] / 4.2), N = (low ? 14 : 30) + (low ? 20 : 40) * turns, at = []; for (let i = 0, j = 0; i <= N; i++) { const q = sum[K] * i / N; while (j < K - 1 && sum[j + 1] < q) j++; at.push(clamp((j + (q - sum[j]) / (sum[j + 1] - sum[j])) / K)); }
  // at both ends it goes on for a little, thinner, inside the cord it meets: two cuts across a twisted strand never fit
  const E = low ? 2 : 4, spot = j => { const i = clamp(j, E, N + E) - E, t = at[i], R = wide(t), d = (j - E - i) * .6 * R / E; return { t, R, y: y0 + (out - y0) * t + d, q: -TAU * (turns * i / N + d / (R * 4.17)), in: 1 - .2 * min(1, abs(d) / R / .3) }; };
  const strand = k => tube(Array.from({ length: N + 2 * E + 1 }, (_, j) => { const { t, R, y, q } = spot(j), a = q + Math.PI * k, r = lerp(r0 / R0, .43, t) * R; return [off * (1 - ss(0, 1, t)) + sin(a) * r, y, lerp(z0, z1, (R - R0) / (thick - R0)) + cos(a) * r]; }), (u, a) => { const { t, R, in: s } = spot(Math.round(u * (N + 2 * E))); return lerp(r1 / R0, .57, t) * R * s * (low ? 1 : .975 + .035 * abs(cos(4 * a + u * turns * 9)) ** .7 * ss(0, .3, u)); }, low ? 12 : 40, N + 2 * E, true);      // eight yarns to a strand
  const M = low ? 4 : 7; return [0, 1].flatMap(k => { const g = strand(k); return Array.from({ length: M }, (_, i) => ({ k, along: i / (M - 1), geo: part(g, i / M, (i + 1) / M) })); });      // in lengths, so that it can change its colour on the way
}
/** A length of a tube, from a to b (0..1). */
function part(g, a, b) {
  const all = g.index.array, n = all.length / 6, ix = all.slice(Math.round(a * n) * 6, Math.round(b * n) * 6), at = new Map(), A = g.attributes, o = { position: [], normal: [], ao: [] };
  const idx = Array.from(ix, i => { if (!at.has(i)) { at.set(i, at.size); for (const k in o) { const s = A[k].itemSize; for (let c = 0; c < s; c++) o[k].push(A[k].array[i * s + c]); } } return at.get(i); });
  const h = new THREE.BufferGeometry(); for (const k in o) h.setAttribute(k, new THREE.Float32BufferAttribute(o[k], A[k].itemSize)); return h.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
}
function labyrinth(pool) {
  const add = (name, f, ...a) => pool.model(name, f(...a, false), f(...a, true));
  add('span', span); add('post', post); for (const [n, p, t] of [['cord-run', CORD_RUN, 8], ['cord-bend', CORD_BEND, 6], ['cord-end', CORD_END, 4]]) add(n, rope, p, t);
  for (const [n, p, t] of [['old-run', CORD_RUN, 6], ['old-bend', CORD_BEND, 4]]) add(n, (p, t, low) => rope(p, t, low, OLD), p, t); add('pylon', pylon); add('stair', stair);
  add('reel', reel); for (let i = 0; i < 5; i++) add('wound' + i, wound, i / 4); add('leaf', leaf); for (let c = 0; c < 3; c++) { add('boss' + c, boss, c); add('key' + c, token, c); }
}

/* ---------- tiles to lift, stones to set, and what stands on them ---------- */
/** A stone cut square and rubbed round, for profiles of [half width, z, ao]. Most of its points go to the corners. */
const pillow = (prof, seg, p = 6) => { const q = v => Math.sign(v) * abs(v) ** (2 / p); return lathe(prof, seg, (a, r, z, o) => [r * q(cos(a)), r * q(sin(a)), z, o]); };
/** A tile that covers something: high shoulders, and a top so faintly domed that only the lamp can tell. */
const cushion = low => pillow(smooth([[.470, 0, .3, 1], [.486, .012, .4], [.492, .060, .7], [.484, .112, .95], [.452, .148], [.405, .163], [.33, .168]], low ? 1 : 2).concat([[.18, .171], [.001, .172]]), low ? 24 : 48);
/** The bed it lay in: a floor of pitch with the edge pressed up all round. */
function bed(low) {
  const n = low ? 20 : 48, k = low ? 1 : 2;
  return { color: pillow([[.448, .010, .35], [.425, .012, .7], [.38, .013, .95], [.001, .013]], n, 7), rim: pillow(smooth([[.498, 0, .4, 1], [.497, .034, .8], [.486, .050], [.466, .050], [.452, .034, .8], [.444, .008, .4]], k), n, 7) };
}
/** A stone for an inlay: straight sides, a crisp edge, and a polished face. */
const tessera = low => pillow(smooth([[.486, 0, .3, 1], [.490, .010, .5], [.490, .078, .9], [.482, .098], [.462, .107], [.42, .1095], [.20, .1105], [.001, .1105]], low ? 1 : 2), low ? 20 : 40, 14);
/** A standard: the moon of Ur on a pole, and a pennant with two tongues. It leans back, to be seen from above. */
function standard(low) {
  const n = low ? 6 : 14, lean = g => place(g, 0, 0, .06, -.62), rod = lathe([[.050, 0, .5], [.050, .03, .7], [.034, .05], [.031, .5], [.029, .82]], n), ringAt = (z, r) => place(lathe(smooth([[r * .7, -.022, .6], [r, -.012], [r, .012], [r * .7, .022, .8]], low ? 1 : 2), n), 0, 0, z);
  const moon = []; for (let i = 0; i <= 20; i++) { const a = -.25 + i / 20 * (Math.PI + .5); moon.push([165 * cos(a), 165 * sin(a)]); } for (let i = 20; i >= 0; i--) { const a = -.02 + i / 20 * (Math.PI + .04); moon.push([146 * cos(a), -52 + 146 * sin(a)]); }
  const crescent = place(slab(moon, [], 46, low ? 6 : 12), 0, .023, .975, Math.PI / 2);
  // a tongue of cloth: a flat ring of points, drawn out along the wind
  const tongue = s => sheet(low ? 4 : 10, low ? 6 : 22, (u, v) => {
    const x = .02 + v * .66, a = u * TAU, h = .168 * (1 - .12 * v), slit = max(0, (v - .52) / .48), mid = s * (h * .5 + .001 + slit * h * .52), half = h * .5 * (1 - slit) ** .75 + .002, w = .040 * sin(x * 11 - .4) * ss(0, .35, x) + s * slit * .012;
    return [x, sin(a) * (.020 - .007 * v) + w, .535 + mid + cos(a) * half * 1.02 - .05 * v * v, .72 + .28 * ss(-.03, .03, -w)];
  }, true);
  const foot = lathe(smooth([[.150, 0, .4, 1], [.152, .022, .8], [.132, .034, 1, 1], [.104, .036, .8, 1], [.102, .056], [.084, .070], [.001, .074]], low ? 1 : 2), low ? 10 : 26);
  return { rim: merge(foot, lean(rod)), [GOLD]: lean(merge(crescent, ringAt(.825, .052), ringAt(.725, .046), ringAt(.345, .046))), color: lean(merge(tongue(1), tongue(-1))) };
}
const bead = low => lathe(smooth([[.5, 0, .4, 1], [.49, .10, .7], [.40, .28], [.22, .40], [.001, .44]], low ? 1 : 3), low ? 10 : 24);
function tiles(pool) { for (const [n, f] of [['cushion', cushion], ['bed', bed], ['tessera', tessera], ['standard', standard], ['bead', bead]]) pool.model(n, f(false), f(true)); }

export async function sculptC(pool) {
  const load = baked(pool);
  lamps(pool); storeroom(pool); labyrinth(pool); tiles(pool);
  await load;
}
