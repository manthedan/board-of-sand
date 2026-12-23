// The labyrinth. You are a spool of Ariadne's thread: it pays out behind you through every room
// between the entrance and here, and winds up again when you walk back.
import { grid, tray, rosette, disc, line, mix, shade, lab, M, fine, fade, clamp, lerp, easeOut } from '../lib.js';

const D4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], NAMES = ['right', 'down', 'left', 'up'];
const PACE = 65;                                        // ms per room
const beside = (n, i, d) => { const c = i % n + D4[d][0], r = ((i / n) | 0) + D4[d][1]; return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
const here = s => s.path[s.path.length - 1];
const toward = (n, a, b) => [0, 1, 2, 3].find(d => beside(n, a, d) === b);

const plans = new Map();
/** Everything there is to know about a maze, worked out once: passages, doors, and the way from every room. */
function plan(s) {
  const id = `${s.w}/${s.doors.join(';')}/${s.keys.join(';')}/${s.path[0]}/${s.goal}`; let P = plans.get(id);
  if (P) return P;
  const n = s.n, N = n * n, to = new Int8Array(N * 4).fill(-1), lock = new Int8Array(N * 4).fill(-1), key = new Int8Array(N).fill(-1);
  for (let i = 0; i < N; i++) { const b = parseInt(s.w[i], 16); for (let d = 0; d < 4; d++) if ((b >> d) & 1) to[i * 4 + d] = beside(n, i, d); }
  for (const [i, d, c] of s.doors) { lock[i * 4 + d] = c; lock[beside(n, i, d) * 4 + ((d + 2) & 3)] = c; }
  for (const [i, c] of s.keys) key[i] = c;
  // left[room * 8 + unlocked doors]: steps to the goal, fetching keys on the way. Searched backwards from the goal.
  const left = new Int16Array(N * 8).fill(-1), has = i => (key[i] < 0 ? 0 : 1 << key[i]), q = [];
  for (let m = 0; m < 8; m++) if ((m & has(s.goal)) === has(s.goal)) { left[s.goal * 8 + m] = 0; q.push(s.goal * 8 + m); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h] >> 3, m = q[h] & 7, k = has(i);
    for (let d = 0; d < 4; d++) {
      const j = to[i * 4 + d], c = lock[i * 4 + d]; if (j < 0) continue;
      for (const w of k ? [m, m & ~k] : [m]) {
        const y = j * 8 + w; if (left[y] >= 0 || (w & has(j)) !== has(j) || (c >= 0 && !((w >> c) & 1))) continue;
        left[y] = left[q[h]] + 1; q.push(y);
      }
    }
  }
  // back[room]: the way back to the entrance through any door; past[room]: the doors on that way
  const back = new Int8Array(N).fill(-1), past = new Int8Array(N), r = [s.path[0]], seen = new Uint8Array(N); seen[r[0]] = 1;
  for (let h = 0; h < r.length; h++) for (let d = 0; d < 4; d++) {
    const j = to[r[h] * 4 + d], c = lock[r[h] * 4 + d]; if (j < 0 || seen[j]) continue;
    seen[j] = 1; back[j] = r[h]; past[j] = past[r[h]] | (c < 0 ? 0 : 1 << c); r.push(j);
  }
  if (plans.size > 500) plans.clear();
  plans.set(id, P = { to, lock, key, left, back, past, has });
  return P;
}
const open = (s, i, d) => plan(s).to[i * 4 + d] >= 0;                         // no wall there (but perhaps a door)
const exits = (s, i) => { const P = plan(s); return [0, 1, 2, 3].filter(d => P.to[i * 4 + d] >= 0); };
const keyAt = (s, i) => s.keys.find(k => k[0] === i);
const doorAt = (s, i, d) => { const c = plan(s).lock[i * 4 + d]; return c < 0 ? undefined : s.doors.find(x => x[2] === c); };
const walled = (s, i) => { const P = plan(s); return [0, 1, 2, 3].some(d => beside(s.n, i, d) >= 0 && (P.to[i * 4 + d] < 0 || P.lock[i * 4 + d] >= 0)); };
/** The first step of the shortest walk to the goal that fetches the keys it needs. */
function lead(s) {
  const P = plan(s), i = here(s), m = P.has(i), n = P.left[i * 8 + m];
  return [0, 1, 2, 3].find(d => { const j = P.to[i * 4 + d], c = P.lock[i * 4 + d]; return j >= 0 && (c < 0 || (m >> c) & 1) && P.left[j * 8 + (m | P.has(j))] === n - 1; });
}
/** Would being carried to room i leave you fewer steps from the centre? */
const nearer = (s, i) => { const P = plan(s), me = here(s); return P.left[i * 8 + (P.past[i] | P.has(i))] < P.left[me * 8 + P.has(me)]; };

