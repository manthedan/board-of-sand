// Words, hands and memory. The world lives in world.js, the camera in engine.js.
import { World, parentAddr } from './world.js';
import { Mirror } from './mirror.js';
import { Day, told as tellDay, called } from './day.js';
import { Lamps } from './lamps.js';
import { Engine } from './engine.js';
import { Stage } from './stage/stage.js';
import { GAMES, IDS, ROUNDS, PLACES } from './games/index.js';
import { Sound } from './audio.js';
import { Omens, num } from './omens.js';
import { Thread } from './map.js';
import { M, palette } from './lib.js';
import { GIFTS } from './descent.js';
import { token } from './signs.js';

const $ = id => document.getElementById(id);
const KEY = 'board-of-sand-1';
const SEED = 'ur';                 // one labyrinth, the same for everyone
// The opening: each board is one move from won, and that move is winning the one inside it.
const INTRO = ['tictactoe', '2048', 'tetris', 'cube', 'chess', 'ur'].filter(id => GAMES[id]);
if (INTRO.length < 3) INTRO.push('lights', 'tictactoe');
const LANDING = 'lights';

/* ---------- memory ---------- */
let mem = { law: 'mixed', worlds: {}, wins: {}, sound: true, begun: false };
const isLaw = l => l === 'mixed' || l === 'mirror' || l === 'day' || Object.hasOwn(GAMES, l);      // which worlds there are: the labyrinth, the board inside itself, the days, and one for each game
const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
/** What storage holds, made safe to lean on. */
const read = raw => { let m; try { m = JSON.parse(raw); } catch {} m = isMap(m) ? m : {}; m.worlds = isMap(m.worlds) ? m.worlds : {}; m.wins = isMap(m.wins) ? m.wins : {}; for (const l in m.worlds) if (!isMap(m.worlds[l]) || !isMap(m.worlds[l].boards)) delete m.worlds[l]; if (!isLaw(m.law)) delete m.law; return m; };
let last = null, since = { wins: {}, n: 0, fell: 0 };      // the text we last read or wrote, and the counts in it
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const mark = raw => { last = raw; since = { wins: { ...mem.wins }, n: mem.aleph?.n || 0, fell: mem.fell || 0 }; };
const load = () => {
  const raw = stored(); Object.assign(mem, read(raw)); mark(raw); if (isMap(mem.lamps)) { if (isMap(mem.lamps.mine)) lamps.recall(mem.lamps.mine); mem.lamps.mine = lamps.mine; } else delete mem.lamps;
  const w = mem.worlds.mixed, b = w?.boards[w.at]; if (!mem.begun && b?.over === 'won') b.owed = true;      // the first version did not write down that a win was cut short, and left people here
};
/** Which boards belong to an earlier round of games (World.round). At first that was a list, and there was one round. */
const gone = s => (Array.isArray(s) ? Object.fromEntries(s.map(a => [a, 0])) : isMap(s) ? s : {});
/** Another page has written since we last looked: keep what either has done. For each board, whoever played it last. */
function merge(raw) {
  const o = read(raw); mem.begun ||= !!o.begun; if (o.pearl) mem.pearl = true;
  for (const id in o.wins) mem.wins[id] = o.wins[id] + (mem.wins[id] || 0) - (since.wins[id] || 0);
  if (o.fell >= 0) mem.fell = o.fell + (mem.fell || 0) - since.fell;
  if (o.aleph) mem.aleph = { ...o.aleph, n: o.aleph.n + (mem.aleph?.n || 0) - since.n, seen: [...new Set([...(mem.aleph?.seen || []), ...(o.aleph.seen || [])])].slice(0, 34) };
  if (isMap(o.deeds)) mem.deeds = { ...o.deeds, ...mem.deeds, chain: Math.max(o.deeds.chain || 0, mem.deeds?.chain || 0), mirror: Math.max(o.deeds.mirror || 0, mem.deeds?.mirror || 0) };
  if (isMap(o.lamps)) { if (isMap(o.lamps.mine)) lamps.recall(o.lamps.mine); mem.lamps = { yes: mem.lamps?.yes ?? o.lamps.yes, mine: lamps.mine }; }
  for (const l in o.worlds) { const a = mem.worlds[l] ||= { ...o.worlds[l], boards: {} }, b = o.worlds[l].boards; for (const k in b) if (!(a.boards[k]?.t >= b[k].t)) a.boards[k] = b[k]; if (l === 'mixed') a.stay = { ...gone(o.worlds[l].stay), ...gone(a.stay) }; }
}
/** Room for more: the same without the half of all boards that has not been played for longest. */
function thin(m) {
  const all = Object.values(m.worlds).flatMap(w => Object.values(w.boards)).sort((a, b) => (a.t || 0) - (b.t || 0)), old = new Set(all.slice(0, all.length >> 1).filter(b => !b.owed && !b.keep)), few = o => Object.fromEntries(Object.entries(o).filter(([, b]) => !old.has(b)));
  return { ...m, worlds: Object.fromEntries(Object.entries(m.worlds).map(([l, w]) => { const boards = few(w.boards), left = Object.keys(boards); return [l, { ...w, boards, ...(w.stay && { stay: Object.fromEntries(Object.entries(w.stay).filter(([a]) => left.some(k => k === a || k.startsWith(a + '-')))) }) }]; })) };
}
let saveAt = 0, took = 0;
function save() {
  clearTimeout(saveAt); saveAt = 0; const t = performance.now(), raw = stored();
  mem.law = world.law; (mem.worlds[world.law] ||= { boards: world.saved }).at = engine.cam.place.core.addr;
  if (raw !== last && raw) merge(raw);
  mem.worlds[world.law].boards = world.serialize(); if (world.law === 'mixed') Object.assign(mem.worlds.mixed, { wave: ROUNDS.length, stay: Object.fromEntries(world.stay) });
  let m = mem; for (let i = 0; i < 4; i++) try {
    const s = JSON.stringify(m); localStorage.setItem(KEY, s); if (m !== mem) for (const l in m.worlds) for (const k in mem.worlds[l].boards) if (!m.worlds[l].boards[k]) delete mem.worlds[l].boards[k];      // forgotten only once the rest is safe: where nothing may be stored at all, nothing is lost while the page is open
    mark(s); break;
  } catch { m = thin(m); }
  took = performance.now() - t;
}
/** Soon, and at least that often however fast things change; seldom if there is so much to save that it takes a while. */
const saveSoon = () => { saveAt ||= setTimeout(save, Math.max(700, took * 80)); };

/* ---------- world ---------- */
let world, engine, rising = false;      // rising: the well is full, and its win is on the way up. Whoever goes elsewhere meanwhile gets the words and buttons back
const deed = d => { mem.deeds = { ...mem.deeds, ...d }; saveSoon(); };
const sound = new Sound(), lamps = new Lamps(document.querySelector('meta[name="lamps"]')?.content, () => { spread(); engine.touch(500); saveSoon(); });
function makeWorld(law) {
  const old = mem.worlds[law] || {}; if (law === 'mirror') return new Mirror({ seed: SEED, saved: old.boards || {} }); if (law === 'day') return new Day({ seed: SEED, saved: old.boards || {} });
  return new World({ seed: SEED, law, intro: law === 'mixed' ? INTRO : ['', ''], landing: law === 'mixed' ? LANDING : null, saved: old.boards || {}, stay: gone(old.stay) });
}
/** More games may have moved in since this was saved: what was played, and the way to it, stays as it was. */
function welcome() { const w = mem.worlds.mixed; if (!w) return; const old = makeWorld('mixed'); old.settle([...Object.keys(w.boards), ...(w.at ? [w.at] : [])], w.wave || 0); w.wave = ROUNDS.length; w.stay = Object.fromEntries(old.stay); }
/** The first word of an address: the law, by the name it goes by, and in the great labyrinth the rounds its boards belong to (World.round). An address without them is from before the second round. */
const spell = (law, addr) => (law === 'mixed' ? law + world.rounds(addr) : PLACES[law] || law) + '-' + addr;
const lawOf = w => { const own = Object.keys(PLACES).find(k => PLACES[k] === w); return own ? { law: own } : isLaw(w) ? { law: w, rounds: '0' } : /^mixed\d+$/.test(w) ? { law: 'mixed', rounds: w.slice(5) } : null; };
const fromHash = () => {
  if (location.hash === '#day') return { law: 'day', addr: null };      // whichever day it is
  const m = /^#([a-z0-9]+)-(\d{1,6}(?:-[a-z][a-z0-9]*)*)$/.exec(location.hash);
  const it = m && lawOf(m[1]); return it && { ...it, addr: m[2] };
};
function enter(law, addr, rounds) {
  if (engine.cam.place && world) save(); if (rising) begin();
  world = engine.world = makeWorld(law); if (addr && law === 'mixed' && rounds) world.sent(addr, rounds); engine.thumbs.clear(); engine.awake.clear();
  let at = addr || (mem.worlds[law] || {}).at; if (law === 'day' && !addr && at && !at.includes('-')) at = null;
  const go = at && world.exists(at) ? at : String(law === 'mixed' && !mem.begun ? 0 : world.land), debt = world.debt();
  if (debt && (go === debt.addr || go === world.parent(debt).core.addr || !addr && world.well?.full(debt))) { engine.goTo(debt.addr); engine.cascade(lit); }      // the page went away in the middle of a win: here it goes on
  else { engine.goTo(go); if (debt) engine.settle(debt); }
}

