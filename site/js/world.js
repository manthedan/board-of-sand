// The labyrinth: an endless tree of boards with no outermost and no innermost.
//
// An address is a floor and a path: "7" is the 7th board of the spine, which
// contains board "6" in its home cell, which contains board "5", and so on out
// for ever. "7-c12-k3" is inside cell k3 of the board inside cell c12 of "7".
// Everything is derived from the seed, so a place is the same place for everyone.
// Boards are made only when somebody looks.

import { Rng, hash, clamp, palette, M } from './lib.js';
import { GAMES, IDS, WEIGHTS } from './games/index.js';

const PAL = palette(M.lapis);
const slotsOf = c => c.game.slots(c.s, PAL, c.v);
const parse = addr => { const [n, ...path] = addr.split('-'); return { n: +n, path }; };
export const parentAddr = addr => {
  const i = addr.lastIndexOf('-');
  return i < 0 ? String(+addr + 1) : addr.slice(0, i);
};

export class World {
  constructor({ seed = 'ur', law = 'mixed', intro = [], landing = null, saved = {} }) {
    this.seed = seed; this.law = law; this.intro = intro; this.landing = landing;
    this.land = intro.length;            // the first board that is not one win away from done
    this.cores = new Map(); this.homes = new Map(); this.saved = saved; this.frame = 0;
  }

  level(addr) { const p = parse(addr); return p.n - p.path.length; }

  pickType(addr, parent) {
    if (this.law !== 'mixed') return this.law;
    const r = new Rng(hash(this.seed + '/' + addr + '/type'));
    if (parent && r.chance(.14)) return parent;
    let x = r.f() * WEIGHTS.reduce((a, b) => a + b, 0);
    for (let i = 0; i < IDS.length; i++) if ((x -= WEIGHTS[i]) < 0) return IDS[i];
    return IDS[0];
  }

  typeOf(addr) {
    const { n, path } = parse(addr);
    if (path.length) { const c = this.cores.get(parentAddr(addr)); return this.pickType(addr, c && c.type); }
    if (this.law === 'mixed' && n < this.intro.length) return this.intro[n];
    if (this.law === 'mixed' && n === this.land && this.landing) return this.landing;
    return this.pickType(addr);
  }

  // Outward boards one win from done come in runs, so that a win can cascade.
  isNear(n) {
    if (n < this.land) return true;
    if (n === this.land) return false;
    return new Rng(hash(this.seed + '/near/' + n)).chance(.42);
  }

  deal(core) {
    const { addr, game } = core;
    const { n, path } = parse(addr);
    const rng = new Rng(hash(`${this.seed}/${addr}/${core.deal}`));
    const o = { hard: core.hard, pure: this.law !== 'mixed', law: this.law };
    let home = null, s;
    if (!path.length && core.deal === 0 && this.isNear(n)) ({ s, home } = game.near(rng, o));
    else s = game.init(rng, o);
    if (!path.length && !this.homes.has(n)) {
      if (home === null) {
        const sl = game.slots(s, PAL, core.v).filter(k => !k.hide);
        home = rng.pick(sl).id;
      }
      this.homes.set(n, home);
    }
    core.s = s;
  }

  /** The board at an address. Always the same object for the same address. */
  core(addr) {
    let c = this.cores.get(addr);
    if (c) return c;
    const type = this.typeOf(addr), game = GAMES[type];
    const level = this.level(addr);
    c = {
      addr, type, game, level, hard: clamp((level - this.land + 3) / 12),
      deal: 0, n: 0, ver: 1, over: null, touched: false, v: {}, kids: new Map(), seen: 0,
    };
    this.cores.set(addr, c);
    this.deal(c);
    const old = this.saved[addr];
    if (old && old.type === type) {
      Object.assign(c, { s: old.s, deal: old.deal, n: old.n, over: old.over, touched: true });
    }
    return c;
  }

