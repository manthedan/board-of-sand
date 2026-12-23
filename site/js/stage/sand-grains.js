// A hundred thousand grains, moved on the GPU. They are either a board falling to pieces or the title.
// Falling: the last frame and its depth are kept; stone that has not let go yet is still that picture, grain for grain,
// and what has let go falls, heaps, slides down the slope of the heap and pours over the edge of the slab.
import * as THREE from 'three';
import { LAMP } from './sand-motes.js';

const QUAD = 'varying vec2 uv_; void main(){ uv_ = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const HASH = /* glsl */`
precision highp float; precision highp sampler3D; uniform sampler3D uNoise; uniform float uT, uDt;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h3(vec2 p) { return vec3(h1(p), h1(p + 71.7), h1(p + 153.1)); }
/** When does the stone here let go? In patches, from the middle outwards, high things first. */
float letGo(vec3 p, float h) { vec3 q = vec3(p.xy * 1.1, .37 + uSeed); float n = texture(uNoise, q).r * .62 + texture(uNoise, q * 4.3).r * .3; return uGo.z * clamp((n - .25) * 1.15 + length(p.xy - uGo.xy) * .42 - p.z * .7, 0., 1.4) + h * .05; }
`;
const GO = 'uniform vec3 uGo; uniform float uSeed, uVoid;\n';      // uVoid: 1 for what hangs in the dark with no slab under it (a cube of cubes)
const pass = (frag, uniforms, glsl3 = false) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: 'varying vec2 uv_;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...(glsl3 ? { glslVersion: THREE.GLSL3 } : {}) });

export class Grains {
  constructor(stage, shared, side) {
    const r = this.r = stage.r3, gl = r.getContext(); this.stage = stage; this.side = side; this.mode = null; this.t = 0;
    const float = !!gl.getExtension('EXT_color_buffer_float'), type = float ? THREE.FloatType : THREE.HalfFloatType, near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, type, format: THREE.RGBAFormat };
    this.state = [0, 1].map(() => new THREE.WebGLRenderTarget(side, side, { ...near, count: 2 })); this.skin = new THREE.WebGLRenderTarget(side, side, { ...near, type: THREE.HalfFloatType });
    this.heap = new THREE.WebGLRenderTarget(96, 96, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.shot = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.goal = new THREE.DataTexture(new Float32Array(side * side * 4), side, side, THREE.RGBAFormat, THREE.FloatType); this.goal.needsUpdate = true;
    const u = v => ({ value: v }), U = this.u = { ...shared, uPos: u(null), uVel: u(null), uSkin: u(this.skin.texture), uHeap: u(this.heap.texture), uShot: u(this.shot.texture), uGoal: u(this.goal), uT: u(0), uDt: u(1 / 60), uSeed: u(0), uGo: u(new THREE.Vector3(0, 0, .42)), uN: u(side),
      uBoard: u(new THREE.Matrix4()), uFrom: u(new THREE.Matrix4()), uRays: u(new THREE.Matrix4()), uEye0: u(new THREE.Vector3()), uRes: u(new THREE.Vector2(1, 1)), uClip: u(new THREE.Matrix4()), uSize: u(1), uFade: u(1), uGone: u(-1), uVoid: u(0), uWind: u(new THREE.Vector4()), uMouse: u(new THREE.Vector4(9, 9, 0, 0)), uDepth: u(1), uText: u(new THREE.Vector4()), uFwd: u(new THREE.Vector3()) };
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.room = new THREE.Scene(); this.room.add(this.quad);
    /* the picture: colour, and how far from the eye */
    this.keep = pass(`uniform sampler2D tC, tD; uniform float near, far; void main(){ float x = texture2D(tD, uv_).r * 2. - 1.; gl_FragColor = vec4(min(texture2D(tC, uv_).rgb, vec3(24.)), 2. * near * far / (far + near - x * (far - near))); }`, { tC: u(null), tD: u(null), near: u(.05), far: u(90) });
    /* where every grain starts: on whatever stands there in the picture */
    const SEEK = `${GO}${HASH}uniform sampler2D uShot; uniform float uSide; uniform mat4 uFrom, uRays, uClip, uBoard; uniform vec3 uEye0, uFwd; uniform vec2 uRes;
      vec3 seek(vec2 id, out vec3 col) { vec3 r = h3(id); vec2 b = (uv_ + (r.xy - .5) / uSide - .5) * mix(vec2(1.05, 1.10), vec2(1.3), uVoid) - vec2(0., .02); vec4 w = uBoard * vec4(b, 0., 1.), c = uClip * w; vec2 s = c.xy / c.w * .5 + .5; vec4 k = texture2D(uShot, s); vec4 d = uRays * vec4(s * 2. - 1., 1., 1.); vec3 ray = normalize(d.xyz / d.w - uEye0); vec3 at = uEye0 + ray * k.a / dot(ray, uFwd); col = k.rgb; return (uFrom * vec4(at, 1.)).xyz; }`;
    this.seed = pass(SEEK + `layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oV;
      void main(){ vec2 id = floor(uv_ * uSide); vec3 c, p = seek(id, c); float h = h1(id + 9.3), deep = h1(id + 77.); bool ok = uVoid > .5 ? dot(p, p) < .30 : max(abs(p.x), abs(p.y)) < .515 && p.z > -.09; float go = letGo(p, h); p.z -= max(0., p.z) * pow(deep, 3.) * .8;
        oP = vec4(p, go); oV = vec4((h3(id + 5.) - .5) * .05, ok ? 1. : 0.); }`, { ...U, uSide: u(side) }, true);
    this.dye = pass(SEEK + `void main(){ vec3 c; vec3 p = seek(floor(uv_ * uSide), c); gl_FragColor = vec4(c, p.z); }`, { ...U, uSide: u(side) });
    /* one step of falling */
    this.fall = pass(`${GO}${HASH}` + `uniform sampler2D uPos, uVel, uHeap; uniform float uGone, uSide; layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oV;
      float heap(vec2 p) { return texture(uHeap, p / 1.3 + .5).r; }
      void main(){ vec4 P = texture(uPos, uv_), V = texture(uVel, uv_); vec3 p = P.xyz, v = V.xyz; float life = V.w; vec2 id = floor(uv_ * uSide); float h = h1(id + 3.1), t = uT - P.w;
        if (t > 0. && life > 0.) {
          float on = step(max(abs(p.x), abs(p.y)), .503) * (1. - uVoid), hp = heap(p.xy), bed = on > .5 ? min(hp * .0016, .16) * h * h : mix(-.142, -9., uVoid); vec2 e = vec2(.022, 0.); vec2 slope = vec2(heap(p.xy + e.xy) - heap(p.xy - e.xy), heap(p.xy + e.yx) - heap(p.xy - e.yx));
          v -= mix(vec3(0., 0., 6.5), vec3(0., 3.4, 2.2) * (.6 + .8 * h), uVoid) * uDt; if (uVoid > .5) { vec3 q = vec3(p.xy * 1.6, uSeed + uT * .3); v.xy += (vec2(texture(uNoise, q).b, texture(uNoise, q + .5).b) - .5) * 7. * uDt; life -= uDt * smoothstep(.35, .9, t) * (1.2 + 2. * h); } bool down = p.z <= bed + .004;
          if (down && on > .5) {
            float late = smoothstep(.12, .75, uT); vec3 q = vec3(p.xy * 2.6, uSeed + uT * .35); vec2 n = vec2(texture(uNoise, q).r - texture(uNoise, q + vec3(.03, 0., 0.)).r, texture(uNoise, q).r - texture(uNoise, q + vec3(0., .03, 0.)).r);
            vec2 out_ = p.xy * (1.2 + 1.6 * dot(p.xy, p.xy)); vec2 rill = vec2(n.y, -n.x) * 9. - n * 14.;
            vec2 a = -slope * .045 * (.35 + h) + (out_ * 5.2 + rill * 1.6) * late * (.35 + .9 * h); v.xy += a * uDt; v.xy *= exp(-uDt * mix(7., 1.7, late) * (1.3 - .7 * h)); v.z = max(v.z, 0.) * .2; v.z += length(v.xy) * h1(id + floor(uT * 60.)) * .22 * step(.7, h);
          } else if (down) { v *= exp(-uDt * 16.); v.z = 0.; life -= uDt * (2.2 + 2. * h); }
          else { v.xy += (h3(id + floor(uT * 60.)).xy - .5) * uDt * 1.1; v.xy *= exp(-uDt * .7); }
          p += v * uDt; if (p.z < bed) p.z = mix(p.z, bed, on > .5 ? .55 : 1.);
          if (uT > uGone) life -= uDt * (2.5 + 3. * h);
        }
        oP = vec4(p, P.w); oV = vec4(v, life); }`, { ...U, uSide: u(side) }, true);
    /* one step of the title: every grain has a place in a letter, and the wind has other ideas */
    this.blow = pass(`${GO}${HASH}` + `uniform sampler2D uPos, uVel, uGoal; uniform vec4 uWind, uMouse, uText; uniform float uSide; layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oV;
      vec3 curl(vec3 q) { const float e = .02; float a = texture(uNoise, q).r, b = texture(uNoise, q + vec3(e, 0., 0.)).r, c = texture(uNoise, q + vec3(0., e, 0.)).r, d = texture(uNoise, q + .5).r, f = texture(uNoise, q + .5 + vec3(e, 0., 0.)).r; return vec3(c - a, a - b, d - f) / e; }
      void main(){ vec4 P = texture(uPos, uv_), V = texture(uVel, uv_), G = texture(uGoal, uv_); vec3 p = P.xyz, v = V.xyz; float life = V.w; vec2 id = floor(uv_ * uSide); vec3 r = h3(id); float x = (G.x - uText.x) / uText.z;
        float come = uWind.x * (.06 + x * .5 + r.x * .30), leave = uWind.y < 0. ? 1e6 : uWind.y + (x * .34 + r.y * .30 + (G.y - uText.y) / uText.w * .06); vec3 cu = curl(vec3(p.xy * 1.5 + vec2(-uT * .16, 0.), uT * .07 + r.z * .06));
        if (uT < come) { v = vec3(1.5 + r.x, .12, 0.); p.x = G.x - (1.0 + .9 * r.x) * (.55 + .4 * r.y); p.y = G.y - .30 * (r.y - .2) - .1 * x + .06 * sin(p.x * 7. + r.z * 6.); life = 0.; }
        else if (uT > leave) { float s = uT - leave; v += (vec3(2.6, .35, .5) * (.4 + r.z) + cu * 2.2) * uDt * min(1., s * 4. + .2); v *= exp(-uDt * .8); life = min(life, 1.) - uDt * (.75 + .8 * r.x); }
        else {
          float s = uT - come, k = mix(10., 150., smoothstep(.05, .75, s)); vec3 g = vec3(G.xy, G.z); life = min(1., life + uDt * 5.);
          float gust = smoothstep(.55, 1., sin(p.x * 3.1 - uT * 1.15 + sin(p.y * 5. + uT * .4)) * .5 + .5 + (r.z - .5) * .7) * smoothstep(1.2, 2., s); g.xy += (r.xy - .5) * .0014 + vec2(.0035, .0008) * gust * r.y * r.y; g += cu * .0011 * gust;
          vec2 m = p.xy - uMouse.xy; float md = dot(m, m); vec3 push = vec3(m * 3. + uMouse.zw * .9, .25) * exp(-md * 420.) * 26.;
          if (r.z > .955 && s > 1.3) { float c = fract(uT * (.16 + .12 * r.x) + r.y); if (c < .04) { p = G.xyz; v = vec3(.0); life = 0.; } else { v += (vec3(.55, .06, .1) * (.3 + r.x) + cu * .5) * uDt; v *= exp(-uDt * .9); life = (1. - c) * smoothstep(.04, .12, c); k = 0.; } }
          vec3 a = (g - p) * k - v * (k > 0. ? 2. * sqrt(k) * .78 : 0.) + push * step(.5, k); v += a * uDt; v += cu * uDt * 2.4 * exp(-s * 3.);
        }
        p += v * uDt; oP = vec4(p, G.w); oV = vec4(v, life); }`, { ...U, uSide: u(side) }, true);
    /* how high the sand lies: every grain adds itself to a small map */
    const n = side * side, geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Int8Array(n * 3), 3)); geo.setDrawRange(0, n);
    const ID = `uniform sampler2D uPos, uVel, uSkin; uniform float uN; ivec2 me() { int n = int(uN); return ivec2(gl_VertexID % n, gl_VertexID / n); }`;
    this.tally = new THREE.ShaderMaterial({ vertexShader: `${ID} uniform float uT, uVoid; varying vec4 a; void main(){ vec4 P = texelFetch(uPos, me(), 0), V = texelFetch(uVel, me(), 0); float w = uT > P.w && V.w > 0. && uVoid < .5 ? smoothstep(.12, .0, P.z) * step(max(abs(P.x), abs(P.y)), .505) * min(1., V.w * 1.5) * ${(65536 / n * 1.0).toFixed(4)} : 0.; a = w * vec4(1., min(texelFetch(uSkin, me(), 0).rgb, vec3(1.))); gl_Position = vec4(w > 0. ? P.xy / .65 : vec2(3.), 0., 1.); gl_PointSize = 4.; }`,
      fragmentShader: 'varying vec4 a; void main(){ gl_FragColor = a; }', uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.crowd = new THREE.Points(geo, this.tally); this.crowd.frustumCulled = false; this.yard = new THREE.Scene(); this.yard.add(this.crowd);
    /* seen: the falling board */
    this.sandMat = new THREE.ShaderMaterial({ uniforms: U, toneMapped: false, vertexShader: `${ID} uniform float uT, uSize, uVoid; uniform mat4 uBoard; ${LAMP} varying vec3 vC;
      float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){ vec4 P = texelFetch(uPos, me(), 0), V = texelFetch(uVel, me(), 0), C = texelFetch(uSkin, me(), 0); float t = uT - P.w, id = float(gl_VertexID % 65521), r = h1(id * .137);
        if (t < 0. || V.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.); return; }
        vec3 w = (uBoard * vec4(P.xyz, 1.)).xyz; float lit = lampAt(w + vec3(0., 0., .012)), age = smoothstep(0., .3, t), L = dot(C.rgb, vec3(.3, .59, .11)); vec3 n = normalize(vec3(h1(id * .31), h1(id * .73), h1(id * 1.1)) * 2. - 1. + vec3(0., 0., .55)); n = normalize(n + V.xyz * .4);
        float lam = clamp(dot(n, uKey), 0., 1.), tw = pow(clamp(dot(reflect(-uKey, n), normalize(uEye - w)), 0., 1.), 30.);
        vec3 base = min(C.rgb, vec3(1.6)), sand = vec3(1., .68, .40) * (.18 + .5 * min(L, .8)); vec3 body = mix(base, sand, .42 * age) * mix(1., (.62 + .85 * lam) * mix(.45, 1.08, lit), age); body += vec3(1., .8, .5) * tw * 1.4 * age * lit; body += C.rgb * step(1.6, max(C.r, C.g)) * exp(-t * 9.) * .5;
        body *= mix(1., .45, smoothstep(-.02, -.14, P.z) * (1. - uVoid)); vC = body; vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.35, uSize * mix(1.3, .55 + .7 * r * r * r, age) * smoothstep(0., .35, V.w) * length(uBoard[0].xyz) / -mv.z); }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q), a = r; if (r > 1.1) discard; gl_FragColor = vec4(vC * (1.08 - .3 * (q.y + .2)), 1.); }` });
    this.points = new THREE.Points(geo, this.sandMat); this.points.frustumCulled = false; this.points.renderOrder = -5; this.points.visible = false; stage.scene.add(this.points);
    /* the part of the old board that still holds: the kept picture at its kept depth */
    this.oldMat = new THREE.ShaderMaterial({ uniforms: { ...U, near: u(.05), far: u(90) }, toneMapped: false, depthFunc: THREE.LessEqualDepth, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `${GO}${HASH} uniform sampler2D uShot; uniform mat4 uFrom, uRays; uniform vec3 uEye0, uFwd; uniform vec2 uRes; uniform float near, far;
        void main(){ vec2 s = gl_FragCoord.xy / uRes; vec4 k = textureLod(uShot, s, 0.), d = uRays * vec4(s * 2. - 1., 1., 1.); vec3 ray = normalize(d.xyz / d.w - uEye0), p = (uFrom * vec4(uEye0 + ray * k.a / dot(ray, uFwd), 1.)).xyz; if (uVoid > .5 ? dot(p, p) > .30 : max(abs(p.x), abs(p.y)) > .512 || p.z < -.075) discard;
          float go = letGo(p, h1(floor(gl_FragCoord.xy / 2.))) - uT; if (go < 0.) discard; float z = k.a - .05; gl_FragDepth = ((far + near - 2. * near * far / z) / (far - near)) * .5 + .5; gl_FragColor = vec4(k.rgb * (1. - .35 * smoothstep(.05, 0., go)), 1.); }` });
    this.old = new THREE.Mesh(this.quad.geometry, this.oldMat); this.old.frustumCulled = false; this.old.renderOrder = -10; this.old.visible = false; stage.scene.add(this.old);
    /* seen: the title. A dark breath over the scene first, then letters of heaped sand, always in focus */
    const over = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    this.dimMat = new THREE.ShaderMaterial({ uniforms: { uFade: U.uFade, uText: U.uText, uRes: U.uRes }, transparent: true, ...over, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 p; uniform float uFade; uniform vec4 uText; uniform vec2 uRes; void main(){ vec2 q = p * vec2(uRes.x / uRes.y, 1.) * .5; vec2 c = vec2(uText.x + uText.z * .5, 0.); float d = length((q - c) / vec2(uText.z * 1.25 + .1, .62)); float a = mix(.93, .62, smoothstep(.35, 1.5, d)); gl_FragColor = vec4(.0035, .003, .0045, a * uFade); }` });
    this.dim = new THREE.Mesh(this.quad.geometry, this.dimMat); this.dim.frustumCulled = false; this.dim.renderOrder = 50; this.dim.visible = false; stage.scene.add(this.dim);
    this.titleMat = new THREE.ShaderMaterial({ uniforms: U, toneMapped: false, transparent: true, ...over, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true, vertexShader: `${ID} uniform float uT, uSize, uDepth; uniform vec2 uRes; uniform vec4 uWind, uMouse; varying vec4 vC;
      float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){ vec4 P = texelFetch(uPos, me(), 0), V = texelFetch(uVel, me(), 0); float id = float(gl_VertexID % 65521), r = h1(id * .137), r2 = h1(id * .71); if (V.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec4(0.); return; }
        float sp = length(V.xyz), hot = smoothstep(.12, 1.3, sp), k = 1. + P.z * .9; vec2 n = P.xy * k * 2.; gl_Position = vec4(n.x * uRes.y / uRes.x, n.y, uDepth, 1.);
        vec3 c = mix(vec3(.62, .40, .21), vec3(.98, .80, .56), r * .8 + .1) * (.18 + 1.12 * P.w) ; float tw = pow(max(0., sin(id * 1.7 + uT * (.5 + 1.6 * r2) + sp * 9.)), 60.); c += vec3(1.7, 1.05, .45) * tw * (.35 + P.w) * step(.6, r2); c += vec3(1.9, .82, .22) * hot * (.25 + .6 * r);
        gl_PointSize = max(1.2, uSize * (.7 + .75 * r2) * (1. - .25 * hot)); vC = vec4(c, clamp(V.w, 0., 1.)); }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q), a = clamp((1. - r) / max(fwidth(r), .02) + .5, 0., 1.) * vC.a; if (a < .06) discard; gl_FragColor = vec4(vC.rgb * (1. - .22 * q.y), a); }` });
    this.letters = new THREE.Points(geo, this.titleMat); this.letters.frustumCulled = false; this.letters.renderOrder = 51; this.letters.visible = false; stage.scene.add(this.letters);
  }
  /** Have the programs built while nobody is waiting for them. */
  warm() { const r = this.r, S = this.stage; for (const m of [this.keep, this.seed, this.dye, this.fall, this.blow]) { this.quad.material = m; r.compile(this.room, this.cam); } r.compile(this.yard, this.cam); for (const o of [this.points, this.old, this.dim, this.letters]) r.compile(o, S.eye, S.scene); }
  run(mat, to) { const r = this.r; this.quad.material = mat; r.setRenderTarget(to); r.render(this.room, this.cam); }
  size(w, h) { const k = this.stage.low ? .5 : 1; this.shot.setSize(Math.max(2, w * k | 0), Math.max(2, h * k | 0)); }

  /** Let the board in view go. m4: board -> frame. from: where it starts to give, in board units. */
  drop(m4, from = [0, 0], free = false) {
    const S = this.stage, L = S.lens, u = this.u, K = this.keep.uniforms, eye = S.eye, was = this.r.autoClear; if (!L.hdr || !L.hdr.depthTexture) return false; this.r.autoClear = false;
    K.tC.value = L.hdr.texture; K.tD.value = L.hdr.depthTexture; K.near.value = eye.near; K.far.value = eye.far; this.oldMat.uniforms.near.value = eye.near; this.oldMat.uniforms.far.value = eye.far; this.run(this.keep, this.shot);
    u.uBoard.value.copy(m4); u.uFrom.value.copy(m4).invert(); u.uRays.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); u.uClip.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); u.uEye0.value.copy(eye.position); eye.getWorldDirection(u.uFwd.value); u.uRes.value.set(L.w || S.W, L.h || S.H);
    u.uSeed.value = Math.random() * 9; u.uVoid.value = free ? 1 : 0; u.uGo.value.set(from[0], from[1], .40); u.uT.value = 0; u.uGone.value = 1.02; u.uSize.value = 1.25 / this.side * S.focal * (L.h || S.H) / S.H;
    this.run(this.seed, this.state[0]); this.run(this.dye, this.skin); this.r.setRenderTarget(null); this.r.autoClear = was;
    this.mode = 'fall'; this.t = 0; this.left = 0; u.uPos.value = this.state[0].textures[0]; u.uVel.value = this.state[0].textures[1]; this.points.visible = this.old.visible = true; this.letters.visible = this.dim.visible = false; return true;
  }
  /** Move time on. */
  step(dt) {
    const r = this.r, was = r.autoClear, u = this.u; r.autoClear = false; this.left = Math.min((this.left || 0) + dt, 1 / 15); const h = 1 / 60;
    while (this.left > h * .5) {
      this.left -= h; this.t += h; u.uT.value = this.t; u.uDt.value = h; const [a, b] = this.state; u.uPos.value = a.textures[0]; u.uVel.value = a.textures[1];
      if (this.mode === 'fall') { r.setRenderTarget(this.heap); r.getClearColor(this.cc ||= new THREE.Color()); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(this.cc, ca); r.render(this.yard, this.cam); this.run(this.fall, b); } else this.run(this.blow, b);
      this.state.reverse(); u.uPos.value = b.textures[0]; u.uVel.value = b.textures[1];
    }
    r.setRenderTarget(null); r.autoClear = was;
  }
  end() { this.mode = null; this.points.visible = this.old.visible = this.letters.visible = this.dim.visible = false; }
}
