// Fifteen puzzle. Each tile carries its part of one inlaid picture, and the world inside it.
// s.p[cell] is the number of the tile there, 0 for the gap. Tile k belongs in cell k - 1.
import { M, B, grid, tray, tile, disc, ring, line, poly, rr, text, mix, shade, palette, lab, fine, fade, clamp } from '../lib.js';
import { place, raised, settle, workshop } from '../stage/place.js';

/* ---------- moves ---------- */
const home = (p, i) => p[i] === (i + 1) % p.length;
const wrong = p => { const w = []; p.forEach((t, i) => { if (!home(p, i)) w.push(i); }); return w; };
const far = (t, i, n) => { const h = (t || n * n) - 1; return Math.abs((h / n | 0) - (i / n | 0)) + Math.abs(h % n - i % n); };
function slide(p, n, from) {                 // the tile at `from` and those between it and the gap move one cell
  const z = p.indexOf(0), dr = (from / n | 0) - (z / n | 0), dc = from % n - z % n;
  if (from === z || (dr && dc)) return false;
  const step = dr ? Math.sign(dr) * n : Math.sign(dc);
  for (let i = z; i !== from; i += step) p[i] = p[i + step];
  p[from] = 0; return true;
}
const beside = (i, n) => { const o = []; if (i >= n) o.push(i - n); if (i < n * n - n) o.push(i + n); if (i % n) o.push(i - 1); if (i % n < n - 1) o.push(i + 1); return o; };
function solvable(p, n) {
  const q = p.slice(); let odd = far(0, p.indexOf(0), n) & 1;
  for (let i = 0; i < q.length; i++) while (q[i] !== (i + 1) % q.length) { const j = (q[i] || q.length) - 1;[q[i], q[j]] = [q[j], q[i]]; odd ^= 1; }
  return !odd;
}
/** Tiles fly straight home. Others are exchanged where needed, so the puzzle can still be solved. */
function fly(p, n, want) {
  const swap = (i, j) => { [p[i], p[j]] = [p[j], p[i]]; };
  want.forEach(t => swap(p.indexOf(t), t - 1));
  if (!solvable(p, n)) {
    const free = wrong(p).filter(i => p[i]); let best = null;
    for (const i of free) for (const j of free) {
      if (j <= i) continue;
      const gain = 100 * ((p[i] === j + 1) + (p[j] === i + 1)) + far(p[i], i, n) + far(p[j], j, n) - far(p[i], j, n) - far(p[j], i, n);
      if (!best || gain > best[0]) best = [gain, i, j];
    }
    if (best) swap(best[1], best[2]);
  }
  if (wrong(p).length > 2 && solvable(p, n)) return false;
  p.forEach((_, i) => { p[i] = (i + 1) % p.length; });
  return true;
}
/** Which tiles does a win in this slot send home? */
function chosen(s, id) {
  const { p, n } = s, t = +id.slice(1);
  const lost = wrong(p).filter(i => p[i]).sort((a, b) => far(p[b], b, n) - far(p[a], a, n) || p[a] - p[b]).map(i => p[i]);
  if (id === 'gap') return lost.slice(0, 2);
  return lost.includes(t) ? [t] : lost.slice(0, 1);
}

/* ---------- the 15 and the 14 ----------
   A thousand dollars, said Sam Loyd, for whoever puts these two right. Every slide exchanges two things and moves the gap one step, so half of all
   arrangements can never be reached from the other half, and these two are not in the same one. */
/** The tile to go into when the picture can never be finished by sliding: the 14 (or the 7), if it is one of those that are wrong. */
function barred({ p, n }) {
  if (solvable(p, n)) return 0;
  const w = wrong(p).map(i => p[i]).filter(Boolean).sort((a, b) => a - b), t = n * n - 2;
  return w.includes(t) ? t : w.length < 3 ? w[0] : w.includes(t + 1) ? t + 1 : w.at(-1);
}
/** All else is in order. */
const nearly = s => wrong(s.p).length === 2;

/* ---------- a solver, for hints ----------
   Near positions: IDA* with Manhattan distance and linear conflicts, always the shortest way.
   Far positions on 4 x 4: two tiles at a time, each pair by breadth first search. Both only ever get closer. */
