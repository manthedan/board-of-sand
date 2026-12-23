// node tools/perf.mjs <hash> [w h dpr] [passes]: where a frame's time goes; with a fifth word, GPU time of every pass on every rung of the ladder (best / mean)
import { open } from './browser.mjs';
const [hash, w = 1440, h = 900, dpr = 1, passes] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 200 });
await p.waitForTimeout(6000);
if (passes) console.log(await p.evaluate(async () => {
  const e = sand.engine, L = e.lens, out = [], frames = (n, f) => new Promise(ok => { let i = 0; const g = () => { f?.(i); e.touch(200); if (++i < n) requestAnimationFrame(g); else ok(); }; g(); }); if (!L.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2')) return 'no timer queries here';
  for (let k = 0; k < L.ladder.length; k++) for (const moving of [false, true]) {
    L.pinned = true; L.step = k; L.tier(); await frames(20); L.asked = []; L.prof = {}; await frames(50, () => { if (moving) e.lamps.stale = true; });
    for (let t = 0; t < 30 && L.asked.length; t++) { await new Promise(r => setTimeout(r, 100)); L.collect(); }      // an answer that comes late must not count for the next rung
    let a = 0, b = 0; const skip = L.prof.depth && L.prof['depth+shadow'] ? moving ? 'depth' : 'depth+shadow' : '';      // a frame draws one of the two
    const row = Object.entries(L.prof).map(([n, v]) => { if (n !== skip) { a += v[2]; b += v[0] / v[1]; } return n + ' ' + v[2].toFixed(2) + '/' + (v[0] / v[1]).toFixed(2); }); L.prof = null;
    if (!moving || k === 0) out.push(L.ladder[k].join(' ') + (moving ? ' moving' : '') + ' ' + L.w + 'x' + L.h + ': ' + a.toFixed(2) + '/' + b.toFixed(2) + ' ms = ' + row.join('  '));
  }
  return out.join('\n');
})); else console.log(await p.evaluate(async () => {
  const e = sand.engine, T = {}, wrap = (o, k, n = k) => { const f = o[k].bind(o); o[k] = (...a) => { const t = performance.now(), r = f(...a); (T[n] ||= [0, 0]); T[n][0] += performance.now() - t; T[n][1]++; return r; }; };
  for (const k of ['render', 'carving', 'drawPicture', 'shoot', 'board', 'aim', 'decorate', 'layout']) wrap(e, k); wrap(e.pool, 'end', 'poolend');
  const gl = e.r3.getContext(), one = async (n, f) => { for (const k in T) delete T[k]; const t0 = performance.now(), px = new Uint8Array(4); let c = 0; for (let i = 0; i < n; i++) { f(i); e.now = performance.now(); e.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); c++; } const ms = (performance.now() - t0) / n; return ms.toFixed(1) + 'ms/frame (gpu incl) ' + Object.entries(T).map(([k, v]) => k + ' ' + (v[0] / n).toFixed(2) + '/' + (v[1] / n).toFixed(1)).join('  '); };
  const out = []; out.push('still   ' + await one(60, () => {})); out.push('restone ' + await one(20, () => { e.cam.place.core.v.stone = null; })); out.push('picture ' + await one(10, i => { const t = [...e.picOf.values()][i]; if (t) t.ver = -1; }));
  let f = 0; const t0 = performance.now(); await new Promise(ok => { const L = () => { e.touch(100); if (++f < 90) requestAnimationFrame(L); else ok(); }; L(); }); out.push('raf fps ' + (90000 / (performance.now() - t0)).toFixed(0));
  out.push(JSON.stringify(e.pool.stats) + ' plates ' + e.plate.n + ' calls ' + e.r3.info.render.calls + ' tris ' + Math.round(e.pool.bed.list.reduce((n, b) => n + b.n * b.room[3] / 3, 0))); return out.join('\n');
})); console.log([...new Set(errors)].join('\n')); await close();
