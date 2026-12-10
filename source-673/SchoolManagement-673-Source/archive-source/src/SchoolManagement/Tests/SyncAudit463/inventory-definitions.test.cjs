'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),H=require('../SyncPeriods448/ui-periods-harness.cjs');
const ctx=H.context448(),I=ctx.SchoolInventoryManagement292Core,D=ctx.SchoolDelta250,stamp='2026-10-30T03:30:00.000Z';
const copy=x=>JSON.parse(JSON.stringify(x));
function clock(fn){const Real=ctx.Date||Date;try{ctx.Date=class extends Real{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};return fn();}finally{ctx.Date=Real;}}
// The inventory fixture is the production packet recorded from the academic baseline.
const recordedUnit=require('./inventory-fixtures463.json').unit_create;
const originalCalendarFixture=require('node:path').join(H.root,'artifacts/SyncPeriods448-20261028/ServerRules/fixtures-baseline.json');
function inventorySeed(){
 return require('node:fs').existsSync(originalCalendarFixture)?H.seed448(ctx):copy(recordedUnit.before);
}
function base(){const d=inventorySeed();I.init(d);return d;}
function input(before,after){const x=copy(H.packet448(ctx,copy(before),copy(after),'inventory-definitions463'));x.after=copy(D.apply(x.before,x.changes));return x;}
function changed(fn,setup){const before=base();if(setup)clock(()=>setup(before,before.users[0]));const after=copy(before);clock(()=>fn(after,after.users[0]));return input(before,after);}
function validate(x){return JSON.parse(JSON.stringify(ctx.SchoolNativeApi337.validate(copy(x))));}
function accept(x){const before=copy(x),result=validate(x);assert.ok(result&&Array.isArray(result.canonicalChanges350));assert.deepEqual(x,before);return x;}
function reject(x,pattern){const before=copy(x);assert.throws(()=>validate(x),pattern);assert.deepEqual(x,before);}
const policy=(d,u,extra={})=>I.saveSettings(d,u,{...I.policy(d),mode:'advanced',reorderLeadDays:20,...extra});
const ref=(d,u,kind='category',extra={})=>I.referenceSave(d,u,kind,{id:kind==='unit'?'UNIT463':'CAT463',name:kind==='unit'?'Synthetic unit':'Synthetic category',code:kind==='unit'?'U463':'C463',...extra});
test('inventory policy save and its exact audit reach production rule registry',()=>accept(changed(policy)));
test('coalesced policy saves replay each original audit in order',()=>accept(changed((d,u)=>{policy(d,u);policy(d,u,{reorderLeadDays:30});})));
for(const kind of ['category','unit']){
 test(kind+' creation reaches production registry without movement changes',()=>accept(changed((d,u)=>ref(d,u,kind))));
 test(kind+' edit retains identity, creation time and historical metadata',()=>accept(changed((d,u)=>ref(d,u,kind,{name:'Updated definition'}),(d,u)=>ref(d,u,kind))));
 test(kind+' disabling retains original record and audit history',()=>accept(changed((d,u)=>ref(d,u,kind,{active:false}),(d,u)=>ref(d,u,kind))));
}
test('one independent group can carry category and unit definitions',()=>accept(changed((d,u)=>{ref(d,u);ref(d,u,'unit');})));
for(const role of ['teacher','storekeeper','parent'])test(role+' cannot spoof requested administrator permissions',()=>{const x=changed(policy);x.before.users[0].role=role;x.before.users[0].isFullAdmin=false;x.after.users[0]=copy(x.before.users[0]);reject(x,/مدير|صلاحية/);});
test('inactive account cannot configure inventory',()=>{const x=changed(policy);x.before.users[0].active=false;x.after.users[0].active=false;reject(x,/معطل|النشط/);});
test('branch manager cannot configure school-wide inventory definitions',()=>{const x=changed(policy);Object.assign(x.before.users[0],{role:'manager',isFullAdmin:false,branchId:'OTHER-BRANCH'});x.after.users[0]=copy(x.before.users[0]);reject(x,/مدير|نطاق/);});
test('missing business audit cannot authorize the final policy',()=>{const x=changed(policy);x.after.v12.operationLedger=x.after.v12.operationLedger.filter(a=>a.kind!=='inventoryManagement292');x.changes=copy(D.diff(x.before,x.after));reject(x,/تدقيق/);});
test('mutated inventory audit before-value is rejected',()=>{const x=changed(policy);x.after.v12.operationLedger.at(-1).before.reorderLeadDays=999;x.changes=copy(D.diff(x.before,x.after));reject(x,/تدقيق/);});
test('audit actor and operation identity remain checked',()=>{for(const key of ['userId','operationId']){const x=changed(policy);x.after.v12.operationLedger.at(-1)[key]='SPOOFED';x.changes=copy(D.diff(x.before,x.after));reject(x,/هوية|تدقيق/);}});
test('policy cannot smuggle a stock movement or warehouse permission',()=>{for(const root of ['inventoryMovements292','warehousePermissions292']){const x=changed(policy);x.after[root].push({id:'SPOOFED',quantity:99,rights:{approve:true}});x.changes=copy(D.diff(x.before,x.after));reject(x,/الحركات|الصلاحيات|مسار|المشتريات لا تغير سجلًا خارج مجموعتها الموثقة/);}});
test('policy cannot smuggle another setting or a financial document',()=>{for(const change of [d=>{d.settings.allowNegativeFinancialBalance=true;},d=>{d.invoices.push({id:'SPOOFED',total:100});}]){const x=changed(policy);change(x.after);x.changes=copy(D.diff(x.before,x.after));reject(x,/الحركات|الصلاحيات|مسار/);}});
test('definition cannot inject year, price or permission fields',()=>{for(const [key,val]of [['yearId','OTHER-YEAR'],['price',999],['permissions',{all:true}]]){const x=changed((d,u)=>ref(d,u,'unit',{[key]:val}));reject(x,/حقل سنة|صلاحيات|بيانات/);}});
test('changing created identity or time cannot bypass replay',()=>{const x=changed((d,u)=>ref(d,u,'unit'),(d,u)=>ref(d,u,'unit'));const r=x.after.inventoryUnits292[0];r.createdAt='2000-01-01T00:00:00Z';x.after.v12.operationLedger.at(-1).after.createdAt=r.createdAt;x.changes=copy(D.diff(x.before,x.after));reject(x,/تدقيق|التعريف/);});
test('global definition save preserves closed-year records without unlocking them',()=>{const before=base();before.settings.closedYearIds=['Y1'];before.years[0].closed=true;const after=copy(before);clock(()=>policy(after,after.users[0]));accept(input(before,after));assert.deepEqual(copy(after.years),copy(before.years));assert.deepEqual(copy(after.settings.closedYearIds),copy(before.settings.closedYearIds));});
test('out of range policy value is rejected despite matching client-generated audit',()=>{const x=changed(policy);for(const node of [x.after.settings.inventoryManagement292,x.after.inventoryPolicies292[0],x.after.v12.operationLedger.at(-1).after])node.reorderLeadDays=999;x.changes=copy(D.diff(x.before,x.after));reject(x,/حدود|التوريد/);});
test('hard deleting catalog history is rejected',()=>{const before=base();clock(()=>ref(before,before.users[0]));const after=copy(before);after.inventoryCategories292=[];const x=input(before,after);reject(x,/تدقيق|تعريفات|تطابق/);});

