'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const H=require('../Office495/helpers.cjs'),Inventory=require('../Inventory495/harness.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function officeFixture(){
 const {context:c}=H.environment(),{database:db,user}=H.fixture('accountant');
 Object.assign(user,{name:'محاسب تجريبي',financialAccountId:'CASH1',allowedFinancialAccountIds:['CASH1'],officePermissions:{finance:{view:true,add:true},books:{view:true,add:true},students:{view:true},reports:{view:true}}});
 db.financialAccounts=[{id:'CASH1',name:'صندوق الفرع',type:'cash',branchId:'B1',active:true},{id:'PRIVATE',name:'حساب خاص بفرع آخر',type:'bank',branchId:'B2',active:true}];
 db.v12.branches250=[{id:'B1',name:'الفرع الرئيسي',active:true},{id:'B2',name:'فرع خاص',active:true}];
 db.invoices=[{id:'I1',yearId:'Y1',classId:'C1',branchId:'B1',total:1000,paid:400,active:true},{id:'I2',yearId:'Y1',classId:'C2',branchId:'B2',total:777777,paid:0,active:true},{id:'I3',yearId:'Y2',classId:'C1',branchId:'B1',total:999999,paid:0,active:true}];
 const document={getElementById:()=>null,querySelector:()=>null,addEventListener(){}};
 Object.assign(c,{db,currentUser:user,document,SchoolErp:{esc:escape},SchoolNavigation:{catalog:()=>[{route:'students',label:'الطلاب'},{route:'financeV8',label:'السندات'},{route:'reportsV1393R',label:'تقارير العمل'}]}});
 let html='';c.setContent=(_title,content)=>{html=content;};
 vm.runInContext(fs.readFileSync(path.join(raw,'office.js'),'utf8'),c);
 return {c,db,user,render(){c.SchoolOffice.dashboard();return html;}};
}
test('accountant home retains permitted tabs and only assigned branch/account context',()=>{
 const f=officeFixture(),before=JSON.stringify(f.db),html=f.render();
 for(const panel of ['summary','students','payments','funds','reports'])assert.ok(html.includes('id="of-tab-'+panel+'"'));
 assert.ok(html.includes('صندوق الفرع'));assert.ok(!html.includes('حساب خاص بفرع آخر'));
 assert.ok(html.includes('الفرع الرئيسي'));assert.ok(!html.includes('فرع خاص'));
 assert.ok(html.includes('aria-selected="true"'));assert.ok(html.includes('role="tabpanel"'));
 assert.ok(!html.includes('777'));assert.ok(!html.includes('999'));
 assert.equal(JSON.stringify(f.db),before,'opening the home screen must not mutate business records');
});
test('accountant design preserves document and finance denial instead of exposing quick writes',()=>{
 const f=officeFixture();f.user.officePermissions.finance={view:false,add:false};f.user.officePermissions.books={view:false,add:false};
 const html=f.render();assert.ok(!html.includes('data-of-quick='));assert.ok(!html.includes('id="of-tab-funds"'));assert.ok(!html.includes('data-of-route="invoices"'));
});
function uniformFixture(){
 const f=Inventory.fixture();f.ctx.document={addEventListener(){}};
 vm.runInContext(fs.readFileSync(path.join(raw,'school-uniform-workspace708.js'),'utf8'),f.ctx);
 f.db.schoolWarehouses[0].branchId='B1';f.db.schoolWarehouses.push({id:'W2-708',branchId:'B2',active:true,name:'مخزن فرع آخر'});
 f.db.schoolSupplies.push({id:'U1-708',name:'زي الصف السادس',type:'uniform',warehouseId:'W1',branchId:'B1',active:true},{id:'U2-708',name:'زي فرع خاص',type:'uniform',warehouseId:'W2-708',branchId:'B2',active:true},{id:'U3-708',name:'زي فرع آخر بلا مخزن',type:'uniform',branchId:'B2',active:true});
 return f;
}
test('uniform workspace narrows item definitions and stock to selected branch and warehouse',()=>{
 const f=uniformFixture(),model=f.ctx.SchoolUniformWorkspace708.viewModel(f.db,f.actor,{yearId:'Y1',branchId:'B1',warehouseId:'W1'});
 assert.deepEqual(Array.from(model.items,x=>x.row.id),['U1-708']);
 assert.deepEqual(Array.from(model.warehouses,x=>x.id),['W1']);
 const html=f.ctx.SchoolUniformWorkspace708.render({db:f.db,user:f.actor,scope:{yearId:'Y1',branchId:'B1',warehouseId:'W1'}});
 assert.ok(html.includes('إدارة الزي المدرسي'));assert.ok(!html.includes('زي فرع خاص'));assert.ok(!html.includes('زي فرع آخر بلا مخزن'));
});
test('uniform workspace retains inventory access and cost visibility boundaries',()=>{
 const f=uniformFixture();
 assert.throws(()=>f.ctx.SchoolUniformWorkspace708.viewModel(f.db,{id:'P708',role:'parent',active:true},{}));
 const storekeeper={id:'STORE708',username:'store708',role:'storekeeper',active:true,branchId:'B1',officePermissions:{inventory:{view:true,add:false,edit:false,viewCost:false},finance:{view:false,add:false},books:{view:false,add:false,configure:false}}};
 const html=f.ctx.SchoolUniformWorkspace708.render({db:f.db,user:storekeeper,scope:{branchId:'B1',warehouseId:'W1'}});
 assert.ok(!html.includes('id="uw708-tab-reports"'));assert.ok(!html.includes('data-uw708="supplier-payment"'));assert.ok(!html.includes('data-im292="uniform-estimate669"'));assert.ok(!html.includes('data-uw708="new-uniform"'));
});
test('historical and closed years cannot launch current-year mutations from the uniform hub',()=>{
 const f=uniformFixture();
 for(const yearId of ['HISTORICAL708','Y1']){
  if(yearId==='Y1')f.db.settings.closedYearIds=['Y1'];
  const html=f.ctx.SchoolUniformWorkspace708.render({db:f.db,user:f.actor,scope:{yearId,branchId:'B1',warehouseId:'W1'}});
  assert.ok(html.includes('للقراءة فقط'));assert.ok(html.includes('id="uw708-tab-reports"'));
  for(const action of ['data-uw708="purchase"','data-uw708="supplier-payment"','data-uw708="new-uniform"','data-im292="delivery-new"','data-im292="uniform-production-cost708"'])assert.ok(!html.includes(action),action);
 }
});
test('selected role-template branches restrict warehouse context even without a user branch',()=>{
 const f=uniformFixture(),user={id:'SCOPED708',username:'scoped708',role:'storekeeper',active:true,roleTemplateScope:{branchMode:'selected',branchIds:['B1']},officePermissions:{inventory:{view:true,viewCost:true}}};
 const denied=f.db.schoolWarehouses.find(row=>row.id==='W2-708');
 assert.equal(f.ctx.SchoolRolePermissions292Core.recordAllowed(f.db,user,denied,{module:'inventory'}),false);
 const model=f.ctx.SchoolUniformWorkspace708.viewModel(f.db,user,{});
 assert.deepEqual(Array.from(model.warehouses,row=>row.id),['W1']);
 assert.deepEqual(Array.from(model.items,row=>row.row.id),['U1-708']);
});
module.exports={officeFixture,uniformFixture};
