// Loose matter: grit that falls and bounces, breath that hangs in the lamplight, flakes of leaf that turn as they fly,
// and the flash where stone meets stone. One draw call. Every mote is thrown once and then flies by itself (closed form),
// in the space of the board it was thrown on, so it stays with that board while the labyrinth is scaled around it.
import * as THREE from 'three';

export const GRIT = 0, BREATH = 1, LEAF = 2, FLASH = 3, CARRY = 4;
const SPACES = 6, F = 20;

export const LAMP = /* glsl */`
uniform vec3 uKey, uEye; uniform highp sampler2DShadow uShCmp; uniform mat4 uShM;
float lampAt(vec3 w) { vec3 q = (uShM * vec4(w, 1.)).xyz; return max(abs(q.x - .5), abs(q.y - .5)) > .49 || q.z >= 1. ? 1. : textureLod(uShCmp, vec3(q.xy, q.z - .0012), 0.); }
`;

const VERT = /* glsl */`
precision highp sampler3D;
attribute vec4 a0, a1, a2, a3, a4; uniform mat4 uSp[${SPACES}]; uniform float uT, uPx; uniform vec3 uRight, uUp; ${LAMP}
varying vec2 q; varying vec3 vC; varying vec4 vK; varying vec3 vN; varying float vSoft;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 h3(float n) { return vec3(h1(n), h1(n + 17.3), h1(n + 41.7)) * 2. - 1.; }
void main() {
  float t = uT - a0.w, life = a1.w, kind = a2.y, seed = a2.w; q = position.xy * 2.; vK = vec4(0.); vC = vec3(0.); vN = vec3(0., 0., 1.); vSoft = 1.;
  if (t < 0. || t >= life) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float p = t / life, size = a2.x, drag = a3.w, g = a4.w; vec3 P = a0.xyz, V = a1.xyz, w; mat4 M = uSp[int(a2.z + .5)]; float sc = length(M[0].xyz), a = 1.;
  vec3 ex = uRight, ey = uUp;
  if (kind < .5 || kind > 1.5 && kind < 2.5) {              // thrown: grit and leaf
    float dr = max(drag, .01), k = (1. - exp(-dr * t)) / dr; vec3 at = P + V * k; float z0 = P.z, vz = V.z;
    if (kind < .5) {
      float up = sqrt(max(0., vz * vz + 2. * g * z0)), t1 = (vz + up) / g, z = z0 + vz * t - .5 * g * t * t; if (t > t1) { float v2 = up * .32, u = t - t1, t2 = 2. * v2 / g; z = u < t2 ? v2 * u - .5 * g * u * u : 0.; float kk = (1. - exp(-dr * t1)) / dr; at.xy = P.xy + V.xy * (kk + (k - kk) * .4); }
      if (max(abs(at.x), abs(at.y)) > .5 && t > t1) z -= .5 * g * (t - t1) * (t - t1) * .6;
      at.z = z + size * .3;
    } else { at.z = max(z0 + vz * k - g * (t - k) / dr, size * .3 + .0); at += h3(seed + 3.) * vec3(1., 1., .3) * sin(t * (3. + 4. * h1(seed)) + seed) * .012 * min(1., t * 3.); }
    w = at; a = 1. - smoothstep(.6, 1., p);
    if (kind > 1.) {
      vec3 ax = normalize(h3(seed)); float an = seed * 9. + t * (6. + 14. * h1(seed + 5.)) * exp(-t * .5), c = cos(an), s = sin(an); mat3 R = mat3(c + ax.x * ax.x * (1. - c), ax.y * ax.x * (1. - c) + ax.z * s, ax.z * ax.x * (1. - c) - ax.y * s, ax.x * ax.y * (1. - c) - ax.z * s, c + ax.y * ax.y * (1. - c), ax.z * ax.y * (1. - c) + ax.x * s, ax.x * ax.z * (1. - c) + ax.y * s, ax.y * ax.z * (1. - c) - ax.x * s, c + ax.z * ax.z * (1. - c));
      ex = R[0]; ey = R[1] * (.5 + .5 * h1(seed + 9.)); vN = R[2]; size *= 1. - smoothstep(.55, 1., p) * .8;
    }
  } else if (kind < 1.5) {                                  // breath: slows, swells, hangs
    float dr = max(drag, .01), k = (1. - exp(-dr * t)) / dr; w = P + V * k; w.z += g * t * (1. - exp(-t * 2.)); w += h3(seed) * .03 * t; size *= .35 + 1.9 * (1. - exp(-t * 2.6 / (.4 + life * .4)));
    a = smoothstep(0., .1, p) * (1. - p) * (1. - p); float r = seed * 6.28 + t * (h1(seed + 2.) - .5) * 1.2; ex = uRight * cos(r) + uUp * sin(r); ey = uUp * cos(r) - uRight * sin(r);
  } else if (kind < 3.5) {                                  // flash: lies on the stone and opens
    w = P; size *= .35 + .65 * (1. - pow(1. - p, 3.)); a = pow(1. - p, 2.2); vec3 X = normalize(M[0].xyz), Y = normalize(M[1].xyz); ex = X; ey = Y;
  } else {                                                  // carried: an arc from here to there
    float e = p * p * (3. - 2. * p); w = mix(P, V, e); float d = distance(P, V); w.z += sin(3.1416 * e) * (.10 + d * .34) * (1. + .5 * h1(seed + 4.)); vec2 n = normalize(vec2(P.y - V.y, V.x - P.x) + 1e-5); w.xy += n * sin(3.1416 * e) * (h1(seed) - .5) * (.05 + .28 * d); w += h3(seed + 1.) * .012 * sin(3.1416 * e); a = smoothstep(0., .08, p) * (1. - smoothstep(.9, 1., p));
  }
  vec3 W = (M * vec4(w, 1.)).xyz; float S = size * sc, d = distance(W, uEye), least = d * uPx * (kind == 1. || kind == 3. ? 0. : .55); float thin = min(1., S / max(least, 1e-9)); S = max(S, least); if (sc < 1e-6) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float lit = lampAt(W + vec3(0., 0., .004));
  vec3 off = (ex * q.x + ey * q.y) * S; vec3 Wp = W + off; vC = a3.xyz; vK = vec4(kind, a * a4.x * mix(1., thin, .6), seed, lit); vN = normalize(vN);
  if (kind == 1.) { vec3 pl = (M * vec4(w.xy, 0., 1.)).xyz, un = normalize(M[2].xyz); vSoft = clamp(dot(Wp - pl, un) / max(S * .7, 1e-6), 0., 1.); }
  if (kind == 1.) vC *= 1. - .6 * smoothstep(.9, 2.2, length(W.xy));
  gl_Position = projectionMatrix * viewMatrix * vec4(Wp, 1.);
}`;
const FRAG = /* glsl */`
precision highp sampler3D; uniform sampler3D uNoise; uniform vec3 uKey, uEye; uniform float uT; varying vec2 q; varying vec3 vC; varying vec4 vK; varying vec3 vN; varying float vSoft;
void main() {
  float r = length(q), k = vK.x; vec3 c = vec3(0.); float a = 0.; const vec3 WARM = vec3(1., .80, .56), SKY = vec3(.10, .12, .18);
  if (k < .5) { a = (1. - smoothstep(.7, 1., r)) * vK.y; vec3 n = vec3(q, sqrt(max(0., 1. - r * r))); float l = .35 + .65 * clamp(dot(n, normalize(vec3(-.5, .6, .6))), 0., 1.); c = vC * (WARM * 2.1 * l * vK.w + SKY * 1.6) * a; }
  else if (k < 1.5) {
    if (r > 1.) discard; vec3 u = vec3(q * .23 + vK.z * 3.7, vK.z + uT * .05); float n = texture(uNoise, u).r * .7 + texture(uNoise, u * 2.7).r * .4 - .1, b = (1. - r * r); b *= b; float body = clamp(b * 1.5 * smoothstep(.12, .75, n + b * .25), 0., 1.);
    a = body * vK.y * vSoft; float n2 = texture(uNoise, u + vec3(-.05, .06, 0.)).r; float l = clamp(.62 + (n - .5) * .7 + (texture(uNoise, u).r - n2) * 2.4 + dot(q, vec2(-.25, .3)), .12, 1.5); c = vC * (WARM * 1.7 * l * mix(.22, 1., vK.w) + SKY) * a;
  } else if (k < 2.5) { if (max(abs(q.x), abs(q.y)) > .98) discard; vec3 V = vec3(0., -.5, .86), n = vN * sign(dot(vN, V)), h = normalize(uKey + V); float s = pow(clamp(dot(n, h), 0., 1.), 26.); a = vK.y; c = vC * (.16 + .7 * clamp(dot(n, uKey), 0., 1.) * vK.w + 9. * s * mix(.4, 1., vK.w)) * a; }
  else if (k < 3.5) { float ring = exp(-pow((r - .62) * 7., 2.)) * .5, core = exp(-r * r * 9.); float e = 1. - smoothstep(.8, 1., r); c = vC * (core + ring) * e * vK.y; a = 0.; }
  else { float b = exp(-r * r * 5.) * (1. - smoothstep(.8, 1., r)); c = vC * b * vK.y * 2.; a = 0.; }
  if (a + c.r + c.g + c.b < .002) discard; gl_FragColor = vec4(c, a);
}`;

