// The descent: the one part of the labyrinth that has a bottom.
//
// A well lies in one cell of the board where everybody starts. It has a shaft for each game. A shaft is an ordinary piece of labyrinth, boards
// inside boards, but it is so many floors deep, and under its lowest board lies a tablet. Going down is easy, for you may fall through any cell
// at any time. Coming up is the work: the tablet rises only through boards that are won. A board you win before you go under it holds out
// three gifts. A board you leave open is helped by every win below it, and then it holds out none. You have three lamps, fewer once many tablets are home, and a lost board puts one out until you win it back.
//
// Everything about a descent is kept in the board of the well itself (hub.s), and everything else is derived from it and from the address.
import { Rng, hash, clamp, lerp, palette, scaleOf, M } from './lib.js';
import { GAMES, FIRST, WEIGHTS } from './games/index.js';
import { pace } from './pace.js';

const PAL = palette(M.slate), B = 1000;
const up = a => a.slice(0, a.lastIndexOf('-')), last = a => a.slice(a.lastIndexOf('-') + 1);
const matrix = k => k.m || [k.s / B, 0, 0, k.s / B, k.x, k.y];
const quiet = (rng, level) => ({ rng, v: {}, now: 0, level, sound() {}, say() {} });
/** Somebody sits on the other side of these. */
const AGAINST = new Set(['ur', 'chess', 'mancala', 'tictactoe', 'reversi', 'four']);
/** Whose own moves are thought over so long that you would see the light stand still. */
const DEEP_IN_THOUGHT = new Set(['chess', 'fifteen', 'pegs', 'reversi']);
const SPAN = 3500;      // how much of a board on a clock the knife takes back, in ms

/** The gifts. again: may be found more than once. at: how many tablets must be home before it lies in the well. */
export const GIFTS = {
  oil: { name: 'A flask of oil', short: 'Oil', does: 'One more lamp burns.', again: true, at: 0 },
  reeds: { name: 'A bundle of reeds', short: 'Reeds', does: 'You have four more hints.', again: true, at: 0 },
  wine: { name: 'A jar of wine', short: 'Wine', does: 'Whoever plays against you plays worse.', at: 0 },
  sand: { name: 'Soft sand', short: 'Soft sand', does: 'The boards you play alone are easier.', at: 0 },
  bread: { name: 'A loaf of bread', short: 'Bread', does: 'Every new board begins as if you had already won inside it once.', at: 0 },
  knife: { name: 'A scribe’s knife', short: 'Knife', does: 'Three times, you can take back your last move.', at: 1 },
  beads: { name: 'A string of beads', short: 'Beads', does: 'When a lost board comes back, a lamp that was out for good burns again.', at: 2 },
  shell: { name: 'A shell', short: 'Shell', does: 'A win inside a cell echoes in a second cell.', at: 3 },
  scales: { name: 'A pair of scales', short: 'Scales', does: 'A draw counts as a win.', at: 4 },
  honey: { name: 'A pot of honey', short: 'Honey', does: 'Every board you win brings you a hint.', at: 5 },
  thread: { name: 'A ball of thread', short: 'Thread', does: 'The boards inside a lost board are almost done already.', at: 6 },
};
const DEEP = 3;      // so many tablets open the shaft that has no bottom
const slotOf = id => (/^\d/.test(id) ? 'g' + id : id), gameOf = slot => (GAMES[slot] ? slot : slot.slice(1));

export class Well {
  constructor(world) { this.world = world; this.memo = new Map(); this.vers = 1; this.pressed = null; this.ended = new Set(); this.told = new Set(); }      // descents that another window has ended, and those it has gone on with

  /* ---------- where things are ---------- */
  /** The well lies in a cell of the first open board: always the same one, unless you have already played something else there. */
  get addr() {
    if (this.at) return this.at; const w = this.world, top = String(w.land), core = w.core(top); for (const id of ['c0', 'c1']) w.loopAt(core, id);      // so that it knows which of its cells holds itself
    const taken = Object.keys(w.saved).filter(a => a.startsWith(top + '-')), old = taken.find(a => w.saved[a].type === 'well' && a.split('-').length === 2); if (old) return (this.at = old);
    const free = core.game.slots(core.s, PAL, core.v).map(k => k.id).filter(id => id !== w.home(w.land) && id !== core.aleph), clean = free.filter(id => !taken.some(a => (a + '-').startsWith(`${top}-${id}-`)));
    return (this.at = `${top}-${['c5', 'c6', 'c9'].find(id => clean.includes(id)) || clean[0] || free[0]}`);
  }
  get hub() { return this.world.core(this.addr); }
  /** Is this address the well or something inside it? */
  has(addr) { return addr.startsWith(this.world.land + '-') && (addr + '-').startsWith(this.addr + '-'); }
  /** null, or { hub } for the well itself, or { shaft, d } for a board on floor d of a shaft. */
  where(addr) {
    if (!this.has(addr)) return null; const path = addr.slice(this.addr.length + 1); if (!path) return { hub: true };
    const all = path.split('-'); return { shaft: all[0], d: all.length, top: `${this.addr}-${all[0]}` };
  }
  of(core) { return core.deep !== undefined ? core.deep : (core.deep = this.where(core.addr)); }
  get size() { return FIRST.length; }
  /* what the days (day.js) do in their own way */
  /** The board that remembers the descents of this shaft. */
  hubOf(shaft) { return this.hub; }
  book(shaft) { return this.hubOf(shaft).s; }
  topOf(shaft) { return `${this.hubOf(shaft).addr}-${shaft}`; }
  /** The game a shaft is named after, and the games that may lie in it. */
  named(shaft) { return shaft === 'deep' ? null : gameOf(shaft); }
  called(shaft) { const id = this.named(shaft); return id ? CALLED[id] || GAMES[id].name : ''; }
  games(shaft) { return [FIRST, WEIGHTS]; }
  /** Does this gift lie in the well yet? */
  found(gift) { return GIFTS[gift].at <= this.home; }
  get home() { return Object.keys(this.hub.s.tablets).length; }      // how many tablets are up

