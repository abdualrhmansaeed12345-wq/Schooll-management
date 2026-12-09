#!/usr/bin/env python3
"""Run committed production-linked regressions; any failed case fails the job."""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).parent))
from verify_inputs import ROOT, read_inputs


def snapshot_files730(directory):
    """Inventory both synthetic workspaces and every WAL, including empty ones."""
    directory = Path(directory)
    databases = sorted(directory.glob('*.db3'))
    if len(databases) != 2 or any(path.is_symlink() or path.stat().st_size == 0 for path in databases):
        raise ValueError('ApprovedSnapshot489 must produce both nonempty synthetic workspaces before the read-only diagnostic.')
    files = databases + sorted(directory.glob('*.db3-wal'))
    database_names = {path.name for path in databases}
    result = {}
    for path in files:
        if path.is_symlink():
            raise ValueError('The synthetic diagnostic fixture contains a linked database.')
        if path.name.endswith('-wal') and path.name[:-4] not in database_names:
            raise ValueError('The synthetic diagnostic fixture contains a foreign WAL: ' + path.name)
        with path.open('rb') as stream:
            result[path.name] = {'bytes': path.stat().st_size,
                                 'sha256': hashlib.file_digest(stream, 'sha256').hexdigest()}
    return result


def verify_read_only730(log, before, directory):
    report = json.loads(Path(log).read_text(encoding='utf-8-sig'))
    rows = report.get('results')
    if (report.get('readOnly') is not True or not isinstance(rows, list) or len(rows) != 2
            or {row.get('fileIndex') for row in rows} != {0, 1}
            or any(row.get('ok') is not True or row.get('usersPresent') is not True
                   or not isinstance(row.get('portableBytes'), int) or isinstance(row['portableBytes'], bool)
                   or row['portableBytes'] <= 0 for row in rows)):
        raise ValueError('The read-only diagnostic did not validate both synthetic schools.')
    after = snapshot_files730(directory)
    inventories = {'before': before, 'after': after}
    empty = {'bytes': 0, 'sha256': hashlib.sha256(b'').hexdigest()}
    empty_wal_transitions = []
    for name in sorted(before.keys() | after.keys()):
        original, current = before.get(name), after.get(name)
        if original == current:
            continue
        # SQLite can create an empty WAL when a read-only connection opens a
        # checkpointed WAL-mode database. Permit only absence <-> exact zero
        # bytes beside an unchanged known database. Every nonempty WAL remains
        # byte-for-byte protected; WAL truncation or replacement is a failure.
        if (name.endswith('.db3-wal') and name[:-4] in before and name[:-4] in after
                and before[name[:-4]] == after[name[:-4]]
                and ((original is None and current == empty) or (current is None and original == empty))):
            empty_wal_transitions.append({'file': name, 'beforeExists': original is not None,
                                          'afterExists': current is not None})
            continue
        raise ValueError('The read-only diagnostic changed a synthetic database or its committed WAL. '
                         + json.dumps(inventories, sort_keys=True))
    return {'executedAgainstSyntheticWorkspaces': True, 'schoolsVerified': len(rows),
            'databaseAndWalBytesUnchanged': True, 'databaseAndWalInventories': inventories,
            'emptyWalBookkeepingTransitions': empty_wal_transitions}


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    config, source = read_inputs()
    app = ROOT / config['applicationPath']
    output = Path(os.environ['RUNNER_TEMP']) / 'school725-native-proof'
    output.mkdir(exist_ok=True)
    approved_fixture = Path(tempfile.mkdtemp(prefix='approved-snapshot730-', dir=os.environ['RUNNER_TEMP']))
    diagnostic_directory = approved_fixture / 'original'
    commands = [
        ('android-drawer-scope-regression731', [sys.executable, str(ROOT / '.github/school725/test_navigation730.py')]),
        ('original-owner-metadata-guards731', [sys.executable, str(ROOT / '.github/school731/test_owner731.py')]),
        ('original-owner-metadata-guards732', [sys.executable, str(ROOT / '.github/school732/test_owner732.py')]),
        ('windows-delivery-adapters', [sys.executable, '-m', 'unittest', 'discover', '-s', str(ROOT / '.github/windows725'), '-p', 'test_*.py']),
        ('release-identity-adapters', [sys.executable, str(Path(__file__).with_name('test_release730_adapters.py'))]),
        ('restore-sync-gate-contracts', [sys.executable, str(Path(__file__).with_name('test_sync_restore_gates730.py'))]),
        ('portable-hosted-restore-report-guards731', [sys.executable, str(ROOT / '.github/school731/test_restore_gate.py')]),
        ('class-fees', ['node', '--test', 'Tests/School726/class-fees.test.cjs','Tests/SyncMutations470/fee-mutations.test.cjs']),
        ('uniform-transport-audit734', ['node', '--test', '--test-concurrency=2', *[str(path.relative_to(app)) for directory in ('Uniform734', 'Update734', 'Release734') for path in sorted((app / 'Tests' / directory).glob('*.test.cjs'))]]),
        ('release734-build-contracts', [sys.executable, str(Path(__file__).with_name('test_release734_adapters.py'))]),
        ('logout-presentation735', ['node', '--test', 'Tests/Logout735/mounted-login.test.cjs']),
        ('release735-build-contracts', [sys.executable, str(Path(__file__).parents[1] / 'school735/test_release735_adapters.py')]),
        ('generated-rules', ['node', 'Tools/LocalValidation512/generate.cjs', '--check']),
        ('startup-js', ['node', 'Tests/StartupIntegrity723/startup-integrity723.test.cjs']),
        ('lazy-media-js', ['node', '--test', 'Tests/LazyMedia723/lazy-media723.test.cjs', 'Tests/LazyMedia723/text-proof724.test.cjs']),
        ('lazy-records-js', ['node', '--test', *[str(path.relative_to(app)) for path in sorted((app / 'Tests/LazyRecords725').glob('*.test.cjs'))]]),
        ('desktop-transport-js', ['node', '--test', 'Tests/WorkspaceTransport725/bridge.test.cjs']),
        ('first-download-js', ['node', '--test', 'Tests/FirstDownload724/native-stage.test.cjs', 'Tests/FirstDownload724/native-diagnostic.test.cjs']),
        ('vpn-route-and-rollback-js', ['node', '--test', 'Tests/SchoolSetup/setup-vpn450.test.cjs']),
        ('workspace-preservation-js', ['node', '--test', 'Tests/SixYearSchool/large-workspace.test.cjs', 'Tests/Hosted494/isolated-login-baseline494.test.cjs']),
        ('stability730-js', ['node', '--test', '--test-concurrency=2', *[str(path.relative_to(app)) for directory in ('Navigation729', 'Navigation730', 'Performance730', 'RestorePerformance730', 'Reports730', 'LocalFirst730', 'Stability730', 'Startup731') for path in sorted((app / 'Tests' / directory).glob('*.test.cjs'))]]),
    ]
    for name, project in [
        ('portable-restore-streams731', 'Tests/RestoreConnection731/RestoreConnection731.csproj'),
        ('remote-vpn-native731', 'Tests/RemoteVpn731/RemoteVpn731.csproj'),
        ('streamed-hosted-records', 'Tests/School726/Recovery/Recovery726.csproj'),
        ('large-record-workspace-sqlite', 'Tests/RecordWorkspace725/RecordWorkspace725.csproj'),
        ('canonical-record-stream', 'Tests/CanonicalRecords725/CanonicalRecords725.csproj'),
        ('bounded-desktop-transport', 'Tests/WorkspaceTransport725/WorkspaceTransport725.csproj'),
        ('lazy-workspace-sqlite', 'Tests/LazyWorkspace723/LazyWorkspace723.csproj'),
        ('staged-download-sqlite', 'Tests/BootstrapStage724/BootstrapStage724.csproj'),
        ('lazy-text-parity', 'Tests/LazyTextProof724/LazyTextProof724.csproj'),
        ('cached-manager-selection', 'Tests/CacheSelection723/CacheSelection723.csproj'),
        ('startup-native', 'Tests/StartupIntegrity723/StartupIntegrity723.csproj'),
        ('backup-compatibility', 'Tests/BackupCapacity723/BackupCapacity723.csproj'),
        ('approved-snapshot-streaming', 'Tests/ApprovedSnapshot489/ApprovedSnapshot489.csproj'),
        ('approved-server-restore', 'Tests/ServerRestore512/ServerRestore512.csproj'),
        ('first-sync-native', 'Tests/FirstSync721/Proof.csproj'),
    ]:
        command = ['dotnet', 'run', '--project', project, '-c', 'Release']
        if name == 'approved-snapshot-streaming':
            command += ['--', str(approved_fixture)]
        commands.append((name, command))
    commands.append(('record-fixture-setup-parity731', ['dotnet', 'run', '--project',
        'Tests/RecordWorkspace725/RecordWorkspace725.csproj', '-c', 'Release', '--', '--fixture-setup-parity']))
    commands.append(('large-hosted-restore731', ['dotnet', 'run', '--project',
        'Tests/RestoreConnection731/RestoreConnection731.csproj', '-c', 'Release', '--', '--over-600mib']))
    if sys.platform == 'win32':
        commands.append(('device-approval-and-legacy-binding731', ['dotnet', 'run', '--project',
            'Tests/DeviceAdmission731/DeviceAdmission731.csproj', '-c', 'Release']))
    diagnostic_project = 'Tests/Enhancements502/SnapshotReadOnly/SnapshotReadOnly502.csproj'
    commands.append(('snapshot-read-only-build', ['dotnet', 'build', diagnostic_project, '-c', 'Release']))
    commands.append(('snapshot-read-only', ['dotnet', 'run', '--no-build', '--project', diagnostic_project,
                                            '-c', 'Release', '--', str(diagnostic_directory)]))
    commands.append(('staged-record-workspace', ['dotnet', 'run', '--project', 'Tests/BootstrapStage724/BootstrapStage724.csproj', '-c', 'Release', '--', '--records']))
    results = []
    failed = False
    for name, command in commands:
        started = time.monotonic()
        print('RUN ' + name, flush=True)
        diagnostic_proof = None
        with (output / (name + '.log')).open('wb') as stream:
            try:
                before = snapshot_files730(diagnostic_directory) if name == 'snapshot-read-only' else None
                process = subprocess.run(command, cwd=app, stdout=stream, stderr=subprocess.STDOUT, timeout=600)
                code = process.returncode
                if code == 0 and before is not None:
                    stream.flush()
                    diagnostic_proof = verify_read_only730(output / (name + '.log'), before, diagnostic_directory)
            except subprocess.TimeoutExpired:
                code = 124
            except (OSError, ValueError) as error:
                code = 1
                stream.write(('\nNative gate verification failed: ' + str(error) + '\n').encode('utf-8'))
        result = {'name': name, 'exitCode': code, 'passed': code == 0,
                  'elapsedSeconds': round(time.monotonic() - started, 2)}
        if diagnostic_proof is not None:
            result['diagnosticProof730'] = diagnostic_proof
        results.append(result)
        print(json.dumps(result), flush=True)
        if code:
            failed = True
            print((output / (name + '.log')).read_text(encoding='utf-8', errors='replace')[-12000:], flush=True)
    report = {'format': 1, 'sourceCommit': source, 'applicationTree': config['applicationTree'],
              'versionCode': config['versionCode'], 'platform': sys.platform,
              'checks': results, 'allPassed': not failed,
              'androidApplicationTested': False, 'productionSchoolTouched': False}
    (output / 'NATIVE_REGRESSION.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
