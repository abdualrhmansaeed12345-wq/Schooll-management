'use strict';
// All keys, school identities and files below are synthetic. The production
// publisher key, installed C: product, services and real school DBs are untouched.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const project=path.resolve(__dirname,'../..');
const fixture=path.join(project,'artifacts','Enrollment449-20261028','SetupTests',crypto.randomUUID());
fs.mkdirSync(fixture,{recursive:true});
const pair=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const spki=pair.publicKey.export({type:'spki',format:'der'}).toString('base64');
fs.writeFileSync(path.join(fixture,'Authority.g.cs'),'namespace SchoolManagement.Mobile; internal static class SchoolDirectoryAuthority449 { internal const string PublicKeySpkiBase64 = '+JSON.stringify(spki)+'; }\n');
fs.writeFileSync(path.join(fixture,'publisher-test.pk8'),pair.privateKey.export({type:'pkcs8',format:'der'}));
const dotnet=path.join(process.env.ProgramFiles,'dotnet','dotnet.exe');
const build=cp.spawnSync(dotnet,['build',path.join(__dirname,'Enrollment449.SetupTests.csproj'),'-p:FixtureRoot='+fixture,'-p:UseSharedCompilation=false','-o',path.join(fixture,'bin')],{cwd:project,encoding:'utf8',windowsHide:true,timeout:120000});
fs.writeFileSync(path.join(fixture,'build.log'),(build.stdout||'')+(build.stderr||''));
if(build.status!==0){process.stderr.write((build.stdout||'')+(build.stderr||''));process.exit(build.status||1);}
const run=cp.spawnSync(dotnet,[path.join(fixture,'bin','Enrollment449.SetupTests.dll'),fixture],{cwd:project,encoding:'utf8',windowsHide:true,timeout:120000});
fs.writeFileSync(path.join(fixture,'run.log'),(run.stdout||'')+(run.stderr||''));
process.stdout.write((run.stdout||'')+(run.stderr||''));console.log('Setup fixture: '+fixture);
process.exit(run.status||0);
