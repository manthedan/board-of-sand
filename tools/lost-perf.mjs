// node tools/lost-perf.mjs [game-seed ..] [--phone]: what a lost board costs once it lies still, against the same board before it was lost
import { open } from './browser.mjs'; import { loseHere } from './lose.mjs';
const args = process.argv.slice(2), phone = args.includes('--phone'), list = args.filter(a => !a.startsWith('--')); for (const hash of list.length ? list : ['chess-3', 'four-3', 'tetris-3', '2048-3']) {
  const { p, close } = await open({ url: `/site/index.html#${hash}`, w: phone ? 390 : 1440, h: phone ? 844 : 900, dpr: phone ? 3 : 1, touch: phone, wait: 6000 });
  const measure = () => p.evaluate(async () => {
    const e = sand.engine, gl = e.r3.getContext(), L = e.lens; L.pinned = true; let laid = 0, drawn = 0; const b = e.pool.begin.bind(e.pool), s = e.shoot.bind(e); e.pool.begin = () => { laid++; b(); }; e.shoot = () => { drawn++; s(); };
    e.lastIn = performance.now(); await new Promise(ok => setTimeout(ok, 1500)); laid = drawn = 0; await new Promise(ok => setTimeout(ok, 2000)); const rest = `at rest in 2 s: ${drawn} pictures, stones laid ${laid} times`;
    const px = new Uint8Array(4), one = () => { const t0 = performance.now(); for (let i = 0; i < 40; i++) { e.now = performance.now(); e.render(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / 40; }, all = []; off = [], f = e.sand.frame; one(); for (let i = 0; i < 12; i++) { all.push(one()); e.sand.frame = function (S) { const l = this.list; this.list = []; f.call(this, S); this.list = l; }; off.push(one()); e.sand.frame = f; } for (const x of [all, off]) x.sort((a, b) => a - b);
    e.pool.begin = b; e.shoot = s; return `${all[0].toFixed(2)} best, ${all[6].toFixed(2)} median ms a picture at ${L.w}x${L.h} (without the cracks ${off[0].toFixed(2)}, ${off[6].toFixed(2)}); ${rest}`;
  });
  console.log(hash + (phone ? ' phone' : '')); console.log('  before', await measure()); const r = await p.evaluate(loseHere, {}); await p.waitForTimeout(14000); console.log('  lost  ', await measure(), r.wound); await close();
}
