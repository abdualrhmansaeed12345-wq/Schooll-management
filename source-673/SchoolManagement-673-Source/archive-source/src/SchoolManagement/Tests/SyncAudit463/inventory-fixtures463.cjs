'use strict';
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),ctx=H.context448(),I=ctx.SchoolInventoryManagement292Core,D=ctx.SchoolDelta250,stamp='2026-10-30T03:30:00.000Z',copy=x=>JSON.parse(JSON.stringify(x));
function clock(fn){const Real=ctx.Date||Date;try{ctx.Date=class extends Real{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};return fn();}finally{ctx.Date=Real;}}
function base(){const d=H.seed448(ctx);I.init(d);return copy(d);}
function input(before,after,name='inventory463'){const x=copy(H.packet448(ctx,before,after,name));x.after=copy(D.apply(x.before,x.changes));return x;}
function policy(d,u,extra={}){return I.saveSettings(d,u,{...I.policy(d),mode:'advanced',reorderLeadDays:20,...extra});}
function reference(d,u,kind='category',extra={}){return I.referenceSave(d,u,kind,{id:kind==='unit'?'UNIT463':'CAT463',name:kind==='unit'?'Synthetic unit':'Synthetic category',code:kind==='unit'?'U463':'C463',...extra});}
function fixture(kind='policy',action='create'){
 const before=base();if(action!=='create')clock(()=>kind==='policy'?policy(before,before.users[0]):reference(before,before.users[0],kind));
 const after=copy(before);clock(()=>kind==='policy'?policy(after,after.users[0],{reorderLeadDays:action==='create'?20:30}):reference(after,after.users[0],kind,action==='disable'?{active:false}:action==='update'?{name:'Updated synthetic reference'}:{}));return input(before,after,kind+'-'+action);
}
function tamperedPolicy(){const x=fixture();for(const value of [x.after.settings.inventoryManagement292,x.after.inventoryPolicies292[0],x.after.v12.operationLedger.at(-1).after])value.reorderLeadDays=999;x.changes=copy(D.diff(x.before,x.after));return x;}
function smuggledMovement(){const x=fixture();x.after.inventoryMovements292.push({id:'SPOOFED-MOVEMENT463',quantity:99});x.changes=copy(D.diff(x.before,x.after));return x;}
function permissionDenied(){const x=fixture();Object.assign(x.before.users[0],{role:'teacher',isFullAdmin:false});x.after.users[0]=copy(x.before.users[0]);x.actor=copy(x.before.users[0]);return x;}
module.exports={base,fixture,tamperedPolicy,smuggledMovement,permissionDenied,input,copy,ctx,I,D,clock};
