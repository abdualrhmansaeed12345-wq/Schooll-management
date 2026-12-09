'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/academic-structure292-core.js');
const Q=require('../Sync445/year-fixture.cjs');
function fixture(gender='mixed',layout='classes'){
 const d=Q.fixture();d.settings.schoolProfile={educationGender:gender,educationLayout306:layout};
 d.classes=d.classes.map(c=>({...c,gender:gender==='mixed'?'boys':gender,section:'أ',capacity:35}));
 if(gender==='mixed')d.classes.push({...structuredClone(d.classes[0]),id:'GIRLS1',gender:'girls',section:'أ',name:'Girls1'});
 d.staff=[{id:'T1',name:'Synthetic teacher',type:'teacher',active:true}];
 d.staffYears=[{id:'TY1',yearId:1,staffId:'T1',active:true}];
 d.classSubjects=[{id:'AS1',classId:'C1',subjectId:'SUB1',yearId:1,staffId:'T1',teacherId:'T1',weeklyPeriods:1,active:true}];
 A.init(d);return d;
}
const options={yearId:2,sourceYearId:1,branchId:'',minGrade:1,maxGrade:2,sections:'أ,ب',capacity:35,copySubjects:true,copyTeachers:true};
test('official grades use twelve stable codes and a single ordered successor',()=>{
 assert.equal(A.OFFICIAL_GRADES489.length,12);assert.equal(new Set(A.OFFICIAL_GRADES489.map(g=>g.code)).size,12);
 for(let i=0;i<11;i++)assert.equal(A.OFFICIAL_GRADES489[i].nextCode,A.OFFICIAL_GRADES489[i+1].code);
 assert.equal(A.OFFICIAL_GRADES489[11].nextCode,'');assert.equal(A.officialGrade489('YE-G11').name,'الثاني الثانوي');
});
for(const gender of ['boys','girls','mixed'])test('year preparation preserves the entire source year and is repeatable: '+gender,()=>{
 const d=fixture(gender),before=structuredClone(d),s=JSON.stringify(d),p=A.previewStructure489(d,d.users[0],options);
 assert.equal(JSON.stringify(d),s);assert.ok(p.addedClasses>=2);
 const r=A.applyStructure489(d,d.users[0],options),target=d.classes.filter(c=>String(c.yearId)==='2');
 assert.equal(target.length,r.addedClasses);assert.equal(new Set(target.map(c=>[c.gradeLevelId,c.gender,c.section].join('|'))).size,target.length);
 for(const k of ['classes','gradeLevels292','classSubjects'])assert.deepEqual(d[k].filter(r=>String(r.yearId||r.academicYearId)==='1'),before[k].filter(r=>String(r.yearId||r.academicYearId)==='1'));
 for(const k of ['students','enrollments','grades','invoices','bookPurchases'])assert.deepEqual(d[k],before[k]);
 const once=JSON.stringify(d);const again=A.applyStructure489(d,d.users[0],options);assert.equal(again.addedClasses,0);assert.equal(again.addedGrades,0);assert.equal(again.addedSubjects,0);assert.equal(JSON.stringify(d),once);
 assert.ok(target.every(c=>c.copiedFromClassId));assert.ok(d.gradeLevels292.filter(g=>String(g.yearId)==='2').every(g=>g.officialGradeCode489));
});
test('new mixed-school templates create each gender and section under one grade',()=>{
 const d=fixture(),r=A.applyStructure489(d,d.users[0],{...options,sourceYearId:'',minGrade:3,maxGrade:3});
 assert.equal(r.addedGrades,1);assert.equal(r.addedClasses,4);
 assert.deepEqual(new Set(d.classes.filter(c=>String(c.yearId)==='2').map(c=>c.gender)),new Set(['boys','girls']));
});
test('a closed target year rejects preparation before any mutation',()=>{const d=fixture();d.years[1].status='closed';const before=JSON.stringify(d);assert.throws(()=>A.applyStructure489(d,d.users[0],options),/مفتوحة|مقفلة/);assert.equal(JSON.stringify(d),before);});
test('unauthorized staff cannot prepare a year',()=>{const d=fixture(),before=JSON.stringify(d);assert.throws(()=>A.applyStructure489(d,{id:'X',role:'teacher',active:true},options),/صلاحية/);assert.equal(JSON.stringify(d),before);});
test('inconsistent official code cannot change a populated existing grade',()=>{const d=fixture(),g=d.gradeLevels292[0];assert.throws(()=>A.saveGrade(d,d.users[0],{...g,studyTypeId:'primary',officialGradeCode489:'YE-G02'}),/رمز الصف/);});
module.exports={fixture,options};
