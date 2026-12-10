'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const setup=require('../../Resources/Raw/school-setup-core.js');
const fundsFixture=require('../Transport509/fixture.cjs'),years=require('../Sync445/year-fixture.cjs');
const delta=require('../../Resources/Raw/operation-delta250.js'),batch=require('../../Resources/Raw/operation-batch305.js');
const html=fs.readFileSync('Resources/Raw/index.html','utf8');
const finance=fs.readFileSync('Resources/Raw/finance-ui.js','utf8');
const manager={id:1,name:'School owner',username:'owner',role:'admin',isFullAdmin:true};
const fresh=()=>({settings:{},users:[manager],v12:{operationLedger:[]},financialAccounts:[]});
function sourceFunction(source,name){
 const start=source.lastIndexOf('function '+name+'(');
 assert(start>=0);
 const next=source.indexOf('\nfunction ',start);
 return source.slice(start,next<0?undefined:next);
}

test('first setup creates two zero-balance definitions with replayable actor-bound audits',()=>{
 const data=fresh();setup.seedInitialFunds(data,manager);
 assert.deepEqual(data.financialAccounts.map(x=>[x.name,x.openingBalance,x.showToParents]),[['الصندوق الرئيسي',0,false],['بنك الكريمي',0,false]]);
 assert.equal(data.v12.operationLedger.length,2);
 const base=years.fixture();base.financialAccounts=[];base.v12.operationLedger=[];
 const after=structuredClone(base),owner=after.users[0],seed={...fresh(),users:[owner]};
 setup.seedInitialFunds(seed,owner);
 after.financialAccounts=seed.financialAccounts;after.v12.operationLedger=seed.v12.operationLedger;
 let cursor=base;
 for(const changes of batch.batches(delta.diff(base,after),after,1)){
  const next=delta.apply(cursor,changes);
  fundsFixture.ctx.SchoolNativeApi337.validate({before:cursor,after:next,actor:owner,changes});
  cursor=next;
 }
 assert.deepEqual(cursor.financialAccounts,after.financialAccounts);
 data.financialAccounts[1].name='Edited';setup.seedInitialFunds(data,manager);
 assert.equal(data.financialAccounts[1].name,'Edited');assert.equal(data.v12.operationLedger.length,2);
 data.financialAccounts.pop();setup.seedInitialFunds(data,manager);assert.equal(data.financialAccounts.length,1);
});
test('existing main cash is preserved, setup gives no new definitions to an ineligible workspace',()=>{
 const d=fresh(),cash={id:1,name:'صندوق سابق',type:'cash',isDefault:true,openingBalance:0};
 d.financialAccounts=[cash];setup.seedInitialFunds(d,manager);assert.equal(d.financialAccounts[0],cash);assert.equal(d.v12.operationLedger.length,1);
 for(const alter of [d=>d.settings.localRestoreAwaitingSyncSetup=true,d=>d.v12.tenant={registered:true},d=>d.settings.branchScoped=true,d=>d.students=[{id:1}],d=>d.users.push({id:2}),d=>d.v12.operationLedger.push({table:'financialAccounts'}),d=>d.financialAccounts.push({id:4,type:'bank',active:false})]){
  const data=fresh();alter(data);const before=structuredClone(data);
  setup.seedInitialFunds(data,manager);assert.deepEqual(data,before);
 }
});
test('first cash and bank shortcuts retain the rendered zero and provide an editable name',()=>{
 const ctx={right(){},financeScope:()=>false,U:()=>manager,D:()=>({financialAccounts:[]}),w:{SchoolWorkspaceCore:{admin:()=>true},schoolV8ShowAccounts(){},schoolV8OpenAccountForm(){},schoolV8AccountTypeChanged(){}}};
 const fields={sv8AccountType:{},sv8AccountName:{},sv8OpeningBalance:{value:'0'}};
 ctx.$=id=>fields[id];vm.runInNewContext(sourceFunction(finance,'accounts'),ctx);
 for(const [kind,name] of [['cash','الصندوق الرئيسي'],['bank','بنك الكريمي']]){
  fields.sv8AccountName.value='';ctx.accounts(kind);assert.equal(fields.sv8AccountName.value,name);assert.equal(fields.sv8OpeningBalance.value,'0');
 }
});
test('the login timer only opens activation for the current manager after a confirmed lock',()=>{
 const user={id:1};let status,redirects=0,timer;
 const ctx={currentUser:user,db:{},schoolV8FinishLogin(){},setTimeout:f=>{timer=f;},schoolV9InstallLicenseUi(){},schoolV9ActivationManager:()=>true,
  schoolV9LicenseStatus:()=>status,schoolV9ShowLicenseCenter:()=>redirects++,schoolV9InjectDashboardBanner(){}};
 vm.runInNewContext(sourceFunction(html,'schoolV9InstallLoginHook')+'\n'+sourceFunction(html,'schoolV9StatusLabel'),ctx);
 ctx.schoolV9InstallLoginHook();
 for(const [st,expected,label] of [[{licensePending:true,canCreate:false,trialLimit:200,trialUsed:0},0,'جارٍ التحقق من التفعيل'],
  [{canCreate:true,trialLimit:200,trialUsed:0},0,'نسخة تجريبية'],[{canCreate:false,trialLimit:200,trialUsed:200},1,'انتهت النسخة التجريبية'],
  [{licenseBlocked:true,canCreate:false,trialLimit:200,trialUsed:0},2,'يلزم التحقق من التفعيل']]){
  status=st;ctx.schoolV8FinishLogin(user);timer();assert.equal(redirects,expected);assert.equal(ctx.schoolV9StatusLabel(st),label);
 }
 ctx.schoolV8FinishLogin(user);ctx.currentUser=null;timer();assert.equal(redirects,2);
});
test('uniform link creates one definition and reuses the same ID, with the usual fee validation',()=>{
 const f=require('../Update708/uniform-fixture.cjs').fixture('readyPurchase');
 f.policy();const first=f.check(f.link);
 const link={gradeId:'LEVEL1',classId:'C1',feePlanId:first.id,dueDate:'2026-11-03'};
 const updated=f.check(()=>f.U.feeLink(f.db,f.actor,link));
 assert.equal(updated.id,first.id);assert.equal(updated.dueDate,link.dueDate);
 assert.equal(f.db.feePlans.filter(p=>p.feeType==='uniform'&&p.classId==='C1').length,1);
 assert.throws(()=>f.U.feeLink(f.db,f.actor,{...link,feePlanId:'stale'}));
 const collector={...f.actor,isFullAdmin:false,role:'cashier',username:'cashier'};
 assert.throws(()=>f.U.feeLink(f.db,collector,link));
});
test('automatic first-time fund definitions do not consume a manual trial operation',()=>{
 const d=fresh(),usage=require('../../Resources/Raw/operation-usage413-core.js');
 usage.seed(d);setup.seedInitialFunds(d,manager);
 const reason=fs.readFileSync('Resources/Raw/first-run-school-setup.js','utf8').match(/w\.saveDb\('([^']+)'\)/)[1];
 assert.equal(usage.plan(d,reason).records.length,0);
});
