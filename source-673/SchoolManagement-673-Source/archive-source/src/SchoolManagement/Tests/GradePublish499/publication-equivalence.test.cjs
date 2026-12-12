'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),measure=require('./measure.cjs'),root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js');
const fixture=measure(2,6),old=fs.readFileSync(require('../Release764/references.cjs').reference(path.join(root,'artifacts/GradePublish499/Before/native-api337-rules.js'),'publication503'),'utf8');
function run(input,previous){const c=H.context448();c.Date=class extends Date{constructor(...a){super(...(a.length?a:['2026-11-07T00:00:01Z']));}static now(){return Date.parse('2026-11-07T00:00:01Z');}};if(previous)vm.runInContext(old,c);try{return {ok:true,value:JSON.parse(JSON.stringify(c.SchoolNativeApi337.validate(structuredClone(input))))};}catch(e){return {ok:false,error:e.message};}}
const cases=[
 ['all subjects publish',null,true],
 ['closed year',x=>{for(const d of [x.before,x.after])d.settings.closedYearIds=[d.settings.academicYearId];},false],
 ['missing monthly evidence',x=>{for(const d of [x.before,x.after])d.monthlyAssessments=[];},false],
 ['monthly approval removed',x=>{for(const d of [x.before,x.after])for(const r of d.v12.gradeSubmissions)if(r.mode==='monthly')r.status='returned';},false],
 ['missing exam',x=>{for(const d of [x.before,x.after])d.grades[0].termExam=null;},false],
 ['excess exam',x=>{for(const d of [x.before,x.after])d.grades[0].termExam=9999;},false],
 ['deferred exam',x=>{for(const d of [x.before,x.after])d.grades[0].examStatus='deferred';},false],
 ['inactive manager',x=>{for(const d of [x.before,x.after])d.users.find(u=>u.id===x.actor.id).active=false;x.actor.active=false;},false],
 ['foreign subject',x=>{x.after.v12.gradeSubmissions.find(r=>r.mode==='term').subjectId='FOREIGN';},false],
 ['foreign pupil',x=>{x.after.v12.gradeSubmissions.find(r=>r.mode==='term').studentId='FOREIGN';},false],
 ['legacy adjacent transition keeps existing audit behavior',x=>{x.after.v12.operationLedger=x.before.v12.operationLedger;},true],
 ['grade tampering',x=>{x.after.grades[0].termExam=20;},false],
 ['wildcard historical workflow',x=>{for(const d of [x.before,x.after]){const r=structuredClone(d.v12.gradeSubmissions.find(r=>r.mode==='monthly'));r.id='WILDCARD499';r.subjectId='';d.v12.gradeSubmissions.push(r);}},true],
 ['unrelated subject invalid marks',x=>{for(const d of [x.before,x.after])d.monthlyAssessments.push({...d.monthlyAssessments[0],id:'UNRELATED499',subjectId:'UNRELATED',practical:9999});},true]
];
for(const [name,change,expected] of cases)test(name,async()=>{const f=await fixture,x={before:structuredClone(f.before),after:structuredClone(f.after),actor:structuredClone(f.before.users.find(u=>u.id===f.actorId)),compactValidation350:true,operationId:'SYNTHETIC499',serverTime451:'2026-11-07T00:00:01Z'};change?.(x);x.changes=D.diff(x.before,x.after);const original=run(x,true),current=run(x,false);assert.deepEqual(current,original,'New publication scope must preserve every original result/error');assert.equal(current.ok,expected,JSON.stringify(current));});
