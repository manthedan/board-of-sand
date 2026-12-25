// The fleet. Two seas, and on each a fleet the other side cannot see. You throw a stone into theirs, they throw one into yours; whoever strikes a boat throws again. When all of a boat is
// struck it goes down, and since boats never touch each other, the water around it is empty and clears itself. Whoever has found all boats first has won.
// s.see: what is known of their sea, one sign for each cell: '.' nothing, 'o' a stone fell into water, '-' water that showed itself, 'x' a boat is struck, '#' it has gone down. s.got: the same for yours.
// s.foe, s.own: the boats, [first cell, length, 1 if it lies upright].
// They play fair. All they know when they throw is s.got and which of your boats still float, and that is all that hunt() is given: never s.own. The same goes for auto() on your side.
// node tools/laws/hands/fleet.mjs moves your boats about behind their back and looks whether they notice.
import { M, tray, disc, ring, poly, rr, line, mix, shade, fine, fade, clamp, lerp, ss, easeOut, easeInOut } from '../lib.js';

const FIRE = '#ff9a3c';
/* ---------- the boats ---------- */
const SEAS = [[7, 5, [3, 2, 2, 1]], [8, 6, [4, 3, 2, 1]], [9, 7, [4, 3, 2, 2, 1]]], sizeOf = hard => SEAS[hard < .34 ? 0 : hard < .67 ? 1 : 2];
const cellsOf = ([i, n, up], w) => Array.from({ length: n }, (_, k) => i + k * (up ? w : 1));
const around = {}; for (const [w, h] of SEAS) around[w] = Array.from({ length: w * h }, (_, i) => { const x = i % w, y = i / w | 0, out = []; for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) if (a !== x || b !== y) out.push(b * w + a); return out; });
/** Boats on an empty sea, none beside another. free: the cells they may lie on. */
function anchor(rng, w, h, lens, free = null, taken = []) {
  for (let go = 0; go < 60; go++) {
    const no = new Set(taken), out = []; for (const n of lens) {
      let spot = null; for (let k = 0; k < 40 && !spot; k++) { const up = rng.int(2), x = rng.int(up ? w : w - n + 1), y = rng.int(up ? h - n + 1 : h), b = [y * w + x, n, up]; if (y < 0 || x < 0 || cellsOf(b, w).some(c => c < 0 || c >= w * h || no.has(c) || free && !free(c))) continue; spot = b; }
      if (!spot) break; out.push(spot); for (const c of cellsOf(spot, w)) { no.add(c); for (const q of around[w][c]) no.add(q); }
    }
    if (out.length === lens.length) return out;
  }
  return null;
}
const put = (t, i, c) => t.slice(0, i) + c + t.slice(i + 1);
/** A stone falls on cell i: what is known afterwards, and the boat that goes down by it, if one does (its number, or -1). */
function strike(see, boats, w, i) {
  const k = boats.findIndex(b => cellsOf(b, w).includes(i)); if (k < 0) return [put(see, i, 'o'), -1, false]; see = put(see, i, 'x'); return cellsOf(boats[k], w).every(c => see[c] === 'x') ? [sink(see, boats[k], w), k, true] : [see, -1, true];
}
function sink(see, b, w) { for (const c of cellsOf(b, w)) { see = put(see, c, '#'); for (const q of around[w][c]) if (see[q] === '.') see = put(see, q, '-'); } return see; }
const afloat = (see, boats) => boats.filter(b => see[b[0]] !== '#');
const status = s => (!afloat(s.see, s.foe).length ? 'won' : !afloat(s.got, s.own).length ? 'lost' : null);

