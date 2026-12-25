// Is a board of one game about as much work as a board of any other? Prints for every game how long a person needs until a board is won, with the lost tries counted in, at five
// levels of the labyrinth, beside what it should be (site/js/pace.js). Nothing here has been measured on people: how many moves a board takes and how often a careless hand wins
// it is counted by playing, how long a person thinks over one move is a guess, and it is written below for every game so that it can be put right.
//   node --no-warnings tools/effort.mjs [ids|all] [boards]      what is dealt now
//   node --no-warnings tools/effort.mjs --fit [ids|all] [boards]      and a row for the table in pace.js
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { Rng, hash, clamp, lerp } from '../site/js/lib.js'; import { play } from './laws/hand.mjs'; import { GAMES } from '../site/js/games/index.js'; import { pace, PACE, TIME } from '../site/js/pace.js';

/** Seconds a person needs for one try, and the chance that it is won. k: moves of a hand that knows the way; t: seconds on the board's own clock; w: how often a hand wins that makes one move in eight at random; x: the game's own hardness; s: the board. */
const men = (s, d) => s.reduce((a, v) => a + (v === d), 0);
export const HAND = {
  2048: o => [o.k * .92, o.w], bricks: o => [o.k * 2.2 * lerp(1.3, 1.7, o.x), Math.min(o.w, lerp(.97, .7, o.x))], bridges: o => [o.k * lerp(2.6, 3.4, o.x), 1], canals: o => [o.k * 1.9, 1],
  chess: o => [o.k <= 1 ? 15 : o.k === 2 ? 45 : o.k <= 4 && o.x > .15 ? 90 : o.k * 10, Math.max(o.w, o.k < 3 ? .9 : .7)], cube: o => [[0, 8, 25, 75, 240, 500][Math.min(5, o.k)], 1], fifteen: o => [o.k * (o.s.p.length === 9 ? 2.6 : 4.5), 1],
  four: o => [o.k * 5, o.w], gems: o => [o.k * 5, o.w], hanoi: o => [o.k * 2.1, 1], hex: o => [o.k * 5, o.w], kin: o => [(45 + 110 * o.x) * (4 - o.s.done.length) / 4, 1], lights: o => [Math.min(260, 2.1 * 1.92 ** o.k), 1],
  mahjong: o => [o.k * 3.2, o.w], mancala: o => [o.k * 5.5, o.w], maze: o => [o.k * 1.9, 1], mines: o => [o.k * 2, Math.sqrt(o.w)], morris: o => [o.k * 5, o.w], nonogram: o => [o.s.n ** 2 * [1.3, 1.8, 2.5][o.s.n - 5], 1],
  patience: o => [o.k * 1.8, o.w], pegs: o => [2.2 * 1.5 ** o.k, 1], reversi: o => [o.k * 5.5, o.w], snake: o => [o.t * 1.35, lerp(.95, .5, o.x)], sokoban: o => [.9 * o.k + .18 * o.k ** 2, 1],
  sudoku: o => [men(o.s.g, 0) * (o.s.n === 4 ? 3.2 : o.s.n === 6 ? 5 + .1 * men(o.s.g, 0) : 11), 1], tetris: o => [o.k * 2.4, o.w], tictactoe: o => [12, o.w], towers: o => [men(o.s.f, 0) * [3, 5, 8][o.s.n - 3], 1], ur: o => [o.k * .9, o.w], word: o => [35 + 85 * o.x, 1],
  // the second twenty. In those that ask for a sure hand, how often one try is won is a guess as well: the hand that plays here never misses
  babel: o => [o.s.n * 2.4, 1 - .66 * (Math.max(0, o.x - .35) / .65) ** 2], ziggurat: o => [o.k * lerp(1.1, 1.3, o.x), lerp(.92, .35, o.x)], pinball: o => [lerp(28, 60, o.x), lerp(.95, .6, o.x)], billiards: o => [(o.s.b.length - 1) * lerp(1.25, 1.7, o.x) * 8, lerp(.97, .6, o.x)],
  beams: o => [o.k * lerp(2.5, 6, o.x) + 5, 1], lyre: o => [o.k * 1.0 + 6, lerp(.97, .6, o.x)], locusts: o => [o.k * 1.0, lerp(.95, .4, o.x)], stars: o => [o.k * 1.1, lerp(.95, .45, o.x)],
  crossing: o => [o.k * .88, lerp(.95, .55, o.x)], palace: o => [o.k * .37, lerp(.95, .5, o.x)], go: o => [3 + o.k * lerp(3.2, 5.2, o.x), lerp(.89, .34, o.x)], boxes: o => [3 + o.k * lerp(1.9, 2.5, o.x), lerp(.91, .36, o.x)],
  draughts: o => [o.k * 4, o.w], tafl: o => [o.k * 5.5, o.w], siege: o => [o.k * 9.5, lerp(.95, .4, o.x)], rally: o => [o.s.g[1][0] > 1 ? 55 : 28 + 10 * o.x, lerp(.95, .55, o.x)],
  backgammon: o => [o.k * 3, o.w], fleet: o => [o.k * 2.6, o.w],
  // neither can be lost, and taking back costs nothing: what grows is the looking ahead
  vessels: o => [(2.2 * o.k + .06 * o.k ** 2) * (o.s.j.filter(x => !x).length < 2 ? 1.4 : 1), 1], caravan: o => [1.6 * o.k + .28 * o.k ** 2, 1],
};
const AT = [0, .25, .5, .75, 1], FINE = Array.from({ length: 21 }, (_, i) => i / 20), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** The time a board of this game takes at its own hardness x: seconds until it is won, and the chance of winning one try. */
function measure(id, x, N) {
  const G = GAMES[id], sec = [], sure = []; const all = [];
  for (let i = 0; i < N; i++) {
    const r = new Rng(hash(`effort/${id}/${x.toFixed(3)}/${i}`)), s = G.init(r, { hard: x, pure: false, law: 'mixed' }), first = JSON.parse(JSON.stringify(s)), copy = JSON.parse(JSON.stringify(s)); let t = 0;
    const timed = Object.create(G); if (G.tick) timed.tick = (st, dt, c) => { t += dt; return G.tick(st, dt, c); }; const [, k] = play(timed, s, 0, r), [how] = play(G, copy, .12, new Rng(i)); all.push({ s: first, k, t: t / 1000, won: how === 'won', x });
  }
  const w = clamp((all.filter(o => o.won).length + .5) / (N + 1), .05, 1); for (const o of all) { const [a, p] = HAND[id]({ ...o, w }); sec.push(a); sure.push(p); } return { sec: mean(sec) / mean(sure), win: mean(sure), k: mean(all.map(o => o.k)) };
}
if (!isMainThread) { const { id, xs, N } = workerData; for (const x of xs) parentPort.postMessage({ x, ...measure(id, x, N) }); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), fit = args[0] === '--fit'; if (fit) args.shift(); const ids = !args[0] || args[0] === 'all' ? Object.keys(HAND) : args[0].split(','), N = +(args[1] || 40);
  const run = (id, xs) => new Promise((ok, no) => { const got = []; const w = new Worker(new URL(import.meta.url), { workerData: { id, xs, N }, execArgv: ['--no-warnings'] }); w.on('message', m => got.push(m)); w.on('error', no); w.on('exit', () => ok(got)); });
  const queue = ids.slice(), done = {}, one = async () => { for (let id; (id = queue.shift());) done[id] = await run(id, fit ? FINE : AT.map(h => pace(id, h))); }; await Promise.all(Array.from({ length: +(process.env.THREADS || 4) }, one));
  let off = 0; console.log('should be'.padEnd(11) + AT.map(h => String(Math.round(TIME(h))).padStart(12)).join(''));
  for (const id of ids) {
    const got = done[id]; if (!fit) { console.log(id.padEnd(11) + got.map((g, i) => { const q = g.sec / TIME(AT[i]), bad = q < .5 || q > 2; if (bad) off++; return `${Math.round(g.sec)}s ${Math.round(g.win * 100)}%${bad ? q < 1 ? '-' : '+' : ' '}`.padStart(12); }).join('')); continue; }
    const up = got.map(g => ({ ...g })); for (let go = true; go;) { go = false; for (let i = 0; i + 1 < up.length; i++) if (up[i].sec > up[i + 1].sec + 1e-6) { const v = (up[i].sec + up[i + 1].sec) / 2; up[i].sec = up[i + 1].sec = v; go = true; } }      // it can only grow
    let from = 0; const row = AT.map(h => { let best = from, d = 1e9; for (let i = from; i < up.length; i++) { const e = Math.abs(Math.log(up[i].sec / TIME(h))); if (e < d - .02) { d = e; best = i; } } from = best; return up[best].x; });
    console.log(id.padEnd(11) + got.map(g => Math.round(g.sec)).join(' ') + `\n${''.padEnd(11)}${id}: [${row.map(x => String(x).replace(/^0\./, '.')).join(', ')}],   ${row.map(x => Math.round(got.find(g => g.x === x).sec)).join(' ')}`);
  }
  if (!fit) { console.log(off ? `${off} are less than half or more than twice what they should be` : 'none is less than half or more than twice what it should be'); process.exit(off ? 1 : 0); }
}
