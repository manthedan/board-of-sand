// node tools/seq.mjs <hash> <prefix> t1 t2 ... : frames at given ms after load
import { open } from './browser.mjs';
const [hash, pre, ...ts] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, wait: 10 }); const t0 = Date.now(); let i = 0;
for (const t of ts) { await p.waitForTimeout(Math.max(0, +t - (Date.now() - t0))); await p.screenshot({ path: `shots/${pre}${i++}.png` }); console.log(Date.now() - t0, await p.evaluate(() => JSON.stringify([sand.engine.tick, sand.engine.pool?.stats]))); }
console.log([...new Set(errors)].join('\n')); await close();
