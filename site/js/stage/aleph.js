// The Aleph: a cell that holds the very board it is on.
//
// Seen from outside it is a bead of light with every board in it. Falling into the cell goes through it.
// Everything you see on the way depends only on t, how far along the rail between a board and itself you are,
// so a hand on the wheel can stop in the middle of it, go back, and come out where it went in.
// One thing gets you out of it anywhere else: a hand on one of your own boards (aleph-hand.js).
//
//   t   0 .......... IN ................................ OUT ....... 1
//       the bead grows   inside: boards, pieces, words      the board, and the light draining away
import * as THREE from 'three';
import { clamp, lerp, ss, scaleOf, M } from '../lib.js';
import { orbMesh, skyMesh, slabMesh, stillMesh, shelfMesh } from './aleph-light.js';
import { lift3 } from './stage.js';
import { Boards } from './aleph-boards.js';
import { Litany, compose, num } from './aleph-words.js';
import { Hand } from './aleph-hand.js';

const IN = .4, OUT = .86, ROOM = 6;                 // ROOM: how much longer this rail is than an ordinary one, in e-folds
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), qa = new THREE.Quaternion(), ma = new THREE.Matrix4(), mb = new THREE.Matrix4(), mc = new THREE.Matrix4(), mt = new THREE.Matrix3();
const TETRA = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]];

export class Aleph {
  constructor(stage) {
    this.stage = stage; this.boards = new Boards(stage); this.list = []; this.t = -1; this.fall = 0; this.lens = null; this.seenAt = -1e9; this.minutes = 0; this.loops = new Map(); this.hand = new Hand(this); this.deep = this.pu = -1; this.du = 0; this.others = [];      // deep: how far through the inside of it, or -1; du: how fast
    const warm = new THREE.Color('#ffd9a0'), u = v => ({ value: v }); this.warm = V(1, .80, .52);
    this.u = { uB: u(this.boards.rt.texture), uLay: u(this.boards.lay), uCount: u(this.boards.count), uSize: u(this.boards.size), uFall: u(0), uTime: u(0), uDusk: u(0), uWarm: u(this.warm), uGone: u(new THREE.Vector4()) };
    this.orbs = (stage.low ? [0, 1, 2] : [0, 1, 2, 3, 4]).map(() => orbMesh(this.u, !stage.low)); this.sky = skyMesh(this.u); this.sea = skyMesh(this.u, true); this.mist = skyMesh(this.u, false, true); this.stills = stillMesh(this.u);
    this.slabs = slabMesh(this.u, stage.low ? 110 : 260, stage.mats.uniforms.uNoise.value);
    this.shelf = stage.reduced ? [0, 1, 2, 3].map(() => shelfMesh(this.u)) : []; this.things = [...this.orbs, this.sky, this.sea, this.mist, this.slabs, this.stills, ...this.shelf]; stage.scene.add(...this.things);
    // always in the scene, usually dark: adding a lamp later would mean cutting every stone's shader again
    this.lamp = new THREE.PointLight(warm, 0, 0, 2); stage.scene.add(this.lamp);
    this.words = new Litany(); this.listen();
  }
  get mem() { const m = this.stage.hooks.memory?.() || this; return (m.aleph ||= { n: 0, seen: [] }); }
  loopAt(core, slot) { const w = this.stage.world; if (this.loopsOf !== w) { this.loops.clear(); this.loopsOf = w; } const k = core.addr + '/' + slot; let v = this.loops.get(k); if (v === undefined) { if (this.loops.size > 5000) this.loops.clear(); this.loops.set(k, v = w.loopAt(core, slot)); } return v; }
  /** How far along such a rail the eye is, or -1. */
  where() { if (this.quiet && this.hand.got) return this.hand.hour(); const c = this.stage.cam; return c.place && c.slot && this.loopAt(c.place.core, c.slot) ? c.t : -1; }
  room(core, slot) { return this.loopAt(core, slot) ? ROOM : 0; }

