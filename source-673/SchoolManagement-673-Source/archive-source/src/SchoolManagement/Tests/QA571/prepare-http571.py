from pathlib import Path
p=Path('Tests/RegistrationSync510/http510.py')
s=p.read_text()
old="            status, result = imported(snapshot,school_id)"
new="""            if case.get('tailorLogin571'):
                tailor = next(u for u in snapshot['users'] if str(u['id'])==str(case['tailorUserId']))
                tailor.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)"""
assert s.count(old)==1
s=s.replace(old,new)
old="                operation_proofs.append("
i=s.index(old)
s=s[:i]+"""                if case.get('tailorLogin571'):
                    ta={'schoolId':school_id,'username':'tailorqa571','password':password,'installationId':'SYNTHETIC-TAILOR571-'+school_id,'deviceId':'SYNTHETIC-TAILOR571-'+school_id,'managerCredential375Version':1,'passwordOnlyLogin461Version':1,'credentialFirstLogin508Version':1}
                    code, logged=api(enabled,{**ta,'action':'account_login'})
                    check(name+' actual scoped tailor login',code==200 and logged.get('ok') is True and logged.get('scoped') is True and logged.get('user',{}).get('role')=='tailor',logged)
                    view=logged.get('database',{})
                    work=view.get('tailorWork568',{})
                    billed=work.get('billedOrders571',[])
                    check(name+' exact own supplier cost and partial payment',len(billed)==1 and billed[0]['agreedCost']==20000 and billed[0]['recognized']==20000 and billed[0]['paid']==8000 and billed[0]['remaining']==12000,billed)
                    check(name+' no selling price or unrelated accounting in tailor projection',not view.get('invoices') and not view.get('students') and not view.get('bookPurchases') and 'unitPrice' not in billed[0] and 'salePrice' not in billed[0] and 'expectedMargin' not in billed[0],view)
                    code, portal=api(enabled,{**ta,'action':'portal_sync','operations':[]})
                    check(name+' actual tailor portal refresh',code==200 and portal.get('ok') is True and portal.get('database',{}).get('tailorWork568',{}).get('billedOrders571')==billed,portal)
"""+s[i:]
p.write_text(s)
