// Pinball. A ball of bronze with a fire in it, two paws that strike, and twelve boards to light on the way.
// Time goes in steps of one millisecond, in which the ball goes three units at most and is eighteen thick: so it is never in anything, and never through it.
import { M, B, clamp, lerp, ss, easeOut, mix, shade, tray, fine, fade, disc, ring, line, poly, rr, rosette } from '../lib.js';
import { place, raised } from '../stage/place.js';

/* ---------- the table, the left half: the right one is its picture in a mirror, but for the way in ---------- */
export const BR = 18, WALL = 96, EDGE = 44, HIGH = 40, BOW = 200;      // the ball; the inner walls, the outer walls, the top, and how round its corners are
export const PIVOT = [344, 858], REACH = 132, ROOT = 15, TIP = 10, DOWN = [29, 26, 32].map(a => a * Math.PI / 180), LIFT = -27 * Math.PI / 180;      // a paw: where it turns, how long, how thick at either end, how it hangs, how far it goes up
export const GUIDES = [[344, 104, 344, 180, 6], [448, 104, 448, 180, 6], [552, 104, 552, 180, 6], [656, 104, 656, 180, 6]];      // between the lanes at the top
export const RAIL = [[146, 654], [146, 750], [334, 842]], LEDGE = [[96, 512], [122, 532], [96, 548]], SLING = [[218, 622], [218, 724], [318, 768]], DRUM = 50, POST = [500, 922, 13];
export const DRUMS = [[356, 330], [644, 330], [500, 446]], BRICK = [96, 92], BRICKS = [[96, 322], [96, 418], [812, 322], [812, 418]], LAMPS = [[354, 96], [454, 96], [554, 96]], SIDES = [[100, 540], [808, 540]], GATE = [909, 262, 956, 236], LANE = [935, 884];
const IDS = ['l1', 'l2', 'l3', 'b1', 'b2', 'b3', 't1', 't2', 't3', 't4', 'f1', 'f2'], N = 12, BALLS = 3, DT = 1, { hypot, sqrt, sin, cos, abs, min, max, PI } = Math, TAU = PI * 2;
/** Which two are lit along with it. */
const NEXT = [[1, 2], [0, 2], [1, 0], [4, 5], [3, 5], [3, 4], [7, 10], [6, 10], [9, 11], [8, 11], [7, 6], [9, 8]];
const mirror = ([a, b, c, d, ...r]) => [1000 - a, b, 1000 - c, d, ...r];

/** What stands still: [ax, ay, bx, by, thickness, what]. what: 0 stone, 1 a sling, 2 the gate, 3 and 4 the outlanes when they are shut. */
const FIXED = (() => {
  const l = [[91, 262, 91, 1000, 5, 0], [146, 654, 146, 750, 5, 0], [146, 750, 334, 842, 5, 0], [91, 509, 119, 532, 4, 0], [119, 532, 91, 548, 4, 0], [218, 622, 218, 724, 6, 0], [218, 724, 318, 768, 6, 0], [218, 622, 318, 768, 6, 1], [EDGE, 236, 91, 262, 5, 0]], o = [...GUIDES.map(g => [...g, 0]), ...l, ...l.slice(0, 8).map(mirror), [956, 240, 956, 1000, 0, 0], [EDGE, 240, EDGE, 260, 0, 0], [240, HIGH, 760, HIGH, 0, 0], [...GATE, 5, 2], [91, 626, 146, 654, 5, 3], [909, 626, 854, 654, 5, 4]];
  return o.map(w => { const dx = w[2] - w[0], dy = w[3] - w[1], r = w[4] + BR; return [...w, dx, dy, dx * dx + dy * dy || 1, min(w[0], w[2]) - r, max(w[0], w[2]) + r, min(w[1], w[3]) - r, max(w[1], w[3]) + r]; });
})();

/** Which of them can be touched from which height. */
const BAND = Array.from({ length: 27 }, (_, i) => FIXED.filter(w => w[11] <= i * 40 + 40 && w[12] >= i * 40));