  redeal(core) {
    core.deal++; core.n = 0; core.over = null; core.touched = true;
    core.v = { pass: core.v.pass }; this.deal(core); core.ver++;
  }

  /** The cell of spine board n that holds board n-1. */
  home(n) { if (!this.homes.has(n)) this.core(String(n)); return this.homes.get(n); }

  /** Where does cell `slot` of board `core` lead? Sometimes back to where you already are. */
  childAddr(core, slot) {
    const { n, path } = parse(core.addr);
    if (!path.length && n > 0 && this.home(n) === slot) return String(n - 1);
    const up = this.loopAt(core, slot);
    if (up) { let a = core.addr; for (let i = 1; i < up; i++) a = parentAddr(a); return a; }
    return core.addr + '-' + slot;
  }

  /** Strange loops: 0 for an ordinary cell, else how many boards up it leads (1 = this very board). */
  loopAt(core, slot) {
    const { n, path } = parse(core.addr);
    if (!path.length && ((n > 0 && this.home(n) === slot) || n < this.land)) return 0;
    if (!path.length && n === this.land) {
      if (!core.aleph) {
        const ids = slotsOf(core).map(k => k.id).filter(id => id !== this.home(n));
        core.aleph = new Rng(hash(this.seed + '/aleph')).pick(ids);
      }
      return core.aleph === slot ? 1 : 0;
    }
    const r = new Rng(hash(this.seed + '/' + core.addr + '-' + slot + '/loop'));
    return r.chance(.016) ? r.pick([1, 1, 1, 2, 2, 3]) : 0;
  }

  /** Child board, or null if it does not exist yet and `make` is false. */
  child(core, slot, make = true) {
    let c = core.kids.get(slot);
    if (c) return c;
    const addr = this.childAddr(core, slot);
    c = this.cores.get(addr);
    if (!c) { if (!make) return null; c = this.core(addr); }
    core.kids.set(slot, c);
    return c;
  }

  /** Board and cell that contain this one. */
  parent(core) {
    const addr = parentAddr(core.addr), i = core.addr.lastIndexOf('-');
    const p = this.core(addr);
    if (i >= 0) return { core: p, slot: core.addr.slice(i + 1) };
    // play on the outer board may have removed the cell this board sat in: move it to another
    const n = +core.addr + 1, ids = slotsOf(p).map(k => k.id);
    if (!ids.includes(this.home(n))) { this.homes.set(n, new Rng(hash(this.seed + '/home/' + n + p.ver)).pick(ids)); p.kids.clear(); }
    return { core: p, slot: this.home(n) };
  }

  exists(addr) {
    if (!/^\d{1,6}(-[a-z][a-z0-9]*)*$/.test(addr)) return false;
    const { n, path } = parse(addr);
    let c = this.core(String(n));
    for (const p of path) {
      if (!slotsOf(c).some(k => k.id === p)) return false;
      c = this.child(c, p);
    }
    return c.addr === addr;
  }

  prune(keep = 1400) {
    if (this.cores.size < keep * 1.5) return;
    const old = [...this.cores.values()].filter(c => !c.touched && c.addr.includes('-')).sort((a, b) => a.seen - b.seen);
    const drop = new Set(old.slice(0, this.cores.size - keep));
    for (const c of drop) this.cores.delete(c.addr);
    for (const c of this.cores.values()) for (const [k, v] of c.kids) if (drop.has(v)) c.kids.delete(k);
  }

  serialize(limit = 900) {
    const out = { ...this.saved };
    for (const c of this.cores.values()) if (c.touched) out[c.addr] = { type: c.type, s: c.s, deal: c.deal, n: c.n, over: c.over, t: c.seen };
    const keys = Object.keys(out);
    if (keys.length > limit) keys.sort((a, b) => (out[a].t || 0) - (out[b].t || 0)).slice(0, keys.length - limit).forEach(k => delete out[k]);
    return (this.saved = out);
  }
}
