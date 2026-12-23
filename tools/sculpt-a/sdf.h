// Clay: signed distance functions and the ways to join them. Units: 1 = one cell of a board.
#pragma once
#include <cmath>
#include <algorithm>
#include <vector>
#include <cstdint>
using std::min; using std::max;
typedef float F;
const F PI = 3.14159265f, TAU = 6.2831853f;
struct V { F x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, F k) { return {a.x * k, a.y * k, a.z * k}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
static inline F dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline F len(V a) { return sqrtf(dot(a, a)); }
static inline F len2(F a, F b) { return sqrtf(a * a + b * b); }
static inline V norm(V a) { F l = len(a); return l > 1e-12f ? a * (1 / l) : V{0, 0, 1}; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline F clampf(F x, F a, F b) { return x < a ? a : x > b ? b : x; }
static inline F mixf(F a, F b, F t) { return a + (b - a) * t; }
static inline V mixv(V a, V b, F t) { return a + (b - a) * t; }
static inline F ss(F a, F b, F x) { F t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline V rotx(V p, F a) { F c = cosf(a), s = sinf(a); return {p.x, c * p.y - s * p.z, s * p.y + c * p.z}; }
static inline V roty(V p, F a) { F c = cosf(a), s = sinf(a); return {c * p.x + s * p.z, p.y, -s * p.x + c * p.z}; }
static inline V rotz(V p, F a) { F c = cosf(a), s = sinf(a); return {c * p.x - s * p.y, s * p.x + c * p.y, p.z}; }

static inline F smin(F a, F b, F k) { F h = max(k - fabsf(a - b), 0.f) / k; return min(a, b) - h * h * k * .25f; }
static inline F smax(F a, F b, F k) { return -smin(-a, -b, k); }
static inline F cut(F a, F b, F k = .004f) { return smax(a, -b, k); }        // a without b

static inline F sphere(V p, V c, F r) { return len(p - c) - r; }
static inline F ellip(V p, V c, V r) { p = p - c; F k0 = len(p / r), k1 = len(p / (r * r)); return k1 < 1e-9f ? -min(r.x, min(r.y, r.z)) : k0 * (k0 - 1) / k1; }
static inline F capsule(V p, V a, V b, F r) { V pa = p - a, ba = b - a; F h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1); return len(pa - ba * h) - r; }
/** a capsule that changes its radius from r1 to r2 */
static inline F cone(V p, V a, V b, F r1, F r2) { V pa = p - a, ba = b - a; F h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1); return len(pa - ba * h) - mixf(r1, r2, h); }
static inline F box(V p, V c, V h, F r = 0) { V q = {fabsf(p.x - c.x) - h.x + r, fabsf(p.y - c.y) - h.y + r, fabsf(p.z - c.z) - h.z + r}; return len({max(q.x, 0.f), max(q.y, 0.f), max(q.z, 0.f)}) + min(max(q.x, max(q.y, q.z)), 0.f) - r; }
/** a drum about the z axis, from z0 to z1 */
static inline F drum(V p, F r, F z0, F z1, F rd = 0) { F x = len2(p.x, p.y) - r + rd, y = fabsf(p.z - (z0 + z1) / 2) - (z1 - z0) / 2 + rd; return min(max(x, y), 0.f) + len2(max(x, 0.f), max(y, 0.f)) - rd; }
/** a cone's trunk about z */
static inline F trunk(V p, F r0, F r1, F z0, F z1, F rd = 0) { F t = (p.z - z0) / (z1 - z0), R = mixf(r0, r1, t), k = 1 / sqrtf(1 + (r1 - r0) * (r1 - r0) / ((z1 - z0) * (z1 - z0))); F x = (len2(p.x, p.y) - R) * k + rd, y = max(z0 - p.z, p.z - z1) + rd; return min(max(x, y), 0.f) + len2(max(x, 0.f), max(y, 0.f)) - rd; }
static inline F torus(V p, F R, F r, F z = 0) { return len2(len2(p.x, p.y) - R, p.z - z) - r; }
/** an upright ring with an elliptic section */
static inline F band(V p, F R, F rr, F rz, F z) { F a = (len2(p.x, p.y) - R) / rr, b = (p.z - z) / rz; F l = len2(a, b), g = len2(a / rr, b / rz); return g < 1e-9f ? -min(rr, rz) : l * (l - 1) / g; }

const int BODY = 0, RIM = 1, WHITE = 2, BLACK = 3, GOLD = 4, LAPIS = 5, RED = 6;
struct S { F d; int m; };                                                    // a distance and what it is made of
static inline S U(S a, S b) { return a.d < b.d ? a : b; }
static inline S mk(F d, int m) { return {d, m}; }
