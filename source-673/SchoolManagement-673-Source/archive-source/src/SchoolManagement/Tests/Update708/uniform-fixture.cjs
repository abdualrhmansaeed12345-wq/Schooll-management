'use strict';
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
const copy=H.copy;
function fixture(mode='manufactured',school='SCH-UNIFORM708'){
 const h=H.fixture(),db=Q.fixture({withTarget:false}),actor=db.users[0],ctx=h.ctx;
 db.settings.schoolCode=db.v12.tenant.schoolId=school;
 db.v12.notifications=[];db.invoices=[];db.bookPurchases=[];
 const I=ctx.SchoolInventoryManagement292Core,U=ctx.SchoolUniform555,E=ctx.SchoolErpCore,F=ctx.SchoolFinanceCore;
 I.init(db);ctx.SchoolAccountingV56Core.init(db);db.settings.inventoryManagement292.separationOfDuties=false;
 const f={h,ctx,db,actor,I,U,E,F,copy,mode};
 f.check=fn=>{const before=copy(db),r=fn();h.validate(h.packet(before,db));return r;};
 f.policy=()=>U.save(db,actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],uniformSupplyMode671:mode});
 f.link=()=>U.feeLink(db,actor,{gradeId:'LEVEL1',classId:'C1',dueDate:'2026-11-01'});
 f.bill=()=>{const invoice=E.invoice(db,actor,{id:'UNIFORM708-FEE',studentId:'S1',classId:'C1',date:'2026-11-05',term:'السنة كاملة',items:[{type:'fee',feePlanId:f.fee.id,quantity:1,unitPrice:1500}]});F.postInvoiceJournal(db,actor,invoice);return invoice;};
 f.setup=()=>{f.saved=f.check(f.policy);f.itemId=f.saved.parent.id;f.fee=f.check(f.link);f.invoice=f.check(f.bill);return f;};
 f.stock=()=>I.postMovement(db,actor,{itemType:'supply',itemId:f.itemId,warehouseId:'W1',yearId:db.settings.academicYearId,quantity:5,unitCost:1000,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'SYNTHETIC708'});
 f.delivery=()=>({id:'DELIVERY708-SYNTHETIC',studentId:'S1',classId:'C1',itemType:'supply',itemId:f.itemId,warehouseId:'W1',yearId:db.settings.academicYearId,invoiceId:f.invoice.id,quantity:1,deliveryType:'normal',size:'M'});
 f.production=()=>{
  db.suppliers.push({id:'TAILOR708',name:'Synthetic school contractor',active:true});
  db.schoolSupplies.push({id:'FAB708',type:'supply',name:'Synthetic fabric',unit:'متر',active:true});
  I.postMovement(db,actor,{itemType:'supply',itemId:'FAB708',warehouseId:'W1',yearId:db.settings.academicYearId,quantity:100,unitCost:10,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'RAW708'});
  return f.check(()=>I.custodyMove585(db,actor,{supplyId:'FAB708',warehouseId:'W1',yearId:db.settings.academicYearId,quantity:-50,production672:{reference:'BATCH-708',productId:f.itemId,supplierId:'TAILOR708',agreement:{pieces:10,labor:500}}}));
 };
 f.cost=()=>U.recognizeProductionCost708(db,actor,{reference:'BATCH-708',date:'2026-11-05'});
 f.payment=()=>F.post(db,actor,{id:'PAY708',number:'PAY-708',type:'payment',date:'2026-11-05',method:'cash',accountId:'CASH1',purchaseId:f.purchase.id,amount:200,currency:'YER',exchangeRate:1,description:'Partial school tailoring payment'});
 return f;
}
module.exports={fixture,copy};
