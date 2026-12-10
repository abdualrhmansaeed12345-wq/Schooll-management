"""Use the original isolated HTTP harness, respecting the actual 50-ID status API limit."""
from pathlib import Path
source=Path(__file__).resolve().parents[1]/'Release535/http535.py'
text=source.read_text()
# Change only the synthetic runner. Production status API remains bounded.
old="            _,durable=api(base,{**auth,'action':'sync_status','operationIds':ids})\n            receipts={r['operationId']:r for r in durable.get('operations',[])}"
new="""            receipts={}
            for start in range(0,len(ids),50):
                status,durable=api(base,{**auth,'action':'sync_status','operationIds':ids[start:start+50]})
                check(auth['schoolId']+' durable status page accepted',status==200 and durable.get('ok') is True,durable)
                receipts.update({r['operationId']:r for r in durable.get('operations',[])})"""
assert text.count(old)==1
text=text.replace(old,new)
old="tables=['countries','governorates','directorates','uzlas','localities534','financialAccounts','financialVouchers','payments','expenses','recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534']"
new="tables=['years','classes','students','guardians','studentGuardians292','enrollments','grades','academicHistory','historicalResultImports','invoices','countries','governorates','directorates','uzlas','localities534','financialAccounts','financialVouchers','payments','expenses','recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534']"
assert text.count(old)==1
text=text.replace(old,new)
# After the wrapper's replacements, fix the final durable receipt queries too.
marker="exec(compile(text,str(source),'exec'),{'__name__':'__main__','__file__':str(source)})"
assert text.count(marker)==1
text=text.replace(marker,'''helper566="""        def status566(base, auth, ids):
            results=[]
            for start in range(0,len(ids),50):
                code,page=api(base,{**auth,'action':'sync_status','operationIds':ids[start:start+50]})
                check(auth['schoolId']+' durable status page accepted',code==200 and page.get('ok') is True,page)
                results.extend(page.get('operations',[]))
            return 200,{'ok':True,'operations':results}

"""
text=text.replace(marker if False else "        def prepare_case(index, case, prefix='CURRENT'):",helper566+"        def prepare_case(index, case, prefix='CURRENT'):")
text=text.replace("api(enabled,{**auth,'action':'sync_status','operationIds':ids})","status566(enabled,auth,ids)")
exec(compile(text,str(source),'exec'),{'__name__':'__main__','__file__':str(source)})''')
exec(compile(text,str(source),'exec'),{'__name__':'__main__','__file__':str(source)})
