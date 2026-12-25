// The boat of the stars. The moon god's boat among drifting rocks, and behind them a picture of stars that nobody can see yet.
// Time goes in steps of four milliseconds and what is left over is kept, so a slow screen and a fast one see the same night.
import { M, clamp, lerp, ss, tray, disc, ring, line, poly, mix, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const DT = 4, TAU = Math.PI * 2, { sin, cos, atan2, hypot, abs, min, max, round, exp, sqrt } = Math;
const SIDE = 52, SIZE = [204, 138, 90], ROCK = [110, 74, 48], WORTH = [4, 2, 1], MOST = 14;      // the rim; how large the boards in the rocks are, and the rocks themselves; how many small ones are in each; how many there may be at once
const BOAT = 25, DOME = 47, FAST = .37, HOLD = 74, REACH = 215;      // the boat and its shield; how fast it sails; how near a finger only turns it, and from where on it goes at full sail
const SHOT = .98, FAR = 540, RATE = 325, BALL = 8;      // what it slings: units a millisecond, how long it flies, one every so many, how large
const SOFT = 320, GONE = 1000, GUARD = 2200, LAST = 1700;      // milliseconds: a new piece harms nobody; before the next boat comes; its shield; how long what has happened is still to be seen
const span = (rng, a, b) => a + (b - a) * rng.f(), wrap = a => a - TAU * round(a / TAU), alive = s => !s.wait, over = s => !s.rocks.length || !s.boats;
/** Luck that lies in the state itself: the same night does the same thing every time. */
function luck(s) { s.r = (s.r + 0x6d2b79f5) | 0; let t = Math.imul(s.r ^ (s.r >>> 15), s.r | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/* ---------- the sky ----------
   Three of the figures that stand in the lists of Babylon, from where their stars really are: right ascension in hours, declination in degrees, how bright. The first is the one that holds the board. */
const SKY = [
  ['The Bull of Heaven', [[4.60, 16.5, 3], [4.48, 15.9, 1], [4.33, 15.6, 1], [4.38, 17.5, 1], [4.48, 19.2, 1], [5.44, 28.6, 3], [5.63, 21.1, 2], [4.01, 12.5, 1], [3.41, 9.0, 1], [3.79, 24.1, 2], [5.03, 21.6, 1], [4.70, 22.9, 1], [3.45, 12.9, 1]], [[6, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 11], [11, 5], [2, 7], [7, 12], [7, 8], [3, 9]]],
  ['The Scorpion', [[16.49, -26.4, 3], [16.09, -19.8, 2], [16.0, -22.6, 2], [15.98, -26.1, 1], [15.95, -29.2, 1], [16.35, -25.6, 1], [16.60, -28.2, 1], [16.84, -34.3, 2], [16.87, -38.0, 1], [16.91, -42.4, 1], [17.20, -43.2, 1], [17.62, -43.0, 2], [17.79, -40.1, 1], [17.71, -39.0, 1], [17.56, -37.1, 3]], [[1, 2], [2, 3], [3, 4], [2, 5], [5, 0], [0, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14]]],
  ['The Lion', [[10.14, 12.0, 3], [10.12, 16.8, 1], [10.33, 19.8, 2], [10.28, 23.4, 1], [9.88, 26.0, 1], [9.76, 23.8, 1], [11.24, 15.4, 1], [11.24, 20.5, 2], [11.82, 14.6, 3], [9.69, 9.9, 1], [10.55, 9.3, 1]], [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0], [0, 6], [6, 8], [8, 7], [7, 2], [6, 7], [0, 9], [0, 10]]],
].map(([name, stars, ways]) => {
  const y0 = stars.reduce((t, p) => t + p[1], 0) / stars.length, P = stars.map(([h, d]) => [-h * 15 * cos(y0 * Math.PI / 180), -d]), X = P.map(p => p[0]), Y = P.map(p => p[1]), a = min(...X), b = max(...X), c = min(...Y), d = max(...Y), k = min(720 / (b - a), 640 / (d - c));
  const at = P.map(([x, y], i) => [round(500 + (x - (a + b) / 2) * k), round(500 + (y - (c + d) / 2) * k), stars[i][2]]), far = at.map((p, i) => i).sort((i, j) => (!i) - (!j) || (i * 7 % 5) - (j * 7 % 5) || i - j); return { name, at, ways, far };      // far: the order in which they are lit; the first one last
});
/** How many stars stand there already. */
const dust = s => { let n = 0; for (const r of s.rocks) n += WORTH[r.z]; return s.all - n; }, lit = s => { const n = SKY[s.k].at.length; return s.rocks.length ? min(n - 1, dust(s) * n / s.all | 0) : n; };

/* ---------- the night moves ---------- */
/** Does the way from a to b come nearer than r to the middle? */
function through(ax, ay, bx, by, r) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? clamp(-(ax * dx + ay * dy) / l) : 0, x = ax + dx * t, y = ay + dy * t; return x * x + y * y < r * r; }
/** How fast a rock of this size drifts. */
const drift = (s, z) => [.052, .084, .122][z] * s.v;
const TURN = 1 - exp(-DT / 46), SAIL = 1 - exp(-DT / 230), GLIDE = exp(-DT / 1050), STAY = exp(-DT / 190), CALM = DT / 1400;
/** One step. h, the helm: a where to (or null), p how much sail, turn, push, brake, sling. see: whoever wants to know what happened. */
function one(s, h, see) {
  const L = s.rocks;
  // the boat
  if (s.wait) { s.wait = max(1, s.wait - DT); if (s.wait === 1) launch(s, see); }
  const bx = s.x, by = s.y; s.sh = max(0, s.sh - DT); s.load = max(0, s.load - DT);
  if (alive(s)) {
    if (h.a != null) { const d = wrap(h.a - s.a), v = FAST * h.p * (.2 + .8 * max(0, cos(d))); s.a = wrap(s.a + clamp(d * TURN, -.017 * DT, .017 * DT)); if (h.p > 0) { s.dx += (cos(h.a) * v - s.dx) * SAIL; s.dy += (sin(h.a) * v - s.dy) * SAIL; } else { s.dx *= GLIDE; s.dy *= GLIDE; } }
    else {
      if (h.turn) s.a = wrap(s.a + h.turn * .0046 * DT);
      if (h.push) { s.dx += cos(s.a) * .0011 * DT; s.dy += sin(s.a) * .0011 * DT; const v = hypot(s.dx, s.dy); if (v > FAST) { s.dx *= FAST / v; s.dy *= FAST / v; } } else { const q = h.brake ? STAY : GLIDE; s.dx *= q; s.dy *= q; }
    }
    s.x += s.dx * DT; s.y += s.dy * DT; const a = SIDE + BOAT + 4, b = 1000 - a; if (s.x < a || s.x > b) { s.x = clamp(s.x, a, b); s.dx *= -.35; } if (s.y < a || s.y > b) { s.y = clamp(s.y, a, b); s.dy *= -.35; }
    if (h.sling && !s.load) { const a = bear(s); s.bolts.push([s.x + cos(s.a) * 26, s.y + sin(s.a) * 26, cos(a) * SHOT, sin(a) * SHOT, FAR]); s.load = RATE; s.c++; see?.sling(s); }
  }
  // the rocks: they drift, turn, and come off the rim and off each other
  for (const r of L) {
    r.px = r.x; r.py = r.y; r.x += r.dx * DT; r.y += r.dy * DT; r.a += r.w * DT; if (r.n) r.n = max(0, r.n - DT); const R = ROCK[r.z] * .97, a = SIDE + R, b = 1000 - a, c = a + R * .24;      // c: they stand up from the board, so at the far side they turn a little sooner
   
    if (r.x < a) { r.x += min(a - r.x, .5 * DT); if (r.dx < 0) r.dx = -r.dx; } else if (r.x > b) { r.x -= min(r.x - b, .5 * DT); if (r.dx > 0) r.dx = -r.dx; } if (r.y < c) { r.y += min(c - r.y, .5 * DT); if (r.dy < 0) r.dy = -r.dy; } else if (r.y > b) { r.y -= min(r.y - b, .5 * DT); if (r.dy > 0) r.dy = -r.dy; }
    const v = hypot(r.dx, r.dy) || 1e-6, q = 1 + (drift(s, r.z) / v - 1) * CALM; r.dx *= q; r.dy *= q;      // a blow makes it quicker or slower, but not for long
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], x = b.x - a.x, y = b.y - a.y, R = ROCK[a.z] + ROCK[b.z]; if (abs(x) > R || abs(y) > R) continue; const d = hypot(x, y) || 1e-6; if (d >= R) continue; const nx = x / d, ny = y / d, A = ROCK[a.z] ** 2, B = ROCK[b.z] ** 2, out = min(R - d, .42 * DT);
    a.x -= nx * out * B / (A + B); a.y -= ny * out * B / (A + B); b.x += nx * out * A / (A + B); b.y += ny * out * A / (A + B);
    const v = (b.dx - a.dx) * nx + (b.dy - a.dy) * ny; if (v < 0) { const k = 2 * v / (A + B); a.dx += k * B * nx; a.dy += k * B * ny; b.dx -= k * A * nx; b.dy -= k * A * ny; if (!a.n && !b.n) see?.knock(s, a.x + nx * ROCK[a.z], a.y + ny * ROCK[a.z], -v); }
  }
  // the light it slings, each in the eyes of each rock
  for (let j = s.bolts.length; j--;) {
    const q = s.bolts[j], x = q[0] + q[2] * DT, y = q[1] + q[3] * DT; let hit = null, best = 1e9;
    for (const r of L) { if (abs(r.x - x) > 130 || abs(r.y - y) > 130) continue; if (through(q[0] - r.px, q[1] - r.py, x - r.x, y - r.y, ROCK[r.z] + BALL)) { const d = hypot(q[0] - r.px, q[1] - r.py) - ROCK[r.z]; if (d < best) { best = d; hit = r; } } }
    q[0] = x; q[1] = y; q[4] -= DT; if (hit) { s.bolts.splice(j, 1); split(s, hit, q, see); } else if (q[4] <= 0 || x < SIDE + 4 || y < SIDE + 4 || x > 996 - SIDE || y > 996 - SIDE) { s.bolts.splice(j, 1); see?.miss(s, x, y); }
  }
  // the boat and the rocks
  if (alive(s)) for (const r of L) {
    if (s.sh) { const x = r.x - s.x, y = r.y - s.y, d = hypot(x, y) || 1e-6, R = ROCK[r.z] + DOME; if (d >= R) continue; const nx = x / d, ny = y / d, v = (r.dx - s.dx) * nx + (r.dy - s.dy) * ny, o = min(R - d, .5 * DT); r.x += nx * o * .6; r.y += ny * o * .6; s.x -= nx * o * .4; s.y -= ny * o * .4; if (v < 0) { r.dx -= 1.6 * v * nx; r.dy -= 1.6 * v * ny; if (v < -.05) see?.ward(s, s.x + nx * DOME, s.y + ny * DOME); } if (s.sh < 100 && d < R - 4) s.sh = 100; continue; }
    if (r.n || !through(bx - r.px, by - r.py, s.x - r.x, s.y - r.y, ROCK[r.z] * .95 + BOAT)) continue;
    s.boats--; s.last = r.i; s.wait = GONE; see?.wreck(s, r); break;
  }
}
/** Where it slings: ahead; but if there is a rock close to that line, at where that rock will be. */
function bear(s) {
  let best = s.a, top = s.eye; for (const r of s.rocks) { const l = lead(s, r), d = wrap(l.a - s.a), q = abs(d) - Math.asin(min(.9, ROCK[r.z] * .55 / max(l.d, 60))) * 1; if (l.d < FAR * SHOT + 60 && abs(d) < top) { top = max(abs(d), .02); best = q <= 0 ? s.a : s.a + d; } } return best;
}
/** Which way to sling to meet this rock, and how far off it will be. */
function lead(s, r) { let t = hypot(r.x - s.x, r.y - s.y) / SHOT; for (let k = 0; k < 2; k++) t = max(0, hypot(r.x + r.dx * t - s.x, r.y + r.dy * t - s.y) - 26) / SHOT; const x = r.x + r.dx * t - s.x, y = r.y + r.dy * t - s.y; return { a: atan2(y, x), d: hypot(x, y) }; }
/** A rock breaks: in two, across the way the light came, or it goes to dust. */
function split(s, r, q, see) {
  s.rocks.splice(s.rocks.indexOf(r), 1); const n = r.z > 1 ? 0 : s.rocks.length + 2 > MOST ? 1 : 2, l = hypot(q[2], q[3]) || 1, ux = q[2] / l, uy = q[3] / l, z = r.z + 1, kids = [];
  for (let k = 0; k < n; k++) { const e = n < 2 ? 0 : k ? 1 : -1, a = atan2(uy, ux) + e * lerp(.75, 1.25, luck(s)), v = drift(s, z) * lerp(1.5, 2.1, luck(s)); kids.push({ i: ++s.id, z, x: r.x - uy * e * ROCK[z] * .62, y: r.y + ux * e * ROCK[z] * .62, dx: r.dx * .6 + cos(a) * v, dy: r.dy * .6 + sin(a) * v, a: r.a + e * .1, w: (luck(s) < .5 ? -1 : 1) * lerp(.0002, .0009, luck(s)), n: SOFT, t: r.t }); }
  s.rocks.push(...kids); see?.split(s, r, kids, ux, uy);
}
/** The next boat comes in where there is room, and only then. */
function launch(s, see) {
  let best = null, top = -1e9; for (const [x, y] of [[500, 500], [500, 720], [500, 280], [280, 500], [720, 500], [260, 260], [740, 260], [260, 740], [740, 740], [500, 860], [500, 140]]) { let q = 1e9; for (const r of s.rocks) for (const t of [0, 400, 800]) q = min(q, hypot(r.x + r.dx * t - x, r.y + r.dy * t - y) - ROCK[r.z]); q = min(q, 170); if (q > top + 1) { top = q; best = [x, y]; } }
  if (top < DOME + 26 && (s.late = (s.late || 0) + DT) < 2500) return;
  s.wait = 0; s.late = 0; [s.x, s.y] = best; s.dx = s.dy = 0; s.sh = GUARD; s.load = 0; see?.launch(s);
}
function rest(s) { s.go = 0; s.t = 0; s.bolts = []; s.tap = null; s.dx = s.dy = 0; }
/** The numbers short again, so that a saved night stays small. */
function tidy(s) { const c = (o, k, q) => { for (const n of k) o[n] = round(o[n] * q) / q; }; for (const r of s.rocks) { delete r.px; delete r.py; if (!r.n) delete r.n; c(r, ['x', 'y'], 100); c(r, ['dx', 'dy', 'w'], 1e5); r.a = round(wrap(r.a) * 1e4) / 1e4; } c(s, ['x', 'y'], 100); c(s, ['dx', 'dy', 'a'], 1e4); for (const q of s.bolts) { q[0] = round(q[0] * 10) / 10; q[1] = round(q[1] * 10) / 10; q[2] = round(q[2] * 1e4) / 1e4; q[3] = round(q[3] * 1e4) / 1e4; } }

