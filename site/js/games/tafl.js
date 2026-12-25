// Tafl, the king's table, in its small Irish form. A king stands in the middle with four men, eight others around them.
// Everybody goes straight, as far as the way is free. Who is caught between two of the other side is taken, the king like
// anybody else; nothing else on the board takes. If the king comes to a corner, he is away.
// s.p holds every piece: [name, cell]. 'k' is your king, 'm3' a man of yours, 'f5' one of theirs. A piece keeps its name wherever
// it goes, so the board inside it travels with it. The empty cells have names of their own, new ones each time somebody leaves.
// Whoever is caught falls a moment later, when the one that caught him has arrived: s.due holds the names, `step` takes them away.
import { M, tray, tile, disc, ring, line, poly, rr, rosette, mix, lab, fine, clamp, lerp, easeInOut } from '../lib.js';

/* ---------- the board ---------- */
const N = 49, MID = 24, CORNERS = [0, 6, 42, 48], corner = i => i === 0 || i === 6 || i === 42 || i === 48;
/** The cells one after another from each cell: left, right, up, down. */
const RAY = Array.from({ length: N }, (_, i) => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => { const l = []; for (let c = i % 7 + x, r = (i / 7 | 0) + y; c >= 0 && r >= 0 && c < 7 && r < 7; c += x, r += y) l.push(r * 7 + c); return l; }));
/** The same in one row of numbers for the search: way d from cell i starts at (4 i + d) * 7 and ends with -1. */
const WAY = new Int8Array(N * 28).fill(-1); RAY.forEach((R, i) => R.forEach((l, d) => WAY.set(l, (i * 4 + d) * 7)));
const MAN = 1, KING = 2, FOE = 3, SAFE = 4;

/* ---------- the state ---------- */
const piece = (s, id) => s.p.find(e => e[0] === id), on = (s, i) => s.p.find(e => e[1] === i), named = (s, i) => 'd' + i + (s.born[i] ? 'x' + s.born[i] : ''), nameAt = (s, i) => on(s, i)?.[0] || named(s, i);
const where = (s, id) => (id[0] === 'd' ? parseInt(id.slice(1), 10) : piece(s, id)?.[1] ?? -1), king = s => piece(s, 'k')[1], foes = s => s.p.filter(e => e[0][0] === 'f');
function board(s, b = new Int8Array(N)) { b.fill(0); for (const [id, i] of s.p) if (!s.due || !s.due.includes(id)) b[i] = id === 'k' ? KING : id[0] === 'f' ? FOE : s.safe.includes(id) ? SAFE : MAN; return b; }