/** The ball on its way, in plain numbers, so that a hundred of its futures can be looked at between two frames. */
class Run {
  constructor() { this.on = new Uint8Array(N); this.q = new Float64Array(2); this.w = new Float64Array(2); this.held = new Uint8Array(2); this.touch = 0; }
  take(s) { this.x = s.x; this.y = s.y; this.u = s.u; this.v = s.v; this.r = s.r; this.g = s.g; this.k = s.k; this.in = s.in; this.shut0 = s.shut[0]; this.shut1 = s.shut[1]; this.idle = s.idle; this.slow = s.slow; this.age = s.age; for (let i = 0; i < N; i++) this.on[i] = s.on[i]; for (let i = 0; i < 2; i++) { this.q[i] = s.f[i * 2]; this.w[i] = s.f[i * 2 + 1]; this.held[i] = 0; } this.force = sqrt(s.g / .00076); return this; }
  give(s) { s.x = this.x; s.y = this.y; s.u = this.u; s.v = this.v; s.r = this.r; s.in = this.in; s.idle = this.idle; s.slow = this.slow; s.age = this.age; for (let i = 0; i < N; i++) s.on[i] = this.on[i]; for (let i = 0; i < 2; i++) { s.f[i * 2] = this.q[i]; s.f[i * 2 + 1] = this.w[i]; } }
  /** Something is touched: thrown back, less of it the harder it was, and turned by the rubbing. kick: what the thing adds of its own. Returns how hard it was. */
  meet(nx, ny, deep, su, sv, e, kick) {
    this.x += nx * deep; this.y += ny * deep; const du = this.u - su, dv = this.v - sv, n = du * nx + dv * ny; if (n >= 0 && !kick) return 0; const hit = max(0, -n);
    const back = hit < .035 ? 0 : e * min(1, (hit - .035) / .12) / (1 + hit * .28), j = max(hit * (1 + back), kick ? hit + kick : 0); this.u += nx * j; this.v += ny * j;
    const tx = -ny, ty = nx, slip = du * tx + dv * ty - this.r, most = .32 * hit * (1 + back), f = clamp(-slip * 2 / 7, -most, most); this.u += tx * f; this.v += ty * f; this.r -= f * 2.5; return hit;
  }
  /** One millisecond. see: whoever wants to know what was hit. False: the ball is gone. */
  step(d0, d1, see) {
    const q = this.q, w = this.w, held = this.held, F = this.force; held[0] = d0; held[1] = d1;
    for (let i = 0; i < 2; i++) { const top = .0155 * F, to = held[i] ? top : -top * .62; w[i] += clamp(to - w[i], -.0024 * F, .0024 * F); q[i] += w[i]; if (q[i] >= 1) { if (w[i] > 0) w[i] = 0; q[i] = 1; } else if (q[i] <= 0) { if (w[i] < 0) w[i] = 0; q[i] = 0; } }
    this.v += this.g; const drag = 1 - .00007; this.u *= drag; this.v *= drag; this.r *= .9995; this.x += this.u; this.y += this.v; this.age++; this.idle++; const tired = this.idle < 9000 ? 1 : max(0, 1 - (this.idle - 9000) / 5000);
    for (let pass = 0; pass < 2; pass++) {
      const x = this.x, y = this.y; let any = false;
      const walls = BAND[clamp(y / 40 | 0, 0, 26)]; for (let i = 0; i < walls.length; i++) {
        const l = walls[i]; if (x < l[9] || x > l[10] || y < l[11] || y > l[12]) continue; const what = l[5]; if (what > 1 && (what === 2 ? !this.in : what === 3 ? !this.shut0 : !this.shut1)) continue;
        const t = clamp(((this.x - l[0]) * l[6] + (this.y - l[1]) * l[7]) / l[8]), dx = this.x - l[0] - l[6] * t, dy = this.y - l[1] - l[7] * t, d = hypot(dx, dy), r = l[4] + BR; if (d >= r || d < 1e-9) continue; any = true;
        const side = l[0] < 500 ? 0 : 1, hard = -(this.u * dx + this.v * dy) / d, kick = what === 1 && t > .06 && t < .94 && (side ? dx < 0 : dx > 0) && dy < 0 && hard > .16 ? .62 * F * tired : 0, h = this.meet(dx / d, dy / d, r - d, 0, 0, .58, kick); if (see) kick ? see.sling(side, h) : h > .1 && see.stone(h, this.x - dx / d * BR, this.y - dy / d * BR);
      }
      // the round corners at the top
      if (this.y < EDGE + BOW - 4 && (this.x < EDGE + BOW || this.x > 956 - BOW)) { const cx = this.x < 500 ? EDGE + BOW : 956 - BOW, dx = this.x - cx, dy = this.y - 240, d = hypot(dx, dy); if (dy < 0 && d > BOW - BR) { any = true; const h = this.meet(-dx / d, -dy / d, d - BOW + BR, 0, 0, .3, 0); if (see && h > .12) see.stone(h, this.x + dx / d * BR, this.y + dy / d * BR); } }
      for (let i = 0; i < 3; i++) { const c = DRUMS[i], dx = this.x - c[0], dy = this.y - c[1], d = hypot(dx, dy); if (d < DRUM + BR) { any = true; const h = this.meet(dx / d, dy / d, DRUM + BR - d, 0, 0, .5, .78 * F * tired); this.lit(3 + i, see, h, 1); } }
      for (let i = 0; i < 4; i++) { if (this.on[6 + i]) continue; const c = BRICKS[i], px = clamp(this.x, c[0] + 4, c[0] + 88), py = clamp(this.y, c[1] + 4, c[1] + 88), dx = this.x - px, dy = this.y - py, d = hypot(dx, dy); if (d < 4 + BR && d > 1e-9) { any = true; const h = this.meet(dx / d, dy / d, 4 + BR - d, 0, 0, .5, 0); this.lit(6 + i, see, h, 1); } }
      if (!this.k) { const dx = this.x - POST[0], dy = this.y - POST[1], d = hypot(dx, dy); if (d < POST[2] + BR && d > 1e-9) { any = true; this.meet(dx / d, dy / d, POST[2] + BR - d, 0, 0, .4, 0); } }
      if (this.y > 740) for (let i = 0; i < 2; i++) {
        const o = i ? -1 : 1, a = lerp(DOWN[this.k], LIFT, q[i]), c = cos(a) * o, sn = sin(a), px = i ? 1000 - PIVOT[0] : PIVOT[0], rx = this.x - px, ry = this.y - PIVOT[1], t = clamp((rx * c + ry * sn) / REACH), dx = rx - c * REACH * t, dy = ry - sn * REACH * t, d = hypot(dx, dy), r = lerp(ROOT, TIP, t) + BR; if (d >= r || d < 1e-9) continue; any = true;
        const om = w[i] * (LIFT - DOWN[this.k]) * o, ex = this.x - dx / d * BR - px, ey = this.y - dy / d * BR - PIVOT[1], h = this.meet(dx / d, dy / d, r - d, -om * ey, om * ex, .42, 0); if (h > .02 || held[i]) this.idle = 0; this.touch = 1; this.on_ = i; if (see && h > .1) see.paw(i, h);
      }
      if (!any) break;
    }
    // the lamps it only rolls over
    if (this.y < 200) { for (let i = 0; i < 3; i++) if (!this.on[i] && abs(this.y - 142) < 32 && abs(this.x - LAMPS[i][0] - 46) < 42) this.lit(i, see, 0); } else if (this.y > 536 && this.y < 640) for (let i = 0; i < 2; i++) if (!this.on[10 + i] && abs(this.x - SIDES[i][0] - 46) < 50) this.lit(10 + i, see, 0);
    if (!this.in && this.y < 236 - 22 - (this.x < 909 ? 0 : 0)) this.in = 1;
    const m = hypot(this.u, this.v); if (m > 3) { this.u *= 3 / m; this.v *= 3 / m; }
    // a ball that lies where it is of no use to anybody is helped on its way
    if (m > .03 || q[0] > .5 || q[1] > .5 || this.y > 780) this.slow = 0; else if (++this.slow > 700) { this.slow = 0; this.v -= .55 * F; this.u += (this.x < 500 ? .3 : -.3) * F; see?.help(); }
    return this.y < 1000 - BR + 6;
  }
  lit(i, see, h, body) { const was = this.on[i]; if (!was) this.on[i] = 1; if (see && (body || !was)) see.lamp(i, !was, h); if (!was) this.got = (this.got || 0) + 1; }
}
const full = on => { for (let i = 0; i < N; i++) if (!on[i]) return false; return true; }, dark = s => s.on.reduce((n, x) => n + !x, 0);

