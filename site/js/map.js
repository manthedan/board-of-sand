// The thread: every board you have touched, on the one cord you have paid out since you began, coiled on dark cloth.
//
// Outwards along the coil is outwards in the labyrinth: that is the spine, floor after floor. A fall into a cell is a thread that
// comes out of that very cell and hangs inwards. Wins flow outwards, as they do in play, so gold gathers along the cord like
// water in a river. Floors you never touched are drawn together and tied the way the Inca tied a number: a knot for each ten, and
// a long knot with a turn for each one. The needle is where you are.
//
// Nothing here changes the world: the boards are looked at in a mirror of it.

import { M, Rng, hash, clamp, lerp, ss, mix, palette } from './lib.js';
import { parentAddr } from './world.js';
import { GAMES } from './games/index.js';

const S = 100, TAU = Math.PI * 2;                                  // a board of the spine is 100 wide
export const sizeAt = d => S * Math.max(.52, .84 ** d);                   // further in is smaller, but never too small to know
const wide = w => (w ? 5 + 2.35 * Math.log2(w) : 4.2);             // how thick a cord is with so many wins beyond it
const DUEL = new Set(['tictactoe', 'chess', 'ur', 'reversi', 'four', 'mancala']);
const RED = ['#2c0a06', '#8f2a1a', '#cf4a30', '#ff9f83'], GOLD = ['#2b1804', '#8d5c17', '#dda53a', '#fff0bf'];
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---------- what there is ---------- */
/** The tree of all touched boards: the floors of the spine, innermost first, each with what hangs from it. */
export function gather(world, here) {
  const all = new Map(), nodes = new Map();
  for (const [a, o] of Object.entries(world.saved || {})) if (world.game(o.type)) all.set(a, o);
  for (const c of world.cores.values()) if (c.touched) all.set(c.addr, { type: c.type, s: c.s, deal: c.deal, n: c.n, over: c.over, t: c.t, try: c.try, ...(!c.addr.includes('-') && { home: world.homes.get(+c.addr) }) });
  const glass = world.twin(Object.fromEntries(all));
  const node = addr => {
    let n = nodes.get(addr); if (n) return n;
    const o = all.get(addr), i = addr.lastIndexOf('-'), type = glass.typeOf(addr), ok = o && o.type === type;      // a save from an older labyrinth may name boards that are not here any more
    n = { addr, type, game: glass.games?.[type] || glass.game(type), floor: parseInt(addr), d: addr.split('-').length - 1, slot: i < 0 ? null : addr.slice(i + 1), up: null, kids: [], touched: !!ok, won: 0, here: addr === here, x: 0, y: 0, a: 0 };
    n.core = ok ? { addr, type, game: n.game, level: world.level(addr), deal: o.deal, n: o.n, ver: 1, over: o.over, s: o.s, v: {}, kids: new Map() } : null;
    nodes.set(addr, n); if (i >= 0) { n.up = node(parentAddr(addr)); n.up.kids.push(n); } return n;
  };
  for (const a of all.keys()) node(a); node(here); for (const n of nodes.values()) n.kids.sort((a, b) => (a.slot < b.slot ? -1 : 1));
  const floors = [...nodes.values()].filter(n => !n.d).sort((a, b) => a.floor - b.floor), spine = [];
  for (const f of floors) {
    const last = spine[spine.length - 1], gap = last ? f.floor - last.floor - 1 : 0;
    if (gap === 1) spine.push(node(String(f.floor - 1))); else if (gap) spine.push({ run: gap, from: last.floor + 1, to: f.floor - 1, floor: f.floor - 1, addr: null, d: 0, kids: [], won: 0, x: 0, y: 0 });
    spine.push(f);
  }
  const count = n => { n.won = n.core?.over === 'won' ? 1 : 0; n.weight = 1; n.tall = 0; for (const k of n.kids) { count(k); n.won += k.won; n.weight += k.weight; n.tall = Math.max(n.tall, k.tall + 1); } }; let sum = 0;
  for (const n of spine) { count(n); n.won = sum += n.won; }
  for (let i = 0; i < spine.length; i++) { spine[i].out = spine[i + 1]; spine[i].in = spine[i - 1]; }
  return { spine, nodes, glass, all: [...nodes.values()] };
}

const look = (glass, n, tint) => { const c = n.core || glass.core(n.addr); try { return c.game.slots(c.s, palette(tint), {}, 0); } catch { return []; } };
/** Where on the board around it each board lies that you fell into: its thread comes out there. */
export function places({ nodes, glass }) {
  const mid = k => (k.m ? [k.m[0] * .5 + k.m[2] * .5 + k.m[4] / 1000 - .5, k.m[1] * .5 + k.m[3] * .5 + k.m[5] / 1000 - .5] : [(k.x + k.s / 2) / 1000 - .5, (k.y + k.s / 2) / 1000 - .5]);
  for (const p of nodes.values()) if (p.kids.length) { const all = look(glass, p, M.slate); for (const n of p.kids) { const k = all.find(k => k.id === n.slot); n.at = k ? mid(k) : [0, 0]; n.gone = !k; } }
}
/** The cell a board sits in: its colour, for that comes from the board outside, and its name. Asked for only when the board is painted or named, since for a floor you never saw it takes dealing out that floor. */
function cellOf({ glass }, n) {
  if (n.cell) return n.cell; const lost = { tint: M.slate, label: 'a cell that is gone' }, set = k => (n.cell = k ? { tint: k.tint || M.lapis, label: k.label } : lost);
  if (glass.falls) return set(look(glass, n, M.lapis).find(k => k.id === glass.parent(n.core || glass.core(n.addr)).slot));      // it lies in itself
  if (n.up) return set((n.up.looks ||= look(glass, n.up, cellOf({ glass }, n.up).tint)).find(k => k.id === n.slot));
  const o = n.out && !n.out.run ? n.out : { addr: String(n.floor + 1), core: null, cell: { tint: M.lapis } }, all = o.looks ||= look(glass, o, cellOf({ glass }, o).tint);
  if (!glass.homes.has(n.floor + 1)) glass.core(o.addr); let id = glass.homes.get(n.floor + 1);
  if (!all.some(k => k.id === id)) id = glass.parent(glass.core(n.addr)).slot;      // the cell it sat in has gone, and the world has moved it to another
  return set(all.find(k => k.id === id));
}

/* ---------- where it lies ---------- */
/** Round things on a plane, quickly: who is in the way here? */
class Ground {
  constructor(bits) { this.bits = bits; this.mask = (1 << bits) - 1; this.map = Array(1 << 2 * bits).fill(null); this.x = []; this.y = []; this.r = []; this.tag = []; }      // the squares wrap around: far things may share one, and the distance tells them apart
  add(x, y, r, tag) {
    const i = this.x.length, { bits, mask, map } = this; this.x.push(x); this.y.push(y); this.r.push(r); this.tag.push(tag);
    for (let u = Math.floor((x - r) / 128), U = Math.floor((x + r) / 128); u <= U; u++) for (let v = Math.floor((y - r) / 128), V = Math.floor((y + r) / 128); v <= V; v++) { const k = (u & mask) << bits | v & mask; map[k] ? map[k].push(i) : map[k] = [i]; }
  }
  /** The index of something that touches this disc, or -1. Things with this tag do not count. */
  hit(x, y, r, but) {
    const { bits, mask, map, x: X, y: Y, r: R } = this, U = Math.floor((x + r) / 128), V = Math.floor((y + r) / 128), v0 = Math.floor((y - r) / 128);
    for (let u = Math.floor((x - r) / 128); u <= U; u++) for (let v = v0; v <= V; v++) { const a = map[(u & mask) << bits | v & mask]; if (a) for (let j = 0; j < a.length; j++) { const i = a[j], dx = X[i] - x, dy = Y[i] - y, q = R[i] + r; if (dx * dx + dy * dy < q * q && (but === undefined || this.tag[i] !== but)) return i; } }
    return -1;
  }
}

const TRIES = []; for (const m of [1, 1.2, 1.45, 1.8, 2.2, 2.8, 3.6, 4.6, 6]) for (let i = 0; i <= 11; i++) for (const s of i ? [1, -1] : [1]) TRIES.push({ m, a: s * i * .15, cost: i * .15 + (m - 1) * 1.3 }); TRIES.sort((a, b) => a.cost - b.cost);

/** What hangs from one floor, on its own: x along the cord, y into the coil. Every board looks for the nearest free place in the direction its cell points to.
 *  A long fall winds itself up as an ammonite does: at every step it turns as a spiral would that has just room enough for all that is still to come. */
