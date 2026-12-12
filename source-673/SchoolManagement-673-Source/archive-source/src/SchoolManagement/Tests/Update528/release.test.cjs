'use strict';const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('528 and successors keep the original package identity and ships the guarded audit/pricing modules',()=>{const p=fs.readFileSync('SchoolManagement.Mobile.csproj','utf8');
 const build=Number(p.match(/<ApplicationVersion>([0-9]+)</)[1]);
 assert(build===528||build>=764);
 assert(p.includes('<ApplicationDisplayVersion>13.10.'+(build-192)+'</ApplicationDisplayVersion>'));
 assert(p.includes('<ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>'));const s=fs.readFileSync('ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs','utf8');assert(s.includes('"audit-log527-core"'));assert(s.includes('"book-pricing527-core"'));assert(fs.existsSync('Deployment/Hosted528/update-ubuntu.py'));
 const notes=fs.readFileSync(fs.existsSync('UPDATE528_AR.md')?'UPDATE528_AR.md':'Deployment/Hosted528/README_AR.md','utf8');
 assert(notes.includes('528')&&notes.includes('13.10.336'));});
test('every external shared rule is copied to the published native backend',()=>{const p=fs.readFileSync('ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj','utf8'),s=fs.readFileSync('ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs','utf8'),list=s.match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/)[1];for(const [,name]of list.matchAll(/"([^"]+)"/g))if(fs.existsSync('Resources/Raw/'+name+'.js'))assert(p.includes(name+'.js'),'Published shared rule missing: '+name);});

test('legacy migration evidence remains byte-for-byte bound to the pinned original manifest',()=>{const crypto=require('node:crypto'),b=fs.readFileSync('Deployment/Hosted528/legacy492-manifest.json'),sha=crypto.createHash('sha256').update(b).digest('hex'),contract=fs.readFileSync('Deployment/Hosted528/hosted_contract494.py','utf8');assert.equal(sha,'775e6e9524fdb9f47c7d50d09fd08601810cdf85154370184de210c75675f101');assert(contract.includes('LEGACY492_MANIFEST_SHA256 = "'+sha+'"'));});
