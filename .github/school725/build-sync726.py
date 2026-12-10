#!/usr/bin/env python3
"""Build/test the exact Linux server and reuse the existing guarded updater.

Only disposable GitHub-hosted test processes are started. No deployment, service
installation, school credential or production database is used by this builder.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import zipfile

from verify_inputs import ROOT, read_inputs

SOURCE_ROOT = ROOT / 'source-673/SchoolManagement-673-Source'


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def inventory(root):
    return {path.relative_to(root).as_posix(): sha(path)
            for path in sorted(root.rglob('*')) if path.is_file()}


def replace_exact(text, old, new, count=1):
    if text.count(old) != count:
        raise ValueError('The existing packaging contract changed; review this adapter before building.')
    return text.replace(old, new)


def prepare_packager(destination):
    """Extend only the known release metadata in an isolated tooling copy.

    The committed 676/723 packager remains unchanged. Its extraction checks,
    Hosted535 deployment/backup/migration code and corruption tests all run.
    Every textual edit has an exact match-count guard and is reported.
    """
    original = SOURCE_ROOT / 'tools/update676'
    source = original / 'package_hosted676.py'
    text = source.read_text()
    text = replace_exact(text, "'720','723')", "'720','723','726')", 7)
    text = replace_exact(text, "'723':'13.10.531'", "'723':'13.10.531','726':'13.10.534'")
    text = replace_exact(text, "if RELEASE == '723': prior.append('720')",
                         "if RELEASE in ('723','726'): prior.append('720')\n"
                         "                    if RELEASE == '726': prior.extend(['723','725'])")
    text = replace_exact(text,
        'هذا الفحص يثبت سلامة التجميع فقط؛ نتائج التثبيت والترقية وsystemd وHTTPS موثقة في ملفات HOSTED المرفقة بالإصدار. لم يُجرَ نشر على مدرسة فعلية. لا تتجاوز رفض التحقق.',
        'تقرير SYNC726_BUILD.json المرفق يحدد نتائج البناء وHTTP وPostgreSQL الفعلية. لم يُختبر تثبيت systemd أو HTTPS أو ترقية مثيل قائم بهذه البوابة، ولم يُنشر على مدرسة فعلية. لا تتجاوز رفض التحقق.')
    compile(text, str(source), 'exec')
    destination.mkdir()
    target = destination / source.name
    target.write_text(text)
    helper = original / 'recovery_schema676.py'
    shutil.copyfile(helper, destination / helper.name)
    template = original / 'school-sync-723.sh.in'
    launcher = replace_exact(template.read_text(), 'SchoolManagement.SyncApi-723-linux-x64',
                             'SchoolManagement.SyncApi-726-linux-x64')
    (destination / 'school-sync-726.sh.in').write_text(launcher)
    return target, {
        'originalPackagerSha256': sha(source), 'adaptedPackagerSha256': sha(target),
        'unchangedRecoveryHelperSha256': sha(helper),
        'originalLauncherTemplateSha256': sha(template),
        'adaptations': ['add release726 and version13.10.534',
                        'retain all prior release gates and accept prior723',
                        'name the same checksum-pinned launcher for726',
                        'state the actual deployment-validation limits'],
        'applicationOrServerSourceModified': False,
    }


def main():
    config, commit = read_inputs()
    if config['versionCode'] != 726 or config['versionName'] != '13.10.534':
        raise ValueError('Review the packaging adapter for any release other than726 / 13.10.534.')
    if sys.platform != 'linux' or os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted':
        raise ValueError('This build gate runs only on a disposable GitHub-hosted Linux runner.')
    if os.geteuid() == 0:
        raise ValueError('The isolated PostgreSQL fixture must run as the normal runner user.')
    app = ROOT / config['applicationPath']
    # The application pin is checked above; packaging inputs are also committed.
    for relative in ('tools/update676/package_hosted676.py', 'tools/update676/recovery_schema676.py',
                     'tools/update676/school-sync-723.sh.in'):
        path = SOURCE_ROOT / relative
        committed = subprocess.check_output(['git', '-C', str(ROOT), 'show',
                                             'HEAD:' + path.relative_to(ROOT).as_posix()])
        if path.read_bytes() != committed:
            raise ValueError('Uncommitted packaging input: ' + relative)
    area = Path(os.environ['RUNNER_TEMP']) / 'school726-sync'
    area.mkdir(exist_ok=False)
    proof, delivery = area / 'proof', area / 'delivery'
    proof.mkdir()
    delivery.mkdir()
    checks = []
    report = {'format': 1, 'repository': config['repository'], 'sourceCommit': commit,
              'applicationTree': config['applicationTree'], 'release': 726, 'version': config['versionName'],
              'buildRun': os.environ['GITHUB_RUN_ID'], 'runtimeIdentifier': 'linux-x64',
              'selfContained': True, 'includeHostedProvisioning489': True, 'completed': False,
              'checks': checks, 'productionReady': False, 'productionDeployed': False,
              'actualSystemdInstallTested': False, 'actualSystemdUpgradeTested': False,
              'httpsProvisioningTested': False, 'liveSchoolTouched': False,
              'largeAndroidSchoolVerified': False}

    def run(name, command, cwd=app, env=None, timeout=1200):
        print('RUN ' + name, flush=True)
        started = time.monotonic()
        log = proof / (name + '.log')
        with log.open('wb') as output:
            result = subprocess.run(list(map(str, command)), cwd=cwd, env=env, stdout=output,
                                    stderr=subprocess.STDOUT, timeout=timeout)
        checks.append({'name': name, 'exitCode': result.returncode, 'passed': result.returncode == 0,
                       'elapsedSeconds': round(time.monotonic() - started, 3)})
        if result.returncode:
            print(log.read_text(errors='replace')[-6000:], flush=True)
            raise RuntimeError(name + ' failed with exit code ' + str(result.returncode))

    try:
        run('generated-rules', ['node', 'Tools/LocalValidation512/generate.cjs', '--check'])
        run('admin720-regression', ['node', '--test', 'Tests/Admin720/accounts.test.cjs'])
        runtime = area / 'runtime'
        run('publish-linux-server', ['dotnet', 'publish', 'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj',
            '-c', 'Release', '-r', 'linux-x64', '--self-contained', 'true', '-p:UseAppHost=true',
            '-p:IncludeHostedProvisioning489=true', '-p:Version=' + config['versionName'],
            '-p:InformationalVersion=' + config['versionName'] + '+' + commit,
            '-p:IncludeSourceRevisionInInformationalVersion=false', '-o', runtime])
        runtime_before = inventory(runtime)
        deps = json.loads((runtime / 'SchoolManagement.SyncApi.deps.json').read_text())
        if 'SchoolManagement.SyncApi/' + config['versionName'] not in deps['libraries']:
            raise ValueError('Published dependency metadata has an unexpected server version.')
        fixtures = area / 'admin726.json'
        run('http-fixture', ['node', 'Tests/Admin720/http-fixture.cjs', fixtures])
        pg_candidates = [path for path in Path('/usr/lib/postgresql').glob('*')
                         if path.name.isdigit() and all((path / 'bin' / name).is_file()
                             for name in ('initdb', 'postgres', 'psql'))]
        if not pg_candidates:
            raise ValueError('The runner needs PostgreSQL binaries for the isolated HTTP acceptance gate.')
        pg = max(pg_candidates, key=lambda path: int(path.name))
        http_area = area / 'http-private-fixture'
        run('real-http-postgresql', [sys.executable, 'Tests/RegistrationSync510/http510.py',
            '--pg-bin', pg / 'bin', '--pg-lib', pg / 'lib', '--server', runtime / 'SchoolManagement.SyncApi',
            '--source', app / 'ServerV2/SchoolManagement.SyncApi', '--cases', fixtures, '--output', http_area])
        http = json.loads((http_area / 'HTTP_REGISTRATION510.json').read_text())
        if (any(http.get(key) is not True for key in ('realPostgreSQL', 'realHttp', 'syntheticOnly', 'processesStopped'))
                or http.get('failures') or not http.get('checks') or not all(item['passed'] for item in http['checks'])
                or http['serverAssemblySha256'] != runtime_before['SchoolManagement.SyncApi.dll']
                or http['serverSha256'] != runtime_before['SchoolManagement.SyncApi']):
            raise ValueError('The exact published runtime did not pass its isolated HTTP/PostgreSQL gate.')
        if inventory(runtime) != runtime_before:
            raise ValueError('The published runtime changed during acceptance testing.')
        http.pop('workDirectory', None)
        (proof / 'HTTP_REGISTRATION510.json').write_text(json.dumps(http, indent=2) + '\n')
        report['httpChecksPassed'] = http['passed']
        report['realHttpPostgreSQLTested'] = True
        bridge = area / 'school-bridge'
        go_env = dict(os.environ, CGO_ENABLED='0', GOOS='linux', GOARCH='amd64')
        run('build-linux-bridge', ['go', 'build', '-trimpath', '-ldflags', '-s -w', '-o', bridge, '.'],
            cwd=app / 'Tools/Hybrid435/bridge', env=go_env)
        runtime_input = area / 'runtime-input'
        runtime_input.mkdir()
        runtime_zip = runtime_input / 'app.zip'
        with zipfile.ZipFile(runtime_zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name in runtime_before:
                archive.write(runtime / name, name)
        (runtime_input / 'SOURCE_COMMIT.txt').write_text(commit + '\n')
        (runtime_input / 'SHA256SUMS.txt').write_text(sha(runtime_zip) + '  app.zip\n')
        packager, adapter = prepare_packager(area / 'packaging-tool')
        report['packagingAdapter'] = adapter
        package_env = dict(os.environ, SCHOOL_PACKAGE_RELEASE='726', SCHOOL_RUNTIME_SOURCE_SHA=commit,
                           PYTHONDONTWRITEBYTECODE='1')
        run('assemble-guarded-package', [sys.executable, packager, '--runtime', runtime_zip,
            '--bridge', bridge, '--output', delivery], cwd=SOURCE_ROOT, env=package_env)
        packaged = json.loads((delivery / 'SYNC726-PACKAGE-REPORT.json').read_text())
        if (any(packaged.get(key) is not True for key in ('ok', 'actualPackageVerified', 'corruptionRejected',
                                                          'unlistedRejected', 'shellSyntaxVerified'))
                or packaged['sourceCommit'] != commit
                or packaged['backendSha256'] != runtime_before['SchoolManagement.SyncApi.dll']):
            raise ValueError('Package verification does not identify the exact accepted server.')
        package = delivery / 'SchoolManagement.SyncApi-726-linux-x64-QA.zip'
        prefix = 'SchoolManagement.SyncApi-726-linux-x64/'
        with zipfile.ZipFile(package) as archive:
            if archive.testzip() is not None or len(archive.namelist()) != len(set(archive.namelist())):
                raise ValueError('The final package archive is corrupt or ambiguous.')
            for name, expected in {**runtime_before, 'school-bridge': sha(bridge)}.items():
                if hashlib.sha256(archive.read(prefix + 'app/' + name)).hexdigest() != expected:
                    raise ValueError('The final package differs from the exact tested runtime: ' + name)
            qa = json.loads(archive.read(prefix + 'BUILD_AND_QA.json'))
            if qa['release'] != 726 or qa['version'] != config['versionName'] or qa['sourceCommit'] != commit:
                raise ValueError('The final package identity differs from the reviewed source.')
        run('checksum-launcher-check', ['bash', delivery / 'school-sync-726.sh', 'check', package], cwd=delivery)
        report['exactTestedRuntimePreserved'] = True
        report['backendSha256'] = runtime_before['SchoolManagement.SyncApi.dll']
        report['runtimeFiles'] = runtime_before
        report['files'] = [{'name': path.name, 'bytes': path.stat().st_size, 'sha256': sha(path)}
                           for path in (package, delivery / 'school-sync-726.sh')]
        report['completed'] = True
    finally:
        (proof / 'SYNC726_BUILD.json').write_text(json.dumps(report, indent=2) + '\n')
        if report['completed']:
            shutil.copyfile(proof / 'SYNC726_BUILD.json', delivery / 'SYNC726_BUILD.json')
            with (delivery / 'SHA256SUMS.txt').open('a') as stream:
                for name in ('school-sync-726.sh', 'SYNC726-PACKAGE-REPORT.json', 'SYNC726_BUILD.json'):
                    stream.write(sha(delivery / name) + '  ' + name + '\n')
            print('PASS: exact Linux runtime, isolated HTTP/PostgreSQL, ZIP and existing checksum-pinned updater. No deployment performed.', flush=True)


if __name__ == '__main__':
    main()
