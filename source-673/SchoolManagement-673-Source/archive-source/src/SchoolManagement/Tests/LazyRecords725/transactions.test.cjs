'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {host}=require('./records-host.cjs');

// Many independent source pages make an accidental full-history JSON clone
// observable through actual native reads, without a timing/heap-size assertion.
const count=16385;
function paged(h,rows){
 const parts=[];
 for(let at=0;at<rows.length;at+=128){const json=JSON.stringify(rows.slice(at,at+128)),hash=h.sha(json);h.pages.set(hash,json);parts.push(hash);}
 return h.root.SchoolLazyMedia723.hydrate({rows:{$schoolLazyArray725:1,count:rows.length,parts}}).rows;
}
function school(){
 const h=host(count),w=h.root,db=h.database;
 w.db=db;w.currentUser=db.users[0];w.structuredClone=structuredClone;
 w.document.addEventListener=()=>{};w.document.getElementById=()=>null;
 w.document.querySelectorAll=()=>[];w.document.readyState='loading';
 w.SchoolWorkspaceCore={admin:()=>true};w.confirm=()=>true;
 h.notices=[];w.SchoolPortal={notify:message=>h.notices.push(message)};
 h.history=()=>w.SchoolLazyMedia723.cloneJson(db.monthlyAssessments);
 h.project=value=>JSON.parse(JSON.stringify(w.SchoolLazyMedia723.project(value)));
 h.assertOriginal=value=>assert.deepEqual(h.project(value),h.stored.marker);
 return h;
}
const policyInput={classIds:['C1','C2'],firstPercent:50,secondPercent:50,firstCount:1,secondCount:1,
 firstStart:'2026-09-01',secondStart:'2027-01-01',notificationDays:0,minimumPayment:0,
 siblingDiscount:0,siblingThreshold:2,fullPaymentDiscount:0};
function feeSchool(){
 const h=school(),db=h.database;db.classes=[{id:'C1',name:'One'},{id:'C2',name:'Two'}];
 db.years=[{id:'Y5',status:'active'}];db.v12.feePolicies250=[];
 db.v12.operationLedger=h.history();db.v12.feeSettingsAudit292=h.history();
 h.load('fee-settings292-core.js');h.load('fee-policy250-core.js');return h;
}

test('complete and shared checkpoints retain page origins and roll back independent historical edits',()=>{
 for(const shared of [false,true]){
  const h=school();h.load('local-checkpoint403.js');const C=h.root.SchoolLocalCheckpoint403,db=h.database;
  const lease=shared?C.beginShared432(db):null,token=shared?C.captureShared432(db,lease):C.capture(db);
  assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
  assert.throws(()=>C.run(db,token,()=>{db.settings.schoolName='Failed';db.monthlyAssessments[130].nested.status='changed';throw Error('save refused');}),/save refused/);
  assert.equal(db.settings.schoolName,'Original');h.assertOriginal(db.monthlyAssessments);
  db.monthlyAssessments[131].score=900;C.restore(db,token);h.assertOriginal(db.monthlyAssessments);
  assert.throws(()=>C.restore({},token),/مساحة العمل/);
  if(lease)C.releaseShared432(lease);
 }
});

for(const kind of ['capturePersistence','captureSalary413','captureHistorical452'])
test(kind+' snapshots append-only audit histories without reading every old record',()=>{
 const h=school(),db=h.database;h.load('local-checkpoint403.js');const C=h.root.SchoolLocalCheckpoint403;
 db.audit=h.history();db.v6AuditLog=h.history();db.v12.operationLedger=h.history();
 db.v12.journalEntries=h.history();db.v12.journalLines=h.history();
 const token=C[kind](db);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 db.audit.push({id:'NEW'});db.v6AuditLog.push({id:'NEW'});
 if(kind==='captureHistorical452'){db.v12.operationLedger.push({id:'NEW'});db.v12.journalLines.push({id:'NEW'});}
 C.restore(db,token);h.assertOriginal(db.audit);h.assertOriginal(db.v6AuditLog);
 if(kind==='captureHistorical452'){h.assertOriginal(db.v12.operationLedger);h.assertOriginal(db.v12.journalLines);}
 assert.equal(db.audit.length,count);assert.equal(db.monthlyAssessments.length,count);
});

