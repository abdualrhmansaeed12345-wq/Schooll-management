#!/usr/bin/env python3
"""Diagnostic only: observe the real API35 IME on an unchanged QA-signed APK.

The pinned source run FAILED its production gate. Reusing its compiled payload
here cannot admit a release. No school, authentication, save or ACK is exercised.
Only fixed public username markers are typed; raw UI/IME/logcat is never saved.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / '.github/school723'), str(ROOT / '.github/school725')]
from adb_inspection724 import AdbInspection724
from ime_visibility734 import observe_ime_visibility734
from verify_inputs import read_inputs

REPO, REPO_ID = 'abdualr/Schoolmanagement', 1486948147
SOURCE = '1ca4eca41e7a8d5dc368e470fd26346662649bb5'
APP_TREE = 'af68de8f09b35a529acba385245cbac2ebddc7b2'
RUN, ATTEMPT, ANDROID_JOB = 48002932387, 1, 147262168858
BUILD_BRANCH = 'build/725-android-734-reviewed'
ARTIFACT, ARCHIVE_BYTES = 16143205781, 126922505
ARCHIVE_SHA = '882432a41de7f56c14a91a4c77efff219711789dbc42bea78fc585f0a762f31b'
ARTIFACT_NAME = 'School-734-detached-signing-inputs-48002932387'
PACKAGE = 'com.alhumairi.schoolmanagement'
OWNER_CERT = '99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
PRIVATE = Path(os.environ['RUNNER_TEMP']) / 'ime734-private'
PROOF = Path(os.environ['RUNNER_TEMP']) / 'ime734-proof'
REPORT = PROOF / 'IME_OBSERVER734.json'
APK = PRIVATE / 'ime734-qa.apk'
UI_FILE = '/sdcard/first-download724.xml'  # Existing exact read-only allowlist.
STARTUP = '/data/user/0/' + PACKAGE + '/files/native-startup-phases327.jsonl'
BAD_PHASES = {'prepare-failed', 'sqlite-read-failed', 'startup-integrity-failed723',
              'native-recovery-shown', 'native-recovery-failed', 'android-renderer-gone',
              'android-startup-data-failed', 'android-mainframe-error'}


class ProbeFailure(RuntimeError):
    pass


def require(condition, code):
    if not condition:
        raise ProbeFailure(code)


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def save(proof):
    PROOF.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(proof, indent=2, ensure_ascii=True) + '\n')


def host(*args, timeout=90, env=None, output=None):
    try:
        result = subprocess.run([str(arg) for arg in args], capture_output=output is None,
                                stdout=output, stderr=subprocess.PIPE if output else None,
                                timeout=timeout, env=env)
    except FileNotFoundError:
        raise ProbeFailure('host-executable-not-found-' + Path(str(args[0])).name) from None
    require(result.returncode == 0, 'host-command-failed-' + Path(str(args[0])).name)
    return result


def gh(path):
    return json.loads(host('gh', 'api', 'repos/' + REPO + '/' + path, timeout=60).stdout)


def provenance(proof):
    config, head = read_inputs()
    require(os.environ.get('GITHUB_REPOSITORY') == REPO
            and os.environ.get('GITHUB_REF') == 'refs/heads/qa/734-ime-visibility-observer'
            and os.environ.get('GITHUB_EVENT_NAME') == 'push', 'unexpected-diagnostic-workflow')
    require(config['applicationTree'] == APP_TREE and config['versionCode'] == 734
            and config['versionName'] == '13.10.542', 'unexpected-application-inputs')
    proof.update(harnessCommit=head, applicationTree=APP_TREE, applicationId=PACKAGE,
                 sourceCommit=SOURCE, sourceRun=RUN, sourceAttempt=ATTEMPT,
                 harnessFiles={p: sha(ROOT / p) for p in (
                     '.github/workflows/qa734-ime-visibility.yml', '.github/school734/probe-ime734.py',
                     '.github/school725/ime_visibility734.py', '.github/school723/adb_inspection724.py')})
    run = gh(f'actions/runs/{RUN}')
    jobs = gh(f'actions/runs/{RUN}/jobs?per_page=100&filter=latest')
    artifact = gh(f'actions/artifacts/{ARTIFACT}')
    require(run.get('id') == RUN and run.get('head_sha') == SOURCE
            and run.get('head_branch') == BUILD_BRANCH and run.get('run_attempt') == ATTEMPT
            and run.get('path', '').split('@')[0] == '.github/workflows/school725-android.yml'
            and run.get('event') == 'push' and run.get('status') == 'completed'
            and run.get('conclusion') == 'failure'
            and run.get('repository', {}).get('full_name') == REPO
            and run.get('repository', {}).get('id') == REPO_ID
            and run.get('head_repository', {}).get('id') == REPO_ID, 'source-run-provenance-mismatch')
    rows = jobs.get('jobs', [])
    require(jobs.get('total_count') == len(rows) and rows
            and all(row.get('run_id') == RUN and row.get('head_sha') == SOURCE
                    and row.get('run_attempt') == ATTEMPT for row in rows), 'source-jobs-incomplete')
    android = [row for row in rows if row.get('id') == ANDROID_JOB and row.get('name') == 'android']
    require(len(android) == 1 and android[0].get('status') == 'completed'
            and android[0].get('conclusion') == 'success', 'compiled-payload-job-not-successful')
    origin = artifact.get('workflow_run', {})
    require(artifact.get('id') == ARTIFACT and artifact.get('name') == ARTIFACT_NAME
            and artifact.get('expired') is False and artifact.get('size_in_bytes') == ARCHIVE_BYTES
            and artifact.get('digest') == 'sha256:' + ARCHIVE_SHA
            and origin.get('id') == RUN and origin.get('head_sha') == SOURCE
            and origin.get('head_branch') == BUILD_BRANCH
            and origin.get('repository_id') == REPO_ID
            and origin.get('head_repository_id') == REPO_ID, 'artifact-provenance-mismatch')
    proof.update(sourceOverallConclusion='failure', compiledAndroidJob=ANDROID_JOB,
                 compiledAndroidConclusion='success',
                 sourceJobs=[{'id': r['id'], 'name': r['name'], 'conclusion': r['conclusion']} for r in rows],
                 inputArtifact={'id': ARTIFACT, 'name': ARTIFACT_NAME,
                                'bytes': ARCHIVE_BYTES, 'sha256': ARCHIVE_SHA})
    return config


def payload(path):
    with ZipFile(path) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) and 'AndroidManifest.xml' in names, 'invalid-apk-entry-set')
        return {name: {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
                for name in sorted(names) for data in [archive.read(name)]}


def prepare(proof):
    proof['stage'] = 'input-provenance'
    config = provenance(proof)
    PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    PRIVATE.chmod(0o700)
    archive = PRIVATE / 'inputs.zip'
    with archive.open('wb') as output:
        host('gh', 'api', f'repos/{REPO}/actions/artifacts/{ARTIFACT}/zip', timeout=180, output=output)
    require(archive.stat().st_size == ARCHIVE_BYTES and sha(archive) == ARCHIVE_SHA,
            'downloaded-archive-digest-mismatch')
    inputs = PRIVATE / 'inputs'
    inputs.mkdir()
    expected = {'ANDROID_SIGNING_INPUT_REPORT.json', 'BUILD_INPUTS.json', 'SHA256SUMS.txt',
                'SOURCE_COMMIT.txt', 'app-tree.txt', 'manifest.txt', 'apksigner.jar', 'bundletool.jar',
                'placeholder-734.apk.tmp', 'placeholder-734.aab.tmp', 'request734.json'}
    with ZipFile(archive) as zipped:
        require(set(zipped.namelist()) == expected and len(zipped.namelist()) == len(expected),
                'unexpected-signing-input-archive')
        for name in sorted(expected):
            (inputs / name).write_bytes(zipped.read(name))
    report = json.loads((inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').read_text())
    required = {'format': 1, 'repository': REPO, 'buildCommit': SOURCE, 'buildRun': RUN,
                'buildRef': 'refs/heads/' + BUILD_BRANCH, 'applicationTree': APP_TREE,
                'applicationId': PACKAGE, 'versionCode': 734, 'versionName': '13.10.542',
                'expectedOwnerCertificateSha256': OWNER_CERT, 'ownerPrivateKeyUsed': False,
                'deliverySigned': False, 'androidDeviceTested': False, 'largeRecordSchoolVerified': False}
    require(all(type(report.get(k)) is type(v) and report[k] == v for k, v in required.items()),
            'signing-input-report-mismatch')
    files = report.get('files', {})
    require(set(files) == expected - {'ANDROID_SIGNING_INPUT_REPORT.json'}, 'input-file-manifest-mismatch')
    for name, digest in files.items():
        require(re.fullmatch(r'[a-f0-9]{64}', str(digest)) and sha(inputs / name) == digest,
                'input-file-digest-mismatch')
    sums = {}
    for line in (inputs / 'SHA256SUMS.txt').read_text().splitlines():
        match = re.fullmatch(r'([a-f0-9]{64})  ([A-Za-z0-9_.-]+)', line)
        require(match is not None and match[2] not in sums, 'invalid-checksum-manifest')
        sums[match[2]] = match[1]
    require(sums == {k: v for k, v in files.items() if k != 'SHA256SUMS.txt'}, 'checksum-manifests-disagree')
    require(json.loads((inputs / 'BUILD_INPUTS.json').read_text()) == config
            and (inputs / 'SOURCE_COMMIT.txt').read_text().strip() == SOURCE
            and (inputs / 'app-tree.txt').read_text().strip() == APP_TREE
            and json.loads((inputs / 'request734.json').read_text()) == report['request'],
            'compiled-input-identity-mismatch')
    require((inputs / 'manifest.txt').read_text().startswith(
        "package: name='com.alhumairi.schoolmanagement' versionCode='734' versionName='13.10.542' "),
        'compiled-package-identity-mismatch')
    proof['verifiedInputFiles'] = {name: sha(inputs / name) for name in sorted(expected)}
    proof['stage'] = 'temporary-qa-signing'
    key = PRIVATE / 'ephemeral-qa.p12'
    env = dict(os.environ, IME734_QA_PASSWORD=secrets.token_urlsafe(32))
    try:
        host('keytool', '-genkeypair', '-alias', 'ime734', '-keyalg', 'RSA', '-keysize', '2048',
             '-validity', '2', '-dname', 'CN=Disposable-IME734-diagnostic-only', '-storetype', 'PKCS12',
             '-keystore', key, '-storepass:env', 'IME734_QA_PASSWORD', env=env)
        cert = host('keytool', '-exportcert', '-alias', 'ime734', '-keystore', key,
                    '-storepass:env', 'IME734_QA_PASSWORD', env=env).stdout
        cert_sha = hashlib.sha256(cert).hexdigest()
        require(cert_sha != OWNER_CERT, 'qa-certificate-must-not-be-owner')
        host('java', '-jar', inputs / 'apksigner.jar', 'sign', '--ks', key,
             '--ks-pass', 'env:IME734_QA_PASSWORD', '--ks-key-alias', 'ime734',
             '--v1-signing-enabled', 'false', '--v2-signing-enabled', 'true',
             '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false',
             '--out', APK, inputs / 'placeholder-734.apk.tmp', env=env)
    finally:
        key.unlink(missing_ok=True)
        env.pop('IME734_QA_PASSWORD', None)
    signature = host('java', '-jar', inputs / 'apksigner.jar', 'verify', '--verbose', '--print-certs', APK).stdout.decode()
    for text in ('Verified using v1 scheme (JAR signing): false',
                 'Verified using v2 scheme (APK Signature Scheme v2): true',
                 'Verified using v3 scheme (APK Signature Scheme v3): true',
                 'Number of signers: 1', 'Signer #1 certificate SHA-256 digest: ' + cert_sha):
        require(text in signature, 'qa-apk-signature-verification-failed')
    before, after = payload(inputs / 'placeholder-734.apk.tmp'), payload(APK)
    require(before == after, 'qa-signing-changed-application-payload')
    proof.update(prepared=True, qaCertificateSha256=cert_sha, qaKeyDeleted=not key.exists(),
                 qaApkSha256=sha(APK), exactCompiledPayloadPreserved=True,
                 apkPayloadEntries=len(after), apkPayloadBytes=sum(v['bytes'] for v in after.values()),
                 apkPayloadMapSha256=hashlib.sha256(json.dumps(after, sort_keys=True).encode()).hexdigest(),
                 stage='prepared-awaiting-emulator')


def bounds(node):
    match = re.fullmatch(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', node.get('bounds', ''))
    require(match is not None, 'invalid-ui-bounds')
    return tuple(map(int, match.groups()))


def username(nodes, *, focused=False, required=True):
    fields = [n for n in nodes if n.get('class') == 'android.widget.EditText'
              and n.get('password') == 'false' and n.get('enabled') == 'true'
              and (not focused or n.get('focused') == 'true')]
    matches = []
    for field in fields:
        left, top, right, bottom = bounds(field)
        if not (0 <= left < right <= 1080 and 0 <= top < bottom <= 1920):
            continue
        for label in nodes:
            if 'اسم المستخدم' not in (label.get('text', '').strip(), label.get('content-desc', '').strip()):
                continue
            x1, _, x2, y2 = bounds(label)
            if 0 <= top - y2 <= 120 and x1 < right and x2 > left:
                matches.append(field)
                break
    require(len(matches) <= 1, 'ambiguous-username-controls')
    if required:
        require(len(matches) == 1, 'username-control-not-observed')
    return matches[0] if matches else None


def run_probe(proof):
    require(os.environ.get('GITHUB_ACTIONS') == 'true'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and os.environ.get('RUNNER_OS') == 'Linux', 'requires-disposable-hosted-linux-runner')
    require(proof.get('prepared') is True and proof.get('sourceGatesPassed') is False
            and proof.get('harnessCommit') == os.environ.get('GITHUB_SHA')
            and sha(APK) == proof.get('qaApkSha256'), 'prepared-diagnostic-subject-mismatch')
    proof['stage'] = 'initial-root-before-identity-pin'
    serial = host('adb', 'get-serialno').stdout.decode().strip()
    require(re.fullmatch(r'emulator-\d+', serial), 'unexpected-initial-device')
    host('adb', '-s', serial, 'root', timeout=30)
    host('adb', '-s', serial, 'wait-for-device', timeout=60)
    adb = AdbInspection724(PROOF / 'adb-inspection.jsonl')
    require(adb.serial == serial, 'initial-device-changed')
    proof['stage'] = 'host-tool-versions'
    adb_version = host('adb', 'version').stdout.decode()
    require(0 < len(adb_version) <= 4096 and 1 <= len(adb_version.splitlines()) <= 16,
            'unexpected-adb-version-output')
    proof['versions'] = {'adb': adb_version.splitlines()}
    emulator = Path(os.environ.get('ANDROID_HOME', '')) / 'emulator/emulator'
    require(emulator.is_absolute() and emulator.is_file() and os.access(emulator, os.X_OK),
            'sdk-emulator-executable-unavailable')
    proof['versions']['emulatorExecutable'] = str(emulator)
    # Record installed-package provenance without launching another emulator
    # engine for its version. The action's startup log identifies the running
    # emulator independently; this metadata read is not a runtime-version test.
    properties = emulator.parent / 'source.properties'
    require(properties.is_file(), 'sdk-emulator-metadata-unavailable')
    with properties.open('rb') as stream:
        metadata = stream.read(16385)
    require(0 < len(metadata) <= 16384, 'unexpected-sdk-emulator-metadata-size')
    revisions = [line.split('=', 1)[1].strip() for line in metadata.decode('utf-8').splitlines()
                 if re.match(r'^\s*Pkg\.Revision\s*=', line)]
    require(len(revisions) == 1 and re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,3}', revisions[0]),
            'invalid-sdk-emulator-package-revision')
    proof['versions']['emulator'] = {
        'installedPackageRevision': revisions[0], 'revisionSource': 'source.properties',
        'metadataBytes': len(metadata), 'metadataSha256': hashlib.sha256(metadata).hexdigest(),
        'launcherBytes': emulator.stat().st_size, 'launcherSha256': sha(emulator),
        'versionCommandExecuted': False, 'runtimeVersionVerifiedByThisRead': False}
    proof['versions']['api'] = adb.run('shell', 'getprop', 'ro.build.version.sdk').stdout.decode().strip()
    require(proof['versions']['api'] == '35', 'expected-api35')
    require(not adb.run('shell', 'pm', 'path', PACKAGE, check=False).stdout.strip(), 'requires-fresh-package')
    adb.run('install', str(APK), timeout=90)
    adb.run('shell', 'wm', 'size', '1080x1920')
    adb.run('shell', 'wm', 'density', '240')
    component = adb.run('shell', 'cmd', 'package', 'resolve-activity', '--brief', PACKAGE).stdout.decode().strip().splitlines()[-1]
    require(component.startswith(PACKAGE + '/'), 'wrong-launch-component')
    adb.run('shell', 'am', 'start', '-W', '-n', component)
    reference = None
    deadline = time.monotonic() + 180

    def document():
        pid = adb.run('shell', 'pidof', PACKAGE).stdout.decode().strip()
        require(re.fullmatch(r'[1-9][0-9]*', pid), 'application-process-not-observed')
        if adb.run('shell', 'test', '-f', STARTUP, check=False).returncode:
            return None
        # A live writer may not yet have terminated its final JSONL record.
        # Validate every completed record; wait only for that unfinished tail.
        while time.monotonic() < deadline:
            raw = adb.run('exec-out', 'cat', STARTUP).stdout
            rows = [json.loads(line) for line in raw.split(b'\n')[:-1] if line.strip()]
            require(all(isinstance(r, dict) and isinstance(r.get('phase'), str) for r in rows),
                    'unknown-native-startup-schema')
            require(not any(r['phase'] in BAD_PHASES for r in rows), 'application-native-startup-failed')
            if not raw or raw.endswith(b'\n'):
                break
            time.sleep(min(.1, max(0, deadline - time.monotonic())))
        else:
            raise ProbeFailure('native-startup-tail-did-not-complete')
        latest = next((r for r in reversed(rows) if r['phase'] == 'prepare-begin'), None)
        if latest is None:
            return None
        generation = latest.get('generation')
        require(isinstance(generation, str) and re.fullmatch(r'[a-f0-9]{32}', generation), 'invalid-native-document')
        if not any(r['phase'] == 'readiness-ready' and r.get('generation') == generation for r in rows):
            return None
        return {'pid': int(pid), 'documentGeneration': generation}

    def stable():
        require(document() == reference, 'application-process-or-document-changed')

    def ui():
        adb.run('shell', 'uiautomator', 'dump', '--compressed', UI_FILE, timeout=25)
        root = ET.fromstring(adb.run('exec-out', 'cat', UI_FILE).stdout)
        require(root.tag == 'hierarchy', 'unknown-ui-schema')
        return [n for n in root.iter('node') if n.get('package') == PACKAGE]

    proof['stage'] = 'normal-arabic-entry'
    with adb.within_deadline(deadline):
        while time.monotonic() < deadline:
            candidate = document()
            if candidate is not None:
                nodes = ui()
                if username(nodes, required=False) is not None and any(
                        'تسجيل الدخول' in (n.get('text', ''), n.get('content-desc', '')) for n in nodes):
                    reference = candidate
                    break
            time.sleep(min(1, max(0, deadline - time.monotonic())))
        require(reference is not None, 'native-entry-deadline-expired')
    proof.update(initialIdentity=reference, cycles=[], typedMarkersPublic=True,
                 normalArabicLoginObserved=True, rawUiRecorded=False, rawImeRecorded=False)

    for number in range(1, 4):
        proof['stage'] = 'username-cycle-' + str(number)
        start = time.monotonic()
        deadline = start + 120
        cycle = {'cycle': number, 'passed': False, 'deadlineSeconds': 120, 'observations': []}
        proof['cycles'].append(cycle)
        with adb.within_deadline(deadline):
            def observation(expected, burst=False):
                began = time.monotonic()
                actual = observe_ime_visibility734(adb, timeout=min(90, max(.001, deadline - began)))
                require(type(actual) is bool, 'unknown-ime-observer-schema')
                cycle['observations'].append({'expected': expected, 'shown': actual, 'burst': burst,
                                               'seconds': round(time.monotonic() - began, 4)})
                return actual

            def state(expected):
                for _ in range(6):
                    if observation(expected) is expected:
                        break
                    time.sleep(.25)
                else:
                    raise ProbeFailure('ime-state-not-observed')
                for _ in range(3):
                    require(observation(expected, burst=True) is expected, 'ime-state-changed-during-read-burst')

            stable()
            field = username(ui())
            x1, y1, x2, y2 = bounds(field)
            adb.run('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
            username(ui(), focused=True)
            cycle['usernameFocusVerified'] = True
            marker = 'IME734PublicProbe' + str(number)
            adb.run('shell', 'input', 'keycombination', 'KEYCODE_CTRL_LEFT', 'KEYCODE_A')
            adb.run('shell', 'input', 'keyevent', 'KEYCODE_DEL')
            adb.run('shell', 'input', 'text', marker)
            require(username(ui(), focused=True).get('text') == marker, 'public-marker-not-retained')
            cycle['textRetainedBeforeBack'] = True
            state(True)
            stable()
            adb.run('shell', 'input', 'keyevent', 'KEYCODE_BACK')  # Exactly once after confirmed shown.
            cycle['backDispatchedOnce'] = True
            state(False)
            require(username(ui()).get('text') == marker, 'public-marker-not-retained-after-back')
            stable()
            cycle.update(textRetainedAfterBack=True, sameBoot=True, sameProcessAndDocument=True,
                         passed=True, elapsedSeconds=round(time.monotonic() - start, 3))
        save(proof)
    adb.verify_identity()
    final_identity = document()
    require(final_identity == reference, 'final-application-process-or-document-changed')
    proof.update(passed=True, stage='diagnostic-completed', finalIdentity=final_identity,
                 physicalPhoneTested=False, liveServerContactTested=False)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('prepare', 'run'))
    args = parser.parse_args()
    proof = json.loads(REPORT.read_text()) if args.action == 'run' else {
        'format': 1, 'diagnosticOnly': True, 'acceptedRelease': False, 'sourceGatesPassed': False,
        'ownerSigning': False, 'ownerPrivateKeyUsed': False, 'ownerSignaturesUsed': False,
        'authenticationAttempted': False, 'schoolFixtureUsed': False, 'loginSubmitted': False,
        'applicationStateInjected': False, 'saveOrAckTested': False, 'passed': False}
    try:
        (prepare if args.action == 'prepare' else run_probe)(proof)
    except Exception as error:
        proof.update(passed=False, failureType=type(error).__name__,
                     failureCode=str(error) if isinstance(error, ProbeFailure) else 'diagnostic-operation-failed')
        raise SystemExit('IME734 diagnostic failed; see sanitized evidence.') from None
    finally:
        save(proof)
        print(json.dumps({'stage': proof.get('stage'), 'passed': proof['passed'],
                          'diagnosticOnly': True, 'acceptedRelease': False}), flush=True)


if __name__ == '__main__':
    main()
