// The lyre. The golden lyre of Ur plays a tune, one note at first, and you play it back; then it plays one note more, until the tune is whole.
// A wrong note damps the strings and puts out one of three lamps. Each string has its place, its colour and as many wedges as its number, so eyes alone will do, and so will ears.
import { M, clamp, mix, tray, tile, disc, ring, line, poly, rr, fine, fade } from '../lib.js';
import { made } from '../stage/place.js';

const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
const HUES = [M.lapis, M.shell, M.carnelian, M.turquoise, M.jasper, M.amethyst, M.malachite], LIGHT = HUES.map((c, k) => mix(c, M.shell, [.42, .1, .22, .3, .2, .42, .4][k]));

/* ---------- tunes ----------
   Phrases, not dice: a beginning, a middle made of small turns, and an ending that comes home. Numbers are steps of the scale, home is 0. */
const STARTS = [[0], [0, 2], [4], [0, 1, 2], [2], [0, 4], [0, 0], [2, 1, 2], [4, 3]], ENDS = [[2, 1, 0], [1, 0], [-1, 0], [1, -1, 0], [2, 0], [2, 1, 1, 0], [-2, -1, 0], [3, 2, 1, 0], [1, 2, 1, 0]];
const TURNS = [[1, 1], [-1, -1], [1, -1], [-1, 1], [2, -1], [-2, 1], [2, 2], [0], [1], [-1], [3, -1], [-1, 2]];
/** What the first words of the hymn to Nikkal name, one string after the other: "qablite, irbute, qablite, shahri" are the pairs 5 and 2, 2 and 7, 5 and 2, 7 and 5 (tablet h.6 from Ugarit, about 1400 BC).
    That much is on the clay. How long the notes were and what was sung to them nobody knows. */
const HYMN = '41164164';
function tune(rng, n, L) {
  for (let t = 0; ; t++) {
    const home = n > 5 && rng.chance(.5) ? 3 : 0, a = rng.pick(STARTS), z = rng.pick(ENDS), m = L - a.length - z.length, o = a.slice(), long = [a.length - 1]; if (m < 0) continue;
    while (o.length < a.length + m) { const c = rng.pick(TURNS); if (o.length + c.length > a.length + m) continue; for (const d of c) o.push(o[o.length - 1] + d); if (rng.chance(.5)) long.push(o.length - 1); }
    o.push(...z); const leap = o.slice(1).map((x, i) => Math.abs(x - o[i])), kinds = new Set(o).size; if (o.some(x => x < -home || x >= n - home) || leap.some(x => x > 4) || leap.filter(x => x > 2).length > 2 || kinds < Math.min(5, L < 6 ? 3 : 4)) continue;
    if (o.some((x, i) => i > 1 && x === o[i - 1] && x === o[i - 2] || i > 4 && x === o[i - 2] && x === o[i - 4] && o[i - 1] === o[i - 3] && o[i - 3] === o[i - 5])) continue;
    return { c: o.map(x => x + home).join(''), r: o.map((_, i) => (long.includes(i) ? 2 : 1)).join(''), o: home ? 7 - home : 0 };
  }
}
const size = hard => (hard < .29 ? 5 : 7), whole = hard => Math.round(4 + 5 * hard);
function deal(rng, hard) {
  const n = size(hard), T = hard >= .5 && rng.chance(.1) ? { c: HYMN, r: '21212121', o: 0 } : tune(rng, n, whole(hard));
  return { n, ...T, at: 1, i: 0, h: -1, t: 0, k: 0, l: 3, own: 0, x: -1, w: 0 };      // at: notes in this round. i: how many you have played. h: which one the lyre plays next (-1: your turn), t: in how many ms. k: how many it has ever played to you. l: lamps. own: strings that play themselves. x: the slack one
}
const strings = s => [...new Set(s.c)].map(Number), asked = s => +s.c[s.i], owns = (s, k) => !!(s.own >> k & 1), ripe = s => strings(s).every(k => owns(s, k)), often = (s, k) => [...s.c].filter(x => +x === k).length;
/** Quicker, the longer the tune. */
const pace = (s, i) => Math.max(230, 440 - 30 * s.at) * (s.r[i] === '2' ? 1.55 : 1);
/** Which string a win under this one helps: this one; if the tune can do without it, the one it needs most. */
const helped = (s, k) => (often(s, k) && !owns(s, k) ? k : strings(s).filter(x => !owns(s, x)).sort((a, b) => often(s, b) - often(s, a) || Math.abs(a - k) - Math.abs(b - k))[0] ?? -1);

