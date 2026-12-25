// The swing goes on whatever one does: a move is a storey that stands or falls, or one that is mended.
export const mark = s => [s.t, s.m, s.l, s.won];
/** Somebody careless lets go too soon or too late, by up to the width of a storey. */
export const careless = (G, s, press, r) => press({ type: 'key', key: 'space', step: 1, x: (r.f() - .5) * 2.3 * s.w }, 0);
