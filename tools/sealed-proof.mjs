// node tools/sealed-proof.mjs [how many boards per game, 60]
// The boards that cannot be finished from their own floor, proven a second time with nothing borrowed from the games: only the state goes in.
//   lights   every set of presses there is (2^16 or 2^25)          fifteen  parity, and on 3x3 the full set of positions that lead home
//   sokoban  every place the boxes and the porter can reach        pegs     every position that jumps can reach
//   mines    every layout that agrees with the numbers, step by step; and the last two cells, whichever is touched, are always lost
// `shut` in the middle of play is held against the same searches: what it calls lost must be lost, and the cell it names must open the board.
import { performance } from 'node:perf_hooks';
const { Rng } = await import('../site/js/lib.js'), N = +process.argv[2] || 60, G = {}; for (const id of ['lights', 'fifteen', 'sokoban', 'pegs', 'mines']) G[id] = (await import(`../site/js/games/${id}.js`)).default;
const copy = s => JSON.parse(JSON.stringify(s)), ctx = k => ({ rng: new Rng(k), v: {}, now: 0, level: 1, sound() {}, say() {} }), pal = { tint: '#24499f', cell: '#24499f', cell2: '#17324d', bg: '#111111', sunk: '#111111', accent: '#dda53a', me: '#ece4d3', foe: '#bb3b25', ink: '#ece4d3', soft: '#888888' };
let bad = 0; const fail = (...a) => { bad++; console.log('WRONG', ...a); };
const worst = {}, shut = (id, s) => { const t = performance.now(), k = G[id].shut(s); worst[id] = Math.max(worst[id] || 0, performance.now() - t); return k; };
const settle = (id, s) => { for (let i = 0; i < 200 && G[id].pending?.(s) > 0; i++) G[id].step(s, ctx(i)); };
const wander = (id, s, seed, moves) => { const r = new Rng(seed); for (let k = 0; k < moves && !G[id].status(s); k++) { const l = G[id].slots(s, pal, {}, 0).filter(e => e.id !== 'you' && e.id !== 'mode'); G[id].act(s, r.chance(.6) ? { type: 'swipe', slot: r.pick(l).id, dir: r.pick(['up', 'down', 'left', 'right']) } : { type: 'tap', slot: r.pick(l).id, x: 500, y: 500 }, ctx(k)); settle(id, s); } };

/* ---------- lights ---------- */
function lamps(s) {                                                   // can every lamp be lit? Walk through all sets of presses, one press apart
  const n = s.n, m = [...Array(n * n)].map((_, i) => { let b = 1 << i; const r = i / n | 0, c = i % n; if (r) b |= 1 << i - n; if (r < n - 1) b |= 1 << i + n; if (c) b |= 1 << i - 1; if (c < n - 1) b |= 1 << i + 1; return b; });
  const all = 2 ** (n * n) - 1; let on = s.on.reduce((a, v, i) => a | v << i, 0); if (on === all) return true;
  for (let k = 1, e = 2 ** (n * n); k < e; k++) { on ^= m[31 - Math.clz32(k & -k)]; if (on === all) return true; }
  return false;
}
{ let four = 0, five = 0, played = 0; for (let i = 0; i < N; i++) { const { s, key } = G.lights.sealed(new Rng(i), { hard: i % 10 / 9 }); if (s.n === 5 && five > 11) continue; s.n === 4 ? four++ : five++; if (lamps(s)) fail('lights', i, 'can be lit');
    const t = copy(s); G.lights.boon(t, key, ctx(i)); if (!lamps(t)) fail('lights', i, 'key does not open'); if (s.n === 4) { wander('lights', s, i, 60); played++; const k = shut('lights', s); if (!k || lamps(s)) fail('lights', i, 'in play'); } }
  for (let i = 0; i < N; i++) { const s = G.lights.init(new Rng(i), { hard: i % 5 / 10 }); wander('lights', s, i, 20); if (s.n === 4 && !G.lights.status(s) && !!shut('lights', s) === lamps(s)) fail('lights init', i); }
  console.log(`lights   ${four} boards of 4x4 and ${five} of 5x5: no set of presses lights them all; the key does; ${played} again after 60 random taps`); }

