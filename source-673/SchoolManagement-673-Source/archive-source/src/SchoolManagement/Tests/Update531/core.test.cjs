'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const I=require('../../Resources/Raw/student-import-core.js'),Q=require('../Sync445/year-fixture.cjs'),F=require('../Transport509/fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),Batch=require('../../Resources/Raw/operation-batch305.js');
const classes=[
 {id:'B1',name:'الأول الابتدائي - بنين - أ',gradeOrder:1,gender:'boys',section:'أ'},
 {id:'G1',name:'الأول الابتدائي - بنات - أ',gradeOrder:1,gender:'girls',section:'أ'},
 {id:'G2',name:'الأول الابتدائي - بنات - ب',gradeOrder:1,gender:'girls',section:'ب'},
 {id:'G10',name:'الأول الثانوي - بنات - أ',gradeOrder:10,gender:'girls',section:'أ'},
 {id:'B12',name:'الثالث الثانوي - بنين - أ',gradeOrder:12,gender:'boys',section:'أ'},
];
for(const [name,row,context,expected] of [
 ['row full name',{className:classes[0].name},{},'B1'],
 ['Arabic girls sheet and section',{}, {sheetName:'الأول الابتدائي - بنات - ب'},'G2'],
 ['file gender with grade sheet',{}, {sheetName:'الأول الابتدائي - أ',fileName:'الطالبات.xlsx'},'G1'],
 ['explicit boys workbook filename',{}, {sheetName:'الأول الابتدائي',fileName:'الطلاب (2).xlsx'},'B1'],
 ['generic mixed workbook does not guess male',{}, {sheetName:'الأول الابتدائي',fileName:'بيانات الطلاب والطالبات.xlsx'},null],
 ['header gender and section',{}, {sheetName:'الأول الابتدائي',headerText:'كشف بنات الشعبة ب'},'G2'],
 ['row gender outranks generic file label',{gender:'female',section:'ب'}, {sheetName:'الأول الابتدائي',fileName:'الطلاب.xlsx'},'G2'],
 ['secondary is not primary',{}, {sheetName:'الأول الثانوي',fileName:'الطالبات.xlsx'},'G10'],
 ['Arabic Indic grade',{className:'الصف ١٢',gender:'male'}, {},'B12'],
 ['section ambiguity remains reviewable',{}, {sheetName:'الأول الابتدائي بنات'},null],
 ['gender ambiguity remains reviewable',{}, {sheetName:'الأول الابتدائي'},null],
 ['conflicting explicit class and gender',{className:classes[0].name,gender:'female'}, {},null],
 ['unrelated numeric school year is not a grade',{}, {sheetName:'طلاب 2026'},null],
])test('automatic import class: '+name,()=>assert.equal(I.resolveClass531(classes,row,context).classId,expected));
test('automatic matching sees only the current open year and permitted branch',()=>{
 const d=Q.fixture();d.settings.branchScoped=true;d.settings.activeBranchId='A';d.classes=[...classes.map(c=>({...c,yearId:1,branchId:'A'})),{...classes[0],id:'OTHER',yearId:2,branchId:'A'},{...classes[0],id:'BRANCH',yearId:1,branchId:'B'}];
 const scoped=I.classesForYear403(d,d.users[0]);assert(!scoped.some(c=>['OTHER','BRANCH'].includes(c.id)));assert.equal(I.resolveClass531(scoped,{}, {sheetName:classes[0].name}).classId,'B1');d.settings.closedYearIds=[1];assert.equal(I.classesForYear403(d,d.users[0]).length,0);
});
function replay(before,after){let cursor=structuredClone(before);for(const changes of Batch.batches(D.diff(before,after),after,1)){const next=D.apply(cursor,changes);F.ctx.SchoolNativeApi337.validate({before:cursor,after:next,changes,actor:cursor.users[0]});cursor=next;}return cursor;}
test('second route saves with the exact same shared local/server guard; third cannot mutate data',()=>{
 const b=F.fixture(),a=structuredClone(b),T=F.T;T.saveRoute(a,a.users[0],{code:'SECOND531',name:'Second route',busId:'B1',yearId:'Y1',capacity:20});assert.equal(T.vehicleRoutes531(a,'B1').length,2);assert.doesNotThrow(()=>replay(b,a));
 const snapshot=structuredClone(a);assert.throws(()=>T.saveRoute(a,a.users[0],{code:'THIRD531',name:'Third route',busId:'B1',yearId:'Y1',capacity:20}),/مسارين/);assert.equal(D.equal(a,snapshot),true);
});
test('tampered third route is rejected by server replay, even with a well-formed new route audit',()=>{
 const b=F.fixture(),T=F.T;T.saveRoute(b,b.users[0],{code:'SECOND531',name:'Second route',busId:'B1',yearId:'Y1',capacity:20});const a=structuredClone(b);
 T.saveRoute(a,a.users[0],{code:'FORGED531',name:'Forged third',busId:'B2',yearId:'Y1',capacity:20});const r=a.routes.at(-1);r.busId=r.vehicleId='B1';const audit=a.v12.operationLedger.at(-1);audit.after.busId=audit.after.vehicleId='B1';assert.throws(()=>replay(b,a),/مسارين|لا يطابق|المسار/);
});
test('a legacy third link is retained on ordinary edits and historical years do not fill current slots',()=>{
 const d=F.fixture(),T=F.T;d.routes.push({...d.routes[0],id:'LEGACY-A',code:'LA'},{...d.routes[0],id:'LEGACY-B',code:'LB'},{...d.routes[0],id:'OLD',code:'OLD',yearId:'Y0'});
 assert.equal(T.vehicleRoutes531(d,'B1').length,3);T.saveRoute(d,d.users[0],{...d.routes[0],name:'Corrected legacy name'});assert.equal(T.vehicleRoutes531(d,'B1').length,3);assert(d.routes.some(r=>r.id==='OLD'));
});
test('switching year cannot retroactively reject untouched legacy routes during another transport edit',()=>{
 const b=F.fixture();delete b.routes[0].yearId;b.routes.push({...b.routes[0],id:'UNTAGGED-A',code:'UA'},{...b.routes[0],id:'UNTAGGED-B',code:'UB'});const a=structuredClone(b);a.settings.academicYearId='Y2';a.years.push({...a.years[0],id:'Y2'});F.T.saveVehicle(a,a.users[0],{...a.buses[0],name:'Corrected bus name'});assert.doesNotThrow(()=>F.ctx.SchoolNativeTransport337.validate(b,a,b.users[0]));
});
test('curriculum screen persists all unconfigured classes once without pressing Save, preserving explicit empty curricula',()=>{
 const {parseHTML}=require(process.env.DOM531_MODULE||'linkedom'),{window}=parseHTML('<html><body><div id="root"></div></body></html>');const d=Q.fixture();d.classCurricula=[];d.settings.curriculumConfiguredScopes=['1|C2'];d.classes.push({...d.classes[0],id:'C3',name:'الثالث الابتدائي - بنين - أ',gradeOrder:3,yearId:1});
 const original=structuredClone(d),c=vm.createContext({window,document:window.document,console,Date,setTimeout:()=>0,clearTimeout(){},CSS:{escape:String}});let saves=0;
 Object.assign(window,{db:d,currentUser:d.users[0],setTimeout:()=>0,SchoolWorkspaceCore:require('../../Resources/Raw/workspace-core.js'),SchoolAcademicCore:F.ctx.SchoolAcademicCore,SchoolPortalCore:F.ctx.SchoolPortalCore,SchoolErpCore:F.ctx.SchoolErpCore,SchoolCurriculumBooksCore389:F.ctx.SchoolCurriculumBooksCore389,saveDb:()=>{saves++;return true;},setContent:(_title,html)=>window.document.getElementById('root').innerHTML=html,SchoolV1393Revision:{},SchoolPortal:{notify(){}}});
 const load=n=>vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/'+n+'.js'),'utf8'),c,{filename:n});load('academic');load('curriculum-books-auto');window.SchoolAcademic.show('classSubjectsV13107');
 assert.equal(saves,1);assert(d.classCurricula.some(r=>r.classId==='C1'));assert(d.classCurricula.some(r=>r.classId==='C3'));assert(!d.classCurricula.some(r=>r.classId==='C2'));assert.doesNotThrow(()=>replay(original,d));window.SchoolAcademic.show('classSubjectsV13107');assert.equal(saves,1);
});
