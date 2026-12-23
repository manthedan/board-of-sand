// A small sculptor's bench: signed distance shapes -> surface nets -> fewer triangles -> baked shade -> bytes.
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
export const { sin, cos, abs, min, max, sqrt, hypot, exp, atan2, PI, floor } = Math, TAU = PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* smooth joins */
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
/* shapes at a point */
export const ball = (x, y, z, r) => hypot(x, y, z) - r;
export const egg = (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c); return k0 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
export const box = (x, y, z, a, b, c, r = 0) => { const X = abs(x) - a + r, Y = abs(y) - b + r, Z = abs(z) - c + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; };
/** a rod from A to B, radius ra at A and rb at B */
export const rod = (x, y, z, A, B, ra, rb = ra) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h); };
export const along = (x, y, z, A, B) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2]; return clamp(((x - A[0]) * bx + (y - A[1]) * by + (z - A[2]) * bz) / (bx * bx + by * by + bz * bz)); };
export const chain = (x, y, z, P, R, k = 0) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const e = rod(x, y, z, P[i], P[i + 1], R[i], R[i + 1]); d = k ? smin(d, e, k) : min(d, e); } return d; };

/** Surface nets over the box [lo, hi] in cells of h. */
export function nets(f, lo, hi, h) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [X, Y, Z] = n, g = new Float32Array(X * Y * Z).fill(9), B = 6;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {      // skip the empty blocks
    const c = B / 2 * h, d = f(lo[0] + i * h + c, lo[1] + j * h + c, lo[2] + k * h + c); if (abs(d) > B * h * 1.9) { const s = d > 0 ? 9 : -9; if (s < 0) for (let c2 = k; c2 < min(Z, k + B); c2++) for (let b = j; b < min(Y, j + B); b++) for (let a = i; a < min(X, i + B); a++) g[(c2 * Y + b) * X + a] = -9; continue; }
    for (let c2 = k; c2 < min(Z, k + B); c2++) for (let b = j; b < min(Y, j + B); b++) for (let a = i; a < min(X, i + B); a++) g[(c2 * Y + b) * X + a] = f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const id = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [], at = (i, j, k) => (k * Y + j) * X + i;
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0; const v = []; for (let c = 0; c < 8; c++) { const d = g[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(d); if (d < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, q = 0; for (let a = 0; a < 8; a++) for (const ax of [1, 2, 4]) { if (a & ax) continue; const b = a | ax; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (ax === 1 ? t : 0); sy += (a >> 1 & 1) + (ax === 2 ? t : 0); sz += (a >> 2) + (ax === 4 ? t : 0); q++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / q) * h, lo[1] + (j + sy / q) * h, lo[2] + (k + sz / q) * h);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const a = g[at(i, j, k)] < 0; const quad = (p, q, r, s, flip) => { if (min(p, q, r, s) < 0) return; flip ? idx.push(p, r, q, p, s, r) : idx.push(p, q, r, p, r, s); };
    if (a !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
export const grad = (f, x, y, z, e = .0016) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), g = [a - b - c + d, -a - b + c + d, -a + b - c + d], l = hypot(...g) || 1; return g.map(v => v / l); };
const HEMI = Array.from({ length: 26 }, (_, i) => { const z = 1 - (i + .5) / 26, r = sqrt(1 - z * z), a = i * 2.39996; return [r * cos(a), r * sin(a), z]; });
/** How much of the sky does a point see? all: distance to everything in the piece. The floor counts too. */
function sky(all, p, n, reach) {
  const u = abs(n[2]) < .9 ? [-n[1], n[0], 0] : [0, -n[2], n[1]], l = hypot(...u); u.forEach((v, i) => { u[i] = v / l; }); const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  let s = 0, W = 0;
  for (const h of HEMI) { const d = [0, 1, 2].map(i => u[i] * h[0] + w[i] * h[1] + n[i] * h[2]); let t = .008, v = 1; for (let k = 0; k < 14 && t < reach; k++) { const x = p[0] + n[0] * .004 + d[0] * t, y = p[1] + n[1] * .004 + d[1] * t, z = p[2] + n[2] * .004 + d[2] * t, q = min(all(x, y, z), z + .004); v = min(v, clamp(q / t * 5 + .15)); if (v < .02) break; t += max(q, .008); } s += v * h[2]; W += h[2]; }
  return s / W;
}
/** One part of a piece. f: its own shape; all: everything together, for the shade. want: triangles. */
export function part(paint, f, { lo, hi, h = .008, want = 2000, all = f, reach = .3, err = .02, ne = .0016, ground = true }) {
  const m = nets(f, lo, hi, h); let idx = m.idx, pos = m.pos; const full = idx.length / 3;
  if (full > want) [idx] = MeshoptSimplifier.simplify(idx, pos, 3, want * 3, err, []);
  // reorderMesh changes the index buffer in place and gives the new place of each vertex
  const work = new Uint32Array(idx), [remap, uniq] = MeshoptEncoder.reorderMesh(work, true, true); const P = new Float32Array(uniq * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let k = 0; k < 3; k++) P[remap[i] * 3 + k] = pos[i * 3 + k];
  const N = new Float32Array(uniq * 3), A = new Float32Array(uniq);
  for (let i = 0; i < uniq; i++) { const q = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = grad(f, ...q, ne); N.set(n, i * 3); A[i] = sky(all, q, n, reach); }
  console.log(`  ${paint}: ${full} -> ${work.length / 3} triangles, ${uniq} points`);
  return { paint, pos: P, nor: N, ao: A, idx: work };
}

/** Several parts under one paint, cut each with its own knife. */
export function join(...l) { const out = { paint: l[0].paint }, cat = (T, k, n = 0) => { const a = new T(l.reduce((s, p) => s + p[k].length, 0)); let at = 0; for (const p of l) { a.set(n ? p[k].map(i => i + n - 1) : p[k], at); at += p[k].length; if (n) n += p.pos.length / 3; } return a; }; out.pos = cat(Float32Array, 'pos'); out.nor = cat(Float32Array, 'nor'); out.ao = cat(Float32Array, 'ao'); out.idx = cat(Uint32Array, 'idx', 1); return out; }

/* ---------- bytes ---------- */
/** pieces: { name: [part, ...] }. A json head, then for each part: points (3 x u16), normals (2 x i8, octahedral), shade (u8), corners (varint of zigzag steps). */
export function pack(pieces) {
  const head = {}, body = []; let at = 0; const push = b => { body.push(Buffer.from(b)); at += b.length; };
  for (const [name, parts] of Object.entries(pieces)) head[name] = parts.map(p => {
    const n = p.pos.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = min(lo[i % 3], p.pos[i]); hi[i % 3] = max(hi[i % 3], p.pos[i]); } const s = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 65535, o = at;
    const q = new Uint16Array(n * 3); for (let i = 0; i < n * 3; i++) q[i] = Math.round((p.pos[i] - lo[i % 3]) / s);
    // each axis on its own, low bytes then high bytes, so that gzip finds the pattern
    const b = new Uint8Array(n * 9); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { b[k * 2 * n + i] = q[i * 3 + k] & 255; b[(k * 2 + 1) * n + i] = q[i * 3 + k] >> 8; }
    for (let i = 0; i < n; i++) { let [x, y, z] = p.nor.slice(i * 3, i * 3 + 3); const l = abs(x) + abs(y) + abs(z); x /= l; y /= l; if (z < 0) [x, y] = [(1 - abs(y)) * (x < 0 ? -1 : 1), (1 - abs(x)) * (y < 0 ? -1 : 1)]; b[6 * n + i] = Math.round(x * 127) & 255; b[7 * n + i] = Math.round(y * 127) & 255; b[8 * n + i] = Math.round(clamp(p.ao[i]) * 255); }
    push(b); const v = []; let last = 0; for (const i of p.idx) { let d = i - last; last = i; d = d < 0 ? -d * 2 - 1 : d * 2; while (d > 127) { v.push(d & 127 | 128); d >>= 7; } v.push(d); } push(Uint8Array.from(v));
    return [p.paint, o, n, p.idx.length, ...lo.map(x => +x.toFixed(5)), +s.toPrecision(8)];
  });
  const j = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(j.length); return Buffer.concat([len, j, ...body]);
}
