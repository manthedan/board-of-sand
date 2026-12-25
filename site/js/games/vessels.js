// The vessels. Jars of alabaster and rock crystal in the niches of a storehouse, and somebody has poured wine, oil and dyes into them one upon
// the other. They do not mix. Pour like onto like until every jar holds one thing.
import { M, clamp, lerp, mix, shade, lab, tray, tile, disc, ring, line, poly, rr, fine, fade } from '../lib.js';
import { made, settle } from '../stage/place.js';

const CAP = 4;
/** What is in the jars: its colour, its name, and by its place in the list the mark it bears for those who do not tell red from green. */
export const LIQUIDS = [['#a5231f', 'wine'], ['#e2872b', 'honey'], ['#ece2cf', 'milk'], ['#d98a92', 'rose water'], ['#2850b4', 'indigo'], ['#7d55b0', 'purple dye'], ['#2f8a5a', 'green oil'], ['#46b3aa', 'copper blue']];
const nameOf = c => LIQUIDS[c][1];

/* ---------- the rules ----------
   s.j[i] is what jar i holds, a figure for each measure from the bottom up. s.f: a jar closed with clay (-1: none). s.sel: the jar in your hand.
   s.u: every pour there was, three signs each (from, to, how much), so that all of them can be taken back. */
const topOf = q => q[q.length - 1], runOf = q => { let n = 0; while (n < q.length && q[q.length - 1 - n] === topOf(q)) n++; return n; };
const pure = q => runOf(q) === q.length, full = q => q.length === CAP && pure(q);
/** How much goes over. */
const pours = (s, a, b) => { if (a === b || a === s.f || b === s.f) return 0; const p = s.j[a], q = s.j[b]; return !p || full(p) || q && topOf(q) !== topOf(p) ? 0 : Math.min(CAP - q.length, runOf(p)); };
const pour = (s, a, b, n = pours(s, a, b)) => { const c = topOf(s.j[a]); s.j[a] = s.j[a].slice(0, -n); s.j[b] += c.repeat(n); return n; };
const won = s => s.f < 0 && s.j.every(q => !q || full(q));

/* ---------- finding a way ----------
   A jar is a number, four bits for each measure, and a position the jars in order of size, written as a word: which jar stands where makes no difference.
   What has the fewest layers left is looked at first. A layer goes with every good pour, so the layers above one for each colour are the least that is still to do. */
const HI = new Uint8Array(65536), TOP = new Uint8Array(65536), RUN = new Uint8Array(65536), LAY = new Uint8Array(65536), known = new Uint8Array(65536);
function learn(q) { known[q] = 1; let h = 0; while (h < CAP && q >> 4 * h & 15) h++; HI[q] = h; const t = h ? q >> 4 * (h - 1) & 15 : 0; TOP[q] = t; let r = 0; while (r < h && (q >> 4 * (h - 1 - r) & 15) === t) r++; RUN[q] = r; let l = h ? 1 : 0; for (let i = 1; i < h; i++) if ((q >> 4 * i & 15) !== (q >> 4 * (i - 1) & 15)) l++; LAY[q] = l; }
const code = q => { let v = 0; for (let i = 0; i < q.length; i++) v |= +q[i] + 1 << 4 * i; if (!known[v]) learn(v); return v; };
const memo = new Map(), MOST = 1400;
/** { path: [[from, to] as numbers of jars' contents ...] }, { path: null } if there is certainly no way, or { path: null, open: true } if it was not found in time. */
function seek(s, most = MOST) {
  const start = s.j.map((q, i) => (i === s.f ? -1 : code(q))).filter(q => q >= 0).sort((a, b) => a - b), key = String.fromCharCode(...start) + (s.f < 0 ? '' : '/'); let m = memo.get(key); if (m) return m;
  const colours = new Set(s.j.join('')).size, left = p => { let n = 0; for (const q of p) n += LAY[q]; return n - colours; }, done = p => p.every(q => !q || HI[q] === CAP && LAY[q] === 1);
  if (s.f >= 0) { const q = s.j[s.f]; if (q && !full(q)) { memo.set(key, m = { path: null }); return m; } }
  const seen = new Map([[key, null]]), rows = [[[start, key, 0]]]; let at = 0, looked = 0, end = null;
  while (at < rows.length) {
    const l = rows[at]; if (!l || !l.length) { at++; continue; } const [p, k, g] = l.pop(); if (done(p)) { end = k; break; } if (++looked > most) break;
    for (let a = 0; a < p.length; a++) {
      const x = p[a]; if (!x || a && p[a - 1] === x || HI[x] === CAP && LAY[x] === 1) continue; const t = TOP[x], r = RUN[x], h = HI[x];
      for (let b = 0; b < p.length; b++) {
        const y = p[b]; if (a === b || b && p[b - 1] === y && b - 1 !== a || HI[y] === CAP || y && TOP[y] !== t || !y && r === h) continue; const n = Math.min(r, CAP - HI[y]); let X = x, Y = y; for (let i = 0; i < n; i++) { X &= ~(15 << 4 * (h - 1 - i)); Y |= t << 4 * (HI[y] + i); }
        if (!known[X]) learn(X); if (!known[Y]) learn(Y); const q = p.slice(); q[a] = X; q[b] = Y; for (let i = 1; i < q.length; i++) { const v = q[i]; let j = i - 1; while (j >= 0 && q[j] > v) { q[j + 1] = q[j]; j--; } q[j + 1] = v; }
        const w = String.fromCharCode(...q); if (seen.has(w)) continue; seen.set(w, [k, x, y]); const f = Math.round((left(q) * 1.7 + g + 1) * 2); (rows[f] ||= []).push([q, w, g + 1]); if (f < at) at = f;
      }
    }
  }
  if (memo.size > 3000) memo.clear();
  if (end === null) { memo.set(key, m = { path: null, open: looked > most }); return m; }
  const path = []; for (let k = end; seen.get(k); k = seen.get(k)[0]) { path.unshift(seen.get(k).slice(1)); memo.set(seen.get(k)[0], { path: path.slice() }); } m = { path }; memo.set(key, m); return m;
}
const lost = s => { const m = seek(s); return !m.path && !m.open; };
/** The next good pour, [from, to]. */
function next(s) { const m = seek(s); if (!m.path || !m.path.length) return null; const [x, y] = m.path[0], q = s.j.map((q, i) => (i === s.f ? -1 : code(q))), a = q.indexOf(x), b = q.findIndex((v, i) => v === y && i !== a); return a < 0 || b < 0 ? null : [a, b]; }


