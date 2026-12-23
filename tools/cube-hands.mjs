// node tools/cube-hands.mjs <hash> <prefix>: hover, drag on each face, let go short and far, peek, tap, hint: real mouse, real time
import { open } from './browser.mjs';
const [hash, pre, w = 1440, h = 900] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html#${hash}`, wait: 3000, w: +w, h: +h });
const shot = async n => { await p.screenshot({ path: `shots/${pre}-${n}.png` }); };
const m = () => p.evaluate(() => sand.engine.cam.place.core.s.m), v = () => p.evaluate(() => { const c = sand.engine.cam.place.core, v = c.v; return JSON.stringify({ m: c.s.m, drag: v.drag && { d: v.drag.d, p: v.drag.p, ax: v.drag.ax, lay: v.drag.lay, a: +v.drag.a?.toFixed(2) }, orb: !!v.orb, tw: !!v.tw, grip: !!v.grip, over: c.over, hover: sand.engine.hover }); });
// the middle of every place on every side in sight, by asking the stage itself
const map = await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core, o = {}; for (let y = 4; y < e.H; y += 8) for (let x = 4; x < e.W; x += 8) { const id = e.slotAt(x, y); if (!id) continue; e.toBoard(x, y); const n = c.v.near3, k = n.d + ':' + n.p.join(','); const q = o[k] ||= { id, d: n.d, p: n.p, x: 0, y: 0, n: 0 }; q.x += x; q.y += y; q.n++; } for (const k in o) { o[k].x /= o[k].n; o[k].y /= o[k].n; } return o; });
console.log('places seen', Object.keys(map).length);
const face = d => Object.values(map).filter(q => q.d === d), mid = d => { const f = face(d); return f.find(q => q.p.filter(Boolean).length === 1); };
for (const d of [...new Set(Object.values(map).map(q => q.d))]) {
  const c = mid(d); await p.mouse.move(c.x, c.y); await p.waitForTimeout(350); await shot('hover' + d); console.log('side', d, 'hover', await v());
  // drag towards a neighbour on the same side: the sticker must stay under the finger
  for (const to of face(d).filter(q => q.p.reduce((s, k, i) => s + Math.abs(k - c.p[i]), 0) === 1)) {
    const before = await m(); await p.mouse.move(c.x, c.y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(c.x + (to.x - c.x) * i / 8, c.y + (to.y - c.y) * i / 8); await p.waitForTimeout(16); }
    await p.waitForTimeout(80);
    const err = await p.evaluate(([x, y, x0, y0]) => { const e = sand.engine, c = e.cam.place.core, D = c.v.drag; if (!D) return 'no drag'; const T = e.cam.place.core.game; return JSON.stringify({ a: +D.a.toFixed(3), ax: D.ax, lay: D.lay, to: e.slotAt(x, y) }); }, [to.x, to.y, c.x, c.y]);
    if (to === face(d).filter(q => q.p.reduce((s, k, i) => s + Math.abs(k - c.p[i]), 0) === 1)[0]) await shot('drag' + d);
    await p.mouse.up(); await p.waitForTimeout(420); const after = await m(); console.log('  drag', c.p.join(), '->', to.p.join(), 'took', c.id, 'now under', err, 'm', before, '->', after);
    await p.evaluate(b => { const c = sand.engine.cam.place.core; c.s.m = b; c.over = null; sand.engine.changed(c, true); }, before); await p.waitForTimeout(80);
  }
}
const a = mid(4); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x + 25, a.y); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(300); console.log('short drag', await v());
const B = await p.evaluate(() => { const e = sand.engine, y = e.H * .72; for (let x = e.W * .3; x < e.W; x += 6) { const [a, b] = e.toBoard(x, y); if (!e.slotAt(x, y) && a > 20 && a < 980 && b > 20 && b < 980) return [x, y]; } }); console.log('beside', B);
if (B) { await p.mouse.move(...B); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(B[0] + 14 * i, B[1] - 14 * i); await p.waitForTimeout(16); } await p.waitForTimeout(100); await shot('peek'); console.log('peek', await v()); await p.mouse.up(); await p.waitForTimeout(600); console.log('after', await v()); }
const t = mid(2); const b0 = await m(); await p.mouse.move(t.x, t.y); await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.up(); await p.waitForTimeout(90); await shot('tap'); await p.waitForTimeout(300); console.log('tap', b0, await v());
await p.mouse.move(5, 5); await p.keyboard.press('h'); await p.waitForTimeout(700); await shot('hint'); console.log('hint', await p.evaluate(() => JSON.stringify(sand.engine.hint?.a)));
console.log([...new Set(errors)].join('\n') || 'no errors'); await close();