/* ---------- fifteen ---------- */
{ const home = [1, 2, 3, 4, 5, 6, 7, 8, 0], seen = new Set([home.join('')]), q = [home];
  for (let h = 0; h < q.length; h++) { const p = q[h], z = p.indexOf(0), r = z / 3 | 0, c = z % 3; for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) if (y >= 0 && y < 3 && x >= 0 && x < 3) { const o = p.slice(); o[z] = o[y * 3 + x]; o[y * 3 + x] = 0; const id = o.join(''); if (!seen.has(id)) { seen.add(id); q.push(o); } } }
  const even = ({ p, n }) => { let k = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[i] && p[j] > p[i]) k++; const row = n - (p.indexOf(0) / n | 0); return n % 2 ? k % 2 === 0 : (k + row) % 2 === 1; };
  const can = s => s.n === 3 ? seen.has(s.p.join('')) : even(s); let three = 0, four = 0;
  for (let i = 0; i < 5000; i++) { const r = new Rng(i), p = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]); if (seen.has(p.join('')) !== even({ p, n: 3 })) fail('parity rule'); }
  for (let i = 0; i < N * 5; i++) { const { s, key } = G.fifteen.sealed(new Rng(i), { hard: i % 10 / 9 }); s.n === 3 ? three++ : four++; if (can(s)) fail('fifteen', i); const t = copy(s); G.fifteen.boon(t, key, ctx(i)); if (!can(t)) fail('fifteen', i, 'key'); wander('fifteen', s, i, 40); if (!shut('fifteen', s) || can(s)) fail('fifteen', i, 'in play');
    const o = G.fifteen.init(new Rng(i), { hard: i % 10 / 9 }); wander('fifteen', o, i, 40); if (shut('fifteen', o) || !can(o)) fail('fifteen init', i); }
  console.log(`fifteen  ${three} boards of 3x3 are not among the ${seen.size} that lead home, ${four} of 4x4 have the wrong parity (the rule itself agrees with the full set)`); }

/* ---------- sokoban ---------- */
function chests(s, most = 4e6) {                                      // every state, no cleverness: porter and boxes, one step at a time
  const { n, g } = s, D = [-n, n, -1, 1], id = (b, me) => [...b].sort((x, y) => x - y).join() + '|' + me, seen = new Set([id(s.b, s.me)]), q = [[s.b, s.me]];
  for (let h = 0; h < q.length; h++) { const [b, me] = q[h]; if (b.every(x => g[x] === '.')) return true; if (seen.size > most) return null;
    for (const d of D) { const t = me + d; if (g[t] === '#') continue; let c = b; const k = b.indexOf(t); if (k >= 0) { const u = t + d; if (g[u] === '#' || b.includes(u)) continue; c = b.slice(); c[k] = u; } const i = id(c, t); if (!seen.has(i)) { seen.add(i); q.push([c, t]); } } }
  return false;
}
{ let n = 0, dead = 0, open = 0, missed = 0, shy = 0, stuck = 0; for (let i = 0; i < N; i++) { const { s, key } = G.sokoban.sealed(new Rng(i), { hard: i % 10 / 9 }); n++; if (chests(s) !== false) fail('sokoban', i); const t = copy(s); G.sokoban.boon(t, key, ctx(i)); if (chests(t) !== true) fail('sokoban', i, 'key');
    wander('sokoban', s, i, 60); if (!G.sokoban.status(s)) { const k = shut('sokoban', s); if (!k) fail('sokoban', i, 'in play'); else { G.sokoban.boon(s, k, ctx(i)); if (!G.sokoban.status(s) && chests(s) !== true) stuck++; } } }
  for (let i = 0; i < N * 4; i++) { const s = G.sokoban.init(new Rng(i), { hard: i % 10 / 9 }); wander('sokoban', s, i, 40); if (G.sokoban.status(s)) continue; const k = shut('sokoban', s), c = chests(s); if (k && c !== false) fail('sokoban init', i, 'called lost, but is not'); if (c === null) shy++; else if (c) open++; else if (k) { dead++; G.sokoban.boon(s, k, ctx(i)); if (!G.sokoban.status(s) && chests(s) !== true) stuck++; } else missed++; }
  console.log(`sokoban  ${n} rooms: no way at all from any position in reach; in play ${dead} dead rooms seen, ${missed} missed, ${open} open ones left alone${shy ? `, ${shy} too large to say` : ''}; ${stuck} times the cell that was named did not open the room at once`); }

