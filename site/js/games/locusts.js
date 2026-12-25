// Locusts. A swarm over the barley, and one slinger under it.
// Time goes in steps of four milliseconds and what is left over is kept, so a slow screen and a fast one see the same swarm.
import { M, clamp, lerp, ss, tray, tile, disc, ring, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

const DT = 4, N = 8;      // one step of time; ears of barley
const SIDE = 52, FIELD = 772, STAND = 812, HAND = 758, EAT = 850, ROOT = 962;      // the frame; where the swarm may not come; where the slinger stands, and the bullet leaves the sling; where a locust eats, and where the barley grows
const SHOT = 1.05, FAST = 3.4, KEYS = .95, NEAR = 84, FAR = 916;      // units a millisecond: a bullet, the slinger after a finger and after a key; how far the slinger may go
const SHIVER = 720, BITE = 300, HOME = 1700, LAST = 1500;      // milliseconds: before it leaves, at the ear, and back again; how long what has fallen is still to be seen
const FORM = { 4: [106, 144, 126], 5: [98, 128, 116], 6: [88, 116, 104] };      // by how many stand in a row: how large each is, and how far it is to the next, across and down
const size = s => FORM[s.n][0], left = s => { let n = 0; for (const w of s.w) if (w) n++; return n; }, over = s => !left(s) || !!s.sat || !s.ears.some(e => e);
const earX = e => 500 + (e - (N - 1) / 2) * 109;
/** What a blow leaves: 1 ordinary; 2 in bronze, 3 when the bronze has gone; 4, 5 and 6 a queen, who takes three. */
const LESS = [0, 0, 3, 0, 5, 6, 0];
/** Luck that lies in the state itself: the same swarm does the same thing every time. */
function luck(s) { s.r = (s.r + 0x6d2b79f5) | 0; let t = Math.imul(s.r ^ (s.r >>> 15), s.r | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/* ---------- where everybody is ---------- */
const home = (s, i) => { const [, w, h] = FORM[s.n]; return [s.x + (i % s.n) * w, s.y + (i / s.n | 0) * h]; };
const bend = (a, b, c, d, u) => { const w = 1 - u; return w * w * w * a + 3 * w * w * u * b + 3 * w * u * u * c + u * u * u * d; }, keep = x => clamp(x, 96, 904);
/** One that has left the swarm: p 0 it shivers, 1 it comes down, 2 it eats, 3 it flies back. x, y: where that began. k: to which side it swings out. */
function flight(s, f, t = f.t) {
  if (f.p === 0) return home(s, f.i); const X = earX(f.e); if (f.p === 2) return [X, EAT];
  if (f.p === 1) { const u = clamp(t / s.dv), q = u * (.62 + .38 * u); return [bend(f.x, keep(f.x + f.k * 270), keep(X - f.k * 240), X, q), bend(f.y, f.y - 10, 610, EAT, q)]; }
  const u = clamp(t / HOME), q = u * (1.35 - .35 * u), [hx, hy] = home(s, f.i); return [bend(f.x, keep(f.x + f.k * 230), hx, hx, q), bend(f.y, 720, hy + 200, hy, q)];
}
const flier = (s, i) => s.fly.find(f => f.i === i), spot = (s, i) => { const f = flier(s, i); return f ? flight(s, f) : home(s, i); };
/** This one and all that stand beside it, corners too. */
const beside = (s, i) => { const c = i % s.n, r = i / s.n | 0, out = [i]; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) { const j = y * s.n + x; if (j !== i && x >= 0 && y >= 0 && x < s.n && y < s.m && s.w[j]) out.push(j); } return out; };

/* ---------- the swarm moves ---------- */
/** The fewer there are, the quicker they fly. */
const pace = s => { const q = 1 - left(s) / s.all; return s.v * (1 + 3.4 * q * q + 1.1 * q); };
function leave(s, see) {      // one of them has seen an ear
  const ears = s.ears.map((e, i) => (e === 1 && !s.fly.some(f => f.e === i) ? i : -1)).filter(i => i >= 0), who = []; if (!ears.length) return;
  for (let c = 0; c < s.n; c++) for (let r = s.m - 1; r >= 0; r--) { const i = r * s.n + c; if (!s.w[i]) continue; if (s.w[i] < 4 && !flier(s, i)) who.push(i); break; }      // the lowest of a row, and never the queen
  if (!who.length) return; const i = who[luck(s) * who.length | 0], [x] = home(s, i); let e = ears[luck(s) * ears.length | 0]; s.fly.push({ i, e, p: 0, t: 0, k: x < 330 ? 1 : x > 670 ? -1 : luck(s) < .5 ? -1 : 1, x: 0, y: 0 }); see?.shiver(s, i);
}
function blow(s, i, x, y, see) {
  const k = s.w[i], f = flier(s, i), [lx, ly] = spot(s, i); s.w[i] = LESS[k]; if (!s.w[i] && f) { if (f.p === 3 && f.got) { s.ears[f.e] = 1; see?.back(s, f.e, lx, ly); } s.fly.splice(s.fly.indexOf(f), 1); }
  see?.hit(s, i, k, lx, ly, x, y);
}
/** Does the way from a to b pass through a box round the middle? */
function through(ax, ay, bx, by, w, h) {
  let t0 = 0, t1 = 1; for (const [p, d, r] of [[ax, bx - ax, w], [ay, by - ay, h]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > r) return false; continue; } let a = (-r - p) / d, b = (r - p) / d; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; }
  return true;
}
/** One step. see: whoever wants to know what happened. slings: is the sling turning? */
function one(s, see, slings) {
  // the slinger
  s.p += clamp(s.to - s.p, -s.q * DT, s.q * DT); s.load = Math.max(0, s.load - DT);
  if ((slings || s.one && Math.abs(s.to - s.p) < 8) && !s.load) { s.shots.push([Math.round(s.p * 10) / 10, HAND]); s.load = s.rate; s.one = 0; s.c++; see?.sling(s); }
  // the swarm, as wide as those who are still in it
  const S = size(s), W = FORM[s.n][1], x0 = s.x, y0 = s.y; let a = 9, b = -1, low = -1; for (let i = 0; i < s.w.length; i++) if (s.w[i]) { const c = i % s.n; if (c < a) a = c; if (c > b) b = c; low = i / s.n | 0; }
  if (b < 0) return; s.x += s.d * pace(s) * DT; const l = s.x + a * W - S / 2 - 12, r = s.x + b * W + S / 2 + 12;
  if (l < SIDE && s.d < 0 || r > 1000 - SIDE && s.d > 0) { s.d = -s.d; s.sink += s.step; see?.turn(s); } if (s.sink > 0) { const q = Math.min(s.sink, .11 * DT); s.sink -= q; s.y += q; }
  if (s.y + low * FORM[s.n][2] + S / 2 >= FIELD) { s.sat = 1; for (let i = s.w.length; i--;) if (s.w[i] && !flier(s, i)) { s.last = i; break; } see?.sat(s); return; }
  // those who leave it
  if ((s.next -= DT) <= 0) { s.next = s.wait * (.7 + .6 * luck(s)) * (left(s) < 5 ? .6 : 1); if (s.fly.length < s.most) leave(s, see); }
  if (s.call && s.w.some(w => w > 3) && (s.call -= DT) <= 0) { s.call = 6800; see?.call(s); leave(s, see); leave(s, see); }
  const was = s.shots.length ? s.fly.map(f => [f.i, ...flight(s, f)]) : [];
  for (const f of s.fly.slice()) {
    f.t += DT; if (f.p === 0) { if (f.t >= SHIVER) { [f.x, f.y] = home(s, f.i); f.p = 1; f.t = 0; see?.dive(s, f.i); } }
    else if (f.p === 1) {
      const [x, y] = flight(s, f); if (f.t >= s.dv) { f.p = 2; f.t = 0; }
      else if (y > 660 && Math.hypot(x - s.p, (y - STAND + 20) * .8) < S * .42 + 40) { const k = f.i; blow(s, k, x, y + 40, see); if (s.w[k]) { f.x = x; f.y = y; f.p = 3; f.t = 0; } }      // it has flown into the turning sling
    } else if (f.p === 2) { if (f.t >= BITE) { if (s.ears[f.e] === 1) { s.ears[f.e] = 2; f.got = 1; see?.eat(s, f.e); } f.x = earX(f.e); f.y = EAT; f.p = 3; f.t = 0; } }
    else if (f.t >= HOME) { s.fly.splice(s.fly.indexOf(f), 1); if (f.got) { s.ears[f.e] = 0; s.last = f.i; } }
  }
  // the bullets: each goes its way in the eyes of each locust, which moves too
  for (let j = s.shots.length; j--;) {
    const q = s.shots[j], ny = q[1] - SHOT * DT; let hit = -1, best = -1e9;
    for (let i = 0; i < s.w.length; i++) if (s.w[i]) {
      const f = flier(s, i), w = f && was.find(w => w[0] === i), [x, y] = f ? flight(s, f) : home(s, i), px = w ? w[1] : x - s.x + x0, py = w ? w[2] : y - s.y + y0; if (Math.abs(x - q[0]) > 90 || y <= best) continue;
      if (through(q[0] - px, q[1] - py, q[0] - x, ny - y, S * .40 + 6, S * .46 + 8)) { hit = i; best = y; }
    }
    q[1] = Math.round(ny * 10) / 10; if (hit >= 0) { s.shots.splice(j, 1); blow(s, hit, q[0], ny, see); } else if (ny < SIDE + 6) { s.shots.splice(j, 1); see?.miss(s, q[0]); }
  }
}
/** Where the slinger must stand, and whom that would hit: the swarm is allowed to fly on for a moment, on a copy, and every one of them is asked whether a bullet could be there in time. */
function aims(s, only = -1) {
  const c = { ...s, w: s.w.slice(), ears: s.ears.slice(), fly: s.fly.map(f => ({ ...f })), shots: [], one: 0 }, got = new Map(), S = size(s);
  for (let t = 0; t < 1500 && !c.sat; t += DT) { one(c, null, false); if (t % 16) continue; for (let i = 0; i < c.w.length; i++) if (c.w[i] && !got.has(i) && (only < 0 || i === only)) { const [x, y] = spot(c, i), up = (HAND - y) / SHOT, X = clamp(x, NEAR, FAR); if (y < 700 && Math.abs(X - x) < S * .4 && t - up >= Math.max(s.load, Math.abs(X - s.p) / FAST)) got.set(i, { i, x: X, y, t }); } }
  return got;
}
function rest(s) { s.go = 0; s.one = 0; s.t = 0; s.shots = []; s.to = s.p; }

/* ---------- looks ---------- */
const BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), BRASS = mix(M.gold, M.shell, .42), CLAY = mix(M.jasper, M.shell, .42), SKIN = mix(M.jasper, M.shell, .28), STRAW = mix(mix(M.gold, M.shell, .6), M.bitumen, .20), STALK = mix(M.gold, M.bitumen, .3), HAIR = mix(M.bitumen, M.lapis, .12), WING = mix(M.shell, M.gold, .22), AIR = mix(mix(M.slate, M.lapis, .12), M.bitumen, .34), SOIL = mix(M.jasper, M.bitumen, .42);      // the evening over the field, and its earth
const ROWS = [[M.malachite, M.turquoise, M.malachite, M.jasper], [M.turquoise, M.malachite, M.jasper, M.malachite], [M.malachite, M.jasper, M.turquoise, M.malachite]], QUEEN = M.carnelian;
const hue = (s, i) => (s.w[i] > 3 ? QUEEN : ROWS[s.k][i / s.n | 0]), WREATH = 214;      // the board that is left when they have gone, in a ring of barley
/** How a locust stands about its place: the breath that runs through the rows, the start when one beside it is hit, and the shiver of one that is about to leave. */
function sway(s, v, i, x, y, now) {
  if (v.calm) return [0, 0, 0]; const c = i % s.n, r = i / s.n | 0, b = (v.bt || 0) / 1000; let dx = 2.5 * Math.sin(b * 2.1 + r * 1.3), dy = 5 * Math.sin(b * 3.4 - c * .75 - r * .5), z = Math.sin(b * 3.4 - c * .75 - r * .5 + 1);
  for (const p of v.push || []) { const t = now - p.t0; if (!(t >= 0 && t < 700)) continue; const d = Math.hypot(x - p.x, y - p.y) || 1, q = p.k * Math.max(0, 1 - d / 300) * Math.exp(-t / 170) * Math.sin(Math.min(1.57, t / 32) + Math.max(0, t - 50) / 75); dx += (x - p.x) / d * q; dy += (y - p.y) / d * q; z += q * .05; }
  const f = flier(s, i); if (f && f.p === 0) { const q = 4.5 * ss(0, 250, f.t); dx += q * Math.sin(f.t / 9); dy += q * .6 * Math.cos(f.t / 7) - 14 * ss(300, SHIVER, f.t); z += 2 * ss(200, SHIVER, f.t); } return [dx, dy, z];
}
/** Which way it looks: down at the field, and in flight where it is going. */
function heading(s, f) {
  if (!f || f.p === 0 || f.p === 2) return 0; const T = f.p === 1 ? s.dv : HOME, t = clamp(f.t, 30, T - 30), a = flight(s, f, t - 25), b = flight(s, f, t + 25), h = Math.atan2(-(b[0] - a[0]), b[1] - a[1]), u = f.t / T; return f.p === 1 ? h * ss(0, .12, u) * ss(1, .9, u) : h * ss(0, .16, u) * ss(1, .8, u);
}
/** What the page hears and sees. */
const witness = ctx => {
  const v = ctx.v, now = ctx.now, start = (x, y, k) => { (v.push = (v.push || []).filter(p => now - p.t0 < 700)).push({ t0: now, x, y, k }); }, note = () => { v.tune = Math.min(13, (v.tune ?? -1) + 1); ctx.sound('string', { k: v.tune }); };
  return {
    sling() { v.slung = now; ctx.sound('tick'); }, turn() {}, shiver(s, i) { ctx.sound('turn'); }, dive(s, i) { ctx.sound('slide'); }, call(s) { v.called = now; ctx.sound('string', { k: 0 }); }, miss() { v.tune = -1; },
    eat(s, e) { v.eaten = { t0: now, e }; ctx.sound('no'); }, back(s, e, x, y) { v.given = { t0: now, e, x, y }; ctx.sound('place'); }, sat() { v.hit = now; ctx.sound('no'); },
    hit(s, i, k, x, y, bx, by) { v.hit = now; note(); start(x, y, s.w[i] ? 9 : 22); if (s.w[i]) chips(v, now, bx, by, k > 3 ? QUEEN : BRONZE, 7, i); else fell(v, now, s, i, k, x, y, (x - bx) / 60); },
  };
};
const rand = (i, q) => (Math.sin(i * 12.9898 + q * 78.233) * 43758.5453 % 1 + 1) % 1;
function chips(v, now, x, y, c, n, i) { const L = v.bits ||= []; if (L.length > 90) L.splice(0, 40); for (let k = 0; k < n; k++) { const h = q => rand(i * 7.1 + now % 977 + k * 3.7, q), a = h(1) * 6.283, f = .05 + .17 * h(2); L.push({ t0: now, x, y, dx: Math.cos(a) * f, dy: Math.sin(a) * f, up: .10 + .28 * h(3), a: h(4) * 6, w: (h(5) - .5) * .02, s: 9 + 17 * h(6), c: k % 3 ? c : mix(c, M.shell, .4) }); } }
/** A locust that is hit falls: its body goes down turning, two wings come after it slowly, like seeds of a maple. */
function fell(v, now, s, i, k, x, y, spin) { const L = (v.down = (v.down || []).filter(d => now - d.t0 < LAST)), c = k > 3 ? QUEEN : ROWS[s.k][i / s.n | 0]; if (L.length > 12) L.shift(); L.push({ t0: now, x, y, c, w: spin || .4, s: size(s), i, q: k > 3 }); chips(v, now, x, y, c, k > 3 ? 14 : 8, i); }
const bits = (v, now) => (v.bits || []).filter(b => now - b.t0 >= 0 && now - b.t0 < 900);
function flown(b, now) { const t = now - b.t0, G = .0021, T = 2 * b.up / G, u = t < T ? t : t - T, up = t < T ? b.up : b.up * .3, slow = t < T ? t : T + (t - T) * .3; return { x: b.x + b.dx * slow, y: b.y + b.dy * slow, z: Math.max(0, up * u - G * u * u / 2), a: b.a + b.w * slow, s: b.s * (1 - ss(500, 900, t)) }; }
/** Who flies over the barley: it bows away from them. */
function wind(s, e, v, now) { const x = earX(e); let q = 0; if (!v.calm) { for (const f of s.fly) if (f.p) { const [X, Y] = flight(s, f), d = Math.hypot(X - x, (Y - 880) * .8); q += (x === X ? 1 : Math.sign(x - X)) * .55 * Math.exp(-d * d / 26000); } const w = clamp((s.p - x) / 60, -1, 1); if (s.go) q += .10 * Math.sin((v.bt || 0) / 520 + e * .8) - .10 * w * Math.exp(-(((s.p - x) / 120) ** 2)); } return clamp(q, -.7, .7); }

