// The small pictures are painted by a second thread. node tools/pictures.mjs [phone|desktop]
// 1. Is each one, to the last bit, what this thread would have painted? 2. If the other thread falls silent, or was never allowed, do all pictures still come?
import { open } from './browser.mjs';
const what = process.argv[2] || 'phone', ph = what === 'phone', GAMES = ['tictactoe', 'chess', 'ur', 'tetris', 'cube', 'mancala', '2048', 'reversi', 'maze', 'snake', 'four', 'lights', 'mines', 'hanoi', 'nonogram', 'sokoban', 'pegs', 'fifteen', 'word', 'kin', 'sudoku', 'towers', 'canals', 'bridges', 'mahjong', 'patience', 'morris', 'hex', 'bricks', 'gems']; let bad = 0; const ok = (n, x, more = '') => { console.log((x ? 'ok   ' : 'FAIL ') + n, more); if (!x) bad++; };
const go = init => open({ url: '/site/index.html#mixed9-6-c0', w: ph ? 390 : 1100, h: ph ? 844 : 700, touch: ph, wait: 3500, init });
/** At rest: is there any picture in sight that is not there yet, or shows an old state? */
const late = p => p.evaluate(async () => { const e = sand.engine; for (let i = 0; i < 600; i++) { await new Promise(requestAnimationFrame); if (e.settled && [...e.picOf].every(t => t.used < e.tick - 1 || t.born !== undefined && t.ver === t.core.ver)) return 0; } return [...e.picOf].filter(t => t.used >= e.tick - 1 && !(t.born !== undefined && t.ver === t.core.ver)).length; });
{
  const { p, errors, close } = await go(); const up = await p.evaluate(() => { const P = sand.engine.painter; window.C = { n: 0, wrong: 0, wrote: 0, here: 0 }; const send = P.send, paint = P.paint;
    P.paint = function (then) { const o = this.out.size; paint.call(this, then); if (this.out.size === o) C.here++; };
    P.send = function (n, then, face) { const pen = this.pen, wrote = pen.wrote, copy = n.slice(); return send.call(this, n, (...theirs) => { const [a, b] = [pen.n, pen.end]; pen.n = copy; pen.end = copy.length; this.up = false; paint.call(this, (...ours) => { C.n++; if (wrote) C.wrote++; if (!ours.every((x, i) => x.length === theirs[i].length && x.every((v, j) => v === theirs[i][j]))) C.wrong++; }); this.up = true; pen.n = a; pen.end = b; then(...theirs); }, face); }; return [P.up, P.writes]; });
  ok('the second thread is up, and writes as we do', up[0] && up[1], JSON.stringify(up)); let gaps = 0;
  for (const g of GAMES) for (const seed of ['7', '12']) { await p.evaluate(([g, s]) => sand.enter(g, s), [g, seed]); await p.waitForTimeout(350); for (let i = 0; i < 2; i++) await p.evaluate(() => { const e = sand.engine, a = e.askHint?.(); if (a) e.play({ type: a.dir ? 'swipe' : a.key ? 'key' : 'tap', x: 500, y: 500, ...a }); }); await p.evaluate(() => sand.engine.climb()); await p.waitForTimeout(900); gaps += await late(p); }
  await p.evaluate(() => sand.enter('mixed', '6')); for (let i = 0; i < 6; i++) { await p.evaluate(() => sand.engine.climb()); await p.waitForTimeout(800); } gaps += await late(p);
  const c = await p.evaluate(() => C); ok('every picture is the one we would have painted', c.n > 300 && !c.wrong && c.wrote > 30, JSON.stringify(c)); ok('none is missing at rest', !gaps, gaps); ok('no errors', !errors.length, errors[0] || ''); await close();
}
{
  const { p, errors, close } = await go(); await p.evaluate(() => { const e = sand.engine; e.climb(); setTimeout(() => e.painter.w.terminate(), 200); }); await p.waitForTimeout(1200); await p.evaluate(() => sand.engine.climb()); await p.waitForTimeout(5500); const n = await late(p);
  ok('the second thread stops without a word: all pictures come', !n && !await p.evaluate(() => sand.engine.painter.up), n + ' missing'); ok('no errors', !errors.length, errors[0] || ''); await close();
}
for (const [name, init] of [['there is no second thread to be had', () => { window.Worker = undefined; }], ['it fails as it starts', () => { const W = Worker; window.Worker = class extends W { constructor() { super(URL.createObjectURL(new Blob(['throw new Error("no")']))); } }; }]]) {
  const { p, errors, close } = await go(init); for (let i = 0; i < 3; i++) { await p.evaluate(() => sand.engine.climb()); await p.waitForTimeout(900); } const n = await late(p), k = await p.evaluate(() => [sand.engine.painter.up, sand.engine.picOf.size]); ok(name + ': all pictures come', !n && !k[0] && k[1] > 20, JSON.stringify([n, ...k])); ok('no errors', !errors.length, errors[0] || ''); await close();
}
console.log(bad ? `${bad} FAILED` : 'all fine'); process.exitCode = bad ? 1 : 0;
