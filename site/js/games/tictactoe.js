// Tic-tac-toe. Reference module: two players, the opponent answers through pending/step.
import { grid, tray, tile, line, ring, shade, clamp, M } from '../lib.js';

const G = grid(3);
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const won = (b, p) => LINES.find(l => l.every(i => b[i] === p));
const empties = b => b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);

// best move for `p` (1 = you, 2 = them); score from p's side
const seen = new Map();
function best(b, p) {
  const key = b.join('') + p;
  if (!seen.has(key)) seen.set(key, search(b, p));
  return seen.get(key);
}
function search(b, p) {
  const q = 3 - p;
  if (won(b, q)) return [-10, -1];
  const e = empties(b);
  if (!e.length) return [0, -1];
  let top = [-99, -1];
  for (const i of e) { b[i] = p; const v = -best(b, q)[0] * .95; b[i] = 0; if (v > top[0]) top = [v, i]; }
  return top;
}

/* ---------- the way back ---------- */
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
/** How often you would win from here, if you made no mistake: they find the best move as often as their wit allows, and else take any cell. */
function chance(b, wit, turn = 1, memo = new Map()) {
  if (won(b, 1)) return 1; const e = empties(b); if (won(b, 2) || !e.length) return 0;
  const key = b.join('') + turn, was = memo.get(key); if (was !== undefined) return was;
  const go = i => { b[i] = turn; const v = chance(b, wit, 3 - turn, memo); b[i] = 0; return v; }, all = e.map(go);
  const v = turn === 1 ? Math.max(...all) : wit * all[e.indexOf(best(b, 2)[1])] + (1 - wit) * all.reduce((x, y) => x + y) / e.length;
  memo.set(key, v); return v;
}
/** How far this is from a game worth playing, 0 the best: nobody wins with the next stone, and with no mistake you win about six times in ten. */
function off(b, wit, memo) {
  if (won(b, 1) || won(b, 2)) return 9; const e = empties(b), one = p => e.some(i => { b[i] = p; const w = won(b, p); b[i] = 0; return w; });
  const v = chance(b, wit, 1, memo); return (one(1) ? 3 : 0) + (v < .4 ? 2 - v : Math.max(0, Math.abs(v - .57) - .15));
}
/** Lifts as few stones as will leave a game worth playing: circles before crosses, and never the cell `keep`. */
function loosen(b, keep, first, wit) {
  const on = [first, ...[2, 1].flatMap(p => b.map((v, i) => (v === p && i !== first ? i : -1)))].filter(i => i >= 0 && i !== keep && b[i]), memo = new Map(); let pick = [], least = off(b, wit, memo);
  const go = (k, from, out) => {
    if (!k) { const v = off(b, wit, memo); if (v < least - 1e-9) { least = v; pick = out.slice(); } return; }
    for (let j = from; j < on.length; j++) { const i = on[j], was = b[i]; b[i] = 0; out.push(i); go(k - 1, j + 1, out); out.pop(); b[i] = was; }
  };
  for (let k = 1; k < 7 && least; k++) go(k, 0, []);
  const circles = pick.every(i => b[i] === 2); for (const i of pick) b[i] = 0;
  return { off: pick, what: circles ? 'circle' : 'stone' };
}

/** In the round: two bundles of reeds lashed across each other for you, a rope laid in a ring for them. A new one drops into place. */
function monument(g, s, i, p, pal, v, now) {
  const was = v.laid ||= s.b.slice(), at = v.laidAt ||= {}; if (was[i] !== p) { was[i] = p; at[i] = now; }
  if (!p) return;
  const q = v.calm || at[i] === undefined ? 1 : clamp((now - at[i]) / 420), fall = q < .55 ? 1 - (q / .55) ** 2 : Math.sin((q - .55) / .45 * Math.PI) * .09, l = won(s.b, 1) || won(s.b, 2), gold = l && l.includes(i);
  const me = p === 1, body = me ? pal.me : pal.foe, trim = me ? M.gold : body === M.bitumen ? M.shell : M.bitumen;
  g.solid(me ? 'cross' : 'coil', { x: 500, y: 500, s: me ? 1000 : 1060, kz: me ? 1.05 : 1.35, z: 81 + fall * 900, turn: (me ? 0 : .2) + fall * (me ? .5 : -.5), color: gold ? pal.accent : body, rim: gold ? body : trim, glow: gold ? .12 : 0 });
  g.top = 80 + (me ? 330 : 240);
}

