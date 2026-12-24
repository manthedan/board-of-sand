// The room the labyrinth stands in: night, one great light, a window far off. And its hours: the floor where a player lands
// has a lamp up on the left, and that is how the hall is described here; every floor further out it is a little later.
import * as THREE from 'three';
import { clamp } from '../lib.js';

/** The room as reflections see it, written down as a function, so that polished stone mirrors it at any
    sharpness without a texture. r: unit direction, ro: roughness. Shared by stone.js and by environment().
    uRoom: floor, night, glow around the lamp, where the lamp hangs, panes, cold light at the horizon, embers behind you; then what
    reaches a stone from below, from the left, from the right. */
export const ROOM = /* glsl */`
uniform vec3 uRoom[10];
float pane(float x, float h, float s) { return 1. - smoothstep(h - s, h + s, abs(x)); }
vec3 room(vec3 r, float ro) {
  float s = .012 + ro * .55, up = r.z * .5 + .5;
  vec3 c = mix(uRoom[0], uRoom[1], smoothstep(.35, .95, up));                    // a floor that gives a little back, and night above
  float g = max(0., dot(r, uRoom[3])); c += uRoom[2] * (.55 * pow(g, mix(22., 5., ro)) + .10 * g * g);   // the glow around the lamp
  vec2 q = r.xy / max(r.z, .05);                                                                            // the window: two by three panes
  if (r.z > .05) {
    vec2 w = (q - vec2(.50, 1.02)) * mat2(.985, -.17, .17, .985); float k = pane(w.x, .17, s) * pane(w.y, .36, s);
    k *= 1. - (1. - smoothstep(.006, .010 + s, abs(w.x))) * max(0., 1. - ro * 3.) ; k *= 1. - (1. - smoothstep(.006, .010 + s, abs(abs(w.y) - .125))) * max(0., 1. - ro * 3.);
    c += uRoom[4] * k * 2.3 * (.10 / (.10 + ro * ro));
  }
  float low = 1. - smoothstep(0., .18 + ro * .5, abs(r.z - .20)); c += uRoom[5] * low * smoothstep(.3, 1., r.y) * .85;   // cold light behind the furthest boards
  c += uRoom[6] * low * smoothstep(.35, 1., -r.y) * .5;                                            // embers behind you
  return c;
}`;
export const roomUniforms = () => ({ uRoom: { value: Array.from({ length: 10 }, (_, i) => new THREE.Vector3().fromArray(LAMP, AT.room + i * 3)) } });

