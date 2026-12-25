// Billiards. Balls of real stone on a slab of slate, six mouths of bronze, and a lamp for every shot you have.
// Time goes in steps of four milliseconds, and inside a step from one touch to the next, to the very moment: nothing is ever in anything else, and the line you aim along is the way it goes.
import { M, B, clamp, lerp, ss, easeOut, easeInOut, mix, shade, tray, fine, fade, disc, ring, line, poly, rr, rosette } from '../lib.js';
import { place, raised } from '../stage/place.js';

export const R = 48, L = 68, E = 932, T = 202, D = 930;      // a ball; where the noses of the cushions stand: left, right, top, bottom
const DT = 4, DRAG = .00068, STOP = .00017, SOFT = .30, HARD = 2.6;      // a step; what the cloth takes away, of what there is and always; the gentlest and the hardest push, in units a millisecond
const HOME = [500, 800], PULL = 290, DEAD = 16, H = R;      // where the white ball begins; how far to pull for all your strength, and how far for nothing; half a cell
const TAU = Math.PI * 2, { hypot, sqrt, atan2, sin, cos, abs, min, max } = Math;

/* ---------- the table ---------- */
/** How far the corners are open, along both sides, and half of what is open in the middle: wide, fair, narrow. */
export const MOUTH = [[126, 84], [110, 76], [100, 70]];
export const HOLES = [[L - 1, T - 1], [500, T - 14], [E + 1, T - 1], [L - 1, D + 1], [500, D + 14], [E + 1, D + 1]], DEEP = [66, 58, 66, 66, 58, 66];      // the six mouths, and how near a ball may come
const LIPS = HOLES.map(([x, y], i) => [x + (x < 500 ? 22 : x > 500 ? -22 : 0), y + (i % 3 === 1 ? (y < 500 ? 14 : -14) : y < 500 ? 22 : -22)]);      // where to send a ball that should go in
/** The six cushions, each with its nose and the two cheeks beside the mouths: [ax, ay, bx, by, nx, ny, length]; and their corners. */
export const CUSHIONS = MOUTH.map(([m, w]) => {
  const c = 18, k = 10, d = 50, P = [
    [[L + m - c, T - d], [L + m, T], [500 - w, T], [500 - w + k, T - d]], [[500 + w - k, T - d], [500 + w, T], [E - m, T], [E - m + c, T - d]], [[E + d, T + m - c], [E, T + m], [E, D - m], [E + d, D - m + c]],
    [[E - m + c, D + d], [E - m, D], [500 + w, D], [500 + w - k, D + d]], [[500 - w + k, D + d], [500 - w, D], [L + m, D], [L + m - c, D + d]], [[L - d, D - m + c], [L, D - m], [L, T + m], [L - d, T + m - c]]];
  const wall = [], tip = []; for (const p of P) { for (let i = 0; i < 3; i++) { const [a, b] = p[i], [x, y] = p[i + 1], l = hypot(x - a, y - b); wall.push([a, b, x, y, -(y - b) / l, (x - a) / l, l]); } tip.push(p[1], p[2]); }
  return { P, wall, tip };
});
/** Which way is up is decided by the order of the corners: every wall looks at the middle of the table. */
for (const { wall } of CUSHIONS) for (let i = 0; i < wall.length; i++) { const w = wall[i], n = wall[i - i % 3 + 1]; if (i % 3 === 1 && (500 - w[0]) * w[4] + (560 - w[1]) * w[5] < 0) for (const q of [wall[i - 1], n, wall[i + 1]]) { q[4] = -q[4]; q[5] = -q[5]; } }

