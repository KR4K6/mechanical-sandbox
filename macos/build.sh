#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
build="$PWD/build-macos"
app="$build/Mechanical Sandbox.app"
declare -a opts
if [[ "${1:-}" = "--test" ]]; then
  app="$build/Check.app"
  archs=("$(uname -m)")
  opts=(-D TEST macos/Check.swift)
else
  archs=(arm64 x86_64)
  opts=(-O)
fi
mkdir -p "$build/AppIcon.iconset" "$app/Contents/MacOS" "$app/Contents/Resources"
if [[ ! -x node_modules/.bin/tsc ]]; then
  npm ci --no-fund --no-audit --ignore-scripts
fi
node_modules/.bin/tsc --noEmit
npm run build
cp dist/index.html "$app/Contents/Resources/"
cp macos/Info.plist "$app/Contents/"
if [[ "${1:-}" = "--test" ]]; then
  plutil -replace CFBundleIdentifier -string app.mechanicalsandbox.mac.check "$app/Contents/Info.plist"
fi
{
  for package in react react-dom scheduler lucide-react tailwindcss; do
    echo "$package"
    cat "node_modules/$package/LICENSE"
    echo
  done
} > "$app/Contents/Resources/ThirdPartyLicenses.txt"
if [[ ! -f "$build/AppIcon.icns" || macos/Icon.swift -nt "$build/AppIcon.icns" ]]; then
  macos/swiftc.sh macos/Icon.swift -o "$build/drawIcon"
  "$build/drawIcon" "$build/AppIcon.iconset"
  iconutil -c icns "$build/AppIcon.iconset"
fi
cp "$build/AppIcon.icns" "$app/Contents/Resources/"
bins=()
for arch in "${archs[@]}"; do
  out="$build/$(basename "$app" .app)-$arch"
  macos/swiftc.sh -parse-as-library -target "$arch-apple-macosx14.0" macos/Host.swift "${opts[@]}" -o "$out"
  bins+=("$out")
done
lipo -create "${bins[@]}" -output "$app/Contents/MacOS/MechanicalSandbox"
xattr -d com.apple.FinderInfo "$app" 2>/dev/null || true
codesign --force -s - --timestamp=none "$app"
codesign --verify --strict --verbose=2 "$app"
echo "$app"
if [[ "${1:-}" = "--test" ]]; then
  export SANDBOX_CHECK
  SANDBOX_CHECK="$(mktemp -d "$build/check.XXXXXX")"
  echo "Test directory $SANDBOX_CHECK"
  "$app/Contents/MacOS/MechanicalSandbox"
fi
