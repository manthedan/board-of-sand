// Frame pacing in real time. node tools/pace.mjs [cpu slowdown] [w h dpr]
import { open } from './browser.mjs'; const [slow = 1, w = 1440, h = 900, dpr = 1.5] = process.argv.slice(2);
const { p, errors, close } = await open({ url: '/site/index.html', w: +w, h: +h, dpr: +dpr, touch: +w < 600, wait: 5000 }); const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +slow });
await p.evaluate(() => { window.__rec = { on: null, d: {} }; let l = performance.now(); (function f(t) { const n = performance.now(); if (__rec.on) (__rec.d[__rec.on] ||= []).push(n - l); l = n; requestAnimationFrame(f); })();
  const e = sand.engine, r = e.render.bind(e); e.render = () => { const t = performance.now(); r(); if (__rec.on) (__rec.d[__rec.on + ' cpu'] ||= []).push(performance.now() - t); };
  window.__sum = () => Object.fromEntries(Object.entries(__rec.d).map(([k, a]) => { const s = [...a].sort((x, y) => x - y), q = f => +s[Math.floor((s.length - 1) * f)].toFixed(1); return [k, `n ${s.length} med ${q(.5)} p90 ${q(.9)} p99 ${q(.99)} max ${q(1)}`]; })); });
const seg = async (n, ms, f) => { await p.evaluate(n => { __rec.on = n; }, n); if (f) await p.evaluate(f); await p.waitForTimeout(ms); await p.evaluate(() => { __rec.on = null; }); };
await seg('first board', 1500);
await seg('cascade', 10500, () => { const e = sand.engine, a = e.askHint(); e.play({ type: 'tap', slot: a.slot, x: 500, y: 500 }); }); await p.waitForTimeout(3000 * Math.sqrt(+slow)); await p.click('#begin').catch(() => {}); await p.waitForTimeout(1500);
await seg('lamps still', 2000); await seg('dive', 1800, () => { sand.engine.dive('c4'); }); await p.waitForTimeout(1200); await seg('climb', 1800, () => { sand.engine.climb(); }); await p.waitForTimeout(1000);
await seg('climb 2', 2500, () => { sand.engine.climb(2); }); await p.waitForTimeout(1000); await seg('deal', 1800, () => { sand.engine.redeal(); });
await p.evaluate(() => { sand.enter('mixed', '6'); }); await p.waitForTimeout(1500); await seg('aleph', 12000, () => { const e = sand.engine, c = e.cam.place.core; const s = [...e.layout(c, c.v.tint).values()].find(x => sand.world.loopAt(c, x.k.id)); e.dive(s.k.id); });
console.log(JSON.stringify(await p.evaluate(() => ({ ...__sum(), tier: sand.engine.lens.ladder[sand.engine.lens.step].join(' ') })), null, 1), errors.length ? errors[0].slice(0, 300) : 'no errors'); await close();
