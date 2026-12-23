// node tools/sc-film.mjs <hash> <prefix> <action json | hint> t1 t2 ... : play a move, then shoot at those ms after it (deterministic clock)
import { open } from './browser.mjs';
const [hash, pre, act, ...ts] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, wait: 3000 });
await p.evaluate(() => { const e = sand.engine; e.real = e.step; window.__hold = null; e.step = t => { if (window.__hold === null) return; e.real(window.__hold); }; window.__hold = performance.now(); e.touch(1e7); });
const acts = act === 'hint' ? [null] : JSON.parse(act.startsWith('[') ? act : `[${act}]`);
for (const a of acts) { console.log(await p.evaluate(async a => { const e = sand.engine, c = e.cam.place.core; a ||= c.game.auto(c.s, e.ctx(c, true).rng); const s = window.__hold; for (let k = 1; k <= 60; k++) { window.__hold = s + k * 16; e.real(window.__hold); } return JSON.stringify(a) + ' ' + e.play(a); }, a)); }
if (process.env.JS) await p.evaluate(process.env.JS);
let at = 0;
for (const [i, t] of ts.entries()) { await p.evaluate(d => { const e = sand.engine, s = window.__hold, n = Math.max(1, Math.round(d / 16)); for (let k = 1; k <= n; k++) { window.__hold = s + d * k / n; e.real(window.__hold); } }, t - at); at = +t; await p.waitForTimeout(150); await p.screenshot({ path: `shots/${pre}${i}.png` }); }
console.log([...new Set(errors)].join('\n')); await close();