/* ---------- playing ---------- */
const until = (v, t) => { v.until = Math.max(v.until || 0, t); };
function pluck(s, k, ctx, how = 'you') { const { v, now } = ctx; (v.p ||= [])[k] = { t: now, how }; until(v, now + 1500); ctx.sound(k === s.x ? 'drop' : 'string', { k: k + s.o }); }
function hear(s, wait, v) { s.i = 0; s.h = 0; s.t = wait; if (v) v.dead = true; }
/** The note that was asked for has sounded. */
function right(s, ctx) {
  const { v, now } = ctx; s.i++; s.t = pace(s, s.i - 1) | 0; if (s.i < s.at) return;
  if (s.at === s.c.length) { v.ring = now; for (let k = 0; k < s.n; k++) if (k !== +s.c[s.i - 1]) (v.p ||= [])[k] = { t: now + 260 + 75 * k, how: 'ring' }; until(v, now + 3600); if (s.c === HYMN) ctx.say('Those were the strings that the first words of a hymn from Ugarit name, about 1400 BC.'); return; }
  s.at++; v.done = now; hear(s, 640, v);
}
function play(s, k, ctx, sure) {
  const { v, now } = ctx, rest = !v.on && s.at > 1; v.on = 1;
  if (sure) { s.h = -1; s.k = Math.max(s.k, s.at); } else if (rest) { hear(s, 420); pluck(s, k, ctx); return true; }      // you have been away: the tune first
  if (s.h >= 0) {
    if (s.h > 0 && k === +s.c[s.h - 1] && s.h < s.at) { pluck(s, k, ctx); return true; }      // playing along
    s.h = -1; s.i = 0; s.t = 400; v.turn = now; if (k !== asked(s) && !owns(s, asked(s))) { pluck(s, k, ctx); return true; }      // enough of that: your turn
  }
  while (s.h < 0 && s.i < s.at && k !== asked(s) && owns(s, asked(s))) { const j = asked(s); (v.p ||= [])[j] = { t: now, how: 'own' }; right(s, ctx); }
  if (s.h >= 0 || s.i >= s.c.length) return true;
  if (k === asked(s) || owns(s, k)) { pluck(s, k, ctx); if (k === asked(s)) right(s, ctx); return true; }
  ctx.sound('no'); s.w = asked(s); v.bad = { k, t: now, lamp: -1 }; v.p = (v.p || []).map(p => p && { ...p, end: now }); (v.p ||= [])[k] = { t: now, how: 'bad', end: now + 90 }; until(v, now + 900);
  if (s.i < s.k) { s.l--; v.bad.lamp = s.l; until(v, now + 5000); } hear(s, 950, v); return true;      // a note that was never played to you costs nothing
}

/* ---------- where things are ---------- */
const TOP = 122, BRIDGE = 446, MID = 540, BOX = 34, UP = 84;      // UP: how high the strings run
const geom = s => { const P = s.n > 5 ? 126 : 166, W = s.n > 5 ? 117 : 150; return { P, W, X: k => 500 + (k - (s.n - 1) / 2) * P, T: k => 500 + (k - (s.n - 1) / 2) * P * .965 }; };
/** The string a finger is on: as wide as its plate, from the yoke down to it. */
function under(s, a) { if (a.slot) return +a.slot.slice(1); const { P, W, X } = geom(s), k = Math.round((a.x - 500) / P + (s.n - 1) / 2); return k >= 0 && k < s.n && a.y > 20 && a.y < MID + W / 2 + 12 && Math.abs(a.x - X(k)) <= P / 2 ? k : -1; }
const BULL = { x: 158, y: 812, r: 160 }, onBull = a => !a.slot && Math.abs(a.x - BULL.x) < 135 && Math.abs(a.y - BULL.y) < 165;

