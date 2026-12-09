'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,reportHost,studentHost,H,A}=require('./fixture.cjs');
const ids=list=>Array.from(list,x=>x.id),copy=x=>JSON.parse(JSON.stringify(x));

test('all class and grade display ordering uses academic metadata and stable legacy Arabic names without mutation',()=>{
 const db={classes:[],gradeLevels292:[{id:'G11',order:11}]};
 const list=[{id:'ten',name:'الصف العاشر'},{id:'two',name:'الصف الثاني'},{id:'one',name:'الصف الأول'},{id:'twelve',name:'الثاني عشر'},{id:'three',name:'الثالث'},{id:'eleven',name:'أي اسم',gradeLevelId:'G11'}];db.classes=list;const before=JSON.stringify(db);
 assert.deepEqual(ids(A.sortClasses709(db,list)),['one','two','three','ten','eleven','twelve']);assert.equal(JSON.stringify(db),before);
 assert.deepEqual(ids(A.sortClasses709({},[{id:'s2',name:'الثاني الثانوي'},{id:'p9',name:'الصف التاسع'},{id:'s1',name:'الأول الثانوي'}])),['p9','s1','s2']);
 const classes=A.classesForYear(fixture().db,1);assert.notStrictEqual(A.sortClasses709(fixture().db,classes),classes);
});

test('report type selection exposes student search, supplier, employee and cash account fields before applying report',()=>{
 const h=reportHost();
 for(const [type,field] of [['student','studentQuery'],['supplier','supplierId'],['employee','staffId'],['cashbox','accountId']]){
  h.base.state.applied=true;h.base.state.supplierId='stale';h.center.prepareSelected709(type);
  assert.equal(h.base.state.applied,false,type);assert.equal(h.base.state.type,type);assert.match(h.content.innerHTML,new RegExp('data-v55-field="'+field+'"'));assert.equal(h.base.state.supplierId,'');assert.equal(h.base.state.from,'2026-09-01');
 }
 h.center.prepareSelected709('bankMovements');assert.match(h.content.innerHTML,/data-r292-field="accountId"/);assert.match(h.content.innerHTML,/BANK1/);assert.doesNotMatch(h.content.innerHTML,/option value="CASH1"/);
 h.center.prepareSelected709('supplierBalances');assert.match(h.content.innerHTML,/data-r292-field="supplierId"/);
});

test('dynamic financial options retain finance permissions and branch scope',()=>{
 const h=reportHost(),saved=copy(h.base.state);h.user.isFullAdmin=false;h.user.role='accountant';h.user.financialAccountId='BANK1';h.user.branchId='B1';
 const choices=h.base.filterChoices709('cashbox',{yearId:1,branchId:'B1'});assert.deepEqual(ids(choices.accounts),['BANK1']);assert.deepEqual(copy(h.base.state),saved);
 h.permissions({finance:{view:false,print:false,export:false}});assert.equal(h.base.filterChoices709('cashbox',{}).accounts.length,0);assert.equal(h.base.preview709('supplier',{}),false);
});

test('class roster numbers exactly its filtered rows in Arabic and displays their count',()=>{
 const h=reportHost();Object.assign(h.center.centerState,{classId:'C1',studentId:'',studentQuery:'',yearId:1});h.center.open('class');
 assert.match(h.content.innerHTML,/<th>م<\/th>/);assert.match(h.content.innerHTML,/<td>١<\/td>/);assert.match(h.content.innerHTML,/عدد الطلاب: ٢/);assert.match(h.content.innerHTML,/<td>٢<\/td>/);assert.doesNotMatch(h.content.innerHTML,/ليلى خريجة تجريبية/);
});

test('academic cascade uses the selected historical year before the class without unlocking ordinary historical reports',()=>{
 const h=reportHost(),s=h.center.centerState;h.center.prepareSelected709('academicRecord709');
 assert.match(h.content.innerHTML,/اختر الصف/);assert.match(h.content.innerHTML,/data-r292-field="classId" disabled/);assert.equal(h.center.academicReady709(),false);
 Object.assign(s,{classId:'OLD',recordYear709:'Y0',recordMode709:'year'});assert.equal(h.center.academicReady709(),true);assert.deepEqual(ids(h.center.academicSelection709().students),['GRAD709']);
 h.center.open('academicRecord709');assert.match(h.content.innerHTML,/ليلى خريجة تجريبية/);assert.match(h.content.innerHTML,/عدد الطلاب: ١/);
 const html=h.center.academicDocument709(h.db.students.find(x=>x.id==='GRAD709'));assert.match(html,/2025 \/ 2026/);assert.doesNotMatch(html,/أحمد طالب تجريبي/);
 assert.throws(()=>h.center.academicDocument709(h.db.students[0]),/خارج نطاق/);
 Object.assign(s,{yearId:'Y0'});h.center.open('class');assert.ok(h.logs.toasts.some(x=>/السنة|الحالية|مقفل/.test(x)));
});

