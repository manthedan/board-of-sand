// Words, hands and memory. The world lives in world.js, the camera in engine.js.
import { World, parentAddr } from './world.js';
import { Engine } from './engine.js';
import { Stage } from './stage/stage.js';
import { GAMES, IDS } from './games/index.js';
import { Sound } from './audio.js';
import { M, palette } from './lib.js';

const $ = id => document.getElementById(id);
const KEY = 'board-of-sand-1';
const SEED = 'ur';                 // one labyrinth, the same for everyone
// The opening: each board is one move from won, and that move is winning the one inside it.
const INTRO = ['tictactoe', '2048', 'tetris', 'cube', 'chess', 'ur'].filter(id => GAMES[id]);
if (INTRO.length < 3) INTRO.push('lights', 'tictactoe');
const LANDING = 'lights';

/* ---------- memory ---------- */
let mem = { law: 'mixed', worlds: {}, wins: {}, sound: true, begun: false };
const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
/** What storage holds, made safe to lean on. */
const read = raw => { let m; try { m = JSON.parse(raw); } catch {} m = isMap(m) ? m : {}; m.worlds = isMap(m.worlds) ? m.worlds : {}; m.wins = isMap(m.wins) ? m.wins : {}; for (const l in m.worlds) if (!isMap(m.worlds[l]) || !isMap(m.worlds[l].boards)) delete m.worlds[l]; if (m.law !== 'mixed' && !GAMES[m.law]) delete m.law; return m; };
let last = null, since = { wins: {}, n: 0 };      // the text we last read or wrote, and the counts in it
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const mark = raw => { last = raw; since = { wins: { ...mem.wins }, n: mem.aleph?.n || 0 }; };
const load = () => {
  const raw = stored(); Object.assign(mem, read(raw)); mark(raw);
  const w = mem.worlds.mixed, b = w?.boards[w.at]; if (!mem.begun && b?.over === 'won') b.owed = true;      // the first version did not write down that a win was cut short, and left people here
};
/** Another page has written since we last looked: keep what either has done. For each board, whoever played it last. */
function merge(raw) {
  const o = read(raw); mem.begun ||= !!o.begun;
  for (const id in o.wins) mem.wins[id] = o.wins[id] + (mem.wins[id] || 0) - (since.wins[id] || 0);
  if (o.aleph) mem.aleph = { ...o.aleph, n: o.aleph.n + (mem.aleph?.n || 0) - since.n, seen: [...new Set([...(mem.aleph?.seen || []), ...(o.aleph.seen || [])])].slice(0, 34) };
  for (const l in o.worlds) { const a = mem.worlds[l] ||= { at: o.worlds[l].at, boards: {} }, b = o.worlds[l].boards; for (const k in b) if (!(a.boards[k]?.t >= b[k].t)) a.boards[k] = b[k]; }
}
/** Room for more: forget the half of all boards that has not been played for longest. */
function thin() {
  const all = Object.values(mem.worlds).flatMap(w => Object.entries(w.boards).map(([k, b]) => [b.t || 0, w.boards, k])).sort((a, b) => a[0] - b[0]);
  for (const [, boards, k] of all.slice(0, all.length >> 1)) if (!boards[k].owed) delete boards[k];
}
let saveAt = 0, took = 0;
function save() {
  clearTimeout(saveAt); saveAt = 0; const t = performance.now(), raw = stored();
  mem.law = world.law; (mem.worlds[world.law] ||= { boards: world.saved }).at = engine.cam.place.core.addr;
  if (raw !== last && raw) merge(raw);
  mem.worlds[world.law].boards = world.serialize();
  for (let i = 0; i < 4; i++) try { const s = JSON.stringify(mem); localStorage.setItem(KEY, s); mark(s); break; } catch { thin(); }
  took = performance.now() - t;
}
/** Soon, and at least that often however fast things change; seldom if there is so much to save that it takes a while. */
const saveSoon = () => { saveAt ||= setTimeout(save, Math.max(700, took * 80)); };

