// The inside knows where it is. The cell you have fallen into is the window your light comes through: inside a knight
// a great soft knight of lamplight lies across the board and out over the stone around it, inside an empty cell a carved
// lattice, inside a lit lamp a flame. A cell may bring its own air as well (`air` on a slot), and every floor has its
// hour (light.js). All of it hangs on the camera's rail, so a hand on the wheel can stop anywhere and turn round.
import * as THREE from 'three';
import { M, clamp, lerp, ss, hash, palette } from '../lib.js';
import { AT, WIDE, LAMP, COLD, FLAME, hourAt, deepHour, blend } from './light.js';

const u = v => ({ value: v }), V4 = () => new THREE.Vector4();
const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
/** Two windows: 0 the one of the board you are on (or are leaving), 1 the one of the board you are on your way into. */
export const winUniforms = { uWin0: u(none), uWin1: u(none), uWinM: u([V4(), V4(), V4(), V4()]), uWinS: u([V4(), V4()]), uWinC: u([new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)]) };

/** What the window does to the lamp's light at w. own: how much this stone belongs to the board in view, where the shape is quieter.
    A window is four pictures of the same shape in one texture, each softer than the last, for light that has come from further. */
export const WINDOW = /* glsl */`
uniform sampler2D uWin0, uWin1; uniform vec4 uWinM[4], uWinS[2]; uniform vec3 uWinC[2];
vec3 pane_(vec4 m, vec2 q, vec4 s, vec3 c, float own) { float k = clamp(s.z + (1. - q.y) * s.w, 0., 3.); return mix(vec3(1.), c * dot(m, max(vec4(0.), 1. - abs(vec4(0., 1., 2., 3.) - k))) + .04, mix(s.y, s.x, own)); }
vec3 windows(vec3 w, float own) {
  vec4 p = vec4(w, 1.); vec3 l = vec3(1.);
  if (uWinS[0].y > 0.) { vec2 q = vec2(dot(uWinM[0], p), dot(uWinM[1], p)); l = pane_(textureLod(uWin0, q, 0.), q, uWinS[0], uWinC[0], own); }
  if (uWinS[1].y > 0.) { vec2 q = vec2(dot(uWinM[2], p), dot(uWinM[3], p)); l *= pane_(textureLod(uWin1, q, 0.), q, uWinS[1], uWinC[1], own); }
  return l;
}
`;

