// node tools/sc-tris.mjs <hash>... : where the triangles of a frame go, by model (the heaviest of 40 frames)
import { open } from './browser.mjs';
for (const h of process.argv.slice(2)) {
  const { p, close } = await open({ url: `/site/index.html#${h}`, wait: 2600 });
  console.log('==', h, await p.evaluate(async () => { let best = 0, say = '';
    const end = sand.engine.pool.end; sand.engine.pool.end = function () { end.call(this); const by = {}; let all = 0;
      for (const [k, b] of this.map) { const t = b.n * (b.room?.[3] ?? b.geo.index?.count ?? 0) / 3; if (!t) continue; all += t; const q = k[0] === 'M' ? k.slice(1) : 'shapes'; (by[q] ||= [0, 0])[0] += b.n; by[q][1] += t; }
      if (all > best) { best = all; say = Math.round(all / 1000) + 'k once; ' + Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12).map(([k, v]) => `${k} ${v[0]}x=${Math.round(v[1] / 1000)}k`).join(', '); } };
    for (let i = 0; i < 40; i++) { sand.engine.touch(100); await new Promise(requestAnimationFrame); } return say; }));
  await close();
}
