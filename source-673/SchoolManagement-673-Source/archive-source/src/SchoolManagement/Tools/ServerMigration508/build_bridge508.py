#!/usr/bin/env python3
"""Build the unchanged bridge source for Linux/Windows and bind its provenance."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--go', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.go = args.go.resolve()
    args.output = args.output.resolve()
    source = Path(__file__).resolve().parents[2]/'Tools/Hybrid435/bridge'
    args.output.mkdir(parents=True, exist_ok=False)

    def inventory():
        return {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted(source.iterdir()) if p.suffix == '.go' or p.name in ('go.mod', 'go.sum')}

    before = inventory()
    env = {**os.environ, 'GOTOOLCHAIN': 'local', 'GOPROXY': 'off', 'GOSUMDB': 'off',
           'CGO_ENABLED': '0', 'GOMAXPROCS': '2', 'GOFLAGS': '-p=2',
           'GOCACHE': str(args.output/'cache')}

    def run(command, name, extra=None):
        with (args.output/(name+'.log')).open('wb') as stream:
            result = subprocess.run([str(args.go), *command], cwd=source,
                                    env={**env, **(extra or {})}, stdout=stream, stderr=subprocess.STDOUT)
        if result.returncode:
            raise RuntimeError(name+' failed; inspect its bounded build log')
        return (args.output/(name+'.log')).read_text()

    version = run(['version'], 'go-version').strip()
    # Existing actual UDP discovery requires a private LAN and is outside this
    # loopback-only build gate. The real relocation gate tests the produced app.
    tests = []
    for path in source.glob('*_test.go'):
        tests.extend(re.findall(r'^func (Test\w+)\(', path.read_text(), re.M))
    excluded = ['TestActualDiscoveryUDP437']
    selected = sorted(t for t in tests if t not in excluded)
    test_output = run(['test', '-json', '-count=1', '-run', '^('+'|'.join(selected)+')$', './...'], 'go-tests')
    events = [json.loads(line) for line in test_output.splitlines() if line.startswith('{')]
    passed = sorted(e['Test'] for e in events if e.get('Action') == 'pass' and e.get('Test') in selected)
    if passed != selected:
        raise RuntimeError('expected bridge tests did not all pass')
    binaries = {}
    for runtime, goos, filename in (('linux-x64', 'linux', 'school-bridge-linux-x64'),
                                    ('win-x64', 'windows', 'school-bridge-windows-x64.exe')):
        path = args.output/filename
        run(['build', '-trimpath', '-buildvcs=false', '-ldflags=-s -w', '-o', str(path), '.'],
            'build-'+runtime, {'GOOS': goos, 'GOARCH': 'amd64'})
        binaries[runtime] = {'filename': filename, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                             'bytes': path.stat().st_size,
                             'goBuildInfo': run(['version', '-m', str(path)], 'metadata-'+runtime).splitlines()[1:]}
    if before != inventory():
        raise RuntimeError('bridge source changed during build')
    license_path = args.output/'GO-LICENSE.txt'
    shutil.copyfile(args.go.resolve().parents[1]/'LICENSE', license_path)
    report = {'format': 508, 'goVersion': version, 'sourceFiles': before,
              'sourceInventorySha256': hashlib.sha256(json.dumps(before, sort_keys=True, separators=(',', ':')).encode()).hexdigest(),
              'sourceChanged': False, 'goTestsPassed': len(passed), 'excludedTests': excluded,
              'testScope': 'Existing Go tests excluding actual LAN UDP; local HTTP/TLS fixtures only.',
              'buildFlags': ['-trimpath', '-buildvcs=false', '-ldflags=-s -w', 'CGO_ENABLED=0'],
              'toolchainLicense': {'filename': license_path.name, 'sha256': hashlib.sha256(license_path.read_bytes()).hexdigest()},
              'binaries': binaries}
    (args.output/'BRIDGE_BUILD508.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({'ok': True, 'goVersion': version, 'goTestsPassed': len(passed),
                      'sourceInventorySha256': report['sourceInventorySha256'], 'binaries': {r: b['sha256'] for r, b in binaries.items()}}))


if __name__ == '__main__':
    main()
