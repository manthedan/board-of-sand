// Four in a row. A pierced stone plate, with discs falling behind it.
// s.b is 6 rows of 7, from the top: 0 empty, 1 yours, 2 theirs. Every hole is a slot, full or not, so a
// board inside a hole stays where it is when a disc comes to rest there. A win inside an empty hole can
// leave a disc floating: a falling disc then rests on it, and the holes below are out of reach.
import { grid, tray, disc, ring, rosette, poly, mix, shade, lab, clamp, lerp, easeOut, easeInOut, M, fine } from '../lib.js';

const W = 7, H = 6, N = W * H, G = grid(7), Z = G.s;     // the top row of the 7 x 7 grid is the drop zone
const MID = [3, 2, 4, 1, 5, 0, 6];
const LINES = [], THRU = Array.from({ length: N }, () => []);
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const R = r + 3 * dr, C = c + 3 * dc;
  if (R >= H || C < 0 || C >= W) continue;
  const l = [0, 1, 2, 3].map(k => (r + k * dr) * W + c + k * dc);
  l.forEach(i => THRU[i].push(LINES.length)); LINES.push(l);
}
const wins = (b, p) => LINES.some(l => b[l[0]] === p && b[l[1]] === p && b[l[2]] === p && b[l[3]] === p);
/** Is hole i part of a finished four? */
const inFour = (b, i) => b[i] && THRU[i].some(k => LINES[k].every(j => b[j] === b[i]));
/** Where does a disc dropped in column c come to rest? -1 if the column is full. */
function rest(b, c) { let i = c; if (b[i]) return -1; while (i + W < N && !b[i + W]) i += W; return i; }
const open = b => { for (let c = 0; c < W; c++) if (!b[c]) return true; return false; };

