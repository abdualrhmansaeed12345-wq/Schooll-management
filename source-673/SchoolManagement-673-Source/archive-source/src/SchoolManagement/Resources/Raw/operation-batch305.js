(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolOperationBatch305=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const atomic=new Set(['years','financialYears','academicStages292','gradeLevels292','classes','classCurricula','classSubjects','invoices','financialVouchers','payments','expenses','salaryTransactions','salaryDeductions','openingBalances','bookPurchases','purchaseReturns','studentInvoiceReturns','financialAccounts','inventoryMovements292','inventoryOpeningBalances','stockTransfers','stockAdjustments']);
// Attachment metadata and its actor audit must reach validation together.
atomic.add('studentAttachments292');
// Commit the transport record and actor audit together, including pending imports.
const transportRoots432=new Set(['buses','routes','transportAssignments','transportPolicies292','routeStops292','transportRequests292','transportWaitlist292','transportHistory292','transportTrips292','transportTripEvents292','vehicleMaintenance292','fuelTransactions292','vehicleDocuments292','vehicleIncidents292','transportGps292']);
transportRoots432.forEach(table=>atomic.add(table));
// Calendar mirrors share one business operation even when a financial graph
// already depends on one period row. This selector never mutates delta bytes.
function calendarChanges490(changes,target){
 const fields=new Set(['schoolDayStart','lessonCount','lessonDurationMinutes','periodDuration','classDuration','breakAfterPeriod','breakMinutes','weeklyPeriods','maxSubjectPerDay','term1Start','term1End','term2Start','term2End']);
 const calendarPath=c=>['lessonPeriods','terms','termStates'].includes(c.path?.[0])||c.path?.[0]==='settings'&&fields.has(c.path[1])||c.path?.[0]==='v12'&&c.path[1]==='schoolCalendar';
 if(!changes.some(c=>c.ensureCollection!==true&&calendarPath(c)))return [];
 const ledger=new Map((target?.v12?.operationLedger||[]).map(row=>[String(row.id),row])),audit=new Map((target?.v12?.academicStructureAudit292||[]).map(row=>[String(row.id),row]));
 return changes.filter(c=>{
  if(c.ensureCollection===true)return false;
  const p=c.path||[];
  if(calendarPath(c)||p[0]==='timetable')return true;
  if(p[0]==='v6AuditLog')return (c.after?.action||c.before?.action)==='حفظ إعدادات المدرسة — calendar';
  if(p[0]!=='v12')return false;
  const row=c.after?.kind||c.after?.entity?c.after:c.before?.kind||c.before?.entity?c.before:(p[1]==='operationLedger'?ledger:audit).get(String(p[2]?.id));
  return p[1]==='academicStructureAudit292'&&row?.entity==='terms'||p[1]==='operationLedger'&&(row?.kind==='academicStructure292'&&row.entity==='terms'||row?.kind==='settings'&&row.section==='calendar'&&row.recordId==='school-settings:calendar'||row?.table==='timetable');
 });
}
// A pull revision must fit the server's 40 MiB delta envelope even after
// base64 and JSON expansion. Only partition independent, brand-new records
// in matching append order. Never split a replacement, approval or mixed edit.
function attachmentAddBatches(changes){
 const files=[],audits=[],ids=new Set(),events=new Set();
 for(const change of changes){
  const p=change.path,row=change.after;
  if(change.beforeExists!==false||change.afterExists!==true||!row?.id||String(p.at(-1)?.id)!==String(row.id))return null;
  if(p.length===2&&p[0]==='studentAttachments292'){
   if(row.attachmentVersion!==292||row.version!==1||row.replacesId||!row.studentId||
      !Number.isSafeInteger(row.size)||row.size<1||ids.has(String(row.id)))return null;
   ids.add(String(row.id));files.push(change);
  }else if(p.length===3&&p[0]==='v12'&&p[1]==='operationLedger'&&row.kind==='studentAttachment292'&&
     row.table==='studentAttachments292'&&row.action==='add'&&!events.has(String(row.id))){
   events.add(String(row.id));audits.push(change);
  }else return null;
 }
 if(!files.length||files.length!==audits.length)return null;
 const owner=new Map();let count=0,bytes=0;
 for(let i=0;i<files.length;i++){
  const row=files[i].after,audit=audits[i].after;
  if(audit.recordId!==row.id||audit.after?.id!==row.id||audit.after.replacesId||
     String(audit.studentId)!==String(row.studentId)||String(audit.after.studentId)!==String(row.studentId))return null;
  if(bytes&&bytes+row.size>8*1024*1024){count++;bytes=0;}
  owner.set(files[i],count);owner.set(audits[i],count);bytes+=row.size;
 }
 if(!count)return null;
 const batches=Array.from({length:count+1},()=>[]);
 for(const change of changes)batches[owner.get(change)].push(change);
 return batches;
}
function legacyBatches326(changes,target,size=200){
 // Removing/moving an existing guardian is a graph transaction. Sending the
 // guardian deletion before its children/account unlink leaves invalid FKs.
 // New imports still use dependency-ordered batches for large student counts.
 const guardianGraph=changes.some(c=>c.beforeExists===true&&(
  ['guardians','guardianLinks','studentGuardians292'].includes(c.path[0])||
  c.path[0]==='students'&&String(c.before?.guardianId??'')!==String(c.after?.guardianId??'')||
  c.path[0]==='users'&&(c.before?.guardianId!=null||c.after?.guardianId!=null)
  ));
 // A definition and its append-only audit must pass financial validation in
 // the same server transaction, including a single-grade range override.
 const feeGraph=changes.some(c=>c.ensureCollection!==true&&(['feePlans','feeRangePlans'].includes(c.path[0])||c.path[0]==='v12'&&['feePolicies250','feeSettingsAudit292'].includes(c.path[1])));
 if(guardianGraph||feeGraph)return [changes];
 if(changes.some(c=>c.path[0]==='studentAttachments292'))return attachmentAddBatches(changes)||[changes];
 if(changes.some(c=>atomic.has(c.path[0])||c.path[0]==='v12'&&['journalEntries','journalLines','yearClosings','yearReopenings','studentCreditApplications326'].includes(c.path[1])))return [changes];
 // Existing year/definition graph guards above remain atomic.
 const calendar490=calendarChanges490(changes,target);
 if(calendar490.length){
  const initial490=changes.filter(c=>c.ensureCollection===true),used490=new Set([...initial490,...calendar490]),rest490=changes.filter(c=>!used490.has(c));
  return [...(initial490.length?[initial490]:[]),calendar490,...(rest490.length?legacyBatches326(rest490,target,size):[])];
 }
 const definitions=['countries','governorates','directorates','uzlas','guardians'],out=[],groups=new Map(),rest=[],used=new Set();
 const initializations=changes.filter(c=>c.ensureCollection===true);if(initializations.length){out.push(initializations);initializations.forEach(c=>used.add(c));}
 const push=list=>{for(let i=0;i<list.length;i+=size)out.push(list.slice(i,i+size));};for(const table of definitions){const list=changes.filter(c=>!used.has(c)&&c.path[0]===table);list.forEach(c=>used.add(c));push(list);}
 const links=new Map((target.studentGuardians292||[]).map(l=>[String(l.id),String(l.studentId)])),enrollments=new Map((target.enrollments||[]).map(l=>[String(l.id),String(l.studentId)]));
 for(const c of changes){if(used.has(c))continue;const id=c.path.find(x=>typeof x==='object')?.id,student=c.path[0]==='students'?id:c.path[0]==='studentGuardians292'?(c.after?.studentId||c.before?.studentId||links.get(String(id))):c.path[0]==='enrollments'?(c.after?.studentId||c.before?.studentId||enrollments.get(String(id))):null;
  if(student!=null){const key=String(student),list=groups.get(key)||[];list.push(c);groups.set(key,list);}else rest.push(c);
 }
 let chunk=[];for(const list of groups.values()){if(chunk.length&&chunk.length+list.length>size){out.push(chunk);chunk=[];}chunk.push(...list);if(chunk.length>=size){out.push(chunk);chunk=[];}}if(chunk.length)out.push(chunk);push(rest);return out.length?out:[[]];
}
// A financial document is atomic with its effects and changed prerequisites,
// not with every unrelated edit present in the same local snapshot.
const financeTables326=new Set(['recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534','invoices','financialVouchers','payments','expenses','salaryTransactions','salaryDeductions','openingBalances','bookPurchases','purchaseInvoices','purchaseReturns','studentInvoiceReturns','financialAccounts','inventoryMovements292','inventoryOpeningBalances','stockTransfers','stockAdjustments','v12.accounts','v12.journalEntries','v12.journalLines','v12.studentCreditApplications326']);
// A newly created operational cost center and its existing financial audit
// are prerequisites of every linked voucher in the same offline snapshot.
const refs326={obligationId:['recurringObligations534'],dueId:['recurringDues534'],recurringPaymentId:['recurringPayments534'],giftJournalId392:['v12.journalEntries'],giftReturnJournalId392:['v12.journalEntries'],studentId:['students'],guardianId:['guardians'],staffId:['staff'],teacherId:['staff'],employeeId:['staff'],classId:['classes'],classroomId:['classes'],yearId:['years'],academicYearId:['years'],financialYearId:['financialYears'],invoiceId:['invoices'],uniformInvoiceId571:['invoices'],uniformFeePlanId571:['feePlans'],uniformPolicyId571:['schoolSupplies'],uniformPolicyId734:['schoolSupplies'],targetInvoiceId:['invoices'],sourceInvoiceId:['invoices'],voucherId:['financialVouchers'],correctsVoucherId:['financialVouchers'],correctedByVoucherId:['financialVouchers'],paymentId:['payments'],expenseId:['expenses'],journalId:['v12.journalEntries'],reversesJournalId:['v12.journalEntries'],openingBalanceId:['openingBalances'],openingBalanceId326:['openingBalances'],sourceOpeningBalanceId:['openingBalances'],targetOpeningBalanceId:['openingBalances'],accountId:['financialAccounts','v12.accounts'],financialAccountId:['financialAccounts'],supplierId:['suppliers'],vendorId:['suppliers'],purchaseId:['bookPurchases','purchaseInvoices'],purchaseInvoiceId:['bookPurchases','purchaseInvoices'],feePlanId:['feePlans'],feeRangePlanId:['feeRangePlans'],bookId:['schoolBooks','books'],itemId:['schoolBooks','schoolSupplies','inventoryItems292'],warehouseId:['schoolWarehouses','warehouses'],routeId:['routes'],busId:['buses'],transportAssignmentId:['transportAssignments'],userId:['users'],bankAccountId:['v12.onlineBankAccounts'],requestId:['transportRequests292','v12.onlinePaymentRequests','v12.paymentRequests','v12.registrationRequests'],glAccountId:['v12.accounts'],revenueAccountId:['v12.accounts'],costCenterId:['v12.costCenters','financialCostCenters292'],currency:['currencies'],currencyCode:['currencies'],accountCurrency:['currencies'],receivedCurrency:['currencies'],originalCurrency326:['currencies'],branchId:['branches','v12.branches250'],countryId:['countries'],governorateId:['governorates'],directorateId:['directorates'],uzlaId:['uzlas']};
const sources326={invoice:['invoices'],invoices:['invoices'],voucher:['financialVouchers'],financialVouchers:['financialVouchers'],payment:['payments'],payments:['payments'],expense:['expenses'],expenses:['expenses'],salary:['salaryTransactions'],salaryTransactions:['salaryTransactions'],purchase:['bookPurchases','purchaseInvoices'],bookPurchases:['bookPurchases'],purchaseReturn:['purchaseReturns'],studentInvoiceReturn:['studentInvoiceReturns'],studentCreditApplication326:['v12.studentCreditApplications326'],studentCreditApplications326:['v12.studentCreditApplications326'],reversal:['v12.journalEntries'],'purchase-reversal':['v12.journalEntries'],openingBalance:['openingBalances'],openingBalances:['openingBalances']};
const key326=(table,id)=>table+'|'+String(id);
function financialGroups326(changes,target){
 const nodes=[],byRecord=new Map(),byId=new Map(),initial=[];
 for(const change of changes){if(change.ensureCollection===true){initial.push(change);continue;}const path=change.path||[],at=path.findIndex(x=>x&&typeof x==='object'&&x.id!=null),table=at>=0?path.slice(0,at).join('.'):path.join('.'),id=at>=0?String(path[at].id):'',key=at>=0?key326(table,id):'@'+table;let n=byRecord.get(key);if(!n){n={index:nodes.length,key,table,id,changes:[],prefix:at>=0?path.slice(0,at+1):path,financial:financeTables326.has(table)||table.startsWith('v12.ledger250')};nodes.push(n);byRecord.set(key,n);if(id){const list=byId.get(id)||[];list.push(n);byId.set(id,list);}}n.changes.push(change);}
 if(!nodes.some(n=>n.financial))return null;
 // Long restored document/account chains must not consume the call stack.
 // Keep the same union direction and compress every traversed parent to its root.
 const parents=nodes.map((_,i)=>i),find=i=>{let root=i;while(parents[root]!==root)root=parents[root];while(parents[i]!==i){const next=parents[i];parents[i]=root;i=next;}return root;},join=(a,b)=>{const x=find(a.index),y=find(b.index);if(x!==y)parents[y]=x;},tableMaps=new Map();
 const lookup=(table,id)=>{if(!tableMaps.has(table)){let list=target;for(const part of table.split('.'))list=list?.[part];tableMaps.set(table,new Map((Array.isArray(list)?list:[]).filter(Boolean).map(x=>[String(x.id),x])));}return tableMaps.get(table).get(String(id));};
 const walked=new Set();const edge=function*(node,table,id){if(id==null||typeof id==='object'||String(id)==='')return;const key=key326(table,id),other=byRecord.get(key);if(other)join(node,other);else if(financeTables326.has(table)){const seen=node.index+'|'+key;if(!walked.has(seen)){walked.add(seen);yield scan(node,lookup(table,id));}}};
 const anyId=(node,id)=>{for(const other of byId.get(String(id))||[])join(node,other);};
 const adjustment=function*(node,id){const p=String(id||'').split('|');if(p.length!==4||p[0]!=='MA326')return;try{yield edge(node,'v12.journalEntries',decodeURIComponent(p[1]));yield edge(node,p[2]==='student'?'students':p[2]==='staff'?'staff':'suppliers',decodeURIComponent(p[3]));}catch{}};
 const journalSources=new Map();for(const n of nodes){n.row=n.id?lookup(n.table,n.id):null;const row=n.row||n.changes.find(c=>c.after&&typeof c.after==='object')?.after||n.changes.find(c=>c.before&&typeof c.before==='object')?.before;if(row&&n.table==='v12.journalEntries'&&row.sourceType&&row.sourceId!=null){const key=String(row.sourceType)+'|'+String(row.sourceId),list=journalSources.get(key)||[];list.push(n);journalSources.set(key,list);}n.full=row;}
 const source=function*(node,type,id){if(id==null)return;const tables=sources326[type];if(tables)for(const table of tables)yield edge(node,table,id);else{anyId(node,id);if(type==='purchase-amendment'){for(const n of nodes)if(['bookPurchases','purchaseInvoices'].includes(n.table)&&n.full&&String(id)===n.id+'-'+Number(n.full.accountingRevision||0))join(node,n);}}for(const other of journalSources.get(String(type)+'|'+String(id))||[])join(node,other);};
 const scan=function*(node,value){if(!value||typeof value!=='object')return;if(Array.isArray(value)){for(const v of value)yield scan(node,v);return;}
  if(value.table&&value.recordId!=null)yield edge(node,String(value.table),value.recordId);
  if(value.sourceType&&value.sourceId!=null)yield source(node,String(value.sourceType),value.sourceId);
  if(value.journalSourceType&&value.journalSourceId!=null)yield source(node,String(value.journalSourceType),value.journalSourceId);
  if(value.documentType&&value.documentId!=null){if(value.documentType==='journalAdjustment')yield adjustment(node,value.documentId);else yield source(node,String(value.documentType),value.documentId);}
  if(value.targetType&&value.targetId!=null){if(value.targetType==='adjustment')yield adjustment(node,value.targetId);else yield source(node,value.targetType==='opening'?'openingBalance':String(value.targetType),value.targetId);}
  for(const [field,v] of Object.entries(value)){if(['sourceAdjustmentId','targetAdjustmentId'].includes(field))yield adjustment(node,v);else if(refs326[field])for(const table of refs326[field])yield edge(node,table,v);else if(field==='parentId')yield edge(node,node.table,v);else if(/Id(?:326)?$/.test(field)&&v!=null&&typeof v!=='object')anyId(node,v);else if(['recipients','recipientUserIds'].includes(field)&&Array.isArray(v))for(const id of v)yield edge(node,'users',id);if(v&&typeof v==='object')yield scan(node,v);}
 };
 // Resume nested historical scans through explicit frames, preserving the
 // original depth-first order. Throw child errors back into their parent so
 // the established adjustment try/catch retains its exact narrow behavior.
 function runScan447(node,value){const frames=[scan(node,value)];let failed=false,error;
  while(frames.length){let step;try{step=failed?frames.at(-1).throw(error):frames.at(-1).next();failed=false;}catch(caught){frames.pop();if(!frames.length)throw caught;failed=true;error=caught;continue;}
   if(step.done)frames.pop();else frames.push(step.value);
  }
 }
 for(const n of nodes){runScan447(n,n.full);for(const c of n.changes){runScan447(n,c.before);runScan447(n,c.after);const leaf=c.path.at(-1);if(typeof leaf==='string'){runScan447(n,{[leaf]:c.before});runScan447(n,{[leaf]:c.after});}}}
 // These core-generated notices omit an invoice/assignment reference. Bind
 // them to the changed financial or transport record for their actual party;
 // sending a cancellation first would make its complete replay reject before
 // the separate notice could arrive. Other school notices remain independent.
 for(const notice of nodes)if(notice.table==='v12.notifications'&&/^(?:TRN-NOT-|NOT-DEL-|NOT-CANCEL-)/.test(notice.id)){
  for(const record of nodes)if(record.financial||transportRoots432.has(record.table)){
   if(['studentId','staffId'].some(key=>notice.full?.[key]!=null&&String(notice.full[key])!==''&&record.full?.[key]!=null&&String(notice.full[key])===String(record.full[key]))&&(!notice.full?.yearId||!record.full?.yearId||String(notice.full.yearId)===String(record.full.yearId)))join(notice,record);
  }
 }
 // A registration/enrollment is a prerequisite even when the global student
 // already exists and no student identity field changed in this snapshot.
 const studentFinance=new Map();for(const n of nodes)if(n.financial&&n.full?.studentId!=null){const k=String(n.full.studentId)+'|'+String(n.full.yearId??n.full.academicYearId??''),list=studentFinance.get(k)||[];list.push(n);studentFinance.set(k,list);}
 for(const n of nodes)if(n.table==='enrollments'&&n.full?.studentId!=null)for(const other of studentFinance.get(String(n.full.studentId)+'|'+String(n.full.yearId??''))||[])join(n,other);
 // A coarse replacement (old imports/legacy ledger snapshots) cannot be split
 // below its actual delta path. Keep its descendants in the same transaction.
 for(const n of nodes)if(!n.id)for(const other of nodes)if(n!==other&&n.prefix.length<=other.prefix.length&&n.prefix.every((p,i)=>JSON.stringify(p)===JSON.stringify(other.prefix[i])))join(n,other);
 const uncertain=nodes.filter(n=>n.financial&&(n.table.startsWith('v12.ledger250')||!n.id));if(uncertain.length)for(const n of nodes)if(n.financial)join(uncertain[0],n);
 // Legacy finance audit entries without a record reference still belong to the
 // financial transaction; this conservative fallback never absorbs students.
 for(const n of nodes)if(n.table==='v12.operationLedger'&&!n.full?.recordId&&/finance|financial|invoice|voucher|payment|salary|credit/i.test(String(n.full?.kind||'')))for(const other of nodes)if(other.financial)join(n,other);
 // Preserve existing financial dependency edges while keeping every changed
 // calendar mirror with any period row already absorbed into that component.
 const calendar490=new Set(calendarChanges490(changes,target)),calendarNodes490=nodes.filter(n=>n.changes.some(c=>calendar490.has(c)));
 for(let i=1;i<calendarNodes490.length;i++)join(calendarNodes490[0],calendarNodes490[i]);
 const financialRoots=new Set(nodes.filter(n=>n.financial).map(n=>find(n.index))),components=new Map(),rest=[];
 for(const n of nodes){const root=find(n.index);if(financialRoots.has(root)){const list=components.get(root)||[];list.push(...n.changes);components.set(root,list);}else rest.push(...n.changes);}
 const order=new Map(changes.map((c,i)=>[c,i]));return {initial,financial:[...components.values()].map(list=>list.sort((a,b)=>order.get(a)-order.get(b))),rest};
}
// 557: Every offline geographic import command owns its own guarded rows and
// append-only audit. Previously each geography witness joined *all* rows from
// *all* pending batches, turning a staged Yemen import into one huge wire group.
function geographyPackets557(changes,target,size){
 const geoTables=new Set(['countries','governorates','directorates','uzlas','localities534']);
 const auditChange=c=>c.path?.[0]==='v12'&&c.path?.[1]==='operationLedger'&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='geography534';
 const audits=changes.filter(auditChange);
 if(!audits.length)return null;
 const definitions=changes.filter(c=>geoTables.has(c.path?.[0])&&c.ensureCollection!==true);
 const initial=changes.filter(c=>c.ensureCollection===true);
 const used=new Set([...initial,...audits,...definitions]);
 const catalog=typeof module==='object'&&module.exports?require('./geography-catalog534.js'):globalThis.SchoolGeographyCatalog534;
 if(!catalog||!Array.isArray(catalog.countries))throw Object.assign(Error('كتالوج المناطق غير متاح لتجميع دفعات المزامنة.'),{code:'GEOGRAPHY_CATALOG_UNAVAILABLE'});
 const plans=audits.map(audit=>{
  const event=audit.after,command=event.command||{},table=command.table,action=command.action;
  const ids=new Set((event.result?.ids||[]).map(String));
  const keys=new Set();
  if(action==='catalog'||action==='catalogStage'){
   const tables=action==='catalogStage'?[table]:['countries','governorates','directorates','uzlas'];
   for(const t of tables){
    const records=catalog[t];
    if(!Array.isArray(records))throw Error('مستوى المناطق الموثق غير متاح: '+String(t));
    const from=action==='catalogStage'?command.start:0,end=action==='catalogStage'?command.start+command.limit:records.length;
    if(!Number.isInteger(from)||!Number.isInteger(end)||from<0||end>records.length||end<from)
     throw Error('نطاق دفعة المناطق غير صالح ولا يمكن فصل تدقيقه.');
    for(let i=from;i<end;i++)keys.add(t+'|'+String(records[i].key));
   }
  }else if(!['upsert','import'].includes(action))throw Error('نوع تدقيق جغرافي غير معروف: '+String(action));
  return {audit,table,action,ids,keys,changes:[audit]};
 });
 const parent=plans.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);};
 // A field delta contains a scalar (including false or an empty string),
 // not a full record. Resolve its owner from the authoritative target row.
 // Keep the exact delta and audit together; never rewrite an original receipt.
 const targetRows=new Map([...geoTables].map(t=>[t,new Map((Array.isArray(target?.[t])?target[t]:[]).map(r=>[String(r.id),r]))]));
 for(const change of definitions){
  const path=change.path||[],table=path[0],id=path[1]?.id;
  const row=path.length===2?(change.afterExists?change.after:change.before):targetRows.get(table)?.get(String(id));
  if(id==null||!row||typeof row!=='object'||String(row.id)!==String(id))throw Error('مسار تعريف المنطقة غير قابل للتجميع الآمن: '+String(table));
  const matches=[];
  for(let i=0;i<plans.length;i++){
   const p=plans[i];
   if(p.action==='upsert'||p.action==='import'){
    if(p.table===table&&p.ids.has(String(path[1].id)))matches.push(i);
   }else if(p.keys.has(table+'|'+String(row.sourceKey534||'')))matches.push(i);
  }
  if(!matches.length)throw Error('وجدت منطقة دون أمر استيراد موثق: '+table+' / '+String(path[1].id)+'. احتفظ بعملية المزامنة للمراجعة.');
  plans[matches[0]].changes.push(change);
  for(let i=1;i<matches.length;i++)join(matches[0],matches[i]);
 }
 const order=new Map(changes.map((c,i)=>[c,i])),merged=new Map();
 for(let i=0;i<plans.length;i++){
  const key=find(i),existing=merged.get(key)||[];
  existing.push(...plans[i].changes);merged.set(key,existing);
 }
 const packets=[...merged.values()].map(group=>group.sort((a,b)=>order.get(a)-order.get(b)));
 // Limit wire changes while preserving each exact command and linked audit.
 // Historical one-shot catalog/imports may exceed this limit; never split
 // their evidence or silently declare them synchronized.
 for(const group of packets)if(group.length>200&&!group.some(c=>c.after?.kind==='geography534'&&c.after?.action==='catalog'))throw Object.assign(
  Error('دفعة مناطق قديمة تضم '+group.length+' تغييرات مترابطة؛ تحتاج تصحيحًا موثقًا دون تقسيم سجلات التدقيق.'),{code:'GEOGRAPHY_AUDIT_GROUP_TOO_LARGE557'});
 const rest=changes.filter(c=>!used.has(c));
 return [...(initial.length?[initial]:[]),...packets,...(rest.length?batches(rest,target,size):[])];
}

