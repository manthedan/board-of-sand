// Sculptor F: channels laid in stone and what grows at their ends, islands and the bridges between them, and water for both.
// Everything is laid stone by stone, at load or when it is first asked for. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp, ss } from '../lib.js';
import { workshop } from './place.js';
import { LIT, ROOM } from './light.js';
import { WINDOW } from './window.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt, exp, PI, asin, floor } = Math;
let seed = 7; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296, jit = a => (rnd() - .5) * 2 * a;

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  add(o, m) {
    const k = this.a.length, v = new THREE.Vector3(), N = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) { v.fromArray(o.p, i * 3); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(o.n, i * 3); if (m) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]); }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  /** What still water shows of it: the same, upside down, and darker the deeper it hangs. */
  mirror(deep) { const o = new Cut(); for (let i = 0; i < this.a.length; i++) o.v(this.p[i * 3], this.p[i * 3 + 1], -this.p[i * 3 + 2], this.n[i * 3], this.n[i * 3 + 1], -this.n[i * 3 + 2], this.a[i] * (1 - .5 * clamp(this.p[i * 3 + 2] / deep))); for (let i = 0; i < this.i.length; i += 3) o.tri(this.i[i], this.i[i + 2], this.i[i + 1]); return o; }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['ao', this.a, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
const at = (x = 0, y = 0, z = 0, rz = 0, s = 1, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), new THREE.Vector3(s, s, s));
/** A way along the ground made of lines [x0, y0, x1, y1] and arcs [x, y, r, from, to]: how long it is, and where one is after s. */
function trail(parts) {
  const P = parts.map(p => (p.length === 4 ? { l: hypot(p[2] - p[0], p[3] - p[1]), f: t => { const l = hypot(p[2] - p[0], p[3] - p[1]), u = (p[2] - p[0]) / l, v = (p[3] - p[1]) / l; return [p[0] + u * t, p[1] + v * t, u, v]; } } : { l: abs(p[4] - p[3]) * p[2], f: t => { const g = p[4] > p[3] ? 1 : -1, a = p[3] + g * t / p[2]; return [p[0] + p[2] * cos(a), p[1] + p[2] * sin(a), -g * sin(a), g * cos(a)]; } })), L = P.reduce((a, p) => a + p.l, 0);
  return { L, f: s => { for (const p of P) { if (s <= p.l || p === P[P.length - 1]) return p.f(clamp(s, 0, p.l)); s -= p.l; } } };
}
/** One dressed stone of a kerb, from a to b along a way: w half its width, from z0 up to z1, its edges rubbed round. */
function kerb(c, way, a, b, w, z0, z1, e = .012, fine = 1) {
  const n = max(1, Math.ceil((b - a) / (fine ? .055 : .16))), rows = [[a, -1], [a + e, 0]]; for (let i = 1; i < n; i++) rows.push([lerp(a, b, i / n), 0]); rows.push([b - e, 0], [b, 1]);
  const side = jit(.005), high = z1 * (1 + jit(.045)), tip = jit(.05); let was = null;
  for (const [s, end] of rows) {
    const [x, y, u, v] = way.f(s), nx = v, ny = -u, k = end ? e * .8 : 0, lean = tip * (s - (a + b) / 2), top = high + lean, sec = [[-w + k, z0, -1, 0, .34], [-w + k, top - e - k, -.93, .36, .95], [-w + e + k, top - k, -.3, .95, 1], [w - e - k, top - k, .3, .95, 1], [w - k, top - e - k, .93, .36, .95], [w - k, z0, 1, 0, .34]];
    const now = sec.map(([q, z, h, up, ao]) => { const f = end ? .45 : 1, X = nx * h * f + u * end * .85, Y = ny * h * f + v * end * .85, Z = up * f, l = hypot(X, Y, Z); return c.v(x + nx * (q + side), y + ny * (q + side), z, X / l, Y / l, Z / l, ao * (end ? .62 : 1)); });
    if (was) for (let i = 0; i < 5; i++) c.quad(was[i], was[i + 1], now[i + 1], now[i]); was = now;
  }
}
/** A row of such stones, no two alike; every third or so goes to the second heap. */
function row(heaps, parts, w, z0, z1, long, fine = 1, gap = .006, ruin = 0) {
  const way = trail(parts), n = max(1, Math.round(way.L / (fine ? long : long * 1.8))), k = Array.from({ length: n }, () => 1 + jit(.28)), all = k.reduce((a, b) => a + b, 0); let s = 0;
  k.forEach(q => { const l = q / all * way.L, sunk = ruin && rnd() < ruin ? .25 + rnd() * .5 : 1, c = heaps[rnd() < .3 ? 1 : 0], from = c.a.length; kerb(c, way, s + gap / 2, s + l - gap / 2, w, z0, z1 * sunk, min(.012, w * .4), fine); if (sunk < 1) push(c, from, jit(.016), jit(.016)); s += l; });
}
const push = (c, from, x, y) => { for (let i = from; i < c.a.length; i++) { c.p[i * 3] += x; c.p[i * 3 + 1] += y; } };
/** Through a profile of [r, z, ao], round and round, smooth. lobe(angle, z) stretches it. */
function lathe(prof, seg, lobe = () => 1) {
  const c = new Cut(), n = prof.length;
  prof.forEach(([r, z, ao = 1], i) => { const [r0, z0] = prof[max(0, i - 1)], [r1, z1] = prof[min(n - 1, i + 1)], l = hypot(r1 - r0, z1 - z0) || 1, h = (z1 - z0) / l, u = -(r1 - r0) / l; for (let s = 0; s <= seg; s++) { const t = s / seg * TAU, q = lobe(t, z); c.v(r * q * cos(t), r * q * sin(t), z, h * cos(t), h * sin(t), u, ao); } });
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const k = i * (seg + 1) + s; c.quad(k, k + 1, k + seg + 2, k + seg + 1); } return c;
}
/** A blade that bends over: from the foot out along +x and up, w(t) half its width. Seen from both sides. */
function blade(c, m, reach, rise, w, n, fold = .25, saw = 0) {
  const o = new Cut(); let was = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = reach * (t * (1 - .12 * t)), z = rise * (1.9 * t - 1.9 * t * t) - reach * .30 * t * t * t, q = w(t) * (saw && i % 2 ? saw : 1), dx = reach * (1 - .24 * t), dz = rise * (1.9 - 3.8 * t) - reach * .9 * t * t, l = hypot(dx, dz), nx = -dz / l, nz = dx / l, back = saw && i % 2 ? .05 * reach : 0, ao = .55 + .45 * t;
    const now = [o.v(x + back, -q, z - fold * q, nx, -.45, nz, ao), o.v(x, 0, z, nx, 0, nz, ao * .8), o.v(x + back, q, z - fold * q, nx, .45, nz, ao), o.v(x + back, -q, z - fold * q - .001, -nx, -.3, -nz, ao * .5), o.v(x, 0, z - .001, -nx, 0, -nz, ao * .5), o.v(x + back, q, z - fold * q - .001, -nx, .3, -nz, ao * .5)];
    if (was) { o.quad(was[0], now[0], now[1], was[1]); o.quad(was[1], now[1], now[2], was[2]); o.quad(was[4], now[4], now[3], was[3]); o.quad(was[5], now[5], now[4], was[4]); } was = now;
  }
  c.add(o, m);
}
const box = (c, x0, x1, y0, y1, z0, z1, e = .01, ao0 = .4) => kerb(c, trail([[x0, (y0 + y1) / 2, x1, (y0 + y1) / 2]]), 0, x1 - x0, (y1 - y0) / 2, z0, z1, e);
const parts = (o, low) => Object.fromEntries(Object.entries(o).filter(([, c]) => c && c.i.length).map(([k, c]) => [k, c.geo()]));

