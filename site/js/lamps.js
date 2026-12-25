// The lamps of strangers. Where somebody has won a board and left a lamp on it, it burns there for everybody.
// This only asks and tells; how a lamp looks is in engine.js and stage/stage.js, and what is said about it in main.js. Without a server (index.html does not name one, or it does not answer) there are no lamps and nothing is missing.
const FRESH = 4 * 60000, MANY = 72;
export class Lamps {
  /** url: where the server is, '' if there is none. told: something new is known. */
  constructor(url, told = () => {}, ask = (...a) => fetch(...a)) { this.url = url || ''; this.told = told; this.ask = ask; this.known = new Map(); this.days = new Map(); this.want = new Set(); this.failed = 0; this.timer = 0; }
  get on() { return !!this.url && this.failed < 3; }
  n(addr) { return this.known.get(addr)?.n || 0; }
  /** These boards are in sight. */
  look(addrs) { if (!this.on) return; const old = performance.now() - FRESH; for (const a of addrs) if (!(this.known.get(a)?.t > old)) this.want.add(a); if (this.want.size) this.timer ||= setTimeout(() => this.fetch(), 220); }
  async fetch() {
    this.timer = 0; const all = [...this.want].slice(0, MANY); for (const a of all) this.want.delete(a); if (!all.length || !this.on) return;
    const r = await this.call('?at=' + all.join(',')), t = performance.now(); if (!r) { if (!this.on) this.want.clear(); return; }
    let news = false; for (const a of all) { const n = Math.max(0, +r[a] || 0, this.mine?.has(a) ? 1 : 0); if (n !== this.n(a)) news = true; this.known.set(a, { n, t }); } if (this.known.size > 4000) for (const k of [...this.known.keys()].slice(0, 2000)) this.known.delete(k);
    if (news) this.told(); if (this.want.size) this.timer ||= setTimeout(() => this.fetch(), 220);
  }
  /** Leave a lamp on this board. It burns at once, whatever the server says. */
  async light(addr) { if (!this.on || this.mine?.has(addr)) return false; (this.mine ||= new Set()).add(addr); this.known.set(addr, { n: this.n(addr) + 1, t: performance.now() }); this.told(); return !!await this.call('', { at: addr }); }
  /** How everybody else has fared on a day: { up, down } or null if nobody knows yet. */
  async fared(day) { if (!this.on) return null; const old = this.days.get(day); if (old && performance.now() - old.t < FRESH) return old.r; const r = await this.call('?day=' + day); if (!r) return old?.r || null; const up = +r.home || 0, down = Object.values(r).reduce((a, n) => a + (+n || 0), 0), all = { up, down, by: r }; this.days.set(day, { r: all, t: performance.now() }); return all; }
  async tell(day, end) { if (!this.on) return; this.days.delete(day); await this.call('', { day, end }); }
  async call(q, body) {
    try { const r = await this.ask(this.url + q, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true } : {}); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw r.status; this.failed = 0; return await r.json(); }
    catch (e) { if (e !== 429 && navigator.onLine !== false) this.failed++; return null; }
  }
}
