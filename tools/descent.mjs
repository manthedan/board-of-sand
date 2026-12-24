// node --no-warnings --experimental-vm-modules tools/descent.mjs [long]
// The well, held against what it promises, on the real page without a browser: whole descents, down and up again.
import { Page, GAMES, Storage } from './laws/page.mjs';
const long = process.argv.includes('long'), only = process.argv.slice(2).filter(a => a !== 'long'), J = JSON.stringify, bad = new Map(), n = {}, t0 = Date.now(), SHAFTS = Object.keys(GAMES).map(id => (/^\d/.test(id) ? 'g' + id : id));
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
    const how = `down ${shaft}`; await into(p, shaft, how); const r = runOf(p, shaft); if (!r) { no('begin', 'no descent has begun', how); continue; } const F = r.floors, T = i++; want('floors', F === W(p).floors(T), 'another depth than planned', how);
    for (let d = 1; d <= F; d++) {
      const c = p.at, h = `${how} ${d}/${F} ${c.addr}`; want('floors', floor(p) === d, `on floor ${floor(p)} instead of ${d}`, h); const own = c.type === (GAMES[shaft] ? shaft : shaft.slice(1)); want('floors', own === (d === 1 || d === F), 'its own game on the wrong floor, or missing', h);
      const path = W(p).types(c.addr); want('floors', new Set(path.slice(0, F - 1)).size === Math.min(d, F - 1), 'a game comes twice', h + ' ' + path);
      want('floors', !c.over && !c.game.status(c.s), 'the board is over before it begins', h); const gifts = r.gifts.length; await win(p, h); if (d === F) break;
      const o = W(p).offers(p.at); want('gifts', p.at === c && o.length === 3, `${o.length} gifts on ${p.at.addr}`, h); want('gifts', new Set(o.map(x => x[0])).size === 3 && new Set(o.map(x => x[1])).size === 3, 'the same gift or cell twice', h + J(o)); want('gifts', o.every(x => p.slots(c).includes(x[0])), 'a gift in a cell that is not there', h);
      want('gifts', p.el('offers').kids.length === 3, 'the page does not list them', h); const [slot, id] = pickOf(o, T + d); p.tap(slot); await rest(p, h); want('gifts', p.at.addr === `${c.addr}-${slot}`, 'a tap on a gift does not fall', h + ' ' + p.at.addr); want('gifts', r.gifts.length === gifts + 1 && r.gifts.at(-1) === id, 'the gift is not yours', h + ' ' + id); want('gifts', !W(p).offers(c).length, 'the others are still there', h); count('gift ' + id);
    }
    want('home', p.at.addr === (i < 18 ? W(p).addr : '6'), 'the tablet did not take you up', how + ' ' + p.at.addr); want('home', !!W(p).hub.s.tablets[shaft], 'no tablet in its place', how); want('home', W(p).home === i, 'counted wrongly', how); clean(p, shaft, how, 1); want('home', p.el('say').textContent.startsWith('The tablet of') || i === 18, 'nothing is said', how + ' ' + p.el('say').textContent);
    if (i < 18) want('home', p.at.over === null, 'the well is won too early', how);
  }
  const w = p.world, hub = W(p).hub; want('all', hub.over === 'won' && !hub.owed, 'eighteen tablets do not win the well', ''); want('all', p.at.addr === '6' && w.core('6').n > 0, 'the well did not make its move', p.at.addr); errs(p, 'all'); p.close();
  const q = await open({ storage: p.storage }); want('all', W(q).home === 18 && W(q).hub.over === 'won', 'the well forgot', ''); q.close();
});

/* ---------- all the way down first, and up through boards that are not won yet ---------- */
await part('up', async () => {
  for (const shaft of SHAFTS) for (const k of long ? [1, 2, 3] : [1]) {
    const how = `up ${shaft} ${k}`, p = await open({ random: 20 + k }); await into(p, shaft, how); const F = runOf(p, shaft).floors;
    for (let d = 1; d < F; d++) { const s = p.slots(); await dive(p, s[(d * 5 + k * 3) % s.length], how); } want('floors', floor(p) === F, 'not at the bottom', how);
    for (let g = 0; g < 12 && floor(p); g++) { const c = p.at, u = p.e.up(p.e.cam.place).core, ver = u.ver, was = u.over; await win(p, how + ' ' + c.addr); if (floor(p)) want('climb', p.at === u && u.ver !== ver && !was || p.at.over, 'a win did not reach the board around', how + ` ${c.addr} -> ${p.at.addr}`); }
    want('home', p.at.addr === W(p).addr && W(p).home === 1, 'the tablet did not come home', how + ' ' + p.at.addr); clean(p, shaft, how, 1); p.close();
  }
});

