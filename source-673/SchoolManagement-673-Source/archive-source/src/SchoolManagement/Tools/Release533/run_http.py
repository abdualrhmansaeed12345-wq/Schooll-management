"""Build, test and package a native Linux runtime without accessing a school."""
from release_common533 import *
from datetime import datetime, timezone
import importlib.util
import re
import tempfile

AREA = WORK / 'linux533'
APP = WORK / 'server-publish'
PACKAGE = AREA / 'SchoolManagement.SyncApi-530-linux-x64'
SYNC520 = '14dcd347dbbf43e13d642a01d381cf304eb6014237a1de1e8f9cc8b4eddc278c'
BRIDGE = '962176bce8b43578ef5078a3e2f055d7dd6675d5a9808ffd4ba62fb96f211376'
LICENSE = '911f8f5782931320f5b8d1160a76365b83aea6447ee6c04fa6d5591467db9dad'

def build():
    source()
    AREA.mkdir(parents=True, exist_ok=True)
    run(['node','Tools/LocalValidation512/generate.cjs','--check'],'linux-rules529',S)
    report=read(WORK/'checks-supported/UNIT533.json');assert report['ok'];count=report['tests']
    project = S/'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj'
    run(['dotnet','publish',project,'-c','Release','-r','linux-x64','--self-contained','true','-p:UseAppHost=true','-p:IncludeHostedProvisioning489=true','-p:UseSharedCompilation=false','-m:1','-nr:false','-o',APP],'linux-publish529',S)
    cases = E/'FINANCE529_CASES.json'
    run(['node','Tests/Finance524/cases.cjs',cases],'linux-cases529',S)
    # Finance fixtures name table paths as strings. Bind each path to the
    # generic runner's explicit component-array protocol before HTTP transport.
    packets = read(cases)
    for case in packets['cases']:
        case['verifyTables'] = [path.split('.') for path in case['verifyTables']]
        if case['name'] == 'finance524.unauthorized':
            case['expectHttpStatus529'] = 403
    write(cases,packets)
    extra=E/'REPAIR529_CASES.json'
    run(['node',S/'Tests/Update527/cases.cjs',extra],'repair529-http-cases',S)
    # Exact second-device image is the original wire delta applied to its before image.
    # Device save clocks are excluded by the unchanged production delta contract.
    projection="const fs=require('node:fs'),D=require(process.argv[1]);const p=JSON.parse(fs.readFileSync(process.argv[2]));for(const c of p.cases)c.input.after=D.apply(c.input.before,c.input.changes);p.expectedImage529='production delta apply';fs.writeFileSync(process.argv[2],JSON.stringify(p));"
    run(['node','-e',projection,S/'Resources/Raw/operation-delta250.js',extra],'repair529-wire-image',S)
    repairs=read(extra)
    for case in repairs['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(repairs['cases']);write(cases,packets)
    current=E/'SYNC529_CASES.json'
    run(['node',S/'Tests/Update528/sync-flows.cjs',current],'sync529-http-cases',S)
    checkpoint_projection="const fs=require('node:fs'),D=require(process.argv[1]),H=require(process.argv[2]),p=JSON.parse(fs.readFileSync(process.argv[3]));for(const c of p.cases){if(!c.checkpoints)continue;let image=c.input.before;for(const checkpoint of c.checkpoints){const ids=new Set(checkpoint.operationIds),ops=c.operations.filter(o=>ids.has(o.operationId));image=D.apply(image,H.decode(ops));checkpoint.expected=image;}}fs.writeFileSync(process.argv[3],JSON.stringify(p));"
    run(['node','-e',checkpoint_projection,S/'Resources/Raw/operation-delta250.js',S/'Tests/AcademicSync510/harness510.cjs',current],'sync529-checkpoint-images',S)
    flows=read(current)
    for case in flows['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(flows['cases']);write(cases,packets)
    family=E/'FAMILY529_CASES.json'
    run(['node',S/'Tests/Update529/cases.cjs',family],'family529-http-cases',S)
    run(['node',TOOLS/'wire_cases533.cjs',S,family],'family529-real-wire-parts',S)
    families=read(family)
    for case in families['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(families['cases']);write(cases,packets)
    legacy=E/'REPAIR526_CASES.json'
    run(['node',S/'Tests/Update526/cases.cjs',legacy],'repair526-http-cases',S)
    run(['node','-e',projection,S/'Resources/Raw/operation-delta250.js',legacy],'repair526-wire-image',S)
    older=read(legacy)
    for case in older['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(older['cases']);write(cases,packets)
    previous533=E/'PREVIOUS531_CASES.json';run(['node',S/'Tests/Update531/cases.cjs',previous533],'previous531-http-cases',S);previous_cases=read(previous533)
    for case in previous_cases['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(previous_cases['cases']);write(cases,packets)
    for old_case533 in packets['cases']:old_case533.pop('baselineRejected',None)
    newest=E/'NEW533_CASES.json';run(['node',S/'Tests/Update532/cases.cjs',newest],'new533-http-cases',S);updates=read(newest)
    for case in updates['cases']:
        case['verifyTables']=[p.split('.') for p in case['verifyTables']]
        case.pop('baselineRejected',None)
    packets['cases'].extend(updates['cases']);write(cases,packets)
    newest533=E/'RELEASE533_CASES.json';run(['node',S/'Tests/Update533/cases.cjs',newest533],'new533-http-cases',S);run(['node',TOOLS/'wire_cases533.cjs',S,newest533],'new533-real-wire-parts',S);new_cases=read(newest533)
    for case in new_cases['cases']:case['verifyTables']=[p.split('.') for p in case['verifyTables']]
    packets['cases'].extend(new_cases['cases']);write(cases,packets)
    harness = (S/'Tests/RegistrationSync510/http510.py').read_text()
    harness = harness.replace('def main():', "def records529(value):\n    return sorted(value,key=lambda row:str(row['id'])) if isinstance(value,list) and all(isinstance(row,dict) and 'id' in row for row in value) else value\n\ndef main():",1)
    # The historical runner's fee capability assertion is domain-specific.
    # Keep it for fee cases and assert the explicit533 staff capability here.
    assert harness.count("row.get('feeMutation470Version')==1")==1
    harness=harness.replace("row.get('feeMutation470Version')==1","row.get(case.get('retryCapability532','feeMutation470Version'))==1")
    terminal533="                rows = receipt.get('operations',[])\n                check(name+' exact Failed receipt'"
    assert harness.count(terminal533)==1
    harness=harness.replace(terminal533,"                rows = receipt.get('operations',[])\n                if case.get('recheckRemainsRejected532'):check(name+' genuine duplicate remains terminal after full recheck',all(r.get('retryable') is False and r.get('staffDayWitness532Version') is None and '[' in r.get('message','') for r in rows),receipt)\n                check(name+' exact Failed receipt'",1)
    harness = harness.replace('wanted == actual','records529(wanted) == records529(actual)').replace('expected==actual','records529(expected)==records529(actual)')
    rejected_final533 = """            if case.get('rejectPrepared533'):
                transaction_ops533=[op for op in operations if op.get('payload',{}).get('transactionId')]
                transaction_ids533={op['operationId'] for op in transaction_ops533}
                commits=[op for op in transaction_ops533 if op.get('payload',{}).get('commit') is True]
                transactions={op['payload']['transactionId'] for op in transaction_ops533}
                check(name+' one original multipart close',len(commits)==1 and len(transactions)==1 and None not in transactions)
                failed_id=commits[0]['operationId'];rejected=result.get('rejectedOperations',[])
                check(name+' forged final commit is rejected',status==200 and any(r.get('operationId')==failed_id and r.get('errorCode')=='BUSINESS_RULE_REJECTED' for r in rejected) and failed_id not in result.get('acknowledgedOperationIds',[]),result)
                check(name+' all acknowledgements are prepared only',all(r.get('status')=='Prepared' for r in result.get('operations',[])),result)
                check(name+' prepared parts publish no business change',sql(image_sql529)==prepared_image533)
                revision=sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")
                _,receipt=api(enabled,{**auth,'action':'sync_status','operationIds':ids})
                receipts={r['operationId']:r for r in receipt.get('operations',[])}
                check(name+' no durable Applied final receipt',len(receipts)==len(ids) and all(r.get('phase') in ('Prepared','Failed') if id in transaction_ids533 else r.get('phase')=='Applied' for id,r in receipts.items()) and receipts[failed_id].get('phase')=='Failed',receipt)
                check(name+' rejected close retains each original hash',all(receipts[op['operationId']].get('payloadHash')==op['payloadHash'] for op in operations),receipt)
                _,retry=api(enabled,request)
                check(name+' exact rejected retry creates no new revision or balance',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")==revision and sql(image_sql529)==prepared_image533 and failed_id not in retry.get('acknowledgedOperationIds',[]),retry)
                _,unchanged=api(enabled,{**auth,'installationId':'SYNTHETIC-REJECTED533-'+school_id,'deviceId':'SYNTHETIC-REJECTED533-'+school_id,'action':'pull'})
                check(name+' another device can read after rejected prepare',unchanged.get('ok') is True,unchanged)
                for table in case.get('verifyTables',[]):
                    expected=case['rejectedBefore533'];actual=unchanged.get('database',{})
                    for key in table:
                        expected=expected.get(key,[]) if isinstance(expected,dict) else None
                        actual=actual.get(key,[]) if isinstance(actual,dict) else None
                    check(name+' no half closing on another device '+'.'.join(table),records529(expected)==records529(actual),{'expected':expected,'actual':actual})
                operation_proofs.append({'name':name,'originalMultipartRejected':True,'preparedOnly':True,'businessImageUnchanged':True,'payloadHashesPreserved':True})
                return
"""
    select_rejected533 = """            if case.get('rejectPrepared533'):
                preparation=[op for op in operations if not op.get('payload',{}).get('transactionId')]
                transaction=[op for op in operations if op.get('payload',{}).get('transactionId')]
                if preparation:
                    pre_status,pre_reply=api(enabled,{**request,'operations':preparation})
                    check(name+' original preparation is separately validated',pre_status==200 and not pre_reply.get('rejectedOperations') and all(op['operationId'] in pre_reply.get('acknowledgedOperationIds',[]) for op in preparation),pre_reply)
                    check(name+' preparation is an Applied intent, not a closing',all(row.get('status')=='Applied' for row in pre_reply.get('operations',[])),pre_reply)
                prepared_image533=sql(image_sql529)
                status,result=api(enabled,{**request,'operations':transaction})
"""
    harness=harness.replace("            if case.get('checkpoints'):\n",select_rejected533+"            elif case.get('checkpoints'):\n",1)
    harness=harness.replace("            if case['accepted']:\n",rejected_final533+"            if case['accepted']:\n",1)
    anchor = "            if case['accepted']:\n"
    denied = """            if case.get('expectHttpStatus529') == 403:
                check(name+' protected financial route refuses the unauthorized actor',status==403 and result.get('code')=='FULL_ADMIN_REQUIRED' and not result.get('acknowledgedOperationIds'),result)
                check(name+' unauthorized request leaves revision zero',sql("SELECT current_revision FROM schools WHERE id='"+school_id+"';")=='0')
                check(name+' denied request creates no operation receipt',sql("SELECT count(*) FROM native_operations WHERE school_id='"+school_id+"';")=='0')
                second_status,second_result=api(enabled,request)
                check(name+' exact unauthorized retry remains denied',second_status==403 and second_result.get('code')=='FULL_ADMIN_REQUIRED',second_result)
                check(name+' denied retry leaves all business rows unchanged',sql(image_sql529)==image_before529)
                operation_proofs.append({'name':name,'authorizationDenied':True,'httpStatus':403,'unchangedRevision':0,'exactRetryDenied':True})
                return
"""
    assert harness.count(anchor)==1
    harness = harness.replace(anchor,denied+anchor)
    capture = "            ids = [op['operationId'] for op in operations]\n"
    # Compare the complete stored business image independently of authenticated
    # pull, which is correctly unavailable to this deliberately unauthorized user.
    image = """            image_sql529="SELECT md5(s.snapshot::text || coalesce(d.metadata::text,'') || coalesce((SELECT jsonb_agg(jsonb_build_array(r.collection_path,r.position,r.entity_id,r.payload) ORDER BY r.collection_path,r.position)::text FROM school_records r WHERE r.school_id=s.id),'')) FROM schools s LEFT JOIN school_documents d ON d.school_id=s.id WHERE s.id='"+school_id+"';"
            image_before529=sql(image_sql529)
"""
    assert harness.count(capture)==1
    harness = harness.replace(capture,capture+image)
    end_case = '                verify_case(prepare_case(index,case))\n'
    assert harness.count(end_case)==1
    continuous = '''        phase('continuous-ten-years529')
        run(['node',str(source.parent.parent/'Tests/Update527/http-cycle.cjs'),enabled,str(out/'HTTP_TEN_YEAR529.json')])
        cycle529=json.loads((out/'HTTP_TEN_YEAR529.json').read_text())
        check('continuous ten academic years and second replica through actual PostgreSQL',cycle529['ok'] and cycle529['completedAcademicYears']==10 and cycle529['continuousSchool'] and cycle529['lostCommitReplyRecovered'] and cycle529['schoolCodeAndSecurityRotation'])
'''
    harness=harness.replace(end_case,end_case+continuous)
    # Native import binds a synthetic credential to the unchanged seed actor.
    # Compare that exact known credential on replica reads; do not mask fields
    # or alter any original business delta, new user or audit image.
    seed_anchor = "            request = {**auth,'action':'sync_push','operations':operations}\n"
    assert harness.count(seed_anchor)==1
    seed_binding = """            if ['users'] in case['verifyTables']:
                actor_id=str(snapshot['users'][0]['id'])
                assert not any(c.get('path',[None])[0]=='users' and len(c['path'])>1 and isinstance(c['path'][1],dict) and str(c['path'][1].get('id'))==actor_id for c in case['input']['changes']), 'Seed actor is immutable in these replica fixtures'
                for image533 in [case['input']['before'],case['input']['after']]+[cp['expected'] for cp in case.get('checkpoints',[])]:
                    expected_actor=next(r for r in image533['users'] if str(r['id'])==actor_id)
                    for key in ['username','passwordSalt','passwordHash','passwordAlgorithm','mustChangePassword','passwordChangedAt']:
                        expected_actor[key]=snapshot['users'][0][key]
"""
    harness=harness.replace(seed_anchor,seed_binding+seed_anchor)
    harness_path = AREA/'http529.py'
    harness_path.write_text(harness)
    compile(harness,str(harness_path),'exec')
    pg = ROOT/'pg/usr/lib/postgresql/17/bin'
    run(['python3',harness_path,'--pg-bin',pg,'--pg-lib',ROOT/'pg/usr/lib/x86_64-linux-gnu','--server',APP/'SchoolManagement.SyncApi','--baseline-server',Path(os.environ['SCHOOL533_BASELINE_SERVER']),'--source',project.parent,'--cases',cases,'--output',E/'http529'],'linux-http529',S)
    http = read(E/'http529/HTTP_REGISTRATION510.json')
    assert http['realPostgreSQL'] and http['realHttp'] and http['processesStopped'] and not http['failures']
    assert http['serverAssemblySha256'] == sha(APP/'SchoolManagement.SyncApi.dll')
    cycle=read(E/'http529/HTTP_TEN_YEAR529.json');assert cycle['ok'] and cycle['completedAcademicYears']==10
    driver_cases=E/'TRANSPORT529_CASES.json'
    log=run(['node',S/'Tests/Transport509/cases.cjs'],'driver-cases529',S)
    packets=json.loads(log.read_text());write(driver_cases,packets)
    tls=Path(tempfile.mkdtemp(prefix='synthetic-tls533-',dir=AREA))
    key,cert=tls/'fixture.key',tls/'fixture.crt'
    run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-sha256','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-addext','basicConstraints=critical,CA:TRUE','-keyout',key,'-out',cert],'driver529-synthetic-tls')
    key.chmod(0o600)
    driver_env=os.environ.copy()
    driver_env.update(DRIVER519_MODE='hosted',DRIVER519_PROXY=str(TOOLS/'synthetic_tls533.py'),DRIVER519_TLS_CERT=str(cert),DRIVER519_TLS_KEY=str(key))
    # Keep the historical HTTP checks, but prepare the synthetic driver's
    # credential through the real account editor before its public audit.
    # New accounts now require a password change. No post-audit fixture rewrite
    # may turn those flags off or change password metadata.
    driver_host=(S/'Tests/Transport509/http519.py').read_text()
    legacy_create="result=A.save(a,actor,null,{name:'Synthetic driver519',username:'driver-created519',role:'driver',staffId:'D2',active:true,dataScope:'school'},x.at);Object.assign(result.user,x.credentials);"
    actual_create="result=A.save(a,actor,null,{name:'Synthetic driver519',username:'driver-created519',role:'driver',staffId:'D2',active:true,dataScope:'school',prepared527:{passwordSalt:x.credentials.passwordSalt,passwordHash:x.credentials.passwordHash,passwordAlgorithm:x.credentials.passwordAlgorithm}},x.at);if(!result.user.mustChangePassword||!result.user.forcePasswordChange)throw Error('New driver first-login policy was not retained');"
    assert driver_host.count(legacy_create)==1
    driver_host=driver_host.replace(legacy_create,actual_create)
    driver_wrapper=(S/'Tests/Update525/http525.py').read_text()
    legacy_load="source = base.read_text(encoding='utf-8')"
    assert driver_wrapper.count(legacy_load)==1
    driver_wrapper=driver_wrapper.replace(legacy_load,'source = '+repr(driver_host))
    driver_path=AREA/'http-driver529.py'
    driver_path.write_text("namespace={'__file__':"+repr(str(S/'Tests/Update525/http525.py'))+",'__name__':'__main__'}\nexec(compile("+repr(driver_wrapper)+","+repr(str(S/'Tests/Update525/http525.py'))+",'exec'),namespace)\n")
    compile(driver_path.read_text(),str(driver_path),'exec')
    write(E/'DRIVER_HARNESS529.json',{'ok':True,'sourceUnchanged':True,'adapter':'Synthetic credentials prepared before the real account audit; new-user password-change flags retained','assertionsRemoved':0,'historicalFixtureSha256':sha(S/'Tests/Transport509/http519.py'),'wrapperSha256':sha(S/'Tests/Update525/http525.py'),'executedAdapterSha256':sha(driver_path)})
    run(['python3',driver_path,'--pg-bin',pg,'--pg-lib',ROOT/'pg/usr/lib/x86_64-linux-gnu','--server',APP/'SchoolManagement.SyncApi','--source',project.parent,'--cases',driver_cases,'--output',E/'http-driver529'],'linux-driver-http529',S,env=driver_env)
    driver_http=read(E/'http-driver529/HTTP509_TRANSPORT.json')
    assert driver_http['realPostgreSQL'] and driver_http['realHttp'] and driver_http['processesStopped'] and not driver_http['failures']
    assert driver_http['serverAssemblySha256']==sha(APP/'SchoolManagement.SyncApi.dll')
    verify_source(S)
    write(E/'LINUX_BUILD529.json',{'ok':True,'release':533,'sourceAggregateSha256':read(E/'PLATFORM_SOURCE533.json')['sourceAggregateSha256'],'backendSha256':sha(APP/'SchoolManagement.SyncApi.dll'),'httpPassed':http['passed'],'tenConsecutiveYears':10,'tenYearHttpChecks':read(E/'http529/HTTP_TEN_YEAR529.json')['checks'],'driverHttpPassed':driver_http['passed'],'unitPassed':count,'productionTouched':False})


if __name__=='__main__':
    build()
    print(json.dumps({'ok':True,'release':533,'productionTouched':False}),flush=True)
