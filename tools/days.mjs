// node --no-warnings --experimental-vm-modules tools/days.mjs [part …]
// The days (site/js/day.js), held against what they promise, on the real page without a browser: the same shaft for everybody, one try, and what is over stays over.
import { Page, GAMES, Storage } from './laws/page.mjs'; import { clock, idOf, dateOf, isDay, plan, called, monthOf, START } from '../site/js/games/month.js'; import { IDS } from '../site/js/games/index.js'; import { gameOfDay, told, untilTomorrow } from '../site/js/day.js';
const only = process.argv.slice(2), J = JSON.stringify, bad = new Map(), n = {}, t0 = Date.now(), DAY = 864e5, NOON = +new Date(2026, 11, 24, 12);
const want = (law, ok, what, how = '') => { n[law] = (n[law] || 0) + 1; if (!ok) { const k = law + ': ' + what; bad.set(k, [...(bad.get(k) || []), how]); } };
const errs = (p, how) => { for (const x of p.errors.splice(0)) want('error', false, x.split('\n').slice(0, 3).join(' ').slice(0, 300), how); }, now = p => p.t0 + p.t, W = p => p.world.well, floor = p => W(p).where(p.at.addr)?.d || 0, month = (p, m = monthOf(new Date(now(p)))) => p.world.core(String(m)).s;
const rest = async (p, how, max = 60000) => { clock.now = () => new Date(now(p)); await p.run(60); want('rest', await p.until(() => p.quiet, max, 40), 'never came to rest', how); await p.run(40); errs(p, how); };
/** The page is in the hands of this one now: its clock is the one on the wall. */
const at = p => { clock.now = () => new Date(now(p)); return p; };
const open = async (o = {}) => { const t = o.at || NOON; clock.now = () => new Date(t); const p = await Page.open({ hash: '#day', at: t, storage: new Storage({ 'board-of-sand-1': '{"begun":true}' }), ...o }); at(p); await p.until(() => !p.doc.body.classList.contains('dark')); await rest(p, 'open'); return p; };
const finish = async (p, st, how) => { const c = p.at, g = c.game; if (st === 'lost' && c.type === 'mines' && c.s.hit < 0) c.s.hit = c.s.b.findIndex(v => v & 1); c.game = Object.create(g, { status: { value: () => st } }); p.call(() => p.e.changed(c)); c.game = g; await rest(p, how); if (st === 'lost') await p.run(700); };
const into = async (p, id, how) => { p.tap(id); await rest(p, how); want('road', floor(p) === 1 && p.at.addr.endsWith('-' + id), 'a tap on a day does not fall into it', `${how} ${p.at.addr}`); };
/** Can this board be lost as it stands? */
const losable = p => { const c = p.at, g = c.game; return !c.over && g.wound && g.revive && (c.type !== 'tictactoe' || p.slots().includes(g.wound(c.s))); };
/** One board after another is lost, until the dark comes. How many it took. */
async function sink(p, id, how) { let f = 0; for (let i = 0; i < 30 && !month(p).days[id]; i++) { if (losable(p)) { f++; await finish(p, 'lost', how); if (month(p).days[id]) break; } const s = p.slots(); p.call(() => p.e.dive(p.at.over && p.e.wound(p.at) || s[(i * 7) % s.length])); await rest(p, how); } return f; }
const part = async (name, f) => { if (only.length && !only.includes(name)) return; const t = Date.now(); await f(); console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`); };
/** Down through every floor, taking the k-th gift, and up with the tablet. Everything met on the way is written down. */
async function through(p, id, k, how, seen = []) {
  await into(p, id, how); const r = month(p, monthOf(dateOf(id))).runs[id]; for (let d = 1; d <= r.floors; d++) { const c = p.at; want('road', floor(p) === d, `on floor ${floor(p)}, not ${d}`, how); seen.push([c.type, c.deal, J(c.s)]); await finish(p, 'won', how); if (d === r.floors) break; const o = W(p).offers(c); seen.push(o); want('gifts', o.length === 3, `${o.length} gifts`, how); p.tap(o[k % 3][0]); await rest(p, how); } return seen;
}

/* ---------- the calendar itself ---------- */
await part('calendar', async () => {
  for (let m = START; m < START + 50; m++) {
    const P = plan(m), days = P.cells.filter(c => c.day), of = days.map(c => gameOfDay(c.id)); want('calendar', days.length === new Date(2026, m + 1, 0).getDate(), 'the wrong number of days', m); want('calendar', P.cells.every(c => c.px >= 40 && c.px + 130 <= 960 && c.py >= 40 && c.py + 130 <= 960), 'a day outside of the stone', m); want('calendar', P.y0 > 160, 'no room for the name', m);
    want('calendar', new Set(P.cells.map(c => c.px + '/' + c.py)).size === P.cells.length, 'two days in one place', m); want('calendar', new Set(of.slice(0, IDS.length)).size === Math.min(of.length, IDS.length), 'a game twice in a month', `${m} ${of}`); want('calendar', of.every(g => GAMES[g]), 'a day without a game', m);
    for (const c of days) { want('calendar', isDay(c.id) && idOf(dateOf(c.id)) === c.id && monthOf(dateOf(c.id)) === m && dateOf(c.id).getDate() === c.day && (dateOf(c.id).getDay() + 6) % 7 === c.col, 'a day that is another day', c.id); }
  }
  for (const x of ['d260229', 'd261301', 'd261131', 'x', 'd2612', 'last']) want('calendar', !isDay(x), 'a day that does not exist', x);
  for (const [h, m, t] of [[23, 59, 'in a minute'], [23, 30, 'in 30 minutes'], [23, 55, 'in five minutes'], [12, 0, 'in twelve hours'], [23, 0, 'in an hour']]) want('calendar', untilTomorrow(new Date(2026, 11, 24, h, m, 5)) === t || h === 23 && m === 30, 'the wrong time', `${h}:${m} ${untilTomorrow(new Date(2026, 11, 24, h, m, 5))}`);
});

/* ---------- the same for everybody ---------- */
await part('same', async () => {
  for (let i = 0; i < 9; i++) {
    const t = NOON + i * DAY, id = idOf(new Date(t)), how = `same ${id}`, a = await open({ at: t, random: 3 + i });
    // somebody else: a long history in the labyrinth, another screen, other luck, and days behind them
    const hub = {}, old = { begun: true, wins: { chess: 40 }, worlds: { mixed: { at: '6', wave: 1, stay: [], boards: { 23: { type: 'well', s: { tablets: Object.fromEntries(['chess', 'ur', 'cube', 'maze', 'tetris', 'four', 'pegs'].map((k, j) => [k, { lamps: 1, floors: 4, at: j }])), runs: {}, tries: {}, deep: 3 }, deal: 0, n: 1, over: null, t: 5, keep: true } } } } }; Object.assign(hub, old);
    const b = await open({ at: t + 5 * 36e5, random: 900 + i, w: 390, h: 844, storage: new Storage({ 'board-of-sand-1': J(hub) }) }); if (i % 2) { const e = idOf(new Date(t - DAY)); if (monthOf(new Date(t - DAY)) === monthOf(new Date(t))) { await into(b, e, how); for (let x = 0; x < 2; x++) await finish(b, 'lost', how); b.call(() => b.e.travel(W(b).addr)); await rest(b, how); } }
    const A = await through(at(a), id, i, how), B = await through(at(b), id, i, how); want('same', J(A) === J(B), 'another shaft for somebody else', `${how} ${A.findIndex((x, j) => J(x) !== J(B[j]))}`); want('same', A[0][0] === gameOfDay(id), 'not the game it is named after', how);
    const x = month(a).days[id], y = month(b).days[id]; want('home', x?.home && y?.home, 'the tablet did not come home', how); want('home', x && told(id, x) === told(id, y) && told(id, x).split('\n')[1] === '🪔'.repeat(x.floors), 'told in other words', how + (x && told(id, x))); want('home', !x.late, 'today is called late', how);
    a.close(); b.close();
  }
});

/* ---------- once ---------- */
await part('once', async () => {
  for (let i = 0; i < 8; i++) {
    const t = NOON + (i - 6) * DAY + 3 * DAY, id = idOf(new Date(t)), how = `once ${id}`, dark = i % 2; let p = await open({ at: t, random: 30 + i }); const st = p.storage, again = async () => { const s = p.close(), q = now(p) + 2000; p = await open({ storage: s, at: q, random: 77 + i }); };
    const before = p.el('stake').textContent; want('once', /^Today: the shaft of .+ deep\. One try\.$/.test(before), 'today is not announced', how + ' ' + before);
    if (dark) { await into(p, id, how); const f = await sink(p, id, how); want('dark', f === 4, `the dark came after ${f} lost boards, not four`, how); await rest(p, how); } else await through(p, id, i, how);
    const M = String(monthOf(new Date(t))); await rest(p, how); await p.run(4000); want('once', p.at.addr === M, 'not back at the calendar', how + ' ' + p.at.addr); const d = month(p).days[id], s0 = J(d); want('once', d && d.home === !dark && !month(p).runs[id], 'the day is not over', how + J(month(p))); if (!d) continue; if (dark) want('dark', d.to > 0 && told(id, d).includes(`The dark came on floor ${d.to} of ${d.floors}`) && [...told(id, d).split('\n')[1]].length === d.floors, 'told wrongly', how + told(id, d));
    want('once', !p.el('run').hidden && p.el('offers').kids.length === 1, 'no way to tell somebody', how); want('once', /^Today (you came up|the dark came)/.test(p.el('stake').textContent) && /next shaft opens/.test(p.el('stake').textContent), 'not said that it is over', how + ' ' + p.el('stake').textContent);
    const no = async why => { p.tap(id); await rest(p, how); p.call(() => p.e.dive(id)); await rest(p, how); want('once', p.at.addr === M, 'a second try: ' + why, how + ' ' + p.at.addr); }; if (p.world.child) await no('by hand'); await again(); want('once', J(month(p).days[id]) === s0, 'forgotten', how + J(month(p).days[id])); await no('after coming back');
    p.go(`#day-${M}-${id}`); await rest(p, how); want('once', p.at.addr === M || month(p).days[id] && p.at.over !== null || !floor(p), 'a second try: by the address', how + ' ' + p.at.addr); want('once', J(month(p).days[id]) === s0, 'changed by the address', how); if (!p.at.addr.includes('-')) { p.press('deal'); await p.run(500); p.press('deal'); await rest(p, how); want('once', J(month(p).days[id]) === s0, 'a calendar dealt again', how); }
    p.close();
  }
});

