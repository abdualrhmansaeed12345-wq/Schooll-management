(function (root) {
'use strict';
// This map is the office client's existing collection contract. The storage
// service independently rejects domains without an existing native guard.
const tables = Object.freeze({
 "years": "years",
 "financialYears": "years",
 "openingBalances": "years",
 "inventoryOpeningBalances": "years",
 "v12.yearClosings": "years",
 "v12.yearClosingReports": "years",
 "v12.yearReopenings": "years",
 "v12.inventoryCarryForwards": "years",
 "students": "students",
 "guardians": "students",
 "guardianLinks": "students",
 "enrollments": "students",
 "studentAttachments292": "documents",
 "studentGuardians292": "students",
 "studentLifecycle292": "students",
 "studentNotes292": "students",
 "studentHealth292": "students",
 "studentPrivacy292": "students",
 "academicStages292": "academic",
 "gradeLevels292": "academic",
 "terms": "academic",
 "termStates": "academic",
 "classes": "academic",
 "staff": "academic",
 "subjects": "academic",
 "teacherClassAssignments": "academic",
 "schoolBooks": "books",
 "schoolWarehouses": "books",
 "suppliers": "books",
 "bookPurchases": "books",
 "purchaseReturns": "books",
 "studentInvoiceReturns": "finance",
 "stockTransfers": "books",
 "stockAdjustments": "books",
 "bookPriceRules": "books",
 "feePlans": "finance",
 "feeRangePlans": "finance",
 "v12.feePolicies250": "finance",
 "v12.feeSettingsAudit292": "finance",
 "currencies": "finance",
 "invoices": "finance",
 "financialAccounts": "finance",
 "financialVouchers": "finance",
 "payments": "finance",
 "expenses": "finance",
 "salaryTransactions": "finance",
 "salaryPayments": "finance",
 "payrolls": "finance",
 "salaryDeductions": "finance",
 "staffDeductions": "finance",
 "v12.journalEntries": "finance",
 "v12.journalLines": "finance",
 "schoolLibrary": "library",
 "libraryLoans": "library",
 "schoolSupplies": "inventory",
 "supplyMovements": "inventory",
 "examSeats": "academic",
 "classSubjects": "academic",
 "classCurricula": "academic",
 "timetable": "academic",
 "v12.examSchedules": "academic",
 "radioSegments": "activities",
 "radioPrograms": "activities",
 "schoolActivities": "activities",
 "schoolCompetitions": "activities",
 "studentBehaviors": "activities",
 "behaviorRecords": "activities",
 "studentAchievements": "activities",
 "activities": "activities",
 "v12.morningAssembly": "activities",
 "lessonPlans": "academic",
 "homeworkSubmissions": "academic",
 "bookDistributions": "books",
 "grades": "grades",
 "monthlyAssessments": "grades",
 "transportAssignments": "transport",
 "buses": "transport",
 "routes": "transport",
 "schoolFloors": "academic",
 "schoolRooms": "academic",
 "floorAssignments": "academic",
 "schoolAssets": "finance",
 "staffAttendance": "attendance",
 "staffAttendanceDays": "attendance",
 "attendance": "attendance",
 "attendanceLocks": "attendance",
 "leaveRequests": "attendance",
 "v12.leaveRequests": "attendance",
 "announcements": "communications",
 "portalFeedback": "communications",
 "v12.portalFeedback": "communications",
 "v12.notifications": "communications",
 "v12.registrationRequests": "onlineRegistration",
 "v12.onlinePaymentRequests": "onlineRegistration",
 "v12.complaints": "communications",
 "v12.suggestions": "communications",
 "localities534":"geography", "recurringObligations534":"recurringExpenses", "recurringDues534":"recurringExpenses", "recurringPayments534":"recurringExpenses", "recurringAllocations534":"recurringExpenses",
 "financialPolicies292": "finance",
 "financialCostCenters292": "finance",
 "financialApprovals292": "finance",
 "cashSessions292": "finance",
 "bankReconciliations292": "finance",
 "financialTransfers292": "finance",
 "financialAttachments292": "finance",
 "inventoryPolicies292": "inventory",
 "inventoryCategories292": "inventory",
 "inventoryUnits292": "inventory",
 "warehousePermissions292": "inventory",
 "supplierItemPrices292": "inventory",
 "purchaseRequests292": "inventory",
 "purchaseOrders292": "inventory",
 "goodsReceipts292": "inventory",
 "inventoryMovements292": "inventory",
 "inventoryReservations292": "inventory",
 "inventoryCounts292": "inventory",
 "inventoryRequests292": "inventory",
 "studentItemDeliveries292": "inventory",
 "transportPolicies292": "transport",
 "routeStops292": "transport",
 "transportRequests292": "transport",
 "transportWaitlist292": "transport",
 "transportHistory292": "transport",
 "transportTrips292": "transport",
 "transportTripEvents292": "transport",
 "vehicleMaintenance292": "transport",
 "fuelTransactions292": "transport",
 "vehicleDocuments292": "transport",
 "vehicleIncidents292": "transport",
 "transportGps292": "transport",
 "academicHistory": "grades",
 "certificates": "reports",
 "v12.gradeSubmissions": "grades",
 "v12.unlockRequests": "grades"
});
const E = root.SchoolErpCore, R = root.SchoolRolePermissions292Core, D = root.SchoolDelta250;
const copy = value => {
 if(value===undefined||value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number')return Number.isFinite(value)?(value===0?0:value):null;
 return JSON.parse(JSON.stringify(value));
};
const text = value => String(value == null ? '' : value), same = (a,b) => text(a) === text(b);
const list = (db,key) => { const value=key.split('.').reduce((p,k)=>p?.[k],db);return Array.isArray(value)?value:[]; };
const put = (db,key,value) => { const p=key.split('.');if(p.length===2)(db[p[0]] ||= {})[p[1]]=value;else db[key]=value; };
const pick = (row,keys) => {
 // Retain key selection before copying values, without per-key callbacks.
 const selected=[];
 for(let i=0,length=keys.length;i<length;i++)if(i in keys){const key=keys[i];if(Object.hasOwn(row||{},key))selected.push(key);}
 const out={};
 for(const key of selected){const value=copy(row[key]);if(key==='__proto__')Object.defineProperty(out,key,{value,writable:true,enumerable:true,configurable:true});else out[key]=value;}
 return out;
};
const ownFields = ['id','name','fullName','username','role','active','deletedAt','branchId','branchManager','staffId','teacherId','employeeId','studentId','guardianId','classId','dataScope','officePermissions','roleTemplatePermissions','roleTemplateScope','roleTemplateRoutes','roleTemplateTabs','roleTemplateActive','roleTemplateUpdatedAt','mustChangePassword','forcePasswordChange','passwordChangedAt','firstLoginCompletedAt','passwordSetupVersion','passwordVersion','passwordResetAt','passwordResetRequestedAt','sessionVersion'];
const ownFinancialReferences403=['financialAccountId','cashboxId','assignedFinancialAccountId','accountId','allowedFinancialAccountIds'];
const studentFields = ['id','name','fullName','studentName','studentNo','studentNumber','number','code','classId','classroomId','guardianId','status','gender','active','deletedAt','branchId','yearId','academicYearId','createdAt','updatedAt'];
const studentPrivateFields = ['phone','mobile','whatsapp','email','address','nationality','nationalId','identityNo','birthDate','dateOfBirth','birthPlace','guardianPhone','guardianName','emergencyPhone','emergencyName','photo','photoData','photoUrl','image','avatar'];
const staffFields = ['id','name','fullName','type','jobTitle','active','deletedAt','classId','classHeadClassId','branchId','staffId','teacherId','userId','createdAt','updatedAt'];
const financialFields = new Set(['balance','openingBalance','creditBalance','debitBalance','initialBalance','outstanding','due','paid','total','amount','salary','basicSalary','baseSalary','salaryAmount','allowances','deductions','salaryAccountId','bankAccountId','accountNo','accountNumber','iban','fee','fees','feeAmount','discount','discountAmount','discountPercent','tuition','tuitionFee','financialNotes']);
const secrets = new Set(['password','temporaryPassword','passwordHash','passwordSalt','hash','salt','syncToken','fixedSecurityCode','notificationToken','notificationSession','pin','otpSecret','resetToken','activationToken','managerCredential375']);
const sensitiveTables = new Set(['studentHealth292','studentPrivacy292','studentNotes292','studentAttachments292']);
const financeTables = new Set(['openingBalances','inventoryOpeningBalances','v12.yearClosingReports','v12.inventoryCarryForwards']);
const settingsFields = ['schoolName','schoolNameEn','schoolCode','schoolType','educationType','academicYearId','financialYearId','baseCurrency','legacyCurrency','academicBoundariesVersion','closedYearIds','currency','timezone','homeworkMax','homeworkScoringMode','homeworkPointsPerSubmission','activeTerm','term1Start','term1End','term2Start','term2End','lessonCount','monitoringMax','attendanceMax','monthlyTestMax','termExamMax','passMark','attendancePolicy','numbering','studentNumbering','appearance','schoolLogo','logo','lessonSettings','notificationCycle312','notificationClearedBefore312'];
const financeSettings = ['financeManagement292','allowNegativeBookStock','offlineSalesBackorder','allowZeroPriceBookSale','requireSupplierCommercialNo','stockLowThreshold','allowNegativeFinancialBalance','requireVoucherReference','requireVoucherDescription','allowBackdatedFinancialOperations','defaultFinancialMethod','defaultFinancialAccountId','notifyAffectedUsersOnFinancialDelete'];
const references = new Set(['years','financialYears','academicStages292','gradeLevels292','terms','classes','subjects','staff']);
const shared = new Set(['years','financialYears','academicStages292','gradeLevels292','terms','subjects','currencies','schoolBooks','schoolWarehouses','suppliers','radioSegments','feePlans','feeRangePlans','bookPriceRules','financialAccounts','v12.feePolicies250']);
// These are read dependencies of fee selection, not academic write grants.
const financialReferences495 = new Set(['years','classes','terms','academicStages292','gradeLevels292']);
const academicFinancialDefinitions403=new Set(['feePlans','feeRangePlans','bookPriceRules','v12.feePolicies250','v12.feeSettingsAudit292']);
const financialDocuments403=new Set(['invoices','financialVouchers','payments','expenses','salaryTransactions','bookPurchases','purchaseReturns','studentInvoiceReturns','openingBalances','v12.journalEntries','v12.journalLines']);
const cashAccountTables403=new Set(['financialVouchers','payments','expenses','salaryTransactions','openingBalances']);
const sourceTables403=Object.freeze({invoice:'invoices',payment:'payments',expense:'expenses',salary:'salaryTransactions',purchase:'bookPurchases',voucher:'financialVouchers',reversal:'v12.journalEntries','purchase-reversal':'v12.journalEntries'});
const fixedWitnessLinks455=Object.freeze([['classId','classes'],['classroomId','classes'],['studentId','students'],['staffId','staff'],['teacherId','staff'],['invoiceId','invoices'],['entryId','v12.journalEntries'],['journalId','v12.journalEntries']].map(link=>Object.freeze(link)));
const studentModules = ['students','documents','finance','grades','attendance','academic','library','transport','activities','onlineRegistration'];
const auditDomains495=Object.freeze({gradeWorkflow326:new Set(['v12.gradeSubmissions']),inventoryManagement292:new Set(['schoolSupplies','inventoryPolicies292','inventoryCategories292','inventoryUnits292','warehousePermissions292','studentItemDeliveries292','inventoryReservations292','inventoryRequests292']),studentAttachment292:new Set(['studentAttachments292']),feeSettings292:new Set(['feePlans','feeRangePlans','v12.feePolicies250'])});
function account(db,actor) {
 const user=list(db,'users').find(x=>same(x.id,actor?.id));
 if(!R.activeUser(user)||R.isSystemAdmin(user))throw Error('حساب قسم فعال ومحدد الصلاحيات مطلوب.');
 const template=R.template(db,user.role,true);
 if(template&&template.active===false||template?.deletedAt)throw Error('دور الحساب موقوف.');
 const role=text(user.role).replace(/[\s_-]/g,'').toLowerCase();
 const custom=role.startsWith('role250')&&template&&template.active!==false;
 const designatedBranch415=list(db,'v12.branches250').find(b=>b.active!==false&&!b.deletedAt&&same(b.id,user.branchId)&&same(b.managerUserId,user.id));
 const branchManager=!!text(user.branchId)&&['manager','schoolmanager','مدير','مديرالمدرسة','مديرالمدرسه'].includes(role)&&(template&&template.active!==false||designatedBranch415&&user.branchManager===true);
 // Configured templates always remain authoritative. A default branch manager
 // additionally needs the central owner's live branch assignment, never a client flag alone.
 // Generic global definitions remain read-only in the scoped write guard below.
 if(E.admin(user)&&!branchManager)throw Error('حساب قسم فعال ومحدد الصلاحيات مطلوب.');
 // Portal identities keep their assignment/family guards and cannot use an
 // active role template to enter the separate administrative office channel.
 if(!E.office(user)&&!custom&&!branchManager)throw Error('هذا الحساب ليس حساب قسم مدعوماً.');
 return user;
}
function userView403(db,user){const out=pick(user,ownFields);if(E.can(db,user,'finance','view'))Object.assign(out,pick(user,ownFinancialReferences403));return out;}
function indexes(db) {
 const maps=new Map();
 const byId=key=>{if(!maps.has(key))maps.set(key,new Map(list(db,key).map(row=>[text(row.id),row])));return maps.get(key);};
 let journals,cashKinds;const journalLines=id=>{if(!journals){journals=new Map();for(const line of list(db,'v12.journalLines')){const key=text(line.journalId||line.entryId);if(!journals.has(key))journals.set(key,[]);journals.get(key).push(line);}}return journals.get(text(id))||[];};
 const lineCashAccount=line=>{if(line.financialAccountId)return text(line.financialAccountId);const kind=line.accountId==='1101-CASH'?'cash':line.accountId==='1102-BANK'?'bank':'';if(!kind)return '';if(!cashKinds){cashKinds=new Map();for(const account of list(db,'financialAccounts').filter(row=>!row.deletedAt)){const type=account.type||'cash';if(!cashKinds.has(type))cashKinds.set(type,[]);cashKinds.get(type).push(text(account.id));}}const candidates=cashKinds.get(kind)||[];return candidates.length===1?candidates[0]:'';};
 return {byId,journalLines,lineCashAccount};
}
function source403(key,row,index){const table=key==='v12.journalEntries'&&sourceTables403[row.sourceType];return table&&row.sourceId?{table,id:row.sourceId,row:index.byId(table).get(text(row.sourceId))}:null;}
function context(db,key,row,index,depth=0) {
 // A projection owns immutable input; recursive enrichment keeps its original depth cutoff.
 const cache=depth===0&&row&&typeof row==='object'?index.readContexts455:null;
 let rows=cache?cache.get(key):null;
 const prepared=rows?rows.get(row):null;if(prepared)return prepared;
 const r={...row};
 if(key==='students')r.studentId=row.id;
 if(!r.studentId&&(r.partyType==='student'||r.entityType==='student'))r.studentId=r.partyId||r.entityId;
 if(!r.financialAccountId&&cashAccountTables403.has(key)&&r.accountId)r.financialAccountId=r.accountId;
 if(financialDocuments403.has(key)&&!r.branchId&&r.financialAccountId){const account=index.byId('financialAccounts').get(text(r.financialAccountId));if(account)r.branchId=R.recordBranch(db,account);}
 if(depth>=4)return r;
 const inherit=(table,record)=>{if(!record)return;const source=context(db,table,record,index,depth+1);if(!r.branchId)r.branchId=R.recordBranch(db,source);for(const field of ['studentId','staffId','classId','financialAccountId','date','yearId','academicYearId','financialYearId','fiscalYearId'])if(!r[field]&&source[field])r[field]=source[field];};
 if(r.entryId||r.journalId){
  const entry=index.byId('v12.journalEntries').get(text(r.entryId||r.journalId));inherit('v12.journalEntries',entry);
 }
 if(r.invoiceId)inherit('invoices',index.byId('invoices').get(text(r.invoiceId)));
 const source=source403(key,row,index);if(source)inherit(source.table,source.row);
 if(cache){if(!rows){rows=new WeakMap();cache.set(key,rows);}rows.set(row,r);}
 return r;
}
function academicReference403(row,identityOnly=true) {
 const out={...row,academicYearId:row.academicYearId||row.yearId};
 delete out.yearId;if(identityOnly){delete out.financialYearId;delete out.fiscalYearId;}return out;
}
function fiscalContext403(db,user,key,row){
 if(!financialDocuments403.has(key))return row;
 const explicit=[row.financialYearId,row.fiscalYearId].filter(value=>text(value)),scope=R.effectiveScope(db,user);
 // Existing cores store academic yearId. A restricted financial scope is
 // resolved by the document's date against every stored fiscal definition,
 // including historical years; it never inherits today's selected fiscal ID.
 if(!explicit.length&&scope.financialYearMode==='all')return row;
 const day=text(row.date||row.createdAt).slice(0,10),years=list(db,'financialYears').filter(year=>/^\d{4}-\d{2}-\d{2}$/.test(text(year.start))&&/^\d{4}-\d{2}-\d{2}$/.test(text(year.end)));
 if(!day||!years.length)return row;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||Number.isNaN(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day)return null;
 const matching=years.filter(year=>day>=text(year.start)&&day<=text(year.end));
 if(matching.length!==1||explicit.some(value=>!same(value,matching[0].id)))return null;
 return {...row,financialYearId:matching[0].id,fiscalYearId:matching[0].id};
}
// Cashbox readers need every movement in their assigned cashbox for an
// accurate shared balance. Editing/cancelling a voucher additionally requires
// its original author; the financial replay still validates every effect.
function cashScope453(user){
 if(!['accountant','cashier'].includes(E.role(user)))return null;
 return new Set([user.financialAccountId||user.cashboxId||user.assignedFinancialAccountId||user.accountId,...(Array.isArray(user.allowedFinancialAccountIds)?user.allowedFinancialAccountIds:[])].filter(Boolean).map(String));
}
function cashAllowed453(db,user,key,row,index,write=false,depth=0){
 const accounts=index.readCashScope455?index.readCashScope455.accounts:cashScope453(user);if(!accounts)return true;if(!row||depth>6)return false;
 const next=(table,id,writing=write)=>{const record=index.byId(table).get(text(id));return !!record&&cashAllowed453(db,user,table,record,index,writing,depth+1);};
 const accountId=text(row.financialAccountId||row.accountId),owns=()=>same(row.createdBy,user.id);
 if(key==='financialAccounts')return accounts.has(text(row.id));
 if(['financialVouchers','payments','expenses','salaryTransactions'].includes(key)){
  const voucher=row.voucherId&&index.byId('financialVouchers').get(text(row.voucherId));
  const bound=accountId||text(voucher?.financialAccountId||voucher?.accountId),owner=row.createdBy||voucher?.createdBy;
  return accounts.has(bound)&&(!write||same(owner,user.id));
 }
 if(['openingBalances','cashSessions292','bankReconciliations292'].includes(key))return accounts.has(accountId);
 if(key==='financialTransfers292')return accounts.has(text(row.fromAccountId))&&accounts.has(text(row.toAccountId))&&(!write||owns());
 if(key==='financialAttachments292')return next(text(row.relatedTable),row.recordId);
 if(key==='financialApprovals292')return next(text(row.table),row.recordId,false);
 if(key==='v12.journalLines'){const cash=index.lineCashAccount(row),cashLine=!!row.financialAccountId||['1101-CASH','1102-BANK'].includes(row.accountId);return (!cashLine||accounts.has(cash))&&next('v12.journalEntries',row.journalId||row.entryId);}
 if(key==='v12.journalEntries'){
  const source=source403(key,row,index);
  // Shared invoice/purchase origins are required to settle an existing
  // document without regenerating its immutable journal on another device.
  if(source)return !!source.row&&next(source.table,source.id);
  if(row.sourceType==='financialTransfer292')return next('financialTransfers292',row.sourceId);
  const bound=index.journalLines(row.id).map(line=>index.lineCashAccount(line)).filter(Boolean);
  return bound.length>0&&(write?bound.every(id=>accounts.has(id))&&owns():bound.some(id=>accounts.has(id)));
 }
 return true;
}
// Only project() installs a checker on its private, immutable-read index.
// Write validation keeps the fresh authoritative recordAllowed path.
function recordAllowed455(db,user,index,row,context) {
 return index.readScopeChecker455?index.readScopeChecker455(row,context):R.recordAllowed(db,user,row,context);
}
function allowedUncached495(db,user,key,row,module,index,referenceOnly=false) {
 if(!row||typeof row!=='object'||Array.isArray(row)||!cashAllowed453(db,user,key,row,index))return false;
 const original=context(db,key,row,index), dataType=financeTables.has(key)?'financial':key==='staff'?'personnel':R.moduleDataType(module);
 // A student's identity and annual enrollment are academic references used by
 // financial screens. Their academic year is not a financial document year.
 // Only projection calls enable this path; write and money-field guards do not.
 const reference=referenceOnly&&dataType==='financial',academicDefinition=dataType==='financial'&&academicFinancialDefinitions403.has(key),academicOnly=reference||academicDefinition;
 const r=academicOnly?academicReference403(original,reference):dataType==='financial'?fiscalContext403(db,user,key,original):original;
 if(!r)return false;
 if(!recordAllowed455(db,user,index,r,{module,dataType}))return false;
 for(const field of ['yearId','academicYearId'])if(original[field]&&!recordAllowed455(db,user,index,academicOnly?{...r,academicYearId:original[field]}:{...r,yearId:original[field],academicYearId:original[field]},{module,dataType}))return false;
 if(dataType==='financial'&&!reference)for(const field of ['financialYearId','fiscalYearId'])if(r[field]&&!recordAllowed455(db,user,index,{...r,financialYearId:r[field],fiscalYearId:r[field]},{module,dataType}))return false;
 // A legacy account's explicit branch remains a restriction even when its
 // legacy template has the historical all-branches default.
 const branch=R.recordBranch(db,r), assigned=text(user.branchId);
 if(assigned&&branch&&branch!==assigned)return false;
 // A caller cannot hide a cross-branch reference behind branchId=B1. Each
 // authoritative class/student/staff/document witness must independently fit.
 const financial=financialDocuments403.has(key),cash=cashAccountTables403.has(key),source=source403(key,row,index);
 const links=financial||cash||source?fixedWitnessLinks455.slice():fixedWitnessLinks455;
 if(financial)links.push(['financialAccountId','financialAccounts']);
 // GL journal accountId is a chart definition, not a cash/bank account. Only
 // the document tables whose existing core uses accountId as cash add it here.
 if(cash)links.push(['accountId','financialAccounts']);
 if(source)links.push(['sourceId',source.table]);
 for(const [field,table]of links){
  const linkedId=field==='sourceId'?row.sourceId:r[field];if(!linkedId||key===table&&same(row.id,linkedId))continue;
  const stored=index.byId(table).get(text(linkedId)),witness=stored?context(db,table,stored,index):null;
  if(!witness){if(assigned||table==='financialAccounts')return false;continue;}
  const witnessBranch=R.recordBranch(db,witness);
  if(branch&&witnessBranch&&branch!==witnessBranch||assigned&&witnessBranch&&assigned!==witnessBranch)return false;
  // Academic/person identity references do not acquire a fiscal year from
  // their yearId. A financial document supplies its already-checked fiscal
  // context; academic and financial years may legitimately differ.
  const scopeWitness=academicOnly&&['classes','students','staff'].includes(table)?academicReference403(witness):dataType==='financial'&&['classes','students','staff'].includes(table)
   ?{...witness,financialYearId:r.financialYearId||r.fiscalYearId||r.yearId,fiscalYearId:r.financialYearId||r.fiscalYearId||r.yearId}:witness;
  const scoped=dataType==='financial'?fiscalContext403(db,user,table,scopeWitness):scopeWitness;
  if(!scoped||!recordAllowed455(db,user,index,scoped,{module,dataType}))return false;
 }
 if(assigned&&!branch&&!shared.has(key)&&key!=='guardians'&&key!=='studentGuardians292')return false;
 return true;
}
function allowed(db,user,key,row,module,index,referenceOnly=false) {
 const cache=index.readAllowed495;
 // An explicit branch takes precedence in recordBranch. Reject it before
 // allocating row contexts or decisions for another branch on a read.
 if(cache&&user.branchId&&text(row?.branchId).trim()&&text(row.branchId).trim()!==text(user.branchId))return false;
 if(!cache||!row||typeof row!=='object'||Array.isArray(row))return allowedUncached495(db,user,key,row,module,index,referenceOnly);
 // One project() reads an immutable authoritative input. Visibility and the
 // personal/edit field selection repeat this identical row-scope decision.
 // Actions remain fresh in E.can; only this action-independent scope result
 // is reused. Write indexes never install this cache.
 let rows=cache.get(key);if(!rows){rows=new WeakMap();cache.set(key,rows);}
 let decisions=rows.get(row);if(!decisions){decisions=new Map();rows.set(row,decisions);}
 const type=financeTables.has(key)?'financial':key==='staff'?'personnel':R.moduleDataType(module);
 const choice=module+'|'+(referenceOnly&&type==='financial'?'reference':'ordinary');
 if(decisions.has(choice))return decisions.get(choice);
 const result=allowedUncached495(db,user,key,row,module,index,referenceOnly);decisions.set(choice,result);return result;
}
function changedLeaves(before,after,path=[],result=[]) {
 if(D.equal(before,after))return result;
 const object=value=>value!==null&&typeof value==='object';
 if(object(before)||object(after)){
  const keys=new Set([...Object.keys(object(before)?before:{}),...Object.keys(object(after)?after:{})]);
  if(path.length&&(!object(before)||!object(after)||Array.isArray(before)!==Array.isArray(after)||keys.size===0))result.push(path);
  for(const key of keys)changedLeaves(before?.[key],after?.[key],path.concat(key),result);
 }else result.push(path);
 return result;
}
function hasPath(object,path) {let current=object;for(const part of path){if(!current||typeof current!=='object'||!Object.hasOwn(current,part))return false;current=current[part];}return true;}
function can(db,user,module,action,row,key,index) {
 return E.can(db,user,module,action)&&(!row||allowed(db,user,key,row,module,index));
}
function attachmentCan495(db,user,action,row,index){return action==='view'&&index?.readAttachmentCan495?index.readAttachmentCan495(row):root.SchoolStudentAttachments292?.can(db,user,action,row)===true;}
function attachmentPlan495(db,user){
 // The plan has no student bodies. This only selects the bounded table; the
 // complete pupil, class, year and per-operation guards still decide each row.
 return attachmentCan495(db,user,'view',{});
}
function financialReference495(db,user,key,row,index){
 if(!financialReferences495.has(key)||!E.can(db,user,'finance','view'))return false;
 const witness=key==='years'?{...row,academicYearId:row.id,yearId:row.id}:row;
 return allowed(db,user,key,witness,'finance',index,true);
}
function clean(value,finance) {
 if(Array.isArray(value))return value.map(v=>clean(v,finance));
 if(!value||typeof value!=='object')return value;
 const out={};for(const key of Object.keys(value))if(!secrets.has(key)&&(finance||!financialFields.has(key)))out[key]=clean(value[key],finance);return out;
}
function rowView(db,user,key,row,module,index) {
 const financial=can(db,user,'finance','view',row,key,index);
 if(key==='students'){
  const personal=can(db,user,'students','view',row,key,index), sensitive=personal&&can(db,user,'students','edit',row,key,index);
  const keys=studentFields.concat(sensitive?studentPrivateFields:[],financial?[...financialFields]:[]);
  return clean(pick(row,keys),financial);
 }
 if(key==='staff')return clean(pick(row,staffFields.concat(financial?[...financialFields]:[])),financial);
 // clean() already copies the output recursively. Only the archive filter edits the top-level view.
 const view=key==='v12.yearClosingReports'?{...row}:row;
 // A financial year report does not grant access to its new academic archive.
 // Keep only complete student records whose grades and every subject are in scope.
 if(key==='v12.yearClosingReports'&&Object.hasOwn(view,'academicResults533')){
  if(!E.can(db,user,'grades','view'))delete view.academicResults533;
  else view.academicResults533=(Array.isArray(view.academicResults533)?view.academicResults533:[]).filter(record=>allowed(db,user,'grades',record,'grades',index)&&Array.isArray(record.subjects)&&record.subjects.every(subject=>allowed(db,user,'grades',{...record,subjectId:subject.subjectId},'grades',index)));
 }
 return clean(view,financial||R.moduleDataType(module)==='financial'&&E.can(db,user,module,'view'));
}
function plan(x) {
 const db=x.database,user=account(db,x.actor), keys=new Set(references);
 if(studentModules.some(module=>E.can(db,user,module,'view')))for(const key of ['students','enrollments'])keys.add(key);
 for(const [key,module]of Object.entries(tables))if(E.can(db,user,module,'view')&&(!financeTables.has(key)||E.can(db,user,'finance','view'))&&(!sensitiveTables.has(key)||E.can(db,user,'students','edit'))||key==='studentAttachments292'&&attachmentPlan495(db,user)||key==='suppliers'&&E.can(db,user,'finance','view'))keys.add(key);
 if(E.can(db,user,'finance','view')){keys.add('v12.accounts');keys.add('v12.ledger250.periods');}
 // This trusted read plan may omit only photos that rowView cannot return
 // for any row. Row-specific permissions still run on the complete witnesses.
 const omitStudentPhotos454=!(E.can(db,user,'students','view')&&E.can(db,user,'students','edit'));
 return {tables:[...keys],user:userView403(db,user),omitStudentPhotos454};
}
// Checkpoint only after bounded rows; the original authorization predicates remain unchanged.
function* filterOffice575(items,test){const out=[];for(let i=0;i<items.length;i++){if(test(items[i],i))out.push(items[i]);if((i+1)%256===0)yield 'office-read575';}return out;}
function* mapOffice575(items,convert){const out=[];for(let i=0;i<items.length;i++){out.push(convert(items[i],i));if((i+1)%256===0)yield 'office-read575';}return out;}
function project(x){const it=projectSteps575(x);let step;do{step=it.next();}while(!step.done);return step.value;}
function* projectSteps575(x) {
 const db=x.database,user=account(db,x.actor), index=indexes(db), selected=plan(x).tables;
 index.readScopeChecker455=R.createReadScopeChecker(db,user);
 index.readAttachmentCan495=root.SchoolStudentAttachments292.createReadPermissionChecker495(db,user);
 index.readAllowed495=new Map();
 index.readContexts455=new Map();
 index.readCashScope455={accounts:cashScope453(user)};
 const out={settings:pick(db.settings||{},settingsFields),users:[userView403(db,user)],v12:{scopedBootstrap:true,roleTemplates250:list(db,'v12.roleTemplates250').filter(r=>same(r.id,user.role)).map(copy)}};
 if(E.can(db,user,'finance','view'))Object.assign(out.settings,pick(db.settings||{},financeSettings));
 if(selected.includes('studentAttachments292'))Object.assign(out.settings,pick(db.settings||{},['attachmentSettings292']));
 const cash453=index.readCashScope455.accounts;if(cash453&&!cash453.has(text(out.settings.defaultFinancialAccountId)))delete out.settings.defaultFinancialAccountId;
 out.settings.officeScoped=true;out.settings.isScopedDevice=true;
 if(user.branchId)out.settings.branchScoped=true;
 if(user.branchId)out.v12.branches250=list(db,'v12.branches250').filter(b=>b.active!==false&&!b.deletedAt&&same(b.id,user.branchId)).map(copy);
 const needs=studentModules.filter(module=>E.can(db,user,module,'view'));
 const visibleStudents=yield* filterOffice575(list(db,'students'),row=>needs.some(module=>allowed(db,user,'students',row,module,index,true)));
 const studentIds=new Set(visibleStudents.map(row=>text(row.id))), guardianIds=new Set(visibleStudents.map(row=>text(row.guardianId)).filter(Boolean));
 for(const link of list(db,'studentGuardians292'))if(studentIds.has(text(link.studentId)))guardianIds.add(text(link.guardianId));
 for(const key of selected){
  yield 'office-read575';
  if(key==='v12.accounts'||key==='v12.ledger250.periods')continue;
  const module=tables[key]||'academic';
  let items=list(db,key);
  if(key==='students')items=visibleStudents;
  else if(key==='enrollments')items=yield* filterOffice575(items,row=>studentIds.has(text(row.studentId))&&needs.some(m=>allowed(db,user,key,row,m,index,true)));
  else if(key==='years')items=yield* filterOffice575(items,row=>{
   const branch=R.recordBranch(db,row);return(!user.branchId||!branch||same(user.branchId,branch))&&(recordAllowed455(db,user,index,{...row,yearId:row.id,academicYearId:row.id},{module:'academic',dataType:'academic'})||financialReference495(db,user,key,row,index));
  });
  else if(key==='financialYears')items=yield* filterOffice575(items,row=>{
   // A financial-year definition has its own identifier; it is not an academic
   // record merely because both kinds of year appear in the same selector.
   const scoped={...row,financialYearId:row.id,fiscalYearId:row.id};delete scoped.yearId;delete scoped.academicYearId;
   const branch=R.recordBranch(db,row);return(!user.branchId||!branch||same(user.branchId,branch))&&recordAllowed455(db,user,index,scoped,{module:'finance',dataType:'financial'});
  });
  else if(key==='studentAttachments292')items=yield* filterOffice575(items,row=>allowed(db,user,key,row,module,index)&&attachmentCan495(db,user,'view',row,index));
  else if(key==='suppliers')items=yield* filterOffice575(items,row=>allowed(db,user,key,row,module,index)||E.can(db,user,'finance','view')&&allowed(db,user,key,row,'finance',index));
  else items=yield* filterOffice575(items,row=>allowed(db,user,key,row,module,index)||financialReference495(db,user,key,row,index));
  if(key==='guardians')items=yield* filterOffice575(items,row=>guardianIds.has(text(row.id)));
  if(key==='studentGuardians292')items=yield* filterOffice575(items,row=>studentIds.has(text(row.studentId)));
  put(out,key,yield* mapOffice575(items,row=>rowView(db,user,key,row,module,index)));
 }
 if(E.can(db,user,'finance','view')){
  // Read-only membership witnesses for payroll. No entry is added to the
  // writable table map. A branch/year restriction cannot import other staff.
  if(Array.isArray(db.staffYears)){
   const staffIds=new Set((out.staff||[]).map(row=>text(row.id))),yearIds=new Set((out.years||[]).map(row=>text(row.id)));
   out.staffYears=db.staffYears.filter(row=>staffIds.has(text(row.staffId))&&yearIds.has(text(row.yearId))).map(row=>pick(row,['id','staffId','yearId','active','deletedAt','cancelledAt','cancelled','status']));
  }
  const definitionFields=['id','code','name','type','parentId','level','posting','isPosting','active','deletedAt','system','legacyCode'];
  out.v12.accounts=list(db,'v12.accounts').filter(row=>{const branch=R.recordBranch(db,row);return(!user.branchId||!branch||same(user.branchId,branch))&&recordAllowed455(db,user,index,row,{module:'finance',dataType:'financial'});}).map(row=>pick(row,definitionFields));
  out.v12.ledger250={version:2,periods:list(db,'v12.ledger250.periods').map(row=>pick(row,['id','from','to','status']))};
 }
 // Notification bodies and registration/payment proofs have their own portal
 // and business guards. They must not leak through a generic office table.
 delete out.v12.notifications;
 for(const key of ['registrationRequests','onlinePaymentRequests'])if(out.v12[key]&&!E.can(db,user,'finance','view'))out.v12[key]=out.v12[key].map(row=>pick(row,['id','studentId','userId','yearId','branchId','status','createdAt','updatedAt','requestId']));
 root.SchoolNativeGender404?.project(db,out);
 out.settings=clean(out.settings,E.can(db,user,'finance','view'));
 return {database:out,user:userView403(db,user)};
}
function attachmentAction495(change,changes){
 const audits=changes.filter(row=>row.table==='v12.operationLedger'&&row.before===null&&row.after?.kind==='studentAttachment292'&&same(row.after.recordId,change.id)).map(row=>row.after.action);
 if(audits.length===1&&['replace','approve','reject','delete'].includes(audits[0]))return audits[0]==='replace'?'edit':audits[0];
 return change.before===null?'add':change.after===null?'delete':'edit';
}
function gradeAuditChains495(db,after,user,changes,index,nextIndex){
 const groups=new Map(),G=root.SchoolGradeWorkflowCore;
 for(const change of changes)if(change.table==='v12.operationLedger'&&change.after?.kind==='gradeWorkflow326'){
  const id=text(change.after.recordId),group=groups.get(id)||[];group.push(change.after);groups.set(id,group);
 }
 const scoped=new Map();
 if(groups.size)for(const table of ['grades','monthlyAssessments','termStates','v12.gradeSubmissions','v12.gradeReopenGrants']){
  const fixed=[],students=new Map();
  list(db,table).forEach((row,order)=>{const item={row,order},id=text(row.studentId||'');if(!id)fixed.push(item);else{const entries=students.get(id)||[];entries.push(item);students.set(id,entries);}});
  scoped.set(table,{fixed,students});
 }
 for(const [id,audits]of groups){
  const prior=index.byId('v12.gradeSubmissions').get(id),next=nextIndex.byId('v12.gradeSubmissions').get(id);
  if(!prior||!next||audits.length>3)throw Error('شواهد انتقال الدرجات غير مكتملة أو زائدة.');
  const cycle=copy(prior),view={...db,v12:{...db.v12}},used=new Set();
  // Grade completeness reads this pupil and wildcard locks/periods only.
  // Keep their exact original order and every permission/definition witness;
  // do not allocate a full school grade/audit array for each selected pupil.
  for(const [table,scope]of scoped){const rows=scope.fixed.concat(scope.students.get(text(prior.studentId))||[]).sort((a,b)=>a.order-b.order).map(item=>table==='v12.gradeSubmissions'&&same(item.row.id,id)?cycle:item.row);put(view,table,rows);}
  view.v12.operationLedger=list(db,'v12.operationLedger').filter(row=>row.kind==='gradeWorkflow326'&&same(row.recordId,id));
  for(let step=0;!D.equal(G.state(cycle),G.state(next));step++){
   if(step>=3)throw Error('شواهد انتقال الدرجات لا تصل إلى القرار المحفوظ.');
   const candidates=audits.filter(row=>!used.has(row)&&D.equal(row.before,G.state(cycle)));
   if(candidates.length!==1)throw Error('سلسلة تدقيق الدرجات لا تطابق حالتها السابقة.');
   const audit=candidates[0];
   if(!['start_review','approve','return','publish'].includes(audit.action)||!same(audit.userId,user.id)||!Number.isFinite(Date.parse(audit.at))||Date.parse(audit.at)<Date.parse(cycle.updatedAt))throw Error('شاهد انتقال الدرجات لا يطابق المنفذ أو الوقت.');
   const count=view.v12.operationLedger.length;
   G.withReadScope381(view,()=>root.SchoolGradePolicyCore.withPolicyScope371(view,()=>G.transition(view,cycle,user,audit.action,audit.reason||'',{at:audit.at})));
   if(view.v12.operationLedger.length!==count+1||!D.equal(view.v12.operationLedger[count],audit))throw Error('شاهد انتقال الدرجات لا يطابق التدقيق المتحقق.');
   used.add(audit);
  }
  if(used.size!==audits.length)throw Error('سجل تدقيق الدرجات يتضمن شاهدًا زائدًا.');
 }
}
function auditWitness495(db,after,user,change,changes,index,nextIndex){
 const row=change.after,table=row?.table;
 if(change.before!==null||!row||!auditDomains495[row.kind]?.has(table)||!same(row.userId,user.id)||!text(row.recordId)||index.byId('v12.operationLedger').has(text(row.id)))throw Error('سجل التدقيق يسمح بإضافة شاهد العملية الأصلي فقط.');
 const target=changes.find(item=>item.table===table&&same(item.id,row.recordId));
 if(!target||D.equal(target.before,target.after)||!D.equal(nextIndex.byId('v12.operationLedger').get(text(row.id)),row))throw Error('سجل التدقيق غير مرتبط بتغيير القسم نفسه.');
 const module=tables[table],prior=index.byId(table).get(text(row.recordId)),next=nextIndex.byId(table).get(text(row.recordId));
 if(!module||!(table==='studentAttachments292'?attachmentCan495(db,user,'view',prior||next):E.can(db,user,module,'view'))||prior&&!allowed(db,user,table,prior,module,index)||next&&!allowed(after,user,table,next,module,nextIndex))throw Error('شاهد العملية خارج نطاق الحساب.');
 if(row.kind==='gradeWorkflow326'){
  if(!['start_review','approve','return','publish'].includes(row.action)||!prior||!root.SchoolGradeWorkflowCore.can(db,user,prior,row.action))throw Error('شاهد انتقال الدرجات خارج صلاحيات الحساب.');
 }else if(row.kind==='studentAttachment292'){
  const action={add:'add',replace:'edit',approve:'approve',reject:'reject',delete:'delete'}[row.action];
  if(!action||!attachmentCan495(db,user,action,prior||next))throw Error('شاهد المرفق خارج صلاحيات الحساب.');
 }else if(!E.can(db,user,module,target.before===null?'add':target.after===null?'delete':'edit'))throw Error('شاهد العملية لا يمنح صلاحية تعديل سجلها.');
 // The existing grade, inventory, attachment and fee native guards replay and
 // compare every witness field. This admission never canonicalizes an audit.
}
function validate(x) {
 const db=x.before,after=x.after,user=account(db,x.actor), index=indexes(db), nextIndex=indexes(after);
 if(!Array.isArray(x.officeChanges)||x.officeChanges.length>1000)throw Error('دفعة القسم غير صالحة.');
 const seen=new Set();
 for(const change of x.officeChanges){
  const key=change?.table,audit495=key==='v12.operationLedger',radio475=key==='v12.notifications'&&change.before===null&&change.after?.sourceType==='radioProgram475'&&same(change.after.createdBy,user.id),module=radio475?'activities':tables[key],id=text(change?.id),identity=key+'|'+id;
  if(!module&&!audit495||!id||seen.has(identity)||!Object.hasOwn(change,'before')||!Object.hasOwn(change,'after'))throw Error('مجموعة أو هوية عملية القسم غير صالحة.');seen.add(identity);
  for(const row of [change.before,change.after])if(row!==null&&(!row||typeof row!=='object'||Array.isArray(row)||!same(row.id,id)))throw Error('هوية سجل القسم لا تطابق أصل العملية.');
  if(audit495){auditWitness495(db,after,user,change,x.officeChanges,index,nextIndex);continue;}
  const prior=index.byId(key).get(id),next=nextIndex.byId(key).get(id),action=key==='studentAttachments292'?attachmentAction495(change,x.officeChanges):change.before===null?'add':change.after===null?'delete':'edit';
  // New journal/source rows can be created together. Module authority stays
  // bound to the authenticated before image; a new row's witnesses belong to
  // the already-assembled after image and are validated in the same batch.
  const readDb=prior?db:after,readIndex=prior?index:nextIndex,readRow=prior||next;
  const gradeActions495=key==='v12.gradeSubmissions'&&prior&&next?x.officeChanges.filter(row=>row.table==='v12.operationLedger'&&row.before===null&&row.after?.kind==='gradeWorkflow326'&&same(row.after.recordId,id)).map(row=>row.after.action):[];
  const gradeAuthority495=gradeActions495.length>0&&gradeActions495.every(action=>root.SchoolGradeWorkflowCore.can(db,user,prior,action));
  if(key==='studentAttachments292'?!(attachmentCan495(db,user,'view',prior||next)&&attachmentCan495(db,user,action,prior||next)):!E.can(db,user,module,'view')||!E.can(db,user,module,action)&&!gradeAuthority495)throw Error('ليست لديك صلاحية لعملية القسم.');
  if(prior&&!allowed(db,user,key,prior,module,index)||next&&!allowed(after,user,key,next,module,nextIndex))throw Error('السجل قبل التغيير أو بعده خارج نطاق الحساب.');
  if(prior&&!cashAllowed453(db,user,key,prior,index,true)||next&&!cashAllowed453(after,user,key,next,nextIndex,true))throw Error('العملية تخص صندوقًا آخر أو سندًا أنشأه مستخدم آخر.');
  if(text(user.branchId)&&shared.has(key)&&[prior,next].filter(Boolean).some(row=>!R.recordBranch(row===prior?db:after,context(row===prior?db:after,key,row,row===prior?index:nextIndex))))throw Error('التعريف المشترك بين الفروع للقراءة فقط؛ التعديل للإدارة العامة.');
  if(financeTables.has(key)&&!E.can(db,user,'finance',action))throw Error('تعديل القيم المالية يتطلب صلاحية مالية.');
  if(sensitiveTables.has(key)&&key!=='studentAttachments292'&&!E.can(db,user,'students','edit'))throw Error('بيانات الطالب الحساسة تتطلب صلاحية تعديل ملفه.');
  if(key==='students'&&action==='delete')throw Error('لا يحذف معرف الطالب الدائم؛ استخدم الأرشفة المعتمدة.');
  if(key==='guardians'){
   const related=list(db,'students').filter(s=>same(s.guardianId,id)||list(db,'studentGuardians292').some(link=>same(link.guardianId,id)&&same(link.studentId,s.id)));
   if(!related.length||related.some(row=>!allowed(db,user,'students',row,'students',index)))throw Error('ولي الأمر مرتبط بنطاق آخر أو غير مثبت.');
  }
  const oldVisible=prior?rowView(db,user,key,prior,module,index):{},newVisible=next?rowView(after,user,key,next,module,nextIndex):{};
  // Only the fields present in an authorized projection can be changed.
  // Comparing field deltas, instead of replacing projected rows, preserves all
  // unreturned server fields and verifies a forged hidden-field write.
  for(const path of changedLeaves(change.before||{},change.after||{})){
   if(path.length===1&&path[0]==='id')continue;
   if(path.some(field=>secrets.has(field)))throw Error('حقول أمان الحساب ليست ضمن عمليات القسم.');
   const financial=path.some(field=>financialFields.has(field));
   const financialModule=R.moduleDataType(module)==='financial'&&!financeTables.has(key)&&E.can(db,user,module,'view')&&allowed(readDb,user,key,readRow,module,readIndex)&&E.can(db,user,module,action);
   if(financial&&!financialModule&&(!E.can(db,user,'finance','view')||!allowed(readDb,user,key,readRow,'finance',readIndex)||!E.can(db,user,'finance',action)))throw Error('حقول مالية مخفية لا يمكن تعديلها من وحدة أخرى.');
   if(!hasPath(oldVisible,path)&&!hasPath(newVisible,path))throw Error('الحقل ليس ضمن عرض الحساب المسموح: '+path.join('.'));
  }
 }
 gradeAuditChains495(db,after,user,x.officeChanges,index,nextIndex);
 return {ok:true};
}
root.SchoolNativeOffice403={tables,plan,project,validate};
Object.assign(root.SchoolNativeApi337,{officePlan403:plan,officeProject403:project,officeProjectSteps575:projectSteps575,officeValidate403:validate});
})(globalThis);
