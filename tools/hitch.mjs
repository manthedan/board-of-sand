// What is inside a hitch? Goes through the well like well-cost.mjs with the profiler on, finds every task longer than <limit> ms and says which functions it went through.
// node tools/hitch.mjs [phone|desktop] [site path] [cpu slowdown] [limit ms] [only: end]
import { open } from './browser.mjs';
const [what = 'phone', url = '/site/index.html', slow = 4, limit = 60, only = ''] = process.argv.slice(2), ph = what === 'phone';
const { p, errors, close } = await open({ url: url + '#mixed-6-c0', w: ph ? 390 : 1440, h: ph ? 844 : 900, dpr: ph ? 2 : 1, touch: ph, wait: 4500 }), c = await p.context().newCDPSession(p);
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Emulation.setCPUThrottlingRate', { rate: +slow });
await p.evaluate(() => { const e = sand.engine; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.calm = async () => { let n = 0; await nap(80); while (n < 5) { await nap(50); n = e.settled && !e.lock && !e.waits.length ? n + 1 : 0; } }; window.win = () => { const c = e.cam.place.core, g = c.game; c.game = Object.create(g, { status: { value: () => 'won' } }); e.changed(c); c.game = g; }; });
async function look(name, f, a) {
  await c.send('Profiler.start'); await p.evaluate(f, a); const { profile: P } = await c.send('Profiler.stop'); await p.waitForTimeout(700);
  const by = new Map(P.nodes.map(n => [n.id, n])), up = new Map(); for (const n of P.nodes) for (const k of n.children || []) up.set(k, n.id); const label = n => (n.callFrame.functionName || '(anon)') + ' ' + n.callFrame.url.split('/').pop() + ':' + (n.callFrame.lineNumber + 1);
  let t = P.startTime, run = null; const runs = [];      // a task: samples in a row with nothing idle between them that belong to one entry into the page's code
  P.samples.forEach((id, i) => { const dt = P.timeDeltas[i]; t += dt; const n = by.get(id), k = n.callFrame.functionName; let root = id; for (let a = id; up.get(a) !== undefined && by.get(up.get(a)).callFrame.functionName !== '(root)'; a = up.get(a)) root = up.get(a); if (k === '(idle)' || k === '(program)') { run = null; return; } if (k === '(garbage collector)' && run) { run.ms += dt / 1000; run.gc = (run.gc || 0) + dt / 1000; return; } if (!run || run.root !== root) runs.push(run = { root, ms: 0, at: (t - P.startTime) / 1000, incl: new Map(), self: new Map() }); run.ms += dt / 1000; const seen = new Set(); run.self.set(label(n), (run.self.get(label(n)) || 0) + dt / 1000); for (let a = id; a !== undefined; a = up.get(a)) { const l = label(by.get(a)); if (!seen.has(l)) { seen.add(l); run.incl.set(l, (run.incl.get(l) || 0) + dt / 1000); } } });
  for (const r of runs.filter(r => r.ms > +limit)) { console.log(`\n${name}: ${r.ms.toFixed(0)} ms at ${r.at.toFixed(0)}${r.gc ? `, ${r.gc.toFixed(0)} of it cleaning up` : ''}`); console.log('  through  ' + [...r.incl].filter(x => x[1] > r.ms * .12 && !/\(root\)/.test(x[0])).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); console.log('  itself   ' + [...r.self].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); }
}
if (!only) {
  await look('to the well', async () => { sand.engine.travel(sand.world.well.addr); await calm(); }); await look('down 1', async () => { sand.engine.dive('reversi'); await calm(); });
  for (let i = 0; i < 2; i++) { await look('win ' + (i + 1), async () => { win(); await calm(); }); await look('down ' + (i + 2), async () => { const e = sand.engine; e.dive(sand.world.well.offers(e.cam.place.core)[0][0]); await calm(); }); }
  for (let i = 0; i < 3; i++) await look('up ' + (i + 1), async () => { sand.engine.climb(); await calm(); });
}
await p.evaluate(async () => { const E = sand.engine, W = sand.world.well; E.travel(W.addr); await calm(); W.hub.game.cells.forEach((c, i) => { if (c.game !== 'deep' && c.id !== 'chess') W.hub.s.tablets[c.id] = { lamps: 1, floors: 6, at: i }; }); W.fresh(); W.note(); await nap(300); E.dive('chess'); await calm(); const r = W.begin('chess'); r.tablet = true; W.note(r); await nap(1500); });
await look('the end', async () => { win(); while (document.getElementById('title').hidden) await nap(100); await nap(1500); });
console.log(errors.length ? errors[0] : 'no errors'); await close(); process.exit(0);
