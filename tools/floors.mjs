// node --no-warnings --experimental-vm-modules tools/floors.mjs [long]
// What the page promises about the floors, held against what happens, on the real page without a browser:
//   the chain     "Win here, and four boards fall": exactly those boards fall, in that order, and no other;
//   the stake     a stake is told for a win here: the board around changes when you win. One is told from outside: so does it from there;
//   the way       "One of its cells holds the way": it does, and after enough wins inside the board can be finished from its own floor. A hint there leads into a cell that helps;
//   the loss      a lost board has a cell that brings it back, any win inside is received, and after it the board can be played on.
import { Page, GAMES } from './laws/page.mjs'; import { WORDS } from './laws/hand.mjs';
const long = process.argv.includes('long'), J = JSON.stringify, ids = Object.keys(GAMES), bad = new Map(), n = { chain: 0, longest: 0, stake: 0, way: 0, loss: 0, back: 0 }, t0 = Date.now();
const no = (law, what, how) => { const k = law + ': ' + what; bad.set(k, [...(bad.get(k) || []), how]); }, lit = p => p.until(() => !p.doc.body.classList.contains('dark'));
/** The board you stand in is won, now, by whatever means. */
async function win(p) { const e = p.e, c = p.at; c.over = 'won'; c.overAt = e.now; c.v.run = false; c.owed = true; c.touched = true; c.ver++; p.world.stamp(c); e.hooks.won?.(c); p.call(() => { e.cascade(); }); await p.run(50); if (!(await p.until(() => p.quiet, 60000, 50))) no('chain', 'never came to rest', p.location.hash); }
const errs = (p, how) => { for (const x of p.errors.splice(0)) no('error', x.split('\n').slice(0, 3).join(' ').slice(0, 240), how); };
const around = p => { const out = []; for (let q = p.e.cam.place, i = 0; i < 40; i++) { q = p.e.up(q); out.push(q.core); } return out; };

/* ---------- the chain and the stake ---------- */
{ const spots = []; for (let i = 6; i < (long ? 60 : 36); i++) spots.push('mixed9-' + i, `mixed9-${i}-?`); for (const g of ids) for (let i = 2; i < (long ? 22 : 12); i++) spots.push(`${g}-${i}`, `${g}-${i}-?`);
  for (const at of spots) { const p = await Page.open({ hash: '#' + at.replace('-?', ''), random: spots.indexOf(at) + 2 }); await lit(p); await p.run(200);
    if (at.endsWith('?')) { const s = p.slots(), slot = s[spots.indexOf(at) * 7 % s.length]; p.go(`#${at.slice(0, -2)}-${slot}`); await p.run(300); }
    const e = p.e, here = p.location.hash; if (p.at.over) { p.close(); continue; } const place = e.cam.place, u = e.up(place), said = e.fuse(), outs = around(p), was = new Map(outs.map(c => [c, c.over])), ver = u.core.ver, stake = p.el('stake').textContent;
    const words = stake.match(/^Win here, and (\w+) boards fall/)?.[1], NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], count = NUM.indexOf(words) < 0 ? +words : NUM.indexOf(words); if (words && count !== said.length + 1) no('chain', `the page says ${words}, the engine ${said.length + 1}`, here); if (!words && said.length > 1) no('chain', 'a chain is not told', here);
    if (stake && !words && u.core !== p.at) { n.stake++; }
    await win(p); errs(p, here); n.chain++; n.longest = Math.max(n.longest, said.length + 1);
    const fell = [...new Set(outs)].filter(c => c.over === 'won' && was.get(c) !== 'won').map(c => c.addr); if (J(fell) !== J(said.map(c => c.addr))) no('chain', 'other boards fell than were said', `${here}: said ${said.map(c => c.type + ' ' + c.addr)}, fell ${fell}`);
    if (stake && !stake.startsWith('You') && u.core !== p.at && u.core.ver === ver) no('stake', 'told, and the board around did not change', `${here}: ${stake}`); p.close(); } }

