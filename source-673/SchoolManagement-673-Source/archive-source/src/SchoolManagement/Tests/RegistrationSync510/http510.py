#!/usr/bin/env python3
"""Exercise the published electronic-registration rules through real HTTP and a fresh PostgreSQL cluster.

Generate inputs with: node Tests/RegistrationSync510/cases.cjs <output.json>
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
    ap.add_argument('--test-network', choices=('loopback','lan-fixture','vpn-fixture'), default='loopback')
    ap.add_argument('--pg-bin', required=True)
    ap.add_argument('--pg-lib', required=True)
    ap.add_argument('--server', required=True)
    ap.add_argument('--baseline-server', help='Optional untouched 509 executable for exact-original upgrade proof')
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--cases', required=True)
    ap.add_argument('--verify-receipt764', action='store_true')
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-registration510-', dir=out))
    pg = Path(args.pg_bin).resolve()
    server = Path(args.server).resolve()
    baseline_server = Path(args.baseline_server).resolve() if args.baseline_server else None
    operation_proofs = []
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
        print(json.dumps({'fixturePhase510': name}), flush=True)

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
        network = {'loopback': ('127.0.0.1','127.0.0.1'), 'lan-fixture': ('192.0.2.9','192.0.2.10'), 'vpn-fixture': ('10.87.10.1','10.87.10.2')}
        server_host, client_host = network[args.test_network]
        apiport = port() if args.test_network=='loopback' else 37100
        api_env = env.copy()
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-registration510-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
                       NativeApi__Enabled='true', NativeApi__AllowSchoolRegistration='true',
                       NativeApi__HostedRegistration489Enabled='true', NativeApi__HostedPublicEndpoint489='https://synthetic.example/api/sync',
                       NativeApi__CredentialFirstLogin508DisabledSchools='SCH-DENYAA',
                       ASPNETCORE_URLS=f'http://{server_host}:{apiport}', DOTNET_ENVIRONMENT='Production',
                       Logging__LogLevel__Default='Warning')
        if enabled is None:
            api_env.pop('NativeApi__CredentialFirstLogin508Enabled', None)
        else:
            api_env['NativeApi__CredentialFirstLogin508Enabled'] = str(enabled).lower()
        log = (work/(label+'.log')).open('w')
        streams.append(log)
        proc = subprocess.Popen([str(executable)], cwd=executable.parent, env=api_env, stdout=log, stderr=subprocess.STDOUT)
        processes.append(proc)
        url = f'http://{client_host}:{apiport}'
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
        assert fixtures['format'] == 'synthetic-registration-native510' and fixtures['syntheticOnly'] is True
        enabled = None
        def imported(snapshot, school_id):
            source = {'format':'school-ack317-export337','meta':{'schoolId':school_id,'revision':0,'tokenHash':hashlib.sha256(token.encode()).hexdigest()},'database':snapshot,'operations':[],'transactions':[],'parts':[],'changes':[],'devices':{},'deviceCommands':[]}
            request = urllib.request.Request(enabled+'/api/internal/native-import', json.dumps(source, ensure_ascii=False).encode(), {'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-registration510-bootstrap-only'})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, json.load(response)
        def prepare_case(index, case, prefix='CURRENT'):
            name = prefix+' '+case['name']
            school_id = 'SCH-REGISTRATION510-'+prefix+'-'+str(index).zfill(3)
            snapshot = json.loads(json.dumps(case['input']['before']))
            snapshot['settings']['schoolCode'] = school_id
            snapshot['v12']['tenant']['schoolId'] = school_id
            user = snapshot['users'][0]
            user.update(username='registrationadmin510',passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            if case.get('guardianDecisions'):
                parent = next(u for u in snapshot['users'] if u['role']=='parent')
                parent.update(username='guardian688',passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False)
            status, result = imported(snapshot,school_id)
            check(name+' exact synthetic import', status==200 and result.get('roundtripVerified') is True)
            device = 'SYNTHETIC-REGISTRATION510-'+prefix+'-'+str(index)
            auth = {'schoolId':school_id,'username':'registrationadmin510','password':password,'token':token,'installationId':device,'deviceId':device}
            if 'operations' in case:
                operations = json.loads(json.dumps(case['operations']))
            else:
                payload = {'changes':case['input']['changes']}
                wire = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',',':'))
                operations = [{'operationId':'OP-REGISTRATION510-'+prefix+'-'+str(index).zfill(4),'entityType':'v12','entityId':'registrationRequests','action':'Update','baseRevision':0,'createdAt':'2026-11-11T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}]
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
                check(name+' repaired capability preserves original Failed receipt',len(records)==len(ids) and all(row.get('status')=='Failed' and row.get('phase')=='Failed' and row.get('revision')==0 and row.get('retryable') is True and row.get('guardRetryVersion346')==1 and row.get(case.get('upgradeCapability','feeMutation470Version'))==1 and row.get('payloadHash')==operations[i]['payloadHash'] for i,row in enumerate(records)),previous)
            if upgraded:
                tampered=json.loads(json.dumps(request))
                tampered['operations'][0]['payload']['syntheticDifferentPayload510']=True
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
                    if case.get('guardianDecisions') and step==0:
                        guardian={**auth,'username':'guardian688','managerCredential375Version':1,'deviceId':'SYNTHETIC-FAMILY-688','installationId':'SYNTHETIC-FAMILY-688'}
                        code,view=api(enabled,{**guardian,'action':'account_login','passwordOnlyLogin461Version':1})
                        check(name+' guardian scoped login',code==200 and view.get('scoped') is True,{'status':code,'code':view.get('code')})
                        code,view=api(enabled,{**guardian,'action':'portal_sync','operations':[]})
                        projected=view.get('database',{}).get('yearTransitions',[])
                        targets={t['studentId']:[t['action'],t.get('toClassId')] for t in projected}
                        check(name+' guardian receives four exact destinations and no decision for fifth',code==200 and targets==case['guardianDecisions'],{'status':code,'targets':targets,'code':view.get('code')})
                    for table in case.get('verifyTables',[]):
                        expected=checkpoint['expected'];actual=intermediate.get('database',{})
                        for key in table:
                            expected=expected.get(key,[]) if isinstance(expected,dict) else None
                            actual=actual.get(key,[]) if isinstance(actual,dict) else None
                        check(name+' checkpoint '+str(step+1)+' exact '+'.'.join(table),expected==actual,{'expected':expected,'actual':actual})
            else:
                status, result = api(enabled,request)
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
                if 'expectedErrorCodes' in case:
                    expected_codes = case['expectedErrorCodes']
                    check(name+' explicit rejection code contract', isinstance(expected_codes,list) and bool(expected_codes) and all(isinstance(code,str) and re.fullmatch(r'[A-Z][A-Z0-9_]+',code) for code in expected_codes))
                    allowed = set(expected_codes)
                health_expected = {'health611.duplicate': 'STUDENT_HEALTH_DUPLICATE', 'health611.rebind': 'STUDENT_HEALTH_IDENTITY_IMMUTABLE', 'health611.delete': 'STUDENT_HEALTH_DELETE_FORBIDDEN'}
                if case['name']=='warehouse missing audit': allowed={'DOMAIN_GUARD_NOT_PORTED'}
                if case['name'] in health_expected: allowed = {health_expected[case['name']]}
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
            phase('start-untouched509-baseline')
            enabled,baseline_proc=launch_api('registration510-baseline509',False,baseline_server)
            for index,case in enumerate(fixtures['cases']):
                if not case.get('baselineRejected'):
                    continue
                state=prepare_case(index,case,'UPGRADE')
                status,result=api(enabled,state['request'])
                errors=result.get('rejectedOperations',[])
                check(state['name']+' reproduced unchanged509 failure',status==200 and not result.get('acknowledgedOperationIds') and any(row.get('errorCode')==case.get('baselineCode','BUSINESS_RULE_REJECTED') and (row.get('message')==case['baselineRejected'] or case.get('baselinePathPrefix') and row.get('message','').startswith(case['baselinePathPrefix'])) for row in errors),result)
                check(state['name']+' baseline failure leaves revision zero',sql("SELECT current_revision FROM schools WHERE id='"+state['school_id']+"';")=='0')
                _,receipt=api(enabled,{**state['auth'],'action':'sync_status','operationIds':[op['operationId'] for op in state['operations']]})
                check(state['name']+' baseline stores original Failed hash',len(receipt.get('operations',[]))==1 and receipt['operations'][0].get('status')=='Failed' and receipt['operations'][0].get('payloadHash')==state['operations'][0]['payloadHash'],receipt)
                upgrade_states.append(state)
            baseline_proc.terminate();baseline_proc.wait(timeout=15)
            check('only owned509 API stopped before candidate upgrade',baseline_proc.poll() is not None)
        phase('start-candidate-api-same-owned-database')
        enabled,current_proc764=launch_api('registration510',False)
        if args.verify_receipt764:
            if args.test_network != 'loopback' or not enabled.startswith('http://127.0.0.1:'):
                raise ValueError('Receipt test requires its own loopback test API')
            replay764 = work/'receipt-replay'
            cfg764 = replay764/'ApiFixture461'
            cfg764.mkdir(parents=True)
            (cfg764/'fixture-public.json').write_text(json.dumps(dict(
                loopbackOnly=True,apiPort=int(enabled.rsplit(':',1)[1]),pgPort=pgport,ownedProcess=current_proc764.pid,
                testBootstrapKey='synthetic-registration510-bootstrap-only')),encoding='utf-8')
            (cfg764/'FINAL_BINARY461.json').write_text(json.dumps(dict(
                sha256=hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest())),encoding='utf-8')
            script=Path(__file__).resolve().parents[1]/'Sync461'/'financial-replay-http.test.cjs'
            subprocess.run(['node','--test','--test-reporter=tap',str(script)],check=True,timeout=100,cwd=script.parents[2],
                           env=dict(os.environ,SCHOOL_REPLAY764_DIR=str(replay764),SCHOOL_REPLAY764_OWNER=str(current_proc764.pid)))
            result764=json.loads((replay764/'financial-replay-http461-results.json').read_text(encoding='utf-8'))
            check('immutable 100 receipt replay has one financial effect',result764['passed'] is True and
                  result764['firstServerMetrics']==result764['finalServerMetrics'] and
                  result764['finalRevision']==result764['appliedRevision']==result764['replayRevision'])
            (out/'RECEIPT764.json').write_text(json.dumps(result764,indent=2),encoding='utf-8')
        if 'admin720' in fixtures:
            import importlib.util
            spec=importlib.util.spec_from_file_location('http720',Path(__file__).resolve().parents[1]/'Admin720'/'http720.py')
            suite=importlib.util.module_from_spec(spec)
            spec.loader.exec_module(suite)
            suite.exercise(api,enabled,imported,check,fixtures['admin720'],password,token)
        for state in upgrade_states:
            verify_case(state,upgraded=True)
        phase('run-registration-approval-and-ack510')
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
        report = {'version': 510, 'realPostgreSQL': True, 'realHttp': True, 'syntheticOnly': True,
                  'passed': sum(item['passed'] for item in checks), 'checks': checks, 'failures': failures,
                  'workDirectory': str(work), 'processesStopped': all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'operationProofs': operation_proofs,
                  'ruleSha256': {name:hashlib.sha256((server.parent/'BusinessRules'/name).read_bytes()).hexdigest() for name in ['native-api337-registration.js','native-api337-financial.js','online-registration-core.js']},
                  'baselineServerAssemblySha256': hashlib.sha256((baseline_server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest() if baseline_server else None,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP_REGISTRATION510.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
