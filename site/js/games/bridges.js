// Bridges. Islands in dark water, each with a number: so many bridges it wants. They run straight, never cross, two side by side at the most,
// and in the end one can walk from every island to every other.
import { M, clamp, mix, shade, tray, disc, ring, line, text, fine, fade } from '../lib.js';
import { made, settle } from '../stage/place.js';

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], DIRS = ['right', 'down', 'left', 'up'];
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/* The board: n: so many places across. i: islands [column, row, bridges wanted]. l: lanes between islands that see each other,
   [island, island, bridges as they belong, bridges now, 1 if they stay]. on: the island you have tapped, or -1. o: how far all is moved to lie in the middle. */
const [A, C, WANT, NOW, KEEP] = [0, 1, 2, 3, 4];

const chance = (a, b = 0) => ((Math.imul(a * 73 + b * 1291 + 11, 2654435761) >>> 8) % 1000) / 1000;      // always the same for the same place

/* ---------- who sees whom, and what is in the way ---------- */
/** Lanes between islands with nothing between them, first to the right and then down from each. */
function lanes(n, isles) {
  const at = new Map(isles.map(([c, r], i) => [r * n + c, i])), out = [];
  isles.forEach(([c, r], i) => { for (let d = 0; d < 2; d++) for (let k = 1; ; k++) { const x = c + DX[d] * k, y = r + DY[d] * k; if (x >= n || y >= n) break; const j = at.get(y * n + x); if (j !== undefined) { out.push([i, j, 0, 0, 0]); break; } } });
  return out;
}
/** Does one lane run across the other? */
function cross(isles, p, q) {
  const [a, b] = [isles[p[A]], isles[p[C]]], [c, d] = [isles[q[A]], isles[q[C]]], flat = a[1] === b[1]; if (flat === (c[1] === d[1])) return false;
  const [h0, h1, v0, v1] = flat ? [a, b, c, d] : [c, d, a, b], x = v0[0], y = h0[1]; return x > h0[0] && x < h1[0] && y > v0[1] && y < v1[1];
}
const clash = s => s.l.map((p, i) => s.l.flatMap((q, j) => (i !== j && cross(s.i, p, q) ? [j] : [])));
const sum = (s, i, k = NOW) => s.l.reduce((a, e) => a + (e[A] === i || e[C] === i ? e[k] : 0), 0);
/** How many islands one can reach on foot from the first one. */
function walk(s, k = NOW) {
  const on = new Uint8Array(s.i.length), q = [0]; on[0] = 1;
  for (let h = 0; h < q.length; h++) for (const e of s.l) if (e[k]) { const o = e[A] === q[h] ? e[C] : e[C] === q[h] ? e[A] : -1; if (o >= 0 && !on[o]) { on[o] = 1; q.push(o); } }
  return q.length;
}