test('deterministic inventory initialization does not block another guarded school setting',()=>{const before=inventorySeed();delete before.settings.inventoryManagement292;for(const key of I.TABLES)delete before[key];const after=copy(before);I.init(after);after.settings.schoolName='Synthetic initialization';accept(input(before,after));});
test('an unaudited policy change cannot be disguised as initialization',()=>{const before=inventorySeed();delete before.settings.inventoryManagement292;for(const key of I.TABLES)delete before[key];const after=copy(before);I.init(after);after.settings.inventoryManagement292.allowNegativeStock=true;reject(input(before,after),/تهيئة|تدقيق/);});

test('wire omission preserves existing configuration and policy record clocks',()=>{const x=changed((d,u)=>policy(d,u,{reorderLeadDays:30}),(d,u)=>{policy(d,u);d.settings.inventoryManagement292.updatedAt='2026-10-30T02:00:00.000Z';d.inventoryPolicies292[0].updatedAt='2026-10-30T02:00:00.000Z';});assert.equal(x.after.settings.inventoryManagement292.updatedAt,'2026-10-30T02:00:00.000Z');assert.equal(x.after.inventoryPolicies292[0].updatedAt,'2026-10-30T02:00:00.000Z');accept(x);});
test('wire omission preserves existing catalog clocks while changing a definition',()=>{const x=changed((d,u)=>ref(d,u,'unit',{name:'Updated clock definition'}),(d,u)=>{ref(d,u,'unit');d.inventoryUnits292[0].updatedAt='2026-10-30T02:00:00.000Z';});assert.equal(x.after.inventoryUnits292[0].updatedAt,'2026-10-30T02:00:00.000Z');accept(x);});
test('explicit deletion or mutation of an existing configuration clock is rejected',()=>{for(const remove of [true,false]){const x=changed(policy,(d,u)=>{d.settings.inventoryManagement292.updatedAt='2026-10-30T02:00:00.000Z';});x.changes.push({path:['settings','inventoryManagement292','updatedAt'],beforeExists:true,before:'2026-10-30T02:00:00.000Z',afterExists:!remove,after:remove?null:'2026-10-30T02:01:00.000Z'});x.after=copy(D.apply(x.before,x.changes));reject(x,/نسخة إعدادات/);}});
test('new record clocks included in the wire remain checked against the original audit',()=>{const x=changed((d,u)=>ref(d,u,'unit'));const c=x.changes.find(c=>c.path[0]==='inventoryUnits292'&&c.path.length===2);assert(c);delete c.after.updatedAt;x.after=copy(D.apply(x.before,x.changes));reject(x,/السلسلة|تعريفات/);});

