#ifdef __wasm__
extern "C" double sin(double), cos(double);
#else
#include <cmath>
using std::cos;
using std::sin;
#endif
#include "solver.hpp"
static bool finiteValue(double a) {
#ifdef __wasm__
  return __builtin_isfinite(a);
#else
  return std::isfinite(a);
#endif
}
extern "C" System *data() {
  static System s{};
  return &s;
}
struct P {
  double x, y;
};
P rot(Body *b, double x, double y) {
  if (!b)
    return {0, 0};
  double c = cos(b->a), s = sin(b->a);
  return {x * c - y * s, x * s + y * c};
}
double absd(double x) { return x < 0 ? -x : x; }
// mode 0: spring impulse, 1: position correction, 2: velocity impulse
static double row(System &s, Link &l, int mode, int axis, double dt) {
  Body *a = l.i < 0 ? nullptr : s.b + int(l.i),
       *b = l.j < 0 ? nullptr : s.b + int(l.j);
  P r = rot(a, l.x, l.y), t = rot(b, l.u, l.v);
  double x = (b ? b->x + t.x : l.u) - (a ? a->x + r.x : l.x),
         y = (b ? b->y + t.y : l.v) - (a ? a->y + r.y : l.y);
#ifdef __wasm__
  double d = __builtin_sqrt(x * x + y * y);
#else
  double d = std::sqrt(x * x + y * y);
#endif
  double e = d - l.L;
  if (l.type == 2 || l.type == 4) {
    if (l.type == 4)
      axis = 1;
    e = axis ? y : x;
    x = 1 - axis;
    y = axis;
  } else {
    if (l.type == 3 && e < -1e-9)
      return 0;
    if (d < 1e-12)
      return 1e30;
    x /= d;
    y /= d;
  }
  double A = r.x * y - r.y * x, B = t.x * y - t.y * x;
  double D =
      (a ? 1 / a->m + A * A / a->I : 0) + (b ? 1 / b->m + B * B / b->I : 0);
  double v = (b ? b->v * x + b->w * y + b->o * B : 0) -
             (a ? a->v * x + a->w * y + a->o * A : 0);
  double p = mode == 0 ? (l.k * e + l.c * v) * dt : (mode == 1 ? e : v) / D;
  if (l.type == 3 && p <= 0)
    return 0;
  auto apply = [&](Body *q, double z, double h) {
    if (!q)
      return;
    (mode == 1 ? q->x : q->v) += z * x / q->m;
    (mode == 1 ? q->y : q->w) += z * y / q->m;
    (mode == 1 ? q->a : q->o) += z * h / q->I;
  };
  apply(a, p, A);
  apply(b, -p, B);
  if (mode != 1) {
    l.F += p * x / dt;
    l.G += p * y / dt;
  }
  return absd(mode == 1 ? e : v);
}
extern "C" int advance(int n, int m, double dt, double g) {
  return step(*data(), n, m, dt, g);
}
int step(System &s, int n, int m, double dt, double g) {
  if (n < 0 || m < 0 || n > 128 || m > 256 || !(dt > 0))
    return 1;
  for (int i = 0; i < n; i++) {
    auto &b = s.b[i];
    if (!(b.m > 0 && b.I > 0))
      return 1;
    P r = rot(&b, b.rx, b.ry);
    b.v += dt * b.fx / b.m;
    b.w += dt * (b.fy / b.m - g);
    b.o += dt * (b.T + r.x * b.fy - r.y * b.fx) / b.I;
  }
  for (int i = 0; i < m; i++) {
    auto &l = s.l[i];
    l.F = l.G = 0;
    if (!(l.i >= -1 && l.j >= -1 && l.i < n && l.j < n && l.i != l.j))
      return 1;
    if (!l.type && row(s, l, 0, 0, dt) > 1e25)
      return 2;
  }
  auto project = [&](int mode) {
    for (int it = 0; it < 160; it++) {
      double err = 0;
      for (int j = 0; j < m; j++) {
        auto &l = s.l[j];
        if (!l.type)
          continue;
        for (int a = 0; a < (l.type == 2 ? 2 : 1); a++) {
          double h = row(s, l, mode, a, dt);
          if (!finiteValue(h))
            return false;
          if (h > err)
            err = h;
        }
      }
      if (err < 1e-8)
        return true;
    }
    return false;
  };
  if (!project(2))
    return 2;
  for (int i = 0; i < n; i++) {
    auto &b = s.b[i];
    b.x += dt * b.v;
    b.y += dt * b.w;
    b.a += dt * b.o;
  }
  if (!project(1) || !project(2))
    return 2;
  for (int i = 0; i < n; i++) {
    auto &b = s.b[i];
    if (!finiteValue(b.x + b.y + b.a + b.v + b.w + b.o) ||
        absd(b.v) + absd(b.w) + absd(b.o) > 1e8)
      return 3;
  }
  return 0;
}
