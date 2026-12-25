// Canals. A field of n by n plots, each with a piece of channel on it that turns by quarters. Water runs from the spring
// through whatever is joined to it; the ends of the channels are fields, and they turn green when it comes.
import { M, clamp, mix, shade, lab, grid, tray, tile, disc, ring, line, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];                                     // right, down, left, up: the four bits of a channel
const cw = m => ((m << 1) | (m >> 3)) & 15, ccw = m => ((m >> 1) | (m << 3)) & 15, back = d => (d + 2) & 3;
const arms = m => [0, 1, 2, 3].filter(d => (m >> d) & 1), many = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3);
const beside = (n, i, d) => { const c = i % n + DX[d], r = ((i / n) | 0) + DY[d]; return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
/** Quarter turns, clockwise, that make channel b out of channel a. */
const quarters = (a, b) => { let k = 0; while (a !== b && k < 4) { a = cw(a); k++; } return k; };
const LOOSE = 0, SET = 1, CRACKED = 2;

/* ---------- water ---------- */
/** How far every plot lies from the spring along the water (-1: dry), and through which side the water comes in (4: it rises there). */
function water({ n, src }, g) {
  const far = new Int8Array(n * n).fill(-1), way = new Int8Array(n * n).fill(4), q = [src]; far[src] = 0;
  for (let h = 0; h < q.length; h++) for (let d = 0; d < 4; d++) {
    const i = q[h]; if (!((g[i] >> d) & 1)) continue; const j = beside(n, i, d);
    if (j >= 0 && far[j] < 0 && (g[j] >> back(d)) & 1) { far[j] = far[i] + 1; way[j] = back(d); q.push(j); }
  }
  return { far, way, wet: q.length };
}
/** The nearest plot, along the water as it should run, whose channel lies wrong. */
function astray(s, from) {
  const seen = new Uint8Array(s.n * s.n), q = [from]; seen[from] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h]; if (s.g[i] !== s.w[i]) return i; for (const d of arms(s.w[i])) { const j = beside(s.n, i, d); if (!seen[j]) { seen[j] = 1; q.push(j); } } }
  return -1;
}

/* ---------- is there only one way? ----------
   For every plot the set of ways its channel may still lie, as sixteen bits, one for each of the sixteen channels there are. */
const HAS = [0, 1, 2, 3].map(d => { let b = 0; for (let m = 0; m < 16; m++) if ((m >> d) & 1) b |= 1 << m; return b; });
const TURNS = [...Array(16).keys()].map(m => { let b = 0; for (let k = 0; k < 4; k++, m = cw(m)) b |= 1 << m; return b; });
const NEXT = {}; for (const n of [4, 5, 6]) NEXT[n] = Int8Array.from({ length: n * n * 4 }, (_, k) => beside(n, k >> 2, k & 3));
/** Two neighbours are both open towards each other or both closed. false: it cannot be. */
function settle(D, n, todo) {
  const to = NEXT[n];
  while (todo.length) {
    const i = todo.pop();
    for (let d = 0; d < 4; d++) {
      const j = to[i * 4 + d], open = D[i] & HAS[d], shut = D[i] & ~HAS[d]; if (j < 0) { if (open) { if (!shut) return false; D[i] = shut; todo.push(i); } continue; }
      const was = D[j]; if (!open) D[j] &= ~HAS[back(d)]; else if (!shut) D[j] &= HAS[back(d)];
      if (!D[j]) return false; if (D[j] !== was) todo.push(j);
    }
  }
  return true;
}
const bit = b => 31 - Math.clz32(b);
/** Up to two ways to bring water everywhere, each a list of channels. */
function ways(s, start) {
  const out = [], N = s.n * s.n; let left = 400;
  const go = D => {
    if (out.length > 1 || !left--) return;
    let k = -1, few = 9; for (let i = 0; i < N; i++) if (D[i] & (D[i] - 1)) { let c = 0; for (let b = D[i]; b; b &= b - 1) c++; if (c < few) { few = c; k = i; } }
    if (k < 0) { const g = Array.from(D, bit); if (water(s, g).wet === N) out.push(g); return; }
    for (let b = D[k]; b; b &= b - 1) { const E = D.slice(); E[k] = b & -b; if (settle(E, s.n, [k])) go(E); }
  };
  const D = Int32Array.from(start); if (settle(D, s.n, [...D.keys()])) go(D);
  return left > 0 ? out : null;
}

