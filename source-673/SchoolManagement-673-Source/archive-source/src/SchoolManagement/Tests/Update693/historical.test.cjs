const {fixture,options}=require('../Academic489/structure.test.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const {base,request,H}=require('../Regression452/HistoricalBackend/fixtures.cjs');
test('two branches use the same archived workbook, grade and sheet names for two terms',()=>{
 let d=base();
 for(const gender of ['boys','girls'])d.classes.push({id:gender,name:'الصف الرابع',gradeOrder:4,section:'أ',gender,branchId:'BR-'+gender,gradeLevelId:'GRADE4',yearId:'Y2026',active:true});
 d.v12.accounts=[{id:'A',level:5,active:true}];
 const invoices=structuredClone(d.invoices);
 for(const term of ['الفصل الأول','الفصل الثاني'])for(const gender of ['boys','girls']){
  const r=request(d,{names:['Synthetic '+gender+' Local Pupil'],commandId:'HIST452-BRANCH-'+gender+'-'+d.v12.operationLedger.length,term});
  r.sheets[0].templateClassId=gender;r.sheets[0].chartAccountId='A';
  d=H.prepare(d,d.users[0],r).after;
 }
 const classes=d.classes.filter(c=>c.historicalOnly);
 assert.equal(classes.length,2);
 assert.equal(d.historicalResultImports.length,4);
 for(const c of classes){
  assert.equal(c.chartAccountId693,'A');
  assert.equal(c.officialGradeCode489,'YE-G04');
  assert.equal(c.gradeLevelId,undefined);
  const pupil=d.students.find(s=>s.historicalClassId===c.id);
  assert.equal(pupil.branchId,c.branchId);
  assert.equal(d.enrollments.filter(e=>e.studentId===pupil.id&&e.classId===c.id).length,1);
  assert.equal(d.academicHistory.find(h=>h.studentId===pupil.id).result,'ناجح');
 }
 assert.deepEqual(d.invoices,invoices);
 const r=request(d);r.sheets[0].destinationClassId='C2026';
 assert.throws(()=>H.prepare(d,d.users[0],r),/السنة التاريخية/);
});
test('new year structure retains an archived section, official grade and its ledger link',()=>{
 const A=require('../../Resources/Raw/academic-structure292-core.js');
 const db=fixture('girls'),prior=db.years.find(y=>String(y.id)==='1');
 Object.assign(prior,{archived:true,historical:true,active:false});
 const source=db.classes.find(c=>c.id==='C1');
 Object.assign(source,{historicalOnly:true,active:false,archived:true,section:'ج',chartAccountId693:'A'});
 const saved=structuredClone(source),single={...options,minGrade:source.gradeOrder,maxGrade:source.gradeOrder};
 A.applyStructure489(db,db.users[0],single);
 const target=db.classes.find(c=>String(c.yearId)==='2'&&c.copiedFromClassId==='C1');
 assert.equal(target.section,'ج');assert.equal(target.chartAccountId693,'A');
 assert.equal(target.gender,'girls');assert.notEqual(target.gradeLevelId,source.gradeLevelId);
 assert.deepEqual(db.classes.find(c=>c.id==='C1'),saved);
 assert.equal(A.applyStructure489(db,db.users[0],single).addedClasses,0);
});
test('registration preview maps actual two-term history to promotion and retention and holds incomplete marks',async()=>{
 const {db:seed,up,stay}=require('../Update688/fixture.cjs').fixture();
 const {environment,selection}=require('../Academic489/promotion-fixture.cjs');
 const year=seed.years[0],old=seed.classes.find(c=>c.id==='C1');
 Object.assign(year,{name:'2024 / 2025',start:'2024-09-01',end:'2025-06-30',archived:true,historical:true,active:false,gradePolicy:{passMark:50}});
 Object.assign(old,{archived:true,historicalOnly:true,active:false});
 seed.settings.usagePolicy617='academic';seed.settings.academicYearId=2;
 seed.students=[];seed.enrollments=[];seed.grades=[];seed.academicHistory=[];seed.yearTransitions=[];
 let db=seed;
 for(let t=1;t<=2;t++){
  const r=request(db,{yearId:1,names:['Synthetic promotional pupil one','Synthetic retained pupil two','Synthetic incomplete pupil three'].slice(0,t===1?3:2),className:'التاسع الأساسي',term:t===1?'الفصل الأول':'الفصل الثاني',commandId:'HIST452-PROGRESS-'+t});
  r.sheets[0].destinationClassId=old.id;
  for(const g of r.sheets[0].students[1].grades)Object.assign(g,{assessment:5,final:5,total:10});
  db=H.prepare(db,db.users[0],r).after;
 }
 const ctx=environment(db);ctx.setTimeout=setTimeout;ctx.SchoolHistoricalResultsV72=require('../../Resources/Raw/historical-results-v72.js');
 const result=await ctx.SchoolYearRegistration292.previewPromotion489();
 const get=word=>result.items.find(x=>x.name.includes(word));
 assert.equal(get('promotional').targetId,up,JSON.stringify(get('promotional')));
 assert.equal(get('retained').targetId,stay,JSON.stringify(get('retained')));
 assert.equal(get('incomplete').status,'missingResult');
 assert.equal(db.enrollments.filter(e=>String(e.yearId)==='2').length,0);
 const selected={...selection(result),academicOnly674:true};
 const counts=[db.invoices.length,db.enrollments.length];
 const posted=await ctx.SchoolYearRegistration292.registerAll392(selected);
 assert.equal(posted.registered.length,2,JSON.stringify(posted));
 assert.deepEqual([db.invoices.length,db.enrollments.length],[counts[0],counts[1]+2]);
 const reopened=await ctx.SchoolYearRegistration292.previewPromotion489();
 assert.equal(reopened.items.filter(r=>r.status==='registered').length,2);
 await assert.rejects(ctx.SchoolYearRegistration292.registerAll392(selected));
 assert.equal(db.enrollments.length,counts[1]+2);
});
