'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),I=require('../../Resources/Raw/sync-issue415-core.js');
const change=(path,after)=>({path,beforeExists:false,afterExists:true,after});
const prefix='حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ';
function op(message,changes){return {operationId:'SYNTHETIC-OP463',entityType:'settings',payloadHash:'a'.repeat(64),payload:{changes},lastError:{code:'DOMAIN_GUARD_NOT_PORTED',message}};}
test('mixed settings save identifies rejected structural guard and exact record',()=>{
 const d={settings:{allowWithoutBirthCertificate:true},academicStages292:[{id:'STAGE463',name:'مرحلة تجريبية'}]},o=op(prefix+'academicStages292.',[change(['settings','allowWithoutBirthCertificate'],true),change(['academicStages292',{id:'STAGE463'}],d.academicStages292[0])]),snapshot=structuredClone(o),result=I.describe(o,d);
 assert.equal(result.table,'academicStages292');assert.equal(result.recordId,'STAGE463');assert.equal(result.route,'academicStructure292');assert.equal(result.recordName,'مرحلة تجريبية');assert.match(result.cause,/المراحل الدراسية/);assert.doesNotMatch(result.cause,/لا تدعم إعدادات المدرسة/);assert.deepEqual(o,snapshot);
});
test('nested guard identifies exact extension despite higher priority setting',()=>{
 const changes=[change(['settings','schoolName'],'Synthetic'),change(['v12','registrationPeriods',{id:'PERIOD463'}],{id:'PERIOD463',name:'Synthetic period'})],result=I.describe(op(prefix+'v12.registrationPeriods',changes),{settings:{},v12:{registrationPeriods:[{id:'PERIOD463',name:'Synthetic period'}]}});
 assert.equal(result.table,'registrationPeriods');assert.equal(result.recordId,'PERIOD463');assert.match(result.cause,/registrationPeriods/);
});
test('unmatched domain cannot blame the first setting or invent a navigable target',()=>{
 const o=op(prefix+'unknownDomain.',[change(['settings','schoolName'],'Synthetic')]),result=I.describe(o,{settings:{schoolName:'Synthetic'}});assert.equal(result.cause,o.lastError.message);assert.doesNotMatch(result.cause,/لا تدعم إعدادات المدرسة/);assert.equal(result.table,'settings');
});
test('general guard rejection preserves its technical reason',()=>{
 const message='الحركة المالية المنفصلة تحتاج حارس مصدرها؛ المرايا المتحققة ترتبط بالسند الأصلي.',o=op(message,[change(['settings','schoolName'],'Synthetic')]);assert.equal(I.describe(o,{settings:{}}).cause,message);
});
test('actual settings domain remains attributed to school settings',()=>{
 const result=I.describe(op(prefix+'settings.allowWithoutBirthCertificate',[change(['settings','allowWithoutBirthCertificate'],true)]),{settings:{allowWithoutBirthCertificate:true}});assert.equal(result.table,'settings');assert.equal(result.route,'schoolSettings');assert.match(result.cause,/إعدادات المدرسة/);
});