/** The ball lies before the plunger. */
function wait(s) { s.m = 0; s.p = 0; s.x = LANE[0]; s.y = LANE[1]; s.u = s.v = s.r = 0; s.in = s.age = s.idle = s.slow = 0; }
/** How fast it leaves the plunger, for a pull from 0 to 1: always enough to come in. */
const speed = (s, p) => sqrt(2 * s.g * (LANE[1] - 40)) * lerp(1.16, 2.06, p);
function launch(s) { s.m = 2; s.v = -speed(s, s.p); s.u = 0; s.age = s.idle = 0; s.p = 0; }
/** A ball that goes too soon comes back, once: for so long a small flame burns beside the plunger. */
const safe = s => !s.sv && s.age < (s.k > 1 ? 3900 : 8000);
/** What comes of the ball's leaving: once it is given back, if it went at once; then the next one, if there is one. */
function gone(s, ctx) {
  if (safe(s)) { s.sv = 1; wait(s); ctx?.sound('turn'); return; } s.n--; s.sv = 0; wait(s); ctx?.sound(s.n ? 'drop' : 'no');
}
/* ---------- how it plays itself: it tries every moment to strike, with the real ball, and takes the best ---------- */
const near = r => r.y > 730 && r.v > 0 && r.x > 170 && r.x < 830;
/** The ball flies on until it is near the paws again, or gone. side, after, hold: which paw strikes, when, for how long. Returns the milliseconds. */
function fly(r, side, after, hold, see, most = 5000) {
  let t = 0, up = r.y < 700, still = 0; const was = r.touch; r.touch = 0; r.lost = 0; for (; t < most; t++) { const d = t >= after && t < after + hold; if (!r.step(side !== 1 && d, side !== 0 && d, see)) { r.lost = 1; break; } if (r.y < 700) up = true; else if (up && (side === 2 || t > after + hold) && near(r)) break; else if (r.u * r.u + r.v * r.v < 2e-4) { if (++still > 260 && (side === 2 || t > after + hold)) break; } else still = 0; } r.touch ||= was; return t;
}
const ENOUGH = 36000;      // ms of the ball's time: some thirty of ours
/** The best thing to do from here: [side, after, hold, worth]. */
function plan(s, r = new Run()) {
  let best = [2, 1e9, 0], top = -1e9, first = -1, to = -1, spent = 0; const see = { lamp(i, n) { if (n && first < 0) first = i; }, sling() {}, stone() {}, paw() {}, help() {} }, try1 = (side, after, hold) => { r.take(s); r.got = 0; first = -1; spent += fly(r, side, after, hold, see, 4500); let w = r.got * 10 - r.lost * 30 - hypot(r.x - 500, 0) * .002; if (w > top) { top = w; best = [side, after, hold]; to = first; } };
  try1(2, 1e9, 0); if (s.y < 700) return [...best, top, to];
  // when does it come into the reach of the paws, and when does it leave it, if nobody moves?
  r.take(s); let from = 0, end = 0; while (end < 3500 && r.step(0, 0) && r.y < 935) { end++; if (r.y < 770 || r.x < 316 || r.x > 684) from = end; } from = max(0, from - 60); if (from >= end) from = 0;
  const d = max(14, (end - from) / 17), n = Math.floor((end - from) / d + 1e-6) + 1;      // from coarse to fine, and once enough of the ball's time has been spent, the first good one will do
  for (const step of [8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (step === 8 || i % (step * 2)) { if (spent > ENOUGH && top > 0) return [...best, top, to]; for (let side = 0; side < 2; side++) try1(side, Math.round(from + i * d), 130); }
  return [...best, top, to];
}

/* ---------- looks ---------- */
const BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), BRASS = mix(M.gold, M.shell, .35), FIRE = mix(M.jasper, M.shell, .45), NIGHT = mix(M.lapis, M.bitumen, .62);
const PORPHYRY = mix(M.carnelian, M.bitumen, .56);
const TINT = [M.turquoise, M.rose, M.turquoise, M.carnelian, M.carnelian, M.shell, M.amethyst, M.malachite, M.amethyst, M.malachite, M.rose, M.rose], WHAT = ['lane', 'lane', 'lane', 'drum', 'drum', 'drum', 'brick', 'brick', 'brick', 'brick', 'lamp', 'lamp'], WHERE = ['left ', 'middle ', 'right ', 'left ', 'right ', 'lower ', 'upper left ', 'lower left ', 'upper right ', 'lower right ', 'left ', 'right '];
const AT = [...LAMPS, ...DRUMS.map(([x, y]) => [x - DRUM, y - DRUM]), ...BRICKS, ...SIDES], WIDE = WHAT.map(w => (w === 'drum' ? 2 * DRUM : 92)), TUNE = [7, 9, 11, 2, 4, 5, 0, 1, 0, 1, 6, 6];
export const TALL = { drum: 57.2, brick: 34.6, lamp: 1.2 };      // how high the boards lie
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const angle = (s, i) => lerp(DOWN[s.k], LIFT, s.f[i * 2]);
/** How far a brick has gone down, from 0 to 1; how brightly a lamp burns that has just been hit. */
const sunk = (s, v, now, i) => { if (!s.on[i]) return 0; const h = v.hit?.[i]; return h?.first && !v.calm ? ss(0, 1, (now - h.t0) / 260) : 1; }, flash = (v, now, i) => { const h = v.hit?.[i], t = h ? now - h.t0 : 1e9; return t >= 0 && t < 420 && !v.calm ? (1 - t / 420) ** 2 : 0; };
/** How the ball lies: a turn of the whole, as four numbers, from the way it has rolled. */
const by = (p, q) => [p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1], p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0], p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3], p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]];
function roll(v, dx, dy) { const l = hypot(dx, dy); if (l < 1e-6) return; const h = l / BR / 2, k = sin(h) / l, q = by([-dy * k, dx * k, 0, cos(h)], v.q || [0, 0, 0, 1]), n = hypot(...q); v.q = q.map(x => x / n); }
/** The same as three turns: over (tilt), about the upright axis (turn) and about its own (spin). */
export function turns([x, y, z, w]) { const c = clamp(1 - 2 * (x * x + y * y), -1, 1), tilt = Math.acos(c); return sin(tilt) < 1e-4 ? { turn: 2 * Math.atan2(z, w), tilt, spin: 0 } : { turn: Math.atan2(2 * (x * z + w * y), -2 * (y * z - w * x)), tilt, spin: Math.atan2(2 * (x * z - w * y), 2 * (y * z + w * x)) }; }

