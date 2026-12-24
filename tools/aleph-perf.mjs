// What a frame costs along the rail: node tools/aleph-perf.mjs [w h dpr] [own]. own: somebody with boards of their own, on a later passage, so that everything that can go by does. Script time, and time until the graphics card is done, in ms. 'rest' is the plain board.
import { open } from './browser.mjs'; import { rich } from './aleph-mem.mjs';
const own = process.argv.includes('own'), [w = 1440, h = 900, dpr = 1] = process.argv.slice(2).filter(a => a !== 'own').map(Number), { p, errors, close } = await open({ url: '/site/index.html#mixed-6', w, h, dpr, touch: w < 600, wait: 50, init: own ? `localStorage.setItem('board-of-sand-1', ${JSON.stringify(JSON.stringify(rich({ n: 3 })))})` : undefined });
await p.waitForFunction(() => sand.engine.aleph.boards.ready > 18 && !sand.engine.aleph.boards.job && !sand.engine.aleph.boards.next(), null, { timeout: 60000 }).catch(() => console.log('portraits late'));
console.log(await p.evaluate(async () => {
  const e = sand.engine, g = e.r3.getContext(), px = new Uint8Array(4), out = []; e.lens.pinned = true; const real = e.step; e.step = () => {}; const slot = [...e.layout(e.cam.place.core, e.cam.place.core.v.tint).keys()].find(i => sand.world.loopAt(e.cam.place.core, i)), place = e.cam.place;
  const i = g.getExtension('WEBGL_debug_renderer_info'); out.push(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER) + ', low: ' + !!e.low);
  for (const t of ['rest', .1, .25, .39, .42, .5, .6, .7, .8, .87, .93]) {
    e.cam = t === 'rest' ? { place, slot: null, t: 0, goal: 0 } : { place, slot, t, goal: t, held: true, last: 1e15, dir: 1 }; const A = [], B = [];
    for (let k = 0; k < 44; k++) { e.now += 16; const a = performance.now(); e.render(); const b = performance.now(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const c = performance.now(); if (k > 13) { A.push(b - a); B.push(c - a); } await new Promise(r => setTimeout(r, 2)); }
    const m = q => q.sort((x, y) => x - y)[q.length >> 1].toFixed(1), M = q => q[Math.floor(q.length * .9)].toFixed(1); out.push(`t ${t}: script ${m(A)}, all ${m(B)} (nine in ten under ${M(B)}), calls ${e.pool.stats.calls}${e.aleph.hand ? `, theirs ${e.aleph.hand.items.filter(i => i.quad).length}` : ''}`);
  }
  return out.join('\n');
})); console.log([...new Set(errors)].slice(0, 4).join('\n') || 'no errors'); await close();
