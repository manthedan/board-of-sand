// A month, in stone. Not a game of its own: a board whose cells are days, and under each day lies a shaft that is the same for everybody.
// What can be done in it is in day.js; here is how it looks, and what it remembers. Days that have come are open, days to come lie under a lid,
// and over a day you have been down in lies its tablet: gold if you brought it up, burnt clay if the dark did.
import { tray, disc, ring, line, mix, shade, tile, text, fade, Rng, hash, M } from '../lib.js';
import { IDS } from './index.js';
import { sign } from '../signs.js';

export const START = 11;      // the first month there is: December 2026. Months are counted from January 2026
const DYE = [M.lapis, M.turquoise, M.malachite, M.jasper, M.carnelian, M.amethyst, M.slate], CLAY = mix(M.shell, M.bitumen, .4), BURNT = mix(M.carnelian, M.bitumen, .72);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const PITCH = 130, SIZE = 110, HIGH = 120, DEEP = 44, two = n => String(n).padStart(2, '0');

/* ---------- days ---------- */
/** The clock on the wall. Checks set it. */
export const clock = { now: () => new Date() };
export const monthOf = d => (d.getFullYear() - 2026) * 12 + d.getMonth();
export const idOf = d => `d${two(d.getFullYear() % 100)}${two(d.getMonth() + 1)}${two(d.getDate())}`;
/** Noon of that day: nothing the clocks do in spring or autumn can push it into another one. */
export const dateOf = id => new Date(2000 + +id.slice(1, 3), +id.slice(3, 5) - 1, +id.slice(5, 7), 12);
export const weekday = id => (dateOf(id).getDay() + 6) % 7;      // Monday is the first
export const called = id => { const d = dateOf(id); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const monthName = n => MONTHS[((n % 12) + 12) % 12];
export const isDay = id => /^d\d{6}$/.test(id) && idOf(dateOf(id)) === id;

/** How many games there were when a month began: [from which month, how many of the list in games/index.js]. A day that has been told of must not change, so whoever adds a game later adds a line here, for a month to come. */
const SINCE = [[START, 30], [12, 50]];
export const idsOf = n => IDS.slice(0, SINCE.findLast(([m]) => m <= n)?.[1] ?? 18);
const orders = new Map();
/** The game a day is named after. None comes twice in a month as long as there are enough of them. */
export function gameOfDay(id, seed = 'ur') {
  const n = monthOf(dateOf(id)), k = `${seed}/${n}`; let all = orders.get(k); if (!all) { all = new Rng(hash(`${k}/days`)).shuffle([...idsOf(n)]); const next = new Rng(hash(`${k}/more`)).shuffle([...idsOf(n)]); orders.set(k, all = [...all, ...next]); }
  return all[dateOf(id).getDate() - 1];
}

/** Where every day of month n lies. */
const plans = new Map();
export function plan(n) {
  let p = plans.get(n); if (p) return p;
  const days = new Date(2026, n + 1, 0).getDate(), first = (new Date(2026, n, 1, 12).getDay() + 6) % 7, rows = Math.ceil((first + days + 1) / 7), x0 = 500 - 3.5 * PITCH, y0 = 958 - rows * PITCH;
  const at = i => { const x = x0 + (i % 7) * PITCH, y = y0 + (i / 7 | 0) * PITCH, k = SIZE / 1000; return { px: x, py: y, m: [k, 0, 0, k, x + (PITCH - SIZE) / 2, y + (PITCH - SIZE) / 2] }; };
  const cells = Array.from({ length: days }, (_, i) => ({ id: idOf(new Date(2026, n, i + 1, 12)), day: i + 1, col: (first + i) % 7, ...at(first + i) })); cells.push({ id: 'last', day: 0, col: 6, ...at(rows * 7 - 1) });
  const bare = Array.from({ length: rows * 7 - 1 }, (_, i) => i).filter(i => i < first || i >= first + days).map(at);
  plans.set(n, p = { rows, y0, x0, cells, bare, by: new Map(cells.map(c => [c.id, c])) }); return p;
}
/** ahead: it has not come. open: go down. home and dark: you have been down there. */
export function stateOf(s, id, today = idOf(clock.now())) {
  if (id === 'last') return s.n > START ? 'open' : 'ahead'; const d = s.days[id]; return d ? (d.home ? 'home' : 'dark') : id > today ? 'ahead' : 'open';
}
const lamps = r => (r ? Math.max(0, r.cap - r.out - r.dead.length) : 0);
const square = (g, c, e = 10) => { const k = SIZE / 1000, x = c.m[4] - e * k, y = c.m[5] - e * k, s = SIZE + 2 * e * k; g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s, y + s); g.lineTo(x, y + s); g.closePath(); };

