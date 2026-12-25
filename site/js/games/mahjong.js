// Mahjong, the solitaire: a stepped pyramid of bone tiles, taken down two alike at a time.
// A tile keeps its number and its sign for life; what changes is where it lies.
import { M, Rng, tray, disc, ring, line, poly, rr, rosette, mix, shade, fine, fade, clamp, lerp, easeOut } from '../lib.js';
import { place, raised, settle } from '../stage/place.js';

/* ---------- the stones ----------
   s.w, s.h   the field in cells
   s.g        the sign of each tile, one letter each
   s.p        the place of each tile: cell * 8 + layer
   s.off      the tiles that are gone, in the order they went, two by two
   s.sel      the tile in your hand, or -1
   s.hit      1 while two tiles are on their way to each other */

// how many tiles lie on each cell. No tile is more than one layer lower than the one in front of it, or it could not be read.
const SHAPES = [
  ['1221/1221/1111', '1111/2222/1111', '1121/2222/1211'],                                       // 16
  ['11211/12221/11211', '11211/12321/11111'],                                                   // 20
  ['01210/12321/12321/01210', '11211/12321/11211/01110', '12221/12321/12221/01110'],             // 24 to 28
  ['11211/12321/12321/11211', '012210/123321/112211/011110', '122221/122221/111111/011110'],     // 30
  ['112211/123321/123321/112211', '122221/123321/122221/011110', '222222/222222/122221/011110'], // 36 to 40
  ['122221/123321/134431/122221', '111111/122221/233332/122221/111111', '012210/123321/134431/123321/001100'],   // 48
];
const LETTERS = 'drfmsehbozwkp';                                // the signs, see below
const LAYER = 6;                                                // seen from above, each layer lies this much further to the upper left
const field = s => { const P = Math.min(900 / s.w, 846 / s.h, 190); return { P, T: P - 3 * LAYER - 3, ox: 500 - s.w * P / 2, oy: 524 + Math.min(24, (846 - s.h * P) / 4) - s.h * P / 2 }; };      // a little low, because the pyramid rises towards the back
const cellOf = p => p >> 3, layerOf = p => p & 7;

/** The tiles on every cell, from the bottom up. Cells where nothing ever lay have no entry. */
function piles(s) {
  const out = [], gone = new Set(s.off);
  s.p.forEach((p, i) => { const c = cellOf(p); out[c] ||= []; if (!gone.has(i)) out[c][layerOf(p)] = i; });
  return out;
}
/** Nothing on it, and nothing beside it on the left or on the right. up: the piles, or how high they are. */
const height = (up, c) => { const u = up[c]; return u === undefined ? 0 : typeof u === 'number' ? u : u.length; };
const opens = (up, w, c) => { const h = height(up, c); return h > 0 && (c % w === 0 || height(up, c - 1) < h || c % w === w - 1 || height(up, c + 1) < h); };
const freeTiles = (s, up) => { const out = []; up.forEach((u, c) => { if (opens(up, s.w, c)) out.push(u[u.length - 1]); }); return out; };
const left = s => s.p.length - s.off.length;
const tops = up => up.filter(u => u.length).map(u => u[u.length - 1]);