/* ---------- drawn flat ---------- */
function ear2(g, x, y, h, a, on, c = STRAW) {
  g.save(); g.translate(x, y); g.rotate(a); if (!on) { line(g, [[0, 0], [2, -h * .26]], 9, STALK); g.restore(); return; }
  line(g, [[0, 0], [0, -h * .5]], 9, STALK); if (fine(g, h, 26)) for (let k = -2; k <= 2; k++) line(g, [[k * 5, -h * .72], [k * 15, -h * 1.22 + Math.abs(k) * 7]], 3.5, mix(c, M.shell, .35));
  if (fine(g, h, 16)) for (let k = 0; k < 5; k++) for (const q of [-1, 1]) { g.fillStyle = k % 2 ? c : mix(c, M.shell, .25); g.beginPath(); g.ellipse(q * (11 - k * 1.1), -h * (.44 + k * .125), 8.5, 14, q * .5, 0, 7); g.fill(); } else poly(g, [[-18, -h * .45], [0, -h * 1.1], [18, -h * .45], [0, -h * .3]], c);
  g.restore();
}
/** What is round the board on its back: legs, tail, wings, head. In units of the cell. */
function limbs2(g, k, v, now) {
  const far = !fine(g, 1000, 30), c = k.h === 2 ? BRONZE : mix(k.tint, M.bitumen, .45), beat = v.calm ? .8 : .78 + .2 * Math.sin(now / 24 + k.i * 2.4);
  if (!far) for (const q of [-1, 1]) line(g, [[500 + q * 330, 640], [500 + q * 600, 1130], [500 + q * 420, 1370]].map(([x, y]) => [x, 1000 - y + 40]), 60, c);      // the great hind legs, folded
  g.fillStyle = c; g.beginPath(); g.ellipse(500, 20, 190, 250, 0, 0, 7); g.fill();
  for (const q of [-1, 1]) { fade(g, far ? .7 : .5, () => { g.fillStyle = WING; g.beginPath(); g.ellipse(500 + q * 560 * beat, 330, 430 * beat, 250, q * -.42, 0, 7); g.fill(); }); if (!far) { fade(g, .85, () => { g.fillStyle = mix(WING, BRONZE, .35); g.beginPath(); g.ellipse(500 + q * 600 * beat, 560, 470 * beat, 105, q * -.16, 0, 7); g.fill(); }); } }
  g.fillStyle = c; g.beginPath(); g.ellipse(500, 1010, 250, 190, 0, 0, 7); g.fill(); for (const q of [-1, 1]) { disc(g, 500 + q * 190, 1040, 92, k.h > 3 ? M.gold : M.carnelian); if (!far) line(g, [[500 + q * 90, 1150], [500 + q * 170, 1290], [500 + q * 330, 1370]], 30, c); }
}

