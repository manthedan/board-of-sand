// The caravan. A walled yard in Assur, and everybody has parked where they liked. Carts and sledges roll only to and fro; the wagon with
// the gold rosette wants to be off, and the gate is on the right.
import { M, clamp, mix, shade, lab, tray, tile, disc, ring, line, poly, rr, rosette, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

/* ---------- the yards ----------
   Baked by tools/gen-caravan.mjs. It parks carts at random, tries every position that can be reached from there, and keeps yards where
   - the shortest way out is known (first figure, a move being one roll of one cart, however far),
   - every cart is needed: take any one away, and the way out gets shorter,
   - somebody who rolls carts about without thinking needs a long time to stumble out,
   - no more than 3500 positions can be reached, so that the way out can be found again from any of them while you wait,
   - no two are much alike.
   One yard: its shortest way out, its side, the row of the gate, the column of the golden wagon, and then the cells (0 to 9, a to z, row by row) where
   the carts of two and of three cells begin that stand across, those that stand upright, and the wells, five lists with a dot between. */
const YARDS = `
56503..a.km. 5651.d.a.lm. 5612l..k.45. 5601.fo.47.. 5510bh..23.. 5512gi.c.4.. 5501cl..3b.. 5531.2.1i.9.
55407..6i.c.9 5532bd..aj.. 55413..9j.d. 6611m.d..5l. 66208r.3.afh..m 6640.d.l.6m. 6631.3.f.1a. 65317.b.5ei..
6511b.h.9g.. 65308..de.7. 6510i..3.4c. 6500i..4bh.3. 6530d.7.6j.. 6520.l.def..8 762024qs..89h.. 7600gv..4co.e.x
7600k.x.in.25.m 7622ak.r.7gq..9 7500n..23cd.4. 7520.m.478eg.. 7530c.7.0ei.. 7530.1.h.089. 7501i..0.37. 7510h.m..34a.
7512ci..9h.. 86317ay..mnq.f. 8640dm..frt.6k. 8521n.2.58eh..9 8611guw.d.5n.6. 853113.6k.d.09. 8640.17f.cdl..0 86424.e.3bn.16.
8641j.9.8lm.ch. 8651cjl.0e.s.i. 8641egjl..7is.. 8502i..bf.47. 9600.kv.27j.356. 96309ev..2hk.g. 961113d.k.5a.j. 9511n..5g.48c.
9600fsv.ix.3o.b.e 9611ky.dv.3abn.. 9641kmu.6e.4dis.. 9621x..bgp.fkn. 96304w..l.3abe. 95103.ag.8f.. 9640i.7d.6n.gl. a64203km..25cs.7.
a641138a..7gs.6n. a6027x.ru.46gi.e. a5425d.2.7fgj.. a653a.q.67hopt.3. a62024.v.1abe.fm. a6502jl.f.8rt.c.b a651248f..ejr.1m.q a611.0r.bdkp.4.
a630.qw.36fgo.8b. a6418l.1f.dest..7 b6423aegv.0.6os.dn. b6318a.3o.07cn.g. b631148cex..amq.n.v b6410ak.d.36r.mn.i b64013..0abcmn.e. b6206sy.2pv.a.bi.
b630sw.8p.1fgho.. b650fm.3.it.01kl. b610w.q.38bfnp.i. b622kvx.0.3bo.6g. b5416d.1.5bcij.. c64128f..46ehimt.7. c612fjlsv.px.45h.c. c611ry.kv.5ho.46d.
c610qsw.l.2a.5ij. c600e.ku.3abs.6d. c65179p.0f.56de.l. c630a.37cpv.0fm.n. c601y..048c.gjk. c6509.c.frs.5k. c6006cey.j.3r.hi. c631arv..7gh.9.q
d612ejmu.1.0ai.l. d6223iy.8r.gk.1b. d62049p..1fgt.2i.n d622mvx.7.dl.45.3 d630dy.28f.5mr.k. d651036.k.58hs.d. d6529jm.e.7lost.6. d6408.c.04fgnq..3
d6201y.38.ben.g.q d64079fu..dq.0hm. d63024eg.9.kln.01m. e601ly.7e.4nr.5d. e6239s.6u.r.be. e610glr..589kt.j. e6410.fu.irs.2. e602g.v.48dk.fim.
e64009e.i.57q.l.c e630au..68q.9m. e6308o.x.6akm.. e601eir..37abp..t e6028dgmouw..4s.0f. e6414..23eghrst.. f601eu..35gst.7kl. f64017ay.cv.9gk.h.
f6302f.7u.et.blm. f6301d.37x.al.bk. f610dfswy.0j.34co.5. f6403cg.7.5f.e. f6210ly.3.69a.hk.j f6313ace.o.02l.m. f6407u.3j.09bqrt.g. f6302x.8eu.hlm.0.b
f6100rwy.c.24gp.. g651gk..6dmr.2in.7 g64106.2k.8ar.cn. g602jmy.f.458q.l. g641dfk.3.02r.ch. g6434gm.6v.3fjkt.i. g64213gi..5mp.8.a g6208.1x.5epq.fgh.
g620r.6.9aeijq.. h611gkx.1.49m.dn. h630q.2c.0abnps.9. h61202lu..47jr.k. h6514fko.9.01cdhrt.. h6217rx.2.56k.9ahi. h640k.07.adnqs.6. h6218i.rw.fkp.0a.
h640g.0.568mqt.f. i6418ad.3.1fgi.0h. i6313d.qu.259i.0a.z i6213o.9q.26fg.h. i6203a.pw.2efhmt.. i61202dvy.r.56fj.4i. i6203.lv.19st.8. i610jx.u.48cht.9.
i613m.2rw.8cfk.5. j641cfm.8.0bos.l. j621.2rx.059chq.a. j600g.qv.2456efn.d. j601cmow..03lt.45e. j62208s.x.7clq.4bj. j630ax.d.3gl.hk. j62017i.r.04eq.5.
j6101dfru.x.3bkn.c.
`;

const A36 = '0123456789abcdefghijklmnopqrstuvwxyz', at36 = c => A36.indexOf(c);
/** A line of the list as a yard: a[i] = [upright?, row or column, length], p[i] = where it stands on that line, w = the wells. The first cart is the golden one. */
export function open(line) {
  const [k, n, r, c] = [...line].map(at36), a = [[0, r, 2]], p = [c], w = []; line.slice(4).split('.').forEach((l, g) => { for (const x of l) { const i = at36(x), C = i % n, R = (i / n) | 0; if (g === 4) w.push(i); else { const up = g >> 1; a.push([up, up ? C : R, 2 + (g & 1)]); p.push(up ? R : C); } } });
  return { k, n, a, p, w };
}
export function pack({ k, n, a, p, w }) {
  const l = ['', '', '', '', '']; a.forEach(([up, q, len], i) => { if (i) l[up * 2 + len - 2] += A36[up ? p[i] * n + q : q * n + p[i]]; }); for (const x of w) l[4] += A36[x];
  return A36[k] + n + a[0][1] + p[0] + l.map(x => [...x].sort().join('')).join('.');
}
const cellOf = (s, i, k, p = s.p[i]) => { const [up, q] = s.a[i]; return up ? (p + k) * s.n + q : q * s.n + p + k; };

/* ---------- every way there is ---------- */
const ROOM = 1 << 16, table = new Int32Array(ROOM), codes = new Int32Array(ROOM), from = new Int32Array(ROOM);
/** Every position that can be reached, nearest first, until the golden wagon can leave (or all of them, if `all`; never more than `most`).
    Null: the wagon can never leave. { path: [[cart, where to] ...], or with `all`: codes, count, read, next }. fixed: a cart that cannot roll. */
export function search(s, { all = false, most = 40000, fixed = -1 } = {}) {
  const { n } = s, carts = s.a.map((_, i) => i).filter(i => s.p[i] >= 0), K = carts.length, up = carts.map(i => s.a[i][0]), q = carts.map(i => s.a[i][1]), len = carts.map(i => s.a[i][2]), mul = [], many = []; let m = 1;
  for (let j = 0; j < K; j++) { mul.push(m); many.push(n - len[j] + 1); m *= many[j]; } if (m > 2 ** 31) return null;
  const board = new Uint8Array(n * n), posts = new Uint8Array(n * n), P = new Int8Array(K), step = up.map(u => (u ? n : 1)), foot = up.map((u, j) => (u ? q[j] : q[j] * n)); for (const x of s.w) posts[x] = 1;
  const read = code => { for (let j = K - 1; j >= 0; j--) { P[j] = Math.floor(code / mul[j]); code -= P[j] * mul[j]; } return P; };
  const lay = () => { board.set(posts); for (let j = 0; j < K; j++) for (let k = 0, c = foot[j] + P[j] * step[j]; k < len[j]; k++, c += step[j]) board[c] = 1; };
  const free = () => { for (let c = P[0] + 2; c < n; c++) if (board[foot[0] + c]) return false; return true; };
  let mask = 1023; table.fill(-1, 0, mask + 1); let count = 0;
  const put = (code, back) => {
    let h = Math.imul(code, 0x9E3779B1) >>> 7 & mask; while (table[h] >= 0) { if (codes[table[h]] === code) return; h = h + 1 & mask; } if (count >= most || count >= ROOM / 2) return;
    table[h] = count; codes[count] = code; from[count++] = back;
    if (count * 2 > mask) { mask = mask * 2 + 1; table.fill(-1, 0, mask + 1); for (let i = 0; i < count; i++) { let g = Math.imul(codes[i], 0x9E3779B1) >>> 7 & mask; while (table[g] >= 0) g = g + 1 & mask; table[g] = i; } }
  };
  put(carts.reduce((c, i, j) => c + s.p[i] * mul[j], 0), -1); const stuck = carts.indexOf(fixed);
  for (let h = 0; h < count; h++) {
    const code = codes[h]; read(code); lay();
    if (!all && free()) { const path = [[0, n - 1]]; for (let i = h; from[i] >= 0; i = from[i]) { let d = codes[i] - codes[from[i]], j = K - 1; while (Math.abs(d) < mul[j]) j--; path.unshift([carts[j], (read(codes[i]), P[j])]); } return { path, count }; }
    for (let j = 0; j < K; j++) {
      if (j === stuck) continue; const c = foot[j] + P[j] * step[j];
      for (let p = P[j] - 1, x = c - step[j]; p >= 0 && !board[x]; p--, x -= step[j]) put(code - (P[j] - p) * mul[j], h);
      for (let p = P[j] + 1, x = c + len[j] * step[j]; p < many[j] && !board[x]; p++, x += step[j]) put(code + (p - P[j]) * mul[j], h);
    }
  }
  return all ? { count, full: count >= most, codes: codes.slice(0, count), read, out: code => (read(code), lay(), free()), mul, many, step, foot, len, K, board, P, carts } : null;
}

const YARD = YARDS.trim().split(/\s+/).filter(Boolean).map(l => ({ l, k: at36(l[0]) }));

/* ---------- the rules ----------
   s.p[i]: the first cell of cart i on its line, -1 when it has been lifted out; the golden wagon is out of the gate at n - 1. s.l: what each cart carries, a capital
   if its board lies at the far end. s.f: a cart with a broken wheel (-1: none). s.k: the fewest rolls it takes, 0 when nobody knows any more. s.m: rolls so far.
   s.u: every roll there was, two signs each (which cart, where from). */
const gone = (s, i) => s.p[i] < 0, out = s => s.p[0] === s.n - 1;
function ground(s) { const b = Array(s.n * s.n).fill(-1); for (const x of s.w) b[x] = 99; s.a.forEach(([, , len], i) => { if (!gone(s, i)) for (let k = 0; k < len; k++) if (i || s.p[0] + k < s.n) b[cellOf(s, i, k)] = i; }); return b; }
/** Is the way to the gate free? */
const clear = (s, b = ground(s)) => { for (let c = s.p[0] + 2; c < s.n; c++) if (b[s.a[0][1] * s.n + c] >= 0) return false; return true; };
/** How far cart i can go: [first, last place]. */
function reach(s, i, b = ground(s)) { const { n } = s, [, , len] = s.a[i], p = s.p[i]; if (gone(s, i) || i === s.f || !i && out(s)) return [p, p]; let lo = p, hi = p; while (lo > 0 && b[cellOf(s, i, -1, lo)] < 0) lo--; while (hi + len < n && b[cellOf(s, i, len, hi)] < 0) hi++; return [lo, !i && hi === n - 2 ? n - 1 : hi]; }
/** The first thing that stands in front of the golden wagon. */
const barrier = s => { const b = ground(s); for (let c = s.p[0] + 2; c < s.n; c++) { const i = b[s.a[0][1] * s.n + c]; if (i >= 0) return i; } return -1; };
function move(s, i, to) {
  const at = s.p[i]; if (!i && to >= s.n - 2) to = s.n - 1; if (to === at) return false; const l = s.u.slice(-2);
  if (l && at36(l[0]) === i) { if (at36(l[1]) === to) { s.u = s.u.slice(0, -2); s.m--; } } else { s.u = (s.u + A36[i] + A36[at]).slice(-400); s.m++; }      // the same cart twice running is one roll
  s.p[i] = to; s.sel = i; return true;
}
const memo = new Map(), keyOf = s => s.n + '/' + s.a.map((a, i) => a.join('') + ':' + s.p[i]).join(' ') + '/' + s.w + '/' + s.f;
/** The next roll on a shortest way out: [cart, where to], or null. */
function next(s) {
  const k = keyOf(s); if (memo.has(k)) return memo.get(k); const g = search(s, { fixed: s.f }); if (memo.size > 2000) memo.clear(); if (!g) { memo.set(k, null); return null; }
  const c = { ...s, p: s.p.slice() }; for (const [i, to] of g.path) { memo.set(keyOf(c), [i, to]); c.p[i] = to; } return g.path[0];
}

/* ---------- a deal ---------- */
/** Seconds a person needs for a yard of k rolls; see HAND in tools/effort.mjs. */
const slow = k => 1.6 * k + .28 * k * k;
const TWO = 'jbcsf', THREE = 'lwmlm';
function dress(rng, s) { const two = rng.shuffle([...TWO]), three = rng.shuffle([...THREE]); let a = 0, b = 0, bull = 0; s.l = s.a.map(([, , len], i) => { if (!i) return 'g'; let k = len === 2 ? two[a++ % two.length] : three[b++ % three.length]; if (k === 'c' && a > 5 || k === 'w' && bull++) k = len === 2 ? 'b' : 'l'; return rng.chance(.5) && k !== 'm' ? k.toUpperCase() : k; }).join(''); return s; }
function stand(rng, y) {
  const s = open(y.l); if (rng.chance(.5)) { const { n } = s; s.a = s.a.map(([up, q, len], i) => { if (up) s.p[i] = n - len - s.p[i]; return up ? [up, q, len] : [up, n - 1 - q, len]; }); s.w = s.w.map(x => (n - 1 - ((x / n) | 0)) * n + x % n); }      // upside down it is another yard
  return dress(rng, { n: s.n, a: s.a, p: s.p, w: s.w, l: '', f: -1, sel: -1, k: s.k, m: 0, u: '' });
}
function deal(rng, hard) { const t = 18 * 6 ** hard * Math.exp((rng.f() - .5) * .36); let d = 1e9; for (const y of YARD) d = Math.min(d, Math.abs(Math.log(slow(y.k) / t))); return stand(rng, rng.pick(YARD.filter(y => Math.abs(Math.log(slow(y.k) / t)) < d + 1e-6))); }

/* ---------- how it rolls ----------
   Nothing of this is in the board. v.drag is the cart under a finger; v.roll says for every cart where it was last seen and since when it is on its way. */
const PAD = 62, WHEEL = .185, BOARD = .70, OUT = .62, geom = s => grid0(s.n), grids = new Map(), grid0 = n => { let G = grids.get(n); if (!G) grids.set(n, G = { n, c: (1000 - 2 * PAD) / n }); return G; };
/** Where cart i is seen, in cells along its line. */
const goal = (s, i) => (!i && out(s) ? s.n - 2 + OUT : s.p[i]);
function spot(s, i, v, now) {
  const to = goal(s, i); if (!v || now === undefined) return to; if (v.drag?.i === i) return v.drag.at; const R = v.roll ||= {}; let r = R[i];
  if (!r || v.calm) { R[i] = { to, from: to, t0: -1e9, dur: 1, x: to }; return to; }
  if (r.to !== to) { const far = Math.abs(to - r.x); r = R[i] = { to, from: r.x, t0: now, dur: r.quick ? 60 + 110 * Math.min(1, far * 2) : 120 + 62 * far + (!i && out(s) ? 120 : 0), x: r.x }; v.till = Math.max(v.till || 0, now + r.dur + 230); }
  const t = now - r.t0, p = clamp(t / r.dur), q = clamp((t - r.dur) / 190), d = to - r.from; r.x = r.from + d * (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2) - Math.sign(d) * (q > 0 && q < 1 ? Math.sin(Math.PI * q) * (1 - q) * Math.min(.05, Math.abs(d) * .3) : 0); return r.x;
}
/** How far the gate stands open. */
function gate(s, v, now) { const to = out(s) || clear(s) ? 1 : 0; if (!v || now === undefined) return to; let g = v.gate; if (!g || v.calm) { v.gate = { to, from: to, t0: -1e9 }; return to; } if (g.to !== to) { g = v.gate = { to, from: g.x ?? g.to, t0: now }; v.till = Math.max(v.till || 0, now + 520); } const p = clamp((now - g.t0) / 480), e = 1 - (1 - p) ** 3; return g.x = g.from + (to - g.from) * (to ? e + .06 * Math.sin(Math.PI * p) * (1 - p) : e); }
const CRANE = 1250, smooth = p => { p = clamp(p); return p * p * (3 - 2 * p); };
/** In the round: how deep the yard lies, how high the sill of the gate; in cells: the deck, and the board on it. The golden wagon climbs over the sill as it leaves. */
const DOWN = -42, SILL = 9, LOAD = .262, BED = .335, lift = (s, i, at) => (i ? 0 : 38 * smooth((at - s.n + 1.92) / .48));

/* ---------- colours ---------- */
const looks = new Map(), WOOD = '#8a5a34';
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const near = c => { const p = lab(pal.tint), q = lab(c); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < .1; }, blue = near(M.lapis);
  o = { floor: mix(mix(pal.cell, M.shell, pal.dark ? .16 : .05), M.bitumen, pal.dark ? .20 : .22), floor2: mix(pal.cell, M.bitumen, pal.dark ? .30 : .34), rut: mix(pal.bg, pal.tint, .25), wall: mix(mix(pal.tint, M.jasper, .45), M.shell, .52), wall2: mix(mix(pal.tint, M.jasper, .45), M.bitumen, .45), wood: mix(WOOD, M.shell, .12), wood2: mix(WOOD, M.bitumen, .45), wheel: mix(WOOD, M.shell, .26), iron: mix(WOOD, M.bitumen, .7),
    royal: blue ? mix(M.carnelian, M.bitumen, .1) : mix(M.lapis, M.shell, .06), gold: M.gold, tints: ['jasper', 'turquoise', 'slate', 'rose', 'malachite', 'amethyst', 'shell', 'carnelian'].map(k => M[k]).filter(c => !near(c)).map(c => mix(c, WOOD, .34)), clay: mix(M.jasper, M.shell, .3), clay2: mix(M.jasper, M.bitumen, .3), cloth: [mix(M.carnelian, M.bitumen, .12), mix(M.amethyst, M.shell, .1), mix(M.malachite, M.shell, .12)], reed: mix(M.jasper, M.shell, .52), stone: mix(mix(M.shell, M.jasper, .20), M.bitumen, .10), lion: mix(M.jasper, M.shell, .55), water: M.turquoise, band: blue ? M.turquoise : M.lapis, bronze: mix(M.jasper, M.shell, .12), pale: mix(WOOD, M.shell, .68), copper: mix(M.jasper, M.bitumen, .25), log: mix(M.jasper, M.bitumen, .38), crown: blue ? M.carnelian : M.lapis, woods: [mix(WOOD, M.shell, .12), mix(WOOD, M.shell, .34), mix(WOOD, M.bitumen, .22), mix(WOOD, M.carnelian, .3)], road: mix(mix(pal.cell, M.jasper, .25), M.shell, .42) };
  looks.set(pal.tint, o); return o;
}
const NAMES = { g: 'the golden wagon', j: 'the cart with the jars', b: 'the cart with the bales', c: 'the cart with the lion', s: 'the cart with the sacks', f: 'the cart with the figs', l: 'the sledge with the cedar logs', w: 'the sledge with the winged bull', m: 'the long cart' };
const kind = (s, i) => (i && i === s.f ? s.a[i][2] > 2 ? 'y' : 'x' : s.l[i].toLowerCase()), seat = (s, i) => (s.l[i] === 'm' ? 1 : s.l[i] !== s.l[i].toLowerCase() ? s.a[i][2] - 1 : 0);      // the cell of the cart its board lies on

