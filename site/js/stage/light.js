// The room the labyrinth stands in: night, one lamp up on the left, a moonlit window far off on the right.
import * as THREE from 'three';

/** The room as reflections see it, written down as a function, so that polished stone mirrors it at any
    sharpness without a texture. r: unit direction, ro: roughness. Shared by stone.js and by environment(). */
export const ROOM = /* glsl */`
float pane(float x, float h, float s) { return 1. - smoothstep(h - s, h + s, abs(x)); }
vec3 room(vec3 r, float ro) {
  float s = .012 + ro * .55, up = r.z * .5 + .5;
  vec3 c = mix(vec3(.034, .021, .013), vec3(.011, .017, .034), smoothstep(.35, .95, up));                    // a floor that gives a little back, and night above
  float g = max(0., dot(r, normalize(vec3(-.42, .52, .75)))); c += vec3(1., .56, .24) * (.55 * pow(g, mix(22., 5., ro)) + .10 * g * g);   // the glow around the lamp
  vec2 q = r.xy / max(r.z, .05);                                                                            // the window: two by three panes
  if (r.z > .05) {
    vec2 w = (q - vec2(.50, 1.02)) * mat2(.985, -.17, .17, .985); float k = pane(w.x, .17, s) * pane(w.y, .36, s);
    k *= 1. - (1. - smoothstep(.006, .010 + s, abs(w.x))) * max(0., 1. - ro * 3.) ; k *= 1. - (1. - smoothstep(.006, .010 + s, abs(abs(w.y) - .125))) * max(0., 1. - ro * 3.);
    c += vec3(.50, .74, 1.25) * k * 2.3 * (.10 / (.10 + ro * ro));
  }
  float low = 1. - smoothstep(0., .18 + ro * .5, abs(r.z - .20)); c += vec3(.16, .25, .48) * low * smoothstep(.3, 1., r.y) * .85;   // cold light behind the furthest boards
  c += vec3(.30, .15, .065) * low * smoothstep(.35, 1., -r.y) * .5;                                            // embers behind you
  return c;
}`;

