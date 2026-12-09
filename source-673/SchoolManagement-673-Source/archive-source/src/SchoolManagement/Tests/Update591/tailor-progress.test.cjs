'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const S=require('../StaffSync509/fixture.cjs'),Q=require('../Sync445/year-fixture.cjs'),H=require('../Inventory495/harness.cjs');
const U=require('../../Resources/Raw/school-uniform555-core.js'),I=require('../../Resources/Raw/inventory-management292-core.js'),E=require('../../Resources/Raw/erp-core.js'),A=require('../../Resources/Raw/account-management292.js'),F=require('../../Resources/Raw/finance-core.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8'),copy=structuredClone;
function fixture(){
 const d=Q.fixture({withTarget:false}),admin=d.users[0];d.settings.academicYearId=1;d.suppliers.push({id:'TAILOR591',name:'Synthetic tailor',phone:'000123',address:'Synthetic location',active:true},{id:'OTHER591',name:'Other',active:true});I.init(d);
 const tailor=A.save(d,admin,null,{name:'Synthetic tailor',username:'tailor591',role:'tailor',tailorSupplierId:'TAILOR591',active:true}).user;
 const other=A.save(d,admin,null,{name:'Other tailor',username:'other591',role:'tailor',tailorSupplierId:'OTHER591',active:true}).user;
 const student=d.students.find(s=>s.id==='S1');assert(student);student.guardianId='G591';
 d.users.push({id:'ST591',role:'student',studentId:student.id,active:true},{id:'P591',role:'parent',guardianId:'G591',active:true},{id:'P2591',role:'parent',guardianId:'G2591',active:true},{id:'FOREIGN591',role:'parent',guardianId:'UNRELATED591',active:true});
 d.guardianLinks=[{id:'GL591',studentId:student.id,guardianId:'G2591',active:true}];d.enrollments??=[];
 U.save(d,admin,{gradeId:'LEVEL1',price:30000,tailorCost571:20000,tailorSupplierId:'TAILOR591',components:['قميص','بنطال'],directTailor584:true});
 const fee=U.feeLink(d,admin,{gradeId:'LEVEL1',classId:'C1',dueDate:'2026-11-01'});
 const invoice=E.invoice(d,admin,{id:'INV591',studentId:student.id,classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}],discount:0});F.postInvoiceJournal(d,admin,invoice);
 const ctx=S.nativeRules().context;const op=(stage,u=tailor,extra={})=>({id:'P-SYNTHETIC591-'+stage,userId:u.id,type:'tailor_progress591',createdAt:'2026-10-25T12:00:00Z',payload:{invoiceId:invoice.id,feePlanId:fee.id,stage,...extra}});
 return {d,admin,tailor,other,student,invoice,fee,ctx,op,run:(u,o)=>ctx.SchoolNativeApi337.portal({database:d,actor:u,operation:o}),view:u=>ctx.SchoolNativeApi337.project({database:d,actor:u}).database.tailorWork568};
}
test('tailor progress is monotonic, idempotent, private and never changes financial documents',()=>{
 const f=fixture(),{d,tailor,other,admin,op,run,view}=f;
 const snapshot=Object.fromEntries(['invoices','bookPurchases','users','inventoryMovements292'].map(k=>[k,copy(d[k])]));
 assert.equal(view(tailor).billedOrders571[0].progress591,'pending');assert.equal(view(other).billedOrders571.length,0);
 assert.equal(view(tailor).supplierContact591.phone,'000123');assert.equal(view(tailor).supplierContact591.address,'Synthetic location');
 assert.throws(()=>run(tailor,op('ready')),/القياس/);
 assert.throws(()=>run(other,op('measured',other)),/خارج نطاق/);
 assert.throws(()=>run(admin,op('measured',admin)),/صلاحية/);
 assert.throws(()=>run(tailor,op('measured',tailor,{recipients:['FOREIGN591']})),/غير صالح/);
 run(tailor,op('measured'));run(tailor,{...op('measured'),id:'P-DIFFERENT-RETRY591'});assert.equal(d.v12.tailorProgress591.length,1);assert.equal(view(tailor).billedOrders571[0].progress591,'measured');
 run(tailor,op('ready'));run(tailor,{...op('ready'),id:'P-DIFFERENT-READY591'});assert.equal(d.v12.tailorProgress591.length,2);assert.equal(view(tailor).billedOrders571[0].progress591,'ready');
 const notes=d.v12.notifications.filter(n=>n.type==='uniform_progress591');assert.equal(notes.length,2);
 for(const note of notes){for(const id of [admin.id,'ST591','P591','P2591'])assert(note.recipients.includes(String(id)),id);assert(!note.recipients.includes('FOREIGN591'));assert(!note.recipients.includes(String(other.id)));assert.equal(note.public,false);}
 assert.match(notes[1].message,/000123/);assert.match(notes[1].message,/Synthetic location/);
 for(const [k,v] of Object.entries(snapshot))assert.deepEqual(d[k],v,k);
 const closed=copy(d);closed.settings.closedYearIds=[1];assert.throws(()=>f.ctx.SchoolNativeApi337.portal({database:closed,actor:tailor,operation:op('measured')}),/السنة/);
 const before=copy(d),after=copy(d);after.v12.tailorProgress591[0].stage='ready';const D=require('../../Resources/Raw/operation-delta250.js');assert.throws(()=>f.ctx.SchoolNativeApi337.validate({before,after,actor:admin,changes:D.diff(before,after)}),/سجل حالة التفصيل/);
});
test('tailor report uses actual uniform liabilities, progress, distinct pupils and financial/branch filters',()=>{
 const f=fixture();f.run(f.tailor,f.op('measured'));f.run(f.tailor,f.op('ready'));
 const source=read('Resources/Raw/reports-center292.js'),a=source.indexOf('function tailorReport591('),b=source.indexOf('function reportData(id)',a);assert(a>=0&&b>a);
 let permitted=true;const d=f.d,ctx=vm.createContext({w:{SchoolUniform555:U},D:()=>d,rows:k=>d[k]||[],vr:k=>d.v12[k]||[],yearId:()=>1,same:(a,b)=>String(a)===String(b),assertReferencePermission476:()=>{if(!permitted)throw Error('permission')},referenceScope476:r=>r.branchId!=='FORBIDDEN',indexed473:(t,id)=>(d[t]||[]).find(r=>r.id===id),studentBy:id=>d.students.find(s=>s.id===id),name:r=>r?.name||'',esc:String});
 vm.runInContext(source.slice(a,b),ctx);const summary=copy(ctx.tailorReport591('tailorSummary591')),detail=copy(ctx.tailorReport591('tailorDetails591'));
 assert.deepEqual(summary.rows[0].slice(1,9),['1','1','1','20000','0','20000','10000','0']);assert.equal(detail.rows[0][3],'تم التجهيز');
 f.invoice.branchId='FORBIDDEN';assert.equal(ctx.tailorReport591('tailorSummary591').rows.length,0);permitted=false;assert.throws(()=>ctx.tailorReport591('tailorSummary591'),/permission/);
});
test('tailor UI queues an exact status only for assigned projected invoice; no optimistic state mutation',()=>{
 const f=fixture(),work=f.view(f.tailor),d={tailorWork568:work},queued=[],c=vm.createContext({C:{role:u=>u.role,same:(a,b)=>String(a)===String(b)},D:()=>d,U:()=>f.tailor,pending:()=>queued,window:{confirm:()=>true},enqueue:(type,payload)=>queued.push({type,payload}),notify(){},render(){}});
 const source=read('Resources/Raw/portal.js'),a=source.indexOf('function tailorWork591('),b=source.indexOf('function tailorAccount587(',a);vm.runInContext(source.slice(a,b),c);
 assert.throws(()=>c.requestTailorProgress591({dataset:{id:'OTHER',fee:f.fee.id,stage:'measured'}}),/غير متاح/);
 c.requestTailorProgress591({dataset:{id:f.invoice.id,fee:f.fee.id,stage:'measured'}});assert.equal(queued.length,1);assert.equal(work.billedOrders571[0].progress591,'pending');assert.throws(()=>c.requestTailorProgress591({dataset:{id:f.invoice.id,fee:f.fee.id,stage:'ready'}}));
});
