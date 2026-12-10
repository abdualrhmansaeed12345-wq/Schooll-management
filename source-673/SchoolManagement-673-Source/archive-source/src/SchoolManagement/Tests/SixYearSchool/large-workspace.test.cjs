'use strict';
// Match the declarations hoisted by the full production coordinator. These
// are exact source slices, including the Worker's legacy baseline verifier.
function signatureDeclarations730(source){
 return ['signatureV249','legacySignature','verifyBaselineWorker730'].map(name=>{
  const start=source.indexOf('function '+name+'(');if(start<0)throw Error('Production signature dependency was not found: '+name);let end=start;
  for(;;){end=source.indexOf('\n',end+1);if(end<0)end=source.length;const exact=source.slice(start,end);
   try{new vm.Script('('+exact+')');return exact;}catch(error){if(end===source.length)throw error;}}
 }).join('\n');
}
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture,harness}=require('../ProfileEdits512/fixture.cjs');
const html=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/index.html'),'utf8');
const storageSource=html.match(/<script id="school-v139-native-storage">([\s\S]*?)<\/script>/)[1];

function nativeStorage(){
 const callbacks=[],prepared=[],sent=[];
 const document={readyState:'loading',addEventListener:(name,fn)=>{assert.equal(name,'DOMContentLoaded');callbacks.push(fn);}};
 const w={__schoolNativeHost:true,__schoolBackgroundProtocol368:1,db:{settings:{},students:[{id:'S1'}]},schoolAppNavigate:cmd=>sent.push(cmd)};
 const context={window:w,document,console,setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder,btoa,atob,Uint8Array,performance};
 vm.runInNewContext(storageSource,context);
 function ready(){
  document.readyState='interactive';
  w.SchoolBackgroundSync349={planningAvailable368:()=>true};
  w.SchoolAutoSync={prepareLocalDatabase403:async(data,gen,receive)=>{
   prepared.push([gen,data.students.length]);
   receive({payload:'test-packet',characters:11,proof:{hash:'unit-test'}});
  }};
  callbacks.forEach(fn=>fn());
 }
 return {w,document,callbacks,ready,prepared,sent};
}

test('native startup coalesces early saves until the packaged worker is ready',async()=>{
 const {w,callbacks,ready,prepared,sent}=nativeStorage();
 w.v139NativeSaveDatabase403(w.db);
 assert.equal(w.v139FlushNativeSave(true),true);
 w.db.students.push({id:'S2'});
 w.v139NativeSaveDatabase403(w.db);
 assert.equal(w.v139FlushNativeSave(true),true);
 assert.equal(callbacks.length,1);
 assert.equal(w.__v139DbSaveB64,undefined);
 assert.deepEqual(sent,[]);
 ready();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(prepared,[[2,2]]);
 assert.equal(sent.length,1);
 assert.equal(w.__schoolNativeSavePending,true);
 assert.equal(w.__schoolNativeSaveAck,undefined);
});

test('an explicit lifecycle flush still serializes the latest generation before the worker loads',()=>{
 const {w}=nativeStorage();w.v139NativeSaveDatabase403(w.db);
 w.db.students[0].name='آخر تعديل';
 assert.equal(w.v139FlushNativeSave(false),true);
 const saved=JSON.parse(Buffer.from(w.__v139DbSaveB64,'base64').toString('utf8'));
 assert.deepEqual(saved,w.db);
});

test('rejected save restores an oversized historical array in place and retains its original rejection',()=>{
 const data=fixture(),count=140000;
 data.v12.operationLedger=Array.from({length:count},(_,i)=>({id:i,quantity:1}));
 const h=harness({data,preflight:false}),rows=data.v12.operationLedger,first=rows[0];
 const rejection=Object.assign(new Error('rejected edit'),{localValidation512:true,code:'LOCAL_BUSINESS_RULE_REJECTED'});
 h.context.saveDb=()=>{throw rejection;};
 for(const name of ['local-business-rules512','local-validation512-core','local-validation512'])h.load(name);
 rows[0].quantity=2;rows.reverse();rows.push({id:count,quantity:3});
 assert.throws(()=>h.context.saveDb('test historical rollback'),err=>err===rejection);
 assert.equal(data.v12.operationLedger,rows);
 assert.equal(rows.length,count);assert.equal(rows[0],first);assert.equal(first.quantity,1);
 for(let i=0;i<count;i++)assert.equal(rows[i].id,i);
 assert.equal(h.writes.length,0);
});

