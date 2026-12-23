import { open } from './browser.mjs';
const [id, out = `shots/${id}-sheet.png`] = process.argv.slice(2);
const { p, errors, close } = await open({ url: `/tools/dev.html?game=${id}`, w: 1500, h: 1330 });
await p.waitForFunction(() => document.title === 'done', null, { timeout: 15000 }).catch(() => errors.push('sheet did not finish'));
await p.screenshot({ path: out }); console.log(errors.length ? errors.join('\n') : 'wrote ' + out); await close();
