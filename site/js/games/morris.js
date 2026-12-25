// Morris. Two or three squares, one inside the other, cut into a slab; men are laid on the points, then slide along
// the lines, and three in a line take one of the others off the board.
// s.b holds the name of the man on each point, or 0: 'm4' is yours, 'f2' theirs. A man keeps his name wherever he
// goes, so the board inside him travels with him. The points between them have names of their own, new ones each time
// a man leaves: what was in there went with him.
import { M, tray, tile, disc, ring, rosette, line, poly, rr, mix, shade, lab, fine, clamp, lerp, easeInOut } from '../lib.js';

/* ---------- the points ---------- */
/** So many squares, one inside the other: where their points are, which are joined, and which three make a line. */
function lay(rings) {
  const P = [], find = (x, y) => P.findIndex(p => p[0] === x && p[1] === y), lines = [], near = [];
  for (let y = -rings; y <= rings; y++) for (let x = -rings; x <= rings; x++) { const h = Math.max(Math.abs(x), Math.abs(y)); if (h && (x === 0 || y === 0 || Math.abs(x) === Math.abs(y))) P.push([x, y]); }
  for (let h = 1; h <= rings; h++) for (const [a, b] of [[-h, 0], [h, 0], [0, -h], [0, h]]) lines.push([-h, 0, h].map(t => (a ? find(a, t) : find(t, b))));
  if (rings > 2) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) lines.push([1, 2, 3].map(h => find(a * h, b * h)));
  P.forEach(([x, y], i) => { near[i] = P.map((q, j) => j).filter(j => { const [u, w] = P[j], h = Math.max(Math.abs(x), Math.abs(y)), k = Math.max(Math.abs(u), Math.abs(w)); return h === k ? Math.abs(x - u) + Math.abs(y - w) === h && (x === u || y === w) : Math.abs(h - k) === 1 && ((x === 0 && u === 0 && y * w > 0) || (y === 0 && w === 0 && x * u > 0)); }); });
  return { rings, P, N: P.length, lines, near, L: lines.map(l => l.reduce((m, i) => m | 1 << i, 0)), T: P.map((_, i) => lines.filter(l => l.includes(i)).map(l => l.reduce((m, j) => (j === i ? m : m | 1 << j), 0))), A: near.map(l => l.reduce((m, i) => m | 1 << i, 0)) };
}
const BOARD = { 2: lay(2), 3: lay(3) };
const bits = x => { x -= (x >> 1) & 0x55555555; x = (x & 0x33333333) + ((x >> 2) & 0x33333333); return Math.imul((x + (x >> 4)) & 0x0f0f0f0f, 0x01010101) >> 24; };
const closes = (B, m, i) => B.T[i].some(t => (m & t) === t);
const lined = (B, m) => B.L.reduce((u, l) => ((m & l) === l ? u | l : u), 0);
const free3 = (m, z, h) => !h && bits(m) <= 3;

/* ---------- the state ---------- */
const mask = (s, k) => s.b.reduce((m, id, i) => (id && id[0] === k ? m | 1 << i : m), 0);
const mine = s => mask(s, 'm'), theirs = s => mask(s, 'f'), kept = s => s.b.reduce((m, id, i) => (id && s.safe.includes(id) ? m | 1 << i : m), 0);
const left = (s, who) => bits(who === 1 ? mine(s) : theirs(s)) + s.hand[who - 1];
const named = (s, i) => 'p' + i + (s.born[i] ? 'x' + s.born[i] : '');
const where = (s, id) => (id[0] === 'p' ? parseInt(id.slice(1), 10) : s.b.indexOf(id));
/** The men that may be taken: not out of a line, unless there is nothing else; never one that is safe. */
function prey(B, m, z) { const o = m & ~z & ~lined(B, m); return o || m & ~z; }
/** Where the man on point i can go. */
function ways(B, all, m, z, i, hand) { return ((z >> i & 1) || free3(m, z, hand) ? (1 << B.N) - 1 : B.A[i]) & ~all; }
function stuck(s, who) {
  if (s.hand[who - 1]) return false; const B = BOARD[s.r], a = mine(s), f = theirs(s), m = who === 1 ? a : f, z = who === 1 ? kept(s) : 0;
  for (let i = 0; i < B.N; i++) if (m >> i & 1 && ways(B, a | f, m, z, i, 0)) return false; return true;
}

