'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const script=html.match(/<script id="school-v11-script">([\s\S]*?)<\/script>/)[1];
const records=fs.readFileSync(path.join(raw,'record-ids302.js'),'utf8');
function manager(extra={}){return{id:'MANAGER724',username:'qa724manager',name:'Synthetic manager 724',role:'admin',isFullAdmin:true,active:true,passwordHash:'synthetic-existing-hash',permissions:{finance:false,students:true},forcePasswordChange:true,...extra};}
function database(){return{settings:{firstRunSetupRequired:false},users:[manager(),manager({id:'DISABLED',username:'disabled',active:false}),manager({id:'BRANCH',username:'branch',role:'manager',branchId:'B1',branchManager:true,isFullAdmin:false}),{id:'TEACHER',username:'teacher',role:'teacher',active:false,permissions:{finance:false},forcePasswordChange:true}],v12:{}};}
function harness(db,currentUser=null){
 const events=[],writes=[],errors=[],timers=[],storage=[];
 const document={readyState:'loading',documentElement:{},addEventListener(name,fn,options){events.push({name,fn,options});},getElementById(){return null;},querySelector(){return null;},querySelectorAll(){return[];}};
 const c={db,currentUser,document,crypto:webcrypto,__schoolNativeHost:true,console:{error(...args){errors.push(args.map(x=>x?.message||String(x)).join(' '));}},MutationObserver:class{observe(){}},setTimeout(fn,delay){timers.push({fn,delay});return timers.length;},clearTimeout(){},requestAnimationFrame(){},localStorage:{getItem(){return null;},setItem(key,value){storage.push({key,value});}},schoolRefreshProductTitle719(){},v139NativeSaveDatabase403(value){writes.push(structuredClone(value));return false;}};
 c.window=c;vm.createContext(c);vm.runInContext(records,c,{filename:'record-ids302.js'});vm.runInContext(script,c,{filename:'index.html:school-v11-script'});
 assert.equal(events.length,1);assert.equal(events[0].name,'DOMContentLoaded');assert.equal(events[0].fn.name,'v11Init');assert.equal(events[0].options.once,true);
 return{c,writes,errors,timers,storage,start(){events[0].fn();assert.deepEqual(errors,[]);}};
}
// This observes the real caller at its existing native-save boundary. Returning
// false does not acknowledge, commit, or fabricate a durable native save.
const contexts=[
 ['current user',(db)=>db.users[0]],
 ['authenticated workspace',db=>{db.settings.workspaceOfficialAuthenticated=true;}],
 ['registered tenant',db=>{db.v12.tenant={registered:true};}],
 ['positive tenant revision',db=>{db.v12.tenant={revision:7};}],
 ['scoped bootstrap',db=>{db.v12.scopedBootstrap=true;}],
 ['scoped device',db=>{db.settings.isScopedDevice=true;}],
 ['portal projection',db=>{db.settings.portalScoped=true;}],
 ['local workspace',db=>{db.settings.localWorkspace435=true;}],
 ['pending local setup',db=>{db.settings.localSetupPending=true;}],
 ['local setup owner',db=>{db.settings.localSetupOwnerId='MANAGER724';}],
 ['existing school code',db=>{db.settings.schoolCode='SCH-DOWNLOAD';}],
 ['tenant school identity',db=>{db.v12.tenant={schoolId:'SCH-DOWNLOAD'};}],
 ['saved synchronization URL',db=>{db.settings.syncUrl='https://fixture.invalid/api/sync';}],
 ['saved API URL',db=>{db.settings.syncApiUrl='https://fixture.invalid/api/sync';}],
 ['tenant endpoint',db=>{db.v12.tenant={endpoint:'https://fixture.invalid/api/sync'};}],
 ['existing local sync state',db=>{db._localSync302={};}]
];
for(const [label,prepare]of contexts)test('actual startup preserves every existing account field for '+label,()=>{
 const db=database(),current=prepare(db),users=db.users,rows=users.slice(),permissions=rows.map(u=>u.permissions),before=structuredClone(users),h=harness(db,current);
 h.start();
 assert.deepEqual(db.users,before);assert.equal(db.users,users);rows.forEach((row,i)=>{assert.equal(db.users[i],row);assert.equal(row.permissions,permissions[i]);});
 assert.equal(db.settings.firstRunSetupRequired,false);assert.equal(db.settings.v11SecuritySchema,1);assert.equal(db.settings.v11Initialized,true);
 assert.equal(h.writes.length,1);assert.deepEqual(h.writes[0].users,before);assert.deepEqual(h.storage,[]);
 assert.equal(h.c.v11IsFullAdmin(db.users[0]),true);assert.equal(h.c.v11IsFullAdmin(db.users[2]),false);assert.equal(h.c.v11IsFullAdmin(db.users[3]),false);
 h.start();assert.deepEqual(db.users,before);assert.equal(db.users,users);assert.equal(h.writes.length,1);
});
test('actual native staged settings preserve the original manager identity and all explicit denials',()=>{
 const db=database();db.users=[manager({passwordSalt:'synthetic-salt',passwordChangedAt:'2026-12-05T00:00:00.000Z',mustChangePassword:false,forcePasswordChange:false})];
 const entry=fs.readFileSync(path.join(raw,'entry-workspace.js'),'utf8'),start=entry.indexOf('function stagedOverlay724('),end=entry.indexOf('\nasync function loginSchool489',start);assert(start>=0&&end>start);
 const c={w:{}};vm.createContext(c);vm.runInContext(entry.slice(start,end),c);
 const overlay=c.stagedOverlay724({managerCredential375:'MG375-'+'a'.repeat(64),revision:1},{schoolId:'SCH-DOWNLOAD',account:db.users[0]},'https://fixture.invalid/api/sync','qa724manager','SYNTHETIC-DEVICE732');
 Object.assign(db.settings,overlay.settings);Object.assign(db.v12,overlay.v12);
 const before=structuredClone(db.users),h=harness(db);h.start();assert.deepEqual(db.users,before);assert.deepEqual(h.writes[0].users,before);
 const stored=h.writes[0].users.find(u=>u.id==='MANAGER724');assert(stored&&stored.username==='qa724manager'&&stored.role==='admin');
 assert.equal(db.settings.offlineAccount.userId,'MANAGER724');assert.equal(db.settings.managerCredential375.userId,'MANAGER724');assert.equal(stored.permissions.finance,false);
});
test('a protected safe account projection without password fields stays active',()=>{
 const db=database();db.users=[manager()];delete db.users[0].passwordHash;db.settings.workspaceOfficialAuthenticated=true;
 const before=structuredClone(db.users),h=harness(db);h.start();assert.deepEqual(db.users,before);assert.equal(db.users[0].active,true);assert.deepEqual(h.writes[0].users,before);
});
test('protected missing and nonarray user projections are neither replaced nor treated as first-run setup',()=>{
 for(const users of [undefined,null,{selectionMetadataOnly:true}]){
  const db={settings:{workspaceOfficialAuthenticated:true,firstRunSetupRequired:false},v12:{}};if(users!==undefined)db.users=users;
  const present=Object.hasOwn(db,'users'),h=harness(db);h.start();assert.equal(Object.hasOwn(db,'users'),present);assert.equal(db.users,users);assert.equal(db.settings.firstRunSetupRequired,false);
 }
});
test('a protected school with no administrator retains its stored setup state',()=>{
 const db={settings:{firstRunSetupRequired:false},users:[{id:'TEACHER',role:'teacher',active:true}],v12:{tenant:{registered:true}}},before=structuredClone(db.users),h=harness(db);
 h.start();assert.deepEqual(db.users,before);assert.equal(db.settings.firstRunSetupRequired,false);
});
test('full-administrator aliases remain read-only and branch restrictions remain effective',()=>{
 for(const role of ['admin','مدير','schoolManager']){
  const db={settings:{workspaceOfficialAuthenticated:true},users:[manager({role,isFullAdmin:false})],v12:{}},before=structuredClone(db.users),h=harness(db);
  h.start();assert.equal(h.c.v11IsFullAdmin(db.users[0]),true);assert.deepEqual(db.users,before);
  const branch={...db.users[0],branchId:'B1',branchManager:true};assert.equal(h.c.v11IsFullAdmin(branch),false);assert.deepEqual(db.users,before);
 }
});
test('the marker-free legacy seed retains its original normalization and then becomes idempotent',()=>{
 const db={settings:{},users:[manager({active:false,isFullAdmin:false})],v12:{}},h=harness(db);
 h.start();assert.equal(db.users[0].role,'مدير');assert.equal(db.users[0].active,true);assert.equal(db.users[0].isFullAdmin,true);assert.equal(db.users[0].permissions.finance,true);assert.equal(db.users[0].mustChangePassword,true);
 assert.match(db.settings.schoolCode,/^SCH-[A-Z2-9]{6,24}$/);assert.equal(h.writes.length,1);
 const first=JSON.stringify(db.users),rows=db.users;h.start();assert.equal(JSON.stringify(db.users),first);assert.equal(db.users,rows);assert.equal(h.writes.length,1);
});
test('pristine empty accounts and credential-free legacy administrator keep the old first-run behavior',()=>{
 const empty={settings:{},v12:{}},first=harness(empty);first.start();assert(Array.isArray(empty.users));assert.equal(empty.users.length,0);assert.equal(empty.settings.firstRunSetupRequired,true);
 const db={settings:{},users:[manager()],v12:{}};delete db.users[0].passwordHash;const h=harness(db);h.start();assert.equal(db.users[0].active,false);assert.equal(db.users[0].role,'مدير');
});
