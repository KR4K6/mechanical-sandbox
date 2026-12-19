#pragma once
// SI units. Body.w is y velocity; Body.o is angular velocity.
struct Body {
  double x, y, a, v, w, o, m, I, fx, fy, T, rx, ry;
};
struct Link {
  double i, j, x, y, u, v, type, L, k, c, F, G;
};
struct System {
  Body b[128];
  Link l[256];
};
static_assert(sizeof(Body) == 13 * sizeof(double));
static_assert(sizeof(Link) == 12 * sizeof(double));
int step(System &, int n, int m, double dt, double g);
extern "C" System *data();
extern "C" int advance(int n, int m, double dt, double g);
// result[0:3] = status, rank, rows; followed by row-major J.
extern "C" double *equilibrium(int n, int m, double g);
