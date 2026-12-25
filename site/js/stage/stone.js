// One material for every stone in the labyrinth. The mineral id of each stone picks its veins,
// its polish and its fire. Detail is fractal: whichever scale you look at, there is grain.
//
// Everything is procedural: two small tiling volumes of noise, made on the GPU in a blink, are read at
// whatever octave the pixel can hold (the level of detail is worked out by hand, so nothing swims or pops).
import * as THREE from 'three';
import { fxUniforms, FX_HEAD } from './sand-shade.js';
import { ROOM, LIT, lightUniforms, roomUniforms } from './light.js';
import { WINDOW, winUniforms } from './window.js';
import { ROW, HEAD } from './pool.js';

/** Two volumes of noise that tile. a: slope (xyz) and height (w) of soft clouds. b: distance to the nearest
    grain, distance to its border, the grain's own number, other clouds. */
export function noiseTexture(renderer, N = 64) {
  const ext = renderer.extensions, half = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene.add(quad); quad.frustumCulled = false;
  const make = (kind, N) => {
    const t = new THREE.WebGL3DRenderTarget(N, N, N, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const x = t.texture; x.wrapS = x.wrapT = x.wrapR = THREE.RepeatWrapping; x.generateMipmaps = false;
    const m = quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { KIND: kind }, uniforms: { z: { value: 0 }, enc: { value: half ? 0 : 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: /* glsl */`
      varying vec2 u; uniform float z, enc;
      vec3 h3(ivec3 c, int per, uint seed) { uvec3 v = uvec3(((c % per) + per) % per) + seed; v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v >> 8u) / 16777215.; }
      vec4 grad(vec3 x, int per, uint seed) {            // gradient noise and its own derivative
        x *= float(per); ivec3 i = ivec3(floor(x)); vec3 w = fract(x), s = w * w * w * (w * (w * 6. - 15.) + 10.), d = 30. * w * w * (w * (w - 2.) + 1.);
        vec3 g[8]; float v[8]; for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2); g[k] = normalize(h3(i + o, per, seed) * 2. - 1. + 1e-4); v[k] = dot(g[k], w - vec3(o)); }
        float a = v[0], b = v[1] - v[0], c = v[2] - v[0], e = v[4] - v[0], f = v[0] - v[1] - v[2] + v[3], h = v[0] - v[2] - v[4] + v[6], l = v[0] - v[1] - v[4] + v[5], n = -v[0] + v[1] + v[2] - v[3] + v[4] - v[5] - v[6] + v[7];
        vec3 gr = g[0] + s.x * (g[1] - g[0]) + s.y * (g[2] - g[0]) + s.z * (g[4] - g[0]) + s.x * s.y * (g[0] - g[1] - g[2] + g[3]) + s.y * s.z * (g[0] - g[2] - g[4] + g[6]) + s.z * s.x * (g[0] - g[1] - g[4] + g[5]) + s.x * s.y * s.z * (-g[0] + g[1] + g[2] - g[3] + g[4] - g[5] - g[6] + g[7]);
        return vec4((gr + d * (vec3(b, c, e) + s.yzx * vec3(f, h, l) + s.zxy * vec3(l, f, h) + s.yzx * s.zxy * n)) * float(per), a + b * s.x + c * s.y + e * s.z + f * s.x * s.y + h * s.y * s.z + l * s.z * s.x + n * s.x * s.y * s.z);
      }
      void main() {
        vec3 p = vec3(u, z); vec4 c;
        #if KIND == 0
          c = (grad(p, 4, 11u) + grad(p, 8, 23u) * .5 + grad(p, 16, 37u) * .25) * 1.25; if (enc > .5) c = c * vec4(vec3(1. / 32.), .5) + .5;
        #else
          vec3 x = p * 6.; ivec3 i = ivec3(floor(x)); vec3 f = fract(x); float a = 9., b = 9., id = 0.; for (int k = 0; k < 27; k++) { ivec3 o = ivec3(k % 3, (k / 3) % 3, k / 9) - 1; vec3 h = h3(i + o, 6, 71u), d = vec3(o) + h * .9 + .05 - f; float r = dot(d, d); if (r < a) { b = a; a = r; id = h3(i + o, 6, 301u).x; } else if (r < b) b = r; }
          c = vec4(sqrt(a), sqrt(b) - sqrt(a), id, (grad(p, 5, 91u).w + grad(p, 10, 97u).w * .5 + grad(p, 20, 131u).w * .25) * 1.25); if (enc > .5) c.w = c.w * .5 + .5;
        #endif
        gl_FragColor = c;
      }` });
    for (let z = 0; z < N; z++) { x.generateMipmaps = z === N - 1; m.uniforms.z.value = (z + .5) / N; renderer.setRenderTarget(t, z); renderer.render(scene, cam); }
    m.dispose(); return x;
  };
  const keep = renderer.autoClear; renderer.autoClear = false; const a = make(0, N), b = make(1, N) ; renderer.setRenderTarget(null); renderer.autoClear = keep; quad.geometry.dispose();
  return { a, b, N, enc: half ? [1, 0, 1, 0] : [32, -16, 2, -1] };
}

/* iCol: rgb + mineral. iFx: veil, glow, seed, own.  Veil 0..1 turns a stone to sand; own 1 = belongs to the board in view.
   For pictures (tiles that carry the little boards): iCol = tint of light + layer, iFx = alpha, glow, seed, own.
   seed: a whole number (which piece of rock this was cut from) plus the size of the stone in cells / 4. */
const PLACE = /* glsl */`
attribute float shape; uniform highp sampler2D uStones; vec4 iR0, iR1, iR2, iCol, iFx;
/** Which stone is this? Its shape's first one stands at the top of the texture (pool.js). */
void stone() {
  int s = int(shape + .5), n = int(texelFetch(uStones, ivec2(s % ${ROW * 5}, s / ${ROW * 5}), 0).x + .5) + gl_InstanceID; ivec2 t = ivec2(n % ${ROW} * 5, n / ${ROW} + ${HEAD});
  iR0 = texelFetch(uStones, t, 0); iR1 = texelFetch(uStones, t + ivec2(1, 0), 0); iR2 = texelFetch(uStones, t + ivec2(2, 0), 0); iCol = texelFetch(uStones, t + ivec2(3, 0), 0); iFx = texelFetch(uStones, t + ivec2(4, 0), 0);
}
vec3 place(vec3 p) { vec4 lp = vec4(p, 1.); return vec3(dot(iR0, lp), dot(iR1, lp), dot(iR2, lp)); }
`;
const VERT = /* glsl */`
${PLACE}
attribute float ao; varying vec3 vW, vP, vN, vX, vY, vO; varying vec4 vCol, vFx; varying vec2 vPic; varying float vAo; invariant gl_Position;
void main() {
  stone(); vW = place(position); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  vec3 c0 = vec3(iR0.x, iR1.x, iR2.x), c1 = vec3(iR0.y, iR1.y, iR2.y), c2 = vec3(iR0.z, iR1.z, iR2.z), n = normal / vec3(dot(c0, c0), dot(c1, c1), dot(c2, c2));
  vN = normalize(c0 * n.x + c1 * n.y + c2 * n.z); vX = normalize(c0); vY = normalize(c1); vO = normal;
  float unit = fract(iFx.z) * 4., s = floor(iFx.z); vP = position * unit + fract(s * vec3(.7548777, .5698403, .4196434) + vec3(.13, .71, .37)); vPic = position.xy + .5;
  vCol = iCol; vFx = iFx; vAo = ao;
}`;
/** Whatever stands between the eye and the board in view turns to sand. */
const SAND = /* glsl */`
uniform vec3 uEye; uniform float uClear;
float veilOf(vec3 w, float veil, float own) {
  float z = min(w.z, uEye.z * .93); vec3 q = uEye + (vec3(w.xy, z) - uEye) * uEye.z / (uEye.z - z);
  float cut = (1. - smoothstep(.508, .518, max(abs(q.x), abs(q.y)))) * smoothstep(.004, .02, w.z) * (1. - own) * uClear;
  return max(veil, max(cut, 1. - smoothstep(.12, .42, distance(w, uEye))));
}
/** Nor does anything stand in the light of that board: what would throw its shadow there throws none. */
bool inLight(vec3 w, float own, vec3 key) { vec2 q = w.xy - key.xy / key.z * w.z; return own > .5 || w.z < .03 || max(abs(q.x), abs(q.y)) > .56 || uClear < .5; }
/** How far this grain is from being blown away; below zero it is gone. */
float grainOf(vec3 w, float seed, float veil) { vec3 p = w * 1.7 + fract(seed * .173); return (textureLod(uN0, p, 0.).w * uNs.z + uNs.w) * .42 + textureLod(uN1, p * 7., 0.).z * .24 + .38 - (veil * 1.12 - .06); }
`;
const FRAG = /* glsl */`
precision highp sampler3D; precision highp sampler2DArray;
varying vec3 vW, vP, vN, vX, vY, vO; varying vec4 vCol, vFx; varying vec2 vPic; varying float vAo;
uniform sampler3D uN0, uN1; uniform vec4 uNs, uPool; uniform float uTime, uBump, uEmber, uN, uBreath; uniform vec3 uFog, uHall; uniform float uAmb; uniform vec2 uRes; uniform sampler2D uAo, uSoft;
#ifdef PICTURE
uniform sampler2DArray uPics;
#endif
${SAND}${LIT}${ROOM}${WINDOW}${FX_HEAD}

float px, lod0, oct; vec3 P; vec4 fn;                    // pixel size in cells, level of detail at frequency 1, octave the eye can hold; where in the rock; fine grain
vec3 A, G, SC, V, Vo; float R, M, CT, SS, FILM, FS;          // albedo, slope, colour of light inside; roughness, metal, polish, translucency, thin film
vec4 flash;                                              // facets: the way they lean, and how much
vec4 n0(vec3 p, float f) { return textureLod(uN0, p * f, lod0 + log2(f)) * uNs.xxxz + uNs.yyyw; }
vec4 n1(vec3 p, float f) { vec4 c = textureLod(uN1, p * f, lod0 + log2(f)); c.w = c.w * uNs.z + uNs.w; return c; }
const mat3 TURN = mat3(.8138, .4698, -.3420, -.5438, .8232, -.1632, .2049, .3188, .9254);
vec4 octave(vec3 p, float a) { bool odd = mod(a, 2.) > .5; vec4 n = n0(odd ? TURN * p + a * .173 : p + a * .113, exp2(a)); return odd ? vec4(n.xyz * TURN, n.w) : n; }
/** A vein: a crack that ran through the rock, mostly one way, opened here and closed there, and filled. s: how the rock was sheared.
    x how much of the pixel it fills, y the mist beside it. */
vec2 vein(vec3 p, float f, vec3 s, float w, float seed) {
  vec4 a = n0(p * s + seed, f), k = n0(p * .7 + seed * 2.7, f); float d = abs(a.w) / (length(a.xyz * s) * f + .6), open = smoothstep(.02, .55, k.w + .12), t = w * open * open * (1. + .7 * fn.w) * smoothstep(.35, 1.3, length(a.xyz * s)), e = px * .8;
  return vec2((1. - smoothstep(t - e, t + e, d)) * min(1., (t + .04 * px) / (px * .9)) * step(.001, open), exp(-d / (w * 9. + px)) * open);
}
/** Stripes that never run out: two neighbouring scales of them, whichever the eye can hold. phi runs across, d is how fast. */
float stripes(float phi, float d, float wide) { float o = max(-1., -log2(d * wide * .25)), a = floor(o), t = smoothstep(0., 1., o - a); vec3 q = vec3(.31, .77, .13);
  return mix(n0(q + vec3(phi * exp2(a) * .25, a * .37, 0.), 1.).w, n0(q + vec3(phi * exp2(a + 1.) * .25, (a + 1.) * .37, 0.), 1.).w, t); }
/** Grains of another mineral: xyz the way the face of each leans, w how much of it covers the pixel. They grow out of dust as you come near.
    Thrown by a hash and not read from a texture, or you would see the texture repeat. */
vec4 grains(vec3 p, float cell, float rad, float few) {
  float o = -log2(px * cell * 6.), a = floor(o), t = o - a; vec4 r = vec4(0.);
  for (int i = 0; i < 2; i++) {
    float f = exp2(a + float(i)) * 6.; vec3 q = p * f + (a + float(i)) * 3.7, c = floor(q); uvec3 v = uvec3(ivec3(c)) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    vec3 h = vec3(v >> 8u) / 16777215., k = fract(h.zxy * 57.31); float grow = i == 0 ? 1. - t : t, e = min(.42, rad * 1.15 * grow * (.3 + .9 * k.x * k.x)), aa = px * f * .8, d = length(q - c - mix(vec3(e), vec3(1. - e), h)) * (1. + .22 * fn.w);
    r = mix(r, vec4(k * 2. - 1., 1.), (1. - smoothstep(e - aa, e + aa, d)) * step(k.y, few * 1.2) * min(1., e / aa) * (1. - r.w));
  }
  return r;
}

void mineral(int kind, vec3 col) {
  vec4 big = n0(P, .62) * .72, b2 = n0(TURN * P + .4, .43) * .72; big += vec4(b2.xyz * TURN, b2.w); vec4 mid = n0(P + big.xyz * .010, 2.3); vec3 g1 = fn.xyz; float cl = big.w * .62 + mid.w * .42 + fn.w * .2;
  #ifndef LOW
  float deep = smoothstep(1.6, 3.2, oct); if (deep > 0.) { vec4 md = n0(P + .37, exp2(floor(oct) - 2.)); cl += md.w * .22 * deep; g1 += md.xyz * .6 * deep; }   // on a great slab: something between the clouds and the grain
  #endif
  G = g1 * .004;
  if (kind == 0) {                       // bitumen: old tar, cracked, with the desert stuck in it
    vec4 c = n1(P + big.xyz * .016, .9); float open = smoothstep(-.1, .5, mid.w + big.w * .6), w = .012 + .05 * open, crack = (1. - smoothstep(w * .4, w + px * 6., c.y)) * open;
    float pool = smoothstep(-.35, .35, big.w + mid.w * .4); A = col * (.62 + .5 * cl + .55 * pool); R = mix(.62, .30, pool) + .14 * fn.w; CT = .35 * pool; G = g1 * mix(.012, .004, pool) + mid.xyz * .0022;
    vec4 s = grains(P, 7., .34, .30 + .35 * mid.w); A = mix(A, mix(vec3(.16, .11, .065), vec3(.40, .33, .24), fract(s.x * 7.)), s.w * .55); R = mix(R, .7, s.w); CT *= 1. - s.w; flash = vec4(s.xyz, s.w * .5);
    A *= 1. - .75 * crack; R = mix(R, .95, crack); CT *= 1. - crack;
  } else if (kind == 1) {                // shell: layers of light, one under another
    float phi = P.y * 1.6 + P.x * .5 + big.w * .55; vec4 dp = n0(P - Vo * .05 / max(.35, Vo.z) + .21, 1.6); float lay = stripes(phi, px * 1.7, 9.);
    A = col * (.90 + .13 * lay + .10 * cl) * mix(vec3(1.), vec3(1.05, .98, .93), dp.w); FILM = .55 + .5 * dp.w + lay * .12 + big.w * .5; FS = .75 * smoothstep(.10, .55, col.g) * smoothstep(-.25, .55, dp.w + big.w * .5) * mix(1., .4, smoothstep(.002, .012, px)); R = .22 + .06 * fn.w; G = g1 * .0025 + vec3(.3, 1., 0.) * lay * .008; SS = .5; SC = vec3(1., .72, .5); CT = .9;
    A *= 1. - .45 * vein(P, 1.1, vec3(1.2, .6, 1.), .0016, .6).x;          // a hairline or two: it is very old
  } else if (kind == 2) {                // lapis: night, with its stars
    A = col * mix(vec3(.24, .27, .44), vec3(.98, 1.38, 1.36), smoothstep(-.55, .62, cl)); vec4 w1 = n0(P * vec3(.55, 1.5, 1.) + big.xyz * .02 + .5, 1.1);
    float mist = smoothstep(.12, .85, w1.w + .55 * mid.w + .35 * big.w), cal = mist * (.45 + .55 * smoothstep(-.45, .5, fn.w + mid.w * .4)); vec2 vn = vein(P + mid.xyz * .004, .8, vec3(.5, 1.4, 1.), .007, .3); float vk = max(vn.x * .8, vn.y * .18);
    A = mix(A, vec3(.36, .42, .54), clamp(cal * .42 + vk, 0., .85)); R = .22 + .07 * fn.w + .12 * cal; G = g1 * .0025; CT = 1.;
    vec4 s = grains(P, 11., .30, clamp(.10 + .55 * smoothstep(.0, .75, mid.w * .7 + big.w * .6) + mist * .22 + vn.y * .15, 0., .7)); A = mix(A, vec3(.86, .60, .26), s.w); M = s.w; R = mix(R, .30, s.w); flash = s;
  } else if (kind == 3) {                // carnelian: light held inside
    float b = stripes(P.y * 1.1 + P.x * .55 + big.w * .9 + mid.w * .10, px * 1.4, 12.), z = smoothstep(-.65, .75, big.w * .8 + mid.w * .35 + fn.w * .12 + b * .22); vec4 dp = n0(P - Vo * .08 / max(.35, Vo.z) + .43, 1.9);
    A = col * mix(vec3(.36, .22, .26), vec3(.92, 1.75, 1.75), z); A = mix(A, vec3(.40, .17, .075), smoothstep(.25, .8, dp.w + b * .15) * .4); R = .19 + .05 * fn.w; G = g1 * .002; SS = .85; SC = vec3(1., .30, .10); CT = 1.;
    A *= 1. - .55 * vein(P - Vo * .05 / max(.35, Vo.z), 1.2, vec3(.7, 1.2, 1.), .0025, .1).x;
  } else if (kind == 4) {                // gold: leaf over a chased ground, worn to the red clay on its edges
    float k = clamp(dot(col, vec3(.4, .5, .1)) / .47, .06, 1.35); vec2 q = P.xy * 2.7 + big.xy * .006 + vec2(0., .5 * floor(P.x * 2.7)); vec2 id = floor(q), f = abs(fract(q) - .5); vec3 h = fract(sin(vec3(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)), dot(id, vec2(73.1, 52.2)))) * 43758.5);
    float lap = 1. - smoothstep(0., .012 + px * 4., .5 - max(f.x, f.y)); M = 1.; A = mix(vec3(1., .62, .20), vec3(1., .70, .33), h.z) * pow(k, .72) * (.92 + .12 * cl); R = .25 + .06 * mid.w + .06 * fn.w + .05 * h.x; CT = 0.;
    G = g1 * .0045 + mid.xyz * .0035 + big.xyz * .0035 + vec3((h.xy - .5) * .035, 0.); A *= 1. - .16 * lap;
    vec4 c = n1(P + big.xyz * .01, 1.6); FILM = -(smoothstep(.38, .72, mid.w * .75 + big.w * .35 + fn.w * .12) * .8 + smoothstep(.2, .6, c.w) * .15) * smoothstep(.35, .8, k); R += .10 * (1. - smoothstep(.2, .7, k));          // below zero: where the leaf has gone (see main)
  } else if (kind == 5) {                // malachite: rings within rings
    vec4 c = n1(P + mid.xyz * .0035, .42); float d = c.x + .05 * mid.w + .012 * fn.w, s = stripes(d * 1.7 + c.z * 5., px * 4.3, 34.) * 1.5 + stripes(d * 6. + c.z * 3., px * 15., 13.) * .6, b = smoothstep(-.55, .6, s);
    A = mix(col * vec3(.14, .30, .28), col * vec3(1.25, 1.42, 1.20) + vec3(.004, .03, .014), b); A *= 1. - .6 * (1. - smoothstep(.0, .03 + px * 3., c.y)); R = .20 + .04 * fn.w + .05 * b; G = g1 * .002; CT = 1.;
  } else if (kind == 6) {                // turquoise: a brown web
    vec4 c = n1(P + mid.xyz * .006 + big.xyz * .012, .95), c2 = n1(P + mid.xyz * .004 + .4, 2.1); float t = .012 + .085 * smoothstep(-.15, .7, big.w + mid.w * .5), w1 = 1. - smoothstep(t * .5, t + px * 6., c.y), w2 = (1. - smoothstep(.01, .05 + px * 12., c2.y)) * smoothstep(.1, .5, mid.w + big.w * .4), web = max(w1, w2 * .75);
    A = col * (.86 + .32 * cl + .16 * (c.z - .5)) * mix(vec3(1.), vec3(1.15, 1.04, .86), smoothstep(.0, .6, big.w)); A = mix(A, vec3(.040, .022, .012) * (1. + fn.w), web * .9); R = .36 + .1 * fn.w + .2 * web; G = g1 * mix(.003, .010, web); CT = .75 - .5 * web; SS = .15; SC = vec3(.4, 1., .9);
  } else if (kind == 7) {                // amethyst: violet laid down in six sided zones
    vec2 q = P.xy * mat2(.92, -.39, .39, .92) + big.xy * .008; float hx = max(abs(q.y), abs(q.y * .5) + abs(q.x * .866)), z = stripes(hx * 1.4, px * 1.4, 30.); vec4 dp = n0(P - Vo * .10 / max(.35, Vo.z) + .13, 1.7);
    float zone = big.w * .75 + z * .55 + mid.w * .15, tip = smoothstep(.1, .8, big.w * .6 + z * .5); A = col * mix(vec3(.30, .20, .36), vec3(1.35, 1.30, 1.30), smoothstep(-.6, .7, zone)); A = mix(A, vec3(.55, .47, .66), tip * .22); float veilIn = smoothstep(.34, .7, dp.w) * .3; A = mix(A, vec3(.62, .52, .72), veilIn * .6); A = mix(A, vec3(.60, .52, .70), .5 * vein(P - Vo * .06 / max(.35, Vo.z), 1.3, vec3(1.3, .5, 1.), .002, .8).x);
    R = .13 + .04 * fn.w; G = g1 * .0018; SS = .75; SC = vec3(.62, .22, 1.); CT = 1.; flash = grains(P, 20., .5, .12); flash.w *= .5;
  } else if (kind == 8) {                // jasper: mud of an old sea, dried, broken, and healed again
    vec4 c = n1(P + mid.xyz * .010 + big.xyz * .016, .5); float t = c.z, an = c.z * 7., b = n0(vec3(dot(P.xy, vec2(cos(an), sin(an))) * 1.1 + big.w * .12, c.z * 2., P.z * .5), 1.3).w, w = .016 + .06 * smoothstep(0., .6, big.w + .3 * fn.w), k = 1. - smoothstep(w * .5, w + px * 5., c.y), quartz = smoothstep(.0, .25, n0(P + .77, .5).w);
    vec3 terra = mix(col, vec3(.21, .060, .028), .45) * .62, ochre = mix(col, vec3(.33, .19, .080), .6) * .85, ox = mix(col, vec3(.10, .024, .016), .75) * .8; A = mix(terra, ochre, smoothstep(.45, .9, t + .4 * b)); A = mix(A, ox, smoothstep(.62, .95, 1. - t + .30 * b)); A *= .86 + .30 * cl;
    A = mix(A, mix(ox * .5, mix(col, vec3(.50, .42, .32), .75) * (.8 + .3 * fn.w), quartz), k * (.55 + .3 * quartz)); R = .27 + .07 * fn.w; G = g1 * .002; CT = .9; SS = .10; SC = vec3(1., .3, .1);
  } else if (kind == 9) {                // slate: split along its bed, with mica
    vec4 b = n0(P * vec3(.35, 1.3, 1.) + .2, 2.); A = col * (.80 + .30 * b.w + .25 * cl); A = mix(A, A * vec3(1.25, 1.02, .85), smoothstep(.1, .6, big.w) * .5); R = .50 + .12 * fn.w - .08 * b.w; G = g1 * .008 + b.xyz * vec3(.35, 1.3, 1.) * .004; CT = .3; flash = grains(P, 6., .26, .22); flash.w *= .8;
  } else {                               // rose quartz: milk
    vec4 dp = n0(P - Vo * .11 / max(.35, Vo.z) + .31, 1.4); A = col * (.90 + .22 * cl); A = mix(A, vec3(.80, .62, .60), smoothstep(-.1, .6, dp.w) * .5); A = mix(A, vec3(.86, .77, .75), .55 * vein(P - Vo * .06 / max(.35, Vo.z), .9, vec3(.6, 1.3, 1.), .004, .2).x); R = .16 + .04 * fn.w; G = g1 * .0018; SS = 1.; SC = vec3(1., .42, .38); CT = 1.;
  }
  A *= 1. + .10 * fn.w;
}

/** A coal under its ash. g: how hot (glow - 10). It breathes: slowly, never twice the same, and the breath wanders along the shape; the stone lies still.
    What burns is seen through the cracks and under the edges, and where the breath is strongest the crust itself turns red. Gives the light that comes out. */
vec3 coal(float g) {
  float on = smoothstep(0., .3, g); vec3 w = vec3(uBreath * .031, -uBreath * .023, uBreath * .017); vec4 a = n0(P * .8 + w, .5);
  #ifdef LOW
  float breath = .62 + .55 * a.w;
  #else
  vec4 b = n0(TURN * P - w * 1.7 + .3, 1.1); float breath = .58 + .62 * a.w + .34 * b.w;
  #endif
  vec4 c = n1(P + a.xyz * .012 + fn.xyz * .004, 1.3); float crack = 1. - smoothstep(.0, .13 + px * 5., c.y), under = 1. - clamp(vO.z, 0., 1.), hot = smoothstep(.62, .95, c.z + .30 * a.w);
  float T = g * max(breath, .12) * (.16 + .74 * crack + .52 * hot * (.8 + .25 * fn.w) + .46 * under);
  float ash = clamp(.5 + .55 * fn.w + .5 * a.w - crack * .7 - T * .6, 0., 1.) * (1. - under * .7);
  A = mix(A, mix(vec3(.022, .017, .015), vec3(.19, .172, .158), ash), on); R = mix(R, .92, on); M *= 1. - on; CT *= 1. - on; SS *= 1. - on; FS *= 1. - on; flash.w *= 1. - on; G = mix(G, fn.xyz * .010 + a.xyz * .004, on);
  return (vec3(1., .095, .004) * T * T * 3.4 + vec3(1., .40, .025) * smoothstep(.40, 1.1, T) * 2.8 + vec3(1., .76, .30) * smoothstep(.95, 1.7, T) * 2.2) * on;
}
float ggx(vec3 n, vec3 l, float r, float nv, float size) {           // times F, gives the light a lamp of some size leaves on polished stone
  vec3 h = normalize(l + V); float a = max(r * r, .002), a1 = clamp(a + size, 0., 1.), nl = max(dot(n, l), 0.), nh = max(dot(n, h), 0.), a2 = a1 * a1, d = (nh * a2 - nh) * nh + 1., k = a * .5 + .02;
  return a2 / (3.1416 * d * d) * (a / a1) * (a / a1 + .35) / 1.35 * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl;
}
void main() {
  int kind = int(vCol.w + .5); float ember = 0.;
#ifndef PICTURE
  float veil = veilOf(vW, vFx.x, vFx.w);
  if (veil > .002) { float s = grainOf(vW, vFx.z, veil); if (s < 0.) discard; ember = (1. - smoothstep(0., .07, s)) * smoothstep(0., .1, veil) * uEmber; }
#endif
  P = vP; vec3 dx = dFdx(P), dy = dFdy(P); float lx = length(dx), ly = length(dy); px = clamp(mix(sqrt(lx * ly), max(lx, ly), .3), 1e-6, 1.); lod0 = log2(px * uN) - .25;
  oct = clamp(-log2(px * 34.), -1., 14.); { float a = floor(oct), t = smoothstep(0., 1., oct - a); fn = mix(octave(P, a), octave(P, a + 1.), t); }
  V = normalize(uEye - vW); vec3 Ng = normalize(vN), X = normalize(vX), Y = normalize(vY), Z = cross(X, Y); Vo = vec3(dot(V, X), dot(V, Y), dot(V, Z));
  G = vec3(0.); R = .3; M = 0.; CT = 1.; SS = 0.; SC = vec3(1.); FILM = 0.; FS = 0.; flash = vec4(0.);
#ifdef PICTURE
  // a miniature inlay: every colour a sliver of stone with a groove around it, gold a leaf that catches the lamp
  vec3 uvl = vec3(vPic.x, 1. - vPic.y, vCol.w); vec2 e = max(vec2(1. / 256.), .75 * vec2(length(vec2(dFdx(vPic.x), dFdy(vPic.x))), length(vec2(dFdx(vPic.y), dFdy(vPic.y)))));
  vec4 pic = texture(uPics, uvl); float pa = pic.a * vFx.x; if (pa < .01) discard; vec3 ax = texture(uPics, uvl + vec3(e.x, 0., 0.)).rgb, bx = texture(uPics, uvl - vec3(e.x, 0., 0.)).rgb, ay = texture(uPics, uvl - vec3(0., e.y, 0.)).rgb, by = texture(uPics, uvl + vec3(0., e.y, 0.)).rgb;
  A = pic.rgb * pic.rgb * (pic.rgb * .305 + .695); A.r -= .3 * max(0., A.b - max(A.r, A.g)); const vec3 W = vec3(.35, .5, .15); vec2 slope = vec2(dot(ax - bx, W), dot(ay - by, W)); vec3 hi = max(max(ax, bx), max(ay, by)), lo = min(min(ax, bx), min(ay, by)); float groove = smoothstep(.10, .55, dot(hi - lo, vec3(.4)));
  float mx = max(A.r, max(A.g, A.b)), mn = min(A.r, min(A.g, A.b)), sat = (mx - mn) / (mx + .01); M = (1. - smoothstep(.05, .22, distance(A / (mx + .001), vec3(1., .52, .08)))) * smoothstep(.10, .3, mx);
  vec4 cg = n0(P, 1.7); A *= .96 + .16 * cg.w + .10 * fn.w; A *= 1. - .5 * groove; G = fn.xyz * .003 - vec3(slope, 0.) * .5; R = mix(mix(.40, .24, sat), .28, M) + .04 * fn.w; CT = mix(.35 + .4 * sat, 0., M); SS = sat * .35 * step(A.b, A.r); SC = vec3(1., .3, .1); if (M > .01) A = mix(A, vec3(1., .64, .24) * (.5 + .55 * mx / .72), M);
#else
  vec3 col = vCol.rgb; mineral(kind, col);
#endif
  // edges rubbed by four thousand years of hands, dust in the corners
  vec3 wx = dFdx(vW), wy = dFdy(vW), nx = dFdx(Ng), ny = dFdy(Ng); float ww = dot(wx, wx) + dot(wy, wy) + 1e-14, curve = (dot(nx, wx) + dot(ny, wy)) / ww * sqrt(ww) / (length(vec2(lx, ly)) + 1e-9);
  float worn = smoothstep(14., 52., curve) * smoothstep(-.7, .35, fn.w + .45), ao = clamp(vAo, 0., 1.); vec3 bounce = vec3(0.);
#ifdef PICTURE
  worn = 0.;
#endif
#ifndef LOW
  vec4 seen = texture2D(uAo, gl_FragCoord.xy * uRes); ao = min(ao, 1.) * seen.a; bounce = seen.rgb * seen.rgb * 2.;
#endif
  float dust = smoothstep(.62, .12, ao) * (.55 + .45 * fn.w) * clamp(.35 + .65 * vO.z, 0., 1.);
#ifndef PICTURE
  if (kind == 4) { float gone = clamp(-FILM + worn * 1.1 - .28, 0., 1.); gone = smoothstep(.25, .6, gone); A = mix(A, vec3(.155, .034, .016) * (1. + fn.w), gone); M = 1. - gone; R = mix(R, .62, gone); A *= 1. + .12 * worn; }
  else { A = mix(A, A * 1.18 + .012, worn * .8 * (1. - M)); R = mix(R, R * .8, worn); }
  A = mix(A, vec3(.135, .094, .058), dust * .55 * (1. - .5 * M)); R = mix(R, .85, dust * .6); CT *= 1. - dust * .8; M *= 1. - .6 * dust;
#endif
  if (uEvN > 0) { fxStone(vW, Ng, length(vec2(length(wx), length(wy))), A, R, M, CT, G); FS *= 1. - fxLeaf; SS *= 1. - fxLeaf; flash.w *= 1. - fxLeaf; }      // gold leaf, cracks, powder (sand-shade.js)
#ifndef PICTURE
  vec3 fire = vFx.y > 19.5 ? vCol.rgb * (.55 + .45 * sin(uTime * 2.381)) : vFx.y > 9.5 ? coal(vFx.y - 10.) : vCol.rgb * vFx.y;
#endif
  // the surface
  float far = clamp(px * 60., 0., 1.); vec3 g = (X * G.x + Y * G.y + Z * G.z) * uBump; g -= Ng * dot(g, Ng); vec3 N = normalize(Ng - g), Nc = normalize(Ng - g * .28); float nv = max(dot(N, V), .02), nc = max(dot(Nc, V), .02);
#ifndef LOW
  if (oct > -.5) {      // hair scratches: you only see them where the light runs along them
    float f = exp2(floor(oct)) * .9; vec3 q = vec3(dot(P.xy, vec2(.83, .55)) * .07, dot(P.xy, vec2(-.55, .83)), .37); vec4 s = n0(q, f); float h = (1. - smoothstep(0., 1.3, abs(s.w) / (abs(s.y) * f * px + 1e-4))) * smoothstep(.0, .5, fn.w + .3) * vO.z;
    R += .10 * h * (1. - oct + floor(oct)); Nc = normalize(Nc + (Y * .83 - X * .55) * h * .05);
  }
#endif
  R = clamp(R, .07, 1.);
  // the lamp
  float rr = length(vW.xy - uPool.xy), pool = mix(1., uHall.z, smoothstep(uPool.z * uHall.x, uPool.w * uHall.y, rr)) * mix(.42, 1., smoothstep(-1., -.02, vW.z)), nl = dot(N, uKey), ng = dot(Ng, uKey);
  float th = ign(gl_FragCoord.xy) * 6.2831853;
#ifdef LOW
  float sh = ng > -.1 ? shade(vW, Ng, th, 5, 6).x : 0.;
#else
  vec2 ss = texture2D(uSoft, gl_FragCoord.xy * uRes).rg; float pen = ss.y * 24., wide = smoothstep(3., 7., pen), sh = ng < -.25 ? 0. : ss.x; if (ng > -.25 && wide < .99) sh = mix(crisp(vW, Ng, th, clamp(pen, 1.2, 4.)), sh, wide);   // wide edges come ready made (post.js)
#endif
  sh *= smoothstep(-.22, .06, ng);
  vec3 win = windows(vW, vFx.w), key = uKeyC * pool * win, D = A * (1. - M), F0 = mix(vec3(kind == 0 ? .018 : .045), A, M);
  vec3 wrap = SS * SC * .55, dif = max(vec3(0.), (nl + wrap) / ((1. + wrap) * (1. + wrap))); vec3 sh3 = mix(vec3(sh), pow(vec3(sh + .001), 1. - .72 * SC), SS * .8);
  win = .22 + .78 * min(win, vec3(1.35)); vec3 lit = D * .3183 * key * dif * sh3;      // what falls beside the window is dark, but the hall gives a little of it back
  float thin = clamp(worn * .7 + pow(1. - nc, 3.) * .8 + clamp(curve * .012, 0., .4), 0., 1.) * SS;                        // light that went in behind and comes out of the thin places
  lit += D * SC * key * thin * .22 * (.35 + .65 * sh) * mix(.5, 1., ao);
  float nr = max(dot(N, uRim), 0.); lit += D * .3183 * uRimC * win * nr * mix(.35, 1., pool) * ao;
  // the room
  vec3 am = mix(uRoom[7], mix(uRoom[8], uRoom[9], clamp(N.x * .5 + .5, 0., 1.)), N.z * .5 + .5); vec3 ao3 = max(vec3(ao), ((ao * (2.04 * D - .33) + (-4.795 * D + .642)) * ao + (2.755 * D + .69)) * ao);
  lit += D * (am * win * ao3 * mix(.30, 1., pool) * 1.55 * uAmb + bounce);
  // polish
  float so = clamp(pow(nv + ao, exp2(-16. * R - 1.)) - 1. + ao, 0., 1.) * mix(.22, 1., smoothstep(-.9, .0, vW.z)) * mix(.3, 1., pool); vec3 r1 = reflect(-V, N), F = F0 + (max(vec3(1. - R), F0) - F0) * pow(1. - nv, 5.);
  float so1 = so * smoothstep(-.25, .25, dot(r1, Ng)); vec3 envc = room(r1, R) * mix(1., .72, M) * uAmb + bounce * (.8 * M);
  vec3 film = vec3(1.); if (FS > 0.) { vec3 c = .5 + .5 * cos(6.2832 * (vec3(0., .33, .66) + (FILM * 1.7) * sqrt(1. - (1. - nv * nv) * .43))); lit *= mix(vec3(1.), .82 + .36 * c, .45 * FS); film = mix(vec3(1.), .4 + 1.2 * c, FS); }
  F *= 1. - .7 * CT;                                       // a polished stone has one skin, not two
  vec3 spec = F * film * (key * sh * ggx(N, uKey, R, nv, .035) + uRimC * ggx(N, uRim, R, nv, .05) * so + envc * so1);
  if (CT > .01) { float f = (.045 + .955 * pow(1. - nc, 5.)) * CT; vec3 r2 = reflect(-V, Nc); spec = spec * (1. - f) + f * film * (key * sh * ggx(Nc, uKey, .16, nc, .02) + uRimC * ggx(Nc, uRim, .2, nc, .03) * so + room(r2, .07) * so * 2.2 * uAmb); lit *= 1. - f; }
  if (flash.w > .01) { vec3 nf = normalize(Ng + (X * flash.x + Y * flash.y + Z * flash.z) * .55), h = normalize(uKey + V); float k = pow(max(dot(nf, h), 0.), 90.); spec += mix(vec3(1.), A, M) * key * sh * k * flash.w * mix(.8, 2.6, M) + room(reflect(-V, nf), .12) * F0 * flash.w * so * .7; }
  vec3 o = lit + spec + max(key - uKeyC * pool, 0.) * sh * .012;      // and dust hangs in the light, or black stone would show no window at all
#ifndef PICTURE
  o += fire * (vFx.y > 9.5 && vFx.y < 19.5 ? 1. : 1. + pow(1. - nc, 3.)); o += vec3(3.4, 1.35, .32) * ember * 1.6;
#endif
  float d = distance(vW, uEye);
#ifdef LOW
  o = mix(o, uFog, 1. - exp(-pow(max(0., d - 2.4) * .16, 1.35)));
#endif
  if (uEvN > 0) o = (o + fxGlow) * fxDim;
  o = min(o, vec3(24.));
  // how sharp: the plane of focus is tilted into the board, like a view camera's
  float off = max(max(abs(vW.x), abs(vW.y)) - .535, 0.), blur = smoothstep(0., .62, off * 1.15 + max(0., -vW.z - .10) * .75) * (1. - vFx.w);
  gl_FragColor = vec4(o, 1. - blur);
#ifdef PICTURE
  gl_FragColor.a = pa;
#endif
}`;

const DEPTH_V = /* glsl */`${PLACE} varying vec3 vW; varying vec2 vF; varying float vOwn; invariant gl_Position; void main() { stone(); vW = place(position); vF = iFx.xz; vOwn = iFx.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const DEPTH_F = /* glsl */`precision highp sampler3D; uniform vec3 uKey; varying vec3 vW; varying vec2 vF; varying float vOwn; uniform sampler3D uN0, uN1; uniform vec4 uNs; ${SAND}
void main() { 
#ifdef SHADE
  if (!inLight(vW, vOwn, uKey)) discard;
#endif
  float veil = veilOf(vW, vF.x, vOwn); if (veil > .002 && grainOf(vW, vF.y, veil) < 0.) discard; float d = gl_FragCoord.z; vec4 v = fract(d * vec4(1., 255., 65025., 16581375.)); v -= v.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.); gl_FragColor = v; }`;

export function makeStone({ noise, pics, low = false }) {
  const uniforms = { uStones: { value: null }, uN0: { value: noise.a }, uN1: { value: noise.b }, uN: { value: noise.N }, uNs: { value: new THREE.Vector4(...noise.enc) }, uTime: { value: 0 }, uClear: { value: 1 }, uEye: { value: new THREE.Vector3(0, -1, 2) }, uPool: { value: new THREE.Vector4(0, 0, .60, 1.8) }, uPics: { value: pics || null }, uFog: { value: new THREE.Color('#0b0d16') }, uBump: { value: 1 }, uEmber: { value: 0 }, uAmb: { value: 1 }, uHall: { value: new THREE.Vector3(1, 1, .055) }, uBreath: { value: 0 }, uAo: { value: null }, uSoft: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, ...lightUniforms(), ...roomUniforms(), ...winUniforms, ...fxUniforms };
  const make = picture => {
    const m = new THREE.ShaderMaterial({ uniforms: picture ? { ...uniforms, uStones: { value: null } } : uniforms, vertexShader: VERT, fragmentShader: FRAG, defines: { ...(low ? { LOW: 1 } : {}), ...(picture ? { PICTURE: 1 } : {}) } });
    // the depth of every stone is laid down first (see post.js), so that only what is seen is ever shaded
    if (!picture) m.depthWrite = false;
    if (picture) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
    return m;
  };
  const depth = new THREE.ShaderMaterial({ defines: { SHADE: 1 }, uniforms, vertexShader: DEPTH_V, fragmentShader: DEPTH_F });
  const first = new THREE.ShaderMaterial({ uniforms, vertexShader: DEPTH_V, fragmentShader: DEPTH_F, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 });
  const stone = make(false), picture = make(true);
  /** The last resort of a slow machine: the plain version of the same stone. */
  const lower = on => { if (!!stone.defines.LOW === on) return; for (const m of [stone, picture]) { if (on) m.defines.LOW = 1; else delete m.defines.LOW; m.needsUpdate = true; } };
  return { stone, picture, depth, first, uniforms, lower };
}