/* ---------- can it be done? ---------- */
/** Takes every pair that could ever go if the rest were kind. What is left then can never go: how high it lies on each cell, or null if there is nothing. */
function locked(s, up) {
  const h = up.map(u => u.length), count = {}, went = {}; let rest = left(s);
  for (let more = true; more;) {
    more = false; const f = {}; h.forEach((k, c) => { if (opens(h, s.w, c)) (f[s.g[up[c][k - 1]]] ||= []).push(c); });
    for (const g in f) if (f[g].length + (went[g] || 0) > 1) for (const c of f[g]) { h[c]--; rest--; went[g] = (went[g] || 0) + 1; more = true; }
  }
  return rest ? h : null;
}
/** A way to clear the board, as the cells to take from, two by two. null: there is none. undefined: not found in `most` steps. rng: a little chance in the order things are tried. */
function solve(s, up, most, rng) {
  if (locked(s, up)) return null;
  const h = up.map(u => u.length), w = s.w, dead = new Set(), cells = h.map((_, c) => c).filter(c => h[c] !== undefined && up[c]), n = {}, trail = []; let steps = 0, out = false;
  for (const c of cells) for (const i of up[c]) n[s.g[i]] = (n[s.g[i]] || 0) + 1;
  const top = c => s.g[up[c][h[c] - 1]];
  const go = rest => {
    if (!rest) return true; if (++steps > most) { out = true; return false; }
    const f = {}; for (const c of cells) if (opens(h, w, c)) (f[top(c)] ||= []).push(c);
    const pairs = [];
    for (const g in f) {
      const l = f[g]; if (l.length < 2) continue;
      if (l.length === n[g]) {                                 // all there are lie open: taking them can do no harm
        for (const c of l) h[c]--; n[g] = 0; if (go(rest - l.length)) { for (let i = l.length; i; i -= 2) trail.push([l[i - 2], l[i - 1]]); return true; } for (const c of l) h[c]++; n[g] = l.length; return false;
      }
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) pairs.push([l[a], l[b], worth(h, w, l[a]) + worth(h, w, l[b]) + (rng ? rng.f() * 7 : 0), g]);
    }
    if (!pairs.length) return false;
    const key = String.fromCharCode(...cells.map(c => 48 + h[c])); if (dead.has(key)) return false;
    pairs.sort((a, b) => b[2] - a[2]);
    for (const [a, b, , g] of pairs) {
      h[a]--; h[b]--; n[g] -= 2; if (go(rest - 2)) { trail.push([a, b]); return true; } h[a]++; h[b]++; n[g] += 2; if (out) return false;
    }
    dead.add(key); return false;
  };
  if (go(left(s))) return trail.reverse();
  return out ? undefined : null;
}
/** What it opens to take the top tile from cell c: tall piles and long rows first. */
const worth = (h, w, c) => { const k = h[c], x = c % w; let v = k * 3; if (k > 1) v += 1; if (x && height(h, c - 1) >= k) v += 2; if (x < w - 1 && height(h, c + 1) >= k) v += 2; return v; };
const STEPS = 260, known = new Map();
/** The next good pair, remembered: null when it cannot be done any more, undefined when nobody can tell. */
function way(s, more) {
  const keyOf = s => s.g + s.p.join() + '/' + s.off.slice().sort().join(), key = keyOf(s), up = piles(s); let r = known.get(key);
  if (!r) { if (known.size > 160) known.clear(); const path = solve(s, up, STEPS); known.set(key, r = { way: path && path[0].map(c => up[c].at(-1)) }); }
  if (more && r.way === undefined && !r.tried) {                // for a hint it is worth another dozen tries, each a little different, and the answer is kept to its end
    r.tried = true; let path; for (let k = 0; k < 12 && !path; k++) path = solve(s, up, STEPS, new Rng(key + k));
    if (path) { const t = JSON.parse(JSON.stringify(s)); for (const q of path) { const u = piles(t), pair = q.map(c => u[c].at(-1)), k = keyOf(t); if (k === key) r.way = pair; else known.set(k, { way: pair }); take(t, ...pair); } }
  }
  return r.way;
}

/* ---------- laying the tiles ---------- */
/** An order in which these piles can be taken down, two at a time, as places. keep: places that have to stay. */
function order(rng, w, h0, keep = []) {
  for (let t = 0; t < 60; t++) {
    const h = h0.slice(), out = []; let rest = h.reduce((a, b) => a + (b || 0), 0) - keep.length;
    const may = c => opens(h, w, c) && !keep.includes(c * 8 + h[c] - 1);
    while (rest) {
      const f = h.map((_, c) => c).filter(may); if (f.length < 2) break;
      const a = pull(rng, f, h), b = pull(rng, f, h); out.push([a * 8 + --h[a], b * 8 + --h[b]]); rest -= 2;
    }
    if (!rest) return out;
  }
  return null;
}
/** One of these cells, more often a high one, so that no single pile is left at the end. */
function pull(rng, f, h) { let x = rng.f() * f.reduce((a, c) => a + h[c] ** 2, 0), i = 0; while (i < f.length - 1 && (x -= h[f[i]] ** 2) > 0) i++; return f.splice(i, 1)[0]; }
/** How often a hand that takes any pair it sees gets stuck, in n tries. */
function risk(s, rng, n) {
  const up = piles(s), W = s.w + 2, at = [], full = new Int8Array(W * s.h), sign = new Int8Array(W * s.h * 8), all = left(s), open = [], pairs = []; let lost = 0;
  up.forEach((u, c) => { const q = (c / s.w | 0) * W + c % s.w + 1; at.push(q); full[q] = u.length; u.forEach((i, l) => { sign[q * 8 + l] = LETTERS.indexOf(s.g[i]); }); });      // with an empty cell at both ends of each row
  for (let t = 0; t < n; t++) {
    const h = full.slice(); let rest = all;
    while (rest) {
      let m = 0, k = 0; for (const q of at) { const x = h[q]; if (x && (h[q - 1] < x || h[q + 1] < x)) { const g = sign[q * 8 + x - 1]; for (let i = 0; i < m; i += 2) if (open[i] === g) { pairs[k++] = open[i + 1]; pairs[k++] = q; } open[m++] = g; open[m++] = q; } }
      if (!k) { lost++; break; } const i = rng.int(k / 2) * 2; h[pairs[i]]--; h[pairs[i + 1]]--; rest -= 2;
    }
  }
  return lost / n;
}
/** Of a few deals the one that is about as unforgiving as it should be. */
function best(rng, hard) { const want = hard < .12 ? 0 : lerp(.12, .97, hard); let s = null, off = 9; for (let k = 0; k < 9 && off > .07; k++) { const t = deal(rng, hard); if (!t) continue; const d = Math.abs(risk(t, rng, 8) - want); if (d < off) { off = d; s = t; } } return s; }
function deal(rng, hard, lock) {
  const n = hard < .12 ? 0 : hard < .25 ? 1 : hard < .45 ? 2 : hard < .65 ? 3 : hard < .85 ? 4 : 5, rows = rng.pick(lock ? SHAPES[n].filter(x => /(^|\/)1[1-4]{3,}/.test(x)) : SHAPES[n]).split('/'), w = rows[0].length;
  const h = []; rows.join('').split('').forEach((k, c) => { if (+k) h[c] = +k; });
  // two pairs of one sign are what makes it a game: there is a wrong way to take them
  const s = { w, h: rows.length, g: '', p: [], off: [], sel: -1, hit: 0 }, signs = rng.shuffle([...LETTERS]);
  const row = lock && rng.shuffle(rows.map((_, y) => y).filter(y => /^1[1-4]{3}/.test(rows[y])))[0] * w, keep = lock ? [0, 1, 2, 3].map(x => (row + x) * 8) : [], pairs = order(rng, w, h, keep); if (!pairs) return null;
  const kinds = Math.max(Math.ceil(pairs.length / 2), Math.min(LETTERS.length - (lock ? 2 : 0), Math.round(pairs.length * lerp(.76, .5, hard)))), bag = rng.shuffle(pairs.map((_, i) => signs[i % kinds]));
  const put = rng.shuffle([...pairs.map((q, i) => [q, bag[i]]), ...(lock ? [[[keep[0], keep[2]], signs[11]], [[keep[1], keep[3]], signs[12]]] : [])].flatMap(([q, g]) => q.map(p => [p, g])));
  for (const [p, g] of put) { s.p.push(p); s.g += g; }
  return lock ? { s, key: 't' + s.p.indexOf(keep[0]) } : s;
}
/** What is left is shuffled over the places it lies on, so that it can be done, after as many of the last pairs as it takes have come back. */
function again(s, rng, atLeast) {
  let back = 0; const up = piles(s), h = up.map(u => u.length);
  while (left(s) < atLeast && s.off.length) { for (const i of s.off.splice(-2)) { const c = cellOf(s.p[i]); s.p[i] = c * 8 + h[c]++; back++; } }
  const gone = new Set(s.off), by = {}; s.p.forEach((_, i) => { if (!gone.has(i)) (by[s.g[i]] ||= []).push(i); });
  const twos = rng.shuffle(Object.values(by).flatMap(l => { rng.shuffle(l); return l.map((_, k) => k).filter(k => !(k & 1)).map(k => [l[k], l[k + 1]]); }));
  let o = order(rng, s.w, h);
  if (!o) { flatten(s, h, rng); o = order(rng, s.w, h); }
  if (o) o.forEach(([a, b], k) => { s.p[twos[k][0]] = a; s.p[twos[k][1]] = b; });
  s.sel = -1; s.hit = 0; return back;
}
/** One pile stands alone: spread it, or nobody could ever take it. */
function flatten(s, h) { for (let k = 0; k < 60; k++) { let a = -1, b = -1; h.forEach((x, c) => { if (a < 0 || x > h[a]) a = c; if (b < 0 || x < h[b]) b = c; }); if (h[a] - h[b] < 2) return; h[a]--; h[b]++; } }

