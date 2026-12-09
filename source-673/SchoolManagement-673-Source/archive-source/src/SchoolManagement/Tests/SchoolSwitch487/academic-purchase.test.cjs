'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../../Resources/Raw/academic-structure292-core.js'),P=require('../../Resources/Raw/purchase-grade415-core.js');
function academic(){
 const d={settings:{academicYearId:1,schoolProfile:{educationGender:'mixed',educationLayout306:'classes'}},years:[{id:1,status:'active',active:true},{id:2,status:'future'}],classes:[
 {id:'SRC',name:'Source',yearId:1,gradeOrder:1,studyTypeId:'primary',gender:'boys',section:'A',nextClassId:'NEXT',active:true},
 {id:'NEXT',name:'Target boys',yearId:2,gradeOrder:2,studyTypeId:'primary',gender:'boys',section:'B',active:true},
 {id:'GIRLS',name:'Target girls',yearId:2,gradeOrder:2,studyTypeId:'primary',gender:'girls',section:'A',active:true}
 ],students:[],enrollments:[],gradeLevels292:[],v12:{}};
 A.init(d);return d;
}
test('an explicit next-class link cannot move a girl into a boys section',()=>{const d=academic(),before=JSON.stringify(d);assert.throws(()=>A.nextClass(d,'SRC',2,{gender:'female'}),/الربط|الشعبة|جنس/);assert.equal(JSON.stringify(d),before);});
test('valid explicit link keeps precedence over a same-section candidate',()=>{const d=academic();d.classes.push({...d.classes[1],id:'OTHER',section:'A'});assert.equal(A.nextClass(d,'SRC',2,{gender:'male'}).id,'NEXT');});
test('an explicit next-class link cannot bypass registration eligibility',()=>{const d=academic();assert.throws(()=>A.nextClass(d,'SRC',2,{gender:'male',eligibleClass:()=>false}),/التسجيل|الربط/);});
for(const [label,change] of [['grade',d=>d.classes[1].gradeOrder=4],['branch',d=>{d.classes[0].branchId='B1';d.classes[1].branchId='B2';}],['inactive',d=>d.classes[1].status='closed']])
 test('an explicit link cannot bypass '+label+' eligibility',()=>{const d=academic();change(d);assert.throws(()=>A.nextClass(d,'SRC',2,{gender:'male'}),/الربط|الشعبة/);});
test('explicit link cannot bypass a closed target year',()=>{const d=academic();d.years[1].status='closed';assert.throws(()=>A.nextClass(d,'SRC',2,{gender:'male'}),/مقفل|مغلق/);});
test('legacy callers still reject an explicit boys-to-girls link',()=>{const d=academic();d.classes[0].nextClassId='GIRLS';assert.throws(()=>A.nextClass(d,'SRC',2),/الربط|الشعبة|جنس/);});
test('a missing target year remains unresolved without altering history',()=>{const d=academic(),before=JSON.stringify(d);assert.equal(A.nextClass(d,'SRC',3,{gender:'male'}),null);assert.equal(JSON.stringify(d),before);});
function books(){
 const actor={id:'QA487',username:'admin',role:'admin',isFullAdmin:true,active:true};
 const d={settings:{academicYearId:1},years:[{id:1,active:true}],users:[actor],classes:[{id:'CB',name:'Boys',yearId:1,gradeOrder:1,order:1,gender:'boys',active:true},{id:'CG',name:'Girls',yearId:1,gradeOrder:1,order:1,gender:'girls',active:true}],subjects:[{id:'M',name:'Math',active:true}],schoolBooks:[{id:'B',name:'Book',classId:'CB',subjectId:'M',active:true,lastPurchasePrice:100}],classCurricula:[],students:[],enrollments:[],v12:{}};
 return{d,actor,options:{grade:'|1',sex:'all',quantityMode:'manual'}};
}
test('a grade catalog can be drafted before any student registration with blank editable quantities',()=>{const {d,actor,options}=books(),before=JSON.stringify(d),r=P.allLines(d,actor,options);assert.equal(r.lines.length,1);assert.equal(r.lines[0].bookId,'B');assert.equal(r.lines[0].quantity,'');assert.equal(r.manualQuantities,true);assert.equal(JSON.stringify(d),before);});
test('catalog includes both gender classes but never combines distinct stock IDs by name',()=>{const {d,actor,options}=books();d.schoolBooks.push({...d.schoolBooks[0],id:'BG',classId:'CG'});const r=P.allLines(d,actor,options);assert.deepEqual(r.lines.map(x=>x.bookId),['B','BG']);});
test('manual gender scope excludes an opposite-gender class catalog',()=>{const {d,actor,options}=books();d.schoolBooks.push({...d.schoolBooks[0],id:'BG',classId:'CG'});assert.deepEqual(P.allLines(d,actor,{...options,sex:'girls'}).lines.map(x=>x.bookId),['BG']);});
test('automatic quantities still refuse an empty student roster',()=>{const {d,actor,options}=books();assert.throws(()=>P.allLines(d,actor,{...options,quantityMode:'students'}),/طلاب/);});
test('manual catalog cannot include a historical class or inactive book',()=>{const {d,actor,options}=books();d.classes[1].yearId=0;d.classes[1].academicYearId=2;d.schoolBooks[0].active=false;d.schoolBooks.push({id:'OLD',classId:'CG',subjectId:'M',active:true});assert.throws(()=>P.allLines(d,actor,options),/كتب|منهج/);});
