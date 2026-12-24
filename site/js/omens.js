// Omens: what is at stake, before it happens. Which boards would fall, which cell would finish this one, which board cannot be helped from here.
// Nothing in here changes a board. It only asks the world, and puts the answer in words.

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const num = n => NUM[n] || String(n);
const from = t => t.replace(/ around you\b/g, '');      // a stake is told from inside the cell; this is the same, told from outside

export class Omens {
  /** ask(): a win inside has been found or ruled out, say it. */
  constructor(engine, ask) { this.engine = engine; this.ask = ask; this.told = new WeakMap(); }
  get world() { return this.engine.world; }

  /** What a win on this board does. chain: how many boards would fall, this one included. */
  stake(p) {
    const e = this.engine, u = e.up(p), core = p.core;
    const said = this.world.well?.stake(e, p); if (said != null) return { text: said, chain: 0 };
    if (this.world.falls) { const d = this.world.deep; return { text: core.over || !d ? '' : `You are ${num(d)} ${d === 1 ? 'board' : 'boards'} deep.`, chain: 0 }; }
    if (core.over === 'won') return { text: 'You have won this board.', chain: 0 };
    if (core.over) { const w = e.wound(core); return { text: w ? `This board is lost. Win inside ${e.cellOf(core, w).label}, and it goes on.` : '', chain: 0 }; }
    if (u.core === core) return { text: 'This board is inside itself.', chain: 0 };
    if (u.core.over === 'won') return { text: '', chain: 0 };
    const chain = e.fuse(p).length + 1; if (chain > 2) return { text: `Win here, and ${num(chain)} boards fall, one after another.`, chain };
    if (u.core.over) return { text: e.wound(u.core) ? 'The board around you is lost. Win here, and it goes on.' : '', chain: 0 };
    const w = u.core.game.stake(u.core.s, p.slot); return { text: w ? `Win here, and ${w}.${chain > 1 ? ' That finishes the board around you.' : ''}` : '', chain };
  }

  /** What this board itself says: that it cannot be finished from here, or that one win inside would do it. */
  way(p) {
    const e = this.engine, core = p.core; if (core.over || e.busy(core)) return { text: '' };
    const shut = e.shut(core); if (shut) return { kind: 'shut', text: 'This board cannot be finished from here. One of its cells holds the way.', slot: shut };
    const key = this.keys(core); return key ? { kind: 'key', text: 'One win inside finishes this board.', slot: key } : { text: '' };
  }

  /** What a win inside a cell would do, for whoever is about to fall into it. */
  inside(core, slot) {
    const e = this.engine; if (this.world.falls) return this.world.tells(core, slot); if (core.over === 'won' || this.world.loopAt(core, slot)) return ''; const child = this.world.child(core, slot); if (child.over === 'won') return '';
    if (core.over) return e.wound(core) ? 'Win there, and this board goes on.' : ''; if (this.world.loaded(core, slot)) return 'Win there, and this board is finished.';
    const w = core.game.stake(core.s, slot); return w ? `Win there, and ${from(w)}.` : '';
  }

  /** The first cell found so far whose board, if won, finishes this one. */
  keys(core) { const t = this.told.get(core); return t?.ver === core.ver ? t.at : null; }
  /** Look for such cells, a few at a time, while nobody is waiting for anything. */
  look() {
    const e = this.engine, core = e.cam.place?.core; if (!core || !e.settled || e.lock || core.over || e.busy(core) || core.v.run && core.game.tick) return;
    let t = this.told.get(core); if (t?.ver !== core.ver) this.told.set(core, t = { ver: core.ver, at: null, from: e.now + 260, left: null }); if (t.done || e.now < t.from) return;
    t.left ||= [...e.layout(core, core.v.tint).values()].filter(k => !k.k.hide).map(k => k.k.id); const t0 = performance.now();
    while (t.left.length && performance.now() - t0 < 1.5) { const id = t.left.pop(); if (this.world.loaded(core, id) && this.world.child(core, id).over !== 'won' && !this.world.loopAt(core, id)) { t.at = id; t.left.length = 0; } }
    if (!t.left.length) { t.done = true; if (t.at) this.ask(core); }
  }
}
