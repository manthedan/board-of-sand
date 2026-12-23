// node tools/bake-b.mjs <folder with node_modules/meshoptimizer>: carves the serpent's head and the pictures of the fifteen puzzle from distance fields -> site/js/stage/models-b.bin
// Format: u32 length of a JSON table [name, points, indices], the table, then deflated zigzag varints: for each mesh its indices, xyz / 8192, normals / 63, shade / 63.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const dir = process.argv[2] || '.'; const { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(dir, 'node_modules/meshoptimizer/index.js'))); await S.ready;
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'baked/models-b.bin');
const { min, max, abs, hypot, sqrt, sin, cos, exp } = Math, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* distances */
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / rx / rx, y / ry / ry, z / rz / rz); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(ra, rb, t); };

/** Naive surface nets over a box, then simplified, with normals and shade taken from the field itself. */
function mesh(f, lo, hi, h, target, { world = f, err = .05, near = 1 } = {}) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), at = (i, j, k) => (k * Y + j) * X + i;
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const id = new Int32Array(X * Y * Z).fill(-1), pos = [];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let a = 0, x = 0, y = 0, z = 0; const v = q => F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let q = 0; q < 8; q++) for (const d of [1, 2, 4]) if (!(q & d)) { const A = v(q), B = v(q | d); if ((A < 0) !== (B < 0)) { const t = A / (A - B); x += (q & 1) + (d === 1 ? t : 0); y += (q >> 1 & 1) + (d === 2 ? t : 0); z += (q >> 2) + (d === 4 ? t : 0); a++; } }
    if (a) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / a) * h, lo[1] + (j + y / a) * h, lo[2] + (k + z / a) * h); }
  }
  const idx = []; const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const A = F[at(i, j, k)] < 0;
    if (A !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !A);
    if (A !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !A);
    if (A !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !A);
  }
  const g = (x, y, z, e = h * .35) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / 2 / e]; };
  for (let q = 0; q < pos.length; q += 3) for (let s = 0; s < 3; s++) { const [a, b, c, l] = g(pos[q], pos[q + 1], pos[q + 2]), d = f(pos[q], pos[q + 1], pos[q + 2]) / max(l, .3) * .9; pos[q] -= a * d; pos[q + 1] -= b * d; pos[q + 2] -= c * d; }
  const P = new Float32Array(pos), [I] = S.simplify(new Uint32Array(idx), P, 3, min(idx.length, target * 3), err);
  const map = new Map(), v = [], ix = []; for (const i of I) { if (!map.has(i)) { map.set(i, v.length / 3); v.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } ix.push(map.get(i)); }
  // light that reaches a point: how open the field is along a bundle of directions
  const dirs = []; for (let i = 0; i < 40; i++) { const z = 1 - (i + .5) / 40 * 1.0, r = sqrt(1 - z * z), a = i * 2.39996; dirs.push([r * cos(a), r * sin(a), z]); }
  const nor = [], ao = [], geo = new Float64Array(v.length); for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]].map(i => i * 3), u = [0, 1, 2].map(k => v[b + k] - v[a + k]), w = [0, 1, 2].map(k => v[c + k] - v[a + k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) geo[i + k] += n[k]; }
  for (let q = 0; q < v.length; q += 3) {
    const [x, y, z] = [v[q], v[q + 1], v[q + 2]], G = [geo[q], geo[q + 1], geo[q + 2]], gl = hypot(...G) || 1; let N = g(x, y, z); { const d = (N[0] * G[0] + N[1] * G[1] + N[2] * G[2]) / gl; if (!(d > .8)) { const k = d > 0 ? d * .5 : 0; N = N.map((c, i) => c * k + G[i] / gl); const l = hypot(...N) || 1; N = N.map(c => c / l); } } nor.push(N[0], N[1], N[2]);
    const t = abs(N[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; let u = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]]; const l = hypot(...u); u = u.map(c => c / l); const w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]]; let s = 0, m = 0;
    for (const [a, b, c] of dirs) { const D = [0, 1, 2].map(k => u[k] * a + w[k] * b + N[k] * c); let open = 1; for (const R of [.03, .07, .13, .22, .34]) { const r = R * near; const p = [x + N[0] * .008 * near + D[0] * r, y + N[1] * .008 * near + D[1] * r, z + N[2] * .008 * near + D[2] * r], d = min(world(...p), p[2] + .004); open = min(open, clamp(d / r * 2.2 + .25)); } s += open * c; m += c; }
    ao.push(clamp(s / m * 1.12));
  }
  console.log('  ', idx.length / 3, '->', ix.length / 3, 'triangles', v.length / 3, 'points');
  return { pos: v, nor, ao, idx: ix };
}

