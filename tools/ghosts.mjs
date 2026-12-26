// A cell that was there and is not any more: a man is taken, a stone merges, while you are in the board inside it (the Atlas and the Aleph lead back into such boards).
// Or the board has been dealt again since, and the new one never had such a cell. Does a win out of it still work, and the line that says what it would do?   node tools/ghosts.mjs [game ...]
import { GAMES, IDS } from '../site/js/games/index.js'; import { Rng, palette } from '../site/js/lib.js'; import { World } from '../site/js/world.js';
const W = new World({ seed: 'ghosts', law: 'mixed', saved: {} }), PAL = palette('#777'), ctx = (rng, v = {}, now = 0) => ({ rng, v, now, level: 3, sound() {}, say() {}, hands: { keys: {}, fingers: [] } }); let n = 0, bad = 0; const idle = new Set(), holes = x => (JSON.stringify(x).match(/[[,]null/g) || []).length;
for (const id of process.argv.length > 2 ? process.argv.slice(2) : IDS) {
  const g = GAMES[id], wrong = new Set(), T = Date.now(), late = () => Date.now() - T > 5000;
  const other = new Set(); for (let k = 0; k < 40; k++) for (const x of g.slots(g.init(new Rng(k * 13 + 5), { hard: (k % 5) / 4, law: 'mixed' }), PAL, {}, 0)) if (!x.hide) other.add(x.id);      // the cells of other deals
  for (let k = 0; k < 14 && !late(); k++) {
    const r = new Rng(k * 7 + 1), core = { addr: '7', type: id, game: g, hard: (k % 4) / 3, level: 3, deal: k + 1, n: 0, over: null, v: {} }, s = (W.deal(core), core.s), v = {}, had = new Set(), ids = () => g.slots(s, PAL, {}, 0).filter(x => !x.hide).map(x => x.id); for (const x of ids()) had.add(x);
    for (let m = 0; m < 80 && !late() && g.status(s) !== 'won'; m++) {
      const c = ctx(new Rng(m + k * 100), v, m * 500), over = g.status(s), a = over || m % 9 === 8 ? null : g.auto(s, c.rng, v), at = ids();
      if (a) g.act(s, a, c); else if (over && !g.revive) break; else if (at.length) g[over ? 'revive' : 'boon'](s, r.pick(at), c); for (let j = 0; j < 60 && g.pending?.(s) && !g.status(s); j++) g.step(s, c);
      const now = new Set(ids()), end = g.status(s); for (const x of now) had.add(x); if (m % 4 || end === 'won') continue;
      core.over = end || null; core.n = m;
      if (!end || g.wound) for (const x of other) if (!now.has(x) && !had.has(x)) { n++; const t = JSON.parse(JSON.stringify(s)); try { const say = end ? '' : W.stake(core, x), did = W.yield(core, x, ctx(new Rng(1)), t); if (/undefined|NaN|null/.test(String(say ?? '') + (did ?? ''))) wrong.add(`${x} of another deal: says "${say}", "${did}"`); if (did === null && !end) idle.add(id); if (holes(t) > holes(s)) wrong.add(`${x} of another deal: written beside the board`); JSON.stringify(t); g.status(t); g.slots(t, PAL, {}, 0); } catch (e) { wrong.add(`${x} of another deal: ${e.message.slice(0, 90)}`); } }
      for (const x of had) if (!now.has(x)) for (const w of [end ? 'revive' : 'boon', 'stake']) { if (typeof g[w] !== 'function') continue; n++; const t = JSON.parse(JSON.stringify(s)); try { const say = w === 'stake' ? g.stake(t, x) : g[w](t, x, ctx(new Rng(1))); if (/undefined|NaN|null/.test(String(say ?? ''))) wrong.add(`${w} ${x}: says "${say}"`); JSON.stringify(t); g.status(t); g.slots(t, PAL, {}, 0); } catch (e) { wrong.add(`${w} ${x}: ${e.message.slice(0, 90)}`); } }
    }
  }
  if (wrong.size) { bad++; console.log(id.padEnd(10), wrong.size, 'things, such as', [...wrong].slice(0, 3).join(' | ')); }
}
if (idle.size) console.log('a win out of a cell of another deal does nothing at times in', [...idle].join(', ')); console.log(n, 'wins out of cells that are gone;', bad ? bad + ' games do not bear it' : 'every game bears it'); process.exit(bad ? 1 : 0);
