// Draughts. Men stand on the dark cells of a small board, go one step forward aslant and jump over the others; whoever
// comes to the far side gets a second drum and a crown, and goes both ways.
// s.p holds every man: [name, cell, crowned]. 'm4' is yours, 'f2' theirs. A man keeps his name wherever he goes, so the
// board inside him travels with him. The empty cells have names of their own, new ones each time somebody leaves.
// A chain of jumps is played one jump at a time: s.go holds the cells still to come, and `step` takes the next.
import { M, tray, disc, ring, poly, rr, tile, mix, lab, fine, clamp, lerp, easeInOut } from '../lib.js';

/* ---------- the board ---------- */
/** n by n cells, half of them dark, numbered along the rows. next: the neighbour each way (up left, up right, down left, down right), over: the cell behind it. */
function lay(n) {
  const w = n / 2, N = n * w, rc = Array.from({ length: N }, (_, i) => { const r = i / w | 0; return [r, 2 * (i % w) + (r & 1 ? 0 : 1)]; }), at = (r, c) => (r >= 0 && c >= 0 && r < n && c < n ? r * w + (c >> 1) : -1);
  const way = k => new Int8Array(rc.flatMap(([r, c]) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => at(r + a * k, c + b * k)))), far = r => rc.reduce((m, q, i) => (q[0] === r ? m | 1 << i : m), 0);
  const mid = (n - 1) / 2, man = rc.map(([r, c]) => { const a = n - 1 - r; return (a ? a * a * .55 + 2 * a : 11) + (c === 0 || c === n - 1 ? 2 : 0) + (mid - Math.abs(c - mid)) * 1.2; }), king = rc.map(([r, c]) => 14 - 4 * Math.max(Math.abs(r - mid), Math.abs(c - mid)));
  return { n, w, N, rc, at, next: way(1), over: way(2), top: far(0), end: far(n - 1), man, king };
}
const BOARD = { 6: lay(6), 8: lay(8) };
const bits = x => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };

/* ---------- the state ---------- */
const mask = (s, k) => s.p.reduce((m, e) => (e[0][0] === k ? m | 1 << e[1] : m), 0), kings = s => s.p.reduce((m, e) => (e[2] ? m | 1 << e[1] : m), 0);
const man = (s, id) => s.p.find(e => e[0] === id), on = (s, i) => s.p.find(e => e[1] === i), named = (s, i) => 'd' + i + (s.born[i] ? 'x' + s.born[i] : ''), nameAt = (s, i) => on(s, i)?.[0] || named(s, i);
const where = (s, id) => (id[0] === 'd' ? parseInt(id.slice(1), 10) : man(s, id)?.[1] ?? -1);
/** How many drums somebody has: a king is two. */
const drums = (s, k) => s.p.reduce((n, e) => n + (e[0][0] === k ? 1 + e[2] : 0), 0);