/* ---------- making a field ---------- */
/** A tree over all plots, from the spring outwards, with no crossings: end, straight, bend and tee. wind: long canals or short ones. */
function grow(rng, n, src, wind) {
  const w = Array(n * n).fill(0), seen = new Uint8Array(n * n), live = [src]; seen[src] = 1; let left = n * n - 1;
  while (live.length) {
    const k = rng.chance(wind) ? live.length - 1 : rng.int(live.length), i = live[k], can = many(w[i]) > 2 ? [] : [0, 1, 2, 3].filter(d => { const j = beside(n, i, d); return j >= 0 && !seen[j]; });
    if (!can.length) { live.splice(k, 1); continue; }
    const d = rng.pick(can), j = beside(n, i, d); w[i] |= 1 << d; w[j] |= 1 << back(d); seen[j] = 1; live.push(j); left--;
  }
  return left ? null : w;
}
/** A field in order, with one way only to be so: plots that could lie otherwise are set in place. */
function plan(rng, hard) {
  const n = hard < .25 ? 4 : hard < .65 ? 5 : 6, N = n * n, mid = n >> 1, spots = n - 2;
  for (let t = 0; ; t++) {
    const src = (1 + rng.int(spots)) * n + 1 + rng.int(spots), w = grow(rng, n, rng.chance(.75) ? src : mid * n + mid, .55); if (!w) continue;
    const s = { n, src, g: w.slice(), w, f: Array(N).fill(LOOSE) }; s.f[src] = SET;
    for (let k = Math.round(N * .3 * clamp(1 - hard * 2.6)); k > 0; k--) s.f[rng.int(N)] = SET;
    for (let more = 0; ; more++) {
      const W = ways(s, w.map((m, i) => (s.f[i] ? 1 << m : TURNS[m]))); if (!W || (more > 3 && t < 12)) break; if (W.length < 2) return s;
      const other = W[0].some((m, i) => m !== w[i]) ? W[0] : W[1], odd = w.map((m, i) => i).filter(i => other[i] !== w[i]); s.f[rng.pick(odd)] = SET;
    }
  }
}
const loose = s => s.f.flatMap((f, i) => (f === LOOSE && quarters(s.w[i], cw(s.w[i])) ? [i] : []));
/** Turn the plots of a field at random; some may stay as they were. */
function scatter(s, rng, stay) {
  const all = loose(s); let off = 0;
  for (const i of all) { let m = s.w[i]; if (!rng.chance(stay)) for (let k = 1 + rng.int(3); k > 0; k--) m = cw(m); s.g[i] = m; off += m !== s.w[i]; }
  for (const i of rng.shuffle(all)) { if (off >= s.n) break; if (s.g[i] === s.w[i]) { s.g[i] = cw(s.w[i]); off++; } }
  return s;
}

/* ---------- how it moves ----------
   Nothing of this is in the board: `v.flow` remembers what was seen last, and when something is different now it says since when. */