/* ---------- somebody at the helm ---------- */
const STILL = { a: null, p: 0 };
/** To this place: the nearer, the less sail; quite near it only turns. */
const toward = (s, x, y, sling = true) => { const dx = x - s.x, dy = y - s.y, d = hypot(dx, dy); return { a: d < 14 ? s.a : atan2(dy, dx), p: ss(HOLD, REACH, d), sling }; };
/** A good hand: out of the way of what is coming, and else at the nearest rock with the bow, or at the one it was told. */
function pilot(s, only) {
  let flee = null, soon = 1e9; if (!s.sh) for (const r of s.rocks) { const x = r.x - s.x, y = r.y - s.y, vx = r.dx - s.dx * .4, vy = r.dy - s.dy * .4, t = clamp(-(x * vx + y * vy) / (vx * vx + vy * vy || 1), 0, 1100), qx = x + vx * t, qy = y + vy * t, d = hypot(qx, qy); if (d < ROCK[r.z] + BOAT + 16 && t + hypot(x, y) * .5 < soon) { soon = t + hypot(x, y) * .5; const k = d > 4 ? -1 / d : 0, m = hypot(x, y) || 1; flee = k ? [qx * k - x / m * .5, qy * k - y / m * .5] : [-y / m, x / m]; } }
  let best = null, top = 1e9; for (const r of s.rocks) { const l = lead(s, r), q = r.i === only ? -1e6 : l.d + abs(wrap(l.a - s.a)) * 130 + r.z * -20; if (q < top) { top = q; best = { ...l, i: r.i }; } }
  if (flee && soon < 620) { if (s.x < 130) flee[0] += .8; if (s.x > 870) flee[0] -= .8; if (s.y < 130) flee[1] += .8; if (s.y > 870) flee[1] -= .8; return { a: atan2(flee[1], flee[0]), p: 1, sling: true, i: best?.i }; }
  return best ? { a: best.a, p: best.d > 470 ? .7 : 0, sling: abs(wrap(best.a - s.a)) < .5, i: best.i } : STILL;
}
/** Two thumbs on the glass: the one that moved last has the say. */
function thumb(L, v) { if (!L?.length) return null; const was = v.felt || {}, at = v.felt = {}; let f = L.find(q => q.id === v.thumb) || L.at(-1); for (const q of L) { const w = was[q.id]; if (w && hypot(q.x - w[0], q.y - w[1]) < 3) at[q.id] = w; else { at[q.id] = [q.x, q.y]; f = q; } } v.thumb = f.id; return f; }
/** A key that is only touched turns a little; one that stays down turns quickly. */
const firm = (t, now) => (t ? lerp(.26, 1, ss(40, 300, now - t)) : 0);
/** What the hands on the page want of the boat: a finger on the board is where to; one that came down beside it is a stick, and says which way. */
function helm(s, v, hands, now) {
  const f = thumb(hands?.fingers, v), k = hands?.keys || {};
  if (f) {
    if (f.x0 >= 0 && f.x0 <= 1000 && f.y0 >= 0 && f.y0 <= 1000) { v.stick = null; return toward(s, f.x, f.y); }
    const o = v.stick?.id === f.id ? v.stick : (v.stick = { id: f.id, x: f.x0, y: f.y0, a: null }), dx = f.x - o.x, dy = f.y - o.y, d = hypot(dx, dy); if (d > 150) { o.x = f.x - dx / d * 150; o.y = f.y - dy / d * 150; } if (d > 16) o.a = atan2(dy, dx); return { a: o.a ?? s.a, p: ss(34, 118, d), sling: true };
  }
  v.stick = null; if (v.led) return toward(s, v.led[0], v.led[1]); const turn = firm(k.right, now) - firm(k.left, now);
  if (turn || k.up || k.down || k.space || k.enter) { s.tap = null; return { a: null, p: 0, turn, push: !!k.up, brake: !!k.down, sling: !!(k.space || k.enter) }; }
  if (s.tap) { const [x, y, i] = s.tap, r = i && s.rocks.find(r => r.i === i); return r ? { a: lead(s, r).a, p: 0, sling: abs(wrap(lead(s, r).a - s.a)) < .3 } : toward(s, x, y); } return STILL;
}

