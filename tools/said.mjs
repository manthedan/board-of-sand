// Everything the page can say about a game, said once for each of them: node --no-warnings tools/said.mjs [folder of the site]
// Nothing may be missing from it: no "undefined", no empty name, no "a a". The Aleph speaks of boards you have left, lost and won, the well of its shafts.
import { pathToFileURL } from 'node:url'; import path from 'node:path';
const site = pathToFileURL(path.resolve(process.argv[2] || new URL('../site', import.meta.url).pathname)).href, { GAMES } = await import(site + '/js/games/index.js'), { World } = await import(site + '/js/world.js'), W = await import(site + '/js/stage/aleph-words.js'), { Rng, hash, palette, M } = await import(site + '/js/lib.js');
const bad = new Map(), wrong = /undefined|null|NaN|\[object|\ba [aeiou]\w|\ban [^aeiouhAEFHILMNORSX8]|\b(\w+) \1\b| {2}| [.,]/; let n = 0; const say = (id, text) => { n++; const m = typeof text !== 'string' || !text ? ['nothing'] : text.replace(/that that|had had/g, '').match(wrong); if (m) (bad.get(id) || bad.set(id, new Set()).get(id)).add(`${m[0]}: ${text}`); };
const world = new World({ seed: 'said', law: 'mixed', saved: {} }), pal = palette(M.lapis), date = new Date(2026, 11, 25, 21, 10);
for (const g of Object.values(GAMES)) {
  const id = g.id; say(id, g.name); say(id, g.rule); say(id, g.boonRule);
  // what the Aleph says of a board of this game, wherever it lies and however it went
  say(id, W.nameOf(id)); for (const over of [null, 'won', 'lost', 'draw']) for (const level of [-3, 0, 7]) for (const deal of [1, 2, 5]) {
    const s = g.init(new Rng(hash(id + level)), { hard: .3 }), h = { addr: String(level + 90), type: id, level, over, n: 3, deal, s, touched: true };
    for (let i = 0; i < 6; i++) { const r = new Rng(i * 7 + level); for (const l of W.compose({ world, history: [h], wins: 5, minutes: 9, visits: i, here: { addr: '6', type: 'lights' }, date, budget: 60, rnd: () => r.f() }).lines) if (l.history || l.last) say(id, l.text); }
  }
  for (const [back, by] of [[id, 'chess'], ['chess', id], [id, id]]) for (const l of W.deeds({ back: { game: back, by, cell: 'a black cell' }, key: { game: back, by, cell: 'a black cell' } })) { say(id, l.text); say(id, l.brief); }
  // and what is written beside the board
  for (const hard of [0, .5, 1]) { const s = g.init(new Rng(hash(id + hard)), { hard }), v = {}; for (const c of g.slots(s, pal, v)) { say(id, c.label); if (g.stake) say(id, g.stake(s, c.id)); } }
}
for (const [id, l] of bad) { console.log('FAIL ' + id); for (const x of [...l].slice(0, 4)) console.log('     ' + x); }
console.log(bad.size ? `${bad.size} games have a word missing` : `all fine: ${n} sentences about ${Object.keys(GAMES).length} games`); process.exit(bad.size ? 1 : 0);
