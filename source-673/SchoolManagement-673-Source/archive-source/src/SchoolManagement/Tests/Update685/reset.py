import hashlib,json,os,pathlib,re,subprocess,time,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor
def sql(statement):
    return subprocess.check_output(['psql','-XAt','-v','ON_ERROR_STOP=1','-c',statement],text=True).strip()
def post(body):
    req=urllib.request.Request('http://127.0.0.1:5085/api/sync',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    try: res=urllib.request.urlopen(req,timeout=30)
    except urllib.error.HTTPError as err:res=err
    with res:return json.load(res)
def digest(value):return hashlib.sha256(value.encode()).hexdigest()
school='SCH-RESET685A'
other='SCH-RESET685B'
user='owner'
pwd='school-qa-password685'
old='OldSecret685'
new='NewSecret685'
salt='synthetic-685-salt'
for sch in [school,other]:
    sql(f"insert into schools(id,name,token_hash,document_storage_version) values('{sch}','QA','{digest(old)}',1); insert into school_documents values('{sch}','{{\"settings\":{{}},\"v12\":{{\"tenant\":{{}}}}}}',0,now());")
for sch,name,role in [(school,user,'admin'),(other,'othermanager','admin'),(school,'parent','parent'),(school,'employee','accountant')]:
    addr='owner@example.invalid' if name==user else f'{name}@example.invalid'
    payload=json.dumps(dict(id=name,username=name,role=role,email=addr,active=True))
    sql(f"insert into school_accounts(school_id,user_id,username,username_normalized,password_salt,password_hash,payload,active) values('{sch}','{name}','{name}','{name}','{salt}','{digest(salt+'|'+pwd)}','{payload}',true); insert into recovery_email621(school_id,user_id,email,version) values('{sch}','{name}','{addr}',repeat('a',64));")
# Record the contents of the existing school before any recovery request.
for collection in ['students','invoices','studentAttachments292']:
    path=json.dumps([collection])
    sql(f"insert into school_collections values('{school}','{path}',1,1); insert into school_records(school_id,collection_path,position,entity_id,payload) values('{school}','{path}',0,'existing','{{\"id\":\"existing\"}}')")
sql(f"insert into native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision) values('{school}','PENDING-685','offline','owner','synthetic','Prepared',0)")
def preservation_snapshot():
    return [sql(f"select row_to_json(r)::text from {table} r where school_id='{school}' order by 1") for table in ['school_records','native_operations','school_accounts']]
before=preservation_snapshot()
base=dict(schoolId=school,username=user,password=pwd,purpose='school-key-reset')
def begin(**over): return post({**base,'action':'recovery_begin678',**over})
def finish(cid,**over):return post({**base,'action':'recovery_finish678','challengeId':cid,**over})
mail=pathlib.Path(os.environ['QA_MAIL'])
def letter(start):
    for _ in range(100):
        lines=mail.read_text().splitlines()
        if len(lines)>start:return json.loads(lines[start])
        time.sleep(.1)
    raise AssertionError('No SMTP delivery')
def issue():
    count=len(mail.read_text().splitlines());r=begin();assert r['ok'],r
    return r['challengeId'],re.search(r'[0-9]{6}',letter(count))[0]
def allow_next():
    sql("update recovery_challenge621 set issued_at=issued_at-interval '1 hour' where school_id='SCH-RESET685A'")
assert sql("select count(*) from native_devices")=='0'
for override in [dict(password='wrong'),dict(username='parent'),dict(username='employee'),dict(username='othermanager'),dict(schoolId=other)]:
    assert begin(**override)['ok']
assert sql("select count(*) from recovery_challenge621")=='0'
cid,otp=issue()
sql(f"update recovery_challenge621 set issued_at=now()-interval '7 minutes',expires_at=now()-interval '1 minute' where id='{cid}'")
assert not finish(cid,code=otp)['ok']
allow_next();cid,otp=issue()
for _ in range(5):assert not finish(cid,code='000000' if otp!='000000' else '111111')['ok']
assert not finish(cid,code=otp)['ok']
allow_next();cid,otp=issue()
assert not finish(cid,code=otp,schoolId=other,username='othermanager')['ok']
assert not finish(cid,code=otp,purpose='password',email='owner@example.invalid')['ok']
grant=finish(cid,code=otp)['resetGrant']
assert not finish(cid,code=otp)['ok']
def commit():return finish(cid,step='commit',grant=grant,newToken=new)
with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(lambda _:commit(),range(2)))
success=[r for r in results if r['ok']]
assert len(success)==1 and success[0]['schoolId']==school and success[0]['notificationSent'],results
assert not commit()['ok']
assert len(mail.read_text().splitlines())==4 and new not in mail.read_text()
assert sql(f"select current_revision from schools where id='{school}'")=='1'
assert sql(f"select count(*) from audit_log where school_id='{school}' and entity_type='schoolSecurity' and payload='{{}}'")=='1'
assert sql(f"select current_revision from schools where id='{other}'")=='0'
login=dict(action='account_login',schoolId=school,username=user,password=pwd,passwordOnlyLogin461Version=1,managerCredential375Version=1,installationId='SYNTHETIC-DEVICE-685',authorizationOnly=True,verifySchoolKey425=True)
assert not post(dict(login,token=old))['ok']
authorized=post(dict(login,token=new))
assert authorized.get('adminKeyVerified') and authorized.get('syncAuthorized'),authorized
sync=post(dict(login,action='sync_pull',token=new,after=0))
assert sync.get('ok') and sync['schoolId']==school and sync['revision']==1 and sync['changes'],sync
assert before==preservation_snapshot()
assert not post(dict(login,action='sync_pull',token=old))['ok']
print('Verified SMTP OTP and notification, signed-out reset, authorized login and sync pull, previous key refusal, atomic replay and tenant/role/expiry/attempt checks')

# The same account can bind its first installation only after presenting its personal key.
dev='SyntheticDeviceCode685'
sql(f"update school_accounts set payload=payload||jsonb_build_object('deviceKeyHash680','{digest(dev)}'::text) where school_id='{school}' and user_id='{user}'")
first=dict(login,token='',authorizationOnly=False,verifySchoolKey425=False)
assert post(first).get('code')=='PERSONAL_DEVICE_KEY_REQUIRED'
assert post(dict(first,deviceKey680=dev)).get('access')=='admin-account-only'
assert post(dict(login,token=new)).get('syncAuthorized')
assert post(dict(login,token=new,deviceKey680=dev,installationId='ANOTHER-DEVICE-685')).get('code')=='ACCOUNT_DEVICE_ALREADY_BOUND'
print('First manager device binding completed and second device refused')