/* ---------- the horned serpent, looking along +x; 1 = one cell ---------- */
const TOP = .345, EYE = [.265, .245, .285], LOOK = [.34, .62, .71], EN = LOOK.map(c => c / hypot(...LOOK));      // where an eye sits and which way it looks: mostly up, at you
function skull(x, y, z) {
  const Y = abs(y); let d = ell(x, Y, z, -.14, .15, .14, .33, .25, .2);                         // the jaws, wide at the back
  d = smin(d, ell(x, y, z, .02, 0, .17, .42, .33, .22), .08);                                   // the crown
  d = smin(d, ell(x, y, z, .4, 0, .13, .3, .2, .15), .14);                                      // the snout
  d = smin(d, ell(x, Y, z, .6, .07, .15, .11, .085, .09), .06);                                 // blunt at the end
  d = smin(d, ell(x, Y, z, EYE[0], EYE[1] - .02, EYE[2] - .05, .15, .12, .1), .05);             // the brows
  d = smin(d, cap(x, y, z, [.3, 0, .275], [.62, 0, .2], .03, .018), .06);                       // the ridge of the nose
  d = smin(d, cap(x, Y, z, [.27, .12, .3], [.6, .1, .2], .022, .012), .045);
  d = smax(d, z - TOP, .03);                                                                    // a flat place for the board it carries
  d = smax(d, -(hypot(x - EYE[0] - EN[0] * .06, Y - EYE[1] - EN[1] * .06, z - EYE[2] - EN[2] * .06) - .085), .015);   // sockets
  d = smax(d, -ell(x, Y, z, .645, .075, .225, .032, .02, .03), .012);                           // nostrils
  const lip = .1 + .05 * ss(.1, -.3, x) - .012 * ss(.4, .68, x); d += .02 * (1 - ss(0, .016, abs(z - lip))) * ss(-.42, -.3, x);   // the mouth
  for (const a of [-.06, -.17, -.28]) d += .016 * (1 - ss(0, .013, abs(x - a - (z - .2) * .5 + Y * .3))) * ss(.2, .24, Y);          // plates on the cheeks
  d += .012 * (1 - ss(0, .011, abs(x - .52 + Y * 1.1))) * ss(.25, .27, z + .08 * ss(.4, .6, x)) + .012 * (1 - ss(0, .011, abs(x - .435 + Y * 1.1))) * ss(.22, .24, z);
  return max(d, -z);
}
const horn = (() => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([.12 - .34 * t - .12 * t * t, .285 + .17 * sin(t * 2.5), .27 + .1 * t + .2 * t * t, lerp(.058, .008, t ** .9)]); } return (x, y, z) => { const Y = abs(y); let d = 9; for (let i = 0; i < 10; i++) { const a = P[i], b = P[i + 1]; d = min(d, cap(x, Y, z, a, b, a[3], b[3])); } const r = hypot(x - .12, Y - .285, z - .27); return d - .006 * sin(r * 95) * ss(.05, .1, r) * (1 - ss(.3, .46, r)); }; })();
const eyeAt = (x, y, z, out) => [x - EYE[0] - EN[0] * out, abs(y) - EYE[1] - EN[1] * out, z - EYE[2] - EN[2] * out];
const ringOf = (x, y, z) => { const p = eyeAt(x, y, z, .012), k = p[0] * EN[0] + p[1] * EN[1] + p[2] * EN[2], q = hypot(p[0] - k * EN[0], p[1] - k * EN[1], p[2] - k * EN[2]); return hypot(q - .076, k) - .0165; };
const eye = (x, y, z) => { const p = eyeAt(x, y, z, -.018); return hypot(...p) - .068; };
// a slit: a thin lens standing along the head, just proud of the eyeball
const slit = (x, y, z) => { const p = eyeAt(x, y, z, -.018), k = p[0] * EN[0] + p[1] * EN[1] + p[2] * EN[2], u = [1 - EN[0] * EN[0], -EN[0] * EN[1], -EN[0] * EN[2]], l = hypot(...u), a = (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / l, b = sqrt(max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - k * k - a * a)); return max(hypot(...p) - .0715, .02 - k, hypot(a, b * 1 + .055) - .072); };

