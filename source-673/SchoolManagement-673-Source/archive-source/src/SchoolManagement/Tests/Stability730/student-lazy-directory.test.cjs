'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host}=require('../LazyRecords725/records-host.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const modules=['erp-core.js','role-permissions292-core.js','academic-year-scope326.js','academic-structure292-core.js','academic-core.js','financial-year326-core.js','v60-core.js','portal-core.js','student-attachments292-core.js','student-management292-core.js','query326.js'];
function directory({count=16640,lazy=true,photo=false,active=true}={}){
 const h=host(1025),w=h.root,L=w.SchoolLazyMedia723,R=w.SchoolLazyRecords725;
 const cross=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',h.context),db=h.database;
 let finishRender=null,tableHtml='',statusHtml='';
 const calls={writes:0,views:[],errors:[],frames:0},status={get innerHTML(){return statusHtml;},set innerHTML(value){statusHtml=value;if(value.includes('retry-read'))finishRender?.();},setAttribute(){}};
 const results={get innerHTML(){return tableHtml;},set innerHTML(value){tableHtml=value;if(value.includes('<table>'))finishRender?.();},querySelector(selector){return selector==='table'&&this.innerHTML.includes('<table>')?{}:selector==='[data-sm292-read-status]'&&this.status?status:null;},prepend(){this.status=true;},setAttribute(){},removeAttribute(){}};
 const nodes={sm292Results:results,sm292Kpis:{innerHTML:'',closest:()=>({open:false}),removeAttribute(){}}};
 w.document={readyState:'loading',addEventListener(){},getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>status};h.context.document=w.document;
 Object.assign(db.settings,{academicYearId:'Y724',financialYearId:'FY724',baseCurrency:'YER',schoolName:'Synthetic school 724'});
 db.students=cross(Array.from({length:64},(_,i)=>({id:'S724-'+String(i).padStart(3,'0'),name:'Synthetic Pupil 724 '+String(i).padStart(3,'0'),fullName:'Synthetic Pupil 724 '+String(i).padStart(3,'0'),studentNo:'QA724-'+String(i).padStart(3,'0'),classId:'C724',yearId:'Y724',gender:'ذكر',active:true,status:'active'})));
 db.enrollments=cross(db.students.map((p,i)=>({id:'E724-'+i,studentId:p.id,classId:'C724',yearId:'Y724',active:true})));
 db.classes=cross([{id:'C724',name:'Synthetic class 724',yearId:'Y724',active:true}]);db.years=cross([{id:'Y724',name:'2026 / 2027',start:'2026-08-01',end:'2027-07-31',active:true,status:'active'}]);
 const body='data:image/png;base64,'+'A'.repeat(65536),digest=h.sha(body);h.bodies.set(digest,body);
 const records=Array.from({length:count},(_,i)=>{const student=db.students[i%64].id,id='ATT724-'+String(i).padStart(6,'0'),filename='synthetic-'+String(i).padStart(6,'0')+'.png';return{id,studentId:student,classId:'C724',yearId:'Y724',typeId:'other',typeLabel:'مستند آخر',ownerType:'student',ownerId:student,logicalKey:[student,'other','student',student,'','',id].join('|'),originalName:filename,fileName:filename,mime:'image/png',size:49152,data:{$schoolLazyBlob723:digest,bytes:Buffer.byteLength(body)},version:1,current:true,status:'approved',uploadedAt:'2026-12-06T00:00:00Z',uploadedBy:'U1',active:true,attachmentVersion:292};});
 if(photo){
  const data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJv0AAAAASUVORK5CYII=',hash=h.sha(data);h.bodies.set(hash,data);
  records.push(...[{student:0},{student:1,status:'pending_review'},{student:2,current:false},{student:3,ownerId:'ANOTHER'},{student:4,deletedAt:'2026-01-01'},{student:5,status:'expired'}].map((patch,i)=>({...records[i],id:'PHOTO'+i,studentId:db.students[patch.student].id,typeId:'studentPhoto',ownerId:db.students[patch.student].id,data:{$schoolLazyBlob723:hash,bytes:Buffer.byteLength(data)},...Object.fromEntries(Object.entries(patch).filter(([key])=>key!=='student'))})));
 }
 const parts=[];for(let at=0;at<records.length;at+=128){const json=JSON.stringify(records.slice(at,at+128)),hash=h.sha(json);h.pages.set(hash,json);parts.push(hash);}
 db.studentAttachments292=lazy?R.fromMarker(cross({$schoolLazyArray725:1,count:records.length,parts})):L.hydrate(cross(records));
 Object.assign(db.users[0],{isFullAdmin:true,active,name:'Synthetic manager 724'});w.db=db;w.currentUser=db.users[0];
 Object.assign(w,{__schoolNativeHost:true,__schoolQuery326:true,__schoolNativeSaveAck:{ok:true,current:true},__schoolNativeSavePending:false,__schoolNativeSaveFailed:false,schoolAppNavigate(){throw Error('Directory preview must use its current local view');},setContent(){results.innerHTML='';status.innerHTML='';results.status=false;},matchMedia:()=>({matches:false}),closeDrawer(){},saveDb(){calls.writes++;throw Error('Unexpected directory save');},toast:message=>{calls.errors.push(String(message));finishRender?.();},requestAnimationFrame(fn){calls.frames++;return setTimeout(fn,0);}});
 for(const name of modules)h.load(name);
 const original=w.SchoolStudentManagement292Core.displayDocuments730;
 w.SchoolStudentManagement292Core.displayDocuments730=function(data,students,year){calls.views.push(data);return original(data,students,year);};
 h.load('student-management292.js');
 const originalPage=w.SchoolAppHost.readPage725;
 let budget=parts.length+2;
 w.SchoolAppHost.readPage725=(...args)=>{assert.ok(h.counts.pages<budget,'Directory reread the native attachment history instead of one bounded scan');return originalPage(...args);};
 return{h,w,L,R,db,calls,results,status,parts,records,setBudget(value){budget=value;},async show(){let timer;const ready=new Promise((resolve,reject)=>{finishRender=resolve;timer=setTimeout(()=>reject(Error('Student directory did not complete or report its read error')),5000);});try{w.SchoolStudentManagement292.show();await ready;}finally{clearTimeout(timer);finishRender=null;}}};
}
test('native student directory scans attachment metadata once above the cache bound without reading media or changing school data',async t=>{
 const f=directory(),before=f.L.stringify(f.db),history=f.L.stringify(f.db.monthlyAssessments);
 await f.show();
 assert.equal(f.status.innerHTML.includes('Directory reread'),false,f.status.innerHTML);
 assert.match(f.results.innerHTML,/<table>/);assert.match(f.results.innerHTML,/64 ملفًا مطابقًا/);
 assert.equal((f.results.innerHTML.match(/class="sm292-name"/g)||[]).length,50);
 assert.equal(f.h.counts.pages,f.parts.length);assert.equal(f.h.counts.bodies,0);assert.equal(f.calls.writes,0);assert.deepEqual(f.calls.errors,[]);
 const view=f.calls.views.at(-1),ids=new Set(view.students.map(row=>row.id));
 assert.equal(view.studentAttachments292.length,13000);assert(view.studentAttachments292.every(row=>ids.has(row.studentId)&&!f.R.isObject(row)&&f.L.reference(row,'data')));
 assert(f.R.isArray(f.db.studentAttachments292));assert.equal(f.L.stringify(f.db),before);assert.equal(f.L.stringify(f.db.monthlyAssessments),history);assert.deepEqual(Array.from(f.R.state(f.db.studentAttachments292).dirtyPages),[]);
 const cache=f.R.metrics();assert(cache.cachedBytes<=8*1024*1024);assert.equal(cache.maxCacheBytes,8*1024*1024);
 t.diagnostic(JSON.stringify({rows:f.records.length,displayedStudents:50,pageReads:f.h.counts.pages,bodyReads:f.h.counts.bodies,cacheBytes:cache.cachedBytes}));
});
test('lazy metadata projection preserves exact directory labels, file completeness and photo ownership/status rules',async()=>{
 const lazy=directory({count:256,photo:true}),plain=directory({count:256,lazy:false,photo:true});
 await lazy.show();await plain.show();
 assert.match(lazy.results.innerHTML,/<table>/);assert.ok(lazy.results.innerHTML===plain.results.innerHTML,'Exact rendered directory HTML must equal the ordinary-record result');assert.equal(lazy.status.innerHTML,plain.status.innerHTML);
 assert.equal((lazy.results.innerHTML.match(/<img /g)||[]).length,1,'Only the one current approved owned photo should be displayed');
 assert.equal(lazy.h.counts.bodies,plain.h.counts.bodies);assert.equal(lazy.calls.writes,0);assert.equal(plain.calls.writes,0);
});
test('each directory page reads current metadata after an edit and does not retain a stale projection',async()=>{
 const f=directory({count:256}),before=f.L.stringify(f.db);await f.show();const first=f.calls.views.at(-1),original=first.studentAttachments292[0];
 f.db.studentAttachments292[0].status='needs_update';f.db.studentAttachments292[0].reviewReason='Synthetic metadata change';f.setBudget(100);
 await f.show();const second=f.calls.views.at(-1);
 assert.notEqual(second.studentAttachments292[0],original);assert.equal(original.status,'approved');assert.equal(second.studentAttachments292[0].status,'needs_update');assert.equal(second.studentAttachments292[0].reviewReason,'Synthetic metadata change');
 f.w.SchoolStudentManagement292.state.page=1;await f.show();const next=f.calls.views.at(-1),ids=new Set(next.students.map(row=>row.id));
 assert.equal(next.students.length,14);assert(next.studentAttachments292.every(row=>ids.has(row.studentId)));assert(!next.studentAttachments292.some(row=>row.studentId==='S724-000'));
 assert.equal(f.h.counts.bodies,0);assert.equal(f.calls.writes,0);assert.notEqual(f.L.stringify(f.db),before);assert.equal(f.db.studentAttachments292[0].status,'needs_update');
});
test('an inactive account cannot read projected attachment metadata through the student route',async()=>{
 const f=directory({active:false});await f.show();assert.equal(f.h.counts.pages,0);assert.equal(f.h.counts.bodies,0);assert.equal(f.calls.views.length,0);assert.equal(f.calls.writes,0);assert.equal(f.results.innerHTML,'');assert(f.calls.errors.some(message=>message.includes('ليست لديك صلاحية')));
});
test('copied attachment media remains bound to its original native document generation',async()=>{
 const f=directory({count:64});await f.show();const projected=f.calls.views.at(-1).studentAttachments292[0];
 assert(f.L.reference(projected,'data'));assert.equal(f.h.counts.bodies,0);
 f.w.__schoolUiGeneration313='ANOTHER-DOCUMENT';assert.throws(()=>projected.data,/تغيرت/);
 assert.equal(f.h.counts.bodies,0);assert.equal(f.calls.writes,0);
});

