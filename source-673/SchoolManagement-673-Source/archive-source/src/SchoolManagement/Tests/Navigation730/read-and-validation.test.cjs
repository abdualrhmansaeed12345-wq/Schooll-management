'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=name=>fs.readFileSync(path.join(raw,name+'.js'),'utf8');
const C=require('../../Resources/Raw/student-management292-core.js'),D=require('../../Resources/Raw/operation-delta250.js'),Merge=require('../../Resources/Raw/sync-merge.js'),F=require('../StaffSync509/fixture.cjs');
const {host}=require('../LazyRecords725/records-host.cjs');

test('queried student display keeps its labels without building admission, seat or financial search indexes',()=>{
 const db=F.fixture();db.guardians=[{id:'G730',name:'Synthetic guardian730',phone:'000730'}];db.students[0].guardianId='G730';
 const expected=C.createSearchIndex(db,db.students,db.settings.academicYearId).docs;
 for(const key of ['examSeats','dataRequests','invoices','payments','financialVouchers','grades','attendance'])Object.defineProperty(db,key,{get(){throw Error('Display-only page scanned '+key);}});
 for(const key of ['registrationRequests','onlinePaymentRequests','dataRequests','operationLedger','journalEntries','journalLines'])Object.defineProperty(db.v12,key,{get(){throw Error('Display-only page scanned v12.'+key);}});
 const actual=C.displayDocuments730(db,db.students,db.settings.academicYearId);
 for(let i=0;i<actual.length;i++)for(const key of ['student','enrollment','klass','branch','stage','grade','guardians'])assert.deepEqual(actual[i][key],expected[i][key]);
});

test('an unchanged native ledger is not hydrated by notification clear validation',()=>{
 const h=host(16385);h.load('notification-year312-core.js');const L=h.root.SchoolLazyMedia723;
 const before={settings:{},v12:{operationLedger:L.cloneJson(h.database.monthlyAssessments)}},after={settings:{},v12:{operationLedger:L.cloneJson(h.database.monthlyAssessments)}};
 const initial=h.counts.pages;
 assert.equal(h.root.SchoolNotificationYear312.validateClear461({before,after,actor:{id:'A',role:'admin'}}),false);
 assert.equal(h.counts.pages,initial,'No original pages need reading when native identities prove exact equality');
});

test('changing a historical clear record remains rejected even if the supplied delta claims no change',()=>{
 const h=host(1025);h.load('notification-year312-core.js');const L=h.root.SchoolLazyMedia723;
 const original=L.cloneJson(h.database.monthlyAssessments);Object.assign(original[0],{kind:'notificationLifecycle312',action:'clearAll',at:'2026-12-01T00:00:00.000Z'});
 const before={settings:{notificationClearedBefore312:'2026-12-01T00:00:00.000Z'},v12:{operationLedger:original}},after=L.cloneJson(before);
 after.v12.operationLedger[0].at='2026-12-02T00:00:00.000Z';
 assert.throws(()=>h.root.SchoolNotificationYear312.validateClear461({before,after,changes:[],actor:{id:'A',role:'admin'}}),/سجل مسح الإشعارات السابق/);
});

function validationEnvironment(){
 const database=F.fixture(),listeners=new Map(),owned=new WeakSet();let known={database:structuredClone(database),revision:1},repair=null,mergeCalls=0,repairCopies=0,writes=0;
 owned.add(known.database);
 const context=vm.createContext({console,structuredClone,queueMicrotask,Date,setTimeout,clearTimeout});context.window=context;context.globalThis=context;
 Object.assign(context,{db:database,currentUser:database.users[0],__workspaceEpoch:'SYNTHETIC-NAVIGATION730',SchoolDelta250:D,SchoolLocalBusinessRules512:require('../../Resources/Raw/local-business-rules512.js'),SchoolPortalCore:{isPortal:()=>false},SchoolSaveFeedback:{rejected(){}},SchoolSyncMerge:{mergeAcknowledged327(...args){mergeCalls++;return Merge.mergeAcknowledged327(...args);}},SchoolAutoSync:{baseline:()=>known,ownsBaseline431:value=>owned.has(value),reviewedCommit513(seen){if(!repair||repair.token===seen)return null;repairCopies++;return {...repair,changes:structuredClone(repair.changes)};}}});
 const add=(name,callback)=>listeners.set(name,[...(listeners.get(name)||[]),callback]);
 context.document={readyState:'complete',addEventListener:add};context.addEventListener=(name,callback)=>add('window:'+name,callback);
 context.schoolV8Persist=()=>{context.SchoolLocalValidation512.beforeWrite(context.db);writes++;return true;};context.saveDb=()=>context.schoolV8Persist();
 for(const name of ['local-validation512-core','local-validation512'])vm.runInContext(read(name),context,{filename:name+'.js'});
 return {context,initial:structuredClone(database),get merges(){return mergeCalls;},get copies(){return repairCopies;},get writes(){return writes;},fire(name){for(const callback of listeners.get(name)||[])callback({});},response(database,revision){known={database:structuredClone(database),revision};owned.add(known.database);repair={token:{},remote:known.database,revision,changes:[]};}};
}

test('a reviewed conflict is examined once during navigation and still blocks every invalid save',()=>{
 const e=validationEnvironment(),w=e.context;
 w.db.staff[0].phone='LOCAL-A730';assert.equal(w.saveDb('Accepted local change'),true);
 const remote=structuredClone(e.initial);remote.staff[0].phone='REMOTE-B730';e.response(remote,2);e.fire('school-sync-applied');
 assert.equal(w.SchoolLocalValidation512.state().reviewRequired,true);
 const copies=e.copies,merges=e.merges;
 for(let i=0;i<40;i++){e.fire('pointerdown');e.fire('keydown');}
 assert.equal(e.copies,copies,'Ordinary interaction does not clone the same failed repair receipt');assert.equal(e.merges,merges,'Ordinary interaction does not re-merge the entire same school');
 assert.throws(()=>w.saveDb('Still requires review'),error=>error.code==='LOCAL_VALIDATION_SERVER_CONFLICT');assert.equal(e.writes,1);
 // A new owned state is still examined. Repeating UI events cannot approve a
 // subsequently forged invoice or delete the earlier checked local profile.
 e.response(e.initial,3);e.fire('school-sync-applied');assert.equal(w.SchoolLocalValidation512.state().reviewRequired,false);
 const total=w.db.invoices[0].total;w.db.invoices[0].total=total+1;
 assert.throws(()=>w.saveDb('Invalid invoice'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(e.writes,1);assert.equal(w.db.invoices[0].total,total);assert.equal(w.db.staff[0].phone,'LOCAL-A730');
});
