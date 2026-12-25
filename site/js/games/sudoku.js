// Sudoku. A tablet of boxes: some numbers are carved into pale stone and stay, the others are yours to lay in.
// A tap on a cell raises a tray of number stones beside it (never over its row, its column or its box), and the next tap takes one.
// s: n the side; r the solution, g what stands there now (0: nothing), f what cannot be moved (1 given, 2 won), cell by cell;
//    at the chosen cell or -1, up 1 while the tray is out; hue picks the stones.
import { B, M, clamp, lerp, lab, mix, shade, palette, fine, fade, rr, tile, tray, line, ring, text, easeOut, easeInOut } from '../lib.js';

/* ---------- sizes ---------- */
const GEO = {}, PEERS = {}, UNITS = {};
for (const [n, bw, bh, s, gap, key] of [[4, 2, 2, 222, 28, 156], [6, 3, 2, 146, 24, 140], [9, 3, 3, 100, 18, 128]]) {
  const w = n * s + (n / bw - 1) * gap, h = n * s + (n / bh - 1) * gap, G = GEO[n] = { n, bw, bh, s, gap, key, ox: (B - w) / 2, oy: (B - h) / 2 };
  G.x = c => G.ox + c * s + Math.floor(c / bw) * gap; G.y = r => G.oy + r * s + Math.floor(r / bh) * gap;
  G.box = i => Math.floor((i / n | 0) / bh) * (n / bw) + Math.floor(i % n / bw);
  const all = [...Array(n * n).keys()]; UNITS[n] = [];
  for (let k = 0; k < n; k++) UNITS[n].push(all.filter(i => (i / n | 0) === k), all.filter(i => i % n === k), all.filter(i => G.box(i) === k));
  PEERS[n] = all.map(i => all.filter(j => j !== i && ((i / n | 0) === (j / n | 0) || i % n === j % n || G.box(i) === G.box(j))));
}
/** Boxes come in two stones, like the squares of a chessboard. */
const shadeOf = (n, i) => { const G = GEO[n], k = G.box(i), w = n / G.bw; return (k % w + (k / w | 0)) & 1; };
const idx = slot => +slot.slice(1);
const span = (f, n, s, v) => { for (let k = 0; k < n; k++) if (v >= f(k) - 1 && v <= f(k) + s + 1) return k; return -1; };
const cellAt = ({ n, x, y, s }, X, Y) => { const c = span(x, n, s, X), r = span(y, n, s, Y); return c < 0 || r < 0 ? -1 : r * n + c; };

