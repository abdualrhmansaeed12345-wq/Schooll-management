"""Round-trip an actual synthetic school's portable file over verified loopback HTTPS."""
import argparse, base64, hashlib, json, os, pathlib, secrets, socket, ssl, subprocess, tempfile, time, urllib.request, urllib.error
from contextlib import closing
p=argparse.ArgumentParser()
for k in ('pg','server','source','backup','credentials','stats','output'):p.add_argument('--'+k,required=True,type=pathlib.Path)
p.add_argument('--register',type=pathlib.Path)
a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
if a.backup.suffix!='.smedb':raise ValueError('Native backup required')
school='SCH-QASIXYRS'; creds=json.loads(a.credentials.read_text())
assert creds['Username']=='schooladmin'
def port():
    with closing(socket.socket()) as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
pgport,https=port(),port()
with tempfile.TemporaryDirectory(prefix='school-postgres-') as tmp:
    work=pathlib.Path(tmp);pg,a.server,a.source=map(pathlib.Path.resolve,(a.pg,a.server,a.source))
    passwd=secrets.token_hex(24);pwfile=work/'pgpass';pwfile.write_text(passwd);pwfile.chmod(0o600)
    env=dict(os.environ,PGPASSWORD=passwd,LD_LIBRARY_PATH=str(pg/'runtime'),LC_ALL='C',DOTNET_GCConserveMemory='8',DOTNET_GCHeapHardLimit='0x100000000')
    def run(args,input=None):
        r=subprocess.run([str(x) for x in args],input=input,capture_output=True,text=True,env=(os.environ if str(args[0])=="openssl" else env),timeout=180)
        if r.returncode and pathlib.Path(args[0]).name=='pg_ctl' and (work/'pg.log').exists():
            print((work/'pg.log').read_text()[-1200:].replace(passwd,'[redacted]'),flush=True)
        if r.returncode:raise RuntimeError(pathlib.Path(args[0]).name+' failed: '+r.stderr.replace(passwd,'[redacted]')[-700:])
        return r.stdout.strip()
    def sql(q,db='schooltest',login='qaowner'):
        return run([pg/'bin/psql','-X','-q','-h','127.0.0.1','-p',pgport,'-U',login,'-d',db,'-At','-v','ON_ERROR_STOP=1'],input=q)
    def check(label,ok):
        if not ok:raise AssertionError(label)
        checks.append(label);print('PASS '+label,flush=True)
    checks=[];pgdata=work/'data';server=None;started=False
    try:
        run([pg/'bin/initdb','-L',pg/'share','-U','qaowner','-D',pgdata,'-A','scram-sha-256','--pwfile',pwfile,'--no-locale','-E','UTF8'])
        run([pg/'bin/pg_ctl','-D',pgdata,'-l',work/'pg.log','-o',f'-h 127.0.0.1 -p {pgport} -k ""','-w','start']);started=True
        sql('CREATE DATABASE schooltest;',db='postgres')
        sql("CREATE ROLE schoolapp LOGIN PASSWORD '"+passwd+"' NOSUPERUSER NOCREATEDB NOCREATEROLE;")
        for path in sorted((a.source/'Sql').glob('*.sql'))+sorted((a.source/'HostedSql').glob('*.sql')):sql(path.read_text(encoding='utf-8-sig'))
        sql('GRANT CONNECT ON DATABASE schooltest TO schoolapp; GRANT USAGE ON SCHEMA public TO schoolapp; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO schoolapp; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO schoolapp;')
        invite=secrets.token_urlsafe(32);newkey=secrets.token_urlsafe(32);hashed=hashlib.sha256(invite.encode()).hexdigest()
        sql("INSERT INTO native_hosted_invites489(invite_hash,expires_at) VALUES('"+hashed+"',clock_timestamp()+interval '1 hour')")
        cert=work/'school.crt';key=work/'school.key'
        run(['openssl','req','-x509','-newkey','rsa:2048','-keyout',key,'-out',cert,'-days','1','-nodes','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'])
        origin=f'https://localhost:{https}';endpoint=origin+'/api/sync';ctx=ssl.create_default_context(cafile=cert)
        api_env={k:v for k,v in env.items() if k!='LD_LIBRARY_PATH'}|{'SCHOOL_DB_CONNECTION':f'Host=127.0.0.1;Port={pgport};Database=schooltest;Username=schoolapp;Password={passwd};Pooling=false',
          'SCHOOL_BOOTSTRAP_KEY':secrets.token_hex(32),'NativeApi__Enabled':'true','NativeApi__HostedRegistration489Enabled':'true','NativeApi__AllowSchoolRegistration':'false',
          'NativeApi__MaxRegisteredSchools':'1','NativeApi__HostedPublicEndpoint489':endpoint,'SchoolDirectory__Enabled':'false','ASPNETCORE_URLS':origin,
          'Kestrel__Certificates__Default__Path':str(cert),'Kestrel__Certificates__Default__KeyPath':str(key),'DOTNET_ENVIRONMENT':'Production','Logging__LogLevel__Default':'Warning'}
        def api(body):
            req=urllib.request.Request(endpoint,headers={'Content-Type':'application/json'},data=json.dumps(body).encode())
            try:
                with urllib.request.urlopen(req,context=ctx,timeout=450) as res:return res.status,json.load(res)
            except urllib.error.HTTPError as e:return e.code,json.loads(e.read() or b'{}')
        def start():
            proc=subprocess.Popen([str(a.server)],cwd=a.server.parent,env=api_env,stdout=log,stderr=log)
            for i in range(100):
                if proc.poll() is not None:raise RuntimeError('Sync API failed at startup')
                try:
                    if api({'action':'health'})[0]==200:return proc
                except OSError:pass
                time.sleep(.2)
            proc.terminate();proc.wait();raise RuntimeError('Sync API failed health check')
        digest=None if a.register else hashlib.file_digest(a.backup.open('rb'),'sha256').hexdigest()
        with (work/'api.log').open('wb') as log:
            server=start()
            check('Verified TLS, server and PostgreSQL readiness',api({'action':'health'})[1].get('hostedRecovery578Ready') is True)
            if a.register:
                seed=json.loads(a.register.read_text());owner=seed['users'][0];device='six-year-original-manager'
                req={'action':'hosted_register489','schoolId':school,'schoolName':seed['settings']['schoolName'],'token':creds['SecurityCode'],'username':creds['Username'],'password':creds['Password'],'deviceId':device,'installationId':device,'hostedEndpoint489':endpoint,'registrationInvite489':invite,'database':seed}
                status,receipt=api(req)
                if status!=200:raise RuntimeError('Registration HTTP '+str(status)+' '+str(receipt.get('code',''))+' '+str(receipt.get('message',''))[:200])
                check('Clean original school registered with a real invitation',receipt.get('roundtripVerified') and receipt.get('schoolId')==school)
                status,login=api({'action':'login','schoolId':school,'username':creds['Username'],'password':creds['Password'],'token':creds['SecurityCode'],'deviceId':device,'installationId':device})
                if status!=200:raise RuntimeError('Original owner login HTTP '+str(status)+' '+str(login.get('code',''))+' '+str(login.get('message',''))[:200])
                data=login.get('database') or login.get('data') or {}
                match=next((u for u in data.get('users',[]) if str(u.get('id'))==str(owner['id']) and u.get('username')==creds['Username']),None)
                check('Server authenticates the registered manager',login.get('schoolId')==school and match is not None)
                from datetime import datetime,timezone
                evidence={'ok':True,'roundtripVerified':True,'managerAuthenticated':True,'ownerId':owner['id'],'username':owner['username'],'schoolId':school,'revision':login.get('revision',receipt['revision']),'endpoint':endpoint,'deviceBindingEnabled':bool((login.get('authPolicy') or data.get('settings',{})).get('deviceBindingEnabled',True)),'verifiedAt':datetime.now(timezone.utc).isoformat()}
                (a.output/'registration.json').write_text(json.dumps(evidence))
                raise SystemExit(0)
            packet={'action':'hosted_recovery577','schoolId':school,'deviceId':'six-year-test-device','hostedEndpoint489':endpoint,'registrationInvite489':invite,'size676':a.backup.stat().st_size,'hash676':digest,'transfer676':'status'}
            status,reply=api(packet);check('Empty staged transfer',status==200 and reply['received676']==0)
            offset=0;tick=time.perf_counter()
            with a.backup.open('rb') as f:
                while block:=f.read(1048576):
                    part=packet|{'transfer676':'part','offset676':offset,'partHash676':hashlib.sha256(block).hexdigest(),'part676':base64.b64encode(block).decode()}
                    status,reply=api(part)
                    if status!=200 or reply.get('received676')!=offset+len(block):raise RuntimeError('Chunk at '+str(offset)+' HTTP '+str(status)+' '+str(reply.get('code','')))
                    offset+=len(block)
                    if offset==10485760:
                        server.terminate();server.wait(timeout=30);server=start()
                        check('Confirmed progress survives server restart',api(packet)[1].get('received676')==offset)
            finish=packet|{'transfer676':'finish','username':creds['Username'],'password':creds['Password'],'oldToken577':creds['SecurityCode'],'newToken577':newkey}
            status,review=api(finish)
            if status!=200:raise RuntimeError('Preview HTTP '+str(status)+' '+str(review.get('code',''))+' '+str(review.get('message',''))[:180])
            check('Verified preview leaves the target empty',review.get('previewOnly') and sql('SELECT count(*) FROM schools')=='0')
            request=finish|{'apply577':True,'acceptLostHistory577':True,'previewDigest577':review['previewDigest577']}
            status,receipt=api(request)
            if status!=200:raise RuntimeError('Commit HTTP '+str(status)+' '+str(receipt.get('code',''))+' '+str(receipt.get('message',''))[:180])
            check('Commit matches complete original archive SHA-256',receipt.get('roundtripVerified') and receipt.get('backupSha256')==digest)
            check('Same operation can be resumed after commit',api(finish)[1].get('alreadyRecovered') is True)
            counts={k:int(sql("SELECT count(*) FROM school_records WHERE collection_path='"+json.dumps([k])+"'")) for k in ['students','enrollments','studentAttachments292','users','financialVouchers','invoices']}
            expected=json.loads(a.stats.read_text())
            check('Active and historical enrollment count agrees',counts['enrollments']==sum(y['enrolled'] for y in expected))
            check('All permanent student files retained',counts['students']==sum(y['new'] for y in expected))
            check('Every attachment retained after server-side round trip',counts['studentAttachments292']==3*counts['students']+6)
            login_packet={'action':'login','schoolId':school,'username':creds['Username'],'password':creds['Password'],'token':newkey,'deviceId':packet['deviceId'],'installationId':packet['deviceId'],'authorizationOnly':True}
            status,owner=api(login_packet)
            if status!=200:raise RuntimeError('Restored owner login HTTP '+str(status)+' '+str(owner.get('code','')))
            check('Restored manager signs in and is authorized for the recovered school',owner.get('accountAuthenticated') is True and owner.get('syncAuthorized') is True and owner.get('schoolId')==school and (owner.get('user') or {}).get('username')==creds['Username'])
            status,identity=api({**login_packet,'action':'ping','authorizationOnly':False})
            check('Authenticated restored manager reaches the protected sync endpoint',status==200 and identity.get('schoolId')==school and identity.get('revision')==owner.get('revision'))
            (a.output/'results.json').write_text(json.dumps({'sha256':digest,'bytes':offset,'seconds':round(time.perf_counter()-tick,2),'counts':counts,'checks':checks},indent=2))
    finally:
        if server is not None and server.poll() is None:server.terminate();server.wait(timeout=30)
        if started:run([pg/'bin/pg_ctl','-D',pgdata,'-m','fast','-w','stop'])
