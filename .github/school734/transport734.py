#!/usr/bin/env python3
"""Bounded diagnostic on a fresh hosted emulator; never a release acceptance.

The original observation guard is imported unchanged. Raw guest output is never
exported. Transport-category logs can contain packet payloads: raw host logs stay
private and only a fixed non-payload event projection leaves this disposable job.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import signal
import shutil
import stat
import subprocess
import sys
import time
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / '.github/school723'), str(ROOT / '.github/school725')]
from adb_inspection724 import AdbInspection724
from verify_inputs import read_inputs

PACKAGE = 'com.schoolqa.adbtransport734'
SERIAL = 'emulator-5554'
PRIVATE = Path('/tmp/school734-transport-private')
PROOF = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'transport734-proof'
REPORT = PROOF / 'TRANSPORT_DIAGNOSTIC734.json'
GUARD_SHA = '34deee3505664ee646e2a1f7ae49b2689b07670c980125109e9c9450a8efaa83'
ACTION = '324029e2f414c084d8b15ba075288885e74aef9c'
SOURCE = '144c712954837b1ccace5a3b24200bd365602fbb'
APP_TREE = 'af68de8f09b35a529acba385245cbac2ebddc7b2'
PUBLIC_XML = b'<?xml version="1.0"?><transport734><public>synthetic-only</public></transport734>\n'
GUEST_XML = '/data/local/tmp/transport734-public.xml'
UI_XML = '/sdcard/first-download724.xml'  # Original guard's exact allowlist.
CAPTURE_LIMIT = 32 * 1024 * 1024
PROBE_SECONDS = 480


class DiagnosticError(RuntimeError):
    pass


def require(value, code):
    if not value:
        raise DiagnosticError(code)


def clock():
    return {'utc': datetime.now(timezone.utc).isoformat(timespec='microseconds'),
            'monotonicNs': time.monotonic_ns(), 'wallTimeNs': time.time_ns()}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_info(path):
    path = Path(path)
    with path.open('rb') as stream:
        value = hashlib.file_digest(stream, 'sha256').hexdigest()
    return {'bytes': path.stat().st_size, 'sha256': value}


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    pending = path.with_suffix(path.suffix + '.pending')
    pending.write_text(json.dumps(value, indent=2, ensure_ascii=True) + '\n')
    pending.replace(path)


def append_json(path, value):
    with path.open('a', encoding='utf-8') as output:
        output.write(json.dumps(value, ensure_ascii=True) + '\n')


def host(*args, timeout=30, env=None):
    result = subprocess.run([str(arg) for arg in args], capture_output=True,
                            timeout=timeout, env=env)
    require(result.returncode == 0, 'host-command-failed-' + Path(str(args[0])).name)
    return result.stdout


SETUP_COMMANDS = {
    'guest-root': ('root',),
    'wait-for-device': ('wait-for-device',),
    'post-failure-wait-for-device': ('wait-for-device',),
    'post-failure-identity': ('shell', AdbInspection724.IDENTITY_COMMAND),
}
SETUP_OUTPUT_FACTS = (
    ('root-restart-announced', r'^restarting adbd as root$'),
    ('root-already-announced', r'^adbd is already running as root$'),
    ('root-production-build-refusal', r'^adbd cannot run as root in production builds$'),
    ('root-client-connect-error-prefix', r'^adb: unable to connect for root:'),
    ('root-client-read-error-prefix', r'^adb: error while reading for root:'),
    ('root-unexpected-output-length', r'^adb: unexpected output length for root$'),
    ('device-offline-text', r'\bdevice offline\b'),
    ('fixed-emulator-not-found-text', r"\bdevice 'emulator-5554' not found\b"),
    ('closed-error-text', r'(?:^|: )(?:error: )?closed$'),
    ('connection-reset-text', r'\bConnection reset by peer\b'),
    ('broken-pipe-text', r'\bBroken pipe\b'),
    ('protocol-fault-text', r'\bprotocol fault\b'),
    ('client-wait-timeout-text', r'^timeout expired while waiting for device$'),
)


def setup_output_facts(data):
    facts = set()
    unknown = 0
    for line in data.decode('utf-8', errors='replace').splitlines():
        matched = {label for label, pattern in SETUP_OUTPUT_FACTS if re.search(pattern, line)}
        facts.update(matched)
        unknown += int(not matched)
    # Facts report matched fixed text only. Arbitrary prefixes/suffixes, including
    # unknown parts of a partly classified line, never enter exported evidence.
    return {'fixedTextFacts': sorted(facts), 'unclassifiedLines': unknown,
            'rawTextExported': False, 'factsEstablishSetupSuccess': False}


def base_report():
    return {'format': 1, 'diagnosticOnly': True, 'acceptedRelease': False,
            'sourceGatesPassed': False, 'ownerSigningVerified': False,
            'realSchoolWorkloadExercised': False, 'productionFailureResolved': False,
            'sourceFailure': {'commit': SOURCE, 'run': 48039246523, 'attempt': 1,
                              'conclusion': 'failure', 'phase': 'navigation730-reopened-students'},
            'actionCommit': ACTION, 'fixturePackage': PACKAGE,
            'started': clock(), 'hostAndIdentitySetupCompleted': False, 'probeCompleted': False,
            'collectionCompleted': False, 'transportLossObserved': False,
            'uiInspectionFailed': False, 'observations': [], 'phases': [],
            'limitations': ['Synthetic fixture cannot establish recovery of the real second-reopen workload.',
                            'Raw transport logs may contain payload and are not exported.',
                            'Fixed event projection omits unknown messages; omitted content is not evidence of absence.',
                            'No SDK, guest image, retry policy, or release acceptance fix is inferred.']}


def load_report():
    return json.loads(REPORT.read_text()) if REPORT.is_file() else base_report()


def require_context():
    require(os.environ.get('GITHUB_ACTIONS') == 'true'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and os.environ.get('RUNNER_OS') == 'Linux'
            and os.environ.get('GITHUB_REPOSITORY') == 'abdualr/Schoolmanagement'
            and os.environ.get('GITHUB_EVENT_NAME') == 'push'
            and os.environ.get('GITHUB_REF') == 'refs/heads/qa/734-adb-transport-diagnostic',
            'unexpected-diagnostic-context')
    # No inherited trace noise on guard clients, key overrides or remote server.
    require(not any(os.environ.get(key) for key in
                    ('ADB_TRACE', 'ADB_VENDOR_KEYS', 'ADB_SERVER_SOCKET', 'ANDROID_ADB_SERVER_PORT')),
            'unexpected-adb-environment-override')


def owner_binding():
    run, attempt, commit = (os.environ.get(key, '') for key in
                            ('GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_SHA'))
    if not re.fullmatch(r'[1-9][0-9]*', run) or not re.fullmatch(r'[1-9][0-9]*', attempt) or not re.fullmatch(r'[a-f0-9]{40}', commit):
        return None
    if os.environ.get('GITHUB_REPOSITORY') != 'abdualr/Schoolmanagement':
        return None
    return {'scope': 'transport734-private', 'run': run, 'attempt': attempt, 'commit': commit,
            'repository': 'abdualr/Schoolmanagement'}


def owns_private():
    expected = owner_binding()
    try:
        directory = PRIVATE.lstat()
        marker = PRIVATE / 'ownership.json'
        info = marker.lstat()
        return bool(expected and stat.S_ISDIR(directory.st_mode) and directory.st_uid == os.geteuid()
                    and stat.S_IMODE(directory.st_mode) == 0o700
                    and stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid() and info.st_size <= 4096
                    and json.loads(marker.read_text()) == expected)
    except (OSError, ValueError):
        return False


def proc_entry(pid):
    directory = Path('/proc') / str(pid)
    comm = (directory / 'comm').read_text().strip()
    raw = (directory / 'stat').read_text()
    fields = raw[raw.rfind(')') + 2:].split()
    values = {'pid': int(pid), 'comm': comm, 'state': fields[0],
              'startTicks': int(fields[19]), 'exe': str((directory / 'exe').resolve())}
    allowed = {'VmPeak', 'VmSize', 'VmRSS', 'VmSwap', 'Threads'}
    for line in (directory / 'status').read_text().splitlines():
        key, _, value = line.partition(':')
        if key in allowed and re.fullmatch(r'\s*\d+(?: kB)?\s*', value):
            values[key] = value.strip()
    return values


def processes():
    found = []
    for entry in Path('/proc').iterdir():
        if not entry.name.isdigit():
            continue
        try:
            comm = (entry / 'comm').read_text().strip()
            if comm == 'adb' or comm == 'emulator' or comm.startswith('qemu-system'):
                found.append(proc_entry(entry.name))
        except (OSError, ValueError, IndexError):
            continue
    return found


def numeric_file(path):
    try:
        value = Path(path).read_text()[:16384]
    except OSError:
        return {'available': False}
    # Kernel counters only; explicit PSI keys, never arbitrary text.
    lines = value.splitlines()
    accepted = [line for line in lines if re.fullmatch(
        r'(?:some|full) avg10=[0-9.]+ avg60=[0-9.]+ avg300=[0-9.]+ total=[0-9]+'
        r'|(?:low|high|max|oom|oom_kill|oom_group_kill|sock_throttled) [0-9]+|[0-9]+|max', line)]
    return {'available': True, 'fullyParsed': len(accepted) == len(lines) and bool(lines),
            'omittedLines': len(lines) - len(accepted), 'values': accepted}


def host_snapshot():
    memory = {}
    for line in Path('/proc/meminfo').read_text().splitlines():
        key, _, value = line.partition(':')
        if key in {'MemTotal', 'MemAvailable', 'SwapTotal', 'SwapFree', 'Dirty'}:
            memory[key] = int(value.split()[0])
    cgroups = {}
    for row in Path('/proc/self/cgroup').read_text().splitlines():
        if row.startswith('0::'):
            location = (Path('/sys/fs/cgroup') / row[3:].lstrip('/')).resolve()
            if location.is_relative_to('/sys/fs/cgroup'):
                for name in ('memory.current', 'memory.max', 'memory.events', 'memory.pressure'):
                    cgroups[name] = numeric_file(location / name)
    return {**clock(), 'processes': processes(), 'memoryKiB': memory,
            'hostMemoryPressure': numeric_file('/proc/pressure/memory'), 'jobCgroup': cgroups}


def server_identity(state):
    current = proc_entry(state['server']['pid'])
    require(all(current[key] == state['server'][key] for key in ('pid', 'startTicks', 'exe')),
            'adb-server-process-changed')
    require(current['state'] != 'Z', 'adb-server-process-zombie')
    return current


def server_status(adb):
    raw = host(adb, 'server-status', timeout=10).decode('utf-8', errors='strict')
    require(len(raw) <= 16384, 'oversized-server-status')
    values = {}
    omitted = 0
    allowed = {'usb_backend', 'usb_backend_forced', 'mdns_backend', 'mdns_backend_forced',
               'version', 'build', 'executable_absolute_path', 'log_absolute_path', 'os',
               'trace_level', 'burst_mode', 'mdns_enabled'}
    for line in raw.splitlines():
        match = re.fullmatch(r'([a-z_]+): ("(?:[^"\\]|\\.)*"|[A-Za-z0-9_.-]+)', line)
        require(match, 'unknown-server-status-format')
        if match[1] not in allowed:
            omitted += 1
            continue
        values[match[1]] = json.loads(match[2]) if match[2].startswith('"') else match[2]
    require(Path(values.get('executable_absolute_path', '')).resolve() == adb,
            'server-client-binary-mismatch')
    log = Path(values.get('log_absolute_path', ''))
    require(log.is_absolute() and log.parent in (Path('/tmp'), Path(os.environ['RUNNER_TEMP']))
            and re.fullmatch(r'adb\.\d+\.log', log.name)
            and not log.is_symlink() and log.is_file() and log.stat().st_uid == os.geteuid(),
            'unsafe-or-missing-server-log-path')
    values['unselectedFieldsOmitted'] = omitted
    return values


def build_fixture(sdk, report):
    source = ROOT / '.github/school734/transport-fixture734'
    build = PRIVATE / 'build'
    classes, dex = build / 'classes', build / 'dex'
    classes.mkdir(parents=True)
    dex.mkdir()
    tools = sdk / 'build-tools/35.0.0'
    android = sdk / 'platforms/android-35/android.jar'
    host('javac', '-source', '8', '-target', '8', '-encoding', 'UTF-8', '-classpath', android,
         '-d', classes, source / 'MainActivity.java', timeout=60)
    host(tools / 'd8', '--min-api', '35', '--lib', android, '--output', dex,
         *sorted(classes.rglob('*.class')), timeout=60)
    unsigned = build / 'unsigned.apk'
    host(tools / 'aapt2', 'link', '-I', android, '--manifest', source / 'AndroidManifest.xml',
         '--version-code', '1', '--version-name', '1', '-o', unsigned, timeout=60)
    with ZipFile(unsigned, 'a') as archive:
        archive.write(dex / 'classes.dex', 'classes.dex')
    aligned = build / 'aligned.apk'
    host(tools / 'zipalign', '-f', '4', unsigned, aligned)
    key = build / 'ephemeral.p12'
    env = dict(os.environ, TRANSPORT734_QA_PASSWORD=secrets.token_urlsafe(32))
    try:
        host('keytool', '-genkeypair', '-keystore', key, '-storetype', 'PKCS12',
             '-storepass:env', 'TRANSPORT734_QA_PASSWORD', '-keypass:env', 'TRANSPORT734_QA_PASSWORD',
             '-alias', 'synthetic', '-dname', 'CN=Public Disposable Transport Fixture',
             '-keyalg', 'RSA', '-keysize', '2048', '-validity', '2', '-noprompt', env=env)
        host(tools / 'apksigner', 'sign', '--ks', key, '--ks-key-alias', 'synthetic',
             '--ks-pass', 'env:TRANSPORT734_QA_PASSWORD', '--key-pass', 'env:TRANSPORT734_QA_PASSWORD',
             '--out', PRIVATE / 'fixture.apk', aligned, env=env)
        cert = host(tools / 'apksigner', 'verify', '--print-certs', PRIVATE / 'fixture.apk')
        match = re.search(rb'certificate SHA-256 digest: ([0-9a-f]{64})', cert)
        require(match, 'fixture-certificate-digest-missing')
        report['fixture'] = {'apk': file_info(PRIVATE / 'fixture.apk'),
                             'ephemeralCertificateSha256': match[1].decode(),
                             'permissions': [], 'authenticates': False,
                             'containsProductionApplication': False,
                             'source': {p.name: file_info(p) for p in sorted(source.iterdir())},
                             'buildTools': {name: file_info(tools / name) for name in
                                            ('aapt2', 'd8', 'zipalign', 'apksigner')}}
    finally:
        key.unlink(missing_ok=True)
        env.pop('TRANSPORT734_QA_PASSWORD', None)
    (PRIVATE / 'public.xml').write_bytes(PUBLIC_XML)


def prelaunch(report):
    require_context()
    require(not PRIVATE.exists(), 'private-directory-already-exists')
    PRIVATE.mkdir(mode=0o700)
    require(stat.S_IMODE(PRIVATE.stat().st_mode) == 0o700, 'private-directory-permissions')
    require(owner_binding(), 'current-run-ownership-binding-unavailable')
    write_json(PRIVATE / 'ownership.json', owner_binding())
    require(owns_private(), 'private-directory-ownership-unverified')
    config, head = read_inputs()
    require(config['applicationTree'] == APP_TREE and config['versionCode'] == 734,
            'source-application-binding-changed')
    require(file_info(ROOT / '.github/school723/adb_inspection724.py')['sha256'] == GUARD_SHA,
            'observation-guard-changed')
    report.update(harnessCommit=head, applicationTree=APP_TREE,
                  harnessTree=host('git', '-C', ROOT, 'rev-parse', 'HEAD^{tree}').decode().strip(),
                  guardSha256=GUARD_SHA, guardMaxReads=AdbInspection724.MAX_ATTEMPTS,
                  guardRecoverySeconds=AdbInspection724.RECOVERY_SECONDS,
                  probeBudgetSeconds=PROBE_SECONDS,
                  workflowRun=int(os.environ['GITHUB_RUN_ID']),
                  workflowAttempt=int(os.environ['GITHUB_RUN_ATTEMPT']),
                  ordinaryClientsHaveAdbTrace=False)
    report['harnessFiles'] = {name: file_info(ROOT / name) for name in (
        '.github/workflows/qa734-adb-transport.yml', '.github/school734/transport734.py',
        '.github/school723/adb_inspection724.py')}
    sdk = Path(os.environ['ANDROID_HOME']).resolve()
    adb = (sdk / 'platform-tools/adb').resolve()
    require(Path(shutil.which('adb') or '').resolve() == adb, 'adb-path-mismatch')
    version = host(adb, 'version').decode().strip()
    emulator_properties = (sdk / 'emulator/source.properties').read_text()
    revision = re.search(r'^Pkg.Revision\s*=\s*(\S+)\s*$', emulator_properties, re.M)
    require(revision, 'emulator-revision-unavailable')
    image = sdk / 'system-images/android-35/google_apis/x86_64'
    image_properties = dict(re.findall(r'^([A-Za-z0-9_.]+)\s*=\s*(.*?)\s*$',
                                       (image / 'source.properties').read_text(), re.M))
    image_files = ('source.properties', 'package.xml', 'system.img', 'vendor.img', 'ramdisk.img', 'kernel-ranchu')
    report['hostTools'] = {'adbVersion': version, 'adb': {'path': str(adb), **file_info(adb)},
                           'emulatorRevision': revision[1],
                           'emulatorLauncher': file_info(sdk / 'emulator/emulator'),
                           'emulatorMetadata': file_info(sdk / 'emulator/source.properties'),
                           'systemImageRevision': image_properties.get('Pkg.Revision'),
                           'systemImageApi': image_properties.get('AndroidVersion.ApiLevel'),
                           'systemImageAbi': image_properties.get('SystemImage.Abi'),
                           'systemImage': {name: file_info(image / name) for name in image_files
                                           if (image / name).is_file()}}
    require(all(name in report['hostTools']['systemImage'] for name in ('source.properties', 'system.img', 'ramdisk.img')),
            'system-image-provenance-incomplete')
    adb_revision = re.search(r'^Version (\S+)$', version, re.M)
    report['hostTools']['matchesPriorHostVersions'] = bool(adb_revision and adb_revision[1] == '37.0.3-16887417' and revision[1] == '37.3.10')
    require(report['hostTools']['matchesPriorHostVersions'], 'observed-host-version-drift')
    # Do not kill a pre-existing server or attach to an untraced one. This hook
    # runs before the pinned action creates its AVD and starts its emulator.
    require(not processes(), 'pre-existing-adb-or-emulator-process')
    for name in ('tcp', 'tcp6'):
        require(not any(row.split()[1].endswith(':13AD') and row.split()[3] == '0A'
                        for row in Path('/proc/net', name).read_text().splitlines()[1:]),
                'pre-existing-adb-server-listener')
    report['serverStart'] = {'started': clock(), 'traceCategories': ['transport'],
                             'setupOnly': True, 'beforeAvdLaunch': True}
    # Only the server inherits trace. Ordinary guard clients keep clean stderr.
    host(adb, 'start-server', env=dict(os.environ, ADB_TRACE='transport'))
    report['serverStart']['finished'] = clock()
    status = server_status(adb)
    candidates = [p for p in processes() if p['comm'] == 'adb' and p['exe'] == str(adb)]
    require(len(candidates) == 1, 'server-process-not-unique')
    server = candidates[0]
    # Read only the requested field into the report, never an environment dump.
    trace = next((row.partition(b'=')[2] for row in
                  Path('/proc', str(server['pid']), 'environ').read_bytes().split(b'\0')
                  if row.startswith(b'ADB_TRACE=')), None)
    require(trace == b'transport', 'actual-server-trace-not-transport-only')
    report['server'] = {**server, 'sha256': file_info(adb)['sha256'],
                        'status': status, 'verifiedTraceEnvironment': 'transport'}
    log_stat = Path(status['log_absolute_path']).stat()
    state = {'server': server, 'logPath': status['log_absolute_path'],
             'logDevice': log_stat.st_dev, 'logInode': log_stat.st_ino, 'started': clock()}
    write_json(PRIVATE / 'state.json', state)
    sampler = subprocess.Popen([sys.executable, '-B', str(Path(__file__).resolve()), 'sample'],
                               stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, start_new_session=True)
    report['hostSamplerPid'] = sampler.pid
    report['hostSamplerStartTicks'] = proc_entry(sampler.pid)['startTicks']
    write_json(REPORT, report)
    build_fixture(sdk, report)
    report['prelaunchCompleted'] = True
    write_json(REPORT, report)


def sample_host():
    require(owns_private(), 'sampler-private-directory-not-owned')
    state = json.loads((PRIVATE / 'state.json').read_text())
    log = Path(state['logPath'])
    last_identity, offset, retained, rotations = None, 0, 0, 0
    deadline, next_sample = time.monotonic() + 900, 0.0
    while not (PRIVATE / 'stop').exists() and time.monotonic() < deadline:
        try:
            info = log.stat()
            identity = (info.st_dev, info.st_ino)
            if identity != last_identity or info.st_size < offset:
                rotations += int(last_identity is not None)
                last_identity, offset = identity, 0
            with log.open('rb') as stream:
                stream.seek(offset)
                data = stream.read(min(1024 * 1024, max(0, CAPTURE_LIMIT - retained)))
            if data:
                with (PRIVATE / 'adb-continuous.log').open('ab') as output:
                    output.write(data)
                retained += len(data)
                offset += len(data)
        except OSError:
            pass
        now = time.monotonic()
        if now >= next_sample:
            append_json(PROOF / 'host-samples.jsonl', host_snapshot())
            write_json(PRIVATE / 'sample-state.json', {'retainedBytes': retained,
                       'captureLimitBytes': CAPTURE_LIMIT, 'captureLimitReached': retained >= CAPTURE_LIMIT,
                       'sourceRotationsOrTruncations': rotations, 'lastSample': clock()})
            next_sample = now + 2
        time.sleep(0.25)
    write_json(PRIVATE / 'sampler-finished.json', {'finished': clock(), 'deadlineReached': time.monotonic() >= deadline})


# Positive projection only. Packet payload may be hex or truncated text, so a
# credential-pattern scanner is not a sufficient privacy boundary.
PACKET = re.compile(r'\b(?:AUTH|OPEN|WRTE|OKAY|CLSE|CNXN|STLS)\b|\bdump_packet\b|\b(?:send|recv|read|write)_packet\b')
EVENTS = (
    ('write-failed', r'connection terminated: write failed|\bwrite failed\b|\bfailed to write\b'),
    ('read-failed', r'connection terminated: read failed|\bread failed\b|\bfailed to read\b'),
    ('requested-stop', r'connection terminated: requested stop'),
    ('read-failed-success-text', r'\bread failed: Success\b'),
    ('broken-pipe', r'\bBroken pipe\b'), ('connection-reset', r'\bConnection reset by peer\b'),
    ('offline', r'\b(?:already )?offline\b'),
    ('destroying-transport', r'\bdestroying transport\b'),
    ('kicking-transport', r'\bkicking transport\b'),
    ('resetting-transport', r'\bresetting transport\b'),
    ('closing-transport', r'\bclosing transport\b|\btransport closing\b'),
    ('adapter-stopping', r'BlockingConnectionAdapter\([^)]*\): (?:stopping|stopped|destructing|already stopped)\b'),
    ('read-thread-spawning', r'\bread thread spawning\b'),
    ('write-thread-spawning', r'\bwrite thread spawning\b'),
    ('failed-enqueue', r'\bfailed to enqueue\b'),
    ('socket-client-write-error', r'SocketClient: write error'),
    ('out-of-memory', r'\b(?:Out of memory|out of memory|Cannot allocate memory|cannot allocate memory)\b'),
    ('segmentation-fault', r'\bSegmentation fault\b'),
    ('emulator-fatal', r'\b(?:FATAL|PANIC)\b'),
    # This can match crash-report initialization; it is not a crash assertion.
    ('emulator-crash-token-mentioned', r'\b(?:crash|crashed|Crash)\b'),
    ('emulator-boot-complete', r'\bBoot completed\b'),
)


def project_line(raw):
    text = raw.decode('utf-8', errors='replace')
    if PACKET.search(text):
        return None, 'packet'
    classes = [name for name, pattern in EVENTS if re.search(pattern, text)]
    if not classes:
        return None, 'unknown'
    stamp = re.search(r'\b(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3,6})\b', text)
    ids = re.search(r'\d{2}:\d{2}:\d{2}\.\d{3,6}\s+(\d+)\s+(\d+)\s+[VDIWEF]\b', text)
    errno = re.search(r'\berrno[=: ]+(\d{1,5})\b', text)
    host_id = re.search(r'\bhost-(\d+)\b', text)
    return {'classes': classes, 'sourceTime': stamp[1] if stamp else None,
            'pid': int(ids[1]) if ids else None, 'tid': int(ids[2]) if ids else None,
            'numericErrno': int(errno[1]) if errno else None,
            'hostTransportNumber': int(host_id[1]) if host_id else None,
            'rawLineSha256': digest(raw)}, 'projected'


def project_file(source, destination):
    if not source.is_file():
        return {'available': False}
    size = source.stat().st_size
    # Keep a bounded tail if capture unexpectedly grows; never call it complete.
    with source.open('rb') as stream:
        stream.seek(max(0, size - CAPTURE_LIMIT))
        raw = stream.read(CAPTURE_LIMIT)
    truncated = size > CAPTURE_LIMIT
    counts = {'projected': 0, 'packet': 0, 'unknown': 0}
    with destination.open('w', encoding='utf-8') as output:
        for number, line in enumerate(raw.splitlines(), 1):
            value, kind = project_line(line)
            counts[kind] += 1
            if value is not None:
                output.write(json.dumps({'lineInCapturedSegment': number, **value}) + '\n')
    return {'available': True, 'sourceBytesAtCapture': size, 'capturedBytes': len(raw),
            'capturedSegmentSha256': digest(raw), 'truncated': truncated,
            'rawExported': False, 'projectionOnly': True, 'lineCounts': counts,
            'projection': file_info(destination), 'captured': clock()}


def collect(report, *, before_kill, stage):
    """Filesystem-only: no ADB command that could launch/restart a server."""
    report['collectionStarted'] = clock()
    report['collectionBeforeActionEmulatorKill'] = before_kill
    report['collectionStage'] = stage
    report['privateCaptureOwnedByCurrentRun'] = owns_private()
    if not report['privateCaptureOwnedByCurrentRun']:
        report['collectionCompleted'] = False
        report['collectionError'] = 'private-capture-directory-not-owned-by-current-run'
        write_json(REPORT, report)
        return
    (PRIVATE / 'stop').touch()
    stop_deadline = time.monotonic() + 3
    while (PRIVATE / 'state.json').exists() and not (PRIVATE / 'sampler-finished.json').exists() and time.monotonic() < stop_deadline:
        time.sleep(0.1)
    report['samplerForcedTermination'] = False
    if not (PRIVATE / 'sampler-finished.json').exists() and report.get('hostSamplerPid'):
        try:
            running = proc_entry(report['hostSamplerPid'])
            if running['startTicks'] == report.get('hostSamplerStartTicks'):
                os.kill(running['pid'], signal.SIGTERM)
                report['samplerForcedTermination'] = True
        except (OSError, ValueError, IndexError):
            pass
    report['finalHostSnapshot'] = host_snapshot()
    capture = {}
    if (PRIVATE / 'state.json').exists():
        state = json.loads((PRIVATE / 'state.json').read_text())
        capture['adb-server-final'] = project_file(Path(state['logPath']), PROOF / 'adb-server-final-events.jsonl')
        try:
            report['serverStillOriginalAtCollection'] = bool(server_identity(state))
        except (OSError, DiagnosticError):
            report['serverStillOriginalAtCollection'] = False
    for name in ('adb-continuous', 'emulator.stderr', 'emulator.stdout'):
        capture[name] = project_file(PRIVATE / (name + '.log'), PROOF / (name + '-events.jsonl'))
    report['hostCapture'] = capture
    if (PRIVATE / 'sample-state.json').exists():
        report['samplerState'] = json.loads((PRIVATE / 'sample-state.json').read_text())
    report['samplerStoppedBeforeCollection'] = (PRIVATE / 'sampler-finished.json').exists()
    report['collectionCompleted'] = True
    report['collectionFinished'] = clock()
    write_json(REPORT, report)


class MeasuredGuard(AdbInspection724):
    """Observe original control flow; never change budgets or recovery decisions."""
    def __init__(self, diagnostic_path):
        self.pending_children = []
        self.operation_id = 'setup-identity'
        try:
            super().__init__(diagnostic_path)
        finally:
            self.flush_children()

    def _record(self, operation, event, *, read_only, **values):
        super()._record(operation, event, read_only=read_only,
                        diagnosticOperationId=self.operation_id, recordedAt=clock(), **values)

    def measured(self, kind, callback):
        start = clock()
        result, error = None, None
        try:
            result = callback()
            return result
        except Exception as caught:
            error = caught
            raise
        finally:
            # Keep references only here. Hashing or disk I/O before the guard's
            # immediate POST could change the failure window being observed.
            self.pending_children.append((kind, start, clock(), result, error))

    def _probe(self, timeout):
        return self.measured('pinned-identity', lambda: super(MeasuredGuard, self)._probe(timeout))

    def _observe(self, operation, execute, timeout, *, check=True, identity_only=False):
        def actual_read(limit):
            return self.measured('actual-read', lambda: execute(limit))
        try:
            return super()._observe(operation, actual_read, timeout, check=check, identity_only=identity_only)
        finally:
            self.flush_children()

    def flush_children(self):
        for kind, start, end, result, error in self.pending_children:
            if result is None:
                result = getattr(error, 'result', None)
            stdout = (result.stdout if result is not None else getattr(error, 'stdout', None)) or b''
            stderr = (result.stderr if result is not None else getattr(error, 'stderr', None)) or b''
            append_json(PROOF / 'child-boundaries.jsonl', {
                'operationId': self.operation_id, 'kind': kind, 'start': start, 'end': end,
                'exitCode': result.returncode if result is not None else None,
                'timedOut': isinstance(error, subprocess.TimeoutExpired),
                'stdoutBytes': len(stdout), 'stdoutSha256': digest(stdout),
                'stderrBytes': len(stderr), 'stderrSha256': digest(stderr),
                'outputContentExported': False, 'trustedObservation': False,
                'trustRequiresOriginalGuardReturnWithValidImmediatePost': True})
        self.pending_children.clear()


class Probe:
    def __init__(self, report):
        self.report = report
        self.state = json.loads((PRIVATE / 'state.json').read_text())
        self.deadline = time.monotonic() + PROBE_SECONDS
        report['probeStarted'] = clock()
        report['probeDeadlineMonotonicNs'] = int(self.deadline * 1_000_000_000)
        server_identity(self.state)
        # Root restarts guest adbd only during setup, before boot identity pinning.
        report['guestRootSetupStarted'] = clock()
        root, _ = self.setup_call('guest-root', timeout=20)
        # One readiness allowance, shared by the ordinary wait and any separate
        # post-failure evidence. A failed wait never receives a new 45 seconds.
        readiness_deadline = min(self.deadline, time.monotonic() + 45)
        report['setupReadinessDeadlineMonotonicNs'] = int(readiness_deadline * 1_000_000_000)
        primary = root
        if root['success']:
            primary, _ = self.setup_call('wait-for-device', timeout=45, deadline=readiness_deadline)
        if not primary['success']:
            report['primarySetupFailure'] = dict(primary)
            try:
                self.setup_failure_evidence(readiness_deadline)
            except Exception as error:
                report['postFailureEvidenceFailureType'] = type(error).__name__
            raise DiagnosticError('setup-' + primary['operation'] + '-' + primary['outcome'])
        report['guestRootSetupFinished'] = clock()
        server_identity(self.state)
        self.guard = MeasuredGuard(PROOF / 'adb-inspection.jsonl')
        require(self.guard.serial == SERIAL, 'unexpected-emulator-serial')
        report['guestIdentity'] = {'serial': self.guard.serial,
                                   'bootIdSha256': digest(self.guard.boot.encode()), 'rootUid': 0, 'qemu': True}

    def setup_call(self, operation, *, timeout, deadline=None):
        """One fixed setup command, with evidence retained before any rejection."""
        require(operation in SETUP_COMMANDS, 'unexpected-setup-operation')
        command_deadline = min(time.monotonic() + timeout, self.deadline,
                               self.deadline if deadline is None else deadline)
        limit = max(0, command_deadline - time.monotonic())
        row = {'operation': operation, 'started': clock(), 'timeoutSeconds': limit,
               'commandDeadlineMonotonicNs': int(command_deadline * 1_000_000_000),
               'success': False, 'dispatched': False, 'mutationReplayed': False,
               'mutation': operation == 'guest-root', 'argvRecorded': False,
               'exitCode': None, 'timedOut': False, 'outcome': 'not-dispatched'}
        self.report.setdefault('setupOperations', []).append(row)
        write_json(REPORT, self.report)
        result, stdout, stderr = None, b'', b''
        try:
            if limit <= 0:
                row['outcome'] = 'readiness-or-probe-deadline-exhausted'
                return row, None
            server_identity(self.state)
            row['originalHostServerBefore'] = True
            row['dispatchRequested'] = clock()
            write_json(REPORT, self.report)
            # Report I/O and identity checks consume this same allowance.
            limit = command_deadline - time.monotonic()
            if limit <= 0:
                row['outcome'] = 'readiness-or-probe-deadline-exhausted'
                return row, None
            row['dispatched'] = True
            row['childStarted'] = clock()
            row['timeoutSeconds'] = limit
            try:
                result = subprocess.run(['adb', '-s', SERIAL, *SETUP_COMMANDS[operation]],
                                        capture_output=True, timeout=limit)
                stdout, stderr = result.stdout or b'', result.stderr or b''
                row.update(exitCode=result.returncode, outcome='zero' if result.returncode == 0 else 'nonzero')
            except subprocess.TimeoutExpired as error:
                stdout, stderr = error.stdout or b'', error.stderr or b''
                row.update(timedOut=True, outcome='timeout')
            except OSError as error:
                row.update(outcome='host-execution-error', executionErrorType=type(error).__name__)
            finally:
                row['childCompletionWithinDeadline'] = time.monotonic() <= command_deadline
                row['childFinished'] = clock()
            try:
                server_identity(self.state)
                row['originalHostServerAfter'] = True
            except (OSError, ValueError, IndexError, DiagnosticError):
                row['originalHostServerAfter'] = False
            row['completionWithinDeadline'] = time.monotonic() <= command_deadline
            row['success'] = bool(result is not None and result.returncode == 0
                                  and row['originalHostServerAfter'] and row['completionWithinDeadline'])
            if row['outcome'] == 'zero' and not row['originalHostServerAfter']:
                row['outcome'] = 'host-server-identity-lost-after-command'
            elif row['outcome'] == 'zero' and not row['completionWithinDeadline']:
                row['outcome'] = 'completion-after-deadline'
        except (OSError, ValueError, IndexError, DiagnosticError) as error:
            row.update(outcome='host-server-identity-unavailable-before-command',
                       originalHostServerBefore=False, identityErrorType=type(error).__name__)
        finally:
            row.update(finished=clock(), stdoutBytes=len(stdout), stdoutSha256=digest(stdout),
                       stderrBytes=len(stderr), stderrSha256=digest(stderr),
                       stdoutFacts=setup_output_facts(stdout), stderrFacts=setup_output_facts(stderr))
            write_json(REPORT, self.report)
        return row, result

    def setup_failure_evidence(self, readiness_deadline):
        """Observe after failure; never turn it into successful setup or resume."""
        first = {'started': clock(), 'beforePassiveAdbCalls': True, 'hostCapture': {}}
        self.report['setupFailureBeforePassive'] = first
        try:
            require(owns_private(), 'setup-failure-capture-directory-not-owned')
            first['hostSnapshot'] = host_snapshot()
            sources = {'adb-server': Path(self.state['logPath']),
                       'emulator.stdout': PRIVATE / 'emulator.stdout.log',
                       'emulator.stderr': PRIVATE / 'emulator.stderr.log'}
            for name, source in sources.items():
                first['hostCapture'][name] = project_file(source, PROOF / ('setup-failure-before-passive-' + name + '-events.jsonl'))
        except Exception as error:
            first['captureFailureType'] = type(error).__name__
        first['finished'] = clock()
        write_json(REPORT, self.report)
        evidence = {'started': clock(), 'scope': 'post-failure-observation-only',
                    'originalSetupFailurePreserved': True, 'setupRecovered': False,
                    'rootRepeated': False, 'fixtureInstalled': False, 'pairedCasesEntered': False,
                    'readinessDeadlineMonotonicNs': int(readiness_deadline * 1_000_000_000)}
        self.report['postFailureEvidence'] = evidence
        try:
            wait, _ = self.setup_call('post-failure-wait-for-device', timeout=45,
                                      deadline=readiness_deadline)
            evidence['waitSucceeded'] = wait['success']
            if wait['success']:
                identity, result = self.setup_call('post-failure-identity', timeout=10,
                                                   deadline=readiness_deadline)
                evidence['identityReadSucceeded'] = identity['success']
                if identity['success']:
                    lines = result.stdout.decode('ascii', errors='replace').strip().splitlines()
                    valid = (len(lines) == 3 and re.fullmatch(r'\d{1,5}', lines[0])
                             and lines[1] in ('0', '1') and re.fullmatch(AdbInspection724.BOOT_PATTERN, lines[2]))
                    evidence['identityShapeValid'] = bool(valid)
                    if valid:
                        evidence['guestIdentityObserved'] = {'uid': int(lines[0]), 'qemuOne': lines[1] == '1',
                                                            'bootIdSha256': digest(lines[2].encode()),
                                                            'priorBootBaselineAvailable': False}
        except Exception as error:
            evidence['observationFailureType'] = type(error).__name__
        finally:
            evidence['finished'] = clock()
            write_json(REPORT, self.report)

    def case(self, phase, name, *args, timeout=30, required=False, check=True, expected_codes=(0,)):
        server_identity(self.state)
        self.guard.operation_id = phase + '/' + name
        journal = PROOF / 'adb-inspection.jsonl'
        offset = journal.stat().st_size
        row = {'phase': phase, 'case': name, 'started': clock(), 'success': False,
               'readOnlyPerOriginalGuard': self.guard._classify(args)[1], 'rawOutputExported': False,
               'expectedExitCodes': list(expected_codes)}
        result = None
        try:
            with self.guard.within_deadline(self.deadline):
                result = self.guard.run(*args, timeout=timeout, check=check)
            row.update(success=result.returncode in expected_codes, exitCode=result.returncode,
                       stdoutBytes=len(result.stdout), stdoutSha256=digest(result.stdout),
                       stderrBytes=len(result.stderr), stderrSha256=digest(result.stderr))
        except Exception as error:
            row['failureType'] = type(error).__name__  # Never arbitrary stderr/argv.
        finally:
            row['finished'] = clock()
            with journal.open('rb') as stream:
                stream.seek(offset)
                events = [json.loads(line) for line in stream.read().splitlines()]
            transport = any(event.get('transportError') for event in events)
            row['transportFailureObserved'] = transport
            self.report['transportLossObserved'] |= transport
            if name in ('ui-dump', 'ui-xml') and not row['success']:
                self.report['uiInspectionFailed'] = True
            self.report['observations'].append(row)
            if not row['success'] and 'firstFailedObservationHostSnapshot' not in self.report:
                self.report['firstFailedObservationHostSnapshot'] = host_snapshot()
            write_json(REPORT, self.report)
        if required:
            require(row['success'], 'required-observation-or-mutation-failed-' + name)
        return result if row['success'] or (result is not None and not check) else None

    def bind_guest(self):
        result = self.case('setup', 'guest-build', 'shell',
                           'getprop ro.build.fingerprint; getprop ro.build.version.sdk; getprop ro.product.cpu.abi', required=True)
        lines = result.stdout.decode('ascii', errors='strict').strip().splitlines()
        require(len(lines) == 3 and lines[1:] == ['35', 'x86_64']
                and re.fullmatch(r'[A-Za-z0-9._+/: -]{1,512}', lines[0]), 'guest-image-identity-mismatch')
        self.report['guestBuild'] = {'fingerprint': lines[0], 'api': 35, 'abi': 'x86_64',
                                     'bindingScope': 'this-diagnostic-image-only',
                                     'historicalProductionGuestImageEquivalenceVerified': False}
        pid = self.case('setup', 'adbd-pid', 'shell', 'pidof', 'adbd')
        binding = {'available': False}
        if pid is not None and re.fullmatch(rb'\d+\s*', pid.stdout):
            number = int(pid.stdout)
            result = self.case('setup', 'adbd-binary', 'shell',
                               f'readlink /proc/{number}/exe; sha256sum /proc/{number}/exe')
            if result is not None:
                lines = result.stdout.decode('ascii', errors='replace').strip().splitlines()
                if len(lines) == 2 and re.fullmatch(r'/(?:apex/com\.android\.adbd(?:@[0-9]+)?|system)/bin/adbd', lines[0]):
                    match = re.fullmatch(r'([a-f0-9]{64})\s+/proc/\d+/exe', lines[1])
                    if match:
                        binding = {'available': True, 'pid': number, 'path': lines[0], 'sha256': match[1]}
        self.report['guestAdbd'] = binding

    def round(self, phase):
        phase_row = {'phase': phase, 'started': clock(), 'pairedReadsCompleted': False}
        self.report['phases'].append(phase_row)
        # XML is fixed public data and never depends on uiautomator succeeding.
        logcat = self.case(phase, 'logcat', 'logcat', '-d')
        xml = self.case(phase, 'public-xml', 'exec-out', 'cat', GUEST_XML)
        if xml is not None:
            require(xml.stdout == PUBLIC_XML, 'public-xml-byte-mismatch')
        phase_row['pairedReadsCompleted'] = logcat is not None and xml is not None
        phase_row['fixturePageMarkerObserved'] = bool(logcat and b'TransportFixture734' in logcat.stdout
                                                      and b'public-page-ready' in logcat.stdout)
        if self.report['transportLossObserved']:
            phase_row['remainingIndependentCasesSkipped'] = 'transport-observed-stop-after-pair'
            phase_row['finished'] = clock()
            return False
        self.case(phase, 'screenshot', 'exec-out', 'screencap', '-p')
        ui = self.case(phase, 'ui-dump', 'shell', 'uiautomator', 'dump', '--compressed', UI_XML, timeout=25)
        if ui is not None:
            self.case(phase, 'ui-xml', 'exec-out', 'cat', UI_XML)
        else:
            phase_row['uiXmlSkippedBecauseDumpFailed'] = True
        mem = self.case(phase, 'guest-memory', 'exec-out', 'cat', '/proc/meminfo')
        if mem is not None:
            phase_row['guestMemoryKiB'] = {match[1]: int(match[2]) for match in
                re.finditer(rb'^(MemTotal|MemAvailable|SwapTotal|SwapFree):\s+(\d+) kB$', mem.stdout, re.M)}
            phase_row['guestMemoryKiB'] = {k.decode(): v for k, v in phase_row['guestMemoryKiB'].items()}
        pressure = self.case(phase, 'guest-memory-pressure', 'exec-out', 'cat', '/proc/pressure/memory')
        if pressure is not None:
            phase_row['guestMemoryPressure'] = [line for line in pressure.stdout.decode(errors='replace').splitlines()
                if re.fullmatch(r'(?:some|full)(?: [a-z0-9]+=[0-9.]+)+', line)]
        phase_row['finished'] = clock()
        write_json(REPORT, self.report)
        return not self.report['transportLossObserved']

    def launch(self, phase, *, reopen=False):
        if reopen:
            self.case(phase, 'fixture-force-stop', 'shell', 'am', 'force-stop', PACKAGE, required=True)
        started = self.case(phase, 'fixture-start', 'shell', 'am', 'start', '-W',
                            '-n', PACKAGE + '/.MainActivity', required=True)
        require(b'Status: ok' in started.stdout, 'fixture-launch-not-confirmed')
        pid = self.case(phase, 'fixture-pid', 'shell', 'pidof', PACKAGE, required=True)
        require(re.fullmatch(rb'\d+\s*', pid.stdout), 'fixture-process-not-unique')
        self.report.setdefault('fixtureProcesses', []).append({'phase': phase, 'pid': int(pid.stdout), **clock()})
        time.sleep(1)

    def run(self):
        self.bind_guest()
        self.case('setup', 'public-path-absent', 'shell', 'test', '-f', GUEST_XML,
                  check=False, expected_codes=(1,), required=True)
        self.case('setup', 'public-fixture-push', 'push', PRIVATE / 'public.xml', GUEST_XML, required=True)
        self.report['hostAndIdentitySetupCompleted'] = True
        if not self.round('boot-before-app'):
            return
        self.case('fixture', 'fixture-install', 'install', PRIVATE / 'fixture.apk', timeout=60, required=True)
        self.launch('fixture-entry')
        if not self.round('fixture-entry'):
            return
        self.case('offline', 'cellular-off', 'shell', 'svc', 'data', 'disable', required=True)
        self.case('offline', 'wifi-off', 'shell', 'cmd', 'wifi', 'set-wifi-enabled', 'disabled', required=True)
        if not self.round('fixture-offline'):
            return
        for phase in ('first-reopen', 'second-reopen'):
            self.launch(phase, reopen=True)
            if not self.round(phase):
                return
        self.report['probeCompleted'] = True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('prelaunch', 'sample', 'run', 'fallback'))
    mode = parser.parse_args().mode
    if mode == 'sample':
        sample_host()
        return
    PROOF.mkdir(mode=0o700, parents=True, exist_ok=True)
    report = load_report()
    if mode == 'fallback':
        if not report.get('collectionCompleted') or report.get('collectionStage') not in ('action-script', 'after-action'):
            collect(report, before_kill=False, stage='after-action')
        # Delete only the same server log created and identified by this job.
        report['privateServerLogRemoved'] = False
        owned = owns_private()
        if owned and (PRIVATE / 'state.json').is_file():
            state = json.loads((PRIVATE / 'state.json').read_text())
            path = Path(state['logPath'])
            try:
                info = path.stat()
                if not path.is_symlink() and (info.st_dev, info.st_ino) == (state['logDevice'], state['logInode']):
                    path.unlink()
                    report['privateServerLogRemoved'] = True
            except OSError:
                pass
        # Only diagnostic-owned disposable host material, never an app folder.
        if owned:
            shutil.rmtree(PRIVATE, ignore_errors=True)
        report['privateDirectoryRemoved'] = not PRIVATE.exists()
        write_json(REPORT, report)
        return
    failed = False
    try:
        if mode == 'prelaunch':
            prelaunch(report)
        else:
            require_context()
            require(report.get('prelaunchCompleted'), 'prelaunch-not-complete')
            Probe(report).run()
    except Exception as error:
        failed = True
        report['failure'] = str(error) if isinstance(error, DiagnosticError) else type(error).__name__
        report.setdefault('failures', []).append({'stage': mode, 'code': report['failure'], **clock()})
    finally:
        if mode == 'run' or failed:
            any_failed = any(not item['success'] for item in report['observations'])
            report['outcome'] = ('transport-observed' if report['transportLossObserved'] else
                                 'diagnostic-incomplete' if not report['probeCompleted'] else
                                 'completed-with-observation-failures' if any_failed else
                                 'not-reproduced-in-completed-synthetic-scope')
            report['plannedScriptExitCode'] = int(failed or (mode == 'run' and
                                                           (not report['probeCompleted'] or any_failed)))
            collect(report, before_kill=True, stage='action-script' if mode == 'run' else 'prelaunch')
        write_json(REPORT, report)
    # Collection completing does not convert a failed/partial observation to pass.
    if failed or (mode == 'run' and (not report['probeCompleted'] or
                                   any(not item['success'] for item in report['observations']))):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
