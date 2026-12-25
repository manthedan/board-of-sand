// Does a place come to rest, with every board in sight painted? Some seconds after you have arrived no small board that can be seen may still be blank, and most frames must be nothing but light (the stones stay where they lie).
// node tools/rest.mjs [site path] [phone|desktop] [slow]
import { open } from './browser.mjs'; const [url = '/site/index.html', what = 'phone', slow = 1] = process.argv.slice(2), ph = what === 'phone';
const { p, close, errors } = await open({ url: url + '#mixed-6-c0', w: ph ? 390 : 1440, h: ph ? 844 : 900, dpr: ph ? 2 : 1, touch: ph, wait: 5000 }), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +slow });
const look = () => p.evaluate(async () => {
  const e = sand.engine, P = e.picture, E = e.pool.end, R = e.render, side = new Float64Array(16); let laid = 0, all = 0, on = true; const count = () => { all++; if (on) requestAnimationFrame(count); }; requestAnimationFrame(count);      /* of all frames the screen could show: once nobody has touched anything for 90 s, those that are nothing but light are left out */ e.pool.end = function (...a) { if (!e.aleph.boards.busy) laid++; return E.apply(this, a); }; await new Promise(r => setTimeout(r, 2500)); delete e.pool.end; on = false; const share = laid / all;
  let seen = 0, blank = 0, done = false; return new Promise(ok => {
    const out = w => { const m = e.eye.projectionMatrix.clone().multiply(e.eye.matrixWorldInverse).elements, S = .71 * Math.sqrt(Math.max(w[0] ** 2 + w[4] ** 2 + w[8] ** 2, w[1] ** 2 + w[5] ** 2 + w[9] ** 2)); for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const A = m[3] + s * m[a], B = m[7] + s * m[4 + a], C = m[11] + s * m[8 + a]; if ((A * w[3] + B * w[7] + C * w[11] + m[15] + s * m[12 + a]) / Math.hypot(A, B, C) < -S) return true; } return false; };
    e.picture = function (c, t, w, ...a) { const r = P.call(this, c, t, w, ...a); if (!out(w)) { seen++; if (!c.pics?.some(x => x.tint === t && x.born !== undefined)) blank++; } return r; };
    e.render = function () { const n = e.tick; const r = R.call(this); if (seen && !done) { done = true; delete e.picture; delete e.render; ok([share, seen, blank]); } return r; }; e.touch(50);
  });
});
let bad = 0; const say = async name => { const [share, seen, blank] = await look(), ok = blank < 3 && share < .7; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'NOT '} ${name.padEnd(12)} ${blank} of ${seen} boards in sight are blank, stones laid in ${Math.round(share * 100)} % of frames`); };
await p.evaluate(() => { sand.engine.travel(sand.world.well.addr); }); await p.waitForTimeout(8000); await say('the well');
for (const [g, a] of [['chess', '9'], ['2048', '9'], ['mines', '9'], ['maze', '9'], ['ur', '9'], ['mixed', '7'], ['mixed', '8'], ['mixed', '9'], ['mixed', '10']]) { await p.evaluate(([g, a]) => { sand.enter(g, a); }, [g, a]); await p.waitForTimeout(8000); await say(g + ' ' + a); }
console.log(`${what}: ${bad} places not at rest; errors ${errors.length}`, errors[0]?.slice(0, 300) || ''); if (bad || errors.length) process.exitCode = 1; await close(); process.exit();
