// The figures of sculptor A, in clay. Build: tools/sculpt-a/build.sh [fast] [name ...]
// Everything stands on z = 0, looks towards -y (the viewer) and a little up, like the votive figures of Tell Asmar.
#include "mesher.h"

/* ---------- shared ---------- */
/** the low round drum every person stands on */
static S pedestal(V p) {
  S s = mk(drum(p, .300f, 0, .024f, .007f), BODY); s = U(s, mk(drum(p, .288f, .018f, .046f, .006f), RIM)); return U(s, mk(drum(p, .276f, .040f, .070f, .009f), BODY));
}
/** a ring of hanging tongues of wool, the kaunakes */
static F tier(V p, F R, F zc, F hl, F w, F th, int n, F phase, F slope) {
  F a = atan2f(p.x, -p.y) / TAU * n + phase, i = floorf(a + .5f), best = 1e9f, cs = cosf(slope), sn = sinf(slope);
  if (LOW) return trunk(p, R + sn * hl * .75f, R - sn * hl + .002f, zc - hl * .78f, zc + hl);
  for (int e = 0; e < 2; e++) { F k = e ? (a > i ? i + 1 : i - 1) : i, an = (k - phase) / n * TAU, c = cosf(an), s = sinf(an), r = p.x * s - p.y * c - R, t = p.x * c + p.y * s, z = p.z - zc; V q{t, r * cs + z * sn, -r * sn + z * cs}; F f = clampf(-q.z / hl, -1, 1), ww = w * (1 + .22f * f);
    F d = ellip({q.x * w / ww, q.y, q.z}, {0, 0, 0}, {w, th, hl}); d += .0045f * ss(w * .30f, 0, fabsf(q.x)) * ss(1.0f, .5f, fabsf(f)); best = min(best, d); }
  return best;
}
/** a head, one unit from chin to crown; q.y < 0 is the face */
static S face(V q, F lips = 1) {
  V s{fabsf(q.x), q.y, q.z};
  F d = ellip(q, {0, .08f, .2f}, {.80f, .92f, .84f}); d = smin(d, ellip(q, {0, -.2f, -.3f}, {.62f, .66f, .74f}), .3f); d = smin(d, sphere(s, {.38f, -.5f, -.18f}, .24f), .25f); d = smin(d, sphere(q, {0, -.68f, -.86f}, .17f), .22f);
  d = smax(d, -ellip(s, {.38f, -1.02f, .1f}, {.33f, .24f, .23f}), .09f);
  F br = min(cone(s, {0, -.91f, .33f}, {.36f, -.93f, .46f}, .075f, .085f), cone(s, {.36f, -.93f, .46f}, {.76f, -.5f, .24f}, .085f, .05f)); d = smin(d, br, .05f);
  F no = cone(q, {0, -.88f, .30f}, {0, -1.17f, -.16f}, .08f, .12f); no = smin(no, sphere(s, {.115f, -1.03f, -.2f}, .075f), .05f); d = smin(d, no, .06f);
  if (lips > 0) { F mo = min(cone(s, {0, -.95f, -.46f}, {.2f, -.82f, -.47f}, .045f, .03f), cone(s, {0, -.93f, -.57f}, {.16f, -.83f, -.55f}, .055f, .03f)); d = smin(d, mo, .03f); }
  F ear = ellip(s, {.80f, .1f, .02f}, {.11f, .22f, .32f}); if (!LOW) ear = smax(ear, -ellip(s, {.91f, .03f, .04f}, {.08f, .11f, .2f}), .04f); d = smin(d, ear, .05f);
  S r = mk(d, BODY); r = U(r, mk(ellip(s, {.38f, -.68f, .1f}, {.292f, .180f, .204f}), BLACK)); r = U(r, mk(ellip(s, {.38f, -.625f, .1f}, {.255f, .325f, .172f}), WHITE)); return U(r, mk(sphere(s, {.36f, -.865f, .115f}, .112f), BLACK));
}
static F chest(V q, F deep = 1) { V s{fabsf(q.x), q.y, q.z}; F d = ellip(q, {0, 0, .02f}, {.118f, .092f, .12f}); d = smin(d, box(q, {0, .004f, .112f}, {.142f, .074f * deep, .060f}, .055f), .06f); return smin(d, capsule(s, {0, .010f, .150f}, {.135f, .010f, .140f}, .047f), .03f); }
/** chest, bent arms. The belt is at z = 0, the shoulders at .15. Blocky, like gypsum worked with a chisel. */
static F torso(V q, F deep = 1) {
  V s{fabsf(q.x), q.y, q.z}; F d = chest(q, deep);
  F arm = cone(s, {.176f, .006f, .134f}, {.196f, -.012f, .022f}, .050f, .044f); d = smin(d, arm, .018f);
  F fore = cone(s, {.196f, -.014f, .020f}, {.048f, -.126f, .058f}, .044f, .032f); return smin(d, fore, .014f);
}
static F neck(V p, F z0, F z1, F r) { return cone(p, {0, .010f, z0}, {0, 0, z1}, r * 1.12f, r); }
static F hands(V q) {
  F d = ellip(q, {0, -.130f, .058f}, {.058f, .038f, .040f}); if (LOW) return d - .003f; for (int i = 0; i < 4; i++) d = smin(d, capsule(q, {-.040f + i * .003f, -.150f, .087f - i * .0185f}, {.036f, -.157f, .083f - i * .0185f}, .0100f), .003f); return smin(d, capsule(q, {-.014f, -.140f, .104f}, {.030f, -.150f, .098f}, .0105f), .004f);
}
/** move p into the frame of a head at c, k tall, looking up by `up` */
static V headFrame(V p, V c, F k, F up) { return rotx(p - c, up) * (1 / k); }
/** a horn along a cubic curve */
static F horn(V p, V a, V b, V c, V d, F r0, F r1) { const int N = LOW ? 4 : 9; F best = 1e9f; V u = a; F ru = r0 * .8f; for (int i = 1; i <= N; i++) { F t = F(i) / N, s = 1 - t; V v = a * (s * s * s) + b * (3 * s * s * t) + c * (3 * s * t * t) + d * (t * t * t); F rv = mixf(r0, r1, t * t); best = min(best, cone(p, u, v, ru, rv)); u = v; ru = rv; } return best; }

