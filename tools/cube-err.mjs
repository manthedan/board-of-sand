// node tools/cube-err.mjs <hash or ?flat#hash> ...: page errors at rest, in a dive and in a climb
import { open } from './browser.mjs';
for (const h of process.argv.slice(2)) { const { p, errors, close } = await open({ url: `/site/index.html${h}`, wait: 3500, w: 1000, h: 640 });
  const at = () => p.evaluate(() => sand.engine.cam.place.core.addr + ' ' + sand.engine.cam.place.core.type), a = await at(); await p.evaluate(() => { const e = sand.engine; e.dive(e.slotToward(null, 'up') || [...e.layout(e.cam.place.core).keys()][4]); }); await p.waitForTimeout(3500); const b = await at(); await p.click('#climb').catch(() => p.keyboard.press('q')); await p.waitForTimeout(3500);
  console.log(h, '|', a, '->', b, '->', await at(), '|', [...new Set(errors)].join('\n') || 'no errors'); await close(); }
