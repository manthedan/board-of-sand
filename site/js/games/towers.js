// Towers. A walled city seen from above by lamplight: every row and every column of plots holds towers of each height once,
// and a number on the wall says how many of them can be seen from there. A tap builds a storey; past the highest the plot is bare again.
// s: n the side; r the true heights, h what stands there now, f what cannot be changed (1 it stood there, 2 won), plot by plot;
//    c the numbers on the wall, side by side (from above, from the right, from below, from the left; 0: none); hue picks the bricks.
import { B, M, clamp, lerp, lab, mix, shade, palette, fine, fade, rr, tile, tray, text, line, easeOut } from '../lib.js';

/* ---------- sizes: plots of side p, a storey q high (in thousandths of a plot) ---------- */
const GEO = {};
for (const [n, p, q] of [[3, 254, 220], [4, 192, 194], [5, 154, 176]]) GEO[n] = { n, p, q, x: (B - n * p) / 2, y: 122, in: 12 };
const idx = slot => +slot.slice(1), spot = (G, i) => [G.x + (i % G.n) * G.p, G.y + (i / G.n | 0) * G.p];
/** Plot k of the line you look along from number j of a side: 0 is the nearest. */
const along = (n, side, j, k) => (side === 0 ? k * n + j : side === 1 ? j * n + n - 1 - k : side === 2 ? (n - 1 - k) * n + j : j * n + k);
const LINES = {}, PERMS = {};
for (const n of [3, 4, 5]) {
  LINES[n] = [0, 1, 2, 3].flatMap(side => [...Array(n).keys()].map(j => [...Array(n).keys()].map(k => along(n, side, j, k))));
  PERMS[n] = []; const go = l => { if (l.length === n) return PERMS[n].push(l); for (let d = 1; d <= n; d++) if (!l.includes(d)) go([...l, d]); }; go([]);
}
const seen = l => { let top = 0, k = 0; for (const h of l) if (h > top) { top = h; k++; } return k; };
for (const n of [3, 4, 5]) PERMS[n] = PERMS[n].map(l => ({ bits: l.map(d => 1 << d), a: seen(l), b: seen(l.slice().reverse()) }));
const lineOf = (n, side, j) => LINES[n][side * n + j];

/* ---------- dealing ---------- */
/** Look along every line, strike out what cannot be, and look again. m: what may stand on each plot, as bits. True if that settles every plot, and then there is only one city. */
function solves(n, c, m, stop) {
  const all = PERMS[n];
  for (let go = true; go;) {
    go = false;
    for (let l = 0; l < 2 * n; l++) {      // columns from above, rows from the left
      const j = l % n, side = l < n ? 0 : 3, L = lineOf(n, side, j), a = c[side * n + j], b = c[(l < n ? 2 : 1) * n + j], may = [0, 0, 0, 0, 0];
      for (const p of all) { if (a && p.a !== a || b && p.b !== b) continue; let ok = true; for (let k = 0; k < n; k++) if (!(p.bits[k] & m[L[k]])) { ok = false; break; } if (ok) for (let k = 0; k < n; k++) may[k] |= p.bits[k]; }
      for (let k = 0; k < n; k++) { const was = m[L[k]], now = was & may[k]; if (now !== was) { m[L[k]] = now; go = true; if (stop && !(now & now - 1)) return L[k]; } }
    }
  }
  return stop ? -1 : m.every(x => x && !(x & x - 1));
}
const open = n => (2 << n) - 2, start = (n, r, known) => r.map((h, i) => (known[i] ? 1 << h : open(n)));
function deal(rng, hard) {
  const n = hard < .1 ? 3 : hard < .8 ? 4 : 5, seq = () => rng.shuffle([...Array(n).keys()]); let r;
  // a square with every height once in each row and column
  for (let t = 0; !r; t++) { const rows = []; for (let k = 0; k < n; k++) { const fit = PERMS[n].filter(p => rows.every(q => q.bits.every((b, i) => b !== p.bits[i]))); if (!fit.length) break; rows.push(rng.pick(fit)); } if (rows.length === n) r = rows.flatMap(p => p.bits.map(b => 31 - Math.clz32(b))); }
  const c = LINES[n].map(L => seen(L.map(i => r[i]))), f = Array(n * n).fill(0);
  // where the numbers do not settle it, a tower stands from the start
  for (let t = 0; t < n * n; t++) { const m = start(n, r, f); if (solves(n, c, m)) break; f[rng.pick(m.map((x, i) => (x & x - 1 ? i : -1)).filter(i => i >= 0))] = 1; }
  const gift = n === 3 ? 1 : n === 4 ? Math.round(lerp(8, 1, clamp((hard - .1) / .6))) : 2, few = n === 3 ? 7 : Math.round((n === 4 ? 13 : 16) - 5 * clamp(hard)); while (f.filter(x => x).length < gift) f[rng.int(n * n)] = 1;
  let left = c.length; for (const i of rng.shuffle([...c.keys()])) { if (left <= few) break; const was = c[i]; c[i] = 0; if (solves(n, c, start(n, r, f))) left--; else c[i] = was; }
  return { n, r, h: r.map((x, i) => (f[i] ? x : 0)), f, c, hue: rng.int(40) };
}