function hang(root, inward, R) {
  R = Math.max(R, 40 * Math.sqrt(root.weight)); const top = (x, q) => S * .6 + q + Math.min(x * x / 2 / R, R * .8);      // the cord bends towards what hangs from it
  const g = new Ground(5), out = [], ix = Math.cos(inward), iy = Math.sin(inward); root.lx = root.ly = root.a = 0; g.add(0, 0, S * .66, root);
  for (const queue = [root]; queue.length;) {
    const p = queue.shift(), sp = sizeAt(p.d); if (!p.kids.length) continue;
    const kids = p.kids.map(n => { const [u, v] = n.at, lx = -(u * -iy + v * ix), ly = u * ix + v * iy, r = new Rng(hash(n.addr)); n.curl = p.curl || (r.chance(.5) ? 1 : -1); return { n, r, want: p.a * .82 + Math.atan2(lx, ly) * .55 * Math.min(1, 2.4 * Math.hypot(lx, ly)) + (p.d ? n.curl * .13 * Math.min(4, p.d) : 0) + (r.f() - .5) * .3 }; }).sort((a, b) => a.want - b.want);
    const main = p.wind || p.tall > 8 ? kids.reduce((a, c) => (c.n.tall > a.n.tall ? c : a)) : null;
    if (main) { const n = main.n, room = Math.sqrt(n.weight * 8200 / Math.PI); n.wind = p.wind || n.curl; if (p.wind) main.want = p.wound === undefined ? -p.wind * 1.3 : p.wound + p.wind * Math.min(1.05, 84 / room); if (p.wind) n.wound = main.want; }
    const k = kids.length, gap = Math.min(.66, 2.5 / k), mean = kids.reduce((a, c) => a + c.want, 0) / k; kids.forEach((c, i) => { if (c !== main) c.want = lerp(c.want, mean * .6 + (i - (k - 1) / 2) * gap, k > 1 ? .7 : 0); });
    for (const { n, want, r } of kids.sort((a, b) => (b === main) - (a === main) || b.n.kids.length - a.n.kids.length || Math.abs(a.want) - Math.abs(b.want))) {
      const s = n.touched || n.here ? sizeAt(n.d) : 34, rad = s * .65, reach = (sp + s) / 2 + 16 + r.f() * 14; let best = null;
      for (const t of TRIES) {
        const a = want + t.a, x = p.lx + Math.sin(a) * reach * t.m, y = p.ly + Math.cos(a) * reach * t.m; if (y < top(x, rad) || g.hit(x, y, rad) >= 0) continue;
        const L = reach * t.m; let clear = true; for (let q = sp * .7; q < L - rad && clear; q += 18) if (g.hit(p.lx + Math.sin(a) * q, p.ly + Math.cos(a) * q, 6, p) >= 0) clear = false;
        if (clear) { best = { x, y, a }; break; }
      }
      if (!best) for (let m = 1.2; !best; m += .35) for (const t of [0, .2, -.2, .4, -.4, .6, -.6, .85, -.85, 1.1, -1.1]) { const a = Math.atan2(Math.sin(want), Math.cos(want)) * Math.max(0, 1.3 - m * .25) + t, x = p.lx + Math.sin(a) * reach * m, y = p.ly + Math.cos(a) * reach * m; if (y >= top(x, rad) && g.hit(x, y, rad) < 0 || m > 24) { best = { x, y, a }; break; } }      // no clear way there: over the others, and the longer the way, the more straight inwards
      n.lx = best.x; n.ly = best.y; n.a = best.a; g.add(best.x, best.y, rad, n); out.push([best.x, best.y, rad]);
      const L = Math.hypot(best.x - p.lx, best.y - p.ly); for (let q = sp * .7; q < L - rad; q += 22) { const x = lerp(p.lx, best.x, q / L), y = lerp(p.ly, best.y, q / L); g.add(x, y, 7, p); out.push([x, y, 7]); }
      queue.push(n);
    }
  }
  return out.sort((a, b) => b[1] - a[1]);
}

/** Lay the cord in a coil that keeps clear of itself and of all that hangs from it. It gives way where much hangs, as rings in agate do around a stone,
 *  but never more steeply than a cord would: where it has to climb far, it takes a longer way. */
export function coil(spine) {
  const g = new Ground(6), P = [], turn = -1.9, air = 15, deep = n => (n.hung || []).reduce((m, [, y, q]) => Math.max(m, y + q), 0);
  const between = (a, b, th) => { const h = b.th - a.th, t = (th - a.th) / h, u = 1 - t; return (a.r * (1 + 2 * t) + a.m * h * t) * u * u + (b.r * (3 - 2 * t) - b.m * h * u) * t * t; };
  const rad = th => { if (th <= 0) return P[0].r; let a = 0, b = P.length - 1; if (th >= P[b].th) return P[b].r + P[b].m * (th - P[b].th); while (b - a > 1) { const c = (a + b) >> 1; if (P[c].th <= th) a = c; else b = c; } return between(P[a], P[b], th); };
  const at = th => { const r = rad(th), a = th + turn; return [Math.cos(a) * r, Math.sin(a) * r]; }, under = th => (th < TAU ? P[0].r + 24 * th : rad(th - TAU) + 132);
  let last = 0;
  /** How far out from here would a floor have to go to lie free? 0: it does. */
  const clash = (th, r, half, D) => {
    const a = th + turn, c = Math.cos(a), t = Math.sin(a), push = (x, y, q) => { const h = g.hit(x, y, q); if (h < 0) return 0; const dx = x - g.x[h], dy = y - g.y[h], along = dx * c + dy * t, R = q + g.r[h]; return Math.max(2, Math.sqrt(Math.max(0, R * R - (dx * dx + dy * dy - along * along))) - along + 1); };
    let up = push(c * r, t * r, half * 1.14 + air); if (!up) for (let j = -1; j < D.length && !up; j++) { const e = D[j < 0 ? last : j]; if (e && (up = push(c * (r - e[1]) - t * e[0], t * (r - e[1]) + c * e[0], e[2] + air)) && j >= 0) last = j; } return up;      // what was in the way a moment ago is likely in the way still
  };
  for (let i = 0; i < spine.length; i++) {
    const n = spine[i], prev = P[i - 1], half = n.run ? 34 + knots(n.run).length * 9 : S / 2; let th = 0, r = 0, m = 0;
    if (!prev) { if (n.kids.length) n.hung = hang(n, turn + Math.PI, 118); const heavy = Math.max(...spine.slice(1, 9).map(q => Math.sqrt(q.weight || 0))); r = Math.max(118, deep(n) * .8, heavy * 46); }
    else {
      let best = null, cost = 1e9; const D = n.kids.length ? (n.hung ||= hang(n, prev.th + 150 / prev.r + turn + Math.PI, prev.r)) : [];
      for (const steep of [.6, 1.4, 50]) for (let s = prev.half + half + 40, most = best ? 0 : Math.max(700, prev.r * 2); s < cost && s < most; s += 20 + s * .07) {      // further along, or further out? Out costs more: every later turn has to go around it
        const high = prev.r + steep * s - 20; let q = 0, u = prev.th + s / prev.r, base = 0;
        for (let k = 0; k < 40; k++) {
          const low = Math.max(prev.r - .34 * s, under(u)); if (!k) base = low; if (q < low) q = low; if (q > high || s + (q - base) * 1.6 > cost) break; u = prev.th + 2 * s / (prev.r + q);
          const up = clash(u, q, half, D); if (up) { q += up; continue; }
          const here = { th: u, r: q, m: .5 * (q - prev.r) / (u - prev.th) }; let free = true;
          for (let z = prev.half + 20; z < s - half && free; z += 30) { const b = lerp(prev.th, u, z / s), y = between(prev, here, b), a = b + turn; const px = Math.cos(a) * y, py = Math.sin(a) * y; if (g.hit(px, py, 13 + air, i - 1) >= 0) free = false;
            const v = u + turn, c = Math.cos(v), t = Math.sin(v), lx = c * py - t * px, ly = q - c * px - t * py; for (const [x, y, w] of D) if ((x - lx) ** 2 + (y - ly) ** 2 < (w + 12) ** 2) { free = false; break; } }
          const c = s + (q - base) * 1.6 + (free ? 0 : 420); if (c < cost) { cost = c; best = here; } if (!free && k < 6) { q += 24; continue; } break;
        }
      }
      ({ th, r, m } = best || { th: prev.th + 1, r: prev.r + 200, m: 100 });
    }
    P.push({ th, r, m, half }); const a = th + turn, c = Math.cos(a), t = Math.sin(a); g.add(c * r, t * r, half * 1.14, i); for (const [x, y, q] of n.hung || []) g.add(c * (r - y) - t * x, t * (r - y) + c * x, q, -1);
    if (prev) { const s = (th - prev.th) * (r + prev.r) / 2; for (let q = prev.half; q < s; q += 24) { const p = at(lerp(prev.th, th, q / s)); g.add(p[0], p[1], 13, -1); } }
  }
  const z = P[P.length - 1], end = z.th; { const th = end + Math.min(1.5, 700 / z.r); P.push({ th, r: Math.max(z.r + 30, th < TAU ? 0 : rad(th - TAU) + 100), m: 0, half: 0 }); }
  spine.forEach((n, i) => {
    const { th, r } = P[i], a = th + turn, c = Math.cos(a), s = Math.sin(a); n.th = th; n.x = c * r; n.y = s * r; n.dir = a + Math.PI / 2; n.oa = a;
    (function lay(p) { for (const k of p.kids) { k.x = c * (r - k.ly) - s * k.lx; k.y = s * (r - k.ly) + c * k.lx; lay(k); } })(n);
  });
  return { at, end, rad, tail: P[P.length - 1].th };
}
/** A number of floors as knots: one for each hundred, one for each ten, then a long one with as many turns as are left. */
const knots = n => [...Array(Math.floor(n / 100)).fill(-1), ...Array(Math.floor(n / 10) % 10).fill(0), ...(n % 10 ? [n % 10] : [])];

