// A move is a throw. Letting go is not the end of it: somebody careless waits until everything lies still, and then pulls again.
export const mark = s => [s.n, s.b.length, s.b.reduce((n, e) => n + (e[1] === 'i'), 0)];
/** Somebody careless looks at an idol, or at the wall in front of it, and pulls too far, not far enough, too high or too low. */
export function careless(G, s, press, r) {
  const l = s.b.filter(e => e[1] === 'i'), e = r.chance(.65) ? r.pick(l) : r.pick(s.b), off = n => (r.f() + r.f() - 1) * n; if (!e) return false; const x = 610, y = 380, a = Math.atan2(620 - e[3] + 90 + off(170), e[2] - 210) + off(.12), q = 150 + r.f() * 130;
  press({ type: 'drag', phase: 'start', x, y, x0: x, y0: y, slot: null }, 0); press({ type: 'drag', phase: 'move', x: x - q * Math.cos(a) * .6, y: y + q * Math.sin(a) * .6, x0: x, y0: y, slot: null }, 0); const did = press({ type: 'drag', phase: 'end', x: x - q * Math.cos(a), y: y + q * Math.sin(a), x0: x, y0: y, slot: null }, 0);
  for (let k = 0; k < 12 && !G.status(s) && (s.d || s.o || s.b.some(e => e.length > 5)); k++) press(null, 600); return !!did;
}
