// Gems. Cut stones that change places, burst by threes, and fall. Some of them lie on clay seals, and those are what has to be opened.
// A gem keeps its number for as long as it lives, so the world inside it falls with it. How the stones are cut (cutOf) is said once, for the flat picture and for the round.
import { M, clamp, lerp, ss, easeInOut, tray, disc, ring, line, poly, mix, shade, text, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const WIDE = 852, OX = 74, OY = 30, BAND = 938, FILL = .8;      // the field and where it lies; the middle of the strip with the numbers; how much of its cell a gem takes
const GLIDE = 170, FLASH = 150, FALL = 128, LAND = 120, LAST = 760, BEAM = 440;      // two change places; three light up; one cell deep (it falls faster and faster); the little hop at the end; how long the splinters fly, and the light of a burst
const side = s => WIDE / s.n, clay = s => { let k = 0; for (const x of s.f) k += x === 1; return k; }, over = s => !clay(s) || (!s.m && !s.ph);
const kindOf = g => g % 10, CROWN = 10;      // ten more: set in gold

/* ---------- the cut of a stone ----------
   Seen from above, in a cell of 1000, z up. A cut is a list of facets, each a list of corners [x, y, z]; and its table, the flat window on top, a list of corners. */
const TAU = Math.PI * 2, HIGH = 250, at = (a, r, z) => [500 + Math.cos(a) * r, 500 + Math.sin(a) * r, z];
/** How far it is from the middle to the edge of a shape in this direction. */
function reach(P, a) { const c = Math.cos(a), s = Math.sin(a); let best = 0; for (let i = 0; i < P.length; i++) { const [x, y] = P[i], [u, w] = P[(i + 1) % P.length], dx = u - x, dy = w - y, d = c * dy - s * dx; if (Math.abs(d) < 1e-9) continue; const t = (x * dy - y * dx) / d, k = (x * s - y * c) / d; if (t > best && k > -1e-6 && k < 1 + 1e-6) best = t; } return best; }
const arc = (x, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(a, b, i / n); return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
/** A brilliant of m mains: kites from the table to the edge, a star of small facets between them, and a row of narrow ones all round. */
function brilliant(r, m, from, t, s) {
  const F = [], h = TAU / m, T = [], S = [], G = []; for (let j = 0; j < m; j++) { const a = from + j * h; T.push(at(a, r(a) * t, HIGH)); S.push(at(a + h / 2, r(a + h / 2) * s, HIGH * .56)); G.push(at(a, r(a), 0), at(a + h / 2, r(a + h / 2), 0)); }
  for (let j = 0; j < m; j++) { const k = (j + 1) % m, p = (j + m - 1) % m, g = G[2 * j], u = G[2 * j + 1], w = G[2 * k]; F.push([T[j], S[j], T[k]], [T[j], S[p], g], [T[j], g, S[j]], [S[j], g, u], [S[j], u, w]); } return { F, T, G };
}
/** A step cut: the edge again and again, smaller and higher. */
function steps(P, rows) { const R = rows.map(([k, z]) => P.map(([x, y]) => [500 + x * k, 500 + y * k, z])), F = []; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < P.length; j++) { const k = (j + 1) % P.length; F.push([R[i][j], R[i + 1][j], R[i + 1][k], R[i][k]]); } return { F, T: R.at(-1), G: R[0] }; }
const square = (r, c) => [[c - r, -r], [r - c, -r], [r, c - r], [r, r - c], [r - c, r], [c - r, r], [-r, r - c], [-r, c - r]];
const SHAPES = [
  () => brilliant(() => 484, 8, -Math.PI / 2, .66, .84),      // round
  () => steps(square(454, 118), [[1, 0], [.88, HIGH * .52], [.76, HIGH * .86], [.655, HIGH]]),      // square, with its corners off
  () => brilliant(a => 500 / (Math.abs(Math.cos(a)) ** 1.22 + Math.abs(Math.sin(a)) ** 1.22) ** (1 / 1.22), 8, -Math.PI / 2, .70, .85),      // a lozenge
  () => { const P = [[0, -500], ...arc(0, 48, 436, -.56, Math.PI + .56, 40)]; return brilliant(a => reach(P, a), 8, -Math.PI / 2, .66, .84); },      // a drop
  () => { const k = 8, G = [], T = [], F = []; for (let i = 0; i < 2 * k; i++) G.push(at(-Math.PI / 2 + i * Math.PI / k, i % 2 ? 372 : 500, 0)); for (let i = 0; i < k; i++) T.push(at(-Math.PI / 2 + (i + .5) * TAU / k, 318, HIGH)); for (let i = 0; i < k; i++) { const a = T[(i + k - 1) % k], b = T[i], p = G[2 * i], l = G[(2 * i + 2 * k - 1) % (2 * k)], r = G[2 * i + 1], m = at(-Math.PI / 2 + i * TAU / k, 372, HIGH * .62); F.push([a, m, b], [a, l, m], [l, p, m], [p, r, m], [r, b, m]); } return { F, T, G }; },      // a star
  () => steps(Array.from({ length: 6 }, (_, i) => [Math.cos(Math.PI / 2 + i * TAU / 6) * 500, Math.sin(Math.PI / 2 + i * TAU / 6) * 500]), [[1, 0], [.84, HIGH * .62], [.70, HIGH]]),      // six sides
];
const cuts = []; export const cutOf = k => cuts[k] ||= SHAPES[k]();
const KINDS = [[M.carnelian, 'a round carnelian'], [M.malachite, 'a square malachite'], [M.lapis, 'a lozenge of lapis'], [mix(M.jasper, M.gold, .45), 'a drop of amber'], [M.shell, 'a star of shell'], [M.amethyst, 'an amethyst of six sides']];

/* ---------- rows of three ---------- */
/** All the rows of three and more: where each begins, which way it goes and how long it is. */
function rows(b, n) {
  const out = []; for (const [d, e] of [[1, n], [n, 1]]) for (let r = 0; r < n; r++) for (let c = 0; c < n;) { const i = r * e + c * d, k = b[i] % 10; let l = 1; if (b[i] >= 0) { while (c + l < n && b[i + l * d] >= 0 && b[i + l * d] % 10 === k) l++; if (l > 2) out.push({ i, d, l, k }); } c += l; }
  return out;
}
const calm = (b, n) => !rows(b, n).length;
/** Does the gem in this cell stand in a row of three? */
function stands(b, n, i) { const k = b[i] % 10, c = i % n, run = (d, room) => { let l = 0; while (l < room && b[i + d * (l + 1)] >= 0 && b[i + d * (l + 1)] % 10 === k) l++; return l; }; if (b[i] < 0) return false; return run(-1, c) + run(1, n - 1 - c) > 1 || run(-n, i / n | 0) + run(n, n - 1 - (i / n | 0)) > 1; }
/** May these two change places? Only if that makes a row. */
function may(b, n, p, q) { if (b[p] < 0 || b[q] < 0 || b[p] % 10 === b[q] % 10) return false; let t = b[p]; b[p] = b[q]; b[q] = t; const ok = stands(b, n, p) || stands(b, n, q); t = b[p]; b[p] = b[q]; b[q] = t; return ok; }
function swaps(b, n) { const out = []; for (let i = 0; i < n * n; i++) { if (i % n < n - 1 && may(b, n, i, i + 1)) out.push([i, i + 1]); if (i < n * n - n && may(b, n, i, i + n)) out.push([i, i + n]); } return out; }
/** What bursts, and where a gem set in gold is left: of four and more in one piece. A gem set in gold takes its row and column along. */
function burst(b, n, R, swapped = []) {
  const go = new Set(), left = [], own = new Map(); let g = 0;
  for (const r of R) { const cells = Array.from({ length: r.l }, (_, k) => r.i + k * r.d), was = cells.map(c => own.get(c)).find(x => x) || { cells: new Set(), long: cells }; for (const c of cells) { was.cells.add(c); own.set(c, was); go.add(c); } if (cells.length > was.long.length) was.long = cells; g++; }
  if (g) for (const o of new Set(own.values())) if (o.cells.size > 3) { const c = swapped.find(c => o.cells.has(c)) ?? o.long[o.long.length >> 1]; left.push(c); }
  cross(b, n, go); return { go, left };
}
/** Whatever is set in gold among these takes its row and column along, and so on. */
function cross(b, n, go, more = []) { const see = [...go].filter(c => b[c] >= CROWN).concat(more), done = new Set(); for (let c; (c = see.pop()) !== undefined;) { if (done.has(c)) continue; done.add(c); for (let k = 0; k < n; k++) for (const x of [(c / n | 0) * n + k, k * n + c % n]) if (b[x] >= 0) { if (!go.has(x) && b[x] >= CROWN) see.push(x); go.add(x); } } return go; }

/* ---------- a hand that looks ahead ---------- */
/** What a swap would do as far as anybody can see: the gems that come from above are not known. */
function foresee(b0, f0, n, p, q) {
  const b = b0.slice(), f = f0.slice(); [b[p], b[q]] = [b[q], b[p]]; let open = 0, n3 = 0, gold = 0, at = [p, q];
  for (let k = 0; k < 6; k++) {
    const R = rows(b, n); if (!R.length) break; const { go, left } = burst(b, n, R, at); at = []; for (const c of go) { if (f[c] === 1) { f[c] = 2; open++; } b[c] = left.includes(c) ? b[c] % 10 + CROWN : -1; n3++; } gold += left.length;
    for (let c = 0; c < n; c++) { let to = n * n - n + c; for (let i = to; i >= 0; i -= n) if (b[i] >= 0) { const g = b[i]; b[i] = -1; b[to] = g; to -= n; } }
  }
  return { b, f, open, n: n3, gold };
}
/** The best swap: for the seals it opens now, for what it leaves for the next one, and for a gem set in gold. */
function best(s) {
  const n = s.n, S = swaps(s.b, n); let top = null, high = -1; const some = s.f.map((x, i) => (x === 1 ? i : -1)).filter(i => i >= 0);
  for (const [p, q] of S) {
    const o = foresee(s.b, s.f, n, p, q); let w = o.open * 10 + o.gold * 4 + o.n * .12, next = 0; if (o.open < some.length && s.m > 1) for (const [x, y] of swaps(o.b, n)) { const u = foresee(o.b, o.f, n, x, y); next = Math.max(next, u.open * 6 + u.gold * 2); }
    w += next + (p + q) / (n * n * 9) * .5; for (const c of some) if (o.f[c] === 1 && c % n === p % n) w += .1; if (w > high) { high = w; top = [p, q]; }
  }
  return top;
}

/* ---------- laying, falling, mixing ---------- */
const born = (s, k) => { s.id++; return [k, s.id]; };
/** A full board without a row on it and with a swap to make. */
function lay(rng, s) { const { n } = s; do for (let i = 0; i < n * n; i++) { const no = [i % n > 1 && s.b[i - 1] % 10 === s.b[i - 2] % 10 ? s.b[i - 1] % 10 : -1, i >= 2 * n && s.b[i - n] % 10 === s.b[i - 2 * n] % 10 ? s.b[i - n] % 10 : -1]; do s.b[i] = rng.int(s.k); while (no.includes(s.b[i])); } while (!swaps(s.b, n).length); }
/** The same gems in other places. Their numbers go with them. */
function mixed(s, rng) {
  const all = s.b.map((g, i) => [g, s.i[i]]); for (let k = 0; k < 80; k++) { rng.shuffle(all); s.b = all.map(a => a[0]); s.i = all.map(a => a[1]); if (calm(s.b, s.n) && swaps(s.b, s.n).length) return; }
  const gold = all.filter(a => a[0] >= CROWN); lay(rng, s); gold.forEach(a => { s.b[s.i.indexOf(a[1])] += CROWN; }); if (!calm(s.b, s.n)) lay(rng, s);
}
/** These cells are empty now: open the seals under them, let the rest fall and new ones come. Gives how many seals opened. */
function drop(s, go, left, rng, v, now, hold = []) {
  const n = s.n, from = {}; let open = 0, deep = 0; for (const c of go) { if (s.f[c] === 1 && !hold.includes(c)) { s.f[c] = 2; open++; crumbs(v, s, c, now, true); } if (left.includes(c)) s.b[c] = s.b[c] % 10 + CROWN; else { crumbs(v, s, c, now); s.b[c] = -1; } }
  for (let c = 0; c < n; c++) { let to = n * n - n + c, up = 0; for (let i = to; i >= 0; i -= n) if (s.b[i] >= 0) { if (i !== to) { s.b[to] = s.b[i]; s.i[to] = s.i[i]; s.b[i] = -1; from[s.i[to]] = [c, i / n | 0]; deep = Math.max(deep, (to - i) / n); } to -= n; } for (; to >= 0; to -= n) { [s.b[to], s.i[to]] = born(s, rng.int(s.k)); from[s.i[to]] = [c, --up]; deep = Math.max(deep, (to / n | 0) - up); } }
  s.d = deep; v.mv = { t0: now, how: 'fall', from }; return open;
}
function glide(s, p, q, v, now) { const n = s.n, at = c => [c % n, c / n | 0]; v.mv = { t0: now, how: 'swap', from: { [s.i[p]]: at(q), [s.i[q]]: at(p) }, up: s.i[q] }; }
const trade = (s, p, q) => { [s.b[p], s.b[q]] = [s.b[q], s.b[p]]; [s.i[p], s.i[q]] = [s.i[q], s.i[p]]; };
/** What is about to burst when a win comes in the middle of a move. A swap that would have gone back goes back first. */
function finish(s, v, now) { let go = []; if (s.ph === 2) go = s.x; else if (s.ph === 1) { const R = rows(s.b, s.n); if (R.length) go = [...burst(s.b, s.n, R, s.a).go]; else { trade(s, ...s.a); glide(s, ...s.a, v, now); } } s.ph = 0; s.x = []; s.l = []; s.a = []; s.sel = -1; return new Set(go); }
const cellOf = (s, id) => { const c = s.i.indexOf(+String(id).slice(1)); return c >= 0 ? c : Math.max(0, s.f.indexOf(1)); };      // the gem is gone: then for a seal
const lines = (s, c) => { const n = s.n, out = []; for (let k = 0; k < n; k++) out.push((c / n | 0) * n + k, k * n + c % n); return [...new Set(out)]; };
/** In so many swaps a careful hand, one that looks at the seals but overlooks every third swap, opens so many seals four times in five. Measured, not guessed. */
const need = (n, k) => (n < 6 ? 7 + 3.7 * Math.log(k) : n < 7 ? 7 + 4.3 * Math.log(k) : 12 + 7.3 * Math.log(k));

/* ---------- looks ---------- */
const CLAY = mix(mix(M.jasper, M.shell, .64), M.bitumen, .10);
/** Where a gem is to be seen: column, row, size, and how far off the ground. */
function seat(s, c, v, now) {
  const n = s.n, x = c % n, y = c / n | 0, m = v.mv, f = m?.from[s.i[c]], t = m ? now - m.t0 : 0; if (!f || !(t >= 0)) return [x, y, 1, 0];
  if (m.how === 'swap') { const p = v.calm ? 1 : easeInOut(clamp(t / GLIDE)); return [lerp(f[0], x, p), lerp(f[1], y, p), 1, m.up === s.i[c] ? Math.sin(Math.PI * p) : 0]; }
  if (m.how === 'mix') { const p = v.calm ? 1 : easeInOut(clamp(t / 420)); return [lerp(f[0], x, p), lerp(f[1], y, p), 1 - .3 * Math.sin(Math.PI * p), Math.sin(Math.PI * p) * .6]; }
  const d = y - f[1], T = FALL * Math.sqrt(d), w = t - T; if (v.calm || w >= LAND) return [x, y, 1, 0]; if (w >= 0) return [x, y, 1, .10 * Math.min(1, d / 2) * Math.sin(Math.PI * w / LAND)];
  const r = f[1] + (t / FALL) ** 2; return r >= 0 ? [x, r, 1, 0] : [x, r / 2, Math.max(.02, 1 + r), .5 * Math.min(1, -r)];      // it grows out of the upper edge
}
/** Splinters of a gem, or crumbs of a seal, each its own way. */
function crumbs(v, s, c, now, earth) {
  const C = side(s), x = OX + (c % s.n + .5) * C, y = OY + ((c / s.n | 0) + .5) * C, L = v.bits ||= []; if (L.length > 130) L.splice(0, 40); const n = earth ? 7 : 6, col = earth ? CLAY : KINDS[kindOf(s.b[c])][0];
  for (let k = 0; k < n; k++) { const h = q => (Math.sin((c * 5.3 + s.i[c] * 1.7 + k * 3.1 + q) * 87.3) * 43758.5 % 1 + 1) % 1, a = (k + h(1)) / n * TAU, r = C * (earth ? .36 : .16), f = (earth ? .07 : .13) + .22 * h(2); L.push({ t0: now, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, dx: Math.cos(a) * f, dy: Math.sin(a) * f, up: .2 + .36 * h(3), a: a + h(4), w: (h(5) - .5) * .02, s: C * (earth ? .16 + .12 * h(6) : .13 + .14 * h(6)), c: col, earth }); }
}
const bits = (v, now) => (v.bits || []).filter(b => now - b.t0 >= 0 && now - b.t0 < LAST);
function flown(b, now) { const t = now - b.t0, G = .0022, T = 2 * b.up / G, u = t < T ? t : t - T, up = t < T ? b.up : b.up * .3, slow = t < T ? t : T + (t - T) * .35; return { x: b.x + b.dx * slow, y: b.y + b.dy * slow, z: Math.max(0, up * u - G * u * u / 2), a: b.a + b.w * slow, s: b.s * (1 - ss(LAST * .55, LAST, t)) }; }
/** A facet's own light: how it leans towards the lamp, up there on the left. */
const lean = F => { const [a, b, c] = F, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0], l = (z < 0 ? -1 : 1) * Math.hypot(x, y, z) || 1; return (-.55 * x - .72 * y + .42 * z) / l; };
const edge = (g, P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const sockets = (g, s, f) => { const C = side(s); for (let c = 0; c < s.n * s.n; c++) f(OX + (c % s.n) * C, OY + (c / s.n | 0) * C, C, s.f[c], c); };
/** The two small signs on the strip: change places, and a seal. */
function arrows(g, x, y, r, c, w = r * .26) { for (const q of [-1, 1]) { const Y = y + q * r * .42; line(g, [[x - r * .8, Y], [x + r * .8, Y]], w, c); line(g, [[x + q * r * .35, Y - r * .4], [x + q * r * .85, Y], [x + q * r * .35, Y + r * .4]], w, c); } }

export default {
  id: 'gems', name: 'Gems', age: 'Russia, 1994',
  rule: 'Let two neighbours change places so that three alike stand in a row, and they burst. Burst a gem on every clay seal before your swaps run out.',
  boonRule: 'Win inside a gem and it bursts with its whole row and column, and the seals under them open.',
  noTween: true,

  init(rng, { hard }) {
    const n = hard < .25 ? 5 : hard < .65 ? 6 : 7, k = hard < .65 ? 5 : 6, want = Math.round(hard < .25 ? lerp(5, 8, hard * 4) : hard < .65 ? lerp(10, 15, (hard - .25) / .4) : lerp(12, 18, (hard - .65) / .35)), f = Array(n * n).fill(0), half = Math.ceil(n / 2), pool = rng.shuffle(Array.from({ length: n * half }, (_, i) => i));
    for (let i = 0, got = 0; got < want && i < pool.length; i++) { const r = pool[i] / half | 0, c = pool[i] % half, twin = r * n + n - 1 - c, a = r * n + c; if (got + (twin !== a ? 2 : 1) > want + 1) continue; for (const x of [a, twin]) if (!f[x]) { f[x] = 1; got++; } }      // both halves alike, as a mason would lay them
    const s = { n, k, b: Array(n * n).fill(0), i: Array.from({ length: n * n }, (_, i) => i + 1), id: n * n, f, m: 0, M: 0, sel: -1, ph: 0, a: [], x: [], l: [], d: 0, ch: 0 }; lay(rng, s); s.m = s.M = Math.round(need(n, clay(s)) * (hard < .3 ? lerp(1.4, 1, hard / .3) : lerp(1, .84, (hard - .3) / .7))); return s;
  },
  near(rng, o) {
    const s = this.init(rng, o), n = s.n, r = rng.int(n), c = rng.int(n), home = r * n + c, L = rng.shuffle(lines(s, home).filter(x => x !== home)); s.f = s.f.map(x => (x ? 2 : 0)); for (const x of [home, ...L.slice(0, 3)]) s.f[x] = 1; s.m = Math.max(4, s.M >> 2); return { s, home: 'g' + s.i[home] };
  },

  live: (s, v, now) => !!v.mv && now - v.mv.t0 < Math.max(GLIDE, v.mv.how === 'mix' ? 420 : FALL * Math.sqrt(s.d + 1) + LAND) + 60 || s.ph === 2 || !!v.bits?.length && now - v.bits.at(-1).t0 < LAST + 60 || now - (v.ray?.t0 ?? -1e9) < BEAM + 20 || now - (v.pick ?? -1e9) < 220,
  slots(s, pal, v = {}, now = 0) {
    const C = side(s), z = C * FILL, out = [], hot = s.ph === 2 ? clamp((now - (v.hot ?? -1e9)) / FLASH) : 0;
    for (let c = 0; c < s.n * s.n; c++) {
      const [x, y, q0, up] = seat(s, c, v, now), g = s.b[c], [tint, name] = KINDS[kindOf(g)], on = hot > 0 && s.x.includes(c), q = q0 * (on && !v.calm ? 1 + .16 * Math.sin(Math.PI * Math.min(1, hot * 1.25)) : 1), S = z * Math.min(q, 1.2);
      out.push({ id: 'g' + s.i[c], x: Math.max(0, OX + (x + .5) * C - S / 2), y: Math.max(0, OY + (y + .5) * C - S / 2), s: S, tint, enter: 'none', hide: q0 < .06, label: name + (g >= CROWN ? ' set in gold' : '') + (s.f[c] === 1 ? ' on a seal' : ''), c, g: kindOf(g), gold: g >= CROWN, on, up, sel: s.sel === c, wet: s.f[c] === 1 });
    }
    return out.sort((a, b) => a.up - b.up);
  },
  relief: { inset: .47 },
  /** A gem in the hand stands higher; one that changes places goes over the other. */
  slot3(THREE, k, m, s, v, now) { const p = k.sel ? .16 * ss(0, 140, now - (v.pick ?? -1e9)) : 0; return place(THREE, m, raised(v, k.id) * k.s / 1000 + (p + k.up * .42) * k.s / 1000); },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const dark = mix(pal.bg, M.bitumen, .5), wire = mix(pal.bg, pal.tint, .3);
    sockets(g, s, (x, y, C, f, c) => {
      g.fillStyle = f === 1 ? CLAY : dark; rr(g, x + 3, y + 3, C - 6, C - 6, 14); g.fill(); if (!fine(g, C, 16)) return;
      if (f === 1) { g.strokeStyle = mix(CLAY, M.bitumen, .45); g.lineWidth = 5; rr(g, x + 9, y + 9, C - 18, C - 18, 10); g.stroke(); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) disc(g, x + C * (.115 + a * .77), y + C * (.115 + b * .77), C * .045, mix(CLAY, M.bitumen, .5)); }
      else { g.strokeStyle = f ? M.gold : wire; g.lineWidth = f ? 5 : 3; rr(g, x + 7, y + 7, C - 14, C - 14, 11); g.stroke(); }
    });
    this.strip(g, s, pal);
  },
  /** The swaps that are left, as a number and as pearls on a string, and the seals that are still shut. */
  strip(g, s, pal) {
    const y = BAND, low = s.m < 4, k = clay(s), ink = M.shell, a = 300, b = 720, dim = mix(pal.bg, M.shell, .22), up = (z, h, glow = 0) => { if (g.carve) { g.at(z, h); g.glow = glow; } }; up(6, 8);
    arrows(g, 118, y, 30, low ? M.jasper : mix(M.shell, pal.bg, .25)); up(6, 9, low ? .6 : .25); text(g, String(s.m), 206, y - 2, 88, low ? M.jasper : ink, { weight: 800 });
    up(6, 8); if (fine(g, 26, 3.4)) for (let i = 0; i < s.M; i++) { const x = s.M > 1 ? lerp(a, b, i / (s.M - 1)) : a; i < s.m ? disc(g, x, y, Math.min(9, 190 / s.M), low ? M.jasper : M.shell) : disc(g, x, y, Math.min(5, 100 / s.M), dim); }
    up(6, 10); g.fillStyle = k ? CLAY : M.gold; rr(g, 772, y - 27, 54, 54, 11); g.fill(); up(16, 5); if (k) for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(g, 799 + p * 14, y + q * 14, 5, mix(CLAY, M.bitumen, .6)); up(6, 9, .25); text(g, String(k), 882, y - 2, 88, k ? ink : M.gold, { weight: 800 }); up(0, 0); if (g.carve) { g.glow = 0; g.at(); }
  },
  base3(g, s, pal, v, now) {
    g.fillStyle = mix(pal.bg, M.bitumen, .35); g.at(-60, 34); g.fillRect(3, 3, 994, 994); g.at(); g.solid('frame 24', { z: 0, color: pal.bg, rim: pal.tint });
    const plain = mix(pal.bg, M.bitumen, .5); sockets(g, s, (x, y, C, f, c) => { g.solid(f === 1 ? 'gems seal' : 'gems socket', { x: x + C / 2, y: y + C / 2, s: C - 3, z: -26, color: f === 1 ? shade(CLAY, (c * 7 % 5 - 2) * .012) : plain, rim: f ? M.gold : mix(pal.bg, pal.tint, .35), glow: f === 2 ? .3 : 0, turn: f === 1 ? (c * 5 % 4) * Math.PI / 2 : 0 }); });
    this.strip(g, s, pal);
  },
  cell(g, s, k, pal, v, now) {
    if (g.carve) { g.solid('gems ' + k.g, { z: 0, color: k.tint, rim: k.gold ? M.gold : M.bitumen, glow: k.on ? 1.6 : k.sel ? .5 : 0 }); g.solid('gems fire ' + k.g, { z: 0, color: k.tint, glow: (k.on ? 1.6 : k.sel ? .6 : 0) - (k.g === 4 ? .45 : 0) }); if (k.gold) g.solid('gems gold ' + k.g, { z: 0, color: M.gold, glow: .35 }); g.top = 300; g.brim = 330; return; }
    g.fillStyle = k.tint; rr(g, 0, 0, 1000, 1000, 40); g.fill();
  },
  face(g, s, k, pal, v, now) {
    if (g.carve) { g.solid('bricks spark', { z: 60, s: 60, color: k.tint }); return; }      // deep inside, for nobody to see: what has a face goes to dust in its colour
    const { F, T, G } = cutOf(k.g), ground = k.wet ? CLAY : mix(pal.bg, M.bitumen, .5), sz = k.gold ? .86 : 1; g.save(); g.fillStyle = ground; edge(g, G.map(([x, y]) => [500 + (x - 500) * (k.gold ? .985 : 1), 500 + (y - 500) * (k.gold ? .985 : 1)])); g.rect(-4, -4, 1008, 1008); g.fill('evenodd');
    if (k.gold) { g.fillStyle = M.gold; edge(g, G); g.fill(); g.translate(70, 70); g.scale(sz, sz); }
    const lit = k.on ? .2 : k.sel ? .08 : 0; if (fine(g, 1000, 26)) for (const f of F) poly(g, f, shade(k.tint, lean(f) * .17 + lit)); else { g.fillStyle = k.tint; edge(g, G); g.fill(); }
    fade(g, fine(g, 1000, 150) ? .35 : 1, () => poly(g, T, shade(k.tint, .06 + lit))); if (fine(g, 1000, 60)) { edge(g, T); g.strokeStyle = shade(k.tint, .16); g.lineWidth = 9; g.stroke(); }
    g.restore();
  },
  over(g, s, pal, v, now) {
    const C = side(s); if (s.sel >= 0 && !over(s)) { const x = OX + (s.sel % s.n + .5) * C, y = OY + ((s.sel / s.n | 0) + .5) * C; if (!g.carve) { g.strokeStyle = M.gold; g.lineWidth = 9; rr(g, x - C / 2 + 2, y - C / 2 + 2, C - 4, C - 4, 18); g.stroke(); } else g.solid('gems mark', { x, y, s: C, z: -14, color: M.gold, glow: 1.1 }); }
    const r = v.ray, t = r ? now - r.t0 : -1; if (t >= 0 && t < BEAM && !v.calm) {      // light runs out along the row and the column
      const p = t / BEAM, q = r.c % s.n, w = r.c / s.n | 0, x = OX + (q + .5) * C, y = OY + (w + .5) * C, mid = WIDE / 2, from = k => Math.round((k + .5) / s.n * 100) + Math.min(.99, p);
      if (g.carve) { g.solid('gems ray', { x: OX + mid, y, s: WIDE, z: 42, glow: from(q) }); g.solid('gems ray', { x, y: OY + mid, s: WIDE, z: 42, turn: Math.PI / 2, glow: from(s.n - 1 - w) }); }
      else { const far = WIDE * ss(0, .4, p), h = C * .34 * (1 - p), bar = (X, Y, W, H) => { const x0 = Math.max(OX, X), y0 = Math.max(OY, Y); g.fillRect(x0, y0, Math.min(OX + WIDE, X + W) - x0, Math.min(OY + WIDE, Y + H) - y0); }; g.fillStyle = M.gold; fade(g, .7 * (1 - p), () => { bar(x - far, y - h / 2, 2 * far, h); bar(x - h / 2, y - far, h, 2 * far); }); }
    }
    for (const b of bits(v, now)) { const p = flown(b, now); if (g.carve) g.solid(b.earth ? 'bricks shard' : 'gems splinter', { x: p.x, y: p.y, s: Math.max(1, p.s), z: p.z * 1.4 + 30, color: b.c, turn: p.a, tilt: b.a + p.a * 1.7, glow: b.earth ? 0 : .5 }); else { const q = p.s * .5; poly(g, [0, 1, 2].map(i => [p.x + Math.cos(p.a + i * 2.1) * q * (i ? .7 : 1.2), p.y - p.z * .3 + Math.sin(p.a + i * 2.1) * q * (i ? .7 : 1.2)]), b.c); } }
  },

  act(s, a, ctx) {
    if (over(s) || s.ph) return false; const n = s.n, C = side(s), v = ctx.v; let c = a.slot ? s.i.indexOf(+String(a.slot).slice(1)) : -1;
    if (c < 0 && a.x != null) { const x = Math.floor((a.x - OX) / C), y = Math.floor((a.y - OY) / C); if (x >= 0 && y >= 0 && x < n && y < n) c = y * n + x; }
    if (a.type === 'tap') {
      if (c < 0) { if (s.sel < 0) return false; s.sel = -1; return true; } const p = s.sel; if (p < 0 || p === c || Math.abs(p % n - c % n) + Math.abs((p / n | 0) - (c / n | 0)) !== 1) { s.sel = p === c ? -1 : c; v.pick = ctx.now; ctx.sound('tick'); return true; } return this.swap(s, p, c, ctx);
    }
    if (a.type !== 'swipe' || c < 0) return false; const d = { left: -1, right: 1, up: -n, down: n }[a.dir], x = c % n; if (!d || (d === -1 && !x) || (d === 1 && x === n - 1) || c + d < 0 || c + d >= n * n) return false; return this.swap(s, c, c + d, ctx);
  },
  /** Two change places. One that makes no row goes back by itself and costs nothing. */
  swap(s, p, q, ctx) { if (may(s.b, s.n, p, q)) s.m--; trade(s, p, q); s.a = [q, p]; s.sel = -1; s.ph = 1; s.ch = 0; glide(s, p, q, ctx.v, ctx.now); ctx.sound('slide'); return true; },
  pending: s => (!s.ph || !clay(s) ? 0 : s.ph === 1 ? GLIDE + 10 : s.ph === 2 ? (s.ch > 2 ? FLASH * .7 : FLASH) : Math.round(FALL * Math.sqrt(s.d) + LAND * .55)),
  step(s, ctx) {
    const v = ctx.v; if (s.ph === 2) {
      const gold = s.x.find(c => s.b[c] >= CROWN && !s.l.includes(c)), open = drop(s, s.x, s.l, ctx.rng, v, ctx.now); if (gold !== undefined) v.ray = { t0: ctx.now, c: gold }; s.ph = 3; s.x = []; s.l = []; if (open) ctx.sound('drop'); return;
    }
    const R = rows(s.b, s.n); if (R.length) { const { go, left } = burst(s.b, s.n, R, s.a); s.x = [...go]; s.l = left; s.a = []; s.ph = 2; s.ch++; v.hot = ctx.now; ctx.sound('clear', { k: s.ch - 1 }); return; }
    if (s.ph === 1) { trade(s, ...s.a); glide(s, ...s.a, v, ctx.now); s.a = []; s.ph = 0; ctx.sound('no'); return; }
    s.ph = 0; s.a = []; s.d = 0; if (s.m && !swaps(s.b, s.n).length) this.stir(s, ctx);
  },
  /** Nobody can be left without a swap. */
  stir(s, ctx) { const from = {}; s.i.forEach((id, c) => { from[id] = [c % s.n, c / s.n | 0]; }); mixed(s, ctx.rng); ctx.v.mv = { t0: ctx.now, how: 'mix', from }; ctx.sound('dice'); ctx.say('No swap was left, so the gems have changed places.'); },
  status: s => (!clay(s) ? 'won' : !s.m && !s.ph ? 'lost' : null),

  boon(s, id, ctx) {
    const v = ctx.v, go = finish(s, v, ctx.now), c = cellOf(s, id); for (const x of lines(s, c)) go.add(x); cross(s.b, s.n, go); v.ray = { t0: ctx.now, c }; const open = drop(s, go, [], ctx.rng, v, ctx.now); s.ph = 3; s.ch = 0;
    return `The gem bursts with its row and column${open ? `, and ${open === 1 ? 'a seal opens' : open + ' seals open'}` : ''}.`;
  },
  /** The gem on a shut seal from which most of the others would be reached. */
  wound(s) { let top = -1, at = 0; for (let c = 0; c < s.f.length; c++) if (s.f[c] === 1) { const k = lines(s, c).filter(x => s.f[x] === 1).length; if (k > top) { top = k; at = c; } } return 'g' + s.i[at]; },
  revive(s, id, ctx) {
    const v = ctx.v; finish(s, v, ctx.now); const c = cellOf(s, id), L = lines(s, c), shut = s.f.map((x, i) => (x === 1 ? i : -1)).filter(i => i >= 0), out = shut.filter(i => !L.includes(i)), hold = out.length ? [] : [shut.includes(c) ? c : shut[0]];      // one seal stays shut: the rest is for you to do
    v.ray = { t0: ctx.now, c }; const open = drop(s, L, [], ctx.rng, v, ctx.now, hold); if (!calm(s.b, s.n) || !swaps(s.b, s.n).length) mixed(s, ctx.rng); s.ph = 0; s.ch = 0; s.m = back(s.n, clay(s)); s.M = Math.max(s.M, s.m);
    return `The gem bursts with its row and column${open ? `, ${open === 1 ? 'a seal opens' : open + ' seals open'}` : ''}, and you have ${s.m} more swaps.`;
  },
  stake(s, id) { const c = cellOf(s, id), k = lines(s, c).filter(x => s.f[x] === 1).length; return `this gem bursts with its whole row and column${k ? ` and opens ${k === 1 ? 'a seal' : k + ' seals'}` : ''}`; },

  auto(s) {
    if (over(s) || s.ph) return null; const w = best(s); if (!w) return null; const [p, q] = w, C = side(s), d = q - p === 1 ? 'right' : 'down'; return { type: 'swipe', dir: d, slot: 'g' + s.i[p], to: 'g' + s.i[q], x: OX + (p % s.n + .5) * C, y: OY + ((p / s.n | 0) + .5) * C };
  },
  sign(g, ink, gap) { const P = square(400, 150).map(([x, y]) => [500 + x, 500 + y]), I = square(215, 80).map(([x, y]) => [500 + x, 500 + y]); g.fillStyle = ink; edge(g, P); g.fill(); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; line(g, [I[i], I[j]], 34, gap); line(g, [P[i], I[i]], 34, gap, 'butt'); } },
};
/** The swaps that come with a rescue. */
const back = (n, k) => Math.round(need(n, k));
/** A hand that overlooks some swaps and forgets the seals now and then (for tools that measure). */
export function hands(s, rng, sees, forgets) { const n = s.n, all = swaps(s.b, n), S = all.filter(() => rng.f() < sees), blind = rng.f() < forgets; let top = null, high = -1; for (const [p, q] of S.length ? S : all) { const o = foresee(s.b, s.f, n, p, q), w = (blind ? 0 : o.open) * 10 + o.gold * 4 + rng.f(); if (w > high) { high = w; top = [p, q]; } } const [p, q] = top; return { type: 'swipe', dir: q - p === 1 ? 'right' : 'down', slot: 'g' + s.i[p] }; }
