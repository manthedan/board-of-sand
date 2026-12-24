// Mancala, by the rules of Kalah. Seeds run right along the near row, through
// your store, and back left along the far row. Half of all the seeds wins.
import { M, tray, tile, disc, ring, line, rr, text, rosette, mix, shade, fine, fade, clamp, lerp, easeOut } from '../lib.js';

/* ---------- the stone ----------
   Pits 0 to n-1 are yours from left to right, n is your store, n+1 to 2n are
   theirs from right to left, 2n+1 is their store. Seeds are numbered, and
   s.p[i] lists the seeds in pit i, so every pebble keeps its colour. */
const memo = {};
function plan(n, goal) {
  const k = n + '/' + goal;
  if (memo[k]) return memo[k];
  const pitch = 912 / n, d = Math.min(pitch - 12, 188), T = n === 6 ? 224 : n === 5 ? 214 : 200, gap = 14;
  const rowY = [500 + gap / 2, 500 - gap / 2 - d], top = [956 - T, 44];
  const band = [(rowY[0] + d + top[0]) / 2, (rowY[1] + 44 + T) / 2];
  const pit = [];
  for (let i = 0; i < n; i++) { const x = 44 + (i + .5) * pitch - d / 2; pit[i] = { x, y: rowY[0], s: d }; pit[2 * n - i] = { x, y: rowY[1], s: d }; }
  const m = T - 30;
  pit[n] = { x: 956 - 15 - m, y: top[0] + 15, s: m }; pit[2 * n + 1] = { x: 44 + 15, y: 44 + 15, s: m };
  // the cups of a store fill from the round end outward, three by three, and taper to the goal
  const cols = Math.ceil((goal - 1) / 3) + 1, x0 = 956 - T - 2, w = (x0 - 66) / cols, h = Math.min(T * .3, w), cup = [];
  for (let j = 0; j < goal; j++) {
    const last = j === goal - 1, c = last ? cols - 1 : (j / 3) | 0, inCol = last ? 1 : Math.min(3, goal - 1 - c * 3);
    cup.push([x0 - (c + .5) * w, top[0] + T / 2 + (last ? 0 : j % 3 - (inCol - 1) / 2) * h]);
  }
  return (memo[k] = { n, pitch, d, T, top, band, pit, cup, w, seed: Math.min(d * .138, h * .4) });
}
const planOf = s => plan(s.n, s.goal);
const mid = q => [q.x + q.s / 2, q.y + q.s / 2];
const cupOf = (G, who, j) => {                             // seeds beyond the goal lie between the cups
  const k = G.cup.length, [x, y] = G.cup[j % k], X = j < k ? x : x - G.w / 2;
  return who === 1 ? [X, y] : [1000 - X, 1000 - y];
};

/* ---------- seeds ---------- */
const STONES = [M.shell, M.turquoise, M.carnelian, M.shell, M.jasper, M.lapis, M.rose, M.malachite].map(c => (c === M.lapis || c === M.malachite || c === M.carnelian ? shade(c, .07) : c));
function pebble(g, x, y, r, id) {
  const c = STONES[id % STONES.length], a = id * 2.4, w = r * (1.06 + (id * 7 % 5) * .025), h = r * (.94 - (id * 3 % 4) * .035);
  if (!fine(g, r, 1.6)) { disc(g, x, y, r, c); return; }
  g.fillStyle = M.bitumen; g.beginPath(); g.ellipse(x, y, w + r * .16, h + r * .16, a, 0, 7); g.fill();
  g.fillStyle = c; g.beginPath(); g.ellipse(x, y, w, h, a, 0, 7); g.fill();
  if (fine(g, r, 7)) { g.fillStyle = shade(c, c === M.shell ? .05 : .1); g.beginPath(); g.ellipse(x - r * .26, y - r * .32, r * .34, r * .2, -.6, 0, 7); g.fill(); }
}
// Where the j-th of k seeds lies in a heap, in units of one seed's radius.
const HEX = [[0, 0], ...[0, 1, 5, 2, 4, 3].map(i => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)])];
function heap(k, turn) {
  const out = [], first = Math.min(k, 7); let cx = 0, cy = 0;
  for (let j = 0; j < first; j++) { cx += HEX[j][0]; cy += HEX[j][1]; }
  for (let j = 0; j < k; j++) {
    const layer = Math.floor(j / 7), size = [2.12, 1.5, .95][Math.min(layer, 2)], [x, y] = HEX[j % 7], a = turn + layer * .52;
    const X = (x - (layer ? 0 : cx / first)) * size + Math.sin(j * 5.1 + turn) * .1, Y = (y - (layer ? 0 : cy / first)) * size + Math.cos(j * 3.7 + turn) * .1;
    out.push([X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a)]);
  }
  return out;
}

