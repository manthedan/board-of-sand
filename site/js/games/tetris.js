// Falling stones. Every mino is a board of its own, so a tetromino is four boards side by side
// falling into a larger one. Minos keep their ids for life; the engine glides them.
import { M, clamp, lerp, tray, mix, shade, fine, fade, line, rr } from '../lib.js';
import { made } from '../stage/place.js';

const N = 10, P = 50, C = (1000 - 2 * P) / N;
const TINT = [M.shell, M.lapis, M.carnelian, M.amethyst, M.turquoise, M.jasper, M.malachite];
const NAME = ['a shell stone', 'a lapis stone', 'a carnelian stone', 'an amethyst stone', 'a turquoise stone', 'a jasper stone', 'a malachite stone'];
const BOX = [4, 2, 3, 3, 3, 3, 3];
// I O T S Z J L. The order of the four minos is kept through every rotation.
const SHAPE = ['01112131', '00100111', '01112110', '01111020', '00101121', '00011121', '20011121'].map((z, t) => {
  let q = z.match(/../g).map(k => [+k[0], +k[1]]);
  return [0, 1, 2, 3].map(() => { const now = q; q = q.map(([x, y]) => [BOX[t] - 1 - y, x]); return now; });
});
const KICK = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, 0], [2, 0], [0, 2], [0, -2]];

const cells = p => SHAPE[p.t][p.r].map(([x, y]) => [x + p.x, y + p.y]);
const occ = s => { const o = new Uint8Array(N * N); for (const m of s.m) o[m[2] * N + m[1]] = 1; return o; };
const fits = (o, p) => cells(p).every(([x, y]) => x >= 0 && y >= 0 && x < N && y < N && !o[y * N + x]);
const moved = (p, dx, dy, dr = 0) => ({ ...p, x: p.x + dx, y: p.y + dy, r: (p.r + dr + 4) % 4 });
function turned(o, p, dr) { for (const [x, y] of KICK) { const q = moved(p, x, y, dr); if (fits(o, q)) return q; } return null; }
function landed(o, p) { while (fits(o, moved(p, 0, 1))) p = moved(p, 0, 1); return p; }
const done = s => s.dead || s.lines >= s.goal;

/* ---------- rules ---------- */
function draw7(s, rng) { if (!s.bag.length) s.bag = rng.shuffle([0, 1, 2, 3, 4, 5, 6]); return s.bag.pop(); }
function spawn(s, rng) {
  const t = s.next; s.next = draw7(s, rng);
  s.p = { t, r: 0, x: (N - BOX[t]) >> 1, y: t ? 0 : -1, id: s.id, u: s.u++ };
  s.id += 4; s.g = s.rest = s.slid = 0;
  if (fits(occ(s), s.p)) return;
  if (s.kind) { const c = new Set(cells(s.p).map(([x, y]) => y * N + x)); s.m = s.m.filter(m => !c.has(m[2] * N + m[1])); return; }
  s.p = null; s.dead = 1;
}
function settle(s) { cells(s.p).forEach(([x, y], i) => s.m.push([s.p.id + i, x, y, s.p.t, s.p.u])); s.p = null; }
function findFull(s) {
  const n = Array(N).fill(0); for (const m of s.m) n[m[2]]++;
  const f = []; n.forEach((k, y) => { if (k === N && !s.full.includes(y)) f.push(y); });
  s.full.push(...f); s.lines += f.length; return f.length;
}
function lock(s, ctx, quiet) {
  fall(s, ctx); settle(s);
  if (findFull(s)) { ctx.v.lit = ctx.now; ctx.sound('clear'); } else { if (!quiet) ctx.sound('place'); spawn(s, ctx.rng); }
}
function collapse(s, rng) {      // take the full rows out, let the rest down
  s.m = s.m.filter(m => !s.full.includes(m[2]));
  for (const m of s.m) m[2] += s.full.filter(y => y > m[2]).length;
  s.full = []; if (s.kind === 2) s.m = s.m.filter(m => m[2] >= N * .6);      // back from a well that was full to the brim
  if (s.p) { const o = occ(s); let q = s.p; while (q.y > -3 && !fits(o, q)) q = moved(q, 0, -1); s.p = fits(o, q) ? q : null; }
  if (!s.p) spawn(s, rng);
  s.kind = 0;
}