/* ---------- what rolls ---------- */
/** The table on the move, in plain numbers, so that a hundred shots can be tried between two frames. */
class Roll {
  constructor(s) { const n = this.n = s.b.length, l = this.c = CUSHIONS[s.k]; this.wall = l.wall; this.tip = l.tip; this.x = new Float64Array(n); this.y = new Float64Array(n); this.u = new Float64Array(n); this.v = new Float64Array(n); this.on = new Uint8Array(n); this.m = new Float64Array(n); this.take(s); }
  take(s) { for (let i = 0; i < this.n; i++) { const b = s.b[i]; this.x[i] = b[0]; this.y[i] = b[1]; this.u[i] = b[2]; this.v[i] = b[3]; this.on[i] = i ? !s.in.includes(i) : !s.w; } this.pace(); return this; }
  give(s) { for (let i = 0; i < this.n; i++) s.b[i] = [this.x[i], this.y[i], this.u[i], this.v[i]]; }
  pace() { let go = 0; for (let i = 0; i < this.n; i++) if ((this.m[i] = this.on[i] ? hypot(this.u[i], this.v[i]) : 0)) go = 1; return go; }
  /** One step. see: whoever wants to know what touched what. False: everything lies still. */
  step(see) {
    const { n, x, y, u, v, on, m, wall, tip } = this; let left = DT, go = 0;
    for (let guard = 0; left > 0 && guard < 60; guard++) {
      let t = left, kind = 0, a = -1, b = -1;
      for (let i = 0; i < n; i++) {
        if (!on[i]) continue; const X = x[i], Y = y[i], U = u[i], V = v[i], far = m[i] * left;
        if (far > 0 && (X < L + R + far + .01 || X > E - R - far - .01 || Y < T + R + far + .01 || Y > D - R - far - .01)) {
          for (let k = 0; k < wall.length; k++) { const w = wall[k], q = U * w[4] + V * w[5]; if (q >= -1e-9) continue; const d = (X - w[0]) * w[4] + (Y - w[1]) * w[5] - R; if (d > far || d < -R) continue; const h = d <= 0 ? 0 : -d / q; if (h >= t) continue; const e = ((X + U * h - w[0]) * (w[2] - w[0]) + (Y + V * h - w[1]) * (w[3] - w[1])) / w[6]; if (e >= 0 && e <= w[6]) { t = h; kind = 2; a = i; b = k; } }
          for (let k = 0; k < tip.length; k++) { const p = tip[k], dx = X - p[0], dy = Y - p[1], c = dx * dx + dy * dy - R * R; if (c > far * (2 * R + far)) continue; const q = dx * U + dy * V; if (q >= -1e-9) continue; const w = m[i] * m[i], e = q * q - w * c; if (e <= 0) continue; const h = c <= 0 ? 0 : (-q - sqrt(e)) / w; if (h < t) { t = h; kind = 3; a = i; b = k; } }
        }
        for (let j = i + 1; j < n; j++) {
          if (!on[j] || !(m[i] + m[j])) continue; const dx = x[j] - X, dy = y[j] - Y, z = 2 * R + (m[i] + m[j]) * left, dd = dx * dx + dy * dy; if (dd > z * z) continue;
          const du = u[j] - U, dv = v[j] - V, q = dx * du + dy * dv; if (q >= -1e-9) continue; const w = du * du + dv * dv, c = dd - 4 * R * R, e = q * q - w * c; if (e <= 0) continue; const h = c <= 0 ? 0 : (-q - sqrt(e)) / w; if (h < t) { t = h; kind = 1; a = i; b = j; }
        }
      }
      if (t > 0) for (let i = 0; i < n; i++) if (m[i]) { x[i] += u[i] * t; y[i] += v[i] * t; } left -= t; if (!kind) break;
      if (kind === 1) { const dx = x[b] - x[a], dy = y[b] - y[a], l = hypot(dx, dy), p = dx / l, q = dy / l, w = (u[a] - u[b]) * p + (v[a] - v[b]) * q, J = w * .985; u[a] -= J * p; v[a] -= J * q; u[b] += J * p; v[b] += J * q; m[b] = hypot(u[b], v[b]); see?.touch(a, b, w, this); }
      else { let p, q; if (kind === 2) { p = wall[b][4]; q = wall[b][5]; } else { const dx = x[a] - tip[b][0], dy = y[a] - tip[b][1], l = hypot(dx, dy); p = dx / l; q = dy / l; } const w = u[a] * p + v[a] * q; u[a] = (u[a] - 1.8 * w * p) * .985; v[a] = (v[a] - 1.8 * w * q) * .985; see?.side(a, -w, this); }
      m[a] = hypot(u[a], v[a]);
    }
    for (let i = 0; i < n; i++) {
      if (!m[i]) continue; const X = x[i], Y = y[i];
      // on the very lip nothing stays: a slow ball falls a little sooner
      if (X < L + 90 || X > E - 90 || Y < T + 60 || Y > D - 60) { let into = -1; for (let k = 0; k < 6; k++) { const a = X - HOLES[k][0], b = Y - HOLES[k][1]; const far = DEEP[k] + (m[i] < .2 ? 10 : 0); if (a * a + b * b < far * far) into = k; } if (into < 0 && (X < L - 30 || X > E + 30 || Y < T - 30 || Y > D + 30)) into = (Y > 560 ? 3 : 0) + (X < 330 ? 0 : X > 670 ? 2 : 1); if (into >= 0) { on[i] = m[i] = 0; see?.pot(i, into, this); u[i] = v[i] = 0; continue; } }
      const w = m[i] - (STOP + DRAG * m[i]) * DT; if (w < .004) u[i] = v[i] = m[i] = 0; else { const k = w / m[i]; u[i] *= k; v[i] *= k; m[i] = w; go = 1; }
    }
    return go;
  }
}
const push = f => lerp(SOFT, HARD, f ** 1.35), here = (s, i) => (i ? !s.in.includes(i) : !s.w), left = s => s.b.length - 1 - s.in.length;
/** What would come of this shot, up to the end of everything: what falls, whether the white one does, how it lies then. */
function tried(s, a, f, r = new Roll(s)) { r.take(s); r.u[0] = sin(a) * push(f); r.v[0] = -cos(a) * push(f); r.pace(); let n = 0, w = 0; const see = { touch() {}, side() {}, pot(i) { i ? n++ : w++; } }; let k = 0; while (r.step(see) && k++ < 1600); return { n, w, r }; }
/** The way of the white ball up to the first it meets, and what becomes of both. */
function sight(s, a, f) {
  const r = new Roll(s), way = [[r.x[0], r.y[0]]], o = { way, hit: 0 }; r.u[0] = sin(a) * push(f); r.v[0] = -cos(a) * push(f); r.pace(); let k = 0;
  const see = { side(i, w, q) { if (!i) way.push([q.x[0], q.y[0]]); }, pot(i, h, q) { if (!i) { way.push([q.x[0], q.y[0]]); o.lost = 1; } }, touch(i, j, w, q) { if (i || o.hit) return; o.hit = j; way.push([q.x[0], q.y[0]]); const l = q.m[j]; o.x = q.x[j]; o.y = q.y[j]; o.dx = q.u[j] / l; o.dy = q.v[j] / l; o.go = l; o.u = q.u[0]; o.v = q.v[0]; } };
  while (r.step(see) && !o.hit && k++ < 1000); if (!o.hit && !o.lost) way.push([r.x[0], r.y[0]]);
  if (o.hit) { const fall = { touch() {}, side() {}, pot(i, h) { if (i === o.hit) o.into = h; } }; k = 0; while (r.on[o.hit] && r.m[o.hit] && r.step(fall) && k++ < 1200); o.end = [r.x[o.hit], r.y[o.hit]]; } return o;
}
/** Is there room for a ball here? */
const free = (s, x, y, but = 0) => s.b.every((b, i) => i === but || !here(s, i) || hypot(b[0] - x, b[1] - y) > 2 * R + 1);
/** The white ball comes back to where it began, or as near to it as there is room. */
function home(s) { for (let k = 0; k < 60; k++) { const x = HOME[0] + (k % 2 ? -1 : 1) * Math.ceil(k / 2) % 9 * 38, y = HOME[1] - (k / 18 | 0) * 40; if (free(s, x, y)) { s.b[0] = [x, y, 0, 0]; break; } } s.w = 0; }
function still(s) { for (const b of s.b) b[2] = b[3] = 0; s.go = s.t = 0; }
/** Everything has come to rest: what the shot was worth. */
function ended(s, v, now) { still(s); s.p = 0; if (s.w) { s.left = max(0, s.left - 1); home(s); if (v) { v.back = now; if (v.q) v.q[0] = UP; } } s.run = 0; let to = 0, d = 1e9; for (let i = 1; i < s.b.length; i++) if (here(s, i)) { const q = hypot(s.b[i][0] - s.b[0][0], s.b[i][1] - s.b[0][1]); if (q < d) { d = q; to = i; } } if (to) s.a = atan2(s.b[to][0] - s.b[0][0], s.b[0][1] - s.b[to][1]); }
/** The nearest mouth to a ball, by way of nothing in particular. */
const mouth = (s, i) => { const [x, y] = s.b[i]; let at = 0, d = 1e9; HOLES.forEach(([a, b], k) => { const q = hypot(a - x, b - y); if (q < d) { d = q; at = k; } }); return at; };

