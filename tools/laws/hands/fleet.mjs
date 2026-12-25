// The fleet needs no hand of its own: a careless stone is a tap on any cell. What stands here is its promise that they play fair.
//   node tools/laws/hands/fleet.mjs      Moves your boats about behind their back, wherever they have not looked yet, and looks whether their next stone falls anywhere else. It must not.
import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const G = (await import('../../../site/js/games/fleet.js')), { Rng } = await import('../../../site/js/lib.js'), { cellsOf, anchor } = G.inside, F = G.default, J = JSON.stringify; let looked = 0, off = 0, moved = 0;
  const ctx = seed => ({ rng: new Rng(seed), v: {}, now: 0, say() {}, sound() {} });
  for (let i = 0; i < 400; i++) {
    const r = new Rng(i), s = F.init(r, { hard: (i % 5) / 4 }); for (let k = 0; k < 90 && !F.status(s); k++) {
      if (!s.shot && s.t === 2) {      // it is their throw: your boats that nobody has struck go somewhere else
        const free = s.own.filter(b => cellsOf(b, s.w).every(c => s.got[c] === '.')), stay = s.own.filter(b => !free.includes(b)), taken = stay.flatMap(b => cellsOf(b, s.w)), beside = c => taken.some(q => Math.abs(q % s.w - c % s.w) < 2 && Math.abs((q / s.w | 0) - (c / s.w | 0)) < 2);
        const away = free.length && anchor(r, s.w, s.h, free.map(b => b[1]), c => s.got[c] === '.' && !beside(c)); if (away) {
          const t = JSON.parse(J(s)); t.own = s.own.map(b => (free.includes(b) ? away[free.indexOf(b)] : b)); if (J(t.own) !== J(s.own)) moved++; const a = JSON.parse(J(s)); F.step(a, ctx(i * 1000 + k)); F.step(t, ctx(i * 1000 + k)); looked++; if (J(a.shot) !== J(t.shot)) off++;
        }
      }
      if (F.pending(s)) F.step(s, ctx(k * 7 + i)); else F.act(s, F.auto(s, r), ctx(k));
    }
  }
  console.log(`${looked} of their stones looked at, your hidden boats were somewhere else ${moved} times: ${off} stones fell elsewhere because of it`); process.exit(off || !moved ? 1 : 0);
}