/* ---------- world ---------- */
let world, engine;
const sound = new Sound();
function makeWorld(law) {
  const old = mem.worlds[law] || {};
  return new World({ seed: SEED, law, intro: law === 'mixed' ? INTRO : ['', ''], landing: law === 'mixed' ? LANDING : null, saved: old.boards || {} });
}
const fromHash = () => {
  const m = /^#([a-z0-9]+)-(\d{1,6}(?:-[a-z][a-z0-9]*)*)$/.exec(location.hash);
  return m && (m[1] === 'mixed' || GAMES[m[1]]) ? { law: m[1], addr: m[2] } : null;
};
function enter(law, addr) {
  if (engine.cam.place && world) save();
  world = engine.world = makeWorld(law); engine.thumbs.clear(); engine.awake.clear();
  const at = addr || (mem.worlds[law] || {}).at;
  const go = at && world.exists(at) ? at : String(law === 'mixed' && !mem.begun ? 0 : world.land), debt = world.debt();
  if (debt && (go === debt.addr || go === world.parent(debt).core.addr)) { engine.goTo(debt.addr); engine.cascade(lit); }      // the page went away in the middle of a win: here it goes on
  else { engine.goTo(go); if (debt) engine.settle(debt); }
}

/* ---------- words ---------- */
function describe() {
  const p = engine.cam.place, core = p.core;
  $('name').textContent = core.game.name;
  $('rule').textContent = core.game.rule;
  document.querySelector('.here').classList.toggle('won', core.over === 'won');
  const list = $('thread'); list.textContent = '';
  let q = p; const rows = [];
  for (let i = 1; i <= 4; i++) { const u = engine.up(q); rows.unshift([u, q.slot, i]); q = u; }
  for (const [u, slot, i] of rows) {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small');
    li.classList.toggle('won', u.core.over === 'won');
    b.textContent = u.core.game.name; b.onclick = () => { if (!engine.lock) engine.climb(i); };
    s.textContent = ' in ' + engine.cellOf(u.core, slot).label;
    li.append(b, s); list.append(li);
  }
  stake();
  $('law').textContent = '';
  if (world.law !== 'mixed') {
    const b = document.createElement('button'); b.textContent = 'Back to the labyrinth'; b.onclick = () => enter('mixed');
    const s = document.createElement('span'); s.textContent = `Nothing but ${core.game.name}, for ever. `; $('law').append(s, b);
  }
  document.title = 'The Board of Sand';
}
function stake() {
  const p = engine.cam.place, u = engine.up(p), core = p.core;
  let t = '';
  if (core.over === 'won') t = 'You have won this board.';
  else if (u.core === core) t = 'This board is inside itself.';
  else if (!u.core.over) { const w = u.core.game.stake(u.core.s, p.slot); t = w ? `Win here, and ${w}.` : ''; }
  $('stake').textContent = t;
  $('deal').textContent = core.over ? 'Deal again' : 'New deal';
}
let sayT = 0;
function say(t, hold) {
  clearTimeout(sayT); const e = $('say');
  if (!t) { e.classList.remove('on'); return; }
  e.textContent = t; e.classList.add('on'); $('inside').classList.remove('on');
  if (!hold) sayT = setTimeout(() => e.classList.remove('on'), 3400);
}
function peek(id) {      // what is in the cell under the pointer?
  const e = $('inside');
  if (!id || !engine.settled || engine.lock || $('say').classList.contains('on')) { e.classList.remove('on'); return; }
  const core = engine.cam.place.core, cell = engine.cellOf(core, id), child = world.child(core, id);
  const label = cell.label[0].toUpperCase() + cell.label.slice(1), b = document.createElement('b');
  b.textContent = child === core ? 'this very board' : child.game.name;
  e.replaceChildren(label + ', holding ', b, child !== core && child.over === 'won' ? ', won' : '');
  e.classList.add('on');
}

