// node pack.mjs <dir of .raw> <out.bin>: quantise, sort for locality, delta, deflate.
// File: JSON head length (u32), head, then one deflate-raw stream. Each mesh is: counts, then index, position, normal and occlusion streams.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const [dir, out] = process.argv.slice(2), NAMES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king', 'cross', 'coil', 'coin', 'token', 'ringed', 'die', 'pebble', 'bowl', 'bloom'];
const head = [], bytes = []; const zig = x => (x << 1) ^ (x >> 31), put = (a, x) => { x >>>= 0; while (x > 127) { a.push(x & 127 | 128); x >>>= 7; } a.push(x); };
for (const name of NAMES) {
  const f = path.join(dir, name + '.raw'); if (!fs.existsSync(f)) { console.log('missing', name); continue; } const b = fs.readFileSync(f); let o = 0; const lods = [];
  for (let k = 0; k < 2; k++) { const parts = [];
    for (let m = 0; m < 8; m++) {
      const nv = b.readInt32LE(o), nt = b.readInt32LE(o + 4); o += 8; const F = n => { const a = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * 4)); o += n * 4; return a; }, P = F(nv * 3), N = F(nv * 3), A = F(nv), I = new Int32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + nt * 12)); o += nt * 12; if (!nt) continue;
      // walk from triangle to triangle so that neighbours sit together
      const vt = Array.from({ length: nv }, () => []); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) vt[I[t * 3 + e]].push(t); const seen = new Uint8Array(nt), ord = [], q = []; let next = 0;
      const id = new Int32Array(nv).fill(-1), vs = []; const take = v => { if (id[v] < 0) { id[v] = vs.length; vs.push(v); } return id[v]; };
      while (ord.length < nt) { if (!q.length) { while (seen[next]) next++; q.push(next); seen[next] = 1; } const t = q.pop(); ord.push(t); for (let e = 0; e < 3; e++) take(I[t * 3 + e]); for (let e = 0; e < 3; e++) for (const u of vt[I[t * 3 + e]]) if (!seen[u]) { seen[u] = 1; q.push(u); } }
      const s = { i: [], p: [[], [], []], n: [[], []], a: [] }; let hi = 0; for (const t of ord) { let r = [0, 1, 2].map(e => id[I[t * 3 + e]]); for (const v of r) { put(s.i, zig(hi - v)); if (v === hi) hi++; else if (v > hi) hi = v + 1; } }
      const last = [0, 0, 0, 0, 0, 0]; for (const v of vs) { for (let c = 0; c < 3; c++) { const x = Math.round(P[v * 3 + c] * 4096); put(s.p[c], zig(x - last[c])); last[c] = x; }
        let [x, y, z] = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z); x /= l; y /= l; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; [x, y].forEach((w, c) => { const g = Math.round(w * 255); put(s.n[c], zig(g - last[3 + c])); last[3 + c] = g; }); const a = Math.round(Math.max(0, Math.min(1, A[v])) * 63); put(s.a, zig(a - last[5])); last[5] = a; }
      const S = [s.i, ...s.p, ...s.n, s.a]; parts.push([m, nv, nt]); for (const x of S) for (const y of x) bytes.push(y);
    } lods.push(parts); }
  head.push([name, ...lods]);
}
const raw = Buffer.from(bytes), z = zlib.deflateRawSync(raw, { level: 9 }), h = Buffer.from(JSON.stringify(head)), n = Buffer.alloc(4); n.writeUInt32LE(h.length); fs.writeFileSync(out, Buffer.concat([n, h, z]));
for (const [name, a, b] of head) console.log(name.padEnd(8), 'hi', a.reduce((x, p) => x + p[2], 0), JSON.stringify(a.map(p => [p[0], p[2]])), 'low', b.reduce((x, p) => x + p[2], 0)); console.log('raw', raw.length, 'packed', z.length + h.length + 4);