/* ---------- words ---------- */
/** What a board is called. */
const nameOf = core => world.name?.(core) || core.game.name;
/** The same in the middle of a sentence. */
const amid = name => name.replace(/^The /, 'the ');
function describe() {
  const p = engine.cam.place, core = p.core;
  $('name').textContent = nameOf(core);
  $('rule').textContent = core.game.rule;
  document.querySelector('.here').classList.toggle('won', core.over === 'won'); tally();
  const list = $('thread'), held = document.activeElement?.closest?.('#thread, #law'); list.textContent = '';
  let q = p; const rows = [], deep = world.falls ? world.deep : 60;      // a board that holds itself is named once, however often you have gone through it, and its button leads all the way out of it. In the board inside itself every floor is that board, and each is named
  for (let i = 1; i <= deep; i++) { const u = engine.up(q); if (world.outer?.(u.core)) break; const r = world.falls ? null : rows.find(r => r.u.core === u.core); if (r) { r.i = i; r.self = true; } else if (rows.length < 4) rows.unshift({ u, slot: q.slot, i, self: !world.falls && u.core === core }); else break; q = u; }
  const fuse = core.over ? [] : engine.fuse(p), more = world.falls ? deep - rows.length : fuse.filter(c => !rows.some(r => r.u.core === c)).length;
  if (more > 0) { const li = document.createElement('li'); li.className = world.falls ? 'more' : 'ember more'; li.textContent = `and ${num(more)} more above`; list.append(li); }
  for (const { u, slot, i, self } of rows) {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small');
    li.classList.toggle('won', u.core.over === 'won'); li.classList.toggle('lost', !!engine.wound(u.core)); li.classList.toggle('self', self); if (self) b.setAttribute('aria-label', nameOf(u.core) + ', which holds itself');
    li.classList.toggle('ember', fuse.includes(u.core)); li.classList.toggle('loaded', !fuse.includes(u.core) && !u.core.over && world.loaded(u.core, slot));      // a bead that glows falls with this board; one that only glimmers waits for the board below it
    b.textContent = world.falls ? (u.core.type === 'lights' ? 'The same board' : 'The same picture') : nameOf(u.core); b.onclick = () => { if (!engine.lock) engine.climb(i); };
    s.textContent = ' in ' + (world.falls && u.core.type === 'lights' ? spotOf(u.core, slot) : engine.cellOf(u.core, slot).label);
    li.append(b, s); list.append(li);
  }
  $('law').textContent = ''; $('law').className = '';
  if (world.law !== 'mixed') {
    const b = document.createElement('button'); b.textContent = 'Back to the labyrinth'; b.onclick = () => enter('mixed');
    const s = document.createElement('span'); s.textContent = world.falls || world.law === 'day' ? '' : `Nothing but ${amid(core.game.name)}, for ever. `;
    if (world.law === 'day' && !world.well.of(core).hub) { const up = make('button', 'door', 'Up to the days'); up.onclick = () => { if (!engine.lock && engine.settled) engine.travel(world.well.addr); }; $('law').className = 'doorway'; $('law').append(up); } else $('law').append(s, b);
  } else if (world.well && mem.begun) { road(core); leaving(core); }
  sight(); pearl(); if (held) canvas.focus({ preventScroll: true }); stake(); document.title = 'The Board of Sand';
}
/* ---------- the lamps of strangers (lamps.js) ---------- */
/** The boards in sight that everybody has in common: this one and the one around it. The well is another one for everybody. */
const shared = () => (world.law === 'mixed' && lamps.on && engine.cam.place ? [engine.cam.place.core, engine.up(engine.cam.place).core].filter(c => !world.well?.of(c)) : []), cellsOf = c => [...engine.layout(c, c.v.tint).keys()].map(id => [id, world.childAddr(c, id)]), met = new Set(); let undecided = null;      // undecided: the first board you have won, and nothing said yet about leaving lamps
function sight() { const all = shared(); if (all.length) lamps.look(all.flatMap(c => [c.addr, ...cellsOf(c).map(([, a]) => a)])); spread(); }
function spread() {
  for (const c of shared()) { const m = new Map(); for (const [id, a] of cellsOf(c)) if (lamps.n(a)) m.set(id, lamps.n(a)); c.v.lamps = m.size ? m : null; }
  before();
}
/** Those who have been on this very board, once, when there is quiet to say it. */
let waiting = 0;
function before() {
  clearTimeout(waiting); const c = engine.cam.place?.core, n = c && mem.begun && !c.over && !met.has(c.addr) && shared().includes(c) ? lamps.others(c.addr) : 0; if (!n) return;
  if (!engine.settled || engine.lock || document.body.classList.contains('dark') || $('book').open || $('say').classList.contains('on')) { waiting = setTimeout(before, 700); return; }
  met.add(c.addr); say(n === 1 ? 'Somebody has won this board, and left a lamp.' : `${Num(n)} others have won this board, and left their lamps.`);
}
/** A board is won: a lamp for whoever comes after you, if that is what you want. The first time you are asked. */
function lamp(core) { if (!lamps.on || world.law !== 'mixed' || world.well?.of(core)) return; if (mem.lamps?.yes) lamps.light(core.addr); else if (mem.lamps?.yes === undefined) undecided ||= core.addr; }
function decide(yes) { mem.lamps = { yes, mine: lamps.mine }; if (yes && undecided) lamps.light(undecided); undecided = null; saveSoon(); describe(); }
function leaving() {
  if (!undecided) return; const p = make('div', 'leaving', 'You have won a board. Leave a lamp on it, for whoever comes after you?'), yes = make('button', 'door', 'Leave a lamp'), no = make('button', '', 'Not me');
  yes.onclick = () => { decide(true); say('It burns there now, for everybody. From here on you leave one on every board you win.', false, 6500); }; no.onclick = () => { decide(false); say('Then you go by unseen. The Atlas is where you can change that.', false, 5000); }; p.append(yes, no); $('law').prepend(p);
}
/** One cell holds the board it lies in, and looks like a pearl. What that means is for you to find out; that it is there is said once, in a quiet moment. */
let pearling = 0;
function pearl() {
  clearTimeout(pearling); const c = engine.cam.place?.core; if (!c || !mem.begun || mem.pearl || mem.aleph?.n || c.over || world.law !== 'mixed' || !engine.aleph || !cellsOf(c).some(([id]) => world.loopAt(c, id) === 1)) return;
  pearling = setTimeout(function wait() {
    if (engine.cam.place?.core !== c || mem.pearl || mem.aleph?.n || c.over) return; if (flying() || engine.choosing || fingers.size || c.game.tick && c.v.run || document.hidden || $('book').open || !$('title').hidden || $('say').classList.contains('on')) { pearling = setTimeout(wait, 1500); return; }
    mem.pearl = true; saveSoon(); say('One of these cells is a pearl. Go inside it.', false, 6500);
  }, 9000);
}
/** Three boards or more stand ready to fall: hear it once, when you come under them. */
const heard = new Set(); function foretell() { const p = engine.cam.place, n = mem.begun && !engine.lock && !p.core.over ? engine.fuse(p).length + 1 : 0, k = p.core.addr + '/' + n; if (n < 3 || heard.has(k)) return; heard.add(k); sound.play('fuse', p.core.level, { k: n }); }
/** Where a lamp stands, in words. */
const spotOf = (core, slot) => { const n = core.s.n, i = +slot.slice(1), r = i / n | 0, c = i % n; return r === n >> 1 && c === n >> 1 && n & 1 ? 'the middle lamp' : `lamp ${num(c + 1)} of row ${num(r + 1)}`; };
/** The gold line, and under it what this board says of itself. Where there is room for one only, the one that matters more. */
function stake() {
  const p = engine.cam.place, core = p.core, { text, chain } = omens.stake(p), way = omens.way(p);
  tally(); $('stake').textContent = text; $('way').textContent = way.text; $('way').className = way.kind || '';
  document.querySelector('.here').dataset.first = way.kind === 'shut' || way.text && chain < 3 ? 'way' : 'stake';
  $('deal').textContent = core.over ? 'Deal again' : 'New deal'; squeeze();
}
/** The words keep clear of the board and of the buttons. When there is more to say than room to say it, the least needed goes first: the frame of the door to the well, beads far up, then the second gold line, the small print, the rule, and last what a gift does (pointing at it tells you). */
const SPARE = ['frame', 'far', 'second', 'small', 'near', 'rule', 'under', 'does'];
function squeeze() {
  const box = document.querySelector('.where'), f = engine.frame; box.dataset.spare = ''; if (!engine.dpr) return;
  const low = () => { const r = box.getBoundingClientRect(), c = document.querySelector('.controls').getBoundingClientRect(), side = c.left < r.right && c.right > r.left; return r.bottom + 6 > (side ? c.top : innerHeight) || document.body.classList.contains('tall') && r.bottom > (f.cy - f.size / 2) / engine.dpr; };
  for (let i = 0; i < SPARE.length && low(); i++) box.dataset.spare = SPARE.slice(0, i + 1).join(' ');
}
const CHOOSE = 'Choose a cell to fall into.', THROUGH = 'Not from here. Go in through ', that = k => k.label.replace(/^(an?|the) /, 'this ');
/* ---------- the well ---------- */
const LAMP = '<svg viewBox="0 0 34 30" aria-hidden="true"><path class="flame" d="M28.6 1.4c3.4 4.4 4 7.200 1.900 9.600-1.500 1.600-4.300 1.400-5.300-.500-1.200-2.500.600-4.600 3.400-9.100Z"/><path class="clay" d="M2 14.500c4-1.200 10.500-1.700 17-.700l8.600-1.300c1.700-.200 2.600 1.900 1.300 3-1.900 1.700-4.300 3.800-6 5.900-1.700 3.700-5 6.100-9.600 6.100C6.800 27.500 2.800 22 2 14.500Z"/></svg>';
const Num = n => { const w = num(n); return w[0].toUpperCase() + w.slice(1); }, make = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
/** The picture of a gift, as big as a letter. */
function little(id, ink = '#17120f', gap = '#c9bda6') { const c = make('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.setTransform(.064, 0, 0, .064, 0, 0); g.px = .064; token(g, id, ink, gap); return c; }
/** What there is to see of a descent: how deep, how many lamps, what you were given. */
let tallied = '';
function tally() {
  const core = engine.cam.place.core, t = world.well?.tally(core) || null, box = $('run'), offers = t && !t.hub && !engine.lock ? world.well.offers(core) : [], key = JSON.stringify([t, core.addr, core.over, offers]); if (key === tallied) return; tallied = key;
  document.body.classList.toggle('well', !!t); document.body.classList.toggle('hub', !!t?.hub); document.body.classList.toggle('laid', offers.length > 0); box.hidden = !t || t.hub; $('hint').textContent = t && !t.hub ? `Hint (${t.hints})` : 'Hint'; for (const id of ['hint', 'deal']) $(id).disabled = !!t && (t.hub || core.over === 'won');
  const was = document.activeElement?.closest?.('#offers, #bag')?.id, keep = () => { if (was) (was === 'bag' && $('bag').querySelector('.use:enabled') || canvas).focus({ preventScroll: true }); };      // the button you pressed is gone: the keyboard goes back to the board
  if (!t || t.hub) {
    $('bag').replaceChildren(); $('offers').replaceChildren(); box.classList.toggle('past', !!t?.done); box.hidden = !t?.done; if (t?.done) {      // a day you have been down in: its row of lamps, and a way to tell somebody
      const d = t.done, row = make('p', 'lamps' + (d.floors > 5 ? ' many' : '')), b = make('button', 'offer tell'); row.setAttribute('role', 'img'); row.setAttribute('aria-label', tellDay(d.id, d).split('\n')[2]);
      for (let i = 1; i <= d.floors; i++) { const s = make('span', d.fell[i] ? 'ember' : d.rose[i] ? 'on' : 'off'); s.innerHTML = LAMP; row.append(s); }
      const all = make('p', 'all'); if (lamps.on) lamps.fared(d.id).then(r => { if (r?.down > 1) { all.textContent = `${Num(r.down)} went down, and ${r.up ? num(r.up) : 'nobody'} came up.`; squeeze(); } });      // how the others fared
      box.replaceChildren(make('p', 'floor', called(d.id)), row, all); b.append(make('b', '', 'Tell somebody')); b.onclick = () => $('share').click(); $('offers').append(b);
    }
    keep(); return;
  }
  const head = make('p', 'floor', t.floors ? t.d > t.floors ? `Under the bottom` : `Floor ${t.d} of ${t.floors}` : `Floor ${t.d}`), row = make('p', 'lamps'), bag = $('bag'); bag.replaceChildren();
  row.setAttribute('role', 'img'); row.setAttribute('aria-label', `${Num(t.lit)} ${t.lit === 1 ? 'lamp burns' : 'lamps burn'}.` + (t.ember ? ` ${Num(t.ember)} will burn again when the lost board is won back.` : '') + (t.out ? ` ${Num(t.out)} ${t.out === 1 ? 'is' : 'are'} out.` : ''));
  for (let i = 0; i < t.cap; i++) { const s = make('span', i < t.lit ? 'on' : i < t.lit + t.ember ? 'ember' : 'off'); s.innerHTML = LAMP; row.append(s); }
  if (t.cap > 5) row.classList.add('many');
  if (t.tablet) bag.append(make('span', 'tablet', `The tablet of ${t.called}`));
  const count = {}; for (const id of t.gifts) count[id] = (count[id] || 0) + 1;
  for (const id in count) {
    if (id === 'oil' || id === 'reeds') continue; const g = GIFTS[id], b = make('button', id === 'knife' ? 'gift use' : 'gift'); b.append(little(id), make('span', id === 'knife' ? '' : 'told', id === 'knife' ? `Take back a move (${t.knife})` : g.short)); b.title = `${g.name}. ${g.does}`; b.disabled = id === 'knife' && !t.knife;
    b.onclick = () => { sound.unlock(); if (id === 'knife') { if (!flying()) world.well.cut(engine); } else say(`${g.name}. ${g.does}`, false, 4600); }; bag.append(b);
  }
  box.replaceChildren(head, row);
  $('offers').replaceChildren(...offers.map(([slot, id]) => {
    const b = make('button', 'offer'), d = make('span'), child = world.child(core, slot), under = make('small', '', GIFTS[id].does); under.append(make('i', '', ` Under it: ${child.game.name}.`)); d.append(make('b', '', GIFTS[id].name), under); b.append(little(id), d);
    const show = on => { if (on && !engine.settled) return; engine.hover = on ? slot : null; engine.touch(60); peek(on ? slot : null); }; let by = '';
    b.onpointerenter = e => { if (e.pointerType === 'mouse') show(true); }; b.onpointerleave = e => { if (e.pointerType === 'mouse') show(false); }; b.onpointerdown = e => { by = e.pointerType; };
    b.onfocus = () => { if (b.matches(':focus-visible')) show(true); }; b.onblur = () => { if (engine.hover === slot) show(false); };
    b.onclick = () => {
      sound.unlock(); if (flying() || core !== engine.cam.place.core) return; const k = core.addr + '/' + slot, blind = by && by !== 'mouse' && !under.offsetWidth; by = '';
      if (blind && armed !== k) { armed = k; $('say').classList.remove('on'); engine.cursor = slot; engine.touch(60); peek(slot); for (const o of $('offers').children) o.classList.toggle('armed', o === b); return; }      // no room to say what it does: the first tap tells, and the second one takes it
      armed = ''; fall(slot);
    };
    return b;
  }));
  keep();
}
/** The way to the well, back to where you were in it, and up again. A door, with a lamp on it for those who have not gone in. */
function road(core) {
  const w = world.well, t = w.tally(core), b = make('button', 'door'), s = make('span'), last = w.hub.s.last, go = addr => () => { if (!engine.lock && engine.settled) engine.travel(addr); };
  if (!t) { s.textContent = `${w.score || 'One place in here has a bottom.'} `; b.innerHTML = LAMP; b.append('Go to the well'); b.onclick = go(w.addr); }
  else if (t.hub) { const at = last && world.exists(last) && w.where(last), r = at && w.hub.s.runs[at.shaft]; if (!r) return; s.textContent = `You were on floor ${at.d}${r.floors ? ` of ${r.floors}` : ''} of a shaft. `; b.textContent = 'Go on there'; b.onclick = go(last); }
  else { b.textContent = 'Up to the well'; b.onclick = go(w.addr); }
  $('law').className = 'doorway'; $('law').append(s, b); if (!t) { const d = make('button', 'door day', 'Today’s shaft'); d.title = 'The same for everybody, and one try.'; d.onclick = () => { if (!engine.lock && engine.settled) enter('day'); }; $('law').append(d); }
}
let armed = '', sayT = 0, told = null;      // told: the lost board that the words on the screen are about
function say(t, hold, ms = 3400, about = null) {
  clearTimeout(sayT); told = about; const e = $('say');
  if (!t) { e.classList.remove('on'); return; }
  e.textContent = t; e.classList.add('on'); $('inside').classList.remove('on');
  if (!hold) sayT = setTimeout(() => e.classList.remove('on'), ms);
}
let pane = null, n = 0;
function peek(id) {      // what is in the cell under the pointer?
  const e = $('inside');
  if (engine.choosing && engine.settled) { if (id) $('say').classList.remove('on'); else say(CHOOSE, true); }      // while a cell is being chosen, what is in it matters more than the invitation to choose
  if (!id || !engine.settled || engine.lock || $('say').classList.contains('on')) { e.classList.remove('on'); return; }
  const core = engine.cam.place.core, cell = engine.cellOf(core, id), special = world.well?.inside(core, id), child = special && !special.gift ? null : world.child(core, id);
  if (special) { const b = document.createElement('b'), i = document.createElement('i'); b.textContent = special.what; i.textContent = special.tells + (special.gift ? ` Under it: ${child.game.name}.` : ''); e.replaceChildren(b, i); e.classList.add('on'); return; }
  const label = cell.label[0].toUpperCase() + cell.label.slice(1), b = document.createElement('b');
  b.textContent = child === core ? 'this very board' : child.game.name;
  const far = shared().includes(core) ? lamps.others(world.childAddr(core, id)) : 0, w = [engine.choosing ? omens.inside(core, id) : '', far ? far === 1 ? 'Somebody has left a lamp here.' : `${Num(far)} others have left their lamps here.` : ''].filter(Boolean).join(' '), i = document.createElement('i'); i.textContent = w;
  const all = [label + ', holding ', b, (child !== core && child.over === 'won' ? ', won' : '') + (w ? '.' : ''), ...(w ? [i] : [])], text = all.map(x => x.textContent ?? x).join(''); if (e.textContent !== text) e.replaceChildren(...all);      // the same words are not read out twice
  e.classList.add('on'); if (engine.choosing && pane !== core.addr + id) sound.play('glass', core.level, { k: n++ }); pane = engine.choosing ? core.addr + id : null;
}

/** A move may have changed what lies under the pointer: a lamp that was called dark burns now. Said once all has come to rest, and not while a board runs on a clock. */
let telling = 0; const retell = () => { clearTimeout(telling); telling = setTimeout(() => { const core = engine.cam.place.core, id = engine.cursor || engine.hover; if (id && !(core.game.tick && core.v.run) && $('inside').classList.contains('on')) peek(engine.layout(core, core.v.tint).has(id) ? id : null); }, 120); };

/** A board is over, and not won. There are always two ways on. */
function lament(core, how) {
  if (world.well?.of(core) && how !== 'draw') { return world.well.tally(core).lit ? 'You lost, and a lamp goes out.' : 'You lost, and the last lamp goes out.'; }      // what can be done about it stands above, for as long as it can be done
  const w = engine.wound(core), deal = 'tap the board to deal again'; if (!w) return how === 'draw' ? 'Nobody won. Tap the board to deal again.' : 'You lost this board. Tap it to deal again.';
  return `${how === 'draw' ? 'Nobody won' : 'You lost this board'}. Win inside ${engine.cellOf(core, w).label} to undo it, or ${deal}.`;
}

/* ---------- engine ---------- */
load();
sound.on = mem.sound;
const canvas = $('world');
welcome(); world = makeWorld('mixed');
/** Can the stage be built here? The sculptures come packed, and its light needs pictures brighter than white. */
const able = () => { try { new DecompressionStream('deflate-raw'); const g = document.createElement('canvas').getContext('webgl2'); return !!(g?.getExtension('EXT_color_buffer_float') || g?.getExtension('EXT_color_buffer_half_float')); } catch { return false; } };
const flat = /[?&]flat\b/.test(location.search) || !able();
engine = new (flat ? Engine : Stage)(canvas, world, {
  arrive(p) { if (told && told !== p.core) say(''); describe(); foretell(); peek(null); saveSoon(); setHash(); if (!mem.begun) !engine.lock && p.core.level >= world.land ? landed() : opening(); },
  change(core) { if (world.well?.of(core)?.hub) describe(); else stake(); saveSoon(); if (core === engine.cam.place.core) { document.querySelector('.here').classList.toggle('won', core.over === 'won'); retell(); } },
  won(core, fell) { if (!wins()) mem.fell = 0; mem.wins[core.type] = (mem.wins[core.type] || 0) + 1; if (fell && mem.fell >= 0) mem.fell++; lamp(core); },      // fell: to the win in one of its cells. Older saves do not know how many did
  lost(core, how) { if (core === engine.cam.place.core && !(world.well?.of(core) && world.well.run(world.well.of(core).shaft).over)) { say(lament(core, how), true); told = core; } },
  settled(place, k) { describe(); foretell(); if (k > 2) { const e = $('say'), was = e.classList.contains('on') ? e.textContent + ' ' : '', w = num(k); say(`${was}${w[0].toUpperCase()}${w.slice(1)} boards fell.`); sound.play('feast', place.core.level, { k }); } if (k > (mem.deeds?.chain || 0)) deed({ chain: k }); if (!mem.begun && place.core.level >= world.land) landed(); },
  memory: () => mem,
  day(id, d) { if (mem.lamps?.yes) lamps.tell(id, d.home ? 'home' : d.to); },
  // what really happened, for whoever tells stories (stage/aleph-words.js)
  back(core, cell, by) { deed({ back: { game: core.type, cell, by: by.type } }); }, key(core, cell, by) { deed({ key: { game: core.type, cell, by: by.type } }); }, mirror(n) { deed({ mirror: Math.max(n, mem.deeds?.mirror || 0) }); },
  rise() { rising = true; $('title').hidden = true; document.body.classList.add('opening'); reframe(1800); }, full() { finale(); }, home(n) { if (world.law === 'mixed') deed({ tablets: n }); },
  land(law, addr) { enter(law, law === 'mirror' ? null : addr); }, leave() { enter('mixed'); },
  say, sound: (n, l, o) => sound.play(n, l, o), travel: (d, ms, L) => sound.travel(d, ms, L), moving: v => sound.moving(v),
  choosing(on) { $('fall').setAttribute('aria-pressed', on); canvas.classList.toggle('in', on); document.body.classList.toggle('choosing', on); if (on) say(CHOOSE, true); else { if (/^(Choose|Not from here)/.test($('say').textContent)) say(''); peek(null); } },
});
const omens = new Omens(engine, core => { if (core === engine.cam.place.core) stake(); });
(function watch() { if (!document.hidden) omens.look(); requestAnimationFrame(watch); })();
/* the curtain goes up when every stone is standing (or, on a very slow line, when we have waited long enough) */
const frames = n => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f(); });
let missing = false;
const lit = new Promise(up => {
  Promise.resolve(engine.ready).then(() => { engine.touch(3000); return frames(14); }).then(up, e => { console.error(e); missing = true; window.late?.(); });      // no pieces, no game: say so (index.html)
  setTimeout(() => missing || up(), 15000);
}).then(() => { document.body.classList.remove('dark'); }); engine.lit = lit;
let ownHash = '';
function setHash() { ownHash = '#' + spell(world.law, engine.cam.place.core.addr); try { if (mem.begun && location.hash !== ownHash) location.replace(ownHash); } catch {} }
addEventListener('hashchange', () => { if (location.hash === ownHash) return; const h = fromHash(); if (h) enter(h.law, h.addr, h.rounds); });