const SPIN = 210, PACE = 60, GROW = 620, CROSS = 90;
const ease = t => 1 - (1 - t) ** 3;
function flow(s, v = {}, now = 0) {
  let f = v.flow; const key = s.g.join(), N = s.n * s.n;
  if (f && f.key === key && f.src === s.src) return f;
  const W = water(s, s.g);
  if (!f || f.src !== s.src || f.was.length !== N) return v.flow = { key, src: s.src, was: s.g.slice(), wet: Array.from(W.far, x => x >= 0), far: W.far, way: W.way, at: Array(N).fill(0), off: Array(N).fill(0), t0: Array(N).fill(-1e9), until: 0 };
  const calm = v.calm, wait = calm ? 0 : SPIN * .72; let first = 99, cut = 99, end = now + (calm ? 0 : SPIN), turned = false;
  for (let i = 0; i < N; i++) {
    const w = W.far[i] >= 0; if (w && !f.wet[i]) first = Math.min(first, W.far[i]); if (!w && f.wet[i]) cut = Math.min(cut, f.far[i]);
    if (s.g[i] !== f.was[i]) { const q = v.against === i ? 3 : quarters(f.was[i], s.g[i]); f.off[i] = calm ? 0 : lean(f, i, now) + (q === 3 ? 1 : -q) * Math.PI / 2; f.t0[i] = now; turned = true; if (f.way[i] < 4) f.way[i] = (f.way[i] + q) & 3; }      // the old water turns with it
  }
  v.against = -1;
  for (let i = 0; i < N; i++) {
    const w = W.far[i] >= 0;
    if (w && !f.wet[i]) { f.at[i] = calm ? 0 : now + (turned ? wait : 0) + (W.far[i] - first) * PACE; end = Math.max(end, f.at[i] + GROW + 160); }
    if (!w && f.wet[i]) { f.at[i] = calm ? 0 : -(now + (f.far[i] - cut) * PACE); end = Math.max(end, -f.at[i] + 420); }
    if (w) f.way[i] = W.way[i]; f.wet[i] = w;
  }
  f.far = W.far; f.key = key; f.was = s.g.slice(); f.until = Math.max(f.until, end); return f;
}
/** How far a channel has still to turn, clockwise. */
const lean = (f, i, now) => { const t = (now - f.t0[i]) / SPIN; return t >= 1 ? 0 : f.off[i] * (1 - ease(clamp(t))); };
/** Has the water come to this plot (or not yet gone)? */
const damp = (f, i, now) => (f.wet[i] ? now >= f.at[i] : !!f.at[i] && now < -f.at[i]);
/** 0 to 1: how much of it is there. */
const depth = (f, i, now) => (f.wet[i] ? (f.at[i] ? clamp((now - f.at[i]) / CROSS) : 1) : f.at[i] ? 1 - clamp((now + f.at[i]) / 240) : 0);
/** 0 to 1: how far a field has turned green. */
const green = (f, i, now) => (f.wet[i] ? (f.at[i] ? clamp((now - f.at[i] - 70) / GROW) : 1) : f.at[i] ? 1 - clamp((now + f.at[i]) / 400) : 0);
/** A channel that will not turn shakes its head. */
const shake = (v, i, now) => { const n = v?.no; if (!n || n.i !== i || v.calm) return 0; const t = (now - n.t0) / 330; return t < 0 || t > 1 ? 0 : Math.sin(t * Math.PI * 4) * (1 - t) * .11; };

/* ---------- colours ---------- */
const TILE = 60, FROM = ['#000000', '#400000', '#800000', '#c00000', '#ff0000'];      // through which arm the water comes in: the paint of the water reads it (stage/models-f.js)
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const d = pal.dark, blue = lab(M.turquoise), t = lab(pal.tint), same = Math.hypot(t[1] - blue[1], t[2] - blue[2]) < .05;
  o = {
    dry: mix(pal.cell, M.jasper, d ? .34 : .30), land: same ? mix(pal.cell, M.malachite, .5) : mix(pal.cell, M.malachite, d ? .16 : .24),
    bank: d ? mix(M.shell, pal.tint, .16) : mix(M.slate, M.bitumen, .35), bank2: d ? mix(M.shell, M.jasper, .22) : mix(M.slate, M.bitumen, .15), seam: d ? mix(M.shell, M.bitumen, .62) : M.bitumen,
    bed: mix(M.jasper, M.bitumen, .62), mud: mix(M.jasper, M.bitumen, .46), clay: mix(mix(M.jasper, M.shell, .34), M.slate, .30), water: mix(M.turquoise, M.shell, .10), light: mix(M.turquoise, M.shell, .68), deep: mix(M.turquoise, M.lapis, .45),
    leaf: M.malachite, leaf2: mix(M.malachite, M.shell, .34), soil: mix(M.malachite, M.bitumen, .55), ear: mix(M.shell, M.jasper, .18), nail: d ? M.lapis : M.turquoise, nail2: d ? M.shell : M.bitumen,
    straw: mix(M.jasper, M.shell, .42), blade: mix(M.malachite, M.shell, .16), date: mix(M.carnelian, M.bitumen, .35), jar: mix(M.carnelian, M.shell, .30),
  };
  looks.set(pal.tint, o); return o;
}