/* ---------- colours ---------- */
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const board = (a, b) => mix(mix(mix(M.bitumen, M.carnelian, a), M.jasper, b), M.slate, .12), wood = board(.42, .2);      // red wood, oiled
  o = { wood, wood2: mix(wood, M.bitumen, .4), ground: board(.38, .12), mat: board(.46, .22), inlay: mix(M.shell, M.jasper, .10), pitch: mix(M.bitumen, M.lapis, .10), gut: mix(M.shell, M.jasper, .30) };
  looks.set(pal.tint, o); return o;
}
const z = (g, a, b) => { if (g.carve) a === undefined ? g.at() : g.at(a, b); };
const shine = (v, k, now) => { const p = v?.p?.[k]; if (!p || now < p.t) return 0; const a = now - p.t, e = p.end === undefined ? 0 : now - p.end; return e > 0 ? Math.max(0, 1 - e / 140) * Math.exp(-a / 600) : Math.exp(-a / (p.how === 'ring' ? 900 : 520)) * (a > 1450 ? 0 : 1); };
const calls = (s, v) => (s.h < 0 && s.i === 0 && (s.at === 1 || !v?.on) && !(s.i >= s.c.length) && s.l > 0 ? asked(s) : -1);

/* ---------- the shell pictures ----------
   On the lyre of Ur the beasts make the music: an ass plays, a jackal shakes the sistrum, a lion brings the jar. Closed lines through points, soft at each; twice the same point is a corner. */