/* ---------- engine ---------- */
load();
sound.on = mem.sound;
const canvas = $('world');
world = makeWorld('mixed');
const flat = /[?&]flat\b/.test(location.search) || !window.DecompressionStream || !document.createElement('canvas').getContext('webgl2');      // the sculptures come packed
engine = new (flat ? Engine : Stage)(canvas, world, {
  arrive(p) { describe(); peek(null); saveSoon(); setHash(); if (!mem.begun) !engine.lock && p.core.level >= world.land ? landed() : opening(); },
  change(core) { stake(); saveSoon(); if (core === engine.cam.place.core) document.querySelector('.here').classList.toggle('won', core.over === 'won'); },
  won(core) { mem.wins[core.type] = (mem.wins[core.type] || 0) + 1; },
  lost(core, how) { if (core === engine.cam.place.core) say(how === 'draw' ? 'Nobody won. Tap the board to deal again.' : 'You lost this board. Tap it to deal again.', true); },
  settled(place, k) { if (!mem.begun && place.core.level >= world.land) landed(); },
  memory: () => mem,
  say, sound: (n, l, o) => sound.play(n, l, o), travel: (d, ms, L) => sound.travel(d, ms, L), moving: v => sound.moving(v),
  choosing(on) { $('fall').setAttribute('aria-pressed', on); canvas.classList.toggle('in', on); if (on) say('Choose a cell to fall into.', true); else if ($('say').textContent.startsWith('Choose')) say(''); },
});
/* the curtain goes up when every stone is standing (or, on a very slow line, when we have waited long enough) */
const frames = n => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f(); });
let missing = false;
const lit = new Promise(up => {
  Promise.resolve(engine.ready).then(() => { engine.touch(3000); return frames(14); }).then(up, e => { console.error(e); missing = true; window.late?.(); });      // no pieces, no game: say so (index.html)
  setTimeout(() => missing || up(), 15000);
}).then(() => { document.body.classList.remove('dark'); });
let ownHash = '';
function setHash() { ownHash = '#' + world.law + '-' + engine.cam.place.core.addr; try { if (mem.begun && location.hash !== ownHash) location.replace(ownHash); } catch {} }
addEventListener('hashchange', () => { if (location.hash === ownHash) return; const h = fromHash(); if (h) enter(h.law, h.addr); });

let gliding = 0;
/** Where the board goes, and with it the words and buttons: above and below it (tall), in a column at its left, or on either side of it in a low window (low, wings). Whichever leaves the largest board. */
function plan(w, h) {
  const low = h < 560, small = h < 700, top = small ? 158 : 172, bot = small ? 112 : 124, col = low ? Math.min(256, w * .44) : 292, gap = low ? 16 : 44;
  const tall = { is: 'tall', size: Math.min(w - 16, h - top - bot), cx: w / 2, cy: top + (h - top - bot) / 2 };
  let side = { is: low ? 'low wings' : '', size: Math.min(h - gap, w - 2 * (low ? 184 : col)), cx: w / 2, cy: h / 2 };
  if (side.size < (h - gap) * (low ? 1 : .76)) side = { is: low ? 'low' : '', size: Math.min(h - gap, w - col - (low ? 8 : 40)), cx: col + (w - col) / 2, cy: h / 2 };
  return tall.size >= side.size ? tall : side;
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, put = plan(w, h), body = document.body; let { size, cx, cy } = put;
  for (const c of ['tall', 'low', 'wings']) body.classList.toggle(c, put.is.split(' ').includes(c));
  body.style.setProperty('--cx', cx + 'px'); body.style.setProperty('--half', Math.min(cx, w - cx) + 'px'); body.style.setProperty('--col', cx - size / 2 + 'px');
  if (document.body.classList.contains('opening')) {      // one board, and room for one sentence under it
    const foot = Math.max(92, Math.min(150, h * .15)); size = Math.min(h - foot - 26, w - Math.max(32, w * .1)); cx = w / 2; cy = (h - foot) / 2 + 6;
    const low = cy + size * .47; document.body.style.setProperty('--under', Math.round(Math.min((low + h) / 2, low + 74)) + 'px');
  }
  gliding++; engine.frame = { cx: cx * d, cy: cy * d, size: size * d };
  engine.resize(Math.round(w * d), Math.round(h * d)); engine.dpr = d;
}
addEventListener('resize', resize);
/** From the opening's view to the one you play in, without a jump. */
function reframe(ms) {
  const a = engine.frame; resize(); const b = engine.frame, t0 = engine.now, me = ++gliding; if (engine.reduced) return;
  (function go() {
    if (me !== gliding) return; const p = Math.min(1, (engine.now - t0) / ms), e = p * p * (3 - 2 * p), at = k => a[k] + (b[k] - a[k]) * e;
    engine.frame = { cx: at('cx'), cy: at('cy'), size: at('size') }; engine.touch(120); if (p < 1) requestAnimationFrame(go);
  })();
}

