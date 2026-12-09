#!/usr/bin/env python3
"""Exercise the published profile-edit rules through real HTTP and a fresh PostgreSQL cluster.

Generate inputs with: node Tests/ProfileEdits512/cases512.cjs <output.json>
Then run this script with --pg-bin, --pg-lib, --server, --source (API project
folder containing Sql/ and HostedSql/), --cases <output.json>, and --output.
Only a newly created synthetic cluster and API process are started/stopped.
The Windows startup/cleanup path uses PostgreSQL's normal restricted token.
"""
import argparse
import csv
import hashlib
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
    ap.add_argument('--cases', required=True)
    ap.add_argument('--node', default='node')
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-profile512-', dir=out))
    pg = Path(args.pg_bin).resolve()
    server = Path(args.server).resolve()
    source = Path(args.source).resolve()
    env = os.environ.copy()
    if os.name == 'nt':
        env['PATH'] = str(pg) + os.pathsep + env.get('PATH', '')
    else:
        env['LD_LIBRARY_PATH'] = args.pg_lib + os.pathsep + env.get('LD_LIBRARY_PATH', '')
    processes = []
    streams = []
    checks = []
    failures = []
    pg_ctl_started = False
    pg_ctl_stopped = True
    completed = {'accepted': 0, 'negative': 0, 'pull': 0, 'replay': 0}
    source_files = []
    def inventory():
        return {str(p.relative_to(server.parent)).replace(os.sep, '/'): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(server.parent.rglob('*')) if p.is_file()}
    runtime_before = inventory()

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
        print(json.dumps({'fixturePhase512': name}), flush=True)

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
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-profile512-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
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
    token = 'synthetic-school-token-508-only'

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
        enabled = launch_api('profile512', False)
        phase('run-profile-and-ack512')
        fixtures = json.loads(Path(args.cases).read_text(encoding='utf-8-sig'))
        assert fixtures['format'] == 'synthetic-profile-native512' and fixtures['syntheticOnly'] is True
        source_files = fixtures['sourceFiles']
        repo = source.parent.parent
        for item in source_files:
            target = (repo / item['path']).resolve()
            if not target.is_relative_to(repo):
                raise RuntimeError('Case source path escaped the repository')
            check('case source hash: '+item['path'], hashlib.sha256(target.read_bytes()).hexdigest()==item['sha256'])
        def imported(snapshot, school_id):
            source = {'format':'school-ack317-export337','meta':{'schoolId':school_id,'revision':0,'tokenHash':hashlib.sha256(token.encode()).hexdigest()},'database':snapshot,'operations':[],'transactions':[],'parts':[],'changes':[],'devices':{},'deviceCommands':[]}
            request = urllib.request.Request(enabled+'/api/internal/native-import', json.dumps(source, ensure_ascii=False).encode(), {'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-profile512-bootstrap-only'})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, json.load(response)
        for index, case in enumerate(fixtures['cases']):
            if not case['input']['changes']:
                continue
            name = case['name']
            school_id = 'SCH-PROFILE512-'+str(index).zfill(3)
            snapshot = case['input']['before']
            snapshot['settings']['schoolCode'] = school_id
            snapshot['v12']['tenant']['schoolId'] = school_id
            user = snapshot['users'][0]
            user.update(username='profileadmin512',passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)
            check(name+' exact synthetic import', status==200 and result.get('roundtripVerified') is True)
            device = 'SYNTHETIC-PROFILE512-DEVICE-'+str(index)
            auth = {'schoolId':school_id,'username':'profileadmin512','password':password,'token':token,'installationId':device,'deviceId':device}
            payload = {'changes':case['input']['changes']}
            wire = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',',':'))
            operation = {'operationId':'OP-PROFILE512-'+str(index).zfill(4),'entityType':case['entityType'],'entityId':case['entityId'],'action':'Update','baseRevision':0,'createdAt':'2026-11-11T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}
            request = {**auth,'action':'sync_push','operations':[operation]}
            status, result = api(enabled,request)
            if case['accepted']:
                check(name+' real Applied ACK',status==200 and operation['operationId'] in result.get('acknowledgedOperationIds',[]) and not result.get('rejectedOperations'),result)
                revision = sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")
                check(name+' revision committed',int(revision)>0)
                _, receipt = api(enabled,{**auth,'action':'sync_status','operationIds':[operation['operationId']]})
                rows = receipt.get('operations',[])
                check(name+' hash-bound durable Applied receipt',len(rows)==1 and rows[0].get('phase')=='Applied' and rows[0].get('status')=='Applied' and rows[0].get('payloadHash')==operation['payloadHash'] and rows[0].get('revision')==int(revision),receipt)
                _, replay = api(enabled,request)
                check(name+' exact retry does not duplicate',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")==revision and replay.get('operations') and all(row.get('alreadyApplied') is True for row in replay['operations']),replay)
                for expected in case.get('expected', []):
                    collection, entity_id, field = expected['collection'], expected['id'], expected['field']
                    assert collection in ['students', 'staff', 'teachers', 'users'] and re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', field) and re.fullmatch(r'[A-Za-z0-9_-]+', entity_id)
                    stored = sql("SELECT payload::text FROM school_records WHERE school_id='"+school_id+"' AND collection_path='[\""+collection+"\"]' AND entity_id='"+entity_id+"';")
                    actual = json.loads(stored) if stored else None
                    check(name+' canonical stored field '+collection+'.'+field, actual is not None and actual.get(field)==expected['value'])
                for table in case.get('protectedTables', []):
                    assert table in ['invoices','financialVouchers','payments','grades','monthlyAssessments','academicHistory','yearSnapshots','bookDistributions','attendance'], 'Unexpected protected history collection: '+str(table)
                    stored = sql("SELECT coalesce(jsonb_agg(payload ORDER BY entity_id), '[]'::jsonb)::text FROM school_records WHERE school_id='"+school_id+"' AND collection_path='[\""+table+"\"]';")
                    actual = sorted(json.loads(stored), key=lambda x: str(x.get('id', '')))
                    expected = sorted(snapshot.get(table, []), key=lambda x: str(x.get('id', '')))
                    check(name+' retains issued '+table, actual==expected)
                _, pull = api(enabled,{**auth,'installationId':'SYNTHETIC-PROFILE512-SECOND-'+str(index),'deviceId':'SYNTHETIC-PROFILE512-SECOND-'+str(index),'action':'sync_pull','after':0})
                check(name+' second device obtains committed revision',pull.get('ok') is True and pull.get('revision')==int(revision) and bool(pull.get('changes')),pull)
                check(name+' exactly one durable operation',sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"';")=='1')
                # Apply the actual server pull with the production delta engine,
                # independently of the database reads above. The helper prints
                # booleans only, never a workspace or synthetic login material.
                script = "const fs=require('node:fs'),D=require(process.argv[1]),p=JSON.parse(fs.readFileSync(0,'utf8'));const a=D.apply(p.before,p.changes);process.stdout.write(JSON.stringify({fields:p.expected.every(e=>(((a[e.collection]||[]).find(r=>String(r.id)===String(e.id))?.[e.field])??null)===e.value),history:p.protectedTables.every(k=>D.equal(a[k]||[],p.before[k]||[]))}));"
                applied = json.loads(run([args.node, '-e', script, str(repo/'Resources/Raw/operation-delta250.js')], input=json.dumps({'before':snapshot,'changes':pull['changes'],'expected':case.get('expected',[]),'protectedTables':case.get('protectedTables',[])}, ensure_ascii=False), timeout=30))
                check(name+' second device materializes correct profile fields', applied['fields'])
                check(name+' second device retains all issued history', applied['history'])
                completed['accepted'] += 1
                completed['pull'] += 1
                completed['replay'] += 1

            else:
                errors = result.get('rejectedOperations',[])
                allowed = {'BUSINESS_RULE_REJECTED','JOURNAL_UNBALANCED','FINANCIAL_YEAR_CLOSED','DEFINITION_IN_USE'}
                check(name+' typed rejection has no ACK',status==200 and operation['operationId'] not in result.get('acknowledgedOperationIds',[]) and any(row.get('operationId')==operation['operationId'] and row.get('errorCode') in allowed for row in errors),result)
                check(name+' rejection keeps revision unchanged',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                _, receipt = api(enabled,{**auth,'action':'sync_status','operationIds':[operation['operationId']]})
                rows = receipt.get('operations',[])
                check(name+' exact Failed receipt',len(rows)==1 and rows[0].get('status')=='Failed' and rows[0].get('revision')==0 and rows[0].get('payloadHash')==operation['payloadHash'],receipt)
                completed['negative'] += 1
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
        runtime_after = inventory()
        if runtime_after != runtime_before:
            failures.append({'name': 'runtime immutability', 'detail': 'Published runtime files changed while exercising HTTP profiles.'})
        report = {'version': 512, 'realPostgreSQL': True, 'realHttp': True, 'syntheticOnly': True,
                  'passed': sum(item['passed'] for item in checks), 'checks': checks, 'failures': failures,
                  'completedCases': completed, 'caseFileSha256': hashlib.sha256(Path(args.cases).read_bytes()).hexdigest(),
                  'sourceFiles': source_files, 'runtimeBefore': runtime_before, 'runtimeAfter': runtime_after, 'runtimeUnchanged': runtime_before==runtime_after,
                  'workDirectory': str(work), 'processesStopped': all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP_PROFILE512.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
