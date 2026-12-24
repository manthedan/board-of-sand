// 2048. Tiles keep their id for life, so the world inside a tile slides with it.
import { M, tray, tile, disc, line, rr, text, mix, palette, fine, fade, clamp, lerp, easeOut } from '../lib.js';
import { place, raised, made } from '../stage/place.js';

const STAND = [0, .075, .105, .145, .19, .24, .295, .35, .405, .46];   // how high the carved stone of 2, 4 .. 512 stands, as in stage/models-b.js

/* ---------- the board: b holds 16 values (0 = empty), i the id number of each tile ---------- */
const S = 220, OX = 60, OY = 90, IN = 5;                     // room above the grid for the ladder of stones
const at = c => [OX + (c % 4) * S + IN, OY + (c >> 2) * S + IN];
const SIZE = S - 2 * IN;
const DIRS = ['left', 'up', 'right', 'down'];
// LINES[dir] = four rows of cells, each listed from the wall the tiles slide towards
const LINES = Object.fromEntries(DIRS.map(d => [d, [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(k =>
  d === 'left' ? r * 4 + k : d === 'right' ? r * 4 + 3 - k : d === 'up' ? r + k * 4 : r + (3 - k) * 4))]));

// Slides a copy. Returns null if nothing moves.
function slide(b, dir, ids) {
  const out = Array(16).fill(0), id = ids && Array(16).fill(0), joins = [];
  let moved = false;
  for (const L of LINES[dir]) {
    let n = 0, open = false;                                  // open: the last tile set down may still merge
    for (let k = 0; k < 4; k++) {
      const c = L[k], v = b[c];
      if (!v) continue;
      if (open && out[L[n - 1]] === v) {
        out[L[n - 1]] = 2 * v; open = false; moved = true;
        if (ids) joins.push({ from: k, to: n - 1, line: L, gone: ids[c], kept: id[L[n - 1]] });
      } else {
        out[L[n]] = v; if (ids) id[L[n]] = ids[c];
        if (n !== k) moved = true;
        n++; open = true;
      }
    }
  }
  return moved ? { b: out, i: id, joins } : null;
}
const free = b => { const e = []; for (let c = 0; c < 16; c++) if (!b[c]) e.push(c); return e; };
const stuck = b => !b.includes(0) && !b.some((v, c) => (c % 4 < 3 && b[c + 1] === v) || (c < 12 && b[c + 4] === v));
const top = b => Math.max(...b);
const add = (s, c, v) => { s.b[c] = v; s.i[c] = s.n; return s.n++; };

/* ---------- a sound player: expectimax over a snake of falling weights ---------- */
const SNAKE = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12];
const turned = (c, k) => {                                    // the 8 symmetries of the square
  let x = c % 4, y = c >> 2;
  if (k & 1) x = 3 - x;
  if (k & 2) y = 3 - y;
  return k & 4 ? x * 4 + y : y * 4 + x;
};
const WEIGHTS = [...Array(8).keys()].map(k => {
  const w = Array(16); SNAKE.forEach((c, n) => { w[turned(c, k)] = .5 ** n; }); return w;
});
function worth(b) {
  let best = 0, holes = 0, pairs = 0;
  for (const w of WEIGHTS) { let t = 0; for (let c = 0; c < 16; c++) t += w[c] * b[c]; if (t > best) best = t; }
  for (let c = 0; c < 16; c++) {
    if (!b[c]) holes++;
    else { if (c % 4 < 3 && b[c] === b[c + 1]) pairs += b[c]; if (c < 12 && b[c] === b[c + 4]) pairs += b[c]; }
  }
  return best * (1 + .05 * holes) + pairs * .12 + holes * 1.5 - (holes ? 0 : 40);
}
function look(b, t, deep) {
  let best = -1e6, dir = null;
  for (const d of DIRS) {
    const m = slide(b, d);
    if (!m) continue;
    let v;
    if (m.b.includes(t)) v = 1e5 + deep;
    else if (!deep) v = worth(m.b);
    else {
      const e = free(m.b), step = Math.max(1, Math.ceil(e.length / (deep > 1 ? 4 : 6))); let n = 0; v = 0;
      for (let k = 0; k < e.length; k += step, n++) { m.b[e[k]] = 2; v += look(m.b, t, deep - 1)[0]; m.b[e[k]] = 0; }
      v /= n;
    }
    if (v > best) { best = v; dir = d; }
  }
  return dir ? [best, dir] : [-1e4, null];
}