/* ---------- cutting the window ---------- */
const P = 192, N = 112, SHAPE = .62, SIGMA = [1.05, 2.8, 6.6, 11.4];      // the drawing; the window; how much of it the shape fills; how soft the four pictures are, in its pixels
const star = (g, x, y, r, n = 8, k = .765) => { g.moveTo(x, y - r); for (let i = 1; i < 2 * n; i++) { const a = i * Math.PI / n, q = i & 1 ? r * k : r; g.lineTo(x + q * Math.sin(a), y - q * Math.cos(a)); } g.closePath(); };
const arch = (g, x0, x1, y0, y1) => { const m = (x0 + x1) / 2, w = (x1 - x0) / 2; g.moveTo(x0, y1); g.lineTo(x0, y0 + w * 1.15); g.bezierCurveTo(x0, y0 + w * .55, m - w * .42, y0 + w * .26, m, y0); g.bezierCurveTo(m + w * .42, y0 + w * .26, x1, y0 + w * .55, x1, y0 + w * 1.15); g.lineTo(x1, y1); g.closePath(); };
/** Carved screens for cells with nothing in them: every game has its own. */
const SCREENS = [
  g => {      // stars and the crosses between them
    g.save(); g.beginPath(); arch(g, 130, 870, 20, 980); g.clip(); const d = 246, r = 118; g.beginPath();
    for (let j = -1; j < 5; j++) for (let i = -1; i < 4; i++) { const x = 131 + i * d, y = 110 + j * d; star(g, x, y, r); const a = x + d / 2, b = y + d / 2, k = 60, q = 17; g.moveTo(a, b - k); g.lineTo(a + q, b - q); g.lineTo(a + k, b); g.lineTo(a + q, b + q); g.lineTo(a, b + k); g.lineTo(a - q, b + q); g.lineTo(a - k, b); g.lineTo(a - q, b - q); g.closePath(); }
    g.fill(); g.restore();
  },
  g => {      // one great star, and a ring of small ones around it
    g.beginPath(); star(g, 500, 500, 300); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 34; g.beginPath(); star(g, 500, 500, 176); g.stroke(); g.globalCompositeOperation = 'source-over';
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; star(g, 500 + 404 * Math.sin(a), 500 - 404 * Math.cos(a), 88); } g.fill();
  },
  g => {      // a pair of tall arches under a round eye
    g.beginPath(); arch(g, 170, 470, 330, 980); arch(g, 530, 830, 330, 980); g.fill(); g.beginPath(); star(g, 500, 190, 170); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.fillRect(150, 640, 700, 26); g.globalCompositeOperation = 'source-over';
  },
];
const SCREEN = { chess: 0, tictactoe: 1, cube: 1, reversi: 2, snake: 0, 2048: 1, nonogram: 2, maze: 2, mines: 0, tetris: 0, sokoban: 2, fifteen: 1, mancala: 1 };
const TONGUE = g => {      // tall, leaning a little, brightest along its skin
  g.beginPath(); g.moveTo(520, 0); g.bezierCurveTo(560, 210, 770, 420, 735, 690); g.bezierCurveTo(712, 868, 610, 960, 492, 960); g.bezierCurveTo(362, 960, 262, 860, 258, 690); g.bezierCurveTo(252, 470, 470, 330, 520, 0); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .62; g.beginPath(); g.moveTo(505, 470); g.bezierCurveTo(540, 600, 620, 650, 600, 770); g.bezierCurveTo(585, 860, 540, 890, 492, 890); g.bezierCurveTo(430, 890, 385, 850, 384, 765); g.bezierCurveTo(384, 665, 480, 610, 505, 470); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
};
const SAUCER = g => {      // the rim of a cold lamp: all the light there is comes past its edge
  g.lineWidth = 62; g.beginPath(); g.moveTo(420, 806); g.bezierCurveTo(240, 760, 130, 620, 130, 450); g.bezierCurveTo(130, 240, 300, 80, 500, 80); g.bezierCurveTo(700, 80, 870, 240, 870, 450); g.bezierCurveTo(870, 620, 760, 760, 580, 806); g.bezierCurveTo(545, 830, 540, 880, 500, 930); g.bezierCurveTo(460, 880, 455, 830, 420, 806); g.closePath(); g.stroke();
};

const curve = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i)), far = (a, b) => curve(3060, i => ss(a, b, Math.sqrt(i * 64) / 255)), SOLID = curve(256, i => ss(150, 235, i)), OTHER = far(.07, .2), LEAD = far(.12, .34);      // from how unlike two colours are, squared, to how much of a line there is between them
const heap = new Float32Array(4096 * 4), I0 = P * .06 | 0, I1 = Math.ceil(P * .94);
/** The commonest colour of what light comes through; null if there is nothing there. */
function common(d, w) { const n = heap; n.fill(0); let b = 0; for (let y = I0; y < I1; y += 2) for (let x = I0, j = y * P + x; x < I1; x += 2, j += 2) { const a = w[j], i = j * 4; if (a < .3 || d[i + 3] < 151) continue; const k = (d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4) * 4; n[k] += a; n[k + 1] += d[i] * a; n[k + 2] += d[i + 1] * a; n[k + 3] += d[i + 2] * a; if (n[k] > n[b]) b = k; } return n[b] ? [n[b + 1] / n[b], n[b + 2] / n[b], n[b + 3] / n[b]] : null; }