/* ---------- thinking ---------- */
const WIN = 100000, QUIET = 20, LAMPS = QUIET / 2, lists = Array.from({ length: 64 }, () => new Int32Array(240));
let B = BOARD[6], nodes = 0, cap = 0, out = lists[0], n3 = 0;
/** Every way to go on jumping from cell o: written down as from, to, and a mask of who is taken. True if there is one. */
function leap(i, o, d0, d1, all, f, took, crown) {
  let any = false;
  for (let d = d0; d < d1; d++) {
    const l = B.over[o * 4 + d]; if (l < 0) continue; const m = B.next[o * 4 + d]; if (!(f >> m & 1) || all >> l & 1) continue; any = true; const b = 1 << m, t = took | b;
    if (d1 - d0 === 2 && crown >> l & 1 || !leap(i, l, d0, d1, all & ~b, f & ~b, t, crown)) if (n3 < 237) { out[n3++] = i; out[n3++] = l; out[n3++] = t; }
  }
  return any;
}
/** All moves of the men a against f. If one of them can jump, only jumps. */
function moves(a, f, k, who, list) {
  out = list; n3 = 0; const all = a | f, crown = who === 1 ? B.top : B.end, u = who === 1 ? 0 : 2;
  for (let r = a; r; r &= r - 1) { const i = 31 - Math.clz32(r & -r), K = k >> i & 1; leap(i, i, K ? 0 : u, K ? 4 : u + 2, all & ~(1 << i), f, 0, crown); }
  if (!n3) for (let r = a; r; r &= r - 1) { const i = 31 - Math.clz32(r & -r), K = k >> i & 1; for (let d = K ? 0 : u, e = K ? 4 : u + 2; d < e; d++) { const t = B.next[i * 4 + d]; if (t >= 0 && !(all >> t & 1)) { list[n3++] = i; list[n3++] = t; list[n3++] = 0; } } }
  return n3;
}
/** What it is worth to you: drums, how far the men have come, how the kings stand. */
function worth(a, f, k) {
  let v = 0, x = 0, y = 0; const last = B.N - 1;
  for (let r = a; r; r &= r - 1) { const i = 31 - Math.clz32(r & -r); if (k >> i & 1) { x += 172; v += B.king[i]; } else { x += 100; v += B.man[i]; } }
  for (let r = f; r; r &= r - 1) { const i = 31 - Math.clz32(r & -r); if (k >> i & 1) { y += 172; v -= B.king[last - i]; } else { y += 100; v -= B.man[last - i]; } }
  return v + (x - y) * (1 + 160 / (x + y + 80));      // who has more likes to swap
}
/** For whoever is to move: d moves deep, and on while there is something to jump. q: quiet moves left until the lamps are out. */
function seek(a, f, k, who, d, ply, q, lo, hi) {
  if (++nodes > cap) return 0; const list = lists[ply], n = moves(a, f, k, who, list); if (!n) return -WIN + ply;
  if (q <= 0) { const x = bits(a) + bits(a & k) - bits(f) - bits(f & k); return x ? Math.sign(x) * (WIN / 2 - ply) : 0; }
  if (d <= 0 && !list[2] || ply > 60) return who === 1 ? worth(a, f, k) : -worth(f, a, k);
  let top = -1e9; const crown = who === 1 ? B.top : B.end;
  for (let i = 0; i < n; i += 3) {
    const x = 1 << list[i], y = 1 << list[i + 1], t = list[i + 2], K = k & x || crown & y ? 1 : 0;
    const v = -seek(f & ~t, a & ~x | y, k & ~x & ~t | (K ? y : 0), 3 - who, d - 1, ply + 1, t || K && !(k & x) ? QUIET : q - 1, -hi, -lo);
    if (v > top) { top = v; if (v > lo) lo = v; if (lo >= hi) break; }
  }
  return top;
}
/** The best move for `who`: [from, to, taken], and what it promises. slip(): how wrong it is about each. */
function best(s, who, deep, limit, slip = null) {
  B = BOARD[s.n]; const a = mask(s, who === 1 ? 'm' : 'f'), f = mask(s, who === 1 ? 'f' : 'm'), k = kings(s), crown = who === 1 ? B.top : B.end, list = lists[0], n = moves(a, f, k, who, list); if (!n) return null;
  let ms = []; for (let i = 0; i < n; i += 3) ms.push([list[i], list[i + 1], list[i + 2], slip ? slip() : 0]); nodes = 0; cap = limit; let pick = ms[0], score = 0; if (ms.length === 1 && slip) return { m: pick, score };
  for (let d = 1; d <= deep; d++) {
    let lo = -1e9; const got = [];
    for (const m of ms) {
      const x = 1 << m[0], y = 1 << m[1], K = k & x || crown & y ? 1 : 0, v = m[3] - seek(f & ~m[2], a & ~x | y, k & ~x & ~m[2] | (K ? y : 0), 3 - who, d - 1, 1, m[2] || K && !(k & x) ? QUIET : QUIET - s.q - 1, -1e9, m[3] - lo);
      if (nodes > cap) break; got.push([v, m]); if (v > lo) lo = v;
    }
    if (nodes > cap && !got.length) break; got.sort((p, q) => q[0] - p[0]); if (nodes > cap && got[0][1] !== pick && got.length < 2) break;
    pick = got[0][1]; score = got[0][0]; ms = [...got.map(g => g[1]), ...ms.filter(c => !got.some(g => g[1] === c))]; if (nodes > cap || Math.abs(score) > WIN / 3) break;
  }
  return { m: pick, score };
}

/* ---------- ways, one jump at a time ---------- */
/** Where the man on cell i can go now: [the cells on the way, who falls]. Every stop of a chain is a way of its own; `end` if he can go no further from there. */
function ways(s, i) {
  B = BOARD[s.n]; const e = on(s, i); if (!e) return []; const me = e[0][0], a = mask(s, me), f = mask(s, me === 'm' ? 'f' : 'm'), d0 = e[2] ? 0 : me === 'm' ? 0 : 2, d1 = e[2] ? 4 : d0 + 2, crown = me === 'm' ? B.top : B.end, res = [];
  const run = (o, all, foe, path, took) => {
    let any = false;
    for (let d = d0; d < d1; d++) { const l = B.over[o * 4 + d], m = B.next[o * 4 + d]; if (l < 0 || !(foe >> m & 1) || all >> l & 1) continue; any = true; const w = { path: [...path, l], took: [...took, m], end: true }; res.push(w); if (!(!e[2] && crown >> l & 1)) w.end = !run(l, all & ~(1 << m), foe & ~(1 << m), w.path, w.took); }
    return any;
  };
  if (run(i, (a | f) & ~(1 << i), f, [], []) || s.chain) return res;
  for (let d = d0; d < d1; d++) { const t = B.next[i * 4 + d]; if (t >= 0 && !((a | f) >> t & 1)) res.push({ path: [t], took: [], end: true }); } return res;
}
/** The men of one side that may move now, each with his ways. Who can jump must. */
function able(s, k) {
  const all = s.p.filter(e => e[0][0] === k && (!s.chain || s.chain === e[0])).map(e => [e[0], ways(s, e[1])]).filter(x => x[1].length), jump = all.filter(x => x[1][0].took.length); return jump.length ? jump : all;
}
const memo = { key: '', all: [] };
const free = s => { const key = s.n + s.p.join() + '/' + s.chain + s.t; if (memo.key !== key) { memo.key = key; memo.all = able(s, 'm'); } return memo.all; };
/** To one cell there may be several ways: the one that takes most. */
const wayTo = (list, i) => list.filter(w => w.path.at(-1) === i).sort((a, b) => b.took.length - a.took.length)[0];
const must = s => { const l = free(s); return s.t === 1 && !s.go && l.length && l[0][1][0].took.length ? l : null; };

