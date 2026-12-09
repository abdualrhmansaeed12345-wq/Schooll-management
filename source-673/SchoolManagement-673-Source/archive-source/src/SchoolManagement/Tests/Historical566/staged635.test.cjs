'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),{H,D}=F;
function drain(it){let s,steps=0;while(!(s=it.next()).done){assert.match(s.value,/^historical-.*635$/);steps++;}return {value:s.value,steps};}
test('635 staged replay, diff and apply preserve every original canonical effect and receipt',()=>{
 const before=F.base(),snapshot=structuredClone(before),names=Array.from({length:240},(_,i)=>'طالب تجريبي '+i+' اسم عائلة '+Math.floor(i/3)),subjects=Array.from({length:12},(_,i)=>'مادة '+i);
 const request=F.request(before,{names,subjects,commandId:'HIST452-635-LARGE'});
 request.sheets[0].students.forEach((s,i)=>s.number='ACAD:QA635-'+i);
 const prepared=H.prepare(before,before.users[0],request),replay=drain(H.replaySteps635(before,before.users[0],request));
 assert.deepEqual(replay.value,prepared);assert(replay.steps>10);
 const delta=drain(D.diffSteps635(before,prepared.after));
 assert.deepEqual(delta.value,D.diffView566(before,prepared.after));
 const applied=drain(D.applySteps635(before,delta.value));
 assert.deepEqual(applied.value,D.applyReplay566(before,delta.value));
 assert.deepEqual(before,snapshot);
 assert.equal(F.nativeRules()(F.input(before,prepared.after)).historicalImport452,true);
 const bad=F.input(before,prepared.after);bad.after.academicHistory.at(-1).avg=1;
 assert.throws(()=>F.nativeRules()(bad),/آثار الاستيراد/);
});
