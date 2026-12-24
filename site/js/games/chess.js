// Chess, dealt from late positions. You are White (pal.me) and move up the board.
// Left out on purpose, because no game starts from the opening: castling and en passant.
// A pawn that reaches the far side always becomes a queen.
// House rule to keep games short: a bare enemy king also loses while you hold a rook or queen.
import { Rng, grid, tray, tile, disc, line, poly, mix, shade, lab, fine, fade, clamp, ss, M } from '../lib.js';

/* ---------- engine: 0x88 board, alpha-beta, limited by nodes so that it is deterministic ---------- */
// pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; negative for the enemy. Row 0 is the far side.
const bd = new Int8Array(128), kg = [0, 0], cnt = [0, 0], heavy = [0, 0];   // index 0 = White, 1 = the enemy
const MATE = 30000, BARE = 20000, PLY = 48;
const KN = [-33, -31, -18, -14, 14, 18, 31, 33], RAY = [-16, 16, -1, 1, -17, -15, 15, 17];
const PH = [0, 0, 1, 1, 2, 4, 0], CHR = ' PNBRQK';
let mg = 0, eg = 0, ph = 0, h1 = 0, h2 = 0;
const Z1 = new Int32Array(13 * 128), Z2 = new Int32Array(13 * 128), T1 = 0x5bd1e995, T2 = 0x1b873593;
const VM = new Int16Array(13 * 128), VE = new Int16Array(13 * 128);
{
  const r = new Rng('chess');
  for (let i = 0; i < Z1.length; i++) { Z1[i] = r.f() * 4294967296 | 0; Z2[i] = r.f() * 4294967296 | 0; }
  for (let p = 1; p < 7; p++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const c = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)), a = 6 - y, mid = x > 1 && x < 6 ? 1 : 0;
    const [m, e] = [0,
      [95 + a * 4 + (mid ? 6 * Math.min(a, 3) : 0) - (x > 4 && a > 0 ? 8 : 0), 105 + a * a * 5],
      [298 + 15 * c, 285 + 14 * c], [318 + 9 * c, 312 + 8 * c], [480 + (y === 1 ? 22 : 0) + mid * 6, 510 + (y === 1 ? 10 : 0)],
      [940 + 4 * c, 950 + 9 * c], [(y === 7 ? 18 : -14 * a) - 12 * c + (x === 6 || x === 1 || x === 2 ? 22 : 0), 15 * c]][p];
    VM[p * 128 + y * 16 + x] = m; VE[p * 128 + y * 16 + x] = e;
    VM[(p + 6) * 128 + (7 - y) * 16 + x] = -m; VE[(p + 6) * 128 + (7 - y) * 16 + x] = -e;
  }
}
const put = (sq, p) => {
  bd[sq] = p; const i = (p > 0 ? p : 6 - p) * 128 + sq, w = p > 0 ? 0 : 1, a = p > 0 ? p : -p;
  mg += VM[i]; eg += VE[i]; ph += PH[a]; h1 ^= Z1[i]; h2 ^= Z2[i];
  if (a === 6) kg[w] = sq; else { cnt[w]++; if (a > 3) heavy[w]++; }
};
const lift = sq => {
  const p = bd[sq], i = (p > 0 ? p : 6 - p) * 128 + sq, w = p > 0 ? 0 : 1, a = p > 0 ? p : -p;
  bd[sq] = 0; mg -= VM[i]; eg -= VE[i]; ph -= PH[a]; h1 ^= Z1[i]; h2 ^= Z2[i];
  if (a !== 6) { cnt[w]--; if (a > 3) heavy[w]--; }
};
const clear = () => { bd.fill(0); mg = eg = ph = h1 = h2 = 0; cnt[0] = cnt[1] = heavy[0] = heavy[1] = 0; };

/** Is square q attacked by side w (0 White, 1 the enemy)? With a list, collects every attacker instead. */
function hit(q, w, list) {
  const s = w ? -1 : 1, pw = q + (w ? -16 : 16);      // White pawns capture upwards, so they attack from below
  for (let i = 0; i < 8; i++) { const t = q + KN[i]; if (!(t & 136) && bd[t] === 2 * s) { if (!list) return true; list.push(t); } }
  for (let t = pw - 1; t < pw + 2; t += 2) if (!(t & 136) && bd[t] === s) { if (!list) return true; list.push(t); }
  for (let i = 0; i < 8; i++) {
    const d = RAY[i]; let t = q + d, near = true;
    while (!(t & 136)) {
      const p = bd[t] * s;
      if (bd[t]) { if (p === 5 || p === (i < 4 ? 4 : 3) || (near && p === 6)) { if (!list) return true; list.push(t); } break; }
      t += d; near = false;
    }
  }
  return !!list && list.length > 0;
}
const mvs = new Int32Array(PLY * 256), ord = new Int32Array(PLY * 256), end = new Int32Array(PLY + 1);
const hist = new Int32Array(2 * 128 * 128), k1 = new Int32Array(PLY + 1), k2 = new Int32Array(PLY + 1);
/** Pseudo-legal moves for side w into row `ply`. A move is from | to << 7. Kings are never targets. */
function gen(w, ply, caps, first) {
  const s = w ? -1 : 1; let n = ply * 256;
  const add = (f, t) => {
    const m = f | t << 7, c = bd[t] * -s, p = bd[f] * s, up = p === 1 && (t >> 4) === (w ? 7 : 0);
    mvs[n] = m;
    ord[n++] = m === first ? 1e9 : c || up ? 1e8 + (c + (up ? 5 : 0)) * 100 - p : m === k1[ply] ? 9e7 : m === k2[ply] ? 8e7 : hist[w << 14 | f << 7 | t];
  };
  for (let y = 0; y < 128; y += 16) for (let f = y; f < y + 8; f++) {
    const p = bd[f] * s;
    if (p <= 0) continue;
    if (p === 1) {
      const d = w ? 16 : -16, t = f + d;
      if (t & 136) continue;
      if (!bd[t] && (!caps || (t >> 4) === (w ? 7 : 0))) { add(f, t); if (!caps && (f >> 4) === (w ? 1 : 6) && !bd[t + d]) add(f, t + d); }
      for (let e = -1; e < 2; e += 2) { const q = t + e; if (!(q & 136)) { const c = bd[q] * -s; if (c > 0 && c < 6) add(f, q); } }
    } else {
      const step = p === 2 || p === 6, D = p === 2 ? KN : RAY, a = p === 3 ? 4 : 0, b = p === 4 ? 4 : 8;
      for (let i = a; i < b; i++) {
        let t = f + D[i];
        while (!(t & 136)) {
          const c = bd[t] * -s;
          if (c) { if (c > 0 && c < 6) add(f, t); break; }
          if (!caps) add(f, t);
          if (step) break;
          t += D[i];
        }
      }
    }
  }
  end[ply] = n;
}
const uc = new Int8Array(PLY + 2), up = new Int8Array(PLY + 2);
function make(m, ply) {
  const f = m & 127, t = m >> 7, p = up[ply] = bd[f];
  if ((uc[ply] = bd[t])) lift(t);
  lift(f); put(t, p === 1 && t < 16 ? 5 : p === -1 && t > 111 ? -5 : p);
}
function undo(m, ply) {
  const t = m >> 7;
  lift(t); put(m & 127, up[ply]);
  if (uc[ply]) put(t, uc[ply]);
}
/** Brings the best remaining move of row `ply` to place i. */
function pick(i, ply) {
  let b = i;
  for (let j = i + 1; j < end[ply]; j++) if (ord[j] > ord[b]) b = j;
  const m = mvs[b];
  if (b !== i) { const o = ord[b]; mvs[b] = mvs[i]; ord[b] = ord[i]; mvs[i] = m; ord[i] = o; }
  return m;
}
const VAL = [0, 100, 300, 320, 500, 950, 0];
function evaluate(w) {
  const q = ph > 24 ? 24 : ph;
  let v = (mg * q + eg * (24 - q)) / 24;
  if (ph < 14 && (v > 250 || v < -250)) {            // when ahead: walk your king up and drive the other to the edge
    const k = v > 0 ? kg[1] : kg[0], o = v > 0 ? kg[0] : kg[1], y = k >> 4, x = k & 7;
    const far = Math.max(Math.abs(y - (o >> 4)), Math.abs(x - (o & 7)));
    const e = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)) * 14 + (Math.abs(x - 3.5) + Math.abs(y - 3.5)) * 6 + (8 - far) * 9;
    v += v > 0 ? e : -e;
  }
  return (w ? -v : v) + 8 | 0;
}
let nodes = 0, limit = 0, stop = false, past = [];
const TT = 1 << 15, tk = new Int32Array(TT), tl = new Int32Array(TT), tm = new Int32Array(TT), ts = new Int16Array(TT), td = new Int8Array(TT);
const path = new Int32Array(PLY + 1);
const key = w => (w ? h1 ^ T1 : h1);

