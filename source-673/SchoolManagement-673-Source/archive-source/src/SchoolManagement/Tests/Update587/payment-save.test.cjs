'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Finance=require('../../Resources/Raw/finance-core.js'),Q=require('../Sync445/year-fixture.cjs');
function harness(){
 const db=Q.fixture();db.bookPurchases.push({...structuredClone(db.bookPurchases[0]),id:'SECOND587',date:'2026-10-02'});db.financialAccounts[0].openingBalance=20000;
 const form={dataset:{}},messages=[],dialog={removed:0,remove(){this.removed++;}},nodes={sfSupplier583:{value:'SUP1'},sfForm:form,sfDialog:dialog};
 const w={__schoolNativeHost:true,saveDb:()=>true,SchoolOfflineData:{committed:async()=>true},toast:msg=>messages.push(msg)};
 const c=vm.createContext({w,C:Finance,D:()=>db,U:()=>db.users[0],$:id=>nodes[id],structuredClone,show(){},route:'financeV8'});
 const s=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/finance-ui.js'),'utf8');vm.runInContext(s.slice(s.indexOf('async function paySupplier('),s.indexOf('function applyPurchase583(')),c);
 const payload={id:'SAVE587',number:'PV587',date:'2026-10-25',accountId:'CASH1',method:'cash',currency:'YER',amount:6500};
 return {db,form,messages,dialog,w,save:()=>c.paySupplier(payload,form)};
}
test('ambiguous native confirmation keeps the original supplier payment and retry never posts twice',async()=>{
 const h=harness();h.w.SchoolOfflineData.committed=async()=>false;await assert.rejects(h.save(),/لم يتأكد/);
 assert.equal(h.dialog.removed,0);assert.equal(h.messages.length,0);assert.deepEqual(h.db.bookPurchases.map(p=>p.paid),[5000,1500]);
 const vouchers=h.db.financialVouchers.length,journals=h.db.v12.journalEntries.length;
 h.w.SchoolOfflineData.committed=async()=>true;await h.save();assert.equal(h.dialog.removed,1);assert.equal(h.messages.length,1);
 assert.equal(h.db.financialVouchers.length,vouchers);assert.equal(h.db.v12.journalEntries.length,journals);assert.deepEqual(h.db.bookPurchases.map(p=>p.paid),[5000,1500]);
});
test('a local preflight rejection restores finances and keeps the editor for a safe retry',async()=>{
 const h=harness(),before=JSON.stringify(h.db);h.w.saveDb=()=>false;await assert.rejects(h.save(),/حفظ السداد/);
 assert.equal(JSON.stringify(h.db),before);assert.equal(h.dialog.removed,0);assert.equal(h.messages.length,0);
 h.w.saveDb=()=>true;await h.save();assert.deepEqual(h.db.bookPurchases.map(p=>p.paid),[5000,1500]);
});
