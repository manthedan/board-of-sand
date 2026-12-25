// A page without a browser: the real main.js, engine.js, world.js and games, on a clock that runs when told to.
// Pretended here: the DOM (elements that remember), storage, the clock. Left out: painting, sound, the 3D stage
// (which overrides only how things look and how the camera glides). Needs node --experimental-vm-modules.
import vm from 'node:vm'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = process.env.SITE || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../site/js'), src = new Map(), shared = new Map();
const read = f => src.get(f) || src.set(f, fs.readFileSync(f, 'utf8')).get(f);
export const { GAMES, FIRST = Object.keys(GAMES) } = await import(pathToFileURL(path.join(root, 'games/index.js')));

export class Storage { constructor(o = {}) { this.o = { ...o }; this.refuse = false; this.hits = 0; } getItem(k) { return k in this.o ? this.o[k] : null; } setItem(k, v) { if (this.refuse) { this.hits++; throw Error('QuotaExceededError'); } this.o[k] = String(v); } removeItem(k) { delete this.o[k]; } copy() { return new Storage(this.o); } }

class Node_ {
  constructor(tag, id) {
    this.tagName = tag.toUpperCase(); this.id = id || ''; this.on = {}; this.kids = []; this.attr = {}; this.text = ''; this.hidden = false; this.open = false; const c = new Set();
    this.classList = { add: (...a) => a.forEach(x => c.add(x)), remove: (...a) => a.forEach(x => c.delete(x)), contains: x => c.has(x), toggle: (x, f = !c.has(x)) => (f ? c.add(x) : c.delete(x), f), all: c };
    this.style = { setProperty() {}, removeProperty() {} }; this.dataset = {};
  }
  get textContent() { return this.text + this.kids.map(k => (typeof k === 'string' ? k : k.textContent)).join(''); } set textContent(t) { this.text = String(t); this.kids = []; }
  addEventListener(t, f) { (this.on[t] ||= []).push(f); } removeEventListener() {}
  fire(t, e = {}) { const ev = { type: t, target: this, preventDefault() { this.stopped = true; }, stopPropagation() {}, ...e }; for (const f of this.on[t] || []) f(ev); this['on' + t]?.(ev); return ev; }
  click() { this.fire('click'); } append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.text = ''; this.kids = k; } setAttribute(k, v) { this.attr[k] = String(v); } getAttribute(k) { return this.attr[k] ?? null; }
  focus() {} blur() {} setPointerCapture() {} showModal() { this.open = true; } close() { this.open = false; } remove() {} querySelector() { return new Node_('x'); } querySelectorAll() { return []; } getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10 }; }
  getContext(k) { return k === '2d' ? brush() : null; }
}
const brush = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => brush()), set: (t, k, v) => ((t[k] = v), true) });

