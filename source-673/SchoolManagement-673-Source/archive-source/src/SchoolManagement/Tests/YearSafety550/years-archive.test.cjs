'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),Q=require('../Sync445/year-fixture.cjs'),B=require('../../Resources/Raw/local-business-rules512.js'),Delta=require('../../Resources/Raw/operation-delta250.js'),copy=structuredClone;
const verify=(before,after,tag)=>assert.equal(B.check({before,after,actor:before.users[0],changes:Delta.diff(before,after),operationId:tag}).ok,true);
test('switching forward and back before closing preserves grades, schedules, payments and audit',()=>{
 const d=Q.fixture(),u=d.users[0];
 d.staff.push({id:'STAFF550',name:'Synthetic teacher',active:true,type:'معلم'});
 d.staffYears=[{id:'ROSTER550',yearId:1,staffId:'STAFF550',active:true}];
 d.classSubjects.push({id:'ASSIGN550',yearId:1,classId:'C1',subjectId:'SUB1',staffId:'STAFF550',teacherId:'STAFF550',weeklyPeriods:1,active:true});
 d.timetable=[{id:'LESSON550',yearId:1,classId:'C1',subjectId:'SUB1',staffId:'STAFF550',day:'الأحد',period:1,start:'07:30',end:'08:10',active:true}];
 const immutable={timetable:copy(d.timetable),grades:copy(d.grades),gradeLevels292:copy(d.gradeLevels292),enrollments:copy(d.enrollments),financialVouchers:copy(d.financialVouchers),audit:copy(d.v12.operationLedger)};
 let before=copy(d);Q.C.activateYear(d,u,2);verify(before,d,'QA550-FORWARD');
 before=copy(d);Q.C.activateYear(d,u,1);verify(before,d,'QA550-BACK');
 assert.equal(String(d.settings.academicYearId),'1');
 for(const [key,value] of Object.entries(immutable))assert.deepEqual(key==='audit'?d.v12.operationLedger.slice(0,value.length):d[key],value,'preserve '+key);
});
test('closing prevents reactivation and leaves original posted history untouched',()=>{
 const d=Q.fixture(),u=d.users[0];Q.close(d);const before=copy(d);
 assert.equal(Q.C.closed(d,1),true);assert.throws(()=>Q.C.activateYear(d,u,1),/مقفلة|القراءة فقط/);
 assert.deepEqual(d,before);
});
function academicHarness({closed=true}={}){
 const src=fs.readFileSync(path.join(root,'Resources/Raw/academic.js'),'utf8'),events={};let activations=0,archiveViews=0;
 const db={settings:{academicYearId:2,schoolCode:'SCH-TEST550'},years:[{id:1,name:'Old year',status:'closed',archived:true},{id:2,name:'New year',status:'active',active:true}],classes:[],enrollments:[],classCurricula:[],classSubjects:[],timetable:[],grades:[],certificates:[],students:[],subjects:[],staff:[],v12:{gradeSubmissions:[]}};
 const w={db,currentUser:{id:'U',role:'admin'},SchoolAcademicCore:{rows:(d,k)=>d[k]||[],same:(a,b)=>String(a)===String(b),year:d=>d.years.find(y=>String(y.id)===String(d.settings.academicYearId)),classes:()=>[],stage:()=>'',missingAssignments:()=>[]},SchoolWorkspaceCore:{admin:()=>true},SchoolYearClosing292Core:{closed:(d,id)=>closed&&String(id)==='1'},SchoolYearClosing292:{archive392:id=>{archiveViews++;return id;}},SchoolV1393Revision:{activateYear:async id=>{activations++;db.settings.academicYearId=id;return true;}},localStorage:{getItem:()=>null,setItem(){}},setContent(){},closeDrawer(){},toast(){},SchoolPortalCore:{today:()=>''},SchoolPortal:{notify(){}}};
 const d={addEventListener:(k,cb)=>(events[k]??=[]).push(cb),getElementById:()=>null};
 vm.runInContext(src,vm.createContext({window:w,document:d}),{filename:'academic.js'});
 w.SchoolAcademic.centerState().yearId=1;
 function clickActivate(){const e={preventDefault(){},target:{closest:query=>query==='[data-ah-activate-year]'?{dataset:{}}:null}};for(const h of events.click||[])h(e);}
 return {db,clickActivate,counts:()=>({activations,archiveViews})};
}
test('academic center displays closed historical year without any live database mutation',async()=>{
 const h=academicHarness(),original=copy(h.db);h.clickActivate();await Promise.resolve();
 assert.equal(h.counts().archiveViews,1);assert.equal(h.counts().activations,0);assert.deepEqual(h.db,original);
});
test('open prior year activates via the existing guarded workflow',async()=>{
 const h=academicHarness({closed:false});h.db.years[0].archived=false;h.db.years[0].status='open';
 h.clickActivate();await Promise.resolve();await Promise.resolve();
 assert.equal(h.counts().activations,1);assert.equal(h.counts().archiveViews,0);assert.equal(String(h.db.settings.academicYearId),'1');
});
