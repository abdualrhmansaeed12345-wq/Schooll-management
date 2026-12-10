'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const S=require('./support.cjs');
test('background health allowance accepts only the exact public read-only request',()=>{
 const good={url:S.endpoint,method:'POST',body:JSON.stringify({action:'health'})};assert.equal(S.readOnlyHealthRequest(good),true);
 for(const bad of [
  {...good,url:S.endpoint+'?action=health'},{...good,url:'https://other.invalid/qa-sync'},
  {...good,method:'GET'},{...good,method:'PUT'},{...good,body:null},{...good,body:'not JSON'},
  ...[null,[],['health'],'health',{action:'ping'},{action:'sync'},{action:'health',database:{}},{action:'health',operations:[]},{action:'health',username:'manager'},{action:'health',password:'synthetic'}].map(value=>({...good,body:JSON.stringify(value)}))
 ])assert.equal(S.readOnlyHealthRequest(bad),false,JSON.stringify(bad));
});
test('actual background update check receives an intentional health failure without a save or operation ACK',async()=>{
 const db={settings:{syncUrl:S.endpoint},v12:{notifications:[{id:'ORIGINAL-NOTIFICATION'}]},_localSyncAck317:{operations:[{operationId:'ORIGINAL-PENDING',status:'Pending'}],history:[]}},before=JSON.stringify(db),requests=[];
 let saves=0;
 const w={db,currentUser:{id:'ADMIN'},SchoolConnectionCore:require(path.join(S.raw,'school-connection-core.js')),SchoolSyncEndpoint:require(path.join(S.raw,'sync-endpoint.js')),SchoolHttpsCore:require(path.join(S.raw,'school-https-core.js')),saveDb(){saves++;throw Error('Unexpected health save');},async fetch(url,options){const request={url,method:options.method,body:options.body};requests.push(request);assert.equal(S.readOnlyHealthRequest(request),true);return {ok:false,status:400,text:async()=>JSON.stringify({ok:false,code:'STABILITY730_HEALTH_BOUNDARY_STOP',message:'Intentional read-only health failure; no ACK.'})};}};
 const d={readyState:'loading',hidden:false,addEventListener(){}};
 const c=vm.createContext({window:w,document:d,setTimeout,clearTimeout,AbortController});
 for(const file of ['fast-health.js','update-notice250.js'])vm.runInContext(fs.readFileSync(path.join(S.raw,file),'utf8'),c,{filename:file});
 assert.equal(await w.SchoolUpdateNotice250.check(true),false);assert.equal(requests.length,1);
 assert.equal(saves,0);assert.equal(JSON.stringify(db),before,'The failed public health request must preserve notification and journal originals');
 assert.equal(w.SchoolFastHealth.pendingCount(),0);
});
