// The pieces of chess, Ur, tic-tac-toe, reversi, four in a row and mancala.
// They are modelled as clay in tools/sculpt-a/models.cpp, baked into baked-a.js, and unpacked here.
//
//   pawn rook knight bishop queen king   color, rim (trim). Stand on z = 0, face the viewer.
//   cross coil                           the reed cross and the rope ring. color, rim (bindings)
//   coin                                 reversi: color above, rim below, turns about its middle (z = 0)
//   token ringed                         discs with five dots, or ring and boss. color, rim (inlay)
//   die                                  a tetrahedron about its middle, corners half a unit away; rim is the two pale tips
//   pebble bowl bloom                    a seed about its middle; the side of a pit, .22 deep; a rosette
import * as THREE from 'three';

const PAINT = ['color', 'rim', '#ece4d3', '#17120f', '#dda53a', '#24499f', '#bb3b25'];

export async function sculptA(pool) {
  const b = (await import('./baked-a.js')).default, n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  const d = new Uint8Array(await new Response(new Blob([new Uint8Array(b, 4 + n)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  let o = 0; const u = () => { let x = 0, s = 0, c; do { c = d[o++]; x |= (c & 127) << s; s += 7; } while (c > 127); return x; }, z = () => { const x = u(); return (x >>> 1) ^ -(x & 1); };
  const mesh = (nv, nt) => {
    const I = new (nv > 65535 ? Uint32Array : Uint16Array)(nt * 3), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv);
    for (let i = 0, hi = 0; i < nt * 3; i++) { const v = I[i] = hi - z(); if (v >= hi) hi = v + 1; }
    for (let c = 0; c < 3; c++) for (let i = 0, x = 0; i < nv; i++) P[i * 3 + c] = (x += z()) / 4096;
    for (let c = 0; c < 2; c++) for (let i = 0, x = 0; i < nv; i++) N[i * 3 + c] = (x += z()) / 255;
    for (let i = 0; i < nv; i++) { let x = N[i * 3], y = N[i * 3 + 1]; const w = 1 - Math.abs(x) - Math.abs(y); if (w < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const l = Math.hypot(x, y, w); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = w / l; }
    for (let i = 0, x = 0; i < nv; i++) A[i] = (x += z()) / 63;
    const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); return g;
  };
  for (const [name, ...lods] of head) { const [hi, low] = lods.map(l => Object.fromEntries(l.map(([m, nv, nt]) => [PAINT[m], mesh(nv, nt)]))); pool.model(name, hi, low); }
}
