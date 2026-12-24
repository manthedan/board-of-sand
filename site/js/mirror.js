// The board inside itself.
//
// One board, and every cell of it holds that same board: not a copy, the thing itself. So there is nothing to tap. Falling through a cell is
// the move, on every floor at once, and climbing out takes it back. Where you are and what the board looks like are the same fact: the way
// you came in is the list of moves you have made. Lamps flip when you fall through them; a tile beside the gap slides while you are in it.
import { World } from './world.js';
import { GAMES } from './games/index.js';
import { Rng, hash } from './lib.js';

const around = (n, i) => { const r = i / n | 0, c = i % n; return [i, ...(r ? [i - n] : []), ...(r < n - 1 ? [i + n] : []), ...(c ? [i - 1] : []), ...(c < n - 1 ? [i + 1] : [])]; };
const same = (a, b) => a === b || !!a && !!b && !!a.up && a.up === b.up && a.slot === b.slot;
/** The tile at place `from`, and those between it and the gap, move one place towards it. */
function slide(p, n, from) {
  const z = p.indexOf(0), dr = (from / n | 0) - (z / n | 0), dc = from % n - z % n; if (from < 0 || from === z || dr && dc) return false;
  const step = dr ? Math.sign(dr) * n : Math.sign(dc); for (let i = z; i !== from; i += step) p[i] = p[i + step]; p[from] = 0; return true;
}
/** How each game is played by falling. plan(k): side and depth of its k-th board. deal, fall and back change s; s.path is the way in. */
const PLAYED = {
  lights: {
    name: 'The board inside itself', rule: 'Every lamp holds this very board. Fall through one to flip it and the lamps beside it. Climb out, and they flip back. Light them all.',
    plan: k => (k < 4 ? [3, k + 1] : k < 7 ? [4, k] : [5, Math.min(12, k - 1)]), mid: s => 'c' + (s.n ** 2 >> 1),
    deal([n, k], r, first) {
      const on = Array(n * n).fill(1); let at = r.shuffle([...on.keys()]).slice(0, k); if (first && k === 1) at = [4]; if (first && k === 2 && n === 3) at = [0, 8];      // the first fall lights everything; the second one is the same thing twice
      for (const i of at) for (const j of around(n, i)) on[j] ^= 1; if (on.every(Boolean)) for (const j of around(n, 0)) on[j] ^= 1; return { n, on, path: [] };
    },
    fall(s, slot, at, now) { const i = +slot.slice(1); for (const j of around(s.n, i)) { s.on[j] ^= 1; at[j] = (now + (j === i ? 0 : 90)) / 1000; } }, back(s, slot, at, now) { this.fall(s, slot, at, now); },
    won: s => s.on.every(Boolean), tells: () => 'Fall through it, and it flips, with the lamps beside it.',
  },
  fifteen: {
    name: 'The picture inside itself', rule: 'Every tile holds this very picture. Fall through a tile beside the gap, and it slides. Climb out, and it slides back. Make the picture whole.',
    plan: k => (k < 4 ? [3, 2 * k + 2] : k < 6 ? [3, 3 * k] : [4, Math.min(30, 2 * k)]), mid: s => 't' + (s.n === 3 ? 5 : 11),
    deal([n, k], r) {
      const N = n * n, p = [...Array(N).keys()].map(i => (i + 1) % N); let was = -1; for (let i = 0; i < k || this.won({ p }); i++) { const z = p.indexOf(0), c = r.pick(around(n, z).filter(j => j !== z && j !== was)); slide(p, n, c); was = z; } return { n, d: r.int(4), p, path: [], gap: [] };
    },
    fall(s, slot) { const z = s.p.indexOf(0); s.gap.push(slide(s.p, s.n, s.p.indexOf(+slot.slice(1) || 0)) ? z : -1); }, back(s) { slide(s.p, s.n, s.gap.pop()); },
    won: s => s.p.every((t, i) => t === (i + 1) % s.p.length),
    tells(s, slot) { return slide([...s.p], s.n, s.p.indexOf(+slot.slice(1) || 0)) ? 'Fall through it, and it slides into the gap.' : 'Fall through it, and nothing slides. It is not in line with the gap.'; },
    /** The tile a swipe or an arrow key would push. */
    push(s, dir) { const z = s.p.indexOf(0), c = z % s.n + (dir === 'left') - (dir === 'right'), r = (z / s.n | 0) + (dir === 'up') - (dir === 'down'); return /left|right|up|down/.test(dir) && c >= 0 && r >= 0 && c < s.n && r < s.n ? 't' + s.p[r * s.n + c] : null; },
  },
};
/** Three boards of lamps, until falling has become a way of thinking; then a picture and lamps by turns. */
const kind = k => (k > 2 && k & 1 ? 'fifteen' : 'lights'), nth = k => (k < 3 ? k : k & 1 ? k - 3 >> 1 : 1 + (k >> 1) + (k > 4));

