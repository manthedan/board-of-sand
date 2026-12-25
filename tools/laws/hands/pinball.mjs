// A careless player of Pinball: sends the ball in with any strength, and strikes when the ball is about there, a little too soon or too late, sometimes with the wrong paw.
import { plan, near, IDS } from '../../../site/js/games/pinball.js';
const bell = r => (r.f() + r.f() + r.f() + r.f() - 2) * 1.7;
export const mark = s => [s.on.join(''), s.n, s.sv, s.m > 1, s.age < 60];
export function careless(G, s, press, r, v) {
  if (s.m < 2) return press({ type: 'press', step: 1, p: r.f() }, 30);
  const [side, after, hold] = plan(s); return press({ type: 'press', step: 1, side: r.chance(.12) ? 1 - side : side, after: Math.max(0, Math.round(after + bell(r) * 90)), hold }, 30);
}