/* ---------- flat ---------- */
const HALF = 118, BANK = 186, R = 330, OUT = 516, POND = 262, SOIL = 198;
/** The middle line of a channel. */
function course(g, m) {
  const a = arms(m), to = d => [500 + DX[d] * OUT, 500 + DY[d] * OUT]; g.beginPath();
  if (a.length === 2 && a[1] - a[0] !== 2) {
    const [p, q] = a[1] - a[0] === 1 ? a : [a[1], a[0]], X = 500 + (DX[p] + DX[q]) * R, Y = 500 + (DY[p] + DY[q]) * R, A = Math.atan2(-DY[q], -DX[q]);
    g.moveTo(...to(p)); g.lineTo(500 + DX[p] * R, 500 + DY[p] * R); g.arc(X, Y, R, A, A - Math.PI / 2, true); g.lineTo(...to(q)); return;
  }
  if (a.length === 1) { g.moveTo(...to(a[0])); g.lineTo(500, 500); return; }
  const l = a.find(d => (m >> back(d)) & 1); g.moveTo(...to(l)); g.lineTo(...to(back(l))); for (const d of a) if (d !== l && d !== back(l)) { g.moveTo(...to(d)); g.lineTo(500, 500); }
}
const stroke = (g, m, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'round'; course(g, m); g.stroke(); };
const curl = (g, x, y, dx, dy, bend, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * .5 + dy * bend, y + dy * .5 - Math.abs(dx) * bend - 30, x + dx, y + dy); g.stroke(); };
/** What grows on a field, k from 0 to 1. */
function plant(g, L, i, k) {
  g.save(); g.translate(500, 500); g.scale(k, k); g.translate(-500, -500);
  if (i % 3 !== 1) { line(g, [[500, 660], [492, 470]], 34, L.mud, 'butt'); for (const [x, y] of [[-190, 40], [-150, -80], [-60, -160], [60, -160], [150, -80], [190, 40]]) curl(g, 494, 460, x, y, .22, 46, L.leaf2); disc(g, 494, 462, 40, L.leaf); }
  else for (const [x, t] of [[-105, -40], [0, 0], [105, 40]]) { line(g, [[500 + x * .5, 670], [500 + x, 470]], 26, L.leaf2); g.fillStyle = L.ear; g.beginPath(); g.ellipse(500 + x + t * .3, 400, 40, 105, t / 160, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function drawn(g, s, i, m, L, D, G) {
  const end = many(m) === 1, spring = i === s.src, big = fine(g, 100, 3), round = end || spring;
  stroke(g, m, 2 * BANK, L.bank); if (round) disc(g, 500, 500, POND + 62, L.bank);
  if (big) { stroke(g, m, 2 * HALF + 26, L.seam); if (round) disc(g, 500, 500, SOIL + 13, L.seam); }
  stroke(g, m, 2 * HALF, L.bed); if (round) disc(g, 500, 500, SOIL, end && !spring ? mix(L.clay, L.soil, G) : L.bed);
  if (D > 0) fade(g, Math.min(1, .25 + D), () => { stroke(g, m, 2 * HALF * (.35 + .65 * D), L.water); if (spring) disc(g, 500, 500, SOIL, L.water); if (end && !spring) disc(g, 500, 500, SOIL * .86, L.soil); });
  if (D > .5 && fine(g, 100, 5)) { stroke(g, m, 2 * HALF * .40, mix(L.water, L.light, .42)); if (end && !spring) disc(g, 500, 500, SOIL * .86, L.soil); }
  if (spring) { disc(g, 500, 500, SOIL * .98, L.water); if (big) ring(g, 500, 500, 150, 15, L.light); disc(g, 500, 500, 88, L.bank); disc(g, 500, 500, 48, L.deep); return; }
  if (!end) return;
  if (G < 1 && big) for (const [a, b] of [[[330, 470], [470, 520]], [[470, 520], [560, 380]], [[470, 520], [520, 660]], [[520, 600], [660, 570]]]) line(g, [a, b], 20 * (1 - G), L.mud, 'butt');
  if (G > .02) plant(g, L, i, .3 + .7 * ease(G));
}
/** Clay nails in the corners: this one stays. */
function nails(g, L) { for (const [x, y] of [[96, 96], [904, 96], [96, 904], [904, 904]]) { disc(g, x, y, 62, L.nail2); disc(g, x, y, 40, L.nail); } }
const CRACK = [[120, 30], [250, 230], [215, 390], [420, 470], [455, 610], [640, 655], [690, 830], [850, 975]];

export default {
  id: 'canals', name: 'Canals', age: 'Choga Mami, Mesopotamia, about 6000 BC',
  rule: 'Tap a channel to turn it. Lead the water from the spring to every field.',
  boonRule: 'Win inside a channel and it turns the right way and stays.',
  relief: { tile: TILE, inset: .95 }, noTween: true,
  sign(g, ink) {
    line(g, [[130, 330], [870, 330]], 74, ink, 'butt'); line(g, [[130, 670], [330, 670], [330, 870]], 74, ink, 'butt'); line(g, [[870, 670], [670, 670], [670, 870]], 74, ink, 'butt');
    disc(g, 270, 500, 52, ink); disc(g, 500, 500, 52, ink); disc(g, 730, 500, 52, ink); disc(g, 500, 690, 52, ink); disc(g, 500, 850, 40, ink);
  },

  init(rng, { hard }) { return scatter(plan(rng, hard), rng, .12 + .2 * (1 - hard)); },
  /** Everything runs but one channel, and behind it the land is dry. */
  near(rng, { hard }) {
    const s = plan(rng, hard), all = loose(s), i = rng.shuffle(all).sort((a, b) => many(s.w[b]) - many(s.w[a]))[rng.int(Math.min(3, all.length))];
    s.g[i] = cw(s.w[i]); if (rng.chance(.5) && ccw(s.w[i]) !== s.w[i]) s.g[i] = ccw(s.w[i]); return { s, home: 'c' + i };
  },
  /** One channel has cracked as it lay, the wrong way round. No hand can turn it. */
  sealed(rng, { hard }) {
    for (;;) {
      const s = plan(rng, Math.max(.1, hard)), all = loose(s).filter(i => many(s.w[i]) > 1); if (!all.length) continue; const i = rng.pick(all);
      scatter(s, rng, .2); s.g[i] = rng.chance(.5) ? cw(s.w[i]) : ccw(s.w[i]); s.f[i] = CRACKED; return { s, key: 'c' + i };
    }
  },
  shut(s) { const i = s.f.findIndex((f, i) => f === CRACKED && s.g[i] !== s.w[i]); return i < 0 ? null : 'c' + i; },

  slots(s, pal, v, now = 0) {
    const G = grid(s.n), f = flow(s, v, now), L = look(pal), p = G.s * .012;
    return s.g.map((m, i) => {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), wet = damp(f, i, now), end = many(m) === 1;
      return { id: 'c' + i, x: x + p, y: y + p, s: G.s - 2 * p, tint: wet ? L.land : L.dry, dim: .8,
        label: i === s.src ? 'the spring' : s.f[i] === CRACKED ? 'a cracked channel' : end ? (wet ? 'a green field' : 'a dry field') : s.f[i] === SET ? 'a channel that stays' : wet ? 'a channel with water in it' : 'a dry channel' };
    });
  },
  /** Only while water runs or a channel turns. */
  live(s, v, now) { return !v.calm && (!!v.flow && now < v.flow.until || !!v.no && now - v.no.t0 < 340); },
  base(g, s, pal) { if (!g.carve) return tray(g, pal); g.fillStyle = mix(pal.bg, M.bitumen, .4); g.fillRect(0, 0, 1000, 1000); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint }); },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 70); },
  face(g, s, slot, pal, v, now = 0) {
    const i = +slot.id.slice(1), m = s.g[i], f = flow(s, v, now), L = look(pal), a = lean(f, i, now) + shake(v, i, now);
    if (g.carve) return this.laid(g, s, i, a, f, L, now);
    if (s.f[i] === SET && i !== s.src && fine(g, 100, 3)) nails(g, L);
    g.save(); g.translate(500, 500); g.rotate(a); g.translate(-500, -500); drawn(g, s, i, m, L, depth(f, i, now), green(f, i, now)); g.restore();
    if (s.f[i] === CRACKED) { line(g, CRACK, 58, L.seam); line(g, CRACK, 24, mix(pal.bg, M.bitumen, .7)); }
  },
  /** The same in stone: a channel of kerbs that lies on its plot, water in it, and what the water feeds. */
  laid(g, s, i, a, f, L, now) {
    const m = s.g[i], round = many(m) === 1 || i === s.src, kind = many(m) === 1 ? 0 : many(m) === 3 ? 3 : m === 5 || m === 10 ? 1 : 2, k = quarters([1, 5, 3, 7][kind], m), name = ['end', 'straight', 'bend', 'tee'][kind] + (round ? ' pond' : ''), broken = s.f[i] === CRACKED;
    const z = TILE, turn = -k * Math.PI / 2 - a, G = green(f, i, now), runs = f.wet[i] ? !f.at[i] || now >= f.at[i] - 40 : f.at[i] && now < -f.at[i] + 420, set = s.f[i] === SET && i !== s.src;
    if (set) g.solid(made('canals nails'), { z, color: L.nail2, rim: L.nail });
    if (broken) { g.at(z, 5); line(g, CRACK, 62, L.mud); g.at(z + 5, 3); line(g, CRACK, 26, M.bitumen); g.at(); }
    g.solid(made('canals ' + (broken ? 'broken ' : '') + name), { z, turn, color: L.bank, rim: L.bank2 });
    if (runs) g.solid(made('canals water ' + name), { z: z + 70, turn, color: FROM[f.way[i] > 3 ? 4 : (f.way[i] - k) & 3], glow: f.at[i] / 1000 });
    if (i === s.src) { g.solid(made('canals jar'), { z: z + 20, s: 1450, turn, color: L.jar, rim: L.bank }); g.solid(made('canals fall'), { z: z + 20, s: 1450, turn, color: FROM[4], glow: 0 }); g.top = 470; }      // so high it reaches: the pearl that marks your own cell floats above it
    else if (round) {
      g.solid(made('canals soil'), { z: z + 14, turn: i * 2.4, color: mix(L.clay, L.soil, G) }); const y = z + 100, tree = i % 3 !== 1;
      if (G < 1) g.solid(made('canals stubble'), { z: y, turn: i, s: 1000 * (1 - .8 * G), color: L.straw, rim: L.straw }); g.top = 130 + (tree ? 430 : 310) * ease(G);
      if (G > .02) g.solid(made(tree ? 'canals palm' : 'canals barley'), { z: y, turn: i * 1.7 + (1 - G) * .8, s: 1000 * (.16 + .84 * ease(G)) * (tree ? .92 + .05 * (i % 4) : 1), color: mix(L.straw, tree ? L.leaf : L.blade, clamp(G * 1.6)), rim: tree ? L.date : mix(L.blade, L.ear, G) });
    }
  },

  act(s, a, ctx) {
    if (!a.slot || (a.type !== 'tap' && a.type !== 'swipe')) return false;
    const i = +a.slot.slice(1), { v, now } = ctx;
    if (s.f[i] !== LOOSE) { v.no = { i, t0: now }; ctx.sound('no'); return false; }
    let on = true;
    if (a.type === 'swipe') {        // a finger pushes the edge of the channel round
      const G = grid(s.n), [x, y] = G.at(i % s.n + .5, ((i / s.n) | 0) + .5), d = ['right', 'down', 'left', 'up'].indexOf(a.dir), k = (a.x - x) * DY[d] - (a.y - y) * DX[d];
      on = Math.abs(k) > G.s * .12 ? k > 0 : d < 2;
    }
    const ripe = () => { const { far } = water(s, s.g); return s.g.reduce((k, m, j) => k + (far[j] >= 0 && many(m) === 1), 0); }, was = ripe();
    flow(s, v, now); s.g[i] = (on ? cw : ccw)(s.g[i]); v.against = on ? -1 : i; ctx.sound(ripe() > was ? 'clear' : 'turn'); return true;
  },
  status(s) { return water(s, s.g).wet === s.n * s.n ? 'won' : null; },
  boon(s, id, ctx) {
    const i = +id.slice(1), wrong = s.g[i] !== s.w[i], j = wrong ? i : astray(s, i), was = s.f[j]; if (j < 0) return 'The water runs everywhere already.';
    flow(s, ctx.v, ctx.now); s.g[j] = s.w[j]; s.f[j] = SET; if (s.f[i] === LOOSE) s.f[i] = SET;
    const done = this.status(s) ? ', and the water is everywhere' : '';
    return was === CRACKED ? `The crack closes and the channel turns the right way${done}.` : wrong ? `The channel turns the right way and stays${done}.` : `This one lay right, so the next one along the water turns and stays${done}.`;
  },
  stake(s, id) {
    const i = +id.slice(1), wrong = s.g[i] !== s.w[i], j = wrong ? i : astray(s, i); if (j < 0) return 'nothing changes, because the water runs everywhere';
    const last = s.g.every((m, k) => k === j || m === s.w[k]) ? ', and that was the last one' : '';
    return s.f[j] === CRACKED ? (wrong ? 'the crack around you closes and the channel turns right' : 'the cracked channel closes and turns right') + last : wrong ? 'the channel around you turns the right way and stays' + last : 'the next wrong channel along the water turns and stays' + last;
  },
  auto(s) {
    const { far } = water(s, s.g), off = loose(s).filter(i => s.g[i] !== s.w[i]); if (!off.length) return null;
    // from the spring outwards, as a person would do it
    const { far: due } = water(s, s.w), i = off.sort((a, b) => due[a] - due[b] || far[b] - far[a] || a - b)[0]; return { type: 'tap', slot: 'c' + i };
  },
};
