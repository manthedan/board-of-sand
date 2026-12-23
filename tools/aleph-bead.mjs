// Where are the beads? node tools/aleph-bead.mjs addr/slot ... : what the Aleph means to draw over each cell, and a close crop of it.
import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: '/site/index.html#mixed-6', w: 1000, h: 800 });
try {
  await p.waitForFunction(() => window.sand?.engine?.aleph?.boards.ready > 5, null, { timeout: 60000 });
  for (const a of process.argv.slice(2)) {
    const [addr, slot] = a.split('/'); await p.evaluate(x => sand.engine.goTo(x), addr); await p.waitForTimeout(2600);
    const r = await p.evaluate(slot => { const e = sand.engine, A = e.aleph, core = e.cam.place.core, L = A.list.map(o => [o.core.addr, o.slot, +o.a.toFixed(3), Math.round(o.px), +o.r.toFixed(4)]), V = o => { const v = o.clone().project(e.eye); return [Math.round((v.x + 1) / 2 * innerWidth), Math.round((1 - v.y) / 2 * innerHeight), +v.z.toFixed(4)]; }; const o = A.list.find(q => q.slot === slot && q.core === core);
      return { t: A.t, own: L.filter(x => x[0] === core.addr), n: L.length, orbs: A.orbs.map(m => [m.visible, +m.material.uniforms.uA.value.toFixed(3), +m.scale.x.toFixed(4), V(m.position)]), at: o && V(o.at) }; }, slot);
    console.log(a, JSON.stringify(r)); const [x, y] = r.at || [500, 400]; await p.screenshot({ path: `shots/aleph-bead-${addr}.png`, clip: { x: Math.max(0, Math.min(800, x - 100)), y: Math.max(0, Math.min(600, y - 100)), width: 200, height: 200 } });
  }
} catch (e) { console.log(String(e).slice(0, 400)); }
console.log([...new Set(errors)].slice(0, 5).join('\n') || 'no errors'); await close();
