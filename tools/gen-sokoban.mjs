// node tools/gen-sokoban.mjs <seed> <seconds>  Invents small Sokoban rooms and prints the good ones as JSON lines.
// Method: carve a random room, choose rosettes, then pull the boxes away from them in every possible way
// (breadth first over the whole state space). The states that take the most pushes to undo are candidates.
import { Rng } from '../site/js/lib.js';
const rng = new Rng(+process.argv[2] || 1), until = Date.now() + 1000 * (+process.argv[3] || 20);

function room(n, density) {
  const N = n * n, w = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const c = i % n, r = (i / n) | 0; if (!c || !r || c === n - 1 || r === n - 1) w[i] = 1; }
  const inner = (n - 2) ** 2; let left = Math.round(inner * density), guard = 0;
  while (left > 0 && guard++ < 60) {
    const c = 1 + rng.int(n - 2), r = 1 + rng.int(n - 2);
    const sh = rng.pick([[[0, 0]], [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]]]);
    for (const [x, y] of sh) { const C = c + x, R = r + y; if (C < n - 1 && R < n - 1 && !w[R * n + C]) { w[R * n + C] = 1; left--; } }
  }
  // keep the largest connected part
  const seen = new Uint8Array(N); let best = [];
  for (let i = 0; i < N; i++) if (!w[i] && !seen[i]) {
    const q = [i]; seen[i] = 1;
    for (let k = 0; k < q.length; k++) for (const d of [1, -1, n, -n]) { const j = q[k] + d; if (!w[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
    if (q.length > best.length) best = q;
  }
  w.fill(1); for (const i of best) w[i] = 0;
  return { w, floor: best };
}

function explore(w, n, goals, cap) {
  const N = n * n, D = [1, n, -1, -n], K = goals.length;
  const mark = new Int32Array(N); let stamp = 0; const q = new Int32Array(N);
  const flood = (p, b) => { // returns the smallest reachable cell; mark == stamp for reachable
    stamp++; for (const x of b) mark[x] = -stamp; let lo = p, h = 0, t = 1; q[0] = p; mark[p] = stamp;
    while (h < t) { const c = q[h++]; if (c < lo) lo = c; for (let d = 0; d < 4; d++) { const j = c + D[d]; if (!w[j] && mark[j] !== stamp && mark[j] !== -stamp) { mark[j] = stamp; q[t++] = j; } } }
    return lo;
  };
  const key = (b, p) => { let k = p; for (const x of b) k = k * 64 + x; return k; };
  const depth = new Map(), order = [];
  const add = (b, p, d) => { const lo = flood(p, b), k = key(b, lo); if (!depth.has(k)) { depth.set(k, d); order.push([b, lo, d]); } };
  const g = goals.slice().sort((a, b) => a - b);
  for (let i = 0; i < N; i++) if (!w[i] && !g.includes(i)) add(g, i, 0);
  for (let i = 0; i < order.length && order.length < cap; i++) {
    const [b, p, d] = order[i];
    for (let k = 0; k < K; k++) for (let e = 0; e < 4; e++) {
      flood(p, b);
      const x = b[k], p1 = x + D[e], p2 = p1 + D[e];
      if (mark[p1] !== stamp || w[p2] || b.includes(p2)) continue;
      const nb = b.slice(); nb[k] = p1; nb.sort((a, c) => a - c); add(nb, p2, d + 1);
    }
  }
  return { depth, order, flood, key, mark, st: () => stamp, D };
}

function trace(E, w, b, p, d, goals) {   // forward, always one push closer; prefer to go on with the same box
  let bs = b.slice(), last = -1, ld = -1, lines = 0, changes = 0, wrong = 0; const used = new Set([p, ...b]), moved = new Set(), who = b.map((_, i) => i);
  const gd = x => Math.min(...goals.map(g => Math.abs((g % n0) - (x % n0)) + Math.abs(((g / n0) | 0) - ((x / n0) | 0)))), n0 = E.D[1];
  const cur = b.slice();
  for (; d > 0; d--) {
    const opts = [];
    for (let k = 0; k < cur.length; k++) for (let e = 0; e < 4; e++) {
      const s = cur.slice().sort((x, y) => x - y); E.flood(p, s); const st = E.st();
      const x = cur[k], from = x - E.D[e], to = x + E.D[e];
      if (E.mark[from] !== st || w[to] || cur.includes(to)) continue;
      const nb = cur.slice(); nb[k] = to; const ns = nb.slice().sort((x, y) => x - y), lo = E.flood(x, ns);
      if (E.depth.get(E.key(ns, lo)) === d - 1) opts.push([k, e, x, to]);
    }
    if (!opts.length) return null;
    const o = opts.find(o => o[0] === last && o[1] === ld) || opts.find(o => o[0] === last) || opts[0];
    if (o[0] !== last) changes++; if (o[0] !== last || o[1] !== ld) lines++;
    if (gd(o[3]) > gd(o[2])) wrong++;
    last = o[0]; ld = o[1]; cur[o[0]] = o[3]; p = o[2]; used.add(p).add(o[3]).add(o[2] - E.D[o[1]]); moved.add(o[0]);
  }
  return { lines, changes, wrong, used: used.size, moved: moved.size };
}

let made = 0;
while (Date.now() < until) {
  const n = rng.pick([6, 6, 7, 7, 7, 8]), K = n === 6 ? rng.pick([1, 2, 2, 3]) : rng.pick([1, 2, 2, 3, 3, 3]);
  const { w, floor } = room(n, .18 + .3 * rng.f());
  if (floor.length < 7 + 2 * K || floor.length > 13 + 5 * K) continue;
  // the room must fill its frame
  let c0 = 9, c1 = 0, r0 = 9, r1 = 0; for (const i of floor) { const c = i % n, r = (i / n) | 0; c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
  if (c0 > 1 || r0 > 1 || c1 < n - 2 || r1 < n - 2) continue;
  let goals;
  if (K > 1 && rng.chance(.6)) { // rosettes side by side
    goals = [rng.pick(floor)]; for (let g = 0; g < 30 && goals.length < K; g++) { const j = rng.pick(goals) + rng.pick([1, -1, n, -n]); if (!w[j] && !goals.includes(j)) goals.push(j); }
    if (goals.length < K) continue;
  } else goals = rng.shuffle(floor.slice()).slice(0, K);
  const E = explore(w, n, goals, 26000);
  if (E.order.length >= 26000) continue;
  const top = E.order[E.order.length - 1][2]; if (top < (rng.chance(.7) ? 9 : 4)) continue;
  const pool = E.order.filter(o => o[2] >= Math.max(4, top * .55) && !o[0].some(x => goals.includes(x)));
  let best = null; const deep = rng.chance(.6);
  for (let t = 0; t < 40 && pool.length; t++) {
    const [b, lo, d] = pool[deep || rng.chance(.4) ? pool.length - 1 - rng.int(Math.min(12, pool.length)) : rng.int(pool.length)];
    const T = trace(E, w, b, lo, d, goals); if (!T || T.moved < K) continue;
    if (T.used < floor.length * .62) continue;
    if (K === 1 ? T.lines < 3 : T.changes < K + (d > 11 ? 1 : 0) || T.lines < 2 * K) continue;
    const diff = d * .55 + T.lines * 1.1 + (T.changes - 1) * 2.2 + T.wrong * 1.2;
    const quality = (T.lines * 1.2 + T.changes * 2 + T.wrong * 1.5) / (d + (deep ? 14 : 6)) + (T.used / floor.length) * .6 + rng.f() * .15;
    if (!best || quality > best.quality) best = { b, lo, d, ...T, diff, quality };
  }
  if (!best || best.quality < (deep ? .9 : 1.15)) continue;
  E.flood(best.lo, best.b); const st = E.st(), here = floor.filter(i => E.mark[i] === st), me = rng.pick(here);
  let str = ''; for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) { const i = r * n + c, G = goals.includes(i); str += w[i] ? '#' : best.b.includes(i) ? (G ? '*' : '$') : i === me ? (G ? '+' : '@') : G ? '.' : '-'; }
  console.log(JSON.stringify({ l: str, n, k: K, p: best.d, lines: best.lines, ch: best.changes, wrong: best.wrong, diff: +best.diff.toFixed(1), q: +best.quality.toFixed(2), states: E.order.length, fl: floor.length }));
  made++;
}
console.error('made', made);
