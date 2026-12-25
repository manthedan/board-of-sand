// Babel. A storey swings on the crane; let go, and it falls where it hangs. What sticks out over the one below breaks off, tips over the edge and goes to dust,
// and the next one is only as wide as what is left. Every storey is a hand's breadth narrower than the last, and that hand's breadth is how exact you have to be.
import { M, clamp, ss, tray, tile, disc, line, poly, mix, shade, fine, fade, rr } from '../lib.js';
import { place, raised } from '../stage/place.js';

/* ---------- the tower. Units, seconds ---------- */
const N = 10, BASE = 1, SIDE = 185, H = 74, GROUND = 916, HANG = 46, GATE = 54, SLICE = 30, BEAM = 60;      // storeys; how many stand already; where the terrace has two more gates; how high a storey is; how far over its place the next one hangs; a gate; the least that can stand; the crane
const FALL = 115, REST = 150, GROW = 28;      // how long it falls, ms; until the next one swings; how much three in a row give back
const top = i => GROUND - (i + 1) * H, tip = s => s.t[s.t.length - 1], over = s => !s.l || !!s.won, r1 = x => Math.round(x * 10) / 10;
const less = s => 2 * Math.min(s.b, 12);      // so much narrower is each storey than the one below
/** How wide storey i is in the drawing. */
const plan = (s, i) => (i < BASE ? s.P + 250 : s.P - (i - BASE) * less(s));
const reach = w => Math.min(330, 450 - w / 2), hx = s => (s.e ? tip(s)[0] : 500 + reach(s.w) * Math.sin(s.p)), pace = s => s.v * (1 + .07 * Math.max(0, s.t.length - BASE - 1)), idOf = s => 's' + s.t.length + (s.m ? 'x' + s.m : '');
/** Hang the next storey: at one side, about to swing; or still, right over its place. */
function hang(s, still = 0) { const i = s.t.length; s.w = r1(Math.max(44, Math.min(plan(s, i), tip(s)[1] - (i > BASE ? less(s) : 0)))); s.p = i & 1 ? Math.PI / 2 : -Math.PI / 2; s.e = still; }
/** Let go of it at x. What happened: { how: 'exact' | 'sits' | 'cut' | 'miss', x, w: where it hung, a, b: what broke off, from and to }. A storey that stands is [middle, width, where its gate is from the middle, name, was it exact]. */
function drop(s, x) {
  const [X, W] = tip(s), i = s.t.length, w = s.w, a = Math.max(x - w / 2, X - W / 2), b = Math.min(x + w / 2, X + W / 2), d = x - X, id = idOf(s), out = { x, w, i, id, n: 0 };
  if (Math.abs(d) <= s.b) {
    let q = w; out.how = 'exact'; out.n = ++s.c; if (s.c >= 3) { q = r1(Math.min(plan(s, i), w + GROW)); out.grew = q > w; if (q <= w && s.c % 3 === 0 && s.l < s.L) { s.l++; out.lamp = true; } } s.t.push([X, Math.max(q, w), 0, id, 1]);
  } else if (b - a < Math.min(SLICE, w * .6)) { out.how = 'miss'; s.c = 0; s.l--; s.m++; if (s.l > 0) hang(s); return out; }
  else { const nw = r1(b - a), nx = r1((a + b) / 2), g = Math.max(0, nw / 2 - gate(nw) / 2 - 5); out.how = nw < w - .1 ? 'cut' : 'sits'; s.c = 0; if (d > 0) { out.a = b; out.b = x + w / 2; } else { out.a = x - w / 2; out.b = a; } s.t.push([nx, nw, r1(clamp(x - nx, -g, g)), id, 0]); }
  if (s.t.length === N) s.won = 1; else hang(s); return out;
}
const gate = w => Math.min(GATE, w - 12);
/** Storey i sits square on the one below, as wide as it was drawn or as that one allows, and everything above it stands on it as it should. True if that changed anything. */
function mend(s, i) {
  let did = false; for (let j = i; j < s.t.length; j++) { const t = s.t[j], u = s.t[j - 1], w = r1(Math.max(t[1], Math.min(plan(s, j), !u ? 1e3 : j > i ? u[1] - (j > BASE ? less(s) : 0) : u[1]))), x = u ? u[0] : 500; if (Math.abs(w - t[1]) > .5 || Math.abs(x - t[0]) > .5) did = true; t[0] = x; t[1] = w; t[2] = 0; } if (did && !s.won) s.w = r1(Math.max(s.w, Math.min(plan(s, s.t.length), tip(s)[1] - less(s)))); return did;
}

