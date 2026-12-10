'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('./harness.cjs'),{copy}=H;

test('policy mirrors and audit form one isolated planner group beside an unrelated setting',()=>{
 const f=H.fixture(),before=copy(f.db);f.I.saveSettings(f.db,f.actor,{...f.I.policy(f.db),mode:'advanced',reorderLeadDays:20});f.db.settings.schoolName='Independent setting';
 const changes=f.D.diff(before,f.db),groups=f.B.batches(changes,f.db,2),policy=groups.filter(g=>g.some(c=>c.path[0]==='inventoryPolicies292'));
 assert.equal(policy.length,1);assert.ok(policy[0].some(c=>c.path[0]==='v12'&&c.after?.kind==='inventoryManagement292'));assert.ok(policy[0].some(c=>c.path[0]==='settings'&&c.path[1]==='inventoryManagement292'));assert.ok(!policy[0].some(c=>c.path[1]==='schoolName'));
 let cursor=copy(before);for(const group of groups){const after=f.D.apply(cursor,group);f.validate({before:cursor,after,actor:copy(f.actor),changes:copy(group),compactValidation350:true});cursor=after;}
 assert.deepEqual(copy(f.D.diff(cursor,f.db)),[]);
});
test('new catalog record requires its exact inventory audit',()=>{
 const f=H.fixture(),before=copy(f.db);f.I.itemSave(f.db,f.actor,{id:'ITEM-SYNTHETIC495',name:'Synthetic school item',sku:'QA495',type:'supply'});f.db.v12.operationLedger=[];
 assert.throws(()=>f.ctx.SchoolNativeInventory463.validate(f.packet(before,f.db)),/تدقيق|تعريف|صنف/);
});
test('free normal book delivery posts the existing exact cost journal once',()=>{
 const f=H.fixture({gift:true}),physical=f.E.physicalStock(f.db,'B1','W1'),r=f.I.deliverStudentItem(f.db,f.actor,f.delivery),distribution=f.db.bookDistributions[0];
 assert.equal(distribution.freeDelivery,true);assert.equal(distribution.giftCost392,250);assert.equal(r.quantity,1);assert.equal(f.db.v12.journalEntries.length,1);assert.equal(f.db.v12.journalLines.length,2);assert.equal(f.E.physicalStock(f.db,'B1','W1'),physical-1);
 const snapshot=copy(f.db);assert.equal(f.I.deliverStudentItem(f.db,f.actor,f.delivery).id,r.id);assert.deepEqual(copy(f.db),snapshot);
});
test('normal book quantity above one is rejected before business mutation',()=>{
 const f=H.fixture({gift:true}),before=copy(f.db);assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery,quantity:2}),/نسخة|واحد|1/);assert.deepEqual(copy(f.db),before);
});
test('normal free book return posts the existing exact reversal',()=>{
 const f=H.fixture({gift:true});const r=f.I.deliverStudentItem(f.db,f.actor,f.delivery);f.I.returnStudentItem(f.db,f.actor,r.id,{reason:'Synthetic intact return'});
 assert.equal(f.db.bookDistributions[0].received,false);assert.ok(f.db.bookDistributions[0].giftReturnJournalId392);assert.equal(f.db.v12.journalEntries.filter(j=>j.sourceType==='bookGiftReturn392').length,1);assert.equal(f.db.v12.journalLines.reduce((s,l)=>s+Number(l.debit||0)-Number(l.credit||0),0),0);
});
test('late delivery failure restores receipt, request, notice, reservation, distribution and financial effects',()=>{
 const f=H.fixture({gift:true});f.db.inventoryRequests292.push({id:'REQUEST-SYNTHETIC495',studentId:'S1',itemType:'book',itemId:'B1',warehouseId:'W1',yearId:'Y1',quantity:1,status:'approved',active:true});f.delivery.requestId='REQUEST-SYNTHETIC495';const before=copy(f.db),push=f.db.v12.operationLedger.push;
 f.db.v12.operationLedger.push=function(row){if(row.action==='deliver')throw Error('Synthetic final audit failure');return push.call(this,row);};
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery),/Synthetic final audit failure/);assert.deepEqual(copy(f.db),before);
});
for(const [name,actor]of [
 ['revoked template action',{roleTemplatePermissions:{inventory:{view:true,add:false},books:{view:true,add:true}}}],
 ['complete template omits action',{roleTemplatePermissions:{inventory:{view:true}}}],
 ['disabled template',{roleTemplateActive:false}],['disabled account',{accountStatus:'disabled'}],['inactive account',{active:false}],['deleted account',{deletedAt:'2026-10-01T00:00:00Z'}]
])test('storekeeper cannot bypass '+name,()=>{
 const f=H.fixture({actor:{role:'storekeeper',isFullAdmin:false,...actor}}),before=copy(f.db);assert.throws(()=>f.I.itemSave(f.db,f.actor,{name:'Unauthorized item',sku:'DENIED495'}),/صلاحية/);assert.deepEqual(copy(f.db),before);
});
test('warehouse grant cannot override actor denial',()=>{
 const f=H.fixture({actor:{role:'storekeeper',isFullAdmin:false,officePermissions:{inventory:{view:true,add:false}}}});f.db.warehousePermissions292.push({id:'WPERM-SYNTHETIC495',warehouseId:'W1',userId:f.actor.id,rights:{view:true,add:true},active:true});
 assert.equal(f.I.permission(f.db,f.actor,'add','W1'),false);
});
test('cancellation projection performs at most two whole-database applications for disjoint fields',()=>{
 const f=H.repairFixture(),base={settings:{},students:Array.from({length:2000},(_,i)=>({id:'HISTORY-'+i,name:'Untouched synthetic pupil'}))};for(let i=0;i<100;i++)base.settings['field'+i]=0;
 const local=copy(base),remote=copy(base);for(let i=0;i<100;i++)local.settings['field'+i]=1;remote.settings.independent='Retained remote';const originals=f.D.diff(base,local),inputs=copy({base,local,remote,originals}),apply=f.D.apply;let calls=0;f.D.apply=(...args)=>{calls++;return apply(...args);};
 const out=f.A.repairProjection461(base,local,remote,originals,'cancel');assert.ok(calls<=2,'whole-database apply count='+calls);assert.deepEqual(copy(out.local),copy(base));assert.deepEqual(copy({base,local,remote,originals}),inputs);assert.equal(f.ctx.SchoolSyncConflict305.resolve(out.base,out.local,remote).database.settings.independent,'Retained remote');
});
