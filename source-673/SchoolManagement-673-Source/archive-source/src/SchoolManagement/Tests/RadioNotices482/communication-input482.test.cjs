'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{communication,context,database,clone,base}=require('./harness.cjs');
test('opening a general circular avoids all family address scans',()=>{
 const e=communication({size:80});e.open();assert.match(e.fields.v56NotifContext.innerHTML,/المستلمون المتوقعون/);assert.equal(e.metrics.family,0);assert.equal(e.metrics.addressed,0);assert.equal(e.metrics.previewWrites,1);
});
test('typing title/body does not re-enumerate recipients, debts or rewrite the preview',()=>{
 const e=communication({size:80});e.open();e.resetMetrics();const prior=e.fields.v56NotifContext.innerHTML;
 for(const name of ['title','message'])for(let i=0;i<12;i++)e.edit(name,'Synthetic typing '+i);
 assert.deepEqual(e.metrics,{family:0,addressed:0,rights:0,previewWrites:0});assert.equal(e.fields.v56NotifContext.innerHTML,prior);assert.equal(e.form.message.value,'Synthetic typing 11');assert.equal(e.saves,0);
});
test('nonfinancial notification type changes keep general recipient previews light',()=>{
 const e=communication({size:80});e.open();e.resetMetrics();e.change('type','إشعار عام');assert.equal(e.metrics.family,0);assert.equal(e.metrics.addressed,0);assert.equal(e.metrics.previewWrites,1);
});
test('fee preview and student changes retain the actual debt and family boundaries',()=>{
 const e=communication({size:4,values:{scope:'student',classId:'C1',studentId:'S1',message:''}});e.open();e.resetMetrics();e.change('type','رسوم متأخرة');assert.equal(e.form.scope.value,'student');assert.equal(e.form.scope.disabled,true);assert.match(e.fields.v56NotifContext.innerHTML,/1,301/);assert.match(e.form.message.value,/Synthetic pupil 1/);assert.ok(e.metrics.family>0);
 const typed='Family-specific text kept';e.edit('message',typed);e.resetMetrics();e.change('studentId','S3');assert.match(e.fields.v56NotifContext.innerHTML,/1,303/);assert.equal(e.form.message.value,typed);assert.ok(e.metrics.family>0);
});
test('every existing audience keeps exactly the baseline recipient result',()=>{
 const data=database(8);data.guardianLinks.push({id:'SECOND',studentId:'S1',guardianId:'G2',active:true});data.users.push({id:'DISABLED',role:'parent',guardianId:'G1',active:false},{id:'TEMPLATE-DISABLED',role:'parent',guardianId:'G1',active:true,roleTemplateActive:false});
 const old=context(clone(data));vm.runInContext(fs.readFileSync(path.join(base,'communications-v56.js'),'utf8'),old.c,{filename:'baseline communications'});
 const fresh=communication({database:clone(data)});
 for(const scope of ['all','parents','students','teachers','accountants','class','student'])for(const type of ['تعميم عام','رسوم متأخرة','غياب الطالب'])for(const classId of ['','C1','C2']){
  const args=[scope,classId,'S1',type],expected=[...old.c.SchoolCommunicationsV56.recipients(...args)].sort(),actual=[...fresh.c.SchoolCommunicationsV56.recipients(...args)].sort();assert.deepEqual(actual,expected,JSON.stringify(args));
 }
 fresh.data.users.find(u=>u.id==='P1').v12Permissions={notifications:{view:false}};assert.ok(!fresh.c.SchoolCommunicationsV56.recipients('student','C1','S1','إشعار عام').includes('P1'));
});
test('saving recomputes live family permissions and preserves private targeting',async()=>{
 const e=communication({values:{scope:'student',classId:'C2',studentId:'S1',type:'إشعار عام'}});e.open();e.data.users.find(u=>u.id==='P1').v12Permissions={notifications:{view:false}};
 assert.equal(await e.save(),true);assert.equal(e.saves,1);const n=e.data.v12.notifications[0];assert.equal(n.classId,'C1');assert.equal(n.studentId,'S1');assert.deepEqual([...n.recipients],['U1']);assert.equal(n.public,false);assert.equal(n.title,'Synthetic circular');assert.equal(n.message,'Synthetic text');assert.equal(n.yearId,'Y1');assert.equal(e.data.announcements.length,0);
});
test('a circular still saves its linked announcement once with cleared unused scope',async()=>{
 const e=communication({values:{scope:'all',classId:'C1',studentId:'S1'}});e.open();assert.equal(await e.save(),true);assert.equal(e.saves,1);assert.equal(e.data.v12.notifications.length,1);assert.equal(e.data.announcements.length,1);
 const n=e.data.v12.notifications[0],a=e.data.announcements[0];assert.equal(a.notificationId,n.id);assert.equal(a.id,'ANN-'+n.id);assert.equal(n.classId,'');assert.equal(n.studentId,'');assert.equal(a.classId,'');assert.equal(a.studentId,'');assert.equal(a.message,n.message);assert.equal(a.yearId,n.yearId);assert.equal(a.public,false);assert.deepEqual([...a.recipients],[...n.recipients]);
});
test('failed circular persistence rolls back its pair and a retry leaves one pair',async()=>{
 const e=communication();e.c.saveDb=()=>false;assert.equal(await e.save(),false);assert.equal(e.data.v12.notifications.length,0);assert.equal(e.data.announcements.length,0);e.c.saveDb=()=>true;assert.equal(await e.save(),true);assert.equal(e.data.v12.notifications.length,1);assert.equal(e.data.announcements.length,1);
});
