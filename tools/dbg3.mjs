import { open } from './browser.mjs';
const { p, errors, close } = await open({ url: '/site/index.html#chess-6', wait: 2500 });
console.log(await p.evaluate(() => { const e = sand.engine, r = e.r3, gl = r.getContext(), t = r.properties.get(e.pics).__webglTexture; const fb = gl.createFramebuffer(); r.setRenderTarget(null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const out = [];
  for (const l of [...e.picOf.values()].slice(0, 5).map(t => t.l)) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, l); const d = new Uint8Array(4 * 4); gl.readPixels(60, 60, 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, d); out.push(l + ':' + [...d.slice(0, 8)].join(',')); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); r.state.reset(); return JSON.stringify({ out, err: gl.getError(), vis: e.plate.mesh.visible, n: e.plate.geo.instanceCount, a: [...e.plate.a.slice(0, 20)], mat: e.plate.mesh.material.type, prog: !!e.mats.picture.userData.shader }); }));
console.log(errors); await close();
