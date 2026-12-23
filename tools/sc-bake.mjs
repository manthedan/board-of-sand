// node tools/sc-bake.mjs [only] : carves the baked pieces of models-c.js into tools/baked/models-c.bin (then run tools/pack.mjs)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import zlib from 'node:zlib';
import { part, join, pack, smin, smax, ball, egg, box, rod, along, chain, ss, clamp, lerp, sin, cos, abs, min, max, hypot, sqrt, exp, atan2, floor, PI, TAU } from './sc-sdf.mjs';
const INK = '#17120f', WHITE = '#f2e9d6', GOLD = '#dda53a';

/* ---------- the worshipper: gypsum, bitumen, shell; hands folded, eyes on whatever is above ---------- */
function worshipper(low) {
  const B = .66, fb = [0, -cos(B), sin(B)], up = [0, sin(B), cos(B)], C = [0, .030, .790];           // the head is thrown back
  const H = (x, y, z) => { const a = y - C[1], b = z - C[2]; return [x, -(a * fb[1] + b * fb[2]), a * up[1] + b * up[2]]; };
  const bone = (a, b, c) => smin(egg(a, b - .010, c - .014, .126, .134, .150), box(a, b + .030, c + .070, .078, .074, .072, .060), .07);                        // the head before anyone cut a face in it
  const EX = .060, EZ = .014, eye = (a, c) => { const u = (abs(a) - EX) / .057, v = (c - EZ + .10 * (abs(a) - EX)) / .043; return (hypot(u, v) * .55 + .45 * (abs(v) + .62 * u * u + .38 * abs(u) ** 3) - 1) * .043; };   // an almond, seen from the front
  const nose = (a, b, c) => { const t = clamp((.050 - c) / .092), w = lerp(.0085, .0225, t * t), y = -.128 - .036 * t ** 1.3; const q = [abs(a), b - y, c]; return smax(smax(abs(a) - w + max(0, -(b - y)) * .35, y - b - .004, .010), max(-.050 - c + (b + .15) * .25, c - .075, b + .05), .008) * .8; };
  const skull = (x, y, z) => { const [a, b, c] = H(x, y, z); let d = bone(a, b, c); d = smax(d, -max(eye(a, c) - .006, -(d + .013), b + .02), .008); d = smin(d, nose(a, b, c), .014);
    const lip = min(box(a, b + .119, c + .070, .030, .014, .0075, .007), box(a, b + .117, c + .0885, .025, .014, .0075, .007)); return smin(d, lip, .006); };
  const neck = (x, y, z) => rod(x, y, z, [0, .03, .60], [0, .035, .74], .078, .072);
  const torso = (x, y, z) => { let d = rod(x, (y - .02) * 1.18, z, [-.158, 0, .600], [.158, 0, .600], .064); d = smin(d, rod(x, (y - .02) * 1.25, z, [0, 0, .40], [0, 0, .555], .108, .130), .09); return d * .9; };
  const arms = (x, y, z) => { const X = abs(x), e = [.238, -.012, .452]; let d = rod(X, y, z, [.204, .018, .596], e, .052, .043); d = smin(d, rod(X, y, z, e, [.046, -.172, .505], .043, .030), .018); return d; };
  const hands = (x, y, z) => { let d = box(x, y + .186, z - .508, .054, .030, .038, .026); const g = sin((z - .508) * 230) * .0030 * ss(.02, .0, abs(y + .212)); return d + g; };
  const feet = (x, y, z) => { const X = abs(x); let d = smin(egg(X - .056, y + .190, z - .010, .044, .070, .036), box(X - .056, y + .10, z - .03, .036, .06, .03, .02), .02); return d + .003 * cos((X - .056) * 260) * ss(-.235, -.25, y); };
  const skin = (x, y, z) => { let d = smin(skull(x, y, z), neck(x, y, z), .03); d = smin(d, torso(x, y, z), .045); d = smin(d, arms(x, y, z), .022); d = smin(d, hands(x, y, z), .012); d = min(d, feet(x, y, z)); return max(d, -z); };
  // hair: parted in the middle, combed in waves, two heavy tresses over the shoulders, a square beard in steps
  const cap = (x, y, z) => { const [a, b, c] = H(x, y, z), X = abs(a), wave = .0050 * sin((X * .9 + b * .35) * 150 + sin(c * 30) * .5); let d = egg(a, b - .020, c - .022, .146, .150, .162) - wave;
    d = smax(d, -smax(max(b + .02, c - .104 + 3 * X * X), X - .108, .02), .010); d = smax(d, -box(a, b + .12, c + .19, .30, .30, .09, .02), .02); return d + .010 * exp(-((a / .007) ** 2)) * ss(.0, .06, c); };
  const locks = (x, y, z) => { const X = abs(x), P = [[.122, .075, .830], [.150, -.010, .715], [.140, -.098, .640], [.122, -.126, .535]]; return chain(X, y, z, P, [.038, .042, .038, .029], .03) - .0055 * sin(z * 165 + y * 60); };
  const steps = (t, n) => { const f = t * n % 1; return (1 - f) ** 1.6; };
  const beard = (x, y, z) => { const A = [0, -.112, .720], E = [0, -.158, .545], bx = E[1] - A[1], bz = E[2] - A[2], L2 = bx * bx + bz * bz, t = ((y - A[1]) * bx + (z - A[2]) * bz) / L2, q = (y - A[1]) * bz - (z - A[2]) * bx, w = lerp(.078, .058, clamp(t)); const d = box(x, q / sqrt(L2), (t - .5) * sqrt(L2), w, .030, sqrt(L2) / 2, .016); return (d - .0075 * steps(clamp(t + .05, 0, .999), 6) * ss(.0, .1, t) - .0022 * cos(x * 230)) * .8; };
  const jaw = (x, y, z) => { const [a, b, c] = H(x, y, z), X = abs(a), line = -.056 + 1.15 * max(0, X - .052); return smax(smax(bone(a, b, c) - .013 - .0035 * sin((c - .5 * X) * 190), c - line, .006), .040 - hypot(a, (c + .079) * 1.6), .006); };
  const brow = (x, y, z) => { const [a, b, c] = H(x, y, z), X = abs(a), t = clamp(X / .122), h = .068 + .022 * sin(t * PI * .85) - .022 * t * t, s = bone(a, b, c); return smax(smax(abs(c - h) - .0115 * (1 - .5 * t * t), abs(s - .002) - .012, .005), max(X - .122, b), .005) * .8; };
  const lids = (x, y, z) => { const [a, b, c] = H(x, y, z), e = eye(a, c), s = bone(a, b, c); return max(smax(abs(e - .003) - .0062, abs(s + .002) - .009, .004), b + .02) * .8; };
  const pupils = (x, y, z) => { const [a, b, c] = H(x, y, z), s = bone(a, b, c); return max(smax(hypot(abs(a) - EX + .003, c - EZ) - .0275, s + .002, .006), -.02 - s, b + .02); };
  const hair = (x, y, z) => { let d = smin(cap(x, y, z), locks(x, y, z), .02); return min(d, smin(beard(x, y, z), jaw(x, y, z), .012)); }, kohl = (x, y, z) => min(brow(x, y, z), lids(x, y, z), pupils(x, y, z));
  const whites = (x, y, z) => { const [a, b, c] = H(x, y, z), s = bone(a, b, c); return max(smax(eye(a, c) - .001, s + .0025, .003), -.03 - s, b + .02); };
  // the skirt: plain above, two rows of long tongues below, a rolled belt
  const z0 = .036, z1 = .405, N = 13; const skirt = (x, y, z) => {
    const r = hypot(x, y * 1.05), a = atan2(y, x), v = clamp((z1 - z) / (z1 - z0), 0, 1.1), base = lerp(.122, .186, min(1, v) ** .9); let lift = 0;
    for (const [v0, v1, ph, th] of [[.52, 1.02, 0, .018], [.20, .72, .5, .030]]) { const f = (v - v0) / (v1 - v0); if (f < -.1 || f > 1.05) continue; const u = abs(((a / TAU * N + ph) % 1 + 1) % 1 - .5) * TAU * base / N, w = .5 * TAU * base / N * (f < .5 ? .96 : .96 * sqrt(max(0, 1 - ((f - .5) / .5) ** 2))), e = min(w - u, (1 - f) * .19), k = ss(0, .008, e); lift = max(lift, k * (th * (.35 + .65 * f) - .0035 * exp(-((u / .004) ** 2)))); }
    return smax(max(z0 - z, z - z1), r - base - lift, .010) * .7; };
  const belt = (x, y, z) => hypot(hypot(x, y * 1.10) - .124, (z - .416) * .9) - .021 + .0035 * sin(atan2(y, x) * 34 + z * 160), cup = (x, y, z) => { const p = [x, y + .206, z - .570], r = hypot(p[0], p[1]); return max(abs(r - lerp(.018, .040, clamp((p[2] + .035) / .07))) - .007, abs(p[2]) - .036, -.02 - p[2] > 0 ? 0 : -1) * .8; };
  const gold = (x, y, z) => min(belt(x, y, z), cup(x, y, z));
  const all = (x, y, z) => min(skin(x, y, z), hair(x, y, z), kohl(x, y, z), skirt(x, y, z), gold(x, y, z)), O = { lo: [-.34, -.34, -.02], hi: [.34, .30, 1.06], all };
  const k = low ? 1 : 0;
  return [
    part('color', skin, { ...O, h: .0055, want: [5200, 640][k], err: [.004, .06][k] }), join(part(INK, hair, { ...O, h: .005, want: [5200, 620][k], err: [.004, .06][k] }), part(INK, kohl, { ...O, lo: [-.16, -.30, .66], hi: [.16, .06, 1.02], h: .004, want: [1900, 420][k], err: [.004, .03][k] })),
    part('rim', skirt, { ...O, h: .0055, want: [3600, 420][k], err: [.004, .08][k] }), part(WHITE, whites, { ...O, h: .005, want: [500, 80][k], err: [.006, .03][k] }), part(GOLD, gold, { ...O, h: .005, want: [1200, 90][k], err: [.008, .1][k] })];
}