/* ---------- looks ---------- */
const DEEP = mix(M.bitumen, M.jasper, .18), DARK = mix(M.bitumen, M.slate, .5), FIRE = mix(M.jasper, M.shell, .45), BRONZE = mix(mix(M.gold, M.jasper, .45), M.bitumen, .32), WOOD = mix(M.jasper, M.bitumen, .45);
const HUES = [mix(M.jasper, M.bitumen, .38), mix(M.jasper, M.bitumen, .24), mix(M.jasper, M.shell, .18), DARK, mix(M.jasper, M.gold, .22), mix(M.carnelian, M.bitumen, .16), mix(M.malachite, M.bitumen, .1), M.turquoise, M.lapis, M.shell];      // clay below, and then a colour for each of the seven wanderers of the sky
const deep = i => (i ? 58 : 84), sky = pal => mix(mix(pal.bg, M.carnelian, .16), M.slate, .34), LAMP = i => [76 + i * 54, i === 1 ? 136 : 118], LAST = 640;
const FOLK = [[62, 0], [98, 1], [150, 2], [842, 1], [884, 0], [938, 2]];
const parse = (s, id) => (id[1] === '0' ? 0 : s.t.findIndex(t => t[3] === id));
/** The tower gives a little when something lands on it, and the storeys under it a moment later. */
const jolt = (v, now, i) => { const j = v.jolt; if (!j || v.calm) return 0; const t = (now - j.t0) / 1000 - Math.max(0, j.i - i) * .022; return t < 0 || t > .4 ? 0 : j.k * Math.exp(-t * 11) * Math.sin(t * 34); };
/** Where each storey is to be seen now: [middle, upper edge]. */
function seen(s, v, now, i) { const t = s.t[i], f = v.fall; let x = t[0], y = top(i) + jolt(v, now, i); if (f && f.id === t[3] && now < f.t1 && !v.calm) { const p = clamp((now - f.t0) / (f.t1 - f.t0)), q = f.slow ? ss(0, .55, p) : p; x = f.x + (t[0] - f.x) * (f.slow ? q : ss(.5, 1, p)); y = top(i) - HANG * (1 - (f.slow ? ss(.55, 1, p) ** 2 : p * p)); } return [x, y]; }
/** And the one on the crane. */
const swung = (s, v, now) => { const p = v.calm ? 1 : ss(0, REST + 90, now - (v.hung ?? -1e9)), q = s.e && !v.calm ? clamp((now - (v.born ?? now)) / 7600) : 0; return [hx(s) + 5 * Math.sin(q * Math.PI * 6), top(s.t.length) - HANG - 26 * (1 - p), p]; };

