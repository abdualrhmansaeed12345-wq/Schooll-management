'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture}=require('./cold-baseline-fixture.cjs');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const HISTORY_ROWS=8193;

function actual(marker){
 const start=index.lastIndexOf(marker);assert(start>=0,marker);let end=start;
 for(;;){end=index.indexOf('\n',end+1);if(end<0)end=index.length;const text=index.slice(start,end);
  try{new vm.Script('('+text+')');return text;}catch(error){if(end===index.length)throw error;}}
}

async function activation(t,{lateAccounting=true,role='admin'}={}){
 // Actual lazy record/media, delta, Worker and baseline runtimes; native IO is
 // the independent test oracle. A fail-fast probe represents the string-size
 // limit without constructing a gigabyte-sized JavaScript string.
 const f=fixture(t,{count:HISTORY_ROWS}),w=f.w,context=f.h.context;
 w.currentUser=f.db.users[0];w.currentUser.role=role;
 const known=await f.api.prepareBaseline730();
 const before={baseline:f.L.stringify(known.database),queue:f.L.stringify(f.db._localSyncAck317),
  history:f.L.stringify(f.db.monthlyAssessments)};
 const errors=[],logs=[],saves=[];
 w.console={...console,error:(...args)=>logs.push(args)};
 w.schoolV8ApplyBrand=()=>{};w.schoolV8Toast=message=>errors.push(message);
 w.SchoolSaveFeedback={saved(){},rejected:message=>errors.push(message)};
 w.v139NativeSaveDatabase403=database=>{assert.equal(database,w.db);saves.push(f.L.stringify(database));return true;};
 Object.assign(w,{schoolV9License:null,btoa,atob,ensure:()=>{w.db.settings??={};w.db.v12??={};}});
 for(const name of ['record-ids302.js','accounting-v56-core.js','ledger250-core.js'])f.load(name);
 for(const marker of ['function schoolV8Now(','function schoolV8Array(','function schoolV8NextId(','function schoolV8Norm(',
  'function schoolV8UserName(','function schoolV8Role(','function schoolV8RoleLabel(','function schoolV8Audit(',
  'function schoolV8Persist(','function schoolV9WriteLicense(','function schoolV9SaveSharedState(','function ensureAccounting('])
  vm.runInContext(actual(marker),context,{filename:'index.html#'+marker.split('(')[0]});
 if(!lateAccounting)w.ensureAccounting();
 w.saveDb=w.schoolV8Persist;
 // The real browser bundle must run inside this VM: requiring it in Node's
 // global realm would omit the host's actual native-lazy capability.
 f.load('local-business-rules512.js');
 const productionCheck=w.SchoolLocalBusinessRules512.check;
 const validator=f.validator(input=>productionCheck(input));
 await validator.prepareContext730();w.schoolV9BasePersist=w.schoolV8Persist;
 if(lateAccounting)w.ensureAccounting();
 f.load('online-activation299.js');
 assert.equal(w.db.monthlyAssessments.length,HISTORY_ROWS);
 assert.equal(f.R.isArray(w.db.monthlyAssessments),true);
 assert(f.h.bodies.size>0,'The historical record fixture must include real native media references');
 assert.equal(w.schoolV9BasePersist.__localValidation512,true,'The captured legacy persister must retain its real guard');
 vm.runInContext(`
  window.__activationWholeSchoolCopies730=[];
  window.__activationOriginalStringify730=JSON.stringify;
  JSON.stringify=function(value,...args){
   if(value&&SchoolLazyRecords725.isArray(value.monthlyAssessments)){
    const error=new RangeError('Unbounded whole-school JSON serialization during activation metadata save');
    window.__activationWholeSchoolCopies730.push(error.stack);
    throw error;
   }
   return window.__activationOriginalStringify730.call(JSON,value,...args);
  };
 `,context,{filename:'activation-whole-school-probe730.js'});
 t.after(()=>vm.runInContext('JSON.stringify=window.__activationOriginalStringify730;',context));
 const noHistoricalTraversal=()=>{
  assert.equal(w.__activationWholeSchoolCopies730.length,0,w.__activationWholeSchoolCopies730.join('\n'));
  assert.equal(f.reads.mainPages,0,'Activation metadata must not hydrate unchanged history on the UI thread');
  assert.equal(f.reads.bodies,0,'Activation metadata must not materialize unrelated historical attachments');
 };
 const preserved=()=>{
  assert.equal(f.L.stringify(known.database),before.baseline,'The accepted baseline must remain unchanged');
  assert.equal(f.L.stringify(w.db._localSyncAck317),before.queue,'Activation must not acknowledge or replace queued operations');
  assert.equal(f.L.stringify(w.db.monthlyAssessments),before.history,'Every historical page identity must be retained');
  assert.equal(w.__schoolNativeSaveAck,undefined,'Native admission is not a durable save or server ACK');
  assert.equal(f.api.baseline(),known);
 };
 f.reset();
 return{...f,known,validator,errors,logs,saves,noHistoricalTraversal,preserved};
}

