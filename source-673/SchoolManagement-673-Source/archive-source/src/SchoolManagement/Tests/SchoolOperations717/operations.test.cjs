'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),raw=name=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8');
const {scenario,photo,birth,parentId,Delta,Batch}=require('./fixtures.cjs');
const A=require('../../Resources/Raw/academic-core.js'),E=require('../../Resources/Raw/erp-core.js'),X=require('../../Resources/Raw/exam-grid-core.js'),Files=require('../../Resources/Raw/student-attachments292-core.js');
const Geo=require('../../Resources/Raw/geography534-core.js'),Catalog=require('../../Resources/Raw/geography-catalog534.js');
function host(db,actor,more={}){
 const document={readyState:'loading',getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:()=>{}};
 const w={db,currentUser:actor,document,crypto:webcrypto,atob,btoa,TextEncoder,TextDecoder,setTimeout:()=>0,setInterval:()=>0,clearTimeout(){},URL,console,localStorage:{getItem:()=>null},...more};
 w.self=w;w.window=w;return vm.createContext(w);
}
test('the shipped native worker can prepare both country catalogs without CommonJS or network',()=>{
 const source=fs.readFileSync(path.join(root,'MainPage.cs'),'utf8'),names=[...source.match(/string\[\] workerAssets = \{([^}]+)\}/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 const w=host({},{});for(const name of names)vm.runInContext(raw(name),w,{filename:name});
 for(const countryCode of ['YE','SA']){
  const {db,actor}=require('../Inventory495/harness.cjs').fixture();for(const k of Geo.TABLES)db[k]=[];
  const before=structuredClone(db),start=Catalog.countries.findIndex(x=>x.key.startsWith(countryCode));
  Geo.apply(db,actor,{id:'GEO534-test717-'+countryCode,at:new Date().toISOString(),action:'catalogStage',catalogId:Catalog.id,table:'countries',start,limit:1,countryCode});
  const groups=w.SchoolOperationBatch305.batches(Delta.diff(before,db),db);assert(groups.flat().some(c=>c.after?.kind==='geography534'));assert.equal(db.countries.length,1);
 }
});
test('country import stops on failed durable save and reuses the original stage on retry',async()=>{
 const {db,actor}=require('../Inventory495/harness.cjs').fixture();for(const k of Geo.TABLES)db[k]=[];
 let disk=false,accept=true,saves=0;const w=host(db,actor,{__schoolNativeHost:true,SchoolGeography534:Geo,SchoolGeographyCatalog534:Catalog,saveDb(){saves++;return accept;},SchoolOfflineData:{committed:async()=>disk}});
 vm.runInContext(raw('geography534.js'),w);
 assert.equal(await w.SchoolGeography534UI.importCatalog('YE'),false);assert.equal(saves,1);
 const first=db.v12.operationLedger.at(-1).id;accept=false;assert.equal(await w.SchoolGeography534UI.importCatalog('YE'),false);assert.equal(db.v12.operationLedger.at(-1).id,first);accept=true;disk=true;assert.equal(await w.SchoolGeography534UI.importCatalog('YE'),true);
 assert.equal(db.v12.operationLedger.filter(e=>e.id===first).length,1);assert.equal(db.directorates.length,335);
 const count=db.v12.operationLedger.length;await w.SchoolGeography534UI.importCatalog('YE');assert.equal(db.v12.operationLedger.length,count);
 await w.SchoolGeography534UI.importCatalog('SA');assert(db.countries.some(x=>x.code==='SA'));
});
test('generate all preserves published slot identities, manual placement and historical rows',()=>{
 const f=require('../Regression452/Timetable/fixtures.cjs'),d=f.database();d.timetable=[];
 const generated=A.generateAll(d);assert(generated.timetable.length>0);d.timetable=generated.timetable;d.timetable[0].published=true;d.timetable[0].publishedBy='ADM';
 d.timetable.push({...d.timetable[0],id:'historic',yearId:'old'});const next=A.generateAll(d).timetable;
 assert.deepEqual(next.slice().sort((a,b)=>a.id.localeCompare(b.id)),d.timetable.slice().sort((a,b)=>a.id.localeCompare(b.id)));assert.equal(new Set(next.map(x=>x.id)).size,next.length);
 const read=raw('erp-integration.js');assert.match(read,/classes=A\.classes\(D\(\),D\(\)\.settings\.academicYearId\)/);
});
test('seat generation reuses historical identifiers within the year and rejects collisions atomically',()=>{
 const {db,actor}=require('../Inventory495/harness.cjs').fixture();const student=db.students[0],classId=student.classId||db.classes[0].id,yearId=db.settings.academicYearId;
 db.examSeats=[{id:'legacy',yearId,exam:'نصف السنة',studentId:student.id,classId,number:'8'},{id:'archived',yearId:'old',exam:'نصف السنة',studentId:student.id,classId,number:'1'}];
 const args={classId,exam:'نصف السنة',start:1};const applied=E.seats(db,actor,args);assert(applied.some(r=>r.id==='legacy'));const same=JSON.stringify(db.examSeats);E.seats(db,actor,args);assert.equal(JSON.stringify(db.examSeats),same);
 db.examSeats.push({id:'other',yearId,exam:args.exam,studentId:'another',classId:'other',number:'1'});const before=JSON.stringify(db.examSeats);assert.throws(()=>E.seats(db,actor,args));assert.equal(JSON.stringify(db.examSeats),before);
});
test('a deleted canonical exam stays hidden even if the legacy copy is active, and disabled actors have no exam authority',()=>{
 const legacy={id:'e',yearId:'Y1',active:true},d={settings:{academicYearId:'Y1'},examSchedules:[legacy],v12:{examSchedules:[{...legacy,active:false,deletedAt:'today'}]}};
 assert.deepEqual(X.records(d),[]);assert.equal(X.can(d,{id:'x',isFullAdmin:true,role:'admin',disabled:true},'add'),false);
});
test('approval, account and student effects stay in the same sync packet',()=>{
 for(const field of ['attachments','phone']){const {db,changes}=scenario({field});const groups=Batch.batches(changes,db);assert.equal(groups.length,1);assert(groups[0].some(c=>c.path.at(-1)==='portalDocuments313'));assert(groups[0].some(c=>c.path.at(-1)==='status'));}
});
function familyHost(){
 const {db,actor,id,before}=scenario();let response,receipts=0;const docs=[photo,birth,parentId],w=host(db,actor,{
 SchoolStudentAttachments292:Files,SchoolPortalCore:require('../../Resources/Raw/portal-core.js'),
 SchoolWorkspaceCore:{admin:()=>true},SchoolPortal:{notify(){}},setContent(){},SchoolDataRequests:require('../../Resources/Raw/data-requests.js'),SchoolRequestDecision406:require('../../Resources/Raw/request-decision406-core.js'),SchoolOfflineData:{committed:async()=>{receipts++;return true;}},__schoolNativeHost:true,saveDb:()=>true,
 v1392SyncRequest:async(_action,{proofId})=>({ok:true,data:response||docs.find(d=>d.proofId===proofId)?.proofData})});
 vm.runInContext(raw('workflow.js'),w);vm.runInContext(raw('student-attachments292.js'),w);
 return {w,db,actor,id,before,receipts:()=>receipts,respond:x=>response=x};
}
test('approved photo, birth certificate and guardian ID become official, printable, reviewed and retry-safe',async()=>{
 const {w,db,actor,id,receipts}=familyHost();await w.SchoolStudentFiles.fileApprovedRequest(id);
 const rows=db.studentAttachments292.filter(x=>x.current!==false);assert.equal(rows.length,3);assert(rows.every(x=>x.status==='approved'));assert.equal(rows.find(x=>x.typeId==='guardianId').ownerId,'G717');
 assert.equal(Files.displayPhoto599(db,db.students[0],actor),photo.proofData);
 const n=receipts();assert(n>=5);await w.SchoolStudentFiles.fileApprovedRequest(id);assert.equal(receipts(),n);assert.equal(db.studentAttachments292.length,3);
});
test('tampered remote proof and switched accounts cannot file an attachment',async()=>{
 const {w,db,id,respond}=familyHost();respond(birth.proofData);await assert.rejects(w.SchoolStudentFiles.fileApprovedRequest(id),/بصمة/);assert.equal(db.studentAttachments292?.length||0,0);
 w.v1392SyncRequest=async()=>{w.currentUser={id:'different'};return {ok:true,data:photo.proofData};};
 await assert.rejects(w.SchoolStudentFiles.fileApprovedRequest(id),/تغير/);assert.equal(db.studentAttachments292?.length||0,0);
});

test('native business replay derives a legacy request-only approval and enforces the original relationship and year lock',()=>{
 const {fixture}=require('../Inventory495/harness.cjs'),api=fixture();
 for(const c of require('./fixtures.cjs').cases()){
  const {before,changes}=c.input,after=Delta.apply(before,changes),input={before,after,changes,actor:before.users[0],operationId:'OP-SYNTHETIC-717',compactValidation350:true,schoolAdmin452:true};
  if(!c.accepted){assert.throws(()=>api.validate(input),/مرتبط|مقفلة/);continue;}
  const result=api.validate(input),saved=Delta.apply(after,result.canonicalChanges350);
  const student=saved.students.find(s=>s.id===before.students[0].id);
  assert.equal(student.portalDocuments313.length,3);assert.equal(saved.v12.notifications.filter(n=>n.sourceId==='REQUEST717').length,1);
  assert.equal(saved.v12.dataChangeRequests[0].status,'معتمد');
  if(c.name.endsWith('phone'))assert.equal(student.phone,'777777779');
 }
});

test('the approval action files the photo and reviewable documents, and a refused local decision stays pending',async()=>{
 const {w,before,id,actor}=familyHost();w.db=before;
 w.saveDb=async()=>false;await assert.rejects(w.SchoolWorkflow.decide('data',id,true),/حفظ/);
 assert.equal(w.db.v12.dataChangeRequests[0].status,'pending');assert.equal(w.db.studentAttachments292?.length||0,0);
 w.saveDb=async()=>true;await w.SchoolWorkflow.decide('data',id,true);
 assert.equal(w.db.v12.dataChangeRequests[0].status,'معتمد');
 assert.equal(Files.displayPhoto599(w.db,w.db.students[0],actor),photo.proofData);assert.equal(w.db.studentAttachments292.length,3);
});
test('closed years reject timetable, exam and seat writes before changing the school',()=>{
 const {db,actor}=require('../Inventory495/harness.cjs').fixture();db.years.find(y=>y.id===db.settings.academicYearId).closed=true;
 const before=JSON.stringify(db);
 for(const change of [()=>A.generateAll(db),()=>A.saveLesson(db,{}),()=>X.save(db,actor,{}),()=>X.remove(db,actor,'old'),()=>E.seats(db,actor,{})])assert.throws(change,/مقفلة/);
 assert.equal(JSON.stringify(db),before);
});
test('legacy seat renumbering passes the actual server guard and a new noncanonical duplicate cannot pass',()=>{
 const h=require('../Inventory495/harness.cjs').fixture(),{db,actor}=h,student=db.students[0],classId=student.classId||db.classes[0].id,yearId=db.settings.academicYearId;
 db.examSeats=[{id:'LEGACY-7',yearId,exam:'اختبار',studentId:student.id,classId,number:'8',legacyNote:'مستورد'}];
 const before=structuredClone(db);E.seats(db,actor,{classId,exam:'اختبار',start:1});
 const changes=Delta.diff(before,db);const input={before,after:Delta.apply(before,changes),actor,changes,operationId:'OP-SEAT-LEGACY-717'};
 assert.doesNotThrow(()=>h.ctx.SchoolNativeExams538.validateSeats(input));
 const wrong=structuredClone(db);wrong.examSeats.push({...wrong.examSeats[0],id:'forged',number:'11'});
 assert.throws(()=>h.ctx.SchoolNativeExams538.validateSeats({before,after:wrong,actor,changes:Delta.diff(before,wrong)}),/جلوس|الهوية|رقم/);
});
test('disabled and time-blocked staff administrators cannot save or post attendance',()=>{
 const day=require('../../Resources/Raw/staff-day-actions.js');
 for(const role of ['admin','viceprincipal'])for(const flags of [{disabled:true},{blockedUntil:'2099-01-01'},{deletedAt:'2026-01-01'},{roleTemplateActive:false}]){
  const u={id:'disabled',role,...flags};assert.equal(day.canSave(u),false);assert.throws(()=>day.prepare({},u,'2026-12-04',[],'post',{}));
 }
});

test('editing or revoking the attendance template immediately controls staff actions and the visible roster',()=>{
 const day=require('../../Resources/Raw/staff-day-actions.js'),P=require('../../Resources/Raw/role-permissions292-core.js');
 const user={id:'V',username:'vice',role:'viceprincipal',active:true,branchId:'B1'},role={id:'viceprincipal',active:true,scope:{...P.legacyScope(),branchMode:'selected',branchIds:['B1']},permissions:{attendance:{view:true,edit:true,approve:false}}};
 const d={settings:{academicYearId:'Y1'},v12:{roleTemplates250:[role],branches250:[{id:'B1'},{id:'B2'}]},staff:[],years:[{id:'Y1'}]};
 assert(day.canSave(user,d));const allowed=day.staffScope(d,user);assert(allowed({id:'a',branchId:'B1'}));assert.equal(allowed({id:'b',branchId:'B2'}),false);
 assert.equal(day.canSave(user,d,'approve'),false);role.permissions.attendance.edit=false;assert.equal(day.canSave(user,d),false);
});

test('official student document writes and reviews replay through the attachment business guard with their original audits',async()=>{
 const {w,before,id,actor}=familyHost(),api=require('../Inventory495/harness.cjs').fixture();
 w.db=before;let authoritative=structuredClone(before),sequence=0;
 w.saveDb=()=>{
  const next=structuredClone(w.db),changes=Delta.diff(authoritative,next);
  for(const group of Batch.batches(changes,next)){
   const after=Delta.apply(authoritative,group),result=api.validate({before:authoritative,after,changes:group,actor,operationId:'OP-STUDENT-FILE717-'+(++sequence),compactValidation350:true,schoolAdmin452:true});
   authoritative=Delta.apply(after,result.canonicalChanges350||[]);
  }
  return true;
 };
 await w.SchoolWorkflow.decide('data',id,true);
 const approved=authoritative.studentAttachments292?.filter(a=>a.current&&a.status==='approved')||[];
 assert.equal(approved.length,3);assert.equal(Files.displayPhoto599(authoritative,authoritative.students[0],actor),photo.proofData);
});

test('a school photo at the largest permitted request size remains printable',()=>{
 const {db,actor}=scenario(),pupil=db.students[0],bytes=Buffer.alloc(1500000);Buffer.from(photo.proofData.split(',')[1],'base64').copy(bytes);
 const data='data:image/png;base64,'+bytes.toString('base64');
 db.studentAttachments292=[{id:'max-photo',studentId:pupil.id,typeId:'studentPhoto',ownerId:pupil.id,ownerType:'student',current:true,status:'approved',mime:'image/png',data}];
 assert.equal(Files.displayPhoto599(db,pupil,actor),data);
});

test('a student address with a submitted document keeps new geography and the approval together',()=>{
 const {db,changes}=scenario({field:'fullAddress'}),groups=Batch.batches(changes,db);
 const decision=groups.find(batch=>batch.some(c=>c.path.at(-1)==='portalDocuments313'));
 for(const change of changes.filter(c=>c.ensureCollection!==true))assert(decision.includes(change),JSON.stringify(change.path));
});

test('the all-stages display keeps distinct sections with the same label and suppresses repeated and historical class IDs',()=>{
 const d={settings:{academicYearId:'y'},years:[{id:'y'}],classes:[{id:'a',yearId:'y',name:'أولى'},{id:'a',yearId:'y',name:'أولى'},{id:'b',yearId:'y',name:'أولى',branchId:'second'},{id:'old',yearId:'old',name:'أولى'}]};
 assert.deepEqual(A.classes(d).map(c=>c.id),['a','b']);assert.match(raw('erp-integration.js'),/group==='all'\|\|A\.stage\(c\)===group/);
});
