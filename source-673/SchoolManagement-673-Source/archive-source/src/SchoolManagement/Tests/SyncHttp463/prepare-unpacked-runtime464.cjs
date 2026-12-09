'use strict';
// Reuse the accepted isolated SC bootstrap/cleanup; inspect the extracted apphost.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const input=path.join(__dirname,'settings-http464-sc.cjs'),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');assert.equal(hash(input),'e5ff585c5e050eb11a7f3e0d20bd7d4c5ee59ec9edfd1f22c96688222ad122c1');let source=fs.readFileSync(input,'utf8');
const begin=source.indexOf(" check((await post({...exportA,password:'Incorrect-Synthetic-Owner462'}))");assert(begin>0);
const inspect=source.indexOf(' const inspect464=');const inspectEnd=source.indexOf(' const initialA=copy(la.database)',inspect);assert(inspect>begin&&inspectEnd>inspect);
const finallyStart=source.indexOf('\n}catch(e){report.error=e.stack||e.message;console.error(e.stack||e);process.exitCode=1;}finally{',inspectEnd);assert(finallyStart>inspectEnd);
source=source.slice(0,begin)+source.slice(inspect,inspectEnd)+" report.success=true;report.bootOnly=true;check(true,'extracted generic package apphost uses only its own runtime under isolated dotnet environment');\n"+source.slice(finallyStart);
source=source.replace("format:'self-contained-settings-http464'","format:'unpacked-self-contained-runtime464'");
const anchor="report.backendRuleHashes=ruleInventory463();report.testSha256=digest(__filename);";assert.equal(source.split(anchor).length,2);
source=source.replace(anchor,`report.backendRuleHashes=ruleInventory463();report.testSha256=digest(__filename);
const publishedBackend464=path.join(root,'artifacts/RuntimeRepair464/BackendSC');
function fullBackendInventory464(directory){const files={};function walk(parent,rel=''){for(const name of fs.readdirSync(parent).sort()){const file=path.join(parent,name),info=fs.lstatSync(file);assert(!info.isSymbolicLink(),'Backend inventory cannot follow links');const key=rel?rel+'/'+name:name;if(info.isDirectory())walk(file,key);else if(info.isFile())files[key]={bytes:info.size,sha256:digest(file)};else throw Error('Non-file in backend payload');}}walk(directory);return files;}
report.fullBackendFiles=fullBackendInventory464(publishedBackend464);assert.deepEqual(fullBackendInventory464(backend),report.fullBackendFiles,'Extracted backend must exactly equal the accepted SC publish tree');report.fullBackendFileCount=Object.keys(report.fullBackendFiles).length;report.fullBackendInventorySha256=sha(JSON.stringify(report.fullBackendFiles));report.extractedBackendEqualsPublishedSC=true;report.publishedBackend=publishedBackend464;
`);
const endAnchor="report.cleanup.dataPreserved=true;";assert.equal(source.split(endAnchor).length,2);source=source.replace(endAnchor,"report.cleanup.dataPreserved=true;assert.deepEqual(fullBackendInventory464(backend),report.fullBackendFiles,'Extracted backend changed during boot acceptance');assert.deepEqual(fullBackendInventory464(publishedBackend464),report.fullBackendFiles,'SC published backend changed during boot acceptance');");
const output=path.join(__dirname,'unpacked-runtime464.cjs');fs.writeFileSync(output,source);console.log(JSON.stringify({prepared:true,output,sha256:hash(output)}));