function quiesce(w, al, be, ply) {
  if (++nodes > limit) { stop = true; return 0; }
  if (!cnt[1] && heavy[0]) return w ? ply - BARE : BARE - ply;
  const st = evaluate(w);
  if (st >= be || ply >= PLY - 1) return st;
  if (st > al) al = st;
  gen(w, ply, true, 0);
  for (let i = ply * 256; i < end[ply]; i++) {
    const m = pick(i, ply), c = bd[m >> 7];
    if (ord[i] < 1e8 + 500 && st + VAL[c < 0 ? -c : c] + 140 < al) continue;
    make(m, ply);
    if (!hit(kg[w], 1 - w)) {
      const v = -quiesce(1 - w, -be, -al, ply + 1);
      undo(m, ply);
      if (stop) return 0;
      if (v >= be) return v;
      if (v > al) al = v;
    } else undo(m, ply);
  }
  return al;
}
function search(w, depth, al, be, ply, canPass) {
  if (++nodes > limit) { stop = true; return 0; }
  if (!cnt[1] && heavy[0]) return w ? ply - BARE : BARE - ply;
  const k = path[ply] = key(w);
  for (let i = ply - 2; i >= 0; i -= 2) if (path[i] === k) return 0;
  if (ply < 9) for (let i = past.length - 1; i >= 0; i--) if (past[i] === k) return 0;
  const chk = hit(kg[w], 1 - w);
  if (chk && ply < 24) depth++;
  if (depth <= 0 || ply >= PLY - 1) return quiesce(w, al, be, ply);
  const h = k & (TT - 1); let first = 0;
  if (tk[h] === k && tl[h] === h2) {
    first = tm[h];
    const f = td[h] & 3, v = ts[h], near = v < BARE - 99 && v > 99 - BARE;
    if ((td[h] >> 2) >= depth && near && (f === 1 || (f === 2 && v >= be) || (f === 3 && v <= al))) return v;
  }
  if (canPass && !chk && depth > 2 && ph > 6 && cnt[w] > 3 && evaluate(w) >= be) {
    const v = -search(1 - w, depth - 3, -be, 1 - be, ply + 1, false);
    if (stop) return 0;
    if (v >= be && v < BARE - 99) return v;
  }
  gen(w, ply, false, first);
  const a0 = al; let best = -MATE - 1, bm = 0, n = 0;
  for (let i = ply * 256; i < end[ply]; i++) {
    const m = pick(i, ply), quiet = ord[i] < 1e8;
    make(m, ply);
    if (hit(kg[w], 1 - w)) { undo(m, ply); continue; }
    n++;
    let v;
    if (n === 1) v = -search(1 - w, depth - 1, -be, -al, ply + 1, true);
    else {
      const r = quiet && depth > 2 && n > 4 && !chk && !hit(kg[1 - w], w) ? (n > 12 ? 2 : 1) : 0;
      v = -search(1 - w, depth - 1 - r, -al - 1, -al, ply + 1, true);
      if (!stop && v > al && (r || v < be)) v = -search(1 - w, depth - 1, -be, -al, ply + 1, true);
    }
    undo(m, ply);
    if (stop) return 0;
    if (v > best) { best = v; bm = m; }
    if (v > al) al = v;
    if (al >= be) {
      if (quiet) { if (k1[ply] !== m) { k2[ply] = k1[ply]; k1[ply] = m; } hist[w << 14 | (m & 127) << 7 | m >> 7] += depth * depth; }
      break;
    }
  }
  if (!n) return chk ? ply - MATE : 0;
  tk[h] = k; tl[h] = h2; tm[h] = bm; ts[h] = best; td[h] = Math.min(depth, 30) << 2 | (best >= be ? 2 : best > a0 ? 1 : 3);
  return best;
}
/** Legal moves of side w on the loaded board. */
function legal(w) {
  const out = [];
  gen(w, 0, false, 0);
  for (let i = 0; i < end[0]; i++) { const m = pick(i, 0); make(m, 0); if (!hit(kg[w], 1 - w)) out.push(m); undo(m, 0); }
  return out;
}
/** Best move for side w: {m, v, d}. `fuzz` gives each move a private error, for weaker play. */
function think(w, maxNodes, maxDepth = 40, fuzz = null) {
  tk.fill(0); tl.fill(0); td.fill(0); hist.fill(0); k1.fill(0); k2.fill(0);
  const ms = legal(w), err = ms.map(() => (fuzz ? fuzz() : 0));
  let top = { m: ms[0] || 0, v: 0, d: 0 };
  if (ms.length < 2) return top;
  nodes = 0; limit = maxNodes; stop = false; path[0] = key(w);
  for (let d = 1; d <= maxDepth; d++) {
    let al = -MATE - 999, best = -1;
    for (let i = 0; i < ms.length; i++) {
      make(ms[i], 0);
      let v;
      if (!i || fuzz) v = -search(1 - w, d - 1, -MATE - 999, fuzz ? MATE + 999 : -al, 1, true) + err[i];
      else {
        v = -search(1 - w, d - 1, -al - 1, -al, 1, true);
        if (!stop && v > al) v = -search(1 - w, d - 1, -MATE - 999, -al, 1, true);
      }
      undo(ms[i], 0);
      if (stop) break;
      if (v > al) { al = v; best = i; }
    }
    if (best >= 0) {
      top = { m: ms[best], v: al, d };
      const [m] = ms.splice(best, 1), [e] = err.splice(best, 1); ms.unshift(m); err.unshift(e);
    }
    if (stop || MATE - Math.abs(al) <= d + 1) break;
  }
  stop = false;
  return top;
}