/* ---------- looks ---------- */
const TINT = [M.slate, mix(M.jasper, M.bitumen, .3), M.amethyst, M.turquoise, mix(M.slate, M.jasper, .5), M.malachite], NIGHT = mix(M.lapis, '#04083a', .7), HULL = mix(M.shell, M.slate, .10), GLOW = mix(M.gold, M.shell, .35), EMBER = '#ff7a24', FIRE = mix(M.gold, M.jasper, .32), DIM = mix(M.lapis, M.shell, .24), LINE = mix(M.gold, M.shell, .4), STAR = 196;
const rand = (i, q) => (sin(i * 12.9898 + q * 78.233) * 43758.5453 % 1 + 1) % 1;
/** The small stars of the field: always the same, and none where a figure has one of its own. */
const FIELD = Array.from({ length: 46 }, (_, i) => [70 + 860 * ((i * .618034) % 1), 70 + 860 * ((i * .754878 + rand(i, 1) * .06) % 1), 5 + 8 * rand(i, 2) ** 2]);
const LUMP = Array.from({ length: 3 }, (_, q) => Array.from({ length: 11 }, (_, i) => { const a = (i + .5 * rand(i, q + 4)) / 11 * TAU; return [500 + cos(a) * lerp(610, 730, rand(i, q)), 500 + sin(a) * lerp(610, 730, rand(i, q))]; }));
/** What the page hears and sees. */
const witness = ctx => {
  const v = ctx.v, now = ctx.now, wave = (x, y, r, k = 1) => { const L = v.wave = (v.wave || []).filter(w => now - w.t0 < 900); if (L.length < 14) L.push({ t0: now, x, y, r, k }); };
  return {
    sling(s) { v.slung = now; if (s.c % 2) ctx.sound('tick'); }, miss(s, x, y) { v.tune = -1; wave(x, y, 26, .35); }, knock(s, x, y, k) { if (k > .09) { wave(x, y, 40, .5); chips(v, now, x, y, M.slate, 2, round(x), .5); } }, ward(s, x, y) { v.warded = now; wave(x, y, 60, .8); ctx.sound('reply'); },
    split(s, r, kids, ux, uy) {
      v.hit = now; v.tune = min(13, (v.tune ?? -1) + 1); ctx.sound('string', { k: v.tune }); if (r.z < 2) ctx.sound('drop'); const R = ROCK[r.z]; chips(v, now, r.x, r.y, TINT[r.t], [15, 11, 9][r.z], r.i, 1, R * .5); wave(r.x, r.y, R * 1.7, 1); v.born = (v.born || []).filter(b => now - b.t0 < 400); for (const k of kids) v.born.push({ t0: now, i: k.i, x: r.x, y: r.y }); shine(s, v, now, r.x, r.y);
    },
    wreck(s, r) { v.hit = now; v.tune = -1; v.lost = now; chips(v, now, s.x, s.y, HULL, 16, s.c + 3, 1.2, 10); wave(s.x, s.y, 170, 1.4); ctx.sound('no'); }, launch(s) { v.came = now; v.trail = []; wave(s.x, s.y, 120, 1); ctx.sound('place'); },
  };
};
/** New stars in the picture: out of the dust something goes up to where each belongs. */
function shine(s, v, now, x, y) { const n = lit(s), was = v.lit ?? n; v.lit = n; v.up = (v.up || []).filter(u => now - u.t0 < 1500); for (let k = was; k < n; k++) v.up.push({ t0: now + (k - was) * 90, x, y, i: SKY[s.k].far[k] }); }
function chips(v, now, x, y, c, n, i, k = 1, r = 0) { const L = v.bits ||= []; if (L.length > 110) L.splice(0, 50); for (let j = 0; j < n; j++) { const h = q => rand(i * 7.1 + now % 977 + j * 3.7, q), a = h(1) * TAU, f = (.04 + .20 * h(2)) * k, d = r * sqrt(h(7)); L.push({ t0: now, x: x + cos(a) * d, y: y + sin(a) * d, dx: cos(a) * f, dy: sin(a) * f, up: .10 + .22 * h(3), a: h(4) * 6, w: (h(5) - .5) * .02, s: (11 + 24 * h(6) ** 2) * (r > 30 ? 1.25 : 1), c: j % 4 ? c : mix(c, M.shell, .35), hot: j % 3 ? .7 : 2.4 }); } }
const bits = (v, now) => (v.bits || []).filter(b => now - b.t0 >= 0 && now - b.t0 < 950);
function flown(b, now) { const t = now - b.t0, G = .0013, T = 2 * b.up / G, u = min(t, T), q = 420 * (1 - exp(-t / 420)); return { x: b.x + b.dx * q * 1.4, y: b.y + b.dy * q * 1.4, z: max(0, b.up * u - G * u * u / 2), a: b.a + b.w * q, s: b.s * (1 - ss(480, 950, t)) }; }
/** Where a new piece still is on its way out of the rock it was. */
const born = (r, v, now) => { const b = r.n && v.born?.find(b => b.i === r.i), u = b ? clamp((now - b.t0) / 190) : 1; return u < 1 ? [lerp(b.x, r.x, .45 + .55 * u), lerp(b.y, r.y, .45 + .55 * u), lerp(1.12, 1, u)] : [r.x, r.y, 1]; };
/** The water behind the boat remembers where it has been. */
function wake(s, v, now) { const L = v.trail ||= []; while (L.length && now - L[0].t0 > 1500) L.shift(); if (alive(s) && s.go && !over(s) && !v.calm) { const l = L.at(-1); if (!l || hypot(l.x - s.x, l.y - s.y) > 30) { L.push({ t0: now, x: s.x - cos(s.a) * 10, y: s.y - sin(s.a) * 10, k: min(1, hypot(s.dx, s.dy) / FAST) }); if (L.length > 20) L.shift(); } } }
const spare = s => max(0, s.boats - (s.wait ? 0 : 1)), nose = s => -s.a - Math.PI / 2;      // how far the model is turned, whose bow looks up

