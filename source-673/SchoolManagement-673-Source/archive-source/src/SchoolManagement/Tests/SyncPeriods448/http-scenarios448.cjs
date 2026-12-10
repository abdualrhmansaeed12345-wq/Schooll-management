'use strict';
// Real API registration, native validation, durable receipts, pulls and exact retries.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),vm=require('vm'),{createRequire}=require('module');
const root=path.resolve(__dirname,'../..'),work=path.join(root,'artifacts/SyncPeriods448-20261028'),ready=JSON.parse(fs.readFileSync(path.join(work,'FIXTURE_READY448.json'),'utf8'));
assert.equal(ready.syntheticOnly,true);assert.equal(ready.productionTouched,false);assert.equal(ready.apiPort,51848);assert.equal(ready.pgPort,55848);
const state=JSON.parse(fs.readFileSync(ready.stateFile,'utf8'));assert(state.ready&&!state.closed);
const H=require('./http-operations448.cjs'),D=require(path.join(root,'Resources/Raw/operation-delta250.js')),copy=x=>structuredClone(x),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const financeFile=path.join(root,'Resources/Raw/finance-core.js'),source=fs.readFileSync(financeFile,'utf8'),anchor='return {authorizeAccount,',moduleF={exports:{}};
assert.equal(source.split(anchor).length,2);assert.equal(sha(source),sha(fs.readFileSync(path.join(ready.backend,'BusinessRules/finance-core.js'),'utf8')));
vm.runInNewContext(source.replace(anchor,'return {init,authorizeAccount,'),{module:moduleF,exports:moduleF.exports,require:createRequire(financeFile),structuredClone,Date,console,Intl,setTimeout,clearTimeout},{filename:financeFile});const F=moduleF.exports;
const report={startedAtUtc:new Date().toISOString(),syntheticOnly:true,productionTouched:false,api:ready.api,backendDllSha256:ready.backendDllSha256,checks:[],requests:[],operations:[],success:false};
const output=path.join(ready.area,'HTTP_OPERATIONS448.json');assert(!fs.existsSync(output),'Previous run retained; use a reviewed new attempt if needed');const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
function check(condition,label){assert(condition,label);report.checks.push(label);save();console.log('PASS '+label);}
async function post(packet,label){const body=JSON.stringify(packet),start=performance.now(),response=await fetch(ready.api,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(60000)}),text=await response.text(),value=JSON.parse(text);report.requests.push({label,action:packet.action,http:response.status,ok:value.ok,code:value.code,elapsedMs:performance.now()-start,requestBytes:Buffer.byteLength(body),responseBytes:Buffer.byteLength(text),revision:value.revision,acknowledged:value.acknowledgedOperationIds?.length,rejected:value.rejectedOperations});save();return {http:response.status,...value};}
function user(id,username,password,role,staffId){const salt=crypto.randomBytes(16).toString('hex');return {id,username,name:'Synthetic '+role,role,active:true,passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false,...(role==='admin'?{isFullAdmin:true}:{staffId})};}
function seed(schoolId,password){const db=H.initialDb448();Object.assign(db.settings,{schoolCode:schoolId,schoolName:'Synthetic '+schoolId,schoolPhone:'555-448',baseCurrency:'YER',workspaceOfficialAuthenticated:true});db.users=[user('ADM','qaadmin448',password,'admin'),user('TEACHERUSER448','qateacher448',password+'-teacher','teacher','TEACHER1')];db.v12.tenant={schoolId,registered:false,revision:0};db.financialAccounts=[...(db.financialAccounts||[]),{id:'CASH448',name:'Synthetic cash',type:'cash',currency:'YER',active:true,openingBalance:0}];F.init(db);return db;}
const schoolA=ready.schoolId,schoolB='SCH-QAB448'+crypto.randomBytes(4).toString('hex').toUpperCase().replaceAll('0','A').replaceAll('1','B'),schoolC='SCH-QAC448'+crypto.randomBytes(4).toString('hex').toUpperCase().replaceAll('0','A').replaceAll('1','B');
const passA='Synthetic-A448-'+crypto.randomBytes(6).toString('hex'),passB='Synthetic-B448-'+crypto.randomBytes(6).toString('hex'),passC='Synthetic-C448-'+crypto.randomBytes(6).toString('hex');
function registration(id,password,database){return {action:'register_school',schoolId:id,token:crypto.randomBytes(32).toString('hex'),username:'qaadmin448',password,deviceId:'QA448-OWNER-'+id,installationId:'QA448-OWNER-'+id,schoolName:database.settings.schoolName,database};}
function login(id,password,device,username='qaadmin448'){return {action:'account_login',schoolId:id,username,password,installationId:device,deviceId:device,managerCredential375Version:1,passwordOnlyLogin461Version:1};}
function auth(id,password,device,grant){return {schoolId:id,username:'qaadmin448',password,installationId:device,deviceId:device,managerCredential375:grant};}
function wire(before,after,baseRevision,entityType='settings',entityId=''){const payload={changes:D.diff(before,after)},payloadJson=JSON.stringify(canonical(payload));assert(payload.changes.length>0);return {operationId:'OP-'+crypto.randomUUID(),entityType,entityId,action:entityType==='financialVouchers'?'Create':'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision};}
function metrics(db,id){const vouchers=(db.financialVouchers||[]).filter(x=>x.id===id),entries=(db.v12.journalEntries||[]).filter(x=>x.sourceType==='voucher'&&x.sourceId===id),lines=(db.v12.journalLines||[]).filter(x=>entries.some(j=>j.id===x.journalId));return {vouchers:vouchers.length,entries:entries.length,lines:lines.length,amount:vouchers.reduce((n,x)=>n+x.amount,0),debit:lines.reduce((n,x)=>n+Number(x.debit||0),0),credit:lines.reduce((n,x)=>n+Number(x.credit||0),0),cash:F.balance(db,'CASH448')};}
(async()=>{try{
 save();const dbA=seed(schoolA,passA),dbB=seed(schoolB,passB),dbC=H.currentSeventh448(seed(schoolC,passC));
 const regA=await post(registration(schoolA,passA,dbA),'register A'),regB=await post(registration(schoolB,passB,dbB),'register B'),regC=await post(registration(schoolC,passC,dbC),'register current timetable conflict school');
 check(regA.roundtripVerified===true&&regB.roundtripVerified===true&&regC.roundtripVerified===true,'three synthetic schools register through the real normal API');
 const la=await post(login(schoolA,passA,'QA448-A1'),'login A1'),la2=await post(login(schoolA,passA,'QA448-A2'),'login A2'),lb=await post(login(schoolB,passB,'QA448-B1'),'login B1'),lc=await post(login(schoolC,passC,'QA448-C1'),'login C1');
 check(la.ok&&la.database&&la.syncAuthorized&&la.passwordOnlyLogin461Version===1,'manager authenticates and downloads with school/username/password');
 check(la2.ok&&la2.managerCredential375!==la.managerCredential375,'second installation has a distinct authenticated grant');
 check(lb.ok&&lb.database.settings.schoolCode===schoolB&&la.database.settings.schoolCode===schoolA,'same usernames remain isolated between schools');
 const teacher=await post(login(schoolA,passA+'-teacher','QA448-TEACHER','qateacher448'),'teacher login');
 check(teacher.ok&&teacher.user?.role==='teacher'&&teacher.scoped===true,'teacher login receives an authorized scoped database');
 check((await post(login(schoolB,passA,'QA448-WRONG'),'wrong school password')).code==='LOGIN_FAILED','password from school A cannot open school B');
 const aa=auth(schoolA,passA,'QA448-A1',la.managerCredential375),aa2=auth(schoolA,passA,'QA448-A2',la2.managerCredential375),bb=auth(schoolB,passB,'QA448-B1',lb.managerCredential375),cc=auth(schoolC,passC,'QA448-C1',lc.managerCredential375);
 check((await post({...bb,action:'ping',managerCredential375:la.managerCredential375},'cross-school grant')).code==='SCHOOL_TOKEN_INVALID','a grant cannot cross the school boundary');
 let current=copy(la.database),revision=Number(regA.revision);const original=copy(current),otherClass=copy(current.classCurricula.filter(x=>x.classId==='C2')),accepted=[];
 async function commit(after,label,entityType='settings',entityId=''){
  const operation=wire(current,after,revision,entityType,entityId),before=copy(current);
  const pushed=await post({...aa,action:'sync_push',operations:[operation]},label+' push');check(pushed.ok&&pushed.rejectedOperations?.length===0&&pushed.acknowledgedOperationIds?.includes(operation.operationId),label+' receives a real server ACK');
  const status=await post({...aa,action:'sync_status',operationIds:[operation.operationId]},label+' status'),row=status.operations?.[0];check(row?.phase==='Applied'&&row.payloadHash===operation.payloadHash&&row.revision>revision,label+' retains exact hash and Applied revision');
  const pull=await post({...aa2,action:'sync_pull',after:revision},label+' second-device pull');assert(pull.ok);current=D.apply(before,pull.changes);revision=pull.revision;
  accepted.push(operation);report.operations.push({label,operationId:operation.operationId,payloadHash:operation.payloadHash,bytes:Buffer.byteLength(operation.payloadJson),changes:operation.payload.changes.map(x=>x.path),appliedRevision:row.revision});
  return operation;
 }
 await commit(await H.calendar448(current,6),'calendar8to6');
 check(current.settings.lessonCount===6&&current.v12.schoolCalendar.lessonsPerDay===6&&current.lessonPeriods.length===6,'six-period settings and times arrive consistently on the second installation');
 await commit(H.curriculum448(current),'curriculum after six-period change','classCurricula','C1');
 check(current.classCurricula.some(x=>x.classId==='C1'&&x.subjectId==='SUB1'&&Number(x.weeklyPeriods)===6),'class subjects synchronize after reducing the school to six periods');
 assert.deepEqual(current.classCurricula.filter(x=>x.classId==='C2'),otherClass);check(true,'an untouched class curriculum is preserved');
 await commit(await H.calendar448(current,8),'calendar6to8');
 check(current.lessonPeriods.length===8&&current.v12.schoolCalendar.lessonsPerDay===8,'returning to eight periods synchronizes correctly');
 await commit(H.curriculum448(current,[{subjectId:'SUB1',weeklyPeriods:8},{subjectId:'SUB2',weeklyPeriods:4}]),'curriculum after eight-period change','classCurricula','C1');
 await commit(await H.calendar448(current,6,{lessonMinutes:45,breakMinutes:0,dayStart:'08:00'}),'calendar six with45minutes and zero break');
 check(current.lessonPeriods.length===6&&current.lessonPeriods.every(x=>x.duration===45)&&current.lessonPeriods[0].start==='08:00'&&current.lessonPeriods[4].start===current.lessonPeriods[3].end,'configured duration, zero break and day start survive actual sync');
 await commit(H.curriculum448(current),'curriculum final six','classCurricula','C1');
 const bad=wire(current,{...copy(current),settings:{...current.settings,schoolPhone:'rejected-change'}},revision);bad.payload.changes[0].before='not-the-current-value';bad.payloadJson=JSON.stringify(canonical(bad.payload));bad.payloadHash=sha(bad.payloadJson);
 const good=wire(current,{...copy(current),settings:{...current.settings,schoolName:'Synthetic updated school448'}},revision);
 const mixed=await post({...aa,action:'sync_push',operations:[bad,good]},'rejected then independent operation');
 check(mixed.ok&&mixed.rejectedOperations.some(x=>x.operationId===bad.operationId)&&mixed.acknowledgedOperationIds.includes(good.operationId),'one rejected operation does not block an independent valid operation');
 const mixedStatus=await post({...aa,action:'sync_status',operationIds:[bad.operationId,good.operationId]},'mixed status'),rejected=mixedStatus.operations.find(x=>x.operationId===bad.operationId);
 check(rejected.phase==='Failed'&&rejected.revision===0&&rejected.payloadHash===bad.payloadHash,'rejected original has no false approval or altered payload');
 const mixedPull=await post({...aa2,action:'sync_pull',after:revision},'mixed pull');current=D.apply(current,mixedPull.changes);revision=mixedPull.revision;accepted.push(good);
 check(current.settings.schoolName==='Synthetic updated school448'&&current.settings.schoolPhone==='555-448','second installation receives only the accepted independent effect');
 const afterReceipt=copy(current),receipt=F.post(afterReceipt,afterReceipt.users[0],{id:'V-QA448-100',number:'R-QA448-100',type:'receipt',amount:100,accountId:'CASH448',method:'cash',date:'2026-10-28',currency:'YER',partyName:'Synthetic payer',description:'Calendar and route regression receipt'});
 await commit(afterReceipt,'receipt under updated calendar','financialVouchers',receipt.id);
 const expected={vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cash:100};assert.deepEqual(metrics(current,receipt.id),expected);check(true,'real receipt remains balanced with one financial effect after academic settings changes');
 const retry=await post({...aa,action:'sync_push',operations:accepted},'exact original batch retry');check(retry.ok&&retry.rejectedOperations.length===0&&accepted.every(x=>retry.acknowledgedOperationIds.includes(x.operationId)),'exact original academic and financial operations can be retried safely');
 const unchanged=await post({...aa2,action:'sync_pull',after:revision},'pull after retry');check(unchanged.revision===revision&&unchanged.changes.length===0,'retry produces no extra business revision or effect');
 const full=await post({...aa2,action:'sync_pull',after:regA.revision},'full reconstruction');assert.deepEqual(metrics(D.apply(copy(original),full.changes),receipt.id),expected);check(true,'complete reconstruction preserves receipt counts and amounts');
 const isolated=await post({...bb,action:'sync_pull',after:regB.revision},'other school unaffected');check(isolated.ok&&isolated.revision===regB.revision&&isolated.changes.length===0,'all academic and financial writes remain isolated from the other school');
 await assert.rejects(()=>H.calendar448(copy(lc.database),6));check(true,'UI prevents a calendar change that conflicts with a current seventh period');
 const scratch=copy(lc.database);scratch.timetable=[];const invalid=await H.calendar448(scratch,6);invalid.timetable=copy(lc.database.timetable);
 const conflict=wire(lc.database,invalid,regC.revision),denied=await post({...cc,action:'sync_push',operations:[conflict]},'server timetable guard');
 check(denied.ok&&denied.rejectedOperations?.some(x=>x.operationId===conflict.operationId)&&!denied.acknowledgedOperationIds?.includes(conflict.operationId),'server also rejects a forged change that bypasses the UI timetable guard');
 const intact=await post({...cc,action:'sync_pull',after:regC.revision},'current timetable remains');check(intact.revision===regC.revision&&intact.changes.length===0,'rejected conflict does not delete timetable rows or alter calendar data');
 fs.writeFileSync(path.join(ready.area,'ANDROID_SYNTHETIC_ACCOUNTS448.json'),JSON.stringify({syntheticOnly:true,schoolId:schoolA,schoolName:current.settings.schoolName,admin:{username:'qaadmin448',password:passA},teacher:{username:'qateacher448',password:passA+'-teacher'},localEndpoint:ready.localEndpoint,privateEndpoint:ready.privateEndpoint,authorityId:ready.authorityId,certificateSha256:ready.certificateSha256,expectedLessonCount:6,expectedLessonMinutes:45,expectedReceiptAmount:100},null,2),{flag:'wx'});
 report.success=true;report.finalRevision=revision;report.financialMetrics=expected;report.androidAccountsReady=true;
}catch(error){report.error=error.stack||error.message;process.exitCode=1;console.error(report.error);}finally{report.finishedAtUtc=new Date().toISOString();save();console.log(JSON.stringify({result:output,success:report.success,passed:report.checks.length,requests:report.requests.length,androidAccountsReady:report.androidAccountsReady,productionTouched:false}));}})();
