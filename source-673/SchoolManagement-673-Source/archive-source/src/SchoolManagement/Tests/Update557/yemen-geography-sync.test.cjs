'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Geo=require('../../Resources/Raw/geography534-core.js');
const Catalog=require('../../Resources/Raw/geography-catalog534.js');
const Delta=require('../../Resources/Raw/operation-delta250.js');
const Batch=require('../../Resources/Raw/operation-batch305.js');
const Rules=require('../../Resources/Raw/local-business-rules512.js');
const {fixture}=require('../Update534/fixture.cjs');
let seq=0;
const command=(action,other={})=>({id:'GEO534-557-'+(++seq),at:'2026-11-23T00:00:00.000Z',action,...other});
function empty(){
 const db=fixture();
 for(const table of Geo.TABLES)db[table]=[];
 return db;
}
function stage(db,table,start,limit=50,countryCode='YE'){
 Geo.apply(db,db.users[0],command('catalogStage',{catalogId:Catalog.id,table,start,limit:Math.min(limit,Catalog[table].length-start),countryCode}));
}
function importYemen(db){
 for(const table of Geo.TABLES.slice(0,4)){
  const records=Catalog[table];
  const matches=records.map((item,i)=>({item,i})).filter(({item})=>String(item.key).startsWith('YE'));
  for(let j=0;j<matches.length;){
   const start=matches[j].i;let end=j+1;
   while(end<matches.length&&matches[end].i<matches[end-1].i+50&&matches[end].i<start+50)end++;
   stage(db,table,start);
   j=end;
  }
 }
}
const auditChanges=group=>group.filter(c=>c.path?.[0]==='v12'&&c.path?.[1]==='operationLedger'&&c.after?.kind==='geography534');
const geoRows=group=>group.filter(c=>Geo.TABLES.includes(c.path?.[0])&&c.ensureCollection!==true);

test('offline Yemen import is divided into separately audited commands, not a 350-record mega-transaction',()=>{
 const initial=empty(),updated=structuredClone(initial);
 importYemen(updated);
 assert.equal(updated.countries.length,1);
 assert.equal(updated.governorates.length,22);
 assert.equal(updated.directorates.length,335);
 assert.equal(updated.uzlas.length,0);
 const packets=Batch.batches(Delta.diff(initial,updated),updated,50);
 const audits=packets.flatMap(auditChanges);
 const expected=updated.v12.operationLedger.filter(x=>x.kind==='geography534');
 assert.equal(audits.length,expected.length);
 assert(audits.length>7,'several stage audits expected');
 assert(packets.every(g=>g.length<=51),'large pending geography packets must not re-collapse');
 assert(packets.filter(g=>geoRows(g).length).every(g=>auditChanges(g).length===1),'each catalog stage requires exactly its own audit');
 assert(packets.every(g=>auditChanges(g).length<=1),'no unrelated geography audits may merge');
 assert.equal(packets.flat().length,Delta.diff(initial,updated).length);
});

test('each of the first four staged packets individually passes the real shared server-rule replay',()=>{
 const initial=empty(),updated=structuredClone(initial);
 stage(updated,'countries',0);stage(updated,'governorates',0);stage(updated,'directorates',0);stage(updated,'directorates',50);
 const packets=Batch.batches(Delta.diff(initial,updated),updated,50);
 let current=initial;
 for(const g of packets){
  const next=Delta.apply(current,g);
  const outcome=Rules.check({before:current,after:next,actor:initial.users[0],changes:g,operationId:'GEO-SYNC-557-TEST'});
  assert.equal(outcome.ok,true,outcome.error?.message||outcome.error||'geography stage rejected');
  current=next;
 }
 assert.equal(current.directorates.length,100);
 assert.equal(current.v12.operationLedger.filter(x=>x.kind==='geography534').length,4);
});

test('unwitnessed geography mutation fails closed without fabricating ACK',()=>{
 const before=empty(),after=structuredClone(before);
 stage(after,'countries',0);
 after.governorates.push({id:'INVALID-557',name:'غير موثق',countryId:after.countries[0].id});
 assert.throws(()=>Batch.batches(Delta.diff(before,after),after,50),/دون أمر استيراد موثق/);
});

test('sequential pending edits of the same locality retain both audit commands and one authoritative result',()=>{
 const before=empty(),after=structuredClone(before);
 stage(after,'countries',0);stage(after,'governorates',0);stage(after,'directorates',0);
 const id=Geo.apply(after,after.users[0],command('upsert',{table:'localities534',input:{name:'قرية تجريبية',parentTable:'directorates',parentId:after.directorates[0].id}})).ids[0];
 Geo.apply(after,after.users[0],command('upsert',{table:'localities534',input:{id,name:'قرية تجريبية مصححة',parentTable:'directorates',parentId:after.directorates[0].id}}));
 const packets=Batch.batches(Delta.diff(before,after),after,50);
 const locality=packets.filter(g=>geoRows(g).some(c=>c.path[0]==='localities534'));
 assert.equal(locality.length,1);
 assert.equal(auditChanges(locality[0]).length,2);
 assert.equal(after.localities534.find(x=>String(x.id)===String(id)).name,'قرية تجريبية مصححة');
});
