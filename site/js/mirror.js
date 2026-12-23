// The board inside itself.
//
// One board of lamps, and every lamp holds that same board: not a copy, the thing itself. So there is nothing to tap. Falling through a lamp
// is what presses it, on every floor at once, and climbing out presses it again, which takes it back. Where you are and what the board looks
// like are the same fact: the way you came in is the list of moves you have made.
import { World } from './world.js';
import { GAMES } from './games/index.js';
import { Rng, hash } from './lib.js';

const NAME = 'The board inside itself';
const around = (n, i) => { const r = i / n | 0, c = i % n; return [i, ...(r ? [i - n] : []), ...(r < n - 1 ? [i + n] : []), ...(c ? [i - 1] : []), ...(c < n - 1 ? [i + 1] : [])]; };
/** Side and depth of each stage: three by three until falling has become a way of thinking, then larger, and never at an end. */
const plan = k => (k < 4 ? [3, k + 1] : k < 9 ? [4, k - 1] : [5, Math.min(12, k - 4)]);
const same = (a, b) => a === b || !!a && !!b && !!a.up && a.up === b.up && a.slot === b.slot;

export class Mirror extends World {
  constructor({ seed, saved }) {
    super({ seed, law: 'mirror', saved }); this.falls = true; this.seen = null; this.left = false;
    this.game = { ...GAMES.lights, name: NAME, rule: 'Every lamp holds this very board. Fall through one to flip it and the lamps beside it. Climb out, and they flip back. Light them all.',
      act: () => false, status: () => null, sealed: undefined, shut: undefined, wound: undefined, stake: () => '' };
  }
  typeOf() { return 'lights'; }
  isNear() { return false; }
  isSealed() { return false; }
  core(addr) { const c = super.core(addr); c.game = this.game; return c; }
  deal(core) {
    const [n, k] = plan(+core.addr), on = Array(n * n).fill(1), r = new Rng(hash(`${this.seed}/mirror/${core.addr}/${core.deal}`)); let at = r.shuffle([...on.keys()]).slice(0, k);
    if (!core.deal && k === 1) at = [4]; if (!core.deal && k === 2 && n === 3) at = [0, 8];      // the first fall lights everything; the second one is the same thing twice
    for (const i of at) for (const j of around(n, i)) on[j] ^= 1; if (on.every(Boolean)) for (const j of around(n, 0)) on[j] ^= 1; core.s = { n, on, path: [] };
  }
  childAddr(core) { return core.addr; }
  loopAt() { return 0; }
  loaded() { return false; }
  parent(core) { return { core, slot: 'c' + (core.s.n ** 2 >> 1) }; }
  /** Every cell leads here. */
  child(core) { return core; }
  exists(addr) { return /^\d{1,3}$/.test(addr); }
  debt() { return null; }
  prune() {}

  /** The place you were in: as many boards deep as you have made moves. */
  place(addr) {
    let c = this.core(addr); while (c.over) c = this.core(String(+c.addr + 1)); let p = { core: c, up: null }; for (const slot of c.s.path) p = { core: c, up: p, slot };
    this.left = false; return (this.seen = p);
  }
  get deep() { return this.seen?.core.s.path.length || 0; }

  /** Called after the camera has moved: has it gone through a lamp since? */
  follow(e) {
    const b = e.focus, a = this.seen;
    if (!same(a, b)) {
      if (!e.lock) {
        const from = (deep, high) => { const out = []; let p = deep; while (p && !same(p, high) && out.length < 99) { out.push(p.slot); p = p.up; } return p && same(p, high) ? out : null; }, down = from(b, a), up = !down && from(a, b);
        if (down) for (const slot of down.reverse()) this.turn(e, slot, true); else if (up) for (const slot of up) this.turn(e, slot, false);
      }
      this.seen = b;
    }
    if (!e.settled || e.lock) return; if (this.left) { this.left = false; e.hooks.leave?.(); return; } if (b.core.s.on.every(Boolean)) this.finish(e);
  }
  turn(e, slot, inward) {
    const c = this.seen.core, s = c.s; if (!inward && !s.path.length) { this.left = true; return; } if (inward && this.left) { this.left = false; return; }      // out of the outermost of them, or back in before it was too late
    const i = +slot.slice(1), at = c.v.at ||= {}; for (const j of around(s.n, i)) { s.on[j] ^= 1; at[j] = (e.now + (j === i ? 0 : 90)) / 1000; } inward ? s.path.push(slot) : s.path.pop();
    c.ver++; c.n++; c.touched = true; this.stamp(c); e.hint = null; e.touch(900); e.hooks.change?.(c);
    e.hooks.sound?.(inward ? 'place' : 'reply', c.level - s.path.length);      // every floor has its own note, one step above the floor around it
  }
  redeal(core) { super.redeal(core); core.game = this.game; }

  /** Everything burns, on every floor. Fall through the light, and at the bottom of it is the next board. */
  async finish(e) {
    const c = this.seen.core, trip = e.trip, gone = () => trip !== e.trip, mid = 'c' + (c.s.n ** 2 >> 1); e.lock = true; e.brisk = false; e.lockedAt = e.now; e.soon = []; c.over = 'won'; c.touched = true; c.ver++; this.stamp(c);
    try {
      e.crown(c, 0); e.touch(1600); e.hooks.sound?.('win', c.level, { k: 0 }); e.hooks.mirror?.(+c.addr + 1); await e.wait(1150); if (gone()) return;
      for (const [slot, ms] of [[mid, 980], [mid, 720], [mid, 1500]]) {
        if (ms === 1500) e.cam.child = { core: this.core(String(+c.addr + 1)), up: e.cam.place, slot }; else e.hooks.sound?.('win', c.level, { k: ms === 720 ? 2 : 1 });      // the last of these lamps leads on
        await e.dive(slot, ms); if (gone()) return;
      }
    } finally { if (!gone()) { this.seen = e.cam.place; e.lock = e.brisk = false; e.hooks.settled?.(e.cam.place, 0); } }
  }
}
