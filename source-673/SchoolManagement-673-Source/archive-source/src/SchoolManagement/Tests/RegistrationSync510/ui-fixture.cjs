'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),A=require('../Sync445/history-actions.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function harness(options={}){
 const base=require('./cases.cjs').electronic({paid:500,autoInstallments:true}),database=copy(base.before),w=A.environment(database),saves=[],notices=[],renders=[];
 w.document.dispatchEvent=()=>true;
 database.settings.syncUrl='https://synthetic.invalid/api/sync';Object.assign(database.v12.tenant,{schoolId:database.settings.schoolCode,endpoint:database.settings.syncUrl,registered:true});
 Object.assign(w,{__workspaceEpoch:'SYNTHETIC-REGISTRATION510',__schoolNativeInstallationId:'SYNTHETIC-REGISTRATION510-DEVICE',__schoolNativeHost:true,CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?.detail;}},crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,confirm:()=>true,prompt:()=> 'Synthetic rejection510',setTimeout,clearTimeout,navigator:{onLine:false},localStorage:{getItem:()=>null,setItem:(_key,text)=>saves.push({internal:true,database:JSON.parse(text)})},SchoolPortal:{notify:text=>notices.push(text)},setContent:(title,html)=>renders.push({title,html})});
 for(const name of ['operation-batch305','local-year-sync316','local-checkpoint403','sync-merge','sync-ack317'])vm.runInContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),w,{filename:name+'.js'});
 vm.runInContext(require('../AcademicSync510/year-ui-extract.cjs').readVerified().sha,w,{filename:'index.html#exact-v11Sha256'});
 let known={database:D.uploadSnapshot346(database),revision:0},commits=0;
 w.SchoolSyncProfileCore={config:d=>({schoolId:d.settings.schoolCode,endpoint:d.settings.syncUrl}),assertResponse:(r,cfg)=>{if(r.database.settings.schoolCode!==cfg.schoolId)throw Error('Different synthetic school');}};
 w.SchoolAutoSync={baseline:()=>known,deviceId326:()=>w.__schoolNativeInstallationId,waitForLocalWrites430:async()=>{},commitLocal327:async save=>save(),saveLocal370:async()=>saves.push({internal:true,database:copy(database)}),saved:()=>{}};
 w.SchoolOfflineData={committed:()=>{commits++;return options.committed?options.committed(w):Promise.resolve(true);}};
 w.saveDb=label=>{saves.push({label,database:copy(database)});return options.save?options.save(label,w):true;};
 const source=fs.readFileSync(path.join(raw,'online-registration-ui275.js'),'utf8').replace('})(window,document);','w.__registration510={decide};\n})(window,document);');vm.runInContext(source,w,{filename:'online-registration-ui275.js'});
 return{w,database,saves,notices,renders,A:w.SchoolSyncAck317,D,known:()=>known,setKnown:value=>known=value,commits:()=>commits,async approve(){return w.__registration510.decide('registration',base.out.request.id,true);},following(options){const request=database.v12.registrationRequests.find(r=>r.id===base.out.request.id),invoice=database.invoices.find(i=>i.id===request.invoiceId);return require('./cases.cjs').postFollowing({c:w,db:database,actor:w.currentUser,out:{request,invoice}},options);}};
}
async function sealedHttpCase(){
 const h=harness();await h.approve();const originals=copy(h.database._localSyncAck317.operations.map(op=>h.A.wireOperation(op)));h.following({delay:3600000});
 const token=h.A.captureLocalBoundary510(h.database);h.A.sealLocalBoundary510(token,h.database);h.w.saveDb('Synthetic following receipt boundary');
 const exactWireAfter=D.apply(h.known().database,h.database._localSyncAck317.groups.flatMap(group=>group.changes));
 // Existing-row updatedAt is intentionally absent from the wire delta. Compare
 // the exact transmitted image, including every balance, origin and receipt.
 return{name:'actual approval UI saves immutable decision before following receipt and uploads ordered originals',accepted:true,input:{before:copy(h.known().database),after:exactWireAfter,changes:D.diff(h.known().database,h.database)},operations:copy(h.database._localSyncAck317.operations.map(op=>h.A.wireOperation(op))),originalApprovalOperations:originals,verifyTables:require('./cases.cjs').verifyTables};
}
async function automaticHttpCase(){
 const h=harness(),before=copy(h.known().database);await h.approve();h.following({delay:7200000});
 const intended=D.uploadSnapshot346(h.database),server=require('../AcademicSync510/harness510.cjs').attachServer(h,{loseCommit:true});
 for(let pass=0;pass<3;pass++){
  await server.run();const invoice=server.server().invoices.find(i=>i.registrationRequestId),paid=server.server().financialVouchers.filter(v=>v.invoiceId===invoice.id).reduce((sum,v)=>sum+v.amount,0);
  if(invoice.paid!==paid)throw Error('An acknowledged intermediate omitted the invoice settlement');
 }
 const operations=copy(server.sent.filter(packet=>packet.action==='sync_push').flatMap(packet=>packet.operations)),checkpoints=[];let expected=copy(before);
 if(operations.length!==2||server.effects.length!==2)throw Error('The actual request must retain exactly two complete business effects');
 for(const op of operations){if(!Array.isArray(op.payload.changes))throw Error('Unexpected synthetic fragmented receipt');expected=D.apply(expected,op.payload.changes);checkpoints.push({operationIds:[op.operationId],expected:copy(expected)});}
 if(D.diff(expected,intended).length)throw Error('Automatic request did not preserve the complete financial result');
 return{name:'actual background request defers complete receipt until approval ACK and recovers a lost ACK',accepted:true,input:{before,after:expected,changes:D.diff(before,intended)},operations,checkpoints,verifyTables:require('./cases.cjs').verifyTables};
}
module.exports={harness,sealedHttpCase,automaticHttpCase,copy};
