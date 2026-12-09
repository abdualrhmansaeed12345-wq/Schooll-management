'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs');
const error=/رقم السجل الأكاديمي مرتبط باسم طالب مختلف/;
function prepareCase(number,duplicate=true){
 const before=F.base();if(number!==undefined)before.students[0].studentNo=number;
 const request=F.request(before,{commandId:'HIST452-ACADEMIC565-INDEX'});
 request.sheets[0].students[0].number='ACAD:000125';
 request.sheets[0].students[1].number=duplicate?'ACAD:000125':'ACAD:000126';
 return {before,request};
}
for(const legacy of [undefined,'','HIST-LEGACY565'])test('565: an academic number assigned to an existing student must immediately reserve it: '+String(legacy),()=>{
 const {before,request}=prepareCase(legacy),original=structuredClone(before),input=structuredClone(request);
 assert.throws(()=>F.H.prepare(before,before.users[0],request),error);
 assert.deepEqual(before,original);assert.deepEqual(request,input);
});
test('565: duplicate academic identity across sheets is rejected before any local or server write',()=>{
 const {before,request}=prepareCase('HIST-LEGACY565');const second=structuredClone(request.sheets[0]);
 second.name='الصف الرابع ب';second.className=second.name;second.students=[request.sheets[0].students.pop()];request.sheets.push(second);
 const original=structuredClone(before);assert.throws(()=>F.H.prepare(before,before.users[0],request),error);assert.deepEqual(before,original);
});
test('565: actual registry rejects a forged formerly accepted duplicate receipt, not just the form',()=>{
 const {before,request}=prepareCase('HIST-LEGACY565',false),p=F.H.prepare(before,before.users[0],request);
 p.after.students[1].studentNo='000125';p.after.v12.operationLedger.at(-1).request.sheets[0].students[1].number='ACAD:000125';
 const packet=F.input(before,p.after),original=structuredClone(packet);
 assert.throws(()=>F.nativeRules()(packet),error);assert.deepEqual(packet,original);
});
test('565: assigning distinct permanent numbers preserves student identity, official grades and unrelated finance',()=>{
 const {before,request}=prepareCase('HIST-LEGACY565',false),original=structuredClone(before);
 const p=F.H.prepare(before,before.users[0],request);
 assert.equal(p.after.students[0].id,'S1');assert.equal(p.after.students[0].studentNo,'000125');assert.equal(p.after.students[1].studentNo,'000126');
 assert.deepEqual(p.after.invoices,before.invoices);assert.deepEqual(p.after.grades[0],before.grades[0]);assert.deepEqual(before,original);
 assert.equal(F.nativeRules()(F.input(before,p.after)).historicalImport452,true);
});
test('565: existing permanent record conflicts still rejected, with no automatic rename or merge',()=>{
 const {before,request}=prepareCase('000125');assert.throws(()=>F.H.prepare(before,before.users[0],request),error);
});
