// Snake. Real time through tick. The snake is one smooth band drawn under the cells it
// has taken, and its joints are the slots, set in it like stones. How far it has slid
// towards the next cell is s.t / s.iv, so every picture follows from the state alone.
import { M, clamp, lerp, ss, tray, tile, rosette, disc, ring, line, poly, mix, fine, fade } from '../lib.js';

const N = 9, P = 50, C = (1000 - 2 * P) / N;
const KEYS = ['right', 'down', 'left', 'up'], DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const cid = i => 'c' + i % N + 'r' + ((i / N) | 0);
const mid = i => [P + (i % N + .5) * C, P + (((i / N) | 0) + .5) * C];
const go = (i, d) => { const c = i % N + DX[d], r = ((i / N) | 0) + DY[d]; return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c; };
const toward = (a, b) => [0, 1, 2, 3].find(d => go(a, d) === b) ?? 0;
const over = s => s.dead || s.ate >= s.goal;

/* ---------- where everything is ---------- */
const prog = s => (s.warn ? 1 : clamp(s.t / s.iv));
const was = (s, i) => (i + 1 < s.b.length ? s.b[i + 1] : s.end);       // the cell joint i is leaving
function joint(s, i, p) {
  const a = mid(was(s, i)), b = mid(s.b[i]);
  return [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
}
const TAPER = [50, 66, 78];                                            // the band narrows to the tail
function thick(s, i) {
  const k = s.b.length - 1 - i, now = TAPER[Math.min(2, k)], grew = s.b[s.b.length - 1] === s.end;
  return grew ? lerp(TAPER[clamp(k - 1, 0, 2)], now, prog(s)) : now;
}
const taken = (s, p) => { const u = new Set(s.b); if (p < 1) u.add(s.end); return u; };

/* ---------- rules ---------- */
function sow(s, rng) {          // keep fruit on the board
  const want = Math.min(s.many, s.goal - s.ate);
  while (s.f.length < want) {
    const free = [], u = new Set([...s.b, ...s.f, s.end]), h = s.b[0];
    for (let i = 0; i < N * N; i++) {
      if (u.has(i)) continue;
      const c = i % N, r = (i / N) | 0, far = Math.abs(c - h % N) + Math.abs(r - ((h / N) | 0));
      const rim = (c === 0 || c === N - 1) + (r === 0 || r === N - 1);
      if (far > 2 && rim < (s.iv > 170 ? 1 : 2)) free.push(i);
    }
    if (!free.length) for (let i = 0; i < N * N; i++) if (!u.has(i)) free.push(i);
    if (!free.length) return;
    s.f.push(rng.pick(free));
  }
}
function arrive(s, ctx) {       // the head is fully in its cell
  s.t = s.iv;
  const k = s.f.indexOf(s.b[0]);
  if (k < 0) return;
  s.f.splice(k, 1); s.ate++; s.grow += s.meal; ctx.sound('clear'); ctx.v.ate = ctx.now;
  if (!over(s)) sow(s, ctx.rng);
}
const blocked = (s, to) => { const k = s.b.indexOf(to); return to < 0 || (k >= 0 && (k < s.b.length - 1 || s.grow > 0)); };
function advance(s, ctx, left = 0) {   // start towards the next cell
  if (s.q.length) s.d = s.q.shift();
  const to = go(s.b[0], s.d);
  if (blocked(s, to)) {
    if (s.warn) { s.dead = 1; s.warn = 0; s.t = s.iv; ctx.sound('no'); return; }
    s.warn = 1; s.t = 0; ctx.sound('tick'); return;      // one beat to think again
  }
  const tail = s.b[s.b.length - 1]; if (tail !== s.end) ctx.v.e2 = s.end;      // where its tip still points
  s.warn = 0; s.end = tail; s.b.unshift(to);
  if (s.grow) { s.grow--; s.k.push(s.id++); } else s.b.pop();
  s.t = left;
}
function turn(s, d, ctx) {
  const last = s.q.length ? s.q[s.q.length - 1] : s.d;
  ctx.v.tk = ctx.now;
  if (d === last || d === (last + 2) % 4) {
    if (s.go || d !== last) return false;
    s.go = 1; return true;
  }
  if (s.q.length > 1) return false;
  s.q.push(d); s.go = 1; ctx.sound('tick');
  if (s.warn && !blocked(s, go(s.b[0], d))) advance(s, ctx);
  return true;
}

/* ---------- a snake that knows the way ---------- */
// breadth first; a cell under the body opens once the tail has left it
function seek(b, grow, d0, goals) {
  const at = new Map(b.map((c, i) => [c, i])), from = new Map([[b[0], -1]]), n = b.length + grow;
  let edge = [b[0]], k = 1, area = 0;
  while (edge.length) {
    const next = [];
    for (const c of edge) for (let d = 0; d < 4; d++) {
      if (k === 1 && d === (d0 + 2) % 4) continue;
      const to = go(c, d);
      if (to < 0 || from.has(to)) continue;
      const i = at.get(to);
      if (i !== undefined && i + k < n) continue;
      from.set(to, c); area++;
      if (goals.includes(to)) { const path = [to]; while (from.get(path[0]) !== b[0]) path.unshift(from.get(path[0])); return { path, area }; }
      next.push(to);
    }
    edge = next; k++;
  }
  return { path: null, area };
}
function follow(b, grow, path) {
  b = b.slice(); for (const c of path) { b.unshift(c); if (grow) grow--; else b.pop(); }
  return { b, grow };
}
function think(s) {
  const tail = o => seek(o.b, o.grow, toward(o.b[1], o.b[0]), [o.b[o.b.length - 1]]).path;
  const { path } = seek(s.b, s.grow, s.d, s.f);
  if (path) {
    const o = follow(s.b, s.grow, path); o.grow += s.meal;
    if (tail(o)) return toward(s.b[0], path[0]);
  }
  let best = s.d, top = -1;
  for (let d = 0; d < 4; d++) {
    const to = go(s.b[0], d);
    if (d === (s.d + 2) % 4 || blocked(s, to)) continue;
    const o = follow(s.b, s.grow, [to]), t = tail(o);
    const v = seek(o.b, o.grow, d, []).area + (t ? 200 + t.length : 0) + (path && path[0] === to ? .5 : 0);
    if (v > top) { top = v; best = d; }
  }
  return best;
}

/** How many ways it can go for the next k steps. */
const ways = (b, grow, k) => (k ? [0, 1, 2, 3].reduce((n, d) => { const to = go(b[0], d); return blocked({ b, grow }, to) ? n : n + ways([to, ...(grow ? b : b.slice(0, -1))], Math.max(0, grow - 1), k - 1); }, 0) : 1);
/** Find it a way on: a free side to turn to, room behind it, and nearly as many ways from there as a short snake would have. If there is none the tail gives. Says whether it had to. */
function steer(s) {
  s.d = toward(s.b[1], s.b[0]); const len = s.b.length;
  const roomy = () => {
    const d = think(s), to = go(s.b[0], d); if (blocked(s, to)) return false;
    s.d = d; const o = follow(s.b, s.grow, [to]);
    return seek(o.b, o.grow, d, []).area > Math.min(24, s.b.length + 3) && ways(o.b, o.grow, 3) >= .8 * ways(o.b.slice(0, 3), 0, 3);
  };
  while (!roomy() && s.b.length > 3) { s.b.pop(); s.k.pop(); s.grow = 0; s.end = s.b[s.b.length - 1]; }
  return s.b.length < len;
}

function fresh(rng, hard, len) {
  for (;;) {                    // a loose curl with room in front of the head
    const b = [rng.range(3, 5) * N + rng.range(3, 5)]; let d = rng.int(4);
    const face = d, ahead = [1, 2, 3].reduce((l, k) => { l.push(go(l[l.length - 1], face)); return l; }, [b[0]]).slice(1);
    d = (d + 2) % 4;
    for (let i = 1; i < len; i++) {
      if (i > 1 && rng.chance(.42)) d = (d + (rng.chance(.5) ? 1 : 3)) % 4;
      const to = go(b[i - 1], d);
      if (to < 0 || b.includes(to) || ahead.includes(to)) break;
      b.push(to);
    }
    if (b.length < len) continue;
    const iv = Math.round(225 - 100 * hard);
    const s = {
      b, k: b.map((_, i) => i + 1), id: len + 1, d: face, q: [], end: b[len - 1], f: [],
      t: iv, iv, go: 0, warn: 0, dead: 0, grow: 0, ate: 0, goal: Math.round(2 + 7 * hard + (hard > .8 ? 1 : 0)),
      meal: hard < .4 ? 1 : hard < .8 ? 2 : 3, many: hard < .6 ? 2 : 1,
    };
    sow(s, rng); return s;
  }
}

/* ---------- drawing ---------- */
const ground = (i, pal) => ((i % N + ((i / N) | 0)) & 1 ? pal.cell2 : pal.cell);
function skin(s, pal) {          // the snake's own stone, and the stones set in it
  const gem = pal.tint === M.malachite ? M.lapis : pal.tint === M.turquoise ? M.rose : M.turquoise;
  return s.dead ? [mix(pal.me, pal.bg, .5), mix(gem, pal.bg, .5)] : [pal.me, gem];
}
const FRUIT = pal => (pal.foe === M.carnelian ? M.carnelian : pal.dark ? M.lapis : M.malachite);
function fruit(g, pal, bg) {     // slot-local: a pomegranate; outside its round body the ground shows
  const c = FRUIT(pal), rim = c === M.carnelian ? pal.foeRim : mix(M.shell, M.bitumen, .15), dark = mix(c, M.bitumen, .45);
  g.fillStyle = bg; g.beginPath(); g.rect(-4, -4, 1008, 1008); g.arc(500, 540, 395, 0, 7); g.fill('evenodd');
  poly(g, [[330, 250], [300, 60], [420, 140], [500, 40], [580, 140], [700, 60], [670, 250]], c);
  ring(g, 500, 540, 372, 46, rim);
  fade(g, .55, () => disc(g, 500, 540, 350, c));
  if (fine(g, 1000, 16)) rosette(g, 500, 545, 285, pal.accent, dark);
}
/** From one joint to the next, round the corner of a cell, growing from width w0 to w1. */
function link(g, a, k, b, w0, w1, c) {
  if (Math.abs(w0 - w1) < 1) return line(g, [a, k, b], w0, c);
  const la = Math.hypot(k[0] - a[0], k[1] - a[1]), l = la + Math.hypot(b[0] - k[0], b[1] - k[1]) || 1, n = 6;
  const at = q => (q * l < la ? [lerp(a[0], k[0], q * l / la), lerp(a[1], k[1], q * l / la)] : [lerp(k[0], b[0], (q * l - la) / (l - la || 1)), lerp(k[1], b[1], (q * l - la) / (l - la || 1))]);
  for (let i = 0; i < n; i++) line(g, [at(i / n), at((i + 1) / n)], lerp(w0, w1, (i + 1) / n), c);
}
function headShape(g, L, W) {    // pointing right, centred on its cell
  g.beginPath(); g.moveTo(-L * .9, -W * .8);
  g.bezierCurveTo(-L * .2, -W * 1.25, L * .5, -W * 1.02, L * .86, -W * .5);
  g.quadraticCurveTo(L * 1.12, 0, L * .86, W * .5);
  g.bezierCurveTo(L * .5, W * 1.02, -L * .2, W * 1.25, -L * .9, W * .8);
  g.closePath();
}
function heading(s, p) {         // the head swings into a turn
  const now = s.d, old = s.b.length > 2 ? toward(s.b[2], s.b[1]) : now;
  let a = ((now - old + 5) % 4) - 1;
  if (a > 1) a = 0;
  return (now - a * (1 - ss(0, .5, p))) * Math.PI / 2;
}

/* ---------- in the round: an armoured serpent on a smooth line through its cells ---------- */
const HEAD = 106, SEAT = 44, BACK = -.1, FLOOR = 7.5, TALL = .45;      // size of the head, of the board on its crown and how far back that lies; the floor; height of the body for its width
/** The line it lies on. at(u): where it is u behind the head's middle, [x, y, angle]; end: where the last joint is. */
function spine(s, v, now) {
  const c = v.spine ||= {}; if (c.now === now && c.t === s.t && c.b === s.b[0] && c.n === s.b.length) return c;
  const p = prog(s), L = s.b.length, last = s.b[L - 1], grew = last === s.end, Q = [joint(s, 0, p)], add = q => { const o = Q[Q.length - 1]; if (Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]) > .01) Q.push(q); };
  for (let i = 1; i < L; i++) add(mid(s.b[i])); add(mid(s.end));
  const beside = v.e2 !== undefined && v.e2 !== s.b[L - 2] && [0, 1, 2, 3].some(d => go(s.end, d) === v.e2), a = Q[Q.length - 2] || Q[0], b = Q[Q.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; add(beside ? mid(v.e2) : [b[0] + (b[0] - a[0]) / l * C, b[1] + (b[1] - a[1]) / l * C]);
  const U = [0], I = [[0, 0]]; for (let i = 1; i < Q.length; i++) { const q = Q[i - 1], r = Q[i], d = Math.hypot(r[0] - q[0], r[1] - q[1]); U.push(U[i - 1] + d); I.push([I[i - 1][0] + d * (q[0] + r[0]) / 2, I[i - 1][1] + d * (q[1] + r[1]) / 2]); }
  const end = U[U.length - 1], sum = (u, k) => { let i = 1; while (i < U.length - 1 && u > U[i]) i++; const d = U[i] - U[i - 1], t = u - U[i - 1], q = Q[i - 1][k]; return I[i - 1][k] + q * t + (Q[i][k] - q) / d * t * t / 2; }, on = (u, k) => { let i = 1; while (i < U.length - 1 && u > U[i]) i++; return lerp(Q[i - 1][k], Q[i][k], clamp((u - U[i - 1]) / (U[i] - U[i - 1]))); };
  c.at = u => { u = clamp(u, 2, end - 2); const h = Math.min(u, end - u, C * .46); return [(sum(u + h, 0) - sum(u - h, 0)) / 2 / h, (sum(u + h, 1) - sum(u - h, 1)) / 2 / h, Math.atan2(on(u - h, 1) - on(u + h, 1), on(u - h, 0) - on(u + h, 0))]; };
  c.end = grew ? (L - 2 + p) * C : (L - 1) * C; c.now = now; c.t = s.t; c.b = s.b[0]; c.n = L; return c;
}
function wide(s, v, now, u) {      // how thick it is there, with what it has just swallowed
  const i = u / C, k = Math.floor(i), n = s.b.length - 1, lump = v.ate ? (now - v.ate) / s.iv : -9;
  return lerp(thick(s, Math.min(k, n)), thick(s, Math.min(k + 1, n)), i - k) * (.92 + .22 * Math.max(0, 1 - Math.abs(i - lump) * .9) * (lump < n ? 1 : 0));
}
function serpent(g, s, pal, v, now) {
  const [me] = skin(s, pal), S = spine(s, v, now), rim = s.dead ? mix(M.gold, pal.bg, .6) : M.gold;
  for (let u = C * .26; u < S.end;) { const w = wide(s, v, now, u), [x, y, a] = S.at(u); g.solid('serpent plate', { x, y, s: w, z: FLOOR, turn: -a, color: me, rim }); u += w * .335; }
  const [x, y, a] = S.at(S.end + 14); g.solid('serpent tail', { x, y, s: wide(s, v, now, S.end) * .98, z: FLOOR, turn: -a, color: me, rim });
}

