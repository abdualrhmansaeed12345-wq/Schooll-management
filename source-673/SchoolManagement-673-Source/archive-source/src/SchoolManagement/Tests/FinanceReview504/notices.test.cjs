'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const H=require('../TeacherNotifications461/fixtures.cjs'),native=H.nativeRules();
function fixture(){const d=H.database();d.announcements=[{id:'SAME504',yearId:'Y1',type:'تعميم',title:'Synthetic announcement',createdAt:'2026-10-25T00:00:00Z',recipients:['TU1']}];d.v12.notifications=[{...d.announcements[0],title:'Synthetic notice'}];return d;}
function apply(d,type,key,id='OP-NOTICE504-A'){return native('portal',{database:d,actor:d.users[1],operation:{id,userId:'TU1',type,createdAt:new Date().toISOString(),payload:{yearId:'Y1',keys:[key]}}}).database;}
test('live announcement retains a: identity, deduplicates its downloaded mirror and queues the correct read',()=>{
 const server=fixture(),feed=native('notificationProject404',{database:server,actor:server.users[1]}).notifications,d=structuredClone(server);d.v12.notifications=[];
 const sent=[],w={db:d,currentUser:d.users[1],SchoolPortalCore:H.C,SchoolWorkspaceCore:{admin:()=>false},SchoolNotificationYear312:H.N,SchoolNativeServices:{live:()=>feed},SchoolPortal:{enqueueMany:ops=>sent.push(...ops)},addEventListener(){}},document={addEventListener(){},querySelectorAll:()=>[]};
 vm.runInNewContext(fs.readFileSync('Resources/Raw/workflow.js','utf8'),{window:w,document,localStorage:{getItem:()=>null,setItem(){}},setInterval(){},setTimeout(){},Date,console});
 assert.deepEqual(Array.from(w.SchoolWorkflow.notices(),n=>n._readKey).sort(),['a:SAME504','n:SAME504']);w.SchoolWorkflow.markAllRead();assert.deepEqual(Array.from(sent[0].payload.keys).sort(),['a:SAME504','n:SAME504']);
 for(const key of sent[0].payload.keys)assert.equal(apply(server,'notice_read',key).v12.readReceipts.at(-1).noticeKey,key);
});
test('second-device read and repeated dismissal remain idempotent after the first dismissal',()=>{
 const first=apply(fixture(),'notice_dismiss','a:SAME504'),receipt=JSON.stringify(first.v12.readReceipts);
 for(const type of ['notice_read','notice_dismiss']){const next=apply(first,type,'a:SAME504','OP-NOTICE504-'+type);assert.equal(JSON.stringify(next.v12.readReceipts),receipt);}
});
for(const mode of ['other-recipient','missing','future','other-year','permission-denied'])test('receipt still refuses '+mode,()=>{
 const d=fixture();if(mode==='other-recipient')d.announcements[0].recipients=['TU3'];if(mode==='missing')d.announcements=[];if(mode==='future')d.announcements[0].scheduledAt='2099-01-01T00:00:00Z';if(mode==='other-year')d.announcements[0].yearId='Y0';if(mode==='permission-denied')d.users[1].v12Permissions={notifications:{view:false}};
 assert.throws(()=>apply(d,'notice_read','a:SAME504'));
});
test('a receipt belonging to another user never authorizes a hidden announcement',()=>{const d=fixture();d.announcements[0].recipients=['TU3'];d.v12.readReceipts=[{id:'OTHER',userId:'TU3',noticeKey:'a:SAME504',readAt:'2026-10-26',dismissedAt:'2026-10-26'}];assert.throws(()=>apply(d,'notice_read','a:SAME504'));});
test('immutable legacy n: announcement key saves only its canonical a: receipt',()=>{const d=fixture();d.v12.notifications=[];const first=apply(d,'notice_read','n:SAME504');assert.equal(first.v12.readReceipts.length,1);assert.equal(first.v12.readReceipts[0].noticeKey,'a:SAME504');const second=apply(first,'notice_read','a:SAME504','OP-CANONICAL504');assert.equal(second.v12.readReceipts.length,1);});
test('private real n: collision prevents legacy alias even when a: is visible',()=>{const d=fixture();d.v12.notifications[0].recipients=['TU3'];assert.throws(()=>apply(d,'notice_read','n:SAME504'));assert.equal(apply(d,'notice_read','a:SAME504').v12.readReceipts.length,1);});
