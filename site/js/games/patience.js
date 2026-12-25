// Patience, the golf kind: columns of thick little cards, and one open card that grows into long runs.
// A card keeps its number for life. The numbers go round: after 13 comes 1.
import { M, tray, disc, ring, line, poly, rr, rosette, text, mix, shade, fine, fade, clamp, lerp, easeOut, hash } from '../lib.js';
import { place, raised } from '../stage/place.js';

/* ---------- the cards ----------
   s.n, s.d   columns, and how many cards the longest had
   s.r        the rank of each card, 1 to 13
   s.m        the stone of each card, one figure each
   s.c        the columns, each from its free end up
   s.o        the open pile, the open card last
   s.k        the stock, the next card last; s.k0: how many it had
   s.run      cards taken since the last one was turned
   s.wild     1: anything fits on the open card
   s.h        what was done, to take it back: column * 8 + place in it, or 99 for a card turned */
const TURN = 99, near1 = (a, b) => { const d = Math.abs(a - b); return d === 1 || d === 12; };
const open = s => s.o[s.o.length - 1], fits = (s, i) => !!s.wild || near1(s.r[i], s.r[open(s)]);
const left = s => s.c.reduce((a, c) => a + c.length, 0), can = s => s.c.map((c, x) => x).filter(x => s.c[x].length && fits(s, s.c[x][0]));
const copy = s => JSON.parse(JSON.stringify(s));

/* ---------- can it be done? ---------- */
/** Looks for a way to clear the columns. Returns { won, move }: a column, or TURN; the best that was found if none was. */
function solve(s, most) {
  const n = s.n, at = s.c.map(() => 0), size = s.c.map(c => c.length), rank = s.c.map(c => c.map(i => s.r[i])), stock = s.k.map(i => s.r[i]).reverse(), dead = new Set(); let steps = 0, best = 1e9, move = TURN, first = TURN;
  const go = (r, wild, k, rest, deep) => {
    if (rest < best || deep === 1 && best === 1e9) { best = rest; move = first; }
    if (!rest) return true; if (++steps > most) return false;
    let key = k * 14 + (wild ? 0 : r); for (let x = 0; x < n; x++) key = key * 6 + at[x]; if (dead.has(key)) return false; dead.add(key);
    const ways = []; for (let x = 0; x < n; x++) if (at[x] < size[x]) { const q = rank[x][at[x]]; if (wild || near1(q, r)) ways.push([x, q, (size[x] - at[x]) * 2 + follow(q)]); }
    if (ways.length > 1) ways.sort((a, b) => b[2] - a[2]);
    for (const [x, q] of ways) { if (!deep) first = x; at[x]++; if (go(q, false, k, rest - 1, deep + 1)) return true; at[x]--; if (steps > most) return false; }
    if (k < stock.length) { if (!deep) first = TURN; if (go(stock[k], false, k + 1, rest, deep + 1)) return true; }
    return false;
  };
  const follow = q => { let v = 0; for (let x = 0; x < n; x++) for (let j = 0; j < 2; j++) if (at[x] + j < size[x] && near1(rank[x][at[x] + j], q)) v += 3 - 2 * j; return v; };
  const won = go(s.r[open(s)], !!s.wild, 0, left(s), 0); return { won, move, best, sure: steps <= most };
}
const known = new Map(), keyOf = s => `${s.c.join('/')}|${s.k.length}|${open(s)}|${s.wild}|${s.r.join()}`;
function way(s) { const key = keyOf(s); let r = known.get(key); if (!r) { r = solve(s, 900); if (known.size > 60) known.clear(); known.set(key, r); } return r; }
/** The same question put more patiently, for a hint: all ways at once, and after each step only the forty best are kept. The answer is remembered to its end. */
const plan = new Map();
function patient(s) {
  const key = keyOf(s); if (plan.has(key)) return plan.get(key); if (plan.size > 200) plan.clear(); plan.set(key, null);
  const n = s.n, size = s.c.map(c => c.length), rank = s.c.map(c => c.map(i => s.r[i])), stock = s.k.map(i => s.r[i]).reverse(); let won = null, now = [{ at: size.map(() => 0), id: 0, r: s.r[open(s)], k: 0, rest: left(s), was: null, move: 0 }];
  while (now.length && !won) {
    const next = new Map(); for (const q of now) {
      for (let x = 0; x < n && !won; x++) if (q.at[x] < size[x]) { const r = rank[x][q.at[x]]; if (!near1(r, q.r) && (q.was || !s.wild)) continue; const at = q.at.slice(); at[x]++; const t = { at, id: q.id + 6 ** x, r, k: q.k, rest: q.rest - 1, was: q, move: x }; if (!t.rest) won = t; next.set((t.id * 16 + r) * 32 + q.k, t); }
      if (q.k < stock.length) next.set((q.id * 16 + stock[q.k]) * 32 + q.k + 1, { at: q.at, id: q.id, r: stock[q.k], k: q.k + 1, rest: q.rest, was: q, move: TURN });
    }
    now = [...next.values()]; for (const t of now) { t.v = -2 * t.rest - 1.4 * t.k; for (let x = 0; x < n; x++) t.v -= .12 * (size[x] - t.at[x]) ** 2; } now.sort((a, b) => b.v - a.v).splice(40);
  }
  if (won) { const path = [], t = copy(s); for (let q = won; q.was; q = q.was) path.push(q.move); for (const m of path.reverse()) { plan.set(keyOf(t), m); if (m === TURN) turn(t); else take(t, m, 0); } } return plan.get(key);
}
/** How often a hand that takes whatever fits gets stuck, in n tries. */
function risk(s, rng, n) {
  let lost = 0; for (let t = 0; t < n; t++) { const at = s.c.map(() => 0); let r = s.r[open(s)], k = s.k.length, rest = left(s); while (rest) { const w = []; for (let x = 0; x < s.n; x++) if (at[x] < s.c[x].length && near1(s.r[s.c[x][at[x]]], r)) w.push(x); if (w.length) { const x = rng.pick(w); r = s.r[s.c[x][at[x]++]]; rest--; } else if (k) r = s.r[s.k[--k]]; else { lost++; break; } } } return lost / n;
}

