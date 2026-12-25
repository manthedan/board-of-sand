// The palace at night, played by somebody who does not look: they run a little way down some hall, whatever is in it.
export const mark = s => [s.m.i, s.lives, s.b.length, s.lit.filter(x => x).length, s.t / 150 | 0];
export function careless(G, s, press, r) { press({ type: 'key', key: r.pick(['left', 'right', 'up', 'down']) }, 120 + r.int(420)); return true; }
