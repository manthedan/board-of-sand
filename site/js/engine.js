// Camera, painting and play. The camera never flies free: it runs on rails
// between framed boards, so zooming can go on for ever without getting lost
// and without running out of floating point.

import { B, M, mul, inv, apply, scaleOf, lerp, clamp, ss, easeOut, easeInOut, palette, fade, mix, Rng, hash, sheet } from './lib.js';
import { medal } from './signs.js';
import { dish } from './lamps.js';

const THUMB = 210;          // device px; boards smaller than this are drawn from a cached picture
const slotMatrix = k => k.m || [k.s / B, 0, 0, k.s / B, k.x, k.y];
const LOST = { id: '?', x: 400, y: 400, s: 200, tint: M.slate, label: 'a cell that is gone' };
const childAlpha = r => .58 * ss(.03, .1, r) + .42 * ss(.2, .55, r);
const faceAlpha = r => 1 - ss(.36, .74, r);
/** From x to 1, setting out at slope m (less than nought: it runs on a little before it turns) and coming to rest. */
const glide = (x, m) => p => x * (2 * p ** 3 - 3 * p * p + 1) + m * (p ** 3 - 2 * p * p + p) + 3 * p * p - 2 * p ** 3;
/** A long way at an even pace: gathering speed over the first third, coming to rest over the last quarter. */
const sweep = p => (p < .32 ? p * p / .64 : p < .74 ? p - .16 : .71 - (1 - p) ** 2 / .52) / .71;

