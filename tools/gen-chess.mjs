// Makes the positions in site/js/games/chess.js, offline: the module's own engine plays itself,
// and positions from those games are kept when they hold a verified mate, or a verified edge.
//   node tools/gen-chess.mjs play [workers] [seconds] [pool.jsonl]    collect candidates
//   node tools/gen-chess.mjs pick [pool.jsonl]                        choose, verify, write them into the module
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Rng } from '../site/js/lib.js';
import chess, { engine as E } from '../site/js/games/chess.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site/js/games/chess.js');
const VAL = [0, 1, 3, 3, 5, 9, 0], L = ' PNBRQK', bd = E.bd;
const START = [[-4, -2, -3, -5, -6, -3, -2, -4], Array(8).fill(-1), 0, 0, 0, 0, Array(8).fill(1), [4, 2, 3, 5, 6, 3, 2, 4]];

/** The loaded board as text, seen from the side to move, which becomes White. */
function str(w) {
  let out = '';
  for (let y = 0; y < 8; y++) {
    let gap = 0; if (y) out += '/';
    for (let x = 0; x < 8; x++) {
      const p = bd[(w ? 7 - y : y) * 16 + x] * (w ? -1 : 1);
      if (!p) { gap++; continue; }
      if (gap) out += gap; gap = 0; out += p > 0 ? L[p] : L[-p].toLowerCase();
    }
    if (gap) out += gap;
  }
  return out;
}
const units = s => E.unpack(s.replaceAll('/', ''), false), loadStr = s => E.load({ p: units(s) });
const mated = w => E.hit(E.kg[w], 1 - w) && !E.legal(w).length;
function tryMove(m, f) { const u = E.lift, a = m & 127, b = m >> 7, p = bd[a], c = bd[b]; if (c) u(b); u(a); E.put(b, p === 1 && b < 16 ? 5 : p === -1 && b > 111 ? -5 : p); const r = f(); u(b); E.put(a, p); if (c) E.put(b, c); return r; }
/** Exact: can w mate in at most n moves? With `all`, returns every first move that does. */
function mates(w, n, all) {
  const ms = E.legal(w), good = [];
  for (const m of ms) {
    const ok = tryMove(m, () => {
      const chk = E.hit(E.kg[1 - w], w);
      if (n === 1) return chk && !E.legal(1 - w).length;
      const rs = E.legal(1 - w); if (!rs.length) return chk;
      if (!chk && n > 2 && rs.length > 14) return false;              // long quiet keys: too slow to prove, so not claimed
      return rs.every(r => tryMove(r, () => mates(w, n - 1)));
    });
    if (ok) { if (!all) return true; good.push(m); }
  }
  return all ? good : false;
}
const count = () => { let n = 0, a = 0, b = 0; for (let i = 0; i < 128; i++) if (bd[i]) { n++; bd[i] > 0 ? (a += VAL[bd[i]]) : (b += VAL[-bd[i]]); } return [n, a, b]; };

