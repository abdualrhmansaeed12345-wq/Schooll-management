'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const A=require('../../Resources/Raw/accounting-v56-core.js'),Y=require('../Sync445/year-fixture.cjs'),B=require('../../Resources/Raw/operation-batch305.js'),D=require('../../Resources/Raw/operation-delta250.js');
const period={from:'2026-09-01',to:'2026-12-31',yearId:1};
test('debit and credit balances distinguish school receivables, supplier debts and staff dues without netting different parties',()=>{
 const d=Y.fixture(),u=d.users[0];
 const j=(description,lines)=>A.postJournal(d,u,{date:'2026-11-01',description,lines});
 j('Synthetic salary payable',[{accountId:'5101-SALARY',debit:100,credit:0},{accountId:'2102-SALARY',staffId:'STAFF593',debit:0,credit:100}]);
 j('Synthetic advance',[{accountId:'1105-ADVANCES',staffId:'STAFF593',debit:25,credit:0},{accountId:'1101-CASH',financialAccountId:'CASH1',credit:25,debit:0}]);
 j('Synthetic other pupil credit',[{accountId:'1101-CASH',financialAccountId:'CASH1',debit:30,credit:0},{accountId:'1103-AR',studentId:'S2',debit:0,credit:30}]);
 const before=structuredClone(d),r=A.debitCredit593(d,period),lookup=(id,party)=>r.rows.find(x=>x.accountId===id&&x.id===party);
 assert.equal(lookup('1103-AR','S1').receivable,600);assert.equal(lookup('1103-AR','S2').payable,30);assert.equal(lookup('2102-SALARY','STAFF593').payable,100);assert.equal(lookup('1105-ADVANCES','STAFF593').receivable,25);
 assert.equal(r.rows.reduce((n,x)=>n+x.receivable,0),r.receivable);assert.equal(r.rows.reduce((n,x)=>n+x.payable,0),r.payable);
 assert.deepEqual(d,before);
});
test('production batch groups new direct-tailor purchase with the invoice and its journal witnesses',()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'tailor593-')),file=path.join(folder,'fixture.json');
 try{cp.execFileSync(process.execPath,[path.resolve(__dirname,'../Update591/http-fixture.cjs'),file]);const input=JSON.parse(fs.readFileSync(file,'utf8')).cases[0].input,after=D.apply(input.before,input.changes),groups=B.batches(input.changes,after);
 const purchase=after.bookPurchases.find(p=>p.uniformInvoiceId571==='QA591-INVOICE');assert(purchase);
 const group=groups.find(g=>g.some(c=>c.path[0]==='bookPurchases'&&String(c.path[1]?.id)===String(purchase.id)));assert(group,'purchase group');
 assert(group.some(c=>c.path[0]==='invoices'&&c.path[1]?.id==='QA591-INVOICE'),'invoice must be in same group');
 const expected=after.v12.journalEntries.filter(j=>['QA591-INVOICE',purchase.id].includes(j.sourceId));assert(expected.length>=2);
 for(const j of expected)assert(group.some(c=>c.path[0]==='v12'&&c.path[1]==='journalEntries'&&c.path[2]?.id===j.id),'journal '+j.id);
 }finally{fs.rmSync(folder,{recursive:true,force:true});}
});
