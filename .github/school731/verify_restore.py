#!/usr/bin/env python3
"""Bounded, synthetic portable recovery against the exact published server.

This gate runs the production SQLite backup/restore code and the real staged
hosted_recovery577 protocol on a fresh loopback PostgreSQL/API instance. It does
not deploy, alter an existing school, transfer a host authority, or test a VPN.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

SCHOOL = 'SCH-BACKUPAB'
ENDPOINT = 'https://synthetic.invalid/api/sync'
PASSWORD = 'SyntheticOwnerPassword576!'
OLD_TOKEN = 'SyntheticOldRecoveryToken576-12345'
NEW_TOKEN = 'SyntheticNewRecoveryToken576-1234567890'
ORIGINAL_SERVER_ID = '73100000000000000000000000000001'
CHUNK = 1024 * 1024
REQUIRED = {
    'never-linked archive previews on empty VPS',
    'local-only to VPS commit',
    'VPS to computer exact commit',
    'retry returns one receipt and preserves original',
    'new computer login returns original records and media exactly once',
    'existing native LAN/public restore and trust suite',
    'original portable SQLite roundtrip exact',
    'tampered packed baseline rejected',
    'wrong password rejected before restore',
    'wrong original token rejected before restore',
    'wrong destination endpoint rejected',
    'wrong school rejected',
    'tampered encrypted archive rejected',
    'bad part hash leaves durable offset unchanged',
    'server restart resumes original durable upload',
    'stale repeated part cannot append',
    'preview leaves target empty and invitation unconsumed',
    'apply requires exact reviewed preview',
    'atomic commit has exact school archive and revision',
    'original apply retry is idempotent',
    'receipt replay requires original credentials',
    'fresh manager authenticates and downloads complete school',
    'business tables and media match original',
    'old token and old delta cursor rejected',
    'original archive and outbox remain unchanged',
    'no old local operations imported as server ACKs',
    'downloaded school portable SQLite roundtrip exact',
    'destination identity is fresh and old authority is not imported',
    'published runtime unchanged',
}


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def json_sha(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                    separators=(',', ':')).encode()).hexdigest()


def inventory(folder):
    files = {}
    for path in sorted(Path(folder).rglob('*')):
        if path.is_symlink():
            raise ValueError('Runtime must not contain symbolic links')
        if path.is_file():
            files[path.relative_to(folder).as_posix()] = sha(path)
    return files


def validate_report(report, server_sha, assembly_sha, source_commit, application_tree):
    """Fail closed if a partial/mismatched report is mistaken for completion."""
    if any(report.get(key) is not True for key in
           ('completed', 'syntheticOnly', 'realHttp', 'realPostgreSQL', 'realSqlite', 'processesStopped', 'privateFixtureRemoved')):
        raise ValueError('Recovery did not finish all real boundaries and cleanup')
    rows = report.get('checks')
    if (report.get('failures') or not isinstance(rows, list) or not rows
            or any(not isinstance(row, dict) or row.get('passed') is not True
                   or not isinstance(row.get('name'), str) for row in rows)
            or not REQUIRED <= {row['name'] for row in rows}):
        raise ValueError('Recovery report lacks a required acceptance check')
    expected = {'serverSha256': server_sha, 'serverAssemblySha256': assembly_sha,
                'sourceCommit': source_commit, 'applicationTree': application_tree,
                'verifierSha256': sha(__file__)}
    if any(report.get(key) != value for key, value in expected.items()):
        raise ValueError('Recovery report does not match the exact release input')
    for first, second in (('runtimeBeforeSha256', 'runtimeAfterSha256'),
                          ('originalArchiveSha256', 'originalArchiveAfterSha256'),
                          ('originalOutboxSha256', 'originalOutboxAfterSha256')):
        if not re.fullmatch(r'[a-f0-9]{64}', str(report.get(first, ''))) or report[first] != report.get(second):
            raise ValueError('Recovery changed an immutable input: ' + first)
    if (report.get('nativeOriginalOperations') != 2 or report.get('serverOldOperationRows') != 0
            or report.get('fullMachineMigrationTested') is not False
            or report.get('physicalVpnTested') is not False
            or report.get('tlsTested') is not False
            or report.get('clientAuthorityRebindingTested') is not False):
        raise ValueError('Recovery report overstates its scope or changed original operations')
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('app', 'server', 'pg-bin', 'pg-lib', 'source-commit', 'application-tree',
                 'expected-server-sha256', 'expected-assembly-sha256', 'output'):
        parser.add_argument('--' + name, required=True)
    args = parser.parse_args(argv)
    if sys.platform != 'linux' or os.geteuid() == 0:
        raise ValueError('Run only as an ordinary user on the isolated Linux CI runner')
    app, server, pg = (Path(value).resolve() for value in (args.app, args.server, args.pg_bin))
    source = app / 'ServerV2/SchoolManagement.SyncApi'
    for value in (args.source_commit, args.application_tree):
        if not re.fullmatch(r'[a-f0-9]{40}', value):
            raise ValueError('Exact source commit and application tree required')
    for value in (args.expected_server_sha256, args.expected_assembly_sha256):
        if not re.fullmatch(r'[a-f0-9]{64}', value):
            raise ValueError('Exact published runtime hashes required')
    if server.name != 'SchoolManagement.SyncApi' or not all((pg / name).is_file() for name in ('initdb', 'postgres', 'psql', 'pg_isready')):
        raise ValueError('Published server and PostgreSQL tool paths required')
    git = lambda *words: subprocess.check_output(['git', '-C', str(app), *words], text=True, timeout=20).strip()
    repo = Path(git('rev-parse', '--show-toplevel'))
    relative = app.relative_to(repo).as_posix()
    if git('rev-parse', 'HEAD') != args.source_commit or git('rev-parse', 'HEAD:' + relative) != args.application_tree:
        raise ValueError('Checked-out source does not match release pins')
    if git('status', '--porcelain', '--untracked-files=normal', '--', '.'):
        raise ValueError('Application source has uncommitted changes')
    before = inventory(server.parent)
    if (before.get(server.name) != args.expected_server_sha256
            or before.get('SchoolManagement.SyncApi.dll') != args.expected_assembly_sha256):
        raise ValueError('Published runtime does not match release hashes')
    raw_output = Path(args.output).absolute()
    if raw_output.is_symlink():
        raise ValueError('Output must not be a symbolic link')
    out = raw_output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()) or out.is_symlink():
        raise ValueError('Fresh owned recovery output directory required')
    work = Path(tempfile.mkdtemp(prefix='synthetic-recovery731-', dir=out))
    deadline = time.monotonic() + 540
    env = dict(os.environ, LD_LIBRARY_PATH=str(Path(args.pg_lib).resolve()) + os.pathsep + os.environ.get('LD_LIBRARY_PATH', ''),
               PGCLIENTENCODING='UTF8', NO_PROXY='127.0.0.1,localhost', no_proxy='127.0.0.1,localhost')
    checks, failures, processes, streams = [], [], [], []
    report = {'format': 731, 'completed': False, 'syntheticOnly': True,
              'realHttp': False, 'realPostgreSQL': False, 'realSqlite': False,
              'processesStopped': False, 'privateFixtureRemoved': False, 'sourceCommit': args.source_commit,
              'applicationTree': args.application_tree, 'serverSha256': sha(server),
              'serverAssemblySha256': sha(server.parent / 'SchoolManagement.SyncApi.dll'),
              'runtimeBeforeSha256': json_sha(before), 'verifierSha256': sha(__file__),
              'fullMachineMigrationTested': False, 'physicalVpnTested': False, 'tlsTested': False,
              'clientAuthorityRebindingTested': False, 'nativeDeviceApprovalTested': False,
              'scope': ['never-linked school to VPS and hosted archive to computer operator process', 'portable local snapshot to isolated hosted authority',
                        'fresh authenticated hosted snapshot to separate local SQLite workspace',
                        'existing same-authority LAN/public restore trust guards'],
              'checks': checks, 'failures': failures}

    def remaining(limit):
        left = deadline - time.monotonic()
        if left <= 0:
            raise TimeoutError('Recovery gate exceeded its 540 second budget')
        return min(limit, left)

    def run(command, label, *, text_input=None, limit=90):
        logfile = out / (label + '.log')
        with logfile.open('w') as stream:
            result = subprocess.run(list(map(str, command)), cwd=app, env=env, input=text_input,
                                    text=True, stdout=stream, stderr=subprocess.STDOUT,
                                    timeout=remaining(limit))
        if result.returncode:
            raise RuntimeError(label + ' failed; see its bounded synthetic log')
        return logfile.read_text(encoding='utf-8', errors='replace')

    def check(name, value):
        checks.append({'name': name, 'passed': bool(value)})
        print(json.dumps(checks[-1]), flush=True)
        if not value:
            raise AssertionError(name)

    def free_port():
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            return sock.getsockname()[1]

    pgport, apiport = free_port(), free_port()
    while apiport == pgport:
        apiport = free_port()
    psql = [pg / 'psql', '-h', '127.0.0.1', '-p', str(pgport), '-U', 'recovery731_owner', '-X', '-v', 'ON_ERROR_STOP=1', '-At']
    sql_number = 0

    def sql(statement, database='recovery731'):
        nonlocal sql_number
        sql_number += 1
        return run(psql + ['-d', database], 'sql-' + str(sql_number), text_input=statement).strip()

    url = f'http://127.0.0.1:{apiport}/api/sync'
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def api(packet):
        payload = json.dumps(packet, ensure_ascii=False, separators=(',', ':')).encode()
        request = urllib.request.Request(url, payload, {'Content-Type': 'application/json'})
        try:
            with opener.open(request, timeout=remaining(90)) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    api_env = env | {'SCHOOL_DB_CONNECTION': f'Host=127.0.0.1;Port={pgport};Database=recovery731;Username=recovery731_app;Pooling=false',
                     'SCHOOL_BOOTSTRAP_KEY': 'synthetic-recovery731-bootstrap-only', 'NativeApi__Enabled': 'true',
                     'NativeApi__AllowSchoolRegistration': 'false', 'NativeApi__HostedRegistration489Enabled': 'true',
                     'NativeApi__MaxRegisteredSchools': '1', 'NativeApi__HostedPublicEndpoint489': ENDPOINT,
                     'SchoolDirectory__Enabled': 'false', 'ASPNETCORE_URLS': f'http://127.0.0.1:{apiport}',
                     'DOTNET_ENVIRONMENT': 'Production', 'Logging__LogLevel__Default': 'Warning'}

    def launch_api(label):
        stream = (out / (label + '.log')).open('w')
        streams.append(stream)
        process = subprocess.Popen([str(server)], cwd=server.parent, env=api_env,
                                   stdin=subprocess.DEVNULL, stdout=stream, stderr=subprocess.STDOUT)
        processes.append(process)
        end = time.monotonic() + remaining(30)
        while time.monotonic() < end and process.poll() is None:
            try:
                status, health = api({'action': 'health'})
                if status == 200 and health.get('ok'):
                    check(label + ' advertises exact hosted recovery protocol',
                          health.get('hostedRecovery578Ready') is True and health.get('hostedRecoveryTransfer676Version') == 1
                          and health.get('hostedRecoveryNative579Version') == 1 and health.get('hostedEndpoint489') == ENDPOINT)
                    return process
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(.1)
        raise RuntimeError(label + ' did not become healthy')

    try:
        # Reuse the established production-linked SQLite/trust tests and their
        # original password/immutable journal fixture, then add real HTTP I/O.
        native_bin = work / 'native'
        run(['dotnet', 'build', 'Tests/LoginBackup461/BackupRestore461.csproj', '-c', 'Release', '-o', native_bin], 'native-build', limit=180)
        native = ['dotnet', native_bin / 'BackupRestore461.dll']
        fixture = work / 'original-fixture'
        run(native + [fixture], 'native-backup-restore', limit=120)
        native_result = json.loads((fixture / 'results.json').read_text())
        native_required = {
            'old ACK and pending operation IDs/hashes/revisions survive unchanged',
            'public school without Hybrid metadata restores at its verified current endpoint',
            'same-school restore carries existing verified native trust and alias',
            'same code with foreign endpoint cannot inherit trusted authority',
        }
        check('existing native LAN/public restore and trust suite',
              native_result.get('passed') == len(native_result.get('checks', []))
              and native_required <= set(native_result.get('checks', [])))
        report['nativeExistingChecksPassed'] = native_result['passed']
        credentials = json.loads((fixture / 'synthetic-credentials578.json').read_text())
        credentials['_serverSchoolIdentity527'] = ORIGINAL_SERVER_ID
        credentials_path = work / 'credentials.json'
        credentials_path.write_text(json.dumps(credentials), encoding='utf-8')
        packed, tampered = work / 'packed.json', work / 'tampered.json'
        run(['node', 'Tests/Update579/packed-fixture.cjs', credentials_path, packed, tampered], 'packed-fixture')
        original = json.loads(packed.read_text())
        original_native = work / 'original-roundtrip'
        restored_original = work / 'original-restored.json'
        run(native + ['--roundtrip731', original_native, packed, restored_original], 'original-native-roundtrip')
        check('original portable SQLite roundtrip exact', json.loads(restored_original.read_text()) == original)
        archive = original_native / 'School_Backup_731.smedb'
        archive_sha = sha(archive)
        original_journal = original['_localSyncAck317']
        report.update(originalArchiveSha256=archive_sha, originalOutboxSha256=json_sha(original_journal),
                      nativeOriginalOperations=len(original_journal['operations']), fixtureBytes=archive.stat().st_size,
                      fixtureDocuments=len(original['studentDocuments']), realSqlite=True)
        tampered_archive = work / 'tampered.smedb'
        run(native + ['--encode578', tampered, tampered_archive], 'encode-tampered-fixture')

        run([pg / 'initdb', '-D', work / 'pgdata', '-U', 'recovery731_owner', '-A', 'trust', '--no-locale', '--encoding=UTF8'], 'initdb', limit=60)
        pglog = (out / 'postgres.log').open('w')
        streams.append(pglog)
        postgres = subprocess.Popen([str(pg / 'postgres'), '-D', str(work / 'pgdata'), '-h', '127.0.0.1', '-k', '', '-p', str(pgport),
                                     '-c', 'max_connections=25', '-c', 'shared_buffers=32MB'], env=env,
                                    stdin=subprocess.DEVNULL, stdout=pglog, stderr=subprocess.STDOUT)
        processes.append(postgres)
        end = time.monotonic() + remaining(30)
        while time.monotonic() < end:
            if postgres.poll() is not None:
                raise RuntimeError('Owned PostgreSQL exited before readiness')
            ready = subprocess.run([str(pg / 'pg_isready'), '-h', '127.0.0.1', '-p', str(pgport)],
                                   env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=remaining(5))
            if ready.returncode == 0:
                break
            time.sleep(.1)
        else:
            raise TimeoutError('Owned PostgreSQL did not become ready')
        sql('CREATE ROLE recovery731_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;', 'postgres')
        sql('CREATE DATABASE recovery731;', 'postgres')
        schema = sorted((source / 'Sql').glob('*.sql')) + sorted((source / 'HostedSql').glob('*.sql'))
        if not schema:
            raise ValueError('Exact published server schema is missing')
        for path in schema:
            sql(path.read_text(encoding='utf-8-sig'))
        sql('GRANT CONNECT ON DATABASE recovery731 TO recovery731_app; GRANT USAGE ON SCHEMA public TO recovery731_app; '
            'GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO recovery731_app; '
            'GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO recovery731_app;')
        report['realPostgreSQL'] = True
        invite = base64.urlsafe_b64encode(bytes(range(32))).decode().rstrip('=')
        invite_hash = hashlib.sha256(invite.encode()).hexdigest()
        sql("INSERT INTO native_hosted_invites489(invite_hash,expires_at) VALUES('" + invite_hash + "',clock_timestamp()+interval '1 hour');")
        process = launch_api('api-before-restart')
        report['realHttp'] = True
        base = {'action': 'hosted_recovery577', 'schoolId': SCHOOL, 'username': 'qaadmin', 'password': PASSWORD,
                'oldToken577': OLD_TOKEN, 'newToken577': NEW_TOKEN, 'deviceId': 'synthetic-restore731-device',
                'hostedEndpoint489': ENDPOINT, 'registrationInvite489': invite, 'apply577': False}
        inline = base | {'backup577': base64.b64encode(archive.read_bytes()).decode()}

        def empty():
            return sql('SELECT (SELECT count(*) FROM schools)||\'|\'||(SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL)') == '0|0'

        for name, patch, code in (
            ('invalid invitation rejected', {'registrationInvite489': 'wrong'}, 403),
            ('wrong password rejected before restore', {'password': 'wrong'}, 403),
            ('wrong original token rejected before restore', {'oldToken577': 'wrong'}, 403),
            ('wrong destination endpoint rejected', {'hostedEndpoint489': 'https://other.invalid/api/sync'}, 409),
            ('wrong school rejected', {'schoolId': 'SCH-OTHERAB'}, 409),
        ):
            check(name, api(inline | patch)[0] == code and empty())
        status, invalid = api(inline | {'backup577': base64.b64encode(tampered_archive.read_bytes()).decode()})
        check('tampered packed baseline rejected', status == 409 and invalid.get('code') == 'RECOVERY_BASELINE_INVALID' and empty())
        damaged = bytearray(archive.read_bytes()); damaged[len(damaged) // 2] ^= 1
        check('tampered encrypted archive rejected', api(inline | {'backup577': base64.b64encode(damaged).decode()})[0] == 400 and empty())
        del inline, damaged

        transfer = base | {'size676': archive.stat().st_size, 'hash676': archive_sha, 'transfer676': 'status'}
        status, reply = api(transfer)
        check('original staged upload starts at zero', status == 200 and reply.get('received676') == 0)
        offset = 0
        with archive.open('rb') as stream:
            while block := stream.read(CHUNK):
                part = transfer | {'transfer676': 'part', 'offset676': offset,
                                   'partHash676': hashlib.sha256(block).hexdigest(), 'part676': base64.b64encode(block).decode()}
                if offset == 0:
                    check('bad part hash leaves durable offset unchanged', api(part | {'partHash676': '0' * 64})[0] == 400
                          and api(transfer)[1].get('received676') == 0)
                status, reply = api(part)
                check('part acknowledged at exact offset ' + str(offset), status == 200 and reply.get('received676') == offset + len(block))
                offset += len(block)
                if offset == len(block):
                    process.terminate(); process.wait(timeout=remaining(15))
                    process = launch_api('api-after-restart')
                    check('server restart resumes original durable upload', api(transfer)[1].get('received676') == offset)
                    check('stale repeated part cannot append', api(part)[0] == 409 and api(transfer)[1].get('received676') == offset)
        finish = transfer | {'transfer676': 'finish'}
        status, preview = api(finish)
        check('preview leaves target empty and invitation unconsumed', status == 200 and preview.get('previewOnly') is True
              and preview.get('backupSha256') == archive_sha and preview.get('pendingLocalOperations') == 1
              and preview.get('archivedLocalOperations') == 2 and empty())
        check('apply requires exact reviewed preview', api(finish | {'apply577': True, 'acceptLostHistory577': True})[0] == 409
              and api(finish | {'apply577': True, 'acceptLostHistory577': True, 'previewDigest577': '0' * 64})[0] == 409 and empty())
        apply = finish | {'apply577': True, 'acceptLostHistory577': True, 'previewDigest577': preview['previewDigest577']}
        status, receipt = api(apply)
        check('atomic commit has exact school archive and revision', status == 200 and receipt.get('roundtripVerified') is True
              and receipt.get('schoolId') == SCHOOL and receipt.get('backupSha256') == archive_sha and receipt.get('revision') == 5
              and sql('SELECT count(*) FROM schools') == '1'
              and sql('SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL') == '1')
        status, replay = api(apply)
        check('original apply retry is idempotent', status == 200 and replay.get('alreadyRecovered') is True
              and replay.get('backupSha256') == archive_sha and sql('SELECT current_revision FROM schools') == '5'
              and sql('SELECT count(*) FROM schools') == '1')
        check('receipt replay requires original credentials', api(apply | {'oldToken577': 'wrong'})[0] == 403
              and api(apply | {'newToken577': NEW_TOKEN + 'changed'})[0] == 403)
        report['serverOldOperationRows'] = int(sql('SELECT count(*) FROM native_operations'))
        check('no old local operations imported as server ACKs', report['serverOldOperationRows'] == 0
              and sql('SELECT count(*) FROM hosted_restore_parts676') == '0'
              and sql('SELECT count(*) FROM hosted_restore676') == '0')
        auth = {'schoolId': SCHOOL, 'username': 'qaadmin', 'password': PASSWORD, 'token': NEW_TOKEN,
                'deviceId': 'synthetic-fresh731-device', 'installationId': 'synthetic-fresh731-device'}
        status, downloaded = api(auth | {'action': 'account_login'})
        check('fresh manager authenticates and downloads complete school', status == 200 and downloaded.get('syncAuthorized') is True
              and downloaded.get('accountAuthenticated') is True and downloaded.get('scoped') is False
              and downloaded.get('schoolId') == SCHOOL and downloaded.get('revision') == 5 and isinstance(downloaded.get('database'), dict))
        remote = downloaded['database']
        check('business tables and media match original', all(remote.get(key) == original[key] for key in
              ('users', 'invoices', 'payments', 'financialVouchers', 'studentDocuments')))
        cursor_status, cursor_reply = api(auth | {'action': 'sync_pull', 'after': 4})
        check('old token and old delta cursor rejected', api(auth | {'action': 'ping', 'token': OLD_TOKEN})[0] == 403
              and cursor_status == 409 and cursor_reply.get('code') == 'DELTA_BASE_UNAVAILABLE')
        check('destination identity is fresh and old authority is not imported',
              re.fullmatch(r'[a-f0-9]{32}', str(remote.get('_serverSchoolIdentity527', ''))) is not None
              and remote['_serverSchoolIdentity527'] != ORIGINAL_SERVER_ID
              and sql("SELECT metadata->>'priorServerIdentity' FROM native_legacy_state") == ORIGINAL_SERVER_ID
              and remote.get('v12', {}).get('tenant', {}).get('schoolId') == SCHOOL
              and '_localSyncAck317' not in remote and '_localSync302' not in remote
              and all(key not in remote['settings'] for key in ('hybridLink435', 'syncToken', 'syncUrl', 'syncApiUrl', 'hostedPrimary489')))
        downloaded_file, local_file = work / 'downloaded.json', work / 'downloaded-restored.json'
        downloaded_file.write_text(json.dumps(remote, ensure_ascii=False), encoding='utf-8')
        run(native + ['--roundtrip731', work / 'downloaded-roundtrip', downloaded_file, local_file], 'downloaded-native-roundtrip')
        check('downloaded school portable SQLite roundtrip exact', json.loads(local_file.read_text()) == remote)
        # Re-read the original portable workspace through real SQLite once more.
        # Hashing only a fixture JSON would miss a native mutation during upload.
        original_after = work / 'original-after.json'
        run(native + ['--read731', original_native, original_after], 'original-native-recheck')
        report['originalArchiveAfterSha256'] = sha(archive)
        report['originalOutboxAfterSha256'] = json_sha(json.loads(original_after.read_text())['_localSyncAck317'])
        check('original archive and outbox remain unchanged', report['originalArchiveSha256'] == report['originalArchiveAfterSha256']
              and report['originalOutboxSha256'] == report['originalOutboxAfterSha256']
              and json.loads(original_after.read_text()) == original)
        # Real host-command process, isolated computer database and a separate
        # hosted database. The original school and its ACK history stay intact.
        def provision767(db_name, role):
            sql(f'CREATE DATABASE {db_name} OWNER {role};', 'postgres')
            for path in schema:
                sql(path.read_text(encoding='utf-8-sig'), db_name)
            sql(f'GRANT USAGE ON SCHEMA public TO {role}; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO {role}; '
                f'GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO {role};', db_name)

        def encode767(snapshot, name):
            raw, backup = work / (name + '.json'), work / (name + '.smedb')
            raw.write_text(json.dumps(snapshot, ensure_ascii=False), encoding='utf-8')
            run(native + ['--encode578', raw, backup], 'encode-' + name)
            return backup

        never = json.loads(credentials_path.read_text())
        for key in ('_localSyncAck317', '_serverSchoolIdentity527'):
            never.pop(key, None)
        never['settings'].pop('syncUrl', None)
        never['settings']['localSetupPending'] = True
        never['v12']['tenant'] = {'schoolId': SCHOOL, 'registered': False, 'revision': 0}
        never_archive = encode767(never, 'offline767')
        offline_request = base | {'backup577': base64.b64encode(never_archive.read_bytes()).decode()}
        provision767('offline767', 'recovery731_app')
        sql("INSERT INTO native_hosted_invites489(invite_hash,expires_at) VALUES('" + invite_hash + "',clock_timestamp()+interval '1 hour');", 'offline767')
        api_env['SCHOOL_DB_CONNECTION'] = api_env['SCHOOL_DB_CONNECTION'].replace('Database=recovery731;', 'Database=offline767;')
        apiport = free_port()
        api_env['ASPNETCORE_URLS'] = f'http://127.0.0.1:{apiport}'
        url = api_env['ASPNETCORE_URLS'] + '/api/sync'
        launch_api('offline767')
        check('HTTP cannot select the computer transport', api(offline_request | {'file': str(archive), 'registrationInvite489': ''})[0] == 403)
        status, before_import = api(offline_request)
        check('never-linked archive previews on empty VPS', status == 200 and before_import.get('revision') == 1
              and before_import.get('previewOnly') is True and sql('SELECT count(*) FROM schools', 'offline767') == '0')
        status, installed = api(offline_request | {'apply577': True, 'acceptLostHistory577': True, 'previewDigest577': before_import['previewDigest577']})
        check('local-only to VPS commit', status == 200 and installed.get('roundtripVerified') is True and installed.get('revision') == 1)
        status, cloud = api(auth | {'action': 'account_login'})
        check('offline school reopens with authentic payments on VPS', status == 200 and cloud.get('syncAuthorized') is True
              and cloud['database']['payments'] == never['payments'] and 'localSetupPending' not in cloud['database']['settings'])

        sql('CREATE ROLE school_runtime435 LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;', 'postgres')
        provision767('school_local435', 'school_runtime435')
        home = work / SCHOOL
        home.mkdir(mode=0o700)
        (home / 'host.json').write_text(json.dumps({'schoolId': SCHOOL, 'home': str(home), 'databasePort': pgport}))
        (home / 'database.private').write_text(f'Host=127.0.0.1;Port={pgport};Database=school_local435;Username=school_runtime435;Pooling=false')
        computer_env = api_env | {'SCHOOL_DB_CONNECTION': '', 'SCHOOL_DB_CONNECTION_FILE': str(home / 'database.private'),
                                  'NativeApi__HostedRegistration489Enabled': 'false'}
        returned = json.loads(downloaded_file.read_text())
        returned['settings'].update(fixedSecurityCode=NEW_TOKEN, syncToken=NEW_TOKEN, localRestoreAwaitingSyncSetup=True)
        returned['v12']['tenant'].update(registered=True, revision=5)
        back = encode767(returned, 'hosted767')
        original_hash = sha(back)
        fields = {'databasePort': pgport, 'schoolId': SCHOOL, 'file': str(back), 'username': 'qaadmin',
                  'password': PASSWORD, 'oldToken577': NEW_TOKEN, 'newToken577': OLD_TOKEN}

        def computer(**changes):
            proc = subprocess.run([str(server), '--school-restore767=true'], cwd=server.parent, env=computer_env,
                                  input=json.dumps(fields | changes) + '\n', capture_output=True, text=True, timeout=remaining(60))
            if any(secret in proc.stdout + proc.stderr for secret in (PASSWORD, OLD_TOKEN, NEW_TOKEN)):
                raise RuntimeError('Host command printed a sensitive value')
            rows = [json.loads(line[11:]) for line in proc.stdout.splitlines() if line.startswith('RESTORE767 ')]
            if len(rows) != 1 or bool(rows[0].get('ok')) != (proc.returncode == 0):
                raise RuntimeError('Host command did not return a single receipt')
            return rows[0]

        def local_sql(statement):
            return sql(statement, 'school_local435')

        check('computer rejects wrong credentials, host and corrupted baseline',
              computer(password='wrong').get('code') == 'RECOVERY_CREDENTIALS_INVALID'
              and computer(oldToken577='wrong').get('code') == 'RECOVERY_CREDENTIALS_INVALID'
              and computer(schoolId='SCH-OTHERAB').get('code') == 'RECOVERY_HOST_ID'
              and computer(file=str(tampered_archive), oldToken577=OLD_TOKEN, newToken577=NEW_TOKEN).get('code') == 'RECOVERY_BASELINE_INVALID')
        check('never-linked school can preview on computer',
              computer(file=str(never_archive), oldToken577=OLD_TOKEN, newToken577=NEW_TOKEN).get('previewOnly') is True)
        plan = computer()
        check('VPS to computer preview is read only', plan.get('previewOnly') is True and plan.get('backupSha256') == original_hash
              and plan.get('payments') == len(original['payments']) and local_sql('SELECT count(*) FROM schools') == '0')
        confirmed = {'acceptLostHistory577': True, 'previewDigest577': plan['previewDigest577'], 'apply577': True}
        check('changed confirmation cannot commit on computer', computer(**confirmed, newToken577=OLD_TOKEN+'A').get('code') == 'RECOVERY_PREVIEW_REQUIRED'
              and local_sql('SELECT count(*) FROM schools') == '0')
        receipt767 = computer(**confirmed)
        check('VPS to computer exact commit', receipt767.get('roundtripVerified') is True and receipt767.get('revision') == 6)
        check('retry returns one receipt and preserves original',
              computer(**confirmed).get('alreadyRecovered') is True and computer(newToken577=OLD_TOKEN+'B').get('code') == 'RECOVERY_TARGET_NOT_EMPTY'
              and local_sql('SELECT count(*) FROM schools') == '1' and local_sql('SELECT count(*) FROM native_operations') == '0'
              and sha(back) == original_hash)
        api_env['SCHOOL_DB_CONNECTION'] = (home / 'database.private').read_text()
        apiport = free_port()
        api_env['ASPNETCORE_URLS'] = f'http://127.0.0.1:{apiport}'
        url = api_env['ASPNETCORE_URLS'] + '/api/sync'
        launch_api('computer767-login')
        status, local_login = api(auth | {'action': 'account_login', 'token': OLD_TOKEN})
        check('new computer login returns original records and media exactly once', status == 200 and local_login.get('syncAuthorized') is True
              and all(local_login['database'].get(key) == original[key] for key in ('users','invoices','payments','financialVouchers','studentDocuments'))
              and 'localRestoreAwaitingSyncSetup' not in local_login['database']['settings'])

        after = inventory(server.parent)
        report['runtimeAfterSha256'] = json_sha(after)
        check('published runtime unchanged', after == before)
        report['completed'] = True
    except Exception as error:
        message = str(error)
        for value in (PASSWORD, OLD_TOKEN, NEW_TOKEN):
            message = message.replace(value, '[synthetic credential redacted]')
        failures.append({'type': type(error).__name__, 'message': message[:1000]})
    finally:
        # Stop only Popen handles created by this fixture. PostgreSQL receives
        # fast shutdown rather than waiting for an unrelated OS service.
        for process in reversed(processes):
            try:
                if process.poll() is None:
                    if process is locals().get('postgres'):
                        import signal
                        process.send_signal(signal.SIGINT)
                    else:
                        process.terminate()
                    try:
                        process.wait(timeout=15)
                    except subprocess.TimeoutExpired:
                        process.kill(); process.wait(timeout=10)
                        failures.append({'type': 'CleanupTimeout', 'message': 'Owned process required forced cleanup'})
            except ProcessLookupError:
                # The same owned process may exit between poll and signal.
                try:
                    process.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    failures.append({'type': 'CleanupTimeout', 'message': 'Owned process exit could not be confirmed'})
            except (OSError, subprocess.TimeoutExpired) as error:
                failures.append({'type': type(error).__name__, 'message': 'Owned process cleanup failed'})
        for stream in streams:
            try:
                stream.close()
            except OSError as error:
                failures.append({'type': type(error).__name__, 'message': 'Owned process log close failed'})
        report['processesStopped'] = (all(process.poll() is not None for process in processes)
                                      and not (work / 'pgdata/postmaster.pid').exists())
        if report['processesStopped']:
            try:
                # Remove synthetic credentials, plaintext schools, archives and
                # the isolated cluster on failure as well as success. The owner
                # must publish only RESTORE731.json, never this output directory.
                shutil.rmtree(work)
                report['privateFixtureRemoved'] = not work.exists()
            except OSError as error:
                failures.append({'type': type(error).__name__, 'message': 'Owned private fixture cleanup failed'})
        report['elapsedSeconds'] = round(540 - (deadline - time.monotonic()), 3)
        if failures or not report['processesStopped'] or not report['privateFixtureRemoved']:
            report['completed'] = False
        (out / 'RESTORE731.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    validate_report(report, args.expected_server_sha256, args.expected_assembly_sha256,
                    args.source_commit, args.application_tree)
    print(json.dumps({'restore731': 'passed', 'checks': len(checks), 'report': str(out / 'RESTORE731.json')}), flush=True)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