export default {
  id: 'snake', name: 'Snake', age: 'San Diego, 1976',
  rule: 'Swipe, or tap to one side of the head, to turn. Eat a fruit for every mark in the frame, and keep off the wall and yourself.',
  boonRule: 'Win inside a fruit and it counts twice, inside an empty cell and a fruit ripens there, inside the snake and its tail is cut off there.',
  keys: ['left', 'right', 'up', 'down'], drag: true, noTween: true,

  init: (rng, { hard }) => fresh(rng, hard, 4 + Math.round(hard * 3)),
  near(rng, { hard }) {
    const s = fresh(rng, hard, 7 + Math.round(hard * 5));
    s.ate = s.goal - 1; s.f = []; sow(s, rng);
    return { s, home: cid(s.f[0]) };
  },

  live: (s, v, now) => now - (v.tk ?? -1e9) < 90 || now - (v.ate ?? -1e9) < s.iv * s.b.length,
  /** Joints ride on its back, the head goes before. */
  slot3(THREE, k, m, s, v, now) {
    if (k.n === undefined) return null;
    const S = spine(s, v, now), up = v.lift3?.get(k.id)?.x || 0;
    if (!k.n) { const a = heading(s, prog(s)), [x, y] = joint(s, 0, prog(s)), q = SEAT / 1000; return new THREE.Matrix4().set(q, 0, 0, (x + Math.cos(a) * BACK * HEAD) / 1000 - .5, 0, q, 0, .5 - (y + Math.sin(a) * BACK * HEAD) / 1000, 0, 0, q, (FLOOR + .335 * HEAD) / 1000 + up * q, 0, 0, 0, 1); }
    const u = Math.min(k.n * C, S.end), w = wide(s, v, now, u), q = w * .64 / 1000, [x, y] = S.at(u);
    return new THREE.Matrix4().set(q, 0, 0, x / 1000 - .5, 0, q, 0, .5 - y / 1000, 0, 0, q, (FLOOR + TALL * w - 5) / 1000 + up * q, 0, 0, 0, 1);
  },
  slots(s, pal) {
    const [me, gem] = skin(s, pal), p = prog(s), u = taken(s, p), out = [];
    for (let i = 0; i < N * N; i++) {
      if (u.has(i)) continue;
      const x = P + (i % N) * C + 2, y = P + ((i / N) | 0) * C + 2, f = s.f.includes(i);
      out.push({ id: cid(i), x, y, s: C - 4, tint: f ? FRUIT(pal) : ground(i, pal), label: f ? 'a fruit' : 'an empty cell', i, f });
    }
    for (let i = s.b.length - 1; i >= 0; i--) {
      const [x, y] = joint(s, i, p), w = i ? thick(s, i) * .72 : 60;
      out.push({
        id: 's' + s.k[i], x: x - w / 2, y: y - w / 2, s: w, n: i,
        tint: i && s.k[i] & 1 ? gem : me,
        label: i ? i === s.b.length - 1 ? 'the tail of the snake' : 'the body of the snake' : 'the head of the snake',
      });
    }
    return out;
  },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal);
    const n = s.goal, gap = Math.min(40, 700 / n);            // one mark in the frame for every fruit
    if (fine(g, 20, 3)) for (let i = 0; i < n; i++) {
      const x = 500 + (i - (n - 1) / 2) * gap;
      if (i < s.ate) disc(g, x, 31, 11, pal.accent); else { disc(g, x, 31, 11, mix(pal.bg, M.shell, .3)); disc(g, x, 31, 6.5, pal.bg); }
    }
    const p = prog(s), L = s.b.length;
    for (const i of taken(s, p)) {
      const [x, y] = mid(i), h = C / 2 - 2, f = s.f.includes(i);
      tile(g, x - h, y - h, 2 * h, 2 * h, ground(i, pal), i);
      if (f) { g.save(); g.translate(x - h, y - h); g.scale(2 * h / 1000, 2 * h / 1000); g.px *= 2 * h / 1000; disc(g, 500, 540, 390, FRUIT(pal)); fruit(g, pal, ground(i, pal)); g.restore(); g.px /= 2 * h / 1000; }
    }
    const [me] = skin(s, pal), head = joint(s, 0, p), a = heading(s, p);
    const lump = v.ate ? (now - v.ate) / s.iv : -9, fat = i => thick(s, i) + 10 * Math.max(0, 1 - Math.abs(i - lump));
    for (const [w, c] of [[11, pal.meRim], [0, me]]) {
      for (let i = L - 2; i >= 0; i--) link(g, joint(s, i + 1, p), mid(s.b[i + 1]), joint(s, i, p), fat(i + 1) + w, (i ? fat(i) : 78) + w, c);
      g.save(); g.translate(...head); g.rotate(a); headShape(g, 45 + w / 2, 41 + w / 2); g.fillStyle = c; g.fill(); g.restore();
    }
  },
  base3(g, s, pal, v, now) {
    const n = s.goal, gap = Math.min(40, 700 / n), p = prog(s);
    g.fillStyle = mix(pal.bg, M.bitumen, .4); g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at();
    g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    for (let i = 0; i < n; i++) g.solid('b stud', { x: 500 + (i - (n - 1) / 2) * gap, y: 26, s: 19, z: 22, color: i < s.ate ? pal.accent : M.bitumen, rim: i < s.ate ? pal.accent : M.shell, glow: i < s.ate ? .7 : 0 });
    for (const i of taken(s, p)) { const [x, y] = mid(i); g.solid('b slab', { x, y, s: C - 4, z: 0, color: ground(i, pal) }); }
    serpent(g, s, pal, v, now);
  },
  cell(g, s, slot, pal, v, now) {
    if (g.carve) {
      if (slot.i !== undefined) { g.solid('b slab', { z: 0, color: ground(slot.i, pal) }); g.top = 80; return; }
      if (slot.n) { g.solid('serpent seat', { z: 0, color: slot.tint, rim: s.dead ? mix(M.gold, pal.bg, .6) : M.gold }); g.top = 251; return; }
      const [me, gem] = skin(s, pal), a = heading(s, prog(s)), k = 1000 / SEAT, x = 500 - Math.cos(a) * BACK * HEAD * k, y = 500 - Math.sin(a) * BACK * HEAD * k, o = { x, y, s: HEAD * k, z: -.335 * HEAD * k, turn: -a, tilt: s.dead ? .3 : 0, color: me, rim: s.dead ? mix(M.gold, pal.bg, .6) : M.gold };
      g.solid('serpent head', o); g.solid('serpent eyes', { ...o, color: s.dead ? mix(gem, pal.bg, .7) : gem, glow: s.dead ? 0 : .25 }); g.solid('serpent seat', { z: -40, color: gem, rim: o.rim }); g.top = 211;
      if (!s.dead) { const lick = this.live(s, v, now) ? .5 + .5 * Math.sin(now / 95) : 1, q = HEAD * k * (.56 + .13 * lick); g.solid('serpent tongue', { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q, s: HEAD * k, z: -.25 * HEAD * k, turn: -a, color: pal.foe }); }
      return;
    }
    if (slot.i !== undefined) tile(g, 0, 0, 1000, 1000, slot.tint, slot.i);
    else { g.fillStyle = slot.tint; g.beginPath(); g.roundRect(0, 0, 1000, 1000, 160); g.fill(); }
  },
  face(g, s, slot, pal, v, now) {
    if (g.carve) { if (slot.f) { g.solid('pomegranate', { y: 560, s: 640, tilt: .36, color: FRUIT(pal), rim: pal.accent, glow: .12 }); g.top = 640; } return; }
    if (slot.f) return fruit(g, pal, ground(slot.i, pal));
    if (slot.i !== undefined) return fade(g, .5, () => { g.fillStyle = slot.tint; g.fillRect(30, 30, 940, 940); });
    const p = prog(s), k = 1000 / slot.s;
    if (slot.n) {
      const set = s.k[slot.n] & 1;
      fade(g, .62, () => { g.fillStyle = slot.tint; g.beginPath(); g.roundRect(0, 0, 1000, 1000, 160); g.fill(); });
      if (!fine(g, 1000, 12)) return;
      poly(g, [[500, 130], [870, 500], [500, 870], [130, 500]], set ? pal.meRim : s.dead ? mix(pal.foe, pal.bg, .4) : pal.foe);
      if (fine(g, 1000, 28)) poly(g, [[500, 330], [670, 500], [500, 670], [330, 500]], slot.tint);
      return;
    }
    g.save(); g.translate(500, 500); g.scale(k, k); g.rotate(heading(s, p)); g.px *= k;   // board units from here
    const [me, gem] = skin(s, pal), lick = this.live(s, v, now) ? .5 + .5 * Math.sin(now / 95) : 1;
    if (fine(g, 40, 7) && !s.dead) {
      const x = 48 + 20 * lick, c = mix(pal.foe, M.bitumen, pal.dark ? 0 : .1);
      line(g, [[40, 0], [x, 0]], 6, c); line(g, [[x + 12, -9], [x, 0], [x + 12, 9]], 5, c);
    }
    fade(g, .86, () => { headShape(g, 45, 41); g.fillStyle = me; g.fill(); });
    if (fine(g, 40, 3)) for (const q of [-1, 1]) {
      if (s.dead) { line(g, [[4, q * 21 - 7], [18, q * 21 + 7]], 6, pal.meRim); line(g, [[18, q * 21 - 7], [4, q * 21 + 7]], 6, pal.meRim); continue; }
      disc(g, 11, q * 21, 11.5, pal.meRim);
      if (fine(g, 40, 14)) { disc(g, 13, q * 21, 6.5, gem); g.fillStyle = M.bitumen; g.fillRect(12, q * 21 - 6, 3.4, 12); disc(g, 37, q * 8, 2.6, pal.meRim); }
    }
    if (fine(g, 40, 14)) poly(g, [[-34, 0], [-20, -12], [-4, 0], [-20, 12]], s.dead ? pal.meRim : pal.foe);
    g.restore(); g.px /= k;
  },
  over(g, s, pal, v) {
    if (s.go || over(s) || g.px < .45) return;               // it waits: the ways it can turn
    const [x, y] = mid(s.b[0]); g.at?.(9, 9); g.glow = .5;
    for (let d = 0; d < 4; d++) {
      if (d === (s.d + 2) % 4 || blocked(s, go(s.b[0], d))) continue;
      g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2);
      const q = d === s.d ? 104 : 78;
      for (const [w, c] of g.carve ? [[11, M.gold]] : [[17, pal.bg], [9, M.shell]]) line(g, [[q - 9, -17], [q + 9, 0], [q - 9, 17]], w, c);
      g.restore();
    }
  },

  act(s, a, ctx) {
    if (over(s)) return false;
    const v = ctx.v;
    if (a.type === 'key') {
      const d = KEYS.indexOf(a.key);
      if (d < 0) return false;
      if (!a.step) return turn(s, d, ctx);
      if (s.t < s.iv && !s.warn) arrive(s, ctx);           // one whole cell at once: how it plays itself
      if (!over(s)) { s.q = []; if (d !== (s.d + 2) % 4) s.d = d; advance(s, ctx); if (!s.warn && !s.dead) arrive(s, ctx); }
      return true;
    }
    if (a.type === 'swipe') return turn(s, KEYS.indexOf(a.dir), ctx);
    if (a.type === 'drag') {        // one long stroke can turn many times
      if (a.phase !== 'move' || !v.g) { v.g = a.phase === 'end' ? null : [a.phase === 'start' ? a.x0 : a.x, a.phase === 'start' ? a.y0 : a.y]; return false; }
      const dx = a.x - v.g[0], dy = a.y - v.g[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 44) return false;
      v.g = [a.x, a.y];
      return turn(s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, ctx);
    }
    if (a.type !== 'tap' || a.x == null) return false;
    const [hx, hy] = mid(s.b[0]), dx = a.x - hx, dy = a.y - hy, last = s.q.length ? s.q[s.q.length - 1] : s.d;
    const side = last & 1 ? dx : dy, ahead = last & 1 ? dy * DY[last] : dx * DX[last];
    if (Math.abs(side) < C / 2 && ahead > 0) return turn(s, last, ctx);
    return turn(s, last & 1 ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, ctx);
  },
  tick(s, dt, ctx) {
    const v = ctx.v;
    if (v.tk && ctx.now - v.tk > 600) s.go = 0;            // you have been away: it waits for you
    if (!s.go || over(s)) return false;
    v.tk = ctx.now; s.t += dt;
    if (s.t < (s.warn ? Math.max(s.iv, 330) : s.iv)) return false;
    const left = Math.min(s.t - s.iv, 40);
    arrive(s, ctx);
    if (!over(s)) advance(s, ctx, s.warn ? 0 : left);
    return true;
  },
  status: s => (s.ate >= s.goal ? 'won' : s.dead ? 'lost' : null),

  boon(s, id, ctx) {
    s.warn = 0; s.go = 0;
    if (id[0] === 's') {
      const i = Math.max(1, s.k.indexOf(+id.slice(1))), cut = s.b.slice(i + 1), all = new Set([...s.b, ...s.f]);
      s.b.length = Math.min(s.b.length, i + 1); s.k.length = s.b.length; s.grow = 0;
      let at = cut[0];
      if (at === undefined) at = [s.end, ...[0, 1, 2, 3].map(d => go(s.b[i], d)), ...Array(N * N).keys()].find(c => c >= 0 && !all.has(c));
      s.end = s.b[s.b.length - 1]; s.t = s.iv;
      if (at !== undefined && !s.f.includes(at)) s.f.push(at);
      return cut.length ? 'The tail is cut off and leaves a fruit.' : 'The tail drops a fruit.';
    }
    const [c, r] = id.slice(1).split('r').map(Number), i = r * N + c, k = s.f.indexOf(i);
    if (k < 0) { if (!s.b.includes(i)) s.f.push(i); return 'A fruit ripens in the cell.'; }
    s.f.splice(k, 1); s.ate += 2;
    if (!over(s)) sow(s, ctx.rng);
    return 'The fruit is eaten and counts twice.';
  },
  /** What it ran into: its own body, or against the wall its own nose. */
  wound: s => 's' + s.k[Math.max(0, s.b.indexOf(go(s.b[0], s.d)))],
  revive(s, id, ctx) {
    const at = this.wound(s), wall = at === 's' + s.k[0], ran = s.d; let say = id !== at ? this.boon(s, id, ctx) : wall ? '' : (this.boon(s, id, ctx), 'The snake was never that long. Its tail leaves a fruit.');
    s.dead = s.warn = s.go = 0; s.q = []; s.t = s.iv; if (s.ate >= s.goal) { s.ate = s.goal - 1; sow(s, ctx.rng); say = 'The fruit is eaten.'; }      // the last one you eat yourself
    const cut = steer(s), away = s.d !== ran;
    if (!say) return cut ? 'The snake turned away in time, and left the end of its tail behind.' : 'The snake turned away in time.';
    return id === at || !away && !cut ? say : say.slice(0, -1) + (cut ? ', and the snake gets away with a shorter tail.' : ', and the snake turned away in time.');
  },
  stake(s, id) {
    if (id[0] === 's') return s.k.indexOf(+id.slice(1)) >= s.b.length - 1 ? 'the tail drops a fruit' : 'the tail is cut off here and leaves a fruit';
    const [c, r] = id.slice(1).split('r').map(Number);
    return s.f.includes(r * N + c) ? 'this fruit is eaten and counts twice' : 'a fruit ripens in this cell';
  },
  auto(s) {
    if (over(s)) return null;
    const key = KEYS[think(s)];
    return { type: 'key', key, dir: key, step: 1 };
  },
};
