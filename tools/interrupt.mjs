// The laws of delivery and liveness once more, in the real browser with the 3D stage: node tools/interrupt.mjs [folder for pictures] [site path]
import { open } from './browser.mjs';
const shots = process.argv[2], url = process.argv[3] || '/site/index.html'; let bad = 0;
const lit = p => p.waitForFunction(() => window.sand && !document.body.classList.contains('dark'), null, { timeout: 30000 });
const rest = p => p.waitForFunction(() => { const e = sand.engine; return e.settled && !e.lock; }, null, { timeout: 40000 }).then(() => true, () => false);
const see = p => p.evaluate(() => { const e = sand.engine, w = sand.world; return { at: e.cam.place.core.addr, begun: sand.mem.begun, won: Object.values(sand.mem.wins).reduce((a, b) => a + b, 0), boards: Object.entries({ ...w.saved, ...Object.fromEntries([...w.cores].filter(([, c]) => c.touched)) }).map(([addr, c]) => `${addr} ${c.type} ${c.over || 'open'} n${c.n}${c.owed ? ' OWED' : ''}`) }; });
const win = p => p.evaluate(async () => { const e = sand.engine, c = e.cam.place.core; for (let i = 0; i < 400 && !c.over; i++) { const a = e.askHint(); if (a) e.play(a); if (!c.over) await new Promise(r => setTimeout(r, 90)); } return c.over; });
const say = (ok, name, x) => { if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', name, JSON.stringify(x)); };
for (const ms of [0, 300, 900, 1500, 2600]) {      // the opening, cut short
  const { p, close, errors } = await open({ url, wait: 100 }); await lit(p); await p.waitForTimeout(300); await win(p); await p.waitForTimeout(ms); await p.reload(); await lit(p);
  if (shots && ms === 300) { await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/again-1.png` }); await p.waitForTimeout(900); await p.screenshot({ path: `${shots}/again-2.png` }); }
  const ok = await p.waitForFunction(() => sand.mem.begun && sand.engine.settled && !sand.engine.lock, null, { timeout: 45000 }).then(() => true, () => false); if (shots && ms === 300) { await p.waitForTimeout(1200); await p.screenshot({ path: `${shots}/again-3.png` }); }
  const x = await see(p); say(ok && x.won === 6 && !errors.length, `opening, page reloaded ${ms} ms after the win`, [x.at, x.begun, x.won, errors]); await close();
}
for (const ms of [0, 300, 1200, 2200]) {      // a win in play, cut short
  const { p, close, errors } = await open({ url: url + '#mixed-6', wait: 100 }); await lit(p); await p.waitForTimeout(300); const over = await win(p); await p.waitForTimeout(ms); await p.reload(); await lit(p); await p.waitForTimeout(600); const ok = await rest(p); await p.waitForTimeout(300); const x = await see(p);
  say(ok && over === 'won' && x.boards.some(b => /^7 .* n1$/.test(b)) && !errors.length, `mixed-6 won, page reloaded after ${ms} ms`, [x.at, x.boards, errors]); await close();
}
for (const ms of [200, 900, 1500, 2200]) {      // a win, and Back pressed in the middle of it
  const { p, close, errors } = await open({ url: url + '#mixed-6', wait: 100 }); await lit(p); await p.waitForTimeout(300); await win(p); await p.waitForTimeout(ms); await p.evaluate(() => { location.hash = '#mixed-12'; }); await p.waitForTimeout(1500); const ok = await rest(p), x = await see(p);
  const before = x.at; await p.keyboard.press('Escape'); await p.waitForTimeout(300); const moves = await p.evaluate(() => !sand.engine.settled); await rest(p); const y = await see(p); say(ok && before === '12' && moves && x.boards.some(b => /^7 .* n1$/.test(b)) && !errors.length, `mixed-6 won, gone to mixed-12 after ${ms} ms`, [before, 'then out to ' + y.at, x.boards, errors]); await close();
}
console.log(bad ? bad + ' bad' : 'all ok'); process.exit(bad ? 1 : 0);