/* ---------- how to look for a boat ---------- */
/** Where to throw next, from what one has seen and nothing else. see: the sea as it is known; lens: how long the boats are that still float. wit 1 weighs every way a boat could still lie and takes the likeliest cell; the less wit, the more it throws where it pleases. */
function hunt(see, w, h, lens, wit, rng) {
  const n = w * h, sum = new Float64Array(n), hot = see.includes('x'), bad = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (see[i] === 'x') { const x = i % w; for (const q of around[w][i]) if (q % w !== x && (q / w | 0) !== (i / w | 0)) bad[q] = 1; }      // a boat is straight and touches no other: nothing lies across the corner of a hit
  for (const l of lens) for (let up = 0; up < (l > 1 ? 2 : 1); up++) for (let y = 0; y <= (up ? h - l : h - 1); y++) for (let x = 0; x <= (up ? w - 1 : w - l); x++) {
    const a = y * w + x, d = up ? w : 1; let ok = true, hits = 0; for (let k = 0; k < l && ok; k++) { const c = see[a + k * d]; if (c === 'x') hits++; else if (c !== '.' || bad[a + k * d]) ok = false; }
    if (!ok || hot && !hits || hits === l) continue; const v = hits ? 12 ** hits : 1; for (let k = 0; k < l; k++) if (see[a + k * d] === '.') sum[a + k * d] += v;
  }
  const all = []; let top = 0; for (let i = 0; i < n; i++) if (see[i] === '.') { all.push(i); if (sum[i] > top) top = sum[i]; } if (!all.length) return -1;
  if (!rng) return all.reduce((a, b) => (sum[b] > sum[a] ? b : a)); if (hot) { const l = all.filter(i => sum[i] > (wit > .5 ? top * .7 : 0)); return l.length ? rng.pick(l) : rng.pick(all); }      // beside a hit everybody looks beside the hit
  if (rng.chance(wit)) { const l = all.filter(i => sum[i] >= top * .86); return rng.pick(l); } const a = rng.pick(all), b = rng.pick(all); return wit < .3 && sum[b] < sum[a] ? b : a;
}
/** All the stones one needs to find these boats from here on: [the cells, how many of them fell into water]. */
function alone(see, boats, w, h, wit, rng) { const out = []; let miss = 0; for (let k = 0; k < 80 && afloat(see, boats).length; k++) { const i = hunt(see, w, h, afloat(see, boats).map(b => b[1]), wit, rng), r = strike(see, boats, w, i); see = r[0]; if (!r[2]) miss++; out.push([i, r[2]]); } return [out, miss]; }
const wits = hard => lerp(.12, 1, hard), blind = (w, h) => '.'.repeat(w * h);

/* ---------- dealing: a game that is under way already ---------- */
function deal(rng, hard) {
  const [w, h, lens] = sizeOf(hard), foe = anchor(rng, w, h, lens), own = anchor(rng, w, h, lens), all = blind(w, h), stones = 5.5 + 15 * hard + 4 * hard ** 4;
  /** So much of a whole hunt is over that `left` of it is still to come. */
  const cut = (boats, wit, left) => { const [l] = alone(all, boats, w, h, wit, rng); let see = all, k = l.length, m = 0; while (k > 0 && left(l.length - k, m) > 0) { k--; if (!l[k][1]) m++; }
    for (;; k--) { see = all; for (let i = 0; i < k; i++) see = strike(see, boats, w, l[i][0])[0]; const f = afloat(see, boats); if (!k || f.length > 1 && f.flatMap(b => cellsOf(b, w)).filter(c => see[c] === '.').length > 2) return [see, m]; if (!l[k - 1][1]) m++; } };      // one last boat, or two that are as good as found, would be no game
  const [see, m] = cut(foe, .9, n => stones - n), [got] = cut(own, wits(hard), (n, k) => Math.max(3, m + lerp(4, -.4, hard ** .8)) - k);
  return { w, h, foe, own, see, got, t: 1, shot: null, last: -1, hard: +hard.toFixed(2) };
}

/* ---------- where things lie ---------- */
const FRAME = 84, SEA = 58, BED = 4, TILE = 72, FLY = 520, SMALL = 210;      // heights: the edge of the basins, the water, its ground, the top of a stone that hides a cell
const geo = {}; for (const [w, h, lens] of SEAS) {
  const c = Math.min(920 / w, 690 / h), W = c * w, H = c * h, q = SMALL / h, rows = [lens.slice(0, 2), lens.slice(2)], moulds = []; const U = 70; rows.forEach((l, r) => { let x = 930 - l.reduce((a, n) => a + n * U + 22, -22); for (const n of l) { moulds.push([x + n * U / 2, 803 + r * 104, n]); x += n * U + 22; } });
  geo[w] = { c, x: (1000 - W) / 2, y: 40 + (690 - H) / 2, W, H, q, X: 44, Y: 750, QW: q * w, QH: SMALL, U, moulds };
}
const mid = (s, i) => { const g = geo[s.w]; return [g.x + (i % s.w + .5) * g.c, g.y + ((i / s.w | 0) + .5) * g.c]; }, small = (s, i) => { const g = geo[s.w]; return [g.X + (i % s.w + .5) * g.q, g.Y + ((i / s.w | 0) + .5) * g.q]; };
const middle = (s, b, at) => { const l = cellsOf(b, s.w), [x, y] = at(s, l[0]), [X, Y] = at(s, l[l.length - 1]); return [(x + X) / 2, (y + Y) / 2]; };
/** A boat seen from above, n long and pointed at both ends. */
function hull(x, y, n, wide, up, k = 1) { const l = n * .5, P = []; for (const s of [1, -1]) for (let i = 0; i <= 12; i++) { const t = -1 + i / 6, a = s * t * l, b = -s * wide * (.07 + .93 * (1 - Math.abs(t) ** 2.6) ** .8); P.push([a * k, b * k]); } return P.map(([a, b]) => (up ? [x - b, y + a] : [x + a, y + b])); }
const since = (v, k, now) => { const t = v.when && v.when[k]; return t === undefined || v.calm ? 1e9 : now - t; };