export default {
  id: 'tictactoe', name: 'Tic-tac-toe', age: 'Egypt, about 1300 BC', relief: { few: true },
  rule: 'Tap an empty cell to place your cross. Make three in a row.',
  boonRule: 'Win inside a cell and your cross appears there, even over a circle. It costs no turn.',

  init(rng, { hard }) {
    const s = { b: Array(9).fill(0), turn: 1, wit: .25 + .6 * hard };
    if (rng.chance(.35)) { s.b[rng.int(9)] = 2; }     // sometimes they have already moved
    return s;
  },
  near(rng) {
    for (;;) {
      const l = rng.pick(LINES), home = rng.pick(l), b = Array(9).fill(0);
      l.forEach(i => { if (i !== home) b[i] = 1; });
      rng.shuffle(empties(b).filter(i => i !== home)).slice(0, 2).forEach(i => { b[i] = 2; });
      if (!won(b, 2)) return { s: { b, turn: 1, wit: .3 }, home: 'c' + home };
    }
  },

  slots(s, pal) {
    return s.b.map((p, i) => {
      const [x, y] = G.at(i % 3, (i / 3) | 0);
      return {
        id: 'c' + i, x: x + 5, y: y + 5, s: G.s - 10,
        tint: (i & 1) ? pal.cell2 : pal.cell,
        label: p === 1 ? 'your cross' : p === 2 ? 'a circle' : 'an empty cell',
      };
    });
  },
  base(g, s, pal) { tray(g, pal); },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1)); },
  face(g, s, slot, pal, v, now) {
    const p = s.b[+slot.id.slice(1)];
    if (g.carve) { monument(g, s, +slot.id.slice(1), p, pal, v, now); return; }
    if (p === 1) {
      line(g, [[260, 260], [740, 740]], 150, pal.meRim); line(g, [[740, 260], [260, 740]], 150, pal.meRim);
      line(g, [[260, 260], [740, 740]], 112, pal.me); line(g, [[740, 260], [260, 740]], 112, pal.me);
    } else if (p === 2) {
      ring(g, 500, 500, 250, 150, pal.foeRim); ring(g, 500, 500, 250, 112, pal.foe);
    }
  },
  over(g, s, pal) {
    const l = won(s.b, 1) || won(s.b, 2);
    if (!l || g.carve) return;                             // in the round the three themselves turn to gold
    const at = i => [G.ox + (i % 3 + .5) * G.s, G.oy + (((i / 3) | 0) + .5) * G.s];
    line(g, [at(l[0]), at(l[2])], 22, pal.accent);
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot || s.turn !== 1) return false;
    const i = +a.slot.slice(1);
    if (s.b[i]) return false;
    s.b[i] = 1; ctx.sound('place');
    if (!won(s.b, 1) && empties(s.b).length) s.turn = 2;
    return true;
  },
  pending(s) { return s.turn === 2 && !this.status(s) ? 420 : 0; },
  step(s, ctx) {
    const e = empties(s.b);
    const i = ctx.rng.chance(s.wit) ? best(s.b.slice(), 2)[1] : ctx.rng.pick(e);
    s.b[i] = 2; s.turn = 1; s.last = i; ctx.sound('reply');
  },
  status(s) { return won(s.b, 1) ? 'won' : won(s.b, 2) ? 'lost' : empties(s.b).length ? null : 'draw'; },

  boon(s, id, ctx) {
    const i = +id.slice(1), was = s.b[i];
    s.b[i] = 1;
    return was === 2 ? 'The circle turns into your cross.' : was === 1 ? 'Your cross was already there.' : 'Your cross takes the cell.';
  },
  /** The circle that finished the line. If nobody did: the one that stands in most of your lines. */
  wound(s) {
    const l = won(s.b, 2); if (l) return 'c' + (l.includes(s.last) ? s.last : l[1]);
    const stands = i => LINES.filter(q => q.includes(i) && q.filter(j => s.b[j] === 1).length === 2).length;
    return 'c' + s.b.reduce((a, p, i) => (p === 2 && (a < 0 || stands(i) > stands(a)) ? i : a), -1);
  },
  revive(s, id, ctx) {
    const at = this.wound(s), w = +at.slice(1), lost = !!won(s.b, 2); let say;
    if (id === at) { s.b[w] = 0; say = 'Their circle was never there.'; } else say = this.boon(s, id, ctx);
    s.turn = 1; const { off, what } = loosen(s.b, +id.slice(1), lost ? w : -1, s.wit), k = off.length; if (!k) return say;
    const more = id === at ? (k === 1 ? `one more ${what} lifts off` : `${COUNT[k]} more ${what}s lift off`) : lost && k === 1 && off[0] === w ? 'the circle that beat you was never there' : k === 1 ? `one ${what} lifts off` : `${COUNT[k]} ${what}s lift off`;
    return say.slice(0, -1) + ', and ' + more + '.';
  },
  stake(s, id) {
    const p = s.b[+id.slice(1)];
    return p === 2 ? 'the circle around you becomes your cross' : p === 1 ? 'nothing changes, because your cross is already here' : 'your cross takes this cell';
  },
  auto(s, rng) {
    if (s.turn !== 1) return null;
    const i = best(s.b.slice(), 1)[1];
    return i < 0 ? null : { type: 'tap', slot: 'c' + i };
  },
};
