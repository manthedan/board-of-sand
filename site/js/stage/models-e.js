// Sculptor E: number stones (sudoku) and a city of brick (towers). All of it is made here, at load; the numbers come from the letters of glyphs.js.
import * as THREE from 'three';
import { solidGeometry } from './carve.js';
import { GLYPHS } from './glyphs.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- making shapes ---------- */
function geo(pos, idx, ao) {
  const P = new Float32Array(pos), N = new Float32Array(P.length), g = new THREE.BufferGeometry();
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const l = 1 / (sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1); N[i] *= l; N[i + 1] *= l; N[i + 2] *= l; }
  for (const [name, a, size] of [['position', P, 3], ['normal', N, 3], ['ao', new Float32Array(ao), 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size)); return g.setIndex(idx);
}
function merge(...list) {
  const L = list.flat(), n = L.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), idx = []; let v = 0;
  for (const { attributes: A, index } of L) { pos.set(A.position.array, v * 3); nor.set(A.normal.array, v * 3); ao.set(A.ao.array, v); for (const i of index.array) idx.push(i + v); v += A.position.count; }
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['ao', ao, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size)); return g.setIndex(idx);
}
/** Round a square of half-width h with corners of radius r, once for every point [h, r, z, ao] of a profile from the outside in; closed in the middle unless `open`. */
function round(prof, seg = 5, open = false) {
  const pos = [], ao = [], idx = [], U = 4 * (seg + 1);
  for (const [h, r, z, o = 1] of prof) for (let q = 0; q < 4; q++) for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * Math.PI / 2, c = q * Math.PI / 2 + Math.PI / 4; pos.push(sqrt(2) * cos(c) * (h - r) + r * cos(a), sqrt(2) * sin(c) * (h - r) + r * sin(a), z); ao.push(o); }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < U; i++) { const a = j * U + i, b = j * U + (i + 1) % U; idx.push(a, b, a + U, b, b + U, a + U); }
  if (!open) { const l = prof.length - 1, m = pos.length / 3; pos.push(0, 0, prof[l][4] ?? prof[l][2]); ao.push(prof[l][3] ?? 1); for (let i = 0; i < U; i++) idx.push(l * U + i, l * U + (i + 1) % U, m); }
  return geo(pos, idx, ao);
}