  /* ---------- a descent ---------- */
  floors(T) { return T < 1 ? 3 : T < 2 ? 4 : T < 5 ? 5 : T < 10 ? 6 : 7; }
  /** The oil runs low as the well fills up. The shaft without a bottom has its own. */
  lamps(T) { return T < 6 ? 3 : T < 12 ? 2 : 1; }
  plan(shaft) {
    const T = this.home; return { floors: shaft === 'deep' ? 0 : this.floors(T), T, cap: shaft === 'deep' ? 3 : this.lamps(T), out: 0, dead: [], hints: 3, knife: 0, gifts: [], got: {}, offers: {}, tablet: false, over: false, best: 0, won: 0, paid: '' };
  }
  /** The descent in a shaft. One that has not begun is still as it would be if you began it now. */
  run(shaft) {
    const r = this.book(shaft).runs[shaft]; if (r) return r; const k = shaft + this.home; if (this.planned?.k !== k) this.planned = { k, r: this.plan(shaft) }; return this.planned.r;
  }
  begin(shaft) { const s = this.book(shaft); if (!s.runs[shaft]) { s.runs[shaft] = this.plan(shaft); this.note(s.runs[shaft]); } return s.runs[shaft]; }
  lit(r) { return Math.max(0, r.cap - r.out - r.dead.length); }
  /** Something about a descent has changed: write it down. */
  note(r, h = r?.day ? this.hubOf(r.day) : this.hub) { if (r) r.t = Math.max(Date.now(), (r.t || 0) + 1); h.touched = true; h.ver++; this.world.stamp(h); }
  /** The well has just been read from memory. What it says of lamps has to agree with the boards that lie in it. */
  mend(hub, only) {
    const s = hub.s, all = Object.entries(this.world.saved); for (const k of ['tablets', 'runs', 'tries']) s[k] ||= {};
    for (const shaft of only ? [only] : Object.keys(s.runs)) { const r = s.runs[shaft], top = `${hub.addr}-${shaft}`; if (!r.over) r.dead = all.filter(([a, b]) => b.over === 'lost' && (a + '-').startsWith(top + '-') && (b.try || 0) === (s.tries[shaft] || 0)).map(x => x[0]); }
  }
  /** Another window has written its own story of the well. Nothing that either has brought up is lost; of each descent the later telling counts. */
  meet(old) {
    const h = this.hub, s = h.s, o = old.s; if (!h.touched || !o?.tablets || old.t <= (this.met || 0)) return; if (old.t >= h.t) h.t = old.t + 1; this.met = h.t; const was = JSON.stringify([s.tablets, s.runs, s.tries, s.deep]), T = this.home;
    for (const k in o.tablets) { const a = s.tablets[k], b = o.tablets[k]; s.tablets[k] = a ? { lamps: Math.max(a.lamps, b.lamps), floors: Math.max(a.floors, b.floors), at: Math.min(a.at, b.at) } : b; } s.deep = Math.max(s.deep || 0, o.deep || 0);
    for (const k of new Set([...Object.keys(o.runs), ...Object.keys(o.tries)])) {
      const a = this.try(k), b = o.tries[k] || 0, r = o.runs[k]; if (b < a) continue; if (b === a && !(r && (r.t || 0) > (s.runs[k]?.t || 0))) continue;
      if (b > a && s.runs[k]) this.ended.add(k); s.tries[k] = b; if (r) { s.runs[k] = r; this.told.add(k); } else delete s.runs[k];
    }
    if (JSON.stringify([s.tablets, s.runs, s.tries, s.deep]) === was) return; this.planned = null; this.memo.clear(); h.ver++; this.world.stamp(h); if (this.home !== T) this.fresh();
  }
  /** Every shaft that has not been begun is another one now. */
  fresh() { const w = this.world, s = this.hub.s; for (const k in GAMES) if (!s.runs[slotOf(k)] && !this.ended.has(slotOf(k))) { const a = `${this.addr}-${slotOf(k)}`; this.forget(a); if (!w.cores.get(a)?.touched) w.cores.delete(a); } this.hub.kids.clear(); }
  try(shaft) { return this.book(shaft).tries[shaft] || 0; }

