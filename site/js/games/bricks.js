// Bricks. A burning ball, a beam that bends towards it, and a wall of glazed bricks with a world in each.
// Time goes in steps of four milliseconds and what is left over is kept, so a slow screen and a fast one see the same flight.
import { M, clamp, lerp, ss, tray, tile, rosette, disc, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const R = 20, WALL = 50, TOP = 112, BAR = 866, THICK = 40, BOW = 13, PIT = 922;      // the ball; the frame; where the wall begins; the upper edge of the bar, how thick it is and how far it bends; where the floor ends
const DT = 4, FLAT = .34, WIDE = 62 * Math.PI / 180;      // one step of time; the least the ball ever climbs or falls; how far aside the end of the bar throws it
const BALLS = 3, FAST = 6.5, KEYS = 1.7, SEG = 36, CAP = 30;      // units a millisecond the bar follows a finger, and a key; the pieces it is carved from
const over = s => !s.balls || !left(s), left = s => { let n = 0; for (const w of s.w) if (w) n++; return n; };

/* ---------- walls: a letter is a glaze, a capital a brick that takes two blows ---------- */
const GLAZE = { a: M.lapis, b: M.turquoise, c: M.shell, d: M.jasper, e: M.malachite, f: M.carnelian };
const WALLS = [
  // low down: few and large
  [0, ['..aa..', '.cccc.', 'dddddd']], [0, ['a.aa.a', 'abccba', 'ad..da']], [0, ['acacac', 'bababa', 'acacac']], [0, ['.dccd.', 'dbaabd', '.dccd.']],
  // a tower of steps, a gate, a frieze, a rosette
  [1, ['...F...', '..ccc..', '.bBbBb.', 'dddDddd']], [1, ['a.a.a.a', 'aCaCaCa', 'aD...Da', 'ad...da']], [1, ['abababa', 'cDcDcDc', 'abababa']], [1, ['..aca..', '.aDdDa.', 'acdFdca', '.aDdDa.', '..aca..']],
  // high up
  [2, ['...FF...', '..CccC..', '.bbBBbb.', 'eEeeeeEe', 'dddDDddd']], [2, ['a.a..a.a', 'aCaCCaCa', 'aaaDDaaa', 'aBD..DBa', 'aaD..Daa']], [2, ['ababbaba', 'CdCddCdC', 'aBaBBaBa', 'cdcddcdc']], [2, ['.aa..aa.', 'aDcaacDa', 'acFcaFca', '.aDccDa.', '..aaaa..']],
];
const SIDE = { 6: 132, 7: 114, 8: 100 }, size = s => (s.m > 4 ? 100 : SIDE[s.n]), left0 = s => 500 - s.n * size(s) / 2;      // there is always a way round the wall, wide enough for the ball
const glaze = (s, i) => GLAZE[WALLS[s.k][1][i / s.n | 0][i % s.n].toLowerCase()];
/** A brick and the four beside it. */
const cross = (s, i) => { const c = i % s.n, r = i / s.n | 0; return [[c, r], [c, r - 1], [c - 1, r], [c + 1, r], [c, r + 1]].filter(([x, y]) => x >= 0 && y >= 0 && x < s.n && y < s.m && s.w[y * s.n + x]).map(([x, y]) => y * s.n + x); };

/* ---------- the flight ---------- */
const pace = s => s.v * (1 + .012 * Math.min(s.c, 42));      // a little faster every time the bar meets it
const reach = (s, x) => clamp(x, WALL + s.wd / 2 + 4, 1000 - WALL - s.wd / 2 - 4);
const brow = (s, x) => BAR + BOW * Math.min(1, ((x - s.p) * 2 / s.wd) ** 2);      // the upper edge of the bar: it is bent, and that is why it throws the ball aside
const aimed = a => { a = clamp(a, -WIDE, WIDE); return Math.abs(a) < .05 ? (a < 0 ? -.05 : .05) : a; };      // straight up and down for ever is no game
function send(s, a) { s.dx = Math.sin(a); s.dy = -Math.cos(a); }
function rest(s) { s.go = 0; s.o = 0; s.t = 0; s.x = s.p; s.y = BAR - R; }
/** What the ball touches, side first and corner last, so that a joint between two bricks throws nobody off. Gives the bricks. */
function strike(s) {
  const C = size(s), gx = (s.x - left0(s)) / C, gy = (s.y - TOP) / C, r = R / C; if (gx < -r || gy < -r || gx > s.n + r || gy > s.m + r) return null;
  const c = Math.floor(gx), q = Math.floor(gy), fx = gx - c, fy = gy - q, at = (c, q) => (c >= 0 && q >= 0 && c < s.n && q < s.m && s.w[q * s.n + c] ? q * s.n + c : -1), out = [];
  const h = fx < r ? -1 : fx > 1 - r ? 1 : 0, w = fy < r ? -1 : fy > 1 - r ? 1 : 0; let k;
  if (h && s.dx * h > 0 && (k = at(c + h, q)) >= 0) { s.dx = -s.dx; out.push(k); }
  if (w && s.dy * w > 0 && (k = at(c, q + w)) >= 0) { s.dy = -s.dy; out.push(k); }
  if (!out.length && h && w && (k = at(c + h, q + w)) >= 0 && at(c + h, q) < 0 && at(c, q + w) < 0) {
    const nx = (h > 0 ? 1 : 0) - fx, ny = (w > 0 ? 1 : 0) - fy, l = Math.hypot(nx, ny), d = (s.dx * nx + s.dy * ny) / (l || 1); if (l < r && d > 0) { s.dx -= 2 * d * nx / l; s.dy -= 2 * d * ny / l; out.push(k); }
  }
  if (!out.length && (k = at(c, q)) >= 0) { s.dy = Math.abs(s.dy); out.push(k); }      // it cannot be in there; if it is, it breaks out
  return out.length ? out : null;
}
/** One step. see: whoever wants to know what happened. bar: is there one? Gives 1 for a brick, 2 for a lost ball, 4 for a ball that is down at the bar. */
function one(s, see, bar) {
  const l = pace(s) * DT; let did = 0, turned = 0; s.x += s.dx * l; s.y += s.dy * l;
  if (s.x < WALL + R && s.dx < 0 || s.x > 1000 - WALL - R && s.dx > 0) { s.dx = -s.dx; turned = 1; see?.side(s); }
  if (s.y < WALL + R && s.dy < 0) { s.dy = -s.dy; turned = 1; see?.side(s); }
  const hit = strike(s);
  if (hit) { did = turned = 1; s.e = 0; for (const i of hit) { s.w[i] = s.w[i] === 2 ? 3 : 0; s.last = i; see?.brick(s, i, !s.w[i]); } }
  if (turned && Math.abs(s.dy) < FLAT) { s.dy = s.dy < 0 ? -FLAT : FLAT; s.dx = Math.sign(s.dx || 1) * Math.sqrt(1 - FLAT * FLAT); }      // it never runs level from side to side
  if (s.dy > 0 && s.y + R >= BAR) {
    if (!bar) return did | 4;
    const d = s.x - s.p; if (s.y < BAR + THICK * .55 && s.y + R >= brow(s, s.x) && Math.abs(d) < s.wd / 2 + R * .8) {      // a bar that comes a moment late still saves it
      let a = aimed(WIDE * d / (s.wd / 2 + R * .4)); s.y = brow(s, s.x) - R; s.c++; s.e++; if (s.e > 2) a = kind(s, a); send(s, a); see?.bar(s); did |= 4;
    } else if (s.y > PIT + 34) { s.balls--; s.c = s.c >> 1; s.e = 0; see?.gone(s); rest(s); return did | 2; }
  }
  return did;
}
/** What would come of a throw at this angle: bricks touched, the first of them, and where it comes down. */
function foresee(s, a, most = 1400) {
  const c = { ...s, w: s.w.slice() }; if (a !== undefined) { send(c, a); c.y = Math.min(c.y, BAR - R - 1); } let n = 0, first = -1, k = 0;
  for (; k < most; k++) { const d = one(c, null, false); if (d & 1) { n++; if (first < 0) first = c.last; } if (d & 4 || !left(c)) break; }
  return { n, first, x: c.x, k, won: !left(c) };
}
/** When the ball has come back three times with nothing done, the wall calls it: the throw bends a little to where a brick is, and a little more each time. */
function kind(s, a) { const far = Math.min(.5, .1 + .08 * (s.e - 3)); for (let k = 0; k <= 8; k++) for (const g of k ? [-1, 1] : [1]) { const b = aimed(a + g * far * k / 8); if (foresee(s, b, 700).n) return b; } return a; }
/** Where the ball on the bar would go by itself: at the nearest bricks. */
function aim(s) { let x = 0, y = 0, n = 0; s.w.forEach((w, i) => { if (w) { x += left0(s) + (i % s.n + .5) * size(s); y += TOP + ((i / s.n | 0) + .5) * size(s); n++; } }); if (!n) return .2; const a = Math.atan2(x / n - s.x, s.y - y / n); return aimed(Math.abs(a) < .14 ? (a < 0 ? -.14 : .14) : a); }
const towards = (s, x, y) => aimed(Math.atan2(x - s.x, Math.max(40, s.y - y)));

/* ---------- looks ---------- */
const BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), BRASS = mix(M.gold, M.shell, .42), strap = c => (c === M.shell || c === M.turquoise ? BRONZE : BRASS), FIRE = mix(M.jasper, M.shell, .45), CLAY = mix(M.jasper, M.bitumen, .42);
const HEART = 105, middle = s => TOP + s.m * size(s) / 2;      // what the wall has been hiding: half as wide as this, and in the middle
const spares = s => s.balls - 1;      // the one in play is not in the frame
const wood = pal => (pal.dark ? mix(M.jasper, M.bitumen, .5) : mix(M.jasper, M.bitumen, .62));
/** A brick goes to pieces: nine lumps that filled it a moment ago, driven away from where the ball struck, and crumbs among them. Its inside is bare clay, and where the fire touched it glows. */
function shatter(v, s, i, ctx) {
  const C = size(s), x = left0(s) + (i % s.n + .5) * C, y = TOP + ((i / s.n | 0) + .5) * C, c = glaze(s, i), L = v.bits ||= []; if (L.length > 130) L.splice(0, 60);
  for (let k = 0; k < 16; k++) {
    const h = q => (Math.sin((i * 7.1 + k * 3.7 + q) * 91.7) * 43758.5 % 1 + 1) % 1, big = k < 9, X = x + (big ? (k % 3 - 1) * C * .31 : (h(1) - .5) * C * .9), Y = y + (big ? ((k / 3 | 0) - 1) * C * .31 : (h(2) - .5) * C * .9), a = Math.atan2(Y - s.y, X - s.x) + (h(3) - .5) * 1.1, f = (big ? .05 : .10) + (big ? .17 : .32) * h(4);
    L.push({ t0: ctx.now, x: X, y: Y, dx: Math.cos(a) * f + s.dx * .12, dy: Math.sin(a) * f + s.dy * .12, up: (big ? .10 : .20) + .34 * h(5), a: h(6) * 6, w: (h(7) - .5) * (big ? .012 : .025), s: C * (big ? .36 + .14 * h(8) : .12 + .12 * h(8)), c: k % 3 === 1 ? CLAY : c, hot: k % 3 === 1 ? 2.4 : .7 });
  }
  v.hit = ctx.now;
}
const LAST = 900, bits = (v, now) => (v.bits || []).filter(b => now - b.t0 >= 0 && now - b.t0 < LAST);
/** Where a piece is after so long: up, down, one small hop, and gone. */
function flown(b, now) { const t = now - b.t0, G = .0022, T = 2 * b.up / G, u = t < T ? t : t - T, up = t < T ? b.up : b.up * .3, z = Math.max(0, up * u - G * u * u / 2), slow = t < T ? t : T + (t - T) * .35; return { x: b.x + b.dx * slow, y: b.y + b.dy * slow, z, a: b.a + b.w * slow, s: b.s * (1 - ss(LAST * .6, LAST, t)) }; }
/** The outline of the bar about its middle. */
function bow(g, s, x, y, h, grow = 0) { const w = s.wd / 2 + grow; g.beginPath(); g.moveTo(x - w, y + BOW - grow); g.quadraticCurveTo(x, y - BOW - grow, x + w, y + BOW - grow); g.lineTo(x + w - 4, y + h + grow); g.quadraticCurveTo(x, y + h - BOW * .4 + grow, x - w + 4, y + h + grow); g.closePath(); }
/** Where the ball is to be seen: on the bar, or as far on as the time that is left over takes it. */
const seen = s => (s.go ? [s.x + s.dx * pace(s) * s.t, s.y + s.dy * pace(s) * s.t] : [s.p + s.o, BAR - R]);

