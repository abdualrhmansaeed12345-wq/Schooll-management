'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),R=require('../RegistrationSync510/cases.cjs'),Q=require('../SyncMutations470/fixtures.cjs'),S=require('../StaffSync509/fixture.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
// Preserve the 511 evidence. Separately pin the actual functions in the shipped index.
// SCHOOL_INDEX511 can supply a complete historical artifact for byte-level verification.
function verifiedLegacy(){
 const data=require('./legacy-accounting-functions511.json');
 const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 const archived=process.env.SCHOOL_INDEX511?fs.readFileSync(process.env.SCHOOL_INDEX511,'utf8'):null;
 const reviewed=[
  "5455196995b8341f13001e68dbda80a218074da0261624752dc7f43f70e272f7",
  "e1b55f389590a0879e45c707fae63a733d4b06b2dcfded03423ab1e02faba9b4",
  "52e52eedbe71423f890c3ccf562cc887e62353553e1dc97763de3cbb49822e19"
];
 assert.equal(data.format,511);assert.equal(data.fragments.length,reviewed.length);
 return data.fragments.map((f,i)=>{
  assert.equal(sha(f.code),f.sha256);
  if(archived!==null)assert(archived.includes(f.code),'historical 511 '+f.start);
  const start=index.indexOf(f.start),end=index.indexOf(f.end,start+f.start.length);
  assert.ok(start>=0&&end>start,f.start);
  const active=index.slice(start,end);
  assert.equal(sha(active),reviewed[i],f.start+' changed, review before running');
  return active;
 }).join('\n');
}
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
 const ui=fs.readFileSync(path.join(raw,'finance-ui.js'),'utf8'); Object.assign(c,{w:c,$:id=>nodes[id]||null,D:()=>db,U:()=>f.actor,C:c.SchoolFinanceCore,right:()=>{},type:'receipt',formType:'receipt',formId:'FIN-SYNTHETIC511',requireInvoice:false,route:'financeV8',paymentKinds:{schoolExpense:{}},find:(k,id)=>(db[k]||[]).find(x=>String(x.id)===String(id)),financeScope:()=>false,requireOwnVoucher:id=>assert(db.financialVouchers.some(v=>v.id===id)),show:()=>{},setTimeout:()=>0});
 for(const marker of ['function voucherOwner762(',' function open(type,invoiceId,','const owner762=voucherOwner762(','function refreshAccounts'])assert(ui.includes(marker),marker);
 const helpers=ui.slice(ui.indexOf("function voucherOwner762("),ui.indexOf(" function open(type,invoiceId,"));
 const bind=ui.slice(ui.indexOf("const owner762=voucherOwner762("),ui.indexOf("function refreshAccounts")).trim().slice(0,-1);
 vm.runInContext(helpers+bind+";this.submit511=$('sfForm').onsubmit;",c);
 const before=copy(db);return{...f,c,db,invoice,nodes,saves,toasts,before,submit:()=>c.submit511({preventDefault(){}}),validate:()=>S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c,u:f.actor},before,db)),scan:()=>c.SchoolFeePolicy250Integration.scan()};
}
module.exports={fixture,verifiedLegacy,copy};
