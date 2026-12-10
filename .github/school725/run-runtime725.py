#!/usr/bin/env python3
"""Require native warm/cold proof from the real Android QA process and WebView."""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import time

PACKAGE = 'com.schoolqa.recordworkspace725'
COMPONENT = PACKAGE + '/' + PACKAGE + '.RecordWorkspaceActivity'
REQUIRED = ('ok', 'productionWorker', 'productionLazyRecords', 'scrambledIds',
            'clonedWithoutRecordReads', 'exactWebViewJsonHashMatched', 'stalePageRejected',
            'schoolIdentityPreserved', 'baselineHistoryPreserved', 'unchangedHistoricalPagesPreserved',
            'cowEditPersisted', 'baselineRebaseFullFallbackVerified', 'opaqueWorkerCanonicalCorsVerified')


def phase_budgets737(requested, build, *, inputs=None, environment=None):
    """Allow the measured737 warm workload40 minutes on its pinned CI build."""
    if type(requested) is not int or not 60 <= requested <= 1800:
        raise ValueError('Unexpected phase deadline.')
    budgets = {'warm': requested, 'cold': requested}
    env = os.environ if environment is None else environment
    if requested != 1800 or env.get('GITHUB_ACTIONS') != 'true' or env.get('SCHOOL_RELEASE_CODE') != '737':
        return budgets
    config = json.loads(Path(__file__).with_name('inputs.json').read_text()) if inputs is None else inputs
    if not (type(config.get('versionCode')) is int and config['versionCode'] == 737
            and config.get('versionName') == '13.10.545'
            and config.get('applicationId') == 'com.alhumairi.schoolmanagement'
            and isinstance(config.get('applicationTree'), str)
            and re.fullmatch(r'[a-f0-9]{40}', config.get('applicationTree', ''))
            and build.get('applicationTree') == config['applicationTree'] == env.get('SCHOOL_EXPECTED_APP_TREE')
            and build.get('productionApplicationId') == config['applicationId']
            and build.get('qaApplicationId') == PACKAGE
            and isinstance(build.get('sourceCommit'), str)
            and re.fullmatch(r'[a-f0-9]{40}', build.get('sourceCommit', ''))
            and build['sourceCommit'] == env.get('GITHUB_SHA')
            and env.get('SCHOOL_RELEASE_VERSION') == config['versionName']):
        raise ValueError('The737 warm allowance requires the exact configured CI build identity.')
    budgets['warm'] = 2400
    return budgets


def read_qa_text(adb, name):
    if not re.fullmatch(r'[A-Za-z0-9._-]+', name):
        raise ValueError('Invalid QA evidence filename.')
    path = shlex.quote('files/' + name)
    # exec-out can merge remote stderr into stdout and omit remote exit status.
    # Missing evidence is expected while the application is still working;
    # every completed read must have an explicit trailer after successful cat.
    command = (
        'test -d files && test -x files || exit 71; '
        f'if test -f {path}; then '
        f"printf 'PRESENT725\\n'; cat {path} && printf '\\nEND725\\n'; "
        f'elif test -e {path} || test -L {path}; then exit 72; '
        "else printf 'MISSING725\\n'; fi"
    )
    # exec-out already escapes each argument before the remote shell.
    result = adb('exec-out', 'run-as', PACKAGE, 'sh', '-c', command, check=False)
    value = result.stdout
    if result.returncode == 0 and not result.stderr:
        if value == b'MISSING725\n':
            return ''
        if value.startswith(b'PRESENT725\n') and value.endswith(b'\nEND725\n'):
            return value[len(b'PRESENT725\n'):-len(b'\nEND725\n')].decode(errors='replace')
    details = (value + b'\n' + result.stderr).decode(errors='replace')[-1500:]
    raise RuntimeError('Could not read QA evidence ' + name + ': ' + details)


