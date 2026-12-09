'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host}=require('../LazyRecords725/records-host.cjs');const F=require('../StaffSync509/fixture.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=n=>fs.readFileSync(path.join(raw,n),'utf8');
test('bounded native cache prevents repeated reads of small audit pages during full validation',t=>{
 const h=host(16385),w=h.root,L=w.SchoolLazyMedia723;h.load('local-business-rules512.js');
 const before=F.fixture(),after=structuredClone(before);after.staff[0].jobTitle='Updated synthetic job';
 // Retain a legitimate, unchanged historical collection, projected through the actual native page reader.
 before.v12.operationLedger=L.cloneJson(h.database.monthlyAssessments);after.v12.operationLedger=L.cloneJson(h.database.monthlyAssessments);
 const changes=w.SchoolDelta250.diff(before,after),start=h.counts.pages;const result=w.SchoolLocalBusinessRules512.check({before,after,actor:before.users[0],changes,compactValidation350:true});
 t.diagnostic('Native page reads: '+(h.counts.pages-start));assert.equal(result.ok,true);const cache=w.SchoolLazyRecords725.metrics();assert.ok(cache.cachedBytes<=8*1024*1024);assert.ok(cache.cachedPages<=256);assert.ok(h.counts.pages-start<=2*Math.ceil(16385/128),'Unexpected repeated reading of historical records: '+(h.counts.pages-start));
});
test('legacy guardian links are displayed and searchable without modifying records or initiating a save',()=>{
 const C=require('../../Resources/Raw/student-management292-core.js'),db={settings:{academicYearId:'Y'},students:[{id:'S',name:'Student',guardianId:'G'}],guardians:[{id:'G',name:'Guardian',phone:'12345'}],studentGuardians292:[],enrollments:[],classes:[],years:[],v12:{}};
 const prior=JSON.stringify(db);assert.equal(C.guardianLinks(db,'S').length,0);assert.equal(C.displayGuardianLinks730(db,db.students[0])[0].guardian.id,'G');assert.equal(C.createSearchIndex(db,db.students,'Y').find('Guardian',{},10)[0].student.id,'S');assert.equal(JSON.stringify(db),prior);
});
test('opening student directory does not migrate or save even when students require legacy identity setup',()=>{
 const db={settings:{academicYearId:'Y',studentCenter292:{columns:['name']}},students:[{id:'S',name:'طالب',guardianId:'G'}],guardians:[{id:'G',name:'Guardian'}],studentGuardians292:[],enrollments:[],classes:[],years:[{id:'Y'}],v12:{}};
 let html='',writes=0,errors=[];const w={db,currentUser:{id:'A',role:'admin'},SchoolWorkspaceCore:{admin:()=>true},setContent:(_,s)=>html=s,matchMedia:()=>({matches:false}),saveDb(){writes++;throw Error('unexpected write')},toast:e=>errors.push(e)};
 const d={addEventListener(){},getElementById(){return null},querySelector(){return null},querySelectorAll(){return []}};w.window=w;const ctx=vm.createContext({window:w,document:d,globalThis:w,setTimeout,clearTimeout});vm.runInContext(read('student-management292-core.js'),ctx);vm.runInContext(read('student-management292.js'),ctx);const prior=JSON.stringify(db);w.SchoolStudentManagement292.show();assert.match(html,/sm292Results/);assert.equal(writes,0);assert.equal(JSON.stringify(db),prior);assert.deepEqual(errors,[]);
});
