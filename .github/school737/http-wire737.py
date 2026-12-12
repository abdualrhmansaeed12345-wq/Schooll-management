#!/usr/bin/env python3
"""Exercise real business receipts and the distinct restricted endpoint boundary."""
from __future__ import annotations
import hashlib
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'school725'))
from verify_inputs import ROOT, read_inputs

ADMISSION_CASE737 = 'accounting737.transport-application-stored-role-endpoint-denied'
ADMISSION_CHECKS737 = (
    ' restricted endpoint rejection has no ACK',
    ' exact restricted retry remains denied',
    ' authorization rejection keeps revision unchanged',
    ' authorization rejection persists no receipt',
    ' authorization rejection creates no operation or change',
    ' authorization rejected original remains readable with zero revision',
)

ADMISSION_BRANCH737 = '''            elif case.get('expectedAdmission737'):
                check(name+' restricted endpoint rejection has no ACK', status==403 and result.get('ok') is False and result.get('code')=='FULL_ADMIN_REQUIRED' and not result.get('acknowledgedOperationIds') and not result.get('acknowledged') and not result.get('operations') and not result.get('rejectedOperations'),result)
                retry_status737,retry737=api(enabled,request)
                check(name+' exact restricted retry remains denied',retry_status737==403 and retry737.get('ok') is False and retry737.get('code')=='FULL_ADMIN_REQUIRED' and not retry737.get('acknowledgedOperationIds') and not retry737.get('acknowledged') and not retry737.get('operations'),retry737)
                check(name+' authorization rejection keeps revision unchanged',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                receipt_status737,receipt737=api(enabled,{**auth,'action':'sync_status','operationIds':ids})
                check(name+' authorization rejection persists no receipt',receipt_status737==200 and receipt737.get('ok') is True and receipt737.get('serverRevision')==0 and receipt737.get('operations')==[{'operationId':operation_id,'status':'NotFound'} for operation_id in ids],receipt737)
                check(name+' authorization rejection creates no operation or change',sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"';")=='0' and sql("SELECT count(*) FROM native_changes WHERE school_id='"+school_id+"';")=='0')
                second='SYNTHETIC-AUTH-REJECTED-'+school_id
                pull_status737,unchanged737=api(enabled,{**auth,'installationId':second,'deviceId':second,'action':'pull'})
                check(name+' authorization rejected original remains readable with zero revision',pull_status737==200 and unchanged737.get('ok') is True and unchanged737.get('revision')==0,unchanged737)
                for table in case.get('verifyTables',[]):
                    expected=case['input']['before'];actual=unchanged737.get('database',{})
                    for key in table:
                        expected=expected.get(key,[]) if isinstance(expected,dict) else None
                        actual=actual.get(key,[]) if isinstance(actual,dict) else None
                    check(name+' authorization rejection has no business effect '+'.'.join(table),expected==actual,{'expected':expected,'actual':actual})
                admission_proofs737.append({'name':name,'actorId':case['actorId737'],'httpStatus':status,'code':result['code'],'operationIds':ids,'payloadHashes':[op['payloadHash'] for op in operations],'outerAuthorizationDenied':True,'internalBranchReplayReached':False,'noReceiptPersisted':True,'exactRetryDenied':True,'unchangedRevision':True,'unchangedProjection':True})
'''


def split_cases737(fixture):
    cases = fixture.get('cases', [])
    scoped = [case for case in cases if case.get('actorId737') or case.get('expectedAdmission737')]
    if (len(cases) != 16 or sum(case.get('accepted') is True for case in cases) != 6
            or len(scoped) != 1 or scoped[0].get('name') != ADMISSION_CASE737
            or scoped[0].get('accepted') is not False or not scoped[0].get('actorId737')
            or scoped[0].get('expectedAdmission737') != {'httpStatus': 403, 'code': 'FULL_ADMIN_REQUIRED'}
            or scoped[0].get('input', {}).get('actor', {}).get('isFullAdmin') is not False):
        raise ValueError('The737 fixture requires15 business cases and one explicit restricted endpoint case.')
    return [case for case in cases if case is not scoped[0]], scoped[0]


def verify_admission737(report, fixture):
    _, case = split_cases737(fixture)
    name = 'CURRENT ' + case['name']
    passed = {item.get('name') for item in report.get('checks', []) if item.get('passed') is True}
    required = [name + suffix for suffix in ADMISSION_CHECKS737]
    required += [name + ' authorization rejection has no business effect ' + '.'.join(table)
                 for table in case['verifyTables']]
    proofs = report.get('authorizationProofs737', [])
    if (any(check not in passed for check in required) or len(proofs) != 1
            or proofs[0].get('name') != name or proofs[0].get('actorId') != case['actorId737']
            or proofs[0].get('httpStatus') != 403 or proofs[0].get('code') != 'FULL_ADMIN_REQUIRED'
            or proofs[0].get('internalBranchReplayReached') is not False
            or any(proofs[0].get(key) is not True for key in (
                'outerAuthorizationDenied', 'noReceiptPersisted', 'exactRetryDenied',
                'unchangedRevision', 'unchangedProjection'))
            or not proofs[0].get('operationIds') or not proofs[0].get('payloadHashes')):
        raise ValueError('The real restricted endpoint denial did not preserve every original financial effect.')
    return {'authorizationCasesVerified': 1, 'storedActorAuthentication': True,
            'outerAuthorizationDenied': True, 'internalBranchReplayReached': False,
            'noReceiptPersisted': True, 'exactRetryDenied': True,
            'unchangedRevision': True, 'unchangedProjection': True}