const blob = (g, x, y, s, str, color) => {
  const n = str.split(' ').map(p => p.split(',').map(Number)), P = n.map(([a, b]) => [x + a * s, y + b * s]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.fillStyle = color; g.beginPath(); g.moveTo(...mid(P[P.length - 1], P[0]));
  for (let i = 0; i < P.length; i++) g.quadraticCurveTo(...P[i], ...mid(P[i], P[(i + 1) % P.length])); g.closePath(); g.fill();
};
const ASS = '44,44 40,22 34,2 34,2 50,14 56,34 60,16 62,-4 62,-4 74,14 72,38 90,50 112,66 118,76 108,84 92,80 78,82 74,96 88,108 112,112 134,104 142,108 136,118 112,128 90,126 84,140 96,152 118,158 128,172 134,196 134,200 112,200 112,200 108,184 88,178 60,182 40,200 40,200 10,200 10,200 20,186 14,162 22,130 34,100 40,72';
const HARP = '130,196 126,150 118,124 118,124 126,118 134,122 138,66 140,40 140,40 148,40 148,40 146,120 146,120 206,120 206,120 212,30 212,30 220,30 220,30 216,126 222,150 214,196 214,196';
const LION = '60,200 60,200 34,200 34,200 44,182 40,150 32,118 34,90 24,70 26,42 44,22 70,20 88,32 104,42 108,54 98,60 88,60 92,68 80,72 86,86 106,92 128,86 134,94 118,106 92,110 82,126 84,150 92,176 104,190 108,200 108,200 78,200 78,200 72,180 66,160 60,180';
const JAR = '120,66 146,66 146,66 142,74 156,92 156,112 144,128 122,128 110,112 110,92 124,74';
const DOG = '58,200 58,200 30,200 30,200 40,184 36,152 38,120 30,96 34,72 34,48 28,26 28,26 44,38 52,40 60,22 60,22 66,44 82,56 104,62 104,70 84,74 74,80 74,92 92,96 112,84 118,90 106,106 82,114 76,130 80,156 92,182 102,194 102,200 102,200 74,200 74,200 66,172 60,176';
function frieze(g, L, z0) {
  const X = 316, Y = 646, W = 646, H = 206; z(g, z0, 6); g.fillStyle = L.inlay; rr(g, X, Y, W, H, 10); g.fill(); z(g, z0 + 6, 3); g.fillStyle = L.pitch; g.fillRect(X + 8, Y + 8, W - 16, H - 16);
  if (!fine(g, 200, 26)) return; const y = Y + 12, s = .89, a = X + 22, b = X + 262, c = X + 412, i = L.inlay; z(g, z0 + 9, 5); blob(g, a, y, s, ASS, i); blob(g, a, y, s, HARP, i); blob(g, b, y, s, DOG, i); blob(g, c, y, s, LION, i); blob(g, c, y, s, JAR, M.lapis);
  if (!fine(g, 100, 26)) return; for (let k = 0; k < 5; k++) line(g, [[a + (156 + k * 11) * s, y + 44 * s], [a + (154 + k * 10) * s, y + 120 * s]], 3, i, 'butt'); line(g, [[a + 134 * s, y + 40 * s], [a + 222 * s, y + 32 * s]], 8, M.carnelian);
  z(g, z0 + 14, 3); disc(g, a + 222 * s, y + 140 * s, 9, M.lapis); disc(g, a + 72 * s, y + 52 * s, 4, M.bitumen); disc(g, b + 66 * s, y + 56 * s, 4, M.bitumen); disc(g, c + 72 * s, y + 40 * s, 4.5, M.bitumen);
  z(g, z0 + 9, 5); ring(g, b + 124 * s, y + 60 * s, 15, 6, i); line(g, [[b + 118 * s, y + 76 * s], [b + 108 * s, y + 104 * s]], 6, i); for (const q of [50, 62]) line(g, [[b + 106 * s, y + q * s], [b + 142 * s, y + (q - 3) * s]], 3, M.carnelian, 'butt');
  for (let k = 0; k < 6; k++) { const q = c + (186 + 0) * s, r = y + (30 + k * 30) * s; z(g, z0 + 9, 5); ring(g, q, r, 11, 5, k & 1 ? M.lapis : M.carnelian); disc(g, q, r, 5, i); }
}
/** Two posts set with shell, lapis and red stone, in bitumen. */
function post(g, L, x) {
  const w = 42, a = x - w / 2; z(g, BOX, 46); g.fillStyle = L.pitch; rr(g, a, 80, w, 566, 8); g.fill(); z(g, BOX + 46, 5);
  for (let k = 0; k < 8; k++) { const y = 162 + k * 60; g.fillStyle = M.lapis; g.fillRect(a + 4, y, w - 8, 14); g.fillStyle = M.carnelian; g.fillRect(a + 4, y + 17, w - 8, 5); if (fine(g, 40, 7)) for (const [p, c] of [[[[a + 4, y + 26], [a + w - 4, y + 26], [x, y + 39]], L.inlay], [[[a + 4, y + 53], [a + w - 4, y + 53], [x, y + 40]], L.inlay]]) poly(g, p, c); }
  z(g, BOX, 52); g.fillStyle = M.gold; rr(g, a - 3, 80, w + 6, 74, 10); g.fill();
}
/** Its number in wedges, as they wrote it: 1 to 7. */
const ROWS = [[1], [2], [3], [2, 2], [3, 2], [3, 3], [4, 3]];
function wedges(g, k, color, r = 1) {
  const R = ROWS[k], many = Math.max(...R), w = Math.min(150, 520 / many / 2) * r, h = (R.length > 1 ? 330 : 520) * r; R.forEach((m, j) => { const y = 500 + (j - (R.length - 1) / 2) * 360 * r - h / 2; for (let i = 0; i < m; i++) { const x = 500 + (i - (m - 1) / 2) * w * 2.3; poly(g, [[x - w, y], [x + w, y], [x + w * .30, y + h * .42], [x, y + h], [x - w * .30, y + h * .42]], color); } });
}

/** The bull, as he looks at you: gold, with a beard of lapis. sing: 0 to 1. */
function bull(g, L, sing) {
  const { x, y } = BULL, G = M.gold, G2 = mix(M.gold, M.bitumen, .3), p = (a, c) => poly(g, a.map(([u, w]) => [x + u, y + w]), c), both = f => { f(1); f(-1); };
  for (let i = 0; i < 7; i++) { const u = (i - 3) * 20; line(g, [[x + u * .8, y + 60], [x + u, y + 118 + 14 * Math.cos(i - 3)], [x + u * 1.12, y + 150 + 12 * Math.cos(i - 3)]], 17, i & 1 ? M.lapis : mix(M.lapis, M.shell, .14)); disc(g, x + u * 1.12, y + 156 + 12 * Math.cos(i - 3), 11, i & 1 ? mix(M.lapis, M.shell, .14) : M.lapis); }
  both(q => { g.strokeStyle = G; g.lineCap = 'round'; for (const [w, a] of [[30, 0], [24, .33], [15, .66]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x + q * (36 + 60 * a), y - 74 - 10 * a); g.quadraticCurveTo(x + q * 122, y - 92, x + q * (108 - 22 * a), y - 128 - 26 * a); g.stroke(); } p([[q * 50, -44], [q * 96, -58], [q * 128, -38], [q * 100, -20], [q * 54, -20]], G); p([[q * 66, -40], [q * 98, -47], [q * 112, -38], [q * 94, -28]], G2); });
  p([[-46, -92], [46, -92], [66, -50], [58, -4], [44, 40], [46, 74], [28, 96], [-28, 96], [-46, 74], [-44, 40], [-58, -4], [-66, -50]], G); for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) disc(g, x + i * 17, y - 86 + r * 18, 9.5, M.lapis);
  both(q => { p([[q * 18, -30], [q * 36, -42], [q * 58, -30], [q * 38, -16]], M.shell); disc(g, x + q * 38, y - 29, 11, M.lapis); disc(g, x + q * 38, y - 29, 5, sing > .1 ? M.gold : M.bitumen); disc(g, x + q * 19, y + 62, 7, G2); }); line(g, [[x - 26, y + 84], [x, y + 78], [x + 26, y + 84]], 6, G2);
}
/** The string as it swings: a line, and the ghosts of where it has just been. */
function swing(g, L, k, x0, x1, p, now, calm, own, lure) {
  const e = shine({ p: [p] }, 0, now), a = calm ? 0 : e * 26, w = [1, Math.cos((now - (p?.t || 0)) * .075)], c = e > .03 || lure ? LIGHT[k] : own ? mix(L.gut, LIGHT[k], .6) : L.gut, arc = (d, lw, al, col) => fade(g, al, () => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x1, TOP); g.quadraticCurveTo((x0 + x1) / 2 + 2 * d, (TOP + BRIDGE) / 2, x0, BRIDGE); g.stroke(); });
  if (e > .03 || lure) arc(0, 46, .20 + .25 * e, c); if (a > 1.5) { arc(a, 6, .4, c); arc(-a, 6, .4, c); arc(a * .6, 5, .3, c); arc(-a * .6, 5, .3, c); } arc(a * w[1], 9 + 5 * e, 1, c);
}

