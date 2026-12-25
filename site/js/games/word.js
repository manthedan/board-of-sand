// The word. Five letters are hidden, and every try says of each of its letters whether it belongs there, somewhere else, or nowhere.
import { M, palette, tray, tile, line, ring, disc, poly, text, rr, mix, shade, fine, fade, clamp, lerp, easeOut } from '../lib.js';
import { made, settle } from '../stage/place.js';
import { ANSWERS, real } from './words.js';

/* ---------- what is known ---------- */
const ABC = 'abcdefghijklmnopqrstuvwxyz', ORD = ['first', 'second', 'third', 'fourth', 'fifth'], ALL = 31, up = c => c.toUpperCase();
const bits = m => [0, 1, 2, 3, 4].filter(c => m >> c & 1), aLetter = c => (/[aefhilmnorsx]/.test(c) ? 'an ' : 'a ') + up(c);
/** What a try is told: 2 it belongs here, 1 somewhere else, 0 nowhere. A letter is pointed out only as often as the word has it. */
function marks(g, w) {
  const o = [0, 0, 0, 0, 0]; let left = '';
  for (let c = 0; c < 5; c++) if (g[c] === w[c]) o[c] = 2; else left += w[c];
  for (let c = 0; c < 5; c++) if (!o[c] && left.includes(g[c])) { o[c] = 1; left = left.replace(g[c], ''); }
  return o;
}
/** Columns whose letter has been found: laid by a win inside, seen in a try, or seen in a try that was never made. */
const found = s => s.g.reduce((m, g) => { for (let c = 0; c < 5; c++) if (g[c] === s.w[c]) m |= 1 << c; return m; }, s.lay | s.see);
/** What is known of a letter: 3 it has its place, 2 it is in the word, 1 it is not, 0 nothing. Of the last try only the first n letters count (the seal is still rolling over the others). */
function known(s, ch, n = 5) {
  let k = s.in.includes(ch) ? 2 : s.out.includes(ch) ? 1 : 0;
  for (const c of bits(s.lay | s.see)) if (s.w[c] === ch) return 3;
  s.g.forEach((g, i) => { if (!g.includes(ch)) return; const m = marks(g, s.w); for (let c = 0; c < (i < s.g.length - 1 ? 5 : n); c++) if (g[c] === ch) k = Math.max(k, m[c] + 1); });
  return k;
}
/** The row being written, a letter or '' for each column: what is laid for you stands already, what you type goes into the gaps. */
const row = s => { let k = 0; return [...s.w].map((ch, c) => (s.lay >> c & 1 ? ch : s.sel[k++] || '')); };
const gaps = s => 5 - bits(s.lay).length, full = s => s.sel.length === gaps(s);
/** From now on the letter of this column is laid for you. What you had typed into the other columns stays where it is. */
function lay(s, c) { const r = row(s); s.lay |= 1 << c; s.sel = r.filter((_, i) => !(s.lay >> i & 1)).join(''); s.over = 0; }
/** Could this be the word, for somebody who has seen all that? */
function fits(s, w, told) {
  for (const c of bits(s.lay | s.see)) if (w[c] !== s.w[c]) return false;
  for (const ch of s.in) if (!w.includes(ch)) return false;
  for (const ch of s.out) if (w.includes(ch)) return false;
  return told.every(([g, m]) => { const q = marks(g, w); return m.every((x, c) => x === q[c]); });
}
const candidates = s => { const told = s.g.map(g => [g, marks(g, s.w)]), o = []; ANSWERS.forEach((l, k) => { for (const w of l) if (fits(s, w, told)) o.push([w, k]); }); return o.length ? o : [[s.w, 0]]; };

/* ---------- dealing ---------- */
function deal(rng, hard) {
  const grade = hard < .35 ? 0 : hard < .7 ? rng.int(2) : 1 + rng.int(2); let w;
  do w = rng.pick(ANSWERS[grade]); while (hard < .3 && new Set(w).size < 5);
  // w: the word, n: how many tries, g: the tries made, sel: the letters typed, lay: columns that are laid for you, see: columns found otherwise, in, out: letters a win inside has told of
  const s = { w, n: hard < .1 ? 6 : 5, g: [], sel: '', lay: 0, see: 0, in: '', out: '', over: 0, wait: 0, no: 0 };
  if (hard < .35) s.lay |= 1; if (hard < .1) s.lay |= 2 << rng.int(4);
  return s;
}

