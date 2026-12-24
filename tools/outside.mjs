// A lost board, seen where it is lost and from the board around it, in the round and flat. node tools/outside.mjs <picture prefix> [hash] [flat]
import { open } from './browser.mjs'; import { loseHere } from './lose.mjs';
const [pre, hash = 'chess-7-e5', how = ''] = process.argv.slice(2);
const { p, errors, close } = await open({ url: `/site/index.html${how === 'flat' ? '?flat' : ''}#${hash}`, wait: 4000 });
console.log(await p.evaluate(loseHere, {})); await p.waitForTimeout(3600); await p.screenshot({ path: `shots/${pre}-0.png` });
await p.evaluate(() => sand.engine.climb()); await p.waitForTimeout(3200); await p.screenshot({ path: `shots/${pre}-1.png` });
console.log(errors.length ? [...new Set(errors)].slice(0, 4) : 'no errors'); await close();
