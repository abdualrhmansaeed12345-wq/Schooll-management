'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const F=require('./fixtures.cjs'),{C,N,A,P,D}=F;
const clone=x=>structuredClone(x),oldN=require(path.join(F.beforeRoot,'Resources/Raw/notification-year312-core.js')),oldA=require(path.join(F.beforeRoot,'Resources/Raw/attendance-core.js'));
test('one staff leave per day includes rejected/approved/pending requests and inclusive overlaps',()=>{
 for(const status of ['مرفوض','rejected','قيد المراجعة','approved','معتمد']){
  const d=F.database();d.v12.leaveRequests=[F.request({id:'OLD',status,from:'2026-10-25',to:'2026-10-27'})];
  for(const [from,to]of [['2026-10-25','2026-10-25'],['2026-10-27','2026-10-28'],['2026-10-24','2026-10-25'],['2026-10-26','2026-10-26']]){
   const before=JSON.stringify(d);assert.throws(()=>C.assertStaffLeaveAvailable461(d,F.request({from,to})),e=>e.code==='STAFF_LEAVE_DATE_ALREADY_REQUESTED'&&e.requestId==='OLD');assert.equal(JSON.stringify(d),before);
  }
  assert.doesNotThrow(()=>C.assertStaffLeaveAvailable461(d,F.request({from:'2026-10-28',to:'2026-10-29'})));
 }
});
test('leave guard scopes staff, school/year and aliases, and validates calendar dates',()=>{
 const d=F.database();d.v12.leaveRequests=[F.request({staffId:'ST2'}),F.request({id:'OLDYEAR',yearId:'Y0'}),F.request({id:'STUDENT',staffId:undefined,targetType:'student',studentId:'CHILD'})];
 assert.doesNotThrow(()=>C.assertStaffLeaveAvailable461(d,F.request()));
 for(const row of [F.request({staffId:undefined,teacherId:'ST1'}),F.request({staffId:undefined,employeeId:'ST1'}),F.request({staffId:undefined,targetId:'ST1'}),F.request({staffId:undefined})]){
  d.v12.leaveRequests=[row];assert.throws(()=>C.assertStaffLeaveAvailable461(d,F.request()),/سبق تقديم/);
 }
 d.v12.leaveRequests=[F.request({userId:'TU2'})];assert.throws(()=>C.assertStaffLeaveAvailable461(d,F.request()),/سبق تقديم/);
 assert.doesNotThrow(()=>C.assertStaffLeaveAvailable461(F.database(),F.request()));
 for(const from of ['2026-02-30','2026-13-01','not-a-date'])assert.throws(()=>C.assertStaffLeaveAvailable461(F.database(),F.request({from,to:from})),/فترة صحيحة/);
 assert.throws(()=>C.assertStaffLeaveAvailable461(F.database(),F.request({from:'2026-10-27',to:'2026-10-26'})));
});
test('real teacher form blocks a second rejected-day request before adding a row or queueing',async()=>{
 const db=F.database();db.v12.leaveRequests=[F.request({id:'PRIOR',status:'مرفوض'})];let saves=0;
 const error={textContent:''},fields={spRequestText:{value:'A new reason'},spRequestDate:{value:'2026-10-27'},spRequestTo:{value:'2026-10-27'},spLeaveType:{value:'إذن شخصي'}};
 const form={dataset:{},querySelector:s=>s==='[data-kind]'?{dataset:{kind:'leave'}}:s==='#spRequestError'?error:null};
 const document={readyState:'loading',addEventListener(){},getElementById:id=>fields[id]||null};
 const window={db,currentUser:db.users[1],SchoolPortalCore:C,SchoolGradePolicyCore:P,saveDb(){saves++;}};
 let source=fs.readFileSync(path.join(F.raw,'portal.js'),'utf8');source=source.replace('window.SchoolPortal={','window.__submitRequest461=submitRequest;\nwindow.SchoolPortal={');
 vm.runInNewContext(source,{window,document,crypto:crypto.webcrypto,console,setTimeout,clearTimeout,TextEncoder,TextDecoder,Uint8Array});
 await window.__submitRequest461({target:form});
 assert.match(error.textContent,/سبق تقديم/);assert.equal(db.v12.leaveRequests.length,1);assert.equal(saves,0);assert.equal(form.dataset.submitting406,undefined);assert.equal(form.dataset.queuedRequest406,undefined);
});
test('actual native portal rejects stale second-device and second-account overlaps while original replay remains idempotent',()=>{
 const native=F.nativeRules(),d=F.database(),input={database:d,actor:d.users[1],operation:F.operation(),serverDate362:'2026-10-27'};
 const accepted=native('portal',input).database;assert.equal(accepted.v12.leaveRequests.length,1);
 const row=accepted.v12.leaveRequests[0];row.status='مرفوض';
 for(const actorId of ['TU1','TU2']){
  const actor=accepted.users.find(x=>x.id===actorId),op=F.operation({id:'P-SECOND-'+actorId,payload:F.request({id:'REQ-SECOND-'+actorId,userId:actorId})});
  assert.throws(()=>native('portal',{database:accepted,actor,operation:op}),/سبق تقديم/);
 }
 const replay=F.operation({payload:{...row,status:'قيد المراجعة'}});
 const retried=native('portal',{database:accepted,actor:accepted.users[1],operation:replay}).database;
 assert.equal(retried.v12.leaveRequests.length,1);assert.equal(retried.v12.leaveRequests[0].status,'مرفوض');assert.equal(retried.v12.notifications.length,accepted.v12.notifications.length);
 assert.throws(()=>native('portal',{database:accepted,actor:accepted.users[1],operation:{...replay,payload:{...replay.payload,reason:'tampered'}}}),/لا يطابق/);
 const other=accepted.users.find(x=>x.id==='TU3');
 const independent=native('portal',{database:accepted,actor:other,operation:F.operation({id:'P-INDEPENDENT',payload:F.request({id:'REQ-INDEPENDENT',userId:other.id,staffId:'ST2'})})}).database;
 assert.equal(independent.v12.leaveRequests.length,2);
});
test('native portal privacy excludes another account/staff request and staff class-head uses same leave guard',()=>{
 const native=F.nativeRules(),d=F.database();d.v12.leaveRequests=[F.request(),F.request({id:'SAME-STAFF-OTHER-USER',userId:'TU2'}),F.request({id:'OTHER-STAFF',userId:'TU3',staffId:'ST2'})];
 const out=native('project',{database:d,actor:d.users[1]}).database;
 assert.deepEqual(out.v12.leaveRequests.map(r=>r.id),['REQ-SYNTH461']);
 d.users[1].role='classHead';d.v12.leaveRequests=[];
 const first=native('portal',{database:d,actor:d.users[1],operation:F.operation()}).database;
 assert.equal(first.v12.leaveRequests[0].staffId,'ST1');
 assert.throws(()=>native('portal',{database:first,actor:first.users[1],operation:F.operation({id:'P-CLASSHEAD-SECOND',payload:F.request({id:'REQ-CLASSHEAD-SECOND'})})}),/سبق تقديم/);
});
test('bulk notification visibility matches prior implementation with legacy, system, homework and future dates',()=>{
 const original=F.notificationDatabase();original.v12.notifications.push(
 {id:'SYSTEM',type:'appUpdate',createdAt:'2026-10-01T00:00:00Z'},
 {id:'FUTURE',yearId:'Y1',createdAt:'2026-12-01T00:00:00Z'},
 {id:'LEGACY',yearId:'Y1'},
 {id:'INVALID-DATE',createdAt:'bad',yearId:'Y1'},
 {id:'GRADE-PUBLISH',yearId:'Y1',gradePublication427:true,createdAt:'2026-10-26T00:00:00Z'});
 original.announcements=[{id:'HW',type:'واجب',yearId:'Y1',createdAt:'2026-10-26T00:00:00Z'},{id:'HW-FUTURE',type:'واجب',yearId:'Y1',createdAt:'2026-12-01T00:00:00Z'},{id:'ANN',yearId:'Y1',createdAt:'2026-10-26T00:00:00Z'}];
 const prior=clone(original),next=clone(original);const a=F.fixedTime(()=>oldN.clearAll(prior,prior.users[0])),b=F.fixedTime(()=>N.clearAll(next,next.users[0]));assert.equal(a,b);
 for(const user of next.users)for(const [prefix,key]of [['n:','notifications'],['a:','announcements']]){
  const list=key==='notifications'?next.v12[key]:next[key],old=key==='notifications'?prior.v12[key]:prior[key];
  assert.deepEqual(list.map(r=>N.visible(next,r,user,prefix)),old.map(r=>oldN.visible(prior,r,user,prefix)));
 }
 assert.equal(next.v12.notifications.length,original.v12.notifications.length);assert.equal(next.v12.notifications[0].deletedAt,undefined);assert.ok(next.v12.notifications.find(r=>r.id==='FUTURE').deletedAt);
 const arrival={id:'ARRIVING',yearId:'Y1',createdAt:'2026-10-27T17:27:00.001Z'};next.v12.notifications.push(arrival);assert.equal(N.visible(next,arrival,next.users[0]),true);
 assert.throws(()=>N.clearAll(F.notificationDatabase(),original.users[1]),/للإدارة المخولة/);
});
test('10,000 ordinary notifications produce two compact changes and one audit without per-row mutation',()=>{
 const before=F.notificationDatabase(10000),after=clone(before),legacy=clone(before);
 const started=performance.now();F.fixedTime(()=>N.clearAll(after,after.users[0]));const changes=D.diff(before,after),elapsed=performance.now()-started;
 F.fixedTime(()=>oldN.clearAll(legacy,legacy.users[0]));const oldChanges=D.diff(before,legacy);
 assert.equal(changes.length,2);assert.ok(oldChanges.length>=30000);assert.ok(Buffer.byteLength(JSON.stringify(changes))<1500);
 assert.deepEqual(after.v12.notifications,before.v12.notifications);assert.equal(after.v12.operationLedger[0].after.count,10000);assert.deepEqual(after.v12.operationLedger[0].after.futureNotificationIds,[]);
 console.log(JSON.stringify({benchmark:'notification-clear-10000',oldChanges:oldChanges.length,newChanges:changes.length,oldBytes:Buffer.byteLength(JSON.stringify(oldChanges)),newBytes:Buffer.byteLength(JSON.stringify(changes)),newClearAndDiffMilliseconds:Math.round(elapsed)}));
});
test('clear rollback preserves concurrent notice arrival, unrelated setting and audit changes',()=>{
 const d=F.notificationDatabase(2);d.v12.notifications.push({id:'FUTURE',yearId:'Y1',createdAt:'2026-12-01',title:'original'});
 const before=clone(d);let rollback;
 F.fixedTime(()=>N.clearAll(d,d.users[0],{captureRollback:fn=>{rollback=fn;}}));
 const arrival={id:'ARRIVAL',createdAt:'2026-10-27T18:00:00Z',yearId:'Y1'};d.v12.notifications.push(arrival);d.settings.concurrent461='kept';d.v12.operationLedger.push({id:'OTHER-AUDIT'});
 rollback();rollback();
 assert.equal(d.settings.notificationClearedBefore312,undefined);assert.equal(d.settings.concurrent461,'kept');assert.deepEqual(d.v12.notifications.slice(0,3),before.v12.notifications);assert.equal(d.v12.notifications.at(-1),arrival);assert.deepEqual(d.v12.operationLedger,[{id:'OTHER-AUDIT'}]);
 let undo;F.fixedTime(()=>N.clearAll(d,d.users[0],{captureRollback:fn=>{undo=fn;}}));d.settings.notificationClearedBefore312='2026-10-28T00:00:00Z';undo();assert.equal(d.settings.notificationClearedBefore312,'2026-10-28T00:00:00Z');
});
test('cutoff remains monotonic after clock rollback and original audit history remains append-only',()=>{
 const d=F.notificationDatabase(2);F.fixedTime(()=>N.clearAll(d,d.users[0]));const first=d.settings.notificationClearedBefore312,audit=clone(d.v12.operationLedger[0]);
 F.fixedTime(()=>N.clearAll(d,d.users[0]),'2026-10-26T00:00:00Z');
 assert.ok(d.settings.notificationClearedBefore312>first);assert.deepEqual(d.v12.operationLedger[0],audit);assert.equal(d.v12.operationLedger.length,2);assert.equal(N.visible(d,d.v12.notifications[0],d.users[0]),false);
});
test('actual native full validation accepts compact notification clear and rejects a teacher actor',()=>{
 const native=F.nativeRules(),input=F.clearInput();assert.doesNotThrow(()=>native('validate',input));
 assert.throws(()=>native('validate',{...input,actor:input.before.users[1]}));
});
test('real notification UI serializes clear clicks and rolls back only its own effects on failed durable save',async()=>{
 const d=F.notificationDatabase(3),errorMessages=[];let release,saves=0,commits=0,confirms=0;
 const window={db:d,currentUser:d.users[0],SchoolNotificationYear312:N,SchoolWorkspaceCore:{admin:u=>u.isFullAdmin===true},confirm(){confirms++;return true;},saveDb(){saves++;return new Promise(resolve=>{release=resolve;});},SchoolOfflineData:{async committed(){commits++;}},toast:x=>errorMessages.push(x)};
 const document={addEventListener(){},getElementById(){return null;}};
 vm.runInNewContext(fs.readFileSync(path.join(F.raw,'notification-admin255.js'),'utf8'),{window,document,console,setTimeout,clearTimeout});
 const clearing=window.SchoolNotificationAdmin255.clearAll();assert.equal(await window.SchoolNotificationAdmin255.clearAll(),false);assert.equal(confirms,1);assert.equal(saves,1);
 d.v12.notifications.push({id:'NEW-DURING-SAVE',yearId:'Y1',createdAt:new Date(Date.now()+1000).toISOString()});d.settings.changedWhileSaving=true;release(false);
 assert.equal(await clearing,false);assert.equal(d.v12.notifications.length,4);assert.equal(d.settings.notificationClearedBefore312,undefined);assert.equal(d.settings.changedWhileSaving,true);assert.equal(commits,0);assert.match(errorMessages.at(-1),/تعذر حفظ/);
 window.saveDb=async()=>true;window.SchoolOfflineData.committed=async()=>{commits++;throw Error('synthetic durable failure');};
 assert.equal(await window.SchoolNotificationAdmin255.clearAll(),false);assert.equal(commits,1);assert.equal(d.settings.notificationClearedBefore312,undefined);assert.equal(d.v12.notifications.length,4);
});
const variants=[
 ['legacy daily',d=>{}],['strict daily',d=>{}],['strict period',d=>{}],
 ['automatic scoring disabled',d=>{d.settings.attendancePolicy.autoScore=false;}],
 ['explicit attendance source while global automatic disabled',d=>{d.settings.attendancePolicy.autoScore=false;d.years[0].gradePolicy.assessmentPolicy.monthlyComponents.find(f=>f.key==='practical').source326='attendance';}],
 ['excluded excused and changed late credit',d=>{d.settings.attendancePolicy.excusedExclude=true;d.settings.attendancePolicy.lateCredit=0.75;}],
 ['compact finalized roster',d=>{d.attendance=d.attendance.filter(r=>r.date!=='2026-10-26');for(const classId of ['C1','C2'])d.attendanceLocks.push({id:'LOCK-'+classId,yearId:'Y1',classId,date:'2026-10-26',locked:true,rosterIds:d.students.filter(s=>s.classId===classId).map(s=>s.id)});}],
 ['published and wildcard locks',d=>{d.monthlyAssessments[0].published=true;d.termStates=[{id:'LOCK-TERM',yearId:'Y1',classId:'C1',term:'الفصل الأول',locked:true}];}],
 ['strict workflow approval',d=>{d.v12.gradeSubmissions=[{...d.monthlyAssessments[0],id:'SUBMIT',mode:'monthly',workflowVersion326:1,status:'approved',locked:true}];}],
 ['cleared attendance and existing derived fields',d=>{d.attendance=[];d.attendancePeriods=[];for(const row of d.monthlyAssessments.concat(d.grades)){row.attendanceSource='attendance';row.attendanceScore=4;}}],
 ['closed year',d=>{d.years[0].closed=true;}],
 ['different academic year retained',d=>{d.monthlyAssessments.push({...d.monthlyAssessments[0],id:'OLD-YEAR',yearId:'Y0',attendanceScore:123});}],
 ['scoped policy maximum',d=>{const policy=P.defaults();policy.monthlyComponents.find(f=>f.key==='attendanceScore').max=12;d.years[0].gradePolicy.scopedAssessmentPolicies326=[{scope:{classId:'C1'},policy}];}]
];
for(const [name,alter]of variants)test('attendance results equal Before461: '+name,()=>{
 const strict=!['legacy daily','automatic scoring disabled','compact finalized roster','published and wildcard locks','different academic year retained'].includes(name),period=name==='strict period',d=F.attendanceDatabase(12,strict,period);alter(d);
 const old=clone(d),next=clone(d);assert.equal(A.refresh(next),oldA.refresh(old));assert.deepEqual(next,old);
 const oldSecond=oldA.refresh(old),newSecond=A.refresh(next);assert.equal(newSecond,oldSecond);assert.deepEqual(next,old);
});
test('attendance planning closes read caches before another settings edit or lock change',()=>{
 const d=F.attendanceDatabase(6,true);A.refresh(d);d.settings.attendancePolicy.lateCredit=0.9;d.termStates.push({id:'NEW-LOCK',yearId:'Y1',studentId:'S1',locked:true,term:'الفصل الأول'});
 const old=clone(d),next=clone(d);assert.equal(A.refresh(next),oldA.refresh(old));assert.deepEqual(next,old);
 d.years[0].gradePolicy.assessmentPolicy.monthlyComponents.find(f=>f.key==='attendanceScore').max=10;const oldPolicy=clone(d),newPolicy=clone(d);assert.equal(A.refresh(newPolicy),oldA.refresh(oldPolicy));assert.deepEqual(newPolicy,oldPolicy);
});
test('attendance refresh uses bounded scoped indexes instead of repeated full grade scans',()=>{
 const d=F.attendanceDatabase(500,true),before=clone(d),after=clone(d);
 const track=database=>{let reads=0;for(const table of [database.grades,database.monthlyAssessments])for(const row of table){const value=row.studentId;Object.defineProperty(row,'studentId',{enumerable:true,configurable:true,get(){reads++;return value;}});}return()=>reads;};
 const oldReads=track(before),newReads=track(after),a=performance.now(),oldCount=oldA.refresh(before),oldMilliseconds=performance.now()-a,b=performance.now(),newCount=A.refresh(after),newMilliseconds=performance.now()-b,oldVisits=oldReads(),newVisits=newReads();
 assert.equal(newCount,oldCount);assert.deepEqual(JSON.parse(JSON.stringify(after)),JSON.parse(JSON.stringify(before)));assert.ok(newVisits<oldVisits/20,JSON.stringify({oldVisits,newVisits}));
 console.log(JSON.stringify({benchmark:'attendance-refresh-500',oldStudentFieldReads:oldVisits,newStudentFieldReads:newVisits,oldMilliseconds:Math.round(oldMilliseconds),newMilliseconds:Math.round(newMilliseconds)}));
});

