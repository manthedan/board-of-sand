// What happens to stone when something happens: gold leaf, light in the mortar, cracks, powder.
// A handful of events at most are alive at a time; each lives in the space of its own board (unit square, z up),
// so it stays on that board while the labyrinth is scaled around it. stone.js pastes these three chunks in.
import * as THREE from 'three';

export const EVENTS = 5;
export const fxUniforms = {
  uEvN: { value: 0 }, uEvM: { value: Array.from({ length: EVENTS }, () => new THREE.Matrix4()) },
  uEvA: { value: Array.from({ length: EVENTS }, () => new THREE.Vector4()) }, uEvB: { value: Array.from({ length: EVENTS }, () => new THREE.Vector4()) },
  uHeap: { value: null },      // the sand that lies on the board being dealt: how much of it, and its colour (sand-grains.js)
};
export const WIN = 1, PULSE = 2, LOST = 3, POWDER = 4;

/* uEvA: x, y, front, kind.  uEvB: strength, then per kind
   WIN: how far behind the front the leaf lasts, front width, fade.  PULSE: half the cell, front width, height of the lowest tiles (below nought: a bare floor, with no mortar to fill).
   LOST: -, seed, -.  POWDER: how much is loose sand (uHeap) and how much old dust in the corners. */
export const FX_HEAD = /* glsl */`
#define EVENTS ${EVENTS}
uniform int uEvN; uniform mat4 uEvM[EVENTS]; uniform vec4 uEvA[EVENTS], uEvB[EVENTS]; uniform highp sampler3D uNoise; uniform sampler2D uHeap;
vec3 fxGlow = vec3(0.); float fxDim = 1.;
vec2 fxHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
/** Distance to the nearest border between cells of a scattered lattice. */
float fxCrack(vec2 x) { vec2 n = floor(x), f = fract(x); float a = 8., b = 8.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(float(i), float(j)), r = g + fxHash(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
/** Flakes of leaf: x, y the number of the flake a point lies in, z how far it is from the flake's torn edge. */
vec3 fxFlake(vec2 x) { vec2 n = floor(x), f = fract(x), id = vec2(0.); float a = 8., b = 8.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(float(i), float(j)), r = g + fxHash(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = n + g; } else if (d < b) b = d; } return vec3(fxHash(id + 31.7), sqrt(b) - sqrt(a)); }
float fxLeaf = 0.;
/** What events do to the rock under this pixel. w, n: where and which way it faces. al, ro, me, co, sl: albedo, roughness, metal, polish, slope, all changed in place. */
void fxStone(vec3 w, vec3 n0_, float fx, inout vec3 al, inout float ro, inout float me, inout float co, inout vec3 sl) {
  for (int i = 0; i < EVENTS; i++) {
    if (i >= uEvN) break;
    vec4 a = uEvA[i], b = uEvB[i]; vec3 q = (uEvM[i] * vec4(w, 1.)).xyz; if (max(abs(q.x), abs(q.y)) > .53 || q.z < -.075) continue;
    vec3 n = normalize(mat3(uEvM[i]) * n0_); float edge = smoothstep(.06, .24, 1. - max(abs(n.x), max(abs(n.y), abs(n.z)))), up = smoothstep(.5, .9, n.z);
    vec4 nz = textureLod(uNoise, q * vec3(2.3, 2.3, 1.) + a.x, 0.), nf = textureLod(uNoise, q * 9.7, 0.);
    if (a.w < 1.5) {                    // the board is won: leaf runs out over the relief behind a front of light
      vec2 to = q.xy - a.xy; float d = length(to), s = a.z - d - (nz.r - .5) * .10; to /= d + 1e-4; float grain = fx * length(uEvM[i][0].xyz);
      // leaf: every flake lies down when the front has passed it, and lifts again when its time comes; edges keep theirs longest
      // (it settles from its middle and is eaten from its torn rim, so there is craquelure and never a stencil)
      vec3 k = fxFlake(q.xy * 31. + nz.rb * 5. + nf.rb * .6 + q.z * 9.); float soft_ = .05 + grain * 9., e1 = 1. - (s - k.x * .10) / .045, e2 = (s - b.y - k.y * k.y * .6 - nz.b * .2) / .5, on = step(0., s) * smoothstep(0., soft_, k.z * 1.5 + .05 - e1), off = smoothstep(0., soft_ + .06, k.z * 1.5 + .02 - e2 + nf.g * .12), torn = smoothstep(0., soft_, k.z);
      float leaf = on * max(off * mix(.6, 1., torn), edge * (1. - smoothstep(.7, 1.5, s - b.y))) * b.w;
      al = mix(al, mix(vec3(1., .59, .18), vec3(1., .65, .25), k.y) * (.88 + .20 * nf.r) * mix(.45, 1., torn), leaf); me = mix(me, .84, leaf); ro = mix(ro, .25 + .10 * k.x + .10 * nf.r, leaf); co *= 1. - leaf; fxLeaf = max(fxLeaf, leaf);
      sl = mix(sl, vec3((k.xy - .5) * .030 + (nf.rb - .5) * .20, 0.), leaf);      // tilt the flakes any more than this and gold reads as camouflage
      // the front is a burning line just above the stone: it lights what faces it, first one flank of the relief, then the other
      float H = .045 + b.z * .3, h = max(H - q.z, .012); vec3 l = vec3(to * s, h); float r2 = max(dot(l, l), H * H * .55), lit = max(dot(n, l) / sqrt(r2), 0.) * H * H / r2, tall = 1. / (1. + 14. * max(q.z - H, 0.));
      vec3 warm = vec3(1., .50, .14), skin = al * .75 + .06; fxGlow += b.x * skin * warm * lit * 3.2 * tall;
      float w2 = b.z * b.z * .012, w3 = w2 + grain * grain * 4., line_ = exp(-s * s / w3) * sqrt(w2 / w3), wake = s > 0. ? exp(-s / b.z) : 0.; fxGlow += b.x * (vec3(1., .66, .27) * line_ * (.35 + 3.4 * edge * mix(.4, 1., tall)) * (.4 + 1.2 * nf.r) + warm * edge * wake * 1.5 * tall);
    } else if (a.w < 2.5) {             // the slab locks: light runs out along the mortar
      vec2 e = max(abs(q.xy - a.xy) - b.y, 0.); float d = e.x + e.y, s = a.z - d, f = s > 0. ? exp(-s / b.z) : exp(s / (b.z * .18));
      float open_ = step(b.w, 0.), h = q.z / abs(b.w), gap = (1. - smoothstep(.15, .95, h)) * mix(1., .16, open_), wall = (1. - up) * exp(-max(h, 0.) * 1.4), out_ = step(1e-5, d);
      f *= .5 + .9 * smoothstep(.35, .7, nz.r); float fall = (1. - smoothstep(.465, .51, max(abs(q.x), abs(q.y))) * .85) / (1. + d * 1.4);
      fxGlow += out_ * b.x * fall * f * (vec3(1., .46, .11) * (gap * 1.15 + wall * .55 + edge * .22 * (1. - smoothstep(.9, 1.6, h))) + vec3(1., .7, .3) * f * f * gap * .8);
    } else if (a.w < 3.5) {             // lost: the colour drains, hairlines open
      float k = b.x, L = dot(al, vec3(.3, .59, .11)), far = length(q.xy - a.xy) + (nz.r - .5) * .5, px = fx * length(uEvM[i][0].xyz) * .6; vec2 c = q.xy + (nz.rb - .5) * .16;
      float grow = 1. - smoothstep(-.02, .12, far - a.z), c1 = fxCrack(c * 3.1 + b.z), c2 = fxCrack(c * 8.3 + b.z * 1.7);
      float open_ = grow * smoothstep(.30, .52, nz.r + nz.g * .25), k1 = 1. - smoothstep(px * 1.4, px * 5. + .012, c1), k2 = (1. - smoothstep(px * 4., px * 12. + .015, c2)) * smoothstep(.42, .6, nz.b), crack = clamp(max(k1, k2 * .8) * open_, 0., 1.);
      al = mix(al, vec3(L) * vec3(1., .94, .86) * .8, k * .62); ro = mix(ro, .75, k * .5); co *= 1. - k * .7; al *= 1. - crack * .9; me *= (1. - k * .55) * (1. - crack); fxDim *= 1. - k * .16;
    } else {                            // risen out of the sand: it lies as deep as the grains say, and dust stays in the corners
      vec2 uv = q.xy / 1.3 + .5; vec4 H = textureLod(uHeap, uv, 0.); vec3 warm = vec3(.50, .33, .19), sc = H.r > 1. ? H.gba / H.r : warm; const float E = .02; vec2 g = vec2(textureLod(uHeap, uv + vec2(E, 0.), 0.).r - textureLod(uHeap, uv - vec2(E, 0.), 0.).r, textureLod(uHeap, uv + vec2(0., E), 0.).r - textureLod(uHeap, uv - vec2(0., E), 0.).r) * .0008 / E;
      float deep = H.r * .0006, cover = b.y * smoothstep(-.012, .012, deep * (.55 + .9 * nz.r) + (nf.r - .5) * .03 - max(q.z, 0.) * 1.1 - .010) * smoothstep(.12, .5, n.z), dust = b.x * up * smoothstep(1.02 - b.x, 1.3 - b.x * .6, nz.r * .8 + nf.r * .45 + .1);
      vec3 dune = mix(sc, warm * (.6 + dot(sc, vec3(.4, .8, .2))), .45) * (.78 + .5 * nf.a); al = mix(al, warm * (.7 + .6 * nf.a), dust * .8); al = mix(al, dune, cover); float p = max(cover, dust); ro = mix(ro, .9, p); me *= 1. - p; co *= 1. - p; fxLeaf = max(fxLeaf, cover);
      sl = mix(sl, vec3(g * .5 + (nf.rb - .5) * .5, 0.), cover);
    }
  }
}
`;

