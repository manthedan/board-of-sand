// Reversi. Discs with two faces; the flips run outwards from the disc that caused them.
// s.b holds one digit per cell: 0 empty, 1 yours, 2 theirs, 3 yours and fixed for ever. (Yours are odd.)
import { grid, tray, tile, disc, ring, rosette, poly, mix, lab, clamp, lerp, easeOut, M, fine } from '../lib.js';

/* ---------- the board as numbers ---------- */
const GEO = {};
function geo(n) {
  if (GEO[n]) return GEO[n];
  const rays = [], w = [], e = n - 1;
  for (let i = 0; i < n * n; i++) {
    const r = (i / n) | 0, c = i % n, mine = [];
    for (const [dr, dc] of [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]]) {
      const ray = [];
      for (let R = r + dr, C = c + dc; R >= 0 && C >= 0 && R < n && C < n; R += dr, C += dc) ray.push(R * n + C);
      if (ray.length > 1) mine.push(ray);
    }
    rays.push(mine);
    const a = Math.min(r, e - r), b = Math.min(c, e - c), lo = Math.min(a, b), hi = Math.max(a, b);
    w.push(lo === 0 ? (hi === 0 ? 100 : hi === 1 ? -22 : 12) : lo === 1 ? (hi === 1 ? -42 : -5) : 2);
  }
  // each corner with the three cells that give it away
  const near = [[0, 1, n, n + 1], [e, e - 1, e + n, e + n - 1], [n * e, n * e + 1, n * (e - 1), n * (e - 1) + 1], [n * n - 1, n * n - 2, n * n - 1 - n, n * n - 2 - n]];
  return (GEO[n] = { n, rays, w, near, grid: grid(n) });
}

/** The discs that would turn if side p played at i. Fixed discs carry a line but never turn. */
function flips(G, b, i, p) {
  const out = [], rays = G.rays[i];
  for (let q = 0; q < rays.length; q++) {
    const ray = rays[q], L = ray.length;
    let k = 0;
    if (p === 1) while (k < L && b[ray[k]] === 2) k++;
    else while (k < L && b[ray[k]] & 1) k++;
    if (!k || k === L || !b[ray[k]]) continue;
    for (let j = 0; j < k; j++) if (b[ray[j]] !== 3) out.push(ray[j]);
  }
  return out;
}
function moves(G, b, p) {
  const out = [];
  for (let i = 0; i < b.length; i++) if (!b[i]) { const f = flips(G, b, i, p); if (f.length) out.push([i, f]); }
  return out;
}
const canMove = (G, b, p) => { for (let i = 0; i < b.length; i++) if (!b[i] && flips(G, b, i, p).length) return true; return false; };
const put = (b, [i, f], p) => { b[i] = p; for (let k = 0; k < f.length; k++) b[f[k]] = p; };
const undo = (b, [i, f], p) => { b[i] = 0; for (let k = 0; k < f.length; k++) b[f[k]] = 3 - p; };
const count = b => { let me = 0, foe = 0; for (const x of b) if (x & 1) me++; else if (x) foe++; return [me, foe]; };

