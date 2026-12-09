"""Actual HTTP/SQL/ACK tests, including production-sized multipart transactions."""
from pathlib import Path
source=Path(__file__).resolve().parents[2]/'Tests/RegistrationSync510/http510.py'
text=source.read_text()
old="                allowed = {'BUSINESS_RULE_REJECTED','JOURNAL_UNBALANCED','FINANCIAL_YEAR_CLOSED','DEFINITION_IN_USE','VALIDATION_FAILED'}"
assert text.count(old)==1
text=text.replace(old,"                allowed = set(case['expectedErrorCodes534']) if case.get('expectedErrorCodes534') else {'BUSINESS_RULE_REJECTED','JOURNAL_UNBALANCED','FINANCIAL_YEAR_CLOSED','DEFINITION_IN_USE','VALIDATION_FAILED'}")
helper='''        def push_chunks534(base, packet):
            operations=packet.get('operations',[])
            if len(operations)<=20:
                return api(base,packet)
            auth={k:v for k,v in packet.items() if k not in ('action','operations')}
            ids=[op['operationId'] for op in operations]
            initial_applied=sql("SELECT count(*) FROM native_operations WHERE school_id='"+auth['schoolId']+"' AND status='Applied';")
            _,initial=api(base,{**auth,'action':'pull'})
            def image534(d):
                tables=['countries','governorates','directorates','uzlas','localities534','financialAccounts','financialVouchers','payments','expenses','recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534']
                return {**{k:d.get(k,[]) for k in tables},'v12':{k:d.get('v12',{}).get(k,[]) for k in ['operationLedger','journalEntries','journalLines']}}
            observed={}; rejected=[];code=200;last={}
            for start in range(0,len(operations),20):
                code,last=api(base,{**packet,'operations':operations[start:start+20]})
                for row in last.get('operations',[]):observed[row['operationId']]=row
                rejected.extend(last.get('rejectedOperations',[]))
                if code!=200 or rejected:break
                if start+20<len(operations):
                    _,partial=api(base,{**auth,'action':'pull'})
                    check(auth['schoolId']+' prepared multipart chunk publishes no business records',image534(partial.get('database',{}))==image534(initial.get('database',{})))
                    check(auth['schoolId']+' prepared multipart chunk creates no Applied receipt',sql("SELECT count(*) FROM native_operations WHERE school_id='"+auth['schoolId']+"' AND status='Applied';")==initial_applied)
            if code!=200:return code,last
            _,durable=api(base,{**auth,'action':'sync_status','operationIds':ids})
            receipts={r['operationId']:r for r in durable.get('operations',[])}
            # Acceptance is derived only from the actual durable Applied receipt.
            # A Prepared reply, upload or successful HTTP response is insufficient.
            applied=[oid for oid in ids if receipts.get(oid,{}).get('phase')=='Applied' and receipts[oid].get('status')=='Applied']
            states=[{**receipts[oid],**observed.get(oid,{}),'phase':receipts[oid].get('phase'),'status':receipts[oid].get('status'),'alreadyApplied':observed.get(oid,{}).get('alreadyApplied',False)} for oid in ids if oid in receipts]
            return code,{**last,'acknowledgedOperationIds':applied,'operations':states,'rejectedOperations':rejected}

'''
marker='        def prepare_case(index, case, prefix=\'CURRENT\'):'
assert marker in text
text=text.replace(marker,helper+marker)
text=text.replace("code,reply=api(enabled,{**request,'operations':selected})","code,reply=push_chunks534(enabled,{**request,'operations':selected})")
text=text.replace('status, result = api(enabled,request)','status, result = push_chunks534(enabled,request)')
text=text.replace('_, replay = api(enabled,request)','_, replay = push_chunks534(enabled,request)')
# Prepared revisions are protocol receipts, not business approval. The original
# image comparison below still checks every rejected business table exactly.
old_revision="check(name+' rejection keeps revision unchanged',sql(\"SELECT current_revision FROM schools WHERE id='\"+school_id+\"';\")=='0')"
new_receipt="check(name+' rejection creates no Applied receipts',sql(\"SELECT count(*) FROM native_operations WHERE school_id='\"+school_id+\"' AND status='Applied';\")=='0')"
assert old_revision in text
text=text.replace(old_revision,new_receipt)
old_failed="check(name+' exact Failed receipt',len(rows)==len(ids) and all(rows[i].get('status')=='Failed' and rows[i].get('revision')==0 and rows[i].get('payloadHash')==op['payloadHash'] for i,op in enumerate(operations)),receipt)"
new_failed="check(name+' exact original Prepared or Failed receipts without business approval',len(rows)==len(ids) and all(any(r.get('operationId')==op['operationId'] and r.get('payloadHash')==op['payloadHash'] and (r.get('phase') in ('Prepared','Failed') if len(operations)>20 else r.get('status')=='Failed' and r.get('revision')==0) for r in rows) for op in operations) and any(r.get('phase')=='Failed' or r.get('status')=='Failed' for r in rows),receipt)"
assert old_failed in text
text=text.replace(old_failed,new_failed)
old_pull="check(name+' rejected original remains readable with zero revision',unchanged.get('ok') is True and unchanged.get('revision')==0,unchanged)"
new_pull="check(name+' rejected original remains readable without business approval',unchanged.get('ok') is True and (len(operations)>20 or unchanged.get('revision')==0),unchanged)"
assert old_pull in text
text=text.replace(old_pull,new_pull)