/* ---------- laying the cards ---------- */
// The game is played first and dealt afterwards: a walk up and down the numbers, broken off where a card has to be turned.
function deal(rng, hard) {
  const n = hard < .12 ? 5 : hard < .6 ? 6 : 7, d = hard < .25 ? 3 : hard < .75 ? 4 : 5, cut = hard < .12 ? 2 : hard < .25 ? 0 : rng.int(3), N = n * d - cut * 2, breaks = Math.round(N / lerp(4.6, 4.9, hard)), spare = hard < .12 ? 3 : hard < .4 ? 2 : hard < .75 ? 1 : 0;
  const size = Array(n).fill(d); if (cut) { size[0] -= cut; size[n - 1] -= cut; }      // the outer columns may be shorter
  const used = Array(14).fill(0), s = { n, d, r: [], m: '', c: size.map(() => []), o: [], k: [], k0: 0, run: 0, wild: 0, h: [] };
  const card = r => { used[r]++; s.r.push(r); return s.r.length - 1; }, any = () => { const l = []; for (let r = 1; r < 14; r++) if (used[r] < 4) l.push(r); return rng.pick(l); };
  const when = new Set(rng.shuffle(Array.from({ length: N - 2 }, (_, i) => i + 1)).slice(0, breaks)), todo = size.slice(), turned = []; let r = any(), dir = rng.chance(.5) ? 1 : -1; s.o.push(card(r));
  for (let i = 0; i < N; i++) {
    if (when.has(i)) { r = any(); turned.push(card(r)); if (rng.chance(.5)) dir = -dir; }
    if (rng.chance(.3)) dir = -dir; let q = (r + dir + 12) % 13 + 1; if (used[q] > 3) { dir = -dir; q = (r + dir + 12) % 13 + 1; } if (used[q] > 3) { if (turned.length > breaks) return null; r = any(); turned.push(card(r)); q = (r % 13) + 1; if (used[q] > 3) return null; }
    r = q; const f = todo.flatMap((k, x) => Array(k * k).fill(x)), x = rng.pick(f); todo[x]--; s.c[x].push(card(r));
  }
  for (let i = 0; i < spare; i++) turned.splice(rng.int(turned.length + 1), 0, card(any()));
  s.k = turned.reverse(); s.k0 = s.k.length; const seen = Array(14).fill(0).map(() => rng.shuffle([0, 1, 2, 3])); s.m = s.r.map(q => seen[q].pop()).join(''); return s;
}
/** Of a few deals the one that is about as unforgiving as it should be. */
function best(rng, hard) { const want = lerp(.05, .93, hard); let s = null, off = 9; for (let k = 0; k < 7 && off > .08; k++) { const t = deal(rng, hard); if (!t) continue; const d = Math.abs(risk(t, rng, 8) - want); if (d < off) { off = d; s = t; } } return s; }