/* ---------- thinking ---------- */
let nodes = 0, cap = 0;
function value(G, b, p) {                       // from side p's point of view
  let v = 0;
  for (let i = 0; i < b.length; i++) if (b[i]) v += b[i] & 1 ? G.w[i] : -G.w[i];
  for (const [c, ...by] of G.near) if (b[c]) for (const i of by) if (b[i]) v -= b[i] & 1 ? G.w[i] : -G.w[i];
  return p === 1 ? v : -v;
}
function seek(G, b, p, d, lo, hi, passed) {
  if (++nodes > cap) return 0;
  if (d <= 0) return value(G, b, p);
  const ms = moves(G, b, p);
  if (!ms.length) {
    if (passed) { const [m, f] = count(b), x = (p === 1 ? m - f : f - m); return x * 1000; }
    return -seek(G, b, 3 - p, d, -hi, -lo, true);
  }
  ms.sort((x, y) => G.w[y[0]] - G.w[x[0]]);
  let top = -1e9;
  for (const m of ms) {
    put(b, m, p);
    const v = -seek(G, b, 3 - p, d - 1, -hi, -lo, false);
    undo(b, m, p);
    if (v > top) top = v;
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  // room to move matters while the board is open
  return d === 1 ? top + ms.length * 4 : top;
}
/** Best move for p, looking as deep as `deep`, but at no more than `limit` positions. */
function best(G, b, p, deep, limit) {
  const ms = moves(G, b, p); if (!ms.length) return null;
  ms.sort((x, y) => G.w[y[0]] - G.w[x[0]]);
  let pick = ms[0], score = 0; nodes = 0; cap = limit;
  for (let d = 1; d <= deep; d++) {
    let lo = -1e9, at = null;
    for (const m of ms) {
      put(b, m, p); const v = -seek(G, b, 3 - p, d - 1, -1e9, -lo, false); undo(b, m, p);
      if (nodes > cap) break;
      if (v > lo) { lo = v; at = m; }
    }
    if (nodes > cap) break;
    pick = at; score = lo;
    ms.splice(ms.indexOf(at), 1); ms.unshift(at);     // look at the best one first next time
  }
  return { m: pick, score };
}
const empties = b => { let k = 0; for (const x of b) if (!x) k++; return k; };

/** Their move: careless at first, then greedy, then with an eye for corners. */
function reply(G, b, hard, rng) {
  const ms = moves(G, b, 2);
  if (ms.length < 2) return ms[0];
  if (rng.chance(clamp(.92 - hard * 1.5))) return rng.pick(ms);
  if (hard < .4) return ms.map(m => [m, m[1].length + rng.f() * 1.5 + G.w[m[0]] * hard * .1]).sort((x, y) => y[1] - x[1])[0][0];
  const deep = hard < .6 ? 2 : hard < .8 ? 3 : 4;
  return best(G, b, 2, empties(b) <= deep + 3 ? 12 : deep, 6000).m;
}

/** A few plies of natural play from the four middle discs. `slip` makes them play worse than you. */
function opening(G, rng, plies, slip = 0) {
  const { n } = G, b = Array(n * n).fill(0), h = n / 2, x = rng.int(2);
  b[(h - 1) * n + h - 1] = b[h * n + h] = 1 + x; b[(h - 1) * n + h] = b[h * n + h - 1] = 2 - x;
  let p = plies & 1 ? 2 : 1;
  for (let k = 0; k < plies; k++) {
    const ms = moves(G, b, p);
    if (ms.length) {
      let m = ms[0], top = -1e9;
      for (const q of ms) { const v = G.w[q[0]] - q[1].length * 2 + rng.f() * (p === 1 ? 26 : 26 + slip); if (v > top) { top = v; m = q; } }
      put(b, m, p);
    }
    p = 3 - p;
  }
  return b;
}

/** Whose turn is it, if `p` should be next? 0 when nobody can move. */
function settle(s, p, ctx) {
  const G = geo(s.n);
  if (canMove(G, s.b, p)) s.turn = p;
  else if (canMove(G, s.b, 3 - p)) { s.turn = 3 - p; ctx && ctx.say(p === 1 ? 'You have no move, so they go again.' : 'They have no move, so you go again.'); }
  else s.turn = 0;
}

/* ---------- the way back ---------- */
/** The enemy discs, those nearest to cell i first. */
const around = (s, i) => s.b.map((p, j) => j).filter(j => s.b[j] === 2).map(j => [j, Math.max(Math.abs(j % s.n - i % s.n), Math.abs(((j / s.n) | 0) - ((i / s.n) | 0)))]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
/** How far this is from a fight, 0 the best: room on the board, moves for both, and you a little ahead, as on a fresh one. Below zero: you are too weak. */
function tilt(G, b) {
  const me = moves(G, b, 1).length, foe = moves(G, b, 2).length; if (!me) return -1e6; const v = best(G, b, 1, 3, 500).score, x = v < 25 ? v - 25 : v > 120 ? v - 120 : 0;
  return x < 0 || me < 3 ? Math.min(x, 0) - 15 * Math.max(0, 3 - me) : x + 15 * Math.max(0, 2 - foe);
}
/** A finished board opens again: enemy discs come off from cell i outwards, until a good third of it is free; and then, one by one, those that weigh most,
    theirs or yours, until it is a fight. Returns how many of theirs and how many of yours. */
function reopen(s, i, ring) {
  const G = geo(s.n), off = around(s, i), room = Math.round(s.n * s.n * .38), out = [0, 0, 0], take = j => { out[s.b[j] & 1 ? 1 : 2]++; s.b[j] = 0; };
  for (const [j, far] of off) { if (far > ring && (empties(s.b) >= room || count(s.b)[1] < 6)) break; take(j); }
  for (const j of s.b.map((p, j) => j).filter(j => j !== i && s.b[j] === 1).sort((x, y) => G.w[x] - G.w[y] || x - y)) { if (empties(s.b) >= room || count(s.b)[0] < 6) break; take(j); }
  for (let t = 0, now = tilt(G, s.b); now && t < 10; t++) {
    const p = now < 0 ? 0 : 1, all = s.b.map((q, j) => j).filter(j => j !== i && s.b[j] && (s.b[j] & 1) === p); if (all.length < 4) break;
    let pick = -1, least = Math.abs(now); for (const j of all.sort((x, y) => G.w[y] - G.w[x] || x - y).slice(0, 12)) { const was = s.b[j]; s.b[j] = 0; const v = Math.abs(tilt(G, s.b)); s.b[j] = was; if (v < least) { least = v; pick = j; } }
    if (pick < 0) break; take(pick); now = tilt(G, s.b);
  }
  let over = 0;                                              // and if nobody has a move even so: one of the discs that are left turns over
  if (!canMove(G, s.b, 1)) { let pick = -1, least = 9e5; s.b.forEach((p, j) => { if (!p || j === i) return; s.b[j] = p & 1 ? 2 : 1; const v = Math.abs(tilt(G, s.b)); s.b[j] = p; if (v < least) { least = v; pick = j; } }); if (pick >= 0) { s.b[pick] = s.b[pick] & 1 ? 2 : 1; over = 1; } }
  return [out[2], out[1], over];
}

/* ---------- motion, kept in v only ---------- */
const TURN = 340, GAP = 46;                    // one disc's turn, and the wait per cell of distance
function ripple(s, ctx, at, cells, was, own) {
  const { v, now } = ctx, f = (v.f = v.f || {}), n = s.n;
  for (const i of cells) {
    const dx = i % n - at % n, dy = ((i / n) | 0) - ((at / n) | 0), far = Math.max(Math.abs(dx), Math.abs(dy));
    f[i] = { t0: now + 60 + far * GAP, dir: Math.atan2(dy, dx), was };
  }
  if (own) f[at] = { t0: now, put: true };
}
const busy = (e, now) => now < e.t0 + TURN;

/* ---------- drawing ---------- */
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself: its neighbour on the chequer. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) {
    const a = lab(tint); let d = 9;
    for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.gold, M.slate]) {
      const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (q > .06 && q < d) { d = q; k = m; }
    }
    kinOf.set(tint, k = mix(tint, k, .3));
  }
  return k;
}