let gliding = 0;
/** Some hosts pin their badge to the lower right corner: our buttons stand above it then. */
const badge = () => (document.getElementById('nl-badge-frame') ? 50 : 0);
/** Where the board goes, and with it the words and buttons: above and below it (tall), in a column at its left, or on either side of it in a low window (low, wings). Whichever leaves the largest board. */
function plan(w, h, sill) {
  const low = h < 560, small = h < 700, top = small ? 158 : 172, bot = (small ? 112 : 124) + sill, col = low ? Math.min(256, w * .44) : 292, gap = low ? 16 : 44;
  const tall = { is: 'tall', size: Math.min(w - 16, h - top - bot), cx: w / 2, cy: top + (h - top - bot) / 2 };
  let side = { is: low ? 'low wings' : '', size: Math.min(h - gap, w - 2 * (low ? 184 : col)), cx: w / 2, cy: h / 2 };
  if (side.size < (h - gap) * (low ? 1 : .76)) side = { is: low ? 'low' : '', size: Math.min(h - gap, w - col - (low ? 8 : 40)), cx: col + (w - col) / 2, cy: h / 2 };
  if (!side.is) side.cx = Math.max(side.cx, Math.min(col - 8, w - side.size * 1.2) + side.size * .6);      // the rim of the cell around the board stands out by a tenth, and glows: beside the words, where there is room
  return tall.size >= side.size ? tall : side;
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, sill = badge(), put = plan(w, h, sill), body = document.body; let { size, cx, cy } = put;
  for (const c of ['tall', 'low', 'wings']) body.classList.toggle(c, put.is.split(' ').includes(c));
  body.style.setProperty('--sill', sill + 'px'); body.style.setProperty('--cx', cx + 'px'); body.style.setProperty('--half', (put.is.includes('wings') ? document.querySelector('.controls').getBoundingClientRect().left - cx + 8 : Math.min(cx, w - cx)) + 'px'); body.style.setProperty('--col', cx - size / 2 + 'px');
  if (document.body.classList.contains('opening')) {      // one board, and room for one sentence under it
    const foot = Math.max(92, Math.min(150, h * .15)); size = Math.min(h - foot - 26, w - Math.max(32, w * .1)); cx = w / 2; cy = (h - foot) / 2 + 6;
    const low = cy + size * .47; document.body.style.setProperty('--under', Math.round(Math.min((low + h) / 2, low + 74)) + 'px');
  }
  gliding++; engine.frame = { cx: cx * d, cy: cy * d, size: size * d };
  engine.resize(Math.round(w * d), Math.round(h * d)); engine.dpr = d; squeeze();
}
addEventListener('resize', resize); new MutationObserver(() => { if (parseFloat(document.body.style.getPropertyValue('--sill')) !== badge()) resize(); }).observe(document.body, { childList: true });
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
  if (sent?.law === 'day') { $('title-2').textContent = 'You have been sent to the days. Under each of them lies a shaft that is the same for everybody, and you go down once.'; $('begin').textContent = 'Play'; }
  else if (sent && engine.cam.place.core.addr === sent.addr) { $('title-2').textContent = 'There is no outermost board and no innermost one. You have been sent to one in between.'; $('begin').textContent = 'Play'; }
  lit.then(() => engine.wait(950)).then(title);      // a breath of stillness, then the name of the thing
}
/** Blown together out of sand if there is a stage for it, plain words if not. */
function title() { const t = $('title'); say(''); t.hidden = false; t.classList.toggle('sand', !!engine.sand?.write?.(t.querySelector('h2'), () => t.classList.remove('sand'))); $('begin').focus({ preventScroll: true }); }
/** Every tablet is home, and eighteen boards have fallen to it. */
function finale() {
  const trip = engine.trip, t = $('title'), h = t.querySelector('h2'); save(); engine.lock = true; engine.lockedAt = engine.now;
  engine.wait(4200).then(() => {
    if (trip !== engine.trip) return begin(); engine.lock = engine.brisk = false; h.replaceChildren('The well', document.createElement('br'), 'is full');
    $('title-1').textContent = 'Laid side by side, the eighteen tablets make one board. You have won it.'; $('title-2').textContent = 'The shaft in the middle still has no bottom.'; t.querySelector('.how').hidden = true; $('begin').textContent = 'Go on'; title();
  });
}
$('title').addEventListener('pointermove', e => engine.sand?.stir?.(e.clientX, e.clientY));
function begin() {
  rising = false; if (!document.body.classList.contains('opening')) return;
  $('title').hidden = true; engine.sand?.scatter?.(); document.body.classList.remove('opening'); describe(); reframe(1000); canvas.focus({ preventScroll: true });      // the words were written while there was nothing to see yet but one board: now they may name the way to the well
}
$('begin').onclick = begin;