/* ---------- no way from this floor ---------- */
for (const g of ids) { const G = GAMES[g]; if (!G.shut) continue; const w0 = await Page.open({ hash: `#${g}-3` }), list = []; for (let i = 3; i < 60 && list.length < (long ? 8 : 3); i++) if (w0.world.isSealed(String(i))) list.push(i); for (let i = 3; i < 60 && list.length < (long ? 12 : 5); i++) if (w0.world.isNear(i) && w0.e.shut(w0.world.core(String(i)))) list.push(i); w0.close(); if (!list.length) no('way', 'no sealed board in sixty floors', g);
  for (const i of list) { const p = await Page.open({ hash: `#${g}-${i}`, random: i }); await lit(p); await p.run(250); const e = p.e, c = p.at, here = p.location.hash; n.way++; let k = 0;
    if (p.world.isSealed(String(i)) && !e.shut(c)) no('way', 'a sealed board does not say so', here); if (e.shut(c) && !/cannot be finished from here/.test(p.el('way').textContent)) no('way', 'shut, and the page does not say so', here);
    for (; k < 12 && !c.over && e.shut(c); k++) { const a = e.askHint(); if (!a?.enter) { no('way', 'the hint does not lead inside', here); break; } const ver = c.ver; p.call(() => e.dive(a.slot)); await p.until(() => p.quiet && p.at !== c, 6000); if (p.at === c) { no('way', 'could not go in', here); break; } if (p.at.over === 'won') { no('way', 'the hint leads into a board already won', `${here} ${a.slot}`); break; } await win(p); await p.run(200); errs(p, here); if (c.ver === ver) { no('way', 'a win inside changed nothing', `${here} ${a.slot}`); break; } if (p.at !== c && !c.over) break; }
    if (!c.over && e.shut(c)) no('way', `still shut after ${k} wins inside`, here); else if (!c.over) { let j = 0; for (; j < 900 && !c.over && p.at === c && !e.shut(c); j++) { p.hint(); await p.run(100, 50); } if (c.over !== 'won' && (!G.wound || !c.over)) no('way', `open, and not finished after ${j} hints (${c.over || 'still going'})`, here); }
    errs(p, here); p.close(); } }

/* ---------- a lost board ---------- */
for (const g of ids) { const G = GAMES[g]; if (!G.wound) continue; let got = 0; for (let i = 3; i < 90 && got < (long ? 8 : 3); i++) { const p = await Page.open({ hash: `#${g}-${i}`, random: i + 5 }); await lit(p); await p.run(200); const e = p.e, c = p.at, here = p.location.hash; let r = i * 7907 + 1; const rnd = k => (r = (r * 48271) % 2147483647) % k;
    for (let j = 0; j < (g === 'pegs' ? 6000 : 500) && !c.over && p.at === c; j++) { const s = p.slots(c); if (g === 'tetris') p.key(' '); else if (g === '2048') p.key(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][rnd(4)]); else if (g === 'word') for (const k of [...Array(c.s.sel.length).fill('Backspace'), ...WORDS[rnd(WORDS.length)], 'Enter']) p.key(k); else if (g === 'snake') { if (!c.v.run && j < 3) p.key('ArrowUp'); } else p.tap(s[rnd(s.length)]); await p.run(60, 30); if (c.game.pending?.(c.s)) await p.run(400, 40); }
    if (!c.over || c.over === 'won' || p.at !== c) { p.close(); continue; } got++; n.loss++; await p.run(900); const w = e.wound(c); if (!w) { no('loss', 'nothing in it can bring it back', here); p.close(); continue; } if (!p.slots(c).includes(w)) { no('loss', 'the cell that beat you is not on the board', `${here} ${w}`); }
    if (!/Win inside .+/.test(p.el('say').textContent)) no('loss', 'the page does not say how to go on', `${here}: ${p.el('say').textContent}`);
    const others = p.slots(c).filter(s => !p.world.loopAt(c, s) && p.world.child(c, s).over !== 'won'), slot = got % 2 ? w : others[rnd(others.length)], ver = c.ver; if (slot === w) p.tap(w); else p.call(() => e.dive(slot)); await p.until(() => p.quiet && p.at !== c, 6000); if (p.at === c) { no('loss', 'could not go in', `${here} ${slot}`); p.close(); continue; }
    await win(p); await p.run(200); errs(p, here); n.back++; if (c.ver === ver) no('loss', 'the win inside was not received', `${here} ${slot}`); else if (c.over && c.over !== 'won' && c.game.status(c.s) !== c.over) no('loss', 'over, and not over', here); else if (c.over && c.over !== 'won') no('loss', 'still lost after a win inside', `${here} ${slot}${slot === w ? ', the wound' : ''}`);
    else if (!c.over && p.at === c) { const v = c.ver; let j = 0; for (; j < 6 && c.ver === v && !c.over && p.at === c; j++) { if (g === 'snake') p.key('ArrowUp'); p.hint(); await p.run(700, 50); } if (c.ver === v && p.at === c && !e.askHint()?.enter) no('loss', 'back, and no move to make', here); }
    errs(p, here); p.close(); } if (!got) no('loss', 'never managed to lose', g); }

console.log(`${n.chain} wins, the longest chain ${n.longest}; ${n.stake} stakes; ${n.way} boards with no way from their floor; ${n.loss} losses, ${n.back} wins inside them; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const [k, v] of [...bad].slice(0, 40)) console.log(`  ${k}   x${v.length}   ${v.slice(0, 3).join(' | ').slice(0, 420)}`); console.log(bad.size ? `${bad.size} promises broken` : 'every promise kept'); process.exit(bad.size ? 1 : 0);