test('a checked catalog save retains detached desktop data and keeps device settings out of its proof',()=>{
 const delta=require('../../Resources/Raw/operation-delta250.js');
 const rules=require('../../Resources/Raw/local-business-rules512.js');
 const packet=structuredClone(require('../SyncAudit463/inventory-fixtures463.json').unit_create);
 const originalCode=packet.after.inventoryUnits292.at(-1).code;
 packet.after.settings.managerCredential375={localOnly:'synthetic'};
 packet.after._localSync302={outbox:['synthetic']};
 let retained;
 const guards=require('../../Resources/Raw/local-validation512-core.js').create({delta,rules,
  retainCheckedSnapshot(input,proof,snapshot){assert.equal(input,packet.after);retained={proof,snapshot};}
 });
 const checked=guards.assertTransition(packet.before,packet.after,packet.actor);
 assert.equal(retained.proof,checked.proof);
 assert.equal(retained.snapshot._localSync302,undefined);
 assert.equal(retained.snapshot.settings.managerCredential375,undefined);
 assert.equal(guards.compatible(checked.proof,packet.after),true);
 packet.after.inventoryUnits292.at(-1).code='CHANGED-AFTER-CHECK';
 assert.equal(retained.snapshot.inventoryUnits292.at(-1).code,originalCode);
 assert.equal(guards.compatible(checked.proof,packet.after),false);
 packet.before.inventoryUnits292.push({id:'EXTERNAL',code:'OUTSIDE'});
 assert(!guards.withAuthoritativeFields(checked.proof,retained.snapshot,retained.snapshot).inventoryUnits292.some(row=>row.id==='EXTERNAL'));
});

test('large worker signatures match the existing JSON hash for ordered IDs, long Unicode and legacy values',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/admin-auto-sync.js'),'utf8');
 const start=source.indexOf('function signatureHash('),end=source.indexOf('function adoptSignatureCandidate368(');
 assert(start>=0&&end>start);
 const code=signatureDeclarations730(source)+'\n'+source.slice(start,end),delta=require('../../Resources/Raw/operation-delta250.js');
 function worker(previous){
  const context=vm.createContext({SchoolDelta250:delta});context.window=context;
  const hash='const hash=bounded?signatureJson719(view):signatureHash(JSON.stringify(view));';
  assert(code.includes(hash));
  vm.runInContext(previous?code.replace(hash,'const hash=signatureHash(JSON.stringify(view));'):code,context);
  vm.runInContext(context.__schoolBackgroundSignatureSource367,context);
  return context.SchoolSignatureWorker367;
 }
 const now=worker(false),prior=worker(true);
 const data={settings:{schoolCode:'test'},v12:{operationLedger:Array.from({length:4200},(_,i)=>({id:4200-i,k:i%17}))},
  components:[undefined,null,NaN,Infinity,-0,{},[undefined,'\n','ﻻ']],numericKeys:{20:'b',2:'a'},unavailable:undefined};
 data.text='ع'.repeat(16383)+'🎓'+'z'.repeat(16382)+'\ud800'+'\\"\n\r\t'+'\udc00';
 assert.equal(now(data).hash,prior(data).hash);
 data.v12.operationLedger.reverse();
 assert.equal(now(data).hash,prior(data).hash);
 data.v12.operationLedger[2000].k=999;
 assert.equal(now(data).hash,prior(data).hash);
 data.custom={toJSON(key){return 'key='+key;}};
 assert.equal(now(data).hash,prior(data).hash);
});

test('a large rollback restores the original JSON exactly across Arabic, Unicode and old optional fields',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/local-checkpoint403.js'),'utf8');
 let encoded=0,decoded=0;
 class Encoder extends TextEncoder {encode(value){encoded++;return super.encode(value);}}
 class Decoder extends TextDecoder {decode(value){decoded++;return super.decode(value);}}
 const context=vm.createContext({TextEncoder:Encoder,TextDecoder:Decoder});context.window=context;
 vm.runInContext(source,context);
 const checkpoint=context.SchoolLocalCheckpoint403;
 const school={settings:{name:'مدرسة'},media:['ص🎓'.repeat(1500000),'\ud800',null],array:[undefined,Number.NaN],omitted:undefined};
 const original=JSON.stringify(school),token=checkpoint.capture(school);school.media=[];school.settings.name='edited';school.extra={};
 assert.equal(encoded,1);assert.equal(decoded,0);
 assert.throws(()=>checkpoint.restore({},token));
 checkpoint.restore(school,token);assert.equal(decoded,1);assert.equal(JSON.stringify(school),original);
});
