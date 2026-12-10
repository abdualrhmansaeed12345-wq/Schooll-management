'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),F=require('../StaffSync509/fixture.cjs'),R=require('../RegistrationDiscount511/cases.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const bundle=require('../../Resources/Raw/local-business-rules512.js'),core=require('../../Resources/Raw/local-validation512-core.js').create({delta:D,rules:bundle});
const clone=structuredClone;
for(const item of R.cases())test('offline rule parity: '+item.name,()=>{
 const before=clone(item.input.before),after=clone(item.input.after),actor=clone(item.input.actor);
 if(item.accepted)assert.equal(core.assertTransition(before,after,actor).ok,true);else assert.throws(()=>core.assertTransition(before,after,actor),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');
 assert.deepEqual(before,item.input.before);assert.deepEqual(after,item.input.after);
});
for(const [name,load]of [
 ['administration, finance, buildings and activities',()=>require('../SyncAudit510/cases.cjs').cases()],
 ['registration and following receipts',()=>require('../RegistrationSync510/cases.cjs').cases()],
 ['registration financial integrity',()=>require('../RegistrationSync510/financial-cases.cjs').cases()]
])test('offline validation retains '+name,async t=>{
 for(const item of await load())await t.test(item.name,()=>{const {before,after,actor}=item.input;if(item.accepted)assert.equal(core.assertTransition(before,after,actor).ok,true);else assert.throws(()=>core.assertTransition(before,after,actor),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');});
});
function environment({native=true,swallow=false,writeFailure=false}={}){
 const listeners={},storage=new Map(),database=F.fixture({legacyAssignment:true});
 database._localSyncAck317={operations:[{operationId:'KEEP512',status:'Rejected',payload:{original:true},lastError:{code:'SYNTHETIC'}}]};
 database.settings.managerCredential375='SYNTHETIC-DEVICE-CREDENTIAL';database.settings.syncToken='SYNTHETIC-SCHOOL-TOKEN';
 let writes=0,rejected='';
 const context=vm.createContext({structuredClone,queueMicrotask:callback=>callback(),console,setTimeout,clearTimeout});context.window=context;context.globalThis=context;
 context.db=database;context.currentUser=database.users[0];context.__workspaceEpoch='WORK512';context.__schoolNativeHost=native;
 context.document={readyState:'complete',addEventListener:(name,callback)=>(listeners[name]??=[]).push(callback)};
 context.addEventListener=(name,callback)=>(listeners['window:'+name]??=[]).push(callback);
 context.SchoolSaveFeedback={rejected:message=>{rejected=message;}};
 context.SchoolPortalCore={isPortal:()=>false};context.SchoolDelta250=D;context.SchoolLocalBusinessRules512=bundle;
 context.v139NativeSaveDatabase403=value=>{context.SchoolLocalValidation512?.beforeWrite(value);if(writeFailure)return false;writes++;storage.set('db',clone(value));return true;};
 context.schoolV8Persist=function(){return context.v139NativeSaveDatabase403(context.db);};
 context.saveDb=function(reason){try{return context.schoolV8Persist(reason);}catch(error){if(!swallow)throw error;return false;}};
 for(const file of ['local-validation512-core.js','local-validation512.js'])vm.runInContext(fs.readFileSync(path.join(raw,file),'utf8'),context,{filename:file});
 return{context,original:clone(database),storage,get writes(){return writes;},get rejected(){return rejected;},fire(name){for(const callback of listeners[name]||[])callback({});}};
}
test('valid staff edit reaches the existing disk adapter once, with no transport request',()=>{
 const e=environment(),c=e.context;c.db.staff[0].name='Valid edit512';c.db.staff[0].fullName='Valid edit512';assert.equal(c.saveDb('تعديل الموظف'),true);assert.equal(e.writes,1);assert.equal(e.storage.get('db').staff[0].name,'Valid edit512');assert.deepEqual(c.db._localSyncAck317,e.original._localSyncAck317);
});
test('invalid financial rewrite is refused before disk; original queue and device credentials survive',()=>{
 const e=environment(),c=e.context,invoice=c.db.invoices[0];assert.ok(invoice);const original=clone(invoice);invoice.total+=1;
 assert.throws(()=>c.saveDb('تعديل فاتورة'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(e.writes,0);assert.deepEqual(invoice,original);assert.deepEqual(c.db._localSyncAck317,e.original._localSyncAck317);assert.equal(c.db.settings.managerCredential375,e.original.settings.managerCredential375);assert.equal(c.db.settings.syncToken,e.original.settings.syncToken);assert.ok(e.rejected);
});
test('a legacy wrapper cannot swallow validation then save or report success',()=>{
 const e=environment({swallow:true}),c=e.context;c.db.invoices[0].total+=1;assert.throws(()=>c.saveDb('تعديل'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(e.writes,0);assert.deepEqual(c.db.invoices,e.original.invoices);
});
test('a corrected retry retains its record ID and can save normally',()=>{
 const e=environment(),c=e.context;c.db.invoices[0].total+=1;assert.throws(()=>c.saveDb('مرفوض'));c.db.staff[0].jobTitle='Valid job512';assert.equal(c.saveDb('تصحيح مهنة'),true);assert.equal(e.writes,1);assert.equal(c.db.staff[0].id,'STAFF509');assert.deepEqual(c.db.invoices,e.original.invoices);
});
test('failed disk staging is not represented as a business rejection or a committed baseline',()=>{
 const e=environment({writeFailure:true}),c=e.context;c.db.staff[0].name='Unsaved local edit512';assert.equal(c.saveDb('تعديل موظف'),false);assert.equal(e.writes,0);assert.equal(e.rejected,'');assert.equal(c.db.staff[0].name,'Unsaved local edit512');
});
test('an unowned sync event preserves a legitimate subsequent staff edit and queue receipts',()=>{
 const e=environment(),c=e.context;c.db.staff[0].name='Verified server name512';e.fire('school-sync-applied');c.db.staff[0].jobTitle='Next local profession512';assert.equal(c.saveDb('تعديل مهنة'),true);assert.equal(e.writes,1);assert.deepEqual(c.db._localSyncAck317,e.original._localSyncAck317);
});
test('workspace replacement requires a lifecycle capture before any write',()=>{
 const e=environment(),c=e.context;c.db=clone(e.original);c.currentUser=c.db.users[0];c.__workspaceEpoch='OTHER512';assert.throws(()=>c.saveDb('غير جاهز'),error=>error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED');assert.equal(e.writes,0);e.fire('school:session');c.db.staff[0].jobTitle='After session512';assert.equal(c.saveDb('تعديل بعد الدخول'),true);assert.equal(e.writes,1);
});
test('local preferences and immutable queue originals do not become business deltas',()=>{
 const e=environment(),c=e.context;c.db.settings.syncUrl='https://synthetic512.invalid/api/sync';c.db._localSyncAck317.operations[0].retryCount=1;assert.equal(c.saveDb('إعداد الاتصال'),true);assert.equal(e.writes,1);assert.equal(c.db._localSyncAck317.operations[0].operationId,'KEEP512');assert.equal(c.db._localSyncAck317.operations[0].status,'Rejected');
});
test('a quarantined review workspace cannot save or resend original operations',()=>{
 const e=environment(),c=e.context;c.db._localSyncV2={quarantineReviewOnly512:true};const before=clone(c.db);assert.throws(()=>c.saveDb('تعديل من نسخة المراجعة'),error=>error.code==='QUARANTINE_READ_ONLY512');assert.equal(e.writes,0);assert.deepEqual(c.db,before);
});
test('packaged checks leave browser namespace, Date and user session untouched',()=>{
 const ctx=vm.createContext({structuredClone,queueMicrotask(){},console});ctx.window=ctx;ctx.globalThis=ctx;vm.runInContext('window.SchoolNativeApi337={privateMarker:true};window.currentUser={id:"HOST512"};window.savedDate=Date;',ctx);vm.runInContext(fs.readFileSync(path.join(raw,'local-business-rules512.js'),'utf8'),ctx);ctx.input=clone(R.cases()[1].input);vm.runInContext('SchoolLocalBusinessRules512.check(input);',ctx);assert.equal(ctx.SchoolNativeApi337.privateMarker,true);assert.equal(ctx.currentUser.id,'HOST512');assert.equal(vm.runInContext('savedDate===Date',ctx),true);
});
