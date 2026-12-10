#!/usr/bin/env python3
"""Actual published API and isolated PostgreSQL. All credentials are synthetic."""
import base64, argparse, errno, hashlib, json, os, pathlib, pty, select, socket, subprocess, tempfile, time, urllib.request, urllib.error

p=argparse.ArgumentParser()
for key in ('pg-bin','server','source','backup','output'):p.add_argument('--'+key,required=True)
p.add_argument('--tampered',required=True)
a=p.parse_args()
pg=pathlib.Path(a.pg_bin).resolve(); server=pathlib.Path(a.server).resolve()
source=pathlib.Path(a.source).resolve(); backup=pathlib.Path(a.backup).resolve()
out=pathlib.Path(a.output).resolve();out.mkdir(parents=True,exist_ok=True)
work=pathlib.Path(tempfile.mkdtemp(prefix='recovery577-',dir=out))
def port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
pgport=port();apiport=port()
env=os.environ.copy()
def run(args, **kw):
    return subprocess.run([str(x) for x in args],check=True,capture_output=True,text=True,env=env,timeout=90,**kw).stdout
def sql(q,db='recovery576'):
    return run([pg/'psql','-X','-v','ON_ERROR_STOP=1','-At','-h','127.0.0.1','-p',str(pgport),'-U','recovery576_owner','-d',db],input=q).strip()
checks=[]
def check(name,value):
    if not value:raise AssertionError(name)
    checks.append(name);print('PASS '+name,flush=True)
password='SyntheticOwnerPassword576!'
old='SyntheticOldRecoveryToken576-12345'
new='SyntheticNewRecoveryToken576-1234567890'
school='SCH-BACKUPAB'
api_env=env|{'SCHOOL_DB_CONNECTION':f'Host=127.0.0.1;Port={pgport};Database=recovery576;Username=recovery576_app;Pooling=false',
             'SCHOOL_BOOTSTRAP_KEY':'synthetic-recovery576-bootstrap-only','NativeApi__Enabled':'true',
             'NativeApi__AllowSchoolRegistration':'false','NativeApi__HostedRegistration489Enabled':'true','NativeApi__MaxRegisteredSchools':'1','NativeApi__HostedPublicEndpoint489':'https://synthetic.invalid/api/sync','SchoolDirectory__Enabled':'false',
             'ASPNETCORE_URLS':f'http://127.0.0.1:{apiport}','DOTNET_ENVIRONMENT':'Production','Logging__LogLevel__Default':'Warning'}
def recover(apply=False,pw=password,code=old):
    master,slave=pty.openpty()
    proc=subprocess.Popen([str(server),'--DisasterRecovery576:File='+str(backup),'--DisasterRecovery576:ArchiveDirectory='+str(work/'archive'),'--DisasterRecovery576:Apply='+str(apply).lower()],cwd=server.parent,env=api_env,stdin=slave,stdout=slave,stderr=slave)
    os.close(slave);buf=b''
    prompts=[('اسم مستخدم مدير المدرسة الأصلي: ','qaadmin'),('كلمة المرور الأصلية: ',pw),('رمز الأمان الأصلي: ',code)]
    if apply and pw==password and code==old:prompts += [('اكتب رمز المدرسة: ',school),('رمز أمان جديد عشوائي (10 خانات فأكثر): ',new),('أعد إدخال رمز الأمان الجديد: ',new)]
    deadline=time.monotonic()+90
    try:
        while time.monotonic()<deadline:
            if select.select([master],[],[],.2)[0]:
                try:part=os.read(master,65536)
                except OSError as e:
                    if e.errno==errno.EIO:break
                    raise
                if not part:break
                buf+=part
                if prompts and prompts[0][0].encode() in buf:
                    prompt,value=prompts.pop(0);buf=buf.split(prompt.encode(),1)[1];os.write(master,(value+'\n').encode())
            if proc.poll() is not None:break
        result=proc.wait(timeout=8)
        return result,buf.decode(errors='replace')
    finally:
        if proc.poll() is None:proc.kill();proc.wait()
        os.close(master)
