'use strict';
// Pure package/source assertions. No PowerShell, installer, runtime helper, CLI,
// network API, service or child process is executed by this file.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../../..'),artifact=path.join(root,'artifacts','Update493','RuntimeHelpers493');
fs.mkdirSync(artifact,{recursive:true});
const area=fs.mkdtempSync(path.join(artifact,'Static-'));
const accepted48='3d64039b73c4bb7f74ceaebf8d60dc5e3f6dafdd924a48cb37a41d9b3307eb5e';
const installer=path.join(root,'artifacts','SchoolSetup','Upgrade492-Release48','Delivery','SchoolSetup.exe');
const prior=path.join(artifact,'Run-KcszrB');
const missing48=['Tools/SchoolSetup/vpn-route450.cjs','Tools/SchoolSetup/public-route469.cjs','Tools/SchoolSetup/public-dns469.cjs','Tools/SchoolSetup/funnel469.cjs','Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1'];
const inputs={},checks=[];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function source(relative){assert(!path.isAbsolute(relative)&&!relative.split('/').includes('..'));const bytes=fs.readFileSync(path.join(root,relative));inputs[relative]=sha(bytes);return bytes.toString('utf8').replace(/^\ufeff/,'');}
const contractSource=source('Tools/SchoolSetup/SetupRuntimeToolRequirements493.cs');
const required=[...contractSource.matchAll(/"((?:Tools|Deployment)\/[^"\r\n]+)"/g)].map(m=>m[1]);
function check(name,body){test(name,()=>{body();checks.push(name);});}
function fileHash(file){const hash=crypto.createHash('sha256'),fd=fs.openSync(file,'r'),buffer=Buffer.alloc(4*1024*1024);try{let count;while((count=fs.readSync(fd,buffer,0,buffer.length,null))!==0)hash.update(buffer.subarray(0,count));}finally{fs.closeSync(fd);}return hash.digest('hex');}
function archiveMetadata(file){
 const fd=fs.openSync(file,'r'),length=fs.fstatSync(fd).size;
 function read(offset,count){assert(Number.isSafeInteger(offset)&&Number.isSafeInteger(count)&&offset>=0&&count>=0&&offset+count<=length);const b=Buffer.alloc(count);assert.equal(fs.readSync(fd,b,0,count,offset),count);return b;}
 try{
  const footer=Buffer.from('SCHOOLSETUP_PAYLOAD_V1','ascii');assert.deepEqual(read(length-footer.length,footer.length),footer);
  const payloadLength=Number(read(length-footer.length-8,8).readBigInt64LE());
  const start=length-footer.length-8-payloadLength;assert(payloadLength>22&&start>0);
  const tailLength=Math.min(payloadLength,65557),tail=read(start+payloadLength-tailLength,tailLength);let end=-1;
  for(let i=tail.length-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){end=i;break;}
  assert(end>=0,'ZIP central directory end missing');assert.equal(tail.readUInt16LE(end+4),0);assert.equal(tail.readUInt16LE(end+6),0);
  const count=tail.readUInt16LE(end+10),centralLength=tail.readUInt32LE(end+12),centralOffset=tail.readUInt32LE(end+16);
  assert(count>100&&count<65535&&centralLength<16*1024*1024&&centralOffset+centralLength<=payloadLength);
  const central=read(start+centralOffset,centralLength),entries=new Map(),folded=new Set();let cursor=0;
  for(let i=0;i<count;i++){
   assert.equal(central.readUInt32LE(cursor),0x02014b50);const flags=central.readUInt16LE(cursor+8),method=central.readUInt16LE(cursor+10),compressed=central.readUInt32LE(cursor+20),size=central.readUInt32LE(cursor+24),nameLength=central.readUInt16LE(cursor+28),extraLength=central.readUInt16LE(cursor+30),commentLength=central.readUInt16LE(cursor+32),offset=central.readUInt32LE(cursor+42);
   const name=central.subarray(cursor+46,cursor+46+nameLength).toString('utf8');assert(name&&!name.includes('\\')&&!folded.has(name.toLowerCase()));assert.equal(flags&1,0);folded.add(name.toLowerCase());entries.set(name,{method,compressed,size,offset});cursor+=46+nameLength+extraLength+commentLength;
  }
  assert.equal(cursor,centralLength);
  function entry(name){
   const item=entries.get(name);assert(item,'Missing archive entry '+name);assert(item.size>0&&item.size<4*1024*1024&&item.compressed<4*1024*1024);
   const h=read(start+item.offset,30);assert.equal(h.readUInt32LE(0),0x04034b50);
   const data=read(start+item.offset+30+h.readUInt16LE(26)+h.readUInt16LE(28),item.compressed);
   const bytes=item.method===0?data:item.method===8?zlib.inflateRawSync(data,{maxOutputLength:4*1024*1024}):null;assert(bytes&&bytes.length===item.size);return bytes;
  }
  const manifest=JSON.parse(entry('payload-manifest.json').toString('utf8').replace(/^\ufeff/,''));assert.equal(Object.keys(manifest).length+1,entries.size);
  const releaseBytes=entry('school-release.json');assert.equal(sha(releaseBytes),manifest['school-release.json']);
  return{entries:[...entries.keys()],manifest,release:JSON.parse(releaseBytes.toString('utf8').replace(/^\ufeff/,'')),payloadLength};
 }finally{fs.closeSync(fd);}
}
let baseline,copied;
check('retained compiled contract evidence covers all15 missing and empty tools',()=>{
 assert.equal(required.length,15);assert.equal(new Set(required).size,15);
 const proof=JSON.parse(fs.readFileSync(path.join(prior,'CONTRACT493.json'),'utf8'));
 const binding=JSON.parse(fs.readFileSync(path.join(prior,'DEPLOYED_HELPERS493.json'),'utf8'));
 assert.equal(proof.ok,true);assert.equal(proof.checks,62);assert.deepEqual(proof.requiredTools,required);
 assert.equal(binding.sourceInputs['Tools/SchoolSetup/SetupRuntimeToolRequirements493.cs'],inputs['Tools/SchoolSetup/SetupRuntimeToolRequirements493.cs']);
});
check('exact accepted48 archive omits all five helper paths from ZIP and manifest',()=>{
 assert.equal(fileHash(installer),accepted48);baseline=archiveMetadata(installer);
 for(const key of ['Client','Sync','Setup'])assert.equal(baseline.release.Components[key].Number,48);
 assert.deepEqual(required.filter(p=>!baseline.entries.includes(p)).sort(),[...missing48].sort());
 for(const p of missing48)assert(!Object.hasOwn(baseline.manifest,p));
});
check('canonical builder explicitly includes the complete required source graph',()=>{
 const text=source('Tools/SchoolSetup/Build-Setup.ps1'),paths=[];
 for(const match of text.matchAll(/foreach\(\$file in @\(([^)]*)\)\)\{CopyFile([^\r\n]*)/g)){
  const prefix=['Deployment\\Hybrid435\\','Tools\\SourceDelivery435\\','Tools\\SchoolSetup\\'].find(p=>match[2].includes("('"+p+"'+$file)"));if(!prefix)continue;
  for(const name of match[1].matchAll(/'([^']+)'/g))paths.push(prefix.replaceAll('\\','/')+name[1]);
 }
 copied=new Set(paths);for(const relative of required){assert(copied.has(relative),'Copy list omits '+relative);assert(fs.statSync(path.join(root,relative)).size>0);source(relative);}
 for(const relative of missing48)assert(copied.has(relative));
});
check('relative CJS require closure is contained in the packaged tool list',()=>{
 assert(copied,'Copy graph was not accepted');let edges=0;
 for(const relative of copied){if(!relative.endsWith('.cjs'))continue;const text=source(relative);
  for(const match of text.matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)){
   const dependency=path.posix.normalize(path.posix.join(path.posix.dirname(relative),match[1]));assert(copied.has(dependency),'Unpackaged dependency '+relative+' -> '+dependency);assert(fs.statSync(path.join(root,dependency)).size>0);edges++;
  }
 }
 assert(edges>=5,'Expected phone/public/Funnel transitive dependencies were not seen');
});
check('Runtime and VPN wrapper preserve installed paths and prepare/commit argv',()=>{
 const runtime=source('Tools/SchoolSetup/Runtime.ps1'),vpn=source('Tools/SourceDelivery435/Configure-SchoolVpn459.ps1');
 assert.match(runtime,/if\(\$Action -eq 'Vpn'\)\s*\{\s*& \(Join-Path \$root 'Tools\\SourceDelivery435\\Configure-SchoolVpn459\.ps1'\) -SchoolId \$SchoolId\s+exit 0\s*\}/);
 assert.match(vpn,/\$helper=Join-Path \$project 'Tools\\SchoolSetup\\vpn-route450\.cjs'/);
 assert.match(vpn,/\$node=Join-Path \$project 'Dependencies\\Node\\node\.exe'/);
 assert.match(vpn,/& \$node \$helper prepare \$project \$SchoolId \$cli/);assert.match(vpn,/& \$node \$helper commit \$project \$SchoolId \$cli/);
});
check('Funnel and public route CLI static argument contracts match installed paths',()=>{
 const wrapper=source('Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1');
 assert.match(wrapper,/& \(Join-Path \$root 'Dependencies\\Node\\node\.exe'\) \(Join-Path \$root 'Tools\\SchoolSetup\\funnel469\.cjs'\) \$root \$SchoolId \$cli/);
 const funnel=source('Tools/SchoolSetup/funnel469.cjs'),publicRoute=source('Tools/SchoolSetup/public-route469.cjs');
 assert.match(funnel,/const\[root,school,cli\]=process\.argv\.slice\(2\)/);
 assert.match(publicRoute,/const\[action,root,school,address,port\]=process\.argv\.slice\(2\)/);
});
check('strict incoming/post-copy gates coexist with repairable old-target validation',()=>{
 const readiness=source('Tools/SchoolSetup/RuntimePackageReadiness464.cs'),program=source('Tools/SchoolSetup/Program.cs'),update=source('Tools/SchoolSetup/ApplicationUpdate.cs');
 assert.match(readiness,/if \(requireSetupTools\) SetupRuntimeToolRequirements493\.ValidateDirectory\(root\);/);
 assert.match(readiness,/SetupRuntimeToolRequirements493\.ValidateArchive\(archive\);/);
 assert.match(readiness,/VerifyRuntimeFiles\(root, requireSetupTools: false\)/);
 assert.match(program,/args\[0\] == "--verify-package"\) \{ Package\.VerifyCompletePackage\(args\[1\]\);/);
 assert.match(update,/Verify\(root\); if \(stopAttempted\) lifecycle\.RestoreAndCheck\(\);/);
});
check('client refresh rejects incomplete Setup and full refresh validates source/output',()=>{
 const client=source('Tools/SchoolSetup/BundleRefresh/Program.cs'),full=source('Tools/SchoolSetup/BundleRefresh/FullPackageBuilder462.cs'),project=source('Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj');
 assert(client.includes('SchoolSetup.SetupRuntimeToolRequirements493.ValidateArchive(archive);'));
 assert(full.includes('SchoolSetup.SetupRuntimeToolRequirements493.ValidateDirectory(root);'));assert(full.includes('SchoolSetup.SetupRuntimeToolRequirements493.ValidateArchive(zip);'));
 assert(project.includes('Include="../SetupRuntimeToolRequirements493.cs"'));
 for(const relative of missing48)assert(full.includes('"'+path.posix.basename(relative)+'"'));
});
test.after(()=>{
 const report={completedUtc:new Date().toISOString(),ok:checks.length===8,checks,sourceInputs:inputs,requiredTools:required,accepted48Sha256:accepted48,missingFrom48:missing48,compiledContractEvidence:{path:path.join(prior,'CONTRACT493.json'),checks:62,reused:true},dynamicRuntimeHelpersAccepted:false,processesOrPowerShellOrNetworkExecuted:false,limits:'Package/source/static argv checks only. Runtime VPN/Funnel/phone execution and live reachability remain unverified; the earlier dynamic gate is disabled after incident493.'};
 const file=path.join(area,'STATIC_PACKAGE_CONTRACT493.json');fs.writeFileSync(file,JSON.stringify(report,null,2));console.log('STATIC_PACKAGE_CONTRACT493_REPORT='+file);
});
