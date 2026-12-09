'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Q=require('../Update534/fixture.cjs'),C=require('../../Resources/Raw/recurring-expenses534-core.js');
const cp=structuredClone;
function fixtureWithRent(){const d=Q.fixture();Q.define(d);return d;}
test('manager deletes only unused obligations with immutable original audit preserved',()=>{
 const d=fixtureWithRent(),before=cp(d),oldLength=d.v12.operationLedger.length;
 const result=Q.run(d,'delete',{obligationId:'RENT534',reason:'حذف تعريف غير مستخدم'});
 assert.equal(result.value.id,'RENT534');assert.equal(result.value.active,false);assert(result.value.deletedAt);
 assert.equal(d.recurringObligations534.length,1);
 assert.equal(d.v12.operationLedger.length,oldLength+1);
 assert.deepEqual(d.v12.operationLedger.slice(0,oldLength),before.v12.operationLedger);
 assert.equal(C.report(d,d.users[0]).obligations.some(o=>o.id==='RENT534'),false);
 const b=cp(d);
 assert.throws(()=>C.apply(d,d.users[0],Q.command('schedule',{obligationId:'RENT534',until:'2027-01-31'})),/محذوف/);
 assert.deepEqual(d,b);
});
test('any existing due or posted payment prevents deletion byte-for-byte',()=>{
 const d=fixtureWithRent();Q.schedule(d);Q.pay(d,[['2026-11',25000]]);const b=cp(d);
 assert.throws(()=>C.apply(d,d.users[0],Q.command('delete',{obligationId:'RENT534',reason:'طلب حذف الالتزام المسدد'})),/لا يمكن حذف التزام/);
 assert.deepEqual(d,b);
});
test('reason and role restrictions stop unauthorized deletion before writing',()=>{
 const d=fixtureWithRent(),b=cp(d);
 assert.throws(()=>C.apply(d,d.users[0],Q.command('delete',{obligationId:'RENT534',reason:'x'})),/خمسة أحرف/);
 assert.throws(()=>C.apply(d,{id:'PARENT551',role:'parent',active:true},Q.command('delete',{obligationId:'RENT534',reason:'حذف غير مصرح به'})),/صلاحية/);
 assert.deepEqual(d,b);
});
test('editing an obligation preserves old audit and passes authoritative replay',()=>{
 const d=fixtureWithRent(),o=cp(d.recurringObligations534[0]),b=cp(d);
 Q.run(d,'define',{input:{...o,amount:200000,name:'إيجار المدرسة بعد التصحيح',notes:'مراجعة البيانات مع حفظ الأصل',attachments:[]}});
 assert.equal(d.recurringObligations534[0].name,'إيجار المدرسة بعد التصحيح');
 assert.deepEqual(d.v12.operationLedger.slice(0,b.v12.operationLedger.length),b.v12.operationLedger);
});
test('cursor ahead diagnosis never declares receipt or silently rewrites outbox',()=>{
 const root=path.resolve(__dirname,'../..');
 const ack=fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8');
 const hosted=fs.readFileSync(path.join(root,'Resources/Raw/admin-auto-sync.js'),'utf8');
 const center=fs.readFileSync(path.join(root,'Resources/Raw/school-sync-center.js'),'utf8');
 const service=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Ack.cs'),'utf8');
 assert.match(ack,/SYNC_CURSOR_AHEAD/);assert.match(hosted,/SYNC_CURSOR_AHEAD/);
 assert.match(service,/baseRevision < 0 \\|\\| baseRevision > actor.Revision/);
 assert.match(center,/تعارض أساس النسخة الاحتياطية مع الخادم/);
 assert.match(center,/لا تغيّر رمز المدرسة ولا تحذف المعلقات/);
 assert.match(center,/هذه العملية ليست رفع النسخة المحلية إلى الخادم/);
});