/* ---------- thinking ---------- */
const WIN = 100000, lists = Array.from({ length: 16 }, () => new Int16Array(260)), taken = new Int16Array(64); let nodes = 0, cap = 0, falls = 0;
/** All moves of one side, as from + 64 * to. A man passes over the empty throne, but only the king stands there, or in a corner. */
function moves(b, who, out) {
  let n = 0; for (let i = 0; i < N; i++) { const p = b[i]; if (!p || (p === FOE) !== (who === 2)) continue; for (let d = i * 28, e = d + 28; d < e; d += 7) for (let q = d, t; (t = WAY[q]) >= 0 && !b[t]; q++) if (p === KING || t !== MID && !corner(t)) out[n++] = i | t << 6; } return n;
}
/** Does the king stand between two of theirs? */
const caught = (b, k) => { const R = RAY[k], f = d => R[d].length > 0 && b[R[d][0]] === FOE; return f(0) && f(1) || f(2) && f(3); };
/** Plays a move. Who was taken lies on the pile `taken` from the old height on. True if that was the king. */
function play(b, m) {
  const f = m & 63, t = m >> 6, p = b[f]; b[f] = 0; b[t] = p; let hit = false;
  for (let w = t * 28, e = w + 28; w < e; w += 7) { if (WAY[w + 1] < 0) continue; const n = WAY[w], q = b[n], h = b[WAY[w + 1]]; if (!q || !h || q === SAFE || (q === FOE) === (p === FOE) || (h === FOE) !== (p === FOE)) continue; if (q === KING) hit = true; else { taken[falls++] = n | q << 6; b[n] = 0; } }
  return hit;
}
function undo(b, m, low) { const f = m & 63, t = m >> 6; b[f] = b[t]; b[t] = 0; while (falls > low) { const x = taken[--falls]; b[x & 63] = x >> 6; } }
const D = new Int8Array(N), Q = new Int8Array(N);
/** How many moves the king needs to a corner if nobody else moves, and in how many ways: [moves, ways]. 9: he does not get there. */
const road = [9, 0, 0];
function roads(b, k, most = 3) {
  D.fill(9); D[k] = 0; Q[0] = k; let n = 1, best = 9, ways = 0, open = 0;
  for (let h = 0; h < n; h++) { const i = Q[h], d = D[i] + 1; if (d > most || d > best) break; for (let w = i * 28, e = w + 28; w < e; w += 7) for (let q = w, t; (t = WAY[q]) >= 0 && !b[t]; q++) { if (d === 1) open++; if (corner(t)) { best = d; ways++; } else if (D[t] === 9) { D[t] = d; Q[n++] = t; } } }
  road[0] = best; road[1] = ways; road[2] = open; return road;
}
/** What one of theirs is worth more where he guards a corner. */
const NOOK = Int8Array.from({ length: N }, (_, i) => { const r = i / 7 | 0, c = i % 7, e = Math.min(r, 6 - r) + Math.min(c, 6 - c); return e === 2 ? 5 : e === 1 ? 4 : 0; });
/** What it is worth to the king. */
function worth(b) {
  let k = 0, v = 0; for (let i = 0; i < N; i++) { const p = b[i]; if (p === KING) k = i; else if (p === MAN || p === SAFE) v += 34; else if (p === FOE) { v -= 24; v -= NOOK[i]; } }
  const [far, ways, open] = roads(b, k); v += open * 1.5 + (far === 1 ? 220 + ways * 160 : far === 2 ? 36 + Math.min(ways, 5) * 13 : far === 3 ? 10 + Math.min(ways, 6) * 2 : 0);
  let beside = 0; for (let w = k * 28, e = w + 28; w < e; w += 7) if (WAY[w] >= 0 && b[WAY[w]] === FOE) beside++; return v - beside * beside * 5;
}
function seek(b, who, d, ply, lo, hi) {
  if (++nodes > cap) return 0; if (who === 1) { const k = b.indexOf(KING); for (const r of RAY[k]) if (r.length && corner(r.at(-1)) && r.every(t => !b[t])) return WIN - ply; }
  if (d <= 0) return who === 1 ? worth(b) : -worth(b); const list = lists[ply], n = moves(b, who, list); if (!n) return -WIN + ply; let top = -1e9;
  // whoever takes something, first
  for (let i = 0; i < n; i++) {
    const m = list[i], low = falls, v = play(b, m) ? WIN - ply : -seek(b, 3 - who, d - 1, ply + 1, -hi, -lo); undo(b, m, low);
    if (v > top) { top = v; if (v > lo) lo = v; if (lo >= hi) break; }
  }
  return top;
}
/** The best move for `who`: [from, to], and what it promises. slip(): how wrong it is about each. */
function best(s, who, deep, limit, slip = null) {
  const b = board(s), n = moves(b, who, lists[0]); if (!n) return null; let ms = Array.from(lists[0].subarray(0, n)); const err = new Map(ms.map(m => [m, slip ? slip() : 0])); nodes = 0; cap = limit; falls = 0; let pick = ms[0], score = 0;
  for (let d = 1; d <= deep; d++) {
    let lo = -1e9; const got = [];
    for (const m of ms) { const e = err.get(m), won = play(b, m) || who === 1 && corner(m >> 6), v = won ? WIN : e - seek(b, 3 - who, d - 1, 1, -1e9, e - lo); undo(b, m, 0); if (nodes > cap) break; got.push([v, m]); if (v > lo) lo = v; if (won) break; }
    if (!got.length) break; got.sort((p, q) => q[0] - p[0]); if (nodes > cap && got.length < 3) break;
    pick = got[0][1]; score = got[0][0]; const seen = new Set(got.map(g => g[1])); ms = [...got.map(g => g[1]), ...ms.filter(m => !seen.has(m))]; if (nodes > cap || Math.abs(score) > WIN / 2) break;
  }
  return { from: pick & 63, to: pick >> 6, score };
}

