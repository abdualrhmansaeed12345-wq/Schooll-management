'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),X=require('./fixture.cjs'),P=require('./promotion-fixture.cjs'),{native}=require('../Regression451/notification-fixtures451.cjs');
test('a future-year preview needs neither activation nor fees and does not modify history',async()=>{
 const d=X.Q.fixture();for(const c of d.classes){c.gender='boys';c.section='أ';}for(const s of d.students)s.gender='boys';X.A.init(d);X.A.applyStructure489(d,d.users[0],X.options);
 const c=P.environment(d),before=JSON.stringify(d),view=await c.SchoolYearRegistration292.previewPromotion489(2);
 assert.equal(view.counts.passed,2);assert.equal(view.counts.ready,2);assert.equal(d.settings.academicYearId,1);assert.equal(JSON.stringify(d),before);
});
for(const gender of ['boys','girls'])test('pass and repeat targets follow the official grade and school gender: '+gender,async()=>{
 const d=P.database({failed:true,gender}),c=P.environment(d),view=await c.SchoolYearRegistration292.previewPromotion489(2);
 assert.equal(view.counts.passed,1);assert.equal(view.counts.failed,1);assert.equal(view.items.find(r=>r.studentId==='S1').officialGradeCode489,'YE-G02');assert.equal(view.items.find(r=>r.studentId==='S2').officialGradeCode489,'YE-G01');
 assert.ok(view.items.every(r=>r.choices.every(choice=>choice.gender===gender)));
});
test('missing next-year classes stay visible for correction and do not graduate pupils prematurely',async()=>{
 const d=P.database();d.classes=d.classes.filter(c=>!(String(c.yearId)==='2'&&c.gradeOrder===2));const c=P.environment(d),before=JSON.stringify(d),view=await c.SchoolYearRegistration292.previewPromotion489(2);
 assert.equal(view.counts.missingClass,2);assert.equal(view.counts.graduated,0);assert.equal(JSON.stringify(d),before);
});
test('manager can resolve ambiguous sections through the guarded explicit target',async()=>{
 const d=P.database(),target=d.classes.find(c=>String(c.yearId)==='2'&&c.gradeOrder===2);target.section='ب';const second={...X.clone(target),id:'SECTION489-C',section:'ج',name:'Synthetic second section'};delete second.copiedFromClassId;d.classes.push(second);
 d.feePlans.push({...X.clone(d.feePlans.find(f=>String(f.classId)===String(target.id)&&String(f.yearId)==='2')),id:'FEE-SECTION489-C',classId:second.id});
 const c=P.environment(d),view=await c.SchoolYearRegistration292.previewPromotion489(2);assert.equal(view.counts.chooseClass,2);assert.ok(view.items.every(r=>!r.targetId&&r.choices.length===2));
 assert.throws(()=>c.SchoolYearRegistration292.targetInfo(d,d.students[0]),/أكثر من شعبة/);
 const resolved=c.SchoolYearRegistration292.targetInfo(d,d.students[0],second.id);assert.equal(resolved.target.id,second.id);assert.equal(resolved.manualTarget489,true);
 const input={studentIds:['S1'],registrationDate:'2027-10-01',promotionChoices489:{S1:second.id},promotionReview489:{S1:{result:'passed',officialGradeCode489:'YE-G02'}}},out=await c.SchoolYearRegistration292.registerAll392(input);assert.equal(out.registered.length,1,JSON.stringify(out));
});
test('closed-year history stays identical after promotion and the actual native guards accept it',async()=>{
 const x=await P.promotion({failed:true});assert.equal(x.result.registered.length,2);
 for(const key of ['grades','monthlyAssessments','bookPurchases','financialVouchers'])assert.deepEqual(x.after[key],x.before[key]);
 assert.deepEqual(x.after.enrollments.filter(e=>String(e.yearId)==='1'),x.before.enrollments.filter(e=>String(e.yearId)==='1'));
 assert.deepEqual(x.after.invoices.filter(e=>String(e.yearId)==='1'),x.before.invoices.filter(e=>String(e.yearId)==='1'));
 assert.equal(x.after.enrollments.filter(e=>String(e.yearId)==='2').length,2);assert.equal(x.after.invoices.filter(e=>String(e.yearId)==='2').length,2);
 assert.doesNotThrow(()=>native().SchoolNativeApi337.validate(x));
});
test('a false local acknowledgement reports uncertainty and resuming cannot duplicate admissions',async()=>{
 const d=P.database(),c=P.environment(d,{commit:false}),view=await c.SchoolYearRegistration292.previewPromotion489(2),selection=P.selection(view),out=await c.SchoolYearRegistration292.registerAll392(selection);
 assert.equal(out.registered.length,0);assert.equal(out.unconfirmed.length,2);assert.equal(out.stopped,true);const once=JSON.stringify(d.invoices);
 c.SchoolOfflineData.committed=async()=>true;const remaining=await c.SchoolYearRegistration292.previewPromotion489(2);assert.equal(remaining.counts.registered,2);assert.equal(remaining.counts.ready,0);
 await assert.rejects(c.SchoolYearRegistration292.registerAll392(selection),/تغيرت أهلية/);assert.equal(JSON.stringify(d.invoices),once);
});
test('changed academic review cannot move a failing pupil to the next grade',async()=>{
 const d=P.database({failed:true}),c=P.environment(d),view=await c.SchoolYearRegistration292.previewPromotion489(2),input=P.selection(view);input.promotionReview489.S2={result:'passed',officialGradeCode489:'YE-G02'};
 const out=await c.SchoolYearRegistration292.registerAll392(input);assert.equal(out.registered.length,1);assert.equal(out.skipped.length,1);assert.ok(!d.enrollments.some(e=>e.studentId==='S2'&&String(e.yearId)==='2'));
});

test('a persisted promotion map cannot bypass the official next-grade guard',()=>{
 const d=P.database(),c=P.environment(d),wrong=d.classes.find(r=>String(r.yearId)==='2'&&r.gradeOrder===1),period=c.SchoolOnlineRegistration.period(d,2);
 if(period)period.promotionClassMap={C1:wrong.id};else d.settings.promotionClassMap={C1:wrong.id};
 const before=JSON.stringify(d);assert.throws(()=>c.SchoolYearRegistration292.targetInfo(d,d.students[0]),/الربط/);assert.equal(JSON.stringify(d),before);
});
test('a false flushLocal acknowledgement also leaves admissions unconfirmed',async()=>{
 const d=P.database(),c=P.environment(d);c.SchoolAutoSync={flushLocal400:async()=>false};
 const view=await c.SchoolYearRegistration292.previewPromotion489(2),result=await c.SchoolYearRegistration292.registerAll392(P.selection(view));assert.equal(result.registered.length,0);assert.equal(result.unconfirmed.length,2);assert.equal(result.stopped,true);
});
