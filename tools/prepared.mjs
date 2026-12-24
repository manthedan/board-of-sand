// Work done once and used many times must never outlive what it was made for. Here everything prepared is asked again from scratch, on the way from one state to another and back (A, B, A).
// node --no-warnings tools/prepared.mjs [site path]
//   labyrinths: the plan kept for the maze at hand, against the same maze under another name, for which nothing is kept
//   cubes: the table of resting places, against each place worked out alone, while layers turn, are held, or stones are lifted
//   colours: mixed and shaded, asked in the same order of a version that keeps nothing by the raw number
//   pictures: what the pen writes down, against the same calls written down one number at a time
import { open } from './browser.mjs'; const [site = '/site/index.html'] = process.argv.slice(2), root = site.replace(/index\.html.*$/, '');
const { p, close, errors } = await open({ url: site + '#mixed-6-c0', w: 390, h: 844, dpr: 1, touch: true, wait: 4500 });
const out = await p.evaluate(async root => {
  const load = f => import(new URL(root + 'js/' + f, location.href).href), { Rng, M, palette } = await load('lib.js'), out = {}, J = JSON.stringify, clone = x => JSON.parse(J(x));
  const tally = name => { const t = out[name] = { asked: 0, wrong: 0, first: null }; return (what, a, b) => { t.asked++; if (a !== b) { t.wrong++; t.first ??= `${what}: ${String(a).slice(0, 160)} | ${String(b).slice(0, 160)}`; } }; };
  { // labyrinths
    const G = (await load('games/maze.js')).default, is = tally('labyrinths'), pal = palette(M.lapis);
    const ask = s => J([G.status(s), G.auto(s), G.shut(s), G.slots(s, pal, {}).map(k => [k.id, k.label, k.tint, k.hide]), G.slots(s, pal, {}).slice(0, 12).map(k => G.stake(s, k.id))]);
    for (let n = 0; n < 160; n++) { const rng = new Rng(n * 7 + 1), hard = n % 8 / 7, ctx = { rng, v: {}, now: 0, level: 0, say() {}, sound() {} }, d = n % 5 === 4 && G.sealed(rng, { hard }), s = d ? d.s : G.init(rng, { hard }), A = clone(s), was = ask(s); is('fresh ' + n, was, ask(clone(s)));
      for (let i = 0; i < 40 && !G.status(s); i++) { const a = i % 7 === 5 ? { type: 'swipe', dir: rng.pick(['left', 'right', 'up', 'down']) } : G.auto(s); if (a) { G.act(s, a, ctx); for (let k = 0; k < 60 && G.pending(s); k++) G.step(s, ctx); } else { const k = s.keys[0]; if (!k) break; ctx.v = {}; G.boon(s, 'r' + k[0], ctx); } is(`maze ${n}, step ${i}`, ask(s), ask(clone(s))); }
      Object.assign(s, clone(A)); is('back again ' + n, ask(s), was); s.doors.length && (s.doors = s.doors.slice(1), is('a door less ' + n, ask(s), ask(clone(s)))); } }
  { // cubes
    const G = (await load('games/cube.js')).default, is = tally('cubes'), e = sand.engine, h = e.hint; e.hint = null; const alone = (k, s, v) => { const m = G.slot3(null, k, null, s, v); return m && m.elements.join(); }, kept = (k, s, v) => { const m = G.seat3(k, s, v); return m && Array.from(m).join(); };
    if (G.seat3) for (let n = 0; n < 60; n++) { const pure = n % 2 === 0, rng = new Rng(n + 5), s = G.init(rng, { hard: n % 6 / 5, pure, law: e.world.law }), v = {}, ctx = { rng, v, now: e.now, level: 0, say() {}, sound() {} }, all = () => G.slots(s, palette(M.lapis), {}), look = w => { let j = ''; for (const k of all()) { const a = kept(k, s, v); is(`${pure ? 'cubes' : 'cube'} ${n}, ${w}, ${k.id}`, a, alone(k, s, v)); j += a; } return j; };
      const A = look('dealt'); for (let i = 0; i < 6; i++) { const m = s.m, w = G.auto(s); if (!w) break; G.act(s, { type: 'key', turn: w.turn }, ctx); if (v.tw) look('turning'); v.tw = null; const B = look('turned'); const back = s.m; s.m = m; if (i === 0) is('back again', look('turned back'), A); s.m = back; is('and forth', look('forth'), B); }
      v.orb = { y: .4, p: .2, t: e.now }; look('looked round'); v.orb = null; look('at rest'); }
    e.hint = h; }
  // the same module, with something in it changed: what follows is asked of both
  const other = async (f, ...subs) => { let t = await (await fetch(new URL(root + 'js/' + f, location.href))).text(); for (const [a, b] of subs) { if (!t.includes(a)) throw Error('not found in ' + f + ': ' + a); t = t.replace(a, b); } t = t.replace(/from '(\.[^']+)'/g, (_, u) => `from '${new URL(u, new URL(root + 'js/' + f, location.href)).href}'`); return import(URL.createObjectURL(new Blob([t], { type: 'text/javascript' }))); };
  { // colours: whoever comes first within a thousandth decides, until 20000 answers are kept
    const is = tally('colours'), plain = await other('lib.js', ['return l.get(t) || kept(l, t, mixed(a, b, t))', 'return mixed(a, b, t)'], ['return l.get(d) || kept(l, d, shaded(c, d))', 'return shaded(c, d)']), mine = await other('lib.js', ['const memoMix', 'const memoMix']), rng = new Rng(3), hexes = [...Object.values(M)];
    for (let i = 0; i < 12e4; i++) { const a = rng.pick(hexes), b = rng.pick(hexes), t = rng.int(4000) / 3997, x = i % 3 ? mine.mix(a, b, t) : mine.shade(a, t - .5), y = i % 3 ? plain.mix(a, b, t) : plain.shade(a, t - .5); is('colour ' + i, x, y); if (hexes.length < 60) hexes.push(x); } }
  { // pictures: every stroke by its own writer, against the one that looks at each number in turn
    const is = tally('pictures'), { Pen, DO, SET } = await other('stage/painter.js', ['class Pen {', 'export { Pen, DO, SET };\nclass Pen {']), rng = new Rng(9), a = new Pen(), b = new Pen(), n = () => rng.f() * 1000 - 200;
    const shapes = { save: [0], restore: [0], fill: [0, 'evenodd'], clip: [0, 'evenodd'], stroke: [0], beginPath: [0], closePath: [0], rotate: [1], moveTo: [2], lineTo: [2], translate: [2], scale: [2], quadraticCurveTo: [4], rect: [4], fillRect: [4], strokeRect: [4], clearRect: [4], setTransform: [6], bezierCurveTo: [6], arc: [5, 'back'], arcTo: [5], ellipse: [7], roundRect: [5, 'corners'], fillText: [3], strokeText: [3], setLineDash: ['dash'] }, missing = DO.filter(d => !shapes[d]); if (missing.length) throw Error('no shape for ' + missing);
    for (let r = 0; r < 40; r++) { a.start(); b.start(); for (let i = 0; i < 3000; i++) { if (rng.f() < .25) { const k = rng.int(SET.length), x = SET[k] === 'globalAlpha' ? rng.f() : rng.f() < .5 && !/width|size|offset|limit/i.test(SET[k]) ? '#' + rng.int(1e5).toString(16) : n(); a[SET[k]] = x; b.put(64 + k, [x]); continue; }
        const k = rng.int(DO.length), w = rng.pick(shapes[DO[k]]), args = w === 'evenodd' ? [w] : w === 'back' ? [n(), n(), n(), n(), n(), true] : w === 'corners' ? [n(), n(), n(), n(), [n(), n(), n(), n()]] : w === 'dash' ? [[n(), n()]] : /Text/.test(DO[k]) ? ['Ur ' + rng.int(9), n(), n()] : Array.from({ length: w }, n); a[DO[k]](...args); b.put(k, args); }
      is('length ' + r, a.end, b.end); is('words ' + r, J(a.words), J(b.words)); let same = 1; for (let i = 0; i < a.end; i++) if (!Object.is(a.n[i], b.n[i])) { same = 'not at ' + i; break; } is('numbers ' + r, same, 1); } }
  return out;
}, root);
let bad = errors.length; for (const [k, t] of Object.entries(out)) { bad += t.wrong; console.log(`${k}: asked ${t.asked} times, ${t.wrong} wrong${t.first ? '; first ' + t.first : ''}`); }
console.log(bad ? 'NOT ok' : 'ok', errors[0] || ''); await close(); process.exit(bad ? 1 : 0);
