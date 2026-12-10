'use strict';
const fs=require('node:fs'),path=require('node:path'),fixture=require('./fixture.cjs'),Q=require('../Update534/fixture.cjs'),T=require('../../Resources/Raw/transport-management292-core'),F=require('../../Resources/Raw/finance-core');
const output=process.argv[2],src=path.resolve(__dirname,'../../Resources/Raw'),db=fixture(),u=db.users[0],date='2026-11-21';
const due=Q.run(db,'approveHire695',{date,busId:'BUS1',driverId:'DR',amountCents:5000000,separateFromPayroll:true,effectsVersion535:1}).value;
Q.run(db,'pay',{date,obligationId:due.obligationId,accountId:'CASH1',allocations:[{dueId:due.id,amount:20000}],effectsVersion535:1});
for(let i=1;i<=3;i++)F.post(db,u,{id:'RC'+i,number:'RC'+i,type:'receipt',invoiceId:'INV'+i,accountId:'CASH1',paymentMethod:'cash',date,amount:30000});
db.fuelTransactions292=[{id:'FUEL',busId:'BUS1',yearId:db.settings.academicYearId,date,total:5000,active:true}];
T.postExpense(db,u,{sourceType:'fuel',sourceId:'FUEL',accountId:'CASH1',date,isOnline:false});
fs.mkdirSync(output,{recursive:true});
const names=['portal-core','audit-log527-core','transport-management292-core','transport-management292'];
for(const n of names)fs.copyFileSync(path.join(src,n+'.js'),path.join(output,n+'.js'));
fs.writeFileSync(path.join(output,'index.html'),'<!doctype html><meta charset=utf-8><div id="content"></div><script>window.db='+JSON.stringify(db).replaceAll('<','\\u003c')+';window.currentUser=db.users[0];</script>'+names.map(n=>'<script src="'+n+'.js"></script>').join('')+`<script>
addEventListener('load',async()=>{try{
 const ui=SchoolTransportManagement292;ui.state.month='2026-11';ui.state.tab='vehicles';ui.render();
 document.querySelector('[data-tm292="monthly-vehicle695"]').click();
 const summaries=[...document.querySelectorAll('summary')].map(n=>n.textContent);
 for(const value of ['75,000','45,000','30,000','50,000','20,000','5,000'])if(!summaries.some(s=>s.includes(value)))throw Error(value+': '+summaries);
 if(!document.querySelector('[data-tm292="invoice695"]')||!document.querySelector('[data-tm292="voucher695"]'))throw Error('missing financial document');
 await fetch('/result',{method:'POST',body:'PASS monthly bus report, receipt references, hire and profit'});
 }catch(e){await fetch('/result',{method:'POST',body:'FAIL '+e.stack});}});
</script>`);