/* ---------- how it is laid out: always the same on both sides, and never quite the same twice ---------- */
const LAY = [
  [[[180, 330], [820, 330], [500, 330], [330, 500], [670, 500]], [[210, 420], [790, 420], [350, 310], [650, 310], [500, 480]], [[180, 640], [820, 640], [500, 310], [340, 400], [660, 400]]],
  [[[500, 300], [370, 380], [630, 380], [240, 460], [760, 460], [500, 480]], [[250, 330], [750, 330], [250, 520], [750, 520], [500, 350], [500, 500]], [[500, 310], [388, 375], [612, 375], [388, 505], [612, 505], [500, 570]], [[180, 560], [820, 560], [300, 400], [700, 400], [440, 330], [560, 330]]],
  [[[500, 420], [500, 320], [587, 370], [587, 470], [500, 520], [413, 470], [413, 370]], [[350, 310], [450, 310], [550, 310], [650, 310], [400, 397], [500, 397], [600, 397]], [[500, 300], [445, 385], [555, 385], [390, 470], [500, 470], [610, 470], [500, 570]], [[200, 330], [800, 330], [330, 330], [670, 330], [430, 440], [570, 440], [500, 540]]],
];
const spare = (n, hard) => n + Math.round(hard < .3 ? lerp(8, 4, hard / .3) : lerp(4, 3, (hard - .3) / .7)), kind = hard => (hard < .25 ? 0 : hard < .65 ? 1 : 2);

