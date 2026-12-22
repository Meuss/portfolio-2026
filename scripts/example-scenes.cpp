// Path-traces the two pictures of the hero's example sites (src/assets/examples/).
// The site build never runs this; the pictures are committed.
//   clang++ -O3 -ffast-math -march=native -std=c++20 scripts/example-scenes.cpp -o /tmp/scenes
//   /tmp/scenes table 1600 120 > /tmp/table.ppm      (table or chalet, width, rays per pixel)
// then convert the PPM to src/assets/examples/<scene>.jpg.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <string>
#include <thread>
#include <vector>
using namespace std;
typedef float F;
const F PI = 3.14159265f;
struct V {
  F x = 0, y = 0, z = 0;
  V() {}
  V(F a) : x(a), y(a), z(a) {}
  V(F a, F b, F c) : x(a), y(b), z(c) {}
  F operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
};
V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
V operator*(V a, F b) { return {a.x * b, a.y * b, a.z * b}; }
F dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
F len(V a) { return sqrt(dot(a, a)); }
V unit(V a) { return a * (1 / max(len(a), 1e-12f)); }
F clamp01(F v) { return min(max(v, 0.f), 1.f); }
F ease(F a, F b, F v) { F t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }
F mix(F a, F b, F k) { return a + (b - a) * k; }
V mix(V a, V b, F k) { return a + (b - a) * k; }
V roty(V p, F a) { F c = cos(a), s = sin(a); return {c * p.x + s * p.z, p.y, -s * p.x + c * p.z}; }

struct Rng {
  uint32_t s;
  F operator()() { s = s * 747796405u + 2891336453u; uint32_t w = ((s >> ((s >> 28) + 4)) ^ s) * 277803737u; return ((w >> 22) ^ w) / 4294967296.f; }
};
F rand3(int x, int y, int z = 0) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffffff) / 16777216.f; }
F noise(F x, F y, F z = 0) {
  int i = floor(x), j = floor(y), k = floor(z); x -= i; y -= j; z -= k;
  x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  auto l = [&](int m) { return mix(mix(rand3(i, j, k + m), rand3(i + 1, j, k + m), x), mix(rand3(i, j + 1, k + m), rand3(i + 1, j + 1, k + m), x), y); };
  return mix(l(0), l(1), z);
}
F fbm(F x, F y, F z = 0, int o = 5) { F a = .5, v = 0; while (o--) { v += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= .5; } return v; }
F ridged(F x, F y, int o) { F a = .5, v = 0, w = 1; while (o--) { F n = 1 - fabs(2 * noise(x, y) - 1); n *= n; v += a * n * w; w = clamp01(n * 1.6); F t = x * 1.62f - y * 1.2f; y = x * 1.2f + y * 1.62f + 4.1f; x = t + 9.2f; a *= .5; } return v; }

