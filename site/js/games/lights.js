// Lights. Reference module: a pure puzzle with no opponent.
import { grid, tray, tile, rosette, disc, mix, shade, M, fine, fade } from '../lib.js';

const TOP = 90;                 // thickness of a tile, in relief
const press = (on, n, i) => { for (const j of reach(n, i)) on[j] ^= 1; };
const reach = (n, i) => { const r = (i / n) | 0, c = i % n, o = [i]; if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
const NIGHT = mix(M.lapis, M.bitumen, .5);      // on a pale board the dark lamps stand on night, so that nobody mistakes them for lit ones

/* ---------- which presses light everything? Boards are sets of dark lamps, one bit each ---------- */
const bits = x => { let k = 0; for (; x; x &= x - 1) k++; return k; };
const dark = s => s.on.reduce((a, v, i) => (v ? a : a | 1 << i), 0);
const cross = {}; for (const n of [3, 4, 5]) cross[n] = [...Array(n * n).keys()].map(i => reach(n, i).reduce((a, j) => a | 1 << j, 0));
/** Every way to light the lamps of D: the presses of the first row are free, and each row below has to mend the row above it. */
function ways(D, n) {
  const out = [], row = (1 << n) - 1;
  for (let f = 0; f <= row; f++) {
    let d = D, x = 0, p = f;
    for (let r = 0; r < n; r++) { x |= p << r * n; for (let c = 0; c < n; c++) if (p >> c & 1) d ^= cross[n][r * n + c]; p = d >> r * n & row; }
    if (!d) out.push(x);
  }
  return out;
}
/** The quiet patterns: presses that change nothing. Every press meets each of them in an even number of lamps, so a board that meets one in an odd number can never be lit. */
const QUIET = { 3: ways(0, 3).filter(Boolean), 4: ways(0, 4).filter(Boolean), 5: ways(0, 5).filter(Boolean) };
const can = (D, n) => QUIET[n].every(q => !(bits(D & q) & 1));
/** The fewest presses that light the lamps of D, as a set, or -1 if none do. */
const fewest = (D, n) => ways(D, n).reduce((a, x) => (a < 0 || bits(x) < bits(a) ? x : a), -1);
const list = D => { const o = []; for (; D; D &= D - 1) o.push(31 - Math.clz32(D & -D)); return o; };
const gap = (n, i, j) => Math.hypot(((i / n) | 0) - ((j / n) | 0), i % n - j % n);
/** The fewest of the dark lamps in D, those near i first, that have to light by themselves so that presses can do the rest. */
function answer(D, n, i, least) {
  const all = list(D).sort((a, b) => gap(n, a, i) - gap(n, b, i) || a - b);
  const pick = (k, from, d) => { if (!k) return can(d, n) ? [] : null; for (let a = from; a <= all.length - k; a++) { const q = pick(k - 1, a + 1, d ^ 1 << all[a]); if (q) return [all[a], ...q]; } return null; };
  for (let k = least; k <= all.length; k++) { const q = pick(k, 0, D); if (q) return q; }
  return [];
}
/** On a board that no presses can light: the lamp to go into, and the presses that are left once it has flipped alone. A dark one if there is one: to light is a gift. */
function key(s) {
  const D = dark(s), n = s.n; let best = null; if (can(D, n)) return null;
  for (let i = 0; i < n * n; i++) { const x = fewest(D ^ 1 << i, n); if (x < 0) continue; const c = (s.on[i] ? 100 : 0) + bits(x); if (!best || c < best.c) best = { i, x, c }; }
  return best || { i: list(D)[0], x: 0 };
}

export default {
  id: 'lights', name: 'Lights', age: 'New Jersey, 1995',
  rule: 'Tap a lamp to flip it and the lamps beside it. Light them all.',
  boonRule: 'Win inside a dark lamp and it lights, without touching its neighbours. Win inside a lit one and its fire leaps to a dark one.',
  relief: { tile: TOP, inset: .95 }, dusk: .72,        // the room goes dark around the lamps

  init(rng, { hard }) {
    const n = hard < .12 ? 3 : hard < .5 ? 4 : 5, on = Array(n * n).fill(1);
    const all = rng.shuffle([...on.keys()]).slice(0, Math.round(n === 5 ? 5 + 8 * (hard - .5) : 2 + n * (.4 + hard)));
    all.forEach(i => press(on, n, i));
    if (on.every(Boolean)) press(on, n, 0);
    return { n, on };
  },
  near(rng) {
    const n = 4, on = Array(n * n).fill(1), h = rng.int(n * n);
    on[h] = 0;
    return { s: { n, on }, home: 'c' + h };
  },
  /** One lamp has gone out by itself, and then a few were pressed. All of them can be lit again but one. */
  sealed(rng, { hard }) {
    const n = hard < .5 ? 4 : 5, N = n * n, out = [...Array(N).keys()].filter(i => !can(1 << i, n));
    for (;;) {
      const on = Array(N).fill(1), s = { n, on }; on[rng.pick(out)] = 0;
      rng.shuffle([...on.keys()]).slice(0, 2 + Math.round(hard * 2.4)).forEach(i => press(on, n, i));
      const k = key(s); if (!on[k.i] && k.x && bits(dark(s)) > 3) return { s, key: 'c' + k.i };
    }
  },
  shut(s) { const k = key(s); return k && 'c' + k.i; },

  slots(s, pal) {
    const G = grid(s.n);
    return s.on.map((v, i) => {
      const [x, y] = G.at(i % s.n, (i / s.n) | 0), p = G.s * .02;
      return {
        id: 'c' + i, x: x + p, y: y + p, s: G.s - 2 * p,
        tint: v ? (pal.dark ? M.shell : M.gold) : pal.dark ? pal.sunk : NIGHT,
        label: v ? 'a lit lamp' : 'a dark lamp',
        air: v ? { dusk: 0, warm: 1, flicker: 1 } : { dusk: .35, warm: -1, flicker: 0 },      // what it is like inside (stage/window.js)
      };
    });
  },
  base(g, s, pal) {
    tray(g, g.carve ? { ...pal, bg: mix(pal.bg, M.bitumen, .5) } : pal);
    // everything burns but the one that no press can reach: there is light in the seam around it
    const k = bits(dark(s)) < 3 && fine(g, 1000 / s.n, 60) && key(s); if (!k) return;
    const G = grid(s.n), [x, y] = G.at(k.i % s.n, (k.i / s.n) | 0), p = G.s * .012;
    if (g.carve) { g.at(0, TOP * G.s / 1000 * .7); g.glow = 1.1; }
    g.strokeStyle = M.gold; g.lineWidth = G.s * .012; g.beginPath(); g.roundRect(x + p, y + p, G.s - 2 * p, G.s - 2 * p, G.s * .12); g.stroke(); if (g.carve) { g.at(); g.glow = 0; }
  },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 120); },
  face(g, s, slot, pal, v) {
    const on = s.on[+slot.id.slice(1)];
    if (g.carve) return this.lamp(g, slot, +slot.id.slice(1), on, v);
    if (on) {
      disc(g, 500, 500, 330, mix(slot.tint, M.shell, .55));
      rosette(g, 500, 500, 300, mix(slot.tint, M.bitumen, .25), M.shell);
    } else {
      disc(g, 500, 500, 330, mix(slot.tint, M.bitumen, .4));
      disc(g, 500, 500, 90, mix(slot.tint, pal.ink, .3));
    }
  },

  /** A saucer lamp of beaten gold or shell. The fire is painted by the stage: `glow` tells it when the lamp was lit or went out. */
  lamp(g, slot, i, on, v) {
    const turn = ((i * 7) % 5 - 2) * .085, S = 940, r = .425 * S, z = TOP + 1, x = 500, y = 480 + (i % 7) * .4, when = v?.at?.[i] || 0;
    const body = !on ? mix(M.slate, M.bitumen, .15) : slot.tint === M.gold ? M.shell : M.gold, tip = { x: x + Math.sin(turn) * r, y: y + Math.cos(turn) * r, z: z + .25 * S };
    g.solid('lamp', { x, y, s: S, z, turn, color: body });
    g.solid('oil', { x, y, s: S, z, turn, color: M.bitumen, glow: on ? 1 : 0 });
    if (on) { g.solid('pool', { ...tip, z, s: 1000, glow: when }); g.solid('flame', { ...tip, s: 900, glow: when }); }
    else if (when) { g.solid('flame', { ...tip, s: 900, glow: -when }); g.solid('smoke', { ...tip, s: 900, glow: when }); }
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot) return false;
    const i = +a.slot.slice(1), was = s.on.slice(), at = ctx.v.at ||= {}; press(s.on, s.n, i); ctx.sound('place');
    s.on.forEach((x, j) => { if (x !== was[j]) at[j] = (ctx.now + (j === i ? 0 : 90)) / 1000; });       // the draught reaches the neighbours a moment later
    return true;
  },
  status(s) { return s.on.every(Boolean) ? 'won' : null; },
  /** A win always leaves a board that can be lit: where one lamp alone would spoil it, others light with it. */
  boon(s, id, ctx) {
    const i = +id.slice(1), { n } = s, D = dark(s), flip = D ^ 1 << i, was = can(D, n), at = ctx.v.at ||= {}; let far = [], say;
    const light = (j, late) => { s.on[j] ^= 1; at[j] = (ctx.now + late) / 1000; };
    if (!s.on[i]) { light(i, 0); far = answer(flip, n, i, 0); say = far.length ? `One lamp lights, and ${far.length < 2 ? 'another answers' : far.length < 3 ? 'two others answer' : 'others answer'} it` : 'One lamp lights, alone'; }
    else if (!was && can(flip, n)) { light(i, 0); say = 'One lamp goes dark, alone'; }
    else if (D) { far = answer(D, n, i, 1); say = far.length < 2 ? 'This lamp burns, so its fire leaps to a dark one' : 'This lamp burns, so its fire leaps to the dark ones'; }
    else return 'Every lamp was burning already.';
    far.forEach((j, k) => light(j, 260 + 180 * k));
    return say + (!dark(s) ? '. Now they all burn.' : was ? '.' : '. Now they can all be lit.');
  },
  stake(s, id) {
    const i = +id.slice(1), D = dark(s), { n } = s, flip = D ^ 1 << i;
    if (!D) return 'nothing changes, because every lamp is burning';
    if (!s.on[i]) return !flip ? 'the lamp around you lights, and it is the last' : can(D, n) || !can(flip, n) ? 'the lamp around you lights by itself' : 'the lamp around you lights, alone, and the rest can follow';
    return !can(D, n) && can(flip, n) ? 'the lamp around you goes dark, alone, and then they can all be lit' : 'fire leaps from this lamp to a dark one';
  },
  auto(s, rng) {
    const { n } = s, D = dark(s); let x = fewest(D, n);
    if (x < 0) for (let i = 0; i < n * n; i++) { const y = fewest(D ^ 1 << i, n); if (y >= 0 && (x < 0 || bits(y) < bits(x))) x = y; }      // it cannot be done: light all but one
    return x > 0 ? { type: 'tap', slot: 'c' + rng.pick(list(x)) } : null;
  },
};
