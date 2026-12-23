// Does the cell under the pointer match what is drawn there? node tools/pick.mjs [w h] [floor]
import { open } from './browser.mjs';
const [w = 1440, h = 900, floor = 6] = process.argv.slice(2); const ids = 'ur chess cube tetris 2048 mancala tictactoe lights snake fifteen mines nonogram reversi four pegs hanoi sokoban maze'.split(' ');
const { p, errors, close } = await open({ url: `/site/index.html#ur-${floor}`, w: +w, h: +h, touch: +w < 600, wait: 2500 });
for (const id of ids) {
  await p.evaluate(([id, f]) => { sand.enter(id, String(f)); }, [id, floor]); await p.waitForTimeout(1500);
  console.log(id.padEnd(10), await p.evaluate(() => {
    const e = sand.engine, core = e.cam.place.core, V = e.eye.position.constructor, out = { n: 0, ok: 0, bad: [], off: [], small: 1e9 };
    for (const s of e.layout(core, core.v.tint).values()) {
      if (s.k.hide) continue; out.n++; const m = e.cell3(core, s.k.id), pr = (x, y) => { const v = new V(x, y, 0).applyMatrix4(m).project(e.eye); return [(v.x + 1) / 2 * e.W, (1 - v.y) / 2 * e.H]; }, [x, y] = pr(0, 0), a = pr(-.5, 0), b = pr(.5, 0);
      out.small = Math.min(out.small, Math.hypot(a[0] - b[0], a[1] - b[1]) / e.dpr); const hit = e.slotAt(x, y); if (hit === s.k.id) out.ok++; else out.bad.push(s.k.id + '>' + hit); if (x < 0 || y < 0 || x > e.W || y > e.H) out.off.push(s.k.id);
    }
    out.small = Math.round(out.small); out.frame = Math.round(e.frame.size); return JSON.stringify(out);
  }));
}
console.log([...new Set(errors)].join('\n') || 'no errors'); await close();
