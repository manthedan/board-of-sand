// What the Aleph shows: portraits of real boards, carved and lit by the Stage itself, seen from above.
// Layer 0 is the board you are on. Then one of every game. These are what the light is tiled with.
// The boards this person has won, lost or left are not pictures: they go by as themselves (aleph-hand.js), so
// that a hand can take one. Only eyes that want no motion see those as portraits too.
//
// Portraits are made one small step at a time, while nothing else is happening and an Aleph is in view.
import * as THREE from 'three';
import { M, Rng, hash, palette, scaleOf, B } from '../lib.js';
import { World } from '../world.js';
import { GAMES, IDS } from '../games/index.js';

const TINTS = [M.lapis, M.carnelian, M.malachite, M.shell, M.amethyst, M.turquoise, M.jasper, M.slate, M.rose];
const MOVES = { cube: 0, chess: 3, reversi: 7, four: 5, tictactoe: 2, lights: 2, pinball: 0, rally: 0, siege: 0, billiards: 1, hex: 3, tafl: 3 };      // how many moves a portrait is into its game; else six
const ONE = new THREE.Matrix4(), NEAR = new THREE.Matrix4().makeScale(1.4, 1.4, 1.4).setPosition(-.02, .2, 0);      // the cube stands up, so it is taken from closer

