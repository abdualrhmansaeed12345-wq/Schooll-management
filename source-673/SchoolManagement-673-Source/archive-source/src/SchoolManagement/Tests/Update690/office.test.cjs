'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {environment,fixture}=require('../Office495/helpers.cjs');
test('registrar sees branch students and can add within the branch without financial rights',()=>{
 const {context:c}=environment(),{database,user,actor}=fixture('registrar');
 user.dataScope='branch';
 const out=c.SchoolNativeOffice403.project({database,actor}).database;
 assert.deepEqual(Array.from(out.students,x=>x.id),['S1']);
 assert.ok(c.SchoolErpCore.can(database,user,'students','add'));
 assert.equal(c.SchoolErpCore.can(database,user,'finance','add'),false);
 assert.equal(out.financialVouchers?.length||0,0);
});
test('archivist keeps document access and cannot gain report exports or cash operations from old account flags',()=>{
 const {context:c}=environment(),{database,user}=fixture('archivist');
 user.officePermissions={reports:{view:true,export:true},finance:{view:true,add:true}};
 assert.ok(c.SchoolErpCore.can(database,user,'documents','view'));
 for(const [module,action] of [['reports','export'],['reports','view'],['finance','add']])
  assert.equal(c.SchoolErpCore.can(database,user,module,action),false);
});
test('accountant panels list delegated branch funds and keep payment actions',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/office.js'),'utf8');
 const start=source.indexOf('function accountantPanels(');
 const end=source.indexOf("d.addEventListener(",start);
 const context={U:()=>({branchId:'A',allowedFinancialAccountIds:['cash-A','cash-B']}),
  D:()=>({}),C:{can:()=>true,same:(a,b)=>a===b},esc:String,
  rows:()=>[{id:'cash-A',name:'Delegated A',branchId:'A'},{id:'cash-B',name:'Other B',branchId:'B'},{id:'private',name:'Unassigned',branchId:'A'}]};
 const render=vm.runInNewContext(source.slice(start,end)+';accountantPanels',context);
 const html=render([{route:'invoices',label:'Student invoices'}],[['receipt','Receipt']]);
 assert.match(html,/Delegated A/);
 assert.match(html,/data-of-quick="receipt"/);
 assert.match(html,/Student invoices/);
 assert.doesNotMatch(html,/Other B|Unassigned/);
});
