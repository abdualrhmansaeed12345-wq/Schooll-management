'use strict';
// Compile the unchanged API with a temporary public trust anchor for positive
// signature/SQL tests. The production key and production build are never edited.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const tag=process.argv[2]||'r2';assert(/^[a-z0-9-]{2,16}$/.test(tag));
const root=path.resolve(__dirname,'../..'),area='C:/SchoolManagement_QA492_Problem499/LicenseFixture499-'+tag,production=path.join(root,'SchoolSignedGrant417.cs');
assert(!fs.existsSync(area));fs.mkdirSync(area,{recursive:true});
const original=fs.readFileSync(production,'utf8'),digest=crypto.createHash('sha256').update(original).digest('hex');
const pair=crypto.generateKeyPairSync('rsa',{modulusLength:3072}),pub=pair.publicKey.export({format:'jwk'});
const fixture=original.replace(/private const string Modulus = "[^"]+";/,'private const string Modulus = "'+pub.n+'";');assert.notEqual(fixture,original);
fs.writeFileSync(path.join(area,'SchoolSignedGrant417.cs'),fixture);
const targets=path.join(area,'Fixture.targets'),backend=path.join(area,'Backend');
fs.writeFileSync(targets,'<Project><Target Name="SyntheticLicenseAuthority499" BeforeTargets="CoreCompile"><ItemGroup><Compile Remove="../../SchoolSignedGrant417.cs"/><Compile Include="'+path.join(area,'SchoolSignedGrant417.cs').replaceAll('\\','/')+'"/></ItemGroup></Target></Project>');
const build=cp.spawnSync('dotnet',['publish',path.join(root,'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj'),'-c','Release','-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:OutputPath='+path.join(area,'Bin')+'/', '-p:IntermediateOutputPath='+path.join(area,'Obj')+'/', '-p:CustomBeforeMicrosoftCommonTargets='+targets,'-o',backend],{cwd:root,windowsHide:true,encoding:'utf8',timeout:180000,maxBuffer:2*1024*1024});
fs.writeFileSync(path.join(area,'build.log'),String(build.stdout||'')+String(build.stderr||''));assert.equal(build.status,0,'Synthetic fixture build must succeed; see its build.log');
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(production)).digest('hex'),digest);
const sha=crypto.createHash('sha256').update(fs.readFileSync(path.join(backend,'SchoolManagement.SyncApi.dll'))).digest('hex');
const run=cp.spawnSync(process.execPath,[path.join(__dirname,'http-runner499.cjs'),'--run-id','problem499-license-'+tag,'--backend',backend,'--backend-sha256',sha],{cwd:root,windowsHide:true,encoding:'utf8',timeout:360000,maxBuffer:2*1024*1024,env:{...process.env,SCHOOL_QA499_SIGNER:JSON.stringify(pair.privateKey.export({format:'jwk'}))}});
fs.writeFileSync(path.join(area,'test.log'),String(run.stdout||'')+String(run.stderr||''));console.log(run.stdout);assert.equal(run.status,0,'Synthetic signed activation integration gate failed');
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(production)).digest('hex'),digest);
fs.writeFileSync(path.join(area,'evidence.json'),JSON.stringify({ok:true,productionTrustAnchorUnchanged:true,productionOwnerKeyUsed:false,privateFixtureKeyPersisted:false,backendSha256:sha},null,2));
