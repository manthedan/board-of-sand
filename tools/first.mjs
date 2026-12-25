// The first meeting with a game, on a page that has just been opened: the longest frames [ms, of which ours], and which models were cut on the way. node tools/first.mjs [game ...]
import { open } from './browser.mjs';
const ids = process.argv.slice(2), all = ids.length ? ids : ['word', 'kin', 'sudoku', 'towers', 'canals', 'bridges', 'mahjong', 'patience', 'morris', 'hex', 'bricks', 'gems', 'lights', 'ur'];
for (const g of all) {
  const { p, close, errors } = await open({ url: '/site/index.html#chess-7', w: 1440, h: 900, dpr: 1.5, wait: 6000 });
  const x = await p.evaluate(async g => {
    const { workshop } = await import(location.pathname.replace(/[^/]*$/, 'js/stage/place.js')), cut = {}, nap = ms => new Promise(ok => setTimeout(ok, ms)), e = sand.engine, d = []; let l = 0, on = true, ours = 0;
    for (const [n, f] of workshop.cut) workshop.cut.set(n, () => { const t = performance.now(); f(); cut[n] = +(performance.now() - t).toFixed(1); });
    const r = e.render.bind(e); e.render = () => { const t = performance.now(); r(); ours = performance.now() - t; };
    (function f(t) { if (l) d.push([Math.round(t - l), +ours.toFixed(1)]); l = t; if (on) requestAnimationFrame(f); })(performance.now());
    location.hash = '#' + g + '-9'; await nap(1800); e.climb(); await nap(1500); const c = e.cam.place.core, s = [...e.layout(c, c.v.tint).values()].filter(x => !x.k.hide); e.dive(s[s.length >> 1].k.id); await nap(1500); on = false;
    return { late: d.filter(x => x[0] > 20).length, worst: d.sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, 4), cut };
  }, g);
  console.log(g.padEnd(10), 'late', x.late, 'of the frames; worst', JSON.stringify(x.worst), Object.keys(x.cut).length ? JSON.stringify(x.cut).slice(0, 300) : '', errors[0] || ''); await close();
}
