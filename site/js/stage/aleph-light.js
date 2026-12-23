// The light of the Aleph: one spiral of boards, seen in a bead of glass or from the inside.
//
// The spiral is a conformal map: take the logarithm of the plane and a zoom becomes a slide, a circle
// becomes a line, and squares stay squares. Tile that with boards on a lattice that closes on itself after one
// turn and you have a picture that falls for ever, with no first board and no last.
import * as THREE from 'three';

const HEAD = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D;
uniform sampler2DArray uB; uniform float uLay[40]; uniform float uCount, uSize, uFall, uTime, uDusk; uniform vec3 uWarm; uniform vec4 uGone;
const float TAU = 6.28318530718;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 un(vec3 e) { return e * e * 4.; }
vec3 board(float i, vec2 uv, float lod) { return un(textureLod(uB, vec3(uv, uLay[int(i)]), lod).rgb); }

/** A board has been taken: everything drains away from around it. uGone: which way it is, and how far that has gone. d: which way this is. 1: still there. */
float left(vec3 d) { return uGone.w <= 0. ? 1. : smoothstep(-.32, 0., length(d - uGone.xyz) - uGone.w * 1.5) * (1. - smoothstep(.8, 1., uGone.w)); }

/** One sheet of the spiral at z. rgb: light, a: how much of the board covers what is behind it. */
vec4 sheet(vec2 z, float fall, float foot, vec2 mn, float size, float turn, float seed, float lamp) {
  float r = length(z) + 1e-6, lr = log(r) - fall, an = atan(z.y, z.x);
  vec2 c = vec2(mn.y, -mn.x) / TAU, w = vec2(lr * c.x - an * c.y, lr * c.y + an * c.x), id = floor(w), f = w - id - .5;
  id -= floor(id.x / mn.x) * mn; float h = hash(id + seed), g = hash(id.yx + seed + 7.7), k = length(c), fw = foot * k / r;
  vec2 in_ = -c / k; float a = turn * ((g - .5) * uTime * .5 + g * 6.); mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); f = R * f; in_ = R * in_;
  float sz = size * (.82 + .18 * h); vec2 q = abs(f); float m = max(q.x, q.y), e = m - sz, cover = 1. - smoothstep(-fw, fw, e); if (cover < .003) return vec4(0.);
  vec2 uv = clamp(f / (2. * sz) + .5, 0., 1.);
  vec3 col = board(floor(h * 63.999 / 64. * uCount), uv, log2(max(fw / (2. * sz) * uSize, .7)));
  // the edge that faces the light catches it
  vec2 n = q.x > q.y ? vec2(sign(f.x), 0.) : vec2(0., sign(f.y)); float band = smoothstep(sz * .93, sz * .985, m) * (1. - smoothstep(.0, .25, fw));
  float face = dot(n, in_); col = col * (1. - .6 * band) + uWarm * band * (max(0., face) * 2.2 + .05) * lamp;
  col *= .8 + .35 * dot(f / sz, in_);
  return vec4(col * cover, cover);
}
/** The whole of it. z: where, foot: one pixel, core: how wide the light in the middle is. */
vec3 aleph(vec2 z, float foot, float core, float dim) {
  float r = length(z) + 1e-6, near = .1 + .9 * smoothstep(1.1, .06, r);
  float lamp = 1.2 * near; vec4 a = sheet(z, uFall, foot, vec2(8., 3.), .44, .35, 0., lamp), b = sheet(z * 1.07, uFall * .62 + .4, foot, vec2(17., -6.), .46, .2, 19., lamp * .6);
  vec3 col = b.rgb * .55 + uWarm * .012 * near; col = mix(col, a.rgb, a.a);
  col *= dim * (.85 + 2.6 * smoothstep(.7, .02, r)) * mix(1., smoothstep(.95, .22, r) * .86 + .14, uDusk);
  // threads of light between the arms
  float an = atan(z.y, z.x), arm = .5 + .5 * sin(an * 3. + (log(r) - uFall) * 2.33), ray = .5 + .5 * sin(an * 17. + uTime * .05 + 3. * sin(an * 5. - uTime * .03));
  float q = r / core, glow = 1. / (1. + q * q * q * q) ; float halo = 1. / (1. + q * q * .16 + q * q * q * .02);
  col += uWarm * (glow * 26. + halo * (.45 + .5 * arm + .35 * ray) * 1.3 * (1. - .8 * a.a));
  return col;
}
`;

/** Rays from the eye into a sphere of glass. */
const ORB = HEAD + /* glsl */`
varying vec3 vW; uniform vec3 uC, uIn, uUp; uniform float uR, uA, uOpen, uPx, uTop, uKeen; uniform mat4 uBack; uniform vec3 uTint;
vec3 room(vec3 d) {        // what the bead sees of the hall it hangs in: a tall window, a lamp, the night
  vec3 c = mix(vec3(.045, .032, .028), vec3(.02, .03, .07), smoothstep(-.2, .7, d.z));
  vec3 w = normalize(vec3(-14., 16., 22.)), wx = normalize(cross(vec3(0., 0., 1.), w)), wy = cross(w, wx); float t = dot(d, w); vec2 q = vec2(dot(d, wx), dot(d, wy)) / max(t, .001);
  if (t > 0.) { vec2 e = abs(q) - vec2(.15, .25); float in_ = smoothstep(.02, -.02, max(e.x, e.y)) * smoothstep(.008, .02, abs(q.x)) * smoothstep(.006, .016, abs(q.y - .06)); c += vec3(1., .80, .52) * 16. * in_; }
  vec3 b = normalize(vec3(17., 11., 13.)); t = dot(d, b); q = vec2(dot(d, normalize(cross(vec3(0., 0., 1.), b))), d.z - b.z) ; c += vec3(.25, .42, 1.) * 1.8 * smoothstep(.99, .997, t);
  c += vec3(1., .55, .22) * .8 * smoothstep(.1, .0, abs(d.z - .38)) * smoothstep(.3, .9, d.y); return c;
}
void main() {
  vec3 rd = normalize(vW - cameraPosition), oc = (cameraPosition - uC) / uR; float b = dot(oc, rd), c = dot(oc, oc) - 1., h = b * b - c; if (h < 0.) discard;
  float t0 = max(0., -b - sqrt(h)); vec3 P = oc + rd * t0, N = normalize(P), A = normalize(-oc), X = normalize(cross(A, uUp)), Y = cross(X, A);
  float nv = clamp(-dot(N, rd), 0., 1.), rim = 1. - nv, F = .035 + .965 * pow(rim, 5.);
  // a slow swelling in the glass, so that nothing in it ever holds quite still
  vec3 Nw = normalize(N + .03 * uKeen * sin(P.yzx * 5. + uTime * vec3(.5, .37, .43)) * (1. - uOpen));
  vec3 col = vec3(0.); float foot = 0.;
#ifdef FINE
  for (int i = 0; i < 5; i++) { float k = float(i) * .5 - 1.; vec3 r = refract(rd, Nw, 1. / (1.34 + k * .014 * (1. - uOpen)));
    vec3 q = P - dot(P, r) * r; vec2 z = vec2(dot(q, X), dot(q, Y)); if (i == 0) foot = max(length(dFdx(z)), length(dFdy(z))); vec3 s = aleph(z, foot, .05, 1.);
    vec3 k3 = max(vec3(0.), 1. - abs(vec3(k + .8, k, k - .8)) * 1.1); col += s * k3 / vec3(1.23, 1.45, 1.23); }
#else
  { vec3 r = refract(rd, Nw, 1. / 1.34), q = P - dot(P, r) * r; vec2 z = vec2(dot(q, X), dot(q, Y)); foot = max(length(dFdx(z)), length(dFdy(z))); col = aleph(z, foot, .05, 1.); }
#endif
  // far away it is a pearl: milk over the light, thicker towards the rim
  float pearl = smoothstep(80., 22., uPx) * (1. - uOpen); vec3 milk = uWarm * (.10 + .75 * nv * nv * nv) + vec3(.05, .07, .13) * rim; col = mix(col, min(col, vec3(2.4)) * .42 + milk, pearl);
  // and in the milk the light itself, too bright for its size
  col = mix(col, col * vec3(1.08, .97, .90), pearl); col += pearl * (uWarm * 15. * pow(nv, 70.) + vec3(1.8, 1.16, .60) * pow(nv, 10.)) * (.9 + .1 * sin(uTime * 1.7) * sin(uTime * .61));
  col *= mix(1., smoothstep(-.05, .62, nv), (.75 + .17 * pearl) * (1. - uOpen));
  // the skin of it: thin film, thicker where it hangs
  float film = nv * 1.35 + .25 * sin(dot(P, vec3(2.1, 1.3, -1.7)) + uTime * .23) + .12 * sin(P.x * 7. - uTime * .31); vec3 iri = .5 + .5 * cos(TAU * (film + vec3(0., .33, .67))); iri = mix(vec3(dot(iri, vec3(.33))), iri, .42) * vec3(1.06, 1., .97);
  vec3 R = reflect(rd, N), Pw = uC + P * uR; vec3 refl = room(R);
  if (R.z < -.02) { vec3 hit = Pw + R * ((uTop - Pw.z) / R.z), l = (uBack * vec4(hit, 1.)).xyz; vec2 uv = l.xy + .5; vec2 e = smoothstep(vec2(.5), vec2(.485), abs(l.xy)); float far = length(hit - Pw) / uR; vec3 mir = board(0., clamp(uv, 0., 1.), log2(max(1., uSize * length(fwidth(uv)))));
    refl = mix(refl, mir * 1.4 + uWarm * .5 / (1. + far * far * .3), e.x * e.y); }
  float shut = 1. - uOpen; col = mix(col, refl * mix(vec3(1.), iri * 1.7, .4), clamp(F * 1.4 + .05 + .16 * pearl * smoothstep(3., 8., refl.r), 0., 1.) * shut); col += iri * uTint * pow(rim, 2.6) * .42 * shut;
  gl_FragColor = vec4(min(col, vec3(60.)), uA);
}
`;
export function orbMesh(shared, fine) {
  const u = v => ({ value: v }), V = () => new THREE.Vector3();
  const m = new THREE.ShaderMaterial({ defines: fine ? { FINE: 1 } : {}, uniforms: { ...shared, uC: u(V()), uR: u(1), uA: u(1), uOpen: u(0), uPx: u(50), uTop: u(0), uKeen: u(1), uUp: u(new THREE.Vector3(0, 1, 0)), uBack: u(new THREE.Matrix4()), uTint: u(new THREE.Vector3(.55, .6, .8)) },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: ORB, side: THREE.BackSide, transparent: true, depthWrite: true });
  const o = new THREE.Mesh(orbMesh.geo ||= new THREE.IcosahedronGeometry(1.02, 5), m); o.frustumCulled = false; o.renderOrder = 50; o.visible = false; return o;
}

/** The same spiral all around you. sea: a flood of light lying under the board instead, for coming back into the world.
    mist: the same light in front of everything but the board you came for, so that the rest of the world arrives after it. */
export function skyMesh(shared, sea = false, mist = false) {
  const u = v => ({ value: v });
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared, uA: u(1), uEyeP: u(new THREE.Vector3()), uAxis: u(new THREE.Vector3(0, 0, -1)), uX: u(new THREE.Vector3(1, 0, 0)), uY: u(new THREE.Vector3(0, 1, 0)), uInv: u(new THREE.Matrix4()), uCore: u(.03), uDim: u(1), uFlood: u(0), uBack: u(new THREE.Matrix4()) }, defines: mist ? { MIST: 1 } : {},
    vertexShader: sea ? 'varying vec3 vD; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vD = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }'
      : 'uniform mat4 uInv; varying vec3 vD; void main(){ vec4 p = uInv * vec4(position.xy, .5, 1.); vD = p.xyz / p.w; gl_Position = vec4(position.xy, .99999, 1.); }',
    fragmentShader: HEAD + /* glsl */`
      varying vec3 vD; uniform vec3 uEyeP, uAxis, uX, uY; uniform float uA, uCore, uDim, uFlood; uniform mat4 uBack;
      void main(){ vec3 d = normalize(vD - uEyeP); float a = uA;
#ifdef MIST
        { vec3 o = (uBack * vec4(uEyeP, 1.)).xyz, r = mat3(uBack) * d; vec2 p = abs(o.xy - r.xy * o.z / r.z); a *= r.z < 0. ? smoothstep(.5, .5 + .22 * uA, max(p.x, p.y)) : 1.; if (a < .004) discard; }
#endif
        float k = dot(d, uAxis); vec2 z = vec2(dot(d, uX), dot(d, uY)); float s = length(z); z *= 1. / 1.34; if (k < 0.) z *= (2. - s) / max(s, .001);
        float foot = max(length(dFdx(z)), length(dFdy(z))); float there = left(d); vec3 c = aleph(z, foot, uCore, uDim * there); if (uGone.w > 0.) c = mix(vec3(.0033, .0040, .0080), c, there * .7 + .3 * (1. - smoothstep(.75, 1., uGone.w))); c += uWarm * uFlood * (1.2 + 3. * exp(-dot(z, z) * 9.)); gl_FragColor = vec4(min(c, vec3(60.)), a); }`,
    depthTest: sea, depthWrite: false, transparent: sea || mist });      // the sky is painted first, under everything
  const o = new THREE.Mesh(sea ? new THREE.PlaneGeometry(90, 90) : new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = mist ? 45 : sea ? 1 : -100; o.visible = false; return o;
}

/** For eyes that want no motion: one board at a time, dissolving into the next, with the light behind it. */
export function stillMesh(shared) {
  const u = v => ({ value: v });
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared, uA: u(0), uI: u(new THREE.Vector2()), uMix: u(0), uRect: u(new THREE.Vector4(.5, .5, .3, .5)) }, vertexShader: 'varying vec2 u_; void main(){ u_ = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: HEAD + /* glsl */`
      varying vec2 u_; uniform vec2 uI; uniform vec4 uRect; uniform float uMix, uA;
      vec3 one(float i, vec2 p) { vec2 q = abs(p) - .5; float in_ = 1. - smoothstep(-.004, .004, max(q.x, q.y)), out_ = length(max(q, 0.)); vec3 lit = uWarm * .5 * exp(-out_ * 5.); return mix(lit, board(i, clamp(p + .5, 0., 1.), 0.) * 1.15, in_); }
      void main(){ vec2 p = (u_ - uRect.xy) / uRect.zw; gl_FragColor = vec4(mix(one(uI.x, p), one(uI.y, p), uMix) + uWarm * .03, uA); }`, depthTest: false, depthWrite: false, transparent: true });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = 90; o.visible = false; return o;
}

/** One of your boards, standing beside that picture: small, still, and lit along its edge while a hand is on it. */
export function shelfMesh(shared) {
  const u = v => ({ value: v });
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared, uA: u(0), uI: u(0), uOn: u(0), uRect: u(new THREE.Vector4()) }, vertexShader: 'uniform vec4 uRect; varying vec2 p_; void main(){ p_ = position.xy * .75; gl_Position = vec4((uRect.xy + p_ * uRect.zw) * 2. - 1., 0., 1.); }',
    fragmentShader: HEAD + /* glsl */`
      varying vec2 p_; uniform float uI, uA, uOn;
      void main(){ vec2 q = abs(p_) - .5; float e = max(q.x, q.y), in_ = 1. - smoothstep(-.006, .006, e), out_ = length(max(q, 0.)), rim = smoothstep(-.035, -.012, e) * in_; vec3 c = board(uI, clamp(p_ + .5, 0., 1.), .5) * (.8 + .3 * uOn) + uWarm * rim * (.12 + 1.3 * uOn); float a = in_ + (1. - in_) * exp(-out_ * 16.) * .5 * uOn; gl_FragColor = vec4(mix(uWarm * .5, c, in_), a * uA); }`, depthTest: false, depthWrite: false, transparent: true });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = 91; o.visible = false; return o;
}

/** Thousands of boards on their way past you. One instanced slab; where each one is depends only on how far you have fallen. */
export function slabMesh(shared, count, noise, types) {
  const box = new THREE.BoxGeometry(1, 1, .055), g = new THREE.InstancedBufferGeometry(); g.index = box.index; for (const k of ['position', 'normal']) g.setAttribute(k, box.attributes[k]);
  const a = new Float32Array(count * 4), b = new Float32Array(count * 4), c = new Float32Array(count * 2); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const far = rnd(); a.set([(i + rnd()) / count, .46 + .95 * far, i % 3 * 2.0944 + (rnd() + rnd() + rnd() - 1.5) * .95, (rnd() - .6) * .9], i * 4);
    const y = rnd() * 2 - 1, p = rnd() * 6.283, q = Math.sqrt(1 - y * y); b.set([q * Math.cos(p), q * Math.sin(p), y * .6, (rnd() - .5) * 1.5], i * 4); c.set([rnd(), .035 + .11 * rnd() ** 2 * (.4 + far)], i * 2);
  }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 2)); g.instanceCount = count;
  const u = v => ({ value: v });
  const m = new THREE.ShaderMaterial({ uniforms: { ...shared, uNoise: u(noise), uX: u(new THREE.Vector3()), uY: u(new THREE.Vector3()), uZ: u(new THREE.Vector3()), uO: u(new THREE.Vector3()), uSpan: u(7.5), uGo: u(1), uClear: u(0) },
    vertexShader: /* glsl */`
      attribute vec4 iA, iB; attribute vec2 iC; uniform vec3 uX, uY, uZ, uO; uniform float uSpan, uFall, uTime, uGo, uClear; uniform float uCount; varying vec3 vL, vN, vP, vNw; varying float vS, vI, vH;
      vec3 rot(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1. - cos(a)); }
      void main(){ float h = iA.x * uSpan + uFall, lap = floor(h / uSpan); h -= lap * uSpan; float s = exp(h - uSpan + 1.75) * uGo;
        float an = iA.z + .85 * h + .16 * uFall; vec3 c = vec3(cos(an) * iA.y, sin(an) * iA.y, iA.w) * s, k = normalize(iB.xyz + vec3(.001)); float a = iB.w * uTime * .45 + iA.z * 1.3 + (h) * .6 * sign(iB.w);
        a = mix(sin(a) * .7, a, step(.66, abs(iB.w)));
        // they grow out of nothing and go back to it, and one that would fly into your eye thinks better of it
        vec3 at = uX * c.x + uY * c.y + uZ * c.z + uO; float grow = smoothstep(iC.x * .7, iC.x * .7 + .3, 1. - uClear) * smoothstep(.44, .68, h / uSpan) * smoothstep(.25, .8, distance(at, cameraPosition)); vec3 p = rot(position * iC.y * s * 2.4 * grow, k, a) + c, n = rot(normal, k, a);
        vL = position; vN = normal; vNw = normalize(uX * n.x + uY * n.y + uZ * n.z); vP = uO + uX * p.x + uY * p.y + uZ * p.z; vS = length(p.xy); vI = floor(fract(iC.x + lap * .618) * uCount * .9999); vH = h / uSpan; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: HEAD + /* glsl */`
      uniform sampler3D uNoise; uniform vec3 uO; uniform float uClear; varying vec3 vL, vN, vP, vNw; varying float vS, vI, vH;
      void main(){ 
        float ember = 0.; if (uGone.w > 0.) { float v = 1. - left(normalize(vP - cameraPosition)); if (v > .001) { float g = texture(uNoise, vL * vec3(.9, .9, 3.) + vI * .137).r * .62 + texture(uNoise, vL * vec3(6., 6., 9.) + vI * .31).b * .38 - (v * 1.14 - .07); if (g < 0.) discard; ember = (1. - smoothstep(0., .09, g)) * smoothstep(0., .1, v); } }
        vec3 N = normalize(vNw) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), T = normalize(uO - vP); vec3 key = normalize(vec3(-1.7, 2.1, 3.2)); vec3 col;
        vec2 uv = vL.xy + .5; if (vN.z > .5) { col = un(texture(uB, vec3(uv, uLay[int(vI)])).rgb); } else if (vN.z < -.5) col = vec3(.03, .024, .02) + .05 * board(vI, uv.yx, 5.); else col = vec3(.045, .032, .02);
        float edge = max(abs(vL.x), abs(vL.y)); if (vN.z > .5) col *= 1. - .5 * smoothstep(.47, .5, edge);
        float back = pow(max(0., dot(N, T)), 1.) , rim = pow(1. - max(0., dot(N, V)), 3.), near = 1. / (1. + vS * vS * 2.);
        vec3 c = col * (.6 + 1.1 * max(0., dot(N, key))) + (col * 1.3 + .035) * uWarm * back * 2.6 * near + uWarm * rim * .22 * near; if (abs(vN.z) < .5) c += uWarm * back * near * .9 * smoothstep(.018, .026, abs(vL.z));
        // out of the light they come, and the light is still on them
        c *= mix(1., smoothstep(2.6, .5, vS) * .8 + .2, uDusk); float haze = exp(-vS * 7.); c = mix(c, uWarm * 2.2, haze * .8) + vec3(1.6, .52, .10) * ember; gl_FragColor = vec4(min(c, vec3(30.)), 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; return o;
}
