// Dots and boxes. Pegs of clay, and cords between them that you and they pull in turns. Whoever closes a box has it and goes again;
// whoever first has half of them (the bigger half, if there is one) has won, and a row of hollows for each of you shows how far that is.
// s.e: a number for every place of a cord, first those that lie, row by row, then those that stand: 0 open, 1 yours, 2 theirs, 3 there from the start.
// s.b: who has which box. s.h: what was done, in order: a cord, or 100 and more, a box that was won from inside. That is how time can be turned back.
import { M, tray, tile, disc, ring, line, poly, mix, shade, lab, fine, clamp, lerp, easeOut, fade } from '../lib.js';

/* ---------- the pegs ---------- */
const SPAN = 816, EDGE = 92;
function make(n) {
  const P = SPAN / n, H = (n + 1) * n, E = 2 * H, N = n * n, ends = [], by = [], sides = Array.from({ length: N }, (_, i) => { const r = i / n | 0, c = i % n; return [r * n + c, (r + 1) * n + c, H + r * (n + 1) + c, H + r * (n + 1) + c + 1]; });      // of a box: above, below, left, right
  const X = c => EDGE + c * P; for (let i = 0; i < H; i++) { const r = i / n | 0, c = i % n; ends.push([X(c), X(r), X(c + 1), X(r)]); } for (let i = 0; i < H; i++) { const r = i / (n + 1) | 0, c = i % (n + 1); ends.push([X(c), X(r), X(c), X(r + 1)]); }
  for (let e = 0; e < E; e++) by.push(sides.map((l, i) => i).filter(i => sides[i].includes(e)));
  return { n, N, P, H, E, S: P * .7, X, ends, by, sides, need: Math.ceil(N / 2), next: sides.map((_, i) => { const r = i / n | 0, c = i % n; return [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => [r + a, c + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => a * n + b); }) };
}
const BOARD = { 3: make(3), 4: make(4), 5: make(5) };
/** How many sides of each box are still open. */
const gaps = (G, e) => G.sides.map(l => (e[l[0]] ? 0 : 1) + (e[l[1]] ? 0 : 1) + (e[l[2]] ? 0 : 1) + (e[l[3]] ? 0 : 1));

/* ---------- counting to the end ---------- */
const MEMO = new Int8Array(1 << 18), BIT = new Int8Array(60);
/** What is still to come, when few cords are open: how many boxes more than the other the one who is to move will get, if both see everything. order: also what each cord is worth. */
function count(G, e, b, order) {
  const open = []; for (let i = 0; i < G.E; i++) if (!e[i]) { BIT[i] = open.length; open.push(i); } const k = open.length, box = [], of = open.map(() => []); if (!k) return 0;
  G.sides.forEach((l, i) => { if (b[i]) return; let m = 0; for (const x of l) if (!e[x]) m |= 1 << BIT[x]; if (m) { for (const x of l) if (!e[x]) of[BIT[x]].push(box.length); box.push(m); } }); MEMO.fill(-100, 0, 1 << k);
  const go = m => {
    if (!m) return 0; let v = MEMO[m]; if (v !== -100) return v; v = -99;
    for (let i = 0; i < k; i++) if (m >> i & 1) { const q = m & ~(1 << i); let got = 0; for (const j of of[i]) if (!(box[j] & q)) got++; const w = got ? got + go(q) : -go(q); if (w > v) v = w; if (got && !lone(box, of[i], q)) break; }
    return MEMO[m] = v;
  };
  const full = (1 << k) - 1; if (!order) return go(full); let top = -99;
  for (let i = 0; i < k; i++) { const q = full & ~(1 << i); let got = 0; for (const j of of[i]) if (!(box[j] & q)) got++; const w = got ? got + go(q) : -go(q); order.push([open[i], w]); if (w > top) top = w; } return top;
}
/** Does closing here lead on into another box? Only then can it be wise to leave something lying: everything else is simply taken. */
const lone = (box, l, q) => l.some(j => box[j] & q);
/** What closing costs whoever has to open the next row, when nothing harmless is left. rows: how long each is, rings: the same for those that bite their own tail.
    The other may take all of it and open the next one, or leave the last two (four of a ring) and make you open that as well. */
const toll = new Map();
function owed(rows, rings) {
  if (!rows.length && !rings.length) return 0; const key = rows.join() + '|' + rings.join(); let v = toll.get(key); if (v !== undefined) return v; v = -99;
  const open = (c, rest, keep) => { const r = owed(...rest), other = Math.max(c + r, keep && c >= keep ? c - 2 * keep - r : -99); v = Math.max(v, -other); };
  if (rows.length) open(rows[0], [rows.slice(1), rings], rows[0] > 2 ? 2 : 0); if (rings.length) open(rings[0], [rows, rings.slice(1)], 4); if (toll.size > 4000) toll.clear(); toll.set(key, v); return v;
}
/** The rows and rings of boxes that have two open sides. Places where more ways meet are left out. */
function rows(G, e, b, d) {
  const seen = new Set(), R = [], O = []; const way = (i, from) => { let n = 0; for (;;) { const x = G.sides[i].find(x => !e[x] && x !== from), j = x === undefined ? undefined : G.by[x].find(j => j !== i); if (j === undefined || b[j] || d[j] !== 2) return n; if (seen.has(j)) return -1; seen.add(j); n++; i = j; from = x; } };
  for (let i = 0; i < G.N; i++) if (!b[i] && d[i] === 2 && !seen.has(i)) { seen.add(i); const l = G.sides[i].filter(x => !e[x]), a = way(i, l[1]); if (a < 0) { let n = 1, j = i, from = l[1]; for (;;) { const x = G.sides[j].find(x => !e[x] && x !== from); j = G.by[x].find(q => q !== j); from = x; if (j === i) break; n++; } O.push(n); } else R.push(1 + a + way(i, l[0])); }
  return [R.sort((x, y) => x - y), O.sort((x, y) => x - y)];
}
const shut = (G, e, b, d, x, who) => { let got = 0; e[x] = who; for (const j of G.by[x]) if (!--d[j] && !b[j]) { b[j] = who; got++; } return got; };
const harmless = (G, e, b, d, x) => !e[x] && G.by[x].every(j => b[j] || d[j] > 2);
/** Whoever is to move takes all there is to take. How many that is; e, b and d are changed. */
function sweep(G, e, b, d) { let got = 0; for (let on = true; on;) { on = false; for (let i = 0; i < G.N; i++) if (d[i] === 1 && !b[i]) { got += shut(G, e, b, d, G.sides[i].find(x => !e[x]), 4); on = true; } } return got; }
/** The same as `count` when far more is open, by trying: harmless cords at random until there are none, and then the toll. */
function guess(G, e0, b0, rng, times) {
  const e1 = e0.slice(), b1 = b0.slice(), d1 = gaps(G, e1), got = sweep(G, e1, b1, d1), free = []; for (let x = 0; x < G.E; x++) if (harmless(G, e1, b1, d1, x)) free.push(x); let sum = 0; if (!free.length) return got + owed(...rows(G, e1, b1, d1));
  for (let t = 0; t < times; t++) { const e = e1.slice(), d = d1.slice(); let turn = 1; rng.shuffle(free); for (const x of free) if (harmless(G, e, b1, d, x)) { shut(G, e, b1, d, x, 4); turn = -turn; } sum += turn * owed(...rows(G, e, b1, d)); }
  return got + sum / times;
}

/* ---------- choosing a cord ---------- */
/** eyes: how likely it is to see what can be taken, to leave alone what would give something away, to give the shortest row if it must, to leave the last two of a row lying and keep the upper hand, to think of the end in good time; deep: how few open cords it counts through to the end; tries: how often it plays on in its head. */
function choose(s, rng, eyes) {
  const G = BOARD[s.n], { e, b } = s, d = gaps(G, e), open = []; for (let x = 0; x < G.E; x++) if (!e[x]) open.push(x); if (!open.length) return -1; const sees = k => rng.chance(eyes[k]);
  if (open.length <= eyes.deep) { const l = []; count(G, e, b, l); let top = -99, at = []; for (const [x, w] of l) { const v = w + (G.by[x].some(j => d[j] === 1) ? .1 : 0); if (v > top) { top = v; at = [x]; } else if (v === top) at.push(x); } return rng.pick(at); }
  const take = open.filter(x => G.by[x].some(j => d[j] === 1)), safe = open.filter(x => harmless(G, e, b, d, x)), plan = safe.length && sees('plan');
  if (take.length && sees('take')) {
    if (!safe.length && sees('cross')) {      // the last two of a row, or four of a ring, may be worth more to the other than to you
      const e1 = e.slice(), b1 = b.slice(), d1 = d.slice(), n = sweep(G, e1, b1, d1); if (n === 2 && take.length === 1 && owed(...rows(G, e1, b1, d1)) < -2) { const i = G.by[take[0]].find(j => d[j] === 2), x = i !== undefined && G.sides[i].find(x => !e[x] && x !== take[0]); if (x !== undefined && x !== false) return x; }
      if (n === 4 && take.length === 2 && owed(...rows(G, e1, b1, d1)) < -4) { const [p, q] = take.map(x => G.by[x].find(j => d[j] === 2)), x = p !== undefined && q !== undefined && p !== q && G.sides[p].find(x => !e[x] && G.sides[q].includes(x)); if (x) return x; }
    }
    const alone = take.filter(x => !G.by[x].some(j => d[j] === 2)); return rng.pick(alone.length ? alone : take);
  }
  if (safe.length && sees('safe')) {
    if (!plan) return rng.pick(safe); let top = -99, at = -1; for (const x of rng.shuffle(safe).slice(0, 14)) { e[x] = 4; const v = -guess(G, e, b, rng, eyes.tries); e[x] = 0; if (v > top) { top = v; at = x; } } return at;
  }
  const rest = open.filter(x => !take.includes(x)); if (!rest.length) return rng.pick(open); if (!sees('small')) return rng.pick(rest);
  let least = 99, at = []; for (const x of rest) { const e1 = e.slice(), b1 = b.slice(), d1 = d.slice(); shut(G, e1, b1, d1, x, 4); const two = d1.filter((q, i) => q === 1 && !b1[i]).length > 1 ? 0 : .1, v = sweep(G, e1, b1, d1) + two; if (v < least) { least = v; at = [x]; } else if (v === least) at.push(x); } return rng.pick(at);
}

/* ---------- rules ---------- */
const at = id => +id.slice(1), score = (s, who) => { let n = 0; for (const p of s.b) if (p === who) n++; return n; };
const over = s => { const m = BOARD[s.n].need; return score(s, 1) >= m ? 1 : score(s, 2) >= m ? 2 : 0; };
/** A cord is pulled from peg to peg. How many boxes that closes. */
function pull(s, x, who, ctx, wait = 0) {
  const G = BOARD[s.n]; let got = 0; s.e[x] = who; if (ctx) { (ctx.v.set ||= {})[x] = { t0: ctx.now + wait }; if (ctx.v.off) delete ctx.v.off[x]; }
  for (const i of G.by[x]) if (!s.b[i] && G.sides[i].every(y => s.e[y])) { s.b[i] = who; s.at = i; if (ctx) (ctx.v.won ||= {})[i] = { t0: ctx.now + wait + TIGHT + 90 * got }; got++; } return got;
}
/** A move: the cord, and whose turn it is then. */
function lay(s, x, who, ctx) {
  s.h.push(x); s.last = x; const got = pull(s, x, who, ctx); s.run = got ? s.run + got : 0; if (!got) s.turn = 3 - who;
  if (ctx) { ctx.sound('string', { k: note(s, x) - (who === 2 ? 0 : -5) }); if (got) ctx.sound(who === 1 ? 'clear' : 'reply', { k: s.run }); } return got;
}
/** Every cord has its note: the nearer to you, the higher. */
const note = (s, x) => { const [, y0, , y1] = BOARD[s.n].ends[x]; return Math.round((y0 + y1 - 2 * EDGE) / (2 * SPAN) * 7); };
/** A box is yours with all its sides, and whatever they close beside it. How many that makes. */
function give(s, i, ctx, wait = 0) { let n = 1, k = 0; s.b[i] = 1; if (ctx) (ctx.v.won ||= {})[i] = { t0: ctx.now + wait }; for (const x of BOARD[s.n].sides[i]) if (!s.e[x]) n += pull(s, x, 1, ctx, wait + 70 * k++); return n; }
/** The board as it was after so many moves. */
function back(s, k) {
  const o = { ...s, e: s.e.map(p => (p === 3 ? 3 : 0)), b: s.b.map(() => 0), h: s.h.slice(0, k), at: -1, last: -1, run: 0, turn: 1 };
  for (const x of o.h) if (x < 100) { pull(o, x, s.e[x]); o.last = x; } else give(o, x - 100); return o;
}

/* ---------- dealing ---------- */
const size = h => (h < .22 ? 3 : h < .78 ? 4 : 5), LAID = { 3: 6, 4: 14, 5: 24 };
const fresh = (n, hard) => ({ n, e: Array(BOARD[n].E).fill(0), b: Array(n * n).fill(0), h: [], turn: 1, run: 0, at: -1, hard: +hard.toFixed(2) });
/** The place of a cord, seen from the other side of the table. */
const across = (G, x) => (x < G.H ? G.H - 1 - x : G.E - 1 - (x - G.H));
/** What you are given: how many boxes more than the other you may hope for, if you both just go on without a thought. */
const WANT = h => (size(h) < 5 ? 1.5 - 2.4 * h - 7 * Math.max(0, h - .6) : lerp(6.5, 3.4, (h - .78) / .22));
/** How the board stands for you, who are to move: boxes you have, boxes to come. */
const stand = (s, rng, tries = 6) => score(s, 1) - score(s, 2) + guess(BOARD[s.n], s.e, s.b, rng, tries);

/* ---------- the one on the other side ---------- */
/** What it sees at 0, .3, .6 and 1, in hundredths. On the largest board it begins again a good deal blinder, so that no floor is suddenly twice as long as the one above it. */
const EYES = { take: [65, 92, 97, 98], safe: [40, 70, 80, 74], small: [20, 50, 66, 74], cross: [0, 5, 20, 30], plan: [0, 0, 4, 5], deep: [0, 0, 5, 6], tries: [0, 4, 6, 8] };
const eyes = q => { const h = size(q) < 5 ? q : lerp(.28, 1, (q - .78) / .22), x = h < .3 ? h / .3 : h < .6 ? 1 + (h - .3) / .3 : 2 + (h - .6) / .4, i = Math.min(2, x | 0), o = {}; for (const k in EYES) { const v = lerp(EYES[k][i], EYES[k][i + 1], x - i); o[k] = k === 'deep' || k === 'tries' ? Math.round(v) : v / 100; } return o; };

/* ---------- where a hand means to lay a cord ---------- */
const away = (G, x, px, py) => { const [x0, y0, x1, y1] = G.ends[x], q = x < G.H, along = q ? px : py, from = q ? x0 : y0, to = q ? x1 : y1, u = Math.max(from - along, along - to, 0), d = Math.abs(q ? py - y0 : px - x0); return Math.hypot(u, d) + Math.abs(along - (from + to) / 2) * .08; };
const REACH = G => Math.max(46, G.P * .22);          // of a cord to either side, for a finger that comes down; what is left in the middle of a box is for holding it, and falling in
/** The open place nearest to a point, no further than `far`; of one box only, if it is named. -2: a cord lies there already. */
function aim(s, px, py, far, i = -1) {
  const G = BOARD[s.n], l = i < 0 ? null : G.sides[i]; let at = -1, d = far, shutAt = 1e9; for (let x = 0; x < G.E; x++) { if (!s.e[x] && l && !l.includes(x)) continue; const q = away(G, x, px, py); if (s.e[x]) shutAt = Math.min(shutAt, q); else if (q < d) { d = q; at = x; } }
  return shutAt < 26 && shutAt < d ? -2 : at;
}
/** The box whose field a point is in, with the cords round it, or -1 beside them all. */
const field = (G, x, y) => { const c = Math.floor((x - EDGE) / G.P), r = Math.floor((y - EDGE) / G.P), m = 64; return x < EDGE - m || y < EDGE - m || x > 1000 - EDGE + m || y > 1000 - EDGE + m ? -1 : clamp(r, 0, G.n - 1) * G.n + clamp(c, 0, G.n - 1); };
const meant = (s, x, y) => { const i = field(BOARD[s.n], x, y); return i < 0 || s.turn !== 1 ? -1 : aim(s, x, y, 400, i); };
const mids = (G, x) => { const [a, b, c, d] = G.ends[x]; return [(a + c) / 2, (b + d) / 2]; };
/** From one place to the next open one that way. */
function toward(s, from, dir) {
  const G = BOARD[s.n], [fx, fy] = from < 0 ? [500, 500] : mids(G, from), [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; let at = -1, top = 1e9;
  for (let x = 0; x < G.E; x++) { if (s.e[x] || x === from) continue; const [mx, my] = mids(G, x), a = (mx - fx) * dx + (my - fy) * dy, q = Math.abs((mx - fx) * dy) + Math.abs((my - fy) * dx); if (a < G.P * .2) continue; const d = a + q * 1.9; if (d < top) { top = d; at = x; } } return at;
}
const first = s => { const G = BOARD[s.n], [x, y] = s.last >= 0 ? mids(G, s.last) : [500, 500]; let at = -1, d = 1e9; for (let i = 0; i < G.E; i++) if (!s.e[i]) { const [a, b] = mids(G, i), q = Math.hypot(a - x, b - y); if (q < d) { d = q; at = i; } } return at; };

/* ---------- colours ---------- */
const CLAY = mix(mix(M.jasper, M.shell, .5), M.bitumen, .22), BRONZE = mix(mix(M.gold, M.jasper, .28), M.bitumen, .4), FLAX = mix(mix(M.shell, M.jasper, .28), M.bitumen, .42);
const hue = (pal, who) => (who === 1 ? pal.me : pal.foe), trim = (pal, who) => (who === 1 ? (pal.me === M.shell ? M.lapis : M.shell) : pal.foe === M.bitumen ? M.shell : M.bitumen);
const thread = (pal, p) => (p === 3 ? FLAX : hue(pal, p)), star = (x, y, r, k = 4, q = .42, a0 = -Math.PI / 2) => Array.from({ length: 2 * k }, (_, i) => { const a = a0 + i * Math.PI / k, m = i % 2 ? r * q : r; return [x + m * Math.cos(a), y + m * Math.sin(a)]; });
/** The two seals from above: a rosette in a round, and a star of four points on a square that stands on its corner. */
function seal(g, who, pal, x, y, r) {
  const c = hue(pal, who), t = trim(pal, who); if (who === 1) { disc(g, x, y, r, t); disc(g, x, y, r * .9, c); if (!fine(g, r, 9)) return; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; g.fillStyle = t; g.beginPath(); g.ellipse(x + r * .5 * Math.cos(a), y + r * .5 * Math.sin(a), r * .27, r * .13, a, 0, 7); g.fill(); } disc(g, x, y, r * .15, t); return; }
  const q = r * 1.22, box = m => [[x, y - m], [x + m, y], [x, y + m], [x - m, y]]; poly(g, box(q), t); poly(g, box(q * .88), c); if (fine(g, r, 9)) { poly(g, star(x, y, q * .66), t); poly(g, box(q * .2), c); }
}

/* ---------- motion, kept in v only ---------- */
const TIGHT = 150, HUM = 620, FILL = 340, OFF = 260, SEGS = 8, since = (v, t0, now, T) => (v.calm || t0 === undefined ? 1 : clamp((now - t0) / T));
/** One cord, as it is pulled from the one peg to the other, snaps tight and hums. part: how much of it is there. */
function cord(g, G, x, c, c2, v, now, z, r) {
  const [x0, y0, x1, y1] = G.ends[x], a = Math.atan2(y1 - y0, x1 - x0), e = v?.set?.[x], o = v?.off?.[x], t = e && !v.calm ? now - e.t0 : 1e9, part = o ? 1 - since(v, o.t0, now, OFF) : clamp(t / TIGHT); if (part <= 0) return;
  const w = t < TIGHT ? .1 * Math.sin(Math.PI * part) : t < TIGHT + HUM ? .062 * Math.exp(-(t - TIGHT) / 150) * Math.cos((t - TIGHT) * .062) : 0, P = G.P, on = f => { const u = f * P, q = w * P * Math.sin(Math.PI * f / Math.max(part, .01)); return [x0 + u * Math.cos(a) - q * Math.sin(a), y0 + u * Math.sin(a) + q * Math.cos(a)]; };
  if (!g.carve) { const l = []; for (let k = 0; k <= SEGS; k++) l.push(on(part * k / SEGS)); line(g, l, r * 2, M.bitumen, 'butt'); line(g, l, r * 1.6, c, 'butt'); if (fine(g, r, 3.2) && part === 1 && !w) for (let k = 1; k < SEGS * 2; k++) { const [mx, my] = on(k / SEGS / 2); line(g, [[mx - Math.cos(a) * r * .5 - Math.sin(a) * r * .62, my - Math.sin(a) * r * .5 + Math.cos(a) * r * .62], [mx + Math.cos(a) * r * .5 + Math.sin(a) * r * .62, my + Math.sin(a) * r * .5 - Math.cos(a) * r * .62]], r * .3, c2, 'butt'); } return; }
  if (part === 1 && Math.abs(w) < .0015) { g.solid('boxes cord', { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: P, z, turn: -a, color: c, rim: c2 }); return; }
  for (let k = 0; k < SEGS; k++) { const f = (k + .5) / SEGS; if (f > part) break; const p = on(f - .5 / SEGS), q = on(f + .5 / SEGS), m = on(f); g.solid('boxes strand', { x: m[0], y: m[1], s: P, z, turn: -Math.atan2(q[1] - p[1], q[0] - p[0]), color: c, rim: c2 }); }
}
/** The light where a cord would go, and round the two pegs it would join: those a finger does not cover. */
function light(g, G, x, c, glow, z) { const [x0, y0, x1, y1] = G.ends[x], q = PEG(G) * .66, h = x < G.H; if (g.carve) { g.glow = glow; g.at(z, 7); } line(g, [[x0 + (h ? q : 0), y0 + (h ? 0 : q)], [x1 - (h ? q : 0), y1 - (h ? 0 : q)]], G.P * .05, c); ring(g, x0, y0, PEG(G) * .6, G.P * .036, c); ring(g, x1, y1, PEG(G) * .6, G.P * .036, c); if (g.carve) { g.glow = 0; g.at(); } }
const PEG = G => Math.min(66, G.P * .31), HIGH = G => PEG(G) * .4, DECK = 20;      // how wide a peg is, how high the cords run, and how high the boxes lie

/** The hollows of a row lie in twos and threes between the pegs, where none of them hides behind one. */
const ROWS = { 3: [2, 1, 2], 4: [2, 2, 2, 2], 5: [3, 2, 3, 2, 3] }, hollows = G => ROWS[G.n].flatMap((k, c) => Array.from({ length: k }, (_, i) => G.X(c + .5) + (i - (k - 1) / 2) * Math.min(56, G.P * .24)));

const game = {
  id: 'boxes', name: 'Dots and boxes', age: 'Paris, 1889', against: true, press: true, keys: ['left', 'right', 'up', 'down', 'space', 'enter'],
  rule: 'Pull a cord between two pegs, in turns. Close a box and it is yours, and you go again: first to fill their row of hollows wins.',
  boonRule: 'Win inside a box and it is yours with all its sides, and so is every box beside it that they close.',
  relief: { tile: 30, piece: 40, pieceStep: 16, bevel: 7, few: true },

  init(rng, { hard }) {
    const n = size(hard), G = BOARD[n], off = (s, tries) => Math.abs(stand(s, rng, tries) - WANT(hard)), l = [];
    for (let t = 0; t < 12; t++) {      // some cords are there already, the same from both sides of the table, and nothing is given away by them
      const s = fresh(n, hard), all = rng.shuffle([...s.e.keys()]); let left = LAID[n];
      for (const x of all) { if (left < 2) break; const y = across(G, x), d = gaps(G, s.e); if (s.e[x] || y === x || !harmless(G, s.e, s.b, d, x)) continue; s.e[x] = 3; if (harmless(G, s.e, s.b, gaps(G, s.e), y)) { s.e[y] = 3; left -= 2; } else s.e[x] = 0; }
      l.push([off(s, 5), s]);
    }
    return l.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, s]) => [off(s, 24), s]).sort((a, b) => a[0] - b[0])[0][1];
  },
  /** One box more and you have won, but there is none that a single cord would close. */
  near(rng, { hard }) {
    const n = size(hard), G = BOARD[n];
    for (let k = 0; k < 60; k++) {
      const s = fresh(n, hard), free = [rng.int(G.N)], many = rng.range(2, n); while (free.length < many) { const j = rng.pick(G.next[rng.pick(free)]); if (!free.includes(j)) free.push(j); }
      const rest = rng.shuffle(s.b.map((_, i) => i).filter(i => !free.includes(i))); if (rest.length < G.need - 1 || rest.length - G.need + 1 >= G.need) continue; rest.forEach((i, j) => { s.b[i] = j < G.need - 1 ? 1 : 2; for (const x of G.sides[i]) s.e[x] ||= rng.range(1, 2); });
      if (gaps(G, s.e).every((d, i) => s.b[i] || d > 1)) return { s, home: 'b' + free[0] };
    }
    const s = fresh(3, hard); [0, 1, 2, 3, 4, 5].forEach(i => { s.b[i] = i < 4 ? 1 : 2; for (const x of BOARD[3].sides[i]) s.e[x] = 1; }); return { s, home: 'b7' };
  },

  live(s, v, now) {
    for (const [k, T] of [['set', TIGHT + HUM], ['won', FILL], ['off', OFF]]) if (v[k]) { for (const i in v[k]) if (now > v[k][i].t0 + T + 40) delete v[k][i]; if (!Object.keys(v[k]).length) delete v[k]; }
    return !!(v.set || v.won || v.off || v.grip || v.litAt !== undefined && now < v.litAt + 160);
  },

  slots(s, pal) {
    const G = BOARD[s.n], mine = mix(pal.me, pal.tint, .42), theirs = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22);
    return s.b.map((p, i) => { const r = i / s.n | 0, c = i % s.n; return { id: 'b' + i, x: G.X(c) + (G.P - G.S) / 2, y: G.X(r) + (G.P - G.S) / 2, s: G.S, tint: p === 1 ? mine : p ? theirs : (r + c) % 2 ? pal.cell2 : pal.cell, label: p === 1 ? 'your box' : p ? 'their box' : 'an open box' }; });
  },

  base(g, s, pal, v, now) {
    tray(g, pal); const G = BOARD[s.n], w = PEG(G), carve = g.carve, z = (a, b) => { if (carve) a === undefined ? g.at() : g.at(a, b); }, floor = pal.foe === M.bitumen ? mix(M.slate, M.shell, .16) : mix(mix(M.slate, pal.bg, .3), M.bitumen, .3);
    z(0, 10); g.fillStyle = floor; g.beginPath(); g.roundRect(EDGE - 34, EDGE - 34, SPAN + 68, SPAN + 68, 26); g.fill();
    // a fine line from peg to peg, wherever a cord may still come; it glows a little, to be told from the cords and their shadows at any light
    if (fine(g, 1000, 200)) { z(10, 1.5); if (carve) g.glow = .16; for (let x = 0; x < G.E; x++) if (!s.e[x]) { const [a, b, c, d] = G.ends[x], h = x < G.H, q = w * .7; line(g, [[a + (h ? q : 0), b + (h ? 0 : q)], [c - (h ? q : 0), d - (h ? 0 : q)]], 7, mix(floor, M.shell, .5), 'butt'); } if (carve) g.glow = 0; }
    // how far it is for each: a hollow for every box that is needed, the last one gold
    for (const who of [1, 2]) {
      const y = who === 1 ? 955 : 45, m = G.need, r = Math.min(18, G.P * .09), have = score(s, who), late = v?.won ? Object.keys(v.won).filter(i => s.b[i] === who && since(v, v.won[i].t0, now, FILL) < .8).length : 0;
      hollows(G).forEach((x, i) => { z(0, 9); ring(g, x, y, r * 1.12, r * .3, i === m - 1 ? pal.accent : mix(hue(pal, who), pal.bg, .5)); if (i < have - late) { if (carve) g.solid(who === 1 ? 'boxes rose' : 'boxes star', { x, y, s: r * 2.05, z: 4, color: hue(pal, who), rim: trim(pal, who) }); else seal(g, who, pal, x, y, r * .95); } else { z(0, 3); disc(g, x, y, r * .95, mix(pal.bg, M.bitumen, .5)); } });
    }
    z(); const up = 10 + HIGH(G), thick = G.P * .036;
    for (let x = 0; x < G.E; x++) if (s.e[x]) { const c = thread(pal, s.e[x]); cord(g, G, x, c, s.e[x] === 3 ? shade(FLAX, -.08) : mix(c, trim(pal, s.e[x]), .55), v, now, up, thick); } else if (v?.off?.[x]) cord(g, G, x, FLAX, shade(FLAX, -.08), v, now, up, thick);
    for (let i = 0; i < (s.n + 1) ** 2; i++) { const x = G.X(i % (s.n + 1)), y = G.X(i / (s.n + 1) | 0); if (carve) g.solid('boxes peg', { x, y, s: w, z: 9, turn: i * 1.9, color: CLAY, rim: BRONZE }); else { disc(g, x, y + w * .05, w * .48, M.bitumen); disc(g, x, y, w * .45, CLAY); disc(g, x, y, w * .33, shade(BRONZE, -.1)); disc(g, x, y - w * .03, w * .28, BRONZE); if (fine(g, w, 26)) disc(g, x - w * .08, y - w * .12, w * .07, shade(BRONZE, .16)); } }
  },

  cell(g, s, slot) { const h = DECK / slot.s * 1000; if (g.carve) g.at(0, h); tile(g, 0, 0, 1000, 1000, slot.tint, at(slot.id), 60); if (g.carve) { g.at(); g.top = h; } },

  face(g, s, slot, pal, v, now) {
    const i = at(slot.id), p = s.b[i]; if (!p) return; const e = v?.won?.[i], t = e ? since(v, e.t0, now, FILL) : 1; if (t <= 0) return; const u = easeOut(t);
    if (!g.carve) { seal(g, p, pal, 500, 500, 385 * u); return; }
    g.solid(p === 1 ? 'boxes rose' : 'boxes star', { x: 500, y: 500, s: (p === 1 ? 860 : 800) * lerp(.45, 1, u), z: DECK / slot.s * 1000 + 2 + 700 * (1 - t) ** 2, turn: (p === 1 ? 1 : -1) * (1 - u) * 1.6, color: hue(pal, p), rim: trim(pal, p), glow: i === s.at && s.run && p === 2 ? .12 : 0 }); g.top = DECK / slot.s * 1000 + 130;
  },

  over(g, s, pal, v) {
    const x = v?.grip ? v.grip.x : s.turn === 1 && v?.key !== undefined ? v.key : -1; if (x < 0 || s.e[x] || over(s)) return; light(g, BOARD[s.n], x, v.grip ? hue(pal, 1) : pal.accent, 1.3, 14);
  },

  /* ---------- in the round: a finger touches what it sees, at the height of the cords ---------- */
  toBoard3(st, core, x, y) { const c = st.cam, W = st.rail3(c.place, c.slot, c.t), p = st.onPlane(st.ray(x, y), W.multiply(W.clone().makeTranslation(0, 0, (10 + HIGH(BOARD[core.s.n]) * .5) / 1000))); return p ? [(p[0] + .5) * 1000, (.5 - p[1]) * 1000] : [-1, -1]; },
  pick3(st, core, x, y) {
    const p = this.toBoard3(st, core, x, y), i = field(BOARD[core.s.n], ...p), v = core.v, to = i < 0 ? -1 : meant(core.s, ...p); v.point = p; if (to !== v.to) { v.to = to; st.touch(120); } return i < 0 ? null : 'b' + i;
  },
  /** The mark of the mouse, or of a finger that has just come down, is the cord it would lay. */
  mark3(stage, core, id, col, w, z, glow) {
    if (stage.choosing || core.over || stage.cursor || stage.hint || glow > 3) return false; const { s, v } = core, x = v.point ? meant(s, ...v.point) : -1; if (x < 0) return true;
    const C = stage.carver; C.reset(1); light(C, BOARD[s.n], x, col, .9, 14); stage.put(stage.flat(C.ops, col, 4), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true;
  },
  arrow3(stage, core, a, glow) { if (a.e === undefined) return false; const C = stage.carver; C.reset(1); light(C, BOARD[core.s.n], a.e, M.gold, glow, 16); stage.put(stage.flat(C.ops, M.gold, 4), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true; },

  act(s, a, ctx) {
    const G = BOARD[s.n], v = ctx.v; if (over(s)) return false; let x = -1;
    if (a.type === 'press') {      // on the place of a cord the finger is ours: it may slide to another, and lays it when it lifts
      if (v.grip) { v.grip.x = -1; v.grip.id = -1; return false; } if (s.turn !== 1 || field(G, a.x, a.y) < 0) return false; x = aim(s, a.x, a.y, REACH(G)); if (x < 0) return false; delete v.key; v.grip = { x, id: a.id }; ctx.sound('tick'); return true;
    }
    if (s.turn !== 1) return false;
    if (a.type === 'key') {
      if (!this.keys.includes(a.key)) return false; if (v.key === undefined || s.e[v.key]) { v.key = first(s); if (a.key !== 'space' && a.key !== 'enter') return true; }
      if (a.key !== 'space' && a.key !== 'enter') { const to = toward(s, v.key, a.key); if (to < 0) return false; v.key = to; v.litAt = ctx.now; ctx.sound('tick'); return true; } x = v.key;
    } else if (a.type === 'swipe') { if (!a.slot) return false; x = G.sides[at(a.slot)][['up', 'down', 'left', 'right'].indexOf(a.dir)] ?? -1; if (x < 0 || s.e[x]) return false; }
    else if (a.type === 'tap') {
      const c = at(a.slot || 'b0'), mid = i => EDGE + G.P * (i + .5); x = a.slot ? aim(s, a.x ?? mid(c % G.n), a.y ?? mid(c / G.n | 0), 1e4, c) : aim(s, a.x ?? -1, a.y ?? -1, G.P * .45); if (x === -1 && !a.slot) return false; delete v.key;
      if (x < 0) { ctx.sound('no'); ctx.say(x === -2 ? 'A cord lies there already.' : s.b[at(a.slot)] === 2 ? 'That box is theirs. Win inside it to make it yours.' : 'That box is yours already.'); return false; }
    } else return false;
    lay(s, x, 1, ctx); return true;
  },
  tick(s, dt, ctx) {
    const v = ctx.v, g = v.grip; if (!g) { v.run = false; return false; } const f = ctx.hands?.fingers?.find(f => f.id === g.id);
    if (f) { const x = field(BOARD[s.n], f.x, f.y) < 0 ? -1 : aim(s, f.x, f.y, BOARD[s.n].P * .6), to = x < 0 ? -1 : x; if (to !== g.x) { g.x = to; if (to >= 0) ctx.sound('tick'); } return false; }
    delete v.grip; v.litAt = ctx.now; v.run = false; if (g.x < 0 || s.e[g.x] || s.turn !== 1) return false; lay(s, g.x, 1, ctx); return true;
  },
  pending: s => (s.turn === 2 && !over(s) ? (s.run ? 250 : 560) : 0),
  step(s, ctx) { const x = choose(s, ctx.rng, eyes(s.hard)); if (x < 0) { s.turn = 1; return; } lay(s, x, 2, ctx); },
  status: s => { const w = over(s); return w === 1 ? 'won' : w ? 'lost' : null; },

  boon(s, id, ctx) {
    const i = at(id), was = s.b[i], G = BOARD[s.n]; let j = i, say = was === 2 ? 'Their box is yours now' : 'The box is yours, with all its sides';
    if (was === 1) { const l = G.next[i].filter(k => s.b[k] !== 1), r = l.length ? l : s.b.map((_, k) => k).filter(k => s.b[k] !== 1), d = gaps(G, s.e); if (!r.length) return 'Every box is yours already.'; j = r.reduce((a, k) => (gain(s, k) > gain(s, a) ? k : a)); say = (l.length ? 'The box beside it is yours too' : 'Another box is yours too'); }
    s.h.push(100 + j); s.last = -1; const n = give(s, j, ctx) - 1; if (s.turn === 2) s.run = 0; return say + (n ? `, and its sides close ${n > 1 ? NUM[n] + ' more' : 'one more'}.` : '.');
  },
  stake(s, id) { const p = s.b[at(id)]; return p === 2 ? 'this box of theirs becomes yours' : p ? 'the best box beside yours becomes yours too' : 'this box is yours, with all its sides'; },
  wound: s => 'b' + (s.at >= 0 && s.b[s.at] === 2 ? s.at : Math.max(0, s.b.indexOf(2))),
  /** Time runs back, cord by cord, until it is a fight again. The box you have won stays yours. */
  revive(s, id, ctx) {
    const w = at(this.wound(s)), i = at(id), G = BOARD[s.n], was = s.e, n = s.h.length; let keep = null, miss = 1e9;
    for (let k = n - 1; k >= 0; k--) { const o = back(s, k); if (o.b[i] !== 1) { o.h.push(100 + i); give(o, i); } o.turn = 1; if (over(o)) continue; const left = o.e.filter(x => !x).length; if (!left) continue; const f = score(o, 1) - score(o, 2) + (left <= 12 ? count(G, o.e, o.b) : guess(G, o.e, o.b, ctx.rng, 10)), room = G.need - Math.max(score(o, 1), score(o, 2)), d = Math.abs(f - WANT(s.hard) + 1.5) + Math.max(0, 4 - room) * 2 + Math.max(0, score(o, 2) - G.need * .2) * 1.6 + Math.max(0, score(o, 2) - score(o, 1) - 1) * .8 + (n - k) * .05; if (d < miss) { miss = d; keep = o; } }
    if (!keep) { keep = back(s, 0); give(keep, i); keep.h.push(100 + i); } Object.assign(s, keep); const off = s.e.map((_, x) => x).filter(x => !s.e[x] && was[x]), v = ctx.v; v.off = {}; off.forEach((x, k) => { v.off[x] = { t0: ctx.now + 26 * k }; }); (v.won ||= {})[i] = { t0: ctx.now }; delete v.key;
    return (i === w ? 'The box that decided it is yours' : 'This box is yours') + `, and ${off.length > 1 ? 'the last cords come undone' : off.length ? 'the last cord comes undone' : 'the game goes on'}.`;
  },
  auto(s, rng) { if (s.turn !== 1 || over(s)) return null; const x = choose(s, rng, { take: 1, safe: 1, small: 1, cross: 1, plan: 1, deep: 13, tries: 4 }), [a, b] = x < 0 ? [] : mids(BOARD[s.n], x); return x < 0 ? null : { type: 'tap', slot: null, x: a, y: b, e: x }; },
  sign(g, c) { for (const [x, y] of [[180, 180], [820, 180], [180, 820], [820, 820]]) disc(g, x, y, 118, c); line(g, [[180, 820], [180, 180], [820, 180], [820, 820]], 74, c); disc(g, 500, 530, 150, c); },
};
const NUM = ['', 'one', 'two', 'three', 'four'];
/** What it would bring to have that box: itself, one of theirs less, and those that its sides close. */
const gain = (s, i) => { const G = BOARD[s.n], d = gaps(G, s.e); return (s.b[i] === 2 ? 2 : 1) + G.sides[i].reduce((n, x) => n + (s.e[x] ? 0 : G.by[x].filter(j => j !== i && !s.b[j] && d[j] === 1).length), 0); };
export default game;
