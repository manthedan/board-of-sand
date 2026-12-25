// The storehouse: boxes to be pushed home. The rooms were invented by tools/gen-sokoban.mjs: random rooms, searched backwards from the
// solved position, kept when the boxes get in each other's way. `auto` solves any position by search.
import { grid, tray, tile, rosette, disc, line, poly, rr, mix, shade, lab, M, fine, fade, clamp } from '../lib.js';

// Easy to hard. Only the inside of each room: # wall, - floor, . rosette, $ box, @ you, * box on a rosette, + you on one.
const ROOMS = `
.-##-$##--@#---- .---##--@$-##--# ---#---#-$-.#@## --##--$@---#-#.# .--##-$##---#--@ ---.----$-@-####-####-###
.-----$---###@-####-###-- #--#--$+--##--## -#------.$--#@## ####-###.--------@$---### ##---@$---##--##.---#-###
##+#--$-------## @###--#.#$$-.--- --.#--$+-$##--## -+---$$-----.### -----$$-.-@#.### -----$$-+--#.###
##--.##--####-#--$-#@$.-# .$-#--$@---#.### -$.+--$##--##--# ---#@$$##-..#--# --$+---#.$##--## --.-@$---$##-.##
###+##-$-$--.--- ###-@###--###---$--$---.. --###---##+------$---#.$- -.----$-@.$##--# -.-@--$----##-$##---#---.
--###-$-##.$@-#-----###.- +.##$$--------## ----#--$##-#-##.-$-#+---- ------#------$$.##-+-#### -####.--##--$-#-#--#---$+
--#-------.$---$###-@###. #--#--$@.$-#.-## .--##--@##--$----.$---##- -#--.--.-$$-#-@# #--.-$.@--$#---#
##--.##-$-#@$.-##--#----# .####--###--$-@-$.###--## +-###--#-#-$-----$-#.--## @---.$----.$-#---###--###
###----$$----.---.##@#### -$-.#.--$#----###---##-@- #-.+-$$#---#--## --#--+$#-.$-----------### #---@$--.-$-.###
#----$--@.$#-.-# ----.--##--$@-.##$--##--- ##@-###--###$$-##---...$- .----@---#---$#-$-.###--# -@####$-###--.------.$---
.---.-$---###@$###--###-- #----$--.@$#.--# ###----@-.-#$-.--$-----## ##@###.$.----$----#----## -#----#-----$$#+---.---##
---@.-###.#-----$$------# ###.-##-----$-#---$+--### .---#-$-##--$..-$####-@## ---@#--#-#.$.-#-$#----###
-@---##$--#-$--..--####-# .-----###------$---@$.##--#-#####-## #----#$-#-#--#.----@.$--- ---.#---##$---#.--$@--##-
-$.-@--$--##---##-.-####- -@-----$--#$.##-$.##--.## ---.#--$--#-#--#$#---+#-# --.$--@$--.--##---##--###
#---##$-----$--.--##.@### -$.----$--##---##-@.####- #---###$.-##--------@-$.- ##---@$.--#---##-$##-.-##
--$.-.---#--$.#---$##-#@# --------$#---$-##--.####+ #-.--#------##----##--$+####-$###--- .-###-.@##-$$--#----#--#-
..--##--@-#--$-###$-###-- @-##---#---$$--#-.--#-.-# -##---$@$-.-.---$.--###-- .-----###-#-#--.--##--$-####$-###-@-
##-@-#---.-$-#.--$----##- ---##---#@-$-$-#--.####.# ..-@--#--#-$-$###---#---- .---+-$-$-###--###$-###-.
-####.-####-.$-----$#-$.--#--#-@#--- -#-.--#----$-$-+$--####.# --###--$----$+---$..#-### --$.---$--@$-#--.-###.###
.-##----$-$-.$+---##---## --#----#--$$-$-..--#@.### ---###.--#@#---#$.---$.-----$---#### ###---$-$--.$--+##-.-#---
---$+--$$----##-.-##.--## .##-+.$--$$----#-#####--####--###--- -.---.$$--$--##--###---@. --$+.--$-.#-$--#--###--##
----..#.$-$--$-###@--###--####---### ----.---$-##.-##-$$#--.@# ##+..#-$--#$-$#----#----- -.----$---#-.###$$#-#-@-.
##-#.--$-.--$$+----#--### ----.----#.-#---$-###-$.####-$###-@- -.$-------##$--##-#-+-$-. --#---------#----#@#$###-$.###-$..##
-$+---.-$--.#-$--#--##-#--####--#### ##-##----.---$-$--#+-####-$#--#.---- @.$---$$---#---##-.###--. -#--##-#--#--#$-$-@-.$---###--.---.-
@-###-$$------#---.-###-.$####.--### ---###--$-#.-$.-#--#$-#.-#-----#--@- ##---@-$$---$-.##-#.#---. ------###---#-#-----$-#-..$--#.@$--#
.-.-----$.$@####$##-#--#------------ #-----#...-###--$#-@$---###$-------- --$.----$-#.-#--#--#$-#--#--.-##---@
------##----##-#$-##-.-#---.$#---.$@ -@.-##-$.##-##.##---$----$------#--- ...---####--#------$$-----$-#----##@
--#-----$---.--##-..$###--$--###---@
`.trim().split(/\s+/);

