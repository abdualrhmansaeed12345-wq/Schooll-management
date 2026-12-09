'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const file=path.join(__dirname,'prepare-http463.cjs');let s=fs.readFileSync(file,'utf8');
assert(s.includes("x.code==='DOMAIN_GUARD_NOT_PORTED'"));s=s.replace("x.code==='DOMAIN_GUARD_NOT_PORTED'","x.errorCode==='DOMAIN_GUARD_NOT_PORTED'");
s=s.replace("const oldPush=await post({...cc,action:'sync_push',operations:[settings70]},oldApi);","const oldPush=await post({...cc,action:'sync_push',operations:[settings70]},oldApi);report.oldRejectionResponse=copy(oldPush);save();");
s=s.replace("const repaired70=await post({...cc,action:'sync_push',operations:[settings70]});","const repaired70=await post({...cc,action:'sync_push',operations:[settings70]});report.retry70Response=copy(repaired70);save();");
s=s.replace("source=source.replace(\"// Tests the server EXTRACTED FROM A GENERIC SchoolSetup package.\",", "source=source.replaceAll('packaged','source-bound').replaceAll('Packaged','Source-bound').replace(\"format:'generic-schoolsetup-package-http462'\",\"format:'source-bound-settings-http463'\").replace('extractedPackage:extract','candidateBackend:backend');\nsource=source.replace(\"// Tests the server EXTRACTED FROM A GENERIC SchoolSetup package.\",");
fs.writeFileSync(file,s);console.log(JSON.stringify({patched:file}));
