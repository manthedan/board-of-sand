// node --no-warnings --experimental-vm-modules tools/descent.mjs [long]
// The well, held against what it promises, on the real page without a browser: whole descents, down and up again.
import { Page, GAMES, FIRST, Storage } from './laws/page.mjs'; import { Rng } from '../site/js/lib.js';
const long = process.argv.includes('long'), only = process.argv.slice(2).filter(a => a !== 'long'), J = JSON.stringify, bad = new Map(), n = {}, t0 = Date.now(), SHAFTS = FIRST.map(id => (/^\d/.test(id) ? 'g' + id : id));
const no = (law, what, how) => { const k = law + ': ' + what; bad.set(k, [...(bad.get(k) || []), how]); }, count = (k, x = 1) => { n[k] = (n[k] || 0) + x; };
const lit = p => p.until(() => !p.doc.body.classList.contains('dark')), W = p => p.world.well, floor = p => W(p).where(p.at.addr)?.d ?? 0, runOf = (p, s) => W(p).hub.s.runs[s];
const errs = (p, how) => { for (const x of p.errors.splice(0)) no('error', x.split('\n').slice(0, 3).join(' ').slice(0, 300), how); };
const rest = async (p, how, max = 60000) => { await p.run(60); if (!(await p.until(() => p.quiet, max, 40))) no('rest', 'never came to rest', how); await p.run(40); errs(p, how); };
/** This board ends, now, the way the engine would hear of it. */
export async function finish(p, st, how) { const c = p.at, g = c.game; c.game = Object.create(g, { status: { value: () => st } }); p.call(() => p.e.changed(c)); c.game = g; await rest(p, how); }
const win = (p, how) => finish(p, 'won', how), lose = async (p, how) => { if (p.at.type === 'mines' && p.at.s.hit < 0) p.at.s.hit = p.at.s.b.findIndex(v => v & 1); await finish(p, 'lost', how); await p.run(700); };
const dive = async (p, slot, how) => { p.call(() => p.e.setChoosing(false)); p.call(() => p.e.dive(slot)); await rest(p, how); };
const open = async (o = {}) => { const p = await Page.open({ hash: '#mixed-6', ...o }); await lit(p); await rest(p, 'open'); return p; };
/** To the well, and into a shaft by a tap. */
const into = async (p, shaft, how) => { p.call(() => p.e.travel(W(p).addr)); await rest(p, how); if (p.at.addr !== W(p).addr) no('road', 'the way does not lead to the well', how + ' ' + p.at.addr); p.tap(shaft); await rest(p, how); if (p.at.addr !== `${W(p).addr}-${shaft}`) no('road', 'a tap on a shaft does not fall into it', how + ' ' + p.at.addr); };
const want = (law, ok, what, how) => { count(law); if (!ok) no(law, what, how); };
const part = async (name, f) => { if (only.length && !only.includes(name)) return; const t = Date.now(); await f(); console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`); };
export const pickOf = (a, i) => a[i % a.length];
/** Does the well look as if nobody had ever been in this shaft since the last time? */
function clean(p, shaft, how, tries) {
  const w = p.world, top = `${W(p).addr}-${shaft}`, s = W(p).hub.s; want('end', !s.runs[shaft], 'the descent is still there', how); want('end', (s.tries[shaft] || 0) === tries, `counted ${s.tries[shaft]} tries, not ${tries}`, how);
  const left = [...w.cores.values()].filter(c => c.touched && (c.addr + '-').startsWith(top + '-')); want('end', !left.length, 'boards of it are still there', how + ' ' + left.map(c => c.addr)); const old = Object.keys(w.serialize()).filter(a => (a + '-').startsWith(top + '-')); want('end', !old.length, 'boards of it are still saved', how + ' ' + old);
}

/* ---------- every shaft, floor by floor, with a gift on each ---------- */
await part('down', async () => {
  const p = await open({ random: 11 }); let i = 0;
  for (const shaft of SHAFTS) {
    const how = `down ${shaft}`; await into(p, shaft, how); const r = runOf(p, shaft); if (!r) { no('begin', 'no descent has begun', how); continue; } const F = r.floors, T = i++; want('floors', F === W(p).floors(T), 'another depth than planned', how); want('lamps', r.cap === (T < 6 ? 3 : T < 12 ? 2 : 1) && W(p).lit(r) === r.cap, `${r.cap} lamps after ${T} tablets`, how);
    for (let d = 1; d <= F; d++) {
      const c = p.at, h = `${how} ${d}/${F} ${c.addr}`; want('floors', floor(p) === d, `on floor ${floor(p)} instead of ${d}`, h); const own = c.type === (GAMES[shaft] ? shaft : shaft.slice(1)); want('floors', own === (d === 1 || d === F), 'its own game on the wrong floor, or missing', h);
      const path = W(p).types(c.addr); want('floors', new Set(path.slice(0, F - 1)).size === Math.min(d, F - 1), 'a game comes twice', h + ' ' + path);
      want('floors', !c.over && !c.game.status(c.s), 'the board is over before it begins', h); const gifts = r.gifts.length; await win(p, h); if (d === F) break;
      const o = W(p).offers(p.at); want('gifts', p.at === c && o.length === 3, `${o.length} gifts on ${p.at.addr}`, h); want('gifts', new Set(o.map(x => x[0])).size === 3 && new Set(o.map(x => x[1])).size === 3, 'the same gift or cell twice', h + J(o)); want('gifts', o.every(x => p.slots(c).includes(x[0])), 'a gift in a cell that is not there', h);
      want('gifts', p.el('offers').kids.length === 3, 'the page does not list them', h); const [slot, id] = pickOf(o, T + d); p.tap(slot); await rest(p, h); want('gifts', p.at.addr === `${c.addr}-${slot}`, 'a tap on a gift does not fall', h + ' ' + p.at.addr); want('gifts', r.gifts.length === gifts + 1 && r.gifts.at(-1) === id, 'the gift is not yours', h + ' ' + id); want('gifts', !W(p).offers(c).length, 'the others are still there', h); count('gift ' + id);
    }
    want('home', p.at.addr === (i < 18 ? W(p).addr : '23'), 'the tablet did not take you up', how + ' ' + p.at.addr); want('home', !!W(p).hub.s.tablets[shaft], 'no tablet in its place', how); want('home', W(p).home === i, 'counted wrongly', how); clean(p, shaft, how, 1); want('home', p.el('say').textContent.startsWith('The tablet of') || i === 18, 'nothing is said', how + ' ' + p.el('say').textContent);
    if (i < 18) want('home', p.at.over === null, 'the well is won too early', how);
  }
  const w = p.world, hub = W(p).hub; want('all', hub.over === 'won' && !hub.owed, 'eighteen tablets do not win the well', ''); want('all', p.at.addr === '23' && [...Array(18)].every((_, i) => w.core(String(6 + i)).over === 'won'), 'the win of the well did not go all the way up', p.at.addr); errs(p, 'all'); p.close();
  const q = await open({ storage: p.storage }); want('all', W(q).home === 18 && W(q).hub.over === 'won', 'the well forgot', ''); q.close();
});

/* ---------- all the way down first, and up through boards that are not won yet ---------- */
await part('up', async () => {
  for (const shaft of SHAFTS) for (const k of long ? [1, 2, 3] : [1]) {
    const how = `up ${shaft} ${k}`, p = await open({ random: 20 + k }); await into(p, shaft, how); const F = runOf(p, shaft).floors;
    for (let d = 1; d < F; d++) { const s = p.slots(); await dive(p, s[(d * 5 + k * 3) % s.length], how); } want('floors', floor(p) === F, 'not at the bottom', how);
    for (let g = 0; g < 12 && floor(p); g++) { const c = p.at, u = p.e.up(p.e.cam.place).core, ver = u.ver, was = u.over; await win(p, how + ' ' + c.addr); if (floor(p)) want('climb', (p.at === u || u.over === 'won') && u.ver !== ver && !was || p.at.over, 'a win did not reach the board around', how + ` ${c.addr} -> ${p.at.addr}`); }
    want('home', p.at.addr === W(p).addr && W(p).home === 1, 'the tablet did not come home', how + ' ' + p.at.addr); clean(p, shaft, how, 1); p.close();
  }
});

/* ---------- a board that falls to one below it: you come to rest on the lowest board you have won ---------- */
await part('swoop', async () => {
  for (const shaft of SHAFTS) { const how = 'swoop ' + shaft, p = await open({ random: 5 }); await into(p, shaft, how); const top = p.at, s = p.slots(); await dive(p, s[2 % s.length], how); const low = p.at; await win(p, how); want('swoop', p.at === (top.over ? low : top), 'the win stayed below', how); if (!top.over) await win(p, how); want('swoop', p.at === low, 'not on the lowest board', how + ' ' + p.at.addr); want('swoop', W(p).offers(low).length === 3 && !W(p).offers(top).length, 'the gifts are not where you are', how); p.close(); }
});

/* ---------- everywhere else the well keeps out of it ---------- */
await part('outside', async () => {
  const p = await open({ random: 4 }), w = W(p), e = p.e; for (const a of ['6', '7', '9', '6-c1', '6-c9', '12']) { p.call(() => e.goTo(a)); await rest(p, 'outside ' + a); const c = p.at, u = e.up(e.cam.place).core, s = p.slots()[0];
    for (const [name, f, is] of [['open', () => w.open(c, s), true], ['gift', () => w.gift(c, s), null], ['offers', () => w.offers(c).length, 0], ['falls', () => w.falls(c), false], ['inside', () => w.inside(c, s), null], ['tally', () => w.tally(c), null], ['stake', () => w.stake(e, e.cam.place), null], ['next', () => w.next(c, u), undefined], ['back', () => w.back(c, true), undefined], ['mayDeal', () => w.mayDeal(e, c), true], ['hint', () => w.hint(c), true], ['pay', () => w.pay(c), undefined], ['carries', () => w.carries(c), false], ['due', () => w.due(c), false], ['judge', () => w.judge(c, 'draw'), 'draw'], ['play', () => w.play(e, c, { type: 'tap', slot: s }), undefined], ['cut', () => w.cut(e), false], ['full', () => w.full(c), false], ['won', () => w.won(c), undefined], ['lost', () => w.lost(c, e), undefined]]) { let x; try { x = f(); } catch (err) { x = String(err); } want('outside', x === is, `${name} answers for a board that is not in the well`, `${a}: ${x}`); } }
  p.close();
});

/* ---------- lamps ---------- */
await part('lamps', async () => {
  const LOSE = FIRST.filter(g => GAMES[g].wound && GAMES[g].revive);
  for (const g of LOSE) {
    const shaft = SHAFTS.find(s => s.endsWith(g)), how = 'lamps ' + g, p = await open({ random: 9 }); await into(p, shaft, how); const r = runOf(p, shaft), c = p.at, lamps = () => W(p).lit(r), deal = c.deal;
    await lose(p, how); want('lamps', lamps() === 2 && r.dead.length === 1, 'a loss does not put one out', how); want('lamps', /lamp/.test(p.el('say').textContent), 'nothing is said of it', how + ' ' + p.el('say').textContent);
    p.tap(p.slots().find(s => s !== p.e.wound(c))); await rest(p, how); want('lamps', c.deal === deal && p.at === c, 'a tap dealt it again', how); p.key('Enter'); await rest(p, how); want('lamps', c.deal === deal, 'a key dealt it again', how);
    const w = p.e.wound(c); p.tap(w); await rest(p, how); want('lamps', p.at.addr === `${c.addr}-${w}`, 'the wound is no way in', how + ' ' + p.at.addr); { const st = p.world.well.steep(p.at.type, p.at.addr); want('lamps', st <= .15, 'the board in the wound is hard', how + ' ' + st); };
    await win(p, how); want('lamps', p.at === c && !c.over, 'the lost board did not come back', how + ' ' + p.at.addr + c.over); want('lamps', lamps() === 3 && !r.dead.length, 'its lamp did not come back', how);
    await lose(p, how); p.press('deal'); await rest(p, how); want('deal', c.deal === deal, 'dealt at the first press', how); p.press('deal'); await rest(p, how); want('deal', c.deal === deal + 1 && !c.over, 'not dealt at the second', how); want('deal', lamps() === 2 && r.out === 1 && !r.dead.length, 'the lamp is not out for good', how);
    p.press('deal'); p.press('deal'); await rest(p, how); want('deal', c.deal === deal + 2 && lamps() === 1, 'a new deal is free', how + lamps());
    await lose(p, how); want('dark', lamps() === 0 && !r.over, 'dark too early', how); await p.run(3000); want('dark', p.world.dim < .6, 'it is not dark', how + p.world.dim); const s = p.slots().filter(x => x !== p.e.wound(c)); await dive(p, s[0], how); await lose(p, how); await rest(p, how);
    want('dark', p.at.addr === W(p).addr, 'the dark did not carry you up', how + ' ' + p.at.addr); clean(p, shaft, how, 1); want('dark', W(p).home === 0, 'a tablet out of nowhere', how); await p.run(3000); want('dark', p.world.dim > .97, 'it stays dark', how + p.world.dim);
    const a = p.world.core(`${W(p).addr}-${shaft}`); want('dark', (g === 'tictactoe' || J(a.s) !== J(c.s)) && a !== c, 'the shaft was not dealt anew', how); p.tap(shaft); await rest(p, how); want('dark', floor(p) === 1 && W(p).lit(runOf(p, shaft)) === 3, 'no new descent', how); p.close();
  }
});

/* ---------- each gift does what it says ---------- */
/** Win this board, with these gifts on it, and fall through the first. */
async function gain(p, ids, how) { await win(p, how); const o = W(p).offers(p.at); if (o.length !== 3) return no('gain', 'no gifts here', how + ' ' + p.at.addr); ids.forEach((id, i) => (o[i][1] = id)); p.call(() => { for (const [s] of o) W(p).renew(p.at, s); }); const slot = o[0][0]; p.tap(slot); await rest(p, how); }
await part('gifts', async () => {
  const start = async (shaft, seed, how) => { const p = await open({ random: seed }); W(p).hub.s.tablets = Object.fromEntries(SHAFTS.filter(s => s !== shaft).slice(0, 5).map((s, i) => [s, { lamps: 1, floors: 4, at: i }])); W(p).planned = null; await into(p, shaft, how); return [p, runOf(p, shaft), W(p)]; };
  for (const shaft of SHAFTS) for (const seed of long ? [3, 4, 5, 6] : [3]) {
    const g = GAMES[shaft] ? shaft : shaft.slice(1), h = id => `${id} ${shaft} ${seed}`, can = GAMES[g].wound && GAMES[g].revive;
    { const [p, r, w] = await start(shaft, seed, h('oil')); const out = can && (await lose(p, h('oil')), await dive(p, p.e.wound(p.at), h('oil')), await win(p, h('oil')), 0); await gain(p, ['oil'], h('oil')); want('oil', w.lit(r) === 4 && r.cap === 4, 'no fourth lamp', h('oil') + w.lit(r)); want('oil', p.el('run').kids[1]?.kids.length === 4, 'the page shows another number', h('oil')); p.close(); }
    { const [p, r] = await start(shaft, seed, h('reeds')); await gain(p, ['reeds'], h('reeds')); want('hints', r.hints === 7, `${r.hints} hints, not 7`, h('reeds'));
      const c = p.at, n = c.n; p.press('hint'); await p.run(300); want('hints', r.hints === 6, 'a hint costs nothing', h('reeds') + r.hints); if (c.n === n && !c.over) { p.press('hint'); await p.run(300); want('hints', r.hints === 6, 'the same question is paid for twice', h('reeds')); } r.hints = 0; r.paid = ''; p.e.hint = null; const e0 = p.el('say').textContent; p.press('hint'); await p.run(300); want('hints', r.hints === 0 && !p.e.hint && p.el('say').textContent !== e0, 'a hint without hints', h('reeds') + p.el('say').textContent); p.close(); }
    { const [p, r] = await start(shaft, seed, h('honey')); await gain(p, ['honey'], h('honey')); const n = r.hints; await win(p, h('honey')); want('honey', r.hints === n + 1, 'no hint for a win', h('honey')); p.close(); }
    { const [p, r, w] = await start(shaft, seed, h('ease')); const c = p.at, hard = {}; for (const g2 of ['', 'wine', 'sand']) { if (g2) r.gifts = [g2]; const s = p.slots()[1]; hard[g2] = ['chess', 'lights'].map(t => w.steep(t, `${c.addr}-${s}`)); } want('ease', hard.wine[0] < hard[''][0] && hard.wine[1] === hard[''][1], 'wine does nothing, or too much', h('ease') + J(hard)); want('ease', hard.sand[1] < hard[''][1] && hard.sand[0] === hard[''][0], 'sand does nothing, or too much', h('ease') + J(hard)); p.close(); }
    { const [p, r, w] = await start(shaft, seed, h('bread')); await gain(p, ['bread'], h('bread')); const c = p.at, s = J(c.s); r.gifts = []; const t = p.world.core(c.addr); w.deal(t); want('bread', J(t.s) !== s, 'a board begins as without it', h('bread') + c.type); r.gifts = ['bread']; w.deal(t); want('bread', J(t.s) === s, 'it is not the same board twice', h('bread') + c.type); want('bread', !c.game.status(c.s), 'over before it begins', h('bread')); p.close(); }
    { const [p, r] = await start(shaft, seed, h('shell')); await gain(p, ['shell'], h('shell')); const c = p.at; await dive(p, p.slots()[0], h('shell')); await win(p, h('shell')); want('shell', p.at === c || c.over, 'the win did not come up', h('shell')); count('shell heard', / shell answers/.test(p.el('say').textContent) ? 1 : 0); p.close(); }
    { const [p, r] = await start(shaft, seed, h('scales')); await gain(p, ['scales'], h('scales')); await finish(p, 'draw', h('scales')); want('scales', r.won === 2, 'a draw is no win', h('scales')); p.close(); }
    if (can) {
      { const [p, r, w] = await start(shaft, seed, h('beads')); r.gifts.push('beads'); p.press('deal'); p.press('deal'); await rest(p, h('beads')); want('beads', r.out === 1, 'dealing again is free', h('beads')); await lose(p, h('beads')); want('beads', w.lit(r) === 1, 'counted wrongly', h('beads')); await dive(p, p.e.wound(p.at), h('beads')); await win(p, h('beads')); want('beads', w.lit(r) === 3 && !r.out, 'the lamp that was out for good stays out', h('beads') + w.lit(r)); p.close(); }
      { const [p, r, w] = await start(shaft, seed, h('thread')); await lose(p, h('thread')); const c = p.at, at = p.e.wound(c), a = `${c.addr}-${at}`; const one = J(p.world.core(a).s); r.gifts.push('thread'); w.forget(c.addr); await dive(p, at, h('thread')); want('thread', w.steep(p.at.type, p.at.addr) === 0, 'the board in the wound is not easy', h('thread') + p.at.hard); want('thread', J(p.at.s) !== one || !w.help(p.at.game, p.at.s, new Rng(5), 0), 'nothing is done in it already', h('thread') + p.at.type); await win(p, h('thread')); want('thread', p.at === c && !c.over, 'the lost board did not come back', h('thread')); p.close(); }
    }
  }
  // the knife, on moves really made
  for (const g of FIRST) for (const seed of [1, 2, 3]) {
    const shaft = SHAFTS.find(s => s.endsWith(g)), how = `knife ${g} ${seed}`, p = await open({ random: seed }); await into(p, shaft, how); const r = runOf(p, shaft), c = p.at; r.gifts.push('knife'); r.knife = 3; r.hints = 99;
    const plain = s => { const o = { ...s }; for (const k of ['sel', 'cur', 'pick', 'held', 'hold']) delete o[k]; return J(o); }, seen = [plain(c.s)]; for (let i = 0; i < 40 && seen.length < 6 && !c.over; i++) { p.hint(); await p.run(c.game.tick ? 700 : 900); const s = plain(c.s); if (s !== seen.at(-1)) seen.push(s); }
    if (c.over) { p.close(); continue; } const now = plain(c.s); const ok = p.call(() => (p.cutOk = W(p).cut(p.e))) || p.cutOk; await p.run(300); const s = plain(c.s); want('knife', ok && s !== now && r.knife === 2, 'nothing was taken back', how); if (!c.game.tick) want('knife', seen.includes(s), 'the board stands as it never stood', how); errs(p, how);
    if (GAMES[g].wound && GAMES[g].revive) { const w = W(p); p.call(() => w.keep(c, p.e.now)); const before = plain(c.s); if (c.game.tick) await p.run(4000); if (c.over) { p.close(); continue; } p.hint(); await p.run(60); await lose(p, how); want('knife', r.dead.length === 1, 'not lost', how); p.call(() => (p.cutOk = w.cut(p.e))); want('knife', p.cutOk && !c.over && !r.dead.length && w.lit(r) === 3 && r.knife === 1, 'the loss was not taken back', how + J([p.cutOk, c.over, r.dead, r.knife, p.el('say').textContent])); await p.run(300); errs(p, how); }
    p.close();
  }
});

/* ---------- a draw is neither ---------- */
await part('draws', async () => {
  for (const g of ['chess', 'four', 'reversi', 'tictactoe']) { const how = 'draw ' + g, p = await open({ random: 4 }); await into(p, g, how); const c = p.at, r = runOf(p, g), d = c.deal; await finish(p, 'draw', how); want('draw', c.over === 'draw' && W(p).lit(r) === 3 && !r.over, 'a draw costs a lamp', how); const w = p.e.wound(c); if (w) { await dive(p, w, how); await win(p, how); want('draw', p.at === c && !c.over, 'a win inside does not break the tie', how); await finish(p, 'draw', how); } p.press('deal'); await rest(p, how); want('draw', c.deal === d + 1 && !c.over && W(p).lit(r) === 3, 'dealing again after a draw is not free', how); p.close(); }
});

/* ---------- somebody who does anything at all, on a page that may go away at any moment ---------- */
/** What is true of the well whenever it is at rest. */
function sane(p, how) {
  const w = W(p), s = w.hub.s; for (const shaft in s.runs) {
    const r = s.runs[shaft], top = `${w.addr}-${shaft}`, mine = [...p.world.cores.values()].filter(c => c.touched && (c.addr + '-').startsWith(top + '-')), lost = mine.filter(c => c.over === 'lost').map(c => c.addr);
    want('sane', r.out >= 0 && w.lit(r) + r.dead.length + r.out === r.cap, 'the lamps do not add up', how + J([r.cap, r.out, r.dead.length])); want('sane', lost.every(a => r.dead.includes(a)), 'a lost board without a lamp', how + ' ' + lost + ' / ' + r.dead); want('sane', r.dead.every(a => p.world.core(a).over === 'lost'), 'a lamp waits for a board that is not lost', how + ' ' + r.dead);
    want('sane', Object.values(r.got).length === r.gifts.length && r.hints >= 0 && r.knife >= 0, 'the gifts do not add up', how); want('sane', mine.every(c => c.try === w.try(shaft)), 'a board of an old descent', how); for (const a in r.offers) want('sane', p.world.core(a).over === 'won' && r.got[w.where(a).d] === undefined, 'gifts that nobody can take', how + a);
    for (const c of mine) want('sane', !c.owed || c === p.at, 'a win that never went up', how + ' ' + c.addr);
  }
}
/** Straight home from wherever you are, by winning. */
async function home(p, how) {
  const w = W(p), now = w.of(p.at)?.shaft, shaft = now && now !== 'deep' ? now : 'pegs', n = () => w.try(shaft), n0 = n(); let i = 0; const path = [];
  for (; i < 90 && n() === n0; i++) { const c = p.at; path.push(c.addr.slice(w.addr.length) + (c.over || '')); if (!w.of(c) || w.of(c).hub || w.of(c).shaft === 'deep') await into(p, shaft, how); else if (c.over === 'won' && (runOf(p, shaft).tablet || w.of(c).d > runOf(p, shaft).floors)) { p.press('climb'); await rest(p, how); } else if (c.over === 'won') { const o = w.offers(c); await dive(p, o[0]?.[0] || p.slots()[0], how); } else if (c.over && p.e.wound(c)) await dive(p, p.e.wound(c), how); else await win(p, how); }
  want('home', i < 90, 'no way home', how + ' ' + path.slice(-12)); count('steps home', i);
}
const DRAW = new Set(['chess', 'four', 'reversi', 'tictactoe']);
await part('wander', async () => {
  for (let seed = 1; seed <= (long ? 240 : 40); seed++) {
    let r = seed * 7919 + 13; const R = n => (r = (r * 48271) % 2147483647) % n; let p = await open({ random: seed }), log = []; const how = () => `wander ${seed}: ${log.slice(-9).join(' > ')}`, again = async st => { const at = p.t0 + p.t + 1000; p = await Page.open({ storage: st, random: seed + log.length, at }); await lit(p); await rest(p, how()); };
    await into(p, pickOf(SHAFTS, seed), how());
    for (let i = 0; i < 36; i++) {
      const w = W(p), c = p.at, at = w.of(c), k = R(20), s = p.slots(), can = GAMES[c.type]?.wound && GAMES[c.type]?.revive && (c.type !== 'tictactoe' || s.includes(c.game.wound(c.s))), hurry = R(5) === 0; const act = k < 5 ? 'dive' : k < 9 ? 'win' : k < 12 ? 'lose' : k === 12 ? 'climb' : k === 13 ? 'deal' : k === 14 ? 'deal twice' : k === 15 ? 'reload' : k === 16 ? 'crash' : k === 17 ? 'knife' : k === 18 ? 'draw' : 'other shaft'; log.push(act); count(act);
      if (act === 'dive') { if (at?.hub) p.tap(pickOf(SHAFTS, R(18))); else if (at) { const o = w.offers(c); p.call(() => p.e.dive(o.length && R(3) ? o[R(3)][0] : c.over && p.e.wound(c) || s[R(s.length)])); } else p.call(() => p.e.travel(w.addr)); }
      else if (act === 'win' && at && !at.hub && !c.over) { const g = c.game; c.game = Object.create(g, { status: { value: () => 'won' } }); p.call(() => p.e.changed(c)); c.game = g; }
      else if (act === 'lose' && at && !at.hub && !c.over && can) { if (c.type === 'mines' && c.s.hit < 0) c.s.hit = c.s.b.findIndex(v => v & 1); const g = c.game; c.game = Object.create(g, { status: { value: () => 'lost' } }); p.call(() => p.e.changed(c)); c.game = g; }
      else if (act === 'draw' && at && !at.hub && !c.over && DRAW.has(c.type) && (c.type !== 'tictactoe' || s.includes(c.game.wound(c.s)))) { const g = c.game; c.game = Object.create(g, { status: { value: () => 'draw' } }); p.call(() => p.e.changed(c)); c.game = g; }
      else if (act === 'climb') p.press('climb'); else if (act === 'deal') p.press('deal'); else if (act === 'deal twice') { p.press('deal'); p.press('deal'); } else if (act === 'knife') p.call(() => { const q = at && !at.hub && runOf(p, at.shaft); if (q && !q.knife && R(2)) { q.gifts.push('knife'); q.got['x' + i] = 'knife'; q.knife = 3; } w.cut(p.e); });
      else if (act === 'other shaft') p.call(() => p.e.travel(w.addr));
      else if (act === 'reload' || act === 'crash') { if (hurry) await p.run(R(1500)); const quiet = p.quiet && !hurry, hub = J({ ...w.hub.s, last: 0 }), a = p.at.addr, st = p.close(act === 'reload'); await again(st.copy()); if (act === 'reload' && quiet) { want('reload', p.at.addr === a, 'you are somewhere else', how() + ` ${a} -> ${p.at.addr}`); want('reload', J({ ...W(p).hub.s, last: 0 }) === hub, 'the well is another one', how() + '\n    ' + hub + '\n    ' + J({ ...W(p).hub.s, last: 0 })); } }
      if (hurry) await p.run(R(900)); else { await rest(p, how()); sane(p, how()); }
    }
    await rest(p, how()); sane(p, how()); log.push('home'); await home(p, how()); sane(p, how()); p.close();
  }
});

/* ---------- the last tablet: eighteen boards around the well are won as you rise through them ---------- */
await part('finale', async () => {
  for (let seed = 1; seed <= (long ? 90 : 18); seed++) {
    let r = seed * 6151 + 7; const R = n => (r = (r * 48271) % 2147483647) % n, way = ['plain', 'crash', 'reload', 'away', 'hurry', 'reduced'][seed % 6], last = SHAFTS[seed % 18], how = `finale ${seed} ${way} ${last}`, st = new Storage(), line = [...Array(18)].map((_, i) => String(6 + i)); let p = await open({ storage: st, random: seed, reduced: way === 'reduced' });
    for (let i = 0; i < 5; i++) { p.call(() => p.e.travel(line[R(18)])); await rest(p, how); const c = p.at, k = R(4); if (c.over) continue; if (k === 0 && c.game.wound && c.type !== 'tictactoe') await lose(p, how); else for (let m = 0; m < 6; m++) { p.hint(); await p.run(400); } await rest(p, how); }      // boards that somebody has been at: some of them lost
    W(p).hub.s.tablets = Object.fromEntries(SHAFTS.filter(s => s !== last).map((s, i) => [s, { lamps: 1, floors: 4, at: i }])); W(p).planned = null; await into(p, last, how); const d = W(p).begin(last); d.tablet = true; W(p).note(d); const won = Object.values(p.mem.wins).reduce((a, b) => a + b, 0), left = line.filter(a => p.world.core(a).over !== 'won').length;
    const c = p.at, g = c.game, title = () => p.el('title').hidden === false; c.game = Object.create(g, { status: { value: () => 'won' } }); p.call(() => p.e.changed(c)); c.game = g; let seen = true;
    if (way === 'crash' || way === 'reload') { await p.run(6500 + R(17000)); const was = line.filter(a => p.world.core(a).over === 'won').length; count('finale stopped after ' + (was < 1 ? 'none' : was < 18 ? 'some' : 'all')); seen = !!p.e.tide || W(p).hub.owed; const at = p.t0 + p.t + 1000, s = p.close(way === 'reload'); p = await Page.open({ storage: s.copy(), random: seed + 1, at, hash: '' }); await lit(p); }
    if (way === 'away') { await p.run(6500 + R(14000)); p.go('#mixed-6-c1'); await p.run(300); p.go('#mixed-9'); await p.run(500); seen = false; }
    if (way === 'hurry') for (let i = 0; i < 12; i++) { await p.run(R(900)); p.key(' '); p.tap([700, 400]); }
    await rest(p, how, 90000); await p.run(6000); const w = p.world; want('finale', W(p).hub.over === 'won' && !W(p).hub.owed && W(p).home === 18, 'the well is not won', how); if (way !== 'crash' && way !== 'reload' || seen) want('finale', line.every(a => w.core(a).over === 'won' && w.core(a).game.status(w.core(a).s) === 'won' && !w.core(a).owed), 'not every board around it is won', how + ' ' + line.filter(a => w.core(a).over !== 'won'));
    if (seen) { want('finale', p.at.addr === '23', 'not at the top', how + ' ' + p.at.addr); want('finale', title(), 'no words at the end', how); p.press('begin'); await p.run(1500); want('finale', !title() && !p.doc.body.classList.contains('opening'), 'the words do not go away', how); if (way === 'plain') want('finale', Object.values(p.mem.wins).reduce((a, b) => a + b, 0) >= won + left, 'the wins are not counted', how); }
    // and from then on: a shaft can be gone down again, and its tablet comes home without another flood
    const top = line.map(a => w.core(a).n).join(); await into(p, last, how); want('finale', floor(p) === 1 && runOf(p, last).cap === 1 && runOf(p, last).floors === 7, 'no descent after the last', how); const e = runOf(p, last); e.tablet = true; W(p).note(e); await win(p, how); await p.run(9000); want('finale', p.at.addr === W(p).addr && p.quiet && !title(), 'the second time is not like any other', how + ' ' + p.at.addr); want('finale', line.map(a => w.core(a).n).join() === top, 'a board above has changed again', how); sane(p, how); errs(p, how); p.close();
  }
});

/* ---------- two windows on one well ---------- */
await part('two', async () => {
  for (let i = 0; i < SHAFTS.length; i++) {
    const a = SHAFTS[i], b = SHAFTS[(i + 5) % 18], how = `two ${a} ${b}`, st = new Storage(), p = await open({ storage: st, random: 3 }); await into(p, a, how); await win(p, how); await p.run(1500); const q = await open({ storage: st, random: 8, at: p.t0 + p.t + 50 }); const go = async (x, s) => { if (W(x).of(x.at)?.shaft !== s) await into(x, s, how); await home(x, how); };
    // one after the other, each in a shaft of its own
    await go(q, b); await q.run(1500); await p.run(1500); await go(p, a); await p.run(1500); want('two', !!W(p).hub.s.tablets[a] && !!W(p).hub.s.tablets[b], 'a tablet is lost', how + J(Object.keys(W(p).hub.s.tablets))); sane(p, how); errs(p, how); errs(q, how);
    // both in the same shaft: the one that is slower is told so
    const c = SHAFTS[(i + 9) % 18]; await into(p, c, how); await into(q, c, how); await win(q, how); await q.run(1500); await go(q, c); await q.run(1500); p.press('hint'); await p.run(200); p.press('sound'); await p.run(1500); p.press('sound'); await p.run(12000); await rest(p, how); want('two', p.at.addr === W(p).addr, 'still in a descent that is over', how + ' ' + p.at.addr); want('two', /another window/.test(p.el('say').textContent) || p.at.addr === W(p).addr, 'not told', how); sane(p, how);
    await into(p, c, how); want('two', floor(p) === 1 && W(p).lit(runOf(p, c)) === 3, 'no new descent there', how); await home(p, how); p.close(); q.close(); const z = await open({ storage: st, random: 2, at: p.t0 + p.t + 90000 }); want('two', W(z).home === 3, `${W(z).home} tablets, not 3`, how); sane(z, how); errs(z, how); z.close();
  }
});

/* ---------- no room left to write ---------- */
await part('full', async () => {
  for (const shaft of ['chess', 'g2048', 'maze', 'ur']) { const how = 'full ' + shaft, st = new Storage(), p = await open({ storage: st, random: 6 }); await into(p, shaft, how); await win(p, how); await p.run(1500); st.refuse = true; await home(p, how); await p.run(1500); want('full', st.hits > 0 && W(p).home === 1, 'a full memory stops the game', how); st.refuse = false; p.close(); const q = await open({ storage: st, random: 7, at: p.t0 + p.t + 1000 }); want('full', W(q).home === 1, 'not written down once there was room', how); sane(q, how); q.close(); }
});

if (bad.size) { console.log(`\n${bad.size} things that should not be:`); for (const [k, v] of bad) console.log(`- ${k} (${v.length}x)\n    ${v.slice(0, 3).join('\n    ')}`); }
console.log(`\n${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}\n${bad.size ? 'NOT WELL' : 'all is well'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.size ? 1 : 0);
