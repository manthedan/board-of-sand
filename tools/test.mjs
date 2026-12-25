// node tools/test.mjs <id> [...]  Contract tests for games. No browser needed.
import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { Rng, palette, M } from '../site/js/lib.js';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site/js/games');
const J = JSON.stringify, TINTS = Object.values(M);
const mockG = () => new Proxy({ px: .3, globalAlpha: 1 }, {
  get: (t, k) => (k in t ? t[k] : (t[k] = (...a) => { if (a.some(x => typeof x === 'number' && !isFinite(x))) throw Error(`NaN passed to ${String(k)}`); return { width: 10, addColorStop() {} }; })),
  set: (t, k, v) => { if (k === 'globalAlpha' && !(v >= 0 && v <= 1)) throw Error('bad alpha ' + v); if (typeof v === 'string' && /undefined|NaN/.test(v)) throw Error(`bad ${String(k)}: ${v}`); if (v === undefined) throw Error(`undefined ${String(k)}`); t[k] = v; return true; },
});
const ids = process.argv.slice(2); let bad = 0;
for (const id of ids) {
  const G = (await import(pathToFileURL(path.join(dir, id + '.js')))).default;
  const errs = new Map(), err = m => errs.set(m, (errs.get(m) || 0) + 1);
  const ctx = (n, v = {}) => ({ rng: new Rng(n), v, now: n * 100, level: 0, say() {}, sound(x) { if (!['place', 'reply', 'slide', 'turn', 'clear', 'tick', 'no', 'dice', 'drop', 'string'].includes(x)) err('unknown sound ' + x); } });
  for (const k of ['id', 'name', 'age', 'rule', 'boonRule']) if (typeof G[k] !== 'string') err('missing ' + k);
  if (G.id !== id) err('id does not match file name');
  for (const k of ['init', 'near', 'slots', 'base', 'cell', 'face', 'act', 'status', 'boon', 'stake', 'auto']) if (typeof G[k] !== 'function') err('missing ' + k);
  for (const k of ['rule', 'boonRule']) if (/[!—]/.test(G[k])) err(k + ' has ! or em dash');
  const check = (s, where, v = {}) => {
    if (J(JSON.parse(J(s))) !== J(s) || /undefined|null/.test(J(s)) && J(s, (k, x) => { if (x === undefined || (typeof x === 'number' && !isFinite(x))) throw Error('unserialisable state at ' + where + ' key ' + k); return x; }) === '') err('state not JSON at ' + where);
    if (J(s).length > 3500) err('state over 3.5 KB: ' + J(s).length);
    const before = J(s), pal = palette(TINTS[J(s).length % TINTS.length]), sl = G.slots(s, pal, v, 0), seen = new Set();
    if (!sl.length) err('no slots at ' + where);
    for (const k of sl) {
      if (!/^[a-z][a-z0-9]*$/.test(k.id)) err('bad slot id ' + k.id);
      if (seen.has(k.id)) err('duplicate slot id at ' + where + ' ' + k.id); seen.add(k.id);
      if (!/^#[0-9a-f]{6}$/i.test(k.tint)) err('bad tint ' + k.tint); if (typeof k.label !== 'string' || !k.label) err('missing label');
      if (k.m ? k.m.some(x => !isFinite(x)) || k.m[0] * k.m[3] - k.m[1] * k.m[2] <= 0 : ![k.x, k.y, k.s].every(isFinite) || k.s <= 0) err('bad slot geometry at ' + where);
      else if (!k.m && !k.hide && (k.x < -1 || k.y < -1 || k.x + k.s > 1001 || k.y + k.s > 1001)) err('slot outside board at ' + where);
    }
    const g = mockG(); G.base(g, s, pal, v, 0); for (const k of sl) { G.cell(g, s, k, pal, v, 0); G.face(g, s, k, pal, v, 0); const t = G.stake(s, k.id); if (typeof t !== 'string') err('stake must be a string'); } G.over && G.over(g, s, pal, v, 0);
    const st = G.status(s); if (![null, 'won', 'lost', 'draw'].includes(st)) err('bad status ' + st);
    if (J(s) !== before) err('slots/draw/status/stake mutated state');
    return sl;
  };
  const guard = (w, f) => { try { return f(); } catch (e) { err(w + ': ' + (e.stack || e).split('\n').slice(0, 3).join(' | ')); } };
  let tInit = 0, mInit = 0, n = 0, tAuto = 0, mAuto = 0, nAuto = 0, mStep = 0; const rate = {};
  for (const hard of [0, .3, .6, 1]) for (const pure of [false, true]) for (let i = 0; i < 30; i++) guard('init', () => {
    const t = performance.now(), s = G.init(new Rng(i * 7 + 1), { hard, pure }), d = performance.now() - t; tInit += d; n++; if (n > 20) mInit = Math.max(mInit, d);
    if (J(s) !== J(G.init(new Rng(i * 7 + 1), { hard, pure }))) err('init not deterministic');
    if (G.status(s) !== null) err('fresh board already over (hard ' + hard + ')');
    const sl = check(s, 'init'); if (sl.length < 4) err('fewer than 4 slots');
    for (const k of sl) { const c = JSON.parse(J(s)), r = G.boon(c, k.id, ctx(i)); if (typeof r !== 'string' || !r) err('boon must return a sentence'); check(c, 'boon ' + k.id); }
    const q = guard('near', () => G.near(new Rng(i * 13 + 5), { hard, pure }));
    if (q) { if (G.status(q.s) !== null) err('near board already over'); if (!check(q.s, 'near').some(k => k.id === q.home)) err('near home is not a slot'); G.boon(q.s, q.home, ctx(1)); if (G.status(q.s) !== 'won') err('near + boon does not win'); check(q.s, 'near won'); }
  });
  const settle = (s, k, v) => { let c = 0; while (G.pending && !G.status(s) && G.pending(s) > 0 && c++ < 200) { const t = performance.now(); G.step(s, ctx(k * 31 + c, v)); mStep = Math.max(mStep, performance.now() - t); } if (c >= 200) err('pending never ends'); };
  let longest = 0;
  for (const hard of [0, .3, 1]) { let won = 0; const N = 24; for (let i = 0; i < N; i++) guard('auto play', () => {
    const s = G.init(new Rng(900 + i), { hard }), v = {}; let k = 0, idle = 0;
    settle(s, i, v);
    while (!G.status(s) && k++ < 1500 && idle < 40) { const b = J(s), t = performance.now(), a = G.auto(s, new Rng(k + i * 999)), d = performance.now() - t; tAuto += d; mAuto = Math.max(mAuto, d); nAuto++;
      if (J(s) !== b) err('auto mutated state'); if (!a) { if (G.tick) { G.tick(s, 50, ctx(k, v)); idle++; settle(s, k, v); continue; } break; }
      if (!G.act(s, a, ctx(k + i * 77, v))) { idle++; if (!G.tick) { err('act refused auto action ' + J(a)); break; } } else idle = 0; if (G.tick) G.tick(s, 30, ctx(k, v)); settle(s, k + i * 5, v); if (k % 9 === 0) check(s, 'auto play', v); }
    longest = Math.max(longest, k); if (G.status(s) === 'won') won++; check(s, 'end', v); }); rate[hard] = won + '/' + N; if (won < N * (hard < .5 ? .4 : .2)) err(`auto wins only ${won}/${N} at hard ${hard}`); }
  for (let i = 0; i < 40; i++) guard('fuzz', () => {
    const r = new Rng(i + 4242), s = G.init(r, { hard: r.f(), pure: r.chance(.5) }), v = {};
    for (let k = 0; k < 160 && !G.status(s); k++) {
      const sl = G.slots(s, palette(M.lapis), v, 0), c = r.pick(sl), x = r.f() * 1000, y = r.f() * 1000, dir = r.pick(['left', 'right', 'up', 'down']);
      const a = r.pick([{ type: 'tap', slot: c.id, x: c.x ?? x, y: c.y ?? y }, { type: 'tap', slot: null, x, y }, { type: 'swipe', dir, x, y, slot: c.id }, { type: 'key', key: r.pick(['left', 'right', 'up', 'down', 'space', 'enter', 'z', 'x', 'c']) }, { type: 'drag', phase: r.pick(['start', 'move', 'end']), x, y, x0: r.f() * 1000, y0: r.f() * 1000, slot: c.id }, ...(G.press ? [{ type: 'press', x: r.f() * 2000 - 500, y: r.f() * 1600 - 200, slot: null, id: 1 }, { type: 'press', x, y, slot: c.id, id: 2 }] : [])]);
      const b = J(s), done = G.act(s, a, ctx(k * 3 + i, v)); if (!done && J(s) !== b) err('act returned false but changed state (' + a.type + ')');
      if (G.tick && !G.status(s)) G.tick(s, 40, ctx(k, v)); settle(s, k, v);
      if (r.chance(.04) && !G.status(s)) { const t = G.boon(s, r.pick(G.slots(s, palette(M.lapis), v, 0)).id, ctx(k, v)); if (typeof t !== 'string' || !t) err('boon must return a sentence'); }
      if (k % 7 === 0) check(s, 'fuzz', v);
    }
  });
  /* ---------- between floors: boards that need a win from inside, and boards that come back from the dead ---------- */
  const later = (s, k, v = {}, n = 40) => { const r = new Rng(k); for (let i = 0; i < n && !G.status(s); i++) { const a = r.chance(.5) ? G.auto(s, new Rng(k + i)) : { type: 'tap', slot: r.pick(G.slots(s, palette(M.lapis), v, 0)).id, x: 500, y: 500 }; if (a) G.act(s, a, ctx(k + i, v)); if (G.tick && !G.status(s)) G.tick(s, 40, ctx(k + i, v)); settle(s, k + i, v); } };
  let nSealed = 0, nLost = 0, mShut = 0; const kinds = {};
  const shut = s => { const b = J(s), t = performance.now(), x = G.shut(s); mShut = Math.max(mShut, performance.now() - t); if (J(s) !== b) err('shut mutated state'); if (x !== null && !G.slots(s, palette(M.lapis), {}, 0).some(k => k.id === x && !k.hide)) err('shut points to no cell: ' + x); return x; };
  const opens = (s, x, w) => { const c = JSON.parse(J(s)), t = G.boon(c, x, ctx(7)); if (typeof t !== 'string' || !t) err('boon must return a sentence'); if (G.status(c) !== 'won' && G.shut(c) !== null) err(w + ': a win inside the cell shut() names does not open the board'); };
  if (G.shut) for (const hard of [0, .3, .6, 1]) for (let i = 0; i < 20; i++) guard('shut', () => { const s = G.init(new Rng(i * 17 + 3), { hard }); if (shut(s) !== null) err('a fresh board from init is shut (hard ' + hard + ')'); later(s, i * 71 + 9, {}, 12); if (!G.status(s)) { const x = shut(s); if (x) opens(s, x, 'in play'); } });
  if (G.sealed) for (const hard of [.2, .4, .7, 1]) for (const pure of [false, true]) for (let i = 0; i < 25; i++) guard('sealed', () => {
    const t0 = performance.now(), q = G.sealed(new Rng(i * 29 + 11), { hard, pure }), ms = performance.now() - t0; nSealed++; if (ms > 60) err(`sealed slow: over 60 ms`); if (J(q) !== J(G.sealed(new Rng(i * 29 + 11), { hard, pure }))) err('sealed not deterministic');
    if (G.status(q.s) !== null) err('a sealed board is over'); if (!check(q.s, 'sealed').some(k => k.id === q.key && !k.hide)) err('sealed key is no cell'); const x = shut(q.s); if (!x) err('a sealed board is not shut'); opens(q.s, q.key, 'sealed'); if (x) opens(q.s, x, 'sealed');
    const s = JSON.parse(J(q.s)); later(s, i * 13 + 5, {}, 150); if (G.status(s) === 'won') err('a sealed board was won from its own floor'); else if (!G.status(s) && !shut(s)) err('a sealed board opened by itself');
    G.boon(q.s, q.key, ctx(3)); const v = {}; settle(q.s, i, v); for (let k = 0, idle = 0; k < 1500 && !G.status(q.s) && idle < 40; k++) { const a = G.auto(q.s, new Rng(k + i)); if (!a || !G.act(q.s, a, ctx(k, v))) idle++; settle(q.s, k, v); } kinds[G.status(q.s)] = (kinds[G.status(q.s)] || 0) + 1;
  });
  if (G.sealed && !(kinds.won > nSealed * .7)) err(`after its win from inside, a sealed board is won by auto only ${kinds.won || 0}/${nSealed}`);
  for (let i = 0; i < 260 && nLost < 60; i++) guard('lost', () => {
    const r = new Rng(i * 37 + 1), s = G.init(r, { hard: r.f() }), v = {}; for (let k = 0; k < 400 && !G.status(s); k++) { const sl = G.slots(s, palette(M.lapis), v, 0), c = r.pick(sl), a = r.chance(.12) ? G.auto(s, new Rng(k)) : r.chance(.3) ? { type: 'swipe', dir: r.pick(['left', 'right', 'up', 'down']), x: 500, y: 500, slot: c.id } : { type: 'tap', slot: c.id, x: c.x ?? 500, y: c.y ?? 500 }; if (a) G.act(s, a, ctx(k, v)); if (G.tick && !G.status(s)) G.tick(s, 60, ctx(k, v)); settle(s, k, v); }
    const st = G.status(s); if (st !== 'lost' && st !== 'draw') return; nLost++; if (!G.wound) return err('can be lost, but has no wound()'); const b = J(s), x = G.wound(s); if (J(s) !== b) err('wound mutated state'); const sl = G.slots(s, palette(M.lapis), {}, 0).filter(k => !k.hide); if (!sl.some(k => k.id === x)) err('wound points to no cell: ' + x);
    for (const k of sl) { const c = JSON.parse(b), w = {}, t = (G.revive || G.boon).call(G, c, k.id, ctx(i, w)); if (typeof t !== 'string' || !t) err('revive must return a sentence'); const now = G.status(c); if (now === 'lost' || now === 'draw') { err(`a ${st} board is still ${now} after a win inside ${k.id === x ? 'its wound' : 'a cell'}`); continue; } check(c, 'revived', w); if (now) { err(`a ${st} board is won by the rescue itself`); continue; } settle(c, i, w); if (G.status(c) === 'lost' && k.id === x) err('revived, and lost again before the player could move'); later(c, i + 5, w, 6); }
  });
  if (mShut > 25) err(`shut worst ${mShut.toFixed(0)} ms`);
  if (tInit / n > 4) err(`init slow: ${(tInit / n).toFixed(1)} ms average`); if (mInit > 40) err(`init worst ${mInit.toFixed(0)} ms`);
  if (tAuto / nAuto > (G.ambient === false ? 80 : 10)) err(`auto slow: ${(tAuto / nAuto).toFixed(1)} ms average`); if (mStep > 150) err(`step worst ${mStep.toFixed(0)} ms`);
  console.log(`${errs.size ? 'FAIL' : 'ok  '} ${id}: init ${(tInit / n).toFixed(2)}/${mInit.toFixed(1)} ms, auto ${(tAuto / nAuto).toFixed(2)}/${mAuto.toFixed(1)} ms, step worst ${mStep.toFixed(1)} ms, auto wins ${J(rate)}, longest ${longest} actions${nSealed ? `, ${nSealed} sealed ${J(kinds)}` : ''}${nLost ? `, ${nLost} lost` : ''}`);
  for (const [m, c] of errs) console.log(`   ${c} x ${m}`); if (errs.size) bad = 1;
}
process.exit(bad);
