'use strict';
// Integration fixture only: fixed loopback API and synthetic school prefix.
// No production database, deployed server or user credential is accessed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const F=require('./fixtures.cjs'),{N,D}=F;
const base='http://127.0.0.1:51461',schoolId='SCH-NOTIFYAB-'+crypto.randomBytes(3).toString('hex').toUpperCase();
const password='SyntheticNotificationsOnly461!',token='SYNTHETIC-NOTIFICATION-TOKEN-461-ONLY',bootstrap='SYNTHETIC-461-BOOTSTRAP-ONLY';
const out=path.join(F.root,'artifacts','SyncRepair461-20261027','TeacherNotifications');fs.mkdirSync(out,{recursive:true});
const events=[],canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function check(name,ok,detail){events.push({name,passed:!!ok,...(detail?{detail}:{})});console.log((ok?'PASS ':'FAIL ')+name);assert.ok(ok,name);}
async function raw(action,body,headers={}){
 const response=await fetch(base+action,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)}),text=await response.text();
 let data;try{data=JSON.parse(text);}catch{throw Error('Non-JSON local fixture response '+response.status+': '+text.slice(0,150));}return{status:response.status,data};
}
async function post(action,body,headers={}){
 const result=await raw(action,body,headers);if(result.status<200||result.status>=300||result.data.ok===false)throw Error('Synthetic API '+result.status+': '+JSON.stringify(result.data));return result.data;
}
const d=F.notificationDatabase(2000);d.settings.schoolCode=schoolId;d.settings.schoolName='SYNTHETIC notification clear fixture 461';
d.v12.tenant={schoolId,registered:true,revision:1};for(const user of d.users)user.password=password;
d.v12.notifications.push({id:'FUTURE-NOTICE',yearId:'Y1',createdAt:'2026-12-01T00:00:00.000Z',title:'Known future synthetic notice',body:'Known future exception',recipients:['ADMIN'],sourceType:'manual255'},
 {id:'SYSTEM-UPDATE',type:'appUpdate',createdAt:'2026-10-01T00:00:00.000Z',title:'Synthetic app update',body:'System message remains visible',recipients:['ADMIN']});