/* ---------- moves ---------- */
const STONE = [M.lapis, M.carnelian, M.malachite, M.amethyst], WORD = ['lapis', 'red', 'green', 'violet'];
const stone = (s, i) => STONE[+s.m[i]], name = (s, i) => `the ${WORD[+s.m[i]]} ${s.r[i]}`;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = n => NUM[n] || String(n), Num = n => num(n)[0].toUpperCase() + num(n).slice(1);
/** The card at place j of column x becomes the open one. */
function take(s, x, j, v, now) { const i = s.c[x].splice(j, 1)[0], was = open(s); s.o.push(i); s.run++; s.wild = 0; s.h.push(x * 8 + j); fly(s, v, now, i, was); return i; }
function turn(s, v, now) { const i = s.k.pop(), was = open(s); s.o.push(i); s.run = 0; s.wild = 0; s.h.push(TURN); fly(s, v, now, i, was, true); return i; }
function fly(s, v, now, i, was, turned) { if (!v) return; const t = v.flew ||= {}; for (const k in t) if (now - t[k].t0 > 900) delete t[k]; t[i] = { t0: now, turned }; v.at = now; v.exitTo = { ['k' + was]: { x: OPEN.x - OPEN.s / 2, y: OPEN.y - OPEN.s / 2, s: OPEN.s } }; }
/** The last move never happened. */
function undo(s) { const h = s.h.pop(); if (h === undefined) return false; const i = s.o.pop(); if (h === TURN) s.k.push(i); else s.c[h >> 3].splice(h & 7, 0, i); s.run = 0; for (let k = s.h.length - 1; k >= 0 && s.h[k] !== TURN; k--) s.run++; s.wild = 0; return true; }
const find = (s, i) => { for (let x = 0; x < s.n; x++) { const j = s.c[x].indexOf(i); if (j >= 0) return [x, j]; } return null; };
/** The card it would help most to be rid of. */
function culprit(s) {
  let pick = -1, most = -1e9;
  for (const c of s.c) c.forEach((i, j) => { if (j > 1) return; const t = copy(s); take(t, ...find(t, i)); const w = way(t), v = (w.won ? 100 : 0) - w.best - j * .5; if (v > most) { most = v; pick = i; } }); return pick;
}

