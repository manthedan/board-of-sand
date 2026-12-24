// Sand: what boards are made of and what they turn back into. This is the conductor: it knows when something
// happened and tells the stone (sand-shade.js), the loose matter (sand-motes.js), the grains (sand-grains.js),
// the slabs (lift) and the lens (stage.kick, stage.jolt) what to do about it.
import * as THREE from 'three';
import { clamp, ss, lerp, apply, scaleOf } from '../lib.js';
import { EVENTS, fxUniforms, WIN, PULSE, LOST, RISEN, POWDER } from './sand-shade.js';
import { Motes, GRIT, BREATH, LEAF, FLASH, CARRY } from './sand-motes.js';
import { Grains } from './sand-grains.js';
import { readHeading } from './sand-title.js';

const GOLD = [1, .56, .17], DUST = [.62, .46, .31], HOT = [1, .72, .36], rnd = Math.random, between = (a, b) => a + (b - a) * rnd();
// How long a new piece is in the air before it touches the stone, ms: the dust and the gold wait for it. (Every game drops its own.)
const LANDS = { tictactoe: 231, reversi: 250, four: (v, now) => { let t = 60; for (const k in v.f || {}) { const e = v.f[k]; if (e.fall && now - e.t0 < 2000) t = Math.max(t, e.t0 + e.T - now); } return t; } };
const wave = (k = 0) => 1.35 + .28 * k;        // how fast the gold runs, boards per second
const at = z => new THREE.Matrix4().makeTranslation(0, 0, z), FAR = at(-.5), UP = at(.5), NEAR = at(.3), DOWN = at(-.3);      // a cube with no slab under it: light runs over all of it, dust flies before it
const RISE = .42;                              // when the new board starts to come up

export class Sand {
  constructor(stage) {
    this.stage = stage; this.slab = null; this.deal = null; this.drawn = new Set(); this.dealM = new THREE.Matrix4(); this.lies = 0; this.list = []; this.slots = Array.from({ length: 12 }, () => ({ m: new THREE.Matrix4(), in: new THREE.Vector4() })); this.flare = 0; this.kick = 0; this.jolt = 0; this.title = null; this.old = 0;
    const u = v => ({ value: v }); const U = stage.mats.uniforms; this.shared = { uNoise: fxUniforms.uNoise, uEye: U.uEye, uKey: U.uKey, uShCmp: U.uShCmp, uShM: U.uShM, uT: u(0), uPx: u(.001), uRight: u(new THREE.Vector3(1, 0, 0)), uUp: u(new THREE.Vector3(0, 1, 0)) };
    if (stage.reduced) return;
    this.motes = new Motes(stage.scene, this.shared, stage.low ? 700 : 2800); this.grains = new Grains(stage, this.shared, stage.low ? 176 : 384); fxUniforms.uHeap.value = this.grains.heap.texture;
  }
  get now() { return this.stage.now / 1000; }
  n(x) { return this.stage.low ? Math.ceil(x / 4) : x; }