/* ---------- looks ---------- */
const STONE = [M.shell, M.rose, M.jasper, M.carnelian, M.amethyst, M.lapis, M.turquoise, M.malachite];
const stoneOf = (v, t) => (v >= t ? M.gold : STONE[(Math.round(Math.log2(v)) - 1) % 8]);
function petals(g, n, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n - .25) * Math.PI * 2, p = (r, t) => [500 + Math.cos(a + t) * r, 500 + Math.sin(a + t) * r];
    g.moveTo(...p(320, -.3)); g.quadraticCurveTo(...p(430, -.27), ...p(490, 0)); g.quadraticCurveTo(...p(430, .27), ...p(320, .3)); g.closePath();
  }
  g.fill();
}
const T_SLIDE = 150, T_END = 340, T_REST = 620;                // slide; the swell of a merged tile; in the round, until its stone has stopped rising
const a = v => (v === 8 ? 'an ' : 'a ') + v;
const targetFor = hard => (hard < .12 ? 32 : hard < .25 ? 64 : hard < .5 ? 128 : hard < .85 ? 256 : 512);

// big stones near one corner, as a board looks when somebody has played well for a while
function lay(rng, t, values, loose) {
  const s = { t, n: 1, b: Array(16).fill(0), i: Array(16).fill(0) }, k = rng.int(8);
  const spots = rng.shuffle([...Array(values.length + loose).keys()]).slice(0, values.length).sort((x, y) => x - y);
  values.forEach((v, j) => add(s, turned(SNAKE[spots[j]], k), v));
  for (let j = 0; j < 2; j++) add(s, rng.pick(free(s.b)), rng.chance(.8) ? 2 : 4);
  return s;
}
// what a win does in the cell a slot id names: { c, v } = the value that cell will hold
function gift(s, id) {
  let c = id[0] === 't' ? s.i.indexOf(+id.slice(1)) : +id.slice(1);
  if (!(c >= 0 && c < 16)) c = s.b.indexOf(top(s.b));         // the tile is gone: help the highest one
  return s.b[c] ? { c, v: s.b[c] * 2, was: s.b[c] } : { c, v: Math.max(2, Math.min(top(s.b), s.t / 2)), was: 0 };
}

/** Tiles fall away until `room` cells are free: those worth `like` first, then the smallest, never the one in cell c. Returns their values. */
function clearOut(s, room, c, like = 0) {
  const out = [];
  while (free(s.b).length < room) {
    let k = -1; s.b.forEach((v, j) => { if (v && j !== c && (k < 0 || (v !== like) - (s.b[k] !== like) < 0 || (v === like) === (s.b[k] === like) && v < s.b[k])) k = j; });
    out.push(s.b[k]); s.b[k] = s.i[k] = 0;
  }
  return out;
}
const fell = o => (!o.length ? '' : o.length === 1 ? `, and ${a(o[0])} falls away to make room` : ', and the smallest tiles fall away to make room');
const ROOM = 10;                                               // cells that are free again on a board that is brought back: a fresh one has nine or ten
const wounds = new Map();                                      // asked for in every picture of a lost board