/* ---------- moves ---------- */
/** Two tiles go, wherever they lie. What lay on them comes down. */
function take(s, a, b, v, now, struck) {
  const from = [a, b].map(i => s.p[i]), was = freeTiles(s, piles(s)), fell = {};
  for (const i of [a, b]) { const c = cellOf(s.p[i]), l = layerOf(s.p[i]), gone = new Set(s.off); s.p.forEach((p, j) => { if (j !== i && !gone.has(j) && cellOf(p) === c && layerOf(p) > l) { s.p[j]--; fell[j] = (fell[j] || 0) + 1; } }); s.off.push(i); }
  s.sel = -1; s.hit = struck ? 1 : 0;
  if (v) { const k = s.off.length / 2 - 1, r = bead(s, k); v.took = { a, b, from, t0: now }; v.was = new Set(was); v.fell = fell; v.exitTo = { ['t' + a]: { x: r.x - 8, y: r.y - 8, s: 16 }, ['t' + b]: { x: r.x - 8, y: r.y - 8, s: 16 } }; }
}
/** The best twin for tile i: one that leaves a board that can be done, and of those the deepest. */
function twin(s, i) {
  const gone = new Set(s.off), up = piles(s); let best = -1, most = -1e9;
  s.p.forEach((p, j) => {
    if (j === i || gone.has(j) || s.g[j] !== s.g[i]) return;
    const t = JSON.parse(JSON.stringify(s)); take(t, i, j); const c = cellOf(p), deep = up[c].length - 1 - layerOf(p), v = (left(t) && way(t) === null ? -100 : 0) + deep * 2 + (opens(up, s.w, c) ? 0 : 1);
    if (v > most) { most = v; best = j; }
  });
  return best;
}
/** The tile that lies most in the way: over or beside the twins of tiles that are free. */
function culprit(s) {
  const up = piles(s), free = freeTiles(s, up), gone = new Set(s.off), n = {}; let best = -1;
  for (const i of free) s.p.forEach((p, j) => {
    if (j === i || gone.has(j) || s.g[j] !== s.g[i] || free.includes(j)) return;
    const c = cellOf(p), l = layerOf(p), t = up[c][up[c].length - 1], hit = t !== j ? [t] : [c - 1, c + 1].filter(q => height(up, q) > l).map(q => up[q][up[q].length - 1]);
    for (const q of hit) n[q] = (n[q] || 0) + (t !== j ? 3 : 1);
  });
  for (const q in n) if (best < 0 || n[q] > n[best] || (n[q] === n[best] && +q < best)) best = +q;
  return best < 0 ? tops(up)[0] ?? -1 : best;
}