for(const lateAccounting of [false,true])test('guarded native activation metadata save preserves lazy history with accounting initialized '+(lateAccounting?'after':'before')+' validator preparation',async t=>{
 const f=await activation(t,{lateAccounting}),code=f.w.SchoolOnlineActivation299.ensureRequestCode();
 f.noHistoricalTraversal();
 assert.match(code,/^SREQ1\./);assert.deepEqual(f.errors,[]);assert.deepEqual(f.logs,[]);
 assert.equal(f.saves.length,1,'The genuine shared-state persister must admit the validated metadata to native save');
 assert.equal(f.w.db.v12.onlineActivation299.requestCode,code);
 assert.equal(f.w.db.v12.accounts.length,44);assert.equal(f.w.db.v6AuditLog.length,1);
 assert.equal(f.validator.state().ready,true);f.preserved();
});

test('activation metadata cannot smuggle an unapproved account edit past the real validator',async t=>{
 const f=await activation(t,{lateAccounting:false}),w=f.w;
 const account=w.db.v12.accounts.find(row=>row.id==='1101-CASH'),original=account.name;
 account.name='Unapproved activation account edit730';
 w.SchoolOnlineActivation299.ensureRequestCode();
 f.noHistoricalTraversal();
 assert.equal(f.saves.length,0,'An invalid business change must be rejected before native admission');
 assert(f.errors.some(message=>/العمليات المحاسبية.*accounts/.test(message)),f.errors.join('\n'));
 assert.equal(w.db.v12.accounts.find(row=>row.id==='1101-CASH').name,original,'Rejected account edits must roll back');
 f.preserved();
});

function addAsset(f,changes={}){
 return f.w.SchoolAccountingV56Core.saveAsset(f.w.db,f.w.currentUser,{
  name:'Synthetic classroom asset730',code:'SYNTHETIC-ASSET730',cost:1200,salvageValue:20,
  usefulLifeMonths:60,acquisitionDate:'2026-01-15',currency:'USD',exchangeRate:250,
  location:'Synthetic classroom',...changes});
}

async function savedAsset(t){
 const f=await activation(t,{lateAccounting:false}),asset=addAsset(f);
 f.w.SchoolOnlineActivation299.ensureRequestCode();
 f.noHistoricalTraversal();assert.deepEqual(f.errors,[]);assert.deepEqual(f.logs,[]);
 assert.equal(f.saves.length,1,'The genuine accounting core asset must pass the generated asset guard');
 f.preserved();f.reset();
 return{f,id:asset.id,original:f.L.cloneJson(asset)};
}

test('actual asset addition and update retain native history and the original financial calculations',async t=>{
 const {f,id,original}=await savedAsset(t),w=f.w;
 assert.equal(original.baseCost,300000);assert.equal(original.baseSalvageValue,5000);
 const updated=w.SchoolAccountingV56Core.saveAsset(w.db,w.currentUser,{
  ...original,id,name:'Updated synthetic asset730',cost:1600,exchangeRate:275});
 assert.equal(w.schoolV9SaveSharedState('تحديث حالة التفعيل عبر الإنترنت'),true);
 f.noHistoricalTraversal();assert.deepEqual(f.errors,[]);assert.deepEqual(f.logs,[]);
 assert.equal(f.saves.length,2);assert.equal(updated.baseCost,440000);assert.equal(updated.baseSalvageValue,5500);
 for(const field of ['id','createdAt','createdBy'])assert.equal(updated[field],original[field]);
 assert.equal(w.db.schoolAssets.length,1);f.preserved();
});

test('activation metadata does not grant a nonmanager permission to add a school asset',async t=>{
 const f=await activation(t,{lateAccounting:false,role:'teacher'}),w=f.w;
 addAsset(f);w.SchoolOnlineActivation299.ensureRequestCode();
 f.noHistoricalTraversal();assert.equal(f.saves.length,0);
 assert(f.errors.some(message=>/مدير النظام العام فقط/.test(message)),f.errors.join('\n'));
 assert.equal(w.db.schoolAssets.length,0,'The unauthorized asset must roll back');f.preserved();
});

const rejectedAssetChanges=[
 ['deletion',rows=>rows.splice(0,1),/حذف أصل المدرسة/],
 ['duplicate identity',rows=>rows.push({...rows[0]}),/معرف أصل المدرسة مكرر/],
 ['historical creator',rows=>{rows[0].createdBy='OTHER-SYNTHETIC-USER730';},/هوية أصل المدرسة التاريخية ثابتة/],
 ['converted cost',rows=>{rows[0].baseCost=1;},/احتساب التكلفة والعملة والإهلاك/],
 ['converted salvage value',rows=>{rows[0].baseSalvageValue=1;},/احتساب التكلفة والعملة والإهلاك/],
 ['exchange rate',rows=>{rows[0].exchangeRate=0;},/سعر صرف الأصل/],
 ['useful life',rows=>{rows[0].usefulLifeMonths=0;},/العمر الإنتاجي/],
];
for(const [name,mutate,message]of rejectedAssetChanges)test('guarded activation metadata rejects asset '+name+' without traversing unrelated native history',async t=>{
 const {f}=await savedAsset(t),w=f.w,before=f.L.stringify(w.db.schoolAssets);
 mutate(w.db.schoolAssets);
 assert.throws(()=>w.schoolV9SaveSharedState('تحديث حالة التفعيل عبر الإنترنت'),message);
 f.noHistoricalTraversal();assert.equal(f.saves.length,1,'Rejected changes must not reach another native admission');
 assert.equal(f.L.stringify(w.db.schoolAssets),before,'The rejected asset mutation must roll back exactly');
 f.preserved();
});
