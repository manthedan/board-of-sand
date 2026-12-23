// node tools/gen-sokoban-pick.mjs <file.jsonl>  Chooses 120 rooms of rising difficulty from the output of gen-sokoban.mjs.
import fs from 'node:fs';
const all = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(x => JSON.parse(x)), out = [], N = 120;
// a room is good if it is tight, its boxes get in each other's way, and some pushes seem to go the wrong way
const good = l => l.ch / l.k * 1.2 + l.wrong * .5 + l.lines / l.p * 1.5 - l.fl * .06 - (l.n === 8 ? .3 : 0) + (l.states > 60 ? .4 : 0);
const seen = new Set();
for (let i = 0; i < N; i++) {
  const t = i / (N - 1);
  const want = t < .1 ? 7 + t * 40 : t < .4 ? 11 + (t - .1) * 33 : t < .7 ? 21 + (t - .4) * 40 : 33 + (t - .7) * 90;
  const ok = l => t < .1 ? l.k === 1 && l.n < 8 : t < .4 ? l.k === 2 && l.p < 13 && l.n < 8 : t < .7 ? l.p > 8 && l.p < 19 && (l.k === 2 || i % 4) : l.k === 3 && l.p >= 12 + (t - .7) * 40;
  const c = all.filter(l => !seen.has(l.l) && ok(l)).sort((a, b) => Math.abs(a.diff - want) - Math.abs(b.diff - want)).slice(0, t < .1 ? 14 : 60).sort((a, b) => good(b) - good(a));
  const l = c[0]; seen.add(l.l); out.push(l);
}
out.sort((a, b) => a.diff - b.diff);
if (process.argv[3]) { for (const l of out.filter((_, i) => i % 6 === 0)) { const m = l.n - 2; console.log(`k${l.k} pushes ${l.p} lines ${l.lines} changes ${l.ch} away ${l.wrong} diff ${l.diff}`); for (let r = 0; r < m; r++) console.log('   ' + l.l.slice(r * m, r * m + m).replace(/-/g, ' ')); } }
else console.log(out.map(l => l.l).join(' ').replace(/(.{100,130}?) /g, '$1 \\\n'));