export class Page {
  static async open(o = {}) { const p = new Page(o); await p.load(); return p; }
  constructor({ storage = new Storage(), hash = '', w = 1440, h = 900, at = 1.7e12, reduced = false, random = 7 }) {
    this.storage = storage; this.t = 0; this.t0 = at; this.timers = new Map(); this.frames = []; this.ids = 0; this.errors = []; this.els = new Map(); this.dead = false; let r = random; this.w = w; this.h = h;
    const self = this, win = (this.win = new Node_('window')), body = new Node_('body'); ['opening', 'dark'].forEach(c => body.classList.add(c));
    const doc = new Node_('document'); Object.assign(doc, { body, hidden: false, activeElement: null, documentElement: new Node_('html'), getElementById: id => id === 'nl-badge-frame' ? null : self.el(id), createElement: t => new Node_(t), querySelector: () => self.el('.here'), fonts: { load: () => Promise.resolve([]), ready: Promise.resolve() } });
    const math = Object.create(null); for (const k of Object.getOwnPropertyNames(Math)) math[k] = Math[k]; math.random = () => (r = (r * 48271) % 2147483647) / 2147483647;
    const loc = (this.location = { hash, search: '', reload() { self.wants = 'reload'; }, replace(x) { loc.hash = x; } });
    this.doc = doc; class D extends Date { constructor(...a) { super(...(a.length ? a : [self.t0 + self.t])); } static now() { return self.t0 + self.t; } }
    const g = { document: doc, location: loc, localStorage: storage, performance: { now: () => self.t }, Date: D, Math: math, console: { ...console, error: (...a) => self.errors.push(a.map(x => x?.stack || String(x)).join(' ')) }, URL, TextDecoder, structuredClone,
      requestAnimationFrame: f => (self.frames.push(f), ++self.ids), cancelAnimationFrame() {}, setTimeout: (f, ms = 0) => (self.timers.set(++self.ids, { at: self.t + ms, f }), self.ids), clearTimeout: id => self.timers.delete(id),
      matchMedia: q => ({ matches: /reduce/.test(q) && reduced, addEventListener() {} }), innerWidth: w, innerHeight: h, devicePixelRatio: 1, screen: { width: w, height: h }, addEventListener: (t, f) => win.addEventListener(t, f), removeEventListener() {},
      OffscreenCanvas: globalThis.OffscreenCanvas ||= class { constructor(a, b) { this.width = a; this.height = b; } getContext() { return brush(); } }, navigator: {}, ResizeObserver: class { observe() {} disconnect() {} }, MutationObserver: class { observe() {} disconnect() {} }, DOMMatrix: class { constructor() { return brush(); } }, Path2D: class { constructor() { return brush(); } } };
    this.global = g; g.window = g.globalThis = g; this.ctx = vm.createContext(g);
  }
  el(id) { if (!this.els.has(id)) { const e = new Node_(id === 'book' ? 'dialog' : ['begin', 'climb', 'fall', 'hint', 'deal', 'atlas', 'sound', 'book-close'].includes(id) ? 'button' : 'div', id); if (id === 'title') e.hidden = true; this.els.set(id, e); } return this.els.get(id); }
  async load() {
    const made = new Map(), get = async f => {
      if (made.has(f)) return made.get(f); const rel = path.relative(root, f); let m;
      if (rel === 'stage/stage.js') m = new vm.SyntheticModule(['Stage'], function () { this.setExport('Stage', class {}); }, { context: this.ctx });
      else if (rel === 'lib.js' || rel.startsWith('games/')) { const ns = shared.get(f) || shared.set(f, await import(pathToFileURL(f))).get(f), k = Object.keys(ns); m = new vm.SyntheticModule(k, function () { k.forEach(x => this.setExport(x, ns[x])); }, { context: this.ctx }); }
      else m = new vm.SourceTextModule(read(f), { context: this.ctx, identifier: f });
      made.set(f, m); return m;
    }, main = await get(path.join(root, 'main.js'));
    await main.link((s, from) => get(path.resolve(path.dirname(from.identifier), s))); await main.evaluate();
    this.e.render = () => { const c = this.at; this.e.layout(c, c.v.tint); };      // a frame lays the board out, and so keeps time going while a piece still moves
    await this.drain();
  }
  get e() { return this.global.sand.engine; } get world() { return this.global.sand.world; } get mem() { return this.global.sand.mem; } get at() { return this.e.cam.place.core; }
  async drain() { for (let i = 0; i < 12; i++) await null; }
  /** Let time pass, a frame at a time. */
  async run(ms, dt = 25) {
    for (const end = this.t + ms; this.t < end - 1e-6 && !this.dead;) {
      this.t = Math.min(end, this.t + dt); for (const [id, x] of [...this.timers].sort((a, b) => a[1].at - b[1].at)) if (x.at <= this.t && this.timers.delete(id)) this.call(x.f);
      const f = this.frames; this.frames = []; for (const x of f) this.call(() => x(this.t)); await this.drain(); if (this.wants) { this.close(); return; }
    }
  }
  call(f) { try { f(); } catch (e) { this.errors.push(e.stack || String(e)); } }
  async until(f, max = 30000, dt = 25) { const t = this.t; while (!f() && this.t - t < max && !this.dead) await this.run(dt, dt); return f(); }
  get quiet() { return this.e.settled && !this.e.lock && !this.e.cam.slot; }
  /** The page goes away: politely (the browser says so), or not (a crash, a flat battery). */
  close(polite = true) { if (this.dead) return this.storage; if (polite) this.call(() => this.win.fire('pagehide')); this.dead = true; this.timers.clear(); this.frames = []; return this.storage; }

  /* hands, through the page's own listeners */
  spot(slot) { const e = this.e, [a, b, c, d, x, y] = e.cellM(this.at, slot), F = e.frameM(), p = [a * 500 + c * 500 + x, b * 500 + d * 500 + y]; return [F[0] * p[0] + F[4], F[3] * p[1] + F[5]]; }
  tap(slot) { const [x, y] = typeof slot === 'string' ? this.spot(slot) : slot, e = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y }, c = this.el('world'); this.call(() => c.fire('pointerdown', e)); this.call(() => c.fire('pointerup', e)); }
  finger(what, x, y, id = 1, kind = 'touch') { const type = { down: 'pointerdown', move: 'pointermove', up: 'pointerup', cancel: 'pointercancel' }[what]; this.call(() => this.el('world').fire(type, { pointerId: id, pointerType: kind, button: 0, clientX: x, clientY: y, timeStamp: this.t })); }
  key(key) { this.call(() => this.win.fire('keydown', { key })); } press(id) { this.call(() => this.el(id).click()); }
  wheel(dy, slot) { const [x, y] = slot ? this.spot(slot) : [this.e.frame.cx, this.e.frame.cy]; this.call(() => this.el('world').fire('wheel', { deltaY: dy, deltaMode: 0, clientX: x, clientY: y })); }
  go(hash) { this.location.hash = hash; this.call(() => this.win.fire('hashchange')); }
  slots(core = this.at) { return [...this.e.layout(core, core.v.tint).values()].filter(x => !x.k.hide).map(x => x.k.id); }
  hint() { let a; this.call(() => (a = this.e.askHint())); if (a) this.call(() => this.e.play(a)); return !!a; }
  /** A player who takes every hint. */
  async solve(max = 400) { const c = this.at; for (let i = 0; i < max && !c.over && c === this.at; i++) { this.hint(); await this.run(75, 25); } return c.over; }
}