/* ---------- in the round: a thick slab, wells cut through it down to the floor, real pebbles ---------- */
const LID = 42, BED = 12;                                     // heights of the slab and of the floor of a pit, in thousandths of the board
/** Cups lie closer in a trough you look into over its near wall. */
const sunk = (G, y) => { for (const t of G.top) if (y > t && y < t + G.T) return t + G.T / 2 - 7 + (y - t - G.T / 2) * .88; return y; };
/** Loops for wells and marks: smoother than arc() makes them at this size. */
function loop(g, x, y, r, turn = 0) { for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2 + turn; g[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); }
const seed3 = (g, x, y, r, id, z, tilt = 0, o) => g.solid('pebble', { x, y, s: 2 * r * (.95 + (id * 7 % 5) * .025), z, turn: id * 2.4, tilt, color: STONES[id % STONES.length], ...o });
/** How k pebbles come to lie on each other: [x, y, z] in radii of a pebble, from the floor up. */
const PILE = [];
function pile(k) {
  if (PILE[k]) return PILE[k];
  const out = [], a = k < 4 ? k : k < 6 ? k - 1 : Math.min(7, Math.ceil(k * .68)), rest = k - a, b = Math.min(rest, a > 5 ? 5 : a > 4 ? 3 : 2);
  [a, b, Math.min(rest - b, 3), Math.max(0, rest - b - 3)].forEach((n, l) => {
    const ringed = n === 7 ? 6 : n, R = n < 2 ? 0 : n < 3 ? 1.04 : 1.06 / Math.sin(Math.PI / ringed);
    for (let i = 0; i < n; i++) { const c = i === 6, t = i / ringed * Math.PI * 2 + l * .9 + k; out.push([c ? 0 : Math.cos(t) * R, c ? 0 : Math.sin(t) * R, .64 + l * 1.12]); }
  });
  return (PILE[k] = out);
}

/* ---------- rules ---------- */
const store = (n, who) => (who === 1 ? n : 2 * n + 1);
const sideOf = (n, i) => (i < n ? 1 : i > n && i <= 2 * n ? 2 : 0);
const onward = (n, i, who) => { do i = (i + 1) % (2 * n + 2); while (i === store(n, 3 - who)); return i; };
const pits = (n, who) => Array.from({ length: n }, (_, i) => (who === 1 ? i : n + 1 + i));
const bare = (s, who) => pits(s.n, who).every(i => !s.p[i].length);
const pitOf = (n, id) => (id === 'mine' ? n : id === 'theirs' ? 2 * n + 1 : +id.slice(1) + (id[0] === 'b' ? n + 1 : 0));
const idOf = (n, i) => (i < n ? 'a' + i : i === n ? 'mine' : i === 2 * n + 1 ? 'theirs' : 'b' + (i - n - 1));

