// The labyrinth: an endless tree of boards with no outermost and no innermost.
//
// An address is a floor and a path: "7" is the 7th board of the spine, which
// contains board "6" in its home cell, which contains board "5", and so on out
// for ever. "7-c12-k3" is inside cell k3 of the board inside cell c12 of "7".
// Everything is derived from the seed, so a place is the same place for everyone.
// Boards are made only when somebody looks.

import { Rng, hash, palette, M } from './lib.js';
import { GAMES, FIRST, WEIGHTS, ROUNDS, WELL } from './games/index.js';
import { Well } from './descent.js';
import { pace, alone } from './pace.js';

const PAL = palette(M.lapis);
const slotsOf = c => c.game.slots(c.s, PAL, c.v);
const parse = addr => { const [n, ...path] = addr.split('-'); return { n: +n, path }; };
export const parentAddr = addr => {
  const i = addr.lastIndexOf('-');
  return i < 0 ? String(+addr + 1) : addr.slice(0, i);
};

/** Does a saved board still have every part that a board of its game has today? One that does not is dealt afresh. */
const kind = x => (Array.isArray(x) ? 'array' : typeof x);
const whole = (game, now, old) => {
  // null may stand where a thing was (the falling piece of a finished game), but not where a list or a number was
  if (!old || Object.keys(now).some(k => now[k] != null && kind(old[k]) !== kind(now[k]))) return false;
  try { game.status(old); return game.slots(old, PAL, {}).length > 0; } catch { return false; }
};

/** A board and all that lie around it by its address, from the outermost in. */
const way = addr => { const p = addr.split('-'); return p.map((_, i) => p.slice(0, i + 1).join('-')); };
const draw = (ids, weights, x) => { x *= weights.reduce((a, b) => a + b, 0); for (let i = 0; i < ids.length; i++) if ((x -= weights[i]) < 0) return ids[i]; return ids[0]; };

export class World {
  constructor({ seed = 'ur', law = 'mixed', intro = [], landing = null, saved = {}, stay = [] }) {
    this.stay = new Map(Array.isArray(stay) ? stay.map(a => [a, 0]) : stay instanceof Map ? stay : Object.entries(stay)); this.seed = seed; this.law = law; this.intro = intro; this.landing = landing;
    this.land = intro.length;            // the first board that is not one win away from done
    this.cores = new Map(); this.homes = new Map(); this.saved = saved; this.frame = 0;
    this.well = law === 'mixed' && landing ? new Well(this) : null;      // the one place with a bottom (descent.js)
  }

  game(type) { return type === 'well' ? WELL : GAMES[type]; }
  level(addr) { const p = parse(addr); return p.n - p.path.length; }
  /** How hard a board is dealt on this level. From where you come in it takes nine levels out to the hardest, three in to the easiest. */
  hard(type, level) { const n = level - this.land; return this.law === 'mixed' ? pace(type, (n + 3) / 12) : alone(type, n); }
  /** Another world just like this one, with these boards in it: to look at, and to try things in. */
  twin(saved) { return new World({ seed: this.seed, law: this.law, intro: this.intro, landing: this.landing, saved, stay: this.stay }); }

