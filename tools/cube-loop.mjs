// find a block that leads back out, fall into it, and look at the seams
import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: '/site/index.html?flat&only=cube#cube-5', w: 1440, h: 900 });
await p.waitForTimeout(800);
console.log(await p.evaluate(() => { const { engine: e, world: W } = sand; const out = [];
  for (let n = 5; n < 40 && out.length < 3; n++) { const c = W.core(String(n)); for (const k of e.layout(c).values()) if (!k.k.hide && W.loopAt(c, k.k.id)) out.push([c.addr, k.k.id, W.loopAt(c, k.k.id)]); }
  window.loops = out; return JSON.stringify(out); }));
const L = await p.evaluate(() => window.loops[0]);
await p.evaluate(a => sand.engine.goTo(a), L[0]); await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/cube-l-0.png' });
for (const t of [.5, .8]) { await p.evaluate(([slot, t]) => { const e = sand.engine; e.cam = { place: e.cam.place, slot, t, goal: t, held: true, pinch: true, dir: 1 }; e.touch(1500); }, [L[1], t]); await p.waitForTimeout(700); await p.screenshot({ path: `shots/cube-l-${t}.png` }); }
await p.evaluate(() => { const e = sand.engine; e.cam.pinch = false; e.cam.goal = 1; e.cam.last = -1e9; e.touch(900); }); await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/cube-l-in.png' });
console.log(await p.evaluate(() => sand.engine.cam.place.core.addr), errors.slice(0, 4).join('\n')); await close();
