'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=process.env.SCHOOL520_SOURCE||path.resolve(__dirname,'../..'),raw=path.join(S,'Resources/Raw');
const F=require(path.join(S,'Tests/Transport509/fixture.cjs')),D=require(path.join(raw,'operation-delta250.js')),A=require(path.join(raw,'academic-structure292-core.js')),G=require(path.join(raw,'release257-gender.js')),B=require(path.join(raw,'operation-batch305.js')),bundle=require(path.join(raw,'local-business-rules512.js')),core=require(path.join(raw,'local-validation512-core.js')).create({delta:D,rules:bundle});
const clone=x=>JSON.parse(JSON.stringify(x));
function base(){return{settings:{schoolCode:'SCH-GENDER520',academicYearId:'Y520',classCapacity:40},users:[{id:'ADMIN',username:'admin',name:'Synthetic manager',role:'admin',isFullAdmin:true,active:true}],years:[{id:'Y520',name:'2026-2027',start:'2026-08-01',end:'2027-07-31',active:true,status:'active'}],v12:{}};}
function configure(d){const p=G.validateProfile(d,{educationGender:'mixed',educationLayout306:'classes',genderPolicy404:{version:1,autoCreateSections:true,rules:[]}});d.settings.schoolProfile=clone(p);d.v12.schoolProfile=clone(p);}
function verify(before,after){const changes=D.diff(before,after),wire=D.apply(before,changes);assert.equal(core.assertTransition(before,after,before.users[0]).ok,true);F.ctx.SchoolNativeApi337.validate({before,after:wire,actor:before.users[0],changes});return changes;}
test('gender520 first setup creates twelve official grades and twenty-four real gender sections',()=>{
 const before=base(),after=clone(before);configure(after);const result=A.prepareGenderSections520(after,after.users[0]);
 assert.equal(result.addedGrades,12);assert.equal(result.addedClasses,24);assert.equal(after.gradeLevels292.length,12);assert.equal(after.classes.filter(c=>c.gender==='boys').length,12);assert.equal(after.classes.filter(c=>c.gender==='girls').length,12);
 for(const c of after.classes){assert(c.name.includes(c.gender==='boys'?'بنين':'بنات'));assert.equal(c.yearId,'Y520');assert.equal(c.capacity,40);assert.equal(c.section,'أ');assert(after.gradeLevels292.some(g=>g.id===c.gradeLevelId));}
 assert.equal(new Set(after.classes.map(c=>c.id)).size,24);verify(before,after);
});
test('gender520 repeated preparation creates no duplicate section or audit',()=>{const d=base();configure(d);A.prepareGenderSections520(d,d.users[0]);const before=clone(d),result=A.prepareGenderSections520(d,d.users[0]);assert.equal(result.addedClasses,0);assert.equal(result.addedGrades,0);assert.deepEqual(d,before);});
test('gender520 existing official range and section names are retained without forcing unrelated grades',()=>{
 const d=base();A.init(d);A.applyStructure489(d,d.users[0],{yearId:'Y520',minGrade:1,maxGrade:2,sections:'أ،ب',capacity:40});const before=clone(d),old=clone(d.classes);configure(d);const result=A.prepareGenderSections520(d,d.users[0]);assert.equal(result.addedClasses,8);assert.equal(d.gradeLevels292.length,2);
 for(const row of old)assert.deepEqual(d.classes.find(c=>c.id===row.id),row);for(const section of ['أ','ب'])for(const gender of ['boys','girls'])assert.equal(d.classes.filter(c=>c.section===section&&c.gender===gender).length,2);verify(before,d);
});
test('gender520 existing pupil enrollment historical grades and finance are never moved by preparing sections',()=>{
 const d=base();A.init(d);A.applyStructure489(d,d.users[0],{yearId:'Y520',minGrade:1,maxGrade:1,sections:'أ',capacity:40});
 d.students=[{id:'OLD520',name:'Synthetic pupil',gender:'boys',classId:d.classes[0].id,active:true}];d.enrollments=[{id:'ENR520',studentId:'OLD520',classId:d.classes[0].id,yearId:'Y520',active:true}];d.grades=[{id:'GR520',studentId:'OLD520',yearId:'Y-OLD',total:65}];d.invoices=[{id:'INV520',studentId:'OLD520',total:900,yearId:'Y-OLD'}];
 const protectedData=clone({students:d.students,enrollments:d.enrollments,grades:d.grades,invoices:d.invoices}),old=clone(d.classes[0]);configure(d);A.prepareGenderSections520(d,d.users[0]);assert.deepEqual({students:d.students,enrollments:d.enrollments,grades:d.grades,invoices:d.invoices},protectedData);assert.deepEqual(d.classes.find(c=>c.id===old.id),old);
});
test('gender520 invalid later grade cannot leave earlier additions in the live school',()=>{
 const d=base();A.init(d);A.applyStructure489(d,d.users[0],{yearId:'Y520',minGrade:1,maxGrade:2,sections:'أ',capacity:40});configure(d);const second=d.gradeLevels292.find(g=>Number(g.order)===2);d.gradeLevels292.push({...second,id:'AMBIGUOUS520'});const before=clone(d);assert.throws(()=>A.prepareGenderSections520(d,d.users[0]));assert.deepEqual(d,before);
});
for(const kind of ['closed-year','unauthorized'])test('gender520 rejects '+kind+' without mutation',()=>{
 const d=base();configure(d);if(kind==='closed-year')d.settings.closedYearIds=['Y520'];const actor=kind==='unauthorized'?{id:'DRIVER520',username:'driver',role:'driver',active:true}:d.users[0];const before=clone(d);assert.throws(()=>A.prepareGenderSections520(d,actor));assert.deepEqual(d,before);
});
test('gender520 policy and generated academic definitions share one guarded transaction',()=>{
 const before=base(),after=clone(before);configure(after);A.prepareGenderSections520(after,after.users[0]);const changes=verify(before,after),wire=JSON.stringify(changes),groups=B.batches(changes,after,20),business=groups.filter(g=>g.some(c=>c.ensureCollection!==true));
 const configured=business.find(g=>g.some(c=>['settings','v12'].includes(c.path[0])&&c.path[1]==='schoolProfile'));assert(configured);assert(configured.some(c=>c.path[0]==='classes'&&c.after?.gender==='boys'));assert(configured.some(c=>c.path[0]==='classes'&&c.after?.gender==='girls'));assert(configured.some(c=>c.path[0]==='gradeLevels292'));assert(configured.some(c=>c.path[0]==='v12'&&c.path[1]==='academicStructureAudit292'&&c.path.length===3));assert.equal(JSON.stringify(changes),wire);
});
test('gender520 shared classes or explicit preparation opt-out never generate extra sections',()=>{
 for(const mode of ['shared','optout']){const d=base();configure(d);for(const p of [d.settings.schoolProfile,d.v12.schoolProfile]){if(mode==='shared')p.educationLayout306='shared';else p.genderPolicy404.autoCreateSections=false;}const before=clone(d);assert.equal(A.prepareGenderSections520(d,d.users[0]).addedClasses,0);assert.deepEqual(d,before);}
});
module.exports={base,configure};
