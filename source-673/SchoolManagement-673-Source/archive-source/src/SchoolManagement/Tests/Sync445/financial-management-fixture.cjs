'use strict';
// Reusable canonical, public synthetic financial fixtures. No API or data files.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),clone=v=>JSON.parse(JSON.stringify(v));
const scripts=['financial-year326-core','erp-core','finance-core','accounting-v56-core','ledger250-core','operation-delta250','fee-settings292-core','fee-policy250-core','installments250-core','payroll-v57-core','financial-management292-core','inventory-management292-core'].map(n=>[n,fs.readFileSync(path.join(root,'Resources/Raw',n+'.js'),'utf8')]);
function environment({native=true,baseline=false}={}){
 let clock='2026-10-25T10:00:00.000Z',seed=7;const context=vm.createContext({queueMicrotask:()=>{},structuredClone:clone});context.Date=class extends Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return Date.parse(clock);}};context.random445=()=>((seed=seed*16807%2147483647)-1)/2147483646;vm.runInContext('Math.random=random445',context);
 context.window=context;for(const [name,source]of scripts)vm.runInContext(source,context,{filename:name+'.js'});
 if(native){for(const name of [...(baseline?[]:['native-api337-inventory463']),'native-api445-financial-management','native-api337-financial']){const current=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),old=path.join(root,'artifacts/Sync445/before-financial/ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js');if(baseline&&name==='native-api445-financial-management')continue;vm.runInContext(fs.readFileSync(baseline&&fs.existsSync(old)?old:current,'utf8'),context,{filename:name+'.js'});}}
 return {context,setClock:value=>{clock=value;},M:context.SchoolFinancialManagement292Core,F:context.SchoolFinanceCore,E:context.SchoolErpCore,A:context.SchoolAccountingV56Core,D:context.SchoolDelta250};
}
function sample(env){const actor={id:'ADM',name:'Synthetic manager',role:'admin',isFullAdmin:true,active:true},data={settings:{academicYearId:'Y1',baseCurrency:'YER',academicBoundariesVersion:1},users:[actor,{id:'ADM2',name:'Synthetic second manager',role:'admin',isFullAdmin:true,active:true}],years:[{id:'Y1',active:true,start:'2026-01-01',end:'2026-12-31',financialYearId:'FY1'}],financialYears:[{id:'FY1',start:'2026-01-01',end:'2026-12-31',status:'active',active:true}],students:[{id:'S1',name:'Synthetic pupil',classId:'C1',active:true}],enrollments:[{id:'E1',studentId:'S1',classId:'C1',yearId:'Y1',active:true}],classes:[{id:'C1',name:'Synthetic class'}],subjects:[],staff:[],financialAccounts:[{id:'CASH',name:'Synthetic cash',type:'cash',currency:'YER',active:true,openingBalance:1000},{id:'BANK',name:'Synthetic bank',type:'bank',currency:'YER',active:true,openingBalance:1000}],invoices:[{id:'I1',number:'SYNTHETIC-1',studentId:'S1',classId:'C1',yearId:'Y1',date:'2026-10-25',total:10,paid:0,paidCash:0,paidBank:0,remaining:10,paymentStatus:'credit',status:'posted'}],v12:{journalEntries:[],journalLines:[],operationLedger:[]}};env.E.init(data);env.A.init(data);env.M.init(data);return {data,actor};}
const actions={
 'policy.save':{mutate:(e,d,u)=>e.M.saveSettings(d,u,{...d.settings.financeManagement292,mode:'advanced'})},
 'costCenter.create':{mutate:(e,d,u)=>e.M.costCenterSave(d,u,{id:'CC1',code:'SYN-CC',name:'Synthetic center'})},
 'costCenter.archive':{prepare:(e,d,u)=>e.M.costCenterSave(d,u,{id:'CC1',code:'SYN-CC',name:'Synthetic center'}),mutate:(e,d,u)=>e.M.costCenterArchive(d,u,'CC1','Synthetic unused center archive')},
 'approval.request':{mutate:(e,d,u)=>e.M.requestApproval(d,u,{id:'APR1',kind:'invoice',recordId:'I1',reason:'Synthetic review'})},
 'approval.decide':{prepare:(e,d,u)=>e.M.requestApproval(d,d.users[1],{id:'APR1',kind:'invoice',recordId:'I1',reason:'Synthetic review'}),mutate:(e,d,u)=>e.M.decideApproval(d,u,'APR1','approved')},
 'cash.open':{mutate:(e,d,u)=>e.M.openCashSession(d,u,{id:'CS1',accountId:'CASH',yearId:'Y1'},e.F)},
 'cash.close':{prepare:(e,d,u)=>e.M.openCashSession(d,u,{id:'CS1',accountId:'CASH',yearId:'Y1'},e.F),mutate:(e,d,u)=>e.M.closeCashSession(d,u,'CS1',{counted:1000},e.F)},
 'bank.reconcile':{mutate:(e,d,u)=>e.M.reconcileBank(d,u,{id:'BR1',accountId:'BANK',from:'2026-10-01',to:'2026-10-31',bookClosing:1000,statementClosing:1000})},
 'bank.reconcile.close':{prepare:(e,d,u)=>e.M.reconcileBank(d,u,{id:'BR1',accountId:'BANK',from:'2026-10-01',to:'2026-10-31',bookClosing:1000,statementClosing:1000}),mutate:(e,d,u)=>e.M.closeReconciliation(d,u,'BR1','Synthetic matched bank')},
 'bank.transfer':{mutate:(e,d,u)=>e.M.transfer(d,u,{id:'TR1',fromAccountId:'CASH',toAccountId:'BANK',amount:25,date:'2026-10-25'},e.F)},
 'attachment.metadata':{mutate:(e,d,u)=>e.M.attach(d,u,{id:'ATT1',relatedTable:'invoices',recordId:'I1',fileName:'Synthetic.pdf',mime:'application/pdf',size:5,digest:'a'.repeat(64),storageId:'SYNTHETIC-NO-FILE'})}
};
function fixture(action){const e=environment(),{data,actor}=sample(e),spec=actions[action];spec.prepare?.(e,data,actor);const before=clone(data);e.setClock('2026-10-25T10:00:01.000Z');spec.mutate(e,data,actor);return {before,after:clone(data),actor:clone(actor)};}
function validate(input,{baseline=false}={}){const env=environment({baseline}),x=clone(input),untouched=clone(x);x.changes=env.D.diff(x.before,x.after);env.context.SchoolNativeFinancial346.validate(x);if(JSON.stringify(untouched)!==JSON.stringify({before:x.before,after:x.after,actor:x.actor}))throw Error('Financial guard changed caller-owned images');return x;}
module.exports={environment,sample,actions,fixture,validate,clone,root};