for(const saveResult of [false,true])
test('unused account deletion '+(saveResult?'commits':'rolls back')+' without expanding or mutating old ledger pages',async()=>{
 const h=school(),db=h.database,w=h.root;db.financialAccounts=[{id:'EMPTY',name:'Unused bank',type:'bank',openingBalance:0}];
 db.v12.operationLedger=h.history();const previousLedger=db.v12.operationLedger;
 let saves=0,refreshes=0;w.saveDb=()=>{saves++;return saveResult;};w.schoolV8ShowAccounts=()=>refreshes++;
 h.load('empty-account-actions.js');await w.SchoolEmptyAccountActions.remove('EMPTY');
 assert.equal(saves,1);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 h.assertOriginal(previousLedger);assert.equal(refreshes,saveResult?1:0);
 if(saveResult){
  assert.equal(db.financialAccounts.length,0);assert.equal(db.v12.operationLedger.length,count+1);
  const projection=h.project(db.v12.operationLedger);assert.deepEqual(projection.parts,h.stored.marker.parts);
  const last=db.v12.operationLedger[count];assert.equal(last.recordId,'EMPTY');assert.equal(last.action,'delete');assert.equal(last.before.name,'Unused bank');
 }else{assert.equal(db.financialAccounts[0].id,'EMPTY');h.assertOriginal(db.v12.operationLedger);assert.match(h.notices.at(-1),/تعذر حفظ/);}
});

test('fee policy batch failure publishes neither partial policies nor new audits',()=>{
 const h=feeSchool(),db=h.database,oldLedger=db.v12.operationLedger,oldAudit=db.v12.feeSettingsAudit292;
 assert.throws(()=>h.root.SchoolFeePolicy250.saveMany(db,h.root.currentUser,{...policyInput,classIds:['C1','MISSING']}),/فصلاً فعالاً/);
 assert.equal(db.v12.feePolicies250.length,0);assert.equal(db.v12.operationLedger,oldLedger);assert.equal(db.v12.feeSettingsAudit292,oldAudit);
 h.assertOriginal(oldLedger);h.assertOriginal(oldAudit);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
});

test('fee policy batch commits new independent audits while keeping every historical page',()=>{
 const h=feeSchool(),db=h.database,oldLedger=db.v12.operationLedger,oldAudit=db.v12.feeSettingsAudit292;
 const saved=h.root.SchoolFeePolicy250.saveMany(db,h.root.currentUser,policyInput);
 assert.equal(saved.length,2);assert.equal(db.v12.operationLedger.length,count+2);assert.equal(db.v12.feeSettingsAudit292.length,count+2);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);h.assertOriginal(oldLedger);h.assertOriginal(oldAudit);
 assert.deepEqual(h.project(db.v12.operationLedger).parts,h.stored.marker.parts);
 saved[0].firstPercent=25;assert.equal(db.v12.operationLedger[count].after.firstPercent,50);
});

for(const saveResult of [false,true])
test('class deletion '+(saveResult?'commits':'rolls back')+' its staged structure and preserves large independent audits',()=>{
 const h=school(),db=h.database,w=h.root;
 db.years=[{id:'Y5',status:'active',structureMode449:'manual'}];db.classes=[{id:'C1',name:'Class',yearId:'Y5',academicYearId:'Y5',gradeOrder:1,active:true}];
 db.v12.operationLedger=h.history();db.v12.academicStructureAudit292=h.history();
 const priorClasses=db.classes,priorV12=db.v12;let saves=0,refreshes=0;
 w.prompt=()=>'Unused class';w.toast=message=>h.notices.push(message);w.saveDb=()=>{saves++;return saveResult;};
 h.load('academic-structure292-core.js');h.load('school-structure-v55.js');
 const result=w.SchoolStructureV55.deleteClass('C1',()=>refreshes++);
 assert.equal(saves,1);assert.equal(result,saveResult);assert.equal(refreshes,saveResult?1:0);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);h.assertOriginal(priorV12.operationLedger);h.assertOriginal(priorV12.academicStructureAudit292);
 if(saveResult){assert.equal(db.classes[0].active,false);assert.ok(db.classes[0].deletedAt);assert.equal(db.v12.operationLedger.length,count+2);}
 else{assert.equal(db.classes,priorClasses);assert.equal(db.v12,priorV12);assert.equal(db.classes[0].deletedAt,undefined);}
});

