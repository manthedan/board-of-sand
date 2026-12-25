// A move is over when a gate has been struck, here or there, not after every return.
export const mark = s => s.g;
/** Somebody careless is not quite where the ball comes down, and the longer it goes on the less. */
export function careless(G, s, press, r, v) {
  const was = JSON.stringify(s.g); for (let k = 0; k < 60 && !G.status(s) && JSON.stringify(s.g) === was; k++) { const a = G.auto(s, r); press({ ...a, off: (r.f() + r.f() - 1) * 210 }, 0); } return true;
}