/* ---------- the tablet ---------- */
const LAY = { 5: { p: 110, x: 273, y: 42, lane: 219 }, 6: { p: 92, x: 316, y: 40, lane: 270 } };      // stage/models-d.js cuts the hollows from the same numbers
const ROWS = [['abcdefghi', 41, 676], ['jklmnopqr', 41, 792], ['stuvwxyz', 92, 908]], KEY = 94, TOP = 612;
const KEYAT = {}; for (const [l, x, y] of ROWS) [...l].forEach((ch, i) => { KEYAT[ch] = [x + 51 + i * 102, y]; });
const keyAt = (x, y) => { const r = ROWS[clamp(Math.floor((y - TOP - 6) / 116), 0, 2)], i = Math.floor((x - r[1]) / 102); return r[0][i] || null; };
const mid = (s, r, c) => { const L = LAY[s.n]; return [L.x + (c + .5) * L.p, L.y + (r + .5) * L.p]; };

/* ---------- the seal: it waits beside the row, rolls over it, and leaves the truth behind ---------- */
const LIFT = 130, PACE = 118, BACK = 430, R = 35;                // ms to climb out of the furrow, to roll over one letter, to come back; and its radius
const rolls = (v, now) => v.roll && now - v.roll.t < LIFT + 5.6 * PACE + BACK && now >= v.roll.t;
/** How many letters of the last try it has passed. */
const passed = (v, now) => (rolls(v, now) ? clamp(Math.floor((now - v.roll.t - LIFT) / PACE - .1), 0, 5) : 5);
function sealAt(s, v, now) {
  const L = LAY[s.n], last = s.g.length - 1, over = s.wait || s.g.length && (s.g[last] === s.w || s.g.length >= s.n) && s.lay !== ALL, r = over ? last : s.g.length, end = L.x + 5 * L.p + R + 12, high = R + 33;
  const home = [L.lane, mid(s, Math.min(r, s.n - 1), 0)[1], R - 4];
  if (!rolls(v, now)) {
    if (over) return { at: [end, home[1], R + 20], turn: (end - L.lane) / R, on: 0 };
    const k = !full(s) || s.lay === ALL ? 0 : v.ready && !v.calm ? settle((now - v.ready) / 340) : 1;      // five letters lie: it climbs onto the edge of its furrow and leans towards them
    return { at: [L.lane + 13 * k, home[1], R - 4 + 22 * k], turn: .45 * k, on: 0 };
  }
  const t = now - v.roll.t, y = mid(s, last, 0)[1], far = t0 => Math.max(0, (t0 - LIFT) / PACE), x = Math.min(end, L.x + far(t) * L.p);
  if (t < LIFT) { const k = easeOut(t / LIFT); return { at: [lerp(L.lane, L.x, k * k), y, lerp(R - 4, high, k)], turn: (L.x - L.lane) * k * k / R, on: 1 }; }
  if (x < end) return { at: [x, y, high], turn: (x - L.lane) / R, on: 1 };
  if (over) return { at: [end, y, lerp(high, R + 20, clamp((t - LIFT - 5.6 * PACE) / 160))], turn: (end - L.lane) / R, on: 0 };
  const k = clamp((t - LIFT - 5.6 * PACE) / BACK), e = k * k * (3 - 2 * k);      // through the air, back to where the next row begins
  return { at: [lerp(end, L.lane, e), lerp(y, home[1], e), lerp(high, R - 4, k * k * k) + 150 * Math.sin(Math.PI * k)], turn: (end - L.lane) / R * (1 - e), on: 0 };
}

