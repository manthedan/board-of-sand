// Minesweeper. The mines are scorpions. Every deal can be finished without a guess.
import { M, palette, tray, tile, line, disc, poly, piece, mix, shade, lab, fine, fade, text, rr, clamp, easeOut } from '../lib.js';

const MINE = 1, OPEN = 2, FLAG = 4;

/* ---------- the grid ---------- */
const NEAR = {};      // NEAR[n][i] = the cells around cell i
for (const n of [6, 7, 8, 9]) NEAR[n] = [...Array(n * n)].map((_, i) => {
  const r = (i / n) | 0, c = i % n, o = [];
  for (let y = Math.max(0, r - 1); y <= Math.min(n - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(n - 1, c + 1); x++) if (y !== r || x !== c) o.push(y * n + x);
  return o;
});
const count = (s, i) => { let k = 0; for (const j of NEAR[s.n][i]) k += s.b[j] & MINE; return k; };
const total = s => s.b.reduce((a, v) => a + (v & MINE), 0);
/** Open a safe cell, and everything around the zeros it reaches. */
function flood(s, i, seen = []) {
  const todo = [i];
  while (todo.length) {
    const j = todo.pop();
    if (s.b[j] & (OPEN | MINE)) continue;
    s.b[j] = OPEN; seen.push(j);
    if (!count(s, j)) todo.push(...NEAR[s.n][j]);
  }
  return seen;
}

/* ---------- deduction ----------
   Sets of cells are three 27-bit masks, so that comparing two numbers is cheap. */
const bits = x => { x -= x >> 1 & 0x55555555; x = (x & 0x33333333) + (x >> 2 & 0x33333333); return Math.imul(x + (x >> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
const size = a => bits(a[0]) + bits(a[1]) + bits(a[2]);
const put = (a, i) => { a[(i / 27) | 0] |= 1 << i % 27; };
const cells = (a, out = []) => { for (let k = 0; k < 3; k++) for (let m = a[k]; m; m &= m - 1) out.push(k * 27 + 31 - Math.clz32(m & -m)); return out; };
/** What follows from the numbers on view. `known` marks scorpions already worked out.
    Returns the simplest step: { safe, mines, tier } with tier 1 single numbers, 2 pairs, 3 counting what is left. */
function reason(s, known, left) {
  const { n, b } = s, U = [0, 0, 0], C = [];
  for (let i = 0; i < n * n; i++) if (!(b[i] & OPEN) && !known[i]) put(U, i);
  const safe = new Set(), mines = new Set();
  const add = (set, a) => cells(a).forEach(i => set.add(i));
  for (let i = 0; i < n * n; i++) {
    if (!(b[i] & OPEN)) continue;
    const m = [0, 0, 0]; let need = 0, k = 0;
    for (const j of NEAR[n][i]) { need += b[j] & MINE; if (known[j]) need--; else if (!(b[j] & OPEN)) { put(m, j); k++; } }
    if (!k) continue;
    if (need === 0) add(safe, m); else if (need === k) add(mines, m); else C.push([m[0], m[1], m[2], need, k]);
  }
  const done = tier => (safe.size || mines.size ? { safe: [...safe], mines: [...mines], tier } : null);
  let r = done(1); if (r) return r;
  for (const p of C) for (const q of C) {
    if (p === q || !(p[0] & q[0] | p[1] & q[1] | p[2] & q[2])) continue;
    const a = [p[0] & ~q[0], p[1] & ~q[1], p[2] & ~q[2]];
    if (p[3] - q[3] !== size(a)) continue;
    add(mines, a); add(safe, [q[0] & ~p[0], q[1] & ~p[1], q[2] & ~p[2]]);
  }
  if ((r = done(2))) return r;
  const u = size(U);
  if (!u) return null;
  if (left === 0) { add(safe, U); return done(3); }
  if (left === u) { add(mines, U); return done(3); }
  if (u > 15) return null;
  // the end: try every way to place what is left
  const list = cells(U), can = Array(u).fill(0), at = Array(u).fill(0);
  const on = C.map(c => ({ need: c[3], free: c[4] })), hit = list.map(i => C.map((c, k) => (c[(i / 27) | 0] >> i % 27 & 1 ? k : -1)).filter(k => k >= 0));
  let ways = 0;
  (function place(k, l) {
    if (l < 0 || l > u - k) return;
    if (k === u) { ways++; at.forEach((v, j) => { can[j] += v; }); return; }
    for (const v of [0, 1]) {
      let ok = true;
      for (const h of hit[k]) { on[h].free--; on[h].need -= v; if (on[h].need < 0 || on[h].need > on[h].free) ok = false; }
      at[k] = v; if (ok) place(k + 1, l - v);
      for (const h of hit[k]) { on[h].free++; on[h].need += v; }
    }
    at[k] = 0;
  })(0, left);
  if (ways) list.forEach((i, k) => { if (can[k] === 0) safe.add(i); else if (can[k] === ways) mines.add(i); });
  return done(3);
}
/** What the numbers on view say about the covered cells that are not `known`: who touches whom, and what each number still asks for. */
function asked(s, known) {
  const { n, b } = s, free = [], C = [], of = new Map();
  for (let i = 0; i < n * n; i++) {
    if (!(b[i] & OPEN)) { if (!known[i]) free.push(i); continue; }
    let need = 0; const list = [];
    for (const j of NEAR[n][i]) { need += b[j] & MINE; if (known[j]) need--; else if (!(b[j] & OPEN)) list.push(j); }
    if (list.length) { const c = { need, list, free: list.length }; C.push(c); for (const j of list) of.has(j) ? of.get(j).push(c) : of.set(j, [c]); }
  }
  return { free, of };
}
const lay = (cs, v) => { let ok = true; for (const c of cs) { c.free--; c.need -= v; if (c.need < 0 || c.need > c.free) ok = false; } return ok; };
const unlay = (cs, v) => { for (const c of cs) { c.free++; c.need += v; } };
/** Everything that follows, however long you think: every way to lay the scorpions, group by group, with the number that is left over all of them.
    Null if nothing follows, and that is certain. 0 if there is too much to go through. */
function ponder(s, known, left, most = 9000) {
  const { free, of } = asked(s, known), seen = new Set(), groups = [];
  let nodes = 0;
  for (const i of free) {
    if (!of.has(i) || seen.has(i)) continue;
    const list = [i], ways = new Map(), at = []; seen.add(i);
    for (let k = 0; k < list.length; k++) for (const c of of.get(list[k])) for (const j of c.list) if (!seen.has(j)) { seen.add(j); list.push(j); }
    (function go(k, m) {
      if (++nodes > most || m > left) return;
      if (k === list.length) { const w = ways.get(m) || [new Set(), new Set()]; ways.set(m, w); at.forEach((v, q) => w[v].add(list[q])); return; }
      for (const v of [0, 1]) { at[k] = v; if (lay(of.get(list[k]), v)) go(k + 1, m + v); unlay(of.get(list[k]), v); }
    })(0, 0);
    if (nodes > most) return 0;
    groups.push(ways);
  }
  const loose = free.filter(i => !of.has(i)), safe = [], mines = [];
  // the totals that the other groups can come to, with 0 to `slack` more in the cells that no number touches
  const sums = (but, slack) => { let q = new Set([0]); groups.forEach((g, k) => { if (k !== but) q = new Set([...q].flatMap(a => [...g.keys()].map(m => a + m))); }); return m => { for (const a of q) if (left - m - a >= 0 && left - m - a <= slack) return true; return false; }; };
  const judge = (i, one, nil) => { if (!one) safe.push(i); else if (!nil) mines.push(i); };
  groups.forEach((g, k) => { const fits = sums(k, loose.length), ok = [...g].filter(([m]) => fits(m)); for (const i of new Set([...g.values()].flatMap(w => [...w[0], ...w[1]]))) judge(i, ok.some(([, w]) => w[1].has(i)), ok.some(([, w]) => w[0].has(i))); });
  if (loose.length) { const fits = sums(-1, loose.length - 1), one = fits(1), nil = fits(0); for (const i of loose) judge(i, one, nil); }
  return safe.length || mines.length ? { safe, mines, tier: 4 } : null;
}
const doubts = new Map();     // asked again with every picture, and always the same until somebody moves
/** Play on as far as thinking goes. What is left then is a guess: `rest`, the cells in doubt, with `left` scorpions among them, and `s`, the board by then.
    Null if nothing is left, or if nobody can tell in time. */
function doubt(s) {
  const id = String.fromCharCode(...s.b.map(v => 65 + (v & (MINE | OPEN))));
  if (!doubts.has(id)) { if (doubts.size > 200) doubts.clear(); doubts.set(id, end(s)); }
  return doubts.get(id);
}
function end(s0) {
  const s = { n: s0.n, b: s0.b.map(v => v & (MINE | OPEN)) }, known = Array(s.n * s.n).fill(false); let left = total(s), step, now = true;
  let todo = s.b.reduce((a, v) => a + (v ? 0 : 1), 0);
  while (todo) {
    step = reason(s, known, left) || ponder(s, known, left);
    if (step === 0) return null;
    if (!step) return { s, known, left, now, rest: [...s.b.keys()].filter(i => !(s.b[i] & OPEN) && !known[i]) };
    step.mines.forEach(i => { known[i] = true; left--; });
    step.safe.forEach(i => { now = false; todo -= flood(s, i).length; });
  }
  return null;
}
/** Of the cells in doubt, the one to go into: after a win there, scorpion or not, the rest can be worked out. */
function way(d) {
  if (d.way !== undefined) return d.way;
  const n = d.s.n, seen = i => NEAR[n][i].filter(j => d.s.b[j] & OPEN).length, list = [...d.rest].sort((a, b) => seen(b) - seen(a) || a - b);
  let best = list[0], few = 1e9;
  for (const i of list.slice(0, 14)) {
    const t = { n, b: d.s.b.slice() }; clear(t, i); const e = end(t), k = e ? e.rest.length : 0;
    if (k < few) { best = i; few = k; } if (!k) break;
  }
  return d.way = best;
}
/** Where nothing but a guess is left, there is no luck: the scorpion is under the hand. Lay those in doubt anew, in a way that every number on
    the board agrees with, so that one of `want` hides one. */
function stir(s, want) {
  const d = doubt(s); if (!d) return;
  const i = want.find(j => d.rest.includes(j)); if (i === undefined || want.some(j => s.b[j] & MINE)) return;
  const { of } = asked(d.s, d.known), list = [i, ...d.rest.filter(j => j !== i && of.has(j))], loose = d.rest.filter(j => j !== i && !of.has(j)), at = [];
  let nodes = 0, done = false;
  (function go(k, l) {
    if (l < 0 || ++nodes > 20000) return;
    if (k === list.length) { done = l <= loose.length; if (done) at.left = l; return; }
    const was = s.b[list[k]] & MINE, cs = of.get(list[k]) || [];
    for (const v of k ? [was, 1 - was] : [1]) { at[k] = v; if (lay(cs, v)) go(k + 1, l - v); unlay(cs, v); if (done) return; }
  })(0, d.left);
  if (!done) return;
  list.forEach((j, k) => { s.b[j] = s.b[j] & ~MINE | at[k]; });
  loose.sort((a, b) => (s.b[b] & MINE) - (s.b[a] & MINE) || a - b).forEach((j, k) => { s.b[j] = s.b[j] & ~MINE | (k < at.left ? MINE : 0); });
}
/** Whatever was under this cell is gone, and it is open; its neighbours count again. */
function clear(s, i, got = []) {
  const b = s.b[i]; s.b[i] = 0; if (s.hit === i) s.hit = -1;
  flood(s, i, got);
  if (b & MINE) for (const j of NEAR[s.n][i]) if (s.b[j] & OPEN && !count(s, j)) NEAR[s.n][j].forEach(k => flood(s, k, got));
  return got;
}
/** The next cells that are certainly safe, given only what the player can see. */
function certain(s) {
  const known = Array(s.n * s.n).fill(false); let left = total(s), step, mines = [];
  while ((step = reason(s, known, left) || ponder(s, known, left))) {
    step.mines.forEach(i => { known[i] = true; left--; mines.push(i); });
    if (step.safe.length) return { safe: step.safe, mines };
  }
  return { safe: [], mines };
}
/** Can it be finished from here without a guess? Returns how many steps needed more than one number, or -1. */
function solvable(s0) {
  const s = { n: s0.n, b: s0.b.slice() }, known = Array(s.n * s.n).fill(false); let left = total(s), hard = 0, step;
  let todo = s.b.reduce((a, v) => a + (v & (OPEN | MINE) ? 0 : 1), 0);
  while (todo && (step = reason(s, known, left))) {
    if (step.tier > 1) hard++;
    step.mines.forEach(i => { known[i] = true; left--; });
    step.safe.forEach(i => { todo -= flood(s, i).length; });
  }
  return todo ? -1 : hard;
}

/* ---------- dealing ---------- */
function deal(rng, hard) {
  const n = hard < .12 ? 6 : hard < .3 ? 7 : hard < .68 ? 8 : 9, N = n * n;
  let k = n === 6 ? 4 : n === 7 ? 7 : n === 8 ? Math.round(9 + (hard - .3) * 5) : Math.round(12 + (hard - .68) * 6.5);
  const all = [...Array(N).keys()];
  for (let t = 0; ; t++) {
    if (t && t % 25 === 0 && k > 3) k--;
    const s = { n, b: Array(N).fill(0), mode: 0, hit: -1 };
    rng.shuffle(all).slice(0, k).forEach(i => { s.b[i] = MINE; });
    const start = all.slice(k).find(i => !count(s, i));      // the opening is a patch around a zero
    if (start === undefined) continue;
    const got = flood(s, start).length;
    if (got < N * .13 || got > N * .45) continue;
    const h = solvable(s);
    if (h < 0 || (hard > .4 && h < 1 && t < 8)) continue;
    return s;
  }
}

/** A field that ends in a true guess: two cells, one scorpion, and every number agrees with both. */
function riddle(rng, hard) {
  const n = hard < .12 ? 6 : hard < .3 ? 7 : hard < .68 ? 8 : 9, N = n * n, k = n === 6 ? 5 : n === 7 ? 8 : n === 8 ? 11 : 14, all = [...Array(N).keys()];
  for (;;) {
    const s = { n, b: Array(N).fill(0), mode: 0, hit: -1 };
    rng.shuffle(all).slice(0, k).forEach(i => { s.b[i] = MINE; });
    const start = all.slice(k).find(i => !count(s, i)); if (start === undefined) continue;
    const got = flood(s, start).length; if (got < N * .13 || got > N * .5) continue;
    const d = doubt(s); if (!d || d.now || d.rest.length !== 2 || d.left !== 1) continue;
    if (Math.abs(d.rest[0] - d.rest[1]) !== 1 && Math.abs(d.rest[0] - d.rest[1]) !== n) continue;                  // side by side
    if (d.rest.some(i => !NEAR[n][i].some(j => d.s.b[j] & OPEN))) continue;
    return s;
  }
}

/* ---------- geometry: the grid, and a rail under it ---------- */
const SIDE = 868, X0 = 66, Y0 = 40, RAIL = Y0 + SIDE, MID = 949;
const idx = slot => +slot.slice(1);
const won = s => s.hit < 0 && s.b.every(v => v & (MINE | OPEN));
/** A field that is brought back with next to nothing left to find: open cells round h are covered again, the nearest first, until ten are to be found, and can be without a guess. Returns how many. */
function shroud(s, h) {
  const todo = () => s.b.reduce((a, v) => a + (v & (MINE | OPEN) ? 0 : 1), 0); if (todo() >= 10) return 0;
  const n = s.n, far = i => Math.hypot(((i / n) | 0) - ((h / n) | 0), i % n - h % n), all = s.b.map((v, i) => i).filter(i => s.b[i] & OPEN).sort((a, b) => far(a) - far(b) || a - b), was = s.b.slice(); let k = 0, good = null, tries = 0;
  for (const i of all) { s.b[i] = 0; k++; if (todo() < 10) continue; if (!doubt(s)) return k; good ||= [s.b.slice(), k]; if (++tries > 12) break; }
  if (won({ ...s, b: was }) && good) { s.b = good[0]; return good[1]; } s.b = was; return 0;
}

/* ---------- colours ---------- */
const STONES = [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose];
const looks = new Map();
/** Opened cells hold boards with opened cells for ever. Give a darkened tint its mineral back, so it never fades to black. */
function lift(tint) {
  const [L, a, b] = lab(tint);
  if (L > .4) return tint;
  const off = c => { const q = lab(c); return -(a * q[1] + b * q[2]) / (Math.hypot(a, b) * Math.hypot(q[1], q[2]) || 1); };
  return mix(tint, STONES.reduce((x, y) => (off(y) < off(x) ? y : x)), .85);
}
function look(pal) {
  let o = looks.get(pal.tint);
  if (o) return o;
  const p = palette(lift(pal.tint)), L = lab(p.tint)[0];
  const ground = mix(p.tint, M.bitumen, clamp((L - .33) / (L - .18), .42, .9)), g = lab(ground)[0];
  // one mineral for each number, light enough to read on the ground
  const num = [M.shell, M.lapis, M.malachite, M.carnelian, M.amethyst, M.jasper, M.turquoise, M.shell, M.rose].map(c => shade(c, Math.max(0, g + .4 - lab(c)[0])));
  const top = p.dark ? shade(p.tint, .03) : p.tint;
  o = { p, ground, num, tops: [top, shade(top, -.035), mix(top, M.slate, .13), mix(top, M.shell, .09), mix(top, p.dark ? M.turquoise : M.rose, .14)] };
  looks.set(pal.tint, o);
  return o;
}

/* ---------- drawing ---------- */
function scorpion(g, c, x = 500, y = 500, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.translate(-500, -470); g.px *= k;
  if (g.px * 1000 < 16) { disc(g, 500, 500, 300, c); g.restore(); g.px /= k; return; }
  for (const d of [1, -1]) {
    const X = v => 500 + d * v;
    if (fine(g, 1000, 26)) for (const l of [[[80, 370], [230, 300], [335, 360]], [[90, 440], [260, 420], [355, 510]], [[80, 500], [225, 540], [290, 660]]]) line(g, l.map(([a, b]) => [X(a), b]), 44, c);
    line(g, [[X(60), 285], [X(195), 265], [X(245), 180]], 58, c);
    g.fillStyle = c; g.beginPath();                 // pincer
    g.moveTo(X(188), 215); g.quadraticCurveTo(X(150), 90, X(240), 30); g.quadraticCurveTo(X(212), 105, X(252), 140);
    g.quadraticCurveTo(X(300), 115, X(312), 48); g.quadraticCurveTo(X(375), 160, X(298), 230); g.closePath(); g.fill();
  }
  g.fillStyle = c; g.beginPath(); g.ellipse(500, 320, 112, 80, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(500, 455, 118, 142, 0, 0, 7); g.fill();
  line(g, [[500, 560], [496, 690]], 92, c);
  line(g, [[496, 690], [520, 800], [590, 872], [690, 868], [752, 790]], 74, c);
  poly(g, [[792, 806], [706, 782], [700, 640]], c);
  g.restore(); g.px /= k;
}
function flag(g, K, x = 500, y = 500, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.translate(-500, -500);
  const cloth = d => [[340 - d * .3, 200 - d], [790 + d * 1.5, 330 - d * .2], [690 + d * .4, 400], [790 + d * 1.5, 470 + d * .2], [340 - d * .3, 600 + d]];
  line(g, [[340, 200], [340, 810]], 92, K.ink);
  poly(g, cloth(44), K.ink); poly(g, cloth(0), K.foe);
  line(g, [[230, 815], [470, 815]], 92, K.ink);
  g.restore();
}
/** How far has a cell opened, 0 to 1? Openings spread outward from the tap. */
function opening(s, i, v, now, g) {
  const w = v && v.wave;
  if (!w || !w.on[i] || !fine(g, 1000, 40) || g.carve && v.calm) return 1;
  return clamp((now - w.t0 - w.on[i]) / (g.carve ? 430 : 150));
}
function wave(s, v, from, list, now) {
  const on = {}, n = s.n;
  for (const i of list) on[i] = 1 + 26 * Math.hypot(((i / n) | 0) - ((from / n) | 0), i % n - from % n);
  v.wave = { t0: now, on, from };
}

/* ---------- in the round: cushions of stone over beds of pitch ---------- */
const LID = 172, BED = 14;                  // how high a cover stands, and the floor under it
const top = (K, i, n) => { const r = (i / n) | 0, c = i % n; return K.tops[(r * 3 + c * 7 + r * c * 2) % 5]; };
/** A cover on its way up, t from 0 to 1: the near edge first, then all of it, away from the hand that took it. */
function lid(g, color, i, t, from, n) {
  const a = from === undefined || from === i ? i * 2.4 : Math.atan2(((i / n) | 0) - ((from / n) | 0), i % n - from % n), e = easeOut(t), k = clamp((t - .5) / .5);
  g.solid('cushion', { color, x: 500 + Math.cos(a) * 260 * t * t, y: 500 + (Math.sin(a) * 260 - 120) * t * t, z: 700 * e, tilt: -.75 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2), turn: ((i * 7) % 5 - 2) * .16 * e, s: 1000 * (1 - k * k * (3 - 2 * k)) });
}
/** What the numbers told, on a lost field: the scorpions you could have known of, and the cells you could have opened. Nothing else is shown, for a lost field can be won back. */
const told = new Map();
function known(s) {
  const id = s.hit + String.fromCharCode(...s.b.map(v => 65 + (v & (MINE | OPEN)))); let k = told.get(id);
  if (!k) { const p = ponder(s, Array(s.n * s.n).fill(false), total(s)) || certain(s); k = { mines: new Set(p.mines), safe: new Set(p.safe) }; if (told.size > 60) told.clear(); told.set(id, k); }
  return k;
}
/** When one scorpion is woken, so are those you could have known of, the nearest first. Has the one under cell i come out, 0 to 1? */
function woken(s, i, v, now) {
  if (!v || !v.sting || !v.round || v.calm || now === undefined) return 1;
  const n = s.n, h = s.hit; return clamp((now - v.sting - (i === h ? 40 : 330 + 75 * Math.hypot(((i / n) | 0) - ((h / n) | 0), i % n - h % n))) / 620);
}
const dread = (s, i) => s.hit >= 0 && s.b[i] & MINE && !(s.b[i] & FLAG) && (i === s.hit || known(s).mines.has(i));
/** A flag where the numbers said there was nothing. */
const wrong = (s, i) => s.hit >= 0 && s.b[i] & FLAG && !(s.b[i] & MINE) && known(s).safe.has(i);

export default {
  relief: { tile: LID, inset: .76 },
  /** While they crawl out. */
  live(s, v, now) { return !!v.sting && now - v.sting < 1900; },
  id: 'mines', name: 'Minesweeper', age: 'Home computers, 1983; Windows, 1990',
  rule: 'Open every cell that hides no scorpion; a number counts the scorpions around it. Swipe a cell to flag it, or tap the flag below.',
  boonRule: 'Win inside a covered cell and it opens safely, scorpion or not. Win inside a number and the cells around it are settled.',
  keys: ['f'],

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), n = s.n, all = rng.shuffle([...s.b.keys()]);
    let first = -1;
    for (const h of all) {
      // a cell that the numbers around it prove safe, and that no zero would have opened
      if (s.b[h] & MINE || !count(s, h) || NEAR[n][h].some(j => !(s.b[j] & MINE) && !count(s, j))) continue;
      const t = { ...s, b: s.b.map((v, i) => (v & MINE ? MINE | FLAG : i === h ? 0 : OPEN)) };
      if (first < 0) first = h;
      if (certain(t).safe.includes(h)) return { s: t, home: 'c' + h };
    }
    const h = first < 0 ? all.find(i => !(s.b[i] & MINE)) : first;
    return { s: { ...s, b: s.b.map((v, i) => (v & MINE ? MINE | FLAG : i === h ? 0 : OPEN)) }, home: 'c' + h };
  },
  /** Everything can be worked out but the last two cells, and there no number helps. */
  sealed(rng, { hard }) { const s = riddle(rng, hard); return { s, key: this.shut(s) }; },
  shut(s) { const d = s.hit < 0 && doubt(s); return d ? 'c' + way(d) : null; },
  /** The scorpion that was woken. */
  wound(s) { return 'c' + s.hit; },
  revive(s, id, ctx) {
    const h = s.hit, i = idx(id), more = s.b.some((v, j) => v & MINE && j !== h), up = s.b.some((v, j) => j !== h && dread(s, j)), got = clear(s, h); delete ctx.v.sting;
    if (i !== h) this.boon(s, id, ctx); else wave(s, ctx.v, h, got, ctx.now);
    const k = shroud(s, h), say = 'The scorpion you woke is gone, and ';
    return say + (k ? `sand closes over ${k === 1 ? 'a cell' : k + ' cells'} again.` : i !== h ? (s.b[i] & OPEN ? 'this cell is open.' : 'you can go on.') : up ? 'the others sleep again.' : more ? 'the others sleep on.' : 'the field is quiet.');
  },

  slots(s, pal, v, now) {
    const K = look(pal), q = SIDE / s.n, p = q * .024, lost = s.hit >= 0;
    return s.b.map((b, i) => {
      const r = (i / s.n) | 0, c = i % s.n, k = b & OPEN ? count(s, i) : 0;
      const shown = dread(s, i), out = shown && woken(s, i, v, now) > .06, calm = v && v.round ? .14 : .3;
      return {
        id: 'c' + i, x: X0 + c * q + p, y: Y0 + r * q + p, s: q - 2 * p,
        tint: b & OPEN ? K.ground : out ? (i === s.hit ? K.p.foe : mix(K.p.foe, M.bitumen, calm)) : K.tops[(r * 3 + c * 7 + r * c * 2) % 5],
        label: b & OPEN ? (k ? `a cell marked ${k}` : 'an open cell') : shown ? 'a scorpion' : b & FLAG ? 'a flagged cell' : 'a covered cell',
        ...(!(b & OPEN) && !lost && { air: { dusk: .15, warm: -.45, flicker: 0 } }),      // under a lid it is cool and dim (stage/window.js)
      };
    });
  },
  base(g, s, pal) {
    const K = look(pal), P = K.p; tray(g, P);
    if (!fine(g, 60, 5)) return;
    this.thread(g, s);
    if (g.carve) return this.rail(g, s, K);
    // the rail: what a tap does, and one peg for every scorpion
    const w = 104, h = 60, y = MID - h / 2;
    g.fillStyle = mix(P.bg, M.bitumen, .45); rr(g, X0, y, 2 * w, h, 12); g.fill();
    tile(g, X0 + (s.mode ? w : 0) + 4, y + 4, w - 8, h - 8, M.shell, 3, 10);
    const ink = on => (on ? M.bitumen : mix(P.bg, M.shell, .5));
    g.strokeStyle = ink(!s.mode); g.lineWidth = 9; g.strokeRect(X0 + w / 2 - 14, MID - 14, 28, 28);
    flag(g, { ink: ink(s.mode), foe: s.mode ? M.carnelian : ink(false) }, X0 + w * 1.5 + 3, MID, .052);
    const m = total(s), f = won(s) ? m : s.b.reduce((a, v) => a + (v & FLAG ? 1 : 0), 0), d = 40;
    for (let i = 0; i < m; i++) {
      const x = X0 + SIDE - 16 - (m - 1 - i) * d;
      if (i < f) piece(g, x, MID, 17, P.foe, P.ink === M.bitumen ? M.shell : P.ink); else disc(g, x, MID, 10, mix(P.bg, M.shell, .42));
    }
  },
  /** When only the guess is left, a thread of light in the joint round the cells in doubt. */
  thread(g, s) {
    if (s.hit >= 0 || won(s)) return;
    const d = doubt(s); if (!d || !d.now) return;
    const q = SIDE / s.n, o = d.rest.length < 4 ? d.rest : [way(d)]; if (!fine(g, q, 9)) return;
    g.strokeStyle = M.gold; g.lineWidth = q * .032; g.at?.(6, 5); g.glow = 1.2;
    for (const i of o) { rr(g, X0 + i % s.n * q, Y0 + ((i / s.n) | 0) * q, q, q, q * .17); g.stroke(); }
    g.at?.(); g.glow = 0;
  },
  /** The rail, cut into the frame: a plaque that slides over what a tap does, a socket and a bead for every scorpion. */
  rail(g, s, K) {
    const P = K.p, w = 104, h = 60, y = MID - h / 2, pit = mix(P.bg, M.bitumen, .6);
    g.fillStyle = pit; g.at(0, 5); rr(g, X0, y, 2 * w, h, 12); g.fill();
    g.fillStyle = M.shell; g.at(4, 17); rr(g, X0 + (s.mode ? w : 0) + 4, y + 4, w - 8, h - 8, 10); g.fill();
    const ink = on => (on ? M.bitumen : mix(P.bg, M.shell, .6)), z = on => g.at(on ? 20 : 4, 6);
    z(!s.mode); g.strokeStyle = ink(!s.mode); g.lineWidth = 9; g.strokeRect(X0 + w / 2 - 14, MID - 14, 28, 28);
    z(s.mode); flag(g, { ink: ink(s.mode), foe: s.mode ? M.carnelian : ink(false) }, X0 + w * 1.5 + 3, MID, .052);
    const m = total(s), f = won(s) ? m : s.b.reduce((a, q) => a + (q & FLAG ? 1 : 0), 0);
    for (let i = 0; i < m; i++) {
      const x = X0 + SIDE - 16 - (m - 1 - i) * 40;
      g.at(0, 5); disc(g, x, MID, 15, pit);
      if (i < f) g.solid('bead', { x, y: MID, s: 27, z: 4, color: P.foe, glow: .2 });
    }
    g.at();
  },
  cell(g, s, slot, pal, v, now) {
    if (g.carve) {
      v.round = true;
      const i = idx(slot.id), K = look(pal), n = s.n, open = s.b[i] & OPEN, t = open ? opening(s, i, v, now, g) : dread(s, i) ? woken(s, i, v, now) * 1.45 : 0, up = clamp(t);
      if (t <= 0) { const z = i * 37 % 5 * 2 - 6; g.solid('cushion', { color: open || dread(s, i) ? top(K, i, n) : slot.tint, z }); g.top = LID + z; return; }
      g.solid('bed', { color: slot.tint, rim: mix(K.ground, M.bitumen, .45), z: 0, glow: i === s.hit ? .3 * up : 0 }); g.top = BED;
      if (up < 1) lid(g, top(K, i, n), i, up, v.wave && open ? v.wave.from : s.hit, n);
      return;
    }
    const i = idx(slot.id), K = look(pal), t = s.b[i] & OPEN ? opening(s, i, v, now, g) : 0;
    if (t < 1 && s.b[i] & OPEN) {
      tile(g, 0, 0, 1000, 1000, K.ground, i, 60);
      const d = 1000 * (1 - easeOut(t)); tile(g, 500 - d / 2, 500 - d / 2, d, d, K.tops[0], i, 60);
    } else tile(g, 0, 0, 1000, 1000, slot.tint, i, 60);
  },
  /** What stands on a cell: a number, a standard, or what was under it. */
  stand(g, s, slot, pal, v, now) {
    const i = idx(slot.id), b = s.b[i], K = look(pal), P = K.p, n = s.n;
    if (b & OPEN) {
      const k = count(s, i); if (!k || opening(s, i, v, now, g) <= 0) return;
      let f = 0, c = 0; for (const j of NEAR[n][i]) if (!(s.b[j] & OPEN)) s.b[j] & FLAG ? f++ : c++;
      const quiet = !won(s) && f === k && !c;         // nothing left to do here
      g.at(BED, quiet ? 92 : 128); g.glow = quiet ? .09 : .26;
      text(g, String(k), 500, 500, 850, quiet ? mix(K.num[k], K.ground, .36) : K.num[k], { weight: 800 }); g.at(); g.glow = 0; return;
    }
    if (dread(s, i)) {
      const q = woken(s, i, v, now); if (q <= .08) return;
      const e = easeOut(clamp((q - .08) / .92)), hit = i === s.hit, h = s.hit, dx = h % n - i % n, dy = ((h / n) | 0) - ((i / n) | 0);
      // the one you woke looks at you; the others look at where your hand was
      const turn = hit ? .12 : Math.atan2(dx, dy), dark = lab(slot.tint)[0] > .36, body = dark ? '#17120f' : M.shell;
      g.solid('scorpion', { s: (hit ? 1080 : 940) * (.45 + .55 * e), turn: turn + (1 - e) * .5 * Math.sin(now * .035 + i), z: BED - 190 * (1 - e), color: body, rim: dark ? '#2a1710' : mix(M.shell, M.carnelian, .35) });
      g.top = 420; return;
    }
    if (won(s)) { g.solid('scorpion', { s: 800, color: M.gold, rim: M.gold, turn: ((i * 5) % 7 - 3) * .16, z: LID - 6, glow: .15 }); g.top = LID + 220; return; }
    if (!(b & FLAG)) return;
    const fallen = wrong(s, i);          // there was nothing under this one
    g.solid('standard', { x: fallen ? 230 : 325, y: fallen ? 780 : 800, s: 660, color: P.foe, rim: P.ink === M.bitumen ? M.shell : P.ink, z: LID + (fallen ? 40 : -8), turn: fallen ? -.8 : 0, tilt: fallen ? -.9 : 0, glow: .1 });
    g.top = LID + 330;
    if (fallen) { g.at(LID - 6, 20); line(g, [[200, 200], [800, 800]], 60, P.ink); g.at(); }      // struck out, with the pole across
  },
  face(g, s, slot, pal, v, now) {
    if (g.carve) return this.stand(g, s, slot, pal, v, now);
    const i = idx(slot.id), b = s.b[i], K = look(pal), P = K.p;
    if (b & OPEN) {
      if (opening(s, i, v, now, g) < 1) return;
      const k = count(s, i);                           // quieten the board inside, so opened ground stays low
      fade(g, k ? .62 : .5, () => { g.fillStyle = K.ground; g.fillRect(0, 0, 1000, 1000); });
      if (!k) return;
      let f = 0, c = 0; for (const j of NEAR[s.n][i]) if (!(s.b[j] & OPEN)) s.b[j] & FLAG ? f++ : c++;
      const quiet = !won(s) && f === k && !c;         // nothing left to do here
      fade(g, quiet ? .5 : 1, () => {
        if (850 * g.px > 7) text(g, String(k), 500, 500, 850, K.num[k], { weight: 800 });
        else disc(g, 500, 500, 250, K.num[k]);
      });
      return;
    }
    fade(g, .3, () => { g.fillStyle = slot.tint; g.fillRect(0, 0, 1000, 1000); });
    if (dread(s, i)) scorpion(g, i === s.hit ? M.shell : mix(M.shell, P.foe, .35), 500, 500, i === s.hit ? 1 : .92);
    else if (won(s)) scorpion(g, P.ink, 500, 500, .94);
    else if (b & FLAG) {
      flag(g, P);
      if (wrong(s, i)) line(g, [[180, 820], [820, 180]], 80, P.ink);
    }
  },

  act(s, a, ctx) {
    if (a.type === 'key' ? a.key === 'f' : a.type === 'tap' && !a.slot && a.y > RAIL) { s.mode ^= 1; ctx.sound('turn'); return true; }
    if (!a.slot || (a.type !== 'tap' && a.type !== 'swipe')) return false;
    const i = idx(a.slot), b = s.b[i];
    if (b & OPEN) {                                    // a number with all its flags opens the rest
      if (a.type === 'swipe') return false;
      const near = NEAR[s.n][i], rest = near.filter(j => !(s.b[j] & (OPEN | FLAG)));
      if (!rest.length || near.filter(j => s.b[j] & FLAG).length !== count(s, i)) return false;
      stir(s, rest);
      const bad = rest.find(j => s.b[j] & MINE), got = [];
      rest.forEach(j => flood(s, j, got));
      wave(s, ctx.v, i, got, ctx.now);
      if (bad !== undefined) { s.hit = bad; ctx.v.sting = ctx.now; ctx.sound('drop'); } else ctx.sound('clear');
      return true;
    }
    if (a.type === 'swipe' || s.mode || b & FLAG) { s.b[i] ^= FLAG; ctx.sound(s.b[i] & FLAG ? 'reply' : 'tick'); return true; }
    stir(s, [i]);
    if (s.b[i] & MINE) { s.hit = i; ctx.v.sting = ctx.now; ctx.sound('drop'); return true; }
    const got = flood(s, i); wave(s, ctx.v, i, got, ctx.now);
    ctx.sound(got.length > 2 ? 'clear' : 'place');
    return true;
  },
  status(s) { return s.hit >= 0 ? 'lost' : won(s) ? 'won' : null; },

  boon(s, id, ctx) {
    const i = idx(id), n = s.n, b = s.b[i], got = [];
    let msg;
    if (!(b & OPEN)) {
      const d = s.hit < 0 && doubt(s), pair = d && d.now && d.rest.length === 2 && d.rest.includes(i);
      clear(s, i, got);
      msg = pair ? (b & MINE ? 'The scorpion is gone, and the doubt with it.' : 'No scorpion here, so it is under the other one.') : b & MINE ? 'The scorpion is gone, and the cell is open.' : got.length > 1 ? 'No scorpion here. The cells around it open too.' : 'No scorpion here. The cell is open.';
    } else {
      let left = false;
      for (const j of NEAR[n][i]) {
        if (s.b[j] & OPEN) continue;
        if (s.b[j] & MINE) { if (!(s.b[j] & FLAG)) { s.b[j] |= FLAG; left = true; } } else { flood(s, j, got); left = true; }
      }
      msg = 'Every cell around the number is settled.';
      if (!left) {
        const d = j => Math.hypot(((j / n) | 0) - ((i / n) | 0), j % n - i % n);
        const rest = [...s.b.keys()].filter(j => !(s.b[j] & (OPEN | MINE))).sort((x, y) => d(x) - d(y) || x - y);
        if (rest.length) flood(s, rest[0], got);
        msg = rest.length ? 'The nearest safe cell opens.' : 'There was nothing left to open.';
      }
    }
    wave(s, ctx.v, i, got, ctx.now);
    return msg;
  },
  stake(s, id) {
    const i = idx(id);
    if (!(s.b[i] & OPEN)) { const d = s.hit < 0 && doubt(s); return d && d.now && d.rest.includes(i) ? 'this cell opens safely, where no number could help you' : 'this cell opens safely, scorpion or not'; }
    return NEAR[s.n][i].some(j => !(s.b[j] & (OPEN | FLAG))) ? 'the safe cells around this number open and its scorpions are flagged' : 'the nearest safe cell opens';
  },
  auto(s, rng) {
    if (this.status(s)) return null;
    const { safe, mines } = certain(s), tap = i => ({ type: 'tap', slot: 'c' + i });
    if (s.mode) {
      const m = mines.find(i => !(s.b[i] & FLAG));
      return m !== undefined ? tap(m) : { type: 'tap', slot: null, x: X0 + 52, y: MID };
    }
    if (safe.length) return tap(rng.pick(safe));
    if (doubt(s)) return null;                         // nothing on this board tells any more
    // Too much to think through in time. Point at the likeliest cell, and never at a scorpion.
    const odds = i => Math.max(0, ...NEAR[s.n][i].filter(j => s.b[j] & OPEN).map(j => count(s, j) / NEAR[s.n][j].filter(k => !(s.b[k] & OPEN)).length));
    const rest = [...s.b.keys()].filter(i => !(s.b[i] & (OPEN | MINE)));
    return tap(rest.reduce((x, y) => (odds(y) < odds(x) ? y : x)));
  },
};