// ---- triangles and the tree that finds them ----
struct Tri { V a, e1, e2, na, nb, nc; int m; };
vector<Tri> tris;
void tri(V a, V b, V c, int m) { V n = unit(cross(b - a, c - a)); tris.push_back({a, b - a, c - a, n, n, n, m}); }
void quad(V a, V b, V c, V d, int m) { tri(a, b, c, m); tri(a, c, d, m); }
/** A smooth surface from a function of (u, v) in 0..1. */
void sheet(int nu, int nv, function<V(F, F)> f, int m) {
  vector<V> p((nu + 1) * (nv + 1)), n(p.size());
  auto at = [&](int i, int j) { return j * (nu + 1) + i; };
  for (int j = 0; j <= nv; j++) for (int i = 0; i <= nu; i++) {
    F u = F(i) / nu, v = F(j) / nv, e = 2e-3; p[at(i, j)] = f(u, v);
    n[at(i, j)] = unit(cross(f(u + e, v) - f(u - e, v), f(u, v + e) - f(u, v - e)));
  }
  auto add = [&](int a, int b, int c) { tris.push_back({p[a], p[b] - p[a], p[c] - p[a], n[a], n[b], n[c], m}); };
  for (int j = 0; j < nv; j++) for (int i = 0; i < nu; i++) { add(at(i, j), at(i + 1, j), at(i + 1, j + 1)); add(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
}
typedef function<V(V)> Place;
void box(V c, V b, int m, Place at) {
  V p[8]; for (int i = 0; i < 8; i++) p[i] = at(c + V(i & 1 ? b.x : -b.x, i & 2 ? b.y : -b.y, i & 4 ? b.z : -b.z));
  int q[6][4] = {{0, 1, 3, 2}, {5, 4, 6, 7}, {4, 0, 2, 6}, {1, 5, 7, 3}, {2, 3, 7, 6}, {4, 5, 1, 0}};
  for (auto &k : q) quad(p[k[0]], p[k[1]], p[k[2]], p[k[3]], m);
}
struct Node { V lo, hi; int left, count; };
vector<Node> nodes;
vector<int> idx;
vector<V> cen;
void build(int n, int from, int count) {
  V lo(1e9), hi(-1e9), cl(1e9), ch(-1e9);
  for (int i = from; i < from + count; i++) {
    Tri &t = tris[idx[i]]; V c = cen[idx[i]];
    for (V p : {t.a, t.a + t.e1, t.a + t.e2}) { lo = {min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)}; hi = {max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)}; }
    cl = {min(cl.x, c.x), min(cl.y, c.y), min(cl.z, c.z)}; ch = {max(ch.x, c.x), max(ch.y, c.y), max(ch.z, c.z)};
  }
  nodes[n] = {lo, hi, from, count};
  if (count <= 4) return;
  V d = ch - cl; int axis = d.x > d.y ? (d.x > d.z ? 0 : 2) : d.y > d.z ? 1 : 2;
  if (d[axis] < 1e-9) return;
  // The cheapest of 15 cuts along the longest side.
  const int B = 16; struct Bin { V lo{1e9f}, hi{-1e9f}; int n = 0; } bins[B];
  auto bin = [&](int i) { return min(B - 1, int((cen[i][axis] - cl[axis]) / d[axis] * B)); };
  auto grow = [](Bin &b, V l, V h, int k) { b.lo = {min(b.lo.x, l.x), min(b.lo.y, l.y), min(b.lo.z, l.z)}; b.hi = {max(b.hi.x, h.x), max(b.hi.y, h.y), max(b.hi.z, h.z)}; b.n += k; };
  for (int i = from; i < from + count; i++) { Tri &t = tris[idx[i]]; Bin &b = bins[bin(idx[i])]; grow(b, t.a, t.a, 1); for (V p : {t.a + t.e1, t.a + t.e2}) grow(b, p, p, 0); }
  auto cost = [](Bin &b) { if (!b.n) return 0.f; V e = b.hi - b.lo; return b.n * (e.x * e.y + e.y * e.z + e.z * e.x); };
  F best = 1e30; int cut = 0;
  for (int k = 1; k < B; k++) { Bin l, r; for (int i = 0; i < B; i++) if (bins[i].n) grow(i < k ? l : r, bins[i].lo, bins[i].hi, bins[i].n); if (!l.n || !r.n) continue; F c = cost(l) + cost(r); if (c < best) { best = c; cut = k; } }
  int mid = partition(idx.begin() + from, idx.begin() + from + count, [&](int i) { return bin(i) < cut; }) - idx.begin();
  if (mid == from || mid == from + count) return;
  int l = nodes.size(); nodes.push_back({}); nodes.push_back({});
  nodes[n].left = l; nodes[n].count = 0;
  build(l, from, mid - from); build(l + 1, mid, from + count - mid);
}
struct Hit { F t; int i; F u, v; };
bool trace(V o, V d, F far, Hit &h, bool any = false) {
  V inv(1 / (fabs(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabs(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabs(d.z) < 1e-9f ? 1e-9f : d.z));
  auto enter = [&](const Node &n) {
    F a = (n.lo.x - o.x) * inv.x, b = (n.hi.x - o.x) * inv.x, c = (n.lo.y - o.y) * inv.y, e = (n.hi.y - o.y) * inv.y, f = (n.lo.z - o.z) * inv.z, g = (n.hi.z - o.z) * inv.z;
    F t0 = max(max(min(a, b), min(c, e)), max(min(f, g), 0.f)), t1 = min(min(max(a, b), max(c, e)), min(max(f, g), h.t)); return t0 <= t1 ? t0 : 1e30f; };
  h.t = far; h.i = -1; int st[96], sp = 0; st[sp++] = 0;
  while (sp) {
    const Node &n = nodes[st[--sp]];
    if (enter(n) >= h.t) continue;
    if (n.count) {
      for (int k = n.left; k < n.left + n.count; k++) {
        const Tri &t = tris[idx[k]]; V p = cross(d, t.e2); F det = dot(t.e1, p); if (fabs(det) < 1e-12f) continue;
        F q = 1 / det; V s = o - t.a; F u = dot(s, p) * q; if (u < 0 || u > 1) continue;
        V r = cross(s, t.e1); F v = dot(d, r) * q; if (v < 0 || u + v > 1) continue;
        F w = dot(t.e2, r) * q; if (w > 1e-4f && w < h.t) { h = {w, idx[k], u, v}; if (any) return true; }
      }
    } else {
      F a = enter(nodes[n.left]), b = enter(nodes[n.left + 1]); int l = n.left;
      if (a < b) { if (b < h.t) st[sp++] = l + 1; if (a < h.t) st[sp++] = l; } else { if (a < h.t) st[sp++] = l; if (b < h.t) st[sp++] = l + 1; }
    }
  }
  return h.i >= 0;
}
bool clear(V p, V d, F far) { Hit h; return !trace(p, d, far, h, true); }

struct Mat { V col; F gloss = 0, rough = .05; V glow{0}; };
struct Scene { V eye, look; F zoom, lens, fog; V haze; function<Mat(V, V &, int)> mat; function<V(V, bool)> sky; function<V(V, V, Rng &)> light; };

// ---- a restaurant's table, in the sun ----
V lemonAt(V p, V c, F yaw, F tilt) { F s = sin(tilt), k = cos(tilt); p = {k * p.x - s * p.y, s * p.x + k * p.y, p.z}; return roty(p, yaw) + c; }
void lemon(V c, F yaw, F tilt, F size = 1) {
  sheet(120, 90, [=](F u, F v) { F a = v * PI, x = cos(a), r = sin(a); F tip = pow(fabs(x), 14.f) * .085f * (x > 0 ? 1 : .5f);
    F b = 1 + .02f * (noise(x * 5 + 9, cos(u * 2 * PI) * 3, sin(u * 2 * PI) * 3) - .5f);
    F pore = .0035f * noise(x * 42 + 50, r * cos(u * 2 * PI) * 34 + 50, r * sin(u * 2 * PI) * 34 + 50);
    F w = .243f * b * pow(max(r, 0.f), .93f) - pore; return lemonAt(V(.315f * x + (x > 0 ? tip : -tip), w * cos(u * 2 * PI), w * sin(u * 2 * PI)) * size, c, yaw, tilt); }, 4);
}
void lathe(V c, vector<pair<F, F>> p, int m) {
  int n = p.size() - 1;
  auto at = [=](F v) { v = clamp01(v) * n; int i = min(int(v), n - 1); F t = v - i; auto g = [&](int k) { return p[min(max(k, 0), n)]; };
    auto cr = [&](F a, F b, F c, F d) { return .5f * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    return pair<F, F>{cr(g(i - 1).first, g(i).first, g(i + 1).first, g(i + 2).first), cr(g(i - 1).second, g(i).second, g(i + 1).second, g(i + 2).second)}; };
  sheet(160, n * 14, [=](F u, F v) { auto [r, y] = at(v); return c + V(r * cos(u * 2 * PI), y, r * sin(u * 2 * PI)); }, m);
}
void branch(V a, V b, V c, int count, F size, int seed) {
  auto at = [=](F t) { return mix(mix(a, b, t), mix(b, c, t), t); };
  sheet(8, 40, [=](F u, F v) { V d = unit(at(v + .01f) - at(v - .01f)), s = unit(cross(d, V(.2, .3, 1))), w = cross(s, d); F r = mix(.014f, .004f, v); return at(v) + s * (r * cos(u * 2 * PI)) + w * (r * sin(u * 2 * PI)); }, 7);
  for (int i = 0; i < count; i++) for (int k = -1; k <= 1; k += 2) {
    F t = .3f + .7f * (i + .3f * rand3(i, k, seed)) / count; V o = at(t), d = unit(at(t + .01f) - at(t - .01f));
    F turn = rand3(i, k + 5, seed) * 2.6f - 1.3f; V side = unit(cross(d, V(0, 0, 1))) * F(k); side = side * cos(turn) + V(0, 0, 1) * sin(turn);
    V ax = unit(d * mix(.6f, 1.3f, rand3(i, k, seed + 1)) + side), w = unit(cross(ax, V(.3f, .5f, 1))), up = cross(w, ax);
    F l = size * mix(.75f, 1.15f, rand3(i, k, seed + 2)) * (1 - .35f * t), bend = mix(-.1f, .16f, rand3(i, k, seed + 3));
    sheet(6, 12, [=](F u, F v) { F r = l * .135f * pow(max(sin(PI * pow(clamp01(v), .8f)), 0.f), .85f) * (u * 2 - 1); return o + ax * (v * l) + w * r + up * (l * bend * v * v + fabs(u * 2 - 1) * l * .02f); }, 6);
  }
}
const V HALF(-.1, .262, 1.5);
Scene table() {
  quad({-30, 0, 30}, {30, 0, 30}, {30, 0, -1.5}, {-30, 0, -1.5}, 0);
  quad({-30, -5, -1.5}, {30, -5, -1.5}, {30, 20, -1.5}, {-30, 20, -1.5}, 1);
  V J(-.38, 0, -.1);
  lathe(J, {{0, 0}, {.24, 0}, {.3, .03}, {.43, .22}, {.5, .47}, {.46, .74}, {.3, .98}, {.17, 1.14}, {.13, 1.3}, {.145, 1.46}, {.2, 1.56}, {.185, 1.575}, {.12, 1.46}, {.105, 1.3}, {.13, 1.12}, {.0, 1.05}}, 2);
  branch(J + V(.02, 1.2, 0), J + V(-.02, 1.85, .02), J + V(.62, 2.1, .25), 11, .34, 3);
  branch(J + V(-.03, 1.2, 0), J + V(-.2, 1.95, .1), J + V(-.86, 2.25, .3), 11, .35, 11);
  branch(J + V(.0, 1.2, .02), J + V(.25, 1.55, .15), J + V(.85, 1.6, .4), 9, .3, 23);
  V B(.95, 0, .35);
  lathe(B, {{0, .05}, {.22, .05}, {.24, 0}, {.28, 0}, {.29, .07}, {.5, .17}, {.7, .36}, {.79, .58}, {.785, .6}, {.76, .585}, {.67, .38}, {.48, .205}, {.25, .12}, {0, .11}}, 3);
  lemon(B + V(-.3, .44, .1), .5, .25); lemon(B + V(.27, .45, .16), -.75, .1); lemon(B + V(.02, .5, -.28), 2.5, -.2); lemon(B + V(.02, .72, .06), 1.0, .22);
  lemon({.52, .236, 1.5}, 2.75, 0);
  // half a lemon, its cut side towards us
  auto half = [](V p) { F c = cos(-.32f), s = sin(-.32f); p = {p.x, c * p.y - s * p.z, s * p.y + c * p.z}; return roty(p, .32f) + HALF; };
  sheet(120, 40, [=](F u, F v) { F a = v * PI / 2; return half(V(.25f * sin(a) * cos(u * 2 * PI), .25f * sin(a) * sin(u * 2 * PI), -.3f * cos(a))); }, 4);
  sheet(120, 12, [=](F u, F v) { return half(V(.25f * v * cos(u * 2 * PI), .25f * v * sin(u * 2 * PI), .006f * (1 - v * v))); }, 5);
  const V sun = unit(V(-1.05, .78, .95));
  Scene s{{-1.12, 1.62, 9}, {-1.12, 1.19, 0}, 2.8, .035, 0, V(0)};
  s.mat = [half](V p, V &n, int m) -> Mat {
    if (m == 0) { F w = sin(p.x * 260) * sin(p.z * 260), f = fbm(p.x * 2, p.z * 2); n = unit(n + V(noise(p.x * 90, p.z * 14) - .5f, 0, noise(p.x * 14, p.z * 90, 3) - .5f) * .16f); return {V(.88, .8, .68) * (.88f + .13f * f + .03f * w)}; }
    if (m == 1) { F f = fbm(p.x * 1.3f, p.y * 1.3f), g = fbm(p.x * 8, p.y * 8, 4); n = unit(n + V(fbm(p.x * 7, p.y * 7, 1) - .5f, fbm(p.x * 7, p.y * 7, 8) - .5f, 0) * .22f); return {V(.66, .185, .085) * (.74f + .3f * f + .2f * g)}; }
    if (m == 2) { F f = fbm(p.x * 4, p.y * 9, p.z * 4); return {mix(V(.006, .035, .032), V(.014, .075, .062), f), .045, .05}; }
    if (m == 3) { F k = noise(p.x * 60, p.y * 60, p.z * 60); return {k > .9f ? V(.5, .42, .33) : V(.9, .85, .76), .04, .07}; }
    if (m == 4) { F g = noise(p.x * 5, p.y * 5, p.z * 5); return {mix(V(.93, .47, .012), V(.92, .57, .03), g), .035, .16}; }
    if (m == 5) { V q = roty(p - HALF, -.32f); F c = cos(.32f), k = sin(.32f); q = {q.x, c * q.y - k * q.z, 0}; F r = len(q) / .25f, a = atan2(q.y, q.x) / (2 * PI) * 10 + 20, e = fabs(a - floor(a) - .5f);
      F skin = (.5f - e) * r; F flesh = ease(.89f, .86f, r) * ease(.07f, .12f, r) * ease(.018f, .04f, skin); F cell = noise(floor(a) * 7 + e * 9, r * 9 + e * 3, 2);
      V c1 = mix(V(.95, .88, .6), mix(V(.95, .66, .1), V(.98, .8, .25), cell), flesh); if (r > .965f) c1 = V(.95, .6, .03); n = unit(n + V(noise(a * 9, r * 26) - .5f, noise(a * 9, r * 26, 5) - .5f, 0) * (.35f * flesh)); return {c1, .045f * flesh, .1}; }
    if (m == 6) return {n.z * n.y > 0 ? V(.2, .27, .1) : V(.33, .38, .24), .03, .3};
    return {V(.23, .15, .08)};
  };
  s.sky = [](V d, bool) { return mix(V(.55, .42, .33), V(.5, .6, .75), ease(-.3, .9, d.y)) * .62f; };
  s.light = [sun](V p, V n, Rng &r) -> V {
    V d = unit(sun + (V(r(), r(), r()) - V(.5)) * .035f); F c = dot(n, d); if (c <= 0) return 0;
    // the window it comes through: one tall opening with glazing bars
    V w = p + d * ((6 - p.z) / d.z); F x = w.x + 7.05f, y = w.y - 6.15f; bool in = fabs(x) < 2.75f && fabs(y) < 2.55f && fabs(x) > .07f && fabs(y - .55f) > .06f;
    if (!in || !clear(p, d, 30)) return 0; return V(1., .82, .62) * (3.f * c); };
  return s;
}

// ---- a chalet in the snow, at dusk ----
F ground(F x, F z) {
  F near = .35f * sin(x * .33f + 1) * sin(z * .27f) + .6f * fbm(x * .4f + 20, z * .4f + 20) + .02f * noise(x * 7, z * 7) + .012f * noise(x * 19, z * 19) - .42f;
  F flat = exp(-(pow((x - 2.9f) / 2.6f, 2.f) + pow((z + .1f) / 2.6f, 2.f))); near = mix(near, 0, flat);
  F back = ease(-5, -26, z) * (1.6f + 1.6f * fbm(x * .16f + 3, z * .16f)); return near + back;
}
void fir(V o, F h, int seed) {
  sheet(8, 2, [=](F u, F v) { F r = h * .018f * (1 - v); return o + V(r * cos(u * 2 * PI), v * h, r * sin(u * 2 * PI)); }, 3);
  int layers = 15 + h * 3;
  for (int l = 0; l < layers; l++) { F t = F(l) / layers; int n = mix(17, 6, t);
    for (int i = 0; i < n; i++) { F a = (i + rand3(l, i, seed)) / n * 2 * PI + l * 2.4f, r = h * .235f * pow(1 - t, .85f) * mix(.75f, 1.12f, rand3(i, l, seed + 1)) + h * .012f, y = h * (.1f + .89f * t) + h * .02f * rand3(i, l, seed + 2);
      V d(cos(a), 0, sin(a)), s(-sin(a), 0, cos(a)); F w = r * .33f + h * .006f;
      sheet(4, 5, [=](F u, F v) { F q = u * 2 - 1, e = w * pow(max(sin(PI * clamp01(v * .86f + .12f)), 0.f), .7f) * (1 - .3f * v); return o + d * (r * v) + s * (e * q) + V(0, y - r * (.62f * v * v - .1f * v) - fabs(q) * e * .55f + .02f * h * .1f * noise(v * 9, q * 5 + i, l), 0); }, 4); } }
}
Scene chalet() {
  sheet(420, 420, [](F u, F v) { F x = mix(-34, 34, u), z = mix(13, -34, v); return V(x, ground(x, z), z); }, 0);
  sheet(200, 150, [](F u, F v) { F x = mix(-7, 11, u), z = mix(12.5, -2, v); return V(x, ground(x, z) + .012f, z); }, 0);
  // the mountains
  sheet(900, 420, [](F u, F v) { F x = mix(-95, 95, u), z = mix(-32, -110, v); F m = exp(-pow((x + 17) / 23.f, 2.f)) * exp(-pow((z + 74) / 17.f, 2.f)) + .72f * exp(-pow((x - 30) / 21.f, 2.f)) * exp(-pow((z + 80) / 17.f, 2.f)) + .5f * exp(-pow((x + 62) / 20.f, 2.f)) * exp(-pow((z + 76) / 18.f, 2.f));
      return V(x, 1.5f + 21 * m * (.45f + .95f * ridged(x * .045f + 5, z * .045f + 2, 8)) + 5 * ease(-34, -60, z) * fbm(x * .08f, z * .08f), z); }, 1);
  Place at = [](V p) { return roty(p, -.42f) + V(2.75, -.02, 0); };
  const F W = 1.42, D = 1.5, EAVE = 1.5, SL = .52, TOP = EAVE + W * SL;
  box({0, .2, 0}, {W, .3, D}, 5, at); box({0, 1., 0}, {W, .5, D}, 2, at);
  for (F z : {-D, D}) tri(at({-W, EAVE, z}), at({W, EAVE, z}), at({0, TOP, z}), 2);
  for (int s : {-1, 1}) {
    const F O = .5, R = W + O;
    auto roof = [=](F u, F v, F up) { return at(V(s * u * R, TOP + .05f - u * R * SL + up, v)); };
    F E = D + .5f;
    quad(roof(0, -E, 0), roof(0, E, 0), roof(1, E, 0), roof(1, -E, 0), 6); quad(roof(0, -E, .07), roof(0, E, .07), roof(1, E, .07), roof(1, -E, .07), 6);
    quad(roof(0, E, 0), roof(1, E, 0), roof(1, E, .07), roof(0, E, .07), 6); quad(roof(1, E, 0), roof(1, -E, 0), roof(1, -E, .07), roof(1, E, .07), 6);
    sheet(60, 90, [=](F u, F v) { F a = clamp01(u), b = clamp01(v), e = pow(max(1 - pow(a, 14.f), 0.f), .5f) * pow(max(1 - pow(fabs(2 * b - 1), 26.f), 0.f), .5f); return roof(u * .99f, mix(-E, E, v) * .99f, .06f + e * (.21f + .06f * noise(a * 5 + s * 9, b * 7))); }, 0);
    for (int k = 0; k < 7; k++) box({s * (W + .22f), TOP - (W + .22f) * SL - .05f, mix(-D, D, k / 6.f)}, {.24, .035, .035}, 6, at);
  }
  box({.55, 2.35, -.6}, {.17, .45, .17}, 5, at); box({.55, 2.82, -.6}, {.21, .04, .21}, 5, at);
  sheet(24, 14, [=](F u, F v) { F a = v * PI / 2; return at(V(.55f + .2f * sin(a) * cos(u * 2 * PI), 2.85f + .13f * cos(a), -.6f + .2f * sin(a) * sin(u * 2 * PI))); }, 0);
  auto window = [&](F x, F y, F w, F h, F z, Place q) {
    quad(q({x - w, y - h, z + .004f}), q({x + w, y - h, z + .004f}), q({x + w, y + h, z + .004f}), q({x - w, y + h, z + .004f}), 7);
    for (int k : {-1, 1}) { box({x + k * w, y, z + .02f}, {.022, h + .022f, .03}, 6, q); box({x, y + k * h, z + .02f}, {w + .022f, .022, .03}, 6, q); box({x + k * (w + .135f), y, z + .012f}, {.1, h + .02f, .014}, 8, q); }
    box({x, y, z + .012f}, {.011, h, .012}, 6, q); box({x, y + h * .25f, z + .012f}, {w, .01, .012}, 6, q);
    box({x, y - h - .04f, z + .05f}, {w + .05f, .02, .05}, 6, q);
  };
  for (F x : {-.8f, .8f}) { window(x, 1.24, .17, .22, D, at); window(x, .47, .2, .19, D, at); }
  window(0, 1.78, .16, .16, D, at); quad(at({-.24, .8, D + .006f}), at({.24, .8, D + .006f}), at({.24, 1.48, D + .006f}), at({-.24, 1.48, D + .006f}), 7);
  for (F x : {-.25f, 0.f, .25f}) box({x, 1.14, D + .02f}, {.018, .35, .025}, 6, at); box({0, 1.49, D + .02f}, {.27, .02, .03}, 6, at);
  box({0, .36, D + .01f}, {.2, .33, .02}, 8, at);
  Place side = [=](V p) { return at(roty(p, -PI / 2)); };
  for (F x : {-.75f, .75f}) { window(x, 1.05, .17, .2, W, side); window(x, .42, .17, .17, W, side); }
  // the balcony
  box({0, .8, D + .27f}, {W + .02f, .035, .28}, 6, at); box({0, 1.15, D + .52f}, {W + .02f, .03, .03}, 6, at); box({0, .9, D + .52f}, {W, .015, .015}, 6, at);
  for (int k = 0; k <= 26; k++) box({mix(-W, W, k / 26.f), 1.0, D + .52f}, {k % 13 ? .025f : .035f, .16, k % 13 ? .01f : .035f}, 6, at);
  sheet(60, 8, [=](F u, F v) { F a = v * PI; return at(V(mix(-W - .04f, W + .04f, u), 1.18f + .045f * sin(a) * (.7f + .6f * noise(u * 14, 3)), D + .52f - .04f * cos(a))); }, 0);
  for (F x : {-W + .05f, W - .05f}) box({x, .4, D + .5f}, {.045, .42, .045}, 6, at);
  F trees[][3] = {{5.6, -1.6, 4.3}, {7.1, .6, 3.3}, {6.9, -4, 5.2}, {4.6, -4.3, 4.7}, {.35, -3.3, 3.7}, {-1.1, -5.4, 4.2}, {1.7, -5.6, 4.6}, {-4.6, -6.2, 3.4}, {-7.6, -7.5, 4.4}, {-6.2, -10, 4.6}, {8.8, -2.6, 5.4}, {-9.6, -4.6, 4.6}};
  int k = 0; for (auto &t : trees) fir({t[0], ground(t[0], t[1]) - .1f, t[1]}, t[2], ++k * 7);
  for (int i = 0; i < 150; i++) { F x = mix(-25, 25, rand3(i, 1)), z = mix(-13, -31, rand3(i, 2)); if (rand3(i, 9) > .35f + .5f * ease(2, 14, fabs(x + 1))) continue; fir({x, ground(x, z) - .1f, z}, mix(2.6f, 4.3f, rand3(i, 3)), i * 13 + 500); }
  const V glow = unit(V(-.9, .2, .5)), moon = unit(V(-.55, .55, .6));
  vector<V> lamps; for (V l : {V(-.8, 1.1, D + .85f), V(.8, 1.1, D + .85f), V(0, .5, D + .8f), V(-.8, .4, D + .7f), V(W + .75f, .7, .3)}) lamps.push_back(at(l));
  Scene s{{0, 1.35, 13.5}, {0, 2.35, 0}, 2.35, .0, .0115, V(.17, .16, .32)};
  s.mat = [at](V p, V &n, int m) -> Mat {
    if (m == 0) { n = unit(n + (V(noise(p.x * 40, p.z * 40, p.y * 40), 0, noise(p.x * 40, p.z * 40, 9)) - V(.5, 0, .5)) * .12f); return {V(.86, .89, .95)}; }
    if (m == 1) { F st = n.y + .3f * (fbm(p.x * .5f, p.y * .5f, p.z * .5f) - .5f); return {mix(V(.13, .13, .17), V(.84, .86, .93), ease(.5, .68, st))}; }
    if (m == 2) { V q = roty(p - V(2.75, 0, 0), .42f); F y = q.y * 7.5f; F gap = ease(0, .09, y - floor(y)); F g = noise((q.x + q.z) * 2.5f, floor(y) * 5, 1), f = noise((q.x + q.z) * 9, q.y * 90, 2); return {V(.27, .125, .055) * ((.62f + .5f * g + .25f * f) * (.25f + .75f * gap))}; }
    if (m == 3) return {V(.12, .08, .06)};
    if (m == 4) { F up = fabs(n.y); F k = ease(.5, .82, up + .55f * (noise(p.x * 7, p.y * 7, p.z * 7) - .5f)); return {mix(V(.018, .05, .045), V(.82, .87, .95), k * .85f)}; }
    if (m == 5) { F f = noise(p.x * 9, p.y * 14, p.z * 9); return {V(.4, .38, .38) * (.5f + .7f * f)}; }
    if (m == 6) return {V(.15, .075, .035)};
    if (m == 7) { V q = roty(p - V(2.75, 0, 0), .42f); F f = noise(q.x * 5 + q.z * 5, q.y * 5, 4); return {V(.1), .04, .02, V(3.4, 1.55, .42) * (.55f + .8f * f)}; }
    return {V(.33, .05, .035)};
  };
  s.sky = [](V d, bool cam) { F y = d.y; V c = mix(V(1., .5, .33), V(.62, .36, .5), ease(-.02, .14, y)); c = mix(c, V(.17, .2, .44), ease(.08, .3, y)); c = mix(c, V(.035, .06, .17), ease(.2, .72, y)); if (!cam) return c * .3f; c = c * .72f;
    F x = d.x / -d.z, h = y / -d.z; int i = floor(x * 260), j = floor(h * 260); F k = rand3(i, j, 7); if (k > .996f) { F a = x * 260 - i - .5f, b = h * 260 - j - .5f; c = c + V(.8, .85, 1) * (ease(.45, .0, sqrt(a * a + b * b)) * ease(.17, .36, y) * rand3(i, j, 8)); } return c; };
  s.light = [=](V p, V n, Rng &r) -> V {
    V v(0); int N = lamps.size(); V l = lamps[min(int(r() * N), N - 1)] + (V(r(), r(), r()) - V(.5)) * .35f, d = l - p; F q = len(d); d = d * (1 / q); F c = dot(n, d);
    if (q < 14 && c > 0 && clear(p, d, q)) v = v + V(1, .46, .14) * (N * .42f * c / (q * q + .15f));
    d = unit(moon + (V(r(), r(), r()) - V(.5)) * .12f); c = dot(n, d); if (c > 0 && clear(p, d, 40)) v = v + V(.3, .4, .78) * (.2f * c);
    // the last sun, on the summits only
    F up = ease(6.5, 13, p.y); if (up > 0) { d = unit(glow + (V(r(), r(), r()) - V(.5)) * .03f); c = dot(n, d); if (c > 0 && clear(p, d, 60)) v = v + V(1.55, .56, .36) * (1.35f * c * up); }
    return v; };
  return s;
}

int main(int argc, char **argv) {
  string name = argv[1]; int W = atoi(argv[2]), H = W * 11 / 20, N = atoi(argv[3]);
  Scene s = name == "table" ? table() : chalet();
  idx.resize(tris.size()); cen.resize(tris.size());
  for (size_t i = 0; i < tris.size(); i++) { idx[i] = i; cen[i] = tris[i].a + (tris[i].e1 + tris[i].e2) * (1 / 3.f); }
  nodes.reserve(tris.size() * 2 + 2); nodes.push_back({}); build(0, 0, tris.size());
  fprintf(stderr, "%s: %zu triangles\n", name.c_str(), tris.size());
  vector<unsigned char> out(W * H * 3); atomic<int> next = 0;
  V w = unit(s.look - s.eye), r = unit(cross(w, V(0, 1, 0))), u = cross(r, w); F focus = len(s.look - s.eye) - 1;
  auto work = [&] {
    for (int y; (y = next++) < H;) for (int x = 0; x < W; x++) {
      Rng g{uint32_t(y * W + x) * 9781u + 77u}; V sum(0);
      for (int k = 0; k < N; k++) {
        F a = (x + g() - W * .5f) / (W * .5f), b = -(y + g() - H * .5f) / (W * .5f); V d = unit(w * s.zoom + r * a + u * b), p = s.eye;
        if (s.lens > 0) { V f = p + d * (focus / dot(d, w)); F q = g() * 2 * PI, e = s.lens * sqrt(g()); p = p + r * (e * cos(q)) + u * (e * sin(q)); d = unit(f - p); }
        V acc(0), th(1); bool cam = true;
        for (int i = 0; i < 5; i++) {
          Hit h; if (!trace(p, d, 1e6, h)) { acc = acc + th * s.sky(d, cam); break; }
          if (cam && s.fog > 0) { F f = 1 - exp(-h.t * s.fog); acc = acc + th * s.haze * f; th = th * (1 - f); }
          Tri &t = tris[h.i]; p = p + d * h.t; V gn = unit(cross(t.e1, t.e2)); if (dot(gn, d) > 0) gn = gn * -1.f;
          V n = unit(t.na * (1 - h.u - h.v) + t.nb * h.u + t.nc * h.v); if (dot(n, gn) < 0) n = n * -1.f;
          Mat m = s.mat(p, n, t.m); if (cam) acc = acc + th * m.glow; p = p + gn * 2e-3f;
          F fr = m.gloss > 0 ? m.gloss + (1 - m.gloss) * pow(1 - clamp01(-dot(d, n)), 5.f) : 0;
          if (g() < fr) { V v = unit(d - n * (2 * dot(d, n)) + (V(g(), g(), g()) - V(.5)) * (m.rough * 2)); if (dot(v, gn) <= 0) break; d = v; cam = i < 1 && name != "table"; if (name == "table") { V l = s.light(p, unit(V(-1.05, .78, .95)), g); if (dot(d, unit(V(-1.05, .78, .95))) > 1 - .006f - m.rough * .12f) acc = acc + th * l * (m.rough < .1f ? 3.f : .35f); } continue; }
          th = th * m.col; acc = acc + th * s.light(p, n, g);
          F q = g() * 2 * PI, z = g() * 2 - 1, e = sqrt(1 - z * z); d = unit(n + V(e * cos(q), e * sin(q), z) * .999f); if (dot(d, gn) <= 0) d = d - gn * (2 * dot(d, gn)); cam = false;
        }
        sum = sum + V(min(acc.x, 8.f), min(acc.y, 8.f), min(acc.z, 8.f));
      }
      sum = sum * (1.f / N);
      for (int c = 0; c < 3; c++) { F v = sum[c] * (name == "table" ? .8f : .84f); v = v * (2.51f * v + .03f) / (v * (2.43f * v + .59f) + .14f); out[(y * W + x) * 3 + c] = 255 * pow(clamp01(v), 1 / 2.2f) + .5f; }
    }
  };
  vector<thread> pool; for (unsigned i = 0; i < max(2u, thread::hardware_concurrency() - 2); i++) pool.emplace_back(work);
  for (auto &t : pool) t.join();
  printf("P6 %d %d 255\n", W, H); fwrite(out.data(), 1, out.size(), stdout);
}
