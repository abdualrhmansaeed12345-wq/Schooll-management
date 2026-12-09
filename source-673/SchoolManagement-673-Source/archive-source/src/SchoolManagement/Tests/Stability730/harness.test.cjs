'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const S=require('./support.cjs');
const fixture=S.school();
function context(){
 const c=vm.createContext({URLSearchParams,URL,TextEncoder,TextDecoder,performance:{now:()=>0},setInterval(){}});
 vm.runInContext(`class Storage { constructor(){this.data=new Map();} get length(){return this.data.size;} getItem(k){return this.data.get(String(k))??null;} setItem(k,v){this.data.set(String(k),String(v));} removeItem(k){this.data.delete(String(k));} key(i){return [...this.data.keys()][i]??null;} clear(){this.data.clear();} }
 globalThis.Storage=Storage;globalThis.localStorage=new Storage();globalThis.sessionStorage=new Storage();globalThis.window=globalThis;
 globalThis.location={search:''};globalThis.document={addEventListener(){},documentElement:{classList:{add(){}}}};
 globalThis.addEventListener=()=>{};globalThis.PerformanceObserver=class {static supportedEntryTypes=[];};`,c);
 return c;
}
test('both fixture seed and serialized browser initializer load through the actual production isolation bootstrap',()=>{
 const source=fs.readFileSync(path.join(__dirname,'full-app.browser.cjs'),'utf8');
 const initialize=source.slice(source.indexOf('function initialize(data){'),source.indexOf('\nasync function settled('));
 assert(initialize.startsWith('function initialize(data){'));
 for(const mode of ['seed','browser']){
  const c=context();c.fixture=fixture;
  if(mode==='seed')S.seedStorage(c.localStorage,fixture);else vm.runInContext(initialize+'\ninitialize(fixture);',c);
  vm.runInContext(fs.readFileSync(path.join(S.raw,'entry-bootstrap.js'),'utf8'),c);
  const loaded=JSON.parse(c.localStorage.getItem(S.DB_KEY));
  assert.equal(loaded.students.length,1200);assert.equal(loaded.v12.operationLedger.filter(x=>x.id.startsWith('HISTORY-QA-')).length,8193);
  assert.equal(loaded.users.find(x=>x.id==='ADM').passwordHash,fixture.db.users[0].passwordHash);
  assert.equal(c.SchoolEntryIsolation.demo,false);assert.equal(c.SchoolEntryIsolation.locked(),true);
  assert.equal(c.localStorage.getItem('school.v1393.installation.id'),fixture.installationId);
  if(mode==='browser'){
   c.localStorage.setItem(S.DB_KEY,'probe-only');
   assert.equal(c.__qa730.writes.at(-1).key,S.PREFIX+S.DB_KEY,'Write observer must see prefixed durable key');
  }
 }
});
test('synthetic existing manager verifies the actual password policy and rejects the wrong password',async()=>{
 const W=require(path.join(S.raw,'workspace-core.js')),C=require(path.join(S.raw,'school-connection-core.js'));
 const user=fixture.db.users.find(x=>x.id==='ADM'),before=JSON.stringify(user);
 assert.equal(await W.verifyPassword(user,fixture.credentials.password,crypto.webcrypto),true);
 assert.equal(await W.verifyPassword(user,fixture.credentials.password+'wrong',crypto.webcrypto),false);
 assert.equal(JSON.stringify(user),before,'Password verification is read-only');
 assert.equal(C.endpoint(S.endpoint),S.endpoint,'Synthetic URL must follow actual endpoint validation');
 const binding=fixture.db.settings.offlineAccount,grant=fixture.db.settings.managerCredential375;
 for(const field of ['username','userId','schoolId','endpoint','installationId'])assert.equal(binding[field],grant[field]);
 assert.match(grant.credential,/^MG375-[a-f0-9]{64}$/);
 assert.equal(user.password,undefined);
});
test('major-section matrix covers the current production navigation groups and real routes',()=>{
 const source=fs.readFileSync(path.join(S.raw,'navigation.js'),'utf8');
 const start=source.indexOf('const groups='),end=source.indexOf('const aliases=',start);
 assert(start>=0&&end>start);
 const groups=vm.runInNewContext(source.slice(start,end)+'\ngroups;');
 assert.equal(S.sections.length,groups.length+1);
 for(const [group,routes] of groups){const planned=S.sections.find(x=>x.group===group);assert(planned,'Uncovered production department '+group);assert(routes.some(([route])=>route===planned.route),'Removed/renamed route '+planned.route);}
 assert.notEqual(S.sectionVisits[0].route,'dashboard','Login already renders dashboard; measured navigation must switch route');
 assert.equal(S.sectionVisits.at(-1).route,'dashboard','Return to the initial dashboard after other routes');
 assert.deepEqual(S.sectionVisits.map(x=>x.route).sort(),S.sections.map(x=>x.route).sort(),'Reordering must preserve complete department coverage');
 assert.equal(new Set(S.sectionVisits.map(x=>x.route)).size,S.sections.length,'Each department is measured exactly once');
});
test('full production document scripts exist; asset serving excludes external URLs and traversal',()=>{
 const manifest=S.sourceManifest();assert(manifest.scripts.length>300);
 assert.deepEqual(manifest.scripts.filter(x=>!x.sha256),[]);
 assert.equal(S.resolveAsset('https://example.invalid/index.html'),null);
 assert.equal(S.resolveAsset(S.origin+'/%2e%2e%2fAGENTS.md'),null);
 assert.equal(S.resolveAsset(S.endpoint),null);
 assert.equal(S.resolveAsset(S.origin+'/'),path.join(S.raw,'index.html'));
 const files=['academic.js','student-management292.js','transport-management292.js','inventory-management292.js','finance-center-v54.js','roles-finance-v30.js'];
 for(const file of files)assert(manifest.scripts.some(x=>x.src.split('?')[0]===file),'Tested tab source missing from production document: '+file);
});
