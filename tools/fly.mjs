// node tools/fly.mjs <hash> <slot|out> <prefix> [n]: frames during a dive or climb
import { open } from './browser.mjs';
const [hash, slot, pre, n = 8, w = 1440, h = 900] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, wait: 3000, w: +w, h: +h });
await p.evaluate(slot => { const e = sand.engine; window.__fr = 0; e.real = e.step; window.__hold = null;
  e.step = t => { if (window.__hold === null) return; e.real(window.__hold); }; window.__hold = performance.now(); e.touch(1e7); e.real(window.__hold); slot === 'out' ? e.climb(1, 1600) : e.dive(slot === 'any' ? e.slotToward(null, 'up') : slot, 1600); }, slot);
for (let i = 0; i < +n; i++) { await p.evaluate(i => { const s = window.__hold; for (let k = 1; k <= 8; k++) { window.__hold = s + 1600 / i.n / 8 * k; sand.engine.real(window.__hold); } }, { n: +n }); await p.waitForTimeout(250); await p.screenshot({ path: `shots/${pre}${i}.png` }); }
console.log([...new Set(errors)].join('\n')); await close();