  pickType(addr, parent, round = this.round(addr)) {
    if (this.law !== 'mixed') return this.law;
    const r = new Rng(hash(this.seed + '/' + addr + '/type'));
    if (parent && r.chance(.14)) return parent;
    for (let i = round; i > 0; i--) if (this.taken(addr, i)) { const { ids, weights, salt } = ROUNDS[i - 1]; return draw(ids, weights, new Rng(hash(this.seed + '/' + addr + '/new' + salt)).f()); }
    return draw(FIRST, WEIGHTS, r.f());
  }
  /** Has one of the games of round i moved in here? The first boards out of the opening stay what they always were. */
  taken(addr, i) { return !(+addr <= this.land + 3) && new Rng(hash(this.seed + '/' + addr + '/late' + ROUNDS[i - 1].salt)).chance(ROUNDS[i - 1].share); }
  /** The games came in rounds (games/index.js), and which of them lies at an address depends on the round: 0 for the first eighteen. A board stays in the round it was played in or sent from. */
  round(addr) { return Math.min(this.stay.get(addr) ?? ROUNDS.length, ROUNDS.length); }
  keep(addr, round) { while (round < ROUNDS.length && !this.taken(addr, round + 1)) round++; if (round < ROUNDS.length && !this.well?.has(addr)) this.stay.set(addr, round); }
  /** More games may have come since this labyrinth was saved, in round `was`. Every board that was played, and all around it, stays the game it was: those are the addresses that have to be remembered. */
  settle(addrs, was) {
    const seen = new Set(), now = ROUNDS.length;
    for (const at of addrs) for (const a of way(at)) {
      if (seen.has(a) || this.well?.has(a)) continue; seen.add(a); const type = this.saved[a]?.type; let i = now;
      if (type) { if (this.typeOf(a) === type) continue; const up = a.includes('-') ? this.typeOf(parentAddr(a)) : undefined; while (i > 0 && this.pickType(a, up, i) !== type) i--; }
      else if (this.stay.has(a)) continue; else { while (i > was && !this.taken(a, i)) i--; i = i > was ? was : now; }
      this.stay.delete(a); this.keep(a, i);
    }
  }
  /** The way to a board as somebody else sees it: a figure for each board from the outermost in, the last standing for all that follow. Boards of one's own, and what lies around them, stay as they are. */
  sent(addr, rounds) { const mine = Object.keys(this.saved); way(addr).forEach((a, i) => { if (!mine.some(k => k === a || k.startsWith(a + '-'))) { this.stay.delete(a); this.keep(a, +(rounds[i] ?? rounds.at(-1) ?? 0)); } }); }
  rounds(addr) { return way(addr).map(a => this.round(a)).join('').replace(/(.)\1+$/, '$1'); }

  typeOf(addr) {
    const { n, path } = parse(addr);
    if (this.law !== 'mixed') return this.law; if (path.length && this.well?.has(addr)) return this.well.type(addr);
    if (path.length) return this.pickType(addr, this.cores.get(parentAddr(addr))?.type || this.typeOf(parentAddr(addr)));      // the same whether or not the board around it is in memory
    if (this.law === 'mixed' && n < this.intro.length) return this.intro[n];
    if (this.law === 'mixed' && n === this.land && this.landing) return this.landing;
    return this.pickType(addr);
  }

  // Outward boards one win from done come in runs, so that a win can cascade: mostly short ones, and in every third stretch of twelve floors a very long one.
  isNear(n) {
    if (n < this.land) return true;
    const i = n - this.land - 1, b = Math.floor(i / 12); if (i < 0) return false;
    return ((this.runs ||= new Map()).get(b) || this.runs.set(b, this.stretch(b)).get(b))[i % 12];
  }
  stretch(b) {
    if (!b) return [1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0].map(Boolean);      // the first ones are laid by hand: three boards wait for the first win a player earns alone
    const r = new Rng(hash(this.seed + '/run/' + b)), out = Array(12).fill(false); if (b % 3 === 2) { const n = r.range(7, 10), at = r.int(12 - n) + 1; return out.map((_, i) => i >= at && i < at + n); }
    for (let i = r.range(1, 3); i < 12; i += r.range(2, 4)) for (let n = r.pick([1, 1, 2, 2, 3]); n-- && i < 11; i++) out[i] = true;
    return out;
  }
  /** Is this a board that cannot be finished from its own floor? Never two of them around each other, and never after a new deal. */
  isSealed(addr) {
    if (this.well?.has(addr)) return false; const { n, path } = parse(addr), game = GAMES[this.typeOf(addr)]; if (!game.sealed || n <= this.land + 2 && !path.length || n <= this.land && this.law === 'mixed') return false;
    if (!path.length) return !((n - this.land) & 1) && !this.isNear(n) && new Rng(hash(this.seed + '/' + addr + '/sealed')).chance(.6);
    return new Rng(hash(this.seed + '/' + addr + '/sealed')).chance(.14) && !this.isSealed(parentAddr(addr));
  }

  deal(core) {
    if (this.well?.has(core.addr)) return this.well.deal(core);
    const { addr, game } = core;
    const { n, path } = parse(addr);
    const rng = new Rng(hash(`${this.seed}/${addr}/${core.deal}`));
    const o = { hard: core.hard, pure: this.law !== 'mixed', law: this.law };
    let home = null, s;
    if (!path.length && core.deal === 0 && this.isNear(n)) ({ s, home } = game.near(rng, o));
    else if (core.deal === 0 && this.isSealed(addr)) ({ s } = game.sealed(rng, o));
    else s = game.init(rng, o);
    if (!path.length && !this.homes.has(n)) {
      if (home === null) {
        const sl = game.slots(s, PAL, core.v).filter(k => !k.hide);
        home = game.home?.(s, o) ?? rng.pick(sl).id;      // some games know best where the floor below belongs
      }
      this.homes.set(n, home);
    }
    core.s = s;
  }

