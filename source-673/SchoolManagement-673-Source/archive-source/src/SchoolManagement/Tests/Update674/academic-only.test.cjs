'use strict';
const registration=require('../../Resources/Raw/online-registration-core.js');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=f=>fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw',f),'utf8');
const year=raw('year-registration292.js'),core=raw('online-registration-core.js');
function requestEnvironment(fees=[]){
 const box={rows:(db,key)=>Array.isArray(db?.[key])?db[key]:[],activeEnrollment:e=>!e.deletedAt,targetInfo:()=>({target:{id:'C',branchId:'B'},result:'new'}),currentYearId:()=>2024,R:()=>({canRegisterManagement718:registration.canRegisterManagement718,manager:u=>u.role==='admin',period:()=>null,allocateClass403:(_d,_p,c)=>c}),genderReadScope404:()=>null,w:{},same:(a,b)=>String(a)===String(b),capacity:()=>({remaining:30}),feeCatalog:()=>fees,availableTerms:()=>['first'],registrationType:()=> 'new',previousYearId:()=>2023};
 vm.createContext(box);vm.runInContext(year.slice(year.indexOf('function buildRequest('),year.indexOf('function registerStudent(')),box);
 return box;
}
test('historical registration explicitly bypasses fees only for managers',()=>{
 const box=requestEnvironment([{id:'F',amount:3000,optional:false}]),db={settings:{schoolType:'private'}},s={id:'S'},u={id:'A',role:'admin'};
 const r=box.buildRequest(db,s,{classId:'C',academicOnly674:true},u).request;
 assert.equal(r.academicOnly674,true);assert.equal(r.total,0);assert.equal(r.fees.length,0);
 const normal=box.buildRequest(db,s,{classId:'C'},u).request;
 assert.equal(normal.total,3000);assert.equal(normal.academicOnly674,undefined);
 assert.throws(()=>box.buildRequest(db,s,{classId:'C',academicOnly674:true},{id:'T',role:'accountant'}),/مدير/);
 assert.throws(()=>requestEnvironment().buildRequest(db,s,{classId:'C'},u),/رسوم/);
});
test('academic-only registration also refuses an existing enrollment or pending request before saving',()=>{
 const box=requestEnvironment(),student={id:'S'},actor={role:'admin'},input={classId:'C',academicOnly674:true};
 const row={studentId:'S',yearId:2024};
 assert.throws(()=>box.buildRequest({enrollments:[row]},student,input,actor),/مسجل/);
 assert.throws(()=>box.buildRequest({v12:{registrationRequests:[{...row,status:'pending'}]}},student,input,actor),/طلب تسجيل/);
});
function approval(overrides={}){
 const r={id:'R',source:'management',academicOnly674:true,studentId:'S',classId:'C',yearId:2024,fees:[],total:0,paidAmount:0,minimumPayment:0,status:'pending',...overrides};
 const db={settings:{academicYearId:2024},students:[{id:'S',active:true}],enrollments:[],invoices:[],financialVouchers:[],v12:{registrationRequests:[r],operationLedger:[]}};
 const forbidden=()=>{throw Error('Unexpected financial side effect')};
 const box={canRegisterManagement718:registration.canRegisterManagement718,init:()=>{},accountant:()=>true,manager:u=>u.role==='admin',rows:(d,k)=>d[k]||[],same:(a,b)=>a!=null&&b!=null&&String(a)===String(b),branchAllowed:()=>true,yearOpen:()=>true,activeEnrollment:()=>true,period:()=>null,assertAdministrativeRequest640:()=>{},assertRegistrationGender404:()=>{},registrationCapacity403:()=>30,occupiedSeats:()=>0,managementRegistrationDate331:()=> '2024-09-01',requestFeesSnapshot:r=>r.fees,requestFeeTotal:r=>r.total,snapshot:d=>structuredClone(d),restore:()=>{},restoreRow:()=>{},v60:()=>({auditOperation:d=>d.v12.operationLedger.push({action:'approve'})}),notify:()=>{},familyRecipients:()=>[],registrationInvoice465:forbidden,finance:forbidden,receipt:forbidden,erp:forbidden};
 vm.createContext(box);vm.runInContext(core.slice(core.indexOf('function approveRegistration('),core.indexOf('function approvePayment(')),box);
 return {r,db,run:(u={id:'A',role:'admin'})=>box.approveRegistration(db,u,'R')};
}
test('approval adds one enrollment and no invoice or receipt, retry is idempotent',()=>{
 const h=approval(),out=h.run();assert.equal(out.invoice,null);assert.equal(out.voucher,null);assert.equal(h.r.status,'approved');assert.equal(h.r.invoiceId,'');assert.equal(h.db.enrollments.length,1);assert.equal(h.db.invoices.length,0);assert.equal(h.db.financialVouchers.length,0);assert.equal(h.db.v12.operationLedger.length,1);
 h.run();assert.equal(h.db.enrollments.length,1);assert.equal(h.db.v12.operationLedger.length,1);
});
test('non-manager, electronic and paid requests cannot use historical mode',()=>{
 assert.throws(()=>approval().run({id:'B',role:'accountant'}),/مدير/);
 for(const invalid of [{source:'electronic'},{paidAmount:1},{fees:[{amount:1}]},{total:1}]){const h=approval(invalid);assert.throws(()=>h.run(),/مدير/);assert.equal(h.db.enrollments.length,0);}
});
