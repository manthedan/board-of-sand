// The Royal Game of Ur, standing upright. You run down the right side, up the
// shared middle and out on the right; they mirror you on the left.
import { M, tray, tile, disc, ring, line, poly, piece, rosette, rr, text, mix, shade, fine, fade, clamp, easeOut } from '../lib.js';

/* ---------- the board ---------- */
const P = 112, X0 = 332, Y0 = 52, IN = 3;            // pitch, corner and inset of the squares
const HOME = 15;                                     // places: 0 waiting, 1 to 14 on the path, 15 home
const isRosette = p => p === 4 || p === 8 || p === 14;
const shared = p => p >= 5 && p <= 12;
const col = who => (who === 1 ? 2 : 0);
/** [row, column] of place p on the path of `who` */
const spot = (who, p) => (p <= 4 ? [3 + p, col(who)] : p <= 12 ? [12 - p, 1] : [p - 13, col(who)]);
const key = ([r, c]) => r * 3 + c;
/** where on the path of `who` a square is, or 0 */
const placeOf = (who, k) => { for (let p = 1; p < HOME; p++) if (key(spot(who, p)) === k) return p; return 0; };

// r rosette, e eyes, d five dots on carnelian, b five dots on lapis, z stepped lozenge
const PLAN = ['dzd', 'rbr', ' e ', ' b ', 'ere', 'dzd', 'ebe', 'rzr'];
const SQUARES = PLAN.flatMap((row, r) => [...row].map((kind, c) => ({ kind, r, c, k: r * 3 + c }))).filter(q => q.kind !== ' ');
const TINT = { r: M.shell, e: M.turquoise, d: M.carnelian, b: M.lapis, z: M.slate };
const NAME = { r: 'a rosette', e: 'a square of eyes', d: 'a red square of five dots', b: 'a blue square of five dots', z: 'a stepped lozenge' };
const kindAt = Object.fromEntries(SQUARES.map(q => [q.k, q.kind]));
const SQ = SQUARES.map((q, i) => ({ ...q, slot: { id: 'c' + q.k, x: X0 + q.c * P + IN, y: Y0 + q.r * P + IN, s: P - 2 * IN, tint: shade(TINT[q.kind], (i % 3 - 1) * .012), label: q.k === 13 ? 'the middle rosette' : NAME[q.kind], enter: 'none' } }));

/* ---------- beside the board: racks and dice ---------- */
const SIDE = 826;                                    // centre line of your side; theirs is mirrored
const flip = (who, x, w = 0) => (who === 1 ? x : 1000 - x - w);
function rack(n, i, y) {                             // the place of piece i in a rack centred on y
  const across = n === 4 ? 2 : Math.min(n, 3), s = across === 2 ? 112 : 88, rows = Math.ceil(n / across);
  const r = (i / across) | 0, inRow = r === rows - 1 ? n - r * across : across;
  return [SIDE - inRow * s / 2 + (i - r * across) * s, y - rows * s / 2 + r * s, s];
}
const HOMEY = 212, WAITY = 452;
const seat = (n, who, i, y) => { const [x, yy, s] = rack(n, i, y); return { x: flip(who, x, s) + IN, y: yy + IN, s: s - 2 * IN }; };
const DICE = [[-64, -47, -.13], [63, -78, 1.17], [-63, 52, .95], [65, 83, .1]], DY = 712, DR = 66, ROLL = 400;

/* ---------- rules ---------- */
const men = (s, who) => (who === 1 ? s.a : s.b);
const dice = (s, who) => (who === 1 ? s.da : s.db);
const total = d => d.reduce((x, y) => x + y, 0);
function can(s, who, i, n) {
  const mine = men(s, who), p = mine[i], to = p + n;
  if (!n || p >= HOME || to > HOME) return false;
  if (to === HOME) return true;
  return !mine.includes(to) && !(to === 8 && men(s, 3 - who).includes(8));
}
const legal = s => { const n = total(dice(s, s.turn)); return men(s, s.turn).map((p, i) => i).filter(i => can(s, s.turn, i, n)); };
const yours = s => s.turn === 1 && s.ph === 'move' && !s.hop;

