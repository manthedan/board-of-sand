// The Aleph under glass. node tools/aleph.mjs <prefix> [key=value ...]
//   hash=mixed-6  w=1440 h=900 dpr=1  cook=9000 (ms of waiting while portraits are made)
//   at=0,1.5,4,...  seconds into the dive to photograph (deterministic clock), -1.5: before its end   out=1: climb out instead
//   mem='{"aleph":{"n":1}}' (saved memory)  reduced=1  js='...' run before the dive  slot=c2  scrub=.1,.5,.9: hold the rail there instead
import { open } from './browser.mjs';
const [pre, ...kv] = process.argv.slice(2), o = Object.fromEntries(kv.map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
const w = +(o.w || 1440), h = +(o.h || 900), init = o.mem ? `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(o.mem)})` : undefined;
const { p, errors, close } = await open({ url: '/site/index.html' + (o.low ? '?low' : '') + '#' + (o.hash || 'mixed-6'), w, h, dpr: +(o.dpr || 1), touch: w < 600, wait: 50, init: (o.reduced ? `{ const f = matchMedia; matchMedia = q => /reduced-motion/.test(q) ? { matches: true, addEventListener() {} } : f(q); }` : '') + (init || '') });
try {
  await p.waitForFunction(() => window.sand?.engine?.aleph, null, { timeout: 15000 }); if (o.cook) await p.waitForTimeout(+o.cook); else await p.waitForFunction(() => sand.engine.aleph.boards.ready > 18 && !sand.engine.aleph.boards.job && !sand.engine.aleph.boards.next(), null, { timeout: 45000 }).catch(() => console.log('portraits late'));
  console.log(await p.evaluate(() => JSON.stringify({ ready: sand.engine.aleph.boards.ready, kept: sand.engine.aleph.boards.kept.length, at: sand.engine.cam.place.core.addr })));
  if (o.js) console.log(await p.evaluate(o.js));
  const slot = o.slot || await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core; return [...e.layout(c, c.v.tint).keys()].find(i => sand.world.loopAt(c, i)); });
  await p.evaluate(() => { const e = sand.engine; e.real = e.step; window.__h = e.now; e.step = () => {}; window.__to = async s => { while (window.__h < s) { window.__h = Math.min(s, window.__h + 40); e.dirty = true; e.real(window.__h); await new Promise(r => setTimeout(r, 4)); } }; });      // it breathes in between, so that work done elsewhere can come back
  const info = () => p.evaluate(() => { const e = sand.engine; return JSON.stringify({ t: +(e.cam.t || 0).toFixed(3), slot: e.cam.slot, addr: e.cam.place.core.addr, say: document.getElementById('say').textContent, words: [...document.querySelectorAll('#aleph p')].filter(x => x.style.visibility === 'visible').map(x => x.textContent), stats: e.pool.stats }); });
  if (o.scrub) for (const [i, t] of o.scrub.split(',').entries()) { await p.evaluate(([slot, t]) => { const e = sand.engine; e.cam = { place: e.cam.place, slot, t, goal: t, held: true, pinch: false, last: 1e15, dir: 1 }; return __to(__h + 40); }, [slot, +t]); await p.screenshot({ path: `shots/${pre}${String(i).padStart(2, '0')}.png` }); console.log(await info()); }
  else {
    const t0 = await p.evaluate(([slot, out]) => { const e = sand.engine; if (out) { e.goTo('6'); } const f = out ? e.climb(1) : e.dive(slot); window.__t0 = __h; return e.flight?.dur; }, [slot, o.out]); console.log('flight ms', t0);
    for (const [i, s] of (o.at || '0,1,1.7,2.1,3,5,7,9,11,13,14,16').split(',').entries()) { await p.evaluate(s => __to(__t0 + s * 1000), +s < 0 ? +s + t0 / 1000 : +s); await p.waitForTimeout(60); await p.screenshot({ path: `shots/${pre}${String(i).padStart(2, '0')}.png` }); console.log(s, await info()); }
  }
} catch (e) { console.log(String(e).slice(0, 600)); }
console.log([...new Set(errors)].slice(0, 8).join('\n') || 'no errors'); await close();