  /* ---------- the bead ---------- */
  begin() { this.list.length = 0; }
  /** A cell that loops is in view. w4: cell -> frame matrix; top: height of its tile; a: 0..1 how present. */
  orb(core, slot, w4, top, a, own) {
    if (this.boards.busy) return; const s = this.stage, c = s.cam, on = c.slot === slot && c.place.core === core && this.t >= 0 && Math.abs(w4.elements[14]) < 9;
    const p = core.v.stones && [...core.v.stones.values()].at(-1)?.cells.get(slot), S = w4.getMaxScaleOnAxis(), h = Math.max(top, p ? p.h / 1000 : 0);
    if (!on && (a < .02 || s.pxAt(w4) < 26)) return;
    const lift = Math.min(h, 1.15) + .36, at = V(0, 0, lift).applyMatrix4(w4); this.list.push({ core, slot, S, own, a: on ? 1 : a * (own ? 1 : .999), at, lift, r: .205 * S, on, w: w4.clone(), top, px: s.pxAt(w4) });
  }
  frame(stage) {
    const s = stage, t = this.t; this.shared(); if (this.hand.got) this.hand.dress(); let k = 0; const eye = s.eye.position; if (!this.hand.got) this.lamp.intensity = 0;
    // few beads can be drawn, so none is spent on a cell that is out of the picture: first yours, then the nearest
    if (this.list.length > 1) { mc.multiplyMatrices(s.eye.projectionMatrix, s.eye.matrixWorldInverse); this.list = this.list.filter(o => { if (o.on) return true; const e = mc.elements, p = o.at, w = e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15], x = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], m = w + o.r * 3; return w > 0 && Math.abs(x) < m && Math.abs(y) < m; }); this.list.sort((a, b) => (b.on - a.on) || (b.own - a.own) || b.S - a.S); }
    for (const o of this.orbs) o.visible = false; if (!this.hand.got) this.sky.visible = this.slabs.visible = false; this.sea.visible = this.mist.visible = false; this.lens = null;
    const bob = s.reduced ? 0 : .022 * Math.sin(s.now / 1400);
    for (const o of this.list) {
      o.at.set(0, 0, o.lift + bob).applyMatrix4(o.w);
      if (k >= this.orbs.length) break; if (o.on && t >= IN) continue; const m = this.orbs[k], u = m.material.uniforms; let R = o.r, C = o.at, open = 0;
      if (o.on && t > 0 && !s.reduced) {       // you are falling into it: it comes to meet you
        const q = clamp(t / IN), D = C.distanceTo(eye), dir = v1.copy(C).sub(eye).divideScalar(D), axis = v2.set(0, 0, 0).sub(eye).normalize(), g = (D / R) ** (1 - q ** 1.25) - 1 + 1e-3 * (1 - q);
        dir.lerp(axis, ss(0, .85, q)).normalize(); R = D / (1 + g); C = v3.copy(eye).addScaledVector(dir, D); open = ss(.72, 1, q); m.material.depthTest = false; m.material.depthWrite = false;
      } else { m.material.depthTest = true; m.material.depthWrite = o.a > .9; }
      const px = R * s.focal / Math.max(.2, C.distanceTo(eye)); if (px < 2) continue;
      m.position.copy(C); m.scale.setScalar(R); m.updateMatrixWorld(); u.uC.value.copy(C); u.uR.value = R; u.uA.value = o.a; u.uOpen.value = open; u.uPx.value = px; u.uKeen.value = 1;
      u.uTop.value = v4.set(0, 0, o.top).applyMatrix4(o.w).z; u.uBack.value.copy(this.boardOf(o)).invert(); u.uUp.value.copy(s.eye.up); m.visible = true;
      if (k++ === 0) { const h = Math.max(.02, o.r * 2.4); this.lamp.position.copy(o.at); this.lamp.intensity = 10. * h * h * o.a * (1 + .12 * Math.sin(s.now / 610) * Math.sin(s.now / 1130)) * (1 - ss(.0, .8, t / IN)); }
      this.seenAt = s.now; if (!s.reduced) s.dirty = true;
    }
    if (t >= 0) this.edges(t);
  }
  /** The matrix of the board a bead hangs over, so that it can hold that board's reflection. */
  boardOf(o) {
    const s = this.stage, core = o.core, e = s.layout(core, core.v.tint).get(o.slot); if (!e) return ma.identity(); const m = s.cur(e, core.v.D);
    return ma.copy(o.w).multiply((core.game.slot3?.(THREE, e.k, m, core.s, core.v, s.now) || lift3(m, s.liftOf(core, o.slot) * scaleOf(m))).clone().invert());
  }
  shared() {
    const s = this.stage, t = this.t, u = this.u; u.uTime.value = s.reduced ? 0 : s.now / 1000 % 4000;
    // in the bead boards fall for ever by themselves; the rest is your falling
    const own = t < 0 ? 0 : t < IN ? 1.6 * (t / IN) ** 2 : t < OUT ? 1.6 + 8.2 * ((t - IN) / (OUT - IN)) + 1.4 * (1 - Math.exp(-(t - IN) / (OUT - IN) * 16)) : 11.2 + (t - OUT) * 6;
    u.uFall.value = this.fall = (s.reduced ? 0 : s.now / 1000 * .11) + own;
  }

  /* ---------- the passage ---------- */
  /** Called before a frame is drawn. True: this frame is the Aleph's. */
  passage() {
    if (this.quiet) return false; if (this.hand.got) { this.hand.frame(); return true; } const s = this.stage, t = this.t = this.where(); this.deep = -1; if (t < 0 || (t === 0 && !s.flight)) { if (this.on && !s.flight?.aleph) this.leave(); return false; }
    if (!this.on && t > 0) this.enter(); this.high = Math.max(this.high ?? 0, t); this.low = Math.min(this.low ?? 1, t);
    document.body.classList.toggle('aleph', t > .1 && t < .97); if (s.reduced) return this.still(t);
    const p = this.was ?? t; this.was = t; if (p < IN && t >= IN) this.cross(1); else if (p >= IN && t < IN) this.cross(-1);
    if (t < IN || t >= OUT) { this.speak(t); return false; }
    const u = this.deep = (t - IN) / (OUT - IN), dt = s.now - (this.ut || 0); if (dt > 0) { this.du = dt < 200 ? (u - this.pu) / dt * 1000 : 0; this.pu = u; this.ut = s.now; }
    this.inside(u, t); return true;
  }
  enter() {
    const s = this.stage, c = s.cam, w = s.world; this.on = true; this.out = c.t > .5; this.low = this.high = c.t; this.was = undefined; this.began = s.now; this.moved = 0; this.away = this.loopAt(c.place.core, c.slot);
    const here = s.target().core, m = this.mem, hist = this.boards.history(), wins = Object.values(s.hooks.memory?.().wins || {}).reduce((a, b) => a + b, 0); this.brief ??= false; const few = !this.brief && m.n > 0 && !s.flight && !this.diving;
    const nest = m.n > 0 && c.t <= .5 && !this.mute, got = compose({ world: w, history: hist, wins, minutes: Math.floor(this.minutes / 60000), visits: m.n, here, done: s.hooks.memory?.().deeds, nest: nest && !!s.hooks.land && !m.nest, seen: m.seen, one: this.brief, few }); this.used = got.used; this.words.set(got.lines); this.wordless = !!this.mute || c.t > .5;
    this.choose(got.lines.filter(l => l.history).map(l => l.history), here, hist);
    this.cast = got.lines.map(l => l.history ? this.boards.kept.find(e => e.law === w.law && e.addr === l.history.addr) || null : null); this.boards.wish = got.lines.map((l, i) => (s.reduced && this.cast[i]?.layer) || (l.game && !l.last ? this.boards.slot(l.game) : 0)).filter(Boolean); this.bits = this.boards.pieces();
    this.hand.deal(this.brief || few || c.t > .5, nest);
  }
  /** The boards that will come by: those spoken of, then what was played last, and one or two from the other labyrinths. */
  choose(told, here, hist = this.boards.history()) {
    const B = this.boards, late = (a, b) => b.at - a.at, far = this.stage.hooks.land ? B.abroad().sort(late).slice(0, B.past > 4 ? 2 : 1) : [], own = hist.filter(h => h.addr !== here.addr && !told.includes(h)).sort(late);
    B.keep([...told, ...own.slice(0, Math.max(0, B.past - told.length - far.length)), ...far]); this.keptAt = this.stage.now;
  }
  leave() {
    const s = this.stage; this.on = false; this.hand.drop(); this.deep = -1; this.words.clear(); document.body.classList.remove('aleph'); this.mute = false; this.brief = undefined; this.lens = null; this.was = undefined; for (const o of [this.sky, this.sea, this.mist, this.slabs]) o.visible = false;
    if (this.skipping) this.deaf = s.now + 200; this.skipping = false; s.touch(300);
  }
  /** Through the skin of it. */
  cross(dir) {
    const s = this.stage, m = this.mem; if (dir > 0 && !this.counted) { this.counted = true; m.n++; if (this.used?.includes('nest')) m.nest = 1; m.seen = [...(this.used || []), ...m.seen].slice(0, 34); s.hooks.change?.(s.cam.place.core); }
    if (dir > 0) s.hooks.sound?.('aleph', s.cam.place.core.level, { k: 0 });
  }
  /** Seconds of words that have gone by at t. The first line waits a moment; the last is still there when the board is back. */
  clockAt(t) {
    const u = (t - IN) / (OUT - IN), L = this.words.length || 1; if (!this.brief) return u * (L + .5) - .3;
    return t < IN ? .5 - .65 * (1 - (Math.max(0, t) / IN) ** .6) : .5 + u * (L + .75) / .86;      // the short way: one line, begun outside, gone before the light
  }
  speak(t) {
    if (this.wordless) return; const s = this.stage, g = this.hand.got, gone = g ? Math.max(0, Math.min(1 - g.x / .3, this.skipping ? 1 - (s.now - this.skipping) / 260 : 1)) : this.skipping ? Math.max(0, 1 - (s.now - this.skipping) / 260) : 1 - ss(.955, .995, t), hit = this.words.show(this.clockAt(t), s.frame, s.dpr || 1, s.reduced, gone, s.now - (this.moved || 0) < 1600);
    if (hit >= 0 && !this.brief && !this.skipping && !g && !this.words.lines[hit].last) s.hooks.sound?.('aleph', s.cam.place.core.level, { k: hit + 1 });      // the last one is said in silence
  }

  tOf(u) { return IN + u * (OUT - IN); }
  /** In here the eye opens wide. k: how much of that. */
  widen(u, k = 1) { const s = this.stage, eye = s.eye, w = ss(0, .16, u) * (1 - ss(.66, .97, u)) * k; if (w > 0) { eye.fov = lerp(eye.fov, s.W < s.H ? 74 : 62, w); eye.updateProjectionMatrix(); } }
  /** Right, up, and towards the eye. */
  axes() { const { X, Y, Z } = this.hand.axes, eye = this.stage.eye; Z.copy(eye.position).normalize(); X.crossVectors(eye.up, Z).normalize(); Y.crossVectors(Z, X); return this.hand.axes; }
  /** Everything at once. u: 0..1 through it. g: a board has been taken (aleph-hand.js), and the rest is on its way out. */
  inside(u, t, g = null) {
    const s = this.stage; s.tick++; s.budget = 6; s.visible = []; this.shared(); s.aim(); this.widen(u, g ? 1 - g.calm : 1); for (const o of this.orbs) o.visible = false; this.sea.visible = this.mist.visible = false;
    s.pool.begin(); s.plates.begin(); s.shadowDirty = true; if (g) this.hand.draw(g.it, g.W, 0); this.around(u, t, g); s.pool.end(); s.plates.end();
    if (g) this.hand.shoot(); else { const un = s.mats.uniforms, pool = un.uPool?.value.clone(); un.uPool?.value.set(0, 0, 30, 40); this.lens = this.lensAt(u); this.clear(() => s.shoot()); this.lens = null; if (pool) un.uPool.value.copy(pool); this.speak(t); }
    s.touch(40); if (s.tick % 120 === 0) { s.world.prune(); s.sweep3(); }
  }
  /** The light, and all that is in it. With g it hangs on the board that was taken, and goes where that goes. */
  around(u, t, g = null) {
    const s = this.stage, eye = s.eye, { X, Y, Z } = this.axes(), n = g && this.hand.mark(), D = eye.position.length(), left = g ? 1 - g.gone : 1, O = v4.set(0, 0, 0), x = V().copy(X), y = V().copy(Y), z = V().copy(Z); if (g) { O.applyMatrix4(g.G); for (const a of [x, y, z]) a.applyMatrix3(mt.setFromMatrix4(g.G)); }
    this.u.uGone.value.set(0, 0, 0, 0); if (g) this.u.uGone.value.set(g.dir.x, g.dir.y, g.dir.z, g.gone); this.sky.visible = this.slabs.visible = true; const q = this.slabs.material.uniforms; q.uX.value.copy(x); q.uY.value.copy(y); q.uZ.value.copy(z); q.uO.value.copy(O); q.uGo.value = lerp(.25, 1, ss(0, .1, u)); q.uClear.value = Math.max(1 - ss(0, .1, u), ss(.48, .8, u));
    this.lamp.position.copy(z).multiplyScalar(-.35).add(O); this.lamp.intensity = 1.6 * (1 - ss(.56, .8, u)) * left * left; x.normalize(); y.normalize(); z.normalize();
    const k = this.sky.material.uniforms; k.uEyeP.value.copy(eye.position); k.uAxis.value.copy(z).negate(); k.uX.value.copy(x); k.uY.value.copy(y); k.uInv.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); k.uCore.value = lerp(.05, .032, ss(0, .2, u)) * (1 - .45 * ss(.52, .74, u)) * (1 + 2.6 * ss(.80, 1, u)) * (.25 + .75 * left); this.u.uDusk.value = ss(.02, .2, u) * (1 - ss(.82, 1, u)); k.uDim.value = lerp(1, .30, ss(.50, .76, u) * (1 - ss(.82, 1, u))); k.uFlood.value = .9 * ss(.8, 1, u) ** 2 * left ** 3; k.uA.value = 1;
    this.others.length = 0; this.pieces(u, X, Y, Z); this.heroes(u, X, Y, Z, D); this.hand.lay(u); this.home(u, t); if (g) this.hand.carry(n, g);
  }
  /** The air of the hall is blue and thick lower down; in here there is no hall, and no air. */
  clear(f) { const T = this.stage.lens.T, h = T.haze; T.haze = 0; try { f(); } finally { T.haze = h; } }
  lensAt(u) { const f = Math.exp(-((u / .035) ** 2)), g = Math.exp(-(((1 - u) / .06) ** 2)); return { expo: 1.08 + 1.74 * f + .39 * g, dof: .35 * ss(.0, .1, u), focus: this.stage.dist }; }

  /** Pieces from every game: single, in towers, in the seven shapes that fall. */
  pieces(u, X, Y, Z) {
    const s = this.stage, B = this.bits, clear = Math.max(1 - ss(0, .12, u), ss(.60, .84, u)); if (!B || B.length < 8 || clear > .99) return; if (this.of !== B) { this.of = B; const g = this.bag = { men: [], disc: [], slab: [], fall: [] }; for (const b of B) (b.type === 'hanoi' ? g.disc : b.type === 'tetris' ? g.fall : ['cube', '2048', 'fifteen'].includes(b.type) ? g.slab : g.men).push(b); g.men.push(...g.men.filter(b => b.type === 'chess')); g.disc.sort((a, b) => (a.id < b.id ? 1 : -1)); }
    const { men, disc, slab, fall } = this.bag, n = s.low ? 20 : 48, span = 4.2, time = this.u.uTime.value;
    const put = (b, x, y, z, size, veil, seed) => { mb.makeTranslation(x, y, z); mb.premultiply(ma); const e = mb.elements, W = this.W ||= new Array(12); for (let q = 0; q < 3; q++) for (let j = 0; j < 4; j++) W[q * 4 + j] = e[j * 4 + q]; if (!men.includes(b) || b.type === 'sokoban') s.put(b.tile, W, veil, 1, seed); if (b.face.length) s.put(b.face, W, veil, 1, seed + 1, 1, null, 0, size * s.focal / 2.3 < 110); };
    for (let i = 0; i < n; i++) {
      const h0 = i / n * span + this.fall, lap = Math.floor(h0 / span), h = h0 - lap * span, sc = Math.exp(h - span + 1.35), r1 = (i * .7548777 + lap * .31) % 1, r2 = (i * .5698403 + lap * .57) % 1, r3 = (i * .381966 + lap * .17) % 1; if (sc < .1) continue;
      const an = i * 2.39996 + .42 * h0 + 1.1, rad = (.42 + .75 * r1), pos = v1.set(0, 0, 0).addScaledVector(X, Math.cos(an) * rad * sc).addScaledVector(Y, Math.sin(an) * rad * sc).addScaledVector(Z, (r2 - .6) * .9 * sc);
      const kind = r3 < .7 ? 0 : r3 < .85 ? 1 : 2, b = men[(i * 7 + lap * 3) % men.length], size = sc * (kind ? .1 : .19 * (b?.size || 1)) * (.7 + .9 * r2) * (1 - clear) * this.hand.room(an, u), veil = 1 - ss(.1, .24, sc);
      qa.setFromAxisAngle(v2.set(r1 - .5, r2 - .5, r3 - .5).normalize(), time * (.16 + .5 * r2) * (i & 1 ? 1 : -1) + i); ma.compose(pos, qa, v3.setScalar(size));
      if (kind === 0) { if (b) put(b, 0, 0, -b.h * .6, size, veil, i * 3); }
      else if (kind === 1 && i & 1 && disc.length > 2) disc.forEach((d, j) => put(d, 0, 0, (j - disc.length / 2) * .22, size, veil, i * 3 + j));
      else if (kind === 1) { if (slab.length) for (let j = 0, st = 4 + (i % 4); j < st; j++) put(slab[(i * 5 + lap + j) % slab.length], .07 * Math.sin(j * 9 + i), .07 * Math.cos(j * 7 + i), (j - st / 2) * .17, size, veil, i * 3 + j); }
      else if (fall.length) { const f = fall[(i * 3 + lap) % fall.length], T = TETRA[(i + lap) % TETRA.length]; for (const [x, y] of T) put(f, x - 1.2, y - .5, 0, size, veil, i * 3 + x); }
    }
  }
  /** While a line speaks of a board, that board itself goes by. Yours are laid by the hand that can take them. */
  heroes(u) {
    const s = this.stage, keep = s.world; if (this.wordless) return;
    this.words.rows.forEach((r, i) => {
      const g = r.l.game; if (this.cast?.[i] || !g || r.l.last) return; const core = this.boards.cast.find(c => c?.type === g); if (!core || !this.boards.have[this.boards.layerOf(g)] || !this.heroAt(i, u, ma)) return;
      const W = ma.clone(); s.world = this.boards.zoo; this.boards.busy = true; s.way = []; try { s.board(core, W, core.tint || M.lapis, 1, null, 1, 1, -1); } finally { s.world = keep; this.boards.busy = false; } this.block(W);
    });
  }
  /** Where the board of line i is at u. Null: it is not its time. */
  heroAt(i, u, out) {
    const s = this.stage, r = this.words.rows[i], { X, Y, Z } = this.hand.axes; if (!r || this.wordless) return null; const x = this.clockAt(this.tOf(u)), q = (x - r.at + .9) / (r.len + 2.1); if (q <= 0 || q >= 1 || u > .81) return null;
    const side = i & 1 ? 1 : -1, sc = Math.exp(lerp(-4.6, .95, q ** .8)) * (1 - ss(.62, .82, u)), pos = v1.set(0, 0, 0).addScaledVector(X, side * (.62 + (s.W < s.H ? -.36 : .2)) * sc).addScaledVector(Y, (.30 - .1 * q) * sc * (s.W < s.H ? 1.7 : 1)).addScaledVector(Z, .55 * sc);
    out.makeBasis(X, Y, Z).multiply(mb.makeRotationFromEuler(new THREE.Euler(-.5 + .5 * q, side * (-.75 + .4 * q), side * (.5 - .9 * q)))).scale(v2.setScalar(sc * .72)); return out.setPosition(pos);
  }
  block(W) { const q = this.hand.quad(W); if (q) this.others.push(q); }
  /** Out of the middle of the light comes a board, very small. You know it. */
  home(u, t) {
    const v = clamp((u - .56) / .44); if (v <= 0) return; const s = this.stage, c = s.cam, core = s.target().core, B1 = s.rail3(c.place, c.slot, OUT).multiply(s.cell3(c.place.core, c.slot)), e = v * v * (3 - 2 * v) * .25 + v * .75, g = Math.exp(-6.6 * (1 - e) ** 1.15), k = 1 - e;
    ma.makeRotationFromEuler(new THREE.Euler(-.7 * k, .5 * k, 2.4 * k)); mb.makeScale(g, g, g).multiply(ma); B1.premultiply(mb); const tint = s.cellOf(c.place.core, c.slot).tint || M.lapis;
    this.boards.busy = true; s.way = []; try { s.board(core, B1, tint, 0, null, 1, 1, -1); } finally { this.boards.busy = false; } this.block(B1);
  }
  /** The skin, from both sides: a flash as you go in, and coming out, light that drains away under the board. */
  edges(t) {
    const s = this.stage; this.u.uDusk.value = 0; if (s.reduced) return; if (t < IN) { const f = ss(.6, 1, t / IN) ** 3; this.lens = { expo: 1 + 1.9 * f, dof: 1 - f * .65 }; s.touch(40); return; }
    if (t < OUT) return; const e = (t - OUT) / (1 - OUT), m = this.sea, u = m.material.uniforms, eye = s.eye, Z = v1.copy(eye.position).normalize(), X = v2.crossVectors(eye.up, Z).normalize(), Y = v3.crossVectors(Z, X);
    m.visible = e < .985; m.position.set(0, 0, -.045 - .5 * e * e); m.updateMatrixWorld(); u.uEyeP.value.copy(eye.position); u.uAxis.value.copy(Z).negate(); u.uX.value.copy(X); u.uY.value.copy(Y); u.uCore.value = .0634; u.uDim.value = 1; u.uFlood.value = .9 * (1 - e) ** 2; u.uA.value = 1 - ss(.25, .97, e);
    // the board you came for is there first; its neighbours come out of the light after it
    const n = this.mist, k = n.material.uniforms, c = s.cam, far = 1 - ss(.0, .5, e); n.visible = far > .004; if (n.visible) { for (const q of ['uEyeP', 'uAxis', 'uX', 'uY']) k[q].value.copy(u[q].value); k.uInv.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); k.uCore.value = .0634; k.uFlood.value = u.uFlood.value; k.uA.value = far; k.uBack.value.copy(s.rail3(c.place, c.slot, t).multiply(s.cell3(c.place.core, c.slot))).invert(); }
    this.lens = { expo: 1 + .47 * (1 - e) ** 2.4, dof: lerp(.35, 1, e) }; s.touch(40);
  }
  /** Without motion: boards, one after another, each quite still, and the same words. */
  still(t) {
    const s = this.stage, keep = s.cam, m = this.stills, u = m.material.uniforms, x = this.clockAt(t), rows = this.words.rows, pic = i => { const r = rows[clamp(i, 0, rows.length - 1)], e = this.cast?.[clamp(i, 0, rows.length - 1)]; return !r || r.l.last ? 0 : this.boards.lay[r.l.key === 'nest' ? this.boards.self : e ? e.layer : r.l.game ? this.boards.slot(r.l.game) : 1 + (i * 5 + this.mem.n) % 18]; };
    this.shared(); let i = 0; while (i < rows.length - 1 && x > rows[i].at + rows[i].len) i++; const r = rows[i], f = s.frame; u.uI.value.set(pic(i), pic(i + 1)); u.uMix.value = r ? ss(r.at + r.len - .45, r.at + r.len, x) : 0;
    u.uRect.value.set(f.cx / s.W, 1 - f.cy / s.H, f.size * .8 / s.W, f.size * .8 / s.H); u.uA.value = ss(.02, IN * .8, t) * (1 - ss(OUT, .985, t)); m.visible = true;
    this.hand.middle = r?.l.key === 'nest' ? this.hand.nestled : this.cast?.[i] ? { e: this.cast[i] } : null; const stand = t >= IN && t < OUT ? this.hand.shelf() : []; this.deep = t >= IN && t < OUT ? (t - IN) / (OUT - IN) : -1; this.shelf.forEach((o, i) => { const it = stand[i], a = it ? u.uA.value * ss(-30, 250, s.now - it.came) * (1 - ss(OUT - .05, OUT, t)) : 0, k = o.material.uniforms, d = s.dpr || 1; o.visible = a > .004; if (!o.visible) return; const [x, y, w] = it.rect, on = it === (this.hand.sel || this.hand.shelved(...(this.hand.at || [-99, -99]))); k.uA.value = a; k.uI.value = this.boards.lay[it.self ? this.boards.self : it.e.layer]; k.uOn.value = on ? 1 : 0; k.uRect.value.set(x * d / s.W, 1 - y * d / s.H, w * d / s.W, w * d / s.H); });
    s.cam = t < .5 ? { place: keep.place, slot: null, t: 0, goal: 0 } : { place: s.target(), slot: null, t: 0, goal: 0 }; this.quiet = true; try { s.render(); } finally { this.quiet = false; s.cam = keep; this.wasShown = this.things.filter(o => o === m || this.shelf.includes(o)).filter(o => o.visible); for (const o of this.wasShown) o.visible = false; }
    if (t >= IN && !this.counted) this.cross(1); this.speak(t); s.touch(60); return true;
  }

  shown(on) { for (const o of this.wasShown || []) o.visible = on; }

  /* ---------- falling in, climbing out ---------- */
  /** Seconds: to the skin, inside, and out into the world again. */
  plan(brief) { const L = this.words.length || 1; return brief ? [.75, 2.1, .65] : [1.7, L + .5, 1.3]; }
  launch(slot, a, b, brief) {
    const s = this.stage, [A, I, E] = this.plan(brief), T = A + I + E, at = x => (x < A ? IN * (x / A) ** 1.7 : x < A + I ? IN + (OUT - IN) * (x - A) / I : OUT + (1 - OUT) * (1 - (1 - (x - A - I) / E) ** 2.2)), inv = t => (t <= 0 ? 0 : t >= 1 ? T : t < IN ? A * (t / IN) ** (1 / 1.7) : t < OUT ? A + I * (t - IN) / (OUT - IN) : T - E * (1 - (t - OUT) / (1 - OUT)) ** (1 / 2.2));
    const x0 = inv(a), x1 = inv(b), dur = Math.max(60, Math.abs(x1 - x0) * 1000), legs = [{ place: s.cam.place, slot, a, b }], L = s.legLength(s.cam.place, slot) * Math.abs(b - a); legs[0].at = 0; legs[0].len = L;
    const ease = p => clamp((at(lerp(x0, x1, p)) - a) / (b - a || 1)); if (!s.reduced) { s.hooks.travel?.(b > a ? 1 : -1, (b > a ? A : dur / 1000) * 1000, b > a ? 3 : 4); }
    return new Promise(done => { s.flight = { legs, L, dur, t0: s.now, done, ease, leg: legs[0], aleph: true }; s.touch(dur + 50); });
  }
  dive(slot) {
    const s = this.stage, c = s.cam; if (!this.loopAt(c.place.core, slot) || (c.slot && c.slot !== slot)) return null; const a = c.slot ? c.t : 0;
    if (!this.on || a < IN) { this.brief = this.mem.n > 0; const keep = c.slot; c.slot = slot; this.diving = true; this.enter(); this.diving = false; c.slot = keep; if (!keep) this.low = 0; } return this.launch(slot, a, 1, this.brief);
  }
  climb(n, dur) {
    const s = this.stage, c = s.cam; if (n !== 1 || c.slot || s.flight) return null; const u = s.up(c.place), slot = c.place.slot; if (!this.loopAt(u.core, slot)) return null;
    this.mute = true; s.cam = { place: u, slot, t: 1, goal: 1, child: c.place }; return this.launch(slot, 1, 0, true);
  }
  /** The end of a rail that went all the way through. */
  arrive() {
    const s = this.stage, through = this.on && this.high > .9 && this.low < IN, skipped = this.skipping, secs = Math.round((s.now - (this.began || 0)) / 1000), n = this.mem.n, away = this.away, taken = this.hand.landing; if (this.on) this.leave(); this.t = -1; this.counted = false; this.low = this.high = undefined; if (!through || taken) return;
    s.hooks.sound?.('place', s.cam.place.core.level); this.seenAt = s.now; if (s.lock) return;      // a win is on its way out, and has its own things to say
    if (this.out) { if (away < 2) s.hooks.say?.('Out again. The same board.'); return; }
    s.hooks.say?.(away > 1 ? `You came out ${num(away - 1)} ${away === 2 ? 'board' : 'boards'} further out.` : !skipped && secs > 6 ? `You were gone ${num(secs)} seconds. Nothing has moved.` : n > 2 && n < 11 ? `The same board. That was the ${['', '', '', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n]} time through.` : 'The same board. Nothing has moved.');
  }

  /* ---------- hands ---------- */
  listen() {
    const s = this.stage, skip = e => { if (this.skippable()) { e.stopPropagation(); if (e.type === 'wheel') e.preventDefault(); this.skip(); } };
    let ours = false;      // a finger that did something in here sends a click after it, which lands on whatever lies there by then (a button of the board you came to), and gives it the focus
    addEventListener('pointerdown', e => { const took = this.hand.press(e); ours = took || this.skippable(); if (!took) skip(e); }, true); for (const k of ['mousedown', 'click']) addEventListener(k, e => { if (ours && e.detail) { e.stopPropagation(); e.preventDefault(); } if (k === 'click') ours = false; }, true); addEventListener('keydown', e => { if (!this.hand.key(e) && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key) && !e.repeat) skip(e); }, true); addEventListener('pointermove', e => { this.hand.over(e); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) this.moved = s.now; }, { passive: true });
    document.addEventListener('pointerleave', () => { this.hand.at = null; });
    addEventListener('wheel', e => { if (this.hand.got) { e.stopPropagation(); e.preventDefault(); return; } if (s.now < (this.deaf || 0)) { this.deaf = s.now + 200; e.stopPropagation(); e.preventDefault(); return; } if (s.flight?.aleph) skip(e); }, { capture: true, passive: false });
  }
  skippable() { return this.on && !this.skipping && (this.stage.flight?.aleph || (this.t > .1 && !this.stage.flight && this.stage.now - (this.stage.cam.last || 0) > 250)); }
  /** Enough: be there in a moment. */
  skip() {
    const s = this.stage, f = s.flight; if (f?.aleph) { const x = f.ease(clamp((s.now - f.t0) / f.dur)); f.t0 = s.now; f.dur = s.reduced ? 260 : 380 + 620 * (1 - x); f.ease = q => x + (1 - x) * (q * q * (3 - 2 * q)); s.touch(f.dur + 50); }
    else { const c = s.cam, b = c.goal > .5 || c.dir > 0 ? 1 : 0; if (!c.slot) return; this.launch(c.slot, c.t, b, true); return this.skip(); }
    this.skipping = s.now;
  }
  /** While a hand moves the rail it goes where the hand goes; let go, and it drifts the rest of the way at its own pace. */
  pace(d, dt) {
    const s = this.stage, c = s.cam; if (!c.slot || !this.loopAt(c.place.core, c.slot)) return d; const t = c.t, hand = s.now - (c.last || 0) < 220, brief = this.mem.n > (this.counted ? 1 : 0), [A, I, E] = this.plan(brief);
    const v = (hand ? 1.1 : t < IN ? IN / A * 1.3 : t < OUT ? (OUT - IN) / (brief ? I * 2 : I) : (1 - OUT) / E * 1.6) * this.hand.slow; return clamp(d, -v * dt / 1000, v * dt / 1000);
  }
  step(t) {
    const s = this.stage, c = s.cam, dt = Math.min(50, t - (this.pt || t)); if (!document.hidden) this.minutes += dt; this.pt = t; if (this.on) this.hand.step(dt);
    // held down, and the bead has you: it does the rest
    if (c.slot && !s.flight && c.pinch && c.t > .1 && this.loopAt(c.place.core, c.slot)) s.dive(c.slot);
  }
  /** Between frames: portraits, while nobody is waiting for anything. */
  rest() {
    if (this.hand.got?.done) return this.hand.land(); const s = this.stage, B = this.boards, late = s.flight?.aleph && (s.reduced ? B.job || B.next() : this.t < .3 && (B.ready < 19 || (B.wish || []).some(l => B.want(l)) || B.cold())); if (!late && (!s.settled || s.lock || s.tick < 30 || document.hidden || this.on || s.now - this.seenAt > 4000)) return; if (!late && this.boards.ready && s.now - s.lastIn < 120) return; if (!late && !B.warm()) return;
    if (!this.keptAt || s.now - this.keptAt > 5000) this.choose([], s.cam.place.core);
    const t0 = performance.now();
    for (let i = 0; i < (s.low ? 1 : 4) && this.boards.step(s.now) && performance.now() - t0 < 5; i++);
  }
}