/* ---------- positions: found by self-play and checked by tools/gen-chess.mjs ---------- */
// FEN without the slashes: far side first, digits are runs of empty squares, capitals are yours, you are to move
const DEALS = {
  a: `4k32rp41pb3q1p3p1QBP1PpP31P1P2P185RK1
r1b1r2k1pp2Qpp8pqPP43B41P6P6PR4RK1
3r2k18r2p3Q2p2Pp1P1P3P15B2R5K12q5
8p2Q2brpk64P1B11Pp1P2p2P56PPK7
885p2r2B1P28p3Q2K83k4
83R3P3R42B1k3p3P35K27r8
81R5p4N3p1p3pkP2bB31P61n5K7R
k6r2Q1b1pp3p41b1N4p3Pp1q8PP1p1PP1R2R2K1
2b1k33p3prp3Q2pN6P5p12B2pP12P2P1Pq4RK1
88Rp1R3p4k1p1P4pP15P2r2N3P6K1
2b2r284p31p1pP2R1P1P1N21P2KBk188
6r13pR35Bk11p3NP16P17p86K1
5r1k2r2P1q2p4Qp1P1P1P1PpRB41P1p2P183R2K1
2R2b1r4pppp1N1k1n23P4p3P35N2P2n1PPP5RK1
5r25p22R2np13Pk2p3pP2P3B2P15P26K1
1Q5R2p2p2k5p13pP31P1r1P2P4q21K1B42R5
4k31R5P4P35P23PK32p52P58
2rkqQ22p1R2p1p3P2p4b28P1p51PP2PPP6KR
r6r1bB3p1k1p2p2p1Q5P3P2p2N51PP2PPP2K4R
2R4r2Q2b1p2B1k1pP3pP1P11p2pB21P1n481K6
1k1b3r5R24B1b1p1Q1P1p16Pp1P61K5P8
7k4Q2p1P3N2p7P2P48rb65K2
3r1b1rk2Np1pp2Q5p4p21P1P481P2K1PPR1B4n
k4b1r2R1pppp8p2PBq23Q4P4N25PPP5RK1
1Rrk1r23B3p3P3P4Np22P1pPp14P1P186KR
2r55R1pp1p51pPk4PP1p3P1K66P14R3
3k44R3R73pP2pp6PB2b482K5
88p3b385p22K1pQ26R14k3
r2rkb24p32p1P1p11pn2P1Bp2N1B22PP3p7PR4RK1
rn4k11p5p2p1bQ2p3p32B1P3P1P2P22P4P2KR2Nq
7r2Q4pk5p13B482P1PP26PP6K1
1k4r12q2p2Q1RB1P27p83N46PP6K1
81p61k1B4R6pP72R51P4PK5r2
3r47p1p2p3p2kBp1pPb3P1P2RK2P183R4
2Q2b1r4kbp14p2n3pBp1pP2N3P1P1P1N25PP16K1
3r3r4b1pp1p1p1n2k3N32Q1p38PP3PPPR1B2RK1
5k21p2rB2p6p5RN1P75p1P1r66RK
2R2b21p2p1p13k43pN2ppr3B27BP4P1P5RK1
r1q4r2p52Q3p14kp1p1p64B3b1P2PPP2KR2R1
2bN3kp2pP2pnp62pP2R15p2P2B41P3PP12KR4
4kb22P1p2r4P3P2b3p2B5Rp2Bp21P5P2K4R
krR5P5R183p1p1p7P4r1P186K1
6Q15P27kppp5b1P55B26K18
2r2rq16k11p1Q3Rp1pP4PnB1P2P1PN52P55RK1
3r1k22p1b31p2BpQ1p3p3PnPpP31P1P43N2P1R5K1
1Q2b2k7p5p1P5P282p52P5q2BK3
1bB4r7p7k4pQ21p63p1P2PP5P2K3R1
885Qpk3r47P6P187K
2k2b1r4p1pp1Q2P1b1p2P1pP13B44pB21P5P5RK1
1r61bp2Bpk2n1p1N12P1P32P2Q1q7R3r1PPP5RK1
4r1r12R3p11P1kp2p85P2P1P3P14P1B12K4R
r4R21pp1p32n54k1Npp3P32N5PP4PP3R2K1
7k1R3R21P3p23n3p7P5r286K1
1Q1qkbnr2p1p1p11p2P3p4B1p84B3PPP2PPPR4RK1
1k5r5ppp2Qbr31p62p4P4B31qP1BPP1R4RK1
2r4kP75rQ13P43B2p17p3K2PP7R
2k51rP1R2pB1K3p18p72P56PP8
3Q2n11k6pP4B11p2P387p6P15K2
7k7p5r24B3p1B1P31P1K47P6R1
r1b2Qnk6p13N41N1Pp1P1PPp1B2q4B38R5K1
r1bq4ppp1pQ1p2nkB383P42N5PPP2PP1R1B2RK1
r1b5pk3Np13Q41p1n43b43B43q1PPP4RRK1
r5k184p1NQp3P3b1pP44P31q5P5RK1
5Q27k81p1N1K21p3p28BP3q28
7k4b33p2Q13P2N17p3P3P5K28
2r2r1k1bq53p1PQ1p1pP4PpP3p11P3N21B1P2P12R2RK1
85k2R5p14P2p5p1P5P22K56R1
3k4882q1P34Q33B44KPPP7R
4R2Q6P182k3r11p2P35K288
881R63bP36kP3B2P11p3P26K1
1Q66p15k23Q1p24n34P2P7K8
883p43P1B2p3Pk1K3R4P6P8
82k54P31R6p2N43r4PP4B11K6
2R55p1k5P23R2P16P18P1p56K1
85k284Q33P1Pp1p5K17P8
3B46R11P62pk1bP17R2K57P8
881R2Pk2R5p1P5r11P65K1P8
3k4R7P72p57p81P4P13B3K
Q74R34pk24pp24P2p5P26K18
r74k3881P2N3P3K34B1R18
85p25P1P2kbB1P15K23Q4p78
84k32Q54p2p5p286PP6K1
3k43b3Q3B43P1P287p7P6K1
88R4P24B1p1R3P1P183k2KP8
3B1k22R54p34P35p1P85KP18
2b54R2B5p283PPk1P2P55K28
6N186k11R66p16P1p4K2B7
7Q1k64b38q1pQ42P3K13B48
7R5k281P1N1B25p21K63b48
4k32R5P2R41K3p25P1P5b288`.split('\n'),
  b: `1nrk41b1p1PRN1ppP43rP3PpB581P5PR5K1
6k13P1rp14B3p5p1P5P13P45PK17R
5r2pQ4pp82p2p22kr1P28PPK3PPR6R
6k11P1R45p25Pp1p77P3p46K1
6R183R44p2k5ppp5P1P6K18
2k2b1rQ3p2p4bp2B1p52P2P21P2p2PP5P12K2B1R
2k1r3p1p2pp12P2n27pPQB51P3P22P2P1q1K1R4
3R1Q27k1p2q1p1p1p4pP1b1P2P4P36P16K1
5kr13Q3p2p5p4p2P781r3PPP4RRK1
86p14q33RP2kP6P2K56Q18
882Q53Bp31p1kP382K2P1P5r2
3r1r2k4p1p2Rp1b2p2Pp3P3P2p84BPP11R4K1
2n4r82QpkqR1pp1Np3P1P1P31P1B3p5R1P6K1
r5k11p1b1p24pP2p2pP2RP782N2KP17R
2Rrkb1r5ppp1p6p3P1Q1P2p481P5P6K1
6R15PR11p67kp7b7P6P7K
3r2b15k2p1q2p1Qb2p41p1P2P11P1B41B1PR1KP8
r3kbr1ppQbp2p6p11B63P44P2PPPP3P1R4RK1
7r1p4pp3pQ3p4B1k7P6P1PPP1P33K4
7k3R3p2p1Q1p12p1bp25PP12B55K1P7r
81B682Q2p2k4P2B5p11K4P17r
r1bk1b1rp3pppp2Q52p1N35P28Pq1BP1PPR3KB1R
2k2r1r1p2npppp2Q1n21N68P3B35PPPR3R1K1
82R5pk61p2Bp21P62N4pP4KP18
2r2r26Q13pN31p1P1k1p1P3pbP3P1P283K1B2
k5r12Q58p2N1p22P5P1K56PP8
2r2b1r2p2pp12B1kp2p1BR45P1pP4P21PP4PR1K5
r1b2k21p1P2pp4B3p3p3P4P1P1KP1B36P13R3R
4k31pR3P12b1B32P1K32P1p34P32r58
2k51p2P1p11P5r2P54NpRpK4N2n4P1P3R4
2kr3rp3Qpbp1p3np11B1p45P24P3PPb3PPR1B1K1R1
2k2r27p2Pr44B1p181R3p21P1R1P1P7K
4r31P1k47R3N4P1BP43K47P8
2rq3kn1pbN33p1r27n2BB1P1QP3P33N2PP4RRK1
81k3r21PR5R2Ppp23p1p23B1P27r2K5
84k31R2P31P4Kp3Bp2P4P34r38
2r1k36R18p6RP1pB3P2P3K15r28
r3k2r2Q2ppp4p3pN1p46P1P3b2P1P3P22R2RK1
2N1Qrk12b3pp83p41n1P2PP81P3p23R3K
k74N31R61P3p1p5P1P3n46PK8
q1bk1bnr1p1pp2pp75B21n1N48P1P2PPPR1BQ1RK1
8p2r2pp83N481P2B3P2R2PK1kr2R2
r3r31pqn1Q22pb3k8PP1PpP283B3PR4RK1
7k1p2Pr282p52P4Pp1KB1b2P76R1
k7P2R44P36P15P24K2p6P18
3r3rp1k1b1pp1p3n2P1Pp1B21N2p3Q1P56PP4K2R
6k1R75B1P1K1P41P3p23rPB1Pp78
2k57R1P64B34K2P4PB1rp78
2kr1b1rp3p1p1P3b32PpPp1pQ1p52P1n34P1PP2KR3R
2q53b3k6R12pP44P1pp1P2N33r2PP5QK1
3r3r882PP3p1QR3P1883k2K1
3qr1k1p6pP6P1P3QP13p42p585RK1
4R35k1pp7P4r283q46PP4Q2K
5r27R1pk5p4B1pP1P2P1P2K1R388
4k382P2R2p2N3PP4p22K588
2N1kb1r1p2nbpp2p52Qq1B22pP2P11P3P2P6P2K1R2R
6k14p1bp2p1P2Bp4R2p2P481PK1P2P6R1
4r32k1P34R33K42P4P1R3PP188
5r23k2p15pB11p6p1pN1B1pP71PP3PP4R2K
6k12R581B5P4K3r5p185R2
r3rk2pp3p1p3b1B22pN1p283P1P2PPP2P1P2KR2R1
5b1r2B1kppp1Pp55Q281b3P26PP3R2K1
1rk56R12P52K1pp1p1P5P6P1p4P2R7
3kbr2p1rn4P1PQ2pp5p24pN22B1P36PP3R1RK1
5q1k2p54N1Q12P2p2p4P1PP76PR6K1
884RN23p1Pp16P12P3K185k2
k2r1r2n1B1p1bpQp2q33p1p21P1P3PP1N1P2P2PR42K2B2
3k1N2p1rPp1R18P2R45P21P61KP1r38
2r2rk15p23b1P1p3P2P1pP2p1Q1P2pp36P11K3R1R
k4b1Np3p1ppP3b33PK38P4P26nP1RR5
2r1kb1r2pbp31pn1P1p1p4pNpP1P2B1P1P2P36P13RKB1R
5Qb11pkr2p14p31P2P2p2B1N1rP85PP11K5R
1k1r3r6ppBb2R3p7P2pp31Q61P3PPP5RK1
3rqr1k881pPp1BQp1P5Pp1P2RP16P16K1
5Q22k3pp4R34pPP14q31K688
r1b2k2pppqrp1p3bpB24N36Q12NP2P1PP3P1P2KR1B1R
2b1Qrk18p4pN15PppP74P36PP5RK1
2kr3rR1p3pp2Qb41p2pb21P65P2q2BP1PP4KB1R
1r2k32p1p1r14P37R2B2p25b2PP4P12KR4
6k13r1p1p5p1P5P26P1R4K288
r4b1k1pq2r1p5Np1pB1Qp1B11P4PRP72P2P22KR4
4k2r2R1b2p3P42p56pB1P6P5PP4R1K1
1r1k3r2p3pp2BbP33Q3P3P1B2p1PK41q1N2P13R3R
6nk7p5p21pBb44p1Q1P75PPP6K1
84R33r2k12B4p5K1Pp5P1P74R3
2k2b1r1r1R4B3P1p12Bp1p25P1p2P1P36PP5RK1
81Q6p4k1PP2P46p12P3P16K18
Q2B46b1R74p1p14p32K2k288
7Q881bp4p1k1p4R5P11B64K3
881P2k32P57PQ3P1PK3r48
7R84p32k1B2p7P1P682K5
81B63kp382p52P2P2Q72K4R
2r2k25B28Q785P2P1r4P3K3R
2R53p1k21p1P43N2p186P16KP8
81p1k41B62PP1R23P41p4P16K18
1Q65k26b12P54p1P185P1P5R1K
4Q383k47p3p3P8p5K1R7
883k44pQ24B32r3P14P1K18
84P385pkpp2Q45P21R4K18
R7Pk681P2p1Pp4P34K1P188
Q3R32k57r87P1P61K4P18
2N1R36k18p4b2P77p7PR5K1
1Q684b1p17pP72Bp1k23P46K1
3r43P2k16P1p4B24p385P1P3R2K1
1k66R14N35B22r2P2R3P33K2PP1q6
3k41p1B2R13B4p1P5P1qp481PPKN38
4B2kpp3npp3B43R1r24Rp22P5P6P2K5
1r1b2k1R4r1p4B1p15p24N381PP2PPP5RK1
5b1rk3qppp81Qp2B22P2B25P21P3PPP3K3R
1k1r4p1p3R12n1bb1r1BPp4Q2P42B3p1PP6R5K1
5r282k4p3p4P2P41Q4PK88
6r15k25p1B5N21R62r57P3R3K
82r1k1p1B72p4pR6P6P13K47R
4R3Pb3p282Pp1k1p3P1P22P56P15K2
2r2r1k6pp82pQ47P8PPP3P15RK1
3r3k1B4pp8p75p21Pbb43P1PPPR1B1R1K1`.split('\n'),
  c: `4k32Pb41p1Bp34N32B1P1P18P1P4P2K5
87k7q5r22B3R181PK4R8
3R41p61Pk5P3Bp24p32KbP2p7P8
1r5Q1pp1bkp15r2p1P4p84BN2nP3PPP5RK1
r2k3r2R3N181p3B2p2PPB27PPn5PR5K1
3k44R31p64B1K13N483r1r28
r2q1rk1pp3npp4b33p3Q1bPpNB23B4PP3PPPR1K4R
5r1k2N3pp4Q33pNp23P4p3B35PP12KR3q
1R3rk12R54p2p6p14N36P1K6P8
rk5rpp2N1p184Pp22B2Qbp4R3Pq4PP5RK1
8RP62p1k32Pb1ppp3B1P1P2K1p1P184R3
4k31R6Pp61PpBp37P2K588
3r1b1r5pp11p2bp2pB1pk2pPq1NN2P1P61B3PP12RQ1RK1
r5k11pP3pp81p2PBN11K64P37P2R2b2
4R3Pk66p13K1b1p1P1B3P888
1n1Q43b4qp1kN1p1p2p1p1pP2N3P1P3PP14P31KR5
4k31R4pp2p5p4p2P1n1rP1P2Q52P3PK8
7k6r18pp2Q3P6P1P1BK388
3r3k1pq3pp4P3p7P1p55Q21PP1pRPbR6K
R2r3r1p1k2bp1p684NQ24P31P4PP5RK1
86k11P4p17p2PP3q5Q21P65RK1
r2k1b1r4ppppp72Pb4Q4B285PPP3R1RK1
2kr42q1p32p1P1PP2P55PK1RQ6P78
kbR2r21R6P7886p184K3
1R3rk12Q2ppp2p1b34Nn23p1P24PK2r5PP2q2B1R
86k16p12RB2P12P4P1P61r5q2K2R2
2b4q1pNp1k28p1p3Q1P1P1p1p1RPB3P13PN35K2
rk5r7p1pQ55pBp1P1P45N21K3PP13R4
2r2rk11p2ppbp1qnpN3p7P1P52BB41PQn1PPP2R2RK1
7r5Bpk2R5pPBr1R1p7P81P4P16K1
5r1k1b3p22n58P1P3Q11P4P16P12R3K1
rn2r2kp1p2R24B33PN2p1p62P5P3p1PP4R1K1
86pk2R51P1B42P1N2pr3P36PP6K1
2kr1b1r4p1pp4b3BQ2N32qpp34P3PP4PP2R2RK1
1k1N1R24p1pp1qr1N33Qp381p61P4PPR6K
4k2rP4pp12pP42N1B31r4np3B41P3PPPR4RK1
r3k33p45Q2p2Pp3P2bP31p61P3nPP1K3R2
82p1P2k2B51P66Rp7P6P15K2
5b1r2Q1ppp1kp3n23b1P1p1P1PpB28P5PPRR4K1
6k11r3r21p1pB1N1pPpP1P2P1P57R85RK1
5b2ppk57r2prpQ2P4B23P1PP11P2B3R4bK1
N4b1r3k2p13p41PpPp2pp3B2P2P2R2P5P1R5K1
885p21P1n3pB2k3PP71K64R3
86RP6p13kp1P11K1n1p25P26B18
5r1k7p84p1R18pP6P5PP1K1R4
8r1p1k2p82p5p3PBB1P71P62R3K1
1k61p1B43P3p6p12P2p2r4N2P6P1K5R
5rk13R2p12bPp2p3n43B1P1P2PB2P183R2K1
3r1rk15ppp3bb3Q1B54p35N21R3PPPR5K1
rnR4Bpp2k2p4q1p182P53B4PP3PpPR2Q2K1
2R54pk21P2p3n3P383K2B188
83k1r21RR5p1p3pP2P1K31P688
84k1B11p1b4pP6P1R52P4p7P7K
4r1k11Np3p16Pp2p52P1B34K3R6P8
6R13bk1P12p1p31pP53P1B22r5p1B1K3R7
5k22br44R2P1PpP4p1PpPp21P1P45K26R1
R4Q23P41p2pbk1p3p3P3q1p11P2B2p7P2KR4
3r2k12pr1ppp82p1P36Q11P1pP3P5PPR4RK1
4Q381p3P1k1Pq54p385R26K1
83k2p12p52P1p36n12B5Q2K3p8
8R1P51r63P1kp14R31p5P1P62K5
83Q4P2bP1p13k2P13Bp1q14P32KN48
1r61P4k13R43B1bPpp4R2P4K24p1P18
r3k31p5p8p1P2Q2P2q2p16P13P1P1P1R1R2K1
3q1br11Q4pp1N1p3k1B3p25P22B5P1P4P2K3R1
82k52p3R12B54rPp1p7P72R3K1
2R2b1rrk2N3n1RpP3pB4p1P6p1P65PPP6K1
3R4rp3p1k5P2p5P1P1P1n1pP883B2K1
6k11Q1P3p82p583r47P5B1K
r75P27R2kN4p1P55N2PPK3P18
1R65p1k8pP3K2P2pP31P681B6
1k66b11pQn1rp1p1p1Np1pP4P1P1P2P36P12R1K3
1k61r2NR1p1p2R3p1p5P1Pb481P61K6
r7P5R13pNR21P1r3k881K68
1R2rb23kp1p12n4rp2PBP1pP1Q4P82P55RK1
4Q33P2ppp4k28P3p1b15rP14p1KP4R1R1
1r4k1pQp2ppp2n584qpP1PP64P1P13RKB1R
5r1k5p21p3n22bPp1Q17p2N2P21qP3K15B1R
2r3rQ3NR381p61P3k286P11K6
Rnkr3r1p3Np11pp54Q2p6P181P2PP1P4KB1b
5R21p4pp2bB44RpkP82P1P3P4KP11r6
3Q1br1kp2p1pp3nb33pBp281P1B1N22P2PPP4K2R
1r2k3R5p181b1B2N15P27p1P5P6K1
6k13R2P187p81n1P1p1B1K3P28
rn2kr23bbppppQ1p4P2Np32p1P35N22P1BPPPR5KR
5b24p1p12k1P1P1R1N2P1r81R2B1Kp7P8
2B1k1n13R1pBN882b57P6P16K1
1rR51P2k2P5R24p32PpPp23P1p22K1N38
2R5P5k185P23K3B87P5b2
2kr1b1rp3p1pp2p51pNp1p23P1B2N3P3PPQ2nPP2K2B1R
2BR4p4kp17r1pp4pq1P55N22Q3PP2K4n
86b1k73Q3p2N1pP1P886K1
5r21R1P3p4Kpk1P76P187P8
81p61Pk5r6p4bP1P2K1B34P34R3
886p12k2p1pr1P1P2P2PB46P12KR4
81b64pkp12P2p1p5P1P1PK3P15p2R7
4r34k1p18p5P1PpBpP2P1P66P12K2R2
85k28p2P4P3P1R12p2K2r5PP8
b5k1P7R71Pb4p6pP2Bp484K3
4b384k1p1N1PpPp1p7P3B2P186K1
81R4p13Pk3p1p2p1pP2n1P1P3P45K28
82r1k36p15p1pp2R3P5N2P3KP28
82k51p4R1p1p1P1Pr2P2P22n1PN26K18
r5k1ppp4p6p14qP28P1n1BQ27PR4RK1`.split('\n'),
  d: `2k2b1r3r1pp15q21NPp3p1P1Pp2P6Q12P2P2R1B2RK1
k1r53rQ1pp1p68p74B3P1R2PPP6K1
1B61R3R2k7p1p583p1K21P1r3P8
2bk3r1r1p2pp81p1P1p2p2P1B21P3N21K3PPR2R2B2
2k54Rp21p5np72BN43P2P1PP3P22K5
2kr1br1Bp1N1ppp82p583Q2P1PPP1P32KR1B1q
2r4k2p3pB1p2p3p3N1Q1bbPP2P181P65RK1
5R21p1r3k3P4p74N1R13K41P4P18
rn2Qrk11b1p2pp8p1pP4R1B2P25N21PP4P6K1
7kp4prp1p3Q22pb4P1P51P3P25P1P3R3K
2kr1r25ppp1Q1bbn2pB3q25P22N1B2PPP4P12KR3R
1k63R2p11p2p1q1p1p1Pp22P2P21P2Q32K3P13R4
882Q3P183Br33kP36K18
3r3r1q2b1pp2k1B31RP2p2QP2pP24P31P5P5R1K
2kr1r2R4pp181p1NP32p1P32P56KP6BR
r1b2r1k1p1p1ppB5q2p1pPb3P1Pp2P181PQP1P2R1B1K2R
k1q55p1p1Q1p41BpP482B56PP6K1
r1b1k2rppp1pNbP4P33q3Q3p43P2N1n1P3PPR3KB1R
3Q45kp1q1r1p3p3P2pP1P2p1P5N25PP15RK1
4k2r3rn1p12pPP31p1q1pQppP1B1P1PP783RR1K1
84P1kp2p3r12P3QPPn2R35p27K8
4kb1r4pqpp1p3p2p2Q4P1P1PB24P31P3K1PR5R1
7k4Np23QpP27p2q2P1P81r4P15RK1
3r3k84B3p5P14Q3K72P3Pr5R2
2krq2rp4RQp3p42pB4P1Pp1B1b1P1P2P15P1P1R4K1
4r2k4R2p1p4p1p1p54p1Q12q1P36PP5RK1
2kr1b1r4ppp14bn23p3p3PP3B4N2PQ1N1PPP4KB1R
5k26pp83Q2P11P2p34Bq2P4P1PR5K1
2k5R7882BN4p3K36r1r7
5N1k6p16K12B5p1P1PP28P6P8
3R1b1rkr3P21p1N2n1p1pPp1B1P3P1B11PP56P14R1K1
1r1R3r3R2p14kpP12P1p34P31p2BN1p5P1PK7
3q3r2n3kp4Q3p1r3PP3R41P2p1PRP1P1P1B12K5
2R53k1P21p2p3p1pn4P1P3pP2RP2P14b36K1
r1bqkb1r1p1pp1pp2p5p74B35Q2PPPP1PPPR1B2RK1
1k5r5Rprp2b2QpP1pP41p2P1PP1P686K1
4R31kb51p61r684QP1P7r5RK1
3R41qr2k1p83pn1Q1p1pBp3P1P3P16P14R1K1
3k43b47p7B8p1B3P13K3n4R3
7R4k2p8p1R5P6r1p3p21P66K1
3r2k1P78p1P2p1B7P4p35pP12K4R
5r1k6Rpb1Q1p1pPp73P1P24q1P14P35R1K
83R46k1p2p485p1p5P1P7K
8R5p14n35pPk2P4Pp786K1
8882pBk2p2R5pP6P1K3Pr8
7R4k1p11p2rp2p7P1N55P21P1K48
882p3k1p1Pp1r1pP6P1PR2Rp13K2P18
5rk13Q2ppp7P2pP35q21p3N26PPR6K
82k51p6p1p2R1RP1Pp41K1P44r38
2b51p2b2k1p2p35pP12P2P21P61B3K1P7R
4kb1R4p3r7p1p2Bp12b52B1P31P1R2P12K5
84B1k11p61P3p22p2P22P3p1P5K18
81p1r44k3pRP3p1P6p3N3P6K18
7R6pp3kp3pB64b32P5PP5P2K5
84k1p1p72pB3p1b2N34P3PKP3PP8
81pp52nk4p7Pb1p2N14P1P11P61RK2B2
6k1r4rpp2BP42P2p282P2N2p1K3PPR7
6k1B786p181KP2R24r38
86pQ5k27PP3pPbn2P52r55RK1
5r26k15p2PN1B2p11Pp1p1n1R3P32P4P6K1
2r51b2rk22q1p2Q8p1BB1P2P72R3PP5RK1
81k65B1r3R44pp24P35KP18
84k1b11p6p1p1N3P1P1KP1P2P588
7r6ppp1k54Qp1P1b3B285PP16K1
2k4r6pp4p36Q11Pp1b33pP33B3P6K1
3r2k188p2q4Q2Pp1pr1P2B3P5R1R5K1
r5k18p7P1p4R3PN1n184K35B2
84k3p6r4p2p1P5RP3KpR15P28
81k1b4p72R2p1pP3p2P4P31P4P16K1
2R53q2k14r1p14PpQp4p2P4P36P15RK1
r6kP3R2p883b46R16K18
8883k4p5P1P1p2P22P2K1P8
8882p1k2PP3bbB11P2p31K64R3
7k1p3r21P67p3pQ2P1n1p1p21B1P1K28
6k15r24prp13pQ2pRPpP46K13B2P18
4N2Q4k34p1P1P73p1r2K2Br388
81p2k2p3R44BpP12p2P1P1p3P22r51K6
81kP1br23p4p2NpPp14P2p4B36PP2K4R
8P74pk22Pb47K81p61R6
4r34P32k2B287p1p5P83KR3
8p2R44nk2Pp5R1P2b385P26K1
85Q1p2rkp3p4p2P74PP27P1K6
8bkr4p5P284R1p11p6P5PP5R1K
3q3k5Qpp85p23n3P3p41P1B1KP17R
2k2b1r4p1p1r3p34B2p1R2P2P1B66P11K5R
86k17ppP2pBp12P3P13K3P88`.split('\n'),
  near: `n1Rbk2r1R4p16P1p2p1P2P2Nr2p1P2B2P5K28 d8
Rbk1r35R282p5P1P4p1P4p16P12K5 b8
6R15P21p5kp2K4P5Pb7R7P8 h4
Qnkr1b1N2pqp1pp83p41p1P1P28PP2P1PP2Kn1B1R b8
3k1br1p3pppp2Q53nB35P25P2P2R3P6K1 d5
1Qn1k34B34K33PN34P35P288 c8
k2r3rp2b1pp1R2p42pPbP24P2p3B3P3B2P11R4K1 a7
4B36bp7kp5p13P1Q21p3P25P1PR5K1 g5
6R17R4p2pP3P2k83r1b1K6p18 h6
rn2Qqk1pp4pp883Pp31P2P3P5PPR1B1K2R f8
1Q3q1kr5pp4B35P2p78P6P5RK1 f8
1kq2Q24R36r16PpP3P33p2K188 c8
3q3r1p5p3b3Q2k1p33pB2n2r5P2P1PPP1RR3K1 c3
3r3k7pqp3r2p1pNQ3P1P51P63P42RK2R1 f6
R3rk25P25K286P1888 e8
rn1Qb1k15rpp4B1q1p1p1Pp2P3P381P4PPR1B2RK1 e8
k75pp11Qb1p31p6q3BP2R73K2PP6R1 c6
k72Q1P3b73p43P3PR72P4P6K1 a6
r3kb1r1p2pppp2n5pB64P38PPP2B1P3R1RK1 c6
5q22Qnk1Npp5p1P2p43P2P13B3P1B3R26K1 d7
4R1nk2b4p7P5p23K44P1p16P18 g8
1k3rr15pppQ4n1n4p31P1PPB1P5P24B1P15KNR e5
2r2r1k7p1p3p1RpB6P1P581P3P1P2K3R1 h7
84Q33pB2P2kP41R66P17K6r1 d6
4kb1r4pNp16P11q1p4Q1pPbBB12P1P2p7P5RK1 b5
Q7q1p4rk2b46P1P3p382R4P1R5K a7
2Q1q2k6p16P17P2p58K78 e8
r1b1Qrk11p1p2pp3B1p2p1p52P53N2P1P3P2P2KR1R2 f8
3Rr1k15p1b1p3p1Bp1p2P1PP5P1K6R88 e8
k1rR4p4p2P4N1p8885P1P7K c8
rq1k1bR14r2p2Qp4p4pB12R4P2P2P21P3P22K5 f8
3Rbk2R74P35p22P2P1p2b1KP1P88 e8
q4rk15p1prp2b1n13p1p22pB1P2P1P3Q12P1B1PPR4RK1 g6
6r1k7nR2p33p43BpP21P2P2p7PR4K2 a6
3Q41Q64k34n2p4Qp1P3R1P24K38 e5
2b4k3p2pp1Nn5pqpQ1p25P24P3PP4P1R1BK3R h7
k1r4r1p3pp187ppP1p1Q23B41P4PPRK5R a4
R2rkb1r4p1pp2q51Q2NN22B1p33nB35PPP3R2K1 c6
81p62n3pQ7q6Pk4P31N3P21K4R1 h5
4kqR17Qnp63P42P54P36N16K1 f8
4kr24r34Q3p1p2pBpP3p33n2P11P3P1PRK5R e7
4Rr1k3p2pp83B4rN3p285PPP1R4K1 f8
Rr5k7p7P84P1p18P5P17K b8
r5kr1p2P2n1R2bb1B2p4pp1B5P1P2PP12P54K1R1 e6
4Qb1k6p1p72nP2Np2P4P86P11R4K1 f8
81n64p33p43P1K1k7b7R8 h3
2Qnk35p1p1B1p4p2N44pP28PPP1P2qR2K1R2 d8
Q3nk27R83B3p1P3pp14p1P14P32K5 e8
3k1nR1R785p1p2P4P4p1P16K18 f8
3rqb1r2p1k2pB3pp21Q2P1B13P3p2P5P1P3PPR4RK1 f6
3r3kp1p3pp2p2p24p32BqP1P15P24K32R4R h7
3R4kr4R1p72p2P23B47PK74n3 c5
2r2r1k8bp4Rqp2p1p1QP2P41PN3P12P2P1p4R2K h6
2k52q51Q3Np1p2p1p1p7R2R2N2P5PP6K1 c7
2r4k2p1b2rp1pq1p2P2p1P21P1Pp2Q4P32P3RP1RB3K1 h7
2Qr2k12R58pB1pp3P3p1P14P37P6K1 d8
R1rk3r6R182p581P65P1P6K1 c8
r2qkb1Qpp1bpp1p81Bp53P48PP3PpPn1BK3R f8
4k2r4b1ppp1bR44P3B3p38PPP3PP5R1K c6
85Q23k47pP1R1K36b17B8 g3
2kr1r2Q3bpppp2p4P1nPp31P2P2q1N3P23B1P22R2RK1 c5
Qn4k12p2rp14B31p3p22P2P27R4P2P5RK1 b8
knR581Q3P23P3P7P1P685RK1 b8
4rrk17p2b1P1p11p1p1p2p2Q3PP3P37PRBB1K1R1 g6
85Q24P2k5ppp5P23BP33K2P17R h5
5Q27k7p84p31P1B1P27P6K1 e4
Q4b1rq3p1p1k3p2ppR2P3Pp1P1PP11P2n37P5RK1 a7
3Rq1k14Q2p5p22p52P1p1b18PP4PP5BKR e8
2r2krR5p21p2bB2p1pp2P1P2n42NP41P4K12R5 g8
3R1r1k1p4p11P63B2N1p2P1B1PP5P15PK13r4 f8
1kr1R35P21K66p11P6P75r28 c8
r4rk1p2n1p1p1p5p2pP4P1P1p31QB1P1b11P5P2KR2R1 g3`.split('\n'),
};
const unpack = (str, flip) => {
  const p = []; let i = 0;
  for (const c of str) {
    if (c > '0' && c < '9') { i += +c; continue; }
    p.push(['p' + (p.length + 1), c, flip ? (i & 56) + 7 - (i & 7) : i]); i++;
  }
  return p;
};
const deal = (p, hard) => {
  const s = { p, t: 1, sel: '', last: [], q: 0, past: [], h: Math.round(hard * 100) / 100, skip: 0, born: {}, yield: 0 };
  load(s); s.past.push(key(0));
  return s;
};