/** The same room for materials that are not ours (three.js wants a picture of it). */
export function environment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: roomUniforms(), vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; ${ROOM} void main(){ vec3 r = normalize(p); gl_FragColor = vec4(room(r, .05) * 1.6 + vec3(1., .72, .42) * 9. * smoothstep(.985, .995, dot(r, normalize(vec3(-.42, .52, .75)))), 1.); }` })));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02, .1, 100).texture; g.dispose(); return t;
}

/* ---------- the hours ----------
   Fourteen floors make a round: lamp, last dark, first grey, rose, morning gold, forenoon, noon, afternoon, amber, dusk, moon, and then
   (or, going inwards: ember first) starlight, water, ember, lamp. It is always one great light in a dark hall. What changes is where that light
   hangs, how strong it is and what the dark is made of; never a filter over the picture, and never so low that a shadow hides a board. */
const lin = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; }, unit = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const sun = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]; };
/** Where things stand in the list of numbers that is an hour. */
export const AT = { key: 0, way: 3, rim: 6, rimWay: 9, room: 12, fog: 42, clear: 45, air: 48, pool: 49, bloom: 52, expo: 53 }, WIDE = 54;
const LEFT = [-2.4, 2.6, .6], RIGHT = [2.4, 2.6, .5];
/** o: key [colour, strength], sun [azimuth, height] in degrees, rim [colour, strength, side], room: ten colours as above without the lamp's place,
    fog: colour of lit air, clear: colour of far away on a phone, air: how thick, pool [how wide the light falls, how wide it fades, what is left outside], bloom, expo. */
const hour = o => { const way = o.way || sun(...o.sun); return new Float32Array([...lin(...o.key), ...way, ...lin(o.rim[0], o.rim[1]), ...unit(...(o.rim[2] || RIGHT)), ...o.floor, ...o.night, ...o.glow, ...(o.hangs || way), ...o.panes, ...o.horizon, ...o.embers, ...o.below, ...o.left, ...o.right, ...o.fog, ...lin(o.clear), o.air ?? 1, ...(o.pool || [1, 1, .055]), o.bloom ?? .10, o.expo ?? 1]); };
export const LAMP = hour({ key: ['#ffd4a4', 6.5], way: unit(-2.5, 1.35, 2.35), rim: ['#86a8f2', 1.3], floor: [.034, .021, .013], night: [.011, .017, .034], glow: [1, .56, .24], hangs: unit(-.42, .52, .75), panes: [.50, .74, 1.25], horizon: [.16, .25, .48], embers: [.30, .15, .065], below: [.066, .040, .025], left: [.080, .066, .060], right: [.062, .082, .128], fog: [.030, .043, .078], clear: '#0b0d16' });
const HOURS = [LAMP,
  /* last dark */ hour({ key: ['#bdb4e2', 3.7], sun: [132, 46], rim: ['#6f7fe0', 1.2], floor: [.020, .018, .022], night: [.013, .013, .036], glow: [.44, .32, .42], panes: [.36, .44, 1.0], horizon: [.16, .18, .56], embers: [.26, .11, .05], below: [.046, .034, .036], left: [.064, .056, .078], right: [.056, .062, .118], fog: [.030, .032, .078], clear: '#0b0b18', air: 1.2, pool: [.95, .95, .05], expo: 1.24 }),
  /* first grey */ hour({ key: ['#e6e8ea', 5.0], sun: [66, 40], rim: ['#aab6c6', 1.4, LEFT], floor: [.030, .030, .031], night: [.032, .036, .043], glow: [.68, .72, .78], panes: [.78, .88, 1.02], horizon: [.42, .46, .52], embers: [.14, .11, .10], below: [.056, .054, .053], left: [.094, .096, .100], right: [.098, .104, .114], fog: [.058, .064, .074], clear: '#13151a', air: 1.6, pool: [1.05, 1.1, .065], expo: 1.12 }),
  /* rose */ hour({ key: ['#ffb8a0', 6.8], sun: [33, 28], rim: ['#8f8ade', 1.7, LEFT], floor: [.040, .022, .022], night: [.026, .022, .048], glow: [1, .46, .36], panes: [1.35, .66, .60], horizon: [.72, .27, .27], embers: [.20, .10, .12], below: [.064, .040, .040], left: [.080, .066, .096], right: [.120, .072, .076], fog: [.080, .042, .058], clear: '#170f18', air: 1.4, pool: [1.1, 1.15, .065], bloom: .13 }),
  /* morning gold */ hour({ key: ['#ffcd80', 8.0], sun: [38, 31], rim: ['#8fb0ec', 1.4, LEFT], floor: [.046, .030, .015], night: [.026, .030, .044], glow: [1.1, .68, .28], panes: [1.6, 1.08, .52], horizon: [.86, .52, .18], embers: [.22, .14, .08], below: [.076, .052, .030], left: [.082, .080, .096], right: [.124, .094, .062], fog: [.088, .062, .038], clear: '#17130f', air: 1.7, pool: [1.15, 1.2, .07], bloom: .135 }),
  /* forenoon */ hour({ key: ['#ffe4b8', 8.3], sun: [32, 46], rim: ['#a4bef0', 1.4, LEFT], floor: [.048, .038, .026], night: [.040, .044, .054], glow: [1.05, .80, .50], panes: [1.6, 1.32, .92], horizon: [.62, .50, .32], embers: [.18, .14, .10], below: [.086, .068, .048], left: [.094, .094, .104], right: [.118, .104, .086], fog: [.092, .078, .056], clear: '#191714', air: 1.9, pool: [1.2, 1.25, .08], bloom: .12, expo: .95 }),
  /* noon */ hour({ key: ['#fff3e0', 8.8], sun: [14, 64], rim: ['#bccff2', 1.6, LEFT], floor: [.052, .046, .038], night: [.054, .056, .062], glow: [1, .92, .78], panes: [1.6, 1.5, 1.35], horizon: [.46, .46, .46], embers: [.14, .13, .11], below: [.092, .080, .064], left: [.108, .106, .106], right: [.108, .110, .116], fog: [.090, .085, .075], clear: '#1b1a19', air: 1.5, pool: [1.2, 1.3, .09], bloom: .12, expo: .90 }),
  /* afternoon */ hour({ key: ['#ffe2ac', 8.3], sun: [148, 49], rim: ['#a8b8ee', 1.4], floor: [.050, .036, .022], night: [.040, .040, .050], glow: [1.05, .76, .42], panes: [1.2, 1.1, 1.0], horizon: [.56, .42, .30], embers: [.24, .16, .09], below: [.088, .064, .042], left: [.116, .096, .070], right: [.090, .092, .108], fog: [.094, .074, .050], clear: '#191611', air: 1.8, pool: [1.15, 1.2, .08], bloom: .12, expo: .95 }),
  /* amber */ hour({ key: ['#ffb060', 7.8], sun: [154, 29], rim: ['#9f93e0', 1.6], floor: [.046, .024, .010], night: [.024, .020, .036], glow: [1.1, .52, .16], panes: [.70, .62, 1.0], horizon: [.62, .26, .12], embers: [.40, .17, .06], below: [.078, .044, .022], left: [.112, .070, .044], right: [.078, .068, .106], fog: [.082, .046, .028], clear: '#150e0e', air: 1.5, pool: [1.1, 1.1, .065], bloom: .135 }),
  /* dusk */ hour({ key: ['#eca6b8', 5.6], sun: [166, 30], rim: ['#7f88e6', 1.8], floor: [.026, .017, .022], night: [.020, .018, .048], glow: [.70, .36, .46], panes: [.46, .48, 1.05], horizon: [.34, .18, .42], embers: [.26, .10, .10], below: [.050, .036, .042], left: [.084, .058, .076], right: [.062, .066, .124], fog: [.044, .032, .070], clear: '#0f0c19', air: 1.25, pool: [1, 1.05, .06], bloom: .12, expo: 1.12 }),
  /* moon */ hour({ key: ['#dfe8ff', 6.6], sun: [52, 44], rim: ['#5f7fd4', .8, LEFT], floor: [.013, .016, .024], night: [.007, .012, .030], glow: [.50, .64, 1], panes: [.60, .82, 1.40], horizon: [.07, .13, .32], embers: [.14, .07, .05], below: [.026, .028, .037], left: [.034, .043, .070], right: [.046, .060, .100], fog: [.020, .030, .060], clear: '#070a13', air: 1.2, pool: [1, 1, .04], bloom: .12, expo: 1.10 }),
  /* starlight */ hour({ key: ['#aebfe8', 2.7], sun: [152, 58], rim: ['#6d86d8', 1.0], floor: [.010, .013, .021], night: [.010, .016, .038], glow: [.26, .34, .56], panes: [.28, .42, .90], horizon: [.06, .11, .30], embers: [.10, .05, .05], below: [.034, .036, .048], left: [.052, .062, .094], right: [.052, .070, .116], fog: [.015, .025, .058], clear: '#05070f', air: 1, pool: [.92, .92, .035], bloom: .11, expo: 1.30 }),
  /* under water */ hour({ key: ['#c2ecdc', 5.4], sun: [165, 62], rim: ['#4b9ccc', 1.6], floor: [.012, .028, .026], night: [.012, .036, .046], glow: [.34, .86, .76], panes: [.28, .95, 1.0], horizon: [.05, .30, .32], embers: [.04, .10, .09], below: [.032, .052, .046], left: [.060, .090, .084], right: [.058, .088, .108], fog: [.012, .052, .056], clear: '#04100f', air: 1.6, pool: [1, 1, .055], bloom: .13, expo: 1.12 }),
  /* ember */ hour({ key: ['#ff9a58', 6.2], sun: [170, 32], rim: ['#7d78c8', 1.2], floor: [.080, .030, .010], night: [.014, .010, .016], glow: [1, .36, .09], panes: [.26, .34, .72], horizon: [.22, .10, .12], embers: [.80, .24, .06], below: [.094, .042, .018], left: [.100, .054, .034], right: [.062, .054, .084], fog: [.052, .024, .018], clear: '#110909', air: 1.3, pool: [.95, 1, .05], bloom: .13, expo: 1.06 })];
/** Under the well (descent.js) no hour comes round again: there it only gets later. Under water, starlight, moon, and then: */
const LAPIS = hour({ key: ['#8fa4ff', 5.0], sun: [150, 42], rim: ['#b05fd0', 1.5], floor: [.012, .010, .030], night: [.010, .008, .040], glow: [.36, .32, 1], panes: [.30, .42, 1.3], horizon: [.16, .08, .40], embers: [.20, .06, .16], below: [.036, .032, .058], left: [.056, .054, .102], right: [.064, .054, .122], fog: [.020, .016, .070], clear: '#07061a', air: 1.4, pool: [.95, .95, .04], bloom: .13, expo: 1.22 });
const ASH = hour({ key: ['#ffab8a', 4.7], sun: [170, 30], rim: ['#94382a', 1.9], floor: [.052, .015, .009], night: [.012, .008, .011], glow: [.72, .23, .11], panes: [.30, .17, .22], horizon: [.30, .08, .06], embers: [.90, .20, .05], below: [.084, .033, .020], left: [.074, .040, .034], right: [.062, .040, .044], fog: [.046, .014, .014], clear: '#0d0505', air: 1.5, pool: [.92, .95, .045], bloom: .14, expo: 1.16 });
/** Where a tablet lies: the light comes off the gold. */
const GOLD = hour({ key: ['#ffc566', 6.2], sun: [196, 30], rim: ['#ffd98a', 1.7], floor: [.16, .086, .022], night: [.009, .008, .012], glow: [1.2, .74, .22], panes: [.50, .36, .20], horizon: [.50, .30, .08], embers: [1.1, .62, .16], below: [.150, .094, .036], left: [.112, .080, .044], right: [.100, .076, .052], fog: [.066, .042, .018], clear: '#0e0904', air: 1.5, pool: [1, 1, .05], bloom: .15, expo: 1.04 });
/** The light on floor d of a shaft. The one without a bottom begins again after five. */
export const deepHour = (d, floors) => (floors && d >= floors ? GOLD : [HOURS[12], HOURS[11], HOURS[10], LAPIS, ASH, HOURS[11]][floors ? Math.min(5, d - 1) : (d - 1) % 5]);
/** Air a cell can bring (slot.air, see window.js): the cold end, and a flame as tall as a house. */
export const COLD = hour({ key: ['#b8caff', 5.0], sun: [118, 44], rim: ['#5f80e0', 1.5], floor: [.010, .013, .022], night: [.006, .012, .034], glow: [.20, .30, .62], panes: [.44, .66, 1.40], horizon: [.06, .13, .36], embers: [.05, .04, .06], below: [.028, .034, .052], left: [.044, .056, .096], right: [.050, .072, .132], fog: [.014, .028, .070], clear: '#050812', air: 1.2, pool: [.9, .85, .035], bloom: .11, expo: 1.14 });
export const FLAME = hour({ key: ['#ffa85c', 8.4], sun: [146, 42], rim: ['#c07a86', 1.1], floor: [.090, .040, .014], night: [.022, .013, .012], glow: [1.5, .62, .17], panes: [.36, .40, .70], horizon: [.40, .19, .09], embers: [.80, .30, .08], below: [.120, .058, .024], left: [.136, .078, .042], right: [.092, .070, .066], fog: [.078, .036, .016], clear: '#160c07', air: 1.5, pool: [1.05, 1.05, .06], bloom: .15 });
export const ROUND = HOURS.length;
const wrap = h => ((h % ROUND) + ROUND) % ROUND;
/** a on its way to b. The directions are turned, not cut across. */
export function blend(a, b, t, out) { for (let i = 0; i < WIDE; i++) out[i] = a[i] + (b[i] - a[i]) * t; for (const o of [AT.way, AT.rimWay, AT.room + 9]) { const l = Math.hypot(out[o], out[o + 1], out[o + 2]) || 1; out[o] /= l; out[o + 1] /= l; out[o + 2] /= l; } return out; }
/** The hour h floors out from the lamp. */
export function hourAt(h, out) { const i = Math.floor(h); return blend(HOURS[wrap(i)], HOURS[wrap(i + 1)], clamp(h - i), out); }

const SPAN = 1.65, NEAR = .1, FAR = 9;
/** One lamp that throws shadows, and moonlight that does not. */
export function lamps(scene, size = 2048) {
  const key = new THREE.DirectionalLight('#ffd4a4', 6.5); key.position.set(-2.5, 1.35, 2.35); key.castShadow = true; const far = key.position.length();
  const S = key.shadow, c = S.camera; c.left = c.bottom = -SPAN; c.right = c.top = SPAN; c.near = NEAR; c.far = FAR; S.bias = -.0006; S.normalBias = .006; S.radius = 3;
  const rim = new THREE.DirectionalLight('#86a8f2', 1.3); rim.position.set(2.4, 2.6, .5);
  const L = { key, rim, size: 0, warmth: 1,
    // our own depth target: one texture to measure how far the blocker is, one to filter against in hardware
    resize(n) {
      if (n === L.size) return; L.size = n; S.map?.depthTexture?.dispose(); S.map?.dispose(); S.mapSize.set(n, n);
      const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.LinearFilter; d.compareFunction = THREE.LessEqualCompare;
      S.map = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d }); S.camera.updateProjectionMatrix(); L.stale = true;
    },
    /** The lamp hangs on a chain: it swings a little with your hand. h: the hour. sway: how a tall flame leans. */
    aim(look, h = LAMP, sx = 0, sy = 0) { key.position.set(h[AT.way] * far + look.x * .5 + sx, h[AT.way + 1] * far - look.y * .4 + sy, h[AT.way + 2] * far); },
    /** Colours of the hour. dusk: how far the room steps back for a board that brings its own light. */
    tune(h, dusk = 0) {
      const set = (l, o, k) => { const m = Math.max(h[o], h[o + 1], h[o + 2]) || 1; l.color.setRGB(h[o] / m, h[o + 1] / m, h[o + 2] / m); l.intensity = m * k; }; set(key, AT.key, 1 - dusk); set(rim, AT.rim, 1 - dusk * .25);
      rim.position.set(h[AT.rimWay], h[AT.rimWay + 1], h[AT.rimWay + 2]).multiplyScalar(3.57);
    },
    /** Hand the light to a set of uniforms (LIT below). */
    into(u) {
      u.uShRaw.value = S.map.texture; u.uShCmp.value = S.map.depthTexture; u.uShM.value = S.matrix; u.uShP.value.set(1 / L.size, .12 * (FAR - NEAR) / (2 * SPAN), 2 * SPAN / L.size, (FAR - NEAR));
      u.uKey.value.copy(key.position).normalize(); u.uKeyC.value.copy(key.color).multiplyScalar(key.intensity * L.warmth); u.uRim.value.copy(rim.position).normalize(); u.uRimC.value.copy(rim.color).multiplyScalar(rim.intensity);
    },
    /** The colours alone, without shadows and without the wander. */
    plain(u) { u.uKey.value.copy(key.position).normalize(); u.uKeyC.value.copy(key.color).multiplyScalar(key.intensity); u.uRim.value.copy(rim.position).normalize(); u.uRimC.value.copy(rim.color).multiplyScalar(rim.intensity); },
    /** A flame is never quite still: a slow wander you feel and do not see. more: a great flame, close by. */
    flicker(t, still, more = 0) { const s = t * .001; L.warmth = still ? 1 : 1 + more * (.13 * Math.sin(s * 2.1 + 1.7 * Math.sin(s * .9)) * Math.sin(s * .53 + 1) + .07 * Math.sin(s * 9.1 + 2.3 * Math.sin(s * 3.1)) - .05) + .022 * Math.sin(s * 1.7) * Math.sin(s * .61 + 1.3) + .012 * Math.sin(s * 5.3 + 2 * Math.sin(s * .83)) * Math.sin(s * .37); },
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
