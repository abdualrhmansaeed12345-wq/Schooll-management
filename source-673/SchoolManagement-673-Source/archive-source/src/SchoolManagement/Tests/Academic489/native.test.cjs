'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),X=require('./fixture.cjs');
const {native}=require('../Regression451/notification-fixtures451.cjs');
const ctx=native();
for(const name of ['structure','share','invoiceBoys','invoiceGirls'])test('actual native server guards accept '+name,()=>{const input=X[name]();assert.ok(input.changes.length);assert.doesNotThrow(()=>ctx.SchoolNativeApi337.validate(input));});
test('shared stock stays under one book ID for both genders',()=>{
 const before=X.fixture(),d=X.invoiceGirls().after;
 assert.equal(X.Q.E.stock(d,'B1','W1'),18);assert.deepEqual(d.bookPurchases,before.bookPurchases);
 const invoices=d.invoices.filter(i=>i.id.startsWith('BOOK-'));assert.equal(invoices.length,2);assert.ok(invoices.every(i=>i.items[0].bookId==='B1'));
 assert.equal(X.Q.E.curriculumBooks(d,'GIRLS1')[0].id,'B1');
});
test('shared stock refuses an extra reservation even when legacy backorders are allowed',()=>{
 const d=X.share().after;d.settings.offlineSalesBackorder=true;X.addBookInvoice(d,'boys',20,'BOOK-ALL');
 const snapshot=JSON.stringify(d);assert.throws(()=>X.addBookInvoice(d,'girls',1,'BOOK-EXCESS'),/رصيد الكتاب المشترك/);assert.equal(JSON.stringify(d),snapshot);
});
test('mapping a book to a different official grade is rejected without stock movement',()=>{
 const d=X.fixture(),before=JSON.stringify(d);assert.throws(()=>X.Q.E.linkSharedBook489(d,d.users[0],{bookId:'B1',yearId:1,classIds:['C2']}),/الصف والسنة/);assert.equal(JSON.stringify(d),before);
});
test('server rejects a forged cross-grade shared catalog',()=>{
 const input=X.share();input.after.schoolBooks[0].sharedClassIds489.push('C2');input.changes=X.D.diff(input.before,input.after);
 assert.throws(()=>ctx.SchoolNativeApi337.validate(input),/صف رسمي مختلف|متاح/);
});
test('explicit shared link repeats without changing IDs or timestamps',()=>{
 const d=X.share().after,s=JSON.stringify(d);const result=X.Q.E.linkSharedBook489(d,d.users[0],{bookId:'B1',yearId:1,classIds:['C1','GIRLS1']});assert.equal(result.changed,false);assert.equal(JSON.stringify(d),s);
});
test('prepared target is reused when the year closing clones structure',()=>{
 const d=X.fixture('boys');X.A.applyStructure489(d,d.users[0],X.options);const ids=d.classes.filter(c=>String(c.yearId)==='2').map(c=>c.id),grades=d.gradeLevels292.filter(c=>String(c.yearId)==='2').map(c=>c.id);
 X.Q.C.cloneYearStructure(d,d.years[0],d.years[1],d.users[0]);assert.deepEqual(d.classes.filter(c=>String(c.yearId)==='2').map(c=>c.id),ids);assert.deepEqual(d.gradeLevels292.filter(c=>String(c.yearId)==='2').map(c=>c.id),grades);
});
test('registration-map target goes through the same grade and gender guards',()=>{
 const d=X.fixture();X.A.applyStructure489(d,d.users[0],X.options);const valid=d.classes.find(c=>String(c.yearId)==='2'&&c.gradeOrder===2&&c.gender==='boys'),wrong=d.classes.find(c=>String(c.yearId)==='2'&&c.gradeOrder===1&&c.gender==='girls');
 assert.equal(X.A.nextClass(d,'C1',2,{studentGender:'boys',explicitClassId489:valid.id}).id,valid.id);
 assert.throws(()=>X.A.nextClass(d,'C1',2,{studentGender:'boys',explicitClassId489:wrong.id}),/الربط/);
 assert.throws(()=>X.A.nextClass(d,'C1',2,{studentGender:'boys',explicitClassId489:'missing'}),/الربط/);
});

