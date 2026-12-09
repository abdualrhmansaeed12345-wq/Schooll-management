'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {native}=require('../Regression451/notification-fixtures451.cjs');
const D=require('../../Resources/Raw/operation-delta250.js');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const clone=x=>JSON.parse(JSON.stringify(x));
function validate(before,changes,actor=before.users[0]){
 const ctx=native(),after=D.apply(before,changes);
 ctx.SchoolNativeApi337.validate({before:clone(before),after,changes:clone(changes),actor:clone(actor),operationId:'SYNTHETIC-709',serverTime451:'2026-10-29T01:00:00.000Z'});
 return after;
}
function captureClassMirror(ctx){
 const source=fs.readFileSync(path.join(raw,'index.html'),'utf8').split('\n').find(line=>line.startsWith('function schoolV6CaptureClassChanges()'));
 if(!source)throw Error('The loaded index class watcher is missing.');
 ctx.schoolV6Students=()=>ctx.db.students;ctx.schoolV6StudentClassId=s=>s.classId;
 ctx.schoolV6SnapshotAcademicYear=()=>{throw Error('An unrelated save must never create an academic archive.');};
 vm.runInContext(source,ctx,{filename:'index.html#schoolV6CaptureClassChanges'});ctx.schoolV6CaptureClassChanges();
}
function registration(){
 const f=require('../Update688/fixture.cjs').fixture(),db=f.db,actor=db.users[0];
 const R=require('../../Resources/Raw/online-registration-core.js'),before=clone(db);
 db.yearTransitions.push(R.approvedDecision688(db,actor,db.enrollments[0],'promote617',f.up,new Date().toISOString()));
 const approved=clone(db),decisionChanges=D.diff(before,approved);
 const context=require('../Sync445/history-actions.cjs').environment(db);
 context.SchoolYearRegistration292.registerStudent('S1',{classId:f.up,registrationDate:db.years[1].start,entryTerm:'first'});
 db.v6AuditLog=db.v6AuditLog||[];db.v6AuditLog.push({id:'REG709-AUDIT',action:'تسجيل الطالب للسنة',details:'Synthetic annual registration',userId:actor.id,username:actor.username||'admin',createdAt:new Date().toISOString()});
 const after=clone(db),registrationChanges=D.diff(approved,after);
 return {...f,db:after,actor:clone(actor),before,approved,decisionChanges,registrationChanges};
}
// Run the production generator without writing the shared frozen bundle. The
// final merge regenerates/checks the distributable once all rule edits land.
let bundle;
function currentBundle(){
 if(bundle)return bundle;
 const outputs=new Map(),file=path.join(root,'Tools/LocalValidation512/generate.cjs');
 const {createRequire}=require('node:module'),relativeRequire=createRequire(file);
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{__dirname:path.dirname(file),require:name=>name==='node:fs'?{...fs,mkdirSync(){},writeFileSync:(name,text)=>outputs.set(name,text)}:relativeRequire(name),Buffer,process:{argv:[],stdout:{write(){}}}});
 bundle=outputs.get(path.join(raw,'local-business-rules512.js'));if(!bundle)throw Error('Current rule bundle was not generated.');return bundle;
}
module.exports={native,D,clone,root,raw,validate,captureClassMirror,registration,currentBundle};
