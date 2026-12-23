import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: '/site/#mixed-3-c5' });
await p.waitForTimeout(800);
console.log(await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core, k = e.world.child(c, 'c0');
  return JSON.stringify({ a: c.addr, t: c.type, kid: k.addr, kt: k.type, vis: e.visible.length, thumbs: e.thumbs.size, map: !!k.v.map, ver: [k.ver, k.v.ver], pal: k.v.tint }); }));
await p.screenshot({ path: 'shots/d.png' }); console.log(errors);
await close();