/** One storey: a wall with a lighter rim, and little windows beside the gate, which burn if it was set exactly. */
function storey(g, s, x, y, w, i, o, lit, now) {
  const c = HUES[i], D = deep(i), F = g.carve || fine(g, 34, 5), G = gate(w);
  if (g.carve) { g.at(0, D); g.fillStyle = c; g.fillRect(x - w / 2, y + 1, w, H - 1); g.at(D - 10, 17); g.fillStyle = shade(c, i === 9 ? -.06 : .07); g.fillRect(x - w / 2 - 4, y, w + 8, 11); g.at(D - 10, 13); g.fillStyle = shade(c, -.05); g.fillRect(x - w / 2 - 2, y + H - 8, w + 4, 8); g.at(); }
  else { g.fillStyle = c; g.fillRect(x - w / 2, y, w, H + .5); g.fillStyle = shade(c, .08); g.fillRect(x - w / 2 - 4, y, w + 8, 10); g.fillStyle = shade(c, -.07); g.fillRect(x - w / 2 - 2, y + H - 7, w + 4, 7); }
  if (F) for (const d of [-1, 1]) for (let u = G / 2 + 22; ; u += 34) { const X = x + o + d * u; if (Math.abs(X - x) > w / 2 - 13) break; if (!i && Math.abs(u - SIDE) < 46) continue; if (g.carve) g.solid('babel window', { x: X, y: y + H - 14, s: 100, z: D, color: lit ? FIRE : DEEP, rim: shade(c, i === 9 ? -.08 : .05), glow: lit ? 2.4 : 0 }); else { g.fillStyle = lit ? FIRE : mix(c, M.bitumen, .6); rr(g, X - 6, y + 24, 12, 32, 6); g.fill(); } }
}
/** What broke off: it tips over the edge, turns, and falls until it meets a terrace or the ground. */
function shard(s, v, now, a, b, y, i, dir, wait) {
  const w = b - a, x = (a + b) / 2, f = { t0: now + wait, x, y: y + H / 2, w, dir, c: HUES[i], z: deep(i) + 34 }; let t = 0; for (; t < 1.4; t += .01) { const [X, Y] = whereto(f, t), k = s.t.findLastIndex((u, j) => j < i && Math.abs(X - u[0]) < u[1] / 2); if (Y + 20 > (k < 0 ? GROUND : top(k)) && t > .2) break; }
  f.T = t; (v.falls ||= []).push(f); if (v.falls.length > 5) v.falls.shift(); v.busy = now + wait + t * 1000;
}
const whereto = (f, t) => [f.x + f.dir * (38 * t + 250 * t * t), f.y + 40 * t + 1050 * t * t, f.dir * (1.1 * t + 6.5 * t * t)];
function fling(v, t0, n, x, y, c, { z = 60, wide = 90, up = 120, size = 9, spread = 10 } = {}) { const L = v.bits ||= []; if (L.length > 110) L.splice(0, 50); v.busy = Math.max(v.busy || 0, t0); for (let i = 0; i < n; i++) { const h = q => { const e = Math.sin((v.luck = (v.luck || 0) + 1) * 12.9898 + q) * 43758.5453; return e - Math.floor(e); }; L.push({ t0, x: x + (h(1) - .5) * 2 * spread, y, dx: (h(2) - .5) * 2 * wide, dy: -up * (.3 + h(3)), z, s: size * (.55 + .8 * h(4)), a: h(5) * 6, c }); } }