/* ---------- chess ---------- */
static S pawn(V p) {
  S s = pedestal(p);
  F sk = trunk(p, .206f, .128f, .062f, .290f, .01f); sk = smin(sk, tier(p, .200f, .128f, .064f, .034f, .016f, 18, 0, .33f), .004f); s = U(s, mk(sk, BODY));
  s = U(s, mk(band(p, .128f, .021f, .018f, .284f), RIM)); if (!LOW) s = U(s, mk(band(p, .134f, .013f, .011f, .254f), RIM));
  const F K = .90f; V q = (p - V{0, 0, .288f}) * (1 / K); s = U(s, mk(torso(q) * K, BODY)); s = U(s, mk(hands(q) * K, BODY));
  S h = face(headFrame(p, {0, -.020f, .560f}, .128f, .46f)); h.d *= .128f; if (h.m == BODY) h.d = smin(h.d, neck(p, .42f, .50f, .052f), .02f); return U(s, h);
}
static S bishop(V p) {
  S s = pedestal(p); F sk = trunk(p, .214f, .130f, .062f, .385f, .012f); sk = smin(sk, drum(p, .222f, .066f, .092f, .010f), .02f); s = U(s, mk(sk, BODY));
  // the hem of the robe runs down across the body, like Gudea's
  F hem = p.x * .55f + p.z * .835f - .262f; if (p.y < .05f) { F w = max(fabsf(hem) - .013f, sk - .009f); s = U(s, mk(smax(w, p.y - .02f, .01f), RIM)); }
  const F K1 = .96f; V q = (p - V{0, 0, .382f}) * (1 / K1); F b = torso(q) * K1; s = U(s, mk(b, BODY)); s = U(s, mk(hands(q) * K1, BODY));
  // and up over the left shoulder
  { F pl = -q.x * .60f + q.z * .80f - .045f; F cb = chest(q) * K1, edge = max(cb - .010f, fabsf(pl) - .013f); s = U(s, mk(edge, RIM)); F cloak = max(cb - .005f, pl); s = U(s, mk(max(cloak, -q.z), BODY)); }
  F K = .124f; V h = headFrame(p, {0, -.018f, .672f}, K, .34f); S f = face(h); f.d *= K; if (f.m == BODY) f.d = smin(f.d, neck(p, .54f, .62f, .052f), .02f); s = U(s, f);
  // the tall cap, split from one side, with a pearl on top
  F cap = ellip(h, {0, .1f, .95f}, {.99f, 1.07f, 1.42f}); cap = smax(cap, .44f - h.z + h.y * .12f, .06f); V u = norm(V{.62f, .12f, -.78f}); F slit = fabsf(dot(h - V{-.28f, 0, 1.42f}, u)) - .10f;
  F open = smax(cap, -max(slit, -(h.x + .25f)), .03f); s = U(s, mk(open * K, BODY)); s = U(s, mk((cap + .15f) * K, RIM));
  F brim = max(cap - .07f, fabsf(h.z - .55f - h.y * .12f) - .085f); s = U(s, mk(brim * K, RIM)); return U(s, mk(sphere(h, {0, .1f, 2.44f}, .21f) * K, RIM));
}
static S rook(V p) {
  p.z += 0; S s = mk(box(p, {0, 0, .014f}, {.292f, .292f, .014f}, .006f), BODY); s = U(s, mk(box(p, {0, 0, .036f}, {.280f, .280f, .012f}, .005f), RIM)); s = U(s, mk(box(p, {0, 0, .058f}, {.270f, .270f, .016f}, .007f), BODY));
  p.z += .018f; F ax = fabsf(p.x), ay = fabsf(p.y), n = max(ax, ay), u = min(ax, ay); bool side = ay >= ax; F z = p.z, half = mixf(.240f, .206f, (z - .09f) / .40f);
  F wall = max((n - half) * .996f, max(.08f - z, z - .52f));
  if (!LOW) { F e = fabsf(u - .080f), c = min(u, e); F deep = .018f, in1 = max(fabsf(c) - .025f, max(.140f - z, z - .430f)), in2 = max(fabsf(c) - .0125f, max(.155f - z, z - .415f)); F f1 = max(in1, -(n - half + deep)), f2 = max(in2, -(n - half + deep * 2.1f)); if (!(side && p.y < 0 && u < .058f)) wall = cut(wall, min(f1, f2), .003f); }
  s = U(s, mk(wall, BODY));
  s = U(s, mk(box(p, {0, 0, .460f}, {.222f, .222f, .016f}, .005f), RIM)); 
  F cor = box(p, {0, 0, .505f}, {.238f, .238f, .028f}, .008f); F par = max(box(p, {0, 0, .56f}, {.250f, .250f, .045f}, .006f), -box(p, {0, 0, .60f}, {.182f, .182f, .072f}, .006f));
  // stepped merlons, three to a side
  { F c = u, m; F t = max(n - .250f, .182f - n); m = max(min(max(fabsf(c) - .050f, z - .655f), max(fabsf(c) - .027f, z - .712f)), t); F cx = fabsf(ax - .203f), cy = fabsf(ay - .203f), cc = max(cx, cy); m = min(m, min(max(cc - .047f, z - .655f), max(cc - .027f, z - .712f))); par = min(par, max(m, .55f - z)); }
  s = U(s, mk(min(cor, par), BODY));
  // the high temple within, and the stair that leads up to its door
  s = U(s, mk(box(p, {0, 0, .545f}, {.102f, .102f, .030f}, .005f), BODY)); s = U(s, mk(box(p, {0, 0, .592f}, {.070f, .070f, .032f}, .005f), RIM));
  F y = -p.y; { F t = clampf((.318f - y) / .108f, 0, 1), step = .0215f, zz = .062f + (LOW ? t * .235f : ceilf(t * .235f / step) * step); F st = max(max(ax - .052f, z - zz), max(y - .318f, .18f - y)); st = max(st, -z); F zr = .100f + t * .235f, cheek = max(max(fabsf(ax - .061f) - .014f, z - zr), max(y - .322f, .18f - y)); s = U(s, mk(min(st * .8f, cheek * .8f), BODY));
    F door = max(max(ax - .038f, fabsf(z - .355f) - .062f), max(y - .234f, .19f - y)); F arch = max(max(ax - .056f, fabsf(z - .362f) - .078f), max(y - .243f, .19f - y)); s = U(s, mk(cut(arch, max(max(ax - .038f, z - .417f), .23f - y), .002f), BODY)); s = U(s, mk(door, RIM)); }
  return s;
}
static F poly2(F y, F z, const F (*c)[3], int n, F *arc) { F best = 1e9f, at = 0, acc = 0; for (int i = 0; i + 1 < n; i++) { F ay = c[i][0], az = c[i][1], by = c[i + 1][0], bz = c[i + 1][1], dy = by - ay, dz = bz - az, l2 = dy * dy + dz * dz, t = clampf(((y - ay) * dy + (z - az) * dz) / l2, 0, 1), d = len2(y - ay - dy * t, z - az - dz * t) - mixf(c[i][2], c[i + 1][2], t); if (d < best) { best = d; at = acc + t * sqrtf(l2); } acc += sqrtf(l2); } *arc = at; return best; }
static S knight(V p) {
  S s = pedestal(p); V a{fabsf(p.x), p.y, p.z};
  // neck and breast
  V w{p.x * 1.22f, p.y, p.z}; F nk = cone(w, {0, .030f, .05f}, {0, .075f, .27f}, .238f, .168f); nk = smin(nk, cone(w, {0, .075f, .27f}, {0, .065f, .47f}, .165f, .125f), .06f); nk = smin(nk, cone(w, {0, .065f, .47f}, {0, .005f, .635f}, .125f, .092f), .06f); nk *= .86f; nk = smax(nk, .05f - p.z, .02f); if (!LOW) { V k{p.x * 1.2f, p.y - .036f, p.z}; nk = smin(nk, min(tier(k, .211f, .136f, .054f, .031f, .0145f, 20, 0, .31f), tier(k, .224f, .094f, .042f, .033f, .0150f, 20, .5f, .31f)) * .9f, .003f); }
  // the head, in its own frame: u along the nose, v up from it
  const V poll{0, -.005f, .655f}; const F an = .70f, cs = cosf(an), sn = sinf(an); V r = p - poll; F u = -r.y * cs - r.z * sn, v = -r.y * sn + r.z * cs, ax = a.x; V h{p.x, u, v}, hs{ax, u, v};
  F sk = ellip(h, {0, .035f, .002f}, {.082f, .105f, .088f}); F mz = cone({h.x * 1.12f, h.y, h.z}, {0, .06f, .008f}, {0, .285f, .004f}, .076f, .047f) * .93f; F hd = smin(sk, mz, .04f);
  hd = smin(hd, ellip(hs, {.034f, .075f, -.052f}, {.042f, .082f, .068f}), .022f); hd = smin(hd, ellip(h, {0, .305f, -.004f}, {.053f, .045f, .052f}), .025f); hd = smin(hd, cone(h, {0, .16f, -.048f}, {0, .295f, -.040f}, .034f, .029f), .012f);
  hd = smin(hd, cone(hs, {.030f, .055f, .068f}, {.018f, .24f, .046f}, .018f, .014f), .03f);                      // the bones of the nose
  hd = cut(hd, max(max(fabsf(v + .026f + (u - .28f) * .12f) - .0035f, .215f - u), .02f - ax), .006f); hd = cut(hd, ellip(hs, {.040f, .335f, .016f}, {.016f, .020f, .012f}), .008f);
  hd = cut(hd, ellip(hs, {.098f, .082f, .030f}, {.030f, .034f, .024f}), .012f); hd = smin(hd, cone(hs, {.058f, .045f, .062f}, {.074f, .115f, .050f}, .012f, .009f), .012f);   // eye and brow
  F ears = 1e9f; { V e0{.040f, -.015f, .070f}, e1{.082f, -.062f, .235f}, d = norm(e1 - e0), m = (e0 + e1) * .5f, q = hs - m; F l = dot(q, d); V f = norm(V{.35f, .93f, .25f}); f = norm(f - d * dot(f, d)); V sd = cross(d, f); V e{dot(q, sd), dot(q, f), l}; F ww = .036f * sqrtf(max(.05f, 1 - (l / .115f) * (l / .115f))) + .004f; ears = ellip(e, {0, 0, -.01f}, {.036f, .024f, .108f}); (void)ww; ears = cut(ears, ellip(e, {0, .024f, .004f}, {.021f, .022f, .083f}), .006f); }
  F flesh = smin(nk, hd, .045f), all = smin(flesh, ears, .014f); s = U(s, mk(all, BODY));
  // the mane stands up like a brush, cut in locks
  static const F C[7][3] = {{-.075f, .712f, .020f}, {-.012f, .752f, .034f}, {.075f, .712f, .044f}, {.150f, .605f, .050f}, {.205f, .465f, .052f}, {.236f, .315f, .048f}, {.235f, .165f, .034f}}; F arc, mn = poly2(p.y, p.z, C, 7, &arc); F lock = arc * 46; lock = lock - floorf(lock); F groove = LOW ? 0 : .0085f * (1 - ss(0, .22f, lock) * ss(1, .78f, lock)); F th = .030f - .010f * ss(-.02f, .05f, mn + .045f) + .004f * ss(.0f, .05f, arc);
  F mane = smax(mn + groove, ax - th + groove * .7f, .012f); s = U(s, mk(mane, RIM));
  // straps of the bridle, a collar with drops
  F st = hd - .0065f; F nose = max(st, fabsf(u - .205f + v * .1f) - .0105f), brow = max(st, max(fabsf(u - .012f - v * .25f) - .010f, v - .2f)), chk = max(max(st, fabsf(v + .012f - (u - .1f) * .10f + ss(.12f, .02f, u) * .0f) - .0085f), max(u - .205f, .012f - u)); s = U(s, mk(min(nose, min(brow, chk)), RIM)); s = U(s, mk(ellip(hs, {.062f, .205f, -.014f}, {.016f, .021f, .021f}), RIM));
  F pl = (p.z - .335f) * .93f + (p.y - .07f) * .36f; F col = max(nk - .013f, fabsf(pl) - .024f); s = U(s, mk(smax(col, nk - .013f, .006f), RIM)); 
  if (!LOW) { F g = atan2f(p.x, -(p.y - .07f)) / TAU * 26, i = floorf(g + .5f), an2 = i / 26 * TAU, R = .185f; if (fabsf(an2) < 2.3f) { V c{sinf(an2) * R / 1.22f * 1.02f, .063f - cosf(an2) * R * 1.0f, .292f + cosf(an2) * .068f}; s = U(s, mk(ellip(p, c, {.0165f, .0165f, .027f}), RIM)); } }
  // eyes of shell
  s = U(s, mk(ellip(hs, {.066f, .083f, .031f}, {.0165f, .036f, .0245f}), BLACK)); s = U(s, mk(ellip(hs, {.062f, .083f, .031f}, {.0275f, .0285f, .0180f}), WHITE)); s = U(s, mk(sphere(hs, {.081f, .086f, .031f}, .0125f), BLACK)); return s;
}
static F leaf(V q, F l, F w, F th) {                                           // a poplar leaf from the origin along +x, face up
  F t = clampf(q.x / l, 0, 1), ww = w * (sinf(powf(t, .62f) * PI) * .92f + .04f) ; F d = max(fabsf(q.y) - ww, fabsf(q.z + q.y * q.y * 3 / w * .25f) - th * (1 - .5f * fabsf(q.y) / (ww + .001f))); d = max(d, max(-q.x, q.x - l)); return d * .7f - .0f + .0025f * ss(.012f, 0.f, fabsf(q.y)) * 0;
}
static F blossom(V q, F r, F th, int n = 8) {                                  // a rosette in the xy plane, domed petals
  F a = atan2f(q.y, q.x) / TAU * n, i = floorf(a + .5f), an = i / n * TAU, c = cosf(an), s = sinf(an); V e{q.x * c + q.y * s, -q.x * s + q.y * c, q.z}; return ellip(e, {r * .60f, 0, 0}, {r * .42f, r * .235f, th});
}
static S queen(V p) {
  S s = pedestal(p); F sk = trunk(p, .214f, .118f, .062f, .385f, .01f); static const F Z[4] = {.352f, .268f, .184f, .104f}; for (int i = 0; i < 4; i++) { F R = mixf(.118f, .222f, (.385f - Z[i]) / .323f); sk = smin(sk, tier(p, R + .002f, Z[i] - .004f, .058f, .032f + i * .0035f, .0165f, 13 + i * 2, i * .5f, .31f), .003f); } s = U(s, mk(sk, BODY));
  s = U(s, mk(band(p, .118f, .019f, .017f, .394f), RIM));
  V q = (p - V{0, 0, .392f}) * (1 / .88f); F b = torso(q, 1.0f) * .88f; V as{fabsf(p.x), p.y, p.z}; b = smin(b, sphere(as, {.052f, -.062f, .486f}, .034f), .02f); s = U(s, mk(b, BODY)); s = U(s, mk(hands(q) * .88f, BODY));
  // cape of beads, choker, and the cup of the feast
  { F lo = .518f - p.z - .030f * ss(0, .1f, -p.y), cape = max(b - .007f, max(lo, p.z - .580f)); if (!LOW) { F be = atan2f(p.x, -p.y) / TAU * 40; be -= floorf(be); cape += .004f * (1 - ss(0, .3f, be) * ss(1, .7f, be)); } s = U(s, mk(cape, BODY)); s = U(s, mk(max(b - .0125f, fabsf(lo) - .0085f), RIM)); s = U(s, mk(band(p, .052f, .014f, .020f, .592f), RIM)); }
  { V c = p - V{0, -.150f, .478f}; F r = len2(c.x, c.y); F cup = max(max(r - (.024f + .010f * ss(-.02f, .05f, c.z)), fabsf(c.z - .02f) - .034f), -(max(r - .024f, .03f - c.z))); s = U(s, mk(cup, RIM)); }
  F K = .118f; V h = headFrame(p, {0, -.018f, .676f}, K, .38f), hs{fabsf(h.x), h.y, h.z}; S f = face(h); if (f.m == BODY) f.d = smin(f.d, 9.f, .02f); f.d *= K; if (f.m == BODY) f.d = smin(f.d, neck(p, .54f, .62f, .045f), .02f); s = U(s, f);
  // the great wig: two wings of hair, ribbons of gold across it, a wreath of poplar leaves
  F wig = ellip(h, {0, .22f, .42f}, {1.22f, 1.0f, .82f}); wig = smin(wig, ellip(hs, {.98f, .2f, -.12f}, {.36f, .52f, .62f}), .2f); F faceCut = ellip(h, {0, -1.1f, -.32f}, {.74f, .95f, .92f}); wig = smax(wig, -faceCut, .08f); { F t = h.x * 6.5f; if (!LOW) wig += .035f * (1 - fabsf(sinf(t))); } s = U(s, mk(wig * K, BODY));
  { F g = 1e9f; for (int i = 0; i < 3; i++) { F x = h.y * .82f + h.z * .57f - (-.38f + i * .42f); g = min(g, max(wig - .045f, fabsf(x) - .055f)); } g = max(g, -(h.z - .1f)); s = U(s, mk(g * K, RIM)); }
  if (LOW) { F a = atan2f(h.x, -(h.y - .2f)) / TAU * 13, k = fabsf(a - floorf(a) - .5f) * 2, r = len2(h.x / 1.12f, h.y - .2f), z = h.z - .60f - (r - 1.f) * .28f; s = U(s, mk(max(max(r - 1.12f - .46f * k, .8f - r), fabsf(z) - .07f) * K * .5f, RIM)); }
  else { F a = atan2f(h.x, -(h.y - .2f)), n = 15, i0 = floorf(a / TAU * n + .5f); F best = 1e9f; for (int e = -1; e < 2; e++) { F an = (i0 + e) / n * TAU, c = cosf(an), sn = sinf(an); V d{h.x * sn - (h.y - .2f) * c, h.x * c + (h.y - .2f) * sn, h.z - .60f}; F R = 1.02f + .18f * fabsf(sn); V l{d.x - R, d.y, d.z}; F tl = -.30f; V m{l.x * cosf(tl) + l.z * sinf(tl), l.y, -l.x * sinf(tl) + l.z * cosf(tl)}; best = min(best, leaf(m, .62f, .20f, .05f)); } s = U(s, mk(best * K, RIM)); F cr = len2(h.x / 1.18f, h.y - .2f); (void)cr; }
  s = U(s, mk((max(fabsf(ellip(h, {0, .2f, .60f}, {1.24f, 1.07f, 1.07f})) - .05f, fabsf(h.z - .60f) - .065f)) * K, RIM));
  // the comb behind: five flowers on their stems
  if (LOW) { V c0{0, .78f, .85f}; F best = 1e9f; for (int i = -2; i < 3; i++) { F an = i * .44f, L = 1.32f - .05f * i * i; V up = norm(V{sinf(an), .30f * cosf(an), cosf(an) * .95f}), c = c0 + up * L, nrm = norm(V{0, -.95f, .32f}); nrm = norm(nrm - up * dot(nrm, up)); V q = h - c; F z = dot(q, nrm), r2 = len(q - nrm * z); best = min(best, max(r2 - .30f, fabsf(z) - .075f)); best = min(best, cone(h, c0, c, .11f, .07f)); } s = U(s, mk(best * K, RIM)); s = U(s, mk(ellip(h, {0, .82f, .85f}, {.62f, .16f, .26f}) * K, RIM)); }
  else { F best = 1e9f, heart = 1e9f, stem = 1e9f; V c0{0, .78f, .85f}; for (int i = -2; i < 3; i++) { F an = i * .44f, L = 1.32f - .05f * i * i; V up{sinf(an), .30f * cosf(an), cosf(an) * .95f}; up = norm(up); V c = c0 + up * L, nrm = norm(V{0, -.95f, .32f}); nrm = norm(nrm - up * dot(nrm, up)); V sd = cross(up, nrm); V q = h - c, e{dot(q, sd), dot(q, up), dot(q, nrm)}; best = min(best, blossom(e, .335f, .075f, 8)); heart = min(heart, ellip(e, {0, 0, .02f}, {.105f, .105f, .10f})); stem = min(stem, cone(h, c0, c, .085f, .05f)); } s = U(s, mk(best * K, RIM)); s = U(s, mk(heart * K, LAPIS)); s = U(s, mk(stem * K, RIM)); s = U(s, mk(ellip(h, {0, .82f, .85f}, {.62f, .16f, .26f}) * K, RIM)); }
  // earrings: crescents
  { V c = hs - V{1.16f, -.36f, -.62f}; V e{c.x * .5f + c.y * -.87f, c.y * .5f + c.x * .87f, c.z}; (void)e; F r = len2(c.x, c.z); F cres = max(max(r - .30f, .2f - len2(c.x, c.z - .1f)), fabsf(c.y) - .07f); s = U(s, mk(cres * K, RIM)); }
  return s;
}
static S king(V p) {
  S s = pedestal(p); F sk = trunk(p, .220f, .138f, .062f, .425f, .01f); static const F Z[4] = {.385f, .295f, .202f, .112f}; for (int i = 0; i < 4; i++) { F R = mixf(.138f, .226f, (.425f - Z[i]) / .363f); sk = smin(sk, tier(p, R + .002f, Z[i] - .010f, .064f, .036f + i * .003f, .0185f, 13 + i, i * .5f, .24f), .003f); } s = U(s, mk(sk, BODY));
  s = U(s, mk(band(p, .136f, .023f, .020f, .430f), RIM));
  V q = p - V{0, 0, .432f}; F b = torso(q, 1.12f); s = U(s, mk(b, BODY)); s = U(s, mk(hands(q), BODY));
  // the mantle over one shoulder, edged
  { F pl = q.x * .62f + q.z * .78f - .075f; F cb = chest(q, 1.12f); s = U(s, mk(max(max(cb - .006f, pl), -q.z), BODY)); s = U(s, mk(max(cb - .012f, fabsf(pl) - .0135f), RIM)); }
  F K = .128f; V h = headFrame(p, {0, -.022f, .742f}, K, .38f), hs{fabsf(h.x), h.y, h.z}; S f = face(h, 1); f.d *= K; if (f.m == BODY) f.d = smin(f.d, neck(p, .58f, .68f, .056f), .02f); s = U(s, f);
  // the beard: long waved locks, squared at the end
  { V t = h - V{0, -.76f, -1.16f}; F w = 1 + .22f * ss(-.2f, .9f, t.z); V e{t.x / w, t.y + t.z * .10f, t.z}; F lk = h.x * 9.2f, side = lk / PI, id = floorf(side + .5f), off = side - id; F be = box(e, {0, 0, 0}, {.50f, .22f, .86f}, .15f); F cheeks = ellip(hs, {.44f, -.46f, -.50f}, {.27f, .34f, .42f}); be = smin(be, cheeks, .12f); be = smax(be, h.z + .40f - .38f * ss(.24f, .5f, hs.x), .06f);
    if (!LOW) { be += .075f * powf(fabsf(off) * 2, 2.5f); F wv = h.z * 4.6f + (fmodf(fabsf(id), 2.f) < .5f ? 0 : .5f); wv -= floorf(wv + .5f); be += .055f * powf(fabsf(wv) * 2, 3.f); } s = U(s, mk(be * K * .75f, BODY)); F mu = smin(cone(hs, {.05f, -1.03f, -.36f}, {.36f, -.82f, -.50f}, .065f, .05f), cone(hs, {.36f, -.82f, -.50f}, {.48f, -.72f, -.38f}, .05f, .03f), .03f); s = U(s, mk(mu * K, BODY)); }
  { F hair = ellip(hs, {.62f, .42f, -.42f}, {.36f, .50f, .72f}); hair = max(hair, -.12f - h.y); if (!LOW) { F wv = (h.z + h.y * .3f) * 3.6f; wv -= floorf(wv + .5f); hair += .06f * powf(fabsf(wv) * 2, 3.f); } s = U(s, mk(hair * K * .85f, BODY)); }
  // the horned crown: a cone of felt, three pairs of horns, the star of Shamash
  { F cp = trunk(h - V{0, .08f, 0}, .95f, .50f, .44f, 1.56f, .16f); cp = smax(cp, .44f - h.z + h.y * .12f, .05f); s = U(s, mk(cp * K, BODY)); F fil = max(cp - .055f, fabsf(h.z - .54f - h.y * .12f) - .08f); s = U(s, mk(fil * K, RIM));
    F hn = 1e9f; for (int i = 0; i < 3; i += 1 + LOW) { F z = .78f + i * .30f, g = 1 - .20f * i, y0 = .08f; hn = min(hn, horn(hs, {.02f, y0 - .97f * g, z}, {1.0f * g, y0 - 1.02f * g, z - .06f}, {1.85f * g, y0 - .2f * g, z - .10f}, {1.38f * g, y0 - .22f * g, z + 1.0f * g}, .125f * (1 - .1f * i) * (1 + LOW * .45f), .02f + LOW * .04f)); } s = U(s, mk(hn * K, RIM));
    V c = h - V{0, .08f, 2.02f}; F x = fabsf(c.x), z = fabsf(c.z), n = max(x, z), m = min(x, z), R = .50f; F ar = (m - .20f * (1 - n / R)) * .92f; F x2 = (x + z) * .7071f, m2 = fabsf(x - z) * .7071f; ar = min(ar, (m2 - .15f * (1 - x2 / .30f)) * .92f); ar = smax(ar, fabsf(c.y) - .085f, .03f); F boss = ellip(c, {0, 0, 0}, {.16f, .17f, .16f}); s = U(s, mk(min(ar * .9f, boss) * K, RIM)); s = U(s, mk(ellip(h, {0, .08f, 1.56f}, {.21f, .21f, .12f}) * K, RIM)); }
  return s;
}