export class Boards {
  constructor(stage) {
    const low = stage.low, size = this.size = low ? 256 : 512; this.stage = stage; this.past = low ? 4 : 8; this.count = 1 + IDS.length; this.self = this.count + this.past; this.all = stage.reduced ? this.self + 1 : this.count;      // count: how many the light is tiled with
    this.rt = new THREE.WebGLArrayRenderTarget(size, size, this.all, { type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.rt.texture.anisotropy = 4;
    this.tmp = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: low ? 0 : 4 });
    this.eye = new THREE.OrthographicCamera(-.515, .515, .515, -.515, .1, 6); this.eye.position.set(0, 0, 2.3); this.eye.updateMatrixWorld();
    this.copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: this.tmp.texture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(sqrt(clamp(texture2D(t, u).rgb * .25, 0., 1.)), 1.); }' }));
    this.copy.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.copy); this.flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    /** For the shaders: which layer to show for each wish, so that nothing is ever empty. */
    this.have = new Array(this.all).fill(false); this.of = new Array(this.all).fill(-1); this.lay = new Float32Array(40); this.ready = 0; this.job = null; this.gen = 0;
    this.zoo = new World({ seed: 'aleph', law: 'mixed', intro: [], saved: {} }); this.cast = new Array(IDS.length).fill(null); this.kept = []; this.mirrors = new Map();
    queueMicrotask(() => stage.ready.then(() => { this.gen++; for (const c of [...this.cast.filter(Boolean), ...this.kept.map(h => h.core), ...(this.nest ? [this.nest.core] : [])]) c.v.stones = c.v.ahead = null; }));      // the sculptures have arrived: everything is cut again
  }
  /** One board of each game, some moves in. Dealt when its turn comes: fifty at once would hold up the opening. */
  deal(i) {
    if (this.cast[i]) return this.cast[i]; const id = IDS[i], w = this.zoo, addr = `${9000 + i}-a${i}`, game = GAMES[id], rng = new Rng(hash('aleph/' + id)), c = { addr, type: id, game, level: 9000, hard: .5, deal: 0, n: 0, ver: 1, over: null, touched: true, v: {}, kids: new Map(), seen: 0 };
    c.s = game.init(rng, { hard: .5, pure: false, law: 'mixed' }); w.cores.set(addr, c); c.tint = TINTS[i % TINTS.length]; c.fresh = true; return this.cast[i] = c;
  }
  /** Play it for a while, so that it looks like a game and not like a box: one move each time, until fresh is false. Where a move takes long to think of, there is none. */
  play(c) {
    const before = JSON.stringify(c.s), ctx = () => ({ rng: new Rng(hash(c.addr + '/' + c.n)), v: c.v, now: 0, level: 0, sound() {}, say() {} }), t0 = performance.now(); let on = (c.moves = (c.moves || 0) + 1) <= (MOVES[c.type] ?? 6);
    if (on) try {
      const a = c.game.auto(c.s, ctx().rng); if ((on = !!a)) { c.game.act(c.s, a, ctx()); c.n++; }
      for (let k = 0; k < 40 && !c.game.status(c.s) && c.game.pending?.(c.s); k++) { c.n++; c.game.step(c.s, ctx()); }
      if (c.game.status(c.s)) { c.s = JSON.parse(before); on = false; }
    } catch { c.s = JSON.parse(before); on = false; }
    if (!on || performance.now() - t0 > 12) { c.fresh = false; c.v = {}; c.ver++; }
  }

  /** The boards of this person: [{ addr, type, level, law, over, deal, s, n, at }]. */
  history() { const w = this.stage.world; return this.listed(w, w.law, this.saved(w)); }
  listed(w, law, saved) {
    const all = [], there = (a, t) => (a.includes('-') && !w.cores.has(a.slice(0, a.lastIndexOf('-')))) || w.typeOf(a) === t;      // a save from an older labyrinth may name boards that are not here any more
    for (const [addr, o] of Object.entries(saved)) if (GAMES[o.type] && there(addr, o.type)) all.push({ addr, type: o.type, s: o.s, deal: o.deal, over: o.over, at: o.t > 1e12 ? o.t : 0, n: o.n, law, level: w.level(addr) });
    return all;
  }
  /** What would be saved at this moment. */
  saved(w) { const out = { ...w.saved }; for (const c of w.cores.values()) if (c.touched && !(out[c.addr]?.t > c.t)) out[c.addr] = { type: c.type, s: c.s, deal: c.deal, n: c.n, over: c.over, t: c.t || Date.now(), ...(c.owed && { owed: true }), ...(!c.addr.includes('-') && { home: w.homes.get(+c.addr) }) }; return out; }
  /** Their boards from the other labyrinths, the ones with nothing but chess in them and such. */
  abroad() {
    const w = this.stage.world, all = this.stage.hooks.memory?.().worlds || {}, out = []; if (w.law === 'mixed') this.opening = { intro: w.intro, landing: w.landing };
    for (const law in all) if (law !== w.law && (GAMES[law] || law === 'mixed' && this.opening)) out.push(...this.listed(this.mirrorOf(law, all[law].boards || {}), law, all[law].boards || {}));
    return out;
  }
  /** A second labyrinth, from the same seed and with the same boards in it, so that looking changes nothing. What has been played since it was made is dealt anew. */
  mirrorOf(law, saved) {
    const w = this.stage.world, all = this.stage.hooks.memory?.().worlds || {}, o = law === 'mixed' ? { stay: all.mixed?.stay, ...(this.opening || w) } : { intro: ['', ''], landing: null }; let m = this.mirrors.get(law); if (m && m.seed !== w.seed) m = null;
    if (!m) this.mirrors.set(law, m = new World({ seed: w.seed, law, intro: o.intro, landing: o.landing, saved, stay: law === w.law ? w.stay : o.stay })); else if (law === w.law) m.stay = w.stay;
    else if (m.saved !== saved) { let new_ = false; for (const a of m.cores.keys()) { const x = saved[a], y = m.saved[a]; if (x !== y && (x?.t !== y?.t || x?.n !== y?.n || x?.deal !== y?.deal || x?.over !== y?.over)) { m.cores.delete(a); m.homes.delete(+a); new_ = true; } } m.saved = saved; if (new_) for (const c of m.cores.values()) c.kids.clear(); }
    return m;
  }
  /** Have these boards at hand: [{ sig, law, world, core, tint, there, layer }]. there: the way to it still exists, for the cell it is in may have left its board since. */
  keep(list) {
    const w = this.stage.world, old = this.kept, sig = h => h.law + '/' + h.addr + JSON.stringify(h.s) + h.over, all = this.stage.hooks.memory?.().worlds || {}, mine = this.mirrorOf(w.law, this.saved(w)); this.kept = []; list = list.slice(0, this.past); const stay = new Set(list.map(sig));
    for (const h of list) {
      const k = sig(h), m = h.law === w.law ? mine : this.mirrorOf(h.law, all[h.law]?.boards || {}), core = m.core(h.addr), was = old.find(o => o.sig === k); if (core.type !== h.type || !core.touched) continue;
      const e = was || { sig: k, law: h.law, addr: h.addr, h, layer: Array.from({ length: this.past }, (_, i) => this.count + i).find(l => !old.some(o => o.layer === l && stay.has(o.sig)) && !this.kept.some(o => o.layer === l)) }; if (!was) this.have[e.layer] = false;
      const chain = this.chain(m, core), tint = chain[0][1]; if (e.tint !== tint) this.have[e.layer] = false; Object.assign(e, { world: m, core, chain, tint, there: m.exists(h.addr) }); this.kept.push(e);
    }
  }
  /** The board and those around it, as far out as the Stage would draw them, each with the colours it has there: they come from the cell it sits in, and so on out. [[core, tint, slot], ...], the board first. */
  chain(w, core) {
    const out = [[core, null]], tone = (c, slot, tint) => c.game.slots(c.s, palette(tint), c.v, this.stage.now).find(k => k.id === slot); let c = core, sc = 1;
    for (let i = 0; i < 6 && (sc < 60 || i < 2); i++) { const u = w.parent(c), k = tone(u.core, u.slot, M.lapis); out.at(-1)[2] = u.slot; out.push([u.core, null]); sc /= (k ? scaleOf(k.m || [k.s / B, 0, 0, k.s / B, 0, 0]) : .2) * this.stage.relief(u.core.game).inset; c = u.core; }
    const top = w.parent(c); out.at(-1)[2] = top.slot; let tint = M.lapis; for (let i = out.length - 1; i >= 0; i--) out[i][1] = tint = tone(i === out.length - 1 ? top.core : out[i + 1][0], out[i][2], tint)?.tint || M.lapis; return out;
  }

  /* ---------- the board that holds itself ---------- */
  /** A small board of lamps which is not from anywhere: the one in the mirror (mirror.js), as it was left there. */
  nestling() {
    const w = this.stage.hooks.memory?.().worlds?.mirror, o = w?.boards?.[w.at], as = o?.s?.on && !o.over, s = as ? { n: o.s.n, on: [...o.s.on] } : { n: 3, on: [1, 0, 1, 0, 0, 0, 1, 0, 1] }, sig = JSON.stringify(s) + (w?.at || ''); if (this.nest?.sig === sig) return this.nest;
    const core = { addr: '0', type: 'lights', game: GAMES.lights, level: 0, hard: 0, deal: 0, n: 0, ver: 1, over: null, touched: true, v: {}, kids: new Map(), seen: 0, s }, slot = 'c' + (s.n ** 2 >> 1), world = { nest: true, law: 'mirror', land: 0, falls: true, cores: new Map([['0', core]]), homes: new Map(), parent: () => ({ core, slot }), child: () => core, core: () => core, loopAt: () => 0, loaded: () => false, debt: () => null, isSealed: () => false, has: () => true, exists: () => true, prune() {} };
    const nest = this.nest = { sig, law: 'mirror', addr: '0', core, world, there: true, exact: !!as || !w?.at, layer: this.self, h: { level: 0 }, chain: [] }; if (this.have) this.have[this.self] = false; nest.tint = this.chain(world, core)[0][1]; return nest;
  }

  /** Not yet made, or made before the sculptures came. */
  want(l) { return !this.have[l] || this.of[l] !== this.gen; }
  /** One of theirs that has not been carved yet, so that it could not come by. */
  cold() { return !this.stage.reduced && this.kept.find(e => e.there && e.warm !== this.gen); }
  one(i) { const core = this.deal(i); return { layer: 1 + i, core, world: this.zoo, tint: core.tint }; }
  next() {
    const s = this.stage, here = s.cam.place.core, tint = s.cellOf(s.up(s.cam.place).core, s.cam.place.slot).tint || M.lapis;
    if (this.want(0) || this.hereSig !== here.addr + here.ver + tint) return { layer: 0, core: here, world: s.world, tint, sig: here.addr + here.ver + tint };
    for (const l of this.wish || []) if (this.want(l) && IDS[l - 1]) return this.one(l - 1);      // a line is about to be said about this one
    const cold = this.ready > 5 && this.cold(); if (cold) return { warm: cold, core: cold.core, world: cold.world, tint: cold.tint };
    const h = s.reduced && this.kept.find(e => this.want(e.layer)), own = h && { layer: h.layer, core: h.core, world: h.world, tint: h.tint }; if (h && this.ready > 5) return own;
    if (s.reduced && this.nestling() && this.want(this.self)) return { layer: this.self, nest: true, ...this.nest };
    const order = this.order ||= ['chess', 'ur', 'tetris', 'cube', 'mancala', '2048', 'reversi', 'maze', 'snake', 'four', 'lights', 'mines', 'hanoi', 'nonogram', 'sokoban', 'pegs', 'fifteen', 'tictactoe', ...IDS].map(id => IDS.indexOf(id)).filter((i, at, a) => i >= 0 && a.indexOf(i) === at);
    const i = order.find(i => this.want(1 + i)); if (i !== undefined) return this.one(i);
    return own || null;
  }
  /** May the portraits begin? Once the sculptures are here and every paint is made, that of the copy too. */
  warm() {
    const s = this.stage, r = s.r3; if (!this.gen || !s.pool.calm()) return false; if (this.warmed) return true;
    r.setRenderTarget(this.rt, 0); r.compile(this.flat, this.flatEye); r.setRenderTarget(null); this.warmed = true; return false;
  }
  /** One step of work. Call after the frame has been shown. Answers true if there may be time for another, false if not in this frame. */
  step(now, budget = 5) {
    const s = this.stage; let j = this.job;
    if (!j || j.gen !== this.gen) { j = this.job = this.next(); if (!j) return false; j.gen = this.gen; }
    if (j.core.fresh) { this.play(j.core); return true; }
    if (j.lacks && (s.painter.out.size || s.wet.length)) return false;      // its small pictures are still being painted
    const keep = { world: s.world, visible: s.visible, budget: s.budget, way: s.way, portrait: false }; s.portrait = true; s.lacks = 0; s.world = j.world; s.visible = []; s.budget = budget; s.way = [];
    let full = false; s.stealPicture = age => { const l = Object.getPrototypeOf(s).stealPicture.call(s, age); if (l === undefined) full = true; return l; };      // no room for a small picture yet: wait for one to be forgotten
    this.busy = true; s.fresh = true; s.pool.begin(); s.plates.begin();      // a portrait is made of the same stones as the view, which must be laid again afterwards
    try { j.nest ? s.aleph.hand.nest(ONE.clone(), 1) : s.board(j.core, j.core.type === 'cube' ? NEAR : ONE, j.tint, 0, null, 1, 1, -1); } catch (e) { console.error('aleph', j.core.type, e); }
    const spent = s.budget <= 0; s.pool.end(); s.plates.end(); this.busy = false; Object.assign(s, keep); delete s.stealPicture;
    if (full && (j.waits = (j.waits || 0) + 1) < 12) return false; if (spent) return true; if ((j.lacks = full ? 0 : s.lacks)) return false;
    let young = false; for (const t of s.picOf.values()) if (now - t.born < 280) { t.born = now - 300; young = true; } if (young) return true;      // no slow fading in for a portrait
    if (j.warm) { j.warm.warm = this.gen; this.job = null; return true; }      // this one goes by as itself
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
  fill() { const ok = []; for (let i = 0; i < this.count; i++) if (this.have[i]) ok.push(i); this.ready = ok.length; if (ok.length) for (let i = 0; i < 40; i++) this.lay[i] = i < this.all && this.have[i] ? i : ok[(i * 7 + 3) % ok.length]; }
  slot(type) { return 1 + IDS.indexOf(type); }
  layerOf(type) { const l = this.slot(type); return this.have[l] ? l : 0; }

  /** Pieces to let fall: [{ type, id, tile, face, h, size }], cut from the very boards above. Buttons and floors stay at home. */
  pieces() {
    if (this.bits && this.bitsGen === this.gen) return this.bits;
    const s = this.stage, bits = [], want = { chess: [/^p/, 10, 1.5], ur: [/^[pq]/, 4, 1.1], cube: [/^s/, 6, 1], tetris: [/^m/, 7, 1], 2048: [/^t/, 5, 1], snake: [/^c/, 1, 1.3], hanoi: [/^d/, 5, 1], pegs: [/^h/, 2, .8], four: [/^h/, 2, .8], reversi: [/^c/, 2, .8], lights: [/^c/, 2, 1], sokoban: [/^(b|you)/, 3, 1], fifteen: [/^t/, 3, 1] };
    for (const c of this.cast) {
      if (!c || !want[c.type] || !this.have[1 + IDS.indexOf(c.type)]) continue; const [test, most, size] = want[c.type], cut = s.carving(c, c.tint), seen = new Set(); let n = most;
      const all = [...cut.cells].filter(([id, p]) => test.test(id) && (p.face.length || ['cube', 'tetris'].includes(c.type))).sort((a, b) => b[1].h - a[1].h);
      for (const [id, p] of all) { if (!n) break; const key = p.face.map(q => q[0].key).join() + p.tile.map(q => q[6].toFixed(2)).join() + (c.type === 'hanoi' ? id : ''); if (seen.has(key)) continue; seen.add(key); n--; bits.push({ type: c.type, id, face: p.face, tile: p.tile, h: p.h / 1000, size }); }
    }
    if (bits.length < 12) return bits;
    this.bitsGen = this.gen; return (this.bits = bits);
  }
}
