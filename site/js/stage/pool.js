// Thousands of stones of a thousand shapes, in a handful of draw calls.
//
// All shapes lie together in one big buffer (the bed). All stones of a frame are written into one texture, those of
// the same shape one after another; each point of a shape knows its shape's number, and at the top of the texture
// stands where the stones of that shape begin. So nothing changes between two shapes, and all are drawn with one call.
import * as THREE from 'three';
import { solidGeometry } from './carve.js';
import { lab, M } from '../lib.js';

export const STRIDE = 20;      // floats per stone: 3 rows of a matrix, colour + mineral, fx, extra
const IDS = ['bitumen', 'shell', 'lapis', 'carnelian', 'gold', 'malachite', 'turquoise', 'amethyst', 'jasper', 'slate', 'rose'];
const REF = IDS.map(k => lab(M[k])), kinds = new Map();
/** hex -> [r, g, b, mineral], linear light */
export function mineral(hex) {
  let v = kinds.get(hex); if (v) return v;
  const p = lab(hex), ch = Math.hypot(p[1], p[2]); let best = 0, d = 1e9;
  REF.forEach((q, i) => {
    const qc = Math.hypot(q[1], q[2]); let e;
    if (i === 0) e = p[0] < .5 ? .02 + ch * .6 + Math.max(0, p[0] - .3) : 1 + p[0]; else if (i === 1) e = Math.hypot((p[0] - q[0]) * .8, (p[1] - q[1]) * 1.6, (p[2] - q[2]) * 1.6);
    else e = ch < .012 ? 1 : (1 - (p[1] * q[1] + p[2] * q[2]) / (ch * qc)) * 1.4 + Math.abs(p[0] - q[0]) * .22 + Math.abs(ch - qc) * .5 + (i === 4 && ch < .07 ? .6 : 0);      // a brown is not gold
    if (e < d) { d = e; best = i; }
  });
  const c = new THREE.Color(hex); v = [c.r, c.g, c.b, best]; if (kinds.size > 9000) kinds.clear(); kinds.set(hex, v); return v;
}

/** The stones' texture: `ROW` stones in a row, five points each; the first HEAD rows say where each shape begins. */
export const ROW = 64, HEAD = 32; const WIDE = ROW * 5;

/** One shape, and the stones that have it in this frame. */
class Bucket {
  constructor(make, pool, key) { this.geo = make(); this.make = make; this.pool = pool; this.key = key; this.id = pool.number(); this.born = pool.born++; this.n = 0; this.used = 0; this.cap = 4; this.a = new Float32Array(4 * STRIDE); }
  next() {
    if (!this.n) { if (this.gone) this.pool.back(this); this.pool.live.push(this); }
    if (this.n === this.cap) { const a = new Float32Array((this.cap *= 2) * STRIDE); a.set(this.a); this.a = a; }
    return this.n++ * STRIDE;
  }
}

