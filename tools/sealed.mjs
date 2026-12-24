// node tools/sealed.mjs <game> <out.png> [start|last|late|won|lost|back] [phone] [hard] [seed] [floor]
// FLAT=1 before it shows the 2D fallback.
// A board that cannot be finished from its own floor, in the real page: as it is dealt; when all is in order but what will not go; after a win
// inside its key; lost by a wrong step; and brought back through its wound.
import { open } from './browser.mjs';
const [id, out = 'shots/sealed.png', when = 'start', phone, hard = .4, seed = 1, floor = 4] = process.argv.slice(2), touch = phone === 'phone';
const { p, errors, close } = await open({ url: `/site/index.html${process.env.FLAT ? '?flat' : ''}#${id}-${floor}`, w: touch ? 390 : 1440, h: touch ? 844 : 900, dpr: touch ? 2 : 1, touch, wait: 2600 });
console.log(await p.evaluate(async ([id, when, hard, seed]) => {
  const G = (await import(`/site/js/games/${id}.js`)).default, { Rng } = await import('/site/js/lib.js'), e = sand.engine, core = e.cam.place.core, q = G.sealed(new Rng(seed), { hard }), said = [];
  const ctx = k => ({ rng: new Rng(k), v: core.v, now: e.now, level: core.level, sound() {}, say() {} }), show = () => { core.over = G.status(core.s); core.ver++; e.touch(1500); }, settle = () => { for (let i = 0; i < 200 && G.pending?.(core.s) > 0; i++) G.step(core.s, ctx(i)); };
  core.s = q.s; core.v = { pass: core.v.pass }; show();
  let twin = null, before = core.s; if (id === 'pegs') { twin = structuredClone(q.s); G.boon(twin, q.key, ctx(1)); }      // play the line that would win without the peg too many
  if (when !== 'start') for (let k = 0; k < 400 && !G.status(core.s); k++) { let a = G.auto(core.s, new Rng(k)); if (!a && twin) { a = G.auto(twin, new Rng(k)); if (a) G.act(twin, structuredClone(a), ctx(k)); } if (!a || !G.act(core.s, a, ctx(k))) break; settle(); if (when !== 'last' || !G.status(core.s)) before = structuredClone(core.s); }
  if (when === 'last') core.s = before;                                                                       // just before it is lost
  if (when === 'lost' || when === 'back') for (let k = 0; k < 400 && !G.status(core.s); k++) { const r = new Rng(k), l = G.slots(core.s, sand.PAL || { tint: '#24499f', cell: '#24499f', cell2: '#24499f', bg: '#111111', sunk: '#111111', accent: '#dda53a', me: '#ece4d3', foe: '#bb3b25' }, core.v, 0); G.act(core.s, { type: 'tap', slot: G.shut(core.s) && k > 40 ? G.shut(core.s) : r.pick(l).id, x: 500, y: 500 }, ctx(k)); settle(); }
  if (when === 'back') { const w = G.wound(core.s); said.push('wound ' + w, (G.revive || G.boon).call(G, core.s, w, ctx(5))); }
  if (when === 'won') { const k = G.shut(core.s); said.push(G.stake(core.s, k), G.boon(core.s, k, ctx(5))); }
  delete core.v.wave; show(); return JSON.stringify({ key: q.key, shut: G.status(core.s) ? null : G.shut(core.s), status: G.status(core.s), said });
}, [id, when, +hard, +seed]));
await p.waitForTimeout(when === 'lost' ? 3200 : 1700); await p.screenshot({ path: out }); if (errors.length) console.log([...new Set(errors)].join('\n')); await close();