/* ---------- tic-tac-toe ---------- */
/** a bundle of seven reeds along x; the ends spread */
static F reeds(V p, F lift, F *spread) { F ax = fabsf(p.x), z = p.z - lift, r = .0345f, best = 1e9f, sp = .058f + .030f * ss(.20f, .40f, ax); *spread = sp + r; best = len2(p.y, z) - r - .004f; best = max(best, ax - .425f); for (int i = 0; i < 6; i++) { F a = i * TAU / 6 + PI / 6, L = .405f + .022f * ((i * 5) % 3 - 1); F y = p.y - cosf(a) * sp, zz = z - sinf(a) * sp * .92f; F d = len2(len2(y, zz), max(ax - L + r, 0.f)) - r; F nd = ax * 8.3f + i * .37f; nd = fabsf(nd - floorf(nd + .5f)) / 8.3f; d -= .0035f * ss(.012f, .0f, nd); best = min(best, d); } return best; }
static S cross_(V p) {
  const F k = .70710678f; V a{(p.x + p.y) * k, (p.y - p.x) * k, p.z}, b{(p.y - p.x) * k, -(p.x + p.y) * k, p.z}; F sa, sb, la = .094f, lb = .094f + .118f * expf(-(b.x / .15f) * (b.x / .15f)); F da = reeds(a, la, &sa), db = reeds(b, lb, &sb) * .82f; S s = mk(min(da, db), BODY);
  auto wires = [&](V q, F l, F sp, F at, int n) { F g = 1e9f; for (int i = 0; i < n; i++) { F u = fabsf(q.x) - at - (i - (n - 1) / 2.f) * .0225f; F r = len2(q.y, (q.z - l) * 1.06f) - sp - .002f; g = min(g, len2(u, r) - .0125f); } return g; };
  F w = min(wires(a, la, sa, .285f, 3), wires(b, lb, sb, .285f, 3) * .85f);
  // the lashing where they cross
  { V c = p - V{0, 0, .155f}; for (int e = 0; e < 2; e++) { V q = e ? V{p.y, -p.x, c.z} : V{p.x, p.y, c.z}; for (int i = -1; i < 2; i++) { F u = q.x - i * .024f, r = powf(powf(fabsf(q.y) / .150f, 3) + powf(fabsf(q.z) / .170f, 3), 1 / 3.f); w = min(w, len2(u, (r - 1) * .150f) - .0128f); } } }
  return U(s, mk(w, RIM));
}
static S coil(V p) {
  F ph = atan2f(p.y, p.x), R = .262f, x = len2(p.x, p.y) - R, z = p.z - .097f, best = 1e9f; for (int k = 0; k < 3; k++) { F a = ph * 7 + k * TAU / 3; F y = x - .043f * cosf(a), w = z - .043f * sinf(a); F e = ph * 7 * 6 + k; (void)e; best = min(best, len2(y, w) - .0475f); } best = max(best * .74f, -p.z - .0f);
  // each strand is itself a cord
  { F th = atan2f(z, x), l = ph * 7 * 3 - th * 5; best += .0032f * (.5f + .5f * sinf(l * 2)); }
  S s = mk(best, BODY); F g = 1e9f; for (int i = 0; i < 4; i++) { F a = ph - (i + .5f) * TAU / 4; a -= floorf(a / TAU + .5f) * TAU; for (int j = -2; j < 3; j++) { F u = a * R - j * .0225f, r = len2(x, z) - .089f; g = min(g, len2(u, r) - .0125f); } } return U(s, mk(g, RIM));
}