/* ---------- the leaf ---------- */
export class Thread {
  /** root: the element it lives in. engine: () => the engine. go(addr): travel there. */
  constructor(root, { engine, go }) {
    this.root = root; this.engine = engine; this.go = go; const q = s => root.querySelector(s);
    this.cv = q('canvas'); this.g = this.cv.getContext('2d', { alpha: false }); this.list = q('.knots'); this.says = q('.words'); this.homeB = q('.home'); this.wholeB = q('.whole'); this.lamp = q('.lamp');
    this.view = { x: 0, y: 0, k: 1 }; this.goal = null; this.v = [0, 0]; this.pics = new Map(); this.running = false; this.on = false; this.at = null; this.fingers = new Map();
    addEventListener('resize', () => { if (this.on) this.size(); }); this.hands();
  }
  get calm() { return this.engine().reduced; }

  open() {
    const e = this.engine(), here = e.cam.place.core.addr; this.pics.clear(); this.world = e.world; this.on = true;
    const T = this.tree = gather(e.world, here); places(T); this.path = coil(T.spine); this.me = T.nodes.get(here); this.cords(); this.shown = false; this.order = this.print = null; this.at = this.ring = this.rest = this.rested = this.lit = this.trip = this.zoom = null; this.fingers.clear(); this.sizeNow(); this.string();
    const start = this.near(); this.view = this.calm ? start : { ...start, k: Math.max(this.least, start.k * .5) }; this.goal = null; this.v = [0, 0]; this.born = performance.now(); if (!this.calm) this.fly(start, 1100); this.tell(this.me); this.wake();
    requestAnimationFrame(() => setTimeout(() => { if (this.tree === T) this.knit(); }));      // the picture first
  }
  close() { this.on = false; this.tree = this.path = this.me = this.at = this.print = null; this.pics.clear(); this.list.textContent = ''; this.cv.width = this.cv.height = 1; }