/* ---------- where would a good player put it? ---------- */
function worth(o, p) {
  o = o.slice(); for (const [x, y] of cells(p)) o[y * N + x] = 1;
  let lines = 0;
  for (let y = N - 1; y >= 0; y--) {
    let full = true; for (let x = 0; x < N; x++) if (!o[y * N + x]) { full = false; break; }
    if (full) { o.copyWithin(N, 0, y * N); o.fill(0, 0, N); lines++; y++; if (lines > 4) break; }
  }
  let sum = 0, holes = 0, bump = 0, high = 0, last = -1;
  for (let x = 0; x < N; x++) {
    let h = 0;
    for (let y = 0; y < N; y++) if (o[y * N + x]) { if (!h) h = N - y; } else if (h) holes++;
    sum += h; if (last >= 0) bump += Math.abs(h - last); last = h; high = Math.max(high, h);
  }
  return lines * 1.6 - sum * .5 - holes * 1.1 - bump * .2 - Math.max(0, high - 5) * .8;
}
function plan(s) {               // {keys, at}: the best placement that can be reached from here
  const o = occ(s); let best = null;
  for (let k = 0; k < (s.p.t === 1 ? 1 : 4); k++) {
    let q = s.p; const turns = k === 3 ? ['z'] : Array(k).fill('up');
    for (const t of turns) q = q && turned(o, q, t === 'z' ? -1 : 1);
    if (!q) continue;
    for (const d of [-1, 1]) for (let c = q, n = 0; fits(o, c); c = moved(c, d, 0), n++) {
      if (d > 0 && !n) continue;
      const at = landed(o, c), v = Math.round(worth(o, at) * 1e4) * 100 - (turns.length + n);
      if (!best || v > best.v) best = { v, at, keys: [...turns, ...Array(n).fill(d < 0 ? 'left' : 'right')] };
    }
  }
  return best;
}

/* ---------- a board that has been going for a while ---------- */
function rubble(s, rng, hard, rows) {
  // gaps only ever widen upwards, so every one of them can be reached from above
  const o = new Uint8Array(N * N); let gap = new Set([rng.int(N)]);
  if (rng.chance(.5)) gap.add(Math.min(N - 1, [...gap][0] + 1));
  for (let k = 0; k < rows; k++) {
    const y = N - 1 - k;
    for (let x = 0; x < N; x++) if (!gap.has(x)) o[y * N + x] = 1;
    const more = k < rows - 2 ? rng.int(2) : 2 + rng.int(3);
    for (let i = 0; i < more; i++) { const e = [...gap].flatMap(x => [x - 1, x + 1]).filter(x => x >= 0 && x < N && !gap.has(x)); gap.add(rng.chance(.7) && e.length ? rng.pick(e) : rng.int(N)); }
  }
  for (let i = 0, n = Math.round(hard * 3); i < n; i++) {      // later on, a few are buried
    const x = rng.int(N), y = N - 1 - rng.int(Math.max(1, rows - 1));
    if ([...Array(N).keys()].filter(c => o[y * N + c]).length > 6) o[y * N + x] = 0;
  }
  const free = new Set([...o.keys()].filter(i => o[i]));       // cut it into the pieces it might have come from
  while (free.size) {
    const g = [rng.pick([...free])]; free.delete(g[0]);
    while (g.length < 4) {
      const e = g.flatMap(i => [i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1, i - N, i + N]).filter(i => free.has(i));
      if (!e.length) break;
      const n = rng.pick(e); g.push(n); free.delete(n);
    }
    const t = kindOf(g) ?? rng.int(7), u = s.u++;
    g.sort((a, b) => a - b).forEach(i => s.m.push([s.id++, i % N, (i / N) | 0, t, u]));
  }
}
const norm = q => { const a = Math.min(...q.map(k => k[0])), b = Math.min(...q.map(k => k[1])); return q.map(([x, y]) => (x - a) + (y - b) * 4).sort((x, y) => x - y).join(); };
const KINDS = new Map(SHAPE.flatMap((rs, t) => rs.map(q => [norm(q), t])));
const kindOf = g => (g.length === 4 ? KINDS.get(norm(g.map(i => [i % N, (i / N) | 0]))) : undefined);