/* ---------- dealing ---------- */
const BIT = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256], NUM = new Map(BIT.map((b, d) => [b, d]));
/** What a person finds without writing anything down: a cell with one number left, or a number with one cell left. If that fills the board there is only one way to fill it. */
function solves(g0, n) {
  const G = GEO[n], full = (1 << n) - 1, g = g0.slice(), R = Array(n).fill(0), C = Array(n).fill(0), X = Array(n).fill(0); let left = 0;
  const put = (i, b) => { g[i] = NUM.get(b); R[i / n | 0] |= b; C[i % n] |= b; X[G.box(i)] |= b; left--; }, can = i => full & ~(R[i / n | 0] | C[i % n] | X[G.box(i)]);
  g0.forEach((d, i) => { left++; if (d) put(i, BIT[d]); });
  for (let go = true; go && left;) {
    go = false;
    for (let i = 0; i < n * n; i++) if (!g[i]) { const m = can(i); if (m && !(m & m - 1)) { put(i, m); go = true; } }
    if (!go) for (const u of UNITS[n]) { let one = 0, two = 0; for (const i of u) if (!g[i]) { const m = can(i); two |= one & m; one |= m; } one &= ~two; if (one) for (const i of u) if (!g[i]) { const m = can(i) & one; if (m && !(m & m - 1)) { put(i, m); go = true; } } if (go) break; }
  }
  return !left;
}
function deal(rng, hard) {
  const n = hard < .4 ? 4 : hard < .85 ? 6 : 9, { bw, bh } = GEO[n], seq = k => rng.shuffle([...Array(k).keys()]);
  // one good square, turned over in every way that keeps it good
  const names = seq(n), lines = (b, k) => seq(k).flatMap(q => seq(b).map(j => q * b + j)), rows = lines(bh, n / bh), cols = lines(bw, n / bw), flip = bw === bh && rng.chance(.5);
  const at = (r, c) => names[(bw * (r % bh) + (r / bh | 0) + c) % n] + 1, r = Array.from({ length: n * n }, (_, i) => { const a = i / n | 0, b = i % n; return flip ? at(rows[b], cols[a]) : at(rows[a], cols[b]); });
  // cells are emptied two by two, across the middle, for as long as plain looking still fills them
  const keep = n === 4 ? Math.round(8 - 4 * hard) : n === 6 ? Math.round(lerp(26, 15, clamp((hard - .4) / .4))) : Math.round(44 - 6 * hard), g = r.slice(); let left = n * n, tries = n === 9 ? 46 : 40;
  for (const i of seq(n * n)) {
    const j = n * n - 1 - i; if (left <= keep || !tries) break; if (!g[i]) continue;
    const a = g[i], b = g[j], two = b && j !== i && left - 2 >= keep; g[i] = 0; if (two) g[j] = 0; tries--;
    if (solves(g, n)) left -= two ? 2 : 1; else { g[i] = a; g[j] = b; }
  }
  return { n, r, g, f: g.map(d => (d ? 1 : 0)), at: -1, up: 0, hue: rng.int(40) };
}

/* ---------- reading a board ---------- */
const clash = (s, i) => !!s.g[i] && PEERS[s.n][i].some(j => s.g[j] === s.g[i]);
/** Only yours can be out of place: a carved number is merely what it runs into. */
const crooked = (s, i) => !s.f[i] && clash(s, i);
const right = (s, u) => u.every(i => s.g[i] === s.r[i]);
const spent = (s, d) => s.g.reduce((a, v, i) => a + (v === d && !clash(s, i)), 0) >= s.n;
const solved = s => s.g.every((d, i) => d === s.r[i]);
/** The next number a person could be sure of: in the row, column or box that has the fewest cells left. */
function next(s) {
  let best = null, few = 99;
  for (const u of UNITS[s.n]) {
    const gaps = u.filter(i => !s.g[i]); if (!gaps.length || gaps.length >= few) continue;
    for (const i of gaps) { const d = s.r[i], only = PEERS[s.n][i].reduce((m, j) => m | BIT[s.g[j]], BIT[d]) === (1 << s.n) - 1; if (only || gaps.every(j => j === i || PEERS[s.n][j].some(k => s.g[k] === d))) { best = i; few = gaps.length; break; } }
  }
  return best ?? s.g.findIndex(d => !d);
}

/* ---------- the tray of numbers ---------- */
const EDGE = 15, LIFT = 46, TOP = 92;      // the tray hangs LIFT over the board (in thousandths of it), and its stones reach up to TOP
/** Where it lies: beside the chosen cell, off its row and its column. deep: in the round it is seen a little further up the board than it hangs. */
function trayAt(s, deep) {
  if (!s.up || s.at < 0) return null; const G = GEO[s.n], { n, bw, bh, key } = G, c = s.at % n, r = s.at / n | 0, w = bw * key + 2 * EDGE, h = bh * key + 2 * EDGE, down = deep ? 36 : 0;
  const x = c < n / 2 - .5 ? G.x(c) + G.s + 12 : G.x(c) - 12 - w, y = r < n / 2 - .5 ? G.y(r) + G.s + 10 + down : G.y(r) - 10 - h + down;
  return { x: clamp(Math.round(x), 8, 992 - w), y: clamp(Math.round(y), 8, 992 - h), w, h, bw, key };
}
const seat = (T, d) => [T.x + EDGE + ((d - 1) % T.bw + .5) * T.key, T.y + EDGE + (((d - 1) / T.bw | 0) + .5) * T.key];
const on = (T, x, y) => !!T && x >= T.x && x <= T.x + T.w && y >= T.y && y <= T.y + T.h;
const pressed = (T, n, x, y) => { const c = clamp(Math.floor((x - T.x - EDGE) / T.key), 0, T.bw - 1), r = clamp(Math.floor((y - T.y - EDGE) / T.key), 0, n / T.bw - 1); return r * T.bw + c + 1; };

