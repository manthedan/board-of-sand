// Rally. Two shields, a ball of fire between them, and behind each shield five gates with a world in each.
// The one at the far end is a person: they look late, aim for the gate you are far from, tire when it goes on for long, and have not the arms for a sharp angle.
// Time goes in steps of four milliseconds and what is left over is kept, so a slow screen and a fast one see the same rally.
import { M, Rng, clamp, lerp, ss, tray, tile, rosette, disc, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const { abs, min, max, sin, cos, hypot, sqrt, round, PI, atan2, sign } = Math;
const DT = 4, R = 17, WALL = 42, GATE = 148, PIER = 30, FAR = 190, NEAR = 810, UP = 236, DOWN = 764, THICK = 26, HALF = 46;      // the ball; the frame; a gate and what stands between two; where the gates begin, up there and down here; where the shields run, and how thick they are; half a pillar
const FLAT = .40, WIDE = 57 * PI / 180, REACH = 4.2;      // the least the ball ever climbs or falls; how far aside the rim of a shield throws it; units a millisecond a shield follows a finger
const LINE = [DOWN, UP], gateX = i => WALL + 3 + PIER + i * (GATE + PIER) + GATE / 2, standing = a => a.reduce((n, h) => n + (h > 0), 0), over = s => !standing(s.g[0]) || !standing(s.g[1]);
const half = (s, k) => (k ? lerp(62, 86, s.h) : lerp(104, 66, s.h)), pace = s => lerp(.40, .60, s.h) * (1 + .055 * min(s.c, 20)), reach = (s, k, x) => clamp(x, WALL + half(s, k), 1000 - WALL - half(s, k));
const POSTS = [[], [[500, 500]], [[290, 500], [710, 500]], [[230, 500], [500, 500], [770, 500]]], posts = s => POSTS[s.a.length], dice = s => { const r = new Rng(s.z), x = r.f(); s.z = r.a >>> 0; return x; };

/* ---------- the flight ---------- */
function send(s, a) { a = clamp(a, -1.1, 1.1); s.dx = sin(a); s.dy = cos(a) * (s.dy < 0 ? -1 : 1); }
/** It never runs level from side to side. */
function level(s) { const l = hypot(s.dx, s.dy) || 1; s.dx /= l; s.dy /= l; if (abs(s.dy) < FLAT) { s.dy = s.dy < 0 ? -FLAT : FLAT; s.dx = sign(s.dx || 1) * sqrt(1 - FLAT * FLAT); } }
/** One step of the ball. see: whoever wants to know. blind: somebody who does not reckon with the pillars. Gives 0, or what it met: 1 your shield, 2 theirs, 4 a gate, 8 a pillar. */
function one(s, see, only) {
  const l = pace(s) * DT, was = s.dy; let met = 0; s.x += s.dx * l; s.y += s.dy * l; if (only !== 'blind') for (let i = 0; i < s.a.length; i++) s.a[i] += s.w0[i] * DT;
  if (s.x < WALL + R && s.dx < 0 || s.x > 1000 - WALL - R && s.dx > 0) { s.dx = -s.dx; see?.wall(s); }
  if (only !== 'blind' && abs(s.y - 500) < 90) posts(s).forEach(([X, Y], i) => {
    const c = cos(s.a[i]), n = sin(s.a[i]), dx = s.x - X, dy = s.y - Y, u = c * dx + n * dy, w = c * dy - n * dx, cu = clamp(u, -HALF, HALF), cw = clamp(w, -HALF, HALF); let a = u - cu, b = w - cw, d = hypot(a, b); if (d >= R) return; if (d < 1e-6) { if (HALF - abs(u) < HALF - abs(w)) { a = sign(u) || 1; b = 0; } else { a = 0; b = sign(w) || 1; } d = 1; }
    const nx = (c * a - n * b) / d, ny = (n * a + c * b) / d, q = s.dx * nx + s.dy * ny; if (q >= 0) return; s.dx -= 2 * q * nx; s.dy -= 2 * q * ny; level(s); met = 8; see?.post(s, i);
  });
  if (only) return met; const k = s.dy > 0 ? 0 : 1, to = k ? -1 : 1, d = s.x - s.p[k], H = half(s, k), face = LINE[k] - to * (THICK / 2 - 10 * (d / H) ** 2);      // the shield is bent, and that is why it throws the ball aside
  if ((s.y + to * R - face) * to >= 0 && (s.y - LINE[k]) * to < THICK && abs(d) < H + R * .7) { const a = WIDE * d / (H + R * .5) + clamp(s.u[k] * .22, -.26, .26); s.y = face - to * R; s.dy = -to; s.dx = 0; send(s, abs(a) < .03 ? .03 * (a < 0 ? -1 : 1) : a); s.c++; see?.shield(s, k); return k ? 2 : 1; }
  const at = k ? FAR : NEAR; if ((s.y + to * R - at) * to >= 0) {
    const i = clamp(Math.floor((s.x - WALL - 3 - PIER / 2) / (GATE + PIER)), 0, 4); if (abs(s.x - gateX(i)) > GATE / 2) { s.y = at - to * R; s.dy = -s.dy; see?.wall(s); return met; }      // between two gates stands a pier, and that throws it back
    let g = -1; for (const j of [0, 1, 2, 3, 4]) if (s.g[k][j] > 0 && (g < 0 || abs(j - i) < abs(g - i) || abs(j - i) === abs(g - i) && (s.x - gateX(i)) * (j - i) > 0)) g = j;      // where a gate has fallen already the ball goes through, and takes the nearest from behind
    s.g[k][g]--; s.last[k] = g; see?.gate(s, k, g, !s.g[k][g]); serve(s, k, 800); return 4;
  }
  return met;
}
/** The ball lies on somebody's shield. wait: so long, or until you throw it. */
function serve(s, k, wait) { s.on = k; s.wait = wait; s.c = 0; s.k = 0; }
const held = s => [s.p[s.on], LINE[s.on] + (s.on ? 1 : -1) * (THICK / 2 + R)];
/** Where a throw from here should go: at a gate that still stands, not where the other one waits. */
function aim(s, k) { let best = 0, top = -1e9; for (let i = 0; i < 5; i++) if (s.g[1 - k][i] > 0) { const x = gateX(i), w = abs(x - s.p[1 - k]) - abs(x - s.p[k]) * .5; if (w > top) { top = w; best = x; } } return clamp(atan2(best - s.p[k], 540), -.8, .8); }
function hurl(s, see) { const k = s.on, a = aim(s, k); [s.x, s.y] = held(s); s.dy = k ? 1 : -1; send(s, a); s.on = -1; s.wait = 0; if (!k) look(s); see?.shield(s, k); }
/** Where the ball will come down at a shield, as far as somebody can tell. */
function foresee(s, k, blind) { const c = { ...s, a: s.a.slice() }, to = k ? -1 : 1; for (let i = 0; i < 700; i++) { if ((c.y - LINE[k]) * to + R + THICK / 2 >= 0) return c.x; one(c, null, blind ? 'blind' : 'air'); if (c.dy * to < 0) return null; } return c.x; }

/* ---------- the one up there ---------- */
const tired = s => 1 + .05 * s.c, late = s => lerp(430, 130, s.h) * tired(s);
const look = s => { s.k = late(s); };      // so long until they have seen it
/** They have seen it: this is where they will stand, and with which part of the shield they mean to hit it. The nearer the ball, the better they judge. */
function think(s) {
  const x = foresee(s, 1, s.h < .45); s.k = late(s) * 1.25; if (x === null) return; const left = clamp((s.y - UP) / 520), miss = (dice(s) + dice(s) - 1) * lerp(150, 46, s.h) * tired(s) * (.25 + left), open = [0, 1, 2, 3, 4].filter(i => s.g[0][i] > 0);
  let i = open[dice(s) * open.length | 0]; if (dice(s) < lerp(.15, .9, s.h)) for (const j of open) if (abs(gateX(j) - s.p[0]) > abs(gateX(i) - s.p[0])) i = j;
  s.f = reach(s, 1, x - clamp(atan2(gateX(i) - x, 560) / WIDE, -.8, .8) * half(s, 1) * .9 + miss);
}
function walk(s) {
  if (s.on < 0 && s.dy < 0) { if ((s.k -= DT) <= 0) think(s); } else if (s.on < 0) s.f = lerp(s.f, 500, .004 * lerp(.4, 1, s.h)); else if (s.on === 1) s.f = lerp(s.f, reach(s, 1, 500 + (s.z % 400) - 200), .01);
  const most = lerp(.27, .80, s.h) / sqrt(tired(s)), v = clamp((s.f - s.p[1]) * .012, -most, most); s.u[1] += clamp(v - s.u[1], -.012, .012); s.p[1] = reach(s, 1, s.p[1] + s.u[1] * DT);
}
/** One step of everything. to: where your hand is, or null; key: which way a key is held. */
function beat(s, see, key) {
  const from = s.p[0]; if (key) { s.v = clamp(s.v + key * .0105 * DT, -1.5, 1.5); if (s.v * key < 0) s.v = key * .2; s.p[0] = reach(s, 0, from + s.v * DT); s.to = s.p[0]; } else { s.v = 0; s.p[0] = from + clamp(s.to - from, -REACH * DT, REACH * DT); }
  s.u[0] = lerp(s.u[0], (s.p[0] - from) / DT, .14); walk(s); if (s.on >= 0) { for (let i = 0; i < s.a.length; i++) s.a[i] += s.w0[i] * DT; if (s.wait > 0 && (s.wait -= DT) <= 0) hurl(s, see); return 0; }
  const up = s.dy < 0, met = one(s, see); if (s.on < 0 && s.dy < 0 && (!up || met === 8)) look(s); return met;
}
const rest = s => { serve(s, 0, -1); s.v = 0; s.u = [0, 0]; s.to = s.p[0]; s.r = 0; };

/* ---------- looks ---------- */
const BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), FIRE = mix(M.jasper, M.shell, .45), HUE = [M.lapis, M.carnelian], STONE = mix(M.slate, M.shell, .42), DUST = mix(M.jasper, M.shell, .6), LAST = 1000;
const floor = pal => mix(mix(mix(M.slate, M.lapis, .22), pal.tint, .04), M.bitumen, .42), metal = k => (k ? mix(BRONZE, M.carnelian, .30) : mix(BRONZE, M.gold, .35));
/** A gate bursts: its glazed bricks fly into the field, and the clay in them is still hot. */
function burst(v, now, k, i, x, y) {
  const L = v.bits ||= [], to = k ? 1 : -1, X = gateX(i); if (L.length > 130) L.splice(0, 60); v.dust = [-1, 0, 1].map(q => ({ t0: now + 40 * abs(q), x: X + q * 44, y: y + to * 34 * (1 - abs(q)), s: 170, a: (v.luck = (v.luck || 0) + 1) % 7 })); v.hit = now;
  for (let q = 0; q < 34; q++) { const h = luck(v), big = q < 18, A = X + (h() - .5) * GATE * .9, B = y + (h() - .5) * GATE * .9, a = atan2(B - (y - to * 90), A - x) + (h() - .5), f = (big ? .10 : .16) + .24 * h(); L.push({ t0: now, x: A, y: B, dx: cos(a) * f, dy: sin(a) * f + to * .06, up: .14 + .40 * h(), a: h() * 6, w: (h() - .5) * .022, s: big ? 26 + 26 * h() : 10 + 10 * h(), c: q % 4 === 3 ? mix(M.jasper, M.bitumen, .4) : q % 7 === 1 ? M.gold : HUE[k], hot: q % 4 === 3 ? 3 : .9 }); }
}
const luck = v => { let n = 0; v.luck = (v.luck || 0) + 1; return () => { const e = sin((++n * 7.7 + v.luck) * 91.7) * 43758.5; return e - Math.floor(e); }; };
function flown(b, now) { const t = now - b.t0, G = .0022, T = 2 * b.up / G, u = t < T ? t : t - T, up = t < T ? b.up : b.up * .3, on = t < T ? t : T + (t - T) * .3; return { x: clamp(b.x + b.dx * on, 50, 950), y: clamp(b.y + b.dy * on, 50, 950), z: max(0, up * u - G * u * u / 2), a: b.a + b.w * on, s: b.s * (1 - ss(LAST * .6, LAST, t)) }; }
const witness = ({ v, now, sound }) => ({
  wall() { sound('tick'); }, post(s, i) { sound('turn'); v.jolt = { t0: now, i }; }, shield(s, k) { sound('drop', { k: min(6, s.c >> 1) }); (v.dip ||= [])[k] = now; spray(v, now, s, 5); },
  gate(s, k, i, fell) { sound(k ? (fell ? 'dice' : 'place') : 'no'); v.blow = { t0: now, k, i }; v.hit = now; if (fell) burst(v, now, k, i, s.x, k ? FAR - 60 : NEAR + 60); else spray(v, now, s, 12); v.tail = []; },
});
function spray(v, now, s, n) { const L = v.bits ||= []; for (let q = 0; q < n; q++) { const h = luck(v), a = h() * 2 * PI, f = .08 + .22 * h(); L.push({ t0: now - 420, x: s.x, y: s.y, dx: cos(a) * f, dy: sin(a) * f, up: .1 + .2 * h(), a, w: .01, s: 9 + 8 * h(), c: FIRE, hot: 1.4 }); } v.hit = max(v.hit || 0, now - 300); }
const seen = s => { if (s.on >= 0) return held(s); const l = pace(s) * s.r; return [s.x + s.dx * l, s.y + s.dy * l]; }, dipped = (v, k, now) => { const t = now - (v.dip?.[k] ?? -1e9); return t >= 0 && t < 220 && !v.calm ? (k ? -9 : 9) * Math.exp(-t / 50) * cos(t / 26) : 0; };

