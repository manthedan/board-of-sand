// node tools/audio-render.mjs [name ...]: renders the sounds offline, measures them, writes shots/audio-*.wav and spectrograms
import { open } from './browser.mjs'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const SR = 48000, want = process.argv.slice(2);
// each: [name, seconds, [[time, method, ...args], ...]] ; 'hand' = a run of moving() calls: [t0, 'hand', seconds, v(t) source]
const J = [];
for (const [n, s, l] of [['place', 4, 0], ['reply', 4, 0], ['slide', 1.6, 0], ['turn', 1.6, 0], ['clear', 4, 0], ['tick', 1, 0], ['no', 1.6, 0], ['dice', 1.8, 0], ['drop', 1.8, 0], ['win', 5, 0], ['lose', 4, 0], ['boon', 6, 1], ['sand', 3, 0]])
  J.push([n, s, [[.05, 'play', n, l, n === 'boon' ? { k: 1 } : undefined]]]);
J.push(['fuse', 5, [[.05, 'play', 'fuse', 0, { k: 4 }]]], ['fuse-deep', 6, [[.05, 'play', 'fuse', 6, { k: 9 }]]], ['risen', 5, [[.05, 'play', 'lose', 1], [2.6, 'play', 'risen', 1]]], ['feast', 8, [[.05, 'play', 'feast', 3, { k: 4 }]]], ['open', 4, [[.05, 'play', 'open', 1]]], ['glass', 3, [0, .2, .4, .9, 1.4].map((t, k) => [.05 + t, 'play', 'glass', 0, { k }])]);
J.push(['out', 5, [[.05, 'play', 'lose', 1], [.05, 'play', 'out', 1, { k: 2 }]]], ['out-last', 5, [[.05, 'play', 'lose', 1], [.05, 'play', 'out', 1, { k: 0 }]]], ['gift', 5, [[.05, 'play', 'gift', 1]]], ['dark', 7, [[.05, 'play', 'dark', 2]]], ['tablet', 7, [[.05, 'play', 'tablet', 5]]]);
J.push(['aleph', 14, [...[0, 1.2, 2.7, 4.2, 5.7, 7.2, 8.7].map((t, k) => [.05 + t, 'play', 'aleph', 6, { k }]), [12, 'play', 'place', 6]]]);
J.push(['win-k6', 5, [[.05, 'play', 'win', 6, { k: 6 }]]]);
J.push(['place-700', 5, [[.05, 'play', 'place', 700]]], ['place-minus700', 5, [[.05, 'play', 'place', -700]]]);
J.push(['levels', 12, Array.from({ length: 15 }, (_, i) => [.05 + i * .7, 'play', 'place', i])]);
J.push(['game', 12, Array.from({ length: 16 }, (_, i) => [.05 + i * .62, 'play', i % 2 ? 'reply' : 'place', 6])]);
{ // the engine's own timing
  const ev = []; let t = .05;
  for (let k = 0; k < 10; k++) {
    ev.push([t, 'play', 'win', k, { k }]); t += (k ? Math.max(260, 700 - 70 * k) : 950) / 1000;
    const ms = Math.max(560, 1250 - 110 * k); ev.push([t, 'travel', -1, ms]); t += ms / 1000 + .01;
    ev.push([t, 'play', 'boon', k + 1, { k: k + 1 }]); t += Math.max(200, 520 - 50 * (k + 1)) / 1000;
  }
  J.push(['cascade', t + 4, ev]);
}
J.push(['travel-in', 2, [[.05, 'travel', 1, 716]]], ['travel-out', 2, [[.05, 'travel', -1, 716]]]);
J.push(['hand-in-out', 14, [[.05, 'hand', 6, 't=>.004*Math.sin(Math.PI*Math.min(1,t/.8)/2)*Math.min(1,(6-t)/.8)'], [6.6, 'hand', 6, 't=>-.004*Math.sin(Math.PI*Math.min(1,t/.8)/2)*Math.min(1,(6-t)/.8)']]]);
J.push(['hand-fast', 5, [[.05, 'hand', 1.2, 't=>.02*Math.exp(-((t%.4)/.085))'], [2, 'hand', 1.2, 't=>-.02*Math.exp(-((t%.4)/.085))']]]);
J.push(['hand-stops', 2.5, [[.05, 'hand', 1, 't=>.006']]]);
J.push(['hold', 3, [[.05, 'travel', 1, 900], [.06, 'hand', .9, 't=>.0035*t']]]);
J.push(['hush', 3, [[.05, 'play', 'win', 2, { k: 3 }], [.1, 'travel', -1, 1500], [.8, 'off'], [1.6, 'on'], [1.65, 'play', 'place', 2]]]);
J.push(['everything', 5, Array.from({ length: 60 }, (_, i) => [.05 + i * .04, 'play', ['place', 'reply', 'win', 'boon', 'clear', 'dice', 'drop', 'slide', 'sand', 'lose'][i % 10], i, { k: 7 }])]);

