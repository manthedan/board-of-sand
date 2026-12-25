// Pictures of the game without its words and buttons, the board in the middle.
// node tools/promo.mjs <hash> <out.png> [w h dpr size cx cy moves js]   size: the board, as a part of the height; moves: played by the board itself first
// node tools/promo.mjs share | lamps | icons <lamp.png>   the picture a link shows; twelve lamps to choose from; the icons cut from one. Into site/share/
import fs from 'node:fs'; import { open } from './browser.mjs';
export const BARE = '.where, .controls, .veil, #inside, #say, #curtain, #title { display: none !important; }';
export async function bare(hash, { w = 1200, h = 630, dpr = 2, size = .92, cx = .5, cy = .5, moves = 0, js = '' } = {}) {
  const o = await open({ url: `/site/index.html#${hash}`, w, h, dpr, wait: 2500 }), { p } = o; await p.addStyleTag({ content: BARE });
  await p.evaluate(async ({ size, cx, cy, moves }) => {
    const e = sand.engine, r = () => { const d = e.dpr; e.frame = { cx: innerWidth * cx * d, cy: innerHeight * cy * d, size: innerHeight * size * d }; e.touch(2000); }; r(); addEventListener('resize', r);
    for (let i = 0; i < moves; i++) { const c = e.cam.place.core; if (c.over) break; const a = c.game.auto(c.s, e.ctx(c, true).rng); if (a) e.play(a); await new Promise(ok => setTimeout(ok, 350)); }
    e.hint = null; e.hover = e.cursor = null;
  }, { size, cx, cy, moves }); if (js) await p.evaluate(js); await p.waitForTimeout(3500); return o;
}
/** A page of our own over a picture, taken at the size asked for: the browser does the scaling. */
async function compose(p, png, w, h, inside, out, type = 'png', dpr = 1) {
  const data = 'data:image/png;base64,' + png.toString('base64'); await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<!DOCTYPE html><style>@font-face { font-family: Piazzolla; font-weight: 400 800; src: url(data:font/woff2;base64,${fs.readFileSync('site/fonts/piazzolla.woff2').toString('base64')}); }
    * { margin: 0; box-sizing: border-box; } body { width: ${w}px; height: ${h}px; overflow: hidden; background: #17120f; font-family: Piazzolla; color: #ece4d3; position: relative; } img { position: absolute; }</style>${inside(data)}`);
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode())).then(() => document.fonts.ready)); await p.screenshot({ path: out, type, ...(type === 'jpeg' ? { quality: 86 } : {}) }); console.log(out, fs.statSync(out).size);
}
async function share() {
  const page = await open({ url: '/tools/dev.html', w: 1200, h: 630, wait: 100 }), a = await bare('mixed-6', { size: 1.3, cx: .69, moves: 3 }), wide = await a.p.screenshot(); await a.close();
  await compose(page.p, wide, 1200, 630, d => `<img src="${d}" style="inset: 0; width: 1200px; height: 630px"><div style="position: absolute; inset: 0; background: linear-gradient(90deg, rgb(12 9 8 / .62), rgb(12 9 8 / .3) 26%, transparent 38%)"></div>
    <div style="position: absolute; left: 54px; top: 0; bottom: 0; width: 330px; display: grid; align-content: center; gap: 24px"><h1 style="font-size: 82px; line-height: .88; font-weight: 800; letter-spacing: -.028em">The<br>Board<br>of Sand</h1><p style="font-size: 27px; line-height: 1.22; font-weight: 500; width: 290px; text-wrap: balance">Every cell of every board is another board.</p></div>`, 'site/share/board-of-sand.jpg', 'jpeg');
  await page.close();
}
/** The icon is one lit lamp among dark ones. A flame never stands the same way twice, so it is taken twelve times: look at shots/promo/lamp-*.png, then cut the icons from the best with `icons`. */
async function lamps() {
  const { p, close } = await bare('lights-8', { w: 1024, h: 1024, dpr: 1, js: `(() => { const e = sand.engine, c = e.cam.place.core, n = c.s.n, k = ((n >> 1) + 1) * n + (n >> 1); c.s = { ...c.s, on: c.s.on.map((_, i) => +(i === k)) }; c.ver++;
    const z = innerHeight * 4.6 * e.dpr; e.frame = { cx: innerWidth * .5 * e.dpr, cy: innerHeight * .56 * e.dpr, size: z }; e.touch(20000); })()` }); await p.waitForTimeout(1500);
  for (let i = 0; i < 12; i++) { await p.screenshot({ path: `shots/promo/lamp-${i}.png` }); await p.waitForTimeout(260); } await close();
}
async function icons(from) {
  const page = await open({ url: '/tools/dev.html', w: 512, h: 512, wait: 100 }), png = fs.readFileSync(from), cut = (x, y, s) => (W => d => `<img src="${d}" style="left: ${-x * W / s}px; top: ${-y * W / s}px; width: ${W / s}px"><div style="position: absolute; inset: 0; background: radial-gradient(circle at 50% 54%, transparent 46%, rgb(8 7 10 / .5) 78%)"></div>`);
  for (const [name, W, x, y, s] of [['icon-512', 512, .12, .095, .775], ['icon-192', 192, .12, .095, .775], ['icon-180', 180, .12, .095, .775], ['icon-48', 48, .2, .16, .63]]) await compose(page.p, png, W, W, cut(x, y, s)(W), `site/share/${name}.png`);
  await page.close();
}
if (process.argv[1].endsWith('promo.mjs')) {
  const [, , what, from] = process.argv; if (what === 'share') await share(); else if (what === 'lamps') await lamps(); else if (what === 'icons') await icons(from); else {
    const [hash, out, w, h, dpr, size, cx, cy, moves, js] = process.argv.slice(2), n = (x, d) => (x === undefined ? d : +x), { p, errors, close } = await bare(hash, { w: n(w, 1200), h: n(h, 630), dpr: n(dpr, 2), size: n(size, .92), cx: n(cx, .5), cy: n(cy, .5), moves: n(moves, 0), js });
    await p.screenshot({ path: out }); console.log(out, [...new Set(errors)].join('\n') || 'no errors'); await close();
  }
}