function ida(p0, n, max) {
  const p = p0.slice(), N = n * n; let first = -1;
  const conflicts = () => {
    let c = 0;
    for (let a = 0; a < N; a++) {
      const t = p[a] - 1; if (t < 0) continue;
      if ((t / n | 0) === (a / n | 0)) for (let b = a + 1; b % n; b++) { const u = p[b] - 1; if (u >= 0 && (u / n | 0) === (a / n | 0) && u < t) c += 2; }
      if (t % n === a % n) for (let b = a + n; b < N; b += n) { const u = p[b] - 1; if (u >= 0 && u % n === a % n && u < t) c += 2; }
    }
    // three in one line are counted as three pairs, but may need fewer moves: keep the bound honest
    return c > 2 ? 2 : c;
  };
  const run = (z, was, g, m, bound) => {
    if (!m) return -1;
    const h = m + (g + m <= bound && g + m + 2 > bound ? conflicts() : 0);
    if (g + h > bound) return g + h;
    let low = 999;
    for (const c of NEXT[n][z]) {
      if (c === was) continue;
      const t = p[c], d = far(t, z, n) - far(t, c, n);
      p[z] = t; p[c] = 0;
      const r = run(c, z, g + 1, m + d, bound);
      p[c] = t; p[z] = 0;
      if (r < 0) { if (!g) first = c; return -1; }
      if (r < low) low = r;
    }
    return low;
  };
  const m = p.reduce((a, t, i) => a + (t ? far(t, i, n) : 0), 0);
  for (let bound = m; bound <= max;) { const r = run(p.indexOf(0), -1, 0, m, bound); if (r < 0) return first; bound = Math.max(bound + 1, r); }
  return -1;
}
const NEXT = { 3: [...Array(9).keys()].map(i => beside(i, 3)), 4: [...Array(16).keys()].map(i => beside(i, 4)) };
const PAIRS = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 13], [10, 14]];
function pairwise(p) {
  const shut = Array(16).fill(false);
  for (const [a, b] of PAIRS) {
    if (p[a - 1] === a && p[b - 1] === b) { shut[a - 1] = shut[b - 1] = true; continue; }
    const key = (z, x, y) => z << 8 | x << 4 | y, z0 = p.indexOf(0), start = key(z0, p.indexOf(a), p.indexOf(b));
    const from = new Int8Array(4096).fill(-1), queue = [start]; from[start] = z0;
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q], z = k >> 8, x = k >> 4 & 15, y = k & 15;
      if (x === a - 1 && y === b - 1) return from[k];
      for (const c of NEXT[4][z]) {
        if (shut[c]) continue;
        const m = key(c, x === c ? z : x, y === c ? z : y);
        if (from[m] < 0) { from[m] = k === start ? c : from[k]; queue.push(m); }
      }
    }
  }
  return -1;
}

/* ---------- pictures: each is a ground of coloured zones and a figure on top, in a 1000 square ----------
   `see(x0, y0, x1, y1)` says whether a shape touches the tile being drawn. */
const dist = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** The first colour in the list that stands apart from the others in use, or failing that the one that does so best. */
const pick = (list, ...not) => {
  const room = list.map(c => Math.min(...not.map(d => dist(c, d))));
  return list.find((c, i) => room[i] > .15) || list[room.indexOf(Math.max(...room))];
};
const K = M.bitumen;
const spin = (r, a) => [500 + r * Math.cos(a), 500 + r * Math.sin(a)];
const box = (pts, w = 0) => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]); return [Math.min(...x) - w, Math.min(...y) - w, Math.max(...x) + w, Math.max(...y) + w]; };

