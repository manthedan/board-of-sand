// A hand in the light.
//
// Among the boards that go by are your own, and they are really there: the same stones as at home. A hand on one of
// them, and everything else has been on its way to you for nothing: it slows down, turns to sand and goes out, while that board
// turns its face to you, comes, and is the board you are at. Nobody is told. Under the pointer such a board turns
// towards you a little, and there is light along its edge; that is all.
//
// The way home has two halves. In the first the board hangs in the Aleph. In the second the Stage draws an ordinary
// frame of the place you are going to, seen from where you still are, and what is left of the Aleph is laid into it.
// So the last picture of the way is the first picture of the place, stone for stone.
import * as THREE from 'three';
import { B, M, clamp, lerp, ss, palette } from '../lib.js';
import { STRIDE } from './pool.js';
import { lift3 } from './stage.js';
import { nameOf, whereIs } from './aleph-words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v1 = V(), v2 = V(), v3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ONE = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4();
const smooth = q => { q = clamp(q); return q * q * q * (q * (q * 6 - 15) + 10); }, rad = Math.PI / 180;
const T = 2.05;                                             // seconds from the touch to the board
const WIDE = [142, 38, 208, 332, 78, 158, 22, 112], TALL = [104, 72, 128, 52, 90, 146, 34, 112];      // from which side they pass: never through the words, nor where a board goes by that is spoken of
const NEAR = { mouse: 10, touch: 28 }, FINGER = 88, LATE = 320;         // how far beside it is still on it, the least a finger gets, and for how long it is still where it was

export class Hand {
  constructor(aleph) { this.a = aleph; this.s = aleph.stage; this.items = []; this.got = this.sel = this.at = this.landing = null; this.slow = 1; this.keyAt = -1e9; this.axes = { X: V(), Y: V(), Z: V() }; }
  get inside() { const a = this.a; return a.on && a.deep >= 0 && !this.s.lock; }
  /** Can this one be gone to? */
  can(e) { return !!e && e.there && (!!this.s.hooks.land || e.law === this.s.world.law); }

  /* ---------- who comes by ---------- */
  /** brief: a passage of two seconds, not of twelve. nest: the board that is not from anywhere comes too. */
  deal(brief, nest) {
    const a = this.a, tall = this.s.W < this.s.H, cast = (a.cast || []).filter(Boolean), all = a.boards.kept.filter(e => this.can(e)), own = [...all.filter(e => !cast.includes(e)), ...all.filter(e => cast.includes(e))], n = brief ? 3 : this.s.low ? 5 : 8, len = brief ? .74 : .4, from = brief ? -.16 : -.05, to = brief ? .24 : .46, last = new Map(), NW = tall ? 96 : 157, way = i => { const w = (tall ? TALL : WIDE)[i % 8]; return (!nest || Math.abs(w - NW) > 60 ? w : tall ? w + Math.sign(w - NW) * 50 : 180 - w) * rad; };      // they leave room for the board that holds itself
    this.items = a.wordless ? [] : (a.cast || []).flatMap((e, row) => (e ? [{ e, row, warm: 0 }] : []));
    for (let i = 0; i < n; i++) {
      const u0 = lerp(from, to, n > 1 ? i / (n - 1) : 0), e = own.filter(e => (last.get(e) ?? -1) <= u0).sort((x, y) => (last.get(x) ?? -1) - (last.get(y) ?? -1))[0]; if (!e) continue; last.set(e, u0 + len + .02);
      this.items.push({ e, u0, u1: u0 + len, way: way(i), from: -3.1, to: .95, size: tall ? .7 : .45, roll: (i * .618 % 1 - .5) * 1.5, turn: i & 1 ? .5 : -.5, warm: 0 });
    }
    if (nest && this.s.hooks.land) this.items.push({ self: true, e: a.boards.nestling(), u0: brief ? .02 : .44, u1: .94, way: NW * rad, from: -2.7, to: 0, size: tall ? .95 : .74, far: tall ? 1.05 : .98, roll: .34, turn: -.3, warm: 0 });      // it comes, and stays a while, and goes
    this.nestled = this.items.find(it => it.self); this.got = this.sel = null; this.slow = 1;
  }
  /** Small things keep away from where the board that holds itself is hanging. 0: not here, 1: as you like. */
  room(an, u) { const it = this.nestled; if (!it || u < it.u0 || u > it.u1) return 1; const d = Math.abs(Math.atan2(Math.sin(an - it.way), Math.cos(an - it.way))); return 1 - ss(it.u0, it.u0 + .1, u) * (1 - ss(it.u1 - .1, it.u1, u)) * (1 - ss(.3, .75, d)); }
  /** Where a board is at u. Null: not in here. */
  pose(it, u, out) {
    if (it.row !== undefined) return this.a.heroAt(it.row, u, out); const q = (u - it.u0) / (it.u1 - it.u0); if (q <= 0 || q >= 1) return null; const { X, Y, Z } = this.axes, sc = Math.exp(it.self ? lerp(it.from, it.to, 1 - (1 - Math.min(1, q / .5)) ** 2.4) + .16 * q + .8 * ss(.72, 1, q) ** 2 : lerp(it.from, it.to, q)) * lerp(.25, 1, ss(0, .1, u)), c = Math.cos(it.way), s = Math.sin(it.way), far = (it.far || .9) * sc;
    m1.makeBasis(X, Y, Z); q1.setFromRotationMatrix(m1).multiply(q2.setFromAxisAngle(v1.set(s, -c, 0), lerp(1.05, .3, q))).multiply(q2.setFromAxisAngle(v1.set(0, 0, 1), it.roll + it.turn * q));
    return out.compose(v2.set(0, 0, 0).addScaledVector(X, c * far).addScaledVector(Y, s * far).addScaledVector(Z, .5 * sc), q1, v3.setScalar(it.size * sc));
  }
  /** How much of it is still sand: they come out of the light a grain at a time. */
  veil(it, W) { return it.row !== undefined ? 0 : 1 - ss(.07, .16, W.getMaxScaleOnAxis() / it.size); }
  /** It has noticed you: it turns to you a little, and is a little nearer. */
  lean(it, W) {
    const k = it.warm; if (k < .004) return W; W.decompose(v1, q1, v2); const { Y } = this.axes, z = v3.copy(this.s.eye.position).sub(v1).normalize(), x = V().crossVectors(Y, z).normalize(); m1.makeBasis(x, V().crossVectors(z, x), z); q2.setFromRotationMatrix(m1);
    return W.compose(v1, q1.slerp(q2, .26 * k), v2.multiplyScalar(1 + .045 * k));
  }

