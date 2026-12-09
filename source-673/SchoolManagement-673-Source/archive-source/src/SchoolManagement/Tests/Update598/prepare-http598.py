from pathlib import Path
p=Path('Tests/RegistrationSync510/http510.py')
s=p.read_text()
old="            status, result = imported(snapshot,school_id)"
new="""            if case.get('profilePhoto598'):
                for account in snapshot['users']:
                    if str(account['id']) in ('P598','ST598'):
                        account.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')
            status, result = imported(snapshot,school_id)"""
assert s.count(old)==1
s=s.replace(old,new)
old="                operation_proofs.append("
i=s.index(old)
s=s[:i]+"""                if case.get('profilePhoto598'):
                    for username in ['parentqa598','studentqa598']:
                        device='SYNTHETIC-PHOTO598-'+username+'-'+school_id
                        family={'schoolId':school_id,'username':username,'password':password,'installationId':device,'deviceId':device,'managerCredential375Version':1,'passwordOnlyLogin461Version':1,'credentialFirstLogin508Version':1}
                        for action in ['account_login','portal_sync']:
                            code, reply=api(enabled,{**family,'action':action,'operations':[]})
                            data=reply.get('database',{})
                            students=data.get('students',[])
                            check(name+' '+username+' '+action+' approved photo and exact scope',code==200 and reply.get('ok') is True and len(students)==1 and students[0].get('id')=='S1' and students[0].get('photo')==case['expectedPhoto598'],{'code':code,'studentIds':[r.get('id') for r in students],'message':reply.get('message')})
                            if case.get('sharedFile701'):
                                files=data.get('studentAttachments292',[])
                                check(name+' '+username+' '+action+' scoped birth certificate',[(r.get('id'),r.get('data')) for r in files]==[(case['sharedFile701'],case['expectedPhoto598'])])
                            else:
                                check(name+' '+username+' no raw document collection','profilePhotoRows598' not in data and 'studentAttachments292' not in data)
                        if case.get('sharedFile701'):
                            for ident in [case['sharedFile701']]+case['hidden701']:
                                code,reply=api(enabled,{**family,'action':'portal_sync','operations':[],'familyFile701':ident})
                                check(name+' '+username+' individual document '+ident, (code==200 and reply.get('file701',{}).get('data')==case['expectedPhoto598']) if ident==case['sharedFile701'] else (code in [403,404] and 'file701' not in reply))
"""+s[i:]
p.write_text(s)