/* ---------- colours ---------- */
const looks = new Map(), HOT = '#e8502a', WARM = '#ffd39a', AMBER = '#ef9f35', STONES = [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose];
const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[1] - q[1], p[2] - q[2]); };
/** Dark boards in dark cells for ever: give a tired tint its mineral back. */
function lift(tint) { const q = lab(tint); if (q[0] > .4) return tint; const along = c => { const p = lab(c); return -(q[1] * p[1] + q[2] * p[2]) / (Math.hypot(p[1], p[2]) || 1); }; return mix(tint, STONES.reduce((a, b) => (along(b) < along(a) ? b : a)), .85); }
function look(pal, hue) {
  const key = pal.tint + hue; let o = looks.get(key); if (o) return o;
  const p = palette(lift(pal.tint)), near = c => apart(c, p.tint);
  const mine = [M.lapis, M.malachite, M.amethyst, shade(M.turquoise, -.08)].filter(c => near(c) > .09), own = mine[hue % mine.length];
  const kin = STONES.filter(c => near(c) > .04 && near(c) < .24 && c !== own && apart(c, own) > .05), other = kin.length ? kin[hue % kin.length] : own;
  const ground = p.dark ? mix(p.tint, M.bitumen, .1) : mix(p.tint, M.bitumen, .16);
  o = { p, own, rim: mix(own, M.bitumen, .5), ground: [ground, mix(ground, other, .3)], stone: [mix(M.shell, p.tint, .17), mix(M.shell, mix(p.tint, other, .4), .27)], cut: mix(p.bg, M.bitumen, .55), num: mix(M.shell, own, .06), bed: mix(p.bg, p.tint, .16), edge: mix(p.bg, M.shell, .24), tray: mix(M.bitumen, own, .14) };
  looks.set(key, o); return o;
}

/* ---------- light and movement ---------- */
const FLY = 230;
/** A finished row, column or box: light runs through it from the number that finished it. */
function shine(s, i, v, now) {
  const L = v && v.lit; if (!L || v.calm && now - L.t0 > 700 || !L.on.includes(i)) return 0; const n = s.n, d = Math.hypot(i % n - L.i % n, (i / n | 0) - (L.i / n | 0)) * 9 / n;
  return Math.sin(Math.PI * clamp((now - L.t0 - (v.calm ? 0 : d * 62)) / 620));
}
const LONG = 1500;
const air = (v, i, now) => (v && v.fly && v.fly.i === i && !v.calm ? clamp((now - v.fly.t0) / FLY) : 1);
const bump = t => (t < 1 ? .5 * Math.sin(t * Math.PI) * (1 - t) : 0);

