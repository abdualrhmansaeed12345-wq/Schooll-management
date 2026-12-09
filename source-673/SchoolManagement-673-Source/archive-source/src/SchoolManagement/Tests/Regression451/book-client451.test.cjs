'use strict';
// Synthetic, offline fixtures exercise the production inventory and accounting cores.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),stamp='2026-10-29T01:00:00.000Z',clone=x=>JSON.parse(JSON.stringify(x));
function fixture({students=2,books=2,gift=false}={}){
 const jobs=[],env=vm.createContext({structuredClone:clone,queueMicrotask:f=>jobs.push(f),setTimeout:f=>jobs.push(f)});env.window=env;env.Date=class extends Date{constructor(...a){super(...(a.length?a:[stamp]));}static now(){return Date.parse(stamp);}};
 for(const name of ['financial-year326-core','erp-core','accounting-v56-core'])new vm.Script(fs.readFileSync(path.join(root,'Resources/Raw',name+'.js'),'utf8'),{filename:name+'.js'}).runInContext(env);
 const actor={id:'QA451-ADMIN',name:'Synthetic administrator',role:'admin',isFullAdmin:true,active:true},db={settings:{academicYearId:'QA451-YEAR',academicBoundariesVersion:1,baseCurrency:'YER',offlineSalesBackorder:false},users:[actor],years:[{id:'QA451-YEAR',active:true,status:'active',start:'2026-09-01',end:'2027-08-31',financialYearId:'QA451-FY'}],financialYears:[{id:'QA451-FY',active:true,status:'active',start:'2026-09-01',end:'2027-08-31'}],classes:[{id:'QA451-CLASS',name:'Synthetic class'}],subjects:[{id:'QA451-SUBJECT',name:'Synthetic subject'}],students:[],enrollments:[],schoolBooks:[],schoolWarehouses:[{id:'QA451-WAREHOUSE',name:'Synthetic warehouse',active:true}],bookPurchases:[],invoices:[],v12:{journalEntries:[],journalLines:[]}};
 for(let i=1;i<=students;i++){db.students.push({id:'QA451-STUDENT-'+i,name:'Synthetic pupil '+i,classId:'QA451-CLASS',active:true});db.enrollments.push({id:'QA451-ENROLL-'+i,studentId:'QA451-STUDENT-'+i,classId:'QA451-CLASS',yearId:'QA451-YEAR',active:true});}
 for(let i=1;i<=books;i++)db.schoolBooks.push({id:'QA451-BOOK-'+i,name:'Synthetic book '+i,classId:'QA451-CLASS',subjectId:'QA451-SUBJECT',active:true});
 db.bookPurchases.push({id:'QA451-PURCHASE',yearId:'QA451-YEAR',status:'posted',warehouseId:'QA451-WAREHOUSE',date:'2026-10-01',lines:db.schoolBooks.map(book=>({bookId:book.id,quantity:students+10,unitCost:250}))});
 if(!gift)for(const student of db.students)db.invoices.push({id:'QA451-INVOICE-'+student.id,yearId:'QA451-YEAR',studentId:student.id,status:'posted',items:db.schoolBooks.map(book=>({type:'book',bookId:book.id,warehouseId:'QA451-WAREHOUSE',quantity:1}))});
 const C=env.SchoolErpCore,A=env.SchoolAccountingV56Core;C.init(db);A.init(db);
 const spec={classId:'QA451-CLASS',studentIds:db.students.map(x=>x.id),bookIds:db.schoolBooks.map(x=>x.id),warehouseId:'QA451-WAREHOUSE',received:true,...gift?{freeDelivery:true,freeReason:'Synthetic approved gift'}:{}};
 return{db,actor,C,A,spec,env};
}
test('whole-class delivery creates 260 exact rows once, with no additional financial effect on replay',()=>{
 const {db,actor,C,spec}=fixture({students:20,books:13}),before=clone(db.v12);
 assert.equal(C.distributeBatch(db,actor,spec).changedCount,260);assert.equal(db.bookDistributions.length,260);assert.equal(new Set(db.bookDistributions.map(x=>x.id)).size,260);
 for(const row of db.bookDistributions){assert.equal(row.quantity,1);assert.equal(row.received,true);assert.equal(row.updatedBy,actor.id);assert.equal(row.yearId,'QA451-YEAR');assert.equal(row.warehouseId,spec.warehouseId);}
 assert.equal(C.distributeBatch(db,actor,spec).changedCount,0);assert.deepEqual(clone(db.v12),before);
});
test('a small delivery does not clone payloads of 12000 unrelated historical records',()=>{
 const {db,actor,C,spec}=fixture({students:1,books:1});let unrelatedPayloadReads=0;
 for(let i=0;i<12000;i++){const row={id:'QA451-HISTORY-'+i,yearId:'HISTORY',classId:'HISTORY',studentId:'HISTORY',bookId:'HISTORY',received:false};Object.defineProperty(row,'historicalPayload',{enumerable:true,get(){unrelatedPayloadReads++;return 'retained historical metadata';}});db.bookDistributions.push(row);}
 const first=db.bookDistributions[0],last=db.bookDistributions[11999];assert.equal(C.distributeBatch(db,actor,spec).changedCount,1);assert.equal(unrelatedPayloadReads,0);assert.equal(db.bookDistributions[0],first);assert.equal(db.bookDistributions[11999],last);assert.equal(db.bookDistributions.length,12001);
});
test('failure after the first gift restores existing rows, inserted rows, and both journal collections',()=>{
 const {db,actor,C,A,spec}=fixture({students:2,books:1,gift:true});
 const old={id:'BOOK-QA451-YEAR-QA451-CLASS-QA451-STUDENT-1-QA451-BOOK-1',yearId:'QA451-YEAR',classId:'QA451-CLASS',studentId:'QA451-STUDENT-1',bookId:'QA451-BOOK-1',warehouseId:spec.warehouseId,received:false,retainedMetadata:'unchanged'};
 db.bookDistributions.push(old);db.v12.journalEntries.push({id:'QA451-HISTORIC-JOURNAL',number:'HISTORIC',sourceType:'legacy'});db.v12.journalLines.push({id:'QA451-HISTORIC-LINE',journalId:'QA451-HISTORIC-JOURNAL',debit:1,credit:0});
 const before=clone(db),realPost=A.postJournal;let attempts=0;A.postJournal=(...args)=>{if(++attempts===2)throw Error('Synthetic second-post failure');return realPost(...args);};
 assert.throws(()=>C.distributeBatch(db,actor,spec),/Synthetic second-post failure/);assert.equal(attempts,2);assert.deepEqual(clone(db),before);assert.equal(db.bookDistributions[0],old);
 A.postJournal=realPost;assert.equal(C.distributeBatch(db,actor,spec).changedCount,2);assert.equal(db.v12.journalEntries.filter(x=>x.sourceType==='bookGift392').length,2);assert.equal(db.v12.journalLines.length,5);
 assert.equal(C.distributeBatch(db,actor,spec).changedCount,0);assert.equal(db.v12.journalEntries.filter(x=>x.sourceType==='bookGift392').length,2);
});
test('failed return after the first reversal preserves original gift journal links and permits one retry',()=>{
 const {db,actor,C,A,spec}=fixture({students:2,books:1,gift:true});C.distributeBatch(db,actor,spec);const before=clone(db),refs=db.bookDistributions.slice(),realPost=A.postJournal;let attempts=0;A.postJournal=(...args)=>{if(++attempts===2)throw Error('Synthetic reversal failure');return realPost(...args);};
 assert.throws(()=>C.distributeBatch(db,actor,{...spec,received:false}),/Synthetic reversal failure/);assert.deepEqual(clone(db),before);assert.equal(db.bookDistributions[0],refs[0]);assert.equal(db.bookDistributions[1],refs[1]);A.postJournal=realPost;
 assert.equal(C.distributeBatch(db,actor,{...spec,received:false}).changedCount,2);assert.equal(db.v12.journalEntries.filter(x=>x.sourceType==='bookGiftReturn392').length,2);assert.equal(C.distributeBatch(db,actor,{...spec,received:false}).changedCount,0);
});
for(const [label,change,expected] of [
 ['missing invoice',x=>{x.db.invoices=[];},/فاتورة/],
 ['stock shortage',x=>{x.db.bookPurchases[0].lines[0].quantity=0;},/المخزون/],
 ['closed year',x=>{x.db.settings.closedYearIds=['QA451-YEAR'];},/مقفلة/],
 ['wrong student',x=>{x.spec.studentIds=['ANOTHER-CLASS'];},/نفس الفصل/],
 ['locked warehouse',x=>{x.db.inventoryCounts292=[{id:'COUNT',warehouseId:x.spec.warehouseId,active:true,status:'counting'}];},/مقفل/]
])test(label+' is rejected before any delivery or financial mutation',()=>{const x=fixture();change(x);const before=clone(x.db);assert.throws(()=>x.C.distributeBatch(x.db,x.actor,x.spec),expected);assert.deepEqual(clone(x.db),before);});
function uiFixture(options){
 const x=fixture(options),nodes={erpDistributionClass:{value:x.spec.classId},erpDistributionWarehouse:{value:x.spec.warehouseId},erpGift392:{checked:options?.gift===true},erpGiftReason392:{value:'Synthetic approved gift'},erpDistributionError:{textContent:''}},events=[];
 x.env.document={getElementById:id=>nodes[id]||null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:()=>{}};Object.assign(x.env,{db:x.db,currentUser:x.actor,console,__schoolNativeHost:true,SchoolOfficeSync:{saved:()=>events.push('saved')},saveDb:reason=>{events.push(reason);return true;},SchoolAutoSync:{commitLocal327:async persist=>{persist();return true;}}});
 let source=fs.readFileSync(path.join(root,'Resources/Raw/erp.js'),'utf8');const marker='w.SchoolErp={show,';assert.equal(source.split(marker).length,2);source=source.replace(marker,'w.SchoolErp={__commit451:commitDistribution,__context451:context,show,');new vm.Script(source,{filename:'erp.js'}).runInContext(x.env);
 x.env.SchoolErp.__context451.distributionBooks=new Set(x.spec.bookIds);x.env.SchoolErp.__context451.distributionSelected=new Set(x.spec.studentIds);return{...x,nodes,events,commit:()=>x.env.SchoolErp.__commit451(x.spec.studentIds,true)};
}
test('actual distribution UI waits for local durable proof, saves once and completes without waiting for a network ACK',async()=>{
 const x=uiFixture({students:20,books:13});let release;x.env.SchoolAutoSync.commitLocal327=async persist=>{persist();await new Promise(resolve=>release=resolve);return true;};const pending=x.commit();assert.equal(x.events.filter(y=>y.startsWith('اعتماد تسليم')).length,1);assert.equal(x.events.includes('saved'),false);assert.equal(x.env.SchoolErp.__context451.distributionSaving,true);release();assert.equal(await pending,true);assert.equal(x.events.filter(y=>y==='saved').length,1);assert.equal(x.env.SchoolErp.__context451.distributionSaving,false);assert.equal(x.db.bookDistributions.length,260);
});
test('actual distribution UI restores only its changed records when local persistence fails',async()=>{
 const x=uiFixture({students:1,books:1}),old={id:'BOOK-QA451-YEAR-QA451-CLASS-QA451-STUDENT-1-QA451-BOOK-1',yearId:'QA451-YEAR',classId:'QA451-CLASS',studentId:x.spec.studentIds[0],bookId:x.spec.bookIds[0],warehouseId:x.spec.warehouseId,received:false,retainedMetadata:'unchanged'},unrelated={id:'UNRELATED',yearId:'OLD',received:false};x.db.bookDistributions.push(old,unrelated);const before=clone(x.db.bookDistributions);
 x.env.SchoolAutoSync.commitLocal327=async persist=>{persist();throw Error('Synthetic local commit failure');};assert.equal(await x.commit(),false);assert.deepEqual(clone(x.db.bookDistributions),before);assert.equal(x.db.bookDistributions[1],unrelated);assert.match(x.nodes.erpDistributionError.textContent,/Synthetic local commit failure/);assert.equal(x.events.filter(y=>y.startsWith('تراجع تسليم')).length,1);assert.equal(x.events.includes('saved'),false);
});
test('actual distribution UI does not clone unrelated history before the core batch',async()=>{
 const x=uiFixture({students:1,books:1});let reads=0;for(let i=0;i<4000;i++){const row={id:'UI-HISTORY-'+i,yearId:'OLD',classId:'OLD',studentId:'OLD',bookId:'OLD',received:false};Object.defineProperty(row,'payload',{enumerable:true,get(){reads++;return 'history';}});x.db.bookDistributions.push(row);}assert.equal(await x.commit(),true);assert.equal(reads,0);assert.equal(x.db.bookDistributions.length,4001);
});
test('a session change after durable local save does not roll back the committed distribution',async()=>{
 const x=uiFixture({students:1,books:1});x.env.SchoolAutoSync.commitLocal327=async persist=>{persist();x.env.currentUser={id:'OTHER-USER'};return true;};assert.equal(await x.commit(),false);assert.equal(x.db.bookDistributions.length,1);assert.equal(x.db.bookDistributions[0].received,true);assert.equal(x.events.some(y=>y.startsWith('تراجع تسليم')),false);assert.equal(x.events.includes('saved'),false);
});
