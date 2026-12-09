from pathlib import Path
p=Path('Tests/RegistrationSync510/http510.py')
s=p.read_text()
old="            if case.get('checkpoints'):"
new="""            if case.get('oldOperations570'):
                old_ops=case['oldOperations570']
                old_ids=[o['operationId'] for o in old_ops]
                code, old_reply=api(enabled,{**request,'operations':old_ops})
                check(name+' restored original reproduces SYNC_CURSOR_AHEAD',code==200 and not old_reply.get('acknowledgedOperationIds') and any(x.get('errorCode')=='SYNC_CURSOR_AHEAD' for x in old_reply.get('rejectedOperations',[])),old_reply)
                _, rejected=api(enabled,{**auth,'action':'sync_status','operationIds':old_ids})
                check(name+' original rejected operation retains hash and no revision',len(rejected.get('operations',[]))==len(old_ids) and all(r.get('status')=='Failed' and r.get('revision')==0 and r.get('payloadHash')==old_ops[i]['payloadHash'] for i,r in enumerate(rejected['operations'])),rejected)
                check(name+' refusal does not advance school revision',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
            if case.get('checkpoints'):"""
assert s.count(old)==1
s=s.replace(old,new)
old="==str(len(ids)))"
assert s.count(old)==1
s=s.replace(old,"==str(len(ids)+len(case.get('oldOperations570',[]))))")
p.write_text(s)