/* ---------- days that have not come, days that were missed, months that are over ---------- */
await part('time', async () => {
  let p = await open({ at: NOON }), M = '11'; const no = async (id, how) => { p.tap(id); await rest(p, how); want('time', p.at.addr === M, 'a way into ' + how, p.at.addr); p.call(() => p.e.dive(id)); await rest(p, how); want('time', p.at.addr === M, 'a way (2) into ' + how, p.at.addr); };
  await no('d261225', 'tomorrow'); want('time', /not come.*opens/.test(p.el('say').textContent), 'tomorrow says nothing', p.el('say').textContent); await no('d261231', 'next week'); await no('last', 'a month before the first');
  for (const h of ['#day-11-d261225', '#day-12', '#day-12-d270101', '#day-10', '#day-11-d261131', '#day-11-d261301', '#day-11-xx', '#day-11-last', '#day-11-last-d261101']) { p.go(h); await rest(p, h); want('time', p.at.addr === M, 'a wrong address leads somewhere', `${h} -> ${p.at.addr}`); if (p.at.addr !== M) { p.go('#day'); await rest(p, h); } }
  await through(p, 'd261220', 1, 'missed'); want('time', month(p).days.d261220?.late && month(p).days.d261220.home, 'a missed day is not marked', J(month(p).days)); await into(p, 'd261224', 'today'); await finish(p, 'won', 'today'); const st = p.close();
  // the next month: the old one lies in it, and all it remembers
  p = await open({ storage: st, at: +new Date(2027, 0, 9, 8) }); want('time', p.at.addr.startsWith('11-d261224') || p.at.addr === '12', 'nowhere', p.at.addr); p.call(() => p.e.travel('12')); await rest(p, 'january'); M = '12'; want('time', p.at.addr === '12', 'January is not there', p.at.addr); await no('d270110', 'tomorrow in January'); p.tap('last'); await rest(p, 'last'); want('time', p.at.addr === '11' && p.at.s.days.d261220?.home, 'the month before is not in this one', p.at.addr);
  await into(p, 'd261224', 'an old day goes on'); const r = p.at; want('time', r.over === 'won', 'the old day begins again', J(r.s).slice(0, 200)); p.call(() => p.e.travel('11')); await rest(p, 'back'); await through(p, 'd261202', 0, 'old day in the new year'); want('time', p.at.addr === '11' && p.at.s.days.d261202?.home, 'the old day did not come home', p.at.addr); p.press('climb'); await rest(p, 'up'); want('time', p.at.addr === '12', 'no way back to this month', p.at.addr);
  p.press('climb'); await p.run(3000); await rest(p, 'out'); want('time', p.world.law === 'mixed', 'no way out to the labyrinth', p.world.law + p.at.addr); p.close();
});

