'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');
const original=path.resolve(__dirname,'../Sync445/year-creation-ui-fixture.cjs');
let source=fs.readFileSync(original,'utf8');
function replace(a,b){if(source.split(a).length!==2)throw Error('Fixture instrumentation anchor '+a);source=source.replace(a,b);}
replace("async function create(input,{prepareOnly=false,transitionAction='auto',copyStructure449}={})","async function create(input,{prepareOnly=false,transitionAction='auto',copyStructure449,beforeCommit,allowNoSave=false}={})");
replace(" await context.SchoolV1393Targeted.commitNewYear();"," beforeCommit?.(context,database,messages,saved);\n await context.SchoolV1393Targeted.commitNewYear();");
replace(" if(saved.length!==1)"," if(!allowNoSave&&saved.length!==1)");
replace(" return{after:clone(database),messages,saved,sourceScriptId:"," return{context,database,after:clone(database),messages,saved,sourceScriptId:");
replace("path.join(root,'Resources/Raw/index.html')","process.env.SCHOOL_YEAR477_INDEX_SOURCE||path.join(root,'Resources/Raw/index.html')");
const m=new Module(original,module);m.filename=original;m.paths=Module._nodeModulePaths(path.dirname(original));m._compile(source,original);module.exports=m.exports;
