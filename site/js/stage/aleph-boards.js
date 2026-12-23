// What the Aleph shows: portraits of real boards, carved and lit by the Stage itself, seen from above.
// Layer 0 is the board you are on. Then one of every game. Then boards this person has won, lost or left.
//
// Portraits are made one small step at a time, while nothing else is happening and an Aleph is in view.
import * as THREE from 'three';
import { M, Rng, hash, palette } from '../lib.js';
import { World } from '../world.js';
import { GAMES, IDS } from '../games/index.js';

const TINTS = [M.lapis, M.carnelian, M.malachite, M.shell, M.amethyst, M.turquoise, M.jasper, M.slate, M.rose];
const ONE = new THREE.Matrix4(), NEAR = new THREE.Matrix4().makeScale(1.4, 1.4, 1.4).setPosition(-.02, .2, 0);      // the cube stands up, so it is taken from closer

export class Boards {
  constructor(stage) {
    const low = stage.low, size = this.size = low ? 256 : 512; this.stage = stage; this.past = low ? 4 : 8; this.count = 1 + IDS.length + this.past;
    this.rt = new THREE.WebGLArrayRenderTarget(size, size, this.count, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.rt.texture.anisotropy = 4;
    this.tmp = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: low ? 0 : 4 });
    this.eye = new THREE.OrthographicCamera(-.515, .515, .515, -.515, .1, 6); this.eye.position.set(0, 0, 2.3); this.eye.updateMatrixWorld();
    this.copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: this.tmp.texture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(sqrt(clamp(texture2D(t, u).rgb * .25, 0., 1.)), 1.); }' }));
    this.copy.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.copy); this.flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    /** For the shaders: which layer to show for each wish, so that nothing is ever empty. */
    this.have = new Array(this.count).fill(false); this.of = new Array(this.count).fill(-1); this.lay = new Float32Array(40); this.ready = 0; this.job = null; this.gen = 0;
    this.zoo = new World({ seed: 'aleph', law: 'mixed', intro: [], saved: {} }); this.cast = IDS.map((id, i) => this.deal(id, i)); this.kept = [];
    queueMicrotask(() => stage.ready.then(() => { this.gen++; for (const c of this.cast) c.v.stones = null; for (const h of this.kept) h.core.v.stones = null; }));      // the sculptures have arrived: everything is cut again
  }
  /** One board of each game, some moves in. */
  deal(id, i) {
    const w = this.zoo, addr = `${9000 + i}-a${i}`, game = GAMES[id], rng = new Rng(hash('aleph/' + id)), c = { addr, type: id, game, level: 9000, hard: .5, deal: 0, n: 0, ver: 1, over: null, touched: true, v: {}, kids: new Map(), seen: 0 };
    c.s = game.init(rng, { hard: .5, pure: false, law: 'mixed' }); w.cores.set(addr, c); c.tint = TINTS[i % TINTS.length]; c.fresh = true; return c;
  }
  /** Play it for a while, so that it looks like a game and not like a box. */
  play(c) {
    if (!c.fresh) return; c.fresh = false; const keep = JSON.stringify(c.s), ctx = () => ({ rng: new Rng(hash(c.addr + '/' + c.n)), v: c.v, now: 0, level: 0, sound() {}, say() {} });
    try {
      for (let i = 0; i < ({ cube: 0, chess: 3, reversi: 7, four: 5, tictactoe: 2, lights: 2 }[c.type] ?? 6); i++) {
        const before = JSON.stringify(c.s), a = c.game.auto(c.s, ctx().rng); if (!a) break; c.game.act(c.s, a, ctx()); c.n++;
        for (let k = 0; k < 40 && !c.game.status(c.s) && c.game.pending?.(c.s); k++) { c.n++; c.game.step(c.s, ctx()); }
        if (c.game.status(c.s)) { c.s = JSON.parse(before); break; }
      }
    } catch { c.s = JSON.parse(keep); }
    c.v = {}; c.ver++;
  }

  /** The boards of this person, newest first: [{ addr, type, level, over, deal, s, core, layer }]. */
  history() {
    const w = this.stage.world, all = new Map(), there = (a, t) => (a.includes('-') && !w.cores.has(a.slice(0, a.lastIndexOf('-')))) || w.typeOf(a) === t;      // a save from an older labyrinth may name boards that are not here any more
    for (const [addr, o] of Object.entries(w.saved || {})) if (GAMES[o.type] && there(addr, o.type)) all.set(addr, { addr, type: o.type, s: o.s, deal: o.deal, over: o.over, at: o.t > 1e12 ? o.t : 0, n: o.n });
    for (const c of w.cores.values()) if (c.touched) all.set(c.addr, { addr: c.addr, type: c.type, s: c.s, deal: c.deal, over: c.over, at: Date.now(), n: c.n, live: c });
    for (const h of all.values()) h.level = w.level(h.addr);
    return [...all.values()];
  }
  /** Keep portraits of these boards. The mirror is a second world with the same seed, so that looking changes nothing. */
  keep(list) {
    const w = this.stage.world; if (!this.mirror || this.mirror.seed !== w.seed || this.mirror.law !== w.law || this.mirror.of !== w) { this.mirror = new World({ seed: w.seed, law: w.law, intro: w.intro, landing: w.landing, saved: w.saved || {} }); this.mirror.of = w; this.kept = []; }
    const old = this.kept, sig = h => h.addr + JSON.stringify(h.s) + h.over; this.kept = []; list = list.slice(0, this.past); const stay = new Set(list.map(sig));
    for (const h of list) {
      const k = sig(h); let e = old.find(o => o.sig === k);
      if (!e) { const free = Array.from({ length: this.past }, (_, i) => 1 + IDS.length + i).find(l => !old.some(o => o.layer === l && stay.has(o.sig)) && !this.kept.some(o => o.layer === l));
        e = { sig: k, layer: free, done: false, core: { addr: h.addr, type: h.type, game: GAMES[h.type], level: h.level, hard: 0, deal: h.deal, n: h.n, ver: 1, over: h.over, touched: true, v: {}, kids: new Map(), seen: 0, s: JSON.parse(JSON.stringify(h.s)) } }; this.have[free] = false; this.dirty = true; }
      this.mirror.cores.set(h.addr, e.core); this.kept.push(e);
    }
  }
  /** The tint of a board comes from the cell it sits in; for a portrait any fitting mineral will do. */
  tintOf(core) { return core.tint ||= TINTS[hash(core.addr) % TINTS.length]; }

  /** Not yet made, or made before the sculptures came. */
  want(l) { return !this.have[l] || this.of[l] !== this.gen; }
  next() {
    const s = this.stage, here = s.cam.place.core, tint = s.cellOf(s.up(s.cam.place).core, s.cam.place.slot).tint || M.lapis;
    if (this.want(0) || this.hereSig !== here.addr + here.ver + tint) return { layer: 0, core: here, world: s.world, tint, sig: here.addr + here.ver + tint };
    for (const l of this.wish || []) if (this.want(l)) { const e = this.kept.find(q => q.layer === l), c = this.cast[l - 1]; if (e) return { layer: l, core: e.core, world: this.mirror, tint: this.tintOf(e.core) }; if (c) return { layer: l, core: c, world: this.zoo, tint: c.tint }; }      // a line is about to be said about this one
    const h = this.kept.find(e => this.want(e.layer)); if (h && this.ready > 5) return { layer: h.layer, core: h.core, world: this.mirror, tint: this.tintOf(h.core) };
    const order = this.order ||= ['chess', 'ur', 'tetris', 'cube', 'mancala', '2048', 'reversi', 'maze', 'snake', 'four', 'lights', 'mines', 'hanoi', 'nonogram', 'sokoban', 'pegs', 'fifteen', 'tictactoe'].map(id => IDS.indexOf(id)).filter(i => i >= 0);
    const i = order.find(i => this.want(1 + i)); if (i !== undefined) return { layer: 1 + i, core: this.cast[i], world: this.zoo, tint: this.cast[i].tint };
    if (h) return { layer: h.layer, core: h.core, world: this.mirror, tint: this.tintOf(h.core) };
    return null;
  }
  /** One step of work. Call after the frame has been shown. Answers true if there may be time for another, false if not in this frame. */
  step(now, budget = 5) {
    const s = this.stage; let j = this.job;
    if (!j || j.gen !== this.gen) { j = this.job = this.next(); if (!j) return false; j.gen = this.gen; if (j.core.fresh) { this.play(j.core); return true; } }
    const keep = { world: s.world, visible: s.visible, budget: s.budget, way: s.way, atOnce: false }; s.atOnce = true; s.world = j.world; s.visible = []; s.budget = budget; s.way = [];
    let full = false; s.stealPicture = () => { const l = Object.getPrototypeOf(s).stealPicture.call(s); if (l === undefined) full = true; return l; };      // no room for a small picture yet: wait for one to be forgotten
    this.busy = true; s.fresh = true; s.pool.begin(); s.plates.begin();      // a portrait is made of the same stones as the view, which must be laid again afterwards
    try { s.board(j.core, j.core.type === 'cube' ? NEAR : ONE, j.tint, 0, null, 1, 1, -1); } catch (e) { console.error('aleph', j.core.type, e); }
    const spent = s.budget <= 0; s.pool.end(); s.plates.end(); this.busy = false; Object.assign(s, keep); delete s.stealPicture;
    if (full && (j.waits = (j.waits || 0) + 1) < 12) return false; if (spent) return true;
    let young = false; for (const t of s.picOf.values()) if (now - t.born < 280) { t.born = now - 300; young = true; } if (young) return true;      // no slow fading in for a portrait
    this.shoot(j); this.job = null; return true;
  }
  /** Take the portrait: the same stones, the same lamps, a second eye straight above. */
  shoot(j) {
    const s = this.stage, r = s.r3, u = s.mats.uniforms, eye = u.uEye.value.clone(), pool = u.uPool?.value.clone(), hide = s.aleph.things.filter(o => o.visible); hide.forEach(o => (o.visible = false)); s.sand?.mute(true);
    const light = s.aleph.lamp.intensity; s.aleph.lamp.intensity = 0; u.uEye.value.copy(this.eye.position); u.uPool?.value.set(0, 0, 9, 12); u.uAo.value = s.lens.clean; u.uKeyC.value.multiplyScalar(1.7); r.shadowMap.needsUpdate = true;
    const auto = r.autoClear, stone = s.mats.stone, deep = stone.depthWrite; r.autoClear = stone.depthWrite = true; /* no depth-first pass here */ r.setRenderTarget(this.tmp); r.render(s.scene, this.eye); r.setRenderTarget(this.rt, j.layer); r.render(this.flat, this.flatEye); r.setRenderTarget(null); r.autoClear = auto; stone.depthWrite = deep; s.lamps.stale = true;      // the shadows on file are the portrait's: draw the board's own again
    u.uEye.value.copy(eye); if (pool) u.uPool.value.copy(pool); s.aleph.lamp.intensity = light; hide.forEach(o => (o.visible = true)); s.sand?.mute(false);
    this.have[j.layer] = true; this.of[j.layer] = this.gen; if (j.layer === 0) this.hereSig = j.sig; this.fill();
  }
  fill() { const ok = []; for (let i = 0; i < this.count; i++) if (this.have[i]) ok.push(i); this.ready = ok.length; if (ok.length) for (let i = 0; i < 40; i++) this.lay[i] = i < this.count && this.have[i] ? i : ok[(i * 7 + 3) % ok.length]; }
  slot(type) { return 1 + IDS.indexOf(type); }
  layerOf(type) { const l = this.slot(type); return this.have[l] ? l : 0; }

  /** Pieces to let fall: [{ type, id, tile, face, h, size }], cut from the very boards above. Buttons and floors stay at home. */
  pieces() {
    if (this.bits && this.bitsGen === this.gen) return this.bits;
    const s = this.stage, bits = [], want = { chess: [/^p/, 10, 1.5], ur: [/^[pq]/, 4, 1.1], cube: [/^s/, 6, 1], tetris: [/^m/, 7, 1], 2048: [/^t/, 5, 1], snake: [/^c/, 1, 1.3], hanoi: [/^d/, 5, 1], pegs: [/^h/, 2, .8], four: [/^h/, 2, .8], reversi: [/^c/, 2, .8], lights: [/^c/, 2, 1], sokoban: [/^(b|you)/, 3, 1], fifteen: [/^t/, 3, 1] };
    for (const c of this.cast) {
      if (!want[c.type] || !this.have[1 + IDS.indexOf(c.type)]) continue; const [test, most, size] = want[c.type], cut = s.carving(c, c.tint), seen = new Set(); let n = most;
      const all = [...cut.cells].filter(([id, p]) => test.test(id) && (p.face.length || ['cube', 'tetris'].includes(c.type))).sort((a, b) => b[1].h - a[1].h);
      for (const [id, p] of all) { if (!n) break; const key = p.face.map(q => q[0].key).join() + p.tile.map(q => q[6].toFixed(2)).join() + (c.type === 'hanoi' ? id : ''); if (seen.has(key)) continue; seen.add(key); n--; bits.push({ type: c.type, id, face: p.face, tile: p.tile, h: p.h / 1000, size }); }
    }
    if (bits.length < 12) return bits;
    this.bitsGen = this.gen; return (this.bits = bits);
  }
}
