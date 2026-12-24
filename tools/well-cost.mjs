// What the well costs: falls, climbs, wins, a resting board with burning lamps, and the last climb. One version of the site against another, in turns, like flights.mjs.
// node tools/well-cost.mjs [phone|desktop] [site path, or two of them with a comma] [cpu slowdown] [rounds]
//   script: the engine's own work in one frame, ms. gap: time between two frames, ms. busy: everything the page's main thread did, ms per second (threadTicks).
//   Every round goes the same way: into the well, down a shaft with a win and a gift on each floor, up again; then the eighteenth tablet comes home.
import { open } from './browser.mjs';
const [what = 'phone', sites = '/site/index.html', slow = 4, rounds = 3] = process.argv.slice(2), list = sites.split(','), ph = what === 'phone', all = list.map(() => ({}));
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
async function run(url, R) {
  const { p, errors, close } = await open({ url: url + '#mixed-6-c0', w: ph ? 390 : 1440, h: ph ? 844 : 900, dpr: ph ? 2 : 1, touch: ph, wait: 4500 }), c = await p.context().newCDPSession(p);
  await c.send('Performance.enable', { timeDomain: 'threadTicks' }); await c.send('Emulation.setCPUThrottlingRate', { rate: +slow });
  const busy = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])).TaskDuration * 1000;
  await p.evaluate(() => {
    const e = sand.engine, f = e.step, b = e.board; window.F = null; let laid = false; e.board = function (...a) { laid = true; return b.apply(this, a); };
    e.step = function (t) { const a = performance.now(); laid = false; f.call(this, t); if (F) { F.cpu.push(performance.now() - a); F.at.push(a); F.laid += laid; } };
    window.nap = ms => new Promise(r => setTimeout(r, ms)); window.calm = async () => { let n = 0; const t0 = performance.now(); while (n < 6 && performance.now() - t0 < 60000) { await nap(50); n = e.settled && !e.lock && !e.waits.length ? n + 1 : 0; } };
    window.win = () => { const c = e.cam.place.core, g = c.game; c.game = Object.create(g, { status: { value: () => 'won' } }); e.changed(c); c.game = g; };
  });
  const go = async (kind, f, a) => {
    const b0 = await busy(), r = await p.evaluate(async ([f, a]) => {
      const e = sand.engine, W = sand.world.well; window.F = { cpu: [], at: [], laid: 0 }; const t0 = performance.now(); let t;
      if (f === 'travel') e.travel(a === 'well' ? W.addr : a); else if (f === 'dive') e.dive(a || W.offers(e.cam.place.core)[0][0]); else if (f === 'climb') e.climb(); else if (f === 'win') win(); else if (f === 'end') { win(); while (document.getElementById('title').hidden) await nap(100); }
      if (f === 'rest') await nap(3000); else if (f !== 'end') { await nap(80); await new Promise(r => { const g = () => (e.settled && !e.lock && !e.waits.length ? r() : requestAnimationFrame(g)); requestAnimationFrame(g); }); }
      const o = F; o.ms = performance.now() - t0; window.F = null; return o;
    }, [f, a]), b1 = await busy();
    const o = R[kind] ||= { cpu: [], gap: [], busy: [], laid: [] }; o.cpu.push(...r.cpu); r.at.slice(1).forEach((t, i) => o.gap.push(t - r.at[i])); o.busy.push((b1 - b0) / r.ms * 1000); o.laid.push(r.laid / r.cpu.length); await p.waitForTimeout(900);
  };
  await go('rest outside', 'rest'); await go('to the well', 'travel', 'well'); await go('rest at the well', 'rest');
  await go('down', 'dive', 'reversi'); await go('rest, three lamps', 'rest');
  for (let i = 0; i < 2; i++) { await go('win, gifts laid out', 'win'); await go('rest, gifts', 'rest'); await go('down', 'dive'); }
  for (let i = 0; i < 3; i++) await go('up', 'climb');
  await p.evaluate(async () => { const E = sand.engine, W = sand.world.well; W.hub.game.cells.forEach((c, i) => { if (c.game !== 'deep' && c.id !== 'chess') W.hub.s.tablets[c.id] = { lamps: 1, floors: 6, at: i }; }); W.fresh(); W.note(); await nap(300); E.dive('chess'); await calm(); const r = W.begin('chess'); r.tablet = true; W.note(r); await nap(1500); });
  await go('the end', 'end');
  if (errors.length) console.log(errors[0].slice(0, 300)); R.errors = (R.errors || 0) + errors.length; await close();
}
for (let r = 0; r < rounds; r++) for (const i of r % 2 ? [...list.keys()].reverse() : [...list.keys()]) await run(list[i], all[i]);
const row = (n, v) => console.log(n.padEnd(36) + v.map(x => String(typeof x === 'number' ? x.toFixed(1) : x).padStart(12)).join('') + (v.length === 2 && typeof v[0] === 'number' ? `   ${(v[0] / v[1]).toFixed(1)}x` : ''));
console.log(`${what}, ${slow}x slower, ${rounds} rounds`); row('', list.map(s => s.split('/').slice(1, -1).join('/') || '/'));
for (const k of Object.keys(all[0]).filter(k => k !== 'errors')) for (const [m, f] of [['script p50', o => q(o.cpu, .5)], ['script p95', o => q(o.cpu, .95)], ['script max', o => q(o.cpu, 1)], ['gap p95', o => q(o.gap, .95)], ['gap max', o => q(o.gap, 1)], ['busy ms per s', o => q(o.busy, .5)], ['frames laid, %', o => 100 * q(o.laid, .5)]]) row(`${k}: ${m}`, all.map(o => f(o[k])));
row('errors', all.map(o => String(o.errors)));
