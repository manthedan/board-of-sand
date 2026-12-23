// The lens: what is seen first, shade in the corners and light thrown from stone to stone, haze in the lamplight,
// focus, bloom, the rush of a fall, the grade. And the governor, which keeps all of it at sixty frames a second.
import * as THREE from 'three';
import { LIT, lightUniforms } from './light.js';
import { WINDOW, winUniforms } from './window.js';

const QUAD = 'varying vec2 uv_; void main(){ uv_ = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const u = v => ({ value: v }), T = () => u(null), v2 = () => u(new THREE.Vector2()), v4 = () => u(new THREE.Vector4());
const pass = (frag, uniforms, defines = {}) => { const two = frag.includes('OUT2'); return new THREE.ShaderMaterial({ glslVersion: two ? THREE.GLSL3 : null, vertexShader: QUAD, fragmentShader: (two ? 'layout(location = 0) out highp vec4 out1_; layout(location = 1) out highp vec4 out2_;\n' : '') + 'varying vec2 uv_;\n' + frag.replace(/OUT2/g, 'out2_').replace(/OUT1/g, 'out1_'), uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false }); };

/** Where a pixel is. pr: how the lens spreads; nf: near and far. */
const WHERE = /* glsl */`
uniform sampler2D d; uniform vec4 pr; uniform vec2 nf;
float lin(float z) { return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }
float zAt(vec2 p) { return lin(texture2D(d, p).r); }
vec3 at(vec2 p, float z) { return vec3((p * 2. - 1. + pr.zw) * pr.xy * z, -z); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

/* Three tiers, each with a ladder of sizes. film: everything. table: fewer samples, half the glass. pocket: phones. */
const TIER = {
  film: { pre: 1, msaa: 4, ao: [3, 5, 14], dof: 40, haze: 14, shadow: 2048 },
  table: { pre: 1, msaa: 4, ao: [2, 4, 10], dof: 24, haze: 9, shadow: 1536 },
  pocket: { pre: 1, msaa: 2, ao: null, dof: 0, haze: 0, shadow: 1024 },
};
const LADDER = { full: [['film', 1], ['film', .85], ['table', .85], ['table', .72], ['table', .6], ['pocket', .7], ['pocket', .55]], low: [['pocket', 1], ['pocket', .82], ['pocket', .68], ['pocket', .55]] };

export class Lens {
  constructor(renderer, { bloom = 6, low = false, stage } = {}) {
    this.r = renderer; this.stage = stage; this.low = low; this.levels = bloom; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.ladder = LADDER[low ? 'low' : 'full']; this.step = 0; this.times = []; this.clean = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.clean.needsUpdate = true;
    this.pre = new THREE.Scene(); this.pre.matrixWorldAutoUpdate = false; this.pre.children = []; this.pre.onAfterRender = () => { if (this.drawn) return; this.drawn = true; if (this.r.shadowMap.needsUpdate) this.r.shadowMap.render([this.stage.lamps.key], this.stage.scene, this.camera); }; this.motion = new THREE.Matrix4(); this.sig = 0; this.T = { ...TIER[this.ladder[0][0]] };
    // a screenshot tool or a curious person can pin the tier: ?q=0 is the best rung of the ladder
    const q = /[?&]q=(\d+)/.exec(globalThis.location?.search || ''); this.pinned = !!q || (navigator.webdriver && !/[?&]auto\b/.test(location.search)); if (q) this.step = Math.min(this.ladder.length - 1, +q[1]);
    else if (!this.pinned) { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; this.step = low ? 1 : /intel|iris|uhd|mali|adreno|powervr/i.test(name) && !/arc/i.test(name) ? 2 : 0; }      // begin modestly where the card is modest; it climbs by itself
    const where = () => ({ d: T(), pr: v4(), nf: v2() });

    // corners: how much of the sky each point sees, and what colour its neighbours throw on it (horizon search, after Jimenez);
    // and the soft edges of the shadows, which want many samples and a blur. All of it at half size.
    this.ao = pass(`${WHERE} ${LIT.replace(/float ign[^\n]+/, '')} uniform mat4 cam; uniform sampler2D c; uniform vec2 px; uniform float reach, focal;
      void main(){ float z = zAt(uv_); if (z > 40.) { OUT1 = vec4(0., 0., 0., 1.); OUT2 = vec4(1., 1., z, 0.); return; } vec3 p = at(uv_, z), v = normalize(-p);
        vec3 r = at(uv_ + vec2(px.x, 0.), zAt(uv_ + vec2(px.x, 0.))) - p, l = p - at(uv_ - vec2(px.x, 0.), zAt(uv_ - vec2(px.x, 0.))), t = at(uv_ + vec2(0., px.y), zAt(uv_ + vec2(0., px.y))) - p, b = p - at(uv_ - vec2(0., px.y), zAt(uv_ - vec2(0., px.y)));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b)); vec2 fr = gl_FragCoord.xy; float n1 = ign(fr), n2 = fract(n1 * 7.13 + dot(fr, vec2(.5, .25))), R = reach * focal / z, a = 0.; vec3 got = vec3(0.);
        vec2 sh = shade((cam * vec4(p, 1.)).xyz, normalize(mat3(cam) * n), n1 * 6.2831853, SEEK, TAPS); p += n * z * .0009;
        for (int s = 0; s < SLICES; s++) { float phi = (float(s) + n1) * 3.14159265 / float(SLICES); vec2 w = vec2(cos(phi), sin(phi)); vec3 dv = vec3(w, 0.), od = dv - dot(dv, v) * v, ax = normalize(cross(dv, v)), pn = n - ax * dot(n, ax); float len = length(pn) + 1e-5, cn = clamp(dot(pn, v) / len, 0., 1.), na = sign(dot(od, pn)) * acos(cn); vec2 h;
          for (int k = 0; k < 2; k++) { float sg = k == 0 ? 1. : -1., low_ = cos(na + sg * 1.5707963), c0 = low_;
            for (int i = 0; i < STEPS; i++) { float q = (float(i) + n2) / float(STEPS); vec2 o = uv_ + sg * w * (q * q * R + 1.3) * px; if (o.x < 0. || o.y < 0. || o.x > 1. || o.y > 1.) break; vec3 sp = at(o, zAt(o)) - p; float dd = length(sp), f = clamp(1.6 - 1.6 * dd / reach, 0., 1.), ch = mix(low_, dot(sp / dd, v), f);
              if (ch > c0) { got += min(texture2D(c, o).rgb, vec3(3.)) * max(0., dot(n, sp / dd)) * (ch - c0) * f; c0 = ch; } }
            h[k] = acos(clamp(c0, -1., 1.)); }
          float h1 = na + max(-h.y - na, -1.5707963), h2 = na + min(h.x - na, 1.5707963); a += len * .25 * ((cn + 2. * h1 * sin(na) - cos(2. * h1 - na)) + (cn + 2. * h2 * sin(na) - cos(2. * h2 - na))); }
        a = clamp(a / float(SLICES), 0., 1.); OUT1 = vec4(got / float(SLICES), a); OUT2 = vec4(sh.x, min(sh.y / 24., 1.), z, 0.); }`, { ...where(), ...lightUniforms(), cam: u(new THREE.Matrix4()), c: T(), px: v2(), reach: u(.19), focal: u(1) }, { SLICES: 3, STEPS: 5, SEEK: 14, TAPS: 14 });
    const blur = (dir, z, out) => pass(`${WHERE} uniform sampler2D t, t2; uniform vec2 px; void main(){ float z = ${z}; vec4 s = vec4(0.); vec2 s2 = vec2(0.); float w = 0.; for (int i = -3; i <= 3; i++) { vec2 o = uv_ + ${dir} * float(i) * px; vec4 k = texture2D(t2, o); float q = exp(-abs(k.z - z) * 90. / z) * exp(-float(i * i) * .12) + 1e-5; s += texture2D(t, o) * q; s2 += k.xy * q; w += q; } s /= w; s2 /= w; ${out} }`, { ...where(), t: T(), t2: T(), px: v2() });
    this.aoX = blur('vec2(1., 0.)', 'texture2D(t2, uv_).z', 'OUT1 = s; OUT2 = vec4(s2, z, 0.);'); this.aoY = blur('vec2(0., 1.)', 'zAt(uv_)', 'OUT1 = vec4(sqrt(min(s.rgb, vec3(2.)) * .5), pow(s.a, 1.25)); OUT2 = vec4(s2, 0., 1.);');
    this.copy = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(t, uv_ + (vec2(float(i & 1), float(i >> 1)) * 2. - 1.) * px).rgb, vec3(3.)); gl_FragColor = vec4(c * .25, 1.); }`, { t: T(), px: v2() });

    // haze: the lamp's beam in the air of the room, with the shadows of the stones cut out of it
    this.haze = pass(`precision highp sampler3D; ${WHERE.replace(/float ign[^\n]+/, '')} ${LIT} ${WINDOW} uniform sampler3D n3; uniform mat4 cam; uniform vec3 eye, fog; uniform vec4 pool; uniform float time, thick;
      void main(){ float z = min(zAt(uv_), 12.); vec3 v = mat3(cam) * vec3((uv_ * 2. - 1. + pr.zw) * pr.xy, -1.); float len = length(v), t1 = z * len, dt, tr = 1.; vec3 rd = v / len, s = vec3(0.); float t0 = min(.6, t1); dt = (t1 - t0) / float(STEPS);
        float mu = dot(rd, uKey), g = -.45, ph = .30 + .5 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5);
        for (int i = 0; i < STEPS; i++) { float t = t0 + dt * (float(i) + ign(gl_FragCoord.xy)); vec3 w = eye + rd * t; float smoke = textureLod(n3, w * vec3(.21, .21, .33) + vec3(time * .004, -time * .003, time * .002), 1.).w;
          float low_ = smoothstep(.35, -1.6, w.z), dn = (.012 + .20 * low_) * (1. + .85 * smoke) * thick , r = length(w - uKey * dot(w, uKey)), beam = 1. - smoothstep(.45, 1.5, r); vec3 L = uKeyC * windows(w, 0.) * (beam * ph * shadow1(w)) * .20 + fog;
          float a = 1. - exp(-dn * dt); s += tr * a * L; tr *= 1. - a; }
        gl_FragColor = vec4(s, tr); }`, { ...where(), n3: T(), cam: u(new THREE.Matrix4()), eye: u(new THREE.Vector3()), fog: u(new THREE.Color(.030, .043, .078)), pool: v4(), time: u(0), thick: u(1), ...lightUniforms(), ...winUniforms }, { STEPS: 14 });
    this.hazeB = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec4 c = vec4(0.); for (int i = -2; i < 3; i++) for (int j = -2; j < 3; j++) c += texture2D(t, uv_ + vec2(float(i), float(j)) * px); gl_FragColor = c / 25.; }`, { t: T(), px: v2() });

    // focus. The alpha of the picture says how sharp each pixel is (stone.js), so edges stay clean and nothing sharp ever leaks into a blur
    this.half = pass(`uniform sampler2D t, hz; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0., a = 0.; for (int i = 0; i < 4; i++) { vec4 s = texture2D(t, uv_ + (vec2(float(i & 1), float(i >> 1)) - .5) * px); float k = 1. - clamp(s.a, 0., 1.), q = k + .002; c += min(s.rgb, vec3(16.)) * q; w += q; a += k; } vec4 h = texture2D(hz, uv_); gl_FragColor = vec4(c / w * h.a + h.rgb, a * .25); }`, { t: T(), hz: T(), px: v2() });
    this.bokeh = pass(`uniform sampler2D t; uniform vec2 px; uniform float maxr; void main(){ vec4 a = texture2D(t, uv_); float R = a.a * maxr; vec3 c = a.rgb; float w = 1.; if (R > .6) { float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283;
        for (int i = 1; i < TAPS; i++) { float q = sqrt((float(i) - .5) / float(TAPS)), an = th + float(i) * 2.39996; vec4 s = texture2D(t, uv_ + vec2(cos(an) * .94, sin(an) * 1.06) * q * R * px); float k = smoothstep(q * R - 1.4, q * R + .4, s.a * maxr) * (1. + min(5., dot(s.rgb, vec3(.35)))) * (.75 + .5 * q); c += s.rgb * k; w += k; } }
        gl_FragColor = vec4(c / w, a.a); }`, { t: T(), px: v2(), maxr: u(8) }, { TAPS: 40 });
    this.comp = pass(`uniform sampler2D t, b, hz; uniform vec2 px, hx; uniform float on; void main(){ vec4 a = texture2D(t, uv_), h = texture2D(hz, uv_); vec3 c = a.rgb * h.a + h.rgb; float k = 1. - clamp(a.a, 0., 1.);
        if (on > .5 && k > .004) { float m = k; for (int i = 0; i < 4; i++) m = max(m, 1. - texture2D(t, uv_ + vec2(i == 0 ? 1. : i == 1 ? -1. : 0., i == 2 ? 1. : i == 3 ? -1. : 0.) * px).a); vec3 s = vec3(0.); for (int i = 0; i < 4; i++) s += texture2D(b, uv_ + (vec2(float(i & 1), float(i >> 1)) - .5) * hx).rgb; c = mix(c, s * .25, clamp(k / m, 0., 1.) * smoothstep(.0, .10, k)); }
        gl_FragColor = vec4(c, 1.); }`, { t: T(), b: T(), hz: T(), px: v2(), hx: v2(), on: u(1) });

    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = min(texture2D(t, uv_ + o * px).rgb, vec3(40.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.9, 3.2, l) / (1. + l * .08); } return c; }
      void main(){ vec3 c = s(vec2(0.)) * .125 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .125 + (s(vec2(-2.,0.)) + s(vec2(2.,0.)) + s(vec2(0.,-2.)) + s(vec2(0.,2.))) * .0625 + (s(vec2(-2.,-2.)) + s(vec2(2.,-2.)) + s(vec2(-2.,2.)) + s(vec2(2.,2.))) * .03125; gl_FragColor = vec4(c, 1.); }`, { t: T(), px: v2(), first: u(0) });
    this.upm = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) c += texture2D(t, uv_ + vec2(float(i), float(j)) * px * vec2(1.5, 1.1)).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: T(), px: v2(), k: u(1) });
    this.upm.blending = THREE.CustomBlending; this.upm.blendSrc = THREE.OneFactor; this.upm.blendDst = THREE.OneFactor; this.upm.transparent = true;

    this.final = pass(`${WHERE} uniform sampler2D t, b, b2; uniform vec2 res, mid, px; uniform mat4 mv, cam, vp; uniform float rush, time, bloom, fade, expo, sharp;
      vec3 agx(vec3 v){ const mat3 A = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v = A * v; v = clamp((log2(max(v, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
        float l = dot(v, vec3(.2126, .7152, .0722)); v = mix(vec3(l), v, 1.16); v = pow(max(v, 0.), vec3(1.24)); v = mix(v * vec3(.94, 1., 1.10), v * vec3(1.035, 1.005, .955), smoothstep(.04, .55, l));
        const mat3 B = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); v = B * v; v.r -= .16 * max(0., v.b - max(v.r, v.g)); return v; }
      void main(){ vec2 p = uv_, dir = p - mid; vec3 c = vec3(0.); float j = ign(gl_FragCoord.xy + mod(time * 61., 64.) * 5.588238);
        if (rush > .004) { float z = min(zAt(p), 30.); vec4 w = vp * (mv * vec4((cam * vec4(at(p, z), 1.)).xyz, 1.)); vec2 vel = clamp(w.xy / max(w.w, .05) * .5 + .5 - p, -.16, .16); for (int i = 0; i < 12; i++) { float f = (float(i) + j) / 12.; vec2 q = p + vel * f, ca = vel * .05; c += vec3(texture2D(t, q + ca).r, texture2D(t, q).g, texture2D(t, q - ca).b); } c /= 12.; }
        else { vec2 ca = dir * dot(dir, dir) * .0016; c = texture2D(t, p).rgb; c.r = texture2D(t, p - ca).r; c.b = texture2D(t, p + ca).b;
          if (sharp > 0.) { vec3 n = texture2D(t, p + vec2(0., px.y)).rgb, s = texture2D(t, p - vec2(0., px.y)).rgb, e = texture2D(t, p + vec2(px.x, 0.)).rgb, w = texture2D(t, p - vec2(px.x, 0.)).rgb; vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))), k = sqrt(clamp(min(lo, max(vec3(0.), 1.5 * hi - lo)) / (hi + .001), 0., 1.)) * -sharp; c = max((c + (n + s + e + w) * k) / (1. + 4. * k), 0.); } }
        vec3 g = texture2D(b, p).rgb; c += g * bloom + vec3(1., .33, .10) * texture2D(b2, p).rgb * bloom * .55; c *= expo;
        vec2 q = (gl_FragCoord.xy / res - mid) * vec2(res.x / res.y, 1.); c *= mix(1., .5, smoothstep(.36, 1.3, length(q * vec2(.86, 1.)))); c = agx(c); c = clamp(c, 0., 1.);
        float l = dot(c, vec3(.3, .6, .1)), gr = j + ign(gl_FragCoord.yx * 1.37 + mod(time * 47., 64.) * 3.17) - 1.; c += gr * (.010 + .022 * l * (1. - l) * 2.); gl_FragColor = vec4(c * fade, 1.); }`,
      { ...where(), t: T(), b: T(), b2: T(), res: v2(), px: v2(), mid: u(new THREE.Vector2(.5, .5)), mv: u(this.motion), cam: u(new THREE.Matrix4()), vp: u(new THREE.Matrix4()), rush: u(0), time: u(0), bloom: u(.10), fade: u(1), expo: u(1), sharp: u(.12) });
    this.tier(); if (stage.mats) this.warm();
  }
  /** Hand every shader to the driver at once, before anything is drawn: it compiles them side by side while the world is being dealt. */
  warm() {
    const r = this.r, st = this.stage, M = st.mats, s = new THREE.Scene(), T = this.T, to = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), go = (list, target, lit) => { s.clear(); for (const m of list) if (m) s.add(new THREE.Mesh(this.quad.geometry, m)); r.setRenderTarget(target); r.compile(s, this.cam, lit ? st.scene : null); };
    if (!navigator.webdriver || /[?&]auto\b/.test(location.search)) r.debug.checkShaderErrors = false;       // asking for the errors means waiting for each one in turn
    go([M.stone, M.picture, !T.ao && M.depth], to, true); go([T.pre && M.first, T.ao && M.depth, T.ao && this.ao, T.ao && this.aoX, T.ao && this.aoY, T.ao && this.copy, T.haze && this.haze, T.haze && this.hazeB, T.dof && this.half, T.dof && this.bokeh, (T.dof || T.haze) && this.comp, this.down, this.upm], to); go([this.final], null); r.setRenderTarget(null); to.dispose(); s.clear();
  }

  /* ---------- the governor ---------- */
  tier() {
    const [name, scale] = this.ladder[this.step], t = this.T = { ...TIER[name], name, scale }; if (!this.stage.lamps) return;
    const set = (m, k, v) => { if (m.defines[k] !== v) { m.defines[k] = v; m.needsUpdate = true; } }; if (t.ao) { set(this.ao, 'SLICES', t.ao[0]); set(this.ao, 'STEPS', t.ao[1]); set(this.ao, 'SEEK', t.ao[2]); set(this.ao, 'TAPS', t.ao[2]); } if (t.haze) set(this.haze, 'STEPS', t.haze); if (t.dof) set(this.bokeh, 'TAPS', t.dof);
    this.stage.lamps.resize(t.shadow); this.stage.mats?.lower(!t.ao); if (this.fw) this.size(this.fw, this.fh);
  }
  /** Watch the clock. Most of a second of slow frames: one rung down (two if it is really slow). Smooth for a good while: try one up, and remember
      if that was a mistake. Frames that were late because the script was busy say nothing about the graphics card, and are not counted. */
  govern(now) {
    if (this.pinned) return; const dt = now - (this.t0 || now); this.t0 = now; if (dt <= 0 || dt > 180 || this.tick < 40 || (this.busy || 0) > dt * .6) return; const q = this.times; q.push(dt); if (q.length < 32) return;
    q.sort((a, b) => a - b); const m = q[q.length >> 1], hi = q[Math.floor(q.length * .8)]; q.length = 0; const goal = (this.low ? 33.4 : 16.7) * 1.22;
    if (m > goal || hi > goal * 1.6) { this.good = 0; this.bad = (this.bad || 0) + 1; if (this.bad >= (this.tick > 200 ? 2 : 1) && this.step < this.ladder.length - 1) { this.bad = 0; this.failed = Math.max(this.failed || 0, this.tried === this.step ? 2 : 0); this.step += m > goal * 1.9 ? 2 : 1; this.step = Math.min(this.step, this.ladder.length - 1); this.tier(); } }
    else { this.bad = 0; this.good = (this.good || 0) + 1; if (this.good > 14 && this.step > 0 && !(this.failed > 1) && Math.abs(this.stage.rush) < .01) { this.good = 0; this.step--; this.tried = this.step; this.tier(); } }
  }

  size(w, h) {
    this.fw = w; this.fh = h; const t = this.T, W = this.w = Math.max(2, Math.round(w * t.scale)), H = this.h = Math.max(2, Math.round(h * t.scale));
    for (const k of ['hdr', 'soft', 'aoA', 'aoB', 'aoF', 'echo', 'hzA', 'hzB', 'hfA', 'hfB']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } for (const m of this.mips || []) m.dispose();
    const F = THREE.HalfFloatType, make = (k, type = F, count = 1) => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W / k)), Math.max(1, Math.ceil(H / k)), { type, count, depthBuffer: false });
    this.hdr = new THREE.WebGLRenderTarget(W, H, { type: F, samples: t.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    if (t.ao) { this.aoA = make(2, F, 2); this.aoB = make(2, F, 2); this.aoF = make(1, THREE.UnsignedByteType, 2); this.echo = make(4); } if (t.haze) { this.hzA = make(4); this.hzB = make(4); } if (t.dof) { this.hfA = make(2); this.hfB = make(2); }
    if (t.haze || t.dof) this.soft = make(1);
    this.mips = []; let a = W, b = H; for (let i = 0; i < this.levels && Math.min(a, b) > 12; i++) { a = a >> 1; b = b >> 1; this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: F, depthBuffer: false })); }
    this.final.uniforms.res.value.set(w, h); this.fresh = true;
  }
  run(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  /** Costs by pass, in ms of GPU time: set lens.prof = {} and read it back (tools/perf.mjs). */
  time(name, f) {
    if (!this.prof) return f(); const gl = this.r.getContext(), X = this.X ||= gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!X) return f();
    const q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); f(); gl.endQuery(X.TIME_ELAPSED_EXT); (this.asked ||= []).push([name, q]);
  }
  collect() { const gl = this.r.getContext(); this.asked = (this.asked || []).filter(([n, q]) => { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true; const p = this.prof[n] ||= [0, 0, 1e9], ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; p[0] += ms; p[1]++; p[2] = Math.min(p[2], ms); gl.deleteQuery(q); return false; }); }

  /** Has any stone, the lamp or the eye moved? Only then are the shadows drawn again. */
  moved(st) {
    const L = st.lamps, k = L.key.position; let h = st.pool.print();
    for (const v of [k.x, k.y, k.z, st.eye.position.x, st.eye.position.y, st.eye.position.z]) h = Math.imul(h ^ Math.round(v * 5e3), 16777619);
    let others = false; for (const c of st.scene.children) if (c !== st.pool.group && c !== st.plates.group && !c.isLight && c.visible) c.traverseVisible(m => { if (m.isMesh && m.castShadow) others = true; });
    const yes = h !== this.sig || L.stale || others || this.others; this.sig = h; L.stale = false; this.others = others; return yes;
  }
  /** Where the labyrinth was a moment ago, seen from now: the blur of a fall. */
  flight(st) {
    const c = st.cam, v = st.vel || 0; if (!c.slot || Math.abs(v) < .02 || st.reduced) return 0; const dt = v / st.legLength(c.place, c.slot) / 42, W = st.rail3(c.place, c.slot, c.t);
    this.motion.copy(st.rail3(c.place, c.slot, Math.min(1, Math.max(1e-4, c.t - dt)))).multiply(W.invert()); return Math.min(1, Math.abs(v));
  }

  render(scene, camera, o = {}) {
    const r = this.r, st = this.stage, t = this.T, M = st.mats.uniforms, L = st.lamps, e = camera.projectionMatrix.elements; this.tick = (this.tick || 0) + 1; this.govern(performance.now());
    L.flicker(st.now, st.reduced, st.hall.gust); L.into(M); M.uAmb.value = scene.environmentIntensity / (this.day ||= scene.environmentIntensity || 1); M.uRes.value.set(1 / this.w, 1 / this.h);
    const W = m => { const a = m.uniforms; a.d.value = this.hdr.depthTexture; a.pr.value.set(1 / e[0], 1 / e[5], e[8], e[9]); a.nf.value.set(camera.near, camera.far); return a; }, bg = scene.background;
    r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; scene.background = null; r.setClearColor(M.uFog.value, t.ao ? 0 : 1);
    r.setRenderTarget(this.hdr); r.clear(true, true, false);
    scene.updateMatrixWorld(); camera.updateMatrixWorld(); const redo = r.shadowMap.needsUpdate = this.moved(st);
    if (t.pre) {      // which stone is in front, before any stone is shaded: worth it on every tier
      this.drawn = false; this.camera = camera; this.pre.children[0] = st.pool.group; this.pre.overrideMaterial = st.mats.first; this.time(redo ? 'depth+shadow' : 'depth', () => r.render(this.pre, camera));
    }
    if (t.ao) {
      const a = W(this.ao); L.into(a); a.cam.value.copy(camera.matrixWorld); a.c.value = this.fresh ? this.clean : this.echo.texture; a.px.value.set(1 / this.w, 1 / this.h); a.focal.value = this.h / 2 * e[5]; this.time('corners', () => { this.run(this.ao, this.aoA);
        const x = W(this.aoX), y = W(this.aoY); [x.t.value, x.t2.value] = this.aoA.textures; x.px.value.set(2 / this.w, 2 / this.h); this.run(this.aoX, this.aoB); [y.t.value, y.t2.value] = this.aoB.textures; y.px.value.set(2 / this.w, 2 / this.h); this.run(this.aoY, this.aoF); }); M.uAo.value = this.aoF.textures[0]; M.uSoft.value = this.aoF.textures[1];
      } else M.uAo.value = M.uSoft.value = this.clean;
    if (t.pre) { r.setRenderTarget(this.hdr); r.setClearColor(M.uFog.value, t.ao ? 0 : 1); r.clear(true, false, false); }      // drawing shadows, three.js leaves white behind
    this.time('stone', () => r.render(scene, camera)); r.shadowMap.needsUpdate = false; scene.background = bg;
    let src = this.hdr.texture, hz = this.clean;
    if (t.ao) { const c = this.copy.uniforms; c.t.value = src; c.px.value.set(1 / this.w, 1 / this.h); this.time('echo', () => this.run(this.copy, this.echo)); this.fresh = false; }
    if (t.haze) { const a = W(this.haze); a.nf.value.multiplyScalar(Math.max(1e-3, o.air ?? 1)); L.into(a); a.n3.value = M.uN0.value; a.cam.value.copy(camera.matrixWorld); a.eye.value.copy(camera.position); a.time.value = st.reduced ? 0 : st.now / 1000 % 1000; this.time('haze', () => { this.run(this.haze, this.hzA); const b = this.hazeB.uniforms; b.t.value = this.hzA.texture; b.px.value.set(4 / this.w, 4 / this.h); this.run(this.hazeB, this.hzB); }); hz = this.hzB.texture; }
    if (this.soft) this.time('focus', () => {
      const on = t.dof && o.dof > .01; if (on) { const h = this.half.uniforms; h.t.value = src; h.hz.value = hz; h.px.value.set(1 / this.w, 1 / this.h); this.run(this.half, this.hfA); const b = this.bokeh.uniforms; b.t.value = this.hfA.texture; b.px.value.set(2 / this.w, 2 / this.h); b.maxr.value = this.h * .0085 * o.dof; this.run(this.bokeh, this.hfB); }
      const c = this.comp.uniforms; c.t.value = src; c.hz.value = hz; c.b.value = on ? this.hfB.texture : this.clean; c.px.value.set(1 / this.w, 1 / this.h); c.hx.value.set(2 / this.w, 2 / this.h); c.on.value = on ? 1 : 0; this.run(this.comp, this.soft); src = this.soft.texture; });
    this.time('bloom', () => {
      const D = this.down.uniforms; let s = src, w = this.w, h = this.h; this.mips.forEach((m, i) => { D.t.value = s; D.px.value.set(1 / w, 1 / h); D.first.value = i ? 0 : 1; this.run(this.down, m); s = m.texture; w = m.width; h = m.height; });
      const U = this.upm.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; U.t.value = m.texture; U.px.value.set(1 / m.width, 1 / m.height); U.k.value = .85; this.run(this.upm, this.mips[i - 1]); } });
    const F = W(this.final); F.t.value = src; F.b.value = this.mips[0].texture; F.b2.value = this.mips[Math.min(3, this.mips.length - 1)].texture; F.px.value.set(1 / this.w, 1 / this.h); F.rush.value = this.flight(st); F.cam.value.copy(camera.matrixWorld); F.vp.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    F.time.value = st.reduced ? 0 : (o.time || 0) % 10; F.mid.value.set(o.mx ?? .5, o.my ?? .5); F.fade.value = o.fade ?? 1; F.expo.value = (o.expo ?? 1) * st.hall.expo * (st.world.dim ?? 1); F.sharp.value = t.scale < .99 ? .17 : .10; this.time('grade', () => this.run(this.final, null));
    M.uAo.value = M.uSoft.value = this.clean;      // whoever borrows the stones for a picture of their own has no corners measured
    if (this.prof) this.collect(); this.busy = performance.now() - st.now;
  }
}
