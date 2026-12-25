// Backgammon, cut down to a few minutes: twelve points instead of twenty four, five men a side, and everything else as it always was. Doubles count twice, a man alone can be
// struck and starts again from the bar, two men hold a point, and home is the row on your side.
// Each side counts its own way: 13 is the bar, 12 the first point, 1 the last, 0 off the board. What is point p to one is 13 - p to the other. You come in at the top on the right,
// go round to the left and off at the bottom on the right; they go the same way round from below.
// s.a, s.b: where each of your men and of theirs stands. s.o: the order in which they were put down, as ten figures, yours from 0 on and theirs from 5 on: who stands on whom.
// s.d: the dice on the table, a double four times, s.u: which of them are used, s.w: who threw them.
import { M, tray, disc, ring, poly, rr, line, mix, shade, fine, fade, clamp, lerp, easeOut, easeInOut } from '../lib.js';

/* ---------- the rules ---------- */
const BAR = 13, HOME = 6, ROLLS = []; for (let i = 1; i < 7; i++) for (let j = i; j < 7; j++) ROLLS.push([i, j, (i === j ? 1 : 2) / 36]);
const count = l => { const c = Array(14).fill(0); for (const p of l) c[p]++; return c; };
const far = a => { let k = BAR; while (k && !a[k]) k--; return k; };
const pips = a => { let n = 0; for (let i = 1; i <= BAR; i++) n += a[i] * i; return n; };
/** Where a man on point f comes to with a throw of d: -1 if he may not go. a: how many men of his side stand on each point, b: the others, counted their way; h: points held against him, as bits. */
function land(a, b, f, d, h = 0) {
  if (!a[f] || a[BAR] && f !== BAR) return -1; const t = f - d; if (t > 0) return b[BAR - t] > 1 || h >> t & 1 ? -1 : t;
  const k = far(a); return k > HOME || t < 0 && k > f ? -1 : 0;
}
function put(a, b, f, t) { const A = a.slice(), B = b.slice(); A[f]--; A[t]++; if (t && B[BAR - t] === 1) { B[BAR - t] = 0; B[BAR]++; } return [A, B]; }
const without = (l, i) => l.filter((_, j) => j !== i);
/** How many of these dice can be used at most. */
function most(a, b, dice, h) {
  let top = 0; for (let i = 0; i < dice.length; i++) { if (dice.indexOf(dice[i]) < i) continue; const rest = without(dice, i); for (let f = BAR; f; f--) { const t = land(a, b, f, dice[i], h); if (t < 0) continue; top = Math.max(top, 1 + (rest.length ? most(...put(a, b, f, t), rest, h) : 0)); if (top === dice.length) return top; } }
  return top;
}
/** The steps that may come next: [from, die, to]. As many dice as can be used have to be used, and if it can be only one of two, the larger. */
function steps(a, b, dice, h = 0) {
  const n = dice.length ? most(a, b, dice, h) : 0, out = []; if (!n) return out;
  dice.forEach((d, i) => { if (dice.indexOf(d) < i) return; const rest = without(dice, i); for (let f = BAR; f; f--) { const t = land(a, b, f, d, h); if (t >= 0 && (n === 1 || 1 + most(...put(a, b, f, t), rest, h) === n)) out.push([f, d, t]); } });
  if (n > 1 || dice.length !== 2) return out; const big = Math.max(...out.map(o => o[1])); return out.filter(o => o[1] === big);
}
/** Every way to use these dice up: [[from, die, from, die ...], a, b], each end once. */
function plays(a, b, dice, h = 0) {
  const out = new Map(), twin = dice.length > 1 && dice[0] === dice[1], [d1, d2 = 0] = dice; let top = 0, big = 0;
  const end = (A, B, seq) => { const n = seq.length; if (n < top) return; if (n > top) { top = n; out.clear(); big = 0; } if (n === 2 && d2 && !twin) { if (seq[1] < big) return; if (seq[1] > big) { big = seq[1]; out.clear(); } } const k = A.join('') + B.join(''); if (!out.has(k)) out.set(k, [seq, A, B]); };
  const go = (A, B, x, y, n, seq, f0) => {      // x, y: the dice left; n: how often x may still be used
    let any = false; for (let f = A[BAR] ? BAR : f0; f; f--) { if (!A[f]) continue; const t = land(A, B, f, x, h); if (t < 0) continue; any = true; const [P, Q] = put(A, B, f, t), s = [...seq, f, x]; if (n > 1) go(P, Q, x, 0, n - 1, s, f); else if (y) go(P, Q, y, 0, 1, s, BAR); else end(P, Q, s); }
    if (!any) end(A, B, seq);
  };
  go(a, b, d1, twin ? 0 : d2, twin ? dice.length : 1, [], BAR); if (d2 && !twin) go(a, b, d2, d1, 1, [], BAR); return [...out.values()];
}