function toss(s, ctx) {
  const who = s.turn, d = dice(s, who), luck = who === 1 ? s.lucky : s.skip;
  for (let i = 0; i < 4; i++) { const r = ctx.rng.int(2); d[i] = luck ? (who === 1 ? 1 : 0) : r; }
  if (who === 1) s.lucky = 0; else s.skip = 0;
  ctx.v.toss = ctx.now; ctx.sound('dice');
  s.ph = legal(s).length ? 'move' : 'pass';
  const n = total(d);
  if (s.ph === 'pass') ctx.say(who === 2 ? (n ? `They throw ${n} and cannot move.` : 'They throw 0.') : n ? `You throw ${n}. No piece can move.` : 'You throw 0. No move this time.');
}
function setOff(s, i, ctx) {
  s.hop = [s.turn, i, men(s, s.turn)[i] + total(dice(s, s.turn))];
  hop(s, ctx);
}
function hop(s, ctx) {
  const [who, i, to] = s.hop, mine = men(s, who);
  if (++mine[i] < to) { ctx.sound('tick'); return; }
  land(s, ctx);
}
function land(s, ctx) {
  const [who, i, p] = s.hop, foes = men(s, 3 - who), j = shared(p) ? foes.indexOf(p) : -1;
  men(s, who)[i] = p; s.hop = null; s.ph = 'throw'; if (p === HOME && who === 2) s.fin = i;
  if (!isRosette(p)) s.turn = 3 - who;
  if (j >= 0) foes[j] = 0;
  if (!ctx) return;
  ctx.sound(j >= 0 || (p === HOME && who === 1) ? 'clear' : who === 1 ? 'place' : 'reply');
  if (j >= 0) ctx.say(who === 1 ? 'Their piece goes back to the start.' : 'Your piece goes back to the start.');
  else if (isRosette(p)) ctx.say(who === 1 ? 'A rosette. Throw again.' : 'A rosette. They throw again.');
}

// chance to be hit on place p by the next throw
const ODDS = [0, 4 / 16, 6 / 16, 4 / 16, 1 / 16];
const risk = (p, foes) => (shared(p) && p !== 8 ? foes.reduce((x, f) => x + (ODDS[p - f] || 0), 0) : 0);
function worth(s, who, i, n) {
  const foes = men(s, 3 - who), p = men(s, who)[i], to = p + n;
  let v = to * .06 + (risk(p, foes) - risk(to, foes)) * (to * .8) + (p === 0 ? .7 : 0);
  if (to === HOME) v += 3.5;
  if (isRosette(to)) v += to === 8 ? 6 : 4.5;
  if (shared(to) && foes.includes(to)) v += 3 + to * .7;
  if (p === 8) v -= 1.6;
  return v;
}
function best(s) {
  const n = total(dice(s, s.turn)); let top = -1, v = -1e9;
  for (const i of legal(s)) { const w = worth(s, s.turn, i, n); if (w > v) { v = w; top = i; } }
  return top;
}

/* ---------- boons ---------- */
const rearmost = (s, before = HOME) => s.a.reduce((b, p, i) => (p < before && (b < 0 || p < s.a[b]) ? i : b), -1);
function next(s, i) {                                // the next free rosette, or home from the middle one on
  const p = s.a[i], free = q => p < q && !s.a.includes(q);
  return free(4) ? 4 : free(8) ? 8 : HOME;
}
function leap(s, i, to) {
  const j = shared(to) ? s.b.indexOf(to) : -1;
  if (j >= 0) s.b[j] = 0;
  s.a[i] = to;
}
function recheck(s) { if (s.ph !== 'throw') s.ph = legal(s).length ? 'move' : 'pass'; }