/* ---------- a win inside ----------  This jar sorts itself: it keeps what it has most of, four high, and what else was in it goes where there is room, onto its like if it can. */
const layers = s => s.j.reduce((n, q) => n + [...q].filter((c, i) => c !== q[i - 1]).length, 0);
function gather(s, i, c) {
  const j = s.j.slice(), out = [...j[i]].filter(x => x !== c); j.forEach((q, k) => { j[k] = k === i ? c.repeat(CAP) : q.replaceAll(c, ''); });
  for (const x of out) { let at = -1, best = -1e9; j.forEach((q, k) => { if (k === i || q.length >= CAP || k === s.f) return; const v = q && topOf(q) === x ? 9 : !q ? 3 : runOf(q) === q.length ? 0 : 1 - q.length * .1; if (v > best) { best = v; at = k; } }); if (at < 0) at = s.f; j[at] += x; }
  return { ...s, j };
}
/** The jar a win inside jar i sorts (itself, unless it is done), and the board after it. */
function sorted(s, i) {
  const open = { ...s, sel: -1, f: s.f === i ? -1 : s.f }, busy = k => s.j[k] && !full(s.j[k]); let at = i;
  if (!busy(i)) { if (s.j[i] || won(open)) { const all = s.j.map((_, k) => k).filter(busy); if (!all.length) return null; at = all.sort((a, b) => layers({ j: [s.j[b]] }) - layers({ j: [s.j[a]] }) || Math.abs(a - i) - Math.abs(b - i) || a - b)[0]; if (at === s.f) open.f = -1; } }
  const q = s.j[at], n = c => q.split(c).length - 1, all = [...new Set(s.j.filter(q => !full(q)).join(''))], most = Math.max(...all.map(n)), tries = all.filter(c => n(c) === most).map(c => gather(open, at, c)).sort((a, b) => layers(a) - layers(b)); if (!tries.length) return null;
  let t = tries.find(t => won(t) || !lost(t)) || tries[0], more = 0; while (!won(t) && lost(t)) { const k = t.j.findIndex((q, k) => q && !full(q) && k !== t.f); if (k < 0) { t.f = -1; continue; } t = gather(t, k, topOf(t.j[k])); more++; }      // where even that leaves no way, one more jar sorts itself, until there is one
  return { at, c: +t.j[at][0], s: t, more };
}

/* ---------- a deal ---------- */
/** How many pours a person makes in t seconds; see HAND in tools/effort.mjs. */
const within = t => (Math.sqrt(4.84 + .24 * t) - 2.2) / .12, LIKE = [[0, 1], [2, 3], [4, 5], [6, 7]];
/** C colours, as unlike as can be. */
const palette4 = (rng, C) => { const l = rng.shuffle(LIKE.map(p => rng.shuffle(p.slice()))); return rng.shuffle([...l.map(p => p[0]), ...rng.shuffle(l.map(p => p[1]))].slice(0, C)); };
const fresh = (j, more) => ({ j, f: -1, sel: -1, u: '', ...more });
function deal(rng, hard) {
  const want = within(18 * 6 ** hard) + (rng.f() - .5) * 1.6, few = hard > .85 && rng.chance(.3), C = few ? rng.range(6, 7) : clamp(Math.round((want + 3.6) / 3.75 + (rng.f() - .5) * .5), 3, 8), c = palette4(rng, C); let best = null, d = 1e9;
  for (let t = 0, got = 0; t < 60 && got < (few ? 1 : 5); t++) {
    const all = rng.shuffle(c.flatMap(x => [x, x, x, x])), j = c.map((_, i) => all.slice(i * CAP, i * CAP + CAP).join('')); if (j.some(full)) continue; j.push(''); if (!few) j.push(''); const s = fresh(j), m = seek(s); if (!m.path) continue; got++;
    const e = Math.abs(m.path.length - want); if (e < d) { d = e; best = s; } if (d < .8) break;
  }
  return best || deal(rng, .5);
}

/* ---------- where things stand ----------
   One shelf for five or six jars, two for more. A jar is measured in the height H of its four layers: R is its half width, and its outline goes from the foot (below 0) over the shoulder (1) to the lip. */
