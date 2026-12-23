// Tower of Hanoi. The tower of n discs is the tower of n - 1, twice: a thin outline on the goal
// peg shows where the biggest loose disc belongs. Once it is home the puzzle is the same, one smaller.
import { M, tray, tile, disc, poly, rosette, mix, shade, lab, fine, fade, rr, clamp, lerp } from '../lib.js';
import { place, raised, settle, workshop } from '../stage/place.js';

const COL = 920 / 3, FLOOR = 668, PLINTH = 276;
const mid = c => 40 + COL * (c + .5);
const geom = n => {
  const h = Math.min(152, (FLOOR - 50) / (n + 1)), bar = h - 5;
  return { h, bar, s: bar * .84, w: k => h * 1.24 + (COL - 24 - h * 1.24) * (k / (n - 1)) };
};

/* ---------- the puzzle: s.at[k] is the peg of disc k, 0 the smallest ---------- */
const top = (s, c) => s.at.indexOf(c);                       // smallest disc on peg c, or -1
const fits = (s, k, c) => { const t = top(s, c); return t < 0 || t > k; };
const won = s => s.at.every(c => c === s.goal);
/** Where the solution needs disc k (and everything smaller) to stand next. */
function wanted(s, k) {
  let t = s.goal;
  for (let d = s.n - 1; d > k; d--) if (s.at[d] !== t) t = 3 - s.at[d] - t;
  return t;
}
/** The one best move, [disc, peg], from any position. */
function best(s) {
  let t = s.goal, m = null;
  for (let d = s.n - 1; d >= 0; d--) if (s.at[d] !== t) { m = [d, t]; t = 3 - s.at[d] - t; }
  return m;
}
const togo = s => {
  let t = s.goal, sum = 0;
  for (let d = s.n - 1; d >= 0; d--) if (s.at[d] !== t) { sum += 2 ** d; t = 3 - s.at[d] - t; }
  return sum;
};
const push = (s, m) => { s.at[m[0]] = m[1]; };
/** Play the solution on until discs 0..k stand together where they are needed. */
function gather(s, k) {
  s.up = -1;
  do { const m = best(s); if (!m) return; push(s, m); }
  while (s.at.slice(0, k + 1).some(c => c !== wanted(s, k)));
}
const copy = s => ({ ...s, at: s.at.slice() });
const pegName = (s, c) => (c === s.goal ? 'goal' : ['left', 'middle', 'right'][c]) + ' peg';

/* ---------- minerals, shell for the smallest and slate for the biggest ---------- */
const STONES = ['shell', 'jasper', 'carnelian', 'amethyst', 'turquoise', 'malachite', 'slate'];
const memo = new Map();
function stones(n, tint) {
  const id = n + tint;
  if (!memo.has(id)) {
    const p = lab(tint), near = c => { const q = lab(M[c]); return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < .09; };
    const spare = ['lapis', 'rose'].filter(c => !near(c));       // a disc the colour of the board gets another stone
    memo.set(id, Array.from({ length: n }, (_, i) => STONES[Math.round(i * 6 / (n - 1))]).map(c => (near(c) ? spare.shift() || c : c)));
  }
  return memo.get(id);
}
// in the round: the floor of the niches, and in a drum (1 = its height on the board) where the little board lies
const DEEP = -30, BED = .515;
/** Where disc d is on its way: up its rod, across, and down the next with a knock. Its goal is (x, y); it sets out anew whenever that changes. */
function path(v, id, x, y, up, now) {
  const F = v.fly ||= new Map(); let q = F.get(id); if (!q) F.set(id, q = { x, y, x0: x, y0: y, t0: -1e9, at: { x, y, h: 0 } });
  const o = q.at, go = () => {
    const over = q.x !== q.x0, a = over ? 40 + Math.abs(q.y0 - up) * .22 : 0, b = over ? 130 + Math.abs(q.x - q.x0) * .2 : 0, c = over ? 90 + Math.sqrt(Math.abs(q.y - up)) * 9 : 190, t = v.calm ? 1e9 : now - q.t0, smooth = p => p * p * (3 - 2 * p);
    if (!over) { const p = clamp(t / c); o.x = q.x; o.y = lerp(q.y0, q.y, q.y > q.y0 ? settle(p) : 1 - (1 - p) ** 3); o.h = 0; return; }
    const p = smooth(clamp((t - a * .6) / (a * .4 + b)));
    o.x = lerp(q.x0, q.x, p); o.h = 4 * p * (1 - p); o.y = t < a ? lerp(q.y0, up, smooth(t / a)) : lerp(up, q.y, settle(clamp((t - a - b * .86) / c)));
  };
  go(); if (q.x !== x || q.y !== y) { q.x0 = o.x; q.y0 = o.y; q.x = x; q.y = y; q.t0 = now; go(); }
  return o;
}
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