/* ---------- state ---------- */
// s.p: [slot id, letter, square 0..63]; the letter '.' is an empty square that kept the slot id of a piece taken there
// s.t: 1 you, 2 the enemy. s.q: plies without capture or pawn move. s.past: hashes since then. s.skip: turns the enemy owes you
const RANK = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const mine = c => c > '@' && c < 'a', his = c => c >= 'a';
const word = c => NAME[c.toLowerCase()], sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const x88 = i => i + (i & 56), x64 = q => (q + (q & 7)) >> 1;
const at = (s, sq) => s.p.find(e => e[2] === sq);
const emptyId = (s, sq) => sqName(sq) + (s.born[sq] ? 'x' + s.born[sq] : '');
const idAt = (s, sq) => { const e = at(s, sq); return e ? e[0] : emptyId(s, sq); };
function squareOf(s, id) {
  const e = s.p.find(q => q[0] === id);
  if (e) return e[2];
  const sq = 'abcdefgh'.indexOf(id[0]) + (8 - +id[1]) * 8;
  return sq >= 0 && sq < 64 && emptyId(s, sq) === id ? sq : -1;
}
function load(s) {
  clear();
  for (const [, c, i] of s.p) if (c !== '.') put(x88(i), mine(c) ? RANK[c.toLowerCase()] : -RANK[c]);
}
/** What the rules say about this board. Remembered, because drawing asks often. */
const known = new Map();
function look(s) {
  const k = s.p.map(e => e[1] + e[2]).join();
  let o = known.get(k);
  if (!o) {
    load(s);
    const all = legal(0), foes = legal(1).length, to = {};
    for (const m of all) (to[x64(m & 127)] ||= []).push(x64(m >> 7));
    o = { to, mine: all.length, his: foes, chk: hit(kg[0], 1), foeChk: hit(kg[1], 0), rays: [], bare: !cnt[1] && heavy[0] > 0 };
    for (const w of [0, 1]) { const by = []; if (hit(kg[w], 1 - w, by)) for (const q of by) o.rays.push([x64(q), x64(kg[w]), w]); }
    o.dead = !cnt[1] && !heavy[0] && (cnt[0] === 0 || (cnt[0] === 1 && !s.p.some(e => e[1] === 'P')));
    if (known.size > 600) known.clear();
    known.set(k, o);
  }
  return o;
}
function verdict(s) {
  const o = look(s);
  if (s.yield || o.bare || (o.foeChk && !o.his)) return 'won';
  if (s.t === 1 && !o.mine) return o.chk ? 'lost' : 'draw';
  if ((s.t === 2 && !o.his) || o.dead || s.q >= 60) return 'draw';
  const n = s.past[s.past.length - 1];
  return s.past.filter(x => x === n).length > 2 ? 'draw' : null;
}
const stamp = s => { load(s); s.past.push(key(s.t - 1)); };
/** Moves the piece on `a` to `b`. Returns the letter of what was taken. */
function play(s, a, b) {
  const e = at(s, a), old = at(s, b), took = old && old[1] !== '.' ? old[1] : '', pawn = e[1] === 'P' || e[1] === 'p';
  s.p = s.p.filter(q => q !== old); e[2] = b;
  if (pawn && (b < 8 || b > 55)) e[1] = e[1] === 'P' ? 'Q' : 'q';
  s.p = s.p.filter(q => q !== e).concat([e]);                // last in the list is drawn on top
  s.last = [a, b]; s.sel = '';
  if (took || pawn) { s.q = 0; s.past = []; } else s.q++;
  s.t = 3 - s.t; stamp(s);
  return took;
}
/** If the enemy owes you a turn and is free to lose it, it is your move again. */
function forfeit(s) {
  if (s.t !== 2) return false;
  const o = look(s);
  if (o.foeChk || !o.mine || (!s.skip && o.his)) return false;
  if (o.his) s.skip--;
  s.t = 1; s.past = []; stamp(s);
  return true;
}
const best = new Map();
function plan(s) {
  const k = s.p.map(e => e[1] + e[2]).join() + '/' + s.past.join();
  let m = best.get(k);
  if (m === undefined) {
    load(s); past = s.past;
    const r = think(0, 9000);
    m = [x64(r.m & 127), x64(r.m >> 7)];
    if (best.size > 300) best.clear();
    best.set(k, m);
  }
  return m;
}
const strongest = s => s.p.filter(e => his(e[1]) && e[1] !== 'k').sort((a, b) => RANK[b[1]] - RANK[a[1]])[0];
const above = (c, sq) => (c === 'P' && sq < 16 ? 'Q' : 'NBRQ'['PNBR'.indexOf(c)]);

