// Who asks for the stones to be laid again while nothing happens? node tools/who.mjs <hash> [ms before]
import { open } from './browser.mjs'; const [hash = 'mixed-6', ms = 9000] = process.argv.slice(2);
const { p, close, errors } = await open({ url: `/site/index.html#${hash}`, wait: +ms });
console.log(hash, JSON.stringify(await p.evaluate(() => new Promise(done => {
  const e = sand.engine, by = {}, touch = e.touch, board = e.board; let laid = 0, frames = 0, last = -1;
  e.touch = function (m) { const w = new Error().stack.split('\n').slice(2, 4).map(l => l.trim().replace(/https?:\S*\//, '')).join(' < ') + ' ' + m; by[w] = (by[w] || 0) + 1; return touch.call(this, m); };
  e.board = function (...a) { if (last !== this.tick) { last = this.tick; laid++; } return board.apply(this, a); };
  const t0 = e.tick; setTimeout(() => done({ frames: e.tick - t0, laid, until: e.until - performance.now(), by }), 3000);
})), null, 1), errors?.length || ''); await close();