/* ---------- looks ---------- */
export const STONES = [M.shell, M.lapis, M.carnelian, M.malachite, M.jasper, M.turquoise, M.amethyst, M.rose];
const NAMES = ['white', 'lapis', 'carnelian', 'malachite', 'jasper', 'turquoise', 'amethyst', 'rose'], BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), BRASS = mix(M.gold, M.shell, .3), FIRE = mix(M.jasper, M.shell, .45);
const FACING = [.75, .5, .25, 1.25, 1.5, 1.75].map(a => a * Math.PI);
export const SHELF = 32;      // how high the potted ones lie
export const cup = (n, k) => [500 + (k - (n - 1) / 2) * 112, 72], cups = s => s.b.length - 1;
const wick = (s, i, n = max(s.most, s.left)) => { const a = Math.ceil(n / 2), l = i < a, k = l ? a - 1 - i : i - a, d = min(43, 270 / max(1, a - 1)); return [500 + (l ? -1 : 1) * (84 + k * d), 978]; };      // in two rows, to the left and to the right of the mouth in the middle
const SINK = 340, RUN = 720, CHUTE = 72;      // how long a ball takes to go down, and to run along the shelf to its cup
/** How it lies in the hand of the clock: where a ball is to be seen, how high, and whether it is on its way. */
function where(s, v, now, i) {
  const at = s.in.indexOf(i), f = v.fall?.[i], t = f ? now - f.t0 - f.go : 1e9;
  if (at >= 0) {
    const [cx, cy] = cup(cups(s), at); if (!(t >= -(f?.go ?? 0) && t < SINK + RUN) || v.calm) return [cx, cy, SHELF]; if (t < 0) { const q = ss(0, 1, 1 + t / f.go) , [lx, ly] = LIPS[f.h]; return [lerp(f.sx, lx, q), lerp(f.sy, ly, q), 0, 1]; } if (t < SINK) { const [hx, hy] = HOLES[f.h], q = t / SINK; return [lerp(f.x, hx, easeOut(q)), lerp(f.y, hy, easeOut(q)), -170 * q * q, 1]; }
    const q = (t - SINK) / RUN; return q < .2 ? [CHUTE, cy, SHELF - 130 * (1 - q * 5), 1] : [lerp(CHUTE, cx, easeOut((q - .2) / .8)), cy, SHELF, 1];
  }
  const b = s.b[i], up = i ? v.up?.[i] : v.back; if (up !== undefined && !v.calm) { const q = (now - up) / 420; if (q < 0 && q > -2) return [b[0], b[1], 150, 1]; if (q >= 0 && q < 1) return [b[0], b[1], 150 * (1 - q) * (1 - q) * abs(cos(q * 4.6)), 1]; }
  const k = s.go && now - (v.tk ?? -1e9) < 90 ? s.t : 0; return [b[0] + b[2] * k, b[1] + b[3] * k, 0];
}
/* How a ball lies: four numbers, a turn of the whole. The crown with its board is cut flat, so a ball is a little lighter up there, and the slower it rolls the more it sees to it that it comes to rest with the crown up. */
const UP = [0, 0, 0, 1], by = (p, q) => [p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1], p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0], p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3], p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]];
/** The turn that comes from rolling so far to the right and so far up. */
const rolled = (dx, dy) => { const l = hypot(dx, dy); if (l < 1e-9) return UP; const h = l / R / 2, k = sin(h) / l; return [-dy * k, dx * k, 0, cos(h)]; };
/** From one way of lying to another, so much of the way. */
function between(p, q, t) { let d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]; const g = d < 0 ? -1 : 1, w = Math.acos(min(1, d * g)); let a = 1 - t, b = t; if (w > 1e-3) { a = sin(a * w) / sin(w); b = sin(b * w) / sin(w); } const o = [0, 1, 2, 3].map(i => p[i] * a + q[i] * b * g), l = hypot(...o); return o.map(x => x / l); }
const lies = (v, i) => ((v.q ||= {})[i] ||= UP);
/** How far it will still roll if nothing is in the way. */
const coast = m => m / DRAG - STOP / DRAG / DRAG * Math.log(1 + DRAG * m / STOP);
/** Which way it lies at this moment, for whoever draws it. */
function lying(s, v, now, i) {
  const f = v.fall?.[i], t = f ? now - f.t0 - f.go : 1e9, at = i ? s.in.indexOf(i) : -1; if (v.calm) return UP;
  if (at >= 0) { if (!(t < SINK + RUN)) return UP; const [cx] = cup(cups(s), at); if (t < SINK) return between(f.q || UP, rolled(CHUTE - cx, 0), ss(0, 1, max(0, t) / SINK)); return rolled(where(s, v, now, i)[0] - cx, 0); }
  const q = v.q?.[i]; if (!q || q === UP) return UP; const e = (now - (v.tk ?? -1e9) - (s.go ? 90 : 0)) / 380; return e <= 0 ? q : e >= 1 ? UP : between(q, UP, ss(0, 1, e));
}

/** What the page hears and sees while they roll. */
const witness = (s, ctx) => {
  const v = ctx.v, hush = (k, w) => { if (ctx.now - (v.heard?.[k] ?? -1e9) < 45) return false; (v.heard ||= {})[k] = ctx.now; return true; };
  return {
    touch(i, j, w) { if (!i && !s.run) s.hit = j; if (w > .05 && hush('t')) ctx.sound(w > .5 ? 'place' : 'tick'); },
    side(i, w) { if (w > .12 && hush('s')) ctx.sound('turn'); },
    pot(i, h, r) { (v.fall ||= {})[i] = { t0: ctx.now, go: 0, x: r.x[i], y: r.y[i], h, q: v.q?.[i] }; if (i) { s.in.push(i); ctx.sound('drop'); ctx.sound('clear', { k: s.run++ }); } else { s.w = 1; ctx.sound('no'); } v.lit = { t0: ctx.now, h }; },
  };
};