/** Rooms from a to b, both included, as far as closed doors allow. */
function route(s, a, b) {
  const { to, lock } = plan(s), back = new Map([[a, -1]]), q = [a];
  for (let h = 0; h < q.length && !back.has(b); h++) for (let d = 0; d < 4; d++) { const j = to[q[h] * 4 + d]; if (j >= 0 && lock[q[h] * 4 + d] < 0 && !back.has(j)) { back.set(j, q[h]); q.push(j); } }
  if (!back.has(b)) return null;
  const out = []; for (let c = b; c !== -1; c = back.get(c)) out.push(c);
  return out.reverse();
}
const thread = (s, to) => { const { back } = plan(s), out = []; for (let c = to; c !== -1; c = back[c]) out.push(c); return out.reverse(); };
const unlock = (s, c) => { s.doors = s.doors.filter(d => d[2] !== c); s.keys = s.keys.filter(k => k[1] !== c); };
/** The spool is carried to a room: the thread runs there from the entrance, through any door. */
function carry(s, to) {
  const P = plan(s), m = P.past[to] | P.has(to);
  s.path = thread(s, to); s.go = [];
  for (let c = 0; c < 3; c++) if ((m >> c) & 1) unlock(s, c);
}

function move(s, to, ctx) {
  const at = here(s), k = s.path.indexOf(to), v = ctx.v, w = v.walk, end = w ? w.t0 + PACE : 0;
  if (k >= 0) s.path.length = k + 1; else s.path.push(to);
  v.walk = { a: at, b: to, t0: end <= ctx.now && end > ctx.now - 40 ? end : ctx.now };
  const key = keyAt(s, to);
  if (key) {
    const door = s.doors.find(d => d[2] === key[1]);
    if (door) v.open = { key, door, t0: ctx.now };
    unlock(s, key[1]); ctx.sound('clear');
  } else ctx.sound(to === s.goal ? 'clear' : 'tick');
}

/* ---------- colours ---------- */
const KIN = [        // each mineral, the one its rooms turn into near the goal, and the one far away
  [M.lapis, M.turquoise, M.amethyst], [M.carnelian, M.amethyst, M.carnelian], [M.malachite, M.turquoise, M.lapis],
  [M.turquoise, M.malachite, M.lapis], [M.amethyst, M.rose, M.lapis], [M.slate, M.turquoise, M.amethyst],
  [M.shell, M.shell, M.turquoise], [M.gold, M.shell, M.malachite], [M.rose, M.shell, M.amethyst], [M.jasper, M.gold, M.shell]];
const BANDS = 6, looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint);
  if (o) return o;
  const t = lab(pal.tint), off = c => { const q = lab(c); return Math.hypot((q[0] - t[0]) * .6, q[1] - t[1], q[2] - t[2]); };
  const [me, near, away] = KIN.slice().sort((a, b) => off(a[0]) - off(b[0]))[0];
  const red = me === M.carnelian, deep = t[0] < .36;
  const base = red && !deep ? mix(pal.tint, M.bitumen, .42) : me === M.jasper ? mix(pal.tint, M.shell, .3) : pal.tint;   // so that the red thread shows
  const rooms = Array.from({ length: BANDS }, (_, i) => {
    const x = i / (BANDS - 1) * 2 - 1;               // -1 beside the goal, 1 at the far end
    return x < 0 ? mix(base, near, -x * .55) : mix(base, away, x * .6);
  });
  const d = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], 1.7 * (p[1] - q[1]), 1.7 * (p[2] - q[2])); };
  const thread = red ? shade(M.carnelian, .1) : M.carnelian;
  const score = c => Math.min(...rooms.map(r => d(c, r)), d(c, thread) * 1.2, d(c, pal.accent) * 1.1);
  const keys = [], all = [M.jasper, M.turquoise, M.malachite, M.amethyst, M.rose, M.lapis];
  while (keys.length < 3) keys.push(all.filter(c => !keys.includes(c)).sort((a, b) => Math.min(score(b), ...keys.map(k => d(k, b))) - Math.min(score(a), ...keys.map(k => d(k, a))))[0]);
  looks.set(pal.tint, o = { rooms, thread, rim: pal.dark ? M.bitumen : M.shell, wall: pal.ink, keys });
  return o;
}

/* ---------- geometry, in board units ---------- */
const wallW = G => 9 + G.s * .085;
const mid = (G, i) => [G.ox + (i % G.cols + .5) * G.s, G.oy + (((i / G.cols) | 0) + .5) * G.s];
/** Is the spool between two rooms? Small boards are drawn once and kept, so there it never is. */
const gliding = (v, now, px) => px > .25 && v && v.walk && now < v.walk.t0 + PACE;