  /** The view that shows where you are: close enough to know the boards, and never emptier than all of it. */
  near() { const k = Math.max(this.all.k, Math.min(this.w, this.h) < 520 ? .74 : 1.02); return k <= this.all.k * 1.12 ? { ...this.all } : this.hold({ x: this.me.x, y: this.me.y, k }); }
  sizeNow() {
    const r = this.root.getBoundingClientRect(), d = this.dpr = Math.min(devicePixelRatio || 1, 2), w = this.w = Math.max(1, r.width), h = this.h = Math.max(1, r.height); this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const see = (x, y, q) => { x0 = Math.min(x0, x - q); x1 = Math.max(x1, x + q); y0 = Math.min(y0, y - q); y1 = Math.max(y1, y + q); };
    for (const n of [...this.tree.all, ...this.tree.spine]) see(n.x, n.y, 75); this.box = { x0, y0, x1, y1 };
    const top = h > 500 ? 92 : 58, foot = h > 500 ? 70 : 50; this.top = top; this.foot = foot; const k = Math.min((w - 24) / (x1 - x0), (h - top - foot) / (y1 - y0), Math.min(w, h) < 520 ? 1.05 : 1.5); this.all = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (top - foot) / 2 / k, k }; this.least = k * .8; this.most = Math.max(3.4, k * 1.4);
  }
  size() { const v = this.view; this.print = null; this.sizeNow(); v.k = clamp(v.k, this.least, this.most); this.wake(); }

  /* ---------- cords ---------- */
  /** Every cord once, as a curve in the plane of the cloth. */
  cords() {
    const { spine } = this.tree, { at, rad, end } = this.path, E = this.edges = [];
    const lay = (pts, e) => { const p = new Path2D(); p.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length - 2; i += 2) p.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[i + 2]) / 2, (pts[i + 1] + pts[i + 3]) / 2); p.lineTo(pts[pts.length - 2], pts[pts.length - 1]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); } return Object.assign(e, { pts, path: p, box: [x0 - 20, y0 - 20, x1 + 20, y1 + 20] }); };
    const arc = (a, b) => { const out = [], n = Math.max(2, Math.ceil((b - a) * rad((a + b) / 2) / 16)); for (let i = 0; i <= n; i++) out.push(...at(lerp(a, b, i / n))); return out; };
    for (const n of spine) if (n.out) E.push(n.cord = lay(arc(n.th, n.out.th), { won: n.won, w: wide(n.won), main: true }));
    this.tail = arc(end, this.path.tail); this.tailed = null; { const P = this.tail, z = P.length; this.tailAt = { x: (P[0] + P[z - 2]) / 2, y: (P[1] + P[z - 1]) / 2, q: Math.hypot(P[0] - P[z - 2], P[1] - P[z - 1]) * .7 + 20 }; }                          // the thread runs on, to floors where you have not been
    for (const n of this.tree.all) if (n.up) {
      const p = n.up, sp = sizeAt(p.d) * (p.touched || p.here ? 1 : 0), c = n.at, x0 = p.x + c[0] * sp * .92, y0 = p.y + c[1] * sp * .92, dx = n.x - p.x, dy = n.y - p.y, L = Math.hypot(dx, dy), r = new Rng(hash(n.addr + '/sway')), s = (r.f() - .5) * .34 * L, bend = [p.x + dx * .42 - dy / L * s + dx * .06, p.y + dy * .42 + dx / L * s], bend2 = [p.x + dx * .74 + dy / L * s * .5, p.y + dy * .74 - dx / L * s * .5];
      const pt = t => { const u = 1 - t; return [u * u * u * x0 + 3 * u * u * t * bend[0] + 3 * u * t * t * bend2[0] + t * t * t * n.x, u * u * u * y0 + 3 * u * u * t * bend[1] + 3 * u * t * t * bend2[1] + t * t * t * n.y]; }, half = sp * .47; let cut = 0; if (sp) while (cut < .8) { const [x, y] = pt(cut); if (Math.abs(x - p.x) > half || Math.abs(y - p.y) > half) break; cut += .02; }
      const run = (a, b, m) => { const o = []; for (let i = 0; i <= m; i++) o.push(...pt(lerp(a, b, i / m))); return o; };
      E.push(n.cord = lay(run(Math.max(0, cut - .03), 1, 10), { won: n.won, w: wide(n.won), gone: n.gone })); if (cut && !n.gone) { const m = Math.max(3, Math.ceil(cut * L / 9)), w = Math.min(n.cord.w, 9) * clamp(9 / p.kids.length, .66, 1) * sp / S; n.stitch = lay(run(0, cut, m), { won: n.won, w }); }
    }
    this.bundle = null;
  }
  /** All cords at once, for the far view: one curve for each thickness. */
  get far() {
    if (this.bundle) return this.bundle; const far = new Map(); for (const e of this.edges) { const k = e.won ? Math.round(e.w) : 0; if (!far.has(k)) far.set(k, { won: e.won, w: e.won ? k : e.w, path: new Path2D() }); far.get(k).path.addPath(e.path); }
    return (this.bundle = [...far.values()].sort((a, b) => a.w - b.w));
  }
  /** The turns of the twine along a cord. */
  twine(e, w) {
    if (e.twist) return e.twist; const p = new Path2D(), step = w * .72, P = e.pts; let left = step / 2;
    for (let i = 0; i < P.length - 2; i += 2) { const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; for (; left < L; left += step) { const x = P[i] + ux * left, y = P[i + 1] + uy * left, a = w * .47, b = w * .3; p.moveTo(x - uy * a - ux * b, y + ux * a - uy * b); p.quadraticCurveTo(x - uy * a * .2 + ux * b * .1, y + ux * a * .2 + uy * b * .1, x + uy * a + ux * b, y - ux * a + uy * b); } left -= L; }
    return (e.twist = p);
  }

  /* ---------- the list: what the picture says, for whoever reads or listens ---------- */
  /** All knots in the order they are read: outermost floor first, and what hangs from each. */
  string() { const all = this.order = [], add = n => { n.i = all.push(n) - 1; n.kids.forEach(add); }; for (let i = this.tree.spine.length; i--;) add(this.tree.spine[i]); }
  /** The list, floor by floor and a little at a time, for there may be hundreds; the floor you are on is the first. */
  knit() {
    const T = this.tree; this.list.replaceChildren(...T.spine.slice().reverse().map(n => (n.li = document.createElement('li')))); this.buttonOf(this.me).focus({ preventScroll: true }); let i = T.spine.length;
    const more = () => { if (this.tree !== T) return; const t = performance.now(); while (i && performance.now() - t < 5) this.fill(T.spine[--i]); if (i) setTimeout(more, 4); }; more();
  }
  fill(floor) {
    if (!floor.li || floor.filled) return; floor.filled = true;
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), item = n => {
      const s = n.run ? 60 : n.touched || n.here ? sizeAt(n.d) : 40;
      return `<button type="button" tabindex="${n.here ? 0 : -1}" data-i="${n.i}"${n.here ? ' aria-current="location"' : ''} style="left:${(n.x - s / 2).toFixed(1)}px;top:${(n.y - s / 2).toFixed(1)}px;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px">${esc(this.spoken(n))}</button>${n.kids.length ? `<ol>${n.kids.map(k => `<li>${item(k)}</li>`).join('')}</ol>` : ''}`;
    };
    floor.li.innerHTML = item(floor);
  }
  buttonOf(n) { if (!n) return null; if (!n.button) { let f = n; while (f.up) f = f.up; this.fill(f); n.button = f.li?.querySelector(`[data-i="${n.i}"]`); } return n.button; }
  spoken(n) { return (n.d || n.run ? '' : `Floor ${n.floor}. `) + this.words(n).join(''); }
  words(n) {
    if (n.run) return [`${n.run} floors`, `, ${n.from} to ${n.to}, where you never stopped.`];
    const o = n.core?.over, s = !n.touched ? 'You passed through.' : o === 'won' ? 'Won.' : o === 'lost' ? 'Lost.' : o ? 'Nobody won.' : n.coal ? 'One win inside finishes it.' : !DUEL.has(n.type) ? 'Unfinished.' : n.game.pending?.(n.core.s) ? 'Their move.' : 'Your move.';
    return [n.game.name, `${this.tree.glass.falls ? '' : ', in ' + cellOf(this.tree, n).label}. ${n.here ? 'You are here.' + (n.touched ? ' ' + s : '') : s}`];
  }
  tell(n) { const b = document.createElement('b'), [a, c] = this.words(n); b.textContent = a; this.says.replaceChildren(b, c); }

  /* ---------- the boards ---------- */
  /** Is it a coal? One win inside, on the way you would come, and it is done. Asked once, when it comes into view. */
  learn(n) {
    if (n.known) return; n.known = true; if (!n.touched) return; const c = n.core, g = this.tree.glass;
    if (!c.over) { const ways = n.kids.map(k => k.slot); if (!n.d && n.floor > 0) ways.push(g.homes.get(n.floor)); n.coal = ways.some(s => s && g.has(c, s) && g.loaded(c, s)); if (n.coal) { let f = n; while (f.up) f = f.up; if (f.filled) this.buttonOf(n).textContent = this.spoken(n); if (this.at === n) this.tell(n); } }
  }
  /** One tile: the board as it stands, in its frame. px: how large. */
  tile(n, px) {
    const e = this.engine(), c = canvas(px), g = c.getContext('2d'), won = n.core?.over === 'won', dead = n.core?.over && !won, core = n.core || this.tree.glass.core(n.addr), m = px * .02, f = px * (won ? .062 : .034), q = px - 2 * m - 2 * f, r = px * .085, tint = cellOf(this.tree, n).tint;
    const b = this.scratch ||= canvas(1); if (b.width < q) b.width = b.height = Math.ceil(q); const bg = b.getContext('2d'); bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalAlpha = 1; bg.clearRect(0, 0, b.width, b.height);
    try { e.vector(bg, { ...core, over: null, v: {}, kids: new Map() }, [q / 1000, 0, 0, q / 1000, 0, 0], tint, 1, false); } catch { bg.setTransform(1, 0, 0, 1, 0, 0); bg.fillStyle = tint; bg.fillRect(0, 0, q, q); }
    const frame = g.createLinearGradient(0, 0, px, px); if (won) [[0, '#fff0bd'], [.22, '#e6b04a'], [.5, '#c98f2c'], [.78, '#8a5a18'], [1, '#d9a13c']].forEach(s => frame.addColorStop(...s)); else if (n.coal) [[0, '#ffb06a'], [.5, '#e2622a'], [1, '#a3340f']].forEach(s => frame.addColorStop(...s)); else [[0, '#8f8069'], [.3, '#5b4c3e'], [1, '#2b211b']].forEach(s => frame.addColorStop(...s));
    const slab = (dx = 0, dy = 0) => { g.fillStyle = frame; g.beginPath(); g.roundRect(m, m, px - 2 * m, px - 2 * m, r); g.fill(); g.save(); g.beginPath(); g.roundRect(m + f, m + f, q, q, r * .55); g.clip(); g.drawImage(b, 0, 0, q, q, m + f, m + f, q, q); if (dead) { g.fillStyle = 'rgb(23 18 15 / .42)'; g.fillRect(0, 0, px, px); } g.restore(); g.strokeStyle = 'rgb(12 7 4 / .75)'; g.lineWidth = Math.max(1, px * .008); g.beginPath(); g.roundRect(m + f, m + f, q, q, r * .55); g.stroke(); g.strokeStyle = won ? 'rgb(255 244 208 / .75)' : 'rgb(236 228 211 / .28)'; g.lineWidth = Math.max(.8, px * .009); g.beginPath(); g.moveTo(m + r * .3, px - m - r); g.lineTo(m + g.lineWidth / 2, m + r); g.quadraticCurveTo(m, m, m + r, m + g.lineWidth / 2); g.lineTo(px - m - r, m + g.lineWidth / 2); g.stroke(); };
    if (!dead) slab(); else {      // broken in two, or in three
      const rg = new Rng(hash(n.addr + '/crack')), a = rg.f() * .5 + .2, z = rg.f() * .5 + .3, line = []; for (let i = 0; i <= 7; i++) line.push([(lerp(a, z, i / 7) + (i % 7 ? (rg.f() - .5) * .15 : 0)) * px, i / 7 * px]); const lost = n.core.over === 'lost', gap = px * (lost ? .02 : .006);
      for (const side of [-1, 1]) { g.save(); g.translate(px / 2, px / 2); g.rotate(side * (lost ? .028 : .006)); g.translate(-px / 2 + side * gap, -px / 2 + side * gap * .8); g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(side < 0 ? -px : 2 * px, px); g.lineTo(side < 0 ? -px : 2 * px, 0); g.closePath(); g.clip(); slab(); g.strokeStyle = side < 0 ? 'rgb(8 4 2 / .9)' : 'rgb(236 228 211 / .55)'; g.lineWidth = px * .02; g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); }
      if (lost) { const [x, y] = line[3]; g.strokeStyle = 'rgb(8 4 2 / .85)'; g.lineWidth = px * .012; g.beginPath(); g.moveTo(x, y); let u = x, v = y; for (let i = 0; i < 4; i++) g.lineTo(u += px * .13 * (z > .55 ? -1 : 1), v += (rg.f() - .35) * px * .16); g.stroke(); }
    }
    // a cell that holds this very board is a pearl
    if (px > 40) { let all = []; try { all = core.game.slots(core.s, palette(tint), {}, 0); } catch {} for (const k of all) if (!k.hide && this.tree.glass.loopAt(core, k.id) === 1) { const s = (k.m ? Math.sqrt(Math.abs(k.m[0] * k.m[3] - k.m[1] * k.m[2])) : k.s / 1000), x = m + f + (k.m ? (k.m[0] + k.m[2]) * .5 + k.m[4] / 1000 : k.x / 1000 + s / 2) * q, y = m + f + (k.m ? (k.m[1] + k.m[3]) * .5 + k.m[5] / 1000 : k.y / 1000 + s / 2) * q; this.pearl(g, x, y, Math.max(px * .042, s * q * .42)); } }
    return c;
  }
  pearl(g, x, y, r) {
    const l = g.createRadialGradient(x - r * .3, y - r * .38, r * .05, x, y, r); [[0, '#ffffff'], [.35, '#f4ead8'], [.72, '#c9b6a4'], [1, '#6f5f58']].forEach(s => l.addColorStop(...s)); g.fillStyle = 'rgb(8 4 2 / .5)'; g.beginPath(); g.arc(x + r * .12, y + r * .2, r * 1.1, 0, 7); g.fill(); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  /** The picture of a board at the size it is seen. What is not painted yet is asked for, and the best there is stands in. */
  pic(n, px) {
    const want = px > 250 ? 512 : px > 72 ? 224 : px > 20 ? 72 : 20, P = n.pics ||= {}, p = P[want] || P[72] || P[224] || P[20] || P[512]; if (P[want]) p.used = this.tick; else if (!p || !this.hurry) this.asks.push(n, want); return p;      // in motion a rougher picture will do
  }
  /** Paint what was asked for, the nearest to the middle first, for no longer than this. */
  paint(ms) {
    const t0 = performance.now(); let did = 0; const A = this.asks; this.asks = [];
    if (A.length) { const v = this.view, jobs = []; for (let i = 0; i < A.length; i += 2) jobs.push([A[i], A[i + 1], (A[i].x - v.x) ** 2 + (A[i].y - v.y) ** 2]); jobs.sort((a, b) => a[2] - b[2]); for (const [n, px] of jobs) { if (did && performance.now() - t0 > ms) return true; this.make(n, px); did++; } }
    const Q = this.print; if (!did && Q?.todo.length) { const g = Q.g, asks = this.asks; while (Q.todo.length && (!did || performance.now() - t0 < ms)) { const n = Q.todo.pop(), s = sizeAt(n.d) * 1.25; this.asks = []; this.board(g, n, Q.K); if (this.asks.length) this.make(n, this.asks[1]); g.clearRect(n.x - s / 2, n.y - s / 2, s, s); this.board(g, n, Q.K); did++; } this.asks = asks; return true; }
    if (!did && this.rest) { while (this.rest.length && performance.now() - t0 < ms) { const n = this.rest.pop(); if (!n.pics?.[72]) this.make(n, 72); if (!n.pics[20]) this.make(n, 20); this.learn(n); } if (!this.rest.length) this.rest = null; return !!this.rest; }
    return did > 0;
  }
  make(n, px) {
    this.learn(n); const P = n.pics ||= {}; let c;
    if (px === 20) { if (!P[72]) this.make(n, 72); c = canvas(20); const h = canvas(40), a = h.getContext('2d'), b = c.getContext('2d'); a.imageSmoothingQuality = b.imageSmoothingQuality = 'high'; a.drawImage(P[72].c, 0, 0, 40, 40); b.drawImage(h, 0, 0, 20, 20); }
    else if (px === 72) { const big = this.tile(n, 144); c = canvas(72); const b = c.getContext('2d'); b.imageSmoothingQuality = 'high'; b.drawImage(big, 0, 0, 72, 72); }
    else { c = this.tile(n, px); const all = this.big ||= new Set(); all.add(n); if (all.size > 110) { const old = [...all].sort((a, b) => Math.max(a.pics[224]?.used || 0, a.pics[512]?.used || 0) - Math.max(b.pics[224]?.used || 0, b.pics[512]?.used || 0)); for (const o of old.slice(0, 40)) { delete o.pics[224]; delete o.pics[512]; all.delete(o); } } }
    P[px] = { c, used: this.tick, born: performance.now() };
  }

  /* ---------- drawing ---------- */
  cloth() {
    if (this.weave) return; const r = new Rng(5), c = canvas(96), g = c.getContext('2d'); g.fillStyle = '#17110e'; g.fillRect(0, 0, 96, 96);      // a twill, two over and two under
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const up = (i + j) % 4 < 2, l = r.f() * .05 + (up ? .11 : .045); g.fillStyle = `rgb(${190 + r.int(40)} ${150 + r.int(24)} ${120 + r.int(20)} / ${l})`; g.beginPath(); g.ellipse(i * 6 + 3, j * 6 + 3, up ? 3.6 : 2.3, up ? 2.1 : 2.9, up ? -.5 : .6, 0, 7); g.fill(); }
    this.weave = this.g.createPattern(c, 'repeat'); const f = canvas(256), h = f.getContext('2d');                                              // and its unevenness, seen from further off
    for (let i = 0; i < 90; i++) { const x = r.f() * 256, y = r.f() * 256, q = 20 + r.f() * 60, a = r.f() < .5; for (const [u, v] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const l = h.createRadialGradient(x + u, y + v, 0, x + u, y + v, q); l.addColorStop(0, a ? 'rgb(255 214 170 / .045)' : 'rgb(0 0 0 / .13)'); l.addColorStop(1, 'rgb(0 0 0 / 0)'); h.fillStyle = l; h.fillRect(0, 0, 256, 256); } } this.mottle = this.g.createPattern(f, 'repeat');
    const glow = (stops, n = 128) => { const c = canvas(n), g = c.getContext('2d'), l = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); stops.forEach(s => l.addColorStop(...s)); g.fillStyle = l; g.fillRect(0, 0, n, n); return c; };
    this.ember = glow([[0, 'rgb(255 150 70 / .95)'], [.45, 'rgb(255 104 34 / .6)'], [.7, 'rgb(214 60 14 / .22)'], [1, 'rgb(180 40 8 / 0)']]); this.halo = glow([[0, 'rgb(255 236 200 / .5)'], [.4, 'rgb(255 214 150 / .2)'], [1, 'rgb(255 200 120 / 0)']]);
    const s = canvas(128), k = s.getContext('2d'); k.shadowColor = 'rgb(4 2 1 / .95)'; k.shadowBlur = 16; k.shadowOffsetX = 200; k.fillRect(-200 + 24, 24, 80, 80); this.shade = s;
  }
  rope(g, e, k) {
    const w = e.w, c = e.won ? GOLD : RED, px = w * k; g.lineCap = 'butt';
    g.strokeStyle = c[0]; g.lineWidth = w; g.stroke(e.path); g.strokeStyle = c[1]; g.lineWidth = w * .82; g.stroke(e.path); if (px < 2) return;
    g.save(); g.translate(-w * .07, -w * .1); g.strokeStyle = c[2]; g.lineWidth = w * .56; g.stroke(e.path); if (px > 3.4) { g.translate(-w * .08, -w * .1); g.strokeStyle = c[3]; g.globalAlpha = e.won ? .8 : .45; g.lineWidth = w * .16; g.stroke(e.path); } g.restore();
    if (px > 3) { g.save(); g.globalAlpha = ss(3, 6, px) * .75; g.strokeStyle = c[0]; g.lineWidth = w * .13; g.stroke(this.twine(e, w)); g.restore(); }
  }
  /** A run of floors, or a board you only passed through: knots in the cord. */
  knot(g, n) {
    const e = n.cord || n.in?.cord, w = Math.max(6.5, e?.w || 5), c = n.won ? GOLD : RED, turns = n.run ? knots(n.run) : [1], len = t => (t > 0 ? t * w * .62 : w * 1.35) + w * .5; let at = -turns.reduce((a, t) => a + len(t), 0) / 2 + w * .25;
    const one = (x, h, b) => { for (const [i, s, o] of [[0, 1, 0], [1, .8, 0], [2, .5, -.12], [3, .17, -.24]]) { g.strokeStyle = c[i]; g.lineWidth = b * s; g.beginPath(); g.moveTo(x - b * .28 + o * b, -h + o * b); g.quadraticCurveTo(x + b * .1 + o * b, 0, x + b * .28 + o * b, h + o * b); g.stroke(); } };
    g.save(); g.translate(n.x, n.y); g.rotate(n.run || !n.d ? n.dir : Math.atan2(n.y - n.up.y, n.x - n.up.x)); g.lineCap = 'round';
    for (const t of turns) { if (t > 0) for (let i = 0; i < t; i++) one(at + (i + .5) * w * .62, w * .62, w * .62); else { one(at + w * .5, w * .74, w * .9); one(at + w * .9, w * .5, w * .7); if (t < 0) one(at + w * .2, w * .5, w * .7); } at += len(t); } g.restore();
  }
  draw(now, moving) {
    const g = this.g, d = this.dpr, { x, y, k } = this.view, W = this.cv.width, H = this.cv.height, K = k * d, tx = W / 2 - x * K, ty = H / 2 - y * K, T = this.tree, set = () => g.setTransform(K, 0, 0, K, tx, ty); this.tick = (this.tick || 0) + 1; this.asks = []; this.cloth();
    const X0 = x - W / 2 / K, X1 = x + W / 2 / K, Y0 = y - H / 2 / K, Y1 = y + H / 2 / K, sees = (n, q) => n.x + q > X0 && n.x - q < X1 && n.y + q > Y0 && n.y - q < Y1;
    /* the cloth */
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#1b1411'; g.fillRect(0, 0, W, H); const fine = ss(.3, .75, K); set(); 
    if (fine > 0) { this.weave.setTransform({ a: .42, d: .42 }); g.globalAlpha = fine; g.fillStyle = this.weave; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); } const old = ss(.22, .8, K); if (old > 0) { g.globalAlpha = old; this.mottle.setTransform({ a: 5, d: 5 }); g.fillStyle = this.mottle; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); } g.globalAlpha = 1;
    const show = T.all.filter(n => (n.touched || n.here) && sees(n, 80)), P = this.sheet(K, moving, this.trip && this.trip.b.k * d > .56), lay = c => { g.imageSmoothingQuality = 'high'; g.drawImage(c, P.x, P.y, c.width / P.K, c.height / P.K); };
    if (P) lay(P.under); else this.strings(g, K, sees, this.edges.filter(e => e.box[2] > X0 && e.box[0] < X1 && e.box[3] > Y0 && e.box[1] < Y1), show);
    if (this.at && this.at !== this.me) this.way(now, K);
    const hot = this.calm ? .8 : .74 + .2 * Math.sin(now / 760); let coals = false;
    g.globalCompositeOperation = 'lighter'; for (const n of show) if (n.coal) { coals = true; const s = sizeAt(n.d) * (2.15 + .12 * hot); g.globalAlpha = hot * .9; g.drawImage(this.ember, n.x - s / 2, n.y - s / 2, s, s); } g.globalAlpha = 1;
    { const s = Math.max(260, 74 / K * d); g.drawImage(this.halo, this.me.x - s / 2, this.me.y - s / 2, s, s); } g.globalCompositeOperation = 'source-over';
    if (P) { lay(P.over); if (this.at?.addr && this.at !== this.me && this.at.touched) this.board(g, this.at, K, now, true); } else for (const n of show) this.board(g, n, K, now, n === this.at && n !== this.me);
    /* each thread comes out of the cell you fell into */
    if (K > .55) for (const n of show) for (const q of n.kids) if (q.stitch) {
      const e = q.stitch, [x, y, u, v] = e.pts; g.fillStyle = 'rgb(5 2 1 / .85)'; g.beginPath(); g.ellipse(x, y, e.w * .85, e.w * .62, Math.atan2(v - y, u - x), 0, 7); g.fill();
      g.save(); g.translate(e.w * .3, e.w * .45); g.strokeStyle = 'rgb(5 2 1 / .42)'; g.lineWidth = e.w * 1.25; g.lineCap = 'butt'; g.stroke(e.path); g.restore(); this.rope(g, e, K);
    }
    if (k > .5) { g.fillStyle = '#b3a994'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${13 / k * Math.min(1, k)}px Piazzolla, Georgia, serif`; g.globalAlpha = ss(.5, .62, k) * .8; for (const n of T.spine) if (!n.run && sees(n, 80)) { const c = Math.cos(n.oa), s = Math.sin(n.oa), r = 50 / Math.max(Math.abs(c), Math.abs(s)) + 13; g.fillText(n.floor, n.x + c * r, n.y + s * r); } g.globalAlpha = 1; }
    this.needle(K, d);
    if (this.ring && document.body.classList.contains('keys')) { const n = this.ring, s = (n.run ? 50 : n.touched || n.here ? sizeAt(n.d) : 34) + 14 / Math.max(k, .4), w = 2.5 / k; g.lineWidth = w * 2.4; g.strokeStyle = '#17120f'; g.beginPath(); g.roundRect(n.x - s / 2, n.y - s / 2, s, s, s * .12); g.stroke(); g.lineWidth = w; g.strokeStyle = '#fff6e6'; g.stroke(); }
    return coals;
  }
  /** All that lies under the boards: the cords, the knots in them, and the shade of the boards themselves. */
  strings(g, K, sees, E, show) {
    const min = 1.1 / K; g.lineJoin = 'round'; if (sees(this.tailAt, this.tailAt.q)) this.loose(g, K);
    if (K > .34) {
      g.save(); g.translate(3.2, 5); g.strokeStyle = 'rgb(5 2 1 / .5)'; g.lineCap = 'round'; for (const e of E) { g.lineWidth = e.w * 1.3 + 2; g.stroke(e.path); } g.restore();
      for (const e of E) if (!e.main) this.rope(g, e, K); for (const e of E) if (e.main) this.rope(g, e, K);
    } else for (const [c, s] of [[0, 1.5], [1, 1], [2, .6]]) for (const e of this.far) { const px = e.w * K; if (c === 2 && px < 1.6) continue; g.strokeStyle = (e.won ? GOLD : RED)[e.won && px < 1.6 ? c + 1 : px < 1.6 && c ? 2 : c]; g.globalAlpha = c ? 1 : .8; g.lineWidth = Math.max(e.w, min) * s; g.stroke(e.path); } g.globalAlpha = 1;
    for (const n of this.tree.spine) if (n.run && sees(n, 90)) this.knot(g, n); for (const n of this.tree.all) if (!n.touched && !n.here && sees(n, 40)) this.knot(g, n);
    if (K > .2) for (const n of show) { const s = sizeAt(n.d) * 1.6; g.drawImage(this.shade, n.x - s / 2 + 3, n.y - s / 2 + 5, s, s); }
  }
  /** One board in its frame; unlit until it has been painted. */
  board(g, n, K, now, up) {
    const s = Math.max(sizeAt(n.d) * (up ? 1.09 : 1) * (1.2 - .2 * ss(.14, .5, K)), 3.4 / K * this.dpr), p = this.pic(n, s * K), a = !p ? 0 : this.calm || !now ? 1 : clamp((now - p.born) / 220);
    if (a < 1) { g.fillStyle = n.core?.over === 'won' ? '#6b4d1d' : '#3a2f27'; g.fillRect(n.x - s * .48, n.y - s * .48, s * .96, s * .96); g.fillStyle = n.cell ? mix(n.cell.tint, M.bitumen, .72) : '#241b16'; g.fillRect(n.x - s * .42, n.y - s * .42, s * .84, s * .84); this.wake(); }
    if (p) { g.globalAlpha = a; g.drawImage(p.c, n.x - s / 2, n.y - s / 2, s, s); g.globalAlpha = 1; }
  }
  /** Seen from far off there are too many to draw in every frame: they are printed once, at about this size, and the print is moved about. In motion one of nearly the right size will do. */
  sheet(K, moving, passing) {
    const { x0, y0, x1, y1 } = this.box, m = 60, wide = Math.max(x1 - x0, y1 - y0) + 2 * m, P = this.print; if (this.tree.all.length < 80) return null;
    if (P && moving && K < P.K * 2 && K > P.K / 2.8) return P;
    let L = this.all.k * this.dpr * 1.02, top = 0; while (L * wide < 2300 && L < .56) { top = L; if (L >= K * .999) break; L *= 1.6; } if (!top || top < K * (moving ? .5 : .999)) return null; if (P && P.K === top) return P; if (passing) return null;
    const w = Math.ceil((x1 - x0 + 2 * m) * top), h = Math.ceil((y1 - y0 + 2 * m) * top), Q = this.print = { K: top, x: x0 - m, y: y0 - m, under: P?.under || canvas(1), over: P?.over || canvas(1), todo: [] };
    const all = this.tree.all.filter(n => n.touched || n.here), on = c => { c.width = w; c.height = h; const g = c.getContext('2d'); g.setTransform(top, 0, 0, top, -Q.x * top, -Q.y * top); return g; }, asks = this.asks; this.asks = []; this.hurry = false;
    this.strings(on(Q.under), top, () => true, this.edges, all); const g = Q.g = on(Q.over); for (const n of all) this.board(g, n, top); for (let i = 0; i < this.asks.length; i += 2) Q.todo.push(this.asks[i]); this.asks = asks; const { x, y } = this.view; Q.todo.sort((a, b) => (b.x - x) ** 2 + (b.y - y) ** 2 - (a.x - x) ** 2 - (a.y - y) ** 2); return Q;
  }
  /** Beyond the last floor the thread runs on and is lost in the dark. */
  loose(g, K) {
    const P = this.tail, z = P.length, p = this.tailed ||= (() => { const p = new Path2D(); p.moveTo(P[0], P[1]); for (let i = 2; i < z - 2; i += 2) p.quadraticCurveTo(P[i], P[i + 1], (P[i] + P[i + 2]) / 2, (P[i + 1] + P[i + 3]) / 2); return p; })(); g.lineCap = 'butt';
    for (const [c, w] of [['44 12 6', 5.6], ['207 74 48', 3.2]]) { const l = g.createLinearGradient(P[0], P[1], P[z - 2], P[z - 1]); for (let i = 0; i <= 8; i++) l.addColorStop(i / 8, `rgb(${c} / ${((1 - i / 8) ** 1.7).toFixed(3)})`); g.strokeStyle = l; g.lineWidth = Math.max(w, 1 / K); g.stroke(p); }
  }
  /** The cords from here to there, in order. */
  route(to) {
    const outs = n => { const o = [n]; for (; n.up; n = n.up) o.push(n.up); return o; }, a = outs(this.me), b = outs(to), S = this.tree.spine; let i = 0; const meet = a.find(n => b.includes(n)), pts = [], add = (P, back) => { if (back) for (let i = P.length - 2; i >= 0; i -= 2) pts.push(P[i], P[i + 1]); else pts.push(...P); };
    for (const n of a) { if (n === meet || !n.up) break; add(n.cord.pts, true); if (n.stitch) add(n.stitch.pts, true); }
    if (!meet) { const p = a[a.length - 1], q = b[b.length - 1]; i = S.indexOf(p); const j = S.indexOf(q); for (; i < j; i++) add(S[i].cord.pts); for (; i > j; i--) add(S[i - 1].cord.pts, true); }
    const down = []; for (const n of b) { if (n === meet || !n.up) break; down.push(n); } for (const n of down.reverse()) { if (n.stitch) add(n.stitch.pts); add(n.cord.pts); } return pts;
  }
  way(now, K) {
    const g = this.g, n = this.at, r = this.lit?.n === n ? this.lit : (this.lit = { n, pts: this.route(n), t0: now }), m = r.pts.length / 2, p = this.calm ? 1 : clamp((now - r.t0) / clamp(160 + m * 3, 200, 700)), end = Math.max(1, Math.floor((m - 1) * p)); if (p < 1) this.wake();
    g.lineCap = 'round'; g.beginPath(); g.moveTo(r.pts[0], r.pts[1]); for (let i = 1; i <= end; i++) g.lineTo(r.pts[i * 2], r.pts[i * 2 + 1]); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgb(255 214 140 / .2)'; g.lineWidth = 11 / K * this.dpr; g.stroke(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#fff3d6'; g.lineWidth = 1.7 / K * this.dpr; g.stroke();
  }
  needle(K, d) {
    const g = this.g, n = this.me, s = Math.max(1, .42 * d / K), h = sizeAt(n.d) / 2; g.save(); g.translate(n.x, n.y); g.scale(s, s); const q = Math.min(h, 50) * .9, a = -.86; g.translate(q * .95, -q * .8); g.rotate(a);
    const bar = (o, c, w0, w1) => { g.fillStyle = c; g.beginPath(); g.moveTo(-34, o); g.quadraticCurveTo(20, -w0 + o, 74, -w1 + o); g.quadraticCurveTo(83, o, 74, w1 + o); g.quadraticCurveTo(20, w0 + o, -34, o); g.fill(); };
    g.save(); g.rotate(-a); g.translate(4, 7); g.rotate(a); bar(0, 'rgb(5 2 1 / .5)', 3.4, 4.6); g.restore();
    bar(0, '#6d6255', 3.2, 4.4); bar(-.5, '#efe6d3', 2.2, 3.2); bar(-1.2, '#ffffff', .8, 1); g.fillStyle = '#1b1411'; g.beginPath(); g.ellipse(68, 0, 6.5, 1.5, 0, 0, 7); g.fill();
    g.lineCap = 'round'; for (const [c, w] of [['#2c0a06', 4], ['#cf4a30', 2.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(68, .4); g.bezierCurveTo(98, 16, 74, 44, 44, 34); g.bezierCurveTo(22, 27, 10, 22, -8, 24); g.stroke(); } g.restore();
  }

  /* ---------- time ---------- */
  wake() { if (!this.running && this.on) { this.running = true; this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); } else this.more = true; }
  frame(t) {
    if (!this.on) { this.running = false; return; } const dt = Math.min(50, Math.max(1, t - this.last)), v = this.view; this.last = t; this.more = false; let moving = !!this.fingers.size && this.moved;
    if (this.trip) { const f = this.trip, p = clamp((t - (f.t0 ??= t)) / f.ms), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; v.k = f.a.k * (f.b.k / f.a.k) ** e; const q = Math.abs(f.b.k / f.a.k - 1) < .01 ? e : (1 / f.a.k - 1 / v.k) / (1 / f.a.k - 1 / f.b.k); v.x = lerp(f.a.x, f.b.x, q); v.y = lerp(f.a.y, f.b.y, q); if (p >= 1) this.trip = null; moving = true; }
    else {
      if (this.zoom) { const z = this.zoom, k = v.k * Math.exp((Math.log(z.k) - Math.log(v.k)) * (1 - Math.exp(-dt / 70))); this.about(k, z.x, z.y); if (Math.abs(Math.log(z.k / v.k)) < .002) { this.about(z.k, z.x, z.y); this.zoom = null; } moving = true; }
      if (!this.fingers.size) { const [a, b] = this.v; if (Math.hypot(a, b) > .012) { v.x -= a * dt / v.k; v.y -= b * dt / v.k; const s = Math.exp(-dt / 330); this.v = [a * s, b * s]; moving = true; } else this.v = [0, 0]; const h = this.hold(v), s = 1 - Math.exp(-dt / 110); if (Math.hypot(h.x - v.x, h.y - v.y) * v.k > .3) { v.x += (h.x - v.x) * s; v.y += (h.y - v.y) * s; moving = true; } }
    }
    this.hurry = moving; const coals = this.draw(t, moving); this.hurry = false; this.signs(); if (!moving) this.lie(); if (!this.rest && !this.rested) { this.rested = this.tree; const x = this.me.x, y = this.me.y; this.rest = this.tree.all.filter(n => n.touched || n.here).sort((a, b) => (b.x - x) ** 2 + (b.y - y) ** 2 - (a.x - x) ** 2 - (a.y - y) ** 2); }
    if (moving && (dt > 21 || !this.shown) && !this.waited) this.waited = this.more = this.shown = true; else { this.waited = false; if (this.paint(moving ? 2.5 : 9)) this.more = true; }      // a late frame does not paint as well, nor does the first
    if (moving || this.more) requestAnimationFrame(q => this.frame(q)); else if (coals && !this.calm) setTimeout(() => requestAnimationFrame(q => this.frame(q)), 34); else this.running = false;
  }
  /** The real buttons lie over the picture of theirs. They follow when it has come to rest: to move hundreds of them in every frame would cost more than all the drawing. */
  lie() { const { x, y, k } = this.view, m = `matrix(${k},0,0,${k},${this.w / 2 - x * k},${this.h / 2 - y * k})`; if (this.lies !== m) this.list.style.transform = this.lies = m; }
  /** Keep some of it in sight. */
  hold(v) { const b = this.box, mx = Math.max(0, this.w / 2 / v.k - 150), my = Math.max(0, this.h / 2 / v.k - 150), c = (x, a, z) => (a > z ? (a + z) / 2 : clamp(x, a, z)); return { k: v.k, x: c(v.x, Math.min(b.x0 + mx, (b.x0 + b.x1) / 2), Math.max(b.x1 - mx, (b.x0 + b.x1) / 2)), y: c(v.y, Math.min(b.y0 + my, (b.y0 + b.y1) / 2), Math.max(b.y1 - my, (b.y0 + b.y1) / 2)) }; }
  about(k, x, y) { const v = this.view; k = clamp(k, this.least, this.most); const wx = v.x + (x - this.w / 2) / v.k, wy = v.y + (y - this.h / 2) / v.k; v.k = k; v.x = wx - (x - this.w / 2) / k; v.y = wy - (y - this.h / 2) / k; }
  fly(to, ms = 700) { this.zoom = null; this.v = [0, 0]; if (this.calm) { this.view = { ...to }; this.trip = null; } else this.trip = { a: { ...this.view }, b: to, ms, t0: null }; this.wake(); }
  /** The way back is offered when you have lost sight of the needle. */
  signs() {
    const v = this.view, n = this.me, x = this.w / 2 + (n.x - v.x) * v.k, y = this.h / 2 + (n.y - v.y) * v.k, lost = x < 10 || y < 60 || x > this.w - 10 || y > this.h - 20, whole = v.k > this.all.k * 1.25; if (this.homeB.hidden === lost) this.homeB.hidden = !lost; this.says.classList.toggle('off', lost && !this.at); if (this.wholeB.hidden === whole) this.wholeB.hidden = !whole;
  }

  /* ---------- hands ---------- */
  spot(px, py) { const v = this.view; return [v.x + (px - this.w / 2) / v.k, v.y + (py - this.h / 2) / v.k]; }
  /** The knot under a point, or just beside it. */
  under(px, py, slack) {
    const [x, y] = this.spot(px, py), k = this.view.k; let best = null, d = 1e9;
    for (const n of this.order) { const s = n.run ? 30 : n.touched || n.here ? sizeAt(n.d) / 2 : 14, q = Math.max(0, Math.abs(n.x - x) - s, Math.abs(n.y - y) - s) * k + Math.hypot(n.x - x, n.y - y) * .001; if (q < d) { d = q; best = n; } } return d <= slack ? best : null;
  }
  point(n) { if (this.at === n) return; this.at = n; this.tell(n || this.me); this.cv.style.cursor = n ? 'pointer' : ''; this.wake(); }
  choose(n) { if (!n) return; this.go(n.run ? String(this.me.floor > n.to ? n.to : n.from) : n.addr); }
  hands() {
    const cv = this.cv, xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, two = () => { const [a, b] = [...this.fingers.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    cv.addEventListener('mousedown', e => { e.preventDefault(); if (!this.list.contains(document.activeElement)) this.buttonOf(this.ring || this.me)?.focus({ preventScroll: true }); });      // the keys stay with the list
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); if (e.isPrimary) this.fingers.clear(); const p = xy(e); this.fingers.set(e.pointerId, p); this.trip = this.zoom = null; this.v = [0, 0]; if (this.fingers.size === 2) { this.pinch = two(); this.moved = true; this.point(null); return; }
      this.moved = false; this.from = p; this.trail = [[...p, e.timeStamp]]; if (e.pointerType !== 'mouse') this.point(this.under(...p, 14)); this.wake();
    });
    cv.addEventListener('pointermove', e => {
      const p = xy(e), old = this.fingers.get(e.pointerId); if (!old) { if (e.pointerType === 'mouse' && !this.trip) this.point(this.under(...p, 5)); return; }
      this.fingers.set(e.pointerId, p); const v = this.view; if (this.fingers.size === 2) { const a = this.pinch, b = this.pinch = two(); v.x -= (b[1] - a[1]) / v.k; v.y -= (b[2] - a[2]) / v.k; this.about(v.k * b[0] / a[0], b[1], b[2]); this.wake(); return; }
      if (!this.moved) { if (Math.hypot(p[0] - this.from[0], p[1] - this.from[1]) < (e.pointerType === 'mouse' ? 4 : 9)) return; this.moved = true; this.point(null); cv.style.cursor = 'grabbing'; }
      v.x -= (p[0] - old[0]) / v.k; v.y -= (p[1] - old[1]) / v.k; this.trail.push([...p, e.timeStamp]); while (this.trail.length > 2 && e.timeStamp - this.trail[0][2] > 90) this.trail.shift(); this.wake();
    });
    const up = e => {
      if (!this.fingers.delete(e.pointerId)) return; const p = xy(e); cv.style.cursor = ''; if (this.fingers.size) { this.trail = [[...[...this.fingers.values()][0], e.timeStamp]]; return; }
      if (this.moved) { const a = this.trail?.[0], ms = e.timeStamp - (a?.[2] ?? 0); if (a && ms > 8 && ms < 160 && !this.calm) this.v = [(p[0] - a[0]) / ms, (p[1] - a[1]) / ms]; this.moved = false; this.wake(); return; }
      if (e.type === 'pointercancel') return this.point(null); const touch = e.pointerType !== 'mouse', n = this.under(...p, touch ? 14 : 5); if (!n) return this.point(null);
      if (touch && this.view.k * S < 30) { const [x, y] = this.spot(...p); this.fly(this.hold({ x, y, k: Math.max(.74, this.all.k) }), 600); return; }      // too small to have meant one of them: come closer first
      this.choose(n);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!this.fingers.size) this.point(this.ring && document.body.classList.contains('keys') ? this.ring : null); });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.trip = null; this.v = [0, 0]; const z = -e.deltaY * (e.deltaMode === 1 ? 24 : 1) * (e.ctrlKey ? .012 : .0021), [x, y] = xy(e); this.zoom = { k: clamp((this.zoom?.k || this.view.k) * Math.exp(z), this.least, this.most), x, y }; if (this.calm) { this.about(this.zoom.k, x, y); this.zoom = null; } this.wake(); }, { passive: false });
    this.homeB.onclick = () => { this.fly(this.near()); this.buttonOf(this.me)?.focus({ preventScroll: true }); }; this.wholeB.onclick = () => { this.fly({ ...this.all }, 900); this.buttonOf(this.me).focus({ preventScroll: true }); };
    this.list.addEventListener('click', e => { const i = e.target.dataset?.i; if (i !== undefined) this.choose(this.order[i]); });
    this.list.addEventListener('focusin', e => { const n = this.order[e.target.dataset.i]; if (!n) return; if (this.ring) this.buttonOf(this.ring).tabIndex = -1; e.target.tabIndex = 0; this.ring = n; if (document.body.classList.contains('keys')) { this.point(n); this.show(n); } this.wake(); });
    this.list.addEventListener('focusout', () => { this.wake(); });
    this.root.addEventListener('keydown', e => this.key(e));
  }
  /** Bring a knot into view, if it is not. */
  show(n) { const v = this.view, x = (n.x - v.x) * v.k, y = (n.y - v.y) * v.k, mx = Math.max(40, this.w / 2 - 110), my = Math.max(40, this.h / 2 - 130), k = Math.max(v.k, Math.min(.5, this.near().k)); if (Math.abs(x) > mx || Math.abs(y) > my || k !== v.k) this.fly({ k, x: n.x, y: n.y }, 420); }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const n = this.ring || this.me, D = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; let to = null;
    if (e.key === '+' || e.key === '=') this.fly(this.hold({ x: n.x, y: n.y, k: Math.min(this.most, this.view.k * 1.5) }), 260); else if (e.key === '-') this.fly(this.hold({ x: n.x, y: n.y, k: Math.max(this.least, this.view.k / 1.5) }), 260);
    else if (e.key === 'Home') to = this.me; else if (e.key === 'End') to = this.tree.spine[this.tree.spine.length - 1]; else if (e.key === 'PageUp') to = n.up || n.out; else if (e.key === 'PageDown') to = n.kids[0] || (n.d ? null : n.in); else if (D) to = this.toward(n, D); else return;
    e.preventDefault(); if (to) this.buttonOf(to)?.focus({ preventScroll: true });
  }
  toward(n, [dx, dy]) {
    let best = null, s = 1e12; for (const o of this.order) { const x = o.x - n.x, y = o.y - n.y, along = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (along < 12 || off > along * 2.2) continue; const kin = o.up === n || n.up === o || o === n.in || o === n.out ? .7 : 1, q = (along + off * 1.9) * kin; if (q < s) { s = q; best = o; } } return best;
  }
}
