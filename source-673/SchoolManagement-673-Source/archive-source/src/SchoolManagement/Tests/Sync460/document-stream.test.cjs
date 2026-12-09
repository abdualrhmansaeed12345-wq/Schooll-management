'use strict';
// Real production coordinator; synthetic transport and durable-save boundaries.
// Save counts measure avoidable whole-school work, not live network throughput.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js'),copy=v=>JSON.parse(JSON.stringify(v));
const baseline=process.env.SCHOOL_SYNC460_BASELINE==='1';
const source=fs.readFileSync(path.join(root,baseline?'artifacts/SyncRepair-20261027/Before/Resources/Raw/sync-ack317.js':'Resources/Raw/sync-ack317.js'),'utf8');
const results=[];
async function fixture({count=25,table='invoices',multipart=false,native=true,worker=true,preSaved=true,loseReply=false,rejectFirst=false,waitFirst=false,dependentSecond=false,disconnectPrepared=false,failCheckpoint=false}={}){
 const endpoint='https://synthetic.invalid/api/sync',schoolId='SCH-QA460',user={id:'QA-ADMIN'};
 const base={settings:{schoolCode:schoolId},[table]:[],v12:{}},target=copy(base),known={database:copy(base),revision:1};
 let server=copy(base),revision=1,effects=0,lost=false,disconnected=false,failSave=false;
 const events=[],disk=[],receipts=new Map(),prepared=new Map(),snapshots=new Map([[1,copy(base)]]);
 const window={db:target,currentUser:user,crypto:webcrypto,navigator:{onLine:true},__schoolNativeHost:native,SchoolSyncProfileCore:{config:()=>({endpoint,schoolId})},SchoolDelta250:D,localStorage:{setItem:(_k,s)=>disk.push(JSON.parse(s))},document:{dispatchEvent:()=>{}},CustomEvent:class{constructor(type,data={}){this.type=type;this.detail=data.detail;}}};
 vm.runInNewContext(source.replace(/return \{(?=[^}\n]*\brequest,rows,createJournal,)/,'return {__probe460:{persist,durableOriginals374,'+(baseline?'':'durableDocumentPacket460,')+'},'),{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout},{filename:'sync-ack317.js'});
 const A=window.SchoolSyncAck317,journal={version:1,endpoint,schoolId,userId:user.id,operations:[],groups:[]};
 if(multipart){target[table]=Array.from({length:count},(_,i)=>({id:'QA-'+i,amount:10,title:'Synthetic document '+i}));Object.assign(journal,await A.createJournal(endpoint,{schoolId},known,target));}
 else for(let i=0;i<count;i++){const one=copy(base);one[table]=[{id:'QA-'+i,amount:10,title:'Synthetic document '+i,...(dependentSecond&&i===1?{invoiceId:'QA-0'}:{})}];const j=await A.createJournal(endpoint,{schoolId},known,one);journal.operations.push(...j.operations);journal.groups.push(...j.groups);target[table].push(...one[table]);}
 target._localSyncAck317=journal;const originals=copy(journal.operations.map(A.wireOperation)),originalById=new Map(originals.map(o=>[o.operationId,o]));
 window.SchoolAutoSync={waitForLocalWrites430:async()=>{},saveLocal370:async()=>{events.push({kind:'save'});if(failSave)throw Error('Synthetic SQLite failure');disk.push(copy(target));},commitLocal327:async action=>action(),checkpoint316:async(_db,at)=>{events.push({kind:'checkpoint',revision:at});if(failCheckpoint)throw Object.assign(Error('Synthetic checkpoint failure'),{localSave327:true});disk.push(copy(target));return{journalCommitted317:true};}};
 if(worker)window.SchoolBackgroundSync349={planningAvailable368:()=>true,diff368:async(a,b)=>D.diff(a,b),apply368:async(a,c)=>D.apply(a,c),journal368:i=>A.createJournal(i.endpoint,i.auth,i.known,i.target),windows368:async j=>A.deliveryWindows(j).map(gs=>gs.map(g=>g.operationIds[0])),predict368:async(a,g,r)=>A.predictAccepted327(a,g,r)};
 const send=async(_endpoint,packet)=>{
  events.push({kind:packet.action,count:packet.operations?.length});
  if(packet.action==='health')return{ok:true,schoolId};
  if(packet.action==='sync_status')return{ok:true,schoolId,operations:packet.operationIds.map(id=>receipts.get(id)||{operationId:id,status:'NotFound'})};
  if(packet.action==='sync_pull')return{ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,changes:D.diff(snapshots.get(packet.after),server),hasMore:false};
  if(packet.action!=='sync_push')throw Error('Unexpected action '+packet.action);
  const accepted=[],states=[],rejected=[];
  for(const op of packet.operations){
   assert.deepEqual(copy(op),originalById.get(op.operationId));
   assert.equal(createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash);
   if((rejectFirst||waitFirst)&&op.operationId===originals[0].operationId){rejected.push({operationId:op.operationId,errorCode:waitFirst?'SYNC_BUSY':'BUSINESS_RULE_REJECTED',message:'Synthetic per-operation response',retryable:waitFirst});continue;}
   let receipt=receipts.get(op.operationId);
   if(!receipt){
    const p=op.payload;
    if(p.transactionId){
     let tx=prepared.get(p.transactionId);if(!tx){tx=new Map();prepared.set(p.transactionId,tx);}tx.set(op.operationId,copy(op));
     if(p.commit){
      const parts=[...tx.values()].sort((a,b)=>a.payload.partIndex-b.payload.partIndex);assert.equal(parts.length,p.partCount);parts.forEach((part,i)=>assert.equal(part.payload.partIndex,i));
      server=D.apply(server,parts.flatMap(part=>part.payload.changes));effects++;revision++;snapshots.set(revision,copy(server));
      for(const part of parts)receipts.set(part.operationId,{operationId:part.operationId,payloadHash:part.payloadHash,status:'Applied',phase:'Applied',revision});
     }else receipts.set(op.operationId,{operationId:op.operationId,payloadHash:op.payloadHash,status:'Applied',phase:'Prepared',revision});
    }else{server=D.apply(server,p.changes);effects++;revision++;snapshots.set(revision,copy(server));receipts.set(op.operationId,{operationId:op.operationId,payloadHash:op.payloadHash,status:'Applied',phase:'Applied',revision});}
    receipt=receipts.get(op.operationId);
   }
   accepted.push(op.operationId);states.push({operationId:op.operationId,status:receipt.phase,serverRevision:receipt.revision});
  }
  if(disconnectPrepared&&!disconnected&&packet.operations.every(o=>o.payload.transactionId&&!o.payload.commit)){disconnected=true;window.navigator.onLine=false;throw Object.assign(Error('Synthetic disconnect'),{code:'NETWORK_TIMEOUT'});}
  if(loseReply&&!lost&&packet.operations.some(o=>!o.payload.transactionId||o.payload.commit)){lost=true;throw Object.assign(Error('Synthetic lost committed reply'),{code:'NETWORK_TIMEOUT'});}
  return{ok:true,schoolId,serverRevision:revision,acknowledgedOperationIds:accepted,operations:states,rejectedOperations:rejected};
 };
 if(preSaved){await A.__probe460.persist(journal);events.length=0;disk.length=0;}
 return{window,A,journal,originals,events,disk,effects:()=>effects,server:()=>server,setFailSave:()=>{failSave=true;},run:()=>A.request(endpoint,{action:'sync',schoolId,database:target},known,send,{wait:async()=>{}})};
}
for(const table of ['invoices','financialVouchers','bookDistributions','transportAssignments'])test('durable '+table+' originals retain final checkpoints without redundant Sending saves',async()=>{
 const h=await fixture({table});const out=await h.run();assert.equal(out.partial,false);assert.equal(h.effects(),25);assert.equal(h.server()[table].length,25);assert(h.journal.groups.every(g=>g.completed));assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);
 const saves=h.events.filter(e=>e.kind==='save').length,checkpoints=h.events.filter(e=>e.kind==='checkpoint').length,pushes=h.events.filter(e=>e.kind==='sync_push').length;
 assert.equal(saves,baseline&&['invoices','financialVouchers'].includes(table)?pushes:0);assert(checkpoints>0);results.push({table,operations:25,packets:pushes,intermediateWholeSchoolSaves:saves,finalCheckpoints:checkpoints});
});
test('a large atomic document group preserves all original parts and one final business commit',async()=>{
 const h=await fixture({count:1050,multipart:true});assert.equal(h.journal.operations.length,21);const out=await h.run();assert.equal(out.partial,false);assert.equal(h.effects(),1);assert.equal(h.server().invoices.length,1050);assert.equal(h.events.filter(e=>e.kind==='checkpoint').length,1);assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);
 const pushes=h.events.filter(e=>e.kind==='sync_push').length,saves=h.events.filter(e=>e.kind==='save').length;assert.equal(pushes,2);assert.equal(saves,baseline?pushes:0);results.push({table:'multipart-invoices',records:1050,packets:pushes,intermediateWholeSchoolSaves:saves,finalCheckpoints:1});
});
for(const option of [{native:false},{worker:false}])test('unsupported host retains the established durable save path '+JSON.stringify(option),async()=>{const h=await fixture({count:3,...option});await h.run();assert.equal(h.events.filter(e=>e.kind==='save').length,h.events.filter(e=>e.kind==='sync_push').length);});
test('cold multipart originals are committed before the first POST',async()=>{const h=await fixture({count:1050,multipart:true,preSaved:false});await h.run();assert(h.events.findIndex(e=>e.kind==='save')<h.events.findIndex(e=>e.kind==='sync_push'));assert.equal(h.events.filter(e=>e.kind==='save').length,baseline?2:1);});
for(const multipart of [false,true])test('lost applied response resumes the same original without duplicate effect multipart='+multipart,async()=>{const h=await fixture({count:multipart?1050:3,multipart,loseReply:true});const out=await h.run();assert.equal(out.partial,false);assert.equal(h.effects(),multipart?1:3);assert(h.events.some(e=>e.kind==='sync_status'));assert(h.disk.some(d=>d._localSyncAck317.operations.some(o=>o.status==='AppliedButAckLost')));assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);});
for(const waitFirst of [false,true])test('a '+(waitFirst?'waiting':'rejected')+' operation holds its dependants while independent invoices continue',async()=>{const h=await fixture({count:3,rejectFirst:!waitFirst,waitFirst,dependentSecond:true});const out=await h.run();assert.equal(out.partial,true);assert.equal(h.journal.operations[0].status,waitFirst?'RetryWaiting':'Rejected');assert.equal(h.journal.operations[1].status,'Pending');assert.equal(h.journal.operations[2].status,'Acknowledged');assert.equal(h.server().invoices.length,1);assert.equal(h.effects(),1);assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);});
test('disconnect after Prepared does not complete or apply the financial group',async()=>{const h=await fixture({count:1050,multipart:true,disconnectPrepared:true});await assert.rejects(h.run(),e=>e.code==='SYNC_PENDING_RETRY');assert.equal(h.effects(),0);assert.equal(h.journal.groups[0].completed,false);assert.equal(h.events.filter(e=>e.kind==='checkpoint').length,0);assert(h.events.some(e=>e.kind==='save'));});
test('failed final SQLite checkpoint rolls group completion back',async()=>{const h=await fixture({count:1050,multipart:true,failCheckpoint:true});await assert.rejects(h.run(),e=>e.localSave327===true);assert.equal(h.effects(),1);assert.equal(h.journal.groups[0].completed,false);assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);});
test('failed cold local save never sends a financial operation',async()=>{const h=await fixture({preSaved:false,count:3});h.setFailSave();await assert.rejects(h.run(),e=>e.localSave327===true);assert.equal(h.events.filter(e=>e.kind==='sync_push').length,0);});
test('whole-transaction proof rejects missing, changed, malformed or foreign originals',async t=>{
 if(baseline)return t.skip('new proof absent from baseline');
 const h=await fixture({count:1050,multipart:true}),j=h.journal,P=h.A.__probe460,packet=j.operations.slice(0,2),last=j.operations.at(-1);
 assert.equal(P.durableDocumentPacket460(j,packet),true);
 for(const field of ['schoolId','endpoint','userId']){const original=j[field];j[field]='foreign';assert.equal(P.durableDocumentPacket460(j,packet),false);j[field]=original;}
 const saved=P.durableOriginals374.get(j),wire=saved.get(last.operationId);saved.delete(last.operationId);assert.equal(P.durableDocumentPacket460(j,packet),false);saved.set(last.operationId,wire);
 const original=last.createdAt;last.createdAt='changed-after-commit';assert.equal(P.durableDocumentPacket460(j,packet),false);last.createdAt=original;
 for(const [field,value]of [['partCount',999],['partIndex',999],['commit',false],['fragment',{}],['step','ReopenYear']]){const had=Object.hasOwn(last.payload,field),before=last.payload[field];last.payload[field]=value;await P.persist(j);assert.equal(P.durableDocumentPacket460(j,packet),false);if(had)last.payload[field]=before;else delete last.payload[field];await P.persist(j);}
 const ids=j.groups[0].operationIds;j.groups[0].operationIds=ids.slice(0,-1);assert.equal(P.durableDocumentPacket460(j,packet),false);j.groups[0].operationIds=ids;
 assert.equal(P.durableDocumentPacket460(j,[]),false);j.groups[0].kind='close';assert.equal(P.durableDocumentPacket460(j,packet),false);j.groups[0].kind='data';
 const changes=j.groups[0].changes;j.groups[0].changes=changes.concat({path:['years',{id:'NEW'}],afterExists:true,after:{id:'NEW'}});assert.equal(P.durableDocumentPacket460(j,packet),false);j.groups[0].changes=changes;
 assert.equal(P.durableDocumentPacket460(j,packet),true);
});
test('write structural comparison when requested',()=>{if(process.env.SCHOOL_SYNC460_REPORT)fs.writeFileSync(process.env.SCHOOL_SYNC460_REPORT,JSON.stringify({synthetic:true,liveNetworkBenchmark:false,baseline,results},null,2)+'\n');});

test('standalone optimization rejects unsupported transaction or lifecycle metadata even when locally saved',async t=>{
 if(baseline)return t.skip('new proof absent from baseline');
 const h=await fixture({count:1}),P=h.A.__probe460,j=h.journal,op=j.operations[0],packet=[op];
 assert.equal(P.durableDocumentPacket460(j,packet),true);
 for(const [field,value]of [['step','ReopenYear'],['partIndex',0],['partCount',1],['commit',true],['yearCloseTransactionId','YEAR-TX'],['changes','invalid']]){
  const had=Object.hasOwn(op.payload,field),before=op.payload[field];op.payload[field]=value;await P.persist(j);assert.equal(P.durableDocumentPacket460(j,packet),false);if(had)op.payload[field]=before;else delete op.payload[field];await P.persist(j);
 }
 assert.equal(P.durableDocumentPacket460(j,packet),true);
});
