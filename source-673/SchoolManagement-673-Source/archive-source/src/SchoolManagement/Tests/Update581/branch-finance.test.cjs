'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {environment,fixture}=require('../Office495/helpers.cjs');
const finance=require('../../Resources/Raw/finance-core.js');

test('branch login discards 10,000 out-of-branch students before copying their records',()=>{
 const {context}=environment(),{database,user,actor}=fixture('manager');
 user.officePermissions=actor.officePermissions={students:{view:true},academic:{view:true}};
 database.v12.roleTemplates250=[{id:"manager",active:true,permissions:user.officePermissions,scope:context.SchoolRolePermissions292Core.legacyScope()}];
 const result=()=>context.SchoolNativeApi337.officeProject403({database,actor});
 const expected=JSON.stringify(result());
 assert.ok(expected.includes('S1'));
 let copied=0;
 for(let i=0;i<10000;i++)database.students.push({id:'OTHER'+i,branchId:'B2',classId:'C2',get name(){copied++;return 'Synthetic pupil';}});
 assert.equal(JSON.stringify(result()),expected);
 assert.equal(copied,0);
});

test('dashboard excludes cancelled legacy Arabic invoices and updates an online invoice after partial payment',()=>{
 const invoice={id:'online',yearId:'Y1',total:125,paid:0,source:'onlineRegistration'};
 const db={settings:{baseCurrency:'YER'},invoices:[invoice,{id:'cancelled',yearId:'Y1',total:75,status:'ملغاة'}]};
 assert.equal(finance.dashboardReceivables575(db,'Y1').due,125);
 invoice.paid=50;
 assert.equal(finance.dashboardReceivables575(db,'Y1').due,75);
});
