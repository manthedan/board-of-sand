// A hand that plays like auto, and now and then (chance q) at random: used by fair.mjs and odds.mjs.
import fs from 'node:fs'; import { palette, M } from '../../site/js/lib.js'; import { ANSWERS } from '../../site/js/games/words.js';
export const WORDS = ANSWERS.flat(); const J = JSON.stringify, pal = palette(M.lapis), DIRS = ['left', 'right', 'up', 'down'];
let T = 0; export const quiet = (rng, v) => ({ rng, v, now: T += 200, level: 0, say() {}, sound() {} });
/** Games of the second round and later bring a hand of their own, if they need one, in hands/<id>.mjs: `mark(s)` what of the state changes when a move has been made, and `careless(G, s, press, r, v)` one careless move (true if it was one). */
const own = {}, dir = new URL('hands/', import.meta.url); for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.mjs')) : []) own[f.replace('.mjs', '')] = await import(new URL(f, dir));
/** What changes when a move has been made, and not when something is only picked up. */
const mark = (id, s) => (own[id]?.mark ? J(own[id].mark(s)) : id === 'tetris' ? s.id + '/' + s.m.length : id === 'snake' ? J([s.b[0], s.dead]) : id === 'bricks' ? J([s.w, s.balls, s.c]) : J({ ...s, sel: 0, top: 0, mode: 0, t: id === 'chess' || id === 'mancala' ? s.t : 0 }));
export function settle(G, s, r, v) { for (let c = 0; c < 400 && G.pending && !G.status(s) && G.pending(s) > 0; c++) G.step(s, quiet(r, v)); }
function press(G, s, a, r, v) { const did = a && G.act(s, a, quiet(r, v)); if (G.tick && !G.status(s)) G.tick(s, G.id === 'snake' ? s.iv : 30, quiet(r, v)); settle(G, s, r, v); return did; }
/** One move, a random one with chance q. False: none was to be had. */
function move(G, s, q, r, v) {
  const id = G.id, was = mark(id, s), over = () => G.status(s) || mark(id, s) !== was;
  if (r.chance(q)) {
    if (own[id]?.careless) return own[id].careless(G, s, (a, ms) => { const did = a && G.act(s, a, quiet(r, v)); if (ms && G.tick && !G.status(s)) for (let t = 0; t < ms && !G.status(s); t += 30) G.tick(s, 30, quiet(r, v)); settle(G, s, r, v); return did; }, r, v);
    if (id === 'tetris') { for (let k = r.int(9); k--;) press(G, s, { type: 'key', key: r.pick(['left', 'right', 'up']) }, r, v); press(G, s, { type: 'key', key: 'space' }, r, v); return over(); }
    if (id === 'bricks') {      // one flight, with the bar left standing somewhere: up, and back to the bar or past it
      if (!s.go) press(G, s, { type: 'tap', slot: null, x: 50 + r.f() * 900, y: 300 }, r, v); press(G, s, { type: 'tap', slot: null, x: 50 + r.f() * 900, y: 890 }, r, v); const { c, balls } = s;
      for (let k = 0; k < 900 && !G.status(s) && s.c === c && s.balls === balls; k++) G.tick(s, 30, quiet(r, v)); return true;
    }
    if (id === 'word') for (let k = 0; k < 40; k++) { for (const key of [...Array(s.sel.length).fill('Backspace'), ...r.pick(WORDS), 'enter']) press(G, s, { type: 'key', key }, r, v); if (over()) return true; }
    if (id === 'mines') { const c = r.pick(G.slots(s, pal, v, 0).filter(k => k.label === 'a covered cell')); if (c) press(G, s, { type: 'tap', slot: c.id, x: c.x, y: c.y }, r, v); if (over()) return true; }
    for (let k = 0; k < 500; k++) { const c = r.pick(G.slots(s, pal, v, 0)), dir = r.pick(DIRS); press(G, s, id === 'snake' ? { type: 'key', key: dir } : id === '2048' ? { type: 'swipe', dir } : { type: 'tap', slot: c.id, x: c.x ?? 500, y: c.y ?? 500 }, r, v); if (over()) return true; }
  }
  for (let k = 0; k < 60; k++) { press(G, s, G.auto(s, r), r, v); if (over()) return true; }
  return false;
}
/** Plays to the end: [how it ended, after how many moves]. */
export function play(G, s, q, r, most = 400) { const v = {}; settle(G, s, r, v); let k = 0; while (!G.status(s) && k < most && move(G, s, q, r, v)) k++; return [G.status(s) || 'long', k]; }