/* ---------- moves ---------- */
const leave = (s, i) => { s.born[i] = (s.born[i] || 0) + 1; };
const stand = (s, k, i, crowned = 0) => { const id = k + s.c++, B = BOARD[s.n]; s.p.push([id, i, crowned || (k === 'm' ? B.top : B.end) >> i & 1 ? 1 : 0]); return id; };
const drop = (s, id) => { const j = s.p.findIndex(e => e[0] === id); if (j >= 0) { leave(s, s.p[j][1]); s.p.splice(j, 1); } };
/** The man e takes one step or one jump. True if it brought him a crown. */
function hop(s, e, to, ctx) {
  const B = BOARD[s.n], from = e[1], i = [0, 1, 2, 3].find(d => B.over[from * 4 + d] === to), hit = i === undefined ? null : on(s, B.next[from * 4 + i]), v = ctx?.v, mine = e[0][0] === 'm', crowned = !e[2] && (mine ? B.top : B.end) >> to & 1;
  if (v) { (v.hop ||= {})[e[0]] = { t0: ctx.now, up: hit ? (hit[2] ? 980 : 760) : 150 }; if (hit) (v.fell ||= {})[hit[0]] = hit[2]; }
  leave(s, from); e[1] = to; s.last.push(to); if (hit) { drop(s, hit[0]); s.run++; s.q = 0; } if (crowned) { e[2] = 1; s.q = -1; } if (!ctx) return crowned;
  if (hit) ctx.sound(mine ? 'clear' : 'drop', { k: Math.min(s.run - 1, 6) }); else ctx.sound(mine ? 'place' : 'reply');
  if (crowned) { (v.crown ||= {})[e[0]] = ctx.now + 230; ctx.say(mine ? 'Your man is crowned, and goes both ways now.' : 'They have a king now. It goes both ways.'); }
  return crowned;
}
/** Nobody is on his way any more: whose move is it? */
function rest(s, ctx) {
  const took = s.run; if (s.t === 2) s.by = on(s, s.last.at(-1))?.[0] || s.by; s.t = 3 - s.t; if (!took || s.q < 0) s.q++;
  if (!ctx || !s.q || s.t !== 1 || game.status(s)) return; const l = Math.ceil((QUIET - s.q) / 2), d = drums(s, 'm') - drums(s, 'f');
  if (l === 3) ctx.say(`Three lamps left: a jump or a crown lights them again. When the last goes out, more men win, and a king counts as two. ${d > 0 ? 'You have more.' : d < 0 ? 'They have more.' : 'You have the same.'}`);
  else if (l === 1) ctx.say(`The last lamp. ${d > 0 ? 'Hold on, and the board is yours.' : d < 0 ? 'Only a jump can save this board.' : 'Only a jump can win it now.'}`);
}
/** The first cell of the path now, the others one by one. If he stops where he could jump on, it is still his move. */
function go(s, id, path, ctx) {
  const e = man(s, id), crowned = hop(s, e, path[0], ctx); s.chain = s.sel = s.go = null; if (path.length > 1) { s.go = [id, ...path.slice(1)]; return; }
  if (s.run && !crowned) { s.chain = id; if (ways(s, e[1]).length) { s.sel = id; return; } s.chain = null; } rest(s, ctx);
}
function set(s, id, w, ctx) { if (!s.chain) { s.last = [man(s, id)[1]]; s.run = 0; } go(s, id, w.path, ctx); }
const along = (s, ctx) => go(s, s.go[0], s.go.slice(1), ctx);

/* ---------- dealing ---------- */
const blank = (n, hard) => ({ n, p: [], c: 0, born: {}, t: 1, sel: null, chain: null, go: null, run: 0, q: 0, last: [], by: null, hard: +hard.toFixed(2) });
const size = hard => (hard < .45 ? 6 : 8);
const balance = (s, limit = 700) => { const b = best(s, 1, 5, limit); return b ? b.score : -WIN; };
function opening(rng, hard) {
  const n = size(hard), s = blank(n, hard), w = n / 2; for (let i = 0; i < 2 * w; i++) { stand(s, 'f', i); stand(s, 'm', i + n * w - 2 * w); }
  if (hard < .12) drop(s, s.p.filter(e => e[0][0] === 'f')[rng.int(w)][0]);
  for (let k = n === 6 ? 2 : 4; k--;) { const b = best(s, s.t, 2, 160, () => rng.f() * 40), id = on(s, b.m[0])[0]; set(s, id, able(s, id[0]).find(x => x[0] === id)[1].find(w => w.end && w.path.at(-1) === b.m[1])); while (s.go) along(s); }
  return Object.assign(s, { born: {}, last: [], by: null, q: 0, run: 0 });
}

