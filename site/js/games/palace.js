// The palace at night. You carry a flame through dark halls, and every lamp you pass begins to burn. Demons walk in the dark: they do not step into the light,
// but a lamp beside them they blow out, and while they blow they see nothing else: whoever reaches them then has them. Dark that is cut off, and that has no demon in it, cannot hold: its lamps light
// by themselves. And a demon with hardly any dark left goes up in smoke.
// Nine cells by nine. Corners lie on even rows and columns, the halls between them are one cell long, and where both are odd there is always wall.
import { M, clamp, lerp, tray, tile, disc, line, rr, mix, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

const N = 9, C = 100, DT = 10, DIE = 1000, GATE = 8 * N + 4, FEW = 2, REACH = 56;      // FEW: with this many dark cells left, its own among them, a demon goes up in smoke
const KEYS = ['right', 'down', 'left', 'up'], DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], back = d => (d + 2) % 4;
const mid = i => [100 + (i % N) * C, 100 + ((i / N) | 0) * C], cid = i => `c${i % N}r${(i / N) | 0}`, cellOf = id => { const [c, r] = id.slice(1).split('r').map(Number); return r * N + c; };
const step = (i, d) => { const c = i % N + DX[d], r = ((i / N) | 0) + DY[d]; return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c; };

/* ---------- the plan ---------- */
const plans = new Map();
/** Where there is floor, and what lies beside what: at[i][d] is the next cell that way, or -1. */
function plan(s) {
  const key = s.x.join(); let p = plans.get(key); if (p) return p; const shut = new Set(s.x), floor = i => i >= 0 && !((i % N) & 1 && ((i / N) | 0) & 1) && !shut.has(i);
  const at = Array.from({ length: N * N }, (_, i) => [0, 1, 2, 3].map(d => { const j = step(i, d); return floor(i) && floor(j) ? j : -1; })), cells = at.map((_, i) => i).filter(floor);
  if (plans.size > 400) plans.clear(); plans.set(key, p = { at, cells, floor: i => floor(i) }); return p;
}
/** Halls as they are carved: both halves of the palace alike, a way round everywhere, no dead ends. */
function carve(rng, want) {
  const shut = new Set(), G = 5, all = [], id = (a, b) => b * 2 * N + a * 2, flip = i => i - i % N + N - 1 - i % N;
  const whole = () => {      // every corner that is left can be reached, and still if any one hall fell in
    const open = i => !shut.has(i), left = []; for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) if (open(id(a, b))) left.push(id(a, b));
    const low = new Map(), num = new Map(); let n = 0, ok = true;
    const go = (i, from) => { num.set(i, ++n); low.set(i, n); let ways = 0; for (let d = 0; d < 4; d++) { const e = step(i, d); if (e < 0 || !open(e)) continue; const j = step(e, d); if (j < 0 || !open(j)) return ok = false; ways++; if (e === from) continue; if (num.has(j)) low.set(i, Math.min(low.get(i), num.get(j))); else { go(j, e); if (!ok) return; low.set(i, Math.min(low.get(i), low.get(j))); if (low.get(j) > num.get(i)) ok = false; } } if (ways < 2) ok = false; };
    go(left[0], -1); return ok && n === left.length;
  };
  const take = l => { l = [...new Set(l)].filter(i => !shut.has(i)); if (!l.length) return 0; l.forEach(i => shut.add(i)); if (whole()) return l.length; l.forEach(i => shut.delete(i)); return 0; };
  let floor = 65; const corners = []; for (let b = 0; b < G; b++) for (let a = 0; a < 3; a++) if (id(a, b) !== GATE) corners.push(id(a, b));
  for (const i of rng.shuffle(corners).slice(0, 6)) { if (floor - want < 8) break; const l = [i, flip(i)]; for (const k of [i, flip(i)]) for (let d = 0; d < 4; d++) { const e = step(k, d); if (e >= 0) l.push(e); } floor -= take(l); }
  for (let i = 0; i < N * N; i++) if (i % N <= 4 && ((i % N) + ((i / N) | 0)) & 1) all.push(i);
  for (const i of rng.shuffle(all)) { if (floor <= want) break; floor -= take([i, flip(i)]); }
  return [...shut].sort((a, b) => a - b);
}
/** How far every cell is from these. ok: where one can walk. */
function flow(p, from, ok) {
  const D = new Int8Array(N * N).fill(-1), q = []; for (const i of from) if (i >= 0 && D[i] < 0) { D[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) for (const j of p.at[q[k]]) if (j >= 0 && D[j] < 0 && ok(j)) { D[j] = D[q[k]] + 1; q.push(j); } return D;
}

/* ---------- light and dark ---------- */
const nest = b => (b.p >= C / 2 ? b.j : b.i);                  // the cell a demon is in
const over = s => s.lives <= 0 || !s.b.length && !plan(s).cells.some(i => !s.lit[i]);
const spot = m => { const a = mid(m.i), b = mid(m.j), k = m.p / C; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
/** Dark that hangs together: its cells and who walks in it. */
function darks(s, p = plan(s)) {
  const seen = new Set(), out = []; for (const i of p.cells) { if (s.lit[i] || seen.has(i)) continue; const l = [i]; seen.add(i); for (let k = 0; k < l.length; k++) for (const j of p.at[l[k]]) if (j >= 0 && !s.lit[j] && !seen.has(j)) { seen.add(j); l.push(j); } const own = new Set(l); out.push({ l, who: s.b.filter(b => own.has(nest(b))) }); }
  return out;
}
/** After every new light: demons turn back from it, the dark without a demon gives way, and whoever has too little of it left is gone. at: where the light came from. */
function smoke(s, b, ctx) { s.b.splice(s.b.indexOf(b), 1); const [x, y] = spot(b); (ctx.v.smoke ||= []).push({ x, y, k: b.k, d: b.d, at: ctx.now }); if (ctx.v.smoke.length > 6) ctx.v.smoke.shift(); }
function dawn(s, at, ctx) {
  const v = ctx.v, p = plan(s), on = v.on ||= {}, gone = b => smoke(s, b, ctx);
  for (const b of s.b.slice()) if (s.lit[b.i] && s.lit[b.j]) gone(b); else if (s.lit[b.j]) { [b.i, b.j] = [b.j, b.i]; b.p = C - b.p; }
  const D = flow(p, [at], () => true); let wide = 0;
  for (const { l, who } of darks(s, p)) if (!who.length || l.length <= FEW) { who.forEach(gone); if (who.length) wide = 9; wide = Math.max(wide, l.length); for (const i of l) { s.lit[i] = 1; on[i] = ctx.now + 40 * Math.min(14, Math.max(1, D[i])); } }
  if (wide) { v.wide = ctx.now; ctx.sound('clear', { k: Math.min(6, wide >> 1) }); }
}
function light(s, i, ctx) { s.lit[i] = 1; s.at = s.t; (ctx.v.on ||= {})[i] = ctx.now; ctx.sound('tick'); dawn(s, i, ctx); }

/* ---------- the figure with the flame ---------- */
const LIT = 520, DIM = 410;                                    // how fast it goes, in the light and in the dark
function walk(s, d, ctx) {
  const m = s.m, at = plan(s).at; if (m.i === m.j) { const w = m.q >= 0 && at[m.i][m.q] >= 0 ? m.q : m.d >= 0 && at[m.i][m.d] >= 0 ? m.d : -1; if (w < 0) return; if (w === m.q) m.q = -1; m.d = m.f = w; m.j = at[m.i][w]; m.p = 0; }
  m.p += (s.lit[m.i] && s.lit[m.j] ? LIT : DIM) * d / 1000; if (m.p >= C / 2 && !s.lit[m.j]) light(s, m.j, ctx);
  if (m.p < C) return; const left = m.p - C; m.i = m.j; m.p = 0; const w = m.q >= 0 && at[m.i][m.q] >= 0 ? m.q : at[m.i][m.d] >= 0 ? m.d : -1; if (w < 0) return;      // it stands before a wall
  if (w === m.q) m.q = -1; m.d = m.f = w; m.j = at[m.i][w]; m.p = left;
}
/** A wish to turn. It is kept until it can be granted. Back is at once, and a turn asked for a moment too late still counts. */
function turn(s, d, ctx) {
  if (over(s) || d < 0) return false; const m = s.m, at = plan(s).at, v = ctx.v; v.tk = ctx.now; if (s.z) { if (s.z > 400) return false; m.q = d; s.go = 1; return true; }
  const moving = m.i !== m.j; if (s.go && moving && d === m.d && m.q < 0) return false; if (s.go && m.q === d) return false;
  s.go = 1; if (moving && d === m.d) { m.q = -1; return true; }
  if (moving && d === back(m.d)) { [m.i, m.j] = [m.j, m.i]; m.p = C - m.p; m.d = m.f = d; m.q = -1; return true; }
  if (moving && m.p < 34 && at[m.i][d] >= 0 && at[m.j][d] < 0) { [m.i, m.j] = [m.j, m.i]; m.p = C - m.p; m.d = m.f = back(m.d); }
  m.q = d; return true;
}

/* ---------- the demons ----------
   Three of one kind, each with its own way of walking. 0 hunts: it goes where it can be nearest to you. 1 walks its rounds. 2 lies in wait where you are going, crouches, and runs. */
const pace = (s, b) => (b.k === 0 ? lerp(200, 320, s.h) : b.k === 1 ? lerp(180, 290, s.h) : b.run ? lerp(330, 500, s.h) : lerp(150, 240, s.h));
const breath = s => lerp(2600, 1200, s.h), rest = s => lerp(2000, 600, s.h), STALE = 3000;      // how long it takes to blow out a lamp, how long until the next, after how long without news it loses patience
const tight = (s, b, p) => flow(p, [b.i], j => !s.lit[j]).reduce((a, x) => a + (x >= 0), 0) <= 6;      // with so little dark around it, it has only one thing in mind
/** How far away you have to be before it dares to blow. */
const shy = (s, b, p) => (tight(s, b, p) ? 2 : Math.max(2, 3 + Math.round(2 * s.h) - Math.max(0, Math.floor((s.t - s.at - STALE) / 1500))));
const held = (s, i) => !s.z && (s.m.i === i || s.m.j === i);      // where you are no lamp goes out
function wants(s, b, p, ctx) {
  const free = d => { const j = p.at[b.i][d]; return j >= 0 && !s.lit[j] && !s.b.some(o => o !== b && (o.i === j || o.j === j)); }, ways = [0, 1, 2, 3].filter(free), r = ctx.rng, me = s.z ? GATE : s.m.j, was = b.run; b.run = 0;
  const toward = goal => { let best = -1, top = goal[b.i]; for (const d of ways) { const g = goal[p.at[b.i][d]]; if (g >= 0 && g < top) { top = g; best = d; } } return best; };
  // the cell of its own dark that lies nearest to there, and the way to it through the dark
  const nearest = to => { const far = flow(p, [to], () => true), mine = flow(p, [b.i], j => !s.lit[j]); let at = b.i; for (const i of p.cells) if (mine[i] >= 0 && far[i] < far[at]) at = i; return at === b.i ? -1 : toward(flow(p, [at], j => !s.lit[j] || j === at)); };
  if (tight(s, b, p) && r.chance(.6)) return -1;
  const run = b.k === 2 && !s.z ? flow(p, [me], j => !s.lit[j]) : null; if (run && run[b.i] > 0 && run[b.i] <= 5) { const d = toward(run); if (d >= 0) { if (!was) { b.run = 2; b.d = d; return -3; } b.run = 1; return d; } }
  if (s.t - s.at > STALE) {      // nothing has happened for a while: it loses patience and goes to the next lamp it can blow out. Otherwise the two of you could dance before each other for ever
    const far = flow(p, [me], () => true), mine = flow(p, [b.i], j => !s.lit[j]), dare = shy(s, b, p); let at = -1; for (const i of p.cells) if (mine[i] >= 0 && far[i] >= dare && (at < 0 || mine[i] < mine[at]) && p.at[i].some(j => j >= 0 && s.lit[j] === 1)) at = i;
    if (at === b.i) return -1; if (at < 0 && ways.length) return r.pick(ways); const d = at < 0 ? -1 : toward(flow(p, [at], j => !s.lit[j])); if (d >= 0) return d;
  }
  if (b.k === 0) { if (r.chance(.34 * (1 - s.h)) && ways.length) return r.pick(ways); return nearest(me); }
  if (b.k === 1) { if (ways.includes(b.d) && !r.chance(.2)) return b.d; const on = ways.filter(d => d !== back(b.d)); return on.length ? r.pick(on) : r.chance(.6) ? -1 : ways.length ? ways[0] : -1; }
  let to = me; for (let k = 0; k < 4 && s.m.d >= 0 && p.at[to][s.m.d] >= 0; k++) to = p.at[to][s.m.d]; return r.chance(.25) ? -2 : nearest(to);
}
function creep(s, b, d, ctx) {
  const p = plan(s); if (b.c > 0) b.c = Math.max(0, b.c - d);
  if (b.b >= 0) {      // it blows
    if (s.lit[b.b] !== 1) { b.b = -1; return; } b.t -= d; if (b.t > 0) return;
    if (!held(s, b.b)) { s.lit[b.b] = 0; s.at = s.t; (ctx.v.on ||= {})[b.b] = -ctx.now; ctx.sound('slide'); } b.b = -1; b.t = 0; b.c = Math.round(rest(s)); return;
  }
  if (b.w > 0) { b.w = Math.max(0, b.w - d); return; }
  if (b.i === b.j) {
    const w = wants(s, b, p, ctx); if (w >= 0) { b.d = w; b.j = p.at[b.i][w]; b.p = 0; } else {
      if (w === -1 && !b.c) {
        const far = flow(p, [s.z ? GATE : s.m.j], () => true), l = far[b.i] < shy(s, b, p) ? [] : [b.d, 0, 1, 2, 3].filter(e => e >= 0 && s.lit[p.at[b.i][e]] === 1 && !s.b.some(o => o.b === p.at[b.i][e]));
        if (l.length) { const e = b.k === 1 ? l[0] : l.reduce((a, c) => (far[p.at[b.i][c]] < far[p.at[b.i][a]] ? c : a)); b.b = p.at[b.i][e]; b.d = e; b.t = Math.round(breath(s)); return; }
      }
      b.w = w === -3 ? Math.round(lerp(520, 260, s.h)) : 120; return;
    }
  }
  b.p += pace(s, b) * d / 1000; if (b.p >= C) { b.i = b.j; b.p = 0; b.w = b.k === 0 || b.run ? 0 : b.k === 1 ? 30 : 160; }
}

const start = () => ({ i: GATE, j: GATE, p: 0, d: -1, q: -1, f: 3 });      // from i to j, how far; the way it goes, the way it wants to go, the way it looks
/** One beat. */
function beat(s, d, ctx) {
  s.t += d; if (s.z) { s.z = Math.max(0, s.z - d); if (!s.z && s.lives > 0) { s.why = null; const q = s.m.q; s.m = start(); s.m.q = q; ctx.v.born = ctx.now; } }
  else walk(s, d, ctx);
  for (const b of s.b.slice()) creep(s, b, d, ctx);
  if (s.z || over(s)) return; const [x, y] = spot(s.m);
  for (const b of s.b.slice()) { const [a, c] = spot(b); if (s.b.includes(b) && Math.hypot(a - x, c - y) < REACH) { if (b.b >= 0) { smoke(s, b, ctx); ctx.v.got = ctx.now; ctx.sound('turn'); light(s, b.i, ctx); continue; }      // caught while it blew
    s.why = { i: s.m.p >= C / 2 ? s.m.j : s.m.i, x: Math.round(x), y: Math.round(y) }; s.z = DIE; s.m.q = -1; s.lives--; ctx.v.fell = ctx.now; ctx.sound('no'); return; } }
}
function run(s, ms, ctx) { for (; ms > 0 && !over(s); ms -= DT) beat(s, Math.min(ms, DT), ctx); }

/* ---------- somebody who knows the palace ----------
   Looks at the shortest way to every cell, leaves out those where a demon could be first, and takes the one that brings the most light for its length, or a demon that is busy blowing.
   With nothing to gain it keeps just so far away that they begin to blow. The next cell, -1 to wait. */
function think(s) {
  const p = plan(s), m = s.m, at = m.i === m.j ? m.i : m.j, late = m.i === m.j ? 0 : (C - m.p) / DIM * 1000, from = new Map([[at, -1]]), when = new Map([[at, late]]), q = [at], soon = new Float32Array(N * N).fill(1e9), prey = new Map();
  for (const b of s.b) {
    const v = pace(s, b.k === 2 ? { k: 2, run: 1 } : b), wait = b.b >= 0 ? b.t + 150 : 0; if (wait) prey.set(b.i, b);
    for (const [a, way] of b.i === b.j ? [[b.i, 0]] : [[b.i, b.p], [b.j, C - b.p]]) { const D = flow(p, [a], j => !s.lit[j]); for (const i of p.cells) if (D[i] >= 0) soon[i] = Math.min(soon[i], D[i] ? wait + (way + D[i] * C) / v * 1000 : way / v * 1000); }
  }
  for (let k = 0; k < q.length; k++) { const i = q[k]; if (prey.has(i)) continue; for (const j of p.at[i]) if (j >= 0 && !from.has(j)) { const t = when.get(i) + C / (s.lit[i] && s.lit[j] ? LIT : DIM) * 1000, b = prey.get(j); if (b ? when.get(i) + 170 > b.t : !s.lit[j] && soon[j] < t + 130) continue; from.set(j, i); when.set(j, t); q.push(j); } }
  let best = null, top = .25;
  for (const i of q) {
    const way = []; for (let j = i; j !== at; j = from.get(j)) way.push(j); const fresh = way.filter(j => !s.lit[j]); if (!fresh.length) continue;
    const lit = s.lit.slice(), b = prey.get(i); for (const j of fresh) lit[j] = 1; let gain = fresh.length + (b ? 8 : 0); for (const { l, who } of darks({ ...s, lit, b: s.b.filter(c => c !== b) }, p)) if (!who.length) gain += l.length; else if (l.length <= FEW) gain += l.length + 6;
    const v = gain / (when.get(i) / 230 + 1.5); if (v > top) { top = v; best = way.at(-1); }
  }
  if (best === null) {
    const F = s.b.map(b => flow(p, [nest(b)], () => true)), far = s.b.map(b => { const n = shy(s, b, p); return n > 2 ? n + 1 : 2; }); top = 1e9; for (const i of q) if (s.lit[i]) { const v = F.reduce((a, D, k) => a + (D[i] < far[k] ? 2 * (far[k] - D[i]) : Math.max(0, D[i] - far[k] - 2)), 0) + when.get(i) / 900; if (v < top) { top = v; let j = i; while (j !== at && from.get(j) !== at) j = from.get(j); best = j; } }
    if (best === null) best = p.at[at].find(j => j >= 0 && s.lit[j]) ?? at;
  }
  return best === at ? -1 : p.at[at].indexOf(best);
}

/* ---------- dealing ---------- */
function fresh(rng, hard) {
  const x = carve(rng, Math.round(42 + 13 * hard)), s = { h: Math.round(hard * 100) / 100, x, lit: Array(N * N).fill(0), t: 0, at: 0, go: 0, lives: 3, z: 0, why: null, m: start(), b: [] }, p = plan(s); s.lit[GATE] = 2;
  const n = hard < .25 ? 2 : hard < .75 ? 3 : 4, D = flow(p, [GATE], () => true), far = rng.shuffle(p.cells.filter(i => D[i] >= 6)).sort((a, b) => D[b] - D[a]), took = [];
  for (let k = 0; k < n; k++) { const i = far.find(i => took.every(j => Math.abs(i % N - j % N) + Math.abs(((i / N) | 0) - ((j / N) | 0)) >= (hard > .7 ? 3 : 4))) ?? far.find(i => !took.includes(i)); took.push(i); s.b.push(demon(k, k % 3, i, rng.int(4))); }
  return s;
}
/** One of them. k: how it walks. i to j, p: how far. b: the lamp it breathes on, t: how long still. c: until it has breath again. w: it stands for so long. */
const demon = (n, k, i, d) => ({ n, k, i, j: i, p: 0, d, b: -1, t: 0, c: 1200, w: 200 * n, run: 0 });
/** The halls that meet in a cell, from wall to wall. */
function halls(s, i) { const p = plan(s), l = [i]; for (let d = 0; d < 4; d++) for (let j = p.at[i][d]; j >= 0; j = p.at[j][d]) l.push(j); return l; }

/* ---------- drawing ---------- */
const DARK = pal => mix(pal.tint, M.bitumen, .56), GLOW = mix(M.gold, M.jasper, .22);
const LOOK = [0, Math.PI / 2, Math.PI, -Math.PI / 2], TURN = [Math.PI / 2, 0, -Math.PI / 2, Math.PI], FLOOR = 11, ROBE = mix(M.carnelian, M.bitumen, .15);      // FLOOR: how high the flags lie
const lampAt = i => { const [x, y] = mid(i); return [x - 34, y - 34]; };
/** Which way it looks. In motion heads do not jump: tick turns them (v.look). */
const looks = (v, k, d, now) => (now - (v.tk ?? -1e9) < 150 && v.look?.[k] !== undefined ? v.look[k] : TURN[d]);
const near = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** Is there nothing but floor between two points? */
const clear = (p, a, b, x, y) => { for (let k = 1, n = Math.ceil(Math.hypot(x - a, y - b) / 24); k < n; k++) { const c = Math.round(lerp(a, x, k / n) / C) - 1, r = Math.round(lerp(b, y, k / n) / C) - 1; if (c < 0 || r < 0 || c >= N || r >= N || !p.floor(r * N + c)) return false; } return true; };

export default {
  id: 'palace', name: 'The palace at night', age: 'Demons and the lamps against them: Babylonia, about 1000 BC',
  rule: 'Swipe, or tap to one side, to walk, and light every lamp. Demons keep out of the light: cut their dark in pieces until there is none left for them.',
  boonRule: 'Win inside a cell and light runs from it down its halls, stays for good, and takes every demon it meets.',
  keys: ['left', 'right', 'up', 'down'], drag: true, press: true, noTween: true, dusk: .56,

  init: (rng, { hard }) => fresh(rng, hard),
  near(rng, { hard }) {
    const s = fresh(rng, hard), p = plan(s), i = rng.pick(p.cells.filter(i => i !== GATE && halls(s, i).length > 5 && !halls(s, i).includes(GATE))) ?? p.cells[0], h = halls(s, i); s.lit = s.lit.map((x, j) => (x ? x : h.includes(j) ? 0 : p.floor(j) ? 1 : 0)); s.lives = 2;
    const D = flow(p, [i], () => true), a = h.slice().sort((a, b) => D[b] - D[a])[0]; s.b = [demon(0, rng.int(3), a, 0)]; return { s, home: cid(i) };
  },

  live: (s, v, now) => now - (v.tk ?? -1e9) < 90 || now - (v.fell ?? -1e9) < 1300 || now - (v.wide ?? -1e9) < 1400,
  slots(s, pal) {
    const dark = DARK(pal); return plan(s).cells.map(i => { const [x, y] = mid(i), on = s.lit[i]; return { id: cid(i), x: x - 47, y: y - 47, s: 94, i, on, dim: on ? 1 : .4, tint: on ? on > 1 ? M.gold : GLOW : dark, label: on > 1 ? 'a lamp that never goes out' : on ? 'a lit hall' : 'a dark hall' }; });
  },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const p = plan(s), stone = mix(mix(pal.tint, M.shell, .56), M.bitumen, .16); g.fillStyle = stone; g.fillRect(50, 50, 900, 900);
    for (const i of p.cells) { const [x, y] = mid(i); g.fillStyle = s.lit[i] ? GLOW : DARK(pal); g.fillRect(x - 50, y - 50, 100, 100); }
    if (fine(g, 100, 14)) for (let i = 0; i < N * N; i++) if (!p.floor(i)) { const [x, y] = mid(i); g.fillStyle = mix(stone, M.bitumen, .22); rr(g, x - 38, y - 38, 76, 76, 9); g.fill(); g.fillStyle = stone; rr(g, x - 27, y - 27, 54, 54, 6); g.fill(); }
    for (let i = 0; i < 3; i++) { const x = 500 + (i - 1) * 44; disc(g, x, 975, 13, mix(pal.bg, M.shell, i < s.lives ? .5 : .15)); if (i < s.lives) disc(g, x, 974, 8, M.jasper); }
  },
  /** The house at night: walls with niches, a flower where two of them cross, and three flames in the frame for as often as you may be caught. */
  base3(g, s, pal, v, now) {
    const p = plan(s), stone = mix(mix(pal.tint, M.shell, .30), M.bitumen, .22), rim = mix(pal.tint, M.shell, .5); g.fillStyle = mix(pal.bg, M.bitumen, .5); g.at(-60, 58); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    for (let i = 0; i < N * N; i++) if (!p.floor(i)) { const [x, y] = mid(i); g.solid(made('palace wall ' + ((i % N) & 1 && ((i / N) | 0) & 1 ? 0 : 1)), { x, y, z: 0, s: 100, color: stone, rim }); }
    for (let i = 0; i < 3; i++) { const o = { x: 500 + (i - 1) * 46, y: 974 }; g.solid(made('palace lamp'), { ...o, z: 22, s: 19, color: mix(M.jasper, M.shell, .2) }); if (i < s.lives) { g.solid('flame', { ...o, z: 37, s: 50 }); g.solid('pool', { ...o, z: 26, s: 74 }); } }
  },
  cell(g, s, k, pal) { if (g.carve) { g.solid(made('palace flag'), { x: 500, y: 500, z: 0, s: 1064, color: k.tint }); g.top = 112; return; } tile(g, 0, 0, 1000, 1000, k.tint, k.i); },
  /** A lamp by the wall: burning, bending under a breath, or out. */
  face(g, s, k, pal, v) {
    if (g.carve) return this.lamp(g, s, k, v); const on = k.on; if (!on) { fade(g, .5, () => { g.fillStyle = k.tint; g.fillRect(20, 20, 960, 960); }); if (fine(g, 1000, 16)) disc(g, 500, 500, 90, mix(k.tint, M.bitumen, .5)); return; }
    const b = s.b.find(b => b.b === k.i), a = b ? 1 - b.t / breath(s) : 0; fade(g, .62, () => { g.fillStyle = k.tint; g.fillRect(20, 20, 960, 960); }); if (!fine(g, 1000, 12)) return;
    const h = 300 * (1 - .75 * a), lean = b ? 260 * a : 0, dx = b ? DX[b.d] * lean : 0; disc(g, 500, 610, 150, mix(M.jasper, M.bitumen, .5)); g.fillStyle = M.shell; g.beginPath(); g.moveTo(400, 580); g.quadraticCurveTo(410 + dx * .4, 420, 500 + dx, 580 - h); g.quadraticCurveTo(590 + dx * .4, 420, 600, 580); g.closePath(); g.fill();
  },
  lamp(g, s, k, v) {
    const at = (v?.on?.[k.i] || 0) / 1000, b = s.b.find(b => b.b === k.i), a = b ? 1 - b.t / breath(s) : 0, o = { x: 138, y: 138 }, z = g.top; g.solid(made('palace lamp'), { ...o, z, s: 185, color: k.on > 1 ? M.gold : mix(M.jasper, M.shell, .22) });
    if (k.on) { g.solid('pool', { x: 330, y: 330, z, s: 1180, kz: .62 * (1 - .6 * a), glow: at }); if (!b) g.solid('flame', { ...o, z: z + 150, s: 520, glow: at }); }
    else if (at < 0) { g.solid('flame', { ...o, z: z + 150, s: 300, glow: at }); g.solid('smoke', { ...o, z: z + 150, s: 700, glow: -at }); }
  },
  over(g, s, pal, v, now) {
    if (g.carve) return this.over3(g, s, pal, v, now);
    for (const b of s.b) { const [x, y] = spot(b), look = LOOK[b.d]; for (const [w, c] of [[6, M.shell], [0, mix(M.jasper, M.bitumen, .5)]]) { disc(g, x, y, 25 + w, c); for (const e of [-1, 1]) line(g, [[x + e * 13, y - 14], [x + e * 27, y - 26], [x + e * 22, y - 42]], 9 + 2 * w, c); } if (fine(g, 30, 5)) for (const e of [-1, 1]) disc(g, x + e * 9 + Math.cos(look) * 6, y + Math.sin(look) * 6, 5, M.gold); }
    if (s.z && s.lives <= 0 && !s.why) return; const [x, y] = s.why ? [s.why.x, s.why.y] : spot(s.m), c = s.why ? mix(M.shell, M.bitumen, .5) : M.shell;
    disc(g, x, y, 31, M.bitumen); disc(g, x, y, 25, c); if (!s.why) { disc(g, x, y, 14, M.carnelian); disc(g, x, y, 7, M.gold); }
    if (!s.go && !over(s) && g.px > .3) for (let d = 0; d < 4; d++) if (plan(s).at[s.m.i][d] >= 0) { g.save(); g.translate(x, y); g.rotate(LOOK[d]); for (const [w, q] of [[17, M.bitumen], [9, M.shell]]) line(g, [[54, -15], [68, 0], [54, 15]], w, q); g.restore(); }
  },
  over3(g, s, pal, v, now) {
    const p = plan(s), [x, y] = s.why ? [s.why.x, s.why.y] : spot(s.m), dead = s.why && now - (v.fell || 0), on = !s.why && !(s.z && s.lives <= 0);
    s.b.forEach(b => this.demon(g, s, b, p, v, now, x, y, on));
    for (const q of v.smoke || []) {      // it goes up in smoke: a last red moment, and black clouds
      const a = now - q.at; if (a < 0 || a > 2400) continue; const k = clamp(a / 420); if (k < 1) g.solid(made('palace demon'), { x: q.x, y: q.y, z: FLOOR + 30 * k, s: 86 * (1 - .55 * k), kz: 1 + 1.1 * k, turn: TURN[q.d] + 5 * k * k, color: mix(M.bitumen, M.carnelian, .3 + .7 * k), rim: M.carnelian, glow: .9 * k });
      for (let e = 0; e < 5; e++) g.solid(made('palace soot'), { x: q.x + 20 * Math.cos(e * 2.4), y: q.y + 14 * Math.sin(e * 2.4), z: 26 + 9 * e, s: 86, color: mix(M.bitumen, M.amethyst, .22), glow: q.at / 1000 + .07 * e }); g.solid('smoke', { x: q.x, y: q.y, z: 30, s: 150, glow: q.at / 1000 });
    }
    if (dead !== 0 && s.why) { const a = v.fell ? clamp(dead / 420) : 1, e = a * a, o = { color: mix(ROBE, M.bitumen, .35 * a), rim: mix(M.gold, M.bitumen, .4) }; g.solid(made('palace bearer'), { x, y, z: FLOOR + 9 * e, s: 90, turn: looks(v, 'me', s.m.f, now) + .5 * e, tilt: 1.35 * e, ...o }); if (v.fell) { g.solid('pool', { x, y, z: FLOOR, s: 250, kz: .8 * (1 - a) + .01, glow: 0 }); g.solid('smoke', { x: x, y: y + 14, z: 30, s: 100, glow: v.fell / 1000 }); } return; }
    if (!on) return; const m = s.m, go = m.i !== m.j, w = m.p / C * Math.PI * 2, turn = looks(v, 'me', m.f, now), born = v.born ? clamp((now - v.born) / 260, .2, 1) : 1, z = FLOOR + (go ? 2.6 * Math.abs(Math.sin(w)) : 0), c = Math.cos(turn), q = Math.sin(turn), S = 90 * born, tip = [x + .265 * S * q, y + .265 * S * c];
    g.solid(made('palace bearer'), { x, y, z, s: S, turn: turn + (go ? .07 * Math.sin(w) : 0), tilt: go ? .07 : 0, color: ROBE, rim: M.gold, glow: .07 });
    g.solid('flame', { x: tip[0], y: tip[1], z: z + .55 * S, s: 92 * born }); g.solid('pool', { x: tip[0], y: tip[1], z: FLOOR, s: 285, kz: .62 * born });
    if (!s.go && !over(s) && g.px > .3) { g.at(FLOOR + 3, 5); g.glow = 1.1; for (let d = 0; d < 4; d++) if (p.at[m.i][d] >= 0) { g.save(); g.translate(x, y); g.rotate(LOOK[d]); line(g, [[56, -15], [71, 0], [56, 15]], 9, mix(M.gold, M.shell, .5)); g.restore(); } g.glow = 0; g.at(); }
  },
  /** One of the brood. All alike in stone: you know them by the way they go. The hunter leans forward and lopes, the one on its rounds walks upright and rolls from side to side, and the one that lies in wait creeps, crouches, trembles, and runs. */
  demon(g, s, b, p, v, now, x0, y0, on) {
    let [x, y] = spot(b), turn = looks(v, b.n, b.d, now), tilt = 0, kz = 1, z = FLOOR; const go = b.i !== b.j, w = b.p / C * Math.PI * 2, S = 88, still = Math.sin(s.t / 420 + b.n * 2);
    if (b.k === 0) { tilt = .20 + (go ? .10 * Math.sin(w * 2) : .03 * still); z += go ? 7 * Math.abs(Math.sin(w)) : 0; } else if (b.k === 1) { tilt = -.06; turn += go ? .24 * Math.sin(w) : .12 * still; z += go ? 2 * Math.abs(Math.sin(w)) : 0; }
    else if (b.run === 2) { kz = .62; tilt = .16; x += 1.3 * Math.sin(s.t / 19); } else if (b.run) { tilt = .46; z += 11 * Math.abs(Math.sin(w)); } else { kz = .78; tilt = .20 + (go ? .05 * Math.sin(w * 2) : .02 * still); }
    const o = { color: mix(mix(M.slate, M.amethyst, .4), M.shell, .16), rim: mix(M.shell, M.jasper, .14), glow: .07 };      // a little light of their own, or nobody would see them in the dark
    if (b.b >= 0) {      // it blows: it leans over, and the flame bends away from it and grows small
      const a = 1 - b.t / breath(s), [u, w] = lampAt(b.b), dx = u - x, dy = w - y, l = Math.hypot(dx, dy); turn = Math.atan2(dx, dy); x += dx / l * 13; y += dy / l * 13; tilt = .16 + .16 * Math.min(1, a * 5); kz = .94 + .04 * Math.sin(s.t / 60);
      g.solid(made('palace breath'), { x: x + dx / l * 58, y: y + dy / l * 58, z: 44, s: 74, turn, color: M.shell }); g.solid('flame', { x: u, y: w, z: 25, s: 49 * (1 - .62 * a) * (1 + .08 * Math.sin(s.t / 35)), turn, tilt: .25 + 1.0 * a });
    } else { const c = Math.cos(turn), q = Math.sin(turn); g.solid(made('palace eyes'), { x, y, z, s: S, kz, turn, tilt, color: M.carnelian, glow: b.run ? 5.5 : 3.4 }); g.solid('pool', { x: x + 24 * q, y: y + 24 * c, z: FLOOR, s: 62, kz: .35 }); }
    if (on) { const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy) || 1; if (d < 420 && clear(p, x0, y0, x, y)) { const L = 118 + .45 * d; g.solid(made('palace shade'), { x: x + dx / d * (L / 2 - 8), y: y + dy / d * (L / 2 - 8), z: FLOOR + 1.6, s: L, turn: Math.atan2(-dx, -dy), color: ['#ffffff', '#cccccc', '#999999', '#666666'][Math.min(3, (d / 105) | 0)] }); } }
    g.solid(made('palace demon'), { x, y, z, s: S, kz, turn, tilt, ...o });
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v;
    if (a.type === 'key') {
      const d = KEYS.indexOf(a.key); if (d < 0) return false; if (!a.step) return turn(s, d, ctx);
      s.go = 1; const m = s.m; if (s.z) { run(s, s.z, ctx); return true; }      // one whole cell at once: how it plays itself
      if (a.step > 1 && m.i === m.j) { m.q = m.d = -1; run(s, 150, ctx); return true; } if (m.i === m.j) { m.q = d; m.d = -1; run(s, DT, ctx); } else if (d === back(m.d)) turn(s, d, ctx);
      const to = m.j; for (let k = 0; k < 40 && !s.z && !over(s) && m.i !== to; k++) run(s, DT, ctx); if (!s.z && m.i === to) { m.j = to; m.p = 0; m.q = m.d = -1; } return true;
    }
    if (a.type === 'swipe') return turn(s, KEYS.indexOf(a.dir), ctx);
    if (a.type === 'press') { if (!s.go) return false; (v.f ||= {})[a.id] = [a.x, a.y, 0, 0]; v.tk = ctx.now; return true; }      // the finger is ours: tick looks after it
    if (a.type === 'drag') {
      if (a.phase !== 'move' || !v.g) { v.g = a.phase === 'end' ? null : [a.phase === 'start' ? a.x0 : a.x, a.phase === 'start' ? a.y0 : a.y]; if (a.phase !== 'start') return false; }
      const d = this.stroke(v.g, a.x, a.y); if (d < 0) return false; v.g = [a.x, a.y]; return turn(s, d, ctx);
    }
    return a.type === 'tap' && a.x != null && turn(s, this.toward(s, a.x, a.y), ctx);
  },
  /** Which way a finger has gone, once it has gone far enough. */
  stroke(o, x, y) { const dx = x - o[0], dy = y - o[1]; return Math.max(Math.abs(dx), Math.abs(dy)) < 36 ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; },
  /** Which way leads to a point: along the longer side, or if there is a wall, along the other. */
  toward(s, x, y) {
    const [a, b] = spot(s.m), dx = x - a, dy = y - b, h = dx > 0 ? 0 : 2, w = dy > 0 ? 1 : 3, at = plan(s).at[s.m.p >= C / 2 ? s.m.j : s.m.i], [one, two] = Math.abs(dx) > Math.abs(dy) ? [h, w] : [w, h]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 45) return -1;
    return at[one] >= 0 || Math.min(Math.abs(dx), Math.abs(dy)) < 45 ? one : two;
  },
  tick(s, dt, ctx) {
    const v = ctx.v, F = v.f || {}, down = ctx.hands?.fingers; let did = false;
    if (!(ctx.now - v.tk <= 600)) { s.go = 0; v.f = null; }      // you have been away: it waits for you
    if (!s.go || over(s)) return false;
    if (down) for (const id in F) {      // a finger: where it was, whether it has drawn, how long it rests, whether it leads
      const f = down.find(q => q.id == id), o = F[id], on = f && f.y < 1000 && f.y > 0; if (!f) { delete F[id]; if (!o[2] && !o[4]) did = turn(s, this.toward(s, o[0], o[1]), ctx) || did; continue; }
      const d = o[4] && on ? -1 : this.stroke(o, f.x, f.y); if (d >= 0) { F[id] = [f.x, f.y, 1, 0, 0]; did = turn(s, d, ctx) || did; continue; }      // one long stroke can turn many times
      o[3] += dt; const [x, y] = spot(s.m), still = s.m.i === s.m.j && Math.min(Math.abs(f.x - x), Math.abs(f.y - y)) < 45;
      if (on && (o[4] ||= o[3] > (o[2] ? still ? 400 : 1e9 : 260))) did = turn(s, this.toward(s, f.x, f.y), ctx) || did;      // and one that rests leads the way, wherever it goes then
    }
    const L = v.look ||= {}, k = Math.min(1, dt / 55); L.me = near(L.me ?? TURN[s.m.f], TURN[s.m.f], k); for (const b of s.b) L[b.n] = near(L[b.n] ?? TURN[b.d], TURN[b.d], k * .6);
    v.tk = ctx.now; const n = s.b.length * 100 + s.lives, l = s.lit.reduce((a, x) => a + (x ? 1 : 0), 0); run(s, dt, ctx); return did || over(s) || n !== s.b.length * 100 + s.lives || l !== s.lit.reduce((a, x) => a + (x ? 1 : 0), 0);
  },
  status: s => (s.lives <= 0 ? 'lost' : over(s) ? 'won' : null),

  boon(s, id, ctx) {
    const i = cellOf(id), h = halls(s, i), n = s.b.length, old = h.every(j => s.lit[j] > 1); s.go = 0; if (s.z && s.lives > 0) { s.z = 0; s.why = null; s.m = start(); }
    if (old) { if (!s.b.length) return 'The light stays.'; const D = flow(plan(s), [i], () => true), b = s.b.reduce((a, c) => (D[nest(c)] < D[nest(a)] ? c : a)); s.b.splice(s.b.indexOf(b), 1); dawn(s, i, ctx); return 'The demon nearest to the light goes up in smoke.'; }
    for (const j of h) { if (!s.lit[j]) (ctx.v.on ||= {})[j] = ctx.now; s.lit[j] = 2; } dawn(s, i, ctx); const gone = n - s.b.length; return gone > 1 ? 'Light runs down the halls, and the demons in them are gone.' : gone ? 'Light runs down the halls, and a demon goes up in smoke.' : 'Light runs down the halls, and stays.';
  },
  wound: s => cid(s.why ? s.why.i : GATE),
  revive(s, id, ctx) {
    s.lives = 2; s.z = 0; s.why = null; s.m = start(); s.go = 0; for (const b of s.b) { b.b = -1; b.c = 1500; } const was = JSON.parse(JSON.stringify(s)), say = this.boon(s, id, ctx);
    if (this.status(s) !== 'won') return say.slice(0, -1) + ', and two flames are left.';
    Object.assign(s, was, { lives: 3 }); return 'Three flames are left. The last of the dark you light yourself.';
  },
  stake(s, id) { return halls(s, cellOf(id)).every(j => s.lit[j] > 1) ? 'the nearest demon goes up in smoke' : 'light runs from here down its halls and stays, and demons in them are gone'; },
  auto(s) {
    if (over(s)) return null; const d = s.z ? -1 : think(s), key = KEYS[d < 0 ? s.m.f : d]; if (d < 0) return { type: 'key', key, dir: key, step: 2 };
    return { type: 'key', key, dir: key, step: 1, slot: cid(plan(s).at[s.m.i === s.m.j ? s.m.i : s.m.j][d]) };
  },
  sign(g, ink) { for (const [x, y, w, h] of [[80, 80, 840, 90], [80, 830, 330, 90], [590, 830, 330, 90], [80, 80, 90, 840], [830, 80, 90, 840]]) { g.fillStyle = ink; g.fillRect(x, y, w, h); } g.fillStyle = ink; g.beginPath(); g.moveTo(500, 240); g.bezierCurveTo(560, 400, 680, 460, 660, 610); g.bezierCurveTo(640, 760, 360, 760, 340, 610); g.bezierCurveTo(330, 510, 430, 480, 500, 240); g.closePath(); g.fill(); },
};