def checked_proof(proof, cold):
    if any(proof.get(key) is not True for key in REQUIRED) or proof.get('coldReopen') is not cold:
        raise ValueError('Incomplete or wrong-phase WebView proof.')
    if proof.get('documentOrigin') != 'null':
        raise ValueError('The runtime did not use the production opaque packaged-document origin.')
    if proof.get('rows') != 366898 or proof.get('businessBytes', 0) <= 512 * 1024 * 1024:
        raise ValueError('The test did not contain the required ordinary historical records.')
    if not 0 < proof.get('projectedBytes', 0) < 2 * 1024 * 1024 or not 0 <= proof.get('retainedManagedBytes', -1) < 32 * 1024 * 1024:
        raise ValueError('The native startup projection is not bounded.')
    if proof.get('partialSave', {}).get('kind') != 'PARTS403':
        raise ValueError('The production partial-save path was not exercised.')
    if not cold and proof.get('fullCompactSave', {}).get('kind') != 'LAZY723':
        raise ValueError('The production compact full-save path was not exercised.')
    native = proof.get('native', {})
    if any(native.get(key) is not True for key in ('ok', 'crossSchoolReadRejected', 'forgedMarkerRejected', 'revokedPageRejected')):
        raise ValueError('Native page identity/capability rejection is not proven.')
    if native.get('recordCount') != proof['rows'] or not native.get('historyIndex'):
        raise ValueError('Native retained record-count/history proof is missing.')
    if any(proof.get('readCounts', {}).get(key, 0) <= 0 for key in
           ('mainReads', 'workerReads', 'hashRequests', 'canonicalMainReads', 'canonicalWorkerReads', 'canonicalOpaqueWorkerRequests')):
        raise ValueError('The actual native main/worker/hash paths were not exercised.')
    if proof.get('physicalPhoneTested') is not False:
        raise ValueError('An emulator run must not claim a physical-phone test.')
    return proof