const box = (f, lo, hi, h, n) => mesh(f, lo, hi, h, n), M = {};
const LO = [-.52, -.46, -.03], HI = [.76, .46, .44];
console.log('head'); M['head/color'] = box(skull, LO, HI, .012, 5600); M['head/color-'] = box(skull, LO, HI, .03, 760);
const two = (f, lo, hi, h, n) => join(box(f, lo, hi, h, n), box(f, [lo[0], -hi[1], lo[2]], [hi[0], -lo[1], hi[2]], h, n));
console.log('horns'); M['head/rim'] = two(horn, [-.42, .14, .17], [.24, .55, .66], .0125, 900); M['head/rim-'] = two(horn, [-.42, .14, .17], [.24, .55, .66], .03, 120);
console.log('eyes'); const e0 = [EYE[0] - .13, EYE[1] - .13, EYE[2] - .13], e1 = EYE.map(c => c + .14); M['eyes/rim'] = two(ringOf, e0, e1, .0075, 420); M['eyes/color'] = two(eye, e0, e1, .011, 160); M['eyes/#17120f'] = two(slit, e0, e1, .006, 90);
function join(a, b) { const n = a.pos.length / 3; return { pos: [...a.pos, ...b.pos], nor: [...a.nor, ...b.nor], ao: [...a.ao, ...b.ao], idx: [...a.idx, ...b.idx.map(i => i + n)] }; }


