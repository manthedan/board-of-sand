// node tools/audio-cpu.mjs: processor time to render everything once, and proof that the module is harmless without WebAudio
import { Sound } from '../site/js/audio.js';
const s = new Sound(); s.unlock(); s.play('win', 1e9, { k: 3 }); s.travel(1, 700); s.moving(.01); s.moving(0); s.hush(); s.on = false; s.on = true; s.on = false; s.play('place'); console.log('no WebAudio: ok');
const t = new Sound(); const p = () => new Proxy({}, { get: (_, k) => (k === 'setTargetAtTime' ? () => {} : p()), set: () => true });
t.ctx = { sampleRate: 48000, currentTime: 0, createBuffer: () => ({ copyToChannel() {} }) }; t._hall = {}; t._room = { gain: { setTargetAtTime() {} } };
const keys = ['tap', ...[0, 1, 2, 3, 4, 5, 6].flatMap(d => [`lyre${d}a`, `lyre${d}b`, `deep${d}`]), 'hall', 'air', 'waver', 'knock', 'gong', 'slide', 'turn', 'bone', 'seed', 'dull', 'sand'];
const slices = []; const c0 = process.cpuUsage();
for (const k of keys) for (let done = false; !done;) { const a = process.cpuUsage(); done = t._work(k); const b = process.cpuUsage(a); slices.push([(b.user + b.system) / 1000, k]); }
const c = process.cpuUsage(c0); slices.sort((a, b) => b[0] - a[0]);
console.log(`all ${keys.length} buffers: ${((c.user + c.system) / 1000).toFixed(0)} ms of CPU in ${slices.length} slices; longest: ${slices.slice(0, 6).map(([ms, k]) => k + ' ' + ms.toFixed(1)).join(', ')} ms`);