  /* ---------- what lies where ---------- */
  type(addr) {
    const at = this.where(addr); if (at.hub) return 'well'; const all = this.types(addr, at); return all[all.length - 1];
  }
  types(addr, at = this.where(addr)) {
    const { shaft, d } = at, r = this.run(shaft), k = `${this.try(shaft)}/${r.floors}/${addr}`, was = this.memo.get(k); if (was) return was;
    const above = d > 1 ? this.types(up(addr)) : [], own = this.named(shaft); let type = own;
    if (!own || d > 1 && d !== r.floors) {
      const not = new Set(above.slice(-8)); if (d < r.floors) not.add(own); const rng = new Rng(hash(`${this.world.seed}/${k}/type`)), [all, weights] = this.games(shaft), ids = all.filter(id => !not.has(id)), w = id => weights[all.indexOf(id)];
      let x = rng.f() * ids.reduce((a, id) => a + w(id), 0); type = ids[ids.length - 1]; for (const id of ids) if ((x -= w(id)) < 0) { type = id; break; }
    }
    const all = [...above, type]; if (this.memo.size > 6000) this.memo.clear(); this.memo.set(k, all); return all;
  }
  /** The gifts that count on a board: those you have, and those you would take on the way to it. */
  gifts(addr, at = this.where(addr)) {
    const r = this.run(at.shaft), out = [...r.gifts], path = addr.split('-'); let a = at.top;
    for (let i = path.length - at.d + 1, d = 1; i < path.length; i++, d++) { const g = r.got[d] === undefined && r.offers[a]?.find(o => o[0] === path[i]); if (g) out.push(g[1]); a += '-' + path[i]; }
    return out;
  }
  /** Inside a lost board everything is easier, for you are there to save it. */
  rescue(addr, at) { if (at.d < 2) return false; const p = this.world.core(up(addr)); return !!p.over && p.over !== 'won'; }
  /** How hard a board of the well should be, by the measure that is the same for every game (pace.js), and what its game is dealt with for that. */
  hard(type, addr, at) { return pace(type, this.steep(type, addr, at)); }
  steep(type, addr, at = this.where(addr)) {
    const { shaft, d } = at, r = this.run(shaft), q = Math.min(1, r.T / 17), g = this.gifts(addr, at), low = .02 + .2 * q, high = .3 + .45 * q;
    let h = shaft === 'deep' ? Math.min(.8, .04 + .055 * (d - 1)) : d > r.floors ? high - .15 * (d - r.floors) : lerp(low, high, r.floors > 1 ? (d - 1) / (r.floors - 1) : 1);
    if (g.includes(AGAINST.has(type) || GAMES[type].against ? 'wine' : 'sand')) h -= .28; if (this.rescue(addr, at)) h -= g.includes('thread') ? 1 : .22; return clamp(h, 0, .85);
  }
  /** Deals a board of the well. */
  deal(core) {
    const at = this.of(core), { game, addr } = core; core.ver = ++this.vers; if (at.hub) { core.s = game.init(); return; }
    core.try = this.try(at.shaft); core.hard = this.hard(core.type, addr, at); const rng = new Rng(hash(`${this.world.seed}/${addr}/${core.try}/${core.deal}`)); let s = game.init(rng, { hard: core.hard, pure: false, law: 'mixed' });
    const g = this.gifts(addr, at), kept = g.includes('thread') && this.rescue(addr, at);
    for (let i = (g.includes('bread') ? 1 : 0) + (kept ? 2 : 0), up = 0; i > 0;) {      // one twist from the end nothing can be done in advance: then a board that is a little further off, and that helped along
      const t = this.help(game, s, rng, core.level); if (t || kept || up > 2) { s = t || s; i--; } else s = game.init(rng, { hard: Math.min(1, core.hard + .12 * ++up), pure: false, law: 'mixed' });
    }
    core.s = s;
  }
  /** One win inside, made in advance: anywhere, as long as something is left to do. */
  help(game, s, rng, level) {
    const ids = rng.shuffle(game.slots(s, PAL, {}).filter(k => !k.hide).map(k => k.id)).slice(0, 8);
    for (const id of ids) { const t = JSON.parse(JSON.stringify(s)); try { if (game.boon(t, id, quiet(rng, level)) !== null && !game.status(t) && JSON.stringify(t) !== JSON.stringify(s)) return t; } catch { /* not in this cell */ } }
    return null;
  }
  /** A move from below. With the shell it is made in a second cell as well. */
  give(core, slot, ctx, s, give) {
    const at = this.of(core); if (at.hub) return null; const was = core.over, said = give(); if (said === null || was || !this.run(at.shaft).gifts.includes('shell') || core.game.status(s)) return said;
    const ids = ctx.rng.shuffle(core.game.slots(s, PAL, {}).filter(k => !k.hide && k.id !== slot).map(k => k.id)).slice(0, 6), mine = JSON.stringify(s);
    for (const id of ids) {
      const t = JSON.parse(mine); try { if (core.game.boon(t, id, quiet(ctx.rng, core.level)) === null || JSON.stringify(t) === mine || core.game.status(t) === 'lost') continue; } catch { continue; }
      for (const k in s) if (!(k in t)) delete s[k]; Object.assign(s, t); return said + ' The shell answers, and it happens in a second cell.';
    }
    return said;
  }
  /** Does a saved board belong to the descent you are on? */
  mine(addr, old) { const at = this.where(addr); return at.hub || !!this.book(at.shaft).runs[at.shaft] && (old.try || 0) === this.try(at.shaft); }
  /** Boards nobody has touched, dealt before something changed: they will be dealt again when they are next looked at. */
  forget(top, all = false) {
    const w = this.world, gone = new Set(); for (const c of w.cores.values()) if (c.addr.startsWith(top + '-') && (all || !c.touched)) gone.add(c);
    if (!gone.size) return; for (const c of gone) w.cores.delete(c.addr); for (const c of w.cores.values()) for (const [k, v] of c.kids) if (gone.has(v)) c.kids.delete(k);
  }

