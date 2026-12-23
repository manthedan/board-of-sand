// Clay to stone: dual contouring, then edge collapse that spends triangles where light would show them,
// then normals and occlusion measured on the clay itself.
#pragma once
#include "sdf.h"
#include <cstdio>
#include <cstring>
#include <queue>
#include <string>
#include <functional>
#include <omp.h>
typedef S (*Field)(V);
static int LOW = 0;                     // the small version is cut from simpler clay: models leave out what nobody could see
struct Model { const char *name; Field f; V lo, hi; int big, small; bool ground; F h; F feather; };

struct Q4 { double a[10] = {0};
  void plane(double x, double y, double z, double d, double w) { double p[4] = {x, y, z, d}; int k = 0; for (int i = 0; i < 4; i++) for (int j = i; j < 4; j++) a[k++] += w * p[i] * p[j]; }
  void add(const Q4 &q) { for (int i = 0; i < 10; i++) a[i] += q.a[i]; }
  double at(V v) const { double x = v.x, y = v.y, z = v.z; return a[0] * x * x + 2 * a[1] * x * y + 2 * a[2] * x * z + 2 * a[3] * x + a[4] * y * y + 2 * a[5] * y * z + 2 * a[6] * y + a[7] * z * z + 2 * a[8] * z + a[9]; }
  bool best(V &o) const { double m[3][4] = {{a[0], a[1], a[2], -a[3]}, {a[1], a[4], a[5], -a[6]}, {a[2], a[5], a[7], -a[8]}}; double tr = a[0] + a[4] + a[7];
    double d = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]); if (fabs(d) < 1e-5 * tr * tr * tr) return false;
    auto det = [&](int c) { double n[3][3]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) n[i][j] = j == c ? m[i][3] : m[i][j]; return n[0][0] * (n[1][1] * n[2][2] - n[1][2] * n[2][1]) - n[0][1] * (n[1][0] * n[2][2] - n[1][2] * n[2][0]) + n[0][2] * (n[1][0] * n[2][1] - n[1][1] * n[2][0]); };
    o = {F(det(0) / d), F(det(1) / d), F(det(2) / d)}; return true; } };

struct Mesh { std::vector<V> v; std::vector<V> n; std::vector<F> ao; std::vector<int> t, m; };

static V grad(Field f, V p, F e) { const F k = .57735f; V a{k, -k, -k}, b{-k, -k, k}, c{-k, k, -k}, d{k, k, k}; return norm(a * f(p + a * e).d + b * f(p + b * e).d + c * f(p + c * e).d + d * f(p + d * e).d); }

static F occlusion(Field f, V p, V n, bool ground, int N, F reach) {
  V u = norm(fabsf(n.z) < .9f ? cross(n, {0, 0, 1}) : cross(n, {1, 0, 0})), w = cross(n, u); F sum = 0, all = 0; p = p + n * .003f;
  for (int i = 0; i < N; i++) {
    F r = sqrtf((i + .5f) / N), a = i * 2.3999632f; V d = u * (r * cosf(a)) + w * (r * sinf(a)) + n * sqrtf(max(0.f, 1 - r * r)); F t = .004f, hit = 1;
    for (int s = 0; s < 40 && t < reach; s++) { V q = p + d * t; if (ground && q.z < 0) { hit = .42f + .58f * min(1.f, t / reach); break; } F x = f(q).d; if (x < .0006f) { hit = .75f * (t / reach) * (t / reach); break; } t += max(x * .85f, .003f); }
    sum += hit; all += 1;
  }
  return sum / all;
}