/* ---------- reading a city ---------- */
/** Two towers of one height in a row or a column. */
const twin = (s, i) => { const { n, h } = s; if (!h[i]) return false; for (let k = 0; k < n; k++) { const a = (i / n | 0) * n + k, b = k * n + i % n; if (a !== i && h[a] === h[i] || b !== i && h[b] === h[i]) return true; } return false; };
/** What a number on the wall says of itself: 0 its line is not built yet, 1 it is right, -1 it is not. */
function verdict(s, side, j) { const L = lineOf(s.n, side, j).map(i => s.h[i]); if (L.includes(0)) return 0; return seen(L) === s.c[side * s.n + j] && new Set(L).size === s.n ? 1 : -1; }
const solved = s => s.h.every((x, i) => x === s.r[i]);

/* ---------- colours: brick, and on every storey a glaze of its own, as on the tower of Borsippa ---------- */
const looks = new Map(), HOT = '#e8502a', STONES = [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose];
function lift(tint) { const q = lab(tint); if (q[0] > .4) return tint; const along = c => { const p = lab(c); return -(q[1] * p[1] + q[2] * p[2]) / (Math.hypot(p[1], p[2]) || 1); }; return mix(tint, STONES.reduce((a, b) => (along(b) < along(a) ? b : a)), .85); }
function look(pal, hue) {
  const key = pal.tint + hue; let o = looks.get(key); if (o) return o;
  const p = palette(lift(pal.tint)), brick = mix(mix('#a8683f', p.tint, .3), M.bitumen, .14), glaze = ['#d08a55', M.malachite, mix(M.shell, '#c9a877', .3), M.lapis, M.turquoise].map(c => mix(c, p.tint, .1));
  o = { p, brick, glaze: [mix(p.tint, M.bitumen, p.dark ? .3 : .42), ...glaze], pave: mix(mix(p.tint, '#9a7a55', .4), M.bitumen, .5), field: mix(mix(p.tint, '#b89668', .5), M.bitumen, .2), wall: mix(brick, M.bitumen, .42), clue: mix(M.shell, p.tint, .16), dim: mix(brick, M.shell, .3), ink: mix(M.bitumen, p.tint, .12) };
  looks.set(key, o); return o;
}

/* ---------- building ---------- */
const RISE = 340, BACK = 108;
/** How high a tower stands at this moment, in storeys. */
function height(s, i, v, now) { const a = v && v.up && v.up[i], h = s.h[i]; if (!a || v.calm) return h; const t = clamp((now - a.t0) / RISE); if (t >= 1) return h; const e = h > a.from ? 1 - (1 - t) ** 3 * Math.cos(t * 7) : 1 - (1 - t) ** 2; return a.from + (h - a.from) * e; }
const wide = k => .94 - .064 * k;      // each storey a little narrower than the one below
/** When the city is whole its windows light up, from the plot that finished it. */
const lamps = (s, i, v, now) => { if (!solved(s)) return 0; const d = v && v.done; if (!d || v.calm) return 1; const n = s.n; return clamp((now - d.t0 - 130 * Math.hypot(i % n - d.i % n, (i / n | 0) - (d.i / n | 0))) / 400); };

