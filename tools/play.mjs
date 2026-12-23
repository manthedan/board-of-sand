import { open } from './browser.mjs';
const [id, out = `shots/${id}-play.png`, ...acts] = process.argv.slice(2);
const { p, errors, close } = await open({ url: `/site/index.html?only=${id}#${id}-5` });
await p.waitForTimeout(1500);
for (const a of acts) { const r = await p.evaluate(a => sand.engine.play(a), JSON.parse(a)); console.log(a, '->', r); await p.waitForTimeout(900); }
await p.waitForTimeout(600); await p.screenshot({ path: out }); console.log(errors.length ? errors.join('\n') : 'wrote ' + out); await close();