static Mesh contour(const Model &M) {
  Field f = M.f; F h = M.h; const int B = 8; int nx = (int(ceilf((M.hi.x - M.lo.x) / h)) + B - 1) / B * B, ny = (int(ceilf((M.hi.y - M.lo.y) / h)) + B - 1) / B * B, nz = (int(ceilf((M.hi.z - M.lo.z) / h)) + B - 1) / B * B;
  int X = nx + 1, Y = ny + 1; auto id = [&](int i, int j, int k) { return size_t(k) * Y * X + size_t(j) * X + i; }; auto at = [&](int i, int j, int k) { return V{M.lo.x + i * h, M.lo.y + j * h, M.lo.z + k * h}; };
  std::vector<F> d(size_t(X) * Y * (nz + 1), 1.f); int bx = nx / B, by = ny / B, bz = nz / B; std::vector<char> on(bx * by * bz, 0); F rad = h * B * .87f * 1.5f + .012f;
  #pragma omp parallel for collapse(3) schedule(dynamic, 16)
  for (int c = 0; c < bz; c++) for (int b = 0; b < by; b++) for (int a = 0; a < bx; a++) { F x = f(at(a * B + B / 2, b * B + B / 2, c * B + B / 2)).d; on[(c * by + b) * bx + a] = fabsf(x) < rad ? 1 : x < 0 ? 2 : 0; }
  for (int c = 0; c < bz; c++) for (int b = 0; b < by; b++) for (int a = 0; a < bx; a++) if (on[(c * by + b) * bx + a] == 2) for (int k = 0; k <= B; k++) for (int j = 0; j <= B; j++) for (int i = 0; i <= B; i++) d[id(a * B + i, b * B + j, c * B + k)] = -1;
  #pragma omp parallel for collapse(3) schedule(dynamic, 8)
  for (int c = 0; c < bz; c++) for (int b = 0; b < by; b++) for (int a = 0; a < bx; a++) if (on[(c * by + b) * bx + a] == 1) for (int k = 0; k <= B; k++) for (int j = 0; j <= B; j++) for (int i = 0; i <= B; i++) { int I = a * B + i, J = b * B + j, K = c * B + k; d[id(I, J, K)] = f(at(I, J, K)).d; }
  std::vector<int> cell(size_t(nx) * ny * nz, -1); auto cid = [&](int i, int j, int k) { return size_t(k) * ny * nx + size_t(j) * nx + i; }; Mesh o; std::vector<std::vector<std::pair<size_t, V>>> parts(bz);
  #pragma omp parallel for schedule(dynamic, 1)
  for (int c = 0; c < bz; c++) for (int b = 0; b < by; b++) for (int a = 0; a < bx; a++) for (int k = c * B; k < c * B + B; k++) for (int j = b * B; j < b * B + B; j++) for (int i = a * B; i < a * B + B; i++) {
    if (on[(c * by + b) * bx + a] != 1) continue; F q[8]; int s = 0; for (int e = 0; e < 8; e++) { q[e] = d[id(i + (e & 1), j + (e >> 1 & 1), k + (e >> 2))]; if (q[e] < 0) s |= 1 << e; } if (s == 0 || s == 255) continue;
    static const int E[12][2] = {{0, 1}, {2, 3}, {4, 5}, {6, 7}, {0, 2}, {1, 3}, {4, 6}, {5, 7}, {0, 4}, {1, 5}, {2, 6}, {3, 7}}; double A[6] = {0}, bb[3] = {0}; V mass{0, 0, 0}; int n = 0; V P[12], N[12];
    for (auto &e : E) { if ((s >> e[0] & 1) == (s >> e[1] & 1)) continue; auto cor = [&](int c) { return at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)); }; V p0 = cor(e[0]), p1 = cor(e[1]); F a0 = q[e[0]], a1 = q[e[1]], lo = 0, hi = 1, t = .5f;
      for (int it = 0; it < 7; it++) { t = it % 2 ? (lo + hi) / 2 : clampf(lo + (hi - lo) * a0 / (a0 - a1), lo, hi); F x = f(mixv(p0, p1, t)).d; if ((x < 0) == (a0 < 0)) { lo = t; a0 = x; } else { hi = t; a1 = x; } if (fabsf(x) < 1e-5f) break; }
      P[n] = mixv(p0, p1, t); N[n] = grad(f, P[n], h * .12f); mass = mass + P[n]; n++; }
    mass = mass * (1.f / n); double lam = .03 * n; A[0] = A[3] = A[5] = lam;
    for (int e = 0; e < n; e++) { V m = N[e]; double r = dot(m, P[e] - mass); A[0] += m.x * m.x; A[1] += m.x * m.y; A[2] += m.x * m.z; A[3] += m.y * m.y; A[4] += m.y * m.z; A[5] += m.z * m.z; bb[0] += m.x * r; bb[1] += m.y * r; bb[2] += m.z * r; }
    double c0 = A[3] * A[5] - A[4] * A[4], c1 = A[2] * A[4] - A[1] * A[5], c2 = A[1] * A[4] - A[2] * A[3], D = A[0] * c0 + A[1] * c1 + A[2] * c2; V x{F((c0 * bb[0] + c1 * bb[1] + c2 * bb[2]) / D), F((c1 * bb[0] + (A[0] * A[5] - A[2] * A[2]) * bb[1] + (A[1] * A[2] - A[0] * A[4]) * bb[2]) / D), F((c2 * bb[0] + (A[1] * A[2] - A[0] * A[4]) * bb[1] + (A[0] * A[3] - A[1] * A[1]) * bb[2]) / D)};
    x = x + mass; V l = at(i, j, k); F g = h * .1f; x = {clampf(x.x, l.x - g, l.x + h + g), clampf(x.y, l.y - g, l.y + h + g), clampf(x.z, l.z - g, l.z + h + g)}; parts[c].push_back({cid(i, j, k), x});
  }
  for (auto &p : parts) for (auto &q : p) { cell[q.first] = o.v.size(); o.v.push_back(q.second); }
  auto quad = [&](int a, int b, int c, int e, bool flip) { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (flip) std::swap(b, e); if (len(o.v[a] - o.v[c]) <= len(o.v[b] - o.v[e])) for (int q : {a, b, c, a, c, e}) o.t.push_back(q); else for (int q : {a, b, e, b, c, e}) o.t.push_back(q); };
  for (int k = 1; k < nz; k++) for (int j = 1; j < ny; j++) for (int i = 1; i < nx; i++) { F a = d[id(i, j, k)]; bool s = a < 0; 
    if (s != (d[id(i + 1, j, k)] < 0)) quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], !s);
    if (s != (d[id(i, j + 1, k)] < 0)) quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], !s);
    if (s != (d[id(i, j, k + 1)] < 0)) quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], !s); }
  // what is each triangle made of? (and leave out the sole nobody sees)
  int T = o.t.size() / 3; std::vector<int> mat(T); 
  #pragma omp parallel for schedule(static)
  for (int t = 0; t < T; t++) { V a = o.v[o.t[t * 3]], b = o.v[o.t[t * 3 + 1]], c = o.v[o.t[t * 3 + 2]], g = (a + b + c) * (1 / 3.f), n = norm(cross(b - a, c - a)); mat[t] = M.ground && g.z < h * .8f && n.z < -.6f ? -1 : f(g).m; }
  // straighten the seams: a triangle follows its neighbours
  for (int pass = 0; pass < 3; pass++) { std::vector<std::vector<int>> vt(o.v.size()); for (int t = 0; t < T; t++) for (int e = 0; e < 3; e++) vt[o.t[t * 3 + e]].push_back(t); std::vector<int> nm = mat;
    #pragma omp parallel for schedule(static)
    for (int t = 0; t < T; t++) { if (mat[t] < 0) continue; int cnt[8] = {0}; for (int e = 0; e < 3; e++) { int a = o.t[t * 3 + e], b = o.t[t * 3 + (e + 1) % 3]; for (int q : vt[a]) if (q != t && mat[q] >= 0 && (o.t[q * 3] == b || o.t[q * 3 + 1] == b || o.t[q * 3 + 2] == b)) cnt[mat[q]]++; } for (int k = 0; k < 8; k++) if (cnt[k] >= 2 && k != mat[t]) nm[t] = k; } mat = nm; }
  std::vector<int> nt; for (int t = 0; t < T; t++) if (mat[t] >= 0) { for (int e = 0; e < 3; e++) nt.push_back(o.t[t * 3 + e]); o.m.push_back(mat[t]); } o.t = nt; return o;
}

