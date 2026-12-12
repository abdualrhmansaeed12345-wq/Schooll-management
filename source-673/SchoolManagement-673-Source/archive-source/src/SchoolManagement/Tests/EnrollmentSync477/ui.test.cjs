'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.SCHOOL_TEST_ROOT||path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const R=require(path.join(raw,'online-registration-core.js')),Q=require(path.join(root,'Tests/Sync445/year-fixture.cjs'));
const clone=structuredClone,deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};};
function fixture(school='SCH-ENROLL477-A'){
 const db=Q.fixture();db.settings.schoolCode=school;db.v12.tenant.schoolId=school;
 db.users.push({id:'PAR477',username:'synthetic-parent477',name:'Synthetic parent477',role:'parent',guardianId:'G477',active:true});
 db.students.forEach(s=>s.guardianId='G477');db.guardians=[{id:'G477',name:'Synthetic guardian477',active:true}];
 db.classes.push(...db.classes.map(c=>({...c,id:'N-'+c.id,yearId:2,copiedFromClassId:c.id})));
 R.init(db);R.savePeriod(db,db.users[0],{yearId:2,previousYearId:1,start:'2026-01-01',end:'2029-12-31',open:true,minimumPayment:0,termPolicies:{first:true,second:true},fees:[{id:'F477',name:'Synthetic next-year tuition',amount:1000}],promotionClassMap:{C1:'C2'}});
 return db;
}
function environment(db=fixture(),options={}){
 const notices=[],renders=[],errors={textContent:''},listeners={};
 const document={readyState:'loading',addEventListener:(name,fn)=>(listeners[name]??=[]).push(fn),getElementById:id=>id==='or275SettingsError'||id==='or275ParentError'?errors:null,querySelector:()=>null,querySelectorAll:()=>[]};
 class FormData477{constructor(form){this.values=form.values||{}}get(key){return this.values[key]??null}getAll(key){const value=this.get(key);return Array.isArray(value)?value:value==null?[]:[value]}keys(){return Object.keys(this.values).values()}}
 const w={db,currentUser:db.users[0],__workspaceEpoch:'EN477-A',__schoolNativeHost:!!options.native,SchoolOnlineRegistration:R,SchoolPortalCore:require(path.join(raw,'portal-core.js')),SchoolErpCore:require(path.join(raw,'erp-core.js')),SchoolFinancialYear326:require(path.join(raw,'financial-year326-core.js')),SchoolAcademicStructure292Core:require(path.join(raw,'academic-structure292-core.js')),SchoolLocalCheckpoint403:require(path.join(raw,'local-checkpoint403.js')),SchoolOfflineData:options.noCommit?undefined:{committed:async()=>true},saveDb:options.save||(()=>true),confirm:()=>true,prompt:()=> 'Synthetic rejection reason477',SchoolPortal:{notify:s=>notices.push(s),selectedStudentId:()=> 'S1'},SchoolPortalTabs:{refresh:()=>renders.push('family')},SchoolAutoSync:{saved:()=>{}},setContent:(title,html)=>renders.push({title,html}),crypto:require('node:crypto').webcrypto};
 w.SchoolPortalProofStore276={enqueue:async()=>true};
 const context=vm.createContext({window:w,document,FormData:FormData477,crypto:w.crypto,console,setTimeout:()=>0,clearTimeout:()=>{},queueMicrotask,structuredClone,TextEncoder,TextDecoder,Uint8Array,Map,Set,Date});
 // Expose private handlers only inside this VM. The actual production source
 // and DOM bindings stay unchanged; tests exercise real business operations.
 const source=fs.readFileSync(path.join(raw,'online-registration-ui275.js'),'utf8').replace('})(window,document);','w.__qa477={decide,saveSettings,submitParent,persistRequest,cancelParentRegistration,cancelParentPayment,state};\n})(window,document);');
 vm.runInContext(source,context,{filename:'online-registration-ui275.js'});
 return{w,qa:w.__qa477,document,notices,renders,errors,db};
}
function policyForm(){return{id:'or275Policy',values:{yearId:2,previousYearId:1,start:'2026-02-01',end:'2029-12-31',minimumPayment:'20',open:'on',termFirst:'on',termSecond:'on'},querySelectorAll:()=>[],querySelector:()=>({disabled:false})};}
function pending(h){h.db.v12.registrationRequests.push({id:'REG-REJECT477-1',studentId:'S1',yearId:2,classId:'N-C2',userId:'PAR477',status:'pending',paidAmount:0});}
function parentForm(){const button={disabled:false};return{id:'or275Registration',dataset:{expectedClass403:'N-C2'},values:{paidAmount:'0',entryTerm:'first'},querySelector:()=>button};}
test('settings displays the same active latest period as the registration quote',()=>{
 const h=environment(),active=R.period(h.db,2);active.minimumPayment=75;
 h.db.v12.registrationPeriods.unshift({...clone(active),id:'OLD477',active:false,minimumPayment:25,updatedAt:'2020-01-01T00:00:00Z'});
 h.qa.state.policyYearId=2;h.w.SchoolOnlineRegistrationUI275.showSettings();
 assert.match(h.renders.at(-1).html,/name="minimumPayment"[^>]*value="75"/);
});
test('rejected synchronous persistence restores the real rejection and its audit/notifications',async()=>{
 const h=environment(fixture(),{save:()=>false});pending(h);const before=JSON.stringify(h.db);
 await assert.rejects(h.qa.decide('registration','REG-REJECT477-1',false));
 assert.equal(JSON.stringify(h.db),before);assert.equal(h.notices.length,0);
});
test('settings completion from a departed workspace never replaces new workspace arrays',async()=>{
 const pendingSave=deferred(),h=environment(fixture(),{save:()=>pendingSave.promise});const result=h.qa.saveSettings(policyForm());
 const second=fixture('SCH-ENROLL477-B'),before=JSON.stringify(second);h.w.db=second;h.w.currentUser=second.users[0];h.w.__workspaceEpoch='EN477-B';
 pendingSave.reject(Error('Synthetic persistence acknowledgement lost'));await result;
 assert.equal(JSON.stringify(second),before);assert.equal(h.renders.length,0);assert.equal(h.notices.length,0);
});
test('uncertain asynchronous settings save preserves the accepted operation and concurrent edits',async()=>{
 const pendingSave=deferred(),h=environment(fixture(),{save:()=>pendingSave.promise});const result=h.qa.saveSettings(policyForm());
 h.db.users.push({id:'CONCURRENT477',name:'Synthetic independent edit',role:'employee'});h.db.v12.notifications.push({id:'NOTICE-CONCURRENT477'});
 pendingSave.reject(Error('Synthetic persistence acknowledgement lost'));await result;
 assert.equal(R.period(h.db,2).minimumPayment,20);assert.ok(h.db.users.some(u=>u.id==='CONCURRENT477'));assert.ok(h.db.v12.notifications.some(n=>n.id==='NOTICE-CONCURRENT477'));
 assert.equal(h.notices.length,0);assert.match(h.errors.textContent,/تأكيد|مؤكد|محسوم/);
});
test('native decision without a local commit service cannot announce success',async()=>{
 const h=environment(fixture(),{native:true,noCommit:true});pending(h);
 await assert.rejects(h.qa.decide('registration','REG-REJECT477-1',false));assert.equal(h.notices.length,0);assert.equal(h.db.v12.registrationRequests[0].status,'rejected');
});
test('delayed proof preparation cannot submit into a newly selected school or account',async()=>{
 const h=environment();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');h.qa.state.yearId=2;
 const form=parentForm(),work=h.qa.submitParent(form),second=fixture('SCH-ENROLL477-B'),before=JSON.stringify(second);
 h.w.db=second;h.w.currentUser=second.users.find(u=>u.id==='PAR477');h.w.__workspaceEpoch='EN477-B';await work;
 assert.equal(JSON.stringify(second),before);assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);
});
test('one failed proof enqueue removes only its own provisional request and notices',async()=>{
 const h=environment(),hold=deferred();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');h.w.SchoolPortalProofStore276.enqueue=()=>hold.promise;
 const work=h.qa.persistRequest('registration',{requestId:'REG-LOCAL477-1',studentId:'S1',yearId:2,selectedFeeIds:[],entryTerm:'first',paidAmount:0});
 h.db.v12.registrationRequests.push({id:'REG-INDEPENDENT477',status:'pending'});h.db.v12.notifications.push({id:'NOTICE-INDEPENDENT477'});
 hold.reject(Error('Synthetic unavailable proof storage'));await assert.rejects(work);
 assert.ok(!h.db.v12.registrationRequests.some(r=>r.id==='REG-LOCAL477-1'));assert.ok(h.db.v12.registrationRequests.some(r=>r.id==='REG-INDEPENDENT477'));assert.ok(h.db.v12.notifications.some(r=>r.id==='NOTICE-INDEPENDENT477'));
});
function paidApprovalFixture(){
 const path465=path.join(root,'artifacts/LastUpdate465/Registration/REGISTRATION_INSTALLMENTS465.json');
 if(fs.existsSync(path465))return clone(JSON.parse(fs.readFileSync(path465,'utf8')).fixtures.find(f=>f.name==='registration-paid-50000').input.before);
 // Source-only checkout. Build the same 100,000 / 50,000 bank scenario with the registration fixture.
 const db=require('../RegistrationSync510/cases.cjs').electronic({paid:500,siblingDiscount:0}).before;
 const r=db.v12.registrationRequests[0];
 r.id='REG-QA465';r.total=r.fees[0].amount=db.v12.registrationPeriods[0].fees[0].amount=100000;r.paidAmount=50000;
 return db;
}
test('rejected synchronous save rolls back actual approval, invoice, voucher and ledger together',async()=>{
 const h=environment(paidApprovalFixture(),{save:()=>false}),before=JSON.stringify(h.db);
 await assert.rejects(h.qa.decide('registration','REG-QA465',true));assert.equal(JSON.stringify(h.db),before);assert.equal(h.notices.length,0);
});
test('accepted paid approval waits for native persistence and then renders the original values',async()=>{
 const hold=deferred(),h=environment(paidApprovalFixture(),{native:true});let commits=0;h.w.SchoolOfflineData.committed=()=>{commits++;return hold.promise;};
 const work=h.qa.decide('registration','REG-QA465',true);await Promise.resolve();assert.equal(commits,1);assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);
 hold.resolve(true);await work;
 assert.equal(h.notices.length,1);assert.equal(h.renders.length,1);const invoice=h.db.invoices.find(i=>i.id==='INV-REG-QA465');assert.equal(invoice.total,100000);assert.equal(invoice.paid,50000);assert.equal(h.db.financialVouchers.filter(v=>v.id==='RV-REG-QA465').length,1);
});
test('negative native acknowledgement stays unconfirmed and cannot duplicate approved finance',async()=>{
 const h=environment(paidApprovalFixture(),{native:true});h.w.SchoolOfflineData.committed=async()=>false;
 await assert.rejects(h.qa.decide('registration','REG-QA465',true),e=>e.code==='LOCAL_SAVE_UNCONFIRMED');const after=JSON.stringify(h.db);
 assert.equal(h.notices.length,0);assert.equal(h.db.v12.registrationRequests.find(r=>r.id==='REG-QA465').status,'approved');
 await assert.rejects(h.qa.decide('registration','REG-QA465',true));assert.equal(JSON.stringify(h.db),after);
});
test('native completion cannot render or announce an old decision in a new school',async()=>{
 const hold=deferred(),h=environment(paidApprovalFixture(),{native:true});h.w.SchoolOfflineData.committed=()=>hold.promise;
 const work=h.qa.decide('registration','REG-QA465',true);await Promise.resolve();const second=fixture('SCH-ENROLL477-B'),before=JSON.stringify(second);h.w.db=second;h.w.currentUser=second.users[0];h.w.__workspaceEpoch='EN477-B';hold.resolve(true);await work;
 assert.equal(JSON.stringify(second),before);assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);
});
test('saving settings preserves the active period promotion map rather than an obsolete map',async()=>{
 const h=environment(),active=R.period(h.db,2);active.promotionClassMap={C1:'C2'};h.db.v12.registrationPeriods.unshift({...clone(active),id:'OLD-MAP477',active:false,promotionClassMap:{C1:'C1'},updatedAt:'2020-01-01T00:00:00Z'});
 await h.qa.saveSettings(policyForm());assert.deepEqual(R.period(h.db,2).promotionClassMap,{C1:'C2'});assert.equal(h.notices.length,1);
});
test('parent submission keeps its existing account, student, year and pending semantics offline',async()=>{
 const h=environment(),queued=[];h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');h.w.navigator={onLine:false};h.qa.state.yearId=2;h.w.SchoolPortalProofStore276.enqueue=async(type,payload)=>queued.push({type,payload:clone(payload)});
 await h.qa.submitParent(parentForm());assert.equal(queued.length,1);assert.equal(queued[0].type,'registration_request');const row=h.db.v12.registrationRequests.find(r=>r.id===queued[0].payload.requestId);
 assert.equal(row.status,'local_pending');assert.equal(row.studentId,'S1');assert.equal(row.yearId,2);assert.equal(row.userId,'PAR477');assert.equal(h.notices.length,1);assert.match(h.notices[0],/سيُرسل للخادم/);assert.equal(h.db.invoices.filter(i=>i.registrationRequestId===row.id).length,0);
});
test('an accepted pending request remains queued in its original school after session departure',async()=>{
 const h=environment(),hold=deferred();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');h.w.SchoolPortalProofStore276.enqueue=()=>hold.promise;
 const work=h.qa.persistRequest('registration',{requestId:'REG-ACCEPTED477',studentId:'S1',yearId:2,selectedFeeIds:[],entryTerm:'first',paidAmount:0}),second=fixture('SCH-ENROLL477-B'),before=JSON.stringify(second);h.w.db=second;h.w.currentUser=second.users.find(u=>u.id==='PAR477');h.w.__workspaceEpoch='EN477-B';
 hold.resolve(true);await assert.rejects(work,e=>e.code==='SESSION_CHANGED');assert.equal(JSON.stringify(second),before);assert.equal(h.db.v12.registrationRequests.find(r=>r.id==='REG-ACCEPTED477').status,'local_pending');
});
test('an idempotent request whose enqueue fails never removes the existing request',async()=>{
 const h=environment();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');const input={requestId:'REG-EXISTING477',studentId:'S1',yearId:2,selectedFeeIds:[],entryTerm:'first',paidAmount:0};const existing=R.submitRegistration(h.db,h.w.currentUser,input),before=JSON.stringify(h.db);
 h.w.SchoolPortalProofStore276.enqueue=async()=>{throw Error('Synthetic storage failure');};await assert.rejects(h.qa.persistRequest('registration',input));assert.equal(JSON.stringify(h.db),before);assert.equal(h.db.v12.registrationRequests.find(r=>r.id===input.requestId),existing);
});
test('local edit waits for proof storage but cannot replace a request in another session',{timeout:2000},async()=>{
 const h=environment(),hold=deferred(),entered=deferred();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');h.qa.state.yearId=2;const id='REG-EDITING477',input={requestId:id,studentId:'S1',yearId:2,selectedFeeIds:[],entryTerm:'first',paidAmount:0},editing=R.submitRegistration(h.db,h.w.currentUser,input),before=JSON.stringify(editing);h.qa.state.editRegistrationId=id;
 const proofKey=JSON.stringify([h.db.settings.schoolCode,h.w.currentUser.id])+'|registration|S1|2';h.qa.state.proofs.set(proofKey,{promise:Promise.resolve({proofId:'PROOF-SYNTHETIC477',proofData:'data:image/png;base64,SYNTHETIC'})});let writes=0,removes=0;
 h.w.SchoolPortal.pendingRegistration=()=>({payload:{proofStorageKey:'OLD-SYNTHETIC477'}});h.w.SchoolPortal.replacePendingRegistration=()=>writes++;h.w.SchoolPortalProofStore276.put=()=>{entered.resolve();return hold.promise;};h.w.SchoolPortalProofStore276.remove=async()=>removes++;
 const work=h.qa.submitParent(parentForm());await entered.promise;const second=fixture('SCH-ENROLL477-B'),secondBefore=JSON.stringify(second);h.w.db=second;h.w.currentUser=second.users.find(u=>u.id==='PAR477');h.w.__workspaceEpoch='EN477-B';hold.resolve(true);await work;
 assert.equal(writes,0);assert.equal(JSON.stringify(second),secondBefore);assert.equal(JSON.stringify(editing),before);assert.equal(removes,1);assert.equal(h.notices.length,0);
});
test('an asynchronous false save is unconfirmed, with no rollback of a concurrent change',async()=>{
 const hold=deferred(),h=environment(fixture(),{save:()=>hold.promise});pending(h);const work=h.qa.decide('registration','REG-REJECT477-1',false);h.db.settings.schoolPhone='Synthetic concurrent477';hold.resolve(false);
 await assert.rejects(work,e=>e.code==='LOCAL_SAVE_UNCONFIRMED');assert.equal(h.db.settings.schoolPhone,'Synthetic concurrent477');assert.equal(h.db.v12.registrationRequests.find(r=>r.id==='REG-REJECT477-1').status,'rejected');assert.equal(h.notices.length,0);
});

for(const kind of ['registration','payment'])test(kind+' cancellation cleanup cannot render into a new session',async()=>{
 const h=environment(),hold=deferred();h.w.currentUser=h.db.users.find(u=>u.id==='PAR477');const table=kind==='registration'?'registrationRequests':'onlinePaymentRequests',id='REQ-CANCEL477-'+kind;h.db.v12[table].push({id,userId:h.w.currentUser.id,studentId:'S1',yearId:2,invoiceId:'I445',status:'local_pending'});
 h.w.SchoolPortal[kind==='registration'?'cancelPendingRegistration':'cancelPendingPayment']=()=>({payload:{proofStorageKey:'CANCEL-PROOF477'}});h.w.SchoolPortalProofStore276.remove=()=>hold.promise;
 const work=h.qa[kind==='registration'?'cancelParentRegistration':'cancelParentPayment'](id),second=fixture('SCH-ENROLL477-B');h.w.db=second;h.w.currentUser=second.users.find(u=>u.id==='PAR477');h.w.__workspaceEpoch='EN477-B';hold.resolve(true);await work;assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);
});