  /** Lay all that go by, except the one that has been taken. */
  lay(u) {
    const s = this.s, on = this.got ? null : this.sel || this.under(); for (const it of this.items) {
      const to = it === on ? 1 : 0; it.warm = Math.abs(to - it.warm) < .003 ? to : lerp(it.warm, to, to ? .16 : .07); if (it === this.got?.it) continue;
      const W = this.pose(it, u, m3); if (!W || !this.ready(it)) { it.quad = null; if (it === this.sel) this.sel = null; continue; }
      (it.W ||= new THREE.Matrix4()).copy(W); const n = this.mark(), v = this.veil(it, W); this.lean(it, W); this.draw(it, W); if (v > 0) this.each(n, (A, o) => { A[o + 16] = Math.max(A[o + 16], v); }, (A, o) => { A[o + 16] *= 1 - v; });
      it.quad = v < .6 ? this.quad(W) : null; const l = it.trail ||= []; while (l.length && s.now - l[0].t > LATE) l.shift(); if (it.quad && !(s.now - l.at(-1)?.t < 40)) { it.quad.over = this.a.others.filter(o => o.near < it.quad.near); l.push(it.quad); }
    }
  }
  /** Is it carved? If not, a little of that work is done now, and it will come by next time. */
  ready(it) { const e = it.e; if (it.self || e.warm === this.a.boards.gen || e.core.game.board3) return true; return this.s.early(e.core, e.tint) && !!(e.warm = this.a.boards.gen); }
  draw(it, W, depth = 1) {
    const s = this.s, a = this.a, e = it.e, keep = s.world; if (it.self) this.nest(W, this.got?.it === it ? this.got.open : 1);
    else { s.world = e.world; a.boards.busy = true; s.way = []; try { s.board(e.core, W, e.tint, depth, null, 1, 1, -1); } finally { s.world = keep; a.boards.busy = false; } }
    if (it.warm > .01) this.edge(W, it.warm);
  }
  /** Light along its edge, as if somebody had opened a door behind it. */
  edge(W, k) {
    const s = this.s, C = s.carver; if (!this.rim) { C.reset(1); C.strokeStyle = M.shell; C.lineWidth = 9; C.at(47, 12); C.glow = 1; C.strokeRect(3, 3, B - 6, B - 6); this.rim = s.flat(C.ops, M.shell, 6); } for (const p of this.rim) p[10] = 1.15 * k;
    s.put(this.rim, this.rows(W), 1 - k, 1, 5);
  }
  rows(W) { const e = W.elements, r = this.r12 ||= new Float64Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = e[j * 4 + i]; return r; }

