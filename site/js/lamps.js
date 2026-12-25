// The lamps of strangers. Where somebody has won a board and left a lamp on it, it burns there for everybody.
// This only asks and tells; how a lamp looks is in engine.js and stage/stage.js, and what is said about it in main.js. Without a server (index.html does not name one, or it does not answer) there are no lamps and nothing is missing.
import { disc, mix, M } from './lib.js';

const FRESH = 4 * 60000, MANY = 72, WIDE = 5000, LONG = 160;      // how long an answer holds; the most boards, and letters, in one question; the longest address the server keeps
const CLAY = mix(M.jasper, M.shell, .34);
/** A lamp or two on the corner of a cell, for boards and for stone alike: one, some, many. z: how high it stands there. */
export function dish(g, n, z = 0) {
  for (let i = 0; i < (n > 9 ? 3 : n > 1 ? 2 : 1); i++) {
    const x = 895 - i * 172, y = 98 - (i & 1) * 26, r = 78 - i * 6;
    if (g.carve) {      // the lamp of the well, only small
      const S = r * 2.7, turn = .5 - i * .55; g.solid('lamp', { x, y, s: S, z, turn, color: CLAY }); g.solid('oil', { x, y, s: S, z, turn, color: M.bitumen, glow: 1 }); g.solid('flame', { x: x + Math.sin(turn) * .425 * S, y: y + Math.cos(turn) * .425 * S, z: z + .25 * S, s: S * 1.15, glow: 0 }); continue;
    }
    disc(g, x, y, r, CLAY); disc(g, x, y, r * .72, mix(CLAY, M.bitumen, .55)); g.fillStyle = '#ffc45a'; g.beginPath(); g.moveTo(x, y - r * 1.5); g.quadraticCurveTo(x + r * .75, y - r * .1, x, y + r * .42); g.quadraticCurveTo(x - r * .75, y - r * .1, x, y - r * 1.5); g.fill();
  }
}
export class Lamps {
  /** url: where the server is, '' if there is none. told: something new is known. */
  constructor(url, told = () => {}, ask = (...a) => fetch(...a)) { this.url = url || ''; this.told = told; this.ask = ask; this.known = new Map(); this.days = new Map(); this.want = new Set(); this.mine = {}; this.out = []; this.sending = 0; this.failed = 0; this.timer = 0; }
  get on() { return !!this.url && this.failed < 3; }
  n(addr) { return this.known.get(addr)?.n || 0; }
  /** These boards are in sight. */
  look(addrs) { if (!this.on) return; const old = performance.now() - FRESH; for (const a of addrs) if (a.length <= LONG && !(this.known.get(a)?.t > old)) this.want.add(a); if (this.want.size) this.timer ||= setTimeout(() => this.fetch(), 220); }
  async fetch() {
    this.timer = 0; const all = []; let wide = 0; for (const a of this.want) { if (all.length === MANY || (wide += a.length + 1) > WIDE) break; all.push(a); } for (const a of all) this.want.delete(a); if (!all.length || !this.on) return;
    const r = await this.call('?at=' + all.join(',')), t = performance.now(); if (!r) { if (!this.on) this.want.clear(); return; }
    let news = false; for (const a of all) { const n = Math.max(0, +r[a] || 0, this.mine[a] ? 1 : 0); if (n !== this.n(a)) news = true; this.known.set(a, { n, t }); } if (this.known.size > 4000) for (const k of [...this.known.keys()].slice(0, 2000)) this.known.delete(k);
    if (news) this.told(); if (this.want.size) this.timer ||= setTimeout(() => this.fetch(), 220);
  }
  /** Leave a lamp on this board. It burns at once, whatever the server says; those of one long fall are told together. mine: 1, not told yet, or 2. */
  light(addr) { if (!this.on || this.mine[addr]) return false; this.mine[addr] = 1; this.known.set(addr, { n: this.n(addr) + 1, t: performance.now() }); this.out.push(addr); this.soon(); this.told(); return true; }
  soon() { this.sending ||= setTimeout(() => this.send(), 900); }
  async send() { clearTimeout(this.sending); this.sending = 0; while (this.out.length && this.on) { const some = this.out.splice(0, 12), at = some.filter(a => a.length <= LONG); if (at.length && !await this.call('', { at })) { this.out.unshift(...some); return; } for (const a of some) this.mine[a] = 2; this.told(); } }      // the line is down: they are told with the next one
  /** What this visitor has left before, and what of it nobody has been told. */
  recall(mine) { for (const a in mine) this.mine[a] = Math.max(this.mine[a] || 0, +mine[a] || 1); const out = Object.keys(this.mine).filter(a => this.mine[a] === 1 && !this.out.includes(a)); if (out.length && this.on) { this.out.push(...out); this.soon(); } }
  /** Lamps on a board that somebody else has left there. */
  others(addr) { return Math.max(0, this.n(addr) - (this.mine[addr] ? 1 : 0)); }
  /** How everybody else has fared on a day: { up, down } or null if nobody knows yet. */
  async fared(day) { if (!this.on) return null; const old = this.days.get(day); if (old && performance.now() - old.t < FRESH) return old.r; const r = await this.call('?day=' + day); if (!r) return old?.r || null; const up = +r.home || 0, down = Object.values(r).reduce((a, n) => a + (+n || 0), 0), all = { up, down, by: r }; this.days.set(day, { r: all, t: performance.now() }); return all; }
  async tell(day, end) { if (!this.on) return; this.days.delete(day); await this.call('', { day, end }); }
  async call(q, body) {
    try { const r = await this.ask(this.url + q, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true } : {}); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw r.status; this.failed = 0; return await r.json(); }
    catch (e) { if (e !== 429 && navigator.onLine !== false) this.failed++; return null; }
  }
}