export default {
  id: 'month', name: 'The days', age: '', relief: { inset: .94, bevel: 4 }, noTween: true, ambient: false,
  rule: 'Every day has a shaft, and it is the same one for everybody. You go down once.', boonRule: '',
  init: n => ({ n, days: {}, tablets: {}, runs: {}, tries: {} }),
  heal(s) { const o = { ...this.init(s.n), ...s }; for (const k of ['days', 'tablets', 'runs', 'tries']) if (!o[k] || typeof o[k] !== 'object') o[k] = {}; return o; },
  slots(s) {
    const today = idOf(clock.now()); return plan(s.n).cells.map(c => {
      const is = stateOf(s, c.id, today), now = c.id === today; return { id: c.id, m: c.m, x: 0, y: 0, s: SIZE, tint: is === 'home' ? M.gold : is === 'dark' ? BURNT : DYE[c.col], dim: is === 'open' ? (now || s.runs[c.id] ? 1 : .62) : .001, label: c.id === 'last' ? 'the month before' : now ? 'today' : called(c.id), air: { dusk: .3, warm: now ? .35 : -.25, flicker: 0 } };
    });
  },
  base(g, s, pal) {
    const at = (z, h) => g.carve && g.at(z, h), P = plan(s.n), low = shade(CLAY, -.16); tray(g, { ...pal, bg: mix(M.slate, M.bitumen, .62), tint: M.slate });
    // the head of the stone, with the name of the month cut into it
    at(0, HIGH); tile(g, 42, 42, 916, P.y0 - 48, shade(CLAY, -.04), s.n, 14); const mid = 42 + (P.y0 - 48) * .43, size = Math.min(118, (P.y0 - 48) * .5); at(HIGH, 14); text(g, monthName(s.n).toUpperCase(), 500, mid, size, M.bitumen, { weight: 800, max: 800 });
    for (let i = 0; i < 7; i++) text(g, WEEK[i], P.x0 + (i + .5) * PITCH, P.y0 - 36, 38, i > 4 ? mix(M.carnelian, M.bitumen, .35) : mix(M.bitumen, CLAY, .1), { weight: 800 }); at();
    for (const c of P.cells) { at(0, HIGH); g.fillStyle = shade(CLAY, ((c.day * 5) % 7 - 3) * .007 - (c.col > 4 ? .03 : 0)); g.beginPath(); g.moveTo(c.px + 2, c.py + 2); g.lineTo(c.px + PITCH - 2, c.py + 2); g.lineTo(c.px + PITCH - 2, c.py + PITCH - 2); g.lineTo(c.px + 2, c.py + PITCH - 2); g.closePath(); square(g, c); g.fill('evenodd'); }
    for (const c of P.bare) { at(0, HIGH - 26); tile(g, c.px + 2, c.py + 2, PITCH - 4, PITCH - 4, low, 3, 6); at(HIGH - 26, 5); ring(g, c.px + PITCH / 2, c.py + PITCH / 2, 16, 5, shade(low, -.05)); } at();
  },
  cell(g, s, slot, pal) {
    const c = plan(s.n).by.get(slot.id), k = SIZE / 1000, top = HIGH / k, is = stateOf(s, slot.id), open = is === 'open', done = is === 'home' || is === 'dark', skin = is === 'home' ? M.gold : is === 'dark' ? BURNT : shade(CLAY, -.12);
    if (g.carve) {
      if (open) { const z = (HIGH - DEEP) / k; g.at(z - 60, 60); tile(g, -10, -10, 1020, 1020, mix(DYE[c.col], M.bitumen, .45), c.day, 8); g.top = z; g.brim = top; return; }
      const z = top + (done ? 60 : -60); g.at(z - 160, 160); tile(g, done ? -20 : 0, done ? -20 : 0, done ? 1040 : 1000, done ? 1040 : 1000, skin, c.day, done ? 90 : 24); g.top = z; g.brim = Math.max(z, top); return;
    }
    if (open) { g.fillStyle = mix(DYE[c.col], M.bitumen, .55); g.fillRect(-10, -10, 1020, 1020); } else tile(g, 0, 0, 1000, 1000, skin, c.day, 60);
  },
  face(g, s, slot, pal, v) {
    const P = plan(s.n), c = P.by.get(slot.id), k = SIZE / 1000, top = HIGH / k, is = stateOf(s, slot.id), r = s.runs[slot.id], d = s.days[slot.id], now = slot.id === idOf(clock.now()), on = (z, h) => g.carve && g.at(z, h);
    if (slot.id === 'last') { if (is === 'ahead') { on(top - 62, 24); ring(g, 500, 500, 150, 54, mix(CLAY, M.bitumen, .5)); on(); } return; }
    if (is === 'ahead') { on(top - 62, 30); text(g, String(c.day), 500, 500, 560, mix(CLAY, M.bitumen, .86), { weight: 800 }); on(); return; }
    if (d) {      // what lay down there, and the lamps that came up with it
      const gold = is === 'home', ink = gold ? M.bitumen : mix(BURNT, M.shell, .34), back = gold ? M.gold : BURNT; g.save(); if (gold && d.lamps) { g.translate(120, 40); g.scale(.76, .76); } on(top + 58, gold ? 60 : 34); sign(g, d.game, ink, back); g.restore(); on();
      if (!gold) { on(top + 60, 4); line(g, [[120, 210], [370, 430], [330, 560], [610, 700], [650, 880]], 26, M.bitumen); on(); }
      for (let i = 0; gold && i < Math.min(5, d.lamps); i++) { const x = 500 + (i - (Math.min(5, d.lamps) - 1) / 2) * 230; if (g.carve) { g.at(top + 58, 50); disc(g, x, 900, 58, M.bitumen); g.at(); g.solid('flame', { x, y: 900, z: top + 100, s: 270, glow: 0 }); } else disc(g, x, 890, 54, M.bitumen); }
      return;
    }
    if (!g.carve) fade(g, now || r ? .95 : .55, () => sign(g, gameOfDay(slot.id), mix(DYE[c.col], M.shell, .62), mix(DYE[c.col], M.bitumen, .55)));      // drawn flat, the board down there is too small to make out
    // an open day: its number on a stud at the corner, today's on gold; and as many flames as still burn down there
    const n = Math.min(5, lamps(r)), stud = now ? M.gold : mix(CLAY, M.bitumen, .35); on(top - 4, 70); disc(g, 60, 60, 232, stud); on(top + 64, 16); text(g, String(c.day), 60, 54, 290, now ? M.bitumen : M.shell, { weight: 800 }); on();
    if (now) { on(top - 3, 12); g.glow = r ? .5 : 1.3; g.strokeStyle = M.gold; g.lineWidth = 34; g.beginPath(); g.roundRect(-38, -38, 1076, 1076, 40); g.stroke(); g.glow = 0; on(); }
    for (let i = 0; i < n; i++) { const x = 1000 - 110 - i * 250; if (g.carve) { g.at(top - 2, 30); disc(g, x, 1030, 62, M.gold); g.at(); g.solid('flame', { x, y: 1030, z: top + 20, s: 330, glow: 0 }); } else disc(g, x, 1030, 60, mix(M.gold, M.shell, .3)); }
  },
  act: () => false, auto: () => null, stake: () => '', boon: () => null, status: () => null,
};