/* ---------- looks ---------- */
const TWEEN = 300, OPEN = { x: 546, y: 836, s: 162 }, STACK = { x: 46, y: 836, s: 156, to: 424 };
const grid = s => { const P = Math.min(908 / s.n, 640 / s.d, 158); return { P, T: P - 12, x0: 500 - s.n * P / 2, y0: 690 }; };
const pitch = s => Math.min(30, (STACK.to - STACK.x - STACK.s) / Math.max(1, s.k0 - 1));
const FLOOR = 14, THICK = 215, LAYER = 8, layers = n => Math.min(n, 9) * LAYER;
const BONE = mix(M.shell, M.gold, .06), bed = pal => mix(pal.bg, pal.tint, .3), quiet = (c, k = .34) => mix(c, M.bitumen, k);
const TAU = Math.PI * 2;
/** Thirteen beads in a circle, as many of them bright as the card counts: after the thirteenth comes the first again. */
function beads(g, r, on, off, all) { if (g.carve) return g.solid('pt pips ' + (all ? 13 : r), { z: THICK - 6, s: 1000, color: on, rim: off }); for (let i = 0; i < 13; i++) { const a = (i / 13 - .25) * TAU; disc(g, 500 + 414 * Math.cos(a), 500 + 414 * Math.sin(a), i < r ? 40 : 26, i < r || all ? on : off); } }
/** The small picture over 1, 11, 12 and 13: a star, a bird, a flower and a crown. */
function crest(g, r, c) {
  if (r === 1) poly(g, Array.from({ length: 16 }, (_, i) => { const a = i * TAU / 16 - TAU / 4, q = i & 1 ? 32 : 74; return [500 + q * Math.cos(a), 268 + q * Math.sin(a)]; }), c);
  if (r === 11) { g.fillStyle = c; g.beginPath(); g.moveTo(400, 236); g.quadraticCurveTo(440, 196, 478, 238); g.quadraticCurveTo(540, 268, 612, 226); g.quadraticCurveTo(596, 326, 510, 326); g.quadraticCurveTo(436, 322, 436, 256); g.closePath(); g.fill(); }
  if (r === 12) for (const a of [-1, -.5, 0, .5, 1]) { g.save(); g.translate(500, 330); g.rotate(a * .95); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(34, -66, 0, -124); g.quadraticCurveTo(-34, -66, 0, 0); g.closePath(); g.fill(); g.restore(); }
  if (r === 13) poly(g, [[404, 214], [450, 270], [500, 190], [550, 270], [596, 214], [580, 326], [420, 326]], c);
}

