// The sound of the labyrinth. Every sound is made here, at run time.
//
// Zooming is a Shepard tone: seven soft voices a hair more than an octave apart glide
// together under a fixed bell of loudness, so the glide never arrives anywhere. Its
// phase is the distance zoomed, so going in and coming back out ends on the same pitch.
//
// Moves are plucked strings (Karplus and Strong, 1983), after the lyres found in the same
// cemetery at Ur as the board game. They are tuned to nid qabli, the tuning named on the
// oldest song that can still be read, here in just intonation. Each pluck is the same
// note in several octaves under a bell as well, so the scale is a circle: one board
// further out is always one step lower, and level 700 sounds as good as level 0.
//
// Nothing is rendered per frame. Notes are computed once, a slice at a time while the
// page is idle, and then only played back.

const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mod = (a, n) => ((a % n) + n) % n;
const rnd = (a, b) => a + (b - a) * Math.random();
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- tuning ---------- */
const TONIC = 146.83;
const SCALE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8];
const ratio = n => SCALE[mod(n, 7)] * 2 ** Math.floor(n / 7);
// For each degree, the steps up that make a pure interval with it, so that any two plucks agree.
const PURE = [6 / 5, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 5 / 3];
const FRIENDS = SCALE.map((_, d) => [2, 3, 4, 5].filter(k => PURE.some(p => Math.abs(ratio(d + k) / ratio(d) / p - 1) < .003)));
const TRIAD = FRIENDS.map(f => [[2, 4], [3, 5], [2, 5]].find(c => c.every(k => f.includes(k))));
// The gong after a win is in tune both with that win's chord and with the next one up.
const GONG = [4, 6, 7, 7, 9, 9, 11];
const home = level => -level;                       // one board out, one step down
const size = level => Math.tanh((level - 3) / 6);   // -1 for the smallest boards, 1 for the largest

/* ---------- the zoom ---------- */
const FALL = -1;            // falling in goes down, climbing out goes up. 1 swaps them
const RATE = .36;           // octaves per e-fold of zoom: one board is about a fifth
const N = 7, GAP = 1.0086;  // voices, and octaves between them (not quite 1, which makes it shimmer)
const MID = 330, WIDTH = 1.05;
const LAG = .025;
const bell = x => Math.cos(Math.PI * x / (N * GAP)) ** 2 * Math.exp(-.5 * (x / WIDTH) ** 2);
const spot = (ph, i) => (mod(ph / GAP + i, N) - N / 2) * GAP;   // octaves from the middle
const ease = p => (p < .5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2);      // as the camera flies, see lib.js
const pace = p => (p < .5 ? 12 * p * p : 3 * (2 - 2 * p) ** 2);
const STILL = 4e-5;         // log units per ms
// The faster, the more air and the less tone: a rush of wind, not a siren.
const loud = v => {
  v = Math.abs(v); if (!(v > STILL)) return [0, 0];
  return [(1 - Math.exp(-v / .0016)) / Math.hypot(1, v / .005), 13 * (1 - Math.exp(-v / .0045))];
};

/* ---------- rendering: generators that yield between slices of about a millisecond ---------- */
const SLICE = 1 << 14;
/** Adds a sine that shrinks by k every sample, without calling Math.sin for each. */
function ring(x, amp, w, ph, k = 1) {
  const c = 2 * k * Math.cos(w), q = k * k; let y1 = Math.sin(ph - w) / k, y2 = Math.sin(ph - 2 * w) / q;
  for (let i = 0; i < x.length; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; x[i] += amp * y; }
}