/* ---------- moves ---------- */
const NIGHT = 12;      // so many moves of yours without anybody taken, and the lamps are out
/** Where the piece on cell i can go. */
function aims(s, i) { const b = board(s), p = b[i], out = []; for (const r of RAY[i]) for (const t of r) { if (b[t]) break; if (p === KING || t !== MID && !corner(t)) out.push(t); } return out; }
/** The corner the king can walk to at once, or -1. */
const gate = s => { const k = king(s), b = board(s); for (const r of RAY[k]) if (r.length && corner(r.at(-1)) && r.every(t => !b[t])) return r.at(-1); return -1; };
/** Could they take the king with their next move? */
function danger(s) { const b = board(s), k = king(s), out = lists[15], n = moves(b, 2, out); for (let i = 0; i < n; i++) { falls = 0; const hit = play(b, out[i]); undo(b, out[i], 0); if (hit) return true; } return false; }
const leave = (s, i) => { s.born[i] = (s.born[i] || 0) + 1; };
const stand = (s, k, i) => { const id = k + s.c++; s.p.push([id, i]); return id; };
const drop = (s, id) => { const j = s.p.findIndex(e => e[0] === id); if (j >= 0) { leave(s, s.p[j][1]); s.p.splice(j, 1); } s.safe = s.safe.filter(x => x !== id); };
function go(s, i, to, ctx) {
  const b = board(s), e = on(s, i), id = e[0], who = id[0] === 'f' ? 2 : 1; falls = 0; const hit = play(b, i | to << 6), due = Array.from(taken.subarray(0, falls), x => on(s, x & 63)[0]); falls = 0; if (hit) due.push('k');
  leave(s, i); e[1] = to; s.sel = null; s.last = [i, to]; if (who === 2) s.by = id; if (due.length) s.due = due; else if (who === 1) s.q++;
  if (ctx) { (ctx.v.go ||= {})[id] = ctx.now; ctx.sound(who === 1 ? 'place' : 'reply'); } if (!due.length) turn(s, ctx);
}
function turn(s, ctx) {
  s.t = 3 - s.t; if (!ctx || s.t !== 1 || game.status(s)) return; const l = NIGHT - s.q;
  if (danger(s) && !s.warn) { s.warn = 1; ctx.say('Your king is in danger: one more beside him, and he is caught between two.'); }
  else if (l === 3 && s.last.length) ctx.say('Three lamps left. When the last goes out, night falls and the king is lost. Taking somebody lights them again.'); else if (l === 1) ctx.say('The last lamp. Take one of theirs, or bring the king to a corner.');
}
/** Whoever was caught falls. */
function fall(s, ctx) {
  const due = s.due; s.due = null; s.q = 0; if (due.includes('k')) s.fell = 1; for (const id of due) if (id !== 'k') drop(s, id);
  if (ctx) { ctx.v.fall = ctx.now; ctx.sound(s.t === 1 ? 'clear' : 'drop'); } turn(s, ctx);
}

/* ---------- dealing ---------- */
const blank = hard => ({ p: [], c: 0, born: {}, t: 2, sel: null, due: null, q: 0, last: [], by: null, safe: [], fell: 0, warn: 0, hard: +hard.toFixed(2) });
const CAMP = [[3, 10], [22, 21], [26, 27], [38, 45]];
function opening(rng, hard) {
  const s = blank(hard), out = hard < .12 ? [1, 3] : hard < .25 ? [1] : [], turnBy = rng.int(4); s.p.push(['k', MID]); for (const i of [17, 23, 25, 31]) stand(s, 'm', i);
  CAMP.forEach((c, k) => c.forEach((i, j) => { if (!(j && out.includes((k + turnBy) % 4))) stand(s, 'f', i); }));
  for (let k = hard < .25 ? 1 : 3; k--;) { const m = best(s, s.t, 2, 160, () => rng.f() * 46); go(s, m.from, m.to); if (s.due) fall(s); } return Object.assign(s, { born: {}, last: [], q: 0, by: null, warn: 0 });
}
const outlook = (s, limit = 900) => (gate(s) >= 0 ? WIN : best(s, 1, 4, limit)?.score ?? -WIN);

/* ---------- where things lie ---------- */
const PAD = 52, CELL = (1000 - 2 * PAD) / 7, at = i => [PAD + i % 7 * CELL, PAD + (i / 7 | 0) * CELL], mid = i => at(i).map(x => x + CELL / 2);
const nearest = (x, y) => { const c = Math.floor((x - PAD) / CELL), r = Math.floor((y - PAD) / CELL); return c >= 0 && r >= 0 && c < 7 && r < 7 ? r * 7 + c : -1; };

/* ---------- colours and shapes ---------- */
const kinOf = new Map();
/** The mineral closest to a colour, but not the colour itself. */
function kin(tint) {
  let k = kinOf.get(tint);
  if (!k) { const a = lab(tint); let d = 9; for (const m of [M.lapis, M.carnelian, M.malachite, M.turquoise, M.amethyst, M.jasper, M.rose, M.slate]) { const b = lab(m), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (q > .06 && q < d) { d = q; k = m; } } kinOf.set(tint, k); }
  return k;
}
const BRASS = mix(M.gold, M.jasper, .45), trim = (pal, me) => (me ? (pal.me === M.shell ? M.lapis : M.shell) : pal.foe === M.bitumen ? M.shell : M.bitumen);
/** The stone of the throne, and of the cell the king stands on. */
const royal = pal => (pal.me === M.shell && pal.tint !== M.lapis ? M.lapis : pal.tint === M.turquoise ? M.shell : M.turquoise);
/** Yours: a round head over a shield. The king wears a wall of towers. Theirs: a pointed helmet. */
function figure(g, k, pal, safe) {
  const me = k !== 'f', c = me ? pal.me : pal.foe, e = me ? pal.meRim : pal.foeRim, t = trim(pal, me), rich = fine(g, 400, 12), arch = q => { g.beginPath(); g.moveTo(500 - q, 500 + q); for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 + i / 12); g.lineTo(500 + q * Math.cos(a), 440 + q * Math.sin(a)); } g.lineTo(500 + q, 500 + q); g.closePath(); g.fill(); };
  if (!me) { const kite = q => [[500, 480 - q * 1.18], [500 + q * .92, 480 + q * .3], [500 + q * .62, 500 + q], [500 - q * .62, 500 + q], [500 - q * .92, 480 + q * .3]]; poly(g, kite(440), M.bitumen); poly(g, kite(405), e); poly(g, kite(350), c); if (rich) { for (const x of [-1, 1]) poly(g, [[500 + x * 40, 560], [500 + x * 190, 500], [500 + x * 170, 610]], t); line(g, [[500, 190], [500, 430]], 36, t); } return; }
  g.fillStyle = M.bitumen; arch(400); g.fillStyle = e; arch(370); g.fillStyle = c; arch(325); for (const x of [-1, 1]) if (rich) { disc(g, 500 + x * 120, 470, 74, t); disc(g, 500 + x * 120, 470, 30, c); }
  if (rich) for (const y of [650, 740]) line(g, [[330, y], [670, y]], 34, t, 'butt'); if (k === 'k') poly(g, [[180, 260], [180, 40], [310, 40], [310, 120], [435, 120], [435, 40], [565, 40], [565, 120], [690, 120], [690, 40], [820, 40], [820, 260]], M.gold); if (safe) ring(g, 500, 500, 462, 56, pal.accent);
}
const since = (v, t0, now, T) => (v.calm || t0 === undefined ? 1 : clamp((now - t0) / T));

