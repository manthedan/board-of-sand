// A careless hand at Billiards: it sees which ball could go down, and pushes the white one well beside that line.
const bell = r => Math.sqrt(-2 * Math.log(1 - r.f())) * Math.cos(6.2832 * r.f());
export const mark = s => [s.left, s.in.length];
export function careless(G, s, press, r) { const a = G.auto(s, r); a.a += bell(r) * .22; a.f = Math.min(1, Math.max(.1, a.f * (1 + bell(r) * .3))); press(a, 0); return true; }
