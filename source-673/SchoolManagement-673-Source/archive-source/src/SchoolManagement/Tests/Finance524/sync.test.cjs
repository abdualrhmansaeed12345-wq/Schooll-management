'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../../Resources/Raw/operation-delta250.js'),C=require('./cases.cjs');
const local=require('../../Resources/Raw/local-validation512-core.js').create({delta:D,rules:require('../../Resources/Raw/local-business-rules512.js')});
for(const item of C.cases())test('authoritative local/server contract '+item.name,()=>{
 const {before,after,actor}=item.input,original=JSON.stringify(item.input);
 if(item.accepted)assert.equal(local.assertTransition(before,after,actor).ok,true);else assert.throws(()=>local.assertTransition(before,after,actor),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');
 assert.equal(JSON.stringify(item.input),original);
});
