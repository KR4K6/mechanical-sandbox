#include "solver.hpp"
#ifdef __wasm__
extern "C" double sin(double), cos(double);
#else
#include <cmath>
using std::cos;
using std::sin;
#endif
namespace {
double norm(double a) { return a < 0 ? -a : a; }
struct Equation {
  int link;
  double x, y;
};
struct Workspace {
  double out[3 + 512 * 384];
  double mat[384][513];
  Equation axes[512];
};
} // namespace
// Separate scratch space for the synchronous analysis instance.
extern "C" double *equilibrium(int n, int m, double g) {
  static Workspace w{};
  auto &s = *data();
  auto &A = w.mat;
  auto *out = w.out;
  out[0] = 3;
  out[1] = out[2] = 0;
  if (n < 1 || n > 128 || m < 0 || m > 256)
    return out;
  int rows = 3 * n, cols = 0;
  for (int i = 0; i < n; i++) {
    auto &b = s.b[i];
    double c = cos(b.a), d = sin(b.a);
    A[3 * i][512] = -b.fx;
    A[3 * i + 1][512] = b.m * g - b.fy;
    A[3 * i + 2][512] =
        -b.T - (c * b.rx - d * b.ry) * b.fy + (d * b.rx + c * b.ry) * b.fx;
  }
  for (int k = 0; k < m; k++) {
    auto &l = s.l[k];
    l.F = l.G = 0;
    if (!(l.i >= -1 && l.i < n && l.j >= -1 && l.j < n && l.i != l.j))
      return out;
    int i = int(l.i), j = int(l.j);
    auto point = [&](int a, double x, double y, double &rx, double &ry) {
      if (a < 0) {
        rx = x;
        ry = y;
        return;
      }
      auto &b = s.b[a];
      rx = b.x + x * cos(b.a) - y * sin(b.a);
      ry = b.y + y * cos(b.a) + x * sin(b.a);
    };
    double x, y, u, v;
    point(i, l.x, l.y, x, y);
    point(j, l.u, l.v, u, v);
    for (int axis = 0; axis < (l.type == 2 ? 2 : 1); axis++) {
      double X = u - x, Y = v - y, force = 0;
      if (l.type == 2 || l.type == 4) {
        bool vert = l.type == 4 || axis;
        if (norm(vert ? Y : X) > 1e-7)
          return out;
        X = !vert;
        Y = vert;
      } else {
#ifdef __wasm__
        double d = __builtin_sqrt(X * X + Y * Y);
#else
        double d = std::sqrt(X * X + Y * Y);
#endif
        if (l.type == 3 && d < l.L - 1e-7)
          continue;
        if (!(d > 1e-12) || (l.type && norm(d - l.L) > 1e-7))
          return out;
        X /= d;
        Y /= d;
        force = l.k * (d - l.L);
      }
      if (l.type) {
        for (int a = 0; a < rows; a++)
          A[a][cols] = 0;
        w.axes[cols] = {k, X, Y};
      } else {
        l.F = X * force;
        l.G = Y * force;
      }
      auto block = [&](int a, double sign, double px, double py) {
        if (a < 0)
          return;
        auto &b = s.b[a];
        double val[] = {X, Y, (px - b.x) * Y - (py - b.y) * X};
        for (int r = 0; r < 3; r++)
          if (l.type)
            A[3 * a + r][cols] = sign * val[r];
          else
            A[3 * a + r][512] -= sign * val[r] * force;
      };
      block(i, 1, x, y);
      block(j, -1, u, v);
      if (l.type)
        cols++;
    }
  }
  for (int r = 0; r < rows; r++) {
    for (int c = 0; c < cols; c++)
      out[3 + c * rows + r] = A[r][c];
    A[r][cols] = A[r][512];
  }
  int rank = 0;
  for (int c = 0; c < cols && rank < rows; c++) {
    int pivot = rank;
    for (int r = rank + 1; r < rows; r++)
      if (norm(A[r][c]) > norm(A[pivot][c]))
        pivot = r;
    if (norm(A[pivot][c]) < 1e-10)
      continue;
    double v = A[pivot][c];
    for (int j = c; j <= cols; j++) {
      double t = A[pivot][j];
      A[pivot][j] = A[rank][j];
      A[rank][j] = t / v;
    }
    for (int r = 0; r < rows; r++)
      if (r != rank) {
        double scale = A[r][c];
        if (scale)
          for (int j = c; j <= cols; j++)
            A[r][j] -= scale * A[rank][j];
      }
    rank++;
  }
  out[1] = rank;
  out[2] = cols;
  for (int r = rank; r < rows; r++)
    if (!(norm(A[r][cols]) <= 1e-7)) {
      out[0] = 1;
      return out;
    }
  if (rank < cols) {
    out[0] = 2;
    return out;
  }
  for (int c = 0; c < cols; c++) {
    auto e = w.axes[c];
    auto &l = s.l[e.link];
    double f = A[c][cols];
    if (!(norm(f) < 1e100))
      return out;
    if (l.type == 3 && f < -1e-8) {
      out[0] = 1;
      return out;
    }
    l.F += f * e.x;
    l.G += f * e.y;
  }
  out[0] = 0;
  return out;
}