/** One Karplus-Strong string, added to out. hf: seconds for 3 kHz to die away. */
function* line(out, sr, f, amp, t60, hf, pos, soft) {
  const w = TAU * f / sr, wh = TAU * 3000 / sr;
  const mag = (a, w) => (1 - a) / Math.sqrt(1 + a * a - 2 * a * Math.cos(w));
  const want = 10 ** (-3 / (f * hf));
  let lo = 0, hi = .97;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; mag(m, wh) > want ? lo = m : hi = m; }
  const a = lo, g = Math.min(.99995, 10 ** (-3 / (f * t60)) / mag(a, w));
  const D = sr / f - Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
  const n = Math.floor(D - .2), fr = D - n, c = (1 - fr) / (1 + fr);
  // the shape of the string as the finger lets go, with a little roughness
  const buf = new Float32Array(n);
  for (let h = 1; h < Math.min(44, n / 2); h++) {
    ring(buf, Math.sin(h * Math.PI * pos) / h ** 1.15 / (1 + (h * f / soft) ** 2) * rnd(.85, 1.15), TAU * h / n, rnd(-.7, .7));
  }
  const len = Math.min(out.length, Math.ceil(sr * t60 * 1.3)), b = 1 - a;
  let p = 0, lp = 0, x1 = 0, ap = 0;
  for (let i = 0; i < len;) {
    for (const e = Math.min(len, i + SLICE); i < e; i++) {
      const y = buf[p]; out[i] += amp * y;
      lp = b * y + a * lp; const v = g * lp;
      ap = c * (v - ap) + x1; x1 = v;
      buf[p] = ap; if (++p === n) p = 0;
    }
    yield;
  }
}
/** Adds resonances of a body to x, and removes anything below hearing. */
function* body(x, sr, peaks) {
  const src = x.slice();
  for (const [f, q, amt] of peaks) {
    const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0 * amt, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const y = b * (src[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = src[i]; y2 = y1; y1 = y; x[i] += y; }
    yield;
  }
}
function finish(x, sr, { rms = 0, over = .4, peak = 0, attack = .0015, tail = .1 }) {
  const r = 1 - TAU * 28 / sr; let x1 = 0, y = 0;                 // no DC
  for (let i = 0; i < x.length; i++) { y = x[i] - x1 + r * y; x1 = x[i]; x[i] = y; }
  const A = Math.ceil(attack * sr), Z = Math.ceil(tail * sr);
  for (let i = 0; i < A; i++) x[i] *= .5 - .5 * Math.cos(Math.PI * i / A);
  for (let i = 0; i < Z; i++) x[x.length - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / Z);
  let m = 0, e = 0; const w = Math.min(x.length, Math.ceil(over * sr));
  for (let i = 0; i < x.length; i++) { m = Math.max(m, Math.abs(x[i])); if (i < w) e += x[i] * x[i]; }
  let k = rms ? rms / Math.sqrt(e / w) : peak / m;
  if (k * m > .98) k = .98 / m;
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
}
const seconds = (sr, s) => new Float32Array(Math.ceil(sr * s));

function* pluck(sr, d, { mid, wide, t60, hf, pos, soft, len, rms }) {
  const x = seconds(sr, len), p = pos * rnd(.8, 1.2);
  for (let o = -3; o < 5; o++) {
    const f = TONIC * SCALE[d] * 2 ** o, w = Math.exp(-.5 * (Math.log2(f / mid) / wide) ** 2);
    if (w < .05 || f < 48) continue;
    const T = t60 * (mid / f) ** .5;
    // a string moves two ways at once: one dies soon, the other sings on, very slightly out of tune
    yield* line(x, sr, f, w * .74, T * .42, hf, p, soft);
    if (w > .2) yield* line(x, sr, f * 1.0007, w * .3, T, hf * 1.25, p * .8, soft);
  }
  // the finger, and the knock of the sound box
  let lp = 0, l2 = 0;
  for (let i = 0; i < sr * .04; i++) {
    const t = i / sr; lp += .3 * (rnd(-1, 1) - lp); l2 += .06 * (lp - l2);
    x[i] += (lp - l2) * .5 * Math.exp(-t / .004) + .1 * Math.sin(TAU * 118 * t) * Math.exp(-t / .016) + .07 * Math.sin(TAU * 231 * t) * Math.exp(-t / .011);
  }
  yield;
  yield* body(x, sr, [[178, 4, .55], [402, 5, .45], [930, 4, .3]]);
  return [finish(x, sr, { rms, tail: .25 })];
}
const LYRE = { mid: 300, wide: .72, t60: 3.4, hf: .62, pos: .17, soft: 3600, len: 2.4, rms: .16 };
const DEEP = { mid: 190, wide: .66, t60: 3.6, hf: .32, pos: .33, soft: 1700, len: 2.4, rms: .16 };

/** Something small struck: a few dead modes [Hz, loudness, seconds] and a puff of noise. */
function* struck(sr, len, modes, puff = .3, ms = 3, dark = .4) {
  const x = seconds(sr, len); let lp = 0;
  for (const [f, a, t] of modes) { ring(x, a, TAU * f / sr, rnd(0, 1), Math.exp(-1 / (t * sr))); if (len > .15) yield; }
  for (let i = 0; i < x.length; i++) { lp += dark * (rnd(-1, 1) - lp); x[i] += lp * puff * Math.exp(-i / sr / (ms / 1000)); }
  return x;
}
/** Stone dragged over stone: band noise that catches as it goes. */
function* rubbed(sr, len, lo, hi, env) {
  const x = seconds(sr, len), a = 1 - Math.exp(-TAU * hi / sr), b = 1 - Math.exp(-TAU * lo / sr), r = 1 - Math.exp(-TAU * 55 / sr);
  let l1 = 0, l2 = 0, l3 = 0, g = 0, g2 = 0;
  for (let i = 0; i < x.length; i++) {
    l1 += a * (rnd(-1, 1) - l1); l2 += a * (l1 - l2); l3 += b * (l2 - l3);
    g += r * (rnd(-1, 1) - g); g2 += r * (g - g2);
    x[i] = (l2 - l3) * Math.max(.1, 1 + g2 * 22) * env(i / x.length);
    if (i % 4096 === 4095) yield;
  }
  return x;
}
const hump = (a, z) => p => (p < a ? Math.sin(p / a * Math.PI / 2) ** 2 : p > z ? Math.cos((p - z) / (1 - z) * Math.PI / 2) ** 2 : 1);
const add = (x, y, sr, at, k) => { const o = Math.round(at * sr); for (let i = 0; i < y.length && i + o < x.length; i++) x[i + o] += y[i] * k; return x; };

const MAKE = {
  // shell on stone: the touch under every pluck
  *tap(sr) { return [finish(yield* struck(sr, .12, [[910, .5, .012], [1730, .35, .008], [2890, .16, .005], [410, .4, .016]], .5, 2, .35), sr, { peak: .9, attack: .0006, tail: .03 })]; },
  *knock(sr) { return [finish(yield* struck(sr, .4, [[148, 1, .05], [263, .6, .036], [421, .55, .022], [760, .3, .012]], .6, 5, .12), sr, { peak: .9, attack: .001 })]; },
  *dull(sr) { return [finish(yield* struck(sr, .3, [[132, .8, .03], [207, .9, .026], [338, .8, .018]], .7, 8, .07), sr, { peak: .9, attack: .003 })]; },
  *bone(sr) { return [finish(yield* struck(sr, .1, [[1240, .5, .009], [2130, .5, .007], [3380, .28, .005], [620, .3, .01]], .5, 1.4, .5), sr, { peak: .9, attack: .0004, tail: .02 })]; },
  *seed(sr) { return [finish(yield* struck(sr, .06, [[2050, .5, .006], [3260, .3, .004], [1020, .25, .007]], .25, 1, .5), sr, { peak: .9, attack: .0005, tail: .015 })]; },
  *slide(sr) {
    const push = hump(.35, .4), x = yield* rubbed(sr, .42, 420, 1900, p => push(Math.min(1, p / .5)));
    finish(x, sr, { peak: .55, attack: .004 }); yield;
    return [finish(add(x, yield* struck(sr, .2, [[171, 1, .032], [304, .6, .022], [520, .3, .014]], .5, 4, .12), sr, .165, .55), sr, { peak: .9, attack: .004 })];
  },
  *turn(sr) {
    const click = () => struck(sr, .1, [[760, .7, .011], [1390, .5, .008], [2260, .22, .005], [330, .5, .015]], .4, 2, .35);
    const push = hump(.3, .5), x = finish(yield* rubbed(sr, .3, 700, 2600, p => push(clamp((p - .04) / .42, 0, 1))), sr, { peak: .3 }); yield;
    return [finish(add(add(x, yield* click(), sr, 0, .32), yield* click(), sr, .128, .75), sr, { peak: .9, attack: .0008 })];
  },
  // a pouring that thins out into single grains
  *sand(sr) {
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const x = seconds(sr, 1.45); let hp = 0, l1 = 0, l2 = 0, w = 0, r1 = 0, r2 = 0, a = 0, flow = 0, f = 0, odds = 0;
      const q = .93, cs = 2 * q * Math.cos(TAU * 4300 / sr);
      for (let i = 0; i < x.length; i++) {
        if (i % 32 === 0) {
          const t = i / sr, up = clamp(t / .16, 0, 1);
          a = 1 - Math.exp(-TAU * (2300 + 3600 * Math.exp(-t / .5)) / sr); flow = up * up * (3 - 2 * up) * (t < .55 ? 1 : Math.exp(-(t - .55) / .17));
          odds = (1500 * flow + 260 * Math.exp(-Math.max(0, t - .7) / .22) * up) / sr;
        }
        const n = rnd(-1, 1), drop = Math.random() < odds ? rnd(-1, 1) : 0;
        hp += .12 * (n - hp); l1 += a * (n - hp - l1); l2 += a * (l1 - l2); w += .0016 * (rnd(-1, 1) - w); f += .01 * (flow - f);
        const y = drop + cs * r1 - q * q * r2; r2 = r1; r1 = y;
        x[i] = l2 * f * (.8 + w * 9) + y * .2;
        if (i % 6000 === 5999) yield;
      }
      yield; ch.push(finish(x, sr, { peak: .9, attack: .02, tail: .2 })); yield;
    }
    return ch;
  },
  // bronze: partials that are not quite a chord, the upper ones blooming late
  *gong(sr) {
    const x = seconds(sr, 4.2);
    for (const [r, a, t, on] of [[.5, .3, 1.5, .02], [1, 1, 1.25, .012], [1.193, .3, .8, .05], [1.506, .42, .8, .06], [2.004, .46, .7, .05], [2.52, .2, .45, .1], [2.997, .2, .4, .11], [4.07, .12, .3, .13], [5.41, .07, .2, .12]])
      for (const s of [-1, 1]) {
        const w = TAU * TONIC * r * (1 + s * .0011) / sr, k = Math.exp(-1 / (t * sr)), u = Math.exp(-1 / (on * sr)), m = a * (s > 0 ? .42 : .58);
        ring(x, m, w, 0, k); yield;
        ring(x.subarray(0, Math.ceil(on * 12 * sr)), -m, w, 0, k * u); yield;      // what the late bloom leaves out
      }
    return [finish(x, sr, { peak: .9, attack: .004, tail: .5 })];
  },
  // the room: a stone hall, small, a little dark
  *hall(sr) {
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const x = seconds(sr, 1.7), gap = Math.round(sr * .011); let l1 = 0, l2 = 0, h = 0, a = 0, e = 0;
      for (let i = gap; i < x.length; i++) {
        if ((i - gap) % 32 === 0) { const t = (i - gap) / sr; a = 1 - Math.exp(-TAU * (900 + 5200 * Math.exp(-t / .28)) / sr); e = Math.exp(-t / .25) * Math.min(1, .25 + t / .03); }
        l1 += a * (rnd(-1, 1) - l1); l2 += a * (l1 - l2); h += .012 * (l2 - h);
        x[i] = (l2 - h) * e;
        if (i % SLICE === 0) yield;
      }
      for (let k = 0; k < 9; k++) { const o = Math.round(sr * (.012 + .062 * ((k + rnd(.1, .9)) / 9) ** 1.2)), s = (Math.random() < .5 ? -1 : 1) * .75 * .82 ** k; for (let j = 0; j < 12; j++) x[o + j] += s * Math.sin(Math.PI * (j + 1) / 13) ** 2; }
      const Z = sr * .3; for (let i = 0; i < Z; i++) x[x.length - 1 - i] *= i / Z;
      ch.push(x); yield;
    }
    return ch;
  },
  // wind for the zoom: pink noise whose end runs into its beginning
  *air(sr) {
    const n = Math.ceil(sr * 3.1), f = Math.ceil(sr * .2), y = new Float32Array(n + f), b = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < y.length; i++) {
      const w = rnd(-1, 1);
      b[0] = .99886 * b[0] + w * .0555179; b[1] = .99332 * b[1] + w * .0750759; b[2] = .969 * b[2] + w * .153852;
      b[3] = .8665 * b[3] + w * .3104856; b[4] = .55 * b[4] + w * .5329522; b[5] = -.7616 * b[5] - w * .016898;
      y[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * .5362) * .11; b[6] = w * .115926;
      if (i % SLICE === SLICE - 1) yield;
    }
    yield;
    const x = y.slice(0, n);
    for (let i = 0; i < f; i++) { const p = i / f * Math.PI / 2; x[i] = y[i] * Math.sin(p) + y[n + i] * Math.cos(p); }
    return [x];
  },
  // the unsteady hand on the bow: slow wavering, exactly periodic
  *waver() {
    const x = new Float32Array(8000 * 5);
    for (let h = 0; h < 11; h++) { ring(x, .3, TAU * (3 + h * 3 + Math.floor(rnd(0, 3))) / x.length, rnd(0, TAU)); yield; }
    return [x];
  },
};
for (let d = 0; d < 7; d++) {
  MAKE['lyre' + d + 'a'] = sr => pluck(sr, d, LYRE);
  MAKE['lyre' + d + 'b'] = sr => pluck(sr, d, { ...LYRE, pos: .26, soft: 2900 });
  MAKE['deep' + d] = sr => pluck(sr, d, DEEP);
}
const each = f => [0, 1, 2, 3, 4, 5, 6].map(f);
const ORDER = ['tap', ...each(d => `lyre${d}a`), 'hall', 'air', 'waver', 'knock', 'gong', ...each(d => `deep${d}`), 'slide', 'turn', 'bone', 'seed', 'dull', ...each(d => `lyre${d}b`), 'sand'];