/* ---------- thinking ---------- */
const WIN = 100000, DEEP = 12, list = Array.from({ length: DEEP + 1 }, () => new Int32Array(1400));
let nodes = 0, cap = 0, B = BOARD[2];
/** All moves of the men a against b, the ones that take first: from + 1, to, the man taken + 1. */
function moves(a, b, z, ha, out) {
  const all = a | b, full = (1 << B.N) - 1, A = B.A, T = B.T; let n = 0, k = 700, loot = -1; const wide = free3(a, z, ha);
  const go = (f, m, open) => { for (let r = open; r; r &= r - 1) { const t = 31 - Math.clz32(r & -r), U = T[t]; let hit = false; for (let j = 0; j < U.length; j++) if ((m & U[j]) === U[j]) hit = true;
    if (hit) { if (loot < 0) loot = prey(B, b, z); if (loot) { for (let q = loot; q; q &= q - 1) out[n++] = f | t << 5 | (32 - Math.clz32(q & -q)) << 10; continue; } } out[k++] = f | t << 5; } };
  if (ha) go(0, a, full & ~all); else for (let r = a; r; r &= r - 1) { const f = 31 - Math.clz32(r & -r); go(f + 1, a & ~(1 << f), (wide || z >> f & 1 ? full : A[f]) & ~all); }
  for (let i = 700; i < k; i++) out[n++] = out[i]; return n;
}
/** What the board is worth to a, who is to move. */
function worth(a, b, z, ha, hb) {
  const all = a | b, L = B.L, na = bits(a), nb = bits(b); let v = (na + ha - nb - hb) * 100, ga = 0, gb = 0;
  for (let i = 0; i < L.length; i++) { const l = L[i], x = a & l, y = b & l; if (!y && x) { const k = bits(x); v += k === 3 ? 13 : k === 2 ? 17 : 2; } else if (!x && y) { const k = bits(y); v -= k === 3 ? 13 : k === 2 ? 15 : 2; } }
  for (let r = a; r; r &= r - 1) ga += bits(B.A[31 - Math.clz32(r & -r)] & ~all); for (let r = b; r; r &= r - 1) gb += bits(B.A[31 - Math.clz32(r & -r)] & ~all);
  return v + (ha || na > 3 ? ga * 3 : 30) - (hb || nb > 3 ? gb * 3 : 30);
}
function seek(a, b, z, ha, hb, d, lo, hi) {
  if (++nodes > cap) return 0;
  if (bits(a) + ha < 3) return -WIN - d;
  if (d <= 0) return worth(a, b, z, ha, hb);
  const out = list[d], n = moves(a, b, z, ha, out); if (!n) return -WIN - d;
  let top = -1e9;
  for (let i = 0; i < n; i++) {
    const c = out[i], f = (c & 31) - 1, t = c >> 5 & 31, k = (c >> 10) - 1; let m = a | 1 << t, y = z; if (f >= 0) { m &= ~(1 << f); if (z >> f & 1) y = y & ~(1 << f) | 1 << t; }
    const v = -seek(k >= 0 ? b & ~(1 << k) : b, m, y, hb, f < 0 ? ha - 1 : ha, d - 1, -hi, -lo);
    if (v > top) { top = v; if (v > lo) lo = v; if (lo >= hi) break; }
  }
  return top;
}
/** The best move for a: looks up to `deep` moves on, at no more than `limit` positions. slip(): how wrong it is about each. */
function best(r, a, b, z, ha, hb, deep, limit, slip = null) {
  B = BOARD[r]; nodes = 0; cap = limit; const out = new Int32Array(1400), n = moves(a, b, z, ha, out); let ms = Array.from(out.subarray(0, n)), pick = null, score = 0;
  if (!n) return null; const err = slip && new Map(ms.map(c => [c, slip(c)]));
  for (let d = 1; d <= deep; d++) {
    let lo = -1e9; const got = [];
    for (const c of ms) {
      const f = (c & 31) - 1, t = c >> 5 & 31, k = (c >> 10) - 1; let m = a | 1 << t, y = z; if (f >= 0) { m &= ~(1 << f); if (z >> f & 1) y = y & ~(1 << f) | 1 << t; }
      const e = err ? err.get(c) : 0, v = e - seek(k >= 0 ? b & ~(1 << k) : b, m, y, hb, f < 0 ? ha - 1 : ha, d - 1, -1e9, e - lo);
      if (nodes > cap) break; got.push([v, c]); if (v > lo) lo = v;
    }
    if (nodes > cap && pick) break; if (!got.length) { pick = pick || ms[0]; break; }
    got.sort((p, q) => q[0] - p[0]); pick = got[0][1]; score = got[0][0]; ms = [...got.map(g => g[1]), ...ms.filter(c => !got.some(g => g[1] === c))]; if (nodes > cap || Math.abs(score) >= WIN / 2) break;
  }
  return { from: (pick & 31) - 1, to: pick >> 5 & 31, take: (pick >> 10) - 1, score };
}
/** A line is closed: which of theirs to take. */
function loot(r, a, b, z, ha, hb, limit) {
  B = BOARD[r]; let at = -1, top = -1e9;
  for (let q = prey(B, b, z); q; q &= q - 1) { const k = 31 - Math.clz32(q & -q); nodes = 0; cap = limit; let v = 0; for (let d = 1; d < 5; d++) { const w = -seek(b & ~(1 << k), a, z, hb, ha, d, -1e9, 1e9); if (nodes > cap) break; v = w; } if (v > top) { top = v; at = k; } }
  return at;
}
function reply(s, rng) {
  const f = theirs(s), a = mine(s), z = kept(s), h = s.hard, out = new Int32Array(1400); B = BOARD[s.r];
  if (rng.chance(clamp(.62 - h * .75, .03))) { const n = moves(f, a, z, s.hand[1], out), c = out[rng.int(n)]; return { from: (c & 31) - 1, to: c >> 5 & 31, take: (c >> 10) - 1 }; }
  const wide = 60 * (1 - h) ** 2 + 5;
  return best(s.r, f, a, z, s.hand[1], s.hand[0], 1 + Math.round(h * 5), 12000, c => (rng.f() - .5) * wide);
}