/* ---------- what a board is worth ---------- */
/** Do the two sides still have to pass each other? */
const meets = (a, b) => far(a) + far(b) > BAR;
const LONG = 16, odds = new Map(), sig = z => 1 / (1 + Math.exp(-z)), P8 = Array.from({ length: 14 }, (_, i) => (i ? 8 ** (i - 1) : 0));
/** All boards one die further, for men with nobody in the way. A board is one number here, three bits for each point, and l holds each board once. */
function further(l, d) {
  const out = []; for (const z of l) { if (!z) { if (!out.includes(0)) out.push(0); continue; } let hi = 0; for (let f = z < 262144 ? HOME : BAR - 1; f; f--) { if (!(z < 262144 ? z >> 3 * f - 3 & 7 : Math.floor(z / P8[f]) % 8)) continue; hi ||= f; if (f <= d && (hi > HOME || f < d && f < hi)) break; const y = z - P8[f] + (f > d ? P8[f - d] : 0); if (!out.includes(y)) out.push(y); } } return out;
}
/** With nobody in the way: the chance to be off after 0, 1, 2 ... throws, and how many it takes in the mean (m). Exact, and kept. Every die can be used then, so that it is quick: nobody shall notice when the last two men have passed each other. */
function race(z) {
  let r = odds.get(z); if (r) return r; r = new Float64Array(LONG); r.m = 0; if (!z) { r[0] = 1; odds.set(z, r); return r; }
  const one = [0, 1, 2, 3, 4, 5, 6].map(d => (d ? further([z], d) : null));
  for (const [i, j, w] of ROLLS) { let best = null; for (const l of i === j ? [further(further(further(one[i], i), i), i)] : [further(one[i], j), further(one[j], i)]) for (const y of l) { const q = race(y); if (!best || q.m < best.m) best = q; } for (let n = 0; n < LONG - 1; n++) r[n + 1] += best[n] * w; }
  for (let n = 0; n < LONG; n++) r.m += n * r[n]; odds.set(z, r); return r;
}
/** The chance of a when only the race is left and b throws next. */
function ahead(a, b) {
  const p = pips(a), q = pips(b); if (p + q > 34 || Math.abs(p - q) > 20) return sig((q - p - 4) * 1.7 / Math.sqrt(p + q + 4));
  const key = l => l.reduce((z, n, i) => z + n * P8[i], 0), x = race(key(a)), y = race(key(b)); let s = 0, c = 0; for (let n = 0; n < LONG; n++) { c += y[n]; s += x[n] * (1 - c); } return s;
}
/** b throws: how many of its throws strike a lone man of a, and how many steps that costs in the mean. */
function shots(a, b) {
  let n = 0, lost = 0; const last = far(b), bar = b[BAR], open = t => t > 0 && a[BAR - t] < 2;
  for (const [i, j, w] of ROLLS) {
    let hit = 0; const at = t => { if (t > hit && a[BAR - t] === 1) hit = t; };
    for (let f = bar ? BAR : last; f > (bar ? HOME * 2 : 0); f--) { if (!b[f]) continue; if (i === j) for (let k = 1; k < 5; k++) { at(f - k * i); if (!open(f - k * i) || bar > k) break; } else { at(f - i); at(f - j); if (bar < 2 && (open(f - i) || open(f - j))) at(f - i - j); } }
    if (bar === 1) for (const [x, y] of [[i, j], [j, i]]) if (open(BAR - x)) for (let f = HOME * 2; f; f--) if (b[f]) at(f - y);
    if (hit) { n += w; lost += w * hit; }
  }
  return [n, lost];
}
/** What there is to see on a board, for a, who has just moved: the way still to go, men in danger and what it would cost, men on the bar, points held, at home and in the way of their last man, men stacked idly, men off. */
function look(a, b) {
  const p = pips(a), q = pips(b), fa = far(a), fb = far(b), [n, l] = shots(a, b), [m, k] = shots(b, a); let ha = 0, hb = 0, wall = 0, heap = 0;
  for (let i = 1; i < BAR; i++) { if (a[i] > 1) { if (i <= HOME) ha++; if (BAR - i < fb) wall++; heap += a[i] - 2; } if (b[i] > 1) { if (i <= HOME) hb++; if (BAR - i < fa) wall--; heap -= b[i] - 2; } }
  return [1, (q - p) / 10, (q - p) / Math.sqrt(p + q + 4), n, l / 6, n * hb, m, k / 6, m * ha, b[BAR], b[BAR] * ha, wall, heap, (a[0] - b[0]) / 5];
}
/** How much each of those counts. Not guessed: it has played thirty thousand games against itself, and these are what was left at the end. */
const WEIGHT = [-0.45, -0.33, 1.05, 0.8, -0.99, -0.36, -0.03, -0.19, 0.14, 0.02, 0.15, 0.09, 0.08, 2.18];
/** The chance of a, who has just moved; b throws next. */
const chance = (a, b) => (!pips(a) ? 1 : !pips(b) ? 0 : meets(a, b) ? sig(look(a, b).reduce((z, x, i) => z + x * WEIGHT[i], 0)) : ahead(a, b));
/** The same, looking one throw of theirs ahead. */
function deep(a, b) { if (!pips(a)) return 1; if (!meets(a, b)) return ahead(a, b); let v = 0; for (const [i, j, w] of ROLLS) { let top = 0; for (const [, B, A] of plays(b, a, i === j ? [i, i, i, i] : [i, j])) top = Math.max(top, chance(B, A)); v += w * (1 - top); } return v; }

/* ---------- the state ---------- */
const side = (s, who) => (who === 1 ? s.a : s.b), left = s => s.d.filter((_, i) => !s.u[i]), used = s => s.u.reduce((n, u) => n + u, 0);
/** Points of yours that nobody can take, as bits, seen from the other side. */
const held = s => s.held.reduce((m, p) => (s.a.includes(p) ? m | 1 << BAR - p : m), 0);
const status = s => (s.a.every(p => !p) ? 'won' : s.b.every(p => !p) ? 'lost' : null);
let memo = ['', null];
/** What you may do now. */
function yours(s) { if (s.t !== 1 || s.ph !== 'move' || s.out || status(s)) return []; const k = s.a + '/' + s.b + '/' + s.d + '/' + s.u; if (memo[0] !== k) memo = [k, steps(count(s.a), count(s.b), left(s))]; return memo[1]; }
const may = s => steps(count(side(s, s.t)), count(side(s, 3 - s.t)), left(s), s.t === 2 ? held(s) : 0);
/** Nobody can stop anybody any more, and it is as good as certain who is off first: then it plays itself to the end. */
function certain(s) {
  if (s.ph === 'pass' || status(s)) return false; const a = count(s.a), b = count(s.b); if (meets(a, b) || pips(a) + pips(b) > 34) return false; const p = s.t === 1 ? 1 - ahead(b, a) : ahead(a, b); return p > .985 || p < .015;
}
const who2 = n => (n < 5 ? 1 : 2), name = n => (n < 5 ? 'm' + n : 'f' + (n - 5)), num = id => (id[0] === 'm' ? 0 : 5) + +id.slice(1), spot = (who, p) => (!p ? 'off' + who : p === BAR ? 'bar' : who === 1 ? p : BAR - p), at = (s, n) => (n < 5 ? s.a[n] : s.b[n - 5]);
/** The man who stands on top on this point. */
const top = (s, who, f) => { let k = -1; for (const c of s.o) if (who2(+c) === who && at(s, +c) === f) k = +c; return who === 1 ? k : k - 5; };

