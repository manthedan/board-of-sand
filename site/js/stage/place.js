// Small helpers for games that place their own cells in the round (slot3).
/** A cell's flat matrix (y down) as a matrix in space: on height z, kz times as tall as it should be, turned by `lean` about its x axis. */
export function place(THREE, m, z = 0, kz = 1, lean = 0) {
  const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), x = (m[0] * 500 + m[2] * 500 + m[4]) / 1000 - .5, y = .5 - (m[1] * 500 + m[3] * 500 + m[5]) / 1000, X = new THREE.Matrix4().set(m[0], -m[2], 0, x, -m[1], m[3], 0, y, 0, 0, s * kz, z, 0, 0, 0, 1);
  return lean ? X.multiply(new THREE.Matrix4().makeRotationX(lean)) : X;
}
/** How far your hand has lifted this cell, in its own size. */
export const raised = (v, id) => v.lift3?.get(id)?.x || 0;
/** From 0 to 1 with a small bounce at the end, as a stone comes to rest. */
export const settle = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < .62 ? (t / .62) ** 2 : 1 - .16 * Math.sin(Math.PI * (t - .62) / .38));
/** Pieces the sculptor cuts only when they are asked for: cut holds the ones not made yet, by name. picture(d, n): the pieces of picture d of the fifteen puzzle, n by n. drum, rod: hanoi. */
export const workshop = { cut: new Map() };
/** The name of a model, made now if it was not. */
export const made = name => { const f = workshop.cut.get(name); if (f) { workshop.cut.delete(name); f(); } return name; };