d.announcements.push({id:'FUTURE-ANNOUNCEMENT',yearId:'Y1',createdAt:'2026-12-01T00:00:00.000Z',title:'Known future synthetic announcement',body:'Known future announcement'});
const input=F.clearInputFrom(d),imported={format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:crypto.createHash('sha256').update(token).digest('hex')},database:d,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};
const auth=(user,device)=>({schoolId,username:user.username,password,token,installationId:device,deviceId:device,managerCredential375Version:1,passwordOnlyLogin461Version:1});
const admin=auth(d.users[0],'SYNTHETIC-NOTIFY-461-ADMIN'),teacher=auth(d.users[1],'SYNTHETIC-NOTIFY-461-TEACHER');
function operation(label,changes,baseRevision=1){
 const payload={changes},payloadJson=JSON.stringify(canonical(payload));
 return{operationId:'OP-20261027-NOTIFY461-'+label,entityType:'v12',entityId:'notificationClearedBefore312',action:'Update',payload,payloadJson,payloadHash:crypto.createHash('sha256').update(payloadJson).digest('hex'),baseRevision,createdAt:F.stamp};
}
const push=(credentials,op)=>post('/api/sync',{...credentials,action:'sync_push',operations:[op]});
async function status(op){const result=await post('/api/sync',{...admin,action:'sync_status',operationIds:[op.operationId]});return result.operations.find(r=>r.operationId===op.operationId);}
async function pull(after=1){
 let database=structuredClone(d),revision=after,iterations=0,all=[];
 do{
  const page=await post('/api/sync',{...admin,action:'sync_pull',after:revision});
  assert.ok(page.revision>=revision);database=D.apply(database,page.changes);all.push(...page.changes);revision=page.revision;
  if(!page.hasMore){assert.equal(revision,page.serverRevision);return{database,revision,changes:all};}
 }while(++iterations<100);
 throw Error('Synthetic pull did not reach server revision');
}
function acknowledged(result,op){return(result.acknowledgedOperationIds||[]).includes(op.operationId);}
(async()=>{
 const loaded=await post('/api/internal/native-import',imported,{'X-Bootstrap-Key':bootstrap});check('fresh isolated notification fixture imported',loaded.roundtripVerified===true&&loaded.alreadyImported===false);
 for(const credentials of [admin,teacher])check('synthetic credentials authenticate '+credentials.username,(await post('/api/sync',{...credentials,action:'account_login'})).ok===true);
 const arrival={id:'ARRIVED-DURING-CLEAR',yearId:'Y1',createdAt:new Date(Date.parse(F.stamp)+1).toISOString(),title:'Synthetic concurrent arrival',body:'Created after the captured cutoff',recipients:['ADMIN'],createdBy:'ADMIN',active:true,sourceType:'manual255'};
 const withArrival=structuredClone(d);withArrival.v12.notifications.push(arrival);
 const arrived=operation('ARRIVAL',D.diff(d,withArrival)),arrivalResult=await push(admin,arrived);check('a notice can arrive after the client captures its clear cutoff',acknowledged(arrivalResult,arrived));
 const illegal=operation('TEACHER',input.changes),denied=await raw('/api/sync',{...teacher,action:'sync_push',operations:[illegal]});
 check('real HTTP denies teacher school-wide clear',!acknowledged(denied.data,illegal)&&(denied.status===403||(denied.data.rejectedOperations||[]).length>0),{httpStatus:denied.status,code:denied.data.code||denied.data.errorCode||denied.data.rejectedOperations?.[0]?.code});
 const afterTeacher=await pull();check('denied teacher action stores no cutoff or clear audit',afterTeacher.database.settings.notificationClearedBefore312===undefined&&!afterTeacher.database.v12.operationLedger.some(r=>r.kind==='notificationLifecycle312'&&r.action==='clearAll'));
 const auditChange=changes=>changes.find(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger');
 const forged=[
  ['NO-AUDIT',changes=>changes.filter(c=>c!==auditChange(changes)),'DOMAIN_GUARD_NOT_PORTED'],
  ['BAD-ACTOR',changes=>{auditChange(changes).after.userId='TU1';return changes;}],
  ['BAD-CUTOFF',changes=>{auditChange(changes).after.after.cutoff='2026-10-28T00:00:00.000Z';return changes;}],
  ['BAD-SELECTED',changes=>{auditChange(changes).after.after.futureNotificationIds.push('n:N461-0');return changes;}],
  ['BAD-ROW',changes=>{changes.find(c=>c.path?.[0]==='v12'&&c.path[1]==='notifications'&&c.path[2]?.id==='FUTURE-NOTICE'&&c.path[3]==='deletedBy').after='TU1';return changes;}],
  ...['title','body'].map(field=>['ANNOUNCEMENT-'+field.toUpperCase(),changes=>{const row=d.announcements[0];changes.push({path:['announcements',{id:row.id},field],beforeExists:true,before:row[field],afterExists:true,after:'Forged '+field});return changes;},'DOMAIN_GUARD_NOT_PORTED']),
  ['ANNOUNCEMENT-CREATE',changes=>{changes.push({path:['announcements',{id:'FORGED-ANNOUNCEMENT'}],beforeExists:false,afterExists:true,after:{id:'FORGED-ANNOUNCEMENT',yearId:'Y1',createdAt:F.stamp,title:'Forged'}});return changes;},'DOMAIN_GUARD_NOT_PORTED'],
  ['ANNOUNCEMENT-DELETE',changes=>{const row=d.announcements[0];changes.push({path:['announcements',{id:row.id}],beforeExists:true,before:structuredClone(row),afterExists:false});return changes;},'DOMAIN_GUARD_NOT_PORTED']
 ];
 for(const [label,alter,expectedCode='BUSINESS_RULE_REJECTED']of forged){
  const op=operation(label,alter(structuredClone(input.changes))),result=await push(admin,op),receipt=await status(op);
  check('real HTTP rejects '+label,!acknowledged(result,op)&&receipt?.phase==='Failed'&&receipt.revision===0&&receipt.errorCode===expectedCode,receipt&&{phase:receipt.phase,revision:receipt.revision,errorCode:receipt.errorCode});
  check('rejected '+label+' preserves its original payload hash',receipt?.payloadHash===op.payloadHash);
 }
 const valid=operation('APPLIED',input.changes),start=performance.now(),result=await push(admin,valid),elapsed=performance.now()-start,receipt=await status(valid);
 check('true HTTP push commits valid administrator clear after rejected operations',acknowledged(result,valid)&&receipt?.phase==='Applied'&&receipt.revision>0&&receipt.payloadHash===valid.payloadHash,{revision:receipt?.revision,deltaChanges:input.changes.length,payloadBytes:Buffer.byteLength(valid.payloadJson),pushMilliseconds:Math.round(elapsed)});
 const fetched=await pull(),state=fetched.database,cutoff=state.settings.notificationClearedBefore312,rows=state.v12.notifications;
 check('pull confirms actual cutoff and one matching durable audit',cutoff===F.stamp&&state.v12.operationLedger.filter(r=>r.kind==='notificationLifecycle312'&&r.action==='clearAll').length===1&&state.v12.operationLedger.find(r=>r.kind==='notificationLifecycle312').after.cutoff===cutoff);
 check('clear preserves all source notification and announcement records',rows.length===d.v12.notifications.length+1&&state.announcements.length===d.announcements.length);
 check('ordinary notices remain unchanged and hidden by the cutoff',rows.filter(r=>r.id.startsWith('N461-')).every(r=>!r.deletedAt&&!N.visible(state,r,state.users[0])));
 check('known future exceptions are tombstoned and audited',rows.find(r=>r.id==='FUTURE-NOTICE').deletedAt===cutoff&&state.announcements.find(r=>r.id==='FUTURE-ANNOUNCEMENT').deletedAt===cutoff);
 check('concurrent notice and app update remain visible',N.visible(state,rows.find(r=>r.id===arrival.id),state.users[0])&&N.visible(state,rows.find(r=>r.id==='SYSTEM-UPDATE'),state.users[0]));
 const replay=await push(admin,valid),second=await status(valid);check('immutable clear replay returns the same committed revision',acknowledged(replay,valid)&&second.phase==='Applied'&&second.revision===receipt.revision&&second.payloadHash===valid.payloadHash);
 const tail=await post('/api/sync',{...admin,action:'sync_pull',after:fetched.revision});check('replay creates no second audit or server delta',tail.changes.length===0&&tail.serverRevision===fetched.revision);
 fs.writeFileSync(path.join(out,'notification-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-notification-http461',endpoint:base,schoolId,passed:events.filter(x=>x.passed).length,failed:events.filter(x=>!x.passed).length,events},null,2));
 console.log('RESULT '+events.length+'/'+events.length+' '+schoolId);
})().catch(error=>{console.error(error.stack||error);fs.writeFileSync(path.join(out,'notification-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-notification-http461',endpoint:base,schoolId,error:String(error),events},null,2));process.exitCode=1;});