  /* ---------- stones that have been laid already ---------- */
  mark() { return { pool: this.s.pool.live.map(b => b.n), plates: this.s.plates.live.map(b => b.n) }; }
  /** Everything laid since then. stone, plate: what to do with it. */
  each(n, stone, plate) { for (const [k, f] of [['pool', stone], ['plates', plate]]) { const L = this.s[k].live; for (let i = 0; i < L.length; i++) { const b = L[i]; for (let j = n[k][i] || 0; j < b.n; j++) f(b.a, j * STRIDE, b); } } }
  /** Carry it along with the board that was taken, and let the sand have it. */
  carry(n, g) {
    const G = g.G.elements, { x, y, z } = this.s.eye.position, d = g.dir, w = g.gone, move = (A, o) => {
      for (let c = 0; c < 4; c++) { const a = A[o + c], b = A[o + 4 + c], e = A[o + 8 + c], t = c === 3 ? 1 : 0; A[o + c] = G[0] * a + G[4] * b + G[8] * e + G[12] * t; A[o + 4 + c] = G[1] * a + G[5] * b + G[9] * e + G[13] * t; A[o + 8 + c] = G[2] * a + G[6] * b + G[10] * e + G[14] * t; }
      const p = A[o + 3] - x, q = A[o + 7] - y, r = A[o + 11] - z, l = Math.hypot(p, q, r) || 1; return w <= 0 ? 0 : 1 - ss(-.32, 0, Math.hypot(p / l - d.x, q / l - d.y, r / l - d.z) - w * 1.5) * (1 - ss(.8, 1, w));      // as in aleph-light.js, left()
    };
    this.each(n, (A, o) => { const v = move(A, o); if (v > A[o + 16]) A[o + 16] = v; A[o + 17] *= 1 - v; }, (A, o) => { A[o + 16] *= 1 - move(A, o); });
  }