/* ---------- a cart, flat ----------  Drawn along x, a cell 1000 wide, its board round (0, 0). */
function cartFlat(g, s, i, L, spin = 0) {
  const len = s.a[i][2], k = kind(s, i), at = seat(s, i), x0 = -500 - 1000 * at, W = 1000 * len, big = fine(g, 100, 3), gold = !i;
  for (const x of len === 2 ? [280, 1720] : [280, 1500, 2720]) for (const y of [-1, 1]) { if (i === s.f && y > 0 && x === 280) continue; g.fillStyle = L.iron; rr(g, x0 + x - 190, y * 415 - 62, 380, 124, 34); g.fill(); if (big) { g.fillStyle = L.wheel; rr(g, x0 + x - 165, y * 415 - 38, 330, 76, 20); g.fill(); g.fillStyle = L.iron; const q = ((spin / (2 * WHEEL) % 1) + 1) % 1; g.fillRect(x0 + x - 165 + q * 300, y * 415 - 38, 30, 76); } }
  g.fillStyle = gold ? M.gold : L.iron; rr(g, x0 + 40, -372, W - 80, 744, 60); g.fill(); g.fillStyle = gold ? L.royal : L.wood; rr(g, x0 + 74, -338, W - 148, 676, 36); g.fill();
  if (big && !gold) { g.fillStyle = mix(L.wood, M.bitumen, .22); for (const y of [-170, 0, 170]) g.fillRect(x0 + 80, y - 9, W - 160, 18); }
  if (gold) { disc(g, 1000, 0, 318, mix(M.gold, M.bitumen, .72)); rosette(g, 1000, 0, 300, M.gold, L.royal); }
  const cells = Array.from({ length: len }, (_, c) => c - at).filter(c => c); if (k === 'l') { const a = Math.min(...cells) * 1000 - 430; for (const y of [-225, -75, 75, 225]) { g.fillStyle = L.iron; rr(g, a, y - 72, 1860, 144, 60); g.fill(); g.fillStyle = mix(M.jasper, M.shell, .16 + (y > 0 ? .1 : 0)); rr(g, a + 18, y - 54, 1824, 108, 48); g.fill(); } for (const x of [430, 1430]) { g.fillStyle = L.reed; g.fillRect(a + x - 28, -300, 56, 600); } }
  else if (k === 'w') { const a = Math.min(...cells) * 1000, d = mix(L.stone, M.bitumen, .42), p = (l, c) => poly(g, l.map(([x, y]) => [a + x, y]), c); g.fillStyle = L.stone; rr(g, a - 440, -315, 1880, 630, 70); g.fill();      // the winged bull on his side
    g.fillStyle = d; rr(g, a - 290, -50, 1000, 200, 95); g.fill(); for (const x of [-270, -90, 420, 590]) { rr(g, a + x, 60, 84, 210, 34); g.fill(); } p([[540, 60], [820, -150], [960, -60], [700, 130]], d); disc(g, a + 960, -90, 130, d); p([[-370, -255], [430, -215], [600, 0], [-180, -40]], L.crown); g.fillStyle = L.crown; rr(g, a + 850, -290, 220, 110, 20); g.fill(); g.fillStyle = M.bitumen; rr(g, a + 900, 0, 170, 160, 30); g.fill(); }
  else if (!gold) cells.forEach((c, e) => loadFlat(g, k === 'm' ? (e ? 'j' : 's') : k === 'y' ? (e ? 'x' : 's') : k, c * 1000, L));
}
function loadFlat(g, k, x, L) {
  const dark = M.bitumen, ox = [[-150, -150], [150, -150], [-150, 150], [150, 150]]; if (k === 'x') { disc(g, x, 0, 320, L.cloth[0]); disc(g, x, 0, 262, L.pale); poly(g, [[x + 20, 0], [x + 330, -120], [x + 250, -30], [x + 330, 40], [x + 240, 90], [x + 290, 190]], L.wood); disc(g, x, 0, 80, L.iron); return; }
  if (k === 'j') for (const [a, b] of ox) { disc(g, x + a, b, 138, dark); disc(g, x + a, b, 116, L.clay); disc(g, x + a, b, 58, dark); }
  else if (k === 'b') for (const y of [-160, 0, 160]) { g.fillStyle = dark; rr(g, x - 310, y - 76, 620, 152, 60); g.fill(); g.fillStyle = L.cloth[y ? (y > 0 ? 2 : 0) : 1]; rr(g, x - 290, y - 58, 580, 116, 46); g.fill(); g.fillStyle = L.reed; g.fillRect(x - 160, y - 58, 36, 116); g.fillRect(x + 124, y - 58, 36, 116); }
  else if (k === 'c') { g.fillStyle = dark; rr(g, x - 310, -310, 620, 620, 40); g.fill(); for (let q = 0; q < 12; q++) disc(g, x + 165 * Math.cos(q * Math.PI / 6), 165 * Math.sin(q * Math.PI / 6), 70, L.clay2); disc(g, x, 0, 150, L.lion); disc(g, x - 52, -30, 24, dark); disc(g, x + 52, -30, 24, dark); poly(g, [[x - 40, 40], [x + 40, 40], [x, 84]], dark); g.fillStyle = L.wheel; for (const e of [-290, -145, 0, 145, 290]) g.fillRect(x + e - 14, -310, 28, 620); }
  else if (k === 's') for (const [a, b] of [[-130, -140], [150, -100], [-60, 120], [180, 170]]) { disc(g, x + a, b, 172, dark); disc(g, x + a, b, 150, L.reed); disc(g, x + a, b, 40, L.clay2); }
  else for (let q = 0; q < 9; q++) { const a = (q % 3 - 1) * 200, b = ((q / 3 | 0) - 1) * 200; disc(g, x + a, b, 100, dark); disc(g, x + a, b, 82, q % 2 ? L.cloth[1] : L.cloth[0]); }
}

