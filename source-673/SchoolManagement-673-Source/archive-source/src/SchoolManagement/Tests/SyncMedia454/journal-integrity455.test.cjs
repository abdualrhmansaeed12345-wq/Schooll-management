'use strict';
// Public synthetic regressions for immutable financial journal membership.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const copy=x=>structuredClone(x);
function dependencies(root){return {H:require(path.join(root,'Tests/Regression451/backend-fixtures.cjs')),Q:require(path.join(root,'Tests/Sync445/financial-management-fixture.cjs'))};}
function makeCases(root){
 const {H,Q}=dependencies(root),base=H.receiptFixture(0,true).input,oldJournal=base.before.v12.journalEntries[0].id;
 const pair=(id=oldJournal,year=true)=>[
  {id:'SYN455-ADDED-DEBIT',journalId:id,accountId:'1103-AR',studentId:'S1',debit:100,credit:0,...(year?{yearId:'Y1'}:{})},
  {id:'SYN455-ADDED-CREDIT',journalId:id,accountId:'4101-FEES',studentId:'S1',debit:0,credit:100,...(year?{yearId:'Y1'}:{})}
 ];
 const oldIds=new Set(base.before.v12.journalLines.map(l=>l.id)),newLines=a=>a.v12.journalLines.filter(l=>!oldIds.has(l.id));
 const specs=[
  ['valid-receipt','accept',false,()=>{}],
  ['valid-receipt-matching-legacy-link','accept',false,a=>newLines(a).forEach(l=>l.entryId=l.journalId)],
  ['valid-receipt-empty-legacy-link','accept',false,a=>newLines(a).forEach(l=>l.entryId='')],
  ['old-journal-extra-balanced-lines','reject',true,a=>a.v12.journalLines.push(...pair())],
  ['old-journal-zero-line','reject',true,a=>a.v12.journalLines.push({...pair()[0],debit:0})],
  ['receipt-extra-old-journal-balanced-lines','reject',false,a=>a.v12.journalLines.push(...pair())],
  ['receipt-lines-cross-linked-old-entry','reject',false,a=>newLines(a).forEach(l=>l.entryId=oldJournal)],
  ['receipt-lines-cross-linked-missing-entry','reject',false,a=>newLines(a).forEach(l=>l.entryId='MISSING-JOURNAL')],
  ['old-journal-closed-year-no-line-year','reject',true,a=>a.v12.journalLines.push(...pair(oldJournal,false)),b=>{b.settings.closedYearIds=['Y1'];b.years[0].closed=true;b.years[0].status='closed';}],
  ['old-journal-draft-extra-lines','reject',true,a=>a.v12.journalLines.push(...pair()),b=>{b.v12.journalEntries[0].status='draft';}],
  ['control-edit-old-lines','reject',true,a=>{a.v12.journalLines[0].debit+=100;a.v12.journalLines[1].credit+=100;}],
  ['control-orphan-lines','reject',true,a=>a.v12.journalLines.push(...pair('MISSING-JOURNAL'))]
 ];
 const cases=specs.map(([name,expected,startBefore,mutate,prepare])=>{
  const before=copy(base.before);prepare?.(before);const after=copy(startBefore?before:base.after);mutate(after);
  return {name,expected,input:H.makeInput(before,after,'OP-SYNTHETIC-JOURNAL455-'+name)};
 });
 cases.push({name:'valid-receipt-1000-history',expected:'accept',input:H.receiptFixture(1000,true).input});
 const transfer=Q.fixture('bank.transfer');cases.push({name:'valid-bank-transfer-new-journal',expected:'accept',input:H.makeInput(transfer.before,transfer.after,'OP-SYNTHETIC-JOURNAL455-TRANSFER')});
 const e=Q.environment(),before=copy(base.after),after=copy(before);e.setClock('2026-10-28T12:00:00.000Z');e.F.cancel(after,after.users[0],'R451');
 cases.push({name:'valid-receipt-reversal-new-journal',expected:'accept',input:H.makeInput(before,after,'OP-SYNTHETIC-JOURNAL455-REVERSAL')});
 const Y=require(path.join(root,'Tests/Sync445/year-fixture.cjs')),open=Y.fixture(),closed=copy(open);Y.close(closed);
 cases.push({name:'valid-year-close-original-journals-preserved',expected:'accept',input:H.makeInput(open,closed,'OP-SYNTHETIC-JOURNAL455-YEAR-CLOSE')});
 const reopened=copy(closed);Y.reopen(reopened);
 cases.push({name:'valid-year-reopen-original-journals-preserved',expected:'accept',input:H.makeInput(closed,reopened,'OP-SYNTHETIC-JOURNAL455-YEAR-REOPEN')});
 return cases;
}
function native(root,financialFile){
 const text=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8'),list=text.match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);assert(list,'Trusted registry required');
 const ctx=vm.createContext({TextEncoder,TextDecoder,structuredClone:copy,queueMicrotask:()=>{}});ctx.window=ctx;
 for(const m of list[1].matchAll(/"([^"]+)"/g)){
  const name=m[1]+'.js',server=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name),file=financialFile&&name==='native-api337-financial.js'?financialFile:fs.existsSync(server)?server:path.join(root,'Resources/Raw',name);
  vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
 }
 return input=>{ctx.__input455=JSON.stringify(input);return JSON.parse(vm.runInContext('JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__input455)))',ctx));};
}
function check(sample,run){const before=JSON.stringify(sample.input);if(sample.expected==='accept')assert.doesNotThrow(()=>run(sample.input));else assert.throws(()=>run(sample.input),/القيد|سطر/);assert.equal(JSON.stringify(sample.input),before,'Caller-owned fixture must stay unchanged');}
module.exports={makeCases,native,check};
if(require.main===module){
 const {test}=require('node:test'),root=process.env.SCHOOL_SYNC_MEDIA_SOURCE_ROOT||path.resolve(__dirname,'../..'),financialFile=process.env.SCHOOL_FINANCIAL_CANDIDATE455||undefined;
 for(const sample of makeCases(root))test(sample.name,()=>check(sample,native(root,financialFile)));
}
