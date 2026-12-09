'use strict';
// Real HTTP, loopback-only synthetic multipart fixture. No production data.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const F=require('./fixtures.cjs'),{N,D}=F;
const base='http://127.0.0.1:51461',schoolId='SCH-NOTIFYMP-'+crypto.randomBytes(3).toString('hex').toUpperCase();
const password='SyntheticMultipartOnly461!',token='SYNTHETIC-NOTIFICATION-MULTIPART-461-ONLY';
const out=path.join(F.root,'artifacts/SyncRepair461-20261027/TeacherNotifications');fs.mkdirSync(out,{recursive:true});
const events=[],canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function check(name,ok,detail){events.push({name,passed:!!ok,...(detail?{detail}:{})});console.log((ok?'PASS ':'FAIL ')+name);assert.ok(ok,name);}
async function post(route,body,headers={}){
 const response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)}),text=await response.text();
 let data;try{data=JSON.parse(text);}catch{throw Error('Non-JSON fixture '+response.status+': '+text.slice(0,150));}
 if(!response.ok||data.ok===false)throw Error('Synthetic API '+response.status+': '+JSON.stringify(data));return data;
}
const d=F.notificationDatabase(10);d.settings.schoolCode=schoolId;d.settings.schoolName='SYNTHETIC multipart notification clear fixture';
d.v12.tenant={schoolId,registered:true,revision:1};for(const user of d.users)user.password=password;
d.announcements=Array.from({length:24},(_,i)=>({id:'FUTURE-MP-'+i,yearId:'Y1',createdAt:'2026-12-01T00:00:00.000Z',title:'Synthetic future announcement '+i,body:'Complete body survives clear',proof:{index:i}}));
const input=F.clearInputFrom(d),auth={schoolId,username:d.users[0].username,password,token,installationId:'SYNTHETIC-NOTIFY-MULTIPART-461',deviceId:'SYNTHETIC-NOTIFY-MULTIPART-461',managerCredential375Version:1,passwordOnlyLogin461Version:1};
const changes=[...input.changes.filter(c=>c.path[0]==='announcements'),...input.changes.filter(c=>c.path[0]!=='announcements')];
function parts(label,source){
 const chunks=Array.from({length:Math.ceil(source.length/50)},(_,i)=>source.slice(i*50,(i+1)*50));
 return chunks.map((changes,index)=>{
  const payload={transactionId:'TX-NOTIFYMP461-'+label,partIndex:index,partCount:chunks.length,step:'Data',commit:index===chunks.length-1,changes},payloadJson=JSON.stringify(canonical(payload));
  return{operationId:'OP-20261027-NOTIFYMP461-'+label+'-'+index,entityType:'v12',entityId:'notificationClearedBefore312',action:'Update',payload,payloadJson,payloadHash:crypto.createHash('sha256').update(payloadJson).digest('hex'),baseRevision:1,createdAt:F.stamp};
 });
}
const push=op=>post('/api/sync',{...auth,action:'sync_push',operations:[op]});
async function statuses(ops){const result=await post('/api/sync',{...auth,action:'sync_status',operationIds:ops.map(o=>o.operationId)});return result.operations;}
async function pull(){
 let database=structuredClone(d),revision=1,all=[];
 for(let count=0;count<100;count++){
  const page=await post('/api/sync',{...auth,action:'sync_pull',after:revision});assert.ok(page.revision>=revision);database=D.apply(database,page.changes);all.push(...page.changes);revision=page.revision;
  if(!page.hasMore){assert.equal(revision,page.serverRevision);return{database,revision,changes:all};}
 }throw Error('Pull did not finish');
}
const ack=(result,op)=>(result.acknowledgedOperationIds||[]).includes(op.operationId);
(async()=>{
 const imported=await post('/api/internal/native-import',{format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:crypto.createHash('sha256').update(token).digest('hex')},database:d,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]},{'X-Bootstrap-Key':'SYNTHETIC-461-BOOTSTRAP-ONLY'});
 check('fresh isolated multipart school imported',imported.roundtripVerified===true&&imported.alreadyImported===false);
 check('multipart synthetic administrator logs in',(await post('/api/sync',{...auth,action:'account_login'})).ok===true);
 check('fixture genuinely requires multipart with original per-part limit',changes.length>50&&changes.slice(0,50).every(c=>c.path[0]==='announcements'),{changeCount:changes.length});
 const forged=structuredClone(changes),row=d.announcements[0];forged.push({path:['announcements',{id:row.id},'title'],beforeExists:true,before:row.title,afterExists:true,after:'Forged title'});
 const bad=parts('REJECTED',forged);
 for(const op of bad.slice(0,-1))check('malicious transaction part is only prepared '+op.payload.partIndex,ack(await push(op),op)&&(await statuses([op]))[0].phase==='Prepared');
 const badFinal=bad.at(-1),badResult=await push(badFinal),badReceipt=(await statuses([badFinal]))[0];
 check('assembled multipart title edit retains DOMAIN_GUARD_NOT_PORTED',!ack(badResult,badFinal)&&badReceipt.phase==='Failed'&&badReceipt.revision===0&&badReceipt.errorCode==='DOMAIN_GUARD_NOT_PORTED'&&badReceipt.payloadHash===badFinal.payloadHash,{phase:badReceipt.phase,errorCode:badReceipt.errorCode});
 const rejectedState=await pull();check('rejected assembled transaction has no business effects',rejectedState.changes.length===0&&rejectedState.database.settings.notificationClearedBefore312===undefined&&rejectedState.database.announcements.every(x=>!x.deletedAt));
 const valid=parts('VALID',changes);
 for(const op of valid.slice(0,-1)){
  const result=await push(op),receipt=(await statuses([op]))[0];
  check('valid announcement-only part is prepared without requiring absent final markers '+op.payload.partIndex,ack(result,op)&&receipt.phase==='Prepared'&&receipt.payloadHash===op.payloadHash);
  const fetched=await pull();check('prepared part makes no cutoff audit or tombstone visible '+op.payload.partIndex,fetched.changes.length===0&&fetched.database.settings.notificationClearedBefore312===undefined&&fetched.database.v12.operationLedger.length===0&&fetched.database.announcements.every(x=>!x.deletedAt));
 }
 const last=valid.at(-1),start=performance.now(),committed=await push(last),elapsed=performance.now()-start,receipts=await statuses(valid);
 check('complete valid multipart clear commits after rejected transaction',ack(committed,last)&&receipts.length===valid.length&&receipts.every(r=>r.phase==='Applied'&&r.revision>0&&r.payloadHash===valid.find(o=>o.operationId===r.operationId)?.payloadHash),{partCount:valid.length,changeCount:changes.length,commitMilliseconds:Math.round(elapsed)});
 const fetched=await pull(),state=fetched.database;
 check('pull confirms one cutoff and one audit after multipart commit',state.settings.notificationClearedBefore312===F.stamp&&state.v12.operationLedger.filter(r=>r.kind==='notificationLifecycle312'&&r.action==='clearAll').length===1);
 check('all future announcement bodies survive with correct tombstones',state.announcements.length===d.announcements.length&&state.announcements.every(row=>row.deletedAt===F.stamp&&row.deletedBy==='ADMIN'&&row.body==='Complete body survives clear'&&row.proof.index===Number(row.id.split('-').at(-1))&&!N.visible(state,row,state.users[0])));
 check('original past notices are retained without tombstone fan-out',state.v12.notifications.length===10&&state.v12.notifications.every(row=>!row.deletedAt&&!N.visible(state,row,state.users[0])));
 for(const op of valid)check('immutable multipart replay acknowledges part '+op.payload.partIndex,ack(await push(op),op));
 const replayReceipts=await statuses(valid);check('multipart replay preserves every original hash and receipt revision',replayReceipts.every(r=>{const old=receipts.find(x=>x.operationId===r.operationId);return r.phase==='Applied'&&r.revision===old.revision&&r.payloadHash===old.payloadHash;}));
 const tail=await post('/api/sync',{...auth,action:'sync_pull',after:fetched.revision});check('multipart replay adds no business changes or revision',tail.changes.length===0&&tail.serverRevision===fetched.revision);
 fs.writeFileSync(path.join(out,'notification-multipart-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-notification-multipart-http461',endpoint:base,schoolId,passed:events.length,failed:0,events},null,2));console.log('RESULT '+events.length+'/'+events.length+' '+schoolId);
})().catch(error=>{console.error(error.stack||error);fs.writeFileSync(path.join(out,'notification-multipart-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-notification-multipart-http461',endpoint:base,schoolId,error:String(error),events},null,2));process.exitCode=1;});
