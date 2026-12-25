// The ziggurat. Somebody carries a jar of water up four terraces to the door on top, and time goes in steps of a hundred-and-twentieth of a second,
// so a slow screen and a fast one see the same leap. Whatever is laid in the way has been crossed by the same legs before you see it.
import { M, clamp, ss, tray, tile, rosette, disc, ring, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

/* ---------- the building: four terraces of twelve, ten, eight and six blocks ---------- */
const C = 76, OX = 44, LOW = 880, RISE = 3 * C, N = 12, TOP = 3, DOOR = 500;      // a block; where the first one begins; the lowest floor; from floor to floor; the terrace with the door, and where that stands
const floor = k => LOW - RISE * k, mid = c => OX + (c + .5) * C, col = x => Math.floor((x - OX) / C), way = (s, k) => (k & 1 ? -s.f : s.f);      // which way it goes along a terrace
/* What lies in a terrace, a letter for each block: f floor, _ a gap, c brittle, p points of bronze, a and b glazed bricks that hold an amulet and a bridge, o one that has given, g the bridge, . nothing at all */

/* ---------- the legs. Units and seconds ---------- */
const STEP = 1 / 120, MS = 1000 / 120, RUN = 345, GO = 2100, TURN = 3900, STOP = 2700, AIR = 1750, DRAG = 900;
const JUMP = 870, UP = 2290, CUT = 2.7, DOWN = 3550, FALL = 920, HOP = 560, HOPS = 800;      // the leap, how the rise is braked, how much more once you let go, the fall, and off a back: let go and held
const LATE = 90, EARLY = 120, FOOT = 13, LIP = 17, HEAD = 86, LIVES = 3, REST = 720;      // a leap may come this late or this early; half a foot; the corners forgive so much; up to the rim of the jar
const DEEP = 60, BACK = 2600, SAFE = 1100;      // a gap this deep has you; brittle floor heals after this long; after a blow nothing hurts for a while

const kind = (s, k, c) => (k < 0 || k > TOP || c < 0 || c >= N ? '.' : s.w[k][c]), idOf = (k, c) => 'abcd'[k] + c, put = (s, k, c, t) => { s.w[k] = s.w[k].slice(0, c) + t + s.w[k].slice(c + 1); };
/** How long somebody has stood on a brittle block, ms; nought if it is whole. */
const worn = (s, id) => { const n = s.r[id]; if (n === undefined) return 0; const t = (s.n - n) * MS; return t < s.u + BACK ? t + 1 : 0; };
const gone = (s, k, c) => worn(s, idOf(k, c)) > s.u;
const solid = (s, k, c) => { const t = kind(s, k, c); return t !== '.' && t !== '_' && !(t === 'c' && gone(s, k, c)); };
/** Where a scorpion is, and which way it walks: a matter of the clock alone. z: terrace, from, to, where it began, units a step, alive. */
function crawl(z, n) { const w = z[2] - z[1], p = (z[3] + n * z[4]) % (2 * w); return p < w ? [z[1] + p, 1] : [z[2] + w - p, -1]; }
const prowled = (s, k, x, d = 30) => s.z.some(z => z[5] && z[0] === k && x > z[1] - d && x < z[2] + d);
const over = s => !s.l || !!s.won, near0 = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
/** The step that stands in a column of a terrace: how many blocks high. */
const stair = (s, k, c) => { for (const t of s.t) if (t[0] === k && t[1] === c) return t[2]; return 0; };

function rest(s) { [s.x, s.y] = s.s; s.dx = s.dy = 0; s.g = 1; s.a = s.b = s.h = s.p = s.wt = s.o = 0; }
function hurt(s, how, see) {
  see?.hurt(s, how, s.q); if (s.q) { s.q = 0; s.i = SAFE; if (how !== 'fall') { s.dy = -480; s.dx = -s.d * 190; s.g = 0; s.a = 999; return; } rest(s); return; }      // the amulet breaks, and that is all
  s.l--; s.r = {}; rest(s); s.wt = REST; s.i = SAFE;
}
/** Where the feet are, what is under them? The number of the terrace, 10 and more for a step, or -1. */
function under(s, x, y0, y1) {
  for (const t of s.t) { const Y = floor(t[0]) - t[2] * C, X = OX + t[1] * C; if (y0 <= Y + .01 && y1 >= Y && x > X - FOOT && x < X + C + FOOT) return [Y, t[0], t[1], 1]; }
  for (let k = 0; k <= TOP; k++) { const Y = floor(k); if (y0 <= Y + .01 && y1 >= Y) { const c = col(x), a = [c, col(x - FOOT), col(x + FOOT)]; for (const q of a) if (solid(s, k, q)) return [Y, k, q, 0]; return kind(s, k, c) === '.' ? null : [Y, k, c, 2]; } }
  return null;
}
/** One step of time. d: which way, from -1 to 1. j: is the leap held? */
function one(s, d, j, see) {
  s.n++; if (s.wt > 0) { s.wt -= MS; if (s.wt <= 0) { s.wt = 0; see?.back(s); } return; } if (s.i > 0) s.i -= MS; if (s.b > 0) s.b -= MS; for (const id in s.r) if (!worn(s, id)) { delete s.r[id]; see?.heal(s, id); }
  s.dx = near0(s.dx, d * RUN, (s.g ? (!d ? STOP : s.dx * d < 0 ? TURN : GO) : d ? AIR : DRAG) * STEP); if (Math.abs(d) > .1) s.d = d < 0 ? -1 : 1;
  if (s.g) s.a = 0; else s.a += MS;
  if (s.b > 0 && s.a <= LATE && !s.p) { s.b = 0; s.dy = -JUMP; s.g = 0; s.a = 999; s.h = j ? 1 : 0; see?.leap(s); }
  if (!j || s.dy >= 0) s.h = 0; if (!s.g) s.dy = Math.min(FALL, s.dy + (s.dy >= 0 ? DOWN : s.h ? UP : UP * CUT) * STEP);
  // along
  let x = clamp(s.x + s.dx * STEP, OX + FOOT, 1000 - OX - FOOT); if (x !== s.x + s.dx * STEP) s.dx = 0;
  for (const t of s.t) { const Y = floor(t[0]), y = Y - t[2] * C, X = OX + t[1] * C; if (s.y > y + .5 && s.y <= Y + 1 && x > X - FOOT && x < X + C + FOOT) { if (s.y < y + LIP && s.dy > -90) { s.y = y; s.dy = 0; } else { const l = s.x < X + C / 2; x = l ? X - FOOT : X + C + FOOT; if (s.dx > 0 === l) s.dx = 0; } } }
  if (s.p) {      // in a gap: its walls hold you, and its edge can still be caught
    const k = s.p - 1, Y = floor(k); let a = col(s.x), b = a; while (!solid(s, k, a - 1) && kind(s, k, a - 1) !== '.') a--; while (!solid(s, k, b + 1) && kind(s, k, b + 1) !== '.') b++; const l = OX + a * C + FOOT - 2, r = OX + (b + 1) * C - FOOT + 2, out = x < l ? -1 : x > r ? 1 : 0;
    if (out && s.y < Y + LIP && s.dy >= 0) { s.p = 0; s.y = Y; s.dy = 0; } else x = clamp(x, l, r);
  }
  s.x = x;
  // up and down
  const y = s.y, to = y + s.dy * STEP;
  if (s.dy < 0) {
    s.y = to; for (let k = 1; k <= TOP; k++) { const Y = floor(k) + C, c = col(x); if (y - HEAD >= Y - .01 && to - HEAD < Y) for (const q of [c, col(x - 9), col(x + 9)]) if ('abo'.includes(kind(s, k, q))) { s.y = Y + HEAD; s.dy = 40; s.h = 0; knock(s, k, q, see); break; } }
  } else if (s.p) { s.y = to; if (to > floor(s.p - 1) + DEEP) return hurt(s, 'fall', see); }
  else {
    const u = under(s, x, y, s.g ? y + .02 : to);
    if (u && u[3] !== 2) { const fell = s.dy; s.y = u[0]; s.dy = 0; if (!s.g) { s.g = 1; see?.land(s, fell); } stand(s, u, see); }
    else if (s.g) { s.g = 0; s.a = 0; if (u) s.p = u[1] + 1; } else { s.y = to; if (u) s.p = u[1] + 1; if (to > 1100) return hurt(s, 'fall', see); }
  }
  // what stings
  for (const z of s.z) if (z[5]) { const Y = floor(z[0]); if (s.y > Y + 1 || s.y < Y - 30) continue; const [zx] = crawl(z, s.n); if (Math.abs(s.x - zx) > 34) continue; if (!s.g && s.dy > 0 && s.y - s.dy * STEP * 2 < Y - 6) { z[5] = 0; s.dy = j ? -HOPS : -HOP; s.h = j ? 1 : 0; s.a = 999; see?.stomp(s, zx, Y); } else if (s.i <= 0) return hurt(s, 'sting', see); }
  if (s.i <= 0) for (let k = 0; k <= TOP; k++) { const Y = floor(k); if (s.y <= Y + 1 && s.y > Y - 27) for (const c of [col(s.x - 22), col(s.x + 22)]) if (kind(s, k, c) === 'p' && Math.abs(s.x - mid(c)) < 36) return hurt(s, 'point', see); }
  if (s.g && s.y === floor(TOP) && Math.abs(s.x - DOOR) < 30) { s.won = 1; see?.won(s); }
}
/** Standing on something: brittle floor begins to go, and a safe place is remembered. */
function stand(s, [Y, k, c, step], see) {
  s.p = 0; s.at = step ? 's' + k + 'x' + c : idOf(k, c); if (!step && kind(s, k, c) === 'c') { if (s.r[s.at] === undefined) { s.r[s.at] = s.n; see?.crack(s, k, c); } return; }
  if (!step && (kind(s, k, c) === 'p' || prowled(s, k, mid(c)))) return; const x = mid(c); if (s.s[0] !== x || s.s[1] !== Y) { s.s = [x, Y]; see?.safe(s); }
}
/** A glazed brick over the way is struck from below. */
function knock(s, k, c, see) {
  const t = kind(s, k, c); let gift = ''; if (t !== 'o') put(s, k, c, 'o');
  if (t === 'b') { const d = way(s, k - 1); let q = col(s.x); while (q >= 0 && q < N && kind(s, k - 1, q) !== '_') q += d; if (kind(s, k - 1, q) === '_') { gift = 'bridge'; for (; kind(s, k - 1, q) === '_'; q += d) put(s, k - 1, q, 'g'); } }
  if (t === 'a' || t === 'b' && !gift) { gift = 'amulet'; s.q = 1; }
  see?.knock(s, k, c, gift);
}

/* ---------- how it plays itself, and how a way is proved ---------- */
/** Every place on the way where one can stand in peace, from the first block to the door: [x, y, terrace, column]. */
function stops(s) {
  const out = []; for (let k = 0; k <= TOP; k++) { const d = way(s, k); for (let i = k; i < N - k; i++) { const c = d > 0 ? i : N - 1 - i, h = stair(s, k, c), x = mid(c), t = kind(s, k, c); if (k === TOP && (x - DOOR) * d > -C * .6) { out.push([DOOR, floor(k), k, c]); return out; } if (h) out.push([x, floor(k) - h * C, k, c]); else if (t !== '_' && t !== '.' && t !== 'c' && t !== 'p' && !prowled(s, k, x)) out.push([x, floor(k), k, c]); } }
  return out;
}
/** How far along the way a place is. */
const far = (s, x, k) => k * 2000 + (way(s, k) > 0 ? x : 1000 - x);
const level = s => { for (let k = TOP; k >= 0; k--) if (s.y <= floor(k) + 1) return k; return 0; };
/** Go to X, after waiting so many steps; leap on passing xj and hold it so long. Gives the steps it took, or 0 if it went wrong. */
function go(s, [w, X, xj, hold], see, path) {
  let t = 0, up = -1; const l = s.l, q = s.q, Y = arguments[4]; while (s.wt > 0) one(s, 0, false, see);
  for (; t < 620 && !over(s); t++) {
    let d = 0; if (t >= w) { const D = X - s.x, brake = s.dx * s.dx / (2 * (s.g ? STOP : AIR)); d = Math.abs(D) < 5 ? 0 : Math.sign(D); if (d && s.dx * d > 0 && brake > Math.abs(D) - 3) d = 0; if (up < 0 && xj !== null && (xj - s.x) * Math.sign(X - xj || D || 1) <= 0) { up = t; s.b = EARLY; } }
    one(s, d, up >= 0 && t - up < hold, see); if (path && !(t & 1)) path.push(Math.round(s.x), Math.round(s.y), s.d);
    if (s.l !== l || s.q < q) return 0; if (s.g && t > w && Math.abs(s.x - X) < 8 && Math.abs(s.dx) < 60 && (xj === null || up >= 0)) return Y === undefined || Math.abs(s.y - Y) < 1 ? t + 1 : 0;
  }
  return s.won ? t : 0;
}
const copy = s => ({ ...s, z: s.z.map(z => z.slice()), r: { ...s.r }, w: s.w.slice(), s: s.s.slice() });
/** The next stretch to a safe place, tried with the real legs until it holds: a run, or a leap, or a wait and then a leap. */
function find(s) {
  if (over(s)) return null; const k = level(s), at = far(s, s.x, k), all = stops(s).filter(p => far(s, p[0], p[2]) > at + 12), a = all[0]; if (!a) return null; const clear = (x, y, p) => { if (p[2] !== k || p[1] !== y) return false; if (y !== floor(k)) return Math.abs(p[0] - x) <= C + 1; const d = Math.sign(p[0] - x); for (let c = col(x); c !== col(p[0]) + d; c += d) if (!solid(s, k, c) || 'pc'.includes(kind(s, k, c)) || stair(s, k, c)) return false; return !s.z.some(z => z[5] && z[0] === k && Math.min(x, p[0]) < z[2] + 34 && Math.max(x, p[0]) > z[1] - 34); };
  let last = null; for (const p of all) if (clear(s.x, s.y, p)) last = p; else break; if (last) return { p: [0, last[0], null, 0], to: last };
  const tries = (p, waits, holds) => {
    const D = Math.sign(p[0] - s.x) || 1, xs = [null]; for (let x = s.x; (p[0] - x) * D > 0; x += D * 19) xs.push(x); if (xs.length === 1) xs.push(s.x);
    for (const w of waits) for (const h of holds) for (const xj of xs) { if (xj === null && h !== holds[0]) continue; const c = copy(s); if (go(c, [w, p[0], xj, h], null, null, p[1])) return { p: [w, p[0], xj, h], to: p }; } return null;
  };
  const busy = s.z.some(z => z[5] && z[0] === k), brittle = Object.keys(s.r).length;
  return tries(a, [0], [46, 16]) || (busy || brittle ? tries(a, [24, 54, 90, 130, 175, 230, 300, 380], [46]) : null) || (all[1] && tries(all[1], [0, 60, 150], [46])) || { p: [0, a[0], s.x, 46], to: a };
}

/* ---------- laying the way. Written as it is walked; = is floor on which a scorpion walks ---------- */
const LAY = [      // for the four terraces, each from a stroll to a trial
  [['fff_ffff', 'f_fff_ff', 'fff====f', 'ff_fffff'], ['f_f====f', '====f_ff', 'ff__ff_f', 'f__ff_ff', 'f_f_ff_f', 'ccfff__f'], ['fcccf__f', 'f__f====', 'f_f_f_ff', 'ffpff__f', '====f__f', 'fpfcccff'], ['fpf__fpf', '====fcccf'.slice(0, 8), 'fccff__f', 'f__fpf_f', 'ff___f_f', 'fpf====f']],
  [['ff_fff', 'ffffff', 'f====f'], ['f====f', 'ff__ff', 'f_f_ff', 'f_====', 'fccfff'], ['fpf__f', '====_f', 'fcccff', 'f__fpf', 'f_f_f_'], ['fpf_pf', 'f_f__f', 'cccf_f', 'fp====', 'f___ff', '====fp']],
  [['ffff', 'f_ff'], ['f__f', 'f===', 'f_ff', 'ccff'], ['fpff', '====', 'fccf', 'f_f_'], ['f__f', 'pf_f', 'fccf', '====']],
  [['f'], ['f', '_'], ['_', 'f'], ['p', '_']],
];
const CLIMB = [[[1, 2]], [[1, 2], [0, 1]], [[0, 1], [1, 2], ['_', 1]], [['_', 1], [0, 1]]];      // how it goes up at the end of a terrace: the last two blocks, how high they stand
const proofs = new Map();
/** Can this stretch, and the way up from it, be crossed? Somebody runs it once, and it is remembered. */
function proved(k, lay, climb) {
  const id = k + lay + climb; if (!proofs.has(id)) { const s = { ...blank(1), w: ['.'.repeat(N), '.'.repeat(N), '.'.repeat(N), '.'.repeat(N)] }; lay3(s, k, lay, climb, 40, () => .5); if (k < TOP) s.w[k + 1] = '.'.repeat(k + 1) + 'f'.repeat(N - 2 * k - 2) + '.'.repeat(k + 1); const d = way(s, k); s.s = [mid(d > 0 ? k : N - 1 - k), floor(k)]; rest(s); let n = 0; while (!s.won && level(s) === k && n++ < 14) { const f = find(s); if (!f || !go(s, f.p)) { n = 99; break; } } proofs.set(id, n < 14); }
  return proofs.get(id);
}
const blank = f => ({ f, w: [], t: [], z: [], r: {}, u: 420, n: 0, o: 0, x: 0, y: 0, dx: 0, dy: 0, d: f, g: 1, a: 0, b: 0, h: 0, p: 0, wt: 0, i: 0, l: LIVES, q: 0, s: [0, 0], at: 'a0' });
/** Lay one terrace into s. pace: how fast its scorpions walk, units a second. */
function lay3(s, k, lay, climb, pace, luck) {
  const d = way(s, k), n = N - 2 * k, row = Array(N).fill('.'), at = i => (d > 0 ? k + i : N - 1 - k - i); let t = k === TOP ? 'f' + lay + 'ffff' : 'ff' + lay + 'ff'; if (climb) climb.forEach((h, i) => { const c = at(n - 2 + i); if (h === '_') t = t.slice(0, n - 2) + '_f'; else if (h) s.t.push([k, c, h]); });
  for (let i = 0; i < n; i++) row[at(i)] = t[i] === '=' ? 'f' : t[i]; s.w[k] = row.join('');
  for (let i = 0; i < n; i++) if (t[i] === '=') { let e = i; while (t[e + 1] === '=') e++; const a = mid(at(i)), b = mid(at(e)), x0 = Math.min(a, b) - 10, x1 = Math.max(a, b) + 10; s.z.push([k, x0, x1, Math.round(luck() * 2 * (x1 - x0)), Math.round(pace * STEP * 1000) / 1000, 1]); i = e; }
}

/* ---------- looks ---------- */
const BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), FIRE = mix(M.jasper, M.shell, .45), SKIN = mix(M.jasper, M.bitumen, .30), WOOL = mix(M.shell, M.jasper, .06), JAR = M.turquoise, BITE = mix(M.carnelian, M.bitumen, .34), WATER = mix(M.turquoise, M.shell, .5);
const EARTH = [mix(M.jasper, M.bitumen, .36), mix(M.shell, M.jasper, .36), mix(M.carnelian, M.bitumen, .22), mix(M.malachite, M.bitumen, .12)], GLAZE = { a: M.lapis, b: M.turquoise };      // each terrace has its own colour, as they were painted
const deep = k => 66 - 22 * k, HOLD = 760;      // each terrace lies further back in the stone than the one below; how long a fall is to be seen
const hue = (s, k, c) => { const t = kind(s, k, c); return t === 'c' ? mix(mix(M.shell, M.jasper, .22), M.slate, .18) : t === 'o' ? mix(M.slate, M.lapis, .25) : t === 'g' ? mix(M.jasper, M.gold, .4) : GLAZE[t] || shade(EARTH[k], ((c * 5 + k * 3) % 4 - 1.5) * .014); };
const sky = pal => mix(mix(pal.bg, M.lapis, .30), M.bitumen, .42), LAMP = i => [98 + i * 58, i === 1 ? 132 : 112];
/** A look that swings: pulled back to where it hangs, and never quite at rest. */
const swing = (o, k, by, t, stiff, soft) => { o[k + 1] = (o[k + 1] || 0) + (-stiff * ((o[k] || 0) - by) - soft * (o[k + 1] || 0)) * t; o[k] = (o[k] || 0) + o[k + 1] * t; };