test('year-closing transaction rollback keeps historical snapshots detached and reusable',()=>{
 const h=school(),db=h.database;db.invoices=h.history();db.v12.operationLedger=h.history();db.v12.journalLines=h.history();
 h.load('year-closing292-core.js');const C=h.root.SchoolYearClosing292Core,state=C.transactionSnapshot(db);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 db.invoices[130].score=300;db.v12.operationLedger[0].nested.status='changed';db.v12.journalLines.push({id:'NEW'});
 C.restoreTransaction(db,state);h.assertOriginal(db.invoices);h.assertOriginal(db.v12.operationLedger);h.assertOriginal(db.v12.journalLines);
 db.invoices[130].score=400;C.restoreTransaction(db,state);h.assertOriginal(db.invoices);
 assert.equal(db.monthlyAssessments.length,count);
});

test('year transmission preparation clones only the needed structure and leaves unrelated marks lazy',()=>{
 const h=school(),target=h.database,L=h.root.SchoolLazyMedia723;
 target.years=[{id:'Y5',status:'active',active:true},{id:'Y6',status:'future',active:false}];target.v12.yearClosings=[];
 const base=L.cloneJson(target);target.years[0].status='closed';target.years[0].active=false;target.years[1].status='active';target.years[1].active=true;
 target.settings.academicYearId='Y6';target.v12.yearClosings.push({id:'CLOSE',closingBatchId:'CLOSE-BATCH',fromYearId:'Y5',toYearId:'Y6',status:'posted'});
 h.load('local-year-sync316.js');const plan=h.root.SchoolLocalYearSync316.plan(base,target);
 assert.deepEqual(Array.from(plan,x=>x.kind),['data','close','data']);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 assert.equal(plan[0].database.settings.academicYearId,'Y5');assert.equal(plan[1].database.settings.academicYearId,'Y6');assert.equal(plan[2].database,target);
 plan[0].database.monthlyAssessments[130].nested.status='preparation-only';
 assert.equal(target.monthlyAssessments[130].nested.status,'approved');assert.equal(plan[1].database.monthlyAssessments[130].nested.status,'approved');
 h.assertOriginal(target.monthlyAssessments);h.assertOriginal(base.monthlyAssessments);
});

test('server-restore staging and rollback keep original outbox identity and opaque conflict history',()=>{
 const h=school(),db=h.database;h.load('server-restore512-core.js');
 const journal={operations:[{operationId:'PENDING',status:'Pending'}],groups:[],history:[]};
 const oldState={conflictBase326:{monthlyAssessments:h.history()},approvedSnapshots489:[]},commands={old:{status:'Pending'}};
 db._localSyncAck317=journal;db._localSyncV2=oldState;db._localDeviceCommands326=commands;
 const identity={schoolId:'SCH-ABCDEFGH',revision:7,endpoint:'https://example.test/sync',userId:'U1',deviceId:'DEVICE'};
 const receipt={outboxComplete512:true,schoolId:identity.schoolId,reviewedRevision:7,backupId:'Approved489-20261205-120000-'+'a'.repeat(32),sha256:'a'.repeat(64),workspaceSha512:'b'.repeat(64),outboxSha512:'c'.repeat(64),nativeOperations512:1,createdAt:'2026-12-05T12:00:00Z'};
 const lease=h.root.SchoolServerRestore512.lease(db,identity);
 assert.throws(()=>lease.stage({...receipt,outboxComplete512:false}),{code:'SERVER_RESTORE_BACKUP_INCOMPLETE'});assert.equal(db._localSyncV2,oldState);
 lease.stage(receipt);assert.equal(db._localSyncV2.conflictBase326,undefined);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 assert.equal(journal.operations[0].status,'Pending');assert.equal(lease.rollback(),true);
 assert.equal(db._localSyncAck317,journal);assert.equal(db._localSyncV2,oldState);assert.equal(db._localDeviceCommands326,commands);h.assertOriginal(oldState.conflictBase326.monthlyAssessments);
});

test('a switched native generation refuses transaction cloning without a JSON fallback or partial publish',()=>{
 const h=feeSchool(),db=h.database,original=db.v12.operationLedger;
 // The host navigated to another school; the old closure still holds its rows.
 h.root.__schoolUiGeneration313='ANOTHER-SCHOOL';
 assert.throws(()=>h.root.SchoolFeePolicy250.saveMany(db,h.root.currentUser,policyInput),/generation|مساحة|جلسة/i);
 assert.equal(db.v12.feePolicies250.length,0);assert.equal(db.v12.operationLedger,original);assert.equal(h.counts.pages,0);
});

