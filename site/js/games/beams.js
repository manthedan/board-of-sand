// The beam. A ray of the sun comes through a slit in the wall of a dark temple. Mirrors of bronze lead it from cell to cell,
// a crystal parts it, coloured glass tints it, pillars stop it; it runs over the eyes in the floor, and they open.
import { M, clamp, mix, lab, grid, tray, tile, disc, ring, line, poly, rr, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];                                     // right, down, left, up
/** Where light goes that comes along d: mirror 0 lies like a slash, mirror 1 like a backslash. Both faces are polished. */
const turned = (m, d) => (m ? d ^ 1 : 3 - d);
const step = (n, i, d) => { const c = i % n + DX[d], r = ((i / n) | 0) + DY[d]; return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
const LOOSE = 0, SET = 1, STUCK = 2;
/* What stands on a cell: . nothing, m a mirror, x a crystal, p a pillar, R T glass (carnelian, turquoise), o an eye that takes any light, r t an eye that wants its own. */
const EYES = 'ort', HUE = { R: 1, T: 2, r: 1, t: 2 }, isEye = k => k === 'o' || k === 'r' || k === 't';
const twin = (s, i) => (s.two ? (s.two[0] === i ? s.two[1] : s.two[1] === i ? s.two[0] : -1) : -1);
const wants = (k, hue) => k === 'o' || HUE[k] === hue;

/* ---------- light ---------- */
/** Every straight piece of the light: from cell a (-1: the slit) along d, len cells on to cell b (-1: the wall), its hue, and how far from the slit it begins. */
function trace(s, m = s.m) {
  const { n, c } = s, seen = new Uint8Array(n * n * 4), runs = [], open = new Uint8Array(n * n), q = [[-1, s.at, s.d, 0, 0]];
  for (let h = 0; h < q.length; h++) {
    const [a, first, d, hue, far] = q[h], over = []; let i = first, len = 1;
    for (;; i = step(n, i, d), len++) {
      if (i < 0) break; const k = c[i], bit = 1 << hue; if (seen[i * 4 + d] & bit) { len = 0; break; } seen[i * 4 + d] |= bit;
      if (isEye(k)) { open[i] = Math.max(open[i], wants(k, hue) ? 2 : 1); over.push([i, len]); continue; } if (k === '.') continue;
      const next = far + len; if (k === 'm') q.push([i, step(n, i, turned(m[i], d)), turned(m[i], d), hue, next]); else if (k === 'x') for (const e of [(d + 1) & 3, (d + 3) & 3]) q.push([i, step(n, i, e), e, hue, next]); else if (k !== 'p') q.push([i, step(n, i, d), d, HUE[k], next]);
      break;
    }
    if (len) runs.push({ a, b: i, d, hue, far, len, over, key: a + '/' + d + '/' + hue });
  }
  return { runs, open };
}
const lit = (s, open) => { for (let i = 0; i < s.c.length; i++) if (isEye(s.c[i]) && open[i] < 2) return false; return true; };

/* ---------- how many ways are there? ----------
   Follow the light; at every mirror it meets that may still stand either way, try both. */
const hits = new Uint8Array(256), trail = new Int32Array(4096);
/** Up to `most` ways to open every eye, each as the mirrors it needs (-1: any way); null: too many paths to tell. free(i): may this mirror still be turned? */
function ways(s, free, most = 2, left = 6000) {
  const { n, c } = s, N = n * n, m = s.m.map((x, i) => (c[i] === 'm' && free(i) ? -1 : x)), out = [], eyes = [...c].flatMap((k, i) => (isEye(k) ? [i] : [])), no = new Int8Array(N).fill(-1); eyes.forEach((i, k) => { no[i] = k; }); const all = (1 << eyes.length) - 1; hits.fill(0); let T = 0;
  const go = (todo, i, d, hue, got) => {
    if (out.length >= most || --left < 0) return; const t0 = T;
    for (;;) {
      if (i < 0 || hits[i * 4 + d] & (1 << hue)) { if (got === all) { out.push(m.map((x, j) => (c[j] === 'm' ? x : -1))); break; } if (!todo) break; [i, d, hue, todo] = todo; continue; }
      hits[i * 4 + d] |= 1 << hue; trail[T++] = (i * 4 + d) << 2 | hue; const k = c[i];
      if (k === 'm') {
        if (m[i] < 0) { const j = twin(s, i); hits[i * 4 + d] &= ~(1 << hue); T--; for (const x of [0, 1]) { m[i] = x; if (j >= 0) m[j] = x ^ s.two[2]; go(todo, i, d, hue, got); } m[i] = -1; if (j >= 0) m[j] = -1; break; }
        d = turned(m[i], d); i = step(n, i, d); continue;
      }
      if (k === 'p') { i = -1; continue; } if (k === 'x') { const e = (d + 3) & 3; todo = [step(n, i, e), e, hue, todo]; d = (d + 1) & 3; i = step(n, i, d); continue; }
      if (no[i] >= 0) { if (wants(k, hue)) got |= 1 << no[i]; } else if (k === 'R' || k === 'T') hue = HUE[k];
      i = step(n, i, d);
    }
    while (T > t0) { const x = trail[--T]; hits[x >> 2] &= ~(1 << (x & 3)); }
  };
  go(null, s.at, s.d, 0, 0); return left < 0 ? null : out;
}

/* ---------- making a temple ---------- */
const between = (h, ...p) => { for (let k = 1; k < p.length; k++) if (h <= p[k][0] || k === p.length - 1) { const [a, x] = p[k - 1], [b, y] = p[k]; return x + (y - x) * clamp((h - a) / (b - a)); } };
/** Send a ray in and set mirrors in its way until it has turned often enough. Then eyes where it passes, and afterwards what leads astray. */
function build(rng, hard) {
  const n = hard < .15 ? 5 : hard < .45 ? 6 : hard < .8 ? 7 : 8, N = n * n, c = Array(N).fill('.'), w = Array(N).fill(-1), pass = new Uint8Array(N), hot = new Uint8Array(N * 4);
  const d0 = rng.int(4), at0 = 1 + rng.int(n - 2), at = d0 === 0 ? at0 * n : d0 === 1 ? at0 : d0 === 2 ? at0 * n + n - 1 : (n - 1) * n + at0;
  const turns = Math.round(between(hard, [0, 3], [.3, 6], [.6, 10.6], [1, 13.4])), split = hard >= .35 && rng.chance(hard < .5 ? .6 : .85) ? 1 + rng.int(3) : -1, dye = hard >= .5 && rng.chance(hard < .7 ? .7 : 1);
  const room = (i, d) => { let k = 0; for (let j = step(n, i, d); j >= 0 && k < n; j = step(n, j, d)) { if (c[j] === 'x' || c[j] === 'p') break; k++; } return k; };
  const legs = [], rays = [{ i: at, d: d0, left: turns, hue: 0, back: -1 }]; let used = 0, parts = split >= 0 ? 1 : 0;
  while (rays.length) {
    let { i, d, left, hue, back } = rays.pop(), leg = { cells: [], hue, back, i0: legs.length }, since = 0; legs.push(leg);
    while (i >= 0) {
      if (hot[i * 4 + d]) return null; hot[i * 4 + d] = 1; const next = step(n, i, d); let k = c[i];
      if (k === '.' && !pass[i]) {
        const must = next < 0 || c[next] === 'x', may = left > 0 && since > 0 && (must || rng.chance(since > 2 ? .6 : .36));
        if (may || left > 0 && must) {
          const e = [(d + 1) & 3, (d + 3) & 3].map(e => [e, room(i, e)]);
          if (parts && used >= split && left > 2 && Math.min(e[0][1], e[1][1]) > 1) {      // here it is parted: one half is followed at once, the other later
            parts--; c[i] = 'x'; leg.end = i; const more = left - 1, mine = Math.ceil(more / 2), [p, q] = rng.shuffle(e); rays.push({ i: step(n, i, q[0]), d: q[0], left: more - mine, hue, back: leg.i0 }); left = mine; d = p[0]; i = step(n, i, d); leg = { cells: [], hue, back: leg.i0, i0: legs.length }; legs.push(leg); since = 0; continue;
          }
          const good = e.filter(x => x[1] > (left > 1 ? 1 : 0)); if (good.length) { const [to] = good.length > 1 && rng.chance(.7) ? good.sort((a, b) => b[1] - a[1])[0] : rng.pick(good); c[i] = 'm'; w[i] = turned(0, d) === to ? 0 : 1; k = 'm'; left--; used++; }
        }
      }
      if (k === 'm') { leg.end = i; d = turned(w[i], d); i = step(n, i, d); leg = { cells: [], hue, back: leg.i0, i0: legs.length }; legs.push(leg); since = 0; continue; }
      if (c[i] !== '.') return null; pass[i]++; leg.cells.push(i); since++; i = next;
    }
    if (left > 0) return null;
  }
  // glass: early on the way of one branch, and an eye behind it that wants its colour
  const kids = l => legs.filter(x => x.back === l.i0), tail = legs.filter(l => !kids(l).length), put = new Set();
  const free = l => l.cells.filter(i => pass[i] === 1 && c[i] === '.'); if (tail.some(l => !free(l).length)) return null;
  if (dye) {
    const spots = rng.shuffle(legs.filter(l => l.i0 && free(l).length > (kids(l).length ? 0 : 1))); let kinds = rng.shuffle(['R', 'T']); if (hard < .8) kinds = kinds.slice(0, 1);
    for (const g of kinds) { const l = spots.pop(); if (!l) break; const i = free(l)[0]; c[i] = g; const tint = (x, from) => { x.hue = HUE[g]; for (const y of kids(x)) tint(y); }; for (const y of kids(l)) tint(y); l.late = l.cells.indexOf(i); l.dye = HUE[g]; }
  }
  const hueAt = (l, i) => (l.dye && l.cells.indexOf(i) > l.late ? l.dye : l.hue), eye = (l, i) => { const h = hueAt(l, i); c[i] = h && rng.chance(.8) ? EYES[h] : 'o'; put.add(l); };
  for (const l of tail) { const f = free(l).filter(i => !l.dye || l.cells.indexOf(i) > l.late); if (!f.length) return null; eye(l, rng.pick(f)); }
  const eyes = Math.round(between(hard, [0, 2], [.3, 3], [.6, 4], [1, 5.6])); for (const l of rng.shuffle(legs.slice(1))) { if (put.size >= eyes) break; const f = free(l); if (!put.has(l) && f.length) eye(l, rng.pick(f)); }
  if (put.size < Math.min(2, eyes)) return null;
  // what leads astray, and what stands in the way
  const bare = rng.shuffle([...c.keys()].filter(i => c[i] === '.' && !pass[i])); let more = Math.round(between(hard, [0, 1], [.3, 3], [.6, 5], [1, 8])), stops = hard < .2 ? 0 : Math.round(between(hard, [.2, 1], [1, 4]));
  while (more-- > 0 && bare.length) c[bare.pop()] = 'm'; while (stops-- > 0 && bare.length) c[bare.pop()] = 'p';
  const s = { n, at, d: d0, c: c.join(''), m: w.map(x => Math.max(0, x)), w, f: Array(N).fill(LOOSE) };
  if (hard >= .7) {      // two mirrors on one shaft, in one row or column with nothing but floor between them
    const pairs = []; for (let i = 0; i < N; i++) if (c[i] === 'm') for (const d of [0, 1]) for (let j = step(n, i, d), k = 1; j >= 0 && k < 5; j = step(n, j, d), k++) { if (c[j] === 'm') { if (k > 1 && (w[i] >= 0 || w[j] >= 0)) pairs.push([i, j, w[i] >= 0 && w[j] >= 0 ? 1 : 0]); break; } if (c[j] !== '.') break; }
    if (pairs.length) { const best = pairs.filter(p => p[2]), [a, b] = rng.pick(best.length ? best : pairs); s.two = [a, b, w[a] >= 0 && w[b] >= 0 ? w[a] ^ w[b] : rng.int(2)]; if (w[a] < 0) { w[a] = w[b] ^ s.two[2]; s.m[a] = w[a]; } if (w[b] < 0) { w[b] = w[a] ^ s.two[2]; s.m[b] = w[b]; } }
  }
  return s;
}
/** A temple in order, every eye open, and as far as can be told only one way to have it so. */
function plan(rng, hard) {
  let best = null; for (let t = 0; t < 400; t++) {
    const s = build(rng, hard); if (!s) continue; const W = ways(s, () => true, 3); if (!W || !W.length) { best ||= s; continue; }
    if (W.length === 1) { s.w = W[0]; const j = s.two; if (j) for (const [a, b] of [[j[0], j[1]], [j[1], j[0]]]) if (s.w[a] < 0 && s.w[b] >= 0) s.w[a] = s.w[b] ^ j[2]; return s; } if (W.length < 3 && t > 12) return s; best ||= s;
  }
  return best;
}
const need = s => s.w.flatMap((x, i) => (x >= 0 ? [i] : [])), wrong = s => need(s).filter(i => s.m[i] !== s.w[i]);
const flip = (s, i) => { s.m[i] ^= 1; const j = twin(s, i); if (j >= 0) s.m[j] ^= 1; };
/** Turn the mirrors at random, more than half of those that count, and the first one the light meets. */
function scatter(s, rng, hard, keep = -1) {
  const all = [...s.c].flatMap((k, i) => (k === 'm' && i !== keep && (i !== twin(s, keep) || keep < 0) && !(twin(s, i) >= 0 && twin(s, i) < i) ? [i] : [])), must = rng.shuffle(all.filter(i => s.w[i] >= 0)), least = Math.ceil(must.length * (hard < .15 ? .67 : .55)), first = trace(s, s.w).runs[0].b;
  for (const i of all) if (s.w[i] < 0 && rng.chance(.5)) flip(s, i); const off = must.filter((i, k) => k < least || i === first || rng.chance(.2)); for (const i of off) flip(s, i);
  for (let t = 0; t < 9; t++) { const { open } = trace(s), eyes = [...s.c].filter(isEye).length; let k = 0; for (let i = 0; i < open.length; i++) k += open[i] > 1; if (k <= eyes / 3) break; flip(s, rng.pick(must)); }
  if (lit(s, trace(s).open)) flip(s, must[0]); return s;
}

/* ---------- how it moves ----------
   Nothing of this is in the board. `v.flow` remembers what was seen last; when something is different now it says since when: every piece of light has the moment
   its front set out, and one that is gone the moment its end did. */
const SPIN = 170, PACE = 45, ease = t => 1 - (1 - t) ** 3;
function flow(s, v = {}, now = 0) {
  let f = v.flow; const same = f && f.c === s.c && f.from === s.at; if (same && f.m.every((x, i) => x === s.m[i])) return f;
  const T = trace(s), N = s.c.length, calm = v.calm;
  if (!same) { f = v.flow = { c: s.c, from: s.at, m: s.m.slice(), runs: T.runs.map(r => ({ ...r, t: 0 })), gone: [], open: T.open, at: Array(N).fill(0), hit: Array(N).fill(-1), spin: Array(N).fill(-1e9), off: Array(N).fill(0), until: 0 }; for (const r of T.runs) if (r.b >= 0) f.hit[r.b] = 0; return f; }
  const old = new Map(f.runs.map(r => [r.key, r])), fresh = new Set(T.runs.map(r => r.key)), born = T.runs.filter(r => !old.has(r.key)), dead = f.runs.filter(r => !fresh.has(r.key)), b0 = Math.min(...born.map(r => r.far)), d0 = Math.min(...dead.map(r => r.far));
  const pace = PACE, t0 = now + (calm ? 0 : SPIN * .45); let end = now + SPIN;
  for (let i = 0; i < N; i++) if (s.m[i] !== f.m[i]) f.spin[i] = calm ? -1e9 : now;
  f.gone = calm ? [] : f.gone.filter(r => r.end + 700 > now).concat(dead.map(r => ({ ...r, end: Math.max(now, r.t) + (r.far - d0) * pace * .5 }))); for (const r of f.gone) end = Math.max(end, r.end + r.len * pace * .5 + 120);
  const was = f.open, hit = Array(N).fill(-1), at = Array(N).fill(0);
  f.runs = T.runs.map(r => { const o = old.get(r.key), t = o ? o.t : calm ? 0 : t0 + (r.far - b0) * pace; end = Math.max(end, t + r.len * pace + 420);
    for (const [i, k] of r.over) { const x = calm ? 0 : t + (k - .5) * pace, full = wants(s.c[i], r.hue) ? 2 : 1; if (full === T.open[i] && was[i] === full) at[i] = f.at[i]; else if (full === T.open[i]) at[i] = at[i] ? Math.min(at[i], x) : x; }
    if (r.b >= 0) { const x = t && t + r.len * pace; hit[r.b] = hit[r.b] < 0 ? x : Math.min(hit[r.b], x); } return { ...r, t }; });
  for (let i = 0; i < N; i++) if (!T.open[i]) at[i] = was[i] ? now + 40 : f.at[i];
  for (let i = 0; i < N; i++) if (hit[i] < 0 && f.hit[i] >= 0) f.off[i] = calm ? 0 : now + 60;
  f.shut = was; f.m = s.m.slice(); f.open = T.open; f.at = at; f.hit = hit; f.until = Math.max(f.until, end); return f;
}
/** 0 to 1: how far an eye is open. One that gets the wrong light only blinks at it. */
const wide = (f, i, now) => { const o = f.open[i], t = f.at[i], to = o > 1 ? 1 : o ? .22 : 0, from = f.shut ? (f.shut[i] > 1 ? 1 : f.shut[i] ? .22 : 0) : to; if (!t) return to; const k = clamp((now - t) / (to > from ? 300 : 200)); return from + (to - from) * (to > from ? k * k * (3 - 2 * k) + .10 * Math.sin(Math.PI * k) : ease(k)); };
/** How far a mirror has still to turn. */
const lean = (f, i, now) => { const t = (now - f.spin[i]) / SPIN; return t >= 1 || t < 0 ? 0 : (1 - ease(t)) * Math.PI / 2; };
const shake = (v, i, now) => { const x = v?.no; if (!x || x.i !== i || v.calm) return 0; const t = (now - x.t0) / 330; return t < 0 || t > 1 ? 0 : Math.sin(t * Math.PI * 4) * (1 - t) * .13; };
/** How much of a piece of light is there: [from, to] in cells along it. */
const extent = (f, r, now) => [r.end ? clamp((now - r.end) / (PACE * .5), 0, r.len) : 0, r.t ? clamp((now - r.t) / PACE, 0, r.len) : r.len];

/* ---------- colours ---------- */
const PAD = 62, TILE = 60, BEAM = .235, geom = s => grid(s.n, s.n, PAD), looks = new Map();
const SUN = mix(M.shell, M.gold, .42), LIGHTS = [SUN, mix(M.carnelian, M.jasper, .25), mix(M.turquoise, M.shell, .12)], BRONZE = '#b07f3e';
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const d = pal.dark, floor = mix(pal.cell, M.bitumen, d ? .22 : .34);
  o = { floor, floor2: mix(floor, d ? M.shell : M.bitumen, .055), eye: mix(floor, M.bitumen, .30), wall: mix(pal.bg, pal.tint, .16), socket: mix(M.bitumen, M.lapis, .12), lid: mix(mix(M.jasper, M.shell, .74), pal.tint, .10), white: M.shell, iris: M.lapis, bronze: mix(BRONZE, M.shell, .30), bronze2: mix(BRONZE, M.bitumen, .10), rust: mix(M.turquoise, M.malachite, .45), rust2: mix(M.malachite, M.bitumen, .35),
    post: mix(mix(M.jasper, M.shell, .5), M.slate, .35), post2: mix(M.carnelian, M.bitumen, .2), crystal: mix(M.shell, M.amethyst, .16), nail: M.bitumen, nail2: M.gold, shaft: mix(BRONZE, M.bitumen, .15) };
  looks.set(pal.tint, o); return o;
}

