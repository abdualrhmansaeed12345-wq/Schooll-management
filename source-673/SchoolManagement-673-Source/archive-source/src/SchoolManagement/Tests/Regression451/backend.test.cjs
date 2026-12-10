'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const H=require('./backend-fixtures.cjs'),B=require('../../Resources/Raw/operation-batch305.js'),run=H.F.nativeRules();
let passed=0;const results=[];
function check(name,work){try{work();results.push({name,ok:true});passed++;console.log('PASS '+name);}catch(error){console.error('FAIL '+name+'\n'+error.stack);throw error;}}
function validate(x){const before=JSON.stringify(x),result=run('validate',x);assert.equal(JSON.stringify(x),before,'Native entry preserves supplied originals');return {result,after:H.D.apply(x.after,result.canonicalChanges350||[])};}
function reject(x,pattern){assert.throws(()=>run('validate',x),pattern);}
function alter(name,mutate){const x=H.fixture(name),after=H.clone(x.after);mutate(after,x);return H.makeInput(x.before,after,x.operationId);}
for(const [name,input]of Object.entries(H.all()))check('actual NativeRules registry accepts '+name,()=>validate(input));
check('appointment notices reach current family and invited teacher without admin self notice',()=>{
 const {after}=validate(H.fixture('appointment')),list=after.v12.notifications;assert.equal(list.length,2);assert.deepEqual(list.find(n=>n.studentId==='S1').recipients,['P1','P2','U1']);const staff=list.find(n=>n.staffId==='ST1');assert.deepEqual(staff.recipients,['TU1','TU2']);assert(!staff.studentId&&!staff.classId);assert(list.every(n=>!n.recipients.includes('ADMIN')));
});
check('evaluation uses authoritative staff accounts and denies inactive notification recipients',()=>{
 const b=H.base();b.users.find(u=>u.id==='TU2').v12Permissions={notifications:{view:false}};const a=H.clone(b);H.actions.evaluation(a);const {after}=validate(H.makeInput(b,a));assert.deepEqual(after.v12.notifications[0].recipients,['TU1']);
});
check('legacy appointment edits retain missing year/creator identity and use acceptance time',()=>{
 const b=H.base(),prior=H.appointment();delete prior.yearId;delete prior.createdBy;b.v12.appointments.push(prior);const a=H.clone(b);Object.assign(a.v12.appointments[0],{reason:'Synthetic correction',updatedAt:H.later,updatedBy:'ADMIN'});const {after}=validate(H.makeInput(b,a));assert(!Object.hasOwn(after.v12.appointments[0],'yearId'));assert(!Object.hasOwn(after.v12.appointments[0],'createdBy'));assert(after.v12.notifications.every(n=>n.createdAt===H.later));
});
check('legacy appointment cancellation retains original identity',()=>{const b=H.base(),prior=H.appointment();delete prior.yearId;delete prior.createdBy;b.v12.appointments.push(prior);const a=H.clone(b);Object.assign(a.v12.appointments[0],{status:'ملغى',cancelledAt:H.later,cancelledBy:'ADMIN',updatedAt:H.later,updatedBy:'ADMIN'});validate(H.makeInput(b,a));});
check('evaluation score outside original bounds rejected',()=>reject(alter('evaluation',a=>a.evaluations[0].score=101),/التقييم/));
check('evaluation cannot impersonate creator',()=>reject(alter('evaluation',a=>a.evaluations[0].createdBy='TU1'),/منشئ/));
check('staff record reference must exist',()=>reject(alter('evaluation',a=>a.evaluations[0].staffId='MISSING'),/الموظف/));
check('appointment must retain pupil-class membership',()=>reject(alter('appointment',a=>a.v12.appointments[0].classId='C2'),/الفصل/));
check('appointment guardian must be linked to the pupil',()=>reject(alter('appointment',a=>a.v12.appointments[0].guardianId='G3'),/ولي الأمر/));
check('secondary guardian is a valid appointment relationship',()=>validate(alter('appointment',a=>a.v12.appointments[0].guardianId='G2')));
check('appointment prevents duplicate staff slot',()=>{const b=H.base();b.v12.appointments.push(H.appointment('PRIOR'));const a=H.clone(b);H.actions.appointment(a);reject(H.makeInput(b,a),/موعد آخر/);});
check('calendar date outside academic year rejected',()=>reject(alter('evaluation',a=>a.evaluations[0].date='2025-01-01'),/خارج السنة/));
check('closed-year administration remains blocked',()=>{const b=H.base();b.years[0].closed=true;const a=H.clone(b);H.actions.evaluation(a);reject(H.makeInput(b,a),/السنة.*المفتوحة/);});
check('teacher cannot write admin evaluation',()=>{const x=H.fixture('evaluation');x.actor=x.before.users[1];reject(x,/إدارة المدرسة/);});
check('direct leave prevents duplicate day including a rejected prior leave',()=>{const b=H.base();H.actions.leave(b);b.leaves[0].status='مرفوض';const a=H.clone(b);a.leaves.push({...a.leaves[0],id:'LV2',status:'قيد المراجعة'});reject(H.makeInput(b,a),/طلب إجازة/);});
check('request-linked leave cannot bypass request decision',()=>reject(alter('leave',a=>a.leaves[0].leaveRequestId='REQUEST'),/الطلب الأصلي/));
check('manual selected student expands only its authoritative secondary guardian',()=>{const x=alter('manual_student',a=>a.v12.notifications[0].recipients=['P1','U1']);const {after}=validate(x);assert.deepEqual(after.v12.notifications[0].recipients,['P1','P2','U1']);});
check('manual selected student rejects unrelated parent',()=>reject(alter('manual_student',a=>a.v12.notifications[0].recipients.push('P3')),/مستلم.*خارج/));
check('manual selected student rejects nonexistent recipient',()=>reject(alter('manual_student',a=>a.v12.notifications[0].recipients.push('OTHER-SCHOOL-USER')),/مستلم.*خارج/));
check('manual selected student rejects stale irrelevant user scope',()=>reject(alter('manual_student',a=>a.v12.notifications[0].userId='P3'),/نطاقًا متبقيًا/));
check('manual selected student rejects public widening',()=>reject(alter('manual_student',a=>a.v12.notifications[0].public=true),/خصوصيته/));
check('manual notification retains explicit permission denial',()=>{const b=H.base();b.users.find(u=>u.id==='P1').v12Permissions={notifications:{view:false}};const a=H.clone(b);H.actions.manual_student(a);reject(H.makeInput(b,a),/مستلم.*خارج/);});
check('manual notification denies actor impersonation',()=>reject(alter('manual_student',a=>a.v12.notifications[0].createdBy='P3'),/منشئ/));
check('manual type editing and archived history follow existing UI contract',()=>{const b=H.base();H.actions.manual_student(b);const a=H.clone(b);Object.assign(a.v12.notifications[0],{type:'تقييم',updatedBy:'ADMIN',updatedAt:H.later});const edited=validate(H.makeInput(b,a)).after,archived=H.clone(edited);Object.assign(archived.v12.notifications[0],{active:false,archivedAt:H.later,archivedBy:'ADMIN',updatedAt:H.later,updatedBy:'ADMIN'});validate(H.makeInput(edited,archived));});
check('archived manual notice cannot be reopened by removing archival fields',()=>{const b=H.base();H.actions.manual_student(b);Object.assign(b.v12.notifications[0],{active:false,archivedAt:H.stamp,archivedBy:'ADMIN'});const a=H.clone(b);delete a.v12.notifications[0].archivedAt;delete a.v12.notifications[0].archivedBy;Object.assign(a.v12.notifications[0],{active:true,title:'Synthetic changed historical title'});reject(H.makeInput(b,a),/المؤرشف يحتفظ بأصله/);});
check('feedback response does not mutate original body or reply aliases',()=>{reject(alter('feedback_reply',a=>a.v12.portalFeedback[0].message='changed'),/نصها التاريخي/);reject(alter('feedback_reply',a=>a.v12.portalFeedback[0].reply='unexpected'),/نصها التاريخي/);});
check('feedback status remains one of the original three states',()=>reject(alter('feedback_reply',a=>a.v12.portalFeedback[0].status='معتمد'),/قرار الشكوى/));
check('feedback deletion requires exact audit IDs and count',()=>{reject(alter('feedback_delete',a=>a.v12.operationLedger[0].after.count=1),/سجل حذف الشكاوى/);reject(alter('feedback_delete',a=>a.v12.operationLedger[0].after.ids=['FB1']),/سجل حذف الشكاوى|الشكوى المحذوفة/);});
check('feedback deletion preserves message and owner even with an audit',()=>{reject(alter('feedback_delete',a=>a.v12.portalFeedback[0].message='changed'),/لا يغير نصها/);reject(alter('feedback_delete',a=>a.v12.portalFeedback[0].userId='P3'),/لا يغير نصها/);});
check('feedback deletion forbids hard deletion',()=>{const x=H.fixture('feedback_delete'),a=H.clone(x.after);a.v12.portalFeedback=[];reject(H.makeInput(x.before,a),/لا تنشئ أو تحذف/);});
check('communication tombstone is audited and content immutable',()=>{reject(alter('circular_delete',a=>a.announcements[0].message='changed'),/لا يغير نصه/);reject(alter('circular_delete',a=>a.v12.operationLedger=[]),/تدقيقه|deletedAt/);});
check('no-op clear cutoff cannot bypass audited communication deletion',()=>{const b=H.base();H.actions.circular(b);b.settings.notificationClearedBefore312=H.stamp;const a=H.clone(b);a.announcements[0].deletedAt=H.later;const x=H.makeInput(b,a);x.changes.push({path:['settings','notificationClearedBefore312'],beforeExists:true,before:H.stamp,afterExists:true,after:H.stamp});reject(x,/deletedAt|تدقيقه/);});
check('actual audited clear still accepts future-dated announcement tombstones',()=>{const Y=require('../../Resources/Raw/notification-year312-core.js'),b=H.base();H.actions.circular(b);for(const n of [b.announcements[0],b.v12.notifications[0]])n.createdAt='2099-01-01T00:00:00.000Z';const a=H.clone(b);Y.clearAll(a,a.users[0]);assert(a.announcements[0].deletedAt);validate(H.makeInput(b,a));});
check('valid clear cannot carry an unaudited ordinary announcement deletion',()=>{const Y=require('../../Resources/Raw/notification-year312-core.js'),b=H.base();H.actions.circular(b);const a=H.clone(b);Y.clearAll(a,a.users[0]);a.announcements[0].deletedAt=a.settings.notificationClearedBefore312;reject(H.makeInput(b,a),/لا تطابق المسح الموثق/);});
check('large feedback deletion keeps all four-field tombstones with audit in one group',()=>{
 const b=H.base();b.v12.portalFeedback=Array.from({length:81},(_,i)=>({...b.v12.portalFeedback[0],id:'FB'+i}));const a=H.clone(b);H.actions.feedback_delete(a);const input=H.makeInput(b,a),groups=B.batches(input.changes,a,20);assert.equal(groups.length,1);assert(groups[0].length>200);validate(input);
});
check('two separate offline feedback deletions preserve independent groups',()=>{const b=H.base(),a=H.clone(b);for(const [i,row]of a.v12.portalFeedback.entries()){const at=i?'2026-10-28T12:00:00.000Z':H.later;Object.assign(row,{deletedAt:at,deletedBy:'ADMIN',updatedAt:at,updatedBy:'ADMIN'});a.v12.operationLedger.push({id:'FEEDBACK451-delete-'+at+'-ADMIN',kind:'portalFeedbackLifecycle451',action:'delete',table:'v12.portalFeedback',userId:'ADMIN',at,after:{ids:[row.id],count:1}});}const groups=B.batches(H.D.diff(b,a),a,20);assert.equal(groups.length,2);let current=b;for(const changes of groups){const next=H.D.apply(current,changes);validate({...H.makeInput(current,next),changes});current=next;}});
check('actual manual invoice receipt uses classification without rewriting original wire',()=>{const {input,rawAfter}=H.receiptFixture();assert.equal(input.after.financialVouchers[0].receiptKind,'invoice');assert.equal(rawAfter.invoices[0].updatedAt,H.later);assert(!input.changes.some(c=>c.path.at(-1)==='updatedAt'));validate(input);});
check('actual bulk pay producer leaves one independent group per invoice and blank receipt classification',()=>{const bulk=H.bulkSettlementFixture();assert.deepEqual(bulk.receiptKinds,['','']);assert.equal(bulk.groups.length,2);assert(bulk.groups.every(g=>g.changes.filter(c=>c.path[0]==='financialVouchers').length===1));for(const group of bulk.groups)validate(group);});
check('explicit no-backorder school preserves full stock validation for fee receipts',()=>{const input=H.receiptFixture(0,false).input;validate(input);for(const d of [input.before,input.after]){d.schoolBooks=[{id:'B1',name:'Synthetic book'}];d.schoolWarehouses=[{id:'W1',name:'Synthetic warehouse'}];d.invoices.push({id:'STOCK',studentId:'S1',yearId:'Y1',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1}],active:true});}reject(input,/المخزون غير كاف/);});
check('explicit old invoice timestamp compatibility remains valid',()=>validate(H.receiptFixture().explicit));
check('receipt journal imbalance still rejected',()=>{const x=H.receiptFixture().input,a=H.clone(x.after);a.v12.journalLines.find(l=>l.journalId==='JF-payment-P-R451').debit+=1;reject(H.makeInput(x.before,a),/سطور القيد/);});
check('receipt total alteration remains rejected',()=>{const x=H.receiptFixture().input,a=H.clone(x.after);a.invoices[0].total=100;reject(H.makeInput(x.before,a),/أصل العملية/);});
check('closed-year invoice receipt remains rejected',()=>{const x=H.receiptFixture().input;x.before.years[0].closed=true;x.after.years[0].closed=true;reject(x,/مقفل/);});
check('certificate template saves with existing lifecycle and sync policy',()=>{
 const L=require('../../Resources/Raw/certificate-lifecycle292-core.js'),b=H.base(),a=H.clone(b);L.saveSettings(a,b.users[0],{templateId:'modern'},H.later);validate(H.makeInput(b,a));assert.equal(a.settings.certificateSettings292.templateId,'modern');
});
const report={ok:true,passed,syntheticOnly:true,nativeRegistry:true,tests:results};
if(process.argv[2]){const file=path.resolve(process.argv[2]);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(report,null,2));}
console.log(JSON.stringify({ok:true,passed,syntheticOnly:true}));
