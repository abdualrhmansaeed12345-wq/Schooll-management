'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const S=process.env.SCHOOL520_SOURCE||path.resolve(__dirname,'../..'),raw=path.join(S,'Resources/Raw');
const F=require(path.join(S,'Tests/Transport509/fixture.cjs')),D=require(path.join(raw,'operation-delta250.js')),bundle=require(path.join(raw,'local-business-rules512.js')),core=require(path.join(raw,'local-validation512-core.js')).create({delta:D,rules:bundle});
const copy=structuredClone;
function baseline(){return{settings:{schoolCode:'SCH-SYNTHETIC520',academicYearId:'Y520'},users:[{id:'ADMIN',username:'admin',name:'Synthetic manager520',role:'admin',isFullAdmin:true,active:true}],years:[{id:'Y520',name:'2026-2027',start:'2026-08-01',end:'2027-07-31',status:'active',active:true}],v12:{}};}
function initialize(d){const text=fs.readFileSync(path.join(raw,'index.html'),'utf8'),start=text.indexOf('function schoolV6SeedGeography(){'),end=text.indexOf("schoolV6Array('uzlas');",start);assert(start>0&&end>start);const code=text.slice(start,text.indexOf('}',end)+1);vm.runInNewContext(code+';schoolV6SeedGeography();',{schoolV6Array:key=>(d[key]??=[])});return JSON.parse(JSON.stringify(d));}
function checks(b,a,actor=b.users[0]){const changes=D.diff(b,a),next=D.apply(b,changes);assert.equal(core.assertTransition(b,a,actor).ok,true);F.ctx.SchoolNativeApi337.validate({before:b,after:next,actor,changes});}
test('bootstrap520 exact first-open geography from actual UI saves locally and passes shared server rules',()=>{const b=baseline(),a=initialize(copy(b));assert.equal(a.countries[0].dialCode,'967');assert.equal(a.governorates.length,22);assert.equal(a.directorates.length,21);checks(b,a);assert.deepEqual(b,baseline());});
test('bootstrap520 source-proven governorates and directorates accept exact twenty-record packet boundaries',()=>{
 let before=baseline();const target=initialize(copy(before));
 for(const table of ['countries','governorates','directorates'])for(let offset=0;offset<target[table].length;offset+=20){const after=copy(before);after[table]=(after[table]||[]).concat(target[table].slice(offset,offset+20));checks(before,after);before=after;}
});
test('bootstrap520 canonical second initializer alias remains accepted once without duplicate identities',()=>{const b=initialize(baseline()),a=copy(b);a.governorates.push({id:23,countryId:1,name:'سقطرى',code:'YE32',active:true});checks(b,a);});
test('bootstrap520 empty purchases lesson plans and extension arrays produce no phantom business entries',()=>{const b=baseline(),a=copy(b);a.bookPurchases=[];a.lessonPlans=[];a.v12.dataChangeRequests=[];a.v12.leaveRequests=[];checks(b,a);assert.equal(a.bookPurchases.length,0);assert.equal(a.lessonPlans.length,0);});
for(const kind of ['extra-country-field','unknown-country','wrong-parent','duplicate-name','old-edit','nonempty-school','branch-manager','driver'])test('bootstrap520 no default-seed exemption for '+kind,()=>{
 const b=baseline();let a=initialize(copy(b)),actor=b.users[0];
 if(kind==='extra-country-field')a.countries[0].privilege=true;
 if(kind==='unknown-country')a.countries[0].name='Unknown synthetic country';
 if(kind==='wrong-parent')a.directorates[0].governorateId=4;
 if(kind==='duplicate-name')a.governorates.push({...a.governorates[0],id:555});
 if(kind==='old-edit'){Object.assign(b,initialize(copy(b)));a=copy(b);a.governorates[0].name='Changed historical place';}
 if(kind==='nonempty-school'){b.students=[{id:'EXISTING520',name:'Existing synthetic pupil',active:true}];a.students=copy(b.students);}
 if(kind==='branch-manager'){actor={...actor,isFullAdmin:false,role:'manager',branchId:'BR520'};b.users=[actor];a.users=copy(b.users);}
 if(kind==='driver'){actor={...actor,isFullAdmin:false,role:'driver',staffId:'D520'};b.users=[actor];a.users=copy(b.users);}
 assert.throws(()=>checks(b,a,actor));
});
test('bootstrap520 a forged absent empty array cannot erase stored business records',()=>{const b=baseline();b.bookPurchases=[{id:'KEEP520',total:40}];const a=copy(b);a.bookPurchases=[];assert.throws(()=>checks(b,a));});
module.exports={baseline,initialize};
