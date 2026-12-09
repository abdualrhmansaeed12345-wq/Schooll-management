#!/usr/bin/env python3
"""Actual published API and isolated PostgreSQL. All credentials are synthetic."""
import argparse, errno, hashlib, json, os, pathlib, pty, select, socket, subprocess, tempfile, time, urllib.request, urllib.error

p=argparse.ArgumentParser()
for key in ('pg-bin','server','source','backup','output'):p.add_argument('--'+key,required=True)
a=p.parse_args()
pg=pathlib.Path(a.pg_bin).resolve(); server=pathlib.Path(a.server).resolve()
source=pathlib.Path(a.source).resolve(); backup=pathlib.Path(a.backup).resolve()
out=pathlib.Path(a.output).resolve();out.mkdir(parents=True,exist_ok=True)
work=pathlib.Path(tempfile.mkdtemp(prefix='recovery576-',dir=out))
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
             'NativeApi__AllowSchoolRegistration':'false','NativeApi__HostedRegistration489Enabled':'false',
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
        with urllib.request.urlopen(request,timeout=15) as r:return r.status,json.load(r)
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
    check('wrong original password writes no school',recover(False,pw='wrong')[0]!=0 and sql('SELECT count(*) FROM schools')=='0')
    check('wrong original security code writes no school',recover(False,code='wrong-old-recovery-token')[0]!=0 and sql('SELECT count(*) FROM schools')=='0')
    rc,preview=recover()
    check('correct credentials preview is read only',rc==0 and '"previewOnly":true' in preview and sql('SELECT count(*) FROM schools')=='0')
    rc,reply=recover(True)
    check('operator-confirmed recovery commits exactly once',rc==0 and '"roundtripVerified":true' in reply and sql('SELECT count(*) FROM schools')=='1')
    check('original backup archive is identical',len(list((work/'archive').glob('*.smedb')))==1 and hashlib.sha256(next((work/'archive').glob('*.smedb')).read_bytes()).digest()==hashlib.sha256(backup.read_bytes()).digest())
    check('original financial balances retained',sql("SELECT payload->>'paid' FROM school_records WHERE school_id='SCH-BACKUPAB' AND collection_path='[\"invoices\"]' AND entity_id='INV-461'")=='40')
    check('original receipts and pending history not fabricated as server ACKs',sql('SELECT count(*) FROM native_operations')=='0')
    check('new server revision fences old cursors',sql("SELECT current_revision FROM schools WHERE id='SCH-BACKUPAB'")=='5' and sql("SELECT metadata->>'yearResetRevision' FROM native_legacy_state WHERE school_id='SCH-BACKUPAB'")=='5')
    check('recovery refuses overwriting existing school',recover(True)[0]!=0 and sql('SELECT count(*) FROM schools')=='1')
    with (work/'api.log').open('w') as log:
        api_proc=subprocess.Popen([str(server)],cwd=server.parent,env=api_env,stdout=log,stderr=subprocess.STDOUT)
        for _ in range(120):
            try:
                if api({'action':'health'})[0]==200:break
            except OSError:pass
            time.sleep(.2)
        else:raise RuntimeError('recovered API failed health check')
        auth={'schoolId':school,'username':'qaadmin','password':password,'deviceId':'fixture576','installationId':'fixture576'}
        check('old school security code cannot authorize new server',api(auth|{'action':'ping','token':old})[0]==403)
        status,body=api(auth|{'action':'ping','token':new})
        check('manager authenticates with new security code',status==200 and body.get('revision')==5)
        status,body=api(auth|{'action':'sync_pull','token':new,'after':4})
        check('old delta cursor requires fresh server snapshot',status==409 and body.get('code')=='DELTA_BASE_UNAVAILABLE')
    (out/'recovery576-report.json').write_text(json.dumps({'ok':True,'syntheticOnly':True,'checks':checks},indent=2))
finally:
    if api_proc is not None:api_proc.terminate();api_proc.wait(timeout=15)
    if started:run([pg/'pg_ctl','-D',work/'pgdata','-m','fast','-w','stop'])