/* ---------- discs ---------- */
static F lens(V p, F r, F h, F rd) { F d = drum(p, r, -h, h, rd); return d; }
/** two-faced: yours above, theirs below, a seam of bitumen between */
static S coin(V p) {
  F r = len2(p.x, p.y), z = p.z, body = lens(p, .372f, .058f, .020f); F up = z > 0 ? 1 : 0; F d = body;
  if (up > .5f) { d = smax(d, -max(fabsf(r - .300f) - .013f, .050f - z), .006f); F bowl = max(r - .278f, z - .0f); (void)bowl; d = smax(d, -max(r - .270f, .049f - z), .008f); d = min(d, max(blossom({p.x, p.y, z - .046f}, .245f, .017f, 8), -z)); d = min(d, ellip(p, {0, 0, .047f}, {.05f, .05f, .02f})); }
  else { for (F R : {.300f, .225f, .150f}) d = smax(d, -max(fabsf(r - R) - .013f, .049f + z), .006f); d = smax(d, -ellip(p, {0, 0, -.064f}, {.085f, .085f, .018f}), .006f); }
  S s = mk(d, up > .5f ? BODY : RIM); return U(s, mk(drum(p, .3765f, -.0085f, .0085f, .004f), BLACK));
}
/** five dots, as found in the graves of Ur */
static S token(V p) {
  F r = len2(p.x, p.y); F d = drum(p, .372f, 0, .118f, .026f); d = smax(d, -max(fabsf(r - .312f) - .009f, .108f - p.z), .006f); S s = mk(d, BODY); F g = 1e9f, hole = 1e9f; for (int i = 0; i < 5; i++) { F a = i * TAU / 4 + TAU / 8, R = i == 4 ? 0 : .186f; V c{R * cosf(a), R * sinf(a), .112f}; F e = len2(p.x - c.x, p.y - c.y); hole = min(hole, max(e - .062f, .108f - p.z)); g = min(g, ellip(p, c, {.054f, .054f, .0155f})); } s.d = smax(s.d, -hole, .004f); return U(s, mk(g, RIM));
}
static S ringed(V p) {
  F r = len2(p.x, p.y); F d = drum(p, .372f, 0, .118f, .026f); for (F R : {.300f, .195f}) d = smax(d, -max(fabsf(r - R) - (R > .25f ? .009f : .034f), .106f - p.z), .005f); d = smax(d, -max(r - .078f, .106f - p.z), .005f); S s = mk(d, BODY); return U(s, mk(min(band(p, .195f, .028f, .016f, .110f), ellip(p, {0, 0, .110f}, {.070f, .070f, .022f})), RIM));
}
static S die(V p) {                                                          // its middle at the origin, corners half a unit away. Two corners are pale.
  static const V C[4] = {{0, 0, 1}, {0, -.942809f, -.333333f}, {.816497f, .471405f, -.333333f}, {-.816497f, .471405f, -.333333f}}; F tip = -1e9f, q[4]; int w = 0; for (int i = 0; i < 4; i++) { F t = dot(p, C[i]); q[i] = -t - .5f / 3 + .004f; if (t > tip) { tip = t; w = i; } }
  F d = smax(smax(q[0], q[1], .05f), smax(q[2], q[3], .05f), .05f); if (w != 0 && w != 2) return mk(d, BODY); const F at = .215f; if (tip > at) return mk(max(d - .006f, at - tip), RIM); return mk(max(d, tip - at), BODY);
}
static S pebble(V p) { F d = ellip(p, {0, 0, 0}, {.52f, .455f, .335f}); d += .022f * sinf(p.x * 6.1f + 1.3f) * sinf(p.y * 5.3f + .7f) + .014f * sinf(p.x * 3.f - p.y * 4.f + p.z * 7.f); return mk(d * .9f, BODY); }
/** the side of a pit: from a lip of radius .47 down one unit... scaled in height by the game. Its foot is at z = 0. */
static S bowl(V p) { F r = len2(p.x, p.y), t = clampf(p.z / .22f, 0, 1), R = .398f + .066f * sqrtf(1 - (1 - t) * (1 - t)); F d = max(max((R - r) * .75f, r - .492f), max(p.z - .22f, -p.z)); S s = mk(d, BODY); F lip = torus(p, .474f, .021f, .216f); lip = max(lip, r - .497f); return U(s, mk(lip, RIM)); }
static S bloom(V p) { F d = max(blossom({p.x, p.y, p.z}, .5f, .075f, 8), -p.z), a = atan2f(p.y, p.x) / TAU * 8, i = floorf(a + .5f); (void)i; S s = mk(d, BODY); return U(s, mk(max(ellip(p, {0, 0, .01f}, {.115f, .115f, .085f}), -p.z), RIM)); }