struct Slim {                                                                // edge collapse
  Mesh &M; const Model &mo; int live; std::vector<Q4> q; std::vector<std::vector<int>> vt; std::vector<int> ver; std::vector<char> dead; std::vector<F> area; F kn, ka, reg = 3e-6f; bool loose = false;
  struct E { double c; int a, b, va, vb; V p; bool operator<(const E &o) const { return c > o.c; } }; std::priority_queue<E> heap;
  Slim(Mesh &m, const Model &mo) : M(m), mo(mo), live(m.t.size() / 3), q(m.v.size()), vt(m.v.size()), ver(m.v.size(), 0), dead(m.t.size() / 3, 0), area(m.v.size(), 0) {
    kn = .0016f * mo.feather; ka = .0035f * mo.feather;
    for (int t = 0; t < live; t++) { int *i = &M.t[t * 3]; V a = M.v[i[0]], b = M.v[i[1]], c = M.v[i[2]], n = cross(b - a, c - a); F A = len(n) / 2; n = norm(n); F o = (M.ao[i[0]] + M.ao[i[1]] + M.ao[i[2]]) / 3, w = .25f + .9f * ss(.05f, .6f, o) * (.55f + .45f * ss(-.6f, .3f, n.z - n.y * .5f)); for (int e = 0; e < 3; e++) { q[i[e]].plane(n.x, n.y, n.z, -dot(n, a), A * w); area[i[e]] += A / 3 * w; vt[i[e]].push_back(t); } }
    for (int t = 0; t < live; t++) for (int e = 0; e < 3; e++) { int a = M.t[t * 3 + e], b = M.t[t * 3 + (e + 1) % 3]; int n = 0, other = -2; for (int x : vt[a]) if (x != t && has(x, b)) { n++; other = M.m[x]; } if (n == 1 && other == M.m[t]) continue; V d = M.v[b] - M.v[a], tn = norm(cross(d, M.v[M.t[t * 3 + (e + 2) % 3]] - M.v[a])), s = norm(cross(d, tn)); F w = dot(d, d) * 4.f; q[a].plane(s.x, s.y, s.z, -dot(s, M.v[a]), w); q[b].plane(s.x, s.y, s.z, -dot(s, M.v[a]), w); }
    std::vector<std::pair<int, int>> es; for (int t = 0; t < live; t++) for (int e = 0; e < 3; e++) { int a = M.t[t * 3 + e], b = M.t[t * 3 + (e + 1) % 3]; if (a < b) es.push_back({a, b}); else { bool twin = false; for (int x : vt[a]) if (x != t) for (int g = 0; g < 3; g++) if (M.t[x * 3 + g] == b && M.t[x * 3 + (g + 1) % 3] == a) twin = true; if (!twin) es.push_back({b, a}); } }
    std::vector<E> v(es.size());
    #pragma omp parallel for schedule(static)
    for (size_t i = 0; i < es.size(); i++) v[i] = make(es[i].first, es[i].second);
    heap = std::priority_queue<E>(std::less<E>(), std::move(v));
  }
  bool has(int t, int v) { return M.t[t * 3] == v || M.t[t * 3 + 1] == v || M.t[t * 3 + 2] == v; }
  E make(int a, int b) {
    Q4 s = q[a]; s.add(q[b]); V A = M.v[a], B = M.v[b], p, mid = (A + B) * .5f; F l = len(A - B); double c; if (!s.best(p) || len(p - mid) > l * 1.2f) { double ca = s.at(A), cb = s.at(B), cm = s.at(mid); p = cm <= ca && cm <= cb ? mid : ca < cb ? A : B; } c = max(0., s.at(p));
    V dn = M.n[a] - M.n[b]; F da = M.ao[a] - M.ao[b], ar = min(area[a], area[b]); c += ar * (dot(dn, dn) * kn * kn + da * da * ka * ka) + (double)reg * l * l * (area[a] + area[b]); return {c, a, b, ver[a], ver[b], p};
  }
  bool collapse(const E &e) {
    int a = e.a, b = e.b; std::vector<int> na, nb; int shared = 0;
    for (int t : vt[a]) if (!dead[t]) { if (has(t, b)) shared++; for (int k = 0; k < 3; k++) if (M.t[t * 3 + k] != a) na.push_back(M.t[t * 3 + k]); } for (int t : vt[b]) if (!dead[t]) for (int k = 0; k < 3; k++) if (M.t[t * 3 + k] != b) nb.push_back(M.t[t * 3 + k]);
    std::sort(na.begin(), na.end()); na.erase(std::unique(na.begin(), na.end()), na.end()); std::sort(nb.begin(), nb.end()); nb.erase(std::unique(nb.begin(), nb.end()), nb.end()); int com = 0; for (int x : na) if (std::binary_search(nb.begin(), nb.end(), x)) com++; if (!shared || (com != shared && !loose)) return false;
    for (int s = 0; s < 2; s++) { int u = s ? b : a, w = s ? a : b; for (int t : vt[u]) { if (dead[t] || has(t, w)) continue; V p[3], r[3]; for (int k = 0; k < 3; k++) { int i = M.t[t * 3 + k]; p[k] = M.v[i]; r[k] = i == u ? e.p : p[k]; } V n0 = cross(p[1] - p[0], p[2] - p[0]), n1 = cross(r[1] - r[0], r[2] - r[0]); F l0 = len(n0), l1 = len(n1); F lm = max(dot(r[1] - r[0], r[1] - r[0]), max(dot(r[2] - r[1], r[2] - r[1]), dot(r[0] - r[2], r[0] - r[2]))); if (l1 < lm * .035f && l1 < l0 * .9f) return false; if (dot(n0, n1) < (loose ? .05f : .35f) * l0 * l1) return false; } }
    F wa = area[a] / (area[a] + area[b] + 1e-12f); M.n[a] = norm(M.n[a] * wa + M.n[b] * (1 - wa)); M.ao[a] = M.ao[a] * wa + M.ao[b] * (1 - wa); M.v[a] = e.p; q[a].add(q[b]); area[a] += area[b];
    std::vector<int> keep; for (int t : vt[a]) if (!dead[t]) { if (has(t, b)) { dead[t] = 1; live--; } else keep.push_back(t); } for (int t : vt[b]) if (!dead[t]) { for (int k = 0; k < 3; k++) if (M.t[t * 3 + k] == b) M.t[t * 3 + k] = a; keep.push_back(t); }
    vt[a] = keep; vt[b].clear(); ver[a]++; ver[b] = -1; for (int x : nb) if (x != a) na.push_back(x); std::sort(na.begin(), na.end()); na.erase(std::unique(na.begin(), na.end()), na.end()); for (int x : na) if (x != b && x != a && ver[x] >= 0) heap.push(make(a, x)); return true;
  }
  void to(int n) { for (int round = 0; round < 6 && live > n; round++) { if (round) { loose = true; for (size_t t = 0; t < dead.size(); t++) if (!dead[t]) for (int e = 0; e < 3; e++) { int a = M.t[t * 3 + e], b = M.t[t * 3 + (e + 1) % 3]; heap.push(make(a, b)); } }
    while (live > n && !heap.empty()) { E e = heap.top(); heap.pop(); if (ver[e.a] != e.va || ver[e.b] != e.vb || e.va < 0 || e.vb < 0) continue; collapse(e); } } }
};