/* ---------- the signs ---------- */
const NAME = { d: 'five dots', r: 'three reeds', f: 'a flower', m: 'the moon', s: 'a star', e: 'an eye', h: 'a fish', b: 'a bird', o: 'a bull', z: 'a tower', w: 'water', k: 'a wheel', p: 'a palm' };
const THE = { d: 'The five dots', r: 'The three reeds', f: 'The flower', m: 'The moon', s: 'The star', e: 'The eye', h: 'The fish', b: 'The bird', o: 'The bull', z: 'The tower', w: 'The water', k: 'The wheel', p: 'The palm' };
const DYE = { d: M.carnelian, r: M.malachite, f: M.amethyst, m: M.lapis, s: M.jasper, e: M.lapis, h: M.turquoise, b: M.slate, o: M.carnelian, z: M.rose, w: M.turquoise, k: M.lapis, p: M.malachite };
const TAU = Math.PI * 2, polar = (r, a, x = 500, y = 500) => [x + r * Math.cos(a), y + r * Math.sin(a)];
const almond = (g, x, y, w, h, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 2 * h, x + w, y); g.quadraticCurveTo(x, y + 2 * h, x - w, y); g.closePath(); g.fill(); };
/** c turns a mineral into what it looks like on this tile, bone is the ground, more: is there room for small things. */
const DRAW = {
  d(g, c, bone, more) { for (const [x, y] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) { const p = [500 + x * 222, 500 + y * 222], k = x ? M.carnelian : M.lapis; disc(g, ...p, 116, c(k)); if (more) disc(g, ...p, 46, bone); } },
  r(g, c, bone, more) { for (const x of [-1, 0, 1]) { const X = 500 + x * 218, k = x ? M.malachite : M.carnelian; line(g, [[X, 240], [X, 760]], 138, c(k)); if (more) for (const y of [400, 600]) line(g, [[X - 56, y], [X + 56, y]], 30, bone, 'butt'); } },
  f(g, c, bone) { rosette(g, 500, 500, 350, c(M.amethyst), bone); },
  m(g, c) {
    g.fillStyle = c(M.lapis); g.beginPath(); for (let i = 0; i <= 26; i++) { const q = polar(330, .82 + i / 26 * (TAU - 1.64), 520); i ? g.lineTo(...q) : g.moveTo(...q); } const [x, y] = polar(330, .82, 520), r = 262, a = Math.asin((y - 500) / r), X = x - r * Math.cos(a); for (let i = 1; i < 26; i++) g.lineTo(...polar(r, -a - i / 26 * (TAU - 2 * a), X)); g.closePath(); g.fill();
    disc(g, 655, 500, 62, c(M.jasper));
  },
  s(g, c, bone, more) { poly(g, Array.from({ length: 16 }, (_, i) => polar(i & 1 ? 165 : 375, i * TAU / 16 - TAU / 4)), c(M.jasper)); if (more) { disc(g, 500, 500, 104, c(M.bitumen)); disc(g, 500, 500, 58, bone); } },
  e(g, c, bone) { line(g, [[190, 330], [330, 235], [520, 205], [720, 250], [830, 330]], 70, c(M.bitumen)); almond(g, 500, 560, 365, 215, c(M.bitumen)); almond(g, 500, 560, 285, 160, bone); disc(g, 500, 560, 134, c(M.lapis)); disc(g, 500, 560, 62, c(M.bitumen)); },
  h(g, c, bone, more) { poly(g, [[640, 500], [860, 300], [815, 500], [860, 700]], c(M.lapis)); poly(g, [[400, 330], [560, 215], [600, 380]], c(M.lapis)); almond(g, 430, 500, 300, 185, c(M.turquoise)); if (more) { disc(g, 268, 480, 40, c(M.bitumen)); for (const x of [390, 500]) { g.strokeStyle = bone; g.lineWidth = 32; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 20, 402); g.quadraticCurveTo(x + 55, 500, x - 20, 598); g.stroke(); } } },
  b(g, c, bone, more) {
    for (const x of [450, 540]) line(g, [[x, 640], [x, 800], [x - 60, 800]], 40, c(M.jasper)); poly(g, [[285, 235], [120, 300], [290, 330]], c(M.jasper));
    g.fillStyle = c(M.slate); g.beginPath(); g.moveTo(385, 190); g.bezierCurveTo(500, 190, 470, 380, 560, 400); g.bezierCurveTo(700, 420, 800, 420, 895, 330); g.bezierCurveTo(890, 580, 740, 715, 530, 705); g.bezierCurveTo(330, 700, 290, 520, 320, 420); g.bezierCurveTo(200, 340, 260, 190, 385, 190); g.closePath(); g.fill();
    if (more) disc(g, 352, 285, 30, bone); g.fillStyle = c(M.turquoise); g.beginPath(); g.moveTo(430, 490); g.quadraticCurveTo(620, 470, 745, 480); g.quadraticCurveTo(640, 640, 520, 610); g.quadraticCurveTo(430, 580, 430, 490); g.closePath(); g.fill();
  },
  o(g, c, bone, more) {
    g.fillStyle = c(M.bitumen); g.beginPath(); g.moveTo(420, 400); g.bezierCurveTo(250, 420, 110, 330, 160, 140); g.bezierCurveTo(200, 300, 330, 290, 500, 290); g.bezierCurveTo(670, 290, 800, 300, 840, 140); g.bezierCurveTo(890, 330, 750, 420, 580, 400); g.closePath(); g.fill();
    for (const k of [-1, 1]) poly(g, [[500 + k * 150, 400], [500 + k * 330, 430], [500 + k * 170, 500]], c(M.carnelian)); poly(g, [[320, 350], [680, 350], [640, 590], [585, 820], [415, 820], [360, 590]], c(M.carnelian)); if (more) { for (const k of [-1, 1]) disc(g, 500 + k * 92, 500, 36, bone); } line(g, [[440, 745], [560, 745]], 58, c(M.bitumen));
  },
  z(g, c, bone, more) { [[345, 640], [255, 480], [165, 320]].forEach(([w, y], i) => { g.fillStyle = c(i & 1 ? mix(M.rose, M.bitumen, .3) : M.rose); rr(g, 500 - w, y, 2 * w, 176, 14); g.fill(); }); g.fillStyle = c(M.lapis); rr(g, 415, 180, 170, 150, 12); g.fill(); if (more) { g.fillStyle = c(M.bitumen); rr(g, 448, 520, 104, 296, 8); g.fill(); } },
  w(g, c) { [290, 500, 710].forEach((y, i) => line(g, Array.from({ length: 7 }, (_, k) => [170 + k * 110, y + (k & 1 ? -66 : 66)]), 88, c(i === 1 ? M.lapis : M.turquoise))); },
  k(g, c, bone) { ring(g, 500, 500, 300, 100, c(M.lapis)); for (let i = 0; i < 3; i++) line(g, [polar(290, i * TAU / 6 + .52), polar(-290, i * TAU / 6 + .52)], 64, c(M.lapis)); disc(g, 500, 500, 116, c(M.carnelian)); disc(g, 500, 500, 46, bone); },
  p(g, c, bone, more) {
    line(g, [[500, 460], [500, 820]], 96, c(M.jasper)); if (more) for (const y of [600, 700]) line(g, [[455, y], [545, y]], 24, bone, 'butt');
    g.fillStyle = c(M.malachite); for (const [a, l] of [[-3.0, 370], [-2.35, 350], [-1.57, 320], [-.79, 350], [-.14, 370]]) { const [x, y] = polar(l, a, 500, 470), n = [-Math.sin(a) * 100, Math.cos(a) * 100], m = polar(l * .55, a, 500, 470 - 40); g.beginPath(); g.moveTo(500, 470); g.quadraticCurveTo(m[0] + n[0], m[1] + n[1], x, y + 40); g.quadraticCurveTo(m[0] - n[0], m[1] - n[1], 500, 470); g.closePath(); g.fill(); }
    for (const x of [430, 570]) disc(g, x, 540, 52, c(M.carnelian));
  },
};

