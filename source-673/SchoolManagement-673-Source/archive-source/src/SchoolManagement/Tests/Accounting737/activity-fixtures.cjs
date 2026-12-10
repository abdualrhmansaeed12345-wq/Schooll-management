'use strict';
const assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
const copy=H.copy;
function books737(){
 const h=H.fixture(),db=Q.fixture({withTarget:false}),ctx=h.ctx,E=ctx.SchoolErpCore,F=ctx.SchoolFinanceCore,I=ctx.SchoolInventoryManagement292Core,actor=db.users[0];
 I.init(db);ctx.SchoolAccountingV56Core.init(db);
 for(const key of ['invoices','bookPurchases','financialVouchers','payments','expenses'])db[key]=[];
 db.v12.journalEntries=[];db.v12.journalLines=[];
 const f={h,db,ctx,E,F,I,actor};
 f.step=action=>{const before=copy(db),result=action(),packet=h.packet(before,db);h.validate(packet);const groups=h.B.batches(packet.changes,db,1).filter(g=>g.some(c=>!c.ensureCollection));assert.equal(groups.length,1,'the document, costs and audit must remain one atomic operation');h.validate({...packet,changes:groups[0],after:h.D.apply(before,groups[0])});return result;};
 f.purchase=(more={})=>f.step(()=>E.purchase(db,actor,{id:'PUR737',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'book',bookId:'B1',quantity:4,unitCost:100}],paymentPlan:{cash:0,bank:0,credit:400},...more}));
 f.request=(more={})=>({id:'INV737',accountingVersion737:737,date:'2026-11-05',studentId:'S1',classId:'C1',term:'السنة كاملة',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:500}],...more});
 f.bill=more=>f.step(()=>E.invoice(db,actor,f.request(more)));
 f.delivery=invoiceId=>({id:'DEL737',studentId:'S1',classId:'C1',itemType:'book',itemId:'B1',warehouseId:'W1',yearId:db.settings.academicYearId,invoiceId,quantity:1,deliveryType:'normal'});
 f.net=account=>Math.round(db.v12.journalLines.filter(l=>l.accountId===account).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100)/100;
 f.sources=type=>db.v12.journalEntries.filter(j=>j.sourceType===type);
 f.checkBalanced=()=>{const chart=new Set(db.v12.accounts.map(a=>a.id));for(const j of db.v12.journalEntries){const lines=db.v12.journalLines.filter(l=>l.journalId===j.id);assert(lines.length>=2,j.id);assert.equal(Math.round(lines.reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100),0,j.id);for(const l of lines)assert(chart.has(l.accountId),l.accountId);}};
 return f;
}
module.exports={books737,copy};