/* ---------- thinking ---------- */
// What the search asks for is kept up to date with every disc that goes in or comes out, so nothing is counted twice; and what a last move would lead to is worked out without making it.
const wb = new Int8Array(N), low = new Int8Array(W);        // the board, and where a disc would come to rest in each column
const held = new Int8Array(LINES.length), ONE = [0, 5, 1];  // each line: 5 x your discs + theirs
const hot = [null, new Int8Array(N), new Int8Array(N)];     // in how many lines this hole would be the fourth
const WORTH = [0, 1, 6, 22, 0], OF = Array.from({ length: 25 }, (_, q) => { const a = (q / 5) | 0, z = q % 5; return !z ? WORTH[a] : !a ? -WORTH[z] : 0; });
const GAIN = [null, OF.map((v, q) => (OF[q + 5] ?? 0) - v), OF.map((v, q) => (q % 5 < 4 ? OF[q + 1] : 0) - v)];       // what one more disc does to it
const discs = (q, p) => p === 1 ? (q / 5) | 0 : q % 5;
let nodes = 0, cap = 0, sum = 0;                            // sum: what all lines are worth to side 1
function load(b) {
  for (let i = 0; i < N; i++) wb[i] = b[i];
  for (let c = 0; c < W; c++) low[c] = rest(b, c);
  hot[1].fill(0); hot[2].fill(0); sum = 0;
  for (let k = 0; k < LINES.length; k++) { const l = LINES[k]; let q = 0; for (const i of l) q += ONE[b[i]]; held[k] = q; sum += OF[q]; for (const p of [1, 2]) if (discs(q, p) === 3) for (const i of l) hot[p][i]++; }
}
const heat = (k, p, d) => { const l = LINES[k], h = hot[p]; for (let j = 0; j < 4; j++) h[l[j]] += d; };
/** A disc of side p goes into hole i, the lowest free one of its column. */
function add(i, p) {
  wb[i] = p; low[i % W] = i >= W ? i - W : -1; const t = THRU[i], one = ONE[p];
  for (let j = 0; j < t.length; j++) { const k = t[j], q = held[k], n = discs(q, p); sum += GAIN[p][q]; held[k] = q + one; if (n === 2) heat(k, p, 1); else if (n === 3) heat(k, p, -1); }
}
function take(i, p) {
  wb[i] = 0; low[i % W] = i; const t = THRU[i], one = ONE[p];
  for (let j = 0; j < t.length; j++) { const k = t[j], q = held[k] - one, n = discs(q, p); held[k] = q; sum -= GAIN[p][q]; if (n === 2) heat(k, p, -1); else if (n === 3) heat(k, p, 1); }
}
const makes = (i, p) => hot[p][i] > 0;
const canWin = p => { const h = hot[p]; for (let c = 0; c < W; c++) { const i = low[c]; if (i >= 0 && h[i] > 0) return i; } return -1; };
const value = p => p === 1 ? sum : -sum;
/** If side p puts a disc into hole i: can the other side win at once? And what is the board worth to p then? */
const opens = (i, p) => { const h = hot[3 - p], c = i % W; if (i >= W && h[i - W] > 0) return true; for (let x = 0; x < W; x++) if (x !== c && low[x] >= 0 && h[low[x]] > 0) return true; return false; };
const after = (i, p) => { let v = sum; const t = THRU[i], g = GAIN[p]; for (let j = 0; j < t.length; j++) v += g[held[t[j]]]; return p === 1 ? v : -v; };
const WIN = 10000;
/** free: how many times side 1 may still move twice in a row */
function seek(p, d, lo, hi, free) {
  if (++nodes > cap) return 0;
  if (canWin(p) >= 0) return WIN + d;
  if (d <= 0) return value(p);
  let must = canWin(3 - p), top = -1e9;
  for (let q = 0; q < W; q++) {
    const i = low[MID[q]];
    if (i < 0 || (must >= 0 && i !== must && !(p === 1 && free))) continue;
    let v;
    if (d === 1 && !(p === 1 && free)) v = ++nodes > cap ? 0 : opens(i, p) ? -WIN : after(i, p);
    else { add(i, p); v = p === 1 && free ? seek(1, d - 1, lo, hi, free - 1) : -seek(3 - p, d - 1, -hi, -lo, free); take(i, p); }
    if (v > top) top = v;
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  return top === -1e9 ? 0 : top;
}
/** Best hole for p: wins if it can, else looks up to `deep` moves on, at no more than `limit` positions. */
function best(b, p, deep, limit, free = 0) {
  load(b); nodes = 0; cap = limit;
  const w = canWin(p); if (w >= 0) return { i: w, score: WIN + 99 };
  const ms = MID.map(c => rest(b, c)).filter(i => i >= 0);
  let pick = ms.length ? ms[0] : -1, score = 0;
  for (let d = 1; d <= deep; d++) {
    let lo = -1e9, at = -1;
    for (const i of ms) {
      add(i, p);
      const v = p === 1 && free ? seek(1, d - 1, lo, 1e9, free - 1) : -seek(3 - p, d - 1, -1e9, -lo, free);
      take(i, p);
      if (nodes > cap) break;
      if (v > lo) { lo = v; at = i; }
    }
    if (nodes > cap || at < 0) break;
    pick = at; score = lo;
    ms.splice(ms.indexOf(at), 1); ms.unshift(at);
    if (Math.abs(score) >= WIN) break;
  }
  return { i: pick, score };
}
function reply(b, hard, rng) {
  const ms = MID.map(c => rest(b, c)).filter(i => i >= 0);
  if (rng.chance(clamp(.5 - hard * .62, .03))) return rng.pick(ms);
  return best(b, 2, 1 + Math.round(hard * 6), 9000).i;
}

/* ---------- the way back ---------- */
/** Is this lost again within a few moves, even if you play well? */
/** How far this is from a fight, 0 the best: nobody has a four, nobody can force one in the next few discs, there is room, and you stand about even, or a little better. */
function tilt(s) {
  if (wins(s.b, 1) || wins(s.b, 2)) return 1e6 * LINES.filter(l => s.b[l[0]] && l.every(i => s.b[i] === s.b[l[0]])).length; const v = best(s.b, 1, 7, 5000, s.more).score;
  load(s.b); let room = 0; for (let c = 0; c < W; c++) if (low[c] >= 0) room += ((low[c] / W) | 0) + 1;      // holes a disc can still reach
  let safe = 0; for (let c = 0; c < W; c++) { const i = low[c]; if (i < 0) continue; add(i, 1); if (canWin(2) < 0) safe++; take(i, 1); }      // discs you can drop without losing at once
  const cramped = 40 * Math.max(0, 18 - room) + 30 * Math.max(0, 6 - safe);
  return Math.abs(v) >= WIN ? 5e5 + cramped : Math.max(0, Math.abs(v - 40) - 24) + cramped;
}
/** Discs lift out, one by one and never the one in hole `keep`, until it is a fight again: from the top of a column, or out of a four. Returns how many. */
function liftSome(s, keep) {
  let k = 0;
  for (let now = tilt(s); k < 16 && now; k++) {
    const four = i => (wins(s.b, 1) || wins(s.b, 2)) && inFour(s.b, i), tops = []; for (let c = 0; c < W; c++) for (let i = c; i < N; i += W) if (s.b[i] && i !== keep) { tops.push(i); break; }
    let pick = -1, least = 1e9; for (let i = 0; i < N; i++) if (s.b[i] && i !== keep && (four(i) || tops.includes(i))) { const was = s.b[i]; s.b[i] = 0; const v = tilt(s) + (was === 1 ? 6 : 0); s.b[i] = was; if (v < least) { least = v; pick = i; } }
    if (pick < 0 || least >= now && least < 5e5) break; s.b[pick] = 0; now = tilt(s);
  }
  return k;
}

/* ---------- dealing ---------- */
/** n plies of natural play. Nobody finishes a four; everybody blocks one. `slip` makes them play worse than you. */
function opening(rng, n, slip = 0) {
  const b = Array(N).fill(0); load(b);
  for (let k = 0; k < n; k++) {
    const p = k & 1 ? 2 : 1, must = canWin(3 - p); let at = -1, top = -1e9;
    for (let c = 0; c < W; c++) {
      const i = low[c]; if (i < 0 || makes(i, p)) continue;
      const v = (i === must ? 500 : 0) + after(i, p) - (opens(i, p) ? 60 : 0) + rng.f() * (p === 1 ? 14 : 14 + slip);
      if (v > top) { top = v; at = i; }
    }
    if (at < 0) break;
    add(at, p); b[at] = p;
  }
  return b;
}
const fresh = (b, hard, col = 3) => ({ b, turn: 1, col, last: -1, more: 0, hard: Math.round(hard * 100) / 100 });

/* ---------- motion, kept in v only ---------- */
const HOLD = 130, BOUNCE = 130, POP = 300, SLIDE = 130;
const fallTime = d => 118 * Math.sqrt(d);
const ends = e => e.t0 + (e.fall ? e.T + BOUNCE : POP);
function fall(ctx, i, wait) {
  const d = ((i / W) | 0) + 1;
  (ctx.v.f = ctx.v.f || {})[i] = { fall: true, d, t0: ctx.now + wait, T: fallTime(d) };
}
/** How far above its hole a falling disc is, in holes. */
function height(e, now) {
  const t = now - e.t0;
  if (t <= 0) return e.d;
  if (t < e.T) return e.d * (1 - (t / e.T) ** 2);
  const u = clamp((t - e.T) / BOUNCE);
  return (.03 + .02 * e.d) * 4 * u * (1 - u);
}
const moving = (v, now) => { if (v && v.f) for (const k in v.f) if (now < ends(v.f[k])) return true; return false; };

/* ---------- drawing ---------- */
const HOLE = 446, R = 352;
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) {
    const a = lab(tint); let d = 9;
    for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.slate]) {
      const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (q > .06 && q < d) { d = q; k = m; }
    }
    kinOf.set(tint, k);
  }
  return k;
}
const stave = (pal, c) => shade(pal.cell, c & 1 ? .016 : -.012);        // each column is its own stone
/** Counters as in the grave of Ur: five pips for you, a ring for them. */
function counter(g, p, pal, x = 500, y = 500, k = 1) {
  const top = p === 1 ? pal.me : pal.foe, rim = p === 1 ? pal.meRim : pal.foeRim, r = R * k;
  disc(g, x, y, r, rim); disc(g, x, y, r * .87, top);
  if (!fine(g, r, 11)) return;
  const cut = mix(top, rim, .55);
  if (p === 1) for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(g, x + a * r * .36, y + b * r * .36, r * .1, cut);
  else { ring(g, x, y, r * .52, r * .1, cut); disc(g, x, y, r * .14, cut); }
}

