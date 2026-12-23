// A restless visitor. node tools/monkey.mjs <seconds> <seed> [w h] [query]   Checks after every act that the engine is in a sane state.
import { open } from './browser.mjs';
const [secs = 60, seed = 1, w = 1440, h = 900, query = '', hash = 'mixed-6'] = process.argv.slice(2); let r = +seed * 7919 + 1; const R = () => (r = (r * 48271) % 2147483647) / 2147483647, W = +w, H = +h, touch = W < 600;
const { p, errors, close } = await open({ url: `/site/index.html${query}#${hash}`, w: W, h: H, touch, wait: 4000 }); const log = {}, visited = new Set(); let slow = 0, black = 0;
const f = await p.evaluate(() => { const e = sand.engine; return [e.frame.cx / e.dpr, e.frame.cy / e.dpr, e.frame.size / e.dpr]; }), at = () => [f[0] + (R() - .5) * f[2] * .95, f[1] + (R() - .5) * f[2] * .92];
const tap = async (x, y) => touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y); const t0 = Date.now(); let last = '';
const acts = { async tap() { await tap(...at()); }, async tap2() { const [x, y] = at(); await tap(x, y); await tap(x, y); },
  async hint() { await p.evaluate(() => { const e = sand.engine; if (e.settled && !e.lock && !e.cam.place.core.over) { const a = e.askHint(); if (a) { e.play(a); } } }); },
  async drag() { if (touch) return; const [x, y] = at(), a = R() * 7, d = 40 + R() * 160; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + Math.cos(a) * d / 2, y + Math.sin(a) * d / 2, { steps: 3 }); await p.mouse.move(x + Math.cos(a) * d, y + Math.sin(a) * d, { steps: 3 }); await p.mouse.up(); },
  async wheel() { if (touch) return; await p.mouse.move(...at()); const s = R() < .55 ? -1 : 1; for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, s * (60 + R() * 120)); await p.waitForTimeout(30); } },
  async hold() { if (touch) return; await p.mouse.move(...at()); await p.mouse.down(); await p.waitForTimeout(500 + R() * 1800); await p.mouse.up(); },
  async climb() { await p.click('#climb', { timeout: 500 }).catch(() => {}); }, async fall() { await p.click('#fall', { timeout: 500 }).catch(() => {}); await p.waitForTimeout(150); await tap(...at()); },
  async deal() { await p.click('#deal', { timeout: 500 }).catch(() => {}); }, async key() { const k = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space', 'Escape', 'e', 'h', 'z'][Math.floor(R() * 10)]; await p.keyboard.press(k); } };
const bag = ['tap', 'tap', 'tap', 'tap2', 'hint', 'hint', 'hint', 'hint', 'drag', 'wheel', 'wheel', 'hold', 'climb', 'fall', 'fall', 'deal', 'key', 'key', 'key'];
while (Date.now() - t0 < secs * 1000) {
  const n = bag[Math.floor(R() * bag.length)], e0 = errors.length; await acts[n](); log[n] = (log[n] || 0) + 1; await p.waitForTimeout(R() < .3 ? 1500 : 200);
  const s = await p.evaluate(() => { const e = sand.engine, c = e.cam; return { at: c.place.core.addr + ' ' + c.place.core.type, t: c.t, lock: !!e.lock, slot: c.slot, hash: location.hash, nan: !isFinite(c.t) }; }); visited.add(s.at); if (errors.length > e0) console.log('ERR after', n, JSON.stringify(s), errors.slice(e0).map(x => x.slice(0, 400)).join(' | ')); if (s.nan) console.log('NaN', n, s); last = s;
}
await p.waitForTimeout(16000); const end = await p.evaluate(() => { const e = sand.engine; return { settled: e.settled, lock: !!e.lock, slot: e.cam.slot, t: e.cam.t, choosing: !!e.choosing, cores: sand.world.cores.size, heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6), geos: e.r3?.info.memory.geometries, tex: e.r3?.info.memory.textures, store: localStorage.getItem('board-of-sand-1')?.length, tier: e.lens?.ladder?.[e.lens.step]?.join(' ') }; });
await p.screenshot({ path: `shots/monkey-${seed}-${W}.png` }); console.log('visited', visited.size, JSON.stringify(log), 'end', JSON.stringify(end), 'last', JSON.stringify(last), errors.length + ' errors'); await close();
