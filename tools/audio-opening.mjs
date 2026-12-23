// node tools/audio-opening.mjs: plays the real opening with real input and lists which sounds the game asked for
import { open } from './browser.mjs';
const { p, errors, close } = await open({ init: () => { const A = AudioContext; window.ctxs = []; window.AudioContext = class extends A { constructor(o) { super(o); ctxs.push(this); } }; } });
try {
  await p.evaluate(() => { const h = sand.engine.hooks; window.log = []; for (const k of ['sound', 'travel']) { const f = h[k]; h[k] = (...a) => { log.push(k === 'sound' ? `${a[0]}(${a[1]}${a[2]?.k !== undefined ? ',k' + a[2].k : ''})` : `fly(${a[0]},${Math.round(a[1])})`); f(...a); }; } let n = 0; const m = h.moving; h.moving = v => { n++; window.moves = n; m(v); }; });
  const pt = await p.evaluate(() => { const e = sand.engine, a = e.askHint(), m = e.railM(e.cam.place, null, 0), c = e.cellM(e.cam.place.core, a.slot); return [m[0] * (c[4] + c[0] * 500) + m[4], m[3] * (c[5] + c[3] * 500) + m[5]]; });
  await p.mouse.click(...pt);
  await p.waitForFunction(() => !document.getElementById('title').hidden, null, { timeout: 45000 }).catch(() => {});
  await p.click('#begin').catch(() => {}); await p.waitForTimeout(500); await p.mouse.move(720, 450);
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, i < 3 ? -160 : 160); await p.waitForTimeout(180); }
  await p.waitForTimeout(700); await p.mouse.move(720, 450); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForTimeout(1200);
  await p.keyboard.press('m'); await p.waitForTimeout(100); await p.keyboard.press('m'); await p.click('#deal'); await p.waitForTimeout(600);
  console.log(await p.evaluate(() => ({ log: log.join(' '), moves: window.moves, state: ctxs[0]?.state })));
} finally { console.log('errors:', errors.join('\n') || 'none'); await close(); }