/* ---------- the opening ---------- */
let opened = false;
async function opening() {
  if (opened) return; opened = true;
  const core = engine.cam.place.core; if (!core.over) say('Finish the line.', true); else if (core.over !== 'won') engine.hooks.lost(core, core.over); await lit;
  const nudge = () => { if (mem.begun) return; if (!engine.lock) engine.askHint(); setTimeout(nudge, 5600); }; setTimeout(nudge, 1900);
}
function landed() {
  mem.begun = true; saveSoon(); setHash();
  engine.wait(950).then(() => {      // a breath of stillness, then the name of the thing: blown together out of sand if there is a stage for it, plain words if not
    const t = $('title'); say(''); t.hidden = false; t.classList.toggle('sand', !!engine.sand?.write?.(t.querySelector('h2'))); $('begin').focus({ preventScroll: true });
  });
}
$('title').addEventListener('pointermove', e => engine.sand?.stir?.(e.clientX, e.clientY));
function begin() {
  if ($('title').hidden) return;
  $('title').hidden = true; engine.sand?.scatter?.(); document.body.classList.remove('opening'); reframe(1000); canvas.focus({ preventScroll: true });
}
$('begin').onclick = begin;

/* ---------- hands ---------- */
addEventListener('pointerdown', () => document.body.classList.remove('keys'), true); addEventListener('keydown', () => document.body.classList.add('keys'), true);      // the ring of light is for people who find their way by keyboard
const at = e => [e.clientX * engine.dpr, e.clientY * engine.dpr];
const fingers = new Map(); let grab = null, pinch = 0;
canvas.addEventListener('pointerdown', e => {
  sound.unlock(); if (document.body.classList.contains('dark')) return; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e));
  if (e.pointerType !== 'mouse') engine.cursor = null;
  if (fingers.size === 2) { drop(); const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
  if (e.button === 2 || !engine.settled || engine.lock) return;
  const [x, y] = at(e), slot = engine.slotAt(x, y), [bx, by] = engine.toBoard(x, y);
  grab = { id: e.pointerId, x, y, bx, by, slot, inside: bx >= 0 && by >= 0 && bx <= 1000 && by <= 1000, moved: false, last: [x, y] };
  if (slot && grab.inside && mem.begun) grab.hold = setTimeout(hold, 340);
});
function hold() {       // keep holding a cell and it swallows you
  if (!grab || grab.moved || !engine.settled || !world.has(engine.cam.place.core, grab.slot)) return;
  grab.held = true; const c = engine.cam; c.slot = grab.slot; c.t = c.goal = 0; c.dir = 1; c.pinch = true; c.held = true;
  const len = engine.legLength(c.place, c.slot), t0 = performance.now(), me = grab;
  sound.travel(1, 900);
  (function pull() {
    if (grab !== me || engine.cam !== c) return;
    c.goal = Math.min(1, ((performance.now() - t0) / (420 + 170 * len)) ** 1.7); c.last = engine.now; engine.touch(200);
    if (c.goal < 1) requestAnimationFrame(pull);
  })();
}
function drop() { if (!grab) return; clearTimeout(grab.hold); const g = grab; grab = null; if (g.held) { engine.cam.pinch = false; engine.release(); } return g; }
canvas.addEventListener('pointermove', e => {
  const p = at(e); engine.lean?.(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) engine.scrub(Math.log(d / pinch) * 1.5, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    pinch = d; return;
  }
  if (!grab) { if (e.pointerType === 'mouse') hoverAt(p); return; }
  if (grab.held) return;
  const dx = p[0] - grab.x, dy = p[1] - grab.y, far = Math.hypot(dx, dy) / engine.dpr;
  const game = engine.cam.place.core.game, [bx, by] = engine.toBoard(...p);
  if (!grab.moved && far > 9) {
    grab.moved = true; clearTimeout(grab.hold);
    if (game.drag && grab.inside) engine.play({ type: 'drag', phase: 'start', x: bx, y: by, x0: grab.bx, y0: grab.by, slot: grab.slot });
  }
  if (grab.moved && game.drag && grab.inside) engine.play({ type: 'drag', phase: 'move', x: bx, y: by, x0: grab.bx, y0: grab.by, slot: grab.slot });
  else if (grab.moved && !grab.swiped && far > 26) {
    grab.swiped = true;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    engine.play({ type: 'swipe', dir, x: grab.bx, y: grab.by, slot: grab.slot });
  }
});
const lift = e => {
  fingers.delete(e.pointerId);
  if (fingers.size < 2 && pinch) { pinch = 0; engine.release(); }
  if (!grab || grab.id !== e.pointerId) return;
  const g = drop(), [x, y] = at(e), [bx, by] = engine.toBoard(x, y);
  if (g.held || e.type === 'pointercancel') return;
  if (g.moved) { if (engine.cam.place.core.game.drag && g.inside) engine.play({ type: 'drag', phase: 'end', x: bx, y: by, x0: g.bx, y0: g.by, slot: g.slot }); return; }
  if (!g.inside) { if (mem.begun && engine.settled && !engine.lock) engine.climb(); return; }
  if (engine.choosing) { if (g.slot) engine.dive(g.slot); return; }
  engine.play({ type: 'tap', x: g.bx, y: g.by, slot: g.slot });
  if (e.pointerType === 'mouse') hoverAt([x, y]);
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { engine.hover = null; peek(null); engine.touch(50); });
canvas.addEventListener('contextmenu', e => {
  e.preventDefault(); if (!mem.begun || engine.lock || !engine.settled) return;
  const [bx, by] = engine.toBoard(...at(e)), id = bx >= 0 && by >= 0 && bx <= 1000 && by <= 1000 ? engine.slotNear(...at(e)) : null; id ? engine.dive(id) : engine.climb();
});
function hoverAt(p) {
  if (!engine.settled) return;
  const [bx, by] = engine.toBoard(...p), inside = bx >= 0 && by >= 0 && bx <= 1000 && by <= 1000, id = inside ? engine.slotAt(...p) : null;
  canvas.classList.toggle('out', !inside && mem.begun); canvas.classList.toggle('point', !!id && !engine.choosing);
  if (id !== engine.hover) { engine.hover = id; engine.cursor = null; engine.touch(60); peek(id); }
}
let quietUntil = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault(); sound.unlock();
  if (!mem.begun || engine.lock) return;
  if (engine.settled && performance.now() < quietUntil) return;   // a pause at each board
  const z = -e.deltaY * (e.deltaMode === 1 ? 24 : 1) * (e.ctrlKey ? .012 : .0032);
  engine.scrub(z, ...at(e));
  wheeled = true;
}, { passive: false });
let wheeled = false;
const arrive0 = engine.hooks.arrive;
engine.hooks.arrive = p => { if (wheeled) { quietUntil = performance.now() + 260; wheeled = false; } arrive0(p); };

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'space', Enter: 'enter' };
addEventListener('keydown', e => {
  if ($('book').open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$('title').hidden) return;
  const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
  const k = KEYS[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  if (onButton && (k === 'enter' || k === 'space')) {
    if (engine.choosing && engine.cursor && document.activeElement === $('fall')) { e.preventDefault(); engine.dive(engine.cursor); }      // a cell has been chosen with the arrows: this goes in, it does not call it off
    return;
  }
  sound.unlock();
  const core = engine.cam.place.core, dir = ['left', 'right', 'up', 'down'].includes(k);
  if (dir || k === 'space') e.preventDefault();
  if (!engine.choosing && !core.over && core.game.keys && core.game.keys.includes(k)) { engine.play({ type: 'key', key: k }); return; }
  if (!engine.choosing && core.over && core.over !== 'won' && (k === 'enter' || k === 'space' || core.game.undo?.({ type: 'key', key: k }))) { engine.play({ type: 'key', key: k }); return; }
  if (e.repeat && !dir) return;
  if (dir && engine.settled) { engine.cursor = engine.slotToward(engine.cursor, k); engine.touch(60); peek(engine.cursor); return; }
  if (!mem.begun && k !== 'enter' && k !== 'space') return;
  if ((k === 'enter' || k === 'space') && engine.cursor) {
    if (engine.choosing || e.shiftKey) engine.dive(engine.cursor);
    else {
      const m = engine.cellM(core, engine.cursor), keep = engine.cursor;
      engine.play({ type: 'tap', slot: keep, x: m[0] * 500 + m[2] * 500 + m[4], y: m[1] * 500 + m[3] * 500 + m[5] });
    }
    return;
  }
  if (k === 'Escape') engine.choosing ? engine.setChoosing(false) : $('climb').click();
  else if (k === 'e') $('fall').click(); else if (k === 'h') $('hint').click();
  else if (k === 'r') $('deal').click(); else if (k === 'm') $('sound').click();
});

$('climb').onclick = () => { sound.unlock(); if (!engine.lock && !engine.flight) engine.climb(); };
$('fall').onclick = () => { sound.unlock(); if (engine.settled && !engine.lock) { engine.setChoosing(!engine.choosing); if (engine.choosing && document.activeElement !== $('fall')) engine.cursor ||= engine.slotToward(null, 'up'); } };
$('hint').onclick = () => { if (!engine.lock && engine.settled && !engine.cam.place.core.over && !engine.askHint()) say('No hint for this position. Try winning inside a cell.'); };
$('deal').onclick = () => engine.redeal();
$('sound').onclick = () => { sound.on = mem.sound = !sound.on; $('sound').setAttribute('aria-pressed', sound.on); if (!sound.on) sound.hush?.(); saveSoon(); };
$('sound').setAttribute('aria-pressed', sound.on);

/* ---------- atlas ---------- */
$('atlas').onclick = () => { fillBook(); $('book').showModal(); };
$('book-close').onclick = () => $('book').close();
$('book').addEventListener('click', e => { if (e.target === $('book')) $('book').close(); });
let sample;
function fillBook() {
  const total = IDS.reduce((a, id) => a + (mem.wins[id] || 0), 0);
  $('book-intro').textContent = `${IDS.length} games repeat without end. Winning inside a cell always does something to the board around it, shown here in gold.` + (total ? ` You have won ${total} ${total === 1 ? 'board' : 'boards'}.` : '');
  sample ||= new World({ seed: 'atlas', law: 'mixed', intro: [], saved: {} });
  const tints = [M.lapis, M.carnelian, M.malachite, M.shell, M.amethyst, M.turquoise];
  $('cards').replaceChildren(...IDS.map((id, i) => {
    const g = GAMES[id], li = document.createElement('li'), c = document.createElement('canvas'), d = document.createElement('div'), t = document.createElement('div');
    c.width = c.height = 216;
    const core = { addr: 'atlas' + id, game: g, type: id, v: {}, ver: 1, s: null, kids: new Map(), over: null };
    const w = new World({ seed: 'atlas' + id, law: id }); core.s = w.core('9').s;
    engine.vector(c.getContext('2d'), core, [.216, 0, 0, .216, 0, 0], tints[i % tints.length], 1, false);
    const n = mem.wins[id] || 0;
    const el = (tag, txt, cls) => { const x = document.createElement(tag); x.textContent = txt; if (cls) x.className = cls; return x; };
    t.append(el('h3', g.name), el('small', g.age + (n ? `. Won ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}.` : '')));
    const go = el('div', '', 'go'), find = el('button', 'Find one'), only = el('button', `Nothing but this`);
    find.onclick = () => { $('book').close(); findOne(id); };
    only.onclick = () => { $('book').close(); enter(id); };
    go.append(find, only);
    d.append(el('p', g.rule), el('p', g.boonRule, 'boon'), go);
    li.append(c, t, d); return li;
  }));
}
function findOne(id) {
  if (engine.lock || !engine.settled) return;
  if (world.law !== 'mixed') enter('mixed');
  let core = engine.cam.place.core; const from = core.addr;
  for (let i = 0; i < 9; i++) {
    const hits = [];
    for (const k of core.game.slots(core.s, palette(M.lapis), core.v)) {
      if (k.hide || world.loopAt(core, k.id)) continue;
      const a = world.childAddr(core, k.id);
      if (a !== from && world.typeOf(a) === id) hits.push(a);
    }
    if (hits.length) { engine.travel(hits[Math.floor(Math.random() * hits.length)]); return; }
    core = world.parent(core).core;
    if (core.type === id && core.addr !== from) { engine.travel(core.addr); return; }
  }
  say('None nearby. Climb a little and look again.');
}

/* ---------- go ---------- */
resize();
const h = fromHash();
if (h) { mem.begun = true; }
if (mem.begun) document.body.classList.remove('opening');
resize();
enter(h ? h.law : mem.begun ? mem.law : 'mixed', h && h.addr);
document.fonts.load('700 40px Piazzolla', '0123456789').then(() => { engine.thumbs.clear(); engine.touch(400); });
document.fonts.ready.then(() => { engine.thumbs.clear(); engine.touch(400); });
addEventListener('pagehide', save);
canvas.addEventListener('webglcontextrestored', () => { save(); setHash(); location.reload(); });      // a phone may take the graphics away while you look elsewhere; the place is remembered, so begin again there
addEventListener('visibilitychange', () => { if (document.hidden) save(); else engine.touch(200); });
window.claude?.hot?.snapshot?.(() => { save(); return { saved: 1 }; });
window.sand = { engine, get world() { return world; }, enter, mem };
