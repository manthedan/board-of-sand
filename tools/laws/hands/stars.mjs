// A careless helm: sails to some place or other for a while, slinging, with no eye for what drifts there.
export const mark = s => [s.rocks.length, s.boats, s.id, s.c];
export const careless = (G, s, press, r) => { press({ type: 'press', x: 60 + r.f() * 880, y: 60 + r.f() * 880, slot: null }, 500 + r.int(1200)); return true; };