/* ---------- water ----------
   A flat sheet with a paint of its own. It costs no carving: it moves by the clock of the stone, and `glow` says when it came or went. */
const FLOAT = /* glsl */`
attribute vec4 iR0, iR1, iR2, iCol, iFx; attribute float ao; varying vec3 vW, vN, vD; varying vec2 vQ; varying vec4 vFx, vCol; varying float vS, vAo;
void main(){ vec4 p = vec4(position, 1.); vec3 cx = vec3(iR0.x, iR1.x, iR2.x), cz = vec3(iR0.z, iR1.z, iR2.z); vW = vec3(dot(iR0, p), dot(iR1, p), dot(iR2, p)); vS = length(cx); vN = normalize(cz); vD = normal; vQ = position.xy; vFx = iFx; vCol = iCol; vAo = ao; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const WET = /* glsl */`
precision highp sampler3D; varying vec3 vW, vN, vD; varying vec2 vQ; varying vec4 vFx, vCol; varying float vS, vAo;
uniform sampler3D uN0; uniform vec4 uNs, uPool; uniform float uTime, uClear, uAmb; uniform vec3 uEye, uHall, uFog; uniform vec2 uRes; uniform sampler2D uAo;
${LIT}${ROOM}${WINDOW}
vec4 n0(vec3 p) { return texture(uN0, p) * uNs.xxxz + uNs.yyyw; }
float seen(){ float z = min(vW.z, uEye.z * .93); vec3 e = uEye + (vec3(vW.xy, z) - uEye) * uEye.z / (uEye.z - z); float cut = (1. - smoothstep(.5, .6, max(abs(e.x), abs(e.y)))) * smoothstep(.004, .02, vW.z) * (1. - vFx.w) * uClear; return 1. - max(vFx.x, max(cut, 1. - smoothstep(.12, .42, distance(vW, uEye)))); }
/** What the hall is like above this water: the lamp hanging there, wide and soft where the water moves, and the window. */
vec3 above(vec3 r, float ro) { float g = max(0., dot(r, uRoom[3])); return room(r, ro) + uRoom[2] * (1.5 * pow(g, 90.) + 9. * pow(g, 900.)); }
vec3 lamp(vec3 w, vec3 n, out float sh) {
  float rr = length(w.xy - uPool.xy), pool = mix(1., uHall.z, smoothstep(uPool.z * uHall.x, uPool.w * uHall.y, rr)) * mix(.42, 1., smoothstep(-1., -.02, w.z)); sh = shade(w, vN, ign(gl_FragCoord.xy) * 6.2831853, 5, 8).x; return uKeyC * pool * windows(w, vFx.w);
}
float corner() {
#ifdef LOW
  return 1.;
#else
  return texture2D(uAo, gl_FragCoord.xy * uRes).a;
#endif
}
vec3 far(vec3 o) {
#ifdef LOW
  float d = distance(vW, uEye); o = mix(o, uFog, 1. - exp(-pow(max(0., d - 2.4) * .16, 1.35)));
#endif
  return min(o, vec3(24.));
}
`;
/** In a channel: shallow, quick and full of light. vD: which arm of the channel (4: the pond), how far from the middle, how far from its middle line.
    The red of its colour says through which arm it comes in. */
const RUN = `${WET} void main(){
  float k = seen(); if (k < .01) discard; float r = vCol.r, in_ = r < .025 ? 0. : r < .13 ? 1. : r < .37 ? 2. : r < .76 ? 3. : 4., arm = floor(vD.x * 8.), here = abs(arm - in_) < .5 ? 1. : 0.;
  float t = uTime, L = .512, way = in_ > 3.5 ? vD.y : arm > 3.5 ? L : here > .5 ? L - vD.y : L + vD.y, all = in_ > 3.5 ? L : 2. * L, on = 1.;
  if (vFx.y > 0.) on = clamp((t - vFx.y) / .13 * 1.25 - way / all, 0., .25) * 4.; else if (vFx.y < 0.) on = 1. - clamp((t + vFx.y) / .30 * 1.4 - way / all, 0., .4) * 2.5; if (on < .01) discard;
  float u = here > .5 ? -vD.y : vD.y, v = vD.z, go = t * .21, pond = arm > 3.5 ? 1. : 0.; vec2 q = pond > .5 ? vQ + vec2(t * .02, t * .013) : vec2(u - go, v);
  vec4 a = n0(vec3(q.x * 1.6, q.y * 3.4, .31 + t * .020)), b = n0(vec3(q.x * 3.1 + .4, q.y * 5.3, .77 - t * .031)); float px = fwidth(vD.z) * 6.;
  vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, vN), r2 = cross(vN, dx); float det = dot(dx, r1); vec2 qx = vec2(dFdx(q.x), dFdx(q.y)), qy = vec2(dFdy(q.x), dFdy(q.y)); vec2 h = (a.xy * vec2(1., 1.6) + b.xy * vec2(.8, 1.2)) * .046 / (1. + px); vec3 g = (h.x * (qx.x * r1 + qy.x * r2) + h.y * (qx.y * r1 + qy.y * r2)) / max(abs(det), 1e-12) * sign(det) * vS;
  vec3 n = normalize(vN - clamp(length(g), 0., .5) * g / max(length(g), 1e-5)), V = normalize(uEye - vW); float sh, nv = max(dot(n, V), .03); vec3 key = lamp(vW, n, sh);
  float edge = pond > .5 ? 0. : smoothstep(.066, .124, abs(v)), w = a.w * .6 + b.w * .55, net = exp(-abs(w) * 11.) * (1. - .6 * px), fall = smoothstep(.55, 1., on);
  vec3 deep = vec3(.003, .075, .095), clear = vec3(.030, .37, .36), body = mix(deep, clear, clamp(.42 + .55 * w, 0., 1.)); body = mix(body, vec3(.05, .16, .13), edge * .55);
  float ao = mix(.55, 1., corner()) * (1. - .55 * edge); vec3 o = body * (key * max(dot(n, uKey), 0.) * .3183 * sh + (mix(uRoom[8], uRoom[9], .5) + uRoom[7]) * 1.3 * uAmb * ao + uRimC * .03);
  o += vec3(.35, .85, .74) * net * net * key * sh * .060 * (1. - edge) + clear * .012; float F = .035 + .965 * pow(1. - nv, 5.); o += above(reflect(-V, n), .10) * F * 1.2 * uAmb * ao + key * sh * pow(max(dot(n, normalize(uKey + V)), 0.), 380.) * .7;
  float front = vFx.y > 0. && t - vFx.y < .9 ? (1. - fall) + .55 * exp(-(t - vFx.y) * 4.) * smoothstep(-.2, .5, a.w + b.w) : 0.; o = mix(o, vec3(.62, .80, .76) * (key * .12 * (.3 + .7 * sh) + .05), clamp(front, 0., .85));
  gl_FragColor = vec4(far(o), k * smoothstep(0., .5, on) * mix(.96, .86, edge)); }`;
/** The sea between the islands: black, deep and nearly still. What it shows of the stones is under it, cut upside down; here is the skin over that. */
const SEA = `${WET} void main(){
  float k = seen(); if (k < .01) discard; float t = uTime; vec2 q = vQ * vS / max(vS, 1e-6); vec3 V = normalize(uEye - vW);
  vec4 a = n0(vec3(q * 1.3 + vec2(t * .0060, -t * .0042), t * .011)), b = n0(vec3(q * mat2(.83, .56, -.56, .83) * 3.4 + vec2(-t * .010, t * .007), .4 + t * .017)), c = n0(vec3(q * mat2(.31, -.95, .95, .31) * 9. + vec2(t * .02, t * .012), .8 - t * .03));
  float gust = smoothstep(-.25, .55, n0(vec3(q * .55 + t * .004, .13 + t * .006)).w), fade = 1. / (1. + fwidth(vQ.x) * 90.); vec2 h = a.xy * .013 + b.xy * (.004 + .007 * gust) + c.xy * (.001 + .006 * gust) * fade; vec3 X = normalize(dFdx(vW)), n = normalize(vN - vec3(h, 0.));
  float sh, nv = max(dot(n, V), .03); vec3 key = lamp(vW, n, sh); float F = .028 + .972 * pow(1. - nv, 5.), ao = corner();
  vec3 up = above(reflect(-V, n), .05), o = up * (F * 2.1 + .018) * uAmb * mix(.35, 1., ao);
  o += vec3(.006, .040, .046) * (key * max(dot(n, uKey), 0.) * .3183 * sh * 1.2 + uRoom[9] * 1.2 * uAmb * ao) + key * sh * (pow(max(dot(n, normalize(uKey + V)), 0.), 900.) * 2.4 + pow(max(dot(n, normalize(uKey + V)), 0.), 120.) * .05);
  gl_FragColor = vec4(far(o), k * clamp(.30 + F * 1.2 + .18 * gust, 0., .93)); }`;
/** The dark under it: no floor to be seen. */
const ABYSS = `${WET} void main(){ float k = seen(); if (k < .01) discard; float sh; vec3 key = lamp(vW, vN, sh); gl_FragColor = vec4(far(vec3(.0012, .0105, .0135) * (key * .3 * (.3 + .7 * sh) + .5 * uAmb)), k); }`;
/** Where the ground comes up around an island, and the ring of small waves that runs along it. vD.x: 0 at the stone, 1 where it is deep. */
const SHOAL = `${WET} void main(){
  float k = seen(), d = vD.x; if (k < .01) discard; float t = uTime; vec4 a = n0(vec3(vQ * 1.1 + t * .013, vD.y * .3 + t * .02)), b = n0(vec3(vQ * 3.1 - t * .021, .5 + t * .03)); float sh; vec3 key = lamp(vW, vN, sh), light = key * max(dot(vN, uKey), 0.) * .3183 * (.12 + .88 * sh) + uRoom[9] * uAmb;
  float e = d + a.w * .16, wash = smoothstep(.035, .0, abs(e - .17 - .07 * sin(t * .7 + a.w * 5. + vD.z * 9.)) - .012) * smoothstep(-.35, .35, b.w), lip = smoothstep(.09, .0, d);
  vec3 o = mix(vec3(.05, .22, .19), vec3(.008, .075, .085), smoothstep(0., .8, d)) * light * (1. + .5 * b.w) + vec3(.55, .66, .60) * light * (wash * .5 + lip * .42);
  gl_FragColor = vec4(far(o), k * clamp((1. - smoothstep(.12, 1., e)) * .62 + wash * .4 + lip * .4, 0., .9)); }`;
/** Give a model one of these paints. It has every number the stone has: clock, eye, lamp, shadows, window. */
function pour(pool, name, frag, order) {
  const m = new THREE.ShaderMaterial({ vertexShader: FLOAT, fragmentShader: frag, uniforms: pool.mat.uniforms, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const low = () => { const on = !!pool.mat.defines?.LOW; if (!!m.defines?.LOW === on) return; m.defines = on ? { LOW: 1 } : {}; m.needsUpdate = true; }; low();      // a slow machine has no shade in the corners to ask for (post.js)
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b && !b.mesh) { pool.alone(b, m, order); b.mesh.onBeforeRender = low; }
}

/* ---------- channels ----------
   The same measures as in canals.js: half a channel, the outer edge of its bank, the bend, where a plot ends, the pond. */
const HALF = .118, BANK = .186, BEND = .33, OUT = .512, POND = .198, RIM = .268, HIGH = .108, BED = .024, LEVEL = .070;
const rockHex = mix(mix(M.slate, M.jasper, .3), M.bitumen, .52), mudHex = mix(M.jasper, M.bitumen, .62), stemHex = mix(M.jasper, M.bitumen, .40);
/** The banks of a channel: lines and arcs. arms: 0 right, 1 down, 2 left, 3 up. */
function banks(shape) {
  const w = (HALF + BANK) / 2, o = OUT - .004;
  if (shape === 'straight') return [[[-o, w, o, w]], [[-o, -w, o, -w]]];
  if (shape === 'bend') return [w, -w].map(q => [[o, q, BEND, q], [BEND, -BEND, BEND + q, PI / 2, PI], [-q, -BEND, -q, -o]]);
  const r = .05, c = w + r; return [[[-o, w, o, w]], [[o, -w, c, -w], [c, -c, r, PI / 2, PI], [w, -c, w, -o]], [[-o, -w, -c, -w], [-c, -c, r, PI / 2, 0], [-w, -c, -w, -o]]];
}
const ARMS = { end: [0], straight: [0, 2], bend: [0, 1], tee: [0, 1, 2] }, turned = (x, y, d) => (d === 0 ? [x, y] : d === 1 ? [y, -x] : d === 2 ? [-x, -y] : [-y, x]);
/** A round pond with an opening for every arm, and the banks that lead to it. */
function pond(arms) {
  const w = (HALF + BANK) / 2, r = (POND + RIM) / 2, a = asin(w / r), x = r * cos(a), out = [];
  for (const d of arms) for (const q of [w, -w]) { const [x0, y0] = turned(OUT - .004, q, d), [x1, y1] = turned(x + .01, q, d); out.push([[x0, y0, x1, y1]]); }
  const open = arms.map(d => -d * PI / 2).sort((p, q) => p - q); open.forEach((p, i) => { const q = i + 1 < open.length ? open[i + 1] : open[0] + TAU; out.push([[0, 0, r, p + a + .06, q - a - .06]]); }); return out;
}
/** The sheet of water in a channel, arm by arm; `from`: where the arms begin if there is a pond in the middle. */
function sheet(shape, ring) {
  const c = new Cut(), W = HALF * 1.07, strip = (arm, list) => { let was; for (const [x, y, nx, ny, d] of list) { const now = [-1, -.5, .5, 1].map(k => c.v(x + nx * k * W, y + ny * k * W, 0, (arm + .5) / 8, d, k * W)); if (was) for (let i = 0; i < 3; i++) { c.i.push(was[i], was[i + 1], now[i + 1], was[i], now[i + 1], now[i]); } was = now; } };
  if (shape === 'bend' && !ring) { const arc = BEND * PI / 4, l = OUT - BEND; strip(0, [...Array.from({ length: 9 }, (_, i) => { const a = 3 * PI / 4 - i / 8 * PI / 4; return [BEND + BEND * cos(a), -BEND + BEND * sin(a), cos(a), sin(a), arc * i / 8 / (arc + l) * OUT]; }), [OUT, 0, 0, 1, OUT]]); strip(1, [...Array.from({ length: 9 }, (_, i) => { const a = 3 * PI / 4 + i / 8 * PI / 4; return [BEND + BEND * cos(a), -BEND + BEND * sin(a), -cos(a), -sin(a), arc * i / 8 / (arc + l) * OUT]; }), [0, -OUT, 1, 0, OUT]]); }
  else for (const d of ARMS[shape]) { const s = ring ? POND * .82 : d === 1 ? HALF : 0; strip(d, [s, (s + OUT) / 2, OUT].map(r => [...turned(r, 0, d), ...turned(0, 1, d), r])); }
  if (ring) { const m = c.v(0, 0, 0, 4.5 / 8, 0, 0), k = Array.from({ length: 33 }, (_, i) => c.v(cos(i / 32 * TAU) * POND * 1.05, sin(i / 32 * TAU) * POND * 1.05, .0004, 4.5 / 8, POND, 0)); for (let i = 0; i < 32; i++) c.tri(m, k[i], k[i + 1]); }
  for (let i = 0; i < c.i.length; i += 3) { const [a, b, d] = [c.i[i], c.i[i + 1], c.i[i + 2]], P = c.p; if ((P[b * 3] - P[a * 3]) * (P[d * 3 + 1] - P[a * 3 + 1]) - (P[b * 3 + 1] - P[a * 3 + 1]) * (P[d * 3] - P[a * 3]) < 0) { c.i[i + 1] = d; c.i[i + 2] = b; } }
  return c;
}
function channels(pool) {
  for (const ring of [0, 1]) for (const shape of ['end', 'straight', 'bend', 'tee']) {
    if (!ring && shape === 'end') continue; const name = `${shape}${ring ? ' pond' : ''}`;
    for (const ruin of [0, .6]) workshop.cut.set('canals ' + (ruin ? 'broken ' : '') + name, () => {
      const make = fine => {
        seed = 11 + shape.length * 7 + ring; const heaps = [new Cut(), new Cut()]; for (const way of ring ? pond(ARMS[shape]) : banks(shape)) row(heaps, way, (BANK - HALF) / 2, 0, HIGH, .135, fine, ruin ? .014 : .006, ruin);
        if (ruin) for (let i = 0; i < 9; i++) { const x = jit(.36), y = jit(.36), l = .02 + rnd() * .03, A = jit(3); kerb(heaps[i & 1], trail([[x, y, x + cos(A) * l * 1.6, y + sin(A) * l * 1.6]]), 0, l * 1.6, l * .55, 0, l, .006, fine); }
        const bed = sheet(shape, ring); for (let i = 0; i < bed.a.length; i++) { const d = bed.n[i * 3 + 2]; bed.p[i * 3 + 2] = BED + .010 * abs(d) / HALF; bed.n[i * 3] = bed.n[i * 3 + 1] = 0; bed.n[i * 3 + 2] = 1; bed.a[i] = abs(d) > HALF * .8 ? .34 : .72; }
        return { color: heaps[0], rim: heaps[1], [mudHex]: bed };
      };
      pool.model('canals ' + (ruin ? 'broken ' : '') + name, parts(make(1)), parts(make(0)));
    });
    workshop.cut.set('canals water ' + name, () => { const c = sheet(shape, ring); pool.model('canals water ' + name, c.geo()); pour(pool, 'canals water ' + name, RUN, 2); });
  }
  // a field: earth heaped in the pond, and three things that can stand on it
  workshop.cut.set('canals soil', () => {
    const f = (rings, seg) => { const c = new Cut(), R = .172, H = (x, y) => { const r = hypot(x, y) / R; return .078 * sqrt(max(0, 1 - r ** 7)) + .011 * cos(y * TAU / .058) * clamp((1 - r) * 5) + .004 * sin(x * 61 + y * 23) * sin(x * 37 - y * 71); }; for (let i = 0; i <= rings; i++) for (let s = 0; s <= seg; s++) { const q = R * (i / rings) ** .8, x = q * cos(s / seg * TAU), y = q * sin(s / seg * TAU), e = .003, u = i === rings ? 3 : (H(x + e, y) - H(x - e, y)) / (2 * e), v = (H(x, y + e) - H(x, y - e)) / (2 * e), nx = i === rings ? cos(s / seg * TAU) : -u, ny = i === rings ? sin(s / seg * TAU) : -v, nz = i === rings ? .3 : 1, l = hypot(nx, ny, nz); c.v(x, y, H(x, y), nx / l, ny / l, nz / l, i === rings ? .35 : .72 + .28 * cos(y * TAU / .058)); }
      for (let i = 0; i < rings; i++) for (let s = 0; s < seg; s++) { const k = i * (seg + 1) + s; c.quad(k, k + seg + 1, k + seg + 2, k + 1); } return c.geo(); }; pool.model('canals soil', f(14, 44), f(4, 16)); });
  workshop.cut.set('canals palm', () => {
    const make = fine => {
      seed = 5; const trunk = new Cut(), leaf = new Cut(), fruit = new Cut(), n = fine ? 13 : 5, prof = []; for (let i = 0; i < n; i++) { const t = i / n, r = lerp(.040, .026, t); prof.push([r * 1.18, .40 * t + .002, .62], [r * .90, .40 * (t + .82 / n), .9]); } prof.push([.030, .405, .8], [.012, .425, .8]); trunk.add(lathe(prof, fine ? 9 : 6)); for (let i = 0; i < trunk.a.length; i++) trunk.p[i * 3] += .05 * (trunk.p[i * 3 + 2] / .4) ** 2;
      const N = fine ? 15 : 8; for (let i = 0; i < N; i++) { const inner = i % 3 === 0; blade(leaf, at(.05, 0, .405, i / N * TAU + jit(.16), 1, 0, inner ? -.5 : -.02 + jit(.1)), (inner ? .20 : .30) * (1 + jit(.12)), inner ? .10 : .15, t => .052 * sin(PI * (.10 + .86 * t)) ** .7, fine ? 14 : 4, .38, fine ? .42 : 0); }
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + .5; for (let j = 0; j < (fine ? 7 : 1); j++) fruit.add(lathe([[.002, -.014], [fine ? .012 : .024, 0], [.002, .014]], 6), at(.05 + cos(a) * .055 + jit(.012), sin(a) * .055 + jit(.012), .372 - j * .009)); }
      return { color: leaf, rim: fruit, [stemHex]: trunk };
    }; pool.model('canals palm', parts(make(1)), parts(make(0)));
  });
  const stalks = (name, count, tall, ears) => workshop.cut.set('canals ' + name, () => {
    const make = fine => {
      seed = 21; const green = new Cut(), ear = new Cut(); for (let i = 0; i < count; i += fine ? 1 : 2) {
        const rows = [3, 5, 5, 5, 3], a = i * 2.4; let q = i, e = 0; while (q >= rows[e]) q -= rows[e++]; const y = (e - 2) * .058 + jit(.006), x = (q - (rows[e] - 1) / 2) * .052 + jit(.014), r = hypot(x, y), h = tall * (1 + jit(.16)), tilt = .16 * r / .115 + jit(.05), m = at(x, y, 0, a, 1, 0, tilt); const s = lathe([[.0085, 0, .5], [.006, h * .6, .9], [.005, h, 1]], fine ? 5 : 3); green.add(s, m);
        if (ears) { ear.add(lathe(fine ? [[.003, 0, .6], [.019, .018], [.014, .030, .7], [.021, .042], [.015, .056, .7], [.020, .070], [.013, .084, .7], [.015, .098], [.002, .140]] : [[.004, 0], [.021, .05], [.002, .13]], fine ? 6 : 4), m.clone().multiply(at(0, 0, h - .01))); if (fine) for (let j = 0; j < 2; j++) blade(green, m.clone().multiply(at(0, 0, h * .15, jit(3))), .10, .10, t => .011 * (1 - t * t), 5); }
      } return { color: green, rim: ear };
    }; pool.model('canals ' + name, parts(make(1)), parts(make(0)));
  }); stalks('barley', 21, .22, true); stalks('stubble', 21, .072, false);
  // the spring: a jar that never empties, on a step in the pond
  workshop.cut.set('canals jar', () => {
    const make = fine => { const seg = fine ? 40 : 14, jar = lathe([[.034, .09, .5], [.050, .10, .6], [.076, .15, .85], [.084, .195, 1], [.074, .240, 1], [.044, .275, .9], [.036, .30, .85], [.041, .322, 1], [.054, .336, 1], [.052, .343, 1], [.040, .338, .8], [.032, .322, .4], [.002, .318, .3]], seg), step = lathe([[.118, 0, .4], [.118, .070, .8], [.112, .078, 1], [.086, .080, .8], [.084, .092, .9], [.078, .097, 1], [.002, .098, .7]], seg), band = lathe([[.0800, .165], [.0850, .170], [.0862, .184], [.0850, .197], [.0815, .202]], seg); return { color: jar, rim: step, [M.lapis]: band }; };
    pool.model('canals jar', parts(make(1)), parts(make(0)));
  });
  workshop.cut.set('canals fall', () => { const c = new Cut(); for (let q = 0; q < 4; q++) { let was; for (let i = 0; i <= 9; i++) { const t = i / 9, r = .048 + .085 * t, z = .343 + .035 * t - .300 * t * t, now = [-1, 0, 1].map(k => { const [x, y] = turned(r, k * (.013 + .012 * t), q), A = PI / 4, X = x * cos(A) - y * sin(A), Y = x * sin(A) + y * cos(A); return c.v(X, Y, z, .5 / 8, t * .3, k * HALF * .5); }); if (was) { c.quad(was[0], now[0], now[1], was[1]); c.quad(was[1], now[1], now[2], was[2]); } was = now; } } pool.model('canals fall', c.geo()); pour(pool, 'canals fall', RUN, 2.2); });
  // clay nails, driven into the corners of what is to stay
  workshop.cut.set('canals nails', () => { const h = [], k = []; const head = new Cut(), eye = new Cut(); for (const x of [-.404, .404]) for (const y of [-.404, .404]) { head.add(lathe([[.060, 0, .4], [.060, .020, .9], [.054, .030], [.040, .034, .8]], 18), at(x, y)); eye.add(lathe([[.041, .030, .6], [.036, .042], [.020, .050], [.002, .052]], 18), at(x, y)); } pool.model('canals nails', { color: head.geo(), rim: eye.geo() }); });
}

/* ---------- islands and bridges ----------
   Heights are from the water up. What ends in ~ is the same upside down: it hangs under the water and is what one sees in it. */
/** Through points in space given by a grid: rows along, each with the same number of points. Normals from the shape itself. */
const twice = (pool, name, make) => { let done; for (const under of [0, 1]) workshop.cut.set(name + (under ? '~' : ''), () => { const c = done ??= make(1), l = make(0), f = o => (under ? Object.fromEntries(Object.entries(o).map(([k, q]) => [k, q.mirror(under)])) : o); pool.model(name + (under ? '~' : ''), parts(f(c)), parts(f(l))); }); };
/** A stone between x0 and x1 that follows a floor and a top, y around q, w half as wide; its upper edges are rubbed round. low: it is seen from below too. */
function beam(c, x0, x1, q, w, floor, top, e, n, low = 0) {
  const rows = [[x0, -1], [x0 + e, 0]]; for (let i = 1; i < n; i++) rows.push([lerp(x0, x1, i / n), 0]); rows.push([x1 - e, 0], [x1, 1]); let was = null; const up = jit(e * .5);
  for (const [x, end] of rows) {
    const k = end ? e * .7 : 0, z0 = floor(x), z1 = max(z0 + e * 2, top(x) + up), sec = [[-w + k, z0, -1, 0, .5], [-w + k, z1 - e - k, -.93, .36, .95], [-w + e + k, z1 - k, -.3, .95, 1], [w - e - k, z1 - k, .3, .95, 1], [w - k, z1 - e - k, .93, .36, .95], [w - k, z0, 1, 0, .5]]; if (low) sec.push([w - k, z0, 0, -1, .45], [-w + k, z0, 0, -1, .45]);
    const now = sec.map(([y, z, h, u, ao]) => { const X = end * .85, l = hypot(h, u, X); return c.v(x, q + y, z, X / l, h / l, u / l, ao * (end ? .62 : 1)); });
    if (was) { for (let i = 0; i < 5; i++) c.quad(was[i], now[i], now[i + 1], was[i + 1]); if (low) c.quad(was[6], now[6], now[7], was[7]); } was = now;
  }
}
/** A bridge of so many units from shore to shore: humpbacked, on arches, in slices that can be laid one after another. */
function bridge(len, fine) {
  const L = len / 1000, half = L / 2, n = Math.round(len / 24), arches = max(1, Math.round(len / 104)), pier = .013, a = (L - (arches - 1) * pier) / arches, hump = min(.017, L * .075), W = .0172, deck = x => .034 + hump * cos(PI * x / L), D = [], out = Array.from({ length: n }, () => ({ color: new Cut(), rim: new Cut() })); seed = 31 + len;
  const mid = k => -half + a / 2 + k * (a + pier), rise = k => min(a * .44, deck(mid(k)) - .0125) - .003, near = x => clamp(Math.round((x + half - a / 2) / (a + pier)), 0, arches - 1);
  const under = x => { const k = near(x), u = (x - mid(k)) / (a / 2); return abs(u) >= 1 ? 0 : .003 + rise(k) * sqrt(1 - u * u); };
  const slice = x => out[clamp(floor((x + half) / L * n), 0, n - 1)];
  for (let i = 0; i < n; i++) {
    const x0 = -half + i / n * L, x1 = x0 + L / n, o = out[i], g = .0004, q = fine ? 7 : 2; beam(o.color, x0 + g, x1 - g, 0, W - .001, under, x => deck(x) - .002, .0008, q, 1);
    if (fine) for (let j = 0; j < 2; j++) { const u = lerp(x0, x1, j / 2), w = lerp(x0, x1, (j + 1) / 2); for (const y of j ? [-.0066, .0066] : [-.0088, 0, .0088]) beam(o.color, u + g, w - g, y, j ? .0062 : .0041, x => deck(x) - .003, x => deck(x) + .0004, .0009, 1); }
    for (const y of [-1, 1]) { beam(o.rim, x0 + g, x1 - g, y * (W + .0004), .0026, x => deck(x) - .0045, x => deck(x) + .0068, .0011, fine ? 2 : 1, 1); }
  }
  if (fine) for (let k = 0; k < arches; k++) {      // the ring of wedge stones round every arch
    const m = max(5, Math.round(a / .0105)) | 1, R = a / 2, H = rise(k), T = .0062;
    for (let j = 0; j < m; j++) {
      const A = PI - (j + .035) / m * PI, B = PI - (j + .965) / m * PI, key = j === m >> 1 ? 1.35 : 1, P = [[A, 0], [A, T * key], [B, T * key], [B, 0]].map(([t, r]) => { const nx = cos(t) * H, nz = sin(t) * R, l = hypot(nx, nz) || 1; return [mid(k) + cos(t) * R + nx / l * r, .003 + sin(t) * H + nz / l * r]; }), c = slice((P[0][0] + P[2][0]) / 2).rim;
      for (const y of [-1, 1]) { const Y = y * (W + .0011 * key), I = y * (W - .003), f = P.map(([x, z]) => { const cx = (P[0][0] + P[2][0]) / 2, cz = (P[0][1] + P[2][1]) / 2, dx = x - cx, dz = z - cz, l = hypot(dx, dz) * 2.2; return c.v(cx + dx * .97, Y, cz + dz * .97, dx / l, y * .88, dz / l); }); if (y < 0) c.quad(f[3], f[2], f[1], f[0]); else c.quad(f[0], f[1], f[2], f[3]); for (let e = 0; e < 4; e++) { const [p, q] = [P[e], P[(e + 1) % 4]], nx = -(q[1] - p[1]), nz = q[0] - p[0], l = hypot(nx, nz) || 1, v = [[p, Y], [q, Y], [q, I], [p, I]].map(([s, yy]) => c.v(s[0], yy, s[1], nx / l, 0, nz / l, .7)); if (y < 0) c.quad(v[0], v[1], v[2], v[3]); else c.quad(v[3], v[2], v[1], v[0]); } }
    }
  }
  for (let k = 0; k + 1 < arches; k++) { const x = mid(k) + a / 2 + pier / 2, c = slice(x).rim, w = pier / 2 + .0022, top = deck(x) * .56; for (const y of [-1, 1]) { const o = new Cut(), p = [[-w, 0], [0, .0115], [w, 0]]; let was; for (const [X, Y] of p) { const now = [[0, .55], [top * .8, .9], [top, 1]].map(([z, ao], i) => { const s = i === 2 ? .55 : 1; return o.v(x + X * s, y * (W - .001 + Y * s), z, X / w * .8, y * .6, i ? .3 : 0, ao); }); if (was) for (let i = 0; i < 2; i++) (y < 0 ? o.quad(was[i], now[i], now[i + 1], was[i + 1]) : o.quad(now[i], was[i], was[i + 1], now[i + 1])); was = now; } const t = o.v(x, y * (W - .002), top + .005, 0, y * .5, .86); for (const [i, j] of [[2, 5], [5, 8]]) y < 0 ? o.tri(i, j, t) : o.tri(j, i, t); c.add(o); } }
  for (const x of [-half + .004, half - .004]) for (const y of [-1, 1]) { const c = slice(x).rim; beam(c, x - .0045, x + .0045, y * (W + .0004), .0045, () => deck(x) - .006, () => deck(x) + .0125, .0016, 1, 1); }      // posts at both ends
  return out;
}
const square = (h, r) => [[-h + r, h, h - r, h], [h - r, h - r, r, PI / 2, 0], [h, h - r, h, -h + r], [h - r, -h + r, r, 0, -PI / 2], [h - r, -h, -h + r, -h], [-h + r, -h + r, r, -PI / 2, -PI], [-h, -h + r, -h, h - r], [-h + r, h - r, r, PI, PI / 2]];
const blunt = (t, p) => (abs(cos(t)) ** p + abs(sin(t)) ** p) ** (-1 / p);
/** A rough stone, a little flat. */
const boulder = (r, seg) => { const p = [rnd() * 6, rnd() * 6, rnd() * 6]; return lathe([[r * .9, -r * .5, .4], [r, 0, .6], [r * .92, r * .34, .85], [r * .6, r * .6, 1], [.001, r * .7, 1]], seg, (t, z) => 1 + .17 * sin(t * 2 + p[0]) + .13 * sin(t * 3 + p[1] + z / r * 2) + .09 * abs(sin(t * 2.5 + p[2] + z / r))); };
function islands(pool) {
  for (let v = 0; v < 3; v++) twice(pool, 'bridges isle ' + v, fine => {
    seed = 90 + v * 17; const wall = new Cut(), cope = new Cut(), rock = new Cut(), p = [rnd() * 6, rnd() * 6], seg = fine ? 72 : 20;
    rock.add(lathe([[.640, -.06, .3], [.600, .0, .5], [.585, .035, .8], [.565, .055, .95], [.52, .065, .7]], seg, (t, z) => blunt(t, 7) * (1 + (.030 * sin(t * 3 + p[0]) + .020 * sin(t * 7 + p[1]) + .012 * sin(t * 13)) * clamp(1 - z * 6))));
    for (let i = 0; i < (fine ? 22 : 8); i++) { const t = i / (fine ? 22 : 8) * TAU + jit(.13), r = .585 * blunt(t, 7) + jit(.02), s = .030 + rnd() * .042; rock.add(boulder(s, fine ? 11 : 6), at(cos(t) * r, sin(t) * r, .015 + jit(.01), jit(3))); }
    row([wall, wall], square(.492, .05), .052, .03, .19, .17, fine, .007); row([wall, cope], square(.484, .045), .046, .18, .30, .15, fine, .006); row([cope, cope], square(.482, .045), .054, .285, .345, .20, fine, .005);
    
    for (let d = 0; d < 4; d++) for (const [far, high] of [[.600, .10], [.572, .20]]) { const [x0, y0] = turned(.50, 0, d), [x1, y1] = turned(far, 0, d); kerb(d & 1 ? cope : wall, trail([[x0, y0, x1, y1]]), 0, far - .5, .17, 0, high, .012, fine); }      // landings
    return { color: wall, rim: cope, [rockHex]: rock };
  });
  workshop.cut.set('bridges reeds', () => {
    const make = fine => { seed = 44; const leaf = new Cut(), head = new Cut(); for (let j = 0; j < 3; j++) { const [cx, cy] = [[.600, .47], [.655, .36], [.50, .625]][j]; for (let i = 0; i < (fine ? 9 : 4); i++) blade(leaf, at(cx + jit(.03), cy + jit(.03), 0, jit(3.1), 1, 0, -.75 + jit(.35)), .10 + rnd() * .10, .22 + rnd() * .10, t => .0135 * (1 - t) ** .6, fine ? 6 : 3, .3); for (let i = 0; i < 3; i++) { const m = at(cx + jit(.03), cy + jit(.03), 0, 0, 1, jit(.12), jit(.12)), h = .30 + rnd() * .14; leaf.add(lathe([[.006, 0, .5], [.004, h]], 4), m); head.add(lathe([[.004, h - .01, .6], [.015, h + .005], [.015, h + .07], [.004, h + .08], [.002, h + .11]], fine ? 7 : 4), m); } } return { color: leaf, rim: head }; };
    pool.model('bridges reeds', parts(make(1)), parts(make(0)));
  });
  workshop.cut.set('bridges quay', () => {
    const make = fine => { seed = 71; const a = new Cut(), b = new Cut(); for (const [h, w, z0, z1, l] of [[.4665, .0140, 0, .032, .085], [.4672, .0130, .030, .062, .070], [.4668, .0145, .060, .088, .095]]) row(z1 > .08 ? [b, b] : [a, a], square(h, .03), w, z0, z1, l, fine, .0022); return { color: a, rim: b }; };
    pool.model('bridges quay', parts(make(1)), parts(make(0)));
  });
  workshop.cut.set('bridges sea', () => { const c = new Cut(), h = .468; [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([x, y]) => c.v(x, y, 0, 0, 0, 1)); c.quad(0, 1, 2, 3); pool.model('bridges sea', c.geo()); pour(pool, 'bridges sea', SEA, 2); });
  workshop.cut.set('bridges deep', () => { const c = new Cut(), h = .468; [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([x, y]) => c.v(x, y, 0, 0, 0, 1)); c.quad(0, 1, 2, 3); pool.model('bridges deep', c.geo()); pour(pool, 'bridges deep', ABYSS, 1); });
  workshop.cut.set('bridges shoal', () => { const c = new Cut(), n = 72; for (let i = 0; i <= n; i++) { const t = i / n * TAU, b = blunt(t, 7); for (const [r, d] of [[.545, 0], [.60, .12], [.68, .5], [.84, 1]]) c.v(cos(t) * b * r, sin(t) * b * r, 0, d, b * r, t); } for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c.quad(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4); pool.model('bridges shoal', c.geo()); pour(pool, 'bridges shoal', SHOAL, 2.5); });
  workshop.cut.set('bridges float', () => pool.model('bridges float', lathe([[.0052, 0, .6], [.0064, .002], [.0058, .0048], [.0034, .0068], [.0002, .0074]], 14).geo()));
  workshop.cut.set('bridges ring', () => pool.model('bridges ring', lathe([[.375, 0], [.372, .022], [.385, .034], [.402, .022], [.405, 0]], 56).geo()));
  workshop.cut.set('bridges dais', () => { const f = seg => { const d = lathe([[.352, 0, .4], [.352, .020, .9], [.340, .030, .8], [.322, .034, .55], [.312, .052, .9], [.300, .066, 1], [.285, .070, 1], [.001, .070, 1]], seg), r = lathe([[.366, 0, .5], [.366, .014], [.358, .024], [.340, .030], [.330, .026, .6]], seg); return { color: d.geo(), rim: r.geo() }; }; pool.model('bridges dais', f(64), f(20)); });
  workshop.cut.set('bridges lamp', () => { const f = seg => ({ color: lathe([[.016, .055, .5], [.034, .066, .7], [.062, .088, .9], [.074, .112, 1], [.072, .120, 1], [.062, .114, .8], [.040, .098, .4], [.001, .092, .3]], seg).geo(), rim: lathe([[.052, 0, .5], [.052, .018, .9], [.040, .030, .8], [.022, .040, .7], [.018, .058, .7]], seg).geo() }); pool.model('bridges lamp', f(26), f(9)); });
  // a bridge is cut when somebody first builds one of its length; these are all there can be (sea() in bridges.js)
  const lens = new Set(); for (let n = 2; n < 8; n++) for (let k = 1; k < n; k++) { const p = 896 / n; lens.add(Math.round(k * p - min(172, p * .828))); }
  for (const len of lens) {
    if (len < 40) continue;
    let whole; const get = () => (whole ??= [bridge(len, 1), bridge(len, 0)]), n = Math.round(len / 24), name = 'bridges span ' + len, one = (o, k) => o.reduce((c, q) => c.add(q[k]), new Cut());
    for (const under of [0, 1]) { const f = (o, c) => (under ? c.mirror(.06) : c), m = under ? '~' : ''; workshop.cut.set(name + m, () => { const [hi, lo] = get().map(o => ({ color: f(o, one(o, 'color')), rim: f(o, one(o, 'rim')) })); pool.model(name + m, parts(hi), parts(lo)); }); for (let i = 0; i < n; i++) workshop.cut.set(`${name}/${i}${m}`, () => { const [hi, lo] = get().map(o => ({ color: f(o, o[i].color), rim: f(o, o[i].rim) })); pool.model(`${name}/${i}${m}`, parts(hi), parts(lo)); }); }
  }
}

export function sculpt(pool) { channels(pool); islands(pool); }