function star2(g, x, y, r, c, n = 4) { if (!fine(g, r, 1.6)) { disc(g, x, y, r * .6, c); return; } const p = []; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * .34 : r; p.push([x + sin(a) * q, y - cos(a) * q]); } poly(g, p, c); }
function boat2(g, x, y, a, r, c) { g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.scale(r / 50, r / 50); g.fillStyle = c; g.beginPath(); g.moveTo(-50, 18); g.bezierCurveTo(-46, -50, 46, -50, 50, 18); g.bezierCurveTo(28, -16, -28, -16, -50, 18); g.fill(); g.restore(); disc(g, x, y, r * .2, M.gold); }

export default {
  id: 'stars', name: 'The boat of the stars', age: 'Its three pictures of stars: MUL.APIN, about 1000 BC',
  rule: 'Hold a finger down: the boat sails there and slings light ahead of it; or use the arrows and space. Break every rock to dust before three boats are lost.',
  boonRule: 'Win inside a rock and it goes to dust, with all the pieces it would have broken into.',
  keys: ['left', 'right', 'up', 'down', 'space', 'enter'], press: true, drag: true, noTween: true, cap: .8,

  init(rng, { hard }) {
    const big = hard < .12 ? 2 : hard < .28 ? 3 : 4, all = hard < .5 ? 4 : 5, s = { k: rng.int(SKY.length), rocks: [], all: 0, boats: 3, x: 500, y: 500, dx: 0, dy: 0, a: -1.5708, sh: 0, wait: 0, bolts: [], load: 0, v: round(lerp(.7, 2.0, hard ** .85) * 100) / 100, eye: round(lerp(.36, .08, sqrt(hard)) * 100) / 100, t: 0, go: 0, c: 0, last: 0, id: 0, tap: null, r: rng.int(1e9) }, turn = rng.f() * 1.2 - .6;
    for (let i = 0; i < all; i++) { const z = i < big ? 0 : 1, a = turn + (i + .5) * TAU / all + span(rng, -.16, .16), q = SIDE + ROCK[z] + 8, h = a + (rng.chance(.5) ? 1 : -1) * span(rng, 1.1, 2.0), v = drift(s, z); s.rocks.push({ i: ++s.id, z, x: clamp(500 + cos(a) * 375, q, 1000 - q), y: clamp(500 + sin(a) * 375, q + ROCK[z] * .24, 1000 - q), dx: cos(h) * v, dy: sin(h) * v, a: span(rng, -.35, .35), w: (rng.chance(.5) ? 1 : -1) * span(rng, .00012, .0004), t: rng.int(TINT.length) }); }
    s.all = s.rocks.reduce((n, r) => n + WORTH[r.z], 0); tidy(s); return s;
  },
  near(rng, o) { const s = this.init(rng, o), r = s.rocks[0]; s.rocks = [r]; r.z = 0; return { s, home: 'r' + r.i }; },

  live: (s, v, now) => (s.go && !over(s) && now - (v.tk ?? -1e9) < 90) || now - (v.hit ?? -1e9) < LAST + 60,
  slots(s, pal, v = {}, now = 0) {
    if (!s.rocks.length) { const [x, y] = SKY[s.k].at[0], h = STAR / 2; return [{ id: 'star', x: clamp(x - h, 60, 940 - STAR), y: clamp(y - h, 60, 940 - STAR), s: STAR, tint: M.gold, label: 'the board in the brightest star', star: 1 }]; }
    return s.rocks.map(r => { const [x, y, q] = born(r, v, now), S = SIZE[r.z] * q / 1000, a = cos(r.a) * S, b = sin(r.a) * S; return { id: 'r' + r.i, m: [a, b, -b, a, x - 500 * (a - b), y - 500 * (b + a)], tint: TINT[r.t], enter: 'none', label: ['a great rock', 'a rock', 'a small rock'][r.z], z: r.z, t: r.i % 3, i: r.i, x, y, a: r.a }; }).map(({ x, y, ...k }) => ({ ...k, at: [x, y] }));
  },
  relief: { inset: .66, few: true },
  /** They float, and roll a little. */
  slot3(THREE, k, m, s, v) { const q = k.star ? 0 : .030 + .008 * sin(k.a * 3 + k.i); return place(THREE, m, q + raised(v, k.id) * (k.star ? STAR : SIZE[k.z]) / 1000, k.star ? 1 : .82, k.star ? 0 : .07 * sin(k.a * 2 + k.i * 1.7)); },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); g.fillStyle = NIGHT; rr(g, 40, 40, 920, 920, 10); g.fill(); if (fine(g, 9, 1)) for (const [x, y, r] of FIELD) star2(g, x, y, r, DIM); this.sky(g, s, v, now); for (let i = 0; i < 2; i++) boat2(g, 465 + i * 70, 24, -Math.PI / 2, 22, i < spare(s) ? HULL : mix(pal.bg, HULL, .15));
  },
  base3(g, s, pal, v, now) {
    g.fillStyle = NIGHT; g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    for (const [x, y, r] of FIELD) g.solid('stars inlay', { x, y, s: r * 2.6, z: -10, turn: x, color: DIM, rim: DIM }); this.sky(g, s, v, now);
    for (let i = 0; i < 2; i++) { const x = 465 + i * 70; if (i < spare(s)) g.solid('stars boat', { x, y: 27, s: 54, z: 20, color: HULL, rim: M.gold }); else { g.at(1, 2); ring(g, x, 25, 9, 2, mix(pal.tint, M.bitumen, .3)); g.at(); } }
  },
  /** The picture: a pale mark where a star will stand, the star itself when it is there, and at the end the lines between them. */
  sky(g, s, v, now) {
    const { at, ways, far } = SKY[s.k], n = lit(s), on = new Set(far.slice(0, n)), won = !s.rocks.length, t = won ? clamp((now - (v.hit ?? -1e9)) / 1500) : 0;
    if (won) ways.forEach(([a, b], i) => { const u = ss(0, 1, clamp(t * ways.length * .55 - i * .5 + .2)); if (u <= 0) return; const [x, y] = at[a], [X, Y] = at[b], d = hypot(X - x, Y - y) || 1, p = 17, P = [x + (X - x) * p / d, y + (Y - y) * p / d], Q = [lerp(P[0], X - (X - x) * p / d, u), lerp(P[1], Y - (Y - y) * p / d, u)]; if (g.carve) { g.at(3, 3); g.glow = .75; line(g, [P, Q], 5, LINE); g.glow = 0; g.at(); } else line(g, [P, Q], 5, LINE); });
    at.forEach(([x, y, m], i) => {
      const r = [0, 15, 20, 27][m], up = v.up?.find(u => u.i === i), q = on.has(i) ? (up ? ss(560, 900, now - up.t0) : 1) : 0; if (won && !i) return;
      if (g.carve) { g.solid('stars inlay', { x, y, s: r * 2.2, z: -9, color: mix(DIM, M.shell, .15), rim: DIM }); if (q) { g.solid('stars star', { x, y, s: r * 2.7 * q, z: -4, color: M.shell, rim: M.gold, glow: .35 }); g.solid('stars halo', { x, y, s: r * 7 * q, z: 14, color: i % 3 ? M.shell : GLOW, glow: 1 + i }); } } else { star2(g, x, y, r * .8, mix(DIM, M.shell, .15)); if (q) star2(g, x, y, r * 1.25 * q, i % 3 ? M.shell : GLOW, 4); }
    });
  },
  cell(g, s, k, pal, v = {}, now = 0) {
    if (k.star) { if (g.carve) { g.solid('stars seat', { z: 0, color: M.gold, rim: LINE }); g.top = 60; g.brim = 80; } else { const p = []; for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, q = i % 2 ? 640 : 960; p.push([500 + sin(a) * q, 500 - cos(a) * q]); } poly(g, p, M.gold); g.fillStyle = mix(M.gold, M.bitumen, .2); g.fillRect(0, 0, 1000, 1000); } return; }
    if (g.carve) { g.solid('stars rock ' + k.t, { z: 0, color: k.tint, rim: mix(k.tint, M.shell, .3) }); g.top = 455; g.brim = 480; return; }
    poly(g, LUMP[k.t].map(([x, y]) => [x + 24, y + 40]), mix(NIGHT, M.bitumen, .5)); poly(g, LUMP[k.t], mix(k.tint, M.bitumen, .28)); if (fine(g, 1000, 34)) { const P = LUMP[k.t], c = mix(k.tint, M.shell, .16); for (let i = 0; i < 11; i += 3) poly(g, [P[i], P[(i + 1) % 11], [500 + (P[i][0] - 500) * .55, 500 + (P[i][1] - 500) * .55]], c); for (const i of [1, 6]) line(g, [P[i], [500 + (P[i][0] - 500) * .8 + 30, 500 + (P[i][1] - 500) * .8 - 20], [500 + (P[i][0] - 500) * .66, 500 + (P[i][1] - 500) * .66]], 14, FIRE); }
    g.fillStyle = k.tint; g.beginPath(); g.roundRect(60, 60, 880, 880, 60); g.fill();
  },
  face(g, s, k, pal, v = {}, now = 0) {
    if (k.star) { if (!g.carve) { g.strokeStyle = M.gold; g.lineWidth = 90; g.strokeRect(45, 45, 910, 910); } return; }
    if (g.carve) {
      g.solid('stars seam ' + k.t, { z: 0, color: EMBER, glow: 11.1 }); g.top = 480; if (!s.rocks.length || !alive(s) || k.pass) return;
      const d = hypot(s.x - k.at[0], s.y - k.at[1]), q = exp(-(((max(0, d - ROCK[k.z]) + 40) / 150) ** 2)) + .001; if (q > .03) g.solid('stars lit ' + k.t, { z: 0, color: FIRE, glow: round(((atan2(-(s.y - k.at[1]), s.x - k.at[0]) / TAU + 1) % 1) * 255) + min(.98, q) }); return;
    }
    g.strokeStyle = mix(k.tint, M.shell, .3); g.lineWidth = 40; g.beginPath(); g.roundRect(80, 80, 840, 840, 50); g.stroke();
  },
  over(g, s, pal, v, now) {
    const T = g.carve, won = !s.rocks.length;
    for (const w of v.wave || []) { const u = (now - w.t0) / 900; if (u < 0 || u >= 1) continue; const r = min(w.r * (.25 + .9 * sqrt(u)), w.x - 4, 996 - w.x, w.y - 4, 996 - w.y); if (T) g.solid('stars ripple', { x: w.x, y: w.y, s: r * 2, z: 3, color: mix(M.shell, FIRE, .45), glow: w.k * (1 - u) ** 1.5 }); else fade(g, (1 - u) * .5 * min(1, w.k), () => ring(g, w.x, w.y, r, 4, M.shell)); }
    for (const b of bits(v, now)) { const p = flown(b, now); if (T) g.solid('bricks shard', { x: p.x, y: p.y, s: p.s * 1.25, z: p.z * 1.4 + 20, color: b.c, turn: p.a, tilt: b.a + p.a * 1.7, glow: b.hot * exp(-(now - b.t0) / 190) }); else { const q = p.s * .55; poly(g, [0, 1, 2].map(i => [p.x + cos(p.a + i * 2.1) * q, p.y - p.z * .3 + sin(p.a + i * 2.1) * q]), b.c); } }
    for (const u of v.up || []) { const t = (now - u.t0) / 700; if (t < 0 || t > 1) continue; const [X, Y] = SKY[s.k].at[u.i], q = ss(0, 1, t), x = lerp(u.x, X, q), y = lerp(u.y, Y, q) - 60 * sin(Math.PI * q) * .4; if (T) g.solid('stars halo', { x, y, s: 74 - 20 * t, z: 30 + 60 * sin(Math.PI * q), color: GLOW, glow: 40 + u.i }); else star2(g, x, y, 15, GLOW); }
    if (won) return; if (!v.calm) for (const w of v.trail || []) { const u = (now - w.t0) / 1500; if (u >= 1) continue; if (T) g.solid('stars ripple', { x: w.x, y: w.y, s: 22 + 104 * sqrt(u), z: 2, color: mix(M.shell, M.lapis, .35), glow: .40 * w.k * (1 - u) ** 1.5 }); else if (fine(g, 20, 5)) fade(g, .3 * w.k * (1 - u), () => ring(g, w.x, w.y, 13 + 40 * sqrt(u), 2.5, M.shell)); }
    for (const q of s.bolts) { const a = atan2(q[3], q[2]); if (T) { g.solid('stars bolt', { x: q[0], y: q[1], s: 76, z: 34, turn: -a - Math.PI / 2, color: GLOW, glow: 1 }); g.solid('pool', { x: q[0], y: q[1], s: 74, z: 4, glow: 0 }); } else { line(g, [[q[0] - cos(a) * 30, q[1] - sin(a) * 30], [q[0], q[1]]], 5, FIRE); disc(g, q[0], q[1], BALL, GLOW); } }
    if (!alive(s)) return; const { x, y } = s, u = clamp((now - (v.came ?? -1e9)) / 420), r = BOAT * 2.1 * (.4 + .6 * ss(0, 1, u)), n = nose(s), side = v.calm ? 0 : clamp(wrap(s.a - (v.turned ?? s.a)) * 2, -.35, .35); v.turned = s.a;
    if (!s.go && g.px > .3) for (let i = 0; i < 4; i++) { const d = 60 + i * 30, X = x + cos(s.a) * d, Y = y + sin(s.a) * d; if (T) { g.at(14, 5); g.glow = 1 - i * .2; disc(g, X, Y, 6 - i * .8, M.gold); g.glow = 0; g.at(); } else disc(g, X, Y, 7 - i, mix(M.gold, NIGHT, i * .2)); }      // it waits, and points
    if (!T) { boat2(g, x, y, s.a, r, HULL); if (s.sh) fade(g, .25 + .5 * ss(0, 700, s.sh), () => ring(g, x, y, DOME, 4, M.shell)); return; }
    const fl = 1 + 1.1 * exp(-(now - (v.slung ?? -1e9)) / 90); g.solid('stars boat', { x, y, s: r * 2, z: 16, turn: n, tilt: side * .5, color: HULL, rim: M.gold }); g.solid('pool', { x: x - cos(s.a) * 4, y: y - sin(s.a) * 4, s: 250 + 26 * fl, z: 6, glow: 0 }); g.solid('flame', { x: x - cos(s.a) * 5, y: y - sin(s.a) * 5 + 4, s: 38 + 7 * fl, z: 24, color: FIRE });
    if (s.sh) g.solid('stars dome', { x, y, s: DOME * 2 * (.6 + .4 * ss(0, 1, u)), z: 2, color: mix(M.shell, M.turquoise, .35), glow: (s.sh < 700 && !v.calm ? .35 + .65 * (.5 + .5 * sin(s.sh / 45)) : 1) * (.7 + 1.2 * exp(-(now - (v.warded ?? -1e9)) / 160)) });
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, key = a.type === 'key' ? a.key : '', stale = s.go && v.tk === undefined;      // stale: saved in the middle of it, and opened again
    const begin = () => { if (stale) rest(s); if (!s.go || stale) this.wake(s, ctx); v.tk = ctx.now; };
    if (a.step) return this.whole(s, a, ctx);
    if (a.type === 'press') { if ((!s.go || stale) && a.slot) return false; begin(); s.tap = a.x >= 0 && a.x <= 1000 && a.y >= 0 && a.y <= 1000 ? [round(a.x), round(a.y), 0, 340] : [round(s.x + cos(s.a) * 60), round(s.y + sin(s.a) * 60), 0, 260]; return true; }      // while it waits, a finger on a rock is a finger like any other: held, it goes in there
    if (a.type === 'drag') { if (a.phase === 'end') { v.led = null; return false; } if (a.x == null) return false; v.led = [a.x, a.y]; if (a.phase === 'move' && s.go && !stale) return false; begin(); return true; }
    if (['left', 'right', 'up', 'down', 'space', 'enter'].includes(key)) { if (s.go && !stale) return false; begin(); if (key === 'left' || key === 'right') s.a = wrap(s.a + (key === 'left' ? -.12 : .12)); return true; }
    if (a.type !== 'tap' || a.x == null) return false; const i = a.slot ? +a.slot.slice(1) : 0; begin(); s.tap = [round(a.x), round(a.y), i, 700]; return true;      // a tap on a rock: the bow goes round, and it slings at that one
  },
  wake(s, ctx) { s.go = 1; s.t = 0; s.sh = max(s.sh, s.c ? 900 : 1300); ctx.v.lit = lit(s); ctx.v.trail = []; ctx.v.tk = ctx.now; ctx.sound('slide'); },
  /** At once, until the next rock breaks or a boat is lost: how it plays itself. */
  whole(s, a, ctx) {
    const see = witness(ctx), only = a.slot ? +a.slot.slice(1) : 0, eyes = { ...see, split(...q) { see.split(...q); done = true; }, wreck(...q) { see.wreck(...q); done = true; } }; let h = STILL, done = false, more = 90; s.go = 1;      // more: until the pieces have drifted apart
    for (let k = 0; k < 650 && !over(s) && (!done || more--); k++) { if (k % 6 === 0) h = pilot(s, only); one(s, h, eyes); } rest(s); tidy(s); return true;
  },
  tick(s, dt, ctx) {
    const v = ctx.v; if (over(s)) return false; if (!s.go) { if (v.tk === undefined || !ctx.hands?.fingers?.length) return false; this.wake(s, ctx); }      // it slept, and the finger is still there
    if (!(abs(ctx.now - (v.tk ?? -1e9)) <= 600)) { rest(s); tidy(s); v.tk = ctx.now; v.led = null; return true; }      // you have been away: it waits for you
    const d = clamp(dt, 0, 100), h = helm(s, v, ctx.hands, ctx.now), see = witness(ctx), n = s.rocks.length * 8 + s.boats; v.tk = ctx.now; s.t += d; if (s.tap && !(ctx.hands?.fingers?.length)) { s.tap[3] -= d; if (s.tap[3] <= 0) s.tap = null; }
    while (s.t >= DT) { s.t -= DT; one(s, h, see); if (over(s)) { rest(s); break; } } s.t = round(s.t * 100) / 100; tidy(s); wake(s, v, ctx.now);
    if (!s.rocks.length) { ctx.sound('clear'); ctx.say?.(SKY[s.k].name + ' stands in the sky.'); } return n !== s.rocks.length * 8 + s.boats;
  },
  status: s => (!s.rocks.length ? 'won' : !s.boats ? 'lost' : null),

  boon(s, id, ctx) {
    const r = s.rocks.find(r => 'r' + r.i === id), v = ctx.v; if (!r) return 'It is dust already.'; v.lit = lit(s); const was = v.lit; s.rocks.splice(s.rocks.indexOf(r), 1); chips(v, ctx.now, r.x, r.y, TINT[r.t], 26, r.i, 1.1, ROCK[r.z] * .7); shine(s, v, ctx.now, r.x, r.y); v.hit = ctx.now; rest(s); const n = lit(s) - was;
    return n < 1 ? 'The rock goes to dust.' : n === 1 ? 'The rock goes to dust, and a star stands in the sky.' : `The rock goes to dust, and ${['', '', 'two', 'three', 'four', 'five', 'six'][n] || 'many'} stars stand in the sky.`;
  },
  /** The rock that hit the last boat. */
  wound(s) { return 'r' + (s.rocks.find(r => r.i === s.last) || s.rocks[0]).i; },
  revive(s, id = this.wound(s), ctx) {
    const r = s.rocks.find(r => 'r' + r.i === id), alone = s.rocks.length === 1; if (r && !alone) this.boon(s, id, ctx); s.boats = s.all - dust(s) > 8 ? 2 : 1; const two = s.boats > 1; s.bolts = []; s.wait = 0; launch(s, null); s.wait = 0; s.sh = GUARD; ctx.v.came = ctx.now; rest(s);
    return alone ? 'One rock is left, and a new boat comes down to it.' : `The rock goes to dust, and ${two ? 'two new boats come' : 'a new boat comes'} down to the water.`;
  },
  stake(s, id) { if (id === 'star') return 'nothing more is asked of you here'; const r = s.rocks.find(r => 'r' + r.i === id); return !r || r.z > 1 ? 'this small rock goes to dust' : 'this rock goes to dust, with all the pieces that are in it'; },

  auto(s) { if (over(s)) return null; const h = pilot(s, 0), r = s.rocks.find(r => r.i === h.i) || s.rocks[0]; return { type: 'tap', step: 1, slot: 'r' + r.i, x: round(r.x), y: round(r.y) }; },
  sign(g, ink) {
    g.fillStyle = ink; g.beginPath(); g.moveTo(110, 440); g.bezierCurveTo(150, 900, 850, 900, 890, 440); g.bezierCurveTo(720, 690, 280, 690, 110, 440); g.fill(); const p = []; for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, q = i % 2 ? 78 : 215; p.push([500 + sin(a) * q, 370 - cos(a) * q]); } poly(g, p, ink); disc(g, 205, 215, 42, ink); disc(g, 800, 190, 32, ink);
  },
};
