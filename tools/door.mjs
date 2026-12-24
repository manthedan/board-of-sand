// A lost board is a door: loses a board, falls into the wound with a real tap, wins there, comes out and plays on, and checks every step.
// node tools/door.mjs [game-seed[:which loss] ..] [--phone] [--reduced] [--pics] [--flat] [--other]      --other: win in some other cell than the wound
import { open } from './browser.mjs'; import { loseHere, winHere } from './lose.mjs';
const args = process.argv.slice(2), on = k => args.includes('--' + k), list = args.filter(a => !a.startsWith('--')), games = list.length ? list : ['chess-3', 'four-3', 'tetris-3', 'tetris-3:40', '2048-3'], phone = on('phone'); let bad = 0;
for (const one of games) {
  const [hash, seed = 1] = one.split(':');
  const { p, errors, close } = await open({ url: `/site/index.html${on('flat') ? '?flat' : ''}#${hash}`, w: phone ? 390 : 1440, h: phone ? 844 : 900, dpr: phone ? 2 : 1, touch: phone, wait: 2500, init: on('reduced') ? "const o=matchMedia;window.matchMedia=q=>q.includes('reduced-motion')?{matches:true,addEventListener(){},addListener(){}}:o.call(window,q)" : undefined });
  const name = one.replace(':', '.') + (phone ? '-phone' : '') + (on('reduced') ? '-calm' : '') + (on('flat') ? '-flat' : ''), pic = on('pics') ? k => p.screenshot({ path: `shots/door-${name}-${k}.png` }) : () => {}, say = (ok, t) => { if (!ok) bad++; console.log(ok ? '  ok ' : '  NO ', t); };
  console.log(name); const lost = await p.evaluate(loseHere, { seed: +seed }); say(lost && lost.wound, 'lost, and there is a wound: ' + JSON.stringify(lost)); if (!lost) { await close(); continue; }
  await p.waitForTimeout(3200); await pic('1-lost');
  const at = await p.evaluate(other => { const e = sand.engine, c = e.cam.place.core, w = e.wound(c), k = e.game?.slots, ids = [...(c.v.map || new Map()).entries()].filter(([, x]) => !x.k.hide).map(([id]) => id), id = other ? ids.find(i => i !== w) : w; window.home_ = c; window.said_ = document.body.innerText; const m = c.v.map.get(id).m, d = e.dpr, [x, y] = e.toScreen(m[0] * 500 + m[2] * 500 + m[4], m[1] * 500 + m[3] * 500 + m[5]), b = e.canvas.getBoundingClientRect(); if (other) e.dive(id); return { id, x: b.left + x / d, y: b.top + y / d }; }, on('other'));
  if (!on('other')) phone ? await p.touchscreen.tap(at.x, at.y) : await p.mouse.click(at.x, at.y);
  await p.waitForTimeout(420); await pic('2-falling'); await p.waitForTimeout(2600); await pic('3-inside');
  const inside = await p.evaluate(() => { const e = sand.engine; return { slot: e.cam.place.slot, up: e.world.parent(e.cam.place.core).core === home_, game: e.cam.place.core.type, over: e.cam.place.core.over }; }); say(inside.up && inside.slot === at.id, `a tap at ${at.x | 0},${at.y | 0} falls into ${at.id}: ${JSON.stringify(inside)}`);
  if (inside.over) { await p.evaluate(() => sand.engine.redeal()); await p.waitForTimeout(2500); }
  const won = await p.evaluate(winHere, {}); say(won, 'won there: ' + JSON.stringify(won)); if (!won) { await close(); continue; }
  await p.waitForFunction(() => sand.engine.cam.place.core === home_ && !home_.over, null, { timeout: 9000, polling: 16 }).catch(() => {}); const t0 = Date.now();
  for (const t of [120, 450, 850, 1300, 2600]) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t0))); await pic(`4-back-${t}`); }
  await p.waitForFunction(() => !sand.engine.lock && !sand.engine.busy(home_), null, { timeout: 5000 }).catch(() => {});
  const back = await p.evaluate(() => ({ here: sand.engine.cam.place.core === home_, over: home_.over, hurt: !!home_.v.hurt, said: [...document.querySelectorAll('[role=status],[aria-live]')].map(x => x.textContent.trim()).filter(Boolean).join(' | ') })); say((back.here || back.over === 'won') && back.over !== 'lost' && back.over !== 'draw' && !back.hurt, 'back: ' + JSON.stringify(back));
  const moves = await p.evaluate(async () => { const e = sand.engine; let n = 0; for (let i = 0; i < 240 && n < 3 && !home_.over; i++) { if (e.settled && !e.lock && !e.busy(home_)) { const a = e.askHint(); if (a && !a.enter && e.play(a)) n++; } await new Promise(ok => setTimeout(ok, 60)); } return { n, over: home_.over }; });
  say(moves.n === 3 && moves.over !== 'lost' && moves.over !== 'draw' || moves.over === 'won' || back.over === 'won', 'and on: ' + JSON.stringify(moves)); await p.waitForTimeout(700); await pic('5-on');
  const err = [...new Set(errors)].filter(x => !/GPU stall|GL Driver/.test(x)); say(!err.length, 'nothing in the console' + (err.length ? ': ' + err.map(x => x.slice(0, 400)).join('\n') : '')); await close();
}
console.log(bad ? bad + ' things wrong' : 'all well'); process.exit(bad ? 1 : 0);
