import hashlib
import json


def exercise(api, endpoint, imported, check, scenario, password, token):
    data=scenario['base']
    school='SCH-ADMINTWO'
    status, result=imported(data,school)
    check('720 synthetic school imported',status==200 and result.get('roundtripVerified'))
    device='SYNTHETIC-ANDROID-SHARED-720'
    def call(name,action='account_login',**fields):
        return api(endpoint,dict(schoolId=school,username=name,password=password,installationId=device,deviceId=device,action=action,**fields))
    def login(name,**extra):
        return call(name,adminAccessVersion=2,managerCredential375Version=1,authorizationOnly=True,**extra)
    for name in ('qa-first','qa-second'):
        status,body=login(name)
        check('720 '+name+' prompts for school key alone',status==200 and body.get('accountAuthenticated') and body.get('syncAuthorized') is False,{'status':status,'code':body.get('code')})
        status,body=login(name,token=token)
        check('720 '+name+' authorizes without a personal device code',status==200 and body.get('syncAuthorized') and body.get('actorBinding720Version')==1,{'status':status,'code':body.get('code')})
        if name=='qa-first':grant=body['managerCredential375']
    status,body=login('qa-teacher')
    check('720 teacher still needs issued code',status==403 and body.get('code')=='PERSONAL_DEVICE_KEY_REQUIRED',{'status':status,'code':body.get('code')})
    status,body=login('qa-second',expectedActorId720=scenario['transactions'][0]['id'],token=token)
    check('720 a different id cannot reuse the same login operation',status==403 and body.get('code')=='LOGIN_FAILED')
    revision=0
    for n,(name,part) in enumerate(zip(['qa-first','qa-second'],scenario['transactions'])):
        payload={'changes':part['changes']}
        wire=json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':'))
        op={'operationId':'OP-ADMIN-RENAME-720-'+str(n),'entityType':'users','entityId':str(part['id']),'action':'Update','baseRevision':revision,
            'createdAt':'2026-12-04T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}
        status,body=call(name,'sync_push',operations=[op],token=token,expectedActorId720=str(part['id']))
        check('720 '+name+' own audited change accepted',status==200 and op['operationId'] in body.get('acknowledgedOperationIds',[]),{'status':status,'code':body.get('code'),'rejected':body.get('rejectedOperations')})
        revision=int(body.get('revision') or body.get('serverRevision') or revision+1)
        final='qa-first-renamed' if n==0 else name
        status,receipt=call(final,'sync_status',operationIds=[op['operationId']],token=token,expectedActorId720=str(part['id']))
        check('720 '+final+' exact original receipt',status==200 and any(r.get('status')=='Applied' and r.get('payloadHash')==op['payloadHash'] for r in receipt.get('operations',[])),{'status':status})
    status,body=login('qa-first',token=token)
    check('720 obsolete username no longer logs in',status==403 and body.get('code')=='LOGIN_FAILED')
    status,body=login('qa-first-renamed',managerCredential375=grant)
    check('720 existing installation uses the grant after rename',status==200 and body.get('syncAuthorized'),{'status':status,'code':body.get('code')})
    status,body=call('qa-first-renamed','change_password',newPassword='AnotherSynthetic720Password',managerCredential375=grant)
    check('720 own password changed with authorized installation',status==200 and body.get('ok'),{'status':status,'code':body.get('code')})
    status,body=login('qa-first-renamed',token=token)
    check('720 old password no longer logs in',status==403 and body.get('code')=='LOGIN_FAILED')
    status,body=api(endpoint,{'action':'account_login','username':'qa-first-renamed','password':'AnotherSynthetic720Password','schoolId':school,'installationId':device,'token':token,'authorizationOnly':True,'managerCredential375Version':1})
    check('720 new password actually logs in',status==200 and body.get('syncAuthorized'),{'status':status,'code':body.get('code')})
    protected=scenario['transactions'][0]['id']
    changes=[{'path':['users',{'id':protected},'active'],'beforeExists':True,'before':True,'afterExists':True,'after':False}]
    payload={'changes':changes}
    wire=json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':'))
    guard_op={'operationId':'OP-ADMIN-PROTECT-720','entityType':'users','entityId':str(protected),'action':'Update',
              'baseRevision':int(body.get('revision',revision)),'createdAt':'2026-12-04T00:00:00Z','payload':payload,'payloadJson':wire,'payloadHash':hashlib.sha256(wire.encode()).hexdigest()}
    status,result=call('qa-second','sync_push',operations=[guard_op],token=token)
    check('720 backend preserves the other protected manager',status==200 and not result.get('acknowledgedOperationIds') and any(row.get('errorCode')=='PROTECTED_ADMIN_ACCOUNT' for row in result.get('rejectedOperations',[])),{'status':status,'errors':result.get('rejectedOperations')})
