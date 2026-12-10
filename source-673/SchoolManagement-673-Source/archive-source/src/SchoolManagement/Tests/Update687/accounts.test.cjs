const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../Sync445/year-fixture.cjs'),{nativeRules}=require('../StaffSync509/fixture.cjs');
const core=require('../../Resources/Raw/branches250-core.js'),accounts=require('../../Resources/Raw/account-management292.js');
const delta=require('../../Resources/Raw/operation-delta250.js'),batch=require('../../Resources/Raw/operation-batch305.js');
const {harness}=require('../AcademicSync510/harness510.cjs');
const print=require('../../Resources/Raw/credential-print465.js');

test('delete a manager, sync the detached branch, and assign a replacement',()=>{
 const db=fixture({withTarget:false}),owner=db.users[0],rules=nativeRules().context.SchoolNativeApi337;
 db.users.push({id:'U1',username:'manager1',role:'manager',active:true},{id:'U2',username:'manager2',role:'manager',active:true,branchId:'staff-home'});
 const input={code:'TEST',name:'Test',gender:'mixed',managerUserId:'U1'};
 const branch=core.save(db,owner,input);
 function commit(fn){
  let before=structuredClone(db);fn();
  for(const changes of batch.batches(delta.diff(before,db),db)){
   const after=delta.apply(before,changes);
   rules.validate({before,after,actor:owner,changes,compactValidation350:true,operationId:'OP-TEST-687'});
   before=after;
  }
 }
 commit(()=>assert.equal(accounts.softDelete(db,owner,['U1']).changed.length,1));
 assert.equal(branch.managerUserId,'');assert.ok(db.users.find(x=>x.id==='U1').deletedAt);
 commit(()=>core.save(db,owner,{...input,id:branch.id,managerUserId:'U2'}));
 assert.equal(branch.managerUserId,'U2');assert.equal(db.users.find(x=>x.id==='U2').branchId,branch.id);
 assert.throws(()=>core.save(db,owner,{name:'Second',code:'SECOND',managerUserId:'U2'}));
});
test('recreate a manager account when an old release left a missing account reference',()=>{
 const db=fixture({withTarget:false}),owner=db.users[0];
 const b=core.save(db,owner,{name:'Campus',code:'CP',gender:'mixed'});
 b.managerUserId='old-deleted-account';
 const before=structuredClone(db);
 const {user}=accounts.save(db,owner,null,{name:'New Manager',username:'new_manager',role:'manager',branchId:b.id,active:true});
 assert.equal(b.managerUserId,String(user.id));
 let server=before;
 const rules=nativeRules().context.SchoolNativeApi337;
 for(const changes of batch.batches(delta.diff(before,db),db)){
   const after=delta.apply(server,changes);rules.validate({before:server,after,actor:owner,changes,compactValidation350:true,operationId:'OP-687-RECREATE'});server=after;
 }
});
test('audit deltas are attributed before dispatch and original records are preserved',async()=>{
 const h=harness(),cfg=h.w.SchoolSyncProfileCore.config(h.database),auth={schoolId:cfg.schoolId,userId:h.w.currentUser.id};
 const row={id:'AUD-687',at:'2026-01-01T00:00:00Z',action:'update',userId:'OTHER'};
 h.database.v12.auditChain=[...(h.database.v12.auditChain||[]),row];
 const plan=()=>h.A.createJournal(cfg.endpoint,auth,h.known(),h.database);
 await assert.rejects(plan,{code:'AUDIT_ACTOR_MISMATCH'});assert.equal(row.userId,'OTHER');
 row.userId=auth.userId;row.at='invalid';await assert.rejects(plan,{code:'AUDIT_RECORD_INVALID'});
 row.at='2026-01-01T00:00:00Z';assert.ok((await plan()).operations.length);
});
test('printing places the escaped device code on its own card only',()=>{
 const c={schoolCode:'SCH-TEST',downloadQr:'qr',connectionCode:'SCH1.abc'};
 const html=print.document([{...c,username:'admin1',deviceKey:'code<123>'},{...c,username:'student'}]);
 assert.equal(html.split('code&lt;123&gt;').length,2);assert.ok(!html.includes('code<123>'));
});

test('select a different HR employee with an eligible account while the form still carries the former manager',()=>{
 const guard=require('../../Resources/Raw/branches250-guard415.js');
 const db=fixture({withTarget:false}),owner=db.users[0],yearId=db.settings.academicYearId;
 db.staff=[{id:'S687',name:'HR employee',branchId:'HR',active:true,userId:'M687'}];
 db.staffYears=[{id:'Y687',yearId,staffId:'S687',active:true}];
 db.users.push({id:'M1',username:'prior',role:'manager',active:true},{id:'M687',username:'replacement',branchId:'HR',role:'manager',active:true});
 const b=core.save(db,owner,{code:'BR687',name:'Branch',managerUserId:'M1'});
 const before=structuredClone(db);
 core.save(db,owner,{...b,managerPersonRef:'staff:S687'});
 assert.equal(b.managerUserId,'M687');assert.equal(db.users.find(u=>u.id==='M687').branchId,b.id);
 guard.validate({before,after:db,actor:owner});
});