/** How the carrier holds arms, legs, jar and braid. Everything as if they looked to the right, from the ground up; angles against the clock, nought is straight down for what hangs. */
function pose(s, v, now) {
  const q = v.q ||= [], run = s.dx / RUN * s.d, air = !s.g, up = air && s.dy < 0, t = now / 1000, idle = !air && Math.abs(run) < .06, br = v.calm ? 0 : Math.sin(t * 2.3), p = s.won ? 0 : (v.step || 0), S = Math.sin(p), Q = Math.cos(p), w = Math.min(1, Math.abs(run) * 1.15);
  const o = { lean: -.17 * run - (s.dx * s.d < -20 ? .22 : 0), hip: 22, sq: 1 + (q[4] || 0), jar: q[0] || 0, lift: Math.max(0, q[2] || 0), hem: -.42 * run + (idle ? 0 : .16 * Math.sin(p * 2)), hair: -1.15 * run, legs: [[.95 * w * S, .25 * w + 1.15 * w * Math.max(0, Q)], [-.95 * w * S, .25 * w + 1.15 * w * Math.max(0, -Q)]], arms: [[2.72, .26], [-.9 * w * S - .1, .55 * w + .12]] };
  if (idle) { o.legs = [[.10, .02], [-.12, .04]]; o.arms[1] = [-.16 + br * .03, .16]; o.breath = br; }
  if (air) { o.legs = up ? [[.95, 1.5], [-.35, .75]] : [[.55, .55], [-.42, .8]]; o.arms = [[2.75, .2], [2.35, .5]]; o.hem = -.2 * run + (up ? -.05 : .1); o.hair = -.8 * run + (up ? .2 : -1.1); }
  if (s.won) { o.arms = [[2.6, .3], [-2.6, -.3]]; o.lift = 5 + br * 2; o.legs = [[.1, 0], [-.1, 0]]; }
  if (!air && !idle) o.hip += 1.6 * Math.abs(Q) * w; else if (idle) o.hip += br * .35; return o;
}
/** Draws them. at: where the feet are, [x, y, height above the board, which way, size, turned by]. */
function figure(g, o, [px, py, z, f, k = 1, spin = 0]) {
  const sy = clamp(o.sq, .6, 1.25), sx = 1 / Math.sqrt(sy), cs = Math.cos(o.lean + spin), sn = Math.sin(o.lean + spin);
  const put = (name, x, y, a, size, c, rim, dz = 0) => {      // x forward, y up, from between the feet
    const h = 20, X = x * sx, Y = y * sy - h, u = (X * cs - Y * sn) * k, w = (X * sn + Y * cs + h) * k, r = (a + o.lean + spin) * f; if (g.carve) { g.solid('ziggurat ' + name, { x: px + f * u, y: py - w, z: z + dz * k, s: size * k, color: c, rim: rim || c, turn: r }); return; }
    g.save(); g.translate(px + f * u, py - w); g.rotate(-r); g.scale(f * size * k / 100, size * k / 100); FLAT[name.split(' ')[0]](g, c, rim || c); g.restore();
  };
  const side = f > 0 ? ' r' : ' l', leg = ([a, b], far) => { const c = far ? mix(SKIN, M.bitumen, .34) : SKIN, x = far ? 1.5 : -1.5, kx = x + 11.5 * Math.sin(a), ky = o.hip - 11.5 * Math.cos(a), e = a - b, d = far ? 0 : 12; put('limb', x, o.hip, a, 100, c, c, d); put('limb', kx, ky, e, 94, c, c, d); put('foot' + side, kx + 10.6 * Math.sin(e), ky - 10.6 * Math.cos(e), e * .75, 100, c, c, d); };
  const base = o.hip, arm = ([a, b], far) => { const c = far ? mix(SKIN, M.bitumen, .34) : SKIN, x = far ? 2 : -1, y = base + 17, d = far ? -2 : 17, ex = x + 10.5 * Math.sin(a), ey = y - 10.5 * Math.cos(a), e = a + b; put('limb', x, y, a, 84, c, c, d); put('arm', ex, ey, e, 84, c, c, d); };
  leg(o.legs[1], true); arm(o.arms[1], true); leg(o.legs[0]);
  for (let i = 0; i < 6; i++) { const a = o.hair * (1 - i * .10) - .12, L = 5.4 * (i + .4), wob = Math.sin((o.step || 0) - i * .9) * (o.wild ?? 1) * i * .35; put('bead', -9 + L * Math.sin(a) + wob, base + 27 - L * Math.cos(a), 0, 9.6 - i * .8, i === 5 ? BRONZE : M.bitumen, 0, 10); }
  put('body', 0, base - 1, 0, 100 * (1 + (o.breath || 0) * .012), WOOL, M.lapis, 0); put('skirt', 0, base + 4, o.hem * .55, 100, WOOL, BRONZE, 3); put('head' + side, 1.5, base + 19.5, -.6 * o.lean + (o.nod || 0), 104, SKIN, BRONZE, 0);
  if (!o.bare) put('jar', 1 - o.jar * 3, base + 43 + o.lift, o.jar - .7 * o.lean, 100, JAR, M.shell, 1); arm(o.arms[0]);
}
const oval = (g, x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
/** The same pieces, painted: each about its own joint, y down, a hundred to the block and a bit. */
const FLAT = {
  limb: (g, c) => line(g, [[0, 0], [0, 12]], 6.4, c), arm: (g, c) => { line(g, [[0, 0], [0, 11]], 5.6, c); disc(g, 0, 13, 3.6, c); }, foot: (g, c) => { oval(g, 3, 0, 6, 3, c); },
  bead: (g, c) => disc(g, 0, 0, 50, c), body: (g, c, r) => { poly(g, [[-7, 0], [7, 0], [8.5, -16], [5, -20], [-5, -20], [-8.5, -16]], c); line(g, [[-7, -17], [6, -3]], 4, r); },
  skirt: (g, c, r) => { poly(g, [[-6.5, 0], [6.5, 0], [13, 20], [8, 22.5], [4, 20], [0, 22.5], [-4, 20], [-8, 22.5], [-13, 20]], c); if (fine(g, 10, 6)) for (const y of [7, 13]) line(g, [[-6 - y * .33, y], [6 + y * .33, y]], 1.3, mix(c, M.bitumen, .3)); line(g, [[-6.5, 1], [6.5, 1]], 3, r); },
  head: (g, c, r) => { oval(g, 1, -11, 10, 11.5, c); poly(g, [[8, -15], [15, -9.5], [9, -7]], c); g.fillStyle = M.bitumen; g.beginPath(); g.moveTo(9, -18); g.quadraticCurveTo(2, -27, -7, -21); g.quadraticCurveTo(-15, -13, -10, -3); g.lineTo(-4, -4); g.quadraticCurveTo(-5, -15, 9, -18); g.fill(); line(g, [[9, -17.5], [-10, -13]], 2.6, r); if (fine(g, 10, 5)) { oval(g, 5.5, -11.5, 3.6, 2.3, M.shell); disc(g, 6.4, -11.5, 1.5, M.bitumen); } },
  jar: (g, c, r) => { g.fillStyle = c; g.beginPath(); g.moveTo(-3.5, 0); g.quadraticCurveTo(-15, -11, -4.5, -18.5); g.lineTo(-6.5, -22.5); g.lineTo(6.5, -22.5); g.lineTo(4.5, -18.5); g.quadraticCurveTo(15, -11, 3.5, 0); g.fill(); line(g, [[-8.8, -10.5], [8.8, -10.5]], 2.4, r); },
};
/** A scorpion on its walk. */
function sting(g, x, y, z, d, t, k, calm) {
  const side = d > 0 ? ' r' : ' l', beat = calm ? 0 : Math.sin(t * 5), leg = calm ? 0 : Math.floor(x / 5) & 1; if (g.carve) { g.solid('ziggurat legs ' + leg, { x, y, z, s: 100 * k, color: mix(BITE, M.bitumen, .35) }); g.solid('ziggurat scorpion' + side, { x, y: y - (leg ? 1 : 0), z, s: 100 * k, color: BITE, rim: BRONZE }); g.solid('ziggurat tail' + side, { x: x - d * 17, y: y - 13, z: z + 2, s: 100 * k, color: BITE, rim: mix(M.gold, M.shell, .4), turn: d * (.06 + .10 * beat) }); return; }
  g.save(); g.translate(x, y); g.scale(d, 1); for (let i = 0; i < 4; i++) { const a = -13 + i * 9, q = (i + leg) & 1 ? 3 : -2; line(g, [[a, -11], [a + q - 3, -14], [a + q * 1.6 - 5, 0]], 2.6, mix(BITE, M.bitumen, .3)); }
  oval(g, 0, -12, 20, 8, BITE); line(g, [[17, -13], [27, -17]], 4, BITE); oval(g, 31, -18, 7, 4.5, BITE, -.4); line(g, [[-17, -13], [-28, -22], [-28, -36], [-19, -44 - beat * 2]], 7, BITE); poly(g, [[-22, -48 - beat * 2], [-8, -40 - beat * 2], [-20, -39 - beat * 2]], M.bitumen); disc(g, 14, -15, 2.2, M.shell); g.restore();
}

/** Bits that fly: of clay, of sand, of water. From x, y they go out as wide as `wide`, up as high as `up`, and are gone after a moment. */
const LAST = 620;
function fling(v, now, n, x, y, c, { z = 40, wide = 90, up = 120, size = 9, spread = 10, dx = 0 } = {}) {
  const L = v.bits ||= []; if (L.length > 90) L.splice(0, 40); v.busy = now; for (let i = 0; i < n; i++) { const h = q => { const e = Math.sin((v.luck = (v.luck || 0) + 1) * 12.9898 + q) * 43758.5453; return e - Math.floor(e); }; L.push({ t0: now, x: x + (h(1) - .5) * 2 * spread, y: y - h(6) * spread * .6, dx: dx + (h(2) - .5) * 2 * wide, dy: -up * (.35 + h(3)), z, s: size * (.55 + .8 * h(4)), a: h(5) * 6, c }); }
}
const parse = id => { const m = /^s(\d)x(\d+)(x0)?$/.exec(id); return m ? [+m[1], +m[2], true] : ['abcd'.indexOf(id[0]), +id.slice(1), false]; };
const words = n => ['no', 'one', 'two', 'three', 'four'][n];

export default {
  id: 'ziggurat', name: 'The ziggurat', age: 'Japan, 1981',
  rule: 'Run and jump up the terraces to the door with the rosette. Mind the gaps, and jump on the scorpions from above.',
  boonRule: 'Win inside a block and you stand on it at once, if it is further up, and the scorpions of its terrace turn to sand.',
  keys: ['left', 'right', 'up', 'space', 'a', 'd', 'w'], press: true, noTween: true, cap: .8,

  init(rng, { hard }) {
    const s = blank(rng.chance(.5) ? 1 : -1), tier = hard < .2 ? 0 : hard < .5 ? 1 : hard < .8 ? 2 : 3, pace = Math.round(46 + 62 * hard); s.u = Math.round(560 - 220 * hard);
    for (let k = 0; k <= TOP; k++) for (let n = 0; ; n++) {
      const q = n > 8 ? 0 : tier && k !== 2 && rng.chance(.25) ? tier - 1 : tier, lay = n > 8 ? LAY[k][0][0] : rng.pick(LAY[k][q]), climb = k === TOP ? null : n > 8 ? CLIMB[0][0] : rng.pick(CLIMB[q]);
      if (lay.includes('=') && k === 2 && s.z.length > 1 || !proved(k, lay, climb)) continue; lay3(s, k, lay, climb, pace, () => rng.f()); break;
    }
    // glazed bricks hang over places where one can stand: a bridge before a wide gap, an amulet somewhere low down
    const spots = k => { const d = way(s, k), out = []; for (let i = k + 2; i < N - k - 2; i++) { const c = d > 0 ? i : N - 1 - i; if (kind(s, k + 1, c) === 'f' && kind(s, k, c) === 'f' && !stair(s, k, c) && !prowled(s, k, mid(c), 60)) out.push(c); } return out; };
    for (let k = 0, laid = false; k < TOP && !laid; k++) { const d = way(s, k), row = s.w[k], g = d > 0 ? row.indexOf('__') : row.lastIndexOf('__') + 1, all = row.includes('__') ? spots(k).filter(c => (g - c) * d > 0) : []; if (all.length && rng.chance(.85)) { put(s, k + 1, all[all.length - 1], 'b'); laid = true; } }
    const am = [0, 1].flatMap(k => spots(k).map(c => [k, c])); if (am.length) { const [k, c] = rng.pick(am), two = am.filter(([q]) => q !== k); put(s, k + 1, c, 'a'); if (two.length && (tier === 0 || tier === 3)) { const [e, h] = rng.pick(two); put(s, e + 1, h, 'a'); } }
    const c = s.f > 0 ? 0 : N - 1; s.s = [mid(c), floor(0)]; rest(s); s.at = idOf(0, c); return s;
  },
  near(rng, o) { const s = this.init(rng, o), d = way(s, TOP), c = d > 0 ? TOP : N - 1 - TOP; s.s = [mid(c), floor(TOP)]; rest(s); s.d = d; s.at = idOf(TOP, c); s.n = 200 + rng.int(300); return { s, home: idOf(TOP, d > 0 ? 5 : 6) }; },

  slots(s, pal, v, now) {
    const out = []; for (let k = 0; k <= TOP; k++) for (let c = k; c < N - k; c++) {
      const t = kind(s, k, c), id = idOf(k, c); if (!solid(s, k, c)) continue; let x = OX + c * C + 2, y = floor(k) + 2; const w = t === 'c' ? worn(s, id) : 0, b = v?.hit?.id === id ? (now - v.hit.t0) / 210 : 2;
      if (w && !v?.calm) x += Math.sin(s.n * 1.9) * 2.2 * ss(0, s.u, w); if (b >= 0 && b < 1 && !v.calm) y -= 13 * Math.sin(b * Math.PI);
      out.push({ id, x, y, s: C - 4, tint: hue(s, k, c), enter: 'none', label: t === 'c' ? 'a brittle block' : t === 'p' ? 'a block with points of bronze' : 'abo'.includes(t) ? 'a glazed brick' : t === 'g' ? 'the bridge' : k === TOP && (c === 5 || c === 6) ? 'the block before the door' : 'a block', k, t, w });
    }
    for (const [k, c, h] of s.t) for (let i = 0; i < h; i++) out.push({ id: 's' + k + 'x' + c + (i ? '' : h > 1 ? 'x0' : ''), x: OX + c * C + 2, y: floor(k) - (i + 1) * C + 2, s: C - 4, tint: shade(EARTH[k], .02 + .03 * i), enter: 'none', label: 'a step', k, t: 's', w: 0 });
    return out;
  },
  relief: { inset: .80 },
  slot3(THREE, k, m, s, v) { return place(THREE, m, (deep(k.k) + ('abo'.includes(k.t) ? 7 : 0) + raised(v, k.id) * k.s) / 1000); },

  live(s, v, now) { return now - (v.tk ?? -1e9) < 90 || !v.calm && now - (v.born ??= now) < 7500 || now - (v.busy ?? -1e9) < 900 || !!v.show && now - v.show.t0 < shown(v.show); },
  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now); tray(g, pal); const night = sky(pal), F = fine(g, C, 14); g.fillStyle = night; g.fillRect(OX - 6, OX - 6, 1012 - 2 * OX, 1012 - 2 * OX);
    if (F) for (let i = 0; i < 14; i++) { const [x, y] = star(i); disc(g, x, y, 2.4 + (i % 3), mix(M.shell, night, .3)); } disc(g, 868, 128, 40, mix(M.shell, night, .1)); disc(g, 850, 118, 36, night);
    for (let k = 1; k <= TOP; k++) for (let c = k; c < N - k; c++) { const x = OX + c * C, y = floor(k) + C, w = wall(k); g.fillStyle = w; g.fillRect(x, y, C + 1, 2 * C); if (F) { g.fillStyle = mix(w, M.bitumen, .32); g.fillRect(x + 20, y + 26, C - 40, 2 * C - 26); g.fillStyle = mix(w, M.bitumen, .55); g.fillRect(x + 29, y + 38, C - 58, 2 * C - 38); } }
    for (let k = 0; k <= TOP; k++) for (let c = k; c < N - k; c++) { const t = kind(s, k, c); if (t === '_' || t === 'c') { g.fillStyle = M.bitumen; g.fillRect(OX + c * C, floor(k), C, C); } }
    const w = mix(M.shell, M.jasper, .30), y = floor(TOP); poly(g, [[348, y], [652, y], [640, 72], [360, 72]], w); for (const x of [362, 418, 582, 638]) poly(g, [[x - 14, 74], [x + 14, 74], [x + (x < 500 ? -16 : 16), 46]], w); g.fillStyle = M.bitumen; rr(g, DOOR - 32, y - 104, 64, 104, 6); g.fill(); g.fillStyle = mix(M.jasper, M.bitumen, .5); rr(g, DOOR - 24, y - 94, 48, 94, 4); g.fill(); rosette(g, DOOR, 72, 34, M.gold, M.lapis); rosette(g, 428, 128, 22, M.lapis, M.gold); rosette(g, 572, 128, 22, M.lapis, M.gold);
    for (let i = 0; i < LIVES; i++) { const [x, Y] = LAMP(i); g.fillStyle = BRONZE; g.beginPath(); g.arc(x, Y, 17, 0, Math.PI); g.fill(); line(g, [[x, 48], [x, Y - 26]], 2, mix(BRONZE, night, .4)); if (i < s.l) { fade(g, .2, () => disc(g, x, Y - 14, 30, M.gold)); poly(g, [[x - 8, Y - 3], [x, Y - 30], [x + 8, Y - 3]], FIRE); } }
  },
  base3(g, s, pal, v, now) {
    g.fillStyle = sky(pal); g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    g.at(-10, 6); g.glow = .5; for (let i = 0; i < 14; i++) { const [x, y] = star(i); disc(g, x, y, 1.8 + (i % 3) * .8, M.shell); } g.glow = 0; g.at(); g.solid('ziggurat moon', { x: 868, y: 126, s: 100, z: -8, color: M.shell, glow: .35 });
    for (let k = 1; k <= TOP; k++) for (let c = k; c < N - k; c++) g.solid('ziggurat bay', { x: mid(c), y: floor(k) + 2 * C, s: C, z: deep(k) - 7, color: wall(k), rim: c & 1 ? M.shell : mix(M.carnelian, M.bitumen, .15) });
    g.fillStyle = M.bitumen; for (let k = 0; k <= TOP; k++) for (let c = k; c < N - k; c++) { const t = kind(s, k, c); if (t === '_' || t === 'c') { g.at(deep(k) - 14, 6); g.fillRect(OX + c * C - 1, floor(k) + 1, C + 2, C); } } g.at();
    g.solid('ziggurat temple', { x: DOOR, y: floor(TOP), s: 100, z: deep(TOP) - 6, color: mix(M.shell, M.jasper, .30), rim: M.lapis }); g.solid('ziggurat rosette', { x: DOOR, y: 71, s: 100, z: deep(TOP) + 24, color: M.gold, rim: M.lapis, glow: .55 }); g.solid('flame', { x: DOOR, y: floor(TOP) - 22, s: 70, z: deep(TOP) + 2, color: FIRE }); if (s.won) g.solid('pool', { x: DOOR, y: floor(TOP) - 30, s: 170, z: deep(TOP) + 24, glow: 0 });
    for (let i = 0; i < LIVES; i++) { const [x, y] = LAMP(i); g.solid('ziggurat lamp', { x, y, s: 100, z: 0, color: BRONZE }); if (i < s.l) { g.solid('flame', { x, y: y - 6, s: 62, z: 22, color: FIRE }); g.solid('pool', { x, y: y - 10, s: 130, z: 8, glow: 0 }); } }
  },
  cell(g, s, k, pal) {
    if (!g.carve) return tile(g, 0, 0, 1000, 1000, k.tint, k.k * 12 + (k.x / C | 0), 60);
    const n = { c: 'brittle', a: 'glazed', b: 'glazed', o: 'glazed', g: 'plank' }[k.t] || 'block'; g.solid('ziggurat ' + n, { z: 0, color: k.tint, rim: k.t === 'a' ? BRONZE : k.t === 'b' ? M.shell : mix(k.tint, M.bitumen, .3) }); g.top = 425; g.brim = 460;
  },
  face(g, s, k) {
    if (g.carve) { if ('cab'.includes(k.t)) g.solid('ziggurat crumb', { z: 60, s: 60, color: k.tint }); return; }      // deep inside, for nobody to see: what has a face goes to dust in its colour
    fade(g, .4, () => { g.fillStyle = k.tint; g.fillRect(90, 90, 820, 820); }); g.fillStyle = k.tint; g.beginPath(); g.roundRect(0, 0, 1000, 1000, 60); g.rect(120, 120, 760, 760); g.fill('evenodd'); if (!fine(g, 1000, 22)) return;
    if ('abo'.includes(k.t)) { g.strokeStyle = k.t === 'a' ? M.gold : M.shell; g.lineWidth = 40; g.strokeRect(90, 90, 820, 820); } if (k.t === 'c') { line(g, [[0, 330], [230, 400], [150, 620], [0, 700]], 30, M.bitumen); line(g, [[1000, 250], [820, 360], [880, 600], [760, 1000]], 30, M.bitumen); } if (k.t === 'g') for (const x of [330, 660]) line(g, [[x, 0], [x, 110]], 26, M.bitumen);
  },
  over(g, s, pal, v, now) {
    for (let k = 0; k <= TOP; k++) for (let c = k; c < N - k; c++) if (kind(s, k, c) === 'p') { const x = mid(c), y = floor(k); if (g.carve) g.solid('ziggurat points', { x, y, s: 100, z: deep(k) + 14, color: BRONZE }); else for (let i = -2; i <= 2; i++) poly(g, [[x + i * 13 - 7, y], [x + i * 13 + 7, y], [x + i * 13, y - 30 + Math.abs(i) * 3]], i & 1 ? mix(BRONZE, M.shell, .3) : BRONZE); }
    const run = now - (v.tk ?? -1e9) < 90, n = s.n + (run ? s.o / MS : 0); for (const z of s.z) if (z[5]) { const [x, d] = crawl(z, n); sting(g, x, floor(z[0]), deep(z[0]) + 14, d, n * STEP, 1, v.calm); }
    this.carrier(g, s, v, now, run);
    for (const b of v.bits || []) { const t = (now - b.t0) / 1000; if (t < 0 || t * 1000 > LAST) continue; const x = b.x + b.dx * t, y = b.y + b.dy * t + 460 * t * t, q = b.s * (1 - ss(.55, 1, t * 1000 / LAST)); if (q < .6) continue; if (g.carve) g.solid('ziggurat crumb', { x, y, z: b.z, s: q, color: b.c, turn: b.a + t * 7 }); else disc(g, x, y, q * .42, b.c); }
    const am = v.gift && now - v.gift.t0; if (am >= 0 && am < 520) { const p = am / 520, e = ss(.35, 1, p), x = v.gift.x + (s.x - v.gift.x) * e, y = v.gift.y - 74 * Math.sin(Math.min(1, p * 1.7) * Math.PI / 2) * (1 - e) + (s.y - 40 - v.gift.y) * e; this.charm(g, x, y, deep(level(s)) + 48, 1.5 - .5 * e, now); }
  },
  charm(g, x, y, z, k, now) { if (g.carve) { g.solid('ziggurat charm', { x, y, z, s: 100 * k, color: M.lapis, rim: M.gold, glow: .5 }); return; } disc(g, x, y, 8.5 * k, M.gold); disc(g, x, y, 6 * k, M.lapis); disc(g, x, y, 2.4 * k, M.shell); },
  /** Where the carrier is and what they look like now: standing, on the way, shown what was played for them, or falling. */
  carrier(g, s, v, now, run) {
    const f = v.fell, t = f ? now - f.t0 : 1e9; if (t < HOLD && !v.calm) {      // the one who fell
      const T = t / 1000, sunk = f.how === 'fall'; figure(g, { ...pose({ ...s, g: 0, dy: 200, dx: 90, won: 0 }, v, now), jar: 0, lift: 0, lean: 0, bare: !sunk, hair: -2.2 + Math.sin(T * 14) * .4, arms: [[2.4 + Math.sin(T * 21) * .5, .3], [1.4 - Math.sin(T * 24) * .6, .4]] }, [f.x + (sunk ? 0 : -f.d * 130 * T), f.y + (sunk ? 260 * T : -330 * T + 1150 * T * T), f.z - (sunk ? 420 * T : 0), f.d, 1 - ss(.35, 1, t / HOLD), sunk ? -1.1 * T : 5.5 * T]);
    }
    if (!s.l || s.wt > 0) return; let x = s.x, y = s.y, d = s.d, q = s, k = 1; const w = v.show, i = w ? Math.floor((now - w.t0) / (2 * MS)) * 3 : 0;
    if (w && i >= 0 && i + 5 < w.path.length && !v.calm) { const P = w.path; x = P[i]; y = P[i + 1]; d = P[i + 2]; const dx = (P[i + 3] - x) / 2 / STEP, dy = (P[i + 4] - y) / 2 / STEP; q = { ...s, x, y, d, dx, dy, g: Math.abs(dy) < 5 ? 1 : 0, won: 0 }; v.step = (v.step || 0) + Math.abs(dx) * STEP * .10; }
    else if (v.tk === undefined && !s.g) { [x, y] = s.s; q = { ...s, dx: 0, dy: 0, g: 1 }; } else if (run) { x += s.dx * s.o / 1000; if (!s.g) y += s.dy * s.o / 1000; }
    const at = level({ y }), to = deep(at) + 12; if (v.z === undefined || !run && !w || v.calm) v.z = to; else v.z += (to - v.z) * .22; const o = pose(q, v, now); o.step = v.step; if (s.won) { y = floor(TOP); x = DOOR; } if (v.rise && now - v.rise < 190) k = .3 + .7 * ss(0, 190, now - v.rise);
    if (s.i > 0 && !s.wt && run && !v.calm && !(s.n >> 3 & 1) && s.i < SAFE - REST * .2) return; figure(g, o, [x, y, v.z, d, k]); if (s.q && !(v.gift && now - v.gift.t0 < 520)) this.charm(g, x + d * 1.5, y - 33, v.z + 27, .8, now);
    if (!v.run && !s.won && !w && g.px > .3 && v.tk === undefined) for (let e = 0; e < 3; e++) { const X = x + s.d * (44 + e * 26); if (g.carve) { g.at(deep(at) + 26, 5); g.glow = 1 - e * .25; disc(g, X, y - 26, 5.5 - e, M.gold); g.glow = 0; g.at(); } else disc(g, X, y - 26, 5.5 - e, M.gold); }
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, key = a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '', F = v.f ||= {}; if (a.step) return this.whole(s, a, ctx);
    const wish = key === 'left' || key === 'a' ? -1 : key === 'right' || key === 'd' ? 1 : key === 'up' || key === 'w' || key === 'space' ? 0 : a.type === 'press' || a.type === 'tap' && a.x != null ? 2 : null; if (wish === null) return false;
    if (v.tk === undefined && !(s.g && !s.dx && !s.wt)) rest(s); v.show = null; v.idle = 0; if (wish === 0) s.b = EARLY; else if (wish !== 2) v.nudge = { d: wish, t: 110 }; else if (a.type === 'tap') this.hop(s, v, a.x);      // rest: saved in the middle of a leap, and opened again
    else {      // a finger that slides leads, wherever it lands; one that joins it, or lands far from where you lead, leaps
      const leap = ctx.hands?.fingers?.some(h => h.id !== a.id && F[h.id]) || v.home !== undefined && Math.abs(a.x - v.home) > 330; F[a.id] = { leap, ox: a.x, oy: a.y, x: a.x, t: 0 }; if (leap) s.b = EARLY;
    }
    return true;
  },
  /** A tap: one leap towards it. */
  hop(s, v, x) { s.b = EARLY; v.hop = { d: Math.abs(x - s.x) < 45 ? 0 : Math.sign(x - s.x), t: 0 }; },
  /** One run or one leap to the next safe place, all at once; the look of it follows. */
  whole(s, a, ctx) { const v = ctx.v, path = []; if (!s.g || s.dx) rest(s); go(s, a.p, this.witness(ctx, true), path); if (!over(s)) { if (!s.g) rest(s); s.dx = s.dy = s.o = 0; } v.show = { t0: ctx.now, path }; v.tk = undefined; return true; },
  /** What the hands want: [which way, is the leap held]. */
  hands(s, v, H, dt) {
    const K = H?.keys || {}, L = K.left ?? K.a, R = K.right ?? K.d, F = v.f ||= {}; let d = L !== undefined && (R === undefined || L > R) ? -1 : R !== undefined ? 1 : 0, j = K.up !== undefined || K.w !== undefined || K.space !== undefined;
    if (v.nudge) { if (!d) d = v.nudge.d; if ((v.nudge.t -= dt) <= 0) v.nudge = null; }
    const all = (H?.fingers || []).filter(h => F[h.id]); let lead = all.find(h => F[h.id].slid);
    for (const h of all) {
      const f = F[h.id], u = h.x - f.ox; f.t += dt; f.on = v.beat; if (!lead && Math.abs(u) > (f.leap ? 45 : 20)) { lead = h; f.slid = true; f.leap = false; } if (f.leap) j = true; if (f.leap || lead && lead !== h) continue;
      if (Math.abs(u) > 62) f.ox = h.x - Math.sign(u) * 62; if (f.slid && Math.abs(u) > 20) { v.home = h.x; d = f.d = Math.sign(u) * clamp(.5 + (Math.abs(u) - 20) / 60); }
      const up = f.oy - h.y; f.oy += (h.y - f.oy) * (1 - Math.exp(-dt / 95)); if (up < 10) f.set = true; if (up > 40 && f.set !== false) { f.set = false; f.up = h.y; f.used = true; s.b = EARLY; } if (f.up !== undefined) { f.up = Math.min(f.up, h.y); if (h.y > f.up + 24) f.up = undefined; else j = true; }
    }
    for (const id in F) if (F[id].on !== v.beat) { const f = F[id]; delete F[id]; if (!H) continue; if (f.up !== undefined) v.hop = { d: f.t < 240 ? f.d || 0 : 0, t: 0, all: true }; else if (!f.leap && !f.slid && !f.used && f.t < 260) this.hop(s, v, f.x); }      // it is up again: a flick off the glass is a whole leap, and a touch without a slide a small one
    const h = v.hop; if (h) { h.t += dt; if (h.t > 80 && s.g || h.t > 1200) v.hop = null; else { d ||= h.d; j ||= h.all ? s.dy < 0 : h.t < 190; } }
    return [d, j];
  },
  /** What is heard and seen of it. */
  witness(ctx, shown) {
    const v = ctx.v, now = ctx.now, z = s => deep(level(s)) + 34;
    return {
      hurt(s, how, saved) { v.did = 1; ctx.sound(saved ? 'turn' : 'no'); if (saved) fling(v, now, 12, s.x, s.y - 40, M.lapis, { z: z(s) + 20, wide: 170, up: 170 }); else { v.fell = { t0: now, x: s.x, y: s.y, d: s.d, how, z: deep(s.p ? s.p - 1 : level(s)) + 12 }; v.busy = now; if (how !== 'fall') { fling(v, now, 9, s.x, s.y - 74, JAR, { z: z(s) + 14, wide: 150, up: 190, size: 11 }); fling(v, now, 9, s.x, s.y - 70, WATER, { z: z(s) + 14, wide: 120, up: 240, size: 7 }); } } },
      back(s) { v.rise = now; fling(v, now, 8, s.x, s.y, mix(M.shell, M.jasper, .5), { z: z(s) }); }, leap(s) { ctx.sound('tick'); if (!shown) { (v.q ||= [])[5] = 3; fling(v, now, 3, s.x - s.d * 6, s.y, mix(M.shell, M.jasper, .5), { z: z(s), wide: 60, up: 40, size: 6 }); } },
      land(s, fell) { if (shown) return; const h = fell / FALL; ctx.sound(h > .6 ? 'drop' : 'tick'); const q = v.q ||= []; q[5] = -7.5 * h; q[3] = 60 * h; q[1] = (q[1] || 0) + 3 * h; fling(v, now, 2 + Math.round(6 * h), s.x, s.y, mix(M.shell, M.jasper, .5), { z: z(s), wide: 60 + 90 * h, up: 50 * h, size: 7 }); if (h > .62) fling(v, now, 5, s.x, s.y - 88, WATER, { z: z(s) + 10, wide: 70, up: 130, size: 5.5, spread: 5 }); },
      stomp(s, x, y) { v.did = 1; ctx.sound('clear', { k: v.run3 = (v.run3 || 0) + 1 }); fling(v, now, 16, x, y - 12, BITE, { z: z(s), wide: 190, up: 130, spread: 22 }); fling(v, now, 10, x, y - 6, mix(M.jasper, M.shell, .5), { z: z(s), wide: 120, up: 60, spread: 26, size: 6 }); },
      crack(s, k, c) { ctx.sound('turn'); fling(v, now, 5, mid(c), floor(k) + 16, hue(s, k, c), { z: deep(k) + 34, wide: 50, up: 20, spread: 30, size: 6 }); }, heal() { v.did = 1; },
      knock(s, k, c, gift) { v.did = 1; v.hit = { id: idOf(k, c), t0: now }; ctx.sound(gift ? 'clear' : 'drop'); if (gift === 'amulet') v.gift = { t0: now, x: mid(c), y: floor(k) + C * .5 }; fling(v, now, 6, s.x, floor(k) + C, mix(M.lapis, M.shell, .3), { z: deep(k - 1) + 30, wide: 90, up: 10, size: 6 }); },
      safe(s) { const k = level(s); if (k > (v.top ?? 0)) { v.top = k; ctx.sound('place', { k }); } v.did = 1; }, won(s) { v.did = 1; v.busy = now; },
    };
  },
  tick(s, dt, ctx) {
    const v = ctx.v; if (over(s)) return false; const away = v.tk !== undefined && ctx.now - v.tk > 600; if (away) { rest(s); v.f = {}; v.hop = v.nudge = null; } v.beat = (v.beat || 0) + 1; v.show = null;
    const [d, j] = this.hands(s, v, ctx.hands, dt); v.idle = d || j || !s.g ? 0 : (v.idle || 0) + dt; if (v.idle > 20000) return false;      // nobody there: the scorpions wait too
    v.tk = ctx.now; v.did = 0; const see = this.witness(ctx), was = s.dx, holes = this.holes(s); s.o += Math.min(dt, 100); while (s.o >= MS && !over(s)) { s.o -= MS; one(s, d, j, see); }
    const q = v.q ||= [], t = Math.min(dt, 40) / 1000; v.step = (v.step || 0) + (s.g ? Math.abs(s.dx) * t * .10 : 0); swing(q, 0, clamp((s.dx - was) * s.d / t * .00007, -.3, .3), t, 170, 8); swing(q, 2, s.g ? 0 : clamp(s.dy / 85, 0, 9), t, 420, 19); swing(q, 4, s.g ? 0 : Math.min(.13, Math.abs(s.dy) / 6500), t, 520, 16); if (q[2] < 0) { q[2] = 0; q[3] = Math.abs(q[3]) * .3; }
    return away || !!v.did || holes !== this.holes(s);
  },
  /** How many brittle blocks are gone. */
  holes: s => { let n = 0; for (const id in s.r) if (worn(s, id) > s.u) n++; return n; },
  status: s => (s.won ? 'won' : !s.l ? 'lost' : null),

  /** What a win inside this block brings. */
  gift(s, id) {
    const [k, c, step] = parse(id), t = step ? 's' : kind(s, k, c), d = way(s, k), x = mid(c), door = k === TOP && (x - DOOR) * d > -C * .6, y = step ? floor(k) - (id.endsWith('x0') ? 1 : stair(s, k, c)) * C : floor(k), kill = s.z.filter(z => z[5] && z[0] === k), up = door || far(s, x, k) > far(s, s.x, level(s)) + 12;
    return { k, c, t, x, y, door, kill, up };
  },
  boon(s, id, ctx) {
    const G = this.gift(s, id), v = ctx.v, n = G.kill.length, out = []; for (const z of G.kill) { const [x] = crawl(z, s.n); z[5] = 0; fling(v, ctx.now, 14, x, floor(G.k) - 12, BITE, { z: deep(G.k) + 34, wide: 170, up: 130, spread: 22 }); } v.f = {}; v.hop = v.nudge = v.show = null; v.tk = undefined;
    if (G.door) { s.s = [mid(way(s, TOP) > 0 ? 5 : 6), floor(TOP)]; rest(s); s.x = DOOR; s.won = 1; return 'You stand before the door, and it is open.'; }
    if ('pc'.includes(G.t)) put(s, G.k, G.c, 'f'); if ('ab'.includes(G.t)) { put(s, G.k, G.c, 'o'); s.q = 1; out.push('you have its amulet'); }
    if (G.up) { s.s = [G.x, G.y]; s.r = {}; rest(s); s.d = way(s, G.k); s.at = id; v.rise = ctx.now; } else if (!n && !out.length) { if (s.l < LIVES) { s.l++; out.push('one more lamp burns'); } else if (!s.q) { s.q = 1; out.push('you have an amulet'); } else { const p = stops(s).find(p => far(s, p[0], p[2]) > far(s, s.x, level(s)) + 12 && p[0] !== DOOR); if (p) { s.s = [p[0], p[1]]; rest(s); out.push('you are carried on to the next safe place'); } else out.push('the way to the door is free'); } }
    if (n) out.push(`the ${n > 1 ? words(n) + ' scorpions' : 'scorpion'} of ${G.up ? 'its' : 'that'} terrace ${n > 1 ? 'are' : 'is'} sand`); const said = (G.up ? ['you stand on this block', ...out] : out).join(', and ') + '.'; return said[0].toUpperCase() + said.slice(1);
  },
  stake(s, id) { const G = this.gift(s, id), n = G.kill.length, sand = n ? ` the scorpion${n > 1 ? 's' : ''} of this terrace turn${n > 1 ? '' : 's'} to sand` : ''; return G.door ? 'you stand before the door, and it opens' : G.up ? 'you stand on this block at once' + (n ? ', and' + sand : '') : n ? sand.slice(1) : 'ab'.includes(G.t) ? 'you have the amulet it holds' : s.l < LIVES ? 'one more lamp burns' : s.q ? 'you are carried on to the next safe place' : 'you have an amulet that saves you once'; },
  wound: s => (this_(s) ? s.at : idOf(0, s.f > 0 ? 0 : N - 1)),
  revive(s, id = this.wound(s), ctx) {
    const G = this.gift(s, id), n = G.kill.length; s.l = LIVES; s.r = {}; for (const z of G.kill) z[5] = 0; if ('pc'.includes(G.t)) put(s, G.k, G.c, 'f'); const c = way(s, TOP) > 0 ? TOP : N - 1 - TOP; if (G.door) s.s = [mid(c), floor(TOP)]; else if (G.up) s.s = [G.x, G.y];
    rest(s); s.i = 0; s.d = way(s, level(s)); ctx.v.rise = ctx.now; ctx.v.fell = null; ctx.v.tk = undefined; return `The lamps burn again, and you stand ${G.up || G.door ? 'further up' : 'where you were'}${n ? ', with no scorpion on this terrace' : ''}.`;
  },
  auto(s) { const f = find(s); return f && { type: 'key', key: f.to[0] < s.x ? 'left' : 'right', step: 1, p: f.p, slot: stair(s, f.to[2], f.to[3]) ? 's' + f.to[2] + 'x' + f.to[3] : idOf(f.to[2], f.to[3]) }; },
  sign(g, ink) { for (const [x, y, w] of [[130, 700, 740], [250, 540, 500], [370, 380, 260]]) { g.fillStyle = ink; rr(g, x, y, w, 140, 12); g.fill(); } disc(g, 500, 250, 90, ink); },
};
const star = i => [70 + (i * 379 % 860), 62 + (i * 211 % (i % 2 ? 210 : 330))], wall = k => mix(EARTH[k], M.bitumen, .36), shown = w => w.path.length / 3 * 2 * MS;
/** Is the block it happened on still there? */
const this_ = s => { const [k, c, step] = parse(s.at); return step ? stair(s, k, c) : solid(s, k, c); };
export const _ = { one, go, find, stops, crawl, floor, kind, proved, LAY, CLIMB, copy, level };
