// What a second reader of the code asked: does it hold where hardly anybody goes?   node tools/edges.mjs [site path] [name]
// Leaving while the well's win rises; the stone lid; a browser that stores nothing; an older browser; a crooked address; boards made ready before the pieces came; a title let go at once.
// And what a player asked: how does one get to the well? The way there is shown from the first board on, and not only after the first journey.
import { open } from './browser.mjs';
const base = process.argv[2] || '/site/index.html', only = process.argv[3]; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : JSON.stringify(x)); };
const up = p => p.waitForFunction(() => window.sand && !document.body.classList.contains('dark'), null, { timeout: 60000 }).then(() => true, () => false);
const kit = p => p.evaluate(() => { const E = sand.engine; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.calm = async () => { let n = 0; const t0 = performance.now(); while (n < 6 && performance.now() - t0 < 40000) { await nap(50); n = E.settled && !E.lock && !E.waits.length ? n + 1 : 0; } return n > 5; }; window.sum = () => Object.values(sand.mem.wins).reduce((a, b) => a + b, 0);
  window.win = () => { const c = E.cam.place.core, g = c.game; c.game = Object.create(g, { status: { value: () => 'won' } }); E.changed(c); c.game = g; }; });
const tests = {
  async rising(flat) {
    for (const when of ['before', 'midway', 'never']) {
      const { p, errors, close } = await open({ url: `${base}${flat ? '?flat' : ''}#mixed-6`, wait: 300 }); await up(p); await kit(p);
      const r = await p.evaluate(async when => {
        const E = sand.engine, W = sand.world.well; await calm(); E.travel(W.addr); await calm(); W.hub.game.cells.forEach((c, i) => { if (c.game !== 'deep' && c.id !== 'chess') W.hub.s.tablets[c.id] = { lamps: 1, floors: 6, at: i }; }); W.fresh(); W.note(); await nap(300); E.dive('chess'); await calm();
        const r = W.begin('chess'); r.tablet = true; W.note(r); const n0 = sum(), hub = W.addr; win(); const t0 = performance.now();
        const opening = () => document.body.classList.contains('opening'), wait = async f => { while (!f() && performance.now() - t0 < 60000) await nap(20); };
        await wait(opening); const rose = opening(); let at = 0;
        if (when === 'midway') { await wait(() => E.tide?.k > 5); at = E.tide.k; } if (when !== 'never') { location.hash = '#mixed-0'; await nap(600); await calm(); } else { await wait(() => !document.getElementById('title').hidden); document.getElementById('begin').click(); await nap(400); }
        const o = { rose, at, wins: sum() - n0, hidden: opening(), lock: E.lock, owed: sand.world.core(hub).owed, tide: !!E.tide }; await nap(2500); o.later = sum() - n0; return o;
      }, when);
      const n = flat ? 'flat, ' : ''; ok(`${n}the well is won, left ${when}: it did rise`, r.rose && (when !== 'midway' || r.at > 5), r); ok(`${n}left ${when}: every board counts once`, r.wins <= 20 && r.wins >= 19 && r.later === r.wins, r); ok(`${n}left ${when}: the buttons are back, nothing is locked or owed`, !r.hidden && !r.lock && !r.owed && !r.tide, r); ok(`${n}left ${when}: no errors`, !errors.length, errors); await close();
    }
  },
  async lid() {
    const { p, errors, close } = await open({ url: `${base}#mixed-6`, wait: 300 }); await up(p); await kit(p);
    const r = await p.evaluate(async () => {
      const E = sand.engine, W = sand.world.well, o = {}; await calm(); E.travel(W.addr); await calm(); const at = () => E.cam.place.core.addr, hub = at(); o.hub = hub === W.addr;
      await E.dive('deep'); await calm(); o.dive = at() === hub; E.goTo(hub); await calm();
      const m = E.cellM(E.cam.place.core, 'deep'), q = E.toScreen(m[0] * 500 + m[2] * 500 + m[4], m[1] * 500 + m[3] * 500 + m[5]); for (let i = 0; i < 40; i++) { E.scrub(.1, q[0], q[1]); await nap(16); } E.release(); await calm(); o.scroll = at() === hub; E.goTo(hub); await calm();
      location.hash = `#mixed-${hub}-deep`; await nap(500); await calm(); o.address = !at().startsWith(hub + '-deep'); E.goTo(hub); await calm();
      const V = sand.world.well; V.hub.game.cells.filter(x => x.game !== 'deep').slice(0, 3).forEach((x, i) => { V.hub.s.tablets[x.id] = { lamps: 1, floors: 6, at: i }; }); V.fresh(); V.note(); await E.dive('deep'); await calm(); o.open = at() === hub + '-deep'; o.home = V.home; return o;
    });
    ok('the lid: you are at the well', r.hub, r); for (const k of ['dive', 'scroll', 'address']) ok(`the lid stays shut for: ${k}`, r[k], r); ok('with three tablets home the way is free', r.open, r); ok('the lid: no errors', !errors.length, errors); await close();
  },
  async denied() {
    const { p, close } = await open({ url: `${base}#mixed-2`, wait: 300, init: () => { const f = Storage.prototype.setItem; window.hits = 0; window.deny = true; Storage.prototype.setItem = function (k, v) { if (window.deny) { window.hits++; throw new DOMException('no', 'QuotaExceededError'); } return f.call(this, k, v); }; } }); await up(p); await kit(p);
    const r = await p.evaluate(async () => {
      const E = sand.engine, W = sand.world; await calm(); const b = {}; for (let i = 0; i < 40; i++) { const c = W.core(`${50 + i}`); c.touched = true; c.t = 1000 + i; } const n = () => Object.keys(sand.mem.worlds.mixed?.boards || {}).filter(k => +k >= 50 && +k < 90).length;
      dispatchEvent(new Event('pagehide')); const o = { first: n() }; for (let i = 0; i < 4; i++) { dispatchEvent(new Event('pagehide')); await nap(30); } o.kept = n(); o.hits = window.hits;
      window.deny = false; const g = Storage.prototype.setItem; let k = 0; Storage.prototype.setItem = function (a, v) { if (k++ < 1) throw new DOMException('no', 'QuotaExceededError'); return g.call(this, a, v); }; dispatchEvent(new Event('pagehide')); const s = Object.values(localStorage).map(x => { try { return JSON.parse(x); } catch { return null; } }).find(x => x?.worlds); o.stored = Object.keys(s?.worlds.mixed.boards || {}).filter(k => +k >= 50 && +k < 90).length; o.left = n(); return o;
    });
    ok('storage denied: it was tried', r.hits > 4, r); ok('storage denied: no board is forgotten while the page is open', r.kept === 40 && r.first === 40, r); ok('storage full: the older half makes room, here and there alike', r.stored > 0 && r.stored < 40 && r.stored === r.left, r); await close();
  },
  async old() {
    const lacks = { 'no deflate-raw': () => { const D = window.DecompressionStream; window.DecompressionStream = class { constructor(k) { if (k === 'deflate-raw') throw new TypeError('no'); return new D(k); } }; }, 'no float light': () => { const f = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return /color_buffer/.test(n) ? null : f.call(this, n); }; }, 'no canvas behind the scenes': () => { delete window.OffscreenCanvas; }, 'none of these': () => { delete window.OffscreenCanvas; delete window.DecompressionStream; } };
    for (const k in lacks) { const { p, errors, close } = await open({ url: `${base}#mixed-1`, wait: 300, init: lacks[k] }), on = await up(p); await p.waitForTimeout(2500); const r = await p.evaluate(() => { const c = document.getElementById('world'); return { at: window.sand?.engine.cam.place?.core.addr, tick: window.sand?.engine.tick, late: !!document.querySelector('#late:not([hidden])'), kind: window.sand?.engine.constructor.name, w: c.width }; }); await p.screenshot({ path: `shots/w/old-${base.replace(/\W+/g, '-')}-${Object.keys(lacks).indexOf(k)}.png` }); ok(`older browser, ${k}: it starts`, on && r.at === '1' && !r.late && !errors.length, { r, errors }); await close(); }
  },
  async crooked() { for (const h of ['constructor-6', 'toString-2', 'mixed-999999999', 'mixed-6-__proto__']) { const { p, errors, close } = await open({ url: `${base}#${h}`, wait: 300 }), on = await up(p), r = await p.evaluate(() => window.sand?.engine.cam.place?.core.addr); ok(`the address #${h} leads somewhere`, on && !!r && !errors.length, { on, r, errors }); await close(); } },
  async early() {
    const { p, errors, close } = await open({ url: `${base}#mixed-6`, wait: 300 }); await up(p); await kit(p);
    const r = await p.evaluate(async () => { const E = sand.engine; await calm(); await nap(2500); let had = 0, left = 0, wrong = 0; const all = [...sand.world.cores.values()]; for (const c of all) had += !!c.v.ahead || !!c.v.stones; for (const c of all) if (c.v.ahead === undefined || !c.v.ahead) c.v.ahead = c.v.stones && { ...c.v.stones }; const ready = all.filter(c => c.v.ahead).length; E.recarve(); for (const c of all) left += !!c.v.ahead; return { had, ready, left }; });
    ok('boards made ready before the pieces came are made again', r.ready > 0 && r.left === 0, r); await close();
  },
  async way() {
    for (const [n, w, h, touch] of [['phone', 390, 844, true], ['short phone', 360, 640, true], ['desktop', 1280, 800, false]]) {
      const { p, errors, close } = await open({ url: base, w, h, touch, wait: 300 }); await up(p); await kit(p);
      const see = () => p.evaluate(() => { const b = document.querySelector('#law .door:not(.day)'), r = b?.getBoundingClientRect(); return { is: b?.innerText || '', seen: !!r && r.width > 40 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(b.closest('.where')).visibility !== 'hidden', rule: document.getElementById('rule').offsetHeight > 0 }; });
      const before = await see(); await p.evaluate(async () => { const E = sand.engine; await calm(); E.play(E.askHint()); }); await p.waitForFunction(() => !document.getElementById('title').hidden, null, { timeout: 60000 }); await p.waitForTimeout(900); await p.locator('#begin').click(); await p.waitForTimeout(400); await p.evaluate(() => calm());
      const r = await see(); ok(`${n}: during the opening nothing leads away`, !before.is, before); ok(`${n}: after it the way to the well is there, and so is the rule`, r.is === 'Go to the well' && r.seen && r.rule, r);
      if (r.seen) { const b = p.locator('#law .door:not(.day)'); touch ? await b.tap() : await b.click(); await p.waitForTimeout(300); await p.evaluate(() => calm()); } ok(`${n}: and it leads there`, await p.evaluate(() => sand.engine.cam.place.core.addr === sand.world.well.addr) && !errors.length, errors); await close();
    }
  },
  async title() {
    const { p, errors, close } = await open({ url: `${base}#mixed-6`, wait: 300 }); await up(p); await kit(p);
    const r = await p.evaluate(async () => { const S = sand.engine.sand, G = S?.grains; if (!G) return { none: true }; const h = document.querySelector('#title h2'); document.getElementById('title').hidden = false; S.write(h); const t0 = performance.now(); while (G.mode !== 'title' && performance.now() - t0 < 9000) await nap(1); G.t = 0; S.scatter(); const out = S.title?.out; await nap(4500); return { out, still: !!S.title, mode: G.mode }; });
    ok('a title let go in its first frame goes', !r.none && r.out !== false && !r.still, r); await close();
  },
};
for (const k in tests) if (!only || only === k) await tests[k](); if (!only || only === 'rising') await tests.rising(true);
console.log(bad ? bad + ' failures' : 'all fine'); process.exit(bad ? 1 : 0);
