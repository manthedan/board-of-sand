// Lose a board on purpose and come back: used by tools/door.mjs and for pictures.
/** Runs in the page: plays badly on a copy until the board in view is lost, stops one move short, and makes that last move for real. pick 'draw': a drawn one. */
export const loseHere = async ({ seed = 1, pick = '' } = {}) => {
  const e = sand.engine, core = e.cam.place.core, G = core.game, J = x => JSON.parse(JSON.stringify(x)), R = Object.getPrototypeOf(e.world.rng(core)).constructor;
  const lib = await import(new URL('js/lib.js', location.href).href), pal = lib.palette(core.v.tint || lib.M.lapis); let T = 0; const quiet = (r, v) => ({ rng: r, v, now: T += 200, level: core.level, sound() {}, say() {} }), start = J(core.s); let found = null;
  for (let g = seed; g < seed + 900 && !found; g++) {
    const r = new R('lose' + g), s = g < seed + 60 ? J(start) : G.init(r, { hard: r.f() }), v = {};      // some boards are dealt too kindly to be lost
    let before = null, act = null;
    for (let k = 0; k < 1500 && !G.status(s); k++) {
      const sl = G.slots(s, pal, v, 0), c = r.pick(sl);
      const a = r.chance([.12, .45, .03][g % 3]) ? G.auto(s, r) : r.chance(.3) ? { type: 'swipe', dir: r.pick(['left', 'right', 'up', 'down']), x: 500, y: 500, slot: c.id } : { type: 'tap', slot: c.id, x: c.x ?? 500, y: c.y ?? 500 }; const b = J(s); let did = a && G.act(s, a, quiet(r, v)); if (G.tick && !G.status(s)) did = G.tick(s, 60, quiet(r, v)) || did; if (!did) continue; before = b; act = a; for (let i = 0; i < 400 && G.pending && G.pending(s); i++) G.step(s, quiet(r, v));
    }
    const st = G.status(s); if (st === 'lost' || st === 'draw') if (!pick || (pick === 'draw') === (st === 'draw')) found = { before, act, after: s, st };
  }
  if (!found) return null; core.s = found.before; core.over = null; e.changed(core); await new Promise(ok => setTimeout(ok, 700));
  // the other side answers by chance, so the last answer is not left to chance: it is put on the board as it was found
  core.s = found.after; core.n++; core.v.D = G.tween || 190; e.changed(core); return { st: core.over, wound: e.wound(core) };
};
/** Runs in the page: finds a game won by the board's own auto, puts it one move before the end and makes that move by hand, so that the win and all that follows are the real thing. */
export const winHere = async ({ seed = 1 } = {}) => {
  let T = 0; const e = sand.engine, core = e.cam.place.core, G = core.game, J = x => JSON.parse(JSON.stringify(x)), R = Object.getPrototypeOf(e.world.rng(core)).constructor, quiet = (r, v) => ({ rng: r, v, now: T += 200, level: core.level, sound() {}, say() {} });
  for (let g = seed; g < seed + 400; g++) {
    const r = new R('win' + g), s = J(core.s), v = {}; let before = null, act = null;
    for (let k = 0; k < 900 && !G.status(s); k++) { const a = G.auto(s, r), b = J(s); if (!a || !G.act(s, a, quiet(r, v))) continue; before = b; act = a; if (G.status(s) === 'won') break; before = null; for (let i = 0; i < 400 && G.pending && G.pending(s) && !G.status(s); i++) { before = J(s); act = null; G.step(s, quiet(r, v)); } if (G.status(s) !== 'won') before = null; }
    if (G.status(s) !== 'won' || !before) continue;
    core.s = before; e.changed(core); await new Promise(ok => setTimeout(ok, 500));
    if (act) { for (let i = 0; i < 30 && !core.over && !e.play(act); i++) await new Promise(ok => setTimeout(ok, 50)); } return { g, act };
  }
  return null;
};