function game(r, out, id) {
  E.clear(); START.forEach((row, y) => row && row.forEach((p, x) => E.put(y * 16 + x, p)));
  const strong = [r.pick([500, 1500, 4000, 7000]), r.pick([500, 1500, 4000, 7000])], moved = new Set(), seen = new Map();
  const book = r.range(6, 12), slip = r.pick([0, .06, .15]); let quiet = 0; const had = {};
  for (let ply = 0; ply < 170; ply++) {
    const w = ply & 1, chk = E.hit(E.kg[w], 1 - w), ms = E.legal(w);
    if (!ms.length) return;
    const now = str(0) + w; seen.set(now, (seen.get(now) || 0) + 1); if (seen.get(now) > 2 || quiet > 70) return;
    const [n, a, b] = count(), diff = w ? b - a : a - b, his = w ? a : b;
    if (n < 4) return;
    let mv = 0;
    if (ply < book) mv = E.think(w, 3000, 2, () => (r.f() - .5) * 90).m;
    else if (r.chance(slip)) mv = E.think(w, 2000, 1, () => (r.f() - .5) * 500).m;
    // castling exists only here, so that kings stand where kings usually stand
    const home = w ? 0 : 112;
    if (ply > 5 && !chk && !moved.has(home + 4) && Math.abs(bd[home + 4]) === 6 && r.chance(.55)) {
      for (const [rk, kt, rt, free] of r.chance(.75) ? [[7, 6, 5, [5, 6]], [0, 2, 3, [3, 2, 1]]] : [[0, 2, 3, [3, 2, 1]], [7, 6, 5, [5, 6]]]) {
        if (moved.has(home + rk) || Math.abs(bd[home + rk]) !== 4 || free.some(x => bd[home + x]) || E.hit(home + kt, 1 - w) || E.hit(home + rt, 1 - w)) continue;
        const k = bd[home + 4], q = bd[home + rk]; E.lift(home + 4); E.lift(home + rk); E.put(home + kt, k); E.put(home + rt, q); moved.add(home + 4); mv = -1; break;
      }
      if (mv === -1) { quiet++; continue; }
    }
    const t = mv ? null : E.think(w, strong[w]);
    if (ply > 16 && !chk) {
      const s = str(w), rec = (cat, o) => { if ((had[cat] || 0) < 2) { had[cat] = (had[cat] || 0) + 1; out.push({ cat, s, n, diff, id, ...o }); } };
      const d = t ? E.MATE - t.v : 99;
      if (d < 6 && d > 0 && n < 27 && diff > -2 && diff < 11) {
        const N = (d + 1) >> 1, keys = mates(w, N, true), short = N > 1 && mates(w, N - 1);
        if (keys.length && !short && keys.length <= (N === 1 ? 2 : N === 2 ? 1 : 3)) rec('m' + N, { k: L[Math.abs(bd[keys[0] & 127])], cap: bd[keys[0] >> 7] ? 1 : 0, u: keys.length, sac: E.hit(keys[0] >> 7, 1 - w) ? 1 : 0 });
      }
      // one enemy piece away from mate
      if (n < 25 && diff > -6) for (let i = 0; i < 128; i++) {
        const p = bd[i]; if (!p || (p > 0) === !w || Math.abs(p) === 6) continue;
        E.lift(i); const yes = mated(1 - w) && !E.hit(E.kg[w], 1 - w); E.put(i, p);
        if (yes) { const y = w ? 7 - (i >> 4) : i >> 4; rec('near', { h: 'abcdefgh'[i & 7] + (8 - y), k: L[Math.abs(p)] }); }
      }
      if (t && d > 9) {
        if (n <= 10 && diff >= 8 && his > 0) rec('crush', { v: t.v });
        if (n >= 9 && n <= 20 && diff >= 5 && diff < 10 && t.v > 700) rec('hunt', { v: t.v });
        if (n >= 7 && n <= 17 && diff >= 2 && diff <= 5 && t.v > 280 && t.v < 750) rec('edge', { v: t.v });
      }
    }
    if (!mv) mv = t.m;
    const f = mv & 127, to = mv >> 7; quiet = bd[to] || Math.abs(bd[f]) === 1 ? 0 : quiet + 1; moved.add(f); moved.add(to);
    const p = bd[f]; if (bd[to]) E.lift(to); E.lift(f); E.put(to, p === 1 && to < 16 ? 5 : p === -1 && to > 111 ? -5 : p);
  }
}

/** Plays a dealt board with the module itself: how many moves does White need? 0 if White does not win. */
function trial(s0, hard, seed) {
  const s = E.deal(units(s0), hard); let k = 0, moves = 0;
  while (!chess.status(s) && k++ < 400) {
    const ctx = { rng: new Rng(seed * 1000 + k), say() {}, sound() {}, v: {} }, a = chess.auto(s, ctx.rng);
    if (!a || !chess.act(s, a, ctx)) return 0;
    if (s.t === 2) { moves++; if (!chess.status(s)) chess.step(s, ctx); }
  }
  return chess.status(s) === 'won' ? Math.max(1, moves) : 0;
}