/** The same room for materials that are not ours (three.js wants a picture of it). */
export function environment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; ${ROOM} void main(){ vec3 r = normalize(p); gl_FragColor = vec4(room(r, .05) * 1.6 + vec3(1., .72, .42) * 9. * smoothstep(.985, .995, dot(r, normalize(vec3(-.42, .52, .75)))), 1.); }` })));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02, .1, 100).texture; g.dispose(); return t;
}

const SPAN = 1.65, NEAR = .1, FAR = 9;
/** One lamp that throws shadows, and moonlight that does not. */
export function lamps(scene, size = 2048) {
  const key = new THREE.DirectionalLight('#ffd4a4', 6.5); key.position.set(-2.5, 1.35, 2.35); key.castShadow = true;
  const S = key.shadow, c = S.camera; c.left = c.bottom = -SPAN; c.right = c.top = SPAN; c.near = NEAR; c.far = FAR; S.bias = -.0006; S.normalBias = .006; S.radius = 3;
  const rim = new THREE.DirectionalLight('#86a8f2', 1.3); rim.position.set(2.4, 2.6, .5);
  const L = { key, rim, size: 0, warmth: 1,
    // our own depth target: one texture to measure how far the blocker is, one to filter against in hardware
    resize(n) {
      if (n === L.size) return; L.size = n; S.map?.depthTexture?.dispose(); S.map?.dispose(); S.mapSize.set(n, n);
      const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.LinearFilter; d.compareFunction = THREE.LessEqualCompare;
      S.map = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d }); S.camera.updateProjectionMatrix(); L.stale = true;
    },
    /** The lamp hangs on a chain: it swings a little with your hand. */
    aim(look) { key.position.set(-2.5 + look.x * .5, 1.35 - look.y * .4, 2.35); },
    /** Hand the light to a set of uniforms (LIT below). */
    into(u) {
      u.uShRaw.value = S.map.texture; u.uShCmp.value = S.map.depthTexture; u.uShM.value = S.matrix; u.uShP.value.set(1 / L.size, .12 * (FAR - NEAR) / (2 * SPAN), 2 * SPAN / L.size, (FAR - NEAR));
      u.uKey.value.copy(key.position).normalize(); u.uKeyC.value.copy(key.color).multiplyScalar(key.intensity * L.warmth); u.uRim.value.copy(rim.position).normalize(); u.uRimC.value.copy(rim.color).multiplyScalar(rim.intensity);
    },
    /** A flame is never quite still: a slow wander you feel and do not see. */
    flicker(t, still) { const s = t * .001; L.warmth = still ? 1 : 1 + .022 * Math.sin(s * 1.7) * Math.sin(s * .61 + 1.3) + .012 * Math.sin(s * 5.3 + 2 * Math.sin(s * .83)) * Math.sin(s * .37); },
  };
  L.resize(size); scene.add(key, key.target, rim); return L;
}
export const lightUniforms = () => ({ uShRaw: { value: null }, uShCmp: { value: null }, uShM: { value: new THREE.Matrix4() }, uShP: { value: new THREE.Vector4() }, uKey: { value: new THREE.Vector3(0, 0, 1) }, uKeyC: { value: new THREE.Color() }, uRim: { value: new THREE.Vector3(1, 0, 0) }, uRimC: { value: new THREE.Color() } });

/** Shadows that are sharp where a stone stands and soft where its shadow ends. */
export const LIT = /* glsl */`
uniform sampler2D uShRaw; uniform highp sampler2DShadow uShCmp; uniform mat4 uShM; uniform vec4 uShP; uniform vec3 uKey, uKeyC, uRim, uRimC;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 vogel(int i, float n, float th) { float a = float(i) * 2.39996323 + th; return sqrt((float(i) + .5) / n) * vec2(cos(a), sin(a)); }
float far4(vec4 v) { return dot(v, vec4(1., 1. / 255., 1. / 65025., 1. / 16581375.)); }
vec3 shadowAt(vec3 w) { return (uShM * vec4(w, 1.)).xyz; }
float edgeOf(vec2 q) { vec2 e = abs(q - .5); return 1. - smoothstep(.46, .5, max(e.x, e.y)); }
float shadow1(vec3 w) { vec3 q = shadowAt(w); return q.z >= 1. ? 1. : mix(1., texture(uShCmp, vec3(q.xy, q.z - .0008)), edgeOf(q.xy)); }
/** x: how much of the lamp is seen, y: how wide the edge of the shadow is there, in texels (99 where nothing is in the way). */
vec2 shade(vec3 w, vec3 n, float th, int seek, int tap) {
  float sl = sqrt(1. - pow(clamp(dot(n, uKey), 0., 1.), 2.)); vec3 q = shadowAt(w + n * uShP.z * (.5 + 1.6 * sl)); float e = edgeOf(q.xy); if (e <= 0. || q.z >= 1.) return vec2(1., 99.);
  float R = .030, b = 0., k = 0., z = q.z - .00016;
  for (int i = 0; i < seek; i++) { float d = far4(texture(uShRaw, q.xy + vogel(i, float(seek), th) * R)); if (d < z) { b += d; k += 1.; } }
  if (k < .5) return vec2(1., 99.);
  float pen = clamp((z - b / k) * uShP.y, uShP.x * 1.2, R), s = 0.;
  for (int i = 0; i < tap; i++) s += texture(uShCmp, vec3(q.xy + vogel(i, float(tap), th + 1.) * pen, z));
  return vec2(mix(1., s / float(tap), e), pen / uShP.x);
}
/** Close to the foot of a stone the edge is crisp: a few taps, no wider than pen texels. */
float crisp(vec3 w, vec3 n, float th, float pen) {
  float sl = sqrt(1. - pow(clamp(dot(n, uKey), 0., 1.), 2.)), s = 0.; vec3 q = shadowAt(w + n * uShP.z * (.5 + 1.6 * sl)); float e = edgeOf(q.xy); if (e <= 0. || q.z >= 1.) return 1.;
  for (int i = 0; i < 9; i++) s += texture(uShCmp, vec3(q.xy + vogel(i, 9., th) * pen * uShP.x, q.z - .00016)); return mix(1., s / 9., e);
}`;
