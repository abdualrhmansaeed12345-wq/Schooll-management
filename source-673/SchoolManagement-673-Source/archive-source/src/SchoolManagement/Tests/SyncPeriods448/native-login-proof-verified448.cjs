'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules/NativeLoginProof448');
const output=path.join(area,'VERIFIED_HTTP_PROOF448.json');
const F=require(path.join(root,'artifacts/SyncPeriods448-20261028/AndroidRuntime/fixture448.cjs')),H=require('./http-operations448.cjs'),R=require(path.join(root,'Resources/Raw/reliable-sync.js'));
const {ready,accounts}=F.load(),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const sourceFiles=['NativeLoginProof.cs','MainPage.cs','WorkspacePolicy.cs','WorkspaceHost.cs','Resources/Raw/reliable-sync.js'];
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
function native(scenarios,flavor='Verified'){
 const exe=path.join(area,flavor,'NativeLoginProof448.dll');
 return new Promise((resolve,reject)=>{const child=cp.spawn('dotnet',[exe],{cwd:root,stdio:['pipe','pipe','pipe'],windowsHide:true});let stdout='',stderr='';const timer=setTimeout(()=>child.kill(),60000);child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);if(code!==0)return reject(Error('Native proof harness exit '+code));try{resolve(JSON.parse(stdout));}catch{reject(Error('Native proof harness returned invalid JSON'));}});child.stdin.end(JSON.stringify({scenarios}).replace(/[\u007f-\uffff]/g,c=>String.fromCharCode(92)+'u'+c.charCodeAt(0).toString(16).padStart(4,'0')));});
}
(async()=>{
 const priorPath=path.join(area,'FINAL_HTTP_PROOF448.json'),prior=JSON.parse(fs.readFileSync(priorPath,'utf8'));
 assert(prior.syntheticOnly&&prior.pagedFixture.roundtripVerified&&prior.pagedFixture.credentialsReference===path.join(ready.area,'ANDROID_SYNTHETIC_ACCOUNTS448.json'));
 const schoolId=prior.pagedFixture.schoolId;assert.notEqual(schoolId,accounts.schoolId);
 report.reusedRegistration={path:priorPath,sha256:sha(fs.readFileSync(priorPath)),schoolId,profileSha256:prior.pagedFixture.profileSha256};
 report.stdinFormat='ASCII JSON envelope preserves original Unicode packet strings; packet SHA-256 is checked against actual HTTP strings.';
 report.pagedFixture=prior.pagedFixture;save();
 const directPackets=[],directRequest=login(accounts.schoolId,accounts.admin.username,accounts.admin.password,'NATIVE-PROOF-448-DIRECT'),direct=await post(directRequest,directPackets);
 assert(direct.database&&!direct.pagedBootstrap);
 const pagedPackets=[],request=login(schoolId,accounts.admin.username,accounts.admin.password,'NATIVE-PROOF-448-PAGED');
 const collected=await R.request(ready.api,request,async(endpoint,body)=>{assert.equal(endpoint,ready.api);return post(body,pagedPackets);});
 assert(collected.pagedBootstrapComplete&&collected.database.students.length===prior.pagedFixture.students&&collected.database.enrollments.length===prior.pagedFixture.enrollments);
 const initial=JSON.parse(pagedPackets[0].response),last=JSON.parse(pagedPackets.at(-1).response);assert(initial.pagedBootstrap&&!initial.database&&last.bootstrapComplete===true);
 const scenarios=[{name:'actual-small-school-direct',packets:directPackets},{name:'actual-large-school-all-pages-and-final-check',packets:pagedPackets}],before=await native(scenarios,'Baseline'),after=await native(scenarios,'Verified');
 report.native={before,after};report.corpusSha256=sha(JSON.stringify(scenarios));save();
 for(const result of [before,after])for(let c=0;c<scenarios.length;c++)for(let i=0;i<scenarios[c].packets.length;i++){const p=scenarios[c].packets[i],step=result.scenarios[c].steps[i];assert.equal(step.requestSha256,sha(p.request));assert.equal(step.responseSha256,sha(p.response));}
 assert(before.scenarios[0].accepted&&after.scenarios[0].accepted);assert.equal(before.scenarios[1].accepted,false);assert.equal(after.scenarios[1].accepted,true);
 const proofPositions=after.scenarios[1].steps.map((x,i)=>x.proofUser?i:-1).filter(i=>i>=0);assert.deepEqual(proofPositions,[pagedPackets.length-1]);
 report.beforeAfterSameInputs=true;report.nativeAssemblies=['Baseline','Verified'].map(flavor=>({flavor,path:path.join(area,flavor,'NativeLoginProof448.dll'),sha256:sha(fs.readFileSync(path.join(area,flavor,'NativeLoginProof448.dll')))}));
 const android={syntheticOnly:true,createdUtc:new Date().toISOString(),schoolId,schoolName:'Synthetic paged proof school 448',api:ready.api,backendDllSha256:ready.backendDllSha256,counts:{students:collected.database.students.length,enrollments:collected.database.enrollments.length},profileSha256:prior.pagedFixture.profileSha256,bytes:prior.pagedFixture.bytes,credentialsReference:prior.pagedFixture.credentialsReference,credentialAccount:'admin',pagedRequestCount:pagedPackets.length,nativeBeforeAccepted:false,nativeAfterAccepted:true};
 fs.writeFileSync(path.join(area,'PAGED_ANDROID_FIXTURE448.json'),JSON.stringify(android,null,2),{flag:'wx'});save();
 console.log('PASS identical real HTTP corpus rejects before and proves only at final check after; Android school '+schoolId);
 const rejectedRequest={...request,password:accounts.admin.password+'-incorrect448'},rejectedBody=JSON.stringify(rejectedRequest),rejectedHttp=await fetch(ready.api,{method:'POST',headers:{'content-type':'application/json'},body:rejectedBody,signal:AbortSignal.timeout(30000)}),rejectedText=await rejectedHttp.text(),rejectedValue=JSON.parse(rejectedText);
 assert([401,403].includes(rejectedHttp.status)&&rejectedValue.ok===false);
 const rejectedLogin={request:rejectedBody,response:rejectedText,endpoint:ready.api,epoch:pagedPackets[0].epoch};
 report.rejectedLogin={http:rejectedHttp.status,code:rejectedValue.code,requestSha256:sha(rejectedBody),responseSha256:sha(rejectedText)};save();
 const controls=require('./native-proof-controls448.cjs')(directPackets,pagedPackets,rejectedLogin);report.controls=[];
 for(const c of controls){
  const got=(await native([{name:c.name,packets:c.packets}])).scenarios[0],proofCount=got.steps.filter(x=>x.proofUser).length,captures=got.steps.filter(x=>x.eventKind==='capture').map(x=>x.captured);
  assert.equal(got.accepted,c.expected,c.name);if(c.expectedProofCount!==undefined)assert.equal(proofCount,c.expectedProofCount,c.name+' proof count');if(c.captures)assert.deepEqual(captures,c.captures,c.name+' cancellation binding');
  const skipped=got.steps.filter(x=>x.skipped).length,blockedReplies=got.steps.filter(x=>x.replyAllowed===false).length;if(c.expectedSkipped!==undefined)assert.equal(skipped,c.expectedSkipped,c.name+' stale responses');if(c.expectedBlockedReplies!==undefined)assert.equal(blockedReplies,c.expectedBlockedReplies,c.name+' blocked UI replies');
  report.controls.push({name:c.name,passed:true,expected:c.expected,accepted:got.accepted,proofCount,captures,skipped,blockedReplies,steps:got.steps.length,inputSha256:sha(JSON.stringify(c.packets))});save();console.log('PASS '+c.name);
 }
 const unchanged=await post(directRequest);assert.equal(unchanged.revision,direct.revision);assert.equal(sha(JSON.stringify(unchanged.database)),sha(JSON.stringify(direct.database)));
 assert.deepEqual(snapshot(),report.sourceBefore);report.sourceAfter=snapshot();report.originalSchoolRevisionUnchanged=true;report.originalSchoolDatabaseUnchanged=true;
 report.success=true;report.beforeFailedAfterPassed=true;report.completedUtc=new Date().toISOString();report.pagedResult={schoolId,requests:pagedPackets.length,finalRevision:last.revision,onlyFinalCheckProducedProof:true,students:collected.database.students.length,enrollments:collected.database.enrollments.length};save();
 console.log(JSON.stringify({success:true,output,controls:report.controls.length,paged:report.pagedResult,sourceStable:true}));
})().catch(e=>{report.success=false;report.error=e.message;report.completedUtc=new Date().toISOString();save();console.error(e.message);process.exitCode=1;});