// The laws of the labyrinth, tried on the real code at every moment. node --experimental-vm-modules tools/laws.mjs [deep] [law ...]
import { Page, Storage, GAMES } from './laws/page.mjs';
import { palette, M } from '../site/js/lib.js'; const PAL = palette(M.lapis);
const args = process.argv.slice(2), deep = args.includes('deep'), only = args[0] === 'again' ? ['restless'] : args.filter(a => a !== 'deep'), KEY = 'board-of-sand-1', J = JSON.stringify;
// Every move a win makes is written into the board that receives it, so the ledger is saved, lost and restored together with the board.
for (const g of Object.values(GAMES)) { const boon = g.boon; g.boon = (s, slot, ctx) => { const r = boon.call(g, s, slot, ctx); (s.ledger ||= []).push(slot); return r; }; const revive = g.revive; if (revive) g.revive = (s, slot, ctx) => { const n = s.ledger?.length || 0, r = revive.call(g, s, slot, ctx); if ((s.ledger?.length || 0) === n) (s.ledger ||= []).push(slot); return r; }; }
if (deep && !only.length) { const { spawnSync } = await import('node:child_process'); let bad = 0; for (const l of ['opening', 'play', 'liveness', 'places', 'restore', 'two pages', 'while', 'damaged', 'full', 'restless']) bad |= spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'deep', l], { stdio: 'inherit' }).status; process.exit(bad ? 1 : 0); }      // pages are not given back until the process ends
const results = []; let checked = 0;
async function law(name, scope, f) {
  if (only.length && !only.some(o => o === 'play' ? name === 'delivery: play' : name.includes(o))) return; const t = Date.now(), broken = []; checked = 0;
  const no = (what, how) => { if (broken.length < 400) broken.push({ what, how }); }; await f(no);
  const kinds = new Map(); for (const b of broken) { const k = b.what.replace(/\d+/g, '#'); kinds.set(k, [...(kinds.get(k) || []), b]); }
  console.log(`${broken.length ? 'BROKEN' : 'holds '} ${name}  (${scope}; ${checked} checks, ${((Date.now() - t) / 1000).toFixed(1)} s)`);
  for (const [, b] of kinds) { b.sort((x, y) => String(x.how).length - String(y.how).length); console.log(`   ${b.length} x ${b[0].what}\n      shortest: ${b[0].how}`); } results.push([name, broken.length]);
}
const save = s => JSON.parse(s.getItem(KEY) || '{}'), boards = (s, l = 'mixed') => save(s).worlds?.[l]?.boards || {}, errs = (p, no, how) => { for (const e of p.errors) no('error: ' + e.split('\n').slice(0, 2).join(' ').slice(0, 160), how); };

/** Every won board has made its one move on the board around it (unless that board was already over). */
function delivered(page, no, how) {
  for (const [law, w] of [[page.world.law, page.world]]) for (const c of w.cores.values()) {
    if (c.over !== 'won' || !c.touched) continue; const { core: u, slot } = w.parent(c), own = !c.addr.includes('-'), n = (u.s.ledger || []).filter(x => (own ? w.cores.get(`${u.addr}-${x}`)?.over !== 'won' : x === slot)).length; checked++;      // a board of the spine may have been moved to another cell since
    if (n > 1) no(`${c.type} won once, moved ${n} times`, how + ` (${law}-${c.addr})`); if (n === 0 && !(u.over && u.over !== 'won' && !GAMES[u.type].wound) && !(u.over === 'won' && (u.s.ledger || []).length)) no('a win never became a move', how + ` (${law}-${c.addr} in ${u.type})`);
  }
}
/** Every board won is counted once. (Only where nothing was dealt again.) */
function counted(page, no, how) { const won = Object.values(page.mem.worlds).flatMap(w => Object.values(w.boards)).filter(b => b.over === 'won').length, n = Object.values(page.mem.wins).reduce((a, b) => a + b, 0); checked++; if (n !== won) no(`${won} boards won, ${n} counted`, how); }
const lit = p => p.until(() => !p.doc.body.classList.contains('dark'));