/* ---------- the way back ---------- */
/** What a win inside cell `id` does to it, before anybody asks whether the game can go on. */
function gift(s, id) {
  const i = squareOf(s, id), e = i < 0 ? null : at(s, i), c = e ? e[1] : '.';
  s.sel = ''; s.last = []; s.q = 0; s.past = [];
  if (i < 0) return null;
  if (c === '.') {
    const k = i < 8 || i > 55 ? 'N' : 'P';
    if (e) e[1] = k; else { s.p.push([id, k, i]); s.born[i] = (s.born[i] || 0) + 1; }
    return `A ${word(k)} of yours appears on ${sqName(i)}`;
  }
  if (c === 'k') { const v = strongest(s); if (!v) return ''; const say = `The king stays, but the enemy ${word(v[1])} is taken`; v[1] = '.'; return say; }
  if (his(c)) { e[1] = '.'; return `The enemy ${word(c)} is taken`; }
  if (above(c, i)) { e[1] = above(c, i); return `The ${word(c)} becomes a ${word(e[1])}`; }
  s.skip++; return 'The enemy loses a turn';
}
/** How it stands for you, in hundredths of a pawn, looked at for a moment. A forced answer is no answer: it looks one further. */
function outlook(s) {
  load(s); past = s.past; let w = s.t - 1, sign = w ? -1 : 1;
  for (let k = 0; k < 5; k++) {
    const ms = legal(w); if (!ms.length) return hit(kg[w], 1 - w) ? -sign * MATE : 0;
    if (ms.length > 1) return sign * think(w, 2500).v;
    make(ms[0], PLY + 1); w = 1 - w; sign = -sign;
  }
  return sign * evaluate(w);
}
/** Is this a game again: nobody has won it, no mate is in the air, you have something to win it with, and you stand better, as on a fresh board? */
const FAIR = 300, armed = s => s.p.some(e => 'PRQ'.includes(e[1])), alive = s => verdict(s) === null && armed(s) && outlook(s) >= FAIR;
/** Puts a piece on the board, as a win inside an empty square would. */
function place(s, c, i) { const e = at(s, i); if (e) e[1] = c; else { s.p.push([emptyId(s, i), c, i]); s.born[i] = (s.born[i] || 0) + 1; } }
/** Until it is: the strongest of theirs goes, as long as something is left of them; or one of yours comes back to the last row, whichever brings it nearest to even.
    And if a gift has won it already, or their king stands alone, one of theirs comes back. */