const game = {
  id: 'tafl', name: 'Tafl', age: 'Ireland, before 1200. How it was played, nobody wrote down', against: true, cap: .8, drag: true,
  rule: 'Bring your king to a corner. All go straight as far as they like, and whoever is caught between two of the other side is taken, the king too.',
  boonRule: 'Win inside one of theirs and it is gone, inside your own man and nobody can take him, inside the king and the ring around him opens, inside an empty cell and a man of yours stands there.',
  tween: 260, relief: { tile: 200, piece: 60, pieceStep: 20, bevel: 10, few: true },

  init(rng, { hard }) { let keep = null, miss = 1e9; const want = lerp(70, 0, hard); for (let k = 0; k < 4 && miss > 40; k++) { const s = opening(rng, hard), o = outlook(s, 160), d = Math.abs(o - want) + (danger(s) ? 200 : 0); if (d < miss || !keep) { miss = d; keep = s; } } return keep; },
  near(rng, { hard }) {      // one of theirs stands in the king's way to a corner, somebody else between him and the other
    for (let k = 0; k < 60; k++) {
      const s = blank(hard), full = new Set(), put = (kind, i) => { full.add(i); return kind === 'k' ? s.p.push(['k', i]) && 'k' : stand(s, kind, i); }, C = rng.pick(CORNERS), way = RAY[C][C % 7 ? (rng.chance(.5) ? 0 : C < 7 ? 3 : 2) : rng.chance(.5) ? 1 : C < 7 ? 3 : 2], n = rng.range(2, 3); s.t = 1;
      put('k', way[n]); const home = put('f', way[rng.int(n - 1) + 1]); put(rng.chance(.7) ? 'f' : 'm', way[n + 1 + rng.int(4 - n)]); const rest = rng.shuffle(Array.from({ length: N }, (_, i) => i).filter(i => !corner(i) && i !== MID && !way.includes(i))); for (let j = 0; j < 4; j++) put('f', rest.pop()); for (let j = rng.range(2, 3); j--;) put('m', rest.pop());
      const b = board(s); if (gate(s) >= 0 || caught(b, king(s)) || danger(s)) continue; const m = best(s, 1, 1, 500); if (!m || m.score > WIN / 2) continue; const t = JSON.parse(JSON.stringify(s)); drop(t, home); if (gate(t) < 0) continue; return { s, home };
    }
    const s = blank(hard); s.t = 1; s.p.push(['k', 3]); stand(s, 'f', 1); stand(s, 'f', 5); stand(s, 'm', 30); return { s, home: 'f0' };
  },

  slots(s, pal, v) {
    const by = kin(pal.tint), own = mix(pal.me, pal.tint, .42), foe = pal.foe === M.bitumen ? M.slate : mix(pal.foe, pal.tint, .22), out = [], late = [], full = new Set(s.p.map(e => e[1])), q = CELL - 4;
    for (let i = 0; i < N; i++) if (!full.has(i)) { const [x, y] = at(i), c = i % 7, r = i / 7 | 0, h = Math.max(Math.abs(c - 3), Math.abs(r - 3)); out.push({ id: named(s, i), x: x + 2, y: y + 2, s: q, tint: corner(i) ? mix(M.gold, pal.tint, .3) : i === MID ? royal(pal) : mix(pal.tint, by, h * .13 + .1 * ((c + r) & 1)), label: corner(i) ? 'a corner' : i === MID ? 'the throne' : 'an empty cell', enter: 'none' }); }
    for (const [id, i] of s.p) {
      let [x, y] = at(i); x += 2; y += 2; const me = id[0] !== 'f', h = v?.hold; if (h && h.id === id) { x = clamp(h.x - q / 2, 0, 1000 - q); y = clamp(h.y - q / 2, 0, 1000 - q); }
      (h?.id === id || v?.go?.[id] || id === s.sel ? late : out).push({ id, x, y, s: q, tint: id === 'k' ? royal(pal) : me ? own : foe, label: id === 'k' ? 'your king' : me ? (s.safe.includes(id) ? 'your man whom nobody can take' : 'your man') : 'their man' });
    }
    return [...out, ...late];
  },
  live(s, v) { return !!v.hold; },

  base(g, s, pal, v) {
    tray(g, pal); const E = 1000 - PAD, pitch = mix(pal.bg, M.bitumen, .4); if (g.carve) g.at(0, 14); g.fillStyle = pitch; rr(g, PAD - 8, PAD - 8, 1016 - 2 * PAD, 1016 - 2 * PAD, 10); g.fill();
    // a wall of steps around the camp
    if (fine(g, 20, 4)) for (let k = 0; k < 4; k++) for (let i = 0; i < 14; i++) { const w = (E - PAD) / 14, u = PAD + (i + .5) * w, lay = ([a, b]) => { const p = u + a * w, q = b * 22 + 6; return k === 0 ? [p, PAD - q] : k === 1 ? [p, E + q] : k === 2 ? [PAD - q, p] : [E + q, p]; }; if (i % 7 === 3 && i) continue; if (g.carve) g.at(4, 12); poly(g, [[-.44, 0], [-.44, .3], [-.28, .3], [-.28, .62], [-.12, .62], [-.12, .94], [.12, .94], [.12, .62], [.28, .62], [.28, .3], [.44, .3], [.44, 0]].map(lay), mix(mix(pal.tint, M.slate, .5), pal.bg, .3)); }
    // twelve lamps: each of your moves puts one out, and whoever is taken lights them all
    const lit = NIGHT - s.q; for (let i = 0; i < NIGHT; i++) { const [x, y] = this.lamp(i), f = NIGHT - i <= lit; if (g.carve) { g.solid('billiards lamp', { x, y, s: 44, z: 6, color: BRASS }); if (f) g.solid('flame', { x, y, s: 52, z: 16, color: M.jasper }); continue; } disc(g, x, y, 17, mix(pal.bg, M.jasper, .4)); disc(g, x, y, 11, f ? M.jasper : M.bitumen); if (f) disc(g, x, y, 6, M.shell); }
    g.at?.();
  },
  /** Lamp i stands on one of the four walls; they go out one here, one there. */
  lamp(i) { const k = i % 4, u = 500 + ((i >> 2) - 1) * CELL * 2, e = 25; return [[e, u], [1000 - e, 1000 - u], [u, e], [1000 - u, 1000 - e]][[0, 1, 2, 3][k]]; },
  cell(g, s, slot, pal) {
    const i = where(s, slot.id), z = 30 * 1000 / slot.s; if (g.carve) { g.at(0, z); g.top = z; } tile(g, 0, 0, 1000, 1000, slot.tint, i + 1, 60);
    if (corner(i) || i === MID) { if (g.carve) { g.at(z - 4, 52); g.glow = corner(i) ? (gate(s) === i && s.t === 1 ? 1 : .3) : 0; } g.strokeStyle = corner(i) ? pal.accent : trim(pal, true) === M.lapis ? M.shell : M.lapis; g.lineWidth = 62; g.lineJoin = 'miter'; g.strokeRect(45, 45, 910, 910); g.glow = 0; }
  },
  face(g, s, slot, pal, v, now) {
    const id = slot.id, i = where(s, id), z0 = 30 * 1000 / slot.s + 6; if (id[0] === 'd') { if (corner(i)) { if (g.carve) { g.at(z0, 34); g.glow = gate(s) === i && s.t === 1 ? 1 : .35; } rosette(g, 500, 500, 250, pal.accent, mix(pal.accent, M.bitumen, .6)); g.glow = 0; g.at?.(); } return; }
    const me = id[0] !== 'f', K = id === 'k', safe = s.safe.includes(id), sel = id === s.sel || v.hold?.id === id; if (!g.carve) { if (sel) disc(g, 500, 500, 498, pal.accent); figure(g, id[0], pal, safe); return; }
    const m = v.map?.get(id), q = !v.calm && v.go?.[id] !== undefined && m && m.from && !m.pop && !v.hold ? clamp((now - m.t0) / (v.D || 260)) : 1, up = q < 1 ? Math.sin(Math.PI * q) * 90 : 0; if (sel && v.sel !== id) { v.sel = id; v.selAt = now; } if (!s.sel) v.sel = null;
    const rise = v.hold?.id === id ? 220 : sel ? 130 * easeInOut(since(v, v.selAt, now, 160)) : 0, z = z0 + up + rise, color = me ? pal.me : pal.foe === M.bitumen ? pal.foe : mix(pal.foe, M.bitumen, .34), rim = trim(pal, me), name = K ? 'tafl king' : me ? 'tafl guard' : 'tafl raider';
    if (sel) { g.at(z0, 30); g.glow = .95; ring(g, 500, 500, 450, 50, pal.accent); g.glow = 0; g.at(); } else if (K && s.t === 1 && !s.fell && danger(s)) { g.at(z0, 26); g.glow = .9; ring(g, 500, 500, 450, 50, M.carnelian); g.glow = 0; g.at(); }
    if (K && s.fell) { const t = easeInOut(since(v, v.fall, now, 420)); g.solid(name, { x: 500 - 300 * t, y: 500 + 80 * t, s: 1000, z: z0 + 260 * t, color, rim, turn: (-Math.PI / 2 + .3) * t, tilt: (-Math.PI / 2 + .1) * t }); g.top = z0 + 500; return; }
    g.solid(name, { x: 500, y: 500, s: 1000, z, color, rim, turn: me ? 0 : ((parseInt(id.slice(1), 10) * 7) % 5 - 2) * .06 }); if (safe) g.solid('tafl halo', { x: 500, y: 500, s: 1000, z, color: pal.accent }); g.top = z0 + (K ? 1000 : 700);
  },
  over(g, s, pal, v) {
    const lay = (z, h, glow = 0) => { if (g.carve) { g.at(z, h); g.glow = glow; } };
    if (s.last.length && s.t === 1 && !s.due) { const [a, b] = s.last.map(mid), d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, c = pal.foe === M.bitumen ? M.shell : pal.foe; lay(31, 4); for (let k = 0; k < d - CELL * .42; k += 22) disc(g, a[0] + ux * k, a[1] + uy * k, k ? 4.5 : 9, c); }
    if (s.t !== 1 || s.due || this.status(s)) { g.at?.(); return; } const id = v.hold?.id || s.sel; if (!id) { g.at?.(); return; }
    for (const i of aims(s, where(s, id))) { const [x, y] = mid(i), here = v.hold && nearest(v.hold.x, v.hold.y) === i, big = corner(i); lay(31, 6); disc(g, x, y, big ? 40 : here ? 26 : 19, pal.bg); lay(33, 11, here || big ? 1.1 : .7); disc(g, x, y, big ? 30 : here ? 19 : 12, pal.accent); } g.glow = 0; g.at?.();
  },

  act(s, a, ctx) {
    const v = ctx.v, held = v.hold; if (a.type !== 'drag') v.hold = null; if (s.t !== 1 || s.due || this.status(s)) { v.hold = null; return false; } const no = say => { ctx.sound('no'); if (say) ctx.say(say); return false; };
    if (a.type === 'drag') {
      if (a.phase === 'start') { v.hold = null; const id = a.slot; if (!id || !'km'.includes(id[0]) || !piece(s, id)) return false; if (!aims(s, where(s, id)).length) return no('He cannot move: every way is blocked.'); v.hold = { id, x: a.x, y: a.y }; s.sel = id; ctx.sound('tick'); return true; }
      if (!held || !piece(s, held.id)) { v.hold = null; return false; } if (a.phase === 'move') { held.x = a.x; held.y = a.y; return false; }
      v.hold = null; const i = where(s, held.id), to = this.aim(s, i, a); if (to < 0) return true; go(s, i, to, ctx); return true;
    }
    if (a.type !== 'tap') return false; const i = a.slot ? where(s, a.slot) : nearest(a.x, a.y); if (!(i >= 0)) return false; const e = on(s, i);
    if (e && e[0][0] !== 'f') { if (s.sel === e[0]) { s.sel = null; ctx.sound('tick'); return true; } if (!aims(s, i).length) return no('He cannot move: every way is blocked.'); s.sel = e[0]; v.sel = s.sel; v.selAt = ctx.now; ctx.sound('tick'); return true; }
    if (e) return no('He is taken when he stands between two of yours, side by side or one above the other.');
    let from = s.sel ? where(s, s.sel) : -1; if (from < 0 || !aims(s, from).includes(i)) { if (from < 0 && corner(i) && gate(s) === i) from = king(s); else return no(!(from >= 0) ? 'Choose who shall go there first.' : corner(i) || i === MID ? (s.sel === 'k' ? '' : 'Only the king may stand there.') : ''); }
    go(s, from, i, ctx); return true;
  },
  /** Where a piece is let go: it runs along the row or the column it was pulled along, and stops at the free cell nearest to the finger. */
  aim(s, i, a) {
    const [x, y] = mid(i), dx = a.x - x, dy = a.y - y, wide = Math.abs(dx) > Math.abs(dy), d = wide ? (dx < 0 ? 0 : 1) : dy < 0 ? 2 : 3, far = Math.max(Math.abs(dx), Math.abs(dy)) / CELL; if (far < .5) return -1;
    const l = aims(s, i).filter(t => RAY[i][d].includes(t)); let to = -1, best = 9; for (const t of l) { const k = Math.abs(RAY[i][d].indexOf(t) + 1 - far); if (k < best) { best = k; to = t; } } return to;
  },
  pending(s) { return this.status(s) ? 0 : s.due ? 270 : s.t === 2 ? 620 : 0; },
  step(s, ctx) {
    if (s.due) { fall(s, ctx); return; } if (s.t !== 2) return; const r = ctx.rng, h = s.hard, b = board(s); let m = null;
    if (r.chance(clamp(.42 - h * .55, .02))) { const n = moves(b, 2, lists[0]), x = lists[0][r.int(n)]; if (n) m = { from: x & 63, to: x >> 6 }; }
    else { const wide = 80 * (1 - h) ** 1.5 + 4; m = best(s, 2, 1 + Math.round(h * 5), 7000, () => (r.f() - .5) * wide); }
    if (m) go(s, m.from, m.to, ctx); else s.t = 1;
  },
  status(s) {
    if (s.fell) return 'lost'; if (s.due) return null; if (corner(king(s)) || !foes(s).length) return 'won'; if (s.t === 1 && s.q >= NIGHT) return 'lost';
    const b = board(s), any = who => s.p.some(([id, i]) => (id[0] === 'f') === (who === 2) && RAY[i].some(r => { for (const t of r) { if (b[t]) return false; if (id === 'k' || t !== MID && !corner(t)) return true; } return false; })); return any(s.t) ? null : s.t === 1 ? 'lost' : 'won';
  },

  /** What a win inside a cell does, before anybody asks whether the king can walk out now. */
  gift(s, id, v = {}, now = 0) {
    const i = where(s, id), kill = e => e && drop(s, e[0]);
    if (id[0] === 'f') { drop(s, id); return 'Their man is gone from the board'; }
    if (id === 'k') { let n = 0; for (const r of RAY[i]) { const e = r.length && on(s, r[0]); if (e && e[0][0] === 'f') { kill(e); n++; } } for (; n < 2 && foes(s).length; n++) this.strike(s); return 'The ring around your king opens'; }
    if (id[0] === 'm') { if (!s.safe.includes(id)) { s.safe.push(id); (v.up ||= {})[id] = now; return 'Nobody can take this man any more'; } this.strike(s); return 'One that stood in the king\'s way is gone'; }
    if (corner(i)) { const l = foes(s).filter(e => RAY[i].some(r => r.includes(e[1]))); if (l.length) l.forEach(kill); else this.strike(s); return 'The roads to this corner are clear'; }
    if (i === MID) { const c = [17, 23, 25, 31].find(j => !on(s, j)); if (c === undefined) { this.strike(s); return 'One that stood in the king\'s way is gone'; } stand(s, 'm', c); return 'A man of yours comes back beside the throne'; }
    stand(s, 'm', i); return 'A man of yours stands there';
  },
  boon(s, id, ctx) {
    if (s.due) fall(s); const was = s.fell; s.fell = 0; s.q = 0; s.sel = null; s.warn = 0; let say = this.gift(s, id, ctx.v, ctx.now), g = this.status(s) === 'won' ? -1 : gate(s); if (was) this.free(s);
    if (g >= 0) { const e = piece(s, 'k'); leave(s, e[1]); e[1] = g; (ctx.v.go ||= {}).k = ctx.now; s.last = []; say += ', and the king walks out'; } for (let k = 0; k < 9 && this.status(s) === 'lost'; k++) this.strike(s); return say + '.';
  },
  /** Of theirs, the one goes without whom the king stands best. */
  strike(s) { let top = -1e9, pick = null; for (const e of foes(s)) { const b = board(s); b[e[1]] = 0; const v = worth(b); if (v > top) { top = v; pick = e; } } if (pick) drop(s, pick[0]); },
  /** Nobody holds the king between them any more. */
  free(s) { const k = king(s); for (const [a, b] of [[0, 1], [2, 3]]) { const e = [a, b].map(d => RAY[k][d].length && on(s, RAY[k][d][0])).filter(e => e && e[0][0] === 'f'); if (e.length === 2) drop(s, e.find(x => x[0] === s.by)?.[0] || e[0][0]); } },
  /** The one that closed the ring, or if the lamps went out the one nearest to the king. */
  wound(s) { const [c, r] = [king(s) % 7, king(s) / 7 | 0]; return s.by && piece(s, s.by) && s.fell ? s.by : foes(s).sort((a, b) => Math.hypot(a[1] % 7 - c, (a[1] / 7 | 0) - r) - Math.hypot(b[1] % 7 - c, (b[1] / 7 | 0) - r))[0]?.[0] || 'k'; },
  revive(s, id, ctx) {
    s.due = null; const at = this.wound(s); let say; if (id === at && id[0] === 'f') { drop(s, id); say = 'Their man was never there'; } else { say = this.gift(s, id, ctx.v, ctx.now); if (at[0] === 'f' && piece(s, at)) { drop(s, at); say += ', and the one that caught the king was never there'; } }
    Object.assign(s, { fell: 0, t: 1, q: 0, sel: null, last: [], by: null, warn: 0 }); const k = piece(s, 'k'), back = [0, 0], fly = ctx.v.go ||= {}, open = i => !on(s, i) && !corner(i) && i !== MID, far = (i, j) => Math.abs(i % 7 - j % 7) + Math.abs((i / 7 | 0) - (j / 7 | 0)), men = () => s.p.filter(e => e[0][0] === 'm'), walk = (e, to) => { leave(s, e[1]); e[1] = to; fly[e[0]] = ctx.now; };
    // the king stands on his throne again with two of his men beside him, one across and one along: nobody catches him there until somebody moves
    let came = false; if (k[1] !== MID) { walk(k, MID); came = true; say += ', and the king stands on his throne again'; } this.free(s);
    for (const side of [[23, 25], [17, 31]]) { const to = side.find(open); if (to === undefined || side.some(i => on(s, i)?.[0][0] === 'm')) continue; const e = men().filter(e => e[0] !== id && far(e[1], MID) > 1).sort((a, b) => far(b[1], MID) - far(a[1], MID))[0]; if (e) { walk(e, to); if (!came) { came = true; say += ', and a man comes to the king\'s side'; } } else { stand(s, 'm', to); back[0]++; } }
    /** One more man for them or for you, where the king then stands about as well as wanted: theirs in the way of his roads, yours beside him. */
    const give = (kind, want) => {
      let top = -1e9, pick = -1; const foe = kind === 'f'; for (let i = 0; i < N; i++) { if (!open(i) || !foe && far(i, MID) > 3) continue; const b = board(s); b[i] = foe ? FOE : MAN; if (caught(b, MID)) continue; const [n, ways] = roads(b, MID), v = -Math.abs(worth(b) - want) + (far(i, MID) === 1 ? (foe ? -60 : 80) : 0) - (!foe ? 0 : n === 1 ? 400 : n === 2 ? ways * 40 : 0); if (v > top) { top = v; pick = i; } }
      if (pick >= 0) { stand(s, kind, pick); back[+foe]++; }
    };
    // it is a fight again when he can neither be away in two moves nor be taken at once, and stands about as well as on a fresh board
    while (men().length < 4) give('m', 60); while (foes(s).length < 6) give('f', 20);
    for (let n = 0; n < 12; n++) { const o = this.status(s) === 'lost' ? -WIN : outlook(s, 700); if (o > 120 || roads(board(s), MID)[0] < 3) give('f', 0); else if (o < -60 || danger(s) && o < 40) { if (n & 1) give('m', 90); else this.strike(s); } else break; }
    for (let n = 0; n < 12 && (this.status(s) || gate(s) >= 0); n++) if (gate(s) >= 0 || this.status(s) === 'won') { const g = gate(s), r = g >= 0 ? RAY[MID].find(r => r.at(-1) === g) : null, i = r ? r.find(open) : -1; if (i >= 0) { stand(s, 'f', i); back[1]++; } else give('f', 0); } else this.strike(s);
    return say + (back[0] && back[1] ? '. Men that were taken come back to you both.' : back[0] ? '. Some of your men come back.' : back[1] ? '. Some of theirs come back too.' : '.');
  },
  stake(s, id) {
    if (id[0] === 'f') return 'the man around you is gone from the board'; if (id === 'k') return 'the ring around your king opens'; if (id[0] === 'm') return s.safe.includes(id) ? 'one that stands in the king\'s way is gone' : 'nobody can take this man any more';
    const i = where(s, id); return corner(i) ? 'the roads to this corner are clear' : i === MID ? 'a man of yours comes back beside the throne' : 'a man of yours stands on this cell';
  },
  auto(s) {
    if (s.t !== 1 || s.due || this.status(s)) return null; const g = gate(s), m = g >= 0 ? { from: king(s), to: g } : best(s, 1, 6, 2600); if (!m) return null; const id = on(s, m.from)[0], to = named(s, m.to); return s.sel === id ? { type: 'tap', slot: to } : { type: 'tap', slot: id, to };
  },
  sign(g, c) { for (const [x, y] of [[150, 150], [850, 150], [150, 850], [850, 850]]) rr(g, x - 90, y - 90, 180, 180, 30), g.fillStyle = c, g.fill(); poly(g, [[250, 690], [250, 330], [370, 330], [370, 440], [440, 440], [440, 330], [560, 330], [560, 440], [630, 440], [630, 330], [750, 330], [750, 690]], c); },
};
export default game;
