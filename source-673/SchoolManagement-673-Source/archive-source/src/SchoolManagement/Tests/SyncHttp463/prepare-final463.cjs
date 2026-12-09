'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const file=path.join(__dirname,'prepare-http463.cjs');let s=fs.readFileSync(file,'utf8');
const anchor="source=source.replaceAll('packaged','source-bound').replaceAll('Packaged','Source-bound')";assert.equal(s.split(anchor).length,2);s=s.replace(anchor,anchor+".replaceAll('source-boundPostgresqlBinaries','sourceBoundPostgresqlBinaries')");
const finalAnchor="const output=path.join(__dirname,'settings-http463.cjs');";assert.equal(s.split(finalAnchor).length,2);
s=s.replace(finalAnchor,`// Seal native rule bytes, test bytes and DLL for the final HTTP run.
const reportAnchor="const resultFile=path.join(area,'results.json');";assert.equal(source.split(reportAnchor).length,2);
source=source.replace(reportAnchor,"function ruleInventory463(){return Object.fromEntries(fs.readdirSync(path.join(backend,'BusinessRules')).filter(n=>n.endsWith('.js')).sort().map(n=>[n,digest(path.join(backend,'BusinessRules',n))]));}report.backendRuleHashes=ruleInventory463();report.testSha256=digest(__filename);const resultFile=path.join(area,'results.json');");
const doneAnchor="assert.equal(digest(dll),report.backendDllSha256,'Candidate binary changed during acceptance');";assert.equal(source.split(doneAnchor).length,2);source=source.replace(doneAnchor,doneAnchor+"assert.deepEqual(ruleInventory463(),report.backendRuleHashes,'Candidate rules changed during acceptance');assert.equal(digest(__filename),report.testSha256,'Test source changed during acceptance');");
const output=path.join(__dirname,'settings-http463.cjs');`);
fs.writeFileSync(file,s);console.log(JSON.stringify({patched:file}));