/** In the round every disc is the same stone, yours above and theirs below. Turning it over is all that ever happens to it. */
const THICK = 88;                              // half of it
function token(g, s, i, p, pal, e, now) {
  const mine = p & 1, t = e ? clamp((now - e.t0) / TURN) : 1, k = t * t * (3 - 2 * t); let tilt = mine ? 0 : Math.PI, turn = 0, z = 81 + THICK;
  if (e && e.put) z += 620 * (1 - easeOut(t)) ** 1.5; else if (t < 1) { tilt = (e.was === 1 ? 0 : Math.PI) + Math.PI * k; turn = Math.PI / 2 - e.dir; z += 310 * Math.abs(Math.sin(Math.PI * k)) + 170 * Math.sin(Math.PI * t); }
  g.solid('coin', { x: 500, y: 500, s: 1060, kz: THICK / 61.5, z, tilt, turn, color: pal.me, rim: pal.foe });
  if (t === 1 && p === 3) g.solid('bloom', { x: 500, y: 500, s: 620, z: 80 + 2 * THICK, turn: Math.PI / 8, color: pal.accent, rim: pal.me, glow: .1 });
  else if (t === 1 && i === s.last) { g.at(81 + 2 * THICK - 8, 34); g.glow = .3; disc(g, 500, 500, 84, pal.accent); }
  g.top = 80 + 2 * THICK;
}
function coin(g, up, pal, fixed) {
  const top = up === 1 ? pal.me : pal.foe, under = up === 1 ? pal.foe : pal.me, rim = up === 1 ? pal.meRim : pal.foeRim;
  if (!fine(g, 700, 16)) { disc(g, 500, 500, 380, rim); disc(g, 500, 500, 335, top); return; }
  disc(g, 500, 532, 372, rim); disc(g, 500, 482, 372, rim);
  disc(g, 500, 530, 344, under);
  disc(g, 500, 478, 356, rim); disc(g, 500, 478, 340, top);
  if (fixed) return;
  const cut = mix(top, rim, .42);
  if (up === 1) ring(g, 500, 478, 214, 26, cut);
  else { ring(g, 500, 478, 250, 20, cut); disc(g, 500, 478, 96, cut); }
}

