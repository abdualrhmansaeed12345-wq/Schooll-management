from pathlib import Path
p=Path('Tests/RegistrationSync510/http510.py')
s=p.read_text()
old="            status, result = imported(snapshot,school_id)"
new="""            if case.get('tailorLogin569'):
                tailor = next(u for u in snapshot['users'] if str(u['id'])==str(case['tailorUserId']))
                tailor.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)"""
assert s.count(old)==1
s=s.replace(old,new)
old="                operation_proofs.append("
idx=s.index(old)
s=s[:idx]+"""                if case.get('tailorLogin569'):
                    ta={'schoolId':school_id,'username':'tailorqa569','password':password,'installationId':'SYNTHETIC-TAILOR569-'+school_id,'deviceId':'SYNTHETIC-TAILOR569-'+school_id,'managerCredential375Version':1,'passwordOnlyLogin461Version':1,'credentialFirstLogin508Version':1}
                    code, logged=api(enabled,{**ta,'action':'account_login'})
                    check(name+' actual tailor login',code==200 and logged.get('ok') is True and logged.get('scoped') is True and logged.get('user',{}).get('role')=='tailor',logged)
                    view=logged.get('database',{})
                    work=view.get('tailorWork568',{})
                    check(name+' assigned uniform visible',work.get('supplierId')=='TAILOR-S569' and len(work.get('policies',[]))==1 and len(work['policies'][0].get('components',[]))==2,work)
                    check(name+' no financial records or unrelated pupil data',not view.get('invoices') and not view.get('students') and len(view.get('users',[]))==1 and not view['users'][0].get('passwordHash'))
                    code, portal=api(enabled,{**ta,'action':'portal_sync','operations':[]})
                    check(name+' tailor read-only portal refresh',code==200 and portal.get('ok') is True and portal.get('database',{}).get('tailorWork568',{}).get('supplierId')=='TAILOR-S569',portal)
                    code, denied=api(enabled,{**ta,'action':'sync_push','operations':operations})
                    check(name+' tailor cannot write manager operations',code==403 and not denied.get('acknowledgedOperationIds'),denied)
"""+s[idx:]
p.write_text(s)
