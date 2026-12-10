#!/usr/bin/env python3
"""Real loopback PostgreSQL/API acceptance; owns only a new synthetic cluster."""
import argparse
import ssl
import sys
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
            with urllib.request.urlopen(req, timeout=20, context=tls_context519(req.full_url)) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def tls_context519(url):
        return ssl.create_default_context(cafile=os.environ['DRIVER519_TLS_CERT']) if url.startswith('https://') else None

    def front519(url):
        if os.environ.get('DRIVER519_MODE')!='hosted':return url
        frontport=port();backendport=int(url.rsplit(':',1)[1]);log=(work/'tls-front.log').open('w');streams.append(log)
        proc=subprocess.Popen([sys.executable,os.environ['DRIVER519_PROXY'],str(backendport),str(frontport),os.environ['DRIVER519_TLS_CERT'],os.environ['DRIVER519_TLS_KEY']],env=env,stdout=log,stderr=subprocess.STDOUT)
        processes.append(proc);front='https://127.0.0.1:'+str(frontport)
        for _ in range(100):
            if proc.poll() is not None:raise RuntimeError('Owned TLS front exited')
            try:
                status,value=api(front,{'action':'health'})
                if status==200 and value.get('ok'):return front
            except (OSError,urllib.error.URLError):pass
            time.sleep(.1)
        raise RuntimeError('Owned TLS front not ready')

    def launch_api(label, enabled):
        apiport = port()
        api_env = env.copy()
        api_env.update(SCHOOL_BOOTSTRAP_KEY='synthetic-transport509-bootstrap-only', SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={pgport};Database=school508;Username=school508_app;Pooling=false;Timeout=10;Command Timeout=30',
                       NativeApi__Enabled='true', NativeApi__AllowSchoolRegistration='true',
                       NativeApi__HostedRegistration489Enabled=('true' if os.environ.get('DRIVER519_MODE')=='hosted' else 'false'), NativeApi__HostedPublicEndpoint489='https://synthetic.example/api/sync',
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
                    return front519(url)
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
        enabled = launch_api('transport509', True)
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
            with urllib.request.urlopen(req,timeout=30,context=tls_context519(req.full_url)) as response:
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

        # DRIVER519: independent permissions, explicit legs, actual user creation.
        notice_fixture=json.loads(json.dumps(fixtures['driverFixture']))
        for leave in notice_fixture['v12']['leaveRequests']:
            leave['from']=today;leave['to']=today;leave['decidedAt']=today+'T00:00:00Z'
        next(u for u in notice_fixture['users'] if u['id']=='DRIVER1')['v12Permissions']={'notifications':{'view':False}}
        notice_school='SCH-DRV519-NONOTICE';seed(notice_fixture,notice_school)
        _,notice_view=api(enabled,{**auth(notice_school,'DRIVER1','SYNTHETIC-NONOTICE519'),'action':'account_login','passwordOnlyLogin461Version':1})
        nd=notice_view.get('database') or {}
        check('519 explicit notification denial preserves roster but withholds leave data and alerts',notice_view.get('scoped') is True and [r['id'] for r in nd.get('students',[])]==['S1'] and nd.get('v12',{}).get('notifications')==[] and nd.get('v12',{}).get('leaveRequests')==[],notice_view)

        for direction in ('morning','return'):
            split=json.loads(json.dumps(fixtures['driverFixture']));split['transportAssignments'][0]['subscriptionType']='roundTrip'
            split['transportTrips292']=[{'id':'SUB519','routeId':'R1','busId':'B1','driverId':'D2','yearId':'Y1','date':today,'direction':direction,'status':'scheduled','active':True}]
            split_school='SCH-DRV519-'+direction.upper();seed(split,split_school)
            for uid,leg in [('DRIVER1','return' if direction=='morning' else 'morning'),('DRIVER2',direction)]:
                login_body={**auth(split_school,uid,'SYNTHETIC-SPLIT519-'+uid),'action':'account_login','passwordOnlyLogin461Version':1}
                _,split_view=api(enabled,login_body);sd=split_view.get('database') or {};assignment=next((a for a in sd.get('transportAssignments',[]) if a.get('studentId')=='S1'),{})
                check('519 '+direction+' '+uid+' receives actual owned leg without repricing subscription',assignment.get('driverDirections519')==[leg] and assignment.get('subscriptionType')=='roundTrip' and 'fee' not in assignment,assignment)
                refresh={**login_body,'action':'portal_sync','operations':[]};_,fresh_split=api(enabled,refresh)
                actual=next((a for a in fresh_split.get('database',{}).get('transportAssignments',[]) if a.get('studentId')=='S1'),{})
                check('519 '+direction+' '+uid+' repeated portal receive does not expand owned leg',actual.get('driverDirections519')==[leg],fresh_split)

        create_fixture=json.loads(json.dumps(fixtures['driverFixture']))
        create_fixture['users']=[u for u in create_fixture['users'] if u['id']!='DRIVER2']
        create_school='SCH-DRV519-CREATE';created_before=seed(create_fixture,create_school)
        raw_source=source.parents[1]/'Resources'/'Raw'
        account_script="""const fs=require('fs'),path=require('path'),A=require(path.join(process.argv[1],'account-management292.js')),D=require(path.join(process.argv[1],'operation-delta250.js'));
const x=JSON.parse(fs.readFileSync(0,'utf8')),b=x.database,a=structuredClone(b),actor=a.users[0];let result;
if(x.action==='create'){result=A.save(a,actor,null,{name:'Synthetic driver519',username:'driver-created519',role:'driver',staffId:'D2',active:true,dataScope:'school'},x.at);Object.assign(result.user,x.credentials);}
else {const u=a.users.find(u=>String(u.id)===String(x.id));result=A.save(a,actor,u,{...u,active:false},x.at);}
process.stdout.write(JSON.stringify({after:a,user:result.user,changes:D.diff(b,a)}));"""
        created=json.loads(run(['node','-e',account_script,str(raw_source)],input=json.dumps({'database':created_before,'action':'create','at':today+'T01:00:00Z','credentials':{'passwordSalt':salt,'passwordHash':password_hash,'passwordAlgorithm':'pbkdf2-sha256','mustChangePassword':False,'forcePasswordChange':False,'passwordChangedAt':today+'T01:00:00Z'}})))
        for bad_kind in ('actor','snapshot'):
            forged=json.loads(json.dumps(created['changes']))
            audit=next(c['after'] for c in forged if c.get('path',[None,None])[:2]==['v12','accountAudit292'] and len(c['path'])==3)
            if bad_kind=='actor':audit['actorId']='DRIVER1'
            else:audit['after']['name']='Forged stored name519'
            bad_op=original(forged,'FORGED-AUDIT519-'+bad_kind,0)
            _,bad_ack=api(enabled,{**auth(create_school),'action':'sync_push','operations':[bad_op]})
            check('519 '+bad_kind+' forged audit rejected before account creation',bad_op['operationId'] not in bad_ack.get('acknowledgedOperationIds',[]) and any(x.get('operationId')==bad_op['operationId'] and x.get('errorCode')=='BUSINESS_RULE_REJECTED' for x in bad_ack.get('rejectedOperations',[])),bad_ack)
            check('519 '+bad_kind+' forged audit leaves school revision and target account unchanged',sql("SELECT current_revision FROM schools WHERE id='"+create_school+"';")=='0' and sql("SELECT count(*) FROM school_records WHERE school_id='"+create_school+"' AND collection_path='[\"users\"]' AND payload->>'username'='driver-created519';")=='0')
        account_op=original(created['changes'],'CREATE-DRIVER519',0)
        _,created_ack=api(enabled,{**auth(create_school),'action':'sync_push','operations':[account_op]})
        check('519 actual account editor core creates driver through guarded sync Applied ACK',account_op['operationId'] in created_ack.get('acknowledgedOperationIds',[]) and not created_ack.get('rejectedOperations'),created_ack)
        revision_created=sql("SELECT current_revision FROM schools WHERE id='"+create_school+"';")
        _,repeat_created=api(enabled,{**auth(create_school),'action':'sync_push','operations':[account_op]})
        check('519 account creation retry is idempotent',sql("SELECT current_revision FROM schools WHERE id='"+create_school+"';")==revision_created and all(o.get('alreadyApplied') is True for o in repeat_created.get('operations',[])),repeat_created)
        credential_login={'action':'account_login','schoolId':create_school,'username':'driver-created519','password':password,'installationId':'SYNTHETIC-NEW-DRIVER519','deviceId':'SYNTHETIC-NEW-DRIVER519','passwordOnlyLogin461Version':1,'credentialFirstLogin508Version':1,'managerCredential375Version':1}
        login_status,new_account=api(enabled,credential_login)
        check('519 new driver first login requires only school username password not a school security key',login_status==200 and new_account.get('scoped') is True and new_account.get('user',{}).get('role')=='driver' and new_account.get('user',{}).get('dataScope')=='assigned',new_account)
        check('519 newly created driver sees only assigned route pupil and no finance',sorted(r['id'] for r in new_account.get('database',{}).get('students',[]))==['S2'] and all(k not in new_account.get('database',{}) for k in ['invoices','grades','salaryDeductions','financialVouchers']),new_account)
        # Empty writes are rightly rejected as malformed before authorization.
        # Use a valid one-operation shape to exercise the driver's access guard.
        forbidden_write=original(created['changes'],'DRIVER-UNAUTHORIZED-WRITE519',int(revision_created))
        for forbidden in ('sync_pull','sync_push'):
            body={**credential_login,'action':forbidden,'after':0}
            if forbidden=='sync_push':body['operations']=[forbidden_write]
            status,blocked=api(enabled,body)
            check('519 freshly created driver cannot access '+forbidden,status==403,blocked)
            check('519 refused driver '+forbidden+' leaves server revision unchanged',sql("SELECT current_revision FROM schools WHERE id='"+create_school+"';")==revision_created)
        disabled=json.loads(run(['node','-e',account_script,str(raw_source)],input=json.dumps({'database':created['after'],'action':'disable','id':created['user']['id'],'at':today+'T02:00:00Z'})))
        disable_op=original(disabled['changes'],'DISABLE-DRIVER519',int(revision_created))
        _,disabled_ack=api(enabled,{**auth(create_school),'action':'sync_push','operations':[disable_op]})
        check('519 manager can disable the same driver through guarded sync',disable_op['operationId'] in disabled_ack.get('acknowledgedOperationIds',[]) and not disabled_ack.get('rejectedOperations'),disabled_ack)
        status,blocked=api(enabled,{**credential_login,'action':'portal_sync','operations':[]})
        check('519 disabled account loses live portal access on refresh',status in (401,403),blocked)

        # BOOTSTRAP520: isolated synthetic school, no production service access.
        fresh520={'settings':{'academicYearId':'Y520','classCapacity':40,'schoolName':'Synthetic bootstrap520'},'users':[{'id':'ADMIN','username':'admin','name':'Synthetic manager520','role':'admin','isFullAdmin':True,'active':True}],'years':[{'id':'Y520','name':'2026-2027','start':'2026-08-01','end':'2027-07-31','status':'active','active':True}],'v12':{}}
        school520='SCH-BOOTSTRAP520';state520=seed(fresh520,school520)
        root520=source.parents[1];raw520=root520/'Resources'/'Raw'
        script520="""const fs=require('fs'),vm=require('vm'),path=require('path'),R=process.argv[1],D=require(path.join(R,'operation-delta250.js')),B=require(path.join(R,'operation-batch305.js')),A=require(path.join(R,'academic-structure292-core.js')),G=require(path.join(R,'release257-gender.js'));
const x=JSON.parse(fs.readFileSync(0,'utf8')),b=x.database,a=structuredClone(b);
if(x.action==='geography'){const t=fs.readFileSync(path.join(R,'index.html'),'utf8'),s=t.indexOf('function schoolV6SeedGeography(){'),e=t.indexOf(\"schoolV6Array('uzlas');\",s);if(s<0||e<s)throw Error('Missing actual initializer');vm.runInNewContext(t.slice(s,t.indexOf('}',e)+1)+';schoolV6SeedGeography();',{schoolV6Array:key=>(a[key]??=[])});}
if(x.action==='empty'){a.bookPurchases=[];a.lessonPlans=[];a.v12.leaveRequests=[];a.v12.dataChangeRequests=[];}
if(x.action==='gender'){const p=G.validateProfile(a,{educationGender:'mixed',educationLayout306:'classes',genderPolicy404:{version:1,autoCreateSections:true,rules:[]}});a.settings.schoolProfile=structuredClone(p);a.v12.schoolProfile=structuredClone(p);A.prepareGenderSections520(a,a.users[0]);}
const changes=D.diff(b,a);process.stdout.write(JSON.stringify({after:D.apply(b,changes),changes,groups:B.batches(changes,a,20)}));"""
        def produce520(action,state):
            return json.loads(run(['node','-e',script520,str(raw520)],input=json.dumps({'database':state,'action':action})))
        def business520():
            return sql("SELECT coalesce(md5(string_agg(collection_path||':'||entity_id||':'||payload::text,'|' ORDER BY collection_path,entity_id)),'') FROM school_records WHERE school_id='"+school520+"';")
        def parts520(changes,label,revision):
            # Same transaction fields/50-change boundary as sync-ack317 and the
            # established FinanceAdmin490 HTTP wires helper, no limit bypass.
            count=(len(changes)+49)//50;result=[]
            for i in range(count):
                operation=original(changes[i*50:(i+1)*50],label+'-PART-'+str(i),revision)
                if count>1:
                    operation['payload'].update(transactionId='TX-'+label,partIndex=i,partCount=count,commit=i==count-1,step='Data')
                    wire=json.dumps(operation['payload'],ensure_ascii=False,sort_keys=True,separators=(',',':'))
                    operation.update(payloadJson=wire,payloadHash=hashlib.sha256(wire.encode()).hexdigest())
                result.append(operation)
            return result
        for action520 in ('geography','empty','gender'):
            packet520=produce520(action520,state520)
            for index520,group520 in enumerate(packet520['groups']):
                if not group520:continue
                prior_revision520=int(sql("SELECT current_revision FROM schools WHERE id='"+school520+"';"));prior_business520=business520()
                label520='BOOTSTRAP520-'+action520+'-'+str(index520)
                wires520=parts520(group520,label520,prior_revision520)
                for part_index520,operation520 in enumerate(wires520):
                    status520,reply520=api(enabled,{**auth(school520),'action':'sync_push','operations':[operation520]})
                    check('520 '+label520+' part '+str(part_index520)+' accepted without rejection',status520==200 and reply520.get('ok') is True and not reply520.get('rejectedOperations'),reply520)
                    if part_index520<len(wires520)-1:
                        _,prepared520=api(enabled,{**auth(school520),'action':'sync_status','operationIds':[operation520['operationId']]})
                        receipt520=prepared520.get('operations',[])
                        # A durable Prepared receipt can advance transport revision.
                        # It must not alter any authoritative business record.
                        check('520 '+label520+' partial group is Prepared with byte-equivalent stored business rows',len(receipt520)==1 and receipt520[0].get('phase')=='Prepared' and receipt520[0].get('payloadHash')==operation520['payloadHash'] and business520()==prior_business520,prepared520)
                        if action520=='gender':check('520 partial class setup publishes no half-roster',sql("SELECT count(*) FROM school_records WHERE school_id='"+school520+"' AND collection_path='[\"classes\"]';")=='0')
                    else:check('520 '+label520+' final part gets genuine Applied ACK',operation520['operationId'] in reply520.get('acknowledgedOperationIds',[]),reply520)
                revision520=sql("SELECT current_revision FROM schools WHERE id='"+school520+"';")
                for operation520 in wires520:
                    _,receipt520=api(enabled,{**auth(school520),'action':'sync_status','operationIds':[operation520['operationId']]})
                    proof520=receipt520.get('operations',[])
                    check('520 '+label520+' each original has final hash-bound durable receipt',len(proof520)==1 and proof520[0].get('status')=='Applied' and proof520[0].get('phase')=='Applied' and proof520[0].get('payloadHash')==operation520['payloadHash'],receipt520)
                    _,duplicate520=api(enabled,{**auth(school520),'action':'sync_push','operations':[operation520]})
                    check('520 '+label520+' retry adds no duplicate revision',sql("SELECT current_revision FROM schools WHERE id='"+school520+"';")==revision520 and bool(duplicate520.get('operations')) and all(r.get('alreadyApplied') is True for r in duplicate520['operations']),duplicate520)
            state520=packet520['after']
        for table520,count520 in [('countries',1),('governorates',22),('directorates',21),('classes',24),('gradeLevels292',12),('bookPurchases',0),('lessonPlans',0)]:
            actual520=sql("SELECT count(*) FROM school_records WHERE school_id='"+school520+"' AND collection_path='[\""+table520+"\"]';")
            check('520 stored '+table520+' exact row count',actual520==str(count520),{'count':actual520})
        check('520 stored gender identities are real and balanced',sql("SELECT string_agg(gender||':'||n::text,',' ORDER BY gender) FROM (SELECT payload->>'gender' AS gender,count(*) AS n FROM school_records WHERE school_id='"+school520+"' AND collection_path='[\"classes\"]' GROUP BY payload->>'gender') q;")=='boys:12,girls:12')
        second520_status,second520=api(enabled,{**auth(school520,device='SYNTHETIC-BOOTSTRAP520-SECOND'),'action':'sync_pull','after':0})
        check('520 second manager receives actual gendered class changes',second520_status==200 and second520.get('ok') is True and sum(1 for c in second520.get('changes',[]) if c.get('path',[None])[0]=='classes' and isinstance(c.get('after'),dict) and c['after'].get('gender') in ('boys','girls'))==24,second520)
        again520=produce520('gender',state520)
        check('520 repeat gender preparation has no extra delta or audit',again520['changes']==[],again520['changes'])
        fake520={'path':['governorates',{'id':999}],'beforeExists':False,'afterExists':True,'after':{'id':999,'countryId':1,'name':'Forged default520','active':True}}
        final_revision520=sql("SELECT current_revision FROM schools WHERE id='"+school520+"';")
        fake_operation520=original([fake520],'BOOTSTRAP520-FAKE-DEFAULT',int(final_revision520))
        _,refused520=api(enabled,{**auth(school520),'action':'sync_push','operations':[fake_operation520]})
        check('520 arbitrary location is not admitted by startup exemption',fake_operation520['operationId'] not in refused520.get('acknowledgedOperationIds',[]) and any(r.get('operationId')==fake_operation520['operationId'] for r in refused520.get('rejectedOperations',[])),refused520)
        check('520 rejected extra location has no partial commit',sql("SELECT current_revision FROM schools WHERE id='"+school520+"';")==final_revision520 and sql("SELECT count(*) FROM school_records WHERE school_id='"+school520+"' AND collection_path='[\"governorates\"]';")=='22')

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