export class Windows {
  constructor() { const c = document.createElement('canvas'); c.width = c.height = P; this.g = c.getContext('2d', { willReadFrequently: true }); this.all = new Map(); this.raw = new Float32Array(P * P); this.jobs = []; }
  paint(f) { const g = this.g, k = P / 1240; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, P, P); g.setTransform(k, 0, 0, k, 120 * k, 120 * k); g.px = .5; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.save(); try { f(g); } catch { /* a face that cannot be drawn is an empty cell */ } g.restore(); }
  /** From a drawing to a window. What stands on the tile is where light comes through; a veil over the cell is not (many faces begin with one). If the face is
      a slab, it is what is let into the slab, or the hole in it. Lines of another colour are the lead between the panes, so that a knight keeps his eye. */
  *read(lead) {
    const R = this.raw, D = this.g.getImageData(0, 0, P, P).data; yield; const g0 = (P * .157 | 0) * (P + 1) * 4, slab = D[g0 + 3] > 200 && D[(P * .843 | 0) * (P + 1) * 4 + 3] > 200, r0 = D[g0], a0 = D[g0 + 1], b0 = D[g0 + 2], in0 = Math.ceil(P * .1), in1 = P * .9 | 0;
    if (!slab) for (let i = 0, j = 3; i < R.length; i++, j += 4) R[i] = SOLID[D[j]];
    else { R.fill(0); for (let y = in0; y <= in1; y++) for (let x = in0, i = y * P + x, j = i * 4; x <= in1; x++, i++, j += 4) { const o = SOLID[D[j + 3]], r = D[j] - r0, a = D[j + 1] - a0, b = D[j + 2] - b0; R[i] = 1 - o + o * OTHER[r * r + a * a + b * b >> 6]; } }
    yield; const hue = this.hue = common(D, R); let n = 0;
    if (lead && hue) { const r0 = hue[0] | 0, a0 = hue[1] | 0, b0 = hue[2] | 0; for (let y = I0; y < I1; y++) for (let x = I0, i = y * P + x, j = i * 4; x < I1; x++, i++, j += 4) if (R[i] && D[j + 3] > 150) { const r = D[j] - r0, a = D[j + 1] - a0, b = D[j + 2] - b0; R[i] *= 1 - .82 * LEAD[r * r + a * a + b * b >> 6]; } }
    for (let y = P >> 2; y < P * .75; y++) for (let x = P >> 2; x < P * .75; x++) n += R[y * P + x]; n /= P * P / 4; yield; return n > .03 && n < .985;
  }
  /** How light falls through the piece in this cell: P x P numbers, 0 shut, 1 open. */
  *draw(core, slot, now) {
    const pal = palette(core.v.tint || M.lapis), { game, s, v } = core;
    if (slot && core.type !== 'lights') for (const how of ['face', 'cell']) { this.paint(g => game[how]?.(g, s, slot, pal, v, now)); yield; if (yield* this.read(true)) return; }      // where nothing stands, the tile itself may be carved
    this.paint(core.type === 'lights' && slot ? s.on[+slot.id.slice(1)] ? TONGUE : SAUCER : SCREENS[SCREEN[core.type] ?? hash(core.type) % SCREENS.length]); yield; yield* this.read(false); this.hue = null;
  }
  /** In small steps, because it is done while the camera flies. */
  *make(e, core, slot, now) {
    yield* this.draw(core, slot, now); const R = this.raw; e.hue = this.hue; let x0 = P, x1 = 0, y0 = P, y1 = 0; for (let y = 0, i = 0; y < P; y++) for (let x = 0; x < P; x++, i++) if (R[i] > .3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    // every shape as large as it can be: a small dot in the middle of a cell is a small dot no longer
    const w = Math.max(x1 - x0, y1 - y0, P * .22) + 1.5, k = w / (N * SHAPE), ox = (x0 + x1) / 2, oy = (y0 + y1) / 2; let a = new Float32Array(N * N), b = new Float32Array(N * N); const out = new Uint8Array(N * N * 4), m = Math.max(1, Math.ceil(k * 1.2));
    for (let j = 0; j < N; j++) { if (j % 38 === 37) yield; for (let i = 0; i < N; i++) { let q = 0; for (let v = 0; v < m; v++) for (let h = 0; h < m; h++) { const x = Math.round(ox + (i + (h + .5) / m - N / 2) * k), y = Math.round(oy + (N / 2 - j - (v + .5) / m) * k); if (x >= 0 && y >= 0 && x < P && y < P) q += R[y * P + x]; } a[j * N + i] = q / (m * m); } }
    yield; let had = 0;
    for (let c = 0; c < 4; c++) {
      const s = Math.sqrt(SIGMA[c] ** 2 - had ** 2), r = Math.max(1, Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2)); had = SIGMA[c];      // three boxes make a bell
      for (let q = 0; q < 3; q++) { box(a, b, r, 1, N); box(b, a, r, N, 1); if (q === 1) yield; }
      for (let j = 0, i = 0; j < N; j++) for (let x = 0; x < N; x++, i++) out[i * 4 + c] = 255 * clamp(a[i] * ss(0, .12, Math.min(x, j, N - 1 - x, N - 1 - j) / N));
      yield;
    }
    const t = e.t = new THREE.DataTexture(out, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  }
  /** The window of cell `id` of this board; made now if there is time, else soon. */
  get(core, id, now) {
    const key = core.addr + '/' + id; let e = this.all.get(key); if (e && e.ver === core.ver && e.core === core) { e.used = now; return e; }
    const slot = core.game.slots(core.s, palette(core.v.tint || M.lapis), core.v, now).find(k => k.id === id); if (e) e.t?.dispose(); e = { ver: core.ver, core, used: now, t: null, slot }; e.job = this.make(e, core, slot, now); this.all.set(key, e); this.jobs.push(e);
    if (this.all.size > 14) { let old = null, k0; for (const [k, o] of this.all) if (o !== e && (!old || o.used < old.used)) { old = o; k0 = k; } old.t?.dispose(); old.job = null; this.all.delete(k0); }
    return e;
  }
  work(ms) { const t = performance.now(); while (this.jobs.length) { const e = this.jobs[0]; if (!e.job || e.job.next().done) { e.job = null; this.jobs.shift(); } if (performance.now() - t > ms) return; } }
}
function box(a, b, r, dx, dy) { const w = 2 * r + 1; for (let j = 0; j < N; j++) { let i = j * dy, s = 0; for (let k = 0; k < r; k++) s += a[i + k * dx]; for (let k = 0; k < N; k++, i += dx) { if (k + r < N) s += a[i + r * dx]; if (k - r > 0) s -= a[i - (r + 1) * dx]; b[i] = s / w; } } }

