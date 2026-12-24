// node --no-warnings --experimental-vm-modules tools/mirror.mjs [runs]
// The board inside itself has one law: where you are and what the board looks like are the same fact. Checked with random hands on the real page:
// falls, climbs, wheels both ways, keys, hints, pinches let go half way, reloads and crashes. After every one of them that comes to rest:
//   the board is the starting board, moved once for each cell in the path;   you are as many boards deep as the path is long, through the same lamps;
//   what is stored is what is on the board;   nothing is locked, nothing threw.
// And: following the hints always finishes, and lands on the next stage;  climbing out of the outermost board leaves for the labyrinth you came from.
import { Page } from './laws/page.mjs';
const N = +process.argv[2] || 60, around = (n, i) => { const r = i / n | 0, c = i % n; return [i, r && i - n, r < n - 1 && i + n, c && i - 1, c < n - 1 && i + 1].filter((x, k) => k === 0 || (x !== false && !(x === 0 && ((k === 1 && !r) || (k === 3 && !c))))); };
let seen = 0, wins = 0, leaves = 0, reloads = 0, most = 0; const bad = [];
const starts = new Map();
/** The lamps a stage begins with, asked of a page that has never played it. */
async function start(k, deal) { const id = k + '/' + deal; if (!starts.has(id)) { const p = await Page.open({ hash: '#mirror-' + k }); await p.run(300); const w = p.world, c = w.core(String(k)); if (deal) { c.deal = deal; w.deal(c); } starts.set(id, structuredClone(c.s.on || c.s.p)); p.close(); } return starts.get(id); }
/** The tiles between a place and the gap move up, one at a time, if they are in one line. (Not the way the game does it.) */
function push(p, n, from) { const z = p.indexOf(0), row = (from / n | 0) === (z / n | 0), col = from % n === z % n; if (from < 0 || from === z || !row && !col) return; for (const d = (row ? 1 : n) * Math.sign(from - z); p.indexOf(0) !== from;) { const g = p.indexOf(0); p[g] = p[g + d]; p[g + d] = 0; } }
async function law(p, what) {
  if (p.world.law !== 'mirror' || p.at.over) return; seen++; const c = p.at, s = c.s, want = [...(await start(+c.addr, c.deal))]; for (const x of s.path) if (s.on) for (const j of around(s.n, +x.slice(1))) want[j] ^= 1; else push(want, s.n, want.indexOf(+x.slice(1)));
  const say = t => bad.push(`${what}: ${t} (stage ${c.addr}, path ${s.path.join(' ')})`);
  if (String(want) !== String(s.on || s.p)) say(`the board is ${s.on || s.p} and the way in says ${want}`);
  const way = []; for (let q = p.e.cam.place; way.length < s.path.length && q.up; q = q.up) way.unshift(q.slot); if (String(way) !== String(s.path)) say(`you are in ${way.join(' ') || 'the outermost board'}`);
  if (p.e.lock) say('locked at rest'); if (p.errors.length) say('threw ' + p.errors.splice(0)[0].slice(0, 300)); most = Math.max(most, s.path.length);
}
for (let run = 0; run < N; run++) {
  let r = run * 7919 + 13; const rnd = n => (r = (r * 48271) % 2147483647) % n, k = run % 14, did = []; let p = await Page.open({ hash: '#mirror-' + k, random: run + 3, ...(run % 3 === 2 ? { w: 390, h: 844 } : {}), reduced: run % 5 === 4 }); await p.run(400); await law(p, `run ${run}: the start`);
  for (let i = 0; i < 26 && p.world.law === 'mirror'; i++) {
    const c = p.at, n = c.s.n, any = () => { const x = rnd(n * n); return c.s.on ? 'c' + x : x ? 't' + x : 'gap'; }, slot = any(), dt = rnd(4) ? 25 : 400, what = ['fall', 'fall', 'fall', 'wheel in', 'wheel in', 'wheel out', 'climb', 'key out', 'hint', 'half way', 'back and forth', 'reload', 'crash', 'again'][rnd(14)]; did.push(what + (/(fall|in|way|forth)$/.test(what) ? ' ' + slot : ''));
    if (what === 'fall') p.tap(slot); else if (what === 'hint') { p.press('hint'); await p.run(300); p.hint(); }
    else if (what === 'wheel in') for (let j = 0; j < 14; j++) { p.wheel(-120, slot); await p.run(20 + rnd(50), dt); } else if (what === 'wheel out') for (let j = 0; j < 10; j++) { p.wheel(120); await p.run(20 + rnd(50), dt); }
    else if (what === 'climb') p.press('climb'); else if (what === 'key out') p.key('Escape'); else if (what === 'again') p.press('deal');
    else if (what === 'half way') { p.tap(slot); await p.run(rnd(500)); p.wheel(rnd(2) ? 120 : -120); } else if (what === 'back and forth') { p.tap(slot); await p.run(rnd(900)); p.press('climb'); await p.run(rnd(300)); p.tap(any()); }
    else { const calm = p.quiet && rnd(2); await p.run(calm ? 1500 : rnd(700)); const st = p.close(what === 'reload'), o = { storage: st, hash: p.location.hash, random: run + i, w: p.w, h: p.h }, was = [c.addr, [...c.s.path]]; reloads++; p = await Page.open(o); await p.run(400);
      if ((what === 'reload' || calm) && !c.over && p.world.law === 'mirror' && String([p.at.addr, p.at.s.path]) !== String(was)) bad.push(`run ${run}: reloaded in ${was} and came back in ${[p.at.addr, p.at.s.path]}`); }
    if (rnd(4)) { if (!(await p.until(() => p.quiet, 20000, dt))) bad.push(`run ${run}: never came to rest after ${did.join(', ')}`); await p.run(150); await law(p, `run ${run}: ${did.slice(-6).join(', ')}`); }
  }
  if (p.world.law !== 'mirror') { leaves++; if (p.errors.length) bad.push(`run ${run}: threw on leaving ${p.errors[0].slice(0, 300)}`); }
  p.close();
  // and a player who takes every hint
  if (run < 24) {
    const q = await Page.open({ hash: '#mirror-' + run, random: run + 1 }); await q.run(400); const from = +q.at.addr; let i = 0;
    for (; i < 160 && +q.at.addr === from; i++) { if (!q.hint()) { bad.push(`stage ${from}: no hint with the board ${q.at.s.on || q.at.s.p}`); break; } await q.until(() => q.quiet, 20000); await q.run(100); }
    if (+q.at.addr !== from + 1) bad.push(`stage ${from}: ${i} hints led to stage ${q.at.addr}`); else { wins++; await law(q, `after winning stage ${from}`); if (q.at.s.path.length) bad.push(`stage ${from}: the next one began ${q.at.s.path.length} deep`); } q.close();
  }
}
{ const p = await Page.open({ hash: '#mirror-1' }); await p.run(400); p.press('climb'); await p.until(() => p.world.law !== 'mirror', 9000); if (p.world.law === 'mirror') bad.push('climbing out of the outermost board went nowhere'); await p.until(() => p.quiet); if (p.errors.length) bad.push('leaving threw ' + p.errors[0].slice(0, 300)); p.close(); }
{ // a wobble on the outermost edge: out of the last board, and back in before coming to rest, is no move at all
  let held = 0; for (let i = 0; i < 40; i++) {
    const p = await Page.open({ hash: '#mirror-2', random: i + 1 }); await p.run(400); const e = p.e, was = String(p.at.s.on); let out = false; for (let j = 0; j < 40 && !out; j++) { p.wheel(120); await p.run(25 + i % 3 * 10); out = p.world.left; }
    for (let j = 0; j < 40 && p.world.left && p.world.law === 'mirror'; j++) { p.wheel(-120); await p.run(25 + i % 3 * 10); } if (p.world.law !== 'mirror' || !out) { p.close(); continue; } await p.until(() => p.quiet); await p.run(300); held++;
    if (p.world.law !== 'mirror') bad.push('came back in, and was put out all the same'); else { const k = p.at.s.path.length; await law(p, 'the wobble ' + i); if (k > 1) bad.push(`the wobble counted as ${k} moves`); if (!k && String(p.at.s.on) !== was) bad.push('the wobble changed the lamps'); } p.close();
  } if (!held) bad.push('no wobble came back in time: the check checked nothing'); else console.log(`${held} wobbles`);
}
console.log(`${N} runs, ${seen} times at rest, up to ${most} boards deep, ${reloads} reloads and crashes, ${leaves} walked out, ${wins} stages finished by hints`); for (const b of bad.slice(0, 12)) console.log('  ' + b); console.log(bad.length ? `${bad.length} faults` : 'the law holds'); process.exit(bad.length ? 1 : 0);
