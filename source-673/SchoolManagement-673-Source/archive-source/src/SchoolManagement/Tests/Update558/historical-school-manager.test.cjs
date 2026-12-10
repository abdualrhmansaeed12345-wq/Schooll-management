'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../Regression452/Historical/fixtures.cjs');
const Accounts=require('../../Resources/Raw/account-management292.js');
const Local=require('../../Resources/Raw/local-validation512-core.js');
const Rules=require('../../Resources/Raw/local-business-rules512.js');
const D=F.D,Core=F.C;
const clone=x=>structuredClone(x);
const preview=()=>Local.create({delta:D,rules:Rules});
function school(){const d=F.fixture();d.v12.branches250=[{id:'BRANCH558',name:'فرع تجريبي',active:true}];return d;}
function user(db,role,branchId=''){
 const username=role==='schoolManager'?'schoolmanager558':'branchmanager558';
 return Accounts.save(db,db.users[0],null,{name:'Synthetic administrator 558',username,role,branchId,active:true}).user;
}
test('historical results replay passes genuine client preflight for an existing full active admin',()=>{
 const d=F.fixture(),plan=Core.prepare(d,d.users[0],F.request({commandId:'HIST452-QA558-ADMIN01'}));
 const original=clone(d);
 const checked=preview().assertTransition(d,plan.after,d.users[0],{reason:'historical import 558'});
 assert.equal(checked.ok,true);
 assert(checked.count>0);
 assert.deepEqual(d,original);
});
test('a newly created whole-school manager is an unbranched administrative account and can prepare historic results',()=>{
 const d=school(),admin=d.users[0],uid=admin.id,before=clone(d);
 const account=user(d,'schoolManager');
 assert.equal(account.role,'manager');
 assert.equal(account.branchId,null);
 assert.equal(account.branchManager,false);
 assert.equal(account.dataScope,'school');
 assert.notEqual(account.isFullAdmin,true,'school-wide manager works through its established role, without forging root flag');
 assert(d.v12.accountAudit292.some(a=>String(a.targetUserId)===String(account.id)));
 assert.equal(d.users.find(a=>a.id===uid).username,admin.username);
 const plan=Core.prepare(d,account,F.request({commandId:'HIST452-QA558-NEW-MANAGER'}));
 assert.equal(plan.receipt.userId,account.id);
 assert.doesNotThrow(()=>preview().assertTransition(d,plan.after,account));
 assert.equal(d.v12.branches250.find(b=>b.id==='BRANCH558').managerUserId||'',before.v12.branches250[0].managerUserId||'');
});
test('branch manager does not gain whole-school historical import authority',()=>{
 const d=school(),branch=user(d,'manager','BRANCH558');
 assert.equal(branch.role,'manager');assert.equal(branch.branchId,'BRANCH558');
 assert.equal(branch.branchManager,true);assert.equal(branch.dataScope,'branch');
 assert.throws(()=>Core.prepare(d,branch,F.request({commandId:'HIST452-QA558-BRANCH'})),/مدير النظام/);
 const owner=d.users[0],valid=Core.prepare(d,owner,F.request({commandId:'HIST452-QA558-BRANCH-PREVIEW'}));
 const forged=clone(d),after=clone(valid.after);
 for(const snapshot of [forged,after]){
  const account=snapshot.users.find(x=>String(x.id)===String(owner.id));
  account.role='manager';account.username='branch-shadow558';account.isFullAdmin=false;account.branchId='BRANCH558';
 }
 assert.throws(()=>preview().assertTransition(forged,after,forged.users[0]),/مدير المدرسة الكامل/);
});
test('creating a full manager is never permitted from a branch-scoped actor, inactive root or foreign branch',()=>{
 const d=school(),branch=user(d,'manager','BRANCH558');
 const before=clone(d);
 assert.throws(()=>Accounts.save(d,branch,null,{name:'Forbidden full manager',username:'forbidden558',role:'schoolManager',branchId:''}),/مدير مدرسة كامل/);
 assert.throws(()=>Accounts.save(d,d.users[0],null,{name:'Wrong scope',username:'wrong558',role:'schoolManager',branchId:'BRANCH558'}),/لا يتبع فرعًا/);
 assert.deepEqual(d,before);
});
test('the existing whole-school manager remains unbranched when a legacy edit saves manager role',()=>{
 const d=school(),whole=user(d,'schoolManager');
 const beforeId=whole.id;
 Accounts.save(d,d.users[0],whole,{name:'Updated name 558',username:whole.username,role:'manager',branchId:'',active:true});
 assert.equal(whole.id,beforeId);assert.equal(whole.branchId,null);
 assert.equal(whole.branchManager,false);assert.equal(whole.dataScope,'school');
 assert.throws(()=>Accounts.save(d,d.users[0],whole,{name:'Unwanted conversion',username:whole.username,role:'manager',branchId:'BRANCH558',active:true}),/لا يتبع فرعًا/);
});
test('normal operations never inherit the historical-only local provisional admin context',()=>{
 const before={settings:{schoolCode:'SCH-SYNTH558'},users:[{id:'A',username:'admin',role:'admin',active:true}],students:[],v12:{operationLedger:[]}},after=clone(before);
 after.students.push({id:'S1',name:'Synthetic student'});
 let captured;
 const checker=Local.create({delta:D,rules:{check:x=>(captured=x,{ok:true})}});
 assert.equal(checker.assertTransition(before,after,before.users[0]).ok,true);
 assert.equal(Object.hasOwn(captured,'schoolAdmin452'),false);
 assert.equal(Object.hasOwn(captured,'serverTime451'),false);
});
test('historical UI keeps full manager / branch manager separate and cannot silently reuse a selected branch',()=>{
 const code=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/roles-finance-v30.js'),'utf8');
 assert.match(code,/selectedRole==='schoolManager'\?'':/);
 assert.match(code,/branch\.disabled=r==='schoolManager'/);
 assert.match(code,/branch\.required=r==='manager'/);
});
