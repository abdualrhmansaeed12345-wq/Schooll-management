'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const base=process.env.IMPORT_REPORT453||process.argv[2];if(!base)throw Error('IMPORT_REPORT453 or report prefix required');
const scripts=JSON.parse(fs.readFileSync(base.replace(/\.json$/,'.context.json'),'utf8'));
const delivery=JSON.parse(fs.readFileSync(base.replace(/\.json$/,'.delivery.json'),'utf8'));
function fixture(){
 const handlers={window:{},document:{}};const received={workbook:[],file:[],status:[],toasts:[]};
 const c={TextDecoder,Uint8Array,atob:s=>Buffer.from(s,'base64').toString('binary'),currentUser:{id:'u',role:'admin',active:true,password:'NEVER_CAPTURE_ME'},db:{settings:{schoolCode:'s',academicYearId:'y'}},__schoolUiGeneration313:3,__workspaceEpoch:7};c.window=c;
 c.addEventListener=(name,fn)=>(handlers.window[name]??=[]).push(fn);c.document={addEventListener:(name,fn)=>(handlers.document[name]??=[]).push(fn)};
 c.toast=x=>received.toasts.push(x);c.SchoolStudentImport={receive:x=>received.workbook.push(x),nativeStatus:(...x)=>received.status.push(x)};
 c.v11OnNativeFile=(...x)=>received.file.push(x);vm.createContext(c);
 const run=s=>vm.runInContext(s,c);run(scripts.workbook.begin);run(scripts.file.begin);
 return {c,run,received,fire(surface='window'){for(const f of handlers[surface]['school:session']||[])f();}};
}
test('context starts valid and does not capture credential data',()=>{const {c,run}=fixture();assert.equal(run(scripts.workbook.current),true);assert.equal(run(scripts.file.current),true);assert.ok(!c.__schoolWorkbookContext453.scope.includes('NEVER_CAPTURE_ME'));});
for(const [name,change] of Object.entries({
 'new user object with same ID':c=>c.currentUser={...c.currentUser},
 'new database object with same school':c=>c.db={...c.db},
 'year change':c=>c.db.settings.academicYearId='next',
 'school change':c=>c.db.settings.schoolCode='other',
 'permission change':c=>c.currentUser.permissions={students:false},
 'role change':c=>c.currentUser.role='teacher',
 'inactive user':c=>c.currentUser.active=false,
 'document generation change':c=>c.__schoolUiGeneration313++,
 'workspace epoch change':c=>c.__workspaceEpoch++
}))test('context rejects '+name,()=>{const {c,run}=fixture();change(c);assert.equal(run(scripts.workbook.current),false);assert.equal(run(scripts.file.current),false);});
test('cancel cleanup is one-use and does not clear a newer request',()=>{const {c,run}=fixture();run(scripts.workbook.replacement);c.__v11WorkbookChunks=['new'];run(scripts.workbook.clear);assert.equal(c.__schoolWorkbookContext453.token,scripts.token2);assert.equal(c.__v11WorkbookChunks[0],'new');});
for(const surface of ['window','document'])test(surface+' session event releases contexts and buffers',()=>{const {c,fire}=fixture();c.__v11WorkbookChunks=['old'];c.__v11FileChunks=['old'];fire(surface);assert.equal(c.__schoolWorkbookContext453,undefined);assert.equal(c.__schoolFileContext453,undefined);assert.equal(c.__v11WorkbookChunks.length,0);assert.equal(c.__v11FileChunks.length,0);});
test('workbook cancel preserves independent file request',()=>{const {c,run}=fixture();run(scripts.workbook.clear);assert.equal(c.__schoolWorkbookContext453,undefined);assert.equal(run(scripts.file.current),true);});
test('compiled MainPage workbook delivery preserves UTF8 and emits once',()=>{const f=fixture();for(const s of delivery.workbook)f.run(s);assert.equal(f.received.workbook.length,1);assert.equal(f.received.workbook[0].fileName,'تجربة.xlsx');assert.equal(f.received.workbook[0].sheets[0].rows[0][0],'طالب');assert.equal(f.c.__v11WorkbookChunks.length,0);});
test('compiled MainPage chunked file delivery emits complete data once',()=>{const f=fixture();for(const s of delivery.file)f.run(s);assert.ok(delivery.file.length>=4);assert.equal(f.received.file.length,1);assert.equal(f.received.file[0][0],'legacy-document');assert.equal(f.received.file[0][1].base64,'QUJD'.repeat(50001));assert.equal(f.c.__v11FileChunks.length,0);});
for(const kind of ['workbook','file'])test('compiled '+kind+' delivery rechecks exact user atomically at every boundary',()=>{for(let boundary=0;boundary<delivery[kind].length;boundary++){const f=fixture();delivery[kind].forEach((s,i)=>{if(i===boundary)f.c.currentUser={...f.c.currentUser};f.run(s);});assert.equal(f.received[kind].length,0,'boundary '+boundary);assert.equal(f.received.toasts.length,0);}});
for(const kind of ['workbook','file'])test('compiled '+kind+' delivery rejects database switch immediately before final receiver',()=>{const f=fixture();delivery[kind].slice(0,-1).forEach(f.run);f.c.db={...f.c.db};f.run(delivery[kind].at(-1));assert.equal(f.received[kind].length,0);});
test('compiled status and toast guard rejects stale user without notification',()=>{const f=fixture();f.c.currentUser={...f.c.currentUser};delivery.status.forEach(f.run);assert.equal(f.received.status.length,0);assert.equal(f.received.toasts.length,0);});
test('compiled status and toast deliver for current user',()=>{const f=fixture();delivery.status.forEach(f.run);assert.equal(f.received.status.length,1);assert.equal(f.received.toasts[0],'خبر');});
test('legacy callers retain unguarded default transfer behavior',()=>{const f=fixture();delivery.legacy.forEach(f.run);assert.equal(f.c.legacyChunks453.join(''),'small');});