test('a whole configuration object owns its clock and cannot invoke omission normalization',()=>{const x=changed(policy);const prior=copy(x.after.settings.inventoryManagement292),next={...prior,updatedAt:'2026-10-30T03:29:00.000Z'};x.changes.push({path:['settings','inventoryManagement292'],beforeExists:true,before:prior,afterExists:true,after:next});x.after=copy(D.apply(x.before,x.changes));reject(x,/نسخة إعدادات/);});
test('a newly created whole configuration mirror retains its transmitted clock',()=>{const before=base();delete before.settings.inventoryManagement292;const after=copy(before);clock(()=>policy(after,after.users[0]));const x=input(before,after);assert.equal(x.after.settings.inventoryManagement292.updatedAt,stamp);accept(x);});

const permissionWarehouse=d=>d.schoolWarehouses.push({id:'WH694',name:'مخزن الزي',active:true});
function grant(d,u,rights={view:true}){
 return I.warehousePermissionSave(d,u,{id:'WPERM-694',warehouseId:'WH694',role:'storekeeper',rights});
}
test('warehouse permission creation and nested rights edit replay with original audit',()=>{
 accept(changed(grant,permissionWarehouse));
 accept(changed((d,u)=>grant(d,u,{view:true,viewCost:true}),(d,u)=>{permissionWarehouse(d);grant(d,u);}));
});
test('warehouse permission without witness, forged extra rights and unauthorized actor fail',()=>{
 for(const mutate of [x=>{x.after.v12.operationLedger=[];},x=>{x.after.warehousePermissions292[0].rights.delete=true;},x=>{x.before.users[0].role='parent';x.before.users[0].isFullAdmin=false;x.after.users=copy(x.before.users);} ]){
  const x=changed(grant,permissionWarehouse);mutate(x);x.changes=copy(D.diff(x.before,x.after));reject(x,/تدقيق|صلاحيات|مدير|حساب/);
 }
});

test('a unit replay checks the entire previous ledger with duplicate legacy IDs and preserves its rows',()=>{
 const packet=copy(recordedUnit),guard=ctx.SchoolNativeInventory463;
 const history=Array.from({length:24000},(_,i)=>({id:'H'+i,operationId:'OP'+i,kind:'academic',data:{order:i}}));
 const legacy={id:history[0].id,operationId:'LEGACY',kind:'archived',data:{order:-1}};
 packet.before.v12.operationLedger=[...history,legacy];
 packet.after.v12.operationLedger=[...history.map(r=>copy(r)),copy(legacy),...packet.after.v12.operationLedger];
 const first=packet.before.v12.operationLedger[0],last=packet.before.v12.operationLedger.at(-1);
 guard.validate(packet);
 assert.equal(first.data.order,0);assert.equal(last.data.order,-1);
 packet.after.v12.operationLedger[history.length-1].data.order=-2;
 assert.throws(()=>guard.validate(packet),/تدقيق المخزون السابق/);
 packet.after.v12.operationLedger[history.length-1]=copy(history.at(-1));
 packet.after.v12.operationLedger.splice(history.length,1);
 assert.throws(()=>guard.validate(packet),/تدقيق المخزون السابق/);
});
