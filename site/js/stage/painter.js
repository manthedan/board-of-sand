// The small pictures: each little board is worked out on the main thread, written down stroke by stroke, and painted by
// a second one. Painting a board, reading it back and making its smaller versions takes longer than a phone has to
// spare in a frame of flight. Where there is no second thread the same strokes are painted here, to the same picture.
import { text } from '../lib.js';

export const PIC = 256;
const DO = ['fill', 'clip', 'fillText', 'roundRect', 'setLineDash', 'save', 'restore', 'beginPath', 'closePath', 'stroke', 'setTransform', 'translate', 'rotate', 'scale', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'arcTo', 'ellipse', 'rect', 'fillRect', 'strokeRect', 'clearRect'];
const SET = ['fillStyle', 'strokeStyle', 'lineCap', 'lineJoin', 'font', 'textAlign', 'textBaseline', 'lineWidth', 'lineDashOffset', 'miterLimit', 'globalAlpha'], WORDS = 7;      // the first seven are words, the others numbers

/** Stands in for a 2D context, and writes down what it is told: which stroke, how many numbers, the numbers. A word is written as its place in a list. */
class Pen {
  constructor() { this.n = new Float64Array(8192); this.room = 8128; this.px = 1; this.words = []; this.known = new Map(); this.start(); }
  start() { this.end = 0; this.wrote = false; this.a = 1; this.kept = []; }
  word(w) { let i = this.known.get(w); if (i === undefined) { this.known.set(w, i = this.words.length); this.words.push(w); } return i; }
  /** There is always room for one more stroke of up to 62 numbers. */
  more() { const n = this.n; this.n = new Float64Array(n.length * 2); this.n.set(n); this.room = this.n.length - 64; }
  put(k, a) {
    while (this.end + a.length + 16 > this.room) this.more(); const n = this.n; let i = this.end;
    n[i++] = k; const at = i++; for (const x of a) if (x === undefined) break; else if (typeof x === 'string') n[i++] = this.word(x); else if (typeof x === 'object') for (const y of x) n[i++] = y; else n[i++] = x; n[at] = i - at - 1; this.end = i;
  }
  five(k, a, b, c, d, e) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 5; n[i + 2] = a; n[i + 3] = b; n[i + 4] = c; n[i + 5] = d; n[i + 6] = e; if ((this.end = i + 7) > this.room) this.more(); }
  /** One word or one number for a property. */
  one(k, x) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 1; n[i + 2] = typeof x === 'string' ? this.word(x) : x; if ((this.end = i + 3) > this.room) this.more(); }
  /** Only this is ever read back. */
  get globalAlpha() { return this.a; }
  set globalAlpha(a) { if (a >= 0 && a <= 1) { this.a = a; this.one(ALPHA, a); } }
}
const ALPHA = 64 + SET.indexOf('globalAlpha');
/** What each stroke needs is known by its name: how many numbers. So each gets a writer of its own that puts them straight in their places. Only the few that come in several shapes are looked at one by one (put). */
const WRITE = {
  0: k => function () { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 0; if ((this.end = i + 2) > this.room) this.more(); },
  1: k => function (a) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 1; n[i + 2] = a; if ((this.end = i + 3) > this.room) this.more(); },
  2: k => function (a, b) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 2; n[i + 2] = a; n[i + 3] = b; if ((this.end = i + 4) > this.room) this.more(); },
  4: k => function (a, b, c, d) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 4; n[i + 2] = a; n[i + 3] = b; n[i + 4] = c; n[i + 5] = d; if ((this.end = i + 6) > this.room) this.more(); },
  6: k => function (a, b, c, d, e, f) { const n = this.n, i = this.end; n[i] = k; n[i + 1] = 6; n[i + 2] = a; n[i + 3] = b; n[i + 4] = c; n[i + 5] = d; n[i + 6] = e; n[i + 7] = f; if ((this.end = i + 8) > this.room) this.more(); },
}, MANY = { stroke: 0, beginPath: 0, closePath: 0, rotate: 1, moveTo: 2, lineTo: 2, translate: 2, scale: 2, quadraticCurveTo: 4, rect: 4, fillRect: 4, strokeRect: 4, clearRect: 4, setTransform: 6, bezierCurveTo: 6 };
DO.forEach((name, k) => {
  const none = WRITE[0](k), any = function (...a) { this.put(k, a); };
  Pen.prototype[name] = WRITE[MANY[name]]?.(k) || {
    save() { this.kept.push(this.a); none.call(this); }, restore() { if (this.kept.length) this.a = this.kept.pop(); none.call(this); },
    fill(rule) { rule === undefined ? none.call(this) : this.put(k, [rule]); }, fillText(...a) { this.wrote = true; this.put(k, a); },
    roundRect(x, y, w, h, r) { if (typeof r === 'number') this.five(k, x, y, w, h, r); else this.put(k, [x, y, w, h, r]); }, arc(x, y, r, a, b, back) { if (back === undefined) this.five(k, x, y, r, a, b); else this.put(k, [x, y, r, a, b, back]); },
  }[name] || any;
});
SET.forEach((name, k) => { if (name !== 'globalAlpha') Object.defineProperty(Pen.prototype, name, { set(x) { this.one(64 + k, x); } }); });