test('photo-only directory reopens without rereading clean document pages and sees edits, appends and actor changes',async t=>{
 const f=directory({photo:true});
 f.db.settings.studentCenter292={columns:['name','class']};
 const start=performance.now();await f.show();
 const cold=performance.now()-start,reads=f.h.counts.pages;
 assert.equal(reads,f.parts.length);
 assert.equal(f.calls.views.at(-1).studentAttachments292.length,6);
 const html=f.results.innerHTML;
 f.setBudget(reads+3);
 const next=performance.now();await f.show();const warm=performance.now()-next;
 assert.equal(f.results.innerHTML,html);
 assert(f.h.counts.pages-reads<=1,'Only the native page containing photos can be read again');
 const photos=f.db.studentAttachments292;
 photos[0].typeId='studentPhoto';
 photos[0].status='rejected';
 photos.push({...f.records[0],id:'ADDED',typeId:'studentPhoto',status:'pending_review'});
 f.setBudget(f.h.counts.pages+5);await f.show();
 assert.equal(f.calls.views.at(-1).studentAttachments292.length,8);
 assert.equal((f.results.innerHTML.match(/<img /g)||[]).length,0,'Two current photos for a student are ambiguous');
 f.w.currentUser.active=false;
 const priorReads=f.h.counts.pages,views=f.calls.views.length;await f.show();
 assert.equal(f.calls.views.length,views);assert.equal(f.h.counts.pages,priorReads);
 assert.equal(f.calls.writes,0);t.diagnostic(JSON.stringify({coldMs:cold,warmMs:warm,coldReads:reads}));
});
