// node tools/ev.mjs <hash> <ms> <js> [out.png]
import { open } from './browser.mjs';
const [hash, ms, js, out] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, wait: +ms });
console.log(await p.evaluate(js)); if (out) { await p.waitForTimeout(400); await p.screenshot({ path: out }); } console.log([...new Set(errors)].join('\n')); await close();
