'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../..');
const source=f=>fs.readFileSync(path.join(root,f),'utf8');
test('bootstrap starts larger collections first without removing validation or fixed worker limit',()=>{
 const s=source('Resources/Raw/reliable-sync.js');
 assert.match(s,/collections\.sort\(/);
 assert.match(s,/Math\.min\(3,collections\.length\)/);
 assert.match(s,/await digest\(payload\)!==r\.sha256/);
 assert.match(s,/end\.bootstrapComplete!==true/);
 assert.match(s,/start603\+=8/);
});
test('native notification configuration sends only current workflow read notification keys',()=>{
 const commands=[],store={};
 const currentUser={id:'U',active:true};
 const w={__schoolNativeHost:true,__schoolNativeInstallationId:'fixture-device',currentUser,db:{settings:{schoolCode:'SCHOOL',syncUrl:'https://school.invalid/api/sync'}},SchoolWorkspaceCore:{role:()=> 'admin',admin:()=>true},SchoolWorkflow:{read:()=>new Set(['n:read-1','a:announcement','n:read|2','n:','other'])},schoolAppNavigate:x=>commands.push(x),addEventListener(){},navigator:{onLine:true}};
 const d={addEventListener(){}};
 vm.runInNewContext(source('Resources/Raw/native-services.js'),{window:w,document:d,localStorage:{getItem:k=>store[k]},setInterval(){},setTimeout(){},navigator:w.navigator});
 const cfg={endpoint:'https://school.invalid/api/sync',schoolId:'SCHOOL'};
 assert.equal(w.SchoolNativeServices.notifications({token:'a'.repeat(64),schoolId:'OTHER'},cfg,currentUser),false);
 assert.equal(w.SchoolNativeServices.notifications({token:'a'.repeat(64),schoolId:'SCHOOL',userId:'U'},cfg,currentUser),true);
 assert.deepEqual(Array.from(w.__schoolNotificationSession.readNoticeIds608),['read-1','read|2']);
 assert.deepEqual(commands,['schoolapp://notifications-configure']);
});
test('Android seeds seen history before first poll and uses a consistent persisted limit',()=>{
 const s=source('Platforms/Android/SchoolNotificationService.cs');
 assert.match(s,/SeenLimit608 = 20000/);
 assert.match(s,/JsonSerializer\.Serialize\(seen\.TakeLast\(SeenLimit608\)\)/);
 assert.match(s,/readNoticeIds608 = null/);
 assert(s.indexOf('SaveSeen608(seenKey, seen);')<s.indexOf('await PollAsync();'));
 assert.doesNotMatch(s,/seen\.TakeLast\(2000\)/);
});

test('portal home excludes read notifications while history retains them',()=>{
 const currentUser={id:'U',role:'teacher'};
 const db={settings:{schoolCode:'SCH',syncUrl:'https://school.invalid'},v12:{notifications:[{id:'OLD',title:'OLD_TITLE',createdAt:'2026-11-26'},{id:'NEW',title:'NEW_TITLE',createdAt:'2026-11-27'}],readReceipts:[{userId:'U',noticeKey:'n:OLD'},{userId:'OTHER',noticeKey:'n:NEW'}]}};
 const w={db,currentUser,SchoolPortalCore:{rows:(obj,k)=>obj?.[k]||[],same:(a,b)=>String(a)===String(b),addressed:()=>true,role:u=>u.role},SchoolWorkspaceCore:{admin:()=>false},addEventListener(){}};
 const d={addEventListener(){}};
 vm.runInNewContext(source('Resources/Raw/workflow.js'),{window:w,document:d,localStorage:{getItem:()=>null},setInterval(){},setTimeout(){}});
 const home=w.SchoolWorkflow.portalNotices(null,false),history=w.SchoolWorkflow.portalNotices(null,true);
 assert.match(home,/NEW_TITLE/);assert.doesNotMatch(home,/OLD_TITLE/);
 assert.match(history,/OLD_TITLE/);assert.match(history,/NEW_TITLE/);
});