test('ordinary fee-policy transactions retain their existing JSON normalization fallback',()=>{
 const P=require('../../Resources/Raw/fee-policy250-core.js'),d={settings:{academicYearId:'Y5'},years:[{id:'Y5',status:'active'}],classes:[{id:'C1'},{id:'C2'}],students:[],v12:{operationLedger:[{id:'OLD',omitted:undefined,at:new Date('2026-12-01T00:00:00Z')}],feeSettingsAudit292:[]}};
 const old=d.v12.operationLedger;P.saveMany(d,{id:'U1',role:'admin'},policyInput);
 assert.notEqual(d.v12.operationLedger,old);assert.equal(d.v12.operationLedger[0].at,'2026-12-01T00:00:00.000Z');assert.equal(Object.hasOwn(d.v12.operationLedger[0],'omitted'),false);assert.equal(old[0].at instanceof Date,true);
});

test('a purchase posting failure restores the mutable school without cloning unrelated historical pages',()=>{
 const h=school(),db=require('../Sync445/year-fixture.cjs').fixture(),marks=h.history();
 db.monthlyAssessments=marks;h.root.db=db;h.root.currentUser=db.users[0];
 h.load('financial-year326-core.js');h.load('erp-core.js');
 const beforePurchases=JSON.stringify(db.bookPurchases),beforeJournal=JSON.stringify(db.v12.journalEntries);
 h.root.SchoolFinanceCore={assertFinancialDateOpen(){},postPurchaseJournal(work){work.bookPurchases.push({id:'PARTIAL'});work.v12.journalEntries.push({id:'PARTIAL'});throw Error('posting refused');}};
 assert.throws(()=>h.root.SchoolErpCore.purchase(db,db.users[0],{id:'NEW-PURCHASE',supplierId:'SUP1',warehouseId:'W1',date:'2026-11-21',lines:[{bookId:'B1',quantity:1,unitCost:250}]}),/posting refused/);
 assert.equal(JSON.stringify(db.bookPurchases),beforePurchases);assert.equal(JSON.stringify(db.v12.journalEntries),beforeJournal);
 h.assertOriginal(db.monthlyAssessments);assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
});

for(const pagedRow of [false,true])
test('editing an '+(pagedRow?'actual paged':'ordinary')+' purchase rolls back all original fields after accounting refusal',()=>{
 const h=school(),db=require('../Sync445/year-fixture.cjs').fixture();if(pagedRow)db.monthlyAssessments=h.history();
 db.bookPurchases[0].accountingRevision=0;
 const purchaseRows=[db.bookPurchases[0],...Array.from({length:512},(_,i)=>({id:'OLD-'+i,cancelled:true,status:'cancelled',lines:[],yearId:1}))],before=JSON.parse(JSON.stringify(purchaseRows));
 db.bookPurchases=pagedRow?paged(h,purchaseRows):purchaseRows;if(!pagedRow)h.root.SchoolLazyMedia723=undefined;
 h.root.db=db;h.load('financial-year326-core.js');h.load('erp-core.js');
 if(pagedRow)assert.throws(()=>structuredClone(db.bookPurchases[0]),{name:'DataCloneError'});
 h.root.SchoolFinanceCore={assertFinancialDateOpen(){},reversePurchaseJournal(){throw Error('reversal refused');},postPurchaseJournal(){throw Error('must not post');}};
 assert.throws(()=>h.root.SchoolErpCore.updatePurchase(db,db.users[0],'P445',{supplierId:'SUP1',warehouseId:'W1',date:'2026-10-01',lines:[{bookId:'B1',quantity:20,unitCost:300}]}),/reversal refused/);
 assert.equal(db.bookPurchases[0].total,5000);assert.equal(db.bookPurchases[0].accountingRevision,0);
 assert.deepEqual(JSON.parse(JSON.stringify(db.bookPurchases)),before);if(pagedRow)h.assertOriginal(db.monthlyAssessments);assert.equal(h.counts.bodies,0);
});

test('academic deletion audits an actual paged class row with an independent before image',()=>{
 const h=school(),db=h.database;db.years=[{id:'Y5',status:'active',structureMode449:'manual'}];
 db.classes=paged(h,[{id:'C1',name:'Class',yearId:'Y5',academicYearId:'Y5',gradeOrder:1,active:true},...Array.from({length:512},(_,i)=>({id:'ARCHIVE-'+i,yearId:'OLD',active:false,archived:true}))]);
 db.v12.operationLedger=h.history();db.v12.academicStructureAudit292=h.history();
 h.load('academic-structure292-core.js');assert.throws(()=>structuredClone(db.classes[0]),{name:'DataCloneError'});
 h.root.SchoolAcademicStructure292Core.deleteDefinition306(db,h.root.currentUser,'classes','C1','Unused class');
 assert.equal(db.classes[0].active,false);assert.ok(db.classes[0].deletedAt);assert.equal(db.v12.operationLedger.length,count+2);
 const archived=db.v12.operationLedger[count];assert.equal(archived.before.active,true);assert.equal(archived.after.active,false);
 assert.equal(archived.before.deletedAt,undefined);assert.equal(archived.after.deletedAt,undefined);
 h.assertOriginal(db.monthlyAssessments);assert.equal(h.counts.bodies,0);
});

