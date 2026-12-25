// node tools/fair.mjs [n=120] [game ...] [seed=x] [show]   Is a board that is brought back worth playing? No browser needed.
// For every game that can be lost: look for the hand that wins about half of its fresh boards (it plays like auto, and now and then at random).
// Let that hand lose. Bring the lost board back, by a win inside the cell that beat it and by one inside any other cell, and let the same hand play on.
// Two hands play on: that one, and one that makes no careless move. Doomed: even that one loses at once. A board in the middle of a fight is sharper than a
// fresh one, so the careless hand may slip a little more often (dead: over within three moves).
// A rescue is fair if it is about as good a fight as a fresh board: never won by the rescue itself, seldom over at once, and neither hopeless nor a walk.
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import os from 'node:os';
import { Rng, hash, palette, M } from '../site/js/lib.js'; import { play, quiet, settle } from './laws/hand.mjs'; import { pace } from '../site/js/pace.js';
const SEED = (process.argv.find(a => a.startsWith('seed=')) || process.env.FAIR_SEED || '').replace('seed=', '');
// tic-tac-toe may be easy the second time: whoever has a cross down and moves next has nearly won, and there is no board of it in between
// not the word: after a loss it is one more try with all that is known already, so it is short and mostly won, and that is as it should be
const GAMES = ['tictactoe', 'four', 'reversi', 'mancala', 'ur', 'chess', '2048', 'tetris', 'snake', 'mines', 'pegs', 'morris', 'hex', 'bricks', 'gems', 'mahjong', 'patience', 'kin'], J = JSON.stringify, pal = palette(M.lapis);

/* ---------- one game ---------- */
const rate = (a, f) => (a.length ? Math.round(100 * a.filter(f).length / a.length) : 0), mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1] ?? 0, copy = s => JSON.parse(J(s)), HARD = [.1, .4, .7, 1];
async function look(id, n) {
  const G = (await import(`../site/js/games/${id}.js`)).default, fresh = (q, n, key) => Array.from({ length: n }, (_, i) => { const r = new Rng(hash(`${SEED}${key}/${id}/${i}`)), s = G.init(r, { hard: pace(id, HARD[i % 4]) }); return [...play(G, s, q, r), s, i]; });
  let q = 0, off = 9; for (const x of [0, .06, .12, .2, .3, .42, .56, .72, .88]) { const w = rate(fresh(x, 48, 'try'), g => g[0] === 'won'); if (Math.abs(w - 50) < off || off === 9 && x === 0) { off = Math.abs(w - 50); q = x; } if (w < 42) break; }
  const base = fresh(q, n, 'base'), lost = []; for (let i = 0; lost.length < n && i < n * 12; i++) { const r = new Rng(hash(`${SEED}lose/${id}/${i}`)), s = G.init(r, { hard: pace(id, HARD[i % 4]) }), g = play(G, s, i % 5 === 4 ? Math.max(q, .7) : q, r); if (g[0] === 'lost' || g[0] === 'draw') lost.push(s); }
  const back = way => lost.map((l, i) => {
    const s = copy(l), at = G.wound(s), all = G.slots(s, pal, {}, 0).filter(k => !k.hide && k.id !== at).map(k => k.id), r = new Rng(hash(`${SEED}${way}/${id}/${i}`)), slot = way === 'wound' ? at : r.pick(all), said = (G.revive || G.boon).call(G, s, slot, quiet(r, {})), was = copy(s);
    if (G.status(s)) return { how: G.status(s), k: 0, said, i, slot }; const strong = play(G, copy(s), 0, new Rng(i)), [how, k] = play(G, s, q, r); return { how, k, said, i, slot, strong, was };
  });
  const brief = Math.max(1, Math.min(3, Math.floor((mid(base.map(g => g[1])) - 1) / 2)));      // over at once: within three moves, or sooner where a whole game is short
  const sum = a => { const on = a.filter(x => x.k); return { gift: rate(a, x => !x.k && x.how === 'won'), one: rate(a, x => x.k === 1 && x.how === 'won'), dead: rate(a, x => x.how !== 'won' && x.how !== 'long' && x.k <= brief), win: rate(on, x => x.how === 'won'), strong: rate(on, x => x.strong[0] === 'won'), doom: rate(on, x => x.strong[0] !== 'won' && x.strong[0] !== 'long' && x.strong[1] <= brief), len: mid(on.map(x => x.k)) }; };
  const w = back('wound'), o = back('other'), best = fresh(0, n, 'base'), f = base.map(([how, k], i) => ({ how, k, strong: best[i] }));
  return { id, q, lost: lost.length, fresh: sum(f), wound: sum(w), other: sum(o), odd: [...w, ...o].filter(x => !x.k || x.k <= brief && x.how !== 'won').slice(0, 26).map(x => `${x.how} after ${x.k}, #${x.i} ${x.slot}: ${x.said}`) };
}

/* ---------- all of them, side by side ---------- */
if (process.env.FAIR) { const [id, n] = process.env.FAIR.split(' '); process.send(await look(id, +n), () => process.exit(0)); }
else {
  const args = process.argv.slice(2), n = +(args.find(a => /^\d+$/.test(a) && a !== '2048') || 120), ids = args.filter(a => GAMES.includes(a) || a === 'word'), show = args.includes('show'), todo = (ids.length ? ids : GAMES).slice(), out = {}; let bad = 0;
  const one = async () => { for (let id; (id = todo.shift());) out[id] = await new Promise(ok => { const c = fork(fileURLToPath(import.meta.url), { env: { ...process.env, FAIR: `${id} ${n}`, FAIR_SEED: SEED } }); let got = null; c.on('message', m => { got = m; }); c.on('exit', () => ok(got)); }); };
  await Promise.all(Array.from({ length: Math.min(6, os.cpus().length >> 1) || 1 }, one));
  const row = (a, w = 7) => a.map((x, i) => String(x).padStart(i ? w : 24)).join(''), line = (name, x) => row([name, x.gift, x.one, x.dead, x.win, x.strong, x.doom, x.len]);
  console.log(row(['', 'gift', 'in one', 'dead', 'won', 'strong', 'doomed', 'moves']) + '     in per cent; moves: the middle one');
  for (const id of ids.length ? ids : GAMES) { const g = out[id]; if (!g) { console.log(id + ' broke'); bad = 1; continue; } const f = g.fresh, no = [];
    for (const way of ['wound', 'other']) { const x = g[way]; if (x.gift) no.push(`${way}: ${x.gift}% won by the rescue itself`); if (x.doom > f.doom + 4) no.push(`${way}: ${x.doom}% as good as lost already`); if (x.dead > f.dead + 12) no.push(`${way}: ${x.dead}% over at once, fresh ${f.dead}%`); if (x.win < f.win - 18) no.push(`${way}: too hard, ${x.win}% against ${f.win}%`); if (x.win > f.win + (id === 'tictactoe' ? 50 : 28)) no.push(`${way}: too easy, ${x.win}% against ${f.win}%`); if (x.len < Math.min(4, f.len / 2)) no.push(`${way}: short, ${x.len} moves against ${f.len}`); }
    console.log(line(`${id} fresh`, f) + `     ${g.lost} lost, one move in ${g.q ? (1 / g.q).toFixed(1) : 'none'} at random`); console.log(line('its wound', g.wound)); console.log(line('another cell', g.other)); for (const t of no) console.log(`      ${t}`); if (show) for (const t of g.odd) console.log('        ' + t); if (no.length) bad = 1; }
  process.exit(bad);
}