export default {
  id: 'reversi', name: 'Reversi', age: 'London, 1883',
  rule: 'Place a disc to trap enemy discs in a line between two of yours, and they turn to your side. Most discs at the end wins.',
  boonRule: 'Win inside an enemy disc and it turns to your side with every enemy disc touching it; an empty cell gets your disc, and your own disc becomes fixed for ever.',

  init(rng, { hard }) {
    const n = hard > .75 ? 8 : 6, G = geo(n), plies = n === 8 ? rng.range(22, 26) : Math.round(lerp(24, 10, clamp(hard * 1.7))) + rng.range(-1, 1);      // the first ones begin near the end
    let keep = null, miss = 1e9;
    const want = lerp(80, 6, clamp(hard * 1.25)), slip = 90 * (1 - hard);   // a start in your favour, less so later on
    for (let k = 0; k < 5 && miss > 14; k++) {
      const b = opening(G, rng, plies & ~1, slip), [me, foe] = count(b);
      if (!canMove(G, b, 1) || !canMove(G, b, 2) || me < 3 || foe < 3) continue;
      const d = Math.abs(best(G, b, 1, 2, 400).score - want);
      if (d < miss) { miss = d; keep = b; }
    }
    if (!keep) { keep = opening(G, rng, 0); }
    return { n, b: keep, turn: 1, last: -1, hard: Math.round(hard * 100) / 100 };
  },

  near(rng, { hard }) {
    // a full board with one cell taken out: filling it decides the game
    const n = hard > .75 ? 8 : 6, G = geo(n), b = opening(G, rng, n * n + 2).map(x => x || 1 + rng.int(2));
    const home = rng.int(n * n), ray = rng.pick(G.rays[home]);
    b[home] = 0; b[ray[0]] = 2; b[ray[1]] = 1;
    for (const i of rng.shuffle([...b.keys()])) {
      const [me, foe] = count(b);
      if (me >= foe - 2 && me <= foe + 4) break;       // close, so that the last disc matters
      if (i === home || i === ray[0] || i === ray[1]) continue;
      b[i] = me < foe ? 1 : 2;
    }
    const s = { n, b, turn: 1, last: -1, hard: Math.round(hard * 100) / 100 };
    for (const i of rng.shuffle([...b.keys()])) {      // and make sure of the result
      const c = b.slice(); put(c, [home, flips(G, c, home, 1)], 1);
      const [me, foe] = count(c); if (me > foe) break;
      if (b[i] === 2 && i !== ray[0]) b[i] = 1;
    }
    return { s, home: 'c' + home };
  },

  relief: { piece: 22, pieceStep: 22 },

  live(s, v, now) {
    if (!v.f) return false;
    for (const k in v.f) if (busy(v.f[k], now)) return true;
    v.f = null; return false;
  },

  slots(s, pal) {
    const G = geo(s.n).grid, two = kin(pal.tint), p = G.s * .018;
    return s.b.map((q, i) => {
      const c = i % s.n, r = (i / s.n) | 0, [x, y] = G.at(c, r);
      return {
        id: 'c' + i, x: x + p, y: y + p, s: G.s - 2 * p, tint: (r + c) & 1 ? two : pal.cell,
        label: q === 3 ? 'your fixed disc' : q === 1 ? 'your disc' : q === 2 ? 'an enemy disc' : 'an empty cell',
      };
    });
  },

  base(g, s, pal) {
    tray(g, pal);
    // the tally: one small stone for every cell, yours from the left, theirs from the right
    const [me, foe] = count(s.b), N = s.b.length, w = 920 / N, y = 966, h = 15; if (g.carve) g.at(0, 13);
    if (!fine(g, w, 4)) {
      g.fillStyle = pal.sunk; g.fillRect(40, y, 920, h);
      g.fillStyle = pal.me; g.fillRect(40, y, me * w, h);
      g.fillStyle = pal.foe; g.fillRect(960 - foe * w, y, foe * w, h);
    } else for (let i = 0; i < N; i++) {
      g.fillStyle = i < me ? pal.me : i >= N - foe ? pal.foe : pal.sunk;
      g.fillRect(40 + i * w + 1.2, y, w - 2.4, h);
    }
    if (g.carve) g.at(0, 20);
    if (fine(g, 20, 4)) poly(g, [[500, 958], [505, 973], [500, 988], [495, 973]], pal.accent);
  },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 60); },

  face(g, s, slot, pal, v, now) {
    const i = +slot.id.slice(1), p = s.b[i];
    if (p && g.carve) { token(g, s, i, p, pal, v.f && !v.calm && v.f[i], now); return; }
    if (g.carve) g.glow = .3;
    if (!p) {
      if (s.turn === 1 && flips(geo(s.n), s.b, i, 1).length) {
        const r = g.carve ? 116 : fine(g, 100, 3) ? 92 : 130;
        if (fine(g, 100, 3)) poly(g, [[500, 500 - r - 26], [526 + r, 500], [500, 526 + r], [474 - r, 500]], pal.bg);
        poly(g, [[500, 500 - r], [500 + r, 500], [500, 500 + r], [500 - r, 500]], pal.accent);
      }
      return;
    }
    // small pictures of the board are kept, so they always show it at rest
    const e = g.px * 1e6 / slot.s > 211 && v && v.f && v.f[i], up = p & 1 ? 1 : 2;
    if (e && busy(e, now)) {
      const t = clamp((now - e.t0) / TURN);
      g.save(); g.translate(500, 500);
      if (e.put) { const k = lerp(1.35, 1, easeOut(clamp(t * 1.6))); g.scale(k, k); g.translate(-500, -500); coin(g, up, pal, p === 3); }
      else {
        const k = Math.cos(Math.PI * t), lift = 1 + .16 * Math.sin(Math.PI * t);
        g.rotate(e.dir); g.scale(Math.max(.09, Math.abs(k)) * lift, lift); g.rotate(-e.dir); g.translate(-500, -500);
        coin(g, k > 0 ? e.was : up, pal, p === 3);
      }
      g.restore(); return;
    }
    coin(g, up, pal, p === 3);
    if (p === 3) rosette(g, 500, 478, 250, mix(pal.me, pal.meRim, .62), pal.me);
    else if (i === s.last) disc(g, 500, fine(g, 700, 16) ? 478 : 500, fine(g, 700, 30) ? 100 : 140, up === 1 && pal.accent === M.lapis ? pal.meRim : pal.accent);
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot || s.turn !== 1) return false;
    const i = +a.slot.slice(1), G = geo(s.n);
    if (s.b[i]) return false;
    const f = flips(G, s.b, i, 1);
    if (!f.length) { ctx.sound('no'); ctx.say('A disc must close a line of enemy discs.'); return false; }
    put(s.b, [i, f], 1); s.last = i; ripple(s, ctx, i, f, 2, true); ctx.sound('place');
    settle(s, 2, ctx);
    return true;
  },
  pending(s) { return s.turn === 2 ? 640 : 0; },
  step(s, ctx) {
    const m = reply(geo(s.n), s.b, s.hard, ctx.rng);
    if (m) { put(s.b, m, 2); s.last = m[0]; ripple(s, ctx, m[0], m[1], 1, true); ctx.sound('reply'); }
    settle(s, 1, ctx);
  },
  status(s) {
    if (s.turn) return null;
    const [me, foe] = count(s.b);
    return me > foe ? 'won' : me < foe ? 'lost' : 'draw';
  },

  boon(s, id, ctx) {
    const i = +id.slice(1), G = geo(s.n), was = s.b[i], c = i % s.n;
    const by = [];
    for (const d of [-1, 0, 1]) for (const e of [-1, 0, 1]) {
      const j = i + d * s.n + e;
      if ((d || e) && c + e >= 0 && c + e < s.n && s.b[j] === 2) by.push(j);
    }
    let say;
    if (was === 1) { s.b[i] = 3; return 'Your disc is fixed for ever.'; }
    if (was === 0) {
      const f = flips(G, s.b, i, 1); put(s.b, [i, f], 1); s.last = i; ripple(s, ctx, i, f, 2, true);
      say = f.length ? `Your disc appears and turns ${f.length === 1 ? 'one' : f.length}.` : 'Your disc appears in the cell.';
    } else {
      for (const j of by) s.b[j] = 1;
      if (was === 2) { s.b[i] = 1; by.push(i); }
      ripple(s, ctx, i, by, 2, false);
      say = was === 3 ? (by.length ? 'The enemy discs around it turn to your side.' : 'Your fixed disc has no enemy beside it.')
        : by.length > 1 ? `${by.length} enemy discs turn to your side.` : 'The enemy disc turns to your side.';
    }
    settle(s, s.turn || 1, null);
    return say;
  },
  /** Their disc in the thick of their discs: nothing else would open the board as far. */
  wound(s) {
    const { n } = s, e = (n - 1) / 2; let at = 0, top = -1;
    s.b.forEach((p, i) => { if (p !== 2) return; const v = around(s, i).filter(q => q[1] < 2).length * 10 - Math.max(Math.abs(i % n - e), Math.abs(((i / n) | 0) - e)); if (v > top || top < 0) { top = v; at = i; } });
    return 'c' + at;
  },
  revive(s, id, ctx) {
    const at = this.wound(s), i = +id.slice(1), G = geo(s.n), hit = id === at; let say = hit ? 'Their disc was never there.' : this.boon(s, id, ctx), few = 0;
    const near = around(s, i).filter(q => q[0] !== i).map(q => q[0]), by = [];       // hardly a disc of yours left: some of theirs come over first
    for (let [me] = count(s.b); me + few < 5 && few < near.length - 4; few++) { const j = near[hit ? near.length - 1 - few : few]; s.b[j] = 1; by.push(j); }
    const [k, own, over] = reopen(s, i, hit ? 1 : 0); s.last = -1;
    for (const [j] of around(s, i)) { if (canMove(G, s.b, 1)) break; s.b[j] = 1; if (canMove(G, s.b, 1)) { few++; by.push(j); } else s.b[j] = 2; }      // and one of them so placed that you have a move
    if (few) ripple(s, ctx, i, by, 2, false);
    settle(s, 1, null); const more = [];
    if (hit) { if (k > 1) say = k === 2 ? 'Their disc was never there, nor the one beside it.' : `Their disc was never there, nor the ${k - 1} around it.`; } else if (k) more.push(k === 1 ? 'one of theirs lifts off' : `${k} of theirs lift off`);
    if (own) more.push(own === 1 ? 'one of yours goes too' : `${own} of yours go too`); if (over) more.push('one disc turns over');
    if (few) more.push(few === 1 ? 'one turns to your side' : few + ' turn to your side');
    return more.length ? say.slice(0, -1) + (more.length > 1 ? ', ' + more.slice(0, -1).join(', ') : '') + ', and ' + more[more.length - 1] + '.' : say;
  },
  stake(s, id) {
    const p = s.b[+id.slice(1)];
    return p === 2 ? 'the disc around you turns to your side, with every enemy disc touching it'
      : p === 0 ? 'your disc appears in this cell and turns every line it closes'
        : p === 1 ? 'your disc around you becomes fixed for ever' : 'every enemy disc touching this fixed disc turns to your side';
  },

  auto(s) {
    if (s.turn !== 1) return null;
    const e = empties(s.b), r = best(geo(s.n), s.b.slice(), 1, e <= 8 ? 14 : s.n === 6 ? 5 : 4, 2200);
    return r && { type: 'tap', slot: 'c' + r.m[0] };
  },
};