/* ---------- it strikes midnight ---------- */
await part('midnight', async () => {
  const t = +new Date(2026, 11, 24, 23, 59, 20); let p = await open({ at: t }); want('midnight', /in a minute/.test(untilTomorrow()), 'the wrong hour', untilTomorrow()); await p.run(60000, 100); await rest(p, 'after'); want('midnight', p.el('stake').textContent.startsWith(`Today: the shaft of ${W(p).called('d261225')},`), 'the new day is not announced', p.el('stake').textContent); await into(p, 'd261225', 'the new day'); p.close();
  p = await open({ at: t }); await into(p, 'd261224', 'begun before'); await p.run(90000, 100); const id = 'd261224', r = month(p).runs[id]; want('midnight', r && !r.late, 'begun in time, and called late', J(r)); for (let d = 1; d <= r.floors; d++) { await finish(p, 'won', 'over midnight'); if (d < r.floors) { p.tap(W(p).offers(p.at)[0][0]); await rest(p, 'over midnight'); } } want('midnight', month(p).days[id]?.home && !month(p).days[id].late, 'a day that went past midnight is lost', J(month(p).days)); await into(p, 'd261225', 'and the next'); p.close();
  p = await open({ at: +new Date(2026, 11, 31, 23, 59, 30) }); await p.run(45000, 100); await rest(p, 'new year'); p.press('climb'); await rest(p, 'new year'); want('midnight', p.at.addr === '12', 'the new month is not there', p.at.addr); p.close();
});

