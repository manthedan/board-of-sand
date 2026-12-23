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
  constructor(stage) { this.stage = stage; this.lent = null; this.tails = new Map(); }
  frame() {}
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
      const g = st.carver; g.reset(1); maze.tower(g, core.s, core.v, pal, YARD * ss(.1, .5, k)); st.put(st.flat(g.ops, pal.bg, 10), w, 0, own, 5);
    }
    if (deep < .02) return;
    const n = kid.s.n, pitch = .92 / n, s0 = 920 / P.maze, room = .9 * (s0 - 9 - s0 * .085), out = .5 * s0 / room, X = rows(m4.multiplyMatrices(W, C)), red = maze.thread(pal), gate = maze.gates(kid.s, kid.v), veil = 1 - ss(.25, .7, k);
    P.ways.forEach(([a, b, age], j) => {
      for (const d of b < 0 ? [a] : [a, b]) if (gate[d] >= 0) {
        const at = d & 1 ? gate[d] % n : (gate[d] / n) | 0, off = (at - (n >> 1)) * pitch * [-1, -1, 1, 1][d], own0 = b < 0, r = (own0 ? OWN : OLD).map(x => x * pitch), color = own0 ? red : mix(red, M.bitumen, .2 + .2 * (age - 1));
        const id = `${n}.${P.maze}.${Math.round(off * 1000)}.${own0}`; let t = this.tails.get(id);
        if (!t) this.tails.set(id, t = ropeEnd(off, out, .06 * 2 * out, r, .0205 * out / .656).map((geo, i) => st.pool.bucket('Mtail' + id + i, () => geo)));
        const A = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][d], c = Math.cos(A), s = Math.sin(A), R = [c, -s, 0, s, c, 0, 0, 0, 1];
        st.put(t.map((b, i) => [b, 0, 0, -.001 * j, 1, 1, ...mineral(i ? mix(color, M.bitumen, .22) : color), 0, .2, R]), X, veil, 0, 9);
      }
    });
  }
  /** While you dive, the spool is ours to move: take it out of the stones of its room. */
  lend(core, slot, tint) {
    const cell = core.v.stones?.get(tint)?.cells.get(slot); if (!cell || this.lent?.cell === cell) return;
    const reel = ['reel', 'wound0', 'wound1', 'wound2', 'wound3', 'wound4'].flatMap(n => this.stage.pool.models.get(n) || []).map(p => p.hi);
    this.lent = { core, slot, cell, face: cell.face }; cell.face = cell.face.filter(p => !reel.includes(p[0]));
  }
}

export const yard = stage => stage.fx.push(new Yard(stage));
