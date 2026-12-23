// The Aleph's portraits, one contact sheet: node tools/aleph-pics.mjs [out.png] [hash] [saved memory as json]
import { open } from './browser.mjs';
const [out = 'shots/aleph-pics.png', hash = 'mixed-6', mem] = process.argv.slice(2);
const { p, errors, close } = await open({ url: '/site/index.html#' + hash, w: 1540, h: 1100, init: mem && `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(mem)})` });
await p.waitForFunction(() => window.sand?.engine?.aleph?.boards.ready > 18 && !sand.engine.aleph.boards.job && !sand.engine.aleph.boards.next(), null, { timeout: 60000 }).catch(() => console.log('late'));
await p.waitForTimeout(1500); console.log(await p.evaluate(() => JSON.stringify(sand.engine.aleph.boards.kept.map(e => [e.layer, e.core.addr, e.core.type]))));
await p.evaluate(() => { const e = sand.engine, A = e.aleph, r = e.r3, m = A.stills, u = m.material.uniforms; e.step = () => {}; document.querySelectorAll('body > *:not(canvas)').forEach(x => { if (!x.querySelector?.('canvas')) x.style.display = 'none'; });
  r.setRenderTarget(null); r.autoClear = false; r.setClearColor(0, 1); r.clear(); m.material.fragmentShader = m.material.fragmentShader.replace(/uWarm \* .03, uA\); }$/, 'uWarm * .03, uA); gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(.4545)); }'); m.material.needsUpdate = true; u.uA.value = 1; u.uMix.value = 0; u.uRect.value.set(.5, .5, 1, 1); const keep = m.parent; m.removeFromParent(); m.visible = true; const Q = m.clone(); const S = e.lens.scene, q = e.lens.quad; q.visible = false; S.add(m); m.renderOrder = 0;
  for (let i = 0; i < 27; i++) { u.uI.value.set(i, i); r.setViewport(i % 7 * 220, e.H - (Math.floor(i / 7) + 1) * 220, 216, 216); r.render(S, e.lens.cam); } });
await p.screenshot({ path: out }); console.log([...new Set(errors)].slice(0, 5).join('\n') || 'ok'); await close();
