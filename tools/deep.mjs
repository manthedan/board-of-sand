// node tools/deep.mjs <hash> <out prefix> <w> <h> <dpr> step [step ...]     a step is js, or a number of ms to wait, or :name to take a picture, or @x,y / @down x,y / @move x,y / @up for the pointer
import { open } from './browser.mjs';
const [hash, out, w, h, dpr, ...steps] = process.argv.slice(2); const { p, errors, close } = await open({ url: `/site/index.html${process.env.FLAT ? "?flat" : ""}#${hash}`, w: +w, h: +h, dpr: +dpr, wait: 2600, touch: +w < 600 || +h < 500 });
const cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
for (const s of steps) {
  if (/^\d+$/.test(s)) await p.waitForTimeout(+s); else if (s[0] === ':') { await p.screenshot({ path: `${out}-${s.slice(1)}.png` }); }
  else if (s[0] === '@') { const m = /^@([a-z]*)\s*([\d.]+)?,?([\d.]+)?/.exec(s), at = m[2] && { x: +m[2], y: +m[3] }; if (m[1] === 'down') await touch('touchStart', [at]); else if (m[1] === 'move') await touch('touchMove', [at]); else if (m[1] === 'up') await touch('touchEnd', []); else if (m[1] === 'hover') await p.mouse.move(at.x, at.y); else await p.mouse.click(at.x, at.y); }
  else { const v = await p.evaluate(s); if (v !== undefined && v !== null) console.log(typeof v === 'object' ? JSON.stringify(v) : v); }
}
console.log([...new Set(errors)].slice(0, 6).join('\n') || 'no errors'); await close();