def api(body):
    request=urllib.request.Request(f'http://127.0.0.1:{apiport}/api/sync',json.dumps(body).encode(),{'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(request,timeout=90) as r:return r.status,json.load(r)
    except urllib.error.HTTPError as r:return r.code,json.load(r)
api_proc=None
started=False
try:
    run([pg/'initdb','-D',work/'pgdata','-U','recovery576_owner','-A','trust','--no-locale','--encoding=UTF8'])
    run([pg/'pg_ctl','-D',work/'pgdata','-l',work/'postgres.log','-o',f'-h 127.0.0.1 -p {pgport} -k ""','-w','start']);started=True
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
        packet={'action':'hosted_recovery577','schoolId':school,'username':'qaadmin','password':password,
                'oldToken577':old,'newToken577':new,'deviceId':'fixture577-native-device','hostedEndpoint489':'https://synthetic.invalid/api/sync',
                'registrationInvite489':invite,'backup577':base64.b64encode(backup.read_bytes()).decode(),'apply577':False}
        def empty():
            return sql('SELECT count(*) FROM schools')=='0' and sql('SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL')=='0'
        check('invalid invitation does not restore',api(packet|{'registrationInvite489':'wrong'})[0]==403 and empty())
        check('wrong original password does not restore',api(packet|{'password':'wrong'})[0]==403 and empty())
        check('wrong original security code does not restore',api(packet|{'oldToken577':'wrong'})[0]==403 and empty())
        check('wrong host cannot restore',api(packet|{'hostedEndpoint489':'https://other.invalid/api/sync'})[0]==409 and empty())
        status,bad=api(packet|{'backup577':base64.b64encode(pathlib.Path(a.tampered).read_bytes()).decode()})
        print('tampered result',status,bad.get('code'),flush=True)
        check('tampered packed baseline rejected without consuming invite',status==409 and bad.get('code')=='RECOVERY_BASELINE_INVALID' and empty())
        status,preview=api(packet)
        print('packed preview result',status,preview.get('code'),flush=True)
        check('preview correct original credentials without creating school',status==200 and preview.get('previewOnly') is True and empty())
        check('preview returns original file hash',preview['backupSha256']==hashlib.sha256(backup.read_bytes()).hexdigest())
        check('commit requires exact reviewed preview',api(packet|{'apply577':True})[0]==409 and empty())
        commit=packet|{'apply577':True,'acceptLostHistory577':True,'previewDigest577':preview['previewDigest577']}
        status,reply=api(commit)
        check('atomic commit of backup to empty PostgreSQL and consumes invite once',status==200 and reply.get('roundtripVerified') is True and sql('SELECT count(*) FROM schools')=='1' and sql('SELECT count(*) FROM native_hosted_invites489 WHERE consumed_at IS NOT NULL')=='1')
        check('invoice balance retained',sql("SELECT payload->>'paid' FROM school_records WHERE school_id='SCH-BACKUPAB' AND collection_path='[\"invoices\"]' AND entity_id='INV-461'")=='40')
        check('large original attachment retained',int(sql("SELECT length(payload->>'fileData') FROM school_records WHERE entity_id='SYNTHETIC-PHOTO578'"))>700000)
        check('no fabricated old ACK',sql('SELECT count(*) FROM native_operations')=='0')
        check('retry after lost response does not duplicate school',api(commit)[1].get('alreadyRecovered') is True and sql('SELECT count(*) FROM schools')=='1')
        check('changed new token cannot reuse invitation',api(packet|{'newToken577':'AnotherDifferentSyntheticToken577-12345'})[0]==409)
        auth={'schoolId':school,'username':'qaadmin','password':password,'deviceId':'fixture577','installationId':'fixture577'}
        check('old code rejected',api(auth|{'action':'ping','token':old})[0]==403)
        code,body=api(auth|{'action':'ping','token':new})
        check('new code and original manager can authenticate',code==200 and body.get('revision')==5)
        code,body=api(auth|{'action':'pull','token':new})
        check('fresh manager downloads restored school',code==200 and body.get('revision')==5 and body.get('scoped') is False)
        recovered=body['database']
        check('all 3500 extra large fixture documents retained',len(recovered['studentDocuments'])==3501)
        check('last document exact after download',next(i for i in recovered['studentDocuments'] if i['id']=='SYNTHETIC-DOC579-3499')['fileData']=='A'*1500+'3499')
        check('downloaded original invoices and payments exact',any(i['id']=='INV-461' and i['paid']==40 for i in recovered['invoices']) and any(i['id']=='PAY-461' and i['amount']==40 for i in recovered['payments']))
        check('downloaded attachment exact',next(i for i in recovered['studentDocuments'] if i['id']=='SYNTHETIC-PHOTO578')['fileData']=='عربي😀'*1000+'A'*700000)
        check('old client journal not downloaded as new work','_localSync302' not in recovered and '_localSyncAck317' not in recovered)
        code,body=api(auth|{'action':'sync_pull','token':new,'after':4})
        check('old cursor cannot replay into new generation',code==409 and body.get('code')=='DELTA_BASE_UNAVAILABLE')
    (out/'hosted579-report.json').write_text(json.dumps({'ok':True,'syntheticOnly':True,'checks':checks},indent=2))
finally:
    if api_proc is not None:api_proc.terminate();api_proc.wait(timeout=15)
    if started:run([pg/'pg_ctl','-D',work/'pgdata','-m','fast','-w','stop'])
