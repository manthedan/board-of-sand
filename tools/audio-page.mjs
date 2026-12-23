// node tools/audio-page.mjs: the sound inside the real page: errors, node counts, time on the main thread
import { open } from './browser.mjs';
const { p, errors, close } = await open({ init: () => {
  window.made = 0; window.ctxs = [];
  for (const k of Object.getOwnPropertyNames(BaseAudioContext.prototype)) if (/^create(?!Buffer$|PeriodicWave)/.test(k)) { const f = BaseAudioContext.prototype[k]; BaseAudioContext.prototype[k] = function (...a) { window.made++; return f.apply(this, a); }; }
  const A = AudioContext; window.AudioContext = class extends A { constructor(o) { super(o); window.ctxs.push(this); } };
  window.long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
  const ric = window.requestIdleCallback; window.slices = [];
  window.requestIdleCallback = (f, o) => ric(d => { const t = performance.now(); f(d); window.slices.push(performance.now() - t); }, o);
} });
const warn = []; p.on('console', m => { if (m.type() === 'warning') warn.push(m.text()); });
try {
  // before any gesture nothing may happen
  await p.evaluate(() => { const h = sand.engine.hooks; h.sound('win', 3, { k: 1 }); h.travel(1, 700); h.moving(.004); });
  console.log('before a gesture:', await p.evaluate(() => ({ contexts: ctxs.length, made })));
  await p.waitForTimeout(2500); console.log('long tasks without sound, 2.5 s:', await p.evaluate(() => long.splice(0)));
  await p.mouse.click(720, 450); await p.waitForTimeout(2500);
  console.log('after a click:', await p.evaluate(() => ({ contexts: ctxs.length, state: ctxs[0]?.state, rate: ctxs[0]?.sampleRate, made, long, slices: slices.length, slowest: +Math.max(...slices).toFixed(1), total: +slices.reduce((a, b) => a + b, 0).toFixed(0) })));
  console.log('ten seconds of moving():', await p.evaluate(async () => {
    const h = sand.engine.hooks; h.moving(.004); const before = made; let n = 0, ms = 0, worst = 0; const t0 = performance.now();
    await new Promise(ok => { const f = t => { const a = performance.now(); if (a - t0 > 10000) return ok(); h.moving(.012 * Math.sin((a - t0) / 700)); const d = performance.now() - a; ms += d; worst = Math.max(worst, d); n++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return { calls: n, nodesMade: made - before, avgMs: +(ms / n).toFixed(3), worst: +worst.toFixed(2) };
  }));
  console.log('every sound, 40 times over:', await p.evaluate(async () => {
    const h = sand.engine.hooks, before = made, out = {}; const t0 = performance.now(); let n = 0, worst = 0;
    for (let i = 0; i < 40; i++) for (const s of ['place', 'reply', 'slide', 'turn', 'clear', 'tick', 'no', 'dice', 'drop', 'win', 'lose', 'boon', 'sand', 'nonsense']) {
      const a = performance.now(); h.sound(s, i * 97 - 700, { k: i % 9 }); worst = Math.max(worst, performance.now() - a); n++;
      if (n % 5 === 0) await new Promise(r => setTimeout(r, 25));
    }
    for (const [d, ms] of [[1, 700], [-1, 5200], [1, 1], [-1, 0], [1, NaN], [-1, 560]]) { const a = performance.now(); h.travel(d, ms); out['travel ' + ms] = +(performance.now() - a).toFixed(2); await new Promise(r => setTimeout(r, 90)); }
    h.sound('place', NaN); h.sound('place'); h.sound('win', 2 ** 60, {}); h.moving(NaN); h.moving(Infinity);
    return { plays: n, secs: +((performance.now() - t0) / 1000).toFixed(1), worstPlayMs: +worst.toFixed(1), nodesMade: made - before, ...out };
  }));
  await p.waitForTimeout(300);
  console.log('sound button off and on:', await p.evaluate(async () => {
    const b = document.getElementById('sound'), an = ctxs[0].createAnalyser(); b.click(); const m = made; const h = sand.engine.hooks; h.sound('win', 0); h.travel(1, 700); h.moving(.01);
    const off = made - m; b.click(); h.sound('place', 0); return { nodesMadeWhileOff: off, afterOn: made - m };
  }));
  console.log('voices:', await p.evaluate(async () => {
    const { Sound } = await import('/site/js/audio.js'), s = new Sound(new AudioContext()), names = ['place', 'reply', 'win', 'boon', 'clear', 'dice', 'lose', 'sand']; let most = 0;
    for (let i = 0; i < 160; i++) { s.play(names[i % 8], i, { k: i % 10 }); most = Math.max(most, s._voices.length); await new Promise(r => setTimeout(r, 25)); }
    await new Promise(r => setTimeout(r, 6000)); return { most, sixSecondsLater: s._voices.length };
  }));
  if (process.argv.includes('idle')) {
    await p.waitForTimeout(52000); console.log('after 52 s of silence:', await p.evaluate(async () => {
      const c = ctxs[0], was = c.state, h = sand.engine.hooks; h.sound('place', 2); h.moving(.004); await new Promise(r => setTimeout(r, 400)); const a = c.currentTime; await new Promise(r => setTimeout(r, 300));
      return { was, now: c.state, running: c.currentTime > a };
    }));
  }
} finally { console.log('errors:', errors.length ? errors.join('\n') : 'none', '| warnings:', [...new Set(warn)].join('\n') || 'none'); await close(); }