/* ---------- hands ---------- */
addEventListener('pointerdown', () => document.body.classList.remove('keys'), true); addEventListener('keydown', () => document.body.classList.add('keys'), true);      // the ring of light is for people who find their way by keyboard
const at = e => [e.clientX * engine.dpr, e.clientY * engine.dpr];
const fingers = new Map(), flying = () => !engine.settled || engine.lock; let grab = null, early = null, pair = null, pinch = 0, pinching = false, mouse = null, last1 = { t: -1e9 }, went = null;
const span = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, near = (a, b, px) => Math.hypot(a[0] - b[0], a[1] - b[1]) < px * engine.dpr, spot = p => engine.toBoard(...p);
const within = ([x, y], d = 0) => x >= -d && y >= -d && x <= 1000 + d && y <= 1000 + d;
/** The cell under a point, or the one it just misses. The lit cell keeps its light until the pointer is clearly on another, so the edge between two does not flicker. */
function cellAt(p, reach) {
  const h = engine.hover, d = 3 * engine.dpr; let slot = engine.slotAt(...p);
  if (h && slot !== h && [[d, 0], [-d, 0], [0, d], [0, -d]].some(([x, y]) => engine.slotAt(p[0] + x, p[1] + y) === h)) slot = h;
  return { slot, cell: slot || engine.slotBy(...p, reach, h) };
}
/** What a hand has hold of. A little beside the board is still the board: only a tap well clear of it means out. */
function take(e, p) {
  const touch = e.pointerType !== 'mouse', reach = (touch ? 16 : 6) * engine.dpr, [bx, by] = spot(p);
  return { id: e.pointerId, touch, x: p[0], y: p[1], bx, by, ...cellAt(p, reach), inside: within([bx, by], reach / engine.frame.size * 1000), moved: false, t: engine.now };
}
const mid = (slot, m = engine.cellM(engine.cam.place.core, slot)) => ({ x: m[0] * 500 + m[2] * 500 + m[4], y: m[1] * 500 + m[3] * 500 + m[5], slot });
/** Play this, or, while the other side is still thinking, as soon as it has moved. */
function act(a, again) { const core = engine.cam.place.core; if (core.over || !engine.busy(core)) return engine.play(a); if (!again) engine.later(core, () => act(a)); return true; }
function tap(g) {
  const core = engine.cam.place.core, id = g.slot || g.cell; if (!engine.choosing && id && world.well?.falls(core)) return into2(g, id); if (engine.choosing) { if (id) { went = { x: g.x, y: g.y, t: engine.now }; fall(id); } return true; }
  if (!core.over && engine.busy(core)) { if (!(near([g.x, g.y], [last1.x, last1.y], 24) && engine.now - last1.t < 350)) engine.later(core, () => tap(g)); return true; }      // a double click is one move, not two
  const done = engine.play({ type: 'tap', x: g.bx, y: g.by, slot: g.slot }) || (!g.slot && !!g.cell && engine.play({ type: 'tap', ...mid(g.cell) })); if (done) last1 = { x: g.x, y: g.y, t: engine.now }; return done;
}
/** In the well a tap falls. A finger cannot hover, so its first tap tells what is there and the second one goes in. */
const into2 = (g, id) => {
  const core = engine.cam.place.core, k = core.addr + '/' + id; if (g.touch && armed !== k) { armed = k; $('say').classList.remove('on'); engine.cursor = id; engine.touch(60); peek(id); for (const o of $('offers').children) o.classList.remove('armed'); return true; }
  armed = ''; went = { x: g.x, y: g.y, t: engine.now }; return engine.play({ type: 'tap', x: g.bx, y: g.by, slot: id });
};
const fall = id => { const core = engine.cam.place.core; if (world.has(core, id)) engine.setChoosing(false); else if (world.well && !world.well.open(core, id)) return say(world.well.closed(core, id)); engine.dive(id); };
const flick = (g, dx, dy) => act({ type: 'swipe', dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up', x: g.bx, y: g.by, slot: g.slot });

/** A press while the camera is still moving: it hurries, and what was pressed is done on arrival. */
function ahead(e, p) {
  if (!mem.begun || engine.cam.pinch) return; const again = went && !went.there && near(p, [went.x, went.y], 24);      // the same spot again is the same wish again, not a move on whatever has come under it
  if (again && went.out && engine.now - went.t > 300) { went.t = engine.now; engine.out(); return; } engine.hurry(); if (engine.lock) return;
  early = { id: e.pointerId, touch: e.pointerType !== 'mouse', p, t: engine.now, core: engine.bound.core, aim: again ? null : engine.meant(...p) };
}
const aimed = (a, e = early) => (a.slot ? { ...e, ...(m => ({ bx: m.x, by: m.y }))(mid(a.slot)), x: e.p[0], y: e.p[1], slot: a.slot } : take({ pointerId: e.id, pointerType: e.touch ? 'touch' : 'mouse' }, engine.toScreen(...a.at)));
function sooner(a, p) {      // that press has ended, and we are not there yet
  const dx = p[0] - a.p[0], dy = p[1] - a.p[1], far = Math.hypot(dx, dy) / engine.dpr, dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  if (far > 26 && a.core.game.keys?.includes(dir)) engine.later(a.core, () => act({ type: 'key', key: dir })); else if (a.aim && far < 26) engine.later(a.core, () => tap(aimed(a.aim, a)));
}
/** We are there: a finger that is still down has hold of this board now, and the mouse is over something new. */
function greet() {
  if (flying()) return; if (went) went.there = true; if (grab?.held && engine.cam.place.core.game.into) Object.assign(grab, { held: false, moved: true, still: [grab.x, grab.y] });      // it has been swallowed, and may walk on in there
  if (early && fingers.has(early.id)) { const p = fingers.get(early.id), a = near(p, early.p, 16) && early.aim ? aimed(early.aim) : null; grab = { ...take({ pointerId: early.id, pointerType: early.touch ? 'touch' : 'mouse' }, p), ...(a && { slot: a.slot, cell: a.cell || a.slot, bx: a.bx, by: a.by, inside: true }), mute: !early.aim }; }
  early = null; if (mouse && !grab) hoverAt(mouse);
}

/* Some boards feel a finger from the moment it lands (game.press): the finger is theirs until it lifts, and so is a key. engine.hands says what is down, and only the board it was put on is told. */
const hands = engine.hands, holds = id => hands.fingers.find(h => h.id === id), letGo = () => { hands.fingers.length = 0; hands.keys = {}; }, own = core => { if (hands.core !== core) { letGo(); hands.core = core; } };
engine.hooks.away = () => $('book').open; addEventListener('blur', () => { down.clear(); letGo(); });
/** Offer the finger to the board. If it does not want it, it is a finger like any other. Beside the board too: there it means "out" only if it is refused. */
function press(e, p) {
  const core = engine.cam.place?.core; if (!core?.game.press || !mem.begun || flying() || engine.choosing || core.over || e.button > 0) return false;
  own(core); const idle = !core.v.run, slot = engine.slotAt(...p), [x, y] = spot(p), h = { id: e.pointerId, x, y, x0: x, y0: y, t: engine.now, p, p0: p, q: p, m: engine.now }; hands.fingers.push(h); if (engine.play({ type: 'press', x, y, slot, id: h.id })) { engine.hover = null; if (idle && slot && core.game.still) setTimeout(rested, 420, core, h, slot, e.pointerType); return true; }
  const i = hands.fingers.indexOf(h); if (i >= 0) hands.fingers.splice(i, 1); return false;
}
/** Where nothing goes on yet and a finger that only lies there does nothing (game.still), it is a finger like any other after all: it goes in where it lies. */
function rested(core, h, slot, pointerType) {
  if (hands.core !== core || engine.cam.place?.core !== core || core.over || flying() || grab || hands.fingers.length !== 1 || hands.fingers[0] !== h || !near(h.p, h.p0, 10) || !near(h.p, h.q, 5)) return;
  const g = { ...take({ pointerId: h.id, pointerType }, h.p), slot, cell: slot }; letGo(); core.v.run = false; grab = g; hold();      // the cell it landed on: the view leans a little under a mouse
}
/** Two thumbs that play, or two fingers that want out? They have to go a good way, both of them, towards each other or apart, and at the same time: thumbs that play wander too, one after the other. */
function torn() {
  if (hands.fingers.length < 2) return true; const [a, b] = hands.fingers, far = h => Math.hypot(h.p[0] - h.p0[0], h.p[1] - h.p0[1]), d0 = Math.hypot(a.p0[0] - b.p0[0], a.p0[1] - b.p0[1]), d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
  if (engine.now - Math.min(a.m, b.m) > 150 || Math.min(far(a), far(b)) < 36 * engine.dpr || Math.abs(d - d0) < 90 * engine.dpr) return false; pinch = d0; pinching = false; return true;
}
canvas.addEventListener('pointerdown', e => {
  sound.unlock(); if (document.body.classList.contains('dark')) return; canvas.setPointerCapture(e.pointerId); const p = at(e); if (e.isPrimary) { fingers.clear(); hands.fingers.length = 0; pair = null; pinch = 0; } fingers.set(e.pointerId, p);      // the first finger on the glass: no other can still be down, whatever we were not told
  if (e.pointerType !== 'mouse') engine.cursor = null;
  if (hands.fingers.length && press(e, p)) return;
  if (fingers.size === 2) { const g = drop(); early = null; pair = g && !g.moved && !g.held && !flying() && engine.now - g.t < 300 ? [g, take(e, p)] : null; pinch = span()[0]; pinching = false; return; }
  if (e.button === 2) return; if (flying()) return ahead(e, p); if (went && engine.now - went.t < 350 && near(p, [went.x, went.y], 24)) return;      // the second half of a double tap that has already brought us here
  if (press(e, p)) return; grab = take(e, p); if (grab.touch && grab.inside) { engine.hover = grab.cell; engine.touch(60); }      // the stone answers the finger at once
  engine.finger = grab.touch; if (engine.choosing && grab.inside) return over(p); if (grab.slot && grab.inside && mem.begun) grab.hold = setTimeout(hold, 340);
});
/** While a cell is being chosen a finger can rest and slide: each cell shows what is in it, lifting goes in, lifting beside the board does not. */
function over(p) { const reach = (grab.touch ? 16 : 6) * engine.dpr, id = within(spot(p), reach / engine.frame.size * 1000) ? cellAt(p, reach).cell : null; if (id !== engine.hover || grab.shown !== id) { engine.hover = id; engine.cursor = null; grab.shown = id; engine.touch(60); peek(id); } return id; }
function hold() {       // keep holding a cell and it swallows you
  if (!grab || grab.moved || !engine.settled || !world.has(engine.cam.place.core, grab.slot)) return;
  grab.held = true; const c = engine.cam; c.slot = grab.slot; c.t = c.goal = 0; c.dir = 1; c.pinch = true; c.held = c.hold = true;
  const len = engine.legLength(c.place, c.slot), t0 = performance.now(), me = grab;
  sound.travel(1, 900);
  (function pull() {
    if (grab !== me || engine.cam !== c) return;
    c.goal = Math.min(1, ((performance.now() - t0) / (420 + 170 * len)) ** 1.7); c.last = engine.now; engine.touch(200);
    if (c.goal < 1) requestAnimationFrame(pull);
  })();
}
/** A finger that has pulled something along and then stays where it is wants to go in there. */
function rest(g, p) {
  if (g.still && near(p, g.still, 5)) return; g.still = p; clearTimeout(g.hold);
  g.hold = setTimeout(function wait() { if (grab !== g || !engine.settled) return; if (engine.busy(engine.cam.place.core)) { g.hold = setTimeout(wait, 200); return; } const slot = engine.inward({ type: 'rest' }); if (slot) { g.slot = slot; g.moved = false; hold(); } }, 900);
}
function drop() { if (!grab) return; clearTimeout(grab.hold); const g = grab; grab = null; if (g.touch) { engine.hover = null; engine.touch(60); } if (g.held) { engine.cam.pinch = false; engine.release(); } return g; }
canvas.addEventListener('pointermove', e => {
  const p = at(e); engine.lean?.(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); if (e.pointerType === 'mouse') mouse = p;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p); const h = holds(e.pointerId); if (h) { [h.x, h.y] = spot(p); h.p = p; if (!near(p, h.q, 4)) { if (engine.now - h.m > 150) h.p0 = h.q; h.q = p; h.m = engine.now; } engine.touch(60); if (fingers.size !== 2 || !torn()) return; }
  if (fingers.size === 2) {
    const [d, x, y] = span(); if (!pinching) { if (Math.abs(d - pinch) < 10 * engine.dpr) return; pinching = true; pair = null; pinch = d; letGo(); engine.grasp(0); return; }      // two fingers that only tremble are two taps
    if (pinch) engine.scrub(Math.log(d / pinch) * 1.5, x, y);
    pinch = d; return;
  }
  if (!grab) { if (e.pointerType === 'mouse' && !early) hoverAt(p); return; }
  if (grab.held) { if (!grab.still || near(p, grab.still, 14)) return; engine.cam.pinch = grab.held = false; grab.moved = true; engine.release(); }      // it was only thinking: it walks on
  if (engine.choosing && grab.inside) { over(p); return; }
  const dx = p[0] - grab.x, dy = p[1] - grab.y, far = Math.hypot(dx, dy) / engine.dpr;
  const game = engine.cam.place.core.game, [bx, by] = spot(p), drag = game.drag && grab.inside;
  if (!grab.moved && far > (grab.touch ? 16 : 9)) {      // a fingertip rolls further than a mouse slips
    grab.moved = true; clearTimeout(grab.hold); if (grab.touch) { engine.hover = null; engine.touch(60); }
    if (drag) engine.play({ type: 'drag', phase: 'start', x: bx, y: by, x0: grab.bx, y0: grab.by, slot: grab.slot });
  }
  if (grab.moved && drag) { engine.play({ type: 'drag', phase: 'move', x: bx, y: by, x0: grab.bx, y0: grab.by, slot: grab.slot }); if (game.into) rest(grab, p); }
  else if (grab.moved && !grab.swiped && far > 26) { grab.swiped = true; flick(grab, dx, dy); }
});
const lift = e => {
  const p = at(e), off = e.type === 'pointercancel', h = holds(e.pointerId); fingers.delete(e.pointerId); if (h) { hands.fingers.splice(hands.fingers.indexOf(h), 1); engine.touch(60); }
  const two = pair?.find(g => g.id === e.pointerId); if (two && !off && !flying()) tap(two); if (!fingers.size) pair = null;
  if (fingers.size < 2 && pinch) { pinch = 0; engine.release(); }
  if (early?.id === e.pointerId) { const a = early; early = null; if (!off) sooner(a, p); return; }
  if (!grab || grab.id !== e.pointerId) return;
  if (engine.choosing && grab.inside && !off) { const id = over(p), t = grab.touch; drop(); went = { x: p[0], y: p[1], t: engine.now }; if (id) fall(id); else { engine.setChoosing(false); if (!t) hoverAt(p); } return; }
  const g = drop(), dx = p[0] - g.x, dy = p[1] - g.y, far = Math.hypot(dx, dy) / engine.dpr;
  if (g.held || g.swiped || off || g.mute && !g.moved) return;
  if (g.moved && g.inside && engine.cam.place.core.game.drag) { const [bx, by] = spot(p); engine.play({ type: 'drag', phase: 'end', x: bx, y: by, x0: g.bx, y0: g.by, slot: g.slot }); return; }
  if (!g.inside) { if (mem.begun && !flying() && far < 26) { went = { x: g.x, y: g.y, out: true, t: engine.now }; engine.climb(); } return; }
  if (!(far > 8 && far / (engine.now - g.t + 1) > .25 && flick(g, dx, dy))) tap(g) || (far > 8 && flick(g, dx, dy));      // short and quick is a flick, short and slow is a tap that slipped; whichever the game can use
  if (!g.touch) hoverAt(p);
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', e => { mouse = null; engine.hover = null; if (e.pointerType === 'mouse' || !engine.cursor) peek(null); engine.touch(50); });      // a finger leaves when it lifts: what its tap has asked about stays to be read
canvas.addEventListener('contextmenu', e => {
  e.preventDefault(); if (!mem.begun || engine.lock || grab?.held || engine.cam.pinch || hands.fingers.length) return; const p = at(e), dive = (q, id = within(spot(q)) && engine.slotNear(...q)) => (id ? engine.dive(id) : engine.climb());
  if (engine.settled) return dive(p); const a = engine.meant(...p); engine.hurry(); if (a) engine.later(engine.bound.core, () => (a.slot ? engine.dive(a.slot) : dive(engine.toScreen(...a.at))));
});
function hoverAt(p) {
  if (flying()) return; const inside = within(spot(p), 6 * engine.dpr / engine.frame.size * 1000), id = inside ? cellAt(p, 6 * engine.dpr).cell : null;
  canvas.classList.toggle('out', !inside && mem.begun); canvas.classList.toggle('point', !!id && !engine.choosing);
  if (id !== engine.hover) { engine.hover = id; engine.cursor = null; engine.touch(60); peek(id); }
}
let quietUntil = 0, wheelAt = -1e9, turning = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault(); sound.unlock(); const now = performance.now(); if (now - wheelAt > 160) turning = now; wheelAt = now;
  if (!mem.begun || engine.lock) return;
  if (engine.settled && now < quietUntil) return;   // a pause at each board
  const z = -e.deltaY * (e.deltaMode === 1 ? 24 : 1) * (e.ctrlKey ? .012 : .0032);
  if (engine.flight && !(turning > engine.flight.t0 && engine.grasp(Math.sign(z)))) return;      // a turn of the wheel begun since then takes the camera back; the last of an older one does not
  engine.scrub(z, ...at(e));
  wheeled = true;
}, { passive: false });
let wheeled = false;
const arrive0 = engine.hooks.arrive, settled0 = engine.hooks.settled;
engine.hooks.arrive = p => { if (wheeled) { quietUntil = performance.now() + 260; wheeled = false; } arrive0(p); greet(); };
engine.hooks.settled = (p, k) => { settled0(p, k); greet(); };

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'space', Enter: 'enter' };
const named = e => KEYS[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : e.key), down = new Set();      // down: the keys a finger is on right now, whatever the camera is doing
addEventListener('keydown', e => {
  down.add(named(e)); if ($('book').open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$('title').hidden) return;
  key(e, named(e));
});
addEventListener('keyup', e => { const k = named(e); down.delete(k); delete hands.keys[k]; });
function key(e, k) {
  const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
  if (onButton && (k === 'enter' || k === 'space')) {
    if (engine.choosing && engine.cursor && document.activeElement === $('fall')) { e.preventDefault(); fall(engine.cursor); }      // a cell has been chosen with the arrows: this goes in, it does not call it off
    return;
  }
  sound.unlock();
  const core = engine.cam.place.core, dir = ['left', 'right', 'up', 'down'].includes(k);
  if (dir || k === 'space') e.preventDefault();
  if (flying() && !['m', 'Escape', 'Shift', 'Tab'].includes(k)) { if (mem.begun && !e.repeat) { const to = engine.bound.core; engine.hurry(); if (!engine.lock) engine.later(to, () => key(e, k)); } return; }
  if (!engine.choosing && !core.over && core.game.press && core.game.keys?.includes(k)) { if (!e.repeat) { own(core); if (down.has(k)) hands.keys[k] = engine.now || 1; act({ type: 'key', key: k }); } return; }      // it feels the key for as long as it is down. One pressed in flight comes here late, and may have been let go long ago
  if (!engine.choosing && !core.over && (core.game.keys?.includes(k) || core.game.types && /^[a-z]$/.test(k))) { const a = { type: 'key', key: k, again: e.repeat, cursor: engine.cursor, hover: engine.hover }, into = e.repeat && engine.inward(a); into ? engine.dive(into) : act(a, e.repeat); return; }
  if (!engine.choosing && core.over && core.over !== 'won' && (k === 'enter' || k === 'space' || core.game.undo?.({ type: 'key', key: k }))) { engine.play({ type: 'key', key: k }); return; }
  if (e.repeat && !dir) return;
  if (dir && engine.settled) { engine.cursor = engine.slotToward(engine.cursor, k); engine.touch(60); peek(engine.cursor); return; }
  if (!mem.begun && k !== 'enter' && k !== 'space') return;
  if ((k === 'enter' || k === 'space') && engine.cursor) {
    if (engine.choosing || e.shiftKey) fall(engine.cursor);
    else act({ type: 'tap', ...mid(engine.cursor) });
    return;
  }
  if (k === 'Escape') engine.choosing ? engine.setChoosing(false) : $('climb').click();
  else if (k === 'e') $('fall').click(); else if (k === 'h') $('hint').click();
  else if (k === 'r') $('deal').click(); else if (k === 'm') $('sound').click(); else if (k === 'z') world.well?.cut(engine);
}