/* ---------- numbers ---------- */
const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
/** How often the pieces go round a point. */
const turns = (E, x, y) => { let n = 0; for (const [a, b] of E) if ((a[1] > y) !== (b[1] > y)) { const s = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]); if (b[1] > a[1] ? s > 0 : s < 0) n += b[1] > a[1] ? 1 : -1; } return n; };
/** The letters are drawn in strokes that run over each other. This is the one line around all of them, and one around each hole: every edge is cut where it meets another, and stays if there is letter on only one side of it. */
function outline(parts) {
  const from = new Map(), key = q => Math.round(q[0] * 16) + ',' + Math.round(q[1] * 16), P = parts.map((p, k) => { p = p.map(([x, y]) => [x + .37 * k, y + .29 * k]); if (area(p) < 0) p.reverse(); return p.map((a, i) => { const b = p[(i + 1) % p.length]; return [a, b, min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])]; }); }), E = P.flat();
  for (const p of P) {
    let on = null; for (const e of p) {
      const [a, b, x0, x1, y0, y1] = e, ux = b[0] - a[0], uy = b[1] - a[1], cut = [0, 1];
      for (const f of E) { if (f === e || f[2] > x1 || f[3] < x0 || f[4] > y1 || f[5] < y0) continue; const [c, d] = f, vx = d[0] - c[0], vy = d[1] - c[1], D = ux * vy - uy * vx; if (abs(D) < 1e-9) continue; const t = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / D, u = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / D; if (t > 1e-6 && t < 1 - 1e-6 && u >= 0 && u <= 1) cut.push(t); }
      cut.sort((x, y) => x - y); const at = t => [a[0] + ux * t, a[1] + uy * t], k = .12 / hypot(ux, uy);
      for (let j = 0; j < cut.length - 1; j++) { if (cut[j + 1] - cut[j] < 1e-6) continue; if (j || on === null) { const [x, y] = at((cut[j] + cut[j + 1]) / 2); on = !!turns(E, x - uy * k, y + ux * k) !== !!turns(E, x + uy * k, y - ux * k); } if (on) from.set(key(at(cut[j])), at(cut[j + 1])); }      // between two crossings nothing changes
    }
  }
  const out = []; while (from.size) { const l = []; let k = from.keys().next().value; while (from.has(k)) { const q = from.get(k); from.delete(k); l.push(q); k = key(q); } if (abs(area(l)) > 300) out.push(l); } return out;
}
/** As few points as will do. */
function thin(p, e) {
  const go = (a, b) => { let m = 0, at = 0; const [x, y] = p[a], [u, v] = p[b % p.length], l = hypot(u - x, v - y) || 1; for (let i = a + 1; i < b; i++) { const d = l < 2 ? hypot(p[i][0] - x, p[i][1] - y) : abs((p[i][0] - x) * (v - y) - (p[i][1] - y) * (u - x)) / l; if (d > m) { m = d; at = i; } } return m > e ? [...go(a, at), ...go(at, b)] : [p[a]]; };
  const h = p.length >> 1; return [...go(0, h), ...go(h, p.length)];
}
const number = c => {
  const { w, p } = GLYPHS.g[c], k = .96, all = outline(p.map(({ o }) => { const [a, z] = [o[0], o[o.length - 1]]; return thin((a[0] === z[0] && a[1] === z[1] ? o.slice(1) : o).map(([x, y]) => [(x - w / 2) * k, (y - 306) * k]), 1.8); }));
  const up = l => l.map(([x, y]) => [x, -y]); return { outer: all.filter(l => area(l) > 0).map(up), holes: all.filter(l => area(l) < 0).map(up) };
};
const slab = (outer, holes, t, bevel) => solidGeometry({ outer, holes, x: 0, y: 0, t }, bevel);
const within = (h, r, n = 5) => { const o = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, c = (q + .5) * Math.PI / 2; o.push([sqrt(2) * cos(c) * (h - r) + r * cos(a), sqrt(2) * sin(c) * (h - r) + r * sin(a)]); } return o; };

const rest = () => new Promise(ok => setTimeout(ok));      // let the picture move in between
async function numbers(pool) {
  // the bed of a cell: a shallow tray with a worn lip
  pool.model('sudoku seat', { color: round([[.45, .07, .05, .5], [.43, .06, .046, .8], [.4, .05, .046]]), rim: round([[.5, .1, 0, .4], [.5, .1, .07, .9], [.492, .095, .09], [.478, .088, .096], [.462, .08, .09, .9], [.452, .072, .06, .55], [.448, .07, .044, .4]], 5, true) });
  pool.model('sudoku floor', round([[.4, .05, 0], [.2, .05, 0]]));
  const lip = round([[.462, .085, 0, .35], [.468, .09, .02, .8], [.468, .09, .108], [.462, .086, .122], [.45, .078, .128], [.44, .072, .128, .8]], 5, true);
  for (let i = 0; i < 9; i++) {
    if (i % 3 === 0) await rest(); const { outer, holes } = number(String(i + 1));
    // raised, as it lies on a stone of yours
    pool.model('sudoku ' + (i + 1), slab(outer[0], holes, 52, 13));
    // cut right through a slab, down to the dark
    const top = slab(within(441, 72), outer, 150, 15), isle = holes.map(h => slab(h, [], 150, 13)); pool.model('sudoku cut' + (i + 1), { color: merge(top, lip, isle) });
  }
  // a stone of yours: round and full, in a collar
  pool.model('sudoku stone', {
    color: round([[.385, .2, 0, .3], [.402, .212, .05, .7], [.402, .212, .1], [.392, .205, .13], [.37, .19, .15], [.34, .17, .16], [.33, .164, .16, .8], [.322, .158, .152, .5], [.314, .152, .152, .5], [.306, .147, .16, .85], [.29, .138, .166], [.2, .1, .17, 1, .172]], 6),
    rim: round([[.43, .235, 0, .35], [.44, .24, .02, .8], [.438, .239, .05], [.426, .23, .064], [.41, .22, .062, .8], [.398, .21, .04, .4]], 6, true),
  }, { color: round([[.402, .212, 0, .4], [.402, .212, .1], [.37, .19, .15], [.2, .1, .17, 1, .172]], 3), rim: round([[.44, .24, 0, .4], [.436, .238, .06], [.4, .21, .05, .5]], 3, true) });
}