  /* ---------- where stones stand ---------- */
  lifts(core) { return !this.stage.reduced && !!(core.v.wonAt || core.v.flash || this.flare && core.v.hurt || this.slab && this.slab.core === core || this.deal && this.deal.core === core); }
  /** How far a cell is above its seat, in its own units. */
  lift(core, id) {
    const v = core.v, now = this.stage.now; let z = 0; if (this.stage.reduced) return 0;
    if (this.slab && this.slab.core === core && this.slab.id === id) z += this.slabHeight(now);
    if (this.flare && v.hurt && v.hurt.id === id && core === this.stage.cam.place.core) z += this.flare * .07;      // the way back in comes to meet your hand
    if (v.wonAt || v.flash || this.deal && this.deal.core === core) {
      const e = v.map && v.map.get(id); if (!e) return z; const m = e.m, x = (m[0] * 500 + m[2] * 500 + m[4]) / 1000 - .5, y = .5 - (m[1] * 500 + m[3] * 500 + m[5]) / 1000;
      if (v.wonAt) { const k = v.wonK || 0, t = (now - v.wonAt) / 1000 - v.wonLead - Math.hypot(x - v.wonXY[0], y - v.wonXY[1]) / wave(k), T = .40; if (t > 0 && t < T * 1.5) z += (t < T ? Math.sin(Math.PI * t / T) : Math.sin(Math.PI * (t - T) / T * 2) * .16) * (.10 + .035 * k); }
      if (v.flash && v.flash.slot !== id) { const f = v.flash, t = (now - f.t0) / 1000 - (Math.abs(x - f.x) + Math.abs(y - f.y)) / 3.4, T = .26, d = Math.hypot(x - f.x, y - f.y); if (t > 0 && t < T) z += Math.sin(Math.PI * t / T) * (.09 + .02 * (f.k || 0)) / (1 + d * 3); }
      if (this.deal && this.deal.core === core) { const t = (now - this.deal.t0) / 1000 - RISE - .30 * Math.hypot(x, y) - .10 * ((x * 37.7 + y * 91.3) % 1 + 1) % 1, p = clamp(t / .50), q = 1 - (1 - p) ** 3; if (p < 1) z += (q * (1 + .22 * Math.sin(p * Math.PI) * p) - 1) * this.depth(core, id); }
    }
    return z;
  }
  depth(core, id) { const s = core.v.stones && [...core.v.stones.values()][0], c = s && s.cells.get(id); return c ? Math.max(c.h, c.top) / 1000 + .06 : .5; }
  slabHeight(now) {
    const s = this.slab, f = this.stage.flight, up = ss(0, 1, (now - s.t0) / s.rise) * s.h; if (!f || !s.flew) { if (f && !s.flew) s.flew = true; else if (s.flew) return 0; return up; }
    const rest = f.dur - (now - f.t0); return rest > s.drop ? up : up * (1 - (1 - clamp(rest / s.drop)) ** 2);
  }
  /** Seconds until what was just set down touches the stone. */
  lead(core) { const l = LANDS[core.type] ?? 60; return Math.min(700, typeof l === 'function' ? l(core.v, this.stage.now) : l) / 1000; }

  /* ---------- the engine says ---------- */
  /** A board is won; k: how many boards deep into a cascade. at: where the winning move was, in board units. */
  won(core, k, slot) {
    const v = core.v; v.wonAt = this.stage.now; v.wonK = k; v.wonLead = k ? .05 : this.lead(core); const e = slot && v.map && v.map.get(slot), f = v.flash; v.wonXY = e ? this.mid(e.m) : f ? [f.x, f.y] : v.changedXY || [0, 0];
    this.wins = { core, k, t: this.now + v.wonLead, out: 0, sp: this.motes ? this.motes.space(core, this.now) : 0 };
  }
  /** The end of a long chain: the gold that ran over all those boards comes down on this one, slowly, turning in the light. */
  rain(core, k) {
    if (!this.motes) return; const s = this.motes.space(core, this.now); this.stage.touch(8500);
    for (let i = 0, n = this.n(60 + 45 * Math.min(k, 9)); i < n; i++) this.motes.add(LEAF, s, this.now + .3 + 2.6 * Math.sqrt(rnd()), between(-.85, .85), between(-.8, .8), between(.42, 1.05), between(-.05, .05), between(-.05, .05), 0, between(3.6, 6), between(.0032, .0085), 2.4, between(.36, .62), ...GOLD, 1);
  }
  /** The slab leaves its seat; it will come down when the flight that carries it ends. */
  carry(core, id, k) { if (!this.stage.reduced) this.slab = { core, id, k, t0: this.stage.now, rise: 420 - 30 * k, h: .34 + .03 * k, drop: 190 - 12 * k, flew: false }; }
  /** It is down. The boon goes out from it. */
  locked(core, slot, k) {
    const f = core.v.flash, [x, y] = this.mid(f.m); f.x = x; f.y = y; f.k = k; f.half = scaleOf(f.m) / 2; this.slab = null; if (this.stage.reduced) return;
    this.kick = Math.max(this.kick, .10 + .045 * k); this.shake = { t: this.now, a: .0075 + .0022 * k };
    const M = this.motes, s = M.space(core, this.now), t = this.now, h = f.half, n = this.n(46 + 10 * k), c = core.v.stones && [...core.v.stones.values()][0], z = .004;
    for (let i = 0; i < n; i++) {                     // from under its edges
      const side = i % 4, u = between(-1, 1), ax = side === 0 ? 1 : side === 1 ? -1 : u, ay = side === 2 ? 1 : side === 3 ? -1 : u, nx = side < 2 ? ax : between(-.3, .3), ny = side > 1 ? ay : between(-.3, .3), sp = between(.18, .62) * (1 + .15 * k) * (.6 + h * 1.6);
      M.add(BREATH, s, t + between(0, .05), x + ax * h, y + ay * h, z, nx * sp, ny * sp, between(.01, .06), between(.5, 1.15), h * between(.16, .40), 4.2, .035, ...DUST, between(.16, .34));
      if (i % 2) M.add(GRIT, s, t, x + ax * h, y + ay * h, z, nx * sp * 1.7, ny * sp * 1.7, between(.25, .9) * (.5 + h), between(.4, .8), between(.0009, .0024), 1.6, 5, ...DUST, 1);
    }
    for (let i = 0, m = this.n(20 + 8 * k); i < m; i++) { const a = rnd() * 6.283, sp = between(.2, .8); M.add(LEAF, s, t, x + Math.cos(a) * h, y + Math.sin(a) * h, z, Math.cos(a) * sp, Math.sin(a) * sp, between(.35, 1.0), between(.6, 1.3), between(.0022, .0052), 2.2, 2.2, ...GOLD, 1); }
  }
  /** How high the lowest stones of a board stand: whatever is below that is mortar. Below nought: they leave most of the floor bare. */
  low(core, f) {
    const s = core.v.stones && [...core.v.stones.values()][0]; let t = 1, area = 0; if (s && s.where) for (const [id, c] of s.cells) { const m = s.where.get(id); if (!m) continue; const k = scaleOf(m), h = c.top / 1000 * k; if (h < .003) continue; area += k * k; t = Math.min(t, h); }
    return area < .62 || t === 1 ? -.02 : t;
  }
  mid(m) { const [x, y] = apply(m, 500, 500); return [x / 1000 - .5, .5 - y / 1000]; }

