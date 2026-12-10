#!/usr/bin/env python3
"""Host-only evidence around the unchanged production CA/acceptance commands.

Pure host/projection helpers below are copied from reviewed diagnostic commit
5f122dc. No short-probe module, fixture, guest mutation or diagnostic timeout is
imported. This observer never grants release acceptance.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / '.github/school725'))
from verify_inputs import read_inputs

REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'
PRIVATE = Path('/tmp/school734-production-transport-private')
PROOF = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'production-host734-proof'
REPORT = PROOF / 'PRODUCTION_HOST_CAPTURE734.json'
GUARD_SHA = '34deee3505664ee646e2a1f7ae49b2689b07670c980125109e9c9450a8efaa83'
ACTION = '324029e2f414c084d8b15ba075288885e74aef9c'
SAMPLER_SECONDS = 100 * 60
POLL_SECONDS = 0.25
SAMPLE_SECONDS = 2
CHUNK_BYTES = 1024 * 1024
BACKLOG_BYTES = 4 * CHUNK_BYTES
MAX_LINE_BYTES = 64 * 1024
RING_BYTES = 4 * CHUNK_BYTES
RING_SLOTS = 2
FINAL_TAIL_BYTES = 2 * CHUNK_BYTES
FINAL_OUTPUT_BYTES = 4 * CHUNK_BYTES
COLLECT_SECONDS = 20
COMMANDS = (
    ('ca-setup', ('python3', '.github/school723/install-test-ca724.py')),
    ('acceptance', ('python3', '.github/school725/first-download725.py', 'run')),
)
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


def base_report():
    return {'format': 1, 'hostObservationOnly': True, 'acceptedRelease': False,
            'sourceGatesPassed': False, 'extraGuestCommands': False,
            'originalAcceptanceCommandsAndDeadlinesChanged': False,
            'wrapperPreservesChildStatus': True, 'overallWorkflowStatusIsSeparate': True,
            'captureInfrastructureStepsCanFailWorkflow': True,
            'started': clock(), 'prelaunchCompleted': False, 'collectionCompleted': False,
            'actionCommit': ACTION, 'children': [],
            'limitations': ['Host observation timestamps are not guest or ADB command boundaries.',
                            'Only fixed event classes and numeric progress/journal fields are exported.',
                            'Unknown messages, packet payload and raw private windows are never exported.',
                            'Capture quality cannot replace the original child status or source acceptance.',
                            'Process kill or job cancellation can prevent a before-action-kill collection.']}


def context_binding():
    run, attempt, commit = (os.environ.get(key, '') for key in
                            ('GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_SHA'))
    if (not re.fullmatch(r'[1-9][0-9]*', run) or not re.fullmatch(r'[1-9][0-9]*', attempt)
            or not re.fullmatch(r'[a-f0-9]{40}', commit)
            or os.environ.get('GITHUB_REPOSITORY') != REPOSITORY):
        return None
    return {'scope': 'production-host-capture734', 'run': run, 'attempt': attempt,
            'commit': commit, 'repository': REPOSITORY}


def require_context():
    ref = os.environ.get('GITHUB_REF', '')
    require(context_binding() and os.environ.get('GITHUB_ACTIONS') == 'true'
            and os.environ.get('RUNNER_ENVIRONMENT') == 'github-hosted'
            and os.environ.get('RUNNER_OS') == 'Linux'
            and os.environ.get('GITHUB_EVENT_NAME') in ('push', 'workflow_dispatch')
            and ref.startswith('refs/heads/build/725-android-')
            and os.environ.get('GITHUB_WORKFLOW_REF') ==
                REPOSITORY + '/.github/workflows/school725-android.yml@' + ref,
            'unexpected-production-capture-context')
    require(not any(os.environ.get(key) for key in
                    ('ADB_TRACE', 'ADB_VENDOR_KEYS', 'ADB_SERVER_SOCKET',
                     'ANDROID_ADB_SERVER_PORT', 'ANDROID_ADB_SERVER_ADDRESS')),
            'unexpected-adb-environment-override')


def owns_private():
    try:
        directory = PRIVATE.lstat()
        marker = PRIVATE / 'ownership.json'
        info = marker.lstat()
        return bool(context_binding() and stat.S_ISDIR(directory.st_mode)
                    and directory.st_uid == os.geteuid() and stat.S_IMODE(directory.st_mode) == 0o700
                    and stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid()
                    and info.st_size <= 4096 and json.loads(marker.read_text()) == context_binding())
    except (OSError, ValueError):
        return False


def capture_sources(state):
    area = Path(os.environ['RUNNER_TEMP']) / 'phone724'
    return {'adb-server': Path(state['logPath']),
            'emulator-stdout': PRIVATE / 'emulator.stdout.log',
            'emulator-stderr': PRIVATE / 'emulator.stderr.log',
            'progress': area / 'proof/progress724.jsonl',
            'guard-journal': area / 'diagnostics/adb-inspection724.jsonl'}


def prelaunch(report):
    require_context()
    require(not PRIVATE.exists(), 'private-capture-directory-already-exists')
    PRIVATE.mkdir(mode=0o700)
    write_json(PRIVATE / 'ownership.json', context_binding())
    require(owns_private(), 'private-capture-ownership-unverified')
    config, head = read_inputs()
    require((config['versionCode'], config['versionName']) in ((734, '13.10.542'), (735, '13.10.543'), (737, '13.10.545')), 'unexpected-production-release')
    require(file_info(ROOT / '.github/school723/adb_inspection724.py')['sha256'] == GUARD_SHA,
            'reviewed-guard-hash-changed')
    report.update(harnessCommit=head, applicationTree=config['applicationTree'],
                  versionCode=config['versionCode'], versionName=config['versionName'],
                  guardSha256=GUARD_SHA, ownership=context_binding(),
                  samplerMaximumSeconds=SAMPLER_SECONDS, sampleIntervalSeconds=SAMPLE_SECONDS,
                  tailPollIntervalSeconds=POLL_SECONDS, liveSourceLogMutated=False,
                  ordinaryClientsHaveAdbTrace=False)
    report['sourceFiles'] = {name: file_info(ROOT / name) for name in (
        '.github/workflows/school725-android.yml', '.github/school734/production_host_capture734.py',
        '.github/school723/install-test-ca724.py', '.github/school725/first-download725.py',
        '.github/school723/run-first-download724.py', '.github/school723/adb_inspection724.py')}
    sdk = Path(os.environ['ANDROID_HOME']).resolve()
    adb = (sdk / 'platform-tools/adb').resolve()
    require(Path(shutil.which('adb') or '').resolve() == adb, 'adb-path-mismatch')
    version = host(adb, 'version', timeout=10).decode().strip()
    properties = (sdk / 'emulator/source.properties').read_text()
    revision = re.search(r'^Pkg.Revision\s*=\s*(\S+)\s*$', properties, re.M)
    require(revision, 'emulator-revision-unavailable')
    image = sdk / 'system-images/android-35/google_apis/x86_64'
    image_properties = dict(re.findall(r'^([A-Za-z0-9_.]+)\s*=\s*(.*?)\s*$',
                                       (image / 'source.properties').read_text(), re.M))
    report['hostTools'] = {'adbVersion': version, 'adb': {'path': str(adb), **file_info(adb)},
                          'emulatorRevision': revision[1],
                          'emulatorLauncher': file_info(sdk / 'emulator/emulator'),
                          'emulatorMetadata': file_info(sdk / 'emulator/source.properties'),
                          'systemImageRevision': image_properties.get('Pkg.Revision'),
                          'systemImageApi': image_properties.get('AndroidVersion.ApiLevel'),
                          'systemImageAbi': image_properties.get('SystemImage.Abi'),
                          'systemImageFiles': {name: file_info(image / name) for name in
                              ('source.properties', 'package.xml', 'system.img', 'vendor.img', 'ramdisk.img', 'kernel-ranchu')
                              if (image / name).is_file()},
                          'priorGuestImageBitEquivalenceVerified': False}
    write_json(REPORT, report)
    require(not processes(), 'pre-existing-adb-or-emulator-process')
    for name in ('tcp', 'tcp6'):
        require(not any(row.split()[1].endswith(':13AD') and row.split()[3] == '0A'
                        for row in Path('/proc/net', name).read_text().splitlines()[1:]),
                'pre-existing-adb-server-listener')
    report['serverStart'] = {'started': clock(), 'beforeAvdLaunch': True,
                             'traceCategories': ['transport'], 'traceTimezone': 'UTC'}
    host(adb, 'start-server', env=dict(os.environ, ADB_TRACE='transport', TZ='UTC'))
    report['serverStart']['finished'] = clock()
    status = server_status(adb)
    candidates = [row for row in processes() if row['comm'] == 'adb' and row['exe'] == str(adb)]
    require(len(candidates) == 1, 'server-process-not-unique')
    server = candidates[0]
    trace = next((row.partition(b'=')[2] for row in
                  Path('/proc', str(server['pid']), 'environ').read_bytes().split(b'\0')
                  if row.startswith(b'ADB_TRACE=')), None)
    require(trace == b'transport', 'actual-server-trace-not-transport-only')
    report['server'] = {**server, 'sha256': file_info(adb)['sha256'], 'status': status,
                        'verifiedTraceEnvironment': 'transport'}
    info = Path(status['log_absolute_path']).stat()
    state = {'server': server, 'logPath': status['log_absolute_path'],
             'logDevice': info.st_dev, 'logInode': info.st_ino}
    write_json(PRIVATE / 'state.json', state)
    sampler = subprocess.Popen([sys.executable, '-B', str(Path(__file__).resolve()), 'sample'],
                               stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, start_new_session=True)
    report['sampler'] = {'pid': sampler.pid, 'startTicks': proc_entry(sampler.pid)['startTicks']}
    report['prelaunchCompleted'] = True
    tcp_control_prelaunch_wait(report)
    write_json(REPORT, report)


STAGES = {'fresh-apk-login', 'real-hosted-endpoint-trusted', 'real-manager-key-challenge',
          'downloading-pages', 'opening-normal-trial-home', 'first-download-ui-and-save-ack-complete',
          'offline-cold-open', 'editing-school-through-production-ui', 'offline-edited-cold-reopen',
          'verifying-all-downloaded-document-bytes', 'passed'}
STAGE_PATTERN = re.compile(r'navigation730-(?:warm|cold|reopened)-(?:students|accounts|staff|academic|attendance|books|finance|transport|years|reports|settings|sync|settling-offline)')
GUARD_CATEGORIES = {'emulator-identity', 'logcat-read', 'file-read', 'screenshot-read', 'file-pull',
                    'device-inspection', 'process-inspection', 'file-exists', 'file-owner',
                    'activity-inspection', 'system-inspection', 'ui-inspection', 'workspace-list',
                    'ui-tap', 'ui-swipe', 'ui-text', 'ui-keyevent', 'ui-keycombination',
                    'application-start', 'application-force-stop', 'application-clear',
                    'application-grant', 'application-size', 'application-density', 'shell-command',
                    'package-install', 'logcat-clear', 'adb-command', 'attachment-archive-read', 'archive-post-identity'}
GUARD_EVENTS = {'captured', 'command-failed', 'identity-qualified', 'identity-confirmed',
                'recovered', 'timeout', 'inspection-rejected', 'complete', 'attempt-failed'}


def project_record(kind, raw):
    if kind not in ('progress', 'guard-journal'):
        return project_line(raw)
    try:
        row = json.loads(raw)
    except (ValueError, UnicodeError):
        return None, 'unknown'
    if not isinstance(row, dict):
        return None, 'unknown'
    result = {'rawLineSha256': digest(raw)}
    if kind == 'progress':
        stage = row.get('stage')
        if not isinstance(stage, str) or not (stage in STAGES or STAGE_PATTERN.fullmatch(stage)):
            return None, 'unknown'
        result['stage'] = stage
        numeric = ('elapsedSeconds', 'completedRows', 'totalRows')
    else:
        if (not isinstance(row.get('operationCategory'), str) or not isinstance(row.get('event'), str)
                or row['operationCategory'] not in GUARD_CATEGORIES or row['event'] not in GUARD_EVENTS):
            return None, 'unknown'
        result.update(operationCategory=row['operationCategory'], event=row['event'])
        if row.get('phase') in ('pre', 'read', 'post', 'failed-read-probe', 'recovery'):
            result['phase'] = row['phase']
        for name in ('readOnly', 'transportError', 'sameBoot', 'mutationReplayed', 'argvRecorded'):
            if type(row.get(name)) is bool:
                result[name] = row[name]
        numeric = ('elapsedSeconds', 'attempt', 'attempts', 'exitCode', 'stdoutBytes', 'stderrBytes',
                   'probeCount', 'qualifiedProbeCount', 'qualifiedSpanSeconds')
    for name in numeric:
        value = row.get(name)
        if type(value) in (int, float) and math.isfinite(value) and abs(value) < 2**53:
            result[name] = value
    return result, 'projected'


class Ring:
    """Rotate only observer-owned files; preserve the most recent evidence."""
    def __init__(self, directory, prefix, *, suffix='jsonl', segment_bytes=RING_BYTES, slots=RING_SLOTS):
        self.directory, self.prefix, self.suffix = directory, prefix, suffix
        self.segment_bytes, self.slots = segment_bytes, slots
        self.slot, self.size, self.rotations, self.overwritten_bytes = 0, 0, 0, 0
        self.oversized_records, self.total_written = 0, 0

    def path(self, slot):
        return self.directory / f'{self.prefix}-{slot}.{self.suffix}'

    def append(self, data):
        if len(data) > self.segment_bytes:
            self.oversized_records += 1
            return
        if self.size + len(data) > self.segment_bytes:
            self.slot = (self.slot + 1) % self.slots
            self.rotations += 1
            target = self.path(self.slot)
            if target.exists():
                self.overwritten_bytes += target.stat().st_size
                target.unlink()
            self.size = 0
        with self.path(self.slot).open('ab') as output:
            output.write(data)
        self.size += len(data)
        self.total_written += len(data)

    def json(self, value):
        self.append((json.dumps(value, ensure_ascii=True) + '\n').encode())

    def metadata(self):
        return {'segmentLimitBytes': self.segment_bytes, 'slots': self.slots,
                'currentSlot': self.slot, 'rotations': self.rotations,
                'overwrittenBytes': self.overwritten_bytes, 'totalWrittenBytes': self.total_written,
                'oversizedRecordsOmitted': self.oversized_records,
                'retainedFiles': [self.path(index).name for index in range(self.slots) if self.path(index).is_file()]}





# Optional TCP control observation. No packet body or decoder suffix is exported.
TCP_CONTROL_FILTER = (
    '((ip and src host 127.0.0.1 and dst host 127.0.0.1 '
    'and ((ip[6:2] & 0x3fff) = 0) and tcp port 5555 '
    'and ((tcp[13] & 0x07) != 0)) or '
    '(ip6 and src host ::1 and dst host ::1 and ip6[6] = 6 '
    'and (ip6[40:2] = 5555 or ip6[42:2] = 5555) '
    'and ((ip6[53] & 0x07) != 0)))'
)
TCP_LINE_BYTES = 8192
TCP_PIPE_BYTES = 128 * 1024
TCP_START_SECONDS = 2.5
TCP_STOP_SECONDS = 1.5
TCP_STATE_NAME = 'tcp-control-state.json'
TCP_PACKET = re.compile(
    rb'([0-9]{9,11})\.([0-9]{1,9}) (IP6|IP) '
    rb'(127\.0\.0\.1|::1)\.([0-9]{1,5}) > '
    rb'(127\.0\.0\.1|::1)\.([0-9]{1,5}): Flags \[([FSRPUWE.]{1,8})\](.*)')
TCP_STATS = {
    b'packets captured': 'packetsCaptured',
    b'packets received by filter': 'packetsReceivedByFilter',
    b'packets dropped by kernel': 'packetsDroppedByKernel',
    b'packets dropped by interface': 'packetsDroppedByInterface',
}


def tcp_control_parse_packet(raw):
    """Accept only fixed loopback TCP metadata; discard every decoder suffix."""
    if not isinstance(raw, bytes) or len(raw) > TCP_LINE_BYTES:
        return None, 'oversized'
    if raw == b'\n':
        return None, 'empty-separator'
    match = TCP_PACKET.fullmatch(raw.rstrip(b'\r\n'))
    if not match:
        return None, 'unknown-format'
    family = 6 if match[3] == b'IP6' else 4
    expected = b'::1' if family == 6 else b'127.0.0.1'
    source, destination = int(match[5]), int(match[7])
    flags = match[8]
    if (match[4] != expected or match[6] != expected
            or not 0 < source <= 65535 or not 0 < destination <= 65535
            or 5555 not in (source, destination)
            or len(set(flags)) != len(flags) or not any(flag in flags for flag in b'FSR')):
        return None, 'outside-fixed-scope'
    value = {
        'family': family, 'sourcePort': source, 'destinationPort': destination,
        'sourceEndpoint': 'loopback', 'destinationEndpoint': 'loopback',
        'flags': [name for character, name in (
            (b'F', 'FIN'), (b'S', 'SYN'), (b'R', 'RST'), (b'P', 'PSH'),
            (b'U', 'URG'), (b'W', 'CWR'), (b'E', 'ECE'), (b'.', 'ACK'))
            if character in flags],
        'packetEpochNs': int(match[1]) * 1_000_000_000
                         + int(match[2].ljust(9, b'0')),
        'packetClockScope': 'tcpdump-host-wall-clock-not-command-boundary',
        'rawLineBytes': len(raw), 'rawLineSha256': digest(raw),
        'decoderSuffixBytesWithheld': len(match[9]),
        'processAttribution': 'endpoint-only',
    }
    # Only canonical fields immediately after the fixed header are considered.
    sequence = re.match(rb'^, seq ([0-9]{1,10})(?::([0-9]{1,10}))?(?=,|$)', match[9])
    remaining = match[9]
    if sequence:
        values = [int(item) for item in sequence.groups() if item is not None]
        if all(item <= 0xffffffff for item in values):
            value['sequenceStart'] = values[0]
            if len(values) == 2:
                value['sequenceEnd'] = values[1]
        remaining = remaining[sequence.end():]
    acknowledgement = re.match(rb'^, ack ([0-9]{1,10})(?=,|$)', remaining)
    if acknowledgement and int(acknowledgement[1]) <= 0xffffffff:
        value['acknowledgement'] = int(acknowledgement[1])
    return value, 'projected'


def tcp_control_parse_stderr(raw, runner):
    if len(raw) > TCP_LINE_BYTES:
        return None, 'oversized'
    line = raw.rstrip(b'\r\n')
    for phrase, key in TCP_STATS.items():
        match = re.fullmatch(rb'([0-9]{1,20}) ' + phrase, line)
        if match:
            number = int(match[1])
            if number < 2**63:
                return {key: number}, 'statistics'
    if line == ('dropped privs to ' + runner).encode('ascii'):
        return {'class': 'privilege-drop-notice'}, 'fixed-notice'
    if re.fullmatch(rb'(?:tcpdump: )?listening on lo, link-type EN10MB \(Ethernet\), snapshot length 160 bytes', line):
        return {'class': 'listening-notice'}, 'fixed-notice'
    return None, 'withheld'


def tcp_control_process(pid):
    """Bounded fields only: no command line, environment or unrelated file paths."""
    require(type(pid) is int and 1 < pid < 2**31, 'tcp-invalid-pid')
    directory = Path('/proc') / str(pid)
    raw = (directory / 'stat').read_text()[:4096]
    fields = raw[raw.rfind(')') + 2:].split()
    status = (directory / 'status').read_text()[:16384]
    uids = re.search(r'^Uid:\s+([0-9]+)\s+([0-9]+)\s+([0-9]+)\s+([0-9]+)\s*$', status, re.M)
    require(uids and len(fields) > 19, 'tcp-process-fields-unavailable')
    comm = (directory / 'comm').read_text()[:64].strip()
    value = {'pid': pid, 'startTicks': int(fields[19]), 'parentPid': int(fields[1]),
             'sessionId': int(fields[3]), 'state': fields[0], 'comm': comm,
             'uids': [int(item) for item in uids.groups()]}
    try:
        value['exe'] = os.readlink(directory / 'exe')
        value['exeReadPermissionDenied'] = False
    except PermissionError:
        value['exe'] = None
        value['exeReadPermissionDenied'] = True
    return value


def tcp_control_tool(name):
    selected = shutil.which(name)
    require(selected, 'tcp-tool-unavailable')
    path = Path(selected).resolve(strict=True)
    info = path.stat()
    require(path.parent in (Path('/usr/bin'), Path('/usr/sbin'), Path('/bin'), Path('/sbin'))
            and path.name == name and stat.S_ISREG(info.st_mode)
            and info.st_uid == 0 and not info.st_mode & 0o022
            and info.st_mode & 0o111 and 0 < info.st_size <= 32 * 1024 * 1024,
            'tcp-tool-provenance-unavailable')
    return {'path': str(path), **file_info(path), 'ownerUid': info.st_uid,
            'mode': stat.S_IMODE(info.st_mode)}


def tcp_control_same_lifetime(current, initial):
    return all(current.get(key) == initial.get(key)
               for key in ('pid', 'startTicks', 'sessionId', 'uids', 'comm'))


def tcp_control_owned_status(identity):
    """Return the disposition of this exact lifetime, never a PID-only match."""
    if not isinstance(identity, dict):
        return 'unbound', None
    required = {'pid', 'startTicks', 'sessionId', 'uids', 'comm', 'exe',
                'exeSha256', 'initialExecutableVerified'}
    if (not required <= identity.keys() or identity['initialExecutableVerified'] is not True
            or identity['comm'] != 'tcpdump' or identity['uids'] != [os.geteuid()] * 4
            or type(identity['pid']) is not int or type(identity['startTicks']) is not int
            or type(identity['sessionId']) is not int or identity['sessionId'] <= 1
            or not re.fullmatch(r'[a-f0-9]{64}', str(identity['exeSha256']))
            or identity['exe'] not in ('/usr/bin/tcpdump', '/usr/sbin/tcpdump',
                                      '/bin/tcpdump', '/sbin/tcpdump')):
        return 'unbound', None
    try:
        current = tcp_control_process(identity['pid'])
    except FileNotFoundError:
        return 'original-lifetime-gone', None
    except (OSError, ValueError, IndexError, DiagnosticError):
        return 'unreadable', None
    if current['startTicks'] != identity['startTicks']:
        return 'original-lifetime-gone', current
    if not tcp_control_same_lifetime(current, identity):
        return 'identity-mismatch', current
    if current['state'] == 'Z':
        return 'original-lifetime-gone', current
    if current.get('exe') == identity['exe']:
        return 'owned-current-executable', current
    if current.get('exe') is None and current.get('exeReadPermissionDenied') is True:
        return 'owned-initial-executable-proof', current
    return 'identity-mismatch', current


def tcp_control_read_receipt():
    require(owns_private(), 'tcp-private-directory-not-owned')
    path = PRIVATE / TCP_STATE_NAME
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid()
            and info.st_size <= 128 * 1024, 'tcp-invalid-state-file')
    value = json.loads(path.read_text())
    require(isinstance(value, dict) and value.get('format') == 1
            and value.get('ownership') == context_binding(), 'tcp-state-owner-mismatch')
    return value


def tcp_control_signal(identity, chosen_signal):
    """Pin the current process handle before the last identity check."""
    require(hasattr(os, 'pidfd_open') and hasattr(signal, 'pidfd_send_signal'),
            'tcp-pidfd-unavailable')
    descriptor = os.pidfd_open(identity['pid'], 0)
    try:
        disposition, _ = tcp_control_owned_status(identity)
        require(disposition in ('owned-current-executable', 'owned-initial-executable-proof'),
                'tcp-signal-identity-unverified')
        signal.pidfd_send_signal(descriptor, chosen_signal)
        return disposition
    finally:
        os.close(descriptor)


def tcp_control_launcher_gone(launcher):
    if not isinstance(launcher, dict) or launcher.get('createdByThisPopen') is not True:
        return False
    try:
        current = tcp_control_process(launcher['pid'])
        if current['startTicks'] != launcher['startTicks']:
            return True
        return current['sessionId'] == launcher['sessionId'] and current['state'] == 'Z'
    except FileNotFoundError:
        return True
    except (OSError, ValueError, KeyError, IndexError, DiagnosticError):
        return False


def tcp_control_cleanup(deadline):
    """Filesystem/proc/signals only; no sudo, subprocess, guest call or group kill."""
    result = {'started': clock(), 'signals': [], 'captureTerminationConfirmed': False,
              'rawOutputExported': False, 'launcherTerminationConfirmed': False,
              'cleanupScope': 'persisted-exact-owned-capture'}
    try:
        receipt = tcp_control_read_receipt()
    except FileNotFoundError:
        return {**result, 'state': 'not-started', 'captureTerminationConfirmed': True,
                'launcherTerminationConfirmed': True,
                'finished': clock()}
    except (OSError, ValueError, DiagnosticError):
        return {**result, 'state': 'ownership-unavailable', 'finished': clock()}
    identity = receipt.get('capture')
    if not receipt.get('launchAttempted'):
        return {**result, 'state': 'not-started', 'captureTerminationConfirmed': True,
                'launcherTerminationConfirmed': True,
                'finished': clock()}
    if identity is None:
        return {**result, 'state': 'capture-unbound', 'finished': clock()}
    for chosen_signal, grace in ((signal.SIGINT, .6), (signal.SIGTERM, .25),
                                  (signal.SIGKILL, .25)):
        disposition, _ = tcp_control_owned_status(identity)
        if disposition == 'original-lifetime-gone':
            result.update(state=disposition, captureTerminationConfirmed=True)
            break
        if disposition not in ('owned-current-executable', 'owned-initial-executable-proof'):
            result['state'] = disposition
            break
        if time.monotonic() >= deadline:
            result['state'] = 'cleanup-deadline'
            break
        # Recheck immediately before signaling; no name-only or process-group fallback.
        confirmed, _ = tcp_control_owned_status(identity)
        if confirmed not in ('owned-current-executable', 'owned-initial-executable-proof'):
            result['state'] = confirmed
            continue
        try:
            confirmed = tcp_control_signal(identity, chosen_signal)
            result['signals'].append({'signal': chosen_signal.name, 'observedAt': clock(),
                                      'identityBasis': confirmed})
        except ProcessLookupError:
            result.update(state='original-lifetime-gone', captureTerminationConfirmed=True)
            break
        except (OSError, DiagnosticError):
            result['state'] = 'signal-unavailable'
            break
        until = min(deadline, time.monotonic() + grace)
        while time.monotonic() < until:
            disposition, _ = tcp_control_owned_status(identity)
            if disposition == 'original-lifetime-gone':
                result.update(state=disposition, captureTerminationConfirmed=True)
                break
            if disposition not in ('owned-current-executable', 'owned-initial-executable-proof'):
                result['state'] = disposition
                break
            time.sleep(min(.025, max(0, until - time.monotonic())))
        if result['captureTerminationConfirmed'] or result.get('state') in (
                'identity-mismatch', 'unreadable', 'unbound'):
            break
    disposition, _ = tcp_control_owned_status(identity)
    if disposition == 'original-lifetime-gone':
        result.update(state=disposition, captureTerminationConfirmed=True)
    result.setdefault('state', disposition)
    result['deadlineReached'] = time.monotonic() >= deadline
    result['launcherTerminationConfirmed'] = tcp_control_launcher_gone(receipt.get('launcher'))
    result['finished'] = clock()
    try:
        receipt['cleanup'] = result
        write_json(PRIVATE / TCP_STATE_NAME, receipt)
    except (OSError, ValueError):
        result['cleanupReceiptWriteFailed'] = True
    return result


class TcpControlCapture:
    """Optional pipe-only metadata capture; all failures are observational."""
    def __init__(self, state):
        self.state = state
        self.ring = Ring(PROOF, 'tcp-control-events')
        self.child = None
        self.identity = None
        self.launcher = None
        self.runner = ''
        self.pending = {'stdout': b'', 'stderr': b''}
        self.discarding = {'stdout': False, 'stderr': False}
        self.eof = {'stdout': False, 'stderr': False}
        self.bindings = []
        self.receipt = {'format': 1, 'ownership': context_binding(),
                        'launchAttempted': False, 'capture': None}
        self.info = {
            'available': False, 'startupReason': 'not-started', 'hostObservationOnly': True,
            'interface': 'lo', 'port': 5555, 'filter': TCP_CONTROL_FILTER,
            'filterFlags': ['FIN', 'RST', 'SYN'], 'snapshotLengthBytes': 160,
            'ipv4Coverage': '127.0.0.1-both-endpoints-unfragmented-tcp',
            'ipv6Coverage': '::1-both-endpoints-immediate-tcp-header-only',
            'ipv6ExtensionHeadersCovered': False,
            'rawTextOrPcapExported': False, 'rawPipeSpoolCreated': False,
            'kernelCaptureMayIncludePayload': True,
            'decoderSuffixesAlwaysWithheld': True,
            'processAttributionGuarantee': 'endpoint-only-unless-passive-pinned-socket-observed',
            'packetClockAndHostObservationAreNotCommandBoundaries': True,
            'listeningNoticeObserved': False, 'privilegeDropVerified': False,
            'privilegeDropScope': 'real-effective-saved-filesystem-uids-only',
            'capture': None, 'launcher': None,
            'statistics': {key: None for key in TCP_STATS.values()},
            'statisticsAvailable': False, 'kernelDropReportingSupportProven': False,
            'pipeBytesRead': {'stdout': 0, 'stderr': 0},
            'counts': {'projected': 0, 'empty-separator': 0,
                       'unknown-format': 0, 'outside-fixed-scope': 0,
                       'oversized': 0, 'withheld': 0, 'statistics': 0, 'fixed-notice': 0,
                       'partialLinesOmitted': 0, 'pollErrors': 0, 'ringWriteErrors': 0},
            'familyCounts': {'4': 0, '6': 0}, 'socketBindingObservations': 0,
            'socketBindingUnavailable': 0,
        }

    def checkpoint(self):
        self.receipt.update(capture=self.identity, launcher=self.launcher, metadata=self.metadata())
        write_json(PRIVATE / TCP_STATE_NAME, self.receipt)

    def metadata(self):
        value = dict(self.info)
        value['retention'] = self.ring.metadata()
        value['pipesAtEof'] = dict(self.eof)
        return value

    def _find_capture(self, session_id, deadline):
        candidates = []
        for index, item in enumerate(Path('/proc').iterdir()):
            require(index < 8192 and time.monotonic() < deadline, 'tcp-process-scan-bound')
            if not item.name.isdigit():
                continue
            try:
                # Reject before reading executable/UID fields wherever possible.
                raw = (item / 'stat').read_text()[:4096]
                fields = raw[raw.rfind(')') + 2:].split()
                if int(fields[3]) != session_id:
                    continue
                current = tcp_control_process(int(item.name))
                if current['comm'] == 'tcpdump' and current['uids'] == [os.geteuid()] * 4:
                    candidates.append(current)
            except (OSError, ValueError, IndexError, DiagnosticError):
                continue
        require(len(candidates) <= 1, 'tcp-capture-process-not-unique')
        return candidates[0] if candidates else None

    def _bind_executable(self, candidate, tool, tools, deadline):
        executable = candidate.get('exe')
        basis = 'direct-proc-readlink'
        if executable is None and candidate.get('exeReadPermissionDenied'):
            require(time.monotonic() < deadline, 'tcp-startup-deadline')
            sudo = tools.setdefault('sudo', tcp_control_tool('sudo'))
            readlink = tools.setdefault('readlink', tcp_control_tool('readlink'))
            before = tcp_control_process(candidate['pid'])
            require(tcp_control_same_lifetime(before, candidate), 'tcp-capture-identity-changed')
            remaining = min(.75, deadline - time.monotonic())
            require(remaining > 0, 'tcp-startup-deadline')
            result = subprocess.run(
                [sudo['path'], '-n', '--', readlink['path'], '--',
                 '/proc/' + str(candidate['pid']) + '/exe'],
                stdin=subprocess.DEVNULL, capture_output=True, timeout=remaining,
                env={'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL': 'C', 'TZ': 'UTC'})
            require(result.returncode == 0 and len(result.stdout) <= 4096
                    and len(result.stderr) <= 4096, 'tcp-executable-proof-unavailable')
            executable = result.stdout.rstrip(b'\n').decode('ascii', errors='strict')
            basis = 'bounded-privileged-readlink-of-owned-session-child'
        current = tcp_control_process(candidate['pid'])
        require(tcp_control_same_lifetime(current, candidate)
                and current['uids'] == [os.geteuid()] * 4
                and executable == tool['path']
                and current.get('exe') in (None, executable), 'tcp-executable-proof-mismatch')
        require(time.monotonic() < deadline, 'tcp-startup-deadline')
        return {**candidate, 'exe': executable, 'exeSha256': tool['sha256'],
                'initialExecutableVerified': True, 'executableProof': basis,
                'proofObservedAt': clock(),
                'cleanupPermissionLimit': 'same-lifetime-initial-proof-if-current-exe-permission-denied'}

    def start(self):
        started = time.monotonic()
        deadline = started + TCP_START_SECONDS
        self.info['startupStarted'] = clock()
        try:
            require(owns_private(), 'tcp-private-directory-not-owned')
            import pwd
            uid = os.geteuid()
            self.runner = pwd.getpwuid(uid).pw_name
            require(uid == os.getuid() and uid > 0
                    and re.fullmatch(r'[a-z_][a-z0-9_-]{0,31}', self.runner),
                    'tcp-runner-identity-unavailable')
            tool = tcp_control_tool('tcpdump')
            tools = {'tcpdump': tool}
            status = Path('/proc/self/status').read_text()[:16384]
            match = re.search(r'^CapEff:\s*([a-fA-F0-9]+)\s*$', status, re.M)
            raw_capability = bool(match and int(match[1], 16) & (1 << 13))
            argv = [tool['path'], '-i', 'lo', '-p', '-nn', '-tt', '-S', '-l',
                    '--immediate-mode', '-s', '160', '-Z', self.runner, TCP_CONTROL_FILTER]
            if not raw_capability:
                tools['sudo'] = tcp_control_tool('sudo')
                argv = [tools['sudo']['path'], '-n', '--'] + argv
            self.info.update(tools=tools, runnerUid=uid, runnerName=self.runner,
                             launcherUsesSudo=not raw_capability, argv=argv)
            # Persist intent before spawning; a crash during binding is explicitly unconfirmed.
            self.receipt['launchAttempted'] = True
            self.receipt['launchIntentRecordedAt'] = clock()
            self.checkpoint()
            self.child = subprocess.Popen(
                argv, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                start_new_session=True, bufsize=0,
                env={'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL': 'C', 'TZ': 'UTC'})
            for pipe in (self.child.stdout, self.child.stderr):
                os.set_blocking(pipe.fileno(), False)
            launched = tcp_control_process(self.child.pid)
            require(launched['sessionId'] == self.child.pid, 'tcp-launcher-session-unverified')
            self.launcher = {'pid': self.child.pid, 'startTicks': launched['startTicks'],
                             'sessionId': self.child.pid, 'requestedExecutable': argv[0],
                             'requestedExecutableSha256': (
                                 tools['sudo'] if not raw_capability else tool)['sha256'],
                             'actualUidsAtObservation': launched['uids'],
                             'actualCommAtObservation': launched['comm']
                                 if launched['comm'] in ('sudo', 'tcpdump') else 'other-withheld',
                             'liveExecutableEqualsRequested': launched.get('exe') == argv[0],
                             'liveExecutableReadPermissionDenied': launched.get('exeReadPermissionDenied'),
                             'createdByThisPopen': True}
            self.info['launcher'] = self.launcher
            self.checkpoint()
            while time.monotonic() < deadline:
                self.poll()
                candidate = None if self.identity else self._find_capture(self.child.pid, deadline)
                if candidate:
                    self.identity = self._bind_executable(candidate, tool, tools, deadline)
                    self.info.update(capture=self.identity, privilegeDropVerified=True,
                                     captureBoundAt=clock())
                    self.checkpoint()
                if self.identity and self.info['listeningNoticeObserved']:
                    require(self.child.poll() is None, 'tcp-launcher-exited-before-ready')
                    disposition, _ = tcp_control_owned_status(self.identity)
                    require(disposition in ('owned-current-executable', 'owned-initial-executable-proof'),
                            'tcp-capture-exited-before-ready')
                    require(time.monotonic() < deadline, 'tcp-startup-deadline')
                    self.info.update(available=True, startupReason='capture-bound-and-listening')
                    self.checkpoint()
                    break
                if self.child.poll() is not None:
                    break
                time.sleep(min(.025, max(0, deadline - time.monotonic())))
            require(self.identity is not None and self.info['listeningNoticeObserved']
                    and self.info['available'], 'tcp-capture-startup-unavailable')
        except Exception as error:
            self.info.update(available=False, startupReason=(
                str(error) if isinstance(error, DiagnosticError) else 'tcp-startup-exception'),
                startupErrorType=type(error).__name__)
            # Only our Popen launcher is signaled here; sudo may relay TERM.
            # Its exit alone is never called proof that an unbound child exited.
            if self.child is None:
                self.receipt['launchAttempted'] = False
            if self.child is not None and self.identity is None:
                try:
                    self.child.terminate()
                    self.info['unboundLauncherTermRequested'] = True
                except OSError:
                    self.info['unboundLauncherTermRequested'] = False
            elif self.identity is not None:
                self.info['startupCleanup'] = tcp_control_cleanup(
                    min(deadline, time.monotonic() + .5))
        finally:
            self.info['startupFinished'] = clock()
            try:
                self.checkpoint()
                write_json(PRIVATE / 'tcp-control-startup-finished.json', {
                    'finished': clock(), 'available': self.info['available'],
                    'startupReason': self.info['startupReason']})
            except Exception:
                self.info['startupReceiptWriteFailed'] = True

    def _consume(self, name, chunk):
        self.info['pipeBytesRead'][name] += len(chunk)
        data = self.pending[name] + chunk
        self.pending[name] = b''
        pieces = data.split(b'\n')
        for index, part in enumerate(pieces):
            complete = index < len(pieces) - 1
            if self.discarding[name]:
                if complete:
                    self.discarding[name] = False
                continue
            if len(part) > TCP_LINE_BYTES:
                self.info['counts']['oversized'] += 1
                self.discarding[name] = not complete
                continue
            if not complete:
                self.pending[name] = part
                continue
            raw = part + b'\n'
            if name == 'stderr':
                value, category = tcp_control_parse_stderr(raw, self.runner)
                self.info['counts'][category] += 1
                if category == 'statistics':
                    self.info['statistics'].update(value)
                if value and value.get('class') == 'listening-notice':
                    self.info['listeningNoticeObserved'] = True
                continue
            value, category = tcp_control_parse_packet(raw)
            self.info['counts'][category] += 1
            if value is not None:
                self.info['familyCounts'][str(value['family'])] += 1
                value['hostObservedAt'] = clock()
                self._attach_binding(value)
                try:
                    self.ring.json(value)
                except OSError:
                    self.info['counts']['ringWriteErrors'] += 1

    def poll(self):
        if self.child is None:
            return
        for name in ('stdout', 'stderr'):
            pipe = getattr(self.child, name)
            if self.eof[name] or pipe is None or pipe.closed:
                continue
            try:
                remaining = TCP_PIPE_BYTES
                while remaining > 0:
                    try:
                        chunk = os.read(pipe.fileno(), min(65536, remaining))
                    except BlockingIOError:
                        break
                    if not chunk:
                        self.eof[name] = True
                        if self.pending[name] or self.discarding[name]:
                            self.info['counts']['partialLinesOmitted'] += 1
                        self.pending[name] = b''
                        self.discarding[name] = False
                        break
                    remaining -= len(chunk)
                    self._consume(name, chunk)
            except (OSError, ValueError):
                self.info['counts']['pollErrors'] += 1
                self.info['available'] = False
        code = self.child.poll()
        if code is not None:
            self.info['launcherReturnCode'] = code
            if 'stopStarted' not in self.info:
                self.info['available'] = False
                self.info['captureExitedDuringObservation'] = True

    def observe_sockets(self):
        """Passive tuple/inode binding; never assign a process from port number alone."""
        self.bindings = []
        try:
            pins = []
            server = self.state.get('server')
            if server:
                current = proc_entry(server['pid'])
                if all(current.get(key) == server.get(key) for key in ('pid', 'startTicks', 'exe')):
                    pins.append(('original-adb-server', current))
            sdk = os.environ.get('ANDROID_HOME')
            if sdk:
                directory = Path(sdk).resolve() / 'emulator/qemu/linux-x86_64'
                expected = {str(directory / name) for name in (
                    'qemu-system-x86_64', 'qemu-system-x86_64-headless')}
                for current in processes():
                    if current.get('exe') in expected:
                        old = getattr(self, '_emulator_pin', None)
                        if old is None:
                            self._emulator_pin = current
                            old = current
                        if all(current.get(key) == old.get(key) for key in ('pid', 'startTicks', 'exe')):
                            pins.append(('pinned-emulator-process', current))
            rows = []
            for family, name, loopback in (
                    (4, 'tcp', '0100007F'),
                    (6, 'tcp6', '00000000000000000000000001000000')):
                with Path('/proc/net', name).open() as source:
                    text = source.read(1024 * 1024 + 1)
                if len(text) > 1024 * 1024:
                    self.info['socketBindingUnavailable'] += 1
                    continue
                for line in text.splitlines()[1:]:
                    fields = line.split()
                    if len(fields) < 10:
                        continue
                    local, remote = fields[1].split(':'), fields[2].split(':')
                    if (local[0] != loopback or remote[0] != loopback
                            or not re.fullmatch(r'[0-9A-F]{4}', local[1])
                            or not re.fullmatch(r'[0-9A-F]{4}', remote[1])
                            or not fields[9].isdigit()):
                        continue
                    ports = int(local[1], 16), int(remote[1], 16)
                    if 5555 in ports and all(0 < port <= 65535 for port in ports):
                        rows.append((family, ports, int(fields[9])))
            for label, pinned in pins:
                inodes = set()
                fds = list(Path('/proc', str(pinned['pid']), 'fd').iterdir())
                if len(fds) > 4096:
                    self.info['socketBindingUnavailable'] += 1
                    continue
                for descriptor in fds:
                    try:
                        link = os.readlink(descriptor)
                    except OSError:
                        continue
                    match = re.fullmatch(r'socket:\[([0-9]{1,20})\]', link)
                    if match:
                        inodes.add(int(match[1]))
                current = proc_entry(pinned['pid'])
                if not all(current.get(key) == pinned.get(key) for key in ('pid', 'startTicks', 'exe')):
                    continue
                for family, ports, inode in rows:
                    if inode in inodes:
                        self.bindings.append({
                            'family': family, 'localPort': ports[0], 'remotePort': ports[1],
                            'inode': inode, 'pid': pinned['pid'], 'startTicks': pinned['startTicks'],
                            'processLabel': label, 'socketObservedAt': clock()})
            self.info['socketBindingObservations'] += len(self.bindings)
        except (OSError, ValueError, IndexError, DiagnosticError):
            self.info['socketBindingUnavailable'] += 1

    def _attach_binding(self, value):
        now = time.monotonic_ns()
        matches = []
        for binding in self.bindings:
            age = now - binding['socketObservedAt']['monotonicNs']
            if (binding['family'] == value['family'] and 0 <= age <= 3_000_000_000
                    and (binding['localPort'], binding['remotePort']) in (
                        (value['sourcePort'], value['destinationPort']),
                        (value['destinationPort'], value['sourcePort']))):
                matches.append({**binding, 'ageNsAtHostObservation': age,
                                'scope': 'prior-passive-tuple-owner-not-packet-cause'})
        if matches:
            value['passiveSocketBindings'] = matches
            value['processAttribution'] = 'prior-passive-pinned-socket-observation'

    def stop(self, deadline):
        self.info['stopStarted'] = clock()
        try:
            self.checkpoint()
        except Exception:
            self.info['stopInitialCheckpointFailed'] = True
        try:
            self.info['cleanup'] = tcp_control_cleanup(deadline)
            self.poll()
            if self.child is not None:
                while self.child.poll() is None and time.monotonic() < deadline:
                    self.poll()
                    time.sleep(min(.01, max(0, deadline - time.monotonic())))
                self.poll()
                if self.child.poll() is not None:
                    self.info['launcherReturnCode'] = self.child.returncode
                for name in ('stdout', 'stderr'):
                    pipe = getattr(self.child, name)
                    if pipe is not None:
                        if not self.eof[name]:
                            self.info['pipesClosedBeforeEof'] = True
                            self.info['unreadPipeBytesAfterCloseUnknown'] = True
                            if self.pending[name] or self.discarding[name]:
                                self.info['counts']['partialLinesOmitted'] += 1
                                self.pending[name] = b''
                                self.discarding[name] = False
                        pipe.close()
                self.info['cleanup']['launcherTerminationConfirmed'] = (
                    tcp_control_launcher_gone(self.launcher))
                self.info['launcherTerminationConfirmed'] = self.info['cleanup']['launcherTerminationConfirmed']
            self.info['statisticsAvailable'] = all(
                self.info['statistics'][key] is not None
                for key in ('packetsCaptured', 'packetsReceivedByFilter', 'packetsDroppedByKernel'))
        except Exception as error:
            self.info['stopErrorType'] = type(error).__name__
        finally:
            self.info['stopFinished'] = clock()
            try:
                self.checkpoint()
            except Exception:
                self.info['stopReceiptWriteFailed'] = True


def tcp_control_prelaunch_wait(report):
    """Receipt only; unavailable observation never blocks original dispatch."""
    deadline = time.monotonic() + 4
    report['tcpControlPreAvdReceipt'] = {'available': False,
        'waitMaximumSeconds': 4, 'captureAcknowledgedBeforeAvdLaunch': False}
    try:
        while time.monotonic() < deadline:
            path = PRIVATE / 'tcp-control-startup-finished.json'
            if path.is_file() and path.stat().st_size <= 4096:
                value = json.loads(path.read_text())
                require(isinstance(value, dict) and type(value.get('available')) is bool,
                        'tcp-invalid-startup-receipt')
                report['tcpControlPreAvdReceipt'].update(
                    available=value['available'],
                    captureAcknowledgedBeforeAvdLaunch=value['available'],
                    observedAt=clock())
                return
            time.sleep(min(.05, max(0, deadline - time.monotonic())))
        report['tcpControlPreAvdReceipt']['receiptWaitExpired'] = True
    except Exception as error:
        report['tcpControlPreAvdReceipt']['errorType'] = type(error).__name__


def tcp_control_optional_call(capture, method, *args):
    if capture is None:
        return
    try:
        getattr(capture, method)(*args)
    except Exception as error:
        capture.info['available'] = False
        capture.info['optionalCallFailureType'] = type(error).__name__


def tcp_control_snapshot(capture):
    if capture is None:
        return {'available': False, 'startupReason': 'sampler-state-missing-server-binding'}
    try:
        return capture.metadata()
    except Exception as error:
        return {'available': False, 'startupReason': 'tcp-metadata-unavailable',
                'errorType': type(error).__name__}


def tcp_control_private_removable():
    """Never delete the last ownership receipt of a possibly live capture."""
    if not (PRIVATE / TCP_STATE_NAME).exists():
        return True
    try:
        receipt = tcp_control_read_receipt()
        if not receipt.get('launchAttempted'):
            return True
        if receipt.get('capture'):
            disposition, _ = tcp_control_owned_status(receipt['capture'])
            return (disposition == 'original-lifetime-gone'
                    and tcp_control_launcher_gone(receipt.get('launcher')))
    except (OSError, ValueError, DiagnosticError):
        pass
    return False


class Tail:
    def __init__(self, kind, path, events, raw_ring=None):
        self.kind, self.path, self.events, self.raw_ring = kind, path, events, raw_ring
        self.identity, self.offset, self.pending, self.dropping = None, 0, b'', False
        self.hash = hashlib.sha256()
        self.stats = {'source': kind, 'readBytes': 0, 'skippedBacklogBytes': 0,
                      'sourceRotationsOrTruncations': 0, 'partialLinesOmitted': 0,
                      'oversizedLinesOmitted': 0, 'readFailures': 0,
                      'projectionWriteFailures': 0, 'privateWindowWriteFailures': 0,
                      'projected': 0, 'packet': 0, 'unknown': 0, 'available': False}

    def discard_partial(self):
        self.stats['partialLinesOmitted'] += int(bool(self.pending) or self.dropping)
        self.pending, self.dropping = b'', False

    def poll(self):
        try:
            info = self.path.lstat()
            require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid(), 'unsafe-tail-source')
            identity = (info.st_dev, info.st_ino)
            if identity != self.identity or info.st_size < self.offset:
                self.stats['sourceRotationsOrTruncations'] += int(self.identity is not None)
                self.discard_partial()
                self.identity, self.offset = identity, 0
            if info.st_size - self.offset > BACKLOG_BYTES:
                skipped = info.st_size - self.offset - BACKLOG_BYTES
                self.stats['skippedBacklogBytes'] += skipped
                self.offset += skipped
                self.discard_partial()
                self.dropping = True  # First retained bytes can start inside a line.
            with self.path.open('rb') as stream:
                stream.seek(self.offset)
                data = stream.read(CHUNK_BYTES)
            self.offset += len(data)
            self.stats.update(available=True, currentlyMissing=False, lastObserved=clock(), lastOffset=self.offset,
                              sourceBytesAtObservation=info.st_size)
            self.stats['readBytes'] += len(data)
            self.hash.update(data)
            if self.raw_ring is not None and data:
                try:
                    self.raw_ring.append(data)
                except OSError:
                    self.stats['privateWindowWriteFailures'] += 1
            lines = (self.pending + data).split(b'\n')
            self.pending = lines.pop()
            for line in lines:
                if self.dropping:
                    self.stats['partialLinesOmitted'] += 1
                    self.dropping = False
                    continue
                if len(line) > MAX_LINE_BYTES:
                    self.stats['oversizedLinesOmitted'] += 1
                    continue
                value, category = project_record(self.kind, line)
                self.stats[category] += 1
                if value is not None:
                    try:
                        self.events.json({'source': self.kind, 'hostObservedAt': clock(),
                                          'timestampScope': 'host-observation-not-command-boundary', **value})
                    except OSError:
                        self.stats['projectionWriteFailures'] += 1
            if len(self.pending) > MAX_LINE_BYTES:
                self.stats['oversizedLinesOmitted'] += int(not self.dropping)
                self.pending = b''
                self.dropping = True
        except FileNotFoundError:
            self.stats['currentlyMissing'] = True
        except (OSError, DiagnosticError):
            self.stats['readFailures'] += 1

    def metadata(self):
        return {**self.stats, 'capturedChunksSha256': self.hash.hexdigest(),
                'hashIsWholeSourceClaimed': False, 'pendingLineBytes': len(self.pending),
                'privateWindow': self.raw_ring.metadata() if self.raw_ring else None}


def sample_host():
    require(owns_private(), 'sampler-private-directory-not-owned')
    state = json.loads((PRIVATE / 'state.json').read_text())
    events, samples = Ring(PROOF, 'continuous-events'), Ring(PROOF, 'host-samples')
    tails = [Tail(kind, path, events,
                  None if kind in ('progress', 'guard-journal') else Ring(PRIVATE, kind, suffix='raw'))
             for kind, path in capture_sources(state).items()]
    started = time.monotonic()
    deadline, next_sample = started + SAMPLER_SECONDS, started
    sample_errors = 0
    tcp = TcpControlCapture(state) if state.get('server') else None
    tcp_control_optional_call(tcp, 'start')
    # Reserve normal TCP cleanup inside the existing 100-minute sampler cap.
    active_deadline = deadline - TCP_STOP_SECONDS if tcp is not None else deadline
    try:
        while not (PRIVATE / 'stop').exists() and time.monotonic() < active_deadline:
            for tail in tails:
                tail.poll()
            tcp_control_optional_call(tcp, 'poll')
            now = time.monotonic()
            if now >= next_sample:
                tcp_control_optional_call(tcp, 'observe_sockets')
                tcp_control_optional_call(tcp, 'checkpoint')
                try:
                    samples.json(host_snapshot())
                    write_json(PRIVATE / 'sampler-state.json', {
                        'startedMonotonicNs': int(started * 1_000_000_000), 'lastObserved': clock(),
                        'elapsedSeconds': now - started, 'maximumSeconds': SAMPLER_SECONDS,
                        'sampleOrCheckpointErrors': sample_errors,
                        'sources': [tail.metadata() for tail in tails],
                        'eventRetention': events.metadata(), 'sampleRetention': samples.metadata(),
                        'tcpControl': tcp_control_snapshot(tcp)})
                except (OSError, ValueError):
                    sample_errors += 1
                next_sample = now + SAMPLE_SECONDS
            time.sleep(POLL_SECONDS)
    finally:
        tcp_control_optional_call(tcp, 'stop', min(deadline, time.monotonic() + TCP_STOP_SECONDS))
    # Final drain is followed by a separate collector tail; a failure between
    # the last periodic sample and stop must still be retained.
    for tail in tails:
        tail.poll()
    write_json(PRIVATE / 'sampler-state.json', {
        'startedMonotonicNs': int(started * 1_000_000_000), 'lastObserved': clock(),
        'elapsedSeconds': time.monotonic() - started, 'maximumSeconds': SAMPLER_SECONDS,
        'sampleOrCheckpointErrors': sample_errors,
        'sources': [tail.metadata() for tail in tails],
        'eventRetention': events.metadata(), 'sampleRetention': samples.metadata(),
                    'tcpControl': tcp_control_snapshot(tcp)})
    write_json(PRIVATE / 'sampler-finished.json', {'finished': clock(),
               'maximumDurationReached': time.monotonic() >= active_deadline})


def final_tail(kind, path, deadline):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid(), 'unsafe-final-tail-source')
    offset = max(0, info.st_size - FINAL_TAIL_BYTES)
    with path.open('rb') as stream:
        stream.seek(offset)
        raw = stream.read(FINAL_TAIL_BYTES)
    lines = list(enumerate(raw.splitlines(), 1))
    omitted_partial = int(offset > 0 and bool(lines))
    if omitted_partial:
        lines = lines[1:]
    trailing_partial = int(bool(lines) and not raw.endswith(b'\n'))
    if trailing_partial:
        lines = lines[:-1]
    counts = {'projected': 0, 'packet': 0, 'unknown': 0, 'oversized': 0}
    stopped_early, output_capped, output_bytes, processed = False, False, 0, 0
    destination = PROOF / (kind + '-final-events.jsonl')
    with destination.open('w', encoding='utf-8') as output:
        # Retain the terminal evidence first when either bound is reached.
        for line_number, line in reversed(lines):
            if time.monotonic() >= deadline:
                stopped_early = True
                break
            if len(line) > MAX_LINE_BYTES:
                counts['oversized'] += 1
                processed += 1
                continue
            value, category = project_record(kind, line)
            if value is not None:
                encoded = json.dumps({'source': kind, 'lineInCapturedSegment': line_number,
                    'sourceOrder': 'newest-first', 'hostObservedAt': clock(),
                    'timestampScope': 'host-observation-not-command-boundary', **value}) + '\n'
                size = len(encoded.encode('utf-8'))
                if output_bytes + size > FINAL_OUTPUT_BYTES:
                    output_capped = True
                    break
                output.write(encoded)
                output_bytes += size
            counts[category] += 1
            processed += 1
    return {'available': True, 'sourceBytesAtCapture': info.st_size, 'capturedBytes': len(raw),
            'sourceOffset': offset, 'capturedSegmentSha256': digest(raw), 'rawExported': False,
            'earlierBytesOmitted': offset, 'leadingPartialLinesOmitted': omitted_partial,
            'trailingPartialLinesOmitted': trailing_partial,
            'collectionDeadlineReached': stopped_early, 'counts': counts,
            'sourceOrder': 'newest-first', 'projectionOutputLimitBytes': FINAL_OUTPUT_BYTES,
            'projectionOutputLimitReached': output_capped,
            'unprocessedEarlierLines': len(lines) - processed,
            'projection': file_info(destination)}


def collect(report, *, stage):
    """No subprocess or guest call; original child status remains authoritative."""
    deadline = time.monotonic() + COLLECT_SECONDS
    report.update(collectionStarted=clock(), collectionStage=stage,
                  collectionBeforeActionEmulatorKill=stage == 'action-script')
    require(owns_private(), 'collector-private-directory-not-owned')
    (PRIVATE / 'stop').touch()
    stop_deadline = min(deadline, time.monotonic() + 3)
    while not (PRIVATE / 'sampler-finished.json').exists() and time.monotonic() < stop_deadline:
        time.sleep(.1)
    report['samplerFinishedNormally'] = (PRIVATE / 'sampler-finished.json').exists()
    report['samplerForcedTermination'] = False
    if not report['samplerFinishedNormally'] and report.get('sampler'):
        try:
            running = proc_entry(report['sampler']['pid'])
            if running['startTicks'] == report['sampler']['startTicks']:
                os.kill(running['pid'], signal.SIGTERM)
                report['samplerForcedTermination'] = True
        except (OSError, ValueError, IndexError):
            pass
    try:
        report['tcpControlCleanup'] = tcp_control_cleanup(
            min(deadline, time.monotonic() + TCP_STOP_SECONDS))
        if (PRIVATE / TCP_STATE_NAME).is_file():
            report['tcpControlFinal'] = tcp_control_read_receipt().get('metadata', {})
    except Exception as error:
        report['tcpControlCleanup'] = {'captureTerminationConfirmed': False,
                                      'errorType': type(error).__name__}
    report['finalHostSnapshot'] = host_snapshot()
    if (PRIVATE / 'sampler-state.json').is_file():
        report['continuousCapture'] = json.loads((PRIVATE / 'sampler-state.json').read_text())
    if (PRIVATE / 'sampler-finished.json').is_file():
        report['samplerCompletion'] = json.loads((PRIVATE / 'sampler-finished.json').read_text())
    final = {}
    if (PRIVATE / 'state.json').is_file():
        state = json.loads((PRIVATE / 'state.json').read_text())
        try:
            report['serverStillOriginalAtCollection'] = bool(server_identity(state))
        except (OSError, ValueError, IndexError, DiagnosticError):
            report['serverStillOriginalAtCollection'] = False
        for kind, path in capture_sources(state).items():
            if time.monotonic() >= deadline:
                final[kind] = {'available': False, 'reason': 'collection-deadline'}
                continue
            try:
                final[kind] = final_tail(kind, path, deadline)
            except (OSError, DiagnosticError) as error:
                final[kind] = {'available': False, 'errorType': type(error).__name__}
    report['finalTailCapture'] = final
    report['privateWindowReceipts'] = {path.name: file_info(path) for path in sorted(PRIVATE.glob('*.raw'))
                                       if time.monotonic() < deadline and path.is_file() and not path.is_symlink()}
    report['collectionDeadlineReached'] = time.monotonic() >= deadline
    report['collectionCompleted'] = True
    report['collectionFinished'] = clock()


def safe_collect(report, *, stage):
    try:
        collect(report, stage=stage)
    except Exception as error:
        report.update(collectionCompleted=False, collectionFailureType=type(error).__name__,
                      collectionStage=stage, collectionBeforeActionEmulatorKill=stage == 'action-script')
    try:
        write_json(REPORT, report)
    except Exception:
        # The workflow's artifact step will expose missing evidence. Never
        # replace an original child status with a secondary collector error.
        pass


def shell_status(returncode):
    return returncode if returncode >= 0 else 128 - returncode


def run_original_commands(report):
    status = 125
    try:
        for label, command in COMMANDS:
            row = {'child': label, 'started': clock(), 'outputRedirectedByObserver': False}
            report['children'].append(row)
            try:
                write_json(REPORT, report)
            except Exception:
                row['startReceiptWriteFailed'] = True
            try:
                # Exact original argv, inherited stdout/stderr/environment, and
                # no new timeout: all acceptance deadlines remain in their owner.
                result = subprocess.run(list(command))
                row['rawReturnCode'] = result.returncode
                status = shell_status(result.returncode)
            except OSError as error:
                row['startFailureType'] = type(error).__name__
                status = 127 if isinstance(error, FileNotFoundError) else 126
            row.update(finished=clock(), shellVisibleExitCode=status)
            report['wrapperExitCode'] = status
            try:
                write_json(REPORT, report)
            except Exception:
                row['finishReceiptWriteFailed'] = True
            if status != 0:
                break
    finally:
        report['wrapperExitCode'] = status
        safe_collect(report, stage='action-script')
    return status


def fallback(report):
    if not report.get('collectionCompleted') or report.get('collectionStage') not in ('action-script', 'after-action'):
        safe_collect(report, stage='after-action')
    owned = owns_private()
    # The live ADB log belongs to the server; never truncate, rotate or unlink
    # it. Only our private copies are removed. The disposable runner owns it.
    report['liveServerLogModifiedByObserver'] = False
    report['liveServerLogLeftToDisposableRunnerTeardown'] = True
    tcp_removable = tcp_control_private_removable() if owned else False
    report['tcpControlPrivateRemovalSafe'] = tcp_removable
    if owned and tcp_removable:
        shutil.rmtree(PRIVATE, ignore_errors=True)
    report['privateDirectoryRemoved'] = not PRIVATE.exists()
    write_json(REPORT, report)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('prelaunch', 'sample', 'run', 'fallback'))
    mode = parser.parse_args().mode
    if mode == 'sample':
        sample_host()
        return
    if mode == 'run':
        # Even malformed/missing capture state or unwritable output must not
        # prevent or replace the original CA -> acceptance commands.
        report = base_report()
        try:
            PROOF.mkdir(mode=0o700, parents=True, exist_ok=True)
            if REPORT.is_file():
                loaded = json.loads(REPORT.read_text())
                require(isinstance(loaded, dict) and loaded.get('format') == 1
                        and loaded.get('hostObservationOnly') is True, 'invalid-capture-report')
                report = loaded
        except Exception as error:
            report = base_report()
            report['runCaptureBootstrapFailureType'] = type(error).__name__
        report['children'] = []
        raise SystemExit(run_original_commands(report))
    PROOF.mkdir(mode=0o700, parents=True, exist_ok=True)
    report = json.loads(REPORT.read_text()) if REPORT.is_file() else base_report()
    if mode == 'fallback':
        fallback(report)
        return
    try:
        prelaunch(report)
    except Exception as error:
        report['prelaunchFailureType'] = type(error).__name__
        report['prelaunchFailureCode'] = str(error) if isinstance(error, DiagnosticError) else None
        safe_collect(report, stage='prelaunch')
        raise SystemExit(1) from None


if __name__ == '__main__':
    main()