function rawBatches348(changes,target,size=200){
 // A removed year and its append-only tombstone must be delivered in one transaction.
 const deletion674=changes.some(c=>c.path?.[0]==='years'&&c.path.length===2&&c.beforeExists===true&&c.afterExists===false);
 if(deletion674){
  const selected=changes.filter(c=>c.path?.[0]==='deletedYears'||c.path?.[0]==='years'&&c.path.length===2&&c.beforeExists===true&&c.afterExists===false);
  const used=new Set(selected),rest=changes.filter(c=>!used.has(c));
  return [selected,...(rest.length?batches(rest,target,size):[])];
 }
 const imports528=changes.filter(c=>c.path?.length===3&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&c.beforeExists===false&&c.after?.kind==='studentImportGeography528');
 if(imports528.length){
  const ids=new Set(imports528.flatMap(c=>c.after.addresses.map(a=>String(a.studentId)))),students=(target.students||[]).filter(s=>ids.has(String(s.id))),guardians=new Set(students.map(s=>String(s.guardianId))),enrollments=new Map((target.enrollments||[]).map(e=>[String(e.id),e])),links=new Map((target.studentGuardians292||[]).map(e=>[String(e.id),e]));
  const selected=changes.filter(c=>c.ensureCollection===true||imports528.includes(c)||['countries','governorates','directorates','uzlas'].includes(c.path?.[0])||c.path?.[0]==='students'&&ids.has(String(c.path[1]?.id))||c.path?.[0]==='guardians'&&guardians.has(String(c.path[1]?.id))||c.path?.[0]==='enrollments'&&ids.has(String(c.after?.studentId||c.before?.studentId||enrollments.get(String(c.path[1]?.id))?.studentId))||c.path?.[0]==='studentGuardians292'&&ids.has(String(c.after?.studentId||c.before?.studentId||links.get(String(c.path[1]?.id))?.studentId)));
  // Generated sections and their existing academic witnesses are prerequisites.
  if(changes.some(c=>['classes','gradeLevels292','classCurricula'].includes(c.path?.[0])))return[changes];
  const used=new Set(selected),rest=changes.filter(c=>!used.has(c));return[selected,...(rest.length?batches(rest,target,size):[])];
 }
 const geoPackets557=geographyPackets557(changes,target,size);if(geoPackets557)return geoPackets557;
 const corrections526=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.beforeExists===false&&c.after?.kind==='studentGender526');
 if(corrections526.length){const ids=new Set(corrections526.map(c=>String(c.after.studentId))),enrollments=new Map((target.enrollments||[]).map(e=>[String(e.id),e]));const selected=changes.filter(c=>c.ensureCollection===true||corrections526.includes(c)||c.path?.[0]==='students'&&ids.has(String(c.path[1]?.id))||c.path?.[0]==='enrollments'&&ids.has(String(c.after?.studentId||c.before?.studentId||enrollments.get(String(c.path[1]?.id))?.studentId))),used=new Set(selected),rest=changes.filter(c=>!used.has(c));return[selected,...(rest.length?batches(rest,target,size):[])];}

 // A historical import is one academic transaction even when its year and
 // classes already exist. Its exact affected rows stay with its replay witness;
 // unrelated invoices and other edits retain independent receipt groups.
 const history452=changes.filter(c=>c.path?.length===3&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&c.path[2]?.id!=null&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='historicalResults452'&&c.after.action==='importHistoricalResults'&&c.after.version===1&&Array.isArray(c.after.affected)&&Array.isArray(c.after.references));
 if(history452.length){
  const parents452=history452.map((_,i)=>i),find452=i=>{while(parents452[i]!==i){parents452[i]=parents452[parents452[i]];i=parents452[i];}return i;},join452=(a,b)=>{a=find452(a);b=find452(b);if(a!==b)parents452[b]=a;},owners452=new Map();
  for(let i=0;i<history452.length;i++)for(const ref of history452[i].after.affected){const key=ref.table+'|'+String(ref.id);if(owners452.has(key))join452(i,owners452.get(key));else owners452.set(key,i);}
  for(let i=0;i<history452.length;i++)for(const ref of history452[i].after.references){const owner=owners452.get(ref.table+'|'+String(ref.id));if(owner!==undefined)join452(i,owner);}
  const initials452=changes.filter(c=>c.ensureCollection===true),used452=new Set(initials452),groups452=new Map(),witnesses452=new Map(history452.map((c,i)=>[c,i]));
  for(const change of changes){if(used452.has(change))continue;const p=change.path||[],recordAt=p.findIndex(x=>x&&typeof x==='object'&&x.id!=null),key=recordAt<0?'':p.slice(0,recordAt).join('.')+'|'+String(p[recordAt].id),index=witnesses452.has(change)?witnesses452.get(change):owners452.get(key);if(index===undefined)continue;const group=find452(index),items=groups452.get(group)||[];items.push(change);groups452.set(group,items);used452.add(change);}
  const rest452=changes.filter(c=>!used452.has(c));return [...(initials452.length?[initials452]:[]),...groups452.values(),...(rest452.length?batches(rest452,target,size):[])];
 }
 // The branch definition, main-branch transfer and assigned accounts have one ACK.
 // Other invoices, grades and account passwords are not absorbed into this group.
 const branchChanges415=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='branches250');
 if(branchChanges415.length){
  const userIds415=new Set();
  for(const c of branchChanges415){const id=c.path.find(x=>x&&typeof x==='object')?.id,row=(target?.v12?.branches250||[]).find(b=>String(b.id)===String(id));for(const value of [row,c.before,c.after])if(value&&typeof value==='object')for(const k of ['managerUserId','controllerUserId'])if(value[k])userIds415.add(String(value[k]));if(['managerUserId','controllerUserId'].includes(c.path.at(-1)))for(const value of [c.before,c.after])if(value)userIds415.add(String(value));}
  const ledger415=new Map((target?.v12?.operationLedger||[]).map(r=>[String(r.id),r]));
  const selected415=c=>branchChanges415.includes(c)||c.path?.[0]==='users'&&(c.ensureCollection===true||userIds415.has(String(c.path[1]?.id)))||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&(c.ensureCollection===true||((c.after?.table||ledger415.get(String(c.path[2]?.id))?.table)==='branches250'));
  const branch415=changes.filter(selected415),taken415=new Set(branch415),rest415=changes.filter(c=>!taken415.has(c));
  return [branch415,...(rest415.length?batches(rest415,target,size):[])];
 }

 // 546: A new year close cannot own earlier independent inventory policy
 // edits, nor rewrite academic/audit history. The durable queue is not touched.
 // Inventory definitions and their exact append-only witness are emitted by
 // the EXISTING 495 policy group before the lifecycle group below.
 // Inventory definitions own their exact append-only witnesses and policy
 // mirror. Count-based slicing must not separate these from the saved record,
 // and an unrelated setting must not widen the server's guarded exception.
 // This planner only handles new deltas; durable originals are never rewritten.
 const inventoryDefinitions495=new Set(['inventoryPolicies292','inventoryCategories292','inventoryUnits292','warehousePermissions292','schoolSupplies']);
 const inventoryAudit495=c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&inventoryDefinitions495.has(c.after.table);
 if(changes.some(c=>c.ensureCollection!==true&&(inventoryDefinitions495.has(c.path?.[0])||inventoryAudit495(c)))){
  const initial495=changes.filter(c=>c.ensureCollection===true),group495=changes.filter(c=>c.ensureCollection!==true&&(inventoryDefinitions495.has(c.path?.[0])||c.path?.[0]==='settings'&&c.path[1]==='inventoryManagement292'||inventoryAudit495(c))),used495=new Set([...initial495,...group495]),rest495=changes.filter(c=>!used495.has(c));
  if(group495.length>200)throw Object.assign(Error('تعديلات تعريفات المخزون تتجاوز 200 تغيير مترابط؛ بقيت محفوظة للمراجعة ولم تفصل عن تدقيقها.'),{code:'INVENTORY_DEFINITION_GROUP_TOO_LARGE495'});
  return [...(initial495.length?[initial495]:[]),group495,...(rest495.length?batches(rest495,target,size):[])];
 }
 // 546: when a close is present, reject contamination BEFORE producing a
 // single large, incorrect year-close operation. This is a local preflight
 // rejection, not a bypass of the server's immutable-history guards. Keep
 // every original pending outbox part unchanged for review.
 const lifecycle546=changes.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1])&&c.ensureCollection!==true);
 if(lifecycle546){
  const historical546=changes.find(c=>c.ensureCollection!==true&&(
   // An entirely NEW append-only audit record for the close is permitted;
   // existing audit records must never be rewritten or removed.
   c.path?.[0]==='v6AuditLog'&&c.beforeExists===true||
   ['grades','monthlyAssessments'].includes(c.path?.[0])||
   c.path?.[0]==='v12'&&['gradeSubmissions','officialResultImports','gradePublications425'].includes(c.path[1])
  ));
  if(historical546){
   const path=historical546.path||[],id=path.find(part=>part&&typeof part==='object'&&part.id!=null)?.id;
   const location=path.filter(part=>typeof part==='string').join('.')+(id==null?'':' / '+String(id));
   const error=Error('لا يمكن ضم تغيير تدقيق أو درجات سابقة إلى معاملة إقفال السنة: '+location+'. راجع العملية الأصلية وأقرّها بصورة مستقلة في مركز المزامنة قبل الإقفال؛ لم تُنشأ معاملة إقفال جديدة.');
   error.code='YEAR_CLOSE_UNRELATED_HISTORY546';
   error.path=path;
   throw error;
  }
  return [changes];
 }
 // Keep each saved procurement operation and its audited record effects atomic.
 // The server independently replays the business effects; no unrelated money,
 // year close or inventory transfer can use this scope.
 const procurement583=new Set(['supplierItemPrices292','purchaseRequests292','purchaseOrders292','goodsReceipts292','inventoryMovements292','supplyMovements']);
 const procAudit583=c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='inventoryManagement292'&&procurement583.has(c.after.table);
 if(changes.some(c=>procAudit583(c)&&(c.after.table!=='inventoryMovements292'||['fabricPurchase697','readyUniformPurchase708','uniformBatch697'].includes(c.after.after?.sourceType)))){
  const initial=changes.filter(c=>c.ensureCollection===true),group=changes.filter(c=>c.ensureCollection!==true&&(procurement583.has(c.path?.[0])||procAudit583(c)||c.path?.[0]==='v12'&&['journalEntries','journalLines'].includes(c.path[1])&&String(c.after?.id||'').startsWith('JF-uniformStock708-')||c.path?.[0]==='settings'&&c.path[1]==='inventoryManagement292')),used=new Set([...initial,...group]),rest=changes.filter(c=>!used.has(c));
  if(group.length>200)throw Object.assign(Error('مجموعة المشتريات تتجاوز حد العملية الواحدة؛ بقيت محفوظة دون فصل تدقيقها.'),{code:'PROCUREMENT_GROUP_TOO_LARGE583'});
  return [...(initial.length?[initial]:[]),group,...(rest.length?batches(rest,target,size):[])];
 }
 // A normal book receipt, its stock decision, optional gift journal and exact
 // reservation/request witnesses are one guarded effect. Independent book
 // deliveries and financial documents retain their own receipt groups.
 const receipts495=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='inventoryManagement292'&&c.after.table==='studentItemDeliveries292'&&['deliver','return'].includes(c.after.action)&&['book','supply'].includes(c.after.after?.itemType)&&c.after.after.deliveryType==='normal');
 if(receipts495.length){
  const key495=(table,id)=>JSON.stringify([table,String(id)]),parents495=receipts495.map((_,i)=>i),owners495=new Map();
  const find495=i=>{while(parents495[i]!==i){parents495[i]=parents495[parents495[i]];i=parents495[i];}return i;};
  const own495=(table,id,i)=>{const key=key495(table,id),prior=owners495.get(key);if(prior===undefined)owners495.set(key,i);else{const a=find495(prior),b=find495(i);if(a!==b)parents495[b]=a;}};
  const append495=(map,key,row)=>{const list=map.get(key)||[];list.push(row);map.set(key,list);},pair495=row=>JSON.stringify(['yearId','classId','studentId'].map(key=>String(row[key]??'')).concat(String(row.bookId??row.itemId??'')));
  const books495=new Map(),reservations495=new Map(),journals495=new Map(),lines495=new Map();
  for(const book of target?.bookDistributions||[])append495(books495,pair495(book),book);
  for(const reservation of target?.inventoryReservations292||[])if(['book','supply'].includes(reservation.itemType)&&reservation.sourceId)append495(reservations495,JSON.stringify([reservation.sourceId,reservation.itemId,reservation.warehouseId].map(String)),reservation);
  for(const journal of target?.v12?.journalEntries||[]){if(!['bookGift392','bookGiftReturn392'].includes(journal.sourceType))continue;const source=String(journal.sourceId||''),at=source.lastIndexOf('-');if(at>0&&/^[1-9][0-9]*$/.test(source.slice(at+1)))append495(journals495,source.slice(0,at),journal);}
  for(const line of target?.v12?.journalLines||[])append495(lines495,String(line.journalId),line);
  for(let i=0;i<receipts495.length;i++){
   const row=receipts495[i].after.after,pair=pair495(row);own495('studentItemDeliveries292',row.id,i);own495('book-pair495',pair,i);
   if(row.requestId)own495('inventoryRequests292',row.requestId,i);
   if(row.itemType==='supply')for(const journal of target?.v12?.journalEntries||[])if(['uniformStock708-delivery','uniformStock708-return','uniformStock708-gift','uniformStock708-giftReturn'].includes(journal.sourceType)&&String(journal.sourceId)===String(row.id)){own495('v12.journalEntries',journal.id,i);for(const line of lines495.get(String(journal.id))||[])own495('v12.journalLines',line.id,i);}
   if(row.itemType==='supply')for(const movement of target?.inventoryMovements292||[])if(movement.sourceType==='studentItemDelivery292'&&String(movement.sourceId)===String(row.id))own495('inventoryMovements292',movement.id,i);
   for(const reservation of row.invoiceId?reservations495.get(JSON.stringify([row.invoiceId,row.itemId,row.warehouseId].map(String)))||[]:[])own495('inventoryReservations292',reservation.id,i);
   for(const book of books495.get(pair)||[]){own495('bookDistributions',book.id,i);for(const journal of journals495.get(String(book.id))||[]){own495('v12.journalEntries',journal.id,i);for(const line of lines495.get(String(journal.id))||[])own495('v12.journalLines',line.id,i);}}
  }
  const owner495=c=>{const p=c.path||[];if(p[0]==='v12'&&p[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292')return owners495.get(key495(c.after.table,c.after.recordId));if(p[0]==='v12'&&p[1]==='notifications'&&c.after?.type==='inventory')return owners495.get(key495('studentItemDeliveries292',c.after.requestId));const at=p.findIndex(part=>part&&typeof part==='object'&&part.id!=null);return at>0?owners495.get(key495(p.slice(0,at).join('.'),p[at].id)):undefined;};
  const initial495=changes.filter(c=>c.ensureCollection===true),used495=new Set(initial495),groups495=new Map();
  for(let i=0;i<receipts495.length;i++)if(!groups495.has(find495(i)))groups495.set(find495(i),[]);
  for(const change of changes){if(used495.has(change))continue;const owner=owner495(change);if(owner===undefined)continue;groups495.get(find495(owner)).push(change);used495.add(change);}
  for(const group of groups495.values())if(group.length>200)throw Object.assign(Error('آثار سند الكتاب المرتبطة تتجاوز 200 تغيير؛ بقيت محفوظة للمراجعة ولم تقسّم إلى إقرارات جزئية.'),{code:'INVENTORY_RECEIPT_GROUP_TOO_LARGE495'});
  const rest495=changes.filter(c=>!used495.has(c));
  return [...(initial495.length?[initial495]:[]),...groups495.values(),...(rest495.length?batches(rest495,target,size):[])];
 }
 // A reviewed deletion retains its selected rows and exact audit in one ACK.
 // Each user action remains independent when several were saved offline.
 const deletionAudits451=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.beforeExists===false&&c.afterExists===true&&['portalFeedbackLifecycle451','communicationLifecycle451'].includes(c.after?.kind)&&c.after?.action==='delete'&&Array.isArray(c.after?.after?.ids));
 if(deletionAudits451.length){
  const initial451=changes.filter(c=>c.ensureCollection===true),used451=new Set(initial451),groups451=[];
  for(const audit451 of deletionAudits451){const selected451=new Set(audit451.after.after.ids.map(String)),feedback451=audit451.after.kind==='portalFeedbackLifecycle451',list451=changes.filter(c=>{if(c===audit451)return true;if(c.ensureCollection===true)return false;const p=c.path||[];return feedback451?p[0]==='v12'&&p[1]==='portalFeedback'&&selected451.has(String(p[2]?.id)):p[0]==='announcements'&&selected451.has('a:'+String(p[1]?.id))||p[0]==='v12'&&p[1]==='notifications'&&selected451.has('n:'+String(p[2]?.id));});
   if(list451.some(c=>used451.has(c)))throw Error('تداخلت سجلات حذف موثق بين عمليتين؛ راجع أصل العمليتين قبل الإرسال.');list451.forEach(c=>used451.add(c));groups451.push(list451);
  }
  const rest451=changes.filter(c=>!used451.has(c));return [...(initial451.length?[initial451]:[]),...groups451,...(rest451.length?batches(rest451,target,size):[])];
 }
 // A profile form updates two mirrors plus its display defaults and audit.
 // Keep them in one logical commit; count-based batches can otherwise expose
 // conflicting gender policies. The journal still splits wire parts at50.
 const profilePath450=c=>['settings','v12'].includes(c.path?.[0])&&c.path[1]==='schoolProfile';
 if(changes.some(profilePath450)){
  const policy520=target?.v12?.schoolProfile||target?.settings?.schoolProfile;
  const definitions520=new Set(['classes','gradeLevels292','academicStages292','subjects','classSubjects','classCurricula','staffYears']);
  const preparing520=policy520?.educationGender==='mixed'&&policy520?.educationLayout306==='classes'&&policy520?.genderPolicy404?.autoCreateSections===true&&changes.some(c=>definitions520.has(c.path?.[0])&&c.ensureCollection!==true);
  const fields450=new Set(['printHeaderText','printHeaderEnabled','officialPrintHeader','printFooterText','printFooterEnabled','schoolName','schoolNameEn','schoolPhone','schoolEmail','schoolAddress','schoolType','countryDialCode','whatsappDialCode','duplicateNameScope','duplicateStudentScope','timezone','defaultLanguage','dateFormat','absenceNotify','lowGradeNotify','logo','schoolLogo','firstRunSetupRequired']);
  const ledger450=new Map((target?.v12?.operationLedger||[]).map(r=>[String(r.id),r]));
  const selected450=c=>{
   if(preparing520&&(definitions520.has(c.path?.[0])||c.path?.[0]==='settings'&&c.path[1]==='studyTypes250'||c.path?.[0]==='v12'&&c.path[1]==='academicStructureAudit292'))return true;
   if(preparing520&&c.path?.[0]==='v12'&&c.path[1]==='operationLedger'){const row=c.after?.kind?c.after:ledger450.get(String(c.path[2]?.id));if(row?.kind==='academicStructure292')return true;}
   if(profilePath450(c)||c.path?.[0]==='settings'&&fields450.has(c.path[1]))return true;
   if(c.path?.[0]!=='v12'||c.path[1]!=='operationLedger')return false;
   const row=c.after?.kind?c.after:ledger450.get(String(c.path[2]?.id));
   return row?.kind==='settings'&&row.section==='profile'&&row.recordId==='school-settings:profile';
  };
  // A shared empty collection is a prerequisite for independent documents too.
  // Publish its initialization separately so a rejected profile cannot hold it.
  const initial450=changes.filter(c=>c.ensureCollection===true),group450=changes.filter(c=>c.ensureCollection!==true&&selected450(c)),used450=new Set([...initial450,...group450]),rest450=changes.filter(c=>!used450.has(c));
  return [...(initial450.length?[initial450]:[]),group450,...(rest450.length?batches(rest450,target,size):[])];
 }
 // A student day/lesson, compact roster lock and its automatic marks form one
 // business commit. Keep independent days/classes separate; join only cohorts
 // that share the same derived grade row in this offline snapshot.
 const attendanceRoots491=new Set(['attendance','attendancePeriods','attendanceLocks','attendancePeriodLocks']);
 if(!changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='leaveRequests'&&c.ensureCollection!==true)&&changes.some(c=>attendanceRoots491.has(c.path?.[0])&&c.ensureCollection!==true)){
  const initial491=changes.filter(c=>c.ensureCollection===true),used491=new Set(initial491),cohorts491=[],byKey491=new Map(),maps491=new Map();
  const record491=c=>{const table=c.path?.[0],id=c.path?.[1]?.id;if(c.path?.length===2)return c.afterExists&&c.after&&typeof c.after==='object'?c.after:c.before;if(!maps491.has(table))maps491.set(table,new Map((target?.[table]||[]).map(r=>[String(r.id),r])));return maps491.get(table).get(String(id));};
  for(const c of changes){if(c.ensureCollection===true||!attendanceRoots491.has(c.path?.[0]))continue;const row=record491(c),period=['attendancePeriods','attendancePeriodLocks'].includes(c.path[0]),key=row&&row.classId&&row.date?JSON.stringify([period?'period':'daily',String(row.yearId||target?.settings?.academicYearId||''),String(row.classId),row.date,...(period?[String(row.period),String(row.subjectId||'')]:[])]):'invalid:'+JSON.stringify(c.path?.slice(0,2));let group=byKey491.get(key);if(!group){group={row,period,changes:[],parent:cohorts491.length};byKey491.set(key,group);cohorts491.push(group);}group.changes.push(c);used491.add(c);}
  const parent491=i=>{while(cohorts491[i].parent!==i){cohorts491[i].parent=cohorts491[cohorts491[i].parent].parent;i=cohorts491[i].parent;}return i;},gradeLinks491=[];
  const attendance491=typeof require==='function'&&typeof module==='object'&&module.exports?require('./attendance-core.js'):(typeof window==='undefined'?globalThis:window).SchoolAttendanceCore;
  for(const c of changes){if(used491.has(c)||!['grades','monthlyAssessments'].includes(c.path?.[0]))continue;const row=record491(c);if(!row||row.attendanceSource!=='attendance')continue;if(c.path[0]==='grades'&&typeof attendance491?.term!=='function')throw Error('محرك نطاق الحضور غير محمل؛ بقيت العملية الأصلية محفوظة دون تقسيم ناقص.');const owners=cohorts491.flatMap((g,i)=>g.row&&String(g.row.yearId||target?.settings?.academicYearId||'')===String(row.yearId||target?.settings?.academicYearId||'')&&String(g.row.classId)===String(row.classId)&&(c.path[0]==='monthlyAssessments'?String(g.row.date).slice(0,7)===row.month:attendance491.term(target,g.row.date,row.yearId)===row.term)?[i]:[]);if(!owners.length)continue;for(const i of owners.slice(1))cohorts491[parent491(i)].parent=parent491(owners[0]);gradeLinks491.push({c,owner:owners[0]});used491.add(c);}
  // Keep a grade's review/approval evidence with that exact derived row. A
  // workflow receipt must not freeze an earlier score before attendance commits.
  const gradeScope491=(r,table)=>JSON.stringify(['yearId','classId','subjectId','studentId','term','mode','month'].map(k=>String(k==='yearId'?(r?.yearId||target?.settings?.academicYearId||''):k==='mode'?(table==='grades'?'term':table==='monthlyAssessments'?'monthly':r?.mode||(r?.month?'monthly':'term')):r?.[k]??''))),gradeOwners491=new Map(),workflowOwners491=new Map();
  for(const {c,owner}of gradeLinks491)gradeOwners491.set(gradeScope491(record491(c),c.path[0]),owner);
  const nestedRecord491=(c,table)=>c.path.length===3?(c.afterExists?c.after:c.before):(target?.v12?.[table]||[]).find(r=>String(r.id)===String(c.path[2]?.id));
  for(const c of changes){if(used491.has(c)||c.path?.[0]!=='v12'||c.path[1]!=='gradeSubmissions')continue;const row=nestedRecord491(c,'gradeSubmissions'),owner=row&&gradeOwners491.get(gradeScope491(row));if(owner===undefined)continue;gradeLinks491.push({c,owner});workflowOwners491.set(String(row.id),owner);used491.add(c);}
  for(const c of changes){if(used491.has(c)||c.path?.[0]!=='v12'||c.path[1]!=='operationLedger')continue;const row=nestedRecord491(c,'operationLedger'),owner=row?.kind==='gradeWorkflow326'?workflowOwners491.get(String(row.recordId)):undefined;if(owner!==undefined){gradeLinks491.push({c,owner});used491.add(c);}}
  const merged491=new Map();cohorts491.forEach((g,i)=>{const root=parent491(i),list=merged491.get(root)||[];list.push(...g.changes);merged491.set(root,list);});for(const {c,owner}of gradeLinks491)merged491.get(parent491(owner)).push(c);
  // Persist existing registration/definition transactions before attendance
  // that needs their students/enrollments. Unrelated rejected groups remain independent.
  const rest491=changes.filter(c=>!used491.has(c));return [...(initial491.length?[initial491]:[]),...(rest491.length?batches(rest491,target,size):[]),...merged491.values()];
 }
 // A staff decision/day, deductions and its audit have one receipt. Otherwise
 // the request can be approved while a later packet rejects its attendance.
 const staffRoots406=new Set(['staffAttendance','staffAttendanceDays','staffDeductions','leaves']);
 const staffAction406=a=>/^(saveStaffAttendanceDay|postStaffAttendanceDay|resetStaffAttendanceDay|unpostStaffAttendance|importStaffDevice406)$/.test(a||'');
 const requests406=changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='leaveRequests')?new Map((target?.v12?.leaveRequests||[]).map(r=>[String(r.id),r])):null;
 const isStaff406=c=>staffRoots406.has(c.path?.[0])||c.path?.[0]==='v12'&&c.path[1]==='leaveRequests'&&(c.ensureCollection===true||!!(c.after?.staffId||(requests406?.get(String(c.path[2]?.id)))?.staffId))||c.path?.[0]==='settings'&&['staffAttendancePolicy','staffTimeDevices406'].includes(c.path[1])||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&(c.ensureCollection===true||staffAction406(c.after?.action));
 if(changes.some(c=>isStaff406(c)&&c.ensureCollection!==true)){
  const group=changes.filter(isStaff406),used=new Set(group),rest=changes.filter(c=>!used.has(c));
  return [group,...(rest.length?batches(rest,target,size):[])];
 }
 // A locally reviewed cycle and its audit must reach the guard together.
 // Count-based chunks otherwise split the fields of one submission.
 const roleChange=changes.some(c=>c.path?.[0]==='v12'&&['roleTemplates','roleTemplates250'].includes(c.path[1])&&c.ensureCollection!==true);
 if(roleChange){const role=changes.filter(c=>c.path?.[0]==='users'||c.path?.[0]==='v12'&&['roleTemplates','roleTemplates250','roleAudit292'].includes(c.path[1])),used=new Set(role),rest=changes.filter(c=>!used.has(c));return [role,...(rest.length?batches(rest,target,size):[])];}
 const gradeGroups=new Map(),gradeUsed=new Set();
 for(const c of changes){const p=c.path||[];if(p[0]!=='v12'||p[1]!=='gradeSubmissions'||!p[2]?.id)continue;const key=String(p[2].id),group=gradeGroups.get(key)||[];group.push(c);gradeGroups.set(key,group);gradeUsed.add(c);}
 if(gradeGroups.size){const ledger=new Map((target?.v12?.operationLedger||[]).map(r=>[String(r.id),r]));for(const c of changes){const p=c.path||[];if(p[0]!=='v12'||p[1]!=='operationLedger')continue;const row=c.after?.kind?c.after:ledger.get(String(p[2]?.id));const group=row?.kind==='gradeWorkflow326'&&gradeGroups.get(String(row.recordId));if(group){group.push(c);gradeUsed.add(c);}}
  const submissions=new Map((target?.v12?.gradeSubmissions||[]).map(r=>[String(r.id),r]));
  const importScope387=r=>JSON.stringify(['yearId','classId','subjectId','studentId','term','mode','month'].map(k=>String(k==='mode'?(r.mode||(r.month?'monthly':'term')):r[k]??''))),imports387=new Map();for(const [id,group]of gradeGroups){const row=submissions.get(id);if(row?.approvalSource==='manager_import387')imports387.set(importScope387(row),group);}
  if(imports387.size){const records387=new Map(['grades','monthlyAssessments'].map(k=>[k,new Map((target[k]||[]).map(r=>[String(r.id),r]))]));for(const c of changes){const p=c.path||[];if(!records387.has(p[0])||!p[1]?.id)continue;const row=records387.get(p[0]).get(String(p[1].id)),group=row&&imports387.get(importScope387(row));if(group){group.push(c);gradeUsed.add(c);}}}
  const rest=changes.filter(c=>!gradeUsed.has(c)),initial=rest.filter(c=>c.ensureCollection===true),remaining=rest.filter(c=>c.ensureCollection!==true),merged=new Map();for(const [id,list]of gradeGroups){const row=submissions.get(id),prefix={under_review:'reviewed',approved:'approved',published:'published'}[row?.status],batchId=prefix&&row[prefix+'BatchId336'],key=batchId?'batch336:'+batchId:'record:'+id;const groups=merged.get(key)||[];groups.push(list);merged.set(key,groups);}const packets=[];for(const groups of merged.values()){let packet=[],bytes=0;for(const list of groups){const n=JSON.stringify(list).length;if(packet.length&&(packet.length+list.length>8000||bytes+n>8*1024*1024)){packets.push(packet);packet=[];bytes=0;}packet.push(...list);bytes+=n;}if(packet.length)packets.push(packet);}return [...(initial.length?[initial]:[]),...packets,...(remaining.length?batches(remaining,target,size):[])];}
 // Usage, its history and license epoch form one metadata transaction. The
 // existing dependency planner still groups each independent business edit.
 const usage=changes.filter(c=>c.path[0]==='v12'&&['schoolLicenseUsage','schoolLicense','operationCount'].includes(c.path[1]));
 if(usage.length&&changes.length!==usage.length){const metadata=new Set(usage);return [...batches(changes.filter(c=>!metadata.has(c)),target,size),usage];}
 if(usage.length)return [changes];
 // Currency definitions, inventory choice and their settings audit are one
 // atomic configuration graph. Keep coalesced dependent documents together;
 // the transport's existing multipart protocol preserves the byte/row limits.
 if(changes.some(c=>c.ensureCollection!==true&&(c.path?.[0]==='currencies'||c.path?.[0]==='settings'&&c.path[1]==='inventoryCurrencyCode')))return [changes];
 const graph=financialGroups326(changes,target||{});if(!graph)return legacyBatches326(changes,target||{},size);
 const out=[];if(graph.initial.length)out.push(graph.initial);out.push(...graph.financial);if(graph.rest.length)out.push(...legacyBatches326(graph.rest,target||{},size));return out.length?out:[[]];
}
// Snapshot grouping can interleave one append-only audit chain across business
// groups. Condense only strongly connected groups before assigning wire IDs.
// Existing immutable Outbox groups use this graph for atomic server recovery.
function auditCycles348(groups){
 const owners=new Map(),deps=groups.map(()=>new Set());
 groups.forEach((g,i)=>{for(const c of g.changes||[])if(c.path?.[0]==='v12'&&c.path[1]==='auditChain'&&c.after?.hash){const h=c.after.hash;if(owners.has(h)&&owners.get(h)!==i)throw Error('بصمة تدقيق مكررة بين مجموعات المزامنة؛ لم تتغير الأصول.');owners.set(h,i);}});
 groups.forEach((g,i)=>{for(const c of g.changes||[])if(c.path?.[0]==='v12'&&c.path[1]==='auditChain'&&c.after?.prev){const p=owners.get(c.after.prev);if(p!=null&&p!==i)deps[i].add(p);}});
 const index=new Map(),low=new Map(),stack=[],on=new Set(),cycles=[];let next=0;
 // A restored pending queue can contain a long forward dependency chain.
 // Keep the same depth-first order without consuming the WebView call stack.
 for(let start=0;start<groups.length;start++){
  if(index.has(start))continue;
  const frames=[{i:start,dependencies:deps[start].values(),parent:null}];
  index.set(start,next);low.set(start,next++);stack.push(start);on.add(start);
  while(frames.length){
   const frame=frames.at(-1),i=frame.i,step=frame.dependencies.next();
   if(!step.done){const p=step.value;if(!index.has(p)){index.set(p,next);low.set(p,next++);stack.push(p);on.add(p);frames.push({i:p,dependencies:deps[p].values(),parent:i});}else if(on.has(p))low.set(i,Math.min(low.get(i),index.get(p)));continue;}
   if(low.get(i)===index.get(i)){const component=[];let p;do{p=stack.pop();on.delete(p);component.push(p);}while(p!==i);if(component.length>1)cycles.push(component.sort((a,b)=>a-b).map(n=>groups[n]));}
   frames.pop();if(frame.parent!==null)low.set(frame.parent,Math.min(low.get(frame.parent),low.get(i)));
  }
 }
 return cycles;
}
// Keep each account and its append-only editor audit atomic AFTER the existing
// financial/dependency planner has separated unrelated documents. No delta,
// durable operation, or already-issued ACK is rewritten by this planner.
function accountAuditGroups519(groups,target,changes){
 const auditChange=c=>c.path?.[0]==='v12'&&c.path[1]==='accountAudit292';
 if(!changes.some(c=>c.ensureCollection!==true&&auditChange(c)))return groups;
 const parents=groups.map((_,i)=>i),users=new Map(),audits=new Map(),initial=[];
 const add=(map,key,index)=>{const list=map.get(String(key))||[];list.push(index);map.set(String(key),list);};
 const find=i=>{let root=i;while(parents[root]!==root)root=parents[root];while(parents[i]!==i){const next=parents[i];parents[i]=root;i=next;}return root;};
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[Math.max(a,b)]=Math.min(a,b);};
 const rows=new Map((target?.v12?.accountAudit292||[]).map(r=>[String(r.id),r]));
 groups.forEach((group,index)=>{for(const c of group){const p=c.path||[];
  if(p[0]==='users'&&p[1]?.id!=null)add(users,p[1].id,index);
  if(!auditChange(c))continue;
  if(c.ensureCollection===true||p.length===2&&c.beforeExists===false&&Array.isArray(c.after)&&c.after.length===0){initial.push(index);continue;}
  const row=c.after?.targetUserId!=null?c.after:c.before?.targetUserId!=null?c.before:rows.get(String(p[2]?.id));
  if(row?.targetUserId!=null)add(audits,row.targetUserId,index);
 }});
 for(const [id,indices]of audits){const linked=[...indices,...(users.get(id)||[]),...initial];for(let i=1;i<linked.length;i++)join(linked[0],linked[i]);}
 const merged=new Map(),order=new Map(changes.map((c,i)=>[c,i]));
 groups.forEach((group,index)=>{const id=find(index),list=merged.get(id)||[];list.push(...group);merged.set(id,list);});
 return [...merged].sort((a,b)=>a[0]-b[0]).map(([,list])=>list.sort((a,b)=>order.get(a)-order.get(b)));
}

