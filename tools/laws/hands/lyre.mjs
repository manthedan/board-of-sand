// How a careless person plays the lyre: they have heard the tune and touch the wrong string.
export const mark = s => [s.at, s.i, s.l];
export const careless = (G, s, press, r) => press({ type: 'tap', slot: 's' + r.int(s.n), sure: 1 }, 0);
