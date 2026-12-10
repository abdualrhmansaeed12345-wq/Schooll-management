'use strict';
const crypto=require('crypto'),assert=require('assert/strict'),A=require('../../Resources/Raw/accounting-v56-core.js');
module.exports=async function(h){
 const {copy,post,check}=h,evidence={ok:false,scenarios:[]},school=()=> 'SCH-QA504'+crypto.randomBytes(7).toString('hex').toUpperCase();
 async function scenario(name,fn){const row={name,ok:false};evidence.scenarios.push(row);await fn(row);row.ok=true;}
 await scenario('visible announcement read, dismissal, same original retry and private audience',async row=>{
  const F=require('../TeacherNotifications461/fixtures.cjs'),d=F.database();d.users=d.users.map(h.secure);
  const notice=(id,extra={})=>({id,title:'Synthetic announcement504',body:'Synthetic only',type:'تعميم',yearId:'Y1',createdBy:'ADMIN',createdAt:'2026-10-25T00:00:00Z',recipients:['TU1'],...extra});
  d.announcements=[notice('ANN504'),notice('PRIVATE504',{recipients:['TU3']}),notice('COLLISION504'),notice('FUTURE504',{scheduledAt:'2099-01-01T00:00:00Z'})];d.v12.notifications=[notice('PUBLIC504',{recipients:undefined,audience:'all'}),notice('COLLISION504',{recipients:['TU3']})];
  const auth=await h.imported(d,school()),device='SYNTHETIC-NOTICE504-'+auth.schoolId,teacher={schoolId:auth.schoolId,username:d.users[1].username,password:h.password,installationId:device,deviceId:device},login=await post({...teacher,action:'account_login',passwordOnlyLogin461Version:1,managerCredential375Version:1});check(login.ok,'Teacher authenticates own test device');
  const sub=await post({...teacher,action:'notifications_subscribe'});check(sub.ok&&!!sub.notificationSession?.token,'Authenticated notification subscription');
  const feed=await post({action:'notifications_poll',schoolId:auth.schoolId,userId:'TU1',installationId:device,notificationToken:sub.notificationSession.token});
  check(feed.ok&&feed.notifications.some(n=>n._readKey==='a:ANN504')&&feed.notifications.some(n=>n._readKey==='n:PUBLIC504'),'Actual feed contains addressed announcement and public notice');check(!feed.notifications.some(n=>['PRIVATE504','FUTURE504'].includes(n.id)),'Other-user and scheduled announcements remain hidden');
  const op=(type,key)=>({id:'P504-'+crypto.randomUUID(),userId:'TU1',type,createdAt:new Date().toISOString(),payload:{yearId:'Y1',keys:[key]}}),original=op('notice_read','a:ANN504'),wire=JSON.stringify(original),sync=operations=>post({...teacher,action:'portal_sync',operations,acknowledgmentOnly371:true});
  if(h.hasBaselineBackend){const old=await sync([original]);check(old.ok&&old.rejected?.some(x=>x.id===original.id&&x.code==='BUSINESS_RULE_REJECTED')&&!old.acknowledged.includes(original.id),'Accepted503 reproduces visible announcement receipt rejection');row.baselineRejected=true;await h.upgradeBackend();}
  const accepted=await sync([JSON.parse(wire)]);check(accepted.ok&&accepted.acknowledged.includes(original.id)&&accepted.rejected.length===0,'Same immutable announcement read accepted after update');
  const retry=await sync([JSON.parse(wire)]);check(retry.acknowledged.includes(original.id)&&retry.revision===accepted.revision&&JSON.stringify(original)===wire,'Retry keeps original bytes and revision');
  const legacy=op('notice_read','n:ANN504'),legacyResult=await sync([legacy]);check(legacyResult.ok&&legacyResult.acknowledged.includes(legacy.id),'Original legacy n: announcement operation resolves to authorized canonical receipt');
  const publicRead=op('notice_read','n:PUBLIC504'),dismiss=op('notice_dismiss','a:ANN504'),extraRead=op('notice_read','a:ANN504'),extraDismiss=op('notice_dismiss','a:ANN504');
  for(const next of [publicRead,dismiss,extraRead,extraDismiss]){const result=await sync([next]);check(result.ok&&result.acknowledged.includes(next.id)&&result.rejected.length===0,'Authorized '+next.type+' '+next.payload.keys[0]);}
  const visible=await post({...teacher,action:'portal_sync',operations:[]});check(visible.ok&&!visible.database.announcements?.some(n=>n.id==='PRIVATE504'),'Projection retains audience privacy');
  const second=await post({...auth.b,action:'pull'}),receipts=second.database.v12.readReceipts.filter(r=>r.userId==='TU1');check(receipts.length===2&&receipts.some(r=>r.noticeKey==='a:ANN504'&&r.dismissedAt),'Second administrator device sees exactly one durable receipt per source');
  for(const key of ['a:PRIVATE504','a:FUTURE504','a:MISSING504','n:PRIVATE504','n:COLLISION504']){const bad=op('notice_read',key),out=await sync([bad]);check(out.ok&&out.rejected.some(r=>r.id===bad.id)&&!out.acknowledged.includes(bad.id),'Unauthorized or colliding key rejected: '+key);}
  const final=await post({...auth.b,action:'pull'});check(JSON.stringify(final.database.announcements)===JSON.stringify(second.database.announcements),'Receipt operations preserve original announcements');
 });
 for(const kind of ['allocation','fx'])await scenario('financial '+kind+' original upload ACK retry second device and statements',async row=>{
  const C=require('../FinanceCorrection490/cases.cjs'),packet=C.build(kind),auth=await h.imported(copy(packet.before),school()),initial=await post({...auth.a,action:'pull'}),changes=h.D.diff(packet.before,packet.after),operations=h.wires(changes,initial.revision),wire=JSON.stringify(operations);
  for(let i=0;i<operations.length;i+=20){const out=await post({...auth.a,action:'sync_push',operations:operations.slice(i,i+20)});check(out.ok&&!(out.rejectedOperations||[]).length,kind+' original financial changes accepted');}
  const b=await post({...auth.b,action:'pull'});check(b.ok&&b.revision>initial.revision,kind+' second device receives revision');
  const expected=A.statements(packet.after,{to:'2026-12-31'}),actual=A.statements(b.database,{to:'2026-12-31'});for(const key of ['cash','inventory','totalAssets','liabilities','equity','difference'])check(actual[key]===expected[key],kind+' second device '+key);check(actual.totals.revenue===expected.totals.revenue&&actual.totals.expenses===expected.totals.expenses,kind+' profit statement matches source');
  const status=await post({...auth.a,action:'sync_status',operationIds:operations.map(x=>x.operationId)});check(status.ok&&status.operations.length===operations.length&&status.operations.every(x=>x.status==='Applied'),kind+' all original ACKs persisted');
  for(let i=0;i<operations.length;i+=20){const out=await post({...auth.a,action:'sync_push',operations:JSON.parse(wire).slice(i,i+20)});check(out.ok&&!(out.rejectedOperations||[]).length,kind+' exact retry accepted');}
  const last=await post({...auth.b,action:'pull'});check(last.revision===b.revision&&JSON.stringify(last.database.v12.journalEntries)===JSON.stringify(b.database.v12.journalEntries)&&JSON.stringify(last.database.v12.journalLines)===JSON.stringify(b.database.v12.journalLines),kind+' retry creates no duplicate financial effect');assert.equal(JSON.stringify(operations),wire);
 });
 evidence.ok=evidence.scenarios.every(x=>x.ok);return evidence;
};