const LIP = 1.23, NECK = .52, FOOT = .09, DISC = [500, 84, 38];
/** In the round: how deep the niches are, where the wall ends, where the middle of a jar stands, how much flatter than round it is, and how high drops jump. */
const DEEP = -50, FRONT = -8, MID = 6, THIN = .74, H4 = .07, HIGH = 44, RAISE = .16, NEAR = .42;
export const outline = R => [[-FOOT, .60 * R], [-.068, .66 * R], [-.05, .50 * R], [-.032, .56 * R], [-.012, .84 * R], [.03, .97 * R], [.08, R], [.96, R], [1.03, .95 * R], [1.085, .76 * R], [1.12, .60 * R], [1.165, .57 * R], [1.20, .72 * R], [LIP, .74 * R]];
export const inside = R => [[0, 0], [.004, .70 * R], [.03, .86 * R], [.075, .92 * R], [.965, .92 * R], [1.03, .86 * R], [1.08, .68 * R], [1.12, NECK * R], [LIP, NECK * R]];
const shelves = new Map();
function geom(N) {
  let G = shelves.get(N); if (G) return G; const two = N > 6, cols = two ? Math.ceil(N / 2) : N, col = 920 / cols, R = two ? cols < 5 ? .33 : .27 : .16, H = two ? 190 : N < 6 ? 440 : 396, P = two ? 110 : Math.min(col - 14, 156), floors = two ? [536, 960] : [960], at = [];
  for (let i = 0; i < N; i++) { const r = two && i >= cols ? 1 : 0, m = r ? N - cols : cols, k = r ? i - cols : i; at.push([500 + (k - (m - 1) / 2) * col, floors[r], r]); }
  shelves.set(N, G = { N, two, cols, col, R, H, P, floors, at, r: R * H, foot: i => at[i][1] - P - FOOT * H - 2, name: Math.round(R * 100) }); return G;
}
/** The jar under a point, 'back' for the disc that takes a pour back, or -1. */
function under(s, x, y) { const G = geom(s.j.length); if (x == null) return -1; if (Math.hypot(x - DISC[0], y - DISC[1]) < 58) return 'back'; const r = G.two && y > G.floors[0] + 6 ? 1 : 0; let at = -1, d = G.col * .5; G.at.forEach(([cx, , row], i) => { const e = Math.abs(cx - x); if (row === r && e <= d) { d = e; at = i; } }); return at; }

/* ---------- levels ----------  What is in a tilted jar still lies level. Everything here is seen from the front, measured in H, y up. */
const walls = new Map(), wall = R => { let w = walls.get(R); if (!w) { const l = inside(R).slice(1); walls.set(R, w = [...l.map(([y, x]) => [x, y]), ...l.reverse().map(([y, x]) => [-x, y])]); } return w; };
/** The part of a shape below the line p · (ux, uy) = h. */
function below(P, ux, uy, h, sg = 1) { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = (h - p[0] * ux - p[1] * uy) * sg, b = (h - q[0] * ux - q[1] * uy) * sg; if (a >= 0) o.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; }
const area = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(a) / 2; };
const unit = R => area(below(wall(R), 0, 1, 1)) / CAP, half = (lo, hi, up) => { for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; up(m) ? lo = m : hi = m; } return (lo + hi) / 2; };
/** How high (along the vertical) v measures reach in a jar that leans by f. */
const level = (R, f, v) => { if (v <= 0) return -9; if (Math.abs(f) < .002) return v / CAP; const ux = -Math.sin(f), uy = Math.cos(f), W = wall(R), u = unit(R) * v; return half(-1.4, 1.5, h => area(below(W, ux, uy, h)) < u); };
const leans = new Map();
/** How far a jar must lean until no more than v measures stay in it. */
function lean(R, v) { const k = R + '/' + v.toFixed(2); let f = leans.get(k); if (f === undefined) { const W = wall(R), u = unit(R) * v; f = half(.05, 2.15, f => { const ux = -Math.sin(f), uy = Math.cos(f); return area(below(W, ux, uy, NECK * R * ux + LIP * uy)) > u; }); if (leans.size > 4000) leans.clear(); leans.set(k, f); } return f; }

/* ---------- how it pours ----------
   Nothing of this is in the board. v.go holds the pours on their way: the board is ahead of them, and what is seen is reckoned back from it. So the next tap may come at any time. */