function deal(rng, hard) {
  const s = {
    goal: Math.round(3 + 6 * hard), lines: 0, m: [], p: null, bag: [], next: 0, id: 1, u: 1, full: [], kind: 0,
    iv: Math.round(720 - 460 * hard), g: 0, rest: 0, slid: 0, go: 0, dead: 0,
  };
  rubble(s, rng, hard, hard < .12 ? 3 : 4);
  s.next = draw7(s, rng); spawn(s, rng);
  return s;
}

/* ---------- drawing ---------- */
const sx = x => P + x * C, W = C - 6;
// In stone (heights in board units / 1000): the well is FLOOR deep, a piece in the air hangs HOVER above its floor
const FLOOR = -46, HOVER = 26, H = 600, DEEP = 34, FALL = n => 90 + 62 * Math.sqrt(n);
/** Which minos are one stone? Marks one of each group to carry the whole, and tells all of them who their mates are.
    A full row breaks out of its stones, and a stone that a row was taken out of heals once it has fallen shut. */
function join(out, v, now) {
  const fell = v && v.fell && now - v.fell.t0 < 420 ? v.fell.d : null, at = new Map();
  for (const k of out) { k.key = k.u + (k.lit ? '/' + k.n : '') + (fell && fell[k.id] ? 'f' + fell[k.id] : ''); at.set(k.r * N + k.c, k); }
  for (const k of out) {
    if (k.mates) continue;
    const g = [k]; k.mates = g;
    for (let i = 0; i < g.length && g.length < 4; i++) for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const c = g[i].c + x, o = c >= 0 && c < N && at.get((g[i].r + y) * N + c);
      if (o && !o.mates && o.key === k.key && g.length < 4) { o.mates = g; g.push(o); }
    }
    const a = g.reduce((p, q) => (q.r < p.r || (q.r === p.r && q.c < p.c) ? q : p));
    a.shape = shapeOf(g.map(q => [q.c, q.r]));
  }
}
function shapeOf(c) { c.sort((a, b) => a[1] - b[1] || a[0] - b[0]); return c.map(q => q[0] - c[0][0] + ',' + (q[1] - c[0][1])).join(' '); }
/** The piece in the air is one heavy thing: its middle runs after the place it should have, and so does its turn. */
function fall(s, ctx) {
  const f = ctx.v.fly, b = BOX[s.p.t] / 2; if (!f || f.u !== s.p.u) return;
  const x = sx(s.p.x + b), y = sx(s.p.y + b), d = Math.max(0, y - f.y) / C;
  ctx.v.land = { t0: ctx.now, u: s.p.u, x, y, dx: f.x - x, dy: f.y - y, a: f.a, z: f.z, T: 55 + 34 * Math.sqrt(d), hit: 3 + 5 * Math.sqrt(d) };
}
function follow(v, now, x, y, u, calm) {
  let f = v.fly; if (f && f.at === now && f.u === u) return f;
  if (!f || f.u !== u) f = v.fly = { u, x, y: calm ? y : y - 40, a: 0, z: calm ? HOVER : 150, at: now };
  const dt = clamp(now - f.at, 0, 60); f.at = now;
  if (calm) { f.x = x; f.y = y; f.a = 0; f.z = HOVER; return f; }
  const q = 1 - Math.exp(-dt / 34), z = 1 - Math.exp(-dt / 70); f.x += (x - f.x) * q; f.y += (y - f.y) * q; f.a -= f.a * (1 - Math.exp(-dt / 42)); f.z += (HOVER - f.z) * z; return f;
}
/** Outline of a set of cells, drawn just inside it. */
function outline(g, list, w, color) {
  const has = new Set(list.map(([x, y]) => x + y * N)), h = w / 2 + 3;
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
  for (const [x, y] of list) {
    const X = sx(x), Y = sx(y), l = x > 0 && has.has(x - 1 + y * N), r = x < N - 1 && has.has(x + 1 + y * N), u = has.has(x + (y - 1) * N), d = has.has(x + (y + 1) * N);
    const x0 = l ? X - h : X + h, x1 = r ? X + C + h : X + C - h, y0 = u ? Y - h : Y + h, y1 = d ? Y + C + h : Y + C - h;
    if (!u) { g.moveTo(x0, Y + h); g.lineTo(x1, Y + h); }
    if (!d) { g.moveTo(x0, Y + C - h); g.lineTo(x1, Y + C - h); }
    if (!l) { g.moveTo(X + h, y0); g.lineTo(X + h, y1); }
    if (!r) { g.moveTo(X + C - h, y0); g.lineTo(X + C - h, y1); }
  }
  g.stroke();
}

