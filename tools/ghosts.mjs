// A cell that was there and is not any more: a man is taken, a stone merges, while you are in the board inside it (the Atlas and the Aleph lead back into such boards).
// Does a win out of it still work, and the line that says what it would do?   node tools/ghosts.mjs [game ...]
import { GAMES, IDS } from '../site/js/games/index.js'; import { Rng, palette } from '../site/js/lib.js';
const PAL = palette('#777'), ctx = (rng, v = {}, now = 0) => ({ rng, v, now, level: 3, sound() {}, say() {}, hands: { keys: {}, fingers: [] } }); let n = 0, bad = 0;
for (const id of process.argv.length > 2 ? process.argv.slice(2) : IDS) {
  const g = GAMES[id], wrong = new Set(), T = Date.now(), late = () => Date.now() - T > 5000;
  for (let k = 0; k < 14 && !late(); k++) {
    const r = new Rng(k * 7 + 1), s = g.init(r, { hard: (k % 4) / 3, law: 'mixed' }), v = {}, had = new Set(), ids = () => g.slots(s, PAL, {}, 0).filter(x => !x.hide).map(x => x.id); for (const x of ids()) had.add(x);
    for (let m = 0; m < 80 && !late() && g.status(s) !== 'won'; m++) {
      const c = ctx(new Rng(m + k * 100), v, m * 500), over = g.status(s), a = over || m % 9 === 8 ? null : g.auto(s, c.rng, v), at = ids();
      if (a) g.act(s, a, c); else if (over && !g.revive) break; else if (at.length) g[over ? 'revive' : 'boon'](s, r.pick(at), c); for (let j = 0; j < 60 && g.pending?.(s) && !g.status(s); j++) g.step(s, c);
      const now = new Set(ids()), end = g.status(s); for (const x of now) had.add(x); if (m % 4 || end === 'won') continue;
      for (const x of had) if (!now.has(x)) for (const w of [end ? 'revive' : 'boon', 'stake']) { if (typeof g[w] !== 'function') continue; n++; const t = JSON.parse(JSON.stringify(s)); try { const say = w === 'stake' ? g.stake(t, x) : g[w](t, x, ctx(new Rng(1))); if (/undefined|NaN|null/.test(String(say ?? ''))) wrong.add(`${w} ${x}: says "${say}"`); JSON.stringify(t); g.status(t); g.slots(t, PAL, {}, 0); } catch (e) { wrong.add(`${w} ${x}: ${e.message.slice(0, 90)}`); } }
    }
  }
  if (wrong.size) { bad++; console.log(id.padEnd(10), wrong.size, 'things, such as', [...wrong].slice(0, 3).join(' | ')); }
}
console.log(n, 'wins out of cells that are gone;', bad ? bad + ' games do not bear it' : 'every game bears it'); process.exit(bad ? 1 : 0);
