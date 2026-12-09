'use strict';
// Static package audit only; no school database, network request, or installed app is opened.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?['bin','obj','.git','.vs','node_modules','artifacts','Dependencies','SchoolData'].includes(e.name)?[]:walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const errors=[],warnings=[],files=walk(root),ui=fs.readFileSync(path.join(raw,'index.html'),'utf8');
let js=0,inline=0,uiRefs=0;
for(const file of files.filter(f=>f.endsWith('.js')||f.endsWith('.cjs'))){
 try{new vm.Script(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''),{filename:path.relative(root,file)});js++;}catch(e){errors.push({file:path.relative(root,file),error:e.message});}
}
for(const match of ui.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
 if(/\bsrc\s*=/.test(match[1])||!match[2].trim()||/type\s*=\s*["']application\//i.test(match[1]))continue;
 try{new vm.Script(match[2],{filename:'index.html:inline-'+(++inline)});}catch(e){errors.push({file:'index.html:inline-'+inline,error:e.message});}
}
for(const match of ui.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)){
 const name=match[1];if(/^(?:https?:|data:|#|javascript:|schoolapp:|mailto:|tel:)/i.test(name)||/[<>'$+{}]/.test(name))continue;
 // Count literal startup resources, not dynamically assembled links inside JS strings.
 if(!/^[a-z0-9_./-]+\.(?:js|css|svg|png|json)$/i.test(name))continue;
 uiRefs++;if(!fs.existsSync(path.join(raw,name)))errors.push({file:'Resources/Raw/index.html',error:'Missing literal UI resource '+name});
}
const project=fs.readFileSync(path.join(root,'SchoolManagement.Mobile.csproj'),'utf8');
for(const file of ['Platforms/Windows/resources.pri','Assets/Start-School.cmd','Assets/Start-School.ps1','Assets/Install-Windows.cmd','Assets/Install-Windows.ps1','Tests/NativeRecovery387/AndroidManifest.qa.xml','SchoolSignedGrant417.cs'])if(!fs.existsSync(path.join(root,file)))errors.push({file,error:'Required build file missing'});
const serverProject=path.join(root,'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj');
let serverRefs=0;
for(const match of fs.readFileSync(serverProject,'utf8').matchAll(/<(?:Content|Compile)\s+Include="([^"]+)"/g))for(const rel of match[1].split(';')){
 if(/[*?$]/.test(rel))continue;serverRefs++;
 if(!fs.existsSync(path.resolve(path.dirname(serverProject),rel.replaceAll('\\','/'))))errors.push({file:rel,error:'Server linked source missing'});
}
const schema=fs.readdirSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Sql')).filter(x=>x.endsWith('.sql'));
if(schema.length!==7)errors.push({file:'Sql',error:'Expected the seven uploaded migrations'});
if(!project.includes('<ApplicationVersion>446</ApplicationVersion>'))errors.push({file:'csproj',error:'Unexpected version'});
warnings.push('Native MAUI/C#/PowerShell compilation is not performed by this static audit.');
warnings.push('Independent VPS replica and full historical financial bootstrap remain unfinished.');
const report={ok:errors.length===0,scriptFilesParsed:js,inlineScriptsParsed:inline,literalUiReferencesChecked:uiRefs,serverLinkedSourcesChecked:serverRefs,sqlMigrations:schema.length,sourceFiles:files.length,errors,warnings};
console.log(JSON.stringify(report,null,2));if(errors.length)process.exitCode=1;