export default {
  id: 'rally', name: 'Rally', age: 'New York, 1958',
  rule: 'Slide your shield under the fire to send it back. Every ball that gets past breaks a gate: break their five before they break yours.',
  boonRule: 'Win inside your gate and it stands whole again and stops one ball more, inside theirs and it falls, inside a pillar and their nearest gate cracks.',
  keys: ['left', 'right', 'a', 'd', 'space', 'up', 'enter'], press: true, noTween: true, against: true, cap: .8,

  init(rng, { hard }) {
    const mine = hard < .5 ? 2 : 1, theirs = hard > .8 ? 2 : 1, n = hard < .2 ? 2 : rng.pick([2, 3]), turn = lerp(.0003, .0011, hard); const s = { h: round(hard * 100) / 100, g: [Array(5).fill(mine), Array(5).fill(theirs)], full: [mine, theirs], p: [500, 500], u: [0, 0], v: 0, to: 500, f: 500, k: 0, x: 500, y: 700, dx: 0, dy: -1, c: 0, r: 0, on: 0, wait: -1, last: [2, 2], a: [], w0: [], z: rng.int(1e9) };
    for (let i = 0; i < n; i++) { s.a.push(round(rng.f() * 157) / 100); s.w0.push(round((i % 2 ? -1 : 1) * turn * (.7 + .6 * rng.f()) * 1e6) / 1e6); } s.p[1] = s.f = reach(s, 1, 500 + rng.range(-120, 120)); return s;
  },
  near(rng, o) { const s = this.init(rng, o), i = rng.int(5); s.g[1] = s.g[1].map((h, j) => (j === i ? 1 : 0)); for (let j = 0; j < 3; j++) s.g[0][rng.int(5)] = 1; return { s, home: 't' + i }; },

  live: (s, v, now) => now - (v.tk ?? -1e9) < 90 || now - (v.hit ?? -1e9) < LAST || now - (v.jolt?.t0 ?? -1e9) < 300,
  slots(s, pal, v, now) {
    const out = []; for (const k of [0, 1]) s.g[k].forEach((h, i) => { if (h > 0 || !k) out.push({ id: 'mt'[k] + i, x: gateX(i) - GATE / 2, y: k ? FAR - GATE : NEAR, s: GATE, tint: HUE[k], enter: 'none', label: !h ? 'a fallen gate of yours' : (k ? 'a gate of theirs' : 'a gate of yours') + (h < s.full[k] ? ', cracked' : h > s.full[k] ? ', barred' : ''), k, i, h, dim: h ? .7 : .12 }); });
    posts(s).forEach(([X, Y], i) => { const c = cos(s.a[i]) * HALF * 2, n = sin(s.a[i]) * HALF * 2; out.push({ id: 'p' + i, m: [c / 1000, n / 1000, -n / 1000, c / 1000, X - (c - n) / 2, Y - (n + c) / 2], tint: STONE, enter: 'none', label: 'a turning pillar', k: 2, i, h: 1 }); }); return out;
  },
  relief: { inset: .78 },
  /** A gate shakes when it is struck. */
  slot3(THREE, k, m, s, v, now) {
    const X = place(THREE, m, raised(v, k.id) * (k.k === 2 ? 92 : GATE) / 1000), b = k.k === 2 ? v.jolt : v.blow, t = b && b.i === k.i && (k.k === 2 || b.k === k.k) ? now - b.t0 : -1; if (t >= 0 && t < 300 && !v.calm) { X.elements[13] += (k.k === 1 ? 1 : -1) * .008 * Math.exp(-t / 70) * cos(t / 22); X.elements[12] += .003 * Math.exp(-t / 70) * sin(t / 17); } return X;
  },

  base(g, s, pal, v, now) {
    const F = floor(pal), stone = g.carve; if (stone) { g.at(-60, 50); g.fillStyle = F; g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint }); } else { tray(g, pal); g.fillStyle = F; g.fillRect(38, 38, 924, 924); }
    const c = mix(F, M.shell, .16); if (stone) { g.solid('rally field', { x: 500, y: 500, s: 916, z: -11, color: c, rim: BRONZE }); for (const k of [0, 1]) for (let i = 0; i < 6; i++) g.solid('rally pier', { x: WALL + 3 + PIER / 2 + i * (GATE + PIER), y: k ? FAR - GATE / 2 : NEAR + GATE / 2, s: GATE, z: -11, turn: k ? PI : 0, color: mix(pal.bg, pal.tint, .5), rim: BRONZE }); s.g[1].forEach((h, i) => { if (!h) g.solid('rally ruin', { x: gateX(i), y: FAR - GATE / 2, s: GATE, z: -11, turn: PI, color: mix(M.carnelian, M.bitumen, .3) }); if (!h) for (let q = 0; q < 7; q++) g.solid('bricks shard', { x: gateX(i) + 52 * sin(q * 2.4 + i * 1.7), y: FAR - 74 + 50 * cos(q * 4.1 + i), s: 24 + 5 * (q % 4), z: 4, turn: q * 1.9 + i, tilt: q, color: mix(M.carnelian, M.bitumen, .12 * (q % 3)) }); }); return; }
    if (fine(g, 60, 5)) { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(500, 500, 118, 0, 7); g.stroke(); line(g, [[44, 500], [956, 500]], 5, c); } g.fillStyle = mix(pal.bg, pal.tint, .45); for (const k of [0, 1]) for (let i = 0; i < 6; i++) g.fillRect(WALL + 5 + i * (GATE + PIER), k ? FAR - GATE : NEAR, PIER - 4, GATE);
  },
  cell(g, s, k, pal) {
    if (g.carve) { const turn = k.k === 1 ? PI : 0; if (k.k === 2) { g.solid('rally post', { z: -120, color: k.tint, rim: BRONZE }); [g.top, g.brim] = [600, 650]; } else if (!k.h) { g.solid('rally ruin', { z: -75, turn, color: mix(k.tint, M.bitumen, .45) }); [g.top, g.brim] = [60, 90]; } else { g.solid(k.h < s.full[k.k] ? 'rally cracked' : 'rally gate', { z: -75, turn, color: k.tint, rim: BRONZE }); if (k.h > s.full[k.k]) g.solid('rally bars', { z: -75, turn, color: M.gold }); [g.top, g.brim] = [255, 320]; } return; }
    tile(g, 0, 0, 1000, 1000, k.h ? k.tint : mix(k.tint, M.bitumen, .55), k.i, 40);
  },
  face(g, s, k, pal) {
    if (g.carve) { g.solid('ziggurat crumb', { z: 60, s: 60, color: k.tint }); return; } if (!fine(g, 1000, 18)) return; const e = k.k === 2 ? mix(k.tint, M.bitumen, .4) : k.h > s.full[k.k] ? M.gold : BRONZE; if (k.h) { g.strokeStyle = e; g.lineWidth = k.h > s.full[k.k] ? 80 : 44; g.strokeRect(85, 85, 830, 830); }
    if (k.h && k.k < 2 && k.h < s.full[k.k]) line(g, [[0, 380], [240, 440], [400, 300], [600, 560], [800, 500], [1000, 660]], 34, M.bitumen);
  },
  over(g, s, pal, v, now) {
    const stone = g.carve, [x, y] = seen(s), done = over(s);
    for (const k of [0, 1]) { const Y = LINE[k] + dipped(v, k, now), W = half(s, k) * 2; if (stone) g.solid('rally shield', { x: s.p[k], y: Y, s: W, z: -6, turn: (k ? PI : 0) - clamp(s.u[k] * .05, -.07, .07), color: metal(k), rim: k ? M.carnelian : M.lapis }); else { const t = k ? 1 : -1; g.fillStyle = metal(k); g.beginPath(); g.moveTo(s.p[k] - W / 2, Y - t * 11); g.quadraticCurveTo(s.p[k], Y + t * 33, s.p[k] + W / 2, Y - t * 11); g.quadraticCurveTo(s.p[k], Y + t * 2, s.p[k] - W / 2, Y - t * 11); g.fill(); if (fine(g, THICK, 6)) disc(g, s.p[k], Y + t * 5, 8, HUE[k]); } }
    if (stone) for (const k of [0, 1]) for (const e of [WALL + 14, 1000 - WALL - 14]) g.solid('flame', { x: e, y: (k ? FAR + 16 : NEAR - 14), s: 46, z: 34, color: FIRE });
    for (const b of v.bits || []) if (now >= b.t0 && now - b.t0 < LAST) { const p = flown(b, now); if (stone) g.solid('bricks shard', { x: p.x, y: p.y, s: p.s, z: p.z * 1.3 + 4, color: b.c, turn: p.a, tilt: p.a * 1.7, glow: b.hot * Math.exp(-(now - b.t0) / 260) }); else { const q = p.s * .5; poly(g, [0, 1, 2, 3].map(i => [p.x + cos(p.a + i * 1.6) * q, p.y - p.z * .25 + sin(p.a + i * 1.6) * q]), b.c); } }
    for (const f of v.dust || []) { const e = (now - f.t0) / LAST; if (e < 0 || e >= 1) continue; if (stone) g.solid('siege dust', { x: f.x, y: f.y - 20 * e, s: f.s * (.5 + .9 * sqrt(e)), z: 50 + 20 * e, glow: e + f.a, color: DUST }); else fade(g, .3 * (1 - e), () => disc(g, f.x, f.y, f.s * .5 * sqrt(e), DUST)); }
    if (done) return; if (!s.on && g.px > .3) { const a = aim(s, 0); for (let i = 0; i < 4; i++) { const d = 42 + i * 32, X = x + sin(a) * d, Y = y - cos(a) * d; if (stone) { g.at(26, 5); g.glow = 1.1 - i * .2; disc(g, X, Y, 6 - i * .8, M.gold); g.glow = 0; g.at(); } else disc(g, X, Y, 7 - i, mix(M.gold, pal.bg, i * .18)); } }
    const hot = s.on < 0 && now - (v.tk ?? -1e9) < 90 && !v.calm, tail = v.tail || [], q = s.wait > 0 && s.wait <= 800 ? ss(800, 480, s.wait) : 1 + .6 * clamp(s.c / 14);      // a new fire is lit on the shield
    if (stone) { if (hot) tail.forEach(([X, Y], i) => { const e = (i + 1) / tail.length; g.solid('bricks spark', { x: X, y: Y, s: 34 * e, z: 8 + 12 * (1 - e), color: FIRE, glow: (.3 + 1.5 * e * e) * q }); }); g.solid('bricks ball', { x, y, s: 2.5 * R * min(1, q), z: 3, turn: x * .012, color: FIRE, glow: 1.5 * q }); if (!hot) g.solid('flame', { x, y: y + 4, s: 78 * q, z: 18, color: FIRE }); g.solid('pool', { x, y, s: 250 * q + 1, z: 5, glow: 0 }); return; }
    if (hot && fine(g, R, 4)) tail.forEach(([X, Y], i) => { const e = (i + 1) / tail.length; fade(g, .5 * e, () => disc(g, X, Y, R * e * .9, M.jasper)); }); if (fine(g, R, 5)) { fade(g, .10, () => disc(g, x, y, R * 3.6, M.gold)); fade(g, .16, () => disc(g, x, y, R * 2.2, M.gold)); } disc(g, x, y, R, M.jasper); disc(g, x, y, R * .7, mix(M.gold, M.shell, .3));
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, see = witness(ctx), stale = v.tk === undefined && (s.on || s.wait > 0); if (stale) rest(s); if (a.step) return this.whole(s, a, see); const key = a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '', way = { left: -1, a: -1, right: 1, d: 1 }[key];
    if (way) { s.to = reach(s, 0, s.p[0] + way * (a.type === 'swipe' ? 220 : 34)); v.tk ??= ctx.now; if (!s.on && s.wait < 0) s.wait = 900; return true; }
    const at = a.x != null && (a.type === 'press' || a.type === 'tap'); if (!at && !['space', 'up', 'enter'].includes(key)) return stale; if (at) s.to = reach(s, 0, 500 + (a.x - 500) * 1.05); v.tk = ctx.now; if (!s.on && s.wait < 0) { if (at) s.wait = 220; else hurl(s, see); } else if (!s.on && !at) hurl(s, see); return true;
  },
  /** One exchange at once, up and back again, with your shield where a.x says it should be: how it plays itself. */
  whole(s, a, see) {
    if (!s.on) { s.p[0] = s.to = reach(s, 0, s.p[0]); hurl(s, see); } const had = standing(s.g[0]) * 9 + standing(s.g[1]) + s.g[0].reduce((x, y) => x + y) * 99; for (let k = 0; k < 4000; k++) { if (s.on < 0 && s.dy > 0) { const x = foresee(s, 0); if (x !== null) { const t = aim({ ...s, p: [x, s.p[1]] }, 0); s.to = reach(s, 0, x - t / WIDE * half(s, 0) * .8 + (a.off || 0)); } } const m = beat(s, see, 0); if (m === 1 || over(s) || m === 4 && s.g[0].reduce((x, y) => x + y) * 99 + standing(s.g[0]) * 9 + standing(s.g[1]) !== had) break; } return true;
  },
  tick(s, dt, ctx) {
    const v = ctx.v; if (over(s)) return false; if (ctx.now - (v.tk ?? ctx.now) > 600) { v.tk = ctx.now; v.tail = []; if (s.on || s.wait >= 0) { rest(s); return true; } return false; }      // you have been away: it waits on your shield
    if (!s.on && s.wait < 0 && !ctx.hands?.fingers?.length && abs(s.to - s.p[0]) < 1 && ctx.now - (v.still ??= ctx.now) > 1500) return false; v.tk = ctx.now; if (s.on || s.wait >= 0) v.still = undefined;
    const f = ctx.hands?.fingers?.at(-1), K = ctx.hands?.keys || {}, key = (K.right || K.d ? 1 : 0) - (K.left || K.a ? 1 : 0), see = witness(ctx); if (f) s.to = reach(s, 0, 500 + (f.x - 500) * 1.05); let did = false; s.r += min(dt, 100);
    while (s.r >= DT && !over(s)) { s.r -= DT; if (beat(s, see, key) === 4) did = true; } if (s.on < 0) { const l = v.tail ||= []; l.push([s.x, s.y]); if (l.length > 11) l.shift(); } if (did && over(s)) ctx.sound(standing(s.g[1]) ? 'no' : 'clear'); return did;
  },
  status: s => (!standing(s.g[1]) ? 'won' : !standing(s.g[0]) ? 'lost' : null),

  boon(s, id, ctx) {
    const v = ctx.v, i = +id.slice(1); rest(s); v.tk = undefined; if (id[0] === 'm') { s.g[0][i] = s.full[0] + 1; return 'Your gate stands whole again, and stops one ball more than the others.'; }
    if (id[0] === 't') { if (!s.g[1][i]) return 'That gate has fallen already.'; s.g[1][i] = 0; burst(v, ctx.now, 1, i, gateX(i), FAR - 60); return 'Their gate falls.'; }
    const x = posts(s)[i][0]; let g = -1; for (let j = 0; j < 5; j++) if (s.g[1][j] > 0 && (g < 0 || abs(gateX(j) - x) < abs(gateX(g) - x))) g = j; const fell = !--s.g[1][g]; if (fell) burst(v, ctx.now, 1, g, gateX(g), FAR - 60); v.blow = { t0: ctx.now, k: 1, i: g }; v.hit = ctx.now; return `The pillar turns its light on their nearest gate, and it ${fell ? 'falls' : 'cracks'}.`;
  },
  /** The gate through which the last ball came. */
  wound: s => 'm' + s.last[0],
  /** One more of yours stands again than they had left, from the one you went into; and whoever has fought that long is slower than before. */
  revive(s, id = this.wound(s), ctx) {
    const k = id[0], i = +id.slice(1), left = standing(s.g[1]); if (k === 't' && left > 1) this.boon(s, id, ctx); if (k === 'p' && (left > 1 || s.g[1].some(h => h > 1))) this.boon(s, id, ctx);
    const n = clamp(left + 1, 3, 5), at = k === 'p' ? 2 : i; [0, 1, 2, 3, 4].sort((a, b) => abs(a - at) - abs(b - at) || a - b).slice(0, n).forEach(j => { s.g[0][j] = s.full[0]; }); if (k === 'm') s.g[0][i]++; s.h = round(max(0, s.h - .3) * 100) / 100; rest(s); ctx.v.tk = undefined; return `${['', '', '', 'Three', 'Four', 'Five'][n]} of your gates stand again, and they are tired up there.`;
  },
  stake: (s, id) => (id[0] === 'm' ? 'your gate stands whole again and stops one ball more' : id[0] === 't' ? 'this gate of theirs falls' : 'their nearest gate cracks'),
  auto(s) { if (over(s)) return null; const x = s.on < 0 && s.dy > 0 ? foresee(s, 0) ?? s.p[0] : gateX([0, 1, 2, 3, 4].find(i => s.g[1][i] > 0)); return { type: 'tap', x: round(x), y: s.on < 0 && s.dy > 0 ? DOWN : FAR - GATE / 2, step: 1 }; },
  sign(g, ink) { g.fillStyle = ink; for (let i = 0; i < 3; i++) for (const y of [110, 780]) { rr(g, 140 + i * 250, y, 220, 110, 20); g.fill(); } rr(g, 480, 290, 300, 60, 30); g.fill(); rr(g, 220, 660, 300, 60, 30); g.fill(); disc(g, 470, 500, 70, ink); },
};