const DIRS = 'rdlu', NAMES = ['right', 'down', 'left', 'up'];
const memoT = new Map();
/** Neighbours of every cell (-1: a wall or the edge) and the cells a box can still leave for a rosette. */
function table(n, g) {
  const k = n + g; let t = memoT.get(k);
  if (t) return t;
  const N = n * n, nb = new Int8Array(N * 4).fill(-1), live = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (g[i] === '#') continue;
    const c = i % n, r = (i / n) | 0;
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy], d) => {
      const C = c + dx, R = r + dy;
      if (C >= 0 && R >= 0 && C < n && R < n && g[R * n + C] !== '#') nb[i * 4 + d] = R * n + C;
    });
  }
  const q = [];
  for (let i = 0; i < N; i++) if (g[i] === '.') { live[i] = 1; q.push(i); }
  while (q.length) {
    const x = q.pop();
    for (let d = 0; d < 4; d++) { const a = nb[x * 4 + d]; if (a >= 0 && !live[a] && nb[a * 4 + d] >= 0) { live[a] = 1; q.push(a); } }
  }
  if (memoT.size > 400) memoT.clear();
  memoT.set(k, t = { nb, live });
  return t;
}
const nextTo = (s, i, d) => table(s.n, s.g).nb[i * 4 + d];
const boxAt = (s, i) => s.b.indexOf(i);

const mark = new Int32Array(64), Q = new Int8Array(64); let stamp = 0;
/** Marks every cell you can walk to; returns the lowest one, which stands for the whole region. */
function flood(nb, p, b0, b1, b2) {
  stamp++; let lo = p, h = 0, t = 1; Q[0] = p; mark[p] = stamp;
  while (h < t) {
    const c = Q[h++]; if (c < lo) lo = c;
    for (let d = c * 4, e = d + 4; d < e; d++) { const j = nb[d]; if (j >= 0 && mark[j] !== stamp && j !== b0 && j !== b1 && j !== b2) { mark[j] = stamp; Q[t++] = j; } }
  }
  return lo;
}
const pack = (p, b) => { let k = 0; for (const x of b.slice().sort((a, c) => a - c)) k = k * 64 + x; return k * 64 + p; };

const plans = new Map();
/** The next push of a shortest solution as [box cell, direction], null if there certainly is none, 0 if it gave up looking after `most` positions. */
function search(s, most) {
  const { nb, live } = table(s.n, s.g), K = s.b.length, room = s.n + s.g + '/', b = [-1, -1, -1];
  s.b.forEach((x, i) => { b[i] = x; });
  const start = pack(flood(nb, s.me, b[0], b[1], b[2]), s.b);
  if (plans.has(room + start)) return plans.get(room + start);
  if (s.b.some(x => !live[x])) { plans.set(room + start, null); return null; }
  if (plans.size > 30000) plans.clear();
  const seen = new Set([start]), st = [start], from = [-1], how = [0];
  let end = -1;
  for (let i = 0; i < st.length && end < 0; i++) {
    let k = st[i]; const p = k % 64; k = (k - p) / 64;
    b[0] = b[1] = b[2] = -1; for (let j = K - 1; j >= 0; j--) { b[j] = k % 64; k = (k - b[j]) / 64; }
    if (b.every(x => x < 0 || s.g[x] === '.')) { end = i; break; }
    if (st.length > most) return 0;
    flood(nb, p, b[0], b[1], b[2]);
    const can = [];
    for (let j = 0; j < K; j++) for (let d = 0; d < 4; d++) {
      const x = b[j], a = nb[x * 4 + ((d + 2) & 3)], to = nb[x * 4 + d];
      if (a >= 0 && mark[a] === stamp && to >= 0 && live[to] && to !== b[0] && to !== b[1] && to !== b[2]) can.push(j, d, to);
    }
    for (let c = 0; c < can.length; c += 3) {
      const j = can[c], x = b[j]; b[j] = can[c + 2];
      const key = pack(flood(nb, x, b[0], b[1], b[2]), b.slice(0, K)); b[j] = x;
      if (!seen.has(key)) { seen.add(key); st.push(key); from.push(i); how.push(x * 4 + can[c + 1]); }
    }
  }
  if (end < 0) { plans.set(room + start, null); return null; }
  for (let i = end; i > 0; i = from[i]) plans.set(room + st[from[i]], [how[i] >> 2, how[i] & 3]);
  if (!end) plans.set(room + start, null);
  return plans.get(room + start);
}
const plan = s => search(s, 60000) || null;

/** Shortest walk from you to a cell, as a string of directions, or null. */
function walk(s, to) {
  const { nb } = table(s.n, s.g), back = new Map([[s.me, null]]), q = [s.me];
  for (let h = 0; h < q.length && !back.has(to); h++) for (let d = 0; d < 4; d++) {
    const j = nb[q[h] * 4 + d];
    if (j >= 0 && !back.has(j) && boxAt(s, j) < 0) { back.set(j, d); q.push(j); }
  }
  if (!back.has(to)) return null;
  let out = '';
  for (let c = to; c !== s.me;) { const d = back.get(c); out = DIRS[d] + out; c = nb[c * 4 + ((d + 2) & 3)]; }
  return out;
}