test('unverified class IDs cannot be smuggled into a combined structure and assignment operation',()=>{
 const x=X.structure(),assignment=x.after.classSubjects.find(a=>String(a.yearId)==='2');assignment.classId='PHANTOM-489';
 for(const audit of x.after.v12.academicStructureAudit292)if(audit.entity==='classSubjects'&&String(audit.recordId)===String(assignment.id))audit.after.classId='PHANTOM-489';
 for(const mirror of x.after.v12.operationLedger)if(mirror.table==='classSubjects'&&String(mirror.recordId)===String(assignment.id))mirror.after.classId='PHANTOM-489';
 x.changes=X.D.diff(x.before,x.after);assert.throws(()=>ctx.SchoolNativeApi337.validate(x),/شعبة|تعريف|تكليف/);
});
test('tampered definition rejects the entire combined preparation',()=>{
 const x=X.structure(),clazz=x.after.classes.find(c=>String(c.yearId)==='2');clazz.gradeOrder=12;x.changes=X.D.diff(x.before,x.after);assert.throws(()=>ctx.SchoolNativeApi337.validate(x),/تعريف الشعبة/);
});
test('changing the preferred edition keeps historical book links and quantities',()=>{
 const d=X.invoiceGirls().after;d.schoolBooks.push({id:'B2',name:'Synthetic edition two',classId:'C1',subjectId:'SUB1',active:true,price:600});
 const purchases=JSON.stringify(d.bookPurchases),invoices=JSON.stringify(d.invoices),stock=X.Q.E.stock(d,'B1','W1');
 X.Q.E.linkSharedBook489(d,d.users[0],{bookId:'B2',yearId:1,classIds:['C1','GIRLS1']});
 assert.deepEqual(X.Q.E.curriculumBooks(d,'GIRLS1').map(b=>b.id),['B2']);
 assert.equal(X.Q.E.bookMatchesClass489(d,d.schoolBooks.find(b=>b.id==='B1'),'GIRLS1'),true);
 assert.ok(X.Q.E.curriculumBooks(d,'GIRLS1',['B1']).some(b=>b.id==='B1'));
 assert.equal(JSON.stringify(d.bookPurchases),purchases);assert.equal(JSON.stringify(d.invoices),invoices);assert.equal(X.Q.E.stock(d,'B1','W1'),stock);
});
test('delivery and its retry do not deduct a second time for the shared book',()=>{
 const before=X.invoiceGirls().after,after=X.clone(before),E=X.Q.E;
 E.distributeBatch(after,after.users[0],{classId:'C1',studentIds:['S1'],bookIds:['B1'],warehouseId:'W1',received:true});
 E.distributeBatch(after,after.users[0],{classId:'GIRLS1',studentIds:['S2'],bookIds:['B1'],warehouseId:'W1',received:true});
 const once=JSON.stringify(after.bookDistributions),stock=E.stock(after,'B1','W1');
 assert.equal(stock,18);assert.doesNotThrow(()=>ctx.SchoolNativeApi337.validate(X.input(before,after)));
 E.distributeBatch(after,after.users[0],{classId:'GIRLS1',studentIds:['S2'],bookIds:['B1'],warehouseId:'W1',received:true});
 assert.equal(JSON.stringify(after.bookDistributions),once);assert.equal(E.stock(after,'B1','W1'),stock);
});

test('native server independently rejects an arithmetically valid oversell from an old client',()=>{
 const x=X.oversell();assert.equal(X.Q.E.stock(x.after,'B1','W1'),-1);
 assert.throws(()=>ctx.SchoolNativeApi337.validate(x),/رصيد الكتاب المشترك غير كاف/);
});
test('all twelve official names map correctly even for legacy rows without numeric orders',()=>{
 const C=ctx.SchoolCurriculumBooksCore389;assert.ok(C);
 for(const grade of X.A.OFFICIAL_GRADES489){assert.equal(C.gradeOf({name:grade.name}),grade.order,grade.name);assert.equal(X.Q.E.classOrder({}, {name:grade.name}),grade.order,grade.name);}
});
test('automatic book preparation reuses an explicitly shared edition instead of creating another gender stock',()=>{
 const d=X.share().after,before=JSON.stringify(d.schoolBooks),girl=d.classes.find(c=>c.id==='GIRLS1');
 const r=ctx.SchoolCurriculumBooksCore389.ensureBooksForClass(d,girl,{id:()=>{throw Error('A second book ID must not be created');},now:()=>new Date().toISOString(),erp:X.Q.E});
 assert.equal(r.created,0);assert.equal(JSON.stringify(d.schoolBooks),before);
});

test('legacy definitions that have not been normalized can prepare a year without rewriting history',()=>{
 const before=X.Q.fixture(),after=X.clone(before);X.A.applyStructure489(after,after.users[0],X.options);
 for(const table of ['classes','gradeLevels292','classSubjects'])assert.deepEqual(after[table].filter(r=>String(r.yearId||r.academicYearId)==='1'),before[table].filter(r=>String(r.yearId||r.academicYearId)==='1'));
 assert.doesNotThrow(()=>ctx.SchoolNativeApi337.validate(X.input(before,after)));
});

test('untouched legacy assignment defaults and a closed source year remain untouched',()=>{
 const before=X.Q.fixture();before.years[0].closed=true;before.years[0].active=false;before.years[1].active=true;before.settings.academicYearId=2;before.settings.closedYearIds=[1];before.classSubjects=[{id:'LEGACY-AS1',classId:'C1',subjectId:'SUB1',weeklyPeriods:1,active:true}];
 const after=X.clone(before);X.A.applyStructure489(after,after.users[0],X.options);assert.deepEqual(after.classSubjects.find(r=>r.id==='LEGACY-AS1'),before.classSubjects[0]);
 assert.doesNotThrow(()=>ctx.SchoolNativeApi337.validate(X.input(before,after)));
 const tampered=X.clone(after);tampered.gradeLevels292.find(g=>g.id==='LEVEL1').name='Forged historical rewrite';
 assert.throws(()=>ctx.SchoolNativeApi337.validate(X.input(before,tampered)),/تعريف الصفوف|مقفلة/);
});
