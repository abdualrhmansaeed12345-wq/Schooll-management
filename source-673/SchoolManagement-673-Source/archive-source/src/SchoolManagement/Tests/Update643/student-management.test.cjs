'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),C=require(raw+'/student-management292-core.js'),P=require(raw+'/student-registration-search-core.js');
test('10,000 students with canonical guardian links are repaired with bounded link reads and no mutation',()=>{
 const count=10000,students=[],guardians=[],studentGuardians292=[];let reads=0;
 for(let i=1;i<=count;i++){students.push({id:i,guardianId:i,guardianName:'Guardian '+i,guardianPhone:'123'});guardians.push({id:i,name:'Guardian '+i,phone:'123'});studentGuardians292.push(new Proxy({id:'L'+i,studentId:i,guardianId:i,isPrimary:true,active:true},{get(t,k,r){if(k==='studentId')reads++;return Reflect.get(t,k,r);}}));}
 const db={students,guardians,studentGuardians292,guardianLinks:[],v12:{}},result=C.repairGuardianRelations(db,{id:'QA'});
 assert.equal(result.changed,false);assert.equal(db.studentGuardians292.length,count);assert(reads<=4*count,'linear link reads: '+reads);assert.equal(db.v12.guardianLinkRepairs292,undefined);
});
test('duplicate, orphan and legacy links retain audit, primary selection, permissions and records',()=>{
 const db={students:[{id:1,guardianId:2},{id:2,guardianId:99}],guardians:[{id:1,name:'One'},{id:2,name:'Two'}],studentGuardians292:[{id:'A',studentId:1,guardianId:1,isPrimary:true,canReceive:false},{id:'B',studentId:1,guardianId:1,canReceive:true},{id:'ORPHAN',studentId:2,guardianId:99}],guardianLinks:[{id:'OLD',studentId:1,guardianId:2}],v12:{}};
 const r=C.repairGuardianRelations(db,{id:'QA'});assert.equal(r.changed,true);assert.equal(r.archived,3);assert.equal(r.merged,1);assert.equal(r.created,1);assert.equal(db.studentGuardians292.length,4);assert.equal(db.studentGuardians292[0].canReceive,true);assert.equal(db.studentGuardians292[0].isPrimary,false);assert.equal(db.studentGuardians292[3].isPrimary,true);assert.equal(db.students[0].guardianId,'2');assert.equal(db.students[1].guardianId,'');assert.equal(db.v12.guardianLinkRepairs292.length,1);assert.equal(C.repairGuardianRelations(db,{id:'QA'}).changed,false);
});
test('registration picker indexes selected ID and class without changing order or search',()=>{
 const items=[{id:'1',name:'أحمد علي',classId:'A'},{id:'1',name:'محمد علي',classId:'B'},{id:'3',name:'أحمد سالم',classId:'A'}];
 const index=P.create(items);assert.equal(index.find('',{studentId:'1'})[0].name,'أحمد علي');assert.deepEqual(index.find('',{classId:'A',limit:1}).map(x=>x.id),['1']);assert.deepEqual(index.find('احمد',{classId:'A'}).map(x=>x.id),['1','3']);
});
test('search cache never reuses documents from another visible student set or workspace',()=>{
 const src=fs.readFileSync(raw+'/student-management292.js','utf8'),start=src.indexOf('function searchIndex()'),end=src.indexOf('function filtered()',start),data={visible:[{id:'A',updatedAt:'same'}]},user={id:'USER'},box={D:()=>data,U:()=>user,yearId:()=>1,rows:()=>[],index:null,indexKey:'',indexDb643:null,indexUser643:null,C:{visibleStudents:d=>d.visible,createSearchIndex:(d,students)=>students.map(s=>s.id)}};
 vm.runInNewContext(src.slice(start,end),box);assert.equal(box.searchIndex()[0],'A');data.visible=[{id:'B',updatedAt:'same'}];assert.equal(box.searchIndex()[0],'B');
});
