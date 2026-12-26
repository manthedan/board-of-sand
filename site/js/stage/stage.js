// The Stage: the same engine, but every board is carved from stone and lit.
//
// Frame space: the board in view is the unit square centred on the origin, y up, z towards you.
// The camera barely moves; the labyrinth is scaled and turned around it. So there is no
// "far away from the origin", and you can fall for ever.
import * as THREE from 'three';
import { B, M, clamp, lerp, ss, easeOut, palette, mix, inv, apply, mul, scaleOf } from '../lib.js';
import { Engine } from '../engine.js';
import { Carver, stack } from './carve.js';
import { Pool, mineral, STRIDE } from './pool.js';
import { makeStone, noiseTexture } from './stone.js';
import { environment, lamps } from './light.js';
import { Lens } from './post.js';
import { Hall } from './window.js';
import { Dust } from './dust.js';
import { Burden } from './burden.js';
import { Sand } from './sand.js';
import { Aleph } from './aleph.js';
import { sculpt } from './models.js';
import { stand } from './cube3.js';
import { yard } from './maze3.js';
import { Painter, PIC } from './painter.js';
import { medal } from '../signs.js';
import { dish } from '../lamps.js';

const EMBER = '#ff8a3a', HEAT = 1.1, GLOW = 10 + HEAT, TIDE = 20;      // coals: the rim behind which something is waiting (a glow of ten and more is fire under ash, one of twenty comes and goes; see stone.js. The stones lie still for both)
const DYES = [M.malachite, M.lapis, M.carnelian, M.turquoise, M.amethyst, M.jasper, M.slate, M.rose];      // for boards so far out that nobody has seen what they lie in
const TRAY = .06;      // TRAY: how high a board stands on the tile that carries it
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ONE = new THREE.Matrix4(), m1 = new THREE.Matrix4(), v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const childAlpha = r => .58 * ss(.03, .1, r) + .42 * ss(.2, .5, r);
const faceVeil = r => ss(.34, .78, r);
/** How each game's flat art becomes relief, in thousandths of a cell. Games may export their own `relief`. */
const RELIEF = { base: 5, tile: 80, tileStep: 9, piece: 130, pieceStep: 24, over: 40, overAt: 230, inset: .95, bevel: 16 };      // few: true if a game has so few pieces that even a phone can show them at their finest

/** 2D affine in y-down units -> similarity in 3D. */
export function lift3(m, z = 0, k = 1) {
  const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) * B / 1000, x = (m[0] * 500 + m[2] * 500 + m[4]) / 1000 - .5, y = .5 - (m[1] * 500 + m[3] * 500 + m[5]) / 1000;
  return new THREE.Matrix4().set(m[0] * k, -m[2] * k, 0, x, -m[1] * k, m[3] * k, 0, y, 0, 0, s * k, z, 0, 0, 0, 1);
}

