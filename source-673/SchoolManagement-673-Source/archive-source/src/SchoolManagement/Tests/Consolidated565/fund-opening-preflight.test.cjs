'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const Q=require('../Sync445/year-fixture.cjs'), D=require('../../Resources/Raw/operation-delta250.js'), B=require('../../Resources/Raw/operation-batch305.js'), F=require('../Transport509/fixture.cjs');
const html=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/index.html'),'utf8');
function form(db,{id='',opening='0',type='bank',name='بنك تجريبي',persist=true}={}){
 const fields={sv8AccountName:{value:name},sv8AccountType:{value:type},sv8BankNo:{value:type==='bank'?'SYN-565':''},sv8BankParentVisible:{checked:false},sv8AccountBranch:{value:''},sv8OpeningBalance:{value:opening},sv8AccountActive:{checked:true}};
 let saves=0,closed=0,notices=[];
 const c={db,currentUser:db.users[0],document:{getElementById:k=>fields[k]},window:{SchoolDelta250:D},schoolV8IsAdmin:()=>true,schoolV8AccountBranchScope:()=>'',schoolV8Toast:m=>notices.push(String(m)),schoolV8Get:(rows,id)=>rows.find(r=>String(r.id)===String(id)),schoolV8NextId:()=> 'FUND565',schoolV8Now:()=> '2026-11-24T00:00:00Z',schoolV8Num:Number,schoolV8UserName:u=>u.name||u.username,schoolV8Persist:()=>{saves++;return persist;},schoolV8CloseModal(){closed++;},schoolV8ShowAccounts(){}};
 const i=html.indexOf('function schoolV8SaveAccount('),j=html.indexOf('\nfunction ',i+10);assert.ok(i>=0&&j>i);vm.runInNewContext(html.slice(i,j),c);c.schoolV8SaveAccount(id);return {saves,closed,notices};
}
function replay(before,after){
 let cursor=structuredClone(before);const deltas=D.diff(before,after);const groups=B.batches(deltas,after,1);
 assert.equal(groups.flat().length,deltas.length);
 for(const changes of groups){const next=D.apply(cursor,changes);F.ctx.SchoolNativeApi337.validate({before:cursor,after:next,changes,actor:cursor.users[0]});cursor=next;}
 assert.deepEqual(D.diff(cursor,after),[]);return groups;
}
for(const opening of ['1000','-5','Infinity','NaN'])test('new fund rejects invalid opening before persistence: '+opening,()=>{
 const d=Q.fixture(),before=structuredClone(d),r=form(d,{opening});assert.equal(r.saves,0);assert.equal(r.closed,0);assert.deepEqual(d,before);assert.match(r.notices.join(' '),/الرصيد الافتتاحي/);
});
test('editing an existing nonzero opening amount is refused before mutation',()=>{
 const d=Q.fixture();d.financialAccounts[0].openingBalance=2500;const before=structuredClone(d),r=form(d,{id:d.financialAccounts[0].id,opening:'3000',type:'cash'});assert.equal(r.saves,0);assert.equal(r.closed,0);assert.deepEqual(d,before);assert.match(r.notices.join(' '),/الرصيد الافتتاحي/);
});
test('existing nonzero opening amount is preserved on legitimate metadata edit',()=>{
 const d=Q.fixture();d.financialAccounts[0].openingBalance=2500;const before=structuredClone(d),r=form(d,{id:d.financialAccounts[0].id,opening:'2500',type:'cash'});assert.equal(r.saves,1);assert.equal(d.financialAccounts[0].openingBalance,2500);replay(before,d);
});
test('zero-opening bank creation remains atomic with original bankSettings audit',()=>{
 const d=Q.fixture(),before=structuredClone(d),r=form(d);assert.equal(r.saves,1);assert.equal(r.closed,1);
 const groups=replay(before,d);assert.ok(groups.some(g=>g.some(c=>c.path[0]==='financialAccounts'&&c.path[1]?.id==='FUND565')&&g.some(c=>c.after?.kind==='bankSettings'&&c.after?.recordId==='FUND565')));
});
test('server still rejects an opening-balance alteration even with matching fresh audit',()=>{
 const before=Q.fixture(),after=structuredClone(before);form(after);const row=after.financialAccounts.find(x=>x.id==='FUND565');row.openingBalance=999;after.v12.operationLedger.at(-1).after.openingBalance=999;
 assert.throws(()=>replay(before,after),/الرصيد الافتتاحي/);
});