  /** A board was cut again after a move: what moved, what came, what went, what turned to gold? */
  diff(core, was, is, map) {
    if (!this.motes || core !== this.stage.cam.place?.core && !(this.slab && this.slab.core === core)) return; const v = core.v, D = (v.D || 190) / 1000, now = this.stage.now, came = [], moved = [], gold = [], gone = [], changed = [];
    const has = (f, k) => f.some(q => q[9] === k), sig = f => { let s = f.length + ''; for (const q of f) s += q[0].key + (q[6] * 90 | 0) + ',' + (q[7] * 90 | 0) + (q[1] * 50 | 0) + (q[2] * 50 | 0); return s; };
    for (const [id, c] of is.cells) {
      const o = was.cells.get(id), e = map.get(id); if (!e) continue;
      if (e.from && e.t0 === now) { if (o && Math.hypot(e.from[4] - e.m[4], e.from[5] - e.m[5]) > 30) moved.push(id); else if (!o) came.push(id); }
      if (o) { const a = sig(o.face), b = sig(c.face); if (a !== b) { changed.push(id); if (!o.face.length && c.face.length) came.push(id); if (has(c.face, 4) && !has(o.face, 4)) gold.push(id); } if (has(c.tile, 4) && !has(o.tile, 4) && !gold.includes(id)) gold.push(id); }
    }
    for (const [id, c] of was.cells) if (c.face.length && (!is.cells.has(id) || v.risen && !is.cells.get(id).face.length)) gone.push([id, c]);      // when a board comes back, what is lifted off was never there
    const all = [...new Set([...changed, ...came, ...moved])]; if (all.length) { let x = 0, y = 0; for (const id of all) { const p = this.mid(map.get(id).m); x += p[0]; y += p[1]; } v.changedXY = [x / all.length, y / all.length]; }
    const s = this.motes.space(core, this.now), t = this.now, M = this.motes, quiet = core.game.tick ? .5 : 1, top = id => is.cells.get(id).top / 1000 * scaleOf(map.get(id).m) + .002;
    const f = v.flash, boon = f && now - f.t0 < 60;
    const land = (id, at, a = 1) => {
      const e = map.get(id), [x, y] = this.mid(e.m), h = scaleOf(e.m) / 2, z = top(id); M.add(FLASH, s, at, x, y, z + .001, 0, 0, 0, .34, h * 1.25, 0, 0, ...HOT, .55 * a);
      for (let i = 0, n = this.n(18 * quiet); i < n; i++) {        // a ring of dust pressed out from under it
        const q = rnd() * 6.283, c = Math.cos(q), d = Math.sin(q), sp = between(.5, 1.25) * h; M.add(BREATH, s, at + between(0, .03), x + c * h * .62, y + d * h * .62, z, c * sp, d * sp, between(.01, .06), between(.4, .9), h * between(.16, .34), 4, .03, ...DUST, .30 * a);
        if (i % 3) M.add(GRIT, s, at, x + c * h * .6, y + d * h * .6, z, c * sp * 1.7, d * sp * 1.7, between(.5, 1.3) * (.12 + h), between(.35, .7), between(.0008, .0019), 1.6, 5, ...DUST, a);
      }
    };
    const set = came.filter(id => was.cells.has(id)), LEAD = this.lead(core), soft = core.type === 'lights' ? .25 : 1;
    if (!boon) { if (set.length < 5) for (const id of set) land(id, t + LEAD, soft); if (moved.length < 4) for (const id of moved) land(id, t + D * .96, .6); }
    for (const id of gold.slice(0, 6)) this.sparks(s, map.get(id).m, top(id), t + (boon ? .3 : LEAD), boon ? 1 : .6);
    for (const [id, c] of gone.slice(0, v.risen ? 40 : 10)) {                 // what is taken goes to dust, in its own colour
      const e = was.where && was.where.get(id); if (!e) continue; const [x, y] = this.mid(e), h = scaleOf(e) / 2, q = c.face[0], col = [q[6] * .7 + .1, q[7] * .7 + .08, q[8] * .7 + .06];
      for (let i = 0, n = this.n(gone.length > 4 ? 7 : 16); i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * h * .7, sp = between(.1, .5) * h * 3; if (i % 3 === 0) M.add(BREATH, s, t, x + Math.cos(a) * r, y + Math.sin(a) * r, .03 + h * .3, Math.cos(a) * sp, Math.sin(a) * sp, .06, between(.5, .9), h * between(.3, .5), 4, .05, ...col, .22); else M.add(GRIT, s, t, x + Math.cos(a) * r, y + Math.sin(a) * r, h * between(.1, .8), Math.cos(a) * sp, Math.sin(a) * sp, between(0, .5), between(.5, .9), between(.0012, .003), 1.5, 5, ...col, 1); }
    }
    if (boon) {                                               // carried by the light to whatever it changed
      const to = [...new Set([...changed, ...came, ...moved, ...gone.map(g => g[0])])].filter(id => id !== f.slot).slice(0, 8), per = this.n(Math.round(34 / Math.max(1, Math.sqrt(to.length))));
      for (const id of to) { const m = map.get(id)?.m || was.where?.get(id); if (!m) continue; const [x, y] = this.mid(m), far = Math.hypot(x - f.x, y - f.y), T = .22 + far * .28; for (let i = 0; i < per; i++) M.add(CARRY, s, t + i / per * .16, f.x, f.y, .03, x, y, .03, T, between(.004, .010), 0, 0, ...GOLD, 1.6); if (map.has(id)) land(id, t + T + .04, 1.2); }
      land(f.slot && map.has(f.slot) ? f.slot : [...map.keys()][0], t, 1.6);
    }
  }
  sparks(s, m, z, t, a) { const [x, y] = this.mid(m), h = scaleOf(m) / 2; for (let i = 0, n = this.n(18 * a + 4); i < n; i++) { const q = rnd() * 6.283, sp = between(.15, .7) * h * 3; this.motes.add(LEAF, s, t, x + Math.cos(q) * h * .6, y + Math.sin(q) * h * .6, z, Math.cos(q) * sp, Math.sin(q) * sp, between(.2, .8) * (.4 + h * 2), between(.5, 1), between(.0016, .0036), 2.4, 1.8, ...GOLD, a); } }

