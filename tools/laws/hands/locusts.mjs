// A careless slinger: runs to some place or other, lets one bullet go there, and looks at the swarm for a while.
export const mark = s => [s.c, s.w.length - s.w.filter(w => w).length, s.ears.filter(e => e === 1).length];
export const careless = (G, s, press, r) => { press({ type: 'press', x: 60 + r.f() * 880, y: 900, slot: null }, 500 + r.int(1100)); return true; };