export default {
  id: 'patience', name: 'Patience', age: 'Northern Europe, before 1800',
  rule: 'Tap a card in the lowest row that is one higher or one lower than the open card; 13 and 1 meet as well. If nothing fits, turn a card of the stock, and clear all the columns.',
  boonRule: 'Win inside a card and it goes to the open pile, whatever it is and wherever it lies.',
  keys: ['space'], tween: TWEEN, relief: { inset: .86, piece: 60, pieceStep: 26, bevel: 16 },

  init(rng, { hard }) { for (;;) { const s = best(rng, hard); if (s) return s; } },
  near(rng, { hard }) {
    let s = null; while (!(s = deal(rng, hard))); const xs = rng.shuffle(s.c.map((_, x) => x)), last = s.c[xs[0]].at(-1);
    s.c.forEach((c, x) => { while (c.length && c[0] !== last) { take(s, x, 0); } }); while (s.k.length > 2) turn(s); s.run = 0;
    if (near1(s.r[last], s.r[open(s)])) s.r[last] = (s.r[last] + 4) % 13 + 1; if (s.k.length) s.r[s.k[0]] = s.r[last] % 13 + 1; return { s, home: 'k' + last };      // the last card of the stock would do it too: nobody is led into a dead end
  },

  slots(s, pal, v, now) {
    const { P, T, x0, y0 } = grid(s), out = [], half = (P - T) / 2;
    for (let j = s.d - 1; j >= 0; j--) for (let x = 0; x < s.n; x++) {
      const X = x0 + x * P + half, Y = y0 - (j + 1) * P + half, i = s.c[x][j];
      if (i === undefined) out.push({ id: 'e' + (x * 8 + j), x: X, y: Y, s: T, tint: mix(bed(pal), STONE[(x + j) % 4], .3), label: 'an empty place', enter: 'none', dim: .35, i: -1, kind: 'e' });
      else out.push({ id: 'k' + i, x: X, y: Y, s: T, tint: stone(s, i), label: name(s, i), dim: .7, i, kind: 'c', free: !j, go: !j && fits(s, i), j });
    }
    const n = s.k.length, i = n ? s.k[n - 1] : -1, sx = STACK.x + Math.max(0, n - 1) * pitch(s);
    out.push({ id: n ? 'k' + i : 'z', x: sx, y: STACK.y - STACK.s / 2, s: STACK.s, tint: n ? stone(s, i) : bed(pal), label: n ? 'the next card of the stock' : 'the empty stock', enter: 'none', dim: n ? .7 : .35, i, kind: n ? 's' : 'z', go: n > 0 && !can(s).length && left(s) > 0, free: true });
    const o = open(s); out.push({ id: 'k' + o, x: OPEN.x - OPEN.s / 2, y: OPEN.y - OPEN.s / 2, s: OPEN.s, tint: stone(s, o), label: 'the open card', enter: 'none', dim: .42, i: o, kind: 'o', free: true, up: layers(s.o.length - 1) });
    return out;
  },

  live: (s, v, now) => !!v.map && (now - v.at < TWEEN + 120 || now - v.no?.t0 < 320),
  /** Cards are carried over in a small arc, and one from the stock is turned over on its way. */
  slot3(THREE, k, m, s, v, now) {
    const size = m[0], e = v.flew?.[k.i], q = e && !v.calm ? clamp((now - e.t0) / TWEEN) : 1; let z = k.kind === 'e' || k.kind === 'z' ? 0 : FLOOR / 1000, lean = 0, n = m;
    if (k.kind === 'o') { z = (FLOOR + k.up) / 1000; if (q < 1) { const a = easeOut(q); z += Math.sin(Math.PI * a) * (e.turned ? .2 : .13); lean = e.turned ? (a < .5 ? -Math.PI * a : Math.PI * (1 - a)) : -.35 * Math.sin(Math.PI * a); } }
    if (k.kind === 's') z = (FLOOR + LAYER * (s.k.length - 1)) / 1000;
    if (k.kind === 'c' && v.back && !v.calm) { const b = clamp((now - v.back - k.j * 40) / TWEEN); z += Math.sin(Math.PI * b) * .08; }
    if (v.no?.i === k.i && now - v.no.t0 < 300 && !v.calm) { n = m.slice(); n[4] += Math.sin((now - v.no.t0) / 22) * 7 * (1 - (now - v.no.t0) / 300); }
    return place(THREE, n, z + raised(v, k.id) * size, 1, lean);
  },

  base(g, s, pal, v, now) {
    const { P, T, x0, y0 } = grid(s), wire = mix(pal.bg, pal.tint, .45), st = pitch(s), deep = mix(pal.bg, M.bitumen, .3), run = Math.min(16, s.run), sure = !v.calm && now - v.at < TWEEN * .8 ? 1 : 0, dots = i => [OPEN.x + OPEN.s / 2 + 50 + (i % 8) * 40, OPEN.y - 21 + (i >> 3) * 42];
    if (g.carve) {
      g.fillStyle = mix(pal.bg, M.bitumen, .5); g.at(-60, 11); g.fillRect(0, 0, 1000, 1000); g.at(-49, 49); g.fillStyle = mix(pal.bg, M.bitumen, .25); rr(g, 8, 8, 984, 984, 10); g.fill(); g.at(); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint });
      g.at(0, 7); g.fillStyle = mix(pal.tint, M.shell, .25); for (const y of [y0 - P - 5, y0 + 1]) { rr(g, x0, y, s.n * P, 5, 2); g.fill(); }      // the lowest row is the one that counts
      g.at(0, FLOOR); g.fillStyle = bed(pal); for (let x = 0; x < s.n; x++) for (let j = 0; j < s.d; j++) if (s.c[x][j] !== undefined) { rr(g, x0 + x * P + 5, y0 - (j + 1) * P + 5, P - 10, P - 10, 10); g.fill(); }
      const r = OPEN.s / 2; g.fillStyle = bed(pal); rr(g, OPEN.x - r - 10, OPEN.y - r - 10, 2 * r + 20, 2 * r + 20, 18); g.fill(); if (s.k0 > 0) { rr(g, STACK.x - 6, STACK.y - STACK.s / 2 - 6, STACK.s + 12 + (s.k0 - 1) * st, STACK.s + 12, 14); g.fill(); } g.at();
      const back = v.back && v.at === v.back, under = s.o.length - 1 - (!back && this.live(s, v, now) ? 1 : 0), from = Math.max(0, s.o.length - 10); for (let i = from; i < under; i++) g.solid('pt card', { x: OPEN.x, y: OPEN.y, s: OPEN.s, kz: LAYER / (THICK / 1000 * OPEN.s), z: FLOOR + (i - from) * LAYER, color: stone(s, s.o[i]), rim: quiet(BONE, .2), turn: ((s.o[i] * 7 % 9) - 4) * .018 });
      if (back && under > 0 && this.live(s, v, now)) { const r = s.r[s.o[under - 1]], z = FLOOR + (under - from) * LAYER; g.at(z, 2); disc(g, OPEN.x, OPEN.y, OPEN.s * .336, BONE); g.at(z + 1, 5); text(g, String(r), OPEN.x, OPEN.y + 2, OPEN.s * (r > 9 ? .4 : .48), M.bitumen, { weight: 800 }); g.at(); }      // moves taken back: the card below shows its number until the last one lies on it
      for (let i = 0; i < s.k.length - 1; i++) g.solid('pt card', { x: STACK.x + STACK.s / 2 + i * st, y: STACK.y, s: STACK.s, kz: LAYER * 1.6 / (THICK / 1000 * STACK.s), z: FLOOR + i * LAYER, color: stone(s, s.k[i]), rim: BONE });
      for (let i = 0; i < 16; i++) { const [x, y] = dots(i), on = i < run - sure, card = s.o[s.o.length - run + i]; g.solid('b stud', { x, y, s: on ? 27 : 21, z: 0, color: on ? stone(s, card ?? 0) : M.bitumen, rim: on ? M.shell : wire, glow: on && run > 4 ? .25 : 0 }); }
      return;
    }
    tray(g, pal); g.fillStyle = mix(pal.bg, pal.tint, .16); rr(g, x0 - 4, y0 - P - 4, s.n * P + 8, P + 8, 16); g.fill();
    g.fillStyle = deep; rr(g, OPEN.x - 93, OPEN.y - 93, 186, 186, 20); g.fill();
    for (let i = 0; i < s.k.length - 1; i++) { g.fillStyle = shade(BONE, -.12 - (i & 1) * .05); rr(g, STACK.x + i * st, STACK.y - STACK.s / 2, STACK.s, STACK.s, 16); g.fill(); g.fillStyle = quiet(stone(s, s.k[i]), .15); rr(g, STACK.x + i * st + 8, STACK.y - STACK.s / 2 + 8, STACK.s - 16, STACK.s - 16, 12); g.fill(); }
    for (let i = 0; i < 16; i++) { const [x, y] = dots(i), on = i < run - sure, card = s.o[s.o.length - run + i]; if (on) disc(g, x, y, 15, M.shell); disc(g, x, y, on ? 11 : 7, on ? stone(s, card ?? 0) : wire); }
  },
  /** Which side is up: a card of the stock shows its back until it is half way over. */
  shown(slot, v, now) { if (slot.kind === 's') return false; const e = v.flew?.[slot.i]; return !(e?.turned && !v.calm && easeOut(clamp((now - e.t0) / TWEEN)) < .5); },
  cell(g, s, slot, pal, v, now) {
    const off = slot.kind === 'e' || slot.kind === 'z', T = off || g.carve ? slot.s : 0;
    if (off) {
      if (g.carve) { g.at(0, FLOOR * 1000 / T); g.fillStyle = bed(pal); rr(g, -20, -20, 1040, 1040, 70); g.fill(); g.at(); g.top = FLOOR * 1000 / T; return; }
      g.fillStyle = mix(slot.tint, pal.bg, .45); rr(g, 0, 0, 1000, 1000, 90); g.fill(); return;
    }
    const c = slot.free ? slot.tint : quiet(slot.tint), b = slot.free ? BONE : quiet(BONE);
    if (g.carve) { g.solid('pt card', { z: 0, s: 1000, color: c, rim: b }); g.top = THICK - 6; return; }
    g.fillStyle = b; rr(g, 0, 0, 1000, 1000, 100); g.fill(); g.fillStyle = c; rr(g, 52, 52, 896, 896, 70); g.fill();
  },
  face(g, s, slot, pal, v, now) {
    if (slot.kind === 'e' || slot.kind === 'z') return;
    const c = slot.free ? slot.tint : quiet(slot.tint), b = slot.free ? BONE : quiet(BONE, .3), more = fine(g, 1000, 60), r = s.r[slot.i], wild = slot.kind === 'o' && s.wild;
    if (!g.carve) fade(g, .5, () => { g.fillStyle = c; rr(g, 52, 52, 896, 896, 70); g.fill(); });
    if (slot.go) { if (g.carve) { g.at(THICK - 4, 40); g.glow = .5; } g.strokeStyle = pal.accent; g.lineWidth = 62; rr(g, 31, 31, 938, 938, 86); g.stroke(); g.glow = 0; if (g.carve) g.at(); }
    if (!this.shown(slot, v, now)) { rosette(g, 500, 500, 330, b, c); return; }
    if (more) beads(g, r, b, mix(c, M.bitumen, .45), wild);
    disc(g, 500, 500, 336, b); if (wild) { rosette(g, 500, 500, 270, M.jasper, b); return; }
    const top = more && (r === 1 || r > 10), ink = slot.free ? M.bitumen : mix(M.bitumen, b, .12); if (top) crest(g, r, c);
    text(g, String(r), 500, top ? 575 : 510, r > 9 ? top ? 340 : 400 : top ? 380 : 480, ink, { weight: 800 });
  },
  sign(g, ink, gap) {
    for (const [x, y, a] of [[318, 505, -.24], [605, 505, .1]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = gap; rr(g, -255, -375, 510, 750, 80); g.fill(); g.fillStyle = ink; rr(g, -205, -325, 410, 650, 56); g.fill(); if (g.zh) g.at(g.zh[0], g.zh[1] + 8); if (a > 0) poly(g, [[0, -165], [115, 0], [0, 165], [-115, 0]], gap); g.restore(); }
  },

  act(s, a, ctx) {
    if (this.status(s)) return false; const { v, now } = ctx;
    if (a.type === 'key' && a.key === 'space') return this.draw(s, ctx);
    if (a.type !== 'tap') return false; const i = a.slot?.[0] === 'k' ? +a.slot.slice(1) : -1; if (i >= 0 && i === s.k.at(-1)) return this.draw(s, ctx);
    const { P, x0, y0 } = grid(s), at = find(s, i), x = at ? at[0] : a.y < y0 ? Math.floor((a.x - x0) / P) : -1, f = s.c[x]?.[0]; if (f === undefined) return false;      // the last card may still hang in the air where the next is tapped
    if (!fits(s, f)) { v.no = { i: f, t0: now }; ctx.sound('no'); ctx.say(`${s.r[f]} does not fit on ${s.r[open(s)]}.`); return false; }      // anywhere in a column means its lowest card
    take(s, x, 0, v, now); ctx.sound('place', { k: s.run }); if (!left(s) && s.run > 4) ctx.say(`${Num(s.run)} cards in one run.`); return true;
  },
  /** Turn the next card of the stock. */
  draw(s, ctx) {
    if (!s.k.length) { ctx.sound('no'); return false; } const run = s.run; turn(s, ctx.v, ctx.now); ctx.sound('turn');
    if (run > 4) ctx.say(`${Num(run)} cards in one run.`); return true;
  },
  status(s) { return !left(s) ? 'won' : !s.k.length && !can(s).length ? 'lost' : null; },

  /** What a win in this cell takes away: a column and a place in it, or null for the stock and the open card. */
  meant(s, id) { const i = +id.slice(1); if (id[0] === 'k') { const at = find(s, i); if (at || i === open(s) || s.k.includes(i)) return at; } return id === 'z' ? null : find(s, culprit(s)); },
  boon(s, id, ctx) {
    if (!left(s)) return 'The columns are already clear.';
    const i = +id.slice(1), at = this.meant(s, id), { v, now } = ctx; let say;
    if (at) { const k = take(s, ...at, v, now); say = `${name(s, k)[0].toUpperCase()}${name(s, k).slice(1)} goes to the open pile`; }
    else if (id[0] === 'k' && i === s.k.at(-1)) { const r = this.wish(s); s.r[i] = r; turn(s, v, now); say = `The next card is turned, and it is ${r === 8 || r === 11 ? 'an' : 'a'} ${r}, as you wished`; }
    else if (id === 'z') { for (let k = 0; k < 3; k++) { s.r.push(ctx.rng.range(1, 13)); s.m += ctx.rng.int(4); s.k.push(s.r.length - 1); } s.k0 = Math.max(s.k0, 3); say = 'Three cards come back to the stock'; }
    else { s.wild = 1; v.at = now; return 'Any card fits on the open card now.'; }
    if (left(s) && (this.status(s) || !way(s).won && way(s).sure)) { s.wild = 1; say += ', and any card fits on it now'; }
    return say + '.';
  },
  /** The number that would take you furthest. */
  wish(s) { let r = 1, most = -1e9; const t = copy(s), i = t.k.pop(); t.o.push(i); t.wild = 0; for (let q = 1; q < 14; q++) { t.r[i] = q; const w = solve(t, 60), v = -w.best + can(t).length * .1; if (v > most) { most = v; r = q; } } return r; },
  stake(s, id) {
    if (!left(s)) return 'nothing changes'; const at = this.meant(s, id), i = +id.slice(1);
    if (at) { const n = name(s, s.c[at[0]][at[1]]); return id[0] === 'k' ? 'the card around you goes to the open pile' : `${n} goes to the open pile`; }
    return id === 'z' ? 'three cards come back to the stock' : i === open(s) ? 'any card fits on the open card' : 'the next card is the one you need';
  },
  wound(s) { const i = culprit(s); return i < 0 ? 'k' + open(s) : 'k' + i; },
  /** The last moves never happened, and the card you won in is out of the way. */
  revive(s, id, ctx) {
    const all = s.c.reduce((a, c) => a + c.length, 0) + s.h.filter(h => h !== TURN).length, i = id[0] === 'k' ? +id.slice(1) : -1; let n = 0;
    while (s.h.length) { undo(s); n++; if (left(s) < all * .55) continue; const t = copy(s), at = find(t, i); if (at) take(t, ...at); if (way(t).won) break; }
    const at = find(s, i); ctx.v.flew = null; ctx.v.back = ctx.v.at = ctx.now; let say = `The last ${num(n)} moves are taken back`; if (at) { take(s, ...at); say += `, and ${name(s, i)} is out of the way`; }
    if (this.status(s)) s.wild = 1; return say + '.';
  },
  auto(s) {
    if (this.status(s)) return null; const w = way(s); let move = w.won ? w.move : patient(s) ?? w.move; if (move === TURN && !s.k.length) move = can(s)[0];
    const { P, x0, y0 } = grid(s); return move === TURN ? { type: 'tap', slot: 'k' + s.k.at(-1), x: STACK.x + (s.k.length - 1) * pitch(s) + STACK.s / 2, y: STACK.y } : { type: 'tap', slot: 'k' + s.c[move][0], to: 'k' + open(s), x: x0 + (move + .5) * P, y: y0 - P / 2 };
  },
};