const MAX = 28;             // voices at once; the one nearest its end makes room
const now = () => performance.now();

export class Sound {
  /** ctx: only for tests, an OfflineAudioContext to render into. */
  constructor(ctx) {
    this._on = true; this.ctx = null; this._voices = []; this._made = new Map(); this._last = {};
    this._ph = 0; this._fly = null; this._mt = -1; this._v = 0; this._note = { level: null, off: 0, n: 0 }; this._winAt = this._asked = -1e9;
    if (ctx) { this._test = true; this._build(ctx); this._get('hall'); }
  }

  get on() { return this._on; }
  set on(v) {
    this._on = !!v;
    if (!v) this.hush();
    else if (globalThis.navigator?.userActivation?.isActive) this.unlock();
  }

  unlock() {
    if (!this._on || this._dead) return;
    if (!this.ctx) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext;
      try { this._build(new C({ latencyHint: 'interactive' })); } catch { this._dead = true; this.ctx = null; return; }
      // a touch only counts as permission when the finger lifts
      const again = () => this.unlock(), kinds = ['pointerup', 'touchend', 'click', 'keydown'];
      const ran = () => { if (this.ctx.state === 'running') { this._ran = true; kinds.forEach(k => removeEventListener(k, again, true)); } };
      kinds.forEach(k => addEventListener(k, again, true)); this.ctx.addEventListener('statechange', ran); ran();
      this._queue = ORDER.slice(); this._idle();
    }
    if (this.ctx.state !== 'running') this._wake();
  }
  _wake() { this._asked = now(); this.ctx.resume().catch(() => {}); }
  /** May a sound start now? */
  _live() {
    if (!this._on || !this.ctx) return false;
    if (!this._test && this.ctx.state !== 'running') {
      if (this._ran) { if (this._voices.length > 6) return false; if (now() - this._asked > 1000) this._wake(); }
      else if (now() - this._asked > 800) return false;
    }
    if (this._hushed) { this._hushed = false; const g = this._master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1, t, .004); }
    this._stir();
    return true;
  }

  /* ---------- the room ---------- */
  _build(c) {
    this.ctx = c;
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // nothing can pass this, and below half it changes nothing
    const lid = c.createWaveShaper(), n = 2049, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); curve[i] = a < .5 ? x : Math.sign(x) * (.5 + .3 * Math.tanh((a - .5) / .3)); }
    lid.curve = curve; lid.connect(c.destination);
    this._master = gain(1, lid);
    const soft = c.createDynamicsCompressor();
    soft.threshold.value = -20; soft.knee.value = 14; soft.ratio.value = 3.2; soft.attack.value = .006; soft.release.value = .22;
    const trim = gain(.66, this._master); soft.connect(trim);      // takes back the compressor's own make-up gain
    this._near = gain(1, soft);
    this._room = gain(0, soft); this._hall = c.createConvolver(); this._hall.connect(this._room);
    this._far = gain(1, this._hall);
    this._near.connect(gain(.5, this._hall));
    this._gain = gain;
  }

  /* ---------- making things ahead of time ---------- */
  _start(key) {
    let e = this._made.get(key);
    if (!e) this._made.set(key, e = { it: MAKE[key](key === 'waver' ? 8000 : Math.min(this.ctx.sampleRate, 48000)) });
    return e;
  }
  /** One slice of work. True when the thing is ready. */
  _work(key) {
    const e = this._start(key); if (e.buf) return true;
    const r = e.it.next(); if (!r.done) return false;
    const c = this.ctx, b = c.createBuffer(r.value.length, r.value[0].length, key === 'waver' ? 8000 : Math.min(c.sampleRate, 48000));
    r.value.forEach((x, i) => b.copyToChannel(x, i)); e.buf = b; e.it = null;
    if (key === 'hall') { this._hall.buffer = b; this._room.gain.setTargetAtTime(.62, c.currentTime, .03); }
    return true;
  }
  _get(key) { while (!this._work(key)); return this._made.get(key).buf; }
  _idle() {
    const ask = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 150 }) : f => setTimeout(f, 24);
    const go = d => {
      const t0 = now(), spare = d && !d.didTimeout ? Math.min(6, d.timeRemaining() - 3) : 2;
      do { if (this._work(this._queue[0])) this._queue.shift(); } while (this._queue.length && now() - t0 < spare);
      if (this._queue.length) ask(go);
    };
    ask(go);
  }
  /** While something sounds, look now and then for what can be put away. */
  _stir() {
    this._busy = this._test ? 0 : now();
    if (this._tidy || this._test) return;
    const look = () => {
      const idle = now() - this._busy; this._tidy = 0;
      if (idle > 2500 && this._zoom && this._zoom.wired && !this._flying(this.ctx.currentTime)) { this._zoom.out.disconnect(); this._zoom.wired = false; }
      if (idle > 45000 && !this._voices.length) { this.ctx.suspend().catch(() => {}); return; }
      this._tidy = setTimeout(look, 3000);
    };
    this._tidy = setTimeout(look, 3000);
  }

  /* ---------- playing ---------- */
  /** at: seconds from now. cut: lowpass Hz. fade: seconds to die by 1/e, on top of its own decay. far: extra room. */
  _voice(key, { at = 0, gain = 1, rate = 1, pan = 0, cut = 0, fade = 0, far = 0, bend = null }) {
    const c = this.ctx, t = c.currentTime + at, buf = this._get(key), src = c.createBufferSource(), nodes = [src];
    if (this._voices.length >= MAX) this._drop(this._voices.reduce((a, b) => (b.end < a.end ? b : a)), .012);
    src.buffer = buf; src.playbackRate.value = rate;
    let n = src;
    const then = x => { n.connect(x); nodes.push(n = x); return x; };
    if (cut) { const f = then(c.createBiquadFilter()); f.type = 'lowpass'; f.Q.value = -3; f.frequency.value = Math.min(cut, c.sampleRate * .45); if (bend) f.frequency.setTargetAtTime(cut * .3, t, bend.length / 90); }
    const g = then(c.createGain()); g.gain.value = gain;
    if (fade) g.gain.setTargetAtTime(0, t, fade);
    if (pan && c.createStereoPanner) then(c.createStereoPanner()).pan.value = pan;
    n.connect(this._near);
    if (far) { const s = c.createGain(); s.gain.value = far; n.connect(s); s.connect(this._far); nodes.push(s); }
    let len = buf.duration / rate;
    if (bend) { len = bend.length / 60; src.playbackRate.setValueCurveAtTime(bend, t, len); g.gain.setTargetAtTime(0, t + len * .55, len * .07); }
    if (fade) len = Math.min(len, fade * 8);
    src.start(t); src.stop(t + len);
    const v = { src, g, t, end: t + len };
    src.onended = () => { const i = this._voices.indexOf(v); if (i >= 0) this._voices.splice(i, 1); nodes.forEach(x => x.disconnect()); };
    this._voices.push(v);
  }
  _drop(v, tc) {
    const t = this.ctx.currentTime, i = this._voices.indexOf(v); if (i >= 0) this._voices.splice(i, 1);
    if (v.t > t) v.g.gain.value = 0;                  // not begun yet
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tc);
    v.src.stop(Math.max(v.t, t) + tc * 7);
  }
  /** Note n of the endless scale. */
  _string(n, big, o = {}) {
    const deep = o.deep, key = (deep ? 'deep' : 'lyre') + mod(n, 7) + (deep ? '' : pick(['a', 'b']));
    this._voice(this._made.get(key)?.buf || deep ? key : key.slice(0, -1) + 'a', {
      ...o, gain: o.gain * rnd(.86, 1.06), rate: (o.rate || 1) * rnd(.9985, 1.0015),
      cut: (o.cut || (deep ? 2200 : 4600)) * 2 ** (-.8 * big) * rnd(.85, 1.15), fade: (o.fade || 1) * 2 ** (.55 * big),
    });
  }

  play(name, level = 0, opts) {
    if (!SOUNDS[name] || !this._live()) return;
    level = Number.isFinite(level) ? Math.round(level) : 0;
    const t = this.ctx.currentTime, gap = t - (this._last[name] ?? -1);
    if (gap < (name === 'tick' ? .045 : .028)) return;                 // the same thing twice at once is only louder
    this._last[name] = t;
    SOUNDS[name](this, level, size(level), Math.max(0, Math.floor(opts?.k) || 0), gap);
  }
  hush() {
    const t = this._time(), z = this._zoom;
    if (z && this._flying(t)) { this._cancel(z, t); this._steer(z, this._phase(t), t, true); }
    this._fly = null; this._hand = false;             // _ph is already where the flight was going
    if (!this.ctx) return;
    const g = this._master.gain;
    this._hushed = true; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .012);
    for (const v of this._voices.slice()) this._drop(v, .012);
    if (z) for (const p of [z.tone, z.breath]) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .012); }
  }

  /* ---------- zooming ---------- */
  _time() { return this.ctx ? this.ctx.currentTime : now() / 1000; }
  _flying(t) { const f = this._fly; return !!f && t < f.t0 + f.T; }
  _phase(t) {
    const f = this._fly; if (!f) return this._ph;
    return f.from + (f.to - f.from) * ease(clamp((t - f.t0) / f.T, 0, 1));
  }
  _wire() {
    const c = this.ctx; let z = this._zoom;
    if (!z) {
      if (!c.createConstantSource || !c.createStereoPanner) return null;
      const G = this._gain, steady = v => { const s = c.createConstantSource(); s.offset.value = v; s.start(); return s; };
      const loop = (key, rate, at) => { const s = c.createBufferSource(); s.buffer = this._get(key); s.loop = true; s.playbackRate.value = rate; s.start(0, at); return s; };
      z = this._zoom = { out: G(.05), f: [], b: [], x: new Float64Array(N) };
      const wave = c.createPeriodicWave(new Float32Array([0, 0, .2, .05, .05, .01]), new Float32Array([0, 1, .18, .1, 0, .02]));
      const air = G(0); loop('air', 1, 0).connect(air); z.breath = air.gain;
      const tone = steady(0); z.tone = tone.offset;
      for (let side = 0; side < 2; side++) {
        const pan = c.createStereoPanner(); pan.pan.value = side ? .42 : -.42; pan.connect(z.out);
        const live = G(.8, null); tone.connect(live);              // tone, wavering
        const w = G(.34, live.gain); loop('waver', side ? .83 : 1, side * 1.7).connect(w);
        for (let i = side; i < N; i += 2) {
          const f = steady(MID), o = c.createOscillator(), q = c.createBiquadFilter(), g = G(0), b = G(0, pan);
          o.frequency.value = 0; o.setPeriodicWave(wave); f.connect(o.frequency); o.connect(g); live.connect(g.gain); g.connect(b); o.start();
          q.type = 'bandpass'; q.Q.value = 6; q.frequency.value = 0; try { q.frequency.automationRate = 'k-rate'; } catch {}
          f.connect(q.frequency); air.connect(q); q.connect(b);
          z.f[i] = f.offset; z.b[i] = b.gain;
        }
      }
    }
    if (!z.wired) { z.out.connect(this._near); z.wired = true; }
    return z;
  }
  /** Put every voice where phase ph wants it: at once, or gliding. */
  _steer(z, ph, t, jump) {
    for (let i = 0; i < N; i++) {
      const x = spot(ph, i), f = MID * 2 ** x, b = bell(x);
      if (jump || Math.abs(x - z.x[i]) > N / 2) { z.f[i].setValueAtTime(f, t); z.b[i].setValueAtTime(b, t); }   // round the back of the circle, where it is silent
      else { z.f[i].setTargetAtTime(f, t, LAG); z.b[i].setTargetAtTime(b, t, LAG); }
      z.x[i] = x;
    }
  }
  _cancel(z, t) { for (const p of [...z.f, ...z.b]) p.cancelScheduledValues(t); }

  /** dist: how far, in log-scale units, if known. Otherwise it is worked out from ms the way the engine sets ms. */
  travel(dir, ms, dist) {
    const t = this._time(), from = this._phase(t), was = this._hand ? FALL * RATE * this._v * LAG * 1000 : 0;
    const L = dist > 0 ? dist : ms < 100 || t - this._winAt < 1.3 ? 1.5 : clamp((ms - 380) / 210, .5, 24);
    const T = Math.max(.001, ms / 1000 || 0), way = FALL * RATE * Math.sign(dir) * L;
    const midair = this._flying(t);
    this._ph = from + way; this._fly = { t0: t, T, from, to: from + way }; this._hand = false; this._mt = -1;
    if (!(ms >= 100) || !this._live()) return;
    const z = this._wire(); if (!z) return;
    if (midair) this._cancel(z, t);
    this._steer(z, from - was, t, true);
    const n = clamp(Math.ceil(T * 50), 8, 90);
    for (let j = 1; j <= n; j++) {
      const ph = from + way * ease(j / n), at = t + T * j / n;
      for (let i = 0; i < N; i++) { const x = spot(ph, i); z.f[i].linearRampToValueAtTime(MID * 2 ** x, at); z.b[i].linearRampToValueAtTime(bell(x), at); z.x[i] = x; }
    }
    const pairs = [z.tone, z.breath], m = Math.ceil(T / .04);
    for (const p of pairs) p.cancelScheduledValues(t);
    for (let j = 0; j < m; j++) { const l = loud(L / ms * pace((j + .7) / m)); pairs.forEach((p, i) => p.setTargetAtTime(l[i], t + T * j / m, .05)); }
    for (const p of pairs) p.setTargetAtTime(0, t + T, .13);
  }
  moving(v) {
    v = Number.isFinite(v) ? clamp(v, -.05, .05) : 0;
    const t = this._time(), gone = t - this._mt, dt = this._mt < 0 || gone > .25 ? .016 : Math.min(.05, gone), midair = this._flying(t);
    this._mt = t;
    if (this._fly) { this._ph = this._phase(t); this._fly = null; }       // the hand takes over
    this._ph += FALL * RATE * v * dt * 1000; this._v = v;
    const still = Math.abs(v) < STILL;
    if (still && !this._hand && !midair) return;
    if (!this._live()) return;
    const z = this._wire(); if (!z) return;
    if (midair) this._cancel(z, t);
    this._steer(z, this._ph, t, midair || !this._hand);
    this._hand = !still;
    // each call also schedules the fade that happens if no other call comes
    loud(v).forEach((l, i) => { const p = i ? z.breath : z.tone; p.cancelScheduledValues(t); p.setTargetAtTime(l, t, .045); p.setTargetAtTime(0, t + .12, .1); });
  }
}

