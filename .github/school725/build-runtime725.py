#!/usr/bin/env python3
"""Build an isolated Android QA APK; never use production signing credentials."""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import xml.etree.ElementTree as ET
import zipfile
from verify_inputs import ROOT, read_inputs

PACKAGE = 'com.schoolqa.recordworkspace725'
FRAMEWORK = 'net10.0-android36.0'


def run(*args, cwd=None):
    subprocess.run(list(map(str, args)), cwd=cwd, check=True)


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def main():
    config, commit = read_inputs()
    app = ROOT / config['applicationPath']
    area = Path(os.environ['RUNNER_TEMP']) / 'school725-runtime/android'
    area.mkdir(parents=True, exist_ok=False)
    project = app / 'Tests/RecordWorkspace725/Android/RecordWorkspace725.csproj'
    xml = ET.parse(project).getroot()
    if xml.findtext('./PropertyGroup/ApplicationId') != PACKAGE:
        raise ValueError('Runtime tests must use their separate QA package.')
    if xml.findtext('./PropertyGroup/TargetFramework') != FRAMEWORK:
        raise ValueError('Review a framework change before running the runtime gate.')
    sdk_version = subprocess.check_output(['dotnet', '--version'], cwd=app, text=True).strip()
    if sdk_version != '10.0.400':
        raise ValueError('The runtime gate requires the pinned .NET SDK 10.0.400.')
    sdk = Path(os.environ['ANDROID_HOME'])
    managers = list(sdk.glob('cmdline-tools/*/bin/sdkmanager'))
    manager = sdk / 'cmdline-tools/latest/bin/sdkmanager'
    if not manager.is_file():
        if len(managers) != 1:
            raise ValueError('Cannot select a unique Android command-line tools installation.')
        manager = managers[0]
    run(manager, '--install', 'platforms;android-36', 'build-tools;36.0.0')
    run('dotnet', 'workload', 'install', 'android', '--skip-manifest-update', cwd=app)
    run('node', 'Tools/LocalValidation512/generate.cjs', '--check', cwd=app)
    run('dotnet', 'build', project, '-c', 'Debug', '-f', FRAMEWORK, '-r', 'android-x64',
        '-t:SignAndroidPackage', '-p:AndroidPackageFormats=apk', '-p:EmbedAssembliesIntoApk=true',
        '-p:AndroidCreatePackagePerAbi=false', '-p:RunAOTCompilation=false',
        '-p:AndroidSdkDirectory=' + str(sdk), cwd=app)
    apks = list((project.parent / 'bin/Debug').rglob(PACKAGE + '-Signed.apk'))
    if len(apks) != 1:
        raise ValueError('Expected one complete signed QA APK, found ' + str(len(apks)))
    apk = area / 'RecordWorkspace725-QA.apk'
    shutil.copy2(apks[0], apk)
    badging = subprocess.check_output([str(sdk / 'build-tools/36.0.0/aapt'), 'dump', 'badging', str(apk)], text=True)
    (area / 'manifest.txt').write_text(badging)
    if not re.search(r"^package: name='" + re.escape(PACKAGE) + "'", badging, re.M):
        raise ValueError('Built APK has an unexpected package ID.')
    if 'application-debuggable' not in badging:
        raise ValueError('The isolated QA APK must allow run-as proof collection.')
    assets = {}
    with zipfile.ZipFile(apk) as archive:
        if archive.testzip() is not None or len(archive.namelist()) != len(set(archive.namelist())):
            raise ValueError('The QA APK archive is corrupt or ambiguous.')
        for item in xml.findall('./ItemGroup/AndroidAsset'):
            for source in item.attrib['Include'].split(';'):
                path = (project.parent / source).resolve()
                if not path.is_file() or not path.is_relative_to(app):
                    raise ValueError('Unexpected QA asset source: ' + source)
                logical = item.attrib.get('LogicalName') or item.findtext('LogicalName') or path.name
                logical = logical.replace('%(Filename)', path.stem).replace('%(Extension)', path.suffix)
                if archive.read('assets/' + logical) != path.read_bytes():
                    raise ValueError('QA APK does not contain the exact production asset: ' + logical)
                assets[logical] = sha(path)
    report = {'format': 1, 'sourceCommit': commit, 'applicationTree': config['applicationTree'],
              'productionApplicationId': config['applicationId'], 'qaApplicationId': PACKAGE,
              'sdk': sdk_version, 'targetFramework': FRAMEWORK, 'runtimeIdentifier': 'android-x64',
              'apkSha256': sha(apk), 'productionAssets': assets, 'ownerPrivateKeyUsed': False,
              'deliveryArtifact': False, 'runtimePassed': False}
    (area / 'BUILD_RUNTIME725.json').write_text(json.dumps(report, indent=2) + '\n')
    (area / 'dotnet-info.txt').write_text(subprocess.check_output(['dotnet', '--info'], cwd=app, text=True))
    (area / 'workloads.txt').write_text(subprocess.check_output(['dotnet', 'workload', 'list'], cwd=app, text=True))
    print(json.dumps(report))


if __name__ == '__main__':
    main()
