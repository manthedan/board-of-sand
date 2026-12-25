/** A hop has been made when it stands somewhere else, or has fallen, or a tablet lies in its niche. */
export const mark = s => [s.m.r, s.m.i, s.m.j, s.m.i < 0 ? s.m.x : 0, s.lives, s.n];
/** Somebody who does not look: mostly straight on, sometimes to the side or back, and now and then after standing about for a while. */
export function careless(G, s, press, r) {
  if (r.chance(.3)) press(null, 150 + r.int(500)); if (G.status(s)) return true;
  press({ type: 'key', key: r.chance(.62) ? 'up' : r.pick(['left', 'right', 'down']) }, 180); return true;
}
