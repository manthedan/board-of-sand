// What you carry with you in the well: your lamps, and on the way up the tablet. They do not belong to any board. They keep their place beside
// the one you are on, wherever you fall or climb, so when a lamp goes out you see it go.
import { M, mix, clamp, lerp, ss, easeOut, disc, rr } from '../lib.js';
import { sign } from '../signs.js';
import { Carver } from './carve.js';

const HAND = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], Z = 300, COAL = '#ff7a2e', CLAY = mix(M.jasper, M.shell, .34);

export class Burden {
  constructor(stage) { this.stage = stage; this.C = new Carver(); this.lit = []; this.key = ''; this.list = []; this.tab = null; }
  frame() {}
  /** Where there is room: beside the board, under it on a phone held upright, or nowhere. */
  room() {
    const s = this.stage, { cx, cy, size } = s.frame, d = s.dpr || 1, W = s.W, H = s.H, right = (W - cx - size / 2) / size, under = (H - 128 * d - cy - size / 2) / size; if (H / d < 560) return null;
    if (right > .2) { const x = 500 + 500 + Math.min(150, right * 1000 * .52); return { x, y: 560, dx: 0, dy: 118, s: 128, tab: [x + 6, 350, 170] }; }
    return under > .2 ? { x: 130, y: 1270, dx: 132, dy: 0, s: 128, tab: [860, 1262, 160] } : null;
  }
  /** Called with every new laying of the stones. */
  lay() {
    const s = this.stage, W = s.world.well, core = s.cam.place?.core, t = W && core && W.of(core) ? W.tally(core) : null, now = s.now, at = t && this.room();
    if (!t || t.hub || !at) { if (this.tab && t?.hub && at && !s.reduced) return this.settle(at, core, now); this.tab = null; this.lit.length = 0; this.shaft = null; return; }
    if (this.shaft !== t.shaft) { this.shaft = t.shaft; this.lit.length = 0; this.tab = null; }
    const n = Math.min(6, t.cap), moved = []; for (let i = 0; i < n; i++) { const is = i < t.lit ? 2 : i < t.lit + t.ember ? 1 : 0, l = this.lit[i]; if (!l) this.lit[i] = { is, when: 0 }; else if (l.is !== is) { l.when = (l.is === 2) === (is === 2) ? 0 : now / 1000; l.is = is; } moved.push(this.lit[i].is, this.lit[i].when); } this.lit.length = n;
    if (t.tablet && !this.tab) this.tab = { t0: now, id: t.game, slot: t.shaft }; else if (!t.tablet) this.tab = null;
    const up = this.tab ? s.reduced ? 1 : clamp((now - this.tab.t0 - 250) / 1300) : 0, key = JSON.stringify([moved, at, up, this.tab?.id]);
    if (key !== this.key) {
      this.key = key; const C = this.C.reset(1); this.lit.forEach((l, i) => this.lamp(C, at.x + at.dx * i, at.y + at.dy * i, at.s, l.is, l.when, i));
      if (this.tab && up > 0) { const e = easeOut(up), [x, y, k] = at.tab; this.tablet(C, this.tab.id, lerp(500, x, e), lerp(500, y, e), lerp(60, k, e), Z + 260 * Math.sin(Math.PI * e), 1.4 * (1 - e) ** 2 + .12); }
      this.list = s.flat(C.ops, M.gold, 12);
    }
    if (this.tab && up < 1) s.touch(60); this.put();
  }
  /** Home: it goes over its shaft. */
  settle(at, hub, now) {
    const s = this.stage, b = this.tab, map = s.layout(hub, hub.v.tint), e = map.get(b.slot); b.t1 ??= now; const p = clamp((now - b.t1) / 620); if (!e || p >= 1) { this.tab = null; this.shaft = null; this.lit.length = 0; return; }
    const m = e.k.m, q = ss(0, 1, p), [x, y, k] = at.tab, X = m[0] * 500 + m[2] * 500 + m[4], Y = m[1] * 500 + m[3] * 500 + m[5]; const C = this.C.reset(1); this.key = ''; this.tablet(C, b.id, lerp(x, X, q), lerp(y, Y, q), lerp(k, 146, q), lerp(Z, 200, q) + 120 * Math.sin(Math.PI * q), .12, Math.atan2(m[1], m[0]) * q);
    this.list = s.flat(C.ops, M.gold, 12); s.touch(60); this.put();
  }
  put() { this.stage.put(this.list, HAND, 0, 1, 5); }
  lamp(g, x, y, S, is, when, i) {
    const turn = 2.2 + (i % 3 - 1) * .14, r = .425 * S, z = Z, tip = { x: x + Math.sin(turn) * r, y: y + Math.cos(turn) * r, z: z + .25 * S };
    g.solid('lamp', { x, y, s: S, z, turn, color: is === 2 ? CLAY : mix(CLAY, M.bitumen, is ? .5 : .74) }); g.solid('oil', { x, y, s: S, z, turn, color: M.bitumen, glow: is === 2 ? 1 : 0 });
    if (is === 2) { g.solid('pool', { ...tip, z, s: S * 1.06, glow: when }); g.solid('torch', { ...tip, s: S * .8, glow: when }); }
    else { if (when) { g.solid('torch', { ...tip, s: S * .8, glow: -when }); g.solid('smoke', { ...tip, s: S * .96, glow: when }); } if (is) { g.at(z + .2 * S, 6); g.glow = 1.6; disc(g, tip.x, tip.y, S * .035, COAL); g.glow = 0; g.at(); } }
  }
  tablet(g, id, x, y, k, z, glow, turn = -.12) {
    g.save(); g.translate(x, y); g.rotate(turn); g.scale(k / 1000, k / 1000); g.translate(-500, -500); g.glow = glow; g.at(z, k * .16); g.fillStyle = M.gold; rr(g, 0, 0, 1000, 1000, 90); g.fill(); g.glow = 0; g.at(z + k * .16 - 2, 6); sign(g, id, M.bitumen, M.gold); g.at(); g.restore();
  }
}