test('academic record selection and direct printing reject forbidden students and retain header/selected month',()=>{
 const h=reportHost(),s=h.center.centerState;Object.assign(s,{selectedReportId:'academicRecord709',classId:'C1',recordYear709:1,recordMode709:'monthly',recordTerm709:'term1',recordMonth709:'2026-09'});
 assert.equal(h.center.academicReady709(),true);h.center.printAcademic709('GRAD709');assert.equal(h.logs.printed.length,0);assert.match(h.logs.toasts.at(-1),/خارج نطاق/);
 h.center.printAcademic709('S1');assert.equal(h.logs.printed.length,1);assert.match(h.logs.printed[0].html,/2026-09/);assert.match(h.logs.printed[0].html,/data-school-report-header="provided"/);
 h.user.isFullAdmin=false;h.user.role='teacher';h.user.branchId='B2';assert.equal(h.center.academicReady709(),false);h.center.printAcademic709('S1');assert.equal(h.logs.printed.length,1);
});

test('all years groups year-specific class IDs by grade and prints only the chosen student in that grade',()=>{
 const h=reportHost(),s=h.center.centerState,source=h.db.classes.find(c=>c.id==='C1');
 const earlier={...source,id:'C1-prior715',yearId:'Y0'};
 h.db.classes.push(earlier);
 h.db.enrollments.push({id:'previous715',yearId:'Y0',classId:earlier.id,branchId:'B1',studentId:'S1',status:'enrolled'});
 const grade='grade:'+source.gradeLevelId;
 Object.assign(s,{recordYear709:'all-years',classId:grade,studentId:'S1',recordMode709:'year'});
 const picker=h.center.academicSelection709();
 assert.ok(picker.classes.some(c=>c.id===grade));
 const html=h.center.academicDocument709(h.db.students.find(x=>x.id==='S1'));
 assert.match(html,/2025 \/ 2026/);assert.match(html,/2026 \/ 2027/);
 assert.doesNotMatch(html,/ليلى خريجة تجريبية/);
 assert.throws(()=>h.center.academicDocument709(h.db.students.find(x=>x.id==='GRAD709')),/خارج نطاق/);
 assert.equal(h.db.settings.academicYearId,1);
});

test('monthly totals are policy-based and incomplete, duplicate or pending marks never become a passed result',()=>{
 const {db,user}=fixture(),before=JSON.stringify(db),base=H.monthlySummary709(db,'S1',{user});assert.equal(JSON.stringify(db),before);assert.equal(base[0].total,516);assert.equal(base[0].average,86);assert.equal(base[0].resultCode,'passed');assert.equal(base.length,4);
 const row=db.monthlyAssessments.find(r=>r.studentId==='S1'&&r.month==='2026-09');db.monthlyAssessments.push({...row,id:'DUPLICATE709'});let result=H.monthlySummary709(db,'S1',{user})[0];assert.equal(result.total,null);assert.equal(result.resultCode,'incomplete');
 db.monthlyAssessments.pop();db.monthlyAssessments=db.monthlyAssessments.filter(r=>r!==row);result=H.monthlySummary709(db,'S1',{user})[0];assert.equal(result.rows.length,6);assert.equal(result.average,null);assert.equal(result.resultCode,'incomplete');
 db.monthlyAssessments.push({...row});for(const submission of db.v12.gradeSubmissions)if(submission.studentId===row.studentId&&submission.subjectId===row.subjectId&&submission.month===row.month)submission.status='submitted';result=H.monthlySummary709(db,'S1',{user})[0];assert.ok(['incomplete','pending'].includes(result.resultCode));
 assert.deepEqual(H.monthlySummary709(db,'S1',{user:{id:'stranger',role:'parent',guardianId:'other'}}),[]);
});

test('monthly result follows grade pass threshold rather than assuming all entered marks pass',()=>{
 const {db,user}=fixture();const grade=db.gradeLevels292.find(g=>g.id===db.classes.find(c=>c.id==='C1').gradeLevelId);grade.passMark=90;
 assert.equal(H.monthlySummary709(db,'S1',{user})[0].resultCode,'failed');grade.passMark=50;grade.passRule='average';grade.maxFailedSubjects=0;
 assert.equal(H.monthlySummary709(db,'S1',{user})[0].resultCode,'passed');
 const html=H.renderGrades533(db,'S1',{user});assert.match(html,/الإجمالي/);assert.match(html,/المعدل/);assert.match(html,/النتيجة/);assert.match(html,/2026-09/);assert.match(html,/النتيجة النهائية للفصلين/);
});