/* ---------- these four also run in the second thread, and must need nothing from outside but DO, SET, WORDS and PIC ---------- */
/** Do what was written. */
function play(g, n, end, words) {
  for (let i = 0; i < end;) {
    const k = n[i], c = n[i + 1], o = i + 2; i = o + c; if (k >= 64) { g[SET[k - 64]] = k - 64 < WORDS ? words[n[o]] : n[o]; continue; } const f = DO[k];
    if (k < 5) {
      if (k === 2) c < 4 ? g.fillText(words[n[o]], n[o + 1], n[o + 2]) : g.fillText(words[n[o]], n[o + 1], n[o + 2], n[o + 3]);
      else if (k === 3) g.roundRect(n[o], n[o + 1], n[o + 2], n[o + 3], c === 5 ? n[o + 4] : [...n.subarray(o + 4, i)]); else if (k === 4) g.setLineDash([...n.subarray(o, i)]); else c ? g[f](words[n[o]]) : g[f]();
    } else switch (c) {
      case 0: g[f](); break; case 1: g[f](n[o]); break; case 2: g[f](n[o], n[o + 1]); break; case 3: g[f](n[o], n[o + 1], n[o + 2]); break; case 4: g[f](n[o], n[o + 1], n[o + 2], n[o + 3]); break; case 5: g[f](n[o], n[o + 1], n[o + 2], n[o + 3], n[o + 4]); break;
      case 6: g[f](n[o], n[o + 1], n[o + 2], n[o + 3], n[o + 4], n[o + 5]); break; default: g[f](...n.subarray(o, i));
    }
  }
}
/** The smaller versions of a picture, one behind the other, down to a single point. (gl.generateMipmap would do those of all other pictures again.) */
function shrink(a) {
  const all = new Uint32Array((PIC * PIC - 1) / 3), E = 0xff00ff; for (let n = PIC, at = 0; n > 1;) {
    const m = n >> 1, b = all.subarray(at, at += m * m);      // four points become one; two of a point's four bytes are added at a time
    for (let y = 0, o = 0; y < m; y++) for (let x = 0, i = y * 2 * n; x < m; x++, i += 2, o++) {
      const p = a[i], q = a[i + 1], r = a[i + n], s = a[i + n + 1];
      b[o] = ((p & E) + (q & E) + (r & E) + (s & E) + 0x20002 >>> 2 & E) | ((p >>> 8 & E) + (q >>> 8 & E) + (r >>> 8 & E) + (s >>> 8 & E) + 0x20002 >>> 2 & E) << 8;
    }
    a = b; n = m;
  }
  return all;
}
function easel() { return (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(PIC, PIC) : Object.assign(document.createElement('canvas'), { width: PIC, height: PIC })).getContext('2d', { willReadFrequently: true }); }
function paint(g, n, end, words) { play(g, n, end, words); const a = new Uint32Array(g.getImageData(0, 0, PIC, PIC).data.buffer); return [a, shrink(a)]; }