/** Pour seeds from pit i into a store, and let them be seen flying there. */
function pour(s, i, who, ctx, max = 99) {
  const G = planOf(s), from = s.p[i], to = s.p[store(s.n, who)], go = from.splice(Math.max(0, from.length - max));
  if (ctx) {
    const v = ctx.v, own = i === store(s.n, 3 - who), at = own ? cupOf(G, 3 - who, from.length) : mid(G.pit[i]);
    if (!v.fly || ctx.now - v.fly.t0 > 30) v.fly = { t0: ctx.now, seeds: [] };
    go.forEach((id, j) => v.fly.seeds.push([id, ...at, ...cupOf(G, who, to.length + j)]));
  }
  to.push(...go);
  return go.length;
}
function lift(s, i, ctx) {
  s.hand = s.p[i]; s.p[i] = []; s.at = i; ctx.v.sown = null;
  ctx.sound(s.turn === 1 ? 'place' : 'reply');
}
function sow(s, ctx) {
  const n = s.n, who = s.turn;
  ctx.v.sown = { from: s.at, t0: ctx.now };
  s.at = onward(n, s.at, who); s.p[s.at].push(s.hand.shift()); ctx.sound('tick');
  if (s.hand.length || over(s)) return;
  if (s.at === store(n, who)) ctx.say(who === 1 ? 'Last seed in your store. Sow again.' : 'Last seed in their store. They sow again.');
  else {
    const across = 2 * n - s.at;
    if (sideOf(n, s.at) === who && s.p[s.at].length === 1 && s.p[across].length) {
      const k = pour(s, s.at, who, ctx) + pour(s, across, who, ctx);
      ctx.sound('clear'); ctx.say(who === 1 ? `You take ${k} seeds.` : `They take ${k} seeds.`);
    }
    s.turn = 3 - who;
  }
  if (!over(s) && (bare(s, 1) || bare(s, 2))) {           // one side is bare: the rest go to their owners
    for (const w of [1, 2]) for (const i of pits(n, w)) if (s.p[i].length) pour(s, i, w, ctx);
    ctx.sound('clear');
  }
}
const over = s => (s.p[s.n].length >= s.goal ? 'won' : s.p[2 * s.n + 1].length >= s.goal ? 'lost' : null);

/* ---------- thinking: alpha-beta on plain counts ---------- */
const stack = Array.from({ length: 12 }, () => new Int16Array(14));
function play(c, n, i, who) {                              // sows in place; true if `who` moves again
  let k = c[i], at = i; c[i] = 0;
  const mine = store(n, who);
  while (k--) { at = onward(n, at, who); c[at]++; }
  if (at !== mine && sideOf(n, at) === who && c[at] === 1 && c[2 * n - at]) { c[mine] += 1 + c[2 * n - at]; c[at] = c[2 * n - at] = 0; }
  let a = 0, b = 0;
  for (let j = 0; j < n; j++) { a += c[j]; b += c[n + 1 + j]; }
  if (!a || !b) { c[n] += a; c[2 * n + 1] += b; for (let j = 0; j < n; j++) c[j] = c[n + 1 + j] = 0; }
  return at === mine;
}
function look(c, n, goal, who, depth, lo, hi) {            // value for you, player 1
  const x = c[n], y = c[2 * n + 1];
  if (x >= goal) return 500 + depth; if (y >= goal) return -500 - depth;
  if (depth <= 0) { let side = 0; for (let j = 0; j < n; j++) side += c[j] - c[n + 1 + j]; return x - y + side * .12; }
  const next = stack[depth]; let top = who === 1 ? -1e9 : 1e9, moved = false;
  for (let k = n - 1; k >= 0; k--) {
    const i = who === 1 ? k : n + 1 + k;
    if (!c[i]) continue;
    moved = true; next.set(c);
    const again = play(next, n, i, who), v = look(next, n, goal, again ? who : 3 - who, depth - 1, lo, hi);
    if (who === 1) { if (v > top) top = v; if (v > lo) lo = v; } else { if (v < top) top = v; if (v < hi) hi = v; }
    if (lo >= hi) break;
  }
  return moved ? top : x - y;
}
function think(s, who, depth) {
  const n = s.n, c = new Int16Array(14), next = new Int16Array(14); s.p.forEach((q, i) => { c[i] = q.length; });
  let best = -1, top = -1e9;
  for (let k = n - 1; k >= 0; k--) {
    const i = who === 1 ? k : n + 1 + k;
    if (!c[i]) continue;
    next.set(c);
    const again = play(next, n, i, who), v = look(next, n, s.goal, again ? who : 3 - who, depth - 1, -1e9, 1e9) * (who === 1 ? 1 : -1);
    if (v > top + 1e-6) { top = v; best = i; }
  }
  return best;
}

