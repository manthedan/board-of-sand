// Where a labyrinth lies in a room of a labyrinth: what stands outside the gates of the one you are in.
//
// The boards themselves are laid by the stage like any other. Here is only what belongs to both of them at once and moves
// with the camera: the great spool, which rolls back out of the room as you come down into it and waits at the gate, as high
// as a tower; and the ends of the great thread, which run up the steps and go in as thin as the corridors are.
import * as THREE from 'three';
import { M, ss, mix, palette } from '../lib.js';
import { mineral } from './pool.js';
import maze from '../games/maze.js';
import { ropeEnd } from './models-c.js';

const m4 = new THREE.Matrix4(), rows = m => { const e = m.elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; };
const OLD = [.046, .062, -.042], OWN = [.026, .034, .058], YARD = .76;      // YARD: how far the spool stands back from the middle of its room, in rooms

class Yard {
  constructor(stage) { this.stage = stage; this.lent = null; this.tails = new Map(); this.reels = []; }
  /** At rest: twist the rope ends that the next flight will need, whether it goes in or out. One in a frame, no more. */
  frame(stage) {
    const p = stage.cam.place, c = p.core; if (!stage.settled || this.ready === c && this.readyAt === c.ver) return;
    let q = p, had = this.tails.size; for (let i = 0; i < 2; i++) q = stage.up(q); const u = stage.up(q).core; this.ends(u, stage.cellOf(u, q.slot).pass, q.core, 1);
    if (this.tails.size === had && c.game === maze) { const id = 'r' + c.s.path[c.s.path.length - 1]; this.ends(c, stage.cellOf(c, id).pass, c.kids.get(id), 1); }
    if (this.tails.size === had) { this.ready = c; this.readyAt = c.ver; } else stage.touch(60);
  }
  begin(stage) {
    const c = stage.cam, p = c.place; let W = stage.rail3(p, c.slot, c.t);
    if (this.lent && !(c.slot === this.lent.slot && p.core === this.lent.core)) { this.lent.cell.face = this.lent.face; this.lent = null; }
    if (c.slot) this.meet(p.core, c.slot, W, 1 - ss(.86, 1, c.t), true);      // solid until it has rolled out of the way: only then may it be cut where it stands before your board
    for (let q = p, i = 0; i < 2; i++) { const u = stage.up(q); W = W.multiply(stage.cell3(u.core, q.slot).invert()); this.meet(u.core, q.slot, W, 0, false); q = u; }
  }
  /** A maze (core), the room of it that you are in or on your way into, and where the maze lies. */
  meet(core, slot, W, own, near) {
    const kid = core.game === maze ? core.kids.get(slot) : null, P = kid?.v.pass; if (!kid || kid.game !== maze || !P?.maze || kid === core) return;
    const st = this.stage, C = st.cell3(core, slot), k = W.getMaxScaleOnAxis() * C.getMaxScaleOnAxis(), tint = core.v.tint || M.lapis, pal = palette(tint), deep = ss(.14, .85, k), w = rows(W);
    if ('r' + core.s.path[core.s.path.length - 1] === slot && !(core.v.walk && st.now < core.v.walk.t0 + 80)) {
      if (near) this.lend(core, slot, tint);
      const far = YARD * ss(.1, .5, k), id = core.addr + core.ver + tint + far.toFixed(3) + core.v.pass?.key, i = near ? 0 : 1 + core.level % 2, had = this.reels[i], g = st.carver; let list = had?.id === id ? had.list : null;
      if (!list) { g.reset(1); maze.tower(g, core.s, core.v, pal, far); this.reels[i] = { id, list: list = st.flat(g.ops, pal.bg, 10) }; }
      st.put(list, w, 0, own, 5);
    }
    if (deep < .02) return;
    const X = rows(m4.multiplyMatrices(W, C)), veil = 1 - ss(.25, .7, k);
    this.ends(core, P, kid).forEach(([d, t, own0, age]) => {
      const near = maze.thread(palette(kid.v.tint || M.lapis), own0 ? 0 : age), far = maze.thread(pal, own0 ? 0 : age - 1), A = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][d], c = Math.cos(A), s = Math.sin(A), R = [c, -s, 0, s, c, 0, 0, 0, 1];
      st.put(t.map(({ b, k, along }) => { const c = mix(near, far, along); return [b, 0, 0, -.001 * (age - 1), 1, 1, ...mineral(k ? mix(c, M.bitumen, .22) : c), 0, .2, R]; }), X, veil, 1, 9);      // it belongs to both: nothing of it is cut away at the gate
    });
  }
  /** Where the great threads (P.ways) come up to the gates of the maze in a room (kid): [side, its strands in lengths, does it end in here, age]. few: how many may be twisted now. */
  ends(core, P, kid, few = 99) {
    if (core.game !== maze || kid?.game !== maze || !P?.maze) return [];
    const n = kid.s.n, pitch = .92 / n, s0 = 920 / P.maze, room = .9 * (s0 - 9 - s0 * .085), out = .5 * s0 / room, gate = maze.gates(kid.s, { pass: P }), all = [];
    for (const [a, b, age] of P.ways) for (const d of b < 0 ? [a] : [a, b]) if (gate[d] >= 0) {
      const at = d & 1 ? gate[d] % n : (gate[d] / n) | 0, off = (at - (n >> 1)) * pitch * [-1, -1, 1, 1][d], own0 = b < 0, id = `${n}.${P.maze}.${Math.round(off * 1000)}.${own0}`; let t = this.tails.get(id); if (!t && !few--) return all;
      if (!t) this.tails.set(id, t = ropeEnd(off, out, .06 * 2 * out, (own0 ? OWN : OLD).map(x => x * pitch), .0205 * out / .656, this.stage.low).map(({ k, along, geo }, i) => ({ k, along, b: this.stage.pool.bucket('Mtail' + id + i, () => geo) })));
      all.push([d, t, own0, age]);
    }
    return all;
  }
  /** While you dive, the spool is ours to move: take it out of the stones of its room. */
  lend(core, slot, tint) {
    const cell = core.v.stones?.get(tint)?.cells.get(slot); if (!cell || this.lent?.cell === cell) return;
    const reel = ['reel', 'wound0', 'wound1', 'wound2', 'wound3', 'wound4'].flatMap(n => this.stage.pool.models.get(n) || []).map(p => p.hi);
    this.lent = { core, slot, cell, face: cell.face }; cell.face = cell.face.filter(p => !reel.includes(p[0]));
  }
}

export const yard = stage => stage.fx.push(new Yard(stage));
