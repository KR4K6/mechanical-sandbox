"""Bundle self-contained HTML with platform-specific open commands and sources."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

out = Path('public')
out.mkdir(exist_ok=True)
files = [Path(x) for x in ('index.html','CMakeLists.txt','package.json','package-lock.json','tsconfig.json','vite.config.ts','wasm.sh','package_apps.py')]
files.extend(sorted(Path('.').glob('*.md')))
for folder in ('src','core','desktop','tests'):
    files.extend(f for f in sorted(Path(folder).rglob('*')) if f.is_file())
for target in ('Windows','macOS'):
    with ZipFile(out / f'Mechanical-Sandbox-{target}.zip','w',ZIP_DEFLATED) as z:
        z.write('dist/index.html', 'Mechanical Sandbox.html')
        z.write('README.md','README.txt')
        if target=='Windows':
            z.writestr('Start.cmd','@echo off\r\nstart "" "%~dp0Mechanical Sandbox.html"\r\n')
        else:
            command = ZipInfo('Start.command')
            command.create_system = 3
            command.external_attr = 0o100755 << 16
            z.writestr(command,'#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nopen "Mechanical Sandbox.html"\n')
        for f in files:
            z.write(f,'Source/'+f.as_posix())
