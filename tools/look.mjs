// node tools/look.mjs <hash e.g. chess-6> <out.png> [w] [h] [dpr] [js to run first]
import { open } from './browser.mjs';
const [hash, out = 'shots/look.png', w = 1440, h = 900, dpr = 1, js] = process.argv.slice(2);
const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, w: +w, h: +h, dpr: +dpr, wait: 2500, touch: +w < 600 });
if (js) { console.log(await p.evaluate(js)); await p.waitForTimeout(900); }
await p.screenshot({ path: out }); console.log([...new Set(errors)].slice(0, 6).join('\n') || 'no errors', JSON.stringify(await p.evaluate(() => sand.engine.pool && { s: sand.engine.pool.stats, plates: sand.engine.plate.n, tick: sand.engine.tick })));
await close();
