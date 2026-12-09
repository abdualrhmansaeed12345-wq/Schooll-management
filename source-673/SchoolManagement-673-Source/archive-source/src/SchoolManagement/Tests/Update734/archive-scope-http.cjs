'use strict';
// Actual stock and year engines produce the packet. The HTTP runner imports the
// authoritative before image and sends only the original changes, then retries
// the same operation IDs. No live-school data or fabricated receipt is used.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {ready,copy}=require('../Uniform734/fixtures.cjs'),Q=require('../Sync445/year-fixture.cjs'),W=require('../Sync445/year-creation-ui-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const {harness,decode}=require('../AcademicSync510/harness510.cjs');
const stockTables=[['schoolSupplies'],['bookPurchases'],['inventoryMovements292'],['v12','operationLedger'],['v12','journalEntries'],['v12','journalLines']];
async function cases(){
 const cases=[],school=()=> 'SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 for(const mode of ['fresh','exact-archived-echo','changed-archived-body']){
  const f=ready(school(),'registrationadmin510'),sku=f.sku('KIT-ARCHIVE734','M');
  f.receive(sku,'PUR-OLD734');
  f.E.purchase(f.db,f.actor,{id:'PUR-NEW734',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:sku.name,quantity:2,unit:'قطعة',unitCost:150}],paymentPlan:{cash:0,bank:0,credit:300}});
  const before=copy(f.db),old=before.v12.operationLedger.find(a=>a.table==='inventoryMovements292'&&a.after?.sourceId==='PUR-OLD734');assert(old);
  f.I.receipt697(f.db,f.actor,{sourceType:'readyUniformPurchase708',sourceId:'PUR-NEW734',itemId:sku.id,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}});
  const input=f.h.packet(before,f.db),accepted=mode!=='changed-archived-body';
  if(mode!=='fresh'){
   const archived=copy(old);if(!accepted)archived.after.quantity+=1;
   input.changes.push({path:['v12','operationLedger',{id:old.id}],beforeExists:false,before:null,afterExists:true,after:archived});
  }
  if(accepted){
   input.after=D.apply(before,input.changes);f.h.validate(input);
   assert.deepEqual(copy(input.after.v12.operationLedger.find(a=>a.id===old.id)),old);
   assert.equal(input.after.v12.operationLedger.filter(a=>a.id===old.id).length,1);
   assert.equal(f.I.balance(input.after,'supply',sku.id,'W1'),4);
  }else assert.throws(()=>D.apply(before,input.changes),e=>e.code==='OPERATION_CONFLICT');
  // A changed body under an archived ID conflicts before business-rule
  // validation. Require the same exact code asserted above over HTTP as well.
  cases.push({name:'archive734.stock-'+mode,accepted,input,verifyTables:stockTables,...(!accepted?{expectedErrorCodes:['OPERATION_CONFLICT']}:{})});
 }
 for(const mode of ['create-year','close-year']){
  const seed=Q.fixture({withTarget:mode==='close-year'});seed.settings.schoolCode=school();seed.v12.tenant={schoolId:school(),registered:true};seed.users[0].username='registrationadmin510';
  const before=mode==='create-year'?(await W.prepare(seed)).after:seed,after=copy(before);
  const target=mode==='create-year'?(await W.create(after,{copyStructure449:true})).after:(Q.close(after),after);
  const input={before,after:D.apply(before,D.diff(before,target)),actor:before.users[0],changes:D.diff(before,target),compactValidation350:true};
  // Year operations exceed the ordinary HTTP limit of 50 changes. Use the
  // shipped client planner so the server receives its real atomic parts and
  // original hashes, rather than an oversized synthetic ordinary operation.
  const h=harness({database:copy(before)});h.w.currentUser=copy(input.actor);
  const journal=await h.A.createJournal('https://synthetic.invalid/api/sync',{schoolId:before.settings.schoolCode,deviceId:'SYNTHETIC-DEVICE510',userId:input.actor.id},{database:before,revision:0},input.after);
  const operations=journal.operations.map(op=>copy(h.A.wireOperation(op))),emitted=decode(operations);
  const byPath=changes=>[...changes].sort((a,b)=>JSON.stringify(a.path).localeCompare(JSON.stringify(b.path)));
  assert.deepEqual(byPath(emitted),byPath(input.changes),'the actual planner must preserve every original change');
  assert(operations.every(op=>Array.isArray(op.payload.changes)&&op.payload.changes.length<=50));
  // Keyed append order follows the actual wire groups; every row body above
  // remains identical to the original year engine's changes.
  input.after=D.apply(before,emitted);
  cases.push({name:'archive734.real-'+mode,accepted:true,input,operations,verifyTables:[['years'],['financialYears'],['classes'],['openingBalances'],['v12','operationLedger'],['v12','yearClosings'],['v12','yearClosingReports']]});
 }
 return {format:'synthetic-registration-native510',syntheticOnly:true,cases};
}
if(require.main===module)cases().then(packet=>{fs.writeFileSync(process.argv[2],JSON.stringify(packet));console.log(JSON.stringify({suite:'ArchiveScope734',cases:packet.cases.length,accepted:packet.cases.filter(c=>c.accepted).length,rejected:packet.cases.filter(c=>!c.accepted).length}));}).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={cases};