/* ---------- boons ---------- */
function steal(s, k, ctx) {                                // k seeds for you: from their store, or their fullest pit
  const n = s.n, full = who => pits(n, who).reduce((a, i) => (s.p[i].length > s.p[a].length ? i : a), who === 1 ? 0 : n + 1);
  const a = s.p[2 * n + 1].length >= k ? 2 * n + 1 : s.p[full(2)].length ? full(2) : s.p[2 * n + 1].length ? 2 * n + 1 : full(1);
  return pour(s, a, 1, ctx, k);
}
const seeds = k => (k === 1 ? 'one seed' : k + ' seeds');
/** The stores run over: seeds roll back into the pits, one for you, one for them, always where the fewest lie, until the race is open again. Theirs has no more than yours then, and yours still wants four. */
function spill(s, ctx) {
  const n = s.n, G = planOf(s), own = s.p[n], from = s.p[2 * n + 1], most = s.goal - 4, fair = Math.min(own.length, most, Math.ceil(s.goal * .6)), fly = [], loose = s.hand.map(id => [id, ...mid(G.pit[s.at])]); s.hand = []; s.turn = 1;
  const lost = () => { const c = new Int16Array(14); s.p.forEach((q, i) => { c[i] = q.length; }); return look(c, n, s.goal, 1, 5, -1e9, 1e9) <= -500; };
  while (own.length > most) { const id = own.pop(); loose.push([id, ...cupOf(G, 1, own.length)]); }
  for (let k = 0; from.length && (from.length > fair || k < 4 || lost()) || loose.length; k++) {
    const [id, x, y] = loose.pop() || [from[from.length - 1], ...cupOf(G, 2, from.length - 1)]; if (from[from.length - 1] === id) from.pop();
    const to = pits(n, k & 1 ? 2 : 1).reduce((a, i) => (s.p[i].length < s.p[a].length ? i : a)), a = k * 2.4; s.p[to].push(id); const [u, v] = mid(G.pit[to]); fly.push([id, x, y, u + Math.cos(a) * G.d * .16, v + Math.sin(a) * G.d * .16]);
  }
  ctx.v.sown = null; ctx.v.fly = { t0: ctx.now, seeds: [...(ctx.v.fly && ctx.v.fly.t0 === ctx.now ? ctx.v.fly.seeds.filter(q => !fly.some(f => f[0] === q[0])) : []), ...fly] };
  return fly.length;
}

const hole = (g, y, r) => { g.moveTo(500 + r, y); g.arc(500, y, r, 0, 2 * Math.PI); };
const COOL = [M.turquoise, M.lapis, M.malachite], WARM = [M.carnelian, M.jasper, M.rose];