const COME = 140, HOME = 125, FALL = 38, smooth = p => { p = clamp(p); return p * p * (3 - 2 * p); }, flowFor = n => 85 + 30 * n;
const runs = q => { const l = []; for (const c of q) { const t = l[l.length - 1]; if (t && t[0] === +c) t[1]++; else l.push([+c, 1]); } return l; };
/** What is seen in jar i now: [[colour, measures] ...] from below. */
function seen(s, i, v, now) {
  if (v?.mix && now < v.mix.t0 + 330 && v.mix.j[i] !== undefined) return runs(v.mix.j[i]); const l = runs(s.j[i]); if (v?.go) for (let k = v.go.length; k--;) {
    const r = v.go[k]; if (r.a !== i && r.b !== i) continue; const t = now - r.t0 - COME, on = r.a === i, rest = (1 - clamp((t - (on ? 0 : FALL)) / r.flow)) * r.n; if (rest <= 0) continue; const top = l[l.length - 1];
    if (on) { if (top && top[0] === r.c) top[1] += rest; else l.push([r.c, rest]); } else if (top) { top[1] -= rest; if (top[1] < .004) l.pop(); }
  }
  return l;
}
/** Where jar i is: x, y of the middle of its floor on the board, f how far it leans, z how far it has come out of its niche (0 to 1), up: in your hand. */
function pose(s, i, v, now) {
  const G = geom(s.j.length), [cx] = G.at[i], y0 = G.foot(i), up = v?.up?.[i]?.x || 0, x = v?.no?.i === i && !v.calm ? Math.sin(clamp((now - v.no.t0) / 320) * 19) * 7 * (1 - clamp((now - v.no.t0) / 320)) : 0, home = { x: cx + x, y: y0 - up * G.H * (G.two ? .16 : .08), f: 0, z: up * .55 }; let r = null; if (v?.go) for (const q of v.go) if (q.a === i) r = q; if (!r) return home;
  const t = now - r.t0; if (t >= COME + r.flow + HOME) return home;
  const { R, H } = G, sg = r.side, lip = (o, f = o.f) => { const lx = sg * NECK * R * H, ly = LIP * H; return [o.x + lx * Math.cos(f) + ly * Math.sin(f), o.y + lx * Math.sin(f) - ly * Math.cos(f)]; }, [bx] = G.at[r.b], over = [bx - sg * NECK * R * H * .34, G.foot(r.b) - (LIP + RAISE) * H];
  const f0 = lean(R, Math.min(CAP, r.v)), pt = clamp((t - COME) / r.flow), f1 = lean(R, Math.max(.02, r.v - r.n * pt)); let L, f, z;
  if (t < COME) { const p = clamp(t / COME), a = lip(r.from), px = smooth(p), py = 1 - (1 - p) ** 2.4; L = [lerp(a[0], over[0], px), lerp(a[1], over[1], py)]; f = lerp(r.from.f, sg * f0, smooth(p * 1.02 - .02)); z = lerp(r.from.z, NEAR, p) + .55 * Math.sin(Math.PI * p); }
  else if (pt < 1) { L = over; f = sg * f1; z = NEAR; }
  else { const p = clamp((t - COME - r.flow) / HOME), a = lip(home), px = smooth(p), py = p ** 2; L = [lerp(over[0], a[0], px), lerp(over[1], a[1], py)]; f = lerp(sg * f1, 0, smooth(p * 1.15)); z = lerp(NEAR, home.z, p) + .5 * Math.sin(Math.PI * p); }
  const lx = sg * NECK * R * H, ly = LIP * H; return { x: L[0] - lx * Math.cos(f) - ly * Math.sin(f), y: L[1] - lx * Math.sin(f) + ly * Math.cos(f), f, z };
}
/** How rough the surface is, 0 to 1. */
function rough(i, v, now) { let a = 0; if (v?.calm) return 0; for (const r of v?.go || []) { if (r.b === i) { const t = now - r.t0 - COME - FALL; if (t > 0) a = Math.max(a, t < r.flow ? 1 : Math.exp(-(t - r.flow) / 260)); } else if (r.a === i) { const t = now - r.t0; a = Math.max(a, t < COME + r.flow ? .3 : .55 * Math.exp(-(t - COME - r.flow) / 240)); } } if (v?.mix && v.mix.j[i] !== s0(v, i)) { const t = now - v.mix.t0; a = Math.max(a, t < 330 ? t / 330 : Math.exp(-(t - 330) / 300)); } return a < .04 ? 0 : a; }
const s0 = (v, i) => v.mix.to[i];
/** What falls from the lip of one jar into another: x, from y to y, how thick. */
function streams(s, v, now) {
  const out = []; for (const r of v?.go || []) { const t = now - r.t0 - COME; if (t <= 0 || t >= r.flow + FALL * 1.6) continue; const G = geom(s.j.length), { R, H } = G, [bx] = G.at[r.b], y0 = G.foot(r.b) - (LIP + RAISE) * H, held = seen(s, r.b, v, now).reduce((n, l) => n + l[1], 0), y1 = G.foot(r.b) - Math.max(.02, held / CAP) * H + 3, a = lerp(y0, y1, clamp((t - r.flow) / (FALL * 1.6)) ** 1.5), b = lerp(y0, y1, clamp(t / FALL) ** 1.4); if (b - a > 4) out.push({ r, x: bx - r.side * NECK * R * H * .34, y0: a, y1: b, w: .5 + .5 * clamp(Math.min(t / 30, (r.flow + FALL - t) / 40)), c: r.c, top: y0, end: y1 }); } return out;
}
const until = (v, t) => { v.till = Math.max(v.till || 0, t); };
/** Set a pour going that the board has already made. */
function send(s, v, now, a, b, n, before) {
  const from = pose(before, a, v, now), go = (v.go ||= []).filter(r => now - r.t0 < 1500), G = geom(s.j.length), dx = G.at[b][0] - G.at[a][0]; v.go = go; if (v.calm) { v.go = []; return; }
  go.push({ a, b, n, c: +topOf(s.j[b]), t0: now, flow: flowFor(n), v: before.j[a].length, from, side: Math.abs(dx) > 1 ? Math.sign(dx) : G.at[a][0] <= 500 ? 1 : -1 }); until(v, now + COME + flowFor(n) + 1050);
}