  /** The board in view is about to be dealt again. Called before its state changes. */
  crumble() {
    const S = this.stage, core = S.cam.place.core; if (S.reduced) { this.dissolve(); return; } if (!this.grains) return;
    const free = !!(core.game.board3 && core.s.pure), m = free ? this.dealM.copy(S.boardM).multiply(DOWN) : S.boardM || new THREE.Matrix4();
    if (this.grains.drop(m, core.v.changedXY || [0, 0], free)) { this.deal = { core, free, t0: S.now }; core.v.changedXY = null; }
    const M = this.motes, s = M.space(core, this.now), t = this.now;     // the breath that goes with it
    for (let i = 0, n = this.n(70); i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * .5, x = clamp(Math.cos(a) * r * 1.3, -.5, .5), y = clamp(Math.sin(a) * r * 1.3, -.5, .5); M.add(BREATH, s, t + between(.08, .5), x, y, .02, x * between(.3, 1), y * between(.3, 1), between(.02, .1), between(.7, 1.3), between(.05, .13), 2.5, .03, ...DUST, between(.10, .20)); }
    if (!free) for (let i = 0, n = this.n(60); i < n; i++) { const e = i % 4, u = between(-.5, .5), x = e === 0 ? .5 : e === 1 ? -.5 : u, y = e === 2 ? .5 : e === 3 ? -.5 : u, nx = e === 0 ? 1 : e === 1 ? -1 : 0, ny = e === 2 ? 1 : e === 3 ? -1 : 0; M.add(BREATH, s, t + between(.45, 1.15), x + nx * .02, y + ny * .02, -.12, nx * between(.05, .3), ny * between(.05, .3), between(0, .05), between(.5, 1.0), between(.04, .10), 3, .04, ...DUST, between(.14, .28)); }
  }