export default {
  id: 'billiards', name: 'Billiards', age: 'France, 15th century',
  rule: 'Pull back anywhere and let go to push the white ball. Pot all the others before your lamps are out, and mind that the white one stays on the table.',
  boonRule: 'Win inside a ball and it rolls into the nearest pocket.',
  keys: ['left', 'right', 'up', 'down', 'space', 'enter'], drag: true, noTween: true,

  init(rng, { hard }) {
    const k = kind(hard), all = rng.pick(LAY[k]), n = min(all.length, Math.round(lerp(3, 7, hard))), lay = n < all.length ? rng.shuffle(all.slice()).slice(0, n) : all, flip = rng.chance(.5) ? -1 : 1, near = k === 2 ? .8 : 14, c = rng.shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, n);
    const b = [[HOME[0] + rng.range(-120, 120), HOME[1], 0, 0], ...lay.map(([x, y]) => [500 + (x - 500) * flip * (k === 2 ? 1.0 : 1) + (rng.f() - .5) * near * 2, y + (rng.f() - .5) * near * 2, 0, 0])].map(p => p.map(x => Math.round(x * 100) / 100));
    const s = { k, b, c, in: [], left: 0, most: 0, go: 0, w: 0, t: 0, a: 0, f: 0, g: .5, p: 0, hit: 0, run: 0 }; s.left = s.most = spare(n, hard); loose(s); s.a = facing(s); return s;
  },
  near(rng, o) { const s = this.init(rng, o), i = 1 + rng.int(s.b.length - 1); s.in = s.b.map((b, j) => j).filter(j => j && j !== i); s.left = 4; s.hit = i; s.a = atan2(s.b[i][0] - s.b[0][0], s.b[0][1] - s.b[i][1]); return { s, home: 'b' + i }; },

  live(s, v, now) {
    if (now - (v.tk ?? -1e9) < 480) return true; if (v.fall) for (const k in v.fall) if (now - v.fall[k].t0 - v.fall[k].go < SINK + RUN + 60) return true;
    if (v.up) for (const k in v.up) if (now - v.up[k] < 460 && now - v.up[k] > -900) return true;
    return now - (v.back ?? -1e9) < 460 || now - (v.cue?.t0 ?? -1e9) < 300 || now - (v.lit?.t0 ?? -1e9) < 700;
  },
  slots(s, pal, v, now) {
    return s.b.map((b, i) => { const [x, y, z, way] = where(s, v || {}, now, i), c = i ? s.c[i - 1] : 0; return { id: 'b' + i, x: clamp(x - H, 0, 1000 - 2 * H), y: clamp(y - H, 0, 1000 - 2 * H), s: 2 * H, tint: STONES[c], enter: 'none', label: i ? `the ${NAMES[c]} ball` : 'the white ball', i, z, X: x, way, dim: way || s.go ? .85 : 1 }; });
  },
  relief: { inset: .5, few: true },
  slot3(THREE, k, m, s, v, now) {
    const X = place(THREE, m, (raised(v, k.id) * k.s + k.z) / 1000), q = lying(s, v, now, k.i), h = .5; X.elements[12] = k.X / 1000 - .5; if (q === UP) return X;
    return X.multiply(new THREE.Matrix4().makeTranslation(0, 0, h)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...q))).multiply(new THREE.Matrix4().makeTranslation(0, 0, -h));
  },
  /** A finger on a ball: the ball, not a square. The white one is for pulling, so nobody falls into it by waiting. */
  pick3(st, core, x, y) {
    const e = st.rail3(st.cam.place, st.cam.slot, st.cam.t).invert(), ray = st.ray(x, y).clone().applyMatrix4(e), o = ray.origin, d = ray.direction; let at = null, best = 1e9;
    for (const { k } of st.layout(core, core.v.tint).values()) { if (k.id === 'b0' && !st.choosing) continue; const a = o.x - (k.x + H) / 1000 + .5, b = o.y - .5 + (k.y + H) / 1000, c = o.z - R / 1000, q = a * d.x + b * d.y + c * d.z, w = q * q - (a * a + b * b + c * c - (R * 1.06 / 1000) ** 2); if (w > 0 && -q - sqrt(w) < best) { best = -q - sqrt(w); at = k.id; } }
    return at;
  },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now); const [m, w] = MOUTH[s.k], wood = mix(pal.bg, M.jasper, .22), bed = mix(mix(M.malachite, M.bitumen, .72), pal.bg, .25), rail = mix(M.jasper, M.bitumen, .52);
    tray(g, pal); g.fillStyle = wood; rr(g, 18, 146, 964, 836, 44); g.fill(); g.fillStyle = bed; rr(g, L - 24, T - 24, E - L + 48, D - T + 48, 30); g.fill();
    if (fine(g, 60, 5)) { const c = mix(bed, pal.tint, .3); ring(g, 500, 566, 118, 5, c); fade(g, .8, () => rosette(g, 500, 566, 96, c, bed)); }
    for (const p of CUSHIONS[s.k].P) poly(g, [[p[0], .45], [p[1], 1], [p[2], 1], [p[3], .45]].map(([[x, y], q], i, all) => { const o = all[i === 0 ? 1 : i === 3 ? 2 : i][0]; return [lerp(o[0], x, 1 - q ? .5 : 0), lerp(o[1], y, 1 - q ? .5 : 0)]; }), rail);
    const lit = v.lit && now - v.lit.t0 < 700 && now >= v.lit.t0 ? v.lit : null, see = this.goal(s, v, now);
    HOLES.forEach(([x, y], i) => { const q = lit?.h === i ? 1 - (now - lit.t0) / 700 : see === i ? .8 : 0; disc(g, x, y, i % 3 === 1 ? 56 : 60, mix(BRONZE, M.gold, q)); disc(g, x, y, i % 3 === 1 ? 46 : 50, M.bitumen); });
    const n = cups(s); for (let i = 0; i < n; i++) { const [x, y] = cup(n, i); disc(g, x, y, R + 5, BRONZE); disc(g, x, y, R - 1, mix(pal.bg, M.bitumen, .5)); }
    const N = max(s.most, s.left); if (fine(g, 30, 3)) for (let i = 0; i < N; i++) { const [x, y] = wick(s, i), on = i < s.left; disc(g, x, y, 15, on ? mix(FIRE, M.bitumen, .45) : mix(wood, M.bitumen, .4)); if (on) { disc(g, x, y, 10, M.jasper); disc(g, x, y, 5.5, M.shell); } }
  },
  base3(g, s, pal, v, now) {
    const lit = v.lit && now - v.lit.t0 < 700 && now >= v.lit.t0 ? v.lit : null, see = this.goal(s, v, now);
    g.solid('billiards table', { z: 0, color: mix(M.bitumen, pal.bg, .3), rim: pal.tint }); g.solid('billiards rail ' + s.k, { z: 0, color: mix(M.carnelian, M.bitumen, .45), rim: BRASS });
    HOLES.forEach(([x, y], i) => g.solid(i % 3 === 1 ? 'billiards mid' : 'billiards mouth', { x, y, s: 100, z: 0, turn: FACING[i], color: BRONZE, glow: lit?.h === i ? 1.6 * (1 - (now - lit.t0) / 700) : see === i ? .5 : 0 }));
    const n = cups(s); for (let i = 0; i < n; i++) { const [x, y] = cup(n, i); g.solid('billiards cup', { x, y, s: 88, z: SHELF, color: BRONZE }); }
    const N = max(s.most, s.left); for (let i = 0; i < N; i++) { const [x, y] = wick(s, i), on = i < s.left; g.solid('billiards lamp', { x, y, s: 34, z: 58, color: BRASS }); if (on) g.solid('flame', { x, y, s: 40, z: 66, color: FIRE }); }
  },
  cell(g, s, k, pal, v) {
    if (g.carve) { g.solid('billiards ball', { z: 0, color: k.tint, rim: k.i ? BRASS : BRONZE }); g.top = 866; g.brim = 872; return; }
    disc(g, 500, 500, 500, mix(k.tint, M.bitumen, .45)); disc(g, 500, 500, 468, k.tint);
  },
  face(g, s, k, pal) {
    if (g.carve) return; const c = k.tint; fade(g, .55, () => disc(g, 500, 500, 455, c)); ring(g, 500, 500, 478, 42, mix(c, M.bitumen, .35)); if (fine(g, 1000, 16)) ring(g, 500, 500, 396, 26, k.i ? mix(c, M.shell, .5) : M.jasper); if (fine(g, 1000, 24)) disc(g, 350, 310, 64, mix(c, M.shell, .7));
  },
  /** At the gentlest the mouth into which it will go is lit before you let go. */
  goal(s, v, now) { if (s.go || !s.p || s.k) return -1; const o = this.look(s, v); return o.into ?? -1; },
  look(s, v) { const f = s.p ? s.f : s.g, key = s.a + '/' + f + '/' + s.left + '/' + s.in.length; if (v.sight?.key !== key) v.sight = { key, o: sight(s, s.a, f) }; return v.sight.o; },
  over(g, s, pal, v, now) {
    const c = v.cue, t = c ? now - c.t0 : 1e9, [wx, wy] = s.b[0];
    if (t >= 0 && t < 300 && !v.calm) this.stick(g, c.x, c.y, c.a, lerp(R + 14 + c.f * 150, R - 4, min(1, t / 45)), 1 - ss(150, 300, t));
    if (s.go || this.status(s) || g.px < .3) return; const o = this.look(s, v), on = s.p, d = 26, dot = (x, y, r, col, glow) => { if (g.carve) { g.at(1, 5); g.glow = glow; disc(g, x, y, r, col); g.glow = 0; g.at(); } else disc(g, x, y, r, col); };
    let walk = R + 12, more = 900; for (let i = 0; i + 1 < o.way.length; i++) { const [x, y] = o.way[i], [X, Y] = o.way[i + 1], l = hypot(X - x, Y - y); for (; walk < l - (i + 2 === o.way.length && o.hit ? R : 0) && more > 0; walk += d, more -= d) dot(lerp(x, X, walk / l), lerp(y, Y, walk / l), on ? 5.5 : 4, on ? M.gold : BRASS, on ? .9 : .25); walk -= l; if (walk < 0) walk = 8; }
    if (o.hit) {
      const [x, y] = o.way.at(-1), col = on ? M.gold : BRASS; if (g.carve) g.solid('billiards ghost', { x, y, s: 2 * R, z: 1, color: col, glow: on ? .9 : .25 }); else ring(g, x, y, R - 3, on ? 4 : 3, col);
      const long = [620, 250, 120][s.k], l = min(long, max(0, hypot(o.end[0] - o.x, o.end[1] - o.y))); for (let q = R + 14; q < l; q += d) dot(o.x + o.dx * q, o.y + o.dy * q, (on ? 5.5 : 4) * (1 - .5 * q / long), on ? M.shell : BRASS, on ? .7 : .2);
    }
    if (on) this.stick(g, wx, wy, s.a, R + 14 + s.f * 150, 1);
  },
  /** The rod: its tip so far behind the middle of the ball. */
  stick(g, x, y, a, far, much) {
    if (much < .01) return; const u = -sin(a), w = cos(a), l = 430; if (g.carve) { g.solid('billiards rod', { x: x + u * far, y: y + w * far, s: l * (.9 + .1 * much), z: R + (far - R) * .22 + (1 - much) * 60, turn: Math.PI - a, tilt: .217, color: mix(M.jasper, M.bitumen, .35), rim: BRASS }); return; }
    fade(g, much, () => { line(g, [[x + u * far, y + w * far], [x + u * (far + l), y + w * (far + l)]], 15, mix(M.jasper, M.bitumen, .3)); line(g, [[x + u * far, y + w * far], [x + u * (far + 24), y + w * (far + 24)]], 15, BRASS); });
  },

  act(s, a, ctx) {
    if (this.status(s)) return false; const v = ctx.v; if (a.step) return this.whole(s, a, ctx);
    if (s.go) { if (v.tk !== undefined || a.type === 'drag' && a.phase !== 'start') return false; v.tk = ctx.now; return true; }      // saved while they rolled, and opened again: they roll on
    if (a.type === 'drag') {
      if (a.x == null || a.x0 == null || a.phase === 'start') return false; const dx = a.x0 - a.x, dy = a.y0 - a.y, l = hypot(dx, dy), f = clamp((l - DEAD) / PULL), p = l > DEAD ? 1 : 0, to = p ? atan2(dx, -dy) : s.a;
      if (a.phase === 'end') { if (p) return this.shoot(s, to, f, ctx); if (!s.p) return false; s.p = s.f = 0; return true; }
      if (p === s.p && f === s.f && to === s.a) return false; if (f >= 1 && s.f < 1) ctx.sound('tick'); s.p = p; s.f = f; s.a = to; return true;
    }
    if (a.type === 'tap') {
      if (a.x == null) return false; const x = a.x - s.b[0][0], y = a.y - s.b[0][1]; if (a.slot === 'b0' || hypot(x, y) < R * 1.1) return this.shoot(s, s.a, s.g, ctx); const at = a.slot && here(s, +a.slot.slice(1)) ? s.b[+a.slot.slice(1)] : null, to = at ? atan2(at[0] - s.b[0][0], s.b[0][1] - at[1]) : atan2(x, -y); if (a.y < 135 || abs(to - s.a) < 1e-6) return false; s.a = to; s.p = 0; ctx.sound('tick'); return true;
    }
    if (a.type !== 'key') return false; const k = a.key;
    if (k === 'left' || k === 'right') { s.a += (k === 'left' ? -1 : 1) * (a.again ? .03 : .012); s.p = 0; return true; }
    if (k === 'up' || k === 'down') { const g = clamp(Math.round(s.g * 10 + (k === 'up' ? 1 : -1)) / 10, .1, 1); if (g === s.g) return false; s.g = g; s.p = 0; ctx.sound('tick'); return true; }
    return k === 'space' || k === 'enter' ? this.shoot(s, s.a, s.g, ctx) : false;
  },
  shoot(s, a, f, ctx) {
    const v = ctx.v, w = push(f); s.b[0][2] = sin(a) * w; s.b[0][3] = -cos(a) * w; s.a = a; s.f = f; s.p = 0; s.go = 1; s.t = 0; s.left--; s.run = 0; v.cue = { t0: ctx.now, x: s.b[0][0], y: s.b[0][1], a, f }; v.tk = ctx.now; ctx.sound('slide'); return true;
  },
  /** A whole shot at once, until everything lies still: how it plays itself. */
  whole(s, a, ctx) { if (!s.go) this.shoot(s, a.a ?? s.a, a.f ?? .5, ctx); const r = new Roll(s), see = witness(s, ctx); let k = 0; while (r.step(see) && k++ < 2500); r.give(s); ended(s, ctx.v, ctx.now); return true; },
  tick(s, dt, ctx) {
    if (!s.go || this.status(s)) return false; const v = ctx.v, r = new Roll(s), see = witness(s, ctx), n = s.in.length + s.w; v.tk = ctx.now; s.t += min(dt, 100); let go = 1; const x = Float64Array.from(r.x), y = Float64Array.from(r.y);
    while (s.t >= DT && go) { s.t -= DT; go = r.step(see); for (let i = 0; i < r.n; i++) if (r.on[i] && (r.x[i] !== x[i] || r.y[i] !== y[i])) this.turn(v, i, r.x[i] - x[i], y[i] - r.y[i], r.m[i], r.u[i], -r.v[i]), x[i] = r.x[i], y[i] = r.y[i]; }
    r.give(s); if (!go) ended(s, v, ctx.now); return !go || s.in.length + s.w !== n;
  },
  /** A ball has rolled this far, and goes on at this speed: so it lies now. */
  turn(v, i, dx, dy, m, u, w) {
    let q = by(rolled(dx, dy), lies(v, i)); const d = coast(m), l = hypot(dx, dy); if (d < 1100) { const e = m ? rolled(-u / m * d, -w / m * d) : UP; q = between(q, e, l / (l + d)); } v.q[i] = q;
  },
  status: s => (!left(s) ? 'won' : s.left <= 0 && !s.go ? 'lost' : null),

  boon(s, id, ctx) {
    const i = +id.slice(1); s.p = 0; if (!i) { s.left += 2; return 'The white ball brings two more shots.'; } if (!here(s, i)) { s.left++; return 'It lies in its cup already, and brings one more shot.'; }
    const h = mouth(s, i), b = s.b[i]; const [lx, ly] = LIPS[h], go = clamp(hypot(lx - b[0], ly - b[1]) * 1.7, 200, 900); (ctx.v.fall ||= {})[i] = { t0: ctx.now, go, sx: b[0], sy: b[1], x: lx, y: ly, h, q: rolled(lx - b[0], b[1] - ly) }; b[2] = b[3] = 0; s.in.push(i); ctx.v.lit = { t0: ctx.now + go, h }; return `The ${NAMES[s.c[i - 1]]} ball rolls into the nearest pocket.`;
  },
  /** The ball you touched last, or the one that is nearest to a mouth. */
  wound(s) { if (s.hit && here(s, s.hit)) return 'b' + s.hit; let at = 0, best = 1e9; for (let i = 1; i < s.b.length; i++) if (here(s, i)) { const [a, b] = HOLES[mouth(s, i)], d = hypot(s.b[i][0] - a, s.b[i][1] - b); if (d < best) { best = d; at = i; } } return 'b' + at; },
  /** The ball rolls in, and so that there is a game again, some of the others come back to the table. */
  revive(s, id = this.wound(s), ctx) {
    const i = +id.slice(1), rolls = i && here(s, i), v = ctx.v; if (s.go) ended(s); let back = 0;
    while (left(s) - (rolls ? 1 : 0) < 4 && s.in.length) { let k = s.in.length - 1; if (s.in[k] === i && k) k--; const j = s.in.splice(k, 1)[0], at = SPOTS.find(([x, y]) => free(s, x, y, j)); s.b[j] = [...at, 0, 0]; if (v.fall) delete v.fall[j]; if (v.q) delete v.q[j]; (v.up ||= {})[j] = ctx.now + 120 * back++; }
    if (rolls) this.boon(s, id, ctx); const k = left(s) + 3; s.left = max(s.left, k); s.most = max(s.left, cups(s)); s.p = 0; s.hit = 0; s.a = facing(s);
    const more = back ? `${back === 1 ? 'one' : COUNT[back]} ${rolls ? back === 1 ? 'other' : 'others' : back === 1 ? 'ball' : 'balls'} ${back === 1 ? 'is' : 'are'} back on the table` : '', shots = `you have ${COUNT[k]} shots`;
    return rolls ? `The ${NAMES[s.c[i - 1]]} ball rolls into the nearest pocket${back ? ', ' + more + ',' : ''} and ${shots}.` : back ? `${more[0].toUpperCase() + more.slice(1)} and ${shots}.` : `Y${shots.slice(1)}.`;
  },
  stake(s, id) { const i = +id.slice(1); return !i ? 'you have two more shots' : here(s, i) ? 'this ball rolls into the nearest pocket' : 'you have one more shot'; },

  /** Every ball and every mouth: how the white one would have to come, whether it can, and then the real thing, the easiest first. */
  auto(s) {
    if (this.status(s)) return null; if (s.go) return { type: 'tap', step: 1, x: 500, y: 560 }; const [x, y] = s.b[0], list = [], r = new Roll(s);
    for (let i = 1; i < s.b.length; i++) if (here(s, i)) LIPS.forEach(([lx, ly], h) => {
      const [bx, by] = s.b[i], d = hypot(lx - bx, ly - by), p = (lx - bx) / d, q = (ly - by) / d, gx = bx - p * 2 * R, gy = by - q * 2 * R, w = hypot(gx - x, gy - y) || 1, c = ((gx - x) * p + (gy - y) * q) / w; if (c < .2 || h % 3 === 1 && abs(q) < .45) return;
      list.push({ i, h, a: atan2(gx - x, y - gy), c, hard: (d + 60) * (w + 120) / c / c, f: clamp(((d + w * .8) / 2700 / c) ** .8 + .1, .15, 1) });
    });
    list.sort((a, b) => a.hard - b.hard); let best = null, top = -1e9, seen = 0;
    for (const o of list.slice(0, 14)) for (const f of [o.f, min(1, o.f * 1.5)]) { const t = tried(s, o.a, f, r), w = t.n * 10 - t.w * 14 - o.hard / 2e5; if (w > top) { top = w; best = { ...o, f }; } if (t.n && !t.w && ++seen > 3) return this.idea(s, best); }
    if (top < 5) for (let k = 0; k < 40; k++) { const a = (k * .618 % 1) * TAU, f = .55 + .4 * (k % 3) / 2, t = tried(s, a, f, r), w = t.n * 10 - t.w * 14 - 1; if (w > top) { top = w; best = { i: sight(s, a, f).hit || 1, a, f }; } if (t.n && !t.w) break; }
    return this.idea(s, best || { i: s.b.findIndex((b, i) => i && here(s, i)), a: s.a, f: .6 });
  },
  idea: (s, o) => ({ type: 'drag', phase: 'end', step: 1, a: o.a, f: o.f, slot: 'b' + o.i, x: s.b[o.i][0], y: s.b[o.i][1], x0: s.b[0][0], y0: s.b[0][1] }),
  sign(g, ink, gap) { disc(g, 500, 700, 170, ink); disc(g, 250, 330, 130, ink); disc(g, 560, 270, 130, ink); disc(g, 800, 500, 130, ink); ring(g, 500, 700, 95, 34, gap); },
};
const SPOTS = [[500, 330], [390, 400], [610, 400], [500, 470], [280, 330], [720, 330], [280, 520], [720, 520], [390, 560], [610, 560], [180, 420], [820, 420], [180, 640], [820, 640]];      // where they come back
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
/** Nothing touches anything when it is laid out. */
function loose(s) { for (let k = 0; k < 40; k++) { let ok = 1; for (let i = 0; i < s.b.length; i++) for (let j = i + 1; j < s.b.length; j++) { const p = s.b[i], q = s.b[j], dx = q[0] - p[0], dy = q[1] - p[1], l = hypot(dx, dy) || 1, d = 2 * R + .6 - l; if (d > 0) { ok = 0; for (const [o, w] of [[p, -1], [q, 1]]) { o[0] += w * dx / l * (d / 2 + .05); o[1] += w * dy / l * (d / 2 + .05); } } } if (ok) break; } }
/** Towards the middle of what is still there. */
function facing(s) { let x = 0, y = 0, n = 0; s.b.forEach((b, i) => { if (i && here(s, i)) { x += b[0]; y += b[1]; n++; } }); return n ? atan2(x / n - s.b[0][0], s.b[0][1] - y / n) : 0; }