/* ---------- where things lie ---------- */
const X0 = 46, W = 136, MAN = 120, ROW = 123, EDGE = 44, TIP = 404, TRAYX = 920, SMALL = 72, MID = 500, TH = 300;      // TH: how thick a man is, in thousandths of his width
/** What is let into the frame: the two fields, the two trays for the men who are off, the dice, the bar. The walls between them are twice as thick as their round edges, or they could not be cut. */
const BEDS = [[44, 40, 818, 376], [44, 584, 818, 376], [881, 40, 78, 376], [881, 584, 78, 376], [44, 436, 532, 128], [596, 436, 363, 128]];
const colX = p => X0 + W * ((p > HOME ? p - 7 : HOME - p) + .5), up = p => p > HOME;
/** The k-th place on a point: three lie side by side, the next three on top of them. */
const place = (p, k) => [colX(p), up(p) ? EDGE + 61 + ROW * (k % 3) : 1000 - EDGE - 61 - ROW * (k % 3), MAN, k / 3 | 0];
const seat = (key, k) => (key === 'bar' ? [902 - 122 * (k % 3), MID, MAN, k / 3 | 0] : key === 'off1' ? [TRAYX, 1000 - EDGE - 37 - 74 * k, SMALL, 0] : key === 'off2' ? [TRAYX, EDGE + 37 + 74 * k, SMALL, 0] : place(key, k));
/** Where everybody is: for each man [x, y, size, how many lie under him, is somebody on him]. */
function seats(s) {
  const heap = {}, out = {}; for (const c of [...s.o].filter(c => name(+c) !== s.out).concat(s.out ? [String(num(s.out))] : [])) { const n = +c, key = spot(who2(n), at(s, n)); (heap[key] ||= []).push(n); }
  for (const key in heap) heap[key].forEach((n, k, l) => { out[name(n)] = [...seat(isNaN(key) ? key : +key, k), k + 3 < l.length]; }); return out;
}
const dieX = s => (s.d.length > 2 ? [102, 217, 332, 447] : [160, 316]), DIE = 104, BACK = [566, MID, 34];
const near2 = (x, y) => { if (x > 866) return y > 584 ? 0 : -1; if (y > 584 || y < 416) { const c = clamp(Math.floor((x - X0) / W), 0, 5); return y < 416 ? 7 + c : HOME - c; } return -1; };

/* ---------- moves ---------- */
function go(s, who, i, t, k, ctx) {
  const mine = side(s, who), foes = side(s, 3 - who), n = who === 1 ? i : i + 5, h = t ? foes.indexOf(BAR - t) : -1;
  if (who === 1) s.back.push([i, mine[i], h, k, s.o]); mine[i] = t; s.u[k] = 1; s.o = s.o.replace(n, '') + n; s.sel = -1; if (h >= 0) s.out = (who === 1 ? 'f' : 'm') + h;
  if (!t && who === 2) s.fin = i; if (ctx) ctx.sound(h >= 0 ? 'clear' : who === 1 ? 'place' : 'reply'); if (!s.out) settle(s, ctx);
}
/** A die has been used: is there more to do? */
function settle(s, ctx) {
  if (status(s) || s.ph !== 'move') return; if (!left(s).length) return turn(s); if (may(s).length) return; s.ph = 'pass'; const l = [...new Set(left(s))]; if (ctx && s.t === 1 && !certain(s)) ctx.say(`Nobody can use the ${l.join(' or the ')}.`);
}
function turn(s) { s.t = 3 - s.t; s.ph = 'throw'; s.back = []; s.sel = -1; s.plan = null; }
function toss(s, ctx) {
  if (s.t === 1) { const a = count(s.a), b = count(s.b); if (pips(a) > 9 && pips(b) >= FAR && Math.abs(1 - chance(b, a) - .53) < .16) s.even = [...s.a, ...s.b]; }      // the last time it was anybody's game: a lost board may go back there
  const i = 1 + ctx.rng.int(6), j = 1 + ctx.rng.int(6), who = s.t; s.d = i === j ? [i, i, i, i] : [i, j]; s.u = s.d.map(() => 0); s.w = who; s.j = ctx.rng.int(997); s.back = []; s.plan = null; ctx.v.toss = ctx.now; ctx.v.from = null; ctx.sound('dice');
  s.ph = may(s).length ? 'move' : 'pass'; if (s.ph === 'move') { if (i === j && who === 1 && !certain(s)) ctx.say('A double. Every die counts twice.'); return; }
  const two = i === j ? `a double ${i}` : `${i} and ${j}`; ctx.say(who === 1 ? (s.a.includes(BAR) ? `${i === j ? `A double ${i}` : `${i} and ${j}`}. There is no way in from the bar.` : `${i === j ? `A double ${i}` : `${i} and ${j}`}. No man of yours can move.`) : `They throw ${two} and cannot move.`);
}
/** The struck man goes to the bar. */
function banish(s) { const n = num(s.out), l = n < 5 ? s.a : s.b; l[n % 5] = BAR; s.o = s.o.replace(n, '') + n; s.out = 0; }
/** The way to use the dice that are left. wit: 1 sees what it sees, less of it is wrong by more. */
function think(s, who, rng, wit) {
  const a = count(side(s, who)), b = count(side(s, 3 - who)), wide = .5 * (1 - wit) ** 1.5; let best = null, v = -9;
  for (const p of plays(a, b, left(s), who === 2 ? held(s) : 0)) { const c = chance(p[1], p[2]) + (wide ? (rng.f() + rng.f() - 1) * wide : 0) + (who === 2 ? .02 * (p[2][BAR] - b[BAR]) : 0); if (c > v) { v = c; best = p; } } return best && best[0];      // a little bold: it likes to strike
}
/** Where the chosen man can come down, one die or both: [to, [dice]]. */
function ways(s, f) {
  const l = yours(s).filter(m => m[0] === f), out = l.map(m => [m[2], [m[1]]]), [x, y] = left(s); if (!l.length || y === undefined) return out;
  for (const [, d, t] of l) { if (!t) continue; const e = d === x ? y : x, [A, B] = put(count(s.a), count(s.b), f, t), u = land(A, B, t, e); if (u >= 0 && !out.some(o => o[0] === u)) out.push([u, [d, e]]); } return out;
}
/** Take man i along these dice. */
function walk(s, i, dice, ctx) { for (const d of dice) { if (s.out) { banish(s); settle(s); } const f = s.a[i], k = s.d.findIndex((e, j) => e === d && !s.u[j]); if (k < 0 || !yours(s).some(m => m[0] === f && m[1] === d)) break; go(s, 1, i, Math.max(0, f - d), k, ctx); } }