  /** For whoever wants no motion: the old board stays as a picture for a moment and fades. */
  dissolve() {
    const S = this.stage, a = S.r3.domElement; let o = this.ghost; if (!o) { o = this.ghost = document.createElement('canvas'); o.setAttribute('aria-hidden', 'true'); o.style.cssText = 'position:fixed;pointer-events:none;opacity:0'; a.after(o); }
    const b = a.getBoundingClientRect(); o.width = a.width; o.height = a.height; o.style.left = b.left + 'px'; o.style.top = b.top + 'px'; o.style.width = b.width + 'px'; o.style.height = b.height + 'px';
    S.shoot(); o.getContext('2d').drawImage(a, 0, 0); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-in-out' });      // drawn again first: a canvas only holds its picture until the browser has shown it
  }

  /* ---------- every frame ---------- */
  begin() { this.list.length = 0; this.motes?.begin(); this.drawn.clear(); this.lies = 0; }
  /** A board is about to be laid. */
  board(core, W4, hops) {
    if (this.drawn.has(core) || this.stage.world.falls && hops) return; const v = core.v, S = this.stage, now = S.now, L = this.list, mine = this.deal && this.deal.core === core; if (hops === 0) (S.boardM ||= new THREE.Matrix4()).copy(W4);
    this.motes?.place(core, W4); if (mine) { this.lies = hops ? 1 : 2; this.dealM.copy(W4); }      // whatever is loose goes along with its board, also when you leave it
    const lost = core.over === 'lost' || core.over === 'draw'; if (hops < 0 && !v.wonAt && !v.flash && !mine && !(lost && hops === -1)) return; this.drawn.add(core);
    const put = (kind, x, y, front, a, b, c, d) => { const e = this.slots[L.length]; if (!e) return; e.m.copy(W4); e.kind = kind; e.x = x; e.y = y; e.front = front; e.a = a; e.b = b; e.c = c; e.d = d; e.in.set(0, 0, 0, 0); L.push(e); return e; };      // a copy: whoever lays the board may use its matrix again
    if (v.wonAt) {
      const k = v.wonK || 0, t = (now - v.wonAt) / 1000 - v.wonLead, T = 2.6; if (t > T) v.wonAt = 0; else if (t > 0) { const c = v.wonXY || [0, 0]; if (S.reduced) put(WIN, c[0], c[1], 3, 0, 9, .3, ss(0, .4, t) * (1 - ss(1.4, 2.2, t)) * .8); else put(WIN, c[0], c[1], t * wave(k), (1.15 + .34 * k) * (1 - ss(.9, 1.6, t)), .30 + .05 * k, .07 + .012 * k, 1 - ss(1.5, 2.5, t)); S.touch(60); }
    }
    if (v.flash && v.flash.x !== undefined) { const f = v.flash, t = (now - f.t0) / 1000, T = 1.5; if (t > T) v.flash = null; else { const top = f.top ||= this.low(core, f); put(PULSE, f.x, f.y, S.reduced ? 0 : t * (1.7 + .3 * (f.k || 0)), (1.25 + .24 * (f.k || 0)) * (1 - ss(.35, T, t)), f.half * .97, S.reduced ? .5 : .10 + .03 * (f.k || 0), top); S.touch(60); } }
    if (!lost) { if (v.hurt && !v.risen) v.hurt = null; } else if (hops >= -1) this.broken(core, hops, put);
    if (v.risen && this.mending(core, put)) v.risen = v.hurt = null;
    if (mine) { const t = (now - this.deal.t0) / 1000; if (t > 3) this.deal = null; else { put(POWDER, 0, 0, 0, .62 * (1 - ss(1.0, 2.9, t)), this.grains?.mode === 'fall' ? 1 : 0, 0, 0); S.touch(60); } }
  }
  /** The cell that beat you, where it is, and how the stone broke around it. Asked once for every loss. */
  hurt(core) {
    const v = core.v; if (v.hurt && v.hurt.ver === core.ver) return v.hurt; const id = this.stage.wound(core), e = id && v.map && v.map.get(id), [x, y] = e ? this.mid(e.m) : v.changedXY || [0, 0];
    return v.hurt = { ver: core.ver, id: e ? id : null, x, y, half: e ? scaleOf(e.m) / 2 : 0, seed: (core.level * 7.7 + core.deal * 3.1) % 9 };
  }
  /** A lost board: hops as in Stage.board. */
  broken(core, hops, put) {
    const S = this.stage, c = S.cam, h = this.hurt(core), age = (S.now - (core.overAt || -1e9)) / 1000 - .35; if (age <= 0 && !S.reduced) return;
    const near = hops < 0 ? ss(.1, .75, c.t) : 1, e = put(LOST, h.x, h.y, S.reduced ? 9 : 2 * (1 - (1 - clamp(age / 2)) ** 1.7), near, h.half, h.seed, (!h.half ? 0 : S.reduced ? 1 : ss(.5, 1.9, age)) * (hops > 0 ? .4 : hops ? 1 : 1 - .6 * (S.cam.slot ? c.t : 0))); if (!e) return;
    const t = c.slot ? c.t : 0, id = hops < 0 ? null : S.way[hops].slot, m = id && core.v.map?.get(id)?.m; if (hops < 1 && (hops < 0 || t < .15)) e.in.w = hops < 0 ? -1 : ss(0, .15, t) - 1; else if (m) { const [x, y] = this.mid(m); e.in.set(x, y, scaleOf(m) / 2 * .97, hops ? 1 : ss(.15, .6, t)); }      // where you have gone, it is not lost
    if (age < (S.reduced ? 1 : hops ? 2.3 : 10)) S.touch(60); if (hops === 0) this.trickle(core, age);
  }
  /** Somebody won inside a lost board, in this cell: the stone closes again from there. */
  risen(core, slot) { const v = core.v, h = v.hurt; if (!h) return; const e = v.map && v.map.get(slot), [x, y] = e ? this.mid(e.m) : [h.x, h.y]; v.risen = { t0: this.stage.now, x, y }; if (this.motes) this.gather(core, x, y); }
  /** True when it is whole. */
  mending(core, put) {
    const S = this.stage, v = core.v, h = v.hurt, r = v.risen, t = (S.now - r.t0) / 1000, T = S.reduced ? .5 : 1.35; if (!h || t > T) return true;
    const e = put(RISEN, h.x, h.y, S.reduced ? -9 : 2.2 * (t / T) ** 1.15 - .1, S.reduced ? 1 - t / T : 1, h.half, h.seed, S.reduced ? 0 : 1 - ss(0, .35, t)); if (e) e.in.set(r.x, r.y, 0, S.cam.slot ? 0 : -1); S.touch(60);
  }
  /** What had run out over the edge comes back up and lies down in the cracks. */
  gather(core, x, y) {
    const M = this.motes, s = M.space(core, this.now), g = 3.4; for (let i = 0, n = this.n(150); i < n; i++) {
      const c = i % 7, px = Math.sin(c * 12.9 + core.level) * .46, late = between(0, .62), vz = between(1.05, 1.35), z = -between(.10, .16), up = Math.sqrt(vz * vz + 2 * g * z), T = (vz + up) / g, to = between(.03, .34); M.add(GRIT, s, this.now + late, px + between(-.006, .006), -.512, z, (x - px) * to * .8 / T, to / T, vz, T + between(.12, .3), between(.0009, .002), .6, g, ...DUST, 1);
    }
  }
  /** A lost board leaks, until it is empty: every grain asks for another picture, and a board that lies still should cost nothing. */
  trickle(core, age) {
    if (!this.motes || age < .2 || age > 9 || this.stage.now - (this.leak || 0) < 40) return; this.leak = this.stage.now; const M = this.motes, s = M.space(core, this.now), thin = Math.max(.12, 1 - age / 9); if (rnd() > thin) return;
    const c = Math.floor(rnd() * 7), px = Math.sin(c * 12.9 + core.level) * .46, n = this.n(5); for (let i = 0; i < n; i++) { M.add(GRIT, s, this.now + rnd() * .04, px + between(-.004, .004), -.503, between(-.004, .002), between(-.02, .02), between(-.05, -.01), 0, between(.5, .7), between(.0008, .0018), 1, 3.4, ...DUST, 1); }
    if (rnd() < .12) M.add(BREATH, s, this.now + .2, px, -.52, -.12, between(-.05, .05), -.05, .02, .9, .035, 3, .02, ...DUST, .16);
  }
  frame(S) {
    const u = fxUniforms, now = this.now, dt = Math.min(.05, Math.max(0, now - (this.last || now))); this.last = now;
    const c = S.cam, P = c.place.core; if (P.game.board3 && P.s.pure && !this.drawn.has(P)) { const W = S.rail3(c.place, c.slot, c.t), T = c.slot && S.target(); this.board(P, W.clone().multiply(FAR), 0); this.motes?.place(P, S.boardM.copy(W).multiply(NEAR));
      if (T && T.core.s.pure) { W.multiply(S.cell3(P, c.slot)); this.board(T.core, W.clone().multiply(FAR), -1); this.motes?.place(T.core, W.multiply(NEAR)); } }      // a cube of cubes draws itself and tells nobody
    // what stands between you and your board is cut away (stone.js, veilOf); but the faces of a cube lean, and on the way in or out that would cut them too
    const G3 = c.slot && P.game.board3; S.mats.uniforms.uClear.value = G3 ? 1 - ss(.12, .4, c.t) * (1 - ss(.86, 1, c.t)) : 1;
    const h = P.v.hurt, to = h && h.id && P.over && S.settled && S.hover === h.id ? 1 : 0; if (this.flare !== to) { this.flare += (to - this.flare) * (1 - Math.exp(-dt * 9)); if (Math.abs(to - this.flare) < .004) this.flare = to; S.touch(60); }
    this.list.sort((a, b) => b.a - a.a); const n = Math.min(EVENTS, this.list.length); u.uEvN.value = n; for (let i = 0; i < n; i++) { const e = this.list[i]; u.uEvM.value[i].copy(e.m).invert(); u.uEvA.value[i].set(e.x, e.y, e.front, e.kind); u.uEvB.value[i].set(e.a, e.b, e.c, e.kind === LOST ? e.d * this.coal() : e.d); u.uEvC.value[i].copy(e.in); }
    this.kick *= Math.exp(-dt * 3.2); const k = this.wins && now > this.wins.t ? .16 * Math.exp(-(now - this.wins.t) * 3.4) * ss(0, .12, now - this.wins.t) * (1 + .25 * this.wins.k) : 0; S.kick = S.reduced ? 0 : this.kick + k;
    const j = this.shake, q = j ? now - j.t : 9; S.jolt = q < .7 ? j.a * Math.exp(-q * 8) * Math.sin(q * 46) : 0; if (q < .7) S.touch(60);
    if (!this.motes) return; if (this.warm === undefined) this.warm = 20; else if (this.warm && !--this.warm) this.grains.warm();
    const X = this.shared;
    X.uT.value = now; X.uPx.value = S.H / (S.lens.h || S.H) / S.focal; const e = S.eye.matrixWorld.elements; X.uRight.value.set(e[0], e[1], e[2]); X.uUp.value.set(e[4], e[5], e[6]);
    this.front(dt); if (this.motes.end(now)) S.touch(60);
    const G = this.grains; if (this.title?.read) this.read(); if (G.mode) { if (G.mode === 'fall') { G.u.uBoard.value.copy(this.lies === 2 ? S.boardM : this.dealM); if (this.deal?.free) G.u.uBoard.value.copy(this.dealM).multiply(UP); G.points.visible = this.lies > 0; } G.step(dt); if (G.mode === 'fall' && (G.t > 1.75 || !this.deal)) G.end(); if (G.mode === 'title') { this.holdTitle(); S.dirty = true; } else S.touch(60); }      // the words blow over a board that stands still
  }
  /** How hot the wound is now: it breathes, slowly, and wakes under your hand. Only a number changes, so a lost board at rest is drawn as cheaply as any other. */
  coal() { const t = this.now; return (this.stage.reduced ? .9 : .86 + .14 * Math.sin(t * 1.9) + .05 * Math.sin(t * 5.3)) + this.flare * .45; }
  /** Leaf and dust thrown up by the running gold. */
  front(dt) {
    const w = this.wins; if (!w || this.now < w.t) return; const t = this.now - w.t, R = t * wave(w.k), c = w.core.v.wonXY, M = this.motes; if (!c || R > 1.35) { this.wins = null; return; }
    w.out += dt * this.n(150 + 70 * w.k); while (w.out > 1) { w.out--; const a = rnd() * 6.283, x = c[0] + Math.cos(a) * R, y = c[1] + Math.sin(a) * R; if (Math.max(Math.abs(x), Math.abs(y)) > .49) continue; const sp = between(.15, .6); if (rnd() < .62) M.add(LEAF, w.sp, this.now, x, y, between(.015, .05), Math.cos(a) * sp, Math.sin(a) * sp, between(.2, .75), between(.6, 1.4), between(.0018, .0046), 2, 1.3, ...GOLD, 1); else M.add(BREATH, w.sp, this.now, x, y, .02, Math.cos(a) * sp * .5, Math.sin(a) * sp * .5, between(.03, .1), between(.6, 1.2), between(.03, .08), 3, .05, .9, .62, .34, between(.07, .15)); }
  }

