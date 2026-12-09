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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pg-bin', required=True)
    ap.add_argument('--pg-lib', required=True)
    ap.add_argument('--server', required=True)
    ap.add_argument('--source', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--cases', required=True)
    args = ap.parse_args()
    out = Path(args.output).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-transport509-', dir=out))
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
        print(json.dumps({'fixturePhase509': name}), flush=True)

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
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-transport509-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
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
        enabled = launch_api('transport509', False)
        phase('run-real-transport509-guards-and-scoped-portals')
        fixtures = json.loads(Path(args.cases).read_text())
        assert fixtures['format'] == 'synthetic-transport509' and fixtures['syntheticOnly'] is True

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
            req = urllib.request.Request(enabled+'/api/internal/native-import',json.dumps(exported,ensure_ascii=False).encode(),{'Content-Type':'application/json','X-Bootstrap-Key':'synthetic-transport509-bootstrap-only'})
            with urllib.request.urlopen(req,timeout=30) as response:
                result=json.load(response)
                check(school_id+' exact synthetic import',response.status==200 and result.get('roundtripVerified') is True)
            return snapshot

        def auth(school_id, user_id='ADMIN', device='SYNTHETIC-TRANSPORT509-MANAGER'):
            return {'schoolId':school_id,'username':'user-'+user_id,'password':password,
                    'token':token,'installationId':device,'deviceId':device,'managerCredential375Version':1}

        def original(changes, index, revision=0):
            payload={'changes':changes}
            wire=json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':'))
            return {'operationId':'OP-TRANSPORT509-'+str(index),'entityType':'transportAssignments','entityId':'TRANSPORT509','action':'Update','baseRevision':revision,'createdAt':'2026-11-11T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}

        for index, case in enumerate(fixtures['cases']):
            name=case['name'];school_id='SCH-TRN509-'+str(index).zfill(3)
            seed(case['before'],school_id)
            operation=original(case['changes'],index)
            status,result=api(enabled,{**auth(school_id),'action':'sync_push','operations':[operation]})
            if case['accepted']:
                check(name+' real native Applied ACK',status==200 and operation['operationId'] in result.get('acknowledgedOperationIds',[]) and not result.get('rejectedOperations'),result)
                revision=sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")
                _,receipt=api(enabled,{**auth(school_id),'action':'sync_status','operationIds':[operation['operationId']]})
                rows=receipt.get('operations',[])
                check(name+' exact hash-bound durable receipt',len(rows)==1 and rows[0].get('status')=='Applied' and rows[0].get('phase')=='Applied' and rows[0].get('payloadHash')==operation['payloadHash'] and rows[0].get('revision')==int(revision),receipt)
                _,again=api(enabled,{**auth(school_id),'action':'sync_push','operations':[operation]})
                check(name+' retry adds no revision or duplicate charge',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")==revision and again.get('operations') and all(row.get('alreadyApplied') is True for row in again['operations']),again)
                check(name+' exactly one linked payroll deduction',sql("SELECT count(*) FROM school_records WHERE school_id='"+school_id+"' AND collection_path='[\"salaryDeductions\"]' AND payload->>'source'='staffTransport509';")=='1')
                _,pull=api(enabled,{**auth(school_id,device='SYNTHETIC-TRANSPORT509-SECOND'),'action':'sync_pull','after':0})
                check(name+' independent manager obtains committed delta',pull.get('ok') is True and pull.get('revision')==int(revision) and any(c['path'][0]=='salaryDeductions' for c in pull.get('changes',[])),pull)
                teacher_status,teacher=api(enabled,{**auth(school_id,'T1','SYNTHETIC-TEACHER-PAYROLL509'),'action':'account_login','passwordOnlyLogin461Version':1})
                projected=teacher.get('database') or {};deductions=projected.get('salaryDeductions',[]);requests=projected.get('transportRequests292',[])
                expected_deduction=case['after']['salaryDeductions'][0];expected_request=case['after']['transportRequests292'][0]
                check(name+' teacher receives own committed request and payroll deduction state',teacher_status==200 and teacher.get('scoped') is True and len(deductions)==1 and deductions[0].get('staffId')=='ST1' and deductions[0].get('amount')==expected_deduction['amount'] and deductions[0].get('active')==expected_deduction.get('active') and len(requests)==1 and requests[0].get('status')==expected_request['status'],teacher)
            else:
                check(name+' typed rejection without ACK',status==200 and operation['operationId'] not in result.get('acknowledgedOperationIds',[]) and any(r.get('operationId')==operation['operationId'] for r in result.get('rejectedOperations',[])),result)
                check(name+' rejected packet has no partial commit',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                _,receipt=api(enabled,{**auth(school_id),'action':'sync_status','operationIds':[operation['operationId']]})
                rows=receipt.get('operations',[])
                check(name+' exact Failed0 receipt retained',len(rows)==1 and rows[0].get('status')=='Failed' and rows[0].get('revision')==0 and rows[0].get('payloadHash')==operation['payloadHash'],receipt)

        from datetime import datetime, timezone
        today=datetime.now(timezone.utc).date().isoformat()
        driver_fixture=fixtures['driverFixture']
        for leave in driver_fixture['v12']['leaveRequests']:
            leave.update(from_=today)
            leave['from']=today;leave['to']=today;leave['decidedAt']=today+'T00:00:00Z'
            leave.pop('from_',None)
        # A pending request must remain invisible even when it belongs to this bus.
        driver_fixture['v12']['leaveRequests'].append({'id':'PENDING509','studentId':'S1','yearId':'Y1','requestType':'earlyLeave','status':'قيد المراجعة','from':today,'to':today,'reason':'PRIVATE-PENDING-REASON'})
        school_id='SCH-TRN509-DRIVER';seed(driver_fixture,school_id)
        driver_auth=auth(school_id,'DRIVER1','SYNTHETIC-TRANSPORT509-DRIVER-ONE')
        status,login_result=api(enabled,{**driver_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        check('driver logs in through actual scoped account path',status==200 and login_result.get('scoped') is True and login_result.get('user',{}).get('role')=='driver',login_result)
        status,view=api(enabled,{**driver_auth,'action':'portal_sync','operations':[],'scopedDelta349':1,'portalConditional403Version':1})
        data=view.get('database') or {}
        check('driver login and refresh declare scoped transport protocol509',login_result.get('database',{}).get('driverTransport509',{}).get('version509')==1 and data.get('driverTransport509',{}).get('version509')==1)
        check('driver receives only the assigned bus pupil',status==200 and [s['id'] for s in data.get('students',[])]==['S1'],view)
        encoded=json.dumps(data,ensure_ascii=False)
        check('driver has no pupil finance grades health leave-reason or other bus data',all(secret not in encoded for secret in ['PRIVATE-MEDICAL','PRIVATE-HOME','PRIVATE-OTHER','PRIVATE-GRADE','PRIVATE-LEAVE','PRIVATE-PENDING','987654','33333','44444']) and all(k not in data for k in ['invoices','financialVouchers','grades','salaryDeductions']))
        notices=data.get('v12',{}).get('notifications',[])
        check('only administration-approved leave generates a current-day alert',len(notices)==1 and notices[0].get('sourceId')=='L1' and notices[0].get('date')==today,notices)
        _,repeat=api(enabled,{**driver_auth,'action':'portal_sync','operations':[]})
        check('repeat refresh has one stable notification identity',len(repeat.get('database',{}).get('v12',{}).get('notifications',[]))==1 and repeat['database']['v12']['notifications'][0]['id']==notices[0]['id'])
        status,denied=api(enabled,{**driver_auth,'action':'sync_pull','after':0})
        check('driver cannot request an administrative school snapshot',status==403,denied)
        status,denied=api(enabled,{**driver_auth,'action':'sync_push','operations':[original([],999)]})
        check('driver cannot submit administrative financial or transport writes',status==403,denied)
        # Another school has an independent password; client-supplied identifiers
        # and this school's key cannot turn a foreign account into a roster grant.
        other_id='SCH-TRN509-OTHER';seed(driver_fixture,other_id,'DifferentSynthetic509Password')
        status,denied=api(enabled,{**driver_auth,'schoolId':other_id,'action':'portal_sync','operations':[]})
        check('other school refuses the original driver credentials',status in (401,403),denied)

        # Transfer using the real guarded route edit and original immutable delta.
        script="const fs=require('fs'),{T,D}=require(process.argv[1]);const b=JSON.parse(fs.readFileSync(0,'utf8')),a=JSON.parse(JSON.stringify(b));T.saveRoute(a,a.users[0],{...a.routes.find(r=>r.id==='R1'),driverId:'D2'});process.stdout.write(JSON.stringify(D.diff(b,a)));"
        changes=json.loads(run(['node','-e',script,str(Path(__file__).with_name('fixture.cjs'))],input=json.dumps(driver_fixture)))
        transfer=original(changes,'ROUTE-TRANSFER',0)
        _,transfer_result=api(enabled,{**auth(school_id),'action':'sync_push','operations':[transfer]})
        check('actual route transfer commits with an Applied ACK',transfer['operationId'] in transfer_result.get('acknowledgedOperationIds',[]) and not transfer_result.get('rejectedOperations'),transfer_result)
        _,moved=api(enabled,{**driver_auth,'action':'portal_sync','operations':[],'revision':view.get('revision',0),'viewHash349':view.get('viewHash349'),'scopedDelta349':1,'portalConditional403Version':1})
        check('driver scoped refresh supplies removal delta after reassignment',moved.get('ok') is True and (moved.get('viewMode349')=='delta' and bool(moved.get('changes349')) or moved.get('database',{}).get('students')==[]),moved)
        _,fresh=api(enabled,{**driver_auth,'action':'portal_sync','operations':[]})
        check('previous driver no longer receives pupil or leave notice',fresh.get('database',{}).get('students')==[] and fresh.get('database',{}).get('v12',{}).get('notifications')==[],fresh)
        _,new_driver=api(enabled,{**auth(school_id,'DRIVER2','SYNTHETIC-TRANSPORT509-DRIVER-TWO'),'action':'account_login','passwordOnlyLogin461Version':1})
        check('new assigned driver receives the transferred pupil without private fields',new_driver.get('scoped') is True and sorted(s['id'] for s in new_driver.get('database',{}).get('students',[]))==['S1','S2'] and 'PRIVATE-MEDICAL' not in json.dumps(new_driver),new_driver)

        for index,denial in enumerate([{'roleTemplateActive':False},{'v12Permissions':{'transport':{'view':False}}}]):
            denied_fixture=json.loads(json.dumps(fixtures['driverFixture']))
            next(u for u in denied_fixture['users'] if u['id']=='DRIVER1').update(denial)
            denied_school='SCH-TRN509-DENIED-'+str(index);seed(denied_fixture,denied_school)
            _,denied_view=api(enabled,{**auth(denied_school,'DRIVER1','SYNTHETIC-DENIED-DRIVER509-'+str(index)),'action':'account_login','passwordOnlyLogin461Version':1})
            check('driver disabled permission '+str(index)+' is denied at the authoritative projection',denied_view.get('scoped') is True and denied_view.get('database',{}).get('students')==[] and denied_view.get('database',{}).get('v12',{}).get('notifications')==[],denied_view)

        direction_cases=[('both',[('morning','D1'),('return','D2')],{'DRIVER1':(['S1','S4'],1),'DRIVER2':(['S2','S3','S4'],0)}),
                         ('return-substitute',[('return','D2')],{'DRIVER1':(['S1','S4'],1),'DRIVER2':(['S2','S3','S4'],0)}),
                         ('morning-substitute',[('morning','D2')],{'DRIVER1':(['S3','S4'],0),'DRIVER2':(['S1','S2','S4'],1)})]
        for label,trips,expected in direction_cases:
            directed=json.loads(json.dumps(fixtures['driverDirectionsFixture']))
            for leave in directed['v12']['leaveRequests']:
                leave['from']=today;leave['to']=today;leave['decidedAt']=today+'T00:00:00Z'
            directed['transportTrips292']=[{'id':'TRIP-'+direction,'naturalKey':'Y1|R1|'+today+'|'+direction,'routeId':'R1','busId':'B1','yearId':'Y1','date':today,'direction':direction,'driverId':driver,'status':'scheduled','active':True} for direction,driver in trips]
            directed_school='SCH-TRN509-LEG-'+label.upper();seed(directed,directed_school)
            for user_id,(student_ids,staff_count) in expected.items():
                _,leg_view=api(enabled,{**auth(directed_school,user_id,'SYNTHETIC-LEG509-'+user_id),'action':'account_login','passwordOnlyLogin461Version':1})
                leg_data=leg_view.get('database') or {};actual_ids=sorted(s['id'] for s in leg_data.get('students',[]));notice_ids=sorted(n['studentId'] for n in leg_data.get('v12',{}).get('notifications',[]))
                check(label+' '+user_id+' receives only owned-leg pupils leave alerts and staff riders',leg_view.get('scoped') is True and actual_ids==student_ids and notice_ids==student_ids and len(leg_data.get('driverTransport509',{}).get('staffPassengers',[]))==staff_count and 'PRIVATE-DIRECTION-REASON' not in json.dumps(leg_data),leg_view)

        legacy=json.loads(json.dumps(fixtures['driverFixture']));next(u for u in legacy['users'] if u['id']=='DRIVER1')['role']='سائق'
        legacy['routes'][0].update({'driverId':'','busId':'','vehicleId':'B1'});legacy_school='SCH-TRN509-LEGACY';seed(legacy,legacy_school)
        _,legacy_view=api(enabled,{**auth(legacy_school,'DRIVER1','SYNTHETIC-LEGACY-DRIVER509'),'action':'account_login','passwordOnlyLogin461Version':1})
        check('Arabic driver with legacy empty busId still gets the authoritative vehicle roster',legacy_view.get('scoped') is True and [r['id'] for r in legacy_view.get('database',{}).get('students',[])]==['S1'],legacy_view)

        teacher_school='SCH-TRN509-TEACHER';seed(fixtures['driverFixture'],teacher_school)
        teacher_auth=auth(teacher_school,'T1','SYNTHETIC-TRANSPORT509-TEACHER')
        status,teacher_login=api(enabled,{**teacher_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        check('teacher login retains salary and route-catalog projection',status==200 and teacher_login.get('scoped') is True,teacher_login)
        operation={'id':'PORTAL-STAFF-TRN509-0001','userId':'T1','type':'staff_transport_request509','createdAt':'2026-11-01T06:00:00Z','payload':{'yearId':'Y1','salaryMonth':'2026-11','routeId':'R1','stopId':'STOP1','subscriptionType':'roundTrip'}}
        status,result=api(enabled,{**teacher_auth,'action':'portal_sync','operations':[operation]})
        check('teacher request receives actual portal ACK',status==200 and operation['id'] in result.get('acknowledged',[]) and not result.get('rejected'),result)
        check('teacher request has no payroll deduction before approval',sql("SELECT count(*) FROM school_records WHERE school_id='"+teacher_school+"' AND collection_path='[\"salaryDeductions\"]';")=='0')
        revision=sql("SELECT current_revision FROM schools WHERE id='"+teacher_school+"';")
        _,replayed=api(enabled,{**teacher_auth,'action':'portal_sync','operations':[operation]})
        check('teacher exact retry creates no second request or revision',operation['id'] in replayed.get('acknowledged',[]) and sql("SELECT current_revision FROM schools WHERE id='"+teacher_school+"';")==revision and sql("SELECT count(*) FROM school_records WHERE school_id='"+teacher_school+"' AND collection_path='[\"transportRequests292\"]';")=='1',replayed)
        forged=json.loads(json.dumps(operation));forged['id']='PORTAL-STAFF-TRN509-FORGED';forged['payload']['staffId']='D1'
        _,rejected=api(enabled,{**teacher_auth,'action':'portal_sync','operations':[forged]})
        check('teacher cannot request another employee subscription on real API',forged['id'] not in rejected.get('acknowledged',[]) and any(r.get('id')==forged['id'] for r in rejected.get('rejected',[])),rejected)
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
        report = {'version': 509, 'realPostgreSQL': True, 'realHttp': True, 'syntheticOnly': True,
                  'passed': sum(item['passed'] for item in checks), 'checks': checks, 'failures': failures,
                  'workDirectory': str(work), 'processesStopped': all(p.poll() is not None for p in processes) and pg_ctl_stopped,
                  'serverSha256': hashlib.sha256(server.read_bytes()).hexdigest(),
                  'serverAssemblySha256': hashlib.sha256((server.parent/'SchoolManagement.SyncApi.dll').read_bytes()).hexdigest()}
        (out/'HTTP509_TRANSPORT.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(json.dumps({'passed': report['passed'], 'failures': failures, 'processesStopped': report['processesStopped']}, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