test('switching to graduates clears stale mode filters and supplies historical class choices from permitted students',()=>{
 const h=studentHost(),s=h.students.state;Object.assign(s,{branchId:'B1',classId:'C1',gender:'ذكر',gradeId:'stale',query:'أحمد',enrollment:'enrolled'});h.students.switchArchive709();
 assert.equal(s.archive524,true);for(const key of ['branchId','classId','gender','gradeId','query','enrollment'])assert.equal(s[key],'');assert.equal(s.showAdvanced,true);
 assert.ok(ids(h.students.filterClassChoices709()).includes('OLD'));assert.deepEqual(Array.from(h.students.filtered(),doc=>doc.student.id),['GRAD709']);
 s.branchId='B2';s.gender='أنثى';s.classId='OLD';assert.deepEqual(Array.from(h.students.filtered(),doc=>doc.student.id),['GRAD709']);
 h.students.switchArchive709();assert.equal(s.archive524,false);assert.equal(s.classId,'');
});

test('annual registration class counts use unique current enrollments and remain zero for an empty class',()=>{
 const h=studentHost(),R=h.registration,db=h.db;const current=db.enrollments.find(e=>e.studentId==='S1'&&String(e.yearId)==='1');db.enrollments.push({...current,id:'DUP-EN709'});
 const s=R.summary(db),counts=R.registrationCounts709(db,s,'C1');assert.equal(counts.registered,2);assert.equal(R.registrationCounts709(db,s,'C10').registered,0);assert.equal(R.registrationCounts709(db,s,'OLD').registered,0);assert.equal(R.registrationCounts709(db,s).registered,s.registered);
});


test('academic record cannot widen a legacy teacher class assignment to the whole branch',()=>{
 const h=reportHost(),s=h.center.centerState;h.user.isFullAdmin=false;h.user.role='teacher';h.user.branchId='B1';h.user.classIds=['C2'];
 Object.assign(s,{selectedReportId:'academicRecord709',classId:'C1',recordYear709:1,recordMode709:'monthly',recordTerm709:'term1',recordMonth709:'2026-09'});
 assert.equal(h.center.academicReady709(),false);assert.equal(h.center.academicReferences709().some(x=>x.student.id==='S1'),false);h.center.printAcademic709('S1');assert.equal(h.logs.printed.length,0);
 h.user.classIds=['C1'];assert.equal(h.center.academicReady709(),true);h.center.printAcademic709('S1');assert.equal(h.logs.printed.length,1);
});


test('custom class-filtered rosters keep numbering across pages, printing and export',async()=>{
 const h=reportHost(),s=h.center.centerState;Object.assign(s,{classId:'C1',studentId:'',studentQuery:'',yearId:1,pageSize:1});h.center.open('studentsAll');
 assert.match(h.content.innerHTML,/<th>م<\/th>/);assert.match(h.content.innerHTML,/<td>١<\/td>/);assert.match(h.content.innerHTML,/عدد السجلات: ٢/);
 const original=h.center.reportData('studentsAll');assert.equal(original.heads[0],'رقم الطالب');
 // The legacy harness dispatches the previous-page control; arrive at page 2.
 s.page=2;h.click('[data-r292-page]');assert.match(h.content.innerHTML,/<tbody><tr><td>٢<\/td>/);
 // The print path rebuilds the full filtered array, rather than the UI page.
 h.click('[data-r292-print]');const printed=h.logs.printed.at(-1).html;assert.match(printed,/<td>١<\/td>/);assert.match(printed,/<td>٢<\/td>/);assert.doesNotMatch(printed,/ليلى خريجة/);
 h.click('[data-r292-excel]');const excel=await h.logs.blobs.at(-1).text();assert.match(excel,/<th>م<\/th>/);assert.match(excel,/<td>١<\/td>/);assert.match(excel,/<td>٢<\/td>/);
});


test('student overview opens with its actual ledger dependency before switching to monthly grades',()=>{
 const h=studentHost(),notices=[];h.w.toast=message=>notices.push(message);
 assert.equal(typeof h.w.SchoolV60Core.ledger,'function');
 h.students.profile('S1');assert.deepEqual(notices,[]);assert.match(h.content.innerHTML,/class="sm292-page sm292-profile"/);assert.match(h.content.innerHTML,/data-sm292-tab="grades"/);
 // Verify the original account read as well: the overview is not bypassed.
 const account=h.w.SchoolPortalCore.studentAccount(h.db,'S1',1);assert.equal(account.total,1000);assert.equal(account.paid,400);assert.equal(account.remaining,600);
});
