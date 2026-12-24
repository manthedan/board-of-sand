// The labyrinth. You are a spool of Ariadne's thread: it pays out behind you through every room
// between the entrance and here, and winds up again when you walk back.
//
// A labyrinth in a room of a labyrinth is one building with it: where the room has a passage the board inside has a
// gate, the thread of the great maze runs through the small one from gate to gate, and who walks out goes on outside.
import { grid, tray, rosette, disc, line, mix, shade, lab, M, fine, fade, clamp, lerp, easeOut } from '../lib.js';

const D4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], NAMES = ['right', 'down', 'left', 'up'];
const PACE = 65;                                        // ms per room
const beside = (n, i, d) => { const c = i % n + D4[d][0], r = ((i / n) | 0) + D4[d][1]; return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
const here = s => s.path[s.path.length - 1];
const toward = (n, a, b) => [0, 1, 2, 3].find(d => beside(n, a, d) === b);

const plans = new Map();
let last = { s: null, P: null };
/** Everything there is to know about a maze, worked out once: passages, doors, and the way from every room. It is asked about the same maze some hundred times in a row; whether that is still the same takes six looks (doors and keys only ever come and go at the end of their lists, or the lists are new). */
function plan(s) {
  const l = last, D = s.doors, K = s.keys; if (l.s === s && l.w === s.w && l.goal === s.goal && l.from === s.path[0] && l.D === D && l.d === D[D.length - 1] && l.nd === D.length && l.K === K && l.k === K[K.length - 1] && l.nk === K.length) return l.P;
  const P = planned(s); last = { s, P, w: s.w, goal: s.goal, from: s.path[0], D, d: D[D.length - 1], nd: D.length, K, k: K[K.length - 1], nk: K.length }; return P;
}
function planned(s) {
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
/** Would being carried to room i leave you fewer steps from the centre? From behind a door whose key is behind it too, every room with a way on is nearer. */
const nearer = (s, i) => { const P = plan(s), me = here(s), far = x => (x < 0 ? 1e9 : x); return far(P.left[i * 8 + (P.past[i] | P.has(i))]) < far(P.left[me * 8 + P.has(me)]); };

/* ---------- a maze in a room of a maze ----------
   The room hands down `pass`: how many rooms the maze around has, on which sides this one has a passage (bits), and the
   threads that run through it: [in, out, age], out -1 where the thread ends, age 1 for that maze's own thread and 2 for
   one that only passes there too. The key, by which small pictures are kept, knows the gates and not the threads: those
   change with every step, and from so far away the rope in the room lies on top of them. */
const passes = new Map();
function pass(n, open, ways) {
  const id = `${n}.${open}.${ways.join(';')}`; let p = passes.get(id);
  if (!p) passes.set(id, p = { maze: n, open, ways, key: 'm' + open });
  return p;
}
const inside = v => (v?.pass?.maze ? v.pass : null);
const brink = (n, d, k) => (d === 0 ? k * n + n - 1 : d === 1 ? n * n - n + k : d === 2 ? k * n : k);        // the k-th room along side d
/** The room with the opening in each side of the outer wall, or -1. In a maze: one on every side where the room around has a passage. Elsewhere: where the thread comes in. */
function gates(s, v) {
  const P = inside(v), n = s.n; if (!P) return [0, 1, 2, 3].map(d => (d === s.gate ? s.path[0] : -1));
  return [0, 1, 2, 3].map(d => ((P.open >> d) & 1 ? brink(n, d, +(s.band[n * n + d] ?? n >> 1)) : -1));      // chosen in build(); a board from before there were gates has them in the middle
}
/** Between two rooms, through any door. */
function across(s, a, b) {
  const p = thread(s, a), q = thread(s, b); let k = 0; while (k < p.length && k < q.length && p[k] === q[k]) k++;
  return [...p.slice(Math.max(0, k - 1)).reverse(), ...q.slice(k)];
}
/** The thread as it lies: from the gate through which it comes in (side) to the spool. In a maze it comes from where the great thread does, runs to the room you began in, and what you have walked back it has wound up. */
function laid(s, v) {
  const P = inside(v); if (!P) return { side: s.gate, way: s.path };
  const id = s.w + s.path + P.open + '/' + P.ways[0]; if (v.laid?.id === id) return v.laid;
  const G = gates(s, v), tail = d => across(s, G[d], s.path[0]), all = [0, 1, 2, 3].filter(d => G[d] >= 0);
  const shut = d => +tail(d).some((i, k, w) => k && plan(s).lock[w[k - 1] * 4 + toward(s.n, w[k - 1], i)] >= 0), from = d => (P.ways.length && d === P.ways[0][0] ? 0 : tail(d).length) + 99 * shut(d);      // not through a door that nobody has opened yet
  const side = all.sort((a, b) => from(a) - from(b))[0], back = side === undefined ? [s.path[0]] : tail(side);
  let k = s.path.length - 1; while (!back.includes(s.path[k])) k--;
  return v.laid = { id, side: side ?? s.gate, way: [...back.slice(0, back.indexOf(s.path[k]) + 1), ...s.path.slice(k + 1)] };
}
/** The threads of the mazes around that go through this one, from gate to gate. */
function great(s, v) {
  const P = inside(v); if (!P) return [];
  const G = gates(s, v); return P.ways.filter(w => w[1] >= 0 && G[w[0]] >= 0 && G[w[1]] >= 0).map(([a, b, age]) => ({ side: a, out: b, age, way: across(s, G[a], G[b]) }));
}
/** How a thread goes through room i: [in, out], or null. */
function through(n, { side, out = -1, way }, i) {
  const k = way.indexOf(i); return k < 0 ? null : [k ? toward(n, i, way[k - 1]) : side, k < way.length - 1 ? toward(n, i, way[k + 1]) : out];
}

/** What a room hands down of the threads in it. Two that go the same way are one, and what is older than two mazes is dust. */
function ways(n, own, old, i) {
  const a = through(n, own, i), out = a ? [[...a, 1]] : [];
  for (const o of old) { const b = o.age < 2 && through(n, o, i); if (b && !out.some(w => w.includes(b[0]) && w.slice(0, 2).includes(b[1]))) out.push([...b, o.age + 1]); }
  return out;
}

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

/* ---------- hands ---------- */
const heads = a => NAMES.indexOf(a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '');
/** How far a finger has to pull for a step: half a room, or less if rooms are large. In board units. */
const reach = G => Math.min(G.s * .5, 66);
/** Which way does this finger want the spool to go? Along the axis it has moved furthest, or, if there is a wall, the other one. -1: nowhere yet. */
function pull(s, a, v) {
  if (a.phase === 'start') return -1;
  const h = v.pull ||= { n: 0 }, me = here(s), G = gates(s, v), T = a.phase === 'end' ? 20 : reach(grid(s.n)); h.x ??= a.x; h.y ??= a.y;
  const can = d => (open(s, me, d) && !doorAt(s, me, d)) || !!inside(v) && G[d] === me; let first = -1;
  const on = h.d === undefined ? 0 : D4[h.d][h.d & 1], pos = k => a[k ? 'y' : 'x'], was = k => h[k ? 'y' : 'x']; if (on && (h.far === undefined || (pos(h.d & 1) - h.far) * on > 0)) h.far = pos(h.d & 1);
  const along = k => {       // which way on this axis, and how far; to turn round is measured from where the finger was furthest
    const q = pos(k) - was(k), back = on && (h.d & 1) === k ? (h.far - pos(k)) * on : 0;
    return back >= T ? [back, (h.d + 2) & 3] : [Math.abs(q), k ? (q > 0 ? 1 : 3) : q > 0 ? 0 : 2];
  };
  for (const [q, d] of [along(0), along(1)].sort((x, y) => y[0] - x[0])) {
    if (q < T || d === h.d && h.on !== undefined && (pos(d & 1) - h.on) * on < 0) continue;
    if (can(d)) return d; if (first < 0) first = d;
  }
  return first;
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
function cord(g, pts, G, L, more = 0, wide = .15) {
  const w = G.s * wide, end = pts.length - 1;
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
/** The piece of a thread in a room: in through one side, out through another. */
function strand(g, [from, to], x, y, G, color, z, kind = 'cord') {
  const o = { x, y, s: G.s, color, rim: mix(color, M.bitumen, .22), z };
  if (to < 0) return g.solid(kind + '-end', { ...o, turn: AIM[from] });
  if (((to - from) & 3) === 2) return g.solid(kind + '-run', { ...o, turn: AIM[from] });
  g.solid(kind + '-bend', { ...o, turn: AIM[((to - from) & 3) === 1 ? from : to] });
}
/** The thread of a greater maze has lain here longer: it has darkened, and the floor has closed about it. */
const aged = (L, age) => mix(L.thread, M.bitumen, age > 1 ? .62 : .4);
/** The spool on its side, with the way it has rolled. The winding grows thin as the thread pays out. */
function reel(g, x, y, s, pal, L, G, z, turn, roll) {
  const left = 1 - clamp((s.path.length - 1) / (s.n * s.n * .55)), o = { x, y, s: G.s, z: z + RAD * G.s * g.lift, turn, tilt: roll };
  g.solid('reel', { ...o, color: pal.me, rim: pal.dark ? M.gold : M.shell }); g.solid('wound' + Math.round(left * 4), { ...o, color: L.thread });
}
const heading = (s, { side, way }) => { const k = way.length; return k > 1 ? toward(s.n, way[k - 2], way[k - 1]) : (side + 2) & 3; };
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
  // for a maze that lies in a room of a maze: where its gates are, one place along each side. No door may stand between
  // you and a gate, nor is one near the centre: a way out from the first step on, and never a way round a lock. They are
  // written behind the bands, so that a board saved before there were gates still has all its parts
  let sides = 0;
  for (let d = 0; d < 4; d++) {
    let best = n >> 1, top = 1e9;
    for (let k = 0; k < n; k++) { const i = brink(n, d, k), bad = Math.abs(k - (n >> 1)) + (back[i] < 0 ? 40 : 0) + Math.max(0, 5 - dist[i]) * 2 + (s.keys.some(q => q[0] === i) ? 1.5 : 0); if (bad < top) { top = bad; best = k; } }
    s.band += best; if (top < 40) sides++;
  }
  return Object.assign(s, { sides });
}
/** The best of a few, and none that has a side to which you cannot walk before the first door is open. f: how good is it? */
function choose(tries, make, f) {
  let best = null, top = -1e9;
  for (let i = 0; i < tries || i < 24 && top < 0; i++) { const s = make(); if (!s) continue; const score = f(s) - 1e3 * (4 - s.sides); if (score > top) { best = s; top = score; } }
  delete best.len; delete best.sides; return best;
}

export default {
  id: 'maze', name: 'Labyrinth', age: 'Pylos, Greece, about 1200 BC',
  rule: 'Follow the passages to the rosette in the centre. Fetch a key to open the door of its colour.',
  boonRule: 'Win inside a room and your thread leads you there if it is nearer the centre, else its walls fall.',
  keys: ['left', 'right', 'up', 'down'],

  init(rng, { hard }) {
    const n = hard < .2 ? 5 : hard < .68 ? 7 : 9, locks = hard < .25 ? 0 : hard < .55 ? 1 : hard < .85 ? 2 : 3;
    return choose(3 + Math.round(5 * hard), () => build(rng, n, locks, .9 - .35 * hard), s => s.len + 9 * s.doors.length);
  },
  near(rng, { hard }) {
    const s = choose(1, () => build(rng, hard < .2 ? 5 : 7, hard > .3 ? 1 : 0, .75), () => 0);
    const way = thread(s, s.goal), stop = Math.max(1, Math.floor(way.length * (.3 + .3 * rng.f())));
    for (let i = 1; i <= stop && !doorAt(s, way[i - 1], toward(s.n, way[i - 1], way[i])) && way[i] !== s.goal; i++) s.path.push(way[i]);
    return { s, home: 'r' + s.goal };
  },

  /** Where nothing but mazes lies in mazes, the floor below is the room the spool stands in: so who walks out of it walks on. */
  home(s, { pure }) { return pure ? 'r' + here(s) : undefined; },

  slots(s, pal, v) {
    const G = grid(s.n), L = look(pal), W = wallW(G), me = here(s), out = [], gate = gates(s, v), own = laid(s, v), old = great(s, v);
    for (let i = 0; i < s.n * s.n; i++) {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), e = exits(s, i).length;
      out.push({
        id: 'r' + i, x: x + W / 2, y: y + W / 2, s: G.s - W, tint: i === s.goal ? pal.accent : L.rooms[+s.band[i]],
        pass: pass(s.n, gate.reduce((b, r, d) => b | (r === i) << d, parseInt(s.w[i], 16)), ways(s.n, own, old, i)),
        label: i === s.goal ? 'the centre' : i === me ? 'the room you are in' : keyAt(s, i) ? 'the room with a key' : e < 2 ? 'a dead end' : e > 2 ? 'a crossing' : 'a passage',
        ...(i === s.goal && { air: { dusk: 0, warm: .55, flicker: .3 } }),      // a hearth burns in the middle (stage/window.js)
      });
    }
    return out;
  },
  relief: { tile: FLOOR, inset: .9 },

  base(g, s, pal, v) {
    tray(g, pal);
    if (g.carve) return this.court(g, s, pal, v);
    const G = grid(s.n), L = look(pal), W = wallW(G), n = s.n, tint = i => (i === s.goal ? pal.accent : L.rooms[+s.band[i]]);
    const far = G.ox + G.s * n;
    g.fillStyle = mix(pal.tint, M.bitumen, .6); g.fillRect(G.ox - W / 2, G.oy - W / 2, G.s * n + W, G.s * n + W);
    for (let i = 0; i < n * n; i++) for (const d of [0, 1]) if (open(s, i, d)) {      // floor under the open passages
      const [x, y] = G.at(i % n, (i / n) | 0), j = beside(n, i, d), t = i === s.goal ? tint(j) : j === s.goal ? tint(i) : tint(Math.min(s.band[i], s.band[j]) === +s.band[i] ? i : j);
      g.fillStyle = mix(t, M.bitumen, .05); d ? g.fillRect(x + W / 2, y + G.s - W / 2 - 1, G.s - W, W + 2) : g.fillRect(x + G.s - W / 2 - 1, y + W / 2, W + 2, G.s - W);
    }
    // walls: every edge without a passage, as one inlaid line
    const gate = gates(s, v), own = laid(s, v);
    const trace = () => {
      g.beginPath();
      for (let i = 0; i < n * n; i++) for (let d = 0; d < 4; d++) {
        if (d > 1 && beside(n, i, d) >= 0) continue;
        if (open(s, i, d) || gate[d] === i) continue;
        const [cx, cy] = mid(G, i), h = G.s / 2, [dx, dy] = D4[d];
        g.moveTo(cx + dx * h - dy * h, cy + dy * h + dx * h); g.lineTo(cx + dx * h + dy * h, cy + dy * h - dx * h);
      }
    };
    g.lineCap = 'square';
    if (fine(g, W, 4)) { g.strokeStyle = mix(L.wall, M.bitumen, pal.dark ? .72 : 0); g.lineWidth = W; trace(); g.stroke(); g.lineWidth = W * .64; } else g.lineWidth = Math.max(W * .8, 1.1 / g.px);
    g.strokeStyle = L.wall; trace(); g.stroke();
    // the way in, or every gate, and the threads that come from outside
    const a = G.s - W, old = v?.way ? great(s, v) : [], edge = d => { const [x, y] = mid(G, gate[d]), [ex, ey] = D4[d]; return [x + ex * G.s / 2, y + ey * G.s / 2, ex, ey]; };
    const far0 = inside(v) ? 42 : 1; for (let d = 0; d < 4; d++) if (gate[d] >= 0) { const [x, y, ex, ey] = edge(d); g.fillStyle = tint(gate[d]); ex ? g.fillRect(x - (ex < 0 ? far0 : W / 2 + 1), y - a / 2, W / 2 + 1 + far0, a) : g.fillRect(x - a / 2, y - (ey < 0 ? far0 : W / 2 + 1), a, W / 2 + 1 + far0); }
    const tail = (d, T, w) => { const [x, y, ex, ey] = edge(d); cord(g, [[x + ex * 60, y + ey * 60], [x - ex * (W / 2 + 2), y - ey * (W / 2 + 2)]], G, T, 0, w); };
    for (const o of old) for (const d of [o.side, o.out]) tail(d, { rim: L.rim, thread: aged(L, o.age) }, .24);
    if (gate[own.side] >= 0) tail(own.side, L);
  },
  /** The walls, standing: a span on every edge without a passage, a post wherever spans meet. */
  court(g, s, pal, v) {
    const G = grid(s.n), L = look(pal), n = s.n, far = G.s * n, W = wallW(G), gate = gates(s, v), own = laid(s, v), tint = i => (i === s.goal ? pal.accent : L.rooms[+s.band[i]]);
    const stone = { s: G.s, color: L.wall, rim: mix(L.wall, pal.tint, pal.dark ? .62 : .3), z: 0 }, posts = new Set();
    g.at(-8, 10); g.fillStyle = mix(pal.tint, M.bitumen, .72); g.fillRect(G.ox - W / 2, G.oy - W / 2, far + W, far + W);
    for (let i = 0; i < n * n; i++) for (let d = 0; d < 4; d++) {
      const j = beside(n, i, d), [cx, cy] = mid(G, i), [dx, dy] = D4[d], x = cx + dx * G.s / 2, y = cy + dy * G.s / 2;
      if (j >= 0 && d > 1) continue;
      if (open(s, i, d) || gate[d] === i) {                 // the floor runs on under the passage
        g.at(0, FLOOR * G.s / 1000 - 1); g.fillStyle = mix(j < 0 || j === s.goal ? tint(i) : tint(j), M.bitumen, .10); const w = d & 1 ? G.s - W : W + 3, h = d & 1 ? W + 3 : G.s - W; g.fillRect(x - w / 2, y - h / 2, w, h); continue;
      }
      g.solid('span', { ...stone, x, y, turn: d & 1 ? 0 : Math.PI / 2 });
      const u = i % n + (dx + 1) / 2, v = ((i / n) | 0) + (dy + 1) / 2; for (const e of [-.5, .5]) posts.add((v + (d & 1 ? 0 : e)) * (n + 1) + u + (d & 1 ? e : 0));
    }
    const tall = new Set(); if (inside(v)) for (let d = 0; d < 4; d++) if (gate[d] >= 0) {      // a gate: two higher posts, a floor that runs out over the edge, and steps down to where the great maze has its floor
      const i = gate[d], [cx, cy] = mid(G, i), [dx, dy] = D4[d], x = cx + dx * G.s / 2, y = cy + dy * G.s / 2, a = G.s - W, e = 40;
      for (const q of [-.5, .5]) tall.add(((i / n | 0) + .5 + dy / 2 + (d & 1 ? 0 : q)) * (n + 1) + i % n + .5 + dx / 2 + (d & 1 ? q : 0));
      g.at(0, FLOOR * G.s / 1000 - 1); g.fillStyle = mix(tint(i), M.bitumen, .10); dx ? g.fillRect(dx < 0 ? x - e : x, y - a / 2, e, a) : g.fillRect(x - a / 2, dy < 0 ? y - e : y, a, e);
      g.solid('stair', { x: x + dx * e, y: y + dy * e, s: G.s, z: FLOOR * G.s / 1000 - 1, kz: 61 / G.s, color: L.wall, rim: mix(tint(i), M.bitumen, .10), turn: AIM[d] });
    }
    g.at(); for (const p of posts) g.solid(tall.has(p) ? 'pylon' : 'post', { ...stone, x: G.ox + p % (n + 1) * G.s, y: G.oy + ((p / (n + 1)) | 0) * G.s });
    if (gate[own.side] >= 0 && !inside(v)?.ways.length) { const [x, y] = mid(G, gate[own.side]), [ex, ey] = D4[own.side]; strand(g, [(own.side + 2) & 3, -1], x + ex * G.s, y + ey * G.s, G, L.thread, 2); }      // the thread comes from outside
  },
  cell(g, s, k, pal) { if (g.carve) { g.fillStyle = k.tint; g.roundRect ? (g.beginPath(), g.roundRect(4, 4, 992, 992, 30), g.fill()) : 0; return; } g.fillStyle = k.tint; g.fillRect(0, 0, 1000, 1000); },
  face(g, s, k, pal, v, now) {
    const i = +k.id.slice(1), G = grid(s.n), L = look(pal), px = g.px, move = gliding(v, now, px * 1000 / k.s);
    if (g.carve) return this.furnish(g, s, k, pal, i, G, L, gliding(v, now, 1), v);
    fade(g, .3, () => { g.fillStyle = k.tint; g.fillRect(0, 0, 1000, 1000); });       // quietens the board inside
    if (i === s.goal) { disc(g, 500, 500, 440, mix(pal.accent, M.bitumen, .72)); rosette(g, 500, 500, 400, pal.accent, mix(pal.accent, M.bitumen, .72)); }
    // the rest is drawn in board space, so that it runs on through the neighbouring rooms
    g.save(); g.scale(1000 / k.s, 1000 / k.s); g.translate(-k.x, -k.y); g.px = px * 1000 / k.s;
    const c = mid(G, i), lie = (T, C, w) => { const q = through(s.n, T, i), half = d => [c[0] + D4[d][0] * G.s * .505, c[1] + D4[d][1] * G.s * .505]; if (q) cord(g, q[1] < 0 ? [half(q[0]), c] : [half(q[0]), c, half(q[1])], G, C, G.s * .03, w); };
    if (v?.way) for (const o of great(s, v)) lie(o, { rim: L.rim, thread: aged(L, o.age) }, .24);      // not in the small pictures: see pass()
    if (!move) lie(laid(s, v), L);
    for (const d of s.doors) if (d[0] === i || beside(s.n, d[0], d[1]) === i) door(g, s, d, G, L, pal);
    const q = keyAt(s, i); if (q) key(g, c[0], c[1], G.s * .82, q[1], L.keys[q[1]], pal.dark ? M.bitumen : M.shell);
    if (i === here(s) && !move) spool(g, c[0], c[1], s, pal, L, G);
    g.restore(); g.px = px;
  },
  /** For the stage (maze3.js), where a maze lies in the room the spool is in: the spool, rolled back by so many rooms the way it came. */
  tower(g, s, v, pal, far) {
    const G = grid(s.n), L = look(pal), own = laid(s, v), me = here(s), [d] = through(s.n, own, me), [x, y] = mid(G, me), k = (G.s - wallW(G)) / 1000; g.lift = 1;
    reel(g, x + D4[d][0] * far * G.s, y + D4[d][1] * far * G.s, s, pal, L, G, (FLOOR + 4 + (me === s.goal ? Math.max(0, 90 - 300 * far) : 0)) * k, AIM[(d + 2) & 3], -far / RAD);
  },
  thread: (pal, age = 0) => (age ? aged(look(pal), age) : look(pal).thread), gates,
  /** What stands in a room: the thread, a key, a door, the spool, the flower in the middle. */
  furnish(g, s, k, pal, i, G, L, move, v) {
    g.lift = 1000 / k.s; const own = laid(s, v), at = through(s.n, own, i), z = FLOOR + 4, c = mid(G, i), q = keyAt(s, i);
    if (i === s.goal) { g.at(FLOOR - 4, 34); disc(g, 500, 480, 440, mix(pal.accent, M.bitumen, .72)); g.at(); g.solid('rosette', { y: 480, s: 800, color: M.gold, z: FLOOR + 28, glow: .3 }); }
    g.save(); g.scale(1000 / k.s, 1000 / k.s); g.translate(-k.x, -k.y);
    for (const o of great(s, v)) { const q = through(s.n, o, i); if (q) strand(g, q, ...c, G, aged(L, o.age), FLOOR - (o.age - 1) * 22, 'old'); }
    if (at) strand(g, at, ...c, G, L.thread, i === s.goal ? z + 60 : z);
    for (const d of s.doors) if (d[0] === i) gate(g, d, G, L, 0);
    if (q) g.solid('key' + q[1], { x: c[0], y: c[1] - G.s * .06, s: G.s * .86, color: L.keys[q[1]], z: z + 6, turn: Math.PI / 4 });
    if (i === here(s) && !move) reel(g, ...c, s, pal, L, G, i === s.goal ? z + 90 : z, AIM[heading(s, own)], 0);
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
      const { side, way } = laid(s, v), ahead = way.length > 1 && here(s) === b && way[way.length - 2] === a, pts = (ahead ? way.slice(0, -1) : way).map(i => mid(G, i));
      pts.unshift([pts[0][0] + D4[side][0] * G.s / 2, pts[0][1] + D4[side][1] * G.s / 2]);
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
    const me = here(s), n = s.n, v = ctx.v, G = gates(s, v), free = (i, d) => open(s, i, d) && !doorAt(s, i, d);
    if (a.through && a.through !== 'r' + me) return false;                    // somebody has walked out of a room of this maze, and the spool is not in it
    const start = way => { s.go = way.slice(1); move(s, way[0], ctx); return true; };
    const run = d => {                         // walk on until there is a choice, or something to look at
      if (!free(me, d)) { ctx.sound('no'); return false; }
      const way = [beside(n, me, d)];
      for (let i = way[0], from = me; i !== s.goal && !keyAt(s, i);) {
        const e = exits(s, i); if (e.length !== 2 || inside(v) && G.includes(i)) break;
        const on = e.find(x => beside(n, i, x) !== from), j = on === undefined ? -1 : beside(n, i, on);
        if (j < 0 || !free(i, on) || way.includes(j)) break;
        from = i; i = j; way.push(j);
      }
      return start(way);
    };
    if (a.type === 'drag') return this.drag(s, a, ctx, d => free(me, d), run);
    const dir = heads(a);
    if (a.type === 'key' && dir >= 0) {                                       // a key kept down walks on, but only if it was pressed here
      if (a.again && !(v.press?.d === dir && ctx.now - v.press.t < 1200)) return false;
      v.press = { d: dir, t: ctx.now }; if (a.again && !free(me, dir)) return false;
    }
    if (a.held) v.pull = { d: dir, n: 0, no: -1 };                          // a finger that has come out with us: it has not done anything here yet, so its rest means nothing
    if (dir >= 0) return run(dir);
    if (a.type !== 'tap' || !a.slot) return false;
    const to = +a.slot.slice(1); if (to === me) return false;
    const { way: line } = laid(s, v), back = line.indexOf(to);
    if (back >= 0) return start(line.slice(back, -1).reverse());            // along the thread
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
  /** A finger that pulls the spool along: every pull is a walk to the next choice, for as long as the finger stays down. */
  drag(s, a, ctx, free, run) {
    const v = ctx.v, G = grid(s.n);
    if (a.phase === 'start') { v.pull = { x: a.x0, y: a.y0, n: 0, t: ctx.now }; return false; }
    const d = pull(s, a, v), h = v.pull, end = a.phase === 'end', at = d & 1 ? 'y' : 'x', sg = d < 0 ? 0 : D4[d][d & 1];
    if (end) {
      v.pull = null; if (h.n) return false;
      if (h.t !== undefined && ctx.now - h.t > 200 && a.slot && a.slot !== 'r' + here(s) && Math.hypot(a.x - a.x0, a.y - a.y0) < 60) return this.act(s, { type: 'tap', slot: a.slot }, ctx);      // a tap that slipped, even if it slipped against a wall
      return h.no === undefined && d >= 0 && run(d);
    }
    if (d < 0) return false;
    if (!free(d)) { h[at] = a[at] - sg * reach(G) * .5; if (h.no !== d) ctx.sound('no'); h.no = d; return false; }
    const from = h[at], ok = run(d), way = [here(s), ...s.go], straight = way.every(i => (d & 1 ? i % s.n === here(s) % s.n : ((i / s.n) | 0) === ((here(s) / s.n) | 0)));
    Object.assign(h, { x: a.x, y: a.y, far: a[at], d, n: h.n + 1, no: undefined, on: straight ? from + sg * G.s * Math.min(1.5, way.length * .8) : a[at] });      // straight on, the finger has to keep up with the spool
    return ok;
  },
  /** Does this walk lead out through a gate? Then its direction: the maze around goes on with it. (Asked before act.) */
  leave(s, a, v) {
    if (!inside(v) || s.go.length || a.through && a.through !== 'r' + here(s)) return null;
    if (a.again && v.press?.d !== heads(a)) return null;
    const d = a.type === 'drag' ? pull(s, a, v) : heads(a); if (d < 0 || gates(s, v)[d] !== here(s)) return null;
    v.pull = v.press = null; return NAMES[d];
  },
  /** The room a hand goes on pressing into, after the step into it: a key against its wall, or a finger that stays. */
  into(s, a, v, now) {
    if (s.go.length) return null; const me = here(s), d = heads(a);
    if (a.type === 'rest') return v.pull?.n ? 'r' + me : null;
    if (d < 0 || v.press?.d !== d || open(s, me, d) && !doorAt(s, me, d)) return null;
    if (v.lean?.i !== me || v.lean.d !== d || now - v.lean.last > 300) v.lean = { i: me, d, t0: now };
    v.lean.last = now; return now - v.lean.t0 > 650 ? 'r' + me : null;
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
    if (lead(s) === undefined) { unlock(s, s.doors[0]?.[2]); return 'A door opens.'; }      // stuck, and this room has nothing to give: so it gives that
    for (let q = 0; q < 3 && here(s) !== s.goal; q++) { const to = beside(s.n, here(s), lead(s)); move(s, to, { v: {}, now: 0, sound() {} }); }
    return 'Your thread leads you three rooms on.';
  },
  stake(s, id) {
    const i = +id.slice(1);
    if (i === s.goal) return 'your thread runs to the centre';
    if (nearer(s, i)) return 'your thread leads you to this room';
    if (keyAt(s, i)) return 'the key here opens its door';
    return walled(s, i) ? 'the walls of this room fall' : lead(s) === undefined ? 'a door opens' : 'your thread leads you three rooms on';
  },
  /** No way to the centre any more, whatever is fetched first? Then the room to win in: where the key lies that cannot be reached, or, if no key helps, the centre itself. */
  shut(s) {
    const P = plan(s), me = here(s); if (me === s.goal || P.left[me * 8 + P.has(me)] >= 0) return null;
    const k = s.keys.filter(([i]) => P.left[i * 8 + (P.past[i] | P.has(i))] >= 0).sort((a, b) => P.past[a[0]] - P.past[b[0]])[0];
    return 'r' + (k ? k[0] : s.goal);
  },
  /** A maze with a door on the way to the centre, and its key behind it: just inside, where everyone can see it. All the rest can be walked, fetched and opened. */
  sealed(rng, { hard }) {
    const n = hard < .2 ? 5 : hard < .68 ? 7 : 9, locks = hard < .4 ? 1 : 2;
    const s = choose(1, () => {
      const s = build(rng, n, locks, .9 - .35 * hard), [i, d] = s.doors[0] || []; if (i === undefined) return null;
      const far = [beside(n, i, d)], seen = new Set([i, ...far]);                 // the rooms behind the door, nearest first
      for (const r of far) for (const e of exits(s, r)) { const j = beside(n, r, e); if (!seen.has(j)) { seen.add(j); far.push(j); } }
      const key = far.slice(1, 7).find(r => r !== s.goal && exits(s, r).length === 1) ?? far.slice(1, 4).find(r => r !== s.goal && r !== far[0]); if (key === undefined) return null;
      s.keys = s.keys.map(k => (k[1] === 0 ? [key, 0] : k)); return s;
    }, () => 0);
    return { s, key: 'r' + s.keys.find(k => k[1] === 0)[0] };
  },
  auto(s) {
    const dir = lead(s);
    return dir === undefined ? null : { type: 'swipe', dir: NAMES[dir], slot: 'r' + here(s) };
  },
};