/* ---------- inlay: every ornament is drawn in a 1000 x 1000 square ---------- */
function petals(g, r, one, two, heart) {
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), w = .4;
    g.fillStyle = i & 1 ? two : one; g.beginPath(); g.moveTo(500 + c * r * .16, 500 + s * r * .16);
    g.quadraticCurveTo(500 + Math.cos(a - w) * r * .84, 500 + Math.sin(a - w) * r * .84, 500 + c * r, 500 + s * r);
    g.quadraticCurveTo(500 + Math.cos(a + w) * r * .84, 500 + Math.sin(a + w) * r * .84, 500 + c * r * .16, 500 + s * r * .16);
    g.fill();
  }
  disc(g, 500, 500, r * .19, heart);
}
const almond = (g, x, y, w, h, color) => {
  g.fillStyle = color; g.beginPath(); g.moveTo(x - w, y);
  g.quadraticCurveTo(x, y - h * 2, x + w, y); g.quadraticCurveTo(x, y + h * 2, x - w, y); g.fill();
};
const FIVE = [[500, 500], [235, 235], [765, 235], [235, 765], [765, 765]];
function stepped(g, r, n, color) {                   // a lozenge with stairs for sides
  const u = r / (n - .5); g.fillStyle = color; g.beginPath();
  for (let j = 1 - n; j < n; j++) { const w = (n - Math.abs(j) - .5) * u; g.rect(500 - w, 500 + (j - .5) * u - 1, 2 * w, u + 2); }
  g.fill();
}
function ornament(g, kind, tint) {
  if (kind === 'r') {
    disc(g, 500, 500, 480, M.shell);
    petals(g, 455, M.lapis, M.carnelian, M.bitumen);
  } else if (kind === 'e') {
    for (const [x, y] of [[265, 275], [735, 275], [265, 725], [735, 725]]) {
      almond(g, x, y, 215, 165, M.bitumen); almond(g, x, y, 180, 128, M.shell); disc(g, x, y, 82, M.lapis);
      if (fine(g, 60, 4)) disc(g, x, y, 36, M.bitumen);
    }
  } else if (kind === 'd' || kind === 'b') {
    for (const [x, y] of FIVE) { disc(g, x, y, 128, M.shell); if (fine(g, 90, 4)) disc(g, x, y, 58, kind === 'd' ? M.lapis : M.carnelian); }
  } else {
    stepped(g, 440, 4, M.shell); stepped(g, 262, 3, M.carnelian); disc(g, 500, 500, 84, M.shell);
  }
}
/** The same ornaments cut as inlay: no ground of their own, so that the little board shows between the stones. */
function inlay(g, kind) {
  if (kind === 'r') { ring(g, 500, 500, 462, 26, M.bitumen); petals(g, 440, M.lapis, M.carnelian, M.bitumen); } else ornament(g, kind);
}
function man(g, who, pal, r) {
  const c = who === 1 ? pal.me : pal.foe, dot = c === M.shell ? M.lapis : M.shell;
  disc(g, 500, 500, r * 1.1, M.bitumen);
  piece(g, 500, 500, r, c, who === 1 ? pal.meRim : pal.foeRim);
  if (!fine(g, r, 12)) return;
  disc(g, 500, 500, r * .7, c);
  for (const [x, y] of FIVE) disc(g, 500 + (x - 500) * r * .00145, 500 + (y - 500) * r * .00145, r * .125, dot);
}
const frame = (g, color, w) => { g.strokeStyle = color; g.lineWidth = w; rr(g, w / 2, w / 2, 1000 - w, 1000 - w, 60); g.stroke(); };

