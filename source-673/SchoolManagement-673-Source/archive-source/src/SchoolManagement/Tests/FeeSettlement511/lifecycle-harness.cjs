'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),R=require('../RegistrationSync510/cases.cjs'),Q=require('../SyncMutations470/fixtures.cjs'),S=require('../StaffSync509/fixture.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function verifiedLegacy(){const data=JSON.parse(fs.readFileSync(path.join(__dirname,'legacy-accounting-functions511.json'),'utf8')),index=path.join(raw,'index.html'),original=fs.existsSync(index)?fs.readFileSync(index,'utf8'):null;assert.equal(data.format,511);for(const f of data.fragments){assert.equal(crypto.createHash('sha256').update(f.code).digest('hex'),f.sha256);if(original){const start=original.indexOf(f.start),end=original.indexOf(f.end,start+f.start.length);assert.ok(start>=0&&end>start);assert.equal(original.slice(start,end),f.code);}}return data.fragments.map(f=>f.code).join('\n');}
function fixture({amount=810,apply=true}={}){
 const f=R.electronic({paid:0}),c=f.c,db=f.db,invoice=f.out.invoice,P=c.SchoolFeePolicy250;
 P.save(db,f.actor,{...db.v12.feePolicies250[0],fullPaymentDiscount:10});
 const saves=[],toasts=[],nodes={};
 const node=(id,value='')=>nodes[id]={id,value,dataset:{},textContent:'',innerHTML:'',addEventListener(){},remove(){delete nodes[id];},closest(){return {after:el=>{nodes[el.id]=el;}};}};
 for(const [id,value]of Object.entries({sfForm:'',sfDialog:'',sfError:'',sfNumber:'SYNTHETIC-RECEIPT511',sfDate:db.years.find(y=>y.id===2).start,sfMethod:'cash',sfAccount:'CASH1',sfInvoice:invoice.id,sfStudent:invoice.studentId,sfStaff:'',sfParty:'Synthetic pupil',sfAmount:String(amount),sfCurrency:'YER',sfExchangeRate:'1',sfCategory:'رسوم دراسية',sfReceiptKind:'invoice',sfPeriod:'',sfReference:'',sfDescription:'Synthetic receipt511'}))node(id,value);
 if(apply){node('sfFullSettlement250');nodes.sfFullSettlement250.checked=true;}
 c.document.getElementById=id=>nodes[id]||null;c.document.createElement=()=>({addEventListener(){},remove(){delete nodes[this.id];}});
 c.saveDb=reason=>{saves.push({reason,data:copy(db)});return true;};c.toast=m=>toasts.push(m);
 c.V12={};c.ensure=()=>{db.v12??={};};c.isOperational=()=>true;c.audit=()=>{};c.updateBell=()=>{};c.arr=k=>db[k]||[];c.num=x=>Number(x)||0;c.norm=x=>String(x).toLowerCase();c.now=()=>new Date().toISOString();c.date=()=>nodes.sfDate.value;c.id=list=>list.reduce((m,x)=>Math.max(m,Number(x.id)||0),0)+1;
 vm.runInContext(verifiedLegacy()+'\nwrapSave();reconcileAccounting(false);',c);
 vm.runInContext(fs.readFileSync(path.join(raw,'fee-policy250.js'),'utf8'),c);c.SchoolFeePolicy250Integration.install();
 const ui=fs.readFileSync(path.join(raw,'finance-ui.js'),'utf8'),handler=ui.match(/\$\('sfForm'\)\.onsubmit=(e=>\{[\s\S]*?\});\}\r?\nfunction refreshAccounts/);assert.ok(handler,'Actual financial UI submit handler');
 Object.assign(c,{w:c,$:id=>nodes[id]||null,D:()=>db,U:()=>f.actor,C:c.SchoolFinanceCore,right:()=>{},type:'receipt',formType:'receipt',formId:'FIN-SYNTHETIC511',requireInvoice:false,route:'financeV8',paymentKinds:{schoolExpense:{}},find:(k,id)=>(db[k]||[]).find(x=>String(x.id)===String(id)),financeScope:()=>false,show:()=>{},setTimeout:()=>0});
 vm.runInContext('this.submit511='+handler[1],c);
 const before=copy(db);return{...f,c,db,invoice,nodes,saves,toasts,before,submit:()=>c.submit511({preventDefault(){}}),validate:()=>S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c,u:f.actor},before,db)),scan:()=>c.SchoolFeePolicy250Integration.scan()};
}
module.exports={fixture,verifiedLegacy,copy};