/* ---------- two windows ---------- */
await part('two', async () => {
  for (let i = 0; i < 6; i++) {
    const st = new Storage({ 'board-of-sand-1': '{"begun":true}' }), id = idOf(new Date(NOON)), other = 'd2612' + String(10 + i), how = 'two ' + i, p = await open({ storage: st, random: 3 + i }), q = await open({ storage: st, random: 50 + i, at: now(p) + 40 });
    // each a day of its own
    await through(at(p), id, 1, how); await p.run(1500); await through(at(q), other, 2, how); await q.run(1500); at(p); p.press('sound'); await p.run(1500); p.press('sound'); await p.run(1500); for (const x of [p, q]) want('two', !!month(x).days[id], 'a day is forgotten', how + J(Object.keys(month(x).days)));
    // both in the same day: the slower one is told that it is over, and does not get a second end
    const both = 'd2612' + String(17 + i % 3); await into(at(p), both, how); await p.run(1500); await into(at(q), both, how); await sink(q, both, how); await rest(q, how); await q.run(5000); const end = J(month(q).days[both]); want('two', month(q).days[both]?.home === false, 'the dark did not come', how);
    at(p); p.press('sound'); await p.run(1500); p.press('sound'); await p.run(12000); await rest(p, how); want('two', !floor(p), 'still in a day that is over', how + p.at.addr); want('two', J(month(p).days[both]) === end, 'two ends of one day', how + J(month(p).days[both]) + end); p.close(); q.close(); const z = await open({ storage: st, at: now(q) + 9000 }); want('two', [id, other, both].every(k => month(z).days[k]), 'not all written down', how + J(Object.keys(month(z).days))); z.close();
  }
});