def collect_qa_diagnostics(adb, folder):
    """Collect optional evidence without replacing the actual test failure."""
    errors = []

    def failed(operation, error):
        errors.append({'operation': operation, 'exceptionType': type(error).__name__})

    try:
        folder.mkdir(parents=True, exist_ok=True)
    except Exception as error:
        failed('create-diagnostic-folder', error)
        return errors
    for name in ('result', 'cold', 'proof.json', 'progress', 'progress.jsonl', 'failure.json', 'metadata725.json'):
        try:
            value = read_qa_text(adb, name)
            if value:
                (folder / name).write_text(value)
        except Exception as error:
            failed('read:' + name, error)
    commands = [('logcat.txt', ('logcat', '-d', '-v', 'threadtime')),
                ('memory.txt', ('shell', 'dumpsys', 'meminfo', PACKAGE)),
                ('processes.txt', ('shell', 'ps', '-A')),
                ('webview.txt', ('shell', 'dumpsys', 'webviewupdate')),
                ('screen.png', ('exec-out', 'screencap', '-p'))]
    for name, command in commands:
        try:
            result = adb(*command, check=False)
            if result.returncode:
                errors.append({'operation': name, 'exceptionType': 'AdbCommandError',
                               'exitCode': result.returncode})
            else:
                (folder / name).write_bytes(result.stdout)
        except Exception as error:
            failed(name, error)
    return errors


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--phase-timeout', type=int, default=1500)
    args = parser.parse_args()
    if not 60 <= args.phase_timeout <= 1800:
        raise ValueError('Unexpected phase deadline.')
    if os.environ.get('GITHUB_ACTIONS') != 'true' and os.environ.get('SCHOOL_RUNTIME725_LOCAL_QA') != '1':
        raise ValueError('This destructive QA-package reset requires a disposable runner or explicit isolated QA mode.')
    area = Path(os.environ['RUNNER_TEMP']) / 'school725-runtime/android'
    apk = area / 'RecordWorkspace725-QA.apk'
    build = json.loads((area / 'BUILD_RUNTIME725.json').read_text())
    with apk.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != build['apkSha256']:
            raise ValueError('QA APK differs from the exact checked build.')
    budgets = phase_budgets737(args.phase_timeout, build)
    serial = None

    def adb(*command, check=True, timeout=45):
        result = subprocess.run(['adb', '-s', serial, *command], stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=timeout)
        if check and result.returncode:
            raise RuntimeError('adb ' + ' '.join(command[:3]) + ' failed: ' + result.stderr.decode(errors='replace')[-1500:])
        return result

    def read(name):
        return read_qa_text(adb, name)

    phases = []
    diagnostic_errors = []
    report = {'format': 1, 'sourceCommit': build['sourceCommit'], 'applicationTree': build['applicationTree'],
              'qaApkSha256': build['apkSha256'], 'qaApplicationId': PACKAGE, 'completed': False,
              'physicalPhoneTested': False, 'liveServerDownloadTested': False,
              'productionPackageTested': False, 'phaseBudgetsSeconds': budgets,
              'phases': phases, 'diagnosticErrors': diagnostic_errors}

    def collect(folder):
        try:
            errors = collect_qa_diagnostics(adb, folder)
            diagnostic_errors.extend({'collection': folder.name, **error} for error in errors)
        except Exception as error:
            # Even an unexpected collector error must not mask an app failure.
            diagnostic_errors.append({'collection': folder.name, 'operation': 'collect',
                                      'exceptionType': type(error).__name__})

    phase = 'setup'
    try:
        devices = subprocess.check_output(['adb', 'devices'], text=True).splitlines()[1:]
        active = [line.split()[0] for line in devices if len(line.split()) == 2 and line.split()[1] == 'device']
        if len(active) != 1 or not active[0].startswith('emulator-'):
            raise ValueError('Expected exactly one disposable emulator; refusing any physical device.')
        serial = active[0]
        adb('install', '-r', str(apk), timeout=120)
        if adb('shell', 'pm', 'clear', PACKAGE).stdout.strip() != b'Success':
            raise RuntimeError('Could not start with an empty isolated QA application.')
        for cold in (False, True):
            phase = 'cold' if cold else 'warm'
            phase_timeout = budgets[phase]
            folder = area / phase
            adb('logcat', '-c')
            adb('shell', 'am', 'force-stop', PACKAGE)
            if adb('shell', 'pidof', PACKAGE, check=False).stdout.strip():
                raise RuntimeError('The previous native process survived force-stop.')
            command = ['shell', 'am', 'start', '-W', '-n', COMPONENT]
            if cold:
                command += ['--ez', 'cold', 'true']
            launched = adb(*command, timeout=90).stdout.decode(errors='replace')
            if 'Error:' in launched:
                raise RuntimeError('The QA activity did not start: ' + launched)
            started, last_report, last_progress = time.monotonic(), 0.0, ''
            result_name = 'cold' if cold else 'result'
            while True:
                result = read(result_name).strip()
                if result:
                    if result != 'PASS':
                        raise RuntimeError(phase + ' failed: ' + result[-6000:])
                    proof = checked_proof(json.loads(read('proof.json')), cold)
                    collect(folder)
                    phases.append({'phase': phase, 'elapsedSeconds': round(time.monotonic() - started, 3),
                                   'budgetSeconds': phase_timeout,
                                   'nativeProcessRestarted': True, 'proof': proof})
                    break
                elapsed = time.monotonic() - started
                if elapsed > phase_timeout:
                    raise TimeoutError(phase + ' exceeded its native/WebView deadline: ' + last_progress[-1500:])
                if elapsed - last_report >= 20:
                    progress = read('progress')[-1000:]
                    last_progress = progress
                    print(phase + ' ' + str(round(elapsed)) + 's: ' + progress, flush=True)
                    folder.mkdir(parents=True, exist_ok=True)
                    with (folder / 'memory-samples.txt').open('ab') as stream:
                        stream.write(('\nElapsed ' + str(round(elapsed)) + 's\n').encode())
                        stream.write(adb('shell', 'dumpsys', 'meminfo', PACKAGE, check=False).stdout)
                    if not adb('shell', 'pidof', PACKAGE, check=False).stdout.strip():
                        raise RuntimeError('The native QA process exited before producing a result.')
                    last_report = elapsed
                time.sleep(2)
        warm, cold = (phase['proof'] for phase in phases)
        if warm['native']['historyIndex'] != cold['native']['historyIndex'] or warm['businessBytes'] != cold['businessBytes']:
            raise ValueError('Cold reopening did not preserve the original native school history.')
        report['completed'] = True
        print('PASS: exact QA APK, real native/WebView/Worker writes and preserved-data process-cold reopen.', flush=True)
    except Exception as error:
        report['failure'] = {'phase': phase, 'budgetSeconds': budgets.get(phase),
                             'exceptionType': type(error).__name__, 'message': str(error)[-6000:]}
        raise
    finally:
        if not report['completed'] and serial is not None:
            collect(area / 'failure')
        try:
            if serial is not None:
                stopped = adb('shell', 'am', 'force-stop', PACKAGE, check=False)
                if stopped.returncode:
                    diagnostic_errors.append({'collection': 'cleanup', 'operation': 'force-stop',
                                              'exceptionType': 'AdbCommandError', 'exitCode': stopped.returncode})
        except Exception as error:
            diagnostic_errors.append({'collection': 'cleanup', 'operation': 'force-stop',
                                      'exceptionType': type(error).__name__})
        (area / 'ANDROID_RUNTIME725.json').write_text(json.dumps(report, indent=2) + '\n')


if __name__ == '__main__':
    main()
