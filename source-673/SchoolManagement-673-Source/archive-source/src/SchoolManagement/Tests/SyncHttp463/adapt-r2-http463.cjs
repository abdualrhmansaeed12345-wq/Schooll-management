'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const file=path.join(__dirname,'settings-http463.cjs'),root=path.resolve(__dirname,'../..');let s=fs.readFileSync(file,'utf8');fs.writeFileSync(path.join(root,'artifacts/SyncHttp463/settings-http463-before-r2.cjs'),s);
function replace(a,b){assert.equal(s.split(a).length,2,'Unique R2 anchor required: '+a.slice(0,90));s=s.replace(a,b);}
replace("exportC=seed(schoolC,passC),registeredC=await post(exportC);",`exportC=seed(schoolC,passC);
 for(const name of ['classes','subjects','classSubjects','terms','termStates','gradeLevels292','academicStages292'])if(!Array.isArray(exportC.database[name]))exportC.database[name]=[];
 exportC.database.settings.studyTypes250=[];for(const name of ['academicStructureAudit292','operationLedger'])if(!Array.isArray(exportC.database.v12[name]))exportC.database.v12[name]=[];
 const registeredC=await post(exportC);`);
replace(" // The third synthetic school reproduces the exact legacy-initialization failure.",` // Missing collection initialization keeps the original whole-array shape.
 const schoolMissing='SCH-MISS'+tag,passMissing='Synthetic-missing-463',registrationMissingPacket=seed(schoolMissing,passMissing),registrationMissing=await post(registrationMissingPacket);
 check(registrationMissing.roundtripVerified===true,'missing-stage legacy school registers normally');
 const missingLogin=await post(loginPacket(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-A')),missingLogin2=await post(loginPacket(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-B'));
 check(missingLogin.ok&&missingLogin2.ok,'missing-stage two installations authenticate');
 const missingBefore=copy(missingLogin.database),missingAfter=copy(missingBefore);require(path.join(raw,'academic-structure292-core.js')).init(missingAfter);missingAfter.settings.classCapacity=70;missingAfter.settings.allowWithoutBirthCertificate=true;
 const missingOperation=wire(D.diff(missingBefore,missingAfter),registrationMissing.revision,'settings','classCapacity');check(missingOperation.payload.changes.some(c=>c.path[0]==='academicStages292'&&Array.isArray(c.after)),'missing-stage operation preserves original whole-array bootstrap payload');
 const missingAuth=withGrant(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-A',missingLogin.managerCredential375),missingAuth2=withGrant(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-B',missingLogin2.managerCredential375),missingPush=await post({...missingAuth,action:'sync_push',operations:[missingOperation]});report.wholeArrayBootstrapResponse=copy(missingPush);save();
 check(missingPush.ok&&missingPush.acknowledgedOperationIds?.includes(missingOperation.operationId)&&missingPush.rejectedOperations.length===0,'whole-array bootstrap passes complete HTTP scope and guard without historical-selector500');
 const missingStatus=(await post({...missingAuth,action:'sync_status',operationIds:[missingOperation.operationId]})).operations[0];check(missingStatus.phase==='Applied'&&missingStatus.revision>registrationMissing.revision&&missingStatus.payloadHash===missingOperation.payloadHash,'whole-array bootstrap has matching durable Applied receipt');
 const missingPull=await post({...missingAuth2,action:'sync_pull',after:registrationMissing.revision}),missingSecond=D.apply(copy(missingBefore),missingPull.changes);assert.deepEqual(canonical(missingSecond.settings),canonical(missingAfter.settings));assert.deepEqual(canonical(missingSecond.academicStages292),canonical(missingAfter.academicStages292));check(true,'whole-array bootstrap downloads complete settings and stages to second installation');
 // An existing empty collection produces record selectors and the original domain rejection.
`);
const operationLine="  const operation=wire(copy(f.changes),revision,fixtureName==='policy_create'?'settings':fixtureName==='unit_create'?'inventoryUnits292':'inventoryCategories292',fixtureName==='policy_create'?'inventoryManagement292':fixtureName==='unit_create'?'UNIT463':'CAT463'),answer=await post({...auth,action:'sync_push',operations:[operation]});";
replace(operationLine,`  const operation=wire(copy(f.changes),revision,fixtureName==='policy_create'?'settings':fixtureName==='unit_create'?'inventoryUnits292':'inventoryCategories292',fixtureName==='policy_create'?'inventoryManagement292':fixtureName==='unit_create'?'UNIT463':'CAT463');
  if(fixtureName==='policy_create'){
   assert(!listeners().some(x=>x.LocalPort===baselinePort));baselineServer=cp.spawn(path.join(baselineBackend,'SchoolManagement.SyncApi.exe'),[],{cwd:baselineBackend,env:{...env,ASPNETCORE_URLS:'http://127.0.0.1:'+baselinePort},windowsHide:true,stdio:['ignore',baselineOut,baselineErr]});assert(baselineServer.pid);report.baselineInventoryPid=baselineServer.pid;
   let ready;for(let i=0;i<40;i++){try{ready=await post({action:'health'},oldApi);if(ready.ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}assert(ready?.ok);assert(listeners().some(x=>x.LocalPort===baselinePort&&x.OwningProcess===baselineServer.pid));
   const oldPolicy=await post({...auth,action:'sync_push',operations:[operation]},oldApi);report.oldPolicyResponse=copy(oldPolicy);save();check(oldPolicy.rejectedOperations?.some(x=>x.operationId===operation.operationId&&x.errorCode==='DOMAIN_GUARD_NOT_PORTED'),'retained old server rejects policy original with actual domain guard error');
   const failed=(await post({...auth,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(failed.phase==='Failed'&&failed.revision===0&&failed.payloadHash===operation.payloadHash,'old policy rejection is durably Failed with exact original ID/hash');
   assert(listeners().filter(x=>x.LocalPort===baselinePort).every(x=>x.OwningProcess===baselineServer.pid));baselineServer.kill();await new Promise(r=>{if(baselineServer.exitCode!==null||baselineServer.signalCode!==null)return r();baselineServer.once('exit',r);setTimeout(r,5000);});assert(baselineServer.exitCode!==null||baselineServer.signalCode!==null);assert(!listeners().some(x=>x.LocalPort===baselinePort));
  }
  const answer=await post({...auth,action:'sync_push',operations:[operation]});`);
fs.writeFileSync(file,s);console.log(JSON.stringify({r2CasesAdded:true,file}));
