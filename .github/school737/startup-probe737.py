#!/usr/bin/env python3
"""Bounded diagnostic of the exact compiled 737 APK; never release acceptance."""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import time
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / '.github/school725'))
from verify_inputs import read_inputs

REPO = 'abdualrhmansaeed12345-wq/Schooll-management'
SOURCE = '10811ca78693be203098e1eec46e62beb5a3281f'
APP_TREE = '0959515d8f9e87fdd302591935627026fe6bf654'
RUN, ATTEMPT, ANDROID_JOB = 48452493941, 1, 148832050284
ARTIFACT, ARCHIVE_BYTES = 16358516260, 127078776
ARCHIVE_SHA = 'fc9edb39cab63047e32e72205b2258fff71a938c1acc1e110658254e949e8005'
ARTIFACT_NAME = 'School-737-detached-signing-inputs-48452493941'
PACKAGE, PROBE_PACKAGE = 'com.alhumairi.schoolmanagement', 'school.qa.startupprobe737'
PROBE_MIN_API = 24
OWNER_CERT = '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
AREA = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'startup-probe737'
PRIVATE, PROOF = AREA / 'private', AREA / 'proof'
REPORT = PROOF / 'STARTUP_PROBE737.json'
INPUT_FILES = {'ANDROID_SIGNING_INPUT_REPORT.json', 'BUILD_INPUTS.json', 'SHA256SUMS.txt',
               'SOURCE_COMMIT.txt', 'app-tree.txt', 'manifest.txt', 'apksigner.jar', 'bundletool.jar',
               'placeholder-737.apk.tmp', 'placeholder-737.aab.tmp', 'request737.json'}

def require(value, code):
    if not value: raise RuntimeError(code)

def sha(path):
    with Path(path).open('rb') as stream: return hashlib.file_digest(stream, 'sha256').hexdigest()

def host(*args, timeout=90, env=None, output=None):
    result = subprocess.run([str(arg) for arg in args], capture_output=output is None,
                            stdout=output, stderr=subprocess.PIPE if output else None,
                            timeout=timeout, env=env)
    if result.returncode != 0:
        tool = Path(str(args[0])).name
        operation = str(args[1]) if tool == 'apksigner' and len(args) > 1 and args[1] in ('sign', 'verify') else ''
        detail = {'tool': tool, 'operation': operation, 'exitCode': result.returncode}
        if tool in {'javac', 'd8', 'aapt2', 'zipalign', 'keytool', 'apksigner'}:
            message = (result.stderr or b'').decode(errors='replace')
            for name, value in (env if env is not None else os.environ).items():
                if value and any(part in name.upper() for part in ('PASSWORD', '_PASS', 'TOKEN', 'SECRET', 'CREDENTIAL', 'PRIVATE_KEY')):
                    message = message.replace(value, '[redacted]')
            message = re.sub(r'https?://[^\s]+', '[url-redacted]', message)
            detail['stderrTail'] = message.replace(str(PRIVATE), '<diagnostic-private>')[-2400:]
        error = RuntimeError('command-failed-' + tool + ('-' + operation if operation else ''))
        error.command737 = detail
        raise error
    return result.stdout

def instrumentation_manifest():
    return ('<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="' + PROBE_PACKAGE +
            '" android:versionCode="1" android:versionName="diagnostic737"><uses-sdk android:minSdkVersion="' +
            str(PROBE_MIN_API) + '" android:targetSdkVersion="35"/><application android:testOnly="true" ' +
            'android:label="Startup diagnostic 737"/><instrumentation android:name="school.qa.startupprobe737.StartupProbe737" ' +
            'android:targetPackage="' + PACKAGE + '" android:functionalTest="true"/></manifest>')

def gh(path):
    return json.loads(host('gh', 'api', 'repos/' + REPO + '/' + path, timeout=60))

def payload(path):
    with ZipFile(path) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) and 'AndroidManifest.xml' in names, 'invalid-apk-entries')
        return {name: hashlib.sha256(archive.read(name)).hexdigest() for name in sorted(names)}