/* ---------- dealing ---------- */
const START = [[12, 12, 7, 7, 7], [12, 12, 8, 8, 5], [12, 12, 12, 6, 6], [12, 12, 7, 7, 4], [12, 11, 8, 7, 7]], ALL = '0516273849', FAR = 21;      // FAR: so many steps they must still have to go on a board that is brought back, or two good throws would end it
const blank = (a, b, hard) => ({ a, b, o: ALL, t: 1, ph: 'throw', d: [5, 3], u: [1, 1], w: 1, j: 7, sel: -1, out: 0, back: [], plan: null, held: [], skip: 0, hard: +hard.toFixed(2) });
function deal(rng, hard) {
  const goal = lerp(.8, .44, Math.min(1, hard * 1.15)), odd = (a, b) => Math.abs(1 - chance(count(b), count(a)) - goal); let best = null, off = 1e9;
  if (hard > .84) { for (let k = 0; k < 7; k++) { const a = rng.pick(START), b = rng.pick(START), e = odd(a, b); if (e < off) { off = e; best = [a.slice(), b.slice()]; } } return blank(...best, hard); }
  const n = hard < .1 ? 3 : hard < .36 ? 4 : 5, want = 16 + 28 * hard;      // some men are off already, and the others some way round; the last one of each side still has to pass the others
  const some = sum => { const l = [rng.range(7, 12)]; while (l.length < n) l.push(rng.chance(.5) && l.length > 1 ? l[l.length - 1] : clamp(Math.round((sum - l[0]) / (n - 1) * (.35 + 1.3 * rng.f())), 1, 12)); return [...l, 0, 0].slice(0, 5); };
  for (let k = 0; k < 90 && (k < 24 || off > .15); k++) { const a = some(want), b = some(want + 1), A = count(a), B = count(b); if (a.some(p => p && B[BAR - p]) || !meets(A, B)) continue; const e = Math.abs(pips(A) - want) * .04 + Math.abs(pips(B) - want) * .02 + odd(a, b); if (e < off) { off = e; best = [a, b]; } }
  return blank(...(best || [[12, 7, 7, 3, 0], [12, 7, 7, 3, 0]]), hard);
}

/* ---------- drawing ---------- */
const FLOOR = 14, FALL = 760, CORNER = [[1, 2, 6, 5], [3, 2, 4, 5]];      // CORNER: which face is up when one of the two dice is tipped over by a quarter, twice, three times
const rolling = (v, now) => !v.calm && v.toss !== undefined && now >= v.toss && now - v.toss < FALL;
/** 0 to 1 on the way to a new place, or -1 when at rest. */
const flying = (v, id, now) => { const e = v.map && !v.calm && v.map.get(id); return e && e.from && !e.pop && now >= e.t0 && now - e.t0 < (v.D || 300) ? (now - e.t0) / (v.D || 300) : -1; };
const looks = pal => { const wood = mix(M.jasper, M.bitumen, .74), field = mix(mix(pal.tint, M.bitumen, .66), M.slate, .12); return { wood, field, pit: mix(field, M.bitumen, .55), one: mix(M.shell, field, .34), two: mix(M.carnelian, field, .26), line: mix(wood, M.bitumen, .5) }; };
const taper = (x, y0, y1, w, w1 = 0) => [[x - w, y0], [x + w, y0], [x + w1, y1], [x - w1, y1]];
function eyes(g, x, y, s, n, c) { const q = s * .27; for (const [i, j] of [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]][n]) disc(g, x + i * q, y + j * q, s * .1, c); }
/** The arrow that takes a move back. */
function again(g, x, y, r, c) { g.strokeStyle = c; g.lineWidth = r * .3; g.beginPath(); for (let i = 0; i <= 20; i++) { const a = -2.5 + i / 20 * 4.5; g[i ? 'lineTo' : 'moveTo'](x + r * .62 * Math.cos(a), y + r * .62 * Math.sin(a)); } g.stroke(); const a = -2.5, X = x + r * .62 * Math.cos(a), Y = y + r * .62 * Math.sin(a); poly(g, [[X - r * .55, Y + r * .02], [X + r * .34, Y - r * .34], [X + r * .22, Y + r * .52]], c); }