export class Motes {
  constructor(scene, shared, n) {
    this.n = n; this.at = 0; this.a = new Float32Array(n * F); this.spaces = Array.from({ length: SPACES }, () => ({ core: null, used: -1 })); this.last = -1; this.lo = n; this.hi = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    const b = this.buf = new THREE.InstancedInterleavedBuffer(this.a, F, 1); b.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 5; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(b, 4, i * 4));
    for (let i = 0; i < n; i++) this.a[i * F + 3] = -1e6;
    this.u = { ...shared, uSp: { value: Array.from({ length: SPACES }, () => new THREE.Matrix4().makeScale(0, 0, 0)) } };
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  /** A place in the table of boards for this one. */
  space(core, now) {
    let s = this.spaces.findIndex(s => s.core === core); if (s < 0) { s = 0; for (let i = 1; i < SPACES; i++) if (this.spaces[i].used < this.spaces[s].used) s = i; this.spaces[s].core = core; this.u.uSp.value[s].makeScale(0, 0, 0); }
    this.spaces[s].used = now; return s;
  }
  /** Throw one. Positions and speeds in board units (the board is 1 wide), times in seconds. */
  add(kind, s, t, x, y, z, vx, vy, vz, life, size, drag, g, r, gg, b, a = 1) {
    const i = this.at, o = i * F, A = this.a; this.at = (i + 1) % this.n;
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t; A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life; A[o + 8] = size; A[o + 9] = kind; A[o + 10] = s; A[o + 11] = Math.random() * 100; A[o + 12] = r; A[o + 13] = gg; A[o + 14] = b; A[o + 15] = drag; A[o + 16] = a; A[o + 19] = g;
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i + 1); this.last = Math.max(this.last, t + life);
  }
  /** Where the boards are now. */
  place(core, m4) { for (let i = 0; i < SPACES; i++) if (this.spaces[i].core === core) { this.u.uSp.value[i].copy(m4); this.spaces[i].seen = true; } }
  begin() { for (const s of this.spaces) s.seen = false; }
  end(t) {
    for (let i = 0; i < SPACES; i++) if (!this.spaces[i].seen) this.u.uSp.value[i].makeScale(0, 0, 0);
    this.mesh.visible = t < this.last || this.warm-- > 0;
    if (this.lo < this.hi) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * F, (this.hi - this.lo) * F); this.buf.needsUpdate = true; this.lo = this.n; this.hi = 0; }
    return t < this.last;
  }
}
Motes.prototype.warm = 3;