/** Many polygons in one path: tiles are drawn often, so the figures are kept to a few fills each. */
function polys(g, list, color) {
  if (!list.length) return;
  g.fillStyle = color; g.beginPath();
  for (const pts of list) { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
  g.fill();
}
const W = 46;                                  // the border: a band of saw teeth
const TEETH = [...Array(16).keys()].flatMap(i => {
  const a = 500 + (i - 8) * 57, b = a + 57, m = (a + b) / 2;
  return [[[a, 7], [b, 7], [m, W - 5]], [[a, B - 7], [b, B - 7], [m, B - W + 5]], [[7, a], [7, b], [W - 5, m]], [[B - 7, a], [B - 7, b], [B - W + 5, m]]];
}).map(pts => ({ pts, box: box(pts) }));
function band(g, see, C) {
  const sides = [[0, 0, B, W], [0, B - W, B, W], [0, 0, W, B], [B - W, 0, W, B]].filter(([x, y, a, b]) => see(x, y, x + a, y + b));
  if (!sides.length) return;
  g.fillStyle = C.edge; for (const k of sides) g.fillRect(...k);
  if (fine(g, W, 5)) polys(g, TEETH.filter(t => see(...t.box)).map(t => t.pts), C.tooth);
  g.strokeStyle = K; g.lineWidth = 10; g.strokeRect(W, W, B - 2 * W, B - 2 * W);
}
const petal = (g, a, r0, r1, half, color) => {
  g.fillStyle = color; g.beginPath(); g.moveTo(...spin(r0, a));
  g.quadraticCurveTo(...spin(r0 + (r1 - r0) * .6, a - half), ...spin(r1, a));
  g.quadraticCurveTo(...spin(r0 + (r1 - r0) * .6, a + half), ...spin(r0, a)); g.fill();
};

/** Two rings of colour around a centre: outside r0, r0 to r1, inside r1. Zones never overlap, so they can be laid half transparent. */
function rounds(g, C, r0, r1) {
  g.fillStyle = C.C; g.beginPath(); g.rect(0, 0, B, B); g.arc(500, 500, r0, 0, 7); g.fill('evenodd');
  g.fillStyle = C.A; g.beginPath(); g.arc(500, 500, r0, 0, 7); g.closePath(); g.moveTo(500 + r1, 500); g.arc(500, 500, r1, 0, 7); g.fill('evenodd');
  disc(g, 500, 500, r1, C.B);
}

const COIL = (() => {                          // the serpent: a spiral cut into segments, tapering to the tail
  const R = q => 100 + Math.min(q, 14) * 23, END = 16.3, cuts = [0], out = [];
  while (cuts.at(-1) < END) cuts.push(cuts.at(-1) + 80 / R(cuts.at(-1)));
  const side = (q, w) => spin(R(q) + w * Math.min(1, .14 + (END + .15 - q) / 2.2), q + .9);
  for (let i = 0; i < cuts.length - 1; i++) {
    const q = [0, .25, .5, .75, 1].map(t => cuts[i] + (cuts[i + 1] - cuts[i]) * t), p = [q[0] - .02, ...q, q[4] + .02];
    const hull = (a, w) => [...a.map(x => side(x, w)), ...a.slice().reverse().map(x => side(x, -w))];
    out.push({ rim: hull(p, 49), skin: hull(q, 36), cut: [side(q[4], 36), side(q[4], -36)], box: box(hull(p, 49)), dark: i % 3 === 0 });
  }
  return out;
})();

const RAYS = [[70, 152, .5], [66, 128, .34]].map(([r, R, h]) => [...Array(8).keys()].map(i => {
  const p = (q, t) => [225 + q * Math.cos(i * Math.PI / 4 + t), 225 + q * Math.sin(i * Math.PI / 4 + t)];
  return [p(r, -h), p(R, 0), p(r, h)];
}));

const PICTURES = [
  {   // a rosette in rings
    colors: A => { const b = pick([M.carnelian, M.lapis, M.amethyst], A), c = pick([M.malachite, M.jasper, M.slate], A, b), f = pick([M.shell, M.lapis, M.turquoise], A, b); return { A, B: b, C: c, f, h: pick([M.turquoise, M.rose, M.jasper], b, f, A), edge: b, tooth: f }; },
    zone: (x, y) => { const r = Math.hypot(x - 500, y - 500); return r < 235 ? 'B' : r < 450 ? 'A' : 'C'; },
    ground: (g, see, C) => rounds(g, C, 450, 235),
    figure(g, see, C) {
      ring(g, 500, 500, 438, 50, K); ring(g, 500, 500, 438, 32, C.f);
      ring(g, 500, 500, 235, 16, K);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, b = a + Math.PI / 8;
        if (see(...box([spin(60, a), spin(415, a - .3), spin(415, a + .3)]))) { petal(g, a, 60, 414, .56, K); petal(g, a, 84, 386, .47, C.f); petal(g, a, 176, 334, .24, C.B); }
        const [x, y] = spin(352, b); if (see(x - 34, y - 34, x + 34, y + 34)) { disc(g, x, y, 32, K); disc(g, x, y, 22, C.h); }
      }
      disc(g, 500, 500, 100, K); disc(g, 500, 500, 86, C.h); disc(g, 500, 500, 36, K);
      for (const [x, y] of [[125, 125], [875, 125], [125, 875], [875, 875]]) if (see(x - 60, y - 60, x + 60, y + 60)) { disc(g, x, y, 52, K); disc(g, x, y, 40, C.f); disc(g, x, y, 15, K); }
      band(g, see, C);
    },
  },
  {   // the eye of Horus
    colors: A => { const f = pick([M.shell, M.turquoise], A), c = pick([M.malachite, M.jasper, M.carnelian], A, f); return { A, B: f, C: c, f, h: pick([M.lapis, M.carnelian, M.turquoise], f, A, c), edge: pick([M.carnelian, M.lapis], A, c), tooth: M.shell }; },
    zone: (x, y) => (Math.abs(y - 500) < 215 * (1 - ((x - 500) / 440) ** 2) ? 'B' : y < 500 ? 'A' : 'C'),
    ground(g, see, C) {
      const half = (c, y, q) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, y); g.lineTo(0, 500); g.lineTo(50, 500); g.quadraticCurveTo(500, q, 950, 500); g.lineTo(B, 500); g.lineTo(B, y); g.fill(); };
      half(C.A, 0, 70); half(C.C, B, 930);
      g.fillStyle = C.B; g.beginPath(); g.moveTo(50, 500); g.quadraticCurveTo(500, 70, 950, 500); g.quadraticCurveTo(500, 930, 50, 500); g.fill();
    },
    figure(g, see, C) {
      const bow = (w, c, y) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(100, y + 190); g.quadraticCurveTo(500, y - 170, 900, y + 190); g.stroke(); };
      if (see(0, 0, B, 430)) { bow(96, K, 150); bow(72, C.h, 150); }
      g.lineJoin = 'round'; g.strokeStyle = K; g.lineWidth = 34; g.beginPath(); g.moveTo(50, 500); g.quadraticCurveTo(500, 70, 950, 500); g.quadraticCurveTo(500, 930, 50, 500); g.stroke();
      disc(g, 500, 500, 196, K); disc(g, 500, 500, 176, C.h); disc(g, 500, 500, 100, K); disc(g, 450, 450, 28, C.f);
      const drop = [[360, 712], [470, 728], [400, 930]];
      poly(g, drop, K); poly(g, [[392, 742], [444, 750], [406, 876]], C.f);
      const curl = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(590, 735); g.quadraticCurveTo(650, 900, 790, 880); g.arc(790, 815, 65, Math.PI / 2, -Math.PI * .75, true); g.stroke(); };
      curl(56, K); curl(34, C.f);
      band(g, see, C);
    },
  },
  {   // Mehen, the coiled serpent
    colors: A => { const b = pick([M.jasper, M.rose, M.turquoise], A), c = pick([M.lapis, M.carnelian, M.malachite], A, b), f = pick([M.shell, M.lapis], A, b); return { A, B: b, C: c, f, h: pick([M.carnelian, M.malachite, M.lapis], A, b, f), edge: b, tooth: K }; },
    zone: (x, y) => { const r = Math.hypot(x - 500, y - 500); return r < 205 ? 'B' : r < 486 ? 'A' : 'C'; },
    ground: (g, see, C) => rounds(g, C, 486, 205),
    figure(g, see, C) {
      const near = COIL.filter(k => see(...k.box));
      polys(g, near.map(k => k.rim), K);
      polys(g, near.filter(k => !k.dark).map(k => k.skin), C.f); polys(g, near.filter(k => k.dark).map(k => k.skin), C.h);
      if (fine(g, 60, 5)) { g.strokeStyle = K; g.lineWidth = 9; g.lineCap = 'butt'; g.beginPath(); for (const { cut: [a, b] } of near) { g.moveTo(...a); g.lineTo(...b); } g.stroke(); }
      if (see(460, 380, 680, 700)) {               // the head, at the heart of the coil
        g.save(); g.translate(...spin(100, .9)); g.rotate(1.9);
        line(g, [[-90, 0], [-150, 0]], 13, K); line(g, [[-146, 0], [-180, -22]], 11, K); line(g, [[-146, 0], [-180, 22]], 11, K);
        const skull = (k, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(40 + k, 0); g.bezierCurveTo(40 + k, -78 - k, -40, -74 - k, -98 - k, -22 - k / 2); g.lineTo(-98 - k, 22 + k / 2); g.bezierCurveTo(-40, 74 + k, 40 + k, 78 + k, 40 + k, 0); g.fill(); };
        skull(13, K); skull(0, C.h);
        disc(g, -22, -30, 17, K); disc(g, -22, 30, 17, K); disc(g, -24, -30, 9, C.f); disc(g, -24, 30, 9, C.f); g.restore();
      }
      band(g, see, C);
    },
  },
  {   // a stepped temple between sun and moon, over water
    colors: A => { const b = pick([M.jasper, M.carnelian, M.rose], A), c = pick([M.turquoise, M.lapis, M.malachite], A, b), f = pick([M.shell, M.lapis], A, b); return { A, B: b, C: c, f, h: pick([M.carnelian, M.amethyst, M.lapis], A, b, f), edge: c, tooth: f }; },
    tiers: [[60, 660, 880, 150], [175, 520, 650, 140], [290, 390, 420, 130], [395, 260, 210, 130]],
    zone(x, y) { return y > 810 ? 'C' : this.tiers.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h) ? 'B' : 'A'; },
    ground(g, see, C) {
      g.fillStyle = C.C; g.fillRect(0, 810, B, 190);
      g.fillStyle = C.B; g.beginPath(); this.tiers.forEach(t => g.rect(...t)); g.fill();
      g.fillStyle = C.A; g.beginPath(); g.rect(0, 0, B, 810); this.tiers.forEach(t => g.rect(...t)); g.fill('evenodd');
    },
    figure(g, see, C) {
      this.tiers.forEach(([x, y, w, h], i) => {
        if (!see(x - 20, y - 20, x + w + 20, y + h + 20)) return;
        g.strokeStyle = K; g.lineWidth = 22; g.strokeRect(x, y, w, h);
        g.fillStyle = K; g.fillRect(x - 22, y - 12, w + 44, 46); g.fillStyle = i & 1 ? C.h : C.f; g.fillRect(x - 10, y, w + 20, 24);
      });
      if (see(400, 380, 600, 820)) {
        poly(g, [[448, 392], [552, 392], [604, 812], [396, 812]], K); poly(g, [[462, 404], [538, 404], [584, 800], [416, 800]], C.f);
        g.fillStyle = K; for (let y = 434; y < 790; y += 44) { const w = 40 + (y - 404) * .118; g.fillRect(500 - w, y, 2 * w, 12); }
      }
      if (see(440, 280, 560, 400)) { g.fillStyle = K; g.fillRect(455, 310, 90, 84); }
      if (see(90, 60, 400, 400)) {
        polys(g, RAYS[0], K); polys(g, RAYS[1], C.f);
        disc(g, 225, 225, 88, K); disc(g, 225, 225, 72, C.h); disc(g, 225, 225, 26, C.f);
      }
      if (see(650, 100, 920, 360)) {
        g.beginPath(); g.arc(775, 215, 108, -.32, Math.PI + .32); g.arc(775, 158, 105, Math.PI - .22, .22, true); g.closePath();
        g.strokeStyle = K; g.lineWidth = 34; g.lineJoin = 'round'; g.stroke(); g.fillStyle = C.f; g.fill();
      }
      if (see(0, 800, B, B)) for (const [y, k] of [[852, 0], [908, 1]]) {
        const pts = []; for (let i = 0; i <= 20; i++) pts.push([i * 50, y + ((i + k) & 1 ? 20 : -20)]);
        line(g, pts, 26, k ? K : C.f);
      }
      band(g, see, C);
    },
  },
];
const looks = new Map();
/** Colours of picture d on a board of this colour, and the tint of each tile. */
function look(s, pal) {
  const id = pal.tint + s.d + s.n; let L = looks.get(id);
  if (!L) {
    const P = PICTURES[s.d], C = P.colors(pal.tint), n = s.n, tints = [];
    for (let i = 0; i < n * n; i++) {
      const seen = { A: 0, B: 0, C: 0 };
      for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) seen[P.zone((i % n + (a + .5) / 7) * B / n, ((i / n | 0) + (b + .5) / 7) * B / n)]++;
      const z = Object.keys(seen).sort((x, y) => seen[y] - seen[x])[0];
      tints.push(shade(C[z], ((i % n + (i / n | 0)) & 1 ? .02 : -.02)));
    }
    looks.set(id, L = { P, C, tints });
  }
  return L;
}
/** Draws tile t's part of the picture in slot space. */
function part(g, s, t, fn) {
  const { n } = s, c = (t - 1) % n, r = (t - 1) / n | 0, w = B / n, px = g.px;
  const see = (x0, y0, x1, y1) => x1 >= c * w && x0 <= c * w + w && y1 >= r * w && y0 <= r * w + w;
  g.save(); if (fine(g, B, 60)) rr(g, 0, 0, B, B, 46); else { g.beginPath(); g.rect(0, 0, B, B); } g.clip();
  g.translate(-c * B, -r * B); g.scale(n, n); g.px = px * n;
  fn(see); g.px = px; g.restore();
}

