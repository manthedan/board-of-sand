// The thread in the Atlas, with 1, 7, 40 and 900 boards played for real, on three screens. node tools/thread.mjs [folder] [1,6,40,900] [d,p,s] [law]
import { fileURLToPath } from 'node:url'; import { open } from './browser.mjs'; import { lived } from './thread-save.mjs';
export const SHAPES = { d: [1440, 900, 1, false], p: [390, 844, 2, true], s: [844, 390, 2, true] };
export const saveOf = (n, law = 'mixed', o = {}) => ({ law, begun: true, sound: false, wins: {}, worlds: { [law]: lived(n, { law, ...o }) } });
export const put = m => `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(JSON.stringify(m))})`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir = 'shots', counts = '1,6,40,900', shapes = 'd,p,s', law = 'mixed'] = process.argv.slice(2);
  for (const n of counts.split(',').map(Number)) { const mem = saveOf(n, law); for (const s of shapes.split(',')) {
    const [w, h, dpr, touch] = SHAPES[s], { p, errors, close } = await open({ w, h, dpr, touch, init: put(mem), wait: 2600 });
    const ms = await p.evaluate(() => new Promise(ok => { const t = performance.now(); document.getElementById('atlas').click(); const a = performance.now() - t; requestAnimationFrame(() => requestAnimationFrame(() => ok([Math.round(a), Math.round(performance.now() - t)]))); }));
    await p.waitForTimeout(3200); await p.screenshot({ path: `${dir}/thread-${law === 'mixed' ? '' : law + '-'}${n}-${s}.png` });
    if (await p.evaluate(() => !document.querySelector('.map .whole').hidden)) { await p.evaluate(() => document.querySelector('.map .whole').click()); await p.waitForTimeout(2200); await p.screenshot({ path: `${dir}/thread-${law === 'mixed' ? '' : law + '-'}${n}-${s}-whole.png` }); }
    console.log(String(n).padStart(4), s, 'opened in', ms[0], 'ms, on the screen after', ms[1], [...new Set(errors)].slice(0, 3).join(' | ').slice(0, 600)); await close();
  } }
}
