'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = process.env.ATTACHMENT_SOURCE_DIR || path.resolve(__dirname, '../../Resources/Raw');
const core = require(path.join(root, 'student-attachments292-core.js'));
const source = fs.readFileSync(process.env.ATTACHMENT_UI_FILE || path.join(root, 'student-attachments292.js'), 'utf8');
const pdf = {name:'certificate.pdf',mime:'application/pdf',size:9,data:'data:application/pdf;base64,'+Buffer.from('%PDF-test').toString('base64')};
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(options={}) {
  const handlers={},nodes={},toasts=[],refreshes=[],saveCalls=[],commits=[];
  function node(id,value=''){return nodes[id]={id,value,checked:true,dataset:{},children:[],textContent:'',disabled:false,appendChild(child){this.children.push(child);return child;},click(){},insertAdjacentHTML(){},closest(){return this;}};}
  for(const id of ['att292Error','att292Type','att292Expiry','att292RelatedType','att292RelatedId','att292File','cfg_attMaxFile','cfg_attMaxStudent','cfg_attCompress'])node(id);
  nodes.att292Type.value='birthCertificate';nodes.cfg_attMaxFile.value='5';nodes.cfg_attMaxStudent.value='20';
  let ack=()=>Promise.resolve(true),save=()=>true;
  const db=options.db||{settings:{academicYearId:'Y1',schoolCode:'SCH-TEST',attachmentSettings292:{transferPolicy748:'automatic'}},students:[{id:'S1',name:'Synthetic student',classId:'C1'}],guardians:[],studentAttachments292:[],v12:{operationLedger:[]}};
  const user=options.user||{id:'A1',username:'admin',role:'admin',active:true};
  const document={getElementById:id=>nodes[id]||null,querySelector:s=>s==='.cfg-section-error'?nodes.att292Error:null,querySelectorAll:s=>s==='[data-att292-mime]:checked'?[{dataset:{att292Mime:'application/pdf'}}]:s==='[data-att292-type]'?[{querySelector:sel=>{const field=sel.match(/="([^"]+)"/)[1];return {value:field==='id'?'birthCertificate':field==='label'?'Synthetic certificate':'student',checked:['requiresReview','critical','active'].includes(field)};}}]:[],createElement:()=>node('created'+Object.keys(nodes).length),addEventListener:(event,fn)=>handlers[event]=fn};
  const window={db,currentUser:user,__schoolUiGeneration313:1,__schoolNativeHost:options.native!==false,SchoolStudentAttachments292:core,SchoolAttachmentCompression326:{prepareData:async out=>out,prepareFile:async file=>file},SchoolOfflineData:{committed:()=>{commits.push(true);return ack();}},saveDb:label=>{saveCalls.push(label);return save();},toast:message=>toasts.push(message),prompt:()=> 'Synthetic reason',v11OpenStudentProfile:(id,tab)=>refreshes.push({id,tab}),SchoolBack:{enter(){}},setContent(){},schoolAppNavigate(){},SchoolStudentFiles:options.legacy||{}};
  const sandbox={window,document,console,Date,JSON,Array,Object,String,Number,Boolean,Math,Promise,Set,Map,Error,URL,Blob,AbortController,setTimeout:options.timer||(options.realTimers?setTimeout:()=>0),atob:value=>Buffer.from(value,'base64').toString('binary')};vm.createContext(sandbox);vm.runInContext(source,sandbox);
  async function click(action,fields={},button){button=button||{dataset:{att292:action,...fields},disabled:false,closest(){return this;}};await handlers.click({target:button,preventDefault(){}});return button;}
  async function select(file=pdf,replace=''){await click(replace?'replace':'pick',replace?{id:replace}:{student:'S1'});const req=window.__schoolAttachmentRequest;if(!req)return;return window.SchoolStudentFiles.picked({requestId:req.id,...file});}
  return {node,window,document,db,user,handlers,nodes,toasts,refreshes,saveCalls,commits,click,select,setAck:fn=>ack=fn,setSave:fn=>save=fn};
}
function add(h){return core.create(h.db,h.user,{studentId:'S1',typeId:'birthCertificate'},pdf,'2026-10-29T00:00:00Z');}
function ids(h){return JSON.stringify({attachments:h.db.studentAttachments292.map(r=>r.id),audits:h.db.v12.operationLedger.map(r=>r.id)});}

test('opening documents is read-only and offers explicit legacy import to an authorized user',()=>{const h=harness();h.db.students[0].documents=[{name:pdf.name,mime:pdf.mime,data:pdf.data}];delete h.db.studentAttachments292;delete h.db.v12;const before=JSON.stringify(h.db);const html=h.window.SchoolStudentFiles.renderTab('S1');assert.equal(JSON.stringify(h.db),before);assert.match(html,/data-att292="migrate"/);assert.equal(h.saveCalls.length,0);});
test('parent view does not offer legacy migration or editing',()=>{const h=harness({user:{id:'P1',role:'parent',studentId:'S1',active:true}});h.db.students[0].documents=[{name:pdf.name,mime:pdf.mime,data:pdf.data}];const before=JSON.stringify(h.db);const html=h.window.SchoolStudentFiles.renderTab('S1');assert.doesNotMatch(html,/data-att292="migrate"|data-att292="pick"/);assert.equal(JSON.stringify(h.db),before);});
test('native create waits for durable confirmation before success or navigation',async()=>{const h=harness(),a=deferred();h.setAck(()=>a.promise);const work=h.select();await tick();assert.equal(h.db.studentAttachments292.length,1);assert.equal(h.toasts.length,0);assert.equal(h.refreshes.length,0);a.resolve(true);await work;assert.equal(h.refreshes.length,1);assert.equal(h.toasts.length,1);});
for(const mode of ['false','promise-false','throw','ack-rejection','ack-false'])test('failed '+mode+' preserves stable mutation IDs and retry does not create another audit',async()=>{const h=harness();if(mode==='false')h.setSave(()=>false);if(mode==='promise-false')h.setSave(()=>Promise.resolve(false));if(mode==='throw')h.setSave(()=>{throw Error('synthetic save error');});if(mode==='ack-rejection')h.setAck(()=>Promise.reject(Error('synthetic native error')));if(mode==='ack-false')h.setAck(()=>Promise.resolve(false));await h.select();assert.equal(h.refreshes.length,0);assert.equal(h.db.studentAttachments292.length,1);assert.equal(h.db.v12.operationLedger.length,1);const before=ids(h);assert(h.nodes.att292Error.children.some(x=>x.dataset.att292==='retry-save'));h.setSave(()=>true);h.setAck(()=>Promise.resolve(true));await h.click('retry-save');assert.equal(ids(h),before);assert.equal(h.refreshes.length,1);assert.equal(h.saveCalls.length,2);});
for(const kind of ['db','user','year','school','generation'])test('pending confirmation cannot update or restore into changed '+kind+' context',async()=>{const h=harness(),a=deferred();h.setAck(()=>a.promise);const work=h.select();await tick();const old=h.window.db;if(kind==='db')h.window.db={settings:{schoolCode:'SCH-OTHER'},students:[],marker:true};if(kind==='user')h.window.currentUser={...h.user};if(kind==='year')h.db.settings.academicYearId='Y2';if(kind==='school')h.db.settings.schoolCode='SCH-OTHER';if(kind==='generation')h.window.__schoolUiGeneration313++;const now=JSON.stringify(h.window.db);a.reject(Error('late rejection'));await work;assert.equal(JSON.stringify(h.window.db),now);assert.equal(h.refreshes.length,0);assert.equal(h.toasts.length,0);assert.equal(old.studentAttachments292.length,1);assert.equal(h.nodes.att292Error.textContent,'');});
test('native acknowledgement service missing stops before mutation',async()=>{const h=harness();delete h.window.SchoolOfflineData;await h.select();assert.equal(h.db.studentAttachments292.length,0);assert.equal(h.db.v12.operationLedger.length,0);assert.equal(h.saveCalls.length,0);assert.match(h.nodes.att292Error.textContent,/تأكيد الحفظ/);});
test('invalid file restores pre-dispatch state and creates no save',async()=>{const h=harness();const before=JSON.stringify(h.db);await h.select({...pdf,data:'data:application/pdf;base64,ZmFrZQ=='});assert.equal(JSON.stringify(h.db),before);assert.equal(h.saveCalls.length,0);});
test('retrying replacement keeps exactly one new version and retained predecessor',async()=>{const h=harness(),old=add(h);h.setAck(()=>Promise.reject(Error('native unavailable')));await h.select(pdf,old.id);assert.equal(h.db.studentAttachments292.length,2);assert.equal(old.current,false);const before=ids(h);h.setAck(()=>Promise.resolve());await h.click('retry-save');assert.equal(ids(h),before);assert.equal(h.db.studentAttachments292[1].version,2);assert.equal(h.db.studentAttachments292[1].replacesId,old.id);});
for(const action of ['approve','reject','needs_update','delete'])test(action+' waits for acknowledgement and retry keeps one action audit',async()=>{const h=harness(),row=add(h),a=deferred();h.setAck(()=>a.promise);const work=h.click(action,{id:row.id});await tick();assert.equal(h.refreshes.length,0);assert.equal(h.db.v12.operationLedger.length,2);const before=ids(h);a.reject(Error('lost confirmation'));await work;h.setAck(()=>Promise.resolve());await h.click('retry-save');assert.equal(ids(h),before);assert.equal(h.refreshes.length,1);if(action==='delete')assert(row.deletedAt);});
test('explicit migration preserves source documents and is retry safe',async()=>{const h=harness();h.db.students[0].documents=[{name:pdf.name,mime:pdf.mime,data:pdf.data}];const originals=JSON.stringify(h.db.students);h.setSave(()=>false);await h.click('migrate',{student:'S1'});assert.equal(h.db.studentAttachments292.length,1);const before=ids(h);assert.equal(JSON.stringify(h.db.students),originals);h.setSave(()=>true);await h.click('retry-save');assert.equal(ids(h),before);await h.click('migrate',{student:'S1'});assert.equal(ids(h),before);assert.equal(h.saveCalls.length,2);});
test('opening or explicit legacy import cannot resurrect a deleted managed file',async()=>{const h=harness();h.db.students[0].documents=[{name:pdf.name,mime:pdf.mime,data:pdf.data}];await h.click('migrate',{student:'S1'});const row=h.db.studentAttachments292[0];await h.click('delete',{id:row.id});const before=JSON.stringify(h.db);h.window.SchoolStudentFiles.renderTab('S1');await h.click('migrate',{student:'S1'});assert.equal(JSON.stringify(h.db),before);assert.equal(h.db.studentAttachments292.length,1);});
test('unauthorized legacy import is rejected without saving',async()=>{const h=harness({user:{id:'P1',role:'parent',studentId:'S1',active:true}});h.db.students[0].documents=[{name:pdf.name,mime:pdf.mime,data:pdf.data}];const before=JSON.stringify(h.db);await h.click('migrate',{student:'S1'});assert.equal(JSON.stringify(h.db),before);assert.equal(h.saveCalls.length,0);});
test('settings wait for acknowledgement and unchanged retry keeps audit identity',async()=>{const h=harness(),a=deferred();h.setAck(()=>a.promise);const work=h.window.SchoolStudentFiles.saveSettings();await tick();assert.equal(h.db.v12.operationLedger.length,1);const before=ids(h);a.reject(Error('settings save failed'));await assert.rejects(work,/settings save failed/);h.setAck(()=>Promise.resolve());assert.equal(await h.window.SchoolStudentFiles.saveSettings(),true);assert.equal(ids(h),before);assert.equal(h.saveCalls.length,2);});
test('editing settings after failed save confirms prior intent then commits the new intent once',async()=>{const h=harness();h.setSave(()=>false);await assert.rejects(h.window.SchoolStudentFiles.saveSettings());h.nodes.cfg_attMaxFile.value='4';h.setSave(()=>true);await h.window.SchoolStudentFiles.saveSettings();assert.equal(h.db.settings.attachmentSettings292.maxFileBytes,4*1048576);assert.equal(h.db.v12.operationLedger.length,2);assert.equal(h.saveCalls.length,3);});
test('revoked permissions prevent retrying a pending action',async()=>{const user={id:'E1',role:'employee',active:true,permissionsV1393T:{students:{view:true,add:true,edit:true,approve:true,delete:true}}};const h=harness({user});h.setSave(()=>false);await h.select();assert.equal(h.db.studentAttachments292.length,1);user.permissionsV1393T.students.add=false;h.setSave(()=>true);await h.click('retry-save');assert.equal(h.saveCalls.length,1);assert.equal(h.refreshes.length,0);assert.match(h.nodes.att292Error.textContent,/صلاحية/);});
test('picker rejects a new user object with the same identifier',async()=>{const h=harness();await h.click('pick',{student:'S1'});const req=h.window.__schoolAttachmentRequest;h.window.currentUser={...h.user};assert.equal(h.window.SchoolStudentFiles.canPick(),false);await h.window.SchoolStudentFiles.picked({requestId:req.id,...pdf});assert.equal(h.saveCalls.length,0);assert.equal(h.db.studentAttachments292.length,0);});
test('wrong picker response and cancelled picker make no changes',async()=>{const h=harness();await h.click('pick',{student:'S1'});const req=h.window.__schoolAttachmentRequest;await h.window.SchoolStudentFiles.picked({requestId:'different',...pdf});await h.window.SchoolStudentFiles.picked({requestId:req.id,cancelled:true});assert.equal(h.saveCalls.length,0);assert.equal(h.db.studentAttachments292.length,0);assert.equal(h.window.__schoolAttachmentRequest,null);});
test('second file selection cannot create a new record while a failed mutation is pending',async()=>{const h=harness();h.setSave(()=>false);await h.select();const before=ids(h);await h.click('pick',{student:'S1'});assert.equal(ids(h),before);assert.equal(h.window.__schoolAttachmentRequest,null);assert.equal(h.saveCalls.length,1);});
test('browser save promise is awaited and does not require native host acknowledgement',async()=>{const h=harness({native:false}),a=deferred();h.setSave(()=>a.promise);h.setAck(()=>{throw Error('native callback should not be used');});await h.click('pick',{student:'S1'});h.handlers.change({target:{id:'att292File',files:[pdf],value:'selected'}});await tick();assert.equal(h.db.studentAttachments292.length,1);assert.equal(h.refreshes.length,0);a.resolve();await tick();assert.equal(h.refreshes.length,1);assert.equal(h.commits.length,0);});

 test('local validation rollback does not leave a phantom attachment retry',async()=>{const h=harness(),row=add(h),error=Object.assign(Error('synthetic local guard rejected'),{localValidation512:true});h.window.SchoolLocalValidation512={ownsRollback529:(e,d)=>e===error&&d===h.db};const before=structuredClone(h.db.studentAttachments292),ledger=structuredClone(h.db.v12.operationLedger);h.setSave(()=>{h.db.studentAttachments292=structuredClone(before);h.db.v12.operationLedger=structuredClone(ledger);throw error;});await h.click('delete',{id:row.id});assert.equal(h.db.studentAttachments292[0].deletedAt,undefined);assert(!h.nodes.att292Error.children.some(x=>x.dataset.att292==='retry-save'));h.setSave(()=>true);await h.click('delete',{id:row.id});assert(h.db.studentAttachments292[0].deletedAt);assert.equal(h.db.v12.operationLedger.length,ledger.length+1);});

 test('bulk import saves four independent files with one checkpoint and four audits',async()=>{const h=harness({native:false,realTimers:true});h.db.students=Array.from({length:5},(_,i)=>({id:'S'+(i+1),studentNo:'N'+(i+1),name:'Synthetic '+i,classId:'C1'}));for(const id of ['att597Panel','att597Type','att597Run','att597Rows','att597Status','att597Files',...Array.from({length:5},(_,i)=>'att597Row'+i)])h.node(id);h.nodes.att597Type.value='birthCertificate';await h.click('bulk-pick');h.handlers.change({target:{id:'att597Files',files:h.db.students.map(s=>({...pdf,name:s.studentNo+'.pdf',type:pdf.mime})),value:'selected'}});await h.click('bulk-run');assert.equal(h.db.studentAttachments292.length,5);assert.equal(h.db.v12.operationLedger.length,5);assert.equal(h.saveCalls.length,2);assert.match(h.nodes.att597Status.textContent,/محفوظ 5/);});

function reviewHarness(options={}) {
  const h = harness({realTimers:true,...options});
  h.window.confirm = () => true;
  for (const id of ['att292ReviewPanel', 'att292StudentPanel', 'att292ReviewStatus']) h.node(id);
  h.db.classes = [{id:'C1',branchId:'B1',gradeLevelId:'G1',section:'أ'}, {id:'C2',branchId:'B2',gradeLevelId:'G2',section:'ب'}];
  h.db.students.push({id:'S2',name:'Other section',classId:'C2'});
  const first=add(h);
  const second=core.create(h.db,h.user,{studentId:'S2',typeId:'birthCertificate'},pdf,'2026-10-29T00:00:00Z');
  const filter=(name,value)=>h.handlers.change({target:{dataset:{att292Filter:name},value}});
  return {h,first,second,filter};
}

test('filtered approval applies only to eligible documents in the selected branch',async()=>{
  const {h,first,second,filter}=reviewHarness();
  await h.click('review-open');
  assert.match(h.nodes.att292ReviewPanel.innerHTML,/Other section/);
  filter('branch','B1');
  assert.doesNotMatch(h.nodes.att292ReviewPanel.innerHTML,/Other section/);
  await h.click('review-approve-all');
  assert.equal(first.status,'approved');
  assert.equal(second.status,'pending_review');
  assert.equal(h.saveCalls.length,1);
});

test('selected documents require a rejection reason and retry preserves the original audit',async()=>{
  const {h,first,second,filter}=reviewHarness();
  await h.click('review-open');
  filter('section','C2');
  await h.click('review-select');
  h.window.prompt=()=>'';
  await h.click('review-reject');
  assert.equal(h.saveCalls.length,0);
  h.window.prompt=()=> 'Missing reverse side';
  h.setSave(()=>false);
  await h.click('review-reject');
  const before=ids(h);
  assert.equal(first.status,'pending_review');
  assert.equal(second.status,'rejected');
  assert.equal(second.reviewReason,'Missing reverse side');
  h.setSave(()=>true);
  await h.click('retry-save');
  assert.equal(ids(h),before);
  assert.equal(h.saveCalls.length,2);
});


test('645: selecting a document updates only the counter and keeps the existing table',async()=>{
  const {h,first}=reviewHarness();await h.click('review-open');const count=h.node('att292SelectedCount645'),panel=h.nodes.att292ReviewPanel,html=panel.innerHTML;
  h.handlers.change({target:{dataset:{att292Select:first.id},checked:true}});assert.equal(count.textContent,'1');assert.equal(panel.innerHTML,html);
  h.handlers.change({target:{dataset:{att292Select:first.id},checked:false}});assert.equal(count.textContent,'0');assert.equal(panel.innerHTML,html);assert.equal(h.saveCalls.length,0);
});
test('645: bounded lookup preserves first match and fresh authority during review',()=>{
  const {h,first,second}=reviewHarness();const lookup=core.reviewLookup645(h.db,[second.id,first.id,'missing']);assert.equal(lookup(first.id),first);assert.equal(lookup('missing'),undefined);
  core.reviewMany645(h.db,h.user,[first.id,second.id],'approved','','2026-10-30T00:00:00Z');assert.equal(first.status,'approved');assert.equal(second.status,'approved');assert.equal(h.db.v12.operationLedger.length,4);
  assert.throws(()=>core.reviewMany645(h.db,{...h.user,active:false},[first.id],'rejected','Synthetic reason'),/صلاحية/);
});

test('656 native document approval yields before mutation and rechecks session',async()=>{
  let resume;
  const {h,first,second}=reviewHarness({timer:fn=>{resume=fn;return 1;}});
  await h.click('review-open');
  const work=h.click('review-approve-all');
  await tick();
  assert.equal(typeof resume,'function');
  assert.match(h.nodes.att292ReviewStatus.textContent,/جارٍ التحقق والحفظ المحلي/);
  assert.equal(first.status,'pending_review');
  assert.equal(second.status,'pending_review');
  assert.equal(h.saveCalls.length,0);
  h.window.currentUser={...h.user};
  resume();
  await work;
  assert.equal(first.status,'pending_review');
  assert.equal(second.status,'pending_review');
  assert.equal(h.saveCalls.length,0);
});
test('656 native approval of 105 documents keeps bounded durable groups and independent audits',async()=>{
  const {h}=reviewHarness();
  for(let i=3;i<=105;i++){
    const id='S'+i;
    h.db.students.push({id,name:'Synthetic '+i,classId:'C1'});
    core.create(h.db,h.user,{studentId:id,typeId:'birthCertificate'},pdf,'2026-10-29T00:00:00Z');
  }
  const originals=h.db.studentAttachments292.map(row=>({id:row.id,data:row.data}));
  const audits=h.db.v12.operationLedger.length;
  await h.click('review-open');
  await h.click('review-approve-all');
  assert.equal(h.db.studentAttachments292.length,105);
  assert.ok(h.db.studentAttachments292.every(row=>row.status==='approved'));
  assert.deepEqual(h.db.studentAttachments292.map(row=>({id:row.id,data:row.data})),originals);
  assert.equal(h.saveCalls.length,7);
  assert.equal(h.commits.length,7);
  assert.equal(h.db.v12.operationLedger.length,audits+105);
});

test('657 bulk retry confirms the original batch and resumes without false failures or duplicate audits',async()=>{
  const h=harness({native:false,realTimers:true});
  h.db.students=Array.from({length:9},(_,i)=>({id:'S'+(i+1),studentNo:'N'+(i+1),name:'Synthetic '+i,classId:'C1'}));
  for(const id of ['att597Panel','att597Type','att597Run','att597Rows','att597Status','att597Files',...Array.from({length:9},(_,i)=>'att597Row'+i)])h.node(id);
  h.nodes.att597Type.value='birthCertificate';
  await h.click('bulk-pick');
  h.handlers.change({target:{id:'att597Files',files:h.db.students.map(s=>({...pdf,name:s.studentNo+'.pdf',type:pdf.mime})),value:'selected'}});
  h.setSave(()=>false);
  await h.click('bulk-run');
  assert.equal(h.db.studentAttachments292.length,4);
  assert.equal(h.db.v12.operationLedger.length,4);
  assert.equal(h.nodes.att597Run.disabled,true);
  const original=ids(h);
  h.setSave(()=>true);
  await h.click('retry-save');
  assert.equal(ids(h),original);
  assert.equal(h.refreshes.length,0);
  assert.equal(h.nodes.att597Run.disabled,false);
  assert.match(h.nodes.att597Status.textContent,/محفوظ 4، تعذر 0، متبقٍ 5/);
  await h.click('bulk-run');
  assert.equal(h.db.studentAttachments292.length,9);
  assert.equal(h.db.v12.operationLedger.length,9);
  assert.equal(new Set(h.db.studentAttachments292.map(r=>r.id)).size,9);
  assert.equal(h.saveCalls.length,4);
  assert.match(h.nodes.att597Status.textContent,/محفوظ 9، تعذر 0، متبقٍ 0/);
  assert.equal(h.nodes.att597Run.disabled,true);
});
test('657 last partial batch failure is counted only after the same save succeeds',async()=>{
  const h=harness({native:false,realTimers:true});
  h.db.students=Array.from({length:2},(_,i)=>({id:'S'+(i+1),studentNo:'N'+(i+1),name:'Synthetic '+i,classId:'C1'}));
  for(const id of ['att597Panel','att597Type','att597Run','att597Rows','att597Status','att597Files','att597Row0','att597Row1'])h.node(id);
  h.nodes.att597Type.value='birthCertificate';await h.click('bulk-pick');
  h.handlers.change({target:{id:'att597Files',files:h.db.students.map(s=>({...pdf,name:s.studentNo+'.pdf',type:pdf.mime})),value:'selected'}});
  h.setSave(()=>false);await h.click('bulk-run');const before=ids(h);
  await h.click('retry-save');assert.equal(ids(h),before);assert.equal(h.nodes.att597Run.disabled,true);
  h.setSave(()=>true);await h.click('retry-save');assert.equal(ids(h),before);
  assert.match(h.nodes.att597Status.textContent,/محفوظ 2، تعذر 0، متبقٍ 0/);assert.equal(h.nodes.att597Run.disabled,true);
});

test('a mid-review failure restores the same live rows and audit array before saving', async () => {
  const {h, first, second} = reviewHarness();
  const before = structuredClone(h.db.studentAttachments292);
  const ledger = h.db.v12.operationLedger;
  const count = ledger.length;
  h.window.SchoolStudentAttachments292 = {
    ...core,
    reviewMany645(db,user,ids,decision,reason) {
      core.review(db,user,ids[0],decision,reason);
      throw Error('Synthetic failure in second document');
    }
  };
  await h.click('review-open');
  await h.click('review-approve-all');
  assert.equal(h.saveCalls.length,0);
  assert.deepEqual(h.db.studentAttachments292,before);
  assert.equal(h.db.studentAttachments292[0],first);
  assert.equal(h.db.studentAttachments292[1],second);
  assert.equal(h.db.v12.operationLedger,ledger);
  assert.equal(ledger.length,count);
});

test('Windows uses selected files and confirms each four-file group through the native save',async()=>{
 const h=harness({realTimers:true});
 h.window.__schoolDesktopHost=true;
 h.window.schoolAppNavigate=()=>assert.fail('Windows must not request the attachment byte bridge');
 h.db.students=Array.from({length:8},(_,i)=>({id:'S'+i,studentNo:'N'+i,classId:'C1'}));
 for(const id of ['att597Panel','att597Type','att597Run','att597Rows','att597Status','att597Files'])h.node(id);
 h.nodes.att597Type.value='birthCertificate';
 let opened=false;h.nodes.att597Files.click=()=>{opened=true;};
 await h.click('bulk-pick');assert.equal(opened,true);
 const files=h.db.students.map(s=>({...pdf,name:s.studentNo+'.pdf',type:pdf.mime}));
 h.handlers.change({target:{id:'att597Files',files,value:'selected'}});
 await h.click('bulk-run');
 assert.equal(h.saveCalls.length,2);assert.equal(h.commits.length,2);
 assert.equal(h.db.studentAttachments292.length,8);assert.equal(h.db.v12.operationLedger.length,8);
 assert.match(h.nodes.att597Status.textContent,/محفوظ 8/);
});

test('manual attachment scope stays private through local reopen and releases one class before the whole school',async()=>{
  const h=harness({realTimers:true}), delta=require('../../Resources/Raw/operation-delta250.js');
  delete h.db.settings.attachmentSettings292;
  h.db.classes=[{id:'C1',name:'أ'},{id:'C2',name:'ب'}];
  h.db.students.push({id:'S2',classId:'C2',name:'Second'});
  const before=structuredClone(delta.uploadSnapshot346(h.db));
  await h.select();
  await h.click('pick',{student:'S2'});
  await h.window.SchoolStudentFiles.picked({requestId:h.window.__schoolAttachmentRequest.id,...pdf});
  assert.equal(h.db._localSyncV2.attachmentDrafts748.length,2);
  assert.deepEqual(delta.uploadSnapshot346(h.db),before);
  const reopened=harness({db:JSON.parse(JSON.stringify(h.db)),realTimers:true});
  const draft=reopened.db._localSyncV2.attachmentDrafts748[0].row;
  await reopened.click('view',{id:draft.id});
  assert.equal(reopened.window.__schoolAttachmentOpen.data,pdf.data);
  assert.equal(reopened.window.SchoolStudentFiles.canOpen(),true);
  const parent=harness({db:reopened.db,user:{id:'P1',role:'parent',studentId:'S1',active:true}});
  assert.doesNotMatch(parent.window.SchoolStudentFiles.renderTab('S1'),/محفوظ على هذا الجهاز/);
  const release=async scope=>{reopened.node('att748Class',scope);reopened.node('att748Result');await reopened.click('release-files');};
  await release('C1');
  assert.deepEqual(reopened.db.studentAttachments292.map(row=>row.studentId),['S1']);
  assert.equal(reopened.db._localSyncV2.attachmentDrafts748.length,1);
  assert.equal(reopened.db.v12.operationLedger.length,1);
  await release('C1');assert.equal(reopened.db.v12.operationLedger.length,1);
  await release('*');assert.equal(reopened.db.studentAttachments292.length,2);
  assert.equal(reopened.db.v12.operationLedger.length,2);
  assert.deepEqual(Object.keys(reopened.db._localSyncV2.attachmentFiles748),[]);
});
test('rejected transfer retains the draft and content on this device',async()=>{
  const h=harness({realTimers:true});delete h.db.settings.attachmentSettings292;
  await h.select();h.db.settings.academicYearId='changed-year';
  h.node('att748Class','*');h.node('att748Result');await h.click('release-files');
  assert.equal(h.db.studentAttachments292.length,0);assert.equal(h.db._localSyncV2.attachmentDrafts748.length,1);
  assert.equal(Object.values(h.db._localSyncV2.attachmentFiles748)[0],pdf.data);
});
