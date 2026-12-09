'use strict';

const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,target}=require('./fixtures.cjs');
const accounts=require('../../Resources/Raw/account-management292.js');
const roles=require('../../Resources/Raw/role-permissions292-core.js');
const finance=require('../../Resources/Raw/finance-core.js');
const erp=require('../../Resources/Raw/erp-core.js');
const ledger=require('../../Resources/Raw/financial-management292-core.js');
const delta=require('../../Resources/Raw/operation-delta250.js'),batch=require('../../Resources/Raw/operation-batch305.js');
const {ctx}=require('../Transport509/fixture.cjs');

function edit(db,changes={}){
  const user=target(db);
  return accounts.save(db,db.users[0],user,{role:user.role,username:user.username,name:user.name,...changes});
}
function validateSave(before,after){
  const changes=delta.diff(before,after);
  assert.equal(batch.batches(changes,after,1).length,1);
  return ctx.SchoolNativeApi337.validate({before,after:delta.apply(before,changes),actor:before.users[0],changes});
}
test('editing a name preserves a verified phone and email, temporary block, password state and session',()=>{
  const before=fixture(),db=structuredClone(before),original=target(before);
  const {user,securityChanged}=edit(db,{name:'الاسم المعدل'});
  for(const k of ['email','phone','phoneVerified','emailVerified','blockedUntil','blockReason','branchId','dataScope','mustChangePassword','forcePasswordChange','sessionVersion'])
    assert.equal(user[k],original[k],k);
  assert.equal(securityChanged,false);
  assert.equal(accounts.loginAllowed(user),false);
  assert.deepEqual(user.officePermissions,original.officePermissions);
  assert.doesNotThrow(()=>validateSave(before,db));
});
test('explicitly replacing a phone and clearing an email clears their previous verification only',()=>{
  const db=fixture();
  const {user}=edit(db,{phone:'٧٧٠١٠٠٧١٤',email:''});
  assert.equal(user.phone,'770100714');assert.equal(user.phoneVerified,false);
  assert.equal(user.email,'');assert.equal(user.emailVerified,false);
  assert.equal(user.blockReason,'مراجعة إدارية');
});
test('an explicit unblock changes the session once and can synchronize',()=>{
  const before=fixture(),db=structuredClone(before);
  const {user}=edit(db,{blockedUntil:''});
  assert.equal(user.blockedUntil,null);assert.equal(user.blockReason,'');assert.equal(user.sessionVersion,6);
  assert.equal(accounts.loginAllowed(user),true);
  assert.doesNotThrow(()=>validateSave(before,db));
});
test('same-role edits keep an existing data scope and a disabled account stays disabled',()=>{
  for(const scope of ['school','assigned','self']){
    const db=fixture(),u=target(db);
    Object.assign(u,{branchId:null,dataScope:scope,active:false,accountStatus:'disabled'});
    const result=edit(db);
    assert.equal(result.user.dataScope,scope);assert.equal(result.user.active,false);
    assert.equal(accounts.loginAllowed(result.user),false);
  }
});
test('explicit role and branch changes use the new scope',()=>{
  const db=fixture(),u=target(db);Object.assign(u,{role:'employee',branchId:null,dataScope:'self'});
  const {user}=edit(db,{role:'registrar',branchId:'BR-B',dataScope:'branch'});
  assert.equal(user.role,'registrar');assert.equal(user.branchId,'BR-B');assert.equal(user.dataScope,'branch');
});
test('an inactive role template and the legacy disabled flag deny entry and grants',()=>{
  const db=fixture(),u=target(db);u.blockedUntil=null;
  db.v12.roleTemplates250=[{id:'role250-office',active:false,permissions:{}}];u.role='role250-office';
  assert.equal(accounts.loginAllowed(u,undefined,db),false);
  db.v12.roleTemplates250[0].active=true;assert.equal(accounts.loginAllowed(u,undefined,db),true);
  u.disabled=true;assert.equal(accounts.loginAllowed(u,undefined,db),false);assert.equal(roles.activeUser(u),false);
  db.v12.roleTemplates250[0].deletedAt='2026-11-01';
  assert.equal(accounts.roleOptions(db).some(r=>r.value===u.role),false);
});
test('audited grant changes and a single session invalidation validate in one offline batch',()=>{
  const before=fixture(),db=structuredClone(before),permissions=structuredClone(target(db).officePermissions);
  permissions.reports.export=true;
  const {user,securityChanged,audit527}=edit(db,{prepared527:{officePermissions:permissions}});
  assert.equal(securityChanged,false);accounts.endSessions(db,db.users[0],user.id,audit527.at);
  assert.equal(user.sessionVersion,6);
  assert.deepEqual(db.v12.accountAudit292.map(a=>a.action),['endSessions','update']);
  assert.doesNotThrow(()=>validateSave(before,db));
});
test('cashier posts a balanced receipt at an assigned branch cashbox and can use the shared bank',()=>{
  const db=fixture(),u=target(db);u.blockedUntil=null;db.settings.requireVoucherReference=false;
  const receipt=finance.post(db,u,{id:'RECEIPT713',number:'RC-713',type:'receipt',receiptKind:'income',partyName:'جهة تجريبية',date:'2026-11-08',accountId:'A-CASH',method:'cash',amount:1250,currency:'YER',description:'إيراد مدرسي تجريبي'});
  assert.equal(receipt.createdBy,u.id);assert.equal(receipt.accountId,'A-CASH');
  const journal=db.v12.journalEntries.find(j=>j.sourceId===receipt.id);assert.ok(journal);
  const lines=db.v12.journalLines.filter(l=>l.journalId===journal.id);
  assert.equal(lines.reduce((n,l)=>n+(l.debit||0),0),1250);assert.equal(lines.reduce((n,l)=>n+(l.credit||0),0),1250);
  assert.doesNotThrow(()=>finance.authorizeAccount(u,'BANK',db));
});
test('a stale cash assignment from another branch cannot post a receipt or open a daily cash session',()=>{
  const db=fixture(),u=target(db);u.blockedUntil=null;u.allowedFinancialAccountIds.push('B-CASH');
  const voucherCount=db.financialVouchers.length,journalCount=(db.v12.journalEntries||[]).length;
  assert.throws(()=>finance.post(db,u,{id:'RC-FOREIGN713',type:'receipt',accountId:'B-CASH',method:'cash',amount:100,date:'2026-11-08'}),/فرع/);
  assert.throws(()=>ledger.openCashSession(db,u,{accountId:'B-CASH',date:'2026-11-08'},finance),/فرع/);
  assert.equal(db.financialVouchers.length,voucherCount);assert.equal((db.v12.journalEntries||[]).length,journalCount);
  assert.deepEqual(db.cashSessions292||[],[]);
});
test('a teacher, student and guardian keep their separate roles and cannot post receipts',()=>{
  const db=fixture();
  for(const role of ['teacher','student','parent']){
    const u=db.users.find(x=>x.role===role);
    assert.equal(erp.can(db,u,'finance','add'),false);
    assert.throws(()=>finance.post(db,u,{type:'receipt',accountId:'A-CASH',amount:10}));
  }
});
test('the native school response contains the assigned branch and shared funds for a cashier',()=>{
  const {environment}=require('../Office495/helpers.cjs');
  const db=fixture(),u=target(db);u.blockedUntil=null;u.allowedFinancialAccountIds.push('B-CASH');
  const original=JSON.stringify(db);
  const {context:c}=environment();
  const data=c.SchoolNativeOffice403.project({database:db,actor:u}).database;
  const ids=Array.from(data.financialAccounts,a=>a.id);
  assert.ok(ids.includes('A-CASH'));assert.ok(ids.includes('BANK'));assert.ok(!ids.includes('B-CASH'));
  assert.equal(JSON.stringify(db),original);
});