/* ---------- looks ---------- */
const SOFT = [M.jasper, M.rose, M.gold, M.slate, M.turquoise, M.carnelian, M.amethyst], bone = k => mix(M.shell, SOFT[k % 7], .05 + .05 * (k % 3));
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const pit = mix(pal.bg, pal.tint, .3), sea = mix(M.turquoise, M.bitumen, .5);
  looks.set(pal.tint, o = { bg: pal.bg, plate: mix(pal.bg, pal.tint, .42), pit, now: mix(pit, M.shell, .16), out: mix(pal.bg, M.bitumen, .3), dim: mix(pal.bg, M.shell, .34), sea, ink: shade(M.bitumen, .02) });
  return o;
}
/** Everything there is to say about one cell of the grid: its letter, and how it stands. how: 'pit' empty, 'bone' typed, 'laid', 'out', 'in', 'right'. */
function cell(s, i, v, now) {
  const r = (i / 5) | 0, c = i % 5, g = s.g[r];
  if (g) { if (r === s.g.length - 1 && c >= passed(v, now)) return { ch: g[c], how: 'bone' }; return { ch: g[c], how: ['out', 'in', 'right'][marks(g, s.w)[c]] }; }
  if (r === s.g.length && !s.wait && s.g[r - 1] !== s.w) { const ch = row(s)[c]; return { ch, how: !ch ? 'pit' : s.lay >> c & 1 ? 'right' : 'bone', now: true }; }
  return { ch: '', how: 'pit' };
}
const HOW = ['bone', 'out', 'in', 'right'], key = (s, ch, v, now) => ({ ch, how: HOW[known(s, ch, passed(v, now))], key: true });
const what = (s, id, v, now) => (id[0] === 'k' ? key(s, id[1], v, now) : cell(s, +id.slice(1), v, now));
const TALL = { pit: 0, out: 95, in: 235, bone: 330, right: 430 };
/** The time since something happened to this cell, or a very long one. */
const since = (v, id, now) => (v.at && v.at[id] !== undefined && !v.calm && now >= v.at[id] ? now - v.at[id] : 1e9);

/* ---------- a win inside ---------- */
/** What it does in this cell. col: a column shows its letter. ask: is it in the word? fall: letters that are not in it go. */
function gift(s, id) {
  const K = found(s), next = c => { for (let i = 0; i < 5; i++) if (!(K >> (c + i) % 5 & 1)) return (c + i) % 5; return c; }, col = c => ({ do: 'col', c, last: (K | 1 << c) === ALL });
  if (id[0] === 'c') return { ...col(next(+id.slice(1) % 5)), own: +id.slice(1) % 5 };
  const ch = id[1], k = known(s, ch); if (!k) return { do: 'ask', ch };
  if (k > 1) { for (let c = 0; c < 5; c++) if (s.w[c] === ch && !(K >> c & 1)) return { ...col(c), ch }; return col(next(0)); }
  return absent(s).length ? { do: 'fall', ch } : col(next(0));
}
const absent = s => [...ABC].filter(ch => !s.w.includes(ch) && !known(s, ch));
const drop = (s, n, rng) => { const l = rng.shuffle(absent(s)).slice(0, n); s.out += l.join(''); return l.length; };
const CAME = { 1: 'one more letter falls away', 2: 'two more letters fall away', 3: 'three more letters fall away' };