/** One step, pushing a box if there is one. False if the way is blocked. */
function go(s, d, ctx) {
  const to = nextTo(s, s.me, d);
  if (to < 0) return false;
  const k = boxAt(s, to);
  if (k >= 0) {
    const on = nextTo(s, to, d);
    if (on < 0 || boxAt(s, on) >= 0) return false;
    s.b[k] = on; s.u = (s.u + k + DIRS[d]).slice(-300);
    ctx.sound(s.g[on] === '.' ? 'clear' : 'slide');
  } else ctx.sound('tick');
  s.me = to; s.f = d;
  if (ctx.v) { ctx.v.step = ctx.now; if (k >= 0) { ctx.v.push = ctx.now; ctx.v.moved = k; } }
  return true;
}
/** Take back the last push that can be taken back. */
function undo(s) {
  let u = s.u; const b = s.b.slice();
  while (u) {
    const k = +u.at(-2), d = DIRS.indexOf(u.at(-1)), o = (d + 2) & 3; u = u.slice(0, -2);
    const x = nextTo(s, b[k], o), me = x < 0 ? -1 : nextTo(s, x, o);
    if (x < 0 || me < 0) break;
    b[k] = x;
    if (new Set(b).size === b.length && !b.includes(me)) { s.b = b; s.me = me; s.f = d; s.u = u; s.go = ''; return true; }
  }
  return false;
}

const strays = s => s.b.map((x, k) => k).filter(k => s.g[s.b[k]] !== '.');
const far = (s, a, b) => Math.abs(a % s.n - b % s.n) + Math.abs(((a / s.n) | 0) - ((b / s.n) | 0));
/** Box k flies to a free rosette: the nearest from which the room can still be solved. */
function fly(s, k, only) {
  const at = s.b[k], old = s.me, put = to => { s.b[k] = to; s.me = to === old ? at : old; };
  const free = only !== undefined ? [only] : [...s.g].map((c, i) => i).filter(i => s.g[i] === '.' && boxAt(s, i) < 0).sort((a, b) => far(s, at, a) - far(s, at, b) || a - b);
  let best = -1;
  if (free.length > 1) for (const to of free) { put(to); if (!strays(s).length || plan(s)) { best = to; break; } }
  put(best < 0 ? free[0] : best);
  let u = ''; for (let i = 0; i < s.u.length; i += 2) if (+s.u[i] !== k) u += s.u.slice(i, i + 2);
  s.u = u;
}
const nearest = (s, to) => strays(s).sort((a, b) => far(s, s.b[a], to) - far(s, s.b[b], to) || a - b)[0];

/* ---------- boxes that will never get home ---------- */
const LOOK = 3000;                             // positions: more than any of these rooms needs, and still only a few milliseconds
const copy = s => ({ ...s, b: s.b.slice() });
const over = s => !strays(s).length;
/** Can it certainly not be done by pushing? What could be taken back does not count: that is another way in. */
const hopeless = s => !over(s) && search(s, LOOK) === null;
/** Boxes that stand where no push will ever lead to a rosette, whatever the others do. */
const dead = s => { const { live } = table(s.n, s.g); return strays(s).filter(k => !live[s.b[k]]); };
/** The walls a box leans on, as directions. In a corner it leans on two that meet, and nothing moves it again. */
const leans = (s, x) => [0, 1, 2, 3].filter(d => nextTo(s, x, d) < 0);
const cornered = (s, x) => { const l = leans(s, x); return l.some(d => d & 1) && l.some(d => !(d & 1)); };
/** The box whose flight makes the room possible again, or -1. */
const lost = s => { const d = dead(s); return [...d, ...strays(s).filter(k => !d.includes(k))].find(k => { const c = copy(s); fly(c, k); return !hopeless(c); }) ?? -1; };
/** The same room without the boxes that will never move again: stone, for all the others know. */
function rest(s) {
  const d = dead(s), g = [...s.g]; for (const k of d) g[s.b[k]] = '#';
  return { ...s, g: g.join(''), b: s.b.filter((x, k) => !d.includes(k)) };
}
/** How many pushes it takes to bring them all home from here. */
function pushes(s0) {
  const s = copy(s0); let n = 0;
  for (let p; (p = plan(s)); n++) { s.b[boxAt(s, p[0])] = nextTo(s, p[0], p[1]); s.me = p[0]; }
  return n;
}
/** For the painter: the box in its corner that only a win inside can free, and the walls it leans on. Remembered until something moves. */
function nook(s, v) {
  const key = s.me + '/' + s.b + s.g, old = v && v.nook; if (old && old.key === key) return old;
  const k = hopeless(s) ? lost(s) : -1, x = s.b[k], o = { key, k: k >= 0 && dead(s).includes(k) && cornered(s, x) ? k : -1, walls: new Map() };
  if (o.k >= 0) leans(s, x).forEach((d, i) => o.walls.set(x + [1, s.n, -1, -s.n][d], { d, long: i === (x & 1), flip: (x + d) & 2 }));
  if (v) v.nook = o; return o;
}
const pushed = (s, k) => { for (let i = 0; i < s.u.length; i += 2) if (+s.u[i] === k) return true; return false; };