/** One of your stones, flat: round where the carved ones are square, and light on dark where they are dark on light. */
function stone(g, x, y, s, d, K, { hot = 0, low = 0, turn = 0, glow = 0 } = {}) {
  g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(s / 1000, s / 1000); const px = g.px; g.px = px * s / 1000;
  if (low) { g.fillStyle = mix(K.tray, K.p.bg, .3); rr(g, -400, -400, 800, 800, 270); g.fill(); g.fillStyle = K.tray; rr(g, -400, -385, 800, 785, 270); g.fill(); }
  else {
    if (fine(g, 60, 1.5)) { g.fillStyle = M.bitumen; fade(g, .4, () => { rr(g, -410, -385, 820, 840, 280); g.fill(); }); }
    g.fillStyle = hot ? HOT : K.rim; rr(g, -415, -415, 830, 830, 280); g.fill(); g.fillStyle = glow ? mix(K.own, WARM, .22 * glow) : K.own; rr(g, -365, -365, 730, 715, 235); g.fill();
    if (fine(g, 700, 30)) { g.strokeStyle = shade(K.own, .1); g.lineWidth = 16; rr(g, -325, -325, 650, 635, 205); g.stroke(); }
  }
  if (d) text(g, String(d), 0, -5, 620, low ? mix(K.tray, M.shell, .3) : hot ? mix(HOT, M.shell, .72) : K.num, { weight: 800 }); else line(g, [[-150, -150], [150, 150]], 74, K.num), line(g, [[150, -150], [-150, 150]], 74, K.num);
  g.px = px; g.restore();
}

