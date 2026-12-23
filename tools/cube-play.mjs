// node tools/cube-play.mjs <out-prefix> [pure|mixed] [w] [h]   hint, solving to a win and the cascade, then climbing out, frame by frame
import { open } from './browser.mjs';
const [out = 'shots/cube-play', mode = 'pure', w = 1440, h = 900] = process.argv.slice(2);
const { p, errors, close } = await open({ url: mode === 'pure' ? '/site/index.html?flat&only=cube#cube-5' : '/site/index.html?flat&only=cube#mixed-9', w: +w, h: +h });
await p.waitForTimeout(1200);
if (mode !== 'pure') { await p.evaluate(() => { const { engine: e, world: W } = sand; for (let n = 6; n < 80; n++) { const c = W.core(String(n)); if (c.type === 'cube' && !c.over) { e.goTo(c.addr); return; } } }); await p.waitForTimeout(1500); }
const dump = () => p.evaluate(() => { const e = sand.engine, o = []; let q = e.cam.place;
  for (let i = 0; i < 3; i++) { const u = e.up(q), v = u.core.v, k = e.cellOf(u.core, q.slot); o.push([u.core.addr, 'slot', q.slot, 'guess', JSON.stringify(v.guess), 'r', v.r?.toFixed(2), v.top?.toFixed(2), v.last?.toFixed(2), 'cell', k.m && k.m.map(x => x.toFixed(3)).join(','), 'at', k.at && k.at.map(x => x | 0).join(), 'hide', k.hide, 'open', k.of && k.of.open && JSON.stringify(k.of.open), 'sign', v.sign].join(' ')); q = u; }
  return o.join('\n'); });
const shot = n => p.screenshot({ path: `${out}-${n}.png`, timeout: 120000 });
const where = () => p.evaluate(() => { const e = sand.engine, c = e.cam.place.core; return c.addr + ' ' + c.type + ' ' + c.s.m + ' ' + (c.over || '') + (c.v.my ? ' key ' + c.v.my.key + ' hue0 ' + (c.v.my.from.hue0) : ' root ' + c.v.hue0); });
console.log(await where());
await p.evaluate(() => sand.engine.askHint()); await p.waitForTimeout(700); await shot('hint');
await p.waitForTimeout(2200);
for (let i = 0; i < 12; i++) {
  const r = await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core; if (c.over || c.type !== 'cube') return 'end'; const a = c.game.auto(c.s, c.v); window.was = c.addr; const ok = e.play(a); return JSON.stringify(a) + ' ' + ok + ' ' + (c.over || ''); });
  console.log(r); if (r === 'end') break;
  if (/won/.test(r)) { for (let k = 0; k < 8; k++) { await p.waitForTimeout(350); await shot('win' + k); } break; }
  await p.waitForTimeout(500);
}
await p.waitForTimeout(3500); await shot('after'); console.log(await where());
for (let i = 0; i < 2; i++) { await p.evaluate(() => { sand.engine.climb(1); }); for (let k = 0; k < 3; k++) { await p.waitForTimeout(250); await shot(`up${i}${k}`); } await p.waitForTimeout(1600); await shot(`up${i}z`); console.log(await where()); if (process.env.DUMP) console.log(await dump()); }
console.log(errors.slice(0, 5).join('\n') || 'no errors'); await close();
