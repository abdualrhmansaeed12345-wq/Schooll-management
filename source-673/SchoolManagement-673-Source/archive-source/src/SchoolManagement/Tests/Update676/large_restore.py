#!/usr/bin/env python3
"""Actual published API and isolated PostgreSQL. All credentials are synthetic."""
import shutil, base64, argparse, errno, hashlib, json, os, pathlib, csv, re, socket, subprocess, tempfile, time, urllib.request, urllib.error

p=argparse.ArgumentParser()
for key in ('pg-bin','server','source','backup','output'):p.add_argument('--'+key,required=True)
p.add_argument('--mib',type=int,required=True)
p.add_argument('--client-dll',type=pathlib.Path)
p.add_argument('--android-apk',type=pathlib.Path)
p.add_argument('--cert-dir',type=pathlib.Path)
p.add_argument('--nginx',action='store_true')
a=p.parse_args()
pg=pathlib.Path(a.pg_bin).resolve(); server=pathlib.Path(a.server).resolve()
source=pathlib.Path(a.source).resolve(); backup=pathlib.Path(a.backup).resolve()
out=pathlib.Path(a.output).resolve();out.mkdir(parents=True,exist_ok=True)
work=pathlib.Path(tempfile.mkdtemp(prefix='recovery577-',dir=out))
def port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
pgport=port();apiport=port()
env=os.environ.copy();env["PGCLIENTENCODING"]="UTF8"
def run(args, **kw):
    return subprocess.run([str(x) for x in args],check=True,capture_output=True,text=True,encoding="utf-8",errors="replace",env=env,timeout=90,**kw).stdout
def sql(q,db='recovery576'):
    return run([pg/'psql','-X','-v','ON_ERROR_STOP=1','-At','-h','127.0.0.1','-p',str(pgport),'-U','recovery576_owner','-d',db],input=q).strip()
checks=[]
def check(name,value):
    if not value:raise AssertionError(name)
    checks.append(name);print('PASS '+name,flush=True)
password='SyntheticOwnerPassword576!'
old='SyntheticOldRecoveryToken576-12345'
new=env.get('TEST_NEW_SCHOOL_TOKEN','SyntheticNewRecoveryToken576-1234567890')
school='SCH-BACKUPAB'
api_env=env|{'SCHOOL_DB_CONNECTION':f'Host=127.0.0.1;Port={pgport};Database=recovery576;Username=recovery576_app;Pooling=false',
             'SCHOOL_BOOTSTRAP_KEY':'synthetic-recovery576-bootstrap-only','NativeApi__Enabled':'true',
             'NativeApi__AllowSchoolRegistration':'false','NativeApi__HostedRegistration489Enabled':'true','NativeApi__MaxRegisteredSchools':'1','NativeApi__HostedPublicEndpoint489':'https://synthetic.invalid/api/sync','SchoolDirectory__Enabled':'false',
             'ASPNETCORE_URLS':f'http://127.0.0.1:{apiport}','DOTNET_ENVIRONMENT':'Production','Logging__LogLevel__Default':'Warning'}
if a.android_apk:api_env['Logging__LogLevel__Microsoft.AspNetCore.Hosting.Diagnostics']='Information'
if a.client_dll or a.android_apk:
    cert=work/'qa.crt';key=work/'qa.key'
    if a.cert_dir:
        cert=a.cert_dir/'qa.crt';key=a.cert_dir/'qa.key'
    else:
        run(['openssl','req','-x509','-newkey','rsa:2048','-keyout',key,'-out',cert,'-days','1','-nodes',
             '-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost'])
    origin=f'https://localhost:{apiport}'
    api_env.update({'ASPNETCORE_URLS':origin,'Kestrel__Certificates__Default__Path':str(cert),
                    'Kestrel__Certificates__Default__KeyPath':str(key),'NativeApi__HostedPublicEndpoint489':origin+'/api/sync'})
    if a.android_apk:
        api_env['NativeApi__HostedPublicEndpoint489']=f'https://10.0.2.2:{apiport}/api/sync'
    import ssl
    context=ssl.create_default_context(cafile=str(a.cert_dir/"ca.crt" if a.cert_dir else cert))
