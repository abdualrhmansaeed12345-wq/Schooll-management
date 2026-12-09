'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto'),H=require('./harness.cjs'),{copy}=H;
function accept(f,before){const packet=f.packet(before,f.db),input=copy(packet),out=f.validate(packet);assert.ok(Array.isArray(out.canonicalChanges350));assert.deepEqual(packet,input);return packet;}
function item(f,extra={}){return f.I.itemSave(f.db,f.actor,{id:'ITEM-SYNTHETIC495',name:'Synthetic school item',sku:'QA495',type:'supply',...extra});}
function reservation(f){const row={id:'RES-SYNTHETIC495',sourceId:'INV-S1',itemType:'book',itemId:'B1',warehouseId:'W1',studentId:'S1',quantity:1,consumedQuantity:0,status:'active',yearId:'Y1',active:true,updatedAt:'2026-10-01T00:00:00.000Z'};f.db.inventoryReservations292.push(row);return row;}
function clock(f,stamp='2026-11-05T03:00:00.000Z'){f.ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[stamp]));}static now(){return Date.parse(stamp);}};}

test('new school supply and a later edit reach the complete production registry',()=>{
 const f=H.fixture(),before=copy(f.db);item(f);const first=accept(f,before);f.db=copy(first.after);const prior=copy(f.db);clock(f);item(f,{name:'Corrected school item'});accept(f,prior);assert.equal(f.db.schoolSupplies[0].id,'ITEM-SYNTHETIC495');assert.deepEqual(f.db.years,before.years);
});
test('default active storekeeper can create a catalog item but cannot configure policy or see costs',()=>{
 const f=H.fixture({actor:{role:'storekeeper',isFullAdmin:false}}),before=copy(f.db);item(f);accept(f,before);assert.equal(f.I.permission(f.db,f.actor,'viewCost'),false);assert.equal(f.I.permission(f.db,f.actor,'manageSettings'),false);assert.throws(()=>f.I.saveSettings(f.db,f.actor,{mode:'advanced'}),/صلاحية/);
});
test('explicit add grant is sufficient for creation; edit permission is independently enforced',()=>{
 const f=H.fixture({actor:{role:'storekeeper',isFullAdmin:false,roleTemplatePermissions:{inventory:{view:true,add:true,edit:false}}}}),before=copy(f.db);item(f);accept(f,before);assert.throws(()=>item(f,{name:'Unauthorized edit'}),/صلاحية/);
});
for(const [label,mutate]of [
 ['forged actor',f=>{f.db.v12.operationLedger.at(-1).userId='OTHER';}],
 ['forged before value',f=>{f.db.v12.operationLedger.at(-1).before={id:'NONEXISTENT'};}],
 ['forged audit ID',f=>{f.db.v12.operationLedger.at(-1).id='FOREIGN-AUDIT';}],
 ['extra business field',f=>{f.db.schoolSupplies[0].permissions={all:true};f.db.v12.operationLedger.at(-1).after.permissions={all:true};}],
 ['different final item',f=>{f.db.schoolSupplies[0].name='Unwitnessed name';}],
 ['extra warehouse privilege',f=>{f.db.warehousePermissions292.push({id:'WPERM-FORGED',userId:f.actor.id,warehouseId:'W1',rights:{approve:true}});}]
])test('catalog guard rejects '+label+' without modifying input',()=>{const f=H.fixture(),before=copy(f.db);item(f);mutate(f);const packet=f.packet(before,f.db),original=copy(packet);assert.throws(()=>f.validate(packet));assert.deepEqual(packet,original);});
test('barcode uniqueness includes books and invalid catalog references are rejected before mutation',()=>{
 const f=H.fixture();f.db.schoolBooks[0].barcode='SHARED495';for(const input of [{barcode:'SHARED495'},{categoryId:'NO-CATEGORY'},{unitId:'NO-UNIT'},{parentItemId:'NO-PARENT'},{salePrice:-1},{reorderLevel:1.5}]){const before=copy(f.db);assert.throws(()=>item(f,input));assert.deepEqual(copy(f.db),before);}
});
test('catalog disable preserves historical identity and existing audit bytes',()=>{
 const f=H.fixture();item(f);const before=copy(f.db),old=copy(f.db.v12.operationLedger[0]);clock(f);item(f,{active:false});accept(f,before);assert.deepEqual(copy(f.db.v12.operationLedger[0]),old);assert.equal(f.db.schoolSupplies[0].active,false);
});
test('all shipped valid463 definition fixtures retain their original audit semantics',()=>{
 const fixtures=JSON.parse(fs.readFileSync(path.join(H.root,'Tests/SyncAudit463/inventory-fixtures463.json'),'utf8')),f=H.fixture();for(const name of ['policy_create','policy_update','category_create','category_update','unit_create','unit_update']){const p=copy(fixtures[name]);p.after=copy(f.D.apply(p.before,p.changes));assert.ok(f.validate(p),name);}
});
for(const gift of [false,true])test((gift?'free':'paid')+' hub delivery reaches the complete unrelaxed book and financial guards',()=>{
 const f=H.fixture({gift}),before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);const p=accept(f,before);assert.equal(p.after.bookDistributions[0].received,true);assert.equal(p.after.studentItemDeliveries292[0].quantity,1);assert.equal(p.after.v12.journalEntries.length,gift?1:0);
});
test('paid reservation receipt is accepted then immediate same-client return agrees with committed server state',()=>{
 const f=H.fixture();reservation(f);const before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);const accepted=accept(f,before);assert.equal(f.D.operationEqual(accepted.after,f.db),true);assert.equal(accepted.after.inventoryReservations292[0].updatedAt,before.inventoryReservations292[0].updatedAt);assert.notEqual(f.db.inventoryReservations292[0].updatedAt,accepted.after.inventoryReservations292[0].updatedAt);
 const immutable=copy(f.db.v12.operationLedger);clock(f);f.I.returnStudentItem(f.db,f.actor,f.delivery.id,{reason:'Synthetic approved return'});const returned=accept(f,accepted.after);assert.equal(returned.after.inventoryReservations292[0].consumedQuantity,0);assert.equal(returned.after.inventoryReservations292[0].status,'active');assert.equal(returned.after.bookDistributions[0].received,false);assert.deepEqual(copy(f.db.v12.operationLedger.slice(0,immutable.length)),immutable);assert.equal(f.D.operationEqual(returned.after,f.db),true);
});
test('free receipt and reversal survive an actual delta serialization/reload without duplicate journals',()=>{
 const f=H.fixture({gift:true}),before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);const first=accept(f,before);f.db=copy(first.after);const original=copy(f.db.v12.operationLedger);clock(f);f.I.returnStudentItem(f.db,f.actor,f.delivery.id,{reason:'Synthetic reloaded return'});const second=accept(f,first.after);assert.equal(second.after.v12.journalEntries.length,2);assert.equal(second.after.v12.journalLines.length,4);assert.deepEqual(second.after.v12.operationLedger.slice(0,original.length),original);assert.equal(second.after.bookDistributions[0].giftCost392,250);assert.throws(()=>f.I.returnStudentItem(f.db,f.actor,f.delivery.id,{reason:'Repeated return'}),/غير متاح/);
});
test('late failure retains historical journal rows and their object identities',()=>{
 const f=H.fixture({gift:true}),old={id:'HISTORIC-JOURNAL495',number:'HISTORIC-495',sourceType:'legacy'},line={id:'HISTORIC-LINE495',journalId:old.id,accountId:'5102-GENERAL',debit:1,credit:0};f.db.v12.journalEntries.push(old);f.db.v12.journalLines.push(line);const before=copy(f.db),push=f.db.v12.operationLedger.push;f.db.v12.operationLedger.push=function(a){if(a.action==='deliver')throw Error('Synthetic late failure');return push.call(this,a);};assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery),/Synthetic late failure/);assert.deepEqual(copy(f.db),before);assert.equal(f.db.v12.journalEntries[0],old);assert.equal(f.db.v12.journalLines[0],line);
});
test('failed reversal rolls back its journal, receipt, reservation and original audit',()=>{
 const f=H.fixture({gift:true});f.I.deliverStudentItem(f.db,f.actor,f.delivery);const before=copy(f.db),entry=f.db.v12.journalEntries[0],row=f.db.studentItemDeliveries292[0],push=f.db.v12.operationLedger.push;f.db.v12.operationLedger.push=function(a){if(a.action==='return')throw Error('Synthetic return audit failure');return push.call(this,a);};clock(f);assert.throws(()=>f.I.returnStudentItem(f.db,f.actor,row.id,{reason:'Synthetic intact return'}),/Synthetic return audit failure/);assert.deepEqual(copy(f.db),before);assert.equal(f.db.v12.journalEntries[0],entry);assert.equal(f.db.studentItemDeliveries292[0],row);
});
test('a legacy chart remap is detected before a gift can mutate financial history',()=>{
 const f=H.fixture({gift:true});f.db.v12.accounts.push({id:'LEGACY-STOCK495',code:'1104',name:'Legacy duplicate stock',active:true});f.db.v12.journalLines.push({id:'HISTORICAL-REFERENCE495',accountId:'LEGACY-STOCK495',debit:2,credit:0});const before=copy(f.db);assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery),e=>e.code==='BOOK_ACCOUNTING_REPAIR_REQUIRED495');assert.deepEqual(copy(f.db),before);
});
test('missing authoritative chart definitions stop before the gift or journal changes',()=>{
 const f=H.fixture({gift:true});f.db.v12.accounts=[];const before=copy(f.db);assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery),e=>e.code==='BOOK_ACCOUNTING_REPAIR_REQUIRED495');assert.deepEqual(copy(f.db),before);
});
test('book receipt invoice linkage uses the same student, book and academic year',()=>{
 const f=H.fixture();f.db.invoices.unshift({...copy(f.db.invoices[0]),id:'HISTORIC-INVOICE495',yearId:'OLD-YEAR'});const before=copy(f.db);const receipt=f.I.deliverStudentItem(f.db,f.actor,f.delivery);assert.equal(receipt.invoiceId,'INV-S1');accept(f,before);
 const g=H.fixture();g.db.invoices[0].yearId='OLD-YEAR';g.delivery.invoiceId='INV-S1';const original=copy(g.db);assert.throws(()=>g.I.deliverStudentItem(g.db,g.actor,g.delivery),/الفاتورة/);assert.deepEqual(copy(g.db),original);
});
test('missing harmless accounting metadata stays local to the ERP context and rollback is complete',()=>{
 const f=H.fixture({gift:true});delete f.db.v12.ledger250;delete f.db.schoolAssets;const before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);accept(f,before);assert.deepEqual(copy(f.db.v12.accounts),before.v12.accounts);assert.equal(Object.hasOwn(f.db.v12,'ledger250'),false);assert.equal(Object.hasOwn(f.db,'schoolAssets'),false);
 const g=H.fixture({gift:true});delete g.db.v12.ledger250;delete g.db.schoolAssets;const original=copy(g.db);g.db.v12.operationLedger.push=()=>{throw Error('Synthetic default initialization rollback');};assert.throws(()=>g.I.deliverStudentItem(g.db,g.actor,g.delivery),/Synthetic default initialization rollback/);assert.deepEqual(copy(g.db),original);
});
for(const [label,mutate]of [
 ['receipt quantity',f=>{f.db.studentItemDeliveries292[0].quantity=2;f.db.v12.operationLedger.at(-1).after.quantity=2;}],
 ['different pupil',f=>{f.db.studentItemDeliveries292[0].studentId='S2';f.db.v12.operationLedger.at(-1).after.studentId='S2';}],
 ['missing gift journal',f=>{f.db.v12.journalEntries=[];}],
 ['changed journal amount',f=>{f.db.v12.journalLines[0].debit+=1;}],
 ['forged cost',f=>{f.db.bookDistributions[0].giftCost392=1;}],
 ['forged audit business fields',f=>{f.db.v12.operationLedger.at(-1).after.warehouseId='OTHER';}],
 ['unrelated invoice',f=>{f.db.invoices.push({id:'UNRELATED-INVOICE495',total:1});}],
 ['notice recipient escalation',f=>{f.db.v12.notifications[0].recipients=['OTHER-ACCOUNT'];}],
 ['unrelated request completion',f=>{f.db.inventoryRequests292.push({id:'OTHER-REQUEST495',studentId:'S2',status:'completed'});}],
 ['missing delivery mirror',f=>{f.db.studentItemDeliveries292=[];}]
])test('normal book guard rejects '+label,()=>{const f=H.fixture({gift:true}),before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);mutate(f);const packet=f.packet(before,f.db),original=copy(packet);assert.throws(()=>f.validate(packet));assert.deepEqual(packet,original);});
for(const [label,setup]of [
 ['nonmanager gift',f=>Object.assign(f.actor,{role:'storekeeper',isFullAdmin:false})],
 ['closed year',f=>{f.db.settings.closedYearIds=['Y1'];}],
 ['locked count',f=>f.db.inventoryCounts292.push({id:'COUNT495',warehouseId:'W1',active:true,status:'counting'})],
 ['wrong warehouse',f=>{f.delivery.warehouseId='OTHER';}],
 ['wrong class',f=>{f.delivery.classId='C2';}],
 ['missing cost',f=>{f.db.bookPurchases[0].lines[0].unitCost=0;}]
])test(label+' prevents the original book effect and leaves no receipt',()=>{const f=H.fixture({gift:true});setup(f);const before=copy(f.db);assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery));assert.deepEqual(copy(f.db),before);});
test('linked approved request completes atomically with its exact receipt audit',()=>{
 const f=H.fixture({gift:true});f.db.inventoryRequests292.push({id:'REQUEST495',studentId:'S1',itemType:'book',itemId:'B1',warehouseId:'W1',yearId:'Y1',quantity:1,status:'ready',active:true,updatedAt:'2026-10-01T00:00:00.000Z'});f.delivery.requestId='REQUEST495';const before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);accept(f,before);assert.equal(f.db.inventoryRequests292[0].status,'completed');const actual=copy(f.db);f.db=copy(before);f.db.inventoryRequests292[0].studentId='S2';const badBefore=copy(f.db);assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery),/لا يطابق/);assert.deepEqual(copy(f.db),badBefore);assert.equal(actual.studentItemDeliveries292.length,1);
});
test('planner preserves exact book receipt closure beside policy, catalog and unrelated settings',()=>{
 const f=H.fixture({gift:true}),before=copy(f.db);f.I.saveSettings(f.db,f.actor,{...f.I.policy(f.db),mode:'advanced'});item(f);f.I.deliverStudentItem(f.db,f.actor,f.delivery);f.db.settings.schoolName='Independent update';const changes=copy(f.D.diff(before,f.db)),original=copy(changes),groups=f.B.batches(changes,f.db,2);assert.deepEqual(copy(changes),original);assert.ok(groups.length>=3);let cursor=copy(before);for(const g of groups){const after=f.D.apply(cursor,g);f.validate({before:cursor,after,actor:copy(f.actor),changes:copy(g),compactValidation350:true});cursor=after;}assert.deepEqual(copy(f.D.diff(cursor,f.db)),[]);assert.equal(cursor.v12.journalEntries.length,1);
});
test('multipart catalog journal keeps exact hashes and one complete validation group',async()=>{
 const f=H.fixture(),before=copy(f.db);for(let i=0;i<30;i++)item(f,{id:'ITEM-MULTIPART495-'+i,sku:'MULTI495-'+i,name:'Synthetic item '+i});Object.assign(f.ctx,{TextEncoder,TextDecoder,crypto:webcrypto,db:f.db,currentUser:f.actor});vm.runInContext(fs.readFileSync(path.join(H.root,'Resources/Raw/sync-ack317.js'),'utf8'),f.ctx);const A=f.ctx.SchoolSyncAck317,j=await A.createJournal('https://fixture.invalid/api/sync',{schoolId:f.db.settings.schoolCode,deviceId:'DEVICE495'},{database:before,revision:1},f.db);assert.equal(j.groups.length,1);assert.equal(j.operations.length,2);for(const op of j.operations)assert.equal(createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash);assert.throws(()=>f.ctx.SchoolNativeInventory463.validate({before,after:f.D.apply(before,j.operations[0].payload.changes),changes:j.operations[0].payload.changes,actor:f.actor}));accept(f,before);assert.deepEqual(copy(j.groups[0].changes),copy(j.operations.flatMap(op=>op.payload.changes)));
});
test('overlapping cancellation paths retain the original sequential before-value semantics',()=>{
 const f=H.repairFixture(),base={settings:{profile:{a:3,b:3}}},local={settings:{profile:{a:2,b:1}}},remote={settings:{profile:{a:4,b:4},independent:'kept'}},changes=[{path:['settings','profile'],beforeExists:true,before:{a:0,b:0},afterExists:true,after:{a:1,b:1}},{path:['settings','profile','a'],beforeExists:true,before:1,afterExists:true,after:2}];const original=copy({base,local,remote,changes}),out=f.A.repairProjection461(base,local,remote,changes,'cancel');assert.deepEqual(copy(out.base.settings.profile),{a:1,b:0});assert.deepEqual(copy(out.local.settings.profile),{a:4,b:4});assert.equal(f.ctx.SchoolSyncConflict305.resolve(out.base,out.local,remote).database.settings.independent,'kept');assert.deepEqual(copy({base,local,remote,changes}),original);
});
