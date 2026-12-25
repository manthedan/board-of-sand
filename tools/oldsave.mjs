import fs from 'node:fs'; import { execSync } from 'node:child_process'; import { open } from '../tools/browser.mjs';
// node tools/oldsave.mjs [commit of the version before]      the version before is taken out of the repository, into shots/before
const OLD = process.argv[2] || 'a222b7d'; fs.rmSync('shots/before', { recursive: true, force: true }); fs.mkdirSync('shots/before', { recursive: true }); execSync(`git archive ${OLD} site | tar -x -C shots/before`);
// a save made by the version before, opened by this one. Some of the visitors have already been in the cell where the well is now.
for (const [name, seed] of [['a', 1], ['b', 2], ['c', 3]]) {
  const { p, errors, close, base } = await open({ url: '/shots/before/site/index.html?flat#mixed-6', w: 1200, h: 800, wait: 500 });
  const lit = () => p.waitForFunction(() => window.sand && !document.body.classList.contains('dark') && sand.engine.settled); await lit();
  const play = (n) => p.evaluate(async n => { const e = sand.engine, c = e.cam.place.core; for (let i = 0; i < n && !c.over; i++) { const a = e.askHint(); if (a) { if (a.enter) break; e.play(a); } await new Promise(r => setTimeout(r, 60)); } return [c.addr, c.type, c.over]; }, n);
  const go = async a => { await p.evaluate(a => sand.engine.travel(a), a); await p.waitForTimeout(600); await lit(); };
  await play(4 + seed); for (const s of ['c5', 'c1', 'c7']) { await go('6-' + s); console.log(name, await play(200)); await p.waitForTimeout(1500); await lit(); }
  await go('7'); await play(5); await go('6-c5'); await go('6-c5-' + await p.evaluate(() => (c => [...sand.engine.layout(c, c.v.tint).keys()][0])(sand.engine.cam.place.core))); await play(50); await p.waitForTimeout(1500); await lit(); if (seed === 2) await go('6'); await p.waitForTimeout(1200);
  const snap = (all = []) => p.evaluate(all => { for (const a of all) sand.world.core(a); return [...sand.world.cores.values()].filter(c => c.touched).map(c => [c.addr, c.type, c.over, JSON.stringify(c.s).length]).sort(); }, all); const was = await snap(), at = await p.evaluate(() => sand.engine.cam.place.core.addr);
  await p.goto(base + '/site/index.html?flat'); await lit(); await p.waitForTimeout(500);
  const now = await snap(was.map(x => x[0])), here = await p.evaluate(() => [sand.engine.cam.place.core.addr, sand.engine.cam.place.core.type, sand.world.well.addr, sand.world.well.hub.type]);
  const lostOnes = was.filter(x => !now.some(y => y[0] === x[0] && y[1] === x[1] && y[2] === x[2])); console.log(name, 'was at', at, 'now at', here, 'boards', was.length, now.length, 'gone or changed', JSON.stringify(lostOnes));
  await p.evaluate(() => sand.engine.travel(sand.world.well.addr)); await p.waitForTimeout(1500); await lit(); console.log(name, await p.evaluate(() => [sand.engine.cam.place.core.type, document.getElementById('stake').textContent]), 'errors', errors); await p.screenshot({ path: `shots/w/old-${name}.png` }); await close();
}
process.exit(0);
