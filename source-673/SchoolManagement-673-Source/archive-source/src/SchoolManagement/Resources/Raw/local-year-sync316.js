/* Local SQLite stays authoritative for the workspace. These are transmission
 * checkpoints only: never assign a checkpoint to the user's live database. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLocalYearSync316=api;})(typeof window==='undefined'?globalThis:window,function(root){
'use strict';
const copy=x=>root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(x):typeof structuredClone==='function'?structuredClone(x):JSON.parse(JSON.stringify(x));
const rows=(db,key)=>Array.isArray(db?.[key])?db[key]:[],same=(a,b)=>String(a)===String(b);
const posted=x=>x?.status==='posted'&&x.active!==false;
const lockTables=['invoices','bookPurchases','purchaseInvoices','purchaseReturns','studentInvoiceReturns','financialVouchers','payments','expenses','salaryTransactions'];
const transactionTables=[...lockTables,'purchaseRequests292','purchaseOrders292','goodsReceipts292','inventoryMovements292','inventoryReservations292','inventoryCounts292','inventoryRequests292','studentItemDeliveries292','stockTransfers','stockAdjustments','bookDistributions','transportAssignments','transportRequests292','transportWaitlist292','transportTrips292','transportTripEvents292','vehicleMaintenance292','fuelTransactions292','vehicleIncidents292','transportGps292'];
const strictTables=['gradeLevels292','terms','classes','enrollments','academicHistory','certificates','grades','monthlyAssessments','attendance','attendanceLocks','staffAttendance','termStates','timetable','classSubjects','classCurricula','examSeats','lessonPlans','homeworkSubmissions','bookDistributions','transportAssignments','stockTransfers','stockAdjustments','inventoryCounts','purchaseRequests292','purchaseOrders292','goodsReceipts292','inventoryMovements292','inventoryReservations292','inventoryCounts292','inventoryRequests292','studentItemDeliveries292','feePlans','feeRangePlans'];
const lockFields=['yearLocked','yearClosedAt','yearCloseBatchId','yearReopenedAt','yearReopenReason'];
function restoreFields(row,prior,fields){for(const key of fields){if(Object.hasOwn(prior||{},key))row[key]=copy(prior[key]);else delete row[key];}}
function yearOf(row){return String(row?.yearId||row?.academicYearId||'');}
function dropTargetTransactions(db,closing,base){
 for(const key of transactionTables)if(Array.isArray(db[key])){const prior=new Map(rows(base,key).map(x=>[String(x.id),x]));db[key]=db[key].flatMap(x=>yearOf(x)!==String(closing.toYearId)?[x]:prior.has(String(x.id))?[copy(prior.get(String(x.id)))]:[]);}
 const journalId=String(closing.openingJournalId||''),priorJournalIds=new Set(rows(base.v12,'journalEntries').map(x=>String(x.id))),removed=new Set(rows(db.v12,'journalEntries').filter(x=>yearOf(x)===String(closing.toYearId)&&String(x.id)!==journalId&&!priorJournalIds.has(String(x.id))).map(x=>String(x.id)));
 if(Array.isArray(db.v12?.journalEntries))db.v12.journalEntries=db.v12.journalEntries.filter(x=>!removed.has(String(x.id)));
 if(Array.isArray(db.v12?.journalLines))db.v12.journalLines=db.v12.journalLines.filter(x=>!removed.has(String(x.journalId)));
}
function deferCopiedCloseDefinitions448(base,before,closing){
 // These copies are effects of the authoritative close engine. Sending them
 // first as ordinary definition edits loses that engine's audit context.
 // Keep unrelated unsent records and every baseline identity in preparation.
 const moved=new Set(),classes=new Map(),source=String(closing.fromYearId),target=String(closing.toYearId);
 for(const [table,marker]of [['gradeLevels292','copiedFromGradeLevelId'],['classes','copiedFromClassId'],['classCurricula','copiedFromCurriculumId'],['classSubjects','copiedFromAssignmentId'],['feePlans','copiedFromFeeId'],['feeRangePlans','copiedFromFeeId'],['v12.feePolicies250','copiedFromFeeId'],['floorAssignments','copiedFromAssignmentId']]){
  const parts=table.split('.'),key=parts.at(-1),parent=parts.length===2?before.v12:before,old=parts.length===2?base.v12:base;
  if(!Array.isArray(parent?.[key]))continue;
  const prior=new Set(rows(old,key).map(row=>String(row.id)));
  parent[key]=parent[key].filter(row=>{
   if(prior.has(String(row.id))||yearOf(row)!==target||row[marker]==null||row.copiedFromYearId!=null&&String(row.copiedFromYearId)!==source)return true;
   moved.add(table+'|'+String(row.id));if(table==='classes')classes.set(String(row.id),String(row[marker]));return false;
  });
 }
 const supervisors=before.settings?.attendancePolicy?.supervisors,priorSupervisors=rows(base.settings?.attendancePolicy,'supervisors');
 if(Array.isArray(supervisors)){const priorTargetUsers=new Set(priorSupervisors.filter(old=>yearOf(old)===target).map(old=>String(old.userId)));before.settings.attendancePolicy.supervisors=supervisors.filter(row=>String(row.copiedFromYearId)!==source||yearOf(row)!==target||priorTargetUsers.has(String(row.userId)));}
 const scopes=before.settings?.curriculumConfiguredScopes,priorScopes=base.settings?.curriculumConfiguredScopes||[],priorScopeSet=Array.isArray(priorScopes)?new Set(priorScopes):null;
 if(Array.isArray(scopes))before.settings.curriculumConfiguredScopes=[...new Set(scopes.map(value=>{
  const parts=String(value).split('|'),original=classes.get(parts[1]),prior=target+'|'+original;
  return parts.length===2&&parts[0]===target&&original&&(priorScopeSet?priorScopeSet.has(prior):priorScopes.includes(prior))?prior:value;
 }))];
 // Fee definitions have two linked immutable audits. Both accompany the
 // copied definition in the atomic close; older financial/year intents keep
 // their existing verified preparation compatibility.
 for(const key of ['feeSettingsAudit292','operationLedger']){
  if(!Array.isArray(before.v12?.[key]))continue;
  const prior=new Set(rows(base.v12,key).map(row=>String(row.id)));
  before.v12[key]=before.v12[key].filter(row=>prior.has(String(row.id))||row.action!=='create'||!moved.has(row.table+'|'+String(row.recordId)));
 }
}
function closePreimage(base,target,closing){
 const closed=copy(target);dropTargetTransactions(closed,closing,base);const before=copy(closed),batch=String(closing.closingBatchId),source=String(closing.fromYearId);
 const oldYear=rows(base,'years').find(x=>same(x.id,source)),year=rows(before,'years').find(x=>same(x.id,source));
 if(!oldYear||!year)return null;
 restoreFields(year,oldYear,['status','active','archived','closedAt','closingBatchId','gradePolicy','gradePolicySource']);
 const next=rows(before,'years').find(x=>same(x.id,closing.toYearId)),oldNext=rows(base,'years').find(x=>same(x.id,closing.toYearId));
 if(next){restoreFields(next,oldNext,['status','active','archived','activatedAt','activatedBy']);if(!oldNext)Object.assign(next,{status:'future',active:false,archived:false});}
 for(const id of [closing.financialYearId,closing.toFinancialYearId]){const row=rows(before,'financialYears').find(x=>same(x.id,id)),old=rows(base,'financialYears').find(x=>same(x.id,id));if(row){restoreFields(row,old,['status','active','closedAt','closingBatchId','activatedAt','activatedBy']);if(!old)Object.assign(row,{status:'future',active:false});}}
 for(const key of lockTables){const prior=new Map(rows(base,key).map(x=>[String(x.id),x]));for(const row of rows(before,key))if(yearOf(row)===source)restoreFields(row,prior.get(String(row.id)),lockFields);}
 const openingIds=new Set((closing.openingBalanceIds||[]).map(String)),stockIds=new Set((closing.inventoryCarryForwardIds||[]).map(String)),journalId=String(closing.openingJournalId||'');
 if(Array.isArray(before.openingBalances))before.openingBalances=before.openingBalances.filter(x=>!openingIds.has(String(x.id))&&String(x.closingBatchId||'')!==batch);
 before.v12=before.v12||{};
 for(const key of ['yearClosings','yearClosingReports','inventoryCarryForwards'])if(Array.isArray(before.v12[key]))before.v12[key]=before.v12[key].filter(x=>String(x.closingBatchId||'')!==batch&&!stockIds.has(String(x.id)));
 if(Array.isArray(before.v12.journalEntries))before.v12.journalEntries=before.v12.journalEntries.filter(x=>String(x.id)!==journalId);
 if(Array.isArray(before.v12.journalLines))before.v12.journalLines=before.v12.journalLines.filter(x=>String(x.journalId)!==journalId);
 before.settings=before.settings||{};
 restoreFields(before.settings,base.settings,['academicYearId','academicYearLabel','financialYearId','closedYearIds']);
 deferCopiedCloseDefinitions448(base,before,closing);
 // Do not introduce a synthetic active year different from the confirmed one.
 return {before,closed};
}
function reopenCheckpoint(base,target,closing){
 const checkpoint=copy(target),source=String(closing.fromYearId),inSource=x=>yearOf(x)===source;
 for(const key of strictTables){if(!Array.isArray(base[key])&&!Array.isArray(checkpoint[key]))continue;checkpoint[key]=[...rows(checkpoint,key).filter(x=>!inSource(x)),...copy(rows(base,key).filter(inSource))];}
  for(const key of lockTables){if(!Array.isArray(base[key])&&!Array.isArray(checkpoint[key]))continue;const next=new Map(rows(target,key).map(x=>[String(x.id),x]));checkpoint[key]=[...rows(checkpoint,key).filter(x=>!inSource(x)),...rows(base,key).filter(inSource).map(x=>{const row=copy(x);restoreFields(row,next.get(String(x.id)),lockFields);return row;})];}
 const openingJournal=String(closing.openingJournalId||''),nextJ=new Map(rows(target.v12,'journalEntries').map(x=>[String(x.id),x]));
 checkpoint.v12=checkpoint.v12||{};
 checkpoint.v12.journalEntries=[...rows(checkpoint.v12,'journalEntries').filter(x=>!inSource(x)),...rows(base.v12,'journalEntries').filter(inSource).map(x=>copy(String(x.id)===openingJournal?nextJ.get(String(x.id))||x:x))];
 const sourceJ=new Set(rows(base.v12,'journalEntries').filter(inSource).map(x=>String(x.id)));
 checkpoint.v12.journalLines=[...rows(checkpoint.v12,'journalLines').filter(x=>!sourceJ.has(String(x.journalId))),...copy(rows(base.v12,'journalLines').filter(x=>sourceJ.has(String(x.journalId))))];
 return checkpoint;
}
function plan(base,target){
 const existing=new Map(rows(base.v12,'yearClosings').map(x=>[String(x.id),x])),closings=rows(target.v12,'yearClosings');
 const added=closings.filter(x=>posted(x)&&!posted(existing.get(String(x.id))));
 if(added.length===1){const closing=added[0],image=closePreimage(base,target,closing);if(image)return [{kind:'data',database:image.before},{kind:'close',id:closing.closingBatchId,database:image.closed},{kind:'data',database:target}];}
 const reopened=closings.filter(x=>x.status==='reopened'&&posted(existing.get(String(x.id))));
 if(!added.length&&reopened.length===1)return [{kind:'reopen',id:reopened[0].closingBatchId,database:reopenCheckpoint(base,target,reopened[0])},{kind:'data',database:target}];
 return [{kind:'data',database:target}];
}
return {plan};
});