export class Mirror extends World {
  constructor({ seed, saved }) {
    super({ seed, law: 'mirror', saved }); this.falls = true; this.seen = null; this.left = false; this.dim = 1; this.games = {};
    for (const id of Object.keys(PLAYED)) this.games[id] = { ...GAMES[id], ...PLAYED[id], act: () => false, status: () => null, undo: undefined, sealed: undefined, shut: undefined, wound: undefined, stake: () => '' };
  }
  typeOf(addr) { return kind(+addr); }
  twin(saved) { return new Mirror({ seed: this.seed, saved }); }
  isNear() { return false; }
  isSealed() { return false; }
  core(addr) { const c = super.core(addr); c.game = this.games[c.type]; return c; }
  deal(core) { const k = +core.addr, g = PLAYED[core.type]; core.s = g.deal(g.plan(nth(k)), new Rng(hash(`${this.seed}/mirror/${k}/${core.deal}`)), !core.deal); }
  childAddr(core) { return core.addr; }
  loopAt() { return 0; }
  loaded() { return false; }
  parent(core) { return { core, slot: PLAYED[core.type].mid(core.s) }; }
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

  /** What falling through a cell would do, in words; and the cell a swipe or a key means. */
  tells(core, slot) { return PLAYED[core.type].tells(core.s, slot); }
  meant(core, a) { return a.type === 'tap' ? a.slot : PLAYED[core.type].push?.(core.s, a.dir || a.key) || null; }

  /** Called after the camera has moved: has it gone through a lamp since? */
  follow(e) {
    const b = e.focus, a = this.seen, on = b.core.s.on, want = on ? 1 - .5 * (on.reduce((x, y) => x + y, 0) / on.length) ** 2 : 1; this.dim = Math.abs(want - this.dim) < .004 ? want : this.dim + (want - this.dim) * .07;      // where every lamp on every floor burns, the eye narrows
    if (!same(a, b)) {
      if (!e.lock) {
        const from = (deep, high) => { const out = []; let p = deep; while (p && !same(p, high) && out.length < 99) { out.push(p.slot); p = p.up; } return p && same(p, high) ? out : null; }, down = from(b, a), up = !down && from(a, b);
        if (down) for (const slot of down.reverse()) this.turn(e, slot, true); else if (up) for (const slot of up) this.turn(e, slot, false);
      }
      this.seen = b;
    }
    if (!e.settled || e.lock) return; if (this.left) { this.left = false; e.hooks.leave?.(); return; } if (PLAYED[b.core.type].won(b.core.s)) this.finish(e);
  }
  turn(e, slot, inward) {
    const c = this.seen.core, s = c.s; if (!inward && !s.path.length) { this.left = true; return; } if (inward && this.left) { this.left = false; return; }      // out of the outermost of them, or back in before it was too late
    const g = PLAYED[c.type], at = c.v.at ||= {}; if (inward) { g.fall(s, slot, at, e.now); s.path.push(slot); } else { g.back(s, slot, at, e.now); s.path.pop(); }
    c.ver++; c.n++; c.touched = true; this.stamp(c); e.hint = null; e.touch(900); e.hooks.change?.(c);
    e.hooks.sound?.(inward ? 'place' : 'reply', c.level - s.path.length);      // every floor has its own note, one step above the floor around it
  }
  redeal(core) { super.redeal(core); core.game = this.games[core.type]; }

  /** Everything burns, on every floor. Fall through the light, and at the bottom of it is the next board. */
  async finish(e) {
    const c = this.seen.core, trip = e.trip, gone = () => trip !== e.trip, mid = PLAYED[c.type].mid(c.s); e.lock = true; e.brisk = false; e.lockedAt = e.now; e.soon = []; c.over = 'won'; c.touched = true; c.ver++; this.stamp(c);
    try {
      e.crown(c, 0); e.touch(1600); e.hooks.sound?.('win', c.level, { k: 0 }); e.hooks.mirror?.(+c.addr + 1); await e.wait(1150); if (gone()) return;
      for (const [slot, ms] of [[mid, 980], [mid, 720], [mid, 1500]]) {
        if (ms === 1500) e.cam.child = { core: this.core(String(+c.addr + 1)), up: e.cam.place, slot }; else e.hooks.sound?.('win', c.level, { k: ms === 720 ? 2 : 1 });      // the last of these lamps leads on
        await e.dive(slot, ms); if (gone()) return;
      }
    } finally { if (!gone()) { this.seen = e.cam.place; e.lock = e.brisk = false; e.hooks.settled?.(e.cam.place, 0); } }
  }
}
