// node tools/audio-zoom.mjs: tone against breath in the zoom sound, and whether the phase comes home
import { open } from './browser.mjs';
const { p, close } = await open({ url: '/site/js/lib.js' });
try {
  console.log(await p.evaluate(async () => {
    const { Sound } = await import('/site/js/audio.js'), out = {};
    for (const v of [.0005, .002, .006, .02]) for (const mute of ['tone', 'breath']) {
      const c = new OfflineAudioContext(2, 4 * 48000, 48000), s = new Sound(c);
      s._wire(); if (mute === 'tone') s._zoom.b.forEach(() => 0);
      const real = s._zoom[mute]; s._zoom[mute] = { cancelScheduledValues() {}, setTargetAtTime() {} }; real.value = 0;
      for (let i = 1; i < 230; i++) c.suspend(Math.round(i / 60 * 375) / 375).then(() => { s.moving(v * (i < 115 ? 1 : -1)); c.resume(); });
      const x = (await c.startRendering()).getChannelData(0); let e = 0; for (let i = 24000; i < 170000; i++) e += x[i] ** 2;
      out[`${v} ${mute === 'tone' ? 'breath' : 'tone'}`] = +(10 * Math.log10(e / 146000)).toFixed(1); out[`${v} phase`] = +s._ph.toFixed(4);
    }
    return out;
  }));
} finally { await close(); }
