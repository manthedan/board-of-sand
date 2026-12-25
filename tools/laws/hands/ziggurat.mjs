// The clock runs whatever one does, so a move is what lasts: a new safe place, a lamp less, a brick struck, an amulet.
export const mark = s => [s.s, s.l, s.w, s.q, s.won];
/** Somebody careless means what auto means, and goes too soon or too late, leaps too early or too far, or lets go at once. */
export function careless(G, s, press, r) {
  for (let k = 0; k < 6; k++) { const a = G.auto(s, r); if (!a) return false; const was = JSON.stringify(mark(s)), [w, X, xj, hold] = a.p, off = n => (r.f() - .5) * 2 * n;
    press({ ...a, p: [Math.max(0, Math.round(w + off(40))), X, xj === null ? (r.chance(.3) ? s.x + (X - s.x) * r.f() : null) : xj + off(55), Math.max(3, Math.round(hold + off(26)))] }, 0); if (G.status(s) || JSON.stringify(mark(s)) !== was) return true; }
  return true;
}
