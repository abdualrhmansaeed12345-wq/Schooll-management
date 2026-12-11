'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const raw=path.resolve(__dirname,'../../Resources/Raw'),D=require(raw+'/operation-delta250.js'),A=require(raw+'/academic-structure292-core.js'),Q=require('../Sync445/year-fixture.cjs');
const Setup=require(raw+'/school-setup-core.js'),Import=require(raw+'/student-import-core.js'),Grade=require(raw+'/grade-import-core332.js');
function school(){const d=Q.fixture();A.init(d);d.settings.syncUrl='https://synthetic526.invalid/api/sync';return d;}
test('blank gender follows the selected girls section and preview identifies its source',async()=>{
 const d=school();d.classes[0].gender='girls';d.classes[0].name='الأول الابتدائي - بنات - أ';
 const before=structuredClone(d),p=await Import.prepare(d,[{name:'طالبة اختبار اسم عائلة',classId:'C1'}],{actor:d.users[0]},{yield:async()=>{}});
 assert.equal(p.stats.invalid,0);assert.equal(p.stats.added,1);assert.equal(p.students.at(-1).gender,'female');assert.equal(p.students.at(-1).classId,'C1');assert.equal(p.preview[0].genderLabel,'أنثى');assert.equal(p.preview[0].genderSource,'نوع الشعبة');assert.deepEqual(d,before);
});
test('an unspecified gender in a shared section is reviewable instead of silently saved as male',async()=>{
 const d=school(),p=await Import.prepare(d,[{name:'طالب اختبار اسم عائلة',classId:'C1'}],{actor:d.users[0]},{yield:async()=>{}});
 assert.equal(p.stats.invalid,1);assert.equal(p.stats.added,0);assert.match(p.preview[0].status,/الجنس غير محدد/);
});
test('a blank import cell never changes an existing female pupil to male',async()=>{
 const d=school();d.students[0].gender='female';d.students[0].guardianId='G526';d.guardians=[{id:'G526',name:'Synthetic guardian'}];d.classes[0].gender='girls';
 const p=await Import.prepare(d,[{name:d.students[0].name,studentNo:d.students[0].studentNo,classId:'C1'}],{actor:d.users[0],duplicates:'update'},{yield:async()=>{}});
 assert.equal(p.stats.invalid,0);assert.equal(p.stats.updated,1);assert.equal(p.students[0].gender,'female');
});
test('grade preview survives transport clocks and object key order but detects actual policy, lock and actor changes',()=>{
 const d=school(),u=d.users[0],finger=()=>Grade.previewFingerprint526(d,u),before=finger();
 d.settings.lastSyncAt='2026-11-18T05:00:00Z';d.settings.lastLocalChangeAt='2026-11-18T05:01:00Z';d.settings.syncV6={endpoint:'https://synthetic526.invalid/api/sync',lastSyncAt:'2026-11-18T05:02:00Z'};u.lastLoginAt='2026-11-18T05:03:00Z';d.grades[0].updatedAt='2026-11-18T05:04:00Z';d.settings=Object.fromEntries(Object.entries(d.settings).reverse());assert.equal(finger(),before);
 for(const mutate of [()=>d.grades[0].termExam++,()=>d.settings.passMark++,()=>d.termStates.push({id:'LOCK526',locked:true,yearId:1}),()=>u.active=false]){const b=finger();mutate();assert.notEqual(finger(),b);}
});
test('first registration reconciles authenticated server materialization before its baseline without deleting collections or a local edit',()=>{
 const d=school(),actor=d.users[0],submitted=structuredClone(d),remote=structuredClone(d);
 remote.schoolSupplies=[];remote.stockAdjustments=[];remote.v12.qualifications=[];remote.settings.schoolProfile={schoolCode:'SYNTHETIC-PROFILE526',name:'School526'};
 d.settings.schoolName='Local edit during registration';d.settings.setupRegistration323={phase:'Verifying'};const state=d.settings.setupRegistration323;
 const journal={operations:[{operationId:'ORIGINAL526'}],groups:[]};d._localSyncAck317=journal;
 Setup.reconcileInitial526(submitted,d,remote,actor);
 assert.equal(d.users[0],actor);assert.equal(d.settings.setupRegistration323,state);assert.equal(d._localSyncAck317,journal);assert.equal(d.settings.schoolName,'Local edit during registration');assert.deepEqual(d.schoolSupplies,[]);assert.deepEqual(d.stockAdjustments,[]);assert.deepEqual(d.v12.qualifications,[]);assert.equal(d.settings.schoolProfile.schoolCode,'SYNTHETIC-PROFILE526');
 const delta=D.diff(remote,d);assert(!delta.some(c=>c.afterExists===false));assert(delta.some(c=>c.path.join('.')==='settings.schoolName'));
});
test('first-school periods and calendar have one coherent schedule, preserving zero break and 45-minute lessons',()=>{
 const d=school();delete d.v12.tenant.registered;Object.assign(d.settings,{lessonCount:6,lessonDurationMinutes:45,breakAfterPeriod:3,breakMinutes:0});d.v12.schoolCalendar={lessonsPerDay:8,lessonMinutes:40,breakAfter:4,breakMinutes:20,dayStart:'07:30'};
 Setup.prepareSchedule526(d);assert.equal(d.lessonPeriods.length,6);assert.equal(d.lessonPeriods[0].duration,45);assert.equal(d.v12.schoolCalendar.lessonsPerDay,6);assert.equal(d.v12.schoolCalendar.lessonMinutes,45);assert.equal(d.v12.schoolCalendar.breakMinutes,0);
 d.v12.tenant.registered=true;const b=structuredClone(d);assert.equal(Setup.prepareSchedule526(d),false);assert.deepEqual(d,b);
});
test('an explicit authoritative restore bypasses delta reconstruction and preserves server authentication metadata',async()=>{
 const d=school(),known={database:structuredClone(d),revision:1},calls=[],remote=structuredClone(d);remote.schoolSupplies=[];
 const response={ok:true,schoolId:d.settings.schoolCode,revision:2,database:remote,accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,user:d.users[0]};
 const w={db:d,currentUser:d.users[0],SchoolDelta250:D,SchoolAutoSync:{baseline:()=>known},__workspaceEpoch:'526',__schoolNativeInstallationId:'SYN526'};
 vm.runInNewContext(fs.readFileSync(raw+'/operation-sync250.js','utf8'),{window:w,TextEncoder});
 const out=await w.SchoolOperationSync250.request(d.settings.syncUrl,{action:'pull',schoolId:d.settings.schoolCode,fullSnapshot526:true},async(ep,body)=>{calls.push(body);return response;});
 assert.equal(calls.length,1);assert.equal(calls[0].action,'pull');assert.equal(out,response);assert.equal(out.accountAuthenticated,true);assert.equal(out.scoped,false);
});
test('adding the 5001st immutable audit row retains all prior records and produces only an append',()=>{
 const d=school();d.v6AuditLog=Array.from({length:5000},(_,i)=>({id:i+1,action:'Historical synthetic action',createdAt:'2026-11-01T00:00:00Z'}));const before=structuredClone(d);
 const html=fs.readFileSync(raw+'/index.html','utf8'),start=html.indexOf('function schoolV8Audit('),end=html.indexOf('\nfunction ',start+10);
 const c={db:d,currentUser:d.users[0],schoolV8NextId:rows=>Math.max(...rows.map(x=>Number(x.id)))+1,schoolV8Array:k=>(d[k]||=[]),schoolV8UserName:u=>u.name,schoolV8RoleLabel:s=>s,schoolV8Now:()=> '2026-11-18T05:00:00Z'};c.window=c;vm.runInNewContext(html.slice(start,end),c);c.schoolV8Audit('Synthetic526 append','');
 assert.equal(d.v6AuditLog.length,5001);assert.deepEqual(d.v6AuditLog.slice(1),before.v6AuditLog);const changes=D.diff(before,d).filter(c=>c.path[0]==='v6AuditLog');assert.equal(changes.length,1);assert.equal(changes[0].beforeExists,false);assert.equal(changes[0].afterExists,true);
});
test('reopening copied-year definitions never changes a saved year identifier from string to number',()=>{
 const C=require(raw+'/year-closing292-core.js'),d=school();C.cloneYearStructure(d,d.years[0],d.years[1],d.users[0]);d.settings.academicYearId=2;A.init(d);const before=structuredClone(d);
 C.repairCopiedYearStructures(d);assert.deepEqual(D.diff(before,d),[]);
});
test('six daily periods receive a fitting secondary curriculum proposal and preserve existing manual quotas',()=>{
 const c={SchoolAcademicCore:require(raw+'/academic-core.js')};vm.runInNewContext(fs.readFileSync(raw+'/curriculum-books-core389.js','utf8'),c);const C=c.SchoolCurriculumBooksCore389,d=school();
 Object.assign(d.settings,{weeklyPeriods:30,lessonCount:6});Object.assign(d.classes[0],{gradeOrder:10,order:10});d.subjects=[];d.classCurricula=[];let id=0;
 const result=C.ensureCurriculum(d,d.classes[0],{id:()=> 'SYN526-'+(++id),now:()=> '2026-11-18T08:00:00Z'});
 assert.equal(result.changed,true);assert.equal(result.entries.length,11);assert.equal(result.entries.reduce((n,r)=>n+r.weeklyPeriods,0),30);assert(result.entries.every(r=>r.weeklyPeriods>=1));
 d.settings.curriculumConfiguredScopes=['1|C1'];d.classCurricula[0].weeklyPeriods=9;const before=structuredClone(d);C.ensureCurriculum(d,d.classes[0],{id:()=>{throw Error('No extra IDs');}});assert.equal(D.equal(d,before),true);
});
test('year closing includes an actual salary payment after termination without accruing salary outside employment',()=>{
 const P=require(raw+'/payroll-v57-core.js'),V=require(raw+'/v60-core.js'),d=school();d.staff=[{id:'STAFF526',name:'Synthetic526 staff',salary:10000,hireDate:'2026-11-01',terminationDate:'2027-05-31',active:true}];d.staffYears=[{id:'STY526',staffId:'STAFF526',yearId:1,active:true}];d.financialAccounts[0].openingBalance=1000000;
 Q.F.post(d,d.users[0],{id:'PAY526',number:'PAY526',type:'payment',partyType:'staff',partyId:'STAFF526',staffId:'STAFF526',date:'2027-06-10',expenseKind:'staffSalary',expensePeriod:'2027-05',method:'cash',accountId:'CASH1',amount:10000,currency:'YER',exchangeRate:1,description:'Synthetic delayed May settlement'});
 const expected=P.model(d,d.staff[0],{month:'2027-05',yearId:1});assert.equal(expected.total.paid,10000);
 const balance=V.yearPartyBalances(d,1,d.years[0]).find(x=>x.partyType==='staff');assert.equal(balance.partyId,'STAFF526');assert.equal(balance.amount,-60000);
 const preview=Q.preview(d);const row=preview.opening.find(x=>x.partyType==='staff');assert.equal(row.amount,-60000);assert.equal(row.side,'credit');
});
test('dashboard counts only current-year selected active staff and respects branch filters',()=>{
 const C=require(raw+'/school-design-core.js'),d=school();d.staff=[{id:'YES526',type:'معلم',active:true,branchId:'B1'},{id:'NO526',type:'معلم',active:true,branchId:'B1'},{id:'OLD526',type:'معلم',active:true},{id:'OFF526',type:'موظف',active:false},{id:'DELETED526',type:'معلم',active:true}];d.staffYears=[{id:'SY1',staffId:'YES526',yearId:1,active:true},{id:'SY2',staffId:'OLD526',yearId:2,active:true},{id:'SY3',staffId:'OFF526',yearId:1,active:true},{id:'SY4',staffId:'DELETED526',yearId:1,deletedAt:'2026-11-01'}];
 assert.equal(C.dashboardSummary(d,{yearId:1}).staffCount,1);assert.equal(C.dashboardSummary(d,{yearId:1}).teacherCount,1);assert.equal(C.dashboardSummary(d,{yearId:1,branchId:'B2'}).staffCount,0);
});
test('academic record puts maxima in headers, leaves numeric score cells and declares one provided header',()=>{
 const C=require(raw+'/academic-history292-core.js'),row={subjectName:'Synthetic subject',coursework:17,courseworkMaximum:20,exam:25,examMaximum:30,final:42,maximum:50,rating:'جيد',result:'ناجح',resultCode:'passed'},model={student:{id:'S526',name:'Synthetic pupil'},canView:true,stats:{years:1,terms:1,subjects:1},terms:[],years:[{key:'Y1',name:'Year526',classes:[{gradeName:'Grade526',sectionName:'A',schoolName:'Synthetic526 School',branchName:'Main',annualResult:'ناجح',terms:[{label:'Term526',rows:[row]}]}]}]};
 const html=C.documentHtml({settings:{schoolName:'Synthetic526 School'}},model,{includeAssessmentDetails:true});assert.match(html,/<th>أعمال السنة \(20\)<\/th>/);assert.match(html,/<th>الاختبارات \(30\)<\/th>/);assert.match(html,/<td class="ah292-grade">17<\/td>/);assert.doesNotMatch(html,/17 \/ 20|25 \/ 30/);assert.equal((html.match(/Synthetic526 School/g)||[]).length,1);assert.match(html,/data-school-report-header="provided"/);
});
test('actual registration adopts only its first authenticated server materialization before remembering the baseline',async()=>{
 const {harness,schoolId}=require('../Registration496/harness.cjs'),h=harness();let baseline;
 h.w.SchoolServer.login=async()=>{const remote=structuredClone(h.server.get(schoolId));remote.schoolSupplies=[];remote.stockAdjustments=[];remote.v12.qualifications=[];remote.settings.schoolProfile={schoolCode:'SYN526',name:'Synthetic school526'};return{ok:true,schoolId,revision:0,database:remote,scoped:false};};
 h.w.SchoolAutoSync.rememberLogin=remote=>baseline=structuredClone(remote);
 assert.equal(await h.register(),true);assert(baseline);assert(!D.diff(baseline,h.db).some(c=>c.afterExists===false));assert.deepEqual(h.db.schoolSupplies,[]);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');
});
test('the previous numeric-year alias payload validates without relaxing actual grade definition or historical guards',()=>{
 const {ctx}=require('../Transport509/fixture.cjs'),d=school();Q.C.cloneYearStructure(d,d.years[0],d.years[1],d.users[0]);d.settings.academicYearId=2;d.years[1].active=true;A.init(d);const before=structuredClone(d);
 for(const key of ['classes','gradeLevels292'])for(const row of d[key])if(String(row.yearId)==='2'){row.yearId=2;row.academicYearId=2;}
 const validate=next=>ctx.SchoolNativeApi337.validate({before,after:next,actor:before.users[0],changes:D.diff(before,next)});assert.doesNotThrow(()=>validate(d));
 for(const change of [r=>r.name='Forged grade',r=>r.passMark=1,r=>r.yearId=1,r=>r.nextGradeLevelId='FORGED526']){const bad=structuredClone(d);change(bad.gradeLevels292.find(r=>String(r.yearId)==='2'));assert.throws(()=>validate(bad));}
 const closedBefore=structuredClone(before);closedBefore.settings.closedYearIds=[2];const closed=structuredClone(d);closed.settings.closedYearIds=[2];assert.throws(()=>ctx.SchoolNativeApi337.validate({before:closedBefore,after:closed,actor:closedBefore.users[0],changes:D.diff(closedBefore,closed)}));
});
for(const mode of ['manager','native-scoped','account-scoped'])test('legacy browser stash cannot roll back an isolated workspace: '+mode,()=>{
 const html=fs.readFileSync(raw+'/index.html','utf8'),start=html.indexOf('function restoreAdminDatabase121('),end=html.indexOf('\nfunction ',start+10),database=school(),originals={operations:Array.from({length:263},(_,i)=>({operationId:'OP526-'+i,status:'Acknowledged'})),groups:[]};database._localSyncAck317=originals;
 if(mode!=='manager')database.v12.scopedBootstrap=true;
 const w={db:database,...(mode==='native-scoped'?{__schoolNativeMultiSchool489:true}:{}),...(mode==='account-scoped'?{__workspaceAccountKey495:'SYN526'}:{})};let reads=0,saves=0;const c={window:w,D:()=>w.db,savedConnection121:()=>({schoolId:database.settings.schoolCode}),adminStashKey121:()=> 'synthetic-stash',localStorage:{getItem(){reads++;return JSON.stringify({users:[{role:'admin'}]});}},isAdmin:()=>true,ensureData(){},persist(){saves++;}};
 vm.runInNewContext(html.slice(start,end),c);assert.equal(c.restoreAdminDatabase121(),false);assert.equal(w.db,database);assert.equal(database._localSyncAck317,originals);assert.equal(reads,0);assert.equal(saves,0);
});
function misclassified526(){const d=school();d.settings.schoolProfile={educationGender:'mixed',educationLayout306:'classes'};d.v12.schoolProfile={...d.settings.schoolProfile};d.classes[0].gender='boys';d.classes.push({...d.classes[0],id:'GIRLS526',gender:'girls',name:'الأول الابتدائي - بنات - أ'});d.students[0].gender='male';d.enrollments.push({id:'HIST526',studentId:'S1',yearId:'OLD526',classId:'OLD-CLASS526',status:'passed',active:false});return d;}
const correction526=d=>require(raw+'/release257-gender.js').correctStudent526(d,d.users[0],{studentId:'S1',gender:'female',classId:'GIRLS526',reason:'Synthetic correction of imported gender526'});
test('an existing wrong import has one audited atomic gender and enrollment correction with original history intact',()=>{
 const {ctx}=require('../Transport509/fixture.cjs'),B=require(raw+'/operation-batch305.js'),d=misclassified526(),before=structuredClone(d),audit=correction526(d),changes=D.diff(before,d),groups=B.batches(changes,d,2);
 assert.equal(d.students[0].id,'S1');assert.equal(d.students[0].gender,'female');assert.equal(d.enrollments[0].id,'E1');assert.equal(d.enrollments[0].classId,'GIRLS526');assert.equal(audit.before.student.gender,'male');assert.equal(audit.before.enrollment.classId,'C1');
 for(const key of ['grades','monthlyAssessments','invoices','financialVouchers','academicHistory','yearSnapshots'])assert.equal(D.equal(d[key],before[key]),true,key);assert.deepEqual(d.enrollments.at(-1),before.enrollments.at(-1));
 const business=groups.filter(g=>g.some(c=>c.ensureCollection!==true));assert.equal(business.length,1);assert(business[0].some(c=>c.path[0]==='enrollments'));assert(business[0].some(c=>c.after?.kind==='studentGender526'));
 assert.doesNotThrow(()=>ctx.SchoolNativeApi337.validate({before,after:d,actor:before.users[0],changes}));
 for(const corrupt of [x=>x.students[0].name='Forged name526',x=>x.enrollments.at(-1).classId='GIRLS526',x=>x.v12.operationLedger.at(-1).before.student.gender='female',x=>x.v12.operationLedger.at(-1).userId='FORGED526']){const forged=structuredClone(d);corrupt(forged);assert.throws(()=>ctx.SchoolNativeApi337.validate({before,after:forged,actor:before.users[0],changes:D.diff(before,forged)}));}
});
for(const mode of ['closed','wrong-grade','full','inactive','unauthorized','stale'])test('gender correction refuses '+mode+' before changing either record',()=>{
 const G=require(raw+'/release257-gender.js'),d=misclassified526(),input={studentId:'S1',gender:'female',classId:'GIRLS526',reason:'Synthetic refused correction526'};let actor=d.users[0];
 if(mode==='closed')d.settings.closedYearIds=[1];if(mode==='wrong-grade')d.classes.at(-1).gradeLevelId='LEVEL2';if(mode==='full'){d.classes.at(-1).capacity=1;d.enrollments[1].classId='GIRLS526';}if(mode==='inactive')d.students[0].active=false;if(mode==='unauthorized')actor={id:'TEACHER526',role:'teacher',active:true};if(mode==='stale')input.expectedUpdatedAt='OLD526';const before=structuredClone(d);assert.throws(()=>G.correctStudent526(d,actor,input));assert.deepEqual(d,before);
});

test('gender correction can choose a separately defined girls section of the same official grade',()=>{const d=misclassified526(),source=d.gradeLevels292.find(g=>String(g.id)===String(d.classes[0].gradeLevelId));d.gradeLevels292.push({...source,id:'GIRL-GRADE526'});d.classes.at(-1).gradeLevelId='GIRL-GRADE526';assert.doesNotThrow(()=>correction526(d));assert.equal(d.students[0].gender,'female');});