/* ---------- is there one answer, and can it be found by thinking? ---------- */
function solver(s) {
  const X = clash(s), N = s.i.length, E = s.l.length, at = s.i.map((_, i) => s.l.flatMap((e, k) => (e[A] === i || e[C] === i ? [k] : []))), need = s.i.map(i => i[2]);
  /** Narrow every lane between the fewest and the most bridges it can have. false: it cannot be. */
  const think = (lo, hi) => {
    for (let go = true; go;) {
      go = false;
      for (let i = 0; i < N; i++) {
        let l = 0, h = 0; for (const e of at[i]) { l += lo[e]; h += hi[e]; } if (l > need[i] || h < need[i]) return false; if (l === h) continue;
        for (const e of at[i]) { const a = need[i] - (h - hi[e]), b = need[i] - (l - lo[e]); if (a > lo[e]) { h += 0; l += a - lo[e]; lo[e] = a; go = true; } if (b < hi[e]) { h -= hi[e] - b; hi[e] = b; go = true; } if (lo[e] > hi[e]) return false; }
      }
      for (let e = 0; e < E; e++) if (lo[e]) for (const x of X[e]) if (hi[x]) { if (lo[x]) return false; hi[x] = 0; go = true; }
    }
    // islands that have all they want and cannot reach the rest
    const on = new Uint8Array(N), q = []; for (let i = 0; i < N; i++) if (!on[i]) { q.length = 0; q.push(i); on[i] = 1; let open = false; for (let h = 0; h < q.length; h++) for (const e of at[q[h]]) { if (hi[e] > lo[e]) open = true; if (!lo[e]) continue; const o = s.l[e][A] === q[h] ? s.l[e][C] : s.l[e][A]; if (!on[o]) { on[o] = 1; q.push(o); } } if (!open && q.length < N) return false; }
    return true;
  };
  const fresh = () => [new Int8Array(E), new Int8Array(E).map((_, e) => Math.min(2, need[s.l[e][A]], need[s.l[e][C]]))];
  /** 1: it follows step by step. 2: it follows if you look one step ahead. 0: neither. */
  const depth = () => {
    const [lo, hi] = fresh(); if (!think(lo, hi)) return 0; if (lo.every((x, e) => x === hi[e])) return 1;
    for (let go = true; go;) { go = false; for (let e = 0; e < E; e++) for (const end of [lo, hi]) if (lo[e] < hi[e]) { const L = lo.slice(), H = hi.slice(); if (end === lo) H[e] = lo[e]; else L[e] = hi[e]; if (!think(L, H)) { if (end === lo) lo[e]++; else hi[e]--; if (!think(lo, hi)) return 0; go = true; } } }
    return lo.every((x, e) => x === hi[e]) ? 2 : 0;
  };
  /** Up to two answers. */
  const count = () => { let k = 0, left = 300; const go = (lo, hi) => { if (k > 1 || !left--) return; if (!think(lo, hi)) return; const e = lo.findIndex((x, i) => x < hi[i]); if (e < 0) { k++; return; } for (let v = hi[e]; v >= lo[e]; v--) { const L = lo.slice(), H = hi.slice(); L[e] = H[e] = v; go(L, H); } }; go(...fresh()); return left > 0 ? k : 9; };
  return { depth, count };
}

/* ---------- making a sea ---------- */
function deal(rng, hard) {
  const n = hard < .3 ? 5 : hard < .62 ? 6 : 7, want = clamp(Math.round(5 + hard * 8 + rng.f() * 1.6 - .5), 5, 13);
  for (let t = 0; ; t++) {
    const isles = [[rng.int(n), rng.int(n)]], sea = new Uint8Array(n * n), links = new Map(); sea[isles[0][1] * n + isles[0][0]] = 1;
    for (let k = 0; k < 90 && isles.length < want; k++) {
      const a = rng.int(isles.length), d = rng.int(4), far = 2 + (rng.chance(.4) ? 1 : 0) + (rng.chance(.12) ? 1 : 0), [c, r] = isles[a], x = c + DX[d] * far, y = r + DY[d] * far;
      if (x < 0 || y < 0 || x >= n || y >= n) continue; let free = true; for (let q = 1; q <= far; q++) if (sea[(r + DY[d] * q) * n + c + DX[d] * q]) free = false;
      for (let e = 0; e < 4; e++) { const u = x + DX[e], w = y + DY[e]; if (u >= 0 && w >= 0 && u < n && w < n && sea[w * n + u] === 1) free = false; } if (!free) continue;
      for (let q = 1; q < far; q++) sea[(r + DY[d] * q) * n + c + DX[d] * q] = 2; sea[y * n + x] = 1; links.set(a * 32 + isles.length, rng.chance(.42) ? 2 : 1); isles.push([x, y]);
    }
    if (isles.length < want - (t > 20)) continue;
    const order = isles.map((_, i) => i).sort((a, b) => isles[a][1] - isles[b][1] || isles[a][0] - isles[b][0]), name = []; order.forEach((o, i) => { name[o] = i; });
    const lo = [0, 1].map(k => Math.min(...isles.map(i => i[k]))), wide = [0, 1].map(k => Math.max(...isles.map(i => i[k])) - lo[k] + 1), m = Math.max(...wide);      // no empty water at the sides
    const s = { n: m, o: wide.map(k => (m - k) / 2), i: order.map(o => [isles[o][0] - lo[0], isles[o][1] - lo[1]]), l: [], on: -1 }; s.l = lanes(m, s.i);
    for (const [k, v] of links) { const a = name[k >> 5], b = name[k & 31]; s.l.find(e => (e[A] === a && e[C] === b) || (e[A] === b && e[C] === a))[WANT] = v; }
    for (const e of rng.shuffle(s.l)) if (!e[WANT] && rng.chance(.34) && !s.l.some(q => q[WANT] && cross(s.i, e, q))) e[WANT] = rng.chance(.3) ? 2 : 1;      // and a way round here and there
    s.i = s.i.map(([c, r], i) => [c, r, sum(s, i, WANT)]);
    const S = solver(s), d = S.depth(); if (hard < .4 ? d === 1 : hard < .72 ? d : d === 2 || (t > 30 && d) || (!d && S.count() === 1)) return s;
  }
}

