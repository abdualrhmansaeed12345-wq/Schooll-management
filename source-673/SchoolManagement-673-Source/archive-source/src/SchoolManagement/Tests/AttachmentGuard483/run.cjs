'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..','..');
const source=path.join(root,'ServerV2','SchoolManagement.SyncApi','Infrastructure','StudentAttachmentFileValidation454.cs');
const original=path.join(__dirname,'Baseline454.cs.txt');
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const accepted='95638950575a171522f5bb56a295e52734c72285bfbdc47d5e16125e77443231';
const frozen='a9b13543f4d792560da14b394cc34c619eb994c16676f28187701f1af8b70e0e';
const args=process.argv.slice(2);
if(args.length&&!(args.length===2&&args[0]==='--report'))throw Error('Usage: node Tests/AttachmentGuard483/run.cjs [--report new-report.json]');
const report=args.length?path.resolve(args[1]):path.join(root,'artifacts','Upgrade483','ATTACHMENT483_CURRENT_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
const prefix=report.replace(/\.json$/i,'');
if(fs.existsSync(report)||fs.existsSync(prefix+'.run.json'))throw Error('Evidence already exists; choose a new report path.');
fs.mkdirSync(path.dirname(report),{recursive:true});
const evidence={startedUtc:new Date().toISOString(),currentRuntimeSource:source,syntheticOnly:true,performanceRequested:false,phases:[]};
const save=()=>fs.writeFileSync(prefix+'.run.json',JSON.stringify(evidence,null,2));
const verify=()=>{if(sha(source)!==accepted||sha(original)!==frozen)throw Error('Current runtime or frozen baseline differs from reviewed guard; review source and parity expectations before rerunning.');};
const dotnet=process.env.DOTNET_HOST_PATH||'dotnet';
function run(name,command){
 const started=Date.now();
 const p=spawnSync(dotnet,command,{cwd:root,encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:8*1024*1024,env:{...process.env,DOTNET_CLI_TELEMETRY_OPTOUT:'1',DOTNET_SKIP_FIRST_TIME_EXPERIENCE:'1'}});
 fs.writeFileSync(prefix+'.'+name+'.stdout.log',p.stdout||'');fs.writeFileSync(prefix+'.'+name+'.stderr.log',p.stderr||'');
 evidence.phases.push({name,elapsedMs:Date.now()-started,exit:p.status,error:p.error?.message});save();
 if(p.status!==0||p.error)throw Error(name+' failed; its original logs are retained.');
}
try{
 save();verify();
 run('build',['build',path.join(__dirname,'AttachmentGuard483.csproj'),'-c','Release','--nologo','--disable-build-servers','-p:NuGetAudit=false','-p:RestoreIgnoreFailedSources=true']);
 run('test',[path.join(__dirname,'bin','Release','net10.0','AttachmentGuard483.dll'),'--source-root',root,'--report',report]);
 verify();const result=JSON.parse(fs.readFileSync(report,'utf8'));
 if(!result.ok||result.performance!==null)throw Error('The source-linked parity suite did not complete normally.');
 Object.assign(evidence,{ok:true,caseCount:result.caseCount,checks:result.checks,currentRuntimeHash:sha(source),baselineHash:sha(original),reportSha256:sha(report),sourceHashesUnchanged:true,completedUtc:new Date().toISOString()});save();
 process.stdout.write(JSON.stringify(evidence)+'\n');
}catch(error){Object.assign(evidence,{ok:false,error:error.stack,completedUtc:new Date().toISOString()});save();process.stderr.write(error.stack+'\n');process.exitCode=1;}
