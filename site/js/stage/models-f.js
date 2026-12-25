// Sculptor F: channels laid in stone and what grows at their ends, islands and the bridges between them, and water for both.
// Everything is laid stone by stone when it is first asked for. Units: 1 = one cell, z up, front is -y.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';
import { workshop } from './place.js';
import { LIT, ROOM } from './light.js';
import { WINDOW } from './window.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt, PI, asin, floor, round, ceil } = Math;
let seed = 7; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296, jit = a => (rnd() - .5) * 2 * a;

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** raw: its normals carry numbers for a paint and stay as they are. */
  add(o, m = new THREE.Matrix4(), raw = 0) {
    const k = this.a.length, v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.a.length; i++) { v.fromArray(o.p, i * 3).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(o.n, i * 3); if (!raw) v.applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i]); }
    for (const i of o.i) this.i.push(i + k); return this;
  }
  /** What still water shows of it: the same, upside down. */
  mirror() { for (let i = 2; i < this.p.length; i += 3) { this.p[i] *= -1; this.n[i] *= -1; } for (let i = 0; i < this.i.length; i += 3) [this.i[i], this.i[i + 1]] = [this.i[i + 1], this.i[i]]; return this; }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['ao', this.a, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
const at = (x = 0, y = 0, z = 0, rz = 0, rx = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')).setPosition(x, y, z);
/** A net of n by m meshes; f(i / n, j / m, i, j) tells place, normal and shade of a knot. Seen from where j runs right and i runs up. */
function weave(n, m, f) {
  const c = new Cut(); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) c.v(...f(i / n, j / m, i, j));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; c.quad(k, k + 1, k + m + 2, k + m + 1); } return c;
}
/** Through a profile of [r, z, ao], round and round, smooth. lobe(angle, z) stretches it. */
const lathe = (prof, seg, lobe = () => 1) => weave(prof.length - 1, seg, (_, u, i) => { const [r, z, ao = 1] = prof[i], [r0, z0] = prof[max(0, i - 1)], [r1, z1] = prof[min(prof.length - 1, i + 1)], h = z1 - z0, w = r0 - r1, l = hypot(h, w) || 1, t = u * TAU, q = r * lobe(t, z); return [q * cos(t), q * sin(t), z, h / l * cos(t), h / l * sin(t), w / l, ao]; });
/** A blade that bends over: from the foot out along +x and up, w(t) half its width. Seen from both sides. */
const blade = (c, m, reach, rise, w, n, saw = 1) => { for (const s of [1, -1]) c.add(weave(n, 2, (t, _, i, j) => { const q = (1 - j) * s * w(t) * (i % 2 ? saw : 1), dx = reach * (1 - .24 * t), dz = rise * (1.9 - 3.8 * t) - reach * .9 * t * t, l = hypot(dx, dz); return [reach * (t - .12 * t * t) + (j !== 1 && saw < 1 && i % 2 ? .05 * reach : 0), q, rise * 1.9 * (t - t * t) - reach * .3 * t ** 3 - .3 * abs(q) - (s > 0 ? 0 : .001), -s * dz / l, (1 - j) * s * .45, s * dx / l, (.55 + .45 * t) * (s > 0 ? 1 : .5)]; }), m); };
/** A way along the ground made of lines [x0, y0, x1, y1] and arcs [x, y, r, from, to]: how long it is, and where one is after s. */
function trail(parts) {
  const P = parts.map(([a, b, c, d, e]) => (e === undefined ? { l: hypot(c - a, d - b), f(t) { const u = (c - a) / this.l, v = (d - b) / this.l; return [a + u * t, b + v * t, u, v]; } } : { l: abs(e - d) * c, f(t) { const g = e > d ? 1 : -1, q = d + g * t / c; return [a + c * cos(q), b + c * sin(q), -g * sin(q), g * cos(q)]; } }));
  return { L: P.reduce((a, p) => a + p.l, 0), f(s) { for (const p of P) { if (s <= p.l || p === P[P.length - 1]) return p.f(clamp(s, 0, p.l)); s -= p.l; } } };
}
/** One dressed stone from a to b along a way: w half its width, from z0 up to z1 (or the height there), its edges rubbed round. low: it is seen from below too. */
function kerb(c, way, a, b, w, z0, z1, e = .012, step = .055, low = 0) {
  const n = max(1, ceil((b - a) / step - .01)), F = f => (f.call ? f : () => f), foot = F(z0), top = F(z1), side = jit(min(.005, w * .12)), up = jit(e * .4), tip = jit(.04), S = [a, a + e, ...Array.from({ length: n - 1 }, (_, i) => lerp(a, b, (i + 1) / n)), b - e, b];
  c.add(weave(S.length - 1, low ? 7 : 5, (_, __, i, j) => {
    const s = S[i], end = !i ? -1 : i === S.length - 1 ? 1 : 0, [x, y, u, v] = way.f(s), k = end ? e * .8 : 0, z = foot(s), t = max(z + e * 2, top(s) + up + tip * (s - (a + b) / 2)), g = end ? .45 : 1;
    let [q, Z, h, r, ao] = [[-w + k, z, -1, 0, .34], [-w + k, t - e - k, -.93, .36, .95], [-w + e + k, t - k, -.3, .95, 1], [w - e - k, t - k, .3, .95, 1], [w - k, t - e - k, .93, .36, .95], [w - k, z, 1, 0, .34], [w - k, z, 0, -1, .45], [-w + k, z, 0, -1, .45]][j]; q += side;
    return [x + v * q, y - u * q, Z, v * h * g + u * end * .85, -u * h * g + v * end * .85, r * g, ao * (end ? .62 : 1)];
  }));
}
/** A row of such stones, no two alike; every third or so goes to the second heap. ruin: how many have sunk. */
function row(heaps, parts, w, z0, z1, long, fine = 1, gap = .006, ruin = 0) {
  const way = trail(parts), n = max(1, round(way.L / (fine ? long : long * 1.8))), k = Array.from({ length: n }, () => 1 + jit(.28)), all = k.reduce((a, b) => a + b, 0); let s = 0;
  for (const q of k) { const l = q / all * way.L, c = heaps[rnd() < .3 ? 1 : 0], o = new Cut(), sunk = rnd() < ruin; kerb(o, way, s + gap / 2, s + l - gap / 2, w, z0, sunk ? z1 * (.25 + rnd() * .5) : z1, min(.012, w * .4), fine ? .055 : .16); c.add(o, sunk ? at(jit(.016), jit(.016)) : undefined); s += l; }
}
const parts = o => Object.fromEntries(Object.entries(o instanceof Cut ? { color: o } : o).filter(([, c]) => c.i.length).map(([k, c]) => [k, c.geo()]));
let P; /** Cut it when it is asked for. make(1), and make(0) for afar if two; frag: a paint of its own. */
const cut = (name, make, two = 1, frag, order) => workshop.cut.set(name, () => { P.model(name, parts(make(1)), two ? parts(make(0)) : null); if (frag) pour(P, name, frag, order); });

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
  float rr = length(w.xy - uPool.xy), pool = mix(1., uHall.z, smoothstep(uPool.z * uHall.x, uPool.w * uHall.y, rr)) * mix(.42, 1., smoothstep(-1., -.02, w.z)); float th = ign(gl_FragCoord.xy) * 6.2831853; sh = .5 * crisp(w, vN, th, 2.2) + .5 * crisp(w, vN, th + 2.1, 5.); return uKeyC * pool * windows(w, vFx.w);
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
  vec3 up = above(reflect(-V, n), .26), o = up * (F * 2.0 + .010) * uAmb * mix(.35, 1., ao);
  float g = max(0., dot(reflect(-V, n), uRoom[3])); o += uRoom[2] * (.55 * pow(g, 1400.) + .10 * pow(g, 260.) + .018 * pow(g, 40.)) * mix(.4, 1., sh);
  o += vec3(.0045, .031, .039) * (key * max(dot(n, uKey), 0.) * .3183 * sh * 1.2 + uRoom[9] * 1.2 * uAmb * ao) + key * sh * (pow(max(dot(n, normalize(uKey + V)), 0.), 900.) * 2.4 + pow(max(dot(n, normalize(uKey + V)), 0.), 120.) * .05);
  gl_FragColor = vec4(far(o), k * clamp(.30 + F * 1.2 + .18 * gust, 0., .93)); }`;
/** The dark under it: no floor to be seen. */
const ABYSS = `${WET} void main(){ float k = seen(); if (k < .01) discard; float sh; vec3 key = lamp(vW, vN, sh); gl_FragColor = vec4(far(vec3(.0012, .0105, .0135) * (key * .3 * (.3 + .7 * sh) + .5 * uAmb)), k); }`;
/** Where the ground comes up around an island, and the ring of small waves that runs along it. vD.x: 0 at the stone, 1 where it is deep. */
const SHOAL = `${WET} void main(){
  float k = seen(), d = vD.x; if (k < .01) discard; float t = uTime; vec4 a = n0(vec3(vQ * 1.1 + t * .013, vD.y * .3 + t * .02)), b = n0(vec3(vQ * 3.1 - t * .021, .5 + t * .03)); float sh; vec3 key = lamp(vW, vN, sh), light = key * max(dot(vN, uKey), 0.) * .3183 * (.12 + .88 * sh) + uRoom[9] * uAmb;
  float e = d + a.w * .16, wash = smoothstep(.035, .0, abs(e - .17 - .07 * sin(t * .7 + a.w * 5. + vD.z * 9.)) - .012) * smoothstep(-.35, .35, b.w), lip = smoothstep(.09, .0, d);
  vec3 o = mix(vec3(.04, .15, .13), vec3(.006, .045, .055), smoothstep(0., .8, d)) * light * (1. + .5 * b.w) + vec3(.55, .66, .60) * light * (wash * .5 + lip * .42);
  gl_FragColor = vec4(far(o), k * clamp((1. - smoothstep(.12, 1., e)) * .62 + wash * .4 + lip * .4, 0., .9)); }`;
/** Give a model one of these paints. It has every number the stone has: clock, eye, lamp, shadows, window. */
function pour(pool, name, frag, order) {
  const m = new THREE.ShaderMaterial({ vertexShader: FLOAT, fragmentShader: frag, uniforms: pool.mat.uniforms, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const low = () => { const on = !!pool.mat.defines?.LOW; if (!!m.defines?.LOW === on) return; m.defines = on ? { LOW: 1 } : {}; m.needsUpdate = true; }; low();      // a slow machine has no shade in the corners to ask for (post.js)
  for (const p of pool.models.get(name)) for (const b of [p.hi, p.lo]) if (b && !b.mesh) { pool.alone(b, m, order); b.mesh.onBeforeRender = low; }
}

/* ---------- channels ----------
   The same measures as in canals.js: half a channel, the outer edge of its bank, the bend, where a plot ends, the pond. */
const HALF = .118, BANK = .186, BEND = .33, OUT = .512, POND = .198, RIM = .268, HIGH = .108, W = (HALF + BANK) / 2, O = OUT - .004;
const rockHex = mix(mix(M.slate, M.jasper, .3), M.bitumen, .52), mudHex = mix(M.jasper, M.bitumen, .62), stemHex = mix(M.jasper, M.bitumen, .40);
const ARMS = { end: [0], straight: [0, 2], bend: [0, 1], tee: [0, 1, 2] }, turned = (x, y, d) => [[x, y], [y, -x], [-x, -y], [-y, x]][d];      // 0 right, 1 down, 2 left, 3 up
/** The banks of a channel: lines and arcs. */
function banks(shape) {
  if (shape === 'straight') return [[[-O, W, O, W]], [[-O, -W, O, -W]]];
  if (shape === 'bend') return [W, -W].map(q => [[O, q, BEND, q], [BEND, -BEND, BEND + q, PI / 2, PI], [-q, -BEND, -q, -O]]);
  const r = .05, c = W + r; return [[[-O, W, O, W]], [[O, -W, c, -W], [c, -c, r, PI / 2, PI], [W, -c, W, -O]], [[-O, -W, -c, -W], [-c, -c, r, PI / 2, 0], [-W, -c, -W, -O]]];
}
/** A round pond with an opening for every arm, and the banks that lead to it. */
function pond(arms) {
  const r = (POND + RIM) / 2, a = asin(W / r), x = r * cos(a), open = arms.map(d => -d * PI / 2).sort((p, q) => p - q);
  return [...arms.flatMap(d => [W, -W].map(q => [[...turned(O, q, d), ...turned(x + .01, q, d)]])), ...open.map((p, i) => [[0, 0, r, p + a + .06, (open[i + 1] ?? open[0] + TAU) - a - .06]])];
}
/** The sheet of water in a channel, arm by arm; ring: with a pond in the middle. Its normals say which arm, how far out, how far aside. */
function sheet(shape, ring) {
  const c = new Cut(), H = HALF * 1.07, strip = (arm, list) => c.add(weave(list.length - 1, 3, (_, __, i, j) => { const [x, y, nx, ny, d] = list[i], q = [1, .5, -.5, -1][j] * H; return [x + nx * q, y + ny * q, 0, (arm + .5) / 8, d, q]; }), undefined, 1), line = (d, r) => [...turned(r, 0, d), ...turned(0, 1, d), r];
  if (shape === 'bend' && !ring) for (const d of [0, 1]) { const g = 1 - 2 * d, arc = BEND * PI / 4, k = OUT / (arc + OUT - BEND); strip(d, [...Array.from({ length: 9 }, (_, i) => { const a = (3 - g * i / 8) * PI / 4, u = cos(a), v = sin(a); return [BEND + BEND * u, BEND * v - BEND, g * u, g * v, arc * i / 8 * k]; }), line(d, OUT)]); }
  else for (const d of ARMS[shape]) strip(d, [ring ? POND * .82 : d === 1 ? HALF : 0, .4, OUT].map(r => line(d, r)));
  if (ring) c.add(weave(1, 32, (t, u) => [cos(u * TAU) * POND * 1.05 * (1 - t), sin(u * TAU) * POND * 1.05 * (1 - t), .0004, 4.5 / 8, POND * (1 - t), 0]), undefined, 1); return c;
}
function channels() {
  for (const ring of [0, 1]) for (const shape in ARMS) {
    if (!ring && shape === 'end') continue; const name = shape + (ring ? ' pond' : '');
    for (const ruin of [0, .6]) cut('canals ' + (ruin ? 'broken ' : '') + name, fine => {
      seed = 11 + shape.length * 7 + ring; const heaps = [new Cut(), new Cut()], bed = sheet(shape, ring); for (const way of ring ? pond(ARMS[shape]) : banks(shape)) row(heaps, way, (BANK - HALF) / 2, 0, HIGH, .135, fine, ruin ? .014 : .006, ruin);
      if (ruin) for (let i = 0; i < 9; i++) { const l = .02 + rnd() * .03, o = new Cut(); kerb(o, trail([[0, 0, l * 1.6, 0]]), 0, l * 1.6, l * .55, 0, l, .006, 1); heaps[i & 1].add(o, at(jit(.36), jit(.36), 0, jit(3))); }
      for (let i = 0; i < bed.a.length; i++) { const d = abs(bed.n[i * 3 + 2]) / HALF; bed.p[i * 3 + 2] = .024 + .010 * d; bed.n.splice(i * 3, 3, 0, 0, 1); bed.a[i] = d > .8 ? .34 : .72; } return { color: heaps[0], rim: heaps[1], [mudHex]: bed };
    });
    cut('canals water ' + name, () => sheet(shape, ring), 0, RUN, 2);
  }
  // a field: ploughed earth in the pond, and three things that can stand on it
  cut('canals soil', fine => { const R = .172, K = TAU / .058, H = (x, y) => { const r = hypot(x, y) / R; return .078 * sqrt(max(0, 1 - r ** 7)) + .011 * cos(y * K) * clamp((1 - r) * 5) + .004 * sin(x * 61 + y * 23) * sin(x * 37 - y * 71); }; return new Cut().add(weave(fine ? 14 : 4, fine ? 44 : 16, (t, u, i) => { const q = R * (1 - t) ** .8, a = cos(u * TAU), b = sin(u * TAU), x = q * a, y = q * b, h = H(x, y); return i ? [x, y, h, (h - H(x + .003, y)) / .003, (h - H(x, y + .003)) / .003, 1, .72 + .28 * cos(y * K)] : [x, y, 0, a, b, .3, .35]; })); });
  cut('canals palm', fine => {
    seed = 5; const leaf = new Cut(), fruit = new Cut(), n = fine ? 13 : 5, prof = [], N = fine ? 15 : 8; for (let i = 0; i < n; i++) { const t = i / n, r = lerp(.040, .026, t); prof.push([r * 1.18, .40 * t + .002, .62], [r * .90, .40 * (t + .82 / n), .9]); }
    const trunk = lathe([...prof, [.030, .405, .8], [.012, .425, .8]], fine ? 9 : 6); for (let i = 0; i < trunk.p.length; i += 3) trunk.p[i] += .31 * trunk.p[i + 2] ** 2;
    for (let i = 0; i < N; i++) { const inner = i % 3 === 0; blade(leaf, at(.05, 0, .405, i / N * TAU + jit(.16), 0, inner ? -.5 : -.02 + jit(.1)), (inner ? .20 : .30) * (1 + jit(.12)), inner ? .10 : .15, t => .052 * sin(PI * (.10 + .86 * t)) ** .7, fine ? 14 : 4, fine ? .42 : 1); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < (fine ? 7 : 1); j++) { const a = i * 2.1 + .5; fruit.add(lathe([[.002, -.014], [fine ? .012 : .024, 0], [.002, .014]], 6), at(.05 + cos(a) * .055 + jit(.012), sin(a) * .055 + jit(.012), .372 - j * .009)); }
    return { color: leaf, rim: fruit, [stemHex]: trunk };
  });
  for (const [name, tall] of [['barley', .22], ['stubble', .072]]) cut('canals ' + name, fine => {
    seed = 21; const green = new Cut(), ear = new Cut(), ears = tall > .1; for (let e = -2; e < 3; e++) for (let q = e & 1 || !e ? 5 : 3; q--;) {      // in the rows of the plough
      if (!fine && q & 1) continue; const y = e * .058 + jit(.006), x = (q - (e & 1 || !e ? 2 : 1)) * .052 + jit(.014), h = tall * (1 + jit(.16)), m = at(x, y, 0, q * 2.4 + e, 0, 1.4 * hypot(x, y) + jit(.05)), up = (z, r = 0) => m.clone().multiply(at(0, 0, z, r)); green.add(lathe([[.0085, 0, .5], [.005, h]], fine ? 5 : 3), m); if (!ears) continue;
      ear.add(lathe(fine ? [[.003, 0, .6], [.019, .018], [.014, .032, .7], [.021, .048], [.014, .064, .7], [.018, .082], [.002, .140]] : [[.004, 0], [.021, .05], [.002, .13]], fine ? 6 : 4), up(h - .01)); if (fine) for (let j = 0; j < 2; j++) blade(green, up(h * .15, jit(3)), .10, .10, t => .011 * (1 - t * t), 4);
    } return { color: green, rim: ear };
  });
  // the spring: a jar that never empties, on a step in the pond
  cut('canals jar', fine => { const f = p => lathe(p, fine ? 40 : 14); return { color: f([[.034, .09, .5], [.050, .10, .6], [.076, .15, .85], [.084, .195], [.074, .240], [.044, .275, .9], [.036, .30, .85], [.041, .322], [.054, .336], [.052, .343], [.040, .338, .8], [.032, .322, .4], [.002, .318, .3]]), rim: f([[.118, 0, .4], [.118, .070, .8], [.112, .078], [.086, .080, .8], [.084, .092, .9], [.078, .097], [.002, .098, .7]]), [M.lapis]: f([[.0800, .165], [.0862, .176], [.0862, .190], [.0815, .202]]) }; });
  cut('canals fall', () => { const c = new Cut(); for (let q = 0; q < 4; q++) c.add(weave(9, 2, (t, _, __, j) => [.048 + .085 * t, (1 - j) * (.013 + .012 * t), .343 + .035 * t - .3 * t * t, .5 / 8, t * .3, (1 - j) * HALF * .5]), at(0, 0, 0, (q + .5) * PI / 2), 1); return c; }, 0, RUN, 2.2);
  cut('canals nails', () => { const head = new Cut(), eye = new Cut(); for (const x of [-.404, .404]) for (const y of [-.404, .404]) { head.add(lathe([[.060, 0, .4], [.060, .020, .9], [.054, .030], [.040, .034, .8]], 18), at(x, y)); eye.add(lathe([[.041, .030, .6], [.036, .042], [.020, .050], [.002, .052]], 18), at(x, y)); } return { color: head, rim: eye }; }, 0);
}

/* ---------- islands and bridges ----------
   Heights are from the water up. What ends in ~ is the same upside down: it hangs under the water and is what one sees in it. */
/** A bridge of so many units from shore to shore: humpbacked, on arches, in slices that can be laid one after another. */
function bridge(len, fine) {
  const L = len / 1000, half = L / 2, n = round(len / 24), arches = max(1, round(len / 104)), pier = .013, a = (L - (arches - 1) * pier) / arches, hump = min(.017, L * .075), B = .0172, deck = x => .034 + hump * cos(PI * x / L), out = Array.from({ length: n }, () => ({ color: new Cut(), rim: new Cut() })); seed = 31 + len;
  const mid = k => -half + a / 2 + k * (a + pier), rise = k => min(a * .44, deck(mid(k)) - .0125) - .003, slice = x => out[clamp(floor((x + half) / L * n), 0, n - 1)];
  const under = x => { const k = clamp(round((x + half - a / 2) / (a + pier)), 0, arches - 1), u = (x - mid(k)) / (a / 2); return abs(u) >= 1 ? 0 : .003 + rise(k) * sqrt(1 - u * u); };
  const stone = (c, x0, x1, y, w, foot, top, e, m = 1, low = 1) => kerb(c, trail([[-half, y, half, y]]), x0 + half, x1 + half, w, s => foot(s - half), s => top(s - half), e, (x1 - x0) / m, low), on = d => x => deck(x) + d;
  out.forEach(({ color, rim }, i) => {
    const X = k => -half + (i + k) / n * L, g = .0004; stone(color, X(0) + g, X(1) - g, 0, B - .001, under, on(-.002), .0008, fine ? 7 : 4);
    if (fine) for (let j = 0; j < 2; j++) for (const y of j ? [-.0066, .0066] : [-.0088, 0, .0088]) stone(color, X(j / 2) + g, X((j + 1) / 2) - g, y, j ? .0062 : .0041, on(-.003), on(.0004), .0009, 1, 0);
    for (const y of [-B, B]) { stone(rim, X(0) + g, X(1) - g, y, .0026, on(-.0045), on(.0068), .0011, fine ? 2 : 1); for (const [k, x] of [[0, .004], [n - 1, -.004]]) if (i === k) stone(rim, X(k && 1) + x - .0045, X(k && 1) + x + .0045, y, .0045, on(-.006), on(.0125), .0016); }      // and posts at both ends
  });
  for (let k = 0; k < arches; k++) {      // the ring of wedge stones round every arch, and round piers between them
    const m = max(5, round(a / .0105)) | 1, x = mid(k) + (a + pier) / 2, top = deck(x) * .56, r = pier / 2 + .0022; if (k + 1 < arches) for (const y of [-B, B]) slice(x).rim.add(lathe([[r * 1.3, 0, .55], [r * 1.2, top * .8, .9], [r * .6, top], [.0002, top + .001]], fine ? 10 : 5), at(x, y));
    if (fine) for (let j = 0; j < m; j++) for (const y of [-1, 1]) {
      const T = j === m >> 1 ? .0084 : .0062, Q = weave(1, 1, (u, v) => { const t = PI - (j + .04 + .92 * (y < 0 ? v : 1 - v)) / m * PI, X = cos(t), Z = sin(t), l = hypot(X * rise(k), Z * a / 2) || 1; return [mid(k) + X * a / 2 + X * rise(k) / l * T * u, y * (B + .0011 + .05 * (T - .0062)), .003 + Z * rise(k) + Z * a / 2 / l * T * u, X * (u - .5) * .7 + (v - .5) * y * -.5, y, Z * (u - .5) * .7]; }); slice(Q.p[0]).rim.add(Q);
    }
  }
  return out;
}
const square = (h, r) => [0, 1, 2, 3].flatMap(d => [[...turned(r - h, h, d), ...turned(h - r, h, d)], [...turned(h - r, h - r, d), r, PI / 2 * (1 - d), -PI / 2 * d]]), blunt = t => (abs(cos(t)) ** 7 + abs(sin(t)) ** 7) ** (-1 / 7);
/** A rough stone, a little flat. */
const boulder = (r, seg) => { const p = rnd() * 6, q = rnd() * 6; return lathe([[r * .9, -r * .5, .4], [r, 0, .6], [r * .92, r * .34, .85], [r * .6, r * .6], [.001, r * .7]], seg, (t, z) => 1 + .17 * sin(t * 2 + p) + .13 * sin(t * 3 + q + z / r * 2) + .09 * abs(sin(t * 2.5 + p + z / r))); };
function isle(v, fine) {
  seed = 90 + v * 17; const wall = new Cut(), cope = new Cut(), n = fine ? 20 : 8, p = v * 2.3;
  const rock = lathe([[.640, -.06, .3], [.600, .0, .5], [.585, .035, .8], [.565, .055, .95], [.52, .065, .7]], fine ? 64 : 20, (t, z) => blunt(t) * (1 + (.030 * sin(t * 3 + p) + .020 * sin(t * 7 + p) + .012 * sin(t * 13)) * clamp(1 - z * 6)));
  for (let i = 0; i < n; i++) { const t = i / n * TAU + jit(.13), r = .585 * blunt(t) + jit(.02); rock.add(boulder(.030 + rnd() * .042, fine ? 10 : 6), at(cos(t) * r, sin(t) * r, .015 + jit(.01), jit(3))); }
  row([wall, wall], square(.492, .05), .052, .03, .19, .17, fine, .007); row([wall, cope], square(.484, .045), .046, .18, .30, .15, fine); row([cope, cope], square(.482, .045), .054, .285, .345, .20, fine, .005);
  for (let d = 0; d < 4; d++) for (const [far, high] of [[.600, .10], [.572, .20]]) kerb(d & 1 ? cope : wall, trail([[...turned(.5, 0, d), ...turned(far, 0, d)]]), 0, far - .5, .17, 0, high);      // landings
  return { color: wall, rim: cope, [rockHex]: rock };
}
const under = o => { for (const k in o) o[k].mirror(); return o; };
function islands() {
  for (const v of [0, 1]) { cut('bridges isle ' + v, fine => isle(v, fine)); cut(`bridges isle ${v}~`, () => under(isle(v, 0)), 0); }
  cut('bridges reeds', fine => {
    seed = 44; const leaf = new Cut(), head = new Cut(); for (const [cx, cy] of [[.600, .47], [.655, .36], [.50, .625]]) {
      for (let i = 0; i < (fine ? 9 : 4); i++) blade(leaf, at(cx + jit(.03), cy + jit(.03), 0, jit(3.1), 0, -.75 + jit(.35)), .10 + rnd() * .10, .22 + rnd() * .10, t => .0135 * (1 - t) ** .6, fine ? 6 : 3);
      for (let i = 0; i < 3; i++) { const m = at(cx + jit(.03), cy + jit(.03), 0, 0, jit(.12), jit(.12)), h = .30 + rnd() * .14; leaf.add(lathe([[.006, 0, .5], [.004, h]], 4), m); head.add(lathe([[.004, h - .01, .6], [.015, h + .005], [.015, h + .07], [.004, h + .08], [.002, h + .11]], fine ? 7 : 4), m); }
    } return { color: leaf, rim: head };
  });
  cut('bridges quay', () => { seed = 71; const a = new Cut(), b = new Cut(); for (const [h, w, z0, z1, l, c] of [[.4665, .0140, 0, .032, .085, a], [.4672, .0130, .030, .062, .070, a], [.4668, .0145, .060, .088, .095, b]]) row([c, c], square(h, .03), w, z0, z1, l, 1, .0022); return { color: a, rim: b }; }, 0);
  const flat = () => weave(1, 1, (u, v) => [(v - .5) * .936, (u - .5) * .936, 0, 0, 0, 1]); cut('bridges deep', flat, 0, ABYSS, 1); cut('bridges sea', flat, 0, SEA, 2);
  cut('bridges shoal', () => weave(3, 72, (_, u, i) => { const t = u * TAU, [r, d] = [[.84, 1], [.68, .5], [.60, .12], [.545, 0]][i], b = blunt(t) * r; return [cos(t) * b, sin(t) * b, 0, d, b, t]; }), 0, SHOAL, 2.5);
  cut('bridges float', () => lathe([[.0052, 0, .6], [.0064, .002], [.0058, .0048], [.0034, .0068], [.0002, .0074]], 14), 0);
  cut('bridges ring', () => lathe([[.430, 0], [.428, .034], [.412, .052], [.384, .052], [.370, .034], [.372, 0]], 56), 0);
  cut('bridges dais', fine => { const f = p => lathe(p, fine ? 64 : 24); return { color: f([[.352, 0, .4], [.352, .020, .9], [.340, .030, .8], [.322, .034, .55], [.312, .052, .9], [.300, .066], [.285, .070], [.001, .070]]), rim: f([[.366, 0, .5], [.366, .014], [.358, .024], [.340, .030], [.330, .026, .6]]) }; });
  cut('bridges lamp', fine => { const f = p => lathe(p, fine ? 26 : 9); return { color: f([[.016, .055, .5], [.034, .066, .7], [.062, .088, .9], [.074, .112], [.072, .120], [.062, .114, .8], [.040, .098, .4], [.001, .092, .3]]), rim: f([[.052, 0, .5], [.052, .018, .9], [.040, .030, .8], [.022, .040, .7], [.018, .058, .7]]) }; });
  // a bridge is cut when somebody first builds one of its length; these are all there can be (sea() in bridges.js)
  for (let n = 2; n < 8; n++) for (let k = 2; k < n; k++) {
    const p = 896 / n, len = round(k * p - min(172, p * .828)), name = 'bridges span ' + len, got = [], get = f => (got[f] ??= bridge(len, f)); if (workshop.cut.has(name)) continue;
    const all = f => get(f).reduce((o, q) => ({ color: o.color.add(q.color), rim: o.rim.add(q.rim) }), { color: new Cut(), rim: new Cut() }), one = (i, f) => ({ color: new Cut().add(get(f)[i].color), rim: new Cut().add(get(f)[i].rim) });
    cut(name, all); cut(name + '~', () => under(all(0)), 0); for (let i = 0; i < round(len / 24); i++) { cut(`${name}/${i}`, f => one(i, f)); cut(`${name}/${i}~`, () => under(one(i, 0)), 0); }
  }
}

export function sculpt(pool) { P = pool; channels(); islands(); }