const edge = (s, i) => i < s.n || i >= s.n * (s.n - 1) || i % s.n === 0 || i % s.n === s.n - 1;

/** The corner of the wall that shows the arrow for taking back. */
const corner = s => [s.n * (s.n - 1), s.n * s.n - 1, 0, s.n - 1].find(i => s.g[i] === '#') ?? -1;

const looks = new Map();
/** The minerals of a room: walls in the tint, floor hollowed out of it. A room that itself sits in a
    dark floor gets its walls from a brighter stone again, so that rooms within rooms never fade to black. */
function look(pal) {
  let o = looks.get(pal.tint);
  if (o) return o;
  const t = lab(pal.tint), deep = t[0] < .375;
  const hue = c => { const q = lab(c), k = Math.hypot(t[1], t[2]) + .02, m = Math.hypot(q[1], q[2]) + .02; return Math.hypot(q[1] / m - t[1] / k, q[2] / m - t[2] / k) + Math.abs(m - .02 - (k - .02) * 1.6); };
  const pure = deep && [M.lapis, M.carnelian, M.malachite, M.amethyst, M.slate, M.turquoise, M.jasper].sort((a, b) => hue(a) - hue(b))[0], wall = deep ? mix(pal.tint, pure, .55) : pal.tint;
  const floor = deep ? pal.tint : pal.sunk;
  const kin = { [M.lapis]: M.amethyst, [M.carnelian]: M.jasper, [M.malachite]: M.turquoise, [M.amethyst]: M.rose, [M.slate]: M.lapis, [M.turquoise]: M.malachite, [M.jasper]: M.carnelian, [M.shell]: M.rose, [M.gold]: M.jasper, [M.rose]: M.amethyst };
  const inner = mix(wall, kin[Object.keys(kin).sort((a, b) => hue(a) - hue(b))[0]], .5);
  const d = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], 1.6 * (p[1] - q[1]), 1.6 * (p[2] - q[2])); };
  const score = c => Math.min(d(c, wall), d(c, inner), d(c, floor) * 1.1, d(c, pal.accent) * 1.4, d(c, pal.me) * 1.2);  // boxes stand out from all else
  const box = [M.jasper, M.carnelian, M.turquoise, M.rose, M.malachite, M.amethyst].sort((a, b) => score(b) - score(a))[0];
  looks.set(pal.tint, o = { wall, inner, floor, goal: mix(floor, pal.accent, .16), pit: mix(floor, M.bitumen, .3), box, you: mix(floor, pal.me, .16) });
  return o;
}

/* In the round. Heights in thousandths of a cell; the walls are a room's worth, but never hide a floor cell behind them. */
const WALL = 420, CHEST = 440, SLAB = 40, TURN = [1.25, 0, -1.25, Math.PI];
/** The way the figure is turned and leans, eased from board to board. */
function stance(s, v, now) {
  const y = v.you3 ||= { a: TURN[s.f], t: now }, dt = Math.min(60, now - y.t); y.t = now; let d = TURN[s.f] - y.a; d = Math.atan2(Math.sin(d), Math.cos(d)); y.a += v.calm ? d : d * (1 - Math.exp(-dt / 45));
  const p = (now - (v.push ?? -1e4)) / 420, w = (now - (v.step ?? -1e4)) / 150, calm = v.calm;
  return { turn: y.a + (calm || w > 1 || w < 0 ? 0 : .10 * Math.sin(w * Math.PI) * (s.me & 1 ? 1 : -1)), tilt: calm || p > 1 || p < 0 ? 0 : .30 * Math.sin(Math.PI * Math.min(1, p * 1.6 + .12) ** .8) * (1 - p * p), hop: calm || w > 1 || w < 0 ? 0 : 26 * Math.sin(w * Math.PI) };
}

