#include "../core/solver.hpp"
#include <cmath>
#include <initializer_list>
using std::cos;
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cstdio>
int main() {
  auto &s = *data();
  auto &b = s.b[0];
  auto &l = s.l[0];
  auto init = [&] {
    b = {};
    b.m = b.I = 1;
    l = {};
    l.j = -1;
  };
  for (int N : {1000, 2000}) {
    for (double g : {0., 9.81})
      for (double u : {0., 4.}) {
        init();
        b.v = b.w = u;
        for (int i = 0; i < N; i++)
          assert(!advance(1, 0, 1. / N, g));
        assert(std::abs(b.x - u) < 1e-10 && std::abs(b.w - u + g) < 1e-9);
        double err = std::abs(b.y - u + g / 2);
        assert(err <= g / N + 1e-10);
        printf("N=%d g=%g u=%g error=%g\n", N, g, u, err);
      }
  }
  init();
  l.type = 2;
  assert(!advance(1, 1, .001, 9.81));
  assert(std::abs(l.G - 9.81) < 1e-9);
  init();
  b.x = 2;
  l.k = 4;
  l.L = 1;
  for (int i = 0; i < 1000; i++)
    assert(!advance(1, 1, .001, 0));
  assert(std::abs(b.x - 1 - cos(2)) < .002);
  init();
  b.x = 1;
  l.type = 1;
  l.L = 1;
  for (int i = 0; i < 1000; i++)
    assert(!advance(1, 1, .001, 9.81));
  assert(std::abs(b.x * b.x + b.y * b.y - 1) < 1e-8);
  b.m = -1;
  assert(advance(1, 1, .001, 0) == 1);
  // Beam supported at x=-2 and x=2, vertical load at +1 m.
  init();
  l.type = 2;
  l.x = l.u = -2;
  s.l[1] = l;
  s.l[1].x = s.l[1].u = 2;
  s.l[1].type = 4;
  b.fy = -20;
  b.rx = 1;
  assert(!advance(1, 2, .001, 10));
  assert(std::abs(l.G - 10) < 1e-5 && std::abs(s.l[1].G - 20) < 1e-5);
  // Isolated masses and a spring, zero total momentum.
  init();
  b.x = -1.5;
  s.b[1] = b;
  s.b[1].x = 1.5;
  l.j = 1;
  l.k = 10;
  l.L = 2;
  for (int i = 0; i < 1000; i++) {
    assert(!advance(2, 1, .001, 0));
    assert(std::abs(b.v + s.b[1].v) < 1e-12);
    double dx = s.b[1].x - b.x - 2;
    assert(std::abs(b.v * b.v + 5 * dx * dx - 5) < .012);
  }
  init();
  l.k = 10;
  l.L = 1;
  assert(advance(1, 1, .001, 0) == 2);
  // Torque from offset force
  init();
  b.rx = 1;
  b.fy = 2;
  assert(!advance(1, 0, .001, 0));
  assert(std::abs(b.o - .002) < 1e-12);
  // Horizontal guide + damping
  init();
  b.y = 1;
  l.type = 4;
  l.v = 1;
  b.v = 1;
  assert(!advance(1, 1, .001, 10));
  assert(std::abs(l.G - 10) < 1e-8 && b.y == 1);
  // Incompatible pins must not converge
  init();
  l.type = 2;
  s.l[1] = l;
  s.l[1].u = 1;
  assert(advance(1, 2, .001, 0) == 2);
  init();
  assert(equilibrium(1, 0, 10)[0] == 1);
  l.type = 2;
  l.x = l.u = -2;
  s.l[1] = l;
  s.l[1].type = 4;
  s.l[1].x = s.l[1].u = 2;
  b.fy = -20;
  b.rx = 1;
  auto result = equilibrium(1, 2, 10);
  assert(result[0] == 0 && result[1] == 3);
  assert(std::abs(l.G - 10) < 1e-10 && std::abs(s.l[1].G - 20) < 1e-10);
  s.l[2] = l;
  assert(equilibrium(1, 3, 10)[0] == 2);
  puts("OK");
}