export default {
  id: 'sudoku', name: 'Sudoku', age: 'Indiana, 1979',
  rule: 'Every row, every column and every box holds each number once. Tap a cell, then take a number.',
  boonRule: 'Win inside a cell and the right number stands there for good.',
  keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Backspace', 'Delete'],
  relief: { inset: .88 },
  live(s, v, now) { return !!(v.lit && now - v.lit.t0 < LONG || v.hotAt && now - v.hotAt < 160); },

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), i = rng.pick(s.f.map((f, j) => (f ? -1 : j)).filter(j => j >= 0));
    s.g = s.r.map((d, j) => (j === i ? 0 : d)); return { s, home: 'c' + i };
  },

  slots(s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), p = G.s * .024;
    return s.g.map((d, i) => {
      const odd = shadeOf(s.n, i);
      return { id: 'c' + i, x: G.x(i % s.n) + p, y: G.y(i / s.n | 0) + p, s: G.s - 2 * p, tint: !d ? K.ground[odd] : s.f[i] ? K.stone[odd] : K.own, label: !d ? 'an empty cell' : s.f[i] ? `a carved ${d}` : `${d === 8 ? 'an' : 'a'} ${d} of yours` };
    });
  },

  base(g, s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), { n, bw, bh } = G, m = G.gap * .36; tray(g, K.p);
    for (let k = 0; k < n; k++) {
      const c = k % (n / bw) * bw, r = (k / (n / bw) | 0) * bh, x = G.x(c) - m, y = G.y(r) - m, w = bw * G.s + 2 * m, h = bh * G.s + 2 * m, done = right(s, UNITS[n][k * 3 + 2]);
      if (g.carve) g.at(-6, 8); g.fillStyle = K.bed; rr(g, x, y, w, h, 16); g.fill();
      if (g.carve) g.at(0, done ? 22 : 17); g.strokeStyle = done ? mix(M.gold, K.p.bg, .3) : K.edge; g.lineWidth = G.gap * .3; rr(g, x, y, w, h, 16); g.stroke(); if (g.carve) g.at();
    }
  },

  cell(g, s, k, pal, v, now) {
    const K = look(pal, s.hue), i = idx(k.id), here = s.at === i, odd = shadeOf(s.n, i);
    if (g.carve) {
      g.solid('sudoku seat', { color: K.ground[odd], rim: here ? M.gold : mix(K.ground[odd], K.p.bg, .45), z: 0 }); g.top = 54; g.brim = 96;
      if (here) { g.at(88, 40); g.glow = 1.1; g.strokeStyle = M.gold; g.lineWidth = 46; rr(g, 12, 12, 976, 976, 120); g.stroke(); g.glow = 0; g.at(); }
      return;
    }
    tile(g, 0, 0, B, B, K.ground[odd], i, 70);
  },
  face(g, s, k, pal, v, now) {
    const K = look(pal, s.hue), i = idx(k.id), odd = shadeOf(s.n, i), d = s.g[i], chosen = s.at >= 0 && s.g[s.at], like = !!d && d === chosen, bad = crooked(s, i), hit = !bad && s.f[i] && clash(s, i), sh = shine(s, i, v, now);
    if (!d) { if (sh > .02 && !g.carve) fade(g, .5 * sh, () => { g.fillStyle = M.gold; g.fillRect(0, 0, B, B); }); return; }
    if (g.carve) {
      const light = sh > .02 ? [mix(K.cut, M.gold, sh), 2.2 * sh] : hit ? [HOT, 1.5] : like ? [AMBER, 1.15] : null;
      if (s.f[i]) {
        g.solid('sudoku floor', { color: light ? light[0] : s.f[i] > 1 ? M.gold : K.cut, z: 128, glow: light ? light[1] : 0 });
        g.solid('sudoku cut' + d, { color: K.stone[odd], rim: K.cut, z: 70 }); g.top = 230; return;
      }
      const t = air(v, i, now); if (t < 1) return;      // still on its way, see over()
      const q = v && v.fly && v.fly.i === i && !v.calm ? clamp((now - v.fly.t0 - FLY) / 260) : 1, z = 62 + 60 * bump(q) + (bad ? 50 : 0), turn = bad ? .16 * easeOut(q) : 0, tilt = bad ? -.09 : 0;
      g.solid('sudoku stone', { color: K.own, rim: bad ? HOT : K.rim, z, turn, tilt, glow: 0 });
      g.solid('sudoku ' + d, { color: light && !hit ? mix(K.num, light[0], .5) : bad ? '#ff8a5c' : K.num, z: z + 168, turn, tilt, glow: light && !hit ? light[1] * .3 : bad ? 1.3 : .07 }); g.top = 300;
      return;
    }
    if (s.f[i]) {
      tile(g, 34, 34, 932, 932, sh > .02 ? mix(K.stone[odd], M.gold, .55 * sh) : like ? mix(K.stone[odd], WARM, .75) : K.stone[odd], i, 80);
      if (hit) { g.strokeStyle = HOT; g.lineWidth = 70; rr(g, 69, 69, 862, 862, 60); g.stroke(); }
      if (fine(g, 700, 26)) text(g, String(d), 500, 516, 740, mix(K.stone[odd], '#ffffff', .7), { weight: 800 }); text(g, String(d), 500, 500, 740, s.f[i] > 1 ? shade(M.gold, -.16) : K.cut, { weight: 800 });
      if (like) line(g, [[330, 868], [670, 868]], 44, K.cut);
      return;
    }
    if (air(v, i, now) < 1) return;
    stone(g, 500, 500, 1080, d, K, { hot: bad, turn: bad ? .17 : 0, glow: Math.max(like ? .8 : 0, sh * 2) }); if (like && !bad) ring(g, 500, 500, 470, 34, WARM);
  },

  over(g, s, pal, v, now) {
    const K = look(pal, s.hue), G = GEO[s.n], calm = !v || v.calm, T = trayAt(s, g.carve), small = !g.carve && g.px * B < 280;
    if (!g.carve && s.at >= 0 && !small) { const x = G.x(s.at % s.n), y = G.y(s.at / s.n | 0); g.strokeStyle = M.gold; g.lineWidth = Math.max(7, G.s * .06); rr(g, x, y, G.s, G.s, G.s * .08); g.stroke(); }
    if (T && !small) this.stones(g, s, K, T, calm || !v.open ? 1 : clamp((now - v.open) / 230), v, now);
    else if (v && v.shut && !calm && now - v.shut.t0 < 170) this.stones(g, { ...s, at: v.shut.at }, K, v.shut.T, 1 - clamp((now - v.shut.t0) / 170), v, now, v.shut.d);
    if (v && v.fly && !calm && now - v.fly.t0 < FLY) {      // from the tray into its cell
      const f = v.fly, t = clamp((now - f.t0) / FLY), e = easeInOut(t), x = f.x + (G.x(f.i % s.n) + G.s / 2 - f.x) * e, y = f.y + (G.y(f.i / s.n | 0) + G.s / 2 - f.y) * e, k = f.s + (G.s - f.s) * e, z = f.z + (.07 * G.s - f.z) * t + 60 * Math.sin(t * Math.PI);
      if (g.carve) { g.solid('sudoku stone', { x, y, s: k, color: K.own, rim: K.rim, z }); g.solid('sudoku ' + f.d, { x, y, s: k, color: K.num, z: z + .168 * k }); } else stone(g, x, y, k * 1.06, f.d, K);
    }
  },
  /** The tray, t of the way up. gone: the number that has just left it. */
  stones(g, s, K, T, t, v, now, gone = 0) {
    const e = 1 - (1 - t) ** 3, has = s.g[s.at], z = -70 + (LIFT + 70) * e + 14 * Math.sin(Math.PI * t) * (1 - t);
    if (g.carve) {
      g.at(z, 24); g.fillStyle = K.tray; rr(g, T.x, T.y, T.w, T.h, 30); g.fill(); g.at(z + 14, 20); g.strokeStyle = mix(M.gold, M.bitumen, .42); g.lineWidth = 7; rr(g, T.x + 3.5, T.y + 3.5, T.w - 7, T.h - 7, 27); g.stroke();
    } else {
      if (t < .3) return; const o = 26 * e; g.save(); g.translate(0, (1 - e) * 26); fade(g, .42 * e, () => { g.fillStyle = M.bitumen; rr(g, T.x + 6, T.y + o, T.w - 2, T.h, 34); g.fill(); });
      g.fillStyle = K.tray; rr(g, T.x, T.y, T.w, T.h, 30); g.fill(); g.strokeStyle = mix(M.gold, M.bitumen, .3); g.lineWidth = 5; rr(g, T.x + 3, T.y + 3, T.w - 6, T.h - 6, 28); g.stroke();
    }
    for (let d = 1; d <= s.n; d++) {
      const [x, y] = seat(T, d), out = has === d || gone === d, low = out || spent(s, d), hot = v && v.hot === d, k = T.key * .98;
      if (!g.carve) { stone(g, x, y, k * (hot ? 1.04 : 1), has === d && !gone ? 0 : gone === d ? '' : d, K, { low }); continue; }
      const up = z + 24 + (hot && !low ? 9 : 0);
      if (low) { g.at(z + 22, 5); g.strokeStyle = mix(K.tray, M.shell, .2); g.lineWidth = 5; rr(g, x - k * .37, y - k * .37, k * .74, k * .74, k * .2); g.stroke(); if (has === d && !gone) { g.at(z + 24, 9); g.glow = .25; line(g, [[x - 20, y - 20], [x + 20, y + 20]], 11, K.num); line(g, [[x + 20, y - 20], [x - 20, y + 20]], 11, K.num); g.glow = 0; } else if (gone !== d) g.solid('sudoku ' + d, { x, y, s: k * .86, color: mix(K.tray, M.shell, .34), z: z + 23, kz: .35 }); }
      else { g.solid('sudoku stone', { x, y, s: k, color: K.own, rim: K.rim, z: up }); g.solid('sudoku ' + d, { x, y, s: k, color: K.num, z: up + .168 * k, glow: hot ? .5 : .12 }); }
    }
    if (g.carve) g.at(); else g.restore();
  },

  /* ---------- in the round the tray hangs over the board: what a finger touches there is what it sees there ---------- */
  spot(st, core, x, y, z) { const c = st.cam, W = st.rail3(c.place, c.slot, c.t), p = st.onPlane(st.ray(x, y), W.multiply(W.clone().makeTranslation(0, 0, z / 1000))); return p ? [(p[0] + .5) * 1000, (.5 - p[1]) * 1000] : [-1, -1]; },
  toBoard3(st, core, x, y) {
    const T = trayAt(core.s, true), k = .09 * GEO[core.s.n].s; if (!T) return this.spot(st, core, x, y, k); const p = this.spot(st, core, x, y, TOP); if (on(T, ...p)) return p;
    const q = this.spot(st, core, x, y, k); return on(T, ...q) ? [q[0], T.y + T.h + 2] : q;      // just in front of the tray, and not on it
  },
  pick3(st, core, x, y) {
    const { s, v } = core, T = trayAt(s, true), p = T && this.spot(st, core, x, y, TOP), hot = T && on(T, ...p) ? pressed(T, s.n, ...p) : 0; v.round = true; v.grip = !!hot;
    if (hot !== (v.hot || 0)) { v.hot = hot; v.hotAt = st.now; st.touch(200); } if (hot) return null;
    const i = cellAt(GEO[s.n], ...this.spot(st, core, x, y, .09 * GEO[s.n].s)); return i < 0 ? null : 'c' + i;
  },
  arrow3(st, core, a, glow) {
    if (a.slot || !a.n) return !!a.slot; const { s } = core, [x, y] = seat(trayAt(s, true), a.n), C = st.carver; C.reset(1); C.glow = glow; C.at(TOP + 6, 16); C.strokeStyle = M.gold; C.lineWidth = 12; const k = GEO[s.n].key * .46; C.beginPath(); C.roundRect(x - k, y - k, 2 * k, 2 * k, k * .6); C.stroke();
    st.put(st.flat(C.ops, M.gold, 10), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true;
  },

  /* ---------- playing ---------- */
  act(s, a, ctx) {
    const v = ctx.v || {}, T = trayAt(s, v.round), away = () => { if (T) v.shut = { T, at: s.at, t0: ctx.now }; s.up = 0; };
    if (a.type === 'key') {
      const d = +a.key || 0, i = a.cursor ? idx(a.cursor) : s.at >= 0 ? s.at : a.hover ? idx(a.hover) : -1;
      if (i < 0 || d > s.n || s.f[i] || s.g[i] === d) return false; if (T) away(); return this.put(s, i, d, ctx);
    }
    if (a.type !== 'tap') return false; v.grip = false;
    if (a.n) { if (T) away(); return this.put(s, a.slot ? idx(a.slot) : s.at, a.n, ctx); }
    const G = GEO[s.n], cell = a.slot ? idx(a.slot) : a.x == null ? -1 : cellAt(G, a.x, a.y), mid = a.slot && (a.x == null || Math.hypot(a.x - G.x(cell % s.n) - G.s / 2, a.y - G.y(cell / s.n | 0) - G.s / 2) < .01);
    if (on(T, a.x, a.y) && !mid && !(a.slot && v.round)) {
      const d = pressed(T, s.n, a.x, a.y), i = s.at, [x, y] = seat(T, d), was = s.g[i]; v.hot = 0;
      v.shut = { T, at: i, d, t0: ctx.now }; s.up = 0; if (was !== d) v.fly = { i, d, x, y, s: T.key * .98, z: LIFT + 24, t0: ctx.now };
      return this.put(s, i, was === d ? 0 : d, ctx);
    }
    if (cell < 0) { if (s.at < 0) return false; away(); s.at = -1; ctx.sound('slide', { v: .3 }); return true; }
    if (cell === s.at && (s.up || s.f[cell])) { away(); s.at = -1; ctx.sound('slide', { v: .3 }); return true; }
    away(); s.at = cell; s.up = s.f[cell] ? 0 : 1; if (s.up) v.open = ctx.now; ctx.sound(s.up ? 'slide' : 'tick', { v: .5 });
    return true;
  },
  /** A number comes to stand in a cell, or (0) is taken away again. */
  put(s, i, d, ctx) {
    if (i < 0 || s.f[i]) return false; const v = ctx.v || {}, was = UNITS[s.n].map(u => right(s, u)); s.g[i] = d; s.at = i; s.up = 0; if (!d) { v.fly = null; ctx.sound('slide', { v: .5 }); return true; }
    if (!(v.fly && v.fly.t0 === ctx.now)) { const G = GEO[s.n]; v.fly = { i, d, x: G.x(i % s.n) + G.s / 2, y: G.y(i / s.n | 0) + G.s / 2 - 20, s: G.s * 1.2, z: 90, t0: ctx.now }; }
    this.glad(s, i, was, ctx) || ctx.sound(clash(s, i) ? 'no' : 'place'); return true;
  },
  /** Is something finished now that was not before? */
  glad(s, i, was, ctx) {
    const got = UNITS[s.n].filter((u, k) => !was[k] && right(s, u)); if (!got.length) return false;
    if (ctx.v) ctx.v.lit = { t0: ctx.now + (ctx.v.fly && ctx.v.fly.t0 === ctx.now ? FLY : 0), i, on: solved(s) ? s.g.map((_, j) => j) : [...new Set(got.flat())] }; ctx.sound('clear', { n: got.length }); return true;
  },
  status: s => (solved(s) ? 'won' : null),

  boon(s, id, ctx) {
    const i = idx(id), n = s.n, G = GEO[n], was = UNITS[n].map(u => right(s, u)), wrong = j => s.g[j] !== s.r[j], fix = j => { s.g[j] = s.r[j]; s.f[j] = 2; };
    s.at = -1; s.up = 0; if (ctx.v) { ctx.v.shut = ctx.v.fly = null; }
    let say = '', j = i;
    if (wrong(i)) { say = s.g[i] ? `This is a ${s.r[i]}, and now it stays.` : `A ${s.r[i]} stands here now, and it stays.`; fix(i); if (s.r[i] === 8) say = say.replace(/\ba 8/i, m => (m[0] === 'A' ? 'An 8' : 'an 8')); }
    else {
      if (!s.f[i]) s.f[i] = 2; const far = k => (k % n - i % n) ** 2 + ((k / n | 0) - (i / n | 0)) ** 2, open = s.g.map((_, k) => k).filter(wrong).sort((a, b) => far(a) - far(b)), box = open.find(k => G.box(k) === G.box(i));
      if (!open.length) return 'Every number was right already.'; j = box ?? open[0]; fix(j); say = box !== undefined ? 'This number was right, so another cell of its box fills.' : 'This box was right, so the nearest open cell fills.';
    }
    this.glad(s, j, was, ctx); return say;
  },
  stake(s, id) {      // must not tell whether a number of yours is right
    const i = idx(id), box = UNITS[s.n][GEO[s.n].box(i) * 3 + 2];
    if (!s.g[i]) return s.g.filter(d => !d).length === 1 && s.g.every((d, j) => !d || d === s.r[j]) ? 'the last number falls into place' : 'the right number stands here for good';
    if (!s.f[i]) return 'the right number stands here for good, or another one is filled in';
    return box.some(j => !s.g[j]) ? 'another cell of this box is filled in' : 'a cell nearby is put right';
  },
  auto(s) {
    if (solved(s)) return null; if (s.up && s.at >= 0 && s.g[s.at] !== s.r[s.at]) { const [x, y] = seat(trayAt(s), s.r[s.at]); return { type: 'tap', x, y, n: s.r[s.at] }; }
    const bad = s.g.findIndex((d, i) => d && d !== s.r[i]), i = bad >= 0 ? bad : next(s); return { type: 'tap', slot: 'c' + i, n: s.r[i] };
  },

  sign(g, ink) {
    const k = [[1, 0], [0, 1], [2, 2]]; g.fillStyle = ink;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = 170 + c * 228, y = 170 + r * 228; if (k.some(([a, b]) => a === c && b === r)) { g.beginPath(); g.roundRect(x, y, 204, 204, 26); g.fill(); } else { g.strokeStyle = ink; g.lineWidth = 44; g.beginPath(); g.roundRect(x + 22, y + 22, 160, 160, 14); g.stroke(); } }
  },
};
