// Film anything on a deterministic clock: node tools/fx.mjs <hash|opening> <prefix> <js|play|win|deal|lose> <from:to:step | t1,t2,...> [w h dpr] [cols] [query]
// Runs js at t=0 (ms), steps the stage at 60 Hz, shoots at the given times, lays a contact sheet at shots/<prefix>-sheet.png
import { open } from './browser.mjs'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [hash, pre, act, times, w = 1440, h = 900, dpr = 1, cols = 3, query = ''] = process.argv.slice(2);
const T = times.includes(':') ? (([a, b, s]) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s))(times.split(':').map(Number)) : times.split(',').map(Number);
const ACT = { play: "const a = e.askHint(); e.play({ type: 'tap', slot: a.slot, x: 500, y: 500 })", win: "const c = e.cam.place.core; c.over = 'won'; c.overAt = e.now; c.ver++; e.cascade()", deal: 'e.redeal()', lose: "const c = e.cam.place.core; c.over = 'lost'; c.overAt = e.now; c.ver++; e.hooks.lost?.(c, 'lost')" };
const { p, errors, close } = await open({ url: `/site/index.html${query}${hash === 'opening' ? '' : '#' + hash}`, w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 2600 });
if (process.env.REDUCED) { await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForTimeout(2600); }      // REDUCED=1 node tools/fx.mjs ...
if (!await p.evaluate(() => !!window.sand)) { console.log(errors.slice(0, 6).join('\n')); await close(); process.exit(1); }
await p.evaluate(() => { const e = sand.engine; e.real = e.step; window.__on = false; e.step = () => {}; window.__t0 = window.__t = performance.now(); e.until = 1e15; window.__anims = new Map();
  window.__run = async to => { while (__t < __t0 + to - 1e-3) { __t = Math.min(__t0 + to, __t + 1000 / 60); e.until = 1e15; e.real(__t); for (let i = 0; i < 12; i++) await 0; }
    for (const a of document.getAnimations()) { if (!__anims.has(a)) { __anims.set(a, __t - Math.max(0, a.currentTime || 0)); a.pause(); } a.currentTime = __t - __anims.get(a); } }; });
await p.evaluate(js => { const e = sand.engine; return (0, eval)(`(async e => { ${js} })`)(e).then(() => {}); }, `${ACT[act] ?? act}; await 0;`.replace('e.cascade()', 'e.cascade(); void 0'));
const files = []; let i = 0;
for (const t of T) { await p.evaluate(t => __run(t), t); await p.waitForTimeout(30); const f = `shots/${pre}-${String(i++).padStart(2, '0')}.png`; await p.screenshot({ path: f }); files.push(f); }
console.log([...new Set(errors)].slice(0, 8).join('\n') || 'no errors', await p.evaluate(() => sand.engine.cam.place.core.addr + ' ' + sand.engine.cam.place.core.type)); await close();
const n = files.length, cw = Math.round((+cols >= 4 ? 2000 : 1900) / +cols / 2) * 2, inp = files.flatMap(f => ['-i', f]);
const f = files.map((_, k) => `[${k}:v]scale=${cw}:-2,drawtext=text='${T[k]}':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@.5[s${k}]`).join(';') + ';' + files.map((_, k) => `[s${k}]`).join('') + (n > 1 ? `xstack=inputs=${n}:fill=black:layout=${files.map((_, k) => { const x = k % cols, y = Math.floor(k / cols); return (x ? Array(x).fill('w0').join('+') : '0') + '_' + (y ? Array(y).fill('h0').join('+') : '0'); }).join('|')}` : 'null');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inp, '-filter_complex', f, '-frames:v', '1', `shots/${pre}-sheet.png`]); console.log(`shots/${pre}-sheet.png`);
