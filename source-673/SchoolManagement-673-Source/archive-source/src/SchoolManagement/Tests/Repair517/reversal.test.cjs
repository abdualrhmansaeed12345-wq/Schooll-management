'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm'),fs=require('node:fs');
const S=process.env.SCHOOL_REVIEW_ROOT||path.resolve(__dirname,'../..');
const C=require(path.join(S,'Tests/FinanceCorrection490/cases.cjs')),H=require(path.join(S,'Tests/SyncPeriods448/ui-periods-harness.cjs'));
const html=fs.readFileSync(path.join(S,'Resources/Raw/index.html'),'utf8'),copy=structuredClone;
const a=html.indexOf('function audit(action,'),b=html.indexOf('function isOperational(',a);assert(a>0&&b>a);const audit=html.slice(a,b);
function fixture(kind='lower',mode='all'){
 const x=C.build(kind),c=H.context448();
 for(const d of [x.before,x.after]){d.v12.auditChain=[];d.v12.operationCount=0;d.v12.schoolLicenseUsage={version:2,schoolId:d.settings.schoolCode,licenseId:'',trialUsed:0,licenseUsed:0,history:[]};}
 if(mode==='all'||mode==='audit'){
  Object.assign(c,{db:x.after,currentUser:x.actor,ensure(){},secureRandomChars:()=> 'f'.repeat(32),now:()=> '2026-11-15T00:00:00.000Z',roleLabel:()=> 'مدير النظام'});vm.runInContext(audit+';audit("تصحيح سند");',c);
 }
 if(mode==='all'||mode==='count')x.after.v12.operationCount=1;
 if(mode==='all'||mode==='usage'){x.after.v12.schoolLicenseUsage.trialUsed=1;x.after.v12.schoolLicenseUsage.history.push({id:'USE-'+ 'f'.repeat(32),mode:'trial',schoolId:x.before.settings.schoolCode,licenseId:'',action:'تصحيح سند',signature:'financialVouchers|NEXT490',time:'2026-11-15T00:00:00.000Z',user:x.actor.username});}
 function run(){x.changes=c.SchoolDelta250.diff(x.before,x.after);return c.SchoolNativeApi337.validate(x);}
 return {x,c,run};
}
for(const mode of ['audit','count','usage','all'])for(const kind of ['lower','cancel','allocation','purchase','bank','fx','mixed-cancel'])test('actual audited '+kind+' keeps independent '+mode+' bookkeeping',()=>{
 const e=fixture(kind,mode),money=copy([e.x.after.financialVouchers,e.x.after.payments,e.x.after.expenses,e.x.after.v12.journalEntries,e.x.after.v12.journalLines]);assert.doesNotThrow(e.run);assert.deepEqual(copy([e.x.after.financialVouchers,e.x.after.payments,e.x.after.expenses,e.x.after.v12.journalEntries,e.x.after.v12.journalLines]),money);
});
const attacks={
 'forged audit hash':x=>x.after.v12.auditChain.at(-1).hash='forged',
 'foreign audit user':x=>x.after.v12.auditChain.at(-1).user='foreign',
 'changed license epoch':x=>x.after.v12.schoolLicenseUsage.licenseId='NEW-LICENSE',
 'foreign school usage':x=>x.after.v12.schoolLicenseUsage.schoolId='SCH-FOREIGN517',
 'decreased operation count':x=>{x.before.v12.operationCount=4;x.after.v12.operationCount=3;},
 'decreased trial usage':x=>{x.before.v12.schoolLicenseUsage.trialUsed=4;x.after.v12.schoolLicenseUsage.trialUsed=3;},
 'fractional usage':x=>x.after.v12.schoolLicenseUsage.trialUsed=.5,
 'malformed operation count':x=>x.after.v12.operationCount='1',
 'foreign usage actor':x=>x.after.v12.schoolLicenseUsage.history[0].user='other',
 'foreign history school':x=>x.after.v12.schoolLicenseUsage.history[0].schoolId='SCH-OTHER517',
 'history changed in place':x=>{x.before.v12.schoolLicenseUsage.history=copy(x.after.v12.schoolLicenseUsage.history);x.after.v12.schoolLicenseUsage.history[0].action='rewrite';},
 'changed signed grant':x=>x.after.v12.schoolLicense={code:'FORGED'},
 'mixed financial definition':x=>x.after.financialAccounts[0].openingBalance++,
 'balanced forged reversal lines':x=>{const j=x.after.v12.journalEntries.find(j=>j.sourceType==='reversal');for(const l of x.after.v12.journalLines.filter(l=>l.journalId===j.id)){if(l.debit)l.debit--;if(l.credit)l.credit--;}}
};
for(const [name,change]of Object.entries(attacks))test('same bookkeeping cannot authorize '+name,()=>{const e=fixture();change(e.x);assert.throws(e.run);});
test('every existing negative correction remains rejected with an authentic appended audit',()=>{
 const c=H.context448();for(const row of C.cases().filter(x=>!x.accept&&!x.fixtureError)){
  const x=copy(row.input);x.before.v12.auditChain=[];x.after.v12.auditChain=[];
  Object.assign(c,{db:x.after,currentUser:x.actor,ensure(){},secureRandomChars:()=> 'f'.repeat(32),now:()=> '2026-11-15T00:00:00.000Z',roleLabel:()=> 'مدير النظام'});vm.runInContext(audit+';audit("تصحيح سند");',c);x.changes=c.SchoolDelta250.diff(x.before,x.after);assert.throws(()=>c.SchoolNativeApi337.validate(x),row.name);
 }
});
