'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw'),D=require(path.join(raw,'operation-delta250.js')),M=require(path.join(raw,'sync-merge.js'));
const source=name=>fs.readFileSync(path.join(raw,name),'utf8'),copy=x=>structuredClone(x);
async function harness(options={}){
 const endpoint='https://snapshot.fixture.invalid/api/sync',schoolId=options.schoolId||'SCH-SNAPSHOT489',user={id:'ADMIN489',username:options.username||'manager489',role:'admin',active:true};
 const base={settings:{schoolCode:schoolId,syncUrl:endpoint},users:[copy(user),{id:'USER489',username:'teacher489',role:'teacher',active:true,permissions:{attendance:false},name:'Old teacher'}],students:[],years:[],v12:{tenant:{revision:1,registered:true}}};
 const db=options.database?copy(options.database):copy(base);if(!options.database)db.users[1].permissions.attendance=true;
 const remote=copy(base);remote.users[1].permissions.attendance=true;remote.users[1].name='Latest server teacher';remote.students.push({id:'ST-SERVER489',name:'Approved student'});
 const storage=new Map(),snapshots=[],requests=[],backups=[],timers=new Map(),events=new Map(),appliedEvents=[];let sequence=0,calls=0,serial=0;
 const w={db,currentUser:user,crypto:crypto.webcrypto,SchoolDelta250:D,SchoolSyncMerge:M,navigator:{onLine:true},__schoolNativeHost:true,__schoolDesktopHost:true,__schoolNativeApprovedSnapshot489:true,__schoolNativeAuthoritativeRestore512:true,__schoolNativeInstallationId:'INSTALL489',__workspaceEpoch:'EPOCH489',__schoolUiGeneration313:1,__schoolNativeSaveGeneration:0,__schoolNativeSaveSeq:0,__v113SessionPassword:'SyntheticOnly489',
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},addEventListener:(name,f)=>events.set(name,[...(events.get(name)||[]),f]),scheduler:{postTask:async f=>f()},
  SchoolSyncProfileCore:{config:x=>({endpoint:x.settings.syncUrl,schoolId:x.settings.schoolCode,token:''}),schoolValid:()=>true,assertResponse:(out,c)=>{if(out.schoolId&&out.schoolId!==c.schoolId||out.database&&out.database.settings.schoolCode!==c.schoolId)throw Object.assign(Error('Wrong school'),{code:'SCHOOL_ID_MISMATCH'});}},SchoolRolePermissions292Core:{isSystemAdmin:u=>u?.role==='admin'&&u.active!==false}};
 const els=new Map();const doc={readyState:'loading',hidden:false,addEventListener(){},getElementById:id=>els.get(id)||null,querySelector:()=>null,createElement:()=>({style:{},dataset:{},setAttribute(){},querySelector:()=>null}),body:{appendChild:el=>els.set(el.id,el)}};
 if(options.captureEvents){w.CustomEvent=class{constructor(type,input){this.type=type;this.detail=input.detail;}};doc.dispatchEvent=event=>{if(event.type==='school-sync-applied')appliedEvents.push(copy(event.detail));return true;};}
 const ctx=vm.createContext({window:w,document:doc,structuredClone,console,Date,performance,TextEncoder,TextDecoder,Uint8Array,setTimeout:(f,n)=>{const id=++serial;timers.set(id,{f,n});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){}});
 vm.runInContext(source('server-restore512-core.js'),ctx);vm.runInContext(source('sync-ack317.js'),ctx);vm.runInContext(source('admin-auto-sync.js'),ctx);const api=w.SchoolAutoSync;
 if(options.database){assert.ok(api.baseline(),'Reopen must reconstruct committed exact baseline');}
 else if(!options.noBaseline)api.rememberLogin(base,1,{endpoint,schoolId});
 const journal=db._localSyncAck317||await w.SchoolSyncAck317.createJournal(endpoint,{schoolId,deviceId:'INSTALL489'},{database:base,revision:1},db);db._localSyncAck317=journal;
 for(const op of journal.operations)if(!options.database){op.status=options.status||'Rejected';op.lastError={code:'BUSINESS_RULE_REJECTED',message:'Synthetic rejected operation'};}
 const final=op=>({operationId:op.operationId,status:'Applied',phase:'Applied',revision:2,payloadHash:op.payloadHash});
 w.v1392SyncRequest=async(action,body)=>{requests.push({action,body:copy(body)});await options.onRequest?.({action,body,w,db,journal,remote,api});
  if(action==='pull'){const out={ok:true,schoolId,database:copy(remote),user:copy(user),accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,revision:3,serverRevision:3,snapshotUpdatedAt489:'2026-11-04T00:00:00Z'};return options.mutatePull?options.mutatePull(out):out;}
  if(action==='sync_status')return {ok:true,schoolId,serverRevision:3,operations:body.operationIds.map(id=>{const op=journal.operations.find(o=>o.operationId===id);return options.receipt?options.receipt(op,final(op)):final(op);})};
  if(action==='ping')return {ok:true,schoolId,revision:options.pingRevision??3,serverRevision:options.pingRevision??3};
  throw Error('Unexpected network action: '+action);
 };
 w.v139NativeSaveJson=json=>{++sequence;w.__schoolNativeSaveGeneration=sequence;w.__schoolNativeSaveSeq=sequence;w.__schoolNativeSaveDispatchedGeneration=sequence;w.__schoolNativeSavePending=true;w.__schoolNativeSaveFailed=false;snapshots.push(JSON.parse(api.prepareLocalJson(json)));return true;};
 w.SchoolOfflineData={committed:async()=>{++calls;await options.onCommit?.({w,db,journal,api,calls,snapshots});w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=false;w.__schoolNativeSaveAck={ok:true,current:true,generation:w.__schoolNativeSaveGeneration,seq:w.__schoolNativeSaveSeq};}};
 w.location={set href(value){const id=new URL(value).searchParams.get('id'),request=api.snapshotNativeRequest489(id);assert.ok(request);backups.push({request:copy(request),database:copy(db)});queueMicrotask(async()=>{try{await options.onBackup?.({w,db,journal,api,request});api.completeSnapshotNative489(id,options.backupFailure?{ok:false,code:'SYNTHETIC_BACKUP_FAILURE',message:'No completed backup'}:request.kind==='restore'?{ok:true,restoring:true,backupId:request.backupId,schoolId}:{ok:true,backupId:'Approved489-20261104-000000-'+crypto.randomBytes(16).toString('hex'),schoolId,userId:user.id,createdAt:'2026-11-04T00:00:00Z',reviewedRevision:3,bytes:4096,sha256:'a'.repeat(64),separateRestore:true,outboxComplete512:!options.incompleteBackup,workspaceSha512:'b'.repeat(64),outboxSha512:'c'.repeat(64),nativeOperations512:journal.operations.length});}catch(error){api.completeSnapshotNative489(id,{ok:false,message:error.message});}});}};
 return {w,db,user,base,remote,journal,api,snapshots,requests,backups,timers,final,endpoint,schoolId,appliedEvents,originals:copy(journal.operations.map(w.SchoolSyncAck317.wireOperation)),preview:()=>api.previewServerRestore512(),apply:review=>api.applyServerRestore512(review.token,{schoolId,phrase:'استعادة نسخة الخادم',quarantineConfirmed:true}),emit:name=>(events.get(name)||[]).forEach(f=>f())};
}

module.exports={harness,D,M,copy};
