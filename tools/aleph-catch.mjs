// A hand on one of the boards in the Aleph, frame by frame, by a clock that stands still in between.
//   node tools/aleph-catch.mjs <prefix> [key=value ...]
//   at=5 (seconds into the dive)  who=0 (which of those in reach, the largest first; self: the board that holds itself; a game's name)  n=12 (pictures, evenly over the way)  or  ms=0,200,...
//   types=mines:300,cube:9 (other boards than the usual, with so many moves made)
//   visits=0  w=1440 h=900 dpr=1  reduced=1  after=3 (pictures after landing, 200 ms apart)  law=1 (take one from another labyrinth)
import { open } from './browser.mjs'; import { rich } from './aleph-mem.mjs'; import { execFileSync } from 'node:child_process';
const [pre, ...kv] = process.argv.slice(2), o = Object.fromEntries(kv.map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; })), w = +(o.w || 1440), h = +(o.h || 900), visits = +(o.visits || 0);
const mem = JSON.stringify(rich({ n: visits, deeds: !o.plain, types: o.types && o.types.split(',').map(t => t.split(':')).map(([t, n]) => [t, +n]) }));
const { p, errors, close } = await open({ url: '/site/index.html#mixed-6', w, h, dpr: +(o.dpr || 1), touch: w < 600, wait: 50, init: (o.reduced ? `{ const f = matchMedia; matchMedia = q => /reduced-motion/.test(q) ? { matches: true, addEventListener() {} } : f(q); }` : '') + `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(mem)})` });
const shots = [], shot = async n => { const f = `shots/${pre}${n}.png`; await p.screenshot({ path: f }); shots.push(f); };
try {
  await p.waitForFunction(() => { const B = window.sand?.engine?.aleph?.boards; return B && B.ready > 18 && !B.job && !B.next(); }, null, { timeout: 60000 }).catch(() => console.log('portraits late'));
  await p.evaluate(() => { const e = sand.engine; e.hooks.land ||= (law, addr) => { window.__landed = [law, addr]; if (law !== 'mirror') sand.enter(law, addr); }; e.real = e.step; window.__h = e.now; e.step = () => {}; window.__to = async (s, d = 16) => { while (__h < s) { __h = Math.min(s, __h + d); e.dirty = true; e.real(__h); await new Promise(r => setTimeout(r)); } }; });
  const slot = await p.evaluate(() => { const e = sand.engine, c = e.cam.place.core; return [...e.layout(c, c.v.tint).keys()].find(i => sand.world.loopAt(c, i)); });
  console.log(await p.evaluate(async ([slot, at]) => { const e = sand.engine; e.dive(slot); await __to(__h + at * 1000, 24); return JSON.stringify({ u: +e.aleph.deep.toFixed(3), items: e.aleph.hand.items.map(i => [i.self ? 'self' : i.row !== undefined ? 'line ' + i.row : 'by', i.e.law, i.e.core.type, i.e.addr, i.quad ? Math.round(i.quad.size) : 0].join(' ')) }); }, [slot, +(o.at || 5)]));
  await shot('a');
  // a point on it that is in the picture and really its own: the middle one of those that are
  const spot = () => p.evaluate(() => { const H = sand.engine.aleph.hand, l = []; for (let y = 12; y < innerHeight; y += 12) for (let x = 12; x < innerWidth; x += 12) if (H.hit(x, y) === __it && H.off(__it.quad, x, y) === 0) l.push([x, y]); return l.length ? l[l.length >> 1] : null; });
  const found = await p.evaluate(([who, law]) => { const H = sand.engine.aleph.hand, l = H.seen().filter(i => !law || i.e.law !== 'mixed').sort((a, b) => b.quad.size - a.quad.size), it = who === 'self' ? H.items.find(i => i.self) : l.find(i => i.e.core.type === who) || l[+who]; window.__it = it; return it?.quad && [it.e.law, it.e.addr, it.e.core.type]; }, [o.who || '0', o.law]), at = found && await spot(); if (at) at.push(...found);
  console.log('taking', at); if (!at) throw 'nothing there';
  if (w < 600) await p.touchscreen.tap(at[0], at[1]); else { await p.mouse.move(at[0], at[1]); await p.evaluate(() => __to(__h + 240)); await shot('b'); const b = await spot() || at; await p.mouse.move(b[0], b[1]); await p.mouse.down(); await p.mouse.up(); }
  console.log('taken', await p.evaluate(() => { const g = sand.engine.aleph.hand.got; return g && g.e.addr; }));
  const say = () => p.evaluate(() => { const e = sand.engine, c = e.cam; return JSON.stringify({ addr: c.place.core.addr, law: e.world.law, hash: location.hash, on: e.aleph.on, settled: e.settled, lock: e.lock, focus: document.activeElement?.tagName, say: document.getElementById('say').textContent, cls: document.body.className, landed: window.__landed }); });
  if (o.reduced) { for (const n of ['y', 'z', 'z0', 'z1']) { await p.evaluate(d => __to(__h + d), n === 'y' ? 16 : 250); await shot(n); } console.log(await say()); throw 'without motion there is nothing in between'; }
  const T = 2050, ms = o.ms ? o.ms.split(',').map(Number) : Array.from({ length: +(o.n || 12) }, (_, i) => Math.round(T * (i + 1) / (+(o.n || 12) + .6))); await p.evaluate(() => { window.__t0 = __h; });
  const cost = []; for (const [i, m] of ms.entries()) { cost.push(await p.evaluate(async m => { const e = sand.engine, real = e.real; let t = 0; e.real = h => { const a = performance.now(); real.call(e, h); t += performance.now() - a; }; const f = __h; await __to(__t0 + m); e.real = real; const g = sand.engine.aleph.hand.got; return [m, +(t / Math.max(1, (__h - f) / 16)).toFixed(1), g && +g.sc.toFixed(3), g && +g.gone.toFixed(2), !!g?.real]; }, m)); await shot(String(i).padStart(2, '0')); }
  console.log(cost.map(c => c.join(' ')).join(' | '));
  // the last picture before, and the first after
  const last = await p.evaluate(async () => { const e = sand.engine, H = e.aleph.hand, land = H.land; let n = 0; window.__go = null; H.land = function (...a) { window.__go = () => land.apply(H, a); H.got.done = false; H.got.held = true; }; while (!window.__go && n++ < 400) await __to(__h + 16); delete H.land; return [n, !!window.__go]; }); console.log('frames to the end', last); await shot('y');
  await p.evaluate(() => { __go(); return __to(__h + 1); }); await shot('z');
  for (let i = 0; i < +(o.after || 0); i++) { await p.evaluate(() => __to(__h + 200)); await shot('z' + i); }
  if (o.probe) console.log(await p.evaluate(o.probe));
  console.log(await say());
  // the page's own words lie over the picture and are left out; so is the grain, by looking at blocks of eight pixels
  const no = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.tagName !== 'CANVAS' && !e.children.length && e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(v => Math.round(v * devicePixelRatio)); }).filter(r => (r[2] - r[0]) * (r[3] - r[1]) < innerWidth * innerHeight * devicePixelRatio ** 2 * .3));
  console.log('before/after, blocks of 8 px, mean, 99.9 % and largest difference (0..255):', execFileSync('python3', ['-c', `import sys, json
from PIL import Image, ImageChops
a, b = [Image.open(f).convert('RGB') for f in sys.argv[1:3]]
for r in json.loads(sys.argv[4]):
    r = [max(0, r[0] - 12), max(0, r[1] - 12), min(a.width, r[2] + 12), min(a.height, r[3] + 12)]
    if r[2] > r[0] and r[3] > r[1]: a.paste(0, r); b.paste(0, r)
d = ImageChops.difference(a.reduce(8), b.reduce(8)); d.resize(a.size, 0).point(lambda v: min(255, v * 12)).save(sys.argv[3]); v = sorted(max(p) for p in d.getdata()); print(round(sum(v) / len(v), 2), v[int(len(v) * .999)], v[-1])`, `shots/${pre}y.png`, `shots/${pre}z.png`, `shots/${pre}diff.png`, JSON.stringify(no)]).toString().trim());
} catch (e) { console.log(String(e.stack || e).slice(0, 900)); }
console.log([...new Set(errors)].slice(0, 8).join('\n') || 'no errors'); await close(); console.log(shots.join(' '));
