'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,fixture,copy,deferred,F,addIssuedBook512,addLegacyAttendance512}=require('./fixture.cjs');
const Delta=F.D,Batch=require('../../Resources/Raw/operation-batch305.js');
const value=(h,id,next)=>{const element=h.document.getElementById(id);assert(element,id);element.value=next;return element;};
const error=h=>h.document.getElementById('sm292FormError')?.textContent||'';
const historyTables=['invoices','financialVouchers','payments','grades','monthlyAssessments','academicHistory','yearSnapshots'];

test('real attendance settings plus both money classifiers leave percentages without currency words',()=>{
 const h=harness({preflight:false});h.load('money-display-core');h.load('money-display-ui');h.load('attendance-ui');
 h.load('v60-system',s=>s.replace('w.SchoolV60={install,','w.SchoolV60={amountWordsHint,decorate,install,'));
 h.render(h.context.SchoolAttendance.settingsHtml());
 for(const id of ['atLateCredit','atExcusedCredit']){const input=h.document.getElementById(id);assert(input);assert.equal(input.dataset.money,'false');assert.equal(input.dataset.valueKind,'percentage');assert.equal(h.context.SchoolMoneyUI.isMoneyInput(input),false);h.context.SchoolV60.amountWordsHint(input);assert.equal(input.hints?.length||0,0);}
});
test('real salary amount retains words; later percentage metadata removes its old hint and listener',()=>{
 const h=harness({preflight:false});h.load('money-display-core');h.load('money-display-ui');h.load('v60-system',s=>s.replace('w.SchoolV60={install,','w.SchoolV60={amountWordsHint,decorate,install,'));
 h.render('<input id="staffSalary" type="number" value="50">');const input=h.document.getElementById('staffSalary');
 h.context.SchoolV60.amountWordsHint(input);assert.match(input.hints[0].textContent,/خمسون/);assert.equal(input.events.get('input').length,1);
 h.context.SchoolV60.amountWordsHint(input);assert.equal(input.hints.length,1);
 input.dataset.valueKind='percentage';h.context.SchoolV60.amountWordsHint(input);assert.equal(input.hints[0].isConnected,false);assert.equal(input.events.get('input').length,0);assert.equal(input.dataset.v60Words,undefined);
});
test('attendance percentage metadata is respected before the shared money UI loads',()=>{
 const h=harness({preflight:false});h.load('v60-system',s=>s.replace('w.SchoolV60={install,','w.SchoolV60={amountWordsHint,install,'));
 for(const markup of ['<input id="atLateCredit" type="number" value="50">','<input id="customCredit" type="number" data-money="false" value="100">','<input id="totalScore" type="number" data-value-kind="score" value="100">']){h.render(markup);const input=[...h.elements.values()].at(-1);h.context.SchoolV60.amountWordsHint(input);assert.equal(input.hints?.length||0,0);}
});