const game = {
  id: 'backgammon', name: 'Backgammon', age: 'Persia, about AD 600', against: true,
  rule: 'Tap a man to move him by one of the dice: round to the row on your side, and when all are there, off the board. A man alone on a point can be struck and must start again.',
  boonRule: 'Win inside your man and he goes home, or off the board if he is home; win inside theirs and he must start again.',
  keys: ['z'], drag: true, tween: 300, relief: { inset: .66, few: true, bevel: 9 },

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const i = rng.int(5), a = Array(5).fill(0), b = [0, 0, 0, 0, 0], s = blank(a, b, hard); a[i] = rng.range(3, 6); const n = hard < .4 ? 1 : 2, l = rng.shuffle([0, 1, 2, 3, 4]); for (let k = 0; k < n; k++) b[l[k]] = rng.range(n > 1 ? 1 : 2, n > 1 ? 4 : 6); return { s, home: 'm' + i };
  },

  slots(s, pal, v, now) {
    const at = seats(s), out = [], late = [], me = pal.me === M.shell ? mix(M.lapis, M.turquoise, .22) : mix(pal.me, M.bitumen, .2), foe = pal.foe === M.bitumen ? mix(M.slate, M.bitumen, .35) : mix(pal.foe, pal.tint, .08), D = v && v.drag;
    const L = looks(pal); for (let p = 1; p <= 12; p++) if (!s.a.includes(p) && !s.b.includes(BAR - p)) { const [x, y] = place(p, 0); out.push({ id: 'p' + p, x: x - MAN / 2, y: y - MAN / 2, s: MAN, tint: mix(p & 1 ? L.one : L.two, pal.tint, .3), label: 'an empty point', enter: 'none' }); }
    for (const c of s.o) {
      const n = +c, id = name(n), [X, Y, S, z, hide] = at[id], mine = n < 5; let x = X, y = Y; if (D && D.id === id) { x = D.x; y = D.y; }
      const k = { id, x: x - S / 2, y: y - S / 2, s: S, tint: mine ? me : foe, enter: 'none', z, label: mine ? (S === SMALL ? 'your man off the board' : 'your man') : S === SMALL ? 'their man off the board' : 'their man' }; if (hide) k.hide = true;
      (D && D.id === id || flying(v || {}, id, now) >= 0 ? late : out).push(k);
    }
    return [...out, ...late];
  },

  base(g, s, pal, v, now) {
    tray(g, pal); const L = looks(pal), T = g.carve, h = (z, t) => { if (T) g.at(z, t); }, rich = fine(g, 40, 6), live = !status(s);
    h(0, 40); g.fillStyle = L.wood; g.beginPath(); g.roundRect(18, 18, 964, 964, 26); if (T) { for (const [x, y, w, k] of BEDS) hole(g, x, y, w, k, 12); g.fill('evenodd'); } else g.fill();
    const bed = (x, y, w, k, c, z = 0) => { h(z, FLOOR - z); g.fillStyle = c; rr(g, x, y, w, k, 10); g.fill(); };
    BEDS.forEach((b, i) => bed(...b, i < 2 ? L.field : L.pit, i > 3 ? 2 : 0));
    if (rich) { h(39, 3); g.strokeStyle = mix(M.shell, L.wood, .45); g.lineWidth = 5; for (const q of [30]) { rr(g, q, q, 1000 - 2 * q, 1000 - 2 * q, 20); g.stroke(); } }      // two threads of shell let into the frame
    for (let p = 1; p <= 12; p++) {
      const x = colX(p), u = up(p) ? 1 : -1, y0 = up(p) ? EDGE : 1000 - EDGE, y = d => y0 + u * d, [c, e] = p & 1 ? [L.one, L.two] : [L.two, L.one];
      h(FLOOR, 2); poly(g, taper(x, y0, y(TIP - 42), 65, 2), L.line); h(FLOOR, 5); poly(g, taper(x, y(3), y(TIP - 58), 60, 2), c); if (!rich) continue;
      h(FLOOR + 4, 2.4); poly(g, taper(x, y(120), y(TIP - 92), 32.5, 1.5), L.line); h(FLOOR + 4, 4); poly(g, taper(x, y(126), y(TIP - 104), 28.5, 1.5), e); h(FLOOR + 7, 2.5); poly(g, taper(x, y(146), y(TIP - 150), 14, 1), c);
      h(FLOOR, 6); const t = y(TIP - 32); poly(g, [[x, t - 11], [x + 9, t], [x, t + 11], [x - 9, t]], p & 1 ? M.turquoise : M.lapis);
    }
    if (rich) for (const d of [449, 551]) for (let i = 0; i < 9; i++) { h(FLOOR, 4); const x = 620 + i * 40; poly(g, [[x, d - 7], [x + 7, d], [x, d + 7], [x - 7, d]], mix(M.carnelian, L.pit, .35)); }
    const home = live && !yours(s).length === false && s.a.every(p => p <= HOME); for (const who of [1, 2]) for (let k = 0; k < 5; k++) { const [x, y] = seat('off' + who, k); if (home && who === 1) g.glow = .5; h(FLOOR, 3); ring(g, x, y, 31, 3.5, home && who === 1 ? pal.accent : mix(who === 1 ? pal.me : pal.foe, L.pit, .55)); g.glow = 0; }
    const at = seats(s); for (const c of s.o) { const id = name(+c), [x, y, S, z, under] = at[id]; if (!under) continue; const mine = id[0] === 'm'; if (T) { g.at(); this.man(g, mine, pal, x, y, S, FLOOR + 6 + z * TH * S / 1000); } else this.flat(g, mine, pal, x, y, S / 2); }
    if (T) g.at();
  },
  /** One man, with his foot at height z. */
  man(g, mine, pal, x, y, S, z, o) { g.solid('backgammon man', { x, y, s: S, z, color: mine ? pal.me : pal.foe, rim: mine ? (pal.me === M.shell ? M.lapis : M.gold) : pal.foe === M.bitumen ? M.shell : M.bitumen, ...o }); },
  flat(g, mine, pal, x, y, r) { const c = mine ? pal.me : pal.foe, e = mine ? pal.meRim : pal.foeRim; disc(g, x, y, r, e); disc(g, x, y, r * .9, c); if (fine(g, r, 9)) ring(g, x, y, r * .62, r * .1, mix(c, e, .55)); },

  cell(g, s, k, pal, v, now) {
    if (k.id[0] === 'p') { if (g.carve) { const h = 1000 / MAN; g.at(0, (FLOOR + 9) * h); disc(g, 500, 500, 480, mix(k.tint, M.bitumen, .12)); g.top = (FLOOR + 9) * h; } else disc(g, 500, 500, 480, k.tint); return; }
    const mine = k.id[0] === 'm', i = +k.id.slice(1), D = v.drag && v.drag.id === k.id, q = flying(v, k.id, now), h = 1000 / k.s; if (!g.carve) { this.flat(g, mine, pal, 500, 500, 500); return; }
    const lift = D ? 620 : mine && s.sel === i ? 330 * (v.calm ? 1 : easeInOut(clamp((now - (v.sel ?? -1e9)) / 160))) : 0, z = (FLOOR + 6) * h + k.z * TH + lift + (q < 0 ? 0 : v.from === k.id ? 620 * (1 - q) : Math.sin(Math.PI * q) * (k.s === SMALL ? 1500 : 950));      // let go by a hand he comes down, else he makes a leap
    this.man(g, mine, pal, 500, 500, 1000, z); g.top = z + TH - 32; g.brim = z + TH;
    if (mine && !D && q < 0 && (s.sel === i || s.sel < 0 && !v.drag && top(s, 1, s.a[i]) === i && yours(s).some(m => m[0] === s.a[i]) && !rolling(v, now))) { g.at((FLOOR + 5) * h + k.z * TH, 50); g.glow = s.sel === i ? .95 : .6; ring(g, 500, 500, 532, 46, pal.accent); g.glow = 0; g.at(); }
  },
  face(g, s, k, pal, v, now) {
    if (g.carve || k.id[0] === 'p') return; const mine = k.id[0] === 'm', i = +k.id.slice(1); this.flat(g, mine, pal, 500, 500, 500);
    if (mine && (s.sel === i || s.sel < 0 && top(s, 1, s.a[i]) === i && yours(s).some(m => m[0] === s.a[i]))) ring(g, 500, 500, 505, s.sel === i ? 110 : 66, pal.accent);
  },
  over(g, s, pal, v, now) {
    const T = g.carve, L = looks(pal), turn = v.toss !== undefined && !v.calm ? clamp((now - v.toss) / FALL) : 1, xs = dieX(s), mine = s.w === 1, live = !status(s), body = mine ? mix(M.shell, M.jasper, .1) : pal.foe === M.bitumen ? mix(M.carnelian, M.bitumen, .2) : mix(pal.foe, M.bitumen, .18), eye = mine ? M.bitumen : M.shell, idle = !live || s.ph === 'throw' && s.t === 1;
    s.d.forEach((n, i) => {
      const x = xs[i], r = (s.j * (i + 3) * 37 % 100) / 100 - .5, y = MID + r * 14, dead = s.u[i] || idle, c = dead ? mix(body, L.pit, .62) : body, late = clamp(turn * 1.25 - i * .08), e = easeOut(late), far = 1 - e;
      if (!T) { g.save(); g.translate(x + far * 420, y); g.rotate(r * .5 + far * 7); g.fillStyle = mix(c, M.bitumen, .4); const S = DIE * (xs.length > 2 ? .88 : 1); rr(g, -S / 2 - 3, -S / 2 - 3, S + 6, S + 6, 22); g.fill(); g.fillStyle = c; rr(g, -S / 2, -S / 2, S, S, 20); g.fill(); eyes(g, 0, 0, S, n, dead ? mix(eye, c, .5) : eye); g.restore(); return; }
      const kind = n === 3 || n === 4 ? 1 : 0, quarter = CORNER[kind].indexOf(n), roll = far * (7 + i) , tip = quarter * Math.PI / 2 + roll, S = DIE * .86, lowest = (Math.abs(Math.cos(tip)) + Math.abs(Math.sin(tip))) * S / 2 - S * .06 * Math.abs(Math.sin(2 * tip));
      g.solid('backgammon die ' + kind, { x: x + far * 470, y: y + far * (i & 1 ? 26 : -18), s: S, z: FLOOR + lowest + Math.abs(Math.sin(late * Math.PI * 2.5)) * far * 130, color: c, rim: dead ? mix(eye, c, .5) : eye, turn: -Math.PI / 2 - r * .5 + far * (i & 1 ? 1.1 : -.8), tilt: tip });
      if (!dead && turn === 1 && s.t === 1) { g.at(FLOOR, 3); g.glow = .5; g.strokeStyle = pal.accent; g.lineWidth = 4; g.save(); g.translate(x, y); g.rotate(-r * .5); rr(g, -S / 2 - 9, -S / 2 - 9, S + 18, S + 18, 20); g.stroke(); g.restore(); g.glow = 0; g.at(); }
    });
    if (s.back.length && live && s.t === 1) { const [x, y, r] = BACK; if (T) g.at(FLOOR, 22); disc(g, x, y, r, mix(L.wood, M.shell, .12)); if (T) { g.at(FLOOR + 21, 4); g.glow = .35; } again(g, x, y, r, M.shell); g.glow = 0; if (T) g.at(); }
    const f = v.drag ? s.a[+v.drag.id.slice(1)] : s.sel >= 0 ? s.a[s.sel] : -1; if (f < 0 || !live) return;      // where he can come down
    for (const [t, d] of ways(s, f)) {
      if (d.length > 1 && !v.drag) continue; const key = spot(1, t), n = t ? s.a.filter(p => p === t).length : s.a.filter(p => !p).length, [x, y, S, z] = seat(key, n), hit = t && s.b.includes(BAR - t), hot = v.drag && v.drag.to === t;
      if (T) { g.at(hit ? FLOOR + 6 + TH * S / 1000 + 4 : z ? FLOOR + 6 + z * TH * S / 1000 + 3 : FLOOR + 10, 7); g.glow = hot ? 1.5 : .9; } ring(g, x, y, S * (hot ? .5 : .43), S * (hot ? .1 : .07), pal.accent); if (hot || !v.drag) disc(g, x, y, S * .12, pal.accent); g.glow = 0; if (T) g.at();
    }
  },
  live(s, v, now) { if (v.drag && now - v.drag.t > 5000) v.drag = null; return rolling(v, now) || !!v.drag || now - (v.sel ?? -1e9) < 170 && !v.calm; },

  act(s, a, ctx) {
    if (status(s) || this.pending(s) || s.t !== 1 || s.ph !== 'move') return false; const v = ctx.v, l = yours(s), no = say => { ctx.sound('no'); if (say) ctx.say(say); return false; }, choose = i => { s.sel = i; v.sel = ctx.now; ctx.sound('tick'); return true; };
    if (a.type === 'drag') {
      if (a.phase === 'start' || a.phase === 'move' && !v.drag) { const i = a.slot && a.slot[0] === 'm' ? +a.slot.slice(1) : -1; if (i >= 0 && l.some(m => m[0] === s.a[i])) { v.drag = { id: a.slot, x: clamp(a.x, 62, 938), y: clamp(a.y, 62, 938), to: -1, t: ctx.now }; ctx.sound('tick'); return true; } return false; }
      const D = v.drag; if (!D) return false; const i = +D.id.slice(1), all = ways(s, s.a[i]), p = a.y > 416 && a.y < 584 && a.x < 866 ? -1 : near2(a.x, a.y), w = all.find(o => o[0] === p); D.t = ctx.now; D.x = clamp(a.x, 62, 938); D.y = clamp(a.y, 62, 938); const was = D.to; D.to = w ? p : -1; if (a.phase !== 'end') return D.to !== was;
      v.drag = null; v.from = D.id; if (w) walk(s, i, w[1], ctx); else if (Math.hypot(a.x - a.x0, a.y - a.y0) < 64) this.act(s, { type: 'tap', slot: D.id }, ctx); return true;      // a tap whose finger slipped is still a tap
    }
    if (a.type === 'key' ? a.key === 'z' : a.type === 'tap' && a.x != null && a.y > 430 && a.y < 570 && a.x < 606 && (Math.hypot(a.x - BACK[0], a.y - MID) < 48 || s.u[dieX(s).findIndex(x => Math.abs(a.x - x) < 60)])) {
      const b = s.back.pop(); if (!b) return no(); const [i, f, h, k, o] = b; if (h >= 0) s.b[h] = BAR - s.a[i]; s.a[i] = f; s.u[k] = 0; s.o = o; s.sel = -1; ctx.sound('slide'); return true;
    }
    if (a.type !== 'tap') return false; v.from = v.drag = null; const under = a.x == null ? null : Object.entries(seats(s)).find(([, [x, y, S, , hide]]) => !hide && Math.hypot(a.x - x, a.y - y) < S / 2), id = under ? under[0] : a.slot, kind = id && id[0], i = kind === 'm' ? +id.slice(1) : -1; let p = i >= 0 ? s.a[i] : kind === 'f' ? BAR - s.b[+id.slice(1)] : kind === 'p' ? +id.slice(1) : a.x == null ? -1 : near2(a.x, a.y); if (kind === 'f' && !s.b[+id.slice(1)]) p = -1;
    if (s.sel >= 0) {
      const f = s.a[s.sel], w = ways(s, f).find(o => o[0] === p); if (p === f) { walk(s, s.sel, [Math.max(...l.filter(m => m[0] === f).map(m => m[1]))], ctx); return true; }
      if (w) { walk(s, s.sel, w[1], ctx); return true; } if (i < 0 || !l.some(m => m[0] === p)) return choose(-1);
    }
    if (i >= 0 && p) {
      const m = l.filter(o => o[0] === p), to = [...new Set(m.map(o => o[2]))]; if (!m.length) return no(s.a.includes(BAR) && p !== BAR ? 'Your man on the bar has to come in first.' : p <= HOME && s.a.some(q => q > HOME) && left(s).every(d => p - d <= 0) ? 'He can leave the board when all your men are in the row on your side.' : 'He cannot move with these dice.');
      if (to.length > 1) return choose(i); walk(s, i, [Math.min(...m.map(o => o[1]))], ctx); return true;
    }
    if (p < 0) return false; const from = [...new Set(l.filter(o => o[2] === p).map(o => o[0]))]; if (from.length !== 1) return from.length ? no('More than one of your men can go there. Tap the one you mean.') : false;      // a point: the only man who can go there goes
    walk(s, top(s, 1, from[0]), [Math.min(...l.filter(o => o[0] === from[0] && o[2] === p).map(o => o[1]))], ctx); return true;
  },
  pending(s) {
    if (status(s)) return 0; if (s.out) return 230; const quick = certain(s);
    if (s.ph === 'throw') return quick ? 260 : s.t === 1 ? 420 : 520; if (s.ph === 'pass') return s.t === 1 ? 1300 : 1100; return s.t === 1 && !quick ? 0 : used(s) ? (quick ? 260 : 480) : quick ? 620 : 980;
  },
  step(s, ctx) {
    if (s.out) { const mine = s.out[0] === 'm'; banish(s); ctx.sound('drop'); if (mine) ctx.say('Your man is struck, and has to start again from the bar.'); settle(s, ctx); return; }
    if (s.ph === 'pass') return turn(s);
    if (s.ph === 'throw') { if (s.t === 2 && s.skip) { s.skip = 0; turn(s); return; } return toss(s, ctx); }
    const who = s.t; if (!s.plan || !s.plan.length) s.plan = think(s, who, ctx.rng, who === 1 ? 1 : .1 + .9 * s.hard) || []; const f = s.plan.shift(), d = s.plan.shift(), k = s.d.findIndex((e, j) => e === d && !s.u[j]); if (f === undefined || k < 0) return turn(s); go(s, who, top(s, who, f), Math.max(0, f - d), k, ctx);
  },
  status,

  boon(s, id, ctx) {
    if (s.out) banish(s); s.sel = -1; s.back = []; s.plan = null; const k = +id.slice(1); let say;
    const send = (i, t) => { const h = t ? s.b.indexOf(BAR - t) : -1; s.a[i] = t; s.o = s.o.replace(i, '') + i; if (h >= 0) { s.b[h] = BAR; s.o = s.o.replace(h + 5, '') + (h + 5); } return h >= 0; };
    const home = (i, his) => { if (s.a[i] <= HOME) { send(i, 0); return `${his} is off the board.`; } const b = count(s.b); let best = 0, v = -9; for (let t = 1; t <= HOME; t++) if (b[BAR - t] < 2) { const c = chance(...put(count(s.a), b, s.a[i], t)); if (c > v) { v = c; best = t; } } return send(i, best || 0) ? `${his} goes home, and strikes one of theirs on the way.` : best ? `${his} goes home.` : `${his} is off the board.`; };
    const last = () => s.a.indexOf(Math.max(...s.a));
    if (id[0] === 'f') { if (s.b[k] === BAR) { s.skip = 1; say = 'They lose their next throw.'; } else { say = s.b[k] ? 'Their man is struck, and has to start again.' : 'Their man is back on the bar, and has to start again.'; s.b[k] = BAR; s.o = s.o.replace(k + 5, '') + (k + 5); } }
    else if (id[0] === 'm') say = s.a[k] ? home(k, 'Your man') : home(last(), 'Your last man');
    else { const from = Math.min(...s.a.filter(p => p > k)); if (from === Infinity) say = home(last(), 'Your last man'); else { send(top(s, 1, from), k); s.held.push(k); say = 'Your man stands there now, and nobody can strike him.'; } }
    if (!status(s) && s.ph !== 'throw') { if (left(s).length) s.ph = may(s).length ? 'move' : 'pass'; else turn(s); } return say;
  },
  stake(s, id) {
    const k = +id.slice(1); if (id[0] === 'f') return s.b[k] === BAR ? 'they lose their next throw' : s.b[k] ? 'the man around you is struck and starts again' : 'the man around you comes back and has to start again';
    if (id[0] === 'm') return s.a[k] ? (s.a[k] <= HOME ? 'the man around you is off the board' : 'the man around you goes home') : 'your last man goes home, or off the board'; return s.a.some(p => p > k) ? 'your nearest man stands here, and nobody can strike him' : 'your last man goes home, or off the board';
  },
  /** Their man who went off last. */
  wound: s => 'f' + (s.fin ?? s.b.findIndex(p => !p)),
  revive(s, id, ctx) {
    const at = +this.wound(s).slice(1), was = s.a.slice(), old = s.o, mine = (a, b) => 1 - chance(count(b), count(a)); let say = id === 'f' + at ? '' : this.boon(s, id, ctx), back = 'Their last man was never off the board.'; if (status(s) === 'won') { s.a = was; s.o = old; say = ''; }      // home he goes by himself
    const A = count(s.a), rest = [0, 1, 2, 3, 4].filter(i => i !== at); let best = null, off = 1e9;      // he stands where the game is open again; if that is not enough, others of theirs start again as well
    if (pips(A) > 9) for (let set = 0; set < 16 && off > .1; set++) for (let p = BAR; p > 5; p--) { const b = s.b.slice(); b[at] = p; rest.forEach((i, k) => { if (set >> k & 1) b[i] = BAR; }); if (p < BAR && A[BAR - p] || pips(count(b)) < FAR) continue; const e = Math.abs(mine(s.a, b) - .55); if (e < off) { off = e; best = b; } }
    if (off < .16) { const more = best.filter((p, i) => i !== at && p !== s.b[i]).length; if (more) back = `Their last man was never off the board, and ${['', 'one', 'two', 'three', 'four'][more]} more of theirs ${more > 1 ? 'have' : 'has'} to start again.`; s.b = best; }
    else { const m = s.even || deal(ctx.rng, s.hard), a = (m.a || m.slice(0, 5)).slice(), b = (m.b || m.slice(5)).slice(); if (id !== 'f' + at) { const j = a.indexOf(Math.max(...a)), t = [6, 5, 4, 3, 2, 1].find(t => !b.includes(BAR - t)); if (a[j] > HOME && t && mine(a.with(j, t), b) < .8) { a[j] = t; say = 'Your last man goes home.'; } else say = ''; } s.a = a; s.b = b; back = 'Their last man was never off the board. The game goes back to where it was still open.'; }
    Object.assign(s, { t: 1, ph: 'throw', out: 0, back: [], plan: null, sel: -1, skip: 0 }); delete s.fin; return say ? say + ' ' + back : back;
  },
  auto(s) {
    if (this.pending(s) || status(s) || !yours(s).length) return null; const a = count(s.a), b = count(s.b), all = plays(a, b, left(s)).map(p => [chance(p[1], p[2]), p]).sort((x, y) => y[0] - x[0]).slice(0, 4); let best = all[0][1]; if (all.length > 1 && meets(a, b)) { let v = -1; for (const [, p] of all) { const c = deep(p[1], p[2]); if (c > v) { v = c; best = p; } } }
    const [f, d] = best[0], t = Math.max(0, f - d), i = top(s, 1, f), to = new Set(yours(s).filter(m => m[0] === f).map(m => m[2])); if (s.sel >= 0 && s.a[s.sel] !== f) return { type: 'tap', slot: null, x: 620, y: MID };
    const n = t ? top(s, 1, t) : s.a.indexOf(0), h = t ? s.b.indexOf(BAR - t) : -1, slot = n >= 0 ? 'm' + n : h >= 0 ? 'f' + h : t ? 'p' + t : null; if (s.sel >= 0) return slot && t ? { type: 'tap', slot } : { type: 'tap', slot: null, x: TRAYX, y: 780 };
    return { type: 'tap', slot: 'm' + i, ...(slot && to.size > 1 && { to: slot }) };
  },
  sign(g, c) { for (const [x, u] of [[210, 1], [500, 1], [790, 1]]) poly(g, [[x - 118, 70], [x + 118, 70], [x, 560]], c); disc(g, 500, 800, 150, c); disc(g, 180, 800, 110, c); disc(g, 820, 800, 110, c); },
};
/** A rounded hole in the shape that is being drawn. */
function hole(g, x, y, w, h, r) { const q = [[x + r, y + r, Math.PI], [x + w - r, y + r, Math.PI * 1.5], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2]]; q.forEach(([X, Y, a], i) => { for (let k = 0; k <= 3; k++) { const b = a + k / 3 * Math.PI / 2, P = [X + r * Math.cos(b), Y + r * Math.sin(b)]; i || k ? g.lineTo(...P) : g.moveTo(...P); } }); g.closePath(); }
export default game;
/** For the checks and for whoever wants to play it against itself. */
export const inside = { count, plays, chance, deep, steps, meets, pips, WEIGHT };
