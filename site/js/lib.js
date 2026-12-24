// Shared kit: random numbers, minerals, matrices, inlay drawing.
// Every board is drawn in a 1000 x 1000 space. See SPEC.md.

export const B = 1000;
/** Something to paint on that nobody sees. Older browsers only have the kind that could be shown. */
export const sheet = (w, h) => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));

/* ---------- numbers ---------- */
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - t) ** 3;
export const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return h1 >>> 0;
}

export class Rng {
  constructor(seed) { this.a = (typeof seed === 'number' ? seed : hash(String(seed))) >>> 0; }
  /** float in [0,1) */
  f() {
    let t = (this.a = (this.a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** integer in [0,n) */
  int(n) { return Math.floor(this.f() * n); }
  /** integer in [a,b] */
  range(a, b) { return a + this.int(b - a + 1); }
  chance(p) { return this.f() < p; }
  pick(arr) { return arr[this.int(arr.length)]; }
  /** shuffles in place and returns the array */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = this.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
}

/* ---------- 2D affine matrices [a,b,c,d,e,f], as in canvas ---------- */
export const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const inv = m => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d,
    (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const scaleOf = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/* ---------- colour (mixing happens in OKLab) ---------- */
const memo = new Map();
const lin = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const gam = c => (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
export function lab(hex) {
  let v = memo.get(hex);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16);
  const r = lin((n >> 16) / 255), g = lin(((n >> 8) & 255) / 255), b = lin((n & 255) / 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  v = [.2104542553 * l + .793617785 * m - .0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
    .0259040371 * l + .7827717662 * m - .808675766 * s];
  memo.set(hex, v);
  return v;
}
function unlab([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
  const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
  const s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  const ch = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  return '#' + ch.map(c => Math.round(255 * clamp(gam(clamp(c)))).toString(16).padStart(2, '0')).join('');
}
const memoMix = new Map();
/** What has been asked about a colour, by the colour first and then by the number as it is: writing a number out as text for the longer name takes longer than all the rest. */
const mixes = new Map(), shades = new Map(), under = (m, k) => { let v = m.get(k); if (!v) m.set(k, v = new Map()); return v; }; let asked = 0;
const forget = () => { asked = 0; mixes.clear(); shades.clear(); }, kept = (l, x, v) => { if (++asked > 20000) forget(); l.set(x, v); return v; };
/** mix(a,b,t): t=0 gives a, t=1 gives b. Hex in, hex out. */
export function mix(a, b, t) { const l = under(under(mixes, a), b); return l.get(t) || kept(l, t, mixed(a, b, t)); }
function mixed(a, b, t) {
  const k = a + b + t.toFixed(3);
  let v = memoMix.get(k);
  if (!v) {
    const p = lab(a), q = lab(b);
    v = unlab([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]);
    if (memoMix.size > 20000) { memoMix.clear(); forget(); }      // both or neither: numbers a thousandth apart share the answer of whichever came first
    memoMix.set(k, v);
  }
  return v;
}
/** shade(c, d): lighten (d>0) or darken (d<0) by d in OKLab lightness, e.g. .06 */
export function shade(c, d) { const l = under(shades, c); return l.get(d) || kept(l, d, shaded(c, d)); }
function shaded(c, d) {
  const k = c + 's' + d.toFixed(3);
  let v = memoMix.get(k);
  if (!v) { const p = lab(c); v = unlab([clamp(p[0] + d), p[1], p[2]]); memoMix.set(k, v); }
  return v;
}

/** The minerals. Every colour on every board comes from these. */
export const M = {
  bitumen: '#17120f', shell: '#ece4d3', lapis: '#24499f', carnelian: '#bb3b25',
  gold: '#dda53a', malachite: '#2b7f5c', turquoise: '#43a39d', amethyst: '#6f519c',
  jasper: '#d5712e', slate: '#4b5567', rose: '#cf858b',
};

const palMemo = new Map();
/** Palette for a board that sits in a cell of colour `tint`. */
export function palette(tint) {
  let p = palMemo.get(tint);
  if (p) return p;
  const asked = tint; let [L, a, b] = lab(tint);
  if (L < .33) {              // boards within dark cells within dark cells must not fade to black
    const k = Math.min(2.2, .33 / Math.max(L, .1)); L = .33; a *= k; b *= k; tint = unlab([L, a, b]);
  }
  const dark = L < .64;
  const near = (hex, d) => { const q = lab(hex); return Math.hypot(q[1] - a, q[2] - b) < d; };
  const reddish = near(M.carnelian, .1) || near(M.jasper, .06);
  const golden = near(M.gold, .07);
  p = {
    tint, dark,
    bg: mix(tint, M.bitumen, dark ? .66 : .74),        // the tray: frame and gaps
    cell: tint,                                         // a tile
    cell2: shade(tint, dark ? .055 : -.06),             // its slightly different neighbour
    alt: mix(tint, dark ? M.shell : M.lapis, dark ? .72 : .62), // strongly contrasting tile
    sunk: mix(tint, M.bitumen, dark ? .42 : .3),        // a hollow, an empty or covered cell
    ink: dark ? M.shell : M.bitumen,                    // text and line art on `cell`
    soft: mix(dark ? M.shell : M.bitumen, tint, .5),    // quieter ink
    me: dark ? M.shell : shade(M.lapis, -.03),          // the player's pieces
    foe: reddish ? M.bitumen : M.carnelian,             // the opponent's pieces
    meRim: dark ? mix(M.shell, M.bitumen, .75) : M.shell,
    foeRim: reddish ? mix(M.shell, M.bitumen, .25) : mix(M.carnelian, M.bitumen, .7),
    accent: golden ? M.lapis : M.gold,                  // goals, targets, the thing to look at
  };
  palMemo.set(asked, p);
  return p;
}

/* ---------- drawing ----------
   g is a CanvasRenderingContext2D. g.px = device pixels per unit of the
   current space, so helpers can drop detail too small to see. */

/** Is something `size` units wide worth drawing in detail? */
export const fine = (g, size, min = 9) => size * g.px > min;

/** Run fn with alpha multiplied in. Never assign g.globalAlpha directly. */
export function fade(g, a, fn) {
  if (a <= .004) return;
  const o = g.globalAlpha;
  g.globalAlpha = o * a;
  fn();
  g.globalAlpha = o;
}

/** Path of a rounded rect. */
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** One inlaid tile. `key` (any number) gives each stone its own slight shade. */
export function tile(g, x, y, w, h, color, key = 0, r = Math.min(w, h) * .05) {
  const c = shade(color, (((Math.imul(key + 11, 2654435761) >>> 0) % 1000) / 1000 - .5) * .036);
  g.fillStyle = c;
  if (g.carve) { rr(g, x, y, w, h, r); g.fill(); return; }
  if (!fine(g, Math.min(w, h), 6)) { g.fillRect(x, y, w, h); return; }
  rr(g, x, y, w, h, r); g.fill();
  if (fine(g, Math.min(w, h), 34)) {           // a worn, lighter top edge
    const t = Math.min(w, h) * .022;
    g.fillStyle = shade(c, .05);
    g.beginPath(); g.roundRect(x + r * .6, y + t * .8, w - r * 1.2, t, t / 2); g.fill();
    g.fillStyle = shade(c, -.05);
    g.beginPath(); g.roundRect(x + r * .6, y + h - t * 1.8, w - r * 1.2, t, t / 2); g.fill();
  }
}

export function disc(g, x, y, r, color) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
export function ring(g, x, y, r, w, color) {
  g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
export function line(g, pts, w, color, cap = 'round') {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}
export function poly(g, pts, color) {
  g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}

/** A playing piece: inlaid disc with a rim and an inner ring. */
export function piece(g, x, y, r, color, rim) {
  disc(g, x, y, r, rim);
  disc(g, x, y, r * .87, color);
  if (fine(g, r, 12)) ring(g, x, y, r * .56, r * .07, mix(color, rim, .45));
}

/** The rosette of Ur: marks goals and special cells. */
export function rosette(g, x, y, r, color, heart) {
  if (!fine(g, r, 4)) { disc(g, x, y, r * .8, color); return; }
  g.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    g.beginPath();
    g.moveTo(x + c * r * .2, y + s * r * .2);
    g.quadraticCurveTo(x + Math.cos(a - .42) * r * .8, y + Math.sin(a - .42) * r * .8, x + c * r, y + s * r);
    g.quadraticCurveTo(x + Math.cos(a + .42) * r * .8, y + Math.sin(a + .42) * r * .8, x + c * r * .2, y + s * r * .2);
    g.fill();
  }
  disc(g, x, y, r * .2, heart || color);
}

export const FONT = 'Piazzolla, "Iowan Old Style", Georgia, serif';
/** Centred text (o.align: 'left' | 'right' to change). `size` is the font size in units. */
export function text(g, str, x, y, size, color, o = {}) {
  const px = size * g.px;
  if (px < 3.5 || px > 1600) return;
  g.font = `${o.weight || 700} ${size}px ${FONT}`;
  g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = color;
  g.fillText(str, x, y + size * .335, o.max);
}

/** Pops the frame every board stands in. Call it first in base(). */
export function tray(g, pal) {
  g.fillStyle = pal.bg; g.fillRect(0, 0, B, B);
  if (g.px * B > 260) {
    g.strokeStyle = mix(pal.bg, pal.tint, .45); g.lineWidth = 5;
    g.strokeRect(13, 13, B - 26, B - 26);
  }
}

/** Square grid geometry inside the frame. grid(8) -> {n, s, at(c,r), cellAt(x,y)} */
export function grid(cols, rows = cols, pad = 40) {
  const s = (B - 2 * pad) / Math.max(cols, rows);
  const ox = (B - s * cols) / 2, oy = (B - s * rows) / 2;
  return {
    cols, rows, s, ox, oy,
    at: (c, r) => [ox + c * s, oy + r * s],
    cellAt(x, y) {
      const c = Math.floor((x - ox) / s), r = Math.floor((y - oy) / s);
      return c >= 0 && r >= 0 && c < cols && r < rows ? [c, r] : null;
    },
  };
}