/* ---------- the scorpion: plate over plate, and the sting already on its way ---------- */
function scorpion(low) {
  const saw = (t, n) => { const f = ((t * n) % 1 + 1) % 1; return f ** 2.2; };
  const back = (x, y, z) => { const t = clamp((y + .07) / .30), w = lerp(.110, .062, t ** 1.5) * (1 - .10 * ss(.2, 0, t)), k = saw(t, 7) * .010 * ss(1.02, .98, t); const Y = y - clamp(y, -.07, .23), X = x / (w + k), Z = (z - .098) / (.046 + k * .8 - .010 * t); let d = (hypot(X, Z) - 1) * .046; d = max(d, abs(Y) - .012) ; return smin(d, egg(x, y - .225, z - .10, .05, .04, .038), .02) - .004 * exp(-((x / .010) ** 2)) * ss(.0, .02, z - .12); };
  const head = (x, y, z) => { let d = egg(x, y + .125, z - .100, .100, .092, .050); d = smax(d, -(.185 + .10 * abs(x) + y + 0) , .02); d += .004 * exp(-((x / .007) ** 2)); d = smin(d, ball(abs(x) - .017, y + .135, z - .150, .013), .006); d = smin(d, ball(abs(x) - .070, y + .172, z - .118, .009), .006); return d; };
  const jaws = (x, y, z) => { const X = abs(x); return min(rod(X, y, z, [.024, -.18, .105], [.026, -.215, .098], .020, .017), rod(X, y, z, [.026, -.215, .098], [.010, -.245, .090], .012, .004)); };
  const T = [[0, .235, .105], [.012, .335, .150], [.030, .400, .250], [.046, .390, .365], [.050, .310, .450], [.042, .200, .478]], R = [.040, .036, .035, .034, .032, .030];
  const tail = (x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) { const A = T[i], B = T[i + 1], t = along(x, y, z, A, B); d = smin(d, rod(x, y, z, A, B, R[i], R[i + 1]) + .013 * (2 * abs(t - .52)) ** 3 - .004 * cos(atan2(x - lerp(A[0], B[0], t), .02) * 5), .007); }
    d = smin(d, egg(x - .036, y - .142, z - .472, .038, .056, .039), .012); return smin(d, chain(x, y, z, [[.034, .105, .472], [.030, .036, .452], [.026, .004, .410], [.025, .000, .372]], [.019, .013, .008, .0015]), .012); };
  const arms = (x, y, z) => { const X = abs(x); let d = smin(rod(X, y, z, [.055, -.165, .095], [.125, -.150, .120], .022, .024), rod(X, y, z, [.125, -.150, .120], [.225, -.205, .155], .022, .030), .010); d = smin(d, rod(X, y, z, [.225, -.205, .155], [.205, -.310, .125], .026, .034), .010);
    d = smin(d, egg((X - .186) * .97 - (y + .37) * .2, y + .370, z - .112, .058, .080, .044), .010) ; const c = (P, r) => chain(X, y, z, P, r, .01);
    d = smin(d, c([[.176, -.415, .112], [.182, -.480, .110], [.150, -.540, .106], [.118, -.565, .104]], [.026, .021, .013, .003]), .010); return min(d, c([[.150, -.408, .110], [.122, -.465, .108], [.112, -.520, .104], [.106, -.552, .102]], [.021, .016, .010, .003])); };
  const LEGS = [[-.115, -.30, .26, -.42, .36], [-.070, -.125, .30, -.17, .43], [-.025, .055, .30, .10, .44], [.020, .20, .26, .33, .39]];
  const legs = (x, y, z) => { const X = abs(x); let d = 9; for (const [y0, y1, x1, y2, x2] of LEGS) { const P = [[.070, y0, .085], [lerp(.07, x1, .55), lerp(y0, y1, .5), .150], [x1, y1, .168], [lerp(x1, x2, .62), lerp(y1, y2, .62), .070], [x2, y2, .004]]; d = min(d, chain(X, y, z, P, [.019, .021, .015, .011, .004], .006)); } return d; };
  const body = (x, y, z) => min(smin(back(x, y, z), head(x, y, z), .008), jaws(x, y, z), tail(x, y, z)), limbs = (x, y, z) => min(arms(x, y, z), legs(x, y, z)), all = (x, y, z) => min(body(x, y, z), limbs(x, y, z));
  const O = { lo: [-.48, -.60, -.01], hi: [.48, .46, .54], all }, k = low ? 1 : 0;
  return [part('color', body, { ...O, h: .0055, want: [5200, 760][k], err: [.004, .05][k] }), part('rim', limbs, { ...O, h: .0055, want: [5200, 900][k], err: [.004, .05][k] })];
}

