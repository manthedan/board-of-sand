// The thread in the Atlas, with 1, 6, 40 and 900 boards played for real, on three screens: pictures, how long it takes to open,
// and how smoothly it is dragged with the processor slowed down four times. node tools/thread.mjs [folder] [1,6,40,900] [d,p,s] [law]
import { fileURLToPath } from 'node:url'; import { open } from './browser.mjs'; import { lived } from './thread-save.mjs';
export const SHAPES = { d: [1440, 900, 1, false], p: [390, 844, 2, true], s: [844, 390, 2, true] };
export const saveOf = (n, law = 'mixed', o = {}) => ({ law, begun: true, sound: false, wins: {}, worlds: { [law]: lived(n, { law, ...o }) } });
export const put = m => `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(JSON.stringify(m))})`;
/** Frames while the cloth is dragged about for three seconds: how many a second, the longest, and how many came late. */
const drag = async (p, c) => {
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const out = await p.evaluate(async () => {
    const cv = document.querySelector('.map canvas'), { width: w, height: h } = cv.getBoundingClientRect(), q = []; cv.setPointerCapture = () => {}; let last = 0, i = 0;
    const ev = t => cv.dispatchEvent(new PointerEvent(t, { pointerId: 1, isPrimary: true, pointerType: 'mouse', clientX: w / 2 + Math.sin(i / 25) * w * .4, clientY: h / 2 + Math.sin(i / 34) * h * .3, bubbles: true }));
    ev('pointerdown'); await new Promise(done => { const f = t => { if (last) q.push(t - last); last = t; i++; ev('pointermove'); i < 180 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); ev('pointerup');
    return `${(1000 * q.length / q.reduce((a, b) => a + b, 0)).toFixed(1)} fps (longest ${Math.max(...q).toFixed(0)} ms, ${q.filter(t => t > 20).length} late)`;
  });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.waitForTimeout(900); return out;
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir = 'shots', counts = '1,6,40,900', shapes = 'd,p,s', law = 'mixed'] = process.argv.slice(2);
  for (const n of counts.split(',').map(Number)) { const mem = saveOf(n, law); for (const s of shapes.split(',')) {
    const [w, h, dpr, touch] = SHAPES[s], { p, errors, close } = await open({ w, h, dpr, touch, init: put(mem), wait: 2600 });
    const ms = await p.evaluate(() => new Promise(ok => { const t = performance.now(); document.getElementById('atlas').click(); const a = performance.now() - t; requestAnimationFrame(() => requestAnimationFrame(() => ok([Math.round(a), Math.round(performance.now() - t)]))); }));
    const c = await p.context().newCDPSession(p), name = `${dir}/thread-${law === 'mixed' ? '' : law + '-'}${n}-${s}`; await p.waitForTimeout(3200); await p.screenshot({ path: `${name}.png` }); const near = await drag(p, c); let far = '';
    if (await p.evaluate(() => !document.querySelector('.map .whole').hidden)) { await p.evaluate(() => document.querySelector('.map .whole').click()); await p.waitForTimeout(2200); await p.screenshot({ path: `${name}-whole.png` }); far = ', the whole ' + await drag(p, c); }
    console.log(String(n).padStart(4), s, 'opened in', ms[0], 'ms, on the screen after', ms[1] + '; dragged at', near + far, [...new Set(errors)].slice(0, 3).join(' | ').slice(0, 600)); await close();
  } }
}