function sage(g, pal, f) {      // a worshipper from Eshnunna: folded hands, long beard, enormous eyes
  const body = () => { g.beginPath(); g.moveTo(400, 430); g.lineTo(600, 430); g.quadraticCurveTo(810, 440, 800, 620); g.lineTo(690, 690); g.lineTo(750, 930); g.lineTo(250, 930); g.lineTo(310, 690); g.lineTo(200, 620); g.quadraticCurveTo(190, 440, 400, 430); g.closePath(); };
  const head = () => rr(g, 295, 60, 410, 470, 175);
  const dark = pal.meRim, me = pal.me, mid = mix(me, dark, .62);
  g.lineJoin = 'round'; g.strokeStyle = dark; g.lineWidth = 60;
  body(); g.stroke(); head(); g.stroke();
  g.fillStyle = me; body(); g.fill(); head(); g.fill();
  const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][f], light = pal.dark ? M.shell : mix(M.shell, me, .06), eye = pal.dark ? mix(M.lapis, M.bitumen, .62) : M.bitumen;
  if (fine(g, 1000, 40)) {
    g.fillStyle = mid;                                                 // beard, sleeves, fringe
    g.beginPath(); g.moveTo(318, 395); g.quadraticCurveTo(500, 470, 682, 395); g.lineTo(618, 655); g.quadraticCurveTo(500, 690, 382, 655); g.closePath(); g.fill();
    for (const y of [480, 540, 600]) line(g, [[372 + (y - 480) * .25, y], [500, y + 14], [628 - (y - 480) * .25, y]], 17, me);
    line(g, [[250, 600], [420, 735], [580, 735], [750, 600]], 24, mid); disc(g, 500, 735, 44, mid);
    for (let x = 340; x <= 660; x += 64) line(g, [[x, 840], [x + (x - 500) * .16, 905]], 24, mid);
    g.strokeStyle = mid; g.lineWidth = 34; g.lineCap = 'round';        // one long eyebrow
    g.beginPath(); g.moveTo(322, 215); g.quadraticCurveTo(410, 120, 500, 205); g.quadraticCurveTo(590, 120, 678, 215); g.stroke();
  }
  for (const x of [404, 596]) {
    g.fillStyle = dark; g.beginPath(); g.ellipse(x, 292, 96, 86, 0, 0, 7); g.fill();
    g.fillStyle = light; g.beginPath(); g.ellipse(x, 292, 72, 62, 0, 0, 7); g.fill();
    disc(g, x + dx * 24, 292 + dy * 18, 46, eye);
  }
}

