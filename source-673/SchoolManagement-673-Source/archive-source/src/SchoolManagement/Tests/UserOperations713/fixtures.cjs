'use strict';

const {fixture: school}=require('../Transport509/fixture.cjs');

function fixture(){
  const db=school();
  db.v12.branches250=[
    {id:'BR-A',name:'فرع النور',active:true},
    {id:'BR-B',name:'فرع الأمل',active:true}
  ];
  db.financialAccounts=[
    {id:'A-CASH',name:'صندوق النور',type:'cash',branchId:'BR-A',currency:'YER',active:true},
    {id:'B-CASH',name:'صندوق الأمل',type:'cash',branchId:'BR-B',currency:'YER',active:true},
    {id:'BANK',name:'بنك المدرسة',type:'bank',currency:'YER',active:true},
    {id:'OLD',name:'صندوق متوقف',type:'cash',branchId:'BR-A',active:false},
    {id:'DEL',name:'صندوق سابق',type:'cash',branchId:'BR-A',deletedAt:'2026-10-01T00:00:00Z'}
  ];
  db.staff.push({id:'STAFF713',name:'محاسب تجريبي',branchId:'BR-A',active:true});
  db.users.push({
    id:'CASH713',name:'محاسب تجريبي',username:'qa.cashier',role:'cashier',active:true,staffId:'STAFF713',
    branchId:'BR-A',dataScope:'branch',financialAccountId:'A-CASH',allowedFinancialAccountIds:['A-CASH','BANK'],
    email:'qa.cashier@example.invalid',phone:'770100713',emailVerified:true,phoneVerified:true,
    blockedUntil:'2099-12-31T12:00:00.000Z',blockReason:'مراجعة إدارية',sessionVersion:5,
    mustChangePassword:false,forcePasswordChange:true,
    officePermissions:{finance:{view:true,add:true,print:true},reports:{view:true,export:false,approve:false},schoolCustom713:{view:true}}
  });
  db.v12.accountAudit292=[];
  return db;
}

const target=db=>db.users.find(u=>u.id==='CASH713');

module.exports={fixture,target};