export default {
  id: 'hanoi', name: 'Tower of Hanoi', age: 'Paris, 1883',
  rule: 'Move one disc at a time, never onto a smaller one. Stack them all on the peg with the rosette.',
  boonRule: 'Win inside a disc and it moves where it is needed with every smaller disc stacked on it; win inside a peg and three good moves are made.',
  tween: 230,

  init(rng, { hard }) {
    const n = hard < .15 ? 3 : hard < .45 ? 4 : hard < .75 ? 5 : hard > .93 && rng.chance(.35) ? 7 : 6;
    const goal = rng.pick([2, 2, 2, 0, 1]), start = rng.pick([0, 1, 2].filter(c => c !== goal)), full = 2 ** n - 1;
    const s = { n, at: Array(n).fill(start), goal, up: -1, last: 0, no: 0 };
    if (hard >= .7) return s;
    // easier boards are further along: about 5 moves for three discs, 10 for four, 20 for five
    const want = n === 3 ? rng.range(4, 7) : n === 4 ? rng.range(8, 12) : rng.range(18, 26);
    if (rng.chance(.5)) { for (let i = full; i > want; i--) push(s, best(s)); return s; }
    for (let i = 0; i < 60; i++) {
      s.at = s.at.map(() => rng.int(3));
      if (Math.abs(togo(s) - want) <= 1) break;
    }
    if (won(s)) s.at = Array(n).fill(start);
    return s;
  },
  near(rng, { hard }) {
    const n = hard < .2 ? 3 : 4, goal = rng.pick([2, 2, 0, 1]), k = rng.range(0, 2);
    const at = Array.from({ length: n }, (_, d) => (d > k ? goal : d < k ? rng.int(3) : (goal + rng.range(1, 2)) % 3));
    return { s: { n, at, goal, up: -1, last: 0, no: 0 }, home: 'd' + (k + 1) };
  },

  live(s, v, now) { return !!(v.no && now - v.no.t0 < 330); },       // a refused disc shakes
  slots(s, pal, v, now) {
    const G = geom(s.n), col = stones(s.n, pal.tint), out = [], pile = [0, 0, 0], discs = [];
    let moved = null;                                                 // the disc in motion passes in front
    for (let c = 0; c < 3; c++) out.push({
      id: 'peg' + (c + 1), x: mid(c) - PLINTH / 2, y: 960 - 9 - PLINTH, s: PLINTH,
      tint: c === s.goal ? pal.accent : c === 1 ? pal.cell2 : pal.cell, label: 'the ' + pegName(s, c),
    });
    for (let k = s.n - 1; k >= 0; k--) {
      const c = s.at[k], up = s.up === c && top(s, c) === k;
      const y = up ? 48 + G.h / 2 : FLOOR - G.h * (pile[c]++ + .5);
      let x = mid(c);
      if (up && v && v.no && now) { const p = clamp((now - v.no.t0) / 330); x += Math.sin(p * 19) * 12 * (1 - p); }
      const e = { id: 'd' + (k + 1), x: x - G.s / 2, y: y - G.s / 2, s: G.s, tint: M[col[k]], label: `the ${col[k]} disc` };
      k === s.last ? (moved = e) : discs.push(e);
    }
    return out.concat(discs, moved || []);
  },

  slot3(THREE, k, m, s, v, now) {
    if (k.id[0] === 'p') return place(THREE, m, DEEP / 1000 + raised(v, k.id) * .05);
    const G = geom(s.n), d = +k.id.slice(1) - 1, x = mid(s.at[d]) - G.s / 2, o = path(v, d, x, k.y, 48 + G.h / 2 - G.s / 2, now), e = G.s / 1000;
    return place(THREE, [e, 0, 0, e, o.x + k.x - x, o.y], DEEP / 1000 + .03 * o.h + raised(v, k.id) * k.s / 1000 * .5);
  },
  /** The board in the round: three niches of a temple front, a rod standing in each. */
  base3(g, s, pal) {
    const G = geom(s.n), hand = s.up >= 0 ? top(s, s.up) : -1, L = G.h * s.n + 6, foot = FLOOR + 8;
    g.fillStyle = mix(pal.bg, M.bitumen, .5); g.at(-60, 60 + DEEP - 6); g.fillRect(0, 0, 1000, 1000); g.at();
    g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    for (let c = 0; c < 3; c++) {
      const goal = c === s.goal, x = 40 + COL * c, open = hand >= 0 && c !== s.up && fits(s, hand, c), gold = goal ? pal.accent : null;
      for (const [i, z, k] of [[14, -6, .16], [26, 0, .24]]) { g.fillStyle = mix(pal.bg, pal.tint, open ? k + .3 : k); g.at(DEEP - 6, 6 + z); g.fillRect(x + i, 40 + i - 6, COL - 2 * i, FLOOR - 40 - i); }
      g.at(DEEP, 72); g.fillStyle = gold || mix(pal.tint, pal.bg, .2); rr(g, x + 9, FLOOR, COL - 18, 11, 0); g.fill(); g.at();          // the ledge the rings rest on
      if (workshop.rod) g.solid(workshop.rod(s.n, L / 1000), { x: mid(c), y: foot, s: L, z: DEEP + 12, color: gold || mix(pal.tint, M.shell, .25), rim: gold || mix(pal.tint, M.shell, .7), glow: open ? .6 : 0 });
      if (goal) g.solid('goal star', { x: mid(c), y: foot - L, s: 84, z: DEEP + 16, color: M.gold, rim: M.lapis, glow: .4 });
    }
    for (let c = 0; c < 4; c++) g.solid('temple column', { x: 40 + COL * c + (c === 0 ? 5 : c === 3 ? -5 : 0), y: 40 + 314, s: 628, z: DEEP + 14, color: M.shell, rim: M.carnelian });
    // where the biggest loose disc belongs
    let d = s.n - 1; while (d >= 0 && s.at[d] === s.goal) d--;
    if (d >= 0) { const w = G.w(d) - 10, y = FLOOR - G.h * (s.n - d); g.strokeStyle = pal.accent; g.lineWidth = 5; g.glow = .7; g.at(DEEP, 3); rr(g, mid(s.goal) - w / 2, y + 7, w, G.bar - 8, 20); g.stroke(); g.glow = 0; g.at(); }
  },
  base(g, s, pal) {
    if (g.carve) return this.base3(g, s, pal);
    tray(g, pal);
    const G = geom(s.n), hand = s.up >= 0 ? top(s, s.up) : -1;
    for (let c = 0; c < 3; c++) {
      const goal = c === s.goal, x = 40 + COL * c + 5, w = COL - 10, open = hand >= 0 && c !== s.up && fits(s, hand, c);
      g.fillStyle = mix(pal.bg, pal.tint, open ? .4 : .2); rr(g, x, 40, w, FLOOR - 40, 14); g.fill();       // a niche
      g.fillStyle = goal ? mix(pal.accent, M.bitumen, .3) : mix(pal.bg, pal.tint, .62);                      // the peg
      rr(g, mid(c) - 13, FLOOR - G.h * s.n - 16, 26, G.h * s.n + 16, [13, 13, 0, 0]); g.fill();
      tile(g, x, FLOOR, w, 960 - FLOOR, goal ? mix(pal.accent, M.bitumen, .22) : mix(pal.tint, pal.bg, .35), c, 14);   // its foot
    }
    // where the biggest loose disc belongs
    let d = s.n - 1; while (d >= 0 && s.at[d] === s.goal) d--;
    if (d >= 0) {
      const w = G.w(d) - 8, y = FLOOR - G.h * (s.n - d);
      g.strokeStyle = pal.accent; g.lineWidth = 7;
      fade(g, .75, () => { rr(g, mid(s.goal) - w / 2, y + 7, w, G.bar - 8, G.bar * .22); g.stroke(); });
    }
  },

  cell(g, s, slot, pal) {
    if (g.carve) {
      const t = slot.tint; if (slot.id[0] === 'p') { const k = 1000 / slot.s, h = 66; g.solid('sliding tile', { z: 0, kz: h * k / 200, color: t }); g.top = h * .8 * k; return; }
      const k = +slot.id.slice(1) - 1, G = geom(s.n), dark = lab(t)[0] < .64, lifted = s.up === s.at[k] && top(s, s.up) === k; let home = true; for (let d = k; d < s.n; d++) if (s.at[d] !== s.goal) home = false;
      if (workshop.drum) g.solid(workshop.drum(s.n + '.' + k, G.w(k) / G.bar / 2), { z: 0, s: 1000 * G.bar / G.s, color: t, rim: home || lifted ? M.gold : mix(t, dark ? M.shell : M.bitumen, .62) });
      g.top = 1000 * BED * G.bar / G.s; return;
    }
    if (slot.id[0] === 'p') { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(3), 50); return; }
    // a disc is a long bar with the world set in its middle; it reaches beyond its square on both sides
    const k = +slot.id.slice(1) - 1, G = geom(s.n), u = 1000 / G.s, w = G.w(k) * u, h = G.bar * u, x = 500 - w / 2, y = 500 - h / 2, t = slot.tint;
    let home = true; for (let d = k; d < s.n; d++) if (s.at[d] !== s.goal) home = false;
    const lifted = s.up === s.at[k] && top(s, s.up) === k, rim = home || lifted ? pal.accent : mix(t, M.bitumen, .72), r = h * .24, e = 5 * u;
    g.fillStyle = rim; rr(g, x, y, w, h, r); g.fill();
    g.fillStyle = shade(t, -.075); rr(g, x + e, y + e, w - 2 * e, h - 2 * e, r - e); g.fill();
    g.fillStyle = shade(t, .02); rr(g, x + e, y + e, w - 2 * e, h - 2 * e - h * .1, r - e); g.fill();
    if (fine(g, h, 16)) {
      g.fillStyle = shade(t, .085); rr(g, x + r, y + e + h * .035, w - 2 * r, h * .035, h * .02); g.fill();
      // a pale band and a dark one near each end, as on a turned drum
      const wing = (w - 1000) / 2, b = Math.min(wing * .2, h * .1);
      if (b * g.px > 1) {
        g.save(); rr(g, x + e, y + e, w - 2 * e, h - 2 * e, r - e); g.clip();
        for (const q of [-1, 1]) for (const [at, c] of [[.4, mix(t, M.shell, .55)], [.66, mix(t, M.bitumen, .5)]]) {
          g.fillStyle = c; g.fillRect(500 + q * (500 + wing * at) - b / 2, y, b, h);
        }
        g.restore();
      }
    }
    const f = Math.min((G.bar - G.s) * u * .22, 34);
    g.fillStyle = mix(t, M.bitumen, .5); g.fillRect(-f, -f, 1000 + 2 * f, 1000 + 2 * f);
    g.fillStyle = t; g.fillRect(0, 0, 1000, 1000);
  },

  face(g, s, slot, pal) {
    if (g.carve) { g.top = slot.id[0] === 'd' ? 1000 * (BED + .05) * geom(s.n).bar / slot.s : 66 * 1000 / slot.s; return; }
    const t = slot.tint, dark = lab(t)[0] < .64;
    if (slot.id[0] === 'd') {
      const a = mix(t, M.bitumen, .55), gem = (r, c) => poly(g, [[500, 500 - r], [500 + r, 500], [500, 500 + r], [500 - r, 500]], c);
      gem(330, a); gem(262, mix(t, M.shell, dark ? .62 : .75)); if (fine(g, 120, 3)) gem(120, a);
      return;
    }
    if (+slot.id.slice(3) - 1 === s.goal) { disc(g, 500, 500, 340, mix(t, M.bitumen, .72)); rosette(g, 500, 500, 308, t, mix(t, M.bitumen, .72)); return; }
    // squares within squares
    g.strokeStyle = mix(t, pal.ink, .5); g.lineWidth = 36;
    for (const q of [205, 88]) if (fine(g, q, 5)) { rr(g, 500 - q, 500 - q, 2 * q, 2 * q, 22); g.stroke(); }
  },

  act(s, a, ctx) {
    const no = k => { s.no ^= 1; ctx.v.no = { k, t0: ctx.now }; ctx.sound('no'); return true; };
    if (a.type !== 'tap' && a.type !== 'swipe') return false;
    const id = a.slot || '', c = id[0] === 'p' ? +id.slice(3) - 1 : id ? s.at[+id.slice(1) - 1] : clamp(Math.floor((a.x - 40) / COL), 0, 2);
    const move = (k, to) => { s.at[k] = to; s.last = k; s.up = -1; ctx.sound('place'); return true; };
    if (a.type === 'swipe') {
      const k = top(s, c), step = { left: -1, right: 1 }[a.dir];
      if (k < 0) return false;
      if (!step) {
        const up = a.dir === 'up' ? c : -1;
        if (s.up === up) return false;
        s.up = up; if (up >= 0) s.last = k; ctx.sound('tick'); return true;
      }
      for (let to = c + step; to >= 0 && to < 3; to += step) if (fits(s, k, to)) return move(k, to);
      s.up = c; s.last = k; return no(k);
    }
    if (s.up < 0) {
      const k = top(s, c);
      if (k < 0) { ctx.sound('no'); return false; }
      s.up = c; s.last = k; ctx.sound('tick'); return true;
    }
    if (c === s.up) { s.up = -1; ctx.sound('tick'); return true; }
    const k = top(s, s.up);
    return fits(s, k, c) ? move(k, c) : no(k);
  },
  status(s) { return won(s) ? 'won' : null; },

  boon(s, id) {
    if (won(s)) return 'The tower was finished already.';
    if (id[0] === 'p') {
      let i = 0; s.up = -1;
      while (i < 3 && !won(s)) { push(s, best(s)); i++; }
      return won(s) ? 'The tower is finished.' : 'Three good moves are made.';
    }
    const k = +id.slice(1) - 1;
    gather(s, k); s.last = k;
    if (won(s)) return 'The tower is finished.';
    const p = pegName(s, s.at[k]);
    return k ? `${WORDS[k + 1]} discs are stacked on the ${p}.` : `The smallest disc moves to the ${p}.`;
  },
  stake(s, id) {
    if (won(s)) return 'nothing changes, because the tower is finished';
    if (id[0] === 'p') return togo(s) <= 3 ? 'the tower is finished' : 'three good moves are made for you';
    const q = copy(s), k = +id.slice(1) - 1;
    gather(q, k);
    if (won(q)) return 'the tower is finished';
    const p = pegName(q, q.at[k]);
    if (s.at.slice(0, k + 1).every(c => c === s.at[k]) && s.at[k] === wanted(s, k)) return `a bigger disc moves, and ${k ? 'these follow' : 'this one follows'} to the ${p}`;
    return k ? `this disc and the smaller ones are stacked on the ${p}` : `this disc moves to the ${p}, where it is needed`;
  },
  auto(s) {
    const m = best(s); if (!m) return null;
    const from = s.at[m[0]];
    if (s.up >= 0) return { type: 'tap', slot: 'peg' + ((s.up === from ? m[1] : s.up) + 1) };
    return { type: 'tap', slot: 'd' + (m[0] + 1), to: 'peg' + (m[1] + 1) };
  },
};
