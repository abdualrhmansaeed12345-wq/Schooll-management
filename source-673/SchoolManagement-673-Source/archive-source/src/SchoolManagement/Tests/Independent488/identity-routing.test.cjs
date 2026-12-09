'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),raw=name=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8');
const Provider=require('../../Resources/Raw/sync-provider-core412.js'),Profile=require('../../Resources/Raw/sync-profile-core.js');
function identity(database={},stored={},crypto=webcrypto){
 const map=new Map([['school.v1393.fixed-identity',JSON.stringify(stored)]]),localStorage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 const w={db:database,crypto},d={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(raw('school-identity.js'),{window:w,document:d,localStorage,Uint8Array,Date,Math,Object,JSON,Error});
 return {api:w.SchoolIdentity,db:database,map};
}
test('new identities contain 120 random bits and persist across repeated initialization',()=>{
 const h=identity({settings:{},v12:{tenant:{}}}),one=h.api.ensure(),first=JSON.stringify(h.db);
 assert.match(one.schoolCode,/^SCH-[A-HJ-NP-Z2-9]{24}$/);
 assert.equal(h.api.ensure().schoolCode,one.schoolCode);assert.equal(JSON.stringify(h.db),first);
 assert.equal(h.db.v12.tenant.schoolId,one.schoolCode);assert.equal(h.db.settings.syncUrl,undefined);
});
test('independent schools have separate cryptographic identities',()=>{
 const ids=new Set(Array.from({length:300},()=>identity({settings:{}}).api.ensure().schoolCode));assert.equal(ids.size,300);
});
test('randomness failure cannot silently fall back to Math.random',()=>{
 const h=identity({settings:{}},{},null);assert.throws(()=>h.api.ensure(),/عشوائي|آمن|تشفير/);assert.equal(h.db.settings.schoolCode,undefined);
});
test('restored offline school identity and security beat stale device cache',()=>{
 const h=identity({settings:{schoolCode:'SCH-RESTORED',syncToken:'SK-RESTORED-SECURITY-VALID'},v12:{tenant:{schoolId:'SCH-RESTORED',token:'SK-RESTORED-SECURITY-VALID'}}},{schoolCode:'SCH-OLDCACHE',securityCode:'SK-OLDCACHE-SECURITY-VALID'});
 const value=h.api.ensure();assert.equal(value.schoolCode,'SCH-RESTORED');assert.equal(value.securityCode,'SK-RESTORED-SECURITY-VALID');
 assert.equal(h.db.settings.fixedSchoolCode,'SCH-RESTORED');assert.equal(h.db.settings.fixedSecurityCode,'SK-RESTORED-SECURITY-VALID');
 assert.equal(h.api.ensure().schoolCode,'SCH-RESTORED');
});
test('restore never inherits another school cached security token',()=>{
 const h=identity({settings:{schoolCode:'SCH-RESTORED'}},{schoolCode:'SCH-OLDCACHE',securityCode:'SK-OLDCACHE-SECURITY-VALID'});
 assert.notEqual(h.api.ensure().securityCode,'SK-OLDCACHE-SECURITY-VALID');
});
test('existing short and historical school codes are retained without migration',()=>{
 for(const id of ['SCH-ABC234','SCH-OLD-LEGACY-12345']){
 const h=identity({settings:{schoolCode:id,syncToken:'SK-PRESERVED-SECURITY'},invoices:[{id:'I1',amount:45}],_localSyncAck317:{operations:[{operationId:'OP1',payloadHash:'immutable',status:'Pending'}]}});
 const original=JSON.stringify([h.db.invoices,h.db._localSyncAck317]);assert.equal(h.api.ensure().schoolCode,id);assert.equal(JSON.stringify([h.db.invoices,h.db._localSyncAck317]),original);
 }
});
test('all new provider selections start empty and require a school supplied address',()=>{
 for(const type of ['api','php','supabase']){assert.equal(Provider.draft(type,''),'');assert.throws(()=>Provider.normalize('',type,x=>x),e=>e.code==='SYNC_PROVIDER_URL_REQUIRED');}
});
test('explicit existing addresses survive upgrades and provider draft changes',()=>{
 for(const endpoint of ['https://existing.example/api/sync','https://old.example/school.php']){
 assert.equal(Provider.draft('api',endpoint),endpoint);assert.equal(Profile.config({settings:{syncUrl:endpoint,schoolCode:'SCH-EXISTING'}}).endpoint,endpoint);
 }
});
test('generic routing contains no built in hosting or public directory address',()=>{
 const w={};vm.runInNewContext(raw('account-directory.js'),{window:w,Object});
 assert.equal(w.SchoolAccountDirectory.endpoint,'');assert.equal(w.SchoolAccountDirectory.lookupEndpoint,'');assert.deepEqual(Array.from(w.SchoolAccountDirectory.approvedEndpoints),[]);
 vm.runInNewContext(raw('school-server.js'),{window:w,URL,Object,Error});
 assert.equal(w.SchoolServer.defaultEndpoint,'');assert.equal(w.SchoolServer.config({}).endpoint,undefined);
});
test('school supplied HTTPS provider still normalizes to the compatible API',()=>{
 assert.equal(Provider.normalize('https://myschool.example','api',x=>x),'https://myschool.example/api/sync');
});
test('full card carries all school selected routes without credentials',()=>{
 const c=require('../../Resources/Raw/school-connection-core.js'),p={version:1,schoolId:'SCH-LOCALNEW',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.20.2:7443/api/sync',cloudEndpoint:'https://mine.example/hybrid435/SCH-LOCALNEW/api/sync',privateEndpoint:'https://100.70.20.2:7443/api/sync',certificateSha256:'b'.repeat(64),mode:'local-relay'};
 const card=c.create({endpoint:p.localEndpoint,schoolId:p.schoolId,hybrid:p,schoolName:'Synthetic',username:'teacher',password:'secret',token:'secret-key'});
 const parsed=c.parse(card);assert.equal(parsed.h.cloudEndpoint,p.cloudEndpoint);assert.equal(parsed.h.privateEndpoint,p.privateEndpoint);assert(!JSON.stringify(parsed).includes('secret'));
});