  /** The board at an address. Always the same object for the same address. */
  core(addr) {
    let c = this.cores.get(addr);
    if (c) return c;
    const type = this.typeOf(addr), game = this.game(type);
    const level = this.level(addr);
    c = {
      addr, type, game, level, hard: this.hard(type, level),
      deal: 0, n: 0, ver: 1, over: null, touched: false, v: {}, kids: new Map(), seen: 0,
      t: 0,            // when it was last played, by the clock on the wall
      owed: false,     // won, and the move this makes on the board around it has not been made yet
    };
    this.cores.set(addr, c);
    this.deal(c);
    const old = this.saved[addr];
    if (old && old.type === type && (!this.well?.has(addr) || this.well.mine(addr, old)) && whole(game, c.s, game.heal ? (old.s = game.heal(old.s)) : old.s)) {
      Object.assign(c, { s: old.s, deal: old.deal, n: old.n, over: old.over, touched: true, t: old.t || 0, owed: !!old.owed }); if (this.well?.of(c)?.hub) this.well.mend(c);
      if (old.home) this.homes.set(+addr, old.home);
    }
    return c;
  }

  /** Played just now. Always later than before, even if the clock on the wall has been put back. */
  stamp(core) { core.t = Math.max(Date.now(), core.t + 1); }

  redeal(core) {
    core.deal++; core.n = 0; core.over = null; core.owed = false; core.touched = true; this.stamp(core);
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
    const { n, path } = core.where ||= parse(core.addr);
    if (!path.length && ((n > 0 && this.home(n) === slot) || n < this.land)) return 0;
    if (!path.length && n === this.land) {
      if (!core.aleph) {
        const ids = slotsOf(core).map(k => k.id).filter(id => id !== this.home(n));
        core.aleph = new Rng(hash(this.seed + '/aleph')).pick(ids);
      }
      return core.aleph === slot ? 1 : 0;
    }
    if (this.well?.of(core)) return 0; const all = core.loops ||= new Map(); let up = all.get(slot);      // asked for every board in sight in every frame, and always the same
    if (up === undefined) { const r = new Rng(hash(this.seed + '/' + core.addr + '-' + slot + '/loop')); all.set(slot, up = r.chance(.016) ? r.pick([1, 1, 1, 2, 2, 3]) : 0); }
    return up;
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
    if (!ids.includes(this.home(n))) {
      const free = ids.filter(id => !this.saved[n + '-' + id] && !this.cores.get(n + '-' + id)?.touched);      // not where you have already played something else
      this.homes.set(n, new Rng(hash(`${this.seed}/home/${n}/${p.deal}/${p.n}`)).pick(free.length ? free : ids)); p.kids.clear();
    }
    return { core: p, slot: this.home(n) };
  }