export default {
  id: 'towers', name: 'Towers', age: 'Japan, 1992',
  rule: 'Every row and every column holds each height once, and a number says how many towers can be seen from there. Tap a plot to build.',
  boonRule: 'Win inside a plot and its tower stands at its true height for good.',
  keys: ['0', '1', '2', '3', '4', '5', 'Backspace', 'Delete'],
  relief: { inset: .595, bevel: 8 },
  live(s, v, now) { return !!(v.done && now - v.done.t0 < 1600); },

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), i = rng.pick(s.f.map((f, j) => (f ? -1 : j)).filter(j => j >= 0));
    s.h = s.r.map((x, j) => (j === i ? 0 : x)); return { s, home: 'c' + i };
  },

  slots(s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), e = G.p * .02;
    return s.h.map((h, i) => { const [x, y] = spot(G, i); return { id: 'c' + i, x: x + e, y: y + e, s: G.p - 2 * e, tint: K.glaze[h], label: h ? `a tower ${['', 'one storey', 'two storeys', 'three storeys', 'four storeys', 'five storeys'][h]} high` : 'a bare plot' }; });
  },

  base(g, s, pal) {
    const G = GEO[s.n], K = look(pal, s.hue), { n, p } = G, a = n * p; tray(g, K.p);
    if (g.carve) {
      g.at(-6, 9); g.fillStyle = K.pave; g.fillRect(G.x - 6, G.y - 6, a + 12, a + 12);
      // the wall is highest at the back, or the towers would hide its numbers
      const T = 26, bar = (x, y, w, h, z, k = 12) => { g.at(k > 9 ? 0 : z - 1, k > 9 ? z : 15); g.fillStyle = k > 9 ? K.wall : K.brick; rr(g, x, y, w, h, k); g.fill(); }, m = 15, step = (a + 28 - 34) / (m - 1);
      bar(G.x - 14, T, a + 28, G.y - T - 12, BACK); bar(T, G.y - 14, G.x - T - 12, a + 28, 34); bar(G.x + a + 12, G.y - 14, G.x - T - 12, a + 28, 34); bar(G.x - 14, G.y + a + 12, a + 28, B - G.y - a - 12 - T, 20);
      for (let k = 0; k < m; k++) {      // battlements, but not where a number stands
        const u = k * step, at = G.x - 14 + u, up = G.y - 14 + u, j = Math.floor((u + 3) / p), free = side => !s.c[side * n + j] || Math.abs(u + 3 - (j + .5) * p) > 63;
        if (free(0)) bar(at, T - 4, 34, 17, BACK, 4); if (free(3)) bar(T - 4, up, 17, 34, 34, 4); if (free(1)) bar(B - T - 13, up, 17, 34, 34, 4); if (free(2)) bar(at, B - T - 13, 34, 17, 20, 4);
      } g.at();
    } else { g.fillStyle = K.wall; rr(g, 26, 26, B - 52, B - 52, 26); g.fill(); g.fillStyle = K.field; g.fillRect(G.x - 8, G.y - 8, a + 16, a + 16); }
    for (let side = 0; side < 4; side++) for (let j = 0; j < n; j++) {
      const c = s.c[side * n + j]; if (!c) continue; const is = verdict(s, side, j), m = G.x + (j + .5) * p, my = G.y + (j + .5) * p;
      const [x, y, z] = side === 0 ? [m, 68, BACK] : side === 1 ? [B - 62, my, 34] : side === 2 ? [m, (G.y + a + 12 + B - 26) / 2, 20] : [62, my, 34];
      if (g.carve) {
        g.solid('towers tablet', { x, y, s: 88, z, turn: is < 0 ? .22 : 0, color: is > 0 ? mix(K.wall, M.bitumen, .3) : K.clue, rim: K.wall });
        g.solid('sudoku ' + c, { x, y, s: 104, z: z + 15, turn: is < 0 ? .22 : 0, color: is > 0 ? M.gold : is < 0 ? HOT : K.ink, glow: is > 0 ? 1.3 : is < 0 ? .7 : 0, kz: 1.1 }); continue;
      }
      g.save(); g.translate(x, y); if (is < 0) g.rotate(-.2); g.fillStyle = is > 0 ? mix(K.wall, M.bitumen, .5) : K.clue; rr(g, -38, -38, 76, 76, 14); g.fill(); if (is) { g.strokeStyle = is > 0 ? M.gold : HOT; g.lineWidth = 7; rr(g, -36, -36, 72, 72, 13); g.stroke(); }
      text(g, String(c), 0, -1, 72, is > 0 ? M.gold : is < 0 ? shade(HOT, -.1) : K.ink, { weight: 800 }); g.restore();
    }
  },

  cell(g, s, k, pal, v, now) {
    const K = look(pal, s.hue), i = idx(k.id), G = GEO[s.n], h = height(s, i, v, now), q = G.q, up = Math.ceil(h - .001);
    if (!g.carve) { if (!fine(g, B, 34)) { g.fillStyle = K.pave; g.fillRect(45, 45, 910, 910); return; } tile(g, 20, 20, 960, 960, K.pave, i, 30); if (!s.h[i] && fine(g, 40, 1.4)) { g.strokeStyle = mix(K.pave, K.p.ink, .22); g.lineWidth = 14; rr(g, 90, 90, 820, 820, 20); g.stroke(); } return; }
    g.solid('towers plot', { color: mix(K.pave, K.brick, .35), rim: K.brick, z: 0 }); if (!up) { g.top = g.brim = 26; return; }
    const bad = twin(s, i), lit = lamps(s, i, v, now);
    for (let j = 0; j < up; j++) {      // the topmost comes up out of the one below
      const z = 20 + q * Math.min(j, h - 1), w = 1000 * wide(j), roof = j === up - 1, turn = bad ? .13 : 0; if (z < 20 - q) continue;
      g.solid('towers storey', { s: w, z, turn, kz: q / w, color: shade(K.brick, ((i * 7 + j * 3) % 5 - 2) * .008), rim: K.glaze[j + 1] });
      g.solid('towers windows', { s: w, z, turn, kz: q / w, color: lit > .02 ? mix(M.bitumen, '#ffc56b', lit) : M.bitumen, glow: 2.4 * lit });
      if (roof) { g.solid('towers crown', { s: w, z: z + q, turn, kz: 1, color: bad ? HOT : K.glaze[j + 1], rim: K.brick, glow: bad ? .9 : 0 }); if (s.f[i]) g.solid('towers horns', { s: w, z: z + q, turn, color: s.f[i] > 1 ? M.gold : K.clue, glow: s.f[i] > 1 ? .35 : 0 }); }
    }
    g.top = g.brim = 20 + q * h + 8;
  },
  face(g, s, k, pal, v, now) {
    if (g.carve) return; const K = look(pal, s.hue), i = idx(k.id), h = height(s, i, v, now), up = Math.ceil(h - .001), bad = twin(s, i); if (!up) return;
    if (!fine(g, B, 34)) { for (let j = 0; j < up; j++) { const o = 30 + j * 95; g.fillStyle = bad && j === up - 1 ? HOT : K.glaze[j + 1]; g.fillRect(o, o, B - 2 * o, B - 2 * o); } return; }      // far away: no board on the roof
    // from above: one terrace for each storey, lighter the higher it lies, with a rim of its glaze and in the shadow of the next
    const O = 34, W = 74, top = O + up * W; g.fillStyle = mix(M.bitumen, K.pave, .25); g.fillRect(O + 30, B - O, B - 2 * O - 8, 22); g.fillRect(B - O, O + 30, 22, B - 2 * O - 8);
    for (let j = 0; j < up; j++) {
      const o = O + j * W, t = j === up - 1 ? h - j : 1, z = B - 2 * o; fade(g, t, () => {
        g.lineWidth = W; g.strokeStyle = shade(K.brick, -.06 + .055 * j); g.strokeRect(o + W / 2, o + W / 2, z - W, z - W);
        if (fine(g, W, 3)) { g.fillStyle = shade(K.brick, -.2 + .04 * j); g.fillRect(o, o + z - 16, z, 16); g.fillRect(o + z - 16, o, 16, z); if (j < up - 1) { const a = o + W - 8; g.fillRect(a + 26, B - a - 8, B - 2 * a - 18, 18); g.fillRect(B - a - 8, a + 26, 18, B - 2 * a - 18); } }
        g.lineWidth = 20; g.strokeStyle = bad && j === up - 1 ? HOT : K.glaze[j + 1]; g.strokeRect(o + 14, o + 14, z - 28, z - 28);
      });
    }
    const o = top - 6; g.lineWidth = 22; g.strokeStyle = bad ? HOT : K.glaze[up]; g.strokeRect(o, o, B - 2 * o, B - 2 * o); if (bad) for (const [x, y] of [[O, O], [B - O, O], [O, B - O], [B - O, B - O]]) line(g, [[x, y], [x + Math.sign(B / 2 - x) * (top - O), y + Math.sign(B / 2 - y) * (top - O)]], 30, HOT);
    if (s.f[i]) { g.fillStyle = s.f[i] > 1 ? M.gold : K.clue; for (const [x, y] of [[14, 14], [B - 124, 14], [14, B - 124], [B - 124, B - 124]]) { rr(g, x, y, 110, 110, 20); g.fill(); } }
    if (lamps(s, i, v, now) > .5) { g.strokeStyle = M.gold; g.lineWidth = 16; g.strokeRect(top + 14, top + 14, B - 2 * top - 28, B - 2 * top - 28); }
  },

  /** In the round a wall belongs to its tower as much as the roof does. */
  pick3(st, core, x, y) {
    const { s, v } = core, G = GEO[s.n], c = st.cam, i4 = st.rail3(c.place, c.slot, c.t).invert(), ray = st.ray(x, y), o = ray.origin.clone().applyMatrix4(i4), d = ray.direction.clone().transformDirection(i4); let best = null, near = 1e9;
    for (let i = 0; i < s.n * s.n; i++) {
      const [px, py] = spot(G, i), h = .001 * G.p * (.02 + G.q * height(s, i, v, st.now) / 1000), e = s.h[i] ? .07 * G.p : 0, lo = [(px + e) / 1000 - .5, .5 - (py + G.p - e) / 1000, 0], hi = [(px + G.p - e) / 1000 - .5, .5 - (py + e) / 1000, h]; let a = 0, b = 1e9;
      ['x', 'y', 'z'].forEach((k, q) => { const u = (lo[q] - o[k]) / d[k], w = (hi[q] - o[k]) / d[k]; a = Math.max(a, Math.min(u, w)); b = Math.min(b, Math.max(u, w)); });
      if (a <= b && a < near) { near = a; best = 'c' + i; }
    }
    return best;
  },

  /* ---------- playing ---------- */
  act(s, a, ctx) {
    const G = GEO[s.n]; let i = -1, h;
    if (a.type === 'key') { const at = a.cursor || a.hover; h = +a.key || 0; if (!at || h > s.n) return false; i = idx(at); if (h === s.h[i]) return false; }
    else if (a.type !== 'tap') return false;
    else if (a.slot) i = idx(a.slot);
    else { const c = Math.floor((a.x - G.x) / G.p), r = Math.floor((a.y - G.y) / G.p); if (c >= 0 && r >= 0 && c < s.n && r < s.n) i = r * s.n + c; }
    if (i < 0) return false; if (s.f[i]) { ctx.sound('no'); return false; }
    this.build(s, i, h ?? (s.h[i] + 1) % (s.n + 1), ctx); return true;
  },
  build(s, i, h, ctx) {
    const n = s.n, v = ctx.v || {}, was = this.met(s); (v.up ||= {})[i] = { from: height(s, i, v, ctx.now), t0: ctx.now }; s.h[i] = h;
    if (solved(s)) v.done = { i, t0: ctx.now + 200 }; const now = this.met(s); ctx.sound(now.some(k => !was.includes(k)) ? 'clear' : h ? 'place' : 'slide', { v: .7 });
  },
  /** The numbers on the wall that are right. */
  met(s) { return s.c.map((c, k) => (c && verdict(s, k / s.n | 0, k % s.n) > 0 ? k : -1)).filter(k => k >= 0); },
  status: s => (solved(s) ? 'won' : null),

  boon(s, id, ctx) {
    const n = s.n, i = idx(id), far = k => (k % n - i % n) ** 2 + ((k / n | 0) - (i / n | 0)) ** 2, high = h => ['', 'one storey', 'two storeys', 'three storeys', 'four storeys', 'five storeys'][h];
    if (s.h[i] !== s.r[i]) { const had = s.h[i]; s.f[i] = 2; this.build(s, i, s.r[i], ctx); return had ? `This tower takes its true height, ${high(s.r[i])}, and stays.` : `A tower ${high(s.r[i])} high rises here, and it stays.`; }
    if (!s.f[i]) s.f[i] = 2; const j = s.h.map((_, k) => k).filter(k => s.h[k] !== s.r[k]).sort((a, b) => far(a) - far(b))[0]; if (j === undefined) return 'Every tower was right already.';
    s.f[j] = 2; this.build(s, j, s.r[j], ctx); return `This tower was right, so the nearest one that was not is now ${high(s.r[j])} high.`;
  },
  stake(s, id) {      // must not tell whether a tower of yours is right
    const i = idx(id), left = s.h.filter((h, k) => h !== s.r[k]).length; if (left === 1 && !s.h[i]) return 'the last tower rises';
    return s.f[i] ? 'the nearest tower that is not right yet takes its true height' : s.h[i] ? 'this tower stands at its true height, or if it does, the nearest other one' : 'a tower of the right height rises here';
  },
  auto(s) {
    if (solved(s)) return null; const { n, r, h, c } = s, on = h.findIndex((x, i) => x && x !== r[i] && !s.f[i]); let i = on;
    if (i < 0) { const m = start(n, r, h.map(x => x > 0)); i = solves(n, c, m, true); while (i >= 0 && h[i]) i = solves(n, c, m, true); if (i < 0) i = h.findIndex(x => !x); }
    return { type: 'tap', slot: 'c' + i };
  },

  sign(g, ink) { g.fillStyle = ink; [[150, 640, 190, 220], [405, 180, 190, 680], [660, 420, 190, 440]].forEach(([x, y, w, h]) => { g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill(); for (const k of [0, 1, 2]) { g.beginPath(); g.roundRect(x - 14 + k * 78, y - 52, 62, 80, 8); g.fill(); } }); },
};