/* ---------- what happens ---------- */
const note = (ctx, k, late = 0) => { (ctx.v.when ||= {})[k] = ctx.now + late; };
const COUNT = ['', 'one', 'two', 'three', 'four'];
/** Their sea is known better than before: note when each cell opened, so that it can be seen, from cell i outwards. */
function reveal(s, see, i, ctx) { const x = i % s.w, y = i / s.w | 0; for (let c = 0; c < see.length; c++) if (s.see[c] === '.' && see[c] !== '.') note(ctx, 'c' + c, c === i ? 0 : 90 * Math.hypot(c % s.w - x, (c / s.w | 0) - y)); s.see = see; }
function land(s, ctx) {
  const [who, i] = s.shot; s.shot = null;
  if (who === 1) {
    const [see, k, hit] = strike(s.see, s.foe, s.w, i); s.last = i; note(ctx, 'fall' + i); reveal(s, see, i, ctx); ctx.sound(hit ? 'clear' : 'drop'); if (k >= 0) { note(ctx, 'down' + k); ctx.sound('turn'); if (!status(s)) ctx.say(`You have found a boat of ${COUNT[s.foe[k][1]]}. The water around it is empty.`); } if (!hit) s.t = 2;
  } else {
    const [got, k, hit] = strike(s.got, s.own, s.w, i); s.got = got; note(ctx, 'hurt' + i); ctx.sound(hit ? 'clear' : 'drop', { k: .5 }); if (k >= 0) { note(ctx, 'lost' + k); if (!status(s)) ctx.say(`They have found your boat of ${COUNT[s.own[k][1]]}.`); } if (!hit) s.t = 1;
  }
}
function throwAt(s, who, i, ctx) { s.shot = [who, i]; ctx.v.fly = ctx.now; ctx.sound(who === 1 ? 'string' : 'reply'); }
/** The boat that is nearest to cell i among those not found yet: its number. */
const nearest = (s, i) => { const [x, y] = [i % s.w, i / s.w | 0]; let k = -1, d = 1e9; s.foe.forEach((b, j) => { if (s.see[b[0]] === '#') return; for (const c of cellsOf(b, s.w)) { const e = Math.hypot(c % s.w - x, (c / s.w | 0) - y); if (e < d) { d = e; k = j; } } }); return k; };
const hidden = (s, b) => cellsOf(b, s.w).filter(c => s.see[c] === '.');
/** The water in the row and the column of a cell. */
const cross = (s, i) => { const boat = new Set(s.foe.flatMap(b => cellsOf(b, s.w))), out = []; for (let c = 0; c < s.see.length; c++) if (s.see[c] === '.' && !boat.has(c) && c !== i && (c % s.w === i % s.w || (c / s.w | 0) === (i / s.w | 0))) out.push(c); return out; };

/* ---------- drawing ---------- */
const looks = pal => { const stone = mix(mix(M.shell, M.jasper, .10), M.bitumen, .20); return { stone, dark: mix(stone, M.bitumen, .5), bed: mix(M.lapis, M.bitumen, .72), water: mix(M.lapis, M.bitumen, .34), hide: mix(mix(M.lapis, pal.tint, .12), M.slate, .12), mine: mix(M.shell, M.gold, .25), theirs: M.carnelian }; };
const DIVE = 1900;