/* ---------- the sounds: (sound, level, size, k) ---------- */
const SOUNDS = {
  // Your moves wander around the home note of the board; the answer agrees with the last one. k: the how-many-eth of a run, one step higher each time.
  place(s, level, big, k) {
    const m = s._note, f = FRIENDS[mod(home(level), 7)];
    m.off = k ? k - 1 : m.level === level ? pick([0, 0, ...f].filter(x => x !== m.off)) : 0; m.level = level; m.n = home(level) + m.off;
    s._voice('tap', { gain: .11, rate: (1 - .14 * big) * rnd(.93, 1.08), pan: rnd(-.1, .1) });
    s._string(m.n, big, { gain: .5, pan: rnd(-.14, .14) });
  },
  reply(s, level, big) {
    const n = s._note.level === level ? s._note.n : home(level);
    s._voice('tap', { gain: .1, rate: (.7 - .1 * big) * rnd(.94, 1.06), pan: .16 });
    s._string(n + pick(FRIENDS[mod(n, 7)]), big, { deep: true, gain: .5, pan: rnd(.1, .3), far: .22 });
  },
  /** One string and no other: k counts up the seven notes of the scale from the home note of the board, 0 to 13. For boards where the tune is the game. */
  string(s, level, big, k) { s._string(home(level) + k % 7, big * .5, { gain: k > 6 ? .4 : .55, rate: k > 6 ? 2 : 1, cut: 5600, pan: -.24 + .06 * (k % 7), far: .12 }); },
  slide(s, level, big, k, gap) { s._voice('slide', { gain: gap < .2 ? .15 : .24, rate: (1 - .12 * big) * rnd(.92, 1.1), pan: rnd(-.2, .2) }); },
  turn(s, level, big) { s._voice('turn', { gain: .28, rate: (1 - .12 * big) * rnd(.94, 1.08), pan: rnd(-.2, .2) }); },
  drop(s, level, big) { s._voice('knock', { gain: .34, rate: (1.06 - .14 * big) * rnd(.95, 1.05), far: .1 }); },
  no(s, level, big) { s._voice('dull', { gain: .28, rate: (1.1 - .12 * big) * rnd(.97, 1.03) }); s._voice('dull', { at: .085, gain: .17, rate: (.98 - .12 * big) * rnd(.97, 1.03) }); },
  tick(s, level, big) { s._voice('seed', { gain: .15 * rnd(.7, 1.1), rate: (1 - .15 * big) * rnd(.85, 1.2), pan: rnd(-.25, .25) }); },
  dice(s, level, big) {
    let at = 0; const n = Math.random() < .5 ? 3 : 4, side = pick([-1, 1]);
    for (let i = 0; i < n; i++) {
      s._voice('bone', { at, gain: .27 * .76 ** i * rnd(.85, 1.1), rate: (1 - .1 * big) * rnd(.84, 1.2), pan: side * (.3 - .17 * i) });
      at += rnd(.06, .125) * .84 ** i;
    }
  },
  sand(s) { s._voice('sand', { gain: .115, rate: rnd(.95, 1.05), far: .1 }); },
  clear(s, level, big, k) {      // k: one thing sets off the next (gems.js), and each is a step higher
    const n = home(level) + 2 * k, [a, b] = TRIAD[mod(n, 7)], notes = [0, a, b, 7];
    notes.forEach((o, i) => s._string(n + o, big, { at: i * .066 + rnd(0, .008), gain: [.3, .3, .32, .24][i], rate: o === 7 ? 2 : 1, cut: 5400, fade: .7, pan: -.2 + i * .13, far: .15 }));
  },
  // Each win of a cascade is one step above the last, for ever, and each brings more strings.
  win(s, level, big, k) {
    s._winAt = s.ctx.currentTime;
    const n = 2 * k - level, [a, b] = TRIAD[mod(n, 7)];
    const roll = [0, a, b, 7, 7 + a, 7 + b, 14, 14 + a].slice(0, 5 + Math.min(3, Math.ceil(k / 2)));
    const more = Math.min(k, 6) / 6, gap = .058 - .014 * more, g = .36 / (roll.length / 4) ** .4;
    s._string(n, big, { deep: true, gain: .16 + .08 * more, fade: 1.6, far: .2 });
    roll.forEach((o, i) => {
      const up = Math.floor(o / 7);
      s._string(n + o % 7, big * .5, { at: .012 + i * gap + rnd(0, .009), gain: g * [.85, .95, .5][up], rate: 2 ** up, cut: 7500, fade: (1.1 + .5 * more) * [1, .9, .8][up], pan: (i % 2 ? 1 : -1) * (.08 + .05 * i), far: .22 + .2 * more });
    });
  },
  // A gong at up to three octaves, weighted like the strings, so that it too can climb for ever.
  boon(s, level, big, k) {
    const f = SCALE[GONG[mod(k ? 2 * k - level - 1 : -level, 7)] % 7];      // from the win before it
    for (let o = -1; o < 2; o++) {
      const g = Math.exp(-.5 * ((Math.log2(f) - .45 + o) / .62) ** 2);
      if (g > .06) s._voice('gong', { gain: .2 * g, rate: f * 2 ** o * rnd(.999, 1.001), cut: 2600, fade: 1.5, far: .3 + .05 * Math.min(k, 5), pan: o * .12 });
    }
  },
  // A string let go slack.
  lose(s, level, big) {
    const n = home(level), sag = (deep, wob, len) => {
      const c = new Float32Array(Math.round(60 * len));
      for (let i = 0; i < c.length; i++) { const t = i / 60; c[i] = (1 - deep * (1 - Math.exp(-((t / .75) ** 1.5)))) * (1 + wob * Math.min(1, t / .5) * Math.sin(TAU * (5.4 * t - 1.1 * t * t))); }
      return c;
    };
    s._string(n, big, { deep: true, gain: .37, fade: 3, bend: sag(.42, .02, 1.7), cut: 2400, far: .25 });
    s._string(n + FRIENDS[mod(n, 7)].at(-1), big, { deep: true, at: .11, gain: .23, fade: 3, bend: sag(.46, .026, 1.6), cut: 2000, far: .25, pan: .2 });
  },
};