export default {
  id: 'babel', name: 'Babel', age: 'Helsinki, 2005. The tower: Babylon, about 600 BC',
  rule: 'Let the storey go when it hangs right over the tower. What sticks out breaks off, and the next one is only as wide as what is left.',
  boonRule: 'Win inside a gate and its storey sits square on the one below, and everything above it is as wide as it again.',
  keys: ['space', 'enter', 'down'], press: true, noTween: true, cap: .8,

  init(rng, { hard }) { const s = { P: Math.round(340 - 90 * hard), b: Math.round(20 - 12 * Math.sqrt(hard)), v: Math.round(225 + 285 * hard), t: [], p: 0, w: 0, e: 1, c: 0, L: hard < .35 ? 3 : 2, l: 0, m: 0, won: 0 }; s.l = s.L; for (let i = 0; i < BASE; i++) s.t.push([500, plan(s, i), 0, 's' + i, 0]); hang(s, 1); return s; },
  near(rng, o) { const s = this.init(rng, o); while (s.t.length < N - 1) { drop(s, tip(s)[0] + (rng.chance(.5) ? 0 : (rng.chance(.5) ? 1 : -1) * (s.b + 2 + rng.int(9)))); } s.c = 0; s.l = s.L; hang(s, 1); return { s, home: idOf(s) }; },

  slots(s, pal, v, now) {
    const out = []; s.t.forEach(([, w, o, id], i) => { const [x, y] = seen(s, v || {}, now, i), q = gate(w); for (const e of i ? [0] : [0, -1, 1]) out.push({ id: id + ['l', '', 'r'][e + 1], x: x + o + e * SIDE - q / 2, y: y + H - q - 7, s: q, tint: HUES[i], label: i < BASE ? 'a gate of the terrace' : 'the gate of a storey', enter: 'none', i }); });
    if (!over(s)) { const [x, y] = swung(s, v || {}, now), q = gate(s.w), i = s.t.length; out.push({ id: idOf(s), x: x - q / 2, y: y + H - q - 7, s: q, tint: HUES[i], label: 'the storey on the crane', enter: 'none', i }); } return out;
  },
  relief: { inset: .74 },
  slot3(THREE, k, m, s, v) { return place(THREE, m, (deep(k.i) + raised(v, k.id) * k.s) / 1000); },
  live(s, v, now) { return now - (v.tk ?? -1e9) < 90 || !v.calm && !!s.e && !over(s) && now - (v.born ??= now) < 7600 || now - (v.busy ?? -1e9) < 800; },

  base(g, s, pal, v, now) {
    const night = sky(pal), F = g.carve || fine(g, 60, 6); if (g.carve) { g.fillStyle = night; g.at(-60, 50); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint }); g.at(-10, 5); } else { tray(g, pal); g.fillStyle = night; g.fillRect(38, 38, 924, 924); }
    for (const [r, k] of [[318, .07], [242, .12]]) { if (g.carve) g.at(-10 + k * 40, 5); disc(g, 500, 520, r, shade(night, k)); }      // the sky goes up in rings behind it
    if (!s.won) { if (g.carve) g.at(-1, 6); g.strokeStyle = mix(night, M.shell, .5); g.lineWidth = 4; for (let i = s.t.length; i < N; i++) { const w = plan(s, i); g.strokeRect(500 - w / 2, top(i) + 2, w, H); } }      // the drawing it is built from
    if (g.carve) g.at(0, 26); g.fillStyle = mix(M.jasper, M.bitumen, .5); g.fillRect(40, GROUND, 920, 44); if (g.carve) g.at();
    const star = top(N - 1) - 36; if (g.carve) { g.solid('babel star', { x: 500, y: star, s: 100, z: s.won ? 60 : 4, color: M.gold, glow: s.won ? 1 : .35 }); if (s.won) g.solid('pool', { x: 500, y: star, s: 220, z: 70, glow: 0 }); } else rays(g, 500, star, 34, s.won ? M.gold : mix(M.gold, night, .25));
    this.town(g, v, now, night);
    for (let i = 0; i < s.t.length; i++) { const [x, y] = seen(s, v, now, i); storey(g, s, x, y, s.t[i][1], i, s.t[i][2], s.t[i][4] || s.won, now); }
    const f = v.seam && now - v.seam.t0; if (f >= 0 && f < 420) { const { x, w, i } = v.seam; if (g.carve) { g.at(deep(i) - 4, 12); g.glow = 3 * (1 - f / 420); g.fillStyle = FIRE; g.fillRect(x - w / 2 - 6, top(i) + H - 4, w + 12, 6); g.glow = 0; g.at(); } else fade(g, 1 - f / 420, () => { g.fillStyle = FIRE; g.fillRect(x - w / 2 - 6, top(i) + H - 4, w + 12, 6); }); }
    if (!over(s)) this.crane(g, s, v, now);
    for (let i = 0; i < s.L; i++) { const [x, y] = LAMP(i), on = i < s.l; if (g.carve) { g.solid('ziggurat lamp', { x, y, s: 100, z: 0, color: BRONZE }); if (on) { g.solid('flame', { x, y: y - 6, s: 62, z: 22, color: FIRE }); g.solid('pool', { x, y: y - 10, s: 120, z: 8, glow: 0 }); } } else { line(g, [[x, 44], [x, y - 14]], 2, mix(BRONZE, night, .4)); g.fillStyle = BRONZE; g.beginPath(); g.arc(x, y, 16, 0, Math.PI); g.fill(); if (on) poly(g, [[x - 8, y - 2], [x, y - 29], [x + 8, y - 2]], FIRE); } }
  },
  /** Houses, palms, and people who look up. */
  town(g, v, now, night) {
    const joy = v.joy && !v.calm ? now - v.joy : 1e9; if (g.carve) { for (const [x, k, c] of [[70, 1, 0], [132, .8, 1], [930, 1.05, 1], [866, .78, 0]]) g.solid('babel house', { x, y: GROUND, s: 100 * k, z: 0, color: c ? HUES[2] : HUES[1], rim: M.bitumen }); for (const [x, k] of [[172, 1], [826, 1.1], [46, .8]]) g.solid('babel palm', { x, y: GROUND, s: 100 * k, z: 8, color: M.malachite, rim: WOOD }); }
    else if (fine(g, 60, 8)) for (const [x, w, h, c] of [[70, 74, 52, 1], [132, 52, 40, 2], [930, 60, 54, 2], [866, 58, 40, 1]]) { g.fillStyle = HUES[c]; g.fillRect(x - w / 2, GROUND - h, w, h); g.fillStyle = M.bitumen; g.fillRect(x - 6, GROUND - 24, 12, 24); }
    for (const [x, k] of FOLK) { const t = joy - k * 70, up = t > 0 && t < 900, y = GROUND + 12 - (up ? 20 * Math.abs(Math.sin(t / 900 * Math.PI * 3)) : 0), c = [M.shell, M.carnelian, M.turquoise][k]; if (g.carve) g.solid('babel folk' + (up ? ' up' : ''), { x, y: y + 8, s: 100, z: 30, color: c, rim: mix(M.jasper, M.bitumen, .35) }); else if (fine(g, 30, 5)) { poly(g, [[x - 8, y], [x + 8, y], [x + 4, y - 20], [x - 4, y - 20]], c); disc(g, x, y - 25, 5, mix(M.jasper, M.bitumen, .35)); } }
  },
  crane(g, s, v, now) {
    const [x, y, p] = swung(s, v, now), i = s.t.length, w = s.w, L = Math.min(w * .32, 90), far = y - BEAM, X = 500 + (x - 500) * (1 - .72 * ss(60, 480, far)), z = deep(i); if (g.carve) { g.at(52, 16); g.fillStyle = WOOD; g.fillRect(44, BEAM - 9, 912, 18); g.at(64, 14); g.fillStyle = BRONZE; g.fillRect(X - 22, BEAM - 13, 44, 26); g.at(z - 14, 22); g.fillStyle = WOOD; g.fillRect(x - L - 8, y - 9, 2 * L + 16, 10); g.at(); }
    else { g.fillStyle = WOOD; g.fillRect(44, BEAM - 7, 912, 14); g.fillStyle = BRONZE; g.fillRect(X - 20, BEAM - 11, 40, 22); }
    for (const d of [-1, 1]) { const a = [X + d * 12, BEAM + 10], b = [x + d * L, y - 6], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (g.carve) { const n = Math.max(1, Math.round(l / 30)); for (let k = 0; k < n; k++) g.solid('babel rope', { x: a[0] + dx * (k + .5) / n, y: a[1] + dy * (k + .5) / n, s: l / n * 1.12, z: z + 2, color: mix(M.jasper, M.shell, .3), turn: Math.atan2(dx, dy) }); } else line(g, [a, b], 4, mix(M.jasper, M.shell, .3)); }
    storey(g, s, x, y, w, i, 0, 0, now); const by = y + H + 17; if (g.carve) g.solid('babel bob', { x, y: by, s: 100, z: z - 20, color: BRONZE }); else if (fine(g, 20, 5)) poly(g, [[x - 5, by - 6], [x + 5, by - 6], [x, by + 8]], BRONZE);
  },
  cell(g, s, k) { if (!g.carve) return tile(g, 0, 0, 1000, 1000, mix(k.tint, M.bitumen, .3), k.i, 60); g.solid('babel gate', { z: 0, color: shade(k.tint, k.i === 9 ? -.08 : .06), rim: k.i === 8 ? M.shell : k.i < BASE ? M.turquoise : M.lapis }); g.top = 60; g.brim = 190; },
  face(g, s, k) { if (g.carve) return; g.fillStyle = k.i === 8 ? M.shell : M.lapis; g.beginPath(); g.roundRect(0, 0, 1000, 1000, [420, 420, 20, 20]); g.roundRect(110, 110, 780, 890, [330, 330, 0, 0]); g.fill('evenodd'); },
  over(g, s, pal, v, now) {
    for (const f of v.falls || []) {
      const t = (now - f.t0) / 1000; if (t < 0 || t > f.T) { if (t < 0) bricks(g, f, 0); continue; } bricks(g, f, t);
    }
    for (const b of v.bits || []) { const t = (now - b.t0) / 1000; if (t < 0 || t * 1000 > LAST) continue; const x = b.x + b.dx * t, y = Math.min(GROUND + 20, b.y + b.dy * t + 520 * t * t), q = b.s * (1 - ss(.5, 1, t * 1000 / LAST)); if (q < .6) continue; if (g.carve) g.solid('ziggurat crumb', { x, y, z: b.z, s: q, color: b.c, turn: b.a + t * 7 }); else disc(g, x, y, q * .42, b.c); }
  },

  act(s, a, ctx) {
    if (over(s)) return false; const v = ctx.v, now = ctx.now; if (a.step) { this.fall(s, tip(s)[0] + (a.x || 0), ctx, true); return true; }
    if (!(a.type === 'press' || a.type === 'tap' || a.type === 'swipe' && a.dir === 'down' || a.type === 'key' && this.keys.includes(a.key))) return false; v.idle = 0;
    if (!s.e && (v.tk === undefined || now - v.tk > 600)) { v.tk = now; ctx.sound('tick'); return true; }      // it stood still while you were away: the first touch sets it swinging again
    if (now >= (v.hung ?? -1e9) + 60) this.fall(s, hx(s), ctx); return true;      // the second half of a double tap is not meant for the next one
  },
  /** It is let go: at once in the game, and then to be seen and heard. */
  fall(s, x, ctx, slow) {
    const v = ctx.v, now = ctx.now, from = swung(s, v, now), i = s.t.length, o = drop(s, x), wait = v.calm ? 0 : slow ? 330 : FALL, t1 = now + wait; v.fall = { id: o.id, x: from[0], t0: now, t1, slow }; v.hung = t1 + 20; v.busy = t1; const y = top(i) + H, c = HUES[i], dust = mix(M.shell, M.jasper, .5), z = deep(i) + 16;
    if (o.how === 'miss') { ctx.sound('no'); shard(s, v, now, x - o.w / 2, x + o.w / 2, top(i) - HANG, i, x < tip(s)[0] ? -1 : 1, 0); return o; }
    v.jolt = { t0: t1, i, k: o.how === 'exact' ? 3 : 7 }; for (const d of [-1, 1]) fling(v, t1, 4, s.t[i][0] + d * s.t[i][1] / 2, y - 3, dust, { z, wide: 70, up: 40, size: 13 });
    if (o.how === 'exact') { ctx.sound('place', { k: o.n }); v.joy = t1; v.seam = { t0: t1, x: s.t[i][0], w: s.t[i][1], i }; fling(v, t1, 6 + 2 * Math.min(6, o.n), s.t[i][0], y - 2, FIRE, { z, wide: 60 + o.n * 14, up: 40 + o.n * 12, size: 9, spread: s.t[i][1] / 2 }); } else ctx.sound('drop');
    if (o.how === 'cut') { const d = o.a > s.t[i][0] ? 1 : -1; shard(s, v, now, o.a, o.b, top(i), i, d, wait); fling(v, t1, 7, d > 0 ? o.a : o.b, y - H / 2, c, { z: z + 10, wide: 60, up: 60, size: 14, spread: 8 }); } return o;
  },
  tick(s, dt, ctx) {
    const v = ctx.v, now = ctx.now; if (over(s)) return false; v.idle = (v.idle || 0) + dt; if (v.idle > 25000) return false; v.tk = now; if (!s.e && now >= (v.hung ?? -1e9) + REST) s.p = (s.p + pace(s) / reach(s.w) * Math.min(dt, 100) / 1000) % (Math.PI * 2);
    for (const f of v.falls || []) if (!f.said && now - f.t0 > f.T * 1000) { f.said = true; const [x, y] = whereto(f, f.T); ctx.sound('drop'); fling(v, now, 8 + Math.min(20, f.w / 7 | 0), x, y + 14, f.c, { z: f.z, wide: 150, up: 150, size: 24, spread: f.w * .4 }); fling(v, now, 6, x, y + 18, mix(M.shell, M.jasper, .5), { z: f.z, wide: 120, up: 50, size: 17, spread: f.w * .5 }); }
    return false;
  },
  status: s => (s.won ? 'won' : !s.l ? 'lost' : null),

  boon(s, id, ctx) {
    const i = parse(s, id), v = ctx.v; v.tk = undefined; if (i >= 0 && mend(s, i)) { v.joy = v.busy = ctx.now; v.jolt = { t0: ctx.now, i: s.t.length, k: 5 }; return i === s.t.length - 1 ? 'This storey sits square again, as wide as the one below lets it.' : 'This storey sits square again, and everything above it is as wide as it.'; }
    const x = tip(s)[0]; this.fall(s, x, ctx, true); if (s.won) return 'The last storey sits, and the tower is as high as it was drawn.'; return i < 0 ? 'The storey on the crane sits down exactly where it belongs.' : 'Nothing here was broken, so the storey on the crane sits down by itself, and exactly.';
  },
  stake(s, id) { const i = parse(s, id), c = { ...s, t: s.t.map(t => t.slice()) }; return i >= 0 && mend(c, i) ? 'this storey sits square again, and all above it is as wide as it' : s.t.length === N - 1 ? 'the last storey sits down by itself' : 'the storey on the crane sits down exactly, by itself'; },
  /** The first storey that was not as it was drawn, if it is low enough to be worth going back to. */
  wound(s) { const i = s.t.findIndex((t, i) => i >= BASE && t[1] < plan(s, i) - .5); return s.t[Math.min(i < 0 ? s.t.length - 1 : i, s.t.length - 1, 4)][3]; },
  revive(s, id = this.wound(s), ctx) {
    const i = parse(s, id), k = clamp(i < 0 ? s.t.length - 1 : i, 0, 4), v = ctx.v; s.t = s.t.slice(0, Math.max(BASE, k + 1)); s.t.forEach((t, j) => { t[0] = 500; t[1] = plan(s, j); t[2] = 0; }); s.l = s.L; s.c = 0; s.won = 0; s.m++; hang(s, 1); Object.assign(v, { tk: undefined, falls: [], fall: null, born: undefined, hung: ctx.now }); return 'The lamps burn again, and the tower stands square up to here. Build on.';
  },
  auto(s, rng) { if (over(s)) return null; const off = rng?.chance(.4) ? (rng.chance(.5) ? 1 : -1) * (s.b + 1 + rng.int(8)) : 0; return { type: 'key', key: 'space', step: 1, x: off, slot: idOf(s) }; },
  sign(g, ink) { g.fillStyle = ink; for (const [x, y, w] of [[110, 740, 780], [230, 580, 540], [300, 420, 400]]) { rr(g, x, y, w, 130, 10); g.fill(); } rr(g, 380, 190, 400, 130, 10); g.fill(); line(g, [[580, 40], [580, 190]], 34, ink); },
};
/** A broken piece on its way, brick by brick. */
function bricks(g, f, t) {
  const [x, y, a] = whereto(f, t), rows = f.w < 24 ? 4 : f.w < 60 ? 3 : 2, q = H / rows, cols = Math.max(1, Math.round(f.w / q)), px = f.w / cols, c = Math.cos(a), n = Math.sin(a);
  if (!g.carve) { const w = f.w / 2, h = H / 2; poly(g, [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, e]) => [x + u * c - e * n, y + u * n + e * c]), f.c); return; }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u = (i + .5) * px - f.w / 2, e = (j + .5) * q - H / 2; g.solid('babel brick', { x: x + u * c - e * n, y: y + u * n + e * c, z: f.z - 40 * (1 - ss(0, .15, t)), s: q, color: shade(f.c, ((i + j) & 1) * .03 - .015), turn: -a }); }
}
const rays = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i & 1 ? r * .42 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); g.fill(); };
