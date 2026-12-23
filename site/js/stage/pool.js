// Thousands of stones, few draw calls: one instanced mesh per distinct shape.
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

class Bucket {
  constructor(geo, mat, depth, cap = 16) {
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = geo.index; for (const k in geo.attributes) this.geo.setAttribute(k, geo.attributes[k]);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.customDepthMaterial = depth; this.mesh.matrixAutoUpdate = false;
    this.n = 0; this.used = 0; this.grow(cap);
  }
  grow(cap) {
    const a = new Float32Array(cap * STRIDE); if (this.a) a.set(this.a); this.a = a; this.cap = cap;
    const b = this.buf = new THREE.InstancedInterleavedBuffer(a, STRIDE, 1); b.setUsage(THREE.DynamicDrawUsage);
    ['iR0', 'iR1', 'iR2', 'iCol', 'iFx'].forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    this.geo._maxInstanceCount = undefined;      // three.js remembers the first size it saw
  }
  next() { if (this.gone) this.pool.back(this); if (this.n === this.cap) this.grow(this.cap * 2); return this.n++ * STRIDE; }
}

export class Pool {
  constructor(scene, mat, depth) { this.scene = scene; this.mat = mat; this.depth = depth; this.map = new Map(); this.shapes = new Map(); this.tick = 0; this.models = new Map(); this.group = new THREE.Group(); scene.add(this.group); }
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
  bucket(key, make) { let b = this.map.get(key); if (!b) { b = new Bucket(make(), this.mat, this.depth); b.key = key; b.pool = this; this.map.set(key, b); this.group.add(b.mesh); } return b; }
  /** Someone had kept this shape after it was put away (the small cubes' trays are shared): without this its stones would be laid and never seen. */
  back(b) { b.gone = false; this.map.set(this.map.has(b.key) ? b.key + '~' + b.mesh.id : b.key, b); this.group.add(b.mesh); }
  begin() { this.tick++; for (const b of this.map.values()) b.n = 0; }
  end() {
    let stones = 0, calls = 0;
    for (const [k, b] of this.map) {
      b.mesh.visible = b.n > 0; b.geo.instanceCount = b.n;
      if (b.n) { b.used = this.tick; b.buf.clearUpdateRanges(); b.buf.addUpdateRange(0, b.n * STRIDE); b.buf.needsUpdate = true; stones += b.n; calls++; }
      else if (this.tick - b.used > 900 && this.map.size > 500 && k[0] !== 'M') { this.group.remove(b.mesh); b.geo.dispose(); this.map.delete(k); b.gone = true; }
    }
    this.stats = { stones, calls, shapes: this.map.size };
  }
}