export default {
  id: 'lyre', name: 'The lyre', age: 'Ur, Iraq, about 2500 BC',
  rule: 'Hear the tune, then play it back. Each time it grows by a note. Tap the bull to hear it again.',
  boonRule: 'Win inside a string and it plays its own notes from then on.',
  press: true, keys: ['1', '2', '3', '4', '5', '6', '7', '0'], noTween: true, relief: { tile: 66, inset: .95, overAt: 120 }, dusk: .35,
  sign(g, ink) { line(g, [[150, 190], [230, 700]], 78, ink); line(g, [[850, 190], [770, 700]], 78, ink); line(g, [[90, 180], [910, 180]], 92, ink); for (const x of [370, 500, 630]) line(g, [[x, 180], [x, 700]], 44, ink, 'butt'); rr(g, 150, 660, 700, 240, 90); g.fillStyle = ink; g.fill(); },

  init(rng, { hard }) { return deal(rng, hard); },
  /** The whole tune is asked for, and every string but one plays by itself. */
  near(rng, { hard }) { const s = deal(rng, hard), all = strings(s), home = rng.pick(all); s.at = s.k = s.c.length; for (const k of all) if (k !== home) s.own |= 1 << k; return { s, home: 's' + home }; },
  /** One string that the tune needs hangs slack. Only from inside can it be drawn tight. */
  sealed(rng, { hard }) { const s = deal(rng, hard), all = strings(s).filter(k => k !== +s.c[0]); s.x = rng.pick(all); return { s, key: 's' + s.x }; },
  shut(s) { return s.x >= 0 && often(s, s.x) && !owns(s, s.x) ? 's' + s.x : null; },
  wound(s) { return 's' + s.w; },

  slots(s, pal) {
    const { W, X } = geom(s); return Array.from({ length: s.n }, (_, k) => ({ id: 's' + k, x: X(k) - W / 2, y: MID - W / 2, s: W, tint: mix(HUES[k], M.bitumen, k === 1 ? .34 : .16), dim: .85,
      label: k === s.x ? `the slack ${ORD[k]} string` : owns(s, k) ? `the ${ORD[k]} string, which plays by itself` : `the ${ORD[k]} string` }));
  },
  live(s, v, now) { return now < (v.until || 0); },
  base(g, s, pal) {
    const L = look(pal); if (g.carve) { g.fillStyle = L.ground; g.fillRect(0, 0, 1000, 1000); } else { tray(g, pal); g.fillStyle = L.ground; g.fillRect(30, 60, 940, 420); }
    if (fine(g, 30, 7)) { z(g, 0, 6); g.fillStyle = L.mat; for (let r = 0; r < 6; r++) for (let c = 0; c < 11; c++) (r + c) & 1 ? g.fillRect(66 + c * 79, 84 + r * 60, 72, 24) : g.fillRect(66 + c * 79, 113 + r * 60, 72, 24); }
    z(g, 0, BOX); g.fillStyle = L.wood; g.beginPath(); g.moveTo(8, 462); g.quadraticCurveTo(8, 452, 24, 452); g.lineTo(976, 452); g.quadraticCurveTo(992, 452, 992, 470); g.lineTo(992, 930); g.quadraticCurveTo(992, 990, 930, 990); g.lineTo(70, 990); g.quadraticCurveTo(8, 990, 8, 930); g.closePath(); g.fill();
    post(g, L, 33); post(g, L, 967); frieze(g, L, BOX); z(g, BOX, 5); g.fillStyle = L.inlay; g.fillRect(56, 622, 888, 5); if (fine(g, 30, 7)) for (let k = 0; k < 37; k++) { g.fillStyle = [M.lapis, L.inlay, M.carnelian, L.inlay][k & 3]; g.fillRect(58 + k * 24, 629, 20, 8); } z(g);
  },
  /** A plate let into the wood of the sound box, standing out of it a little. */
  cell(g, s, slot) { if (g.carve) { const h = (BOX + 9) / slot.s * 1000; g.at(0, h); g.top = h; } tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 70); if (g.carve) g.at(); },
  face(g, s, slot, pal, v, now = 0) {
    const k = +slot.id.slice(1), e = shine(v, k, now), lure = calls(s, v) === k, bad = v?.bad?.k === k && now - v.bad.t < 700, c = bad ? mix(HUES[k], M.bitumen, .5) : mix(LIGHT[k], M.shell, .25 + .4 * e), mine = s.h < 0 && s.l > 0, on = Math.max(e, lure ? .8 : 0);
    const h = (BOX + 9) / slot.s * 1000; if (g.carve) { g.at(h, 34); g.glow = on * 2.4; } const edge = on > .05 ? LIGHT[k] : mine ? mix(M.shell, slot.tint, .25) : mix(slot.tint, M.bitumen, .45); g.strokeStyle = edge; g.lineWidth = 46; rr(g, 46, 46, 908, 908, 60); g.stroke();
    if (owns(s, k)) { if (g.carve) g.glow = 0; for (const [x, y] of [[120, 120], [880, 120], [120, 880], [880, 880]]) { if (g.carve) g.solid('bead', { x, y, z: h - 20, s: 200, color: M.gold }); else { disc(g, x, y, 78, M.gold); disc(g, x, y, 34, M.bitumen); } } }
    if (g.carve) { g.at(h, 52); g.glow = on * 2.2; g.top = h + 60; } wedges(g, k, k === s.x ? mix(HUES[k], M.bitumen, .5) : c, 1); if (g.carve) { g.at(); g.glow = 0; }
  },
  over(g, s, pal, v = {}, now = 0) {
    const L = look(pal), { X, T, P } = geom(s), lure = calls(s, v), sing = s.h >= 0 ? 1 : 0;
    z(g, BOX, UP - BOX - 3); g.fillStyle = L.inlay; rr(g, X(0) - P * .42, BRIDGE - 8, X(s.n - 1) - X(0) + P * .84, 18, 6); g.fill(); z(g);
    for (let k = 0; k < s.n; k++) {
      if (k === s.x) { z(g, 6, 9); g.strokeStyle = L.gut; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(T(k), TOP); g.bezierCurveTo(T(k) + 70, 260, X(k) - 90, 330, X(k) + 6, BRIDGE - 20); g.stroke(); z(g); continue; }
      const p = v.p?.[k]; if (g.carve) this.string3(g, s, L, k, X(k), T(k), p, now, lure === k); else swing(g, L, k, X(k), T(k), p, now, v.calm, owns(s, k), lure === k);
    }
    this.yoke(g, L, s, T); if (g.carve) g.solid(made('lyre bull'), { x: BULL.x, y: BULL.y, s: 310, z: BOX + 2, tilt: .22, color: mix(M.gold, M.jasper, .16), rim: M.lapis, glow: .03 + sing * .10 }); else bull(g, L, sing); this.beads(g, s, L, v, now); this.lamps(g, s, L, v, now);
    if (g.carve && v.ring) g.solid('lyre ring', { x: 500, y: 500, s: 1000, z: 140, color: M.gold, glow: v.ring / 1000 });
  },
  yoke(g, L, s, T) {
    if (g.carve) { g.solid(made('lyre yoke'), { x: 500, y: TOP, s: 1000, z: UP - 4, color: L.wood2, rim: M.gold }); for (let k = 0; k < s.n; k++) g.solid(made('lyre spool'), { x: T(k), y: TOP, s: 112, z: UP - 4, color: owns(s, k) ? M.gold : mix(HUES[k], M.shell, .12), rim: L.inlay, turn: k === s.x ? .3 : 0 }); return; }
    line(g, [[14, TOP], [986, TOP]], 46, L.wood2); line(g, [[14, TOP], [60, TOP]], 50, M.gold); line(g, [[940, TOP], [986, TOP]], 50, M.gold); for (let k = 0; k < s.n; k++) { g.fillStyle = owns(s, k) ? M.gold : LIGHT[k]; g.fillRect(T(k) - 20, TOP - 27, 40, 54); if (fine(g, 20, 8)) { g.fillStyle = L.pitch; for (const d of [-9, 5]) g.fillRect(T(k) + d, TOP - 27, 4, 54); } }
  },
  /** The tune, as long as it is: what you have played, what this round asks for, what is still to come. */
  beads(g, s, L, v, now) {
    const n = s.c.length, d = Math.min(58, 430 / n), x0 = 342, y = 920; for (let i = 0; i < n; i++) { const x = x0 + i * d, got = s.h < 0 ? i < s.i : i < s.h, r = d * .36, c = got ? (s.h < 0 ? LIGHT[+s.c[i]] : L.inlay) : L.pitch;
      if (g.carve) { g.at(BOX, 6); disc(g, x, y, r + 4, i < s.at ? L.inlay : L.wood2); g.at(BOX + 6, 3); disc(g, x, y, r, L.pitch); if (i < s.at) g.solid('bead', { x, y, z: BOX + 4, s: r * 2.5, color: got ? c : mix(L.inlay, L.pitch, .3), glow: got ? .85 : 0 }); g.at(); }
      else { disc(g, x, y, r + 4, i < s.at ? L.inlay : L.wood2); disc(g, x, y, r, c); } }
  },
  lamps(g, s, L, v, now) {
    for (let i = 0; i < 3; i++) { const x = 806 + i * 72, y = 918, on = i < s.l, out = v.bad?.lamp === i ? v.bad.t / 1000 : 0;
      if (g.carve) { const S = 78, z0 = BOX, tip = { x, y: y - S * .02, z: z0 + S * .25 }; g.solid('lamp', { x, y, s: S, z: z0, color: L.inlay }); g.solid('oil', { x, y, s: S, z: z0, color: M.bitumen, glow: on ? 1 : 0 }); if (on) { g.solid('pool', { ...tip, z: z0, s: 90, glow: -1 }); g.solid('flame', { ...tip, y: y + S * .42, s: 92, glow: 0 }); } else if (out) { g.solid('flame', { ...tip, y: y + S * .42, s: 92, glow: -out }); g.solid('smoke', { ...tip, y: y + S * .42, s: 92, glow: out }); } continue; }
      disc(g, x, y + 14, 29, L.inlay); disc(g, x, y + 14, 21, M.bitumen); if (on) { poly(g, [[x, y - 46], [x + 14, y - 8], [x + 9, y + 12], [x - 9, y + 12], [x - 14, y - 8]], M.jasper); poly(g, [[x, y - 24], [x + 7, y - 2], [x, y + 10], [x - 7, y - 2]], M.gold); } }
  },
  string3(g, s, L, k, x0, x1, p, now, lure) {
    const y0 = BRIDGE - 2, dx = x1 - x0, dy = TOP - y0, S = 126, glow = p && now - p.t < 1500 && now >= p.t ? (p.end !== undefined && now >= p.end ? -p.end / 1000 : p.t / 1000) : lure ? .5 : 0;
    g.solid('lyre string', { x: x0, y: y0, z: UP, s: S, kz: Math.hypot(dx, dy) / S, tilt: Math.PI / 2, turn: Math.PI - Math.atan2(dx, -dy), color: LIGHT[k], rim: LIGHT[k], glow });
  },

  act(s, a, ctx) {
    const { v } = ctx; let k = -1; if (a.type === 'key') { if (a.key === '0') return this.again(s, ctx); k = a.key >= '1' && a.key <= '7' ? +a.key - 1 : -1; if (k >= s.n) k = -1; } else if (a.type === 'tap' || a.type === 'press') { if (onBull(a)) return this.again(s, ctx); k = under(s, a); }
    if (k < 0 || s.l <= 0 || s.i >= s.c.length) return false;
    if (a.type === 'press' && a.slot && (!v.on && !v.run || k === s.x)) return false;      // at rest a plate is a cell like any other: tap it, or hold it and fall in
    if (k === s.x) { if (!a.sure) { ctx.sound('no'); v.bad = { k, t: ctx.now, lamp: -1 }; until(v, ctx.now + 700); } return false; }
    return play(s, k, ctx, a.sure);
  },
  /** Touch the bull and he sings it once more. */
  again(s, ctx) { if (s.h >= 0 || s.l <= 0 || s.i >= s.c.length) return false; ctx.v.on = 1; hear(s, 260, ctx.v); return true; },
  tick(s, dt, ctx) {
    const { v, now } = ctx; v.on = 1; let did = this.strum(s, ctx); if (s.i >= s.c.length || s.l <= 0) return did;
    if (s.h >= 0) { s.t = Math.round(s.t - dt); if (s.t > 0) return did; pluck(s, +s.c[s.h], ctx, 'lyre'); s.t = Math.max(60, s.t + pace(s, s.h)) | 0; s.h++; s.k = Math.max(s.k, s.h); if (s.h >= s.at) { s.h = -1; s.i = 0; s.t = Math.max(s.t, 420); v.turn = now; } return true; }
    if (s.i < s.at && owns(s, asked(s))) { s.t = Math.round(s.t - dt); if (s.t <= 0) { pluck(s, asked(s), ctx, 'own'); right(s, ctx); return true; } }
    return did;
  },
  /** A finger that slides plucks every string it crosses, at the moment it crosses it. */
  strum(s, ctx) {
    const { v } = ctx, F = ctx.hands?.fingers; if (!F?.length) { v.f = null; v.dead = false; return false; } const all = v.f ||= {}, { X } = geom(s); let did = false;
    for (const f of F) {
      let o = all[f.id]; if (!o) { o = all[f.id] = { x: f.x, k: under(s, { x: f.x0, y: f.y0 }), dead: false }; continue; } if (v.dead) o.dead = true; const a = o.x, b = f.x; o.x = b; if (o.dead || f.y < 20 || f.y > MID + 90) continue;
      const over = []; for (let k = 0; k < s.n; k++) if ((X(k) - a) * (X(k) - b) <= 0 && a !== b && k !== o.k && k !== s.x) over.push(k); if (b < a) over.reverse(); for (const k of over) { o.k = k; if (s.h >= 0 || s.i >= s.c.length || s.l <= 0) break; play(s, k, ctx); did = true; if (s.h >= 0) o.dead = true; }
    }
    v.dead = false; return did;
  },
  status(s) { return s.i >= s.c.length ? 'won' : s.l <= 0 ? 'lost' : null; },
  gift(s, id, ctx) { const k = +id.slice(1), j = helped(s, k), slack = j === s.x; if (j >= 0) { s.own |= 1 << j; if (slack) s.x = -1; pluck(s, j, ctx, 'own'); } ctx.v.on = 0; return [k, j, slack]; },
  boon(s, id, ctx) {
    const [k, j, slack] = this.gift(s, id, ctx); if (j < 0) return 'Every string plays by itself already.';
    if (ripe(s)) { s.at = s.i = s.c.length; s.h = -1; ctx.v.ring = ctx.now; until(ctx.v, ctx.now + 3600); return 'Now every string plays by itself, and the tune comes home.'; }
    if (s.at > 1) hear(s, 900, ctx.v); else s.t = 500; return slack ? 'The string is drawn tight again, and plays by itself.' : j === k ? 'This string plays its own notes from now on.' : `The tune can do without this string, so the ${ORD[j]} plays by itself instead.`;
  },
  revive(s, id, ctx) { const [k, j] = this.gift(s, id, ctx); s.l = 2; hear(s, 900, ctx.v); return j < 0 ? 'Two lamps burn again.' : `Two lamps burn again, and the ${ORD[j]} string plays by itself.`; },
  stake(s, id) {
    const k = +id.slice(1), j = helped(s, k), lamp = s.l <= 0 ? 'two lamps burn again and ' : ''; if (j < 0) return 'nothing changes, because every string plays by itself';
    const last = !lamp && strings(s).every(x => x === j || owns(s, x)) ? ', and with that the whole tune' : ''; return lamp + (j === s.x ? 'this string is drawn tight and plays by itself' : j === k ? 'this string plays its own notes from then on' : `the ${ORD[j]} string plays by itself`) + last;
  },
  auto(s) { if (s.i >= s.c.length || s.l <= 0 || asked(s) === s.x) return null; return { type: 'tap', slot: 's' + asked(s), sure: 1 }; },
};