test('native clear audit binds cutoff, actor, exceptional notices and immutable history; legacy operations remain valid',()=>{
 const native=F.nativeRules(),base=F.clearInput();
 for(const mutate of [
  x=>{x.after.v12.operationLedger=[];},
  x=>{x.after.v12.operationLedger[0].userId='TU1';},
  x=>{x.after.v12.operationLedger[0].after.cutoff='2026-10-28T00:00:00.000Z';},
  x=>{x.after.v12.notifications[0].title='injected unrelated notice edit';},
  x=>{x.after.v12.operationLedger[0].after.futureNotificationIds=['n:N461-0'];}
 ]){const x=clone(base);mutate(x);x.changes=D.diff(x.before,x.after);assert.throws(()=>native('validate',x));}
 const before=F.notificationDatabase(3),legacy=clone(before);F.fixedTime(()=>oldN.clearAll(legacy,legacy.users[0]));const legacyChanges=D.diff(before,legacy);
 assert.doesNotThrow(()=>native('validate',{before,after:D.apply(before,legacyChanges),actor:before.users[0],changes:legacyChanges,operationId:'OP-LEGACY-CLEAR',compactValidation350:true}));
 const futureBefore=F.notificationDatabase(3);futureBefore.v12.notifications.push({id:'FUTURE',createdAt:'2026-12-01T00:00:00.000Z',yearId:'Y1'});const futureAfter=clone(futureBefore);F.fixedTime(()=>N.clearAll(futureAfter,futureAfter.users[0]));const futureChanges=D.diff(futureBefore,futureAfter);
 assert.doesNotThrow(()=>native('validate',{before:futureBefore,after:D.apply(futureBefore,futureChanges),actor:futureBefore.users[0],changes:futureChanges,operationId:'OP-FUTURE-CLEAR',compactValidation350:true}));
 const historyBefore=clone(base.after),historyAfter=clone(historyBefore);F.fixedTime(()=>N.clearAll(historyAfter,historyAfter.users[0]),'2026-10-28T00:00:00.000Z');historyAfter.v12.operationLedger[0].after.count=999;
 assert.throws(()=>native('validate',{before:historyBefore,after:historyAfter,actor:historyBefore.users[0],changes:D.diff(historyBefore,historyAfter),operationId:'OP-TAMPER-HISTORY',compactValidation350:true}),/السابق غير قابل للتغيير/);
 // A notice not yet downloaded on this device may arrive before this cutoff:
 // the timestamp defines visibility; the local known count is still truthful.
 const arrival={id:'ARRIVED-LATER',createdAt:'2026-10-27T17:26:00.000Z',yearId:'Y1'};base.before.v12.notifications.push(clone(arrival));base.after.v12.notifications.push(clone(arrival));
 assert.doesNotThrow(()=>native('validate',base));
});
test('existing duplicated leave history can still be rejected and non-leave staff data requests remain available',()=>{
 const native=F.nativeRules(),R=require(path.join(F.raw,'request-decision406-core.js')),d=F.database();
 const deps={admin:u=>u.isFullAdmin===true,staff:require(path.join(F.raw,'staff-attendance-v56-core.js')),actions:require(path.join(F.raw,'staff-day-actions.js'))};deps.staff.init(d);d.leaves=[];
 d.v12.leaveRequests=[F.request({id:'LEGACY-A'}),F.request({id:'LEGACY-B'})];R.apply(d,F.fixedTime(()=>R.prepare(d,d.users[0],'leave','LEGACY-A',false,deps)));
 const plan=F.fixedTime(()=>R.prepare(d,d.users[0],'leave','LEGACY-B',false,deps)),after=clone(d);R.apply(after,plan);const changes=D.diff(d,after);
 assert.doesNotThrow(()=>native('validate',{before:d,after:D.apply(d,changes),actor:d.users[0],changes,operationId:'OP-REJECT-HISTORIC',compactValidation350:true}));
 assert.equal(after.v12.leaveRequests[1].status,'مرفوض');
 const request={id:'REQ-DATA-INDEPENDENT',kind:'data',userId:'TU1',yearId:'Y1',targetType:'staff',targetId:'ST1',fieldCode:'name',requestedValue:'Synthetic corrected teacher',previousValue:d.staff[0].name,reason:'Synthetic data correction'};
 const out=native('portal',{database:d,actor:d.users[1],operation:F.operation({id:'P-DATA-INDEPENDENT',payload:request})}).database;
 assert.equal(out.v12.dataChangeRequests.length,1);assert.equal(out.v12.leaveRequests.length,2);
});
test('notification UI awaits durable commit; a new notice arriving while saving remains visible',{timeout:5000},async()=>{
 const db=F.notificationDatabase(3);let complete,entered,commits=0,resets=0;const started=new Promise(resolve=>{entered=resolve;});
 const window={db,currentUser:db.users[0],SchoolNotificationYear312:N,SchoolWorkspaceCore:{admin:u=>u.isFullAdmin===true},confirm:()=>true,saveDb:async()=>true,SchoolOfflineData:{committed(){commits++;entered();return new Promise(resolve=>{complete=resolve;});}},SchoolNativeServices:{resetNotifications(){resets++;}},toast(){}};
 const document={addEventListener(){},getElementById(){return null;}};vm.runInNewContext(fs.readFileSync(path.join(F.raw,'notification-admin255.js'),'utf8'),{window,document,console,setTimeout,clearTimeout});
 let settled=false;const saving=window.SchoolNotificationAdmin255.clearAll().then(result=>{settled=true;return result;});await started;assert.equal(commits,1);assert.equal(settled,false);
 const cutoff=db.settings.notificationClearedBefore312,arrival={id:'AFTER-CUTOFF',yearId:'Y1',createdAt:new Date(Date.parse(cutoff)+1).toISOString()};db.v12.notifications.push(arrival);
 // A switched session must not receive the old session's UI refresh.
 window.currentUser=db.users[1];complete();assert.equal(await saving,true);assert.equal(resets,0);assert.equal(N.visible(db,arrival,db.users[0]),true);assert.equal(db.v12.operationLedger.length,1);
});
