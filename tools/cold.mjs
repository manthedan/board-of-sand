// What a newcomer sees while things load. node tools/cold.mjs <prefix> [kbit/s] [w h dpr] [hash]
import { open } from './browser.mjs';
const [pre = 'cold', kbps = 8000, w = 1440, h = 900, dpr = 1, hash = ''] = process.argv.slice(2);
const { p, errors, close, base } = await open({ url: '/tools/dev.html', w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 100 });
const c = await p.context().newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: kbps * 125, uploadThroughput: 100000 });
await c.send('Network.setCacheDisabled', { cacheDisabled: true });
const t0 = Date.now(); p.goto(base + '/site/index.html' + (hash ? '#' + hash : '')).catch(() => {}); let i = 0;
for (const t of [600, 1200, 2000, 3000, 4000, 5500, 7500]) { await new Promise(r => setTimeout(r, Math.max(0, t - (Date.now() - t0)))); const at = Date.now() - t0; await p.screenshot({ path: `shots/${pre}-${i++}.png`, timeout: 9000 }).catch(e => console.log('no shot', at)); console.log(at, await p.evaluate(() => ({ sand: !!window.sand, tick: window.sand?.engine.tick, models: window.sand?.engine.pool?.models.size })).catch(() => 0)); }
console.log([...new Set(errors)].join('\n') || 'no errors'); await close();