/* ---------- where things lie ---------- */
const GEO = { 2: { p: 167, s: 140 }, 3: { p: 117, s: 102 } }, QUIET = 16, LAMPS = QUIET / 2, SEAT = 68, RIM = 47;
const spot = (r, i) => { const { p, s } = GEO[r], [x, y] = BOARD[r].P[i]; return [500 + x * p - s / 2, 500 + y * p - s / 2, s]; };
/** The place of man i of n beside the board: yours in front of you, theirs on the far side. */
const seat = (who, i, n) => [500 + (i - (n - 1) / 2) * SEAT, who === 1 ? 1000 - RIM : RIM];
const rack = s => Math.max(s.r === 2 ? 3 : 4, s.hand[0], s.hand[1]);
const near2 = (s, x, y) => { let at = -1, d = 1e9; const { p, s: w } = GEO[s.r]; BOARD[s.r].P.forEach(([a, b], i) => { const q = Math.hypot(500 + a * p - x, 500 + b * p - y); if (q < d) { d = q; at = i; } }); return d < w * .75 ? at : -1; };

/* ---------- moves ---------- */
const nameAt = (s, i) => s.b[i] || named(s, i);
function leave(s, i) { s.b[i] = 0; s.born[i] = (s.born[i] || 0) + 1; }
function putDown(s, who, i) { return s.b[i] = (who === 1 ? 'm' : 'f') + s.n++; }
const quiet = s => !s.hand[0] && !s.hand[1];
/** A man of `who` has come to point i: is a line closed, and is there a man to take? */
function arrive(s, who, i, ctx) {
  const B = BOARD[s.r], a = mine(s), f = theirs(s), own = who === 1 ? a : f, other = who === 1 ? f : a;
  if (who === 2) s.last = s.b[i];
  if (closes(B, own, i) && prey(B, other, who === 1 ? 0 : kept(s))) { s.take = who; s.due = 1; s.then = 3 - who; s.q = 0; if (ctx) { ctx.v.shut = { t0: ctx.now, i }; ctx.v.take = ctx.now; ctx.sound(who === 1 ? 'clear' : 'reply'); ctx.say(who === 1 ? 'Three in a line. Take one of their men.' : 'They have three in a line, and take a man.'); } return; }
  s.turn = 3 - who; if (ctx) ctx.sound(who === 1 ? 'place' : 'reply');
}
function remove(s, i, who, ctx) {
  leave(s, i); if (--s.due <= 0) { s.take = 0; s.due = 0; s.turn = s.then || 3 - who; s.then = 0; }
  if (ctx && left(s, 3 - who) === 3 && quiet(s)) ctx.say(who === 1 ? 'They have three men left, and may jump to any point.' : 'You have three men left. They may jump to any point.');
}
function shift(s, who, from, to, ctx) {
  const id = s.b[from], fly = !(BOARD[s.r].A[from] >> to & 1), was = quiet(s); leave(s, from); s.b[to] = id; s.sel = null; if (was) s.q++;
  if (ctx) (ctx.v.go ||= {})[id] = { t0: ctx.now, fly };
  arrive(s, who, to, ctx);
  if (ctx && who === 2 && !s.take && !game.status(s)) {
    const l = Math.ceil((QUIET - s.q) / 2), d = left(s, 1) - left(s, 2);
    if (l === 3) ctx.say(`Three lights left. When the last goes out, more men win. ${d > 0 ? 'You have more.' : d < 0 ? 'They have more.' : 'You have the same.'}`);
    else if (l === 1) ctx.say(`The last light. ${d > 0 ? 'Hold on, and the board is yours.' : d < 0 ? 'Only three in a line can save this board.' : 'Only three in a line can win it now.'}`);
  }
}
function bring(s, who, i, ctx) {
  const k = --s.hand[who - 1], id = putDown(s, who, i); if (ctx) { const [x, y] = seat(who, k, rack(s)); (ctx.v.from ||= {})[id] = { x: x - 28, y: y - 28, s: 56 }; (ctx.v.go ||= {})[id] = { t0: ctx.now, fly: true }; }
  const done = quiet(s); arrive(s, who, i, ctx); if (ctx && done && !s.take) ctx.say('All men are down. Now slide them along the lines.');
}
const yours = s => s.turn === 1 && !game.status(s);
/** The points the chosen man can go to. */
const aims = s => { if (!s.sel || s.take || s.hand[0] || s.turn !== 1) return 0; const i = s.b.indexOf(s.sel), a = mine(s); return i < 0 ? 0 : ways(BOARD[s.r], a | theirs(s), a, kept(s), i, 0); };
const spoils = s => (s.take === 1 ? prey(BOARD[s.r], theirs(s), 0) : 0);