struct Out { std::vector<F> p, n, a; std::vector<int> i; };
/** Normals and occlusion of each corner are averages over the clay it stands for; corners that disagree make an edge. */
static void finish(const Mesh &M, const std::vector<char> &dead, const Model &mo, bool small, Out out[8]) {
  Field f = mo.f; int T = M.t.size() / 3; std::vector<int> ts; for (int t = 0; t < T; t++) if (!dead[t]) ts.push_back(t); int N = ts.size(); std::vector<V> cn(N * 3); std::vector<F> ca(N * 3), cw(N * 3); static const F B[7][2] = {{.02f, .02f}, {.1f, .06f}, {.06f, .1f}, {.24f, .08f}, {.08f, .24f}, {.2f, .2f}, {.36f, .3f}};
  #pragma omp parallel for schedule(dynamic, 32)
  for (int x = 0; x < N; x++) { const int *i = &M.t[ts[x] * 3]; V p[3] = {M.v[i[0]], M.v[i[1]], M.v[i[2]]}, fn = norm(cross(p[1] - p[0], p[2] - p[0])); for (int e = 0; e < 3; e++) { V a = p[e], b = p[(e + 1) % 3], c = p[(e + 2) % 3], sum{0, 0, 0}; F ao = 0, w = 0; int S = small ? 7 : 6;
      for (int s = 0; s < S; s++) { V q = a + (b - a) * (B[s][0] + .01f) + (c - a) * (B[s][1] + .01f), g{0, 0, 1}; F eps = small ? .003f : .0012f; for (int it = 0; it < 3; it++) { F d = f(q).d; g = grad(f, q, eps); q = q - g * clampf(d, -.02f, .02f); } F k = max(0.f, dot(g, fn)); if (k < .15f) continue; k *= s < 3 ? 1.f : .6f; sum = sum + g * k; ao += k * occlusion(f, q, g, mo.ground, 48, .42f); w += k; }
      if (w < .1f) { V q = (a + b + c) * (1 / 3.f); sum = fn; ao = occlusion(f, q, fn, mo.ground, 48, .42f); w = 1; } cn[x * 3 + e] = norm(sum); ca[x * 3 + e] = ao / w; V u = norm(b - a), v = norm(c - a); cw[x * 3 + e] = acosf(clampf(dot(u, v), -1, 1)) * len(cross(p[1] - p[0], p[2] - p[0])); } }
  std::vector<std::vector<int>> vc(M.v.size()); for (int x = 0; x < N; x++) for (int e = 0; e < 3; e++) vc[M.t[ts[x] * 3 + e]].push_back(x * 3 + e); std::vector<int> ref(N * 3, -1); F lim = cosf(small ? .9f : .66f);
  for (size_t v = 0; v < vc.size(); v++) { auto &c = vc[v]; std::vector<int> grp(c.size()); for (size_t i = 0; i < c.size(); i++) grp[i] = i; std::function<int(int)> root = [&](int i) { return grp[i] == i ? i : grp[i] = root(grp[i]); };
    for (size_t i = 0; i < c.size(); i++) for (size_t j = i + 1; j < c.size(); j++) { if (M.m[ts[c[i] / 3]] != M.m[ts[c[j] / 3]]) continue; const int *a = &M.t[ts[c[i] / 3] * 3], *b = &M.t[ts[c[j] / 3] * 3]; int sh = 0; for (int x = 0; x < 3; x++) for (int y = 0; y < 3; y++) if (a[x] == b[y]) sh++; if (sh >= 2 && dot(cn[c[i]], cn[c[j]]) > lim) grp[root(i)] = root(j); }
    for (size_t r = 0; r < c.size(); r++) { if (root(r) != (int)r) continue; V n{0, 0, 0}; F a = 0, w = 0; int m = M.m[ts[c[r] / 3]]; for (size_t i = 0; i < c.size(); i++) if (root(i) == (int)r) { n = n + cn[c[i]] * cw[c[i]]; a += ca[c[i]] * cw[c[i]]; w += cw[c[i]]; } n = norm(n); Out &o = out[m]; int k = o.a.size(); V p = M.v[v]; for (F z : {p.x, p.y, p.z}) o.p.push_back(z); for (F z : {n.x, n.y, n.z}) o.n.push_back(z); o.a.push_back(w > 0 ? a / w : 1); for (size_t i = 0; i < c.size(); i++) if (root(i) == (int)r) ref[c[i]] = k; } }
  for (int x = 0; x < N; x++) for (int e = 0; e < 3; e++) out[M.m[ts[x]]].i.push_back(ref[x * 3 + e]);
}

