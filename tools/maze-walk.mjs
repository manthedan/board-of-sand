// Walks out of a labyrinth into the one around it, two walks on, into the labyrinth in the room it has come to, and out of that one again: on the real page, with real hands.
// node tools/maze-walk.mjs [desktop|phone] [keys|swipes|drag] [picture prefix] [flat] [reduced]
import { open } from './browser.mjs';
const [size = 'desktop', hand = 'keys', pre = '', ...how] = process.argv.slice(2), phone = size === 'phone', [w, h] = phone ? [390, 844] : [1360, 850];
const { p, errors, close } = await open({ url: `/site/index.html${how.includes('flat') ? '?flat' : ''}#maze-6`, w, h, dpr: phone ? 2 : 1, touch: phone, wait: 200, init: how.includes('reduced') ? 'const m = matchMedia; window.matchMedia = q => /reduced-motion/.test(q) ? { matches: true, addEventListener() {} } : m.call(window, q);' : undefined });
await p.waitForTimeout(3000); const cdp = await p.context().newCDPSession(p); let shots = 0, fail = 0;
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], KEY = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'], NAME = ['right', 'down', 'left', 'up'];
const say = (ok, t) => { if (!ok) fail++; console.log((ok ? 'ok    ' : 'FAIL  ') + t); }, wait = ms => p.waitForTimeout(ms), shot = async n => { if (pre) await p.screenshot({ path: `shots/${pre}-${shots++}-${n}.png` }); };
const look = () => p.evaluate(async () => { const g = (await import(new URL('js/games/maze.js', document.baseURI).href)).default, e = sand.engine, c = e.cam.place.core, s = c.s, u = e.up(e.cam.place).core; return { addr: c.addr, here: s.path.at(-1), n: s.n, w: s.w, doors: s.doors, goal: s.goal, busy: e.busy(c) || !e.settled, gates: g.gates(s, c.v), out: u.s.path.at(-1), up: u.addr, slot: e.cam.place.slot, s: JSON.stringify(s), frame: e.frame, dpr: e.dpr }; });
const calm = async () => { for (let i = 0; i < 100; i++) { const q = await look(); if (!q.busy) return q; await wait(60); } throw Error('never at rest'); };
const next = (q, i, d) => { const c = i % q.n + D[d][0], r = ((i / q.n) | 0) + D[d][1]; return c < 0 || r < 0 || c >= q.n || r >= q.n ? -1 : r * q.n + c; };
const free = (q, i, d) => ((parseInt(q.w[i], 16) >> d) & 1) && !q.doors.some(([a, b]) => (a === i && b === d) || (a === next(q, i, d) && b === ((d + 2) & 3)));
/** First step of the shortest walk to one of these rooms, and how far it is. */
function lead(q, to) { const seen = new Map([[q.here, [-1, 0]]]), l = [q.here]; for (const i of l) { if (to.includes(i)) return seen.get(i); for (let d = 0; d < 4; d++) if (free(q, i, d) && !seen.has(next(q, i, d))) { const [f, k] = seen.get(i); seen.set(next(q, i, d), [f < 0 ? d : f, k + 1]); l.push(next(q, i, d)); } } return null; }
/* hands */
let at = null; const fire = (type, x, y) => phone ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y, id: 1 }] }) : type === 'move' ? p.mouse.move(x, y) : p.mouse[type]();
const middle = async q => [q.frame.cx / q.dpr, q.frame.cy / q.dpr], pitch = q => q.frame.size / q.dpr * .92 / q.n;
async function down(x, y) { if (!phone) await p.mouse.move(x, y); at = [x, y]; await fire('down', x, y); }
async function pull(d, px) { for (let i = 1; i <= 8; i++) { at = [at[0] + D[d][0] * px / 8, at[1] + D[d][1] * px / 8]; await fire('move', ...at); await wait(12); } }
async function step(q, d) {
  if (hand === 'keys') { await p.keyboard.press(KEY[d]); return; }
  if (hand === 'swipes') { await down(...await middle(q)); await pull(d, 60); await fire('up', ...at); return; }
  if (!at) { await down(...await middle(q)); await pull(d, 18); } let was = q.s + q.addr;
  for (let i = 0; i < 14; i++) { await pull(d, 14); const r = await look(); if (r.busy || r.s + r.addr !== was) return; }
}
async function press(q, d) {      // hold the step until the room swallows us
  if (hand === 'keys') { await p.keyboard.down(KEY[d]); for (let i = 0; i < 60 && (await look()).addr === q.addr; i++) { await wait(33); await p.keyboard.down(KEY[d]); } await p.keyboard.up(KEY[d]); return; }
  if (hand === 'swipes') { await wait(100); await down(...await middle(q)); await pull(d, 60); }
  for (let i = 0; i < 60 && (await look()).addr === q.addr; i++) await wait(80);
  if (hand === 'swipes') await fire('up', ...at);
}
const walk = async (q, to, most = 60) => { while (most-- && !to.includes(q.here)) { if (process.env.TALK) console.log(q.addr, q.here, "->", to.join(), "finger", at?.map(Math.round).join()); const l = lead(q, to); if (!l) throw Error('no way'); await step(q, l[0]); await wait(90); q = await calm(); } return q; };