function mend(s) {
  const off = [], back = [], foes = [];
  for (let t = 0; t < 6 && !alive(s); t++) {
    const keep = JSON.stringify([s.p, s.born]), st = verdict(s), men = s.p.filter(e => his(e[1]) && e[1] !== 'k'), won = st === 'won' || !men.length, tries = [];
    const add = (list, all, row) => { for (const i of row.filter(i => { const e = at(s, i); return !e || e[1] === '.'; }).slice(0, st ? 4 : 2)) for (const c of all) tries.push(() => { place(s, c, i); return [list, c, i]; }); };
    if (!won) { add(back, 'NBRQ', [59, 58, 61, 56, 63, 50, 53, 44]); if (men.length > 1) for (const e of men.sort((a, b) => RANK[b[1]] - RANK[a[1]]).slice(0, 5)) tries.push(() => { const c = e[1]; s.p.find(q => q[0] === e[0])[1] = '.'; return [off, c]; }); }
    if (won || st) add(foes, 'pnbrq', [11, 12, 3, 2, 5, 0, 7, 9, 14, 20]);
    let pick = null, least = Infinity; for (const f of tries) { const [list] = f(), now = verdict(s), v = now ? 0 : outlook(s), far = now ? 1e6 + (now === 'won' ? 1e6 : 0) : !armed(s) ? 5e5 - clamp(v, -9e4, 9e4) : v < FAIR ? 1e4 + FAIR - Math.max(v, -8e5) : Math.abs(v - 2 * FAIR), seen = !now && list === back && look(s).foeChk ? 3e4 : 0; [s.p, s.born] = JSON.parse(keep); if (far + seen < least) { least = far + seen; pick = f; } }      // and nothing comes back giving check: it is your move
    if (!pick) break; const [list, c, i] = pick(); list.push(i === undefined ? word(c) : `${word(c)} of ${list === foes ? 'theirs' : 'yours'} comes back on ${sqName(i)}`);
  }
  const say = []; if (off.length) say.push(`the enemy ${off.length > 1 ? off.slice(0, -1).join(', ') + ' and ' + off[off.length - 1] + ' go' : off[0] + ' goes'} with it`);
  for (const x of [...back, ...foes]) say.push('a ' + x); return say;
}

