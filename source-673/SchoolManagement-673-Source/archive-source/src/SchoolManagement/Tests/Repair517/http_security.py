import copy,hashlib

def run(ctx):
 api,check,sql=ctx['api'],ctx['check'],ctx['sql'];url=ctx['enabled'];password=ctx['password'];initial=len(ctx['checks'])
 for index,secret in enumerate(('SK-ABCDEFGHJKLMNPQRSTUVWXYZ','SK-ABCDEFGHJKLM-NPQRSTUVWXYZ')):
  sid=('SCH-SECURITYAA','SCH-SECURITYBB')[index];device='synthetic-security517-manager-'+str(index)
  req=copy.deepcopy(ctx['registration']);req.update(schoolId=sid,schoolName='Synthetic security517 '+str(index),token=secret,installationId='synthetic-security517-owner-'+str(index))
  req['database']['settings'].update(schoolCode=sid,schoolName=req['schoolName'])
  status,result=api(url,req);check('517 register independent school '+sid,status==200 and result.get('roundtripVerified') is True,result)
  request={'action':'account_login','schoolId':sid,'username':'admin508','password':password,'installationId':device,'deviceId':device,'passwordOnlyLogin461Version':1,'managerCredential375Version':1,'managerFirstDeviceKey499Version':1}
  status,result=api(url,{**request,'token':' '+secret.lower().replace('-','\u2011')+' ','verifySchoolKey425':True})
  check('517 generated key display aliases authenticate shape '+str(index),status==200 and result.get('syncAuthorized') is True,result)
  grant=result['managerCredential375'];before=sql("SELECT current_revision::text||'|'||token_hash FROM schools WHERE id='"+sid+"';")
  probe={**request,'action':'sync_status','operationIds':[],'managerCredential375':grant}
  status,result=api(url,{**probe,'token':'WRONG-LOCAL-SYNTHETIC-KEY','verifySchoolKey425':True})
  check('517 explicit key probe cannot be approved by device grant '+str(index),status==403 and result.get('code')=='SCHOOL_TOKEN_INVALID',result)
  status,result=api(url,{**probe,'token':secret,'verifySchoolKey425':True})
  check('517 exact key probe succeeds without data operations '+str(index),status==200 and result.get('ok') is True and result.get('operations')==[],result)
  status,result=api(url,{**probe,'token':''})
  check('517 established device grant remains accepted without an explicit key probe '+str(index),status==200 and result.get('ok') is True,result)
  check('517 key probing did not rotate identity or advance revision '+str(index),sql("SELECT current_revision::text||'|'||token_hash FROM schools WHERE id='"+sid+"';")==before)
  other=('SCH-SECURITYBB','SCH-SECURITYAA')[index]
  if index:
   status,result=api(url,{**probe,'schoolId':other,'token':secret,'verifySchoolKey425':True})
   check('517 foreign-school key and device grant remain denied',status==403,result)
 return len(ctx['checks'])-initial
