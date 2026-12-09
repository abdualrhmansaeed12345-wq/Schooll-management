'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules/NativeLoginProof448');
const output=path.join(area,'BASELINE_HTTP_PROOF448.json');
const F=require(path.join(root,'artifacts/SyncPeriods448-20261028/AndroidRuntime/fixture448.cjs')),H=require('./http-operations448.cjs'),R=require(path.join(root,'Resources/Raw/reliable-sync.js'));
const {ready,accounts}=F.load(),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const sourceFiles=['NativeLoginProof.cs','WorkspacePolicy.cs','WorkspaceHost.cs','Resources/Raw/reliable-sync.js'];
const snapshot=()=>sourceFiles.map(file=>({file,sha256:sha(fs.readFileSync(path.join(root,file)))}));
const report={startedUtc:new Date().toISOString(),syntheticOnly:true,originalSchoolUnchanged:true,api:ready.api,sourceBefore:snapshot(),requests:[],scenarios:[],success:false};
assert(!fs.existsSync(output));assert.equal(ready.api,'http://127.0.0.1:51848/api/sync');
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2));
function login(schoolId,username,password,installation){return {action:'account_login',schoolId,username,password,installationId:installation,deviceId:installation,managerCredential375Version:1,passwordOnlyLogin461Version:1,pagedBootstrap373Version:1};}
async function post(packet,capture){
 const request=JSON.stringify(packet),started=performance.now(),res=await fetch(ready.api,{method:'POST',headers:{'content-type':'application/json'},body:request,signal:AbortSignal.timeout(90000)}),response=await res.text(),value=JSON.parse(response);
 report.requests.push({action:packet.action,http:res.status,ok:value.ok,code:value.code,schoolId:packet.schoolId,responseSchool:value.schoolId,requestSha256:sha(request),responseSha256:sha(response),requestBytes:Buffer.byteLength(request),responseBytes:Buffer.byteLength(response),elapsedMs:performance.now()-started,responseKeys:Object.keys(value)});save();
 assert(res.ok&&value.ok!==false,'API '+packet.action+' refused '+res.status+' '+(value.code||''));
 if(capture)capture.push({request,response,endpoint:ready.api,epoch:'native-proof-448-fixture'});return value;
}
function native(scenarios){
 const exe=path.join(area,'Baseline/NativeLoginProof448.dll');
 return new Promise((resolve,reject)=>{const child=cp.spawn('dotnet',[exe],{cwd:root,stdio:['pipe','pipe','pipe'],windowsHide:true});let stdout='',stderr='';const timer=setTimeout(()=>child.kill(),60000);child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);if(code!==0)return reject(Error('Native proof harness exit '+code));try{resolve(JSON.parse(stdout));}catch{reject(Error('Native proof harness returned invalid JSON'));}});child.stdin.end(JSON.stringify({scenarios}));});
}
(async()=>{
 save();const directPackets=[],directRequest=login(accounts.schoolId,accounts.admin.username,accounts.admin.password,'NATIVE-PROOF-448-DIRECT'),direct=await post(directRequest,directPackets);
 assert(direct.database&&Array.isArray(direct.database.users)&&!direct.pagedBootstrap);
 const directProof=await native([{name:'actual-small-school-direct',packets:directPackets}]);
 assert(directProof.scenarios[0].accepted&&directProof.scenarios[0].verifiedSchool===accounts.schoolId);
 report.directProof=directProof;report.directIdentity={schoolId:direct.schoolId,settingsSchoolCode:direct.database.settings.schoolCode,userMatched:directProof.scenarios[0].verifiedUser===accounts.admin.username};save();console.log('PASS real direct login accepted by product NativeLoginProof');
 const schoolId='SCH-QAPROOF'+crypto.randomBytes(5).toString('hex').toUpperCase().replaceAll('0','A').replaceAll('1','B'),password='Synthetic-proof448-'+crypto.randomBytes(10).toString('hex'),token=crypto.randomBytes(32).toString('hex'),username='qaproof448',salt=crypto.randomBytes(16).toString('hex');
 assert.notEqual(schoolId,accounts.schoolId);const db=H.initialDb448();db.invoices=[];db.bookPurchases=[];
 Object.assign(db.settings,{schoolCode:schoolId,schoolName:'Synthetic paged proof school 448',schoolPhone:'555448',baseCurrency:'YER'});
 db.users=[{id:'QA-PROOF-ADMIN',username,name:'Synthetic proof administrator',role:'admin',isFullAdmin:true,active:true,passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false}];
 db.v12.tenant={schoolId,registered:false,revision:0};
 for(let i=1;i<=10000;i++){const n=String(i).padStart(5,'0'),id='QA-PAGE-STUDENT-'+n;db.students.push({id,name:'Synthetic student '+n,classId:'C1',active:true,gender:'male',birthDate:'2015-01-01',guardianName:'Synthetic guardian '+n,phone:'555448'+n,guardianPhone:'555449'+n,address:'Synthetic test district 448, C1 campus, roster fixture only',enrollmentDate:'2026-09-01'});db.enrollments.push({id:'QA-PAGE-ENROLLMENT-'+n,studentId:id,classId:'C1',yearId:'Y1',active:true});}
 const bytes=Buffer.byteLength(JSON.stringify(db));assert(bytes>4*1024*1024&&bytes<7*1024*1024,'Expected ordinary roster in 4-7MiB range');
 report.pagedFixture={schoolId,profileSha256:sha(JSON.stringify(db)),bytes,students:db.students.length,enrollments:db.enrollments.length,domains:['students','enrollments'],noSettingsBlob:true};
 const registered=await post({action:'register_school',schoolId,token,username,password,installationId:'NATIVE-PROOF-448-PAGED',deviceId:'NATIVE-PROOF-448-PAGED',schoolName:db.settings.schoolName,database:db});
 assert(registered.roundtripVerified===true);report.pagedFixture.roundtripVerified=true;save();
 const pagedPackets=[],request=login(schoolId,username,password,'NATIVE-PROOF-448-PAGED'),collected=await R.request(ready.api,request,async(endpoint,body)=>{assert.equal(endpoint,ready.api);return post(body,pagedPackets);});
 assert(collected.pagedBootstrapComplete&&collected.database.students.length===db.students.length);
 const first=JSON.parse(pagedPackets[0].response),last=JSON.parse(pagedPackets.at(-1).response);assert(first.pagedBootstrap&&!first.database&&last.bootstrapComplete===true);
 const result=await native([{name:'actual-small-school-direct',packets:directPackets},{name:'actual-large-school-all-pages-and-final-check',packets:pagedPackets}]);
 assert(result.scenarios[0].accepted);assert.equal(result.scenarios[1].accepted,false,'Baseline paged login unexpectedly proved');
 assert.deepEqual(snapshot(),report.sourceBefore);report.sourceAfter=snapshot();report.native=result;report.pagedResult={complete:true,finalRevision:last.revision,schoolId:collected.schoolId,students:collected.database.students.length,enrollments:collected.database.enrollments.length,actions:pagedPackets.map(p=>JSON.parse(p.request).action),requestCount:pagedPackets.length,lateNativeProof:false};
 report.scenarios=result.scenarios.map(x=>({name:x.name,accepted:x.accepted,verifiedSchool:x.verifiedSchool,steps:x.steps.length}));report.bugReproduced=true;report.success=true;report.completedUtc=new Date().toISOString();save();
 console.log(JSON.stringify({success:true,bugReproduced:true,output,scenarios:report.scenarios,requests:pagedPackets.length,schoolId,bytes}));
})().catch(e=>{report.success=false;report.error=e.message;report.completedUtc=new Date().toISOString();save();console.error(e.message);process.exitCode=1;});