/** A mino's colour. Each has its own slight shade, and a full row turns to gold from the middle out. */
function stone(k, pal, v, now) {
  const c = shade(k.tint, ((k.n * 7) % 5 - 2) * .008);
  if (k.off) return mix(c, pal.bg, .55);
  if (!k.lit) return c;
  return mix(c, M.gold, .88 * lit(k, v, now));
}
const lit = (k, v, now) => (v.lit ? clamp((now - v.lit - 60 - Math.abs(k.x + W / 2 - 500) * .22) / 60) : 1);
const corners = j => [12, 9, 3, 6].map(m => (j & m ? 0 : 110));
const dark = pal => mix(pal.bg, M.bitumen, .5), floor = pal => mix(dark(pal), pal.tint, .13);     // the well and its cells
function chevron(g, x, y, a, pal) {
  g.save(); g.translate(x, y); g.rotate(a);
  for (const [w, c] of g.carve ? [[11, M.gold]] : [[17, pal.bg], [9, M.shell]]) line(g, [[-9, -17], [9, 0], [-9, 17]], w, c);
  g.restore();
}

export default {
  id: 'tetris', name: 'Falling stones', age: 'Moscow, 1984',
  rule: 'Drag or tap beside the piece to move it, tap on it to turn it, and flick down to drop it. Fill one row for every mark in the frame.',
  boonRule: 'Win inside any stone and its whole row fills in and clears, as soon as its piece has landed.',
  keys: ['left', 'right', 'up', 'down', 'space', 'z'], drag: true, tween: 120,

  init: (rng, { hard }) => deal(rng, hard),
  near(rng, { hard }) {
    const s = deal(rng, hard); s.lines = s.goal - 1;
    const n = Array(N).fill(0); s.m.forEach(m => n[m[2]]++);
    const y = n.indexOf(Math.max(...n));
    return { s, home: 'm' + rng.pick(s.m.filter(m => m[2] === y))[0] };
  },

  slots(s, pal, v, now) {
    const all = s.m.map(m => m.slice()), out = [];
    if (s.p) cells(s.p).forEach(([x, y], i) => all.push([s.p.id + i, x, y, s.p.t, s.p.u, 1]));
    const at = new Map(all.map(m => [m[2] * N + m[1], m[4]]));
    for (const [id, x, y, t, u, air] of all) {
      const same = (dx, dy) => x + dx >= 0 && x + dx < N && at.get((y + dy) * N + x + dx) === u;
      out.push({
        id: 'm' + id, x: sx(x) + 3, y: sx(y) + 3, s: W, tint: TINT[t], label: NAME[t],
        n: id, c: x, r: y, u, j: same(1, 0) + 2 * same(0, 1) + 4 * same(-1, 0) + 8 * same(0, -1) + 16 * (same(1, 0) && same(0, 1) && same(1, 1)), air: !!air, lit: s.full.includes(y), off: !!s.dead,
      });
    }
    join(out, v, now);
    return out;
  },
  relief: { inset: .79 },
  live: (s, v, now) => !!(v.fell && now - v.fell.t0 < 420),       // stones that are falling are cut anew until they lie
  /** Where a mino is, in stone: the engine's own glide is for the flat board. */
  slot3(T, k, m, s, v, now) {
    let x = k.x + W / 2, y = k.y + W / 2, z = FLOOR, a = 0, w = W / 1000;
    if (k.air && s.p && k.u === s.p.u) {
      const b = BOX[s.p.t] / 2, cx = sx(s.p.x + b), cy = sx(s.p.y + b), f = follow(v, now, cx, cy, k.u, v.calm), c = Math.cos(f.a), q = Math.sin(f.a), dx = x - cx, dy = y - cy;
      a = f.a; x = f.x + dx * c + dy * q; y = f.y - dx * q + dy * c; z += f.z;
    } else if (!v.calm) {
      const L = v.land, F = v.fell, d = F && F.d[k.id];
      if (L && now - L.t0 < 600) {
        const t = now - L.t0, after = t - L.T;
        if (k.u === L.u && after < 0) {                        // on its way down: faster and faster
          const p = t / L.T, e = 1 - p * p, r = Math.max(0, 1 - t / 45); a = L.a * r; const c = Math.cos(a), q = Math.sin(a), dx = x - L.x, dy = y - L.y;
          x = L.x + dx * c + dy * q + L.dx * r; y = L.y - dx * q + dy * c + L.dy * e; z += L.z * e;
        } else if (after >= 0) {                               // and the whole well feels it
          const far = k.u === L.u ? 0 : Math.hypot(x - L.x, y - L.y), b = after - far * .12;
          if (b > 0) z += L.hit * (far ? .8 * Math.exp(-far / 170) : 1) * Math.abs(Math.sin(b / 34)) * Math.exp(-b / 55);
        }
      }
      if (d) { const t = now - F.t0, f = FALL(d); y -= d * C * (1 - clamp(t / f) ** 2); if (t > f) z += 9 * Math.sqrt(d) * Math.abs(Math.sin((t - f) / 38)) * Math.exp(-(t - f) / 60); }
    }
    let up = 0; if (v.lift3) for (const q of k.mates || []) { const l = v.lift3.get(q.id); if (l && l.x > up) up = l.x; }
    const c = Math.cos(a) * w, q = Math.sin(a) * w;
    return new T.Matrix4().set(c, -q, 0, x / 1000 - .5, q, c, 0, .5 - y / 1000, 0, 0, w, z / 1000 + up * w, 0, 0, 0, 1);
  },
  base(g, s, pal, v, now) {
    if (g.carve) return this.carveBase(g, s, pal, v, now);
    tray(g, pal);
    const well = dark(pal);
    g.fillStyle = well; rr(g, P - 5, P - 5, 1010 - 2 * P, 1010 - 2 * P, 8); g.fill();
    if (fine(g, C, 14)) {
      g.fillStyle = floor(pal);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { rr(g, sx(x) + 3, sx(y) + 3, W, W, 5); g.fill(); }
    }
    if (fine(g, 20, 3)) {
      const gap = Math.min(40, 420 / s.goal);                  // one mark in the frame for every row
      for (let i = 0; i < s.goal; i++) {
        const x = 500 + (i - (s.goal - 1) / 2) * gap;
        rr(g, x - 13, 25, 26, 12, 4); g.fillStyle = i < s.lines ? pal.accent : mix(pal.bg, M.shell, .3); g.fill();
        if (i >= s.lines) { rr(g, x - 9, 29, 18, 4, 2); g.fillStyle = pal.bg; g.fill(); }
      }
      const q = SHAPE[s.next][0], w = 12, x0 = 950 - BOX[s.next] * w, y0 = s.next ? 19 : 13;    // what comes next
      g.fillStyle = TINT[s.next]; for (const [x, y] of q) g.fillRect(x0 + x * w, y0 + y * w, w - 1.5, w - 1.5);
    }
    if (s.p && !s.full.length) {
      const at = cells(landed(occ(s), s.p)), c = TINT[s.p.t];
      fade(g, .16, () => { g.fillStyle = c; for (const [x, y] of at) g.fillRect(sx(x) + 3, sx(y) + 3, W, W); });
      outline(g, at, 5, mix(c, M.shell, .3));
    }
  },
  /** The well, cut deep into its frame, with the count and the next piece let into the rim. */
  carveBase(g, s, pal, v, now) {
    const well = dark(pal), q = 1010 - 2 * P;
    g.at(-60, 60 + FLOOR - 2); g.fillStyle = well; g.fillRect(0, 0, 1000, 1000);
    g.solid('frame well', { z: 0, color: pal.bg, rim: pal.tint });
    g.solid('well floor', { x: 500, y: 500, s: C, z: FLOOR, color: floor(pal) });
    const gap = Math.min(46, 420 / s.goal);
    for (let i = 0; i < s.goal; i++) { const got = i < s.lines; g.solid('b stud', { x: 500 + (i - (s.goal - 1) / 2) * gap, y: 23, s: 15, z: got ? 9 : 7, color: got ? M.gold : M.bitumen, rim: got ? M.gold : mix(pal.tint, M.shell, .5), glow: got ? .3 : 0 }); }
    const c = SHAPE[s.next][0].map(k => k.slice()), k = 18, X = c.map(q => q[0]), Y = c.map(q => q[1]), l = Math.min(...X), t = Math.min(...Y), w = (Math.max(...X) - l + 1) * k, h = (Math.max(...Y) - t + 1) * k, x0 = 946 - w, name = shapeOf(c);      // what comes next lies on a tablet in the corner
    g.at(4, 10); g.fillStyle = mix(pal.tint, M.shell, .3); g.fillRect(x0 - 9, 23 - h / 2 - 4, w + 18, h + 8); g.at(13, 4); g.fillStyle = M.bitumen; g.fillRect(x0 - 5, 23 - h / 2 - 1, w + 10, h + 2); g.at();
    g.solid(made('mino ' + name), { x: x0 + (c[0][0] - l + .5) * k, y: 23 - h / 2 + (c[0][1] - t + .5) * k, s: k * W / C, z: 16, color: TINT[s.next] });
    if (s.p && !s.full.length) {
      const at = cells(landed(occ(s), s.p)), t = TINT[s.p.t], name = shapeOf(at);
      g.solid(made('lands ' + name), { x: sx(at[0][0] + .5), y: sx(at[0][1] + .5), s: W, z: FLOOR + 1, color: mix(t, M.shell, .5), glow: .5 });      // it glows, for the floor of a dark well is dark
    }
  },
  cell(g, s, k, pal, v, now) {
    const c = stone(k, pal, v, now), j = k.j;
    if (g.carve) {                                             // the first mino of a stone brings all of it
      if (k.shape) g.solid(made('mino ' + k.shape), { color: k.lit && lit(k, v, now) > .5 ? M.gold : c, glow: k.lit ? lit(k, v, now) * (.1 + 1.3 * Math.exp(-Math.max(0, now - (v.lit || now)) / 170)) : 0 });
      g.top = H - DEEP; return;
    }
    g.fillStyle = c;                                           // one slab: joined sides reach across the gap
    if (!fine(g, 1000, 6)) { g.fillRect(-30, -30, 1060, 1060); return; }
    g.beginPath(); g.roundRect(0, 0, 1000, 1000, corners(j)); g.fill();
    if (j & 1) g.fillRect(990, 0, 90, 1000);
    if (j & 2) g.fillRect(0, 990, 1000, 90);
    if (j & 16) g.fillRect(990, 990, 90, 90);
  },
  face(g, s, k, pal, v, now) {
    if (g.carve || !fine(g, 1000, 14)) return;
    const c = stone(k, pal, v, now), j = k.j, e = 34;
    fade(g, k.lit ? .8 : .52, () => { g.fillStyle = c; g.fillRect(0, 0, 1000, 1000); });
    g.strokeStyle = c; g.lineWidth = 120; rr(g, 50, 50, 900, 900, 90); g.stroke();       // the board is set in its stone
    g.fillStyle = floor(pal); g.beginPath(); g.rect(-2, -2, 1004, 1004); g.roundRect(0, 0, 1000, 1000, corners(j)); g.fill('evenodd');
    if (!fine(g, 1000, 34)) return;
    const x0 = j & 4 ? -e : 90, x1 = j & 1 ? 1000 + e : 910;
    if (!(j & 8)) { g.fillStyle = shade(c, .07); g.fillRect(x0, 26, x1 - x0, 34); }
    if (!(j & 2)) { g.fillStyle = shade(c, -.08); g.fillRect(x0, 940, x1 - x0, 34); }
    g.fillStyle = shade(c, -.07);                                                        // a fine joint between minos
    if (j & 1) g.fillRect(1000 + e - 9, 0, 18, 1000);
    if (j & 2) g.fillRect(0, 1000 + e - 9, 1000, 18);
  },
  over(g, s, pal) {
    if (g.carve) { g.at(14, 12); g.glow = .5; } else for (const y of s.full) { g.strokeStyle = M.gold; g.lineWidth = 8; rr(g, P - 1, sx(y) - 1, N * C + 2, C + 2, 14); g.stroke(); }
    if (s.go || !s.p || s.full.length || done(s) || g.px < .45) return;     // it waits: the ways it can go
    const c = cells(s.p), xs = c.map(k => k[0]), ys = c.map(k => k[1]), l = Math.min(...xs), r = Math.max(...xs) + 1, b = Math.max(...ys) + 1, o = occ(s);
    const my = sx((Math.min(...ys) + b) / 2);
    if (fits(o, moved(s.p, -1, 0))) chevron(g, sx(l) - 38, my, Math.PI, pal);
    if (fits(o, moved(s.p, 1, 0))) chevron(g, sx(r) + 38, my, 0, pal);
    if (fits(o, moved(s.p, 0, 1))) chevron(g, sx((l + r) / 2), sx(b) + 38, Math.PI / 2, pal);
  },

  act(s, a, ctx) {
    if (done(s) || !s.p || s.full.length) return false;
    const v = ctx.v, o = occ(s), p = s.p;
    const wake = () => { s.go = 1; v.tk = ctx.now; };
    const put = (q, snd) => { if (!q) return false; wake(); s.p = q; if (s.rest && s.slid < 12) { s.rest = 0; s.slid++; } if (snd) ctx.sound(snd); return true; };
    const side = (d, n = 1) => { let q = p; while (n-- > 0 && fits(o, moved(q, d, 0))) q = moved(q, d, 0); return q === p ? false : put(q, 'tick'); };
    const spin = d => { const q = turned(o, p, d); if (q && v.fly) v.fly.a += d * Math.PI / 2; return put(q, 'turn'); };
    const drop = () => { wake(); s.p = landed(o, p); ctx.sound('drop'); lock(s, ctx, true); return true; };
    const soft = () => { const q = moved(p, 0, 1); if (!fits(o, q)) return drop(); wake(); s.p = q; s.g = 0; return true; };
    const held = () => { const w = ctx.now - (v.sp ?? -1e9); if (a.key === 'space') v.sp = ctx.now; return w >= 0 && w < 80; };   // a key held down drops one piece, not ten

    if (a.type === 'key') return { left: () => side(-1), right: () => side(1), up: () => spin(1), z: () => spin(-1), down: soft, space: held() ? () => false : drop }[a.key]?.() ?? false;
    if (a.type === 'swipe') return { left: () => side(-1, N), right: () => side(1, N), up: () => spin(1), down: drop }[a.dir]();
    if (a.type === 'tap' && a.x != null) {
      const xs = cells(p).map(k => k[0]), l = Math.min(...xs), r = Math.max(...xs) + 1, m = l + 1 === r ? .4 : .1, x = (a.x - P) / C;
      return x < l - m ? side(-1) : x > r + m ? side(1) : spin(1);
    }
    if (a.type !== 'drag') return false;
    // the piece follows the finger sideways; down is a flick to drop or a slow pull; up turns
    if (a.phase === 'end') { v.d = null; return false; }
    if (a.phase === 'start' || !v.d) { v.d = { x: a.phase === 'start' ? a.x0 : a.x, y: a.phase === 'start' ? a.y0 : a.y, t: ctx.now, u: p.u, c: p.x, r: p.y, m: '' }; if (a.phase === 'start') return false; }
    const d = v.d, dx = (a.x - d.x) / C, dy = (a.y - d.y) / C;
    if (d.u !== p.u) { if (d.m !== 'h') return false; Object.assign(d, { x: a.x, y: a.y, u: p.u, c: p.x }); return false; }
    if (!d.m) {
      if (Math.abs(dx) > .55 && Math.abs(dx) > Math.abs(dy)) d.m = 'h';
      else if (dy < -.9) { d.m = 'up'; return spin(1); }
      else if (dy > 1.1) { if (ctx.now - d.t < 170) { d.m = 'drop'; return drop(); } d.m = 'v'; }
    }
    if (d.m === 'h') { const n = d.c + Math.round(dx) - p.x; return n ? side(Math.sign(n), Math.abs(n)) : false; }
    if (d.m === 'v' && d.r + Math.floor(dy) > p.y && fits(o, moved(p, 0, 1))) return soft();
    return false;
  },
  tick(s, dt, ctx) {
    const v = ctx.v;
    if (v.tk && ctx.now - v.tk > 600) s.go = 0;                // you have been away: it waits for you
    if (!s.go || done(s)) return false;
    v.tk = ctx.now;
    if (!s.p || s.full.length) return false;
    const q = moved(s.p, 0, 1);
    if (!fits(occ(s), q)) { s.rest += dt; if (s.rest < 480) return false; lock(s, ctx); return true; }
    s.g += dt; s.rest = 0;
    if (s.g < s.iv) return false;
    s.g = 0; s.p = q; return true;
  },
  pending: s => (s.full.length && !done(s) ? (s.kind ? 1050 : 240) : 0),
  step(s, ctx) {
    const was = s.m.map(m => [m[0], m[2]]); collapse(s, ctx.rng); ctx.v.d = null;
    const d = {}; for (const [id, y] of was) { const m = s.m.find(k => k[0] === id); if (m && m[2] > y) d['m' + id] = m[2] - y; }
    ctx.v.fell = { t0: ctx.now, d };
  },
  status: s => (s.lines >= s.goal ? 'won' : s.dead ? 'lost' : null),

  boon(s, id, ctx) {
    if (s.full.length) collapse(s, ctx.rng);
    const n = +id.slice(1); let said = 'The row fills in and clears.';
    if (s.p && n >= s.p.id && n < s.p.id + 4) { s.p = plan(s).at; fall(s, ctx); settle(s); findFull(s); said = 'The piece lands, and its row fills in and clears.'; }
    const m = s.m.find(k => k[0] === n) || s.m.reduce((a, b) => (b[2] > a[2] ? b : a), [0, 0, N - 1, 0]), y = m[2], o = occ(s);
    if (s.p) { while (s.p.y > -3 && cells(s.p).some(c => c[1] === y)) s.p = moved(s.p, 0, -1); if (!fits(o, s.p)) s.p = null; }
    const u = s.u++;
    for (let x = 0; x < N; x++) if (!o[y * N + x]) s.m.push([s.id++, x, y, m[3], u]);
    findFull(s); ctx.v.lit = ctx.now; s.kind = 1; s.go = 0; s.g = s.rest = 0;
    return said;
  },
  /** The stone that sealed the well: it lies where the next piece would have come in. */
  wound(s) {
    const far = m => m[2] * 10 + Math.abs(m[1] - (N - 1) / 2) + (m[2] < 2 && m[1] > 2 && m[1] < 7 ? 0 : 200);
    return 'm' + s.m.reduce((a, b) => (far(b) < far(a) ? b : a))[0];
  },
  revive(s, id, ctx) {
    s.dead = 0; const n = s.lines, say = this.boon(s, id, ctx); s.lines = n;      // this row is your way back, not one of those you owe
    s.kind = 2; return say.slice(0, -1) + ', and the upper half of the well turns to sand.';
  },
  stake(s, id) {
    const n = +id.slice(1);
    return s.p && n >= s.p.id && n < s.p.id + 4 ? 'the piece around you lands, and its row fills in and clears' : 'the row around you fills in and clears';
  },
  auto(s) {
    if (!s.p || s.full.length || done(s)) return null;
    const key = plan(s).keys[0] || 'space';
    return { type: 'key', key, dir: { space: 'down', z: 'up' }[key] || key };
  },
};