/* ---------- pegs ---------- */
function pegs(s, seen = new Set()) {                                  // the least that can be left
  const n = Math.sqrt(s.p.length), arm = n === 5 ? 1 : 2, on = (r, c) => r >= 0 && r < n && c >= 0 && c < n && (Math.abs(r - (n >> 1)) <= 1 || Math.abs(c - (n >> 1)) <= 1), board = s.p.map(v => (v ? 1 : 0)), J = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [y, x] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (on(r, c) && on(r + y, c + x) && on(r + 2 * y, c + 2 * x)) J.push([r * n + c, (r + y) * n + c + x, (r + 2 * y) * n + c + 2 * x]);
  let least = 99, left = board.reduce((a, v) => a + v, 0);
  (function go() { least = Math.min(least, left); if (least === 1) return; const id = board.join(''); if (seen.has(id)) return; seen.add(id); if (seen.size > 3e6) { least = NaN; return; }
    for (const [a, m, t] of J) if (board[a] && board[m] && !board[t]) { board[a] = board[m] = 0; board[t] = 1; left--; go(); board[a] = board[m] = 1; board[t] = 0; left++; if (least === 1 || least !== least) return; } })();
  return least;
}
{ let n = 0, two = 0, dead = 0, open = 0, missed = 0, big = 0; for (let i = 0; i < N; i++) { const { s, key } = G.pegs.sealed(new Rng(i), { hard: i % 10 / 9 }), least = pegs(s); n++; if (!(least > 1)) fail('pegs', i, least); if (least === 2) two++; const t = copy(s); G.pegs.boon(t, key, ctx(i)); if (pegs(t) !== 1) fail('pegs', i, 'key'); }
  for (let i = 0; i < N * 4; i++) { const s = G.pegs.init(new Rng(i), { hard: i % 10 / 9 }); wander('pegs', s, i, 10 + i % 40); if (G.pegs.status(s)) continue; const k = shut('pegs', s), c = pegs(s); if (c !== c) { big++; continue; } if (k && c === 1) fail('pegs init', i, 'called lost, but is not'); if (c === 1) open++; else if (k) { dead++; G.pegs.boon(s, k, ctx(i)); if (pegs(s) !== 1) fail('pegs init', i, 'the cell named does not open it'); } else missed++; }
  console.log(`pegs     ${n} boards: more than one peg is left however you jump (two at best on ${two}); in play ${dead} dead boards seen, ${missed} missed, ${open} open ones left alone${big ? `, ${big} too large to say` : ''}`); }

