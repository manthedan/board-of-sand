// A labyrinth somebody has lived in, played for real: every board through World with the games' own auto, every win as a move on the board around it.
// lived(40) -> { at, boards }   used by tools/thread.mjs. The same number always gives the same life.
import { World, parentAddr } from '../site/js/world.js'; import { GAMES } from '../site/js/games/index.js'; import { M, Rng, palette } from '../site/js/lib.js';
const INTRO = ['tictactoe', '2048', 'tetris', 'cube', 'chess', 'ur'], PAL = palette(M.lapis), DAY = 864e5;
export function lived(count, { law = 'mixed', seed = 7, end = Date.UTC(2026, 11, 20), deep = .3, wander = .035 } = {}) {
  const pure = law !== 'mixed', w = new World({ seed: 'ur', law, intro: pure ? ['', ''] : INTRO, landing: pure ? null : 'lights', saved: {} }), r = new Rng(seed), done = new Set(); let clock = end - count * DAY / 14;
  const ctx = c => ({ rng: w.rng(c), v: c.v, now: 0, level: c.level, sound() {}, say() {} }), note = c => { c.n++; c.ver++; c.touched = true; done.add(c.addr); clock += r.range(4e3, 4e4); c.t = clock; c.over = c.game.status(c.s); }, ids = c => c.game.slots(c.s, PAL, c.v).filter(k => !k.hide).map(k => k.id);
  const settle = c => { for (let k = 0; k < 60 && !c.over && c.game.pending?.(c.s); k++) { c.game.step(c.s, ctx(c)); note(c); } };
  /** Some moves: good ones, or, now and then, any at all. */
  const play = (c, moves, care) => { for (let i = 0; i < moves && !c.over; i++) { let a = r.chance(care) ? c.game.auto(c.s, w.rng(c)) : null; if (!a) { const all = ids(c); a = { type: 'tap', slot: r.pick(all) }; const k = c.game.slots(c.s, PAL, c.v).find(k => k.id === a.slot); a.x = k.m ? k.m[0] * 500 + k.m[2] * 500 + k.m[4] : k.x + k.s / 2; a.y = k.m ? k.m[1] * 500 + k.m[3] * 500 + k.m[5] : k.y + k.s / 2; } if (c.game.act(c.s, a, ctx(c))) note(c); settle(c); } };
  /** A win climbs out for as long as it keeps winning. */
  const fall = c => { while (c.over === 'won') { const { core: u, slot } = w.parent(c), was = u.over; if (w.give(u, slot, ctx(u)) === null) return u; if (was) u.over = null; note(u); settle(u); c = u; if (done.size >= count + 8) return u; } return c; };
  let at = w.core(pure ? '2' : '0');
  if (count === 1) { play(at, 1, 1); return { at: at.addr, boards: w.serialize() }; }
  if (!pure) { play(at, 9, 1); at = fall(at); }
  while (done.size < count) {
    const x = r.f(); if (!at.over && !done.has(at.addr)) { play(at, r.pick([2, 5, 9, 20, 60, 140]), r.pick([1, 1, 1, .9, .55])); if (at.over === 'won' && done.size < count) { at = fall(at); clock += r.range(1, 9) * 36e5; continue; } }
    if (x < deep + .14 && at.level > w.land - 9 && w.level(at.addr) > -40) { const k = r.pick(ids(at)); if (!w.loopAt(at, k)) at = w.child(at, k); }
    else if (x < .86) at = w.parent(at).core;
    else if (x < .86 + wander) for (let n = r.pick([2, 3, 4, 7, 12, 31]); n--;) at = w.parent(at).core;      // up and up, without touching anything
    else { const back = r.pick([...done]); at = w.core(back); }                                              // home again, to something left behind
    if (r.chance(.09)) at = w.core(r.pick([...done]));
  }
  return { at: at.addr, boards: w.serialize(count < 10 ? 99 : count) };      // the opening alone touches seven
}
if (process.argv[1]?.endsWith('thread-save.mjs')) for (const n of process.argv.slice(2).map(Number)) { const t = Date.now(), { at, boards } = lived(n), a = Object.keys(boards), o = Object.values(boards), tops = new Set(a.map(k => +k.split('-')[0])), deep = {}; a.forEach(k => (deep[k.split('-').length - 1] = (deep[k.split('-').length - 1] || 0) + 1)); console.log(n, 'boards', a.length, 'at', at, 'floors', Math.min(...tops), 'to', Math.max(...tops), tops.size, 'touched; falls deep', JSON.stringify(deep), 'won', o.filter(b => b.over === 'won').length, 'lost', o.filter(b => b.over === 'lost').length, 'draw', o.filter(b => b.over === 'draw').length, 'KB', JSON.stringify(boards).length >> 10, Date.now() - t, 'ms'); }