test('financial settlement rollback snapshots the selected paged invoice and keeps large audit arrays bounded',()=>{
 const h=school(),db=h.database;db.invoices=paged(h,[{id:'I1',studentId:'S1',yearId:'Y5',paid:0,total:1000}]);
 db.financialVouchers=[];db.payments=h.history();db.expenses=h.history();db.v12.journalEntries=h.history();db.v12.journalLines=h.history();db.v12.operationLedger=h.history();
 h.load('financial-year326-core.js');const F={financialUser(){},authorizeAccount(){}};
 assert.throws(()=>h.root.SchoolFinancialYear326.post(db,h.root.currentUser,{id:'PAY',type:'receipt',invoiceId:'I1'},work=>{
  work.invoices[0].paid=100;work.payments.push({id:'PARTIAL'});work.v12.operationLedger.push({id:'PARTIAL'});throw Error('settlement refused');
 },F),/settlement refused/);
 assert.equal(db.invoices[0].paid,0);h.assertOriginal(db.payments);h.assertOriginal(db.v12.operationLedger);
 assert.equal(h.counts.pages,1);assert.equal(h.counts.bodies,0);
});

test('online payment rollback preserves paged requests, invoices and preexisting accounting history',()=>{
 const h=school(),db=h.database;db.years=[{id:'Y5',status:'active'}];db.settings.baseCurrency='YER';db.financialAccounts=[{id:'BANK',type:'bank',active:true}];
 db.invoices=paged(h,[{id:'I1',studentId:'S1',yearId:'Y5',paid:0,total:1000}]);
 const allocations=[{targetType:'invoice',targetId:'I1',amount:100}];
 db.v12.onlinePaymentRequests=paged(h,[{id:'ONLINE',settlement326:true,status:'pending',studentId:'S1',yearId:'Y5',currency:'YER',invoiceAmount:100,bankAccountId:'BANK',transferDate:'2026-12-01',allocations}]);
 db.bookPurchases=h.history();db.payments=h.history();db.v12.operationLedger=h.history();db.v12.notifications=h.history();db.v12.journalLines=h.history();
 h.root.SchoolV60Core={nextNumber:()=> 'RV-TEST'};
 h.root.SchoolFinanceCore={allocationPlan:()=>({allocations,currency:'YER'}),post(work){work.invoices[0].paid=100;work.payments.push({id:'PARTIAL'});work.v12.operationLedger.push({id:'PARTIAL'});throw Error('payment refused');}};
 h.load('online-registration-core.js');
 assert.throws(()=>h.root.SchoolOnlineRegistration.approvePayment(db,h.root.currentUser,'ONLINE',{transferVerified:true}),/payment refused/);
 assert.equal(db.invoices[0].paid,0);assert.equal(db.v12.onlinePaymentRequests[0].status,'pending');
 h.assertOriginal(db.bookPurchases);h.assertOriginal(db.payments);h.assertOriginal(db.v12.operationLedger);h.assertOriginal(db.v12.notifications);
 assert.equal(h.counts.pages,2);assert.equal(h.counts.bodies,0);
});

test('accounting report staging leaves history opaque and cannot mutate the live school on dependency failure',()=>{
 const h=school(),db=h.database;
 for(const key of ['financialVouchers','payments','expenses','bookPurchases','purchaseInvoices'])db[key]=h.history();
 for(const key of ['journalEntries','journalLines','accountConsolidationLog'])db.v12[key]=h.history();
 db.v12.ledger250={history:h.history()};let staged;
 h.root.SchoolLedger250={book(work){staged=work;throw Error('report unavailable');}};h.load('accounting-v56-core.js');
 assert.throws(()=>h.root.SchoolAccountingV56Core.businessTotals(db),/report unavailable/);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);assert.notEqual(staged.v12,db.v12);
 staged.v12.journalLines[130].score=999;staged.payments.push({id:'PREVIEW-ONLY'});staged.settings.schoolName='Preview';
 h.assertOriginal(db.v12.journalLines);h.assertOriginal(db.payments);assert.equal(db.settings.schoolName,'Original');
});