/* ---------- a gold flower with eight petals, as on every mosaic of that country ---------- */
function rosette(low) {
  // each petal a leaf between two arcs, dished, with a rib; a bead for a heart and a rope round it
  const f = (x, y, z) => { const r = hypot(x, y), n = 8, a = atan2(y, x), u = (((a / TAU * n) % 1 + 1) % 1 - .5) * TAU / n, X = r * cos(u), Y = abs(r * sin(u)), t = clamp((X - .10) / .38), w = .104 * sin(PI * t ** 1.2) ** .60, e = max(Y - w, X - .485) * .72;
    const top = .046 - .016 * ss(0, -.050, e) + .014 * exp(-((Y / .010) ** 2)) * ss(.03, -.02, e); let d = smax(e, z - top, .018); d = min(d, egg(x, y, z - .010, .098, .098, .080)); return smin(d, hypot(r - .112, z - .036) - .020 - .004 * sin(a * 26), .006) * .85; };
  const O = { lo: [-.52, -.52, -.012], hi: [.52, .52, .16], all: f }; return [part('color', (x, y, z) => max(f(x, y, z), -z), { ...O, h: low ? .009 : .006, want: low ? 420 : 3000, err: low ? .04 : .003 })];
}

const MAKE = { scorpion: () => scorpion(false), 'scorpion-': () => scorpion(true), rosette: () => rosette(false), 'rosette-': () => rosette(true), worshipper: () => worshipper(false), 'worshipper-': () => worshipper(true) };
const only = process.argv[2], out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'baked/models-c.bin'), keep = path.join(process.env.SC_CACHE || '/tmp', 'sc-pieces.json');
const old = fs.existsSync(keep) ? JSON.parse(fs.readFileSync(keep)) : {}, pieces = {};
const thaw = p => ({ paint: p.paint, pos: Float32Array.from(p.pos), nor: Float32Array.from(p.nor), ao: Float32Array.from(p.ao), idx: Uint32Array.from(p.idx) }), ice = p => ({ paint: p.paint, pos: [...p.pos], nor: [...p.nor], ao: [...p.ao], idx: [...p.idx] });
for (const n in MAKE) { if (only && !n.startsWith(only) && old[n]) { pieces[n] = old[n].map(thaw); continue; } console.log(n); const t = Date.now(); pieces[n] = MAKE[n](); console.log(`  ${pieces[n].reduce((a, p) => a + p.idx.length / 3, 0)} triangles, ${Date.now() - t} ms`); }
fs.writeFileSync(keep, JSON.stringify(Object.fromEntries(Object.entries(pieces).map(([n, l]) => [n, l.map(ice)]))));
const bin = pack(pieces); fs.writeFileSync(out, bin); console.log(out, bin.length, 'bytes,', zlib.gzipSync(bin).length, 'gzipped');
