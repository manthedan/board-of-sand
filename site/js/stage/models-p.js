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

/* ---------- Dots and boxes ---------- */
const TWINE = '#7d6847';
/** A twisted cord along x, one unit from peg to peg, eight whole turns, so that an eighth of it can stand for it while it swings. */
const LAYS = 8, YARN = .0205, OFF = .0192;
function cordage(from, to, turns, sides, fine, k, c = new Cut(), r = YARN) {
  const N = Math.round(fine * turns), tilt = TAU * OFF * LAYS, q = hypot(1, tilt), rows = []; for (let i = 0; i <= N; i++) { const f = i / N, a = TAU * (turns * f + k / 3), cy = OFF * cos(a), cz = OFF * sin(a), row = []; for (let j = 0; j < sides; j++) { const b = TAU * j / sides, u = cos(b), w = sin(b), nx = -w * tilt / q, ny = u * cos(a) - w * sin(a) / q, nz = u * sin(a) + w * cos(a) / q; row.push(c.v(lerp(from, to, f) + r * nx, cy + r * ny, cz + r * nz, nx, ny, nz, lerp(.3, 1, clamp(.5 + u * .8)))); } rows.push(row); }
  for (let i = 0; i < N; i++) for (let j = 0; j < sides; j++) { const l = (j + 1) % sides; c.tri(rows[i][j], rows[i + 1][l], rows[i + 1][j]); c.tri(rows[i][j], rows[i][l], rows[i + 1][l]); } return c;
}
/** An outline (seen from above, against the clock) drawn in and up along [how wide, how high, ao]; every side keeps its own flat face. The last step closes it. */
function plate(o, prof, c = new Cut(), x = 0, y = 0) {
  const n = o.length; for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; for (let k = 0; k + 1 < prof.length; k++) { const [r0, z0, s0 = 1] = prof[k], [r1, z1, s1 = 1] = prof[k + 1], P = [a[0] * r0, a[1] * r0, z0], Q = [b[0] * r0, b[1] * r0, z0], R = [b[0] * r1, b[1] * r1, z1], S = [a[0] * r1, a[1] * r1, z1], u = r0 > 1e-6 ? [Q[0] - P[0], Q[1] - P[1], 0] : [R[0] - S[0], R[1] - S[1], 0], w = [S[0] - P[0], S[1] - P[1], z1 - z0], m = [u[1] * w[2], -u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...m) || 1, e = q => c.v(x + q[0], y + q[1], q[2], m[0] / l, m[1] / l, m[2] / l, q === P || q === Q ? s0 : s1), v = [e(P), e(Q), e(R), e(S)]; c.tri(v[0], v[1], v[2]); if (r1 > 1e-6) c.tri(v[0], v[2], v[3]); } } return c;
}
/** A petal, softly domed: an oval that is wider outside, along the angle a. */
function petal(c, a, from, to, wide, z, h, seg, rings) {
  const C = cos(a), S = sin(a), mid = (from + to) / 2, L = (to - from) / 2, at = (r, b) => { const u = cos(b) * r, w = sin(b) * r * (1 + .28 * u); return [mid + L * u, wide * w, z + h * sqrt(max(0, 1 - r * r))]; }, rows = [];
  for (let i = 0; i <= rings; i++) { const r = sin((1 - i / rings) * PI / 2), row = []; for (let j = 0; j < (i === rings ? 1 : seg); j++) { const b = TAU * j / seg, [x, y, q] = at(r, b), k = h / max(.12, sqrt(1 - r * r)), nx = k * cos(b) * r / L, ny = k * sin(b) * r / wide, l = hypot(nx, ny, 1); row.push(c.v(x * C - y * S, x * S + y * C, q, (nx * C - ny * S) / l, (nx * S + ny * C) / l, 1 / l, i ? 1 : .55)); } rows.push(row); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const l = (j + 1) % seg, A = rows[i], B = rows[i + 1]; if (i === rings - 1) c.tri(A[j], A[l], B[0]); else { c.tri(A[j], A[l], B[l]); c.tri(A[j], B[l], B[j]); } } return c;
}
const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
function yard(pool) {
  // a peg: thrown on the wheel, waisted where the cords run, twine round the waist, and a head of bronze
  const peg = seg => { const foot = [[.5, 0, .3], [.5, .05, .7], [.478, .085], [.41, .12, .8], [.4, .15, .75], [.415, .18]], waist = arc(8, f => [lerp(.36, .25, sin(f * PI) ** .8), lerp(.24, .74, f), lerp(.95, .5, sin(f * PI))]); return lathe([...foot, ...waist, [.4, .775, .6], [.43, .81], [.42, .85], [.36, .872, .6]], seg); };
  const head = (seg, k) => lathe([[.37, .85, .4], [.392, .875, .8], [.4, .905], [.385, .93, .9], [.335, .945, .7], ...arc(k, f => [.325 * cos(f * PI / 2), .95 + .185 * sin(f * PI / 2) ** .9])], seg);
  const twine = (seg, k, n) => { const c = new Cut(); for (let i = 0; i < n; i++) { const z = .5 + (i - (n - 1) / 2) * .068; lathe(arc(k, f => { const a = lerp(-PI * .55, PI * .55, f); return [.262 + .034 * cos(a), z + .034 * sin(a), .55 + .45 * cos(a)]; }), seg, c); } return c; };
  put(pool, 'boxes peg', { color: peg(40), rim: head(40, 9), [TWINE]: twine(32, 5, 4) }, { color: peg(14), rim: head(14, 3) });
  const line = (from, to, turns, sides, fine) => ({ color: cordage(from, to, turns, sides, fine, 1, cordage(from, to, turns, sides, fine, 0)), rim: cordage(from, to, turns, sides, fine, 2) });
  put(pool, 'boxes cord', line(-.5, .5, LAYS, 8, 10), line(-.5, .5, LAYS, 4, 5)); put(pool, 'boxes strand', line(-.0635, .0635, 1.016, 8, 10), line(-.0635, .0635, 1.016, 4, 5));
  // your seal: a round one with a rosette of eight petals; theirs stands on its corner and bears a star cut in planes
  const round = seg => lathe([[.5, 0, .4], [.5, .07, .9], [.485, .098], [.455, .112], [.425, .1, .9], [.41, .07, .55], [.395, .062, .6], [0, .066]], seg), leaves = (s, k) => { const c = new Cut(); for (let i = 0; i < 8; i++) petal(c, (i + .5) * PI / 4, .115, .375, .078, .06, .052, s, k); return lathe(arc(k + 1, f => [.088 * cos(f * PI / 2), .062 + .062 * sin(f * PI / 2), lerp(.6, 1, f)]), s, c); };
  put(pool, 'boxes rose', { color: round(64), rim: leaves(20, 5) }, { color: round(24), rim: leaves(8, 2) });
  const square = r => arc(3, f => f * 3).map(i => [r * cos(i * PI / 2), r * sin(i * PI / 2)]), rays = (r, q) => arc(7, f => f * 7).map(i => { const a = i * PI / 4, m = i % 2 ? r * q : r; return [m * cos(a), m * sin(a)]; });
  const block = plate(square(.6), [[1, 0, .4], [1, .07, .9], [.965, .1], [.885, .1], [.85, .064, .6], [0, .064]]), blade = plate(rays(.44, .36), [[1, .062, .6], [.985, .078, .9], [0, .15]]); put(pool, 'boxes star', { color: block, rim: blade });
}

export const sculpt = pool => { stones(pool); yard(pool); };