export default {
  id: 'word', name: 'The word', age: 'New York, 1955', cap: .75, types: true, keys: ['enter', 'Backspace'],
  rule: 'Find the hidden word: lay five letters and roll the seal over them. A gold letter is in its place, a ringed one belongs elsewhere, a sunken one is not in the word.',
  boonRule: 'Win inside a cell and the letter that belongs in its column shows itself. Win inside a key and you learn whether the word has that letter.',
  relief: { inset: .82 }, noTween: true,

  init(rng, { hard }) { return deal(rng, hard); },
  near(rng, { hard }) {
    const s = deal(rng, hard), c = rng.int(5); s.lay = ALL & ~(1 << c);
    for (let k = 0; k < 2; k++) { let best = '', most = -1; for (let i = 0; i < 24; i++) { const w = rng.pick(ANSWERS[0]), n = marks(w, s.w).reduce((a, x) => a + x, 0); if (w !== s.w && w[c] !== s.w[c] && !s.g.includes(w) && n > most && n < 8) { most = n; best = w; } } if (best) s.g.push(best); }
    return { s, home: 'c' + (s.g.length * 5 + c) };
  },

  live: (s, v, now) => now < v.till,
  slots(s, pal, v, now) {
    const K = look(pal), L = LAY[s.n], o = [], tint = (q, i) => (q.how === 'right' ? M.gold : q.how === 'in' ? K.sea : q.how === 'out' ? K.out : q.how === 'bone' ? bone(i) : q.now ? K.now : K.pit);
    for (let i = 0; i < s.n * 5; i++) {
      const q = cell(s, i, v, now), sh = s.no && ((i / 5) | 0) === s.g.length && now >= v.no && now - v.no < 420 && !v.calm ? 9 * Math.sin((now - v.no) / 26) * (1 - (now - v.no) / 420) : 0;
      o.push({ id: 'c' + i, x: L.x + (i % 5) * L.p + 4 + sh, y: L.y + ((i / 5) | 0) * L.p + 4, s: L.p - 8, tint: tint(q, i), dim: !q.ch ? .8 : q.how === 'out' ? .14 : .55, enter: 'none',
        label: !q.ch ? 'an empty cell' : q.how === 'right' ? 'a golden ' + up(q.ch) : aLetter(q.ch) + { bone: ' you have laid', in: ' that belongs elsewhere', out: ' that is not in the word' }[q.how] });
    }
    [...ABC].forEach((ch, i) => { const q = key(s, ch, v, now), [x, y] = KEYAT[ch]; o.push({ id: 'k' + ch, x: x - KEY / 2, y: y - KEY / 2, s: KEY, tint: tint(q, i + 3), dim: q.how === 'out' ? .14 : .55, enter: 'none', label: 'the key ' + up(ch) }); });
    return o;
  },

  base(g, s, pal, v, now) {
    const K = look(pal), L = LAY[s.n];
    if (g.carve) {
      g.fillStyle = K.bg; g.at(-60, 54); g.fillRect(3, 3, 994, 994); g.solid(made('word tablet ' + s.n), { z: 0, color: K.plate }); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint }); g.at(); return;
    }
    tray(g, pal);
    g.fillStyle = mix(K.bg, M.bitumen, .4); rr(g, L.lane - 41, L.y + 2, 82, s.n * L.p - 4, 34); g.fill();
    for (const ch of ABC) { const [x, y] = KEYAT[ch], q = key(s, ch, v, now), c = q.how === 'right' ? M.gold : q.how === 'in' ? K.sea : q.how === 'out' ? K.out : bone(ABC.indexOf(ch) + 3); if (q.how === 'out') { g.fillStyle = c; rr(g, x - 47, y - 54, 94, 108, 14); g.fill(); } else { g.fillStyle = shade(c, -.16); rr(g, x - 47, y - 50, 94, 106, 14); g.fill(); tile(g, x - 47, y - 55, 94, 106, c, 0, 14); } }
  },
  /** How tall this stone stands now: a letter drops into its place, a key gives way under the finger, and what the seal has passed comes up as what it is. */
  tall(q, id, v, now) { const t = since(v, id, now), h = TALL[q.how]; return q.key ? h * (t < 190 ? 1 - .5 * Math.sin(Math.PI * t / 190) : 1) : h; },
  cell(g, s, slot, pal, v, now) {
    const K = look(pal), q = what(s, slot.id, v, now);
    if (g.carve) {
      const t = since(v, slot.id, now), h = this.tall(q, slot.id, v, now), z = q.key || q.how !== 'bone' || t > 240 ? 0 : 900 * (1 - settle(t / 240));
      if (q.how === 'pit') { g.at(0, 10); g.fillStyle = slot.tint; g.fillRect(20, 20, 960, 960); g.top = 12; g.at(); return; }
      g.solid(q.key ? 'word key' : 'word stone', { z, kz: h / 1000, color: slot.tint, glow: q.how !== 'right' ? 0 : !q.key && this.status(s) === 'won' && +slot.id.slice(1) >= s.g.length * 5 - 5 ? .34 : .07 }); g.top = z + h * .93 + 5; return;
    }
    if (q.how === 'pit') tile(g, 0, 0, 1000, 1000, slot.tint, 0, 70); else tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1) || 0, 90);
  },
  face(g, s, slot, pal, v, now) {
    const K = look(pal), q = what(s, slot.id, v, now); if (!q.ch) return;
    const ink = q.how === 'out' ? K.dim : q.how === 'in' ? M.shell : K.ink, size = q.how === 'in' ? 760 : 900;
    if (g.carve) {
      const z = this.tall(q, slot.id, v, now), t = since(v, slot.id, now), fall = q.key || q.how !== 'bone' || t > 240 ? 0 : 900 * (1 - settle(t / 240));
      if (q.how === 'in') g.solid('word ring', { z: z + fall - 8, color: M.turquoise });
      g.at(z + fall - 50, q.how === 'out' ? 60 : 120); text(g, up(q.ch), 500, 500, size, ink, { weight: 800, max: 860 }); g.at(); return;
    }
    fade(g, q.how === 'out' ? .75 : .6, () => { g.fillStyle = slot.tint; g.fillRect(40, 40, 920, 920); });
    if (q.how === 'in') { disc(g, 500, 500, 440, M.turquoise); disc(g, 500, 500, 365, K.sea); }
    if (q.how === 'right' && fine(g, 1000, 40)) { g.strokeStyle = shade(M.gold, -.16); g.lineWidth = 45; rr(g, 75, 75, 850, 850, 60); g.stroke(); }
    text(g, up(q.ch), 500, 500, size, ink, { weight: 800, max: 860 });
  },
  over(g, s, pal, v, now) {
    const q = sealAt(s, v, now), ready = !s.wait && full(s) && s.lay !== ALL && !q.on, [x, y, z] = q.at, size = LAY[s.n].p - 8;
    if (g.carve) { g.solid(made('word seal'), { x, y, z, s: size, turn: Math.PI / 2, tilt: q.turn, color: M.carnelian, rim: mix(M.jasper, M.bitumen, .45), glow: ready ? .24 : .07 }); return; }
    const h = size, w = 2 * R, c = ready ? shade(M.carnelian, .06) : M.carnelian, cap = mix(M.jasper, M.bitumen, .45);
    g.fillStyle = cap; rr(g, x - w * .55, y - h / 2, w * 1.1, h, 14); g.fill(); g.fillStyle = c; g.fillRect(x - w / 2, y - h / 2 + 13, w, h - 26);
    if (fine(g, w, 14)) { const d = shade(c, -.13); line(g, [[x - w / 2, y - h * .3], [x + w / 2, y - h * .3]], 4, d, 'butt'); line(g, [[x - w / 2, y + h * .3], [x + w / 2, y + h * .3]], 4, d, 'butt'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; line(g, [[x - 17 * Math.cos(a), y - 17 * Math.sin(a)], [x + 17 * Math.cos(a), y + 17 * Math.sin(a)]], 6, d); } }
    if (ready) { g.strokeStyle = M.shell; g.lineWidth = 6; rr(g, x - w * .55 - 9, y - h / 2 - 9, w * 1.1 + 18, h + 18, 20); g.stroke(); }
  },

  /* ---------- the hand ---------- */
  mark(ctx, id, ms = 260) { (ctx.v.at ||= {})[id] = ctx.now; ctx.v.till = Math.max(ctx.v.till || 0, ctx.now + ms); },
  /** It cannot be done, and this is why. The row shakes its head. */
  refuse(s, ctx, why) { s.no = s.no % 9 + 1; ctx.v.no = ctx.now; ctx.v.till = Math.max(ctx.v.till || 0, ctx.now + 440); ctx.sound('no'); ctx.say(why); return true; },
  type(s, ch, ctx, typed) {
    real('');                                                     // unpack the words now, while nobody waits for them
    if (typed) {                                                  // who types the whole word also types the letters that lie there already
      const r = row(s), at = r.indexOf(''), stop = at < 0 ? 5 : at; let from = stop; while (from > 0 && s.lay >> (from - 1) & 1) from--;
      if (from + s.over < stop && s.w[from + s.over] === ch) { s.over++; this.mark(ctx, 'k' + ch); ctx.sound('tick'); return true; }
    }
    if (full(s)) return false;
    const c = row(s).indexOf(''); s.sel += ch; s.over = 0; if (full(s)) { ctx.v.ready = ctx.now; ctx.v.till = Math.max(ctx.v.till || 0, ctx.now + 380); if (!s.g.length && !ctx.v.told) { ctx.v.told = true; ctx.say('Five letters. Now tap the seal, and it rolls over them.'); } } this.mark(ctx, 'k' + ch); this.mark(ctx, 'c' + (s.g.length * 5 + c)); ctx.sound('tick'); return true;
  },
  back(s, n, ctx) { if (n < 0 || n >= s.sel.length) return false; s.sel = s.sel.slice(0, n); s.over = 0; ctx.v.till = ctx.now + 60; ctx.sound('tick'); return true; },
  submit(s, ctx) {
    if (!full(s)) return this.refuse(s, ctx, 'It takes five letters. Then the seal rolls over them.');
    const w = row(s).join('');
    if (s.g.includes(w)) return this.refuse(s, ctx, 'You have tried that word.');
    if (!real(w) && w !== s.w) return this.refuse(s, ctx, `We do not know the word ${w}. Try another.`);
    s.g.push(w); s.sel = ''; s.over = 0; s.no = 0; if (w === s.w || s.g.length >= s.n) s.wait = 1;
    ctx.v.roll = ctx.v.calm ? null : { t: ctx.now }; ctx.v.till = ctx.now + LIFT + 5.6 * PACE + BACK + 40; ctx.sound('slide'); return true;
  },
  act(s, a, ctx) {
    if (s.wait || this.status(s)) return false;
    if (a.type === 'key') return a.key === 'enter' ? this.submit(s, ctx) : a.key === 'Backspace' ? this.back(s, s.sel.length - 1, ctx) : /^[a-z]$/.test(a.key) ? this.type(s, a.key, ctx, true) : false;
    if (a.type === 'swipe') return a.y > TOP ? false : a.dir === 'right' && full(s) ? this.submit(s, ctx) : a.dir === 'left' ? this.back(s, s.sel.length - 1, ctx) : false;
    if (a.type !== 'tap') return false;
    if (a.slot ? a.slot[0] === 'k' : a.y > TOP) { const ch = a.slot ? a.slot[1] : keyAt(a.x, a.y); return ch ? this.type(s, ch, ctx) : false; }
    if (a.slot) { const i = +a.slot.slice(1); if (((i / 5) | 0) !== s.g.length || s.lay >> i % 5 & 1) return false; let n = 0; for (let c = 0; c < i % 5; c++) if (!(s.lay >> c & 1)) n++; return this.back(s, n, ctx); }
    const L = LAY[s.n], y = mid(s, s.g.length, 0)[1];                // the seal: a finger may miss it by a good deal
    return Math.abs(a.x - L.lane) < 62 && Math.abs(a.y - y) < 85 ? this.submit(s, ctx) : false;
  },
  pending: s => (s.wait ? LIFT + 5.6 * PACE + 260 : 0),
  step(s, ctx) { s.wait = 0; if (s.g[s.g.length - 1] === s.w) ctx.sound('clear'); },
  status: s => (s.wait ? null : s.lay === ALL || s.g[s.g.length - 1] === s.w ? 'won' : s.g.length >= s.n ? 'lost' : null),

  /* ---------- between floors ---------- */
  boon(s, id, ctx) {
    if (s.wait) { if (s.g[s.g.length - 1] === s.w) { s.wait = 0; return 'The word is found.'; } return this.revive(s, id, ctx); }
    return this.give(s, id, ctx, false);
  },
  give(s, id, ctx, back) {
    const q = gift(s, id), K = found(s);
    if (q.do === 'ask') {
      if (s.w.includes(q.ch)) { s.in += q.ch; return `The word has ${aLetter(q.ch)}.`; }
      s.out += q.ch; const n = drop(s, 2, ctx.rng); return `There is no ${up(q.ch)} in the word${n ? ', and ' + CAME[n] : ''}.`;
    }
    if (q.do === 'fall') { const n = CAME[drop(s, 3, ctx.rng)]; return n[0].toUpperCase() + n.slice(1) + '.'; }
    if (back && q.last) return '';
    const ch = up(s.w[q.c]), at = s.g.length * 5 + q.c;
    if (q.own !== undefined && K >> q.own & 1) lay(s, q.own);
    lay(s, q.c); this.mark(ctx, 'c' + at); if (q.last) { s.lay = ALL; s.sel = ''; return `The last letter is ${ch}: the word is ${s.w}.`; }
    return `The ${ORD[q.c]} letter is ${ch}.`;
  },
  stake(s, id) {
    const q = gift(s, id);
    if (q.do === 'ask') return `you learn whether the word has ${aLetter(q.ch)}`;
    if (q.do === 'fall') return 'more letters that are not in the word fall away';
    return q.last ? 'the last letter shows itself, and the word is found' : q.ch ? `the ${up(q.ch)} goes to its place` : `the ${ORD[q.c]} letter of the word shows itself`;
  },
  /** The first letter of the last try that was not right. */
  wound: s => 'c' + (!s.g.length ? 0 : (s.g.length - 1) * 5 + Math.max(0, marks(s.g[s.g.length - 1], s.w).findIndex(m => m < 2))),
  /** The last two tries were never made, but what they told is still known. */
  revive(s, id, ctx) {
    s.wait = 0; const n = Math.max(0, s.g.length - 2); s.see = found(s) & ~s.lay; for (const g of s.g.slice(n)) for (const ch of g) { const k = known(s, ch); if (k > 1 && !s.in.includes(ch)) s.in += ch; else if (k === 1 && !s.out.includes(ch)) s.out += ch; }
    s.g.length = n; s.sel = ''; ctx.v.roll = null; const said = this.give(s, id, ctx, true);
    return `Your last two tries were never made. ${said}`.trim();
  },
  /** A careful player: always a word that could be it, and of those the one whose letters are the most common in the others. */
  auto(s) {
    const all = candidates(s), freq = {}, at = {}; for (const [w] of all) for (let c = 0; c < 5; c++) { at[w[c] + c] = (at[w[c] + c] || 0) + 1; if (w.indexOf(w[c]) === c) freq[w[c]] = (freq[w[c]] || 0) + 1; }
    const worth = ([w, k]) => { let n = 0; for (let c = 0; c < 5; c++) n += (w.indexOf(w[c]) === c ? freq[w[c]] : 0) + at[w[c] + c] * .6; return n * (1 - .12 * k); };
    const r = row(s), hit = (w, n) => r.every((ch, c) => c >= n || !ch || ch === w[c]); let best = null, most = -1;
    for (const q of all) if (!s.g.includes(q[0]) && hit(q[0], 5)) { const n = worth(q); if (n > most) { most = n; best = q[0]; } }
    if (!best) { let n = s.sel.length - 1; for (; n > 0; n--) { const cut = row({ ...s, sel: s.sel.slice(0, n) }); if (all.some(([w]) => cut.every((ch, c) => !ch || ch === w[c]))) break; } let c = 0; for (let k = 0; c < 5; c++) if (!(s.lay >> c & 1) && k++ === Math.max(0, n)) break; return { type: 'tap', slot: 'c' + (s.g.length * 5 + c) }; }
    if (full(s)) { const L = LAY[s.n]; return { type: 'tap', slot: null, x: L.lane, y: mid(s, s.g.length, 0)[1] }; }
    return { type: 'tap', slot: 'k' + best[r.indexOf('')] };
  },
  sign(g, c, gap) {
    g.fillStyle = c; rr(g, 170, 170, 660, 660, 70); g.fill(); if (g.zh) g.at(g.zh[0], g.zh[1] + 8);
    line(g, [[330, 730], [500, 275], [670, 730]], 92, gap); line(g, [[405, 590], [595, 590]], 74, gap);
  },
};