/* ---------- the Aleph: voices, a long way off ----------
   Every line that is seen brings a chord of three, sung, not struck, and each chord sits a step higher on the
   endless scale than the one before. k: 0 on the way through the skin, then the number of the line. */
SOUNDS.aleph = (s, level, big, k) => {
  const c = s.ctx, t = c.currentTime + .01, d = mod(home(level), 7), tri = TRIAD[d], steps = [0, tri[1], 7, 7 + tri[0], 7 + tri[1], 14, 14 + tri[0]], i = Math.min(k, 8) % 6;
  const chord = k ? [steps[i % 3], steps[i % 3 + 1], steps[i % 3 + 2 + (k > 4 ? 1 : 0)]] : [-7, 0], up = k ? .55 : .12, hold = k ? 1.5 : .9, down = k ? .75 : .6, end = t + up + hold + down * 6;
  const sum = c.createGain(), nodes = [sum], all = []; sum.gain.setValueAtTime(0, t); sum.gain.linearRampToValueAtTime(k ? .021 + .003 * Math.min(k, 6) : .05, t + up); sum.gain.setTargetAtTime(0, t + up + hold, down);
  const join = (a, ...to) => { for (const b of to) a.connect(b); nodes.push(a); return a; };
  const room = c.createGain(); room.gain.value = .55; join(room, s._far); const out = join(c.createGain(), s._near, room);
  for (const [hz, q, g] of [[430, .8, .55], [780, 5, 1.5], [1180, 6, 1.0], [2700, 5, .5]]) { const f = c.createBiquadFilter(), a = c.createGain(); f.type = 'bandpass'; f.frequency.value = hz * (1 - .12 * big); f.Q.value = q; a.gain.value = g; sum.connect(f); f.connect(a); a.connect(out); nodes.push(f, a); }      // a mouth, half open
  const wave = s._sung ||= c.createPeriodicWave(new Float32Array(14), Float32Array.from({ length: 14 }, (_, h) => (h ? h ** -1.15 : 0)));
  chord.forEach((o, j) => { for (const cents of [-7, 1, 8]) {
    const v = c.createOscillator(), w = c.createOscillator(), depth = c.createGain(), n = d + o; v.setPeriodicWave(wave); v.frequency.value = TONIC * SCALE[mod(n, 7)] * 2 ** Math.floor(n / 7); v.detune.value = cents + rnd(-2, 2);
    w.frequency.value = rnd(4.4, 5.6); depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(9, t + 1.4); w.connect(depth); depth.connect(v.detune);      // no two of them waver together
    const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = clamp((j - 1) * .5 + cents * .04, -.9, .9); v.connect(p); p.connect(sum); v.start(t + j * .07); w.start(t); all.push(v, w); nodes.push(v, w, depth, p);
  } });
  const rec = { src: { stop: at => { for (const v of all) try { v.stop(at); } catch { /* it has ended */ } } }, g: sum, t, end }; rec.src.stop(end);
  all[0].onended = () => { const at = s._voices.indexOf(rec); if (at >= 0) s._voices.splice(at, 1); nodes.forEach(x => x.disconnect()); };
  s._voices.push(rec);
};