/* ---------- where things lie ---------- */
const EDGE = 52, sea = n => { const p = (1000 - 2 * EDGE) / n; return { p, s: Math.min(172, p * .828) }; };
const mid = (s, i) => { const { p } = sea(s.n), [c, r] = s.i[i]; return [EDGE + (c + s.o[0] + .5) * p, EDGE + (r + s.o[1] + .5) * p]; };
/** A lane as it lies: from shore to shore. */
function span(s, e) { const w = sea(s.n).s / 2, [x0, y0] = mid(s, e[A]), [x1, y1] = mid(s, e[C]), flat = y0 === y1; return { flat, x: flat ? x0 + w : x0, y: flat ? y0 : y0 + w, len: (flat ? x1 - x0 : y1 - y0) - 2 * w }; }
const full = (s, i) => sum(s, i) - s.i[i][2], done = s => s.i.every((_, i) => !full(s, i)) && walk(s) === s.i.length;
const wrong = (s, i) => s.l.some(e => (e[A] === i || e[C] === i) && e[NOW] !== e[WANT]);
const shore = (s, i, d) => s.l.findIndex(e => { const flat = s.i[e[A]][1] === s.i[e[C]][1]; return flat === !(d & 1) && (d < 2 ? e[A] === i : e[C] === i); });

/* ---------- how it moves ----------
   `v.work` remembers the bridges that were seen last. A lane that has changed since is built from one shore to the other, or goes down. */
const STONE = 42, FALL = 230, DOWN = 340;
const stones = len => Math.round(len / 24);
function work(s, v = {}, now = 0) {
  const w = v.work, key = s.l.map(e => e[NOW]).join(''); if (w && w.key === key && w.at.length === s.l.length) return w;
  if (!w || w.at.length !== s.l.length) return v.work = { key, b: s.l.map(e => e[NOW]), at: s.l.map(() => null), lit: s.i.map((_, i) => (full(s, i) ? 0 : 1)), until: 0 };
  s.l.forEach((e, k) => {
    if (e[NOW] === w.b[k]) return; const up = e[NOW] > w.b[k], T = up ? stones(span(s, e).len) * STONE + FALL : DOWN; if (!v.calm) { w.at[k] = { t0: now, was: w.b[k], back: v.from === e[C] }; w.until = Math.max(w.until, now + T); } w.b[k] = e[NOW];
  });
  s.i.forEach((_, i) => { const f = !full(s, i), t = (w.until + 40) / 1000; if (f !== w.lit[i] > 0) w.lit[i] = f ? (v.calm ? 1 : t) : -(v.calm ? 0 : now / 1000); });
  w.key = key; return w;
}
/** The bridges of a lane one by one: which there are, and how far each has come: k from 0 to 1. */
function each(s, k, w, now) {
  const e = s.l[k], j = w.at[k], T = stones(span(s, e).len) * STONE + FALL, o = [];
  const up = j && now < j.t0 + T && e[NOW] > j.was, down = j && now < j.t0 + DOWN && e[NOW] < j.was, n = down ? j.was : e[NOW];
  for (let i = 0; i < n; i++) o.push({ side: n < 2 ? 0 : i ? 1 : -1, t: down ? (i >= e[NOW] ? now - j.t0 : -1) : up && i >= j.was ? now - j.t0 : -1, down: !!down, back: j?.back });
  return o;
}

/* ---------- colours ---------- */
const KIN = [M.lapis, M.shell, M.carnelian, M.turquoise, M.amethyst, M.slate, M.jasper, M.rose];
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o;
  o = {
    sea: mix(M.bitumen, mix(M.lapis, M.turquoise, .45), .46), wave: mix(M.bitumen, mix(M.lapis, M.turquoise, .6), .74), shoal: mix(M.bitumen, M.turquoise, .62), deep: mix(M.bitumen, M.lapis, .16), trunk: mix(M.jasper, M.bitumen, .2),
    stone: mix(M.shell, M.jasper, .14), edge: mix(M.shell, M.bitumen, .56), rail: mix(M.shell, M.slate, .4), pier: mix(mix(M.shell, M.jasper, .2), M.bitumen, .34), cope: mix(mix(M.shell, M.jasper, .12), M.bitumen, .10), bowl: mix(M.bitumen, M.slate, .3), deck: mix(mix(M.shell, M.jasper, .16), M.bitumen, .22), glaze: M.turquoise, wall: mix(M.shell, pal.tint, .25),
    dais: mix(M.bitumen, M.slate, .16), num: M.shell, well: mix(M.malachite, M.bitumen, .30), bad: M.carnelian, glow: mix(M.turquoise, M.shell, .4), reed: mix(M.malachite, M.shell, .2),
    isle: KIN.map(k => mix(k, pal.tint, .22)),
  };
  looks.set(pal.tint, o); return o;
}

