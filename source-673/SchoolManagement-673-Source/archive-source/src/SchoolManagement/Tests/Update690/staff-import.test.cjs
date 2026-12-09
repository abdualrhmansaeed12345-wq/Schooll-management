'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const contacts=require('../../Resources/Raw/guardian-provision292');
const html=fs.readFileSync(require.resolve('../../Resources/Raw/index.html'),'utf8');
function harness(){
 const db={staff:[],teachers:[],users:[]},messages=[];
 const w={SchoolGuardianProvision292:contacts,SchoolRecordIds302:{next:rows=>rows.length+1}};
 const ctx={window:w,D:()=>db,$:()=>null,say:m=>messages.push(m),save:()=>{},norm:s=>String(s||'').trim().toLowerCase()};
 vm.createContext(ctx);
 vm.runInContext(html.slice(html.indexOf('function nextId(list){return window.SchoolRecordIds302.next(list||[])}',html.indexOf('window.v134NativeWorkbookStatus=function')),html.indexOf('function v134PrepareResults(w)')),ctx);
 function run(rows){ctx.v134PrepareStaff({sheets:[{name:'معلمون',rows}]});w.v134CommitStaffImport();return messages.at(-1);}
 return {db,run,w};
}
test('staff workbook ignores emergency phone, preserves existing contact on blank and reuses both ids',()=>{
 const {db,run}=harness(),headers=['name','emergency phone','phone','employee no'];
 run([headers,['A','777111222','777000333','E1'],['B','777111222','','E2']]);
 assert.equal(db.staff.length,2);assert.equal(db.teachers.length,2);
 assert.equal(db.staff[0].phone,'777000333');assert.equal(db.staff[1].phone,'');
 const ids=db.staff.map(r=>r.id);
 run([headers,['A','777111222','  ','E1'],['B','777111222','٠٠٠٠','E2']]);
 assert.deepEqual(db.staff.map(r=>r.id),ids);assert.equal(db.staff[0].phone,'777000333');
 assert.deepEqual(db.teachers.map(r=>[r.id,r.phone]),db.staff.map(r=>[r.id,r.phone]));
});
test('real duplicate fails before changing any row; corrected rows can be imported twice',()=>{
 const {db,run}=harness(),headers=['name','phone','employee no'];
 const rejected=run([headers,['A','777888999','E1'],['B','+967777888999','E2']]);
 assert.match(rejected,/الصف [23].*الهاتف/);assert.equal(db.staff.length,0);assert.equal(db.teachers.length,0);
 const ok=[headers,['A','777888999','E1'],['B','   ','E2']];
 run(ok);run(ok);assert.equal(db.staff.length,2);assert.equal(db.teachers.length,2);
});
test('empty and all-zero Arabic, Persian and Latin contact cells have no uniqueness key',()=>{
 for(const raw of [null,'','  ','0','0000','٠٠٠٠','۰۰۰۰۰'])assert.equal(contacts.contactKey682('phone',raw),'');
});
test('two teachers sharing a name retain independent staff and teacher ids after the deferred import hooks run',()=>{
 const {db,run}=harness();
 const headers=['name','employee no','salary'];
 run([headers,['QA','A1','900'],['QA','A2','750']]);
 assert.deepEqual(db.teachers.map(x=>x.employeeNo),['A1','A2']);
 assert.deepEqual(db.staff.map(x=>x.id),db.teachers.map(x=>x.id));
 const hooks=html.slice(html.indexOf('const wrapped = new WeakMap();',html.indexOf('const cleanOnlyNew =')),html.indexOf('function normalizePhoneAnchors'));
 const callbacks=[],w={v134CommitStaffImport(){},v133CommitStaffImport(){},v11CommitStaffImport(){}};
 vm.runInNewContext('(function(){'+hooks.trim().replace(/\}$/,'')+'})()', {window:w,arr:k=>db[k]||[],setTimeout:f=>callbacks.push(f),norm:x=>x,cleanOnlyNew(){throw Error('unexpected name-only cleanup')}});
 w.v134CommitStaffImport();
 assert.equal(callbacks.length,0);
 run([[...headers.slice(0,2)],['QA','A1'],['QA','A2']]);
 assert.deepEqual(db.staff.map(x=>x.salary),[900,750]);
});
test('recovers exact orphan number and name, preserves id, and refuses ambiguous or inconsistent records',()=>{
 const {db,run}=harness(),headers=['name','employee no'];
 db.teachers.push({id:'HIST-1',employeeNo:'A1',fullName:'Original',type:'معلم',qualification:'Q'});
 assert.match(run([headers,['Other','A1']]),/تحتاج مراجعة/);assert.equal(db.staff.length,0);
 run([headers,['Original','A1']]);run([headers,['Original','A1']]);
 assert.equal(db.staff.length,1);assert.equal(db.teachers.length,1);assert.equal(db.staff[0].id,'HIST-1');
 assert.equal(db.staff[0].qualification,'Q');
});

test('reimport does not invoke account provisioning for an existing controller',()=>{
 const {db,run,w}=harness();
 db.staff.push({id:4,name:'Control',employeeNo:'C1',type:'معلم'});
 db.users.push({id:'U',role:'controller',staffId:4,branchId:'B1'});
 w.schoolV6CreateUser=()=>{throw Error('must not reset linked account');};
 assert.match(run([['name','employee no'],['Control','C1']]),/تم الاستيراد/);
 assert.deepEqual(db.users,[{id:'U',role:'controller',staffId:4,branchId:'B1'}]);
});
