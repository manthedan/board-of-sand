// What is seen in the Aleph, one line at a time.
//
// The general lines are ours, and where they lean on history they lean on something true: a clerk in Pylos did draw a
// labyrinth behind a list of goats, the prize for the fifteen puzzle was never paid, the queen did once move one step.
// The lines about the person reading are facts, or they are not said: they come from the saved boards, never from guesses.
import { GAMES } from '../games/index.js';
import { World } from '../world.js';

/** [game it is about or '', line] */
export const LINES = [
  ['ur', 'I saw the thumb that pressed the first piece of shell into the tar.'],
  ['ur', 'I saw a girl in Ur let her brother win, and her brother know it.'],
  ['ur', 'I saw a board laid in a grave at Ur, so that somebody would have company.'],
  ['ur', 'I saw the dice in the air. They were in the air a long time.'],
  ['maze', 'I saw a clerk in Pylos turn over a list of goats and draw a labyrinth.'],
  ['maze', 'I saw the thread, and who was holding the other end, and that they had not let go.'],
  ['tictactoe', 'I saw a roofer at Kurna scratch nine squares in the stone and forget the heat.'],
  ['tictactoe', 'I saw every game ever played on a fogged window, and the glass clear.'],
  ['mancala', 'I saw the holes in the rock go on being a game after everyone had left.'],
  ['mancala', 'I saw forty-eight seeds counted in the dark, by hand, by someone who could not sleep.'],
  ['chess', 'I saw the queen in the years when she could only take one step.'],
  ['chess', 'I saw a chess set made of prison bread, and nobody had eaten the king.'],
  ['chess', 'I saw two men play chess through a wall, by knocking.'],
  ['chess', 'I saw a bottle cap being a rook, and doing it well.'],
  ['chess', 'I saw a pawn on the last square, deciding what to be.'],
  ['chess', 'I saw a game played by post, one move a month, and the month no card came.'],
  ['four', 'I saw a grandmother look at the winning column and put her disc in another.'],
  ['tetris', 'I saw a computer in Moscow, in 1984, getting no work done at all.'],
  ['tetris', 'I saw every long piece that came one row too late.'],
  ['cube', 'I saw the man who made the cube scramble it, and need a month to come home.'],
  ['cube', 'I saw a cube on a hospital windowsill with one side done.'],
  ['2048', 'I saw a boy of nineteen make a game in a weekend and give it away.'],
  ['snake', 'I saw a snake inside a telephone, exactly as long as a bus ride.'],
  ['snake', 'I saw the snake meet its own tail and take it for a stranger.'],
  ['lights', 'I saw a light left on in a hall for somebody who was late.'],
  ['hanoi', 'I saw the tower of sixty-four discs. Nobody there was hurrying.'],
  ['fifteen', 'I saw the prize for swapping the fourteen and the fifteen, still in its drawer.'],
  ['mines', 'I saw the two squares where you can only guess, and that it is nobody\u2019s fault.'],
  ['mines', 'I saw a clerk clear the last field at five to five, and look round for someone to tell.'],
  ['nonogram', 'I saw an office tower in Tokyo draw a picture with its lit windows.'],
  ['reversi', 'I saw two Londoners each swear that he had thought of it first.'],
  ['pegs', 'I saw a lady at Versailles with one peg left, and everyone else asleep.'],
  ['sokoban', 'I saw a warehouseman push a box into a corner and sit down beside it.'],
  ['', 'I saw a father pretend to think.'],
  ['', 'I saw the first person who ever said: again.'],
  ['', 'I saw a child move for both sides, and be fair.'],
  ['', 'I saw the last game of two old friends. Neither of them knew.'],
  ['', 'I saw a board drawn in wet sand, and the sea take its turn.'],
  ['', 'I saw someone reach across a board to straighten a collar.'],
  ['', 'I saw a hand stay on a piece long after the move was made.'],
  ['', 'I saw two people stop keeping score.'],
  ['', 'I saw a button that has been a queen since 1931.'],
  ['', 'I saw every piece ever lost under a sofa. They were all there.'],
  ['', 'I saw the rules explained to somebody who would be better at it by spring.'],
  ['', 'I saw a board scratched on the courthouse steps in Rome, and two men missing their trial.'],
  ['', 'I saw a game put away half played, and the lid closed gently.'],
  ['', 'I saw one lamp, five people, and a board in the middle, because that was where the lamp was.'],
  ['', 'I saw a chair kept empty, and the pieces set up in front of it every Sunday.'],
  ['', 'I saw the inside of the smallest board. Somebody had swept it.'],
  ['', 'I saw all the games begin at once, and every one of them say: after you.'],
];

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const num = n => NUM[n] || (n > 20 && n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NUM[n % 10] : '') : n.toLocaleString('en-US'));
const floor = l => (l === 0 ? 'on the ground floor' : l > 0 ? 'on floor ' + num(l) : l === -1 ? 'one floor underground' : num(-l) + ' floors underground');
const NOUN = { ur: 'game of Ur', chess: 'chess game', cube: 'cube', tetris: 'falling stones', 2048: '2048', mancala: 'mancala', tictactoe: 'tic-tac-toe', lights: 'board of lamps', snake: 'snake', fifteen: 'fifteen puzzle', mines: 'minefield', nonogram: 'nonogram', reversi: 'reversi', four: 'four in a row', pegs: 'peg solitaire', hanoi: 'tower', sokoban: 'storehouse', maze: 'labyrinth',
  word: 'hidden word', kin: 'board of words', sudoku: 'sudoku', towers: 'little city', canals: 'field of canals', bridges: 'chain of islands', mahjong: 'game of mahjong', patience: 'game of patience', morris: 'game of morris', hex: 'game of Hex', bricks: 'wall of bricks', gems: 'tray of gems',
  ziggurat: 'ziggurat', babel: 'tower of Babel', pinball: 'pinball table', billiards: 'game of billiards', siege: 'siege', rally: 'rally', crossing: 'crossing', palace: 'palace at night', locusts: 'swarm of locusts', stars: 'boat of the stars', draughts: 'game of draughts', tafl: 'game of tafl', go: 'game of first capture', boxes: 'game of dots and boxes', backgammon: 'game of backgammon', fleet: 'sea battle', beams: 'beam of light', lyre: 'lyre', vessels: 'shelf of jars', caravan: 'caravan' };      // tools/said.mjs sees that no game is missing