def verify_report737(report, fixture_path, business_manifest, verify_business):
    fixture = json.loads(Path(fixture_path).read_text(encoding='utf-8'))
    business, _ = split_cases737(fixture)
    admission = verify_admission737(report, fixture)
    # All16 ran against the same server. Keep the original receipt contract for
    # its15 business cases; the pre-admission403 must never invent a Failed row.
    Path(business_manifest).write_text(json.dumps({**fixture, 'cases': business}) + '\n', encoding='utf-8')
    result = verify_business(report, business_manifest)
    return {**result, **admission, 'totalCasesVerified': len(fixture['cases'])}


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('The original HTTP510 fixture contract changed; review the 737 actor adapter.')
    return text.replace(old, new)


def adapted_source(app):
    original = Path(app) / 'Tests/RegistrationSync510/http510.py'
    text = original.read_text(encoding='utf-8')
    before_sha = hashlib.sha256(text.encode()).hexdigest()
    text = replace_once(text, '    operation_proofs = []\n', '    operation_proofs = []\n    admission_proofs737 = []\n')
    text = replace_once(text, "                  'operationProofs': operation_proofs,\n",
                        "                  'operationProofs': operation_proofs, 'authorizationProofs737': admission_proofs737,\n")
    marker = "            if case.get('guardianDecisions'):\n"
    text = replace_once(text, marker,
        "            scoped_user737 = None\n"
        "            if case.get('actorId737'):\n"
        "                scoped_user737 = next(u for u in snapshot['users'] if u.get('id') == case['actorId737'])\n"
        "                check(name+' actual stored restricted actor fixture', scoped_user737 is not user and scoped_user737.get('role') == 'accountant' and scoped_user737.get('isFullAdmin') is False and scoped_user737.get('roleTemplateScope',{}).get('branchIds') == ['BR1'])\n"
        "                scoped_user737.update(passwordSalt=salt,passwordHash=password_hash,passwordAlgorithm='pbkdf2-sha256',mustChangePassword=False,passwordChangedAt='2026-11-01T00:00:00Z')\n"
        + marker)
    marker = "            request = {**auth,'action':'sync_push','operations':operations}\n"
    text = replace_once(text, marker,
        "            submit_auth737 = auth\n"
        "            if scoped_user737 is not None:\n"
        "                admitted_status737, admitted737 = api(enabled,{**auth,'action':'pull'})\n"
        "                check(name+' administrator prepares only the owned synthetic device', admitted_status737 == 200 and admitted737.get('ok') is True)\n"
        "                submit_auth737 = {**auth,'username':scoped_user737['username']}\n"
        "                check(name+' submission authenticates as stored restricted actor', submit_auth737['username'] != auth['username'] and case['input']['actor']['id'] == scoped_user737['id'])\n"
        "            request = {**submit_auth737,'action':'sync_push','operations':operations}\n")
    marker = "            else:\n                errors = result.get('rejectedOperations',[])\n"
    text = replace_once(text, marker, ADMISSION_BRANCH737 + marker)
    compile(text, str(original), 'exec')
    return original, text, {'originalRunnerSha256': before_sha,
        'adaptedRunnerSha256': hashlib.sha256(text.encode()).hexdigest(),
        'existingHttpPostgresAckRetryProjectionAndRollbackChecksPreserved': True,
        'businessReceiptCases': 15, 'restrictedEndpointCases': 1,
        'storedActorAuthentication': True, 'applicationOrServerSourceModified': False}


def argument(name):
    at = sys.argv.index(name)
    return Path(sys.argv[at + 1]).resolve()


def main():
    config, commit = read_inputs()
    if (config['versionCode'], config['versionName']) not in ((737, '13.10.545'), (739, '13.10.547'), (740, '13.10.548'), (741, '13.10.549'), (748, '13.10.556'), (754, '13.10.562'), (755, '13.10.563'), (756, '13.10.564'), (757, '13.10.565'), (758, '13.10.566'), (759, '13.10.567'), (760, '13.10.568'), (761, '13.10.569'), (762, '13.10.570'), (763, '13.10.571'), (764, '13.10.572'), (765, '13.10.573'), (766, '13.10.574'), (767, '13.10.575'), (768, '13.10.576')):
        raise ValueError('The HTTP737 adapter only accepts the reviewed 737 source.')
    app = ROOT / config['applicationPath']
    if argument('--source') != app / 'ServerV2/SchoolManagement.SyncApi':
        raise ValueError('HTTP737 must exercise the exact committed server source.')
    cases_path = argument('--cases')
    fixture = json.loads(cases_path.read_text(encoding='utf-8'))
    if (fixture.get('format') != 'synthetic-registration-native510'
            or fixture.get('syntheticOnly') is not True or fixture.get('release737') is not True
            or not fixture.get('cases') or not any(case.get('actorId737') for case in fixture['cases'])):
        raise ValueError('The complete synthetic737 fixture, including the scoped actor, is required.')
    split_cases737(fixture)
    original, text, proof = adapted_source(app)
    proof.update(sourceCommit=commit, applicationTree=config['applicationTree'],
                 fixtureSha256=hashlib.sha256(cases_path.read_bytes()).hexdigest())
    namespace = {'__name__': 'school_http737_fixture', '__file__': str(original)}
    exec(compile(text, str(original), 'exec'), namespace)
    result = namespace['main']()
    proof['exitCode'] = result
    if result == 0:
        report = json.loads((argument('--output') / 'HTTP_REGISTRATION510.json').read_text(encoding='utf-8'))
        proof.update(verify_admission737(report, fixture))
    (argument('--output') / 'HTTP_WIRE737.json').write_text(json.dumps(proof, indent=2) + '\n', encoding='utf-8')
    return result


if __name__ == '__main__':
    raise SystemExit(main())
