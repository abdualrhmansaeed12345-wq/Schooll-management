from pathlib import Path
p=Path('Tests/RegistrationSync510/http510.py')
s=p.read_text()
old="            status, result = imported(snapshot,school_id)"
new="""            if case.get('tailorProgress591'):
                for account in snapshot['users']:
                    if str(account['id']) in (str(case['tailorUserId']),'P591','ST591'):
                        account.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)"""
assert s.count(old)==1
s=s.replace(old,new)
old="                operation_proofs.append("
i=s.index(old)
s=s[:i]+"""                if case.get('tailorProgress591'):
                    import datetime
                    ta={'schoolId':school_id,'username':'tailorqa591','password':password,'installationId':'SYNTHETIC-TAILOR591-'+school_id,'deviceId':'SYNTHETIC-TAILOR591-'+school_id,'managerCredential375Version':1,'passwordOnlyLogin461Version':1,'credentialFirstLogin508Version':1}
                    code, logged=api(enabled,{**ta,'action':'account_login'})
                    check(name+' actual scoped tailor login',code==200 and logged.get('ok') is True and logged.get('user',{}).get('role')=='tailor',logged)
                    code, view=api(enabled,{**ta,'action':'portal_sync','operations':[]})
                    work=view.get('database',{}).get('tailorWork568',{})
                    check(name+' actual projected invoice and capability',code==200 and work.get('progressEnabled591') is True and len(work.get('billedOrders571',[]))==1,work)
                    bill=work['billedOrders571'][0]
                    check(name+' initial state',bill.get('progress591')=='pending' and bill.get('invoiceId')==case['invoiceId'],bill)
                    def op(stage,suffix,invoice_id=None):
                        return {'id':'P-SYNTHETIC591-'+suffix,'type':'tailor_progress591','userId':case['tailorUserId'],'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'payload':{'invoiceId':invoice_id or case['invoiceId'],'feePlanId':case['feePlanId'],'stage':stage}}
                    def send(op,rev):
                        return api(enabled,{**ta,'action':'portal_sync','revision':rev,'operations':[op]})
                    rev=view['revision']
                    code,rejected=send(op('ready','EARLY'),rev)
                    check(name+' ready before measurement refused',code==200 and rejected.get('rejected') and not rejected.get('acknowledged'),rejected)
                    code,rejected=send(op('measured','FOREIGN','UNKNOWN-INVOICE'),rev)
                    check(name+' foreign invoice refused',code==200 and rejected.get('rejected') and not rejected.get('acknowledged'),rejected)
                    measurement=op('measured','MEASURED')
                    code,measured=send(measurement,rev)
                    check(name+' actual measured ACK',code==200 and measurement['id'] in measured.get('acknowledged',[]) and not measured.get('rejected'),measured)
                    check(name+' measured view',measured['database']['tailorWork568']['billedOrders571'][0]['progress591']=='measured',measured)
                    code,retry=send(measurement,measured['revision'])
                    check(name+' exact portal receipt retry',code==200 and measurement['id'] in retry.get('acknowledged',[]) and retry['revision']==measured['revision'],retry)
                    ready=op('ready','READY')
                    code,finished=send(ready,retry['revision'])
                    check(name+' actual ready ACK',code==200 and ready['id'] in finished.get('acknowledged',[]) and not finished.get('rejected'),finished)
                    check(name+' ready view',finished['database']['tailorWork568']['billedOrders571'][0]['progress591']=='ready',finished)
                    code,final=api(enabled,{**auth,'installationId':second_device,'deviceId':second_device,'action':'pull'})
                    data=final.get('database',{})
                    events=data.get('v12',{}).get('tailorProgress591',[])
                    notices=[n for n in data.get('v12',{}).get('notifications',[]) if n.get('type')=='uniform_progress591']
                    check(name+' durable immutable two events',len(events)==2 and {e['stage'] for e in events}=={'measured','ready'},events)
                    check(name+' durable exact two notifications',len(notices)==2 and all({'P591','ST591',str(case['input']['actor']['id'])}.issubset(set(n.get('recipients',[]))) for n in notices),notices)
                    for table in ['invoices','bookPurchases']:
                        check(name+' no change to '+table,data.get(table,[])==pull['database'].get(table,[]))
                    for username in ['parentqa591','studentqa591']:
                        family={**ta,'username':username,'installationId':'SYNTHETIC-591-'+username+'-'+school_id,'deviceId':'SYNTHETIC-591-'+username+'-'+school_id}
                        code,login=api(enabled,{**family,'action':'account_login'})
                        check(name+' family login '+username,code==200 and login.get('ok') is True,login)
                        code,notices_view=api(enabled,{**family,'action':'portal_sync','operations':[]})
                        found=[n for n in notices_view.get('database',{}).get('v12',{}).get('notifications',[]) if n.get('type')=='uniform_progress591']
                        check(name+' actual family notice delivery '+username,code==200 and len(found)==2,found)
"""+s[i:]
p.write_text(s)