static void sculpt(const Model &mo, const char *dir, F fast) {
  FILE *o = fopen((std::string(dir) + "/" + mo.name + ".raw").c_str(), "wb"); int cnt[2], n0 = 0; double t0 = omp_get_wtime(); Field f = mo.f;
  for (int k = 0; k < 2; k++) {
    LOW = k; Model m2 = mo; m2.h *= k ? 1.7f : fast; if (k) m2.feather *= .6f; Mesh M = contour(m2); if (!k) n0 = M.t.size() / 3; M.n.resize(M.v.size()); M.ao.resize(M.v.size());
    #pragma omp parallel for schedule(dynamic, 256)
    for (size_t i = 0; i < M.v.size(); i++) { M.n[i] = grad(f, M.v[i], m2.h * .4f); M.ao[i] = occlusion(f, M.v[i], M.n[i], mo.ground, 20, .3f); }
    Slim s(M, m2); s.to(k ? mo.small : mo.big); cnt[k] = s.live; Out out[8]; finish(M, s.dead, mo, k, out);
    for (int m = 0; m < 8; m++) { int h[2] = {(int)out[m].a.size(), (int)out[m].i.size() / 3}; fwrite(h, 4, 2, o); fwrite(out[m].p.data(), 4, out[m].p.size(), o); fwrite(out[m].n.data(), 4, out[m].n.size(), o); fwrite(out[m].a.data(), 4, out[m].a.size(), o); fwrite(out[m].i.data(), 4, out[m].i.size(), o); }
  }
  fclose(o); printf("%-10s %7d -> %d / %d   %.1f s\n", mo.name, n0, cnt[0], cnt[1], omp_get_wtime() - t0);
}
