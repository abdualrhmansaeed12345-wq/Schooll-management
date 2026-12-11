'use strict';
// Match the declarations hoisted by the full production coordinator. These
// are exact source slices, including the Worker's legacy baseline verifier.
function signatureDeclarations730(source){
 return ['signatureV249','legacySignature','verifyBaselineWorker730'].map(name=>{
  const start=source.indexOf('function '+name+'(');if(start<0)throw Error('Production signature dependency was not found: '+name);let end=start;
  for(;;){end=source.indexOf('\n',end+1);if(end<0)end=source.length;const exact=source.slice(start,end);
   try{new vm.Script('('+exact+')');return exact;}catch(error){if(end===source.length)throw error;}}
 }).join('\n');
}
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const productionLine=(name,prefix)=>{const matches=fs.readFileSync(path.join(raw,name),'utf8').split(/\r?\n/).filter(line=>line.trimStart().startsWith(prefix));assert.equal(matches.length,1,`${name}: ${prefix}`);return matches[0];};
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
function host(){
 const bodies=new Map(),counts={reads:0,hashes:0};
 const root={document:{},console,setTimeout,clearTimeout,TextEncoder,TextDecoder,crypto:crypto.webcrypto,__schoolLazyBlobs723:true,__schoolUiGeneration313:'GEN723',__schoolLazyBlobUrl723:'https://school.local/__school_blob723'};
 root.window=root;root.globalThis=root;
 function expand(v){if(v&&typeof v==='object'){if(Object.keys(v).length===2&&typeof v.$schoolLazyBlob723==='string'){assert(bodies.has(v.$schoolLazyBlob723));return bodies.get(v.$schoolLazyBlob723);}if(Array.isArray(v))return v.map(expand);return Object.fromEntries(Object.keys(v).map(k=>[k,expand(v[k])]))}return v;}
 root.SchoolAppHost={readBlob723(generation,id){assert.equal(generation,root.__schoolUiGeneration313);counts.reads++;return bodies.get(id);},hashJson723(generation,json){assert.equal(generation,root.__schoolUiGeneration313);counts.hashes++;return sha(JSON.stringify(expand(JSON.parse(json))));}};
 const context=vm.createContext(root),load=name=>vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),context,{filename:name});
 load('lazy-media723.js');
 const ref=text=>{const id=sha(text);bodies.set(id,text);return {$schoolLazyBlob723:id,bytes:Buffer.byteLength(text)};};
 const database=(count=150)=>{const media=ref('data:image/png;base64,'+'A'.repeat(16384));return vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify({settings:{schoolCode:'SCH-ABCDEFGH',demoOffline:false},students:[],studentAttachments292:Array.from({length:count},(_,i)=>({id:String(i),studentId:i,name:'photo '+i,data:media}))}))+')',context);};
 return {root,context,load,ref,database,L:root.SchoolLazyMedia723,counts,expand,bodies};
}
test('native projection, copies and metadata edits retain lazy bodies without hydrating the school',()=>{
 const h=host(),db=h.L.hydrate(h.database(8192));h.load('operation-delta250.js');const copy=h.root.SchoolDelta250.copy(db);
 assert.equal(h.counts.reads,0);assert(h.L.stringify(copy).length<2*1024*1024);assert.equal(h.counts.reads,0);
 assert(h.root.SchoolDelta250.equal(db,copy));copy.studentAttachments292[12].name='Renamed';const changes=h.root.SchoolDelta250.diff(db,copy);
 assert.equal(changes.length,1);assert.equal(changes[0].path.at(-1),'name');assert.equal(h.counts.reads,0);
 const original=copy.studentAttachments292[12].data;assert.match(original,/^data:image\/png;base64,/);assert.equal(h.counts.reads,1);
 copy.studentAttachments292[12].data='data:image/png;base64,Qg==';assert.equal(copy.studentAttachments292[12].data,'data:image/png;base64,Qg==');assert.equal(h.L.reference(copy.studentAttachments292[12],'data'),null);
});
test('the production pupil transaction and year rollback retain all lazy bodies on success and refusal',()=>{
 const h=host(),db=h.L.hydrate(h.database(4096));db.students=[{id:'P1',name:'Original pupil',photo:h.ref('data:image/png;base64,UHVwaWw=')}];db.users=[{id:'U1',name:'Manager'}];db.years=[{id:'Y1',active:true}];db.settings.academicYearId='Y1';h.L.hydrate(db);h.root.db=db;h.root.currentUser=db.users[0];
 for(const name of ['schoolV6StudentTransaction319','yearCreationRollback326'])vm.runInContext(productionLine('index.html','function '+name+'('),h.context);
 const before=h.L.stringify(db);
 assert.throws(()=>h.root.schoolV6StudentTransaction319(()=>{db.students[0].name='Rejected';db.students.push({id:'P2'});return false;}),/لم تُحفظ/);
 assert.strictEqual(h.root.db,db);assert.equal(h.L.stringify(db),before);assert.equal(h.counts.reads,0);
 assert.throws(()=>h.root.schoolV6StudentTransaction319(()=>{db.settings.schoolName='Rejected';throw Error('Save refused');}),/Save refused/);assert.equal(h.L.stringify(db),before);
 assert.equal(h.root.schoolV6StudentTransaction319(()=>{db.students[0].name='Accepted';return true;}),true);assert.equal(db.students[0].name,'Accepted');
 const originalActor=db.users[0],rollback=h.root.yearCreationRollback326(db),yearBefore=h.L.stringify(db);db.settings.academicYearId='Y2';db.years.push({id:'Y2'});db.students[0].name='Year edit';rollback();assert.equal(h.L.stringify(db),yearBefore);assert.notStrictEqual(h.root.currentUser,originalActor);assert.strictEqual(h.root.currentUser,db.users[0]);
 db.years.push({id:'Y3'});rollback();assert.equal(h.L.stringify(db),yearBefore);assert.equal(h.counts.reads,0);assert(h.L.reference(db.students[0],'photo'));assert(h.L.reference(db.studentAttachments292[3000],'data'));
 const plain=host();plain.root.__schoolLazyBlobs723=false;plain.root.db={settings:{academicYearId:1},students:[{id:1,name:'Legacy'}],users:[]};plain.root.currentUser=null;for(const name of ['schoolV6StudentTransaction319','yearCreationRollback326'])vm.runInContext(productionLine('index.html','function '+name+'('),plain.context);const text=JSON.stringify(plain.root.db);assert.throws(()=>plain.root.schoolV6StudentTransaction319(()=>{plain.root.db.students[0].name='Rejected';return false;}));assert.equal(JSON.stringify(plain.root.db),text);const undo=plain.root.yearCreationRollback326(plain.root.db);plain.root.db.settings.academicYearId=2;undo();assert.equal(JSON.stringify(plain.root.db),text);
});
test('production voucher, invoice, purchase and attendance rollback snapshots do not read unrelated attachments',()=>{
 const h=host(),db=h.L.hydrate(h.database(3000));h.root.db=db;h.root.w=h.root;h.root.D=()=>h.root.db;
 vm.runInContext(productionLine('finance-core.js','function snapshot(')+'\nwindow.financeSnapshot723=snapshot;\n'+productionLine('finance-core.js','function restore(')+'\nwindow.financeRestore723=restore;',h.context);
 const saved=h.root.financeSnapshot723(db),original=h.L.stringify(db);db.studentAttachments292[0].name='Mutated';h.root.financeRestore723(db,saved);assert.equal(h.L.stringify(db),original);
 vm.runInContext(productionLine('v60-system.js','function databaseSnapshot('),h.context);assert.equal(h.L.stringify(h.root.databaseSnapshot()),original);
 for(const [file,pattern] of [['erp.js',/const snapshot=([\s\S]*?),linked=/],['purchase-payments-v34.js',/const snapshot=([\s\S]*?);try\{/],['operations-repair-ui.js',/const database=D\(\),before=([\s\S]*?);try\{/]]){const source=fs.readFileSync(path.join(raw,file),'utf8'),match=source.match(pattern);assert(match,file);h.root.database=db;const candidate=vm.runInContext('('+match[1]+')',h.context,{filename:file+'#rollback-snapshot'});assert.equal(h.L.stringify(candidate),original,file);}
 assert.equal(h.counts.reads,0);
});
test('real fee-policy invoice hooks preserve lazy rollback without an outer checkpoint',()=>{
 const h=host(),db=h.L.hydrate(h.database(300));db.invoices=[];h.root.db=db;h.root.document={readyState:'loading',addEventListener(){}};let refuse=false;
 h.root.SchoolErpCore={invoice(database,user,input){const invoice={id:input.id,total:input.total};database.invoices.push(invoice);return invoice;},updateInvoice(database,user,id,input){return Object.assign(database.invoices.find(row=>row.id===id),input);}};
 h.root.SchoolFinanceCore={post(database,user,input){return input;}};h.root.SchoolInstallments250={};
 h.root.SchoolFeePolicy250={pricedInput590:(database,input)=>input,createInvoice465(database,user,input,apply){const invoice=apply(input);if(refuse)throw Error('Policy refused');return{invoice};},prepareInvoice:(database,input)=>input,installmentSpec(){if(refuse)throw Error('Plan refused');return null;}};
 h.load('fee-policy250.js');h.root.SchoolFeePolicy250Integration.install();const E=h.root.SchoolErpCore;assert.equal(E.invoice(db,{}, {id:'I1',total:50}).total,50);const before=h.L.stringify(db);refuse=true;
 assert.throws(()=>E.invoice(db,{}, {id:'I2',total:70}),/Policy refused/);assert.equal(h.L.stringify(db),before);assert.throws(()=>E.updateInvoice(db,{},'I1',{total:90}),/Plan refused/);assert.equal(h.L.stringify(db),before);assert(h.L.reference(db.studentAttachments292[299],'data'));assert.equal(h.counts.reads,0);
 refuse=false;assert.equal(E.updateInvoice(db,{},'I1',{total:60}).total,60);assert.equal(h.counts.reads,0);
 h.root.__schoolLazyBlobs723=false;const legacy={invoices:[{id:'I1',total:5}],settings:{}};refuse=true;assert.throws(()=>E.updateInvoice(legacy,{},'I1',{total:9}),/Plan refused/);assert.equal(legacy.invoices[0].total,5);
});
test('remaining production school rollback and local preview functions retain unrelated lazy bodies',()=>{
 const h=host(),db=h.L.hydrate(h.database(450));db.students=[{id:'P1',name:'Original'}];db.invoices=[{id:'I1',total:20}];db.v12={};h.root.db=db;h.root.w=h.root;h.root.root=h.root;h.root.D=()=>h.root.db;h.root.clone=h.root.copy=()=>{throw Error('The full-school fallback must not run in native mode');};const before=h.L.stringify(db);
 vm.runInContext(productionLine('academic-structure292.js','function snapshot()')+'\n'+productionLine('academic-structure292.js','function restore('),h.context);let saved=h.root.snapshot();db.students[0].name='Changed';h.root.restore(saved);assert.equal(h.L.stringify(db),before);
 vm.runInContext(productionLine('study-types250.js','function snapshot('),h.context);saved=h.root.snapshot(db);db.students[0].name='Changed';h.root.restore(saved,db);assert.equal(h.L.stringify(db),before);
 vm.runInContext(productionLine('teacher-publishing-core.js','function transaction('),h.context);assert.throws(()=>h.root.transaction(db,()=>{db.students[0].name='Changed';return{operations:[]};},()=>false),/تعذر حفظ/);assert.equal(h.L.stringify(db),before);
 h.root.requirePermission=()=>{};h.root.directAssign=(database,user,input)=>{database.students[0].name='Changed';if(input.fail)throw Error('Transport refused');return input;};vm.runInContext(productionLine('transport-management292-core.js','function bulkAssign('),h.context);assert.throws(()=>h.root.bulkAssign(db,{},[{id:'T1'},{fail:true}]),/Transport refused/);assert.equal(h.L.stringify(db),before);
 h.load('operations-safety-core.js');const safety=h.root.SchoolOperationsSafety,user={id:'M1',role:'admin'},plan=safety.plan(db,user,'invoice',['I1']);const preview=safety.simulate(db,user,plan,{finance:{deleteVoucher(){}},erp:{deleteInvoice(database){database.invoices=[];},deletePurchase(){}}});assert.equal(preview.invoices.length,0);assert.equal(db.invoices.length,1);assert(h.L.reference(preview.studentAttachments292[449],'data'));
 const source=fs.readFileSync(path.join(raw,'finance-ui.js'),'utf8');vm.runInContext(source.slice(source.indexOf('function deleteAllFinancial(){'),source.indexOf('function editVoucher(')),h.context);h.root.right=()=>{};h.root.U=()=>user;h.root.confirm=()=>true;h.root.C={deleteAllFinancialOperations(database){database.invoices=[];throw Error('Financial deletion refused');}};assert.throws(()=>h.root.deleteAllFinancial(),/Financial deletion refused/);assert.equal(h.L.stringify(db),before);assert.equal(h.counts.reads,0);
});
test('the actual transport commit rolls back and accepts metadata changes without whole-school materialization',async()=>{
 const h=host(),db=h.L.hydrate(h.database(700));db.students=[{id:'P1',name:'Original'}];db.v12={};h.root.db=db;h.root.w=h.root;h.root.document={querySelector:()=>null};h.root.d=h.root.document;h.root.D=()=>h.root.db;h.root.U=()=>actor;const actor={id:'M1'};h.root.saveDb=()=>false;h.load('operation-delta250.js');
 const source=fs.readFileSync(path.join(raw,'transport-management292.js'),'utf8');vm.runInContext(source.slice(source.indexOf('let transportSaving512=false;'),source.indexOf('function staffSubscriptions509(')),h.context);const before=h.L.stringify(db);
 await assert.rejects(h.root.transportCommit512('Metadata edit',next=>{next.students[0].name='Rejected';}),/لم يثبت حفظ/);assert.equal(h.L.stringify(db),before);assert.equal(h.counts.reads,0);
 h.root.saveDb=()=>true;assert.equal(await h.root.transportCommit512('Metadata edit',next=>{next.students[0].name='Accepted';}),true);assert.equal(db.students[0].name,'Accepted');assert.equal(h.counts.reads,0);assert(h.L.reference(db.studentAttachments292[699],'data'));
});
test('production pupil-management and year-close checkpoints preserve lazy field identity',()=>{
 const h=host(),db=h.L.hydrate(h.database(600));db.students=[{id:'S1',name:'Pupil',photo:h.ref('data:image/png;base64,U3R1ZGVudA==')}];db.v12={operationLedger:[]};db._localSyncAck317={operations:[{operationId:'OP1',payloadJson:h.ref('{"record":"original"}')}],groups:[]};h.L.hydrate(db);h.root.db=db;h.root.w=h.root;h.root.D=()=>h.root.db;h.root.C={clone:value=>JSON.parse(JSON.stringify(value))};
 vm.runInContext(productionLine('student-management292.js','function snapshot(')+'\n'+productionLine('student-management292.js','function restore('),h.context);const pupil=h.root.snapshot();db.students[0].name='Changed';h.root.restore(pupil);assert.equal(db.students[0].name,'Pupil');assert(h.L.reference(db.students[0],'photo'));
 h.load('year-closing292-core.js');h.root.C=()=>h.root.SchoolYearClosing292Core;const yearSource=fs.readFileSync(path.join(raw,'year-closing292.js'),'utf8');
 vm.runInContext(yearSource.slice(yearSource.indexOf('function copySnapshot723('),yearSource.indexOf('function captureYear528(')),h.context);
 const year=h.root.snapshot();db.settings.academicYearId='Wrong';db._localSyncAck317.operations=[];h.root.restore(year,db);assert.equal(db.settings.academicYearId,undefined);assert.equal(db._localSyncAck317.operations[0].operationId,'OP1');assert(h.L.reference(db._localSyncAck317.operations[0],'payloadJson'));assert.equal(h.counts.reads,0);
});
test('production save-wrapper refusal and persistence rollback recreate the school without expanding lazy bodies',()=>{
 const h=host(),db=h.L.hydrate(h.database(1000));db.users=[];h.root.db=db;h.load('local-checkpoint403.js');h.root.schoolV9ScopedDb=()=>h.root.db;h.root.schoolV9ReadLicense=()=>({});h.root.schoolV9OperationInfo=()=>null;h.root.schoolV9BasePersist=()=>{h.root.db.settings.schoolName='Rejected';return false;};
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),restore=index.lastIndexOf('function schoolV9RestoreDb(raw){'),persist=index.lastIndexOf('function schoolV9Persist(reason,options){');vm.runInContext(index.slice(restore,index.indexOf('function schoolV9UsageId327(',restore))+'\n'+index.slice(persist,index.indexOf('function schoolV9ActivationRequestText(',persist)),h.context);
 const before=h.L.stringify(db);assert.equal(h.root.schoolV9Persist('نقل طالب'),false);assert.notStrictEqual(h.root.db,db);assert.equal(h.L.stringify(h.root.db),before);assert.equal(h.counts.reads,0);
 const committed=h.root.db,token=h.root.SchoolLocalCheckpoint403.capturePersistence(committed,()=>{});committed.settings.schoolName='Changed';h.root.schoolV9RestoreDb(token);assert.notStrictEqual(h.root.db,committed);assert.equal(h.L.stringify(h.root.db),before);assert.equal(h.counts.reads,0);assert(h.L.reference(h.root.db.studentAttachments292[999],'data'));
});
test('the real startup, legacy login and activation persisters use guarded native object saves before serialization',()=>{
 const h=host(),db=h.L.hydrate(h.database(2500)),calls=[],writes=[],messages=[];db.users=[{id:'U1',username:'manager'}];h.root.db=db;h.root.root=h.root;h.root.__schoolNativeHost=true;h.root.D=()=>h.root.db;h.root.d=h.root.D;h.root.database=h.root.D;h.root.current=()=>h.root.db.users[0];h.root.now=()=>new Date().toISOString();h.root.VERSION='723';h.root.DB='school.management.full.v1';h.root.DB_KEY=h.root.DB;h.root.refreshHeader=()=>{};h.root.toast1361=message=>messages.push(message);h.root.localStorage={setItem(key,value){writes.push({key,value});}};h.root.SchoolSaveFeedback={failed:message=>messages.push(message)};
 let allow=true;h.root.v139NativeSaveDatabase403=value=>{assert.strictEqual(value,h.root.db);calls.push(value);return allow;};
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),bootstrap=index.match(/<script id="school-v13-bootstrap">([\s\S]*?)<\/script>/)[1],start=bootstrap.indexOf('function persist(){');vm.runInContext(bootstrap.slice(start,bootstrap.indexOf('function ensureDefaultAdmin()',start)).replace('function persist(){','function bootstrapPersist723(){'),h.context);
 vm.runInContext(productionLine('index.html','function persist(){const x=d();').replace('function persist(){','function legacyPersist723(){')+'\n'+productionLine('index.html','function directPersist(reason)'),h.context);
 const activation=fs.readFileSync(path.join(raw,'online-activation299.js'),'utf8'),a=activation.indexOf('function persistRequestCode(row){');vm.runInContext(activation.slice(a,activation.indexOf('function ensureRequestCode()',a)),h.context);
 assert.equal(h.root.bootstrapPersist723(),true);assert.equal(h.root.legacyPersist723(),true);assert.equal(h.root.directPersist('تسجيل دخول'),true);assert.equal(db.audit.at(-1).action,'تسجيل دخول');assert.equal(h.root.persistRequestCode({}),true);assert.equal(calls.length,4);assert.equal(writes.length,0);assert.equal(h.counts.reads,0);
 h.root.schoolV9SaveSharedState=()=>true;assert.equal(h.root.persistRequestCode({}),true);assert.equal(calls.length,4);assert.equal(h.counts.reads,0);delete h.root.schoolV9SaveSharedState;
 allow=false;assert.equal(h.root.bootstrapPersist723(),false);assert.notEqual(h.root.legacyPersist723(),true);assert.equal(h.root.directPersist('تسجيل دخول'),false);assert.equal(h.root.persistRequestCode({}),false);assert.equal(writes.length,0);assert.equal(h.counts.reads,0);
 delete h.root.v139NativeSaveDatabase403;h.root.bootstrapPersist723();h.root.legacyPersist723();h.root.directPersist('تسجيل دخول');assert.equal(writes.length,0);assert.equal(h.counts.reads,0);assert(messages.length>=4);
 h.root.__schoolNativeHost=false;h.root.__schoolLazyBlobs723=false;h.root.db={settings:{},users:[{id:'U1',username:'manager'}]};h.root.bootstrapPersist723();h.root.legacyPersist723();h.root.directPersist('Browser login');h.root.persistRequestCode({});assert(writes.length>=5);for(const {value} of writes){assert.equal(typeof value,'string');assert(!value.includes('$schoolLazyBlob723'));assert.doesNotThrow(()=>JSON.parse(value));}
});
test('the packaged application worker includes lazy media before the operation planner',()=>{
 const source=fs.readFileSync(path.join(raw,'../../MainPage.cs'),'utf8'),match=source.match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/);assert(match,'Production native worker asset list');const assets=[...match[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]);assert.equal(assets[0],'lazy-records725.js');assert.equal(assets[1],'lazy-media723.js');assert(assets.indexOf('local-save-parts403.js')>assets.indexOf('lazy-media723.js'));for(const asset of assets)assert(fs.existsSync(path.join(raw,asset)),asset);
});
function cachedSelectionHost723(options={}){
 const school='SCH-ABCDEFGH',installation='DEVICE723',endpoint='https://synthetic.invalid/api/sync',token='c'.repeat(64),workspaceFile='school-manager723.json';
 const metadata=options.metadata||{settings:{schoolCode:school,workspaceOfficialAuthenticated:true,syncUrl:endpoint,offlineAccount:{schoolId:school,username:'manager',userId:'M1',installationId:installation,endpoint}},users:[{id:'M1',username:'manager',role:'admin',active:true,passwordHash:'synthetic-proof'}],v12:{tenant:{schoolId:school,registered:true,endpoint,revision:3}}};
 const response=options.response||{ok:true,workspaceFile,selectionMetadata723:metadata,cacheToken723:token};
 const source={settings:{schoolCode:'SCH-ZZZZZZZZ'},users:[],untouched:'original source'},calls={reads:0,mounts:[],remote:0},document={readyState:'loading',addEventListener(){},getElementById(){return null;}},w={db:source,currentUser:null,__schoolNativeHost:true,__schoolNativeMultiSchool489:true,__schoolNativeCachedMount714:options.capability!==false,__schoolNativeBaseline428:true,__workspaceEpoch:'E723',SchoolEntryIsolation:{native:true,demo:false,locked:()=>true},SchoolOfflineData:{installationId:()=>installation},SchoolSyncProfileCore:{schoolValid:value=>/^SCH-[A-Z2-9]{6,24}$/.test(value)},SchoolAdminSchoolLink:{manager:account=>['admin','manager'].includes(account?.role)},SchoolPassword:{matches:async()=>{options.afterPassword?.(w);return options.local!==false;}},SchoolLocalBaseline428:{pack(){throw Error('Selection metadata must never become a database');}},SchoolAutoSync:{prepareIsolatedLogin494(){throw Error('Selection metadata must never seed a baseline');}},SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint}),canUseLocal:()=>true},SchoolServer:{defaultEndpoint:endpoint,login:async()=>{calls.remote++;options.afterRemote?.(w);return options.remote||{ok:true,schoolId:school,endpoint,revision:3,database:{settings:{schoolCode:school},users:[{id:'M1',username:'manager',role:'admin',active:true}],v12:{tenant:{schoolId:school}}},user:{id:'M1',username:'manager',role:'admin'}};}}};
 w.schoolAppNavigate=url=>{const u=new URL(url),id=u.searchParams.get('id');queueMicrotask(()=>{if(u.hostname==='workspace-school-read489'){calls.reads++;w.SchoolWorkspaceEntry.receive(id,options.firstEmpty&&calls.reads===1?{ok:true,workspaceFile}:response);}else if(u.hostname==='workspace-school-login489'){calls.mounts.push(JSON.parse(JSON.stringify(w.__workspaceSchoolLogin489)));w.SchoolWorkspaceEntry.receive(id,{ok:true});}else throw Error(u.hostname);});return true;};
 vm.runInNewContext(fs.readFileSync(path.join(raw,'entry-workspace.js'),'utf8'),{window:w,document,navigator:{onLine:options.online!==false},URL,URLSearchParams,setTimeout,clearTimeout,console,MutationObserver:class{observe(){}disconnect(){}}});return{w,source,metadata,response,calls,token,workspaceFile,login:()=>w.SchoolWorkspaceEntry.loginSchool489('manager','synthetic-password',school)};
}
test('actual cached-manager selection mounts only the exact native token and never serializes metadata as a school',async()=>{
 const h=cachedSelectionHost723({online:false}),source=JSON.stringify(h.source);Object.defineProperty(h.metadata,'students',{enumerable:true,get(){throw Error('Selection metadata must not be cloned');}});Object.freeze(h.metadata.settings);Object.freeze(h.metadata.users[0]);Object.freeze(h.metadata.users);Object.freeze(h.metadata);
 assert.equal(await h.login(),true);assert.equal(h.calls.remote,0);assert.equal(h.calls.reads,1);assert.equal(h.calls.mounts.length,1);const request=h.calls.mounts[0];assert.equal(request.cacheToken723,h.token);assert.equal(request.workspaceFile,h.workspaceFile);assert.equal(request.cachedManager,true);assert.equal(request.cacheHash,'');assert.equal(request.expectedCacheHash,'');for(const key of ['database','selectionMetadata723','streamDatabase721'])assert.equal(Object.hasOwn(request,key),false,key);assert.equal(JSON.stringify(h.source),source);assert.equal(h.w.__workspaceSchoolLogin489,null);
});
test('a fresh password proof retains the exact selected school, including the second administrative read',async()=>{
 for(const firstEmpty of [false,true]){const h=cachedSelectionHost723({local:false,firstEmpty});assert.equal(await h.login(),true);assert.equal(h.calls.remote,1);assert.equal(h.calls.reads,firstEmpty?2:1);assert.equal(h.calls.mounts[0].cacheToken723,h.token);assert.equal(h.calls.mounts[0].cachedManager,true);assert.equal(Object.hasOwn(h.calls.mounts[0],'database'),false);}
});
test('partial, ambiguous and mismatched cached-selection descriptions fail before a mount',async()=>{
 const seed=cachedSelectionHost723(),copy=value=>JSON.parse(JSON.stringify(value)),cases=[{cacheToken723:''},{cacheToken723:'C'.repeat(64)},{cacheToken723:'c'.repeat(63)},{selectionMetadata723:null},{database:{settings:{}}},{cacheHash:'legacy-hash'},{workspaceFile:''}];
 for(const patch of cases){const h=cachedSelectionHost723({response:{...copy(seed.response),...patch}});await assert.rejects(h.login());assert.equal(h.calls.mounts.length,0);assert.equal(h.calls.remote,0);}
 for(const patch of [{role:'teacher'},{active:false},{deletedAt:'2026-01-01'},{accountStatus:'disabled'}]){const metadata=copy(seed.metadata);Object.assign(metadata.users[0],patch);const h=cachedSelectionHost723({metadata});await assert.rejects(h.login());assert.equal(h.calls.mounts.length,0);}
 for(const patch of [{schoolCode:'SCH-ZZZZZZZZ'},{demoOffline:true}]){const metadata=copy(seed.metadata);Object.assign(metadata.settings,patch);const h=cachedSelectionHost723({metadata});await assert.rejects(h.login());assert.equal(h.calls.mounts.length,0);}
 const oldHost=cachedSelectionHost723({capability:false});await assert.rejects(oldHost.login());assert.equal(oldHost.calls.mounts.length,0);
});
test('cached-selection authentication cannot mount a changed account or a stale UI session',async()=>{
 for(const patch of [{id:'OTHER'},{role:'teacher'}]){const remote={ok:true,schoolId:'SCH-ABCDEFGH',endpoint:'https://synthetic.invalid/api/sync',revision:3,database:{settings:{schoolCode:'SCH-ABCDEFGH'},users:[{id:'M1',username:'manager',role:'admin',...patch}]}};const h=cachedSelectionHost723({local:false,remote});await assert.rejects(h.login());assert.equal(h.calls.mounts.length,0);}
 for(const hook of ['afterPassword','afterRemote']){const h=cachedSelectionHost723({local:hook==='afterPassword',[hook]:w=>{w.__workspaceEpoch='OTHER';}});await assert.rejects(h.login());assert.equal(h.calls.mounts.length,0);assert.equal(h.w.__workspaceSchoolLogin489,undefined);}
});
test('old document references fail closed and forged lengths never become an empty file',()=>{
 const h=host(),db=h.L.hydrate(h.database(1));h.root.__schoolUiGeneration313='GEN724';assert.throws(()=>db.studentAttachments292[0].data,/تغيرت/);assert.throws(()=>h.L.stringify(db),/تغيرت/);
 const p=host(),r=p.ref('data:text/plain;base64,QQ==');r.bytes++;const value=p.L.hydrate({data:r});assert.throws(()=>value.data,/تعذرت/);
 const missing=host();missing.root.__schoolLazyBlobs723=false;assert.throws(()=>missing.L.hydrate({data:missing.ref('hello')}),/تغيرت/);
});
test('checkpoint rollback preserves lazy original while reverting metadata',()=>{
 const h=host();h.load('operation-delta250.js');h.load('local-checkpoint403.js');const db=h.L.hydrate(h.database());
 const token=h.root.SchoolLocalCheckpoint403.capture(db);db.studentAttachments292[0].name='bad';h.root.SchoolLocalCheckpoint403.restore(db,token);
 assert.equal(db.studentAttachments292[0].name,'photo 0');assert.equal(h.counts.reads,0);assert(h.L.reference(db.studentAttachments292[0],'data'));
 const lease=h.root.SchoolLocalCheckpoint403.beginShared432(db),shared=h.root.SchoolLocalCheckpoint403.captureShared432(db,lease);db.students.push({id:1});h.root.SchoolLocalCheckpoint403.restore(db,shared);assert.equal(db.students.length,0);assert.equal(h.counts.reads,0);
});
test('local planner uses original expanded hashes and sends only changed metadata with owned lazy refs',async()=>{
 const h=host();h.load('local-save-parts403.js');const db=h.L.hydrate(h.database());const planner=h.root.SchoolLocalSaveParts403.create({streamJournal408:true,journalMedia648:true,journalPayload650:true,hash:async text=>await (h.L.hashJson(text)||Promise.resolve(sha(text)))});
 const initial=await planner.prepare(db),attachments=initial.manifest.entries.find(e=>e.path[0]==='studentAttachments292');
 const exact=h.expand(JSON.parse(h.L.stringify(db)));assert.equal(attachments.parts[0],sha(JSON.stringify(exact.studentAttachments292.slice(0,128))));assert.equal(h.counts.reads,0);
 db.studentAttachments292[0].name='new name';const changed=await planner.prepare(db,initial.manifest);const pages=changed.changes.find(c=>c.path[0]==='studentAttachments292').pages;
 assert.equal(pages.length,1);assert.equal(pages[0].reuseLazy723,true);assert(pages[0].json.includes('$schoolLazyBlob723'));assert(pages[0].json.length<40000);assert.equal(h.counts.reads,0);
});
test('stored baseline clones and seals keep lazy fields and exact business values',()=>{
 const h=host();h.load('local-baseline428.js');const db=h.L.hydrate(h.database(1));const base=h.L.clone(db);h.root.SchoolLocalBaseline428.sealBase431(base);
 assert(h.L.reference(base.studentAttachments292[0],'data'));assert.equal(h.counts.reads,0);assert.throws(()=>{vm.runInContext("'use strict';",h.context);Object.defineProperty(base.studentAttachments292[0],'data',{value:'wrong'});});
});
test('original signature proof hashes are unchanged and never retain bodies in their binary cache',()=>{
 const h=host();h.load('operation-delta250.js');const source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');
 const functions=source.slice(source.indexOf('function signatureHash('),source.indexOf('// Verify the exact 352 signature'));
 vm.runInContext(functions+'\nwindow.signature723=database=>{const hash=signatureCore(database,true,true,true,false,true,false,true);const entry=signatureViews367.get(database);return {hash,binary:[...entry.binary],view:entry.view};};',h.context);
 const db=h.L.hydrate(h.database(3)),plain=h.expand(JSON.parse(h.L.stringify(db)));h.root.plain723=plain;
 const expected=vm.runInContext('signature723(plain723).hash',h.context),actual=h.root.signature723(db);assert.equal(actual.hash,expected);assert(actual.binary.every(([key])=>key.startsWith('@lazy723:')));assert.equal(h.counts.reads,1);
 const again=h.root.signature723(db);assert.equal(again.hash,expected);assert.equal(h.counts.reads,1);
});
test('a metadata edit and a new staged copy reuse validated body signatures, while a new generation rereads them',()=>{
 const h=host();h.load('operation-delta250.js');const source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8'),functions=source.slice(source.indexOf('function signatureHash('),source.indexOf('// Verify the exact 352 signature'));
 vm.runInContext(functions+'\nwindow.signature723=database=>signatureCore(database,true,true,true,false,true,false,true);window.cacheState723=()=>({count:signatureBinary723.values.size,bytes:signatureBinary723.bytes,generation:signatureBinary723.generation});',h.context);
 const db=h.database(0);db.studentAttachments292=Array.from({length:128},(_,i)=>({id:'A'+i,name:'Attachment '+i,data:h.ref('data:image/png;base64,'+String(i).padStart(4,'0')+'A'.repeat(1024))}));h.L.hydrate(db);let plain=h.expand(JSON.parse(h.L.stringify(db)));assert.equal(h.root.signature723(db),h.root.signature723(plain));assert.equal(h.counts.reads,128);
 db.settings.schoolName='Metadata edit';plain.settings.schoolName=db.settings.schoolName;assert.equal(h.root.signature723(db),h.root.signature723(plain));assert.equal(h.counts.reads,128);
 const staged=h.L.cloneJson(db);staged.studentAttachments292[23].name='Renamed attachment';plain.studentAttachments292[23].name='Renamed attachment';assert.equal(h.root.signature723(staged),h.root.signature723(plain));assert.equal(h.counts.reads,128);assert.equal(h.root.cacheState723().count,128);
 staged.studentAttachments292[0].data='data:image/png;base64,NEW';plain.studentAttachments292[0].data='data:image/png;base64,NEW';assert.equal(h.root.signature723(staged),h.root.signature723(plain));assert.equal(h.counts.reads,128);
 const projected=JSON.parse(h.L.stringify(db));h.root.__schoolUiGeneration313='GEN724';const next=h.L.hydrate(projected);h.root.signature723(next);assert.equal(h.counts.reads,256);assert.equal(h.root.cacheState723().generation,'GEN724');assert.throws(()=>h.root.signature723(db),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 const exported=JSON.stringify(next);assert(!exported.includes('$schoolLazyBlob723'));assert(exported.includes('data:image/png;base64,'));assert.equal(h.counts.reads,384);
});
test('the bounded signature cache retains all 81920 immutable references and evicts when its entry limit is reached',()=>{
 const h=host(),source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');vm.runInContext(source.slice(source.indexOf('function binarySignature('),source.indexOf('// Verify every business value'))+'\nwindow.cacheBody723=row=>lazyBinarySignature723(window.SchoolLazyMedia723,row,"data",new Map()).value;window.cacheState723=()=>({count:signatureBinary723.values.size,bytes:signatureBinary723.bytes});',h.context);
 const row=i=>h.L.hydrate({id:'A'+i,data:h.ref('data:application/octet-stream;base64,'+String(i).padStart(6,'0')+'A'.repeat(256))});
 for(let i=0;i<81920;i++)h.root.cacheBody723(row(i));assert.equal(h.counts.reads,81920);for(let i=0;i<81920;i++)h.root.cacheBody723(row(i));assert.equal(h.counts.reads,81920);assert.equal(h.root.cacheState723().count,81920);
 for(let i=81920;i<=131072;i++)h.root.cacheBody723(row(i));assert.equal(h.counts.reads,131073);const state=h.root.cacheState723();assert.equal(state.count,131072);assert(state.bytes<=32*1024*1024);h.root.cacheBody723(row(0));assert.equal(h.counts.reads,131074);h.root.cacheBody723(row(131072));assert.equal(h.counts.reads,131074);
});
function workerHost(h){
 const urls=new Map();let next=0;const active=[];
 h.root.Blob=class{constructor(parts){this.parts=parts;}};h.root.URL={createObjectURL(blob){const id='blob:test-'+(++next);urls.set(id,blob.parts.join(''));return id;},revokeObjectURL(id){urls.delete(id);}};
 h.root.Worker=class{
  constructor(url){const code=urls.get(url),main=this;
   const w={console,setTimeout,clearTimeout,TextEncoder,TextDecoder,crypto:crypto.webcrypto,btoa:text=>Buffer.from(text,'binary').toString('base64'),postMessage(message){queueMicrotask(()=>main.onmessage?.({data:structuredClone(message)}));}};
   w.globalThis=w;w.XMLHttpRequest=class{open(method,url,sync){assert.equal(method,'GET');assert.equal(sync,false);this.url=new URL(url);}send(){assert.equal(this.url.searchParams.get('generation'),'GEN723');const value=h.bodies.get(this.url.searchParams.get('sha'));this.status=typeof value==='string'?200:404;this.responseText=value;h.counts.workerReads=(h.counts.workerReads||0)+1;}};
   this.context=vm.createContext(w);vm.runInContext(code,this.context);active.push(this);
  }
  postMessage(message){queueMicrotask(()=>this.context.onmessage({data:structuredClone(message)}));}
  terminate(){this.context.onmessage=()=>{};}
 };
 h.root.__schoolBackgroundProtocol368=1;h.root.__schoolNativeHost=true;h.root.__schoolNativeSaveParts403=true;h.root.__schoolNativeSaveJournal408=true;h.root.__schoolNativeSaveJournal648=true;h.root.__schoolNativeJournalPayload650=true;
 h.load('operation-delta250.js');h.load('local-save-parts403.js');
 const signature=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');vm.runInContext(signatureDeclarations730(signature)+'\n'+signature.slice(signature.indexOf('function signatureHash('),signature.indexOf('function adoptSignatureCandidate368(')),h.context);
 h.root.__schoolBackgroundWorkerSource349=['lazy-media723.js','operation-delta250.js','local-save-parts403.js','local-baseline428.js','background-sync349.js'].map(n=>fs.readFileSync(path.join(raw,n),'utf8')).join('\n');h.load('background-sync349.js');return h.root.SchoolBackgroundSync349;
}
test('the real worker signature cache survives staged copies and its exact candidate warms the UI without body reads',async()=>{
 const h=host(),api=workerHost(h),db=h.L.hydrate(h.database(64));
 try{
  const first=await api.signature367(db);assert.equal(h.counts.workerReads,1);const source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');vm.runInContext(source.slice(source.indexOf('function adoptSignatureCandidate368('),source.indexOf('async function warmSignature367(')),h.context);assert.equal(h.root.adoptSignatureCandidate368(db,first),true);assert.equal(h.counts.reads,0);
  db.settings.schoolName='Worker metadata edit';const changed=await api.signature367(db);assert.notEqual(changed.hash,first.hash);assert.equal(h.counts.workerReads,1);assert.equal(h.root.signatureCore(db,true,true,true,false,true,false,true),changed.hash);assert.equal(h.counts.reads,0);
 }finally{api.stop();}
});
test('production worker round trip retains markers, original proof, partial-save scope and compact payload',async()=>{
 const h=host(),api=workerHost(h),db=h.L.hydrate(h.database(500));
 try{
  const planner=h.root.SchoolLocalSaveParts403.create({streamJournal408:true,journalMedia648:true,journalPayload650:true,hash:async text=>await(h.L.hashJson(text)||Promise.resolve(sha(text)))}),initial=await planner.prepare(db),receipt={sha:'a'.repeat(64),sequence:'native-447',schoolId:'SCH-ABCDEFGH',isDemo:false};
  const seed={version:1,documentGeneration447:'GEN723',receipt,manifest:initial.manifest};assert.equal(await api.seedStartup447(seed,{documentGeneration447:'GEN723',schoolId:receipt.schoolId,isDemo:false,receipt}),true);
  h.root.__schoolLocalPartsReceipt403=receipt;db.studentAttachments292[0].name='worker metadata edit';const packet=await api.packet370({database:db,schoolId:receipt.schoolId,endpoint:'https://synthetic.invalid/api/sync'});
  assert(packet.payload.startsWith('PARTS403:'));const json=Buffer.from(packet.payload.slice('PARTS403:'.length),'base64').toString('utf8'),request=JSON.parse(json);
  assert.equal(request.baseSha,receipt.sha);assert(request.changes.some(c=>c.pages?.some(p=>p.reuseLazy723)));assert(json.length<40000);assert.equal(h.counts.reads,0);assert.equal(h.counts.workerReads,1);
  assert(packet.proof.binary.every(([key])=>key.startsWith('@lazy723:')));
 }finally{api.stop();}
});
test('full native fallback has a verified envelope and never emits unscoped lazy references',async()=>{
 const h=host(),api=workerHost(h),db=h.L.hydrate(h.database(2)),receipt={sha:'b'.repeat(64),sequence:'native-447',schoolId:'SCH-ABCDEFGH',isDemo:false};
 try{
  const input={database:db,schoolId:receipt.schoolId,localSave403:{enabled:true,streamJournal408:true,journalMedia648:true,journalPayload650:true,receipt}};
  const packet=await api.prepare(input);assert(packet.payload.startsWith('LAZY723:'));const envelope=JSON.parse(Buffer.from(packet.payload.slice('LAZY723:'.length),'base64').toString('utf8'));
  assert.equal(envelope.baseSha,receipt.sha);assert.equal(envelope.schoolId,receipt.schoolId);assert.equal(envelope.database.studentAttachments292.length,2);assert(envelope.requestId.startsWith('LOCAL403-'));assert(envelope.database.studentAttachments292[0].data.$schoolLazyBlob723);
  await assert.rejects(api.prepare({...input,localSave403:{...input.localSave403,receipt:null}}),error=>error.code==='LOCAL_STARTUP_INVALID447');
 }finally{api.stop();}
});
test('production offline rules accept a staff edit while keeping unrelated attachments lazy',()=>{
 const h=host(),fixture=require('../StaffSync509/fixture.cjs').fixture({legacyAssignment:true});fixture.studentAttachments292=h.database(300).studentAttachments292;
 h.root.fixture723=fixture;const before=vm.runInContext('SchoolLazyMedia723.hydrate(fixture723)',h.context);h.load('operation-delta250.js');h.load('local-business-rules512.js');h.load('local-validation512-core.js');
 const core=h.root.SchoolLocalValidation512Core.create({delta:h.root.SchoolDelta250,rules:h.root.SchoolLocalBusinessRules512}),after=h.L.clone(before);
 after.staff[0].name='Valid lazy media edit723';after.staff[0].fullName='Valid lazy media edit723';
 const result=core.assertTransition(before,after,before.users[0]);assert.equal(result.ok,true);assert.equal(h.counts.reads,0);assert(h.L.reference(after.studentAttachments292[0],'data'));
 const rejected=h.L.clone(before);rejected.invoices[0].total+=1;assert.throws(()=>core.assertTransition(before,rejected,before.users[0]),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(h.counts.reads,0);
});
test('copying a record to a new ID sends its actual body and cannot reuse another record owner',()=>{
 const h=host(),db=h.L.hydrate(h.database(3)),copy=h.L.clone(db.studentAttachments292[0]);copy.id='new-record';
 const projected=h.L.project(copy);assert.equal(typeof projected.data,'string');assert.match(projected.data,/^data:image\/png/);assert.equal(h.counts.reads,1);
 const unchanged=h.L.project(db);assert(unchanged.studentAttachments292.every(row=>row.data.$schoolLazyBlob723));assert.equal(h.counts.reads,1);
});
test('production lifecycle flush stays compact before worker startup and carries forward only matching native receipts',()=>{
 const h=host(),receipt={sha:'d'.repeat(64),sequence:'native-447',schoolId:'SCH-ABCDEFGH',isDemo:false},db=h.L.hydrate(h.database(500));
 h.root.__schoolNativeHost=true;h.root.__schoolStartupSeed447={receipt};h.root.db=db;h.root.btoa=t=>Buffer.from(t,'binary').toString('base64');h.root.atob=t=>Buffer.from(t,'base64').toString('binary');h.root.Storage=class{setItem(){}};h.root.document.readyState='complete';h.root.document.getElementById=()=>null;h.root.document.dispatchEvent=()=>{};h.root.schoolAppNavigate=()=>true;
 const html=fs.readFileSync(path.join(raw,'index.html'),'utf8'),tag='<script id="school-v139-native-storage">',start=html.indexOf(tag)+tag.length;vm.runInContext(html.slice(start,html.indexOf('</script>',start)),h.context);
 assert.equal(h.root.v139NativeSaveDatabase403(db),true);assert.equal(h.root.v139FlushNativeSave(false),true);assert.equal(h.counts.reads,0);
 const decode=()=>JSON.parse(Buffer.from(h.root.__v139DbSaveB64.slice('LAZY723:'.length),'base64').toString('utf8'));
 assert(h.root.__v139DbSaveB64.startsWith('LAZY723:'));assert.equal(decode().baseSha,receipt.sha);
 const next={...receipt,sequence:'flush',sha:'e'.repeat(64)};h.root.v138NativeDbSaveComplete('flush',true,'',h.root.__schoolNativeSaveGeneration,next);assert.equal(h.root.__schoolNativeMediaReceipt723.sha,next.sha);
 db.studentAttachments292[3].name='after-resume';h.root.v139NativeSaveDatabase403(db);assert.equal(h.root.v139FlushNativeSave(false),true);assert.equal(decode().baseSha,next.sha);assert.equal(h.counts.reads,0);
 h.root.__schoolNativeMediaReceipt723=null;h.root.v139NativeSaveDatabase403(db);assert.equal(h.root.v139FlushNativeSave(false),false);assert.equal(h.root.__v139DbSaveB64,'');assert.equal(h.counts.reads,0);
});

test('copying a journal row to a new operation identity cannot reuse its immutable payload reference',()=>{
 const h=host(),payload='{"operationId":"OP723","body":"'+'A'.repeat(70000)+'"}',operation=h.L.hydrate({operationId:'OP723',payloadJson:h.ref(payload)}),copy=h.L.clone(operation);
 assert.equal(h.counts.reads,0);copy.operationId='OP724';const outgoing=h.L.project(copy);assert.equal(outgoing.payloadJson,payload);assert.equal(h.counts.reads,1);assert(h.L.project(operation).payloadJson.$schoolLazyBlob723);
 const both=h.L.hydrate({id:'fixed-id',OperationId:'UPPER723',payloadJson:h.ref(payload)});both.OperationId='UPPER724';assert.equal(h.L.project(both).payloadJson,payload);assert.equal(h.counts.reads,2);
});
