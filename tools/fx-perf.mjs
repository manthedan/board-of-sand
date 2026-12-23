// What the sand costs: node tools/fx-perf.mjs [w h dpr]. Steps the real frame loop and waits for the GPU after every frame.
import { open } from './browser.mjs';
const [w = 1440, h = 900, dpr = 1] = process.argv.slice(2); const { p, errors, close } = await open({ url: '/site/index.html#chess-6', w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 3500 });
console.log(await p.evaluate(async () => {
  const e = sand.engine, real = e.step.bind(e), gl = e.r3.getContext(), px = new Uint8Array(4), S = e.sand, out = []; e.step = () => {}; let t = performance.now(), cpu = 0;
  const X = gl.getExtension('WEBGL_debug_renderer_info'); out.push(X ? gl.getParameter(X.UNMASKED_RENDERER_WEBGL) : '?');
  const run = async (name, n, each = () => {}) => { const a = [], b = []; for (let i = 0; i < n; i++) { each(i); e.until = 1e15; t += 1000 / 60; const t0 = performance.now(); real(t); const t1 = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t0); b.push(t1 - t0); await 0; await 0; }
    a.sort((x, y) => x - y); b.sort((x, y) => x - y); out.push(name.padEnd(26) + ' frame median ' + a[n >> 1].toFixed(2) + ' ms, worst ' + a[n - 1].toFixed(1) + '   script ' + b[n >> 1].toFixed(2) + ' ms'); };
  const core = e.cam.place.core; await run('at rest', 120); await run('at rest again', 60);
  const small = i => { if (i % 20 === 0) for (const id of [...core.v.map.keys()].slice(0, 3)) S.sparks(S.motes.space(core, S.now), core.v.map.get(id).m, .03, S.now, 1); }; await run('sparks', 60, small);
  e.redeal(); await run('dealt again, first', 30); await run('dealt again, rest', 60); await run('after', 60); e.redeal(); await run('second deal', 80); await run('after', 60);
  core.v.wonAt = 0; S.won(core, 2, null); await run('won, first frames', 6); await run('won', 60); core.v.wonAt = 0; await run('after', 30);
  const h2 = document.querySelector('#title h2'); document.getElementById('title').hidden = false; t = Math.max(t, performance.now()); const t0 = performance.now(), ok = S.write(h2); out.push('reading the heading ' + ok + ' ' + (performance.now() - t0).toFixed(1) + ' ms'); await run('title, first', 6); await run('title', 90); S.scatter(); await run('title leaves', 60);
  // and on the GPU alone, by pass
  const G = S.grains, step = G.step.bind(G), L = e.lens; G.step = dt => L.time('grains', () => step(dt)); const gpu = async (name, n, start) => { start?.(); L.prof = {}; await run(name, n); await new Promise(r => setTimeout(r, 60)); L.collect(); const q = L.prof; out.push('   gpu ' + Object.entries(q).map(([k, [ms, c]]) => k + ' ' + (ms / n).toFixed(2)).join('  ') + '   all ' + (Object.values(q).reduce((a, [ms]) => a + ms, 0) / n).toFixed(2) + ' ms a frame'); };
  document.getElementById('title').hidden = true; await run('rest', 60); await gpu('GPU at rest', 60); await gpu('GPU deal', 80, () => e.redeal()); await run('rest', 90); await gpu('GPU win', 70, () => S.won(core, 2, null)); core.v.wonAt = 0; await run('rest', 60); document.getElementById('title').hidden = false; S.write(h2); await run('title comes', 90); await gpu('GPU title', 60);
  return out.join('\n');
})); console.log([...new Set(errors)].slice(0, 5).join('\n') || 'no errors'); await close();