export const nameOf = t => NOUN[t], whereIs = floor;
const WORTH = { Q: 9, R: 5, B: 3, N: 3, P: 1 }, WORD = { Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

/** The board as it was dealt, so that what has changed since is what happened here. */
export function dealt(world, h) {
  try {
    const w = new World({ seed: world.seed, law: world.law, intro: world.intro, landing: world.landing, saved: {}, stay: world.stay }), level = h.level;
    const c = { addr: h.addr, type: h.type, game: GAMES[h.type], level, hard: w.hard(h.type, level), deal: h.deal, v: {} };
    w.deal(c); return c.s;
  } catch { return null; }
}
/** True things about one board of theirs, best first. */
function facts(world, h) {
  const out = [], s = h.s, at = floor(h.level), won = h.over === 'won', was = dealt(world, h), say = t => out.push(t), name = NOUN[h.type];
  try {
    if (h.type === 'chess' && was && s.p && was.p && was.p.every(e => e.length > 2)) {
      const here = new Map(s.p.map(e => [e[0], e[1]])), gone = was.p.filter(e => WORTH[e[1]] && (!here.has(e[0]) || here.get(e[0]) === '.')).sort((a, b) => WORTH[b[1]] - WORTH[a[1]]);
      if (gone[0] && gone[0][1] !== 'P') say(won ? `I saw the ${WORD[gone[0][1]]} you gave up ${at}, and you winning without it.` : `I saw the ${WORD[gone[0][1]]} you gave up ${at}.`);
      else if (gone.length) say(`I saw the ${gone.length > 1 ? num(gone.length) + ' pawns' : 'pawn'} you gave up ${at}, and what for.`);
    }
    if (h.type === '2048' && was) { const a = Math.max(...s.b), b = Math.max(...was.b); if (a > b && a > 8) say(`I saw the ${a} you made ${at}, and the small numbers it was made of.`); }
    if (h.type === 'tetris' && s.lines > 0) say(`I saw the ${s.lines > 1 ? num(s.lines) + ' rows' : 'row'} you cleared ${at}, and where ${s.lines > 1 ? 'they' : 'it'} went.`);
    if (h.type === 'snake' && s.ate > 0) say(`I saw the ${s.ate > 1 ? num(s.ate) + ' fruits' : 'fruit'} your snake ate ${at}.`);
    if (h.type === 'mancala' && was && s.p[s.n].length > was.p[s.n].length) { const n = s.p[s.n].length - was.p[s.n].length; say(`I saw the ${n > 1 ? num(n) + ' seeds' : 'seed'} you gathered ${at}.`); }
    if (won) {
      if (h.type === 'tictactoe' && h.addr === '0') say('I saw the first line you finished here, on the ground floor. It is still finished.');
      if (h.type === 'nonogram' && s.pic) say(`I saw ${s.pic} ${at}, because you filled it in.`);
      if (h.type === 'hanoi') say(`I saw the tower you moved ${at}, disc by disc, so that it looked the same as before.`);
      if (h.type === 'lights') say(`I saw the lamps you lit ${at}. They are all still burning.`);
      if (h.type === 'maze') say(`I saw you in the middle of the labyrinth ${at}, with the thread in your hand.`);
      if (h.type === 'pegs') say(`I saw the one peg you left standing ${at}.`);
      if (h.type === 'sokoban') say(`I saw the boxes you put away ${at}. Nobody has moved them.`);
      if (h.type === 'cube') say(`I saw the cube you solved ${at}, every side at home.`);
      if (h.type === 'ur') say(`I saw your last piece come home from Ur, ${at}.`);
      say(`I saw the ${name} you won ${at}. The gold had not worn off.`);
    } else if (h.over === 'draw') say(`I saw the ${name} ${at} that nobody won. Neither side had got up.`);
    else if (h.over) {
      if (h.type === 'mines') say(`I saw the scorpion you found ${at}. It was as surprised as you were.`);
      say(`I saw the ${name} you lost ${at}. It thinks no less of you.`);
    } else if (h.n > 0) say(['ur', 'reversi', 'four', 'tictactoe', 'pegs', 'hanoi', 'morris', 'hex', 'draughts', 'tafl', 'go', 'backgammon', 'boxes'].includes(h.type) ? `I saw the ${name} you left ${at}, every piece where you put it down.` : `I saw the ${name} you left ${at}. It had kept your place.`);
    if (h.deal > 1) say(`I saw the ${name} ${at} that you turned back to sand ${h.deal === 2 ? 'twice' : num(h.deal) + ' times'}.`);
  } catch { /* a board from an older version of its game: say nothing about it */ }
  return out;
}

const clock = d => {
  let h = d.getHours(), m = Math.round(d.getMinutes() / 5) * 5; if (m === 60) { m = 0; h = (h + 1) % 24; }
  const H = x => (x % 24 === 0 ? 'midnight' : x % 24 === 12 ? 'noon' : num(x % 12)), p = m === 0 ? '' : m === 30 ? 'half past ' : m < 30 ? (m === 15 ? 'a quarter' : num(m)) + ' past ' : (m === 45 ? 'a quarter' : num(60 - m)) + ' to ';
  const x = m > 30 ? h + 1 : h, w = H(x), part = h < 5 ? ' in the morning' : h < 12 ? ' in the morning' : h < 18 ? ' in the afternoon' : ' at night'; return p + w + (/mid|noon/.test(w) ? '' : h >= 18 && h < 21 ? ' in the evening' : part);
};
/** True things about the person as a whole. */
function stats(o) {
  const out = [], { wins, boards, minutes, visits, touched, date } = o, h = date.getHours();
  if (boards > 30) out.push(`I saw the ${num(boards)} boards that exist because you looked at them.`);
  if (wins > 1) out.push(`I saw the ${num(wins)} boards you have won, side by side. They took up very little room.`);
  else if (!wins && touched) out.push('I saw all the boards you have not won yet. They were in no hurry.');
  if (minutes > 2 && minutes < 600) out.push(`I saw the ${num(minutes)} minutes you have been in here, and nobody had wasted them.`);
  if (h >= 21 || h < 5) out.push(`I saw one lit window at ${clock(date)}, and it was yours.`); else out.push(`I saw your window, among all the windows, at ${clock(date)}.`);
  if (visits > 0) out.push(`I saw you fall through here before${visits === 1 ? '' : ', ' + (visits === 2 ? 'twice' : num(visits) + ' times')}.`);
  return out;
}

/** 'a lost game of falling stones', 'a labyrinth'. */
const some = (t, how = '') => `a ${how}${['tetris', '2048', 'mancala', 'tictactoe', 'snake', 'reversi', 'four', 'pegs'].includes(t) ? 'game of ' : ''}${NOUN[t]}`, times = n => (n === 2 ? 'twice' : num(n) + ' times');
/** What happened between the floors, if it did. key: so that it is told once, and not again until there is something new to tell. brief: the same in one breath. */
export function deeds(d) {
  const out = [], say = (key, game, text, brief = text) => out.push({ key, text, brief, game }), whole = n => Number.isInteger(n) && n > 0; if (!d || typeof d !== 'object') return out;
  const { chain, back, key, mirror, tablets } = d, in_ = c => (typeof c === 'string' && c && words(c) < 5 ? c : ''), known = x => !!x && !!NOUN[x.game];
  if (whole(chain) && chain > 1) say('chain ' + chain, '', `I saw one small move, and the ${num(chain)} boards it knocked over.`);
  if (known(back)) { const c = in_(back.cell), t = `I saw ${some(back.game, 'lost ')} get up again`; say(`back ${back.game} ${back.cell} ${back.by}`, back.game, NOUN[back.by] ? `${t}, because of ${some(back.by)}${c ? ' inside ' + c : ''}.` : t + '.', t + '.'); }
  if (known(key)) { const c = in_(key.cell); say(`key ${key.game} ${key.cell} ${key.by}`, key.game, `I saw ${some(key.game)} locked from the inside, and you inside${c ? ' ' + c : ''}, opening it.`, 'I saw a board locked from the inside, and you inside.'); }
  if (whole(mirror)) say('mirror ' + mirror, 'lights', `I saw you solve the board inside itself${mirror > 1 ? ', ' + times(mirror) : ''}. It was solved all the way down.`, 'I saw you solve the board inside itself, all the way down.');
  if (whole(tablets)) say('tablets ' + tablets, '', tablets > 17 ? 'I saw a well with eighteen tablets in it, and no room for another.' : tablets > 1 ? `I saw the ${num(tablets)} gold tablets you carried up out of the well.` : 'I saw a gold tablet come up out of a well, and you under it.', tablets > 1 ? `I saw the ${num(tablets)} tablets you carried up.` : 'I saw a tablet come up out of a well.');
  return out;
}

const words = t => t.split(' ').length;
/** A line takes as long as it takes to read. Seconds. */
export const breath = t => .42 + .091 * words(t);

/** The board that holds itself is going by. Said once. */
export const NEST = 'I saw a lamp, and in it a board, and on the board the lamp.';

/** Seven to ten lines, never the same: something old, something of theirs, and at the end the smallest true thing. done: what happened between the floors. nest: the board that holds itself goes by for the first time. */
export function compose({ world, history, wins, minutes, visits, here, done = null, nest = false, seen = [], one = false, few = false, budget = few ? 5.6 : 10.4, date = new Date(), rnd = Math.random }) {
  const pick = a => a[Math.floor(rnd() * a.length)], used = new Set(), out = [];
  const fresh = LINES.map((l, i) => i).filter(i => !seen.includes(i)), pool = fresh.length > 14 ? fresh : LINES.map((l, i) => i);
  const general = (test = () => true, max = 18) => { const a = pool.filter(i => !used.has(i) && words(LINES[i][1]) <= max && test(LINES[i], i)); if (!a.length) return null; const i = pick(a); used.add(i); return { i, game: LINES[i][0], text: LINES[i][1] }; };
  const mine = [], shuffled = history.slice().sort(() => rnd() - .5).sort((a, b) => (b.addr === here.addr ? -1 : 0) - (a.addr === here.addr ? -1 : 0));
  const kinds = new Set(); for (const h of shuffled) { if (h.addr === here.addr || mine.length > 5) continue; const f = facts(world, h); if (!f.length) continue; const text = f[0], shape = text.split(/[.,] /).slice(1).join() || text.split(' ')[3]; if (kinds.has(shape)) continue; kinds.add(shape); mine.push({ text: f.length > 1 && rnd() < .25 ? pick(f) : text, history: h, game: h.type }); }
  mine.sort((a, b) => (/gave up|first line|made|left standing/.test(b.text) ? 1 : 0) - (/gave up|first line|made|left standing/.test(a.text) ? 1 : 0));
  const them = stats({ wins, minutes, visits, touched: history.length, boards: world.cores.size, date }).map(text => ({ text, game: '' }));
  const news = deeds(done).filter(l => !seen.includes(l.key)).sort(() => rnd() - .5), itself = nest ? { key: 'nest', game: '', text: NEST } : null, told = l => { if (l.key) used.add(l.key); return l; };
  const last = { last: true, game: here.type, text: here.over === 'won' ? 'And this board was already yours.' : here.over ? 'And there was sand enough to begin again.' : 'And it was still your move.' };
  if (one) { const own = mine.find(m => words(m.text) <= 12), it = itself || (news[0] && { ...news[0], text: news[0].brief }) || (visits % 3 === 1 && own) || general(undefined, 11) || last; told(it); return { lines: [it], used: [...used] }; }
  // the shape of it: far away and long ago, nearer, yours, nobody's, yours, now
  const old = l => ['ur', 'maze', 'mancala', 'tictactoe', 'pegs'].includes(l[0]), late = l => l[0] && !old(l), soft = l => !l[0];
  const them1 = pick(them), them2 = pick(them.filter(l => l !== them1)) || general(soft, 11), plan = (few ? [general(undefined, 11), ...(itself ? [itself] : [news[0] || mine[0] || them1, general(soft, 11)])] : [general(old, 15), general(late, 13), mine[0] || them1, general(soft, 11), news[0] || mine[1] || general(late, 11), general(late, 10), news[1] || them2, itself || general(soft, 9)]).filter(Boolean);
  const texts = new Set(); let n = breath(last.text) * 1.35 + 1.15; for (const l of plan) { if (texts.has(l.text)) continue; const w = breath(l.text); if (n + w > budget && l !== itself && out.length >= (few ? 1 : 5)) continue; texts.add(l.text); n += w; out.push(told(l)); }
  // nobody has touched anything, or somebody just did: said at the moment it is true
  if (!few) out.push({ game: '', text: 'I saw how still you were keeping.', live: moved => (moved ? 'I saw your hand move, just now.' : 'I saw how still you were keeping.') });
  out.push(last);
  return { lines: out, used: [...used] };
}

/** The page's own words, over the light. Every line comes out of the middle, stays, and goes on past you. */
export class Litany {
  constructor() {
    this.box = document.createElement('div'); this.box.id = 'aleph'; this.box.setAttribute('aria-hidden', 'true');
    this.told = document.createElement('div'); this.told.className = 'told'; this.told.setAttribute('aria-live', 'polite'); this.told.setAttribute('role', 'log'); document.body.append(this.box, this.told); this.rows = []; this.lines = []; this.now = -1;
  }
  set(lines) {
    this.box.replaceChildren(); this.told.replaceChildren(); this.lines = lines; this.now = -1; let at = 0; this.rows = lines.map((l, i) => { const p = document.createElement('p'); p.textContent = l.text; if (l.last) p.className = 'last'; this.box.append(p); const h = p.offsetHeight || 80, len = breath(l.text) * (l.last ? 1.35 : 1), r = { p, at, len, l, h, on: false }; at += len; return r; });
    this.length = at; return at;
  }
  /** x: seconds into the lines. Returns the line that has just begun, or -1. */
  show(x, frame, dpr, still, gone = 1, moved = false) {
    const size = frame.size / dpr, cx = frame.cx / dpr, top = Math.min(frame.cy / dpr + size * .17, innerHeight * .68); const soft = q => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q); }; let hit = -1, cur = -1, most = 0;
    this.box.classList.toggle('still', !!still); this.rows.forEach((r, i) => {
      // a line arrives, stands, sinks to make room for the next, and goes on down past you while you read that one
      const q = x - r.at, k = r.len, n = this.rows[i + 1], a = soft((q + .1) / .5), end = n && n.l.last, fades = still && !r.l.last, down = n && !end && !still ? soft((q - k + .34) / .5) : 0, b = soft((q - k - (fades ? -.36 : r.l.last ? .25 : end ? -.2 : .45)) / (fades ? .3 : r.l.last ? .6 : end ? .45 : .75)), show = a > 0 && b < 1 && gone > .01;
      if (q >= 0 && q < k) cur = i;
      if (!show) { if (r.on) { r.on = false; r.p.style.visibility = 'hidden'; } return; }
      if (!r.on) { r.on = true; r.p.style.visibility = 'visible'; if (r.l.live) r.p.textContent = r.l.text = r.l.live(moved); }
      const o = a * (1 - .5 * down) * (1 - b) * gone, s = still ? 1 : .8 + .2 * a + .05 * down + .12 * b, y = (still ? 0 : -34 * (1 - a) + 60 * b * b) + (n ? down * (n.h + 12) : size * .13);
      if (!r.l.last) most = Math.max(most, o); r.p.style.opacity = o.toFixed(3); r.p.style.transform = `translate(-50%, 0) translate(${cx.toFixed(1)}px, ${(top + y).toFixed(1)}px) scale(${s.toFixed(4)})`;
    });
    const b = this.box.style; b.setProperty('--x', cx.toFixed(0) + 'px'); b.setProperty('--y', top.toFixed(0) + 'px'); b.setProperty('--a', (this.shade = (this.shade || 0) + (most - (this.shade || 0)) * .12).toFixed(3));
    if (cur !== this.now && cur >= 0) { this.now = cur; hit = cur; const p = document.createElement('p'); p.textContent = this.rows[cur].l.text; this.told.append(p); }
    return hit;
  }
  clear() { this.rows.forEach(r => { r.p.style.visibility = 'hidden'; r.on = false; }); this.now = -1; this.shade = 0; this.box.style.setProperty('--a', 0); }
}
