#!/usr/bin/env python3
"""Publish and inspect real unsigned Android release packages; never create keys."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'Tools/Release512'))
import android512
import windows512


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dotnet', default='dotnet')
    parser.add_argument('--sdk', required=True, type=Path)
    parser.add_argument('--java', required=True, type=Path)
    parser.add_argument('--bundletool', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--in-process-linker', action='store_true')
    args = parser.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env.update(JAVA_HOME=str(args.java.resolve()), ANDROID_HOME=str(args.sdk.resolve()),
               DOTNET_CLI_TELEMETRY_OPTOUT='1')
    java = args.java.resolve() / 'bin' / ('java.exe' if os.name == 'nt' else 'java')

    def run(command, name):
        process = subprocess.run(list(map(str, command)), cwd=ROOT, env=env,
                                 capture_output=True, text=True)
        (out / (name + '.log')).write_text(process.stdout + process.stderr, encoding='utf-8')
        if process.returncode:
            raise RuntimeError(name + ' failed; see its build log')
        return process.stdout

    if sha(args.bundletool) != 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29':
        raise ValueError('Expected the pinned official bundletool 1.18.3')
    options = [
        '-p:Configuration=Release', '-p:TargetFramework=net10.0-android36.0',
        '-p:UseCurrentRuntimeIdentifier=false', '-p:UseDefaultPublishRuntimeIdentifier=false',
        '-p:SchoolGenericBuild=true', '-p:UseSharedCompilation=false',
        '-p:BuildInParallel=false', '-p:DebugType=None', '-p:DebugSymbols=false',
        '-p:AndroidSdkDirectory=' + str(args.sdk.resolve()),
        '-p:JavaSdkDirectory=' + str(args.java.resolve()), '-m:1', '-nr:false',
    ]
    if args.in_process_linker:
        options.append('-p:CustomAfterMicrosoftCommonTargets=' + str(Path(__file__).with_name('InProcessLinker.targets')))
    project = 'SchoolManagement.Mobile.csproj'
    run([args.dotnet, 'restore', project, *options], 'restore')
    names = ['ApplicationId', 'ApplicationVersion', 'ApplicationDisplayVersion',
             'PublishTrimmed', 'TrimMode', 'RuntimeIdentifiers', 'AndroidEnableMarshalMethods']
    raw = run([args.dotnet, 'msbuild', project, *options, '-getProperty:' + ','.join(names)], 'effective-properties')
    properties = json.loads(raw)['Properties']
    assert properties['PublishTrimmed'] == 'true' and properties['TrimMode'] == 'partial'
    assert properties['ApplicationId'] == 'com.alhumairi.schoolmanagement'
    assert properties['RuntimeIdentifiers'] == 'android-arm64;android-x64'
    assert properties['AndroidEnableMarshalMethods'] == 'false'
    assets, _, _ = windows512.raw_assets(ROOT)
    packages = []
    for kind in ('apk', 'aab'):
        destination = out / kind
        run([args.dotnet, 'publish', project, '--no-restore', *options,
             '-p:AndroidPackageFormats=' + kind, '-o', destination], 'publish-' + kind)
        found = [p for p in destination.glob('*.' + kind) if not p.stem.endswith('-Signed')]
        assert len(found) == 1, 'One unsigned published package is required'
        package = found[0]
        with zipfile.ZipFile(package) as archive:
            assert archive.testzip() is None
            compiled = android512.archive_files(archive)
            prefix = 'assets/' if kind == 'apk' else 'base/assets/'
            assert {n[len(prefix):]: v for n, v in compiled.items() if n.startswith(prefix)} == assets
            native = android512.native(archive, 'lib/' if kind == 'apk' else 'base/lib/')
        if kind == 'aab':
            run([java, '-jar', args.bundletool, 'validate', '--bundle=' + str(package)], 'bundle-validate')
        packages.append({'name': package.name, 'path': str(package.relative_to(out)),
                         'sha256': sha(package), 'bytes': package.stat().st_size, **native})
    report = {'ok': True, 'effectiveProperties': properties, 'packages': packages,
              'rawAssetCount': len(assets), 'allSourceAssetsPresent': True,
              'inProcessSdkLinkerTasks': args.in_process_linker,
              'signingKeyCreated': False, 'originalSigningKeyStillRequired': True,
              'runtimeLaunchTestedByThisTool': False}
    (out / 'ANDROID_BUILD531.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'ok': True, 'packages': len(packages), 'assets': len(assets), 'trimmed': True}))


if __name__ == '__main__':
    main()