const top = n => /travel|hand|cascade|levels|hold|boon|win/.test(n) ? 2400 : /tick|dice|sand|slide|turn/.test(n) ? 10000 : 4000;
const { p, errors, close } = await open({ url: '/site/js/lib.js' });
const rows = [];
try {
  for (const [name, secs, ev] of J.filter(j => !want.length || want.includes(j[0]))) {
    const { b64, cost } = await p.evaluate(async ({ secs, ev, SR }) => {
      const { Sound } = await import('/site/js/audio.js');
      const c = new OfflineAudioContext(2, secs * SR, SR), s = new Sound(c), at = new Map(); window.last = s;
      const q = t => Math.round(t * SR / 128) * 128 / SR, put = (t, f) => { t = q(t); at.has(t) ? at.get(t).push(f) : at.set(t, [f]); };
      let cost = 0;
      for (const [t, m, ...a] of ev) {
        if (m === 'hand') { const f = (0, eval)(a[1]); for (let i = 0; i < a[0] * 60; i++) put(t + i / 60, () => s.moving(f(i / 60))); }
        else put(t, () => { const t0 = performance.now(); if (m === 'off') { s.on = false; s.hush(); } else if (m === 'on') s.on = true; else s[m](...a); cost = Math.max(cost, performance.now() - t0); });
      }
      for (const [t, fs] of at) c.suspend(t).then(() => { fs.forEach(f => f()); c.resume(); });
      const b = await c.startRendering(), x = new Float32Array(b.length * 2);
      for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) x[i * 2 + k] = d[i]; }
      const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([x.buffer])); });
      return { b64: url.slice(url.indexOf(',') + 1), cost };
    }, { secs, ev, SR });
    const raw = Buffer.from(b64, 'base64'), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + raw.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(raw.length, 40);
    fs.writeFileSync(`shots/audio-${name}.wav`, Buffer.concat([h, raw]));
    // showspectrumpic puts the log axis wrong when start/stop are set, so: resample low and draw linearly
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `shots/audio-${name}.wav`, '-lavfi', `aformat=channel_layouts=mono,aresample=${top(name) * 2},showspectrumpic=s=900x512:scale=log:fscale=lin:drange=75:gain=2:win_func=hann:color=magma`, '-frames:v', '1', `shots/audio-${name}.png`]);
    const m400 = Math.round(10 * Math.max(...[...execFileSync('ffmpeg', ['-v', 'verbose', '-i', `shots/audio-${name}.wav`, '-filter_complex', 'ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().matchAll(/M=(-?[\d.]+)/g)].map(m => +m[1]))) / 10;
    rows.push({ name, lufsMax: m400, ...measure(x), callMs: +cost.toFixed(1) });
  }
} finally { await close(); }
console.table(Object.fromEntries(rows.map(({ name, ...r }) => [name, r])));
console.log(errors.join('\n') || 'no page errors');

function measure(x) {
  const n = x.length / 2, m = new Float32Array(n); let bad = 0, peak = 0, dcL = 0, jump = 0, jumpAt = 0;
  for (let i = 0; i < n; i++) {
    const l = x[2 * i], r = x[2 * i + 1]; if (!Number.isFinite(l + r)) bad++;
    peak = Math.max(peak, Math.abs(l), Math.abs(r)); dcL += l + r; m[i] = (l + r) / 2;
    if (i) { const j = Math.max(Math.abs(l - x[2 * i - 2]), Math.abs(r - x[2 * i - 1])); if (j > jump) { jump = j; jumpAt = i / SR; } }
  }
  const W = 480, env = []; for (let i = 0; i + W <= n; i += W) { let e = 0; for (let j = 0; j < W; j++) e += m[i + j] ** 2; env.push(Math.sqrt(e / W)); }
  const top = Math.max(...env), on = env.findIndex(e => e > top / 1000); let off = env.length - 1; while (off > on && env[off] < top / 316) off--;     // -50 dB
  let e = 0; for (let i = on * W; i < (off + 1) * W; i++) e += m[i] ** 2;
  // centroid over the loudest second, by a plain FFT
  const F = 32768, s0 = Math.max(0, Math.min(n - F, on * W)), re = new Float64Array(F), im = new Float64Array(F);
  for (let i = 0; i < F && s0 + i < n; i++) re[i] = m[s0 + i] * (.5 - .5 * Math.cos(Math.PI * Math.min(1, i / 200))) * (.5 + .5 * Math.cos(Math.PI * i / F));
  fft(re, im); let a = 0, b = 0; for (let k = 1; k < F / 2; k++) { const q = re[k] ** 2 + im[k] ** 2; a += q * k * SR / F; b += q; }
  const dB = v => +(20 * Math.log10(v || 1e-9)).toFixed(1);
  return { peak: dB(peak), rms: dB(Math.sqrt(e / ((off + 1 - on) * W))), secs: +((off + 1 - on) * W / SR).toFixed(2), centroid: Math.round(a / b), dc: dB(Math.abs(dcL / n / 2)), jump: +jump.toFixed(4), jumpPerPeak: +(jump / peak).toFixed(2), jumpAt: +jumpAt.toFixed(3), endDb: dB(env.at(-1)), bad };
}
function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const w = -2 * Math.PI / L; for (let i = 0; i < n; i += L) for (let k = 0; k < L / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + L / 2, r = re[b] * c - im[b] * s, q = re[b] * s + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q; } }
}
