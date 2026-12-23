// node tools/sc-time.mjs : how long the models of models-c.js take to make, and how many triangles each has (fine/simple)
import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: '/site/index.html#mixed-6', wait: 3000 });
console.log(await p.evaluate(async () => { const { sculptC } = await import('./js/stage/models-c.js'), { Pool } = await import('./js/stage/pool.js'), THREE = await import('three'), S = sand.engine, out = [];
  for (let k = 0; k < 3; k++) { const q = new Pool(S.r3, new THREE.Scene(), S.pool.mat, S.pool.depth), t = performance.now(); let sync; const w = sculptC(q); sync = performance.now() - t; await w; out.push(sync.toFixed(0) + ' ms, with the file ' + (performance.now() - t).toFixed(0) + ' ms');
    if (k === 2) out.push([...q.models].map(([n, l]) => `${n} ${l.reduce((a, b) => a + b.hi.geo.index.count / 3, 0)}/${l.reduce((a, b) => a + (b.lo || b.hi).geo.index.count / 3, 0)}`).join(', ')); }
  return out.join('\n'); })); console.log([...new Set(errors)].join('\n')); await close();
