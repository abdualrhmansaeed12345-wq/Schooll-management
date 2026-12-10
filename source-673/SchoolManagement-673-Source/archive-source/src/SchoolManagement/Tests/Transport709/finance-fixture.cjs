'use strict';
const fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const {fixture}=require('../TransportRepair512/ui-fixture.cjs');
const {native,clone,D,validate,raw}=require('./fixture.cjs');
function finance(mode='monthly'){
 const db=fixture(),ctx=native();ctx.crypto=webcrypto;vm.runInContext(fs.readFileSync(raw+'/record-ids302.js','utf8'),ctx);
 const actor=db.users[0],T=ctx.SchoolTransportManagement292Core,E=ctx.SchoolErpCore,F=ctx.SchoolFinanceCore,R=ctx.SchoolRecurringExpenses534;
 db.invoices=[];db.transportAssignments=[];ctx.SchoolFeeSettings292.saveDefinition(db,actor,{id:'TUITION709',classId:'C1',yearId:'Y1',name:'رسوم الدراسة',amount:2000,dueDate:'2026-10-29',term:'الفصل الأول',feeType:'tuition',active:true});db.settings.transportManagement292.billingCycle='monthly';db.settings.transportManagement292.blockSensitiveOffline=false;
 const steps=[],date='2026-10-29';
 function step(name,action){const before=clone(db),result=action(),after=clone(db),changes=D.diff(before,after);validate(before,changes,actor);steps.push({name,before,after,changes});return result;}
 step('vehicle '+mode,()=>T.saveVehicle(db,actor,{...db.buses[0],plate:'',internalNo:'',studentCapacity:20,contractMode692:mode,contractRate692:mode==='owned'?0:2000}));
 const request={id:'INV709-'+mode,number:'INV709-'+mode,classId:'C1',studentId:'S1',date,dueDate:date,term:'الفصل الأول',items:[{type:'fee',feePlanId:'TUITION709',name:'رسوم الدراسة',quantity:1,unitPrice:2000},{type:'fee',isTransport:true,busId:'B1',routeId:'R1',quantity:1,unitPrice:3000}],discount:0};
 const invoice=step('invoice '+mode,()=>{const row=E.invoice(db,actor,request);F.postInvoiceJournal(db,actor,row);return row;});
 step('receipt '+mode,()=>F.post(db,actor,{id:'RC709-'+mode,number:'RC709-'+mode,type:'receipt',invoiceId:invoice.id,accountId:'CASH512',paymentMethod:'cash',date,amount:2500}));
 const commands=[];
 if(mode!=='owned'){
  const approve={id:'HIRE709-'+mode,action:'approveHire695',at:date+'T01:00:00.000Z',date,busId:'B1',driverId:'D1',amountCents:200000,separateFromPayroll:true,effectsVersion535:1};
  step('hire '+mode,()=>R.apply(db,actor,approve));commands.push(approve);
  const due=db.recurringDues534.at(-1),pay={id:'PAY709-'+mode,action:'pay',at:date+'T01:00:00.000Z',date,obligationId:due.obligationId,accountId:'CASH512',allocations:[{dueId:due.id,amount:500}],effectsVersion535:1};
  step('pay '+mode,()=>R.apply(db,actor,pay));commands.push(pay);
 }
 const fuel=step('fuel '+mode,()=>T.saveFuel(db,actor,{busId:'B1',date,quantity:10,unitPrice:30,odometer:5000,yearId:'Y1'}));
 step('post fuel '+mode,()=>T.postExpense(db,actor,{sourceType:'fuel',sourceId:fuel.id,date,accountId:'CASH512',isOnline:true}));
 return {db,actor,ctx,steps,commands,request,invoice,fuel,report:filter=>T.monthlyFinance695(db,actor,{yearId:'Y1',month:'2026-10',busId:'B1',...filter})};
}
module.exports={finance};
