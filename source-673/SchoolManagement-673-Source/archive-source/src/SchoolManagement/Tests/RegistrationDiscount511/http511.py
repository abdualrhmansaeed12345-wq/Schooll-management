#!/usr/bin/env python3
"""Exercise the published discount-policy and electronic-registration rules through real HTTP and a fresh PostgreSQL cluster.

Generate inputs with: node Tests/RegistrationDiscount511/cases.cjs <output.json>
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
    ap.add_argument('--baseline-server', required=True, help='Untouched 510 executable for exact-original upgrade proof')
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--cases', required=True)
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-registration511-', dir=out))
    pg = Path(args.pg_bin).resolve()
    server = Path(args.server).resolve()
    baseline_server = Path(args.baseline_server).resolve() if args.baseline_server else None
    operation_proofs = []
    upgrade_states = []
    fixtures = {'cases': []}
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
        print(json.dumps({'fixturePhase511': name}), flush=True)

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

    def launch_api(label, enabled, executable=None):
        executable = executable or server
        apiport = port()
        api_env = env.copy()
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-registration511-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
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
        proc = subprocess.Popen([str(executable)], cwd=executable.parent, env=api_env, stdout=log, stderr=subprocess.STDOUT)
        processes.append(proc)
        url = f'http://127.0.0.1:{apiport}'
        for _ in range(150):
            if proc.poll() is not None:
                raise RuntimeError(label + ' exited: ' + (work/(label+'.log')).read_text()[-4000:])
            try:
                status, body = api(url, {'action': 'health'})
                if status == 200 and body.get('ok'):
                    return url, proc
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
        fixtures = json.loads(Path(args.cases).read_text(encoding='utf-8-sig'))
        assert fixtures['format'] == 'synthetic-registration-discount511' and fixtures['syntheticOnly'] is True
        enabled = None
        def imported(snapshot, school_id):
            source = {'format':'school-ack317-export337','meta':{'schoolId':school_id,'revision':0,'tokenHash':hashlib.sha256(token.encode()).hexdigest()},'database':snapshot,'operations':[],'transactions':[],'parts':[],'changes':[],'devices':{},'deviceCommands':[]}
            request = urllib.request.Request(enabled+'/api/internal/native-import', json.dumps(source, ensure_ascii=False).encode(), {'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-registration511-bootstrap-only'})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, json.load(response)
        def prepare_case(index, case, prefix='CURRENT'):
            name = prefix+' '+case['name']
            school_id = 'SCH-REGISTRATION511-'+prefix+'-'+str(index).zfill(3)
            snapshot = json.loads(json.dumps(case['input']['before']))
            snapshot['settings']['schoolCode'] = school_id
            snapshot['v12']['tenant']['schoolId'] = school_id
            user = snapshot['users'][0]
            user.update(username='registrationadmin510',passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)
            check(name+' exact synthetic import', status==200 and result.get('roundtripVerified') is True)
            device = 'SYNTHETIC-REGISTRATION511-'+prefix+'-'+str(index)
            auth = {'schoolId':school_id,'username':'registrationadmin510','password':password,'token':token,'installationId':device,'deviceId':device}
            if 'operations' in case:
                operations = json.loads(json.dumps(case['operations']))
            else:
                payload = {'changes':case['input']['changes']}
                wire = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',',':'))
                operations = [{'operationId':'OP-REGISTRATION511-'+prefix+'-'+str(index).zfill(4),'entityType':'v12','entityId':'registrationRequests','action':'Update','baseRevision':0,'createdAt':'2026-11-11T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}]
            for operation in operations:
                check(name+' original payload hash '+operation['operationId'],hashlib.sha256(operation['payloadJson'].encode()).hexdigest()==operation['payloadHash'])
            request = {**auth,'action':'sync_push','operations':operations}
            return {'name':name,'school_id':school_id,'auth':auth,'operations':operations,'request':request,'case':case,'wire':json.dumps(request,ensure_ascii=False,sort_keys=True)}
        def verify_case(state, upgraded=False):
            name,school_id,auth,operations,request,case = (state[key] for key in ['name','school_id','auth','operations','request','case'])
            ids = [op['operationId'] for op in operations]
            check(name+' submitted original bytes and IDs unchanged',state['wire']==json.dumps(request,ensure_ascii=False,sort_keys=True))
            if upgraded:
                _, previous = api(enabled,{**auth,'action':'sync_status','operationIds':ids})
                records = previous.get('operations',[])
                check(name+' repaired capability preserves original Failed receipt',len(records)==len(ids) and all(row.get('status')=='Failed' and row.get('phase')=='Failed' and row.get('revision')==0 and row.get('retryable') is True and row.get('guardRetryVersion346')==1 and row.get('feeMutation470Version')==1 and row.get('payloadHash')==operations[i]['payloadHash'] for i,row in enumerate(records)),previous)
            if upgraded:
                tampered=json.loads(json.dumps(request))
                tampered['operations'][0]['payload']['syntheticDifferentPayload511']=True
                tampered['operations'][0]['payloadJson']=json.dumps(tampered['operations'][0]['payload'],ensure_ascii=False,sort_keys=True,separators=(',',':'))
                tampered['operations'][0]['payloadHash']=hashlib.sha256(tampered['operations'][0]['payloadJson'].encode()).hexdigest()
                _,changed=api(enabled,tampered)
                check(name+' same ID with changed payload cannot replace failed original',not changed.get('acknowledgedOperationIds') and any(row.get('errorCode')=='OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD' for row in changed.get('rejectedOperations',[])),changed)
                check(name+' changed payload probe leaves revision zero',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
            if case.get('checkpoints'):
                result={'acknowledgedOperationIds':[],'rejectedOperations':[],'operations':[]}
                status=200
                for step,checkpoint in enumerate(case['checkpoints']):
                    selected=[op for op in operations if op['operationId'] in checkpoint['operationIds']]
                    code,reply=api(enabled,{**request,'operations':selected})
                    check(name+' checkpoint '+str(step+1)+' Applied ACK',code==200 and all(op['operationId'] in reply.get('acknowledgedOperationIds',[]) for op in selected) and not reply.get('rejectedOperations'),reply)
                    for key in result:
                        result[key].extend(reply.get(key,[]))
                    second='SYNTHETIC-CHECKPOINT-'+str(step)+'-'+school_id
                    _,intermediate=api(enabled,{**auth,'installationId':second,'deviceId':second,'action':'pull'})
                    check(name+' checkpoint '+str(step+1)+' pull succeeded',intermediate.get('ok') is True,intermediate)
                    for table in case.get('verifyTables',[]):
                        expected=checkpoint['expected'];actual=intermediate.get('database',{})
                        for key in table:
                            expected=expected.get(key,[]) if isinstance(expected,dict) else None
                            actual=actual.get(key,[]) if isinstance(actual,dict) else None
                        check(name+' checkpoint '+str(step+1)+' exact '+'.'.join(table),expected==actual,{'expected':expected,'actual':actual})
            else:
                status, result = api(enabled,request)
            if case.get('authenticationRejected'):
                # Disabled accounts fail before an operation receipt can exist.
                # Require that boundary explicitly, then inspect only this
                # isolated fixture's SQL to prove that no business state changed.
                check(name+' disabled account has typed login denial and no ACK',status==403 and result.get('code')=='LOGIN_FAILED' and not result.get('acknowledgedOperationIds'),result)
                check(name+' authentication rejection keeps revision unchanged',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                check(name+' authentication rejection creates no operation',sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"';")=='0')
                denied_status,denied=api(enabled,{**auth,'installationId':'SYNTHETIC-DENIED-'+school_id,'deviceId':'SYNTHETIC-DENIED-'+school_id,'action':'pull'})
                check(name+' second disabled device also cannot read school data',denied_status==403 and denied.get('code')=='LOGIN_FAILED' and 'database' not in denied,denied)
                for table in case.get('verifyTables',[]):
                    expected=case['input']['before']
                    for key in table:
                        expected=expected.get(key,[]) if isinstance(expected,dict) else None
                    collection=json.dumps(table,separators=(',',':')).replace("'","''")
                    actual=json.loads(sql("SELECT coalesce(jsonb_agg(payload ORDER BY position),'[]'::jsonb) FROM school_records WHERE school_id='"+school_id+"' AND collection_path='"+collection+"';"))
                    check(name+' authentication rejection has no business effect '+'.'.join(table),expected==actual,{'expected':expected,'actual':actual})
                return
            if case['accepted']:
                check(name+' real Applied ACK',status==200 and all(id in result.get('acknowledgedOperationIds',[]) for id in ids) and not result.get('rejectedOperations'),result)
                revision = sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")
                check(name+' revision committed',int(revision)>0)
                _, receipt = api(enabled,{**auth,'action':'sync_status','operationIds':ids})
                rows = {r['operationId']:r for r in receipt.get('operations',[])}
                check(name+' hash-bound durable Applied receipts',len(rows)==len(ids) and all(rows.get(op['operationId'],{}).get('phase')=='Applied' and rows[op['operationId']].get('status')=='Applied' and rows[op['operationId']].get('payloadHash')==op['payloadHash'] and 0<rows[op['operationId']].get('revision',0)<=int(revision) for op in operations),receipt)
                _, replay = api(enabled,request)
                check(name+' exact retry does not duplicate',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")==revision and len(replay.get('operations',[]))==len(ids) and all(row.get('alreadyApplied') is True for row in replay['operations']),replay)
                second_device = 'SYNTHETIC-SECOND-'+school_id
                _, pull = api(enabled,{**auth,'installationId':second_device,'deviceId':second_device,'action':'pull'})
                check(name+' second device obtains committed revision',pull.get('ok') is True and pull.get('revision')==int(revision),pull)
                for table in case.get('verifyTables', []):
                    wanted = case['input']['after']
                    actual = pull.get('database', {})
                    for key in table:
                        wanted = wanted.get(key, []) if isinstance(wanted,dict) else None
                        actual = actual.get(key, []) if isinstance(actual,dict) else None
                    check(name+' second device exact '+'.'.join(table),wanted == actual,{'expected':wanted,'actual':actual})
                check(name+' exact durable operation count',sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"';")==str(len(ids)))
                operation_proofs.append({'name':name,'schoolId':school_id,'upgradedSameOriginal':upgraded,'operationIds':ids,'payloadHashes':[op['payloadHash'] for op in operations],'revision':int(revision),'retryNoDuplicate':True})
            else:
                errors = result.get('rejectedOperations',[])
                allowed = {'BUSINESS_RULE_REJECTED','JOURNAL_UNBALANCED','FINANCIAL_YEAR_CLOSED','DEFINITION_IN_USE','VALIDATION_FAILED'}
                check(name+' typed rejection has no ACK',status==200 and not any(id in result.get('acknowledgedOperationIds',[]) for id in ids) and any(row.get('operationId') in ids and row.get('errorCode') in allowed for row in errors),result)
                check(name+' rejection keeps revision unchanged',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                _, receipt = api(enabled,{**auth,'action':'sync_status','operationIds':ids})
                rows = receipt.get('operations',[])
                check(name+' exact Failed receipt',len(rows)==len(ids) and all(rows[i].get('status')=='Failed' and rows[i].get('revision')==0 and rows[i].get('payloadHash')==op['payloadHash'] for i,op in enumerate(operations)),receipt)
                second='SYNTHETIC-REJECTED-'+school_id
                _,unchanged=api(enabled,{**auth,'installationId':second,'deviceId':second,'action':'pull'})
                check(name+' rejected original remains readable with zero revision',unchanged.get('ok') is True and unchanged.get('revision')==0,unchanged)
                for table in case.get('verifyTables',[]):
                    expected=case['input']['before'];actual=unchanged.get('database',{})
                    for key in table:
                        expected=expected.get(key,[]) if isinstance(expected,dict) else None
                        actual=actual.get(key,[]) if isinstance(actual,dict) else None
                    check(name+' rejection has no business effect '+'.'.join(table),expected==actual,{'expected':expected,'actual':actual})
        upgrade_states=[]
        if baseline_server:
            phase('start-untouched510-baseline')
            enabled,baseline_proc=launch_api('registration511-baseline510',False,baseline_server)
            for index,case in enumerate(fixtures['cases']):
                if not case.get('baselineRejected'):
                    continue
                state=prepare_case(index,case,'UPGRADE')
                status,result=api(enabled,state['request'])
                errors=result.get('rejectedOperations',[])
                check(state['name']+' reproduced unchanged510 failure',status==200 and not result.get('acknowledgedOperationIds') and any(row.get('errorCode')=='BUSINESS_RULE_REJECTED' and row.get('message')==case['baselineRejected'] for row in errors),result)
                check(state['name']+' baseline failure leaves revision zero',sql("SELECT current_revision FROM schools WHERE id='"+state['school_id']+"';")=='0')
                _,receipt=api(enabled,{**state['auth'],'action':'sync_status','operationIds':[op['operationId'] for op in state['operations']]})
                check(state['name']+' baseline stores original Failed hash',len(receipt.get('operations',[]))==1 and receipt['operations'][0].get('status')=='Failed' and receipt['operations'][0].get('payloadHash')==state['operations'][0]['payloadHash'],receipt)
                upgrade_states.append(state)
            baseline_proc.terminate();baseline_proc.wait(timeout=15)
            check('only owned510 API stopped before candidate upgrade',baseline_proc.poll() is not None)
        phase('start-candidate-api-same-owned-database')
        enabled,_=launch_api('registration511',False)
        for state in upgrade_states:
            verify_case(state,upgraded=True)
        phase('run-registration-approval-and-ack511')
        for index,case in enumerate(fixtures['cases']):
            if case['input']['changes']:
                verify_case(prepare_case(index,case))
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
        report = {'version': 511, 'realPostgreSQL': True, 'realHttp': True, 'syntheticOnly': True,
                  'passed': sum(item['passed'] for item in checks), 'checks': checks, 'failures': failures,
                  'workDirectory': str(work), 'processesStopped': all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'operationProofs': operation_proofs,
                  'baselineSourceCommit': '58f06fca7ee7884c34a320182d96733cb7b0050a',
                  'baseline510DiscountRejected': not failures and len(upgrade_states)==sum(bool(c.get('baselineRejected')) for c in fixtures['cases']) and len(upgrade_states)>0,
                  'originalOperationBytesPreserved': not failures and all(c['passed'] for c in checks if 'submitted original bytes and IDs unchanged' in c['name']) and bool(operation_proofs),
                  'sameOperationAcceptedAfterUpgrade': not failures and sum(bool(p['upgradedSameOriginal']) for p in operation_proofs)==len(upgrade_states) and len(upgrade_states)>0,
                  'duplicateRetryHasSingleEffect': not failures and bool(operation_proofs) and all(p['retryNoDuplicate'] for p in operation_proofs),
                  'secondDevicePullVerified': not failures and bool(operation_proofs) and all(c['passed'] for c in checks if 'second device' in c['name']),
                  'ruleSha256': {name:hashlib.sha256((server.parent/'BusinessRules'/name).read_bytes()).hexdigest() for name in ['native-api337-registration.js','native-api337-financial.js','online-registration-core.js']},
                  'baselineServerAssemblySha256': hashlib.sha256((baseline_server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest() if baseline_server else None,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP_REGISTRATION511.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