/* ---------- a board that falls to one below it: you come to rest on the lowest board you have won ---------- */
await part('swoop', async () => {
  for (const shaft of SHAFTS) { const how = 'swoop ' + shaft, p = await open({ random: 5 }); await into(p, shaft, how); const top = p.at, s = p.slots(); await dive(p, s[2 % s.length], how); const low = p.at; await win(p, how); want('swoop', p.at === (top.over ? low : top), 'the win stayed below', how); if (!top.over) await win(p, how); want('swoop', p.at === low, 'not on the lowest board', how + ' ' + p.at.addr); want('swoop', W(p).offers(low).length === 3 && !W(p).offers(top).length, 'the gifts are not where you are', how); p.close(); }
});

/* ---------- lamps ---------- */
await part('lamps', async () => {
  const LOSE = Object.keys(GAMES).filter(g => GAMES[g].wound && GAMES[g].revive);
  for (const g of LOSE) {
    const shaft = SHAFTS.find(s => s.endsWith(g)), how = 'lamps ' + g, p = await open({ random: 9 }); await into(p, shaft, how); const r = runOf(p, shaft), c = p.at, lamps = () => W(p).lit(r), deal = c.deal;
    await lose(p, how); want('lamps', lamps() === 2 && r.dead.length === 1, 'a loss does not put one out', how); want('lamps', /lamp/.test(p.el('say').textContent), 'nothing is said of it', how + ' ' + p.el('say').textContent);
    p.tap(p.slots().find(s => s !== p.e.wound(c))); await rest(p, how); want('lamps', c.deal === deal && p.at === c, 'a tap dealt it again', how); p.key('Enter'); await rest(p, how); want('lamps', c.deal === deal, 'a key dealt it again', how);
    const w = p.e.wound(c); p.tap(w); await rest(p, how); want('lamps', p.at.addr === `${c.addr}-${w}`, 'the wound is no way in', how + ' ' + p.at.addr); want('lamps', p.at.hard <= .15, 'the board in the wound is hard', how + ' ' + p.at.hard);
    await win(p, how); want('lamps', p.at === c && !c.over, 'the lost board did not come back', how + ' ' + p.at.addr + c.over); want('lamps', lamps() === 3 && !r.dead.length, 'its lamp did not come back', how);
    await lose(p, how); p.press('deal'); await rest(p, how); want('deal', c.deal === deal, 'dealt at the first press', how); p.press('deal'); await rest(p, how); want('deal', c.deal === deal + 1 && !c.over, 'not dealt at the second', how); want('deal', lamps() === 2 && r.out === 1 && !r.dead.length, 'the lamp is not out for good', how);
    p.press('deal'); p.press('deal'); await rest(p, how); want('deal', c.deal === deal + 2 && lamps() === 1, 'a new deal is free', how + lamps());
    await lose(p, how); want('dark', lamps() === 0 && !r.over, 'dark too early', how); await p.run(3000); want('dark', p.world.dim < .6, 'it is not dark', how + p.world.dim); const s = p.slots().filter(x => x !== p.e.wound(c)); await dive(p, s[0], how); await lose(p, how); await rest(p, how);
    want('dark', p.at.addr === W(p).addr, 'the dark did not carry you up', how + ' ' + p.at.addr); clean(p, shaft, how, 1); want('dark', W(p).home === 0, 'a tablet out of nowhere', how); await p.run(3000); want('dark', p.world.dim > .97, 'it stays dark', how + p.world.dim);
    const a = p.world.core(`${W(p).addr}-${shaft}`); want('dark', (g === 'tictactoe' || J(a.s) !== J(c.s)) && a !== c, 'the shaft was not dealt anew', how); p.tap(shaft); await rest(p, how); want('dark', floor(p) === 1 && W(p).lit(runOf(p, shaft)) === 3, 'no new descent', how); p.close();
  }
});

if (bad.size) { console.log(`\n${bad.size} things that should not be:`); for (const [k, v] of bad) console.log(`- ${k} (${v.length}x)\n    ${v.slice(0, 3).join('\n    ')}`); }
console.log(`\n${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}\n${bad.size ? 'NOT WELL' : 'all is well'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.size ? 1 : 0);
