#!/usr/bin/env python3
"""Exercise the published academic-year rules through real HTTP and a fresh PostgreSQL cluster.

Generate inputs with: node Tests/AcademicSync510/cases510.cjs <output.json>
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
    ap.add_argument('--baseline-server', help='Optional untouched 509 executable for exact-original upgrade proof')
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--cases', required=True)
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-academic510-', dir=out))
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
        apiport = port()
        api_env = env.copy()
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-academic510-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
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
        assert fixtures['format'] == 'synthetic-academic-native510' and fixtures['syntheticOnly'] is True
        enabled = None

        def imported(snapshot, school_id):
            bundle = {'format':'school-ack317-export337','meta':{'schoolId':school_id,'revision':0,'tokenHash':hashlib.sha256(token.encode()).hexdigest()},'database':snapshot,'operations':[],'transactions':[],'parts':[],'changes':[],'devices':{},'deviceCommands':[]}
            request = urllib.request.Request(enabled+'/api/internal/native-import', json.dumps(bundle, ensure_ascii=False).encode(), {'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-academic510-bootstrap-only'})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.status, json.load(response)

        def prepare_case(index, case):
            school_id = case['before']['settings']['schoolCode']
            if not re.fullmatch(r'SCH-ACADEMIC510-[0-9]{3}', school_id):
                raise ValueError('Synthetic school id required')
            status, result = imported(case['before'], school_id)
            check(case['name']+' exact synthetic import',status==200 and result.get('roundtripVerified') is True,result)
            device = 'SYNTHETIC-ACADEMIC510-DEVICE-'+str(index)
            auth = {'schoolId':school_id,'username':'academicadmin510','password':password,'token':token,'installationId':device,'deviceId':device}
            stages = json.loads(json.dumps(case['stages']))
            operations = [op for stage in stages for op in stage['operations']]
            check(case['name']+' exact immutable original hashes',len({op['operationId'] for op in operations})==len(operations) and all(hashlib.sha256(op['payloadJson'].encode()).hexdigest()==op['payloadHash'] and json.loads(op['payloadJson'])==op['payload'] for op in operations))
            return {'case':case,'schoolId':school_id,'auth':auth,'stages':stages,'operations':operations,'original':json.dumps(operations,ensure_ascii=False,sort_keys=True)}

        def pushed(state, stage):
            results=[]
            for start in range(0,len(stage['operations']),20):
                status,result=api(enabled,{**state['auth'],'action':'sync_push','operations':stage['operations'][start:start+20]})
                results.append((status,result))
            return results

        def statuses(state, operations):
            out=[]
            for start in range(0,len(operations),50):
                status,result=api(enabled,{**state['auth'],'action':'sync_status','operationIds':[op['operationId'] for op in operations[start:start+50]]})
                if status!=200 or result.get('ok') is not True:
                    raise RuntimeError('Synthetic status failed: '+str(result))
                out.extend(result.get('operations',[]))
            return {row['operationId']:row for row in out}

        def revision(state):
            return int(sql("SELECT current_revision FROM schools WHERE id='"+state['schoolId']+"';"))

        def business_revisions(state):
            return int(sql("SELECT count(*) FROM native_changes WHERE school_id='"+state['schoolId']+"' AND jsonb_array_length(changes)>0;"))

        def business_signature(state):
            school=state['schoolId']
            return sql("SELECT md5((SELECT metadata::text FROM school_documents WHERE school_id='"+school+"')||COALESCE(string_agg(collection_path||'|'||entity_id||'|'||payload::text,E'\\n' ORDER BY collection_path,entity_id),'')) FROM school_records WHERE school_id='"+school+"';")

        def verify_case(state, upgraded=False):
            case,name=state['case'],state['case']['name']
            check(name+' original bytes and identifiers unchanged',state['original']==json.dumps(state['operations'],ensure_ascii=False,sort_keys=True))
            if upgraded:
                receipts=statuses(state,state['operations'])
                failed=[row for row in receipts.values() if row.get('status')=='Failed']
                check(name+' obsolete Failed final original is retryable with exact capability',len(failed)==1 and failed[0].get('phase')=='Failed' and failed[0].get('revision')==0 and failed[0].get('retryable') is True and failed[0].get('guardRetryVersion346')==1 and failed[0].get('yearCurriculum510Version')==1,failed)
                check(name+' Prepared and Failed originals keep every hash',len(receipts)==len(state['operations']) and all(receipts.get(op['operationId'],{}).get('payloadHash')==op['payloadHash'] and receipts[op['operationId']].get('phase') in ['Prepared','Failed'] for op in state['operations']),receipts)
            for n,stage in enumerate(state['stages']):
                label=name+' stage '+str(n)
                prior=revision(state);prior_business=business_revisions(state);prior_signature=business_signature(state)
                results=pushed(state,stage)
                receipts=statuses(state,stage['operations'])
                if stage['accepted']:
                    check(label+' complete real Applied ACK',all(status==200 and not result.get('rejectedOperations') for status,result in results) and len(receipts)==len(stage['operations']) and all(row.get('phase')=='Applied' and row.get('status')=='Applied' for row in receipts.values()),results)
                    check(label+' one atomic business revision',business_revisions(state)==prior_business+1,{'before':prior_business,'after':business_revisions(state)})
                    check(label+' hash-bound Applied originals',all(receipts[op['operationId']].get('payloadHash')==op['payloadHash'] and 0<receipts[op['operationId']].get('revision',0)<=revision(state) for op in stage['operations']),receipts)
                    committed_revision=revision(state);again=pushed(state,stage)
                    check(label+' exact retry has one effect',revision(state)==committed_revision and business_revisions(state)==prior_business+1 and all(row.get('alreadyApplied') is True for _,result in again for row in result.get('operations',[])),again)
                else:
                    errors=[row for _,result in results for row in result.get('rejectedOperations',[])]
                    allowed={'BUSINESS_RULE_REJECTED','JOURNAL_UNBALANCED','FINANCIAL_YEAR_CLOSED','DEFINITION_IN_USE','VALIDATION_FAILED','INVALID_DELTA','YEAR_ACADEMIC_HISTORY_IMMUTABLE'}
                    check(label+' typed final rejection without Applied receipt',all(status==200 for status,_ in results) and any(row.get('errorCode') in allowed for row in errors) and not any(row.get('phase')=='Applied' for row in receipts.values()),results)
                    check(label+' rejection preserves business data and effects',business_revisions(state)==prior_business and business_signature(state)==prior_signature)
                    check(label+' immutable Failed and Prepared receipt hashes',len(receipts)==len(stage['operations']) and any(row.get('status')=='Failed' for row in receipts.values()) and all(receipts[op['operationId']].get('payloadHash')==op['payloadHash'] for op in stage['operations']),receipts)
            if case['accepted']:
                final_revision=revision(state)
                second_device='SYNTHETIC-ACADEMIC510-SECOND-'+state['schoolId']
                status,pull=api(enabled,{**state['auth'],'deviceId':second_device,'installationId':second_device,'action':'pull'})
                check(name+' new second device pulls committed revision',status==200 and pull.get('ok') is True and pull.get('revision')==final_revision,pull)
                check(name+' second device receives exact curriculum and metadata',sorted(pull.get('database',{}).get('classCurricula',[]),key=lambda row:str(row['id']))==sorted(case['expectedCurricula'],key=lambda row:str(row['id'])),{'expected':case['expectedCurricula'],'actual':pull.get('database',{}).get('classCurricula')})
                check(name+' same academic year count',len(pull.get('database',{}).get('years',[]))==case['expectedYearCount'])
                for stage in state['stages']:
                    pushed(state,stage)
                check(name+' replay of entire offline chain does not duplicate',revision(state)==final_revision)
                check(name+' exactly the original durable operation count',sql("SELECT count(*) FROM native_operations WHERE school_id='"+state['schoolId']+"';")==str(len(state['operations'])))
                operation_proofs.append({'name':name,'schoolId':state['schoolId'],'upgradedSameOriginal':upgraded,'operationIds':[op['operationId'] for op in state['operations']],'payloadHashes':[op['payloadHash'] for op in state['operations']],'revision':final_revision,'retryNoDuplicate':True})

        upgrade_states=[]
        if baseline_server:
            phase('start-untouched509-baseline')
            enabled,baseline_proc=launch_api('academic510-baseline509',False,baseline_server)
            for index,case in enumerate(fixtures['cases']):
                if not case.get('baselineRejected'):
                    continue
                state=prepare_case(index,case)
                results=pushed(state,state['stages'][0])
                errors=[row for _,result in results for row in result.get('rejectedOperations',[])]
                check(case['name']+' reproduces exact unchanged509 failure',any(row.get('errorCode')=='BUSINESS_RULE_REJECTED' and row.get('message')==case['baselineRejected'] for row in errors),results)
                check(case['name']+' old failure has no business effect',business_revisions(state)==0)
                receipts=statuses(state,state['operations'])
                check(case['name']+' old failed original and prepared parts remain hash-bound',len(receipts)==len(state['operations']) and any(row.get('status')=='Failed' for row in receipts.values()) and all(receipts[op['operationId']].get('payloadHash')==op['payloadHash'] and receipts[op['operationId']].get('phase') in ['Prepared','Failed'] for op in state['operations']),receipts)
                upgrade_states.append(state)
            baseline_proc.terminate();baseline_proc.wait(timeout=15)
            check('only owned509 process stopped for in-place candidate upgrade',baseline_proc.poll() is not None)
        phase('start-candidate-same-owned-database')
        enabled,_=launch_api('academic510',False)
        for state in upgrade_states:
            verify_case(state,True)
        phase('run-academic-offline-and-guard-cases')
        for index,case in enumerate(fixtures['cases']):
            if baseline_server and case.get('baselineRejected'):
                continue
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
                  'baselineServerAssemblySha256': hashlib.sha256((baseline_server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest() if baseline_server else None,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP_ACADEMIC510.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
