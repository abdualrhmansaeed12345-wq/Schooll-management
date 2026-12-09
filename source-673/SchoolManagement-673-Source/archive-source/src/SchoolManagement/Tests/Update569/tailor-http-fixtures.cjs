'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),U=require('../../Resources/Raw/school-uniform555-core.js'),A=require('../../Resources/Raw/account-management292.js');
const copy=structuredClone;
function cases(){
 const out=[];
 for(const [index,mode] of ['active','inactive','missing'].entries()){
  const f=H.fixture(),d=f.db;
  d.v12.tenant??={};d.settings.schoolCode=d.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0');
  d.users[0].username='registrationadmin510';
  d.gradeLevels292=[{id:'G569',name:'الصف الأول الابتدائي',active:true}];
  d.suppliers=[{id:'TAILOR-S569',name:'Synthetic tailor supplier',active:true},{id:'OTHER-S569',name:'Other supplier',active:true}];
  const u=A.save(d,f.actor,null,{name:'Synthetic tailor',username:'tailorqa569',role:'tailor',tailorSupplierId:'TAILOR-S569',active:true}).user;
  d.students??=[];d.inventoryRequests292??=[];
  const before=copy(d);
  U.save(d,f.actor,{gradeId:'G569',price:12000,components:['قميص','بنطال'],tailorSupplierId:'TAILOR-S569',measurementAddress:'Synthetic shop'});
  if(mode==='inactive')before.suppliers[0].active=d.suppliers[0].active=false;
  if(mode==='missing')before.suppliers=d.suppliers=d.suppliers.filter(s=>s.id!=='TAILOR-S569');
  const input=f.packet(before,d);
  if(mode==='active'){f.validate(input);assert.equal(U.details(d,'G569').parent.tailorSupplierId,'TAILOR-S569');}
  else assert.throws(()=>f.validate(input),/خياط الزي المدرسي/);
  out.push({name:'tailor569.'+mode,accepted:mode==='active',tailorLogin569:mode==='active',tailorUserId:u.id,input,verifyTables:[['schoolSupplies'],['suppliers'],['invoices'],['inventoryMovements292']]});
 }
 return out;
}
if(require.main===module)fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:cases()}));
module.exports={cases};
