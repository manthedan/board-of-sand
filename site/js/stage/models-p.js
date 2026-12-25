// The pieces of First capture (stones of slate and of clam shell) and of Dots and boxes (clay pegs with bronze heads, cords, seals).
// Everything is cut at load from profiles and lines, z up, front is -y, one unit is the width of what it stands on.
import * as THREE from 'three';
import { M, mix, clamp, lerp } from '../lib.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI, sqrt } = Math;

/* ---------- the chisel ---------- */
class Cut {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a); return this.a.length - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g; }
}
/** Through a profile of [r, z, ao], round and round, from below up to the middle. Corners sharper than about forty degrees stay sharp. */
function lathe(prof, seg, c = new Cut(), x = 0, y = 0) {
  const n = prof.length, dir = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1; dir.push([dz / l, -dr / l]); }
  const rows = []; for (let i = 0; i < n; i++) { const a = dir[i - 1], b = dir[i], put = q => rows.push([...prof[i].slice(0, 2), q[0], q[1], prof[i][2] ?? 1, i]); if (!a) put(b); else if (!b) put(a); else if (a[0] * b[0] + a[1] * b[1] < .72) { put(a); put(b); } else { const l = hypot(a[0] + b[0], a[1] + b[1]); put([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } }
  let was = null, wr = null; for (const r of rows) { const now = []; for (let s = 0; s < seg; s++) { const t = TAU * s / seg, C = cos(t), D = sin(t); now.push(c.v(x + r[0] * C, y + r[0] * D, r[1], r[2] * C, r[2] * D, r[3], r[4])); } if (was && wr[5] !== r[5]) for (let s = 0; s < seg; s++) { const j = (s + 1) % seg; if (wr[0] > 1e-6) c.tri(was[s], was[j], now[j]); if (r[0] > 1e-6) c.tri(was[s], now[j], now[s]); } was = now; wr = r; }
  return c;
}
const put = (pool, name, parts, low) => { const geo = o => Object.fromEntries(Object.entries(o).filter(([, c]) => c.a.length).map(([k, c]) => [k, c.geo()])); pool.model(name, geo(parts), low && geo(low)); };

/* ---------- First capture ---------- */
const FLAT = .2, over = r => FLAT * (1 - max(0, min(1, r)) ** 2.15) ** .6;      // half as high as thick: a lens with a soft edge, as such stones are ground
const lens = (k, seg, from = -1, c) => lathe(Array.from({ length: k + 1 }, (_, i) => { const t = lerp(from, 1, i / k), r = cos(t * PI / 2) ** .62; return [i === k ? 0 : .5 * r, FLAT + (t < 0 ? -1 : 1) * over(r), t < 0 ? lerp(1, .35, -t) : 1]; }), seg, c);
/** The upper half of a shell stone, laid out in strips along the lines in which the shell grew: broad pale ones, and fine dark ones a little lower. */
function shell(lines, along) {
  const pale = new Cut(), dark = new Cut(), bend = .2, c0 = -.5 - bend * .02, at = (q, y) => q + bend * (.25 - y * y) - bend * .25 + .012 * sin(q * 31 + y * 5);
  const slope = r => { const e = 1e-3; return (over(min(1, r + e)) - over(max(0, r - e))) / (2 * e); };
  const top = (x, y, tip) => { let R = hypot(x, y) * 2; if (R > 1) { x /= R; y /= R; R = 1; } const g = min(9, -slope(min(.9985, R)) * 2), l = R || 1, nx = g * x * 2 / l + tip, ny = g * y * 2 / l, k = hypot(nx, ny, 1); return [x, y, FLAT + over(R), nx / k, ny / k, 1 / k]; };
  /** Where a line leaves the disc. */
  const ends = q => { const inside = y => hypot(at(q, y), y) < .5, m = 0; if (!inside(m)) return null; const go = s => { let a = 0, b = .5 * s; for (let i = 0; i < 14; i++) { const h = (a + b) / 2; if (inside(h)) a = h; else b = h; } return a; }; return [go(-1), go(1)]; };
  let q = -.5; const step = 1 / lines, cuts = [q]; for (let i = 0; q < .5; i++) { const w = step * (.8 + .45 * sin(i * 2.7) ** 2); cuts.push(q + w * .8, q + w); q += w; }
  const row = (cut, q, tip) => { const e = ends(clamp(q, -.4995, .4995)) || [0, 0], out = []; for (let j = 0; j <= along; j++) { const f = j / along, y = lerp(e[0], e[1], .5 - cos(f * PI) / 2); out.push(cut.v(...top(at(clamp(q, -.4995, .4995), y), y, tip))); } return out; };
  for (let i = 0; i + 1 < cuts.length; i++) { const thin = i % 2, cut = thin ? dark : pale, a = row(cut, cuts[i], thin ? .16 : -.03), b = row(cut, cuts[i + 1], thin ? -.16 : .03); for (let j = 0; j < along; j++) { cut.tri(a[j], b[j], b[j + 1]); cut.tri(a[j], b[j + 1], a[j + 1]); } }
  return [pale, dark];
}
function stones(pool) {
  put(pool, 'go slate', { color: lens(26, 60) }, { color: lens(8, 20) });
  const [pale, dark] = shell(17, 18); lathe(Array.from({ length: 9 }, (_, i) => { const t = -1 + i / 8, r = cos(t * PI / 2) ** .62; return [.5 * r, FLAT - over(r), lerp(1, .35, -t)]; }), 60, pale); put(pool, 'go clam', { color: pale, rim: dark }, { color: lens(8, 20) });
  const band = (seg, k) => lathe(Array.from({ length: k + 1 }, (_, i) => { const t = -PI * .62 + PI * 1.24 * i / k; return [.497 + .026 * cos(t), FLAT + .036 * sin(t), 1]; }), seg); put(pool, 'go band', { color: band(60, 8) }, { color: band(20, 3) });
}

export const sculpt = pool => { stones(pool); };