/** The thread through a list of points, with rounded turns. `more`: how far the red runs on past each end of its dark edge. */
function cord(g, pts, G, L, more = 0) {
  const w = G.s * .15, end = pts.length - 1;
  const past = (a, b, k) => { const q = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / q * k, a[1] + (a[1] - b[1]) / q * k]; };
  const trace = k => {
    g.beginPath(); g.moveTo(...past(pts[0], pts[1], k));
    for (let i = 1; i < end; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      g.arcTo(b[0], b[1], c[0], c[1], Math.min(G.s * .34, Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b[0] - c[0], b[1] - c[1])));
    }
    g.lineTo(...past(pts[end], pts[end - 1], k));
  };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  if (fine(g, w, 3)) { g.strokeStyle = L.rim; g.lineWidth = w * 1.62; trace(0); g.stroke(); }
  g.strokeStyle = L.thread; g.lineWidth = fine(g, w, 3) ? w : w * 1.5; trace(more); g.stroke();
  if (fine(g, w, 7)) { g.strokeStyle = shade(L.thread, .09); g.lineWidth = w * .24; trace(more * 1.5); g.stroke(); }
}
function spool(g, x, y, s, pal, L, G) {
  const r = G.s * .34, left = 1 - clamp((s.path.length - 1) / (s.n * s.n * .55));      // the ball shrinks as the thread pays out
  disc(g, x, y, r, pal.meRim); disc(g, x, y, r * .87, pal.me);
  const b = r * lerp(.34, .66, left);
  disc(g, x, y, b, L.thread);
  if (fine(g, r, 13)) {
    const c = shade(L.thread, .1), k = shade(L.thread, -.1);
    g.lineCap = 'round'; g.lineWidth = r * .055;
    for (const [q, col] of [[.72, k], [.38, c]]) { g.strokeStyle = col; for (const a of [.5, 2.6, 4.7]) { g.beginPath(); g.arc(x, y, b * q, a, a + 1.5); g.stroke(); } }
  }
}
/** The bow of a key and the boss of its door have the same shape, so colour is never the only sign. */
function sign(g, x, y, r, c, color) {
  if (c === 0) return disc(g, x, y, r, color);
  const a = c === 1 ? 0 : Math.PI / 4, k = c === 1 ? 1.22 : 1.2;
  g.fillStyle = color; g.beginPath(); for (let i = 0; i < 4; i++) g.lineTo(x + Math.cos(a + i * Math.PI / 2) * r * k, y + Math.sin(a + i * Math.PI / 2) * r * k); g.closePath(); g.fill();
}
function key(g, x, y, size, c, color, rim) {
  g.save(); g.translate(x, y); g.rotate(-Math.PI / 4); g.scale(size, size);
  const px = g.px; g.px = px * size;
  const shape = (col, f) => {
    sign(g, -.24, 0, .2 + f, c, col);
    g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = .1 + 2 * f;
    g.beginPath(); g.moveTo(-.1, 0); g.lineTo(.42, 0); g.moveTo(.4, 0); g.lineTo(.4, .15); g.moveTo(.22, 0); g.lineTo(.22, .13); g.stroke();
  };
  shape(rim, .06); shape(color, 0); disc(g, -.24, 0, .085, rim);
  g.px = px; g.restore();
}
function door(g, s, [i, d, c], G, L, pal, shut = 1) {
  const a = mid(G, i), x = a[0] + D4[d][0] * G.s / 2, y = a[1] + D4[d][1] * G.s / 2, W = wallW(G), rim = pal.dark ? M.bitumen : M.shell;
  const len = (G.s - W) * shut, th = Math.max(G.s * .17, W * 1.1), [w, h] = d & 1 ? [len, th] : [th, len], e = G.s * .03;
  g.fillStyle = rim; g.fillRect(x - w / 2 - (d & 1 ? 0 : e), y - h / 2 - (d & 1 ? e : 0), w + (d & 1 ? 0 : 2 * e), h + (d & 1 ? 2 * e : 0));
  g.fillStyle = L.keys[c]; g.fillRect(x - w / 2, y - h / 2, w, h);
  if (shut < 1 || !fine(g, G.s, 8)) return;
  sign(g, x, y, G.s * .21, c, rim); sign(g, x, y, G.s * .165, c, L.keys[c]);
  if (fine(g, G.s, 24)) { disc(g, x, y - G.s * .025, G.s * .05, rim); line(g, [[x, y], [x, y + G.s * .075]], G.s * .045, rim); }
}

/* ---------- in the round ----------
   Models are measured in rooms (see models-c.js): placed in board space at the size of a room, turned with the
   passages. d: 0 right, 1 down, 2 left, 3 up; in the round "up" is away from you. */
