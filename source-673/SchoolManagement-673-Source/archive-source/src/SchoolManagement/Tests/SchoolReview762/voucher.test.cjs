'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const F=require('../../Resources/Raw/finance-core.js'),Q=require('../Sync445/year-fixture.cjs');
const ui=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/finance-ui.js'),'utf8');
function form(type='receipt',correction=false){
 const db=Q.fixture(),actor=db.users[0],messages=[],offers=[],button={textContent:'حفظ'},d={};
 db.financialAccounts[0].openingBalance=20000;
 for(const [k,value] of Object.entries({Number:'NEW762',Date:'2026-11-01',Method:'cash',Account:'CASH1',Party:'Synthetic',Amount:'45',Currency:'YER',ExchangeRate:'1',ReceiptKind:'income',PaymentKind:'schoolExpense',Category:'QA',Reference:'',Description:'QA'}))d['sf'+k]={value};
 if(correction)F.post(db,actor,{id:'old',number:'OLD762',date:'2026-11-01',type,accountId:'CASH1',amount:40,currency:'YER',method:'cash',receiptKind:'income',category:'QA',partyName:'Synthetic'});
 const f=d.sfForm={dataset:correction?{correctId:'old'}:{},querySelector:()=>button,querySelectorAll:()=>[d.sfAmount]};
 d.sfDialog={remove:()=>{delete d.sfForm;}};d.sfError={};
 const w={__schoolNativeHost:true,__workspaceEpoch:1,db,currentUser:actor,saveDb:()=>true,SchoolOfflineData:{committed:async()=>true},toast:t=>messages.push(t),SchoolFinancePrint250:{offer:(k,id)=>offers.push(id)}};
 let calls=0,allow=true;
 const spy=fn=>(...args)=>{calls++;return fn(...args);};
 const ctx=vm.createContext({w,$:id=>d[id],U:()=>w.currentUser,D:()=>w.db,route:'financeV8',type,formType:type,formId:'v762',paymentKinds:{schoolExpense:{}},financeScope:()=>false,requireInvoice:false,
 C:{...F,post:spy(F.post),correct:spy(F.correct)},find:(k,id)=>F.rows(w.db,k).find(x=>F.same(x.id,id)),setTimeout:fn=>fn(),can:()=>allow,show(){},right:()=>{if(!allow)throw Error('denied');},requireOwnVoucher:()=>{}});
 const helper=ui.slice(ui.indexOf('function voucherOwner762('),ui.indexOf(' function open(type,invoiceId,'));
 const body=ui.slice(ui.indexOf('const owner762=voucherOwner762('),ui.indexOf('function refreshAccounts')).trim().slice(0,-1);
 vm.runInContext(helper+body,ctx);
 return {w,d,db,messages,offers,button,calls:()=>calls,deny:()=>{allow=false;},submit:()=>f.onsubmit({preventDefault(){}})};
}
for(const [type,correction] of [['receipt',false],['payment',false],['receipt',true]]){
 test(type+' correction='+correction+' retries only disk confirmation after uncertain ACK and preserves the exact journal',async()=>{
  const h=form(type,correction);let resolve;
  h.w.SchoolOfflineData.committed=()=>new Promise(r=>{resolve=r;});
  const first=h.submit();await h.submit();
  assert.equal(h.calls(),1,h.d.sfError.textContent);assert(h.button.disabled);assert(h.d.sfForm);assert.equal(h.messages.length+h.offers.length,0);
  resolve({ok:false});await first;assert(h.d.sfForm);assert(h.d.sfError.textContent);assert.equal(h.messages.length+h.offers.length,0);
  const image=JSON.stringify(h.db);h.w.SchoolOfflineData.committed=async()=>true;
  await h.submit();assert.equal(h.calls(),1);assert.equal(JSON.stringify(h.db),image);
  assert.equal(h.d.sfForm,undefined,h.d.sfError.textContent);assert.equal(h.messages.length,1);assert.deepEqual(h.offers,['v762']);
 });
}
test('missing native commit service fails before posting',async()=>{
 const h=form();delete h.w.SchoolOfflineData;await h.submit();assert.equal(h.calls(),0);assert(h.d.sfForm);assert(h.d.sfError.textContent);
});
for(const mode of ['false','rejected','thrown','promiseFalse'])test('save refusal '+mode+' cannot show success or post a second voucher',async()=>{
 const h=form();h.w.saveDb=()=>{if(mode==='thrown')throw Error('storage');if(mode==='rejected')return Promise.reject(Error('failed'));return mode==='false'?false:Promise.resolve(false);};
 await h.submit();assert(h.d.sfError.textContent);assert(h.d.sfForm);assert.equal(h.messages.length+h.offers.length,0);
 h.w.saveDb=()=>true;await h.submit();assert.equal(h.calls(),1);assert.equal(h.messages.length,1);
});
test('different workspace on late ACK cannot close, print or claim a successful save',async()=>{
 const h=form();h.w.SchoolOfflineData.committed=async()=>{h.w.__workspaceEpoch++;return true;};await h.submit();
 assert(h.d.sfForm);assert.equal(h.messages.length+h.offers.length,0);
});
test('revoked permissions and replaced vouchers cannot replay a pending correction',async()=>{
 for(const changed of [true,false]){
  const h=form('receipt',true);h.w.SchoolOfflineData.committed=async()=>false;await h.submit();
  if(changed)h.db.financialVouchers.find(x=>x.id==='v762').amount=41;else h.deny();
  h.w.saveDb=()=>{assert.fail('stale owner');};h.w.SchoolOfflineData.committed=async()=>true;
  await h.submit();assert(h.d.sfForm);assert.equal(h.calls(),1);assert.equal(h.messages.length+h.offers.length,0);
 }
});