/* ---------- looks ---------- */
const THICK = 350, PANEL = 342, FLOOR = 16, FLY = 640, HIT = 210;           // a tile in thousandths of its own width; the stone it stands on; how long two tiles need to go, and to meet
const BACK = M.malachite, bed = pal => mix(pal.bg, pal.tint, .34);
const bone = (key, free) => shade(free ? mix(M.shell, M.gold, .05) : mix(mix(M.shell, M.gold, .1), M.bitumen, .4), ((key * 37 % 11) / 10 - .5) * .03);
const quiet = c => mix(c, '#8d8067', .36);
/** Where the bead for the pair number k sits on the frame. */
const bead = (s, k) => { const n = s.p.length / 2, d = Math.min(52, 860 / n); return { x: 500 + (k - (n - 1) / 2) * d, y: 58, r: d * .36 }; };
const lifted = (s, i) => s.sel >= 0 && (s.sel === i ? 1 : s.g[i] === s.g[s.sel] ? .4 : 0);

export default {
  id: 'mahjong', name: 'Mahjong', age: 'United States, 1981, with tiles from China, about 1870',
  rule: 'Tap two tiles that are alike to take them away, until none is left. A tile is free when nothing lies on it and its left or its right side is open.',
  boonRule: 'Win inside a tile and it goes with its twin, wherever the twin lies.',
  tween: FLY, relief: { inset: .84, piece: 78, pieceStep: 30, bevel: 26 },

  init(rng, { hard }) { for (;;) { const s = best(rng, hard); if (s) return s; } },
  near(rng, o) {
    let s = null; while (!(s = deal(rng, o.hard))); const by = {}, low = s.p.map((_, i) => i).filter(i => !layerOf(s.p[i])); rng.shuffle(low);
    let i = low[0], j = -1; for (const k of low) { const m = low.find(q => q !== k && s.g[q] === s.g[k]); if (m !== undefined) { i = k; j = m; break; } }
    if (j < 0) { j = s.p.findIndex((_, q) => q !== i && s.g[q] === s.g[i]); s.p[j] = cellOf(s.p[low.find(q => q !== i)]) * 8; }      // no two alike on the ground: bring one down
    s.p.forEach((_, q) => { if (q !== i && q !== j) { const g = s.g[q]; if (by[g] === undefined) by[g] = q; else { s.off.push(by[g], q); delete by[g]; } } });
    return { s, home: 't' + i };
  },

  slots(s, pal, v, now) {
    const { P, T, ox, oy } = field(s), up = piles(s), out = [];
    up.forEach((u, c) => {
      const L = u.length - 1, X = ox + (c % s.w) * P + (P - T) / 2, Y = oy + (c / s.w | 0) * P + (P - T) / 2;
      if (L < 0) { out.push({ id: 'c' + c, x: X, y: Y, s: T, tint: mix(bed(pal), DYE[LETTERS[c % 13]], .3), label: 'an empty place', enter: 'none', dim: .4, i: -1, L: 0, c }); return; }
      const i = u[L], d = LAYER * (1.5 - L); out.push({ id: 't' + i, x: X + d, y: Y + d, s: T, tint: mix(M.shell, DYE[s.g[i]], .42), label: 'a tile with ' + NAME[s.g[i]], enter: 'none', dim: .8, i, L, c, free: opens(up, s.w, c) });
    });
    return out.sort((a, b) => a.L - b.L);
  },

  live: (s, v, now) => !!v.map && (now - v.took?.t0 < FLY + 40 || now - v.no?.t0 < 320),
  /** In the round the layers lie exactly on each other, and two tiles that go have a way of their own. */
  slot3(THREE, k, m, s, v, now) {
    const { P, T } = field(s), size = T / 1000, up = L => FLOOR / 1000 + L * THICK / 1000 * size, q = v.took ? now - v.took.t0 : 1e9, d = LAYER * (1.5 - k.L);
    if (k.i < 0) return place(THREE, m, raised(v, k.id) * size);
    if (v.took && (k.i === v.took.a || k.i === v.took.b) && q < FLY + 60) return this.flight(THREE, k, s, v, q, up);
    const n = [m[0], m[1], m[2], m[3], m[4] - d, m[5] - d]; let z = up(k.L), lean = 0; const e = v.map?.get(k.id);
    if (e?.from && !v.calm) z += Math.sin(Math.PI * clamp((now - e.t0) / FLY)) * (.05 + .1 * ((k.i * 7 % 5) / 5)) * (v.dealt === e.t0 ? 1 : 0);
    if (v.fell?.[k.i] && !v.calm && q < 560) z += (1 - settle(clamp((q - 200) / 340))) * v.fell[k.i] * THICK / 1000 * size;
    const on = lifted(s, k.i), t = v.pick && !v.calm ? easeOut(clamp((now - v.pick) / 170)) : 1; z += (on && k.free ? on * .3 : 0) * t * size; if (on === 1) lean = -.12 * t;
    if (v.no?.i === k.i && now - v.no.t0 < 300 && !v.calm) n[4] += Math.sin((now - v.no.t0) / 22) * 7 * (1 - (now - v.no.t0) / 300);
    return place(THREE, n, z + raised(v, k.id) * size, 1, lean);
  },
  /** Up, together with a click, and away to the frame as one bead. */
  flight(THREE, k, s, v, q, up) {
    const { P, T, ox, oy } = field(s), { a, b, from } = v.took, at = from.map(p => ({ x: ox + (cellOf(p) % s.w + .5) * P, y: oy + ((cellOf(p) / s.w | 0) + .5) * P, z: up(layerOf(p)) })), me = k.i === a ? 0 : 1, A = at[me], O = at[1 - me], side = A.x === O.x ? (me ? 1 : -1) : Math.sign(A.x - O.x);
    const top = Math.max(A.z, O.z) + T / 1000 * .75, mx = clamp((A.x + O.x) / 2, 200, 800), my = clamp((A.y + O.y) / 2 + 20, 260, 800), r = bead(s, s.off.indexOf(a) >> 1);
    let x, y, z, size = T, lean = 0, turn = 0; const close = T * .515;
    if (v.calm) size = .01;
    if (q < HIT) { const t = clamp(q / HIT), e = t * t * (1.9 - .9 * t), l = easeOut(clamp(t * 1.5)); x = lerp(A.x, mx + side * close, e); y = lerp(A.y, my, e); z = lerp(A.z + .3 * T / 1000, top, l); lean = .42 * l; turn = side * .22 * Math.sin(Math.PI * t); }
    else { const t = clamp((q - HIT) / (FLY - HIT)), kick = Math.sin(Math.PI * clamp(t / .3)) * 7, e = clamp((t - .3) / .7) ** 2.1; size = T * lerp(1, .13, e); x = lerp(mx, r.x, e) + side * (close * size / T + kick); y = lerp(my, r.y, e); z = lerp(top, .03, e) + .07 * Math.sin(Math.PI * e); lean = .42 * (1 - e); }
    const c = Math.cos(turn) * size / 1000, n = Math.sin(turn) * size / 1000; return place(THREE, [c, n, -n, c, x - 500 * (c - n), y - 500 * (c + n)], z, 1, lean);
  },

  base(g, s, pal, v, now) {
    const { P, T, ox, oy } = field(s), up = piles(s), pairs = s.p.length / 2, q = v.took ? now - v.took.t0 : 1e9, got = s.off.length / 2, wire = mix(pal.bg, pal.tint, .45);
    if (g.carve) {
      g.fillStyle = mix(pal.bg, M.bitumen, .5); g.at(-60, 11); g.fillRect(0, 0, 1000, 1000); g.at(-49, 49); g.fillStyle = mix(pal.bg, M.bitumen, .25); rr(g, 8, 8, 984, 984, 10); g.fill(); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint });
      for (let k = 0; k < pairs; k++) { const r = bead(s, k), on = k < got && (k < got - 1 || q > FLY - 60), hot = k === got - 1 && q < FLY + 40 && on; g.solid('b stud', { x: r.x, y: r.y, s: r.r * 1.9, z: 0, color: on ? DYE[s.g[s.off[k * 2]]] : M.bitumen, rim: on ? M.shell : wire, glow: hot ? .8 : 0 }); }
      up.forEach((u, c) => { const x = ox + (c % s.w + .5) * P, y = oy + ((c / s.w | 0) + .5) * P; g.at(0, FLOOR); g.fillStyle = bed(pal); if (u.length) { rr(g, x - P / 2 + 2, y - P / 2 + 2, P - 4, P - 4, 8); g.fill(); } g.at(); for (let l = 0; l < u.length - 1; l++) g.solid('mj tile', { x, y, s: T * 1.07, kz: 1 / 1.07, z: FLOOR + l * THICK * T / 1000, color: bone(u[l], false), rim: BACK }); });
      return;
    }
    tray(g, pal);
    for (let k = 0; k < pairs; k++) { const r = bead(s, k), on = k < got; disc(g, r.x, r.y, r.r, on ? M.shell : wire); disc(g, r.x, r.y, r.r * .74, on ? DYE[s.g[s.off[k * 2]]] : pal.bg); }
    up.forEach((u, c) => {                                     // the edges of what lies below, a strip of bone and a strip of its back for each layer
      const x = ox + (c % s.w) * P + (P - T) / 2, y = oy + (c / s.w | 0) * P + (P - T) / 2, r = T * .1;
      u.forEach((i, l) => { const d = LAYER * (1.5 - l); g.fillStyle = mix(BACK, M.bitumen, .3); rr(g, x + d + LAYER, y + d + LAYER, T, T, r); g.fill(); if (l < u.length - 1) { g.fillStyle = bone(i, false); rr(g, x + d + LAYER * .45, y + d + LAYER * .45, T, T, r); g.fill(); } });
    });
  },
  cell(g, s, slot, pal, v, now) {
    if (slot.i < 0) {
      if (g.carve) { g.at(0, FLOOR * 1000 / field(s).T); g.fillStyle = bed(pal); rr(g, -40, -40, 1080, 1080, 60); g.fill(); g.at(); g.top = FLOOR * 1000 / field(s).T; return; }
      g.fillStyle = mix(slot.tint, pal.bg, .45); rr(g, 0, 0, 1000, 1000, 90); g.fill(); return;
    }
    if (g.carve) { g.solid('mj tile', { z: 0, s: 1070, kz: 1 / 1.07, color: this.ground(s, slot, v, now), rim: BACK }); g.top = PANEL; return; }
    g.fillStyle = this.ground(s, slot, v, now); rr(g, 0, 0, 1000, 1000, 100); g.fill();
  },
  /** A tile that has just come free grows bright. */
  ground(s, slot, v, now) { const q = v.took && v.was && slot.free && !v.was.has(slot.i) && !v.calm ? clamp((now - v.took.t0 - 160) / 380) : 1; return q < 1 ? mix(bone(slot.i, false), bone(slot.i, true), q) : bone(slot.i, slot.free); },
  face(g, s, slot, pal, v, now) {
    if (slot.i < 0) return;
    const on = s.sel === slot.i, b = this.ground(s, slot, v, now), c = slot.free ? x => x : quiet, more = fine(g, 1000, 40);
    if (!g.carve) { fade(g, .55, () => { g.fillStyle = b; rr(g, 60, 60, 880, 880, 80); g.fill(); }); }
    const hit = v.took && !v.calm && (slot.i === v.took.a || slot.i === v.took.b) ? now - v.took.t0 - HIT : -99, hot = hit > -20 && hit < 260 ? 1 - Math.max(0, hit) / 260 : 0;      // where two meet there is a flash
    if (on || hot) { if (g.carve) { g.at(THICK - 12, 34); g.glow = on ? .5 : 1.6 * hot; } g.strokeStyle = M.gold; g.lineWidth = 60; rr(g, 44, 44, 912, 912, 90); g.stroke(); g.glow = 0; }
    g.at?.(); if (g.carve) { g.save(); g.translate(500, 500); g.scale(.94, .94); g.translate(-500, -500); }
    DRAW[s.g[slot.i]](g, c, b, more); if (g.carve) g.restore();
  },
  sign(g, ink, gap) {
    line(g, [[330, 850], [850, 850], [850, 330]], 62, ink); g.strokeStyle = ink; g.lineWidth = 66; g.lineJoin = 'round'; rr(g, 165, 165, 570, 570, 60); g.stroke(); disc(g, 450, 450, 138, ink);
  },

  act(s, a, ctx) {
    if (s.hit || a.type !== 'tap' || !a.slot || this.status(s)) return false;
    const { v, now } = ctx; if (a.slot[0] !== 't') return false;
    const i = +a.slot.slice(1), up = piles(s); if (!(i < s.p.length) || s.off.includes(i)) return false;
    if (!opens(up, s.w, cellOf(s.p[i]))) { v.no = { i, t0: now }; ctx.sound('no'); ctx.say('This tile is shut in on its left and on its right.'); return false; }
    v.pick = now;
    if (s.sel === i) { s.sel = -1; ctx.sound('tick'); return true; }
    if (s.sel < 0 || s.g[s.sel] !== s.g[i]) { s.sel = i; ctx.sound('tick'); return true; }
    take(s, s.sel, i, v, now, true); ctx.sound('slide'); return true;
  },
  pending: s => (s.hit ? HIT : 0),
  step(s, ctx) { s.hit = 0; const g = s.g[s.off.at(-1)], gone = new Set(s.off); ctx.sound([...s.g].some((x, i) => x === g && !gone.has(i)) ? 'place' : 'clear'); },
  status(s) {
    if (s.hit) return null; if (!left(s)) return 'won';
    const seen = new Set(); for (const i of freeTiles(s, piles(s))) { if (seen.has(s.g[i])) return null; seen.add(s.g[i]); }
    return 'lost';
  },

  /** The tile a win in this cell takes away. */
  meant(s, id) { const i = id[0] === 't' ? +id.slice(1) : -1; return i >= 0 && i < s.p.length && !s.off.includes(i) ? i : culprit(s); },
  boon(s, id, ctx) {
    s.hit = 0; if (!left(s)) return 'The board is already clear.';
    const i = this.meant(s, id), j = twin(s, i), g = s.g[i]; take(s, i, j, ctx.v, ctx.now); let more = '';
    if (this.status(s) === 'lost') { again(s, ctx.rng, 0); ctx.v.dealt = ctx.now; more = ', and what is left is dealt anew'; }
    return `${THE[g]} and ${g === 'd' || g === 'r' ? 'their' : 'its'} twin are gone${more}.`;
  },
  stake(s, id) { if (!left(s)) return 'nothing changes'; const g = s.g[this.meant(s, id)]; return `${id[0] === 't' ? 'the tile around you' : THE[g].toLowerCase()} goes, and its twin with it`; },
  wound(s) { const i = culprit(s); return i < 0 ? this.slots(s, { bg: M.bitumen, tint: M.slate })[0].id : 't' + i; },
  revive(s, id, ctx) {
    const back = again(s, ctx.rng, Math.max(12, Math.round(s.p.length * .7) & ~1)); for (let k = 0; k < 6 && risk(s, ctx.rng, 6) < .4; k++) again(s, ctx.rng, 0); ctx.v.dealt = ctx.now; ctx.v.took = null;
    return back ? `${back} tiles come back, and all of them are dealt anew.` : 'What is left is dealt anew, and now it can be done.';
  },
  /** Four stones in a row, two and two, each between the twins of the other: everything else can go, and they never will. */
  sealed(rng, { hard }) { for (;;) { const r = deal(rng, Math.max(.3, hard), true); if (!r) continue; const t = JSON.parse(JSON.stringify(r.s)), i = +r.key.slice(1); take(t, i, twin(t, i)); if (way(t) !== null) return r; } },      // the twin may lie under others, and those come down a step
  shut(s) {
    if (s.hit || this.status(s) || way(s) !== null) return null;
    const up = piles(s), h = locked(s, up), all = [...(h ? tops(up.filter((u, c) => u.length && h[c] === u.length)) : []), culprit(s), ...freeTiles(s, up)].filter((x, i, l) => l.indexOf(x) === i).slice(0, 9).map(i => 't' + i);      // first what can never go by itself
    return all.find(id => { const t = JSON.parse(JSON.stringify(s)), i = this.meant(t, id); take(t, i, twin(t, i)); return !left(t) || way(t) !== null; }) || null;
  },
  auto(s) {
    if (s.hit || this.status(s)) return null;
    let pair = way(s, true); const up = piles(s);
    if (!pair) { const f = freeTiles(s, up), h = up.map(u => u.length); let best = -1; pair = null; f.forEach((a, x) => f.forEach((b, y) => { if (x < y && s.g[a] === s.g[b]) { const v = worth(h, s.w, cellOf(s.p[a])) + worth(h, s.w, cellOf(s.p[b])); if (v > best) { best = v; pair = [a, b]; } } })); }
    const [a, b] = pair, tap = i => { const { P, ox, oy } = field(s), c = cellOf(s.p[i]); return { type: 'tap', slot: 't' + i, x: ox + (c % s.w + .5) * P, y: oy + ((c / s.w | 0) + .5) * P }; };
    if (s.sel === a) return tap(b); if (s.sel === b) return tap(a); return { ...tap(a), to: 't' + b };
  },
};