/* ---------- the pieces, in a 1000 x 1000 square ---------- */
// Each piece is a few flat stones with bitumen joints between them. A stone is a list of points:
// [x, y] is a line, [cx, cy, x, y] a curve. `cut` holds the dark inlays: discs [x, y, r] and lines [[x, y], ...].
const G = grid(8);
const FOOT = [[236, 896], [236, 826], [764, 826], [764, 896]], STEP = [[304, 796], [362, 706], [638, 706], [696, 796]];
const petal = (a, len, w = .37) => {
  const p = (t, r) => [500 + Math.sin(t) * r * len, 566 - Math.cos(t) * r * len];
  return [p(a, .16), [...p(a - w, .74), ...p(a, 1)], [...p(a + w, .74), ...p(a, .16)]];
};
const merlon = x => [[x - 58, 292], [x - 58, 226], [x - 30, 226], [x - 30, 160], [x + 30, 160], [x + 30, 226], [x + 58, 226], [x + 58, 292]];
const MEN = {
  P: { stones: [[[304, 896], [304, 830], [696, 830], [696, 896]], [[352, 800], [446, 562], [554, 562], [648, 800]], [[392, 532], [392, 480], [608, 480], [608, 532]]], balls: [[500, 336, 116]] },
  N: {
    stones: [FOOT, [[304, 796], [340, 734], [676, 734], [696, 796]],
      [[348, 704], [372, 610, 482, 520], [312, 606], [226, 562], [212, 478], [318, 362], [384, 262], [474, 214], [516, 106], [580, 196], [648, 330, 636, 470], [632, 590, 604, 704]],
      [[614, 180], [690, 206], [724, 306], [660, 316]], [[668, 346], [742, 336], [756, 446], [670, 446]], [[669, 476], [764, 476], [744, 584], [660, 580]], [[654, 610], [742, 618], [712, 704], [634, 704]]],
    cut: { discs: [[440, 342, 30], [272, 494, 15]], lines: [[[352, 420], [404, 540]]] },
  },
  B: { stones: [FOOT, STEP, [[344, 676], [344, 622], [656, 622], [656, 676]], [[386, 592], [180, 400, 500, 96], [820, 400, 614, 592]]], cut: { lines: [[[668, 296], [520, 452]]] } },
  R: { stones: [FOOT, [[304, 796], [330, 734], [670, 734], [696, 796]], [[336, 704], [350, 432], [650, 432], [664, 704]], [[256, 402], [256, 292], ...merlon(314), ...merlon(500), ...merlon(686), [744, 292], [744, 402]]], gate: [[438, 704], [438, 590], [438, 526, 500, 526], [562, 526, 562, 590], [562, 704]] },
  Q: { stones: [FOOT, STEP, [[330, 676], [316, 600], [684, 600], [670, 676]], ...[-1.1, -.56, 0, .56, 1.1].map((a, i) => petal(a, [410, 446, 466, 446, 410][i])), [[440, 570], [440, 506, 500, 506], [560, 506, 560, 570]]] },
  K: { stones: [FOOT, STEP, [[330, 676], [322, 618], [678, 618], [670, 676]], [[306, 588], [206, 326], [340, 400, 500, 352], [660, 400, 794, 326], [694, 588]], [[480, 178], [436, 74], [564, 74], [520, 178], [624, 134], [624, 262], [520, 218], [558, 322], [442, 322], [480, 218], [376, 262], [376, 134]]], cut: { discs: [[500, 474, 34], [386, 464, 24], [614, 464, 24]] } },
};
const trace = (g, pts) => { pts.forEach((p, i) => (p.length > 2 ? g.quadraticCurveTo(...p) : i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
function figure(g, k, body, rim, halo) {
  const m = MEN[k], all = () => { g.beginPath(); m.stones.forEach(p => trace(g, p)); (m.balls || []).forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); };
  const small = !fine(g, 1000, 34);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  if (small) { g.translate(-80, -80); g.scale(1.16, 1.16); }
  all();
  if (halo) { g.strokeStyle = halo; g.lineWidth = 150; g.stroke(); }
  g.strokeStyle = rim; g.lineWidth = 78; g.stroke();
  g.fillStyle = body; g.fill();
  if (small) { g.strokeStyle = body; g.lineWidth = 26; g.stroke(); }
  g.fillStyle = rim;
  if (m.gate) { g.beginPath(); trace(g, m.gate); g.fill(); }
  if (m.cut) { (m.cut.discs || []).forEach(([x, y, r]) => disc(g, x, y, r, rim)); (m.cut.lines || []).forEach(l => line(g, l, k === 'B' ? 46 : 26, rim)); }
  g.restore();
}

/* ---------- the pieces in the round ---------- */
const CLAY = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' }, SIZE = { P: 1020, N: 1080, B: 1060, R: 1080, Q: 1060, K: 1060 }, TALL = { P: 800, N: 1020, B: 1080, R: 780, Q: 1160, K: 1200 };
/** The stone and the trim of a side. Gold is for you; the enemy wears bitumen, or shell when his own body is bitumen. */
const dress = (pal, me) => (me ? [pal.me, M.gold] : [pal.foe, pal.foe === M.bitumen ? M.shell : M.bitumen]);
/** 0..1 through a hop from one square to the next, or -1 when standing. */
const hopping = (v, id, now) => { const e = v.map && !v.calm && v.map.get(id); return e && e.from && !e.pop ? clamp((now - e.t0) / (v.D || 200)) : -1; };
function statue(g, s, slot, pal, v, now, c, beaten) {
  const me = mine(c), k = c.toUpperCase(), [color, rim] = dress(pal, me), t = hopping(v, slot.id, now), up = t < 0 ? 0 : Math.sin(Math.PI * t) * (k === 'N' ? 700 : 260);
  if (beaten) { g.solid(CLAY[k], { x: 210, y: 560, s: 1040, z: 350, color, rim, turn: -Math.PI / 2 + .25, tilt: -Math.PI / 2 + .12 }); g.top = 420; return; }   // a beaten king lies down
  const held = s.sel === slot.id; if (held && v.held !== slot.id) { v.held = slot.id; v.heldAt = now; } if (!s.sel) v.held = '';
  const rise = held ? (v.calm ? 1 : ss(0, 170, now - v.heldAt)) * 110 : 0;      // the piece in your hand stands a little above its square
  g.solid(CLAY[k], { x: 500, y: 500, s: SIZE[k], z: 81 + up + rise, color, rim, turn: k === 'N' ? (me ? -.95 : .95) : (me ? -.12 : .12), glow: held ? .06 : 0 });
  g.top = 80 + TALL[k];
}

export const engine = { bd, clear, put, lift, load, legal, think, hit, make, undo, key, kg, cnt, heavy, look, verdict, MATE, BARE, setPast: a => { past = a; }, unpack, deal, x64, x88, get h1() { return h1; }, ev: evaluate };

export default {
  id: 'chess', name: 'Chess', age: 'India, about 600. This queen: Valencia, 1475',
  rule: 'Tap a piece, then where it goes. Checkmate the enemy king, or leave it standing alone while you keep a rook or queen.',
  boonRule: 'Win inside an enemy piece and it is taken, inside your own and it rises a rank, inside an empty square and a pawn of yours appears there.',
  tween: 260,

  init(rng, { hard }) {
    const x = hard + (rng.f() - .5) * .3, pool = x < .16 ? 'a' : x < .5 ? 'b' : x < .8 ? 'c' : 'd';
    return deal(unpack(rng.pick(DEALS[pool]), rng.chance(.5)), hard);
  },
  near(rng, { hard }) {
    const [str, sq] = rng.pick(DEALS.near).split(' '), flip = rng.chance(.5), i = 'abcdefgh'.indexOf(sq[0]) + (8 - sq[1]) * 8;
    const s = deal(unpack(str, flip), hard);
    return { s, home: idAt(s, flip ? (i & 56) + 7 - (i & 7) : i) };
  },

  slots(s, pal) {
    const [light, dark] = squares(pal), used = [], out = [];
    const slot = (id, i, label) => ({ id, x: G.ox + (i & 7) * G.s + 1.5, y: G.oy + (i >> 3) * G.s + 1.5, s: G.s - 3, tint: ((i >> 3) + i) & 1 ? dark : light, label });
    for (const e of s.p) used[e[2]] = 1;
    for (let i = 0; i < 64; i++) if (!used[i]) out.push({ ...slot(emptyId(s, i), i, 'the empty square ' + sqName(i)), enter: 'none' });
    for (const [id, c, i] of s.p) out.push(slot(id, i, c === '.' ? 'the empty square ' + sqName(i) : (mine(c) ? 'your ' : 'the enemy ') + word(c)));
    return out;
  },
  base(g, s, pal) {
    tray(g, pal);
    const [light, dark] = squares(pal);
    for (let i = 0; i < 64; i++) { g.fillStyle = ((i >> 3) + i) & 1 ? dark : light; g.fillRect(G.ox + (i & 7) * G.s + 1.5, G.oy + (i >> 3) * G.s + 1.5, G.s - 3, G.s - 3); }
  },
  cell(g, s, slot) { tile(g, 0, 0, 1000, 1000, slot.tint, Math.round(slot.x + slot.y * 9), 40); },
  face(g, s, slot, pal, v, now) {
    const e = s.p.find(q => q[0] === slot.id); let c = e ? e[1] : '.'; const me = mine(c);
    if (g.carve) {                                         // what was taken keeps its shape while it falls to sand
      const was = v.men ||= {}; if (e) was[slot.id] = c; else c = was[slot.id] || '.';
      if (c !== '.') statue(g, s, slot, pal, v, now, c, e && (c === 'k' || c === 'K') && verdict(s) === (me ? 'lost' : 'won'));
      return;
    }
    if (c === '.') return;
    g.save();
    if ((c === 'k' || c === 'K') && verdict(s) === (me ? 'lost' : 'won')) { g.translate(500, 610); g.rotate(-Math.PI / 2); g.translate(-500, -500); }   // a beaten king lies down
    figure(g, c.toUpperCase(), me ? pal.me : pal.foe, me ? pal.meRim : pal.foeRim, fine(g, 1000, 60) ? slot.tint : null);
    g.restore();
  },
  over(g, s, pal) {
    const o = look(s), a = G.s / 2, mid = i => [G.ox + (i & 7) * G.s + a, G.oy + (i >> 3) * G.s + a];
    // in the round the marks lie on the squares, under the feet of the pieces
    const lay = (z, h, glow = 0) => { if (g.carve) { g.at(z, h); g.glow = glow; } };
    const frame = (i, w, inset, color) => { const [x, y] = mid(i), h = a - inset; g.strokeStyle = color; g.lineWidth = w; g.strokeRect(x - h, y - h, 2 * h, 2 * h); };
    lay(8, 5);
    for (const i of s.last) fade(g, .55, () => frame(i, 5, 6, pal.ink));
    for (const [from, king, w] of o.rays) {                // the line of a check, from the piece that gives it
      const [x, y] = mid(from), [u, v] = mid(king), d = Math.hypot(u - x, v - y), cx = (u - x) / d, cy = (v - y) / d;
      const body = w ? pal.accent : pal.foe, rim = w ? pal.bg : pal.foeRim;
      const p = (l, t) => [x + cx * l - cy * t, y + cy * l + cx * t], ray = [p(52, 5), p(d - 62, 5), p(d - 62, 17), p(d - 36, 0), p(d - 62, -17), p(d - 62, -5), p(52, -5)];
      g.lineJoin = 'miter'; lay(8, 7); frame(king, 15, 1, rim); lay(9, 10, .5); frame(king, 8, 1, body);
      lay(9, 9); line(g, [...ray, ray[0]], 9, rim); lay(10, 14, .5); poly(g, ray, body);
    }
    if (!s.sel) return;
    const at0 = squareOf(s, s.sel);
    g.lineJoin = 'miter'; lay(8, 6); frame(at0, 14, 1, pal.bg); lay(9, 10, .5); frame(at0, 8, 1, pal.accent);
    for (const t of o.to[at0] || []) {
      const [x, y] = mid(t), e = at(s, t);
      if (e && e[1] !== '.') {                             // a capture: four gold corners
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [[x + i * 54, y + j * 54], [x + i * 22, y + j * 54], [x + i * 54, y + j * 22]]; lay(8, 6); line(g, [...c, c[0]], 6, pal.bg); lay(9, 10, .5); poly(g, c, pal.accent); }
      } else { lay(8, 6); disc(g, x, y, 21, pal.bg); lay(9, 11, .5); disc(g, x, y, 14, pal.accent); }
    }
  },

  act(s, a, ctx) {
    if (a.type !== 'tap' || !a.slot || s.t !== 1) return false;
    const i = squareOf(s, a.slot);
    if (i < 0) return false;
    const e = at(s, i), c = e ? e[1] : '.', { to, chk } = look(s);
    if (mine(c)) {
      if (e[0] === s.sel) { s.sel = ''; ctx.sound('tick'); return true; }
      if (!to[i]) { ctx.sound('no'); ctx.say(chk ? 'You are in check, and this piece cannot help.' : 'This piece has nowhere to go.'); return false; }
      s.sel = e[0]; ctx.sound('tick'); return true;
    }
    if (!s.sel) { ctx.sound('no'); return false; }
    const from = squareOf(s, s.sel);
    if (!(to[from] || []).includes(i)) {
      if (his(c)) { ctx.sound('no'); return false; }
      s.sel = ''; ctx.sound('tick'); return true;
    }
    ctx.sound(play(s, from, i) ? 'clear' : 'place');
    if (!verdict(s) && forfeit(s)) ctx.say('The enemy loses a turn. Move again.');
    return true;
  },
  pending(s) { return s.t === 2 && !verdict(s) ? 500 : 0; },
  step(s, ctx) {
    load(s); past = s.past;
    const h = s.h, err = 340 * (1 - h) ** 2;
    const r = h < .6 ? think(1, 6000, h < .2 ? 1 : 2, () => (ctx.rng.f() + ctx.rng.f() - 1) * err) : think(1, 2000 + 9000 * (h - .6) / .4);
    if (!r.m) { s.t = 1; return; }
    play(s, x64(r.m & 127), x64(r.m >> 7)); ctx.sound('reply');
  },
  status: verdict,

  boon(s, id, ctx) {
    let say = gift(s, id); if (say === null) return 'There is nothing left here to change.';
    // a gift must never end the game against you, and a king left alone by a gift gives up
    for (let st = verdict(s); st !== 'won'; st = verdict(s)) {
      const v = strongest(s);
      if (!v) { s.yield = 1; say = say ? say + ', and the enemy king yields' : 'The enemy king yields'; break; }
      if (st === null) break;
      say += `, and the enemy ${word(v[1])} with it`; v[1] = '.';
    }
    if (!s.yield) { stamp(s); forfeit(s); }
    return (say || 'The enemy king yields') + '.';
  },
  /** The piece that gives mate. If you cannot move, the king that is shut in; if nothing gets on, the piece that keeps going to and fro. */
  wound(s) {
    const o = look(s), by = o.rays.filter(r => !r[2]).map(r => at(s, r[0])), king = c => s.p.find(e => e[1] === c)[0];
    if (s.t === 1 && !o.mine) return by.length ? (by.find(e => e[2] === s.last[1]) || by.sort((a, b) => RANK[b[1]] - RANK[a[1]])[0])[0] : king('K');
    if (s.t === 2 && !o.his) return king('k');
    const e = at(s, s.last[1]); return e && his(e[1]) && e[1] !== 'k' ? e[0] : strongest(s)?.[0] || king('k');
  },
  revive(s, id, ctx) {
    const o = look(s), mated = s.t === 1 && !o.mine && o.chk, shut = s.t === 1 && !o.mine && !o.chk, idle = s.t === 2 && !o.his && !o.foeChk, w = this.wound(s), W = s.p.find(e => e[0] === w), e = s.p.find(q => q[0] === id), c = W[1]; let say, more;
    const swap = () => { W[1] = '.'; if (alive(s)) return 'was never there'; W[1] = c.toUpperCase(); if (alive(s)) return 'is yours now'; W[1] = '.'; return 'was never there'; };      // gone, or if that is not enough, on your side
    if (id === w && his(c) && c !== 'k') { s.sel = ''; s.last = []; s.q = 0; s.past = []; say = `Their ${word(c)} ${swap()}`; }
    else if (id === w && shut) {                             // which of them shut the king in? The least of those that would do
      s.sel = ''; s.last = []; s.q = 0; s.past = []; const by = s.p.filter(q => his(q[1]) && q[1] !== 'k').sort((a, b) => RANK[a[1]] - RANK[b[1]]);
      for (const q of by) { const was = q[1]; q[1] = '.'; if (verdict(s) === null) { say = `The ${word(was)} that shut you in was never there`; break; } q[1] = was; }
      if (!say) say = 'Your king is free';
    } else if (id === w && idle) { s.sel = ''; s.last = []; s.q = 0; s.past = []; forfeit(s); say = 'They have no move, so you go again'; }
    else { say = gift(s, id) || 'Their king stays'; if (idle) forfeit(s); if (mated && his(W[1]) && !alive(s)) more = `the ${word(c)} that mated you ${swap()}`; }
    const all = [say, more, ...mend(s)].filter(Boolean), t = all.length > 1 ? all.slice(0, -1).join(', ') + ', and ' + all[all.length - 1] : all[0]; stamp(s); forfeit(s);
    return t[0].toUpperCase() + t.slice(1) + '.';
  },
  stake(s, id) {
    const i = squareOf(s, id), e = i < 0 ? null : at(s, i), c = e ? e[1] : '.';
    if (c === '.') return i < 8 || i > 55 ? 'a knight of yours appears on this square' : 'a pawn of yours appears on this square';
    if (c === 'k') { const v = strongest(s); return v ? `the king stays, but the enemy ${word(v[1])} is taken` : 'the enemy king yields'; }
    if (his(c)) return `the enemy ${word(c)} around you is taken`;
    return above(c, i) ? `the ${word(c)} around you becomes a ${word(above(c, i))}` : 'the enemy loses a turn';
  },
  auto(s) {
    if (s.t !== 1 || verdict(s)) return null;
    const [a, b] = plan(s), id = idAt(s, a);
    return s.sel === id ? { type: 'tap', slot: idAt(s, b) } : { type: 'tap', slot: id, to: idAt(s, b) };
  },
};

/** The two square colours: the tint pale and the tint deep. Lightness and strength are fixed, so chess inside chess
    never fades to grey or glares, and the deep square leans towards the next mineral, so the colour wanders as you go further in. */
const WHEEL = [M.lapis, M.turquoise, M.malachite, M.gold, M.jasper, M.carnelian, M.rose, M.amethyst], pairs = new Map();
const level = (c, L, most) => {
  const [l, a, b] = lab(c), k = Math.hypot(a, b), m = k > most ? mix(c, shade(M.bitumen, l - lab(M.bitumen)[0]), 1 - most / k) : c;
  return shade(m, L - lab(m)[0]);
};
function squares(pal) {
  let p = pairs.get(pal.tint);
  if (!p) {
    const [, a, b] = lab(pal.tint), grey = Math.hypot(a, b) < .045;
    const off = c => { const [, x, y] = lab(c); return -(a * x + b * y) / Math.hypot(x, y); };
    const i = WHEEL.reduce((n, c, j) => (off(c) < off(WHEEL[n]) ? j : n), 0);
    const deep = mix(pal.tint, grey ? M.lapis : WHEEL[(i + 1) % 8], grey ? .3 : .22);
    pairs.set(pal.tint, p = pal.dark ? [level(pal.tint, .6, .112), level(deep, .385, .1)] : [level(pal.tint, .88, .068), level(deep, .725, .09)]);
  }
  return p;
}