let q = await calm(); await shot('in'); const exits = (q, but = -1) => q.gates.map((r, d) => [r, d]).filter(([r, d]) => r >= 0 && d !== but && lead(q, [r]));
for (const round of [1, 2]) {
  const outer = await p.evaluate(() => { const u = sand.engine.up(sand.engine.cam.place).core, s = u.s; return { n: s.n, w: s.w, doors: s.doors, here: s.path.at(-1), addr: u.addr }; }), slot = q.slot;
  const ways = exits(q).filter(([, d]) => free(outer, outer.here, d) || round === 2).sort((a, b) => lead(q, [a[0]])[1] - lead(q, [b[0]])[1]); if (!ways.length) { say(false, 'no gate to walk to'); break; }
  const [room, d] = ways[0]; q = await walk(q, [room]); if (hand !== 'drag') await shot('gate');      // a finger must not rest here while a picture is taken
  const before = q.s;
  await step(q, d); await wait(420); await shot('climb'); await wait(500); let r = await calm(); await wait(500); r = await calm(); await shot('out');
  say(r.addr === outer.addr, `${round}: out of ${q.addr} through the gate on the ${NAME[d]} into ${r.addr}`); const left = await p.evaluate(a => JSON.stringify(sand.world.core(a).s), q.addr);
  say(left === before, `${round}: the board inside is as it was left`); const can = 'r' + outer.here === slot && free(outer, outer.here, d);
  say(can ? r.here !== outer.here : r.here === outer.here, `${round}: the great spool ${can ? 'has gone on' : 'stays'}: ${outer.here} -> ${r.here}`); if (round === 2 || r.addr !== outer.addr) break;
  let last = d; for (let i = 0; i < 2; i++) { const o = [0, 1, 2, 3].filter(k => free(r, r.here, k) && next(r, r.here, k) !== r.goal), k = o.find(k => k !== ((last + 2) & 3)) ?? o[0]; if (k === undefined) break; await step(r, k); await wait(90); r = await calm(); last = k; }
  await shot('on'); const wall = [0, 1, 2, 3].find(k => !free(r, r.here, k) && r.gates[k] !== r.here); if (hand === 'swipes') { const k = [0, 1, 2, 3].find(k => free(r, r.here, k)); await press(r, k); } else await press(r, hand === 'keys' ? wall : last);
  await wait(300); q = await calm(); await shot('into'); say(q.addr !== r.addr && q.slot === 'r' + q.out && q.up === r.addr, `${round}: held the step, and is in ${q.addr}, room ${q.out} of ${q.up}`); if (q.addr === r.addr) break;
}
if (at && hand === 'drag') await fire('up', ...at); await wait(300); say(!errors.length, 'no errors ' + [...new Set(errors)].slice(0, 3).join(' | ')); await close(); process.exit(fail ? 1 : 0);