/** What the page hears and sees while the ball is on its way. */
const witness = (s, ctx) => {
  const v = ctx.v, hush = (k, w = 60) => { if (ctx.now - (v.heard?.[k] ?? -1e9) < w) return false; (v.heard ||= {})[k] = ctx.now; return true; };
  return {
    lamp(i, first, h) { s.last = i; (v.hit ||= {})[i] = { t0: ctx.now, first }; if (first) { ctx.sound('clear', { k: s.run++ }); } else if (hush(i)) ctx.sound('string', { k: TUNE[i] }); if (i < 6 && i > 2 && !first && hush('d')) ctx.sound('place'); if (i > 9 && first) s.shut[i - 10] = 1; },
    sling(i) { (v.whip ||= {})[i] = ctx.now; if (hush('s')) ctx.sound('place'); }, stone(h, x, y) { if (h > .5) (v.spark ||= []).push({ t0: ctx.now, x, y, h }), v.spark.splice(0, max(0, v.spark.length - 6)); if (h > .22 && hush('w')) ctx.sound('tick'); }, paw(i, h) { if (h > .3 && hush('p')) ctx.sound('turn'); }, help() { ctx.sound('slide'); },
  };
};
/** What is held down: the left paw, the right one. A finger counts for the half on which it landed. */
function held(s, h, dt) {
  let l = s.tap[0] > 0, r = s.tap[1] > 0; if (dt) { s.tap[0] = max(0, s.tap[0] - dt); s.tap[1] = max(0, s.tap[1] - dt); } const k = h?.keys; if (k) { if (k.left || k.z) l = true; if (k.right || k.x) r = true; if (s.m > 1 && (k.space || k.up || k.down || k.enter)) l = r = true; } if (s.m > 1 && h?.fingers) for (const f of h.fingers) f.x0 < 500 ? l = true : r = true; return [l, r];
}
const pulling = h => !!h && (h.fingers?.length > 0 || !!(h.keys?.space || h.keys?.up || h.keys?.down || h.keys?.enter));
const LAB = new Run();

