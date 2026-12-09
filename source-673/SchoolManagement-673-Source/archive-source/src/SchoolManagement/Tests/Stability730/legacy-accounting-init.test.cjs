'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture}=require('./cold-baseline-fixture.cjs');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const source=name=>fs.readFileSync(path.join(raw,name),'utf8'),index=source('index.html');
const Accounting=require(path.join(raw,'accounting-v56-core.js')),Ledger=require(path.join(raw,'ledger250-core.js'));
const D=require(path.join(raw,'operation-delta250.js')),rules=require(path.join(raw,'local-business-rules512.js'));
const clone=value=>JSON.parse(JSON.stringify(value));
function actual(marker){
 const start=index.lastIndexOf(marker);assert(start>=0,marker);let end=start;
 for(;;){end=index.indexOf('\n',end+1);if(end<0)end=index.length;const text=index.slice(start,end);
  try{new vm.Script('('+text+')');return text;}catch(error){if(end===index.length)throw error;}}
}
const ensureSource=actual('function ensureAccounting(');
function school(){return{settings:{schoolCode:'SCH-DOWNLOAD',schoolName:'Synthetic school724',baseCurrency:'YER'},
 users:[{id:'MANAGER724',username:'qa724manager',role:'admin',isFullAdmin:true,active:true}],students:[],v12:{operationLedger:[]}};}
function helper(database,cores={SchoolAccountingV56Core:Accounting,SchoolLedger250:Ledger}){
 const w={...cores,db:database};w.window=w;w.ensure=()=>{database.settings??={};database.v12??={};};
 const context=vm.createContext(w);vm.runInContext(ensureSource,context);return{w,run:()=>w.ensureAccounting()};
}
function canonical(before){const out=clone(before);Accounting.init(out);Ledger.init(out);return out;}
function checked(before,after){return rules.check({before:clone(before),after:clone(after),actor:before.users[0],
 changes:D.diff(before,after),compactValidation350:true,operationId:'SYNTHETIC-CHART730'});}

for(const initial of [undefined,null])test('the actual legacy startup helper initializes a '+String(initial)+' chart from the current authoritative cores',()=>{
 const before=school();if(initial===null)before.v12.accounts=null;
 const after=clone(before),expected=canonical(before);helper(after).run();
 assert.equal(after.v12.accounts.length,44);
 assert.equal(D.equal(after.v12.accounts,expected.v12.accounts),true);
 assert.equal(D.equal(after.v12.ledger250,expected.v12.ledger250),true);
 assert.equal(after.v12.accountConsolidationLog,undefined,'A fresh chart must not invent a legacy salary-account merge');
 assert.doesNotThrow(()=>checked(before,after),'The unchanged account guard must accept exact current initialization');
});

test('the inline helper preserves every existing custom and legacy account field, identity and ledger row',()=>{
 const db=school();Object.assign(db.v12,{
  accounts:[{id:'2101-SALARY',code:'2101',name:'Stored salary legacy name',type:'liability',active:false,system:false},
   {id:'CUSTOM-CASH730',code:'1101',name:'Stored custom cash',type:'asset',active:false,system:false,custom:'keep'},
   {id:'CUSTOM-CASH-DUP730',code:'1101',name:'Stored duplicate code pending review',type:'asset'}],
  journalEntries:[{id:'J730',status:'posted',description:'Keep original journal'}],
  journalLines:[{id:'L730',journalId:'J730',accountId:'2101-SALARY',credit:7}],
  ledger250:{version:2,analytics:[{id:'AN730',accountId:'CUSTOM-CASH730'}],periods:[{from:'2026-01-01',to:'2026-12-31',status:'closed'}]},
  accountConsolidationLog:[{kind:'existing evidence',rows:[]}],accountingReconciledAt:'2026-12-01T00:00:00Z'});
 const before=JSON.stringify(db),refs={...db.v12};let initialized=0;
 helper(db,{SchoolAccountingV56Core:{init(){initialized++;}},SchoolLedger250:{init(){initialized++;}}}).run();
 assert.equal(initialized,0);assert.equal(JSON.stringify(db),before);
 for(const [key,value]of Object.entries(refs))assert.equal(db.v12[key],value,key+' must retain its original identity');
 // The established later core migration is unchanged by this helper.
 const oldPath=canonical(JSON.parse(before)),newPath=canonical(db);
 for(const image of [oldPath,newPath])for(const entry of image.v12.accountConsolidationLog||[])if(entry.kind==='duplicate-code-merge')delete entry.at;
 assert.equal(D.equal(oldPath,newPath),true);
});