/** A button pressed while the camera moves is pressed again when it is there. */
const ready = f => () => { sound.unlock(); if (!flying()) return f(); const to = engine.bound.core; if (mem.begun) engine.hurry(); if (!engine.lock) engine.later(to, f); };
$('climb').onclick = () => { sound.unlock(); engine.lock ? mem.begun && engine.hurry() : engine.out(); };
$('fall').onclick = ready(() => { if (engine.cursor && armed === engine.cam.place.core.addr + '/' + engine.cursor) { armed = ''; return fall(engine.cursor); } engine.setChoosing(!engine.choosing); if (engine.choosing && document.activeElement !== $('fall')) { const core = engine.cam.place.core; engine.cursor ||= engine.wound(core) || engine.shut(core) || engine.slotToward(null, 'up'); peek(engine.cursor); } });
const hint = ready(() => {
  const core = engine.cam.place.core; if (core.over === 'won') return; if (engine.busy(core)) return engine.later(core, hint); const dry = !core.over && !engine.shut(core) && world.well && !world.well.hint(core); if (dry) return say('You have no hints left. A bundle of reeds would bring four more.'); const a = engine.askHint();
  if (a?.enter) into(a.slot); else if (!a && !core.over) say('No hint for this position. Try winning inside a cell.');
});
/** The way on is inside a cell: take the hand there, and leave the falling to them. */
function into(slot) { const core = engine.cam.place.core; engine.setChoosing(true); engine.cursor = slot; engine.touch(60); peek(slot); say(core.over ? `Win inside ${that(engine.cellOf(core, slot))}, and the board goes on.` : THROUGH + that(engine.cellOf(core, slot)) + '.', true); }
$('hint').onclick = hint;
$('deal').onclick = ready(() => engine.redeal());
$('sound').onclick = () => { sound.on = mem.sound = !sound.on; $('sound').setAttribute('aria-pressed', sound.on); if (!sound.on) sound.hush?.(); saveSoon(); };
$('sound').setAttribute('aria-pressed', sound.on);