# Permission-denied cases must authenticate their actual actor. The original
# admin integration harness deliberately always used the first manager.
text=text.replace("            user = snapshot['users'][0]", "            user = next(u for u in snapshot['users'] if str(u['id'])==str(case['input']['actor']['id'])) if case.get('permissionDenied535') else snapshot['users'][0]\n            if case.get('permissionDenied535'):\n                snapshot['users'][0].update(username='registrationadmin510',passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')")
text=text.replace("user.update(username='registrationadmin510',", "user.update(username='registrationactor535' if case.get('permissionDenied535') else 'registrationadmin510',")
text=text.replace("'username':'registrationadmin510','password':password", "'username':user['username'],'password':password")
permission535='''            if case.get('permissionDenied535'):
                login_code,logged=api(enabled,{**auth,'action':'account_login','authorizationOnly':True,'credentialFirstLogin508Version':1})
                check(name+' actual restricted account credentials verified',login_code==200 and logged.get('ok') is True and str(logged.get('user',{}).get('id'))==str(case['input']['actor']['id']),logged)
                status,result=api(enabled,request)
                check(name+' restricted actor receives no ACK and FULL_ADMIN_REQUIRED',status==403 and result.get('code')=='FULL_ADMIN_REQUIRED' and not result.get('acknowledgedOperationIds'),result)
                check(name+' permission denial changes no revision or Applied receipt',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0' and sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"' AND status='Applied';")=='0')
                _,unchanged=api(enabled,{**auth,'username':'registrationadmin510','installationId':'SYNTHETIC-ADMIN535-'+school_id,'deviceId':'SYNTHETIC-ADMIN535-'+school_id,'action':'pull'})
                check(name+' independent administrator read succeeds',unchanged.get('ok') is True,unchanged)
                for table in case.get('verifyTables',[]):
                    expected=case['input']['before'];actual=unchanged.get('database',{})
                    for key in table:
                        expected=expected.get(key,[]) if isinstance(expected,dict) else None
                        actual=actual.get(key,[]) if isinstance(actual,dict) else None
                    check(name+' permission denial preserves exact '+'.'.join(table),expected==actual)
                return
'''
needle="            check(name+' submitted original bytes and IDs unchanged',state['wire']==json.dumps(request,ensure_ascii=False,sort_keys=True))\n"
assert text.count(needle)==1
text=text.replace(needle,needle+permission535)
debug535="            if case['name'].startswith('update535.cancel-live-payment'):\n                _,image535=api(enabled,{**auth,'action':'pull'})\n                (out/(school_id+'-before.json')).write_text(json.dumps(image535.get('database',{})),encoding='utf-8')\n"
needle535="            request = {**auth,'action':'sync_push','operations':operations}\n"
assert text.count(needle535)==1
text=text.replace(needle535,needle535+debug535)
exec(compile(text,str(source),'exec'),{'__name__':'__main__','__file__':str(source)})