/** In stone: how high the water stands, and how high the islands stand above it. */
const SEA = 66, STAND = 46;

/* ---------- flat ---------- */
const WIDE = 38, APART = 25;
/** One bridge from shore to shore, k of it built. */
function plank(g, L, x, y, len, k, back, keep, sink) {
  g.save(); if (back) { g.translate(x + len, y); g.scale(-1, 1); } else g.translate(x, y); const n = stones(len), to = len * k;
  fade(g, 1 - sink, () => {
    g.fillStyle = keep ? L.glaze : L.edge; g.fillRect(-7, -WIDE / 2, to + 7 + (k === 1 ? 7 : 0), WIDE); g.fillStyle = L.stone; g.fillRect(-7, -WIDE / 2 + 7, to + 7 + (k === 1 ? 7 : 0), WIDE - 14);
    if (fine(g, 24, 9)) { g.fillStyle = L.edge; for (let i = 1; i < n; i++) if (i / n < k) g.fillRect(i * len / n - 1.5, -WIDE / 2 + 7, 3, WIDE - 14); }
  });
  g.restore();
}
const across = (g, q, f) => { g.save(); g.translate(q.x, q.y); if (!q.flat) { g.rotate(Math.PI / 2); g.scale(1, -1); } f(); g.restore(); };