def write(proof):
    PROOF.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(proof, indent=2, sort_keys=True) + '\n')

def check_report(report, inputs, config=None, branch=None):
    require(report.get('buildCommit') == SOURCE and report.get('buildRun') == RUN
            and report.get('applicationTree') == APP_TREE and report.get('repository') == REPO
            and report.get('versionCode') == 737 and report.get('versionName') == '13.10.545'
            and report.get('expectedOwnerCertificateSha256') == OWNER_CERT
            and report.get('ownerPrivateKeyUsed') is False and report.get('deliverySigned') is False,
            'compiled-input-identity-mismatch')
    require((inputs / 'SOURCE_COMMIT.txt').read_text().strip() == SOURCE
            and (inputs / 'app-tree.txt').read_text().strip() == APP_TREE, 'compiled-source-files-mismatch')
    require(report.get('applicationId') == PACKAGE and report.get('format') == 1, 'compiled-package-mismatch')
    if branch is not None: require(report.get('buildRef') == 'refs/heads/' + branch, 'compiled-ref-mismatch')
    require(set(report.get('files', {})) == INPUT_FILES - {'ANDROID_SIGNING_INPUT_REPORT.json'}, 'input-file-manifest-mismatch')
    for name, expected in report['files'].items():
        require(Path(name).name == name and re.fullmatch(r'[a-f0-9]{64}', expected), 'invalid-input-hash')
        require(sha(inputs / name) == expected, 'input-hash-mismatch-' + name)
    sums = {}
    for line in (inputs / 'SHA256SUMS.txt').read_text().splitlines():
        match = re.fullmatch(r'([a-f0-9]{64})  ([A-Za-z0-9_.-]+)', line)
        require(match and match[2] not in sums, 'invalid-checksum-manifest')
        sums[match[2]] = match[1]
    require(sums == {k: v for k, v in report['files'].items() if k != 'SHA256SUMS.txt'}, 'checksum-manifest-mismatch')
    require(json.loads((inputs / 'request737.json').read_text()) == report.get('request'), 'signature-request-mismatch')
    if config is not None: require(json.loads((inputs / 'BUILD_INPUTS.json').read_text()) == config, 'compiled-config-mismatch')
    require((inputs / 'manifest.txt').read_text().startswith("package: name='com.alhumairi.schoolmanagement' versionCode='737' versionName='13.10.545' "), 'compiled-manifest-mismatch')

