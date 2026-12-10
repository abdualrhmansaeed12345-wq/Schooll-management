const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/lazy-records725.js'),'utf8');
function fixture(count=512,{textBytes=0}={}){
 const rows=Array.from({length:count},(_,i)=>({id:'R'+i,yearId:'Y'+(i%6),score:i%100,nested:{approved:true,notes:['a','b']},...(textBytes?{text:'x'.repeat(textBytes)}:{})}));
 const parts=[],pages=new Map();for(let start=0;start<count;start+=128){const json=JSON.stringify(rows.slice(start,start+128)),hash=crypto.createHash('sha256').update(json).digest('hex');parts.push(hash);pages.set(hash,json);}
 const sandbox={module:{exports:{}},TextEncoder,WeakRef,URL};vm.runInNewContext(source,sandbox);const api=sandbox.module.exports;let reads=0;
 api.configure({enabled:true,generation:'school-A',pageUrl:'https://school.local/__school_page725',readPage(generation,hash){reads++;assert.equal(generation,'school-A');assert.ok(pages.has(hash));return pages.get(hash);}});
 const marker={$schoolLazyArray725:1,count,parts};return {api,rows,marker,record:api.fromMarker(marker),reads:()=>reads};
}
const ordinary=value=>JSON.parse(JSON.stringify(value));
test('array access, iteration, search and JSON preserve every logical row',()=>{
 const f=fixture(519);assert.equal(f.reads(),0);assert.equal(Array.isArray(f.record),true);assert.equal(f.record.length,519);
 assert.equal(f.record[130].id,'R130');assert.equal(f.record[130],f.record[130]);assert.equal(f.record.includes(f.record[130]),true);
 assert.deepEqual(ordinary(f.record),f.rows);assert.equal(f.record.filter(row=>row.yearId==='Y0').length,f.rows.filter(row=>row.yearId==='Y0').length);
 assert.ok(f.api.metrics().cachedPages<=256);assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
});
test('small-page cache evicts at256 pages and rereads the exact original row',()=>{
 const f=fixture(258*128);
 for(let page=0;page<258;page++)assert.equal(f.record[page*128].id,'R'+page*128);
 assert.equal(f.api.metrics().cachedPages,256);assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
 const before=f.reads();assert.equal(f.record[0].id,'R0');assert.ok(f.reads()>before,'An evicted page must return through the native reader');
 assert.equal(f.api.metrics().cachedPages,256);assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
});
test('byte pressure evicts before256 pages and an oversized page is never retained',()=>{
 const f=fixture(6*128,{textBytes:16*1024});
 for(let page=0;page<6;page++)assert.equal(f.record[page*128].text.length,16*1024);
 assert.ok(f.api.metrics().cachedPages<6);assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
 const before=f.reads();assert.equal(f.record[0].text,'x'.repeat(16*1024));assert.ok(f.reads()>before);
 assert.ok(f.api.metrics().cachedPages<=256);assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
 const large=fixture(1,{textBytes:8*1024*1024+1});assert.equal(large.record[0].text.length,8*1024*1024+1);
 assert.equal(large.api.metrics().cachedPages,0);assert.equal(large.api.metrics().cachedBytes,0);
 const readAgain=large.reads();assert.equal(large.record[0].text.length,8*1024*1024+1);assert.ok(large.reads()>readAgain);
});
test('nested edits change only their page and keep native source bytes intact',()=>{
 const f=fixture();f.record[140].nested.notes.push('c');f.record[140].score=88;
 assert.equal(f.record[140].nested.notes.length,3);assert.equal(f.record[140].score,88);assert.equal(f.rows[140].score,40);assert.equal(f.rows[140].nested.notes.length,2);
 const projected=f.api.projectArray(f.record,ordinary);assert.deepEqual(Array.from(projected.pages,x=>x.index),[1]);assert.equal(projected.pages[0].rows[12].score,88);assert.equal(projected.count,512);assert.equal(projected.beforeCount,512);
 assert.deepEqual(ordinary(f.api.fromMarker(projected)),ordinary(f.record));
});
test('detached snapshots isolate later edits and preserve lazy source pages',()=>{
 const f=fixture();const clone=value=>f.api.isArray(value)||f.api.isObject(value)?f.api.clone(value,clone):ordinary(value);
 const before=clone(f.record);assert.equal(f.reads(),0);f.record[7].score=900;assert.equal(before[7].score,7);
 const second=clone(f.record);f.record[7].score=901;assert.equal(second[7].score,900);second[8].nested.approved=false;assert.equal(f.record[8].nested.approved,true);
 const detached=clone(f.record[10]);f.record[10].score=99;assert.equal(detached.score,10);
});
test('append, truncation and splice preserve native array behavior',()=>{
 const f=fixture(259);const expected=ordinary(f.rows);f.record.push({id:'NEW',nested:{notes:[]}});expected.push({id:'NEW',nested:{notes:[]}});
 assert.deepEqual(ordinary(f.record.splice(126,4,{id:'REPLACE'})),expected.splice(126,4,{id:'REPLACE'}));assert.deepEqual(ordinary(f.record),expected);
 f.record.length=129;expected.length=129;assert.deepEqual(ordinary(f.record),expected);
 const projected=f.api.projectArray(f.record,ordinary);assert.deepEqual(ordinary(f.api.fromMarker(projected)),expected);
});
test('sealed snapshots reject nested and array writes',()=>{
 const f=fixture();const row=f.record[0],nested=row.nested;f.api.seal(f.record);
 assert.throws(()=>{f.record[1]={id:'wrong'};},/sealed/);assert.throws(()=>{row.score=2;},/sealed/);assert.throws(()=>{nested.approved=false;},/sealed/);assert.throws(()=>{f.record[2].score=2;},/sealed/);
});
test('generation changes fail closed, including cache hits',()=>{
 const f=fixture();const row=f.record[0];assert.equal(row.score,0);f.api.configure({enabled:true,generation:'school-B',pageUrl:'https://school.local/__school_page725'});
 for(const read of [()=>f.record.length,()=>row.score,()=>f.api.projectArray(f.record)])assert.throws(read,e=>e.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');
});
test('malformed manifests and short page responses are rejected',()=>{
 const f=fixture();assert.equal(f.api.isMarker({...f.marker,count:384}),false);assert.equal(f.api.isMarker({...f.marker,extra:1}),false);assert.equal(f.api.isMarker({...f.marker,parts:['bad']}),false);
 f.api.configure({enabled:true,generation:'bad-page',pageUrl:'https://school.local/__school_page725',readPage:()=>JSON.stringify([{id:'x'}])});
 const data=f.api.fromMarker(f.marker);assert.throws(()=>data[0],e=>e.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');
});

test('explicit undefined and deleted slots retain distinct array semantics',()=>{const f=fixture();f.record[2]=undefined;delete f.record[3];assert.equal(2 in f.record,true);assert.equal(3 in f.record,false);assert.equal(Object.hasOwn(f.record,2),true);assert.equal(Object.hasOwn(f.record,3),false);assert.equal(f.record.filter(()=>true).length,511);});

test('sealing a dirty snapshot freezes newly inserted ordinary rows',()=>{const f=fixture();f.record[0]={id:'new',nested:{value:1}};f.api.seal(f.record);assert.equal(Object.isFrozen(f.record[0]),true);assert.equal(Object.isFrozen(f.record[0].nested),true);});

test('retained nested references detach when the parent field is replaced or deleted',()=>{
 const f=fixture(),row=f.record[0],old=row.nested,notes=old.notes;row.nested={approved:false,notes:['new']};
 assert.equal(old.approved,true);assert.deepEqual(ordinary(notes),['a','b']);old.approved=false;notes.push('old');assert.deepEqual(ordinary(row.nested),{approved:false,notes:['new']});
 const current=row.nested;delete row.nested;assert.deepEqual(ordinary(current),{approved:false,notes:['new']});assert.equal(row.nested,undefined);
});
test('assigning the same nested reference is a no-op and copied references retain mutation identity',()=>{
 const f=fixture(),first=f.record[0],other=f.record[1];const nested=first.nested;first.nested=nested;assert.equal(first.nested,nested);assert.deepEqual(ordinary(first.nested),{approved:true,notes:['a','b']});
 other.nested=nested;nested.approved=false;assert.equal(other.nested,nested);assert.equal(first.nested.approved,false);assert.equal(other.nested.approved,false);
});

test('truncating then expanding cannot resurrect removed native records',()=>{
 const f=fixture(),removed=f.record[140];f.record.length=129;f.record.length=512;assert.equal(f.record[140],undefined);assert.equal(140 in f.record,false);removed.score=999;assert.equal(f.record[140],undefined);
 const clone=value=>f.api.isArray(value)||f.api.isObject(value)?f.api.clone(value,clone):ordinary(value),copy=clone(f.record);assert.equal(copy[140],undefined);assert.equal(140 in copy,false);
 const projected=f.api.projectArray(f.record,ordinary);assert.equal(projected.pages.find(page=>page.index===1).rows[12],null);assert.equal(f.record[128].id,'R128');
});

test('large record pages reuse bounded windows during browsing and dirty-page serialization',()=>{
 const f=fixture(128,{textBytes:72*1024});
 const selected=f.record[2];
 for(let i=0;i<128;i++)assert.equal(f.record[i].id,'R'+i);
 assert.ok(f.reads()<=3,'Sequential access must not reopen a nine MiB page for each row');
 const forwardReads=f.reads();
 for(let i=127;i>=0;i--)assert.equal(f.record[i].id,'R'+i);
 assert.ok(f.reads()-forwardReads<=2,'Reverse scrolling must also reuse the same windows');
 selected.score=71;
 const projected=f.api.projectArray(f.record,ordinary);
 assert.equal(projected.pages.length,1);
 assert.equal(projected.pages[0].rows.length,128);
 assert.equal(projected.pages[0].rows[2].score,71);
 assert.equal(projected.pages[0].rows[127].text,f.rows[127].text);
 assert.equal(f.rows[2].score,2);
 assert.ok(f.api.metrics().cachedBytes<=8*1024*1024);
 assert.ok(f.reads()<=8,'A one-row edit must reuse windows while serializing its page');
});
