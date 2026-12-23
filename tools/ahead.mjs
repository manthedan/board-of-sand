// Boards are cut in slices, and some of them before anybody asks (stage.js: early, ahead). Is such a board the same, stone for stone, as one cut in one go? And is it thrown away when a move was made meanwhile?
// node tools/ahead.mjs [phone|desktop] [boards]
import { open } from './browser.mjs';
const [what = 'phone', most = 1500] = process.argv.slice(2), ph = what === 'phone', { p, errors, close } = await open({ url: '/site/index.html#mixed-6-c0', w: ph ? 390 : 1440, h: ph ? 844 : 900, dpr: 1, touch: ph, wait: 4000 });
const r = await p.evaluate(async most => {
  const e = sand.engine, w = e.world, by = {}, q = [e.cam.place.core], bad = [], out = { boards: 0, slices: 0, stale: 0, wrong: 0, moved: 0 }; e.step = () => {};      // the clock stands
  const say = n => { const k = l => l.map(o => o.map(x => x?.key ?? (typeof x === 'number' ? Math.fround(x) : x))); return JSON.stringify([k(n.base), [...n.cells].map(([id, c]) => [id, c.top, c.h, k(c.tile), k(c.face)]), k(n.over), [...n.where], n.pass, n.ver, n.until]); };
  const bare = c => { const v = c.v; delete v.map; delete v.ver; delete v.tint; v.stones = v.ahead = null; }, whole = (c, t) => { bare(c); return say(e.carving(c, t)); };
  while (q.length && out.boards < most) {
    const c = q.shift(), t = c.v.tint || '#24499f'; let ids; { const l = e.layout(c, t); ids = [...l.values()]; } for (const x of ids.slice(0, 30)) { const k = w.child(c, x.k.id, true); if (k) { k.v.tint = x.k.tint; if (x.k.pass !== undefined) k.v.pass = x.k.pass; const n = by[k.type || k.game.id] = (by[k.type || k.game.id] || 0) + 1; if (n < most / 14) q.push(k); } }
    if (c.game.board3 || c.game.live?.(c.s, c.v, e.now)) continue; const want = whole(c, t); bare(c); let n = 0; do { e.budget = 0; n++; } while (!e.early(c, t) && n < 1e4);
    if (c.v.map || c.v.stones) bad.push(c.game.id + ' leaves traces'); out.boards++; out.slices += n; if (say(e.carving(c, t)) !== want) { out.wrong++; bad.push(c.game.id + ' ' + c.addr); }
    // half cut, and then a move is made: the half-cut board must not be used
    const { Rng } = await import(new URL('js/lib.js', document.baseURI).href); bare(c); e.budget = 0; e.early(c, t); const ver = c.ver, m = !c.over && c.game.auto?.(c.s, new Rng(ver + 1)); if (!m || !c.game.act(c.s, m, { v: c.v, now: e.now, rng: new Rng(5), sound() {}, say() {}, wait() {} })) continue;
    c.ver++; if (c.game.live?.(c.s, c.v, e.now)) continue; const got = say(e.carving(c, t)), moved = whole(c, t); if (moved !== want.replace(`,${ver},0]`, `,${ver + 1},0]`)) out.moved++; if (got !== moved) { out.stale++; bad.push(c.game.id + ' as before the move'); }
  }
  return { ...out, games: Object.keys(by).length, bad: bad.slice(0, 8) };
}, +most);
console.log(what + ':', JSON.stringify(r), 'errors', errors.length, errors[0] || ''); if (r.wrong || r.stale || r.bad.length || errors.length || r.boards < 300 || r.moved < 100 || r.slices < r.boards * 5) process.exitCode = 1; await close();
