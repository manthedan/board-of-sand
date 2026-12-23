// node tools/sc-flat.mjs <hash> <out.png> : the flat drawing of the same board
import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: `/site/index.html?flat#${process.argv[2]}`, wait: 2500 }); await p.screenshot({ path: process.argv[3] }); console.log([...new Set(errors)].join('\n') || 'no errors'); await close();