/* ---------- flat ---------- */
const looks = new Map();
function look(pal) {
  let o = looks.get(pal.tint); if (o) return o; const d = pal.dark;
  o = { niche: mix(pal.bg, pal.tint, .20), niche2: mix(pal.bg, pal.tint, .42), stone: mix(M.shell, pal.tint, .10), stone2: mix(M.shell, M.bitumen, .34), glass: mix(mix(pal.bg, pal.tint, .3), M.shell, .42), edge: mix(M.shell, M.bitumen, .12), clay: mix(mix(M.jasper, M.shell, .42), M.bitumen, .10), clay2: mix(M.carnelian, M.bitumen, .2), ink: d ? M.shell : M.bitumen,
    wall: mix(mix(pal.tint, M.shell, d ? .16 : .30), M.bitumen, d ? .30 : .16), back: mix(pal.bg, pal.tint, .30), back2: mix(pal.bg, pal.tint, .72), band: mix(M.gold, M.bitumen, .45), bronze: mix(M.jasper, M.bitumen, .22) };
  looks.set(pal.tint, o); return o;
}
const inkOn = c => { const h = LIQUIDS[c][0]; return lab(h)[0] > .66 ? mix(h, M.bitumen, .62) : mix(h, M.shell, .72); };
/** The mark of a liquid, three in a row: dots, combs, rings, blossoms, waves, wedges, leaves, bars. */
function mark(g, c, x, y, r, w) {
  g.fillStyle = g.strokeStyle = inkOn(c); g.lineCap = 'round'; g.lineJoin = 'round'; if (c === 4) { g.lineWidth = r * .55; g.beginPath(); for (let i = 0; i <= 18; i++) { const u = i / 18 * 2 - 1, X = x + u * w * 1.32, Y = y + Math.sin(u * Math.PI * 3) * r * .62; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); return; }
  for (const k of [-1, 0, 1]) {
    const X = x + k * w; if (c === 0) disc(g, X, y, r * .8, g.fillStyle); else if (c === 1) poly(g, [[X, y - r], [X + r, y], [X, y + r], [X - r, y]], g.fillStyle); else if (c === 2) ring(g, X, y, r * .72, r * .5, g.fillStyle);
    else if (c === 3) { line(g, [[X - r, y], [X + r, y]], r * .62, g.fillStyle); line(g, [[X, y - r], [X, y + r]], r * .62, g.fillStyle); } else if (c === 5) poly(g, [[X - r, y - r * .75], [X + r, y - r * .75], [X, y + r]], g.fillStyle);
    else if (c === 6) line(g, [[X - r * .9, y + r * .55], [X, y - r * .55], [X + r * .9, y + r * .55]], r * .55, g.fillStyle); else line(g, [[X - r * .9, y], [X + r * .9, y]], r * .8, g.fillStyle);
  }
}
const path = (g, P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
/** One jar, flat. */
function jarFlat(g, s, i, pal, v, now) {
  const G = geom(s.j.length), { R, H } = G, L = look(pal), p = pose(s, i, v, now), cs = Math.cos(p.f), sn = Math.sin(p.f), at = ([x, y]) => [p.x + (x * cs + y * sn) * H, p.y + (x * sn - y * cs) * H], o = outline(R), hull = [...o.map(([y, x]) => [x, y]), ...o.slice().reverse().map(([y, x]) => [-x, y])].map(at), big = fine(g, G.r, 7);
  path(g, hull); g.fillStyle = L.stone; g.fill(); const W = wall(R); path(g, W.map(at)); g.fillStyle = L.glass; g.fill();
  const ux = -sn, uy = cs; let sum = 0, h0 = -9; for (const [c, n] of seen(s, i, v, now)) { sum += n; const h = level(R, p.f, sum), P = below(below(W, ux, uy, h), ux, uy, h0, -1); if (P.length > 2) { path(g, P.map(at)); g.fillStyle = LIQUIDS[c][0]; g.fill(); } h0 = h; }
  if (Math.abs(p.f) < .06 && fine(g, H / CAP, 9) && !(rough(i, v, now) > .5)) { let k = 0; for (const [c, n] of seen(s, i, v, now)) for (let e = 0; e < Math.round(n); e++, k++) mark(g, c, p.x, p.y - (k + .5) * H / CAP, Math.min(G.r * .15, H * .05), G.r * .5); }
  if (big) { fade(g, .42, () => line(g, [at([-.68 * R, .12]), at([-.68 * R, .93])], G.r * .09, M.shell)); if (s.f !== i) line(g, [at([-.60 * R, 1.142]), at([.60 * R, 1.142])], G.r * .10, mix(L.stone, M.bitumen, .4), 'butt'); }
  const q = s.j[i], shut = full(q) && !(v?.go || []).some(r => r.b === i && now - r.t0 < COME + r.flow + FALL); if (shut || s.f === i) { const c = shut ? M.gold : L.clay; path(g, [[-.66 * R, LIP - .02], [.66 * R, LIP - .02], [.80 * R, LIP + .045], [.5 * R, LIP + .10], [-.5 * R, LIP + .10], [-.80 * R, LIP + .045]].map(at)); g.fillStyle = c; g.fill(); if (s.f === i && big) line(g, [at([0, LIP - .02]), at([0, 1.02])], G.r * .2, L.clay); }
}
/** Jars that are out of their niche are drawn over everything else. */
const away = (s, i, v, now) => !!v?.go?.some(r => r.a === i && now - r.t0 < COME + r.flow + HOME) || (v?.up?.[i]?.x || 0) > .02;
/** The hand's jar comes up, the others go down: springs, moved on by whoever looks. */
function rise(s, v, now) { const l = v.up ||= [], dt = clamp(now - (v.upAt ?? now), 0, 60); v.upAt = now; for (let i = 0; i < s.j.length; i++) { const o = l[i] ||= { x: 0 }, to = s.sel === i ? 1 : 0; o.x = v.calm || v.upFor === undefined ? to : Math.abs(o.x - to) < .004 ? to : to + (o.x - to) * Math.exp(-dt / 38); } v.upFor = s.sel; return l; }

const NUM = ['No', 'One', 'Two', 'Three', 'Four'];
export default {
  id: 'vessels', name: 'The vessels', age: 'Uruk, about 3200 BC',
  rule: 'Tap a jar, then another, to pour like onto like or into an empty jar. Win when every jar holds one thing.',
  boonRule: 'Win inside a jar and it sorts itself, filled to the brim with what it holds most of.',
  keys: ['z'], drag: true, noTween: true, relief: { few: true }, dusk: .3,
  sign(g, ink, gap) {
    const J = (x, y, k) => { g.fillStyle = ink; g.beginPath(); g.moveTo(x - 70 * k, y - 250 * k); g.lineTo(x + 70 * k, y - 250 * k); g.lineTo(x + 70 * k, y - 170 * k); g.quadraticCurveTo(x + 175 * k, y - 120 * k, x + 175 * k, y); g.quadraticCurveTo(x + 175 * k, y + 210 * k, x + 60 * k, y + 290 * k); g.lineTo(x - 60 * k, y + 290 * k); g.quadraticCurveTo(x - 175 * k, y + 210 * k, x - 175 * k, y); g.quadraticCurveTo(x - 175 * k, y - 120 * k, x - 70 * k, y - 170 * k); g.closePath(); g.fill(); };
    J(500, 520, 1.5); g.fillStyle = gap; g.fillRect(200, 470, 600, 56); g.fillRect(200, 650, 600, 56);
  },

  init(rng, { hard }) { return deal(rng, hard); },
  /** Two jars are mixed, and what one of them has too little of is in the other. */
  near(rng, { hard }) {
    const C = 3 + Math.round(hard * 4), c = palette4(rng, C), j = c.slice(2).map(x => String(x).repeat(CAP)), [a, b] = c; j.splice(rng.int(j.length + 1), 0, 'A'); j.splice(rng.int(j.length + 1), 0, 'B'); j.push('', '');
    const p = rng.pick([[[a, b, a, a], [b, b, a, b]], [[b, a, a, a], [a, b, b, b]], [[a, a, b, a], [a, b, b, b]]]), i = j.indexOf('A'); j[i] = p[0].join(''); j[j.indexOf('B')] = p[1].join(''); return { s: fresh(j), home: 'j' + (i + 1) };
  },
  /** One jar is closed with clay, and it holds what the others need. */
  sealed(rng, { hard }) { for (;;) { const s = deal(rng, hard * .8), l = rng.shuffle(s.j.map((_, i) => i).filter(i => s.j[i] && !pure(s.j[i]))); for (const i of l) if (sorted({ ...s, f: i }, i)) return { s: { ...s, f: i }, key: 'j' + (i + 1) }; } },
  shut(s) {
    if (won(s) || !lost(s)) return null; if (s.f >= 0) return 'j' + (s.f + 1); let at = -1, best = 1e9; s.j.forEach((q, i) => { if (!q || full(q)) return; const t = sorted(s, i), v = t.more * 20 + layers(t.s); if (v < best) { best = v; at = i; } }); return 'j' + (at + 1);
  },

  slots(s, pal) {
    const G = geom(s.j.length); return s.j.map((q, i) => ({ id: 'j' + (i + 1), x: G.at[i][0] - G.P / 2, y: G.at[i][1] - G.P, s: G.P, tint: i % 2 ? pal.cell2 : pal.cell, label: s.f === i ? 'the jar closed with clay' : !q ? 'an empty jar' : pure(q) ? 'the jar of ' + nameOf(+q[0]) : `the jar with ${nameOf(+topOf(q))} on top` }));
  },
  /** While something pours, comes up or goes down. */
  live(s, v, now) { if (v.map === null) return false; rise(s, v, now); return now < (v.till || 0); },
  base(g, s, pal, v, now = 0) {
    const G = geom(s.j.length), L = look(pal); if (g.carve) return this.base3(g, s, pal, v, now); tray(g, pal);
    g.fillStyle = L.niche; for (const [r, y] of G.floors.entries()) { const top = r ? G.floors[0] + 10 : 40; g.fillRect(40, top, 920, y - top); }
    if (s.sel >= 0) for (let i = 0; i < s.j.length; i++) if (pours(s, s.sel, i)) { g.fillStyle = L.niche2; const [x, y, r] = G.at[i], top = r ? G.floors[0] + 10 : 40; rr(g, x - G.col / 2 + 4, top, G.col - 8, y - top, 18); g.fill(); }
    if (G.two) { g.fillStyle = mix(pal.bg, pal.tint, .55); g.fillRect(40, G.floors[0], 920, 10); }
    for (let i = 0; i < s.j.length; i++) if (!away(s, i, v, now)) jarFlat(g, s, i, pal, v, now); this.disc(g, s, pal, L);
  },
  /** The disc that takes a pour back: a bent arrow, dull while there is nothing to take back. */
  disc(g, s, pal, L) {
    const [x, y, r] = DISC, on = !!s.u; disc(g, x, y, r, mix(pal.bg, M.bitumen, .3)); disc(g, x, y, r * .88, on ? mix(pal.tint, M.shell, .3) : L.niche2); const c = on ? M.bitumen : mix(L.niche2, M.bitumen, .35);
    this.arrow(g, x, y, r, c);
  },
  arrow(g, x, y, r, c) { g.strokeStyle = c; g.lineWidth = r * .2; g.lineCap = 'butt'; g.beginPath(); g.arc(x, y + r * .04, r * .44, -2.2, 2.3); g.stroke(); const a = -2.2, X = x + Math.cos(a) * r * .44, Y = y + r * .04 + Math.sin(a) * r * .44; poly(g, [[X - r * .40, Y + r * .10], [X + r * .18, Y - r * .34], [X + r * .14, Y + r * .36]], c); },
  cell(g, s, slot) { if (g.carve) { const k = 1000 / slot.s; g.solid('sliding tile', { z: 0, kz: HIGH * k / 200, color: slot.tint }); g.top = HIGH * .8 * k; return; } tile(g, 0, 0, 1000, 1000, slot.tint, +slot.id.slice(1), 50); },
  face(g, s, slot, pal) {
    const i = +slot.id.slice(1) - 1, t = slot.tint, c = mix(t, pal.ink, .5); if (g.carve) { const k = 1000 / slot.s; g.top = HIGH * k; if (full(s.j[i])) { g.at(HIGH * k * .86, 24); disc(g, 500, 500, 280, mix(t, M.bitumen, .5)); g.at(HIGH * k * .86 + 24, 30); disc(g, 500, 500, 225, LIQUIDS[+s.j[i][0]][0]); g.at(); } return; } if (full(s.j[i])) { disc(g, 500, 500, 300, mix(t, M.bitumen, .5)); disc(g, 500, 500, 240, LIQUIDS[+s.j[i][0]][0]); return; }
    g.strokeStyle = c; g.lineWidth = 34; if (fine(g, 200, 4)) for (const q of [330, 250]) { rr(g, 500 - q, 500 - q, 2 * q, 2 * q, 22); g.stroke(); }
  },
  over(g, s, pal, v, now = 0) {
    if (g.carve) return this.over3(g, s, pal, v, now); const G = geom(s.j.length); for (const q of streams(s, v, now)) { g.lineCap = 'round'; line(g, [[q.x, q.y0], [q.x, q.y1]], G.r * .24 * q.w, LIQUIDS[q.c][0]); }
    for (let i = 0; i < s.j.length; i++) if (away(s, i, v, now)) jarFlat(g, s, i, pal, v, now);
  },
  /** A wall of white plaster with a niche for every jar, a lamp in each. */
  base3(g, s, pal, v, now) {
    const G = geom(s.j.length), L = look(pal), N = s.j.length, half = Math.min(G.col / 2 - 7, G.r * 1.5);
    g.fillStyle = mix(pal.bg, M.bitumen, .45); g.at(-60, 60 + DEEP - 8); g.fillRect(0, 0, 1000, 1000); g.at(); g.solid('frame 40', { z: 0, color: pal.bg, rim: pal.tint });
    const arch = i => { const [x, y, r] = G.at[i], top = r ? G.floors[0] + 26 : G.two ? 142 : 150, q = half * .62; g.lineTo(x + half, y); g.lineTo(x + half, top + q); g.quadraticCurveTo(x + half, top, x, top); g.quadraticCurveTo(x - half, top, x - half, top + q); g.lineTo(x - half, y); };
    for (let i = 0; i < N; i++) { const [x, y, r] = G.at[i], on = s.sel >= 0 && pours(s, s.sel, i); g.fillStyle = on ? L.back2 : L.back; g.at(DEEP - 8, 8); g.fillRect(x - half - 4, r ? G.floors[0] + 12 : 134, 2 * half + 8, y - (r ? G.floors[0] + 12 : 134)); }
    g.fillStyle = L.wall; for (const [r, y] of G.floors.entries()) { const top = r ? G.floors[0] + 4 : 40; g.at(DEEP, FRONT - DEEP); g.beginPath(); g.moveTo(40, top); g.lineTo(960, top); g.lineTo(960, y); for (let i = N; i--;) if (G.at[i][2] === r) arch(i); g.lineTo(40, y); g.closePath(); g.fill(); }
    for (const x of [172, 356, 644, 828]) g.solid(made('vessels pegs'), { x, y: G.two ? 88 : 92, s: 46, z: FRONT + 2, kz: 2.4 });
    g.fillStyle = mix(pal.tint, M.shell, .2); g.at(DEEP, FRONT - DEEP + 14); if (G.two) g.fillRect(40, G.floors[0], 920, 12);
    for (let i = 0; i < N; i++) {      // the block under a jar, what lies on the wall behind it, and the jar
      const [x, y] = G.at[i]; g.fillStyle = mix(pal.bg, pal.tint, .55); g.at(DEEP, -DEEP - 1); g.fillRect(x - G.P / 2 + 3, y - G.P + 3, G.P - 6, G.P - 6); g.at();
      if (s.sel >= 0 && pours(s, s.sel, i)) g.solid(made('vessels halo'), { x, y: y - G.P - G.H * .6, s: G.H * .9, z: DEEP + 3, color: mix(pal.tint, M.shell, .35), glow: .55 }); if (!away(s, i, v, now)) this.jar3(g, s, i, pal, L, v, now);
    }
    this.disc3(g, s, pal, L);
  },
  jar3(g, s, i, pal, L, v, now) {
    const G = geom(s.j.length), { R, H } = G, p = pose(s, i, v, now), z = MID + p.z * 92, o = { x: p.x, y: p.y, z, s: H, kz: THIN, turn: -p.f }, up = Math.cos(p.f), at = (x, y) => [p.x + (x * Math.cos(p.f) + y * Math.sin(p.f)) * H, p.y + (x * Math.sin(p.f) - y * Math.cos(p.f)) * H], n = ' ' + G.name, l = seen(s, i, v, now), w = Math.round(rough(i, v, now) * 7);
    if (Math.abs(p.f) < .5) g.solid(made('vessels shade'), { x: p.x + 14 + p.z * 26, y: p.y - H * .5 + 10 + p.z * 20, s: H * (1.12 + p.z * .2), z: DEEP + 2, color: M.bitumen });
    g.solid(made('vessels jar' + n), { ...o, color: L.stone, rim: s.sel === i ? M.gold : L.band }); g.solid(made('vessels glass' + n), { ...o, color: L.glass, rim: L.glass }); let sum = 0, lo = -9; const q = h => Math.round(clamp((h - .6 * up + .8) / 1.6) * 1023);
    l.forEach(([c, m], k) => { sum += m; const h = level(R, p.f, sum), top = k === l.length - 1 ? 1 : 0; g.solid(made('vessels brew' + n), { ...o, color: LIQUIDS[c][0], glow: ((q(lo) * 1024 + q(h)) * 8 + w) * 2 + top }); if (up > .5) g.solid(made('vessels halo'), { x: p.x + 6, y: p.y - (sum - m / 2) / CAP * H, s: H * (.24 + .12 * m), z: DEEP + 3 + k * .2, color: LIQUIDS[c][0], glow: 1 - p.z * .6 }); lo = h; });
    const full4 = full(s.j[i]), last = (v?.go || []).filter(r => r.b === i).pop(), t = last && !v.calm ? now - last.t0 - COME - last.flow - 40 : 1e4; if (full4 && t > 0 || s.f === i) { const e = full4 ? settle(clamp(t / 260)) : 1, [x, y] = at(0, LIP + (1 - e) * .22); g.solid(made(full4 ? 'vessels lid' : 'vessels clay'), { x, y, z: z + (1 - e) * 40, s: R * H, kz: THIN, turn: -p.f, color: full4 ? M.gold : L.clay, rim: full4 ? M.lapis : L.clay2, glow: full4 ? .09 : .02 }); }
  },
  /** The bronze disc that takes a pour back. */
  disc3(g, s, pal, L) { const [x, y, r] = DISC, on = !!s.u; g.fillStyle = L.wall; g.at(FRONT, 10); disc(g, x, y, r + 8, mix(pal.tint, M.bitumen, .35)); g.at(FRONT + 10, 12); disc(g, x, y, r, on ? L.bronze : mix(L.bronze, M.bitumen, .55)); g.at(FRONT + 22, 7); this.arrow(g, x, y, r, on ? mix(M.gold, M.shell, .2) : mix(L.bronze, M.bitumen, .25)); g.at(); },
  over3(g, s, pal, v, now) {
    const G = geom(s.j.length), L = look(pal), D = G.r * .30; for (let i = 0; i < s.j.length; i++) if (away(s, i, v, now)) this.jar3(g, s, i, pal, L, v, now);
    for (const q of streams(s, v, now)) {
      const z0 = MID + NEAR * 92, z1 = MID, all = q.end - q.top, zz = y => lerp(z0, z1, clamp((y - q.top) / all)), dy = q.y1 - q.y0, dz = zz(q.y1) - zz(q.y0), len = Math.hypot(dy, dz), w = D * q.w; g.solid(made('vessels stream'), { x: q.x, y: q.y0, z: zz(q.y0), s: w, kz: len / w, tilt: Math.atan2(dy, dz), color: LIQUIDS[q.c][0], glow: len / w });
      if (q.y1 > q.end - 6) for (let k = 0; k < 3; k++) { const t = ((now - q.r.t0) / 170 + k / 3) % 1, a = k * 2.4 + Math.floor((now - q.r.t0) / 170 + k / 3) * 1.9; g.solid('bead', { x: q.x + Math.cos(a) * t * G.r * .55, y: q.end - (t * (1 - t)) * 4 * H4 * G.H, z: MID + 14 + Math.sin(a) * t * G.r * .3, s: G.r * .16 * (1 - t * .5), color: LIQUIDS[q.c][0] }); }
    }
  },

  act(s, a, ctx) {
    const { v, now } = ctx, no = i => { if (i >= 0) { v.no = { i, t0: now }; until(v, now + 340); } ctx.sound('no'); return false; };
    if (a.type === 'key') return a.key === 'z' && this.back(s, ctx);
    const pick = i => { s.sel = i; until(v, now + 300); ctx.sound('tick'); return true; };
    const go = i => {
      const n = pours(s, s.sel, i), from = s.sel; if (!n) return s.j[i] && !full(s.j[i]) && i !== s.f ? pick(i) : no(from);
      const before = { ...s, j: s.j.slice() }; pour(s, from, i, n); s.u = (s.u + from + i + n).slice(-300); s.sel = -1; send(s, v, now, from, i, n, before); ctx.sound(full(s.j[i]) ? 'clear' : 'drop'); return true;
    };
    if (a.type === 'drag') {      // a jar can be carried to another as well
      const i = under(s, a.x, a.y); if (a.phase === 'start') { const k = under(s, a.x0, a.y0); v.held = -1; if (!(k >= 0) || !s.j[k] || full(s.j[k]) || k === s.f) return false; v.held = k; if (s.sel === k) return false; return pick(k); }
      if (a.phase !== 'end' || !(v.held >= 0) || s.sel !== v.held) return false; v.held = -1; return i >= 0 && i !== s.sel ? go(i) : false;
    }
    if (a.type !== 'tap') return false; const at = a.slot ? +a.slot.slice(1) - 1 : under(s, a.x, a.y); if (at === 'back') return this.back(s, ctx); if (!(at >= 0) || !(at < s.j.length)) return false;
    if (s.sel < 0) return !s.j[at] || full(s.j[at]) || at === s.f ? no(at) : pick(at); if (at === s.sel) return pick(-1); return go(at);
  },
  back(s, ctx) {
    const { v, now } = ctx; if (!s.u) { ctx.sound('no'); return false; } const [a, b, n] = [...s.u.slice(-3)].map(Number); s.u = s.u.slice(0, -3); s.sel = -1; const before = { ...s, j: s.j.slice() }, c = topOf(s.j[b]); s.j[b] = s.j[b].slice(0, -n); s.j[a] += c.repeat(n); send(s, v, now, b, a, n, before); ctx.sound('turn'); return true;
  },
  status(s) { return won(s) ? 'won' : null; },

  boon(s, id, ctx) {
    const i = +id.slice(1) - 1, was = s.j.slice(), clay = s.f, t = sorted(s, i); if (!t) return 'Every jar holds one thing already.';
    Object.assign(s, { j: t.s.j, f: t.s.f, sel: -1, u: '' }); if (ctx?.v) { ctx.v.go = []; ctx.v.mix = { t0: ctx.now, j: was, to: s.j.slice() }; until(ctx.v, ctx.now + 1700); } ctx?.sound?.('drop');
    const what = `${t.at === i ? 'the jar' : 'the jar beside it'} fills with ${nameOf(t.c)}`, open = clay >= 0 && s.f < 0 ? 'The clay breaks, and ' : ''; return (open + what).replace(/^./, x => x.toUpperCase()) + (won(s) ? ', and now every jar holds one thing.' : t.more ? ', and so does the next with its own.' : '.');
  },
  stake(s, id) {
    const i = +id.slice(1) - 1, t = sorted(s, i); if (!t) return 'nothing changes, because every jar holds one thing'; const end = won(t.s) ? ', and that finishes the board' : '';
    return (t.at === i ? `${s.f === i ? 'the clay breaks and ' : ''}this jar fills with ${nameOf(t.c)}` : `another jar fills with ${nameOf(t.c)}`) + end;
  },
  auto(s) {
    const m = next(s); if (!m) return s.sel >= 0 ? { type: 'tap', slot: 'j' + (s.sel + 1) } : s.u ? { type: 'key', key: 'z' } : null; const [a, b] = m, id = i => 'j' + (i + 1);
    return s.sel === a ? { type: 'tap', slot: id(b) } : { type: 'tap', slot: id(a), to: id(b) };
  },
};
