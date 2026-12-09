'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm'),fs=require('node:fs');
const root=path.resolve(__dirname,'../..'),E=require('../EnrollmentSync477/http-cases.cjs'),A=require('../Sync445/history-actions.cjs'),S=require('../StaffSync509/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const U=require('../../Resources/Raw/school-uniform555-core.js'),I=require('../../Resources/Raw/inventory-management292-core.js');
const local=require('../../Resources/Raw/local-business-rules512.js');
const copy=structuredClone,instant='2027-11-26T10:00:00.000Z';
function freeze(ctx){ctx.fixed589=Date.parse(instant);vm.runInContext('globalThis.Date=class extends Date {constructor(...a){super(...(a.length?a:[fixed589]));}static now(){return fixed589;}}',ctx);}
test('direct tailoring service is packaged and registered in both validation environments',()=>{
 const project=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj'),'utf8');
 assert.match(project,/school-uniform555-core\.js/);
 const native=S.nativeRules().context;
 assert.equal(typeof native.SchoolUniform555?.recognizeCost571,'function');
 const manifest=require('../../Tools/LocalValidation512/sources512.json');
 assert(manifest.sources.some(s=>s.path==='Resources/Raw/school-uniform555-core.js'));
 assert.equal(local.sourceDigest,manifest.sourceDigest);
});
for(const browser590 of [false,true])test('electronic approval with direct uniform and exact fee input parity '+(browser590?'browser wrapper':'shared core'),()=>{
 const {db,target,policy,R}=E.fixture(root),admin=db.users[0];
 I.init(db);
 const gradeId=target.gradeLevelId;
 U.save(db,admin,{gradeId,price:30000,tailorCost571:20000,tailorSupplierId:'SUP1',components:['قميص','بنطال'],directTailor584:true});
 const fee=U.feeLink(db,admin,{gradeId,classId:target.id,dueDate:'2027-11-01'});
 R.savePeriod(db,admin,{...policy,open:true,minimumPayment:0,fees:[{id:'TUITION589',name:'رسوم دراسية',amount:100000}]});
 const parent=db.users.find(u=>u.id==='PARENT-EN477'),native=S.nativeRules().context;
 freeze(native);
 const id='REG-589-UNIFORM',payload={requestId:id,studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:['PLAN-'+fee.id],paidAmount:0};
 assert.equal(native.SchoolNativeRegistration392.apply399(db,parent,{id:'P-589-UNIFORM',type:'registration_request',userId:parent.id,createdAt:instant,payload},null),true);
 const before=copy(db),env=A.environment(db),actor=env.currentUser;
 freeze(env);
 if(browser590){vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/fee-policy250.js'),'utf8'),env);env.SchoolFeePolicy250Integration.install();assert.equal(env.SchoolErpCore.invoice.__fee250,true);}
 const out=env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
 assert.equal(out.request.status,'approved');
 const line=out.invoice.items.find(i=>i.feePlanId===fee.id);assert.equal(line.uniform571.unitCost,20000);
 const input=out.invoice.request.items.find(i=>i.feePlanId===fee.id);assert.equal(typeof input.allowDiscount,'boolean');assert.equal(typeof input.minimumPayment,'number');
 const cost=db.bookPurchases.filter(p=>p.uniformInvoiceId571===out.invoice.id);assert.equal(cost.length,1);assert.equal(cost[0].total,20000);assert.equal(cost[0].supplierId,'SUP1');
 assert.equal(U.financialRows571(db).find(r=>r.invoiceId===out.invoice.id).recognizedCost,20000);
 const packet=Q.packet({c:env,u:actor},before,db);
 native.SchoolNativeApi337.validate(copy(packet));
 assert.equal(local.check(copy(packet)).ok,true);
 const retry=env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
 assert.equal(retry.invoice.id,out.invoice.id);assert.equal(db.bookPurchases.filter(p=>p.uniformInvoiceId571===out.invoice.id).length,1);
});