  /* ---------- what is under the hand ---------- */
  /** The four corners of a board on the glass, in the page's own pixels. */
  quad(W) {
    const s = this.s, k = s.dpr || 1, p = []; let near = 0; m2.multiplyMatrices(s.eye.projectionMatrix, s.eye.matrixWorldInverse).multiply(W); const e = m2.elements;
    for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const w = e[3] * x + e[7] * y + e[15]; if (w < .05) return null; near += w / 4; p.push([(1 + (e[0] * x + e[4] * y + e[12]) / w) / 2 * s.W / k, (1 - (e[1] * x + e[5] * y + e[13]) / w) / 2 * s.H / k]); }
    let area = 0; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; area += (a[0] * b[1] - b[0] * a[1]) / 2; } return { p, near, size: Math.sqrt(Math.abs(area)), t: s.now };
  }
  /** Pixels from a point to it; 0: on it. */
  off(Q, x, y) {
    let d = 1e9, in_ = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = Q.p[i], [bx, by] = Q.p[(i + 1) % 4], ex = bx - ax, ey = by - ay, k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, Math.hypot(ax + ex * k - x, ay + ey * k - y)); if ((ay > y) !== (by > y) && x < ex * (y - ay) / (ey || 1e-9) + ax) in_ ^= 1; } return in_ ? 0 : d;
  }
  /** Which of your boards is at this point? What is nearer to you and not yours stands in the way of it. */
  hit(x, y, kind = 'mouse', late = false) {
    if (!this.inside || this.got) return null; const touch = kind !== 'mouse', free = (q, l) => !l.some(o => o.near < q.near && !this.off(o, x, y)); let best = null, score = 1e9;
    for (const it of this.items) {
      const Q = it.quad, can = this.can(it.e); let d = Q && can && Q.size >= (touch ? 26 : 20) && (late && it.warm > .3 || free(Q, this.a.others)) ? this.off(Q, x, y) : 1e9; const reach = touch ? Math.max(NEAR.touch, (FINGER - (Q?.size || 0)) / 2) : NEAR.mouse;
      if (late && can) for (const q of it.trail || []) if (q.size >= 26 && this.s.now - q.t < LATE && free(q, q.over)) d = Math.min(d, this.off(q, x, y) + 1 + (this.s.now - q.t) / 100); if (d > reach) continue;      // a hand is always a little behind what it sees, and what slid in front of it meanwhile it has not seen
      const n = d * 1000 + (Q || it.trail.at(-1)).near; if (n < score) { score = n; best = it; }
    }
    return best;
  }
  under() { const p = this.at; return p && this.s.now - (this.a.skipping || -1e9) > 0 ? this.hit(p[0], p[1]) : null; }

  /* ---------- hands ---------- */
  /** True: it was for one of these boards, and nobody else need hear of it. */
  press(e) {
    if (this.got) { this.got.rate = 1.7; e.stopPropagation(); return true; } if (!this.inside || e.target !== this.s.canvas || e.isPrimary === false || e.button > 0) return false; const it = this.s.reduced ? this.shelved(e.clientX, e.clientY) : this.hit(e.clientX, e.clientY, e.pointerType || 'mouse', true); if (!it) return false;
    e.stopPropagation(); this.take(it); return true;
  }
  over(e) { this.at = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }
  seen() { return this.items.filter(it => it.quad && this.can(it.e) && (it.quad.size > 30 || it.self) && it.quad.p.some(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight)); }
  /** Tab and the arrows go from one to the next, Enter takes it. True: this key was ours. */
  key(e) {
    const k = e.key, eat = () => { e.preventDefault(); e.stopPropagation(); return true; }; if (this.got) return ['Shift', 'Control', 'Alt', 'Meta'].includes(k) || e.ctrlKey || e.metaKey || e.altKey ? false : eat(); if (!this.inside || e.metaKey || e.ctrlKey || e.altKey) return false;
    const way = { Tab: e.shiftKey ? -1 : 1, ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k];
    if (way) { const l = this.seen(), i = l.indexOf(this.sel); if (!l.length) return false; this.keyAt = this.s.now; this.sel = i < 0 ? l.sort((a, b) => b.quad.size - a.quad.size)[0] : l[(i + way + l.length) % l.length]; this.tell(this.sel); this.s.touch(60); return eat(); }
    if ((k === 'Enter' || k === ' ') && this.sel) { const it = this.sel; eat(); this.take(it); return true; } return false;
  }
  tell(it) { const p = document.createElement('p'); p.textContent = (it.self ? 'A board of lamps with itself in every lamp.' : `Your ${nameOf(it.e.core.type)} ${whereIs(it.e.h.level)}${it.e.core.over === 'won' ? ', won' : it.e.core.over === 'lost' ? ', lost' : ''}.`) + ' Press Enter to go there.'; this.a.words.told.append(p); }
  /** While somebody goes from board to board with the keys, the light waits for them. */
  step(dt) { const s = this.s; if (this.sel && s.now - this.keyAt > 6000) this.sel = null; this.slow = lerp(this.slow, this.sel ? .06 : 1, 1 - Math.exp(-dt / 160)); if (this.sel && s.flight?.aleph && !this.got) s.flight.t0 += dt * (1 - this.slow); }

  /* ---------- taking one ---------- */
  take(it) {
    const s = this.s, a = this.a, c = s.cam, f = s.flight, e = it.e; if (s.reduced) return this.land(it);
    const g = this.got = { it, e, self: !!it.self, x: 0, rate: 1, last: s.now, u0: a.deep, u: a.deep, v: clamp(a.du || 0, -.9, .9), W: new THREE.Matrix4(), G: new THREE.Matrix4(), dir: V(), gone: 0, calm: 0, show: 0, open: 1, warm: it.warm, dusk: 0 }; this.sel = null; const Q = it.quad || it.trail?.at(-1); if (Q) { const { p } = Q, over = (i, m) => { const l = Math.min(...p.map(q => q[i])), h = Math.max(...p.map(q => q[i])); return Math.max(0, -l, h - m) / (h - l || 1); }; g.cut = clamp(2.5 * Math.max(over(0, innerWidth), over(1, innerHeight))); } g.tau = Math.min(.24, .07 / (Math.abs(g.v) || 1e-3));
    const leg = { place: c.place, slot: c.slot, a: 0, b: 1, at: 0, len: 1 }; s.flight = { legs: [leg], leg, L: 1, dur: Infinity, t0: s.now, done: f?.done || (() => {}), ease: () => a.tOf(g.u), aleph: true }; s.touch(3000);      // the rail stands still from here on; what moves is the board
    s.hooks.travel?.(1, T * 1000, 2.2); this.fly(0);
  }
  /** How far everything is, g.x seconds after the touch. */
  fly(dt) {
    const g = this.got, s = this.s, a = this.a, p = clamp((g.x += dt / 1000 * g.rate) / T), P = m2, W = g.W; g.p = p; g.u = clamp(g.u0 + g.v * g.tau * (1 - Math.exp(-g.x / g.tau)), .002, .998);
    const at = this.pose(g.it, g.u, P) || P.copy(g.P || g.it.W); (g.P ||= new THREE.Matrix4()).copy(at); g.it.warm = Math.max(g.it.warm * (1 - ss(.3, .8, p)), g.warm * (1 - ss(.3, .8, p))); if (p < .4) g.it.warm = lerp(g.it.warm, 1, .2 * (1 - p / .4)); this.lean(g.it, P);
    // it turns first, then it comes; and it sets out from the very spot where it was touched
    P.decompose(v1, q1, v2); const S = v2.x, come = smooth((g.x - .1) / (T - .1)), turn = smooth(p / .74), sc = S ** (1 - come), w = Math.abs(1 / S - 1) < .02 ? come : (sc / S - 1) / (1 / S - 1);
    W.compose(v1.multiplyScalar(1 - lerp(w, Math.max(w, smooth(g.x / T / .7)), g.cut || 0)), q1.slerp(ONE, turn), v2.setScalar(sc)); g.G.copy(W).multiply(P.invert()); g.come = come; g.sc = sc;
    g.dir.setFromMatrixPosition(W).sub(s.eye.position).normalize(); g.gone = 1.0 * ss(.02, .66, p); g.calm = smooth((p - .06) / .86); g.show = clamp((p - .56) / .44); g.open = 1 - ss(.24, .6, p); g.ember = ss(0, .08, p) * lerp(1, .55, ss(.5, .62, p)) * (1 - ss(.92, 1, p)) * (g.self && p < .6 ? .62 : 1); if (p >= 1) { W.identity(); g.calm = g.show = 1; }
  }
  /** The stones of the place around it are cut while nobody can see that yet. */
  build() { const s = this.s, g = this.got; if (g.built || g.self) return true; const keep = [s.budget, s.world]; s.world = g.e.world; s.budget = 3.5; let ok = true; for (const [c, tint] of g.e.chain) if (!c.game.board3 && !s.early(c, tint)) { ok = false; break; } [s.budget, s.world] = keep; return (g.built = ok); }
  /** Draw this moment. */
  frame() {
    const g = this.got, s = this.s, a = this.a, dt = clamp(s.now - g.last, 0, 50); g.last = s.now; const built = this.build(); s.aim(); a.axes(); a.t = a.tOf(g.u); if (dt) this.fly(!built && g.p > .78 ? dt * .35 : dt);
    const big = this.across(g.W) > Math.min(400, s.frame.size * .8); if (g.real ||= g.p > (g.self ? .62 : .5) && big && (built || g.p > .86) || g.p >= 1) { g.from ??= g.p - .001; this.real(); } else a.inside(g.u, a.tOf(g.u), g); a.speak(a.tOf(g.u)); s.visible = []; s.touch(60); if (g.p >= 1) g.done = true;
  }
  /** How far out of the Aleph the light of this frame is, as a place on its rail: the hall asks for that (window.js), and has its own hour ready by the time the board lies still. */
  hour() { const g = this.got; return 1 - .14 * (1 - clamp((g.p - g.from) / (1 - g.from))); }
  across(W) { const e = W.elements, s = this.s; return W.getMaxScaleOnAxis() * s.H / 2 / Math.tan(s.eye.fov * rad / 2) / Math.max(.3, v1.set(e[12], e[13], e[14]).distanceTo(s.eye.position)); }
  /** An ordinary frame of the place we are going to, from here. */
  real() {
    const s = this.s, a = this.a, g = this.got, base = Object.getPrototypeOf(s), keep = { world: s.world, cam: s.cam }; g.keep = keep; if (g.e.core.over && g.e.core.over !== 'won') g.e.core.overAt ??= s.now;      // a lost board cracks as you come
    s.world = g.e.world; s.cam = g.cam ||= { place: { core: g.e.core, up: null }, slot: null, t: 0, goal: 0 }; a.quiet = s.fresh = true; a.t = -1; s.rail3 = () => g.W.clone(); s.aim = () => { base.aim.call(s); a.widen(g.u, 1 - g.calm); }; s.shoot = () => this.shoot();
    try { s.render(); } finally { delete s.rail3; delete s.aim; delete s.shoot; a.quiet = false; Object.assign(s, keep); a.t = a.tOf(g.u); }
  }
  /** Called in the middle of that frame, when its stones lie and nothing has been lit yet. */
  dress() {
    const s = this.s, a = this.a, g = this.got, now = { world: s.world, cam: s.cam }, far = g.show ** 1.5 * 4.2, k = r => 1 - ss(-1.1, 0, Math.min(3, r) - far);
    // the boards around it gather out of the sand, those beside it first, and the ground they stand on last (a glow of ten and more is a coal at the rim of a cell, and belongs to the ground)
    if (g.show < 1) { const none = { pool: [], plates: [] }, r = (A, o) => Math.max(0, Math.max(Math.abs(A[o + 3]), Math.abs(A[o + 7])) - .5 * g.sc) + Math.max(0, Math.hypot(A[o], A[o + 4], A[o + 8]) / g.sc - 1.5) * .55; this.each(none, (A, o) => { const fire = A[o + 17] > 9; if (!A[o + 19] || fire) { const v = 1 - k(r(A, o)); if (v > A[o + 16]) A[o + 16] = v; if (!fire) A[o + 17] *= 1 - v; } }, (A, o) => { if (!A[o + 19]) A[o + 16] *= k(r(A, o)); }); for (const o of a.list) o.a *= o.own ? g.show : k(Math.max(Math.abs(o.at.x), Math.abs(o.at.y)) - .5) * g.show; a.list = a.list.filter(o => o.a > .02); }
    if (g.it.warm > .01) this.edge(g.W, g.it.warm);
    a.sky.visible = a.slabs.visible = false; if (g.gone < 1) { Object.assign(s, g.keep); a.t = a.tOf(g.u); a.shared(); try { a.around(g.u, a.t, g); } finally { a.t = -1; Object.assign(s, now); } }
  }
  /** Light it: at first as in the Aleph, at the end as anywhere. */
  shoot() {
    const s = this.s, a = this.a, g = this.got, un = s.mats.uniforms, pool = un.uPool?.value, was = pool?.clone(), cam = s.cam, rush = s.rush, k = g.calm, c = (g.keep || s).cam, d = q => q?.game.dusk || 0, t = a.tOf(g.u), home = c.child?.core, dusk = lerp(lerp(d(c.place.core), d(home), ss(.25, 1, t)), d(g.e.core), smooth((g.p - .2) / .7));
    pool?.set(0, 0, Math.exp(lerp(Math.log(30), Math.log(was.z), k)), Math.exp(lerp(Math.log(40), Math.log(was.w), k))); un.uClear.value = ss(.94, 1, g.sc) * k; s.rush = Math.max(rush, .2 * g.ember);
    const L = a.lensAt(g.u); a.lens = { expo: lerp(L.expo, 1 + (s.kick || 0), k), dof: lerp(L.dof, 1, k), focus: lerp(L.focus, s.focusAt || s.dist, k), air: ss(.58, 1, g.p) ** 4 }; s.cam = { place: { core: { game: { dusk } } }, slot: null, t: 0, goal: 0 }; if (s.hall) s.hall.dusk = g.keep ? lerp(dusk, s.hall.dusk, ss(g.from, 1, g.p)) : dusk;
    try { Object.getPrototypeOf(s).shoot.call(s); } finally { s.cam = cam; s.rush = rush; if (pool) pool.copy(was); a.lens = null; }
  }

  /* ---------- there ---------- */
  land(it = this.got.it) {
    const s = this.s, a = this.a, e = it.e, g = this.got, from = s.cam.place.core.addr, level = e.core.level, over = e.core.over, flight = s.flight; if (s.reduced || it.self && !e.exact) { if (s.reduced) a.shown(true); s.sand?.dissolve(); if (s.reduced) a.shown(false); }      // without motion, or if we cannot know what it looks like there, one picture melts into the other
    this.landing = it; this.got = this.sel = null; try { s.hooks.land ? s.hooks.land(e.law, e.addr) : s.goTo(e.addr); if (s.cam.slot || flight && s.flight === flight) s.goTo(from); } finally { this.landing = null; a.boards.kept = []; a.keptAt = 0; }
    const c = s.cam.place.core, there = s.world.law === e.law && (it.self ? this.like(c, e.core) : c.addr === e.addr); if (there) this.adopt(e, c); if (g) for (const m of s.world.cores.values()) m.seen = Math.max(m.seen, 0);
    s.visible = []; s.touch(400); if (s.canvas.isConnected) s.canvas.focus({ preventScroll: true }); s.hooks.sound?.('place', level); if (there && !it.self && !s.lock) s.hooks.say?.(!over ? 'Still your move.' : over === 'won' ? 'The gold has not worn off.' : ''); a.seenAt = s.now;
  }
  /** Do these two look the same? */
  like(x, y) { const s = x => JSON.stringify(x.addr === '0' && x.s.on || x.s); return x.type === y.type && !x.over === !y.over && x.deal === y.deal && s(x) === s(y); }
  /** That place has just been made anew. Give it the stones, small pictures and windows we came with, so that nothing need be carved again while somebody looks. */
  adopt(e, here) {
    const w = this.s.world, old = e.world, a = this.a, H = this.s.hall, kids = []; if (old === w) return;
    const give = (o, c) => { const v = o.v; for (const n of v.stones?.values() || []) n.ver = c.ver; if (v.map) v.ver = c.ver; for (const x of H?.windows?.all.values() || []) if (x.core === o && x.ver === o.ver) { x.core = c; x.ver = c.ver; } if (H?.rested?.has(o)) H.rested.set(c, H.rested.get(o)); Object.assign(c.v, v, { lift3: c.v.lift3 || v.lift3 }); c.overAt ??= o.overAt; for (const p of o.pics || []) { p.core = c; p.ver = p.ver === o.ver ? c.ver : -1; } if (o.pics) c.pics = o.pics; };
    if (e.world.nest) { give(e.core, here); a.boards.nest = null; return; }
    for (const [addr, o] of old.cores) { const c = w.cores.get(addr); kids.push([addr, [...o.kids].map(([k, v]) => [k, v.addr])]); if (!c) { o.kids.clear(); w.cores.set(addr, o); } else if (this.like(c, o)) give(o, c); }
    for (const [n, k] of old.homes) if (!w.homes.has(n)) w.homes.set(n, k); for (const [addr, list] of kids) { const c = w.cores.get(addr); for (const [k, x] of list) if (!c.kids.has(k) && w.cores.has(x)) c.kids.set(k, w.cores.get(x)); } a.boards.mirrors.delete(e.law);
  }
  /** Somebody went elsewhere in the middle of it. */
  drop() { const s = this.s; this.got = this.sel = null; this.slow = 1; this.items = []; this.middle = null; delete s.rail3; delete s.aim; delete s.shoot; this.a.deep = -1; this.a.quiet = false; }

  /* ---------- the board that holds itself ---------- */
  /** A board of lamps, and in every lamp that same board, and in every one of its lamps. open: how far the lamps have given way to what is in them. */
  nest(W, open = 1) {
    const s = this.s, e = this.a.boards.nestling(), core = e.core, tint = e.tint, keep = s.world, plain = s.low ? 72 : 60, n = this.mark(), time = s.now / 1000; s.world = e.world;
    const map = s.layout(core, tint), c = s.carving(core, tint), night = [.006, .007, .016], cells = [...c.cells].filter(([id]) => map.has(id)).map(([id, p]) => { const k = map.get(id); return { p, on: core.s.on[+id.slice(1)], out: lift3(s.cur(k, core.v.D)), in: s.cell3(core, id) }; });
    // a lamp gives way to the board in it when there is room for one, in a third of a second, and all of them together; it never stays halfway
    const L = this.lod, dt = clamp((s.now - (L?.t ?? -1e9)) / 330), lod = this.lod = { t: s.now, v: L?.v || [] }, mid = cells[cells.length >> 1], size = s.pxAt(W), into = M => (mid ? s.pxAt(m1.multiplyMatrices(W, M)) / size : .3), out = into(mid?.out), in_ = into(mid?.in);
    const gives = [0, 1, 2, 3].map(d => { const o = lod.v[d] ||= { k: 0, on: false }; o.on = d < 3 && size * in_ ** d * out > plain * (o.on ? .86 : 1); return ss(0, 1, o.k = clamp(o.k + (o.on ? dt : -dt))) * open; });
    const lay = (M, depth, veil, dark) => {
      const px = s.pxAt(M), r = Float64Array.from(this.rows(M)), put = (list, m, v, low) => s.put(list, m, v, 1, depth * 3, 1, night, dark, low); put(c.base, r, veil, px < 380);
      for (const { p, on, out, in: in_ } of cells) {
        const at = new THREE.Matrix4().multiplyMatrices(M, out), w = Float64Array.from(this.rows(at)), cpx = s.pxAt(at), give = gives[depth]; put(p.tile, w, veil, cpx < 90);
        if (give > .01) lay(new THREE.Matrix4().multiplyMatrices(M, in_), depth + 1, Math.max(veil, 1 - give), Math.max(dark, on ? 0 : .62));
        const v = Math.max(veil, give); if (v < .99) put(p.face, w, v, cpx < 130);
      }
    };
    try { lay(W, 0, 0, 0); } finally { s.world = keep; }
    // one flame, however many lamps: when it ducks, it ducks in all of them
    const f = s.reduced ? 0 : ss(.55, .95, Math.sin(time * 1.7) * Math.sin(time * .63 + 1.1)) * (.55 + .3 * Math.sin(time * 23)); if (f > 0) this.each(n, (A, o, b) => { if (b.mesh) A[o + 16] = Math.max(A[o + 16], f); else A[o + 17] *= 1 - f * .8; }, () => {});
  }

  /* ---------- without motion ---------- */
  /** Your boards stand around the picture, each quite still: a place is kept for one whose picture is still being made, and nobody moves over when it comes. Null: not yet. */
  shelf() {
    const s = this.s, k = s.dpr || 1, f = { cx: s.frame.cx / k, cy: s.frame.cy / k, size: s.frame.size / k }, h = f.size * .4, seen = new Set(), all = this.items.filter(it => it.row === undefined && this.can(it.e) && !seen.has(it.e) && seen.add(it.e)), self = all.find(it => it.self), own = all.filter(it => !it.self);
    // beside the picture where there is room for them, on one side or on both; if there is none, in a row above it
    const sides = s.W < s.H ? [] : [[-1, f.cx - h], [1, innerWidth - f.cx - h]].filter(a => a[1] > 108), n = sides.length === 2 ? 4 : 3, list = self ? [...own.slice(0, n - 1), self] : own.slice(0, n), rows = Math.ceil(list.length / (sides.length || 1));
    const w = sides.length ? clamp(Math.min(...sides.map(a => a[1])) * .5, 84, Math.min(190, f.size * .28)) : Math.min(104, (innerWidth - 40) / 3 - 12);
    list.forEach((it, i) => {
      const [side, room] = sides[i % sides.length] || [], [x, y] = side ? [f.cx + side * (h + room * .5), f.cy + (Math.floor(i / sides.length) - (rows - 1) / 2) * (rows > 2 ? .32 : .48) * f.size] : [f.cx + (i - (list.length - 1) / 2) * (w + 14), Math.max(w / 2 + 12, f.cy - h - w / 2 - 26)];
      it.quad = { p: [[x - w / 2, y - w / 2], [x + w / 2, y - w / 2], [x + w / 2, y + w / 2], [x - w / 2, y + w / 2]], near: 1, size: w, t: s.now }; it.rect = [x, y, w];
    });
    for (const it of this.items) if (!list.includes(it) || this.a.boards.want(it.e.layer)) it.quad = null; else it.came ??= s.now; return list.map(it => (it.quad ? it : null));
  }
  /** And the large picture in the middle, if it is one of them. */
  shelved(x, y) { for (const it of this.items) if (it.quad && this.can(it.e) && this.off(it.quad, x, y) <= 12) return it; const { frame: f, dpr: k = 1 } = this.s, m = this.middle; return m && this.can(m.e) && Math.max(Math.abs(x - f.cx / k), Math.abs(y - f.cy / k)) < f.size * .4 / k ? m : null; }
}
