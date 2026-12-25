// First capture. Stones on the crossings of seven lines (five on the easiest boards). Whoever first takes the last free point from a stone,
// or from a group that hangs together along the lines, has won. Nobody passes and nobody counts.
// s.b: a number for every crossing, row by row, 0 free, 1 yours, 2 theirs, 3 yours for good (a win inside put it there: it and its group cannot be taken).
// s.by, s.out: who has taken, and which stones. s.last: the crossing of the last stone.
import { M, tray, tile, disc, ring, line, poly, mix, shade, lab, fine, clamp, lerp, easeOut, fade } from '../lib.js';

/* ---------- the board as bits ---------- */
// Eight to a row, the last always empty so that nothing runs over the edge, and four rows to a number. A group grows by shifting.
const bitL = new Int32Array(64), bitH = new Int32Array(64);
function make(n) {
  const N = n * n, near = Array.from({ length: N }, (_, i) => { const r = i / n | 0, c = i % n; return [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => [r + a, c + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => a * n + b); });
  const L = new Int32Array(N), H = new Int32Array(N); let al = 0, ah = 0; for (let i = 0; i < N; i++) { const k = (i / n | 0) * 8 + i % n; if (k < 32) L[i] = 1 << k; else H[i] = 1 << k - 32; al |= L[i]; ah |= H[i]; }
  const at = new Int8Array(64).fill(-1); for (let i = 0; i < N; i++) at[(i / n | 0) * 8 + i % n] = i;
  const S = 920 / n, o = (1000 - S * n) / 2, high = Array.from({ length: N }, (_, i) => ((Math.imul(i + 5, 2654435761) >>> 13) % 97) / 97);
  return { n, N, S, near, L, H, al, ah, at, P: Array.from({ length: N }, (_, i) => [o + (i % n + .5) * S, o + ((i / n | 0) + .5) * S]), high };
}
const BOARD = { 5: make(5), 6: make(6), 7: make(7) };
const count = x => { x -= x >>> 1 & 0x55555555; x = (x & 0x33333333) + (x >>> 2 & 0x33333333); return Math.imul(x + (x >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
const low = (l, h) => (l ? 31 - Math.clz32(l & -l) : 63 - Math.clz32(h & -h));
let gl = 0, gh = 0;                                   // what flood and round found
function flood(l, h, sl, sh) { for (;;) { const a = (l | l << 1 | l >>> 1 | l << 8 | l >>> 8 | h << 24) & sl, b = (h | h << 1 | h >>> 1 | h << 8 | h >>> 8 | l >>> 24) & sh; if (a === l && b === h) break; l = a; h = b; } gl = l; gh = h; }
/** Everything beside these stones, themselves too. */
const wideL = (l, h) => l | l << 1 | l >>> 1 | l << 8 | l >>> 8 | h << 24, wideH = (l, h) => h | h << 1 | h >>> 1 | h << 8 | h >>> 8 | l >>> 24;

/* ---------- reading ahead ---------- */
// Two kinds of search. `hunt` follows one stone in danger after another, where each has only one answer, and goes as deep as that leads.
// `seek` looks at everything near the stones, a few moves deep, and asks `hunt` at its end.
let AL = 0, AH = 0, SL = 0, SH = 0, nodes = 0, limit = 0; const WON = 1000;
/** The groups of one side with one or two free points. least: how few the weakest has. l1: all last free points. two: pairs. */
class View {
  constructor() { this.l = this.h = 0; this.n = 0; this.two = new Int32Array(32); this.worth = 0; this.dead = false; }
  read(sl, sh, el, eh) {
    this.l = this.h = this.n = 0; this.dead = false; let w = 0, l = sl, h = sh;
    while (l || h) {
      const fl = l ? l & -l : 0, fh = l ? 0 : h & -h; flood(fl, fh, sl, sh); l &= ~gl; h &= ~gh; if (gl & SL || gh & SH) { w += 2; continue; }
      const a = wideL(gl, gh) & el, b = wideH(gl, gh) & eh, c = count(a) + count(b), size = count(gl) + count(gh);
      if (!c) this.dead = true; else if (c === 1) { this.l |= a; this.h |= b; } else if (c === 2 && this.n < 15) { this.two[this.n * 2] = a; this.two[this.n++ * 2 + 1] = b; }
      w -= c < 2 ? 9 : c === 2 ? 1.5 + size * .12 : c === 3 ? .62 + size * .05 : c === 4 ? .28 : c === 5 ? .1 : 0;
    }
    this.worth = w; return this;
  }
  get tight() { return this.l !== 0 || this.h !== 0; }
}
const VIEWS = Array.from({ length: 120 }, () => new View());
const single = (l, h) => (l ? !h && !(l & l - 1) : !(h & h - 1));
/** Can the side a, to move, take something of d by leaving it one way out each time? The first move of that, as a place in the bits, or -1. */
function hunt(al, ah, dl, dh, k) {
  nodes++; const el = AL & ~(al | dl), eh = AH & ~(ah | dh), D = VIEWS[k].read(dl, dh, el, eh); if (D.dead) return 0; if (D.tight) return low(D.l, D.h); if (k > 60 || nodes > limit || !D.n) return -1;
  const A = VIEWS[k + 1].read(al, ah, el, eh); if (A.tight && !single(A.l, A.h)) return -1; const ml = A.tight ? A.l : -1, mh = A.tight ? A.h : -1;
  for (let i = 0; i < D.n; i++) for (let l = D.two[i * 2] & ml, h = D.two[i * 2 + 1] & mh; l || h;) {
    const pl = l ? l & -l : 0, ph = l ? 0 : h & -h; l &= ~pl; h &= ~ph; const bl = al | pl, bh = ah | ph, fl = el & ~pl, fh = eh & ~ph;
    const B = VIEWS[k + 2].read(bl, bh, fl, fh); if (B.tight || B.dead) continue;                 // then d takes first
    const E = VIEWS[k + 3].read(dl, dh, fl, fh); if (!single(E.l, E.h)) return low(pl, ph); if (!E.tight) continue;
    if (hunt(bl, bh, dl | E.l, dh | E.h, k + 2) >= 0) return low(pl, ph);
  }
  return -1;
}
/** Room: how many more points are nearer to a than to d. Whoever has room has moves left when the other has none. */
function room(al, ah, dl, dh) {
  let el = AL & ~(al | dl), eh = AH & ~(ah | dh); for (let k = 0; k < 4 && (el || eh); k++) { const a = wideL(al, ah) & el, b = wideH(al, ah) & eh, c = wideL(dl, dh) & el, d = wideH(dl, dh) & eh; al |= a & ~c; ah |= b & ~d; dl |= c & ~a; dh |= d & ~b; el &= ~(a | c); eh &= ~(b | d); }
  return count(al) + count(ah) - count(dl) - count(dh);
}
/** What the board is worth to a, without looking ahead. */
function look(al, ah, dl, dh) { const el = AL & ~(al | dl), eh = AH & ~(ah | dh); return VIEWS[60].read(al, ah, el, eh).worth - VIEWS[61].read(dl, dh, el, eh).worth + room(al, ah, dl, dh) * .16; }
const LIST = Array.from({ length: 60 }, () => []);
/** The points worth looking at for the side a, the best guess first. */
function moves(al, ah, dl, dh, A, D, k, wide) {
  const el = AL & ~(al | dl), eh = AH & ~(ah | dh), nl = wideL(al | dl, ah | dh), nh = wideH(al | dl, ah | dh), out = LIST[k]; let l = nl & el, h = nh & eh; out.length = 0; let tl = 0, th = 0, ul = 0, uh = 0;
  for (let i = 0; i < D.n; i++) { tl |= D.two[i * 2]; th |= D.two[i * 2 + 1]; } for (let i = 0; i < A.n; i++) { ul |= A.two[i * 2]; uh |= A.two[i * 2 + 1]; }
  while (l || h) {
    const pl = l ? l & -l : 0, ph = l ? 0 : h & -h; l &= ~pl; h &= ~ph; const ql = wideL(pl, ph), qh = wideH(pl, ph); flood(pl, ph, al | pl, ah | ph); const free = count(wideL(gl, gh) & el & ~pl) + count(wideH(gl, gh) & eh & ~ph); if (free < 2 && !(gl & SL || gh & SH)) continue;
    out.push([low(pl, ph), (tl & pl || th & ph ? 3 : 0) + (ul & pl || uh & ph ? 2.6 : 0) + Math.min(free, 5) * .5 + (count(ql & dl) + count(qh & dh)) * .8 + (count(ql & el) + count(qh & eh)) * .15]);
  }
  out.sort((x, y) => y[1] - x[1]); if (out.length > wide) out.length = wide; return out;
}
/** What the board is worth to the side a, which is to move. */
function seek(al, ah, dl, dh, wide, d, lo, hi, k) {
  nodes++; const el = AL & ~(al | dl), eh = AH & ~(ah | dh), D = VIEWS[70 + k * 2].read(dl, dh, el, eh); if (D.tight) return WON - k; const A = VIEWS[71 + k * 2].read(al, ah, el, eh);
  if (A.tight) {
    if (!single(A.l, A.h)) return k + 1 - WON; const bl = al | A.l, bh = ah | A.h; flood(A.l, A.h, bl, bh); if (!(gl & SL || gh & SH) && count(wideL(gl, gh) & el & ~A.l) + count(wideH(gl, gh) & eh & ~A.h) < 2) return k + 1 - WON;
    return k > 20 ? 0 : -seek(dl, dh, bl, bh, wide, d, -hi, -lo, k + 1);
  }
  if (D.n && hunt(al, ah, dl, dh, 0) >= 0) return WON - 30 - k;
  if (d >= wide.length || nodes > limit || k > 20) return .4 + A.worth - D.worth + room(al, ah, dl, dh) * .16;
  const l = moves(al, ah, dl, dh, A, D, k, wide[d]); if (!l.length) return -40;          // no move that does not lose a stone
  let top = -1e9; const tw = l.map(x => x[0]); for (const p of tw) { const pl = p < 32 ? 1 << p : 0, ph = p < 32 ? 0 : 1 << p - 32, v = -seek(dl, dh, al | pl, ah | ph, wide, d + 1, -hi, -lo, k + 1); if (v > top) { top = v; if (v > lo) lo = v; if (lo >= hi) break; } }
  return top;
}
const side = p => (p === 2 ? 2 : p ? 1 : 0);
let X = null; const xy = [0, 0, 0, 0];
/** Lay a board out in bits, for `who`: their own stones first. */
function lay(b, n, who) { X = BOARD[n]; AL = X.al; AH = X.ah; SL = SH = 0; let a = 0, c = 0, d = 0, e = 0; for (let i = 0; i < X.N; i++) { const p = b[i]; if (!p) continue; if (side(p) === who) { a |= X.L[i]; c |= X.H[i]; } else { d |= X.L[i]; e |= X.H[i]; } if (p === 3) { SL |= X.L[i]; SH |= X.H[i]; } } nodes = 0; xy[0] = a; xy[1] = c; xy[2] = d; xy[3] = e; return xy; }
/** The best point for `who`, and what it thinks of the rest: [[point, worth]...], the best first. slip(): how wrong it is about each. */
function think(b, n, who, wide, most, slip) {
  const [al, ah, dl, dh] = lay(b, n, who); limit = most; const el = AL & ~(al | dl), eh = AH & ~(ah | dh), D = VIEWS[118].read(dl, dh, el, eh), A = VIEWS[119].read(al, ah, el, eh), at = X.at;
  if (D.tight) return [[at[low(D.l, D.h)], WON]]; if (A.tight) return [[at[low(A.l, A.h)], single(A.l, A.h) ? 0 : 1 - WON]];
  const list = moves(al, ah, dl, dh, A, D, 40, wide[0]).map(m => m[0]), h = hunt(al, ah, dl, dh, 0); if (h >= 0) return [[at[h], WON - 30]]; let top = -1e9; const out = [], per = most / Math.max(1, list.length); let q = 0;
  for (const p of list) { limit = Math.max(nodes, per * q++) + per; const pl = p < 32 ? 1 << p : 0, ph = p < 32 ? 0 : 1 << p - 32, e = slip ? slip() : 0, v = e - seek(dl, dh, al | pl, ah | ph, wide, 1, -1e9, slip ? 1e9 : -top + .01, 1); out.push([at[p], v]); if (v > top) top = v; }
  return out.sort((x, y) => y[1] - x[1]);
}

/* ---------- the rules ---------- */
const at = id => +id.slice(1);
/** The group a stone belongs to, from it outwards, and its free points. sure: one of them is held for good. */
function group(s, i) {
  const near = BOARD[s.n].near, who = side(s.b[i]), all = [i], free = []; let sure = false;
  for (let q = 0; q < all.length; q++) { if (s.b[all[q]] === 3) sure = true; for (const j of near[all[q]]) if (!s.b[j]) { if (!free.includes(j)) free.push(j); } else if (side(s.b[j]) === who && !all.includes(j)) all.push(j); }
  return { all, free, sure };
}
/** What a stone of `who` at i would take. null: it would only choke its own. */
function takes(s, i, who) {
  const was = s.b[i], out = []; s.b[i] = who; for (const j of BOARD[s.n].near[i]) if (s.b[j] && side(s.b[j]) !== who && !out.includes(j)) { const g = group(s, j); if (!g.free.length && !g.sure) out.push(...g.all); }
  const g = group(s, i), bad = !out.length && !g.free.length && !g.sure; s.b[i] = was; return bad ? null : out;
}
const canMove = (s, who) => s.b.some((p, i) => !p && takes(s, i, who));
/** A stone comes to rest at i, and whatever has no free point left is taken: that ends it. */
function put(s, i, p, ctx, wait = 0) {
  const who = side(p), was = s.b[i], out = takes(s, i, who) || []; s.b[i] = p; s.last = i;
  if (ctx) (ctx.v.set ||= {})[i] = { t0: ctx.now + wait, was }; if (!out.length) return false;
  if (ctx) { ctx.v.lift = { t0: ctx.now + wait + DROP + 60, l: out.map(j => [j, s.b[j]]) }; } for (const j of out) s.b[j] = 0; s.by = who; s.out = out; return true;
}

/* ---------- the one on the other side ---------- */
const up = (h, a, b) => clamp((h - a) / (b - a));
/** What it sees at 0, .3, .6 and 1, in hundredths: a stone it can take, one of its own in danger; how often it moves without a thought, how often it reads on to the end; and how wrong it is about a point, in tenths. */
const EYES = { take: [60, 84, 94, 98], save: [95, 95, 97, 99], idle: [45, 20, 9, 2], read: [0, 15, 40, 72], slip: [40, 27, 18, 9] };
const eye = (k, h) => { const l = EYES[k], x = h < .3 ? h / .3 : h < .6 ? 1 + (h - .3) / .3 : 2 + (h - .6) / .4, i = Math.min(2, x | 0); return lerp(l[i], l[i + 1], x - i) / 100; };
function reply(s, rng) {
  const { b, n, hard: h } = s, B = BOARD[n], free = b.map((p, i) => i).filter(i => !b[i] && takes(s, i, 2)), take = free.filter(i => takes(s, i, 2).length), save = [], sees = k => rng.chance(eye(k, h));
  b.forEach((p, i) => { if (p === 2) { const g = group(s, i); if (g.free.length === 1 && !save.includes(g.free[0])) save.push(g.free[0]); } });
  if (take.length && sees('take')) return rng.pick(take); const calm = free.filter(i => !take.includes(i) && !save.includes(i)), idle = () => { const by = calm.filter(i => B.near[i].some(j => b[j])); return rng.pick(by.length ? by : calm.length ? calm : free) ?? -1; };
  if (save.length) { const l = save.filter(i => free.includes(i)); return l.length && sees('save') ? l[0] : idle(); } if (take.length || sees('idle')) return idle();
  const l = think(b, n, 2, [14, 6], sees('read') ? 5000 : 0, () => (rng.f() - .5) * 10 * eye('slip', h)); return l.length ? l[0][0] : idle();
}

/* ---------- dealing ---------- */
const size = h => (h < .15 ? 5 : h < .45 ? 6 : 7);
/** How the board stands for you, who are to move: above nothing, you are ahead. */
function stand(s, wide = [6, 5]) { const [a, b, c, d] = lay(s.b, s.n, 1); limit = 700; return clamp(seek(a, b, c, d, wide, 0, -1e9, 1e9, 0), -20, 20); }
const WANT = h => lerp(-3, 0, clamp(h * 2.5)), fresh = (n, b, hard) => ({ n, b, turn: 1, last: -1, hard: +hard.toFixed(2) });
/** The two stones of each, crossed. Then you see at once what it is about. */
function cross(rng, n) { const b = Array(n * n).fill(0), m = (n >> 1) - 1, r = m + (n % 2 && rng.int(2)), c = m + (n % 2 && rng.int(2)), x = rng.int(2); b[r * n + c + x] = b[(r + 1) * n + c + 1 - x] = 1; b[r * n + c + 1 - x] = b[(r + 1) * n + c + x] = 2; return b; }
/** Nobody is in danger yet. */
const calm = s => s.b.every((p, i) => !p || group(s, i).free.length > 1);

/* ---------- colours ---------- */
const WOOD = mix(M.jasper, M.bitumen, .7), SLATE = mix(M.lapis, M.bitumen, .66), CLAM = mix(M.shell, M.gold, .05), GROWTH = mix(mix(CLAM, M.jasper, .22), M.slate, .16), EMBER = mix(M.carnelian, M.jasper, .5);
/** The slab is cut from one block: its grain runs across all the points, a little different in every row. */
const grain = (i, n) => { const r = i / n | 0, c = i % n; return Math.sin(r * 2.1 + 1.3 * Math.sin(c * .55 + r * .9)) * .5 + Math.sin(r * 5.3 + c * .31) * .5; };
const ground = (pal, i, n) => shade(mix(pal.tint, WOOD, pal.dark ? .5 : .62), .022 * grain(i, n));

/* ---------- motion, kept in v only ---------- */
const DROP = 250, LIFT = 620, NEXT = 95, since = (v, t0, now, T) => (v.calm || t0 === undefined ? 1 : clamp((now - t0) / T));
/** Which stones are in danger, and where their last free point is. Worked out once for every board that is looked at. */
let seen = '', tense = null;
function danger(s) {
  const k = s.n + s.b.join(''); if (k === seen) return tense; seen = k; tense = { all: new Map(), last: new Map() };
  s.b.forEach((p, i) => { if (!p || tense.all.has(i)) return; const g = group(s, i); if (g.sure || g.free.length !== 1) return; for (const j of g.all) tense.all.set(j, side(p)); tense.last.set(g.free[0], tense.last.get(g.free[0]) === 1 ? 1 : side(p)); }); return tense;
}

/* ---------- how it looks ---------- */
const HIGH = .15, STONE = .95;                        // a tile over the tray, and a stone's width, both in widths of a cell
/** Stones never lie quite in the middle, and no two shells were cut alike. */
const lie = (B, i) => { const h = B.high[i], a = h * 40; return [Math.cos(a) * 14, Math.sin(a * 1.7) * 14, h * 6.28]; };
/** The two kinds of stones from above: a dark one with a light on it, and a pale one with the lines of its growth. */
function stone(g, p, x, y, r, turn = 0) {
  const c = p === 2 ? CLAM : SLATE; disc(g, x, y + r * .05, r * 1.02, M.bitumen); disc(g, x, y, r * .97, shade(c, p === 2 ? -.09 : .05)); disc(g, x, y - r * .03, r * .9, c); if (!fine(g, r, 12)) return;
  if (p === 2) for (let k = -3; k < 4; k++) { const q = k * .24, w = Math.sqrt(Math.max(0, .74 - q * q)) * .92, C = Math.cos(turn), S = Math.sin(turn), at = f => { const X = (q + .07 * f * f) * r, Y = w * f * r; return [x + X * C - Y * S, y + X * S + Y * C]; }; line(g, [-1, -.5, 0, .5, 1].map(at), r * .035, shade(c, -.075)); }
  else { g.strokeStyle = shade(c, .2); g.lineWidth = r * .07; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * .66, 3.6, 4.7); g.stroke(); }
}

const game = {
  id: 'go', name: 'First capture', age: 'China, before 300 BC', against: true, cap: .8,
  rule: 'Lay stones in turn, and close in on theirs. Whoever first fills the last free point beside a stone of the other, or a group of them, wins.',
  boonRule: 'Win inside a point and a stone of yours lies there for good, whatever lay there before: it and its group can never be taken.',
  relief: { tile: 60, piece: 60, pieceStep: 20, bevel: 8, few: true },

  init(rng, { hard }) {
    const n = size(hard), want = WANT(hard); let keep = null, miss = 1e9;
    for (let t = 0; t < 6 && miss > .6; t++) {
      const b = cross(rng, n), s = fresh(n, b, hard);
      for (const p of n > 5 ? [1, 2] : [2]) for (let z = 0; z < 20; z++) { const i = rng.int(n * n); if (b[i] || BOARD[n].near[i].some(j => b[j])) continue; b[i] = p; break; }
      const d = Math.abs(stand(s) - want); if (d < miss) { miss = d; keep = s; }
    }
    return keep;
  },
  /** Two of their stones hang together, and one has no free point but through the other: that one is home. */
  near(rng, { hard }) {
    const n = size(hard), B = BOARD[n];
    for (let k = 0; k < 80; k++) {
      const b = Array(n * n).fill(0), s = fresh(n, b, hard), home = rng.int(n * n), prey = rng.pick(B.near[home]); b[home] = b[prey] = 2; for (const j of B.near[prey]) if (j !== home) b[j] = 1;
      if (group(s, home).free.length < 2) continue; let more = b.filter(p => p === 1).length - 2 + rng.int(2);
      for (let z = 0; z < 60 && more > 0; z++) { const i = rng.int(n * n); if (b[i]) continue; b[i] = 2; if (calm(s)) more--; else b[i] = 0; }
      for (let z = 0, own = rng.int(3); z < 40 && own > 0; z++) { const i = rng.int(n * n); if (b[i]) continue; b[i] = 1; if (calm(s)) own--; else b[i] = 0; }
      if (calm(s) && takes(s, home, 1)?.length) return { s, home: 'p' + home };
    }
    const b = Array(25).fill(0); b[0] = b[1] = 2; b[5] = 1; b[13] = 2; b[17] = 1; return { s: fresh(5, b, hard), home: 'p1' };
  },

  live(s, v, now) {
    if (v.set) for (const i in v.set) if (now > v.set[i].t0 + DROP + 60) delete v.set[i];
    if (v.lift && now > v.lift.t0 + v.lift.l.length * NEXT + LIFT + 60) delete v.lift; return !!(v.lift || v.set && Object.keys(v.set).length);
  },

  slots(s, pal) {
    const B = BOARD[s.n]; return s.b.map((p, i) => { const c = ground(pal, i, s.n); return { id: 'p' + i, x: B.P[i][0] - B.S / 2, y: B.P[i][1] - B.S / 2, s: B.S, tint: p === 2 ? mix(c, M.shell, .4) : p ? mix(c, M.lapis, .5) : c, label: p === 3 ? 'your stone that stays' : p === 1 ? 'your stone' : p ? 'their stone' : 'an empty point' }; });
  },

  base(g, s, pal) {
    tray(g, pal); const B = BOARD[s.n], w = B.S * s.n, o = 500 - w / 2, c = mix(pal.tint, WOOD, .6);
    if (g.carve) g.at(0, B.S * HIGH * .8); g.fillStyle = shade(c, -.05); g.beginPath(); g.roundRect(o - 14, o - 14, w + 28, w + 28, 12); g.fill(); g.at?.();
  },

  cell(g, s, slot, pal) { g.fillStyle = slot.tint; if (g.carve) g.at(0, HIGH * 1000); g.fillRect(0, 0, 1000, 1000); if (g.carve) { g.at(); g.top = HIGH * 1000; } },

  face(g, s, slot, pal, v, now) {
    const B = BOARD[s.n], n = s.n, i = at(slot.id), p = s.b[i], r = i / n | 0, c = i % n, z = HIGH * 1000, D = danger(s), warn = D.all.get(i), h = s.hard;
    // the lines run through the middle of every point, and end at the last ones
    const ink = mix(M.shell, slot.tint, .22), w = 34, e = v.set && v.set[i], t = e ? since(v, e.t0, now, DROP) : 1; if (g.carve) g.at(z + 1, 7); g.fillStyle = ink;
    const x0 = c ? 0 : 500 - w / 2, x1 = c < n - 1 ? 1000 : 500 + w / 2, y0 = r ? 0 : 500 - w / 2, y1 = r < n - 1 ? 1000 : 500 + w / 2; g.fillRect(x0, 500 - w / 2, x1 - x0, w); g.fillRect(500 - w / 2, y0, w, y1 - y0);
    const star = n === 7 ? r % 4 === 1 && c % 4 === 1 || r === 3 && c === 3 : n === 5 && r === 2 && c === 2; if (star && fine(g, 130, 5)) { if (g.carve) g.at(z + 2, 9); disc(g, 500, 500, 62, ink); }
    if (!p) {
      const last = D.last.get(i), a = clamp(1 - h * 2.1); if (last && a > .03 && !s.by) { if (g.carve) { g.at(z + 4, 12); g.glow = .5 + 1.4 * a; } fade(g, a, () => ring(g, 500, 500, 200, 46, last === 1 ? EMBER : pal.accent)); g.glow = 0; }
      if (s.out && s.out.includes(i)) { if (g.carve) { g.at(z + 4, 12); g.glow = 1.2; } ring(g, 500, 500, 330, 34, s.by === 1 ? pal.accent : EMBER); g.glow = 0; } g.at?.(); return;
    }
    const [dx, dy, turn] = lie(B, i), X = 500 + dx, Y = 500 + dy;
    if (warn && !s.by) { if (g.carve) { g.at(z + 3, 16); g.glow = lerp(2.2, 1, h); } ring(g, X, Y, 494, 40, warn === 1 ? EMBER : pal.accent); g.glow = 0; }
    if (!g.carve) { stone(g, p, X, Y, 455, turn); if (p === 3) ring(g, X, Y, 440, 46, M.gold); if (i === s.last && !s.by) disc(g, X, Y, 70, p === 2 ? EMBER : pal.accent); return; }
    // it comes down a little beside its place, and slides home
    const f = t < .55 ? 1 - (t / .55) ** 2 : 0, q = 1 - easeOut(clamp((t - .3) / .7)), a = turn * 3, was = e && e.was === 2 && t < .4;
    g.solid(p === 2 || was ? 'go clam' : 'go slate', { x: X + Math.cos(a) * 190 * q, y: Y + Math.sin(a) * 190 * q, s: STONE * 1000, z: z + 9 + f * 1500, turn, tilt: f * .25, color: p === 2 || was ? CLAM : SLATE, rim: p === 2 || was ? GROWTH : shade(SLATE, .1), glow: warn && !s.by ? .12 : 0 });
    if (p === 3) g.solid('go band', { x: X, y: Y, s: STONE * 1000, z: z + 9 + f * 1500, color: M.gold, glow: .15 });
    if (i === s.last && p === 2 && !s.by && t >= 1) { g.at(z + 9 + 390, 14); g.glow = 1; disc(g, X, Y, 62, EMBER); g.glow = 0; } g.at(); g.top = z + 420;
  },
  /** What has been taken lifts off, one after another, and goes to the side of whoever took it. */
  over(g, s, pal, v, now) {
    if (!v.lift || v.calm) return; const B = BOARD[s.n], k = B.S / 1000;
    v.lift.l.forEach(([i, p], j) => {
      const t = clamp((now - v.lift.t0 - j * NEXT) / LIFT); if (t >= 1) return; const [dx, dy, turn] = lie(B, i), u = t * t, x = lerp(B.P[i][0] + dx * k, 500, u * .4), y = lerp(B.P[i][1] + dy * k, s.by === 1 ? 960 : 40, u), m = STONE * B.S * (1 - ss2(t));
      if (g.carve) g.solid(p === 2 ? 'go clam' : 'go slate', { x, y, s: m, z: B.S * HIGH + 1 + B.S * 1.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), turn: turn + t * 2, tilt: t * .7 * (s.by === 1 ? -1 : 1), color: p === 2 ? CLAM : SLATE, rim: p === 2 ? GROWTH : shade(SLATE, .1), glow: t * .5 }); else if (m > 8) stone(g, p, x, y, m / 2, turn);
    });
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || s.turn !== 1 || s.by) return false; const B = BOARD[s.n];
    let i = a.slot ? at(a.slot) : -1; if (i < 0) { let d = B.S * .7; B.P.forEach(([x, y], j) => { const q = Math.hypot(x - a.x, y - a.y); if (q < d) { d = q; i = j; } }); } if (!(i >= 0 && i < B.N)) return false;
    if (s.b[i]) { ctx.sound('no'); ctx.say(s.b[i] === 2 ? 'Their stone lies there. Win inside it to make it yours.' : 'Your stone lies there already.'); return false; }
    if (!takes(s, i, 1)) { ctx.sound('no'); ctx.say('Your stone would have no free point there, and takes nothing. Try another point.'); return false; }
    const end = put(s, i, 1, ctx); ctx.sound('place'); if (end) ctx.sound('clear'); else { s.turn = 2; if (!canMove(s, 2)) { s.by = 1; s.out = []; } } return true;
  },
  pending: s => (s.turn === 2 && !s.by ? 620 : 0),
  step(s, ctx) { const i = reply(s, ctx.rng); s.turn = 1; if (i < 0) { s.by = 1; s.out = []; return; } put(s, i, 2, ctx); ctx.sound('reply'); if (!s.by && !canMove(s, 1)) { s.by = 2; s.out = []; } },
  status: s => (s.by === 1 ? 'won' : s.by === 2 ? 'lost' : null),

  boon(s, id, ctx) {
    let i = at(id); const was = s.b[i]; let say = was === 2 ? 'Their stone is yours now, and stays yours' : was ? 'Your stone and its group can never be taken' : 'Your stone lies there for good';
    if (was === 3) { const j = gift(s, i); if (j < 0) return 'All that can be yours is yours already.'; i = j; say = 'A second stone of yours lies beside it for good'; }
    const n = put(s, i, 3, ctx) ? s.out.length : 0; if (n) say += n > 1 ? `, and ${NUM[n] || 'many'} of theirs have no free point left` : ', and one of theirs has no free point left'; return say + '.';
  },
  stake(s, id) { const p = s.b[at(id)]; return p === 2 ? 'the stone around you is yours and stays yours' : p === 3 ? 'your stone gets a second one beside it, for good' : p ? 'the stone around you can never be taken, nor its group' : 'your stone lies on this point for good'; },
  wound: s => 'p' + Math.max(0, s.last),
  revive(s, id, ctx) {
    const w = s.last, i = at(id), out = s.out || []; for (const j of out) s.b[j] = 1; delete s.by; delete s.out; delete ctx.v.lift; if (w >= 0) s.b[w] = 0; s.turn = 1; s.last = -1;
    if (i !== w || !s.b[i]) { s.b[i] = 3; (ctx.v.set ||= {})[i] = { t0: ctx.now, was: 0 }; }
    const say = i === w ? 'The stone that took the last free point is yours, and yours are back' : 'Your stone stays there, theirs that took the last free point is gone, and yours are back';
    // a rescue is not a win: what would be taken now goes home, and more of theirs or yours, until it is a fight again
    const off = new Set(), weak = who => { for (let j = 0; j < s.b.length; j++) if (side(s.b[j]) === who && s.b[j] !== 3) { const g = group(s, j); if (!g.sure && g.free.length < 2) return g.all; } return null; };
    for (let l; (l = weak(2)) || (l = weak(1));) { const j = l.find(j => j !== i); s.b[j] = 0; off.add(j); }
    const far = () => Math.abs(stand(s) - 1); let now = far(); for (let k = 0; k < 6 && now > 2; k++) { let pick = -1, least = now - .1; for (let j = 0; j < s.b.length; j++) if (s.b[j] && j !== i) { const p = s.b[j]; s.b[j] = 0; const d = far(); s.b[j] = p; if (d < least) { least = d; pick = j; } } if (pick < 0) break; s.b[pick] = 0; off.add(pick); now = least; }
    return say + (off.size ? `. ${off.size === 1 ? 'One other stone goes' : `${(NUM[off.size] || 'many').replace(/^./, c => c.toUpperCase())} other stones go`} home, and it is a fight again.` : '.');
  },
  auto(s) { if (s.turn !== 1 || s.by) return null; const l = think(s.b, s.n, 1, [12, 6], 3000); const i = l.length && takes(s, l[0][0], 1) ? l[0][0] : s.b.findIndex((p, i) => !p && takes(s, i, 1)); return i < 0 ? null : { type: 'tap', slot: 'p' + i }; },
  sign(g, c, gap) { g.fillStyle = c; for (const q of [300, 700]) { g.fillRect(60, q - 26, 880, 52); g.fillRect(q - 26, 60, 52, 880); } disc(g, 300, 300, 215, gap); disc(g, 300, 300, 180, c); disc(g, 700, 700, 215, gap); disc(g, 700, 700, 180, c); disc(g, 700, 700, 120, gap); },
};
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], ss2 = t => clamp((t - .45) / .55) ** 2;
/** The free point beside i, or anywhere, that is best to have. */
function gift(s, i) { const l = s.b.map((_, j) => j).filter(j => !s.b[j]), by = l.filter(j => BOARD[s.n].near[i].includes(j)); let to = -1, top = -1e9; for (const j of by.length ? by : l) { s.b[j] = 3; const v = -stand2(s); s.b[j] = 0; if (v > top) { top = v; to = j; } } return to; }
/** The same, with them to move. */
function stand2(s) { const [a, b, c, d] = lay(s.b, s.n, 2); limit = 300; return seek(a, b, c, d, [5], 0, -1e9, 1e9, 0); }
export default game;