export default {
  id: 'pinball', name: 'Pinball', age: 'United States, 1947',
  rule: 'Hold and let go to send the ball in, then press the left or the right half to strike with that paw. Light all twelve boards before three balls are lost.',
  boonRule: 'Win inside a board and it is lit for good, with two beside it.',
  keys: ['left', 'right', 'z', 'x', 'space', 'up', 'down', 'enter'], press: true, noTween: true, ambient: false,

  init(rng, { hard }) {
    const s = { k: hard < .25 ? 0 : hard < .65 ? 1 : 2, g: Math.round(lerp(.0005, .001, hard) * 1e6) / 1e6, on: Array(N).fill(0), m: 0, p: 0, x: 0, y: 0, u: 0, v: 0, r: 0, in: 0, age: 0, idle: 0, slow: 0, t: 0, f: [0, 0, 0, 0], tap: [0, 0], shut: hard < .15 ? [1, 1] : [0, 0], n: BALLS, sv: 0, last: rng.int(N), side: 2, run: 0 }; for (let i = Math.round(4 * (1 - hard)); i > 0;) { const j = rng.int(N); if (!s.on[j]) { s.on[j] = 1; i--; if (j > 9) s.shut[j - 10] = 1; } } wait(s); return s;
  },
  near(rng, o) { const s = this.init(rng, o), i = rng.int(N); s.on.fill(1); s.on[i] = 0; s.run = N - 1; s.last = i; return { s, home: IDS[i] }; },

  live(s, v, now) {
    if (now - (v.tk ?? -1e9) < 90) return true; if (v.hit) for (const i in v.hit) if (now - v.hit[i].t0 < 460) return true;
    return now - (v.gone?.t0 ?? -1e9) < 520 || now - (v.shot ?? -1e9) < 260 || now - (v.come ?? -1e9) < 420;
  },
  slots(s, pal, v, now) { return IDS.map((id, i) => ({ id, x: AT[i][0], y: AT[i][1], s: WIDE[i], tint: TINT[i], enter: 'none', label: `the ${s.on[i] ? 'lit' : 'dark'} ${WHERE[i]}${WHAT[i]}`, i, dim: s.m > 1 ? .8 : 1 })); },
  relief: { inset: .60, few: true },
  /** A brick that was hit goes down until one can roll over it. */
  slot3(THREE, k, m, s, v, now) { const d = WHAT[k.i] === 'brick' ? sunk(s, v, now, k.i) * (TALL.brick - 2) : 0; return place(THREE, m, (raised(v, k.id) * k.s - d) / 1000); },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now); const bed = mix(NIGHT, pal.bg, .2), rail = BRONZE, frame = mix(pal.bg, M.bitumen, .4);
    tray(g, pal); g.fillStyle = frame; g.fillRect(16, 16, 968, 968); g.fillStyle = bed; g.beginPath(); g.moveTo(EDGE, 1000 - 24); g.lineTo(EDGE, HIGH + BOW); g.arc(EDGE + BOW, HIGH + BOW, BOW, PI, PI * 1.5); g.lineTo(956 - BOW, HIGH); g.arc(956 - BOW, HIGH + BOW, BOW, PI * 1.5, TAU); g.lineTo(956, 976); g.closePath(); g.fill();
    if (fine(g, 60, 4)) { const c = mix(bed, M.shell, .2); ring(g, 500, 620, 92, 4, c); fade(g, .8, () => rosette(g, 500, 620, 74, c, bed)); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; disc(g, 500 + sin(a) * 112, 620 + cos(a) * 112, 4, c); } }
    const w = (P, k, c = rail) => { line(g, P, k, c); line(g, P.map(([x, y]) => [1000 - x, y]), k, c); };
    w([[91, 262], [91, 976]], 10); w([[EDGE, 236], [91, 262]], 10); w([[91, 509], [119, 532], [91, 548]], 9); w(RAIL, 10); for (const q of GUIDES) line(g, [[q[0], q[1]], [q[2], q[3]]], 12, rail); line(g, [[909, 262], [956, 236]], 7, mix(rail, bed, s.in ? 0 : .5));
    for (const i of [0, 1]) { const P = SLING.map(([x, y]) => [i ? 1000 - x : x, y]), t = now - (v.whip?.[i] ?? -1e9); poly(g, P, mix(M.jasper, M.bitumen, .3)); line(g, [P[0], P[1], P[2]], 12, rail); line(g, [P[0], P[2]], 12, t < 140 && !v.calm ? M.shell : mix(M.jasper, M.shell, .25)); if (s.shut[i]) line(g, i ? [[909, 626], [854, 654]] : [[91, 626], [146, 654]], 10, BRASS); }
    if (!s.k) { disc(g, POST[0], POST[1], POST[2], rail); disc(g, POST[0], POST[1], POST[2] * .55, M.jasper); }
    for (let i = 0; i < s.n - (s.m > 1 || s.n < 1 ? 1 : 1); i++) { disc(g, 67, 948 - i * 40, BR, BRONZE); if (fine(g, BR, 4)) disc(g, 67, 948 - i * 40, BR * .5, M.jasper); }
    const p = this.bow(s, v, now); g.fillStyle = BRASS; rr(g, 921, 904 + p * 46, 28, 12, 5); g.fill(); line(g, [[935, 914 + p * 46], [935, 976]], 8, BRONZE);
  },
  /** How far the plunger is drawn; let go, it springs. */
  bow(s, v, now) { const t = now - (v.shot ?? -1e9); return s.m === 1 ? s.p : t < 240 && !v.calm ? (v.drawn || 0) * Math.exp(-t / 40) * cos(t / 22) : 0; },
  base3(g, s, pal, v, now) {
    g.solid('pinball table', { z: 0, color: PORPHYRY, rim: BRONZE });
    for (const i of [0, 1]) { const t = now - (v.whip?.[i] ?? -1e9), q = t < 200 && !v.calm ? 1 - t / 200 : 0; g.solid(i ? 'pinball sling r' : 'pinball sling l', { z: 0, color: mix(M.jasper, M.shell, .3 * q), rim: BRASS, glow: 1.4 * q }); g.solid('pinball bar', { x: i ? 881 : 119, y: 640, s: 100, z: s.shut[i] ? 0 : -34, turn: (i ? 1 : -1) * .47, color: BRASS }); }
    if (!s.k) g.solid('pinball post', { x: POST[0], y: POST[1], s: 2 * POST[2], z: 0, color: BRASS, rim: M.jasper });
    g.solid('pinball flap', { x: 932, y: 249, s: 54, z: 0, turn: .505, tilt: s.in ? 0 : .9, color: BRASS }); const p = this.bow(s, v, now); g.solid('pinball plunger', { x: 935, y: 904 + p * 46, s: 100, z: 0, color: BRASS, rim: M.jasper });
    for (let i = 0; i < s.n - 1; i++) this.ball(g, 67, 948 - i * 40, 0, { turn: i, tilt: .6, spin: i * 2 }, .5);
  },
  ball(g, x, y, z, q, glow) { g.solid('pinball ball', { x, y, s: 2 * BR, z: z + BR, turn: q.turn, tilt: q.tilt, color: BRONZE, glow: Math.floor(((q.spin / TAU) % 1 + 1) % 1 * 500) + glow * .5 }); },
  cell(g, s, k, pal, v, now) {
    const i = k.i, on = s.on[i], w = WHAT[i], q = flash(v, now, i), c = on ? FIRE : mix(k.tint, M.bitumen, .5);
    if (g.carve) { const h = TALL[w === 'lane' ? 'lamp' : w] / k.s * 1000; const c = on ? mix(k.tint, M.shell, .1 + .4 * q) : mix(k.tint, M.bitumen, .36 * (1 - q)); g.solid(w === 'drum' ? 'pinball drum' : w === 'brick' ? 'bricks brick' : 'pinball lamp', { z: 0, kz: w === 'brick' ? .8 : 1, color: c, rim: w === 'brick' ? mix(M.shell, c, .3) : on ? FIRE : BRONZE, glow: on ? .12 : 0 });
      g.solid(w === 'drum' ? 'pinball halo' : 'pinball rim', { z: h + (w === 'drum' ? 6 : w === 'brick' ? 10 : 20), color: on ? FIRE : mix(BRONZE, M.bitumen, .5), glow: on ? 2.2 + 2 * q : 2 * q }); if (on) g.solid('pool', { z: w === 'drum' ? 24 : h + 60, s: w === 'drum' ? 1150 : 900, glow: 0 }); g.top = h; g.brim = h + 40; return; }
    const own = on ? mix(k.tint, M.shell, .15) : mix(k.tint, M.bitumen, .34); if (w === 'drum') { disc(g, 500, 500, 500, BRONZE); disc(g, 500, 500, 450, own); ring(g, 500, 500, 408, 44, on ? mix(FIRE, M.shell, q) : c); } else { const e = w === 'brick' && !on ? 40 : 90; g.fillStyle = own; rr(g, e - 30, e - 30, 1060 - 2 * e, 1060 - 2 * e, 110); g.fill(); g.strokeStyle = on ? mix(FIRE, M.shell, q) : c; g.lineWidth = 48; rr(g, 120, 120, 760, 760, 80); g.stroke(); }
  },
  face(g, s, k, pal, v, now) {
    if (g.carve) return; if (s.on[k.i]) fade(g, .36, () => { if (WHAT[k.i] === 'drum') disc(g, 500, 500, 330, FIRE); else { g.fillStyle = FIRE; rr(g, 180, 180, 640, 640, 60); g.fill(); } }); if (fine(g, 1000, 26)) { const c = s.on[k.i] ? M.shell : mix(k.tint, M.shell, .4); fade(g, .8, () => { for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; disc(g, 500 + cos(a) * (WHAT[k.i] === 'drum' ? 410 : 500), 500 + sin(a) * (WHAT[k.i] === 'drum' ? 410 : 500), 26, c); } }); }
  },
  over(g, s, pal, v, now) {
    for (const i of [0, 1]) {
      const a = angle(s, i), x = i ? 1000 - PIVOT[0] : PIVOT[0]; if (g.carve) { g.solid(i ? 'pinball paw r' : 'pinball paw l', { x, y: PIVOT[1], s: 100, z: 0, turn: i ? a : -a, color: BRONZE, rim: BRASS }); continue; }
      const c = cos(a) * (i ? -1 : 1), q = sin(a), n = [-q, c]; poly(g, [[x + n[0] * ROOT, PIVOT[1] + n[1] * ROOT], [x + c * REACH + n[0] * TIP, PIVOT[1] + q * REACH + n[1] * TIP], [x + c * REACH - n[0] * TIP, PIVOT[1] + q * REACH - n[1] * TIP], [x - n[0] * ROOT, PIVOT[1] - n[1] * ROOT]], BRASS); disc(g, x, PIVOT[1], ROOT, BRASS); disc(g, x + c * REACH, PIVOT[1] + q * REACH, TIP, BRASS); disc(g, x, PIVOT[1], 7, M.jasper);
    }
    if (v.spark && !v.calm) for (const b of v.spark) { const t = (now - b.t0) / 260; if (t >= 0 && t < 1) { if (g.carve) g.solid('bloom', { x: b.x, y: b.y, s: 26 + 50 * t * b.h, z: 14, color: FIRE, glow: (1 - t) * .9 }); else fade(g, .6 * (1 - t), () => ring(g, b.x, b.y, 6 + 18 * t, 3, FIRE)); } }
    const e = v.gone, t = e ? (now - e.t0) / 500 : 9; if (t >= 0 && t < 1 && !v.calm) { if (g.carve) this.ball(g, e.x, min(990, 972 + t * 30), -70 * t, { turn: 0, tilt: t * 4, spin: 0 }, 1 - t); else fade(g, 1 - t, () => disc(g, e.x, 975, BR * (1 - t * .5), BRONZE)); if (s.m === 0) return; }
    const lamp = safe(s) && s.n > 0; if (g.carve) { g.solid('billiards lamp', { x: 893, y: 976, s: 30, z: 44, color: BRASS }); if (lamp) g.solid('flame', { x: 893, y: 976, s: 42, z: 52, color: FIRE, glow: 0 }); } else disc(g, 893, 976, 10, lamp ? FIRE : mix(BRONZE, M.bitumen, .5));
    if (s.n < 1 || full(s.on) && s.m === 0) return; const c = s.m === 0 ? clamp((now - (v.come ?? -1e9)) / 400) : 1, y = s.m === 1 ? s.y + s.p * 46 : s.y + (1 - c) * 60;
    if (g.carve) { this.ball(g, s.x, y, 0, turns(v.q || [.2, .1, 0, .97]), 1); g.solid('pool', { x: s.x, y, s: 150, z: 3, glow: 0 }); if (s.m > 1 && !v.calm && v.tail) v.tail.forEach(([X, Y], i) => { const q = (i + 1) / v.tail.length; g.solid('bricks spark', { x: X, y: Y, s: 24 * q, z: 8, color: FIRE, glow: .2 + .9 * q * q }); }); return; }
    if (s.m > 1 && v.tail && !v.calm && fine(g, BR, 4)) v.tail.forEach(([X, Y], i) => fade(g, .3 * (i + 1) / v.tail.length, () => disc(g, X, Y, BR * .8 * (i + 1) / v.tail.length, M.jasper))); if (fine(g, BR, 4)) fade(g, .14, () => disc(g, s.x, y, BR * 2.4, M.shell)); disc(g, s.x, y, BR, mix(M.jasper, M.shell, .3)); disc(g, s.x, y, BR * .72, mix(BRASS, M.shell, .4)); if (fine(g, BR, 5)) disc(g, s.x - 5, y - 6, 5, M.shell);
  },

  /** While the ball lies still, a finger on a cell goes into it, and one beside the board leaves it: but not a thumb that has only just lost its ball. */
  act(s, a, ctx) {
    if (this.status(s)) return false; const v = ctx.v; if (a.step) return this.whole(s, a, ctx); const key = a.type === 'key' ? a.key : '', paw = key === 'left' || key === 'z' ? 0 : key === 'right' || key === 'x' ? 1 : -1;
    if (s.m > 1) {      // the ball is on its way: whatever is pressed is a paw
      if (a.type !== 'press' && !key) return false; const l = key ? paw < 1 : a.x < 500, r = key ? paw !== 0 : a.x >= 500; if (l) s.tap[0] = 110; if (r) s.tap[1] = 110; v.tk = ctx.now; ctx.sound('tick'); return true;
    }
    if (paw >= 0) { s.tap[paw] = 110; v.tk = ctx.now; ctx.sound('tick'); return true; }
    if (s.m) return false; if (key ? !this.keys.includes(key) : a.type === 'press' ? a.slot || (a.y < 0 || abs(a.x - 500) > 520 && a.y < 450) && ctx.now - (v.gone?.t0 ?? -1e9) > 2500 : a.type !== 'tap') return false;
    s.m = 1; s.p = .04; v.tk = ctx.now; ctx.sound('slide'); return true;
  },
  tick(s, dt, ctx) {
    if (this.status(s)) return false; const v = ctx.v, h = ctx.hands; dt = min(dt, 100);
    if (s.m === 1) { v.tk = ctx.now; if (pulling(h)) { s.p = min(1, s.p + dt / 1000); return false; } v.drawn = s.p; v.shot = ctx.now; v.tail = []; launch(s); ctx.sound('drop'); }
    const [l, r] = held(s, h, dt);
    if (s.m === 0) { if (!l && !r && !s.f[0] && !s.f[2] && !s.f[1] && !s.f[3]) return false; v.tk = ctx.now; for (const i of [0, 1]) { s.f[i * 2] = clamp(s.f[i * 2] + ((i ? r : l) ? 1 : -.6) * dt * .014); s.f[i * 2 + 1] = 0; } return false; }
    v.tk = ctx.now; const run = LAB.take(s), see = witness(s, ctx), was = dark(s), x = s.x, y = s.y; s.t += dt; let on = true; for (; s.t >= DT && on; s.t -= DT) { on = run.step(l, r, see); run.shut0 = s.shut[0]; run.shut1 = s.shut[1]; } run.give(s); roll(v, s.x - x, y - s.y); (v.tail ||= []).push([s.x, s.y]); if (v.tail.length > 7) v.tail.shift();
    if (!on) this.off(s, ctx); return !on || dark(s) !== was;
  },
  off(s, ctx) { ctx.v.gone = { t0: ctx.now, x: s.x }; ctx.v.come = ctx.now + 350; s.side = s.x < 165 ? 0 : s.x > 835 ? 1 : 2; s.t = 0; s.run = 0; gone(s, ctx); },
  /** From one touch of the paws to the next, at once. */
  whole(s, a, ctx) {
    const run = LAB, see = witness(s, ctx); if (s.m < 2) { s.p = a.p ?? .3; launch(s); ctx.sound('slide'); run.take(s); run.touch = 0; fly(run, 2, 1e9, 0, see, 9000); } else { run.take(s); fly(run, a.side ?? 2, a.after ?? 1e9, a.hold ?? 0, see, 9000); }
    run.give(s); if (run.lost) this.off(s, ctx); return true;
  },
  status: s => (full(s.on) ? 'won' : s.n < 1 ? 'lost' : null),

  boon(s, id, ctx) {
    const i = IDS.indexOf(id), v = ctx.v, was = dark(s), light = j => { if (!s.on[j]) (v.hit ||= {})[j] = { t0: ctx.now, first: true }; s.on[j] = 2; }; let list = [i, ...NEXT[i]].filter(j => !s.on[j]); const shuts = i > 9 && !s.shut[i - 10]; if (shuts) s.shut[i - 10] = 1;
    if (!list.length) list = s.on.map((x, j) => [x, hypot(AT[j][0] - AT[i][0], AT[j][1] - AT[i][1]), j]).filter(q => !q[0]).sort((p, q) => p[1] - q[1]).slice(0, shuts ? 1 : 2).map(q => q[2]); list.forEach(light); [i, ...NEXT[i]].forEach(light);
    const n = was - dark(s), name = `The ${WHERE[i]}${WHAT[i]}`; return `${n === 1 ? list[0] === i ? name + ' is lit for good' : 'One more board is lit for good' : list[0] === i ? `${name} is lit for good, and ${COUNT[n - 1]} beside it` : `${COUNT[n][0].toUpperCase() + COUNT[n].slice(1)} more boards are lit for good`}${shuts ? ', and the way out below it is shut' : ''}.`;
  },
  /** Where the last ball went down: the lamp over that way out, or the drum in the middle. */
  wound: s => IDS[[10, 11, 5][s.side]],
  /** A new round: three balls again, and what was only struck, not won, goes out until there is enough to do. */
  revive(s, id = this.wound(s), ctx) {
    const i = IDS.indexOf(id), was = s.on.slice(); let said = this.boon(s, id, ctx), out = 0; const far = j => hypot(AT[j][0] - AT[i][0], AT[j][1] - AT[i][1]), put = j => { s.on[j] = 0; if (j > 9) s.shut[j - 10] = 0; if (ctx.v.hit) delete ctx.v.hit[j]; };
    for (const j of s.on.map((x, j) => j).filter(j => s.on[j] === 1).sort((a, b) => far(b) - far(a))) if (dark(s) < 6) { put(j); out++; } if (full(s.on)) { put(was.lastIndexOf(0)); said = ''; }
    s.n = BALLS; s.sv = 0; s.run = 0; wait(s); return `${said} ${out ? `${COUNT[out][0].toUpperCase() + COUNT[out].slice(1)} ${out === 1 ? 'other goes' : 'others go'} out, and you` : 'You'} have three new balls.`.trim();
  },
  stake(s, id) { const i = IDS.indexOf(id), w = WHAT[i], n = [i, ...NEXT[i]].filter(j => !s.on[j]).length; return !n ? 'more boards are lit for good' : s.on[i] ? `what lies beside this ${w} is lit for good` : `this ${w} is lit for good${n > 1 ? `, and ${COUNT[n - 1]} beside it` : ''}${i > 9 && !s.shut[i - 10] ? ', and the way out below it is shut' : ''}`; },

  auto(s, rng) {
    if (this.status(s)) return null; if (s.m < 2) { let best = .3, top = -1, at = 2; for (const p of [.1, .3, .5, .7, .95]) { const c = { ...s, on: s.on, p, f: [0, 0, 0, 0] }; launch(c); LAB.take(c); LAB.got = 0; let first = -1; fly(LAB, 2, 1e9, 0, { lamp(i, n) { if (n && first < 0) first = i; }, sling() {}, stone() {}, paw() {}, help() {} }, 6000); const w = LAB.got - LAB.lost * 3; if (w > top) { top = w; best = p; at = first; } } return { type: 'tap', step: 1, p: best, slot: at < 0 ? null : IDS[at], x: LANE[0], y: 800 }; }
    const [side, after, hold, worth, first] = plan(s, LAB); return { type: 'press', step: 1, side, after, hold, slot: first >= 0 ? IDS[first] : null, x: side ? 750 : 250, y: 800 };
  },
  sign(g, ink, gap) { disc(g, 500, 300, 130, ink); line(g, [[180, 560], [430, 760]], 120, ink); line(g, [[820, 560], [570, 760]], 120, ink); disc(g, 180, 560, 40, gap); disc(g, 820, 560, 40, gap); },
};
export { fly, plan, near, Run, wait, launch, gone, IDS, NEXT, N, dark, full, speed };
