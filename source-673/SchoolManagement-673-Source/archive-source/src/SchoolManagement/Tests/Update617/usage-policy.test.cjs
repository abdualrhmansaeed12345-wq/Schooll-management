'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),UI=require('../Sync445/year-creation-ui-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),R=require('../../Resources/Raw/online-registration-core.js'),Readiness=require('../../Resources/Raw/close-readiness268.js'),B=require('../../Resources/Raw/local-business-rules512.js');
const mode='financial-administrative',scope={yearId:1,from:'2026-09-01',to:'2027-08-31'};
function withoutGrades(d){d.grades=[];d.monthlyAssessments=[];d.v12.gradeSubmissions=[];return d;}
function wire(before,after){const changes=D.diff(before,after);return B.check({before,after:D.apply(before,changes),changes,actor:before.users[0],compactValidation350:true,operationId:'QA-USAGE617'});}
test('financial-administrative school skips only academic readiness and retains finance blocking rules',async()=>{
 const d=withoutGrades(Q.fixture());assert(Q.P.readiness(d,1).length>0);assert(Readiness.pending(d,scope).some(x=>x.academic));
 d.settings.usagePolicy617=mode;assert(!Readiness.pending(d,scope).some(x=>x.academic));assert(!(await Readiness.pendingAsync378(d,scope)).some(x=>x.academic));
 d.invoices.push({id:'DRAFT617',yearId:1,date:'2026-10-01',status:'draft'});assert.throws(()=>Readiness.assertReady(d,scope),/عمليات تشغيلية أو مالية معلقة/);
 d.settings.usagePolicy617='integrated';assert(Readiness.pending(d,scope).some(x=>x.academic));
});
test('financial annual close carries balances and does not invent grades or certificates',()=>{
 const d=withoutGrades(Q.fixture());d.settings.usagePolicy617=mode;
 const p=Q.preview(d);assert.equal(p.issues.length,0);assert.equal(p.financialAdministrative617,true);
 const original=structuredClone(d),result=Q.close(d);assert.equal(result.report.usagePolicy617,mode);assert.equal(result.report.academicResults533,undefined);
 assert.equal(d.grades.length,0);assert.equal(d.monthlyAssessments.length,0);assert.equal(result.opening.find(x=>x.partyType==='student'&&x.partyId==='S1').amount,600);
 assert.equal(result.opening.find(x=>x.partyType==='supplier'&&x.partyId==='SUP1').amount,5000);assert.equal(Q.C.closed(d,1),true);assert.equal(Q.C.linkedFinancialYear(d,d.years[0]).status,'closed');
 assert.equal(wire(original,d).ok,true);
});
test('actual wizard and shared server replay accept administrative promotion but not invented academic outcomes',async()=>{
 const seed=withoutGrades(Q.fixture({withTarget:false}));seed.settings.usagePolicy617=mode;
 const before=(await UI.prepare(seed)).after,after=(await UI.create(before,{transitionAction:'promote617',copyStructure449:true})).after;
 assert.equal(after.settings.academicYearId,2);assert(after.yearTransitions.every(t=>t.action==='promote617'&&t.toClassId==='C2'));assert.equal(after.grades.length,0);
 assert.equal(after.enrollments.filter(e=>String(e.yearId)==='2').length,0);assert.equal(wire(before,after).ok,true);
 assert.equal(R.registrationResult617(after,after.enrollments[0],2),'administrative-promote');
 const forged=structuredClone(after);forged.yearTransitions[0].toClassId='C1';assert.throws(()=>wire(before,forged));
 const strict=structuredClone(before);strict.settings.usagePolicy617='integrated';assert.throws(()=>wire(strict,after));
});
test('administrative registration requires recorded decision for family and does not return academic pass or fail',()=>{
 const d=withoutGrades(Q.fixture());d.settings.usagePolicy617=mode;const e=d.enrollments[0];assert.throws(()=>R.registrationResult617(d,e,2),/قرار انتقال/);
 assert.throws(()=>R.registrationResult617(d,e,2,{management:true}),/قرار انتقال/);
 d.yearTransitions=[{studentId:e.studentId,sourceYearId:e.yearId,targetYearId:2,fromClassId:e.classId,toClassId:'C2',action:'promote617'}];
 assert.equal(R.registrationResult617(d,e,2),'administrative-promote');d.yearTransitions[0].action='graduate617';assert.throws(()=>R.registrationResult617(d,e,2),/مراجعة الإدارة/);
});
test('financial year wizard can leave pupils pending without changing grades, enrollments or fees',async()=>{
 const seed=withoutGrades(Q.fixture({withTarget:false}));seed.settings.usagePolicy617=mode;
 const before=(await UI.prepare(seed)).after;
 const after=(await UI.create(before,{transitionAction:'pending688',copyStructure449:true})).after;
 assert.equal(after.settings.academicYearId,2);assert.ok(after.yearTransitions.length);
 assert.ok(after.yearTransitions.every(t=>t.action==='pending688'&&!t.toClassId));
 assert.equal(after.enrollments.filter(e=>String(e.yearId)==='2').length,0);
 assert.equal(after.invoices.length,before.invoices.length);assert.equal(wire(before,after).ok,true);
});
test('offline journal orders the actual year opening before subsequent paper decisions',async()=>{
 const seed=withoutGrades(Q.fixture({withTarget:false}));seed.settings.usagePolicy617=mode;
 const before=(await UI.prepare(seed)).after;
 const after=(await UI.create(before,{transitionAction:'pending688',copyStructure449:true})).after;
 const e=after.enrollments[0],classId=R.decisionOptions688(after,e,'stay')[0].id;
 after.yearTransitions.push(R.approvedDecision688(after,after.users[0],e,'stay',classId,new Date().toISOString()));
 const batches=require('../../Resources/Raw/operation-batch305.js').batches(D.diff(before,after),after);
 const opened=batches.findIndex(group=>group.some(c=>c.path[0]==='years'));
 const approved=batches.findIndex(group=>group.some(c=>String(c.path[1]?.id).startsWith('ADM688:')));
 assert.ok(opened>=0&&approved>opened);
});
