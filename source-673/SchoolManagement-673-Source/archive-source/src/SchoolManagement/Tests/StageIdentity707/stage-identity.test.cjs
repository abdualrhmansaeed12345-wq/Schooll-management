'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {secondGrade}=require('../DecisionAudit704/fixture.cjs');
const history=require('../../Resources/Raw/academic-history292-core.js');
const registration=require('../../Resources/Raw/online-registration-core.js');
const sync=require('../Sync445/year-fixture.cjs');

for(const [from,to] of [[6,7],[9,10]])test('promotion across configured stage IDs '+from+' to '+to,()=>{
 const {db,up}=secondGrade(1);
 const stage=n=>n<=6?'primary':n<=9?'preparatory':'secondary';
 for(const cls of db.classes){
  const n=cls.gradeOrder===2?from:to, grade=db.gradeLevels292.find(g=>g.id===cls.gradeLevelId);
  Object.assign(cls,{order:n,gradeOrder:n,studyTypeId:stage(n)});
  Object.assign(grade,{order:n,gradeNumber:n,studyTypeId:stage(n)});
 }
 const target=db.classes.find(c=>c.id===up),enrollment=db.enrollments[0];
 db.classes.push({...target,id:'WRONG-BRANCH',branchId:'different'},{...target,id:'INACTIVE',active:false},{...target,id:'WRONG-YEAR',yearId:1,academicYearId:1});
 assert.deepEqual(registration.decisionOptions688(db,enrollment,'promote617').map(c=>c.id),[up]);
 for(const id of ['WRONG-BRANCH','INACTIVE','WRONG-YEAR']) assert.throws(()=>registration.approvedDecision688(db,db.users[0],enrollment,'promote617',id,new Date().toISOString()));
});

test('term, month and annual records use only the selected school identity',()=>{
 for(const id of ['A','B','empty']){
  const db=sync.fixture(),user=db.users[0],name=id==='empty'?'':'School-'+id;
  const logo=id==='empty'?'':'data:image/png;base64,'+Buffer.from('synthetic-logo-'+id).toString('base64');
  db.settings.schoolName=name;db.settings.schoolLogo=logo;db.settings.logo='';
  db.settings.printFooterText=id==='empty'?'':'Footer '+id;
  db.settings.schoolProfile=db.v12.schoolProfile={name,logo,country:'',printHeaderRight:id==='empty'?'':'Header '+id};
  const m=history.build(db,'S1',{user}),y=m.years.find(y=>String(y.id)==='1'),g=y.classes[0];
  for(const mode of ['monthly','term-final','year']){
   const html=history.documentHtml(db,m,{mode,yearKey:y.key,termKey:mode==='year'?'all':'term1',month:'2026-09',classKey:g.key,user});
   const images=[...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map(x=>x[1]);
   assert.deepEqual(images,logo?[logo]:[]);
   if(name)for(const label of [name,'Footer '+id,'Header '+id])assert.ok(html.includes(label));
   assert.ok(!html.includes('data:image/webp;base64,'));
  }
 }
});