/* In the round: the worlds lie on the floor of a flat box, the discs fall between that floor and a thick plate with
   round wells. FLOOR, UNDER and LID are the heights of the floor, the underside and the top of the plate, in cells. */
const FLOOR = 30, UNDER = 146, LID = 216, WELL = .43 * Z, z3 = h => h * Z / 1000;
function well(g, x, y, r) { for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; i ? g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : g.moveTo(x + r, y); } g.closePath(); }
/** A solid counter with its middle at x, y and its foot on z. */
function chip(g, p, pal, o) {
  const c = p === 1 ? pal.me : pal.foe, trim = p === 1 ? (c === M.shell ? M.lapis : M.shell) : c === M.bitumen ? M.shell : M.bitumen;
  g.solid(p === 1 ? 'token' : 'ringed', { x: 500, y: 500, s: 1010, z: FLOOR + 5, color: c, rim: trim, ...o });
}
function drop(g, s, i, pal, v, now) {
  const p = s.b[i], e = !v.calm && v.f && v.f[i], go = e && now < ends(e), at = FLOOR + 5;
  if (!p) return;
  if (go && e.fall) { const up = height(e, now); chip(g, p, pal, { y: 500 - up * 1000, turn: up * .5 }); return; }
  if (go) {                                      // a win inside: the disc rises out of its well and turns over, or comes down into it
    const t = clamp((now - e.t0) / POP); if (e.turn) chip(g, t < .5 ? 2 : 1, pal, { z: at + 760 * Math.sin(Math.PI * t), tilt: Math.PI * (t < .5 ? t : t - 1) }); else chip(g, p, pal, { z: at + 900 * (1 - t) ** 2 });
    return;
  }
  const four = !(v && moving(v, now)) && inFour(s.b, i);
  chip(g, p, pal, four ? { color: pal.accent, rim: p === 1 ? pal.me : pal.foe, glow: .12 } : {});
  if (four) g.solid('bloom', { x: 500, y: 500, s: 640, z: at + 112, color: p === 1 ? pal.me : pal.foe, rim: pal.accent, turn: Math.PI / 8 });
  else if (i === s.last && p === 2) { g.at(at + 116, 26); g.glow = .3; disc(g, 500, 500, 86, pal.accent); g.glow = 0; g.at(); }
}

