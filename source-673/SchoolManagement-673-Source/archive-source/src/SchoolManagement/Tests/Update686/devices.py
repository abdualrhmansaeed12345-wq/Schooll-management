"""HTTP acceptance with synthetic school accounts in the isolated PostgreSQL job."""
import hashlib
import json
import subprocess
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

school = "SCH-PHONES686"
password = "Synthetic-password686"
token = "Synthetic-school686"
salt = "synthetic-device-test"
def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def sql(statement):
    return subprocess.check_output(["psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", statement], text=True).strip()

def call(account, device, action="account_login", **fields):
    packet = dict(schoolId=school, username=account, password=password, action=action, installationId=device,
                  deviceId=device, managerCredential375Version=1, passwordOnlyLogin461Version=1, credentialFirstLogin508Version=1, **fields)
    req = urllib.request.Request("http://127.0.0.1:5085/api/sync", data=json.dumps(packet).encode(), headers={"Content-Type":"application/json"})
    try:
        response = urllib.request.urlopen(req, timeout=30)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return json.load(response)

def success(result):
    assert result.get("ok") is True, (result.get("code"), result.get("message"))
    return result

sql(f"insert into schools(id,name,token_hash,document_storage_version) values('{school}','Device QA','{digest(token)}',1); insert into school_documents values('{school}','{{\"settings\":{{}},\"v12\":{{}}}}',0,now())")
for role in ("admin","parent","teacher","student"):
    account=json.dumps(dict(id=role,username=role,role=role,active=True,guardianId="G" if role=="parent" else "",staffId="T" if role=="teacher" else ""))
    sql(f"insert into school_accounts(school_id,user_id,username,username_normalized,password_salt,password_hash,payload,active) values('{school}','{role}','{role}','{role}','{salt}','{digest(salt+'|'+password)}','{account}',true)")

for account in ("parent","teacher","student"):
    first, second, third = [account+"-installation-686-"+str(i) for i in range(3)]
    first_login = {}
    if account == "teacher":
        assert call(account, first).get("code") == "TEACHER_DEVICE_KEY_NOT_ISSUED"
        teacher_key = "Synthetic-first-teacher715"
        sql(f"update school_accounts set payload=payload||jsonb_build_object('deviceKeyHash680','{digest(teacher_key)}'::text) where school_id='{school}' and user_id='teacher'")
        assert call(account, first).get("code") == "PERSONAL_DEVICE_KEY_REQUIRED"
        assert call(account, first, deviceKey680="incorrect").get("code") == "PERSONAL_DEVICE_KEY_REQUIRED"
        first_login = {"deviceKey680": teacher_key}
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda device: call(account,device,**first_login), [first,second]))
    assert sum(result.get("ok") is True for result in results)==1, [(r.get("code"),r.get("message")) for r in results]
    if results[1].get("ok"):
        first,second=second,first
    if account == "teacher":
        # An already enrolled teacher upgraded from a release without a personal key keeps the approved phone.
        sql(f"update school_accounts set payload=payload-'deviceKeyHash680' where school_id='{school}' and user_id='teacher'")
    assert success(call(account,first))["scoped"]
    assert call(account,second)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    # Old credential-only sessions require an explicit device decision on upgrade.
    legacy=json.dumps([dict(deviceHash=digest(second),active=True,credentialAuthorized508=True,boundAt="2026-01-01T00:00:00Z")])
    sql(f"update native_devices set binding_payload=jsonb_set(binding_payload,'{{additionalDevices}}','{legacy}'::jsonb) where school_id='{school}' and user_id='{account}'")
    assert call(account,second)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    preview=success(call(account,second,"device_access_list509"))
    assert preview["currentDeviceApproved509"] is False and preview["canRevoke509"] is False
    assert not next(row for row in preview["devices509"] if row["current"])["active"]
    assert call(account,second,"portal_sync",operations=[],capabilityOnly326=True)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    assert call(account,second,"online_proof_read",proofId="PROOF-"+64*"1")["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    def request():
        return success(call(account,second,"device_access_recovery509",reason="Replace phone for attendance"))["request"]["id"]
    def decide(id,decision):
        return success(call("admin","school-admin-phone686","device_access_decide",token=token,requestId=id,decision=decision))
    ident=request()
    assert request()==ident
    assert call(account,second)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    decide(ident,"rejected")
    assert call(account,second)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    ident=request()
    decide(ident,"approved")
    success(call(account,first))
    success(call(account,second))
    success(call(account,second,"portal_sync",operations=[],capabilityOnly326=True))
    assert call(account,third)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
    print(account, "first phone retained, second requires a device-specific approval, third refused")

# The 685 login dialog reads the account's own device list before it offers
# the approval form. It does this before the manager's school-key prompt.
delegate = json.dumps(dict(id="delegate",username="delegate",role="admin",active=True,
                           deviceKeyHash680=digest("AdministrativeCode686")))
sql(f"insert into school_accounts(school_id,user_id,username,username_normalized,password_salt,password_hash,payload,active) values('{school}','delegate','delegate','delegate','{salt}','{digest(salt+'|'+password)}','{delegate}',true)")
first="delegated-manager-primary686"
second="delegated-manager-second686"
success(call("delegate",first,deviceKey680="AdministrativeCode686",token=token,authorizationOnly=True,verifySchoolKey425=True))
assert call("delegate",second)["code"]=="ACCOUNT_DEVICE_ALREADY_BOUND"
preview=success(call("delegate",second,"device_access_list509"))
assert preview["currentDeviceApproved509"] is False and preview["canRevoke509"] is False
assert not call("delegate",second,"device_access_list509",targetUserId="teacher").get("ok")
ident=success(call("delegate",second,"device_access_recovery509",reason="New work phone"))["request"]["id"]
assert not call("delegate",second,"device_access_decide",requestId=ident,decision="approved",token=token).get("ok")
success(call("admin","school-admin-phone686","device_access_decide",requestId=ident,decision="approved",token=token))
success(call("delegate",second,token=token,authorizationOnly=True,verifySchoolKey425=True))
print("Administrative approval dialog verified, self-approval denied")
