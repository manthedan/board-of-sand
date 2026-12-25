// node tools/lamps.mjs [rules|desk|flat|phone|land …]   The lamps of strangers, with the server of server/ and a database in memory: its rules, and then two visitors who meet nowhere but on the boards.
// Nothing here goes out into the world. `node tools/lamps.mjs serve 8123` keeps it running to try by hand.
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { onRequestGet, onRequestPost } from '../server/lamps.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); let bad = 0; const which = process.argv.slice(2), ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
/** As much of Cloudflare's D1 as the server uses. */
export function database() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(path.join(root, 'server/schema.sql'), 'utf8'));
  const prepare = (q, a = []) => ({ bind: (...b) => prepare(q, b), all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => db.prepare(q).run(...a) });
  return { db, prepare, batch: async all => { db.exec('BEGIN'); try { for (const x of all) await x.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
/** The site with its lamps lit: answers /lamps, and puts their address into the page. */
export function shared(env, o = {}) {
  return (q, r) => {
    const u = new URL(q.url, 'http://' + q.headers.host);
    if (u.pathname === '/lamps') { o.asked?.push([q.method, u.search]); if (o.down) { q.socket.destroy(); return true; } let t = ''; q.on('data', d => { t += d; }); q.on('end', async () => { const a = await (q.method === 'POST' ? onRequestPost : onRequestGet)({ request: new Request(u, { method: q.method, headers: q.headers, ...(q.method === 'POST' ? { body: t } : {}) }), env }); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); }); return true; }
    if (u.pathname === '/site/index.html' || u.pathname === '/site/') { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(fs.readFileSync(path.join(root, 'site/index.html'), 'utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="lamps" content="/lamps">')); return true; }
  };
}
if (which[0] === 'serve') { const { serve } = await import('./serve.mjs'), s = await serve(+which[1] || 8123, shared({ LAMPS: database() })); console.log('http://127.0.0.1:' + s.address().port + '/site/'); await new Promise(() => {}); }

/* ---------- the rules of the server ---------- */
if (!which.length || which.includes('rules')) {
  const LAMPS = database(), env = { LAMPS }, at = 'https://board.test', get = async (q, e = env) => { const r = await onRequestGet({ request: new Request(at + '/lamps' + q), env: e }); return [r.status, await r.json(), r.headers.get('cache-control')]; };
  let who = 0; const post = async (b, { origin = at, ip = 'v' + who++, e = env } = {}) => { const r = await onRequestPost({ request: new Request(at + '/lamps', { method: 'POST', headers: { origin, 'cf-connecting-ip': ip }, body: typeof b === 'string' ? b : JSON.stringify(b) }), env: e }); return [r.status, await r.json()]; };
  const all = () => JSON.stringify([LAMPS.db.prepare('SELECT * FROM lamps ORDER BY at').all(), LAMPS.db.prepare('SELECT * FROM days ORDER BY day, floor').all()]);
  await post({ at: ['6-c1', '6'] }); await post({ at: ['6-c1'] }); let r = await get('?at=6,6-c1,6-c2'); ok('lamps are counted, and dark boards left out', JSON.stringify(r[1]) === '{"6":1,"6-c1":2}', r); ok('an answer may be kept for a little while', /max-age=30/.test(r[2]), r);
  await post({ at: ['7', '7', '7'] }); ok('the same board three times in one breath is one lamp', (await get('?at=7'))[1]['7'] === 1);
  let was = all(); const no = { nothing: {}, 'an empty list': { at: [] }, 'thirteen at once': { at: Array.from({ length: 13 }, (_, i) => String(i)) }, 'a sentence': { at: ["6'; DROP TABLE lamps; --"] }, 'one bad among good': { at: ['6', 'hello world'] }, capitals: { at: ['6-C1'] }, 'a very long one': { at: ['6' + '-c1'.repeat(60)] }, 'a number': { at: [6] }, 'no text': 'at=6', 'a day that is none': { day: 'yesterday', end: 1 }, 'a floor that is none': { day: day(0), end: 44 }, 'half a floor': { day: day(0), end: 1.5 }, 'a day long gone': { day: 'd230101', end: 1 }, 'a day to come': { day: day(3), end: 'home' }, 'a long letter': JSON.stringify({ at: ['6'], more: 'x'.repeat(3000) }) };
  for (const n in no) { const [st] = await post(no[n]); ok(`refused: ${n}`, st === 400 && all() === was, st); }
  ok('refused: from another page', (await post({ at: ['6'] }, { origin: 'https://elsewhere.test' }))[0] === 403 && all() === was);
  for (const q of ['', '?at=', '?at=DROP', '?day=', '?day=d26']) ok(`nothing to say to "${q}"`, (await get(q))[0] === 400);
  let n = 0; for (let i = 0; i < 60; i++) if ((await post({ at: ['8'] }, { ip: 'hasty' }))[0] === 200) n++; ok('one visitor cannot light a whole hall in a minute', n === 40 && (await get('?at=8'))[1]['8'] === 40, n);
  await post({ day: day(0), end: 'home' }); await post({ day: day(0), end: 'home' }); await post({ day: day(0), end: 2 }); r = await get('?day=' + day(0)); ok('how a day went for everybody', JSON.stringify(r[1]) === '{"2":1,"home":2}', r[1]);
  ok('without a database it says so', (await get('?at=6', {}))[0] === 503 && (await post({ at: ['6'] }, { e: {} }))[0] === 503);
  ok('only numbers are kept', LAMPS.db.prepare("SELECT group_concat(name) AS n FROM pragma_table_info('lamps')").get().n === 'at,n' && LAMPS.db.prepare("SELECT group_concat(name) AS n FROM pragma_table_info('days')").get().n === 'day,floor,n');
  // every board there is can have a lamp
  const { World } = await import('../site/js/world.js'), { GAMES } = await import('../site/js/games/index.js'), { palette } = await import('../site/js/lib.js'), PAL = palette('#777'), strange = [], slots = c => { return c.game.slots(c.s, PAL, c.v).map(k => k.id); }; let seen = 0; for (const law of ['mixed', ...Object.keys(GAMES)]) { const w = new World({ seed: 'the board of sand', law, saved: {} }); let c = w.core('9'); for (let i = 0; i < 40; i++) { const k = slots(c); for (const id of k) { seen++; if (!/^[a-z][a-z0-9]{0,5}$/.test(id)) strange.push(c.type + ' ' + id); } const t = w.child(c, k[(i * 7 + 3) % k.length]); c = t.addr.length < 150 ? t : w.core('9'); } }
  ok(`the server knows the name of every cell (${seen})`, seen > 9000 && !strange.length, [...new Set(strange)].slice(0, 9));
}
function day(n) { return 'd' + new Date(Date.now() + n * 864e5).toISOString().slice(2, 10).replaceAll('-', ''); }

/* ---------- two visitors ---------- */
const KINDS = { desk: { w: 1280, h: 800 }, flat: { w: 1280, h: 800, flat: true }, phone: { w: 390, h: 844, touch: true, dpr: 2 }, land: { w: 844, h: 390, touch: true, dpr: 2 } };
for (const name of which.length ? which.filter(k => KINDS[k]) : Object.keys(KINDS)) {
  const { open } = await import('./browser.mjs'), LAMPS = database(), o = { asked: [] }, also = shared({ LAMPS }, o), { flat, touch, ...size } = KINDS[name], say = (t, c, x) => ok(`${name}: ${t}`, c, x), light = (a, n) => LAMPS.db.prepare('INSERT OR REPLACE INTO lamps (at, n) VALUES (?, ?)').run(a, n), burns = a => LAMPS.db.prepare('SELECT n FROM lamps WHERE at = ?').get(a)?.n || 0;
  const visit = async (hash, begun = '{"begun":true}') => {
    const v = await open({ url: `/site/index.html${flat ? '?flat' : ''}${hash}`, touch, wait: 300, also, ...size, init: `if (!localStorage.getItem('board-of-sand-1')) localStorage.setItem('board-of-sand-1', ${JSON.stringify(begun)});` }), { p } = v;
    v.rest = () => p.evaluate(() => new Promise(done => { let n = 0; const t0 = performance.now(), f = () => { const e = sand.engine; n = e.settled && !e.lock && !e.waits.length ? n + 1 : 0; n > 4 ? done(true) : performance.now() - t0 > 90000 ? done(false) : requestAnimationFrame(f); }; f(); }));
    v.see = () => p.evaluate(() => { const c = sand.engine.cam.place.core, $ = id => document.getElementById(id), on = e => e.classList.contains('on') ? e.textContent : ''; return { addr: c.addr, over: c.over, lamps: [...c.v.lamps || []], said: on($('say')), inside: on($('inside')), law: $('law').textContent, run: $('run').hidden ? '' : $('run').textContent, wide: document.documentElement.scrollWidth > innerWidth + 1, saved: JSON.parse(localStorage.getItem('board-of-sand-1') || '{}').lamps }; });
    v.pic = n => p.screenshot({ path: `shots/lamps/${name}-${n}.png` }); v.press = async t => { const b = p.locator('button', { hasText: t }).first(); touch ? await b.tap() : await b.click(); };
    v.over = async st => { await p.evaluate(st => { const e = sand.engine, c = e.cam.place.core, g = c.game; c.game = Object.create(g, { status: { value: () => st } }); e.changed(c); c.game = g; }, st); await p.waitForTimeout(300); await v.rest(); await p.waitForTimeout(300); };
    await p.waitForFunction(() => window.sand && !document.body.classList.contains('dark'), null, { timeout: 90000 }); await p.waitForTimeout(600); await v.rest(); await p.waitForTimeout(700); return v;
  };
  fs.mkdirSync('shots/lamps', { recursive: true });
  const at = await (async () => { const v = await visit('#mixed-6'), c = await v.p.evaluate(() => { const e = sand.engine, c = e.cam.place.core, w = sand.world, ids = [...e.layout(c, c.v.tint).keys()].filter(id => w.childAddr(c, id).startsWith(c.addr + '-')); return ids.map(id => w.childAddr(c, id)); }); let x = await v.see(); say('where nobody has been, no lamps burn', !x.lamps.length && !x.said, x); say('and it did ask', o.asked.some(a => a[0] === 'GET')); await v.close(); return c; })();
  // the first visitor wins a board, and is asked
  const a = await visit('#mixed-' + at[1]); let x = await a.see(); say('nobody is asked before there is a reason', !/Leave a lamp/.test(x.law), x.law); await a.over('won'); x = await a.see(); const here = x.addr; say('the first win brings the question', /Leave a lamp on it, for whoever comes after you/.test(x.law) && !x.wide, x.law); await a.pic(0); say('nothing has been told yet', !o.asked.some(a => a[0] === 'POST'));
  await a.press('Leave a lamp'); await a.p.waitForTimeout(1600); x = await a.see(); say('the lamp is lit, and the words say so', burns(at[1]) === 1 && /burns there now/.test(x.said) && !/Leave a lamp/.test(x.law), [burns(at[1]), x, here]); await a.p.waitForTimeout(900); x = await a.see(); say('and it is remembered as told', x.saved?.yes === true && x.saved.mine[at[1]] === 2, x.saved);
  o.down = true; await a.p.evaluate(b => sand.engine.travel(b), at[2]); await a.p.waitForTimeout(500); await a.rest(); await a.over('won'); await a.p.waitForTimeout(1500); say('the line is down: nothing arrives', burns(at[2]) === 0); o.down = false; await a.p.evaluate(b => sand.engine.travel(b), at[3]); await a.p.waitForTimeout(500); await a.rest(); await a.over('won'); await a.p.waitForTimeout(1600); say('and the next win tells of both', burns(at[2]) === 1 && burns(at[3]) === 1, [burns(at[2]), burns(at[3])]);
  await a.p.evaluate(() => sand.engine.climb()); await a.p.waitForTimeout(600); await a.rest(); await a.p.waitForTimeout(500); const real = v => v.errors.filter(e => !/preloaded using link preload|Failed to load resource|ERR_EMPTY|network connection was lost/.test(e)); say('no errors', !real(a).length, real(a).join('\n').slice(0, 500)); await a.close();
  // the second one comes after
  light(at[4], 14); light('6', 3); const b = await visit('#mixed-6'); await b.p.waitForTimeout(900); x = await b.see(); say('a stranger sees them burn', x.lamps.length >= 4 && x.lamps.some(l => l[1] === 14), x.lamps); say('and hears of those who won this very board', /^Three others have won this board/.test(x.said), x.said); await b.pic(1); await b.p.waitForTimeout(4200);
  const spot = await b.p.evaluate(a => { const e = sand.engine, c = e.cam.place.core, id = [...e.layout(c, c.v.tint).keys()].find(i => sand.world.childAddr(c, i) === a), m = e.cellM(c, id), x = m[0] * 500 + m[2] * 500 + m[4], y = m[1] * 500 + m[3] * 500 + m[5]; if (e.toScreen) { const f = e.toScreen(x, y); return [f[0] / e.dpr, f[1] / e.dpr]; } const F = e.frameM(); return [(F[0] * x + F[4]) / e.dpr, (F[3] * y + F[5]) / e.dpr]; }, at[4]);
  if (!touch) { await b.p.mouse.move(...spot); await b.p.waitForTimeout(500); x = await b.see(); say('a cell tells how many', /Fourteen others have left their lamps here/i.test(x.inside), x.inside); await b.pic(2); }
  await b.p.evaluate(b => sand.engine.travel(b), at[1]); await b.p.waitForTimeout(500); await b.rest(); await b.p.waitForTimeout(700); x = await b.see(); say('inside, somebody has been here', /Somebody has won this board, and left a lamp/.test(x.said), x.said); await b.pic(3); const posts = () => o.asked.filter(a => a[0] === 'POST').length, had = posts();
  await b.over('won'); await b.press('Not me'); await b.p.waitForTimeout(1500); x = await b.see(); say('whoever says no goes by unseen', burns(at[1]) === 1 && posts() === had && x.saved?.yes === false, [burns(at[1]), posts() - had, x.saved]); await b.p.evaluate(b => sand.engine.travel(b), at[5]); await b.p.waitForTimeout(500); await b.rest(); await b.over('won'); await b.p.waitForTimeout(1500); x = await b.see(); say('and is not asked again', posts() === had && !/Leave a lamp/.test(x.law), x.law);
  await b.press('Atlas'); await b.p.waitForTimeout(500); await b.press('The games'); await b.p.waitForTimeout(700); say('the Atlas can change it', await b.p.locator('#book-lamps button').innerText() === 'Leave lamps, too'); await b.pic(4); await b.press('Leave lamps, too'); say('and says what it now is', /You leave a lamp on every board you win/.test(await b.p.locator('#book-lamps').innerText())); say('no errors for the second one', !real(b).length, real(b).join('\n').slice(0, 500)); await b.close();
}
console.log(bad ? bad + ' failures' : 'all fine'); process.exit(bad ? 1 : 0);
