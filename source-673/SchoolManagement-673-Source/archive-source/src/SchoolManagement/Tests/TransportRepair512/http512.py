#!/usr/bin/env python3
"""Real loopback PostgreSQL/API acceptance; owns only a new synthetic cluster."""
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


HOSTED_SCHEMA512 = 'HostedSql/008_hosted_invites489.sql'


def hosted_schema_input512(source, published, allow_source_fixture=False):
    """Select one reviewed optional fixture without modifying the runtime.

    Desktop installers intentionally retain their original seven SQL files.
    This synthetic acceptance enables the optional hosted capability in its
    isolated fixture. Its invitation table may therefore be provisioned from
    the frozen source, but only with explicit caller opt-in.
    A present runtime copy must always match, even when that opt-in is given.
    """
    source = Path(source).resolve()
    published = Path(published).resolve()
    source_path = source / HOSTED_SCHEMA512
    if {path.name for path in (source/'HostedSql').glob('*.sql')} != {source_path.name}:
        raise ValueError('Only the reviewed optional hosted008 fixture is accepted')
    if any(path.name != source_path.name for path in (published/'HostedSql').glob('*.sql')):
        raise ValueError('Unexpected optional hosted runtime schema')
    manifest_path = source.parents[1] / 'ci/windows512-source-manifest.json'
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes)
    relative_source = source_path.relative_to(source.parents[1]).as_posix()
    entries = [item for item in manifest.get('files', []) if item.get('path') == relative_source]
    source_bytes = source_path.read_bytes()
    digest = hashlib.sha256(source_bytes).hexdigest()
    if (manifest.get('release') != 512 or len(entries) != 1
            or entries[0].get('bytes') != len(source_bytes)
            or entries[0].get('sha256') != digest or source_path.is_symlink()):
        raise ValueError('Optional hosted schema differs from the frozen source manifest')
    runtime_path = published / HOSTED_SCHEMA512
    if runtime_path.is_symlink():
        raise ValueError('Linked optional hosted runtime schema is not accepted')
    if runtime_path.exists():
        if not runtime_path.is_file() or runtime_path.read_bytes() != source_bytes:
            raise ValueError('Published optional hosted schema differs from the frozen source')
        selected = runtime_path
        origin = 'published-runtime'
    elif allow_source_fixture:
        selected = source_path
        origin = 'explicit-frozen-source-fixture'
    else:
        raise FileNotFoundError('Optional hosted schema is absent; explicit source-fixture opt-in is required')
    return source_bytes, {
        'schema': HOSTED_SCHEMA512, 'origin': origin, 'path': str(selected),
        'sourcePath': relative_source, 'bytes': len(source_bytes), 'sha256': digest,
        'sourceManifestSha256': hashlib.sha256(manifest_bytes).hexdigest(),
        'explicitSourceFixtureOptIn': bool(allow_source_fixture),
        'runtimeFilePresent': origin == 'published-runtime',
        'runtimeModified': False,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pg-bin', required=True)
    ap.add_argument('--pg-lib', required=True)
    ap.add_argument('--server', required=True)
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--cases', required=True)
    ap.add_argument('--allow-source-hosted-schema-fixture', action='store_true',
                    help='Explicitly provision optional hosted test schema from the frozen source when absent in the desktop runtime')
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-transport512-', dir=out))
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

    case_results = []
    runtime_rule_hashes = {}
    sql_hashes = {}
    source_hashes = {}
    fixtures = {}
    expected_rule_hashes = {}
    hosted_schema_provenance = {}
    repo = source.parents[1]
    cases_path = Path(args.cases).resolve()

    def sha(path):
        return hashlib.sha256(path.read_bytes()).hexdigest()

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
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-transport512-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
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
        phase('verify-actual-source-runtime-and-ui-payloads')
        fixtures = json.loads(cases_path.read_text(encoding='utf-8'))
        check('captured actual UI and original planner fixture contract', fixtures.get('format') == 'synthetic-transport-repair512' and fixtures.get('syntheticOnly') is True and fixtures.get('actualUiHandlers') is True and fixtures.get('originalQueuePlanner') is True)
        source_hashes = fixtures['sourceHashes']
        for relative, expected in source_hashes.items():
            check('captured UI input hash ' + relative, sha(repo / relative) == expected)
        registry = (source/'Infrastructure/NativeRules.cs').read_text(encoding='utf-8')
        names = re.findall(r'"([^"]+)"', re.search(r'_sources = new\[\] \{([\s\S]*?)\}\.Select', registry).group(1))
        for name in names:
            local = source/'BusinessRules'/(name+'.js')
            if not local.is_file():
                local = repo/'Resources/Raw'/(name+'.js')
            expected_rule_hashes[name+'.js'] = sha(local)
            runtime_rule_hashes[name+'.js'] = sha(server.parent/'BusinessRules'/(name+'.js'))
        check('all loaded native rules match the current source', runtime_rule_hashes == expected_rule_hashes)
        for script in sorted((source/'Sql').glob('*.sql')):
            relative = script.relative_to(source).as_posix()
            sql_hashes[relative] = sha(script)
            check('published SQL matches test schema ' + relative, sha(server.parent/relative) == sql_hashes[relative])
        hosted_schema_bytes, hosted_schema_provenance = hosted_schema_input512(
            source, server.parent, args.allow_source_hosted_schema_fixture)
        sql_hashes[HOSTED_SCHEMA512] = sha(source/HOSTED_SCHEMA512)
        check('reviewed optional hosted schema has explicit fixture/runtime provenance',
              hosted_schema_provenance['sha256'] == sql_hashes[HOSTED_SCHEMA512])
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
        for path in sorted((source/'Sql').glob('*.sql')):
            sql(path.read_text(encoding='utf-8-sig'))
        sql(hosted_schema_bytes.decode('utf-8-sig'))
        sql('GRANT CONNECT ON DATABASE school508 TO school508_app; GRANT USAGE ON SCHEMA public TO school508_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO school508_app; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO school508_app;')
        phase('start-synthetic-apis')
        enabled = launch_api('transport512', False)
        phase('prepare-ui-generated-transport-packets')
        fixtures = json.loads(Path(args.cases).read_text())
        assert fixtures['format'] == 'synthetic-transport-repair512' and fixtures['syntheticOnly'] is True and fixtures['actualUiHandlers'] is True and fixtures['originalQueuePlanner'] is True

        def seed(snapshot, school_id, alternate_password=None):
            snapshot = json.loads(json.dumps(snapshot))
            snapshot['settings']['schoolCode'] = school_id
            snapshot.setdefault('v12', {}).setdefault('tenant', {})['schoolId'] = school_id
            for user in snapshot['users']:
                chosen = alternate_password or password
                user.update(username='user-'+user['id'], passwordSalt=salt,
                            passwordHash='PBKDF2-SHA256$100000$'+hashlib.pbkdf2_hmac('sha256',chosen.encode(),salt.encode(),100000).hex(),
                            passwordAlgorithm='pbkdf2-sha256', mustChangePassword=False,
                            forcePasswordChange=False,passwordChangedAt='2026-11-01T00:00:00Z')
                user.pop('password',None)
            exported = {'format':'school-ack317-export337','meta':{'schoolId':school_id,'revision':0,'tokenHash':hashlib.sha256(token.encode()).hexdigest()},'database':snapshot,'operations':[],'transactions':[],'parts':[],'changes':[],'devices':{},'deviceCommands':[]}
            req = urllib.request.Request(enabled+'/api/internal/native-import',json.dumps(exported,ensure_ascii=False).encode(),{'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-transport512-bootstrap-only'})
            with urllib.request.urlopen(req,timeout=30) as response:
                result=json.load(response)
                check(school_id+' exact synthetic import',response.status==200 and result.get('roundtripVerified') is True)
            return snapshot

        def auth(school_id, user_id='ADMIN', device='SYNTHETIC-TRANSPORT512-MANAGER'):
            return {'schoolId':school_id,'username':'user-'+user_id,'password':password,
                    'token':token,'installationId':device,'deviceId':device,'managerCredential375Version':1}

        def original(changes, index, revision=0):
            payload={'changes':changes}
            wire=json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':'))
            return {'operationId':'OP-TRANSPORT512-'+str(index),'entityType':'transportAssignments','entityId':'TRANSPORT512','action':'Update','baseRevision':revision,'createdAt':'2026-11-11T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}

        def quoted(value):
            return "'" + str(value).replace("'", "''") + "'"

        def revision(school_id):
            return int(sql('SELECT current_revision FROM schools WHERE id='+quoted(school_id)+';'))

        def fingerprint(school_id):
            return sql("SELECT md5(COALESCE(string_agg(collection_path||':'||entity_id||':'||payload::text,'|' ORDER BY collection_path,entity_id),'')) FROM school_records WHERE school_id="+quoted(school_id)+';')

        def stored_rows(school_id, collection):
            path = json.dumps(collection, ensure_ascii=False, separators=(',',':'))
            wire = sql("SELECT COALESCE(jsonb_agg(payload ORDER BY entity_id),'[]'::jsonb)::text FROM school_records WHERE school_id="+quoted(school_id)+' AND collection_path='+quoted(path)+';')
            return json.loads(wire)

        def expected_rows_match(expected, actual, collection):
            if len(actual) != len(expected):
                return False
            by_id = {str(row['id']): row for row in actual}
            for original_row in expected:
                row = by_id.get(str(original_row['id']))
                if row is None:
                    return False
                wanted = json.loads(json.dumps(original_row))
                # This field is deliberately server-owned. The real validator
                # supplies it on receipt; clients keep their original payload.
                if collection[0] in ('transportTripEvents292','transportGps292') and not wanted.get('serverAt'):
                    stamp = row.get('serverAt')
                    if not isinstance(stamp,str) or not re.fullmatch(r'\d{4}-\d\d-\d\dT.+',stamp):
                        return False
                    wanted['serverAt'] = stamp
                if row != wanted:
                    return False
            return True

        def durable_receipt(school_id, operation, expected_status, expected_revision, label):
            status, receipt = api(enabled,{**auth(school_id),'action':'sync_status','operationIds':[operation['operationId']]})
            rows = receipt.get('operations',[])
            check(label+' original hash-bound durable receipt', status==200 and len(rows)==1 and rows[0].get('status')==expected_status and rows[0].get('phase')==expected_status and rows[0].get('payloadHash')==operation['payloadHash'] and rows[0].get('revision')==expected_revision,receipt)

        phase('run-real-ui-generated-transport-packets')
        for index, case in enumerate(fixtures['cases']):
            name=case['name'];school_id='SCH-TRN512-'+str(index).zfill(3)
            seed(case['before'],school_id)
            before_fingerprint=fingerprint(school_id)
            if case['accepted']:
                groups=case['groups']
                check(name+' captured original queue group count',len(groups)==case['productionBatchCount'] and len(groups)>0)
                for group_index, changes in enumerate(groups):
                    label=name+' group '+str(group_index+1)
                    old_revision=revision(school_id)
                    operation=original(changes,str(index)+'-'+str(group_index),old_revision)
                    wire=json.dumps(operation,ensure_ascii=False,sort_keys=True,separators=(',',':'))
                    status,result=api(enabled,{**auth(school_id),'action':'sync_push','operations':[operation]})
                    check(label+' real Applied ACK',status==200 and operation['operationId'] in result.get('acknowledgedOperationIds',[]) and not result.get('rejectedOperations'),result)
                    current=revision(school_id)
                    check(label+' advances committed revision',current>old_revision)
                    durable_receipt(school_id,operation,'Applied',current,label)
                    committed=fingerprint(school_id)
                    status,again=api(enabled,{**auth(school_id),'action':'sync_push','operations':[json.loads(wire)]})
                    check(label+' exact retry acknowledges original ID',status==200 and operation['operationId'] in again.get('acknowledgedOperationIds',[]) and again.get('operations') and all(row.get('alreadyApplied') is True for row in again['operations']),again)
                    check(label+' exact retry changes no revision or business row',revision(school_id)==current and fingerprint(school_id)==committed)
                    check(label+' original operation and hash are unchanged',json.dumps(operation,ensure_ascii=False,sort_keys=True,separators=(',',':'))==wire)
                for witness in case['witnesses']:
                    actual=stored_rows(school_id,witness['path'])
                    check(name+' exact synchronized rows '+'.'.join(witness['path']),expected_rows_match(witness['rows'],actual,witness['path']),{'expectedCount':len(witness['rows']),'actualCount':len(actual),'expected':witness['rows'],'actual':actual})
                if any(w['path']==['financialVouchers'] for w in case['witnesses']):
                    vouchers=stored_rows(school_id,['financialVouchers'])
                    sources=stored_rows(school_id,['vehicleMaintenance292'])+stored_rows(school_id,['fuelTransactions292'])
                    linked=[row for row in sources if row.get('expenseVoucherId')]
                    by_voucher={str(row['id']):row for row in vouchers}
                    check(name+' each linked source has one original posted expense',len({r['expenseVoucherId'] for r in linked})==len(linked) and all(str(r['expenseVoucherId']) in by_voucher and by_voucher[str(r['expenseVoucherId'])].get('status')=='posted' and float(by_voucher[str(r['expenseVoucherId'])]['amount'])==float(r.get('total',r.get('cost',r.get('amount',0)))) for r in linked))
                    lines=stored_rows(school_id,['v12','journalLines'])
                    by_journal={}
                    for line in lines:
                        by_journal.setdefault(str(line['journalId']),[]).append(line)
                    check(name+' every resulting journal is independently balanced',bool(by_journal) and all(len(rows)>=2 and abs(sum(float(r.get('debit',0))-float(r.get('credit',0)) for r in rows))<0.0001 for rows in by_journal.values()))
                status,pull=api(enabled,{**auth(school_id,device='SYNTHETIC-TRANSPORT512-SECOND'),'action':'sync_pull','after':0})
                pulled= set(c['path'][0] for c in pull.get('changes',[]) if c.get('path'))
                changed=set(c['path'][0] for c in case['changes'] if c.get('path'))
                check(name+' independent second device receives the committed changes',status==200 and pull.get('ok') is True and pull.get('revision')==revision(school_id) and changed.issubset(pulled),{'changed':sorted(changed),'pulled':sorted(pulled),'revision':pull.get('revision')})
                check(name+' operation store contains one record per original group',sql('SELECT count(*) FROM native_operations WHERE school_id='+quoted(school_id)+';')==str(len(groups)))
            else:
                operation=original(case['changes'],index)
                status,result=api(enabled,{**auth(school_id),'action':'sync_push','operations':[operation]})
                rejected=result.get('rejectedOperations',[])
                check(name+' typed rejection without ACK',status==200 and operation['operationId'] not in result.get('acknowledgedOperationIds',[]) and any(r.get('operationId')==operation['operationId'] and r.get('errorCode')=='BUSINESS_RULE_REJECTED' for r in rejected),result)
                check(name+' rejection keeps original committed revision',revision(school_id)==0)
                check(name+' rejection changes no original business rows',fingerprint(school_id)==before_fingerprint)
                durable_receipt(school_id,operation,'Failed',0,name)
                status,again=api(enabled,{**auth(school_id),'action':'sync_push','operations':[operation]})
                check(name+' same rejected operation remains unacknowledged',status==200 and operation['operationId'] not in again.get('acknowledgedOperationIds',[]) and any(r.get('operationId')==operation['operationId'] for r in again.get('rejectedOperations',[])),again)
                check(name+' rejected retry changes no revision or business row',revision(school_id)==0 and fingerprint(school_id)==before_fingerprint)
                check(name+' rejected retry keeps one original receipt',sql('SELECT count(*) FROM native_operations WHERE school_id='+quoted(school_id)+';')=='1')
            case_results.append({'name':name,'accepted':case['accepted'],'passed':True,'groups':case.get('productionBatchCount',1)})
        check('all positive and negative UI-derived cases executed',len(case_results)==len(fixtures['cases']) and sum(c['accepted'] for c in case_results)==fixtures['positiveCases'] and sum(not c['accepted'] for c in case_results)==fixtures['negativeCases'])
        check('native runtime rule files unchanged during HTTP checks',all(sha(server.parent/'BusinessRules'/name)==value for name,value in runtime_rule_hashes.items()))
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
        successful = not failures and len(case_results)==len(fixtures.get('cases',[])) and len(case_results)>0
        report = {'version':512,'realPostgreSQL':True,'realHttp':True,'syntheticOnly':True,
                  'actualUiHandlers':fixtures.get('actualUiHandlers') is True,'originalQueuePlanner':fixtures.get('originalQueuePlanner') is True,
                  'originalPayloadRetryVerified':successful,'secondDevicePullVerified':successful,'financialEffectsVerified':successful,
                  'positiveCases':fixtures.get('positiveCases',0),'negativeCases':fixtures.get('negativeCases',0),
                  'caseResults':case_results,'passed':sum(item['passed'] for item in checks),'checks':checks,'failures':failures,
                  'workDirectory':str(work),'processesStopped':all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'serverSha256':sha(server),'serverAssemblySha256':sha(server.parent/'SchoolManagement.SyncApi.dll'),
                  'runtimeRulesSha256':runtime_rule_hashes,'sqlSha256':sql_hashes,
                  'hostedSchemaProvenance512':hosted_schema_provenance,
                  'sourceHashes':source_hashes,'casesSha256':sha(cases_path)}
        (out/'HTTP_TRANSPORT_REPAIR512.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        print(json.dumps({'passed':report['passed'],'failures':failures,'cases':len(case_results),'processesStopped':report['processesStopped']},ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