test('an existing empty chart stays owned by the existing current initialization path',()=>{
 const db=school(),chart=db.v12.accounts=[];let initialized=0;
 helper(db,{SchoolAccountingV56Core:{init(){initialized++;}},SchoolLedger250:{init(){initialized++;}}}).run();
 assert.equal(db.v12.accounts,chart);assert.equal(chart.length,0);assert.equal(initialized,0);
});

for(const missing of ['SchoolAccountingV56Core','SchoolLedger250'])test('missing '+missing+' cannot seed an incompatible chart and the same helper can retry after loading',()=>{
 const db=school(),cores={SchoolAccountingV56Core:Accounting,SchoolLedger250:Ledger};delete cores[missing];
 const h=helper(db,cores),before=JSON.stringify(db);
 assert.throws(h.run,error=>error.code==='ACCOUNTING_INITIALIZATION_PENDING730');
 assert.equal(JSON.stringify(db),before);
 h.w[missing]=missing==='SchoolAccountingV56Core'?Accounting:Ledger;h.run();
 assert.equal(db.v12.accounts.length,44);assert.doesNotThrow(()=>checked(school(),db));
});

test('the account guard still rejects arbitrary changes after valid fresh initialization',()=>{
 const before=school(),after=clone(before);helper(after).run();
 after.v12.accounts.find(row=>row.id==='1101-CASH').name='Unapproved renamed account730';
 assert.throws(()=>checked(before,after),/العمليات المحاسبية.*accounts/);
});

test('startup activation-request metadata saves through the real persister and unchanged validator after canonical fresh chart initialization',async t=>{
 const f=fixture(t),w=f.w,context=f.h.context;w.currentUser=f.db.users[0];
 const known=await f.api.prepareBaseline730(),baseline=f.L.stringify(known.database),queue=f.L.stringify(f.db._localSyncAck317);
 const errors=[],saves=[];w.schoolV8ApplyBrand=()=>{};w.schoolV8Toast=message=>errors.push(message);
 w.SchoolSaveFeedback={saved(){},rejected:message=>errors.push(message)};
 w.v139NativeSaveDatabase403=database=>{assert.equal(database,w.db);saves.push(f.L.stringify(database));return true;};
 Object.assign(w,{schoolV9License:null,btoa,atob,ensure:()=>{w.db.settings??={};w.db.v12??={};}});
 for(const name of ['record-ids302.js','accounting-v56-core.js','ledger250-core.js'])f.load(name);
 for(const marker of ['function schoolV8Now(','function schoolV8Array(','function schoolV8NextId(','function schoolV8Norm(',
  'function schoolV8UserName(','function schoolV8Role(','function schoolV8RoleLabel(','function schoolV8Audit(',
  'function schoolV8Persist(','function schoolV9WriteLicense(','function schoolV9SaveSharedState(','function ensureAccounting('])
  vm.runInContext(actual(marker),context,{filename:'index.html#'+marker.split('(')[0]});
 w.saveDb=w.schoolV8Persist;const validator=f.validator(input=>rules.check(input));
 await validator.prepareContext730();w.schoolV9BasePersist=w.schoolV8Persist;
 // The real legacy installer runs after the current cores load; the validator
 // already retained its before-image without an accounts collection.
 w.ensureAccounting();f.load('online-activation299.js');
 const code=w.SchoolOnlineActivation299.ensureRequestCode();
 assert.match(code,/^SREQ1\./);assert.equal(errors.length,0,errors.join('\n'));
 assert.equal(saves.length,1,'Activation metadata must reach native admission through the actual shared-state save path');
 assert.equal(w.db.v12.onlineActivation299.requestCode,code);assert.equal(w.db.v12.accounts.length,44);
 assert.equal(w.db.v6AuditLog.length,1);assert.equal(f.L.stringify(known.database),baseline);
 assert.equal(f.L.stringify(f.db._localSyncAck317),queue);assert.equal(w.__schoolNativeSaveAck,undefined);
 assert.equal(f.api.baseline(),known);assert.equal(validator.state().ready,true);
});
