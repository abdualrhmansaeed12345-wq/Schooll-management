'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const years=require('../../Resources/Raw/year-closing292-core.js');
test('financial setup can create a new year without grades or a linked academic year',()=>{
 const db={settings:{},years:[],financialYears:[],v12:{}};
 const administrator={id:'A1',role:'admin',active:true,isFullAdmin:true};
 const input={name:'Financial 2027',start:'2027-01-01',end:'2027-12-31',status:'active',active:true};
 const row=years.saveFinancialYear(db,administrator,input);
 assert.equal(row.active,true);
 assert.deepEqual(row.academicYearIds,[]);
 assert.deepEqual(db.years,[]);
 assert.throws(()=>years.saveFinancialYear(db,administrator,{...input,name:'Overlap'}),/تتداخل/);
 assert.equal(db.financialYears.length,1);
});
