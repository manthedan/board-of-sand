// node tools/cube-look.mjs <out-prefix> [pure|mixed] [w] [h]   rest, a twist half way, a peek, and a dive at several depths
import { open } from './browser.mjs';
const [out = 'shots/cube-look', mode = 'pure', w = 1440, h = 900, slotArg] = process.argv.slice(2);
const { p, errors, close } = await open({ url: mode === 'pure' ? '/site/index.html?flat&only=cube#cube-5' : '/site/index.html?flat&only=cube#mixed-9', w: +w, h: +h });
await p.waitForTimeout(1200);
if (mode !== 'pure') {
  const a = await p.evaluate(() => { const { engine: e, world: W } = sand; for (let n = 6; n < 80; n++) { const c = W.core(String(n)); if (c.type === 'cube' && !c.over) { e.goTo(c.addr); return c.addr; } } });
  console.log('cube at', a); await p.waitForTimeout(1800);
}
const shot = async n => { await p.screenshot({ path: `${out}-${n}.png`, timeout: 120000 }); };
await shot('rest');
const xy = await p.evaluate(() => { const e = sand.engine, m = e.railM(e.cam.place, null, 0); return [m[0], m[4], m[5]]; });
const at = (x, y) => [x * xy[0] + xy[1], y * xy[0] + xy[2]];
// half a twist under the finger
await p.mouse.move(...at(300, 420)); await p.mouse.down(); await p.mouse.move(...at(330, 432), { steps: 3 }); await p.mouse.move(...at(480, 480), { steps: 6 }); await p.waitForTimeout(250);
await shot('drag');
await p.mouse.up(); await p.waitForTimeout(90); await shot('snap'); await p.waitForTimeout(600); await shot('done');
await p.mouse.move(...at(60, 80)); await p.mouse.down(); await p.mouse.move(...at(100, 60), { steps: 3 }); await p.mouse.move(...at(330, -60), { steps: 6 }); await p.waitForTimeout(250);
await shot('peek'); await p.mouse.up(); await p.waitForTimeout(700);
const slot = slotArg || await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core; return [...e.layout(c, c.v.tint).keys()].at(-4); });
console.log('dive', slot);
for (const t of [.3, .6, .85, 1]) {
  await p.evaluate(([slot, t]) => { const e = sand.engine; e.cam = { place: e.cam.place, slot, t, goal: t, held: true, pinch: true, dir: 1 }; e.touch(1500); }, [slot, t === 1 ? .9999 : t]);
  await p.waitForTimeout(900); await shot('t' + t);
}
await p.evaluate(() => { const e = sand.engine; e.cam.pinch = false; e.cam.goal = 1; e.cam.last = -1e9; e.touch(900); }); await p.waitForTimeout(1200); await shot('in');
console.log(errors.slice(0, 5).join('\n') || 'no errors', await p.evaluate(() => sand.engine.cam.place.core.addr)); await close();