  /** The chance a board has at this moment: the same whenever and however often it is asked. */
  rng(core) { return new Rng(hash(`${this.seed}/${core.addr}/${core.deal}/${core.n}`)); }
  /** What a win inside a cell does: a move on this board, or, if the board is lost, the way back. Null: nothing. */
  give(core, slot, ctx, s = core.s) { return this.well?.has(core.addr) ? this.well.give(core, slot, ctx, s, () => this.yield(core, slot, ctx, s)) : this.yield(core, slot, ctx, s); }
  yield(core, slot, ctx, s) { const { game, over } = core; return over === 'won' || over && !game.wound ? null : game[over && game.revive ? 'revive' : 'boon'](s, this.stands(core, slot), ctx); }
  /** The cell a win out of this one counts in. Nearly always itself, and a game knows what to do for a man who has been taken since. But a board that was dealt again may never have had such a cell: then another, the same until it moves on. */
  stands(core, slot) {
    const now = slotsOf(core); if (now.some(k => k.id === slot)) return slot;
    const at = core.deal + '/' + core.try; if (core.first?.at !== at) { const c = { ...core, v: {} }; this.deal(c); core.first = { at, ids: new Set(slotsOf(c).map(k => k.id)) }; } if (core.first.ids.has(slot)) return slot;
    const { game, over } = core, ids = this.rng(core).shuffle(now.filter(k => !k.hide).map(k => k.id));
    return ids.find(id => { const s = JSON.parse(JSON.stringify(core.s)); return game[over && game.revive ? 'revive' : 'boon'](s, id, { rng: this.rng(core), v: {}, now: 0, level: core.level, sound() {}, say() {} }) !== null; }) ?? ids[0] ?? slot;
  }
  /** What a win inside a cell would do, in words. */
  stake(core, slot) { return core.game.stake(core.s, this.stands(core, slot)); }
  /** Would a win inside this cell finish the board? Tried on a copy, and remembered for as long as nothing changes. A lost board never: such a win brings it back, and the rest is yours to do. */
  loaded(core, slot) {
    if (core.over) return false; const k = core.sure?.ver === core.ver ? core.sure : (core.sure = { ver: core.ver, cells: new Map() }); let is = k.cells.get(slot);
    if (is === undefined) { try { const s = JSON.parse(JSON.stringify(core.s)); is = this.give(core, slot, { rng: this.rng(core), v: {}, now: 0, level: core.level, sound() {}, say() {} }, s) !== null && core.game.status(s) === 'won'; } catch (e) { is = false; console.error(core.type, e); } k.cells.set(slot, is); }
    return is;
  }

  /** A won board whose move was never made, because the page went away in the middle of it. */
  debt() {
    for (const a in this.saved) if (this.saved[a].owed) { const c = this.core(a), { core: u, slot } = this.parent(c); if (c.owed && slotsOf(u).some(k => k.id === slot)) return c; }
    return null;
  }

  /** Called by the engine in every frame. */
  follow(e) { this.well?.follow(e); }

  /** Is this one of its cells, once everything on it has come to rest? */
  has(core, slot) { return slotsOf(core).some(k => k.id === slot) && (!this.well || this.well.open(core, slot)); }

  exists(addr) {
    if (!/^\d{1,6}(-[a-z][a-z0-9]*)*$/.test(addr)) return false;
    const { n, path } = parse(addr);
    let c = this.core(String(n));
    for (const p of path) {
      if (!this.has(c, p)) return false;
      c = this.child(c, p);
    }
    return c.addr === addr;
  }

  /** Forget boards nobody has touched or seen for a while. here: the boards you are inside of. */
  prune(here = [], keep = 1400) {
    if (this.cores.size < keep * 1.5) return;
    const stay = new Set(), hold = a => { for (; !stay.has(a); a = parentAddr(a)) { stay.add(a); if (!a.includes('-')) return; } };
    for (const c of here) hold(c.addr);
    for (const c of this.cores.values()) if (c.touched || !c.addr.includes('-')) hold(c.addr);
    const old = [...this.cores.values()].filter(c => !stay.has(c.addr)).sort((a, b) => a.seen - b.seen);
    const drop = new Set(old.slice(0, this.cores.size - keep));
    for (const c of drop) this.cores.delete(c.addr);
    for (const c of this.cores.values()) for (const [k, v] of c.kids) if (drop.has(v)) c.kids.delete(k);
  }

  serialize(limit = 900) {
    for (const a in this.saved) if (this.well && (a === this.well.at || this.law === 'day' && !a.includes('-') && this.cores.has(a))) this.well.meet(this.saved[a], a);
    const out = { ...this.saved };
    for (const c of this.cores.values()) if (c.touched && !(out[c.addr]?.t > c.t))      // unless another page has played it since
      out[c.addr] = { type: c.type, s: c.s, deal: c.deal, n: c.n, over: c.over, t: c.t, ...(c.owed && { owed: true }), ...(this.well?.has(c.addr) && { keep: true, try: c.try || 0 }), ...(!c.addr.includes('-') && { home: this.homes.get(+c.addr) }) };
    const keys = Object.keys(out).filter(k => !this.well?.has(k) || this.well.mine(k, out[k]) || !delete out[k]);      // boards of a descent that is over are gone, whoever still remembers them
    const age = k => (out[k].owed || out[k].keep ? Infinity : out[k].t || 0); if (keys.length > limit) keys.sort((a, b) => age(a) - age(b) || 0).slice(0, keys.length - limit).forEach(k => delete out[k]);
    return (this.saved = out);
  }
}
