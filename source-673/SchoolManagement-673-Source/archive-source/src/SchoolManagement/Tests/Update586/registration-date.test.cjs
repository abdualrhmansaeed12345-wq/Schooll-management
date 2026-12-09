'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),E=require('../EnrollmentSync477/http-cases.cjs'),A=require('../Sync445/history-actions.cjs'),S=require('../StaffSync509/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const copy=structuredClone;
function frozen(ctx,instant){ctx.fixed586=Date.parse(instant);vm.runInContext('globalThis.Date=class extends Date {constructor(...a){super(...(a.length?a:[fixed586]));}static now(){return fixed586;}}',ctx);}
for(const paid of [0,50000])test('585 approved invoice at 23:44 UTC in Yemen replays on UTC server, paid='+paid,()=>{
 const oldTZ=process.env.TZ;
 try{
  process.env.TZ='UTC';
  const {db,target,policy,R}=E.fixture(root);
  delete db.settings.timezone;
   R.savePeriod(db,db.users[0],{...policy,open:true,minimumPayment:0,fees:[{id:'TUITION',name:'رسوم دراسية',amount:100000}]});
  const parent=db.users.find(u=>u.id==='PARENT-EN477'),native=S.nativeRules().context,server=native.SchoolNativeRegistration392;
  const id='REG-586-DATE',instant='2027-11-26T23:44:21.835Z',payload={requestId:id,studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:paid,...(paid?{bankAccountId:'BANK-EN477',proofId:'PROOF-586',transferDate:'2027-11-26',transferReference:'QA-586'}:{})};
  frozen(native,instant);assert.equal(server.apply399(db,parent,{id:'P-586-DATE',type:'registration_request',userId:parent.id,createdAt:instant,payload},paid?'PROOF-586':null),true);
  const before=copy(db),env=A.environment(db),actor=env.currentUser;
  process.env.TZ='Asia/Aden';frozen(env,instant);
  const approval=env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
  assert.equal(approval.invoice.date,'2027-11-27');assert.equal(approval.request.approvedAt,instant);
  if(paid){assert.equal(approval.voucher.date,'2027-11-26');assert.equal(approval.invoice.paid,paid);assert.equal(approval.invoice.remaining,50000);}
  process.env.TZ='UTC';
  const packet=Q.packet({c:env,u:actor},before,db);
  native.SchoolNativeApi337.validate(copy(packet));
  const bad=copy(packet);bad.after.invoices.find(i=>i.id===approval.invoice.id).date='2027-11-24';
  assert.throws(()=>native.SchoolNativeRegistration392.validate(bad),/تاريخ فاتورة التسجيل/);
  assert.equal(env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true}).invoice.id,approval.invoice.id);
  assert.equal(db.invoices.filter(i=>i.id===approval.invoice.id).length,1);
 }finally{if(oldTZ===undefined)delete process.env.TZ;else process.env.TZ=oldTZ;}
});