/* ---------- 1. a win becomes exactly one move, whatever happens to the page ---------- */
await law('delivery: opening', `the page closed or killed at every ${deep ? 25 : 200} ms of the opening, then opened again`, async no => {
  const full = await Page.open(); await lit(full); await full.run(300); full.hint(); const t0 = full.t; await full.until(() => full.mem.begun && full.quiet, 60000); const T = full.t - t0 + 1500;
  for (let ms = 0; ms <= T; ms += deep ? 25 : 200) for (const polite of [true, false]) {
    const how = `win the first board, ${polite ? 'close' : 'kill'} the page after ${ms} ms, open it`, a = await Page.open(); await lit(a); await a.run(300); a.hint(); await a.run(ms); const b = await Page.open({ storage: a.close(polite), hash: a.location.hash }); await lit(b); checked++;
    // a player who does what they are told: takes the hint when one is shown, else taps the board
    let idle = 0; const ok = await b.until(() => { if (b.quiet && !b.mem.begun && b.at.level >= b.world.land && ++idle === 40) no('at the end of the opening, but still told to finish the line', how); if (b.quiet && !b.mem.begun && b.e.hint) b.call(() => b.e.play(b.e.hint.a)); return b.mem.begun && b.quiet && b.at.level >= b.world.land; }, 45000, 50);
    if (!ok) no('the opening never ends', how + ` -> board ${b.at.addr} ${b.at.type} ${b.at.over}`); else { await b.run(1500, 50); delivered(b, no, how); b.close(); counted(b, no, how); if (b.e.lock) no('locked for ever', how); } errs(b, no, how);
  }
  for (let ms = 0; ms <= T; ms += deep ? 50 : 200) { const how = `win the first board, and after ${ms} ms follow an address`, a = await Page.open(); await lit(a); await a.run(300); a.hint(); await a.run(ms); a.go('#mixed-9'); await a.run(1500); await a.until(() => a.quiet, 60000, 50); checked++; if (a.at.addr !== '9') no('carried off from where you went', how); if (!a.mem.begun) no('past the opening, but still told to finish the line', how); errs(a, no, how); }
  { const a = await Page.open(); await lit(a); await a.run(300); a.hint(); await a.run(300); const m = save(a.close()); for (const b of Object.values(m.worlds.mixed.boards)) { delete b.owed; delete b.t; delete b.home; } const b = await Page.open({ storage: new Storage({ [KEY]: J(m) }), hash: '' }); await lit(b); checked++; if (!await b.until(() => b.mem.begun && b.quiet, 45000, 50)) no('the opening never ends', 'come back to a save the first version left in the middle of a win'); }
});
/** A board, one hint from won, at an address. */
async function brink(o, addr) {
  const p = await Page.open(o); await lit(p); await p.run(200); const c = p.at; for (let i = 0; i < 900 && !c.over; i++) { const keep = J(c.s), a = c.game.auto(c.s, p.e.ctx(c, true).rng); if (a) { const s = JSON.parse(keep), x = { ...p.e.ctx(c, true), v: {} }; c.game.act(s, a, x); for (let k = 0; k < 60 && c.game.pending?.(s) && !c.game.status(s); k++) c.game.step(s, x); if (c.game.status(s) === 'won') { p.last = a; return p; } } p.hint(); await p.run(100, 25); if (c !== p.at) break; }
  return c.over ? null : p;
}
const places = deep ? ['mixed-6', 'mixed-9', 'lights-7', 'cube-5', 'hanoi-4-d1', 'mixed-7-c4'] : ['mixed-6', 'lights-7'];
await law('delivery: play', `the page closed or killed at every moment after a win at ${places.join(', ')}`, async no => {
  for (const hash of places) { const a0 = await brink({ hash: '#' + hash }); if (!a0) { console.log('   (no brink at ' + hash + ')'); continue; } const store = a0.close();
    const full = await Page.open({ storage: store.copy(), hash: '#' + hash }); await lit(full); await full.run(100); const t0 = full.t; full.call(() => full.e.play(full.at.game.auto(full.at.s, full.e.ctx(full.at, true).rng))); await full.run(500); await full.until(() => full.quiet, 60000); const T = full.t - t0 + 1000;
    for (let ms = 0; ms <= T; ms += deep ? 50 : 150) for (const [polite, to] of [[true], [false], [false, '#mixed-12']]) {
      const how = `win ${hash}, ${polite ? 'close' : 'kill'} the page after ${ms} ms, open ${to || 'it'}`, a = await Page.open({ storage: store.copy(), hash: '#' + hash }); await lit(a); await a.run(100); a.hint(); await a.run(ms); const b = await Page.open({ storage: a.close(polite), hash: to || a.location.hash }); await lit(b); await b.run(800); if (!await b.until(() => b.quiet, 60000, 50)) no('locked for ever', how); if (to && b.at.addr !== '12') no('carried off from where you went', how); delivered(b, no, how); b.close(); counted(b, no, how); errs(b, no, how);
    } }
});
/* ---------- 2. nothing locks the board for ever ---------- */
await law('liveness: interruptions', 'every way of going elsewhere, at every moment of a win', async no => {
  const a0 = await brink({ hash: '#lights-7' }), store = a0.close(), ways = { 'press Back to an old address': p => p.go('#mixed-9'), 'choose another world in the Atlas': p => p.call(() => p.global.sand.enter('cube')), 'climb by the thread': p => p.call(() => p.el('thread').kids.find(k => k.kids[0]?.onclick)?.kids[0].onclick()), 'press every button': p => ['climb', 'fall', 'hint', 'deal'].forEach(b => p.press(b)), 'scroll': p => { for (let i = 0; i < 5; i++) p.wheel(300); }, 'press keys': p => ['Escape', 'e', 'Enter', 'r', 'h'].forEach(k => p.key(k)) };
  for (const [name, f] of Object.entries(ways)) for (let ms = 0; ms <= 4500; ms += deep ? 50 : 150) {
    const how = `win lights-7, after ${ms} ms ${name}`, p = await Page.open({ storage: store.copy(), hash: '#lights-7' }); await lit(p); await p.run(100); p.hint(); await p.run(ms); f(p); await p.run(400); checked++;
    if (!await p.until(() => p.quiet, 60000, 50)) { no('locked for ever', how); continue; } if (name.startsWith('press Back') && p.at.addr !== '9') no('carried off from where you went', how + ` -> ${p.at.addr}`); p.press('climb'); await p.run(200); const moving = !p.quiet; await p.until(() => p.quiet, 20000, 50); if (!moving) no('the camera no longer answers', how);
    if (p.world.law !== 'lights') { p.call(() => p.global.sand.enter('lights')); await p.run(600); await p.until(() => p.quiet, 60000, 50); } delivered(p, no, how); errs(p, no, how);
  }
});
/* ---------- 3. an address is a place: the same board for everyone, always ---------- */
await law('places', 'random walks through young and pruned worlds, compared with a world that has just begun', async no => {
  const p = await Page.open({ hash: '#mixed-9' }), W = p.world.constructor, R = n => { let r = n * 7919 + 1; return () => (r = (r * 48271) % 2147483647) / 2147483647; };
  for (let seed = 1; seed <= (deep ? 60 : 12); seed++) { const r = R(seed), mk = saved => new W({ seed: 'ur', law: 'mixed', intro: ['tictactoe', '2048', 'tetris', 'cube', 'chess', 'ur'], landing: 'lights', saved }), w = mk({}), pick = a => a[Math.floor(r() * a.length)], ids = c => c.game.slots(c.s, { ...PAL }, c.v).filter(k => !k.hide).map(k => k.id);
    let c = w.core(String(7 + Math.floor(r() * 4))); const seen = new Map();
    for (let i = 0; i < (deep ? 1500 : 500); i++) {
      if (r() < .45 && c.addr.split('-').length < 12) { const s = pick(ids(c)), k = w.child(c, s); if (!w.loopAt(c, s)) { const u = w.parent(k); checked++; if (u.core !== c) no('out of a cell is not the board you came from', `seed ${seed} step ${i}: ${c.addr} in ${s}`); } c = k; } else if (r() < .8) { c = w.parent(c).core; }
      else { c.touched = true; c.seen = Math.max(c.seen, i); }
      if (r() < .3) for (const s of ids(c)) w.child(c, s); c.seen = Math.max(c.seen, i + 1); const inside = [c]; while (inside.at(-1).addr.includes('-')) inside.push(w.parent(inside.at(-1)).core); w.prune([c], 120); for (const x of inside) if (w.cores.get(x.addr) !== x) no('the board around you was forgotten', `seed ${seed} step ${i}: ${x.addr} around ${c.addr}`);
      const was = seen.get(c.addr); if (was && was.type !== c.type) no('a board changed its game', `seed ${seed} step ${i}: ${c.addr} was ${was.type}, is ${c.type}`); if (!was) seen.set(c.addr, { type: c.type }); checked++;
    }
    const w2 = mk({}); for (const [a, { type }] of seen) { let d = null; try { d = w2.core(a); } catch (e) { no('error ' + e.message, a); continue; } checked++; if (d.type !== type) no('an address leads to different games', `${a}: ${type} on the way, ${d.type} from outside`); }
  }
});
/* ---------- 4. what you have done is still done ---------- */
await law('memory: restore', 'play, then open the page again: every touched board, and where each board sits, is as it was', async no => {
  for (const id of Object.keys(GAMES)) for (const n of deep ? [3, 6, 9, 14, 20] : [3, 6]) { const how = `play ${id}-${n}, open again`, p = await Page.open({ hash: `#${id}-${n}`, random: n + 3 }); await lit(p); const c = p.at; let r = n;
    for (let i = 0; i < 60 && !c.over; i++) { r = (r * 48271 + 11) % 2147483647; if (r % 3) p.hint(); else p.tap(p.slots()[r % p.slots().length]); if (i % 6 === 5) p.world.parent(p.world.core(String(n - 1))); await p.run(120, 40); if (p.at !== c) break; } await p.until(() => p.quiet && !p.e.busy(p.at), 60000, 50); await p.run(1500, 50); await p.until(() => p.quiet && !p.e.busy(p.at), 60000, 50); const home = m => { try { return p.world.parent(p.world.core(String(m))).slot; } catch (e) { return 'error ' + e.message; } }, homes = [n - 1, n, n + 1].filter(x => x >= 0).map(x => [x, home(x)]), old = Object.fromEntries([...p.world.cores.values()].filter(x => x.touched).map(x => [x.addr, J([x.s, x.over, x.deal, x.n])]));
    const at = p.at.addr, q = await Page.open({ storage: p.close(), hash: p.location.hash }); await lit(q); checked++; if (q.at.addr !== at) no('you are somewhere else', how + `: ${at} -> ${q.at.addr}`);
    for (const [a, s] of Object.entries(old)) { const d = q.world.core(a); checked++; if (J([d.s, d.over, d.deal, d.n]) !== s) no('a board is not as you left it', how + ' ' + a); }
    for (const [m, s] of homes) { const { slot } = q.world.parent(q.world.core(String(m))); checked++; if (slot !== s) no('a board has moved to another cell', how + `: board ${m} sat in ${s}, now in ${slot}`); } errs(p, no, how); errs(q, no, how); }
});
await law('memory: two pages', 'two tabs open on one labyrinth, playing in turns', async no => {
  const store = new Storage(), a = await Page.open({ storage: store, hash: '#mixed-6' }), b = await Page.open({ storage: store, hash: '#mixed-9', at: 1.7e12 + 5000 }); await lit(a); await lit(b); const c = a.at; await a.solve(); await a.until(() => a.quiet, 60000, 50); await a.run(1500); const wins = a.mem.wins[c.type]; b.hint(); await b.run(1500); b.close(); a.close(); const s = boards(store); checked += 3;
  if (s['6']?.over !== 'won') no('one tab forgot what the other had won', 'win mixed-6 in tab A, make a move at mixed-9 in tab B, close B, close A'); if (!s['9']) no('one tab forgot the other tab\'s move', 'same, board 9'); if (!(save(store).wins?.[c.type] >= wins)) no('the count of wins went down', 'same');
  const x = new Storage(), p = await Page.open({ storage: x, hash: '#mixed-6' }), q = await Page.open({ storage: x, hash: '#mixed-9' }); await lit(p); await lit(q); await p.solve(); await p.until(() => p.quiet, 60000, 50); p.close(); q.hint(); await q.run(1000); q.close(); checked++; if (boards(x)['6']?.over !== 'won') no('one tab forgot what the other had won', 'win mixed-6 in tab A and close it, then move in tab B, which was already open');
});
await law('memory: while you play', 'a game that never rests is still saved every few seconds', async no => {
  for (const id of ['snake', 'tetris']) { const p = await Page.open({ hash: `#${id}-6` }); await lit(p); let last = 0, worst = 0; const set = p.storage.setItem.bind(p.storage); p.storage.setItem = (k, v) => { worst = Math.max(worst, p.t - last); last = p.t; set(k, v); }; last = p.t; const t = p.t; for (let i = 0; i < 200 && !p.at.over; i++) { p.hint(); await p.run(100); } worst = Math.max(worst, p.t - last); checked++; if (p.t - t > 4000 && worst > 3000) no(`${(worst / 1000).toFixed(0)} s of play unsaved`, `play ${id}-6 without a pause for ${((p.t - t) / 1000).toFixed(0)} s, then the battery dies`); }
});
await law('memory: damaged', 'a saved board with any one part missing or wrong, and storage that refuses', async no => {
  for (const id of Object.keys(GAMES)) { let p = await Page.open({ hash: `#${id}-6` }); if (p.e.shut?.(p.at)) { p.close(); p = await Page.open({ hash: `#${id}-5` }); } await lit(p); for (let i = 0; i < 6; i++) { p.hint(); await p.run(150, 50); } for (const x of p.slots()) { if (p.at.touched) break; p.tap(x); await p.run(150, 50); } await p.until(() => p.quiet, 30000, 50); await p.run(1000, 50); const good = save(p.close()), at = good.worlds[id].at, s = good.worlds[id].boards[at]?.s; if (!s) { no('played, but nothing was saved', id); continue; }
    for (const k of Object.keys(s).filter(k => k !== 'ledger')) for (const [how, bad] of [['missing', undefined], ['null', null], ['a word', 'x']]) { if (!deep && how !== 'missing') continue; const m = structuredClone(good); m.worlds[id].boards[at].s[k] = bad; const what = `${id}: saved "${k}" is ${how}`; let q; checked++;
      try { q = await Page.open({ storage: new Storage({ [KEY]: J(m) }), hash: `#${id}-${at}` }); } catch (e) { no('the page will not open', what + ': ' + e.message); continue; } await lit(q); await q.run(400, 50); let hurt = q.errors.length; try { const c = q.at; c.game.slots(c.s, PAL, c.v); for (const x of q.slots()) c.game.stake(c.s, x); } catch (e) { hurt = e.message; } if (hurt) no('a board that cannot be drawn', what + ': ' + (q.errors[0] || hurt).split('\n')[0]); } }
  for (const junk of ['', 'null', '[]', '{"worlds":null}', '{"worlds":{"mixed":null},"wins":null}', '{"law":"nonsense","begun":true}', '{"worlds":{"mixed":{"at":"6-zz-q","boards":null}},"begun":true}', '{oops']) { checked++; try { const p = await Page.open({ storage: new Storage({ [KEY]: junk }) }); await lit(p); await p.run(500); if (p.errors.length) no('error on odd storage', junk + ' ' + p.errors[0].split('\n')[0]); } catch (e) { no('the page will not open', 'storage holds ' + junk + ': ' + e.message); } }
  const s = new Storage(); s.refuse = true; const p = await Page.open({ storage: s, hash: '#mixed-6' }); await lit(p); await p.solve(); await p.until(() => p.quiet, 60000, 50); checked++; if (!s.hits) no('storage never refused', 'harness'); errs(p, no, 'storage refuses');
});
await law('memory: full', 'storage with room for only so many boards: the newest are kept, and nothing owed is dropped', async no => {
  const s = new Storage(), set = s.setItem.bind(s), room = 6000; let turned = 0; s.setItem = (k, v) => { if (v.length > room) { turned++; throw Error('QuotaExceededError'); } set(k, v); };
  const o = await brink({ storage: s, hash: '#lights-7' }); o.hint(); await o.run(300); o.close(); if (!boards(s, 'lights')['7']?.owed) no('nothing was owed', 'harness');      // a win cut short in another world, long ago
  const p = await Page.open({ storage: s, hash: '#mixed-7' }); await lit(p);
  for (let i = 0; i < (deep ? 160 : 50); i++) { p.go('#mixed-' + (8 + i)); await p.run(300, 50); p.hint(); await p.run(900, 50); await p.until(() => p.quiet, 60000, 50); const at = String(8 + i); if (!p.world.cores.get(at).touched) continue; await p.run(3000, 100); checked++; if (!boards(s)[at]) no('the board you just played was not saved', `board ${i + 1} of a full storage`); if (!boards(s, 'lights')['7']?.owed) { no('an owed move was forgotten', `win lights-7, crash, play ${i + 1} boards elsewhere with a full storage`); break; } }
  checked++; if (!turned) no('storage was never full', 'harness'); errs(p, no, 'storage is full');
});
/* ---------- 5. a restless visitor, with the shortest way back to every fault ---------- */
const A = { hint: p => p.hint(), tap: (p, n) => { const s = p.slots(); p.tap(s[n % s.length]); }, climb: p => p.press('climb'), fall: (p, n) => { const s = p.slots(); p.press('fall'); p.tap(s[n % s.length]); }, in: (p, n) => { const s = p.slots(); for (let i = 0; i < 8; i++) p.wheel(-90, s[n % s.length]); }, out: p => { for (let i = 0; i < 8; i++) p.wheel(90); }, deal: p => p.press('deal'), solve: async p => { await p.solve(80); }, key: (p, n) => p.key(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'e', 'h', 'r'][n % 10]), world: (p, n) => p.call(() => p.global.sand.enter(['mixed', 'cube', 'lights'][n % 3])), find: p => { p.press('atlas'); p.press('book-close'); p.call(() => p.el('thread').kids.find(k => k.kids[0]?.onclick)?.kids[0].onclick()); }, wait: () => {}, reload: 1, crash: 1 };
async function visit(steps, loud) {
  let p = await Page.open({ hash: '#mixed-7' }); await lit(p); const bad = [];
  const look = i => { const e = p.e, c = e.cam, w = p.world, no = (x, y = '') => bad.push([x, i, y]);
    if (![c.t, c.goal].every(isFinite) || c.t < -.01 || c.t > 1.01) no('the camera left its rail'); if (!c.place?.core?.s) no('nowhere');
    let q = c.place; for (let k = 0; k < 40 && q; k++) { if (w.cores.get(q.core.addr) !== q.core) { no('you stand in a board the world has forgotten', q.core.addr); break; } if (q.up && !w.loopAt(q.up.core, q.slot) && p.quiet && !p.slots(q.up.core).includes(q.slot) && !e.layout(q.up.core, q.up.core.v.tint).has(q.slot)) { no('the cell you came through is gone', `${q.up.core.addr} ${q.slot}`); break; } q = q.up; }
    for (const x of p.errors.splice(0)) no('error: ' + x.split('\n').slice(0, 3).join(' ').slice(0, 220)); checked++; };
  for (const [i, [a, n, ms]] of steps.entries()) { if (a === 'reload' || a === 'crash' || p.dead) p = await Page.open({ storage: p.close(a !== 'crash'), hash: p.location.hash }), await lit(p); else await A[a](p, n); await p.run(ms, 50); if (loud) console.log(`${a} ${n}`.padEnd(12), `at ${p.at.addr} ${p.at.type} ${p.at.over || ''} ${p.quiet ? '' : 'moving'}`, [...p.world.cores.values()].filter(c => c.touched).map(c => `${c.addr}:${c.over || 'open'}${c.owed ? ':owed' : ''}[${c.s.ledger || ''}]`).join(' ')); look(i); if (bad.length) break; }
  if (!bad.length) { if (!await p.until(() => p.quiet || p.e.cam.pinch, 90000, 50)) bad.push(['locked for ever', steps.length, '']); look(steps.length); if (!bad.length) { const x = []; delivered(p, (w, h) => x.push([w, steps.length, h]), ''); const y = x.filter(z => !steps.some(s => s[0] === 'deal')); bad.push(...y); } } return bad;
}
const spell = steps => steps.map(s => s.join(' ')).join(', ');
if (args[0] === 'again') { const steps = args[1].split(', ').map(s => { const [a, n, ms] = s.split(' '); return [a, +n, +ms]; }), bad = await visit(steps, true); console.log(bad.length ? 'BROKEN ' + bad.map(b => b[0] + ' ' + b[2]).join('; ') : 'holds'); process.exit(bad.length ? 1 : 0); }
/** What the visitor found on longer walks. */
const FOUND = ['tap 4867 2500, in 8563 2500, solve 4056 1100, hint 1127 1100, key 6837 300, key 374 60', 'find 656 300, fall 2326 1100, solve 7336 60, out 1647 1100, crash 9037 1100'], read = t => t.split(', ').map(s => { const [a, n, ms] = s.split(' '); return [a, +n, +ms]; });
await law('a restless visitor', `${FOUND.length} walks that once went wrong, ${deep ? 260 : 24} random visits of ${deep ? 40 : 25} acts`, async no => {
  for (const t of FOUND) for (const b of await visit(read(t))) no(b[0], `${b[2]}  laws.mjs again "${t}"`);
  for (let seed = 1; seed <= (deep ? 260 : 24); seed++) { let r = seed * 7919 + 13; const R = () => (r = (r * 48271) % 2147483647) / 2147483647, bag = ['hint', 'hint', 'tap', 'tap', 'climb', 'fall', 'fall', 'in', 'out', 'deal', 'solve', 'solve', 'key', 'key', 'world', 'find', 'wait', 'reload', 'crash']; let steps = Array.from({ length: deep ? 40 : 25 }, () => [bag[Math.floor(R() * bag.length)], Math.floor(R() * 1e4), [60, 300, 1100, 2500][Math.floor(R() * 4)]]);
    let bad = await visit(steps); if (!bad.length) continue; const [what] = bad[0], same = async s => (await visit(s)).some(b => b[0] === what); steps = steps.slice(0, bad[0][1] + 1);
    for (let size = Math.ceil(steps.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) for (let i = 0; i < steps.length;) { const s = [...steps.slice(0, i), ...steps.slice(i + size)]; if (await same(s)) steps = s; else i += size; }
    bad = (await visit(steps)).find(b => b[0] === what) || bad[0]; no(what, `${bad[2]}  laws.mjs again "${spell(steps)}"`); }
});
console.log(results.every(r => !r[1]) ? 'all laws hold' : results.filter(r => r[1]).length + ' laws broken'); process.exit(results.some(r => r[1]) ? 1 : 0);
