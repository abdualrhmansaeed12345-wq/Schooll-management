'use strict';
// This harness writes only to the explicit, synthetic local API fixture.
// It never reads or changes a real school, native device database, or public server.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const F=require('./fixtures.cjs');
const base='http://127.0.0.1:51461',schoolId='SCH-TEACHAB-'+crypto.randomBytes(3).toString('hex').toUpperCase(),password='SyntheticTeacherOnly461!',token='SYNTHETIC-TEACHER-TOKEN-461-ONLY',bootstrap='SYNTHETIC-461-BOOTSTRAP-ONLY';
const out=path.join(F.root,'artifacts','SyncRepair461-20261027','TeacherNotifications');fs.mkdirSync(out,{recursive:true});
const events=[];
function check(name,value,detail){events.push({name,passed:!!value,...(detail?{detail}:{})});console.log((value?'PASS ':'FAIL ')+name);assert.ok(value,name);}
async function post(route,body,headers={}){
 const response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)}),text=await response.text();let data;
 try{data=JSON.parse(text);}catch{throw Error('Non-JSON synthetic API response '+response.status+': '+text.slice(0,200));}
 if(!response.ok||data.ok===false)throw Error('Synthetic API '+response.status+': '+JSON.stringify(data));return data;
}
const d=F.database();d.settings.schoolCode=schoolId;d.settings.schoolName='SYNTHETIC teacher synchronization fixture 461';
d.v12.tenant={schoolId,registered:true,revision:1};for(const user of d.users)user.password=password;
d.v12.leaveRequests=[F.request({id:'REQ-HISTORIC-REJECTED-461',status:'مرفوض',createdAt:F.stamp,approvedBy:'ADMIN',approvedAt:F.stamp,clientRequestId:'P-HISTORIC-REJECTED-461'})];
const imported={format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:crypto.createHash('sha256').update(token).digest('hex')},database:d,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};
const credentials=(user,device)=>({schoolId,username:user.username,password,installationId:device,deviceId:device,managerCredential375Version:1,passwordOnlyLogin461Version:1});
const a=credentials(d.users[1],'SYNTHETIC-TEACH-461-A'),b=credentials(d.users[1],'SYNTHETIC-TEACH-461-B'),c=credentials(d.users[2],'SYNTHETIC-TEACH-461-C'),other=credentials(d.users[3],'SYNTHETIC-TEACH-461-D');
const op=(id,userId,staffId,date)=>F.operation({id:'P-'+id,userId,payload:F.request({id:'REQ-'+id,userId,staffId,from:date,to:date})});
const sync=(auth,operations=[],ack=true)=>post('/api/sync',{...auth,action:'portal_sync',operations,acknowledgmentOnly371:ack});
(async()=>{
 const importResult=await post('/api/internal/native-import',imported,{'X-Bootstrap-Key':bootstrap});check('isolated school import verified',importResult.ok===true&&(importResult.roundtripVerified||importResult.alreadyImported));
 for(const auth of [a,b,c,other]){const login=await post('/api/sync',{...auth,action:'account_login'});check('credential login for synthetic device '+auth.installationId,login.ok===true);}
 const rejection=await sync(a,[op('REJECTED-DAY-461','TU1','ST1','2026-10-27')]);check('HTTP refuses a second excuse after rejection on the same day',rejection.acknowledged.length===0&&rejection.rejected.length===1&&rejection.rejected[0].message.includes('سبق تقديم'));
 const independent=await sync(other,[op('OTHER-STAFF-461','TU3','ST2','2026-10-27')]);check('HTTP allows another teacher on the same day',independent.acknowledged.length===1&&independent.rejected.length===0);
 const twoAccounts=[op('RACE-A-461','TU1','ST1','2026-10-28'),op('RACE-C-461','TU2','ST1','2026-10-28')],responses=await Promise.all([sync(a,[twoAccounts[0]]),sync(c,[twoAccounts[1]])]);
 check('concurrent accounts for one employee commit exactly one date request',responses.reduce((n,x)=>n+x.acknowledged.length,0)===1&&responses.reduce((n,x)=>n+x.rejected.length,0)===1,{acknowledged:responses.flatMap(x=>x.acknowledged),rejected:responses.flatMap(x=>x.rejected.map(r=>({id:r.id,code:r.code})))});
 const win=responses.findIndex(x=>x.acknowledged.length===1),winAuth=win===0?a:c,winning=twoAccounts[win],beforeReplay=await sync(winAuth,[],false),replayed=await sync(winAuth,[winning]);
 check('actual HTTP receipt replay keeps the same revision',replayed.acknowledged.includes(winning.id)&&replayed.revision===beforeReplay.revision,{revision:replayed.revision});
 const sameAccountOps=[op('DEVICE-A-461','TU1','ST1','2026-10-29'),op('DEVICE-B-461','TU1','ST1','2026-10-29')],devices=await Promise.all([sync(a,[sameAccountOps[0]]),sync(b,[sameAccountOps[1]])]);
 check('concurrent devices for one account commit exactly one date request',devices.reduce((n,x)=>n+x.acknowledged.length,0)===1&&devices.reduce((n,x)=>n+x.rejected.length,0)===1);
 const later=op('UNRELATED-LATER-461','TU1','ST1','2026-10-30'),mixed=await sync(a,[op('MIXED-REJECT-461','TU1','ST1','2026-10-27'),later]);
 check('rejected portal operation does not block a subsequent unrelated date in its batch',mixed.rejected.length===1&&mixed.acknowledged.includes(later.id));
 for(const [auth,userId]of [[a,'TU1'],[c,'TU2'],[other,'TU3']]){
  const result=await sync(auth,[],false),rows=result.database?.v12?.leaveRequests;
  check('HTTP projection retains request privacy for '+userId,Array.isArray(rows)&&rows.every(r=>r.userId===userId),{ownRequestCount:rows?.length,revision:result.revision});
 }
 fs.writeFileSync(path.join(out,'teacher-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-teacher-http461',endpoint:base,schoolId,passed:events.filter(x=>x.passed).length,failed:events.filter(x=>!x.passed).length,events},null,2));
})().catch(error=>{console.error(error.stack||error);fs.writeFileSync(path.join(out,'teacher-http-'+schoolId+'.json'),JSON.stringify({format:'synthetic-teacher-http461',endpoint:base,schoolId,error:String(error),events},null,2));process.exitCode=1;});