export default {
  id: 'sokoban', name: 'The storehouse', age: 'Takarazuka, Japan, 1982',
  rule: 'Push every box onto a rosette. You cannot pull, but a tap on your figure takes back a push.',
  boonRule: 'Win inside a box and it flies to a rosette; a floor cell grows a rosette, a wall crumbles, and your figure makes three good pushes.',
  keys: ['left', 'right', 'up', 'down', 'z'], tween: 130,

  relief: { inset: .82, tile: SLAB },

  init(rng, { hard }) { return this.deal(rng, clamp(hard * .96 + (rng.f() - .5) * .12)); },
  deal(rng, t) {
    const l = ROOMS[Math.round(t * (ROOMS.length - 1))], m = Math.sqrt(l.length), n = m + 2, turn = rng.int(8);
    const g = Array(n * n).fill('#'), b = []; let me = 0;
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) {
      let x = c, y = r;
      if (turn & 1) x = m - 1 - x; if (turn & 2) y = m - 1 - y; if (turn & 4) [x, y] = [y, x];
      const i = (y + 1) * n + x + 1, k = l[r * m + c];
      g[i] = k === '#' ? '#' : '.*+'.includes(k) ? '.' : '-';
      if ('$*'.includes(k)) b.push(i); if ('@+'.includes(k)) me = i;
    }
    return { n, g: g.join(''), b, me, f: 1, u: '', go: '' };
  },
  near(rng, { hard }) {
    for (;;) {
      const s = this.deal(rng, .1 + .75 * rng.f() * (.3 + .7 * hard)), k = rng.int(s.b.length);
      s.b = [...s.g].map((c, i) => i).filter(i => s.g[i] === '.');
      const spots = [];                       // pull one box away from its rosette, so the room can also be solved by hand
      for (let i = 0; i < 6; i++) {
        const x = s.b[k], can = [0, 1, 2, 3].filter(d => {
          const a = nextTo(s, x, d), p = a < 0 ? -1 : nextTo(s, a, d);
          return p >= 0 && boxAt(s, a) < 0 && boxAt(s, p) < 0;
        });
        if (!can.length) break;
        const d = rng.pick(can), a = nextTo(s, x, d); s.b[k] = a; s.me = nextTo(s, a, d); s.f = (d + 2) & 3;
        if (s.g[a] !== '.') spots.push([a, s.me, s.f]);
        if (spots.length > 2) break;
      }
      if (!spots.length) continue;
      [s.b[k], s.me, s.f] = spots.at(-1);
      return { s, home: 'b' + (k + 1) };
    }
  },

  /** One box stands in a corner without a rosette. The others can all be brought home, and leave one rosette empty. */
  sealed(rng, { hard }) {
    for (;;) {
      const s = this.deal(rng, clamp(.3 + .68 * hard + (rng.f() - .5) * .16)), k = rng.int(s.b.length), { live } = table(s.n, s.g);
      if (s.b.length < 2) continue;
      const nooks = [...s.g].map((c, i) => i).filter(i => s.g[i] === '-' && i !== s.me && boxAt(s, i) < 0 && !live[i] && cornered(s, i));
      if (!nooks.length) continue;
      const near = i => Math.min(...[...s.g].map((c, j) => (c === '.' ? far(s, i, j) : 99))); nooks.sort((a, b) => near(a) - near(b) || a - b);
      s.b[k] = rng.pick(nooks.slice(0, 3)); const q = rest(s);      // close to a rosette, so that it looks as if it were nothing
      if (over(q) || !search(q, LOOK) || lost(s) !== k || pushes(q) < 2 + 3 * hard) continue;
      return { s, key: 'b' + (k + 1) };
    }
  },
  shut(s) {
    if (!hopeless(s)) return null;
    const k = lost(s); if (k >= 0) return 'b' + (k + 1);
    const c = copy(s); this.boon(c, 'you', { sound() {} });
    return hopeless(c) ? 'b' + ((dead(s)[0] ?? strays(s)[0]) + 1) : 'you';
  },

  slots(s, pal) {
    const G = grid(s.n), out = [], L = look(pal);
    const put = (id, i, p, tint, label, o) => { const [x, y] = G.at(i % s.n, (i / s.n) | 0); out.push({ id, x: x + p, y: y + p, s: G.s - 2 * p, tint, label, enter: 'none', ...o }); };
    for (let i = 0; i < s.g.length; i++) {
      if (s.g[i] === '#') put('c' + i, i, 1.5, edge(s, i) ? L.wall : L.inner, edge(s, i) ? 'the outer wall' : 'an inner wall');
      else if (i !== s.me && boxAt(s, i) < 0) put('c' + i, i, 1.5, s.g[i] === '.' ? L.goal : L.floor, s.g[i] === '.' ? 'an empty rosette' : 'the floor', { dim: .3 });
    }
    s.b.forEach((x, k) => put('b' + (k + 1), x, 5, s.g[x] === '.' ? pal.accent : L.box, s.g[x] === '.' ? 'a box on a rosette' : 'a box'));
    put('you', s.me, 5, L.you, 'your figure');
    return out;
  },
  base(g, s, pal) {
    tray(g, pal);
    const G = grid(s.n), L = look(pal), wall = mix(L.wall, M.bitumen, .5);
    for (let i = 0; i < s.g.length; i++) { const [x, y] = G.at(i % s.n, (i / s.n) | 0); g.fillStyle = s.g[i] === '#' ? wall : L.pit; g.fillRect(x - .5, y - .5, G.s + 1, G.s + 1); }
  },
  cell(g, s, k, pal, v, now) {
    const key = k.id[0] === 'c' ? +k.id.slice(1) : 7;
    if (g.carve) {
      if (k.id[0] === 'b') { const n = +k.id.slice(1) - 1, home = s.g[s.b[n]] === '.', p = v && !v.calm && v.moved === n ? (now - v.push) / 170 : 1; g.solid('chest', { turn: p > 0 && p < 1 ? .018 * Math.sin(now * .09) * (1 - p) : 0, color: k.tint, rim: home ? M.bitumen : mix(k.tint, M.bitumen, .62), z: 0 }); g.top = CHEST - 40; return; }
      if (k.id !== 'you' && s.g[key] === '#') { g.solid('wall', { color: mix(k.tint, M.shell, .12), rim: mix(k.tint, M.bitumen, .7), z: 0, turn: (key * 7 + (key >> 2)) % 4 * Math.PI / 2 }); g.top = WALL - 44; return; }
      g.at(-20, 20 + SLAB); g.fillStyle = k.tint; rr(g, 8, 8, 984, 984, 26); g.fill(); g.at(); g.top = SLAB; return;
    }
    if (k.id[0] === 'c' && s.g[key] !== '#') { g.fillStyle = k.tint; g.fillRect(0, 0, 1000, 1000); return; }
    tile(g, 0, 0, 1000, 1000, k.tint, key, k.id[0] === 'c' ? 30 : 110);
  },
  face(g, s, k, pal, v, now) {
    if (g.carve) return this.stand(g, s, k, pal, v, now);
    if (k.id === 'you') return sage(g, pal, s.f);
    if (k.id[0] === 'b') return this.crate(g, k, pal, s.g[s.b[+k.id.slice(1) - 1]] === '.');
    const i = +k.id.slice(1);
    fade(g, s.g[i] === '#' ? .22 : .5, () => { g.fillStyle = k.tint; g.fillRect(8, 8, 984, 984); });  // quietens the board inside
    if (s.g[i] === '.') { disc(g, 500, 500, 410, look(pal).pit); rosette(g, 500, 500, 375, pal.accent, look(pal).pit); }
    if (s.g[i] !== '#') return;
    const d = fine(g, 1000, 40) && nook(s, v).walls.get(i); if (d) this.crack(g, d);
    if (fine(g, 1000, 16)) {
      const c = mix(k.tint, M.bitumen, .5), w = 40, o = (i / s.n) & 1;
      g.fillStyle = c;
      g.fillRect(0, 333 - w / 2, 1000, w); g.fillRect(0, 667 - w / 2, 1000, w);
      for (let r = 0; r < 3; r++) for (const x of (r + o) & 1 ? [250, 750] : [500]) g.fillRect(x - w / 2, r * 333, w, 333);
    }
    if (s.u && i === corner(s) && fine(g, 1000, 20)) {
      disc(g, 500, 500, 345, mix(k.tint, M.bitumen, .5));
      g.strokeStyle = pal.ink; g.lineWidth = 80; g.lineCap = 'butt'; g.beginPath(); g.arc(505, 510, 175, -2.2, 2.3); g.stroke();
      poly(g, [[262, 400], [478, 462], [440, 232]], pal.ink);
    }
  },
  stand(g, s, k, pal, v, now) {
    if (k.id === 'you') { const q = stance(s, v, now); g.solid('worshipper', { y: 560, s: 960, color: M.shell, rim: pal.me === M.shell ? M.carnelian : pal.me, turn: q.turn, tilt: q.tilt, z: SLAB + q.hop }); return; }
    if (k.id[0] === 'b') {
      if (s.g[s.b[+k.id.slice(1) - 1]] !== '.') return g.solid('sealed', { z: 0 });
      g.solid('rosette', { s: 620, color: M.gold, z: CHEST - 34, glow: .25 }); return;
    }
    const i = +k.id.slice(1), d = s.g[i] === '#' && fine(g, 1000, 40) && nook(s, v).walls.get(i);
    if (d) this.crack(g, d);
    if (s.g[i] === '.') { g.at(SLAB - 6, 18); disc(g, 500, 500, 395, mix(look(pal).pit, M.bitumen, .5)); g.at(); g.solid('rosette', { s: 700, color: M.gold, z: SLAB + 8, glow: .12 }); }
    else if (s.g[i] === '#' && s.u && i === corner(s)) {
      g.at(WALL - 40, 50); disc(g, 500, 500, 345, mix(k.tint, M.bitumen, .5)); g.at(WALL + 6, 30); g.glow = .5; g.strokeStyle = pal.ink; g.lineWidth = 80; g.lineCap = 'butt'; g.beginPath(); g.arc(505, 510, 175, -2.2, 2.3); g.stroke(); poly(g, [[262, 400], [478, 462], [440, 232]], pal.ink); g.glow = 0; g.at();
    }
  },
  /** The wall behind a box that will never move: there is light in the joint between them, and it has found a crack. */
  crack(g, { d, long, flip }) {
    g.save(); g.translate(500, 500); g.rotate(d * Math.PI / 2); g.translate(-500, -500);
    const run = (z, h, w, pts, glow = 1) => { if (g.carve) { g.at(z, h); g.glow = glow; } line(g, flip ? pts.map(([x, y]) => [x, 1000 - y]) : pts, w, M.gold, 'butt'); }, m = WALL - 34;
    run(20, 210, 12, [[-5, 80], [-5, 920]], .8);
    run(WALL - 6, 12, 13, [[-4, 470], [34, 488], [70, 474], [108, 500]]);
    run(m, 12, 12, [[92, 492], [168, 530], [214, 512], [300, 556]]); run(m, 12, 7, [[212, 514], [262, 452], [326, 436]]);
    if (long) { run(m, 12, 9, [[296, 554], [372, 548], [430, 590], [498, 584]]); run(m, 12, 6, [[494, 584], [560, 622], [640, 610]]); run(m, 12, 5, [[322, 438], [366, 388], [440, 372]]); }
    if (g.carve) { g.at(); g.glow = 0; } g.restore();
  },
  crate(g, k, pal, home) {
    const c = k.tint, d = mix(c, M.bitumen, .5), l = mix(c, M.shell, .35);
    g.lineJoin = 'miter';
    if (home) {
      g.strokeStyle = d; g.lineWidth = 70; g.strokeRect(120, 120, 760, 760);
      disc(g, 500, 500, 330, d); rosette(g, 500, 500, 300, mix(c, M.shell, .7), c);
      return;
    }
    if (fine(g, 1000, 14)) { line(g, [[190, 190], [810, 810]], 190, d); line(g, [[810, 190], [190, 810]], 190, d); line(g, [[190, 190], [810, 810]], 110, l); line(g, [[810, 190], [190, 810]], 110, l); }
    g.strokeStyle = d; g.lineWidth = 210; g.strokeRect(125, 125, 750, 750);
    g.strokeStyle = c; g.lineWidth = 130; g.strokeRect(115, 115, 770, 770);
    if (fine(g, 1000, 60)) for (const x of [115, 885]) for (const y of [115, 885]) disc(g, x, y, 34, l);
  },

  act(s, a, ctx) {
    const no = () => { ctx.sound('no'); return false; };
    const back = () => undo(s) ? (ctx.sound('turn'), true) : no();
    if (a.type === 'key' && a.key === 'z') return back();
    const start = p => {          // take the first step now, the others follow by themselves
      if (!p || !go(s, DIRS.indexOf(p[0]), ctx)) return no();
      s.go = p.slice(1); return true;
    };
    const dir = NAMES.indexOf(a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '');
    if (dir >= 0) {
      const k = a.type === 'swipe' && a.slot && a.slot[0] === 'b' ? s.b[+a.slot.slice(1) - 1] : undefined;
      if (k === undefined) return start(DIRS[dir]);
      const at = nextTo(s, k, (dir + 2) & 3), to = nextTo(s, k, dir), w = at < 0 || to < 0 || boxAt(s, to) >= 0 ? null : walk(s, at);
      return w === null ? no() : start(w + DIRS[dir]);          // swipe a box: go behind it and push
    }
    if (a.type !== 'tap' || !a.slot) return false;
    if (a.slot === 'you') return back();
    if (a.slot[0] === 'b') {      // tap a box in line with you: walk up to it and push once
      const x = s.b[+a.slot.slice(1) - 1]; if (x === undefined) return false;
      for (let d = 0; d < 4; d++) {
        let c = nextTo(s, s.me, d), p = DIRS[d];
        while (c >= 0 && c !== x && boxAt(s, c) < 0) { c = nextTo(s, c, d); p += DIRS[d]; }
        if (c === x) { const on = nextTo(s, x, d); return on < 0 || boxAt(s, on) >= 0 ? no() : start(p); }
      }
      return no();
    }
    const i = +a.slot.slice(1);
    if (s.g[i] === '#') return i === corner(s) && s.u ? back() : false;
    return start(walk(s, i));
  },
  pending(s) { return s.go && strays(s).length ? 80 : 0; },
  step(s, ctx) {
    const d = DIRS.indexOf(s.go[0]); s.go = s.go.slice(1);
    if (d < 0 || !go(s, d, ctx)) s.go = '';
  },
  status(s) { return s.b.every(x => s.g[x] === '.') ? 'won' : null; },

  boon(s, id, ctx) {
    s.go = '';
    if (id === 'you') {
      let back = 0, n = 0; const c = copy(s), stuck = () => strays(s).length && !plan(s);
      while (!over(c) && !plan(c) && undo(c)) back++;
      if (back && plan(c)) Object.assign(s, c);
      else if (stuck()) {                          // no going back will help: free the box that keeps the room shut, and undo no more than that needs
        let k = lost(s); while (k < 0 && undo(s)) k = lost(s);
        if (k < 0) k = nearest(s, s.me);
        fly(s, k); return 'You are stuck, so a box flies to a rosette.';
      }
      for (let p; n < 3 && strays(s).length && (p = plan(s)); n++) {
        const w = walk(s, nextTo(s, p[0], (p[1] + 2) & 3)) + DIRS[p[1]];
        for (const c of w) go(s, DIRS.indexOf(c), { sound() {} });
      }
      return back ? 'The bad pushes are taken back, and good ones made.' : n === 1 ? 'One good push is made for you.' : `${n === 2 ? 'Two' : 'Three'} good pushes are made for you.`;
    }
    if (id[0] === 'b') {
      const k = +id.slice(1) - 1, home = s.g[s.b[k]] === '.', j = home ? nearest(s, s.b[k]) : k, nook = !home && dead(s).includes(k) && cornered(s, s.b[k]);
      if (j !== undefined) fly(s, j);
      return (home ? 'Another box flies to ' : nook ? 'The box rises out of its corner and flies to ' : 'The box flies to ') + (over(s) ? 'the last rosette.' : 'a rosette.');
    }
    const i = +id.slice(1), g = [...s.g], set = () => { s.g = g.join(''); };
    if (g[i] === '#') {
      const c = i % s.n;
      for (const y of [-s.n, 0, s.n]) for (const x of [c ? -1 : 0, 0, c < s.n - 1 ? 1 : 0]) if (g[i + y + x] === '#') g[i + y + x] = '-';
      const was = hopeless(s); set(); return was && !hopeless(s) ? 'The walls crumble, and there is a way again.' : 'The wall crumbles, and so do the walls around it.';
    }
    if (g[i] === '-') { g[i] = '.'; set(); return 'A rosette grows from the floor.'; }
    const k = nearest(s, i);
    if (k !== undefined) boxAt(s, i) < 0 ? fly(s, k, i) : fly(s, k);
    return 'The nearest box flies to the rosette.';
  },
  stake(s, id) {
    if (id === 'you') return 'the next three pushes are made for you';
    if (id[0] === 'b') { const k = +id.slice(1) - 1, x = s.b[k]; return s.g[x] === '.' ? 'another box flies to a rosette' : dead(s).includes(k) && cornered(s, x) ? 'the box around you rises out of its corner and flies to a rosette' : 'the box around you flies to a rosette'; }
    const c = s.g[+id.slice(1)];
    return c === '#' ? 'the wall around you crumbles, with every wall next to it' : c === '.' ? 'the nearest box flies to this rosette' : 'a rosette grows here';
  },
  auto(s) {
    let p = plan(s);
    if (!p) {                                     // take back what was done wrong; where nothing was, bring the others home
      const d = dead(s), q = d.length && !d.some(k => pushed(s, k)) ? rest(s) : null;
      if (!q || !over(q) && !(p = plan(q))) return s.u ? { type: 'tap', slot: 'you' } : null;
      if (!p) return null;
    }
    const w = walk(s, nextTo(s, p[0], (p[1] + 2) & 3));
    if (w.length < 2) return { type: 'swipe', dir: NAMES[w ? DIRS.indexOf(w) : p[1]], slot: 'you' };
    return { type: 'tap', slot: 'c' + nextTo(s, p[0], (p[1] + 2) & 3) };
  },
};