export default {
  id: 'locusts', name: 'Locusts', age: 'Clay sling bullets: Hamoukar, about 3500 BC',
  rule: 'Hold a finger down and the slinger runs under it, slinging; or use the arrows and space. Bring down the swarm before it lands, or eats the last ear of barley.',
  boonRule: 'Win inside a locust and it falls, and all that fly beside it fall with it.',
  keys: ['left', 'right', 'up', 'space', 'enter'], press: true, drag: true, noTween: true, cap: .8,

  init(rng, { hard }) {
    const n = hard < .12 ? 4 : hard < .28 ? 5 : 6, m = hard < .12 ? 3 : 4, w = Array(n * m).fill(1), queen = hard >= .72 && n === 6;
    for (let c = 0; c < n / 2; c++) for (let r = 0; r < m; r++) if (hard >= .12 && rng.f() < (r === 0 ? .1 + hard : r === 1 ? hard * .6 : r === 2 ? hard - .7 : 0)) w[r * n + c] = w[r * n + n - 1 - c] = 2;      // the hard ones fly behind, and both halves are alike
    if (hard >= .12 && !w.includes(2)) w[0] = w[n - 1] = 2; if (queen) w[2 + rng.int(2)] = 4; const [S, W] = FORM[n];
    const s = { n, m, k: rng.int(ROWS.length), w, all: 0, ears: Array(N).fill(1), x: Math.round(500 - (n - 1) * W / 2 + rng.range(-40, 40)), y: SIDE + 14 + S / 2, d: rng.chance(.5) ? 1 : -1, sink: 0, v: Math.round(lerp(44, 92, hard)) / 1000, step: Math.round(lerp(15, 27, hard)),
      next: Math.round(lerp(3200, 1000, hard)), wait: Math.round(lerp(4200, 900, Math.sqrt(hard))), dv: Math.round(lerp(3200, 1450, Math.sqrt(hard))), most: hard < .12 ? 1 : hard < .28 ? 2 : hard < .6 ? 3 : 4, call: queen ? 5200 : 0, fly: [], shots: [], rate: Math.round(lerp(430, 610, Math.sqrt(hard))), load: 0, one: 0, c: 0, p: 500, to: 500, q: FAST, t: 0, go: 0, last: 0, r: rng.int(1e9) };
    s.all = left(s); s.next -= s.next % DT; return s;
  },
  near(rng, o) { const s = this.init(rng, o), i = rng.pick(s.w.map((w, i) => i).filter(i => s.w[i] && beside(s, i).length > 5)), all = beside(s, i); s.w = s.w.map((w, j) => (all.includes(j) ? w : 0)); s.y += 60; return { s, home: 'l' + i }; },

  live: (s, v, now) => (s.go && !over(s) && now - (v.tk ?? -1e9) < 90) || now - (v.hit ?? -1e9) < LAST + 60 || now - (v.given?.t0 ?? -1e9) < 700 || now - (v.eaten?.t0 ?? -1e9) < 700,
  slots(s, pal, v = {}, now = 0) {
    const S = size(s), out = [], air = []; if (!left(s)) return [{ id: 'sheaf', x: 500 - WREATH / 2, y: 400 - WREATH / 2, s: WREATH, tint: M.gold, label: 'a board in the barley', wreath: 1 }];
    for (let i = 0; i < s.w.length; i++) if (s.w[i]) {
      const f = flier(s, i), up = f && f.p > 0, [x, y] = up ? flight(s, f) : home(s, i), [dx, dy, z] = up ? [0, 0, 2] : sway(s, v, i, x, y, now), a = heading(s, f), h = s.w[i], X = x + dx, Y = y + dy, k = { id: 'l' + i, tint: hue(s, i), enter: 'none', label: h === 1 ? 'a locust' : h === 2 ? 'a locust in bronze' : h === 3 ? 'a locust that has lost its bronze' : 'the queen of the locusts', i, h, z, up, f: f ? f.p + 1 : 0, got: f?.got };
      if (up) { const c = Math.cos(a) * S / 1000, q = Math.sin(a) * S / 1000; k.m = [c, q, -q, c, X - 500 * (c - q), Y - 500 * (q + c)]; } else { k.x = clamp(X - S / 2, 0, 1000 - S); k.y = clamp(Y - S / 2, 0, 1000 - S); k.s = S; } (up ? air : out).push(k);
    }
    return [...out, ...air];
  },
  relief: { inset: .70, few: true },
  /** They hover, tipped a little towards you. One that comes down rises first. */
  slot3(THREE, k, m, s, v) { if (k.wreath) return place(THREE, m, .012 + raised(v, k.id) * k.s / 1000); const S = size(s); return place(THREE, m, .040 + .007 * k.z + (k.up ? .03 : 0) + raised(v, k.id) * S / 1000, 1, k.up ? .12 : .20 + .03 * k.z); },

  base(g, s, pal, v, now) {
    if (g.carve) return this.base3(g, s, pal, v, now);
    tray(g, pal); const air = AIR, soil = SOIL; g.fillStyle = air; rr(g, 40, 40, 920, 920, 10); g.fill(); g.fillStyle = soil; g.fillRect(40, 872, 920, 88);
    if (fine(g, 30, 5)) for (let i = 0; i < 4; i++) line(g, [[44, 888 + i * 20], [956, 888 + i * 20]], 4, mix(soil, M.jasper, .22));
    for (let e = 0; e < N; e++) ear2(g, earX(e), ROOT - 8, 104, wind(s, e, v, now), s.ears[e] === 1);
  },
  base3(g, s, pal, v, now) {
    const air = AIR, soil = SOIL; g.fillStyle = air; g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 50', { z: 0, color: pal.bg, rim: pal.tint });
    g.solid('locusts field', { x: 500, y: 913, s: 906, z: -10, color: soil }); if (!left(s)) return;
    for (let e = 0; e < N; e++) if (s.ears[e] === 1) { const b = wind(s, e, v, now), t = v.given && v.given.e === e ? (now - v.given.t0) / 600 : 1; if (t < 1) continue; g.solid('locusts ear', { x: earX(e), y: ROOT, s: 118, z: 6, turn: -b, tilt: -.05 - .25 * Math.abs(b), color: STRAW, rim: STALK }); } else g.solid('locusts stubble', { x: earX(e), y: ROOT, s: 118, z: 6, turn: rand(e, 3) - .5, color: STALK, rim: STALK });
  },
  cell(g, s, k, pal, v = {}, now = 0) {
    if (k.wreath) {
      const n = Math.max(3, s.ears.filter(e => e).length); if (g.carve) { g.solid('locusts seat', { z: 0, color: M.gold, rim: STALK }); g.top = 60; g.brim = 80; } else tile(g, 0, 0, 1000, 1000, k.tint, 1, 70);
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = 500 + Math.sin(a) * 800, y = 500 - Math.cos(a) * 800; if (g.carve) g.solid('locusts ear', { x: 500 + Math.sin(a - .42) * 830, y: 500 - Math.cos(a - .42) * 830, s: 640, z: 20, turn: -(a + 1.35), color: STRAW, rim: STALK }); else { g.save(); g.translate(500 + Math.sin(a - .42) * 830, 500 - Math.cos(a - .42) * 830); g.scale(5.4, 5.4); ear2(g, 0, 0, 104, a + 1.35, true); g.restore(); } } return;
    }
    if (g.carve) { g.solid('locusts tablet', { z: 0, color: k.tint, rim: k.h === 2 ? BRASS : BRONZE }); g.top = 335; g.brim = 372; return; }
    g.save(); limbs2(g, k, v, now); g.restore(); tile(g, 0, 0, 1000, 1000, k.tint, k.i, 150);
  },
  face(g, s, k, pal, v = {}, now = 0) {
    if (k.wreath) { if (!g.carve) { g.strokeStyle = M.gold; g.lineWidth = 90; g.strokeRect(45, 45, 910, 910); } return; }
    if (g.carve) {
      const body = k.h > 3 ? mix(QUEEN, M.bitumen, .35) : k.h === 2 ? BRONZE : mix(k.tint, M.bitumen, .30), stir = v.calm ? .99 : k.f === 1 ? .75 : k.f > 1 ? .55 : s.go ? .25 : .08;
      g.solid('locusts body', { z: 0, color: body, rim: BRONZE }); g.solid('locusts wings', { z: 0, color: WING, glow: k.i + 1 + stir }); if (k.h === 2) g.solid('locusts armour', { z: 0, color: BRASS, rim: BRONZE }); if (k.h > 3) g.solid('locusts crown', { z: 0, color: BRASS, rim: M.lapis });
      if (k.got) g.solid('locusts ear', { x: 500, y: 1180, s: 1100, z: 120, turn: 1.4, tilt: .1, color: STRAW, rim: STALK }); g.top = 470; return;
    }
    const c = k.tint, hard = k.h === 2 || k.h > 3; fade(g, .42, () => { g.fillStyle = c; g.fillRect(130, 130, 740, 740); }); g.fillStyle = mix(c, M.bitumen, .22); g.beginPath(); g.roundRect(0, 0, 1000, 1000, 150); g.roundRect(150, 150, 700, 700, 40); g.fill('evenodd');
    if (hard) { g.strokeStyle = BRASS; g.lineWidth = 70; g.beginPath(); g.roundRect(70, 70, 860, 860, 110); g.stroke(); if (fine(g, 1000, 20)) for (const [x, y] of [[90, 90], [910, 90], [90, 910], [910, 910]]) disc(g, x, y, 80, k.h > 3 ? M.lapis : M.shell); }
    if (k.h === 3 && fine(g, 1000, 20)) line(g, [[80, 60], [200, 160], [120, 300]], 30, BRASS);
    if (k.got) { g.save(); g.translate(180, 1230); g.scale(6, 6); ear2(g, 0, 0, 104, 1.5, true); g.restore(); }
  },
  over(g, s, pal, v, now) {
    if (!left(s) && !v.down?.length) return; const quiet = v.calm;
    for (const d of v.down || []) {
      const t = now - d.t0; if (t < 0 || t >= LAST) continue; const u = Math.min(1, t / 620), y = d.y + 150 * u * u, a = d.w * t / 170, z = 60 * (1 - u * u), q = 1 - ss(LAST * .55, LAST, t);
      if (g.carve) { g.solid('locusts husk', { x: d.x + d.w * 40 * u, y, s: d.s * lerp(1, .8, u) * (t < 620 ? 1 : q), z, turn: -a, tilt: t < 620 ? a * 1.4 : .2, color: d.c, rim: BRONZE }); for (const e of [-1, 1]) { const w = t / LAST, X = d.x + e * (34 + 60 * w) + 26 * Math.sin(t / 170 + e), Y = d.y - 16 + 190 * w * w + 60 * w; g.solid('locusts loose wing', { x: X, y: Y, s: d.s * (1 - ss(.75, 1, w)), z: 95 * (1 - w) + 8, turn: e * t / 150 + d.i, tilt: .6 * Math.sin(t / 130 + e), color: WING, glow: .5 }); } }
      else fade(g, q, () => { g.save(); g.translate(d.x + d.w * 40 * u, y); g.rotate(a); g.fillStyle = d.c; g.beginPath(); g.ellipse(0, 0, d.s * .3, d.s * .5, 0, 0, 7); g.fill(); g.restore(); if (fine(g, d.s, 14)) for (const e of [-1, 1]) { const w = t / LAST; g.save(); g.translate(d.x + e * (34 + 60 * w) + 26 * Math.sin(t / 170 + e), d.y - 16 + 190 * w * w + 60 * w); g.rotate(-e * t / 150); g.fillStyle = WING; g.beginPath(); g.ellipse(0, 0, d.s * .42, d.s * .12, 0, 0, 7); g.fill(); g.restore(); } });
    }
    for (const b of bits(v, now)) { const p = flown(b, now); if (g.carve) g.solid('bricks shard', { x: p.x, y: p.y, s: p.s * 1.3, z: p.z * 1.4 + 30, color: b.c, turn: p.a, tilt: b.a + p.a * 1.7 }); else { const q = p.s * .6; poly(g, [0, 1, 2].map(i => [p.x + Math.cos(p.a + i * 2.1) * q, p.y - p.z * .3 + Math.sin(p.a + i * 2.1) * q]), b.c); } }
    if (!left(s)) return;
    if (v.given && now - v.given.t0 < 600 && now >= v.given.t0) { const u = (now - v.given.t0) / 600, { e, x, y } = v.given, X = lerp(x, earX(e), ss(0, 1, u)), Y = lerp(y + 40, ROOT, u * u); if (g.carve) g.solid('locusts ear', { x: X, y: Y, s: 118, z: 6 + 70 * (1 - u), turn: (1 - u) * 5, color: STRAW, rim: STALK }); else ear2(g, X, Y, 104, (1 - u) * -5, true); }
    if (v.called !== undefined && now - v.called < 900 && now >= v.called && !quiet) { const i = s.w.findIndex(w => w > 3); if (i >= 0) { const [x, y] = home(s, i), u = (now - v.called) / 900; for (const d of [0, .3]) if (u > d) { const w = (u - d) / .7, r = Math.min(50 + 190 * w, x - 42, 958 - x); if (g.carve) { g.at(4, 3); g.glow = 1.6 * (1 - w); } fade(g, 1 - w, () => ring(g, x, y, r, 5, mix(M.gold, M.carnelian, .4))); if (g.carve) { g.glow = 0; g.at(); } } } }
    for (const [x, y] of s.shots) if (g.carve) { g.solid('locusts bullet', { x, y, s: 34, z: 62, turn: y * .05, color: CLAY }); if (!quiet) g.solid('locusts streak', { x, y: y + 16, s: 120, z: 60, color: M.shell, glow: .8 }); } else { if (fine(g, 20, 4) && !quiet) fade(g, .3, () => line(g, [[x, y + 12], [x, y + 54]], 12, M.shell)); g.fillStyle = CLAY; g.beginPath(); g.ellipse(x, y, 11, 17, 0, 0, 7); g.fill(); }
    if (!s.go && !over(s) && g.px > .3) for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { const X = s.p + q * (74 + i * 26); if (g.carve) { g.at(14, 5); g.glow = .9 - i * .25; disc(g, X, STAND + 16, 6 - i, M.gold); g.glow = 0; g.at(); } else disc(g, X, STAND + 16, 7 - i * 1.4, mix(M.gold, pal.bg, i * .22)); }      // it waits: it can be led to both sides
    this.slinger(g, s, pal, v, now);
  },
  slinger(g, s, pal, v, now) {
    const x = s.p, y = STAND, lean = v.calm ? 0 : clamp((s.to - s.p) / 220, -.25, .25), t = now - (v.slung ?? -1e9), a = v.calm ? .6 : (v.bt || 0) / 62, cast = t >= 0 && t < 130 ? 1 - t / 130 : 0, r = 40;
    if (g.carve) {
      g.solid('locusts slinger', { x, y: y + 18, s: 128, z: 0, turn: -lean * .8, tilt: -.05, color: SKIN, rim: M.shell }); const X = x + 13, Y = y - 16, ex = X + Math.cos(a) * r, ey = Y + Math.sin(a) * r * .9;
      g.solid('locusts cord', { x: X, y: Y, s: r * 2 * (1 + .25 * cast), z: 112, turn: -a, tilt: 0, color: mix(M.shell, M.jasper, .35), rim: CLAY }); return;
    }
    g.save(); g.translate(x, y); g.rotate(lean * .6); poly(g, [[-17, -8], [17, -8], [27, 40], [-27, 40]], M.shell); if (fine(g, 40, 14)) for (const h of [6, 20, 33]) line(g, [[-20 - h * .15, h], [20 + h * .15, h]], 3, mix(M.shell, M.jasper, .4)); poly(g, [[-18, -34], [18, -34], [13, -6], [-13, -6]], SKIN); disc(g, 0, -46, 15, SKIN); disc(g, 0, -51, 14, HAIR); line(g, [[15, -30], [26, -48], [14, -66]], 9, SKIN); line(g, [[-15, -30], [-26, -14]], 9, SKIN); g.restore();
    if (fine(g, 40, 10)) { ring(g, x + 13, y - 66, r * .8, 2.5, mix(M.shell, pal.bg, .5)); line(g, [[x + 13, y - 66], [x + 13 + Math.cos(a) * r * .8, y - 66 + Math.sin(a) * r * .8]], 4, M.shell); } disc(g, x + 13 + Math.cos(a) * r * .8, y - 66 + Math.sin(a) * r * .8, 8, CLAY);
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, key = a.type === 'key' ? a.key : a.type === 'swipe' ? a.dir : '', stale = s.go && v.tk === undefined;      // stale: saved in the middle of it, and opened again
    const begin = () => { if (stale) rest(s); if (!s.go || stale) { s.go = 1; s.t = 0; v.bt ??= 0; ctx.sound('slide'); } v.tk = ctx.now; }, to = x => { s.to = Math.round(clamp(x, NEAR, FAR)); s.q = FAST; };
    if (a.step) return this.whole(s, a, ctx);
    if (a.type === 'press') { if ((!s.go || stale) && a.slot) return false; begin(); to(a.x); s.one = 1; return true; }      // while it waits, a finger on a locust is a finger like any other: held, it goes in there
    if (a.type === 'drag') { if (a.phase === 'end') { v.led = null; return false; } if (a.x == null) return false; v.led = a.x; if (a.phase === 'move' && s.go && !stale) return false; begin(); to(a.x); s.one = 1; return true; }
    if (key === 'left' || key === 'right') { begin(); s.q = KEYS * 1.6; s.to = Math.round(clamp(s.p + (key === 'left' ? -1 : 1) * (a.type === 'swipe' ? 150 : 34), NEAR, FAR)); return true; }
    if (key === 'space' || key === 'up' || key === 'enter') { if (s.one && s.go && !stale) return false; begin(); s.one = 1; return true; }
    if (a.type !== 'tap' || a.x == null) return false; const i = a.slot ? +a.slot.slice(1) : -1; begin(); const hit = i >= 0 && s.w[i] ? aims(s, i).get(i) : null; to(hit ? hit.x : a.x); s.one = 1; return true;      // a tap on a locust is a bullet for that one
  },
  /** One bullet at once, from the sling to where it goes: how it plays itself. */
  whole(s, a, ctx) {
    const see = witness(ctx); s.go = 1; s.shots = []; s.q = FAST; s.to = clamp(a.a ?? a.x ?? s.p, NEAR, FAR); let k = 0; while (!over(s) && k++ < 250 && (Math.abs(s.to - s.p) > 1 || s.load)) one(s, see, false);
    s.one = 1; k = 0; do one(s, see, false); while (!over(s) && s.shots.length && k++ < 300); rest(s); return true;
  },
  /** Two thumbs on the glass: the one that moved last has the say. */
  thumb(L, v) { if (!L?.length) return null; const was = v.at || {}, at = v.at = {}; let f = L.find(q => q.id === v.thumb) || L.at(-1); for (const q of L) { const w = was[q.id]; if (w !== undefined && Math.abs(q.x - w) < 3) at[q.id] = w; else { at[q.id] = q.x; f = q; } } v.thumb = f.id; return f; },
  tick(s, dt, ctx) {
    const v = ctx.v; if (over(s)) return false; if (!s.go) { if (v.tk === undefined || !ctx.hands?.fingers?.length) return false; s.go = 1; v.tk = ctx.now; }      // it slept, and the finger is still there
    if (!(Math.abs(ctx.now - (v.tk ?? -1e9)) <= 600)) { rest(s); v.tk = ctx.now; v.led = null; return true; }      // you have been away: it waits for you
    const h = ctx.hands, f = this.thumb(h?.fingers, v), k = h?.keys || {}, firm = t => (t ? lerp(.3, 1, ss(40, 260, ctx.now - t)) : 0), way = firm(k.right) - firm(k.left), x = f ? f.x : v.led, n = left(s) + s.c + s.ears.filter(e => e === 1).length * 1e4, d = clamp(dt, 0, 100);
    if (x != null) { s.to = clamp(x, NEAR, FAR); s.q = FAST; } else if (way) { s.q = KEYS * Math.abs(way); s.to = clamp(s.p + Math.sign(way) * 60, NEAR, FAR); v.keyed = 1; } else if (v.keyed) { s.to = s.p; v.keyed = 0; }
    const slings = x != null || !!(k.space || k.up || k.enter), see = witness(ctx); v.tk = ctx.now; v.bt = (v.bt || 0) + d; s.t += d; while (s.t >= DT) { s.t -= DT; one(s, see, slings); if (over(s)) { s.t = 0; s.shots = []; break; } }
    s.p = Math.round(s.p * 100) / 100; if (!left(s)) ctx.sound('clear'); return n !== left(s) + s.c + s.ears.filter(e => e === 1).length * 1e4 || over(s);
  },
  status: s => (!left(s) ? 'won' : over(s) ? 'lost' : null),

  boon(s, id, ctx) {
    const i = +id.slice(1); if (!s.w[i]) return 'It has fallen already.'; const all = beside(s, i), n = all.length - 1;
    for (const j of all) { const [x, y] = spot(s, j), k = s.w[j], f = flier(s, j); s.w[j] = 0; if (f) { if (f.got) s.ears[f.e] = 1; s.fly.splice(s.fly.indexOf(f), 1); } fell(ctx.v, ctx.now, s, j, k, x, y, rand(j, 5) - .5); } ctx.v.hit = ctx.now; rest(s);
    return !n ? 'The locust falls.' : `The locust falls, and ${n === 1 ? 'the one' : ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n]} beside it.`;
  },
  /** The one that ate the last ear, or that sits lowest in the field. */
  wound(s) { if (s.w[s.last]) return 'l' + s.last; let at = 0; s.w.forEach((w, i) => { if (w) at = i; }); return 'l' + at; },
  revive(s, id = this.wound(s), ctx) {
    const i = +id.slice(1), alone = left(s) === 1; if (!alone && s.w[i]) { const [x, y] = spot(s, i), k = s.w[i]; s.w[i] = 0; fell(ctx.v, ctx.now, s, i, k, x, y, .4); ctx.v.hit = ctx.now; }
    s.fly = []; s.sat = 0; s.sink = 0; s.y = SIDE + 14 + size(s) / 2; let n = s.ears.filter(e => e === 1).length; s.ears = s.ears.map(e => (e === 1 ? 1 : 0)); for (const e of [3, 5, 1, 7, 2, 4, 6, 0]) if (n < 5 && !s.ears[e]) { s.ears[e] = 1; n++; } s.next = s.wait; rest(s);
    return alone ? 'The barley stands again. One locust is left, and that one is yours.' : 'The locust falls, the swarm flies up again, and there is barley in the field.';
  },
  stake(s, id) { if (id === 'sheaf') return 'nothing more is asked of you here'; const n = beside(s, +id.slice(1)).length - 1; return n < 1 ? 'this locust falls' : n === 1 ? 'this locust falls, and the one beside it' : `this locust falls, and the ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n]} beside it`; },

  auto(s) {
    if (over(s)) return null; let best = null, top = -1e9; for (const h of aims(s).values()) { const f = flier(s, h.i), w = (f && (f.p === 1 || f.p === 3 && f.got) ? 900 : 0) + h.y * .5 - h.t * .25 + (s.w[h.i] > 3 ? 120 : 0); if (w > top) { top = w; best = h; } }
    if (!best) return { type: 'tap', step: 1, a: clamp(s.p, 200, 800), x: s.p, y: 700 }; const [x, y] = spot(s, best.i); return { type: 'tap', step: 1, slot: 'l' + best.i, a: Math.round(best.x), x, y };
  },
  sign(g, ink) {
    for (const q of [-1, 1]) { g.fillStyle = ink; g.beginPath(); g.ellipse(500 + q * 245, 430, 235, 82, q * -.30, 0, 7); g.fill(); g.beginPath(); g.ellipse(500 + q * 200, 285, 190, 92, q * -.72, 0, 7); g.fill(); line(g, [[500 + q * 60, 770], [500 + q * 110, 860], [500 + q * 210, 900]], 34, ink); line(g, [[500 + q * 90, 560], [500 + q * 290, 640], [500 + q * 250, 800]], 40, ink); }
    g.fillStyle = ink; g.beginPath(); g.ellipse(500, 440, 88, 340, 0, 0, 7); g.fill(); disc(g, 500, 740, 100, ink);
  },
};