function die(g, x, y, r, turn, body, tip, marked, edge) {
  const p = [0, 1, 2].map(i => { const a = turn - Math.PI / 2 + i * Math.PI * 2 / 3; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  line(g, [...p, p[0], p[1]], edge ? 24 : 16, edge || M.bitumen);
  p.forEach((q, i) => poly(g, [[x, y], q, p[(i + 1) % 3]], shade(body, [.03, -.05, -.1][i])));
  if (marked) { disc(g, x, y, r * .36, M.bitumen); disc(g, x, y, r * .28, tip); }
}
const settledDice = (v, now, time = ROLL) => !v || v.toss === undefined || !(now - v.toss < time) || now < v.toss;

/* ---------- in the round ---------- */
const DECK = 330, FALL = 720;                        // the squares lie on a thick body; real dice take longer to come to rest
/** The outline of the board with its bridge, `e` wider all round, with corners of radius q. */
function hull(g, e, q) {
  const [l, m, n, r] = [X0 - e, X0 + P - e, X0 + 2 * P + e, X0 + 3 * P + e], [t, a, b, u] = [Y0 - e, Y0 + 2 * P + e, Y0 + 4 * P - e, Y0 + 8 * P + e];
  const p = [[l, t], [r, t], [r, a], [n, a], [n, b], [r, b], [r, u], [l, u], [l, b], [m, b], [m, a], [l, a]], c = p.length, on = (p, o, d) => { const k = d / Math.hypot(o[0] - p[0], o[1] - p[1]); return [p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k]; };
  g.beginPath(); p.forEach((w, i) => { const x = on(w, p[(i + c - 1) % c], q), y = on(w, p[(i + 1) % c], q); i ? g.lineTo(...x) : g.moveTo(...x); g.quadraticCurveTo(...w, ...y); }); g.closePath(); g.fill();
}
const CORNER = [[0, 1], [-.942809, -.333333], [.471405, -.333333], [.471405, -.333333]], OVER = Math.acos(-1 / 3);
/** How high the middle of a die is when it touches the ground, tipped by `t`. */
const rests = t => { const c = Math.cos(t), s = Math.sin(t); let low = 0; for (const [y, z] of CORNER) low = Math.min(low, y * s + z * c); return -low * .5; };
/** 0..1 through one step along the path, or -1 when standing. */
const striding = (v, id, now) => { const e = v.map && !v.calm && v.map.get(id); return e && e.from && !e.pop ? clamp((now - e.t0) / (v.D || 140)) : -1; };
/** A disc of stone with five inlaid dots, standing on height z. */
function token(g, who, pal, z, glow = 0) { const c = who === 1 ? pal.me : pal.foe; g.solid('token', { x: 500, y: 500, s: 1060, kz: 1.55, z, color: c, rim: c === M.shell ? M.lapis : M.shell, glow }); g.top = z + 190; }
function throwDie(g, x, y, i, turn, up, q, who, color, rim, glow) {
  const e = easeOut(q), back = (1 - e) * (who === 1 ? 1 : -1), s = 150, tilt = (up ? 0 : -OVER) + (1 - e) * (9 + i * 1.7), hopp = Math.abs(Math.sin(e * Math.PI * (2.4 + i * .3))) * (1 - e) * 170;
  g.solid('die', { x: x + back * (60 + i * 45) * (i & 1 ? 1 : -1) * .6, y: y + back * (230 + i * 26), s, z: rests(tilt) * s + hopp + 6, color, rim, turn: -turn + (1 - e) * (5 - i * 2.3), tilt, glow });
}

export default {
  id: 'ur', name: 'Royal Game of Ur', age: 'Mesopotamia, about 2600 BC',
  rule: 'Tap the dice, then tap a marked piece to move it that far: down your side, up the middle and out. Bring all your pieces home first to win.',
  boonRule: 'Win inside your piece and it leaps to the next rosette or home; win inside theirs and it goes back to the start.',
  keys: ['space'], tween: 140, relief: { tile: 110, piece: 22, pieceStep: 12, bevel: 12 },

  init(rng, { hard }) {
    const n = hard < .2 ? 2 : hard < .6 ? 3 : 4;
    const s = { a: Array(n).fill(0), b: Array(n).fill(0), da: [0, 0, 0, 0], db: [0, 0, 0, 0], turn: 1, ph: 'throw', hop: null, lucky: 0, skip: 0, wit: +(.1 + .9 * hard).toFixed(2) };
    const far = rng.range(2, 4), late = far === 3 ? 1 : 3;                       // a short game is already under way
    s.a[0] = hard < .2 ? far + 4 : far; s.b[0] = hard < .2 ? 0 : far;
    if (n > 2) { s.a[1] = late; s.b[n - 1] = late; }
    return s;
  },
  near(rng, o) {
    const s = this.init(rng, o), n = s.a.length, i = rng.int(n), p = rng.range(9, 14);
    s.a.fill(HOME); s.a[i] = p;
    const at = rng.shuffle([1, 2, 3, 6, 8, 10, 11, 14].filter(q => q !== p));
    s.b = s.b.map((_, j) => (j === 0 ? 0 : j === n - 1 && n > 2 ? HOME : at[j]));
    if (n === 2) s.b[1] = at[0];
    return { s, home: 'p' + i };
  },

  slots(s, pal) {
    const n = s.a.length, on = new Set(), out = [], late = [];
    for (const who of [2, 1]) men(s, who).forEach((p, i) => {
      const k = { id: (who === 1 ? 'p' : 'q') + i, label: who === 1 ? 'your piece' : 'their piece' };
      if (p > 0 && p < HOME) {
        const [r, c] = spot(who, p), q = r * 3 + c; on.add(q);
        Object.assign(k, { x: X0 + c * P + IN, y: Y0 + r * P + IN, s: P - 2 * IN, tint: TINT[kindAt[q]] });
      } else {
        Object.assign(k, seat(n, who, i, p ? HOMEY : WAITY), { tint: p ? pal.accent : pal.cell });
        k.label += p ? ' at home' : ' that still waits';
      }
      (s.hop && s.hop[0] === who && s.hop[1] === i ? late : out).push(k);
    });
    return [...SQ.filter(q => !on.has(q.k)).map(q => q.slot), ...out, ...late];
  },

  base(g, s, pal) {
    tray(g, pal);
    const lite = mix(M.shell, pal.bg, .3), n = s.a.length;
    // the outline of the board, a strip in your colour on your side and theirs on the other
    const shape = e => { for (const [x, y, w, h] of [[0, 0, 3, 2], [1, 1, 1, 4], [0, 4, 3, 4]]) { rr(g, X0 + x * P - e, Y0 + y * P - e, w * P + 2 * e, h * P + 2 * e, e); g.fill(); } };
    for (const who of g.carve ? [] : [1, 2]) {
      g.save(); g.beginPath(); g.rect(who === 1 ? 500 : 0, 0, 500, 1000); g.clip();
      g.fillStyle = mix(who === 1 ? pal.me : pal.foe, who === 1 ? pal.meRim : pal.foeRim, .12); shape(15);
      g.restore();
    }
    if (g.carve) {                                   // a slab of bitumen, edged in both colours, and a bowl for each player's dice
      for (const who of [1, 2]) { g.save(); g.beginPath(); g.rect(who === 1 ? 500 : 0, 0, 500, 1000); g.clip(); g.fillStyle = who === 1 ? pal.me : pal.foe; g.at(0, 25); hull(g, 18, 16); g.restore(); }
      g.fillStyle = M.bitumen; g.at(0, 32); hull(g, 8, 10); g.at();
    }
    g.fillStyle = mix(M.bitumen, pal.bg, .25); if (!g.carve) shape(6);
    const out = yours(s) && s.a.some((p, i) => p + total(s.da) === HOME && can(s, 1, i, total(s.da)));
    for (const who of [1, 2]) {
      const color = mix(who === 1 ? pal.me : pal.foe, pal.bg, .25);
      for (let i = 0; i < n; i++) {
        const h = seat(n, who, i, HOMEY), w = seat(n, who, i, WAITY), glow = who === 1 && out, gold = mix(pal.accent, pal.bg, glow ? .1 : g.carve ? .2 : .5);
        const lit = g.carve ? (glow ? .5 : .16) : 0; g.glow = lit; g.fillStyle = gold; rr(g, h.x, h.y, h.s, h.s, 14); g.fill(); g.glow = 0;
        const e = glow ? 11 : 7; g.fillStyle = mix(pal.bg, M.bitumen, .4); rr(g, h.x + e, h.y + e, h.s - 2 * e, h.s - 2 * e, 9); g.fill();
        g.glow = lit; if (fine(g, h.s, 14)) rosette(g, h.x + h.s / 2, h.y + h.s / 2, h.s * .3, gold); g.glow = 0;
        g.fillStyle = mix(pal.bg, M.bitumen, .4); rr(g, w.x, w.y, w.s, w.s, 14); g.fill();
      }
      if (fine(g, 40, 6)) {                          // the way in and the way out
        const X = x => (who === 1 ? x : 1000 - x), cx = X0 + 2.5 * P, a = Y0 + 2 * P, b = Y0 + 4 * P;
        for (const [pts, tip, d] of [[[[cx, a + 28], [cx, a + 62], [cx + 40, a + 62]], [cx + 64, a + 62], 0], [[[cx + 58, b - 74], [cx, b - 74], [cx, b - 50]], [cx, b - 24], 1]]) {
          line(g, pts.map(([x, y]) => [X(x), y]), 12, color);
          const [x, y] = tip; poly(g, (d ? [[x, y], [x - 24, y - 30], [x + 24, y - 30]] : [[x, y], [x - 30, y - 24], [x - 30, y + 24]]).map(([u, w]) => [X(u), w]), color);
        }
      }
    }
  },
  cell(g, s, slot, pal, v, now) {
    const t = slot.id[0], p = t === 'c' ? 1 : men(s, t === 'p' ? 1 : 2)[+slot.id.slice(1)];
    if (g.carve) { const h = p > 0 && p < HOME ? DECK + (striding(v, slot.id, now) < 0 ? 10 : 4) : 110; g.at(0, h); g.top = h; }
    tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 90);
  },
  face(g, s, slot, pal, v, now) {
    const t = slot.id[0], i = +slot.id.slice(1), go = yours(s) && settledDice(v, now, g.carve ? FALL : ROLL), n = total(s.da);
    let k = i, mark = false;
    if (t === 'c') {
      if (g.carve) inlay(g, kindAt[i]);
      else { fade(g, .5, () => { g.fillStyle = slot.tint; rr(g, 40, 40, 920, 920, 70); g.fill(); }); ornament(g, kindAt[i], slot.tint); }
    } else {
      const who = t === 'p' ? 1 : 2, p = men(s, who)[i], on = p > 0 && p < HOME;
      k = on ? key(spot(who, p)) : -1;
      mark = go && who === 1 && can(s, 1, i, n);
      if (g.carve) {
        const q = striding(v, slot.id, now), z = (on ? DECK + 10 : 110) + 1; if (on) inlay(g, kindAt[k]);
        if (mark) { g.at(z, 70); ring(g, 500, 500, 455, 100, M.bitumen); g.at(z, 100); g.glow = .5; ring(g, 500, 500, 455, 62, pal.accent); g.glow = 0; g.at(); mark = false; }
        token(g, who, pal, z + (on ? 14 : 0) + (q < 0 ? 0 : Math.sin(Math.PI * q) * 330));
      } else {
        if (on && kindAt[k] === 'r') ornament(g, 'r');
        man(g, who, pal, on && kindAt[k] === 'r' ? 350 : 400);
      }
    }
    if (mark) { ring(g, 500, 500, 440, 96, M.bitumen); ring(g, 500, 500, 440, 64, pal.accent); }
    if (go && k >= 0 && s.a.some((p, j) => p + n < HOME && key(spot(1, p + n)) === k && can(s, 1, j, n))) { if (g.carve) g.at(DECK + 11, 60); frame(g, M.bitumen, 100); if (g.carve) { g.at(DECK + 11, 90); g.glow = .5; } frame(g, pal.accent, 72); }
  },
  over(g, s, pal, v, now) {
    for (const who of [1, 2]) {
      const live = s.turn === who && !this.status(s), d = dice(s, who), x = flip(who, SIDE), wait = live && s.ph === 'throw' && !s.hop;
      const q = live && fine(g, 1000, 215) && !settledDice(v, now) ? clamp((now - v.toss) / ROLL) : 1, spin = (1 - q) ** 2, known = live && !wait && q === 1;
      if (g.carve) {                                 // four real tetrahedra, two pale corners each; one that lies with a pale corner up counts
        const t = live && !v.calm && !settledDice(v, now, FALL) ? clamp((now - v.toss) / FALL) : 1, on = live && !wait && t === 1, mine = wait && who === 1, stone = pal.dark ? pal.cell : M.lapis;
        if (mine) { g.at(0, 9); g.glow = .5; g.fillStyle = pal.accent; g.beginPath(); for (const R of [155.5, 148.5]) for (let k = 0; k < 72; k++) g[k ? 'lineTo' : 'moveTo'](x + R * Math.cos(k * Math.PI / 36), DY + 4 + R * Math.sin(k * Math.PI / 36)); g.fill('evenodd'); g.glow = 0; }
        DICE.forEach(([dx, dy, turn], i) => throwDie(g, x + dx, DY + dy, i, turn, !wait && d[i], t, who, live ? stone : mix(stone, pal.bg, .5), live ? M.shell : mix(M.shell, pal.bg, .45), 0));
        if (on) { g.at(0, 12); text(g, String(total(d)), x, DY + 200, 110, M.shell); } g.at(); continue;
      }
      const body = live ? pal.cell : mix(pal.cell, pal.bg, .62), tip = live ? pal.ink : mix(pal.ink, pal.bg, .6);
      DICE.forEach(([dx, dy, turn], i) => die(g, x + dx * (1 + spin * .35), DY + dy * (1 + spin * .35), DR, turn + spin * (7 + i * 2), body, tip, d[i] && q === 1 && !(wait), wait && who === 1 ? pal.accent : null));
      if (known) text(g, String(total(d)), x, DY + 184, 110, M.shell);
    }
  },

  act(s, a, ctx) {
    if (this.pending(s) || this.status(s) || s.turn !== 1 || (a.type !== 'tap' && a.key !== 'space')) return false;
    if (s.ph === 'throw') { toss(s, ctx); return true; }
    const n = total(s.da), ways = legal(s);
    let i = -1;
    if (a.slot && a.slot[0] === 'p') i = +a.slot.slice(1);
    else if (a.slot) {                               // the square, or the enemy, where a piece would land
      const at = +a.slot.slice(1), k = a.slot[0] === 'c' ? at : s.b[at] > 0 && s.b[at] < HOME ? key(spot(2, s.b[at])) : -1;
      i = ways.find(j => s.a[j] + n < HOME && key(spot(1, s.a[j] + n)) === k) ?? -1;
    } else if (a.type === 'tap' && a.x > 680 && a.y < 330) i = ways.find(j => s.a[j] + n === HOME) ?? -1;
    if (!ways.includes(i) && ways.length === 1 && !(a.slot && a.slot[0] === 'p')) i = ways[0];
    if (!ways.includes(i)) { if (a.slot && a.slot[0] === 'p') { ctx.sound('no'); ctx.say(s.a[i] === HOME ? 'That piece is home.' : `That piece cannot move ${n}.`); } return false; }
    setOff(s, i, ctx);
    return true;
  },
  pending(s) {
    if (this.status(s)) return 0;
    return s.hop ? 130 : s.ph === 'pass' ? (s.turn === 1 ? 1100 : 900) : s.turn === 1 ? 0 : s.ph === 'throw' ? 550 : 820;
  },
  step(s, ctx) {
    if (s.hop) hop(s, ctx);
    else if (s.ph === 'pass') { s.ph = 'throw'; s.turn = 3 - s.turn; }
    else if (s.turn === 2 && s.ph === 'throw') toss(s, ctx);
    else if (s.turn === 2) setOff(s, ctx.rng.chance(s.wit) ? best(s) : ctx.rng.pick(legal(s)), ctx);
  },
  status(s) { return s.a.every(p => p === HOME) ? 'won' : s.b.every(p => p === HOME) ? 'lost' : null; },

  boon(s, id) {
    if (s.hop) land(s);
    const i = +id.slice(1); let msg;
    if (id[0] === 'q') {
      if (s.b[i]) { s.b[i] = 0; msg = 'Their piece goes back to the start.'; } else { s.skip = 1; msg = 'Their next throw will be 0.'; }
    } else {
      let j = i, to;
      if (id[0] === 'p') { if (s.a[i] === HOME) j = rearmost(s); to = j < 0 ? 0 : next(s, j); } else { to = placeOf(1, i); j = s.a.includes(to) ? -1 : rearmost(s, to); }
      if (j < 0 || !to) { s.lucky = 1; msg = 'Your next throw will be a 4.'; }
      else { leap(s, j, to); msg = to === HOME ? 'Your piece goes home.' : id[0] === 'p' ? 'Your piece leaps to a rosette.' : 'Your piece jumps onto the square.'; }
    }
    recheck(s);
    return msg;
  },
  /** The piece that came home last. */
  wound: s => 'q' + (s.fin ?? s.b.length - 1),
  revive(s, id, ctx) {
    const at = this.wound(s), w = +at.slice(1), was = s.a.slice(), last = s.a.filter(p => p !== HOME).length === 1; let say = id === at ? '' : this.boon(s, id, ctx); if (last && this.status(s) === 'won') { s.a = was; s.lucky = 1; s.skip = 0; say = 'Your next throw will be a 4.'; }      // home it goes by itself
    const left = a => a.reduce((x, p) => x + HOME - p, 0), back = []; if (s.b[w] === HOME) { s.b[w] = 0; back.push(w); }
    for (let i = 0; i < s.b.length && left(s.b) < left(s.a) * .8; i++) if (s.b[i] === HOME) { s.b[i] = 0; back.push(i); }      // one piece that has it all before it, against four of yours that have, is no race
    s.turn = 1; s.ph = 'throw'; s.hop = null; delete s.fin; const k = back.length;
    if (!say) return k === 1 ? 'Their last piece was never home. It starts again.' : `${k === 2 ? 'Two' : k === 3 ? 'Three' : 'Four'} of their pieces were never home. They start again.`;
    return !k ? say : say.slice(0, -1) + (k === 1 ? ', and their last piece starts again.' : `, and ${k === 2 ? 'two' : k === 3 ? 'three' : 'four'} of theirs start again.`);
  },
  stake(s, id) {
    const i = +id.slice(1);
    if (id[0] === 'q') return s.b[i] ? 'the piece around you goes back to the start' : 'their next throw is worth nothing';
    if (id[0] === 'p') return (s.a[i] === HOME ? 'your rearmost piece' : 'the piece around you') + (next(s, s.a[i] === HOME ? Math.max(0, rearmost(s)) : i) === HOME ? ' goes home' : ' leaps to the next rosette');
    const to = placeOf(1, i);
    return to && !s.a.includes(to) && rearmost(s, to) >= 0 ? 'your rearmost piece jumps onto this square' : 'your next throw is a 4';
  },
  auto(s) {
    if (this.status(s)) return null;
    if (s.turn === 1 && s.ph === 'move' && !s.hop) return { type: 'tap', slot: 'p' + best(s) };
    return { type: 'tap', x: SIDE, y: DY, slot: null };
  },
};