const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], num = n => NUM[n] || String(n), low = n => num(n).toLowerCase();
export default {
  id: 'caravan', name: 'The caravan', age: 'Assur, about 1900 BC',
  rule: 'Drag a cart to and fro along its line, or tap it. Let the golden wagon out through the gate.',
  boonRule: 'Win inside a cart and a crane lifts it out of the yard; win inside the golden wagon and the first cart in its way is lifted out.',
  keys: ['left', 'right', 'up', 'down', 'space', 'enter', 'z'], drag: true, noTween: true, dusk: .22,
  sign(g, ink, gap) {
    g.fillStyle = ink; rr(g, 130, 300, 740, 300, 40); g.fill(); g.fillStyle = gap; rosette(g, 660, 450, 120, gap, ink); g.fillRect(220, 370, 220, 44); g.fillRect(220, 480, 220, 44);
    for (const x of [300, 700]) { disc(g, x, 680, 150, gap); disc(g, x, 680, 122, ink); disc(g, x, 680, 34, gap); }
  },

  init(rng, { hard }) { return deal(rng, hard); },
  /** One cart stands in the way. */
  near(rng, { hard }) {
    for (;;) { const s = deal(rng, hard * .7), g = search(s); let best = null; for (const [i, to] of g.path) { const b = ground(s); let k = 0, j = -1; for (let c = s.p[0] + 2; c < s.n; c++) { const x = b[s.a[0][1] * s.n + c]; if (x >= 0 && x !== j) { k++; j = x; } } if (k === 1 && j < 99) best = { s: { ...s, p: s.p.slice() }, home: 'c' + j }; if (i || to < s.n - 1) s.p[i] = to; } if (best) return best; }
  },
  /** One cart has a broken wheel, and there is no way out while it stands there. */
  sealed(rng, { hard }) { for (;;) { const s = deal(rng, Math.min(.8, hard)), l = rng.shuffle(s.a.map((_, i) => i).slice(1)); for (const i of l.slice(0, 3)) if (!search(s, { fixed: i })) { s.f = i; return { s, key: 'c' + i }; } } },
  shut(s) { return s.f < 0 || out(s) || next(s) ? null : 'c' + s.f; },

  slots(s, pal, v, now) {
    const G = geom(s), L = look(pal), S = G.c * BOARD, l = []; let t = 0;
    s.a.forEach(([up, q], i) => { const tint = i ? L.tints[t++ % L.tints.length] : L.royal; if (gone(s, i)) return; const c = PAD + (spot(s, i, v, now) + seat(s, i) + .5) * G.c - S / 2, d = PAD + (q + .5) * G.c - S / 2; l.push({ id: 'c' + i, x: up ? d : c, y: up ? c : d, s: S, tint, label: i === s.f ? 'the cart with a broken wheel' : NAMES[kind(s, i)] }); }); return l;
  },
  /** While a cart rolls, a gate swings or the crane is at work. */
  live(s, v, now) {
    if (v.map === null) return false; if (v.drag && now - v.drag.t > 5000) this.let(s, v, now); for (let i = 0; i < s.a.length; i++) if (!gone(s, i)) spot(s, i, v, now); gate(s, v, now);
    return !!v.drag || now < (v.till || 0) || !!v.no && now - v.no.t0 < 330 || !!v.crane && now - v.crane.t0 < CRANE;
  },
  /** The finger is gone: the cart settles where it belongs. */
  let(s, v, now) { const d = v.drag; if (!d) return; v.drag = null; v.grip = false; (v.roll ||= {})[d.i] = { to: NaN, from: d.at, x: d.at, t0: now, dur: 1, quick: true }; v.till = Math.max(v.till || 0, now + 420); },
  shake: (v, i, now) => (v?.no?.i === i && !v.calm ? Math.sin(clamp((now - v.no.t0) / 330) * 19) * 26 * (1 - clamp((now - v.no.t0) / 330)) : 0),

  base(g, s, pal, v, now) {
    const G = geom(s), L = look(pal), r = s.a[0][1], y = PAD + r * G.c, e = gate(s, v, now); if (g.carve) return this.base3(g, s, pal, L, G, e, now); tray(g, pal);
    g.fillStyle = L.wall2; g.fillRect(18, 18, 964, 964); if (fine(g, 40, 5)) { g.fillStyle = L.wall; const w = 40; for (let q = 28; q < 960; q += 2 * w) { g.fillRect(q, 24, w, 26); g.fillRect(q, 950, w, 26); g.fillRect(24, q, 26, w); if (q + w < y || q > y + G.c) g.fillRect(950, q, 26, w); } }
    g.fillStyle = pal.bg; g.fillRect(PAD - 6, PAD - 6, 1012 - 2 * PAD, 1012 - 2 * PAD); for (let i = 0; i < s.n * s.n; i++) { const c = i % s.n, q = (i / s.n) | 0; tile(g, PAD + c * G.c + 3, PAD + q * G.c + 3, G.c - 6, G.c - 6, (c + q) % 2 ? L.floor : L.floor2, i, 8); }
    if (fine(g, G.c, 24)) { g.fillStyle = L.rut; fade(g, .4, () => { for (const d of [-.36, .36]) g.fillRect(PAD, y + G.c * (.5 + d) - 5, 1000 - PAD, 10); }); }
    g.fillStyle = L.floor; g.fillRect(1000 - PAD - 4, y + 3, PAD + 4, G.c - 6); for (const q of [-1, 1]) { const h = G.c * .5 * (1 - e * .82); g.fillStyle = M.bitumen; g.fillRect(956, q < 0 ? y : y + G.c - h, 26, h); g.fillStyle = M.gold; g.fillRect(962, (q < 0 ? y : y + G.c - h) + 3, 14, h - 6); }
    for (const x of s.w) { const X = PAD + (x % s.n + .5) * G.c, Y = PAD + (((x / s.n) | 0) + .5) * G.c; disc(g, X, Y, G.c * .42, M.bitumen); disc(g, X, Y, G.c * .39, L.stone); disc(g, X, Y, G.c * .27, M.bitumen); disc(g, X, Y, G.c * .25, L.water); if (fine(g, G.c, 40)) ring(g, X, Y, G.c * .14, 4, mix(L.water, M.shell, .5)); }
    this.tally(g, s, mix(L.wall2, M.shell, .55));
  },
  /** How often something has rolled, as they wrote it: a wedge for each, a hook for ten. */
  tally(g, s, color, y = 969, k0 = 1) {
    let x = PAD + 20; const h = 19 * k0, m = Math.min(s.m, 99); if (!fine(g, 30, 5)) return; for (let k = 0; k < Math.floor(m / 10); k++, x += 36) poly(g, [[x + 26, y - h], [x, y], [x + 26, y + h], [x + 15, y]], color); if (m > 9) x += 8;
    for (let k = 0; k < m % 10; k++, x += k % 3 ? 21 : 30) poly(g, [[x - 9, y - h], [x + 9, y - h], [x + 2.4, y - h * .3], [x + 2, y + h], [x - 2, y + h], [x - 2.4, y - h * .3]], color);
  },
  frame(g, s, i, slot, dx, draw) { const k = geom(s).c / slot.s; g.save(); g.translate(500, 500); if (s.a[i][0]) g.rotate(Math.PI / 2); g.scale(k, k); g.translate(dx, 0); draw(); g.restore(); },
  cell(g, s, slot, pal, v, now) {
    const i = +slot.id.slice(1), L = look(pal), at = spot(s, i, v, now), dx = this.shake(v, i, now); if (g.carve) { this.cart3(g, s, i, L, slot.tint, at, dx, slot.s, 1000 / slot.s, lift(s, i, at), v?.keys && s.sel === i); g.top = (DOWN + BED * geom(s).c + lift(s, i, at)) * 1000 / slot.s; return; }
    if (v?.keys && s.sel === i) this.frame(g, s, i, slot, dx, () => { g.fillStyle = M.shell; const len = s.a[i][2]; rr(g, -545 - 1000 * seat(s, i), -525, 1000 * len + 90, 1050, 120); g.fill(); });
    this.frame(g, s, i, slot, dx, () => cartFlat(g, s, i, L, at)); g.fillStyle = mix(slot.tint, M.bitumen, .5); g.fillRect(-10, -10, 1020, 1020); g.fillStyle = slot.tint; g.fillRect(24, 24, 952, 952);
  },
  face(g, s, slot, pal) { const i = +slot.id.slice(1), t = slot.tint; if (g.carve) { g.top = (DOWN + (BED + .02) * geom(s).c) * 1000 / slot.s; return; } const c = mix(t, lab(t)[0] < .6 ? M.shell : M.bitumen, .5); if (i && fine(g, 200, 5)) { g.strokeStyle = c; g.lineWidth = 40; rr(g, 250, 250, 500, 500, 30); g.stroke(); } else if (!i) rosette(g, 500, 500, 300, M.gold, t); },
  over(g, s, pal, v, now = 0) {
    const c = v?.crane; if (!c || now - c.t0 > CRANE || v.calm) return; const t = (now - c.t0) / CRANE, G = geom(s), L = look(pal); if (g.carve) return this.crane3(g, c, t, L, G, s);
    const o = { ...s, a: c.a, p: c.p, l: c.l, f: c.f }, [up, q] = c.a[c.i], x = PAD + (c.p[c.i] + seat(o, c.i) + .5) * G.c, y = PAD + (q + .5) * G.c, S = G.c * BOARD * (1 + .35 * Math.min(1, t * 1.6)); g.save(); g.translate((up ? y : x) - S / 2, (up ? x : y) - S / 2 - 420 * t * t); g.scale(S / 1000, S / 1000); fade(g, clamp((1 - t) * 2.4), () => this.frame(g, o, c.i, { s: G.c * BOARD }, 0, () => cartFlat(g, o, c.i, L, 0))); g.restore();
  },
  /** The yard in the round: flagstones, a wall with merlons, towers, and the gate with its two leaves. */
  base3(g, s, pal, L, G, e, now = 0) {
    const { n, c: C } = G, r = s.a[0][1], a = PAD, b = 1000 - PAD, w = .085 * C, mid = k => a + (k + .5) * C, brick = L.wall, band = L.band, S = (name, x, y, o) => g.solid(made('caravan ' + name), { x, y, s: C, z: DOWN, ...o });
    g.fillStyle = mix(L.floor2, M.bitumen, .6); g.at(-60, 60 + DOWN - 6); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    for (let i = 0; i < n * n; i++) { const x = i % n, y = (i / n) | 0, q = (x * 7 + y * 5 + x * y) % 12; S((y === r ? 'rut ' : 'flags ') + q % 3, mid(x), mid(y), { turn: y === r ? (q & 1) * Math.PI : (q >> 2) * Math.PI / 2, color: y === r ? L.road : (x + y) % 2 ? L.floor : L.floor2 }); }
    for (let k = 0; k < n; k++) { S('wall', mid(k), a - w, { color: brick, rim: band }); S('wall', mid(k), b + w, { turn: Math.PI, kz: .62, color: brick, rim: band }); S('wall', a - w, mid(k), { turn: Math.PI / 2, color: brick, rim: band }); if (k !== r) S('wall', b + w, mid(k), { turn: -Math.PI / 2, color: brick, rim: band }); }
    for (const [x, y, kz] of [[a - w, a - w, 1], [b + w, a - w, 1], [a - w, b + w, .7], [b + w, b + w, .7]]) S('tower', x, y, { kz, color: brick, rim: band });
    const y0 = a + r * C, y1 = y0 + C, x1 = b + w; g.fillStyle = L.floor; [[b - 2, 12, .3], [b + 12, 14, .66], [b + 26, PAD - 26, 1]].forEach(([x, W, k]) => { g.at(DOWN, k * (SILL - DOWN)); g.fillRect(x, y0 + 2, W, C - 4); }); g.at(SILL, 3); for (const x of [964, 980]) poly(g, [[x, 0], [x + 7, 0], [x + 17, C * .15], [x + 7, C * .3], [x, C * .3], [x + 10, C * .15]].map(([x, y]) => [x, y0 + C * .35 + y]), M.gold); g.at();
    for (const [y, q] of [[y0, 1], [y1, -1]]) { S('tower', x1, y - q * .135 * C, { kz: 1.12, color: brick, rim: M.gold }); g.solid('flame', { x: x1, y: y - q * .135 * C, s: C * (.24 + .16 * clamp(e)), z: DOWN + .66 * 1.12 * C, color: M.gold }); S('leaf', x1 - 2, y + q * 3, { turn: -q * (Math.PI / 2 + Math.PI / 2 * e), color: L.wood2, rim: L.bronze }); }
    for (const x of s.w) { const X = mid(x % n), Y = mid((x / n) | 0); S('well', X, Y, { color: L.stone, rim: L.wood }); g.at(DOWN, .10 * C); disc(g, X, Y, C * .31, L.water); g.at(); }
    if (s.m) { const w = Math.min(s.m, 99), W = Math.floor(w / 10) * 36 + (w > 9 ? 8 : 0) + (w % 10) * 24 + 40; g.fillStyle = L.clay; g.at(6, 14); rr(g, PAD - 2, 966, W, 30, 9); g.fill(); g.at(19, 4); this.tally(g, s, mix(L.clay2, M.bitumen, .5), 981, .56); g.at(); }
  },
  /** Cart i, drawn in units of a cell with the middle of its board at 500, 500. Z: how many units of height there are to one of the board; up: how far it hangs in the air. */
  cart3(g, s, i, L, tint, at, dx, size, Z, up, chosen) {
    const G = geom(s), C = G.c, [turned, , len] = s.a[i], k = kind(s, i), seated = seat(s, i), x0 = -1000 * seated, z = u => (DOWN + u * C + up) * Z, S = (name, x, y, u, o) => g.solid(made('caravan ' + name), { x: x0 + x * 1000, y: y * 1000, z: z(u), s: 1000, ...o }), flat = turned ? Math.PI / 2 : 0;
    this.frame(g, s, i, { s: size }, dx, () => {
      const sled = k === 'l' || k === 'w', gold = !i, w = gold ? M.gold : L.copper; if (sled) { S('sledge', 0, 0, -.02, { color: L.woods[i % 4], rim: L.iron }); const n = 5, W = len - .24; for (let q = 0; q < n; q++) { const x = (((q * W / n - at * .5) % W) + W) % W; S('roller', -.38 + x, 0, .058, { turn: Math.PI / 2, tilt: at * .5 / .058, color: L.wheel }); } }
      else { S(gold ? 'royal' : 'cart ' + len, 0, 0, 0, { color: gold ? L.royal : L.woods[i % 4], rim: gold ? M.gold : L.iron }); for (const x of len === 2 ? [.28, 1.72] : [.28, 1.5, 2.72]) for (const y of [-1, 1]) if (i !== s.f || y > 0 || x !== .28) S('wheel', x - .5, y * .415, .185, { turn: Math.PI / 2, tilt: at / .185, color: L.wheel, rim: w }); }
      if (chosen) for (let q = 0; q < len; q++) g.solid(made('vessels halo'), { x: x0 + q * 1000, y: 0, s: 900, z: z(.02), color: M.shell, glow: 1.2 });
      const cells = Array.from({ length: len }, (_, c) => c).filter(c => c !== seated), first = cells[0], T = { turn: flat }, load = (l, x) => {
        if (l === 'x') { S('broken', x, 0, LOAD, { turn: flat - .3, color: L.pale, rim: L.cloth[0] }); return; }
        if (l === 'j') S('jars', x, 0, LOAD, { ...T, color: L.clay, rim: L.clay2 }); else if (l === 's') S('sacks', x, 0, LOAD, { ...T, color: L.reed, rim: L.cloth[0] }); else if (l === 'f') S('figs', x, 0, LOAD, { ...T, color: L.reed, rim: L.cloth[1] });
        else if (l === 'c') { S('lion', x, 0, LOAD, { ...T, color: L.lion, rim: L.clay2 }); S('cage', x, 0, LOAD, { ...T, color: L.wood2, rim: L.iron }); } else for (const [y, u, q] of [[-.2, .1, 0], [.0, .1, 1], [.2, .1, 2], [-.1, .27, 2], [.1, .27, 0]]) S('bale', x, y, LOAD + u, { color: L.cloth[q], rim: L.reed });
      };
      if (k === 'l') S('logs', first + .5, 0, LOAD, { color: L.log, rim: L.reed }); else if (k === 'w') S('bull', first + .5, 0, LOAD, { turn: seated ? 0 : 0, color: L.stone, rim: L.crown }); else if (k === 'm' || k === 'y') { load('s', cells[0]); load(k === 'm' ? 'j' : 'x', cells[1]); } else if (!gold) load(k, first);
    });
    g.solid('sliding tile', { z: z(LOAD - .01), kz: (BED - LOAD + .006) / .8 * C * Z / 200, color: tint });
  },
  /** A crane that stands outside: its hook takes the cart by four ropes, up and away. */
  crane3(g, c, t, L, G, s) {
    const o = { ...s, a: c.a, p: c.p, l: c.l, f: c.f }, [up, q, len] = c.a[c.i], C = G.c, S = C * BOARD, u = smooth((t - .18) / .5), away = clamp((t - .5) / .5) ** 2, lift = 250 * u, X = PAD + (c.p[c.i] + seat(o, c.i) + .5) * C, Y = PAD + (q + .5) * C, sway = Math.sin(t * 9) * 8 * u, dx = away * 240 + sway, dy = -away * 900, M0 = PAD + (c.p[c.i] + len / 2) * C;
    g.save(); g.translate((up ? Y : X) + dx - S / 2, (up ? X : Y) + dy - S / 2); g.scale(S / 1000, S / 1000); let k = 0; for (let j = 0; j < c.i; j++) if (j) k++; this.cart3(g, o, c.i, L, L.tints[k % L.tints.length], c.p[c.i], 0, S, 1, lift, false); g.restore();
    const hx = (up ? Y : M0) + dx, hy = (up ? M0 : Y) + dy, down = 1 - smooth(t / .18), h = DOWN + 1.72 * C + lift + down * 260; g.solid(made('caravan sling ' + len), { x: hx, y: hy, z: h, s: C, turn: up ? Math.PI / 2 : 0, color: L.reed, rim: L.bronze });
  },

  /** The cart on a spot of the board, or -1; the cell there. */
  at(s, x, y, v, now) { const G = geom(s), X = (x - PAD) / G.c, Y = (y - PAD) / G.c; for (let i = 0; i < s.a.length; i++) if (!gone(s, i)) { const [up, q, len] = s.a[i], p = spot(s, i, v, now), a = up ? Y : X, b = up ? X : Y; if (a >= p && a < p + len && b >= q && b < q + 1) return i; } return -1; },
  act(s, a, ctx) {
    const { v, now } = ctx, G = geom(s), no = i => { if (i >= 0) v.no = { i, t0: now }; ctx.sound('no'); return false; };
    const go = (i, to, quiet) => { const was = clear(s); if (!move(s, i, to)) return false; if (out(s)) { ctx.sound('clear'); if (s.k) ctx.say(s.m <= s.k ? `Out in ${low(s.m)} rolls, and nobody can do it in fewer.` : `Out in ${low(s.m)} rolls. The shortest way takes ${low(s.k)}.`); } else ctx.sound(clear(s) && !was ? 'clear' : quiet ? 'place' : 'slide'); return true; };
    if (a.step) { const i = +a.slot.slice(1); return !gone(s, i) && go(i, a.p); }      // how it plays itself: any roll at once
    if (a.type === 'drag') {
      if (a.x == null || a.x0 == null) return false; let d = v.drag;
      if (a.phase === 'start' || !d) { if (a.phase === 'end') return false; if (d) this.let(s, v, now); const i = this.at(s, a.x0, a.y0, v, now); if (i < 0) return false; const [lo, hi] = reach(s, i); v.keys = false; v.grip = true; d = v.drag = { i, p: s.p[i], at: spot(s, i, v, now), lo, hi: !i && hi === s.n - 1 ? s.n - 2 + OUT : hi, t: now }; if (a.phase === 'start') { const was = s.sel; s.sel = i; return was !== i || true; } }
      const { i } = d, off = (s.a[i][0] ? a.y - a.y0 : a.x - a.x0) / G.c, to = clamp(d.p + off, d.lo, d.hi), hit = to !== d.p + off; if (hit && !d.hit && Math.abs(d.p + off - to) > .12) { ctx.sound(i === s.f || d.lo === d.hi ? 'no' : 'tick'); if (d.lo === d.hi) v.no = { i, t0: now }; } if (Math.abs(d.p + off - to) > .12 || !hit) d.hit = hit; d.at = to; d.t = now; if (a.phase !== 'end') return false;
      const far = d.at - d.p, p = d.p + Math.sign(far) * Math.floor(Math.abs(far) + .62); this.let(s, v, now); return go(i, Math.min(p, reach(s, i)[1]), true);
    }
    const send = (i, dir) => { const [lo, hi] = reach(s, i), p = s.p[i]; if (lo === hi) return no(i); if (!dir) dir = hi - p >= p - lo ? 1 : -1; return go(i, dir > 0 ? (hi > p ? hi : lo) : lo < p ? lo : hi); };
    if (a.type === 'key') {
      if (a.key === 'z') { if (!s.u) return no(-1); const i = at36(s.u.slice(-2)[0]), to = at36(s.u.slice(-1)); s.u = s.u.slice(0, -2); if (gone(s, i)) return no(-1); s.p[i] = to; s.m--; s.sel = i; ctx.sound('turn'); return true; }
      const i = s.sel >= 0 && !gone(s, s.sel) ? s.sel : 0; if (!v.keys) { v.keys = true; if (s.sel !== i) { s.sel = i; ctx.sound('tick'); return true; } } if (a.key === 'enter') return send(i, 0); if (a.key === 'space') { const at = j => { const [u, z, l] = s.a[j], c = s.p[j] + (l - 1) / 2; return u ? c * 9 + z : z * 9 + c; }, l = s.a.map((_, j) => j).filter(j => !gone(s, j)).sort((p, q) => at(p) - at(q)); s.sel = l[(l.indexOf(i) + 1) % l.length]; ctx.sound('tick'); return true; } return this.steer(s, i, a.key, go, no, ctx);
    }
    if (a.type !== 'tap') return false; v.keys = false; const x = a.x ?? 0, y = a.y ?? 0, i = a.slot ? +a.slot.slice(1) : this.at(s, x, y, v, now); if (i >= s.a.length || i >= 0 && gone(s, i)) return false;
    if (i >= 0) { const [up, , len] = s.a[i], side = ((up ? y : x) - PAD) / G.c - s.p[i] - len / 2; return send(i, a.x == null || Math.abs(side) < .25 || !i ? 0 : Math.sign(side)); }
    const c = Math.floor((x - PAD) / G.c), r = Math.floor((y - PAD) / G.c); if (c >= s.n && r === s.a[0][1] && clear(s)) return go(0, s.n - 1); if (s.sel < 0 || gone(s, s.sel)) return false;      // the ground: the cart that rolled last comes here, if it can
    const [up, q, len] = s.a[s.sel], at = up ? r : c, [lo, hi] = reach(s, s.sel), p = s.p[s.sel]; if ((up ? c : r) !== q) return false; const to = at < p ? at : at - len + 1; return to >= lo && to <= hi && to !== p ? go(s.sel, to) : false;
  },
  /** Arrows: along its line the chosen cart rolls a cell; against another cart, or across its line, they choose that one. Space goes round all of them, enter rolls the chosen one as far as it can. */
  steer(s, i, key, go, no, ctx) {
    const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[key]; if (!d) return false; const [up, q, len] = s.a[i], along = up ? d[1] : d[0], p = s.p[i], [lo, hi] = reach(s, i); if (along && (along > 0 ? hi > p : lo < p)) return go(i, p + along);
    const mid = j => { const [u, z, l] = s.a[j], c = s.p[j] + l / 2; return u ? [z + .5, c] : [c, z + .5]; }, [x, y] = mid(i); let best = -1, far = 1e9; for (let j = 0; j < s.a.length; j++) { if (j === i || gone(s, j)) continue; const [X, Y] = mid(j), f = (X - x) * d[0] + (Y - y) * d[1], w = Math.abs((X - x) * d[1]) + Math.abs((Y - y) * d[0]); if (f < .4 || w > f * 2.2 + .2) continue; if (f + w * 1.4 < far) { far = f + w * 1.4; best = j; } }
    if (best < 0) return no(i); s.sel = best; ctx.sound('tick'); return true;
  },
  status(s) { return out(s) ? 'won' : null; },

  /** The cart a win inside cart i lifts out: this one, or, from inside the golden wagon, the first in its way (-1: there is none). A well cannot be lifted, so then the nearest. */
  lifted(s, i) { if (i) return i; const j = barrier(s); if (j !== 99) return j; return s.a.map((_, k) => k).filter(k => k && !gone(s, k)).sort((a, b) => (a === s.f ? -1 : 0) - (b === s.f ? -1 : 0) || a - b)[0] ?? -1; },
  boon(s, id, ctx) {
    if (out(s)) return 'The golden wagon is out already.'; const i = +id.slice(1), j = this.lifted(s, i), name = j > 0 ? (j === s.f ? 'cart with the broken wheel' : NAMES[kind(s, j)].slice(4)) : ''; if (j > 0) { if (ctx?.v) ctx.v.crane = { t0: ctx.now, i: j, a: s.a.map(x => x.slice()), p: s.p.slice(), l: s.l, f: s.f }; s.p[j] = -1; if (s.f === j) s.f = -1; }
    s.k = 0; s.u = ''; s.sel = -1; ctx?.sound?.('drop'); const free = clear(s); if (free) s.p[0] = s.n - 1; return j < 0 ? 'The way is clear, and the golden wagon rolls out through the gate.' : `A crane lifts the ${name} out of the yard${free ? ', and the golden wagon rolls out through the gate' : ''}.`;
  },
  stake(s, id) {
    if (out(s)) return 'nothing changes, because the golden wagon is out'; const i = +id.slice(1), j = this.lifted(s, i); if (j < 0) return 'the golden wagon rolls out through the gate';
    const p = s.p.slice(); p[j] = -1; return (j === i ? 'a crane lifts this cart out of the yard' : 'a crane lifts out the first cart in your way') + (clear({ ...s, p }) ? ', and the golden wagon is free' : '');
  },
  auto(s) {
    const m = next(s); if (!m) return null; const [i, p] = m, up = s.a[i][0], G = geom(s), d = p - s.p[i], mid = q => PAD + (q + s.a[i][2] / 2) * G.c, c = PAD + (s.a[i][1] + .5) * G.c, [a, b] = [mid(s.p[i]), mid(p)];
    return { type: 'drag', phase: 'end', step: 1, slot: 'c' + i, p, dir: up ? (d > 0 ? 'down' : 'up') : d > 0 ? 'right' : 'left', x: up ? c : b, y: up ? b : c, x0: up ? c : a, y0: up ? a : c };
  },
};