  /** Somebody else is taking a picture with our stones: no sand in it. */
  mute(on) { const u = fxUniforms, all = this.motes ? [this.motes.mesh, this.grains.points, this.grains.old, this.grains.letters, this.grains.dim] : []; if (on) { this.was = [u.uEvN.value, ...all.map(o => o.visible)]; u.uEvN.value = 0; for (const o of all) o.visible = false; } else if (this.was) { u.uEvN.value = this.was[0]; all.forEach((o, i) => (o.visible = this.was[i + 1])); this.was = null; } }

  /* ---------- the title ---------- */
  /** Gather the words of a heading out of the wind. Returns false if this machine should just show the words. sorry: called if that turns out only later. */
  write(el, sorry) { if (!this.grains || !el.getBoundingClientRect().width) return false; this.title = { el, key: '', out: false, sorry }; this.place(); this.stage.touch(60); return true; }
  rise() { const G = this.grains, u = G.u; G.mode = 'title'; G.t = 0; G.left = 0; u.uT.value = 0; u.uWind.value.set(1, -1, 0, 0); u.uFade.value = 0; u.uPos.value = G.state[0].textures[0]; u.uVel.value = G.state[0].textures[1]; u.uGo.value.set(0, 0, 0); G.points.visible = G.old.visible = false; G.letters.visible = G.dim.visible = true; }
  place() {
    const S = this.stage, G = this.grains, T = this.title, d = S.dpr || 1, W = S.W / d, H = S.H / d, b = T.el.getBoundingClientRect(), key = [W, H, b.left, b.top, b.width].map(Math.round).join(); if (!b.width || key === T.key) return; T.key = key; T.read = readHeading(T.el, d, W, H, G.side, G.goal.image.data);
  }
  /** Read on, a few milliseconds in every frame; and when the last grain knows its place, let them come. */
  read() {
    const S = this.stage, G = this.grains, T = this.title, d = S.dpr || 1, t = performance.now(); let k; S.dirty = true; do k = T.read.next(); while (!k.done && performance.now() - t < 5); if (!k.done) return; const r = k.value; T.read = null;
    if (!r) { if (G.mode !== 'title') { this.title = null; T.sorry?.(); } return; } G.goal.needsUpdate = true; G.u.uText.value.set(r.x, r.y, r.w, r.h); G.u.uRes.value.set(S.W, S.H); this.dot = Math.sqrt(r.area * d * d / (G.side * G.side)) * 2.3; if (G.mode !== 'title') this.rise();
  }
  holdTitle() {
    const S = this.stage, G = this.grains, T = this.title, u = G.u; if (!T) { G.end(); return; } if (!T.out && (S.tick & 15) === 0) this.place();
    const e = S.eye, f = T.out ? 1 - ss(0, .9, G.t - T.out) : ss(0, .38, G.t); u.uFade.value = f; u.uSize.value = Math.max(1.5, this.dot * (S.lens.h || S.H) / S.H); S.focusAt = lerp(S.dist, S.dist * .62, f); const z = S.focusAt; u.uDepth.value = (e.far + e.near - 2 * e.near * e.far / z) / (e.far - e.near);
    if (T.out && G.t - T.out > 1.9) { G.end(); this.title = null; S.focusAt = 0; }
  }
  /** Somebody wants to play: let go. */
  scatter() { const T = this.title; if (!T || T.out) return; if (this.grains.mode !== 'title') { this.title = null; return; } T.out = Math.max(this.grains.t, 1e-3); this.grains.u.uWind.value.y = T.out; this.stage.touch(2000); }
  /** A hand passes over the letters (window pixels). */
  stir(x, y) { const T = this.title; if (!T) return; const S = this.stage, d = S.dpr || 1, H = S.H / d, W = S.W / d, a = (x - W / 2) / H, b = (H / 2 - y) / H, m = this.grains.u.uMouse.value; m.z = clamp((a - m.x) * 12, -1, 1); m.w = clamp((b - m.y) * 12, -1, 1); m.x = a; m.y = b; }
}
