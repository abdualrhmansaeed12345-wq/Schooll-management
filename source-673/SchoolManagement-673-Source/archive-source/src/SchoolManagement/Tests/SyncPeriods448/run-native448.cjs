'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules');
const label=process.argv[2]||'final',buildDir=path.join(out,'Build-'+label);
if(!/^[a-zA-Z0-9_-]+$/.test(label))throw Error('Invalid run label');
const prefix=path.join(out,'native-'+label),started=new Date().toISOString();
function sourceManifest(){
 const rules='ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs',text=fs.readFileSync(path.join(root,rules),'utf8');
 const group=/private readonly Prepared<Acornima.Ast.Script>\[\] _sources = new\[\] \{([\s\S]*?)\}\.Select/.exec(text);
 const names=[...group[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]);
 const files=names.map(name=>['ServerV2/SchoolManagement.SyncApi/BusinessRules/'+name+'.js','Resources/Raw/'+name+'.js'].find(file=>fs.existsSync(path.join(root,file))));
 files.push(rules,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.AcademicScope401.cs','ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.AdministrativeScope445.cs');
 return Object.fromEntries(files.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
}
const before=sourceManifest();fs.writeFileSync(prefix+'-started.json',JSON.stringify({started,before},null,2),{flag:'wx'});
function run(command,args,log){return new Promise(resolve=>{const fd=fs.openSync(log,'wx'),child=cp.spawn(command,args,{cwd:root,windowsHide:true,stdio:['ignore',fd,fd]});child.on('error',e=>{fs.writeSync(fd,String(e));fs.closeSync(fd);resolve(-1)});child.on('exit',code=>{fs.closeSync(fd);resolve(code)});});}
(async()=>{
 const buildCode=await run('dotnet',['build','Tests/SyncPeriods448/Native/NativePeriods448.csproj','-c','Release','--artifacts-path',buildDir,'--nologo'],prefix+'-build.log');
 const testCode=buildCode===0?await run('dotnet',[path.join(buildDir,'bin/NativePeriods448/release/NativePeriods448.dll'),root,'final'],prefix+'-run.log'):null;
 const after=sourceManifest(),unchanged=JSON.stringify(before)===JSON.stringify(after),success=buildCode===0&&testCode===0&&unchanged;
 const result={started,finished:new Date().toISOString(),buildCode,testCode,sourcesStableDuringRun:unchanged,success,sourceManifest:after};
 fs.writeFileSync(prefix+'-driver.json',JSON.stringify(result,null,2));console.log(JSON.stringify({success,buildCode,testCode,sourcesStableDuringRun:unchanged,result:prefix+'-driver.json'}));process.exitCode=success?0:1;
})().catch(e=>{fs.writeFileSync(prefix+'-error.txt',String(e.stack||e));process.exitCode=1;});
