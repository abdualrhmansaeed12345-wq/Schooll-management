'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),H=require('../Inventory495/harness.cjs');
const I=require('../../Resources/Raw/inventory-management292-core.js'),U=require('../../Resources/Raw/school-uniform555-core.js'),D=require('../../Resources/Raw/operation-delta250.js');
const cases=[],stamp='2026-11-24T12:00:00.000Z';
function hash(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193);return('00000000'+(h>>>0).toString(16)).slice(-8);}
function seed(index){
 const f=H.fixture(),d=f.db,u=f.actor,school='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0');
 d.settings.schoolCode=school;d.v12.tenant??={};d.v12.tenant.schoolId=school;u.username='registrationadmin510';
 d.gradeLevels292=[{id:'GRADE567',name:'الثالث الابتدائي',active:true}];
 d.v12.auditChain=[];d.v6AuditLog=[];audit(d,u,'ORIGINAL','عملية قديمة محفوظة','2026-11-05T02:00:00.000Z');
 return f;
}
function audit(d,u,id,action,at=stamp){
 const row={id:'AUD-'+id,at,userId:u.id,user:u.name||u.username,username:u.username,action,detail:'',prev:d.v12.auditChain[0]?.hash||''};
 row.hash=hash([row.at,row.user,row.action,row.detail,row.prev].join('|'));d.v12.auditChain.unshift(row);
 d.v6AuditLog.unshift({id:'AUDIT-'+id,createdAt:row.at,userId:u.id,username:u.username,action});
}
const tables=['schoolSupplies','inventoryPolicies292','inventoryCategories292','inventoryUnits292','inventoryMovements292','inventoryReservations292','invoices','financialVouchers','payments','v6AuditLog','v12.auditChain','v12.operationLedger','v12.journalEntries','v12.journalLines'].map(x=>x.split('.'));
function add(name,f,b,a,accepted){
 const changes=D.diff(b,a),input={before:b,after:D.apply(b,changes),changes,actor:b.users[0],compactValidation350:true};
 if(accepted)f.validate(input);else assert.throws(()=>f.validate(input));
 cases.push({name:'inventory567.'+name,accepted,input,verifyTables:tables});
}
for(const mode of ['item','uniform','tampered-legacy','tampered-chain','invalid-hash']){
 const f=seed(cases.length),d=f.db,b=structuredClone(d);
 if(mode==='uniform')U.save(d,f.actor,{gradeId:'GRADE567',price:16000,components:['قميص','بنطال']});
 else I.itemSave(d,f.actor,{id:'ITEM567',name:'صنف اختبار',sku:'QA-567',type:'uniform',salePrice:500,active:true});
 audit(d,f.actor,'NEW','حفظ تعريف مخزون');
 if(mode==='tampered-legacy')d.v6AuditLog.find(x=>x.id==='AUDIT-ORIGINAL').action='forged';
 if(mode==='tampered-chain')d.v12.auditChain.find(x=>x.id==='AUD-ORIGINAL').action='forged';
 if(mode==='invalid-hash')d.v12.auditChain[0].hash='forged';
 const accepted=['item','uniform'].includes(mode);
 add(mode,f,b,d,accepted);
 if(!accepted)cases.at(-1).expectedErrorCodes534=['BUSINESS_RULE_REJECTED','DOMAIN_GUARD_NOT_PORTED','VALIDATION_FAILED','YEAR_AUDIT_HISTORY_IMMUTABLE','AUDIT_HISTORY_IMMUTABLE'];
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));console.log(JSON.stringify({cases:cases.length}));
