#!/bin/bash
set -euo pipefail
# Some Command Line Tools upgrades leave two module maps declaring SwiftBridging.
# Mask only the older declaration for this build, without altering the installed tools.
root="$(xcode-select -p)/usr/include/swift"
if [[ -f "$root/bridging.modulemap" && -f "$root/module.modulemap" ]] && grep -q 'module SwiftBridging' "$root/module.modulemap"; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  touch "$tmp/empty"
  printf '{"version":0,"roots":[{"type":"file","name":"%s/module.modulemap","external-contents":"%s/empty"}]}\n' "$root" "$tmp" > "$tmp/mask.json"
  xcrun swiftc -vfsoverlay "$tmp/mask.json" -Xcc -ivfsoverlay -Xcc "$tmp/mask.json" "$@"
else
  xcrun swiftc "$@"
fi