/** A small tiling volume. r: soft clouds, g: distance to the nearest grain, b: other clouds, a: grit. */
export function gritTexture(N = 32) {
  let s = 91; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; return s / 4294967296; }, L = {}, lat = (f, k) => L[f + k] ||= Float32Array.from({ length: f * f * f }, rnd), d = new Uint8Array(N * N * N * 4), sm = t => t * t * (3 - 2 * t);
  const at = (G, f, x, y, z) => { const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0, u = sm(X - i), v = sm(Y - j), w = sm(Z - k), a = (i + 1) % f, b = (j + 1) % f, c = (k + 1) % f, g = (p, q, r) => G[(r * f + q) * f + p], l = (p, q, t) => p + (q - p) * t; return l(l(l(g(i, j, k), g(a, j, k), u), l(g(i, b, k), g(a, b, k), u), v), l(l(g(i, j, c), g(a, j, c), u), l(g(i, b, c), g(a, b, c), u), v), w); };
  const C = 5, p = Float32Array.from({ length: C ** 3 * 3 }, rnd); let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N, X = a * C, Y = b * C, Z = c * C; let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const I = (X | 0) + i, J = (Y | 0) + j, K = (Z | 0) + k, q = (((K + C) % C * C + (J + C) % C) * C + (I + C) % C) * 3; m = Math.min(m, (I + p[q] - X) ** 2 + (J + p[q + 1] - Y) ** 2 + (K + p[q + 2] - Z) ** 2); }
    d[o++] = 255 * (at(lat(4, 'a'), 4, a, b, c) * .55 + at(lat(8, 'a'), 8, a, b, c) * .3 + at(lat(16, 'a'), 16, a, b, c) * .15); d[o++] = 255 * Math.min(1, Math.sqrt(m)); d[o++] = 255 * (at(lat(4, 'b'), 4, a, b, c) * .55 + at(lat(8, 'b'), 8, a, b, c) * .3 + at(lat(16, 'b'), 16, a, b, c) * .15); d[o++] = rnd() * 255;
  }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
fxUniforms.uNoise = { value: gritTexture() };
