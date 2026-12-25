// Sculptor E: number stones (sudoku) and a city of brick (towers). All of it is made here, at load; the numbers come from the letters of glyphs.js.
import * as THREE from 'three';
import { solidGeometry } from './carve.js';
import { GLYPHS } from './glyphs.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- making shapes ---------- */
function geo(pos, idx, ao) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); return g;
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
const NUMBERS = [...'123456789'].map(c => {
  const { w, p } = GLYPHS.g[c], k = .96, all = outline(p.map(({ o }) => { const [a, z] = [o[0], o[o.length - 1]]; return thin((a[0] === z[0] && a[1] === z[1] ? o.slice(1) : o).map(([x, y]) => [(x - w / 2) * k, (y - 306) * k]), 1.1); }));
  const up = l => l.map(([x, y]) => [x, -y]); return { outer: all.filter(l => area(l) > 0).map(up), holes: all.filter(l => area(l) < 0).map(up) };
});
const slab = (outer, holes, t, bevel) => solidGeometry({ outer, holes, x: 0, y: 0, t }, bevel);
const within = (h, r, n = 5) => { const o = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, c = (q + .5) * Math.PI / 2; o.push([sqrt(2) * cos(c) * (h - r) + r * cos(a), sqrt(2) * sin(c) * (h - r) + r * sin(a)]); } return o; };

function numbers(pool) {
  // the bed of a cell: a shallow tray with a worn lip
  pool.model('sudoku seat', { color: round([[.45, .07, .05, .5], [.43, .06, .046, .8], [.4, .05, .046]]), rim: round([[.5, .1, 0, .4], [.5, .1, .07, .9], [.492, .095, .09], [.478, .088, .096], [.462, .08, .09, .9], [.452, .072, .06, .55], [.448, .07, .044, .4]], 5, true) });
  pool.model('sudoku floor', round([[.4, .05, 0], [.2, .05, 0]]));
  const lip = round([[.462, .085, 0, .35], [.468, .09, .02, .8], [.468, .09, .108], [.462, .086, .122], [.45, .078, .128], [.44, .072, .128, .8]], 5, true);
  NUMBERS.forEach(({ outer, holes }, i) => {
    // raised, as it lies on a stone of yours
    pool.model('sudoku ' + (i + 1), slab(outer[0], holes, 52, 13));
    // cut right through a slab, down to the dark
    const top = slab(within(441, 72), outer, 150, 15), isle = holes.map(h => slab(h, [], 150, 13)); pool.model('sudoku cut' + (i + 1), { color: merge(top, lip, isle) });
  });
  // a stone of yours: round and full, in a collar
  pool.model('sudoku stone', {
    color: round([[.385, .2, 0, .3], [.402, .212, .05, .7], [.402, .212, .1], [.392, .205, .13], [.37, .19, .15], [.34, .17, .16], [.33, .164, .16, .8], [.322, .158, .152, .5], [.314, .152, .152, .5], [.306, .147, .16, .85], [.29, .138, .166], [.2, .1, .17, 1, .172]], 6),
    rim: round([[.43, .235, 0, .35], [.44, .24, .02, .8], [.438, .239, .05], [.426, .23, .064], [.41, .22, .062, .8], [.398, .21, .04, .4]], 6, true),
  }, { color: round([[.402, .212, 0, .4], [.402, .212, .1], [.37, .19, .15], [.2, .1, .17, 1, .172]], 3), rim: round([[.44, .24, 0, .4], [.436, .238, .06], [.4, .21, .05, .5]], 3, true) });
}

export function sculpt(pool) { numbers(pool); }
