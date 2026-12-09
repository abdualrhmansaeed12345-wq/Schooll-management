'use strict';
const assert=require('node:assert/strict'),{fixture,copy}=require('./uniform-fixture.cjs');
function scenario(mode='manufactured',school){
 const f=fixture(mode,school).setup(),{db,I,E,F,actor}=f;
 db.suppliers.push({id:'TAILOR708',name:'Synthetic school contractor',active:true});
 if(mode==='manufactured')db.schoolSupplies.push({id:'FAB708',type:'supply',name:'Synthetic fabric',unit:'متر',active:true});
 f.rawPurchase=()=>E.purchase(db,actor,{id:'RAW-P708',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:mode==='manufactured'?'Synthetic fabric':f.saved.parent.name,quantity:mode==='manufactured'?100:10,unit:mode==='manufactured'?'متر':'قطعة',unitCost:mode==='manufactured'?10:150}],paymentPlan:{cash:0,bank:0,credit:mode==='manufactured'?1000:1500}});
 f.rawReceipt=()=>I.receipt697(db,actor,{sourceType:mode==='manufactured'?'fabricPurchase697':'readyUniformPurchase708',sourceId:'RAW-P708',itemId:mode==='manufactured'?'FAB708':f.itemId,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}});
 f.issue=()=>I.custodyMove585(db,actor,{supplyId:'FAB708',warehouseId:'W1',quantity:-100,production672:{reference:'BATCH-708',productId:f.itemId,supplierId:'TAILOR708',agreement:{pieces:10,labor:500}}});
 f.finish=()=>I.receipt697(db,actor,{sourceType:'uniformBatch697',sourceId:'BATCH-708',itemId:f.itemId,warehouseId:'W1',quantity:10,receipt697:{labor:500}});
 f.net=account=>Math.round(db.v12.journalLines.filter(l=>l.accountId===account).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100)/100;
 f.stages=()=>Object.fromEntries(['raw','wip','finished','cogs'].map(stage=>[stage,Math.round(db.v12.journalLines.filter(l=>l.uniformStage708===stage).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100)/100]));
 f.step=fn=>{const before=copy(db),result=fn();f.h.validate(f.h.packet(before,db));const groups=f.h.B.batches(f.h.D.diff(before,db),db,1).filter(g=>g.some(c=>c.ensureCollection!==true));assert.equal(groups.length,1,'operation and accounting must stay atomic');f.h.validate({before,after:f.h.D.apply(before,groups[0]),actor,changes:groups[0],compactValidation350:true});return result;};
 return f;
}

module.exports={scenario};