const FLOOR = -49, TALL = 56, DEEP = 11, CARVED = .42;       // in the round: the bottom of the tray, how thick a tile is, how deep its board lies, how high the relief stands (1 = as carved)

export default {
  id: 'fifteen', name: 'Fifteen puzzle', age: 'Canastota, New York, about 1874',
  rule: 'Tap or swipe a tile into the gap. Restore the picture, with the gap at the bottom right.',
  boonRule: 'Win inside a tile and it flies home. Win inside the gap and the two tiles farthest from home fly there.',
  keys: ['left', 'right', 'up', 'down'], tween: 170,

  init(rng, { hard }) {
    const n = hard < .55 ? 3 : 4, p = [...Array(n * n).keys()].map(i => (i + 1) % (n * n));
    const moves = n === 3 ? 6 + Math.round(hard * 60) : 30 + Math.round((hard - .55) * 120);
    let was = -1;
    for (let k = 0; k < moves || wrong(p).length < 4; k++) {
      const z = p.indexOf(0), c = rng.pick(NEXT[n][z].filter(i => i !== was));
      slide(p, n, c); was = z;
    }
    return { n, d: rng.int(PICTURES.length), p };
  },
  near(rng, { hard }) {                          // three tiles have changed places; send one home and the rest follow
    const n = hard < .55 ? 3 : 4, p = [...Array(n * n).keys()].map(i => (i + 1) % (n * n));
    const [a, b, c] = rng.shuffle([...Array(n * n - 1).keys()]);
    [p[a], p[b], p[c]] = [p[b], p[c], p[a]];
    return { s: { n, d: rng.int(PICTURES.length), p }, home: 't' + p[rng.pick([a, b, c])] };
  },

  /** The most famous puzzle that cannot be solved: the last two tiles have changed places. Then a few slides, so that there is something to put in order first. */
  sealed(rng, { hard }) {
    const n = hard < .55 ? 3 : 4, N = n * n, p = [...Array(N).keys()].map(i => (i + 1) % N), moves = n === 3 ? 6 + Math.round(hard * 14) : 14 + Math.round((hard - .55) * 40);
    [p[N - 3], p[N - 2]] = [p[N - 2], p[N - 3]]; let was = -1;
    for (let k = 0; k < moves || wrong(p).length < 5; k++) { const z = p.indexOf(0), c = rng.pick(NEXT[n][z].filter(i => i !== was)); slide(p, n, c); was = z; }
    const s = { n, d: rng.int(PICTURES.length), p }; return { s, key: 't' + barred(s) };
  },
  shut(s) { const t = barred(s); return t ? 't' + t : null; },

  slots(s, pal, v) {
    const G = grid(s.n), { tints } = look(s, pal), last = s.n * s.n - 1, done = s.p[last] === 0 && !wrong(s.p).length;
    const list = s.p.map((t, i) => {
      const [x, y] = G.at(i % s.n, i / s.n | 0);
      return {
        id: t ? 't' + t : 'gap', x: x + 3, y: y + 3, s: G.s - 6, t, done,
        tint: t ? tints[t - 1] : done ? tints[last] : pal.sunk, label: t ? `the ${t} tile` : 'the gap',
      };
    });
    const top = (v && v.top) || [];                // flying tiles pass over the others
    return list.sort((a, b) => (a.t ? 1 : 0) - (b.t ? 1 : 0) || top.includes(a.t) - top.includes(b.t) || a.t - b.t);
  },
  relief: { inset: .92 },
  slot3(THREE, k, m, s, v, now) {
    if (!k.t && !k.done) { v.whole = 0; return place(THREE, m, FLOOR / 1000 + raised(v, k.id) * .1); }
    let z = FLOOR / 1000 + raised(v, k.id) * k.s / 1000 * .8;
    if (!k.t) { v.whole ||= now; z -= v.calm ? 0 : .09 * (1 - settle((now - v.whole) / 520)); }                     // the last piece rises out of the gap
    else if (v.top && v.top.includes(k.t)) z += Math.min(.16, Math.hypot(m[4] - k.x, m[5] - k.y) / 1000 * .7);      // tiles that fly home pass over the others
    return place(THREE, m, z);
  },
  base(g, s, pal) {
    if (g.carve) { g.fillStyle = mix(pal.bg, K, .55); g.at(-60, 60 + FLOOR); g.fillRect(0, 0, B, B); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint }); return this.seam(g, s); }
    tray(g, pal); g.fillStyle = mix(pal.bg, K, .35); g.fillRect(40, 40, 920, 920); this.seam(g, s); },
  /** The picture is whole but for two tiles that no hand can exchange: there is light in the seam around the one to go into. */
  seam(g, s) {
    const t = nearly(s) && fine(g, 1000 / s.n, 60) && barred(s); if (!t) return;
    const G = grid(s.n), i = s.p.indexOf(t), [x, y] = G.at(i % s.n, i / s.n | 0);
    if (g.carve) { g.at(FLOOR, 50); g.glow = 1.2; }
    g.strokeStyle = M.gold; g.lineWidth = 6; g.beginPath(); g.roundRect(x, y, G.s, G.s, 12); g.stroke(); if (g.carve) { g.at(); g.glow = 0; }
  },
  cell(g, s, slot, pal) {
    if (g.carve) {
      if (!slot.t && !slot.done) { g.solid('b slab', { s: 1010, z: -76, color: mix(pal.sunk, K, .3) }); g.top = 5; return; }
      const k = 1000 / slot.s; g.solid('sliding tile', { z: 0, kz: TALL * k / 200, color: slot.tint }); g.top = (TALL - DEEP) * k; return;
    }
    if (!slot.t && !slot.done) { tile(g, 0, 0, B, B, slot.tint, 0, 46); return; }
    const { P, C } = look(s, pal); part(g, s, slot.t || s.n * s.n, see => P.ground(g, see, C));
  },
  face(g, s, slot, pal) {
    if (g.carve) return this.face3(g, s, slot, pal);
    if (!slot.t && !slot.done) { fade(g, .5, () => { g.fillStyle = pal.bg; g.fillRect(0, 0, B, B); }); return; }
    const { P, C } = look(s, pal), veil = .4 * clamp((g.px * B - 60) / 60);      // the ground again, thinly, over the board inside
    part(g, s, slot.t || s.n * s.n, see => { fade(g, veil, () => P.ground(g, see, C)); P.figure(g, see, C); });
    if (slot.done || !fine(g, 200, 11)) return;
    const w = s.n === 3 ? 190 : 230;
    g.fillStyle = K; rr(g, 0, 0, w + 14, w + 14, [46, 0, 60, 0]); g.fill();
    g.fillStyle = slot.tint; rr(g, 14, 14, w - 14, w - 14, [36, 0, 48, 0]); g.fill();
    text(g, String(slot.t), w / 2 + 7, w / 2 + 7, w * .72, palette(slot.tint).ink, { weight: 800 });
  },

  /** The tile's piece of the relief stands in the open around the board, and its number on a plate in the corner. */
  face3(g, s, slot, pal) {
    if (!slot.t && !slot.done || !workshop.picture) return;
    const { C } = look(s, pal), n = s.n, t = slot.t || n * n, k = 1000 / slot.s, z = (TALL - DEEP) * k, o = { s: n * 1000, z, kz: CARVED * B / n / slot.s, color: C.f, rim: C.h };
    g.solid(workshop.picture(s.d, n) + t, o); g.solid(`teeth ${n} ${t}`, { ...o, color: C.edge, rim: C.tooth }); g.top = z + 46 * k;
    if (slot.done) return;
    const w = n === 3 ? 170 : 215, up = (y, h) => g.at(z + y * k, h * k);
    g.fillStyle = K; up(0, 45); rr(g, 0, 0, w + 14, w + 14, [46, 20, 60, 20]); g.fill();
    g.fillStyle = slot.tint; up(44, 6); rr(g, 14, 14, w - 14, w - 14, [36, 20, 48, 20]); g.fill();
    up(49, 6); text(g, String(slot.t), w / 2 + 7, w / 2 + 7, w * .74, palette(slot.tint).ink, { weight: 800 }); g.at();
  },

  act(s, a, ctx) {
    const { p, n } = s, z = p.indexOf(0), dir = a.type === 'swipe' ? a.dir : a.type === 'key' ? a.key : null;
    let from = -1;
    if (a.type === 'tap' && a.slot && a.slot !== 'gap') from = p.indexOf(+a.slot.slice(1));
    else if (dir) {
      const [dc, dr] = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[dir] || [0, 0];
      const c = z % n + dc, r = (z / n | 0) + dr;
      if ((dc || dr) && c >= 0 && r >= 0 && c < n && r < n) from = r * n + c;
      const i = a.slot && a.slot !== 'gap' ? p.indexOf(+a.slot.slice(1)) : -1;       // a swipe that starts farther back pushes the whole line
      if (from >= 0 && i >= 0 && Math.sign(i % n - z % n) === dc && Math.sign((i / n | 0) - (z / n | 0)) === dr) from = i;
    }
    if (from < 0 || !slide(p, n, from)) { if (a.type === 'tap' && a.slot) ctx.sound('no'); return false; }
    ctx.v.top = null; ctx.sound(home(p, z) ? 'place' : 'slide');
    return true;
  },
  status(s) { return wrong(s.p).length ? null : 'won'; },

  boon(s, id, ctx) {
    const want = chosen(s, id), was = barred(s);
    if (!want.length) return 'Every tile was already home.';
    ctx.v.top = want;
    const all = fly(s.p, s.n, want), who = want.length > 1 ? `The ${want[0]} and the ${want[1]} fly home` : `The ${want[0]} flies home`;
    return who + (all ? ', and the rest fall into place.' : was ? ', and now the rest can follow.' : '.');
  },
  stake(s, id) {
    const want = chosen(s, id);
    if (!want.length) return 'nothing changes, because every tile is home';
    if (want[0] === +id.slice(1) && barred(s)) return 'the tile around you flies home, and ' + (nearly(s) ? 'the picture is whole' : 'the rest can follow');
    if (id === 'gap') return want.length > 1 ? `the ${want[0]} and the ${want[1]} fly home` : `the ${want[0]} flies home`;
    return want[0] === +id.slice(1) ? 'the tile around you flies home' : `the ${want[0]} flies home, because this tile is there already`;
  },
  auto(s) {
    const { n } = s, N = n * n, p = barred(s) ? s.p.map(t => (t === N - 1 ? N - 2 : t === N - 2 ? N - 1 : t)) : s.p;      // what cannot be finished is brought as far as it goes
    let c = ida(p, n, n === 3 ? 31 : 26);
    if (c < 0 && n === 4) c = pairwise(p);
    if (c < 0) return null;
    const z = p.indexOf(0);
    return { type: 'tap', slot: 't' + s.p[c], dir: c === z - 1 ? 'right' : c === z + 1 ? 'left' : c < z ? 'down' : 'up' };
  },
};
