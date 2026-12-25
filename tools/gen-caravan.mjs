// node tools/gen-caravan.mjs find <seed> <seconds> <file>     invents yards for the caravan and adds the good ones to the file, a line of JSON each
// node tools/gen-caravan.mjs pick <file ...>                  chooses about 150 of them, evenly from the easiest to the hardest, and prints the list for site/js/games/caravan.js
// Method: park carts at random, walk through every position that can be reached from there, and ask each of them how far it is from the gate.
// Then take away carts for as long as that makes no difference. What is left is a yard in which every cart counts.
import fs from 'node:fs'; import { Rng } from '../site/js/lib.js'; import { search, pack, open } from '../site/js/games/caravan.js';
const [what, ...args] = process.argv.slice(2), MOST = 3500;

/** For every position: the number of rolls until the golden wagon is out of the gate. */
function far(s) {
  const g = search(s, { all: true, most: 24000 }); if (!g || g.full) return null; const { codes, count, mul, many, step, foot, len, K, board, P, read } = g, at = new Map(); for (let i = 0; i < count; i++) at.set(codes[i], i);
  const d = new Int16Array(count).fill(-1), q = []; for (let i = 0; i < count; i++) if (g.out(codes[i])) { d[i] = 1; q.push(i); } if (!q.length) return null;
  const near = i => { const code = codes[i], l = []; g.out(code); const p = P.slice(); for (let j = 0; j < K; j++) { const c = foot[j] + p[j] * step[j]; for (let t = p[j] - 1, x = c - step[j]; t >= 0 && !board[x]; t--, x -= step[j]) l.push(at.get(code - (p[j] - t) * mul[j])); for (let t = p[j] + 1, x = c + len[j] * step[j]; t < many[j] && !board[x]; t++, x += step[j]) l.push(at.get(code + (t - p[j]) * mul[j])); } return l; };
  for (let h = 0; h < q.length; h++) for (const x of near(q[h])) if (d[x] < 0) { d[x] = d[q[h]] + 1; q.push(x); } return { d, near, codes, count, read: c => [...read(c)] };
}
const least = s => { const g = search(s, { most: 24000 }); return g ? g.path.length : 0; };
/** Somebody who thinks of nothing, but does not roll the same cart twice running, and sees when the way is clear: rolls until out, the middle one of many tries. */
function stumble(s, F, rng) {
  const runs = []; for (let t = 0; t < 41; t++) { let i = 0, k = 1, last = -1; for (; F.d[i] > 1 && k < 4000; k++) { const l = F.near(i), a = F.read(F.codes[i]); for (;;) { const x = rng.pick(l), b = F.read(F.codes[x]), j = b.findIndex((v, m) => v !== a[m]); if (j === last && l.length > 6) continue; last = j; i = x; break; } } runs.push(k); } return runs.sort((a, b) => a - b)[20];
}
function park(rng, n) {
  const N = n * n, row = rng.int(n), b = new Uint8Array(N), s = { n, a: [[0, row, 2]], p: [rng.int(n === 5 ? 2 : 3)], w: [] }; b[row * n + s.p[0]] = b[row * n + s.p[0] + 1] = 1;
  if (rng.chance(.4)) { const x = rng.int(N); if (!b[x] && ((x / n) | 0) !== row) { b[x] = 1; s.w.push(x); if (n === 6 && rng.chance(.3)) { const y = rng.int(N); if (!b[y] && ((y / n) | 0) !== row) { b[y] = 1; s.w.push(y); } } } }
  const want = n === 5 ? rng.range(4, 8) : rng.chance(.3) ? rng.range(7, 10) : rng.range(9, 12); for (let t = 0; t < 120 && s.a.length <= want; t++) {
    const up = rng.chance(.55) ? 1 : 0, len = rng.chance(.34) ? 3 : 2, q = rng.int(n), p = rng.int(n - len + 1); if (!up && q === row) continue; const c = Array.from({ length: len }, (_, k) => (up ? (p + k) * n + q : q * n + p + k)); if (c.some(x => b[x])) continue; for (const x of c) b[x] = 1; s.a.push([up, q, len]); s.p.push(p);
  }
  return s;
}
const without = (s, i) => ({ ...s, a: s.a.filter((_, j) => j !== i), p: s.p.filter((_, j) => j !== i) });

