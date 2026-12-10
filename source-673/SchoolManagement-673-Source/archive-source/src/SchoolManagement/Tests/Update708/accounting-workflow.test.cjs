'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture,copy}=require('./uniform-fixture.cjs');
const {scenario}=require('./accounting-fixture.cjs');
test('708 raw → WIP → tailor advance → finished → delivery → return balances, freezes cost, and replays',()=>{
 const f=scenario(),{db,I,actor}=f;
 f.step(f.rawPurchase);f.step(f.rawReceipt);assert.equal(f.net('1104-BOOKS'),1000);assert.equal(f.net('5102-GENERAL'),0);assert.equal(f.stages().raw,1000);
 const unchanged=JSON.stringify(db);assert.throws(()=>I.custodyMove585(db,actor,{supplyId:'FAB708',warehouseId:'W1',quantity:-5}),/مرحلة|مرحل/);assert.equal(JSON.stringify(db),unchanged);
 assert.throws(()=>I.postMovement(db,actor,{itemType:'supply',itemId:'FAB708',warehouseId:'W1',quantity:5,movementType:'issue'}),/مرحل/);
 f.step(f.issue);assert.equal(f.stages().raw,0);assert.equal(f.stages().wip,1000);
 assert.throws(f.finish,/اعتمد/);f.purchase=f.step(f.cost);assert.equal(f.stages().wip,1500);assert.equal(f.net('5102-GENERAL'),0);
 f.step(()=>f.F.post(db,actor,{id:'FUND708',number:'R708-F',type:'receipt',date:'2026-11-05',method:'cash',accountId:'CASH1',amount:200,currency:'YER',partyName:'Synthetic school funder',description:'Synthetic school cash funding'}));f.step(f.payment);
 assert.equal(f.U.productionFinance708(db)[0].remaining,300);
 f.step(f.finish);assert.deepEqual(f.stages(),{raw:0,wip:0,finished:1500,cogs:0});
 const before=copy(db);const first=f.step(()=>I.deliverStudentItem(db,actor,f.delivery()));assert.equal(first.uniformAccounting708.totalCost,150);assert.equal(f.net('1104-BOOKS'),1350);
 // A second pupil buys one set: distinct physical receipts allow returning one
 // without changing or reversing the other's verified delivery.
 const secondInvoice=f.step(()=>{const inv=f.E.invoice(db,actor,{id:'UNIFORM708-FEE-2',studentId:'S2',classId:'C1',date:'2026-11-05',term:'السنة كاملة',items:[{type:'fee',feePlanId:f.fee.id,quantity:1,unitPrice:1500}]});f.F.postInvoiceJournal(db,actor,inv);return inv;});
 f.step(()=>I.deliverStudentItem(db,actor,{...f.delivery(),id:'DELIVERY708-SECOND',studentId:'S2',invoiceId:secondInvoice.id}));
 assert.equal(f.net('1104-BOOKS'),1200);assert.equal(f.stages().cogs,300);assert.equal(f.net('5102-GENERAL'),300);
 const replay=JSON.stringify(db);assert.equal(I.deliverStudentItem(db,actor,f.delivery()).id,first.id);assert.equal(JSON.stringify(db),replay);
 f.step(()=>I.returnStudentItem(db,actor,first.id,{reason:'Synthetic return one set'}));assert.equal(f.net('1104-BOOKS'),1350);assert.equal(f.stages().cogs,150);assert.equal(I.balance(db,'supply',f.itemId,'W1'),9);
 for(const entry of db.v12.journalEntries){const lines=db.v12.journalLines.filter(l=>l.journalId===entry.id);assert.equal(Math.round(lines.reduce((n,l)=>n+(l.debit||0)-(l.credit||0),0)*100),0);}
 const forged=copy(db);forged.v12.journalLines.find(l=>l.uniformStage708==='finished').debit+=1;assert.throws(()=>f.h.validate(f.h.packet(before,forged)));
});
test('ready-made uniform purchase capitalizes finished stock and consumes cost only on delivery',()=>{
 const f=scenario('readyPurchase');f.step(f.rawPurchase);f.step(f.rawReceipt);
 assert.equal(f.stages().finished,1500);assert.equal(f.net('5102-GENERAL'),0);assert.equal(f.net('1104-BOOKS'),1500);
 f.step(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery()));assert.equal(f.net('1104-BOOKS'),1350);assert.equal(f.net('5102-GENERAL'),150);
});
test('moving-average valuation agrees with posted raw value after differently priced receipt',()=>{
 const f=scenario(),{db,I,E,actor}=f;f.step(f.rawPurchase);f.step(f.rawReceipt);
 f.step(()=>I.custodyMove585(db,actor,{supplyId:'FAB708',warehouseId:'W1',quantity:-50,production672:{reference:'BATCH-708',productId:f.itemId,supplierId:'TAILOR708',agreement:{pieces:10,labor:500}}}));
 f.step(()=>E.purchase(db,actor,{id:'RAW-P708-SECOND',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:'Synthetic fabric',quantity:100,unit:'متر',unitCost:20}],paymentPlan:{cash:0,bank:0,credit:2000}}));
 f.step(()=>I.receipt697(db,actor,{sourceType:'fabricPurchase697',sourceId:'RAW-P708-SECOND',itemId:'FAB708',warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}}));
 assert.equal(f.stages().raw,2500);assert.equal(I.uniformStockCost708(db,'FAB708','W1',150,'raw').totalCost,2500);
 const valuation=I.valuation(db,{warehouseId:'W1'},actor).items.find(r=>r.itemId==='FAB708');assert.equal(valuation.quantity,150);assert.equal(valuation.value,2500);
});
test('first tracked production issue requires a positive agreement and rejects before mutation',()=>{
 const f=scenario();f.rawPurchase();f.rawReceipt();const before=JSON.stringify(f.db),base={supplyId:'FAB708',warehouseId:'W1',quantity:-50,production672:{reference:'BATCH-708',productId:f.itemId,supplierId:'TAILOR708'}};
 for(const agreement of [undefined,{pieces:10,labor:0},{pieces:0,labor:500}]){assert.throws(()=>f.I.custodyMove585(f.db,f.actor,{...base,production672:{...base.production672,...agreement?{agreement}:{}}}));assert.equal(JSON.stringify(f.db),before);}
});
test('two units on one invoice deliver in two receipts, honor cumulative balance, return one, and report delivered margin',()=>{
 const f=scenario(),{db,I,actor}=f;f.rawPurchase();f.rawReceipt();f.issue();f.purchase=f.cost();f.finish();
 const invoice=f.step(()=>I.createItemInvoice(db,actor,{id:'SPLIT708',date:'2026-11-05',studentId:'S2',itemType:'supply',itemId:f.itemId,warehouseId:'W1',quantity:2,unitPrice:250,batchReceipt697:db.inventoryMovements292.find(r=>r.sourceType==='uniformBatch697').id}));
 const input={...f.delivery(),id:'SPLIT-DEL1',studentId:'S2',invoiceId:invoice.id};
 const before=JSON.stringify(db),initial=f.U.stockFinance708(db,actor);assert.equal(initial.totals.postedCost,0);assert.equal(initial.totals.deliveredRevenue,0);assert.equal(JSON.stringify(db),before);
 f.step(()=>I.deliverStudentItem(db,actor,input));f.step(()=>I.deliverStudentItem(db,actor,{...input,id:'SPLIT-DEL2'}));
 assert.equal(I.balance(db,'supply',f.itemId,'W1'),8);assert.equal(db.inventoryReservations292.at(-1).consumedQuantity,2);
 assert.throws(()=>I.deliverStudentItem(db,actor,{...input,id:'SPLIT-DEL3'}),/كمية/);
 let report=f.U.stockFinance708(db,actor,{warehouseId:'W1'});assert.equal(report.totals.deliveredRevenue,500);assert.equal(report.totals.postedCost,300);assert.equal(report.totals.margin,200);
 f.step(()=>I.returnStudentItem(db,actor,input.id,{reason:'Return one of two deliveries'}));report=f.U.stockFinance708(db,actor,{warehouseId:'W1'});assert.equal(report.totals.deliveredRevenue,250);assert.equal(report.totals.postedCost,150);assert.equal(report.totals.margin,100);assert.equal(report.stages.finished,1350);
 const restricted={id:'BR708',role:'admin',name:'Branch manager',branchId:'B-OTHER',active:true};assert.equal(f.U.stockFinance708(db,restricted).rows.length,0);assert.equal(f.U.stockFinance708(db,actor,{warehouseId:'UNAUTHORIZED'}).rows.length,0);
});
test('report enforces role-template selected branches even without user.branchId',()=>{
 const f=scenario(),{db}=f;db.schoolWarehouses[0].branchId='B1';db.schoolWarehouses.push({id:'W2',branchId:'B2',name:'Other branch stock',active:true});
 db.v12.journalLines.push({id:'SCOPE-708-LINE',yearId:db.settings.academicYearId,warehouseId:'W2',uniformStage708:'finished',debit:999999,credit:0});
 const user={id:'SCOPE708',name:'Scoped report user',role:'scopeaudit708',active:true,roleTemplatePermissions:{inventory:{view:true,viewCost:true}},roleTemplateScope:{branchMode:'selected',branchIds:['B1'],dataTypes:['academic','financial'],academicYearMode:'all',financialYearMode:'all',dataScope:'school'}};
 assert.equal(f.ctx.SchoolRolePermissions292Core.recordAllowed(db,user,db.schoolWarehouses[1],{module:'inventory'}),false);
 const before=JSON.stringify(db),report=f.U.stockFinance708(db,user);assert.deepEqual(copy(report.warehouseIds),['W1']);assert.equal(report.stages.finished,0);assert.equal(JSON.stringify(db),before);
});
