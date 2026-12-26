// The crossing. A gazelle carries a tablet from the lower bank over the caravan road and the river to the temple.
// Nine rows of a hundred units: steps, three lanes of water, a strip of rest, three lanes of road, the bank.
// Where everything is follows from the time alone (s.t), so the same sums say what you see, what hits you, and what will be.
import { M, clamp, lerp, ss, tray, tile, disc, ring, line, poly, rr, mix, shade, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

const H = 150, DT = 10, DIE = 900, HOME = 380, CY = 48000;      // one hop; one beat of the clock; how long a fall is seen, and a tablet; every lane is back where it was after this long
const KEYS = ['right', 'down', 'left', 'up'], DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const X = c => 100 + 100 * c, Y = r => 100 + 100 * r, col = x => clamp(Math.round((x - 100) / 100), 0, 8);
const wet = r => r > 0 && r < 4, road = r => r > 4 && r < 8;
const EDGE = 9, LOW = 58, HIGH = 942;                           // the gates at both ends begin to swallow what comes nearer than this

/* ---------- what is on the move ---------- */
/** Its parts, from front to back: how far ahead of its middle, half as long as it is, and how wide the board on it. */
const PARTS = { donkey: [[0, 48, 64]], ox: [[54, 42, 0], [-44, 46, 84]], war: [[46, 40, 0], [-34, 38, 70]] };
const WIDE = { boat: 84, quffa: 66, goat: 68, raft: 84 };
const chains = {};
const parts = l => PARTS[l.k] || (chains[l.k + l.n] ||= Array.from({ length: l.n }, (_, j) => [((l.n - 1) / 2 - j) * 100, 50, WIDE[l.k]]));
const wrap = (u, L) => ((u + 200) % L + L) % L - 200;
/** Where part j of thing i is at time t. */
const at = (l, i, j, t) => wrap(l.o[i] + l.p + (l.f ? 0 : l.v * t / 1000) + Math.sign(l.v) * parts(l)[j][0], l.L);
/** Near a gate it goes down into it: where it is seen, and how much of it is left. */
function seen(u, h) { const a = u < 500 ? u : 1000 - u, k = clamp(1 - (h + EDGE - a) / (1.45 * h)), x = k < 1 ? EDGE + h * k : a; return [u < 500 ? x : 1000 - x, k]; }
/** What swims comes up, rests, and goes down again: 0 up, 1 under water. A little before it does, it trembles. */
const SPAN = 8000, UP = 4700, DOWN = 900, UNDER = 1500;
function deep(l, i, t) { if (l.f || !l.w || l.w[i] < 0) return 0; const a = (t + l.w[i]) % SPAN; return a < UP ? 0 : a < UP + DOWN ? ((a - UP) / DOWN) ** 1.6 : a < UP + DOWN + UNDER ? 1 : 1 - ss(0, SPAN - UP - DOWN - UNDER, a - UP - DOWN - UNDER); }
const uneasy = (l, i, t) => { if (l.f || !l.w || l.w[i] < 0) return 0; const a = (t + l.w[i]) % SPAN; return a > UP - 900 && a < UP + DOWN ? ss(UP - 900, UP - 300, a) : 0; };
const isGoat = (l, i) => l.k === 'quffa' && l.w[i] >= 0;

/** What floats at x in this lane, no further off than reach. */
function floats(s, r, x, t, reach) {
  const l = s.l[r]; let best = null, d = reach;
  for (let i = 0; i < l.o.length; i++) { if (deep(l, i, t) > .5) continue; for (let j = 0; j < l.n; j++) { const u = at(l, i, j, t), q = Math.abs(u - x); if (q <= d && u > LOW && u < HIGH) { d = q; best = [i, j, u]; } } }
  return best;
}
/** Does something on this lane of the road touch who stands at x? more: how much air we would like to have. */
function hit(l, x, t, more = 0) {
  for (let i = 0; i < l.o.length; i++) for (let j = 0, P = parts(l); j < P.length; j++) if (Math.abs(at(l, i, j, t) - x) < P[j][1] + 14 + more) return true;
  return false;
}

/* ---------- the gazelle ---------- */
const start = () => ({ r: 8, x: X(4), i: -1, j: 0, h: 0, fr: 8, fx: X(4), d: 3, w: 0 });
const goalX = (s, m, t) => (m.i >= 0 ? at(s.l[m.r], m.i, m.j, t) : m.x);
/** Where it is, across. h: what is left of its hop. */
function here(s, m, t) { const x = goalX(s, m, t); return m.h > 0 ? lerp(m.fx, x, 1 - m.h / H) : x; }
const niche = (s, x, reach) => s.c.findIndex((c, k) => !s.n[k] && Math.abs(X(c) - x) <= reach);
const free = s => s.n.filter(x => !x).length;
const over = s => s.lives <= 0 || !free(s);
/** Where a hop would end. null: there is no such way. w: in the water. */
function aim(s, m, d, t) {
  const r = m.r + DY[d], x = goalX(s, m, t); if (r > 8) return null;
  if (d & 1) {
    if (!r) { const k = niche(s, x, 58); return k < 0 ? null : { r, x: X(s.c[k]), i: -1, j: 0, w: 0 }; }
    if (!wet(r) || s.l[r].f) return { r, x: X(col(x)), i: -1, j: 0, w: 0 };
    const f = floats(s, r, x, t + H, 72) || floats(s, r, x, t, 52); return f ? { r, x: 0, i: f[0], j: f[1], w: 0 } : { r, x: Math.round(x), i: -1, j: 0, w: 1 };
  }
  if (m.i >= 0) { const to = x + 100 * DX[d], f = floats(s, r, to, t, 45); return f ? { r, x: 0, i: f[0], j: f[1], w: 0 } : to < 40 || to > 960 ? null : { r, x: Math.round(to), i: -1, j: 0, w: 1 }; }
  const c = col(m.x) + DX[d]; return c < 0 || c > 8 ? null : { r, x: X(c), i: -1, j: 0, w: 0 };
}
/** A press. During a hop it is kept for the next one. */
function go(s, d, ctx) {
  if (over(s)) return false; const v = ctx.v; v.tk = ctx.now;
  if (s.z > 260 || s.z && s.why) return false;
  if (s.z || s.m.h) { s.q = d; s.go = 1; return true; }
  return hop(s, d, ctx);
}
function hop(s, d, ctx) {
  const m = s.m, to = aim(s, m, d, s.t); if (!to) { ctx.v.bump = [ctx.now, d]; ctx.sound('no'); return false; }
  s.m = { ...to, h: H, fr: m.r, fx: Math.round(goalX(s, m, s.t) * 10) / 10, d }; s.go = 1; ctx.sound(d === 3 ? 'place' : 'tick', { k: 8 - to.r }); return true;
}
function fall(s, k, ctx) { const m = s.m; s.why = { k, r: m.h > H / 2 ? m.fr : m.r, x: Math.round(here(s, m, s.t)), d: m.d }; s.z = DIE; s.q = -1; s.lives--; ctx.v.fell = ctx.now; ctx.sound(k === 'hit' ? 'no' : 'drop'); }
/** One beat. */
function beat(s, d, ctx) {
  s.t += d; const m = s.m;
  if (s.z) { s.z = Math.max(0, s.z - d); if (!s.z && !over(s)) { s.why = null; s.m = start(); ctx.v.born = ctx.now; if (s.q >= 0) { const q = s.q; s.q = -1; hop(s, q, ctx); } } return; }
  if (m.h) {
    m.h = Math.max(0, m.h - d);
    if (!m.h) {
      if (m.w) return fall(s, 'wet', ctx);
      if (!m.r) { const k = s.c.findIndex(c => Math.abs(X(c) - m.x) < 9); s.n[k] = 1; s.z = HOME; s.q = -1; ctx.v.laid = { k, at: ctx.now }; ctx.sound('clear', { k: s.n.length - free(s) }); return; }
    }
  }
  const p = 1 - m.h / H, r = p < .2 ? m.fr : p > .8 || !m.h ? m.r : 0;      // in the middle of a leap nothing on the ground can touch it
  if (road(r)) { if (hit(s.l[r], here(s, m, s.t), s.t)) return fall(s, 'hit', ctx); }
  else if (!m.h && m.i >= 0) { const u = goalX(s, m, s.t); if (u < LOW || u > HIGH) return fall(s, 'swept', ctx); if (deep(s.l[m.r], m.i, s.t) > .55) return fall(s, 'wet', ctx); }
  if (!m.h && s.q >= 0) { const q = s.q; s.q = -1; hop(s, q, ctx); }
}
function run(s, ms, ctx) { for (; ms > 0 && !over(s); ms -= DT) beat(s, Math.min(ms, DT), ctx); }

/* ---------- looking ahead ----------
   Every hop that can be made, step after step of time, until one ends in an empty niche. */
const Q = 75;
function plan(s, air = 9, most = 240) {
  let m = s.m; if (s.z || !m.r) m = start(); else if (m.w) return null; else if (m.h) m = { ...m, h: 0 };
  const t0 = s.t + (s.z || s.m.h + (s.m.r ? 0 : HOME)), rows = Array.from({ length: most + 30 }, () => []), done = new Set(), T = k => t0 + k * Q;
  const place = q => (q.i >= 0 ? q.r * 100 + q.i * 10 + q.j : q.r * 100 + 90 + col(q.x)), put = (q, k, from, d) => { const id = place(q) * 1000 + k; if (done.has(id) || k >= most) return; done.add(id); rows[k + 2 * q.r]?.push({ q, k, from, d }); };
  const fine = (q, k) => { const t = T(k); if (road(q.r)) return !hit(s.l[q.r], q.x, t + Q / 2, air + Math.abs(s.l[q.r].f ? 0 : s.l[q.r].v) * Q / 2000); if (q.i < 0) return true; const u = at(s.l[q.r], q.i, q.j, t + Q); return u > LOW + 14 && u < HIGH - 14 && deep(s.l[q.r], q.i, t + Q) < .3; };
  put(m, 0, null, -1);
  for (const row of rows) for (let e; (e = row.pop());) {
    const { q, k } = e; if (!q.r) { let a = e; while (a.from.from) a = a.from; return { d: a.d, wait: a.from.k0 * Q + t0 - s.t, to: a.q, k }; }
    if (!fine(q, k)) continue;
    for (const d of [3, 0, 2, 1]) {
      const to = aim(s, q, d, T(k)); if (!to || to.w) continue;
      if (road(to.r)) { const l = s.l[to.r], a = air + (l.f ? 0 : Math.abs(l.v) * Q / 2000); if (hit(l, to.x, T(k) + 1.8 * Q, a) || !(d & 1) && hit(l, q.x, T(k), a)) continue; }
      put(to, k + 2, { from: e.from, d: e.d, q, k0: k }, d);
    }
    if (rows[k + 1 + 2 * q.r]) { const id = place(q) * 1000 + k + 1; if (!done.has(id) && k + 1 < most) { done.add(id); rows[k + 1 + 2 * q.r].push({ ...e, k: k + 1 }); } }
  }
  return null;
}

/** No way through in sight: whatever keeps it on its feet for longest. */
function dodge(s) {
  const m = s.m, last = q => { for (let t = 0; t < 1500; t += 50) { const T = s.t + (q === m ? 0 : H) + t; if (road(q.r) ? hit(s.l[q.r], q.x, T, 4) : q.i >= 0 && (at(s.l[q.r], q.i, q.j, T) < LOW + 8 || at(s.l[q.r], q.i, q.j, T) > HIGH - 8 || deep(s.l[q.r], q.i, T) > .4)) return t; } return 1500; };
  let d = -1, top = last(m) + 60; for (const e of [3, 0, 2, 1]) { const q = aim(s, m, e, s.t), n = q && !q.w ? last(q) : -1; if (n > top) { top = n; d = e; } } return d;
}

/** Is there a way at every moment? The road and the river are looked at by themselves, since on the strip between them anyone can wait as long as they like; every step of a whole cycle, backwards.
    Says how long you would have to wait at the worst, for the road and for the niche that is hardest to reach. */
const S = 200, K = CY / S;
const seat = new Float32Array(K * 24), wayR = new Uint8Array(K * 27), wayW = new Uint8Array(K * 24), open = new Uint8Array(K);
function longest(ok) { let run = 0, top = 0; for (let k = 0; k < 2 * K; k++) { if (ok(k % K)) run = 0; else if (++run > top) top = run; } return Math.min(top, K) * S; }
function waits(s) {
  // the road: 0 not here, 1 one can be here, 2 and from here one gets across
  for (let r = 5; r < 8; r++) for (let c = 0; c < 9; c++) for (let k = 0, l = s.l[r], a = Math.abs(l.v) * S / 2000; k < K; k++) wayR[((r - 5) * 9 + c) * K + k] = hit(l, X(c), (k + .5) * S, a) ? 0 : 1;
  const at2 = (r, c, k) => (r < 5 ? 1 : c < 0 || c > 8 ? 0 : wayR[((r - 5) * 9 + c) * K + k] === 2);
  for (let n = 2 * K - 1; n >= 0; n--) { const k = n % K, q = (k + 1) % K; for (let r = 5; r < 8; r++) for (let c = 0; c < 9; c++) { const i = ((r - 5) * 9 + c) * K + k; if (wayR[i] === 1 && (at2(r, c, q) || (r === 5 || wayR[((r - 6) * 9 + c) * K + k]) && at2(r - 1, c, q) || c && wayR[i - K] && at2(r, c - 1, q) || c < 8 && wayR[i + K] && at2(r, c + 1, q))) wayR[i] = 2; } }
  const roadWait = longest(k => { for (let c = 2; c < 7; c++) if (at2(7, c, (k + 1) % K) && wayR[(18 + c) * K + k]) return true; return false; });
  // the river: for every float, which niches can be reached from it
  const F = []; for (let r = 1; r < 4; r++) for (let i = 0; i < s.l[r].o.length; i++) for (let j = 0; j < s.l[r].n; j++) F.push([r, i, j]);
  if (F.length > 24) return [roadWait, 0];
  F.forEach(([r, i, j], f) => { const l = s.l[r]; for (let k = 0; k < K; k++) { const u = at(l, i, j, k * S); seat[f * K + k] = u > LOW + 12 && u < HIGH - 12 && deep(l, i, k * S) < .3 ? u : -999; wayW[f * K + k] = 0; } });
  for (let n = 2 * K - 1; n >= 0; n--) { const k = n % K, q = (k + 1) % K; F.forEach(([r, i, j], f) => {
    const u = seat[f * K + k], z = f * K + k; if (u < 0) return; let w = wayW[f * K + q];
    if (r === 1) s.c.forEach((c, b) => { if (Math.abs(X(c) - u) < 48) w |= 1 << b; });
    F.forEach(([R, I, J], e) => { if (R === r ? I === i && Math.abs(J - j) === 1 : R === r - 1) { const x = seat[e * K + q]; if (x > 0 && (R === r || Math.abs(x - u) < 48)) w |= wayW[e * K + q]; } }); wayW[z] = w;
  }); }
  open.fill(0); F.forEach(([r], f) => { if (r === 3) for (let k = 0; k < K; k++) if (seat[f * K + k] > 60) open[k] |= wayW[f * K + k]; });
  return [roadWait, Math.max(...s.c.map((_, b) => longest(k => open[k] >> b & 1)))];
}

/* ---------- dealing ---------- */
/** A lane: so many things of this kind, about this fast, evenly spread and then moved a little. air: at least this much between two. */
function lane(rng, k, n, v, sg, air, jig, N = 0) {
  let L = 1300, best = 1e9, m = 1; for (let q = 1; q < 24; q++) for (let x = 1240; x <= 1560; x += 40) { const e = Math.abs(x * q / (CY / 1000) - v); if (e < best - .5) { best = e; L = x; m = q; } }
  const l = { k, v: sg * L * m / (CY / 1000), L, o: [], n: N, p: rng.int(L), f: 0 }, P = parts(l), long = P[0][0] + P[0][1] + P.at(-1)[1] - P.at(-1)[0], room = Math.max(0, L / n - long - air) * jig;
  for (let i = 0; i < n; i++) l.o.push(Math.round(i * L / n + (rng.f() - .5) * room)); return l;
}
function fresh(rng, hard) {
  const n = hard < .25 ? 3 : hard < .75 ? 4 : 5, c = n === 3 ? [1.6, 4, 6.4] : n === 4 ? [1.3, 3.1, 4.9, 6.7] : [.4, 2.2, 4, 5.8, 7.6]; let s, best = 1e9;
  for (let k = 0; k < 14; k++) {
    const f = rng.chance(.5) ? 1 : -1, h = hard, l = [0, 0, 0, 0, 0, 0, 0, 0];
    l[7] = lane(rng, 'donkey', 2 + Math.round(h * 2), 70 + 95 * h, f, 190, .9); l[6] = lane(rng, 'ox', h < .5 ? 2 : 3, 55 + 65 * h, -f, 170, .8); l[5] = lane(rng, 'war', h < .3 ? 1 : 2, 160 + 200 * h, f, 270, .8);
    l[3] = lane(rng, 'boat', 2, 46 + 62 * h, -f, 120, .7, h < .2 ? 4 : 3); l[2] = lane(rng, 'quffa', 4, 54 + 80 * h, f, 80, .7, 2); l[1] = lane(rng, 'raft', 2, 58 + 72 * h, -f, 130, .7, h < .3 ? 4 : 3);
    if (h >= .85) l[2] = lane(rng, 'quffa', 6, 54 + 80 * h, f, 60, .5, 1);
    const swim = h < .25 ? 0 : h < .6 ? 1 : 2; l[2].w = l[2].o.map((_, i) => (i % Math.ceil(l[2].o.length / Math.max(1, swim)) === 0 && i < l[2].o.length && swim ? rng.int(SPAN / 100) * 100 : -1));
    const q = { t: 0, go: 0, lives: 3, z: 0, why: null, q: -1, n: c.map(() => 0), c, m: start(), l }, [a, b] = waits(q), bad = Math.max(0, a - 2600) + Math.max(0, b - 6500);
    if (bad < best) { best = bad; s = q; } if (!bad) break;
  }
  return s;
}

/* ---------- a lane that stands still ---------- */
/** Things on the road stop where they leave the way open that is wanted: above the gazelle, and one that goes on through the other lanes that stand still already. Things on the water lie in a row with planks between them. */
function still(s, r) {
  const l = s.l[r], m = s.m, was = l.p + l.v * s.t / 1000, on = m.r === r && m.i >= 0; let best = -1e9, take = 0; l.f = 1;
  const x0 = s.z ? X(4) : here(s, { ...m, h: 0 }, s.t), c0 = col(x0), beside = [r - 1, r + 1].filter(q => road(q) && s.l[q].f);
  const say = d => {
    l.p = was + d; let v = -Math.abs(d) / 260;
    if (road(r)) {
      const open = []; for (let c = 0; c < 9; c++) if (!hit(l, X(c), s.t, 12)) { open.push(c); v += .5; if (c === c0) v += 5; else if (Math.abs(c - c0) === 1) v += 1.2; }
      if (m.r === r && !s.z && !open.includes(c0) || m.h && !s.z && m.fr === r && hit(l, m.fx, s.t, 12)) return -1e9;
      for (const q of beside) { const both = open.filter(c => !hit(s.l[q], X(c), s.t, 8)); v += both.length ? both.length * .4 : -200; } if (!open.length) return -1e9;
    } else { const u = wrap(l.o[on ? m.i : 0] + l.p + Math.sign(l.v) * parts(l)[on ? m.j : 0][0], l.L), k = Math.abs(u - Math.round(u / 100) * 100); v -= k * 5; if (on && (u < 95 || u > 905)) return -1e9; for (let i = 0; i < l.o.length; i++) for (let j = 0; j < l.n; j++) { const x = at(l, i, j, s.t); if (x > 90 && x < 910) v += .6; } }
    return v;
  };
  for (let d = -l.L / 2; d <= l.L / 2; d += 5) { const v = say(d); if (v > best) { best = v; take = d; } }
  l.p = Math.round((was + take) * 10) / 10; if (on) { m.x = X(col(at(l, m.i, m.j, s.t))); m.i = -1; m.j = 0; }
}
const NAMES = { donkey: ['a donkey', 'the donkeys', 'stand'], ox: ['an ox cart', 'the ox carts', 'stand'], war: ['a chariot', 'the chariots', 'stand'], boat: ['a reed boat', 'the reed boats', 'lie'], quffa: ['a round boat', 'the round boats', 'lie'], raft: ['a raft', 'the rafts', 'lie'] };
const parse = id => (id[0] === 'n' ? { n: +id.slice(1) } : { r: +id[1], i: +id.slice(3).split('j')[0], j: +id.slice(3).split('j')[1] });

/* ---------- drawing ---------- */
const SAND = mix(mix(M.shell, M.jasper, .05), M.bitumen, .25), ROAD = mix(mix(M.shell, M.jasper, .10), M.bitumen, .68), WATER = mix(mix(M.lapis, M.turquoise, .22), M.bitumen, .42);
const TINT = { donkey: M.carnelian, ox: M.malachite, war: M.amethyst, boat: mix(M.gold, M.shell, .42), quffa: M.slate, goat: M.turquoise, raft: M.jasper };
const kind = (l, i) => (isGoat(l, i) ? 'goat' : l.k);
/** How high it is in its hop, 0 to 1. */
const leap = m => (m.h ? Math.sin(Math.PI * (1 - m.h / H)) : 0);
const FACE = [0, Math.PI / 2, Math.PI, -Math.PI / 2], TURN = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
/** Models (stage/models-m.js) that belong together: they stand round x, y, look where turn says, and are k big. Sizes and places in units of the board, as if they looked to you. */
const crew = (g, x, y, turn, k = 1, z0 = 0) => (name, lx, ly, z, o = {}) => { const c = Math.cos(turn), q = Math.sin(turn); g.solid(made('crossing ' + name), { x: x + (lx * c - ly * q) * k, y: y - (lx * q + ly * c) * k, z: z0 + z * k, turn, ...o, s: (o.s ?? 100) * k }); };
/** What moves on the water moves up and down a little. */
const bob = (s, r, i, j) => 1.6 * Math.sin(s.t / 640 + i * 2.1 + r * 1.3 - j * .55) - 5;
/** How high one stands there. */
const ground = r => (!r ? 32 : wet(r) ? 13 : r === 4 || r === 8 ? 16 : 1);

export default {
  id: 'crossing', name: 'The crossing', age: 'Messengers and their tablets: Girsu, about 2040 BC',
  rule: 'Tap ahead of the gazelle, or swipe, to leap over the road and from boat to boat over the river. Lay a tablet in every niche of the temple.',
  boonRule: 'Win inside a cart or a boat and its whole lane stands still for good, inside a niche and a tablet lies in it.',
  keys: ['left', 'right', 'up', 'down'], drag: true, press: true, noTween: true, dusk: .34,

  init: (rng, { hard }) => fresh(rng, hard),
  near(rng, { hard }) { const s = fresh(rng, hard), k = rng.int(s.n.length); s.n = s.n.map((_, i) => +(i !== k)); s.lives = 2; return { s, home: 'n' + k }; },

  live: (s, v, now) => now - (v.tk ?? -1e9) < 90 || now - (v.fell ?? -1e9) < 1200 || now - (v.laid?.at ?? -1e9) < 1200 || now - (v.bump?.[0] ?? -1e9) < 200,
  slots(s, pal) {
    const out = s.c.map((c, k) => ({ id: 'n' + k, x: X(c) - 42, y: 58, s: 84, n: k, tint: s.n[k] ? M.gold : mix(pal.tint, M.bitumen, .3), label: s.n[k] ? 'a niche with a tablet' : 'an empty niche' }));
    for (let r = 1; r < 8; r++) {
      const l = s.l[r]; if (!l) continue; const P = parts(l);
      for (let i = 0; i < l.o.length; i++) for (let j = 0; j < P.length; j++) {
        if (!P[j][2]) continue; const u = at(l, i, j, s.t), [x, k] = seen(u, P[j][1]), kd = kind(l, i), d = deep(l, i, s.t), w = Math.max(6, P[j][2] * k * (1 - .5 * d));
        out.push({ id: `r${r}i${i}j${j}`, x: x - w / 2, y: Y(r) - w / 2, s: w, hide: k < .3 || d > .8, r, i, j, k, d, kd, tint: d > .02 ? mix(TINT[kd], WATER, d * .8) : TINT[kd], label: kd === 'goat' ? 'a goat-fish' : NAMES[l.k][0] });
      }
    }
    return out;
  },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const band = (y, h, c) => { g.fillStyle = c; g.fillRect(50, y, 900, h); }, sand = SAND, way = ROAD;
    band(50, 100, mix(pal.tint, M.bitumen, .3)); band(150, 300, WATER); band(450, 100, sand); band(550, 300, way); band(850, 100, sand);
    if (fine(g, 100, 9)) {
      for (const r of [5, 6]) for (let x = 70; x < 930; x += 60) { g.fillStyle = mix(way, M.shell, .16); g.fillRect(x, Y(r) + 48, 32, 4); }
      for (let r = 1; r < 4; r++) for (let i = 0; i < 9; i++) { const x = 90 + (i * 137 + r * 71) % 800, y = Y(r) - 34 + (i * 53 + r * 29) % 70, w = 22 + 12 * Math.sin(s.t / 900 + i); line(g, [[x - w, y], [x + w, y]], 4, mix(WATER, M.shell, .2)); }
      const E = [50, ...s.c.flatMap(c => [X(c) - 46, X(c) + 46]), 950]; for (let i = 0; i < E.length; i += 2) { const x = E[i] + 5, w = E[i + 1] - x - 5; if (w < 8) continue; g.fillStyle = mix(pal.tint, M.bitumen, .16); g.fillRect(x, 60, w, 82); g.fillStyle = mix(pal.tint, M.bitumen, .42); const n = Math.max(1, Math.round(w / 24)); for (let q = 0; q < n; q++) g.fillRect(x + (q + .5) * w / n - 4, 66, 8, 70); }
    }
    for (let i = 0; i < 3; i++) { const x = 500 + (i - 1) * 44; disc(g, x, 975, 13, mix(pal.bg, M.shell, i < s.lives ? .5 : .15)); if (i < s.lives) disc(g, x, 974, 8, M.jasper); }
    for (let r = 1; r < 8; r++) { const l = s.l[r]; if (!l) continue; if (l.f && wet(r)) { g.fillStyle = mix(M.jasper, M.shell, .35); g.fillRect(54, Y(r) - 16, 892, 32); } l.o.forEach((_, i) => parts(l).forEach((p, j) => this.part(g, s, l, r, i, j, pal))); }
  },
  /** One part of a thing, flat. */
  part(g, s, l, r, i, j) {
    const [, h, w] = parts(l)[j], u = at(l, i, j, s.t), [x, k] = seen(u, h), kd = kind(l, i), d = deep(l, i, s.t); if (k < .12) return;
    const q = Math.sign(l.v) * k, tint = TINT[kd], wood = mix(M.jasper, M.bitumen, .5);
    g.save(); g.translate(x, Y(r)); g.scale(q || .01, k); fade(g, 1 - .8 * d, () => {
      if (kd === 'donkey') { const c = mix(M.slate, M.shell, .3); g.fillStyle = c; rr(g, -34, -15, 62, 30, 13); g.fill(); poly(g, [[24, -10], [44, -7], [48, 0], [44, 7], [24, 10]], c); line(g, [[27, -9], [17, -20]], 6, c); line(g, [[27, 9], [17, 20]], 6, c); line(g, [[-34, 0], [-47, 4]], 4, c); g.fillStyle = shade(tint, -.08); g.fillRect(-36, -36, 72, 72); }
      else if (kd === 'ox' && !w) { const c = mix(M.jasper, M.bitumen, .35); for (const y of [-22, 22]) { g.fillStyle = c; rr(g, -40, y - 14, 66, 28, 12); g.fill(); disc(g, 30, y, 10, c); line(g, [[27, y - 7], [36, y - 17]], 4, M.shell); line(g, [[27, y + 7], [36, y + 17]], 4, M.shell); } g.fillStyle = wood; g.fillRect(4, -42, 7, 84); }
      else if (kd === 'ox') { g.fillStyle = M.bitumen; for (const y of [-47, 41]) for (const a of [-34, 14]) g.fillRect(a, y, 24, 6); g.fillStyle = wood; g.fillRect(-46, -43, 92, 86); g.fillRect(44, -3, 14, 6); }
      else if (kd === 'war' && !w) { const c = mix(M.shell, M.bitumen, .25); for (const y of [-19, 19]) { g.fillStyle = c; rr(g, -38, y - 10, 58, 20, 9); g.fill(); poly(g, [[14, y - 7], [38, y - 5], [38, y + 5], [14, y + 7]], c); } g.fillStyle = M.gold === tint ? wood : M.carnelian; g.fillRect(-4, -34, 6, 68); }
      else if (kd === 'war') { disc(g, 0, -40, 14, M.bitumen); disc(g, 0, 40, 14, M.bitumen); g.fillStyle = shade(tint, -.09); rr(g, -37, -37, 74, 74, 16); g.fill(); g.fillStyle = wood; g.fillRect(34, -3, 14, 6); }
      else if (kd === 'boat') { const c = mix(M.gold, M.bitumen, .34); g.fillStyle = c; if (j === 0) { g.beginPath(); g.moveTo(-50, -45); g.quadraticCurveTo(26, -42, 60, 0); g.quadraticCurveTo(26, 42, -50, 45); g.closePath(); g.fill(); } else if (j === l.n - 1) { g.beginPath(); g.moveTo(50, -45); g.quadraticCurveTo(-26, -42, -60, 0); g.quadraticCurveTo(-26, 42, 50, 45); g.closePath(); g.fill(); } else g.fillRect(-51, -45, 102, 90); }
      else if (kd === 'quffa') { disc(g, 0, 0, 48, mix(M.bitumen, M.slate, .35)); ring(g, 0, 0, 44, 5, mix(M.jasper, M.shell, .3)); }
      else if (kd === 'goat') { const c = mix(M.turquoise, M.bitumen, .3); poly(g, [[-28, -20], [-56, 0], [-28, 20]], c); disc(g, -4, 0, 40, c); disc(g, 40, 0, 13, c); for (const y of [-1, 1]) line(g, [[38, 6 * y], [26, 24 * y], [8, 32 * y]], 6, M.shell); }
      else { g.fillStyle = mix(M.jasper, M.bitumen, .25); for (let a = 0; a < 5; a++) g.fillRect(-49, -45 + a * 18.4, 98, 16); g.fillStyle = mix(M.shell, M.jasper, .3); g.fillRect(-44, -46, 6, 92); g.fillRect(38, -46, 6, 92); }
    }); g.restore();
  },
  base3(g, s, pal, v, now) {
    const put = (name, x, y, z, o = {}) => g.solid(made('crossing ' + name), { x, y, z, s: 100, ...o }), clay = mix(mix(M.jasper, M.shell, .30), pal.tint, .30), pale = mix(clay, M.shell, .42), slab = (x, y, w, h, z0, z1, c) => { g.at(z0, z1 - z0); g.fillStyle = c; g.fillRect(x, y, w, h); g.at(); };
    slab(0, 0, 1000, 1000, -90, -40, mix(M.bitumen, M.lapis, .12)); slab(0, 452, 1000, 548, -40, -6, pal.bg); g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    put('road', 500, 700, 0, { color: ROAD, rim: mix(ROAD, M.shell, .3) }); for (const [y, turn] of [[900, 0], [500, Math.PI]]) put('bank', 500, y, 0, { color: SAND, rim: mix(clay, M.bitumen, .15), turn }); put('water', 500, 300, -7, { color: WATER });
    for (let r = 1; r < 8; r++) if (r !== 4) for (const e of [0, 1]) put('gate', e ? 970 : 30, Y(r), 0, { turn: e * Math.PI, color: clay, rim: mix(pal.tint, pale, .35) });
    // the temple: a terrace, piers with half columns between the niches, a lamp on either side of each
    slab(50, 144, 900, 13, -40, 15, pale); slab(50, 50, 900, 95, -40, 22, mix(clay, M.bitumen, .1));
    const edges = [50, ...s.c.flatMap(c => [X(c) - 45, X(c) + 45]), 950], glaze = mix(M.lapis, M.bitumen, .2);
    for (let i = 0; i < edges.length; i += 2) {      // a roof with a wall and steps round it, blue tiles and a flower on it, half columns below
      const a = edges[i], w = edges[i + 1] - a; if (w < 6) continue; slab(a, 50, w, 84, 22, 84, clay); slab(a - 1, 126, w + 2, 11, 84, 95, pale); slab(a - 1, 50, w + 2, 8, 84, 95, pale); for (const x of [a - 1, a + w - 7]) slab(x, 58, 8, 68, 84, 95, pale);
      const n = Math.floor((w - 4) / 25), f = Math.max(1, Math.round((w - 16) / 62)), q = Math.max(2, Math.round(w / 30)); for (let k = 0; k < n; k++) put('column', a + w / 2 + (k - (n - 1) / 2) * (w - 4) / n, 134, 22, { s: 20, color: clay, rim: pale });
      if (w > 40) for (let k = 0; k < f; k++) g.solid(made('palace wall 0'), { x: a + 8 + (k + .5) * (w - 16) / f, y: 92, z: 66, s: Math.min(60, (w - 16) / f), color: glaze, rim: M.shell }); for (let k = 0; k < q; k++) put('merlon', a + (k + .5) * w / q, 131, 95, { s: Math.min(24, w / q * .8), color: pale });
    }
    for (const c of s.c) { for (const e of [-1, 1]) slab(X(c) + e * 43.5 - 2.5, 52, 5, 92, 22, 46, pale); slab(X(c) - 46, 50, 92, 8, 22, 60, pale); for (const [q, z] of [[0, 9], [1, 3]]) slab(X(c) - 40, 157 + q * 7, 80, 7, -40, z, pale); }      // each niche in its frame of pale stone, and steps down to the water
    s.c.forEach((c, k) => { const lit = s.n[k], at = v.laid?.k === k ? v.laid.at / 1000 : 0; for (const e of [-1, 1]) { const x = X(c) + e * 36, o = { x, y: 146 }; g.solid(made('palace lamp'), { ...o, z: 15, s: 17, color: lit ? M.gold : mix(clay, M.bitumen, .3) }); if (lit) g.solid('flame', { ...o, z: 28, s: 50, glow: at }); } if (lit) g.solid('pool', { x: X(c), y: 140, z: 33, s: 150, glow: at }); });
    for (const [x, y, turn, q] of [[84, 452, 0, 74], [150, 455, 2, 52], [912, 451, 1, 80], [862, 455, 4, 50], [76, 160, 3, 46], [926, 160, 5, 50]]) put('reeds', x, y, 6, { turn, s: q, color: mix(M.malachite, M.jasper, .34), rim: mix(M.jasper, M.bitumen, .45) });
    for (let i = 0; i < 3; i++) { const o = { x: 500 + (i - 1) * 46, y: 974 }; g.solid(made('palace lamp'), { ...o, z: 22, s: 19, color: mix(M.jasper, M.shell, .2) }); if (i < s.lives) { g.solid('flame', { ...o, z: 37, s: 50 }); g.solid('pool', { ...o, z: 26, s: 74 }); } }
    for (let r = 1; r < 8; r++) { const l = s.l[r]; if (!l) continue; if (l.f && wet(r)) for (let c = 0; c < 9; c++) if (!l.o.some((_, i) => parts(l).some((_, j) => Math.abs(at(l, i, j, s.t) - X(c)) < 60))) put('plank', X(c), Y(r), 2, { color: mix(M.jasper, M.shell, .2), rim: mix(M.jasper, M.bitumen, .4) }); l.o.forEach((_, i) => this.thing(g, s, l, r, i, now)); }
  },
  /** One thing on the move, carved: beasts, wheels, hulls, a lantern, and what it stirs up. */
  thing(g, s, l, r, i, now) {
    const P = parts(l), sg = Math.sign(l.v), turn = sg * Math.PI / 2, kd = kind(l, i), wood = mix(M.jasper, M.bitumen, .42), rope = mix(M.jasper, M.shell, .42), run = l.f ? 0 : 1;
    P.forEach(([, h, w], j) => {
      const u = at(l, i, j, s.t), [x, k] = seen(u, h); if (k < .1) return; const d = deep(l, i, s.t), put = crew(g, x + (kd === 'goat' ? 2.4 * uneasy(l, i, s.t) * Math.sin(s.t / 22) : 0), Y(r), turn, k, wet(r) ? bob(s, r, i, j) - 64 * d : 1), go = u * sg;
      /** Four legs that keep step with the ground. */
      const legs = (x0, z, wide, front, hind, size, stride, c) => { for (const [a, b, ph] of [[-1, 0, 0], [1, 0, .5], [-1, 1, l.k === 'war' ? .35 : .5], [1, 1, l.k === 'war' ? .85 : 0]]) put('leg', x0 + a * wide, b ? hind : front, z, { s: size, tilt: run * .52 * Math.sin((go / stride + ph + i * .3) * 2 * Math.PI), color: c }); };
      const light = (lx, ly, z, low) => { const c = Math.cos(turn), q = Math.sin(turn), o = { x: x + (lx * c - ly * q) * k, y: Y(r) - (lx * q + ly * c) * k }; g.solid('flame', { ...o, z: z * k, s: 36 * k }); g.solid('pool', { ...o, z: low, s: 130 * k }); };
      if (kd === 'donkey') { const c = mix(M.slate, M.shell, .42); put('ass', 0, 0, run * 1.2 * Math.abs(Math.sin(go / 9)), { color: c }); legs(0, 34, 7.5, -17, 27, 100, 62, c); }
      else if (kd === 'ox' && !w) for (const e of [-1, 1]) { const c = mix(M.jasper, M.bitumen, e < 0 ? .38 : .52); put('ox', e * 21, 0, run * Math.abs(Math.sin(go / 11 + e)), { color: c, rim: M.shell, s: 98 }); legs(e * 21, 35, 7.5, -15, 26, 102, 66 + e, c); }
      else if (kd === 'ox') { put('cart', 0, 0, 0, { color: wood, rim: rope }); for (const a of [-1, 1]) for (const b of [-27, 27]) put('wheel', a * 47, b, 17, { s: 34, tilt: go / 17, color: mix(wood, M.shell, .16), rim: M.bitumen }); light(-41, -47, 47, 5); }
      else if (kd === 'war' && !w) for (const e of [-1, 1]) { const c = mix(M.shell, M.jasper, e < 0 ? .30 : .42); put('ass', e * 17, 0, run * 2.4 * Math.abs(Math.sin(go / 15 + e)), { color: c, s: 94, tilt: run * .05 * Math.sin(go / 15 + e) }); legs(e * 17, 33, 6.5, -16, 25, 96, 92, c); }
      else if (kd === 'war') { put('war', 0, 0, run * .7 * Math.sin(go / 13), { color: mix(TINT.war, M.bitumen, .22), rim: M.gold }); for (const a of [-1, 1]) put('wheel', a * 42, 4, 24, { s: 48, tilt: go / 24, color: wood, rim: M.gold }); light(33, 33, 100, 6); }
      else if (kd === 'boat') { const c = mix(M.gold, M.jasper, .3), o = { color: mix(c, M.bitumen, .22), rim: mix(M.bitumen, M.jasper, .3) }; if (!j) { put('prow', 0, 0, 0, o); light(0, -46, 30, 1); } else if (j === l.n - 1) put('prow', 0, 0, 0, { ...o, turn: turn + Math.PI }); else put('reed', 0, 0, 0, o); }
      else if (kd === 'quffa') put('quffa', 0, 0, 0, { color: mix(M.bitumen, M.jasper, .22), rim: rope, turn: turn + .3 * Math.sin(s.t / 2300 + i + j) });
      else if (kd === 'goat') put('goatfish', 0, 0, 0, { color: mix(M.turquoise, M.bitumen, .22), rim: M.shell });
      else put('raft', 0, 0, 0, { color: mix(M.jasper, M.shell, .12), rim: rope });
      if (!run || d > .5) return; if (wet(r)) { if (j === P.length - 1) put('wake', 0, 96, 0, { s: 116, z: -5, color: M.shell }); }
      else if (now && !w === (l.k !== 'donkey')) { const T = l.k === 'war' ? 170 : 330; for (let q = 0; q < (l.k === 'war' ? 5 : 3); q++) { const t = Math.floor(s.t / T - q) * T, [a, b] = seen(at(l, i, j, t), h); if (t > 0 && b > .5) g.solid(made('crossing puff'), { x: a - sg * 26, y: Y(r) + 24 - (t / T % 3) * 17, z: 8, s: l.k === 'war' ? 58 : 42, color: mix(M.jasper, M.shell, .5), glow: (now - s.t + t) / 1000 }); } }
    });
  },
  cell(g, s, k, pal) {
    if (g.carve) {
      const deck = (z, w) => { const q = 1000 / w; g.solid('b slab', { z: z * q - 80, color: k.tint }); g.top = z * q; return q; };
      if (k.n !== undefined) { const q = deck(35, 84); if (s.n[k.n]) g.solid(made('crossing tablet'), { x: 500, y: 200, z: g.top + 230, s: 600, tilt: 1.05, color: mix(M.gold, M.shell, .25) }); else { g.at(g.top, 2 * q); g.glow = .55; g.strokeStyle = M.gold; g.lineWidth = 44; rr(g, 52, 52, 896, 896, 60); g.stroke(); g.glow = 0; g.at(); } return; }      // where a tablet is missing its place is drawn in gold
      const z = wet(k.r) ? bob(s, k.r, k.i, k.j) - 64 * k.d : 1, w = WIDE[k.kd] || parts(s.l[k.r])[k.j][2]; if (k.kd !== 'donkey') { deck({ ox: 34, war: 38, boat: 15, quffa: 24, goat: 26, raft: 24 }[k.kd] + z, w); return; }
      const q = deck(62, w), c = shade(k.tint, -.1); g.fillStyle = c; g.at(33 * q, 23 * q); for (const y of [-90, 700]) { rr(g, 60, y, 880, 390, 120); g.fill(); } g.fillStyle = mix(M.jasper, M.shell, .4); g.at(32 * q, 25 * q); for (const x of [240, 700]) for (const y of [-110, 1010]) g.fillRect(x, y, 60, 24); g.at(); return;
    }
     tile(g, 0, 0, 1000, 1000, k.tint, k.n ?? k.i * 5 + k.j);
  },
  face(g, s, k, pal) {
    if (g.carve) return;
    if (k.n !== undefined && s.n[k.n]) { g.fillStyle = mix(M.shell, M.jasper, .25); rr(g, 220, 140, 560, 720, 130); g.fill(); if (fine(g, 1000, 26)) for (let i = 0; i < 5; i++) { g.fillStyle = M.bitumen; g.fillRect(320, 270 + i * 110, 360 - (i * 97) % 130, 36); } }
    else if (k.n !== undefined) fade(g, .7, () => { g.fillStyle = M.bitumen; g.beginPath(); g.moveTo(230, 1000); g.lineTo(230, 420); g.arc(500, 420, 270, Math.PI, 0); g.lineTo(770, 1000); g.closePath(); g.fill(); });
    else fade(g, .4, () => { g.fillStyle = k.tint; g.fillRect(30, 30, 940, 940); });
  },
  over(g, s, pal, v, now) {
    if (g.carve) return this.over3(g, s, pal, v, now);
    g.fillStyle = pal.bg; for (const x of [0, 950]) g.fillRect(x, 150, 50, 700); g.fillStyle = mix(pal.bg, pal.tint, .35); for (let r = 1; r < 8; r++) if (r !== 4) for (const x of [8, 952]) { rr(g, x, Y(r) - 44, 40, 88, 14); g.fill(); }
    const m = s.m; if (s.z && !s.why) return; const x = s.why ? s.why.x : here(s, m, s.t), p = m.h ? 1 - m.h / H : 1, y = s.why ? Y(s.why.r) : lerp(Y(m.fr), Y(m.r), p), up = leap(m), k = s.why ? .9 : 1 + .22 * up, c = s.why ? mix(M.shell, M.bitumen, .5) : M.shell;
    g.save(); g.translate(x, y); g.rotate(FACE[m.d]); g.scale(k, k); for (const [w, q] of [[7, M.bitumen], [0, c]]) { g.fillStyle = q; rr(g, -34 - w, -13 - w, 54 + 2 * w, 26 + 2 * w, 12); g.fill(); disc(g, 27, 0, 9 + w, q); for (const e of [-1, 1]) { line(g, [[25, 5 * e], [10, 15 * e], [-6, 13 * e]], 5 + 1.6 * w, w ? q : M.gold); line(g, [[-24, 9 * e], [-32 - 8 * up, 19 * e]], 6 + w, q); line(g, [[12, 9 * e], [18 + 8 * up, 19 * e]], 6 + w, q); } }
    g.fillStyle = M.carnelian; g.fillRect(-20, -9, 20, 18); g.restore();
    if (!s.go && !over(s) && g.px > .3) this.ways(g, s, pal);
  },
  ways(g, s) { const m = s.m, x = here(s, m, s.t), y = Y(m.r); g.save(); g.translate(x, y - (g.carve ? 98 : 66)); for (const [w, c] of g.carve ? [[8, mix(M.gold, M.shell, .5)]] : [[17, M.bitumen], [9, M.shell]]) line(g, [[-17, 9], [0, -9], [17, 9]], w, c); g.restore(); },
  over3(g, s, pal, v, now) {
    const m = s.m, w = s.why, coat = M.shell, o = { color: coat, rim: M.gold }; if (s.z && !w) return;
    if (w) {
      const age = v.fell ? now - v.fell : 600, wetly = w.k !== 'hit'; if (!wetly) { const a = clamp(age / 260); crew(g, w.x, Y(w.r) + 16 * a, TURN[w.d], .92, 2 + 40 * Math.sin(Math.PI * a))('fallen', 0, 0, 0, { ...o, color: mix(coat, M.bitumen, .2) }); if (v.fell) for (let q = 0; q < 4; q++) g.solid(made('crossing puff'), { x: w.x + 34 * Math.cos(q * 1.7), y: Y(w.r) + 20 * Math.sin(q * 1.7), z: 12, s: 84, color: mix(M.jasper, M.shell, .5), glow: v.fell / 1000 + .05 * q }); }
      else { const a = clamp(age / 620), put = crew(g, w.x, Y(w.r), TURN[w.d], .92, 8 - 120 * a * a); this.gazelle(put, .3 - .9 * a, .6, o); if (v.fell) g.solid(made('crossing rings'), { x: w.x, y: Y(w.r), z: -3, s: 250, glow: v.fell / 1000 }); }
      return;
    }
    const p = m.h ? 1 - m.h / H : 1, x = here(s, m, s.t), y = lerp(Y(m.fr), Y(m.r), p), up = leap(m), z = lerp(ground(m.fr), ground(m.r), p) + 46 * up, born = v.born ? clamp((now - v.born) / 180, .2, 1) : 1; let turn = TURN[m.d]; if (v.bump && now - v.bump[0] < 160) turn += .22 * Math.sin((now - v.bump[0]) / 160 * 2 * Math.PI);
    this.gazelle(crew(g, x, y, turn, 1.12 * born, z), m.h ? lerp(-.42, .40, p) : 0, m.h ? 1 - p * p * .9 : 0, o); if (!s.go && !over(s) && g.px > .3) { g.at(ground(m.r) + 3, 5); g.glow = 1.1; this.ways(g, s); g.glow = 0; g.at(); }
  },
  /** The gazelle: nose: how far it points down; reach: how far its legs are stretched. */
  gazelle(put, nose, reach, o) {
    const c = Math.cos(nose), q = Math.sin(nose), hip = (y, z) => [y * c - (z - 50) * q, 50 + y * q + (z - 50) * c], [a, b] = hip(0, 0); put('gazelle', 0, a, b, { ...o, tilt: nose });
    for (const e of [-1, 1]) { const [fy, fz] = hip(-17, 44), [hy, hz] = hip(21, 47); put('fore', e * 5, fy, fz, { ...o, tilt: nose - reach * (1.15 + .12 * e) }); put('hind', e * 5.5, hy, hz, { ...o, tilt: nose + reach * (1.05 + .10 * e) }); }
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v;
    if (a.type === 'key') {
      const d = KEYS.indexOf(a.key); if (d < 0) return false; if (!a.step) return go(s, d, ctx);
      run(s, a.wait || 0, ctx); if (over(s) || s.z || a.step > 1) return true; if (s.m.h) run(s, s.m.h, ctx); if (!over(s) && !s.z && hop(s, d, ctx)) run(s, H, ctx); return true;      // one whole hop at once, and the wait before it: how it plays itself
    }
    if (a.type === 'swipe') return go(s, KEYS.indexOf(a.dir), ctx);
    if (a.type === 'press') { v.down = ctx.now; if (!s.go) return false; (v.f ||= {})[a.id] = [a.x, a.y, 0]; v.tk = ctx.now; return true; }      // the finger is ours: tick looks after it
    if (a.type === 'drag') {
      if (a.phase !== 'move' || !v.g) { v.g = a.phase === 'end' ? null : [a.phase === 'start' ? a.x0 : a.x, a.phase === 'start' ? a.y0 : a.y]; if (a.phase !== 'start') return false; }
      const d = this.stroke(v.g, a.x, a.y); if (d < 0) return false; v.g = null; return go(s, d, ctx);
    }
    return a.type === 'tap' && a.x != null && go(s, this.toward(s, a.x, a.y), ctx);
  },
  /** Which way a finger has gone, once it has gone far enough. */
  stroke(o, x, y) { const dx = x - o[0], dy = y - o[1]; return Math.max(Math.abs(dx), Math.abs(dy)) < 38 ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; },
  /** Which way a tap means: ahead is wide, to the sides and back is where you clearly point there. Below the board, where thumbs are, is ahead. */
  toward(s, x, y) { const m = s.m, dx = x - goalX(s, m, s.t), dy = y - Y(m.r); if (y > 1000) return 3; return Math.abs(dx) > 55 && Math.abs(dx) > (dy < 0 ? 1.3 : .8) * Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 55 ? 1 : 3; },
  tick(s, dt, ctx) {
    const v = ctx.v, F = v.f || {}, down = ctx.hands?.fingers; let did = false;
    if (!(ctx.now - v.tk <= 600)) { s.go = 0; v.f = null; }      // you have been away: it waits for you
    if (!s.go || over(s)) return false;
    if (down) for (const id in F) { const f = down.find(q => q.id == id), o = F[id]; if (f) { if (!o[2]) { const d = this.stroke(o, f.x, f.y); if (d >= 0) { o[2] = 1; did = go(s, d, ctx) || did; } } } else { delete F[id]; if (!o[2]) did = go(s, this.toward(s, o[0], o[1]), ctx) || did; } }
    v.tk = ctx.now; const was = s.lives + 9 * free(s); run(s, dt, ctx); return did || over(s) || was !== s.lives + 9 * free(s);
  },
  status: s => (!free(s) ? 'won' : s.lives <= 0 ? 'lost' : null),

  boon(s, id, ctx) {
    const { n, r } = parse(id); s.go = 0; s.q = -1; if (s.z && !s.why) { s.z = 0; s.m = start(); }
    if (n !== undefined && !s.n[n]) { s.n[n] = 1; return 'A tablet lies in the niche.'; }
    const l = s.l[r]; if (n !== undefined || l.f) { s.lives++; return 'One more gazelle waits on the bank.'; }
    still(s, r); const [, all, how] = NAMES[l.k], A = all[0].toUpperCase() + all.slice(1); return wet(r) ? `${A} lie still, with planks from one to the next.` : `${A} ${how} still.`;
  },
  /** What hit it, or the boat it missed. */
  wound(s) {
    const all = this.slots(s, { tint: M.lapis }).filter(k => !k.hide), w = s.why || { r: 7, x: 500 }, mid = k => k.x + k.s / 2, lane = all.filter(k => k.r === w.r); return (lane.length ? lane : all).reduce((a, b) => (Math.abs(mid(b) - w.x) < Math.abs(mid(a) - w.x) ? b : a)).id;
  },
  revive(s, id, ctx) {
    const { n } = parse(id), last = n !== undefined && !s.n[n] && free(s) === 1; s.lives = 2; s.z = 0; s.why = null; s.m = start(); s.go = 0; s.q = -1;
    if (last) { s.lives = 3; return 'Three gazelles are ready on the bank. The last tablet you lay yourself.'; }
    const say = this.boon(s, id, ctx); return s.lives > 2 ? 'Three gazelles are ready on the bank.' : say.slice(0, -1) + ', and two gazelles are ready on the bank.';
  },
  stake(s, id) { const { n, r } = parse(id); if (n !== undefined) return s.n[n] ? 'one more gazelle waits on the bank' : 'a tablet lies in this niche'; const l = s.l[r]; return l.f ? 'one more gazelle waits on the bank' : wet(r) ? `${NAMES[l.k][1]} of this lane lie still, with planks between them` : `${NAMES[l.k][1]} of this lane stand still for good`; },
  auto(s) {
    if (over(s)) return null; const p = plan(s) || plan(s, 1); if (!p) { const d = s.z || s.m.h ? -1 : dodge(s), key = KEYS[d < 0 ? 3 : d]; return { type: 'key', key, dir: key, step: d < 0 ? 2 : 1, wait: d < 0 ? 100 : 0 }; }
    const to = p.to, a = { type: 'key', key: KEYS[p.d], dir: KEYS[p.d], step: 1, wait: p.wait }; if (to.i >= 0) a.slot = `r${to.r}i${to.i}j${to.j}`; else if (!to.r) a.slot = 'n' + s.c.findIndex(c => Math.abs(X(c) - to.x) < 9); return a;
  },
  sign(g, ink) { g.fillStyle = ink; g.fillRect(90, 110, 300, 110); g.fillRect(610, 110, 300, 110); g.fillRect(90, 780, 820, 110); line(g, [[500, 690], [500, 250]], 90, ink, 'butt'); poly(g, [[330, 400], [500, 180], [670, 400]], ink); g.fillRect(110, 400, 190, 90); g.fillRect(700, 540, 190, 90); },
};
