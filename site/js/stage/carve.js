// The carver. It looks like a CanvasRenderingContext2D, but every fill and stroke
// becomes a solid bevelled stone, so the 2D art of each game is also its sculpture.
//
// A game can draw as usual and get layered relief, or, when `g.carve` is true, say more:
//   g.at(z, h)              following shapes stand on height z and are h thick (units of 1/1000 slot); g.at() resets
//   g.solid(name, o)        a sculpted model. o: {x, y, s, z, color, rim, turn, tilt, glow}
//   g.glow = 0..3           following shapes give light
//   g.top = z               in cell(): the height the little board lies at; in face(): how high the piece reaches (for things made with at() or solid())
//   g.brim = z              in cell(): the height of its edge, if the little board lies in a hole
import * as THREE from 'three';
import { mix } from '../lib.js';
import { GLYPHS } from './glyphs.js';

const TAU = Math.PI * 2;
const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; };
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
function clean(p) {           // no repeated points, no closing duplicate
  const o = [];
  for (const q of p) { const l = o[o.length - 1]; if (!l || Math.abs(l[0] - q[0]) + Math.abs(l[1] - q[1]) > .6) o.push(q); }
  while (o.length > 1 && Math.abs(o[0][0] - o[o.length - 1][0]) + Math.abs(o[0][1] - o[o.length - 1][1]) <= .6) o.pop();
  return o;
}
function clipTo(sub, conv) {  // Sutherland-Hodgman against a convex polygon
  const sg = Math.sign(area(conv)) || 1; let out = sub;
  for (let i = 0; i < conv.length && out.length; i++) {
    const a = conv[i], b = conv[(i + 1) % conv.length], inp = out; out = [];
    const side = p => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * sg;
    for (let k = 0; k < inp.length; k++) {
      const p = inp[k], q = inp[(k + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}

export class Carver {
  constructor() { this.carve = true; this.canvas = null; this.reset(1); }
  reset(px = 1) {
    this.ops = []; this.px = px; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.subs = []; this.cur = null;
    this.globalAlpha = 1; this.fillStyle = '#000000'; this.strokeStyle = '#000000'; this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.font = '700 10px x'; this.textAlign = 'left'; this.textBaseline = 'alphabetic'; this.clipPoly = null; this.zh = null; this.glow = 0; this.dash = []; this.top = this.brim = null;
    return this;
  }
  /* hints only a sculptor needs */
  at(z, h) { this.zh = z === undefined ? null : [z, h]; }
  solid(name, o) {
    const m = this.m, x = o.x ?? 500, y = o.y ?? 500, k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    this.ops.push({ model: name, x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5], s: (o.s ?? 1000) * k, turn: (o.turn || 0) - Math.atan2(m[1], m[0]), tilt: o.tilt || 0,
      color: o.color || this.fillStyle, rim: o.rim || o.color || this.fillStyle, a: this.globalAlpha, z: o.z ?? (this.zh ? this.zh[0] : null), glow: o.glow ?? this.glow, kz: o.kz });
  }
  /* state */
  save() { this.stack.push([this.m, this.globalAlpha, this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin, this.font, this.textAlign, this.clipPoly, this.zh, this.glow, this.dash]); this.m = this.m.slice(); }
  restore() { const s = this.stack.pop(); if (s) [this.m, this.globalAlpha, this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin, this.font, this.textAlign, this.clipPoly, this.zh, this.glow, this.dash] = s; }
  transform(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  rotate(t) { const c = Math.cos(t), s = Math.sin(t); this.transform(c, s, -s, c, 0, 0); }
  setTransform() {} resetTransform() {}
  setLineDash(d) { this.dash = d; }
  measureText(t) { const s = parseFloat(this.font.split(' ')[1]) || 10; let w = 0; for (const c of t) w += (GLYPHS.g[c] ? GLYPHS.g[c].w : 560); return { width: w * s / 1000 }; }
  /* paths */
  p(x, y) { const m = this.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  beginPath() { this.subs = []; this.cur = null; }
  start(prim) { this.cur = { pts: [], closed: false, prim }; this.subs.push(this.cur); return this.cur; }
  moveTo(x, y) { this.start().pts.push(this.p(x, y)); this.last = [x, y]; }
  lineTo(x, y) { if (!this.cur) return this.moveTo(x, y); if (this.cur.closed) { const q = this.cur.pts[0]; this.start().pts.push(q); } this.cur.prim = null; this.cur.pts.push(this.p(x, y)); this.last = [x, y]; }
  closePath() { if (this.cur) this.cur.closed = true; }
  curve(f, n) { for (let i = 1; i <= n; i++) this.cur.pts.push(this.p(...f(i / n))); }
  quadraticCurveTo(cx, cy, x, y) {
    if (!this.cur) this.moveTo(cx, cy); const [a, b] = this.last; this.cur.prim = null;
    this.curve(t => [(1 - t) ** 2 * a + 2 * t * (1 - t) * cx + t * t * x, (1 - t) ** 2 * b + 2 * t * (1 - t) * cy + t * t * y], 9); this.last = [x, y];
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    if (!this.cur) this.moveTo(c1x, c1y); const [a, b] = this.last; this.cur.prim = null;
    this.curve(t => { const u = 1 - t; return [u ** 3 * a + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x, u ** 3 * b + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y]; }, 12); this.last = [x, y];
  }
  arc(x, y, r, a0, a1, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    let d = a1 - a0; if (ccw) { d = -d; } const full = d >= TAU - 1e-6; d = full ? TAU : ((d % TAU) + TAU) % TAU; if (ccw) d = -d;
    const m = this.m, k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), R = Math.max(rx, ry) * k;
    const n = Math.max(6, Math.min(56, Math.ceil((10 + R / 9) * Math.abs(d) / TAU))), c = Math.cos(rot), s = Math.sin(rot);
    const pt = a => [x + rx * Math.cos(a) * c - ry * Math.sin(a) * s, y + rx * Math.cos(a) * s + ry * Math.sin(a) * c];
    if (full && (!this.cur || !this.cur.pts.length || this.cur.closed || true)) {
      const even = Math.abs(Math.hypot(m[0], m[1]) - Math.hypot(m[2], m[3])) < 1e-3 * k + 1e-9;
      if (!(this.cur && this.cur.pts.length === 1 && !this.cur.closed)) this.start(); else this.cur.pts.length = 0;
      this.cur.prim = even && Math.abs(rx - ry) < .01 ? ['C', this.p(x, y), rx * k] : ['E'];
      for (let i = 0; i < n; i++) this.cur.pts.push(this.p(...pt(a0 + d * i / n)));
      this.cur.closed = true; this.last = pt(a0); return;
    }
    if (!this.cur || this.cur.closed) this.start(); this.cur.prim = null;
    for (let i = 0; i <= n; i++) this.cur.pts.push(this.p(...pt(a0 + d * i / n)));
    this.last = pt(a0 + d);
  }
  arcTo(x1, y1, x2, y2) { this.quadraticCurveTo(x1, y1, x2, y2); }
  rect(x, y, w, h) { const s = this.start(['R', w, h, 0]); s.pts = [this.p(x, y), this.p(x + w, y), this.p(x + w, y + h), this.p(x, y + h)]; s.closed = true; this.last = [x, y]; }
  roundRect(x, y, w, h, r = 0) {
    let R = Array.isArray(r) ? r.slice() : [r]; if (R.length === 1) R = [R[0], R[0], R[0], R[0]]; else if (R.length === 2) R = [R[0], R[1], R[0], R[1]]; else if (R.length === 3) R = [R[0], R[1], R[2], R[1]];
    const s = this.start(['R', w, h, 1]), q = Math.min(w, h) / 2;
    [[x + w, y, R[1], -1, 1, -Math.PI / 2], [x + w, y + h, R[2], -1, -1, 0], [x, y + h, R[3], 1, -1, Math.PI / 2], [x, y, R[0], 1, 1, Math.PI]].forEach(([cx, cy, rr, ax, ay, a0]) => {
      rr = Math.min(rr || 0, q); if (rr < 1.5) { s.pts.push(this.p(cx, cy)); return; }
      const n = rr > 200 ? 12 : rr > 60 ? 7 : 4; for (let i = 0; i <= n; i++) { const a = a0 + Math.PI / 2 * i / n; s.pts.push(this.p(cx + ax * rr + Math.cos(a) * rr, cy + ay * rr + Math.sin(a) * rr)); }
    });
    s.closed = true; this.last = [x, y];
  }
  clip() { const s = this.subs.find(k => k.pts.length > 2); if (!s) return; this.clipPoly = this.clipPoly ? clipTo(clean(s.pts), this.clipPoly) : clean(s.pts); }

  /* shapes */
  color(c, k = 1) { return typeof c === 'string' && c[0] === '#' ? c.slice(0, 7) : '#808080'; }
  emit(outer, holes, color, prim) {
    if (this.globalAlpha < .03) return;
    if (this.clipPoly) { outer = clipTo(outer, this.clipPoly); holes = holes.map(h => clipTo(h, this.clipPoly)).filter(h => h.length > 2); prim = null; }
    outer = clean(outer); if (outer.length < 3 || !(Math.abs(area(outer)) > 30)) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of outer) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    let key = prim && prim[0] === 'C' && !holes.length ? 'C' + Math.round(prim[2]) : '';
    if (!key) { key = 'P'; const add = p => { for (const [x, y] of p) key += Math.round(x - x0) + ',' + Math.round(y - y0) + ' '; }; add(outer); for (const h of holes) { key += '|'; add(h); } }
    this.ops.push({ key, outer, holes, x: x0, y: y0, w: x1 - x0, h: y1 - y0, color, a: this.globalAlpha, zh: this.zh, glow: this.glow, round: prim && (prim[0] === 'E' || prim[0] === 'C') });
  }
  fill(rule) {
    const S = this.subs.map(k => ({ p: clean(k.pts), prim: k.prim })).filter(k => k.p.length > 2).map(k => ({ ...k, a: area(k.p) })).sort((a, b) => Math.abs(b.a) - Math.abs(a.a));
    const out = [];
    for (const k of S) {
      const host = out.filter(o => inside(o.p, k.p[0][0] + 1e-3, k.p[0][1] + 1e-3)).pop();
      if (host && (rule === 'evenodd' || Math.sign(host.a) !== Math.sign(k.a))) host.holes.push(k.p); else out.push({ ...k, holes: [] });
    }
    const c = this.color(this.fillStyle);
    for (const o of out) this.emit(o.p, o.holes, c, o.prim);
  }
  fillRect(x, y, w, h) { const keep = [this.subs, this.cur]; this.beginPath(); this.rect(x, y, w, h); this.fill(); [this.subs, this.cur] = keep; }
  strokeRect(x, y, w, h) { const keep = [this.subs, this.cur]; this.beginPath(); this.rect(x, y, w, h); this.stroke(); [this.subs, this.cur] = keep; }
  clearRect() {} drawImage() {}
  stroke() {
    const m = this.m, k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), w = this.lineWidth * k / 2, c = this.color(this.strokeStyle);
    if (w < .8) return;
    for (const s of this.subs) {
      if (s.prim && s.prim[0] === 'C' && !this.dash.length) {
        const [, o, r] = s.prim, n = s.pts.length, circ = R => Array.from({ length: n }, (_, i) => [o[0] + R * Math.cos(i / n * TAU), o[1] + R * Math.sin(i / n * TAU)]);
        this.emit(circ(r + w), r - w > 2 ? [circ(r - w)] : [], c); continue;
      }
      let lines = [clean(s.pts)]; const closed = s.closed && !this.dash.length;
      if (this.dash.length) {
        const pts = s.closed ? [...lines[0], lines[0][0]] : lines[0]; lines = []; let on = true, left = this.dash[0] * k, i = 0, cur = [pts[0]];
        for (let j = 1; j < pts.length; j++) { let a = pts[j - 1]; const b = pts[j]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          while (d > left) { const t = left / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; d -= left; if (on) { cur.push(a); lines.push(cur); } on = !on; cur = [a]; i++; left = this.dash[i % this.dash.length] * k; }
          left -= d; if (on) cur.push(b); }
        if (on && cur.length > 1) lines.push(cur);
      }
      for (const p of lines) this.ribbon(p, w, c, closed);
    }
  }
  ribbon(p, w, color, closed) {
    const n = p.length; if (n === 1) { if (this.lineCap === 'round') { const q = p[0]; this.emit(Array.from({ length: 16 }, (_, i) => [q[0] + w * Math.cos(i / 16 * TAU), q[1] + w * Math.sin(i / 16 * TAU)]), [], color); } return; }
    if (n < 2) return;
    const dir = i => { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const L = [], R = [], round = this.lineJoin === 'round';
    const join = (i, u, v) => {
      const q = p[i], cr = u[0] * v[1] - u[1] * v[0], dt = u[0] * v[0] + u[1] * v[1], nx = -(u[1] + v[1]), ny = u[0] + v[0], l2 = nx * nx + ny * ny || 1e-6, k = Math.min(2 * w / l2, w * 3 / Math.sqrt(l2));
      const mi = [q[0] + nx * k, q[1] + ny * k], mo = [q[0] - nx * k, q[1] - ny * k];
      if (dt > .93 || (!round && dt > -.4)) { L.push(mi); R.push(mo); return; }
      const [In, Out, sg] = cr > 0 ? [L, R, -1] : [R, L, 1];          // outer side gets the arc
      In.push(cr > 0 ? mi : mo); const a0 = Math.atan2(sg * u[0], -sg * u[1]), a1 = Math.atan2(sg * v[0], -sg * v[1]); let d = a1 - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      const st = Math.max(1, Math.ceil(Math.abs(d) / .5)); for (let j = 0; j <= st; j++) Out.push([q[0] + w * Math.cos(a0 + d * j / st), q[1] + w * Math.sin(a0 + d * j / st)]);
    };
    if (closed) { for (let i = 0; i < n; i++) join(i, dir((i + n - 1) % n), dir(i)); const aL = Math.abs(area(L)), aR = Math.abs(area(R)); aL > aR ? this.emit(L, [R], color) : this.emit(R, [L], color); return; }
    const cap = (q, a) => { if (this.lineCap === 'round') { const o = []; for (let j = 0; j <= 7; j++) o.push([q[0] + w * Math.cos(a + Math.PI * j / 7), q[1] + w * Math.sin(a + Math.PI * j / 7)]); return o; } const e = this.lineCap === 'square' ? w : 0, c = Math.cos(a), s = Math.sin(a); return [[q[0] + w * c - e * s, q[1] + w * s + e * c], [q[0] - w * c - e * s, q[1] - w * s + e * c]]; };
    for (let i = 1; i < n - 1; i++) join(i, dir(i - 1), dir(i));
    const d0 = dir(0), d1 = dir(n - 2), a0 = Math.atan2(d0[1], d0[0]), a1 = Math.atan2(d1[1], d1[0]);
    this.emit([...cap(p[0], a0 + Math.PI / 2), ...R.slice(), ...cap(p[n - 1], a1 - Math.PI / 2), ...L.reverse()], [], color);
  }
  fillText(str, x, y, max) {
    const size = parseFloat(this.font.split(' ')[1]) || 10, w = this.measureText(str).width; let k = size / 1000; const sq = max && w > max ? Math.max(1, Math.floor(max / w * 16)) / 16 : 1;      // narrower in steps: then two long words are cut from the same letters
    let cx = x - (this.textAlign === 'center' ? w * sq / 2 : this.textAlign === 'right' ? w * sq : 0); const c = this.color(this.fillStyle);
    for (const ch of str) {
      const G = GLYPHS.g[ch]; if (!G) { cx += .56 * size * sq; continue; }
      if (G.p) for (const { o, h } of G.p) this.emit(o.map(q => this.p(cx + q[0] * k * sq, y - q[1] * k)), h.map(H => H.map(q => this.p(cx + q[0] * k * sq, y - q[1] * k))), c);
      cx += G.w * k * sq;
    }
  }
}

/** Does the shape o rest on the shape p? Checked at a few points of each. */
function rests(o, p) {
  if (o.x + 3 > p.x + p.w || p.x + 3 > o.x + o.w || o.y + 3 > p.y + p.h || p.y + 3 > o.y + o.h) return false;
  const on = (q, x, y) => inside(q.outer, x, y) && !q.holes.some(h => inside(h, x, y)), some = (a, b) => { const P = a.outer, n = P.length, d = Math.max(1, Math.floor(n / 9)), cx = a.x + a.w / 2, cy = a.y + a.h / 2; for (let i = 0; i < n; i += d) if (on(b, P[i][0] * .96 + cx * .04, P[i][1] * .96 + cy * .04)) return true; return !a.holes.length && on(b, cx, cy); };
  return some(o, p) || some(p, o);
}
/** Give each shape its height: it stands on whatever it overlaps. Shapes of one colour in a row share a level.
    first: thickness of a stone that stands on the ground; step: of one that stands on another. */
export function stack(ops, z0, first, step) {
  let top = z0; const done = []; let run = 0, col = null;
  for (const o of ops) {
    if (o.model) { o.z ??= z0; continue; }
    if (o.zh) { [o.z, o.t] = o.zh; done.push(o); continue; }
    if (o.color !== col || o.a < 1) { run++; col = o.color; } o.run = run;
    let z = z0, same = null;
    for (let i = done.length - 1, n = 0; i >= 0 && n < 90; i--, n++) { const p = done[i], t = p.z + p.t; if (p.run === run) { if (p.t > first * .5 && !same && rests(o, p)) same = p; continue; } if (t > z && rests(o, p)) z = t; }
    if (same && same.z + same.t > z) { o.z = same.z; o.t = same.t; } else { o.z = z > z0 ? z - 4 : z0; o.t = Math.max(3, z > z0 ? step + 4 : first); }
    top = Math.max(top, o.z + o.t); done.push(o);
  }
  return top;
}

/** A solid with straight sides, a rounded upper edge and a flat top, scaled so its longer side is 1. y up. */
export function solidGeometry(op, bevel = 14, unit = 1000) {
  const conv = p => p.map(([x, y]) => [(x - op.x) / unit, -(y - op.y) / unit]);
  let outer = conv(op.outer); const holes = op.holes.map(h => conv(clean(h))).filter(h => h.length > 2);
  const sA = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
  if (sA(outer) < 0) outer.reverse(); holes.forEach(h => { if (sA(h) > 0) h.reverse(); });
  let per = 0, ar = sA(outer); for (const r of [outer, ...holes]) for (let i = 0, j = r.length - 1; i < r.length; j = i++) per += Math.hypot(r[i][0] - r[j][0], r[i][1] - r[j][1]); for (const h of holes) ar += sA(h);
  const H = op.t / unit, b = Math.max(.0012, Math.min(bevel / unit, H * .8, Math.max(.002, ar / per * .7)));
  const pos = [], nor = [], ao = [], idx = [], K = b > .006 ? 3 : 2, tops = [];
  const v = (x, y, z, nx, ny, nz, a) => { pos.push(x, y, z); nor.push(nx, ny, nz); ao.push(a); return pos.length / 3 - 1; };
  for (const r of [outer, ...holes]) {
    const n = r.length, en = r.map((p, i) => { const q = r[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const mit = r.map((_, i) => { const a = en[(i + n - 1) % n], c = en[i], d = 1 + a[0] * c[0] + a[1] * c[1], k = 1 / Math.max(.38, d); return [(a[0] + c[0]) * k, (a[1] + c[1]) * k]; });
    const smooth = r.map((_, i) => { const a = en[(i + n - 1) % n], c = en[i]; if (a[0] * c[0] + a[1] * c[1] < .74) return null; const x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y); return [x / l, y / l]; });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, A = smooth[i] || en[i], C = smooth[j] || en[i]; let pa, pc;
      for (let s = -1; s <= K; s++) {
        const f = Math.max(0, s) / K * Math.PI / 2, ins = b * (1 - Math.cos(f)), z = s < 0 ? 0 : H - b + b * Math.sin(f), cs = Math.cos(f), sn = Math.sin(f), o = s < 0 ? .3 : 1;
        const a = v(r[i][0] - mit[i][0] * ins, r[i][1] - mit[i][1] * ins, z, A[0] * cs, A[1] * cs, sn, o), c = v(r[j][0] - mit[j][0] * ins, r[j][1] - mit[j][1] * ins, z, C[0] * cs, C[1] * cs, sn, o);
        if (s >= 0) idx.push(pa, pc, c, pa, c, a); pa = a; pc = c;
      }
    }
    tops.push(r.map((p, i) => new THREE.Vector2(p[0] - mit[i][0] * b, p[1] - mit[i][1] * b)));
  }
  const base = pos.length / 3; for (const t of tops) for (const p of t) v(p.x, p.y, H, 0, 0, 1, 1);
  try { for (const f of THREE.ShapeUtils.triangulateShape(tops[0], tops.slice(1))) idx.push(base + f[0], base + f[1], base + f[2]); } catch {}
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx);
  return g;
}