/* ---------- where things lie ---------- */
const PAD = 52, cellOf = n => (1000 - 2 * PAD) / n;
const spot = (n, i) => { const q = cellOf(n), [r, c] = BOARD[n].rc[i]; return [PAD + c * q + 2, PAD + r * q + 2, q - 4]; };
const mid = (n, i) => { const [x, y, q] = spot(n, i); return [x + q / 2, y + q / 2]; };
const nearest = (s, x, y) => { let at = -1, d = 1e9; for (let i = 0; i < BOARD[s.n].N; i++) { const [a, b] = mid(s.n, i), q = Math.max(Math.abs(a - x), Math.abs(b - y)); if (q < d) { d = q; at = i; } } return d < cellOf(s.n) * .62 ? at : -1; };

/* ---------- colours and shapes ---------- */
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) { const a = lab(tint); let d = 9; for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.slate]) { const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (q > .06 && q < d) { d = q; k = m; } } kinOf.set(tint, k); }
  return k;
}
const BRASS = mix(M.gold, M.jasper, .45), trim = (pal, me) => (me ? (pal.me === M.shell ? M.lapis : M.shell) : pal.foe === M.bitumen ? M.shell : M.bitumen);
const star = (r, q, a0 = 0, n = 8) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, l = i & 1 ? q : r; return [500 + l * Math.cos(a), 500 + l * Math.sin(a)]; });
const eight = r => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [500 + r * Math.cos(a), 500 + r * Math.sin(a)]; });
/** A drum seen from above: yours is round with a flower in it, theirs has eight corners and a star. */
function drum(g, me, pal, king) {
  const c = me ? pal.me : pal.foe, e = me ? pal.meRim : pal.foeRim, t = trim(pal, me), r = 410, rich = fine(g, r, 11);
  if (me) { disc(g, 500, 500, r * 1.09, M.bitumen); disc(g, 500, 500, r, e); disc(g, 500, 500, r * .91, c); } else { poly(g, eight(r * 1.19), M.bitumen); poly(g, eight(r * 1.09), e); poly(g, eight(r * .97), c); }
  if (king) { const q = r * .74; poly(g, star(q * 1.02, q * .74, Math.PI / 8), t); disc(g, 500, 500, q * .62, c); disc(g, 500, 500, q * .3, t); return; }
  if (!rich) { disc(g, 500, 500, r * .4, t); return; }
  if (me) { ring(g, 500, 500, r * .74, r * .06, t); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = 500 + Math.cos(a) * r * .4, y = 500 + Math.sin(a) * r * .4; g.save(); g.translate(x, y); g.rotate(a); g.scale(1, .52); disc(g, 0, 0, r * .2, t); g.restore(); } disc(g, 500, 500, r * .1, t); }
  else { poly(g, star(r * .7, r * .3), t); disc(g, 500, 500, r * .15, c); }
}
/** 0..1 since something happened, 1 long after. */
const since = (v, t0, now, T) => (v.calm || t0 === undefined ? 1 : clamp((now - t0) / T));
/** Down it comes, and rests after one small jump. */
const fall = t => (t >= 1 ? 0 : t < .68 ? 1 - (t / .68) ** 2 : .09 * Math.sin(Math.PI * (t - .68) / .32));