// Exact record witnesses stay with their business change even at size=1.
// Existing durable operation IDs are untouched; this partitions new deltas only.
function witnessGroups527(groups,target,changes){
 const parent=groups.map((_,i)=>i),owners=new Map(),witness=[];
 // An approved request and its resulting enrollment must replay against the same preimage.
 const registrationOwners=new Map();
 function bindRegistration(table,id,group){
  if(id==null||id==='')return;
  const key=key326(table,id),previous=registrationOwners.get(key);
  if(previous!==undefined)join(group,previous);
  else registrationOwners.set(key,group);
 }
 const find=i=>parent[i]===i?i:(parent[i]=find(parent[i])),join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);};
 groups.forEach((group,i)=>{for(const c of group){const p=c.path||[];
  if(p[0]==='staff'||p[0]==='teachers')bindRegistration('staffMirror',p[1]?.id,i);
  if(['users','financialAccounts','bookPriceRules','studentAttachments292'].includes(p[0])&&p[1]?.id!=null){const key=p[0]+'|'+String(p[1].id),list=owners.get(key)||[];list.push(i);owners.set(key,list);}
  const extension=p[0]==='v12',name=extension?p[1]:p[0],list=(extension?target?.v12:target)?.[name],row=c.after||c.before||(Array.isArray(list)?list:[]).find(r=>String(r.id)===String(p[extension?2:1]?.id));
  if(name==='operationLedger'&&row?.kind==='financialManagement292')for(const cf534 of changes)if(cf534.path?.[0]==='settings'&&cf534.path[1]==='financeManagement292'||['financialPolicies292','financialCostCenters292','financialApprovals292','cashSessions292','bankReconciliations292','financialTransfers292','financialAttachments292'].includes(cf534.path?.[0])){const fi534=groups.findIndex(g=>g.includes(cf534));if(fi534>=0)join(i,fi534);}
  // Bind each attachment event to its row and, on replacement, to
  // the exact predecessor. Transport can split only inside the transaction.
  if(name==='operationLedger'&&row?.kind==='studentAttachment292'&&row.table==='studentAttachments292'){
   witness.push([i,'studentAttachments292|'+String(row.recordId)]);
   if(row.after?.replacesId)witness.push([i,'studentAttachments292|'+String(row.after.replacesId)]);
  }
  if(name==='operationLedger'&&row?.kind==='bookPricing527')witness.push([i,'bookPriceRules|'+String(row.recordId)]);
 // 557: geography commands are already paired to their own exact records by geographyPackets557.
 if(name==='operationLedger'&&row?.kind==='recurringExpenses534')for(const c534 of changes)if(['recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534'].includes(c534.path?.[0])||c534.path?.[0]==='v12'&&['journalEntries','journalLines'].includes(c534.path[1])&&String(c534.path[2]?.id||'').startsWith(String(row.id)+'-J-')){const index534=groups.findIndex(g=>g.includes(c534));if(index534>=0)join(i,index534);}
 if(name==='operationLedger'&&row?.kind==='bankSettings'&&row.table==='financialAccounts')witness.push([i,'financialAccounts|'+String(row.recordId)]);
  if(name==='auditLog'&&['إنشاء حساب مستخدم','تعديل دورة حياة حساب'].includes(row?.action)&&row.data?.userId!=null)witness.push([i,'users|'+String(row.data.userId)]);
 }});
 if(changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='registrationRequests'&&c.path[2]?.id!=null)){
  const requests=new Map((target?.v12?.registrationRequests||[]).map(r=>[String(r.id),r]));
  groups.forEach((group,i)=>{for(const c of group){
   const path=c.path,at=path.findIndex(p=>p?.id!=null);
   if(at<0)continue;
   const table=path.slice(0,at).join('.'),id=path[at].id;
   bindRegistration(table,id,i);
   if(table==='v12.registrationRequests'){
    const r=requests.get(String(id))||c.after;
    if(r?.status==='cancelled'&&r.cancelReason718){
     bindRegistration('students',r.studentId,i);bindRegistration('enrollments',r.enrollmentId,i);continue;
    }
    if(r?.status!=='approved')continue;
    for(const [related,key] of [['students',r.studentId],['enrollments',r.enrollmentId],['invoices',r.invoiceId],['financialVouchers',r.voucherId]])
     bindRegistration(related,key,i);
    if(r.returnAfterTransfer)bindRegistration('v12.studentStatusHistory','RETURN-'+id,i);
   }else if(table==='v12.operationLedger'&&c.after?.table==='v12.registrationRequests'){
    bindRegistration('v12.registrationRequests',c.after.recordId,i);
   }else if(table==='v12.notifications'&&c.after?.route==='registrationRequests'){
    bindRegistration('v12.registrationRequests',c.after.sourceId,i);
   }
  }});
 }
 for(const [i,key]of witness)for(const owner of owners.get(key)||[])join(i,owner);
 const pricing=witness.filter(([,key])=>key.startsWith('bookPriceRules|')).map(([i])=>i);if(pricing.length)groups.forEach((g,i)=>{if(g.some(c=>c.path?.[0]==='schoolBooks'))for(const owner of pricing)join(i,owner);});
 const merged=new Map(),order=new Map(changes.map((c,i)=>[c,i]));groups.forEach((g,i)=>{const key=find(i),list=merged.get(key)||[];list.push(...g);merged.set(key,list);});return [...merged.values()].map(g=>g.sort((a,b)=>order.get(a)-order.get(b)));
}
function batches(changes,target,size=200){
 // The decision and all edits it authorizes must arrive in one transaction.
 const decisionsById=new Map((target?.v12?.dataChangeRequests||[]).map(r=>[String(r.id),r]));
 const approved=changes.filter(c=>c.path?.length===4&&c.path[0]==='v12'&&c.path[1]==='dataChangeRequests'&&c.path[3]==='status'&&['معتمد','approved','موافق','مقبول'].includes(c.after))
  .map(c=>decisionsById.get(String(c.path[2]?.id))).filter(r=>r?.targetType==='student'&&r.attachments?.length);
 if(approved.length){
  const ids=new Set(approved.map(r=>String(r.id))),students=new Set(approved.map(r=>String(r.targetId||r.studentId)));
  const users=new Set((target.users||[]).filter(u=>students.has(String(u.studentId))).map(u=>String(u.id)));
  const studentFields=['portalDocuments313','updatedAt','updatedBy','name','fullName','surname','phone','mobile','studentNo','address','country','governorate','district','subdistrict','residence','street'];
  // New address ancestors travel with the decision that requested them.
  const addresses=approved.filter(r=>r.fieldCode==='fullAddress');
  const geoFields={countries:'country',governorates:'governorate',directorates:'district',uzlas:'subdistrict'};
  const addressFields=['countryId','governorateId','directorateId','uzlaId','districtId','uzlahId','directorate','uzla','addressDetails'];
  const addressPupils=new Set(addresses.map(r=>String(r.targetId||r.studentId)));
  const group=changes.filter(c=>{const p=c.path||[];return p[0]==='v12'&&p[1]==='dataChangeRequests'&&ids.has(String(p[2]?.id))||
   p[0]==='students'&&students.has(String(p[1]?.id))&&(studentFields.includes(p[2])||addressPupils.has(String(p[1]?.id))&&addressFields.includes(p[2]))||
   Object.hasOwn(geoFields,p[0])&&c.beforeExists===false&&addresses.some(r=>r.addressValues?.[geoFields[p[0]]]===c.after?.name)||
   p[0]==='users'&&users.has(String(p[1]?.id))&&['name','fullName','phone','mobile'].includes(p[2]);});
  const used=new Set(group),remaining=changes.filter(c=>!used.has(c)),initial=remaining.filter(c=>c.ensureCollection===true),rest=remaining.filter(c=>c.ensureCollection!==true);
  return [...(initial.length?[initial]:[]),group,...(rest.length?batches(rest,target,size):[])];
 }
 const decisions=changes.filter(c=>c.path?.[0]==='yearTransitions'&&String(c.path?.[1]?.id||'').startsWith('ADM688:'));
 if(decisions.length){
  const owned=new Set(decisions),init=changes.find(c=>c.path?.[0]==='yearTransitions'&&c.path.length===1&&c.beforeExists===false);
  // Preserve the original year-opening transaction if both saves are offline.
  const hasOpening=changes.some(c=>c.path?.[0]==='years'&&c.beforeExists===false&&c.after?.id!=null);
  if(init&&!hasOpening)owned.add(init);
  const groups=[];
  for(let i=0;i<decisions.length;i+=16)groups.push([...(i===0&&init&&!hasOpening?[init]:[]),...decisions.slice(i,i+16)]);
  const rest=changes.filter(c=>!owned.has(c));
  if(!rest.length)return groups;
  const other=batches(rest,target,size);
  if(!hasOpening)return groups.concat(other);
  let opening=-1;other.forEach((batch,i)=>{if(batch.some(c=>c.path?.[0]==='years'))opening=i;});
  return [...other.slice(0,opening+1),...groups,...other.slice(opening+1)];
 }
 const groups=witnessGroups527(accountAuditGroups519(rawBatches348(changes,target,size),target,changes),target,changes).map(list=>({changes:list})),cycles=auditCycles348(groups);if(!cycles.length)return groups.map(g=>g.changes);
 const merged=new Map(),absorbed=new Set(),order=new Map(changes.map((c,i)=>[c,i]));
 for(const cycle of cycles){merged.set(cycle[0],cycle.flatMap(g=>g.changes).sort((a,b)=>order.get(a)-order.get(b)));cycle.slice(1).forEach(g=>absorbed.add(g));}
 return groups.filter(g=>!absorbed.has(g)).map(g=>merged.get(g)||g.changes);
}
return {batches,auditCycles348};
});