/* ---------- dealing ---------- */
const blank = (r, men, hard) => ({ r, b: Array(BOARD[r].N).fill(0), hand: [men, men], n: 0, born: {}, turn: 1, take: 0, due: 0, then: 0, sel: null, q: 0, last: null, safe: [], hard: +hard.toFixed(2) });
/** on: how many each side has down already; less: how many fewer they have to put down after that. */
function opening(rng, r, men, on, hard, less = 0) {
  const s = blank(r, men, hard), B = BOARD[r], full = (1 << B.N) - 1;
  for (let k = 0; k < on * 2; k++) {
    const who = k & 1 ? 2 : 1, a = who === 1 ? mine(s) : theirs(s), f = who === 1 ? theirs(s) : mine(s); let at = -1, top = -1e9;
    for (let i = 0; i < B.N; i++) { if (!(full & ~(a | f)) || s.b[i] || closes(B, a, i)) continue; let v = rng.f() * 3 + B.near[i].length * .35; for (const t of B.T[i]) v += (f & t) === t ? 6 : !(f & t) ? bits(a & t) * .5 : 0; if (v > top) { top = v; at = i; } }
    s.hand[who - 1]--; putDown(s, who, at);
  }
  s.hand[1] -= less; return s;
}

/* ---------- colours ---------- */
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) { const a = lab(tint); let d = 9; for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.slate]) { const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (q > .06 && q < d) { d = q; k = m; } } kinOf.set(tint, k); }
  return k;
}
const SLAB = 30, CUT = 11, GROOVE = 7;               // the slab, how deep its lines are cut, and half their width
const trim = (pal, who) => (who === 1 ? (pal.me === M.shell ? M.lapis : M.shell) : pal.foe === M.bitumen ? M.shell : M.bitumen);
/** A squat stone with eight sides, seen from above. */
const eight = (g, x, y, r, c) => poly(g, Array.from({ length: 8 }, (_, k) => { const a = (k + .5) * Math.PI / 4; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }), c);
function man(g, who, pal, r = 390) {
  const c = who === 1 ? pal.me : pal.foe, e = who === 1 ? pal.meRim : pal.foeRim, t = trim(pal, who);
  if (who === 1) {
    disc(g, 500, 500, r * 1.08, M.bitumen); disc(g, 500, 500, r, e); disc(g, 500, 500, r * .9, c); if (!fine(g, r, 11)) return;
    ring(g, 500, 500, r * .36, r * .07, t); disc(g, 500, 500, r * .16, t); if (fine(g, r, 22)) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; disc(g, 500 + Math.cos(a) * r * .64, 500 + Math.sin(a) * r * .64, r * .085, t); }
  } else {
    eight(g, 500, 500, r * 1.16, M.bitumen); eight(g, 500, 500, r * 1.07, e); eight(g, 500, 500, r * .93, c); if (!fine(g, r, 11)) return;
    for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, b = a + Math.PI / 4, q = r * .93, k = r * .42; poly(g, [[500 + q * Math.cos(a), 500 + q * Math.sin(a)], [500 + q * Math.cos(b), 500 + q * Math.sin(b)], [500 + k * Math.cos(b), 500 + k * Math.sin(b)], [500 + k * Math.cos(a), 500 + k * Math.sin(a)]], shade(c, [.02, -.05, -.08, -.05, .02, .07, .09, .06][i])); }
    eight(g, 500, 500, r * .42, t); eight(g, 500, 500, r * .24, c);
  }
}
/** A long rounded field, drawn with enough points to be round in stone. */
function capsule(g, x0, x1, y, r) { g.beginPath(); for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + i / 16 * Math.PI; g[i ? 'lineTo' : 'moveTo'](x0 + r * Math.cos(a), y + r * Math.sin(a)); } for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI; g.lineTo(x1 + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); }
const crown = (g, pal, r = 390) => { for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; poly(g, [[500 + r * .82 * Math.cos(a - .2), 500 + r * .82 * Math.sin(a - .2)], [500 + r * 1.24 * Math.cos(a), 500 + r * 1.24 * Math.sin(a)], [500 + r * .82 * Math.cos(a + .2), 500 + r * .82 * Math.sin(a + .2)]], pal.accent); } ring(g, 500, 500, r * .84, r * .13, pal.accent); };
/** 0..1 since something happened, 1 long after. */
const since = (v, t0, now, T) => (v.calm || t0 === undefined || now < t0 ? 1 : clamp((now - t0) / T));

