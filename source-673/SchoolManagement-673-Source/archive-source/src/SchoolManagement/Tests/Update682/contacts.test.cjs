'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const contacts=require('../../Resources/Raw/guardian-provision292'),accounts=require('../../Resources/Raw/account-management292');
const audit=require('../../Resources/Raw/audit-log527-core'),delta=require('../../Resources/Raw/operation-delta250'),fixture=require('../Transport509/fixture.cjs');
function edit(before,table,id,patch){
 const after=structuredClone(before);
 Object.assign(after[table].find(r=>r.id===id),patch);
 contacts.validateContacts682(before,after,delta.diff(before,after));
}
const seed={users:[{id:'U',guardianId:'G'},{id:'K',staffId:'E'}],guardians:[{id:'G',phone:'٧٧١٢٣٤٥٦٧',email:'one.user@gmail.com'}],staff:[{id:'E'}],students:[{id:'S',guardianPhone:'771234567'}]};
test('a contact belongs to one person per school, including Arabic digits and equivalent Gmail addresses',()=>{
 for(const phone of ['+967771234567','٠٠٩٦٧٧٧١٢٣٤٥٦٧','۷۷۱۲۳۴۵۶۷'])assert.throws(()=>edit(seed,'staff','E',{phone}),/الهاتف/);
 assert.throws(()=>edit(seed,'users','K',{email:'OneUser+school@googlemail.com'}),/البريد/);
 assert.doesNotThrow(()=>edit(seed,'users','U',{phone:'771234567',email:'one.user@gmail.com'}));
 assert.doesNotThrow(()=>edit(seed,'staff','E',{email:''}));
});
test('new conflicts within one batch are rejected while existing contacts survive unrelated changes',()=>{
 const b={users:[],staff:[]},a={users:[],staff:[{id:'1',phone:'777888999'},{id:'2',mobile:'+967777888999'}]};
 assert.throws(()=>contacts.validateContacts682(b,a,delta.diff(b,a)),/الهاتف/);
 assert.doesNotThrow(()=>edit(a,'staff','1',{name:'معلم'}));
});
test('account edit uses actual form signer and survives server audit validation',()=>{
 const html=fs.readFileSync(require.resolve('../../Resources/Raw/index.html'),'utf8');
 const start=html.indexOf('    function auditEvent(action, data)'),end=html.indexOf('    function page(',start);
 const b=fixture.fixture(),a=structuredClone(b),actor=a.users[0],u=a.users.find(u=>u.id==='DRIVER1');
 accounts.save(a,actor,u,{...u,name:'سائق',email:'user@example.invalid',role:'driver',staffId:'D1'});
 a.auditLog=a.auditLog||[];
 const write=vm.runInNewContext('('+html.slice(start,end).trim()+')',{arr:()=>a.auditLog,U:()=>actor,now:()=>new Date().toISOString(),window:{SchoolRecordIds302:{next:()=>90001},SchoolAuditLog527:audit}});
 write('تعديل دورة حياة حساب',{userId:u.id,username:u.username,role:u.role});
 const changes=delta.diff(b,a);
 assert.doesNotThrow(()=>fixture.ctx.SchoolNativeApi337.validate({before:b,after:delta.apply(b,changes),actor,changes}));
 a.auditLog[0].integrityHash='bad';
 assert.throws(()=>audit.validate({before:b,after:a,actor,changes:delta.diff(b,a)}),/بصمة/);
});
test('a staff import and its teacher mirror share one owner and one sync group',()=>{
 const b={staff:[],teachers:[],users:[]},row={id:'E1',name:'QA',phone:'٧٧٧٨٨٨٩٩٩',type:'معلم'};
 const a={staff:[row],teachers:[{...row}],users:[{id:'U',staffId:'E1',phone:'+967777888999'}]};
 assert.doesNotThrow(()=>contacts.validateContacts682(b,a,delta.diff(b,a)));
 const groups=require('../../Resources/Raw/operation-batch305').batches(delta.diff(b,a),a,1);
 assert.ok(groups.some(g=>['staff','teachers'].every(t=>g.some(c=>c.path[0]===t&&c.path[1]?.id==='E1'))));
 a.staff.push({...row,id:'E2'});assert.throws(()=>contacts.validateContacts682(b,a,delta.diff(b,a)),/الهاتف/);
});
