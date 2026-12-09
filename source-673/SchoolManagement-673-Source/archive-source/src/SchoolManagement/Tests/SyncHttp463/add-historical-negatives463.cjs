'use strict';const fs=require('fs'),path=require('path'),assert=require('assert/strict');const file=path.join(__dirname,'settings-http463.cjs');let s=fs.readFileSync(file,'utf8');const anchor=" // Real UI/core fixtures pass through registration, C# scope, Jint and SQL receipts.";assert.equal(s.split(anchor).length,2);s=s.replace(anchor,`
 report.historicalNegativeChecks=[];
 for(const [name,changes]of [
  ['malformed-historical-array',[{path:['v12','operationLedger'],beforeExists:true,before:[],afterExists:true,after:[{id:'BAD-HISTORICAL463',kind:'historicalResults452'}]}]],
  ['reserved-historical-id',[{path:['v12','operationLedger',{id:'HIST452-INVALID463'}],beforeExists:false,afterExists:true,after:[]}]]
 ]){
  const operation=wire(changes,pull100.revision,'settings',name),response=await post({...cc,action:'sync_push',operations:[operation]});report.historicalNegativeChecks.push({name,response});save();
  check(response.http!==500&&response.rejectedOperations?.some(x=>x.operationId===operation.operationId)&&!response.acknowledgedOperationIds?.includes(operation.operationId),name+' is rejected without an unhandled array-selector500');
  const status=(await post({...cc,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(status.phase==='Failed'&&status.revision===0&&status.payloadHash===operation.payloadHash,name+' retains failed original hash without application');
 }
 const afterHistoricalNegatives=await post({...cc2,action:'sync_pull',after:pull100.revision});check(afterHistoricalNegatives.revision===pull100.revision&&afterHistoricalNegatives.changes.length===0,'malformed and reserved historical inputs leave no persisted business changes');
`+anchor);fs.writeFileSync(file,s);console.log(JSON.stringify({historicalNegativesAdded:true,file}));
