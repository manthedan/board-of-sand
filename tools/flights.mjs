// What a flight of the camera costs, one version of the site against another, in turns (A B B A) on the same machine.
// node tools/flights.mjs [phone|desktop] [site path, or two of them with a comma] [cpu slowdown] [rounds]
//   new: boards nobody has seen yet (three climbs, one fall). seen: the same boards again (three falls, three climbs).
//   frame: script time of one frame, ms. all: everything the page's main thread did in a flight, ms, by the browser's own count. gap: time between frames, ms.
//   control: the chess player thinks about the same positions; nobody works on that code, so if it moves the machine did.
import { open } from './browser.mjs';
const [what = 'phone', sites = '/site/index.html', slow = 4, rounds = 3] = process.argv.slice(2), list = sites.split(','), ph = what === 'phone', all = list.map(() => ({}));
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; }, med = a => q(a, .5);
async function run(url, R) {
  const { p, errors, close } = await open({ url: url + '#mixed-6-c0', w: ph ? 390 : 1440, h: ph ? 844 : 900, dpr: ph ? 2 : 1, touch: ph, wait: 4500 }), c = await p.context().newCDPSession(p);
  await c.send('Performance.enable', { timeDomain: 'threadTicks' }); await c.send('Emulation.setCPUThrottlingRate', { rate: +slow });
  const busy = async () => { const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return m.TaskDuration * 1000; };
  await p.evaluate(() => { const e = sand.engine, f = e.step; window.F = null; e.step = function (t) { const a = performance.now(); f.call(this, t); if (F) { F.cpu.push(performance.now() - a); F.at.push(a); } }; });
  const control = () => p.evaluate(async () => { const { default: g } = await import(new URL('js/games/chess.js', document.baseURI).href), { Rng } = await import(new URL('js/lib.js', document.baseURI).href), r = new Rng(7), s = g.init(r, { hard: 1 }), t = performance.now(); for (let i = 0; i < 12; i++) g.auto(s, new Rng(i)); return performance.now() - t; });
  const go = async (kind, f, a) => {
    const b0 = await busy(), r = await p.evaluate(async ([f, a]) => { const e = sand.engine; window.F = { cpu: [], at: [] }; const t0 = performance.now(); if (f === 'dive') e.dive([...e.layout(e.cam.place.core, e.cam.place.core.v.tint).values()].filter(x => !x.k.hide)[3].k.id); else e[f](a); await new Promise(r => { const g = () => (e.settled ? r() : requestAnimationFrame(g)); requestAnimationFrame(g); }); const o = F, ms = performance.now() - t0; window.F = null; return { ...o, ms }; }, [f, a]), b1 = await busy();
    const o = R[kind] ||= { cpu: [], gap: [], all: [], sum: [], n: [], ms: [] }; o.cpu.push(...r.cpu); r.at.slice(1).forEach((t, i) => o.gap.push(t - r.at[i])); o.sum.push(r.cpu.reduce((x, y) => x + y, 0)); o.all.push(b1 - b0); o.n.push(r.cpu.length); o.ms.push(r.ms); await p.waitForTimeout(1100);
  };
  (R.control ||= []).push(await control());
  for (let i = 0; i < 3; i++) await go('new', 'climb'); const top = await p.evaluate(() => sand.engine.cam.place.core.addr); await go('new', 'dive'); await p.evaluate(a => sand.engine.climb(), 0); await p.waitForTimeout(2500);
  for (let i = 1; i < 4; i++) await go('seen', 'travel', String(top - i)); for (let i = 0; i < 3; i++) await go('seen', 'climb');
  R.control.push(await control()); R.tier = await p.evaluate(() => sand.engine.lens.ladder[sand.engine.lens.step].join(' ')); R.errors = (R.errors || 0) + errors.length; if (errors.length) console.log(errors[0].slice(0, 300)); await close();
}
for (let r = 0; r < rounds; r++) for (const i of r % 2 ? [...list.keys()].reverse() : [...list.keys()]) await run(list[i], all[i]);
const row = (n, v) => console.log(n.padEnd(34) + v.map(x => String(typeof x === 'number' ? x.toFixed(1) : x).padStart(12)).join('') + (v.length === 2 && typeof v[0] === 'number' ? `   ${(v[0] / v[1]).toFixed(1)}x` : '')); console.log(`${what}, ${slow}x slower, ${rounds} rounds`); row('', list.map(s => s.split('/').slice(1, -1).join('/') || '/'));
for (const k of ['new', 'seen']) for (const [m, f] of [['frame p50', o => med(o.cpu)], ['frame p95', o => q(o.cpu, .95)], ['frame max', o => q(o.cpu, 1)], ['main thread per flight p50', o => med(o.all)], ['frames per flight', o => med(o.n)], ['main thread per frame', o => o.all.reduce((a, b) => a + b, 0) / o.n.reduce((a, b) => a + b, 0)], ['gap p50', o => med(o.gap)], ['gap p95', o => q(o.gap, .95)]]) row(`${k}: ${m}`, all.map(o => f(o[k])));
row('control: chess', all.map(o => med(o.control))); row('tier', all.map(o => o.tier)); row('errors', all.map(o => String(o.errors)));
