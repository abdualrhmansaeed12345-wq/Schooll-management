'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto'),Q=require('../Sync445/year-fixture.cjs'),F=require('../StaffSync509/fixture.cjs'),extract=require('./year-ui-extract.cjs');
const root=path.resolve(__dirname,'../..'),copy=value=>JSON.parse(JSON.stringify(value)),D=require('../../Resources/Raw/operation-delta250.js');
const names=['release257-gender','academic-year-scope326','academic-structure292-core','academic-core','erp-core','financial-year326-core','finance-core','accounting-v56-core','ledger250-core','fee-settings292-core','fee-policy250-core','installments250-core','payroll-v57-core','role-permissions292-core','grade-policy-core','portal-core','grade-workflow-core','v60-core','year-closing292-core','inventory-management292-core','close-readiness268','certificate-core','notification-year312-core','operations-safety-core','operation-delta250','geography-catalog534','operation-batch305','local-year-sync316','local-checkpoint403','sync-merge','sync-ack317'];
function harness(options={}){
 const database=copy(options.database||Q.fixture({withTarget:false})),messages=[],saves=[],renders=[];
 database.settings.syncUrl='https://synthetic.invalid/api/sync';database.v12.tenant={...(database.v12.tenant||{}),schoolId:database.settings.schoolCode,endpoint:database.settings.syncUrl,registered:true};
 const forms={v1393tNewYearName:'Synthetic next academic year',v1393tNewYearStart:'2027-09-01',v1393tNewYearEnd:'2028-08-31',v1393tTerm1Start:'2027-09-01',v1393tTerm1End:'2027-10-31',v1393tTerm2Start:'2027-11-01',v1393tTerm2End:'2027-12-31'},nodes=Object.fromEntries(Object.entries(forms).map(([id,value])=>[id,{value}]));nodes.v1393tCopyStructure449={checked:options.copyStructure!==false};
 const document={readyState:'loading',getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},dispatchEvent(){},documentElement:{classList:{contains:()=>false}}};
 let known,committedCalls=0;
 const w={db:database,currentUser:database.users.find(user=>user.id==='ADM'),__workspaceEpoch:'SYNTHETIC-510-A',__schoolNativeInstallationId:'SYNTHETIC-DEVICE510',__schoolNativeHost:options.native!==false,document,console,crypto:options.crypto||webcrypto,TextEncoder,TextDecoder,Uint8Array,queueMicrotask,setTimeout,clearTimeout,confirm:()=>true,alert:message=>messages.push(String(message)),toast:message=>messages.push(String(message)),navigator:{onLine:false},localStorage:{getItem:()=>null,setItem:(_key,value)=>saves.push({internal:true,database:JSON.parse(value)})},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?.detail;}},SchoolV1393Revision:{showYearsArchive:()=>renders.push('years')},SchoolOfflineData:{committed:()=>{committedCalls++;return options.committed?options.committed(w):Promise.resolve(true);}}};
 w.window=w;w.globalThis=w;const context=vm.createContext(w);
 for(const name of names)vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw',name+'.js'),'utf8'),context,{filename:name+'.js'});
 const fragments=extract.readVerified();vm.runInContext(fragments.sha+'\n'+fragments.rollback+'\nconst API=window.SchoolV1393Targeted={};function close(){}function unauthorized(){toast("denied");}function showYears(){}\n'+fragments.wizard+'\nAPI.prepare510=()=>withYearAccountRead432(D(),migrate);',context,{filename:'index.html#exact-year-wizard510'});
 w.SchoolV1393Targeted.prepare510();known={database:D.uploadSnapshot346(database),revision:7};
 w.SchoolSyncProfileCore={config:d=>({endpoint:d.settings.syncUrl,schoolId:d.settings.schoolCode}),assertResponse:(out,cfg)=>{if(out.database.settings.schoolCode!==cfg.schoolId)throw Error('Different synthetic school');}};
 w.SchoolAutoSync={baseline:()=>known,deviceId326:()=>w.__schoolNativeInstallationId,waitForLocalWrites430:async()=>{},commitLocal327:async save=>save(),saveLocal370:async()=>{if(options.internalSaveFailure)throw Error('Synthetic native commit failure');saves.push({internal:true,database:copy(database)});},saved(){}};
 w.saveDb=label=>{saves.push({label,database:copy(database)});return options.save?options.save(label,w):true;};
 w.SchoolV1393Targeted.transitionState={sourceYearId:1,students:database.students.map(row=>({studentId:row.id,action:'auto',note:'Synthetic progression review'}))};
 return{w,context,database,nodes,messages,saves,renders,A:w.SchoolSyncAck317,D,C:w.SchoolAcademicCore,known:()=>known,setKnown:value=>known=value,committedCalls:()=>committedCalls,async create(){await w.SchoolV1393Targeted.commitNewYear();await Promise.resolve();return database;},async flush(){for(let n=0;n<8;n++)await Promise.resolve();}};
}
function decode(operations){const changes=[],fragments=[];for(const op of operations){if(!op.payload.fragment){changes.push(...op.payload.changes);continue;}const f=op.payload.fragment;fragments.push(Buffer.from(f.data,'base64'));if(f.index===f.count-1){changes.push(...JSON.parse(Buffer.concat(fragments).toString('utf8')));fragments.length=0;}}if(fragments.length)throw Error('Incomplete synthetic transaction');return changes;}
function attachServer(h,{loseCommit=false}={}){
 const receipts=new Map(),prepared=new Map(),snapshots=new Map([[h.known().revision,copy(h.known().database)]]),effects=[],sent=[],native=F.nativeRules();let server=copy(h.known().database),revision=h.known().revision,lost=false;
 h.w.SchoolAutoSync.checkpoint316=async(remote,next,context)=>{const result=h.w.SchoolSyncMerge.mergeAcknowledged327(context.predicted,h.database,remote);if(!result.ok)throw Error('Synthetic local conflict '+JSON.stringify(result.conflicts));const journal=h.database._localSyncAck317;Object.assign(h.database,result.database);h.database._localSyncAck317=journal;h.setKnown({database:copy(remote),revision:next});h.saves.push({checkpoint:true,database:copy(h.database)});return{journalCommitted317:true};};
 const raw=async(_endpoint,packet)=>{
  sent.push(copy(packet));if(packet.action==='health')return{ok:true,schoolId:h.database.settings.schoolCode,runtime:'ASP.NET Core',syncPayloadFragmentVersion:1,syncUsageMetadataVersion:1};
  if(packet.action==='sync_status')return{ok:true,schoolId:h.database.settings.schoolCode,operations:packet.operationIds.map(id=>receipts.get(id)||{operationId:id,status:'NotFound'})};
  if(packet.action==='sync_pull')return{ok:true,schoolId:h.database.settings.schoolCode,deltaFrom:packet.after,revision,serverRevision:revision,changes:D.diff(snapshots.get(packet.after),server),hasMore:false};
  if(packet.action!=='sync_push')throw Error('Unexpected synthetic request '+packet.action);
  const accepted=[],states=[];
  for(const op of packet.operations){let receipt=receipts.get(op.operationId);if(!receipt){const tx=op.payload.transactionId,parts=tx?(prepared.get(tx)||[]):[op];if(tx){parts.push(copy(op));prepared.set(tx,parts);}if(!tx||op.payload.commit){if(tx&&parts.length!==op.payload.partCount)throw Error('Missing transaction part');const changes=decode(parts),candidate=D.apply(server,changes);const validated=native.validate(server,candidate);server=copy(validated.database||candidate);revision++;snapshots.set(revision,copy(server));effects.push({changes,operationIds:parts.map(row=>row.operationId)});for(const part of parts)receipts.set(part.operationId,{operationId:part.operationId,payloadHash:part.payloadHash,status:'Applied',phase:'Applied',revision});}else receipts.set(op.operationId,{operationId:op.operationId,payloadHash:op.payloadHash,status:'Applied',phase:'Prepared',revision});receipt=receipts.get(op.operationId);}
   accepted.push(op.operationId);states.push({operationId:op.operationId,status:receipt.phase,serverRevision:receipt.revision});}
  if(loseCommit&&!lost&&packet.operations.some(op=>!op.payload.transactionId||op.payload.commit)){lost=true;throw Object.assign(Error('Synthetic lost applied ACK'),{code:'NETWORK_TIMEOUT'});}
  return{ok:true,schoolId:h.database.settings.schoolCode,serverRevision:revision,acknowledgedOperationIds:accepted,operations:states,rejectedOperations:[]};
 };
 return{effects,sent,receipts,server:()=>server,revision:()=>revision,async run(){h.w.navigator.onLine=true;return h.A.request(h.database.settings.syncUrl,{action:'sync',schoolId:h.database.settings.schoolCode,deviceId:h.w.__schoolNativeInstallationId,database:h.database},h.known(),raw);}};
}
function curriculumUi(h){
 const listeners=[],nodes=h.nodes,document=h.w.document;let selected=[];
 for(const id of ['acClass','acAllSubjects','acSubjects'])nodes[id]={value:'',checked:false,innerHTML:''};
 document.createElement=()=>({dataset:{},setAttribute(name,value){this[name]=value;}});
 nodes.acSubjects.appendChild=node=>{if(node.id)nodes[node.id]=node;};
 document.addEventListener=(type,fn)=>{if(type==='click')listeners.push(fn);};
 document.querySelectorAll=selector=>selector==='[data-subject]:checked'?selected.filter(row=>row.checked):selector==='[data-subject]'?selected:[];
 document.querySelector=selector=>{const match=selector.match(/^\[data-periods="(.*)"\]$/);return match?{value:selected.find(row=>row.dataset.subject===match[1])?.periods}:null;};
 h.w.SchoolWorkspaceCore={admin:user=>user?.isFullAdmin===true||user?.role==='admin'};h.w.SchoolPortal={notify:message=>h.messages.push(String(message))};h.w.setContent=()=>{};h.context.CSS={escape:String};
 vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/academic.js'),'utf8'),h.context,{filename:'academic.js#real-curriculum-ui'});
 return{save(classId,entries){selected=entries.map(row=>({dataset:{subject:String(row.subjectId)},periods:String(row.weeklyPeriods),checked:true}));h.w.SchoolAcademic.show('classSubjectsV13107');nodes.acClass.onchange({target:{value:classId}});const button={dataset:{ac:'save-subjects'}};for(const listener of listeners)listener({preventDefault(){},target:{closest:selector=>selector==='[data-ac]'?button:null}});}};
}
module.exports={harness,attachServer,curriculumUi,decode,copy,Q,F};