/** What the page hears and sees of a flight. */
const witness = ctx => ({
  side(s) { ctx.sound('tick'); }, bar(s) { ctx.sound('drop'); ctx.v.dip = ctx.now; },
  brick(s, i, broke) { ctx.sound(broke ? 'place' : 'turn'); ctx.v.push = { t0: ctx.now, x: s.x, y: s.y, i }; if (broke) shatter(ctx.v, s, i, ctx); else ctx.v.hit = ctx.now; },
  gone(s) { ctx.sound('no'); ctx.v.fell = { t0: ctx.now, x: s.x, y: s.y }; ctx.v.hit = ctx.now; },
});

export default {
  id: 'bricks', name: 'Bricks', age: 'California, 1976',
  rule: 'Tap to throw the ball, then drag the bar, or use the arrows, to keep it in play. Break every brick before you have lost three balls.',
  boonRule: 'Win inside a brick and it bursts, and takes the four beside it along.',
  keys: ['left', 'right', 'up', 'space', 'enter'], drag: true, noTween: true,

  init(rng, { hard }) {
    const step = hard < .25 ? 0 : hard < .65 ? 1 : 2, all = WALLS.map((w, i) => i).filter(i => WALLS[i][0] === step), k = rng.pick(all), rows = WALLS[k][1], n = rows[0].length, tough = hard < .25 ? 0 : clamp(.35 + hard * .7);
    const w = rows.join('').split('').map(c => (c === '.' ? 0 : c < 'a' ? 2 : 1)), m = rows.length;
    for (let r = 0; r < m; r++) for (let c = 0; c < n / 2; c++) { const i = r * n + c, j = r * n + n - 1 - c; if (w[i] === 2 ? !(rng.f() < tough) : w[i] && hard > .65 && rng.f() < hard - .55) w[i] = 3 - w[i]; w[j] = w[i] && w[i]; }      // both halves alike
    const s = { k, n, m, w, balls: BALLS, x: 500, y: BAR - R, dx: 0, dy: -1, v: Math.round(lerp(450, 790, hard)) / 1000, c: 0, e: 0, t: 0, go: 0, o: 0, p: 500, to: 500, q: FAST, wd: 2 * CAP + SEG * Math.round(lerp(6, 2.6, hard)), last: -1 };
    s.p = s.to = s.x = reach(s, 500 + rng.range(-90, 90)); return s;
  },
  near(rng, o) {
    const s = this.init(rng, o), i = rng.pick(s.w.map((w, i) => i).filter(i => s.w[i] && cross(s, i).length > 2)), keep = cross(s, i); s.w = s.w.map((w, j) => (keep.includes(j) ? w : 0)); s.c = 12; return { s, home: 'b' + i };
  },

  live: (s, v, now) => (s.go && now - (v.tk ?? -1e9) < 90) || Math.abs(s.to - s.p) > .4 || now - (v.hit ?? -1e9) < LAST + 60 || now - (v.dip ?? -1e9) < 200,
  slots(s) {
    const C = size(s), x0 = left0(s), out = [];
    for (let i = 0; i < s.w.length; i++) if (s.w[i]) out.push({ id: 'b' + i, x: x0 + (i % s.n) * C + 2, y: TOP + (i / s.n | 0) * C + 2, s: C - 4, tint: glaze(s, i), enter: 'none', label: s.w[i] === 1 ? 'a brick' : s.w[i] === 2 ? 'a hard brick' : 'a cracked brick', i, h: s.w[i] });
    if (!out.length) { const q = HEART * 2; out.push({ id: 'heart', x: 500 - q / 2, y: middle(s) - q / 2, s: q, tint: M.gold, label: 'a board behind the wall', heart: 1 }); }
    return out;
  },
  relief: { inset: .78 },
  /** A blow goes through the wall: the bricks near it give way for a moment. */
  slot3(THREE, k, m, s, v, now) {
    const X = place(THREE, m, raised(v, k.id) * k.s / 1000), p = v.push, t = p ? now - p.t0 : -1; if (!(t >= 0 && t < 320) || v.calm) return X;
    const x = m[0] * 500 + m[4] - p.x, y = m[3] * 500 + m[5] - p.y, d = Math.hypot(x, y) || 1, q = (k.i === p.i ? 9 : 5 * Math.max(0, 1 - d / 330)) * Math.exp(-t / 80) * Math.cos(t / 26); X.elements[12] += x / d * q / 1000; X.elements[13] -= y / d * q / 1000; return X;
  },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const floor = mix(pal.bg, M.bitumen, .45); g.fillStyle = floor; rr(g, WALL - 8, WALL - 8, 916, PIT - WALL + 8, 10); g.fill(); g.fillStyle = M.bitumen; g.fillRect(WALL - 8, PIT, 916, 1000 - WALL - PIT + 4);
    if (fine(g, 30, 5)) { const c = mix(floor, pal.tint, .16); for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) disc(g, 500 + (x - 4) * 104, 122 + y * 120, 5, c); }
    if (fine(g, 40, 3)) for (let i = 0; i < BALLS - 1; i++) { const x = 500 + (i - (BALLS - 2) / 2) * 58, on = i < spares(s); disc(g, x, 24, 19, on ? mix(FIRE, M.bitumen, .5) : mix(pal.bg, M.shell, .22)); disc(g, x, 24, 14, on ? FIRE : pal.bg); }
    this.bar(g, s, pal, v, now);
  },
  bar(g, s, pal, v, now) {
    const y = BAR + this.sag(v, now), c = wood(pal), x = s.p; g.fillStyle = BRONZE; bow(g, s, x, y, THICK, 4); g.fill(); g.fillStyle = c; bow(g, s, x, y, THICK); g.fill(); if (!fine(g, THICK, 8)) return;
    for (const q of [-1, 1]) { g.fillStyle = M.gold; rr(g, x + q * (s.wd / 2 - 15) - 9, y + 5, 18, THICK - 4, 7); g.fill(); }
    const n = Math.round((s.wd - 2 * CAP) / SEG); for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * SEG; poly(g, [[X, y + 8], [X + 11, y + 22], [X, y + 36], [X - 11, y + 22]].map(([a, b]) => [a, b + BOW * ((a - x) * 2 / s.wd) ** 2 * .7]), mix(c, M.shell, .55)); }
  },
  /** The bar gives a little when the ball lands on it. */
  sag: (v, now) => { const t = now - (v.dip ?? -1e9); return t >= 0 && t < 200 && !v.calm ? 9 * Math.exp(-t / 45) * Math.cos(t / 24) : 0; },
  base3(g, s, pal, v, now) {
    const floor = mix(pal.bg, M.bitumen, .4); g.fillStyle = floor; g.at(-60, 50); g.fillRect(0, 0, 1000, PIT); g.fillStyle = M.bitumen; g.at(-120, 20); g.fillRect(0, PIT - 10, 1000, 80); g.at();
    g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    for (let i = 0; i < BALLS - 1; i++) { const x = 500 + (i - (BALLS - 2) / 2) * 62; g.solid('bricks cup', { x, y: 25, s: 38, z: 18, color: BRONZE }); if (i < spares(s)) g.solid('bricks ball', { x, y: 25, s: 32, z: 20, turn: i * 2, color: FIRE, glow: .8 }); }
    const y = BAR + this.sag(v, now), n = Math.round((s.wd - 2 * CAP) / SEG), wd = wood(pal), put = (name, d, o) => { const u = d * 2 / s.wd; g.solid(name, { x: s.p + d, y: y + THICK / 2 + BOW * u * u, s: SEG, z: -8, color: wd, rim: M.gold, turn: -Math.atan(BOW * 4 * u / s.wd), ...o }); };
    for (let i = 0; i < n; i++) put('bricks beam', (i - (n - 1) / 2) * SEG); for (const q of [-1, 1]) put('bricks cap', q * (s.wd - CAP) / 2, q < 0 ? { turn: Math.PI + Math.atan(BOW * 4 / s.wd) } : {});
  },
  cell(g, s, k, pal) {
    if (k.heart && g.carve) { g.solid('bricks hard', { z: -50, kz: .32, color: M.lapis, rim: M.gold, glow: .15 }); g.top = 100; g.brim = 112; return; }
    if (g.carve) { const c = k.h === 3 ? mix(k.tint, M.bitumen, .22) : k.tint, hard = k.h > 1; g.solid(k.h === 3 ? 'bricks cracked' : hard ? 'bricks hard' : 'bricks brick', { z: -8, color: c, rim: hard ? strap(k.tint) : mix(k.tint, k.tint === M.shell ? M.jasper : M.shell, .5) }); g.top = 470; g.brim = 500; return; }
    tile(g, 0, 0, 1000, 1000, k.tint, k.i, 70);
  },
  face(g, s, k, pal) {
    if (g.carve) { if (!k.heart) g.solid('bricks spark', { z: 60, s: 60, color: k.tint }); return; }      // deep inside, for nobody to see: what has a face goes to dust in its colour
    if (k.heart) { g.fillStyle = M.lapis; g.beginPath(); g.roundRect(0, 0, 1000, 1000, 70); g.rect(170, 170, 660, 660); g.fill('evenodd'); g.strokeStyle = M.gold; g.lineWidth = 34; g.strokeRect(162, 162, 676, 676); if (fine(g, 1000, 40)) for (const [x, y] of [[85, 85], [915, 85], [85, 915], [915, 915]]) rosette(g, x, y, 70, M.gold, M.lapis); return; } const c = k.h === 3 ? mix(k.tint, M.bitumen, .3) : k.tint, edge = mix(k.tint, k.tint === M.shell ? M.jasper : M.shell, .5);
    fade(g, .5, () => { g.fillStyle = c; g.fillRect(100, 100, 800, 800); });
    g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, 1000, 1000, 70); g.rect(120, 120, 760, 760); g.fill('evenodd');
    if (fine(g, 1000, 22)) { g.strokeStyle = k.h > 1 ? strap(k.tint) : edge; g.lineWidth = k.h > 1 ? 46 : 26; g.strokeRect(108, 108, 784, 784); }
    if (k.h > 1 && fine(g, 1000, 16)) for (const [x, y] of [[108, 108], [892, 108], [108, 892], [892, 892]]) disc(g, x, y, 84, strap(k.tint));
    if (k.h === 3) { line(g, [[0, 330], [260, 420], [420, 300], [610, 560], [800, 500], [1000, 700]], 34, M.bitumen); line(g, [[420, 300], [470, 0]], 28, M.bitumen); line(g, [[610, 560], [520, 1000]], 28, M.bitumen); }
  },
  over(g, s, pal, v, now) {
    const [x, y] = seen(s), fell = v.fell && now - v.fell.t0 >= 0 && now - v.fell.t0 < 500 && !v.calm ? v.fell : null, none = !s.balls || (fell && !s.go);      // the next ball is not there before the last one has gone
    for (const b of bits(v, now)) { const p = flown(b, now); if (g.carve) g.solid('bricks shard', { x: p.x, y: p.y, s: p.s, z: p.z * 1.4 + 8, color: b.c, turn: p.a, tilt: b.a + p.a * 1.7, glow: b.hot * Math.exp(-(now - b.t0) / 150) }); else { const q = p.s * .5, a = p.a; poly(g, [0, 1, 2, 3].map(i => [p.x + Math.cos(a + i * 1.6) * q * (i % 2 ? .6 : 1), p.y - p.z * .3 + Math.sin(a + i * 1.6) * q * (i % 2 ? .6 : 1)]), b.c); } }
    if (!s.go && !over(s) && g.px > .3 && !fell) {      // it waits: this is the way it would go
      const a = aim(s); for (let i = 0; i < 4; i++) { const d = 46 + i * 34, X = x + Math.sin(a) * d, Y = y - Math.cos(a) * d; if (g.carve) { g.at(26, 5); g.glow = 1.1 - i * .2; disc(g, X, Y, 6.5 - i * .8, M.gold); g.glow = 0; g.at(); } else disc(g, X, Y, 7 - i, mix(M.gold, pal.bg, i * .18)); }
    }
    const tail = v.tail || [], hot = s.go && now - (v.tk ?? -1e9) < 90 && !v.calm;
    if (g.carve) {
      if (hot) tail.forEach(([X, Y], i) => { const q = (i + 1) / tail.length; g.solid('bricks spark', { x: X, y: Y, s: 38 * q, z: 12 + 14 * (1 - q), color: FIRE, glow: .3 + 1.5 * q * q }); });
      if (!none) { g.solid('bricks ball', { x, y, s: 2 * R, z: 4, turn: x * .012, color: FIRE, glow: 1.5 }); g.solid('flame', { x, y: y + 4, s: 74, z: 22, color: FIRE }); g.solid('pool', { x, y, s: 190, z: 6, glow: 0 }); }
      if (fell) { const t = (now - fell.t0) / 500; g.solid('bricks ball', { x: fell.x, y: Math.min(940, fell.y + 6), s: 2 * R * (1 - t * .4), z: -90 * t, color: FIRE, glow: 1.5 * (1 - t) }); }
      return;
    }
    if (hot && fine(g, R, 5)) tail.forEach(([X, Y], i) => { const q = (i + 1) / tail.length; fade(g, .5 * q, () => disc(g, X, Y, R * q * .9, M.jasper)); });
    if (!none) { if (fine(g, R, 5)) { fade(g, .10, () => disc(g, x, y, R * 3.6, M.gold)); fade(g, .16, () => disc(g, x, y, R * 2.2, M.gold)); } disc(g, x, y, R, M.jasper); disc(g, x, y, R * .72, mix(M.gold, M.shell, .3)); if (fine(g, R, 6)) disc(g, x - R * .15, y - R * .2, R * .36, M.shell); }
    if (fell) { const t = (now - fell.t0) / 500; fade(g, 1 - t, () => disc(g, fell.x, Math.min(944, fell.y), R * (1 - t * .6), M.jasper)); }
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, stale = s.go && v.tk === undefined, key = a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '', was = s.to;      // stale: saved in the middle of a flight, and opened again
    const toss = to => { if (stale) rest(s); s.o = 0; s.x = s.p; s.y = BAR - R; send(s, to); s.go = 1; s.t = 0; v.tk = ctx.now; v.tail = []; v.fell = null; ctx.sound('slide'); return true; };
    if (a.step) return this.whole(s, a, ctx);
    if (key === 'left' || key === 'right') { const d = key === 'left' ? -1 : 1, from = (s.to - s.p) * d < 0 ? s.p : s.to, to = reach(s, clamp(from + d * (a.type === 'swipe' ? 260 : 128), s.p - 300, s.p + 300)); if (stale) rest(s); v.to = null; if (to === was) return stale; s.to = to; s.q = KEYS; return true; }
    if (key === 'space' || key === 'up' || key === 'enter') return s.go && !stale ? false : toss(aim(stale ? { ...s, x: s.p, y: BAR - R } : s));
    if (a.type === 'drag') {
      if (a.phase === 'end') v.to = null; if (a.phase === 'start' || a.x == null) return false; const to = reach(s, 500 + (a.x - 500) * 1.08);
      if (a.phase === 'move' && s.go && !stale) { v.to = to; return false; }      // while the ball flies the bar is led by the clock: see tick
      if (stale) rest(s); if (Math.abs(to - was) < 1) return stale; s.to = to; s.q = FAST; return true;
    }
    if (a.type !== 'tap' || a.x == null) return false;
    if (!s.go || stale) return toss(a.y < BAR - 90 ? towards({ x: s.p, y: BAR - R }, a.x, a.y) : aim({ ...s, x: s.p, y: BAR - R }));
    const to = reach(s, a.x); if (Math.abs(to - was) < 1) return false; v.to = null; s.to = to; s.q = FAST / 2; return true;
  },
  /** One whole flight at once, up from the bar and back into it: how it plays itself. */
  whole(s, a, ctx) {
    if (!s.go) { s.x = s.p; s.y = BAR - R - 1; send(s, aimed(a.a ?? aim(s))); s.go = 1; } const see = witness(ctx); let k = 0; while (left(s) && k++ < 5000 && !(one(s, see, false) & 4));
    s.p = s.to = reach(s, s.x); s.c++; rest(s); return true;
  },
  tick(s, dt, ctx) {
    const v = ctx.v; if (s.go && ctx.now - (v.tk ?? -1e9) > 600) { rest(s); v.to = null; v.tail = []; return true; }      // you have been away: it waits on the bar
    if (over(s)) return false; if (v.to != null) { s.to = v.to; s.q = FAST; }
    const see = witness(ctx); let did = 0; v.tk = ctx.now; s.t += Math.min(dt, 100);
    while (s.t >= DT) { s.t -= DT; s.p += clamp(s.to - s.p, -s.q * DT, s.q * DT); if (s.go) did |= one(s, see, true); if (over(s)) break; }
    if (!s.go) { s.x = s.p; s.t = 0; } else { const l = v.tail ||= []; l.push([s.x, s.y]); if (l.length > 10) l.shift(); }
    if (did & 1 && over(s)) ctx.sound('clear'); return !!(did & 3);
  },
  status: s => (!left(s) ? 'won' : !s.balls ? 'lost' : null),

  boon(s, id, ctx) {
    const i = +id.slice(1), all = s.w[i] ? cross(s, i) : [], n = all.length - 1; for (const j of all) { s.w[j] = 0; shatter(ctx.v, s, j, ctx); } rest(s); s.e = 0; ctx.v.push = null;
    return n < 0 ? 'The brick is gone already.' : !n ? 'The brick bursts.' : `The brick bursts and takes ${n === 1 ? 'its neighbour' : ['', '', 'two', 'three', 'four'][n] + ' neighbours'} along.`;
  },
  /** The last brick it came from. If that is gone, the one nearest to where the ball went down. */
  wound(s) { if (s.w[s.last]) return 'b' + s.last; let at = 0, best = 1e9; s.w.forEach((w, i) => { const d = Math.abs(left0(s) + (i % s.n + .5) * size(s) - s.x) - (i / s.n | 0) * 90; if (w && d < best) { best = d; at = i; } }); return 'b' + at; },
  revive(s, id = this.wound(s), ctx) {
    const i = +id.slice(1), alone = left(s) === 1; if (!alone && s.w[i]) { s.w[i] = 0; shatter(ctx.v, s, i, ctx); } const whole = s.w.includes(3); if (whole) s.w = s.w.map(w => (w === 3 ? 2 : w)); s.balls = BALLS; s.c = 0; s.e = 0; rest(s);      // the last one you break yourself, and what was mended is mended on both sides
    return alone ? 'You have three balls to break this one.' : `The brick bursts, ${whole ? 'the cracks in the others close, ' : ''}and you have three balls again.`;
  },
  stake(s, id) { if (id === 'heart') return 'nothing more is asked of you here'; const n = cross(s, +id.slice(1)).length - 1; return n < 1 ? 'this brick bursts' : n === 1 ? 'this brick bursts and takes its neighbour along' : `this brick bursts and takes its ${['', '', 'two', 'three', 'four'][n]} neighbours along`; },

  auto(s) {
    if (over(s)) return null; if (s.go) { const f = foresee(s); return { type: 'tap', x: f.x, y: BAR + THICK / 2, step: 1 }; }
    let best = null, top = -1; for (let k = -11; k <= 11; k++) { const a = aimed(k * .09 + .013 * (s.c % 7)), f = foresee(s, a, 900), w = f.won ? 99 : f.n - Math.abs(k) * .01; if (w > top) { top = w; best = { a, f }; } }
    const i = best.f.first, C = size(s); return { type: 'tap', step: 1, a: best.a, ...(i < 0 ? { x: 500 + Math.sin(best.a) * 300, y: 400 } : { slot: 'b' + i, x: left0(s) + (i % s.n + .5) * C, y: TOP + ((i / s.n | 0) + .5) * C }) };
  },
  sign(g, ink) { g.fillStyle = ink; for (const [x, y, w] of [[140, 190, 220], [390, 190, 220], [640, 190, 220], [140, 360, 95], [265, 360, 220], [765, 360, 95]]) { rr(g, x, y, w, 140, 20); g.fill(); } disc(g, 620, 590, 82, ink); rr(g, 250, 770, 500, 100, 50); g.fill(); },
};
