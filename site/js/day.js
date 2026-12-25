// The days. A labyrinth of its own beside the great one: a calendar, and under each day a shaft of the same kind as those in the well (descent.js),
// but one that is the same for everybody, whoever they are and whatever they have won. You go down once. What you bring up, or where the dark took
// you, is kept in the calendar, and can be told to others in a row of lamps without giving anything away.
//
// Nothing is asked of any server: a day is worked out from its date.
import { World } from './world.js';
import { Well, GIFTS, NUM, floorsOf } from './descent.js';
import { GAMES, WEIGHTS, LATER_WEIGHTS } from './games/index.js';
import MONTH, { START, clock, monthOf, idOf, dateOf, weekday, called, monthName, isDay, stateOf, gameOfDay, idsOf } from './games/month.js';

/** Monday is the shallowest, Sunday the deepest. want: how hard, as if so many tablets were home in the well. */
const WEEK = [{ floors: 3, want: 0 }, { floors: 3, want: 3 }, { floors: 4, want: 5 }, { floors: 4, want: 8 }, { floors: 5, want: 10 }, { floors: 5, want: 13 }, { floors: 6, want: 15 }];
const LAMPS = 3, HINTS = 3, monthly = id => monthOf(dateOf(id));
/** How long until the next day, in words. */
export function untilTomorrow(now = clock.now()) {
  const m = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000), h = Math.round(m / 60); return m < 2 ? 'in a minute' : m < 60 ? `in ${NUM[m] || m} minutes` : h === 1 ? 'in an hour' : `in ${NUM[h] || h} hours`;
}
/** A day as you would tell it to somebody else: a lamp for every floor, and nothing about what lay there. */
export function told(id, d, home = '') {
  const row = Array.from({ length: d.floors }, (_, i) => (d.fell[i + 1] ? '💨' : d.rose[i + 1] ? '🪔' : '⬛')).join('');
  return `The Board of Sand, ${called(id)}\n${row}\n${d.home ? `Up from ${floorsOf(d.floors)} down with ${d.lamps ? `${NUM[d.lamps]} ${d.lamps === 1 ? 'lamp' : 'lamps'}` : 'no lamp left'}` : `The dark came on floor ${d.to} of ${d.floors}`}${home && '\n' + home}`;
}

class Shafts extends Well {
  constructor(world) { super(world); this.plans = {}; }
  get addr() { return (this.at ||= String(this.world.land)); }
  has() { return true; }
  where(addr) { const i = addr.indexOf('-'); if (i < 0) return { hub: true }; const all = addr.slice(i + 1).split('-'); return { shaft: all[0], d: all.length, top: addr.slice(0, i + 1) + all[0] }; }
  hubOf(shaft) { return this.world.core(String(monthly(shaft))); }
  get home() { return Object.values(this.hub.s.days).filter(d => d.home).length; }
  named(shaft) { return gameOfDay(shaft, this.world.seed); }
  called(shaft) { return super.called(shaft).replace(/^The /, 'the '); }
  games(shaft) { return [idsOf(monthly(shaft)), [...WEIGHTS, ...LATER_WEIGHTS]]; }
  found() { return true; }
  plan(shaft) { const { floors, want } = WEEK[weekday(shaft)]; return { day: shaft, floors, T: want, cap: LAMPS, out: 0, dead: [], hints: HINTS, knife: 0, gifts: [], got: {}, offers: {}, rose: {}, fell: {}, tablet: false, over: false, best: 0, won: 0, paid: '' }; }
  run(shaft) { return this.book(shaft).runs[shaft] || (this.plans[shaft] ||= this.plan(shaft)); }
  begin(shaft) { const s = this.book(shaft); if (!s.runs[shaft]) { s.runs[shaft] = { ...this.plan(shaft), late: shaft !== idOf(clock.now()) }; this.note(s.runs[shaft]); } return s.runs[shaft]; }
  fresh() { for (const c of this.world.cores.values()) if (!c.addr.includes('-')) c.kids.clear(); }
  full() { return false; }
  /** The calendar has just been read from memory. */
  mend(hub, only) { super.mend(hub, only); }
  /** Another window has written its own story of the days. What either has finished is finished. */
  meet(old, addr = this.at) {
    const h = this.world.core(addr), s = h.s, o = old.s; if (!h.touched || !o?.days || old.t <= (h.met || 0)) return; if (old.t >= h.t) h.t = old.t + 1; h.met = h.t; let news = false;
    for (const k in o.days) if (!s.days[k]) { s.days[k] = o.days[k]; news = true; if (s.runs[k]) { delete s.runs[k]; this.ended.add(k); } }
    for (const k in o.runs) if (!s.days[k] && (o.runs[k].t || 0) > (s.runs[k]?.t || 0)) { s.runs[k] = o.runs[k]; this.told.add(k); news = true; }
    if (news) { this.memo.clear(); h.ver++; this.world.stamp(h); }
  }
  deal(core) { if (!core.addr.includes('-')) { core.ver = ++this.vers; core.s = MONTH.init(+core.addr); } else super.deal(core); }

