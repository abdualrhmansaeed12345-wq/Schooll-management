'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {harness,D,copy}=require('../ServerRestore512/harness.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw'),source=name=>fs.readFileSync(path.join(raw,name),'utf8');
test('login with an older server keeps the restored data and exact old operation journal, even if local matches the old confirmed base',async()=>{
 const h=await harness();h.api.rememberLogin(h.base,399,{schoolId:h.schoolId,endpoint:h.endpoint});
 const old=copy(h.db._localSyncAck317),local=copy(h.db);
 const out=h.api.prepareLogin(h.db,copy(h.base),{schoolId:h.schoolId,endpoint:h.endpoint},0);
 assert.equal(out.database,h.db);assert.equal(out.remember,false);assert.equal(out.conflict,true);assert.match(out.reason,/SYNC_CURSOR_AHEAD/);
 assert.deepEqual(copy(h.db._localSyncAck317),old);assert(D.operationEqual(local,h.db));assert.equal(h.api.baseline().revision,399);
});
test('fresh login on equal revision is not blocked',async()=>{
 const h=await harness();h.api.rememberLogin(h.base,3,{schoolId:h.schoolId,endpoint:h.endpoint});
 const out=h.api.prepareLogin(h.db,copy(h.base),{schoolId:h.schoolId,endpoint:h.endpoint},3);assert.equal(out.remember,true);
});
test('startup license usage does not reset or rebind counters on school mismatch',()=>{
 const src=source('index.html'),start=src.indexOf('function schoolV9ScopedUsage('),end=src.indexOf('function schoolV9ScopedLicense()',start);
 assert(start>=0&&end>start);
 const db={v12:{operationCount:173,schoolLicenseUsage:{version:2,schoolId:'SCH-OLD234',trialUsed:73,licenseUsed:100,licenseId:'SIGNED',history:[{id:'ORIGINAL'}]}}};
 const original=copy(db);const ctx=vm.createContext({schoolV9ScopedDb:()=>db,schoolV9ScopedSchoolId:()=>'SCH-NEW234',schoolV9ScopedId:v=>String(v||'').toUpperCase(),schoolV9ScopedText:v=>String(v||''),schoolV9Num:Number,schoolV9Now:()=>{throw Error('A mismatched epoch cannot be initialized');}});
 vm.runInContext(src.slice(start,end),ctx);
 assert.equal(ctx.schoolV9ScopedUsage(true,{}),null);assert.equal(ctx.schoolV9ScopedUsage(false,{}),null);assert.deepEqual(db,original);
});
test('bound/restored school rename is refused before server request or local mutation',async()=>{
 const db={settings:{schoolCode:'SCH-OLD234',localRestoreAwaitingSyncSetup:true},v12:{tenant:{registered:true}}},before=copy(db);
 const w={db,currentUser:{id:'ADM',role:'admin'},SchoolSetupCore:{manager:()=>true},SchoolSyncProfileCore:{linked:()=>true},SchoolSyncCenter:{config:()=>({schoolId:'SCH-OLD234',endpoint:'https://school.invalid/api/sync',token:'synthetic-current-key'})},v1392SyncRequest:()=>{throw Error('unexpected request');}};
 const d={addEventListener(){},readyState:'loading'};
 vm.runInContext(source('sync-identity-actions.js'),vm.createContext({window:w,document:d,setTimeout:()=>0}));
 await assert.rejects(w.SchoolSyncIdentityActions.change('school','SCH-NEW234',w.SchoolSyncCenter.config()),{code:'SCHOOL_ID_MIGRATION_REQUIRED572'});
 assert.deepEqual(db,before);
});
test('logout waits for pending native local save before removing authentication',async()=>{
 const actions=[],w={SchoolEntryIsolation:{native:true},SchoolSession250:{clear:()=>actions.push('clear')},SchoolAutoSync:{pause:()=>()=>{}},SchoolOfflineData:{committed:async()=>{actions.push('flush');throw Error('synthetic save failure');}},schoolAppNavigate:()=>{actions.push('native');return true;},toast:()=>{},SchoolV1393Targeted:{logoutToLogin:()=>actions.push('logout')}};
 const d={getElementById:()=>null,addEventListener(){},readyState:'loading'};
 const ctx=vm.createContext({window:w,document:d,setTimeout:()=>0,clearTimeout(){},URLSearchParams,console});
 const src=source('entry-workspace.js');const end=src.indexOf('function canSelectParentSchool');
 vm.runInContext(src.slice(0,end)+'w.SchoolWorkspaceEntry={logout};})(window,document);',ctx);
 assert.equal(await w.SchoolWorkspaceEntry.logout(),false);assert.deepEqual(actions,['flush']);
});