test('student name edit through real form, reconciliation and before-write wrapper preserves issued history',async()=>{
 const h=harness(),before=copy(h.data);h.openStudent();value(h,'sm292FullName','Synthetic corrected pupil512');await h.submitStudent();
 assert.equal(error(h),'');assert.equal(h.writes.length,1);assert.equal(h.data.students[0].id,'S1');assert.equal(h.data.students[0].name,'Synthetic corrected pupil512');assert.equal(h.data.students[0].fullName,'Synthetic corrected pupil512');
 const user=h.data.users.find(x=>x.studentId==='S1');assert.equal(user.name,'Synthetic corrected pupil512');
 for(const key of historyTables)assert.deepEqual(h.data[key],before[key],key);
 assert.deepEqual(h.data.v12.journalEntries,before.v12.journalEntries);assert.deepEqual(h.data.v12.journalLines,before.v12.journalLines);
 assert.doesNotThrow(()=>h.rules.validate(before,h.data));assert(h.events.some(([kind,message])=>kind==='toast'&&/محفوظة على هذا الجهاز/.test(message)));
});
for(const table of ['grades','monthlyAssessments','academicHistory','yearSnapshots'])test('profile rename preserves named '+table+' snapshots without a history rewrite',()=>{
 const data=fixture();if(!data[table]?.length)data[table]=[{id:'SYNTHETIC-HISTORY512',studentId:'S1',yearId:1}];for(const row of data[table])if(row.studentId==='S1')row.studentName=data.students[0].name;
 const h=harness({data,preflight:false}),before=copy(data);h.context.SchoolStudentManagement292Core.updateStudent(data,data.users[0],'S1',{fullName:'Synthetic current name512'});h.context.SchoolStudentConsistency.reconcile(data);
 assert.deepEqual(data[table],before[table]);assert.doesNotThrow(()=>h.rules.validate(before,data));
});
test('student rename retains original registration approvals and operation audit images',()=>{
 const h=harness({preflight:false}),data=h.data;data.v12.registrationRequests=[{id:'SYNTHETIC-APPROVAL512',studentId:'S1',studentName:data.students[0].name,status:'approved',approvalResult:{studentId:'S1',studentName:data.students[0].name}}];data.v12.operationLedger.push({id:'SYNTHETIC-OLD-AUDIT512',studentId:'S1',after:{studentId:'S1',studentName:data.students[0].name}});
 const approval=copy(data.v12.registrationRequests),oldAudit=copy(data.v12.operationLedger.at(-1));h.context.SchoolStudentManagement292Core.updateStudent(data,data.users[0],'S1',{fullName:'Synthetic current name512'});h.context.SchoolStudentConsistency.reconcile(data);
 assert.deepEqual(data.v12.registrationRequests,approval);assert.deepEqual(data.v12.operationLedger.find(x=>x.id===oldAudit.id),oldAudit);assert.equal(data.v12.operationLedger.at(-1).after.name,'Synthetic current name512');
});
test('student rename preserves a real invoiced and issued book while the current profile changes',async()=>{
 const data=fixture({legacyAssignment:false}),beforeIssue=copy(data);addIssuedBook512(data);assert.doesNotThrow(()=>F.nativeRules().validate(beforeIssue,data));
 const h=harness({data,originalPersist:true}),before=copy(data);h.openStudent();value(h,'sm292FullName','Synthetic renamed book recipient512');await h.submitStudent();
 assert.equal(h.writes.length,1,error(h));assert.equal(data.students[0].name,'Synthetic renamed book recipient512');
 for(const key of ['bookDistributions','invoices','bookPurchases'])assert.deepEqual(data[key],before[key],key);
 assert.deepEqual(data.v12.journalEntries,before.v12.journalEntries);assert.deepEqual(data.v12.journalLines,before.v12.journalLines);assert.doesNotThrow(()=>h.rules.validate(before,h.writes[0]));
});
test('student rename preserves the original named attendance record without an unauthorized attendance edit',async()=>{
 const data=fixture();addLegacyAttendance512(data);const h=harness({data,originalPersist:true}),before=copy(data);h.openStudent();value(h,'sm292FullName','Synthetic renamed attendee512');await h.submitStudent();
 assert.equal(h.writes.length,1,error(h));assert.equal(data.students[0].name,'Synthetic renamed attendee512');assert.deepEqual(data.attendance,before.attendance);assert.doesNotThrow(()=>h.rules.validate(before,h.writes[0]));
});
test('reconciliation updates only live family profiles and linked accounts, never arbitrary saved record images',()=>{
 const data=fixture();data.guardians=[{id:'GUARDIAN512',name:'Synthetic guardian512',fullName:'Synthetic guardian512',phone:'000111',studentIds:['S1'],childrenIds:['S1'],childNames:[data.students[0].name]}];
 data.students[0].guardianId='GUARDIAN512';data.users.push({id:'GUARDIAN-USER512',role:'parent',guardianId:'GUARDIAN512',name:'Synthetic guardian512',phone:'000111',active:true});
 data.customSavedImages512=[{id:'IMAGE512',studentId:'S1',studentName:data.students[0].name,studentNo:'OLD-NUMBER512',guardianName:'Synthetic guardian512',guardianPhone:'000111',snapshot:{studentId:'S1',studentName:data.students[0].name}}];
 const h=harness({data,preflight:false}),original=copy(data.customSavedImages512);
 h.context.SchoolStudentManagement292Core.updateStudent(data,data.users[0],'S1',{fullName:'Synthetic current family pupil512'});data.guardians[0].name=data.guardians[0].fullName='Synthetic corrected guardian512';data.guardians[0].phone='000222';h.context.SchoolStudentConsistency.reconcile(data);
 assert.equal(data.students[0].guardianName,'Synthetic corrected guardian512');assert.equal(data.students[0].guardianPhone,'000222');
 assert.equal(data.users.find(row=>row.id==='STUDENT-USER512').name,'Synthetic current family pupil512');assert.equal(data.users.find(row=>row.id==='GUARDIAN-USER512').name,'Synthetic corrected guardian512');assert.equal(data.users.find(row=>row.id==='GUARDIAN-USER512').phone,'000222');
 assert.deepEqual(copy(data.guardians[0].childNames),['Synthetic current family pupil512']);assert.deepEqual(data.customSavedImages512,original);
});
for(const stored of ['female','F','أنثى'])test('girls-school form preserves stored gender '+stored+' during unrelated edit',async()=>{
 const data=fixture();data.settings.schoolProfile={educationGender:'girls'};data.students[0].gender=stored;data.students[0].sex=stored;
 const h=harness({data}),before=copy(data);h.openStudent();assert.equal(h.document.getElementById('sm292Gender').value,stored);value(h,'sm292Phone','000512');await h.submitStudent();
 assert.equal(error(h),'');assert.equal(h.writes.length,1);assert.equal(data.students[0].gender,stored);assert.equal(data.students[0].sex,stored);assert.doesNotThrow(()=>h.rules.validate(before,data));
});
test('student optional dates remain empty after real v60 decoration and unrelated save',async()=>{
 const data=fixture();delete data.students[0].birthDate;delete data.students[0].joinDate;delete data.students[0].identityIssueDate;
 const h=harness({data});h.openStudent();h.load('v60-system',s=>s.replace('w.SchoolV60={install,','w.SchoolV60={decorate,install,'));h.context.SchoolV60.decorate();
 for(const id of ['sm292Birth','sm292Join','sm292IdentityDate'])assert.equal(h.document.getElementById(id).value,'');value(h,'sm292Phone','000512');await h.submitStudent();assert.equal(h.writes.length,1);
 for(const field of ['birthDate','joinDate','identityIssueDate'])assert.equal(Object.hasOwn(data.students[0],field),false,field);
});
test('readonly displayed student number cannot create an identity alias on profile edit',async()=>{
 const h=harness();delete h.data.students[0].studentNo;delete h.data.students[0].code;h.context.SchoolLocalValidation512.adoptServerState();h.openStudent();value(h,'sm292StudentNo','SYNTHETIC-TAMPERED512');value(h,'sm292Phone','000512');await h.submitStudent();
 assert.equal(h.writes.length,1);assert.equal(Object.hasOwn(h.data.students[0],'studentNo'),false);assert.equal(Object.hasOwn(h.data.students[0],'code'),false);
});
for(const [id,bad,pattern]of [['sm292FullName','',/اسم الطالب مطلوب/],['sm292Birth','2026-02-30',/تاريخ الميلاد غير صالح/],['sm292Birth','2999-01-01',/المستقبل/],['sm292IdentityDate','wrong',/تاريخ إصدار الهوية غير صالح/],['sm292Email','invalid-address',/البريد الإلكتروني/]])test('invalid student '+id+' is blocked before save or any data mutation',async()=>{
 const h=harness();h.openStudent();const before=copy(h.data);value(h,id,bad);await h.submitStudent();assert.match(error(h),pattern);assert.deepEqual(copy(h.data),before);assert.equal(h.writes.length,0);assert.equal(h.events.filter(([kind])=>kind==='save').length,0);assert(h.document.getElementById('sm292StudentForm'));
});
test('changed student gender violating school policy is rejected locally without a queued write',async()=>{
 const data=fixture();data.settings.schoolProfile={educationGender:'girls'};const h=harness({data});h.openStudent();const before=copy(data);value(h,'sm292Gender','ذكر');await h.submitStudent();assert.match(error(h),/جنس الطالب|شعبة/);assert.deepEqual(copy(data),before);assert.equal(h.writes.length,0);
});
test('student core rejects unauthorized edits and immutable IDs before ensure can alter the database',()=>{
 const h=harness({preflight:false}),before=copy(h.data),core=h.context.SchoolStudentManagement292Core;
 assert.throws(()=>core.updateStudent(h.data,{id:'DENIED512',role:'student',active:true},'S1',{fullName:'Unauthorized'}),/صلاحية/);assert.deepEqual(copy(h.data),before);
 assert.throws(()=>core.updateStudent(h.data,h.data.users[0],'S1',{id:'S2',fullName:'Wrong identity'}),/StudentId/);assert.deepEqual(copy(h.data),before);
});
test('duplicate identity and stale student version are rejected before save',async()=>{
 const h=harness();h.data.students[1].nationalId='SYNTHETIC-NID512';h.data.students[0].updatedAt='2026-01-01T00:00:00Z';h.context.SchoolLocalValidation512.adoptServerState();h.openStudent();const before=copy(h.data);value(h,'sm292National','SYNTHETIC-NID512');await h.submitStudent();assert.match(error(h),/الهوية|مستخدم/);assert.deepEqual(copy(h.data),before);assert.equal(h.writes.length,0);
 value(h,'sm292National','');h.data.students[0].updatedAt='2026-02-01T00:00:00Z';value(h,'sm292Phone','000512');await h.submitStudent();assert.match(error(h),/متعارض/);assert.equal(h.writes.length,0);
});
test('invalid financial rewrite accompanying a student edit is blocked by before-write wrapper',async()=>{
 const h=harness(),original=h.context.saveDb;h.openStudent();const before=copy(h.data);value(h,'sm292Phone','000512');h.data.invoices[0].total+=1;await h.submitStudent();
 assert.equal(h.writes.length,0);assert.match(error(h),/الأصل|المالية|الفاتورة|ثابت|متطابق|المجموع|حساب|العملية/);assert.deepEqual(h.data.invoices,before.invoices);assert.deepEqual(h.data.students,before.students);assert.equal(h.context.saveDb,original);
});
test('real student delta batch applies once and reaches a second device; conflicts remain rejected',async()=>{
 const h=harness(),before=copy(h.data);h.openStudent();value(h,'sm292FullName','Synthetic renamed over sync512');value(h,'sm292Phone','000512');await h.submitStudent();assert.equal(h.writes.length,1);
 const changes=Delta.diff(before,h.data);let server=copy(before);for(const batch of Batch.batches(changes,h.data,200))server=h.rules.validate(server,Delta.apply(server,batch)).database;
 assert.equal(server.students[0].name,'Synthetic renamed over sync512');assert.deepEqual(Delta.apply(server,changes),server);const otherDevice=Delta.apply(before,Delta.diff(before,server));assert.deepEqual(otherDevice.students,server.students);
 const conflict=copy(before);conflict.students[0].phone='000999';assert.throws(()=>Delta.apply(conflict,changes),e=>e.code==='OPERATION_CONFLICT');
});
test('student submit waits for durable confirmation and rejects duplicate clicks',async()=>{
 const gate=deferred(),h=harness({native:true,committed:()=>gate.promise});const form=h.openStudent();value(h,'sm292Phone','000512');const pending=h.submitStudent();await Promise.resolve();assert.equal(h.writes.length,1);assert(h.document.getElementById('sm292StudentForm'));assert(form.buttons.every(x=>x.disabled));await h.submitStudent();assert.equal(h.writes.length,1);gate.resolve();await pending;assert.equal(h.document.getElementById('sm292StudentForm'),null);
});
test('late student ACK retains exact student and audit operation for retry',async()=>{
 let attempt=0;const h=harness({native:true,committed:()=>++attempt===1?Promise.reject(Error('Synthetic delayed ACK')):Promise.resolve()});h.openStudent();value(h,'sm292Phone','000512');await h.submitStudent();assert.match(error(h),/لم يتأكد/);const ledger=copy(h.data.v12.operationLedger),id=h.data.students[0].id;await h.submitStudent();assert.equal(h.data.students[0].id,id);assert.deepEqual(copy(h.data.v12.operationLedger),ledger);assert.equal(h.document.getElementById('sm292StudentForm'),null);
});
test('rejected asynchronous student persistence does not announce success or lose concurrent fields',async()=>{
 const gate=deferred(),h=harness({preflight:false,save:()=>gate.promise});h.openStudent();const before=copy(h.data.students[0]);value(h,'sm292Phone','000512');value(h,'sm292FullName','Synthetic rejected rename');const pending=h.submitStudent();h.data.students[0].phone='000999';gate.resolve(false);await pending;
 assert.match(error(h),/تعذر/);assert.equal(h.data.students[0].name,before.name);assert.equal(h.data.students[0].phone,'000999');assert(h.document.getElementById('sm292StudentForm'));assert.equal(h.events.some(([kind,message])=>kind==='toast'&&/محفوظة/.test(message)),false);
});

