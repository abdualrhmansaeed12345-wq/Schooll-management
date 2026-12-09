'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),R=require(raw+'/online-registration-core.js');
test('projected fees scan once for books; preserve optional uniform and distinct book lines',()=>{
 const entries=[{id:'legacy',name:'رسوم الكتب',amount:500},{id:'book',name:'كتاب الرياضيات',bookId:'B',amount:300,optional:true},{id:'uniform',name:'الزي المدرسي',serviceCode:'uniform571:U',amount:200},{id:'fee',name:'رسوم التسجيل',amount:100}];
 let scans=0;const projected=new Proxy(entries,{get(t,k,r){if(k==='some')scans++;return Reflect.get(t,k,r);}});
 const db={v12:{registrationFeeCatalog:{Y:{C:projected}}}};const result=R.registrationFees(db,{yearId:'Y'},'C');
 assert.equal(scans,1);assert.deepEqual(result.map(f=>[f.id,f.amount,f.optional]),[['book',300,true],['uniform',200,true],['fee',100,false]]);assert.equal(entries[2].optional,undefined);
});
test('review search uses a bounded, first-match name lookup scoped to a single render',()=>{
 const src=fs.readFileSync(raw+'/online-registration-ui275.js','utf8'),start=src.indexOf('function reviewStudentNames646('),end=src.indexOf('function showAdmin(',start);
 const pupils=Array.from({length:10000},(_,i)=>({id:'S'+i,name:'Student '+i}));let reads=0;
 const database={students:new Proxy(pupils,{get(t,k,r){if(/^\d+$/.test(String(k)))reads++;return Reflect.get(t,k,r);}})};
 const box={name:x=>x.fullName||x.name||x.id||''};vm.runInNewContext(src.slice(start,end),box);
 const lookup=box.reviewStudentNames646(database,[{studentId:'S9999'},{studentId:'S1'}]);
 assert.equal(lookup('S9999'),'Student 9999');assert.equal(lookup('S1'),'Student 1');assert.equal(reads,10000);
});
test('debounced search owns its exact page and workspace before rendering',()=>{
 const src=fs.readFileSync(raw+'/online-registration-ui275.js','utf8');
 const start=src.indexOf('let searchTimer;'),end=src.indexOf('\n',start);const code=src.slice(start,end);
 let field,callback,listener,renders=0,live=true,kind='registration';
 const doc={addEventListener:(n,f)=>listener=f,getElementById:()=>field,querySelector:()=>({dataset:{kind}})};
 const box={d:doc,state:{},actionContext477:()=>({current:()=>live}),clearTimeout(){},setTimeout:f=>{callback=f;return 1;},showAdmin:()=>renders++};
 vm.runInNewContext(code,box);
 field={id:'or275Search',value:'Student',selectionStart:2,focus(){},setSelectionRange(){}};
 listener({target:field});callback();assert.equal(renders,1);
 listener({target:field});field=null;callback();assert.equal(renders,1);
 field={id:'or275Search',value:'Another'};listener({target:field});live=false;callback();assert.equal(renders,1);
});
