'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),copy=x=>JSON.parse(JSON.stringify(x));
const Uniform=require('../../Resources/Raw/school-uniform555-core.js'),E=require('../../Resources/Raw/erp-core.js'),Finance=require('../../Resources/Raw/finance-core.js');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
function reportFixture(){
 const d=Q.fixture(),u=d.users[0],h=H.fixture();d.settings.schoolCode='SCH-SYNTHETIC587';h.I.init(d);
 Uniform.save(d,u,{gradeId:'LEVEL1',price:30000,tailorCost571:20000,tailorSupplierId:'SUP1',components:['قميص','بنطال'],directTailor584:true});
 const fee=Uniform.feeLink(d,u,{gradeId:'LEVEL1',classId:'C1',dueDate:'2026-11-01'});
 for(const studentId of ['S1','S2']){const invoice=E.invoice(d,u,{id:'UNIFORM587-'+studentId,studentId,classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}]});Finance.postInvoiceJournal(d,u,invoice);}
 d.financialAccounts[0].openingBalance=100000;
 const payment=Finance.settleSupplier(d,u,{id:'STATEMENT587',number:'PAY587',supplierId:'SUP1',date:'2026-10-25',accountId:'CASH1',method:'cash',currency:'YER',amount:30000});
 assert.equal(payment.amount,30000);
 return {d,u,h};
}
function statementContext(f){
 const c=vm.createContext({w:{SchoolUniform555:Uniform},D:()=>f.d,U:()=>f.u,Core:f.h.I,rows:k=>f.d[k]||[],name:r=>r?.name||r?.id||'—',same:(a,b)=>String(a)===String(b)});
 const s=read('Resources/Raw/inventory-management292.js');vm.runInContext(s.slice(s.indexOf('function uniformStatement587('),s.indexOf('function uniformStatementDialog587(')),c);return c;
}
test('tailor statement reads real liabilities and payments; distinct pupils, expected margin and filters do not change records',()=>{
 const f=reportFixture(),before=JSON.stringify(f.d),c=statementContext(f),r=copy(c.uniformStatement587('SUP1','YER'));
 // The 30,000 payment first clears an unrelated 5,000 textbook purchase;
 // 25,000 belongs to uniform costs, leaving 15,000 of uniform liabilities.
 assert.deepEqual(r.summaries,[[f.d.suppliers[0].name,'YER',2,2,40000,25000,15000,20000]]);
 assert.equal(r.details.length,2);assert.equal(r.details.reduce((sum,row)=>sum+row[7],0),25000);
 assert.equal(c.uniformStatement587('OTHER','YER').details.length,0);
 assert.equal(c.uniformStatement587('SUP1','USD').details.length,0);assert.equal(JSON.stringify(f.d),before);
 f.u.branchId='B1';f.u.isFullAdmin=false;assert.throws(()=>c.uniformStatement587(),/العامة/);
});
test('summary keeps currencies and supplier identities separate and counts each pupil once',()=>{
 const f=reportFixture(),c=statementContext(f),real=Uniform.financialRows571(f.d);
 c.w={SchoolUniform555:{financialRows571:()=>[...real,{...real[0],currency:'USD',recognizedCost:20,paid:5,remaining:15,margin:10},{...real[0],supplierId:'OTHER',recognized:false,recognizedCost:null,paid:0,remaining:null,margin:null}]}};
 const r=copy(c.uniformStatement587());assert.equal(r.summaries.length,3);
 assert.deepEqual(r.summaries.find(row=>row[1]==='USD').slice(2),[1,1,20,5,15,10]);
 const unrecognized=r.summaries.find(row=>row[0]==='—');assert.deepEqual(unrecognized.slice(2),[1,0,0,0,0,0]);
});
function projector(db,user){
 const C=require('../../Resources/Raw/portal-core.js'),s=read('ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-rules.js'),start=s.indexOf('function projectScoped355(x)'),end=s.indexOf(" if(role==='driver'){",start);
 const c=vm.createContext({C,rows:(d,k)=>d?.[k]||[],same:(a,b)=>String(a)===String(b),copy,account:(d,u)=>d.users.find(x=>x.id===u.id)});
 vm.runInContext(s.slice(start,end)+'throw Error("Unexpected role");}',c);return copy(c.projectScoped355({database:db,actor:user}).database);
}
test('tailor receives the exact distinct student count without student ids, school revenue or another supplier',()=>{
 const f=reportFixture(),tailor={id:'TAILOR587',role:'tailor',tailorSupplierId:'SUP1',active:true,dataScope:'assigned'};f.d.users.push(tailor);
 f.d.students[0].name=f.d.students[1].name='Identical synthetic names';
 const own=f.d.invoices.find(i=>i.id==='UNIFORM587-S1');own.items.push({...own.items[0]});
 f.d.invoices.push({...copy(own),id:'OTHER-SUPPLIER',items:own.items.map(i=>({...i,uniform571:{...i.uniform571,supplierId:'UNRELATED'}}))});
 const before=JSON.stringify(f.d),out=projector(f.d,tailor);assert.equal(out.tailorWork568.studentCount587,2);assert.equal(out.tailorWork568.billedOrders571.length,3);
 const text=JSON.stringify(out);for(const key of ['studentId','UNRELATED','netBilled','expectedMargin','openingBalance'])assert(!text.includes(key),key);
 assert.equal(JSON.stringify(f.d),before);f.d.suppliers[0].active=false;assert.equal(projector(f.d,tailor).tailorWork568.studentCount587,0);
});
test('tailor print uses only its projected account, escapes text and refuses a different identity',()=>{
 const f=reportFixture(),u={id:'TAILOR587',name:'<Tailor>',role:'tailor',tailorSupplierId:'SUP1',active:true,dataScope:'assigned'};f.d.users.push(u);
 const view=projector(f.d,u),c=vm.createContext({D:()=>view,U:()=>u,C:{role:v=>v.role,same:(a,b)=>String(a)===String(b)},schoolName:()=>'Synthetic school',name:r=>r.name,esc:v=>String(v??'').replace(/</g,'&lt;'),fmt:Number,table:(heads,body)=>heads.join('|')+body});
 const s=read('Resources/Raw/portal.js');vm.runInContext(s.slice(s.indexOf('function tailorAccount587('),s.indexOf('function printTailorAccount587(')),c);
 assert.match(c.tailorAccount587(),/عدد طلاب الزي المفوتر: 2/);assert.match(c.tailorAccount587(),/&lt;Tailor>/);assert(!c.tailorAccount587().includes('هامش المدرسة'));
 u.tailorSupplierId='OTHER';assert.throws(()=>c.tailorAccount587(),/غير متاح/);
});
test('parent uniform notices include its children and exclude cancelled invoices and other pupils',()=>{
 const pupils=[{id:'A',name:'Synthetic child A'},{id:'B',name:'Synthetic child B'}],inv=(number,extra={})=>({number,items:[{name:'Uniform',uniform571:{version:571,measurementAddress:'<Shop>'}}],...extra});
 const invoices={A:[inv('A-OK'),inv('A-CANCEL',{status:'cancelled'})],B:[inv('B-OK')]},s=read('Resources/Raw/portal.js');
 const c=vm.createContext({S:{role:'parent'},allowed:()=>pupils,scoped:(key,p)=>invoices[p.id]||[],financialActive:Finance.active,name:r=>r.name,esc:v=>String(v??'').replace(/</g,'&lt;'),C:{same:(a,b)=>a===b}});
 vm.runInContext(s.slice(s.indexOf('function parentUniformNotices('),s.indexOf('function noticesBody(')),c);
 const html=c.parentUniformNotices(null);assert.match(html,/A-OK/);assert.match(html,/B-OK/);assert(!html.includes('A-CANCEL'));assert.match(html,/&lt;Shop>/);
 assert(!c.parentUniformNotices({id:'OTHER'}).includes('Uniform'));assert(!c.parentUniformNotices(pupils[0]).includes('B-OK'));
});