  /* ---------- a day is over ---------- */
  /** What is remembered of it. */
  result(shaft, home) { const r = this.run(shaft); return { home, game: this.named(shaft), floors: r.floors, lamps: home ? this.lit(r) : 0, to: home ? r.floors : r.to || r.best + 1, rose: { ...r.rose }, fell: { ...r.fell }, late: !!r.late, at: this.world.now?.() || Date.now() }; }
  end(shaft, home = false) {
    const s = this.book(shaft), w = this.world, top = this.topOf(shaft), hub = this.hubOf(shaft); s.days[shaft] ||= this.result(shaft, home); delete s.runs[shaft]; s.done = shaft; this.memo.clear();
    for (const a in w.saved) if (a === top || a.startsWith(top + '-')) delete w.saved[a]; this.forget(top, true); w.cores.delete(top); hub.kids.clear(); this.note(null, hub); (this.over ||= []).push([shaft, s.days[shaft]]);
  }
  deliver(shaft) {
    const name = this.called(shaft); this.end(shaft, true); const d = this.book(shaft).days[shaft], n = this.home, m = monthName(monthly(shaft));
    return `The tablet of ${name} is up${d.lamps ? `, and ${NUM[d.lamps]} ${d.lamps === 1 ? 'lamp' : 'lamps'} with it` : ', out of the dark'}. ${n === 1 ? `Your first of ${m}.` : `That makes ${NUM[n] || n} in ${m}.`}`;
  }
  after(shaft, best) { return `${best ? `You had won ${best === 1 ? 'the first floor' : `${NUM[best]} floors`} of ${called(shaft)}. ` : ''}${shaft === idOf(clock.now()) ? `The next shaft opens ${untilTomorrow()}.` : 'That day is over.'}`; }

  /* ---------- hands ---------- */
  state(core, slot) { return stateOf(core.s, slot); }
  open(core, slot) { return !(this.of(core)?.hub) || this.state(core, slot) === 'open'; }
  closed(core, slot) {
    if (slot === 'last') return 'Before this month there were no days.'; const d = core.s.days[slot]; if (!d) return this.shut(slot);
    core.s.done = slot; this.turned = core; return `${called(slot)}: ${this.sum(d)}`;      // its lamps are shown beside the board
  }
  shut(slot) { return `That day has not come.${slot === idOf(new Date(+clock.now() + 864e5)) ? ` It opens ${untilTomorrow()}.` : ''}`; }
  sum(d) { return d.home ? `you came up from ${floorsOf(d.floors)} down${d.lamps ? ` with ${NUM[d.lamps]} ${d.lamps === 1 ? 'lamp' : 'lamps'}` : ', out of the dark'}.` : `the dark came on floor ${d.to} of ${d.floors}.`; }
  mayDeal(e, core) { if (this.of(core).hub) { e.hooks.say?.('What a day holds is the same for everybody. It cannot be dealt again.'); return false; } return super.mayDeal(e, core); }

