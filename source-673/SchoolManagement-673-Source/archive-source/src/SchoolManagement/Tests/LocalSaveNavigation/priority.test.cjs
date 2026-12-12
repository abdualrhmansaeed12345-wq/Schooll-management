'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('../Stability730/cold-baseline-fixture.cjs');
const {harness}=require('../AutoSync493/harness.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
test('same HTTPS host spelling and default port accept only the signed school, preserving the outbox',async t=>{
 const f=fixture(t),j=f.db._localSync302,queue=f.db._localSyncAck317;
 j.endpoint='https://SYNTHETIC.invalid:443/api/sync';
 const result=await f.api.prepareBaseline730();
 assert.equal(result.signature,f.currentSignature);assert.equal(result.revision,17);
 assert.equal(f.db._localSyncAck317,queue);assert.equal(queue.operations[0].status,'Pending');f.noMainReads();
 j.schoolId='SCH-UNKNOWN123';
 await assert.rejects(f.api.prepareBaseline730(),{code:'SYNC_BASELINE_INVALID730'});
 assert.equal(f.db._localSyncAck317,queue);
});
test('an exact v302 image can be verified even with later local edits',async t=>{
 const f=fixture(t),j=f.db._localSync302;
 f.base.v12.onlineActivation299={checkedAt:'legacy'};const source=f.h.plain();delete source._localSync302;delete source._localSyncAck317;source.v12.onlineActivation299={checkedAt:'legacy'};
 j.signature=f.w.signatureCore(source,true,true,false);
 assert.notEqual(j.signature,f.h.signature(source));
 f.db.settings.syntheticEdit='unsent';
 const saved=await f.api.prepareBaseline730();
 assert.equal(saved.signature,f.h.signature(source));assert.equal(saved.database.settings.syntheticEdit,undefined);
 assert.equal(f.db.settings.syntheticEdit,'unsent');assert.equal(f.db._localSyncAck317.operations.length,1);f.noMainReads();
});
test('an older signed storage entry cannot replace a damaged newer journal or a different route',async t=>{
 for(const field of ['signature','endpoint']){
  const f=fixture(t),j=f.db._localSync302;
  f.storage.set('school.auto.synced.'+f.config.endpoint+'|'+f.config.schoolId+'.baseline',JSON.stringify({database:f.h.plain(),revision:16,signature:f.accepted}));
  j[field]=field==='endpoint'?'https://synthetic.invalid/api/other':'broken';
  await assert.rejects(f.api.prepareBaseline730(),{code:'SYNC_BASELINE_INVALID730'});
  assert.equal(j.revision,17);assert.equal(f.writes(),0);
 }
});
test('layout changes do not start a send or shorten the scheduled login poll',async()=>{
 const h=harness({boot:true});for(let i=0;i<30;i++)h.schoolClassChanged();
 await h.advance(350);assert.equal(h.requests.length,0);
 await h.advance(1000);assert.ok(h.requests.length>0);
});
function lists(desktop){
 const students=Array.from({length:6000},(_,i)=>({id:String(i),fullName:'طالب '+(6000-i),guardianId:String(i),gender:i%2?'ذكر':'أنثى'}));
 let waits=0;
 const w={db:{settings:{schoolCode:'SCH-TEST123',academicYearId:'Y'},students,guardians:students.map(s=>({id:s.id,name:'ولي '+s.id})),enrollments:students.map(s=>({studentId:s.id,yearId:'Y',classId:'C'})),classes:[{id:'C',name:'الفصل'}]},currentUser:{id:'1',username:'A',role:'admin'},__schoolNativeHost:true,__schoolDesktopHost:desktop,__schoolQuery326:true,__schoolNativeSavePending:true,SchoolOfflineData:{committed(){waits++;throw Error('must not wait for send or commit');}},schoolAppNavigate(){throw Error('must not query SQLite');}};
 vm.runInNewContext(fs.readFileSync(path.join(raw,'query326.js'),'utf8'),{window:w,setTimeout,clearTimeout,Intl,performance});
 return {w,api:w.SchoolQuery326,waits:()=>waits};
}
for(const desktop of [false,true])test('large local lists yield for navigation without waiting for sync, desktop='+desktop,async()=>{
 const {api,w,waits}=lists(desktop),q={collection:'students',limit:30,offset:20};
 const previous=api.preview336(q);
 let input=false;setTimeout(()=>{input=true;},0);
 const now=await api.view349(q);assert.equal(input,true);assert.equal(waits(),0);
 assert.deepEqual(now.rows,previous.rows);assert.equal(now.total,6000);assert.deepEqual(now.genderCounts,previous.genderCounts);assert.equal(now.durable,false);
 const pending=api.view349(q);w.currentUser.role='student';
 await assert.rejects(pending,{code:'QUERY_SNAPSHOT_CHANGED'});
});
test('large preview preserves duplicate, permission, attachment and student matching semantics across slices',()=>{
 const a=require(path.join(raw,'student-attachments292-core.js')),u={role:'admin',id:'A',username:'admin',active:true};
 const db={settings:{academicYearId:'Y'},students:Array.from({length:6000},(_,i)=>({id:String(i),studentNo:'N'+i})),studentAttachments292:[{studentId:'3',typeId:'studentPhoto',current:true}]};
 db.students.push({id:'other',studentNo:'N5'});
 const files=Array.from({length:999},(_,i)=>({name:'N'+i+'.jpg'}));files.push({name:'N77.jpg'});
 const steps=a.bulkPreviewSteps768(db,u,files,'studentPhoto');let count=0,result;
 do{result=steps.next();count++;}while(!result.done);
 assert.ok(count>100);assert.deepEqual(result.value,a.bulkPlan597(db,u,files,'studentPhoto'));
 for(const i of [3,5,999])assert.ok(result.value[i].error);
 assert.equal(result.value[998].studentId,'998');
});
test('class release returns after local commit even when the server never responds',async()=>{
 const w={db:{settings:{schoolCode:'SCH-TEST',academicYearId:'Y'},students:[{id:'S',classId:'C'}],studentAttachments292:[],v12:{operationLedger:[]}},currentUser:{id:'A',username:'admin',role:'admin',active:true},__schoolNativeHost:true,__schoolUiGeneration313:1,
  SchoolStudentAttachments292:require(path.join(raw,'student-attachments292-core.js')),SchoolStudentFiles:{},saveDb:()=>true,SchoolBack:{enter(){}},v11OpenStudentProfile(){},toast(){},SchoolAttachmentCompression326:{prepareData:async f=>f}};
 const order=[],events={},nodes={att292Type:{value:'birthCertificate'},att292Error:{},att292File:{},att292Expiry:{value:''},att292RelatedType:{value:''},att292RelatedId:{value:''},att748Class:{value:'C'},att748Result:{}};
 const document={createElement:()=>({dataset:{}}),getElementById:id=>nodes[id],querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(event,fn)=>events[event]=fn};
 w.document=document;w.SchoolOfflineData={committed:async()=>{order.push('disk');return true;}};
 vm.runInNewContext(fs.readFileSync(path.join(raw,'student-attachments292.js'),'utf8'),{window:w,document,Date,console,AbortController,Blob,URL,setTimeout,clearTimeout,atob});
 const click=action=>events.click({target:{dataset:{att292:action,student:'S'},disabled:false,closest(){return this;}},preventDefault(){}});
 const bytes=Buffer.alloc(90,65);bytes.write('%PDF-');
 await click('pick');await w.SchoolStudentFiles.picked({requestId:w.__schoolAttachmentRequest.id,name:'certificate.pdf',mime:'application/pdf',size:90,data:'data:application/pdf;base64,'+bytes.toString('base64')});
 assert.equal(w.db._localSyncV2.attachmentDrafts748.length,1);order.length=0;
 let finish;const network=new Promise(resolve=>finish=resolve);
 w.SchoolAutoSync={run(){order.push('send');return network;}};
 let timer;try{
  await Promise.race([click('release-files'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('UI is waiting for the network')),1500);})]);
  assert.deepEqual(order,['disk','send']);assert.equal(w.db.studentAttachments292.length,1);assert.equal(w.db.v12.operationLedger.length,1);
 }finally{clearTimeout(timer);finish(false);}
});
test('local lists keep photo fields lazy and cancel changed snapshots',async()=>{
 const {api,w}=lists(true);
 let reads=0;
 for(const row of w.db.students)Object.defineProperty(row,'photo',{enumerable:true,get(){reads++;return 'photo';}});
 w.SchoolLazyMedia723={copyField(to,from,key){if(key!=='photo')return false;Object.defineProperty(to,key,Object.getOwnPropertyDescriptor(from,key));return true;}};
 const q={collection:'students'},view=await api.view349(q);
 assert.equal(reads,0);assert.equal(view.rows[0].photo,'photo');assert.equal(reads,1);
 const job=api.view349(q);w.db.settings.lastLocalChangeAt='edited';
 await assert.rejects(job,{code:'QUERY_SNAPSHOT_CHANGED'});
 const guardians={collection:'guardians',offset:13,sort:'name-desc'};
 assert.equal(api.preview336(guardians,true),null);
 const asyncRows=await api.view349(guardians);assert.deepEqual(Array.from(asyncRows.rows),Array.from(api.preview336(guardians).rows));
});
test('local only and disabled sites do not wake on layout or save',async()=>{
 for(const settings of [{syncUrl:''},{syncEnabled:false},{syncPolicyConfigured:true,autoSync:false}]){
  const h=harness();Object.assign(h.db.settings,settings);h.start();
  h.schoolClassChanged();h.emit('document','school-data-saved');await h.advance(6000);
  assert.equal(h.requests.length,0);
 }
});
test('inverse conflict uses only an independently verified saved copy for this same revision and signature',async t=>{
 const f=fixture(t),j=f.db._localSync302,ack=f.db._localSyncAck317,accepted=f.h.plain();
 delete accepted._localSync302;delete accepted._localSyncAck317;
 f.storage.set('school.auto.synced.'+f.config.endpoint+'|'+f.config.schoolId+'.baseline',JSON.stringify({database:accepted,revision:17,signature:f.accepted}));
 delete j.baseDatabase;
 j.changes=f.cross([{path:['settings','label'],beforeExists:false,afterExists:true,after:'prior edit'}]);
 f.db.settings.label='new unsent edit';
 const saved=await f.api.prepareBaseline730();
 assert.equal(saved.revision,17);assert.equal(saved.signature,f.currentSignature);assert.equal(saved.database.settings.label,undefined);
 assert.equal(f.db.settings.label,'new unsent edit');assert.equal(f.db._localSyncAck317,ack);assert.equal(f.writes(),0);
});
