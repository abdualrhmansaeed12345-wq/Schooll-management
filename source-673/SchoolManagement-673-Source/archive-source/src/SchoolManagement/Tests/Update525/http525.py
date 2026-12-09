"""Extend the real isolated transport HTTP harness; production routes are never used."""
from pathlib import Path

base = Path(__file__).resolve().parents[1] / 'Transport509' / 'http519.py'
source = base.read_text(encoding='utf-8')
anchor = "        driver_fixture=fixtures['driverFixture']\n"
assert source.count(anchor) == 1
addition = '''        personal=json.loads(json.dumps(fixtures['driverFixture']))
        personal_user=next(u for u in personal['users'] if u['id']=='DRIVER1')
        personal_user['v12Permissions']={'transport':{'view':True,'viewFinance':True},'notifications':{'view':True}}
        next(s for s in personal['staff'] if s['id']=='D1')['salary']=100000
        personal['staffYears']=[{'id':'SY-DRV525','staffId':'D1','yearId':'Y1','active':True}]
        personal['salaryDeductions']=[{'id':'DED-DRV525','staffId':'D1','yearId':'Y1','month':today[:7],'date':today,'amount':2000,'type':'deduction','status':'approved'}]
        personal['financialVouchers']=[{'id':'PAY-DRV525','number':'DRV525-PAY','staffId':'D1','partyType':'staff','partyId':'D1','type':'payment','expenseKind':'staffSalary','yearId':'Y1','date':today,'salaryMonth':today[:7],'amount':30000,'baseAmount':30000,'currency':'YER','status':'posted','description':'Synthetic own salary525','accountId':'PRIVATE-FUND525','bankSecret':'PRIVATE-BANK525'}, {'id':'PAY-OTHER525','staffId':'D2','partyType':'staff','partyId':'D2','type':'payment','expenseKind':'staffSalary','yearId':'Y1','date':today,'amount':7654321,'baseAmount':7654321,'currency':'YER','status':'posted','description':'PRIVATE-OTHER-SALARY525'}]
        personal_school='SCH-DRV525MONEY';seed(personal,personal_school)
        personal_auth=auth(personal_school,'DRIVER1','SYNTHETIC-DRIVER525-ONE')
        status,personal_login=api(enabled,{**personal_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        personal_data=personal_login.get('database') or {};money=personal_data.get('driverFinance525') or {}
        check('525 driver receives explicitly permitted own financial view through real login',status==200 and personal_login.get('scoped') is True and money.get('userId')=='DRIVER1' and money.get('staffId')=='D1',personal_login)
        monthly=next((m for m in money.get('months',[]) if m.get('month')==today[:7]),{})
        check('525 actual server payroll summary matches the original payment and own deduction',monthly.get('paid')==30000 and monthly.get('deductions')==2000 and monthly.get('balance')==68000,monthly)
        encoded525=json.dumps(personal_data,ensure_ascii=False)
        check('525 server strips financial source rows funds and other staff money',all(k not in personal_data for k in ['financialVouchers','invoices','grades','salaryDeductions']) and all(v not in encoded525 for v in ['PRIVATE-FUND525','PRIVATE-BANK525','PRIVATE-OTHER-SALARY525','7654321']) and len(money.get('payments',[]))==1)
        _,personal_repeat=api(enabled,{**personal_auth,'action':'portal_sync','operations':[]})
        check('525 repeated portal sync does not duplicate the personal salary payment',personal_repeat.get('database',{}).get('driverFinance525')==money,personal_repeat)
        second_auth=auth(personal_school,'DRIVER1','SYNTHETIC-DRIVER525-TWO')
        status,personal_blocked=api(enabled,{**second_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        check('525 a second driver device still requires the existing approval',status==403 and personal_blocked.get('code')=='ACCOUNT_DEVICE_ALREADY_BOUND',personal_blocked)
        status,device_request=api(enabled,{**personal_auth,'action':'device_access_request','reason':'Synthetic approved second driver device525'})
        check('525 the original driver device can request an additional device',status==200 and bool(device_request.get('requestId')),device_request)
        status,device_approval=api(enabled,{**auth(personal_school),'action':'device_access_decide','requestId':device_request['requestId'],'decision':'approved'})
        check('525 an actual administrator approves the additional device',status==200 and device_approval.get('ok') is True,device_approval)
        _,personal_second=api(enabled,{**second_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        check('525 second independently approved device obtains the same personal financial records',personal_second.get('database',{}).get('driverFinance525')==money,personal_second)
        for forbidden in ('sync_pull','sync_push'):
            status,blocked=api(enabled,{**personal_auth,'action':forbidden,'after':0,'operations':[original([],525)]})
            check('525 personal money permission does not grant administrative '+forbidden,status==403,blocked)

        family=json.loads(json.dumps(fixtures['driverFixture']))
        family['guardians']=[{'id':'G525','name':'Synthetic original guardian525','active':True}]
        family['students'][0]['guardianId']='G525'
        family['users'].append({'id':'P525','username':'parent525','role':'parent','guardianId':'G525','active':True})
        family_school='SCH-GUARD525';seed(family,family_school)
        family_auth=auth(family_school,'P525','SYNTHETIC-GUARD525')
        status,parent_login=api(enabled,{**family_auth,'action':'account_login','passwordOnlyLogin461Version':1})
        check('525 guardian request test uses a real authenticated parent session',status==200 and parent_login.get('scoped') is True,parent_login)
        operation={'id':'GUARDIAN-PROOF525','type':'request','userId':'P525','createdAt':today+'T08:00:00Z','payload':{'id':'GUARDIAN-REQUEST525','kind':'data','yearId':'Y1','targetType':'guardian','targetId':'G525','fieldCode':'name','requestedValue':'Forged student proof on guardian','attachments':[{'kind':'birthCertificate','name':'student-only.pdf','proofId':'PROOF-'+'a'*64}]}}
        status,rejected525=api(enabled,{**family_auth,'action':'portal_sync','operations':[operation]})
        check('525 forged student attachment on guardian is rejected before commit',status==200 and operation['id'] not in rejected525.get('acknowledged',[]) and any(r.get('id')==operation['id'] for r in rejected525.get('rejected',[])),rejected525)
        _,parent_after=api(enabled,{**family_auth,'action':'portal_sync','operations':[]})
        check('525 rejected attachment preserves the guardian and adds no request',parent_after.get('database',{}).get('guardians',[{}])[0].get('name')=='Synthetic original guardian525' and not parent_after.get('database',{}).get('v12',{}).get('dataChangeRequests'),parent_after)

'''
namespace = {'__file__': str(base), '__name__': '__main__'}
exec(compile(source.replace(anchor, addition + anchor), str(base), 'exec'), namespace)
