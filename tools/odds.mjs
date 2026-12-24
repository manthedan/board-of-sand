// node --no-warnings --experimental-vm-modules tools/odds.mjs [descents=40] [home=0] [hand=.06] [seed=1]
// How does a descent end? A hand that plays like auto, and now and then at random, goes down on the real page (no browser), one floor after another,
// takes one of the three gifts, goes in through the wound when it loses, and carries the tablet up. home: how many tablets are up already.
import { Page, GAMES } from './laws/page.mjs'; import { play } from './laws/hand.mjs'; import { Rng } from '../site/js/lib.js';
const arg = (k, d) => +(process.argv.find(a => a.startsWith(k + '='))?.split('=')[1] ?? d), N = arg('descents', 40), T = arg('home', 0), q = arg('hand', .06), seed = arg('seed', 1);
const SHAFTS = Object.keys(GAMES).map(id => (/^\d/.test(id) ? 'g' + id : id)), rest = async p => { await p.run(60); await p.until(() => p.quiet, 60000, 40); await p.run(40); }, sum = a => a.reduce((x, y) => x + y, 0), mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1] ?? 0;
const ends = [], by = {};
for (let i = 0; i < N; i++) {
  const r = new Rng(seed * 1000 + i), p = await Page.open({ hash: '#mixed-6', random: seed * 100 + i }); await p.until(() => !p.doc.body.classList.contains('dark')); const w = p.world.well, s = w.hub.s, all = r.shuffle([...SHAFTS]), shaft = all.pop();
  s.tablets = Object.fromEntries(all.slice(0, T).map((k, j) => [k, { lamps: 1, floors: 5, at: j }])); for (const k of SHAFTS) s.tries[k] = i * 7 + seed; w.planned = null; w.memo.clear(); w.fresh(); p.world.cores.delete(`${w.addr}-${shaft}`);
  p.call(() => p.e.travel(w.addr)); await rest(p); p.call(() => p.e.dive(shaft)); await rest(p); const t0 = w.try(shaft); let moves = 0, boards = 0, lost = 0, lamps = 3, deep = 1, draws = 0;
  for (let k = 0; k < 150 && w.try(shaft) === t0; k++) {
    const c = p.at, at = w.of(c), run = s.runs[shaft]; if (!at || at.hub) break; lamps = Math.min(lamps, w.lit(run)); deep = Math.max(deep, at.d);
    if (c.over === 'won') { if (run.tablet) p.press('climb'); else p.call(() => p.e.dive(r.pick(w.offers(c))?.[0] || r.pick(p.slots()))); await rest(p); continue; }
    if (c.over === 'draw') { draws++; p.press('deal'); await rest(p); continue; } if (c.over) { p.call(() => p.e.dive(p.e.wound(c))); await rest(p); continue; }
    const [how, m] = play(c.game, c.s, q, r, 600); moves += m; boards++; const b = (by[c.type] ||= { n: 0, lost: 0, moves: [], long: 0, hard: [] }); b.n++; b.moves.push(m); b.hard.push(c.hard); if (how === 'lost') { lost++; b.lost++; } if (how === 'long') { b.long++; c.game = Object.create(c.game, { status: { value: () => 'won' } }); }
    p.call(() => p.e.changed(c)); await rest(p); if (p.errors.length) { console.log(p.errors[0]); process.exit(1); }
  }
  ends.push({ home: !!s.tablets[shaft], lamps, moves, boards, lost, deep, draws }); p.close();
}
const good = ends.filter(e => e.home); console.log(`home ${T}, hand ${q}: ${good.length} of ${N} tablets came home. Boards ${mid(ends.map(e => e.boards))}, lost ${(sum(ends.map(e => e.lost)) / N).toFixed(1)}, moves ${mid(ends.map(e => e.moves))} (half of all descents); fewest lamps on the way: ${[3, 2, 1, 0].map(l => `${l}: ${good.filter(e => e.lamps === l).length}`).join(', ')}`);
if (process.argv.includes('games')) for (const [g, b] of Object.entries(by).sort((a, b) => b[1].lost / b[1].n - a[1].lost / a[1].n)) console.log(`  ${g.padEnd(10)} ${String(b.n).padStart(4)} boards, lost ${String(Math.round(100 * b.lost / b.n)).padStart(3)}%, moves ${mid(b.moves)}, hard ${(sum(b.hard) / b.n).toFixed(2)}${b.long ? `, never ended ${b.long}` : ''}`);
process.exit(0);