def prepare():
    require(os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('RUNNER_OS') == 'Linux'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted', 'disposable-host-required')
    require(os.environ.get('GITHUB_REPOSITORY') == REPO
            and os.environ.get('GITHUB_REF', '').startswith('refs/heads/ci/737-startup-probe-')
            and os.environ.get('GITHUB_EVENT_NAME') == 'push', 'diagnostic-branch-required')
    config, head = read_inputs()
    require(config['applicationTree'] == APP_TREE and config['versionCode'] == 737
            and config['versionName'] == '13.10.545', 'unexpected-application-inputs')
    run = gh(f'actions/runs/{RUN}'); jobs = gh(f'actions/runs/{RUN}/jobs?per_page=100&filter=latest')
    artifact = gh(f'actions/artifacts/{ARTIFACT}')
    require(run.get('head_sha') == SOURCE and run.get('run_attempt') == ATTEMPT
            and run.get('path', '').split('@')[0] == '.github/workflows/school725-android.yml'
            and run.get('repository', {}).get('full_name') == REPO, 'source-run-mismatch')
    require(jobs.get('total_count') == len(jobs.get('jobs', [])), 'source-jobs-incomplete')
    compiled = [j for j in jobs['jobs'] if j.get('id') == ANDROID_JOB and j.get('name') == 'android']
    require(len(compiled) == 1 and compiled[0].get('conclusion') == 'success'
            and compiled[0].get('head_sha') == SOURCE and compiled[0].get('run_attempt') == ATTEMPT,
            'compiled-subject-not-successful')
    origin = artifact.get('workflow_run', {})
    require(artifact.get('id') == ARTIFACT and artifact.get('name') == ARTIFACT_NAME
            and artifact.get('expired') is False and artifact.get('size_in_bytes') == ARCHIVE_BYTES
            and artifact.get('digest') == 'sha256:' + ARCHIVE_SHA
            and origin.get('id') == RUN and origin.get('head_sha') == SOURCE, 'artifact-subject-mismatch')
    require(not PRIVATE.exists(), 'diagnostic-private-directory-must-be-new')
    PRIVATE.mkdir(parents=True, mode=0o700)
    (PRIVATE / 'ownership.json').write_text(json.dumps({'run': os.environ['GITHUB_RUN_ID'], 'attempt': os.environ['GITHUB_RUN_ATTEMPT'], 'source': SOURCE}))
    proof = {'diagnosticOnly': True, 'acceptedRelease': False, 'sourceGatesPassed': False,
             'sourceCommit': SOURCE, 'sourceRun': RUN, 'sourceAttempt': ATTEMPT,
             'sourceOverallConclusion': run.get('conclusion'), 'applicationTree': APP_TREE,
             'harnessCommit': head, 'artifactId': ARTIFACT, 'artifactArchiveSha256': ARCHIVE_SHA,
             'ownerPrivateKeyUsed': False, 'observationBudgetMs': 150000,
             'outerInstrumentationTimeoutMs': 180000, 'cleanupCommandTimeoutMs': 20000,
             'giantSchoolSeedUsed': False, 'readinessAcceptanceChanged': False}
    write(proof)
    archive = PRIVATE / 'inputs.zip'
    with archive.open('wb') as output:
        host('gh', 'api', f'repos/{REPO}/actions/artifacts/{ARTIFACT}/zip', timeout=180, output=output)
    require(archive.stat().st_size == ARCHIVE_BYTES and sha(archive) == ARCHIVE_SHA, 'archive-digest-mismatch')
    inputs = PRIVATE / 'inputs'; inputs.mkdir()
    with ZipFile(archive) as zipped:
        names = zipped.namelist()
        require(len(names) == len(set(names)) and set(names) == INPUT_FILES, 'unsafe-input-archive')
        zipped.extractall(inputs)
    report = json.loads((inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').read_text())
    check_report(report, inputs, config, run['head_branch'])
    sdk = Path(os.environ['ANDROID_HOME']); tools = sdk / 'build-tools/36.0.0'; android = sdk / 'platforms/android-35/android.jar'
    require(android.is_file() and (tools / 'd8').is_file(), 'android-build-tools-missing')
    classes = PRIVATE / 'classes'; dex = PRIVATE / 'dex'; classes.mkdir(); dex.mkdir()
    java = ROOT / '.github/school737/StartupProbe737.java'
    host('javac', '-source', '8', '-target', '8', '-cp', android, '-d', classes, java)
    host(tools / 'd8', '--min-api', str(PROBE_MIN_API), '--lib', android, '--output', dex, *sorted(classes.rglob('*.class')))
    manifest = PRIVATE / 'AndroidManifest.xml'
    manifest.write_text(instrumentation_manifest())
    unsigned = PRIVATE / 'probe-unsigned.apk'
    host(tools / 'aapt2', 'link', '--manifest', manifest, '-I', android, '-o', unsigned)
    with ZipFile(unsigned, 'a', compression=ZIP_DEFLATED) as zipped:
        for file in sorted(dex.glob('*.dex')): zipped.write(file, file.name)
    aligned = PRIVATE / 'probe-aligned.apk'
    host(tools / 'zipalign', '-p', '4', unsigned, aligned)
    key = PRIVATE / 'emulator-only.p12'; env = dict(os.environ, SCHOOL737_QA_PASS=secrets.token_hex(32))
    try:
        host('keytool', '-genkeypair', '-storetype', 'PKCS12', '-keystore', key, '-alias', 'emulator',
             '-keyalg', 'RSA', '-keysize', '4096', '-dname', 'CN=Disposable Startup Diagnostic 737',
             '-validity', '2', '-storepass:env', 'SCHOOL737_QA_PASS', env=env)
        for source, name in [(inputs / 'placeholder-737.apk.tmp', 'subject737.apk'), (aligned, 'instrumentation737.apk')]:
            host(tools / 'apksigner', 'sign', '--ks', key, '--ks-pass', 'env:SCHOOL737_QA_PASS',
                 '--v1-signing-enabled', 'false', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true',
                 '--v4-signing-enabled', 'false', '--out', PRIVATE / name, source, env=env)
            host(tools / 'apksigner', 'verify', '--verbose', PRIVATE / name)
    finally:
        key.unlink(missing_ok=True); env.pop('SCHOOL737_QA_PASS', None)
    subject = PRIVATE / 'subject737.apk'; instrument = PRIVATE / 'instrumentation737.apk'
    original = payload(inputs / 'placeholder-737.apk.tmp')
    require(payload(subject) == original, 'application-payload-changed')
    badging = host(tools / 'aapt', 'dump', 'badging', subject).decode()
    require("package: name='com.alhumairi.schoolmanagement' versionCode='737' versionName='13.10.545'" in badging,
            'application-manifest-mismatch')
    certs = []
    for apk in [subject, instrument]:
        text = host(tools / 'apksigner', 'verify', '--print-certs', apk).decode()
        match = re.search(r'Signer #1 certificate SHA-256 digest: ([a-f0-9]+)', text)
        require(match and len(match[1]) == 64 and match[1] != OWNER_CERT, 'temporary-test-certificate-required')
        certs.append(match[1])
    require(certs[0] == certs[1], 'instrumentation-signature-mismatch')
    proof.update(applicationPayloadUnchanged=True, payloadEntryCount=len(original),
                 applicationPayloadSha256=hashlib.sha256(json.dumps(original, sort_keys=True).encode()).hexdigest(),
                 subjectApkSha256=sha(subject), instrumentationApkSha256=sha(instrument),
                 temporaryCertificateSha256=certs[0], temporaryKeyRemoved=not key.exists(),
                 instrumentationSourceSha256=sha(java), prepared=True)
    write(proof)

def run():
    proof = json.loads(REPORT.read_text())
    require(proof.get('prepared') is True and proof.get('applicationPayloadUnchanged') is True, 'diagnostic-not-prepared')
    devices = [line.split() for line in host('adb', 'devices').decode().splitlines()[1:] if line.strip()]
    require(len(devices) == 1 and devices[0] == ['emulator-5554', 'device'], 'one-disposable-emulator-required')
    adb = ['adb', '-s', 'emulator-5554']
    require(host(*adb, 'shell', 'getprop', 'ro.kernel.qemu').decode().strip() == '1', 'qemu-required')
    host(*adb, 'root'); host(*adb, 'wait-for-device')
    for package in [PACKAGE, PROBE_PACKAGE]:
        existing = subprocess.run(adb + ['shell', 'pm', 'path', package], capture_output=True, timeout=20)
        require(not existing.stdout.strip(), 'fresh-emulator-package-required')
    installed = []
    try:
        for name, package in [('subject737.apk', PACKAGE), ('instrumentation737.apk', PROBE_PACKAGE)]:
            host(*adb, 'install', '-t', PRIVATE / name, timeout=60)
            installed.append(package)
        try:
            command_started = time.monotonic()
            result = subprocess.run(adb + ['shell', 'am', 'instrument', '-w', PROBE_PACKAGE + '/.StartupProbe737'],
                                    capture_output=True, timeout=180)
            proof['instrumentationCommandExitCode'] = result.returncode
            proof['instrumentationResultCodes'] = re.findall(r'^INSTRUMENTATION_CODE: (-?\d+)\s*$', result.stdout.decode(errors='replace'), re.M)
        except subprocess.TimeoutExpired:
            proof['instrumentationCommandTimedOut'] = True
            subprocess.run(adb + ['shell', 'am', 'force-stop', PACKAGE], capture_output=True, timeout=20)
        finally:
            proof['instrumentationCommandElapsedMs'] = round((time.monotonic() - command_started) * 1000)
        remote = '/data/user/0/' + PACKAGE + '/cache/startup-probe737/'
        for name in ['observations737.json', 'startup737.png', 'final737.png']:
            read = subprocess.run(adb + ['exec-out', 'cat', remote + name], capture_output=True, timeout=20)
            if read.returncode == 0 and read.stdout: (PROOF / name).write_bytes(read.stdout)
        native = subprocess.run(adb + ['exec-out', 'cat', '/data/user/0/' + PACKAGE + '/files/native-startup-phases327.jsonl'], capture_output=True, timeout=20)
        phases = []
        if native.returncode == 0:
            for line in native.stdout.decode(errors='replace').splitlines():
                try: row = json.loads(line)
                except ValueError: continue
                phases.append({k: row.get(k) for k in ['phase', 'elapsedMs', 'characters', 'bytes', 'exceptionType', 'hResult', 'nativeCode']})
        (PROOF / 'native-phases737.json').write_text(json.dumps(phases, indent=2) + '\n')
    finally:
        cleaned = []
        for package in reversed(installed):
            stopped = subprocess.run(adb + ['shell', 'am', 'force-stop', package], capture_output=True, timeout=20)
            removed = subprocess.run(adb + ['uninstall', package], capture_output=True, timeout=20)
            cleaned.append({'package': package, 'stopped': stopped.returncode == 0, 'uninstalled': removed.returncode == 0})
        proof['ownedPackageCleanup'] = cleaned
        write(proof)
    require((PROOF / 'observations737.json').is_file(), 'instrumentation-observations-missing')
    observations = json.loads((PROOF / 'observations737.json').read_text())
    require(observations.get('diagnosticOnly') is True and observations.get('acceptedRelease') is False,
            'diagnostic-report-shape-invalid')
    proof.update(observationCompleted=observations.get('observationCompleted') is True,
                 sampleCount=len(observations.get('samples', [])),
                 observedElapsedMs=observations.get('elapsedMs'),
                 acceptedRelease=False, sourceGatesPassed=False)
    write(proof)
    require(proof['observationCompleted'] and proof['sampleCount'] > 0, 'startup-observation-incomplete')
    print(json.dumps({'diagnosticOnly': True, 'acceptedRelease': False, 'sampleCount': proof['sampleCount']}))

def cleanup():
    marker = PRIVATE / 'ownership.json'
    if not PRIVATE.exists(): return
    require(marker.is_file() and json.loads(marker.read_text()) == {
        'run': os.environ.get('GITHUB_RUN_ID'), 'attempt': os.environ.get('GITHUB_RUN_ATTEMPT'), 'source': SOURCE},
        'refusing-unowned-private-cleanup')
    shutil.rmtree(PRIVATE)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('mode', choices=('prepare', 'run', 'cleanup')); args = parser.parse_args()
    try:
        {'prepare': prepare, 'run': run, 'cleanup': cleanup}[args.mode]()
    except Exception as error:
        proof = json.loads(REPORT.read_text()) if REPORT.exists() else {'diagnosticOnly': True, 'acceptedRelease': False}
        proof.update(diagnosticErrorType=type(error).__name__, diagnosticErrorCode=str(error) if isinstance(error, RuntimeError) else None)
        if hasattr(error, 'command737'): proof['diagnosticCommand'] = error.command737
        write(proof)
        print(json.dumps({'diagnosticOnly': True, 'acceptedRelease': False, 'errorType': type(error).__name__, 'code': proof['diagnosticErrorCode'], 'command': proof.get('diagnosticCommand')}))
        raise SystemExit(1)