const FLOOR = 26, AIM = [-Math.PI / 2, Math.PI, Math.PI / 2, 0];        // the turn that brings a piece's far side to side d
const RAD = .284;                                                       // of the spool, in rooms
/** The piece of thread in the room at place `at` of the path: in through one side, out through another. */
function strand(g, s, at, x, y, G, L, z) {
  const i = s.path[at], from = at ? toward(s.n, i, s.path[at - 1]) : s.gate, to = at < s.path.length - 1 ? toward(s.n, i, s.path[at + 1]) : -1;
  const o = { x, y, s: G.s, color: L.thread, rim: mix(L.thread, M.bitumen, .22), z };
  if (to < 0) return g.solid('cord-end', { ...o, turn: AIM[from] });
  if (((to - from) & 3) === 2) return g.solid('cord-run', { ...o, turn: AIM[from] });
  g.solid('cord-bend', { ...o, turn: AIM[((to - from) & 3) === 1 ? from : to] });
}
/** The spool on its side, with the way it has rolled. The winding grows thin as the thread pays out. */
function reel(g, x, y, s, pal, L, G, z, turn, roll) {
  const left = 1 - clamp((s.path.length - 1) / (s.n * s.n * .55)), o = { x, y, s: G.s, z: z + RAD * G.s * g.lift, turn, tilt: roll };
  g.solid('reel', { ...o, color: pal.me, rim: pal.dark ? M.gold : M.shell }); g.solid('wound' + Math.round(left * 4), { ...o, color: L.thread });
}
const heading = s => { const k = s.path.length; return k > 1 ? toward(s.n, s.path[k - 2], s.path[k - 1]) : (s.gate + 2) & 3; };
/** A door: a leaf in a frame, and on top the boss that says which key. down: how far it has sunk into the floor. */
function gate(g, [i, d, c], G, L, z, down = 0) {
  const a = mid(G, i), x = a[0] + D4[d][0] * G.s / 2, y = a[1] + D4[d][1] * G.s / 2, k = G.s * g.lift, o = { x, y, s: G.s, color: L.keys[c] };
  g.solid('leaf', { ...o, z: z - down * .5 * k, turn: d & 1 ? 0 : Math.PI / 2 }); g.solid('boss' + c, { ...o, z: z + (.375 - down * .56) * k });
}

/* ---------- carving ---------- */
function carve(rng, n, wind) {
  const N = n * n, goal = (N - 1) / 2, bits = new Uint8Array(N), seen = new Uint8Array(N); seen[goal] = 1;
  const link = (i, d) => { bits[i] |= 1 << d; bits[beside(n, i, d)] |= 1 << ((d + 2) & 3); };
  let first = rng.int(N); if (first === goal) first = 0;
  const live = [first]; seen[first] = 1;
  while (live.length) {
    const k = rng.chance(wind) ? live.length - 1 : rng.int(live.length), i = live[k];
    const can = [0, 1, 2, 3].filter(d => { const j = beside(n, i, d); return j >= 0 && !seen[j]; });
    if (!can.length) { live.splice(k, 1); continue; }
    const d = rng.pick(can), j = beside(n, i, d); link(i, d); seen[j] = 1; live.push(j);
  }
  link(goal, rng.int(4));                                 // the centre has one way in
  return { goal, bits, w: Array.from(bits, b => b.toString(16)).join('') };
}
function build(rng, n, locks, wind) {
  const N = n * n, { goal, w, bits } = carve(rng, n, wind);
  const s = { n, w, goal, path: [0], gate: 0, doors: [], keys: [], band: '', go: [] };
  const dist = Array(N).fill(-1), next = Array(N).fill(-1), q = [goal]; dist[goal] = 0;
  for (let h = 0; h < q.length; h++) for (let d = 0; d < 4; d++) if ((bits[q[h]] >> d) & 1) { const j = beside(n, q[h], d); if (dist[j] < 0) { dist[j] = dist[q[h]] + 1; next[j] = q[h]; q.push(j); } }
  const top = Math.max(...dist);
  s.band = dist.map(d => Math.min(BANDS - 1, Math.floor(Math.max(0, d - 1) / top * BANDS))).join('');
  const rim = []; for (let i = 0; i < N; i++) for (let d = 0; d < 4; d++) if (beside(n, i, d) < 0) rim.push([i, d]);
  rng.shuffle(rim).sort((a, b) => dist[b[0]] - dist[a[0]]);
  const [start, side] = rim[rng.int(3)]; s.path = [start]; s.gate = side;
  // the last door is on the way to the centre; each earlier door hides the key of the one before
  const leaf = i => i !== start && i !== goal && (bits[i] & (bits[i] - 1)) === 0;
  const reach = () => {                       // the room before each room on the way from the entrance, doors shut
    const back = Array(N).fill(-1), r = [start]; back[start] = start;
    for (let h = 0; h < r.length; h++) for (let d = 0; d < 4; d++) if ((bits[r[h]] >> d) & 1) { const j = beside(n, r[h], d); if (back[j] < 0 && !s.doors.some(([x, e]) => (x === r[h] && e === d) || (x === j && e === ((d + 2) & 3)))) { back[j] = r[h]; r.push(j); } }
    return back;
  };
  const apart = (a, b) => { let k = 0; while (a !== b) { if (dist[a] < dist[b]) [a, b] = [b, a]; a = next[a]; k++; } return k; };
  let target = goal, back = reach(); s.len = 0;
  for (let c = 0; c < locks; c++) {
    const way = [target]; while (way[0] !== start) way.unshift(back[way[0]]);
    if (way.length < 5) break;
    const e = clamp(Math.floor(way.length * (c ? .3 + .5 * rng.f() : .45 + .5 * rng.f())), 1, way.length - 2), on = new Set(way);
    s.doors.push([way[e], toward(n, way[e], way[e + 1]), c]); back = reach();
    let far = 0, best = -1;                   // hide its key in the dead end furthest from the way
    for (let i = 0; i < N; i++) if (leaf(i) && back[i] >= 0 && !on.has(i) && !s.keys.some(k => k[0] === i)) { let k = rng.f(), x = i; while (!on.has(x)) { x = back[x]; k++; } if (k > far) { far = k; best = i; } }
    if (best < 0) { s.doors.pop(); break; }
    s.len += apart(best, target); target = best; s.keys.push([target, c]);
  }
  s.len += apart(start, target);
  return s;
}

