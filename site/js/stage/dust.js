// Dust in the lamplight. The motes hang in the labyrinth itself, at every scale: when you fall they swell and rush past,
// and finer ones come up out of the dark to take their place, so there is always air between you and the stone.
import * as THREE from 'three';
import { WINDOW, winUniforms } from './window.js';

const LAYERS = 3, SMALL = 1.4, mid = new THREE.Vector3(0, 0, .55), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();   // each layer is a box of air that repeats; they are an octave apart

export class Dust {
  constructor(stage) {
    this.stage = stage; const each = stage.low ? 60 : 150, n = each * LAYERS, a = new Float32Array(n * 4), b = new Float32Array(n * 2); let s = 7; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; return s / 4294967296; };
    for (let i = 0; i < n; i++) { a.set([rnd(), rnd(), rnd(), rnd()], i * 4); b.set([i % LAYERS, rnd() ** 3], i * 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
    this.box = Array.from({ length: LAYERS }, (_, i) => new THREE.Vector4(rnd(), rnd(), rnd(), SMALL * 2 ** i)); const M = stage.mats.uniforms;
    this.u = { uBox: { value: this.box }, uGo: { value: new THREE.Vector4(0, 0, 0, 1) }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: 2 }, uKey: M.uKey, uKeyC: M.uKeyC, uEye: M.uEye, uShCmp: M.uShCmp, uShM: M.uShM, uMid: { value: mid }, ...winUniforms };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: /* glsl */`
      attribute vec4 a; attribute vec2 b; uniform vec4 uBox[${LAYERS}], uGo; uniform float uT, uFocus; uniform vec2 uRes; uniform vec3 uKey, uKeyC, uEye, uMid; uniform highp sampler2DShadow uShCmp; uniform mat4 uShM; varying vec2 q; varying vec3 c; varying float ring; ${WINDOW}
      void main() {
        vec4 B = uBox[int(b.x + .5)]; vec3 r = fract(a.wxy * vec3(91.7, 47.3, 73.1)), way = sin(uT * (.05 + .09 * r) + r.zxy * 40.) * .035 + sin(uT * (.21 + .2 * r.yzx) + r * 60.) * .006, X = (fract(a.xyz + B.xyz + way) - .5) * B.w + uMid;
        float d = distance(X, uEye), S = B.w, fade = smoothstep(${SMALL.toFixed(2)}, ${(SMALL * 1.8).toFixed(2)}, S) * (1. - smoothstep(${(SMALL * 4.4).toFixed(2)}, ${(SMALL * 8).toFixed(2)}, S)) * smoothstep(.10, .45, d) * smoothstep(-.02, .06, X.z);
        vec3 s = (uShM * vec4(X, 1.)).xyz; float lit = max(abs(s.x - .5), abs(s.y - .5)) > .49 || s.z >= 1. ? 1. : textureLod(uShCmp, vec3(s.xy, s.z - .001), 0.), beam = 1. - smoothstep(.30, 1.35, length(X - uKey * dot(X, uKey)));
        // light comes through a mote more than off it; and each one turns, and now and then shows the lamp a flat side
        float mu = dot(normalize(X - uEye), uKey), ph = .35 + .9 * pow(max(0., .5 + .5 * mu), 3.), glint = pow(max(0., sin(uT * (.3 + 1.1 * r.x) + r.y * 50.)), 24.) * 3.;
        vec4 p = projectionMatrix * viewMatrix * vec4(X, 1.), p0 = projectionMatrix * viewMatrix * vec4((X - uGo.xyz) / uGo.w, 1.); if (fade <= 0. || p.w < .05 || p0.w < .05) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float f = projectionMatrix[1][1] * uRes.y * .5, grain = S * (.00028 + .0011 * b.y) * f / p.w, coc = abs(1. / p.w - 1. / uFocus) * f * .0042, size = max(grain, .75) + coc, cover = min(1., grain * grain / .5) * .55 / (size * size) + .0; ring = clamp(coc / size, 0., 1.) * step(1.5, size);
        vec2 go = (p.xy / p.w - p0.xy / p0.w) * uRes * .5; float len = length(go); vec2 dir = len > .01 ? go / len : vec2(1., 0.); vec2 px = dir * (position.x * (size + .5 + len * .5)) + vec2(-dir.y, dir.x) * position.y * (size + .5);
        q = position.xy; c = uKeyC * windows(X, 0.) * lit * beam * ph * fade * (cover + .0) * (1. + glint) * 5. * size / (size + len * .5); gl_Position = vec4(p.xy + px / uRes * 2. * p.w, p.zw);
      }`, fragmentShader: /* glsl */`varying vec2 q; varying vec3 c; varying float ring; void main() { float r = length(q), m = mix(exp(-r * r * 3.) * (1. - r), (1. - smoothstep(.82, 1., r)) * (.55 + .45 * r * r), ring); if (m <= 0.) discard; gl_FragColor = vec4(min(c * m, vec3(3.)), 0.); }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.matrixAutoUpdate = false; stage.scene.add(this.mesh); this.was = new THREE.Matrix4(); this.place = null; this.slot = undefined;
  }
  /** Carry the air along with the labyrinth: whatever the stones did since the last picture, the motes do too. */
  frame() {
    const S = this.stage, c = S.cam, on = !S.reduced && !(S.aleph && S.aleph.on) && !!c.place; this.mesh.visible = on; if (!on) { this.place = null; return; }
    const u = this.u, go = u.uGo.value; if (this.at === S.now) return; this.at = S.now; go.set(0, 0, 0, 1); u.uT.value = S.now / 1000 % 5000; u.uRes.value.set(S.lens.w || S.W, S.lens.h || S.H); u.uFocus.value = S.focusAt || S.dist;
    if (c.slot) {
      const W = S.rail3(c.place, c.slot, c.t);
      if (this.place === c.place.core && this.slot === c.slot) { m1.copy(W).multiply(m2.copy(this.was).invert()); const e = m1.elements, k = Math.cbrt(Math.abs(m1.determinant())); if (k > .2 && k < 5) go.set(e[12], e[13], e[14], k); }
      this.was.copy(W);
    }
    this.place = c.place.core; this.slot = c.slot; const k = go.w; if (k === 1 && !go.x && !go.y) return;
    for (const b of this.box) { b.w *= k; b.x += ((k - 1) * mid.x + go.x) / b.w; b.y += ((k - 1) * mid.y + go.y) / b.w; b.z += ((k - 1) * mid.z + go.z) / b.w; b.x -= Math.floor(b.x); b.y -= Math.floor(b.y); b.z -= Math.floor(b.z); const top = SMALL * 2 ** LAYERS; while (b.w >= top) b.w /= 2 ** LAYERS; while (b.w < SMALL) b.w *= 2 ** LAYERS; }
  }
}