export class Stage extends Engine {
  constructor(...a) {
    super(...a); this.sand = new Sand(this); this.aleph = new Aleph(this); this.dust = new Dust(this); this.burden = new Burden(this); this.fx = [this.sand, this.aleph, this.dust];
    stand(this); yard(this);
    this.ready = sculpt(this.pool).then(() => { this.recarve(); });
  }
  /** Something changed: lay the stones again. (Setting `dirty` alone only asks for the light to be drawn once more.) */
  touch(ms) { this.fresh = true; super.touch(ms); }
  /** Forget every cut stone (after models or fonts arrive). */
  recarve() { for (const c of this.world.cores.values()) c.v.stones = c.v.ahead = null; for (const t of this.picOf) { t.ver = -1; t.ask = null; } this.touch(400); }
  context(canvas) {
    const r = this.r3 = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    const gl = r.getContext(), info = !/Firefox/.test(navigator.userAgent) && gl.getExtension('WEBGL_debug_renderer_info'), name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
    this.low = /swiftshader|llvmpipe|software/i.test(name) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color('#0b0d16'); S.environment = environment(r); S.environmentIntensity = .62;
    this.lamps = lamps(S, this.low ? 1024 : 2048);
    this.layers = this.low ? 224 : 320; this.pics = this.pictureArray(); this.picOf = new Set(); this.picFree = Array.from({ length: this.layers }, (_, i) => i);
    this.mats = makeStone({ noise: noiseTexture(r, this.low ? 48 : 80), pics: this.pics, low: this.low });
    this.pool = new Pool(r, S, this.mats.stone, this.mats.depth, { points: this.low ? 9 << 17 : 3 << 19 }); this.plates = new Pool(r, S, this.mats.picture, this.mats.depth, { points: 4, corners: 6, stones: 500, shadow: false, order: 2 });
    const pg = new THREE.PlaneGeometry(1, 1); pg.setAttribute('ao', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1)); this.plate = this.plates.bucket('Mplate', () => pg);
    this.eye = new THREE.PerspectiveCamera(30, 1, .05, 90); this.lens = new Lens(r, { stage: this, low: this.low, bloom: this.low ? 5 : 6 }); this.hall = new Hall(this);
    this.carver = new Carver(); this.tilt = .52; this.look = { x: 0, y: 0, tx: 0, ty: 0 }; this.rush = 0; this.lastIn = performance.now(); this.phase = 0;
    this.glass = new Map(); this.wet = []; this.painter = new Painter(); this.painter.lost = () => { for (const t of this.picOf) t.ask = null; this.touch(60); }; this.is3 = true; this.rows = []; this.landed = 0; this.side = new Float64Array(16); this.slant = new Float64Array(4); this.ground = this.away = 0; this.beyond = []; this.due = this.dry = this.dryAt = 0;
    return null;
  }
  pictureArray() {
    const rt = this.picRT = new THREE.WebGLArrayRenderTarget(PIC, PIC, this.layers, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    rt.texture.anisotropy = 4; this.r3.initRenderTarget(rt); const r = this.r3, gl = r.getContext(); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(rt.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return rt.texture;
  }

  /* ---------- space ---------- */
  relief(game) { return game.relief3 ||= { ...RELIEF, ...(game.relief || {}) }; }
  /** Board -> its cell `slot`, where the board inside that cell lies. */
  cell3(core, slot) {
    const e = this.layout(core, core.v.tint).get(slot);
    if (!e) return lift3([.2, 0, 0, .2, 400, 400], .05);
    return this.entry3(core, e);
  }
  entry3(core, e) {
    const R = this.relief(core.game), c = this.carving(core), p = c.cells.get(e.k.id), m0 = this.cur(e, core.v.D), g = this.pane(core, e.k.id, m0, c), m = g ? g.m : m0, k = scaleOf(m);
    const top = p ? p.top / 1000 * k : 0, up = this.liftOf(core, e.k.id) * k + (g ? g.z : 0);
    if (core.game.slot3) { const t = core.game.slot3(THREE, e.k, m, core.s, core.v, this.now), q = R.inset; if (t && g) t.elements[14] += g.z; if (t) return e.k.flush ? t : t.multiply(new THREE.Matrix4().set(q, 0, 0, 0, 0, q, 0, 0, 0, 0, q, (p ? p.top / 1000 : 0) + TRAY * q, 0, 0, 0, 1)); }
    return lift3(m, top + up + TRAY * R.inset * k, R.inset);
  }
  /** The same without the board inside: where the cell itself stands. */
  seat3(core, e) {
    const m0 = this.cur(e, core.v.D), g = this.pane(core, e.k.id, m0), m = g ? g.m : m0, X = core.game.slot3 ? core.game.slot3(THREE, e.k, m, core.s, core.v, this.now) : null; if (X && g) X.elements[14] += g.z;
    return X || lift3(m, this.liftOf(core, e.k.id) * scaleOf(m) + (g ? g.z : 0));
  }

  /* ---------- looking through the stone, before you fall ---------- */
  /** A cell someone is choosing comes up out of its board, grows, and what stands on it turns to sand: under it is the board you would fall into. Null: this cell is as it always is. */
  pane(core, id, m, c = this.carving(core)) {
    const g = this.glass.size && core === this.cam.place.core && this.glass.get(id); if (!g || !g.x) return null; const p = c.cells.get(id), k = scaleOf(m), K = lerp(1, Math.max(1.12, (this.finger ? .48 : .4) / k), g.x), h = 500 * k * K;
    const x0 = m[0] * 500 + m[2] * 500 + m[4], y0 = m[1] * 500 + m[3] * 500 + m[5], edge = (v, o) => clamp(v, h - o, 1000 - h + o); let x = edge(x0, 24), y = edge(y0, 24);
    if (this.finger) { y = Math.max(h - 70, y0 - h - 80); if (y + h > y0 - 60) x = edge(x0 + (x0 < 500 ? 1 : -1) * (h + 90), 40); }      // not under the finger: above it, or if there is no room, beside it
    x = lerp(x0, x, g.x); y = lerp(y0, y, g.x); const A = [m[0] * K, m[1] * K, m[2] * K, m[3] * K]; c.tall ??= Math.max(core.type === 'lights' ? 1150 : 0, ...[...c.cells.values()].map(p => p.h)) / 1000;      // a flame stands higher than its lamp
    return { x: g.x, clear: g.held ?? g.x, m: [...A, x - (A[0] + A[2]) * 500, y - (A[1] + A[3]) * 500], z: g.x * (p && p.brim > p.top ? (p.brim - p.top * K) / 1000 * k + .08 : Math.min(1.7, c.tall) * k + .05) };
  }
  panes() {
    const c = this.cam, core = c.place.core, G = this.glass, W = this.world.well, look = this.choosing || W && this.settled && W.falls(core) && !W.offers(core).length, over = look && this.settled && !core.game.board3 ? this.cursor || this.hover : null, id = over && (!W || W.open(core, over)) ? over : null; if (this.glazed !== core) { G.clear(); this.glazed = core; } if (id && !G.has(id)) G.set(id, { x: 0, v: 0 });
    for (const [k, g] of G) {
      if (c.slot === k) { g.held ??= g.x; g.x = g.held * (1 - ss(0, .85, c.t)); g.v = 0; continue; } g.held = undefined;      // falling into it: it sinks back into its seat while you come closer, and stays clear
      const to = k === id ? 1 : 0; if (this.reduced) g.x = to; else { g.v += (to - g.x) * .15; g.v *= .66; g.x += g.v; } if (Math.abs(g.x - to) + Math.abs(g.v) > .003) this.touch(50); else { g.x = to; g.v = 0; if (!to) G.delete(k); }
    }
  }

  rail3(place, slot, t) {
    if (!slot || t <= 0) return new THREE.Matrix4();
    const S = this.cell3(place.core, slot), p = V(), q = new THREE.Quaternion(), s = V(); S.decompose(p, q, s); const k = Math.cbrt(Math.abs(S.determinant()));
    const sc = k ** (1 - t), w = (sc / k - 1) / (1 / k - 1); q.slerp(q1.identity(), t); p.multiplyScalar(1 - w);
    return new THREE.Matrix4().compose(p, q, s.setScalar(sc)).multiply(S.clone().invert());
  }
  /** Is any cell of this board off its seat? If not, nobody needs to ask for each of them. */
  lifts(core) { return core.v.lift3?.size > 0 || this.sand.lifts(core); }
  liftOf(core, id) { const L = core.v.lift3; return (L && L.get(id) ? L.get(id).x : 0) + this.sand.lift(core, id); }
  legLength(place, slot) { return Math.max(.3, -Math.log(Math.cbrt(Math.abs(this.cell3(place.core, slot).determinant())))) + this.aleph.room(place.core, slot); }

  /* ---------- carving ---------- */
  /** The stones of a board: re-cut when it changes, and for a moment after, while things move. */
  carving(core, tint = core.v.tint || M.lapis) {
    const v = core.v, all = v.stones ||= new Map(); v.calm = this.reduced; let c = all.get(tint), n; const now = this.now;
    if (c && c.ver === core.ver && c.tint === tint && c.pass === v.pass && (c.at >= c.until || c.at === now)) return c;     // the last cut must come after everything has come to rest
    const map = this.layout(core, tint), j = v.ahead?.get(tint); if (j) v.ahead.delete(tint);
    if (j && !c && !v.wasLive && this.suits(j, core)) { while (!j.step.next().done); n = j.n; n.at = now; }
    else for (const _ of this.cut(core, tint, c, n = {}, map));
    all.set(tint, n); if (all.size > 3) all.delete(all.keys().next().value);
    return n;
  }
  /** One cutting, a cell at a time: whoever has time to spare may stop between two of them. c: how the board was cut before. */
  *cut(core, tint, c, n, map) {
    const v = core.v, now = this.now, fresh = !c || c.ver !== core.ver, until = fresh && c ? now + 950 : c ? c.until : 0, { game, s } = core, R = this.relief(game), pal = palette(tint), C = this.carver;
    Object.assign(n, { ver: core.ver, tint, pass: v.pass, at: now, until: v.wasLive ? now + 60 : until, cells: new Map() });
    if (n.until > now) this.touch(n.until - now + 20);
    const well = core.over === 'won' && this.world.well;      // where gifts are laid out
    C.reset(1); game.base(C, s, pal, v, now); if (C.ops[0] && !C.ops[0].zh) C.ops[0].zh = [-TRAY * 1000, TRAY * 1000]; stack(C.ops, 0, R.base, R.base);
    n.base = this.flat(C.ops, pal.bg, R.bevel);
    const cut = e => {
      C.reset(1); game.cell?.(C, s, e.k, pal, v, now); const under = C.ops[0]?.color || pal.bg, h = stack(C.ops, 0, R.tile, R.tileStep), top = C.top ?? h, brim = C.brim ?? top, tile = this.flat(C.ops, under, R.bevel);
      const gift = well && well.gift(core, e.k.id); C.reset(1); gift ? medal(C, gift, top) : game.face?.(C, s, e.k, pal, v, now); const H = Math.max(stack(C.ops, top + 1, R.piece, R.pieceStep), C.top ?? 0); return { tile, top, brim, face: this.flat(C.ops, under, R.bevel), h: C.ops.length ? H : top };
    };
    for (const e of map.values()) if (!e.k.hide || game.slot3) { yield; n.cells.set(e.k.id, cut(e)); }      // in the round, what is hidden may still be on the way to you
    yield; n.ghosts = v.ghosts ? v.ghosts.map(e => [e, cut(e)]) : null;
    C.reset(1); game.over?.(C, s, pal, v, now); if (core.over === 'won') { C.strokeStyle = M.gold; C.lineWidth = 16; C.strokeRect(8, 8, B - 16, B - 16); C.ops[C.ops.length - 1].zh = [0, 46]; }
    stack(C.ops, R.overAt, R.over, 12); n.over = this.flat(C.ops, pal.bg, R.bevel);
    n.where = fresh ? new Map([...map].map(([id, e]) => [id, e.m])) : c.where; if (fresh && c) this.sand.diff(core, c, n, map);
  }
  suits(j, core) { return j.n.ver === core.ver && j.n.pass === core.v.pass && j.calm === this.reduced; }
  /** Cut a board nobody has seen yet, as far as this frame's time allows. True when it is ready to be laid. */
  early(core, tint) {
    const v = core.v; if (v.stones?.has(tint) || v.map && v.ver !== core.ver || v.wasLive || core.game.live?.(core.s, v, this.now)) return true;      // done, or on the move
    let j = v.ahead?.get(tint); if (j && !this.suits(j, core)) j = null;
    if (!j) {
      const old = { map: v.map, ver: v.ver, tint: v.tint, D: v.D }, map = this.layout(core, tint); Object.assign(v, old);      // who comes next must find the board as if nobody had been here
      j = { n: {}, calm: v.calm = this.reduced }; j.step = this.cut(core, tint, null, j.n, map); (v.ahead ||= new Map()).set(tint, j); if (v.ahead.size > 3) v.ahead.delete(v.ahead.keys().next().value);
    }
    return j.done ||= this.spend(() => { const t = performance.now(); let r; do r = j.step.next(); while (!r.done && performance.now() - t < this.budget); return r.done; });
  }
  /** While nothing moves: cut what the next flight will need in its first frames. That is the board under your hand, and the boards around this one in the colours they will have
      once one or two more of them have come into view. */
  ahead() {
    const c = this.cam, id = this.cursor || this.hover, here = c.place.core, tone = (core, slot, tint) => this.within(core, slot, tint)?.tint || M.lapis;
    if (id && here.kids.get(id) && !here.kids.get(id).game.board3 && !this.early(here.kids.get(id), this.cellOf(here, id).tint)) return;
    if (this.readied === c.place && this.readiedTo === this.way.length) return;
    const chain = [c.place]; while (chain.length < this.way.length + 2) chain.push(this.up(chain.at(-1)));
    for (let i = chain.length; --i >= this.way.length;) { const u = this.up(chain[i]).core; this.dye(u); const k = this.within(u, chain[i].slot, u.v.tint || M.lapis); if (k?.pass !== undefined) chain[i].core.v.pass = k.pass; }
    for (let h = this.way.length; h < chain.length; h++) {
      const u = this.up(chain[h]); let tint = tone(u.core, chain[h].slot, u.core.v.tint || M.lapis);
      for (let i = h; i >= this.way.length; i--) { const { core } = chain[i]; if (!core.game.board3 && !this.early(core, tint)) return; tint = tone(core, chain[i - 1].slot, tint); }
    }
    this.readied = c.place; this.readiedTo = this.way.length;
  }
  /** A cell of a board that has this colour. */
  within(core, slot, tint) { return core.game.slots(core.s, palette(tint), core.v, this.now).find(k => k.id === slot); }
  /** The long way out of the well goes by at a floor a second: every board on it is cut beforehand, as it stands and as it will stand when it is won, and lies ready. */
  *rehearse(all, p) {
    p = yield* super.rehearse(all, p); const way = [...all]; for (let i = 0; i < 4; i++) { const u = this.up(p); way.push({ core: u.core, slot: p.slot }); p = u; yield; }
    const seat = function* (n) { for (const l of [n.base, n.over, ...[...n.cells.values()].flatMap(c => [c.tile, c.face])]) for (const s of l) for (const b of [s[0], s[13]]) if (b) while (!this.pool.lay(b)) yield true; }.bind(this);
    this.dye(way.at(-1).core);
    for (let i = way.length - 1; i-- > 0;) {
      const { core, s } = way[i], v = core.v, u = way[i + 1], k = this.within(u.core, u.slot, u.core.v.tint || M.lapis), tint = v.stones && v.tint || k?.tint || M.lapis; if (k?.pass !== undefined) v.pass = k.pass;
      do { this.budget = 0; yield; } while (!this.early(core, tint)); core.seen = this.tick + 1800; yield* seat(this.carving(core, tint)); yield;      // nobody sweeps them away before you come by
      if (!s) continue; const won = Object.assign(Object.create(core), { s, over: 'won', v: { pass: v.pass, calm: this.reduced } }), n = {}; for (const _ of this.cut(won, tint, null, n, this.layout(won, tint))) yield; yield* seat(n);
    }
    return p;
  }
  /** A board has the colour of the cell it lies in, and so on outwards without end: one more board around us, and everything in view would change colour. So what is on our way keeps the colour it had in the last frame, and takes that of its cell while it is small and far. */
  dye({ v, level }) { if (!v.stones && !v.dyed) { v.dyed = true; v.map = null; v.tint = DYES[level % DYES.length]; } }
  hue(core, hops, tint) { const was = this.kept[hops + 1 + this.moved]; if (was?.core === core) tint = was.tint; this.hues[hops + 1] = { core, tint }; return tint; }
  hold3(p, slot) {
    const row = [slot ? p.core.kids.get(slot) : null]; for (let i = 0; i < this.way.length; i++, p = this.up(p)) row.push(p.core);
    this.kept = this.hues || []; this.hues = []; this.moved = [0, -1, 1].find(d => row.some((c, i) => c && this.kept[i + d]?.core === c) && row.every((c, i) => !c || !this.kept[i + d] || this.kept[i + d].core === c)) ?? 9;
  }
  /** ops -> [bucket, x, y, z, s, sz, r, g, b, mineral, glow, seedUnit, rot|null] */
  flat(ops, ground, bevel) {
    const out = [];
    for (const o of ops) {
      if (o.model) {
        const parts = this.pool.models.get(o.model); if (!parts) continue;
        const k = o.s / 1000, E = o.turn || o.tilt ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.tilt, 0, o.turn, 'ZXY')).elements : null, rot = E && [E[0], E[4], E[8], E[1], E[5], E[9], E[2], E[6], E[10]];
        for (const q of parts) { const col = q.paint === 'color' ? o.color : q.paint === 'rim' ? o.rim : q.paint === 'light' ? o.color : q.paint, c = mineral(o.a < .97 ? mix(ground, col, o.a) : col); out.push([q.hi, o.x / 1000 - .5, .5 - o.y / 1000, (o.z || 0) / 1000, k, k * (o.kz ?? 1), c[0], c[1], c[2], c[3], q.paint === 'light' ? o.glow || 1 : o.glow || 0, clamp(k, .02, 3.9) / 4, rot, q.lo]); }
        continue;
      }
      if (o.t === undefined && o.zh) [o.z, o.t] = o.zh;      // marks come here without passing through stack()
      const S = this.pool.shape(o, bevel);
      const c = mineral(o.a < .97 ? mix(ground, o.color, o.a) : o.color);
      if (o.a > .97 && o.w * o.h > 2e5) ground = o.color;
      const k = S.k, kz = S.kz, dim = Math.max(o.w || 0, o.h || 0) / 1000;
      out.push([S.b, o.x / 1000 - .5, .5 - o.y / 1000, (o.z || 0) / 1000, k, kz, c[0], c[1], c[2], c[3], o.glow || 0, clamp(dim, .02, 3.9) / 4, null]);
    }
    return out;
  }
  /** Set stones down. W: 12 numbers of the board->frame matrix. */
  put(list, W, veil, own, seed, rise = 1, tone = null, ta = 0, low = false, looms = 0) {
    const W0 = W[0], W1 = W[1], W2 = W[2], W3 = W[3], W4 = W[4], W5 = W[5], W6 = W[6], W7 = W[7], W8 = W[8], W9 = W[9], W10 = W[10], W11 = W[11];
    for (let j = 0; j < list.length; j++) {
      const p = list[j], b = low && p[13] || p[0], o = b.next(), a = b.a, x = p[1], y = p[2], z = p[3] * rise, k = p[4], kz = p[5] * rise, R = p[12];
      if (R) for (let i = 0; i < 12; i += 4) { const A = W[i], C = W[i + 1], D = W[i + 2]; a[o + i] = (A * R[0] + C * R[3] + D * R[6]) * k; a[o + i + 1] = (A * R[1] + C * R[4] + D * R[7]) * k; a[o + i + 2] = (A * R[2] + C * R[5] + D * R[8]) * kz; }
      else { a[o] = W0 * k; a[o + 1] = W1 * k; a[o + 2] = W2 * kz; a[o + 4] = W4 * k; a[o + 5] = W5 * k; a[o + 6] = W6 * kz; a[o + 8] = W8 * k; a[o + 9] = W9 * k; a[o + 10] = W10 * kz; }
      a[o + 3] = W0 * x + W1 * y + W2 * z + W3; a[o + 7] = W4 * x + W5 * y + W6 * z + W7; a[o + 11] = W8 * x + W9 * y + W10 * z + W11;
      if (tone) { a[o + 12] = lerp(p[6], tone[0], ta); a[o + 13] = lerp(p[7], tone[1], ta); a[o + 14] = lerp(p[8], tone[2], ta); } else { a[o + 12] = p[6]; a[o + 13] = p[7]; a[o + 14] = p[8]; }
      a[o + 15] = p[9]; a[o + 16] = looms > 0 ? Math.max(veil, looms * this.looms(b, a, o)) : veil; a[o + 17] = p[10]; a[o + 18] = Math.floor((seed + x * 7.3 + y * 13.7) * 97 % 512 + 512) + p[11]; a[o + 19] = own;
    }
  }

  /** A stone of the boards around that is so large and so close that there is nothing to see of it but a blank side (the wall of a labyrinth, when you are in a small board at its foot): 1 if it had better be gone. */
  looms(b, a, o) {
    const n2 = Math.hypot(a[o + 2], a[o + 6], a[o + 10]), top = a[o + 11] + n2 * (b.tall ?? 0); if (!(top > .3) || !b.box) return 0;
    const n0 = Math.hypot(a[o], a[o + 4], a[o + 8]), n1 = Math.hypot(a[o + 1], a[o + 5], a[o + 9]), e = this.eye.position, x = e.x - a[o + 3], y = e.y - a[o + 7], z = e.z - a[o + 11], X = n0 * b.box[0], Y = n1 * b.box[1];
    const dx = Math.max(0, Math.abs((x * a[o] + y * a[o + 4] + z * a[o + 8]) / n0) - X), dy = Math.max(0, Math.abs((x * a[o + 1] + y * a[o + 5] + z * a[o + 9]) / n1) - Y), dz = Math.max(0, (x * a[o + 2] + y * a[o + 6] + z * a[o + 10]) / n2 - n2 * b.tall);
    return ss(2.2, 4, 2 * Math.max(X, Y) / Math.max(.05, Math.hypot(dx, dy, dz))) * ss(.3, .5, top);
  }

  /* ---------- painting ---------- */
  render() {
    if (this.aleph.passage()) return;      // inside the Aleph nothing else is drawn
    const c = this.cam, now = this.now; if (++this.tick % 3 === 0) this.pool.stir();
    // only the light is moving: the stones may stay where they lie
    if (!this.fresh && now >= this.until && this.settled && this.laid === c.place) { this.aim(); for (const f of this.fx) f.frame(this); if (now > this.landed + 1500 && !this.lock) this.pool.bed.ease(); this.shoot(); this.budget = 7; this.wash(); this.ahead(); this.sooner(); return; }
    this.fresh = false; this.laid = c.place; this.budget = this.tick < 12 ? 60 : this.settled ? 9 : 5; this.visible = []; this.world.frame = this.tick;
    this.wash();
    // springs: the cell under your hand rises a little
    this.springs(); this.panes();
    let p = c.place, M4 = this.rail3(p, c.slot, c.t); const t = c.slot ? c.t : 0;
    // the way in, from the board you are leaving (0) outwards. own: does it belong to the view, or merely stand around it?
    const way = this.way = [{ slot: c.slot, core: c.slot && this.target().core, own: c.slot ? 1 - ss(.35, .92, t) : 1 }];
    let sc = M4.getMaxScaleOnAxis(); let hops = 0;
    while (hops < 6 && (sc < 60 || hops < 2)) { const u = this.up(p); if (!u.core.v.stones) this.layout(u.core, this.cellOf(this.up(u).core, u.slot).tint); M4 = M4.multiply(this.cell3(u.core, p.slot).invert()); way.push({ slot: p.slot, core: p.core, own: 0 }); sc = M4.getMaxScaleOnAxis(); p = u; hops++; if (!isFinite(sc)) break; }
    this.hold3(c.place, c.slot); const up = this.up(p); if (this.moved < 9) this.dye(up.core); const { tint = M.lapis, pass } = this.cellOf(up.core, p.slot); if (pass !== undefined) p.core.v.pass = pass;      // the outermost one, too, is held by the board around it
    this.embers(way);
    this.aim(); this.pool.begin(); this.plates.begin(); for (const f of this.fx) f.begin?.(this); this.shadowDirty = true; this.due = 0;
    this.ground = Math.min(M4.elements[14], -.5); this.culls = true; this.board(p.core, M4, tint, 0, c.place, 0, 1, hops); this.culls = false;
    this.decorate(); this.burden.lay(); for (const f of this.fx) f.frame(this);
    this.pool.end(); this.plates.end();
    this.shoot(); if (this.budget > 1) this.sooner();
    if (this.tick % 120 === 0) { this.tidy(); this.sweep3(); }
  }

  /** Around a board that would finish the one it stands in, the rim glows; and on, outwards, for as long as each would finish the next. */
  embers(way) {
    const over = this.focus.core.over; let lit = this.lock || !over ? 1 : over === 'won' ? 0 : .25, p = this.cam.place;      // on a lost board the piece that beat you burns brighter than the way out
    for (let h = 0; h < way.length; h++) {
      if (h) p = this.up(p); const w = way[h]; if (!w.slot) continue; const v = p.core.v, is = lit && this.world.loaded(p.core, w.slot); if (!is) lit *= p.core.over === 'won' ? 0 : .3;
      const to = is ? lit : 0, x = v.ember || 0; v.ember = this.reduced || Math.abs(to - x) < .01 ? to : x + (to - x) * .09; if (v.ember !== to) this.touch(60); w.ember = v.ember;
    }
  }
  /** A ring of stone around a cell, cut once and kept. */
  rim(core, top, col, w, z, glow) {
    const key = col + w + '/' + Math.round(top + z), all = this.rims ||= new Map(); let l = all.get(key); if (!l) { const C = this.carver; C.reset(1); C.strokeStyle = col; C.lineWidth = w; C.at(top + z, 26); C.glow = 1; C.beginPath(); C.roundRect(w / 2 - 6, w / 2 - 6, B - w + 12, B - w + 12, 60); C.stroke(); if (all.size > 200) all.clear(); all.set(key, l = this.flat(C.ops, col, 10)); }
    for (const p of l) p[10] = glow; return l;
  }

  /** The lamps that others have left on a cell, cut once and kept. */
  dish(n, top) { const k = n > 9 ? 10 : n > 1 ? 2 : 1, z = Math.round(top), key = k + '/' + z, all = this.dishes ||= new Map(); let l = all.get(key); if (!l) { const C = this.carver; C.reset(1); dish(C, k, z); l = this.flat(C.ops, M.jasper, 10); if (this.pool.models.has('flame')) { if (all.size > 200) all.clear(); all.set(key, l); } } return l; }

  /** Lay a board and, inside its cells, the boards within. hops: how many boards above the one in view.
      This runs for every cell in sight in every frame of a flight, so it works in plain numbers (12 of them: three rows of a matrix) and makes nothing that has to be thrown away. */
  board(core, W4, tint, depth, place, own, fade, hops) {
    if (hops >= -1) tint = this.hue(core, hops, tint);
    if (core.game.board3) { const q = core.game.board3(this, core, W4, { tint, own: hops >= 0 ? this.way[hops].own : own, fade, hops, px: this.pxAt(W4) }); if (q === true) return; if (q) W4 = q; }     // a game that stands in the round: true says it has done it all, a matrix says go on from there
    const e = W4.elements, F = this.rows[depth] ||= [new Float64Array(12), new Float64Array(12)], W = F[0], w = F[1]; for (let i = 0; i < 3; i++) { W[i * 4] = e[i]; W[i * 4 + 1] = e[4 + i]; W[i * 4 + 2] = e[8 + i]; W[i * 4 + 3] = e[12 + i]; }
    core.seen = Math.max(core.seen, this.tick);
    const c = this.carving(core, tint), v = core.v, px = this.pxAt(W4), here = hops === 0, path = hops >= 0 ? this.way[hops] : null;
    if (path) own = path.own; const culls = this.culls && !this.whole(W4);
    this.sand.board(core, W4, hops);
    const rise = hops >= 0 ? 1 : Math.max(.05, ss(120, 300, px)), tone = fade < .98 ? mineral(tint) : null, ta = 1 - fade, sd = (core.level * 3.1 + core.addr.length) % 50;
    const mine = hops === -1, few = this.relief(core.game).few, far = px < (few || mine && !this.low ? 380 : 900) && (hops < 0 || this.low);      // beside the board in view, so blurred, or small: the simpler cut will do. the board you are on your way into or out of (-1) stays fine
    this.put(c.base, W, 0, own, sd, rise, tone, ta, far, path ? 1 - own : 0);
    const D = v.D, map = this.layout(core, tint), held = v.pass, near = hops > 0, R = this.relief(core.game), q = R.inset, { x: ex, y: ey, z: ez } = this.eye.position, round = core.game.slot3, up = this.lifts(core), tall = core.type === 'lights' ? 1.15 : .55;      // a flame stands higher than its lamp; and what stands on the small boards has shadows too
    const lay = (en, p, ghost) => {
      const id = en.k.id, m0 = this.cur(en, D), g = here && !ghost && this.glass.size ? this.pane(core, id, m0, c) : null, m = g ? g.m : m0, k = scaleOf(m), X = round ? !g && core.game.seat3 ? core.game.seat3(en.k, core.s, v) : core.game.slot3(THREE, en.k, m, core.s, v, this.now)?.elements : null; let z = up ? this.liftOf(core, id) * k : 0;
      if (g) { z += g.z; if (X) X[14] += g.z; }
      if (X) for (let i = 0; i < 12; i += 4) { const A = W[i], C = W[i + 1], E = W[i + 2]; w[i] = A * X[0] + C * X[1] + E * X[2]; w[i + 1] = A * X[4] + C * X[5] + E * X[6]; w[i + 2] = A * X[8] + C * X[9] + E * X[10]; w[i + 3] = A * X[12] + C * X[13] + E * X[14] + W[i + 3]; }
      else {
        if (rise < 1 && !round) z *= rise;      // far boards are flatter, and what stands in them follows
        const s = k * B / 1000, x = (m[0] * 500 + m[2] * 500 + m[4]) / 1000 - .5, y = .5 - (m[1] * 500 + m[3] * 500 + m[5]) / 1000;      // as in lift3
        for (let i = 0; i < 12; i += 4) { const A = W[i], C = W[i + 1], E = W[i + 2]; w[i] = A * m[0] + C * -m[1]; w[i + 1] = A * -m[2] + C * m[3]; w[i + 2] = E * s; w[i + 3] = A * x + C * y + E * z + W[i + 3]; }
      }
      const x = w[3], y = w[7], S = Math.sqrt(Math.max(w[0] * w[0] + w[4] * w[4] + w[8] * w[8], w[1] * w[1] + w[5] * w[5] + w[9] * w[9], w[2] * w[2] + w[6] * w[6] + w[10] * w[10]));
      if (near && id !== path.slot && Math.hypot(x, y) > 5.5 + S * .7 + Math.max(0, -w[11]) * .6) return;      // out of sight: a slanted board reaches far back, where the view is wider. never the way in
      const a0 = ghost ? 1 - clamp((this.now - en.t0) / D) * (en.glide ? 0 : 1) : en.pop && en.from ? clamp((this.now - en.t0) / D) : 1, on = path !== null && path.slot === id;
      const wide = S * (p.wide ?? this.girth(p)), T = S > 0 ? Math.max(p.tall, tall) : 0, off = culls && !on && !g ? this.off(x, y, w[11], w[2] * T, w[6] * T, w[10] * T) : -1, gone = off > 0 && this.away > wide, unseen = off > S * .9;      // beside the picture; and so far that not even its shadow falls into it
      const dx = x - ex, dy = y - ey, dz = w[11] - ez, cpx = S * this.focal / Math.max(.3, Math.sqrt(dx * dx + dy * dy + dz * dz)), r = S, veil = Math.max(1 - a0, on ? faceVeil(r) : 0, g ? .985 * ss(0, .8, g.clear) : 0);
      if (gone) { if (!ghost && !en.k.solid && cpx > 22 && a0 === 1) this.yonder(core, en.k, off / S, cpx > (this.low ? 330 : 230) && depth < 3 && Math.hypot(x, y) < 1.7); return; }
      this.put(p.tile, w, 1 - a0, own, sd, rise, tone, ta, far || cpx < (this.low ? 130 : 90));
      if (!ghost && !en.k.solid && cpx > 22) {
        let al = on ? childAlpha(r) : childAlpha(clamp(cpx / this.frame.size)); al *= a0 * (hops < 0 ? fade : 1); if (en.k.dim) al *= lerp(en.k.dim, 1, ss(.16, .4, r)); if (g) al = lerp(al, 1, g.clear);      // a floor keeps its boards quiet until you come close
        const child = al > .01 && (on && path.core || core.kids.get(id) || this.spend(() => this.world.child(core, id, on || this.budget > 0)));
        if (child) {
          child.seen = Math.max(child.seen, this.tick); if (en.k.pass !== undefined) child.v.pass = en.k.pass;
          const cube = child.game.board3 && cpx > 22; if (cube) child.v.under = p.face.length;
          const solid = on || cube || g && g.x > .1 && (child.v.stones?.has(en.k.tint) || this.early(child, en.k.tint)) || (cpx > (this.low ? 330 : 230) && depth < 3 && Math.hypot(x, y) < 1.7 && (child.v.stones?.has(en.k.tint) || this.budget > 2 && this.early(child, en.k.tint)));
          // the way in begins as it was at rest, a small board as its picture on a flat stone, and what stands on it grows up through that
          const go = on && !here || cube ? 1 : this.cam.t, come = on ? ss(0, .45, go) : 0, small = on && go < .6 && k * this.frame.size < (this.low ? 330 : 230);
          const top = p.top / 1000 * rise + (solid ? TRAY * q * lerp(on && small ? 0 : ss(120, 300, cpx), 1, come) : 0);
          if (r > .04 && r < .6 && !unseen) this.visible.push(child);
          if (solid) {
            const cm = new THREE.Matrix4().set(w[0] * q, w[1] * q, w[2] * q, w[2] * top + w[3], w[4] * q, w[5] * q, w[6] * q, w[6] * top + w[7], w[8] * q, w[9] * q, w[10] * q, w[10] * top + w[11], 0, 0, 0, 1);
            this.spend(() => this.board(child, cm, en.k.tint, depth + 1, place, on ? 1 : own, lerp(small ? 0 : clamp(al * 1.1), 1, come), on ? hops - 1 : g ? -1 : -9));
            if (small) this.picture(child, en.k.tint, w, q, top, al * (1 - ss(.15, .6, go)), own);
          } else if (unseen) this.yonder(core, en.k, off / S); else this.picture(child, en.k.tint, w, q, top, al, own);
          if (r < .9 && this.world.loopAt(core, id)) this.aleph.orb(core, id, new THREE.Matrix4().set(...w, 0, 0, 0, 1), p.top / 1000, on ? 1 - ss(.3, .8, r) : 1, own);
        } else if (al > .01) this.touch(60);
      }
      if (on && path.ember > .01) this.put(this.rim(core, p.brim, EMBER, 17, 15, 10 + path.ember * HEAT), w, 0, 1, sd);
      if (veil < .995) this.put(p.face, w, veil, own, sd, rise, tone, ta, far || cpx < (this.low && !few ? 260 : here || mine ? 60 : 130));
      if (v.lamps && !ghost && hops >= -1) { const n = v.lamps.get(id); if (n) this.put(this.dish(n, p.brim), w, on ? veil : 0, own, sd, rise); }      // somebody was here (lamps.js)
    };
    // the way in comes first: what you look at has first call on the frame's time
    const way = path && map.get(path.slot); if (way && c.cells.has(path.slot)) lay(way, c.cells.get(path.slot), false);
    if (c.row !== map) { c.row = map; c.pairs = []; for (const [id, p] of c.cells) { const en = map.get(id); if (en && !en.k.hide) c.pairs.push(en, p); } }
    for (let i = 0, l = c.pairs; i < l.length; i += 2) if (l[i] !== way) lay(l[i], l[i + 1], false);
    if (c.ghosts) for (const [en, p] of c.ghosts) if (this.now - en.t0 < D) lay(en, p, true);
    this.held(core, held, map, path?.slot);
    if (c.over.length) this.put(c.over, W, path ? 1 - own : 0, own, sd, rise);
  }
  /** Are the middles of all cells of a board in the picture? */
  whole(M4) { const m = M4.elements, s = this.side, r = -.71 * M4.getMaxScaleOnAxis(); for (let i = 0; i < 16; i += 4) if (-(s[i] * m[12] + s[i + 1] * m[13] + s[i + 2] * m[14] + s[i + 3]) > r) return false; return true; }
  /** How far beside the picture a point of the frame lies; below zero if it is in it. away: how far all of what stands there stays beside it, up to its top (tx, ty, tz) and out to the end of its shadow on the lowest ground. */
  off(x, y, z, tx, ty, tz) {
    const s = this.side, l = this.slant, high = Math.max(0, z + tz - this.ground); let o = this.away = -1e9;
    for (let i = 0; i < 4; i++) { const j = i * 4, d = -(s[j] * x + s[j + 1] * y + s[j + 2] * z + s[j + 3]), t = d - (s[j] * tx + s[j + 1] * ty + s[j + 2] * tz), e = Math.min(d, t + l[i] * high); if (d > o) o = d; if (e > this.away) this.away = e; }
    return o;
  }
  /** How far the stones of a cell reach out from its middle: a tile may be larger than its cell. Until its shapes have been laid once, nobody knows. */
  girth(p) {
    let wide = .72, tall = 0; for (const l of [p.tile, p.face]) for (const q of l) { const b = q[0].tall === undefined ? q[13] : q[0]; if (b?.tall === undefined) { p.tall = 0; return 1e9; } const r = Math.max(q[4], q[5]); wide = Math.max(wide, Math.hypot(q[1], q[2]) + (q[12] ? b.span * r : b.wide * q[4])); tall = Math.max(tall, q[3] + (q[12] ? b.span * r : b.tall * q[5])); }
    p.tall = tall; return p.wide = wide;
  }
  /** This cell is out of sight. What lies in it will be wanted as soon as you move: note it down. */
  yonder(core, k, o, big = false) {
    const kid = core.kids.get(k.id); if (kid) { kid.seen = Math.max(kid.seen, this.tick); if (k.pass !== undefined) kid.v.pass = k.pass; if (kid.game.board3) return; if (big ? kid.v.stones?.has(k.tint) : this.printed(kid, k.tint)) return; }
    const l = this.beyond[this.due++] ||= {}; l.o = o; l.core = core; l.id = k.id; l.tint = k.tint; l.pass = k.pass; l.big = big;
  }
  /** And make it ready in time that is left over, the nearest first. */
  sooner() {
    const L = this.beyond; while (this.due && this.budget > 1 && !this.painter.full) {
      let b = 0; const n = this.due - 1; for (let i = 1; i <= n; i++) if (L[i].o < L[b].o) b = i; const l = L[b]; const kid = this.spend(() => this.world.child(l.core, l.id)); if (l.pass !== undefined) kid.v.pass = l.pass;
      if (!kid.game.board3) { if (l.big) { if (!this.early(kid, l.tint)) return; } else if (!this.print(kid, l.tint, true)) { this.due = 0; return; } } L[b] = L[n]; L[n] = l; this.due = n;
    }
  }
  pxAt(m) { const e = m.elements, s = m.getMaxScaleOnAxis(), d = Math.max(.3, v1.set(e[12], e[13], e[14]).distanceTo(this.eye.position)); return s * this.focal / d; }

  springs() {
    const core = this.cam.place.core, id = this.settled && (!core.over || this.falls(core)) && !core.v.grip ? this.cursor || this.hover : null, L = core.v.lift3 ||= new Map(); if (id && !L.has(id)) L.set(id, { x: 0, v: 0 });
    for (const [k, s] of L) { const to = k === id ? .075 : 0; s.v += (to - s.x) * .12; s.v *= .72; s.x += s.v; if (Math.abs(s.x - to) + Math.abs(s.v) > 4e-4) this.touch(50); else { s.x = to; if (!to) L.delete(k); } }
  }

  /** Marks that belong to your hand, not to the board. */
  decorate() {
    const core = this.cam.place.core; if (!this.settled) return; const v = core.v, C = this.carver, map = this.layout(core, v.tint), mark = (id, col, w, z, glow, at) => {
      if (core.game.mark3 && core.game.mark3(this, core, id, col, w, z, glow)) return;
      const e = map.get(id) || (at && { k: { id }, m: at }); if (!e) return; const f = this.seat3(core, e).elements, c = this.carving(core).cells.get(id);
      this.put(this.rim(core, c ? c.brim : 0, col, w, z, glow), [f[0], f[4], f[8], f[12], f[1], f[5], f[9], f[13], f[2], f[6], f[10], f[14]], 0, 1, 3);
    };
    const door = this.wound(core) || this.choosing && this.shut(core);      // the way on: into a lost board through the piece that beat you, into a shut one through the cell that holds the key
    if (this.choosing) { for (const e of map.values()) if (!e.k.hide) { const way = e.k.id === door || !core.over && this.world.loaded(core, e.k.id); mark(e.k.id, way ? EMBER : M.gold, way ? 56 : 30, 4, way ? GLOW : .5 + .4 * Math.sin(this.now / 260)); } } else if (door && !this.lock) { mark(door, EMBER, 56, 4, GLOW); }
    const falls = this.falls(core), h = this.cursor || this.hover, gold = this.cursor || this.choosing || falls; if (falls) for (const [id] of this.world.well.offers(core)) if (id !== h) mark(id, M.gold, 30, 4, this.reduced ? .8 : TIDE);
    if (h && !v.grip && map.has(h) && (!core.over || this.choosing || falls)) mark(h, gold ? M.gold : M.shell, gold ? 54 : 26, 6, gold ? 1.4 : .35);
    if (this.hint) {
      const p = (this.now - this.hint.t0) / 2400;
      if (p < 1) { const a = this.hint.a, g = 1.2 + Math.sin(this.now / 150); if (a.slot && map.has(a.slot)) { mark(a.slot, M.gold, 70, 8, g); if (a.to) mark(a.to, M.gold, 70, 8, g); } this.arrow(core, a, map, g); this.touch(60); } else this.hint = null;
    }
  }
  arrow(core, a, map, glow) {
    if (core.game.arrow3 && core.game.arrow3(this, core, a, glow)) return;
    const d = a.dir || a.key, r = { right: 0, down: 1, left: 2, up: 3 }[d], C = this.carver, slot = a.slot && map.has(a.slot) ? this.cur(map.get(a.slot), core.v.D) : null; C.reset(1); C.glow = glow * .8; C.at(slot ? 210 : 190, 34);
    if (r !== undefined) { const c = slot ? apply(slot, 500, 500) : [500, 500], k = slot ? clamp(scaleOf(slot) * 2.6, .3, 1) : 1; C.translate(...c); C.rotate(r * Math.PI / 2); C.scale(k, k); C.translate(26 * Math.sin(this.now / 130), 0); C.fillStyle = M.gold; C.beginPath(); C.moveTo(-160, -26); C.lineTo(60, -26); C.lineTo(60, -110); C.lineTo(190, 0); C.lineTo(60, 110); C.lineTo(60, 26); C.lineTo(-160, 26); C.closePath(); C.fill(); }
    else if (a.x != null && !slot) { C.strokeStyle = M.gold; C.lineWidth = 14; C.beginPath(); C.arc(a.x, a.y, 60, 0, 7); C.stroke(); }
    this.put(this.flat(C.ops, M.gold, 12), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 0, 1, 3);
  }

  /* ---------- pictures: small boards are one tile each, drawn by the 2D painter ---------- */
  /** w: the cell, 12 numbers; the picture is q times its size and lies `top` above its foot. */
  picture(core, tint, w, q, top, alpha, own) {
    const t = this.print(core, tint); if (!t) return;
    t.used = this.tick; if (t.born === undefined) return; const a = clamp((this.now - t.born) / 260); if (a < 1) this.touch(60);
    const b = this.plate, o = b.next(), A = b.a; for (let i = 0; i < 12; i += 4) { const z = w[i + 2]; A[o + i] = w[i] * q; A[o + i + 1] = w[i + 1] * q; A[o + i + 2] = z * q; A[o + i + 3] = z * top + w[i + 3] + z * q * .004; }
    A[o + 12] = A[o + 13] = A[o + 14] = 1; A[o + 15] = t.l; A[o + 16] = alpha * a; A[o + 17] = 0; A[o + 18] = (t.l * 7) + .24; A[o + 19] = own;
  }
  /** The picture of a board, if there is one. */
  hung(core, tint) { const pass = core.v.pass?.key, sort = typeof pass === 'string' ? pass : ''; if (core.pics) for (const p of core.pics) if (p.tint === tint && p.sort === sort) return p; return null; }      // by hand: joining and looking up a name for every picture in every frame adds up
  /** Is it as the board is now? Then it is kept for the moment when the board comes into sight, unless its place is needed for one that is. */
  printed(core, tint) { const t = this.hung(core, tint); if (!t) return false; t.used = Math.max(t.used || 0, this.tick - 3); return t.ver === core.ver || !!t.ask; }
  /** The picture of a board; one that is missing or out of date is given to the painter if there is time. soon: nobody can see it yet, so it takes no place from another that was wanted lately. */
  print(core, tint, soon = false) {
    let t = this.hung(core, tint);
    if (this.portrait && (!t || t.ver !== core.ver)) this.lacks++;      // it has to wait until every picture on it is there
    if ((!t || t.ver !== core.ver) && !t?.ask) {
      const none = this.dry > 4 && this.dryAt >= this.tick - 1; if (this.budget <= 0 || this.painter.full) { if (!this.portrait && !soon && (t || !none)) this.touch(60); }      // where every place is taken, waiting does not help
      else {
        if (!t) { if (this.dryAt === this.tick && !this.portrait) return null; const l = this.picFree.pop() ?? this.stealPicture(soon ? 90 : 2); if (l === undefined) { if (!soon && !this.portrait) { this.dry = this.dryAt === this.tick - 1 ? this.dry + 1 : 1; this.dryAt = this.tick; if (this.dry < 5) this.touch(60); } return null; } const pass = core.v.pass?.key; t = { l, tint, sort: typeof pass === 'string' ? pass : '', core, used: soon ? this.tick - 3 : this.tick }; (core.pics ||= []).push(t); this.picOf.add(t); }
        this.spend(() => this.drawPicture(core, tint, t));
      }
    }
    return t;
  }
  stealPicture(age = 2) { let old = null; for (const t of this.picOf) if (t.used < this.tick - age && (!old || t.used < old.used)) old = t; if (!old) return; this.picOf.delete(old); old.ask = null; old.core.pics.splice(old.core.pics.indexOf(old), 1); return old.l; }
  /** Have a board painted. t: where its picture hangs. */
  drawPicture(core, tint, t) {
    const g = this.painter.pen, v = core.v, keep = { map: v.map, ver: v.ver, tint: v.tint, ghosts: v.ghosts, wasLive: v.wasLive };
    v.map = null; v.ghosts = null; g.start(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, PIC, PIC); g.globalAlpha = 1; const won = v.wonAt, lit = v.flash; v.wonAt = 0; v.flash = null; this.vector(g, core, [PIC / B, 0, 0, PIC / B, 0, 0], tint, 1, false); v.wonAt = won; v.flash = lit; if (keep.map) Object.assign(v, keep);
    let late = false; const ask = t.ask = { ver: core.ver }; this.painter.paint((...p) => { if (!late) this.hang(t, ...p); else if (t.ask === ask) { this.wet.push([t, ask, ...p]); if (t.used > this.tick - 3) this.touch(60); else this.dirty = true; } }); late = true;
  }
  /** What the painter has finished. */
  wash() { this.painter.mind(); while (this.wet.length && this.budget > 0) { const [t, ask, ...p] = this.wet.shift(); if (t.ask === ask) this.spend(() => this.hang(t, ...p)); } }
  /** The painter is done with it: up on the wall. small: its smaller versions, one behind the other. */
  hang(t, big, small) {
    t.ver = t.ask.ver; t.ask = null; t.born ??= this.now; const r = this.r3, gl = r.getContext(), all = new Uint8Array(small.buffer);
    r.state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(this.pics).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, t.l, PIC, PIC, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(big.buffer)); for (let l = 1, n = PIC >> 1, at = 0; n; l++, at += n * n * 4, n >>= 1) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, t.l, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, all, at);
  }
  sweep3() { for (const c of this.world.cores.values()) if (c.v.stones && c.seen < this.tick - 600) c.v.stones = null; }

  /* ---------- the eye ---------- */
  resize(w, h) { this.W = w; this.H = h; this.r3.setPixelRatio(1); this.r3.setSize(w, h, false); this.lens.size(w, h); this.sand?.grains?.size(w, h); this.touch(200); }
  aim() {
    const { cx, cy, size } = this.frame, W = this.W || this.canvas.width, H = this.H || this.canvas.height, eye = this.eye, L = this.look, k = Math.min(1, this.rush);
    const tilt = clamp(this.tilt + L.y * .05 + k * .34, 0, 1.25), pan = L.x * .07, roll = 0, fov = 30 + k * 10;
    if (this.fitFor !== `${W},${H},${cx},${cy},${size}`) { this.fitFor = `${W},${H},${cx},${cy},${size}`; }
    // principal point at the middle of the frame; distance so that the near edge of the board fits
    eye.fov = fov; const f = this.focal = H / 2 / Math.tan(fov * Math.PI / 360), ct = Math.cos(this.tilt), st = Math.sin(this.tilt);
    const need = size * .99; let D = f / need + .5 * st; const f0 = H / 2 / Math.tan(15 * Math.PI / 180); D = (f0 / need + .5 * st) * lerp(1, .8, k);
    this.dist = D; const mid = .5 * ct * ct * .0; eye.up.set(0, 1, 0);
    D *= 1 - (this.jolt || 0); eye.position.set(Math.sin(pan) * Math.cos(tilt) * D, -Math.sin(tilt) * D, Math.cos(tilt) * Math.cos(pan) * D);
    eye.lookAt(0, mid, 0); eye.rotateZ(roll);
    // the board is foreshortened: put the middle of its picture, not its centre, in the frame
    const yt = .5 * ct / (D - .5 * st * -1 + 0) , yb = .5 * ct / (D - .5 * st); const off = (yb - yt) / 2 * f0 * (1 - k);
    eye.aspect = W / H; eye.setViewOffset(W, H, W / 2 - cx, H / 2 - cy + off * 1, W, H); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
    const P = m1.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).elements; for (let i = 0; i < 4; i++) { const a = i >> 1, s = i & 1 ? -1 : 1, x = P[3] + s * P[a], y = P[7] + s * P[4 + a], z = P[11] + s * P[8 + a], l = Math.hypot(x, y, z), o = i * 4; this.side[o] = x / l; this.side[o + 1] = y / l; this.side[o + 2] = z / l; this.side[o + 3] = (P[15] + s * P[12 + a]) / l; }      // the four sides of what is in sight
    this.mats.uniforms.uEye.value.copy(eye.position); this.hall.aim(); const K = this.lamps.key.position, s = this.side; for (let i = 0; i < 16; i += 4) this.slant[i >> 2] = Math.min(0, (s[i] * K.x + s[i + 1] * K.y + s[i + 2] * K.z) / Math.max(.05, K.z) - .15);      // which way shadows fall, and that they are soft
  }
  shoot() {
    const r = this.r3, u = this.mats.uniforms; u.uTime.value = this.now / 1000; u.uEmber.value = ss(.02, .2, this.rush); r.info.reset();
    this.hall.light();      // the hour, the air and the window (window.js)
    this.lens.render(this.scene, this.eye, { focus: this.focusAt || this.dist, dof: 1, expo: 1 + (this.kick || 0), rush: this.rushSigned || 0, time: this.now / 1000, mx: this.frame.cx / this.W, my: 1 - this.frame.cy / this.H, fade: this.fade ?? 1, ...this.aleph.lens }); this.hall.rest();
  }
  /** The view leans a little towards your hand. */
  lean(x, y) { this.look.tx = clamp(x, -1, 1); this.look.ty = clamp(y, -1, 1); this.lastIn = performance.now(); this.touch(60); }
  step(t) {
    // while somebody is looking, the room breathes; when they leave it alone it goes still
    if (!this.reduced && !document.hidden && t - this.lastIn < 90000 && (!this.low || (this.odd = !this.odd))) this.dirty = true;
    this.aleph.step(t); super.step(t); this.aleph.rest(); const dt = Math.min(50, t - (this.pt || t)); this.pt = t;
    // how fast are we falling?
    const c = this.cam, key = c.place && c.slot ? c.t * this.legLength(c.place, c.slot) : 0; let v = 0; if (c.slot && this.pk !== undefined && this.pslot === c.slot && this.pplace === c.place.core && dt > 0) v = (key - this.pk) / dt * 1000; this.pk = key; this.pslot = c.slot; this.pplace = c.place && c.place.core;
    if (c.slot || v) this.vel = v || this.vel || 0; else this.vel = 0; const a = 1 - Math.exp(-dt / 140); this.rushSigned = lerp(this.rushSigned || 0, clamp((this.vel || 0) / 5, -1, 1), a); this.rush = Math.abs(this.rushSigned); if (this.rush > .004) this.touch(50);
    const L = this.look; if (Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > .002) { const q = 1 - Math.exp(-dt / 260); L.x += (L.tx - L.x) * q; L.y += (L.ty - L.y) * q; this.touch(50); }
  }

  /* ---------- pointing ---------- */
  ray(x, y) { const r = this.caster ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2), this.eye); return r.ray; }
  onPlane(ray, m4) { const i = m4.clone().invert(), o = v1.copy(ray.origin).applyMatrix4(i), d = v2.copy(ray.direction).transformDirection(i); if (Math.abs(d.z) < 1e-6) return null; const k = -o.z / d.z; return k > 0 ? [o.x + d.x * k, o.y + d.y * k] : null; }
  toBoard(x, y) {
    if (!this.focal) return [-1, -1]; const core = this.cam.place.core, at = core.game.toBoard3 && core.game.toBoard3(this, core, x, y); if (at) return at; const c = this.carving(core), W = this.rail3(this.cam.place, this.cam.slot, this.cam.t), first = c.cells.values().next().value, k = first ? scaleOf(this.layout(core, core.v.tint).values().next().value.m) : 0;
    const p = this.onPlane(this.ray(x, y), W.multiply(new THREE.Matrix4().makeTranslation(0, 0, first ? first.brim / 1000 * k : 0))); return p ? [(p[0] + .5) * 1000, (.5 - p[1]) * 1000] : [-1, -1];
  }
  toScreen(x, y) {
    const core = this.cam.place.core, c = this.carving(core), first = c.cells.values().next().value, k = first ? scaleOf(this.layout(core, core.v.tint).values().next().value.m) : 0, p = v1.set(x / 1000 - .5, .5 - y / 1000, first ? first.brim / 1000 * k : 0).applyMatrix4(this.rail3(this.cam.place, null, 0)).project(this.eye);
    return [(p.x + 1) / 2 * this.W, (1 - p.y) / 2 * this.H];
  }
  slotAt(x, y) {
    if (!this.focal) return null; const core = this.cam.place.core; if (core.game.pick3) return core.game.pick3(this, core, x, y); const W = this.rail3(this.cam.place, this.cam.slot, this.cam.t), ray = this.ray(x, y), c = this.carving(core), list = [...this.layout(core, core.v.tint).values()]; let best = null, d = 1e9;
    for (const e of list) {
      if (e.k.hide) continue; const p = c.cells.get(e.k.id), m = this.cur(e, core.v.D), X = core.game.slot3 ? core.game.slot3(THREE, e.k, m, core.s, core.v, this.now) : null, L = new THREE.Matrix4().multiplyMatrices(W, X || lift3(m, 0));
      const i = L.invert(), o = v1.copy(ray.origin).applyMatrix4(i), q = v2.copy(ray.direction).applyMatrix3(new THREE.Matrix3().setFromMatrix4(i)); const top = (p ? p.brim : 0) / 1000, k = (top - o.z) / q.z;
      if (k > 0 && k < d && Math.abs(o.x + q.x * k) <= .5 && Math.abs(o.y + q.y * k) <= .5) { d = k - 1e-4; best = e.k.id; }
      if (p && p.h - p.brim > 120) for (let s = 1; s <= 4; s++) { const zz = top + (p.h / 1000 - top) * s / 4, kk = (zz - o.z) / q.z; if (kk > 0 && kk < d && Math.hypot(o.x + q.x * kk, o.y + q.y * kk) < .27) { d = kk; best = e.k.id; } }
    }
    return best;
  }
  slotNear(x, y) {
    const hit = this.slotAt(x, y); if (hit) return hit; const [bx, by] = this.toBoard(x, y), core = this.cam.place.core; let best = null, d = 1e12;
    for (const e of this.layout(core, core.v.tint).values()) { if (e.k.hide) continue; const [cx, cy] = apply(this.cur(e, core.v.D), 500, 500), q = (cx - bx) ** 2 + (cy - by) ** 2; if (q < d) { d = q; best = e.k.id; } } return best;
  }
  // a cell that holds its own board is entered through the Aleph
  dive(slot, dur) { return this.aleph.dive(slot) || super.dive(slot, dur); }
  climb(n = 1, dur) { return this.aleph.climb(n) || super.climb(n, dur); }
  arrive() { this.landed = this.now; super.arrive(); this.aleph.arrive(); }
  pace(d, dt) { return this.aleph.pace(d, dt); }
  crumble() { this.sand.crumble(); }
  crown(core, k) { this.sand.won(core, k, k ? null : core.v.hand); }
  feast(core, k) { this.sand.rain(core, k); }
  carry(core, slot, k) { this.sand.carry(core, slot, k); }
  locked(core, slot, k) { this.sand.locked(core, slot, k); }
  risen(core, slot) { this.sand.risen(core, slot); }
}
