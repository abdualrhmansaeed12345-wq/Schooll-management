#!/usr/bin/env python3
"""Real loopback PostgreSQL/API acceptance; owns only a new synthetic cluster."""
import argparse
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import socket
import re
import subprocess
import tempfile
import time
import urllib.error
import urllib.request


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pg-bin', required=True)
    ap.add_argument('--pg-lib', required=True)
    ap.add_argument('--server', required=True)
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic508-', dir=out))
    pg = Path(args.pg_bin).resolve()
    server = Path(args.server).resolve()
    source = Path(args.source).resolve()
    env = os.environ.copy()
    if os.name == 'nt':
        env['PATH'] = str(pg) + os.pathsep + env.get('PATH', '')
    else:
        env['LD_LIBRARY_PATH'] = args.pg_lib
    processes = []
    streams = []
    checks = []
    failures = []
    pg_ctl_started = False
    pg_ctl_stopped = True

    def pg_exe(name):
        return str(pg / (name + ('.exe' if os.name == 'nt' else '')))

    def check(name, condition, detail=None):
        checks.append({'name': name, 'passed': bool(condition)})
        if not condition:
            failures.append({'name': name, 'detail': detail})
            raise AssertionError(name + ': ' + str(detail))

    def port():
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            return sock.getsockname()[1]

    def run(command, **kw):
        p = subprocess.run(command, env=env, text=True, capture_output=True, **kw)
        if p.returncode:
            raise RuntimeError('Command failed: ' + Path(command[0]).name + ': ' + p.stderr[-3000:])
        return p.stdout

    def windows_pg_control(arguments, label, timeout):
        # pg_ctl launches a persistent CMD/postmaster child on Windows. A pipe
        # inherited by that child can keep communicate() waiting after pg_ctl
        # exits. Regular files keep the wait bound to the control process.
        log_path = work / ('pgctl-' + label + '.log')
        with log_path.open('x', encoding='utf-8') as log:
            result = subprocess.run([pg_exe('pg_ctl'), '-D', str(work/'pgdata')] + arguments,
                                    env=env, stdin=subprocess.DEVNULL, stdout=log,
                                    stderr=subprocess.STDOUT, timeout=timeout)
        return result, log_path

    def phase(name):
        print(json.dumps({'fixturePhase508': name}), flush=True)

    pgport = port()
    # A fixed synthetic owner avoids depending on Linux USER or the hosted
    # Windows runner account; it exists only inside this newly created cluster.
    pg_user = 'synthetic508_admin'
    psql = [pg_exe('psql'), '-h', '127.0.0.1', '-p', str(pgport), '-U', pg_user, '-X', '-v', 'ON_ERROR_STOP=1', '-At']

    def sql(text, database='school508'):
        return run(psql + ['-d', database], input=text).strip()

    def api(url, body):
        req = urllib.request.Request(url + '/api/sync', json.dumps(body).encode(), {'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=20) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def launch_api(label, enabled):
        apiport = port()
        api_env = env.copy()
        api_env.update(SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
                       NativeApi__Enabled='true', NativeApi__AllowSchoolRegistration='true',
                       NativeApi__HostedRegistration489Enabled='true', NativeApi__HostedPublicEndpoint489='https://synthetic.example/api/sync',
                       NativeApi__CredentialFirstLogin508DisabledSchools='SCH-DENYAA',
                       ASPNETCORE_URLS=f'http://127.0.0.1:{apiport}', DOTNET_ENVIRONMENT='Production',
                       Logging__LogLevel__Default='Warning')
        if enabled is None:
            api_env.pop('NativeApi__CredentialFirstLogin508Enabled', None)
        else:
            api_env['NativeApi__CredentialFirstLogin508Enabled'] = str(enabled).lower()
        log = (work/(label+'.log')).open('w')
        streams.append(log)
        proc = subprocess.Popen([str(server)], cwd=server.parent, env=api_env, stdout=log, stderr=subprocess.STDOUT)
        processes.append(proc)
        url = f'http://127.0.0.1:{apiport}'
        for _ in range(150):
            if proc.poll() is not None:
                raise RuntimeError(label + ' exited: ' + (work/(label+'.log')).read_text()[-4000:])
            try:
                status, body = api(url, {'action': 'health'})
                if status == 200 and body.get('ok'):
                    return url
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(.1)
        raise RuntimeError(label + ' health timeout')

    password = 'Synthetic508Password9'
    salt = 'synthetic-salt-508-only'
    password_hash = 'PBKDF2-SHA256$100000$' + hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 100000).hex()
    school = 'SCH-QATEST'
    token = 'synthetic-school-token-508-only'
    base = {'schoolId': school, 'password': password, 'passwordOnlyLogin461Version': 1,
            'managerCredential375Version': 1, 'managerFirstDeviceKey499Version': 1}

    def login(username, device, capability=False, **extra):
        return {**base, 'action': 'account_login', 'username': username, 'installationId': device,
                **({'credentialFirstLogin508Version': 1} if capability else {}), **extra}

    try:
        phase('prepare-owned-cluster')
        if os.name == 'nt':
            # initdb removes the Administrators SID from its access token. Give
            # only this newly created, empty fixture directory an explicit user
            # grant, inherited by the cluster files. No existing folder's ACL
            # is changed and PostgreSQL's restricted-token behavior stays on.
            if work.parent != out or work.is_symlink() or any(work.iterdir()):
                raise RuntimeError('Fresh owned Windows fixture directory required')
            identity = list(csv.reader(run(['whoami.exe', '/user', '/fo', 'csv', '/nh'], timeout=15).splitlines()))
            if len(identity) != 1 or len(identity[0]) != 2 or not re.fullmatch(r'S-1-5-[0-9-]+', identity[0][1]):
                raise RuntimeError('Current Windows fixture user SID could not be verified')
            run(['icacls.exe', str(work), '/inheritance:r', '/grant:r',
                 '*' + identity[0][1] + ':(OI)(CI)F', '*S-1-5-18:(OI)(CI)F'], timeout=15)
        run([pg_exe('initdb'), '-D', str(work/'pgdata'), '-U', pg_user, '-A', 'trust', '--no-locale', '--encoding=UTF8'], timeout=120)
        phase('start-owned-cluster')
        if os.name == 'nt':
            # pg_ctl starts the owned child under the restricted token required
            # by PostgreSQL when a hosted Windows runner is an administrator.
            pg_ctl_started = True
            pg_ctl_stopped = False
            result, control_log = windows_pg_control(['-l', str(work/'postgres.log'),
                 '-o', f'-h 127.0.0.1 -p {pgport} -c max_connections=25 -c shared_buffers=32MB',
                 '-w', '-t', '30', 'start'], 'start', 45)
            if result.returncode:
                raise RuntimeError('Owned PostgreSQL start failed: ' + control_log.read_text(errors='replace')[-3000:])
        else:
            pglog = (work/'postgres.log').open('w')
            streams.append(pglog)
            proc = subprocess.Popen([pg_exe('postgres'), '-D', str(work/'pgdata'), '-h', '127.0.0.1', '-k', '', '-p', str(pgport), '-c', 'max_connections=25', '-c', 'shared_buffers=32MB'], env=env, stdout=pglog, stderr=subprocess.STDOUT)
            processes.append(proc)
        for _ in range(150):
            try:
                sql('SELECT 1', 'postgres')
                break
            except RuntimeError:
                if os.name != 'nt' and proc.poll() is not None:
                    raise
                time.sleep(.1)
        phase('initialize-synthetic-schema')
        sql('CREATE ROLE school508_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;', 'postgres')
        sql('CREATE DATABASE school508;', 'postgres')
        for path in sorted((source/'Sql').glob('*.sql')) + sorted((source/'HostedSql').glob('*.sql')):
            sql(path.read_text(encoding='utf-8-sig'))
        sql('GRANT CONNECT ON DATABASE school508 TO school508_app; GRANT USAGE ON SCHEMA public TO school508_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO school508_app; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO school508_app;')
        phase('start-synthetic-apis')
        enabled = launch_api('enabled', True)
        disabled = launch_api('disabled', False)
        legacy = launch_api('legacy', None)
        phase('run-preserved508-and509-http-checks')
        status, health = api(enabled, {'action': 'health', 'schoolId': school})
        check('enabled server advertises 508 policy', status == 200 and health.get('credentialFirstLogin508Version') == 1 and health.get('credentialFirstLogin508Enabled') is True)
        for url, sid in [(disabled, school), (enabled, 'SCH-DENYAA'), (legacy, school)]:
            _, h = api(url, {'action': 'health', 'schoolId': sid})
            check('disabled policy advertised ' + sid + str(url == legacy), h.get('credentialFirstLogin508Enabled') is False)

        users = []
        for role in ['admin', 'parent', 'student', 'teacher', 'accountant']:
            users.append({'id': role, 'username': role+'508', 'name': 'Synthetic '+role, 'role': role, 'active': True,
                          'passwordSalt': salt, 'passwordHash': password_hash, 'passwordChangedAt': '2026-11-01T00:00:00Z',
                          **({'guardianId': 'g1'} if role == 'parent' else {}),
                          **({'studentId': 's1'} if role == 'student' else {}),
                          **({'teacherId': 't1'} if role == 'teacher' else {})})
        snapshot = {'settings': {'schoolCode': school, 'schoolName': 'Synthetic school 508'}, 'users': users,
                    'students': [{'id': 's1', 'name': 'Synthetic pupil', 'guardianId': 'g1', 'active': True}],
                    'guardians': [{'id': 'g1', 'name': 'Synthetic guardian', 'active': True}], 'v12': {}}
        registration = {'action': 'register_school', 'schoolId': school, 'schoolName': 'Synthetic school 508',
                        'username': 'admin508', 'password': password, 'token': token,
                        'installationId': 'synthetic-owner-device-508', 'database': snapshot}
        status, result = api(enabled, registration)
        check('registered synthetic school through real API', status == 200 and result.get('roundtripVerified') is True, result)
        status, first = api(enabled, login('admin508', 'synthetic-manager-phone-508'))
        check('499 initial manager request still requires explicit negotiation', status == 200 and first.get('syncAuthorized') is False, first)
        status, challenge = api(enabled, login('admin508', 'synthetic-manager-phone-508', True))
        check('509 ordinary credential policy cannot skip first manager key', status == 200 and challenge.get('syncAuthorized') is False and challenge.get('access') == 'admin-account-only' and not challenge.get('managerCredential375'), challenge)
        status, manager = api(enabled, login('admin508', 'synthetic-manager-phone-508', True, token=token, verifySchoolKey425=True))
        check('509 verified school key authorizes the clean manager device', status == 200 and manager.get('syncAuthorized') is True and str(manager.get('managerCredential375', '')).startswith('MG375-'), manager)
        check('508 successful response confirms server policy', manager.get('credentialFirstLogin508Version') == 1 and manager.get('credentialFirstLogin508Enabled') is True)
        for target in [disabled, legacy]:
            status, denied = api(target, login('admin508', 'synthetic-other-manager-508', True))
            check('client 508 flag cannot enable disabled host '+str(target == legacy), status == 200 and denied.get('syncAuthorized') is False, denied)
        status, denied = api(disabled, login('admin508', 'synthetic-legacy-bypass-508', True, managerFirstDeviceKey499Version=0))
        check('explicit disable also rejects legacy capability downgrade', denied.get('syncAuthorized') is False, denied)
        status, denied = api(enabled, login('admin508', 'synthetic-invalid-password-508', True, password='wrong'))
        check('wrong password remains denied', status == 403 and denied.get('code') == 'LOGIN_FAILED', denied)
        status, denied = api(enabled, login('admin508', 'synthetic-wrong-school-508', True, schoolId='SCH-OTHERZ'))
        check('cross-school credentials remain denied', status == 403 and denied.get('code') == 'LOGIN_FAILED', denied)
        status, denied = api(enabled, login('admin508', 'synthetic-wrong-key-508', True, token='invalid-explicit-key'))
        check('508 cannot override a supplied invalid school key', status == 403 and denied.get('code') == 'SCHOOL_ADMIN_KEY_INVALID', denied)
        status, denied = api(enabled, login('admin508', 'short', True))
        check('installation identity remains mandatory', status == 400 and denied.get('code') == 'INSTALLATION_ID_REQUIRED', denied)
        notification_sessions = {}
        for role in ['parent', 'student', 'teacher']:
            status, first = api(enabled, login(role+'508', 'synthetic-first-'+role+'-508'))
            check(role+' first device retains original flow', status == 200 and first.get('syncAuthorized') is True, first)
            status, denied = api(enabled, login(role+'508', 'synthetic-second-'+role+'-508'))
            check(role+' initial new device retains original approval requirement', status == 403 and denied.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', denied)
            status, second = api(enabled, login(role+'508', 'synthetic-second-'+role+'-508', True))
            check(role+' 508 credential login authorizes new device', status == 200 and second.get('syncAuthorized') is True and second.get('deviceBinding', {}).get('requiresDeviceApproval') is False, second)
            probe = {**login(role+'508', 'synthetic-second-'+role+'-508'), 'action': 'portal_sync', 'operations': [], 'capabilityOnly326': True}
            status, sync = api(enabled, probe)
            check(role+' subsequent sync uses recorded device authorization without 508 request flag', status == 200 and sync.get('ok') is True, sync)
            status, mine = api(enabled, {**probe,'action':'device_access_mine'})
            check(role+' credential-authorized device can read its own binding requests', status == 200 and mine.get('ok') is True and mine.get('binding',{}).get('requiresDeviceApproval') is False, mine)
            status, subscribed = api(enabled, {**probe,'action':'notifications_subscribe'})
            check(role+' credential-authorized device can subscribe to permitted notifications', status == 200 and isinstance(subscribed.get('notificationSession'),dict), subscribed)
            session = subscribed['notificationSession']
            notification_sessions[role] = {'action':'notifications_poll','schoolId':school,'userId':session['userId'],'installationId':session['installationId'],'notificationToken':session['token']}
            status, poll = api(enabled, notification_sessions[role])
            check(role+' credential-authorized device can poll scoped notifications', status == 200 and poll.get('ok') is True, poll)
            status, denied_poll = api(disabled, notification_sessions[role])
            check(role+' disabled policy cannot authorize 508-only notification session', status == 401 and denied_poll.get('code') == 'NOTIFICATION_SESSION_REVOKED', denied_poll)
            status, denied = api(disabled, login(role+'508', 'synthetic-third-'+role+'-508', True))
            check(role+' disabled policy refuses new device', status == 403 and denied.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', denied)
        status, office_first = api(enabled, login('accountant508','synthetic-first-accountant-508'))
        check('legacy office first-device login remains compatible', status == 200 and office_first.get('syncAuthorized') is True, office_first)
        status, office_second = api(enabled, login('accountant508','synthetic-second-accountant-508',True))
        check('office explicit508 login records a versioned additional device', status == 200 and office_second.get('syncAuthorized') is True, office_second)
        office_probe = {**login('accountant508','synthetic-second-accountant-508'),'action':'notifications_subscribe'}
        status, office_subscription = api(enabled, office_probe)
        check('office508 device can subscribe to permitted notifications', status == 200 and isinstance(office_subscription.get('notificationSession'),dict), office_subscription)
        office_session = office_subscription['notificationSession']
        office_poll = {'action':'notifications_poll','schoolId':school,'userId':office_session['userId'],'installationId':office_session['installationId'],'notificationToken':office_session['token']}
        status, office_result = api(enabled, office_poll)
        check('office508 device can poll scoped notifications', status == 200 and office_result.get('ok') is True, office_result)
        status, office_result = api(disabled, office_poll)
        check('office508 session cannot fall through legacy matching when policy disabled', status == 401 and office_result.get('code') == 'NOTIFICATION_SESSION_REVOKED', office_result)
        status, office_result = api(disabled, {**office_probe,'action':'office_sync','changes':[]})
        check('office508 sync cannot fall through legacy matching when policy disabled', status == 403 and office_result.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', office_result)
        saved_office_binding = sql("SELECT binding_payload::text FROM native_devices WHERE user_id='accountant';")
        sql("UPDATE native_devices SET binding_payload=jsonb_set(binding_payload,'{additionalDevices,0,credentialVersion508}','\"stale-fixture-version\"') WHERE user_id='accountant';")
        status, office_result = api(enabled, office_poll)
        check('office508 stale credential version revokes notification polling', status == 401 and office_result.get('code') == 'NOTIFICATION_SESSION_REVOKED', office_result)
        status, office_result = api(enabled, {**office_probe,'action':'office_sync','changes':[]})
        check('office508 stale credential version cannot become an unversioned sync session', status == 403 and office_result.get('code') == 'ACCOUNT_DEVICE_ALREADY_BOUND', office_result)
        sql("UPDATE native_devices SET binding_payload='"+saved_office_binding.replace("'","''")+"'::jsonb WHERE user_id='accountant';")
        grant = manager['managerCredential375']
        auth = {**base, 'username': 'admin508', 'installationId': 'synthetic-manager-phone-508', 'managerCredential375': grant}
        payload = {'changes': [{'path': ['v12', 'qualifications'], 'beforeExists': False, 'afterExists': True, 'before': None, 'after': []}]}
        wire = json.dumps(payload, separators=(',', ':'))
        operation = {'operationId': 'OP-synthetic508-receipt-0001', 'baseRevision': 0, 'createdAt': '2026-11-01T00:00:00Z', 'payload': payload, 'payloadJson': wire, 'payloadHash': hashlib.sha256(wire.encode()).hexdigest()}
        request = {**auth, 'action': 'sync_push', 'deviceId': auth['installationId'], 'operations': [operation]}
        status, applied = api(enabled, request)
        check('credential-authorized manager uses unchanged ACK mutation pipeline', status == 200 and operation['operationId'] in applied.get('acknowledgedOperationIds', []), applied)
        revision = sql("SELECT current_revision FROM schools WHERE id='SCH-QATEST';")
        status, replay = api(enabled, request)
        check('retry preserves exact original receipt without another revision', status == 200 and operation['operationId'] in replay.get('acknowledgedOperationIds', []) and sql("SELECT current_revision FROM schools WHERE id='SCH-QATEST';") == revision, replay)
        status, policy = api(enabled, {**auth, 'action': 'security_settings'})
        check('authenticated policy echoes effective first-login setting', status == 200 and policy.get('credentialFirstLogin508Enabled') is True and policy.get('requiresDeviceApproval') is False, policy)
        status, policy = api(enabled, {**auth, 'action': 'device_binding_status'})
        check('authenticated device policy is available', status == 200 and policy.get('credentialFirstLogin508Version') == 1, policy)
        check('device binding list contains only this schools five public accounts', len(policy.get('bindings', [])) == 5 and {r.get('userId') for r in policy['bindings']} == {'admin','parent','student','teacher','accountant'})
        check('device binding list excludes credentials and device hashes', all(set(r) == {'userId','name','username','limited','bound','boundAt','lastLoginAt','activeDevices','requiresDeviceApproval','credentialFirstLogin508Enabled','canResetCredentialDevice508','bindingRevision509','devices509'} for r in policy['bindings']) and all(value not in json.dumps(policy) for value in ['deviceHash','passwordHash','passwordSalt','notificationToken','installationHash']))
        check('reset eligibility is explicit for ordinary bound accounts and excludes admin', all(r['canResetCredentialDevice508'] is (r['userId'] != 'admin' and r['bound']) for r in policy['bindings']))
        status, denied = api(enabled, {**login('student508','synthetic-second-student-508'), 'action':'device_binding_status'})
        check('device binding list remains administrator scoped', status == 403 and denied.get('code') == 'FULL_ADMIN_REQUIRED', denied)
        target_hash = hashlib.sha256(b'synthetic-second-parent-508').hexdigest()
        sql("UPDATE native_devices SET binding_payload=jsonb_set(binding_payload, '{additionalDevices}', (SELECT jsonb_agg(CASE WHEN x->>'deviceHash'='"+target_hash+"' THEN jsonb_set(x,'{active}','false') ELSE x END) FROM jsonb_array_elements(binding_payload->'additionalDevices') x)) WHERE school_id='SCH-QATEST' AND user_id='parent';")
        status, revoked = api(enabled, login('parent508', 'synthetic-second-parent-508', True))
        check('explicit per-device revocation survives credential policy', status == 403 and revoked.get('code') == 'ACCOUNT_DEVICE_REVOKED', revoked)
        status, revoked_poll = api(enabled, notification_sessions['parent'])
        check('revoked credential device loses notification poll authorization', status == 401 and revoked_poll.get('code') == 'NOTIFICATION_SESSION_REVOKED', revoked_poll)
        status, revoked_mine = api(enabled, {**login('parent508','synthetic-second-parent-508',True),'action':'device_access_mine'})
        check('revoked credential device cannot read device-access requests', status == 403, revoked_mine)
        status, forbidden = api(enabled, {**login('student508', 'synthetic-second-student-508', True), 'action': 'sync_push', 'operations': [operation]})
        check('student cannot obtain administrator mutation rights', status == 403 and forbidden.get('code') == 'FULL_ADMIN_REQUIRED', forbidden)
        check('server operation count remains one', sql("SELECT count(*) FROM native_operations WHERE school_id='SCH-QATEST';") == '1')
        phase('run-auth-devices509-http-checks')
        extension_path = Path(__file__).resolve().parents[1]/'AuthDevices509'/'http509.py'
        spec = importlib.util.spec_from_file_location('auth_devices509', extension_path)
        extension = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(extension)
        extension.run(dict(api=api, check=check, checks=checks, sql=sql, enabled=enabled, disabled=disabled,
                           legacy=legacy, registration=registration, password=password, output=out))
        additional_path=Path(__file__).resolve().parents[1]/'Repair517'/'http_security.py'
        added_spec=importlib.util.spec_from_file_location('auth_security517',additional_path)
        added_module=importlib.util.module_from_spec(added_spec);added_spec.loader.exec_module(added_module)
        added_module.run(dict(api=api,check=check,checks=checks,sql=sql,enabled=enabled,disabled=disabled,legacy=legacy,registration=registration,password=password,output=out))

    except Exception as exc:
        if not failures:
            failures.append({'name': 'harness', 'detail': str(exc)})
    finally:
        phase('stop-owned-processes')
        for proc in reversed(processes):
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
        if pg_ctl_started:
            try:
                windows_pg_control(['-m', 'fast', '-w', '-t', '30', 'stop'], 'stop', 45)
                status, _ = windows_pg_control(['status'], 'status', 10)
                pg_ctl_stopped = status.returncode == 3
                if not pg_ctl_stopped:
                    failures.append({'name': 'owned PostgreSQL shutdown', 'detail': 'The synthetic runner cluster did not confirm stopped.'})
            except (OSError, subprocess.SubprocessError) as exc:
                failures.append({'name': 'owned PostgreSQL shutdown', 'detail': str(exc)})
        for stream in streams:
            stream.close()
        report = {'version': 508, 'realPostgreSQL': True, 'realHttp': True, 'syntheticOnly': True,
                  'passed': sum(item['passed'] for item in checks), 'checks': checks, 'failures': failures,
                  'workDirectory': str(work), 'processesStopped': all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP508.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
