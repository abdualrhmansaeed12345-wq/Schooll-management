'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
const U=require('../../Resources/Raw/school-uniform555-core.js'),I=require('../../Resources/Raw/inventory-management292-core.js');
const Checkpoint=require('../../Resources/Raw/local-checkpoint403.js');
const root=path.resolve(__dirname,'../..'),read=name=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8'),copy=structuredClone;
function hash(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193);return('00000000'+(h>>>0).toString(16)).slice(-8);}
function addAudit(d,u,reason){
 d.v12.auditChain??=[];d.v6AuditLog??=[];
 const row={id:'AUD-567-NEW',at:'2026-11-24T12:00:00.000Z',userId:u.id,user:u.name||u.username,username:u.username,action:reason,detail:'',prev:d.v12.auditChain[0]?.hash||''};
 row.hash=hash([row.at,row.user,row.action,row.detail,row.prev].join('|'));d.v12.auditChain.unshift(row);
 d.v6AuditLog.unshift({id:'AUDIT-567-NEW',createdAt:row.at,userId:u.id,username:u.username,action:reason});
}
test('567: existing guarded item and grade uniform accept genuine newly appended audit witnesses, not edits to historical audit',()=>{
 for(const mode of ['item','uniform']){
  const f=H.fixture();f.db.gradeLevels292=[{id:'GRADE567',name:'الثالث الابتدائي',active:true}];
  f.db.v12.auditChain=[{id:'AUD-OLD',hash:'prior567',at:'2026-10-01T12:00:00.000Z',userId:f.actor.id,action:'prior'}];
  f.db.v6AuditLog=[{id:'AUDIT-OLD',createdAt:'2026-10-01T12:00:00.000Z',userId:f.actor.id,action:'prior'}];
  const before=copy(f.db);
  if(mode==='item')I.itemSave(f.db,f.actor,{id:'ITEM567',name:'صنف اختبار',sku:'QA-567',type:'uniform',salePrice:500});
  else U.save(f.db,f.actor,{gradeId:'GRADE567',price:16000,components:['قميص','بنطال']});
  addAudit(f.db,f.actor,'حفظ تعريف مخزون');f.validate(f.packet(before,f.db));
  assert.deepEqual(f.db.v12.auditChain.find(r=>r.id==='AUD-OLD'),before.v12.auditChain[0]);assert.deepEqual(f.db.v6AuditLog.find(r=>r.id==='AUDIT-OLD'),before.v6AuditLog[0]);
  for(const k of ['invoices','bookPurchases','financialVouchers','payments','inventoryMovements292','inventoryReservations292'])assert.deepEqual(f.db[k],before[k]);
  for(const audit of ['auditChain','v6AuditLog']){
   const tampered=copy(f.db),rows=audit==='auditChain'?tampered.v12.auditChain:tampered.v6AuditLog;
   rows.find(r=>r.id.endsWith('OLD')).action='tampered';
   assert.throws(()=>f.validate(f.packet(before,tampered)),/تدقيق|المسار غير المتوقع/);
  }
  const fake=copy(f.db);fake.v12.auditChain[0].hash='forged';assert.throws(()=>f.validate(f.packet(before,fake)),/بصمة|تدقيق/);
 }
});
test('567: audit collection initialization with legitimate append is allowed by the full guard',()=>{
 const f=H.fixture();delete f.db.v12.auditChain;delete f.db.v6AuditLog;const before=copy(f.db);
 I.itemSave(f.db,f.actor,{id:'SUP567',name:'صنف جديد',sku:'SUP567',type:'supply',salePrice:2});addAudit(f.db,f.actor,'حفظ صنف مخزون');f.validate(f.packet(before,f.db));
});
test('567: prior closing history remains visible after reopening without touching balances or audit',()=>{
 const d=Q.fixture();Q.close(d);assert.equal(Q.C.hasClosingHistory567(d,1),true);
 Q.C.reopen(d,d.users[0],1,'مراجعة تجريبية');assert.equal(Q.C.closed(d,1),false);
 const before=copy(d);assert.equal(Q.C.hasClosingHistory567(d,1),true);assert.deepEqual(d,before);
 const src=read('academic.js'),events={},w={db:d,currentUser:d.users[0],SchoolAcademicCore:{rows:(db,k)=>db[k]||[],same:(a,b)=>String(a)===String(b),year:db=>db.years.find(y=>String(y.id)===String(db.settings.academicYearId)),classes:()=>[],stage:()=>'',missingAssignments:()=>[]},SchoolWorkspaceCore:{admin:()=>true},SchoolYearClosing292Core:Q.C,SchoolYearClosing292:{archive392:id=>{assert.equal(String(id),'1');archive++;}},SchoolV1393Revision:{activateYear:()=>{throw Error('must not activate');}},localStorage:{getItem:()=>null,setItem(){}},setContent(){},closeDrawer(){},toast(){},SchoolPortalCore:{today:()=>''},SchoolPortal:{notify(){}}};let archive=0;
 const document={addEventListener:(k,cb)=>(events[k]??=[]).push(cb),getElementById:()=>null};vm.runInContext(src,vm.createContext({window:w,document}));
 // Exercise inactive selection after a closed year was reopened, without pretending to re-close it.
 d.settings.academicYearId=2;const expected=copy(d);w.SchoolAcademic.centerState().yearId=1;
 for(const handler of events.click||[])handler({preventDefault(){},target:{closest:q=>q==='[data-ah-activate-year]'?{dataset:{}}:null}});
 assert.equal(archive,1);assert.deepEqual(d,expected);
 assert(read('index.html').includes('hasClosingHistory567?.(D(),id)||selected.closed===true'));
});
function editor({saveResult=true,commit=true,priorCommit=true,reject=false}={}){
 const db={settings:{},v12:{auditChain:[{id:'old'}]},schoolSupplies:[{id:'prior'}]},user={id:'manager'},events=[],controls=[{disabled:false},{disabled:false}],form={isConnected:true,querySelectorAll:()=>controls,setAttribute(){},removeAttribute(){}};
 let finish,checks=0;const receipt=new Promise(resolve=>finish=resolve);
 const w={db,currentUser:user,__schoolNativeHost:true,__workspaceEpoch:1,SchoolLocalCheckpoint403:Checkpoint,SchoolOfflineData:{committed:()=>++checks===1?Promise.resolve(priorCommit):receipt},SchoolAutoSync:{saved:()=>events.push('sync')},SchoolOfficeSync:{saved:()=>events.push('office')},saveDb:()=>{if(reject)throw Object.assign(Error('audit rejected'),{localValidation512:true});return saveResult;}};
 const src=read('inventory-management292.js'),start=src.indexOf('async function persistDefinition567('),end=src.indexOf('\nfunction modal(',start);assert(start>=0&&end>start);
 const context=vm.createContext({w,D:()=>db,U:()=>user,definitionSaving567:false,error:m=>events.push('error:'+m),close:()=>events.push('close'),render:()=>events.push('render'),notify:m=>events.push('notify:'+m)});
 vm.runInContext(src.slice(start,end)+'\nglobalThis.save567=persistDefinition567;',context);
 return{db,events,controls,finish:()=>finish(commit),run:()=>context.save567(form,'حفظ صنف مخزون',d=>{d.schoolSupplies.push({id:'new'});d.v12.auditChain.unshift({id:'newAudit'});},'تم الحفظ')};
}
test('567: editor cannot close or claim success until native SQLite commit; duplicate submission does not execute',async()=>{
 const h=editor(),pending=h.run();assert(h.controls.every(c=>c.disabled));assert.equal(h.db.schoolSupplies.length,1);await new Promise(resolve=>setImmediate(resolve));assert.equal(h.db.schoolSupplies.length,2);assert.equal(await h.run(),false);assert.deepEqual(h.events,[]);
 h.finish();assert.equal(await pending,true);assert.deepEqual(h.events.slice(0,4),['sync','office','close','render']);assert.match(h.events[4],/يُعتمد على الخادم بعد المزامنة/);
});
test('567: before-write rejection and explicit false persistence restore only the attempted edit; unknown disk receipt never deletes operation',async()=>{
 for(const options of [{priorCommit:false},{saveResult:false},{reject:true}]){
  const h=editor(options),before=copy(h.db);assert.equal(await h.run(),false);assert.deepEqual(h.db,before);assert(!h.events.includes('close'));assert(!h.events.includes('sync'));
 }
 const h=editor({commit:false}),pending=h.run();h.finish();assert.equal(await pending,false);assert.equal(h.db.schoolSupplies.length,2);assert(h.controls.every(c=>c.disabled));assert(h.events.some(x=>x.includes('غير مؤكد')));assert(!h.events.includes('sync'));
});
test('567: hidden native window does not itself stop sync; web page still respects visibility',()=>{
 for(const name of ['admin-auto-sync.js','office-sync.js']){
  const s=read(name),match=s.match(/function visibilityBlocked465\(\)\{[^}]+\}/);assert(match);
  for(const native of [true,false])for(const hidden of [true,false]){
   const host={__schoolNativeHost:native},document={hidden},ctx=vm.createContext({document,window:host,w:host,d:document});
   vm.runInContext(match[0],ctx);assert.equal(ctx.visibilityBlocked465(),hidden&&!native);
  }
 }
 const native=fs.readFileSync(path.join(root,'MainPage.cs'),'utf8'),pause=native.slice(native.indexOf('public async Task PauseAsync()'),native.indexOf('public async Task ResumeAsync()'));
 assert(pause.includes('FlushDatabaseAsync()'));assert(!pause.includes('SchoolAutoSync.pause'));
 assert(native.includes('window.SchoolAutoSync?.pause();window.SchoolSession250?.clear()'));
});