const EMPTY = { keys: {}, fingers: [] };      // nobody holds anything
export class Engine {
  constructor(canvas, world, hooks = {}) {
    this.canvas = canvas; this.world = world; this.hooks = hooks; this.now = 0; this.until = 0;
    this.g = this.context(canvas);
    this.frame = { cx: 500, cy: 500, size: 800 };
    this.cam = { place: null, slot: null, t: 0, goal: 0 };
    this.flight = null; this.lock = false; this.awake = new Set(); this.thumbs = new Map();
    this.tick = 0; this.visible = [];
    this.hover = null; this.cursor = null; this.choosing = false; this.hint = null; this.grains = null; this.hands = { core: null, keys: {}, fingers: [] };      // hands: what a player holds down, for boards that feel it (press)
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.waits = []; this.soon = [];
    const loop = t => { this.step(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  context(canvas) { return canvas.getContext('2d', { alpha: false }); }

  /* ---------- places: a board plus the way you came in ---------- */
  up(p) {
    if (!p.up) { const { core, slot } = this.world.parent(p.core); p.up = { core, up: null }; p.slot = slot; }
    return p.up;
  }
  down(p, slot) { return { core: this.world.child(p.core, slot), up: p, slot }; }
  get focus() { const c = this.cam; return c.slot && c.t > .5 ? this.target() : c.place; }
  target() {
    const c = this.cam;
    if (!c.child || c.child.up !== c.place || c.child.slot !== c.slot) c.child = this.down(c.place, c.slot);
    return c.child;
  }
  get settled() { return !this.cam.slot && !this.flight; }

  goTo(addr) {
    this.trip = (this.trip || 0) + 1; this.lock = this.brisk = false; this.soon = []; this.tide = this.braced = null; this.flight?.done();      // whatever was under way ends here, and must not go on in the new place
    this.cam = { place: this.world.place?.(addr) || { core: this.world.core(addr), up: null }, slot: null, t: 0, goal: 0 };
    this.flight = null; this.arrive();
  }

  /* ---------- where every cell of a board is right now ---------- */
  layout(core, tint = M.lapis) {
    const v = core.v, now = this.now, game = core.game;
    const live = game.live && game.live(core.s, v, now);
    if (live) this.touch(60);
    if (!v.map || v.map.pass !== v.pass || v.ver !== core.ver || v.tint !== tint || live || v.wasLive) {
      const list = game.slots(core.s, palette(tint), v, now), old = v.map, fresh = v.ver !== core.ver;
      const map = new Map(), D = game.tween ?? 190; map.pass = v.pass;
      for (const k of list) {
        const m = slotMatrix(k), o = old && old.get(k.id);
        let e = { k, m, from: null, t0: 0, a: 1 };
        if (o && !game.noTween && fresh && o.m.some((x, i) => Math.abs(x - m[i]) > .001)) {
          e.from = this.cur(o); e.t0 = now;
        } else if (o && o.from) { e.from = o.from; e.t0 = o.t0; e.pop = o.pop; }
        else if (!o && old && fresh && !game.noTween && k.enter !== 'none') {
          const q = k.from ? slotMatrix({ ...k, ...k.from }) : mul(m, [.3, 0, 0, .3, 350, 350]);
          e.from = q; e.t0 = now; e.pop = !k.from;
        }
        map.set(k.id, e);
      }
      if (fresh && old && !game.noTween) {
        v.ghosts = (v.ghosts || []).filter(h => now - h.t0 < D);
        for (const [id, o] of old) {
          if (map.has(id)) continue;
          const to = v.exitTo && v.exitTo[id];
          v.ghosts.push({ k: o.k, from: this.cur(o), m: to ? slotMatrix({ ...o.k, ...to }) : o.m, t0: now, a: 1, ghost: true, glide: !!to });
        }
        v.exitTo = null;
      }
      if (fresh && old) this.touch(D + 60);
      v.map = map; v.ver = core.ver; v.tint = tint; v.wasLive = live; v.D = D;
    }
    return v.map;
  }
  cur(e, D = 190) {
    if (!e.from) return e.m;
    const p = this.reduced ? 1 : clamp((this.now - e.t0) / D);
    if (p >= 1) { e.from = null; return e.m; }
    const q = easeOut(p);
    return e.m.map((x, i) => lerp(e.from[i], x, q));
  }
  cellM(core, slot) {
    const e = this.layout(core, core.v.tint).get(slot);
    return e ? this.cur(e, core.v.D) : slotMatrix(LOST);
  }
  cellOf(core, slot) { const e = this.layout(core, core.v.tint).get(slot); return e ? e.k : LOST; }

  /* ---------- the rail between a board and the board in one of its cells ---------- */
  frameM() { const { cx, cy, size } = this.frame, k = size / B; return [k, 0, 0, k, cx - size / 2, cy - size / 2]; }
  railM(place, slot, t) {
    const F = this.frameM();
    if (!slot || t <= 0) return F;
    const S = this.cellM(place.core, slot), T0 = mul(F, S);
    const s0 = scaleOf(T0), s1 = scaleOf(F), q = s1 / s0, s = s0 * q ** t;
    const c0 = apply(T0, 500, 500), c1 = apply(F, 500, 500);
    const w = Math.abs(q - 1) < 1e-4 ? t : (s / s0 - 1) / (q - 1);
    const U = [0, 1, 2, 3].map(i => lerp(T0[i] / s0, F[i] / s1, t));
    const d = Math.sqrt(Math.abs(U[0] * U[3] - U[1] * U[2])) || 1;
    const L = U.map(x => x / d * s);
    const cx = lerp(c0[0], c1[0], w), cy = lerp(c0[1], c1[1], w);
    const T = [...L, cx - (L[0] + L[2]) * 500, cy - (L[1] + L[3]) * 500];
    return mul(T, inv(S));
  }
  legLength(place, slot) { return Math.max(.3, -Math.log(scaleOf(this.cellM(place.core, slot)))); }

  /* ---------- travel ---------- */
  /** legs: [{place, slot, a, b}] with a, b in 0..1 along each rail */
  fly(legs, dur) {
    if (!legs.length) return Promise.resolve();
    let L = 0;
    for (const l of legs) { l.at = L; l.len = Math.abs(l.b - l.a) * this.legLength(l.place, l.slot); L += l.len; }
    dur ??= clamp((380 + 210 * L) * Math.max(...legs.map(l => l.place.core.game.unhurried?.(l.place.core.s) || 1)), 480, 5200);
    if (this.reduced) dur = 1;
    const o = this.flight, a = legs[0], was = o && !o.aleph && o.leg.place === a.place && o.leg.slot === a.slot && L ? this.speed(o) * o.L * (o.leg.b > o.leg.a === a.b > a.a ? 1 : -1) : 0;      // on the same rail already: the speed it has is kept, not dropped
    this.hooks.travel?.(a.b > a.a ? 1 : -1, dur, L); o?.done();
    return new Promise(done => { this.flight = { legs, L, dur, t0: this.now, done, leg: a, ease: was ? glide(0, clamp(was * dur / L, -3, 3)) : easeInOut }; this.touch(dur + 50); });
  }
  /** How fast it goes: parts of the whole way, per millisecond. */
  speed(f) { const p = clamp((this.now - f.t0) / f.dur, .01, .99); return (f.ease(p + .01) - f.ease(p - .01)) / .02 / f.dur; }

  /* ---------- a hand that is ahead of the camera ---------- */
  /** Someone cannot wait: what is left of the way takes less than half its time. Not at once, for a second tap often comes of its own accord. */
  hurry() {
    if (this.lock) { if (this.brisk || this.now - this.lockedAt < 900) return; this.brisk = true; for (const w of this.waits) w.at = this.now + (w.at - this.now) * .4; }
    const f = this.flight; if (f && !f.aleph) f.hurry ??= Math.max(this.now, f.t0 + 250);
  }
  /** Out by one from wherever the camera is: on its way in it turns round, on its way out it goes one further. */
  out() {
    const f = this.flight, c = this.cam; if (this.lock || f?.aleph) return; if (!f) return this.climb();
    const l = f.leg, legs = [{ place: l.place, slot: l.slot, a: c.slot === l.slot && c.place === l.place ? c.t : l.a, b: 0 }];
    if (l.b > l.a) return this.fly(legs, clamp((380 + 210 * legs[0].a * this.legLength(l.place, l.slot)) * .6, 220, 500));
    let p = l.place; for (const k of f.legs.slice(f.legs.indexOf(l) + 1)) { if (k.b > k.a) break; legs.push(k); p = k.place; }
    const u = this.up(p); legs.push({ place: u, slot: p.slot, a: 1, b: 0 }); return this.fly(legs);
  }
  /** A hand takes hold of the camera in flight; dir: which way it pulls (the way it goes already needs no hand), 0 for simply holding it. */
  grasp(dir) {
    const f = this.flight; if (!f || f.aleph || this.lock || !this.cam.slot) return false; const way = f.leg.b > f.leg.a ? 1 : -1; if (way === dir) return false;
    this.flight = null; f.done(); Object.assign(this.cam, { goal: this.cam.t, dir: dir || way, last: this.now, held: true }); this.touch(500); return true;
  }
  /** Where the camera will come to rest: the board, whether that is inwards, and whether nothing else lies between. */
  get bound() {
    const c = this.cam, f = this.flight, l = f ? f.legs[f.legs.length - 1] : c.slot && { place: c.place, slot: c.slot, b: c.dir > 0 ? (c.goal > .16 ? 1 : 0) : c.goal < .84 ? 0 : 1 };
    return l ? { core: l.b ? this.world.child(l.place.core, l.slot) : l.place.core, inward: !!l.b, next: !f || f.leg === l } : { core: c.place.core };
  }
  /** What someone means who presses (x, y) while the camera moves: a cell of the board it is going to, or (at) a point of that board. Not the cell you are coming out of: that one still fills the view. */
  meant(x, y) {
    const c = this.cam, b = this.bound; if (!b.next || !c.slot) return null;
    if (!b.inward) { const slot = this.slotAt(x, y); return slot && slot !== c.slot ? { slot } : null; }
    const S = this.cellM(c.place.core, c.slot), F = this.frameM(), p = apply(inv(S), ...this.toBoard(x, y)); if (scaleOf(mul(this.railM(c.place, c.slot, c.t), S)) < scaleOf(F) * .6 || p.some(k => k < 0 || k > B)) return null;
    return { at: p };
  }
  /** Do this on that board as soon as it can be done: when the camera is there, and the other side has made its move. Two such things are kept, and not for long. */
  later(core, f) { this.soon.push({ core, f, t: this.now }); if (this.soon.length > 2) this.soon.shift(); }
  tidy() { const here = []; for (let p = this.cam.place; p; p = p.up) here.push(p.core); if (this.cam.child) here.push(this.cam.child.core); this.world.prune(here); }
  leave() {     // finish or undo a half-made move along the current rail
    const c = this.cam;
    return c.slot && c.t > 0 ? [{ place: c.place, slot: c.slot, a: c.t, b: 0 }] : [];
  }
  climb(n = 1, dur) {
    const legs = this.leave();
    let p = this.cam.place;
    for (let i = 0; i < n; i++) { const u = this.up(p); legs.push({ place: u, slot: p.slot, a: 1, b: 0 }); p = u; }
    return this.fly(legs, dur);
  }
  dive(slot, dur) {
    const c = this.cam;
    if (!this.world.has(c.place.core, slot)) return Promise.resolve(false);      // on its way out of sight, on a cube still turning
    const legs = c.slot === slot ? [] : this.leave();
    legs.push({ place: c.place, slot, a: c.slot === slot ? c.t : 0, b: 1 });
    return this.fly(legs, dur);
  }
  /** Fly to any address: out to the nearest shared board, then in. */
  travel(addr) {
    const legs = this.leave();
    let p = this.cam.place;
    const far = 60 + Math.abs(parseInt(addr) - parseInt(p.core.addr)) + addr.split('-').length + p.core.addr.split('-').length;
    const chain = a => { const out = [a]; for (let i = 0; i < far; i++) { const j = a.lastIndexOf('-'); a = j < 0 ? String(+a + 1) : a.slice(0, j); out.push(a); } return out; };
    const want = chain(addr);
    let guard = 0;
    while (!want.includes(p.core.addr) && guard++ < far) { const u = this.up(p); legs.push({ place: u, slot: p.slot, a: 1, b: 0 }); p = u; }
    const down = want.slice(0, want.indexOf(p.core.addr)).reverse();
    for (const a of down) {
      const c = this.world.core(a), { slot } = this.world.parent(c);
      legs.push({ place: p, slot, a: 0, b: 1 });
      p = { core: c, up: p, slot };
    }
    if (legs.length > 24) legs.splice(12, legs.length - 24);      // a very long way: the middle, at full speed, would only flicker, so it is left out
    return this.fly(legs);
  }

  /** Zoom by hand: z > 0 goes in, at screen point (x, y). */
  scrub(z, x, y) {
    if (this.lock || this.flight) return;
    const c = this.cam;
    if (!c.slot) {
      if (z > 0) {
        const id = this.slotNear(x, y); if (!id || !this.world.has(c.place.core, id)) return;
        c.slot = id; c.t = c.goal = 0;
      } else { const p = c.place, u = this.up(p); this.cam = { place: u, slot: p.slot, t: 1, goal: 1, child: p }; }
      return this.scrub(z, x, y);
    }
    if (z > 0 && c.t < .12 && c.goal < .2) { const id = this.slotNear(x, y); if (id && id !== c.slot && this.world.has(c.place.core, id)) c.slot = id; }
    c.goal = clamp(c.goal + z / this.legLength(c.place, c.slot)); c.dir = Math.sign(z); c.last = this.now; c.held = true;
    this.touch(500);
  }
  release() { if (this.cam.slot) { this.cam.held = false; this.cam.last = -1e9; this.touch(900); } }

  arrive() {
    const p = this.cam.place;
    this.hover = null; this.cursor = null; this.hint = null; this.setChoosing(false);
    this.wake(p.core); this.world.well?.arrive(this, p);
    this.hooks.arrive?.(p); this.touch(300);
  }
  setChoosing(on) { if (this.choosing !== on) { this.choosing = on; this.touch(100); this.hooks.choosing?.(on); } }

  /* ---------- play ---------- */
  ctx(core, quiet) {
    return {
      rng: this.world.rng(core),
      v: core.v, now: this.now, level: core.level, hands: this.hands.core === core ? this.hands : EMPTY,
      sound: quiet ? () => {} : (name, o) => this.hooks.sound?.(name, core.level, o),
      say: quiet ? () => {} : t => this.hooks.say?.(t),
    };
  }
  busy(core) { return !!(core.game.pending && core.game.pending(core.s)); }
  play(action, core = this.cam.place.core) {
    if (this.lock || !this.settled) return false; const well = this.world.well?.of(core) && this.world.well, does = well?.play(this, core, action); if (does !== undefined && well) return does;      // the well has its own manners (descent.js)
    if (core.over) {
      if (core.over === 'won' || this.now - (core.overAt || 0) < 600) return false;
      const w = action.type === 'tap' && this.wound(core); if (w && (action.slot === w || this.beside(core, w, action.x, action.y))) { this.dive(w); return true; }      // the piece that beat you is the way back in
      if (core.game.undo?.(action) && core.game.act(core.s, action, this.ctx(core))) {   // some puzzles let you take back the losing move
        core.over = core.game.status(core.s); if (!core.over) well?.back(core, false); this.changed(core); return true;
      }
      if ((action.type === 'tap' || action.key === 'space' || action.key === 'enter')) { this.redeal(); return true; }
      return false;
    }
    if (this.busy(core)) return false; if (this.world.falls) { const slot = this.world.meant(core, action); if (slot) this.dive(slot); return !!slot; }      // in there nothing is played but the falling (mirror.js)
    this.hint = null; const out = core.game.leave?.(core.s, action, core.v); if (out) return this.outward(out, action);
    if (!core.game.act(core.s, action, this.ctx(core))) return false;
    core.v.run = true; core.v.hand = action.slot;
    this.changed(core);
    return true;
  }
  /** Some boards go on outside: a step out through a gate takes the camera along, and the board around makes the same step if whoever walks there is in this cell. */
  outward(dir, { type }) {
    const p = this.cam.place, u = this.up(p).core;
    this.climb().then(() => { if (this.settled && this.cam.place.core === u) this.play({ type: type === 'key' ? type : 'swipe', key: dir, dir, slot: p.slot, through: p.slot, held: type === 'drag' }); }); return true;
  }
  /** And inside: the cell that a hand which does not let go of its step is pressing into, if a board of the same game lies in it. */
  inward(action) { const core = this.cam.place.core, to = this.settled && !this.lock && !core.over && core.game.into?.(core.s, action, core.v, this.now); return to && this.world.child(core, to).game === core.game ? to : null; }
  changed(core, quiet) {
    core.ver++; core.n++; core.touched = true; this.world.stamp(core);
    const well = this.world.well?.of(core) && this.world.well, over = core.game.status(core.s), st = well ? well.judge(core, over) : over;
    if (st && !core.over) {
      core.over = st; core.overAt = this.now; core.v.run = false; core.owed = st === 'won'; if (core.owed) this.hooks.won?.(core, quiet); if (well) core.owed ? well.won(core) : well.lost(core, this);
      if (!quiet) st === 'won' ? this.cascade() : (this.hooks.sound?.('lose', core.level), this.hooks.lost?.(core, st));
    }
    this.wake(core); this.touch(500); this.hooks.change?.(core);
  }
  wake(core) {
    if (core.over || !core.game.pending) return;
    const ms = core.game.pending(core.s);
    if (ms) { core.due = this.now + ms; this.awake.add(core); this.touch(ms + 100); }
  }
  redeal() {
    const core = this.cam.place.core;
    if (this.lock || !this.settled || this.world.well && !this.world.well.mayDeal(this, core)) return;
    this.crumble(); this.world.redeal(core); if (this.world.falls) this.cam.place = this.world.place(core.addr); this.hooks.sound?.('sand', core.level);
    this.hint = null; this.setChoosing(false); this.wake(core); this.hooks.change?.(core); this.hooks.say?.(''); this.touch(1500);
  }
  /** The cell a lost board can be brought back through. */
  wound(core) { return core.over && core.over !== 'won' && core.game.wound ? this.door(core, 'wound') : null; }
  /** Did a finger mean this cell and just miss it? (Board units.) A tap anywhere else deals again, and then there is no way back. */
  beside(core, slot, x, y) { const m = this.cellM(core, slot); if (!m || x == null) return false; const [cx, cy] = apply(m, 500, 500); return Math.max(Math.abs(x - cx), Math.abs(y - cy)) < Math.max(45, scaleOf(m) * 700); }
  /** Can this board only be helped from inside now? Then the cell to go into. */
  shut(core) { return core.over || !core.game.shut ? null : this.door(core, 'shut'); }
  /** The cell a game names as the way in, unless nothing can be won there: it holds this very board, or one already won. Then the nearest other cell that does as well. */
  door(core, why) {
    const k = core.door; if (k?.ver === core.ver && k.why === why && k.over === core.over) return k.at; const w = this.world, g = core.game; let at = g[why](core.s) || null; const open = id => !w.loopAt(core, id) && w.child(core, id).over !== 'won';
    if (at && !open(at)) {
      const mid = id => { const m = this.cellM(core, id); return m ? apply(m, 500, 500) : [500, 500]; }, [x, y] = mid(at), far = id => { const [a, b] = mid(id); return Math.hypot(a - x, b - y); }, all = [...this.layout(core, core.v.tint).values()].filter(e => !e.k.hide && e.k.id !== at).map(e => [far(e.k.id), e.k.id]);
      const helps = id => { if (why === 'wound') return true; const s = JSON.parse(JSON.stringify(core.s)); return w.give(core, id, { rng: w.rng(core), v: {}, now: 0, level: core.level, sound() {}, say() {} }, s) !== null && (g.status(s) === 'won' || !g.shut(s)); };
      at = all.sort((a, b) => a[0] - b[0]).map(c => c[1]).find(id => open(id) && helps(id)) || at;
    }
    return (core.door = { ver: core.ver, why, over: core.over, at }).at;
  }
  /** Which of the boards around a place would fall with it, if it were won now? The next one out first. */
  fuse(p = this.cam.place) {
    const out = [];
    for (let q = p, i = 0; i < 60; i++) { const u = this.up(q); if (u.core !== q.core) { if (u.core === p.core || out.includes(u.core) || !this.world.loaded(u.core, q.slot)) break; out.push(u.core); } q = u; }
    return out;
  }
  askHint() {
    const core = this.cam.place.core;
    if (!this.settled || core.over === 'won' || this.busy(core)) return null; const into = this.wound(core) || this.shut(core); if (into) { this.hint = null; return { slot: into, enter: true }; }
    if (core.over || this.world.well && !this.world.well.hint(core)) return null; const a = core.game.auto(core.s, this.ctx(core, true).rng); if (a) this.world.well?.pay(core);
    this.hint = a ? { a, t0: this.now } : null; this.touch(2600);
    return a;
  }

  wait(ms) { if (this.brisk) ms *= .4; return new Promise(done => { this.waits.push({ at: this.now + (this.reduced ? Math.min(ms, 250) : ms), done }); this.touch(ms + 50); }); }

  /** Work that can wait, a few milliseconds of it in every frame. A step that says true has done enough for this one. */
  async aside(work) {
    const trip = this.trip;
    for (;;) { const t = performance.now(); let r; do r = work.next(); while (!r.done && !r.value && performance.now() - t < 5); if (r.done) return r.value; await new Promise(done => this.waits.push({ at: this.now + 1, done })); if (trip !== this.trip) return void work.return(); }
  }

  // moments of a win, for whoever paints them
  crown(core, k) { core.v.wonAt = this.now; core.v.wonK = k; }
  /** Three boards or more have fallen, and here it ends. */
  feast() {}
  carry(core, slot, k) {}
  locked(core, slot, k) {}
  risen(core, slot) {}       // a lost board comes back to life

  /** A win climbs out and becomes a move on the board around it, for as long as that keeps winning. after: a promise to wait for first. */
  async cascade(after) {
    const trip = this.trip, away = () => trip !== this.trip;      // gone elsewhere: the rest is still owed, and is made when you come back
    this.lock = true; this.brisk = false; this.lockedAt = this.now; this.soon = []; await after; if (away()) return;
    let p = this.cam.place, k = 0, fell = 0, glad = false, end = false; const well = this.world.well;
    try {
      for (;;) {
        this.crown(p.core, k); this.touch(1400);
        this.hooks.sound?.('win', p.core.level, { k });
        if (well?.full(p.core)) { k = fell = await this.flood(p); if (away()) return; end = true; break; }
        const u = this.up(p), slot = p.slot, how = well?.next(p.core, u.core), run = how === 'pass' && k ? 300 : k ? Math.max(260, 640 - 95 * k) : 860;
        if (how === 'stay') {      // in the well a win stays where it is if there is nothing above it to help; and from there you go on down. With the tablet in your hand you come out on the board that has to be won next
          p.core.owed = false; await this.wait(run); if (away()) return; if (well.carries(p.core)) { await this.climb(); if (away()) return; break; } const low = well.lowest(p.core); if (low !== p.core) { await this.travel(low.addr); if (away()) return; } this.hooks.change?.(this.cam.place.core); break;
        }
        await this.wait(run * .45); if (away()) return; this.carry(u.core, slot, k); await this.wait(run * .55); if (away()) return;     // the gold runs; the slab works loose; we leave while it still runs
        await this.climb(1, Math.max(640, 1160 - 115 * k) * (this.brisk ? .5 : 1)); if (away()) return;
        k++;
        if (u.core === p.core || how === 'pass') { p.core.owed = false; p = u; continue; }       // a board inside itself: keep going out. And so does the tablet, through a board that is won
        if (how === 'home') {
          p.core.owed = false; const m = this.cellM(u.core, slot), said = well.deliver(slot); u.core.v.flash = { slot, m, t0: this.now }; this.locked(u.core, slot, k); glad = true; this.hooks.sound?.('tablet', u.core.level, { k }); this.hooks.say?.(said, false, 9000, u.core); this.hooks.home?.(well.home); this.changed(u.core, true);
          if (!u.core.owed) break; if (well.full(u.core)) this.brace(u); await this.wait(3600); if (away()) return; p = u; continue;
        }
        fell++; p.core.owed = false;                              // paid in the same breath as the move is made: no save can fall between the two
        const m = this.cellM(u.core, slot), was = u.core.over, shut = this.shut(u.core), cell = this.cellOf(u.core, slot).label; let msg = this.world.give(u.core, slot, this.ctx(u.core)); if (msg === null) break; if (was) { u.core.over = null; well?.back(u.core, true); this.risen(u.core, slot); this.hooks.back?.(u.core, cell, p.core); }
        u.core.v.flash = { slot, m, t0: this.now }; this.locked(u.core, slot, k);
        this.changed(u.core, true); if (shut && !u.core.over && !this.shut(u.core)) { msg += ' Now it can be finished.'; this.hooks.key?.(u.core, cell, p.core); this.hooks.sound?.('open', u.core.level); }      // the board that could only be helped from inside has been
        this.hooks.sound?.(was ? 'risen' : 'boon', u.core.level, { k }); this.hooks.say?.(msg);
        if (u.core.over !== 'won') { if (u.core.over) this.hooks.lost?.(u.core, u.core.over); break; }
        await this.wait(Math.max(230, 470 - 55 * k)); if (away()) return;
        p = u;
      }
    } finally { if (!away()) { this.lock = this.brisk = false; if (fell > 2 || glad) this.feast(this.cam.place.core, k); this.hooks.settled?.(this.cam.place, glad && !end ? 0 : fell); if (end) this.hooks.full?.(); } }
  }
  /** Every tablet is home, and the well is won. That win is as strong as all that went into it: it rises without resting through one board for each tablet, and each of them is won as you come by. */
  async flood(p) {
    const trip = this.trip, n = this.world.well.size, { all, done } = this.braced?.trip === trip ? this.braced : this.brace(p); this.braced = null;
    this.hooks.rise?.(); this.hooks.say?.('The whole well is one win now, and it rises.', true); const t0 = this.now;
    await done; if (trip !== this.trip) return 0; await this.wait(Math.max(0, 2600 - this.now + t0)); if (trip !== this.trip) return 0; this.hooks.say?.('');
    const up = this.climb(n, 860 * n); if (this.flight) this.flight.ease = sweep; this.tide = { all, k: 0 }; await up; if (trip !== this.trip) return 0; this.swell(); this.tide = null;
    p.core.owed = false; this.world.stamp(p.core); this.hooks.change?.(this.cam.place.core); return n;
  }
  /** The boards on that way, and all that has to be known about them before it begins: made ready while everybody still looks at the well. */
  brace(p) {
    const all = []; return (this.braced = { trip: this.trip, all, done: this.aside(this.rehearse(all, p)) });
  }
  *rehearse(all, p) {
    for (let i = 0; i < this.world.well.size; i++) { const u = this.up(p); all.push({ core: u.core, slot: p.slot }); p = u; yield; }
    for (const x of all) if (x.core.over !== 'won') x.s = yield* this.world.well.fill(x.core); return p;
  }
  /** The boards you have come to on that way, up to here. */
  swell() {
    const { all, k } = this.tide, f = this.flight, i = f ? f.legs.indexOf(f.leg) : all.length; if (k < all.length && (k < i || k === i && this.cam.t < .72)) { this.tide.k++; this.pour(all[k], k + 1); if (!f || k + 1 < i) this.swell(); }
  }
  pour({ core, slot, s }, k = 0) {
    if (core.over !== 'won') { if (!s) return; core.s = s; core.over = null; core.v.run = false; this.changed(core, true); core.owed = false; } if (!k) return;
    const [x, y] = apply(this.cellM(core, slot), 500, 500); core.v.changedXY = [x / B - .5, .5 - y / B]; this.crown(core, Math.min(k, 3)); this.touch(1400); this.hooks.sound?.('win', core.level, { k });
  }
  /** The same without the show, for a win that was cut short in a place you have left since. */
  settle(core) {
    const well = this.world.well; if (well?.full(core)) { let q = { core }; for (let i = 0; i < well.size; i++) { q = this.world.parent(q.core); this.pour({ core: q.core, s: q.core.over === 'won' ? null : well.filled(q.core) }); } core.owed = false; this.world.stamp(core); return; }
    for (let won = true; won;) {
      const { core: u, slot } = this.world.parent(core), how = this.world.well?.next(core, u); if (how && how !== 'stay') return; core.owed = false; if (how) return; const was = u.over; if (this.world.give(u, slot, this.ctx(u, true)) === null) return; if (was) { u.over = null; this.world.well?.back(u, true); }
      this.changed(u, true); won = u.over === 'won'; core = u;
    }
  }

  /* ---------- sand ---------- */
  crumble() {
    if (this.reduced) return;
    const n = 84, { cx, cy, size } = this.frame, c = sheet(n, n), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(this.canvas, cx - size / 2, cy - size / 2, size, size, 0, 0, n, n);
    const d = x.getImageData(0, 0, n, n).data, rng = new Rng(this.now | 0), out = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 4;
      out.push([i / n, j / n, `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`, (1 - j / n) * .5 + rng.f() * .32, (rng.f() - .5) * .1]);
    }
    this.grains = { out, t0: this.now, n };
  }
  drawGrains(g) {
    const G = this.grains; if (!G) return;
    const t = (this.now - G.t0) / 1000;
    if (t > 1.5) { this.grains = null; return; }
    this.touch(60);
    const { cx, cy, size } = this.frame, x0 = cx - size / 2, y0 = cy - size / 2, w = size / G.n;
    g.setTransform(1, 0, 0, 1, 0, 0); g.save();
    g.beginPath(); g.rect(x0, y0, size, size); g.clip();
    for (const [x, y, c, delay, dx] of G.out) {
      const q = Math.max(0, t - delay), yy = y + q * q * 2.6;
      if (yy > 1) continue;
      const k = q > 0 ? .72 : 1.06;
      g.fillStyle = c; g.fillRect(x0 + (x + dx * q) * size, y0 + yy * size, w * k, w * k);
    }
    g.restore();
  }

  /* ---------- pointing ---------- */
  toScreen(x, y) { return apply(this.frameM(), x, y); }      // of the board at rest
  toBoard(x, y) { return apply(inv(this.railM(this.cam.place, this.cam.slot, this.cam.t)), x, y); }
  slotAt(x, y) {
    const [bx, by] = this.toBoard(x, y), core = this.cam.place.core;
    const list = [...this.layout(core, core.v.tint).values()];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].k.hide) continue;
      const [u, v] = apply(inv(this.cur(list[i], core.v.D)), bx, by);
      if (u >= 0 && v >= 0 && u <= B && v <= B) return list[i].k.id;
    }
    return null;
  }
  slotNear(x, y) {
    const hit = this.slotAt(x, y); if (hit) return hit;
    const [bx, by] = this.toBoard(x, y), core = this.cam.place.core;
    let best = null, d = 1e12;
    for (const e of this.layout(core, core.v.tint).values()) {
      if (e.k.hide) continue;
      const [cx, cy] = apply(this.cur(e, core.v.D), 500, 500), q = (cx - bx) ** 2 + (cy - by) ** 2;
      if (q < d) { d = q; best = e.k.id; }
    }
    return best;
  }
  /** The cell nearest to a point beside all cells, if its edge is no more than reach (device px) away. keep: the one that is lit, which does not let go for a hair's breadth. */
  slotBy(x, y, reach, keep) {
    const [bx, by] = this.toBoard(x, y), core = this.cam.place.core, k = scaleOf(this.frameM()); let best = null, d = reach;
    for (const e of this.layout(core, core.v.tint).values()) {
      if (e.k.hide) continue; const m = this.cur(e, core.v.D), [u, v] = apply(inv(m), bx, by), q = Math.hypot(Math.max(0, -u, u - B), Math.max(0, -v, v - B)) * scaleOf(m) * k - (e.k.id === keep ? reach / 2 : 0);
      if (q <= d) { d = q; best = e.k.id; }
    }
    return best;
  }
  slotToward(id, dir) {   // for the keyboard cursor
    const core = this.cam.place.core, map = this.layout(core, core.v.tint);
    const all = [...map.values()].filter(e => !e.k.hide).map(e => ({ id: e.k.id, p: apply(this.cur(e, core.v.D), 500, 500) }));
    const me = all.find(k => k.id === id);
    if (!me) return all.sort((a, b) => Math.hypot(a.p[0] - 500, a.p[1] - 500) - Math.hypot(b.p[0] - 500, b.p[1] - 500))[0]?.id;
    const own = core.game.toward?.(core.s, id, dir); if (own && map.has(own)) return own;      // a board whose cells lie aslant knows better
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    let best = id, score = 1e12;
    for (const k of all) {
      const x = k.p[0] - me.p[0], y = k.p[1] - me.p[1], along = x * dx + y * dy, off = Math.abs(x * dy - y * dx);
      if (along > 8 && along + off * 2.2 < score) { score = along + off * 2.2; best = k.id; }
    }
    return best;
  }

  /* ---------- time ---------- */
  /** How far to move along the rail this frame. The Aleph has its own time. */
  pace(d) { return d; }
  touch(ms = 16) { this.until = Math.max(this.until, performance.now() + ms); this.dirty = true; }
  step(t) {
    const dt = Math.min(50, t - this.now || 16);
    this.now = t;
    if (this.waits.length) { const due = this.waits.filter(w => t >= w.at); if (due.length) { this.waits = this.waits.filter(w => t < w.at); due.forEach(w => w.done()); } }
    const f = this.flight;
    if (f) {
      if (t >= f.hurry) {      // the same speed, a nearer end
        const x = f.ease(clamp((t - f.t0) / f.dur)), rest = Math.max(120, (f.dur - t + f.t0) * .4); if (rest < f.dur - t + f.t0) { Object.assign(f, { ease: glide(x, Math.min(this.speed(f) * rest, 3 * (1 - x))), t0: t, dur: rest }); this.hooks.travel?.(f.leg.b > f.leg.a ? 1 : -1, rest, (1 - x) * f.L); }
        f.hurry = Infinity;
      }
      const p = clamp((t - f.t0) / f.dur), x = f.ease(p) * f.L;
      let l = f.legs[0]; for (const k of f.legs) if (x >= k.at) l = k;
      const q = l.len ? Math.min(1, (x - l.at) / l.len) : 1; f.leg = l;
      this.cam = { place: l.place, slot: l.slot, t: clamp(lerp(l.a, l.b, q)), goal: 0, child: this.cam.child };
      if (p >= 1) {
        const e = f.legs[f.legs.length - 1], place = e.b === 1 ? this.target() : e.place;
        this.cam = { place, slot: null, t: 0, goal: 0 }; this.flight = null; this.arrive(); f.done();
      }
      this.touch(60);
    } else if (this.cam.slot) {
      const c = this.cam;
      if (t - (c.last || 0) > 200 && !(c.held && c.pinch)) { c.goal = c.dir > 0 ? (c.goal > .16 ? 1 : 0) : (c.goal < .84 ? 0 : 1); }
      const before = c.t; c.t += this.pace((c.goal - c.t) * (1 - Math.exp(-dt / 85)), dt);
      this.hooks.moving?.((c.t - before) * this.legLength(c.place, c.slot) / dt);
      if (Math.abs(c.t - c.goal) < .003 && (c.goal === 1 || c.goal === 0 && !(c.hold && c.held))) {      // a hold begins at nothing, and where the clock of the page goes in whole milliseconds it is still nothing a frame later
        this.cam = { place: c.goal ? this.target() : c.place, slot: null, t: 0, goal: 0 }; this.arrive();
      }
      this.touch(60);
    }
    if (this.tide) this.swell(); this.world.follow?.(this);
    for (const c of this.awake) {
      if (c !== this.cam.place.core) { this.awake.delete(c); continue; }   // the others wait until you come back
      if (c.due > t || !this.settled) continue;
      this.awake.delete(c);
      if (c.over || !this.busy(c)) continue;
      c.game.step(c.s, this.ctx(c)); this.changed(c);
    }
    if (this.soon.length && this.settled) { const all = this.soon; this.soon = []; for (const s of all) if (!this.lock && this.settled && s.core === this.cam.place.core && t - s.t < 1500) !s.core.over && this.busy(s.core) ? this.soon.push(s) : s.f(); }
    const core = this.cam.place && this.cam.place.core;
    if (core && core.game.tick && core.v.run && this.settled && !this.lock && !core.over && !document.hidden && !this.choosing && !this.hooks.away?.()) {      // while someone chooses a cell or reads the book, time stands still
      if (core.game.tick(core.s, dt, this.ctx(core))) this.changed(core);
      this.touch(60);
    }
    if (this.cam.place && (t < this.until || this.dirty)) { this.dirty = false; this.render(); }
    if (this.cam.place) this.live(t);
  }

  /** Boards you are not playing play themselves, now and then. */
  live(t) {
    if (this.reduced || document.hidden || t - (this.lastLive || 0) < 700 || !this.settled) return;
    this.lastLive = t;
    const pool = this.visible.filter(c => !c.touched && c.addr.includes('-') && c.game.ambient !== false && c !== this.cam.place.core && !this.world.well?.of(c));
    if (!pool.length) return;
    const c = pool[Math.floor(Math.random() * pool.length)], ctx = this.ctx(c, true);
    try {
      const a = c.game.auto(c.s, ctx.rng);
      if (a) c.game.act(c.s, a, ctx);
      for (let i = 0; i < 4 && !c.game.status(c.s) && this.busy(c); i++) { c.n++; c.game.step(c.s, this.ctx(c, true)); }
      if (c.game.status(c.s) || (!a && !this.busy(c))) { this.world.deal(c); c.v = { pass: c.v.pass }; }
    } catch (e) { c.touched = true; console.error(c.type, e); }
    c.n++; c.ver++; this.touch(260);
  }

  /* ---------- painting ---------- */
  resize(w, h) { this.canvas.width = w; this.canvas.height = h; this.touch(100); }

  covers(m) {
    const W = this.canvas.width, H = this.canvas.height, i = inv(m);
    return [[0, 0], [W, 0], [0, H], [W, H]].every(([x, y]) => { const [u, v] = apply(i, x, y); return u >= 0 && v >= 0 && u <= B && v <= B; });
  }

  render() {
    const g = this.g, c = this.cam;
    this.tick++; this.budget = 9; this.visible = [];
    this.world.frame = this.tick;
    let p = c.place, m = this.railM(p, c.slot, c.t);
    const way = this.way = [{ slot: c.slot, core: c.slot && this.target().core, t: c.slot ? c.t : 0, size: this.frame.size }];      // the way in, from the board you are leaving (0) outwards; a game reads its own step in v.way
    for (let i = 0; i < 7 && !this.covers(m); i++) { const u = this.up(p); m = mul(m, inv(this.cellM(u.core, p.slot))); way.push({ slot: p.slot, core: p.core, t: 1, size: this.frame.size }); p = u; }
    // the colour a board takes comes from the cell it sits in
    const up = this.up(p);
    const tint = this.cellOf(up.core, p.slot).tint || M.lapis;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = M.bitumen; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.paint(g, p.core, m, tint, 1, this.cellOf(up.core, p.slot).pass, way.length - 1);
    this.shade(g);
    const dim = this.world.dim ?? 1; if (dim < .997) { const { cx, cy, size } = this.frame, d = g.createRadialGradient(cx, cy, size * .1, cx, cy, size * .8); d.addColorStop(0, 'rgb(12 9 8 / .28)'); d.addColorStop(1, 'rgb(12 9 8 / .86)'); g.globalAlpha = Math.min(1, 2 * (1 - dim)); g.fillStyle = d; g.fillRect(0, 0, this.canvas.width, this.canvas.height); g.globalAlpha = 1; }      // no lamp burns (descent.js), or every lamp (mirror.js)
    this.drawGrains(g);
    if (this.tick % 120 === 0) { this.tidy(); this.sweep(); }
  }

  paint(g, core, m, tint, depth, pass, hop = -1) {
    const px = scaleOf(m) * B;
    if (px < 4 || depth > 9) return true;
    const W = this.canvas.width, H = this.canvas.height;
    if (g === this.g) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of [[0, 0], [B, 0], [0, B], [B, B]]) { const [u, v] = apply(m, x, y); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      if (x1 < 0 || y1 < 0 || x0 > W || y0 > H) return true;
    }
    core.seen = Math.max(core.seen, this.tick);
    if (pass !== undefined) core.v.pass = pass;
    if (px <= THUMB) {
      const t = this.thumb(core, tint); if (!t) return false;
      const a = clamp((this.now - t.born) / 260);
      if (a < 1) this.touch(60);
      g.setTransform(...m); fade(g, a, () => g.drawImage(t.c, 0, 0, B, B));
      return true;
    }
    this.vector(g, core, m, tint, depth, true, hop);
    return true;
  }

  /** A board that lies in more than one cell (a loop) is drawn as each of them holds it. Afterwards it is again as it is held where we are: this one by the board around it, and the one in the cell on the way. */
  held(core, pass, map, slot) { core.v.pass = pass; const kid = slot && core.kids.get(slot), k = kid && map.get(slot)?.k; if (k?.pass !== undefined) kid.v.pass = k.pass; }
  vector(g, core, m, tint, depth, kids, hop = -1) {
    const { game, s, v } = core, pal = palette(tint), W = this.canvas.width, H = this.canvas.height;
    const view = this.frame.size * 1.04, unit = scaleOf(m);
    const way = v.way = !kids ? null : hop >= 0 ? this.way[hop] : { slot: null, t: 0, size: this.frame.size };
    const map = this.layout(core, tint), pass = v.pass, well = core.over === 'won' && this.world.well;
    g.save();
    g.setTransform(...m); g.px = unit;
    if (kids) { g.beginPath(); g.rect(0, 0, B, B); g.clip(); }
    game.base(g, s, pal, v, this.now);
    const items = v.ghosts && v.ghosts.length ? [...v.ghosts.filter(h => this.now - h.t0 < v.D), ...map.values()] : map.values();
    for (const e of items) {
      if (e.k.hide) continue;
      const S = this.cur(e, v.D), mm = mul(m, S), u = scaleOf(mm), px = u * B, r = px / view;
      if (g === this.g) {
        const [cx, cy] = apply(mm, 500, 500), R = px * 1.1;
        if (cx + R < 0 || cy + R < 0 || cx - R > W || cy - R > H) continue;
      }
      const a0 = e.ghost ? 1 - clamp((this.now - e.t0) / v.D) * (e.glide ? 0 : .999) : e.pop && e.from ? clamp((this.now - e.t0) / v.D) : 1;
      const o = g.globalAlpha; g.globalAlpha = o * a0;
      g.setTransform(...mm); g.px = u;
      game.cell?.(g, s, e.k, pal, v, this.now);
      const gift = well && !e.ghost && well.gift(core, e.k.id), a = kids && !e.ghost && !e.k.solid && !(gift && r < .3) ? childAlpha(r) * (e.k.dim ? lerp(e.k.dim, 1, ss(.16, .4, r)) : 1) : 0;
      if (a > .01) {
        const child = way.slot === e.k.id && way.core || this.spend(() => this.world.child(core, e.k.id, r > .3 || this.budget > 0));
        if (child) {
          fade(g, a, () => this.paint(g, child, mm, e.k.tint, depth + 1, e.k.pass, way.slot === e.k.id ? hop - 1 : -1) || this.touch(60));
          if (r > .05 && r < .6 && !e.ghost) this.visible.push(child);
          g.setTransform(...mm); g.px = u;
          if (r < .5 && this.world.loopAt(core, e.k.id)) this.loopMark(g, pal);
          if (child.over === 'won' && r < .6) this.gild(g, 40, faceAlpha(r));
        } else this.touch(60);
      }
      const f = kids ? faceAlpha(r) : 1;
      if (f > .01) { g.setTransform(...mm); g.px = u; fade(g, f, () => (gift ? medal(g, gift) : game.face?.(g, s, e.k, pal, v, this.now))); }
      const far = kids && f > .01 && !e.ghost && v.lamps?.get(e.k.id); if (far) { g.setTransform(...mm); g.px = u; fade(g, f, () => dish(g, far)); }      // somebody was here (lamps.js)
      g.globalAlpha = o;
    }
    g.setTransform(...m); g.px = unit; v.way = way; if (kids) this.held(core, pass, map, way?.slot);
    if (unit * B < view * 3) game.over?.(g, s, pal, v, this.now);
    if (core.over === 'won') this.gild(g, 16); else if (core.over && game.wound) this.crack(g, core, map);
    if (kids && g === this.g) this.effects(g, core, m, pal);
    g.restore();
  }
  gild(g, w, a = 1) {
    fade(g, a, () => { g.strokeStyle = M.gold; g.lineWidth = w; g.strokeRect(w / 2, w / 2, B - w, B - w); });
  }
  /** A lost board, small or flat: the colour has gone out of it, and it is cracked from the piece that beat you, which alone still glows. */
  crack(g, core, map) {
    const at = this.wound(core), k = at && map.get(at)?.m, [x0, y0] = k ? apply(k, 500, 500) : [500, 420], half = k ? scaleOf(k) * 500 : 0, r = new Rng(hash(`${core.addr}/${core.deal}/crack`)), lines = [], n = 5, a0 = r.f() * 7;
    for (let i = 0; i < n; i++) {
      let a = a0 + (i + (r.f() - .5) * .5) / n * Math.PI * 2, x = x0 + Math.cos(a) * half, y = y0 + Math.sin(a) * half; const l = [[x, y]];
      while (x > 0 && y > 0 && x < B && y < B && l.length < 20) { const b = a + (r.f() - .5) * 1.3; x += Math.cos(b) * 95; y += Math.sin(b) * 95; l.push([x, y]); if (l.length === 3 && i & 1) { const c = a + (r.f() < .5 ? .9 : -.9); lines.push([14, [[x, y], [x + Math.cos(c) * 130, y + Math.sin(c) * 130], [x + Math.cos(c + .4) * 260, y + Math.sin(c + .4) * 260]]]); } }
      lines.push([22, l]);
    }
    const edge = i => { g.beginPath(); if (i < 0) g.rect(0, 0, B, B); if (k) { const w = Math.max(0, i); [[w, w], [w, B - w], [B - w, B - w], [B - w, w]].forEach(([u, v], n) => { const p = apply(k, u, v); n ? g.lineTo(...p) : g.moveTo(...p); }); g.closePath(); } }, thin = clamp(.36 / g.px, Math.min(.4, .9 / g.px), 1.2);
    fade(g, .4, () => { g.fillStyle = M.bitumen; edge(-1); g.fill('evenodd'); });
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [dx, col, wide] of [[5 * thin, M.shell, .5], [0, M.bitumen, 1]]) for (const [w, l] of lines) { g.strokeStyle = col; g.lineWidth = w * wide * thin; fade(g, wide < 1 ? .35 : 1, () => { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dx) : g.moveTo(x + dx, y + dx))); g.stroke(); }); }
    if (k) { g.strokeStyle = '#ff8a3a'; g.lineWidth = 16 * thin; edge(8 * thin / scaleOf(k)); g.stroke(); }
  }
  loopMark(g) {
    g.strokeStyle = M.gold; g.lineWidth = 34; g.beginPath(); g.arc(500, 500, 430, 0, 7); g.stroke();
    g.lineWidth = 12; g.beginPath(); g.arc(500, 500, 385, 0, 7); g.stroke();
  }
  /** On this board pointing at a cell is choosing it: it has been won, or it is the well, and a tap falls. */
  falls(core) { return !!this.world.well?.falls(core); }
  effects(g, core, m, pal) {
    const v = core.v, now = this.now;
    if (v.wonAt) {
      const p = (now - v.wonAt) / 900;
      if (p < 1.4) {
        const x = lerp(-900, 2600, p), gr = g.createLinearGradient(x - 420, 0, x + 420, 420);
        gr.addColorStop(0, M.gold + '00'); gr.addColorStop(.5, M.gold + 'cc'); gr.addColorStop(1, M.gold + '00');
        g.fillStyle = gr; g.fillRect(0, 0, B, B); this.touch(60);
      } else v.wonAt = 0;
    }
    if (v.flash) {
      const p = (now - v.flash.t0) / 1100;
      if (p < 1) {
        g.setTransform(...mul(m, v.flash.m || this.cellM(core, v.flash.slot)));
        fade(g, 1 - p, () => { const w = 90 * (1 - p) + 20, o = easeOut(p) * 620; g.strokeStyle = M.gold; g.lineWidth = w; g.strokeRect(-o, -o, B + 2 * o, B + 2 * o); g.fillStyle = M.gold; fade(g, .5 * (1 - p), () => g.fillRect(0, 0, B, B)); });
        this.touch(60);
      } else v.flash = null;
    }
    if (core !== this.cam.place.core || !this.settled) return;
    const door = this.wound(core) || this.choosing && this.shut(core), falls = this.falls(core);
    for (const e of this.choosing || door ? this.layout(core, core.v.tint).values() : []) {
      const way = e.k.id === door || this.choosing && !core.over && this.world.loaded(core, e.k.id); if (e.k.hide || !this.choosing && !way) continue;
      g.setTransform(...mul(m, this.cur(e, v.D))); if (!way) g.setLineDash([70, 50]); g.strokeStyle = way ? M.gold : pal.accent; g.lineWidth = way ? 60 : 34; g.strokeRect(30, 30, 940, 940); g.setLineDash([]);
    }
    const h = this.cursor || this.hover;
    if (h && !v.grip && this.layout(core, core.v.tint).has(h) && (!core.over || this.choosing || falls)) {     // v.grip: the hand is holding part of the board
      g.setTransform(...mul(m, this.cellM(core, h)));
      const gold = this.cursor || this.choosing || falls, w = gold ? 56 : 30;
      g.strokeStyle = gold ? M.gold : pal.ink; g.lineWidth = w; fade(g, gold ? 1 : .8, () => g.strokeRect(w / 2, w / 2, B - w, B - w));
    }
    if (this.hint) {
      const p = (now - this.hint.t0) / 2400;
      if (p < 1) { g.setTransform(...m); fade(g, Math.sin(Math.PI * Math.min(1, p * 1.15)), () => this.drawHint(g, core, this.hint.a, m, now)); this.touch(60); } else this.hint = null;
    }
  }
  drawHint(g, core, a, m, now) {
    const w = 1 + .06 * Math.sin(now / 130);
    if (a.slot && this.layout(core, core.v.tint).has(a.slot)) {
      g.setTransform(...mul(m, this.cellM(core, a.slot)));
      g.strokeStyle = M.gold; g.lineWidth = 80; g.beginPath(); g.arc(500, 500, 460 * w, 0, 7); g.stroke();
      if (a.to && this.layout(core, core.v.tint).has(a.to)) { g.setTransform(...mul(m, this.cellM(core, a.to))); g.beginPath(); g.arc(500, 500, 460 * w, 0, 7); g.stroke(); }
      if (!a.dir) return;
    } else if (a.x != null && !a.dir) { g.strokeStyle = M.gold; g.lineWidth = 12; g.beginPath(); g.arc(a.x, a.y, 60 * w, 0, 7); g.stroke(); return; }
    const d = a.dir || a.key, r = { right: 0, down: 1, left: 2, up: 3 }[d];
    if (r === undefined) return;
    const c = a.slot && this.layout(core, core.v.tint).has(a.slot) ? apply(this.cellM(core, a.slot), 500, 500) : [500, 500];
    g.setTransform(...m); g.translate(...c); g.rotate(r * Math.PI / 2); g.translate(26 * Math.sin(now / 130), 0);
    g.strokeStyle = M.bitumen; g.lineWidth = 58; g.lineCap = g.lineJoin = 'round';
    for (const col of [M.bitumen, M.gold]) { g.strokeStyle = col; g.beginPath(); g.moveTo(-150, 0); g.lineTo(150, 0); g.moveTo(40, -110); g.lineTo(150, 0); g.lineTo(40, 110); g.stroke(); g.lineWidth = 34; }
  }

  /** Quieten everything outside the board you are on. */
  shade(g) {
    const c = this.cam, W = this.canvas.width, H = this.canvas.height;
    let m = this.railM(c.place, c.slot, c.t);
    const t = c.slot ? c.t : 0, k = 1 - ss(0, .5, Math.min(t, 1 - t));
    if (t > .5) m = mul(m, this.cellM(c.place.core, c.slot));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = M.bitumen; const o = g.globalAlpha; g.globalAlpha = .5 * k + .1;
    g.beginPath(); g.rect(0, 0, W, H);
    [[0, 0], [0, B], [B, B], [B, 0]].forEach(([x, y], i) => { const p = apply(m, x, y); i ? g.lineTo(...p) : g.moveTo(...p); });
    g.closePath(); g.fill('evenodd'); g.globalAlpha = o;
  }

  /** Making boards and their pictures is rationed per frame, so motion stays smooth. */
  spend(fn) { const t = performance.now(), r = fn(); this.budget -= performance.now() - t; return r; }
  thumb(core, tint) {
    const pass = core.v.pass ? (core.v.pass.key ?? '') : '', key = core.addr + tint + (typeof pass === 'string' ? pass : '');
    let t = this.thumbs.get(key);
    if (t && (t.ver === core.ver || this.budget <= 0)) { t.used = this.tick; if (t.ver !== core.ver) this.touch(60); return t; }
    if (!t && this.budget <= 0) { this.touch(60); return null; }
    const c = t ? t.c : sheet(THUMB, THUMB), g = c.getContext('2d');
    // a picture is drawn from the settled state, without cells moving
    const keep = { map: core.v.map, ver: core.v.ver, tint: core.v.tint, ghosts: core.v.ghosts, wasLive: core.v.wasLive };
    core.v.map = null; core.v.ghosts = null;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, THUMB, THUMB); g.globalAlpha = 1;
    this.spend(() => this.vector(g, core, [THUMB / B, 0, 0, THUMB / B, 0, 0], tint, 1, false));
    if (keep.map) Object.assign(core.v, keep);
    t = { c, ver: core.ver, born: t ? t.born : this.now, used: this.tick };
    this.thumbs.set(key, t);
    return t;
  }
  sweep() {
    if (this.thumbs.size < 640) return;
    const old = [...this.thumbs].sort((a, b) => a[1].used - b[1].used).slice(0, this.thumbs.size - 480);
    for (const [k] of old) this.thumbs.delete(k);
  }
}