/** The big buffer in which all shapes lie. */
class Bed {
  constructor(pool, points, corners) {
    const g = this.geo = new THREE.BufferGeometry(), m = this.mesh = new THREE.Mesh(g, pool.mat); g.setDrawRange(0, 0);      // three.js sets everything up and draws nothing; then it is our turn
    m.frustumCulled = false; m.castShadow = m.receiveShadow = pool.shadow; m.customDepthMaterial = pool.depth; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = pool.order;
    m.onBeforeRender = (r, s, eye) => this.order(eye); m.onAfterRender = m.onAfterShadow = r => this.draw(r); this.gl = pool.r3.getContext(); this.gaps = [[0, points, 0, corners]]; this.list = []; this.size = [points, corners]; this.put('A', new Float32Array(points * 4)); this.put('N', new Float32Array(points * 4)); this.put('I', new Uint32Array(corners)); this.many = [0, 1, 2].map(() => new Int32Array(256));
  }
  /** Three buffers: where each point is and to which shape it belongs, which way it looks and how deep it lies, and the corners. Put a new one in the place of the old one. */
  put(what, array) {
    const g = this.geo, gl = this.gl, flat = what === 'I', old = flat ? g.index : this[what], b = flat ? new THREE.BufferAttribute(array, 1) : new THREE.InterleavedBuffer(array, 4), at = (n, o) => new THREE.InterleavedBufferAttribute(b, n, o);
    b.onUpload(() => { b.own = gl.getParameter(flat ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING); }); if (old) { array.set(old.array); if (old.own) gl.deleteBuffer(old.own); }      // three.js would only let go of all of them together
    if (flat) g.setIndex(b); else { this[what] = b; g.setAttribute(what === 'A' ? 'position' : 'normal', at(3, 0)); g.setAttribute(what === 'A' ? 'shape' : 'ao', at(1, 3)); }
  }
  /** Lay a shape down where there is room. */
  take(b) {
    const { position: P, normal: N, ao: O } = b.geo.attributes, I = b.geo.index, v = P.count, k = I ? I.count : v, g = this.gap(v, k); if (!g) { while (!this.grow()); return this.take(b); }
    const at = g[0], from = g[2]; g[0] += v; g[1] -= v; g[2] += k; g[3] -= k; if (!g[1] && !g[3]) this.gaps.splice(this.gaps.indexOf(g), 1);
    const p = P.array, n = N.array, o = O.array, X = this.A.array, Y = this.N.array, J = this.geo.index.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0, j = at * 4, t = 0; i < v; i++, j += 4, t += 3) { X[j] = p[t]; X[j + 1] = p[t + 1]; X[j + 2] = p[t + 2]; X[j + 3] = b.id; Y[j] = n[t]; Y[j + 1] = n[t + 1]; Y[j + 2] = n[t + 2]; Y[j + 3] = o[i]; for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], p[t + e]); hi[e] = Math.max(hi[e], p[t + e]); } }
    for (let i = 0; i < k; i++) J[from + i] = at + (I ? I.array[i] : i);
    for (const [a, x, y] of [[this.A, at * 4, v * 4], [this.N, at * 4, v * 4], [this.geo.index, from, k]]) { a.addUpdateRange(x, y); a.needsUpdate = true; }
    b.room = [at, v, from, k]; b.mid = lo.map((l, i) => (l + hi[i]) * .5); const X1 = Math.max(-lo[0], hi[0]), Y1 = Math.max(-lo[1], hi[1]); b.wide = Math.hypot(X1, Y1); b.tall = hi[2]; b.box = [X1, Y1]; b.span = Math.hypot(X1, Y1, Math.max(-lo[2], hi[2])); b.geo.dispose(); b.geo = null; if (b.key[0] === 'M') b.make = null;      // a sculpted shape stays for good: this is the only copy now
  }
  gap(v, k) { return this.gaps.find(g => g[1] >= v && g[3] >= k); }
  /** Half as much room again: one of the three buffers at a time, for copying one takes a while. True when it is done. */
  grow() {
    const [p, c] = this.size, [P, C] = [p, c].map(n => Math.ceil(n * 1.5));
    for (const k of ['A', 'N']) if (this[k].count < P) { this.put(k, new Float32Array(P * 4)); return false; }
    this.put('I', new Uint32Array(C)); this.gaps.push([p, P - p, c, C - c]); this.join(); this.size = [P, C]; return true;
  }
  /** Is it getting tight? Then make room now, while nobody is on the move. One step in each frame. */
  ease() { if (this.A.count > this.size[0] || this.gaps.reduce((n, g) => n + g[1], 0) < this.size[0] * .2 || this.gaps.reduce((n, g) => n + g[3], 0) < this.size[1] * .2) this.grow(); }
  /** Gaps that touch become one. */
  join() { const g = this.gaps.sort((a, b) => a[0] - b[0] || a[2] - b[2]), out = [g[0]]; for (const x of g.slice(1)) { const l = out[out.length - 1]; if (l[0] + l[1] === x[0] && l[2] + l[3] === x[2]) { l[1] += x[1]; l[3] += x[3]; } else out.push(x); } this.gaps = out; }
  /** Where two stones lie in the very same plane, the one drawn last is seen: from near to far by the middle of the shape, and then by age. */
  order(eye) {
    const l = this.list; if (eye) { const e = m4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).elements; for (const b of l) b.z = e[2] * b.mid[0] + e[6] * b.mid[1] + e[10] * b.mid[2] + e[14]; l.sort((a, b) => a.z - b.z || a.born - b.born); }
    if (l.length > this.many[0].length) this.many = this.many.map(() => new Int32Array(l.length * 2)); const [c, f, m] = this.many; for (let i = 0; i < l.length; i++) { const b = l[i]; c[i] = b.room[3]; f[i] = b.room[2] * 4; m[i] = b.n; }
  }
  draw(r) {
    const gl = r.getContext(), X = this.multi ??= gl.getExtension('WEBGL_multi_draw') || false, [c, f, m] = this.many, n = this.list.length;
    if (X) X.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, c, 0, gl.UNSIGNED_INT, f, 0, m, 0, n); else for (let i = 0; i < n; i++) gl.drawElementsInstanced(gl.TRIANGLES, c[i], gl.UNSIGNED_INT, f[i], m[i]);
  }
}
const m4 = new THREE.Matrix4();