if (what === 'find') {
  const rng = new Rng(+args[0] || 1), until = Date.now() + 1000 * (+args[1] || 20), out = args[2], seen = new Set(), tally = {}; let n = 0;
  while (Date.now() < until) {
    const small = rng.chance(.12), s = park(rng, small ? 5 : 6), F = far(s); if (!F) continue; let top = 0; for (const x of F.d) top = Math.max(top, x); if (top < 4) continue;
    for (const k of new Set([top, top - rng.int(3), top - 2 - rng.int(5), rng.range(4, 7)])) {
      if (k < 4 || k > top || k > 21) continue; const l = []; for (let i = 0; i < F.count; i++) if (F.d[i] === k) l.push(i); if (!l.length) continue;
      let y = { ...s, p: F.read(F.codes[rng.pick(l)]) }; for (let i = y.a.length - 1; i > 0; i--) { const z = without(y, i); if (least(z) === k) y = z; } for (const x of y.w.slice()) { const z = { ...y, w: y.w.filter(v => v !== x) }; if (least(z) === k) y = z; }
      if (y.a.length < 4 || least(y) !== k) continue; const idle = y.a.some((_, i) => i && least(without(y, i)) >= k); if (idle) continue; y.k = k; const id = pack(y); if (seen.has(id)) continue; seen.add(id);
      const G = far(y); if (!G || G.count > MOST) continue; const w = stumble(y, G, rng), P = search(y).path, moved = new Set(P.map(x => x[0])).size, back = P.filter((x, i) => i < P.length - 1 && x[0] === 0).length;
      fs.appendFileSync(out, JSON.stringify({ id, k, n: y.n, carts: y.a.length, wells: y.w.length, count: G.count, w, moved, back }) + '\n'); n++; tally[k] = (tally[k] || 0) + 1;
    }
  }
  console.log(n, JSON.stringify(tally));
}

if (what === 'pick') {
  const all = new Map(); for (const f of args) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l) { const o = JSON.parse(l); all.set(o.id, o); }
  const pool = [...all.values()], got = []; let used = new Map();
  /** How alike two yards are, 0 to 1: carts that stand in the same place, the right way up or upside down. */
  const cells = o => { const y = open(o.id), f = up => new Set([...y.a.map(([u, q, len], i) => (u ? `${u}${q}${len}${up ? y.p[i] : y.n - len - y.p[i]}` : `${u}${up ? q : y.n - 1 - q}${len}${y.p[i]}`)), ...y.w.map(x => 'w' + (up ? x : (y.n - 1 - ((x / y.n) | 0)) * y.n + x % y.n))]); return o.c ||= [f(true), f(false)]; };
  const alike = (a, b) => { if (a.n !== b.n) return 0; const [x] = cells(a); return Math.max(...cells(b).map(y => [...x].filter(v => y.has(v)).length / Math.min(x.size, y.size))); };
  for (let k = 19; k >= 5; k--) {
    const l = pool.filter(o => o.k === k && o.carts > 4), want = k > 15 ? 8 : 11, sorted = l.map(o => o.w).sort((a, b) => a - b), place = o => sorted.indexOf(o.w) / sorted.length;
    // short yards: not the ones one stumbles about in for ages; long ones: the ones that cannot be stumbled through. Always: many different carts to move, and few carts that only stand there
    const good = o => (k < 8 ? -Math.abs(place(o) - .35) : -Math.abs(place(o) - .85)) * 2 + o.moved / o.carts + (k < 7 && o.n === 5 ? .35 : 0) - (k < 8 ? Math.max(0, o.carts - 8) * .12 : 0) + (o.back ? .15 : 0);
    l.sort((a, b) => good(b) - good(a)); const mine = []; for (const limit of [.4, .5, .6, .7]) for (const o of l) { if (mine.length >= want) break; if (mine.includes(o)) continue; const y = open(o.id), row = Math.min(y.a[0][1], y.n - 1 - y.a[0][1]), key = k + '/' + row + '/' + y.n;
      if ((used.get(key) || 0) >= Math.ceil(want * .5) || y.w.length && mine.filter(x => x.wells).length >= want * .45 || y.n === 5 && mine.filter(x => x.n === 5).length >= want * .6) continue; if ([...got, ...mine].some(x => alike(o, x) > limit)) continue; mine.push(o); used.set(key, (used.get(key) || 0) + 1); }
    got.push(...mine); console.error(k, 'of', l.length, 'took', mine.length, 'stumble', mine.map(o => o.w).join(' '), 'side 5:', mine.filter(o => o.n === 5).length, 'wells:', mine.filter(o => o.wells).length, 'carts', mine.map(o => o.carts).join(' '));
  }
  for (const o of got) { const s = open(o.id), g = search(s), all = search(s, { all: true }); if (!g || g.path.length !== o.k || pack(s) !== o.id || all.count > MOST) throw new Error('wrong yard ' + o.id); }
  const lines = got.reverse().map(o => o.id), rows = []; for (let i = 0; i < lines.length; i += 8) rows.push(lines.slice(i, i + 8).join(' ')); console.log(rows.join('\n')); console.error(lines.length, 'yards,', rows.join('\n').length, 'bytes');
}
