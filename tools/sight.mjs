// What lies outside the picture is not laid (Stage.off). Can that be seen? Every frame is drawn three times under a stopped clock: as it is, with everything laid that is anywhere near, and as it is once more.
// (A difference of less than 9 in 255 is not counted: soft shadows are drawn with dice.)
// node tools/sight.mjs [site path] [phone|desktop] [every how many frames]
import { open } from './browser.mjs'; import fs from 'node:fs';
const [url = '/site/index.html', what = 'phone', every = 7] = process.argv.slice(2), ph = what === 'phone', keep = process.env.KEEP;
const clock = () => { let T = 1000, id = 1, frames = []; performance.now = () => T; window.requestAnimationFrame = f => { frames.push([id, f]); return id++; }; window.cancelAnimationFrame = i => { frames = frames.filter(x => x[0] !== i); }; window.go = () => { T += 1000 / 60; const f = frames; frames = []; f.forEach(x => x[1](T)); }; };
const { p, close, errors } = await open({ url: url + '#mixed-6-c0', w: ph ? 390 : 1280, h: ph ? 844 : 800, dpr: 1, touch: ph, wait: 2500, init: `(${clock})()` });
await p.evaluate(() => {
  const real = ms => new Promise(r => setTimeout(r, ms)), px = () => { const e = sand.engine, gl = e.r3.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const count = e => { let n = 0; for (const b of e.pool.map.values()) n += b.n; return n; }, diff = (a, b) => { let k = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { if (d > 2) k++; if (d > m) m = d; } } return [k, m]; };
  window.look = async (n, every) => { const e = sand.engine, out = []; for (let i = 0; i < n; i++) {
    go(); if (i % 3 === 0) await real(1); if (i % every || e.aleph.passage()) continue;
    const draw = () => { e.fresh = true; e.budget = 0; e.render(); return px(); }; draw(); const a = draw(), few = count(e); e.off = function () { return this.away = -1; }; draw(); const b = draw(), all = count(e); delete e.off; draw(); const c = draw(); const [k, m] = diff(a, b), [k2, m2] = diff(a, c); out.push([i, few, all, k, m, k2, m2]); if (!k2 && k > (window.worst?.[0] ?? 50)) window.worst = [k, a, b];
  } return out; };
});
let seen = 0, frames = 0, few = 0, all = 0, own = 0, most = 0; const ran = async (name, n, f, a) => { if (f) await p.evaluate(f, a); const r = await p.evaluate(([n, k]) => look(n, k), [n, +every]); for (const [i, x, y, k, m, k2, m2] of r) { frames++; few += x; all += y; if (k2) own++; if (k > k2 && k > 8 && m > 8) { seen++; if (k > most) most = k; console.log(`  ${name}, frame ${i}: ${k} values differ, by up to ${m} (drawn twice the same way: ${k2}, ${m2})  stones ${x} / ${y}`); } } };
await ran('at rest', 90); for (let i = 0; i < 4; i++) await ran('climb ' + i, 80, () => { sand.engine.climb(); });
await ran('fall', 100, () => { const e = sand.engine, c = e.cam.place.core; e.dive([...e.layout(c, c.v.tint).values()].filter(x => !x.k.hide)[3].k.id); }); await ran('a long way up', 120, () => { sand.engine.climb(3); });
for (const g of ['tictactoe', 'chess', 'ur', 'tetris', 'cube', 'mancala', '2048', 'reversi', 'maze', 'snake', 'four', 'lights', 'mines', 'hanoi', 'nonogram', 'sokoban', 'pegs', 'fifteen']) { await ran(g, 40, g => { sand.enter(g, '7'); }, g); await ran(g + ', up', 70, () => { sand.engine.climb(); }); await ran(g + ', down', 70, () => { const e = sand.engine, c = e.cam.place.core, s = [...e.layout(c, c.v.tint).values()].filter(x => !x.k.hide); e.dive(s[s.length >> 1].k.id); }); }
await ran('the well', 150, () => { sand.enter('mixed', '6'); sand.engine.travel(sand.world.well.addr); });
console.log(`${what}: ${frames} frames, stones ${few} laid of ${all}: ${seen} frames in which it can be seen (at most ${most} values); ${own} differed from themselves; errors ${errors.length}`, errors[0]?.slice(0, 300) || '');
if (keep) { const w = await p.evaluate(() => { if (!window.worst) return null; const s = a => { let t = ''; for (let i = 0; i < a.length; i += 8192) t += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(t); }; const gl = sand.engine.r3.getContext(); return [gl.drawingBufferWidth, gl.drawingBufferHeight, s(worst[1]), s(worst[2])]; }); if (w) { fs.writeFileSync(keep + '.json', JSON.stringify(w)); } }
if (seen || errors.length) process.exitCode = 1; await close(); process.exit();