export class Pool {
  /** points, corners: how much room to make for shapes at first; half as much again whenever they do not fit, which costs three late frames, so it had better not be in the first minute. shadow: do these stones throw one? */
  constructor(r3, scene, mat, depth, { points = 1 << 18, corners = points * 3, stones = 6000, shadow = true, order = 0 } = {}) {
    this.r3 = r3; this.scene = scene; this.mat = mat; this.depth = depth; this.shadow = shadow; this.order = order; this.map = new Map(); this.shapes = new Map(); this.tick = 0; this.models = new Map(); this.group = new THREE.Group(); scene.add(this.group);
    this.live = []; this.apart = []; this.pots = []; this.ids = []; this.top = this.born = this.rows = this.count = 0; this.bed = new Bed(this, points, corners); this.group.add(this.bed.mesh); this.room(stones);
  }
  /** Room for n stones. Three textures take turns: the graphics card may still be reading the last one. */
  room(n) {
    const rows = this.rows = Math.ceil(n / ROW); this.all = new Float32Array(WIDE * 4 * (HEAD + rows)); this.bits = new Uint32Array(this.all.buffer); for (const t of this.tex || []) t.dispose();
    this.tex = [0, 1, 2].map(() => { const t = new THREE.DataTexture(this.all, WIDE, HEAD + rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.r3.initTexture(t); return t; });
  }
  /** Register a sculpted model: pool.model('rook', { color: geometry, rim: geometry, '#dda53a': geometry }, optional low-detail version of the same).
      Parts are painted with the colours the game passes to g.solid(), or with a fixed hex. A single geometry means { color: geometry }. */
  model(name, parts, low = null) {
    const list = o => Object.entries(o.isBufferGeometry ? { color: o } : o).map(([paint, geo]) => { if (!geo.attributes.normal) geo.computeVertexNormals(); if (!geo.attributes.ao) geo.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1)); return { paint, geo }; });
    const hi = list(parts), lo = low ? list(low) : null;
    this.models.set(name, hi.map(p => ({ paint: p.paint, hi: this.bucket('M' + name + '/' + p.paint, () => p.geo), lo: lo ? this.bucket('M' + name + '/' + p.paint + '-', () => (lo.find(q => q.paint === p.paint) || p).geo) : null })));
  }
  /** Shape of an op -> bucket and how to scale it. */
  shape(op, bevel) {
    const dim = Math.max(op.w, op.h, 1), ratio = op.t / dim, q = Math.round(Math.log(ratio) / .3), tq = Math.exp(q * .3);
    let key, src = op;
    if (op.key[0] === 'C') key = 'C' + q + (op.w < 90 ? 's' : ''); else {
      const id = op.key + '/' + q; key = this.shapes.get(id);
      if (!key) { key = 'P' + q; const f = 700 / dim, add = p => { for (const [x, y] of p) key += Math.round((x - op.x) * f) + ',' + Math.round((y - op.y) * f) + ' '; key += '|'; }; add(op.outer); op.holes.forEach(add); if (this.shapes.size > 20000) this.shapes.clear(); this.shapes.set(id, key); }
    }
    return { b: this.bucket(key, () => solidGeometry({ ...src, x: src.x, y: src.y, t: tq * dim, unit: dim }, bevel, dim)), k: dim / 1000, kz: op.t / tq / 1000 };
  }
  bucket(key, make) { let b = this.map.get(key); if (!b) this.map.set(key, b = new Bucket(make, this, key)); return b; }
  /** Have this shape ready before any stone has it. False: there has to be more room first; ask again in the next frame. */
  lay(b) { b.used = Math.max(b.used, this.tick + 1800); if (b.room || b.mesh || b.gone || !b.geo) return true; const I = b.geo.index, v = b.geo.attributes.position.count; if (!this.bed.gap(v, I ? I.count : v)) { this.bed.grow(); return false; } this.bed.take(b); return true; }
  number() { return this.ids.pop() ?? this.top++; }
  /** The paint of the last model that got its own is handed to the driver soon, not in the middle of the first flight that needs it. */
  brew() { if (this.apart.length) this.pots.push(this.apart.at(-1).mesh); }
  /** One of those, every few frames: whoever asks the driver for anything waits until it has done all it was given before. */
  stir() {
    const m = this.pots.shift(), r = this.r3, was = r?.getRenderTarget?.(); if (!m || !r?.compile) return;
    r.setRenderTarget(this.ahead ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); r.compile(m, this.eye0 ||= new THREE.PerspectiveCamera(), this.scene); r.setRenderTarget(was);
  }
  /** Has the driver made all the paints it was given? Asking for a new one before that holds up the frame. */
  calm() { return !this.pots.length && !!this.r3?.info?.programs?.every(p => p.isReady()); }
  /** These stones have a paint of their own: they are drawn by themselves, after the others. */
  alone(b, mat, order) {
    const g = new THREE.InstancedBufferGeometry(), m = b.mesh = new THREE.Mesh(g, mat); g.index = b.geo.index; for (const k in b.geo.attributes) g.setAttribute(k, b.geo.attributes[k]);
    m.frustumCulled = m.matrixAutoUpdate = false; m.renderOrder = order; this.apart.push(b); this.scene.add(m);
  }
  begin() { this.tick++; for (const b of this.live) b.n = 0; this.live.length = 0; }
  end() {
    const live = this.live, bed = this.bed; let n = 0; for (const b of live) n += b.n; if (n > this.rows * ROW) this.room(n * 1.5);
    const A = this.all; let at = 0; bed.list.length = 0; for (const b of this.apart) b.mesh.visible = b.n > 0;
    for (const b of live) {
      b.used = this.tick; if (b.mesh) { this.paint(b); continue; } if (!b.room) bed.take(b);
      A[b.id * 4] = at; A.set(b.n === b.cap ? b.a : b.a.subarray(0, b.n * STRIDE), WIDE * 4 * HEAD + at * STRIDE); at += b.n; bed.list.push(b);
    }
    this.count = at; bed.mesh.visible = at > 0; bed.order();
    if (at) {
      const r = this.r3, gl = r.getContext(), t = this.tex[this.tick % 3]; r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(t).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, Math.ceil(this.top / WIDE), gl.RGBA, gl.FLOAT, A); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, HEAD, WIDE, Math.ceil(at / ROW), gl.RGBA, gl.FLOAT, A, WIDE * 4 * HEAD); this.mat.uniforms.uStones.value = t;
    }
    this.stats = { stones: n, calls: this.apart.reduce((k, b) => k + b.mesh.visible, at ? 1 : 0), shapes: this.map.size }; if (this.tick % 120 === 0 && this.map.size > 500) this.tidy();
  }
  /** Shapes nobody has needed for a while make room for others. (Sculpted ones stay.) */
  tidy() { for (const [k, b] of this.map) if (this.tick - b.used > 900 && k[0] !== 'M') { this.map.delete(k); this.ids.push(b.id); if (b.room) this.bed.gaps.push(b.room); b.room = null; b.gone = true; } if (this.bed.gaps.length > 1) this.bed.join(); }
  /** Some board had kept this shape after all: cut it again. */
  back(b) { b.gone = false; b.id = this.number(); b.geo ||= b.make(); this.map.set(this.map.has(b.key) ? b.key + '~' + b.id : b.key, b); }
  paint(b) {
    const g = b.mesh.geometry; if (b.seen !== b.a) { b.seen = b.a; const u = b.buf = new THREE.InstancedInterleavedBuffer(b.a, STRIDE, 1); u.setUsage(THREE.DynamicDrawUsage); ['iR0', 'iR1', 'iR2', 'iCol', 'iFx'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(u, 4, i * 4))); g._maxInstanceCount = undefined; }      // three.js remembers the first size it saw
    g.instanceCount = b.n; b.buf.clearUpdateRanges(); b.buf.addUpdateRange(0, b.n * STRIDE); b.buf.needsUpdate = true;
  }
  /** A number that changes when any stone does. */
  print() {
    let h = 17; const B = this.bits, o = WIDE * 4 * HEAD; for (let i = o, e = o + this.count * STRIDE; i < e; i++) h = Math.imul(h ^ B[i], 16777619); for (const b of this.live) h = Math.imul(h ^ b.id * 4096 + b.n, 16777619); return h;
  }
}
