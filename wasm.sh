set -eu
z=${ZIG:-zig}
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
for f in solver equilibrium; do
  "$z" cc -x c++ -std=c++20 -O3 -target wasm32-freestanding -c core/$f.cpp -o "$d/$f.o"
done
"$z" wasm-ld --no-entry --export=data --export=advance --export=equilibrium --allow-undefined "$d"/*.o -o src/core.wasm
