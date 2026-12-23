// node tools/sc-view.mjs "m=worshipper&c=ece4d3" out.png [w h]
import { open } from './browser.mjs';
const [q, out, w = 1500, h = 1000] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/tools/sc-view.html?${q}`, w: +w, h: +h, wait: 1200 });
await p.screenshot({ path: out }); console.log([...new Set(errors)].join('\n') || 'ok'); await close();