/* ---------- between the floors ---------- */
// The boards that would fall, heard from far off before they do: the root of each win to come, one step above the last, as a win would play them.
SOUNDS.fuse = (s, level, big, k) => {
  for (let i = 0; i < Math.min(k, 9); i++) s._string(2 * i - level, big, { at: .25 + i * .15 + rnd(0, .012), gain: .085 * .95 ** i, cut: 2600, fade: 1.5, far: .75, pan: (i % 2 ? 1 : -1) * .06 * i });
};
// The end of a long chain: its gold comes down, a note for every board and a few more, from high up, never quite in step.
SOUNDS.feast = (s, level, big, k) => {
  const n = home(level), [a, b] = TRIAD[mod(n, 7)], tones = [0, a, b]; let at = .5;
  for (let i = 0, m = Math.min(14, 5 + k); i < m; i++) { const j = m - 1 - i; s._string(n + tones[j % 3], big * .4, { at, gain: .10 * (1 - .4 * i / m), rate: 2 ** (1 + (j / 6 | 0)), cut: 7500, fade: 1.6, far: .7, pan: rnd(-.45, .45) }); at += .13 + .05 * i / m * 6 + rnd(0, .07); }
};
// A lost board comes back: the slack string of its loss is drawn tight again.
SOUNDS.risen = (s, level, big) => {
  const n = home(level), draw = (from, len) => { const c = new Float32Array(Math.round(60 * len)); for (let i = 0; i < c.length; i++) { const t = i / 60; c[i] = 1 - from * Math.exp(-((t / .34) ** 1.7)) * (1 + .03 * Math.sin(TAU * 6 * t)); } return c; };
  s._string(n, big, { deep: true, gain: .34, fade: 2.4, bend: draw(.44, 1.2), cut: 3200, far: .25 }); s._string(n + TRIAD[mod(n, 7)][1], big, { at: .16, gain: .24, fade: 2.2, bend: draw(.36, 1.1), cut: 4200, far: .3, pan: -.2 });
  s._string(n + 7, big * .5, { at: .62, gain: .2, rate: 2, cut: 6000, fade: 1.4, far: .35, pan: .2 });
};
// The board that could not be finished can be now: a bolt, and the way stands open.
SOUNDS.open = (s, level, big) => {
  const n = home(level), [a, b] = TRIAD[mod(n, 7)]; s._voice('knock', { gain: .3, rate: .8 - .1 * big, far: .2 }); s._voice('tap', { at: .09, gain: .16, rate: .7 });
  [0, b, 7, 7 + a].forEach((o, i) => s._string(n + o % 7, big * .6, { at: .2 + i * .1, gain: .2, rate: 2 ** Math.floor(o / 7), cut: 6000, fade: 1.3, far: .35, pan: -.18 + .12 * i }));
};
// A pane of glass set over a cell.
SOUNDS.glass = (s, level, big, k, gap) => {
  const n = home(level), all = [0, ...TRIAD[mod(n, 7)]]; s._voice('seed', { gain: .05, rate: 1.7 * rnd(.94, 1.06), far: .2 }); if (gap > .07) s._string(n + all[k % 3], big * .4, { gain: .055, rate: 2, cut: 7000, fade: .7, far: .5, pan: rnd(-.2, .2) });
};