export default {
  id: 'mancala', name: 'Mancala', age: 'Aksumite Ethiopia and Eritrea, about 600 AD',
  rule: 'Tap a pit in the near row to sow its seeds to the right: end in your store to go again, in your own empty pit to capture. Half of all the seeds in your store wins.',
  boonRule: 'Win inside a pit, yours or theirs, and all its seeds go to your store.',
  tween: 160, relief: { bevel: 6 },

  init(rng, { hard }) {
    const n = hard < .22 ? 4 : hard < .62 ? 5 : 6, each = hard < .82 ? 3 : 4, goal = n * each;
    const deal = Array(n).fill(each);                      // both sides start alike, not always evenly
    if (rng.chance(.5)) for (let i = 0; i < 2; i++) { const a = rng.int(n), b = rng.int(n); if (deal[a] > 1) { deal[a]--; deal[b]++; } }
    let id = 0; const all = rng.shuffle([...Array(2 * goal).keys()]);
    const p = Array.from({ length: 2 * n + 2 }, (_, i) => (sideOf(n, i) ? Array.from({ length: deal[i < n ? i : i - n - 1] }, () => all[id++]) : []));
    return { n, goal, p, turn: 1, hand: [], at: 0, wit: +hard.toFixed(2) };
  },
  near(rng, o) {
    const s = this.init(rng, o), n = s.n, all = s.p.flat(), kind = rng.pick(['a', 'a', 'b', 'mine']), k = rng.range(2, 4);
    const i = kind === 'mine' ? n : rng.int(n) + (kind === 'b' ? n + 1 : 0), p = s.p.map(() => []);
    const mine = s.goal - rng.range(1, kind === 'mine' ? 3 : k), theirs = s.goal - rng.range(5, 7);
    p[n] = all.splice(0, mine); p[2 * n + 1] = all.splice(0, theirs);
    if (kind !== 'mine') p[i] = all.splice(0, k);
    const spare = who => rng.pick(pits(n, who).filter(j => j !== i));
    if (kind !== 'a') p[spare(1)].push(all.pop());
    if (kind !== 'b') p[spare(2)].push(all.pop());
    while (all.length) p[spare(rng.range(1, 2))].push(all.pop());
    s.p = p;
    return { s, home: idOf(n, i) };
  },

  slots(s, pal) {
    const G = planOf(s), n = s.n;
    return G.pit.map((q, i) => {
      const side = sideOf(n, i), k = s.p[i].length, j = side === 1 ? i : 2 * n - i;
      return {
        id: idOf(n, i), x: q.x, y: q.y, s: q.s,
        tint: side === 1 ? COOL[j % 3] : side === 2 ? WARM[j % 3] : i === n ? M.lapis : M.carnelian,
        label: !side ? (i === n ? 'your store' : 'their store') : (side === 1 ? 'your ' : 'their ') + (k ? `pit of ${seeds(k)}` : 'empty pit'),
      };
    });
  },
  base(g, s, pal, v, now) {
    tray(g, pal);
    const G = planOf(s), n = s.n, deep = mix(pal.tint, M.bitumen, .6), fly = flying(g, v, now);
    if (g.carve) { this.slab(g, s, pal, G, fly && !v.calm ? fly : null); return; }
    g.fillStyle = pal.cell; rr(g, 26, 26, 948, 948, 40); g.fill();
    for (const who of [1, 2]) {
      const mine = who === 1, y = G.top[who - 1], c = mine ? pal.me : pal.foe, got = s.p[store(n, who)];
      g.fillStyle = c; rr(g, 37, y - 7, 926, G.T + 14, 46); g.fill();
      g.fillStyle = deep; rr(g, 45, y + 1, 910, G.T - 2, 38); g.fill();
      for (let j = 0; j < Math.max(s.goal, got.length); j++) {
        const [x, yy] = cupOf(G, who, j), last = j === s.goal - 1;
        if (last) { ring(g, x, yy, G.seed * 1.95, G.seed * .22, pal.accent); rosette(g, x, yy, G.seed * 1.6, pal.accent, deep); }
        else if (j < s.goal) disc(g, x, yy, G.seed * 1.28, mix(deep, pal.tint, .16));
        if (j < got.length && !(fly && fly.has(got[j]))) pebble(g, x, yy, G.seed, got[j]);
      }
      for (let i = 0; i < n; i++) {
        const at = mine ? i : 2 * n - i, x = 44 + (i + .5) * G.pitch, k = s.p[at].length;
        if (k) text(g, String(k), x, G.band[who - 1], 50, pal.ink);
        if (fine(g, 30, 9) && i) { const X = x - G.pitch / 2, d = mine ? 9 : -9; line(g, [[X - d, G.band[who - 1] - 15], [X + d, G.band[who - 1]], [X - d, G.band[who - 1] + 15]], 8, pal.soft); }
      }
    }
  },
  slab(g, s, pal, G, fly) {
    const n = s.n, bed = mix(pal.tint, M.bitumen, .6), trough = who => (who === 1 ? [45, G.top[0] + 6, G.pit[n].x - 57, G.T - 12] : [1000 - 45 - (G.pit[n].x - 57), G.top[1] + 6, G.pit[n].x - 57, G.T - 12]);
    g.at(0, BED); g.fillStyle = bed; g.fillRect(34, 34, 932, 932);
    g.at(0, LID); g.fillStyle = pal.cell; g.beginPath(); g.roundRect(26, 26, 948, 948, 40); for (const who of [1, 2]) g.roundRect(...trough(who), 44); G.pit.forEach((q, i) => loop(g, ...mid(q), q.s * .487, i * .031 + .02)); g.fill('evenodd');   // each turned a little: holes in line confuse the triangulation
    for (const who of [1, 2]) {
      const mine = who === 1, c = mine ? pal.me : pal.foe, got = s.p[store(n, who)], [x, y, w, h] = trough(who);
      g.at(LID - 1, 4); g.strokeStyle = c; g.lineWidth = 6; rr(g, x - 5, y - 5, w + 10, h + 10, 48); g.stroke();
      for (let j = 0; j < Math.max(s.goal, got.length); j++) {
        const [X, y0] = cupOf(G, who, j), Y = sunk(G, y0), last = j === s.goal - 1, over = j >= s.goal;
        if (last) { g.at(BED, 7); g.glow = .25; ring(g, X, Y, G.seed * 1.9, G.seed * .26, pal.accent); g.glow = 0; g.solid('bloom', { x: X, y: Y, s: G.seed * 3.1, z: BED, color: pal.accent, rim: c, glow: .25 }); }
        else if (!over) { g.at(BED, 5); ring(g, X, Y, G.seed * 1.3, G.seed * .2, mix(bed, pal.tint, .45)); }
        if (j < got.length && !(fly && fly.has(got[j]))) seed3(g, X, Y, G.seed * 1.06, got[j], BED + (over ? 1.6 : last ? 1.1 : .68) * G.seed);
      }
      for (let i = 0; i < n; i++) {
        const at = mine ? i : 2 * n - i, X = 44 + (i + .5) * G.pitch, k = s.p[at].length, Y = G.band[who - 1];
        g.at(LID - 1, 5); if (k) text(g, String(k), X, Y, 54, pal.ink);
        if (i) { const u = X - G.pitch / 2, d = mine ? 9 : -9; g.at(LID - 1, 4); line(g, [[u - d, Y - 14], [u + d, Y], [u - d, Y + 14]], 7, pal.soft); }
      }
    }
    g.at();
  },
  /** The mark of your hand lies on the slab, round the lip. */
  mark3(stage, core, id, col, w, z, glow) {
    const q = planOf(core.s).pit[pitOf(core.s.n, id)], C = stage.carver; if (!q) return false; C.reset(1); C.strokeStyle = col; C.lineWidth = Math.max(4, w * .12); C.glow = glow; C.at(LID + 1, 6); C.beginPath(); loop(C, ...mid(q), q.s * .5 + 1); C.stroke();
    stage.put(stage.flat(C.ops, col, 6), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true;
  },
  cell(g, s, slot) { if (g.carve) { const h = (BED + 1) / slot.s * 1000; g.at(0, h); g.top = h; } tile(g, 0, 0, 1000, 1000, slot.tint, 5, 60); },
  face(g, s, slot, pal, v, now) {
    const G = planOf(s), n = s.n, i = pitOf(n, slot.id), side = sideOf(n, i), mine = side ? side === 1 : i === n;
    if (g.carve) {
      const u = 1000 / slot.s, z = (BED + 1) * u, k = s.p[i].length, edge = mine ? pal.me : pal.foe, r = Math.min(G.seed * u, 128) * (k > 12 ? .86 : 1);
      g.solid('bowl', { x: 500, y: 500, s: 1000, z, kz: ((LID + 2) * u - z) / 237, color: shade(pal.cell, pal.dark ? -.04 : -.06), rim: side && !k ? mix(edge, pal.cell, .5) : edge }); g.top = LID * u;
      if (!side) { g.at(z, 46); text(g, String(k), 500, 500, 400, M.shell); return; }
      const air = v.calm ? null : flying(g, v, now), lies = air ? s.p[i].filter(id => !air.has(id)) : s.p[i];      // what rolls back from a store is seen on its way
      const h = v.sown, t = h && s.at === i && !v.calm ? clamp((now - h.t0) / 170) : 1;       // the last one is still falling
      pile(Math.min(lies.length, 21)).forEach(([x, y, q], j) => seed3(g, 500 + x * r, 500 + y * r, r, lies[j], z + q * r + (j === k - 1 ? (1 - t * t) * 620 : 0), Math.sin(j * 5.1 + i) * .16));
      return;
    }
    const edge = mine ? pal.me : pal.foe, R = 440, ground = side ? pal.cell : mix(pal.tint, M.bitumen, .6), k = s.p[i].length;
    fade(g, side ? .62 : .55, () => disc(g, 500, 500, R + 10, mix(slot.tint, M.bitumen, .62)));
    if (fine(g, 1000, 40)) fade(g, .5, () => {                // the shadow of the upper lip
      g.fillStyle = M.bitumen; g.beginPath(); hole(g, 500, R + 10); hole(g, 560, R + 10); g.fill('evenodd');
    });
    g.fillStyle = ground; g.beginPath(); g.rect(-10, -10, 1020, 1020); hole(g, 500, R); g.fill('evenodd');
    ring(g, 500, 500, R + 16, 44, mix(edge, ground, side && !k ? .55 : 0));
    if (!side) { text(g, String(k), 500, 500, 430, M.shell); return; }
    const r = G.seed / G.d * 1000, H = heap(Math.min(k, 21), i * 1.3);
    for (let j = 0; j < H.length; j++) pebble(g, 500 + H[j][0] * r, 500 + H[j][1] * r, r, s.p[i][j]);
  },
  over(g, s, pal, v, now) {
    const G = planOf(s), n = s.n, solid = g.carve;
    if (s.hand.length && !this.status(s)) {                   // the seeds in the hand, on their way round
      const h = v.sown, t = h && fine(g, 1000, 215) ? easeOut(clamp((now - h.t0) / 100)) : 1;
      const at = i => [mid(G.pit[i])[0], G.band[i <= n ? 0 : 1]];     // the hand runs along the row of numbers
      const [x, y] = at(h ? h.from : s.at).map((q, i) => lerp(q, at(s.at)[i], t)), k = Math.min(s.hand.length, 14);
      const u = G.seed * .8, R = u * (k > 1 ? 3.4 : 2);
      if (solid) {                                            // a small dish that travels along the numbers
        const r = G.seed * .86; g.at(LID + 2, 6); disc(g, x, y, R, M.bitumen); g.at(LID + 2, 12); g.glow = .3; ring(g, x, y, R, 7, pal.accent); g.glow = 0; g.at();
        pile(k).forEach(([X, Y, Z], j) => seed3(g, x + X * r, y + Y * r, r, s.hand[j], LID + 8 + Z * r)); return;
      }
      disc(g, x, y, R, M.bitumen); ring(g, x, y, R, 8, pal.accent);
      heap(k, .4).forEach(([X, Y], j) => pebble(g, x + X * u, y + Y * u, u, s.hand[j]));
    }
    if (flying(g, v, now)) {
      if (solid) {
        const t = clamp((now - v.fly.t0) / FLY), e = t * t * (3 - 2 * t), at = (x, y) => (G.pit.some(q => x > q.x && x < q.x + q.s && y > q.y && y < q.y + q.s) ? y : sunk(G, y)); if (v.calm) return;
        v.fly.seeds.forEach(([id, x0, y0, x1, y1], j) => seed3(g, lerp(x0, x1, e), lerp(at(x0, y0), sunk(G, y1), e), G.seed * 1.06, id, lerp(LID, BED + G.seed * .7, e) + Math.sin(Math.PI * e) * (110 + j % 4 * 22), (1 - e) * (5 + j))); return;
      }
      const t = easeOut(clamp((now - v.fly.t0) / FLY));
      for (const [id, x0, y0, x1, y1] of v.fly.seeds) pebble(g, lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(t * Math.PI) * 30, G.seed * (1 + .3 * Math.sin(t * Math.PI)), id);
    }
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || s.turn !== 1 || s.hand.length || over(s)) return false;
    const G = planOf(s), n = s.n;
    let i = a.slot ? pitOf(n, a.slot) : a.y > 500 && a.y < G.top[0] ? Math.floor((a.x - 44) / G.pitch) : -1;
    if (!(i >= 0 && i < n) || !s.p[i].length) return false;
    lift(s, i, ctx);
    return true;
  },
  pending(s) { return over(s) ? 0 : s.hand.length ? 115 : s.turn === 2 ? 700 : 0; },
  step(s, ctx) {
    if (s.hand.length) { sow(s, ctx); return; }
    const can = pits(s.n, 2).filter(i => s.p[i].length);
    if (!can.length) { s.turn = 1; return; }
    lift(s, ctx.rng.chance(.05 + .37 * (1 - s.wit) ** 2) ? ctx.rng.pick(can) : think(s, 2, 1 + Math.round(s.wit * 4)), ctx);
  },
  status: over,

  boon(s, id, ctx) {
    const n = s.n, i = pitOf(n, id), side = sideOf(n, i); let k, msg;
    if (side && s.p[i].length) { k = pour(s, i, 1, ctx); msg = side === 1 ? `${seeds(k)} ${k === 1 ? 'goes' : 'go'} straight to your store.` : `You take ${seeds(k)} from their pit.`; }
    else if (side === 1 && s.p[2 * n - i].length) { k = pour(s, 2 * n - i, 1, ctx); msg = `You take the ${k === 1 ? 'seed' : seeds(k)} across.`; }
    else { k = steal(s, side ? 2 : 3, ctx); msg = k ? `You take ${seeds(k)} from them.` : 'There is nothing left to take.'; }
    if (!s.hand.length && !over(s)) {                         // nobody may be left without a move
      if (s.turn === 1 && bare(s, 1)) s.turn = 2; else if (s.turn === 2 && bare(s, 2)) s.turn = 1;
    }
    return msg[0].toUpperCase() + msg.slice(1);
  },
  /** The store that is full. */
  wound: () => 'theirs',
  revive(s, id, ctx) {
    const say = id === 'theirs' ? '' : this.boon(s, id, ctx), mine = s.p[s.n].length, k = spill(s, ctx), both = s.p[s.n].length < mine;
    return both ? `${say ? say.slice(0, -1) + ', and both' : 'Both'} stores spill. ${seeds(k)[0].toUpperCase() + seeds(k).slice(1)} roll back into the pits.` : say ? `${say.slice(0, -1)}, and ${seeds(k)} roll out of their store.` : `Their store spills. ${seeds(k)[0].toUpperCase() + seeds(k).slice(1)} roll back into the pits.`;
  },
  stake(s, id) {
    const n = s.n, i = pitOf(n, id), side = sideOf(n, i), k = side ? s.p[i].length : 0, x = side === 1 ? s.p[2 * n - i].length : 0;
    if (k) return side === 1 ? `the ${k === 1 ? 'seed' : seeds(k)} around you ${k === 1 ? 'goes' : 'go'} straight to your store` : `you take the ${k === 1 ? 'seed' : seeds(k)} around you`;
    if (x) return `you take the ${x === 1 ? 'seed' : seeds(x)} across`;
    return side ? 'you take 2 of their seeds' : i === n ? '3 of their seeds move into your store' : 'you take 3 seeds from them';
  },
  auto(s) {
    if (over(s)) return null;
    if (s.turn !== 1 || s.hand.length) return { type: 'tap', x: 500, y: 500, slot: null };   // refused, but the game goes on
    const i = think(s, 1, 6);
    return i < 0 ? null : { type: 'tap', slot: 'a' + i };
  },
};

const FLY = 380;
function flying(g, v, now) {
  if (!v || !v.fly || !(now >= v.fly.t0 && now - v.fly.t0 < FLY) || !fine(g, 1000, 215)) return null;
  return (v.fly.ids ||= new Set(v.fly.seeds.map(q => q[0])));
}
