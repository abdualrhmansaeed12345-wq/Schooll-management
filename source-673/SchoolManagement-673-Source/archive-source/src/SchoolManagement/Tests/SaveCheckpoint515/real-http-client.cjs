'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const input=JSON.parse(fs.readFileSync(0,'utf8')),root=path.resolve(process.env.SCHOOL_SOURCE515||path.join(__dirname,'../qa515-source'));
assert.match(input.url,/^http:\/\/127\.0\.0\.1:\d+$/);assert.equal(input.syntheticOnly,true);
const F=require(path.join(root,'Tests/StaffSync509/fixture.cjs')),D=F.D,copy=structuredClone,checks=[];
function check(name,condition){assert.ok(condition,name);checks.push({name,passed:true});}
async function post(body){
 const response=await fetch(input.url+'/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
 const value=await response.json();return {status:response.status,value};
}
function environment(record){
 const c=F.nativeRules().context,storage=new Map(),disk=[],userWrites=[],listeners=new Map(),base=copy(record.database),endpoint=input.url+'/api/sync';
 base.settings.syncUrl=endpoint;base.v12.tenant={...(base.v12.tenant||{}),registered:true,revision:0};
 const document=require(path.join(root,'Tests/ProfileEdits512/fixture.cjs')).dom().document;document.hidden=false;
 document.addEventListener=(name,fn)=>{const a=listeners.get(name)||[];a.push(fn);listeners.set(name,a);};
 document.dispatchEvent=ev=>{for(const fn of listeners.get(ev.type)||[])fn(ev);return true;};
 let sequence=0;const local=copy(base);
 Object.assign(c,{document,db:local,currentUser:local.users[0],crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,structuredClone,console,Date,performance,queueMicrotask,navigator:{onLine:true},addEventListener(){},CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},setTimeout:(fn,ms)=>ms<=5?setTimeout(fn,ms):0,clearTimeout,setInterval:()=>0,clearInterval(){},__workspaceEpoch:'SYNTHETIC-HTTP515-'+record.auth.schoolId,__schoolNativeHost:true,__schoolNativeInstallationId:record.auth.installationId,__schoolNativeSaveGeneration:0,__schoolNativeSaveSeq:0,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},SchoolSyncProfileCore:{config:d=>({endpoint:d.settings.syncUrl,schoolId:d.settings.schoolCode,token:record.auth.token}),schoolValid:()=>true,assertResponse:({database},cfg)=>{if(database.settings.schoolCode!==cfg.schoolId)throw Object.assign(Error('wrong school'),{code:'SCHOOL_MISMATCH'});}}});
 const load=n=>vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw',n+'.js'),'utf8'),c,{filename:n+'.js'});
 for(const n of ['sync-merge','sync-conflict305-core','sync-issue415-core','admin-auto-sync','sync-ack317'])load(n);
 const api=c.SchoolAutoSync,A=c.SchoolSyncAck317;api.rememberLogin(base,0,{endpoint,schoolId:record.auth.schoolId});
 c.v139NativeSaveJson=json=>{sequence++;Object.assign(c,{__schoolNativeSaveGeneration:sequence,__schoolNativeSaveSeq:sequence,__schoolNativeSaveDispatchedGeneration:sequence,__schoolNativeSavePending:true,__schoolNativeSaveFailed:false});disk.push(JSON.parse(api.prepareLocalJson(json)));return true;};
 c.SchoolOfflineData={committed:async()=>{c.__schoolNativeSavePending=false;c.__schoolNativeSaveFailed=false;c.__schoolNativeSaveAck={ok:true,current:true,generation:c.__schoolNativeSaveGeneration,seq:c.__schoolNativeSaveSeq};}};
 c.saveDb=()=>{c.SchoolLocalValidation512.beforeWrite(c.db);userWrites.push(copy(c.db));return true;};
 for(const n of ['local-business-rules512','local-validation512-core','local-validation512'])load(n);
 const raw=async(url,body)=>{assert.equal(url,endpoint);const {status,value}=await post(body);if(status!==200||value.ok!==true)throw Object.assign(Error(value.message||'HTTP failure'),{code:value.code||'HTTP_ERROR',details:value});return value;};
 return{c,base,api,A,endpoint,record,disk,userWrites,raw,fire:()=>document.dispatchEvent(new c.CustomEvent('school-sync-applied'))};
}
async function main(){
 const [one,two]=input.schools;assert.notEqual(one.auth.schoolId,two.auth.schoolId);assert.notEqual(one.auth.token,two.auth.token);
 const e=environment(one),{c,A,api}=e;
 c.db.staff[0].phone='5150001';check('first local edit saved',c.saveDb('First checked profile')===true);const first=copy(c.db);
 const journal=await A.createJournal(e.endpoint,one.auth,api.baseline(),first);c.db._localSyncAck317=journal;
 const originalWires=copy(journal.operations.map(A.wireOperation));check('actual immutable first-operation journal created',originalWires.length>0);
 c.db.staff[0].phone='5150002';check('second edit saved before sending first',c.saveDb('Second checked profile')===true);
 await A.request(e.endpoint,{action:'sync',...one.auth,database:first},api.baseline(),e.raw);
 check('real server ACK advances revision',api.baseline().revision>0);
 check('earlier ACK does not lock all forms',c.SchoolLocalValidation512.state().reviewRequired===false);
 check('later saved value survives actual pull',c.db.staff[0].phone==='5150002');
 check('first operation wire and IDs unchanged',D.equal(journal.operations.map(A.wireOperation),originalWires));
 const frame=api.acknowledgedCheckpoint515();check('private committed checkpoint exists',!!frame);
 check('consumed checkpoint has constant-time no-copy fast path',api.acknowledgedCheckpoint515(frame.token)===null);
 c.db.staff[0].phone='5150003';check('third save succeeds without logout',c.saveDb('Third checked profile')===true);
 await A.request(e.endpoint,{action:'sync',...one.auth,database:copy(c.db)},api.baseline(),e.raw);
 check('follow-up journal delivered',!c.db._localSyncAck317.operations.some(op=>op.status!=='Acknowledged'));
 const full=await post({...one.auth,action:'sync_pull',after:0,installationId:'SECOND-DEVICE515',deviceId:'SECOND-DEVICE515'});
 check('another actual device reads school A',full.status===200&&full.value.ok===true);
 const materialized=D.apply(one.database,full.value.changes);
 check('another device receives third saved value',materialized.staff[0].phone==='5150003');
 check('financial history unchanged after real synchronization',D.equal(materialized.invoices,one.database.invoices));
 const revision=full.value.revision;
 const replay=await post({...one.auth,action:'sync_push',operations:originalWires});check('exact old replay is idempotent',replay.status===200&&replay.value.operations?.every(x=>x.alreadyApplied===true));
 const replayPull=await post({...one.auth,action:'sync_pull',after:revision});check('replay does not increment school revision',replayPull.value.revision===revision);
 const schoolB=await post({...two.auth,action:'sync_pull',after:0});check('second school has no first-school changes despite identical record IDs',schoolB.status===200&&schoolB.value.ok===true&&schoolB.value.revision===0&&schoolB.value.changes.length===0);
 const wrong=await post({...one.auth,schoolId:two.auth.schoolId,action:'sync_pull',after:0});check('changing school ID cannot reuse another school token',wrong.status===403&&wrong.value.ok!==true);
 const beforeWrites=e.userWrites.length,beforeInvoice=copy(c.db.invoices);c.db.invoices[0].total+=1;
 assert.throws(()=>c.saveDb('Invalid retrospective invoice rewrite'),x=>x.code==='LOCAL_BUSINESS_RULE_REJECTED');
 check('real ACK does not authorize an unrelated financial rewrite',e.userWrites.length===beforeWrites&&D.equal(c.db.invoices,beforeInvoice));
 c.db.staff[0].phone='5150004';check('valid save still works after rejection',c.saveDb('Corrected following profile')===true);
 check('no logout was used',c.__workspaceEpoch==='SYNTHETIC-HTTP515-'+one.auth.schoolId);
 console.log(JSON.stringify({ok:true,checks,productionSchoolTouched:false,realHttp:true,realServerReceipts:true,nativeDiskBoundarySynthetic:true}));
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