/* ---------- passing it on ---------- */
const HOME = 'https://board-of-sand.pages.dev/';
/** The address of this board, for somebody else, who finds it as it was dealt. The shafts of the well are dug for you alone, so from in there it is the well; and of the board inside itself nobody is told. */
function toSend() {
  const p = engine.cam.place, home = top === self && location.protocol === 'https:' ? location.origin + location.pathname : HOME, title = 'The Board of Sand', name = (n, q = p, o = []) => { for (; n--; q = engine.up(q)) o.push(q.core.game.name); return o; };
  if (world.falls) return { url: home, title, text: 'Every cell of every board is another board.', what: 'the labyrinth' };
  if (world.law === 'day') { const at = world.well.tally(p.core), d = at.hub && at.done; return d ? { url: home + '#day', title, text: tellDay(d.id, d), what: 'this day', whole: true } : { url: home + '#day', title, text: 'Everybody gets the same shaft today, and one try.', what: 'today’s shaft' }; }
  if (world.well?.of(p.core)) return { url: `${home}#${spell('mixed', world.well.addr)}`, title, text: 'There is a well in the labyrinth, and it goes down a long way.', what: 'the well' };
  return { url: `${home}#${spell(world.law, p.core.addr)}`, title, text: world.law === 'mixed' ? name(3).map((x, i) => (i ? amid(x) : x)).join(' inside ') + ', and so on for ever.' : `Nothing but ${amid(name(1)[0])}, for ever.`, what: 'this board' };
}
$('share').onclick = async () => {
  sound.unlock(); const { what, whole, ...it } = toSend();
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share(it); } catch (e) { if (e.name === 'AbortError') return; }      // where that is not allowed, the link is copied
  try { await navigator.clipboard.writeText(whole ? `${it.text}\n${it.url}` : it.url); say(whole ? 'Copied. It gives nothing away.' : `The link to ${what} is copied.`); } catch { say('Copying is not allowed here. The link is in the address bar.'); }
};