const game = {
  id: 'morris', name: 'Morris', age: 'Spain, 1283, and far older', against: true,
  rule: 'Put your men down in turn, then slide them along the lines. Three in a line take one of theirs; leave them two, or no way to move, and you have won.',
  boonRule: 'Win inside one of their men and it is gone, inside an empty point and a man of yours stands there, inside your own man and nobody can ever take it.',
  tween: 260, relief: { tile: 200, piece: 60, pieceStep: 20, bevel: 10, few: true },

  init(rng, { hard }) {
    const small = hard < .26, want = lerp(60, 0, clamp(hard * 1.3)); let keep = null, miss = 1e9;
    for (let k = 0; k < 3 && miss > 22; k++) {
      const s = small ? (hard < .12 ? opening(rng, 2, 8, 4, hard, 4) : opening(rng, 2, 7, 5, hard, 1)) : opening(rng, 3, 9, 6, hard, hard < .45 ? 2 : hard < .7 ? 1 : 0), m = best(s.r, mine(s), theirs(s), 0, s.hand[0], s.hand[1], 3, 260), d = Math.abs(m.score - want); if (d < miss) { miss = d; keep = s; }
    }
    return keep;
  },
  near(rng, { hard }) {
    const r = hard < .26 ? 2 : 3, B = BOARD[r];
    for (let k = 0; k < 60; k++) {
      const s = blank(r, 0, hard), at = rng.shuffle(B.P.map((_, i) => i)), n = r === 2 ? rng.range(6, 7) : rng.range(6, 8); at.slice(0, 3).forEach(i => putDown(s, 2, i)); at.slice(3, 3 + n).forEach(i => putDown(s, 1, i));
      const a = mine(s), f = theirs(s), all = a | f, reach = (m, wide) => B.P.some((_, i) => !(all >> i & 1) && B.T[i].some(t => (m & t) === t) && (wide || B.near[i].some(j => m >> j & 1 && !B.T[i].some(t => (m & t) === t && t >> j & 1) || (m >> j & 1 && B.T[i].some(t => (m & t) === t && !(t >> j & 1))))));
      if (lined(B, f) || reach(f, true) || reach(a, false) || stuck(s, 1)) continue;
      const gap = B.P.map((_, i) => i).filter(i => !s.b[i] && closes(B, a, i)), foes = at.slice(0, 3);
      return { s, home: nameAt(s, gap.length && rng.chance(.5) ? rng.pick(gap) : rng.pick(foes)) };
    }
    const s = blank(3, 0, hard); [0, 13, 22].forEach(i => putDown(s, 2, i)); [2, 5, 9, 16].forEach(i => putDown(s, 1, i)); return { s, home: s.b[0] };
  },

  slots(s, pal, v) {
    const by = kin(pal.tint), own = mix(pal.me, pal.tint, .42), foe = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22), P = BOARD[s.r].P, out = [], late = [];
    s.b.forEach((id, i) => {
      const [x, y, w] = spot(s.r, i), h = Math.max(Math.abs(P[i][0]), Math.abs(P[i][1]));
      if (!id) { out.push({ id: named(s, i), x, y, s: w, tint: mix(pal.tint, by, (s.r - h) * .34 + .06 * (i % 3)), label: 'an empty point', enter: 'none' }); return; }
      const yours = id[0] === 'm', k = { id, x, y, s: w, tint: yours ? own : foe, label: yours ? (s.safe.includes(id) ? 'your crowned man' : 'your man') : 'their man' }; if (v && v.from && v.from[id]) k.from = v.from[id];
      (v && v.go && v.go[id] || id === s.sel ? late : out).push(k);
    });
    return [...out, ...late];
  },

  base(g, s, pal, v, now) {
    tray(g, pal);
    const { p, s: w } = GEO[s.r], B = BOARD[s.r], r = s.r, E = r * p + w / 2 + 9, o = GROOVE, n = rack(s), a = mine(s), f = theirs(s), live = !this.status(s);
    const stone = (pts, c, key) => { g.fillStyle = shade(c, ((key * 7) % 5 - 2) * .007); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(500 + x, 500 + y) : g.moveTo(500 + x, 500 + y))); g.closePath(); };
    const box = (h, back) => { const q = back ? [[-h, -h], [-h, h], [h, h], [h, -h]] : [[-h, -h], [h, -h], [h, h], [-h, h]]; q.forEach(([x, y], i) => (i ? g.lineTo(500 + x, 500 + y) : g.moveTo(500 + x, 500 + y))); g.closePath(); };
    const slab = pal.dark ? mix(mix(M.slate, pal.cell, .22), M.bitumen, .3) : mix(pal.cell, M.slate, .22), pitch = mix(M.bitumen, pal.bg, .12), vein = mix(slab, pal.ink, .3), rich = fine(g, 9, 5);
    const inlay = (pts, c, h = 2) => { if (g.carve) g.at(SLAB - 1, h); poly(g, pts.map(([x, y]) => [500 + x, 500 + y]), c); }, gem = (x, y, q, c) => inlay([[x, y - q], [x + q, y], [x, y + q], [x - q, y]], c, 3);
    // the slab: stones laid so close that only the lines are left between them, and bitumen poured in
    if (g.carve) g.at(0, SLAB - CUT); g.fillStyle = pitch; g.fillRect(500 - E + 3, 500 - E + 3, 2 * E - 6, 2 * E - 6);
    if (g.carve) g.at(0, SLAB); g.fillStyle = slab; g.beginPath(); box(E); box(r * p + o, true); g.fill();
    const turned = (pts, k) => { const c = [1, 0, -1, 0][k], q = [0, 1, 0, -1][k]; return pts.map(([x, y]) => [x * c - y * q, x * q + y * c]); }, elbow = (O, I, a) => [[a, -O], [O, -O], [O, -a], [I, -a], [I, -I], [a, -I]];
    for (let h = r; h > 1; h--) for (let k = 0; k < 4; k++) {
      const O = h * p - o, I = (h - 1) * p + o, c = shade(slab, (r - h) * .025 + .015), m = (O + I) / 2; if (g.carve) g.at(0, SLAB); stone(turned(elbow(O, I, o), k), c, k + h); g.fill(); if (!rich) continue;
      if (g.carve) g.at(SLAB - 1, 1.8); g.strokeStyle = vein; g.lineWidth = 2.2; g.lineJoin = 'miter'; stone(turned(elbow(O - 9, I + 9, o + 9), k), slab, 0); g.stroke();
      if (h > 2) for (const [x, y] of turned([[p, -m], [m, -p]], k)) { gem(x, y, 15, mix(M.shell, slab, .35)); gem(x, y, 9.5, mix(M.lapis, slab, .1)); }
    }
    if (g.carve) g.at(0, SLAB); stone([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * (p - o), y * (p - o)]), shade(slab, .03), 3); g.fill();
    if (rich) for (let k = 0; k < 4; k++) for (const side of [-1, 1]) {        // teeth of shell along the edge
      const y0 = -(r * p + o + 8), y1 = -(E - 8), from = w / 2 + 12, to = r * p - w / 2 - 12, n = Math.round((to - from) / 30), d = (to - from) / n;
      for (let i = 0; i < n; i++) { const a = from + i * d; inlay(turned([[a + 3, y0], [a + d - 3, y0], [a + d / 2, y1 + 5]].map(([x, y]) => [x * side, y]), k), mix(M.shell, slab, .5)); }
    }
    // a line that is closed is filled with the colour of whoever closed it
    B.lines.forEach((l, k) => { const who = (a & B.L[k]) === B.L[k] ? 1 : (f & B.L[k]) === B.L[k] ? 2 : 0; if (!who) return; const [A, C] = [l[0], l[2]].map(i => B.P[i]); if (g.carve) { g.at(SLAB - CUT, CUT - 2); g.glow = .35; } line(g, [[500 + A[0] * p, 500 + A[1] * p], [500 + C[0] * p, 500 + C[1] * p]], 2 * o - 2, who === 1 ? pal.me : pal.foe, 'butt'); g.glow = 0; });
    // a bed of bitumen under every point
    if (fine(g, 20, 4)) B.P.forEach(([x, y]) => { if (g.carve) g.at(0, SLAB + 2); g.fillStyle = pitch; rr(g, 500 + x * p - w / 2 - 5, 500 + y * p - w / 2 - 5, w + 10, w + 10, 12); g.fill(); });
    // the lights in the middle: one goes out for every two moves in which nobody closes a line
    const R = r === 2 ? 76 : 48, on = Math.ceil((QUIET - s.q) / 2), moving = quiet(s), round = (x, y, q, n = 40) => { g.beginPath(); for (let i = 0; i < n; i++) g[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(i / n * Math.PI * 2), y + q * Math.sin(i / n * Math.PI * 2)); g.closePath(); g.fill(); }, bulb = r === 2 ? 12 : 8.5;
    if (g.carve) g.at(SLAB - 1, 3); g.fillStyle = vein; round(500, 500, R + bulb * 1.9); if (g.carve) g.at(SLAB - 1, 4.5); g.fillStyle = pitch; round(500, 500, R + bulb * 1.55);
    for (let i = 0; i < LAMPS; i++) { const t = (i + .5) / LAMPS * Math.PI * 2 - Math.PI / 2, lit = LAMPS - i <= on, x = 500 + R * Math.cos(t), y = 500 + R * Math.sin(t); if (g.carve) { g.at(SLAB + 3, 2.5); g.fillStyle = mix(pitch, slab, .5); round(x, y, bulb * 1.22, 20); g.at(SLAB + 5, lit ? 6 : 1); g.glow = lit && moving && live ? .9 : 0; } g.fillStyle = lit ? (moving ? pal.accent : mix(pal.accent, pitch, .35)) : M.bitumen; round(x, y, bulb, 20); g.glow = 0; }
    if (g.carve) g.at(SLAB + 3, 4); g.fillStyle = shade(slab, .05); round(500, 500, R - bulb * 1.7); if (g.carve) g.at(SLAB + 6, 4); rosette(g, 500, 500, (R - bulb * 1.7) * .84, vein, pal.accent); g.at?.();
    // the men still to be put down, yours before you and theirs on the far side
    for (const who of [1, 2]) {
      const turn = live && s.turn === who, y = seat(who, 0, 1)[1], x0 = seat(who, 0, n)[0], x1 = seat(who, n - 1, n)[0], up = s.hand[who - 1] - 1;
      if (g.carve) g.at(0, 9); g.fillStyle = mix(pal.bg, pal.tint, .3); capsule(g, x0, x1, y, 38); g.fill();
      if (turn) { if (g.carve) { g.at(0, 11); g.glow = .55; } g.strokeStyle = who === 1 ? pal.accent : pal.foe; g.lineWidth = 5; capsule(g, x0, x1, y, 38); g.stroke(); g.glow = 0; }
      for (let i = 0; i < n; i++) {
        const [x] = seat(who, i, n), here = i <= up; if (g.carve) g.at(9, 1.5); disc(g, x, y, 27, mix(pal.bg, M.bitumen, .5)); if (!here) continue;
        const next = turn && i === up && !s.take && who === 1;
        if (g.carve) { if (next) { g.at(10, 5); g.glow = .8; ring(g, x, y, 31, 6, pal.accent); g.glow = 0; } g.at(); g.solid(who === 1 ? 'morris bone' : 'morris thorn', { x, y, s: 66, z: next ? 26 : 10, color: who === 1 ? pal.me : pal.foe, rim: trim(pal, who) }); }
        else { if (next) disc(g, x, y, 34, pal.accent); g.save(); g.translate(x - 32, y - 32); g.scale(.064, .064); const px = g.px; g.px = px * .064; man(g, who, pal); g.restore(); g.px = px; }
      }
    }
    g.at?.();
  },

  cell(g, s, slot, pal) {
    if (g.carve) { const h = (SLAB + 7) * 1000 / GEO[s.r].s; g.at(0, h); g.top = h; }
    tile(g, 0, 0, 1000, 1000, slot.tint, where(s, slot.id) + 1, 90);
  },

  face(g, s, slot, pal, v, now) {
    const id = slot.id, i = where(s, id), aim = id[0] === 'p' && aims(s) >> i & 1;
    const z0 = (SLAB + 7) * 1000 / GEO[s.r].s + 6;
    if (id[0] === 'p') {
      if (!aim) return; if (g.carve) { g.at(z0, 50); g.glow = .7; }
      ring(g, 500, 500, 250, 74, pal.accent); disc(g, 500, 500, 86, pal.accent); if (g.carve) { g.glow = 0; g.at(); } return;
    }
    const who = id[0] === 'm' ? 1 : 2, chosen = id === s.sel && !s.take, loot = who === 2 && spoils(s) >> i & 1, safe = s.safe.includes(id);
    if (!g.carve) { if (chosen || loot) { rr(g, 0, 0, 1000, 1000, 90); g.fillStyle = pal.accent; if (chosen) { ring(g, 500, 500, 455, 70, pal.accent); } else eight(g, 500, 500, 490, pal.accent); } man(g, who, pal); if (safe) crown(g, pal); return; }
    const e = v.map && v.map.get(id), go = v.go && v.go[id], q = !v.calm && go && e && e.from && !e.pop ? clamp((now - e.t0) / (v.D || 260)) : -1, up = q < 0 ? 0 : Math.sin(Math.PI * q) * (go.fly ? 900 : 60);
    const rise = chosen ? 190 * easeInOut(since(v, v.sel === id ? v.selAt : undefined, now, 180)) : loot ? 170 * easeInOut(since(v, v.take, now, 320)) : 0;
    if (chosen || loot) { g.at(z0, 34); g.glow = .8; ring(g, 500, 500, 440, 62, pal.accent); g.glow = 0; g.at(); }
    g.solid(who === 1 ? 'morris bone' : 'morris thorn', { x: 500, y: 500, s: 980, z: z0 + up + rise, color: who === 1 ? pal.me : pal.foe, rim: trim(pal, who) });
    if (safe) g.solid('morris crown', { x: 500, y: 500, s: 980, z: z0 + up + rise, color: pal.accent });
    g.top = z0 + 320;
  },

  act(s, a, ctx) {
    if (!yours(s) || (a.type !== 'tap' && a.type !== 'swipe')) return false;
    const B = BOARD[s.r]; let i = a.slot ? where(s, a.slot) : near2(s, a.x, a.y); if (!(i >= 0)) return false;
    const no = say => { ctx.sound('no'); if (say) ctx.say(say); return false; }, id = s.b[i], own = id && id[0] === 'm', a1 = mine(s), all = a1 | theirs(s), z = kept(s);
    if (s.take) { if (!(spoils(s) >> i & 1)) return no(id && !own ? 'That man stands in a line. Take another.' : 'Take one of their men first.'); remove(s, i, 1, ctx); ctx.sound('clear'); return true; }
    if (s.hand[0]) { if (id) return no(own ? 'Put all your men down first.' : ''); bring(s, 1, i, ctx); return true; }
    if (a.type === 'swipe') {
      if (!own) return false; const [x, y] = B.P[i], [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[a.dir] || [0, 0], to = B.near[i].find(j => Math.sign(B.P[j][0] - x) === dx && Math.sign(B.P[j][1] - y) === dy);
      if (to === undefined || s.b[to]) return no(); shift(s, 1, i, to, ctx); return true;
    }
    if (own) { if (!ways(B, all, a1, z, i, 0)) return no('That man cannot move.'); s.sel = s.sel === id ? null : id; ctx.v.sel = s.sel; ctx.v.selAt = ctx.now; ctx.sound('tick'); return true; }
    if (id) return no();
    let from = s.sel ? s.b.indexOf(s.sel) : -1; if (from < 0 || !(ways(B, all, a1, z, from, 0) >> i & 1)) { const can = B.P.map((_, j) => j).filter(j => a1 >> j & 1 && ways(B, all, a1, z, j, 0) >> i & 1); if (can.length !== 1) return no(can.length ? 'Choose the man that goes there.' : 'No man of yours can go there.'); from = can[0]; }
    shift(s, 1, from, i, ctx); return true;
  },
  pending(s) { return (s.take === 2 || (s.turn === 2 && !s.take)) && !this.status(s) ? (s.take ? 720 : 560) : 0; },
  step(s, ctx) {
    const a = mine(s), f = theirs(s), z = kept(s);
    if (s.take === 2) { const i = loot(s.r, f, a, z, s.hand[1], s.hand[0], ctx.rng.chance(.35 + s.hard) ? 1500 : 40); if (i < 0) { s.take = s.due = 0; s.turn = s.then || 1; s.then = 0; return; } remove(s, i, 2, ctx); ctx.sound('drop'); return; }
    const m = reply(s, ctx.rng); if (!m) return; if (m.from < 0) bring(s, 2, m.to, ctx); else shift(s, 2, m.from, m.to, ctx);
  },
  status(s) {
    if (left(s, 2) < 3) return 'won'; if (left(s, 1) < 3) return 'lost'; if (s.take) return null;
    if (stuck(s, s.turn)) return s.turn === 1 ? 'lost' : 'won'; if (s.q < QUIET) return null; const d = left(s, 1) - left(s, 2); return d > 0 ? 'won' : d < 0 ? 'lost' : 'draw';      // the lights are out: whoever has more men
  },

  boon(s, id, ctx) {
    const B = BOARD[s.r], i = where(s, id); s.q = 0;
    const plunder = () => { const j = loot(s.r, mine(s), theirs(s), kept(s), s.hand[0], s.hand[1], 400); if (j >= 0) leave(s, j); return j >= 0; };
    if (id[0] === 'f') { leave(s, i); if (s.take === 1 && !spoils(s)) { s.take = s.due = 0; s.turn = s.then || 2; s.then = 0; } return 'Their man is gone from the board.'; }
    if (id[0] === 'm') { if (!s.safe.includes(id)) { s.safe.push(id); return 'Your man is crowned: nobody can take it, and it may jump to any point.'; } plunder(); return 'Your crowned man takes one of theirs.'; }
    const me = putDown(s, 1, i); ctx.v.up = { id: me, t0: ctx.now }; let say = 'A man of yours stands there.';
    if (closes(B, mine(s), i)) { ctx.v.shut = { t0: ctx.now, i }; if (s.take === 2 || left(s, 2) === 3) { plunder(); say = 'A man of yours closes the line, and one of theirs is gone.'; } else { if (s.take === 1) s.due++; else { s.take = 1; s.due = 1; s.then = s.turn; } s.turn = 1; ctx.v.take = ctx.now; say = 'A man of yours closes the line. Take one of theirs.'; } }
    if (stuck(s, 1)) s.safe.push(me); if (this.status(s) === 'lost') plunder();
    return say;
  },
  /** Their man that closed the last line, or shut you in, or let the lights go out. */
  wound(s) { return s.last && s.b.includes(s.last) ? s.last : s.b.find(id => id && id[0] === 'f') || nameAt(s, 0); },
  revive(s, id, ctx) {
    const at = this.wound(s), was = this.status(s); let say;
    if (id === at && id[0] === 'f') { leave(s, where(s, id)); say = 'Their man was never there'; } else { say = this.boon(s, id, ctx).slice(0, -1); if (was === 'lost' && s.b.includes(at) && at[0] === 'f') { leave(s, where(s, at)); say += ', and the one that beat you was never there'; } }
    Object.assign(s, { take: 0, due: 0, then: 0, turn: 1, sel: null, q: 0 });
    // the men that were taken come back to both sides, until it is a fight again
    const want = s.r === 2 ? 4 : 6, a = Math.max(0, want + 2 - left(s, 1)), f = Math.max(0, want - left(s, 2)); s.hand[0] += a; s.hand[1] += f; if (stuck(s, 1)) s.hand[0]++;
    return say + (a || f ? `. ${a && f ? 'Men that were taken come back to you both' : a ? (a === 1 ? 'One of your men comes back' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six'][a] || 'Many'} of your men come back`) : 'Some of theirs come back too'}.` : '.');
  },
  stake(s, id) {
    if (id[0] === 'f') return 'the man around you is gone from the board'; if (id[0] === 'm') return s.safe.includes(id) ? 'your crowned man takes one of theirs' : 'your man can never be taken, and may jump to any point';
    return closes(BOARD[s.r], mine(s), where(s, id)) ? 'your man stands here and closes a line' : 'a man of yours stands on this point';
  },
  auto(s) {
    if (!yours(s)) return null; const a = mine(s), f = theirs(s), z = kept(s);
    if (s.take === 1) return { type: 'tap', slot: s.b[loot(s.r, a, f, z, s.hand[0], s.hand[1], 300)] };
    const m = best(s.r, a, f, z, s.hand[0], s.hand[1], 8, 2500); if (!m) return null; const to = named(s, m.to);
    if (m.from < 0) return { type: 'tap', slot: to }; const id = s.b[m.from]; return s.sel === id ? { type: 'tap', slot: to } : { type: 'tap', slot: id, to };
  },
  sign(g, c) { for (const h of [330, 170]) { g.strokeStyle = c; g.lineWidth = 56; g.lineJoin = 'round'; g.beginPath(); g.moveTo(500 - h, 500 - h); g.lineTo(500 + h, 500 - h); g.lineTo(500 + h, 500 + h); g.lineTo(500 - h, 500 + h); g.closePath(); g.stroke(); } for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) line(g, [[500 + x * 170, 500 + y * 170], [500 + x * 330, 500 + y * 330]], 56, c, 'butt'); for (const x of [170, 500, 830]) disc(g, x, 170, 92, c); },
};
export default game;
