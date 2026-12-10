'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw'),core=x=>require(path.join(raw,x+'.js'));
const ERP=core('erp-core'),F=core('finance-core'),I=core('inventory-management292-core'),T=core('transport-management292-core'),R=core('recurring-expenses534-core');
const source=fs.readFileSync(path.join(raw,'erp.js'),'utf8');
const routines=['upsert','storeForm','bookForm','addInlineSupplier'].map(n=>source.split('\n').find(s=>s.startsWith(' function '+n+'('))).join('\n');
function forms(d) {
 const actor=d.users[0],fields={};
 const ctx={D:()=>d,U:()=>actor,C:ERP,uid:()=>crypto.randomUUID(),rows:k=>ERP.rows(d,k),find:(k,id)=>ERP.find(d,k,id),$:id=>({value:fields[id]||''}),
  right:(mod,op)=>ERP.requireRight(d,actor,mod,op),save(){},modal:(title,html,commit)=>commit(),table:()=>'',f:()=>'',sel:()=>'',esc:String,cur:()=>'YER',
  refreshSupplierPicker(){},toggleInlineSupplier(){},w:{}};
 const form=new vm.Script(routines+'\n;({storeForm,bookForm,addInlineSupplier})').runInNewContext(ctx);
 return {fields,form};
}
function initialize(d) {
 const actor=d.users[0],{fields,form}=forms(d);
 Object.assign(fields,{erpName:'المخزن الرئيسي',erpLocation:'الإدارة الرئيسية'});form.storeForm();
 const warehouse=d.schoolWarehouses.at(-1);
 Object.assign(fields,{erpInlineSupplierName:'مورد الكتب والأقمشة التجريبي',erpInlineSupplierRecord:'QA-SUP'});const supplier=form.addInlineSupplier();
 const fabric=I.itemSave(d,actor,{name:'قماش القميص',type:'supply',unit:'متر',sku:'QA-FABRIC'});
 const grade=d.classes.find(c=>c.gradeOrder===1||c.order===1);
 const kit=I.itemSave(d,actor,{id:'UNIFORM555-QA-SHIRT',name:'قميص الزي المدرسي',type:'uniform',unit:'قطعة',sku:'QA-SHIRT',uniformSupplyMode671:'manufactured',uniformGradeId571:grade.gradeId||grade.id});
 const driver=d.staff.find(x=>x.type==='سائق'),tailor=d.staff.find(x=>x.specialty==='الخياط');
 const bus=T.saveVehicle(d,actor,{name:'الحافلة التجريبية',internalNo:'QA-BUS',capacity:30,driverId:driver.id,contractMode692:'monthly',contractRate692:50000});
 T.saveSettings(d,actor,{...T.policy(d),billingCycle:'monthly'});
 return {warehouse:warehouse.id,supplier:supplier.id,bus:bus.id,driver:driver.id,tailor:tailor.id,fabric:fabric.id,kit:kit.id};
}
function annual(d,year,x,finance) {
 const u=d.users[0],start=2022+year,date=start+'-10-10',enrolled=d.enrollments.filter(e=>String(e.yearId)===String(year)&&e.active!==false),student=enrolled[0];
 const {fields,form}=forms(d);
 Object.assign(fields,{erpName:'كتاب التدريبات '+start,erpCode:'QA-BOOK-'+year,erpClass:student.classId,erpSubject:d.subjects[0].id,erpPrice:'3000'});form.bookForm();
 const book=d.schoolBooks.at(-1).id,gifts=enrolled.filter(e=>String(e.classId)===String(student.classId)&&e!==student).slice(0,5);
 const purchase=ERP.purchase(d,u,{id:'QA-BOOK-BUY-'+year,supplierId:x.supplier,warehouseId:x.warehouse,date,currency:'YER',lines:[{bookId:book,quantity:100,unitCost:2000,salePrice:3000}]});
 const invoice=ERP.invoice(d,u,{id:'QA-BOOK-SALE-'+year,studentId:student.studentId,classId:student.classId,date,term:'الفصل الأول',items:[{type:'book',bookId:book,warehouseId:x.warehouse,quantity:10,unitPrice:3000}]});
 F.postInvoiceJournal(d,u,invoice);
 for(const [i,en] of gifts.entries())ERP.distribute(d,u,{id:'GIFT-'+year+'-'+i,classId:en.classId,studentId:en.studentId,bookId:book,warehouseId:x.warehouse,date,received:true,freeDelivery:true,freeReason:'نسخة مجانية معتمدة'});
 F.post(d,u,{id:'QA-BOOK-PAY-'+year,number:'QA-BOOK-PAY-'+year,type:'payment',purchaseId:purchase.id,amount:50000,accountId:finance.cash,date});
 const fab=ERP.purchase(d,u,{id:'QA-FAB-BUY-'+year,supplierId:x.supplier,warehouseId:x.warehouse,date,lines:[{itemType:'other',name:'قماش القميص',unit:'متر',quantity:100,unitCost:200}]});
 I.receipt697(d,u,{sourceType:'fabricPurchase697',sourceId:fab.id,itemId:x.fabric,warehouseId:x.warehouse,receipt697:{lineIndex:0,factor:1}});
 const batch='QA-SHIRTS-'+year;
 I.custodyMove585(d,u,{supplyId:x.fabric,quantity:-100,warehouseId:x.warehouse,staffId:x.tailor,production672:{reference:batch,productId:x.kit,staffId:x.tailor,agreement:{pieces:50,labor:5000}}});
 const lot=I.receipt697(d,u,{sourceType:'uniformBatch697',sourceId:batch,warehouseId:x.warehouse,itemId:x.kit,quantity:50,receipt697:{labor:5000}});
 const sold=I.createItemInvoice(d,u,{id:'QA-SHIRT-SALE-'+year,yearId:year,date,studentId:student.studentId,itemType:'supply',itemId:x.kit,warehouseId:x.warehouse,quantity:10,unitPrice:1000,batchReceipt697:lot.id});
 F.post(d,u,{id:'QA-SHIRT-PAID-'+year,number:'QA-SHIRT-PAID-'+year,type:'receipt',invoiceId:sold.id,amount:sold.total,accountId:finance.cash,date});
 I.deliverStudentItem(d,u,{id:'QA-SHIRT-DEL-'+year,yearId:year,date,studentId:student.studentId,classId:student.classId,itemType:'supply',itemId:x.kit,warehouseId:x.warehouse,quantity:10,invoiceId:sold.id,deliveryType:'normal'});
 const route=T.saveRoute(d,u,{name:'مسار المدرسة '+year,code:'R'+year,busId:x.bus,driverId:x.driver,capacity:20,yearId:year,monthlyFee:15000,fee:15000});
 const stop=T.saveStop(d,u,{routeId:route.id,name:'محطة المدرسة',order:1,direction:'morning'});
 for(const e of enrolled.slice(0,5))T.directAssign(d,u,{studentId:e.studentId,yearId:year,classId:e.classId,routeId:route.id,busId:x.bus,driverId:x.driver,stopId:stop.id,subscriptionType:'both',fee:15000,date,isOnline:true});
 const hire={id:'QA-HIRE-'+year,action:'approveHire695',date,at:date+'T09:00:00.000Z',busId:x.bus,driverId:x.driver,amountCents:5000000,separateFromPayroll:true,effectsVersion535:1};
 R.apply(d,u,hire);const due=d.recurringDues534.find(x=>x.driverId===hire.driverId&&x.period===date.slice(0,7))||d.recurringDues534.at(-1);
 R.apply(d,u,{id:'QA-HIRE-PAY-'+year,action:'pay',date,at:date+'T11:00:00.000Z',obligationId:due.obligationId,accountId:finance.cash,allocations:[{dueId:due.id,amount:20000}],effectsVersion535:1});
 const transit=T.monthlyFinance695(d,u,{month:date.slice(0,7),busId:x.bus});assert.equal(transit.profit,25000);
 return {bookPurchases:purchase.total,booksSold:10,booksGifted:gifts.length,uniformMade:50,uniformSold:10,uniformSale:sold.total,uniformCost:lot.unitCost,transportRevenue:transit.revenue,transportHire:transit.hire,transportMargin:transit.profit,driverPaid:20000};
}
module.exports={initialize,annual,forms};
