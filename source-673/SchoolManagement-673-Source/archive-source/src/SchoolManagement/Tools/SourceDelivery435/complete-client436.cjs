'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..');process.chdir(root);
function backup(name){const b=path.join('artifacts/Maintenance435/TeacherSync4353/Before',name);if(!fs.existsSync(b)){fs.mkdirSync(path.dirname(b),{recursive:true});fs.copyFileSync(name,b);}}
function edit(name,old,next){backup(name);let s=fs.readFileSync(name,'utf8');if(!s.includes(old))throw Error('Expected source missing: '+name);fs.writeFileSync(name,s.replace(old,next));}
edit('Resources/Raw/portal.js',"window.addEventListener('online',wakePortal403);","window.addEventListener('online',wakePortal403);\n document.addEventListener('school-network-changed436',wakePortal403);");
edit('SchoolManagement.Mobile.csproj','<ApplicationVersion>435</ApplicationVersion>','<ApplicationVersion>436</ApplicationVersion>');
edit('SchoolManagement.Mobile.csproj','<ApplicationDisplayVersion>13.10.243</ApplicationDisplayVersion>','<ApplicationDisplayVersion>13.10.244</ApplicationDisplayVersion>');
edit('Tests/LocalLogin435/local-login.test.cjs','const password=','const password=');
const test='Tests/LocalLogin435/local-login.test.cjs';let s=fs.readFileSync(test,'utf8');if(!s.includes('module.exports='))fs.appendFileSync(test,'\nmodule.exports={harness,profile,password,schoolId};\n');
edit('Tools/SourceDelivery435/Run-Tests435.ps1','Tests/StockWifi4352/stock-wifi.test.cjs','Tests/StockWifi4352/stock-wifi.test.cjs Tests/TeacherSync436/teacher-sync.test.cjs');
console.log('Version 436 / 13.10.244; same real application ID, existing transport and outbox.');