/* ---------- the hall ---------- */
const m1 = new THREE.Matrix4(), v1 = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
const OUT = .86, IN = .4;      // between these the way through an Aleph has its own light (aleph.js)
export class Hall {
  constructor(stage) {
    this.stage = stage; this.windows = new Windows(); this.now = Float32Array.from(LAMP); this.tmp = new Float32Array(WIDE); this.rested = new WeakMap(); this.expo = 1; this.dusk = 0; this.gust = 0; this.at = 0; this.level = 0;
    this.u = stage.mats.uniforms; this.haze = stage.lens.haze.uniforms; this.grade = stage.lens.final.uniforms;
  }
  /** The air inside a cell. */
  airOf(place) { const s = this.stage, u = place && s.up(place); return u && s.cellOf(u.core, place.slot).air || null; }
  /** Once a frame, after the eye has taken its place and before a stone is laid: what hour is it here, where does the light come from, through what? */
  aim() {
    const s = this.stage, c = s.cam, p = c.place; if (!p) return; const q = c.slot ? s.target() : null, t = q ? c.t : 0, now = s.now, dt = clamp(now - this.at, 0, 100), still = s.reduced; this.at = now;
    const a = s.aleph?.where?.() ?? -1, own = a < 0 ? 0 : a < IN ? ss(0, IN * .92, a) : a < OUT ? 1 : 1 - ss(OUT, 1, a);      // 1: the Aleph's own light, which is the lamp's
    // the hour: two floors, and how far you are between them
    const land = s.world.land, W0 = s.world.well, deep = c => { const at = W0?.of(c); return at && !at.hub ? deepHour(at.d, W0.run(at.shaft).floors) : null; }, dp = deep(p.core), dq = q && deep(q.core), v = dp || dq ? blend(dp || hourAt(p.core.level - land, this.now), q ? dq || hourAt(q.core.level - land, this.tmp) : dp, q ? t : 0, this.now) : hourAt(lerp(p.core.level, q ? q.core.level : 0, q ? t : 0) - land, this.now); if (own) blend(v, LAMP, own, v);
    // the air of the two cells
    const A = this.airOf(p), B = this.airOf(q), k = q ? ss(.12, .95, t) : 0, air = f => (lerp(A?.[f] || 0, B?.[f] || 0, k)) * (1 - own), warm = air('warm'); this.gust = still ? 0 : air('flicker');
    if (warm < 0) blend(v, COLD, -warm, v); else if (warm > 0) blend(v, FLAME, warm, v);
    // some boards bring their own light: game.dusk (0..1) is how far the room steps back for them
    this.dusk = 1 - (1 - lerp(p.core.game.dusk || 0, q ? q.core.game.dusk || 0 : 0, q ? ss(.25, 1, t) : 0)) * (1 - air('dusk'));
    const S = now / 1000, sway = s.low ? 0 : this.gust; this.sx = sway * (.16 * Math.sin(S * 1.9 + Math.sin(S * .7)) + .06 * Math.sin(S * 5.3)); this.sy = sway * .12 * Math.sin(S * 1.3 + 2 * Math.sin(S * .47)); s.lamps.aim(s.look, v, this.sx, this.sy);
    // the windows
    const W = q && s.rail3(p, c.slot, t), wa = q ? 1 - ss(0, .6, t) : 1, wb = q ? ss(.3, .97, t) : 0, R = this.rested; this.open = 1 - own;
    if (!wa) R.set(p.core, 0); if (q && !wb) R.set(q.core, 0); if (!q && !still) R.set(p.core, Math.min(1, (R.get(p.core) || 0) + dt / 7000));
    this.hang(0, p, W, wa, S); if (q) this.hang(1, q, W && wb ? W.multiply(s.cell3(p.core, c.slot)) : null, wb, S); else winUniforms.uWinS.value[1].set(0, 0, 0, 0);
    const over = s.settled && (s.cursor || s.hover); if (over && s.world.child(p.core, over, false)) this.windows.get(p.core, over, now);      // where you may be going
    this.windows.work(q ? 1 : 2.5);
  }
  /** Put a window between the lamp and a board. i: which of the two, W: that board's place in the frame, w: how far it stands open. */
  hang(i, place, W, w, time) {
    const s = this.stage, S = winUniforms.uWinS.value[i], up = s.up(place), e = this.windows.get(up.core, place.slot, s.now); if (!e.t || !w) { e.born = e.t ? 0 : undefined; S.set(0, 0, 0, 0); return; } e.born ??= s.now;
    w *= this.open * (s.reduced || !e.born ? 1 : ss(0, 500, s.now - e.born)); const rest = s.reduced ? .5 : ss(.1, 1, this.rested.get(place.core) || 0);
    S.set(w * lerp(.96, .34, rest), w * lerp(.98, .70, rest), .0 + .5 * rest, .5); winUniforms['uWin' + i].value = e.t;
    // glass of the cell's colour, and of what stands in it
    const slot = s.cellOf(up.core, place.slot); c1.set(slot.tint || M.lapis); if (e.hue) c1.lerp(c2.setRGB(e.hue[0] / 255, e.hue[1] / 255, e.hue[2] / 255, THREE.SRGBColorSpace), .6); const mx = Math.max(c1.r, c1.g, c1.b, .001), moss = clamp((c1.g - Math.max(c1.r, c1.b)) / mx, 0, 1) /* green on green would be neon */, C = winUniforms.uWinC.value[i].set(c1.r / mx, c1.g / mx, c1.b / mx).lerp(v1.set(1, 1, 1), lerp(.54, .76, rest) + .30 * moss); C.multiplyScalar(lerp(3.1, 1.5, rest) * (1 - .30 * moss) / Math.max(.6, C.x * .3 + C.y * .55 + C.z * .15));
    // the lamp's direction as this board sees it, and the shape laid along it: upright for you, leaning towards the light
    const I = W ? m1.copy(W).invert() : m1.identity(), E = I.elements, k = s.lamps.key.position, K = v1.copy(k).transformDirection(I); K.z = Math.max(K.z, .42); const gx = K.x / K.z, gy = K.y / K.z, l = Math.hypot(K.x, K.y) || 1;
    const drift = s.reduced ? 0 : 1, lean = .64 * K.x * K.y / (l * l) + drift * .05 * Math.sin(time * .017 + 1) + this.gust * .03 * Math.sin(time * 2.3), size = (s.W < s.H ? .86 : .92) / SHAPE, long = size * clamp(.92 * l / K.z, 1, 1.3), a = lean * .4;
    const ex = Math.cos(a) * size, ey = -Math.sin(a) * size, ux = Math.sin(lean) * long, uy = Math.cos(lean) * long, det = 1 / (ex * uy - ey * ux);
    const cx = -K.x / l * .05 - s.look.x * .10 + drift * .035 * Math.sin(time * .023), cy = -K.y / l * .05 + s.look.y * .08 + drift * .03 * Math.sin(time * .019 + 2);
    // from the frame to the board, down along the light to its face, and there into the picture
    const row = (V, a, b) => { const g = -(a * gx + b * gy); V.set(a * E[0] + b * E[1] + g * E[2], a * E[4] + b * E[5] + g * E[6], a * E[8] + b * E[9] + g * E[10], a * (E[12] - cx) + b * (E[13] - cy) + g * E[14] + .5); }, M4 = winUniforms.uWinM.value;
    row(M4[i * 2], uy * det, -ux * det); row(M4[i * 2 + 1], -ey * det, ex * det);
  }
  /** Light everything for one picture. */
  light() {
    const s = this.stage, v = this.now, u = this.u; s.lamps.aim(s.look, v, this.sx, this.sy); s.lamps.tune(v, this.dusk); s.scene.environmentIntensity = (this.day ??= s.scene.environmentIntensity) * (1 - this.dusk * .8); this.set(v);
    this.haze.fog.value.fromArray(v, AT.fog); this.haze.thick.value = v[AT.air]; this.grade.bloom.value = v[AT.bloom]; this.expo = v[AT.expo]; u.uBreath.value = s.reduced ? 5 : s.now / 1000 % 3600;
  }
  set(v) { const u = this.u; for (let i = 0; i < 10; i++) u.uRoom.value[i].fromArray(v, AT.room + i * 3); u.uFog.value.fromArray(v, AT.clear); u.uHall.value.fromArray(v, AT.pool); }
  /** Whoever borrows the stones for a picture of their own (aleph-boards.js) finds the lamp lit and the windows shut. */
  rest() { const s = this.stage, S = winUniforms.uWinS.value; for (const w of S) w.set(0, 0, 0, 0); this.set(LAMP); s.lamps.aim(s.look); s.lamps.tune(LAMP); s.lamps.plain(this.u); }
}