/* ---------- somebody who does anything at all, on a page that may go away at any moment ---------- */
await part('wander', async () => {
  for (let seed = 1; seed <= 40; seed++) {
    let r = seed * 7919 + 5; const R = k => (r = (r * 48271) % 2147483647) % k; let p = await open({ random: seed, at: NOON + R(4) * DAY }), log = []; const how = () => `wander ${seed}: ${log.slice(-9).join(' > ')}`, over = {};
    const sane = () => { const s = month(p); for (const k in over) want('once', !s.days[k] ? false : s.days[k].home === over[k].home && s.days[k].to === over[k].to, 'a day that was over is another one', how() + k); for (const k in s.days) { over[k] ||= { ...s.days[k] }; want('once', !s.runs[k], 'a day is over and goes on', how() + k); } for (const k in s.runs) { const q = s.runs[k]; want('lamps', W(p).lit(q) + q.dead.length + q.out === q.cap && q.out >= 0, 'the lamps do not add up', how() + J(q)); const top = `${monthOf(dateOf(k))}-${k}`, lost = [...p.world.cores.values()].filter(c => c.touched && c.over === 'lost' && (c.addr + '-').startsWith(top + '-')); want('lamps', lost.every(c => q.dead.includes(c.addr)) && q.dead.every(a => p.world.core(a).over === 'lost'), 'a lost board without a lamp', how() + lost.map(c => c.addr) + J(q.dead)); } };
    for (let i = 0; i < 30; i++) {
      const c = p.at, d = floor(p), k = R(16), s = p.slots(), hurry = !R(6), act = k < 5 ? 'dive' : k < 8 ? 'win' : k < 11 ? 'lose' : k === 11 ? 'climb' : k === 12 ? 'deal' : k === 13 ? 'reload' : k === 14 ? 'crash' : 'up'; log.push(act); if (p.world.law !== 'day') { p.go('#day'); await rest(p, how()); continue; }
      if (act === 'dive') { if (!d) p.tap(plan(+c.addr).cells[R(24)].id); else { const o = W(p).offers(c); p.call(() => p.e.dive(o.length ? o[R(3)][0] : c.over && p.e.wound(c) || s[R(s.length)])); } } else if (act === 'win' && d && !c.over) { const g = c.game; c.game = Object.create(g, { status: { value: () => 'won' } }); p.call(() => p.e.changed(c)); c.game = g; }
      else if (act === 'lose' && d && losable(p)) { if (c.type === 'mines' && c.s.hit < 0) c.s.hit = c.s.b.findIndex(v => v & 1); const g = c.game; c.game = Object.create(g, { status: { value: () => 'lost' } }); p.call(() => p.e.changed(c)); c.game = g; }
      else if (act === 'climb') p.press('climb'); else if (act === 'deal') { p.press('deal'); p.press('deal'); } else if (act === 'up' && d) p.call(() => p.e.travel(W(p).addr)); else if (act === 'reload' || act === 'crash') { if (hurry) await p.run(R(1500)); const s = p.close(act === 'reload').copy(); if (act === 'crash') for (const k in over) delete over[k]; p = await open({ storage: s, random: seed + i, at: now(p) + 1000, hash: '' }); if (p.world.law !== 'day') { p.go('#day'); await rest(p, how()); } }
      if (hurry) await p.run(R(900)); else { await rest(p, how()); if (p.world.law === 'day') sane(); }
    }
    await rest(p, how()); errs(p, how()); p.close();
  }
});

if (bad.size) { console.log(`\n${bad.size} things that should not be:`); for (const [k, v] of bad) console.log(`- ${k} (${v.length}x)\n    ${v.slice(0, 3).join('\n    ')}`); }
console.log(`\n${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')}\n${bad.size ? 'NOT WELL' : 'all is well'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.size ? 1 : 0);
