#!/usr/bin/env python3
"""Real isolated PostgreSQL/two-API relocation with synthetic private bridge files.

No production accounts, service controllers or network endpoints are used. SCM
is simulated on Linux; the source API process is actually stopped. All children
and both databases belong to this one fresh disposable test cluster.
"""
import argparse
import base64
import copy
from datetime import datetime,timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'Tools/ServerMigration508'))
import migration508 as M
import bridge_relocation508 as B


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pg-bin',required=True,type=Path)
    parser.add_argument('--pg-lib',required=True)
    parser.add_argument('--server',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    parser.add_argument('--hosted-schema', action='store_true')
    parser.add_argument('--bridge',type=Path,default=ROOT/'DistributionTools/school-bridge-linux-amd64')
    parser.add_argument('--faketime',type=Path,required=True,help='libfaketime for only the synthetic lease-issuer API child; system/DB clocks remain unchanged')
    args = parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='synthetic-relocation508-',dir=args.output))
    environment = dict(os.environ,LD_LIBRARY_PATH=args.pg_lib)
    # Database508 uses the child environment when invoking the same tools.
    os.environ['LD_LIBRARY_PATH'] = args.pg_lib
    processes,streams,checks,failures = [],[],[],[]
    fixture = None

    def check(name,condition,detail=None):
        checks.append({'name':name,'passed':bool(condition)})
        if not condition:
            failures.append({'name':name,'detail':detail})
            raise AssertionError(name+': '+str(detail))

    def reject(name,call,code=None):
        try:
            call()
        except (M.MigrationError,B.BridgeError) as error:
            check(name,code is None or str(error) == code,str(error))
        else:
            check(name,False,'unexpected success')

    def port():
        with socket.socket() as channel:
            channel.bind(('127.0.0.1',0))
            return channel.getsockname()[1]

    def run(command,**kw):
        process = subprocess.run([str(x) for x in command],env=environment,text=True,capture_output=True,**kw)
        if process.returncode:
            raise RuntimeError(Path(command[0]).name+': '+process.stderr[-2000:])
        return process.stdout.strip()

    pgport,destpgport = port(),port()
    psql = [args.pg_bin/'psql','-X','-At','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',str(pgport),'-U','synthetic508_owner']

    def sql(statement,db='school_local435'):
        command = list(psql)
        if db in ('destination508','destination-postgres'):
            command[command.index('-p')+1] = str(destpgport)
        return run(command+['-d','postgres' if db == 'destination-postgres' else db],input=statement)

    def api(url,request):
        req = urllib.request.Request(url+'/api/sync',json.dumps(request).encode(),{'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req,timeout=20) as response:
                return response.status,json.load(response)
        except urllib.error.HTTPError as response:
            return response.code,json.load(response)

    def launch(db,role,label,allow_fenced=False,endpoint=None,stage=None,bootstrap_path=None,old_clock=False):
        endpoint = endpoint or 'http://127.0.0.1:'+str(port())
        dbport = destpgport if db == 'destination508' else pgport
        env = dict(environment,SCHOOL_DB_CONNECTION=f'Host=127.0.0.1;Port={dbport};Database={db};Username={role};Pooling=false;Timeout=10;Command Timeout=30',NativeApi__Enabled='true',NativeApi__AllowSchoolRegistration='true',NativeApi__CredentialFirstLogin508Enabled='true',ASPNETCORE_URLS=endpoint,DOTNET_ENVIRONMENT='Production',Logging__LogLevel__Default='Warning')
        env.pop('SCHOOL_BOOTSTRAP_KEY',None); env.pop('SCHOOL_BOOTSTRAP_KEY_FILE',None)
        if bootstrap_path is not None:
            env['SCHOOL_BOOTSTRAP_KEY_FILE'] = str(bootstrap_path)
        if old_clock:
            env.update(LD_PRELOAD=str(args.faketime),FAKETIME='-2d',FAKETIME_DONT_FAKE_MONOTONIC='1',FAKETIME_DISABLE_SHM='1')
        command = [sys.executable,str(ROOT/'Tools/ServerMigration508/bridge_relocation508.py'),'run-api','--target',str(stage),'--api',str(args.server)] if stage else [str(args.server)]
        stream = (work/(label+'.log')).open('w'); streams.append(stream)
        process = subprocess.Popen(command,cwd=args.server.parent,env=env,stdout=stream,stderr=subprocess.STDOUT); processes.append(process)
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError(label+' exited')
            try:
                status,body = api(endpoint,{'action':'health'})
                if status == 200 or allow_fenced and status == 503 and body.get('code') == 'SERVER_RELOCATION_FENCED508':
                    return endpoint,process
            except (OSError,urllib.error.URLError):
                pass
            time.sleep(.1)
        raise RuntimeError(label+' startup unconfirmed')

    def start_postgres(label,pg_port):
        stream = (work/(label+'.log')).open('w'); streams.append(stream)
        process = subprocess.Popen([str(args.pg_bin/'postgres'),'-D',str(work/(label+'-data')),'-h','127.0.0.1','-k','','-p',str(pg_port),'-c','shared_buffers=32MB','-c','max_connections=30'],env=environment,stdout=stream,stderr=subprocess.STDOUT)
        processes.append(process)
        for _ in range(150):
            try:
                sql('SELECT 1','destination-postgres' if pg_port == destpgport else 'postgres'); return process
            except RuntimeError:
                if process.poll() is not None: raise
                time.sleep(.1)
        raise RuntimeError('isolated PostgreSQL start unconfirmed')

    bridge_binary = work/'school-bridge'
    def start_bridge(config,label):
        stream = (work/(label+'.log')).open('w'); streams.append(stream)
        process = subprocess.Popen([str(bridge_binary),'local','--config',str(config)],env=environment,stdout=stream,stderr=subprocess.STDOUT); processes.append(process)
        settings = json.loads(config.read_text())
        url = 'http://'+settings['publicListen']+'/hybrid435/'+settings['profile']['schoolId']
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError(label+' exited: '+(work/(label+'.log')).read_text()[-2000:])
            try:
                with urllib.request.urlopen(url+'/identity',timeout=3) as response:
                    identity = json.load(response)
                return url,process,identity
            except OSError: time.sleep(.1)
        raise RuntimeError('isolated bridge start unconfirmed')

    try:
        spec = importlib.util.spec_from_file_location('bridge_fixture508',ROOT/'Tests/Connection508/bridge_relocation.test.py')
        fixture_module = importlib.util.module_from_spec(spec); spec.loader.exec_module(fixture_module)
        fixture = fixture_module.BridgeRelocation508Tests('test_inspection_contains_no_private_material_and_is_read_only')
        fixture.setUp()
        school = fixture.school
        source_identity,dest_identity = fixture.source,fixture.destination
        endpoint = fixture.profile['localEndpoint']
        for label in ('source-pg','destination-pg'):
            run([args.pg_bin/'initdb','-D',work/(label+'-data'),'-A','trust','--username=synthetic508_owner','--no-locale','--encoding=UTF8'])
        postgres = start_postgres('source-pg',pgport)
        destination_postgres = start_postgres('destination-pg',destpgport)
        sql('CREATE ROLE school_runtime435 LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;','postgres')
        sql('CREATE ROLE destination508_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;','destination-postgres')
        sql('CREATE DATABASE school_local435 OWNER school_runtime435;','postgres')
        sql('CREATE DATABASE destination508;','destination-postgres')
        source = ROOT/'ServerV2/SchoolManagement.SyncApi'
        schema = sorted((source/'Sql').glob('*.sql'))
        if args.hosted_schema:
            schema.extend(sorted((source/'HostedSql').glob('*.sql')))
        for path in schema:
            sql('SET ROLE school_runtime435;\n'+path.read_text(encoding='utf-8-sig'))
        # Match the exact original Windows435 ownership contract, including DB.
        check('synthetic source matches original Windows runtime ownership',sql("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='school_local435'") == 'school_runtime435' and sql("SELECT tableowner FROM pg_tables WHERE schemaname='public' AND tablename='schools'") == 'school_runtime435')
        source_url,source_process = launch('school_local435','school_runtime435','source-api',bootstrap_path=fixture.home/'bootstrap.private')
        shutil.copyfile(args.bridge,bridge_binary); bridge_binary.chmod(0o700)
        source_tls,source_public = port(),port()
        fixture.config.update(listen='127.0.0.1:'+str(source_tls),backend=source_url+'/api/sync',publicListen='127.0.0.1:'+str(source_public))
        fixture.config_path.write_bytes(B.canonical(fixture.config))
        host = json.loads((fixture.home/'host.json').read_text()); host.update(databasePort=pgport,apiPort=int(source_url.rsplit(':',1)[1]),tlsPort=source_tls)
        (fixture.home/'host.json').write_bytes(B.canonical(host))
        source_bridge_url,source_bridge_process,bridge_identity = start_bridge(fixture.config_path,'source-bridge')
        check('actual Linux Go bridge serves unchanged school authority',bridge_identity.get('schoolId') == school and bridge_identity.get('authorityId') == fixture.profile['authorityId'])
        password,salt = 'SyntheticRelocation508Password','synthetic-relocation-salt'
        password_hash = 'PBKDF2-SHA256$100000$'+hashlib.pbkdf2_hmac('sha256',password.encode(),salt.encode(),100000).hex()
        token = 'synthetic-relocation-key-508'
        account = {'id':'admin','username':'admin508','name':'Synthetic owner','role':'admin','active':True,'passwordSalt':salt,'passwordHash':password_hash,'passwordChangedAt':'2026-11-01T00:00:00Z'}
        attendance_user = {**account,'id':'classhead508','username':'classhead508','name':'Synthetic class head','role':'classHead','classId':'CLASS-LEASE508'}
        initial = {'settings':{'schoolCode':school,'schoolName':'Synthetic relocation school','academicYearId':'YEAR-LEASE508','timezone':'UTC'},'users':[account,attendance_user],'years':[{'id':'YEAR-LEASE508','name':'Synthetic year','start':'2026-01-01','end':'2026-12-31','active':True}],'classes':[{'id':'CLASS-LEASE508','name':'Synthetic class','yearId':'YEAR-LEASE508','active':True}],'students':[{'id':'STUDENT-LEASE508','name':'Synthetic pupil','classId':'CLASS-LEASE508','active':True}],'v12':{}}
        status,registration = api(source_url,{'action':'register_school','schoolId':school,'schoolName':'Synthetic relocation school','username':'admin508','password':password,'token':token,'installationId':'synthetic-original-owner508','database':initial})
        check('real original-owned API registers synthetic school',status == 200 and registration.get('roundtripVerified') is True,registration)
        auth = {'schoolId':school,'username':'admin508','password':password,'token':token,'installationId':'synthetic-owner-phone-508','managerCredential375Version':1,'managerFirstDeviceKey499Version':1,'passwordOnlyLogin461Version':1}
        # Advance no machine/service clock. Only this disposable API process
        # sees -2 days so its real HTTP-issued lease can later exercise the
        # delayed-attendance validation path on the unchanged current backend.
        lease_url,lease_process = launch('school_local435','school_runtime435','old-lease-issuer',bootstrap_path=fixture.home/'bootstrap.private',old_clock=True)
        attendance_auth = {'schoolId':school,'username':'classhead508','password':password,'installationId':'synthetic-attendance-device508','passwordOnlyLogin461Version':1,'managerCredential375Version':1}
        status,issued = api(lease_url,{**attendance_auth,'action':'account_login'})
        lease = issued.get('database',{}).get('v12',{}).get('offlineAttendanceLease','')
        lease_payload = json.loads(base64.b64decode(lease.split('.')[0])) if lease else {}
        check('real source HTTP issues a lease before simulated two-day relocation',status == 200 and lease_payload.get('school') == school and lease_payload.get('user') == 'classhead508' and time.time()-lease_payload.get('issued',0) > 86400,{'httpStatus':status,'code':issued.get('code'),'hasLease':bool(lease),'issuedAgeSeconds':time.time()-lease_payload.get('issued',0) if lease_payload else None})
        lease_process.terminate(); lease_process.wait(timeout=10)
        capture = datetime.fromtimestamp(lease_payload['issued']+1,timezone.utc)
        attendance_operation = {'id':'PORTAL-relocation508-attendance-lease','userId':'classhead508','type':'attendance','createdAt':capture.isoformat(),'attendanceLease':lease,'payload':{'yearId':'YEAR-LEASE508','classId':'CLASS-LEASE508','studentId':'STUDENT-LEASE508','date':capture.date().isoformat(),'status':'حاضر','note':'Synthetic delayed capture'}}

        def operation(oid,payload,revision=0):
            wire = json.dumps(payload,separators=(',',':'))
            return {'operationId':oid,'baseRevision':revision,'createdAt':'2026-11-11T01:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}

        applied_operation = operation('OP-synthetic-relocation508-applied',{'changes':[{'path':['v12','qualifications'],'beforeExists':False,'afterExists':True,'before':None,'after':[]}]})
        push = lambda op: {**auth,'action':'sync_push','deviceId':auth['installationId'],'operations':[op]}
        status,result = api(source_url,push(applied_operation))
        check('real source ACK operation applied before transfer',status == 200 and applied_operation['operationId'] in result.get('acknowledgedOperationIds',[]),result)
        before_account = sql("SELECT password_salt||'|'||password_hash FROM school_accounts WHERE user_id='admin'")
        pgpass = work/'operator.pgpass'; pgpass.write_text(f'127.0.0.1:*:*:synthetic508_owner:synthetic-unused-trust-password\n'); pgpass.chmod(0o600)
        def configuration(db,role):
            return {'format':508,'host':'127.0.0.1','port':destpgport if db == 'destination508' else pgport,'database':db,'username':'synthetic508_owner','runtimeRole':role,'pgBin':str(args.pg_bin),'pgPassFile':str(pgpass)}
        src = M.Database508(configuration('school_local435','school_runtime435'))
        dest = M.Database508(configuration('destination508','destination508_app'))
        sql("INSERT INTO recovery_email621(school_id,user_id,email,version) SELECT school_id,user_id,'admin@example.invalid',repeat('3',64) FROM school_accounts WHERE user_id='admin'")
        sql("INSERT INTO recovery_challenge621(id,school_id,user_id,purpose,email,email_version,credential_version,digest,issued_at,expires_at,consumed_at) SELECT repeat('4',64),school_id,user_id,'verify-email',email,version,repeat('5',64),decode(repeat('77',32),'hex'),now()-interval '1 hour',now()-interval '10 minutes',now()-interval '12 minutes' FROM recovery_email621")
        sql("CREATE TABLE migration_unknown_qa(id integer)")
        reject('unknown source tables still block relocation',lambda:src.validate_source(school,False),'UNSUPPORTED_DATABASE_TABLE_SET')
        sql("DROP TABLE migration_unknown_qa")
        if args.hosted_schema:
            sql("INSERT INTO hosted_restore676(slot,upload_key) VALUES(true,'qa-interrupted-upload')")
            reject('pending hosted import blocks relocation',lambda:src.validate_source(school,False),'HOSTED_RESTORE_IN_PROGRESS')
            sql("DELETE FROM hosted_restore676 WHERE upload_key='qa-interrupted-upload'")
        reject('unenrolled original runtime ownership refuses unsafe freeze',lambda:src.validate_source(school),'RUNTIME_ROLE_MUST_NOT_OWN_DATA_TABLES')
        original_rows = {name:src.stream_rows(name) for name in src.public_tables()}
        M.harden_original435508(src,school,work/'ownership508.json')
        check('scoped ownership hardening preserves every business row',original_rows == {name:src.stream_rows(name) for name in src.public_tables()})
        check('database and tables now owned by local operator',sql("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()") == 'synthetic508_owner' and src.validate_source(school))
        status,result = api(source_url,push(applied_operation))
        check('original API remains functional with DML-only runtime role',status == 200 and result.get('operations',[{}])[0].get('alreadyApplied') is True,result)
        # Inline attachment bytes, historical/financial rows and private online
        # proof bytes are included in the full table manifest, not projections.
        for collection,payload in [('studentAttachments292',{'id':'ATT-SYNTHETIC508','studentId':'s1','data':'data:application/pdf;base64,JVBERi1TWU5USEVUSUM1MDg=','deletedAt':'','note':'Synthetic attachment only'}),('payments',{'id':'PAY-SYNTHETIC508','amount':'123456789012345678.1234567890123456789','yearId':'YEAR-OLD508','immutableAudit':'synthetic'})]:
            path = json.dumps([collection],separators=(',',':'))
            sql('INSERT INTO school_collections(school_id,collection_path,next_position,record_count) VALUES('+M.literal(school)+','+M.literal(path)+',1,1); INSERT INTO school_records(school_id,collection_path,position,entity_id,payload) VALUES('+M.literal(school)+','+M.literal(path)+',0,'+M.literal(payload['id'])+','+M.literal(json.dumps(payload))+'::jsonb);')
        proof = bytes(range(32))
        sql("INSERT INTO native_online_proofs(school_id,proof_id,mime,data,created_by) VALUES("+M.literal(school)+",'PROOF-"+'a'*64+"','application/pdf',decode('"+proof.hex()+"','hex'),'admin');")
        transaction = 'TX-synthetic-relocation508-multipart'
        first_part = operation('OP-synthetic-relocation508-partzero',{'transactionId':transaction,'partCount':2,'partIndex':0,'commit':False,'changes':[]},1)
        status,result = api(source_url,push(first_part))
        check('real first transaction part acknowledged as Prepared',status == 200 and result.get('operations',[{}])[0].get('status') == 'Prepared',result)
        check('one incomplete native part exists before export',sql('SELECT count(*) FROM native_parts') == '1')
        extra = work/'external-backups'; extra.mkdir(); (extra/'synthetic-backup.smedb').write_bytes(b'SYNTHETIC-SMEDB508\0'+bytes(range(64)))
        (extra/'archive').mkdir(); (extra/'archive/receipt.txt').write_text('Synthetic external receipt508')
        template = work/'readiness-template.json'
        ready = M.readiness_template508(src,school,endpoint,template)
        reject('default readiness template blocks unknown devices',lambda:M.validate_readiness508(ready,school,endpoint,ready['revision'],M.device_inventory508(src)),'DEVICE_READINESS_INVENTORY_UNKNOWN')
        ready.update(completeOwnerInventory=True,devicesPausedUntilCutover=True)
        for device in ready['devices']:
            device.update(pending=0,skipped=0,failed=0,inFlight=0,unsentDeviceCommands=0,evidenceKind='owner-attestation',ownerReason='Synthetic fixture owner attestation; not real client inspection.')
        skipped = copy.deepcopy(ready); skipped['devices'][0]['skipped'] = 1
        reject('Skipped operations block readiness',lambda:M.validate_readiness508(skipped,school,endpoint,ready['revision'],M.device_inventory508(src)),'DEVICE_HAS_OUTSTANDING_OPERATIONS')
        readiness = work/'device-readiness508.json'; M.sign_receipt(ready,source_identity,readiness)
        offer_path = work/'offer508.json'
        bootstrap_info = B.inspect_source_bootstrap508(fixture.config_path)
        offer = M.create_offer508(dest,dest_identity,source_identity['publicKey'],school,endpoint,fixture.info['bridgeIdentitySha256'],bootstrap_info['serverBootstrapCommitment508'],offer_path)
        check('offer binds real PostgreSQL cluster identity',bool(offer['payload']['destinationDatabase']['clusterSystemIdentifier']))
        derived_key = hashlib.sha256(fixture.bootstrap.decode('utf-8-sig').strip().encode()).hexdigest()
        check('public bootstrap commitment is not the attendance HMAC key',bootstrap_info['serverBootstrapCommitment508'] != derived_key and derived_key.encode() not in M.canonical_json508(offer))
        downgraded = copy.deepcopy(offer['payload']); downgraded['destinationDatabase']['serverVersionNum'] = (src.target_identity()['serverVersionNum']//10000 - 1) * 10000
        downgrade_path = work/'downgrade-offer508.json'; M.sign_receipt(downgraded,dest_identity,downgrade_path)
        reject('older destination PostgreSQL rejected before source fence',lambda:M.freeze_export508(src,source_identity,downgrade_path,dest_identity['publicKey'],fixture.config_path,work/'bad-downgrade-export',readiness),'POSTGRESQL_DOWNGRADE_REFUSED_BEFORE_FREEZE')
        check('downgrade failure leaves original DB unenrolled and writable',src.state() is None and api(source_url,{'action':'health'})[0] == 200)
        M.enroll_source508(src,source_identity,school)
        expected_tables = M.REQUIRED_TABLES | M.RECOVERY_TABLES
        if args.hosted_schema:
            expected_tables |= M.UPLOAD_TABLES | {'native_hosted_invites489'}
        check('all supported source tables have Always write fences',set(src.public_tables()) == expected_tables and M.assert_fence508(src) is None)
        for label,statement in [('disable guard','ALTER TABLE schools DISABLE TRIGGER school_writer_fence508'),('drop control schema','DROP SCHEMA school_migration508 CASCADE'),('mutate control state',"UPDATE school_migration508.control SET state='Frozen'"),('truncate school data','TRUNCATE schools CASCADE')]:
            proc = subprocess.run(psql+['-d','school_local435'],input='SET ROLE school_runtime435; '+statement+';',env=environment,text=True,capture_output=True)
            check('runtime role cannot '+label,proc.returncode != 0)
        src.query("CREATE OR REPLACE FUNCTION school_migration508.guard_writer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NULL; END; $$;")
        reject('same-named no-op fence body is rejected',lambda:M.assert_fence508(src),'DATABASE_FENCE_FUNCTION_CHANGED')
        correct = M.GUARD_FUNCTION508.split('CREATE FUNCTION school_migration508.terminal_state',1)[0].replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1)
        src.query(correct); M.assert_fence508(src)
        stale = subprocess.Popen(psql+['-d','school_local435'],env=environment,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True); processes.append(stale)
        stale.stdin.write("SET ROLE school_runtime435; BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT state FROM school_migration508.control; SELECT pg_advisory_lock(508,999); SELECT pg_sleep(4); UPDATE schools SET name=name; COMMIT;\n"); stale.stdin.close()
        for _ in range(100):
            if sql("SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid=508 AND objid=999 AND granted") != '0': break
            time.sleep(.02)
        writer = subprocess.Popen(psql+['-d','school_local435'],env=environment,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True); processes.append(writer)
        writer.stdin.write("SET ROLE school_runtime435; BEGIN; UPDATE schools SET name=name; SELECT pg_sleep(2); COMMIT;\n"); writer.stdin.close()
        for _ in range(100):
            if sql("SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid=508 AND objid=435 AND mode='ShareLock' AND granted") != '0':
                break
            time.sleep(.02)
        start = time.monotonic()
        export_folder = work/'private-export'
        exported = M.freeze_export508(src,source_identity,offer_path,dest_identity['publicKey'],fixture.config_path,export_folder,readiness,{'SchoolBackups':extra})
        writer.wait(timeout=10)
        check('source freeze waits for existing writer transaction',time.monotonic()-start >= 1.0 and writer.returncode == 0)
        stale.wait(timeout=10)
        stale_error = stale.stderr.read()
        check('pre-freeze repeatable-read snapshot cannot use obsolete Active state',stale.returncode != 0 and ('could not serialize access' in stale_error or 'MIGRATION_FENCED508' in stale_error),stale_error[-1000:])
        check('source is durably Frozen',src.state()['state'] == 'Frozen')
        status,result = api(source_url,push(applied_operation))
        check('source API reports503 while frozen without deleting queue',status == 503 and result.get('code') == 'SERVER_RELOCATION_FENCED508',result)
        check('actual source bridge forwards frozen refusal',api(source_bridge_url,push(applied_operation))[0] == 503)
        proc = subprocess.run(psql+['-d','school_local435'],input='SET ROLE school_runtime435; UPDATE schools SET name=name;',env=environment,text=True,capture_output=True)
        check('old direct database writer is fenced independently of API',proc.returncode != 0 and 'MIGRATION_FENCED508' in proc.stderr)
        manifest = json.loads((export_folder/'database-manifest.json').read_text())
        check('export covers the exact schema, recovery accounts and attachments',set(manifest['tables']) == expected_tables and manifest['tables']['recovery_email621']['rows'] == 1 and manifest['tables']['recovery_challenge621']['rows'] == 1 and manifest['tables']['native_online_proofs']['rows'] == 1 and manifest['tables']['school_records']['rows'] >= 3)
        bridge_bundle = work/'bridge.private.zip'; B.export_bridge508(fixture.config_path,exported,source_identity,bridge_bundle,controller=fixture.service)
        verified_path = work/'verified508.json'
        original_asset_restore = M.restore_assets508
        def interrupted_asset_restore(*args,**kwargs): raise M.MigrationError('SYNTHETIC_ASSET_INTERRUPTION')
        M.restore_assets508 = interrupted_asset_restore
        try:
            reject('interruption after PG restore leaves destination frozen',lambda:M.restore_verify508(dest,dest_identity,export_folder,source_identity['publicKey'],work/'restored-external',verified_path),'SYNTHETIC_ASSET_INTERRUPTION')
        finally:
            M.restore_assets508 = original_asset_restore
        check('interrupted restore is a nonwritable exact source clone',dest.state()['state'] == 'Frozen' and dest.snapshot(school) == manifest)
        verified = M.restore_verify508(dest,dest_identity,export_folder,source_identity['publicKey'],work/'restored-external',verified_path)
        check('exact signed frozen clone resumes without reinitializing records',dest.state()['state'] == 'Verified')
        recovered = M.restore_verify508(dest,dest_identity,export_folder,source_identity['publicKey'],work/'restored-external',work/'verified-recovered508.json')
        check('verified receipt is recoverable after output interruption',M.receipt_hash(recovered) == M.receipt_hash(verified))
        check('all data, schema and sequence counters restore exactly',dest.snapshot(school) == manifest)
        check('destination remains Verified and cannot write',dest.state()['state'] == 'Verified')
        check('explicit external backups restored byte for byte',M.file_sha256(extra/'synthetic-backup.smedb') == M.file_sha256(work/'restored-external/SchoolBackups/synthetic-backup.smedb'))
        destination_url,destination_process = launch('destination508','destination508_app','destination-api',allow_fenced=True)
        check('destination API refuses before retirement',api(destination_url,push(applied_operation))[0] == 503)
        target_bridge = work/'destination-bridge'
        reject('activation requires genuine retired receipt kind',lambda:M.activate_destination508(dest,dest_identity,verified_path,source_identity['publicKey'],work/'fake-active.json',target_bridge),'RECEIPT_SIGNER_MISMATCH')
        target_tls,target_public = port(),port()
        staged = B.stage_bridge508(bridge_bundle,source_identity['publicKey'],verified,dest_identity,target_bridge,destination_url+'/api/sync','127.0.0.1:'+str(target_tls),'127.0.0.1:'+str(target_public))
        check('bridge stage preserves exact school authority profile',B.inspect_bridge508(target_bridge/'local-host.json')['profile'] == fixture.profile and staged['activated'] is False)
        check('staged bootstrap preserves exact original BOM and newline bytes',(target_bridge/'bootstrap.private').read_bytes() == fixture.bootstrap)
        destination_process.terminate(); destination_process.wait(timeout=10)
        destination_url,destination_process = launch('destination508','destination508_app','guarded-destination-api',allow_fenced=True,endpoint=destination_url,stage=target_bridge)
        check('actual guarded API starts fenced with pinned secret file',api(destination_url,push(applied_operation))[0] == 503)
        # Corrupted external files cannot be activated even with a real receipt.
        committed_path = work/'retirement-committed508.json'
        conflict = work/'retirement-output-conflict.json'; conflict.write_text('{}')
        reject('pre-existing retirement output blocks before source retirement',lambda:M.retire_database508(src,source_identity,verified_path,dest_identity['publicKey'],conflict),'RECEIPT_OUTPUT_ALREADY_EXISTS')
        check('retirement output conflict leaves source safely Frozen',src.state()['state'] == 'Frozen')
        committed = M.retire_database508(src,source_identity,verified_path,dest_identity['publicKey'],committed_path)
        check('source retirement committed before source service stop',src.state()['state'] == 'Retired' and source_process.poll() is None)
        class ProcessController:
            def snapshot(self): return fixture.service.snapshot()
            def listening_ports(self):
                found = set()
                for file in ('/proc/net/tcp','/proc/net/tcp6'):
                    for line in Path(file).read_text().splitlines()[1:]:
                        fields = line.split()
                        if fields[3] == '0A': found.add(int(fields[1].rsplit(':',1)[1],16))
                return found
            def disable_and_stop(self):
                for process in (source_bridge_process,source_process,postgres):
                    process.terminate(); process.wait(timeout=15)
                return fixture.service.disable_and_stop()
        stop_path = work/'source-stop508.json'
        stopped = B.stop_source_bridge508(fixture.config_path,committed,source_identity,stop_path,controller=ProcessController())
        check('source process stopped and durable marker recorded',source_process.poll() is not None and stopped['payload']['restartDisabled'] is True and (fixture.directory/'migration-retired508.json').is_file())
        retired_path = work/'source-retired508.json'
        retired = M.finalize_retirement508(source_identity,committed,stopped,retired_path)
        damaged = work/'restored-external/SchoolBackups/archive/receipt.txt'; original = damaged.read_bytes(); damaged.write_bytes(b'changed synthetic fixture')
        reject('activation rejects external asset modification after verification',lambda:M.activate_destination508(dest,dest_identity,retired_path,source_identity['publicKey'],work/'bad-assets-active.json',target_bridge),'RESTORED_ASSET_CONTENT_CHANGED')
        damaged.write_bytes(original)
        conflict = work/'activation-output-conflict.json'; conflict.write_text('{}')
        reject('pre-existing activation output blocks before destination activation',lambda:M.activate_destination508(dest,dest_identity,retired_path,source_identity['publicKey'],conflict,target_bridge),'RECEIPT_OUTPUT_ALREADY_EXISTS')
        check('activation output conflict leaves destination Verified',dest.state()['state'] == 'Verified')
        staged_secret = target_bridge/'bootstrap.private'; staged_secret.write_bytes(b'8'*64)
        reject('changed staged key blocks database activation',lambda:M.activate_destination508(dest,dest_identity,retired_path,source_identity['publicKey'],work/'bad-secret-active.json',target_bridge),'STAGED_BOOTSTRAP_CHANGED508')
        check('key mismatch leaves destination nonwritable Verified',dest.state()['state'] == 'Verified')
        staged_secret.write_bytes(fixture.bootstrap)
        active_path = work/'active508.json'
        active = M.activate_destination508(dest,dest_identity,retired_path,source_identity['publicKey'],active_path,target_bridge)
        check('destination activates only after source processes and listeners stop',dest.state()['state'] == 'Active' and all(p.poll() is not None for p in (postgres,source_process,source_bridge_process)))
        B.activate_bridge508(target_bridge,retired,active,dest_identity)
        check('bridge activation verifies immutable identity and both DB receipts',B.verify_activation508(target_bridge)['bridgeIdentitySha256'] == fixture.info['bridgeIdentitySha256'])
        destination_bridge_url,destination_bridge_process,moved_identity = start_bridge(target_bridge/'local-host.json','destination-bridge')
        check('actual destination bridge preserves approved relay identity',moved_identity.get('schoolId') == school and moved_identity.get('authorityId') == bridge_identity.get('authorityId') and moved_identity.get('endpoint') == bridge_identity.get('endpoint'))
        current_revision = sql('SELECT current_revision FROM schools','destination508')
        status,result = api(destination_bridge_url,push(applied_operation))
        check('original applied operation replays with unchanged receipt',status == 200 and result.get('operations',[{}])[0].get('alreadyApplied') is True and sql('SELECT current_revision FROM schools','destination508') == current_revision,result)
        status,result = api(destination_url,push(first_part))
        check('partial transaction Prepared receipt survives and replays',status == 200 and result.get('operations',[{}])[0].get('status') == 'Prepared' and result['operations'][0].get('alreadyApplied') is True,result)
        final_part = operation('OP-synthetic-relocation508-partone',{'transactionId':transaction,'partCount':2,'partIndex':1,'commit':True,'changes':[]},int(current_revision))
        status,result = api(destination_url,push(final_part))
        check('remaining transaction part completes after relocation',status == 200 and result.get('operations',[{}])[0].get('status') == 'Applied',result)
        after_commit_revision = sql('SELECT current_revision FROM schools','destination508')
        status,result = api(destination_url,push(final_part))
        check('completed partial transaction retry has no duplicate effect',status == 200 and result.get('operations',[{}])[0].get('alreadyApplied') is True and sql('SELECT current_revision FROM schools','destination508') == after_commit_revision,result)
        check('password hashes and private proof bytes are unchanged',sql("SELECT password_salt||'|'||password_hash FROM school_accounts WHERE user_id='admin'",'destination508') == before_account and sql("SELECT encode(data,'hex') FROM native_online_proofs",'destination508') == proof.hex())
        status,result = api(destination_url,{**auth,'action':'account_login','credentialFirstLogin508Version':1,'pagedBootstrap373Version':1,'installationId':'synthetic-new-phone-after-relocation508'})
        check('same credentials login on another phone after migration',status == 200 and result.get('syncAuthorized') is True,result)
        delayed = {**attendance_auth,'action':'portal_sync','revision':int(sql('SELECT current_revision FROM schools','destination508')),'acknowledgmentOnly371':True,'operations':[attendance_operation]}
        wrong_key = work/'wrong-synthetic-bootstrap.private'; wrong_key.write_bytes(b'9'*64); wrong_key.chmod(0o600)
        wrong_url,wrong_process = launch('destination508','destination508_app','negative-wrong-key-api',bootstrap_path=wrong_key)
        wrong_operation = {**attendance_operation,'id':'PORTAL-relocation508-wrong-key'}
        status,denied = api(wrong_url,{**delayed,'operations':[wrong_operation]})
        check('misconfigured replacement key rejects original delayed lease',status == 200 and wrong_operation['id'] not in denied.get('acknowledged',[]) and any('تصريح الحضور' in row.get('message','') for row in denied.get('rejected',[])),denied)
        wrong_process.terminate(); wrong_process.wait(timeout=10)
        lease_revision = sql('SELECT current_revision FROM schools','destination508')
        status,accepted = api(destination_bridge_url,delayed)
        check('original pre-migration lease accepts delayed attendance after relocation',status == 200 and attendance_operation['id'] in accepted.get('acknowledged',[]) and not accepted.get('rejected'),accepted)
        saved_attendance = json.loads(sql("SELECT payload::text FROM school_records WHERE collection_path='[\"attendance\"]' AND entity_id="+M.literal('ATT362-'+attendance_operation['id']),'destination508'))
        check('actual restored database contains delayed attendance row',saved_attendance.get('studentId') == 'STUDENT-LEASE508' and saved_attendance.get('date') == capture.date().isoformat() and saved_attendance.get('status') == 'حاضر')
        check('delayed attendance produces one real revision',int(sql('SELECT current_revision FROM schools','destination508')) == int(lease_revision)+1)
        after_attendance = sql('SELECT current_revision FROM schools','destination508')
        status,replayed = api(destination_bridge_url,delayed)
        check('delayed attendance retry keeps one receipt and one effect',status == 200 and attendance_operation['id'] in replayed.get('acknowledged',[]) and sql('SELECT current_revision FROM schools','destination508') == after_attendance,replayed)
        restart_postgres = start_postgres('source-pg',pgport)
        reject('retired source cannot roll back to Active',lambda:M.abort_frozen_source508(src,source_identity,exported['payload']['transferId']),'ONLY_UNRETIRED_SOURCE_CAN_ABORT')
        proc = subprocess.run(psql+['-d','school_local435'],input="UPDATE school_migration508.control SET state='Active';",env=environment,text=True,capture_output=True)
        check('terminal source fence rejects ordinary operator rollback',proc.returncode != 0 and 'MIGRATION_TERMINAL_STATE' in proc.stderr)
        restart_url,restart_process = launch('school_local435','school_runtime435','retired-source-restart',allow_fenced=True)
        check('restarted source API remains durably fenced',api(restart_url,push(applied_operation))[0] == 503)
        replay = M.activate_destination508(dest,dest_identity,retired_path,source_identity['publicKey'],work/'active508-retry.json',target_bridge)
        check('activation retry returns same stored receipt',M.receipt_hash(replay) == M.receipt_hash(active))
        reject('existing destination data is never overwritten on rerun',lambda:M.restore_verify508(dest,dest_identity,export_folder,source_identity['publicKey'],work/'bad-restore-assets',work/'bad-restore.json'),'MIGRATION_TARGET_NOT_EMPTY')
        check('source and destination have exactly one active DB writer',sum(db.state()['state'] == 'Active' for db in (src,dest)) == 1)
    except Exception as error:
        if not failures:
            failures.append({'name':'harness','detail':str(error),'traceback':traceback.format_exc()})
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
                try: process.wait(timeout=15)
                except subprocess.TimeoutExpired: process.kill(); process.wait()
        for stream in streams: stream.close()
        if fixture is not None: fixture.doCleanups()
        report = {'format':508,'realPostgreSQL':True,'realHttp':True,'twoIsolatedPostgresClusters':True,'twoApiProcesses':True,'realGoBridge':True,'windowsSCMExecuted':False,'sourceControllerFixture':True,'syntheticOnly':True,'systemClockChanged':False,'leaseIssuerChildClockOffsetSeconds':-172800,'guardedDestinationApiLauncher':True,'passed':sum(c['passed'] for c in checks),'checks':checks,'failures':failures,'processesStopped':all(p.poll() is not None for p in processes),'workDirectory':str(work),'backendSha256':M.file_sha256(args.server.parent/'SchoolManagement.SyncApi.dll'),'migrationToolSha256':M.file_sha256(ROOT/'Tools/ServerMigration508/migration508.py'),'bridgeHelperSha256':M.file_sha256(ROOT/'Tools/ServerMigration508/bridge_relocation508.py'),'bridgeBinarySha256':M.file_sha256(args.bridge)}
        (args.output/'RELOCATION508.json').write_text(json.dumps(report,indent=2))
        print(json.dumps({'passed':report['passed'],'failures':failures,'processesStopped':report['processesStopped']}))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
