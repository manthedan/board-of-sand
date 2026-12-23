// The opening, start to finish, on the GPU. node tools/try.mjs [prefix] [w h dpr]
import { open } from './browser.mjs';
const [pre = 'a', w = 1440, h = 900, dpr = 1] = process.argv.slice(2);
const { p, errors, close } = await open({ w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 2500 });
let n = 0; const shot = () => p.screenshot({ path: `shots/${pre}${String(n++).padStart(2, '0')}.png` });
await shot();
await p.evaluate(() => { const e = sand.engine, a = e.askHint(); e.play({ type: 'tap', slot: a.slot, x: 500, y: 500 }); });
for (let i = 0; i < 11; i++) { await p.waitForTimeout(700); await shot(); }
await p.waitForTimeout(4000); await shot();
await p.click('#begin').catch(() => errors.push('no begin')); await p.waitForTimeout(1500); await shot();
console.log([...new Set(errors)].slice(0, 8).join('\n') || 'no errors', await p.evaluate(() => sand.engine.cam.place.core.addr + ' ' + sand.engine.cam.place.core.type)); await close();
