// node tools/audio-tune.mjs: how far each string is from its note, in cents, and what comes out of the first half second
import { Sound } from '../site/js/audio.js';
const S = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], SR = 48000;
const power = (x, f) => { let a = 0, b = 0; const n = 48000; for (let i = 0; i < n; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / n), p = 2 * Math.PI * f * i / SR; a += w * x[i + 2400] * Math.cos(p); b += w * x[i + 2400] * Math.sin(p); } return a * a + b * b; };
for (const kind of ['lyre', 'deep']) for (let d = 0; d < 7; d++) {
  const s = new Sound(); let x; s.ctx = { sampleRate: SR, createBuffer: () => ({ copyToChannel(c) { x = c; } }) }; s._get(kind + d + (kind === 'lyre' ? 'a' : ''));
  const row = [];
  for (const o of [-1, 0, 1, 2]) { const f = 146.83 * S[d] * 2 ** o; if (Math.abs(Math.log2(f / (kind === 'lyre' ? 300 : 190))) > 1.25) continue; let best = 0, at = 0; for (let c = -24; c <= 24; c++) { const p = power(x, f * 2 ** (c / 1200)); if (p > best) { best = p; at = c; } } row.push(`${f.toFixed(0)} Hz ${at >= 0 ? '+' : ''}${at}c`); }
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); console.log(kind + d, row.join('  '), ' peak', peak.toFixed(2));
}
