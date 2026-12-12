'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const index=read('Resources/Raw/index.html');
const load=index.slice(index.indexOf('function loadDb(){'),index.indexOf('function saveDb('));
const integrity=index.match(/<script id="school-startup-integrity723">([\s\S]*?)<\/script>/)[1];
const storage=index.slice(index.indexOf('var startupSeed447='),index.indexOf('window.v139NativeWriteBusy415='));
const ensure=index.match(/<script>(if\(!window\.v139HasDiskBase768[\s\S]*?)<\/script>/)[1];
function start(mode){
 const schoolId='SCH-ABC234',generation='doc',events=[],stats={writes:0,seeds:0,releases:0};
 const receipt={sha:'a'.repeat(64),schoolId,isDemo:false,sequence:'18'};
 const data={settings:{schoolCode:schoolId},users:[{id:12}],_localSyncAck317:{operations:[{id:'PENDING'}]}};
 const w={__schoolNativeHost:true,__schoolStartupIntegrity723:true,__schoolUiGeneration313:generation,__schoolStartupWorkspace723:{version:1,generation,hasSnapshot:true,pristine:false,schoolId,isDemo:false},
  __schoolStartupSeed447:{version:1,documentGeneration447:generation,receipt,manifest:{entries:[]}},
  SchoolBackgroundSync349:{seedStartup447(){stats.seeds++;return true;}},
  v139NativeDatabaseJson:()=>JSON.stringify(data),v139ReleaseStartup447(){stats.releases++;},
  v139NativeSaveDatabase403(){stats.writes++;return true;}};
 if(mode==='missing')delete w.__schoolStartupSeed447;
 if(mode==='stale')w.__schoolStartupSeed447.documentGeneration447='old';
 if(mode==='invalid')receipt.sha='bad';
 if(mode==='restore'){w.__schoolDeferredRecovery575=schoolId;w.SchoolLocalBaseline428={prepareRecovery575:d=>d};}
 if(mode==='mismatch')data.settings.schoolCode='SCH-BAD234';
 if(mode==='new'){delete w.__schoolStartupSeed447;w.v139NativeDatabaseJson=()=>'';Object.assign(w.__schoolStartupWorkspace723,{pristine:true,hasSnapshot:false,schoolId:''});}
 const document={readyState:'loading',addEventListener(name,fn){assert.equal(name,'DOMContentLoaded');events.push(fn);}};
 const context=vm.createContext({window:w,document,normalize:v=>v||data,native:true,lastCommittedGeneration406:-1,console:{error(){},warn(){}}});
 vm.runInContext(integrity+'\n'+storage+'\n'+load,context);
 w.db=vm.runInContext('loadDb()',context);
 vm.runInContext(ensure,context);events.forEach(fn=>fn());
 return {w,stats};
}
test('verified native launch does no startup write, no early worker job or fake receipt',async()=>{
 const {w,stats}=start('current');
 assert.deepEqual(stats,{writes:0,seeds:0,releases:1});
 assert.equal(w.__schoolLocalPartsReceipt403,undefined);
 assert.equal(w.db._localSyncAck317.operations[0].id,'PENDING');
 assert.equal(await w.v139EnsureStartup447(),true);assert.equal(await w.v139EnsureStartup447(),true);
 assert.equal(stats.seeds,1);assert.equal(w.__schoolLocalPartsReceipt403.sequence,'18');
 assert.ok(index.includes('Promise.resolve(window.v139EnsureStartup447()).then(()=>window.SchoolAutoSync.prepareLocalDatabase403'));
});
for(const mode of ['new','restore','missing','stale','invalid'])test('preserve startup save for '+mode,()=>{
 assert.equal(start(mode).stats.writes,1);
});
test('a school mismatch still fails closed',()=>assert.throws(()=>start('mismatch'),e=>e.startupCode723==='SCHOOL_MISMATCH'));
test('native slow path keeps polling and reserves rescue for an explicit choice',()=>{
 const lifecycle=read('MainPage.Lifecycle250.cs'),watch=lifecycle.slice(lifecycle.indexOf('private async Task WatchStartup250Async'),lifecycle.indexOf('private VerticalStackLayout?'));
 assert.match(watch,/await MarkLocalDocumentLoadedAsync/);assert.match(watch,/Expired: true/);
 assert.doesNotMatch(watch,/break;|LazyBlobs723.Clear|ShowNativeRecovery387|_loading.Text/);
 assert.match(lifecycle,/rescue.Clicked.*ActionAllowed.*ShowNativeRecovery387/);
 assert.match(read('MainPage.cs'),/entry-ready768[\s\S]{1,300}IsCurrent\(GetQueryValue[\s\S]{1,130}await MarkLocalDocumentLoadedAsync/);
});
test('signed-out polling never schedules sync and active sessions still poll',()=>{
 const source=read('Resources/Raw/admin-auto-sync.js'),body=source.slice(source.indexOf('function periodicPoll642(){'),source.indexOf('function init(){',source.indexOf('function periodicPoll642(){')));
 const ctx=vm.createContext({paused:false,activeRun:null,running:false,visibilityBlocked465:()=>false,account:()=>null,window:{db:{}},idleCheckpoint326:null,called:0});
 vm.runInContext(body+';function run(){called++}periodicPoll642()',ctx);assert.equal(ctx.called,0);
 ctx.account=()=>({id:1});vm.runInContext('periodicPoll642()',ctx);assert.equal(ctx.called,1);
});
test('solution folders point to the actual files once, without moving runtime assets',()=>{
 const sln=read('Departments/SchoolManagement.slnx'),files=Array.from(sln.matchAll(/<File Path="\.\.\/([^"]+)"/g),m=>m[1]);
 assert.ok(files.length>400);assert.equal(files.length,new Set(files).size);
 for(const file of files)assert.ok(fs.statSync(path.join(root,file)).isFile(),file);
 for(const folder of ['reports','settings','students','finance','uniform','sync'])assert.ok(sln.includes('Name="/'+folder+'/"'));
});
test('trial snapshot reads no unchanged pages and counts changed or new IDs once',t=>{
 const lazy=require('../../Resources/Raw/lazy-records725.js'),usage=require('../../Resources/Raw/operation-usage413-core.js');
 const previous=globalThis.SchoolLazyRecords725;globalThis.SchoolLazyRecords725=lazy;
 t.after(()=>{if(previous)globalThis.SchoolLazyRecords725=previous;else delete globalThis.SchoolLazyRecords725;});
 let pages=0;
 lazy.configure({enabled:true,generation:'gen768',pageUrl:'https://school.local/__school_page725',readPage(){pages++;return JSON.stringify([{id:'A',amount:9},{id:'B',amount:2}]);}});
 const rows=lazy.fromMarker({$schoolLazyArray725:1,count:2,parts:['a'.repeat(64)]});
 const school={settings:{schoolCode:'SCH-ABC234'},monthlyAssessments:rows};
 usage.seed(school);const proposal=usage.plan(school,'review');assert.equal(proposal.count,0);
 usage.accept(school,proposal);
 const other={...school,monthlyAssessments:lazy.clone(rows)};usage.carry(school,other);
 assert.equal(usage.plan(other,'review').count,0);assert.equal(pages,0);
 rows[0].amount=10;assert.equal(usage.plan(school,'edit').count,0);
 rows.push({id:'C'});const add=usage.plan(school,'add');assert.equal(add.count,1);assert.equal(add.records[0].id,'C');
 usage.refuse(school,add);assert.equal(usage.plan(school,'add').count,1);
 usage.accept(school,add);assert.equal(usage.plan(school,'edit').count,0);
 rows[1].id='D';assert.equal(usage.plan(school,'edit').count,1);
 rows[1].id='B';assert.equal(usage.plan(school,'edit').count,0);
 assert.equal(usage.plan(other,'edit').count,0);assert.ok(pages>0);
});
test('only first-time documents run the legacy V5 write before the login form',()=>{
 const code=index.split('\n').find(line=>line.includes("schoolBaseSaveDb('ترقية نظام المدرسة إلى الإصدار 5.0')"));
 assert.ok(code);
 for(const [mode,expected] of [['new',1],['current',0],['restore',1]]){
  const {w}=start(mode);let saves=0;
  vm.runInNewContext(code,{window:w,db:w.db,schoolBaseSaveDb(){saves++;}});
  assert.equal(saves,expected);
 }
});