static const Model ALL[] = {
  {"pawn", pawn, {-.34f, -.34f, -.02f}, {.34f, .34f, .74f}, 7000, 860, true, .0034f, 1},
  {"rook", rook, {-.35f, -.35f, -.02f}, {.35f, .35f, .74f}, 7000, 880, true, .0034f, .6f},
  {"knight", knight, {-.34f, -.42f, -.02f}, {.34f, .36f, .98f}, 9000, 890, true, .0034f, 1},
  {"bishop", bishop, {-.34f, -.34f, -.02f}, {.34f, .34f, 1.04f}, 8000, 880, true, .0034f, 1},
  {"queen", queen, {-.34f, -.36f, -.02f}, {.34f, .40f, 1.12f}, 9400, 890, true, .0030f, 1},
  {"king", king, {-.34f, -.36f, -.02f}, {.34f, .36f, 1.14f}, 9400, 890, true, .0030f, 1},
  {"cross", cross_, {-.45f, -.45f, -.02f}, {.45f, .45f, .36f}, 8000, 890, true, .0034f, 1},
  {"coil", coil, {-.40f, -.40f, -.02f}, {.40f, .40f, .22f}, 7000, 880, true, .0032f, 1},
  {"coin", coin, {-.40f, -.40f, -.08f}, {.40f, .40f, .09f}, 3200, 890, false, .0030f, .6f},
  {"token", token, {-.40f, -.40f, -.02f}, {.40f, .40f, .15f}, 2200, 760, true, .0030f, .5f},
  {"ringed", ringed, {-.40f, -.40f, -.02f}, {.40f, .40f, .15f}, 2400, 680, true, .0030f, .5f},
  {"die", die, {-.52f, -.52f, -.22f}, {.52f, .40f, .54f}, 700, 160, false, .0050f, .5f},
  {"pebble", pebble, {-.60f, -.55f, -.42f}, {.60f, .55f, .42f}, 420, 110, false, .0100f, 1},
  {"bowl", bowl, {-.51f, -.51f, -.02f}, {.51f, .51f, .25f}, 1500, 380, true, .0040f, .5f},
  {"bloom", bloom, {-.53f, -.53f, -.02f}, {.53f, .53f, .11f}, 1200, 260, true, .0040f, .6f},
};
int main(int n, char **a) { F fast = atof(a[2]); for (auto &m : ALL) { bool want = n < 4; for (int i = 3; i < n; i++) if (!strcmp(a[i], m.name)) want = true; if (want) sculpt(m, a[1], fast); } }