/* ---------- flat ---------- */
const almond = (g, y0, y1, w = 372) => { g.beginPath(); g.moveTo(500 - w, 520); g.bezierCurveTo(500 - w * .5, 520 - y0, 500 + w * .5, 520 - y0, 500 + w, 520); g.bezierCurveTo(500 + w * .5, 520 + y1, 500 - w * .5, 520 + y1, 500 - w, 520); };
/** The shape that goes with a hue: round, three corners, four corners. */
function sigil(g, x, y, r, hue, color) { if (!hue) return disc(g, x, y, r, color); if (hue === 1) return poly(g, [[x, y - r * 1.2], [x + r * 1.12, y + r * .8], [x - r * 1.12, y + r * .8]], color); const q = r * .94; poly(g, [[x - q, y - q], [x + q, y - q], [x + q, y + q], [x - q, y + q]], color); }
function eyeFlat(g, L, hue, k, light) {
  const big = fine(g, 100, 3), c = hue ? LIGHTS[hue] : L.iris, k1 = clamp(k);
  g.strokeStyle = L.socket; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(130, 330); g.quadraticCurveTo(500, 90, 870, 330); g.stroke();      // the brow
  almond(g, 330, 270, 424); g.fillStyle = L.socket; g.fill();
  if (k1 > .02) { g.save(); almond(g, 300 * k1, 236 * k1); g.clip(); almond(g, 300, 236); g.fillStyle = k > .5 ? mix(L.white, SUN, .35) : L.white; g.fill(); disc(g, 500, 508, 178, hue ? mix(c, M.bitumen, .15) : c); if (big) ring(g, 500, 508, 166, 22, mix(c, M.bitumen, .5)); sigil(g, 500, 508, hue ? 82 : 78, hue, k > .5 ? light : M.bitumen); g.restore(); }
  if (k1 < .98) { const shut = 1 - k1; g.save(); almond(g, 330, 270, 410); g.clip(); g.fillStyle = L.lid; almond(g, 306, 242); g.fill(); g.restore(); if (k1 > .02) { g.save(); almond(g, 300 * k1, 236 * k1); g.clip(); almond(g, 300, 236); g.fillStyle = L.white; g.fill(); disc(g, 500, 508, 178, c); sigil(g, 500, 508, 80, hue, M.bitumen); g.restore(); } g.strokeStyle = L.socket; g.lineWidth = 34; g.beginPath(); g.moveTo(128, 520); g.quadraticCurveTo(500, 520 + 236 * k1 * .8 + 110 * shut, 872, 520); g.stroke(); if (hue && k1 < .3) sigil(g, 500, 440 - 30 * shut, 74, hue, c); }
}
const plate = (g, a, hw, color) => line(g, [[500 - Math.cos(a) * 372, 500 - Math.sin(a) * 372], [500 + Math.cos(a) * 372, 500 + Math.sin(a) * 372]], hw, color, 'butt');
function nails(g, L) { for (const [x, y] of [[110, 110], [890, 110], [110, 890], [890, 890]]) { disc(g, x, y, 60, L.nail2); disc(g, x, y, 38, L.nail); } }
/** What a model has to turn by, if it looks down the board, to look along each of the four ways. */
const WAY = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
/** Angle of a mirror's plate, as seen from above. */
const angle = m => (m ? 1 : -1) * Math.PI / 4;