const game = {
  id: 'draughts', name: 'Draughts', age: 'The first book about it: Valencia, 1547', against: true, drag: true,
  rule: 'Step forward aslant, and jump over their men to take them: who can jump, must. At the far side your man is crowned and goes both ways.',
  boonRule: 'Win inside one of their men and it is gone, inside your own and he is crowned, inside an empty cell and a man of yours stands there.',
  tween: 270, relief: { tile: 200, piece: 60, pieceStep: 20, bevel: 10, few: true },

  init(rng, { hard }) {
    const want = lerp(80, 15, hard); let keep = null, miss = 1e9;
    for (let k = 0; k < 3 && miss > 25; k++) { const s = opening(rng, hard), d = Math.abs(balance(s, 260) - want); if (d < miss) { miss = d; keep = s; } }
    return keep;
  },
  near(rng, { hard }) {
    const n = size(hard), B = BOARD[n];
    for (let k = 0; k < 40; k++) {
      const s = blank(n, hard), at = rng.shuffle(B.rc.map((_, i) => i)), f = at.find(i => B.rc[i][0] > 0 && B.rc[i][0] < n - 2), id = stand(s, 'f', f, rng.chance(.4) ? 1 : 0); let m = rng.range(3, 4);
      for (const i of at) if (m && !on(s, i) && B.rc[i][0]) { stand(s, 'm', i, rng.chance(.25) ? 1 : 0); m--; }
      if (able(s, 'm').some(x => x[1][0].took.length) || !able(s, 'm').length || !able(s, 'f').length) continue; return { s, home: id };
    }
    const s = blank(n, hard), id = stand(s, 'f', 1); stand(s, 'm', B.N - 1); stand(s, 'm', B.N - 2); return { s, home: id };
  },

  slots(s, pal, v) {
    const by = kin(pal.tint), own = mix(pal.me, pal.tint, .42), foe = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22), out = [], late = [], full = new Set(s.p.map(e => e[1]));
    for (let i = 0; i < BOARD[s.n].N; i++) if (!full.has(i)) { const [x, y, q] = spot(s.n, i), [r, c] = BOARD[s.n].rc[i]; out.push({ id: named(s, i), x, y, s: q, tint: mix(pal.tint, by, .1 + .34 * ((r * 3 + c * 5) % 4) / 3), label: 'an empty cell', enter: 'none' }); }
    for (const [id, i, k] of s.p) {
      let [x, y, q] = spot(s.n, i); const me = id[0] === 'm', h = v?.hold; if (h && h.id === id) { x = clamp(h.x - q / 2, 0, 1000 - q); y = clamp(h.y - q / 2, 0, 1000 - q); }
      (h?.id === id || v?.hop?.[id] || id === s.sel ? late : out).push({ id, x, y, s: q, tint: me ? own : foe, label: (me ? 'your ' : 'their ') + (k ? 'king' : 'man') });
    }
    return [...out, ...late];
  },
  live(s, v, now) { if (v.hold) return true; for (const k in v.crown) if (now < v.crown[k] + 460) return true; return false; },

  base(g, s, pal, v) {
    tray(g, pal); const n = s.n, q = cellOf(n), B = BOARD[n], stone = pal.dark ? mix(mix(M.slate, pal.tint, .3), M.bitumen, .5) : mix(mix(pal.tint, M.slate, .35), M.shell, .1), vein = mix(stone, pal.ink, .24), rich = fine(g, q, 26), E = 1000 - PAD;
    if (g.carve) g.at(0, 14); g.fillStyle = mix(pal.bg, M.bitumen, .4); rr(g, PAD - 8, PAD - 8, 1016 - 2 * PAD, 1016 - 2 * PAD, 10); g.fill();
    for (let r = 0; r < n; r++) for (let c = r & 1; c < n; c += 2) {      // the light cells: nobody ever stands there
      const x = PAD + c * q, y = PAD + r * q, m = q / 2; if (g.carve) g.at(10, 14); tile(g, x + 2, y + 2, q - 4, q - 4, stone, r * n + c, 9); if (!rich) continue;
      const dia = (h, w) => { g.beginPath(); [[m, m - h], [m + h, m], [m, m + h], [m - h, m]].forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.closePath(); if (w) { g.lineWidth = w; g.lineJoin = 'miter'; g.strokeStyle = vein; g.stroke(); } else { g.fillStyle = vein; g.fill(); } };
      if (g.carve) g.at(23, 3); dia(q * .3, q * .022); dia(q * .19, q * .022); if (g.carve) g.at(23, 5); dia(q * .075);
    }
    // the far side has a wall of steps in your colour, the near side one in theirs
    if (fine(g, 20, 4)) for (const [y, d, c] of [[PAD - 6, -1, pal.me], [E + 6, 1, pal.foe]]) for (let k = 0; k < n * 2; k++) { const w = (E - PAD) / (n * 2), x = PAD + (k + .5) * w; if (g.carve) g.at(4, 14); poly(g, [[-.44, 0], [-.44, .3], [-.28, .3], [-.28, .62], [-.12, .62], [-.12, .94], [.12, .94], [.12, .62], [.28, .62], [.28, .3], [.44, .3], [.44, 0]].map(([a, b]) => [x + a * w, y + d * b * 26]), mix(c, pal.bg, .22)); }
    // the lamps at the sides: one goes out for every two moves without a jump or a crown
    const lit = Math.ceil((QUIET - s.q) / 2);
    for (let i = 0; i < LAMPS; i++) {
      const x = i & 1 ? 1000 - PAD / 2 + 4 : PAD / 2 - 4, y = 500 + ((i >> 1) - 2) * 140, f = LAMPS - i <= lit;
      if (g.carve) { g.solid('billiards lamp', { x, y, s: 44, z: 4, color: BRASS }); if (f) g.solid('flame', { x, y, s: 52, z: 14, color: M.jasper }); continue; }
      disc(g, x, y, 17, mix(pal.bg, M.jasper, .4)); disc(g, x, y, 11, f ? M.jasper : M.bitumen); if (f) disc(g, x, y, 6, M.shell);
    }
    g.at?.();
  },
  cell(g, s, slot) { if (g.carve) { const h = 30 * 1000 / slot.s; g.at(0, h); g.top = h; } tile(g, 0, 0, 1000, 1000, slot.tint, where(s, slot.id) + 1, 60); },

  face(g, s, slot, pal, v, now) {
    const id = slot.id, z0 = 30 * 1000 / slot.s + 6; if (id[0] === 'd') return;
    const e = man(s, id), me = id[0] === 'm', king = e ? e[2] : v.fell?.[id] || 0, sel = id === s.sel || v.hold?.id === id, press = me && e && !sel && must(s)?.some(x => x[0] === id);
    if (!g.carve) { if (sel || press) { if (me) disc(g, 500, 500, 498, pal.accent); } drum(g, me, pal, king); return; }
    // how high: a hop, a hand that lifts him, or a small rise because he must jump
    const m = v.map?.get(id), h = v.hop?.[id], q = !v.calm && h && m && m.from && !m.pop && !v.hold ? clamp((now - h.t0) / (v.D || 270)) : 1, up = q < 1 ? Math.sin(Math.PI * q) * h.up : 0;
    if (press && !v.must) v.must = now; if (!press && me && !must(s)) v.must = 0; if (sel && v.sel !== id) { v.sel = id; v.selAt = now; }
    const rise = v.hold?.id === id ? 260 : sel ? 170 * easeInOut(since(v, v.selAt, now, 160)) : press ? 90 * easeInOut(since(v, v.must, now, 300)) : 0;
    if (sel || press) { g.at(z0, 30); g.glow = sel ? .95 : .7; ring(g, 500, 500, 455, 50, pal.accent); g.glow = 0; g.at(); }
    const color = me ? pal.me : pal.foe, rim = trim(pal, me), z = z0 + up + rise, turn = (me ? 1 : -1) * q * Math.PI / 4, name = me ? 'draughts drum' : 'draughts block'; g.solid(name, { x: 500, y: 500, s: 1000, z, color, rim, turn });
    if (king) { const c = v.crown?.[id], t = c === undefined ? 1 : since(v, c, now, 420), on = c === undefined || now >= c || v.calm; if (on) { const d = z + 245 + 900 * fall(t); g.solid(name, { x: 500, y: 500, s: 860, z: d, color, rim, turn }); g.solid('draughts crown', { x: 500, y: 500, s: 860, z: d + 210, color: rim }); } }
    g.top = z0 + (king ? 560 : 270);
  },
  over(g, s, pal, v) {
    const n = s.n, q = cellOf(n), lay = (z, h, glow = 0) => { if (g.carve) { g.at(z, h); g.glow = glow; } }; g.lineJoin = 'miter';
    if (s.last.length > 1 && s.t === 1 && !s.go) for (const i of [s.last[0], s.last.at(-1)]) { const [x, y] = spot(n, i); lay(29, 5); g.strokeStyle = pal.foe === M.bitumen ? M.shell : pal.foe; g.lineWidth = q * .04; g.strokeRect(x + 3, y + 3, q - 10, q - 10); }
    if (s.t !== 1 || s.go || this.status(s)) { g.at?.(); return; } const l = free(s), at = l.find(x => x[0] === (v.hold?.id || s.sel)) || (l.length === 1 ? l[0] : null); if (!at) { g.at?.(); return; }
    const seen = new Set(); for (const w of at[1]) { const i = w.path.at(-1); if (seen.has(i)) continue; seen.add(i); const end = at[1].some(x => x.end && x.path.at(-1) === i), [x, y] = mid(n, i), here = v.hold && nearest(s, v.hold.x, v.hold.y) === i; lay(31, 6); disc(g, x, y, q * (end ? .3 : .17), pal.bg); lay(33, 11, here ? 1.1 : .7); if (end) ring(g, x, y, q * .23, q * .07, pal.accent); disc(g, x, y, q * (here ? .13 : .085), pal.accent); }
    g.glow = 0; g.at?.();
  },

  act(s, a, ctx) {
    const v = ctx.v, held = v.hold; if (a.type !== 'drag') v.hold = null; if (s.t !== 1 || s.go || this.status(s)) { v.hold = null; return false; }
    const no = say => { ctx.sound('no'); if (say) ctx.say(say); return false; }, l = free(s), find = id => l.find(x => x[0] === id);
    const why = id => { const e = man(s, id); return no(s.chain ? 'Your man goes on jumping first.' : ways(s, e[1]).length ? 'You must jump when you can. The marked ones can.' : 'He cannot move: his way is blocked.'); };
    if (a.type === 'drag') {
      if (a.phase === 'start') { v.hold = null; const id = a.slot; if (!id || id[0] !== 'm' || !man(s, id)) return false; if (!find(id)) return why(id); v.hold = { id, x: a.x, y: a.y }; s.sel = id; ctx.sound('tick'); return true; }
      if (!held || !man(s, held.id)) { v.hold = null; return false; } if (a.phase === 'move') { held.x = a.x; held.y = a.y; return false; }
      v.hold = null; const w = this.aim(s, find(held.id)?.[1] || [], man(s, held.id)[1], a); if (!w) return true; set(s, held.id, w, ctx); if (v.hop?.[held.id]) v.hop[held.id].up = 120; return true;
    }
    if (a.type !== 'tap') return false; const i = a.slot ? where(s, a.slot) : nearest(s, a.x, a.y); if (!(i >= 0)) return false; const e = on(s, i);
    if (e && e[0][0] === 'm') { if (!find(e[0])) return why(e[0]); if (s.chain) return no('Your man goes on jumping: tap where he lands.'); s.sel = s.sel === e[0] ? null : e[0]; v.sel = s.sel; v.selAt = ctx.now; ctx.sound('tick'); return true; }
    if (e) {      // he taps the one he wants to take
      const can = l.filter(x => !s.sel || x[0] === s.sel).map(x => [x[0], x[1].find(w => w.took.at(-1) === i)]).filter(x => x[1]); if (can.length !== 1) return no(can.length ? 'Choose the man that jumps over him.' : must(s) ? 'You must jump when you can. The marked ones can.' : 'Jump over him: a man of yours beside him, a free cell behind him.'); set(s, ...can[0], ctx); return true;
    }
    let id = s.sel; if (!id || !wayTo(find(id)[1], i)) { const can = l.filter(x => wayTo(x[1], i)); if (can.length !== 1) return no(can.length ? 'Choose the man that goes there.' : must(s) ? 'You must jump when you can. The marked ones can.' : 'No man of yours can go there.'); id = can[0][0]; }
    set(s, id, wayTo(find(id)[1], i), ctx); return true;
  },
  /** Where a man is let go: the nearest cell he can go to, or after a quick flick the one that lies that way. */
  aim(s, list, from, a) {
    const q = cellOf(s.n), [ox, oy] = mid(s.n, from), dx = a.x - a.x0, dy = a.y - a.y0, len = Math.hypot(dx, dy); let to = null, d = q * .72;
    for (const w of list) { const [x, y] = mid(s.n, w.path.at(-1)), k = Math.hypot(x - a.x, y - a.y) - (w.end ? 1 : 0) - w.took.length * .1; if (k < d) { d = k; to = w; } }
    if (to || len < q * .3 || Math.hypot(a.x - ox, a.y - oy) < q * .35) return to; let c = .8;
    for (const w of list) { const [x, y] = mid(s.n, w.path[0]), k = ((x - ox) * dx + (y - oy) * dy) / Math.hypot(x - ox, y - oy) / len; if (w.path.length === 1 && k > c) { c = k; to = w; } } return to;
  },
  pending(s) { return this.status(s) ? 0 : s.go ? 330 : s.t === 2 ? 560 : 0; },
  step(s, ctx) {
    if (s.go) { along(s, ctx); return; } if (s.t !== 2) return; const r = ctx.rng, h = s.hard, l = able(s, 'f'); if (!l.length) { s.t = 1; return; }
    let id, w; if (r.chance(clamp(.46 - h * .58, .03))) { id = null; const x = r.pick(l); id = x[0]; w = r.pick(x[1].filter(w => w.end)); }
    else { const wide = 100 * (1 - h) ** 1.5 + 4, { m } = best(s, 2, 1 + Math.round(h * 6), 7000, () => (r.f() - .5) * wide); id = on(s, m[0])[0]; w = l.find(x => x[0] === id)[1].filter(w => w.end && w.path.at(-1) === m[1]).sort((a, b) => gap(a, m[2]) - gap(b, m[2]))[0]; }
    set(s, id, w, ctx);
  },
  status(s) {
    if (s.go) return null; const a = s.p.some(e => e[0][0] === 'm'), f = s.p.some(e => e[0][0] === 'f'); if (!f) return 'won'; if (!a) return 'lost'; if (s.chain) return null;
    B = BOARD[s.n]; const A = mask(s, 'm'), F = mask(s, 'f'), k = kings(s); if (!(s.t === 1 ? moves(A, F, k, 1, lists[63]) : moves(F, A, k, 2, lists[63]))) return s.t === 1 ? 'lost' : 'won';
    if (s.q < QUIET) return null; const d = drums(s, 'm') - drums(s, 'f'); return d > 0 ? 'won' : d < 0 ? 'lost' : 'draw';      // the lamps are out: whoever has more drums
  },

  boon(s, id, ctx) {
    while (s.go) along(s); s.q = 0; s.sel = null; const i = where(s, id), v = ctx.v; let say;
    if ('mf'.includes(id[0]) && !man(s, id)) {      // he was taken while you were in there
      const B = BOARD[s.n]; if (id[0] === 'f') { this.strike(s, B.N >> 1); say = 'That man was gone already, so another of theirs goes.'; }
      else { for (let j = B.N - 1; j >= 0; j--) if (!on(s, j)) { stand(s, 'm', j); break; } say = 'Your man comes back to the board.'; }
    }
    else if (id[0] === 'f') { const k = man(s, id)[2]; drop(s, id); say = `Their ${k ? 'king' : 'man'} is gone from the board.`; }
    else if (id[0] === 'm') { const e = man(s, id); if (e[2]) { this.strike(s, i); say = 'Your king takes the nearest of theirs.'; } else { e[2] = 1; (v.crown ||= {})[id] = ctx.now; say = 'Your man is crowned, and goes both ways now.'; } }
    else { const me = stand(s, 'm', i); say = man(s, me)[2] ? 'A king of yours stands there.' : 'A man of yours stands there.'; }
    if (s.chain && !(man(s, s.chain) && ways(s, man(s, s.chain)[1]).length)) { s.chain = null; s.run = 0; s.t = 2; } s.sel = s.chain; for (let k = 0; k < 9 && this.status(s) === 'lost'; k++) this.strike(s, Math.max(0, i)); return say;
  },
  /** The nearest of theirs falls. */
  strike(s, i) { const [r, c] = BOARD[s.n].rc[i], far = e => { const [a, b] = BOARD[s.n].rc[e[1]]; return Math.max(Math.abs(a - r), Math.abs(b - c)) - e[2] * .5; }, f = s.p.filter(e => e[0][0] === 'f').sort((a, b) => far(a) - far(b))[0]; if (f) drop(s, f[0]); },
  /** Their man that moved last: the one that took the last of yours, or closed your way. */
  wound(s) { return s.by && man(s, s.by) ? s.by : s.p.find(e => e[0][0] === 'f')?.[0] || nameAt(s, 0); },
  revive(s, id, ctx) {
    while (s.go) along(s); const at = this.wound(s), was = this.status(s), B = BOARD[s.n]; let say;
    if (id === at && id[0] === 'f') { drop(s, id); say = 'Their man was never there'; } else { say = this.boon(s, id, ctx).slice(0, -1); if (was === 'lost' && at[0] === 'f' && man(s, at)) { drop(s, at); say += ', and the one that beat you was never there'; } }
    Object.assign(s, { t: 1, chain: null, go: null, sel: null, run: 0, q: 0, last: [], by: null });
    // men that were taken come back to both sides, until it is a fight again
    const least = s.n === 6 ? 4 : 6, count = k => s.p.filter(e => e[0][0] === k).length, rows = Array.from({ length: 2 * B.w }, (_, i) => i), back = [0, 0];
    const put = k => { const r = k === 'm' ? rows.map(i => B.N - 1 - i) : rows, at = r.find(i => !on(s, i)) ?? B.rc.findIndex((_, i) => !on(s, i)); if (at >= 0) { stand(s, k, at); back[k === 'm' ? 0 : 1]++; } };
    while (count('m') < least) put('m'); while (count('f') < least - 1) put('f');
    for (let k = 0; k < 6; k++) { const st = this.status(s), v = st === 'lost' ? -999 : st === 'won' ? 999 : balance(s, 900); if (v < 10) { if (k > 2 && count('f') > 2) this.strike(s, B.N - 1); else put('m'); } else if (v > 190) put('f'); else break; }
    for (let k = 0; k < 20 && this.status(s); k++) if (this.status(s) === 'won') put('f'); else if (k & 1) this.strike(s, B.N - 1); else put('m');
    const [a, f] = back; return say + (a || f ? `. ${a && f ? 'Men that were taken come back to you both' : a ? (a === 1 ? 'One of your men comes back' : 'Some of your men come back') : 'Some of theirs come back too'}.` : '.');
  },
  stake(s, id) {
    if ('mf'.includes(id[0]) && !man(s, id)) return id[0] === 'f' ? 'another of theirs is gone from the board' : 'your man comes back to the board';
    if (id[0] === 'f') return `the ${man(s, id)?.[2] ? 'king' : 'man'} around you is gone from the board`; if (id[0] === 'm') return man(s, id)?.[2] ? 'your king takes the nearest of theirs' : 'your man is crowned, and goes both ways';
    return BOARD[s.n].top >> where(s, id) & 1 ? 'a king of yours stands on this cell' : 'a man of yours stands on this cell';
  },
  auto(s) {
    if (s.t !== 1 || s.go || this.status(s)) return null; const l = free(s); if (s.chain) { const w = l[0][1].filter(w => w.end).sort((a, b) => b.took.length - a.took.length)[0]; return { type: 'tap', slot: named(s, w.path.at(-1) === man(s, s.chain)[1] ? w.path[0] : w.path.at(-1)) }; }
    const { m } = best(s, 1, 9, 2500), id = on(s, m[0])[0], w = l.find(x => x[0] === id)[1].filter(w => w.end && w.path.at(-1) === m[1])[0], to = m[1] === m[0] ? null : named(s, m[1]);
    return s.sel === id ? { type: 'tap', slot: to || named(s, w.path[0]) } : { type: 'tap', slot: id, to: to || named(s, w.path[0]) };
  },
  /** The keyboard's cursor: up and down go from row to row in a zigzag, left and right from dark cell to dark cell. */
  toward(s, id, dir) { const { w, N } = BOARD[s.n], i = where(s, id), t = dir === 'up' ? i - w : dir === 'down' ? i + w : dir === 'left' ? (i % w ? i - 1 : -1) : i % w < w - 1 ? i + 1 : -1; return i < 0 ? null : t >= 0 && t < N ? nameAt(s, t) : id; },
  sign(g, c, gap) {
    for (const [y, w] of [[800, 380], [560, 310]]) { g.fillStyle = c; rr(g, 500 - w, y - 100, 2 * w, 200, 70); g.fill(); }
    poly(g, [[230, 410], [230, 130], [330, 130], [330, 230], [450, 230], [450, 130], [550, 130], [550, 230], [670, 230], [670, 130], [770, 130], [770, 410]], c);
  },
};
/** How far a way is from taking exactly those men. */
const gap = (w, t) => bits(w.took.reduce((m, i) => m | 1 << i, 0) ^ t);
export default game;