/* ---------- the four pictures of the fifteen puzzle, as pierced reliefs. x right, y down, 0..1000 as in fifteen.js; heights in the same units ---------- */
const PI = Math.PI, TAU = 2 * PI, atan2 = Math.atan2, sg = Math.sign;
const cir = (x, y, a, b, r) => hypot(x - a, y - b) - r, seg = (x, y, a, b, c, d) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v)); return [hypot(x - a - u * t, y - b - v * t), t]; };
const rect = (x, y, a, b, w, h) => { const dx = abs(x - a - w / 2) - w / 2, dy = abs(y - b - h / 2) - h / 2; return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0); };
const tri = (x, y, P) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { d = min(d, seg(x, y, ...P[j], ...P[i])[0]); const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = -s; } return s * d; };      // any polygon
const leaf = (x, y, x0, x1, w) => { const L = (x1 - x0) / 2, u = x - (x0 + x1) / 2, R = (L * L + w * w) / (2 * w), v = abs(y); return hypot(u, v + R - w) - R; };       // two arcs meeting in points
const pathOf = pts => (x, y) => { let d = 1e9, at = 0, side = 0, l = 0; for (let i = 0; i < pts.length - 1; i++) { const [q, t] = seg(x, y, ...pts[i], ...pts[i + 1]); if (q < d) { d = q; at = i + t; } } return [d, at / (pts.length - 1)]; };
const quad = (a, b, c, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]]; });
/** Heights: flat with a soft edge, or swelling like a cushion of half-width w. */
const FLAT = z => () => z, SWELL = (z0, z, w, cut = () => 0) => (d, x, y) => z0 + (z - z0) * sqrt(max(0, 1 - (1 - clamp(-d / w)) ** 2)) - cut(x, y, d), cutAt = (v, w, deep) => deep * (1 - ss(0, w, abs(v)));
const polar = (x, y) => [hypot(x - 500, y - 500), atan2(y - 500, x - 500)], fold = (a, n, off = 0) => { const s = TAU / n; return ((a - off + s / 2) % s + s) % s - s / 2; };
const COIL = [], RAD = q => 100 + min(q, 14) * 23; for (let q = .1; q <= 16.3; q += .06) COIL.push([500 + RAD(q) * cos(q + .9), 500 + RAD(q) * sin(q + .9), q]);
const coil = (x, y) => { let d = 1e9, Q = 0; const [r, a] = polar(x, y); for (let k = 0; k < 3; k++) { let q = ((a - .9) % TAU + TAU) % TAU + k * TAU; if (q > 16.5) continue; q = max(.1, min(16.3, q)); const px = 500 + RAD(q) * cos(q + .9), py = 500 + RAD(q) * sin(q + .9), e = hypot(x - px, y - py) * (abs(q - (((a - .9) % TAU + TAU) % TAU + k * TAU)) < 1e-9 ? cos(Math.atan(23 / RAD(q))) : 1); if (e < d) { d = e; Q = q; } } return [d, Q]; };
const slimmer = q => min(1, .14 + (16.45 - q) / 2.2), CUTS = [0]; while (CUTS.at(-1) < 16.3) CUTS.push(CUTS.at(-1) + 80 / RAD(CUTS.at(-1)));
const segOf = q => { let i = 0; while (i < CUTS.length - 2 && q >= CUTS[i + 1]) i++; return [i, clamp((q - CUTS[i]) / (CUTS[i + 1] - CUTS[i]))]; };
const run = q => { const [i, t] = segOf(q), v = (i + t) % 3; return (v < 1 ? -min(v, 1 - v) : min(v - 1, 3 - v)) * 80; };      // how far along the body to the next dark ring; negative inside one
const inHead = (x, y) => { const a = 1.9, ox = 500 + 100 * cos(.9), oy = 500 + 100 * sin(.9), u = (x - ox) * cos(a) + (y - oy) * sin(a), v = -(x - ox) * sin(a) + (y - oy) * cos(a); return [u, v]; };
const headD = (x, y) => { const [u, v] = inHead(x, y); return smin(hypot((u + 14) / 1.05, v) - 54, smin(hypot(u + 62, v) - 36, hypot(u + 92, v) - 24, 30), 40); };
const eyeShape = (x, y) => { const Y = y - 500, X = x - 500, R = (450 ** 2 + 215 ** 2) / (2 * 215); return hypot(X, abs(Y) + R - 215) - R; };
const brow = pathOf(quad([100, 340], [500, -20], [900, 340])), curl = (() => { const P = quad([590, 735], [650, 900], [790, 880], 14); for (let i = 1; i <= 18; i++) { const a = PI / 2 - i / 18 * PI * 1.25; P.push([790 + 65 * cos(a), 815 + 65 * sin(a)]); } return pathOf(P); })();
const TIERS = [[60, 660, 880, 150], [175, 520, 650, 140], [290, 390, 420, 130], [395, 260, 210, 130]], SUN = [225, 225], MOON = (x, y) => max(cir(x, y, 775, 215, 100), -cir(x, y, 775, 160, 98));
const wave = (x, y, Y, k) => { const t = ((x + (k ? 50 : 0)) % 100 + 100) % 100, z = Y + (abs(t - 50) / 25 - 1) * 20; return abs(y - z) * .78; };
// each picture: f and h are its two bright stones, K the bitumen they are bedded in. [distance, height]
const PICS = [
  { f: [[(x, y) => { const [r, a] = polar(x, y), t = fold(a, 8); return leaf(r * cos(t), r * sin(t), 80, 392, 62); }, SWELL(40, 78, 46, (x, y) => { const [r, a] = polar(x, y), t = r * sin(fold(a, 8)); return cutAt(t, 7, 16) * ss(110, 170, r) * ss(380, 320, r) + cutAt(abs(t) - .22 * (r - 90) * ss(400, 240, r), 5, 7) * ss(120, 180, r) * ss(330, 260, r); })],
      [(x, y) => abs(polar(x, y)[0] - 438) - 17, SWELL(36, 62, 17, (x, y) => { const [r, a] = polar(x, y); return cutAt(fold(a + (r - 438) * .0036, 64) * r, 6, 11); })],
      [(x, y) => cir(abs(x - 500), abs(y - 500), 375, 375, 41), SWELL(30, 62, 30, (x, y) => cutAt(hypot(abs(x - 500) - 375, abs(y - 500) - 375) - 21, 5, 12))]],
    h: [[(x, y) => { const [r, a] = polar(x, y), t = fold(a, 8, PI / 8); return cir(r * cos(t), r * sin(t), 354, 0, 25); }, SWELL(30, 66, 25)], [(x, y) => { const [r, a] = polar(x, y); return r - 82 - 5 * cos(12 * a) * ss(40, 80, r); }, SWELL(44, 104, 70, (x, y) => { const [r, a] = polar(x, y); return cutAt(fold(a, 12, PI / 12) * r, 6, 14) * ss(34, 46, r) + cutAt(r - 34, 6, 16); })]] },
  { f: [[(x, y) => abs(eyeShape(x, y)) - lerp(13, 24, ss(560, 420, y)), SWELL(34, 70, 20)], [(x, y) => cir(x, y, 450, 446, 27), SWELL(80, 112, 24)], [(x, y) => tri(x, y, [[380, 736], [450, 744], [404, 890]]) - 6, SWELL(30, 66, 26)], [(x, y) => curl(x, y)[0] - 18, SWELL(30, 66, 18)]],
    h: [[(x, y) => { const [d, t] = brow(x, y); return d - 37 * (1 - .45 * abs(t * 2 - 1) ** 2.5); }, SWELL(34, 76, 37, (x, y) => { const [d, t] = brow(x, y), k = 34; return cutAt((fold((t + (d) * .0009 * sg(y - 160)) * TAU, k)) * 150, 6, 10) * ss(.02, .06, t) * ss(.98, .94, t); })], [(x, y) => max(cir(x, y, 500, 500, 176), -cir(x, y, 500, 500, 98)), SWELL(34, 88, 40, (x, y) => { const [r, a] = polar(x, y); return cutAt(fold(a, 36) * r, 4.5, 9) * ss(108, 120, r) * ss(172, 160, r); })]],
    k: [[(x, y) => cir(x, y, 500, 500, 92), SWELL(40, 100, 80)]] },
  { f: [[(x, y) => { const [d, q] = coil(x, y); return smax(d - 35 * slimmer(q), 1.5 - run(q), 4); }, null]], h: [[(x, y) => { const [d, q] = coil(x, y); return smax(d - 35 * slimmer(q), 1.5 + run(q), 4); }, null], [headD, SWELL(44, 118, 48, (x, y) => { const [u, v] = inHead(x, y); return cutAt(v, 5, 9) * ss(20, 0, u) * ss(-90, -70, u); })]],
    k: [[(x, y) => { const [u, v] = inHead(x, y); return hypot(u + 24, abs(v) - 30) - 13; }, SWELL(100, 124, 12)], [(x, y) => { const [u, v] = inHead(x, y); return min(seg(u, v, -110, 0, -150, 0)[0], seg(u, abs(v), -148, 0, -180, 22)[0]) - 7; }, SWELL(40, 74, 7)]] },
  { f: [...TIERS.map(([a, b, w, h], i) => [(x, y) => { const n = [12, 9, 6, 3][i], W = w / n, u = ((x - a) % W + W) % W; return max(rect(x, y, a + 4, b + 34, w - 8, h - 36), abs(u - W / 2) - W * .27, i < 3 ? 66 - abs(x - 500) + (y - 412) * .085 : 0); }, SWELL(40, 60, 12)]), [(x, y) => tri(x, y, [[460, 412], [540, 412], [578, 806], [422, 806]]), (d, x, y) => { const t = ((y - 412) % 43 + 43) % 43 / 43; return 72 + 26 * (t < .72 ? 1 - .5 * t / .72 : .5 + .5 * (t - .72) / .28); }],
      [(x, y) => { const a = fold(atan2(y - SUN[1], x - SUN[0]), 8), r = hypot(x - SUN[0], y - SUN[1]); return tri(r * cos(a), r * sin(a), [[72, -24], [140, 0], [72, 24]]) - 3; }, SWELL(30, 64, 22)], [(x, y) => cir(x, y, ...SUN, 24), SWELL(70, 100, 20)], [MOON, SWELL(30, 76, 30)], [(x, y) => wave(x, y, 852, 0) - 12, SWELL(30, 60, 12)]],
    h: [...TIERS.map(([a, b, w]) => [(x, y) => rect(x, y, a - 12, b - 4, w + 24, 32) - 3, SWELL(56, 92, 15, x => cutAt(((x - 500) % 40 + 60) % 40 - 20, 5, 12))]), [(x, y) => max(cir(x, y, ...SUN, 64), -cir(x, y, ...SUN, 28)), SWELL(34, 80, 34)], [(x, y) => wave(x, y, 912, 1) - 12, SWELL(30, 60, 12)]],
    k: [...TIERS.map(([a, b, w, h]) => [(x, y) => abs(rect(x, y, a, b, w, h)) - 9, FLAT(40)])] },
];
{ const tube = (d, x, y) => { const [e, q] = coil(x, y), w = 35 * slimmer(q), [i, t] = segOf(q); return 34 + 48 * slimmer(q) * sqrt(max(0, 1 - (e / w) ** 2)) * (.8 + .2 * t) - cutAt(min(t, 1 - t) * 80, 6, 12) - cutAt(e, 4, 6); }; PICS[2].f[0][1] = tube; PICS[2].h[0][1] = tube; }
const solidOf = L => (X, Y, Z) => { const x = X * 1000 + 500, y = 500 - Y * 1000, z = Z * 1000; let d = 1e9; for (const [D, H] of L) { const a = D(x, y); if (a > 60) { d = min(d, a); continue; } d = min(d, smax(a, (z - H(a, x, y)) * .8, 5)); } return d / 1000; };
const bed = P => { const all = [...P.f, ...P.h]; return (x, y) => { let d = 1e9; for (const [D] of all) d = min(d, D(x, y)); return d - 13; }; };
const LOX = [-.456, -.456, .004], HIX = [.456, .456, .13], keepIn = f => (x, y, z) => max(f(x, y, z), max(abs(x), abs(y)) - .4535);
PICS.forEach((P, d) => {
  console.log('picture', d); const K = [[bed(P), FLAT(34)], ...(P.k || [])], F = keepIn(solidOf(P.f)), H = keepIn(solidOf(P.h)), B = keepIn(solidOf(K)), world = (x, y, z) => min(F(x, y, z), H(x, y, z), B(x, y, z)), o = { world, err: .004, near: .28 };
  M[`p${d}/color`] = mesh(F, LOX, HIX, .0042, 3300, o); M[`p${d}/rim`] = mesh(H, LOX, HIX, .0042, 2000, o); M[`p${d}/#17120f`] = mesh(B, LOX, HIX, .0042, 2200, o);
  const far = { ...o, err: .02 }; M[`p${d}/color-`] = mesh(F, LOX, HIX, .006, 900, far); M[`p${d}/rim-`] = mesh(H, LOX, HIX, .006, 560, far); M[`p${d}/#17120f-`] = mesh(B, LOX, HIX, .006, 640, far);
});