export default {
  id: 'four', name: 'Four in a row', age: 'Massachusetts, 1974',
  rule: 'Tap a column to drop a disc into it. Get four of your discs in a row, in any direction.',
  boonRule: 'Win inside an enemy disc and it becomes yours, inside an empty hole and your disc sits there, inside your own disc and you get an extra move.',
  keys: ['left', 'right', 'down', 'space', 'enter'], relief: { bevel: 4 },            // a wider bevel would eat the walls between the wells

  init(rng, { hard }) {
    const want = lerp(34, 4, clamp(hard * 1.2)), slip = 46 * (1 - hard);
    let keep = null, miss = 1e9;
    for (let k = 0; k < 7 && miss > 9; k++) {
      const b = opening(rng, 2 * rng.range(3, 6), slip);
      load(b); if (canWin(2) >= 0 || canWin(1) >= 0) continue;
      const { score } = best(b, 1, 5, 700);
      if (Math.abs(score) >= WIN) continue;                 // lost or won already, if both play well
      const d = Math.abs(score - want);
      if (d < miss) { miss = d; keep = b; }
    }
    return fresh(keep || opening(rng, 2), hard);
  },

  near(rng, { hard }) {
    for (let k = 0; k < 40; k++) {
      const b = opening(rng, 2 * rng.range(6, 11)), out = [];
      load(b); if (wins(b, 1) || wins(b, 2) || canWin(2) >= 0 || canWin(1) >= 0) continue;
      LINES.forEach((l, q) => { if (discs(held[q], 1) === 3) out.push(l.find(i => b[i] !== 1)); });
      const theirs = out.filter(i => b[i] === 2), air = out.filter(i => !b[i]);
      const from = theirs.length && (!air.length || rng.chance(.6)) ? theirs : air;
      if (from.length) return { s: fresh(b, hard), home: 'h' + rng.pick(from) };
    }
    const b = Array(N).fill(0);
    [35, 36, 37, 30].forEach(i => { b[i] = 1; }); [38, 39, 31, 28].forEach(i => { b[i] = 2; });
    return { s: fresh(b, hard), home: 'h38' };
  },

  live(s, v, now) {
    if (v.f && !moving(v, now)) v.f = null;
    if (v.slid && now > v.slid.t0 + SLIDE) v.slid = null;
    return !!(v.f || v.slid);
  },

  slots(s, pal, v, now) {
    // a world behind a disc takes the disc's colour; the empty ones drift from one mineral to its neighbour
    const mine = mix(pal.me, pal.tint, .42), theirs = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22), by = kin(pal.tint);
    return s.b.map((p, i) => {
      const [x, y] = G.at(i % W, ((i / W) | 0) + 1), e = v && v.map && v.f && v.f[i];
      const q = e && e.fall && now < e.t0 + e.T ? 0 : p;         // the hole changes when the disc arrives
      return {
        id: 'h' + i, x, y, s: Z, tint: q === 1 ? mine : q === 2 ? theirs : mix(pal.tint, by, (i % W) * .11),
        label: p === 1 ? 'your disc' : p === 2 ? 'an enemy disc' : 'an empty hole',
      };
    });
  },

  base(g, s, pal, v, now) {
    tray(g, pal);
    if (g.carve) { this.box(g, s, pal, v, now); return; }
    const y = 40 + Z, still = !(g.px * 1000 > 211) || !v;
    for (let c = 0; c < W; c++) { g.fillStyle = stave(pal, c); g.fillRect(40 + c * Z - .5, y, Z + 1, H * Z); }
    const free = s.turn === 1 && (still || !moving(v, now)) && !this.status(s);
    // teeth between the columns, so that every column has a mouth; the one under your hand is marked
    for (let c = 0; c <= W; c++) {
      const x = 40 + c * Z, w = 21, a = c ? w : 0, z = c < W ? w : 0;
      poly(g, [[x - a, y + 1], [x - a * .55, y - 25], [x + z * .55, y - 25], [x + z, y + 1]], stave(pal, Math.min(c, W - 1)));
    }
    if (free) { g.fillStyle = pal.accent; g.fillRect(40 + s.col * Z + 23, y - 9, Z - 46, 9); }
    if (!free) return;
    let c = s.col; const e = !still && v.slid;
    if (e) c = lerp(e.from, s.col, easeOut(clamp((now - e.t0) / SLIDE)));
    const px = g.px; g.save(); g.translate(40 + c * Z, 40); g.scale(Z / 1000, Z / 1000); g.px = px * Z / 1000;
    if (s.more) counter(g, 1, pal, c > 5 ? -20 : 1020, 480, .8);
    counter(g, 1, pal, 500, 480);
    g.restore(); g.px = px;
  },

  /** The box: a wall on three sides, ribs between the columns, and the disc in your hand above the mouths. */
  box(g, s, pal, v, now) {
    const y = 40 + Z, wall = shade(pal.cell, pal.dark ? -.05 : -.08); g.at(0, z3(LID) + 3);
    g.fillStyle = wall; g.beginPath(); [[20, y - 20], [40, y - 6], [40, 960], [960, 960], [960, y - 6], [980, y - 20], [980, 982], [20, 982]].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
    g.at(0, z3(LID)); for (let c = 1; c < W; c++) { const x = 40 + c * Z; poly(g, [[x - 3, 962], [x - 3, y + 4], [x - 9, y - 4], [x, y - 24], [x + 9, y - 4], [x + 3, y + 4], [x + 3, 962]], wall); } g.at();
    if (s.turn !== 1 || moving(v, now) || this.status(s)) return;
    const e = !v.calm && v.slid, c = e ? lerp(e.from, s.col, easeOut(clamp((now - e.t0) / SLIDE))) : s.col, k = Z / 1000;
    g.save(); g.translate(40 + c * Z, 40); g.scale(k, k); if (s.more) chip(g, 1, pal, { x: c > 5 ? -330 : 1330, y: 470, s: 800, z: z3(FLOOR) }); chip(g, 1, pal, { y: 470, z: z3(FLOOR) }); g.restore();
  },
  /** The plate, one stone for each column, with a lip round every well and an inlay at every crossing. */
  over(g, s, pal, v, now) {
    if (!g.carve) return;
    const y = 40 + Z, rim = mix(pal.cell, M.bitumen, .5), stud = mix(pal.cell, pal.ink, .62), l = z3(LID), hole = WELL;
    for (let c = 0; c < W; c++) { g.fillStyle = stave(pal, c); g.at(z3(UNDER), l - z3(UNDER)); g.beginPath(); g.rect(40 + c * Z + .6, y, Z - 1.2, H * Z); for (let r = 0; r < H; r++) well(g, 40 + (c + .5) * Z, y + (r + .5) * Z, hole); g.fill('evenodd'); }
    g.at(l - 1, 4.5); g.strokeStyle = rim; g.lineWidth = 3.4; for (let i = 0; i < N; i++) { g.beginPath(); well(g, 40 + (i % W + .5) * Z, y + ((i / W | 0) + .5) * Z, hole + 1.4); g.stroke(); }
    g.at(l - 1, 4); for (let c = 1; c < W; c++) for (let r = 1; r < H; r++) { const X = 40 + c * Z, Y = y + r * Z, q = 10.5; poly(g, [[X, Y - q], [X + q, Y], [X, Y + q], [X - q, Y]], stud); }
    if (s.turn === 1 && !moving(v, now) && !this.status(s)) { g.at(l - 1, 5); g.glow = .5; g.fillStyle = pal.accent; g.fillRect(40 + s.col * Z + 23, y + 1, Z - 46, 7); }
  },
  /** The mark of your hand lies on the plate, round the well. */
  mark3(stage, core, id, col, w, z, glow) {
    if (id[0] !== 'h') return false; const i = +id.slice(1), C = stage.carver; C.reset(1); C.strokeStyle = col; C.lineWidth = Math.max(4, w * .13); C.glow = glow; C.at(z3(LID) + 1, 5); C.beginPath(); well(C, 40 + (i % W + .5) * Z, 40 + ((i / W | 0) + 1.5) * Z, WELL + 3); C.stroke();
    stage.put(stage.flat(C.ops, col, 6), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3); return true;
  },

  cell(g, s, slot) {
    if (g.carve) { g.at(0, FLOOR); g.top = FLOOR; }
    g.fillStyle = mix(slot.tint, M.bitumen, g.carve ? .16 : s.b[+slot.id.slice(1)] ? .34 : .46); g.fillRect(0, 0, 1000, 1000);   // in the shade behind the plate
  },

  face(g, s, slot, pal, v, now) {
    const i = +slot.id.slice(1), p = s.b[i], c = i % W, r = (i / W) | 0;
    if (g.carve) {
      drop(g, s, i, pal, v, now);
      if (!p && s.turn === 1 && c === s.col && rest(s.b, c) === i && !moving(v, now) && !this.status(s)) { g.at(FLOOR + 5, 30); g.glow = .4; poly(g, [[500, 380], [620, 500], [500, 620], [380, 500]], pal.accent); }
      return;
    }
    const live = g.px * 1e6 / slot.s > 211 && v, e = live && v.f && v.f[i], go = e && now < ends(e);
    if (p && go && e.fall) {                     // seen through the holes it passes
      const up = height(e, now) * 1000;
      g.save(); g.beginPath(); g.rect(0, -1000 * (r + 1), 1000, 1000);
      for (let k = 0; k <= r; k++) { g.moveTo(500 + HOLE, 500 - k * 1000); g.arc(500, 500 - k * 1000, HOLE, 0, 7); }
      g.clip(); counter(g, p, pal, 500, 500 - up - (up > 0 ? clamp(up / 1000 - r) * 20 : 0)); g.restore();
    } else if (p && go) {                        // a win inside: the disc turns over, or appears
      const t = clamp((now - e.t0) / POP);
      g.save(); g.translate(500, 500);
      if (e.turn) { const k = Math.cos(Math.PI * t); g.scale(Math.max(.08, Math.abs(k)), 1 + .12 * Math.sin(Math.PI * t)); counter(g, k > 0 ? 2 : p, pal, 0, 0); }
      else { const k = lerp(.2, 1, easeInOut(t)); g.scale(k, k); counter(g, p, pal, 0, 0); }
      g.restore();
    } else if (p) {
      counter(g, p, pal);
      if (!(live && moving(v, now)) && inFour(s.b, i)) {
        if (p === 1) { disc(g, 500, 500, R * .87, pal.accent); rosette(g, 500, 500, R * .7, pal.accent === M.gold ? M.shell : M.gold, pal.accent); }
        else ring(g, 500, 500, R * .98, R * .22, pal.accent);
      } else if (i === s.last && p === 2) disc(g, 500, 500, R * .27, pal.accent);
    } else if (s.turn === 1 && c === s.col && rest(s.b, c) === i && !(live && moving(v, now)) && !this.status(s)) {
      for (const [q, col] of [[150, pal.bg], [112, pal.accent]]) poly(g, [[500, 500 - q], [500 + q, 500], [500, 500 + q], [500 - q, 500]], col);   // where it would rest
    }
    // the plate in front, with one round hole
    if (!fine(g, 1000, 9)) { g.strokeStyle = stave(pal, c); g.lineWidth = 130; g.strokeRect(20, 20, 960, 960); return; }
    g.fillStyle = stave(pal, c);
    g.beginPath(); g.rect(-4, -4, 1008, 1008); g.moveTo(500 + HOLE, 500); g.arc(500, 500, HOLE, 0, 7); g.fill('evenodd');
    if (!fine(g, 1000, 24)) return;
    ring(g, 500, 500, HOLE + 8, 22, shade(pal.cell, pal.dark ? -.07 : -.1));
    const k = 78, stud = mix(pal.cell, pal.ink, .4);   // a quarter of the inlay at each crossing
    if (c > 0 && r > 0) poly(g, [[0, 0], [k, 0], [0, k]], stud);
    if (c < W - 1 && r > 0) poly(g, [[1000, 0], [1000 - k, 0], [1000, k]], stud);
    if (c > 0 && r < H - 1) poly(g, [[0, 1000], [k, 1000], [0, 1000 - k]], stud);
    if (c < W - 1 && r < H - 1) poly(g, [[1000, 1000], [1000 - k, 1000], [1000, 1000 - k]], stud);
  },

  act(s, a, ctx) {
    if (s.turn !== 1) return false;
    let c = s.col;
    if (a.type === 'key' || (a.type === 'swipe' && a.dir !== 'down')) {
      const k = a.key || a.dir, d = k === 'left' ? -1 : k === 'right' ? 1 : 0;
      if (d) {
        if (c + d < 0 || c + d >= W) return false;
        ctx.v.slid = { from: c, t0: ctx.now }; s.col = c + d; ctx.sound('tick'); return true;
      }
      if (k !== 'space' && k !== 'enter' && k !== 'down') return false;
    } else if (a.type === 'tap' || a.type === 'swipe') c = a.slot ? +a.slot.slice(1) % W : clamp(Math.floor((a.x - 40) / Z), 0, W - 1);
    else return false;
    const i = rest(s.b, c);
    if (i < 0) { ctx.sound('no'); ctx.say('That column is full.'); return false; }
    s.b[i] = 1; s.last = i; s.col = c; fall(ctx, i, 0); ctx.sound('drop');
    if (this.status(s)) return true;
    if (s.more) { s.more--; ctx.say('Your extra move: drop another.'); } else s.turn = 2;
    return true;
  },
  pending(s) { return s.turn === 2 && !this.status(s) ? 620 : 0; },
  step(s, ctx) {
    const i = reply(s.b, s.hard, ctx.rng);
    s.turn = 1; if (i < 0) return;
    s.b[i] = 2; s.last = i; fall(ctx, i, HOLD); ctx.sound('reply');
  },
  status(s) { return wins(s.b, 1) ? 'won' : wins(s.b, 2) ? 'lost' : open(s.b) ? null : 'draw'; },

  boon(s, id, ctx) {
    const i = +id.slice(1), was = s.b[i];
    if (was === 1) { s.more++; return s.more > 1 ? 'You get another extra move.' : 'You get an extra move: drop two in a row.'; }
    s.b[i] = 1; (ctx.v.f = ctx.v.f || {})[i] = { turn: was === 2, t0: ctx.now };
    return was ? 'The enemy disc becomes yours.' : 'Your disc sits in the hole.';
  },
  /** The disc that made four, or the one that filled the board. */
  wound(s) {
    const four = i => s.b[i] === 2 && inFour(s.b, i), lost = wins(s.b, 2);
    if (s.last >= 0 && (!lost || four(s.last))) return 'h' + s.last;
    return 'h' + s.b.findIndex((p, i) => (lost ? four(i) : p === 2));
  },
  revive(s, id, ctx) {
    const at = this.wound(s), w = +at.slice(1), theirs = s.b[w] === 2, lost = wins(s.b, 2), f = (ctx.v.f ||= {}); let say;
    if (id !== at || !theirs) say = this.boon(s, id, ctx); else { s.b[w] = 0; say = 'Their disc was never there.'; }
    s.turn = 1; s.last = -1;
    const more = [], and = t => { more.push(t); };
    if (lost && s.b[w] === 2) { s.b[w] = 0; and('the disc that made four was never there'); }
    if (!open(s.b)) {                                       // full: what does the real one do? You pull out the bar below, and the discs come down
      for (let i = N - 1; i >= 0; i--) { const p = s.b[i] = i >= W ? s.b[i - W] : 0, e = f[i]; if (e) delete f[i]; if (p) f[i] = { fall: true, d: 1, t0: ctx.now + 160 + (i % W) * 34 + (H - 1 - ((i / W) | 0)) * 26, T: fallTime(1) }; }
      and('the bottom row drops out');
    }
    const k = liftSome(s, +id.slice(1)); if (k) and(k === 1 ? 'one more disc lifts out' : `${k} ${id === at || lost ? 'more discs' : 'discs'} lift out`);
    return say.slice(0, -1) + more.map((t, j) => (j < more.length - 1 ? ', ' : ', and ') + t).join('') + '.';
  },
  stake(s, id) {
    const p = s.b[+id.slice(1)];
    return p === 2 ? 'the enemy disc around you becomes yours' : p === 1 ? 'you get an extra move, two discs in a row' : 'your disc sits in this hole';
  },

  auto(s) {
    if (s.turn !== 1) return null;
    const { i } = best(s.b, 1, 9, 5000, s.more);
    return i < 0 ? null : { type: 'tap', slot: 'h' + i };
  },
};