for(const type of ['teacher','مدرس'])test('staff form preserves legacy '+type+' while editing name and profession',async()=>{
 const data=fixture();data.staff[0].type=type;data.teachers[0].type=type;const h=harness({data}),before=copy(data);h.openStaff();assert.equal(h.document.getElementById('staffType').value,type);value(h,'staffName','Synthetic corrected employee512');value(h,'staffSpecialty','Synthetic revised profession512');assert.equal(await h.saveStaff(),true);assert.equal(h.writes.length,1);assert.equal(data.staff[0].type,type);assert.equal(data.staff[0].id,'STAFF509');assert.equal(data.staff[0].jobTitle,'Synthetic revised profession512');assert.deepEqual(data.classSubjects,before.classSubjects);assert.doesNotThrow(()=>h.rules.validate(before,data));
});
test('staff inactive/missing location IDs and optional hire date survive unrelated edit',async()=>{
 const data=fixture();Object.assign(data.staff[0],{countryId:'OLD-COUNTRY512',country:'Synthetic old country',provinceId:'OLD-GOV512',governorate:'Synthetic old governorate',districtId:'OLD-DIST512',district:'Synthetic old district',gender:'female',sex:'female'});data.countries=[{id:'OLD-COUNTRY512',name:'Synthetic old country',active:false}];const h=harness({data}),before=copy(data.staff[0]);h.openStaff();h.load('v60-system',s=>s.replace('w.SchoolV60={install,','w.SchoolV60={decorate,install,'));h.context.SchoolV60.decorate();assert.equal(h.document.getElementById('staffHireDate').value,'');assert.equal(h.document.getElementById('staffCountry').value,'OLD-COUNTRY512');assert.equal(h.document.getElementById('staffGovernorate').value,'OLD-GOV512');value(h,'staffPhone','000512');assert.equal(await h.saveStaff(),true);
 for(const key of ['countryId','country','provinceId','governorate','districtId','district','gender','sex'])assert.equal(data.staff[0][key],before[key],key);assert.equal(Object.hasOwn(data.staff[0],'hireDate'),false);assert.equal(Object.hasOwn(data.staff[0],'governorateId'),false);
});
for(const [id,bad,pattern]of [['staffSalary','-1',/الراتب/],['staffSalary','not-a-number',/الراتب/],['staffHireDate','2026-02-30',/تاريخ التعيين/],['staffCountry','MISSING512',/الدولة/],['staffQualification','MISSING512',/المؤهل/],['staffType','MISSING512',/نوع الموظف/]])test('invalid staff '+id+' is blocked before mutation or disk write',async()=>{
 const h=harness();h.openStaff();const before=copy(h.data);value(h,id,bad);assert.equal(await h.saveStaff(),false);assert.match(h.document.getElementById('staffRecordError').textContent,pattern);assert.deepEqual(copy(h.data),before);assert.equal(h.writes.length,0);assert.equal(h.events.filter(([kind])=>kind==='save').length,0);
 if(id==='staffHireDate'||id==='staffSalary'&&bad==='-1'){
  const data=fixture();data.staff[0].salary=0;const partial=harness({data});partial.openStaff();const original=copy(partial.data),input=value(partial,id,'');input.validity.badInput=true;
  assert.equal(await partial.saveStaff(),false);assert.match(partial.document.getElementById('staffRecordError').textContent,pattern);assert.deepEqual(copy(partial.data),original);assert.equal(partial.writes.length,0);
 }
});
test('intentional staff type change still checks academic assignment rules before disk write',async()=>{
 const h=harness();h.openStaff();const before=copy(h.data);value(h,'staffType','سائق');assert.equal(await h.saveStaff(),false);assert.equal(h.writes.length,0);assert.match(h.document.getElementById('staffRecordError').textContent,/المعلم|عدد حصص|التكليف|موظف السنة/);assert.deepEqual(h.data.staff,before.staff);assert.deepEqual(h.data.classSubjects,before.classSubjects);
});
test('original index student persister includes real audit and usage wrappers before disk validation',async()=>{
 const h=harness({originalPersist:true}),before=copy(h.data);h.openStudent();value(h,'sm292FullName','Synthetic original persister name512');await h.submitStudent();
 assert.equal(h.writes.length,1,error(h));assert.equal(h.data.students[0].name,'Synthetic original persister name512');assert.equal(h.data.v6AuditLog.length,1);assert.match(h.data.v6AuditLog[0].action,/تحديث ملف الطالب/);assert.equal(h.context.SchoolOperationUsage413.plan(h.context.db,'تحديث ملف الطالب').count,0);
 for(const key of historyTables)assert.deepEqual(h.data[key],before[key],key);assert.doesNotThrow(()=>h.rules.validate(before,h.writes[0]));assert.equal(h.document.getElementById('sm292StudentForm'),null);
});
test('original index staff persister accepts profession edit with unchanged legacy assignment',async()=>{
 const data=fixture();data.staff[0].type='teacher';data.teachers[0].type='teacher';const h=harness({data,originalPersist:true}),before=copy(data);h.openStaff();value(h,'staffSpecialty','Synthetic original persister profession512');assert.equal(await h.saveStaff(),true,h.document.getElementById('staffRecordError').textContent);
 assert.equal(h.writes.length,1);assert.equal(data.staff[0].type,'teacher');assert.equal(data.v6AuditLog.length,1);assert.equal(h.context.SchoolOperationUsage413.plan(h.context.db,'تعديل بيانات الموظف').count,0);assert.doesNotThrow(()=>h.rules.validate(before,h.writes[0]));
});
test('original persister cannot hide a before-write business rejection behind its false return',async()=>{
 const h=harness({originalPersist:true}),before=copy(h.data);h.load('save-success');h.openStaff();value(h,'staffType','سائق');assert.equal(await h.saveStaff(),false);assert.equal(h.writes.length,0);assert.deepEqual(Delta.diff({staff:before.staff,classSubjects:before.classSubjects},{staff:h.context.db.staff,classSubjects:h.context.db.classSubjects}),[]);assert.equal(h.events.some(([kind,message])=>kind==='toast'&&/محفوظة على هذا الجهاز/.test(message)),false);
 assert(h.events.some(([kind,message])=>kind==='toast'&&/فشل حفظ البيانات/.test(message)));
 const dialog=h.document.getElementById('schoolSaveValidation512');assert(dialog,'Real save feedback remains available after the original persister replaces db');assert.equal(dialog.getAttribute('role'),'alertdialog');assert.match(dialog.children.map(node=>node.textContent).join(' '),/عدد حصص المادة/);assert.match(dialog.children.map(node=>node.textContent).join(' '),/لم تُضف هذه المحاولة إلى المزامنة/);assert.equal(h.document.getElementById('staffRecordSave').disabled,false);
});
test('student form can retry its unchanged draft after a confirmed legacy business rollback replaces db',async()=>{
 const h=harness({originalPersist:true,native:true}),before=copy(h.context.db),original=h.context.db;h.load('save-success');const form=h.openStudent();value(h,'sm292Phone','000512');h.context.db.invoices[0].total+=1;
 await h.submitStudent();assert.equal(h.writes.length,0);assert.notEqual(h.context.db,original);assert.equal(h.document.getElementById('sm292StudentForm'),form);assert.equal(h.document.getElementById('sm292Phone').value,'000512');assert.match(error(h),/أصل العملية المالية ثابت: total/);assert.equal(form.buttons[0].disabled,false);assert.deepEqual(copy(h.context.db.invoices),before.invoices);assert.equal(h.context.db.students[0].phone,before.students[0].phone);assert(h.document.getElementById('schoolSaveValidation512'));
 await h.submitStudent();assert.equal(h.writes.length,1,error(h));assert.equal(h.context.db.students[0].phone,'000512');assert.equal(h.context.db.students[0].id,'S1');assert.deepEqual(copy(h.context.db.invoices),before.invoices);assert.equal(h.document.getElementById('sm292StudentForm'),null);assert.doesNotThrow(()=>h.rules.validate(before,h.writes[0]));
});
test('confirmed student rejection never rebinds a different epoch, school, account, username or form',async()=>{
 const changes={epoch:h=>{h.context.__workspaceEpoch='OTHER-WORKSPACE512';},school:h=>{h.context.db.settings.schoolCode='OTHER-SCHOOL512';},account:h=>{h.context.currentUser={...h.context.currentUser,id:'OTHER-ADMIN512'};},username:h=>{h.context.currentUser={...h.context.currentUser,username:'other-admin512'};},form:h=>{h.context.SchoolStudentManagement292.studentForm(h.context.db.students[0]);}};
 for(const [kind,change]of Object.entries(changes)){
  const h=harness({originalPersist:true,native:true}),before=copy(h.context.db);h.context.__workspaceEpoch='ORIGINAL-WORKSPACE512';await h.document.dispatch('school:session',null);const form=h.openStudent(),box=h.document.getElementById('sm292FormError');value(h,'sm292Phone','000512');h.context.db.invoices[0].total+=1;const persist=h.context.saveDb;h.context.saveDb=function(...args){try{return persist.apply(this,args);}catch(cause){change(h);throw cause;}};
  await h.submitStudent();assert.equal(h.writes.length,0,kind);assert.equal(box.textContent,'',kind);assert.equal(form.buttons[0].disabled,true,kind);assert.equal(h.context.db.students[0].phone,before.students[0].phone,kind);assert.deepEqual(copy(h.context.db.invoices),before.invoices,kind);
  if(kind==='form'){const replacement=h.document.getElementById('sm292StudentForm');assert.notEqual(replacement,form);assert.equal(replacement.buttons[0].disabled,false);assert.equal(h.document.getElementById('sm292FormError').textContent,'');}
 }
});
test('an accepted native write with an uncertain ACK never enters the confirmed business rollback rebind',async()=>{
 let h;h=harness({originalPersist:true,native:true,committed:()=>{h.context.db=copy(h.context.db);return Promise.reject(Object.assign(Error('Synthetic uncertain native ACK512'),{code:'LOCAL_BUSINESS_RULE_REJECTED',localValidation512:true}));}});const form=h.openStudent(),original=h.context.db;value(h,'sm292Phone','000512');await h.submitStudent();
 assert.equal(h.writes.length,1);assert.equal(original.students[0].phone,'000512');assert.equal(h.context.db.students[0].phone,'000512');assert.notEqual(h.context.db,original);assert.equal(form.buttons[0].disabled,true);assert.equal(error(h),'');assert.equal(h.document.getElementById('sm292StudentForm'),form);assert.equal(h.events.some(([kind,message])=>kind==='toast'&&/محفوظة على هذا الجهاز/.test(message)),false);
});