/** The second thread's own part. */
function work() {
  const g = easel(), words = []; let hand = 'Piazzolla';
  onmessage = async ({ data: { id, n, news, face } }) => {
    if (face) hand = 'P' + id; words.push(...news); words.forEach((w, i) => { if (face || i >= words.length - news.length) words[i] = w.replace(/Piazzolla|P\d+/, hand); });      // a new name for each file: once a name has been looked for in vain, the browser never looks again
    if (face) try { const f = new FontFace(hand, typeof face === 'string' ? `url("${face}")` : face, { weight: '400 800' }); fonts.add(f); await f.load(); } catch { /* then its writing will not look like ours */ }
    const p = paint(g, n, n.length, words); postMessage({ id, p }, p.map(a => a.buffer));
  };
  postMessage({ id: 0 });
}

export class Painter {
  constructor() {
    this.pen = new Pen(); this.out = new Map(); this.tests = new Map(); this.id = this.told = this.heard = 0; this.up = this.writes = false;      // out: the pictures the other thread is working on
    try {
      const url = URL.createObjectURL(new Blob([`const PIC = ${PIC}, WORDS = ${WORDS}, DO = ${JSON.stringify(DO)}, SET = ${JSON.stringify(SET)};\n${[play, shrink, easel, paint].join('\n')}\n(${work})();`], { type: 'text/javascript' })), w = this.w = new Worker(url);
      w.onmessage = ({ data: { id, p } }) => { if (!id) { URL.revokeObjectURL(url); this.up = true; this.learn(); return; } this.heard = performance.now(); const l = this.out.has(id) ? this.out : this.tests, then = l.get(id); l.delete(id); then?.(...p); }; w.onerror = e => { e.preventDefault(); this.lose(); };
    } catch { this.w = null; }
  }
  /** Enough given out for now: what is asked for later may matter more. */
  get full() { return this.out.size > 15; }
  /** Paint what the pen has written, then call then(big, small). */
  paint(then) { const { n, end, words, wrote } = this.pen; if (!this.up || wrote && !this.writes) then(...paint(this.g ||= easel(), n, end, words)); else this.send(n.slice(0, end), then); }
  send(n, then, face) { if (!this.out.size) this.heard = performance.now(); const id = ++this.id, news = this.pen.words.slice(this.told); this.told = this.pen.words.length; (face === undefined ? this.out : this.tests).set(id, then); this.w.postMessage({ id, n, news, face }, [n.buffer]); }
  /** The other thread has no letters of its own. It is given the files this page has loaded, one after another, until it writes exactly as we do; if it never does, boards with writing on them are painted here. */
  async learn() {
    await document.fonts.load('700 40px Piazzolla', '0123456789').catch(() => 0); const pen = this.pen, files = performance.getEntriesByType('resource').map(e => e.name).filter(u => /piazzolla.*\.woff2/i.test(u));
    for (const file of [null, ...files]) {
      const face = file && await fetch(file).then(r => (r.ok ? r.arrayBuffer() : file), () => file);      // the letters themselves, not their address: not every browser lets that thread fetch what is kept here for a day without a network
      if (!this.up) return; pen.start(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, PIC, PIC); pen.px = 1; [[700, 12], [800, 21], [700, 44], [800, 90]].forEach(([weight, size], i) => text(pen, '0123456789', 128, 20 + i * 56, size, '#ece4d3', { weight }));
      const n = pen.n.slice(0, pen.end), ours = paint(this.g ||= easel(), n, n.length, pen.words)[0], theirs = await new Promise(r => this.send(n, r, face)); if (ours.every((x, i) => x === theirs[i])) { this.writes = true; return; }
    }
  }
  /** Has it fallen silent? Then from now on we paint ourselves. */
  mind() { if (this.out.size && performance.now() - this.heard > 4000) this.lose(); }
  lose() { this.w?.terminate(); this.w = null; this.up = false; this.out.clear(); this.lost?.(); }
}