  /* ---------- words ---------- */
  tally(core) { return this.of(core).hub ? { hub: true, days: true, done: this.finished(core) } : { ...super.tally(core), day: called(this.of(core).shaft) }; }
  /** The day that can be told to others from here: the one you asked about last, or today. */
  finished(core) { const s = core.s, id = s.days[s.done] ? s.done : s.days[idOf(clock.now())] ? idOf(clock.now()) : null; return id && { id, ...s.days[id] }; }
  get score() { const n = this.home; return n ? `${NUM[n] ? NUM[n][0].toUpperCase() + NUM[n].slice(1) : n} ${n === 1 ? 'day' : 'days'} of ${monthName(+this.addr)} ${n === 1 ? 'is' : 'are'} home.` : ''; }
  stake(e, p) {
    const core = p.core; if (!this.of(core).hub) return super.stake(e, p); const s = core.s, id = idOf(clock.now()); if (+core.addr !== monthOf(clock.now())) return this.score || 'Every open day can still be gone down into.';
    const d = s.days[id], r = s.runs[id], plan = this.run(id); return d ? `Today ${this.sum(d)} The next shaft opens ${untilTomorrow()}.` : r ? r.tablet ? 'You have today’s tablet, and it is on its way up.' : `You are on your way through today’s shaft. ${this.lit(r) ? `${NUM[this.lit(r)][0].toUpperCase()}${NUM[this.lit(r)].slice(1)} ${this.lit(r) === 1 ? 'lamp burns' : 'lamps burn'}.` : 'No lamp burns.'}` : `Today: the shaft of ${this.called(id)}, ${floorsOf(plan.floors)} deep. One try.`;
  }
  inside(core, slot) {
    if (!this.of(core).hub) return super.inside(core, slot); if (slot === 'last') return { what: monthName(+core.addr - 1), tells: this.open(core, slot) ? 'The month before lies inside this one.' : 'Before this month there were no days.' };
    const s = core.s, d = s.days[slot], r = s.runs[slot], is = this.state(core, slot), now = slot === idOf(clock.now()), what = now ? `Today, ${called(slot)}` : called(slot);
    return { what, tells: d ? `The shaft of ${GAMES[d.game]?.name.replace(/^The /, 'the ') || 'a game'}: ${this.sum(d)}` : is === 'ahead' ? this.shut(slot) : r ? `You have begun it. ${this.lit(r) ? `${NUM[this.lit(r)][0].toUpperCase()}${NUM[this.lit(r)].slice(1)} ${this.lit(r) === 1 ? 'lamp burns' : 'lamps burn'}.` : 'No lamp burns.'}` : `The shaft of ${this.called(slot)}, ${floorsOf(this.run(slot).floors)} deep. ${now ? 'One try.' : 'You missed it, but it is still open.'}` };
  }
}

export class Day extends World {
  constructor({ seed, saved = {} }) { super({ seed, law: 'day', saved }); this.land = monthOf(clock.now()); this.well = new Shafts(this); this.today = idOf(clock.now()); }
  twin(saved) { return new Day({ seed: this.seed, saved }); }
  game(type) { return type === 'month' ? MONTH : GAMES[type]; }
  typeOf(addr) { return addr.includes('-') ? this.well.type(addr) : 'month'; }
  /** What a board is called here: a month has the name of the month. */
  name(core) { return core.type === 'month' ? `${monthName(+core.addr)} ${2026 + Math.floor(+core.addr / 12)}` : core.game.name; }
  /** Is there anything around this board to speak of? Months to come are not. */
  outer(core) { return core.type === 'month' && +core.addr > monthOf(clock.now()); }
  isNear() { return false; }
  isSealed() { return false; }
  loopAt() { return 0; }
  debt() { const c = super.debt(); return c; }
  /** Every month holds the one before it. */
  home() { return 'last'; }
  parent(core) { const i = core.addr.lastIndexOf('-'); return i < 0 ? { core: this.core(String(+core.addr + 1)), slot: 'last' } : super.parent(core); }
  exists(addr) { const [n, day] = addr.split('-'); return +n >= START && +n <= monthOf(clock.now()) && (!day || isDay(day) && monthly(day) === +n) && super.exists(addr); }
  /** Where to begin: in the shaft you were in, or on this month. */
  follow(e) {
    const c = e.cam.place?.core, still = e.settled && !e.lock; if (still && c && !c.addr.includes('-')) { if (+c.addr > monthOf(clock.now())) return void e.hooks.leave?.(); this.well.at = c.addr; }
    if (this.well.turned) { const k = this.well.turned; this.well.turned = null; e.hooks.change?.(k); } if (this.well.over) { for (const [id, d] of this.well.over) e.hooks.day?.(id, d); this.well.over = null; }
    const id = idOf(clock.now()); if (still && id !== this.today) { this.today = id; this.land = monthOf(clock.now()); for (const k of this.cores.values()) if (k.type === 'month') k.ver++; e.touch(400); e.hooks.change?.(c); }      // it has struck midnight
    super.follow(e);
  }
}
export { clock, monthOf, idOf, isDay, called, gameOfDay };