if (!isMainThread) {
  const { seed, until } = workerData, r = new Rng('chess-gen-' + seed);
  let g = 0;
  while (Date.now() < until) { const out = []; game(r, out, seed + ':' + g++); parentPort.postMessage(out); }
} else if (process.argv[2] === 'play') {
  const [, , , n = 10, secs = 60, file = path.join(os.tmpdir(), 'chess-pool.jsonl')] = process.argv, fd = fs.openSync(file, 'a'), tally = {};
  const base = Date.now() % 1e6; let games = 0;
  await Promise.all([...Array(+n)].map((_, i) => new Promise(done => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seed: base + i, until: Date.now() + secs * 1000 } });
    w.on('message', out => { games++; for (const o of out) { tally[o.cat] = (tally[o.cat] || 0) + 1; fs.writeSync(fd, JSON.stringify(o) + '\n'); } });
    w.on('error', e => { console.error(e); done(); }); w.on('exit', done);
  })));
  console.log(games, 'games', tally, '->', file);
} else if (process.argv[2] === 'pick') {
  const file = process.argv[3] || path.join(os.tmpdir(), 'chess-pool.jsonl');
  const r = new Rng('pick'), all = r.shuffle(fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)));
  const wide = s => { const o = []; for (const c of s) if (c > '0' && c < '9') o.push(...Array(+c).fill('.')); else if (c !== '/') o.push(c); return o; };
  const taken = [], games = new Set();
  const fresh = s => { const a = wide(s), m = wide(s.split('/').map(x => [...x].reverse().join('')).join('/')); return taken.every(b => { let d = 0, e = 0; for (let i = 0; i < 64; i++) { d += a[i] !== b[i]; e += m[i] !== b[i]; } return Math.min(d, e) > 11; }); };
  /** Take `n` of a kind, spreading evenly over the values of `by`. */
  const choose = (cat, n, by, ok) => {
    const rows = all.filter(o => o.cat === cat), bins = new Map(), out = [];
    for (const o of rows) { const b = by(o); if (!bins.has(b)) bins.set(b, []); bins.get(b).push(o); }
    const keys = [...bins.keys()].sort();
    for (let i = 0; out.length < n && bins.size; i = (i + 1) % keys.length) {
      const list = bins.get(keys[i]); if (!list) continue;
      if (!list.length) { bins.delete(keys[i]); continue; }
      const o = list.pop();
      if (games.has(o.id) || !fresh(o.s) || !ok(o)) continue;
      games.add(o.id); taken.push(wide(o.s)); out.push(o);
    }
    console.log(cat, out.length + '/' + n, 'from', rows.length, JSON.stringify(out.reduce((t, o) => ((t[by(o)] = (t[by(o)] || 0) + 1), t), {})));
    return out;
  };
  const sound = s => { loadStr(s); return !E.hit(E.kg[1], 0) && !E.hit(E.kg[0], 1) && !E.verdict(E.deal(units(s), .5)); };
  const proof = N => o => { if (!sound(o.s)) return false; loadStr(o.s); return mates(0, N) && !(N > 1 && mates(0, N - 1)) && trial(o.s, 1, 1) > 0; };
  const wins = (h, lo, hi) => o => sound(o.s) && [1, 2, 3].every(k => { const m = trial(o.s, h, k); return m >= lo && m <= hi; });
  const size = o => (o.n < 12 ? 'S' : o.n < 19 ? 'M' : 'L');
  const near = choose('near', 72, o => o.k + size(o), o => { if (!sound(o.s)) return false; const s = E.deal(units(o.s), .3), i = 'abcdefgh'.indexOf(o.h[0]) + (8 - o.h[1]) * 8, id = s.p.find(e => e[2] === i)[0]; chess.boon(s, id, { rng: r, say() {}, sound() {}, v: {} }); return chess.status(s) === 'won'; });
  const m1 = choose('m1', 96, o => o.k + size(o) + o.u, proof(1)), m2 = choose('m2', 96, o => o.k + o.sac + size(o), proof(2)), m3 = choose('m3', 64, o => o.k + size(o), proof(3));
  const crush = choose('crush', 40, o => o.n, wins(.1, 3, 8)), hunt = choose('hunt', 40, o => o.n, wins(.6, 3, 12)), edge = choose('edge', 60, o => o.n, wins(1, 5, 24));
  const S = a => a.map(o => o.s), cut = (a, i, j) => S(a).slice(i, j);
  const deals = {
    a: [...cut(m1, 0, 66), ...cut(crush, 0, 24)], b: [...cut(m1, 66), ...cut(m2, 0, 56), ...cut(crush, 24), ...cut(hunt, 0, 14)],
    c: [...cut(m2, 56), ...cut(hunt, 14), ...cut(m3, 0, 26), ...cut(edge, 0, 12)], d: [...cut(m3, 26), ...cut(edge, 12)], near: near.map(o => o.s + ' ' + o.h),
  };
  const body = Object.entries(deals).map(([k, v]) => `  ${k}: \`${v.join('\n').replaceAll('/', '')}\`.split('\\n'),`).join('\n');
  const src = fs.readFileSync(FILE, 'utf8'), out = src.replace(/(const DEALS = \{\n)[\s\S]*?(\n\};)/, (_, a, b) => a + body + b);
  fs.writeFileSync(FILE, out); console.log('module is', out.length, 'bytes;', Object.entries(deals).map(([k, v]) => k + ' ' + v.length).join(', '));
}