else:
    origin=f'http://127.0.0.1:{apiport}'
    context=None
def api(body):
    request=urllib.request.Request(origin+'/api/sync',json.dumps(body).encode(),{'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(request,timeout=90,context=context) as r:return r.status,json.load(r)
    except urllib.error.HTTPError as r:
        try:return r.code,json.load(r)
        except ValueError:return r.code,{}
api_proc=None
proxy=None
if a.nginx:
    if not a.client_dll or os.name=="nt":raise ValueError("Nginx QA requires the Linux HTTPS client")
    import http.client
    proxyport=port()
    origin=f'https://localhost:{proxyport}'
    api_env['ASPNETCORE_URLS']=f'http://127.0.0.1:{apiport}'
    api_env['NativeApi__HostedPublicEndpoint489']=origin+'/api/sync'
    for option in ['Kestrel__Certificates__Default__Path','Kestrel__Certificates__Default__KeyPath']:api_env.pop(option,None)
    conf=work/'nginx.conf'
    conf.write_text(f"""worker_processes 1;
pid {work}/nginx.pid;
error_log {work}/proxy-error.log;
events {{ worker_connections 128; }}
http {{ access_log off; client_max_body_size 2m; client_body_temp_path {work}/bodies; proxy_temp_path {work}/responses; fastcgi_temp_path {work}/fastcgi; scgi_temp_path {work}/scgi; uwsgi_temp_path {work}/uwsgi;
server {{listen 127.0.0.1:{proxyport} ssl; server_name localhost; ssl_certificate {cert}; ssl_certificate_key {key};
location /api/sync {{proxy_read_timeout 120s; proxy_request_buffering off; proxy_pass http://127.0.0.1:{apiport};}}
}}}}""")
    proxy=subprocess.Popen(['nginx','-p',str(work),'-c',str(conf),'-g','daemon off;'])
started=False
try:
    if os.name=='nt':
        identity=next(csv.reader(run(['whoami.exe','/user','/fo','csv','/nh']).splitlines()))[1]
        assert re.fullmatch(r'S-1-5-[0-9-]+',identity) and work.parent==out
        run(['icacls.exe',work,'/inheritance:r','/grant:r','*'+identity+':(OI)(CI)F','*S-1-5-18:(OI)(CI)F'])
    run([pg/'initdb','-D',work/'pgdata','-U','recovery576_owner','-A','trust','--no-locale','--encoding=UTF8'])
    with (work/'pgctl.log').open('w') as control:
        subprocess.run([str(pg/('pg_ctl.exe' if os.name=='nt' else 'pg_ctl')),'-D',str(work/'pgdata'),'-l',str(work/'postgres.log'),'-o',f'-h 127.0.0.1 -p {pgport}'+('' if os.name=='nt' else ' -k ""'),'-w','start'],stdout=control,stderr=subprocess.STDOUT,check=True,timeout=90)
    started=True
    sql('CREATE ROLE recovery576_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;','postgres')
    sql('CREATE DATABASE recovery576;','postgres')
    for f in sorted((source/'Sql').glob('*.sql'))+sorted((source/'HostedSql').glob('*.sql')):sql(f.read_text(encoding='utf-8-sig'))
    sql('GRANT CONNECT ON DATABASE recovery576 TO recovery576_app; GRANT USAGE ON SCHEMA public TO recovery576_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO recovery576_app; GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO recovery576_app;')
    invite=base64.urlsafe_b64encode(bytes(range(32))).decode().rstrip('=')
    digest=hashlib.sha256(invite.encode()).hexdigest()
    sql("INSERT INTO native_hosted_invites489(invite_hash,expires_at) VALUES('"+digest+"',clock_timestamp()+interval '1 hour')")
    with (work/'api.log').open('w') as log:
        api_proc=subprocess.Popen([str(server)],cwd=server.parent,env=api_env,stdout=log,stderr=subprocess.STDOUT)
        for _ in range(120):
            try:
                if api({'action':'health'})[0]==200:break
            except OSError:pass
            time.sleep(.2)
        else:raise RuntimeError('API failed health check')
        status,health=api({'action':'health'})
        check('server advertises exact recovery protocol',status==200 and health.get('hostedRecovery578Version')==1 and health.get('hostedRecoveryNative579Version')==1 and health.get('hostedRecovery578Ready') is True)
        if a.nginx:
            # Send the old request's real length. Expect: 100-continue lets the proxy reject it before body transmission.
            attempt=http.client.HTTPSConnection('localhost',proxyport,context=context,timeout=15)
            attempt.putrequest('POST','/api/sync')
            attempt.putheader('Content-Length',str(4*((backup.stat().st_size+2)//3)))
            attempt.putheader('Expect','100-continue');attempt.endheaders()
            check('single base64 restore request rejected by 2 MiB Nginx limit',attempt.getresponse().status==413)
            attempt.close()
        if a.android_apk:
            package='school.qa.restore689'
            def adb(*args,timeout=160):return subprocess.run(['adb',*map(str,args)],capture_output=True,text=True,check=True,timeout=timeout).stdout
            adb('install','-r','-g','--no-incremental',a.android_apk.resolve())
            adb('shell','settings','put','global','http_proxy',':0')
            adb('shell','run-as',package,'mkdir','-p','files')
            adb('shell','am','force-stop',package)
            adb('shell','run-as',package,'rm','-f','files/result','files/local-result')
            with backup.open('rb') as f:
                subprocess.run(['adb','exec-in',f"run-as {package} sh -c 'cat > files/fixture.smedb'"],stdin=f,check=True,timeout=180)
            adb('shell','am','start','-n',package+'/.TestActivity','--es','url',api_env['NativeApi__HostedPublicEndpoint489'],'--es','invite',invite)
            slept=False
            staged=0
            for attempt in range(420):
                if attempt in (3,15,45,90,180) or attempt%60==0:
                    pid=subprocess.run(['adb','shell','pidof',package],text=True,capture_output=True)
                    print('ANDROID_PROGRESS',attempt,'alive',bool(pid.stdout.strip()),'confirmedBytes',staged,flush=True)
                    if attempt>=3 and not pid.stdout.strip():
                        crash=subprocess.run(['adb','logcat','-b','crash','-d','-t','80'],text=True,capture_output=True)
                        lines=[line[:240] for line in crash.stdout.splitlines() if any(t in line for t in ['Exception','Caused by','Fatal signal','FATAL EXCEPTION','mono-rt'])]
                        raise RuntimeError('Android acceptance activity stopped: '+' '.join(lines[-6:]))
                status=subprocess.run(['adb','shell','run-as',package,'cat','files/result'],text=True,capture_output=True)
                if status.returncode==0 and status.stdout.strip():
                    if status.stdout.strip()!='PASS':
                        local=subprocess.run(['adb','shell','run-as',package,'cat','files/local-result'],text=True,capture_output=True)
                        print('ANDROID_LOCAL_RESTORE',a.mib,local.stdout.strip(),flush=True)
                        messages=[line for line in (work/'api.log').read_text().splitlines() if 'Request finished HTTP/' in line]
                        print('Recent synthetic API responses',messages[-8:],flush=True)
                        raise AssertionError('Synthetic Android restore: '+status.stdout.strip()[:800])
                    check('Android client obtained verified server receipt',True);break
                staged=int(sql('SELECT COALESCE(MAX(received),0) FROM hosted_restore676;')) if not slept else staged
                if not slept and staged:
                    adb('shell','input','keyevent','3')
                    adb('shell','input','keyevent','223')
                    time.sleep(3)
                    adb('shell','input','keyevent','224'); adb('shell','wm','dismiss-keyguard')
                    slept=True
                time.sleep(1)
            else:raise AssertionError('Timed out waiting for Android client')
            local=adb('shell','run-as',package,'cat','files/local-result').strip()
            print('ANDROID_LOCAL_RESTORE',a.mib,local,flush=True)
            if a.mib==20:check('Android local SQLite restore',local=='verified')
            check('switched away and put Android to sleep during upload',slept)
            check('all Android attachment records restored',sql("SELECT count(*) FROM school_records WHERE collection_path='[\"studentDocuments\"]'")==str(a.mib))
        elif a.client_dll:
            child_env=env|{'TEST_URL':origin+'/api/sync','TEST_INVITE':invite,'SSL_CERT_FILE':str(cert),'NO_PROXY':'localhost,127.0.0.1'}
            if os.name=='nt':
                run(['certutil','-f','-addstore','Root',cert])
            subprocess.run(['dotnet',str(a.client_dll.resolve()),str(backup),str(work/'device')],env=child_env,check=True,timeout=600)
            check('client received confirmed upload and all records survived',sql("SELECT count(*) FROM school_records WHERE collection_path='[\"studentDocuments\"]'")==str(a.mib))
            copy=next((work/'device'/'HostedRecovery577Archives').glob('*.smedb'))
            with copy.open('rb') as archived,backup.open('rb') as original:
                check('archived backup exact after HTTPS upload',hashlib.file_digest(archived,'sha256').digest()==hashlib.file_digest(original,'sha256').digest())
        else:
            packet={'action':'hosted_recovery577','schoolId':school,'deviceId':'fixture676-native-device','hostedEndpoint489':'https://synthetic.invalid/api/sync','registrationInvite489':invite,
                    'size676':backup.stat().st_size,'hash676':hashlib.file_digest(backup.open('rb'),'sha256').hexdigest(),'transfer676':'status'}
            check('unauthorized stage refused',api(packet|{'registrationInvite489':'wrong'})[0]==403)
            code,status=api(packet)
            check('new transfer starts at zero',code==200 and status['received676']==0)
            pos=0
            with backup.open('rb') as stream:
                while block:=stream.read(1048576):
                    part=packet|{'transfer676':'part','offset676':pos,'partHash676':hashlib.sha256(block).hexdigest(),'part676':base64.b64encode(block).decode()}
                    if pos==5*1048576:
                        import http.client
                        interrupted=http.client.HTTPConnection('127.0.0.1',apiport,timeout=10)
                        encoded=json.dumps(part).encode()
                        interrupted.putrequest('POST','/api/sync')
                        interrupted.putheader('Content-Type','application/json')
                        interrupted.putheader('Content-Length',str(len(encoded)))
                        interrupted.endheaders();interrupted.send(encoded[:len(encoded)//2]);interrupted.close()
                        check('connection cut inside chunk does not advance confirmed offset',api(packet)[1]['received676']==pos)
                    code,reply=api(part)
                    if code!=200:raise RuntimeError((code,reply))
                    pos+=len(block)
                    assert reply['received676']==pos
                    if pos==10*1048576:
                        api_proc.terminate();api_proc.wait(timeout=20)
                        api_proc=subprocess.Popen([str(server)],cwd=server.parent,env=api_env,stdout=log,stderr=subprocess.STDOUT)
                        for _ in range(120):
                            try:
                                if api({'action':'health'})[0]==200:break
                            except OSError:pass
                            time.sleep(.2)
                        check('server restart resumes from durable checkpoint',api(packet)[1]['received676']==pos)
                        check('stale repeated part cannot append',api(part)[0]==409)
                    if pos%(100*1048576)==0:print('MiB',pos//1048576,flush=True)
            query=packet|{'transfer676':'finish','username':'qaadmin','password':password,'oldToken577':old,'newToken577':new}
            code,reply=api(query)
            print('preview',code,reply,flush=True)
            check('verified preview leaves target empty',code==200 and reply['previewOnly'] and sql('SELECT count(*) FROM schools')=='0')
            import http.client
            connection=http.client.HTTPConnection('127.0.0.1',apiport,timeout=120)
            body=json.dumps(query|{'apply577':True,'acceptLostHistory577':True,'previewDigest577':reply['previewDigest577']}).encode()
            connection.request('POST','/api/sync',body,{'Content-Type':'application/json'})
            # Drop the client before reading any response, after the durable commit.
            for _ in range(600):
                if sql('SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL')=='1':break
                time.sleep(.25)
            else:raise AssertionError('timed out waiting for the durable commit')
            connection.close()
            for _ in range(40):
                code,receipt=api(query)
                if code!=429:break
                time.sleep(.25)
            check('lost unread apply response recovered by original operation',code==200 and receipt.get('alreadyRecovered') is True)
            check('commit verifies exact hash and row contents',code==200 and receipt['roundtripVerified'] and receipt['backupSha256']==packet['hash676'])
            check('every synthetic attachment survives at its original length',sql("SELECT count(*) FROM school_records WHERE collection_path='[\"studentDocuments\"]' AND length(split_part(payload->>'fileData',',',2))=1048576")==str(a.mib))
            check('student retained with original identity',sql("SELECT count(*) FROM school_records WHERE collection_path='[\"students\"]' AND entity_id='ST-461'")=='1')
            check('invoice balance remains 60',sql("SELECT (payload->>'total')::numeric-(payload->>'paid')::numeric FROM school_records WHERE entity_id='INV-461'")=='60')
            check('payment still 40',sql("SELECT payload->>'amount' FROM school_records WHERE entity_id='PAY-461'")=='40')
            check('invitation consumed once and no historical ACK fabricated',sql("SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL")=='1' and sql("SELECT count(*) FROM native_operations")=='0')
            check('staged encrypted files removed on commit',sql('SELECT count(*) FROM hosted_restore_parts676')=='0')
            check('lost response can be recovered without reupload',api(packet)[1]['received676']==pos and api(query)[1]['alreadyRecovered'])
            check('receipt replay checks original credentials',api(query|{'oldToken577':'wrong'})[0]==403)
            auth={'schoolId':school,'username':'qaadmin','password':password,'token':new,'deviceId':'readback676','action':'admin_bootstrap_page','path':['studentDocuments'],'expectedRevision':5}
            for cursor in [-1,a.mib-2]:
                code,page=api(auth|{'afterPosition':cursor})
                check('restored attachment page at '+str(cursor),code==200 and page['records'][0]['position']==cursor+1 and page['hasMore']==(cursor==-1))
                item=page['records'][0]
                record=json.loads(item['json']);sample=base64.b64decode(record['fileData'].split(',',1)[1],validate=True)
                check('sample opens as PNG/PDF at '+str(cursor),sample.startswith(b'\x89PNG\r\n\x1a\n') if (cursor+1)%2==0 else sample.startswith(b'%PDF-1.4') and sample.endswith(b'%%EOF\n'))
                if env.get('RESTORE_QA_RENDER')=='1':
                    import io
                    if (cursor+1)%2==0:
                        from PIL import Image
                        image=Image.open(io.BytesIO(sample));image.load()
                        check('actual downloaded PNG pixel',image.size==(1,1) and image.getpixel((0,0))==((cursor+1)%256,80,120))
                    else:
                        import fitz
                        with fitz.open(stream=sample,filetype='pdf') as doc:
                            check('actual downloaded PDF renders',len(doc)==1 and not doc.is_repaired and doc[0].get_pixmap().width==100)
                check('sample is linked to original pupil',record['studentId']=='ST-461')
                check('downloaded exact attachment hash '+str(cursor),hashlib.sha256(item['json'].encode()).hexdigest()==item['sha256'] and json.loads(item['json'])['id']=='DOC-'+str(cursor+1))
        if a.android_apk or a.client_dll:
            check('restored original school, pupil, invoice, payment and balance',
                  sql("SELECT count(*) FROM schools")=='1' and
                  sql("SELECT count(*) FROM school_records WHERE entity_id='ST-461'")=='1' and
                  sql("SELECT (payload->>'total')::int-(payload->>'paid')::int FROM school_records WHERE entity_id='INV-461'")=='60' and
                  sql("SELECT payload->>'amount' FROM school_records WHERE entity_id='PAY-461'")=='40')
    (out/'results.json').write_text(json.dumps({'mib':a.mib,'bytes':backup.stat().st_size,'checks':checks},indent=2))
finally:
    if a.client_dll and os.name=='nt':
        import ssl
        thumb=hashlib.sha1(ssl.PEM_cert_to_DER_cert(cert.read_text())).hexdigest()
        run(['certutil','-delstore','Root',thumb])
    if proxy is not None:proxy.terminate();proxy.wait(timeout=15)
    if api_proc is not None:api_proc.terminate();api_proc.wait(timeout=15)
    if started:run([pg/'pg_ctl','-D',work/'pgdata','-m','fast','-w','stop'])
    if (out/'results.json').exists() and not (work/'pgdata/postmaster.pid').exists():
        shutil.rmtree(work)
