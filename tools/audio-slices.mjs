// node tools/audio-slices.mjs [throttle]: how long each slice of rendering holds the main thread, in the order the page does them
import { open } from './browser.mjs';
const { p, close } = await open({ url: '/site/js/lib.js' });
try {
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.argv[2] || 1 });
  const r = await p.evaluate(async () => {
    const { Sound } = await import('/site/js/audio.js'); const c = new OfflineAudioContext(2, 48000, 48000), s = new Sound(c), out = {};
    for (const k of ['tap', 'lyre0a', 'lyre1a', 'lyre2a', 'lyre3a', 'air', 'waver', 'knock', 'gong', 'deep0', 'deep1', 'slide', 'turn', 'bone', 'seed', 'dull', 'lyre0b', 'sand']) {
      const ts = []; for (let done = false; !done;) { const t = performance.now(); done = s._work(k); ts.push(performance.now() - t); await new Promise(r => setTimeout(r, 0)); }
      out[k] = { slices: ts.length, worst: +Math.max(...ts).toFixed(1), total: +ts.reduce((a, b) => a + b, 0).toFixed(1), last: +ts.at(-1).toFixed(1) };
    }
    return out;
  });
  console.table(r);
} finally { await close(); }