/* ---------- mines ---------- */
const near = (n, i) => { const r = i / n | 0, c = i % n, o = []; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && y < n && x >= 0 && x < n && (y !== r || x !== c)) o.push(y * n + x); return o; };
function think(s, most = 3e6) {                                       // all layouts that agree with what is open, one mine at a time; open what is safe in all of them; again. What is left?
  const n = s.n, b = s.b.map(v => v & 3), mines = b.reduce((a, v) => a + (v & 1), 0), R = b.map((_, i) => near(n, i));
  const spread = i => { if (b[i] & 3) return; b[i] = 2; if (!R[i].some(j => b[j] & 1)) R[i].forEach(spread); };
  for (;;) {
    const shut = [...b.keys()].filter(i => !(b[i] & 2)), need = new Map([...b.keys()].filter(i => b[i] & 2).map(i => [i, R[i].filter(j => b[j] & 1).length])), last = new Map(), can = new Set(), can0 = new Set(), list = []; let ways = 0, nodes = 0;
    for (const i of shut) if (R[i].some(j => need.has(j)) && !list.includes(i)) for (let q = [i]; q.length;) { const j = q.shift(); if (list.includes(j)) continue; list.push(j); for (const x of R[j]) if (need.has(x)) for (const y of R[x]) if (!(b[y] & 2) && !list.includes(y)) q.push(y); }
    const loose = shut.filter(i => !list.includes(i)), over = (a, k) => { let v = 1; for (let q = 0; q < k; q++) v = v * (a - q) / (q + 1); return v; };      // cells that no number touches are all alike: they are counted, not tried
    list.forEach((i, k) => R[i].forEach(j => { if (need.has(j)) last.set(j, k); })); const at = [];
    (function go(k, left) { if (++nodes > most || left < 0 || left > shut.length - k) return; if (k === list.length) { ways += over(loose.length, left); at.forEach((v, q) => (v ? can : can0).add(list[q])); for (const i of loose) { if (left) can.add(i); if (left < loose.length) can0.add(i); } return; }
      const t = R[list[k]].filter(j => need.has(j)); for (const v of [0, 1]) { at[k] = v; t.forEach(j => need.set(j, need.get(j) - v)); if (t.every(j => need.get(j) >= 0 && (last.get(j) > k || need.get(j) === 0))) go(k + 1, left - v); t.forEach(j => need.set(j, need.get(j) + v)); } })(0, mines);
    if (nodes > most) return null; const safe = shut.filter(i => !can.has(i)); if (!safe.length) return { b, ways, left: shut.filter(i => !(b[i] & 1)).length, rest: shut.filter(i => can0.has(i)) }; safe.forEach(spread);
  }
}
{ let n = 0, taps = 0, big = 0, guess = 0, fine = 0, rnd = 0; for (let i = 0; i < N; i++) { const { s, key } = G.mines.sealed(new Rng(i), { hard: i % 10 / 9 }), o = think(s); if (!o) { big++; continue; } n++; if (o.ways !== 2 || o.left !== 1 || o.rest.length !== 2) fail('mines', i, 'is not a guess between two', o.ways, o.left);
    if (!o.rest.includes(+key.slice(1))) fail('mines', i, 'key'); for (const c of o.rest) { const t = copy(s), e = copy(s); G.mines.boon(t, 'c' + c, ctx(i)); const w = think(t); if (w && w.left) fail('mines', i, 'does not open');
      for (const u of [e, { ...copy(s), b: o.b.slice() }]) { const was = u.b.map((v, j) => v & 2 ? near(u.n, j).filter(x => u.b[x] & 1).length : -1); G.mines.act(u, { type: 'tap', slot: 'c' + c }, ctx(i)); taps++; if (G.mines.status(u) !== 'lost') fail('mines', i, 'could be guessed'); if (was.some((v, j) => v >= 0 && near(u.n, j).filter(x => u.b[x] & 1).length !== v) || u.b.reduce((a, v) => a + (v & 1), 0) !== s.b.reduce((a, v) => a + (v & 1), 0)) fail('mines', i, 'a number changed'); } }
    for (let k = 0; k < 20; k++) { const t = copy(s); wander('mines', t, i * 50 + k, 300); rnd++; if (G.mines.status(t) === 'won') fail('mines', i, 'won at random'); } }
  for (let i = 0; i < N * 6; i++) { const r = new Rng(i), k = 6, b = Array(36).fill(0); r.shuffle([...b.keys()]).slice(0, 4 + i % 5).forEach(j => { b[j] = 1; }); const s = { n: k, b, mode: 0, hit: -1 }, at = [...b.keys()].find(j => !b[j] && !near(k, j).some(x => b[x])); if (at === undefined) continue; for (const q = [at]; q.length;) { const j = q.pop(); if (b[j]) continue; b[j] = 2; if (!near(k, j).some(x => b[x] & 1)) q.push(...near(k, j)); } if (G.mines.status(s)) continue;
    const o = think(s), q = shut('mines', s); if (!o) { big++; continue; } if (!!q !== o.left > 0) fail('mines any board', i, q, o.left); q ? guess++ : fine++; if (q && !o.rest.includes(+q.slice(1))) fail('mines any board', i, 'points at a cell that is not in doubt'); }
  for (let i = 0; i < N * 10; i++) { const s = G.mines.init(new Rng(i), { hard: i % 10 / 9 }); for (let k = 0; k < 12 && !G.mines.status(s); k++) { if (shut('mines', s)) fail('mines init', i); G.mines.boon(s, 'c' + new Rng(i * 20 + k).int(s.n * s.n), ctx(k)); } }
  console.log(`mines    ${n} fields: exactly two layouts agree with every number, and they differ in two cells; ${taps} touches of those cells all lost, no number ever changed, 0 of ${rnd} random games won; \`shut\` against all layouts of any 6x6 field: ${guess} guesses, ${fine} not${big ? `, ${big} too large to say` : ''}`); }

console.log('shut, worst ms:', Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')); console.log(bad ? `${bad} WRONG` : 'all proven'); process.exitCode = bad ? 1 : 0;