export default {
  id: 'beams', name: 'The beam', age: 'Tell Brak, Syria, about 3500 BC',
  rule: 'Tap a mirror to turn it. Lead the light over every eye.',
  boonRule: 'Win inside a mirror and it turns the right way and stays.',
  relief: { tile: TILE, inset: .95, overAt: 200 }, noTween: true, dusk: .38,
  sign(g, ink) { line(g, [[110, 250], [700, 250], [700, 520]], 74, ink, 'butt'); line(g, [[570, 120], [830, 380]], 84, ink, 'butt'); g.strokeStyle = ink; g.lineWidth = 62; g.lineCap = 'round'; g.beginPath(); g.moveTo(380, 700); g.quadraticCurveTo(700, 440, 960, 700); g.quadraticCurveTo(700, 960, 380, 700); g.stroke(); disc(g, 690, 700, 84, ink); },

  init(rng, { hard }) { return scatter(plan(rng, hard), rng, hard); },
  /** One mirror stands wrong, and it is the last. */
  near(rng, { hard }) { for (;;) { const s = plan(rng, hard), all = rng.shuffle(need(s)); s.m = s.m.map((x, i) => (s.w[i] >= 0 ? s.w[i] : x)); for (const i of all) { flip(s, i); if (!lit(s, trace(s).open)) return { s, home: 'c' + i }; flip(s, i); } } },
  /** One mirror is stuck with green rust, the wrong way round, and there is no way without it. */
  sealed(rng, { hard }) {
    for (;;) { const s = plan(rng, Math.max(.1, hard)), all = rng.shuffle(need(s).filter(i => twin(s, i) < 0)); for (const i of all.slice(0, 3)) { s.m[i] = s.w[i] ^ 1; const W = ways(s, j => j !== i, 1); if (W && !W.length) { s.f[i] = STUCK; scatter(s, rng, hard, i); return { s, key: 'c' + i }; } s.m[i] ^= 1; } }
  },
  shut(s) {
    const i = s.f.indexOf(STUCK); if (i < 0 || s.m[i] === s.w[i]) return null; const W = ways(s, j => s.f[j] === LOOSE, 1); return W && W.length ? null : 'c' + i;
  },

  slots(s, pal, v, now = 0) {
    const G = geom(s), f = flow(s, v, now), L = look(pal), p = G.s * .012, two = s.two || [];
    return [...s.c].map((k, i) => {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), o = f.open[i], on = f.hit[i] >= 0;
      return { id: 'c' + i, x: x + p, y: y + p, s: G.s - 2 * p, dim: k === '.' ? .5 : .62, tint: isEye(k) ? L.eye : (i + ((i / s.n) | 0)) & 1 ? L.floor2 : L.floor,
        label: k === 'm' ? (s.f[i] === STUCK ? 'a mirror green with rust' : s.f[i] === SET ? 'a mirror that stays' : two[0] === i || two[1] === i ? 'one of two mirrors on a shaft' : on ? 'a mirror in the light' : 'a mirror') : isEye(k) ? (o > 1 ? 'an open eye' : k === 'r' ? 'an eye that wants red light' : k === 't' ? 'an eye that wants blue light' : 'a closed eye') : k === 'x' ? 'a crystal' : k === 'p' ? 'a pillar' : k === 'R' ? 'red glass' : k === 'T' ? 'blue glass' : 'the temple floor' };
    });
  },
  /** Only while light runs or a mirror turns. */
  live(s, v, now) { return !v.calm && (!!v.flow && now < v.flow.until || !!v.no && now - v.no.t0 < 340); },
  base(g, s, pal) {
    const G = geom(s), L = look(pal), z = s.d === 0 ? [0, 1] : s.d === 1 ? [1, 0] : s.d === 2 ? [0, 1] : [1, 0], [x, y] = G.at(s.at % s.n + .5 - DX[s.d] * .5, ((s.at / s.n) | 0) + .5 - DY[s.d] * .5), cx = x - DX[s.d] * PAD / 2, cy = y - DY[s.d] * PAD / 2;
    if (g.carve) { g.fillStyle = mix(pal.bg, M.bitumen, .45); g.fillRect(0, 0, 1000, 1000); return this.wall(g, s, L, G); }
    tray(g, pal); g.fillStyle = L.wall; g.fillRect(0, 0, 1000, PAD - 8); g.fillRect(0, 1008 - PAD, 1000, PAD - 8); g.fillRect(0, 0, PAD - 8, 1000); g.fillRect(1008 - PAD, 0, PAD - 8, 1000);
    g.fillStyle = M.bitumen; const a = G.s * .30; g.fillRect(cx - (z[0] ? PAD / 2 : a), cy - (z[1] ? PAD / 2 : a), z[0] ? PAD : 2 * a, z[1] ? PAD : 2 * a);
    g.fillStyle = SUN; const b = G.s * .12; g.fillRect(cx - (z[1] ? PAD / 2 : b), cy - (z[0] ? PAD / 2 : b), z[1] ? PAD : 2 * b, z[0] ? PAD : 2 * b);
  },
  /** The wall in stone: stepped niches all along its inner side, as every temple of theirs had, and the gate with the slit in it. */
  wall(g, s, L, G) {
    const E = PAD - 16, K = 12, w = (1000 - 2 * E) / K, side = []; for (let k = 0; k < K; k++) for (const [x, y] of [[0, 0], [.30, 0], [.30, 9], [.38, 9], [.38, 18], [.62, 18], [.62, 9], [.70, 9], [.70, 0]]) side.push([E + (k + x) * w, E - y]);
    g.at(0, 32); g.fillStyle = L.wall; g.beginPath(); g.moveTo(4, 4); g.lineTo(996, 4); g.lineTo(996, 996); g.lineTo(4, 996); g.closePath(); for (let q = 0; q < 4; q++) for (let j = 0; j < side.length; j++) { let [x, y] = side[j]; for (let t = 0; t < q; t++) [x, y] = [1000 - y, x]; q || j ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill('evenodd'); g.at();
    const [x, y] = G.at(s.at % s.n + .5 - DX[s.d] * .5, ((s.at / s.n) | 0) + .5 - DY[s.d] * .5), k = Math.min(G.s, 135); for (const [m, color, glow] of [['gate', mix(L.wall, L.post, .16), 0], ['day', SUN, 2.6]]) g.solid('beams ' + m, { x: x - DX[s.d] * PAD * .52, y: y - DY[s.d] * PAD * .52, s: k, z: 2, turn: WAY[s.d], color, glow });
  },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, g.carve ? slot.tint : mix(slot.tint, M.bitumen, .46), +slot.id.slice(1), 60); },
  face(g, s, slot, pal, v, now = 0) {
    const i = +slot.id.slice(1), k = s.c[i], f = flow(s, v, now), L = look(pal), on = f.hit[i] >= 0 && now >= f.hit[i]; if (k === '.' && !s.two) return;
    const rod = this.shaft(s, i); if (rod && !g.carve) { const [a, b] = rod, P = [[500, 500], [500 + DX[a] * 516, 500 + DY[a] * 516]], Q = [[500, 500], [500 + DX[b] * 516, 500 + DY[b] * 516]]; for (const [w, c] of [[104, M.bitumen], [66, L.shaft]]) { line(g, P, w, c, 'butt'); if (b >= 0) line(g, Q, w, c, 'butt'); } }
    if (g.carve) return this.laid(g, s, i, k, f, L, v, now, on); if (k === '.') return;
    if (k === 'm') {
      const a = angle(s.m[i]) + lean(f, i, now) * (s.m[i] ? -1 : 1) + shake(v, i, now), stuck = s.f[i] === STUCK, big = fine(g, 100, 3); if (s.f[i] === SET) nails(g, L);
      disc(g, 500, 500, 300, mix(L.floor, M.bitumen, .42)); if (big) ring(g, 500, 500, 262, 20, stuck ? L.rust2 : L.bronze2); const far = fine(g, 1000, 36) ? 1 : 1.7; plate(g, a, 176 * far, M.bitumen); plate(g, a, 122 * far, stuck ? L.rust : L.bronze2); plate(g, a, 58 * far, stuck ? L.rust2 : on ? SUN : L.bronze);
      if (stuck) for (const [x, y, r] of [[330, 340, 82], [640, 400, 62], [420, 640, 70], [680, 660, 88], [520, 500, 58]]) disc(g, x, y, r, x > 500 ? L.rust : mix(L.rust, M.shell, .2)); return;
    }
    if (isEye(k)) return eyeFlat(g, L, HUE[k] || 0, wide(f, i, now), LIGHTS[HUE[k] || 0]);
    if (k === 'p') { disc(g, 500, 500, 390, M.bitumen); disc(g, 500, 500, 350, L.post); if (fine(g, 100, 2)) for (let a = 0; a < 12; a++) disc(g, 500 + 262 * Math.cos(a * Math.PI / 6), 500 + 262 * Math.sin(a * Math.PI / 6), 46, a % 2 ? L.post2 : M.bitumen); disc(g, 500, 500, 160, mix(L.post, M.bitumen, .3)); return; }
    if (k === 'x') { const P = (r, t = 0) => [0, 1, 2, 3, 4, 5].map(j => [500 + r * Math.cos(j * Math.PI / 3 + t), 500 + r * Math.sin(j * Math.PI / 3 + t)]); poly(g, P(380), M.bitumen); poly(g, P(338), on ? mix(L.crystal, SUN, .5) : L.crystal); for (let j = 0; j < 6; j += 2) poly(g, [[500, 500], P(338)[j], P(338)[j + 1]], mix(L.crystal, M.amethyst, .4)); disc(g, 500, 500, 92, on ? SUN : M.shell); return; }
    const h = HUE[k]; sigil(g, 500, h === 1 ? 540 : 500, 360, h, M.bitumen); sigil(g, 500, h === 1 ? 540 : 500, 300, h, mix(LIGHTS[h], M.bitumen, on ? 0 : .35)); sigil(g, 500, h === 1 ? 540 : 500, 150, h, mix(LIGHTS[h], M.shell, on ? .6 : .2));
  },
  /** The same in stone. */
  laid(g, s, i, k, f, L, v, now, on) {
    const z = TILE, h = HUE[k] || 0, lamp = f.hit[i] >= 0 ? f.hit[i] / 1000 || .001 : f.off[i] ? -f.off[i] / 1000 : 0, rod = this.shaft(s, i); g.top = z + 60;
    if (rod) for (const d of rod) if (d >= 0) g.solid(made('beams shaft'), { z, turn: WAY[d] + Math.PI, color: L.shaft });
    if (k === '.') return; if (k === 'm') {
      const stuck = s.f[i] === STUCK, turn = -(angle(s.m[i]) + lean(f, i, now) * (s.m[i] ? -1 : 1) + shake(v, i, now)); g.top = z + 480;
      if (s.f[i] === SET) for (const [x, y] of [[105, 105], [895, 105], [105, 895], [895, 895]]) g.solid('bead', { x, y, z: z - 10, s: 150, color: M.gold });
      if (rod) g.solid(made('beams wheel'), { z: z + 2, turn, color: L.shaft }); g.solid(made(stuck ? 'beams rust' : 'beams mirror'), { z, turn, color: stuck ? L.rust : L.bronze, rim: stuck ? L.rust2 : L.bronze2, glow: on && !stuck ? .35 : .05 }); return;
    }
    if (isEye(k)) {
      const w = wide(f, i, now), t = (a, b) => a + (b - a) * w, hue = h ? LIGHTS[h] : L.iris, look = t(1.05, .40); g.top = z + 270;
      g.solid('beams socket', { z, color: L.socket, rim: h ? mix(hue, M.bitumen, .35) : L.nail }); g.solid(made('beams eye ' + h), { z, tilt: look, color: L.white, rim: hue }); g.solid(made('beams pupil ' + h), { z, tilt: look, color: w > .5 ? LIGHTS[h] : M.bitumen, glow: w > .5 ? (w - .5) * 3.2 : 0 });
      const c = h ? mix(L.lid, hue, .38) : L.lid; g.solid(made('beams lid ' + h), { z, tilt: t(.55, -.60), color: c, rim: L.socket }); g.solid('beams lid 0', { z, turn: Math.PI, tilt: t(-.55, -1.32), color: c, rim: L.socket }); return;
    }
    if (k === 'p') { g.top = z + 570; g.solid(made('beams pillar'), { z, turn: i, color: L.post, rim: L.post2 }); return; }
    if (k === 'x') { g.top = z + 560; const color = mix(M.shell, M.amethyst, .24); g.solid('beams crystal', { z, turn: i * .7, color, rim: color, glow: lamp }); return; }
    g.top = z + 430; g.solid(made('beams claw ' + h), { z, color: L.bronze2 }); g.solid(made('beams glass ' + h), { z, color: LIGHTS[h], rim: LIGHTS[h], glow: lamp });
  },
  /** The light itself, over everything. */
  shine(g, s, f, G, mid, now) {
    const S = G.s, up = (TILE * .976 / 1000 + .232) * S, sec = t => t / 1000, star = (x, y, hue, glow, k, points, z = up) => g.solid('beams star', { x, y, z, s: S * k, kz: points, color: LIGHTS[hue], glow });
    for (const r of [...f.gone, ...f.runs]) {
      const [x, y] = this.start(s, r, G, mid), u = r.a < 0 ? .5 - PAD / S * .9 : 0, t = r.len - (r.b < 0 ? .5 - (PAD - 46) / S * .5 : s.c[r.b] === 'p' ? .33 : 0), glow = r.end ? -sec(r.end) : sec(r.t);
      g.solid('beams ray', { x: x + DX[r.d] * u * S, y: y + DY[r.d] * u * S, z: up, s: S, kz: t - u, tilt: Math.PI / 2, turn: WAY[r.d], color: LIGHTS[r.hue], glow });
      if (r.b < 0 || s.c[r.b] === 'p') star(x + DX[r.d] * t * S, y + DY[r.d] * t * S, r.hue, r.end ? glow : r.t ? sec(r.t + t * PACE) : 0, .62, 0);
      if (r.a < 0) star(x + DX[r.d] * u * S, y + DY[r.d] * u * S, 0, 0, 1.15, .25);
    }
    const hue = new Map(f.runs.map(r => [r.b, r.hue]));
    for (let i = 0; i < s.c.length; i++) {
      const k = s.c[i], [x, y] = mid(i); if (isEye(k)) { if (f.open[i] > 1) star(x, y + S * .07, HUE[k] || 0, sec(f.at[i]), .95, .16, up + S * .06); continue; }
      if (k === 'p' || k === '.') continue; const on = f.hit[i] >= 0; if (on || f.off[i] && now < f.off[i] + 200) star(x, y, on ? hue.get(i) || 0 : 0, on ? sec(f.hit[i]) : -sec(f.off[i]), k === 'x' ? .8 : 1, k === 'm' ? 1 : .5);
    }
  },
  start(s, r, G, mid) { if (r.a >= 0) return mid(r.a); const [x, y] = mid(s.at); return [x - DX[s.d] * G.s, y - DY[s.d] * G.s]; },
  /** Does the shaft between two mirrors pass here? The one or two ways it leaves this cell. */
  shaft(s, i) {
    if (!s.two) return null; const [a, b] = s.two, n = s.n, d = ((a / n) | 0) === ((b / n) | 0) ? 0 : 1; if (i === a) return [d, -1]; if (i === b) return [d + 2, -1]; if (i < a || i > b) return null;
    return (d ? i % n === a % n : ((i / n) | 0) === ((a / n) | 0)) ? [d, d + 2] : null;
  },
  over(g, s, pal, v, now = 0) {
    const G = geom(s), f = flow(s, v, now), L = look(pal), mid = i => { const [x, y] = G.at(i % s.n + .5, ((i / s.n) | 0) + .5); return [x, y]; };
    if (g.carve) return this.shine(g, s, f, G, mid, now);
    const far = fine(g, G.s, 36) ? 1 : 1.9; for (const [w, a, c] of [[.34, .13, 0], [.19, .26, 0], [.085 * far, .95, .35]]) for (const r of [...f.gone, ...f.runs]) {
      const [p, q] = extent(f, r, now); if (q <= p) continue; const [x, y] = this.start(s, r, G, mid), cut = r.a < 0 ? .5 - PAD / G.s : 0, end = r.b < 0 ? .5 : 0, u = Math.max(p, cut), t = Math.min(q, r.len - end); if (t <= u) continue;
      fade(g, a, () => line(g, [[x + DX[r.d] * u * G.s, y + DY[r.d] * u * G.s], [x + DX[r.d] * t * G.s, y + DY[r.d] * t * G.s]], w * G.s, c ? mix(LIGHTS[r.hue], M.shell, c) : LIGHTS[r.hue], 'butt'));
    }
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot) return false; const i = +a.slot.slice(1), j = twin(s, i), { v, now } = ctx; if (s.c[i] !== 'm') return false;
    if (s.f[i] !== LOOSE || j >= 0 && s.f[j] !== LOOSE) { v.no = { i: s.f[i] !== LOOSE ? i : j, t0: now }; ctx.sound('no'); return false; }
    const open = () => { const o = trace(s).open; return s.w.reduce((k, _, q) => k + (o[q] > 1), 0); }, was = open(); flow(s, v, now); flip(s, i); ctx.sound(open() > was ? 'clear' : 'turn'); return true;
  },
  status(s) { return lit(s, trace(s).open) ? 'won' : null; },
  /** The mirror a win inside this cell sets right: this one; for an eye the last wrong one on the way to it; else the nearest. */
  helped(s, i) {
    const off = wrong(s); if (!off.length || off.includes(i)) return off.length ? i : -1;
    if (isEye(s.c[i])) { const T = trace(s, s.w).runs, by = new Map(T.map(r => [r.b, r])); let r = T.find(r => r.over.some(x => x[0] === i)); for (let k = 0; r && k < 99; k++) { if (off.includes(r.a)) return r.a; r = by.get(r.a); } }
    const n = s.n, far = j => (i % n - j % n) ** 2 + (((i / n) | 0) - ((j / n) | 0)) ** 2; return off.sort((a, b) => far(a) - far(b) || a - b)[0];
  },
  boon(s, id, ctx) {
    const i = +id.slice(1), j = this.helped(s, i); if (j < 0) return 'Every mirror stands right already.';
    flow(s, ctx.v, ctx.now); const was = s.f[j], t = twin(s, j); flip(s, j); s.f[j] = SET; if (t >= 0) s.f[t] = SET; if (s.c[i] === 'm' && s.w[i] >= 0 && s.f[i] === LOOSE) s.f[i] = SET; if (j !== i && twin(s, i) >= 0) s.f[twin(s, i)] = s.f[i];
    const done = this.status(s) ? ', and every eye is open' : ''; ctx.sound('turn');
    return was === STUCK ? `The rust falls off, and the mirror turns the right way${done}.` : j === i ? `The mirror turns the right way and stays${done}.` : isEye(s.c[i]) ? `The last wrong mirror on the way to this eye turns and stays${done}.` : `The nearest wrong mirror turns the right way and stays${done}.`;
  },
  stake(s, id) {
    const i = +id.slice(1), j = this.helped(s, i); if (j < 0) return 'nothing changes, because every mirror stands right';
    const t = { ...s, m: s.m.slice() }; flip(t, j); const last = lit(t, trace(t).open) ? ', and that was the last one' : '';
    return (s.f[j] === STUCK ? (j === i ? 'the rust around you falls off and the mirror turns right' : 'the rusty mirror comes loose and turns right') : j === i ? 'the mirror around you turns the right way and stays' : isEye(s.c[i]) ? 'the last wrong mirror on the way to this eye turns and stays' : 'the nearest wrong mirror turns the right way and stays') + last;
  },
  auto(s) {
    const off = wrong(s).filter(i => s.f[i] === LOOSE && (twin(s, i) < 0 || s.f[twin(s, i)] === LOOSE)); if (!off.length) return null;
    const order = new Map(trace(s, s.w).runs.map(r => [r.b, r.far + r.len])); return { type: 'tap', slot: 'c' + off.sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99) || a - b)[0] };
  },
};