  /* ---------- gifts ---------- */
  /** The gift in a cell of this board, if one still lies there. */
  gift(core, slot) {
    const at = core.over === 'won' && this.of(core); if (!at || at.hub) return null; const r = this.book(at.shaft).runs[at.shaft]; if (!r || r.tablet || r.got[at.d] !== undefined) return null;
    return r.offers[core.addr]?.find(o => o[0] === slot)?.[1] || null;
  }
  /** Has a board inside this one been won? Then the way goes on from there, and this one was helped instead of rewarded. */
  helped(core) { for (const c of this.world.cores.values()) if (c.over === 'won' && up(c.addr) === core.addr) return true; return false; }
  offers(core) { const at = this.of(core), r = at && !at.hub && this.book(at.shaft).runs[at.shaft]; return core.over === 'won' && r && !r.tablet && r.got[at.d] === undefined && r.offers[core.addr] || []; }
  /** Three gifts on a board that has just been won: in cells that lie well apart, over different games, and one of them over a board you have already begun, if there is one. */
  offer(core) {
    const at = this.of(core), r = this.run(at.shaft), w = this.world; if (r.tablet || r.got[at.d] !== undefined || r.offers[core.addr] || r.floors && at.d >= r.floors || this.helped(core)) return;
    const rng = new Rng(hash(`${w.seed}/${core.addr}/${core.try}/gifts`)), pool = Object.keys(GIFTS).filter(g => this.found(g) && (GIFTS[g].again || !r.gifts.includes(g))), begun = [];
    let cells = core.game.slots(core.s, PAL, core.v).filter(k => !k.hide).map(k => { const m = matrix(k); return { id: k.id, x: m[0] * 500 + m[2] * 500 + m[4], y: m[1] * 500 + m[3] * 500 + m[5], s: scaleOf(m), type: w.typeOf(`${core.addr}-${k.id}`) }; });
    const big = Math.max(...cells.map(c => c.s)); cells = cells.filter(c => { const k = w.cores.get(`${core.addr}-${c.id}`); if (k?.touched) begun.push(c); return c.s > big * .55; });
    let best = null, most = -1; const n = Math.min(3, pool.length, cells.length);
    for (let i = 0; i < 90; i++) {
      const t = rng.shuffle([...cells]).slice(0, n); if (begun.length) { const k = begun[begun.length - 1]; if (!t.includes(k)) t[0] = k; }
      const far = Math.min(...t.flatMap((a, j) => t.slice(j + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y))), 900), v = 700 * new Set(t.map(c => c.type)).size + Math.min(far, 420); if (v > most) { most = v; best = t; }
    }
    // the same gifts for everybody who comes this way with the same things in the bag
    const what = new Rng(hash(`${w.seed}/${core.addr}/${core.try}/${r.gifts}/what`)).shuffle(pool); if (!r.gifts.includes('oil') && this.lit(r) < 2 && !what.slice(0, n).includes('oil')) what.unshift('oil');      // where it is nearly dark there is always oil
    // over the lowest floor nothing that is only good for a game other than the one that lies there
    if (at.d === r.floors - 1) { const idle = (c, g) => g === (AGAINST.has(c.type) || GAMES[c.type].against ? 'sand' : 'wine'); best.forEach((c, i) => { if (!idle(c, what[i])) return; const j = what.findIndex((g, j) => !idle(c, g) && (j >= n || !idle(best[j], what[i]))); if (j >= 0) [what[i], what[j]] = [what[j], what[i]]; }); }
    r.offers[core.addr] = best.map((c, i) => [c.id, what[i]]); for (const c of best) this.renew(core, c.id); this.note(r);
  }
  /** What lies under this cell is dealt again, unless you have been there. */
  renew(core, slot) { const a = `${core.addr}-${slot}`, c = this.world.cores.get(a); if (c?.touched) return this.forget(a); this.forget(a); if (c) { this.world.cores.delete(a); core.kids.delete(slot); } }
  take(e, core, slot, r, d) {
    const id = r.offers[core.addr].find(o => o[0] === slot)[1]; r.got[d] = id; for (const a in r.offers) if (this.where(a).d === d) delete r.offers[a]; r.gifts.push(id); if (id === 'oil') r.cap++; if (id === 'reeds') r.hints += 4; if (id === 'knife') r.knife = 3;
    for (const k of [...core.kids.keys()]) if (k !== slot) this.renew(core, k); core.ver++; this.note(r);
    e.hooks.sound?.('gift', core.level); e.hooks.say?.(`${GIFTS[id].name}. ${GIFTS[id].does}`, false, 5200); return id;
  }

  /* ---------- what happens to a board, told by the engine ---------- */
  judge(core, st) { const at = this.of(core); return st === 'draw' && at && !at.hub && this.run(at.shaft).gifts.includes('scales') ? 'won' : st; }
  won(core) {
    const at = this.of(core); if (!at || at.hub || this.ended.has(at.shaft)) return; const r = this.begin(at.shaft); r.won++; (r.rose ||= {})[at.d] = 1; r.best = Math.max(r.best, at.d); this.revived(core, r);
    if (r.gifts.includes('honey')) r.hints++; if (at.shaft === 'deep') this.hub.s.deep = Math.max(this.hub.s.deep, at.d); if (at.d === r.floors) r.tablet = true; else this.offer(core); this.note(r);
  }
  /** Lost: a lamp goes out. In the dark it is the end. */
  lost(core, e) {
    const at = this.of(core); if (!at || at.hub || core.over === 'draw' || this.ended.has(at.shaft)) return; const r = this.begin(at.shaft), dark = !this.lit(r);
    (r.fell ||= {})[at.d] = (r.fell[at.d] || 0) + 1; if (dark) { r.over = true; r.to = at.d; } else { r.dead.push(core.addr); this.forget(core.addr); e.hooks.sound?.('out', core.level, { k: this.lit(r) }); } this.note(r);
  }
  /** A lost board goes on: its lamp burns again. by: it was won back from inside. */
  back(core, by) {
    const at = this.of(core); if (!at || at.hub) return; const r = this.run(at.shaft); if (this.revived(core, r) && by && r.gifts.includes('beads') && r.out) r.out--; this.forget(core.addr); this.note(r);
  }
  revived(core, r) { const i = r.dead.indexOf(core.addr); if (i >= 0) r.dead.splice(i, 1); return i >= 0; }

  /* ---------- the way up ---------- */
  /** A board has been won, and this one lies around it. 'stay': the win stays below. 'pass': the tablet goes on up through a board that is won. 'home': it has come up. undefined: the win makes its move, as everywhere. */
  next(core, above) {
    const at = this.of(core); if (!at || at.hub) return; const r = this.run(at.shaft), u = this.of(above);
    if (u.hub) return r.tablet ? 'home' : 'stay'; if (above.over === 'won') return r.tablet ? 'pass' : 'stay'; return core.owed ? undefined : 'stay';
  }
  carries(core) { const at = this.of(core); return !!at && !at.hub && this.run(at.shaft).tablet; }
  /** Does the tablet wait here to be taken further up? */
  due(core) {
    const at = this.of(core); if (!at || at.hub || core.over !== 'won') return false; if (core.owed) return true; const above = this.world.core(up(core.addr)); return ['pass', 'home'].includes(this.next(core, above));
  }
  /** The lowest board won under this one, by a way on which every board is won. */
  lowest(core) {
    const all = [...this.world.cores.values()].filter(c => c.over === 'won' && c.addr.startsWith(core.addr + '-')), won = new Set(all.map(c => c.addr)); let best = core;
    const whole = a => { for (; a !== core.addr; a = up(a)) if (!won.has(a)) return false; return true; };
    for (const c of all) if (whole(c.addr) && (this.of(c).d - this.of(best).d || c.t - best.t) > 0) best = c; return best;
  }
  /** The end of a descent: the shaft is dealt anew. */
  end(shaft) {
    const s = this.book(shaft), w = this.world, top = this.topOf(shaft); s.tries[shaft] = this.try(shaft) + 1; delete s.runs[shaft]; this.planned = null; this.memo.clear();
    for (const a in w.saved) if (a === top || a.startsWith(top + '-')) delete w.saved[a];
    this.forget(top, true); w.cores.delete(top); this.fresh(); this.note();      // with one more tablet home, every shaft that has not been begun is another one
  }
  /** The tablet is set in its place. Returns what there is to say. */
  deliver(slot) {
    const h = this.hub, s = h.s, r = s.runs[slot], T = this.home, first = !s.tablets[slot], was = s.tablets[slot]; s.tablets[slot] = { lamps: Math.max(this.lit(r), was?.lamps || 0), floors: Math.max(r.floors, was?.floors || 0), at: was?.at ?? T };
    this.end(slot); const n = this.home, deeper = this.floors(n) > this.floors(T), less = this.lamps(n) < this.lamps(T), news = first && Object.values(GIFTS).find(g => g.at === n);
    return [`The tablet of ${CALLED[gameOf(slot)]} is home.`, news ? `${news.name} lies in the well from now on.` : '', first && n === DEEP ? 'And in the middle of the well a lid has moved. That shaft has no bottom.' : '', first && deeper ? `Every other shaft is ${floorsOf(this.floors(n))} deep now.` : '', first && less ? `The oil is running low. From now on you go down with ${this.lamps(n) === 1 ? 'one lamp' : 'two lamps'}.` : '', first && n === FIRST.length ? 'It was the last one.' : ''].filter(Boolean).join(' ');
  }

  /* ---------- the last tablet ---------- */
  /** Is this the well, and is every tablet home? */
  full(core) { return !!this.of(core)?.hub && core.over === 'won'; }
  /** A board as it would be if wins kept coming up into it until it was won. Every step is one that a win inside, or a player, could make. */
  filled(core) { const f = this.fill(core); let r; do r = f.next(); while (!r.done); return r.value; }
  /** The same a step at a time: whoever has time to spare may stop between two of them. */
  *fill(core) {
    const g = core.game, rng = new Rng(hash(`${this.world.seed}/${core.addr}/${core.deal}/filled`)), ctx = quiet(rng, core.level);
    for (let round = 0; round < 6; round++) {
      const s = JSON.parse(JSON.stringify(core.s));
      try {
        for (let i = 0; i < 160; i++) {
          yield; const st = g.status(s); if (st === 'won') return s; const ids = rng.shuffle(g.slots(s, PAL, {}).filter(k => !k.hide).map(k => k.id));
          if (st) { if (!g.wound) break; (g.revive || g.boon).call(g, s, g.wound(s) || ids[0], ctx); continue; }
          if (ids.slice(0, 12).some(id => g.boon(s, id, ctx) !== null) && (i % 3 < 2 || DEEP_IN_THOUGHT.has(core.type)) || g.status(s)) continue;
          const a = g.auto(s, rng); if (a) g.act(s, a, ctx); for (let k = 0; k < 30 && g.pending?.(s) && !g.status(s); k++) g.step(s, ctx);
        }
      } catch (e) { console.error(core.type, e); }
    }
    return null;
  }

  /* ---------- at every moment ---------- */
  /** Called by the engine in every frame. */
  follow(e) {
    const p = e.cam.place; if (!p) return; const w = this.world, at = this.of(p.core), r = at && !at.hub && this.book(at.shaft).runs[at.shaft], want = r && !this.lit(r) ? .5 : 1, d = w.dim ?? 1;
    if (Math.abs(want - d) > .003) { w.dim = e.reduced ? want : d + (want - d) * .05; e.touch(60); } else w.dim = want;
    if (this.ended.size && e.settled && !e.lock) { if (at && this.ended.has(at.shaft)) return void this.perish(e, at.shaft, true); for (const k of this.ended) { const a = this.topOf(k); this.forget(a, true); w.cores.delete(a); } this.ended.clear(); this.hub.kids.clear(); }
    if (this.told.size && !e.cam.slot && !e.lock) for (const k of this.told) if (at?.shaft !== k) { const a = this.topOf(k); this.told.delete(k); w.serialize(); this.forget(a, true); w.cores.delete(a); this.hub.kids.clear(); if (this.book(k).runs[k]) this.mend(this.hubOf(k), k); }
    if (!r || !e.settled || e.lock) return; if (r.over) this.perish(e, at.shaft); else if (this.due(p.core)) e.cascade(e.lit);
  }
  /** The camera has come to rest on a board. */
  arrive(e, p) {
    const at = this.of(p.core); if (!at || at.hub || this.ended.has(at.shaft)) return; const r = this.begin(at.shaft), above = p.up?.core;
    if (above && !r.tablet && !r.over && at.d > 1 && above.addr === up(p.core.addr) && this.gift(above, p.slot)) this.take(e, above, p.slot, r, at.d - 1);
    if (!p.core.touched) { p.core.touched = true; this.world.stamp(p.core); } const s = this.book(at.shaft); if (s.last !== p.core.addr) { s.last = p.core.addr; this.note(r); }      // you have been here: from now on it stays as it is
  }
  /** The last light is out. other: it went out in another window, or the tablet came home there. */
  async perish(e, shaft, other) {
    const trip = e.trip, gone = () => trip !== e.trip, { best } = this.run(shaft); e.lock = true; e.brisk = false; e.lockedAt = e.now; e.soon = [];
    try {
      await e.lit; if (gone()) return; if (!other) e.hooks.sound?.('dark', e.cam.place.core.level); e.hooks.say?.(other ? 'This descent has ended in another window.' : 'That was the last light. The dark carries you up.', true); await e.wait(2300); if (gone()) return;
      const n = this.of(e.cam.place.core).d; await e.climb(n, clamp(1100 + 520 * n, 1600, 5200)); if (gone()) return; if (other) return void e.hooks.change?.(this.hub); this.end(shaft); e.hooks.change?.(this.hub);
      e.hooks.say?.(this.after(shaft, best), false, 7000);
    } finally { if (!gone()) { e.lock = e.brisk = false; e.hooks.settled?.(e.cam.place, 0); } }
  }

  /** What there is to say when the dark has carried you up. */
  after(shaft, best) {
    const name = this.called(shaft); return name ? `${best ? `You had won ${best === 1 ? 'the first floor' : `floors down to the ${ORD[best] || best + 'th'}`}. ` : ''}The tablet of ${name} still lies there, under new boards.` : best ? `You came through ${best} ${best === 1 ? 'floor' : 'floors'} of the shaft without a bottom.` : 'The shaft is as deep as before.';
  }

  /* ---------- hands ---------- */
  /** What a hand means on a board of the well. true or false: done, or not. undefined: play as anywhere. */
  play(e, core, a) {
    const at = this.of(core); if (!at) return; const tap = a.type === 'tap';
    if (at.hub || core.over === 'won') { if (tap && a.slot && this.open(core, a.slot)) { e.dive(a.slot); return true; } if (tap && a.slot) e.hooks.say?.(this.closed(core, a.slot), false, 4600, core); return tap && !!a.slot; }
    if (core.over && core.over !== 'draw') {      // nothing here is dealt again by accident
      const w = e.wound(core); if (tap && w && (a.slot === w || e.beside(core, w, a.x, a.y)) || core.game.undo?.(a)) return; if (tap || a.key === 'space' || a.key === 'enter') { e.hooks.lost?.(core, core.over); return true; } return false;
    }
    this.keep(core, e.now);
  }
  /** May you fall through this cell? */
  open(core, slot) { return !(this.of(core)?.hub && slot === 'deep' && this.home < DEEP); }
  closed() { const n = DEEP - this.home; return `A stone lid. It moves when ${n === 1 ? 'one more tablet is' : `${NUM[n]} more tablets are`} home.`; }
  /** On this board a tap falls. */
  falls(core) { const at = this.of(core); return !!at && (at.hub || core.over === 'won'); }

  /** The knife: how the board stood before each of your moves. */
  keep(core, now) {
    const r = this.run(this.of(core).shaft); if (!r.knife) return; const p = core.past ||= []; if (core.game.tick && p.length && now - p[p.length - 1].t < 1200) return;
    p.push({ t: now, s: JSON.stringify(core.s) }); if (p.length > 40) p.shift();
  }
  cut(e) {
    const core = e.cam.place.core, at = this.of(core), r = at && !at.hub && this.run(at.shaft); if (!r?.knife || !e.settled || e.lock || core.over === 'won') return false;
    const plain = s => { const o = typeof s === 'string' ? JSON.parse(s) : { ...s }; for (const k of ['sel', 'cur', 'pick', 'held', 'hold']) delete o[k]; return JSON.stringify(o); }, now = plain(core.s), p = core.past || []; let was = null;
    while (p.length) { const k = p.pop(); if (plain(k.s) === now || core.game.tick && e.now - k.t < SPAN && p.length) continue; was = k; break; }
    if (!was) { e.hooks.say?.('There is no move to take back.'); return false; }
    core.s = JSON.parse(was.s); r.knife--; if (core.over) { core.over = null; this.back(core, false); } core.v.run = false; e.awake.delete(core); e.hint = null; core.ver++; core.n++; this.world.stamp(core); this.note(r);
    e.hooks.sound?.('risen', core.level); e.hooks.say?.(`The move is scraped away. ${r.knife ? `The knife is good for ${NUM[r.knife]} more.` : 'The knife is blunt.'}`); e.wake(core); e.touch(800); e.hooks.change?.(core); return true;
  }

  /** Dealing a board again has its price here. Returns whether it may happen now. */
  mayDeal(e, core) {
    const at = this.of(core); if (!at) return true; if (at.hub) { e.hooks.say?.('The well is as it is.'); return false; } if (core.over === 'won') { e.hooks.say?.('This board is won. It stays won.'); return false; }
    const r = this.begin(at.shaft), lost = core.over && core.over !== 'draw', lit = this.lit(r); if (core.over === 'draw') return true;
    if (this.pressed?.core !== core || this.pressed.n !== core.n || e.now - this.pressed.t > 9000) {
      this.pressed = { core, n: core.n, t: e.now };
      e.hooks.say?.(lost ? 'Dealt again, this board keeps its lamp for good. Press once more if you want that.' : lit ? 'A new deal costs a lamp. Press once more if you want that.' : 'No lamp burns. A new deal now ends this descent. Press once more if you want that.', true); return false;
    }
    this.pressed = null; if (!lost) (r.fell ||= {})[at.d] = (r.fell[at.d] || 0) + 1; if (lost) { this.revived(core, r); r.out++; } else if (lit) { r.out++; e.hooks.sound?.('out', core.level, { k: lit - 1 }); } else { r.over = true; r.to = at.d; this.note(r); return false; }
    core.past = []; this.forget(core.addr); this.note(r); return true;
  }

  /** A hint costs one here. The way into a lost board is no secret, and the same question is not paid for twice. */
  hint(core) { const at = this.of(core); if (!at || at.hub) return true; const r = this.run(at.shaft); return r.hints > 0 || r.paid === this.asked(core); }
  asked(core) { return `${core.addr}/${core.deal}/${core.n}`; }
  pay(core) { const at = this.of(core); if (!at || at.hub) return; const r = this.begin(at.shaft), k = this.asked(core); if (r.paid === k) return; r.paid = k; r.hints--; this.note(r); }

  /* ---------- words ---------- */
  /** What there is to see of a descent: null outside of one. */
  tally(core) {
    const at = this.of(core); if (!at) return null; const s = this.hub.s; if (at.hub) return { hub: true, home: this.home, of: FIRST.length, deep: s.deep };
    const r = this.run(at.shaft); return { shaft: at.shaft, game: this.named(at.shaft), called: this.called(at.shaft), d: at.d, floors: r.floors, lit: this.lit(r), ember: r.dead.length, out: r.out, cap: r.cap, hints: r.hints, knife: r.knife, gifts: r.gifts, tablet: r.tablet, dark: !this.lit(r) };
  }
  get score() { const n = this.home, w = NUM[n]; return n === FIRST.length ? 'Every tablet is home.' : n ? `${w[0].toUpperCase()}${w.slice(1)} of ${NUM[FIRST.length]} tablets ${n === 1 ? 'is' : 'are'} home.` : ''; }
  /** The gold line under a board of the well. */
  stake(e, p) {
    const core = p.core, at = this.of(core), s = this.hub.s; if (!at) return null;
    if (at.hub) { return this.score || 'Choose a shaft.'; }
    const r = this.run(at.shaft), above = e.up(p).core, carry = r.tablet ? `You carry the tablet of ${this.called(at.shaft)}. ` : '';
    if (core.over === 'won') return r.tablet ? carry + 'Climb out, and win your way up.' : this.offers(core).length ? 'Three gifts lie here. Fall through one, and it is yours.' : r.floors && at.d > r.floors ? 'The tablet lies above you. Climb out to it.' : 'Fall through any cell to go further down.';
    if (r.over) return 'No lamp burns any more.';
    if (core.over) { const w = e.wound(core); return w ? `This board is lost${core.over === 'draw' ? '' : ', and a lamp is out'}. Win inside ${e.cellOf(core, w).label}, and ${core.over === 'draw' ? 'it goes on' : 'both come back'}.` : ''; }
    if (at.d === r.floors && !r.tablet) return `The tablet of ${this.called(at.shaft)} lies under this board.`;
    if (this.of(above).hub || above.over === 'won') return r.tablet ? carry + 'Win here, and it rises.' : this.helped(core) ? 'Win here, and you go on from the board you have won below.' : r.got[at.d] === undefined ? 'Win here, and three gifts are laid out.' : 'Win here, and go on down.';
    if (above.over) return carry + 'The board around you is lost. Win here, and it goes on.';
    const chain = e.fuse(p).length + 1; if (chain > 2) return `${carry}Win here, and ${NUM[chain] || chain} boards fall, one after another.`;
    const w = e.world.stake(above, p.slot); return carry + (w ? `Win here, and ${w}.${chain > 1 ? ' That finishes the board around you.' : ''}` : '');
  }
  /** What is in a cell, for whoever points at it: { what, holds, tells }. */
  inside(core, slot) {
    const at = this.of(core); if (!at) return null;
    if (at.hub) {
      const s = this.hub.s, r = s.runs[slot]; if (slot === 'deep') return { what: 'The shaft without a bottom', tells: this.home < DEEP ? this.closed() : r ? `You are ${floorsOf(this.lowestTouched(slot))} down.` : s.deep ? `You have won ${floorsOf(s.deep)} of it.` : 'It goes down until your lamps are out.' };
      const t = s.tablets[slot], plan = this.run(slot); return { what: `The shaft of ${CALLED[gameOf(slot)]}`, tells: r ? r.tablet ? 'You have its tablet, and it is on its way up.' : `You have been down there. ${floorsOf(r.floors)[0].toUpperCase()}${floorsOf(r.floors).slice(1)}, and ${this.lit(r) ? `${NUM[this.lit(r)] || this.lit(r)} ${this.lit(r) === 1 ? 'lamp' : 'lamps'}` : 'no lamp'}.` : t ? `Its tablet is home${t.lamps ? `, and ${NUM[t.lamps] || t.lamps} ${t.lamps === 1 ? 'lamp' : 'lamps'} came up with it` : ', out of the dark'}.` : `Its tablet lies ${floorsOf(plan.floors)} down.` };
    }
    const id = this.gift(core, slot); if (!id) return null; return { what: GIFTS[id].name, tells: GIFTS[id].does, gift: id };
  }
  lowestTouched(shaft) { let d = 1; for (const c of [...this.world.cores.values(), ...Object.keys(this.world.saved).map(addr => ({ addr, touched: true }))]) if (c.touched && (c.addr + '-').startsWith(`${this.addr}-${shaft}-`)) d = Math.max(d, this.where(c.addr).d); return d; }
}
/** What the tablet is the tablet of. */
const CALLED = { ur: 'the Royal Game of Ur', chess: 'chess', cube: 'the cube', tetris: 'the falling stones', 2048: '2048', mancala: 'mancala', tictactoe: 'tic-tac-toe', lights: 'the lights', snake: 'the snake', fifteen: 'the fifteen puzzle', mines: 'the minefield', nonogram: 'the nonogram', reversi: 'reversi', four: 'four in a row', pegs: 'peg solitaire', hanoi: 'the Tower of Hanoi', sokoban: 'the storehouse', maze: 'the labyrinth' };
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen'];
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const floorsOf = n => `${NUM[n] || n} ${n === 1 ? 'floor' : 'floors'}`;
export { slotOf, gameOf, DEEP, CALLED, NUM, floorsOf };