const game = {
  id: 'fleet', name: 'The fleet', age: 'Pencil and paper, about 1914', against: true,
  rule: 'Tap their sea to throw a stone, and find all their boats before they find yours. Whoever strikes a boat throws again.',
  boonRule: 'Win inside a cell and you see what lies under it: a boat is found whole, and around water all the water in its row and column shows.',
  tween: 200, relief: { inset: .8, bevel: 10 }, noTween: true,

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), last = rng.pick([0, 1, 2].filter(k => hidden(s, s.foe[k]).length)); if (last === undefined) return this.near(rng, { hard }); s.foe.forEach((b, k) => { if (k !== last) s.see = sink(s.see, b, s.w); });
    if (!hidden(s, s.foe[last]).length || status(s)) return this.near(rng, { hard }); return { s, home: 'c' + rng.pick(hidden(s, s.foe[last])) };
  },

  slots(s, pal) {
    const g = geo[s.w], L = looks(pal), out = []; for (let i = 0; i < s.see.length; i++) { const [x, y] = mid(s, i), c = s.see[i]; out.push({ id: 'c' + i, x: x - g.c / 2 + 3, y: y - g.c / 2 + 3, s: g.c - 6, enter: 'none', dim: c === '.' ? 1 : .45, tint: c === '.' ? shade(L.hide, ((i * 7) % 5 - 2) * .012) : c === 'x' ? mix(M.jasper, M.bitumen, .45) : L.water, label: c === '.' ? 'a cell of their sea' : c === 'x' ? 'a burning boat' : c === '#' ? 'a wreck' : 'open water' }); } return out;
  },

  base(g, s, pal, v, now) {
    const T = g.carve, L = looks(pal), G = geo[s.w], h = (z, t) => { if (T) g.at(z, t); }, rich = fine(g, 40, 6);
    g.fillStyle = pal.bg; g.fillRect(0, 0, 1000, 1000);
    h(0, FRAME); g.fillStyle = L.stone; g.beginPath(); g.roundRect(8, 8, 984, 984, 30);
    if (T) { hole(g, G.x, G.y, G.W, G.H, 10); hole(g, G.X, G.Y, G.QW, G.QH, 8); for (const [x, y, n] of G.moulds) ring2(g, hull(x, y, n * G.U - 8, G.U * .34, 0)); g.fill('evenodd'); } else g.fill();
    h(0, BED); g.fillStyle = L.bed; g.fillRect(G.x, G.y, G.W, G.H); g.fillRect(G.X, G.Y, G.QW, G.QH);
    s.foe.map(b => b[1]).forEach((n, k) => { const [x, y] = G.moulds[k]; if (T) g.at(0, FRAME - 26); poly(g, hull(x, y, n * G.U - 8, G.U * .34, 0), L.dark); });
    if (T) { g.solid('fleet sea', { x: G.x + G.W / 2, y: G.y + G.H / 2, s: Math.max(G.W, G.H / .75) + 6, z: SEA, color: M.lapis, glow: .9 }); g.solid('fleet sea', { x: G.X + G.QW / 2, y: G.Y + G.QH / 2, s: Math.max(G.QW, G.QH / .75) + 4, z: SEA, color: M.lapis, glow: .4 }); g.at(); }
    if (rich) { h(FRAME - 1, 5); g.strokeStyle = mix(M.carnelian, L.stone, .2); g.lineWidth = 6; rr(g, 21, 21, 958, 958, 20); g.stroke(); if (T) g.at(); }
    if (!T) { g.strokeStyle = mix(L.water, M.turquoise, .3); g.lineWidth = 2; if (rich) for (let i = 1; i < s.w; i++) line(g, [[G.X + i * G.q, G.Y], [G.X + i * G.q, G.Y + G.QH]], mix(L.bed, M.turquoise, .22), 1.5); }
  },
  /** One boat. wreck: it lies on the ground. */
  boat(g, x, y, n, c, up, z, col, o) { g.solid('fleet boat ' + n, { x, y, s: c, z, color: col, rim: M.bitumen, turn: up ? Math.PI / 2 : 0, ...o }); },

  cell(g, s, k, pal, v, now) {
    const i = +k.id.slice(1), c = s.see[i], h = 1000 / k.s, L = looks(pal);
    if (g.carve) {
      const t = c === '.' ? 0 : since(v, k.id, now), q = clamp(t / 420), z = -(q ** 2) * 74; if (t < 0 || c === '.' || q < 1) { const Z = t < 0 ? 0 : z; g.at((26 + Z) * h, (TILE - 34) * h); rr(g, 6, 6, 988, 988, 70); g.fillStyle = k.tint; g.fill(); g.at((TILE - 9 + Z) * h, 9 * h); rr(g, 50, 50, 900, 900, 46); g.fillStyle = shade(k.tint, .05); g.fill(); g.at(); g.top = (TILE + Z) * h; if (c !== '.') g.top = Math.max((BED + 4) * h, g.top); return; }
      g.top = (BED + 4) * h; return;
    }
    if (c === '.') { rr(g, 14, 14, 972, 972, 80); g.fillStyle = k.tint; g.fill(); return; } g.fillStyle = L.bed; g.fillRect(-20, -20, 1040, 1040); if (fine(g, 200, 5)) { g.strokeStyle = mix(L.bed, M.turquoise, .28); g.lineWidth = 22; for (const y of [250, 750]) { g.beginPath(); g.moveTo(150, y); g.quadraticCurveTo(325, y - 90, 500, y); g.quadraticCurveTo(675, y + 90, 850, y); g.stroke(); } }
  },
  face(g, s, k) {
    if (g.carve) return; const c = s.see[+k.id.slice(1)]; if (c === 'o') ring(g, 500, 500, 250, 60, mix(M.shell, M.turquoise, .3)); if (c === 'x') flame2(g, 500, 520, 360);
  },
  over(g, s, pal, v, now) {
    const T = g.carve, L = looks(pal), G = geo[s.w];
    if (!T) {
      s.foe.forEach((b, k) => { const [mx, my, n] = G.moulds[k], down = s.see[b[0]] === '#'; if (down) { const [x, y] = middle(s, b, mid); fade(g, .8, () => { poly(g, hull(x, y, b[1] * G.c - 14, G.c * .3, b[2]), mix(L.theirs, M.bitumen, .3)); }); poly(g, hull(mx, my, n * G.U - 16, G.U * .28, 0), M.gold); } });
      s.own.forEach(b => { const [x, y] = middle(s, b, small), down = s.got[b[0]] === '#'; poly(g, hull(x, y, b[1] * G.q - 5, G.q * .32, b[2]), down ? mix(L.mine, L.bed, .7) : L.mine); }); for (let i = 0; i < s.got.length; i++) { const [x, y] = small(s, i); if (s.got[i] === 'o') disc(g, x, y, G.q * .16, mix(M.carnelian, M.shell, .3)); if (s.got[i] === 'x' || s.got[i] === '#') disc(g, x, y, G.q * .22, M.jasper); } return;
    }
    // their sea
    const Z = SEA, c = G.c, still = v.calm;
    s.foe.forEach((b, k) => {
      const [mx, my, n] = G.moulds[k]; if (s.see[b[0]] !== '#') return; const [x, y] = middle(s, b, mid), t = since(v, 'down' + k, now);
      const up = t < DIVE ? ss(120, 620, t) * (1 - ss(1050, DIVE, t)) : 0, lean = t < DIVE ? ss(950, 1500, t) : 1;      // it comes up, burns, and goes down by the bow
      this.boat(g, x, y, b[1], c * .97, b[2], lerp(BED + 5, SEA - 8, up), mix(L.theirs, M.bitumen, lerp(.42, .08, up)), { tilt: b[2] ? 0 : (lean * .16 + up * .03 * Math.sin(now / 160)), kz: lerp(.62, 1, up) });
      if (t < DIVE) for (const q of cellsOf(b, s.w)) { const [a, e] = mid(s, q); if (up > .05) { g.solid('flame', { x: a, y: e, s: c * .8 * up, z: SEA + 14 * up, color: FIRE }); g.solid('smoke', { x: a, y: e, s: c * 1.1, z: SEA + 40, glow: up }); } for (const d of [0, 420, 900]) { const r = (t - d) / 1100; if (r > 0 && r < 1) g.solid('stars ripple', { x: a, y: e, s: c * (.5 + 1.5 * r), z: SEA + 2, color: M.shell, glow: .35 * (1 - r) ** 2 }); } }
      const m = t < DIVE ? easeOut(clamp((t - 1100) / 600)) : 1; if (m > 0) g.solid('fleet boat ' + n, { x: mx, y: my, s: G.U * .96, z: FRAME - 21 + (1 - m) * 90, color: M.gold, rim: M.gold, kz: .7 });
    });
    for (let i = 0; i < s.see.length; i++) {
      const w = s.see[i]; if (w !== 'x' && w !== 'o') continue; const [x, y] = mid(s, i), t = since(v, 'fall' + i, now);
      if (w === 'x') { g.solid('fleet flotsam', { x, y, s: c * .9, z: SEA - 4 - (t < 300 ? (1 - t / 300) * 30 : 0), color: mix(L.theirs, M.bitumen, .25), rim: M.bitumen, turn: i * 1.7 }); const f = clamp(t / 260); g.solid('flame', { x, y, s: c * .66 * easeOut(f), z: SEA + 5, color: FIRE }); g.solid('pool', { x, y, s: c * 1.5, z: SEA + 3, glow: 0 }); if (!still) g.solid('smoke', { x, y, s: c * 1.1, z: SEA + 50, glow: .6 }); }
      else { g.solid('fleet stone', { x: x + 9 * Math.sin(i * 5), y: y + 9 * Math.cos(i * 3), s: c * .3, z: BED + 6 + (t < 700 ? (1 - t / 700) * (SEA - 20) : 0), color: M.shell }); g.solid('stars ripple', { x, y, s: c * .62, z: SEA + 1.5, color: M.shell, glow: .16 }); }
      if (t < 1300) { for (const d of [0, 180, 380]) { const r = (t - d) / 900; if (r > 0 && r < 1) g.solid('stars ripple', { x, y, s: c * (.3 + 1.5 * easeOut(r)), z: SEA + 2, color: M.shell, glow: .8 * (1 - r) ** 1.5 }); } if (t < 620) g.solid('fleet splash', { x, y, s: c * (.55 + .5 * t / 620), z: SEA, color: M.shell, glow: 1 - t / 620, kz: Math.max(.05, 1.5 * Math.sin(Math.PI * clamp((t + 60) / 680))) }); }
    }
    // yours
    s.own.forEach((b, k) => {
      const [x, y] = middle(s, b, small), down = s.got[b[0]] === '#', t = since(v, 'lost' + k, now), d = down ? clamp(t / 1200) : 0, bob = 0;
      this.boat(g, x, y, b[1], G.q * .98, b[2], lerp(SEA - 3, SEA - 17, ss(.3, 1, d)) + bob, down ? mix(L.mine, M.bitumen, .5 * d) : L.mine, { tilt: b[2] ? 0 : .2 * ss(.2, .8, d), kz: 1.15 - .4 * d });
    });
    for (let i = 0; i < s.got.length; i++) {
      const w = s.got[i]; if (w === '.' || w === '-') continue; const [x, y] = small(s, i), t = since(v, 'hurt' + i, now), q = G.q;
      if (w === 'x') g.solid('flame', { x, y, s: q * 1.5 * easeOut(clamp(t / 260)), z: SEA + 6, color: FIRE }); else if (w === 'o') { g.solid('fleet stone', { x, y, s: q * .5, z: SEA - 6, color: M.carnelian }); } else if (t < 1500) g.solid('flame', { x, y, s: q * 1.5 * (1 - t / 1500), z: SEA + 4, color: FIRE });
      if (t < 1100) for (const e of [0, 260]) { const r = (t - e) / 800; if (r > 0 && r < 1) g.solid('stars ripple', { x, y, s: q * (.5 + 2.6 * easeOut(r)), z: SEA + 2, color: w === 'o' ? M.shell : M.jasper, glow: .9 * (1 - r) ** 1.5 }); }
    }
    if (s.shot && !still && v.fly !== undefined) {      // the stone on its way
      const [who, i] = s.shot, q = clamp((now - v.fly) / FLY), [x, y] = (who === 1 ? mid : small)(s, i), [a, b] = who === 1 ? [G.X + G.QW * .5, G.Y + G.QH * .4] : [G.x + G.W * .5, G.y + G.H * .3], size = who === 1 ? c * .3 : c * .22;
      const X = lerp(a, x, q), Y = lerp(b, y, q), H = lerp(SEA + 10, SEA, q) + Math.sin(Math.PI * q) * (who === 1 ? 250 : 190); g.solid('fleet stone', { x: X, y: Y, s: size, z: H, color: who === 1 ? M.shell : M.carnelian, tilt: q * 9, turn: .4 });
    }
  },
  /** A stone is only on its way for a moment: on a board that plays by itself in the background it may be long until the next step. */
  live(s, v, now) { if (v.calm) return false; if (s.shot && now - v.fly < FLY + 300) return true; for (const k in v.when || {}) { const t = now - v.when[k]; if (t < (k[0] === 'd' ? DIVE : k[0] === 'c' ? 480 : 1500)) return true; delete v.when[k]; } return false; },

  act(s, a, ctx) {
    if (a.type !== 'tap' || status(s) || s.shot || s.t !== 1) return false; let i = a.slot ? +a.slot.slice(1) : -1; const G = geo[s.w];
    if (i < 0) { if (a.x == null || a.x < G.x || a.y < G.y || a.x > G.x + G.W || a.y > G.y + G.H) return false; i = Math.min(s.w - 1, (a.x - G.x) / G.c | 0) + s.w * Math.min(s.h - 1, (a.y - G.y) / G.c | 0); }
    if (s.see[i] !== '.') { ctx.sound('no'); return false; } throwAt(s, 1, i, ctx); return true;
  },
  pending(s) { return status(s) ? 0 : s.shot ? FLY : s.t === 2 ? 430 : 0; },
  step(s, ctx) { if (s.shot) land(s, ctx); else if (s.t === 2) throwAt(s, 2, hunt(s.got, s.w, s.h, afloat(s.got, s.own).map(b => b[1]), wits(s.hard), ctx.rng), ctx); },
  status,

  boon(s, id, ctx) {
    const i = +id.slice(1), k = s.foe.findIndex(b => cellsOf(b, s.w).includes(i)); if (s.shot) s.shot = null; s.t = 1;
    if (s.see[i] === '.' && k >= 0) { note(ctx, 'down' + k); reveal(s, sink(s.see, s.foe[k], s.w), i, ctx); return `There was a boat of ${COUNT[s.foe[k][1]]} under it, and you have found all of it.`; }
    const l = cross(s, i); if (s.see[i] === '.' || l.length > 1 && s.see[i] !== 'x' && s.see[i] !== '#') { let see = s.see[i] === '.' ? put(s.see, i, '-') : s.see; const was = s.see[i]; for (const c of l) see = put(see, c, '-'); reveal(s, see, i, ctx); return was === '.' ? (l.length ? 'Only water, but now all the water in its row and column shows.' : 'Only water, and now you know it.') : 'All the water in its row and column shows.'; }
    const n = nearest(s, i), b = s.foe[n], c = hidden(s, b)[0], [see, down] = strike(s.see, s.foe, s.w, c); note(ctx, 'fall' + c); if (down >= 0) note(ctx, 'down' + down); reveal(s, see, c, ctx); return down >= 0 ? 'The nearest boat showed itself, and it is found.' : 'The nearest boat showed its bow.';
  },
  stake(s, id) { const i = +id.slice(1); return s.see[i] === '.' ? 'you see what lies under this cell, and a boat would be found whole' : s.see[i] !== 'x' && s.see[i] !== '#' && cross(s, i).length > 1 ? 'all the water in this row and column shows' : 'the nearest boat shows its bow'; },
  /** A cell that hides one of their boats still. While the board is alive nobody may be told. */
  wound(s) { const l = s.foe.filter(b => hidden(s, b).length).sort((a, b) => hidden(s, b).length - hidden(s, a).length); return 'c' + hidden(s, l[0])[0]; },
  revive(s, id, ctx) {
    const was = s.see, when = { ...ctx.v.when }, { w, h } = s, wit = wits(s.hard); let say = this.boon(s, id, ctx);
    if (status(s) === 'won') { s.see = was; ctx.v.when = when; const l = hidden(s, afloat(was, s.foe)[0]), i = +id.slice(1), c = l.includes(i) ? i : l[0]; say = ''; if (l.length > 1) { note(ctx, 'fall' + c); reveal(s, put(was, c, 'x'), c, ctx); say = 'Their last boat is struck, but it still floats. '; } } else say += ' ';      // the last boat found whole would be the win itself
    /** How many stones into water it takes to find these boats, in the mean; when it is hardly any, it counts for less still. */
    const mean = (see, boats, wit, n) => { let m = 0; for (let q = 0; q < n; q++) { const k = alone(see, boats, w, h, wit, ctx.rng)[1]; m += k < 3 ? k - 3 : k; } return m / n; };
    /** Smoke over a sea: boats that were found slip away in it, small ones first, and it hides water one had looked into. As much of it as it takes to make `want` stones of it. [boats, what is known, how many slipped away] */
    const smoke = (see, boats, wit, want, from, to, keep = -1) => {
      let best = null, off = 1e9; const down = boats.map((_, q) => q).filter(q => see[boats[q][0]] === '#' && q !== keep).sort((a, b) => boats[a][1] - boats[b][1]);
      for (let n = Math.min(from, down.length); n && n <= Math.min(to, down.length); n++) for (const thick of [.35, .7, 1]) {
        const go = down.slice(0, n).reverse(), swim = boats.filter((b, q) => !go.includes(q) && see[b[0]] !== '#').flatMap(b => cellsOf(b, w)); let got = blind(w, h); boats.forEach((b, q) => { if (!go.includes(q) && see[b[0]] === '#') got = sink(got, b, w); }); for (const c of swim) if (see[c] === 'x') got = put(got, c, 'x');
        const slip = anchor(ctx.rng, w, h, go.map(q => boats[q][1]), c => got[c] === '.', swim.flatMap(c => [c, ...around[w][c]])); if (!slip) continue; const all = boats.map((b, q) => (go.includes(q) ? slip[go.indexOf(q)] : b)), boat = new Set(all.flatMap(b => cellsOf(b, w))); got = [...got].map((c, q) => (c === '.' && !boat.has(q) && see[q] !== '.' && !ctx.rng.chance(thick) ? '-' : c)).join('');
        const e = Math.abs(mean(got, all, wit, 8) - want); if (e < off) { off = e; best = [all, got, n]; }
      }
      return best;
    };
    let gone = 0; if (mean(s.see, s.foe, .9, 6) < 1.5) { const r = smoke(s.see, s.foe, .9, 3.4, 1, 2, s.foe.findIndex(b => s.see[b[0]] === '#' && was[b[0]] !== '#')); if (r) [s.foe, s.see, gone] = r; }      // with one stone to go it would be no fight
    const r = smoke(s.got, s.own, wit, Math.max(5, mean(s.see, s.foe, .9, 6) + lerp(1.8, .8, s.hard)), 2, 9), n = r ? r[2] : 0; if (r) { [s.own, s.got] = r; for (const q in ctx.v.when || {}) if (q[0] === 'l' || q[0] === 'h') delete ctx.v.when[q]; } s.shot = null; s.t = 1;
    return `${say}In the smoke ${n === s.own.length ? 'all your boats' : n === 1 ? 'one of your boats' : `${COUNT[n]} of your boats`}${gone ? ` and ${COUNT[gone]} of theirs` : ''} ${n === 1 && !gone ? 'has' : 'have'} slipped away.`;
  },
  auto(s, rng) { if (status(s) || s.shot || s.t !== 1) return null; const i = hunt(s.see, s.w, s.h, afloat(s.see, s.foe).map(b => b[1]), 1, rng); return i < 0 ? null : { type: 'tap', slot: 'c' + i }; },
  sign(g, c) { const P = []; for (let i = 0; i <= 16; i++) { const a = .12 * Math.PI + i / 16 * .76 * Math.PI; P.push([500 + 430 * Math.cos(a), 170 + 430 * Math.sin(a)]); } for (let i = 16; i >= 0; i--) { const a = .06 * Math.PI + i / 16 * .88 * Math.PI; P.push([500 + 470 * Math.cos(a), 60 + 360 * Math.sin(a)]); } poly(g, P, c); for (const y of [760, 900]) { g.strokeStyle = c; g.lineWidth = 60; g.beginPath(); g.moveTo(110, y); g.quadraticCurveTo(305, y - 90, 500, y); g.quadraticCurveTo(695, y + 90, 890, y); g.stroke(); } },
};
function ring2(g, P) { P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); }
function hole(g, x, y, w, h, r) { const P = []; [[x + r, y + r, Math.PI], [x + w - r, y + r, Math.PI * 1.5], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2]].forEach(([X, Y, a]) => { for (let k = 0; k <= 2; k++) { const b = a + k / 2 * Math.PI / 2; P.push([X + r * Math.cos(b), Y + r * Math.sin(b)]); } }); ring2(g, P); }
function flame2(g, x, y, r) { poly(g, [[x, y - r * 1.2], [x + r * .5, y - r * .3], [x + r * .75, y + r * .3], [x + r * .4, y + r * .8], [x - r * .4, y + r * .8], [x - r * .75, y + r * .3], [x - r * .35, y - r * .25]], M.jasper); poly(g, [[x, y - r * .35], [x + r * .4, y + r * .35], [x, y + r * .75], [x - r * .4, y + r * .35]], M.gold); }
export default game;
/** For the checks. */
export const inside = { hunt, strike, afloat, wits, cellsOf, deal, alone, anchor };
