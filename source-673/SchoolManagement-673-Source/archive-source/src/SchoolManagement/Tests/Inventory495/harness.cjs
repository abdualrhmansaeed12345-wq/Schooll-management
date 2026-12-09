'use strict';
// Pure, offline synthetic fixture. No child process, service, device, or network.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),root=path.resolve(__dirname,'../..');
const copy=x=>x==null?x:JSON.parse(JSON.stringify(x)),stamp='2026-11-05T02:00:00.000Z';
function fixture(options={}){
 const ctx=H.context448();ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[stamp]));}static now(){return Date.parse(stamp);}};
 const db=copy(JSON.parse(fs.readFileSync(path.join(root,'Tests/SyncAudit463/inventory-fixtures463.json'),'utf8')).policy_create.before);
 if(options.gift)db.invoices=[];
 if(options.actor)Object.assign(db.users[0],options.actor);
 db.settings.schoolCode='SCH-SYNTHETIC495';db.v12.notifications=[];
 const I=ctx.SchoolInventoryManagement292Core,E=ctx.SchoolErpCore,D=ctx.SchoolDelta250;
 I.init(db);
 // Gift scenarios start with the current authoritative chart already initialized.
 // Explicit missing-chart and remap tests still corrupt the fixture afterward.
 if(options.gift)ctx.SchoolAccountingV56Core.init(db);
 vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/operation-batch305.js'),'utf8'),ctx,{filename:'operation-batch305.js'});
 return {ctx,db,I,E,D,actor:db.users[0],B:ctx.SchoolOperationBatch305,
  delivery:{id:'DELIVERY-SYNTHETIC495',receiptNumber:'DLV-000001',studentId:'S1',classId:'C1',itemType:'book',itemId:'B1',warehouseId:'W1',yearId:'Y1',quantity:1,deliveryType:'normal',...options.gift?{freeDelivery:true,reason:'Synthetic approved textbook gift'}:{}},
  packet(before,after){const changes=copy(D.diff(before,after));return {before:copy(before),after:copy(D.apply(before,changes)),actor:copy(before.users[0]),changes,compactValidation350:true,operationId:'OP-SYNTHETIC-INVENTORY495'};},
  validate(packet){return copy(ctx.SchoolNativeApi337.validate(copy(packet)));}
 };
}
function repairFixture(){
 const ctx=vm.createContext({console,structuredClone,TextEncoder,TextDecoder,crypto:webcrypto,setTimeout,clearTimeout});ctx.window=ctx;
 for(const name of ['operation-delta250','sync-conflict305-core','sync-ack317'])vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
 return {ctx,D:ctx.SchoolDelta250,A:ctx.SchoolSyncAck317};
}
module.exports={root,copy,stamp,fixture,repairFixture};