export default {
  id: '2048', name: '2048', age: 'Italy, 2014',
  rule: 'Swipe to slide the tiles. Equal tiles merge: reach the gold number on the frame.',
  boonRule: 'Win inside a tile and it doubles. Win inside an empty cell and a twin of your highest tile appears there.',
  keys: ['left', 'right', 'up', 'down'], tween: T_SLIDE,

  init(rng, { hard }) {
    const t = targetFor(hard);
    return lay(rng, t, t === 32 ? [8, 4] : [t / 4, t / 8, t / 8, t / 16, ...(t > 256 ? [t / 16] : [])], 2);
  },
  near(rng, { hard }) {
    const t = targetFor(hard), s = lay(rng, t, [t / 2, ...(t > 32 ? [t / 4, t / 16] : [4])], 0);
    return { s, home: 't' + s.i[s.b.indexOf(t / 2)] };
  },

  // v.t0 is the time of the last slide. The engine glides the tiles; the rest is done here:
  // a merged tile keeps its old number until its twin arrives, then swells; a new tile pops in late.
  live: (s, v, now) => !!(v.map && now - v.t0 >= 0 && now - v.t0 < T_REST),
  slots(s, pal, v, now) {
    const age = v && this.live(s, v, now) ? now - v.t0 : 1e9, low = [], high = [];
    for (let c = 0; c < 16; c++) {
      const [x, y] = at(c), val = s.b[c];
      if (!val) {
        const k = { id: 'c' + c, x, y, s: SIZE, tint: mix(pal.sunk, STONE[c * 3 % 8], .26), enter: 'none', label: 'an empty cell', val: 0 };
        if (age < T_SLIDE && v.path && v.path.includes(c)) k.hide = true;   // let the merging tile be seen gliding over it
        low.push(k); continue;
      }
      const id = s.i[c], k = { id: 't' + id, x, y, s: SIZE, tint: '', label: '', val };
      let q = 1;
      if (age < T_END) {
        if (v.joined && v.joined.includes(id)) {
          if (age < T_SLIDE) k.val = val / 2; else q = 1 + .13 * Math.sin(Math.PI * (age - T_SLIDE) / (T_END - T_SLIDE));
        } else if (v.born === id) { k.enter = 'none'; q = .25 + .75 * easeOut(clamp((age - 110) / 150)); k.hide = age < 110; }
      }
      k.tint = stoneOf(k.val, s.t); k.label = a(k.val) + ' tile';
      k.x += SIZE * (1 - q) / 2; k.y += SIZE * (1 - q) / 2; k.s *= q;
      high.push(k);
    }
    return low.concat(high);
  },

  relief: { inset: .88 },
  /** In the round the hollows are sunk in the plate, and a new tile comes up out of one. */
  slot3(THREE, k, m, s, v, now) {
    if (!k.val) return place(THREE, m, -.036 + raised(v, k.id) * .2);
    const age = now - v.t0, up = raised(v, k.id) * SIZE / 1000; if (!(age >= 0 && age < T_REST) || v.calm) return place(THREE, m, up);
    if (v.born === +k.id.slice(1)) { const p = clamp((age - 110) / 260); return place(THREE, m, up - .05 * (1 - p) ** 2 + .012 * Math.sin(Math.PI * p)); }
    if (v.joined && v.joined.includes(+k.id.slice(1)) && age > T_SLIDE) { const p = (age - T_SLIDE) / (T_REST - T_SLIDE); return place(THREE, m, up + .034 * Math.sin(Math.PI * clamp(p / .55)) * (p < .55 ? 1 : 0), 1); }
    return place(THREE, m, up);
  },
  /** How tall the stone of a tile stands now, 0..1 and a little over: a merged one grows out of the smaller. */
  grown(slot, v, now) {
    const age = now - v.t0 - T_SLIDE; if (v.calm || !(age >= 0 && age < T_REST - T_SLIDE) || !v.joined?.includes(+slot.id.slice(1))) return 1;
    const n = Math.log2(slot.val), p = clamp(age / 380); return lerp(STAND[n - 1] / STAND[n] * .55, 1, 1 - Math.exp(-5.5 * p) * Math.cos(p * 9));
  },
  base3(g, s, pal, v) {
    if (v.map) v.exitTo ||= {};
    const n = Math.round(Math.log2(s.t)) - 1, y = 47, w = 62 + 34 * String(s.t).length, x0 = OX + 26, x1 = B1 - w, best = top(s.b), px = k => x0 + (x1 - 26 - x0) * (n > 1 ? k / n : 0), wire = mix(pal.bg, pal.tint, .45);
    g.fillStyle = mix(pal.bg, M.bitumen, .3); g.at(-60, 26); g.fillRect(3, 3, 994, 994); g.solid('hollows', { z: 0, color: pal.bg }); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint });
    g.at(0, 4); line(g, [[x0, y], [x1 + 10, y]], 6, M.gold);
    for (let k = 0; k < n; k++) { const got = 2 ** (k + 1) <= best; g.solid('b stud', { x: px(k), y, s: 46, z: 0, color: got ? STONE[k] : M.bitumen, rim: got ? M.gold : wire }); }
    g.fillStyle = mix(pal.bg, M.bitumen, .4); g.at(0, 7); rr(g, x1 - 8, y - 36, w + 16, 72, 36); g.fill();
    g.fillStyle = M.gold; g.at(6, 14); rr(g, x1, y - 28, w, 56, 28); g.fill(); g.fillStyle = M.lapis; g.at(18, 5); rr(g, x1 + 7, y - 21, w - 14, 42, 21); g.fill();
    g.at(22, 6); g.glow = .5; text(g, String(s.t), x1 + w / 2, y + 1, 48, M.gold, { weight: 800 }); g.glow = 0; g.at();
  },
  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v);
    tray(g, pal);
    if (v.map) v.exitTo ||= {};                               // merging tiles stay solid while they glide
    const hollow = mix(pal.sunk, pal.bg, .5);
    if (now - v.t0 < T_END) for (let c = 0; c < 16; c++) tile(g, ...at(c), SIZE, SIZE, hollow, 0, 11);
    // the ladder: every stone from 2 up to the goal, set into the frame as far as you have climbed
    const y = 54, n = Math.round(Math.log2(s.t)) - 1, w = 62 + 34 * String(s.t).length, x0 = OX + 26, x1 = B1 - w;
    const best = top(s.b), px = k => x0 + (x1 - 26 - x0) * (n > 1 ? k / n : 0);
    line(g, [[x0, y], [x1 + 10, y]], 5, mix(pal.bg, pal.tint, .45));
    for (let k = 0; k < n; k++) {
      const got = 2 ** (k + 1) <= best;
      disc(g, px(k), y, 25, pal.bg);
      disc(g, px(k), y, 19, got ? STONE[k] : mix(pal.bg, pal.tint, .45));
      if (!got) disc(g, px(k), y, 13, pal.bg);
    }
    g.fillStyle = pal.bg; rr(g, x1 - 8, y - 38, w + 16, 76, 38); g.fill();
    g.fillStyle = M.gold; rr(g, x1, y - 31, w, 62, 31); g.fill();
    text(g, String(s.t), x1 + w / 2, y + 1, 60, M.bitumen, { weight: 800 });
  },
  cell(g, s, slot, pal, v, now) {
    if (g.carve) {
      if (!slot.val) { g.solid('b slab', { s: 960, z: -70, color: mix(pal.sunk, pal.bg, .5) }); g.top = 12; return; }
      const age = now - v.t0 - T_SLIDE; g.solid('tray tile', { z: 0, color: slot.tint, glow: !v.calm && age > 0 && age < 450 && v.joined?.includes(+slot.id.slice(1)) ? .9 * (1 - age / 450) ** 2 : 0 }); g.top = 84; return;
    }
    tile(g, 0, 0, 1000, 1000, slot.tint, slot.val ? +slot.id.slice(1) : 0, 50);
  },
  face(g, s, slot, pal, v, now) {
    if (g.carve) {
      if (!slot.val) return;
      const n = Math.round(Math.log2(slot.val)), k = this.grown(slot, v, now), c = slot.tint, str = String(slot.val), z = 86, up = STAND[n] * 1000 * k, size = [470, 420, 330, 270][str.length - 1];
      g.solid(made('stone ' + n), { z, kz: k, color: c, rim: slot.val >= s.t ? M.lapis : n < 4 ? mix(c, M.bitumen, .55) : n < 6 ? M.shell : M.gold }); g.top = z + up;
      const won = slot.val >= s.t; if (won) { g.at(z + up - 14, 12); disc(g, 500, 500, 272, M.lapis); }        // the goal: gold on lapis, as on the frame
      g.at(z + up - 14, won ? 26 : 24); g.glow = won ? .5 : 0; text(g, str, 500, 500 - size * .02, size, won ? M.gold : palette(c).ink, { weight: 800 }); g.glow = 0; g.at(); return;
    }
    if (!slot.val) {                                          // a hollow: quiet the board inside it
      fade(g, .5, () => { g.fillStyle = pal.bg; rr(g, 0, 0, 1000, 1000, 50); g.fill(); });
      return;
    }
    const str = String(slot.val), c = slot.tint, dark = mix(c, M.bitumen, .55), size = [540, 470, 370, 290][str.length - 1];
    // the rosette grows a petal at each step: seven at half the goal, eight at the goal
    if (fine(g, 1000, 34)) petals(g, 8 - Math.round(Math.log2(s.t / slot.val)), dark);
    disc(g, 500, 500, 350, dark); disc(g, 500, 500, 312, c);
    text(g, str, 500, 500 - size * .02, size, palette(c).ink, { weight: 800 });
  },

  act(s, act, ctx) {
    const dir = act.type === 'swipe' ? act.dir : act.type === 'key' ? act.key : null;
    if (!LINES[dir]) return false;
    const m = slide(s.b, dir, s.i);
    if (!m) { ctx.sound('no'); return false; }
    s.b = m.b; s.i = m.i;
    const born = add(s, ctx.rng.pick(free(s.b)), ctx.rng.chance(.9) ? 2 : 4), exit = {}, path = [];
    for (const j of m.joins) {
      const [x, y] = at(j.line[j.to]); exit['t' + j.gone] = { x, y, s: SIZE };
      for (let k = j.to + 1; k <= j.from; k++) path.push(j.line[k]);
    }
    Object.assign(ctx.v, { exitTo: exit, t0: ctx.now, joined: m.joins.map(j => j.kept), path, born });
    ctx.sound(m.joins.some(j => s.b[j.line[j.to]] >= 16) ? 'clear' : 'slide');
    return true;
  },
  status(s) { return top(s.b) >= s.t ? 'won' : stuck(s.b) ? 'lost' : null; },

  boon(s, id, ctx, lost) {
    const { c, v, was } = gift(s, id);
    if (lost && v >= s.t) { ctx.v.t0 = -1e9; clearOut(s, ROOM, c); return `The ${was} stands, and the smallest tiles fall away to make room.`; }      // the way back is not the way out
    if (was) { s.b[c] = v; Object.assign(ctx.v, { t0: ctx.now - T_SLIDE, joined: [s.i[c]], path: null, born: 0 }); }
    else { add(s, c, v); ctx.v.t0 = -1e9; }
    let said = was ? `The ${was} becomes ${v}.` : `A second ${v} appears.`;
    if (v < s.t && (stuck(s.b) || lost)) said = said.slice(0, -1) + fell(clearOut(s, lost ? ROOM : 1, c)) + '.';      // never leave the board shut
    return said;
  },
  /** The tile that is most in the way: with it gone, the rest gets furthest. */
  wound(s) {
    const k = s.t + '/' + s.b.join(); let at = wounds.get(k);
    if (at === undefined) {
      let best = -1e9; const high = top(s.b); at = 0;
      s.b.forEach((v, c) => { if (!v || v === high) return; const b = s.b.slice(); b[c] = 0; const w = look(b, s.t, 1)[0]; if (w > best) { best = w; at = c; } });
      if (wounds.size > 60) wounds.clear(); wounds.set(k, at);
    }
    return 't' + s.i[at];
  },
  revive(s, id, ctx) {
    if (id !== this.wound(s)) return this.boon(s, id, ctx, true);
    const c = s.i.indexOf(+id.slice(1)), v = s.b[c]; s.b[c] = s.i[c] = 0; ctx.v.t0 = -1e9;
    const more = clearOut(s, ROOM, -1, v), same = more.every(q => q === v); return !more.length ? `The ${v} was never there.` : same ? `The ${v}s were never there.` : `The ${v} was never there, and the smallest tiles fall away with it.`;
  },
  stake(s, id) {
    const { v, was } = gift(s, id);
    if (!was) return `a second ${v} appears in this cell`;
    return v >= s.t ? `the ${was} around you becomes the ${v} you need` : `the ${was} around you becomes ${v}`;
  },
  auto(s) {
    const e = free(s.b).length, dir = look(s.b, s.t, e > 5 ? 1 : 2)[1];
    return dir ? { type: 'swipe', dir } : null;
  },
};
const B1 = 1000 - OX;