// Small on the wire: triangles in strips, points in order of first use, everything as the difference from the one before, then deflated.
const table = [], bytes = [], put = x => { let u = (x << 1) ^ (x >> 31); u >>>= 0; while (u > 127) { bytes.push(u & 127 | 128); u >>>= 7; } bytes.push(u); };
for (const [name, m] of Object.entries(M)) {
  const n = m.pos.length / 3, [remap, count] = reorder(m.idx, n), old = new Uint32Array(count); for (let i = 0; i < n; i++) if (remap[i] < count) old[remap[i]] = i;
  let hi = 0; for (const i of m.idx) { const v = remap[i]; put(hi - v); if (v >= hi) hi = v + 1; }
  for (let c = 0; c < 3; c++) { let was = 0; for (const i of old) { const v = Math.round(m.pos[i * 3 + c] * 8192); put(v - was); was = v; } }
  for (let c = 0; c < 3; c++) { let was = 0; for (const i of old) { const v = Math.round(m.nor[i * 3 + c] * 63); put(v - was); was = v; } }
  { let was = 0; for (const i of old) { const v = Math.round(m.ao[i] * 63); put(v - was); was = v; } }
  table.push([name, count, m.idx.length]);
}
/** Triangles so that each shares points with the last few, then points by first use. */
function reorder(idx, n) {
  const T = idx.length / 3, at = Array.from({ length: n }, () => []), used = new Uint8Array(T), out = [], map = new Uint32Array(n).fill(1e9), recent = []; let count = 0, next = 0; for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) at[idx[t * 3 + k]].push(t);
  while (out.length < idx.length) { let t = -1, best = -1; for (let r = recent.length - 1; r >= 0; r--) for (const q of at[recent[r]]) if (!used[q]) { let c = r / 40; for (let k = 0; k < 3; k++) if (recent.includes(idx[q * 3 + k])) c++; if (c > best) { best = c; t = q; } } if (t < 0) { while (used[next]) next++; t = next; } used[t] = 1; for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; out.push(v); if (map[v] === 1e9) map[v] = count++; const w = recent.indexOf(v); if (w >= 0) recent.splice(w, 1); recent.push(v); if (recent.length > 16) recent.shift(); } }
  idx.length = 0; for (const v of out) idx.push(v); return [map, count];
}
let head = JSON.stringify(table); while (Buffer.byteLength(head) % 4) head += ' '; const h = Buffer.alloc(4); h.writeUInt32LE(head.length);
fs.writeFileSync(out, Buffer.concat([h, Buffer.from(head), zlib.deflateRawSync(Buffer.from(bytes), { level: 9 })])); console.log(out, fs.statSync(out).size, 'bytes');
