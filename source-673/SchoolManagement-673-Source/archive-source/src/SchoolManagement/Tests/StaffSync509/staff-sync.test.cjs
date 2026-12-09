'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {root,fixture,nativeRules,D}=require('./fixture.cjs');
const Batch=require('../../Resources/Raw/operation-batch305.js');
const rules=nativeRules(),copy=value=>structuredClone(value);
const profileCases={
 'name':{name:'Synthetic renamed teacher',fullName:'Synthetic renamed teacher'},
 'phone':{phone:'000001'},
 'job and specialty':{jobTitle:'Synthetic revised job',specialty:'Synthetic revised job',specialization:'Synthetic revised job'},
 'qualification':{qualificationId:'QUAL-OTHER509',qualification:'Synthetic other qualification'},
 'employee number':{employeeNo:'EMP-REVISED509',code:'EMP-REVISED509'},
 'location':{countryId:'COUNTRY509',country:'Synthetic country',governorateId:'GOV509',governorate:'Synthetic governorate'},
 'salary profile':{salary:1200},
};
for(const [label,patch]of Object.entries(profileCases))test('profile '+label+' sync preserves unchanged legacy academic rows and financial history',()=>{
 const before=fixture({legacyAssignment:true}),after=copy(before);Object.assign(after.staff[0],patch);
 const result=rules.validate(before,after).database;
 assert.deepEqual(result.staff[0],after.staff[0]);assert.deepEqual(result.teachers[0],{...after.staff[0],type:'معلم'});
 for(const key of ['staffYears','classSubjects','classCurricula','timetable','invoices','financialVouchers','payments','salaryTransactions'])assert.deepEqual(result[key],before[key],key);
 for(const key of ['journalEntries','journalLines'])assert.deepEqual(result.v12[key],before.v12[key],key);
});
test('the unchanged legacy assignment is accepted and default active/type additions remain profile-only',()=>{
 const before=fixture({legacyAssignment:true,legacyDefaults:true});assert.doesNotThrow(()=>rules.validate(before,before));
 const after=copy(before);Object.assign(after.staff[0],{name:'Synthetic revised teacher',active:true,type:'معلم'});
 assert.doesNotThrow(()=>rules.validate(before,after));
});
for(const [label,mutate]of Object.entries({
 deactivate:d=>d.staff[0].active=false,
 'change teacher type':d=>d.staff[0].type='سائق',
 'mark deleted':d=>d.staff[0].deleted=true,
 'mark deletion time':d=>d.staff[0].deletedAt='2026-11-11T00:00:00Z',
 'remove staff':d=>d.staff=[],
}))test('academic dependency remains strict: '+label,()=>{
 const before=fixture(),after=copy(before);mutate(after);assert.throws(()=>rules.validate(before,after),/موظف السنة|التكليف|المعلم/);
});
test('a new staff record still validates retained dependencies',()=>{
 const before=fixture({legacyAssignment:true});before.staff=[];before.teachers=[];
 const after=copy(before);after.staff=fixture().staff;
 assert.throws(()=>rules.validate(before,after),/عدد حصص المادة/);
});
test('a staff branch change cannot skip academic validation',()=>{
 const before=fixture({legacyAssignment:true}),after=copy(before);after.staff[0].branchId='SYNTHETIC-BRANCH509';
 assert.throws(()=>rules.validate(before,after));
});
test('a mixed profile and invalid assignment edit is rejected',()=>{
 const before=fixture(),after=copy(before);after.staff[0].name='Synthetic revised teacher';after.classSubjects[0].weeklyPeriods=0;
 assert.throws(()=>rules.validate(before,after),/عدد حصص المادة/);
});
test('renaming a profile never permits a financial-history rewrite',()=>{
 const before=fixture({legacyAssignment:true}),after=copy(before);after.staff[0].name='Synthetic revised teacher';
 assert(before.v12.journalLines.length>0);after.v12.journalLines[0].debit=Number(after.v12.journalLines[0].debit||0)+1;
 assert.throws(()=>rules.validate(before,after));
});
test('actual delta batches replay idempotently, propagate to a second image and retain same-field conflicts',()=>{
 const before=fixture({legacyAssignment:true}),after=copy(before);Object.assign(after.staff[0],profileCases['job and specialty'],profileCases.phone);
 const changes=D.diff(before,after),batches=Batch.batches(changes,after,200);let server=copy(before);
 for(const batch of batches){const applied=D.apply(server,batch);server=rules.validate(server,applied).database;}
 assert.equal(server.staff[0].jobTitle,after.staff[0].jobTitle);assert.equal(server.teachers[0].jobTitle,after.staff[0].jobTitle);
 assert.deepEqual(D.apply(server,changes),server);
 const otherDevice=D.apply(before,D.diff(before,server));assert.deepEqual(otherDevice.staff,server.staff);assert.deepEqual(otherDevice.teachers,server.teachers);
 const conflict=copy(before);conflict.staff[0].jobTitle='Synthetic independently edited job';assert.throws(()=>D.apply(conflict,changes),error=>error.code==='OPERATION_CONFLICT');
});
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
function staffUi(options={}){
 const db=options.db||fixture(),record=db.staff[0],events=[],elements={};
 for(const [key,value]of Object.entries({Name:record.fullName,Number:record.employeeNo,Type:record.type||'معلم',Gender:record.gender,Specialty:record.specialty||record.specialization||record.jobTitle,Qualification:record.qualificationId,Country:'',Governorate:'',Directorate:'',Phone:record.phone,Salary:String(record.salary),HireDate:''}))elements['staff'+key]={value:value||''};
 elements.staffActive={checked:record.active!==false};elements.staffRecordError={textContent:''};elements.staffRecordSave={disabled:false};
 const document={getElementById:id=>elements[id]||null},window={db,currentUser:db.users[0],__schoolNativeHost:options.native===true,SchoolErpCore:{can:()=>options.allowed!==false},SchoolRecordIds302:{next:()=> 'NEW-STAFF509'},saveDb:label=>{events.push(['save',label]);return options.save?options.save():true;},SchoolOfflineData:{committed:async()=>{events.push(['commit']);return options.committed?options.committed():undefined;}},closeModal:()=>events.push(['close']),toast:message=>events.push(['toast',message]),genericPage:key=>events.push(['refresh',key])};
 const context=vm.createContext({window,document});vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/staff-record-form.js'),'utf8'),context,{filename:'staff-record-form.js'});
 return{window,db,record,events,elements,save:id=>window.SchoolStaffRecord.save(id??record.id)};
}
test('staff form rejected local save retains modal, restores edited fields and reports failure',async()=>{
 const h=staffUi({save:()=>false}),before=copy(h.record);h.elements.staffName.value='Synthetic unsaved name';h.elements.staffSpecialty.value='Synthetic unsaved job';
 assert.equal(await h.save(),false);assert.deepEqual(h.record,before);assert.match(h.elements.staffRecordError.textContent,/تعذر/);assert.equal(h.events.some(([e])=>e==='close'||e==='refresh'||e==='toast'),false);assert.equal(h.elements.staffRecordSave.disabled,false);
});
test('staff form rejects a failed Promise and a thrown local save without false success',async()=>{
 for(const save of [()=>Promise.resolve(false),()=>{throw Error('Synthetic storage error');},()=>Promise.reject(Error('Synthetic rejected storage'))]){const h=staffUi({save}),before=copy(h.record);h.elements.staffName.value='Synthetic unsaved name';assert.equal(await h.save(),false);assert.deepEqual(h.record,before);assert.equal(h.events.some(([e])=>e==='close'),false);}
});
test('staff form rolls back only unchanged owned fields when another edit arrives',async()=>{
 const gate=deferred(),h=staffUi({save:()=>gate.promise}),before=copy(h.record);h.elements.staffName.value='Synthetic pending name';h.elements.staffPhone.value='000002';const pending=h.save();
 h.record.phone='000003';h.record.concurrentNote='Synthetic separate edit';gate.resolve(false);assert.equal(await pending,false);
 assert.equal(h.record.name,before.name);assert.equal(h.record.phone,'000003');assert.equal(h.record.concurrentNote,'Synthetic separate edit');
});
test('a replacement staff record is never overwritten by rollback',async()=>{
 const gate=deferred(),h=staffUi({save:()=>gate.promise});h.elements.staffName.value='Synthetic pending name';const pending=h.save(),replacement={...h.record,name:'Synthetic replacement'};h.db.staff[0]=replacement;
 gate.resolve(false);await pending;assert.equal(h.db.staff[0],replacement);assert.equal(replacement.name,'Synthetic replacement');
});
test('failed new staff save retains linked roster and retries the same draft without duplication',async()=>{
 const Academic=require('../../Resources/Raw/academic-core.js');let saved=false;
 const h=staffUi({save:()=>{Academic.saved(h.db);return saved;}});Academic.init(h.db);h.elements.staffNumber.value='NEW509';
 assert.equal(await h.save(''),false);const added=h.db.staff.find(row=>row.id==='NEW-STAFF509');assert(added);assert.equal(h.db.staffYears.filter(row=>row.staffId===added.id).length,1);
 saved=true;assert.equal(await h.save(''),true);assert.equal(h.db.staff.filter(row=>row.id===added.id).length,1);assert.equal(h.db.staffYears.filter(row=>row.staffId===added.id).length,1);
});
test('staff form awaits durable native confirmation and rejects duplicate clicks while pending',async()=>{
 const gate=deferred(),h=staffUi({native:true,committed:()=>gate.promise});h.elements.staffName.value='Synthetic durable name';const pending=h.save();await Promise.resolve();
 assert.equal(h.elements.staffRecordSave.disabled,true);assert.equal(h.events.some(([e])=>e==='close'),false);assert.equal(await h.save(),false);assert.equal(h.events.filter(([e])=>e==='save').length,1);
 gate.resolve();assert.equal(await pending,true);assert.equal(h.events.filter(([e])=>e==='close').length,1);assert.match(h.events.find(([e])=>e==='toast')[1],/هذا الجهاز/);
});
test('missing native durable service blocks mutation before local save',async()=>{
 const h=staffUi({native:true}),before=copy(h.record);delete h.window.SchoolOfflineData;h.elements.staffName.value='Synthetic unsaved name';assert.equal(await h.save(),false);assert.deepEqual(h.record,before);assert.equal(h.events.length,0);
});
test('unconfirmed accepted native save retains the original edit for retry',async()=>{
 const h=staffUi({native:true,committed:()=>Promise.reject(Error('Synthetic missing ACK'))});h.elements.staffName.value='Synthetic retained pending name';assert.equal(await h.save(),false);
 assert.equal(h.record.name,'Synthetic retained pending name');assert.match(h.elements.staffRecordError.textContent,/لم يتأكد/);assert.equal(h.events.some(([e])=>e==='close'),false);
});
test('unconfirmed new staff creation retries the original ID',async()=>{
 let attempts=0;const h=staffUi({native:true,committed:()=>++attempts===1?Promise.reject(Error('Synthetic missing ACK')):Promise.resolve()});h.elements.staffNumber.value='NEW509';
 assert.equal(await h.save(''),false);const added=h.db.staff.find(row=>row.id==='NEW-STAFF509');assert(added);assert.equal(await h.save(''),true);assert.equal(h.db.staff.length,2);assert.equal(h.db.staff[1],added);
});
test('a changed workspace cannot close or refresh the new workspace on old save completion',async()=>{
 const gate=deferred(),h=staffUi({native:true,committed:()=>gate.promise});const pending=h.save();await Promise.resolve();h.window.db=fixture();h.window.currentUser=h.window.db.users[0];gate.resolve();assert.equal(await pending,true);assert.equal(h.events.some(([e])=>e==='close'||e==='refresh'||e==='toast'),false);
});
test('intentional job edit synchronizes all aliases while unrelated edits preserve older distinct job title',async()=>{
 const h=staffUi();h.record.specialty='Synthetic subject specialty';h.record.specialization=h.record.specialty;h.elements.staffSpecialty.value=h.record.specialty;h.elements.staffName.value='Synthetic revised name';const title=h.record.jobTitle;await h.save();assert.equal(h.record.jobTitle,title);
 h.elements.staffSpecialty.value='Synthetic new job';await h.save();assert.equal(h.record.jobTitle,'Synthetic new job');assert.equal(h.record.specialty,'Synthetic new job');assert.equal(h.record.specialization,'Synthetic new job');
});
test('staff form retains inactive and temporarily missing qualification IDs',async()=>{
 for(const missing of [false,true]){const db=fixture();if(missing)db.v12.qualifications=[];else db.v12.qualifications[0].active=false;const h=staffUi({db});h.elements.staffName.value='Synthetic revised name';assert.equal(await h.save(),true);assert.equal(h.record.qualificationId,'QUAL509');assert.equal(h.record.qualification,'Synthetic qualification');}
});
test('staff permission and archived duplicate employee-number guards remain in force',async()=>{
 const denied=staffUi({allowed:false}),before=copy(denied.record);assert.equal(await denied.save(),false);assert.deepEqual(denied.record,before);
 const duplicate=staffUi();duplicate.db.staff.push({id:'OTHER509',employeeNo:'EMP509',active:false,deletedAt:'2026-11-01'});assert.equal(await duplicate.save(),false);assert.match(duplicate.elements.staffRecordError.textContent,/رقم الموظف/);assert.equal(duplicate.events.length,0);
});
const html=fs.readFileSync(path.join(root,'Resources/Raw/index.html'),'utf8');
function migration(db){const start=html.indexOf('function migrateQualifications(){'),end=html.indexOf('function enhanceQualificationFields(){',start);assert(start>=0&&end>start);const context=vm.createContext({D:()=>db,rows:key=>db[key]||[],norm:x=>String(x||'').trim().toLowerCase(),nextId:list=>'NEW-QUAL509-'+list.length});vm.runInContext(html.slice(start,end)+'\nmigrateQualifications();',context);}
test('qualification rename keeps its original ID on startup and refreshes only its cached label',()=>{
 const db=fixture(),id=db.staff[0].qualificationId;db.v12.qualifications[0].name='Synthetic renamed qualification';migration(db);
 assert.equal(db.staff[0].qualificationId,id);assert.equal(db.staff[0].qualification,'Synthetic renamed qualification');assert.equal(db.v12.qualifications.length,1);
});
test('qualification migration retains historical missing IDs and reuses legacy label-only definitions',()=>{
 const db=fixture();db.staff.push({id:'MISSING509',qualificationId:'OLD-MISSING509',qualification:'Synthetic old definition'},{id:'LABEL509',qualification:'Synthetic qualification'},{id:'NEW-LABEL509',qualification:'Synthetic newly named definition'});
 migration(db);assert.equal(db.staff[1].qualificationId,'OLD-MISSING509');assert.equal(db.staff[2].qualificationId,'QUAL509');assert.equal(db.v12.qualifications.length,2);const newId=db.staff[3].qualificationId;migration(db);assert.equal(db.staff[3].qualificationId,newId);assert.equal(db.v12.qualifications.length,2);
});
function qualificationUi(options={}){
 const db=fixture(),events=[],elements={v12QualName:{value:'Synthetic revised qualification'},v12QualActive:{checked:true}},V12={closeModal:()=>events.push('close')},window={__schoolNativeHost:options.native===true,saveDb:()=>true,SchoolOfflineData:{committed:()=>options.committed?options.committed():Promise.resolve()}},document={getElementById:id=>elements[id]||null};
 const context=vm.createContext({db,V12,window,document,by:(list,id)=>list.find(r=>String(r.id)===String(id)),id:()=> 'NEW-QUAL509',requireCan:()=>options.allowed!==false,saveDirect:()=>{events.push('save');return options.save?options.save():true;},showQualifications:()=>events.push('refresh'),toast12:message=>events.push(message)});
 const start=html.indexOf('const qualificationDrafts509=new WeakMap();'),end=html.indexOf('function showSchoolStructure(){',start);assert(start>=0&&end>start);vm.runInContext(html.slice(start,end),context);
 return{db,V12,window,events,elements,context,save:id=>V12.saveQualification(id??'QUAL509')};
}
test('qualification save checks failed persistence and restores only the rejected edit',async()=>{
 const h=qualificationUi({save:()=>false}),before=copy(h.db.v12.qualifications);assert.equal(await h.save(),false);assert.deepEqual(h.db.v12.qualifications,before);assert.equal(h.events.includes('close'),false);assert(h.events.some(e=>/تعذر/.test(e)));
});
test('qualification save awaits durable native ACK and preserves stable ID',async()=>{
 const gate=deferred(),h=qualificationUi({native:true,committed:()=>gate.promise}),id=h.db.v12.qualifications[0].id,pending=h.save();await Promise.resolve();assert.equal(h.events.includes('close'),false);assert.equal(await h.save(),false);gate.resolve();assert.equal(await pending,true);assert.equal(h.db.v12.qualifications[0].id,id);assert.deepEqual(h.events,['save','close','refresh']);
});
test('qualification save failure keeps concurrent edits and unknown native ACK keeps the accepted edit',async()=>{
 const gate=deferred(),h=qualificationUi({save:()=>gate.promise}),pending=h.save();h.db.v12.qualifications[0].name='Synthetic concurrent name';gate.resolve(false);await pending;assert.equal(h.db.v12.qualifications[0].name,'Synthetic concurrent name');
 const unknown=qualificationUi({native:true,committed:()=>Promise.reject(Error('Synthetic missing ACK'))});assert.equal(await unknown.save(),false);assert.equal(unknown.db.v12.qualifications[0].name,'Synthetic revised qualification');assert.equal(unknown.events.includes('close'),false);
});
test('unconfirmed new qualification retries its original stable ID without duplicate definitions',async()=>{
 let attempts=0;const h=qualificationUi({native:true,committed:()=>++attempts===1?Promise.reject(Error('Synthetic missing ACK')):Promise.resolve()});
 assert.equal(await h.save(''),false);const added=h.db.v12.qualifications[1];assert.equal(added.id,'NEW-QUAL509');assert.equal(await h.save(''),true);assert.equal(h.db.v12.qualifications.length,2);assert.equal(h.db.v12.qualifications[1],added);
});
test('qualification validation rejects empty, duplicate and control-character names without saving',async()=>{
 for(const name of ['', 'Synthetic qualification', 'Synthetic\u0001name']){const h=qualificationUi();h.elements.v12QualName.value=name;assert.equal(await h.save(''),false);assert.equal(h.events.includes('save'),false);assert.equal(h.db.v12.qualifications.length,1);}
});
