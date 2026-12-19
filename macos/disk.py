"""Package an existing build. Run with Python 3 and dmgbuild 1.6.7."""
from pathlib import Path
import subprocess as sp
import tempfile
import dmgbuild

root = Path(__file__).resolve().parents[1]
out = root / "build-macos"
app = out / "Mechanical Sandbox.app"
sp.run([root / "macos/swiftc.sh", root / "macos/Installer.swift", "-o", out / "installer"], check=True)
sp.run([out / "installer", out], check=True)
# Stage on a local volume so cloud file provider metadata is excluded.
with tempfile.TemporaryDirectory() as tmp:
    clean = Path(tmp) / app.name
    sp.run(["ditto", "--norsrc", "--noextattr", app, clean], check=True)
    sp.run(["codesign", "--verify", "--deep", "--strict", "--all-architectures", clean], check=True)
    dmgbuild.build_dmg(str(out / "Mechanical-Sandbox-0.1.1.dmg"), "Mechanical Sandbox",
        settings={
            "files": [str(clean)],
            "format": "UDZO",
            "size": "30m",
            "symlinks": {"Applications": "/Applications"},
            "icon": str(out / "AppIcon.icns"),
            "background": str(out / "install.png"),
            "window_rect": ((220, 180), (640, 352)),
            "icon_locations": {app.name: (158,157), "Applications": (482,157)},
            "text_size": 13, "icon_size": 112,
        })
