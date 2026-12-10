'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),base=path.join(root,'artifacts/Maintenance435/StockWifi4352/Before');
const files=['Resources/Raw/erp-core.js','Resources/Raw/erp.js','Resources/Raw/billing-ui.js','Resources/Raw/student-invoice-total-v43.js','Resources/Raw/hybrid-school435.js','Resources/Raw/hybrid-school435.css','Resources/Raw/ui-density308.css','MainPage.Hybrid435.cs','Platforms/Windows/SchoolLanNetwork435.cs','Tools/SourceDelivery435/Run-Tests435.ps1','CHANGELOG_AI.md','PROJECT_STATE.md','SOURCE_MANIFEST435.json','SHA256SUMS.txt','SOURCE_TREE.txt'];
if(fs.existsSync(base))throw Error('Backup already exists; review before modifying source');
const records=[];for(const name of files){const from=path.join(root,name),to=path.join(base,name);if(!fs.existsSync(from))continue;const b=fs.readFileSync(from);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,b,{flag:'wx'});if(!b.equals(fs.readFileSync(to)))throw Error('Backup mismatch');records.push({path:name,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')});}
fs.writeFileSync(path.join(base,'BACKUP.json'),JSON.stringify({createdUtc:new Date().toISOString(),source:root,files:records,schoolDatabaseIncluded:false},null,2));
fs.mkdirSync(path.join(root,'Tests/StockWifi4352'),{recursive:true});fs.mkdirSync(path.join(root,'artifacts/StockWifi4352'),{recursive:true});
console.log(JSON.stringify({backedUp:records.length,backup:path.relative(root,base),businessDataChanged:false}));