/* ---------- the well ---------- */
// A lamp goes out: a breath, the wick, and one low string under it. k: how many still burn; the fewer, the lower.
SOUNDS.out = (s, level, big, k) => {
  const low = Math.max(0, 2 - k), n = home(level) - 2 * low; s._voice('slide', { at: .10, gain: .20, rate: .52, cut: 1500, fade: .16, far: .35 }); s._voice('seed', { at: .30, gain: .06, rate: .6, far: .4 }); s._voice('seed', { at: .39, gain: .04, rate: .52, far: .4 });
  s._string(n, big, { deep: true, at: .34, gain: .26 + .05 * low, rate: k ? 1 : .5, cut: 900, fade: 2.2 + .8 * low, far: .5 });
};
// A gift: clay set down, and an open chord that is not finished yet.
SOUNDS.gift = (s, level, big) => {
  const n = home(level), [a, b] = TRIAD[mod(n, 7)]; s._voice('knock', { gain: .16, rate: 1.3, far: .15 }); s._voice('tap', { at: .05, gain: .10, rate: .9, pan: .1 });
  [0, b, 7 + a, 14].forEach((o, i) => s._string(n + o % 7, big * .5, { at: .10 + i * .115 + rnd(0, .01), gain: [.26, .22, .19, .11][i], rate: 2 ** Math.floor(o / 7), cut: 6200, fade: 1.7, far: .4, pan: -.24 + .16 * i }));
};
// The last light is out: everything lets go, from the top down, and what is left is very low.
SOUNDS.dark = (s, level, big) => {
  const n = home(level), [a, b] = TRIAD[mod(n, 7)], sink = (deep, len) => { const c = new Float32Array(Math.round(60 * len)); for (let i = 0; i < c.length; i++) c[i] = 1 - deep * (1 - Math.exp(-((i / 60 / 1.3) ** 1.6))); return c; };
  s._voice('slide', { gain: .24, rate: .4, cut: 1100, fade: .4, far: .5 }); [[7 + a, 0, .16], [b, .22, .2], [0, .5, .3]].forEach(([o, at, gain], i) => s._string(n + o % 7, big, { deep: i > 0, at, gain, rate: 2 ** Math.floor(o / 7), bend: sink(.34 + .06 * i, 2.4), cut: 2200 - 500 * i, fade: 3.4, far: .55, pan: .22 - .2 * i }));
  s._voice('gong', { at: 1.15, gain: .17, rate: .42, cut: 520, fade: 2.6, far: .7 }); s._string(n, big, { deep: true, at: 1.2, gain: .30, rate: .5, cut: 620, fade: 3.4, far: .6 });
};
// The tablet is set into its place: stone on stone, a gong, and then the whole circle of strings, up and over.
SOUNDS.tablet = (s, level, big) => {
  const n = home(level), [a, b] = TRIAD[mod(n, 7)], f = SCALE[mod(n, 7)]; s._voice('knock', { gain: .42, rate: .62, far: .3 }); s._voice('dull', { at: .02, gain: .22, rate: .7 });
  for (const [o, g] of [[.5, .13], [1, .17], [2, .06]]) s._voice('gong', { at: .06, gain: g, rate: f * o * rnd(.999, 1.001), cut: 3200, fade: 3, far: .6, pan: (o - 1) * .2 });
  [0, a, b, 7, 7 + a, 7 + b, 14, 14 + a, 14 + b, 21].forEach((o, i) => s._string(n + o % 7, big * .4, { at: .42 + i * .085 + rnd(0, .008), gain: .24 * [1, .85, .5, .3][Math.floor(o / 7)], rate: 2 ** Math.floor(o / 7), cut: 7500, fade: 2.1, far: .5, pan: Math.sin(i * 1.3) * .34 }));
};