/* ---------- a city of brick ---------- */
/** Walls between lines of equally many points [x, y, z, ao], every face for itself so that its edges stay sharp; `lid` closes the last line (it must be convex). */
function walls(rings, lid = false, [pos, ao, idx] = [[], [], []]) {
  const put = q => { pos.push(q[0], q[1], q[2]); ao.push(q[3] ?? 1); return ao.length - 1; }, n = rings[0].length;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = put(rings[j][i]), b = put(rings[j][k]), c = put(rings[j + 1][k]), d = put(rings[j + 1][i]); idx.push(a, b, c, a, c, d); }
  if (lid) { const l = rings[rings.length - 1].map(put); for (let i = 1; i < n - 1; i++) idx.push(l[0], l[i], l[i + 1]); }
  return geo(pos, idx, ao);
}
const sq = (h, z, o = 1, x = 0, y = 0, w = h) => [[x - h, y - w, z, o], [x + h, y - w, z, o], [x + h, y + w, z, o], [x - h, y + w, z, o]];
/** Bricks with worn edges, the same ones along all four sides, in one piece: middle x, y, half the size, from z to z + t. */
function bricks(list) {
  const to = [[], [], []], turned = (l, q) => { for (const p of l) for (let k = 0; k < q; k++) { const x = p[0]; p[0] = -p[1]; p[1] = x; } return l; };
  for (let q = 0; q < 4; q++) for (const [x, y, h, w, z, t, b] of list(q)) walls([turned(sq(h, z, .45, x, y, w), q), turned(sq(h, z + t - b, .95, x, y, w), q), turned(sq(h - b, z + t, 1, x, y, w - b), q)], true, to);
  return geo(to[0], to[2], to[1]);
}
/** The same thing on all four sides. */
const sides = make => [0, 1, 2, 3].flatMap(q => { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; return make(q).map(g => { const P = g.attributes.position.array, N = g.attributes.normal.array; for (const a of [P, N]) for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1]; a[i] = x * c - y * s; a[i + 1] = x * s + y * c; } return g; }); });
const NICHE = [-.36, -.18, 0, .18, .36], HALF = [.045, .045, .066, .045, .045];
/** The line of a wall with its niches, h from the middle, the niches d deep. */
function front(h, d, z, o, deep) {
  const side = []; side.push([-h, -h, z, o]); NICHE.forEach((m, i) => { const w = HALF[i]; side.push([m - w, -h, z, o], [m - w + .008, -h + d, z, deep], [m + w - .008, -h + d, z, deep], [m + w, -h, z, o]); });
  return [0, 1, 2, 3].flatMap(q => { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; return side.map(([x, y, a, b]) => [x * c - y * s, x * s + y * c, a, b]); });
}
function city(pool) {
  // bare ground: a pavement in a kerb of bricks
  const kerb = bricks(q => [...NICHE, .45].map((x, i) => [x - .045 + .009 * (q & 1), -.466, .041, .02, .012, .03 + .006 * ((i * 7 + q * 3) % 3), .006]));
  pool.model('towers plot', { color: walls([sq(.492, 0, .4), sq(.49, .012, .8), sq(.486, .016, .7), sq(.44, .018, .8), sq(.43, .024, .95), sq(.3, .026)], true), rim: kerb },
    { color: walls([sq(.492, 0, .4), sq(.486, .016, .8), sq(.43, .024)], true), rim: walls([sq(.488, .01, .5), sq(.484, .042), sq(.45, .042), sq(.446, .016, .5)]) });
  // one storey, one high: a foot, a wall that leans in, with niches and buttresses, and a band of glazed brick
  const foot = [sq(.5, 0, .35), sq(.498, .08, .8), sq(.486, .13, .75)], band = [sq(.47, .74, .4), sq(.488, .78, .7), sq(.492, .83), sq(.492, .92), sq(.484, .985), sq(.47, 1)], deck = z => walls([sq(.472, z, .95), sq(.4, z, .62)], true);
  pool.model('towers storey', { color: merge(walls(foot), walls([front(.482, .024, .12, .5, .3), front(.476, .024, .34, .95, .55), front(.468, .024, .76, .85, .35)]), deck(.99)), rim: walls(band) },
    { color: merge(walls([sq(.5, 0, .35), sq(.486, .13, .75)]), walls([front(.482, .024, .12, .6, .3), front(.468, .024, .76, .85, .45)]), deck(.99)), rim: walls([sq(.47, .74, .5), sq(.492, .83), sq(.488, .97), sq(.47, 1)]) });
  // the slits in the niches, and the gate in the middle
  const slit = (x, h, a, b) => geo([x - h, -.4575 - .003, a, x + h, -.4575 - .003, a, x + h, -.4575 + .004, b, x, -.4575 + .006, b + .09, x - h, -.4575 + .004, b], [0, 1, 2, 0, 2, 4, 4, 2, 3], [1, 1, 1, 1, 1]);
  pool.model('towers windows', merge(sides(() => NICHE.map((x, i) => (i === 2 ? slit(x, .036, .15, .5) : slit(x, .017, .32, .56))))));
  // the parapet: a low wall and stepped merlons
  const merlons = () => [-.36, -.216, -.072, .072, .216, .36].flatMap(x => [[x, -.456, .046, .018, .028, .03, .004], [x, -.456, .023, .016, .058, .026, .004]]).concat([[-.456, -.456, .024, .024, .028, .066, .005]]);
  pool.model('towers crown', { rim: walls([sq(.478, -.006, .5), sq(.476, .03), sq(.436, .03), sq(.436, -.006, .5)]), color: bricks(merlons) },
    { rim: walls([sq(.478, -.006, .5), sq(.476, .03), sq(.436, .03), sq(.436, -.006, .5)]), color: bricks(() => [-.456, -.325, -.195, -.065, .065, .195, .325].map(x => [x, -.456, .034, .018, .028, .046, .006])) });
  // four horns at the corners of a tower that will not move
  const horn = [[.034, 0, 0, .5], [.036, .04, 0], [.031, .09, .004], [.024, .14, .016], [.013, .18, .034], [.003, .205, .052]];
  pool.model('towers horns', merge(sides(() => [round(horn.map(([h, z, , o]) => [h, h * .8, z, o]), 2)].map(g => { const P = g.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const z = P[i + 2], k = z > .09 ? ((z - .09) / .115) ** 2 * .05 : 0; P[i] -= .455 + k; P[i + 1] -= .455 + k; } g.computeVertexNormals(); return g; }))));
  // the clay on which a number of the wall is written
  pool.model('towers tablet', { color: round([[.42, .13, .06, .6], [.42, .13, .13, .9], [.4, .12, .165], [.2, .06, .17]], 4), rim: round([[.5, .16, 0, .4], [.5, .16, .1, .9], [.485, .15, .125], [.455, .135, .125, .8], [.43, .13, .08, .4]], 4, true) });
}

export async function sculpt(pool) { city(pool); await numbers(pool); }