export default {
  id: 'bridges', name: 'Bridges', age: 'Japan, 1990',
  rule: 'Tap an island, then another in line with it, to build a bridge; twice for two. Join them all, each with as many bridges as its number.',
  boonRule: 'Win inside an island and all its bridges are built as they belong.',
  relief: { tile: 60, inset: .95 }, dusk: .3,
  sign(g, ink) {
    g.strokeStyle = ink; g.lineWidth = 78; g.lineCap = 'butt'; g.beginPath(); g.arc(500, 640, 210, Math.PI, 0); g.stroke();
    for (const x of [190, 810]) { g.fillStyle = ink; g.beginPath(); g.roundRect(x - 120, 400, 240, 240, 34); g.fill(); } line(g, [[190, 430], [810, 430]], 74, ink, 'butt');
    { const y = 745; g.strokeStyle = ink; g.lineWidth = 52; g.lineCap = 'round'; g.beginPath(); g.moveTo(110, y); for (let i = 0; i < 4; i++) g.quadraticCurveTo(207 + i * 195, y + (i % 2 ? -62 : 62), 305 + i * 195, y); g.stroke(); }
  },

  init(rng, { hard }) { return deal(rng, hard); },
  /** All the bridges stand but those of one island. */
  near(rng, { hard }) {
    const s = deal(rng, hard); for (const e of s.l) e[NOW] = e[WANT];
    const h = rng.shuffle(s.i.map((_, i) => i)).sort((a, b) => s.i[b][2] - s.i[a][2])[rng.int(3)]; for (const e of s.l) if (e[A] === h || e[C] === h) e[NOW] = 0;
    return { s, home: 'i' + h };
  },

  slots(s, pal) {
    const { s: w } = sea(s.n), L = look(pal);
    return s.i.map(([c, r, need], i) => {
      const [x, y] = mid(s, i), f = full(s, i), h = Math.floor(chance(c * 7 + r * 31 + need, s.n * 5) * KIN.length);
      return { id: 'i' + i, x: x - w / 2, y: y - w / 2, s: w, tint: L.isle[(h + i * 3) % KIN.length], label: f > 0 ? 'an island with too many bridges' : f ? `an island that wants ${WORD[need]} bridge${need > 1 ? 's' : ''}` : 'an island with all its bridges' };
    });
  },
  live(s, v, now) { return !v.calm && (!!v.work && now < v.work.until + 60 || !!v.no && now - v.no.t0 < 380); },
  base(g, s, pal, v, now = 0) {
    const L = look(pal), w = work(s, v, now); if (g.carve) return this.carved(g, s, pal, v, now, L, w);
    tray(g, pal); g.fillStyle = L.sea; g.beginPath(); g.roundRect(26, 26, 948, 948, 26); g.fill(); const { p, s: S } = sea(s.n);
    if (fine(g, 60, 9)) for (let r = 0; r < s.n; r++) for (let c = 0; c < s.n; c++) {      // still water: a line of light here and there
      const h = chance(c * 13 + r, s.n + 3), x = EDGE + (c + .22 + h * .3) * p, y = EDGE + (r + .3 + .5 * chance(r * 17 + c, 5)) * p; if (h > .72) continue; g.strokeStyle = L.wave; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 9, x + 28, y); g.quadraticCurveTo(x + 42, y + 9, x + 56, y); g.stroke();
    }
    for (let i = 0; i < s.i.length; i++) { const [x, y] = mid(s, i), q = S / 2 + 11; g.fillStyle = L.shoal; g.beginPath(); g.roundRect(x - q, y - q, 2 * q, 2 * q, 30); g.fill(); }
    if (s.on >= 0) for (const k of this.open(s, s.on)) { const q = span(s, s.l[k]), n = Math.round(q.len / 34); across(g, q, () => { for (let i = 0; i < n; i++) disc(g, (i + .5) * q.len / n, 0, 6.5, L.glow); }); }
    s.l.forEach((e, k) => { const q = span(s, e), no = v?.no?.e === k && !v.calm ? now - v.no.t0 : 1e9, shift = no < 380 ? Math.sin(no / 24) * 5 * (1 - no / 380) : 0;
      for (const b of each(s, k, w, now)) across(g, q, () => plank(g, L, 0, b.side * APART + shift, q.len, b.t < 0 || b.down ? 1 : clamp(b.t / (stones(q.len) * STONE)), b.back, e[KEEP], b.down ? clamp(b.t / DOWN) : 0)); });
  },
  cell(g, s, slot, pal, v, now = 0) {
    const i = +slot.id.slice(1); if (g.carve) return this.isle(g, s, slot, i, pal, v, now); g.fillStyle = shade(slot.tint, -.10); g.beginPath(); g.roundRect(0, 0, 1000, 1000, 130); g.fill(); if (fine(g, 100, 4)) { g.fillStyle = slot.tint; g.beginPath(); g.roundRect(36, 36, 928, 928, 104); g.fill(); }
  },
  face(g, s, slot, pal, v, now = 0) {
    const i = +slot.id.slice(1), L = look(pal), f = full(s, i), on = s.on === i; if (g.carve) return this.number(g, s, slot, i, pal, v, now);
    if (on) { g.strokeStyle = L.glow; g.lineWidth = 80; g.beginPath(); g.roundRect(-10, -10, 1020, 1020, 150); g.stroke(); }
    disc(g, 500, 500, 350, f > 0 ? L.bad : f ? L.dais : L.well); if (fine(g, 100, 5)) ring(g, 500, 500, 318, 22, f > 0 ? mix(L.bad, M.shell, .5) : f ? mix(L.dais, M.shell, .4) : mix(L.well, M.shell, .6));
    text(g, String(s.i[i][2]), 500, 500, 560, f ? L.num : mix(L.num, M.malachite, .12), { weight: 800 });
  },

  /* The same in stone (stage/models-f.js). Everything that stands in the water has a twin hanging under it: that is what the water shows. */
  carved(g, s, pal, v, now, L, w) {
    g.fillStyle = L.deep; g.fillRect(0, 0, 1000, 1000); g.solid(made('bridges quay'), { z: 0, color: L.edge, rim: L.pier }); g.solid(made('bridges deep'), { z: 3, color: L.deep }); g.solid(made('bridges sea'), { z: SEA, color: L.deep }); const { s: S } = sea(s.n);
    if (s.on >= 0) for (const k of this.open(s, s.on)) { const q = span(s, s.l[k]), n = Math.round(q.len / 34); for (let i = 0; i < n; i++) { const a = (i + .5) * q.len / n; g.solid(made('bridges float'), { x: q.x + (q.flat ? a : 0), y: q.y + (q.flat ? 0 : a), z: SEA, color: L.glow, glow: 1.4 }); } }
    s.l.forEach((e, k) => {
      const q = span(s, e), n = stones(q.len), len = Math.round(q.len), no = v?.no?.e === k && !v.calm ? now - v.no.t0 : 1e9, shift = no < 380 ? Math.sin(no / 24) * 5 * (1 - no / 380) : 0, turn = q.flat ? 0 : -Math.PI / 2, paint = { turn, color: L.deck, rim: e[KEEP] ? L.glaze : L.pier };
      for (const b of each(s, k, w, now)) {
        const off = b.side * APART + shift, x = q.x + (q.flat ? q.len / 2 : off), y = q.y + (q.flat ? off : q.len / 2);
        if (b.t < 0) { g.solid(made('bridges span ' + len), { ...paint, x, y, z: SEA }); g.solid(made('bridges span ' + len + '~'), { ...paint, x, y, z: SEA }); continue; }
        if (b.down) { const t = b.t / DOWN; g.solid(made('bridges span ' + len), { ...paint, x, y, z: SEA - 74 * t * t, tilt: .05 * t }); continue; }
        for (let i = 0; i < n; i++) { const t = (b.t - (b.back ? n - 1 - i : i) * STONE) / FALL; if (t <= 0) continue; const up = 86 * (1 - settle(t)); g.solid(made(`bridges span ${len}/${i}`), { ...paint, x, y, z: SEA + up }); if (t > .6) g.solid(made(`bridges span ${len}/${i}~`), { ...paint, x, y, z: SEA - up }); }
      }
    });
  },
  isle(g, s, slot, i, pal, v, now) {
    const L = look(pal), k = 1000 / slot.s, z = SEA * k, kz = STAND / 340 * k, h = chance(i * 5 + s.i[i][0], s.i[i][1]), turn = Math.floor(h * 4) * Math.PI / 2, o = { z, kz, turn, color: mix(L.pier, slot.tint, .12), rim: L.cope }, lit = v?.work?.lit[i] ?? 0;
    g.solid(made('bridges shoal'), { z: z + 4, color: L.shoal, turn }); g.solid(made('bridges isle ' + i % 2), o); g.solid(made('bridges isle ' + i % 2 + '~'), o); g.solid(made('bridges reeds'), { ...o, color: L.reed, rim: L.trunk }); if (h > .4) g.solid(made('bridges reeds'), { ...o, turn: turn + Math.PI * (h > .7 ? 1 : .5), color: L.reed, rim: L.trunk });
    g.top = (SEA + STAND) * k; g.at(g.top - 60, 60); g.fillStyle = mix(slot.tint, M.bitumen, .16); g.beginPath(); g.roundRect(62, 62, 876, 876, 40); g.fill(); g.at(); const c = [964, 36], f = { x: c[0], y: c[1], z: g.top - 6 }; g.solid(made('bridges lamp'), { ...f, color: L.bowl, rim: L.pier });
    if (lit > 0) { g.solid('flame', { ...f, z: g.top + 118, s: 620, glow: lit }); g.solid('pool', { ...f, z: g.top + 4, s: 620, glow: lit }); } else if (lit < 0 && now / 1000 + lit < 4) { g.solid('flame', { ...f, z: g.top + 118, s: 620, glow: lit }); g.solid('smoke', { ...f, z: g.top + 118, s: 620, glow: -lit }); }
  },
  number(g, s, slot, i, pal, v) {
    const L = look(pal), f = full(s, i), z = (SEA + STAND) * 1000 / slot.s + 1, on = s.on === i; g.solid(made('bridges dais'), { z, color: f > 0 ? L.bad : f ? L.dais : L.well, rim: on ? L.glow : L.stone, glow: 0 }); if (on) g.solid(made('bridges ring'), { z, color: L.glow, glow: 1.9 });
    g.at(z + 74, 34); text(g, String(s.i[i][2]), 500, 500, 600, L.num, { weight: 800 }); g.at(); g.top = z + 250;      // the pearl that marks your own cell floats clear of the number
  },

  /** Lanes from an island on which something could still be built. */
  open(s, i) { const X = clash(s); return s.l.flatMap((e, k) => ((e[A] === i || e[C] === i) && !e[KEEP] && !X[k].some(x => s.l[x][NOW]) ? [k] : [])); },
  /** One bridge, two, none. */
  turn(s, k, from, ctx) {
    const e = s.l[k], bar = clash(s)[k].find(x => s.l[x][NOW]), was = s.on; work(s, ctx.v, ctx.now);
    if (e[KEEP] || (!e[NOW] && bar !== undefined)) { ctx.v.no = { e: e[KEEP] ? k : bar, t0: ctx.now }; ctx.sound('no'); s.on = -1; return was >= 0; }
    e[NOW] = (e[NOW] + 1) % 3; s.on = -1; ctx.v.from = from; ctx.sound(!e[NOW] ? 'drop' : !full(s, e[A]) || !full(s, e[C]) ? 'clear' : 'place'); return true;
  },
  act(s, a, ctx) {
    const i = a.slot ? +a.slot.slice(1) : -1;
    if (a.type === 'swipe') { const k = i < 0 ? -1 : shore(s, i, DIRS.indexOf(a.dir)); if (k >= 0) return this.turn(s, k, i, ctx); ctx.sound('no'); return false; }
    if (a.type !== 'tap') return false;
    if (i < 0) {      // a tap on the water between two islands, or on a bridge
      const near = s.l.flatMap((e, k) => { const q = span(s, e), u = (q.flat ? a.x - q.x : a.y - q.y) / q.len, d = Math.abs(q.flat ? a.y - q.y : a.x - q.x); return u > (e[NOW] ? .06 : .22) && u < (e[NOW] ? .94 : .78) && d < (e[NOW] > 1 ? 52 : 34) ? [[k, d - 60 * !!e[NOW]]] : []; }).sort((p, q) => p[1] - q[1]);
      return near.length ? this.turn(s, near[0][0], s.on, ctx) : false;
    }
    if (s.on === i) { s.on = -1; ctx.sound('tick'); return true; }
    const k = s.on < 0 ? -1 : s.l.findIndex(e => (e[A] === i && e[C] === s.on) || (e[C] === i && e[A] === s.on)); if (k >= 0) return this.turn(s, k, s.on, ctx);
    s.on = i; ctx.sound('tick'); return true;
  },
  status(s) { return done(s) ? 'won' : null; },
  /** The island whose bridges a win inside island i builds: itself, or if they stand as they belong the nearest that lacks some. */
  heir(s, i) { if (wrong(s, i)) return i; const d = j => (s.i[i][0] - s.i[j][0]) ** 2 + (s.i[i][1] - s.i[j][1]) ** 2; return s.i.map((_, j) => j).filter(j => wrong(s, j)).sort((a, b) => d(a) - d(b) || a - b)[0] ?? -1; },
  boon(s, id, ctx) {
    const i = +id.slice(1), j = this.heir(s, i), X = clash(s); s.on = -1; if (j < 0) return 'Every bridge stood already.'; work(s, ctx.v, ctx.now); let gone = 0;
    s.l.forEach((e, k) => { const at = e[A] === j || e[C] === j; if (at || ((e[A] === i || e[C] === i) && e[NOW] === e[WANT])) { gone += e[NOW] > e[WANT]; e[NOW] = e[WANT]; e[KEEP] = 1; if (e[WANT]) for (const x of X[k]) { gone += s.l[x][NOW] > 0; s.l[x][NOW] = 0; } } });
    ctx.v.from = j; const end = done(s) ? ', and now all are joined' : '';
    return (j === i ? 'The bridges of this island are built as they belong' : 'These bridges stood, so the nearest island gets its own') + (gone && !end ? '. What was wrong is gone.' : end + '.');
  },
  stake(s, id) {
    const i = +id.slice(1), j = this.heir(s, i); if (j < 0) return 'nothing changes, because every bridge stands';
    const rest = s.l.every(e => e[NOW] === e[WANT] || e[A] === j || e[C] === j); return (j === i ? 'all bridges of the island around you are built' : 'the nearest island that lacks bridges gets them') + (rest ? ', and those are the last' : '');
  },
  auto(s) {
    const X = clash(s), k = s.l.map((e, k) => k).filter(k => s.l[k][NOW] !== s.l[k][WANT] && !s.l[k][KEEP]).sort((a, b) => (s.l[b][NOW] > s.l[b][WANT]) - (s.l[a][NOW] > s.l[a][WANT]) || a - b).find(k => s.l[k][NOW] || !X[k].some(x => s.l[x][NOW]));
    if (k === undefined) return null; const e = s.l[k], flat = s.i[e[A]][1] === s.i[e[C]][1]; return { type: 'swipe', dir: flat ? 'right' : 'down', slot: 'i' + e[A], to: 'i' + e[C] };
  },
};
