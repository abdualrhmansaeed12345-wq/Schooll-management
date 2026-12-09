'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const A=require('../../Resources/Raw/academic-core.js'),D=require('../../Resources/Raw/operation-delta250.js'),B=require('../../Resources/Raw/operation-batch305.js');
const source=fs.readFileSync(path.resolve(__dirname,'../../ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-metadata.js'),'utf8');
const start=source.indexOf('function yearDeletion674('),end=source.indexOf('function validate(x,lifecycle349',start);
const ctx={root:{SchoolAcademicCore:A},D,rows:A.rows,same:A.same,manager:(actor)=>{if(actor.role!=='admin')throw Error('manager required');}};
vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
const actor={id:'ADMIN674',role:'admin'};
const fixture=()=>({settings:{academicYearId:'Y1',academicBoundariesVersion:1},years:[{id:'Y1',active:true},{id:'Y2',active:false}],deletedYears:[],students:[],enrollments:[],v12:{}});
function verify(before,after,user=actor){return ctx.yearDeletion674({before,after,actor:user,changes:D.diff(before,after)});}
function remove(before){const after=structuredClone(before);A.deleteYear(after,'Y2',actor);return after;}
test('empty year deletion and tombstone pass together without losing current year',()=>{
 const before=fixture();A.init(before);const after=remove(before);assert.deepEqual(after.years,before.years.slice(0,1));assert.equal(after.deletedYears[0].id,'Y2');verify(before,after);
 const packets=B.batches(D.diff(before,after),after,1);assert(packets.some(g=>g.some(c=>c.path[0]==='years')&&g.some(c=>c.path[0]==='deletedYears')));
});
test('missing or forged tombstone is rejected',()=>{
 const before=fixture(),after=structuredClone(before);after.years.pop();assert.throws(()=>verify(before,after),/سجل حذف/);
 after.deletedYears.push({id:'Y2',deletedBy:'OTHER',deletedAt:new Date().toISOString()});assert.throws(()=>verify(before,after),/هوية/);
});
test('historical references and non-admin deletion are refused',()=>{
 for(const table of ['grades','enrollments','invoices','staffYears']){const before=fixture();before[table]=[{id:'R',yearId:'Y2'}];assert.throws(()=>remove(before),/لا يمكن حذف/);}
 const before=fixture();before.v12.registrationRequests=[{id:'R',previousYearId:'Y2'}];assert.throws(()=>remove(before),/لا يمكن حذف/);
 const locked=fixture();locked.years[1].closed=true;assert.throws(()=>remove(locked),/لا يمكن حذف/);
 const plain=fixture();const after=remove(plain);assert.throws(()=>verify(plain,after,{id:'OTHER',role:'teacher'}),/manager/);
});