/* ---------- atlas ---------- */
let map, leaf = 'thread';
const LEAVES = { thread: 'map', games: 'games' };
/** Two leaves: the thread you have paid out, and the games it is strung with. */
function turn(to, focus) {
  leaf = to; for (const k in LEAVES) { const on = k === to, b = $('leaf-' + k); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(LEAVES[k]).hidden = !on; }
  if (to === 'games') { map?.close(); fillBook(); $('games').scrollTop = 0; } else (map ||= new Thread($('map'), { engine: () => engine, go: follow })).open();
  if (focus) $('leaf-' + to).focus();
}
/** Along the thread to a board, as soon as the one you are on is done with its own affairs. */
function follow(addr) { $('book').close(); if (world.falls || addr === engine.cam.place.core.addr && engine.settled) return; (function go() { engine.lock ? setTimeout(go, 120) : engine.travel(addr); })(); }
/** Two fingers on the board climb and fall, so the page itself cannot be made larger there; in the book, where there is much to read, it can. */
const eye = document.querySelector('meta[name=viewport]'), fixed = eye.content || '', zoomable = on => { eye.content = on ? fixed.replace(', user-scalable=no', '') : fixed; };
$('atlas').onclick = () => { $('book').showModal(); zoomable(true); hush(true); turn(leaf); };
$('book-close').onclick = () => $('book').close();
$('book').addEventListener('close', () => { map?.close(); zoomable(false); hush(false); });
$('book').addEventListener('click', e => { if (e.target === $('book')) $('book').close(); });
for (const k in LEAVES) { $('leaf-' + k).onclick = () => { if (leaf !== k) turn(k, true); }; $('leaf-' + k).addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(leaf === 'thread' ? 'games' : 'thread', true); } }); }
/** Behind the book the board holds still, unless it is in the middle of something. */
let stirred = 0; addEventListener('resize', () => { stirred = performance.now() + 600; });
function hush(on) {
  if (!on) { delete engine.step; engine.touch(200); return; } const step = engine.step;
  engine.step = function (t) { if (!this.settled || this.lock || this.waits.length || t < stirred) step.call(this, t); else this.now = t; };
}
const wins = () => IDS.reduce((a, id) => a + (mem.wins[id] || 0), 0);
/** What you have won, and what fell to it. */
function gained() {
  const all = wins(), fell = mem.fell >= 0 ? mem.fell : all > 1 ? all : 0, own = all - fell, few = Math.max(own, own < 1 ? all : fell) <= 10, n = k => (few || k === 1 ? ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][k] : k), boards = k => `${n(k)} ${k === 1 ? 'board' : 'boards'}`;
  return !all ? '' : own < 1 ? ` ${boards(all)} have turned to gold.`.replace(/[a-z]/, c => c.toUpperCase()) : ` You have won ${boards(own)}` + (fell ? `, and ${n(fell)} more fell to ${own === 1 ? 'it' : 'them'}.` : '.');
}
function fillBook() {
  $('book-intro').textContent = `${IDS.length} games repeat without end. Winning inside a cell always does something to the board around it, shown here in gold.` + gained() + (mem.worlds.mirror || mem.deeds?.mirror ? '' : mem.aleph?.n ? ' One board is not in this book. It goes by in the light, and it can be caught.' : ' One board is not in this book. The way to it leads through a cell that holds its own board.');
  $('book-lamps')?.remove(); if (lamps.on) { const p = make('p', '', mem.lamps?.yes ? 'You leave a lamp on every board you win, for whoever comes after you. It says nothing about you. ' : 'Where somebody has won a board and left a lamp, it burns for everybody. '), b = make('button', '', mem.lamps?.yes ? 'Leave no more lamps' : 'Leave lamps, too'); p.id = 'book-lamps'; b.onclick = () => { decide(!mem.lamps?.yes); fillBook(); }; p.append(b); $('book-intro').after(p); }
  const tints = [M.lapis, M.carnelian, M.malachite, M.shell, M.amethyst, M.turquoise];
  const el = (tag, txt, cls) => { const x = document.createElement(tag); x.textContent = txt; if (cls) x.className = cls; return x; }, times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  const shelf = []; $('cards').replaceChildren(...(mem.worlds.mirror || mem.deeds?.mirror ? [itself(el, times)] : []), pit(el), month(el), ...IDS.map((id, i) => {
    const g = GAMES[id], li = document.createElement('li'), [c, small] = plate(id, tints[i % tints.length]), d = document.createElement('div'), t = document.createElement('div'), b = el('button', '', mem.wins[id] ? 'won' : ''), n = mem.wins[id] || 0;
    b.append(small, el('span', g.name)); b.onclick = () => { li.scrollIntoView({ behavior: engine.reduced ? 'auto' : 'smooth', block: 'center' }); find.focus({ preventScroll: true }); li.classList.remove('here'); void li.offsetWidth; li.classList.add('here'); }; shelf.push(b);
    t.append(el('h3', g.name), el('small', g.age + (n ? `. Won ${times(n)}.` : '')));
    const go = el('div', '', 'go'), find = el('button', 'Find one'), only = el('button', `Nothing but this`);
    find.onclick = () => { $('book').close(); findOne(id); };
    only.onclick = () => { $('book').close(); enter(id); };
    go.append(find, only);
    d.append(el('p', g.rule), el('p', g.boonRule, 'boon'), go);
    li.append(c, t, d); return li;
  })); $('shelf').replaceChildren(...shelf);
}
/** The pictures in the book, a large and a small one of every game. Each is painted once, one after the other, while you are already reading. */
const plates = new Map(), wet = []; let drying = 0;
function plate(id, tint) {
  let p = plates.get(id); if (!p) {
    plates.set(id, p = [216, 128].map(n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }));
    wet.push(() => { const s = new World({ seed: 'atlas' + id, law: id }).core('9').s; engine.vector(p[0].getContext('2d'), { addr: 'atlas' + id, game: GAMES[id], type: id, v: {}, ver: 1, s, kids: new Map(), over: null }, [.216, 0, 0, .216, 0, 0], tint, 1, false); p[1].getContext('2d').drawImage(p[0], 0, 0, 128, 128); });
  }
  if (wet.length) drying ||= requestAnimationFrame(dry); return p;
}
function dry() { const t = performance.now(); drying = 0; while (wet.length && performance.now() - t < 7) wet.shift()(); if (wet.length && $('book').open) drying = requestAnimationFrame(dry); }
/** The one place with a bottom, and how much of it has been brought home. */
function pit(el) {
  const li = document.createElement('li'), c = document.createElement('canvas'), d = document.createElement('div'), t = document.createElement('div'), go = el('div', '', 'go'), to = el('button', 'Go to the well'), w = (world.law === 'mixed' ? world : makeWorld('mixed')).well, core = w.hub;
  c.width = c.height = 216; engine.vector(c.getContext('2d'), { ...core, v: {}, kids: new Map() }, [.216, 0, 0, .216, 0, 0], M.slate, 1, false);
  to.onclick = () => { $('book').close(); if (engine.lock || !engine.settled) return; if (world.law !== 'mixed') enter('mixed', w.addr); else if (engine.cam.place.core.addr !== w.addr) engine.travel(w.addr); };
  t.append(el('h3', core.game.name), el('small', w.score || 'The one place with a bottom.')); go.append(to); d.append(el('p', core.game.rule), el('p', 'You go down with a few lamps, and every lost board puts one out. Win inside the cell that beat you, and the board and the lamp come back.', 'boon'), go); li.append(c, t, d); return li;
}
/** The days, and how many of this month have been brought home. */
function month(el) {
  const li = document.createElement('li'), c = document.createElement('canvas'), d = document.createElement('div'), t = document.createElement('div'), go = el('div', '', 'go'), to = el('button', 'Go to the days'), w = world.law === 'day' ? world : makeWorld('day'), core = w.core(String(w.land));
  c.width = c.height = 216; engine.vector(c.getContext('2d'), { ...core, v: {}, kids: new Map() }, [.216, 0, 0, .216, 0, 0], M.slate, 1, false);
  to.onclick = () => { $('book').close(); if (engine.lock || !engine.settled) return; if (world.law !== 'day') enter('day'); else if (engine.cam.place.core !== core) engine.travel(core.addr); };
  t.append(el('h3', 'The days'), el('small', w.well.score || w.name(core))); go.append(to); d.append(el('p', core.game.rule), el('p', 'What you bring up, or where the dark took you, can be told to others in a row of lamps. It gives nothing away.', 'boon'), go); li.append(c, t, d); return li;
}
/** The one board that is in no list until you have found it. Its picture has its picture in every lamp. */
function itself(el, times) {
  const li = document.createElement('li'), c = document.createElement('canvas'), d = document.createElement('div'), t = document.createElement('div'), go = el('div', '', 'go'), back = el('button', 'Go back in'), n = mem.deeds?.mirror || 0, w = new Mirror({ seed: 'atlas', saved: {} }), core = w.core('1'), g = c.getContext('2d');
  c.width = c.height = 216; engine.vector(g, { ...core, v: {}, kids: new Map() }, [.216, 0, 0, .216, 0, 0], M.lapis, 1, false);
  for (let i = 0; i < 3; i++) { const was = document.createElement('canvas'); was.width = was.height = 216; was.getContext('2d').drawImage(c, 0, 0); for (const k of core.game.slots(core.s, palette(M.lapis), {}, 0)) { const m = k.m || [k.s / 1000, 0, 0, k.s / 1000, k.x, k.y]; g.globalAlpha = core.s.on[+k.id.slice(1)] ? .62 : .9; g.drawImage(was, (m[4] + m[0] * 120) * .216, (m[5] + m[3] * 120) * .216, m[0] * 760 * .216, m[3] * 760 * .216); } g.globalAlpha = 1; }
  back.onclick = () => { $('book').close(); if (world.law !== 'mirror') enter('mirror'); };
  t.append(el('h3', core.game.name), el('small', 'Out of the light' + (n ? `. Won ${times(n)}.` : '.'))); go.append(back); d.append(el('p', core.game.rule), go); li.append(c, t, d); return li;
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
const sent = fromHash();
if (mem.begun) document.body.classList.remove('opening');
resize();
enter(sent ? sent.law : mem.begun ? mem.law : 'mixed', sent && sent.addr, sent?.rounds);
if (sent && !mem.begun && (sent.law === 'day' && world.law === 'day' || engine.cam.place.core.addr === sent.addr)) landed();      // a stranger with somebody's link: the name of the thing first, over the board they were sent to
document.fonts.load('700 40px Piazzolla', '0123456789').then(() => { engine.thumbs.clear(); engine.touch(400); });
document.fonts.ready.then(() => { engine.thumbs.clear(); engine.touch(400); });
addEventListener('pagehide', save);
canvas.addEventListener('webglcontextrestored', () => { save(); setHash(); location.reload(); });      // a phone may take the graphics away while you look elsewhere; the place is remembered, so begin again there
addEventListener('visibilitychange', () => { if (document.hidden) { save(); letGo(); } else engine.touch(200); });
window.claude?.hot?.snapshot?.(() => { save(); return { saved: 1 }; });
window.sand = { engine, get world() { return world; }, enter, mem };
/* Kept on the device from the first visit on, so that it opens without a network (sw.js). Not where it is somebody else's page around ours, and not on a workbench unless asked for. */
if ('serviceWorker' in navigator && top === self && (/[?&]offline\b/.test(location.search) || !/^(localhost|127\.|\[::1)/.test(location.hostname))) lit.then(() => engine.wait(2500)).then(() => navigator.serviceWorker.register('sw.js')).catch(() => {});
if (matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});      // on somebody's home screen: what is won in here should not be cleared away with yesterday's pages