export default {
  id: 'maze', name: 'Labyrinth', age: 'Pylos, Greece, about 1200 BC',
  rule: 'Follow the passages to the rosette in the centre. Fetch a key to open the door of its colour.',
  boonRule: 'Win inside a room and your thread leads you there if it is nearer the centre, else its walls fall.',
  keys: ['left', 'right', 'up', 'down'],

  init(rng, { hard }) {
    const n = hard < .2 ? 5 : hard < .68 ? 7 : 9, locks = hard < .25 ? 0 : hard < .55 ? 1 : hard < .85 ? 2 : 3;
    let best = null, top = -1;
    for (let i = 0; i < 3 + Math.round(5 * hard); i++) {
      const s = build(rng, n, locks, .9 - .35 * hard), score = s.len + 9 * s.doors.length;
      delete s.len; if (score > top) { best = s; top = score; }
    }
    return best;
  },
  near(rng, { hard }) {
    const s = build(rng, hard < .2 ? 5 : 7, hard > .3 ? 1 : 0, .75); delete s.len;
    const way = thread(s, s.goal), stop = Math.max(1, Math.floor(way.length * (.3 + .3 * rng.f())));
    for (let i = 1; i <= stop && !doorAt(s, way[i - 1], toward(s.n, way[i - 1], way[i])) && way[i] !== s.goal; i++) s.path.push(way[i]);
    return { s, home: 'r' + s.goal };
  },

  slots(s, pal) {
    const G = grid(s.n), L = look(pal), W = wallW(G), me = here(s), out = [];
    for (let i = 0; i < s.n * s.n; i++) {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), e = exits(s, i).length;
      out.push({
        id: 'r' + i, x: x + W / 2, y: y + W / 2, s: G.s - W, tint: i === s.goal ? pal.accent : L.rooms[+s.band[i]],
        label: i === s.goal ? 'the centre' : i === me ? 'the room you are in' : keyAt(s, i) ? 'the room with a key' : e < 2 ? 'a dead end' : e > 2 ? 'a crossing' : 'a passage',
      });
    }
    return out;
  },
  relief: { tile: FLOOR, inset: .9 },

  base(g, s, pal) {
    tray(g, pal);
    if (g.carve) return this.court(g, s, pal);
    const G = grid(s.n), L = look(pal), W = wallW(G), n = s.n, tint = i => (i === s.goal ? pal.accent : L.rooms[+s.band[i]]);
    const far = G.ox + G.s * n;
    g.fillStyle = mix(pal.tint, M.bitumen, .6); g.fillRect(G.ox - W / 2, G.oy - W / 2, G.s * n + W, G.s * n + W);
    for (let i = 0; i < n * n; i++) for (const d of [0, 1]) if (open(s, i, d)) {      // floor under the open passages
      const [x, y] = G.at(i % n, (i / n) | 0), j = beside(n, i, d), t = i === s.goal ? tint(j) : j === s.goal ? tint(i) : tint(Math.min(s.band[i], s.band[j]) === +s.band[i] ? i : j);
      g.fillStyle = mix(t, M.bitumen, .05); d ? g.fillRect(x + W / 2, y + G.s - W / 2 - 1, G.s - W, W + 2) : g.fillRect(x + G.s - W / 2 - 1, y + W / 2, W + 2, G.s - W);
    }
    // walls: every edge without a passage, as one inlaid line
    const start = s.path[0], [sx, sy] = mid(G, start), [ex, ey] = D4[s.gate];
    const trace = () => {
      g.beginPath();
      for (let i = 0; i < n * n; i++) for (let d = 0; d < 4; d++) {
        if (d > 1 && beside(n, i, d) >= 0) continue;
        if (open(s, i, d) || (i === start && d === s.gate)) continue;
        const [cx, cy] = mid(G, i), h = G.s / 2, [dx, dy] = D4[d];
        g.moveTo(cx + dx * h - dy * h, cy + dy * h + dx * h); g.lineTo(cx + dx * h + dy * h, cy + dy * h - dx * h);
      }
    };
    g.lineCap = 'square';
    if (fine(g, W, 4)) { g.strokeStyle = mix(L.wall, M.bitumen, pal.dark ? .72 : 0); g.lineWidth = W; trace(); g.stroke(); g.lineWidth = W * .64; } else g.lineWidth = Math.max(W * .8, 1.1 / g.px);
    g.strokeStyle = L.wall; trace(); g.stroke();
    // the way in, and the thread that comes from outside
    g.fillStyle = tint(start); const a = G.s - W, x0 = sx + ex * G.s / 2, y0 = sy + ey * G.s / 2;
    ex ? g.fillRect(x0 - W / 2 - 1, y0 - a / 2, W + 2, a) : g.fillRect(x0 - a / 2, y0 - W / 2 - 1, a, W + 2);
    cord(g, [[x0 + ex * 60, y0 + ey * 60], [x0 - ex * (W / 2 + 2), y0 - ey * (W / 2 + 2)]], G, L);
  },
  /** The walls, standing: a span on every edge without a passage, a post wherever spans meet. */
  court(g, s, pal) {
    const G = grid(s.n), L = look(pal), n = s.n, far = G.s * n, W = wallW(G), start = s.path[0], tint = i => (i === s.goal ? pal.accent : L.rooms[+s.band[i]]);
    const stone = { s: G.s, color: L.wall, rim: mix(L.wall, pal.tint, pal.dark ? .62 : .3), z: 0 }, posts = new Set();
    g.at(-8, 10); g.fillStyle = mix(pal.tint, M.bitumen, .72); g.fillRect(G.ox - W / 2, G.oy - W / 2, far + W, far + W);
    for (let i = 0; i < n * n; i++) for (let d = 0; d < 4; d++) {
      const j = beside(n, i, d), [cx, cy] = mid(G, i), [dx, dy] = D4[d], x = cx + dx * G.s / 2, y = cy + dy * G.s / 2;
      if (j >= 0 && d > 1) continue;
      if (open(s, i, d) || (i === start && d === s.gate)) {                 // the floor runs on under the passage
        g.at(0, FLOOR * G.s / 1000 - 1); g.fillStyle = mix(j < 0 || j === s.goal ? tint(i) : tint(j), M.bitumen, .10); const w = d & 1 ? G.s - W : W + 3, h = d & 1 ? W + 3 : G.s - W; g.fillRect(x - w / 2, y - h / 2, w, h); continue;
      }
      g.solid('span', { ...stone, x, y, turn: d & 1 ? 0 : Math.PI / 2 });
      const u = i % n + (dx + 1) / 2, v = ((i / n) | 0) + (dy + 1) / 2; for (const e of [-.5, .5]) posts.add((v + (d & 1 ? 0 : e)) * (n + 1) + u + (d & 1 ? e : 0));
    }
    g.at(); for (const p of posts) g.solid('post', { ...stone, x: G.ox + p % (n + 1) * G.s, y: G.oy + ((p / (n + 1)) | 0) * G.s });
    const [sx, sy] = mid(G, start), [ex, ey] = D4[s.gate];                  // the thread comes from outside
    g.solid('cord-end', { x: sx + ex * G.s, y: sy + ey * G.s, s: G.s, color: L.thread, rim: mix(L.thread, M.bitumen, .22), z: 2, turn: AIM[(s.gate + 2) & 3] });
  },
  cell(g, s, k, pal) { if (g.carve) { g.fillStyle = k.tint; g.roundRect ? (g.beginPath(), g.roundRect(4, 4, 992, 992, 30), g.fill()) : 0; return; } g.fillStyle = k.tint; g.fillRect(0, 0, 1000, 1000); },
  face(g, s, k, pal, v, now) {
    const i = +k.id.slice(1), G = grid(s.n), L = look(pal), px = g.px, move = gliding(v, now, px * 1000 / k.s);
    if (g.carve) return this.furnish(g, s, k, pal, i, G, L, gliding(v, now, 1));
    fade(g, .3, () => { g.fillStyle = k.tint; g.fillRect(0, 0, 1000, 1000); });       // quietens the board inside
    if (i === s.goal) { disc(g, 500, 500, 440, mix(pal.accent, M.bitumen, .72)); rosette(g, 500, 500, 400, pal.accent, mix(pal.accent, M.bitumen, .72)); }
    // the rest is drawn in board space, so that it runs on through the neighbouring rooms
    g.save(); g.scale(1000 / k.s, 1000 / k.s); g.translate(-k.x, -k.y); g.px = px * 1000 / k.s;
    const at = s.path.indexOf(i), c = mid(G, i), half = j => { const m = mid(G, j); return [lerp(c[0], m[0], .505), lerp(c[1], m[1], .505)]; };
    if (at >= 0 && !move) {
      const from = at ? half(s.path[at - 1]) : [c[0] + D4[s.gate][0] * G.s / 2, c[1] + D4[s.gate][1] * G.s / 2];
      cord(g, at < s.path.length - 1 ? [from, c, half(s.path[at + 1])] : [from, c], G, L, G.s * .03);
    }
    for (const d of s.doors) if (d[0] === i || beside(s.n, d[0], d[1]) === i) door(g, s, d, G, L, pal);
    const q = keyAt(s, i); if (q) key(g, c[0], c[1], G.s * .82, q[1], L.keys[q[1]], pal.dark ? M.bitumen : M.shell);
    if (i === here(s) && !move) spool(g, c[0], c[1], s, pal, L, G);
    g.restore(); g.px = px;
  },
  /** What stands in a room: the thread, a key, a door, the spool, the flower in the middle. */
  furnish(g, s, k, pal, i, G, L, move) {
    g.lift = 1000 / k.s; const at = s.path.indexOf(i), z = FLOOR + 4, c = mid(G, i), q = keyAt(s, i);
    if (i === s.goal) { g.at(FLOOR - 4, 34); disc(g, 500, 480, 440, mix(pal.accent, M.bitumen, .72)); g.at(); g.solid('rosette', { y: 480, s: 800, color: M.gold, z: FLOOR + 28, glow: .3 }); }
    g.save(); g.scale(1000 / k.s, 1000 / k.s); g.translate(-k.x, -k.y);
    if (at >= 0) strand(g, s, at, ...c, G, L, i === s.goal ? z + 60 : z);
    for (const d of s.doors) if (d[0] === i) gate(g, d, G, L, 0);
    if (q) g.solid('key' + q[1], { x: c[0], y: c[1] - G.s * .06, s: G.s * .86, color: L.keys[q[1]], z: z + 6, turn: Math.PI / 4 });
    if (i === here(s) && !move) reel(g, ...c, s, pal, L, G, i === s.goal ? z + 90 : z, AIM[heading(s)], 0);
    g.restore();
  },
  over(g, s, pal, v, now) {
    const G = grid(s.n), L = look(pal);
    if (g.carve) {
      const k = (G.s - wallW(G)) / 1000, z = (FLOOR + 4) * k, o = v.open ? (now - v.open.t0) / 620 : 2; g.lift = 1;
      if (gliding(v, now, 1)) { const { a, b, t0 } = v.walk, t = clamp((now - t0) / PACE), p = mid(G, a), q = mid(G, b), d = toward(s.n, a, b); reel(g, lerp(p[0], q[0], t), lerp(p[1], q[1], t), s, pal, L, G, z, AIM[d], t / RAD); }
      if (o >= 0 && o < 1) {                    // the key flies to its door, turns, and the door goes down into the floor
        const [r, c] = v.open.key, d = v.open.door, a = mid(G, r), m = mid(G, d[0]), b = [m[0] + D4[d[1]][0] * G.s / 2, m[1] + D4[d[1]][1] * G.s / 2], f = clamp(o / .55), t = easeOut(f);
        gate(g, d, G, L, 0, o < .6 ? 0 : (o - .6) / .4);
        if (o < .6) g.solid('key' + c, { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), s: G.s * .92, color: L.keys[c], z: z + (.62 * t + .9 * Math.sin(f * Math.PI)) * G.s, turn: Math.PI / 4 + t * Math.PI * 1.25, glow: .3 });
      }
      return;
    }
    if (gliding(v, now, g.px)) {
      const { a, b, t0 } = v.walk, t = clamp((now - t0) / PACE), p = mid(G, a), q = mid(G, b), at = [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
      const ahead = s.path.length > 1 && here(s) === b && s.path[s.path.length - 2] === a, pts = (ahead ? s.path.slice(0, -1) : s.path).map(i => mid(G, i));
      pts.unshift([pts[0][0] + D4[s.gate][0] * G.s / 2, pts[0][1] + D4[s.gate][1] * G.s / 2]);
      if (Math.hypot(at[0] - pts.at(-1)[0], at[1] - pts.at(-1)[1]) > 1) pts.push(at);
      cord(g, pts, G, L); spool(g, at[0], at[1], s, pal, L, G);
    }
    const o = g.px > .25 && v.open ? (now - v.open.t0) / 480 : -1;
    if (o >= 0 && o < 1) {                    // the key flies to its door, and the door slides open
      const [r, c] = v.open.key, d = v.open.door, a = mid(G, r), m = mid(G, d[0]), b = [m[0] + D4[d[1]][0] * G.s / 2, m[1] + D4[d[1]][1] * G.s / 2], t = easeOut(clamp(o / .6));
      door(g, s, d, G, L, pal, o < .6 ? 1 : Math.max(.02, 1 - (o - .6) / .4));
      if (o < .6) key(g, lerp(a[0], b[0], t), lerp(a[1], b[1], t), G.s * .82, c, L.keys[c], pal.dark ? M.bitumen : M.shell);
    }
  },

  act(s, a, ctx) {
    const me = here(s), n = s.n, free = (i, d) => open(s, i, d) && !doorAt(s, i, d);
    const start = way => { s.go = way.slice(1); move(s, way[0], ctx); return true; };
    const run = d => {                         // walk on until there is a choice, or something to look at
      if (!free(me, d)) { ctx.sound('no'); return false; }
      const way = [beside(n, me, d)];
      for (let i = way[0], from = me; i !== s.goal && !keyAt(s, i);) {
        const e = exits(s, i); if (e.length !== 2) break;
        const on = e.find(x => beside(n, i, x) !== from), j = on === undefined ? -1 : beside(n, i, on);
        if (j < 0 || !free(i, on) || way.includes(j)) break;
        from = i; i = j; way.push(j);
      }
      return start(way);
    };
    const dir = NAMES.indexOf(a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '');
    if (dir >= 0) return run(dir);
    if (a.type !== 'tap' || !a.slot) return false;
    const to = +a.slot.slice(1); if (to === me) return false;
    const back = s.path.indexOf(to);
    if (back >= 0) return start(s.path.slice(back, -1).reverse());          // along the thread
    const way = route(s, me, to);
    if (way) {
      const straight = way.every(i => i % n === me % n) || way.every(i => ((i / n) | 0) === ((me / n) | 0));
      if (straight || way.slice(1, -1).every(i => exits(s, i).length === 2 && !keyAt(s, i))) return start(way.slice(1));
    }
    const dx = to % n - me % n, dy = ((to / n) | 0) - ((me / n) | 0);        // too far to see the way: set off towards it
    const want = [dx > 0 ? 0 : dx < 0 ? 2 : -1, dy > 0 ? 1 : dy < 0 ? 3 : -1]; if (Math.abs(dy) > Math.abs(dx)) want.reverse();
    const d = want.find(x => x >= 0 && free(me, x));
    return run(d ?? want.find(x => x >= 0));
  },
  pending(s) { return s.go.length && here(s) !== s.goal ? PACE : 0; },
  step(s, ctx) { const to = s.go.shift(); if (to !== undefined) move(s, to, ctx); },
  status(s) { return here(s) === s.goal ? 'won' : null; },

  boon(s, id, ctx) {
    const i = +id.slice(1), k = keyAt(s, i);
    s.go = []; ctx.v.walk = null;
    if (i === s.goal) { carry(s, i); return 'Your thread runs to the centre.'; }
    if (nearer(s, i)) { carry(s, i); return 'Your thread leads you to that room.'; }
    if (k) { const d = s.doors.find(x => x[2] === k[1]); if (d) ctx.v.open = { key: k, door: d, t0: ctx.now }; unlock(s, k[1]); return 'The key opens its door.'; }
    if (walled(s, i)) {
      const w = [...s.w];
      for (let d = 0; d < 4; d++) {
        const j = beside(s.n, i, d), q = doorAt(s, i, d); if (j < 0) continue;
        if (q) unlock(s, q[2]);
        w[i] = (parseInt(w[i], 16) | 1 << d).toString(16); w[j] = (parseInt(w[j], 16) | 1 << ((d + 2) & 3)).toString(16);
      }
      s.w = w.join(''); return 'The walls of that room fall.';
    }
    for (let q = 0; q < 3 && here(s) !== s.goal; q++) { const to = beside(s.n, here(s), lead(s)); move(s, to, { v: {}, now: 0, sound() {} }); }
    return 'Your thread leads you three rooms on.';
  },
  stake(s, id) {
    const i = +id.slice(1);
    if (i === s.goal) return 'your thread runs to the centre';
    if (nearer(s, i)) return 'your thread leads you to this room';
    if (keyAt(s, i)) return 'the key here opens its door';
    return walled(s, i) ? 'the walls of this room fall' : 'your thread leads you three rooms on';
  },
  auto(s) {
    const dir = lead(s);
    return dir === undefined ? null : { type: 'swipe', dir: NAMES[dir], slot: 'r' + here(s) };
  },
};
