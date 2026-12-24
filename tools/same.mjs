// Do two versions of the site show the same thing? Both are given the same clock and the same dice, and are flown, played and dealt side by side, frame by frame.
// node tools/same.mjs <old site path> [new site path] [phone|desktop] [query, such as ?flat]
// WITHOUT=WEBGL_multi_draw,Worker takes these away from both, as on browsers that lack them. (With a second thread small pictures come when they are done, a frame or two later or earlier: tools/pictures.mjs compares those. "portraits" keeps the boards in the Aleph from being painted, which happens whenever there is time.)
// Every stone laid (20 numbers each, to the last bit) and every pixel on the screen is compared, in every frame.
import { open } from './browser.mjs'; import fs from 'node:fs';
const [was, is = '/site/index.html', what = 'phone', query = ''] = process.argv.slice(2), ph = what === 'phone';
const clock = () => {
  let T = 1000, id = 1, names = 0, seed = 7, frames = [], timers = [], real = setTimeout.bind(window); performance.now = () => T; Date.now = () => 1.7e12 + T; Math.random = () => { if (/three\.core/.test(new Error().stack.split('\n')[2])) return (names = (names * 48271 + 11) % 2147483647) / 2147483647;      // three.js names each thing it makes by throwing dice: how many things are made may differ, and must not change the game
    seed = Math.imul(seed ^ seed >>> 15, seed | 1); seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61); return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };
  window.requestAnimationFrame = f => { frames.push([id, f]); return id++; }; window.cancelAnimationFrame = i => { frames = frames.filter(x => x[0] !== i); };
  window.setTimeout = (f, ms = 0, ...a) => { timers.push([id, T + ms, () => f(...a)]); return id++; }; window.clearTimeout = i => { timers = timers.filter(x => x[0] !== i); }; window.setInterval = () => 0; window.requestIdleCallback = f => window.setTimeout(() => f({ timeRemaining: () => 50, didTimeout: false }), 1); window.cancelIdleCallback = window.clearTimeout;
  const due = () => { for (let k = 0; k < 50; k++) { const a = timers.filter(t => t[1] <= T); if (!a.length) break; timers = timers.filter(t => t[1] > T); a.sort((x, y) => x[1] - y[1] || x[0] - y[0]).forEach(t => t[2]()); } };
  window.addEventListener('load', () => { const g = HTMLCanvasElement.prototype.getContext; void g; });
  window.wake = async () => { for (let i = 0; i < 400; i++) { T += 1; due(); await new Promise(r => real(r, 8)); } await sand.engine.ready; };
  const mix = (h, a) => { for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return h >>> 0; };
  /** One frame: what was laid, and what is seen. */
  window.frame = async () => {
    T += 1000 / 60; due(); const f = frames; frames = []; f.forEach(x => x[1](T)); const e = sand.engine; let stones = 0, n = 0, px = 0; const laid = window.laid = {};
    if (e.pool) { for (const pool of [e.pool, e.plates]) for (const [name, b] of pool.map) if (b.n) { const k = name.replace(/~.*/, ''); let h = 17; for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = mix(h, new Uint32Array(b.a.buffer, 0, b.n * 20)); stones = stones + h >>> 0; n += b.n; const l = laid[k] ??= [0, 0]; l[0] += b.n; l[1] = l[1] + h >>> 0; }
      const gl = e.r3.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = window.shot = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); px = mix(17, new Uint32Array(a.buffer)); }
    else { const c = e.canvas, d = window.shot = e.g.getImageData(0, 0, c.width, c.height).data; px = mix(17, new Uint32Array(d.buffer)); }
    return [stones, px, n];
  };
};
const which = async () => { const [p, q] = await Promise.all([A, B].map(o => o.p.evaluate(() => laid))), a = []; for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (p[k]?.[1] !== q[k]?.[1]) a.push(`${k.slice(0, 24)} ${p[k]?.[0] || 0}/${q[k]?.[0] || 0}`); console.log('    ' + a.length + ' shapes: ' + a.slice(0, 6).join(', ')); };
const start = async url => { const o = await open({ url: url + query + '#mixed-6-c0', w: ph ? 390 : 1100, h: ph ? 844 : 700, dpr: 1, touch: ph, wait: 2500, init: `(${clock})(); { const no = ${JSON.stringify((process.env.WITHOUT || '').split(','))}, P = WebGL2RenderingContext.prototype, f = P.getExtension; P.getExtension = function (n) { return no.includes(n) ? null : f.call(this, n); }; for (const n of no) if (n in window) window[n] = undefined; }` }); await o.p.evaluate(() => wake()); if (/portraits/.test(process.env.WITHOUT)) await o.p.evaluate(() => { const a = sand.engine.aleph; if (a) a.boards.step = () => false; }); return o; }, A = await start(was), B = await start(is);
let frames = 0, bad = { stones: 0, pixels: 0 }, stones = 0, noise = 0; const seen = new Set();
const shot = async o => Buffer.from(await o.p.evaluate(() => { let s = ''; for (let i = 0; i < shot.length; i += 8192) s += String.fromCharCode(...shot.subarray(i, i + 8192)); return btoa(s); }), 'base64');
async function run(name, n, f, a) {
  if (f) { const r = await Promise.all([A, B].map(o => o.p.evaluate(f, a))); if (JSON.stringify(r[0]) !== JSON.stringify(r[1])) { console.log(name, 'went different ways', r); process.exitCode = 1; } }
  for (let i = 0; i < n; i++) {
    const [x, y] = await Promise.all([A, B].map(o => o.p.evaluate(() => frame()))); frames++; stones += x[2]; if (x[0] !== y[0] || x[2] !== y[2]) bad.stones++;
    if (x[1] !== y[1] && seen.has(name)) bad.pixels++; else if (x[1] !== y[1]) {      // a graphics card given the same frame twice may still round a handful of pixels otherwise, by a step or two of 255: that is counted apart
      const [p, q] = await Promise.all([shot(A), shot(B)]); let k = 0, m = 0; for (let j = 0; j < p.length; j += 4) { const d = Math.max(Math.abs(p[j] - q[j]), Math.abs(p[j + 1] - q[j + 1]), Math.abs(p[j + 2] - q[j + 2])); if (d) k++; m = Math.max(m, d); }
      if (m <= 2 && k < p.length / 4e3) noise++; else { bad.pixels++; seen.add(name); console.log(`  ${name}, frame ${i}: ${k} of ${p.length / 4} pixels differ, by up to ${m} of 255${x[0] !== y[0] ? ', and so do the stones' : ''}`); if (x[0] !== y[0]) await which(); }
    } else if (x[0] !== y[0] && !seen.has(name)) { seen.add(name); console.log(`  ${name}, frame ${i}: the stones are laid differently (${x[2]} / ${y[2]}), and it cannot be seen`); await which(); }
  }
}
const land = 70; await run('at rest', 40);
for (let i = 0; i < 3; i++) await run('climb ' + i, land, () => { sand.engine.climb(); });
await run('fall', 90, () => { const e = sand.engine, c = e.cam.place.core; e.dive([...e.layout(c, c.v.tint).values()].filter(x => !x.k.hide)[3].k.id); });
await run('a long way up', 130, () => { sand.engine.climb(3); }); await run('and turned round', 60, () => { const e = sand.engine; e.climb(); });
for (const g of ['tictactoe', 'chess', 'ur', 'tetris', 'cube', 'mancala', '2048', 'reversi', 'maze', 'snake', 'four', 'lights', 'mines', 'hanoi', 'nonogram', 'sokoban', 'pegs', 'fifteen']) {
  await run(g, 30, g => { sand.enter(g, '7'); }, g); for (let i = 0; i < 3; i++) await run(g + ', a move', 24, () => { const e = sand.engine, a = e.askHint?.(); if (a) e.play({ type: a.dir ? 'swipe' : a.key ? 'key' : 'tap', x: 500, y: 500, ...a }); return a || null; });
  await run(g + ', down', 60, () => { const e = sand.engine, c = e.cam.place.core; const s = [...e.layout(c, c.v.tint).values()].filter(x => !x.k.hide); e.dive(s[s.length >> 1].k.id); }); await run(g + ', dealt again', 40, () => { sand.engine.redeal(); });
}
await run('the board of lamps', 40, () => { sand.enter('mixed', '6'); }); await run('into the Aleph', 900, () => { sand.engine.dive('c2'); });
console.log(`${what}${query}: ${frames} frames, ${stones} stones compared: ${bad.stones} frames laid differently, ${bad.pixels} seen differently (${noise} within the card's own rounding); errors ${A.errors.length} / ${B.errors.length}`); for (const o of [A, B]) if (o.errors.length) console.log(o.errors[0].slice(0, 400));
if (bad.stones || bad.pixels) process.exitCode = 1; await A.close(); await B.close();
