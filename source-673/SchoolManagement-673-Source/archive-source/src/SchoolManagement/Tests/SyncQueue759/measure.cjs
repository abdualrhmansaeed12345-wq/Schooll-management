'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const raw=process.env.SCHOOL_MEASURE_RAW||path.resolve(__dirname,'../../Resources/Raw');
const D=global.SchoolDelta250=require(path.join(raw,'operation-delta250.js'));
const A=require(path.join(raw,'sync-ack317.js'));
const c={document:{readyState:'loading',addEventListener(){}},currentUser:{id:'A',role:'admin'}};c.window=c;
vm.runInNewContext(fs.readFileSync(path.join(raw,'year-registration292.js'),'utf8'),c);
const list=(length,f)=>Array.from({length},(_,i)=>f(i));
const db={years:[{id:'Y1',historical:true,archived:true},{id:'Y2'}],settings:{academicYearId:'Y2'},classes:[{id:'C',gradeOrder:1,nextClassId:'N'}],
students:list(2400,i=>({id:String(i),status:'historical',historicalOnly:true})),
enrollments:list(2400,i=>({id:'e'+i,yearId:'Y1',studentId:String(i),classId:'C',historical:true})),
academicHistory:list(2400,i=>({id:'a'+i,yearId:'Y1',studentId:String(i),classId:i%7?'C':'D',imported:true,historicalImport452:1}))};
const groups=list(16,i=>({kind:'data',operationIds:['op'+i],changes:[{path:['students',{id:String(i)},'name'],beforeExists:false,afterExists:true,after:'test'+i}]}));
const base={...db,entries:list(12500,i=>({id:i,amount:i,description:'a'.repeat(180)+i}))};
const profile=(name,fn)=>{const start=performance.now(),out=fn(),ms=performance.now()-start;console.log(JSON.stringify({name,ms:Math.round(ms*10)/10,hash:createHash('sha256').update(JSON.stringify(out)).digest('hex')}));return out;};
const scope=profile('registration',()=>c.SchoolYearRegistration292.studentScope(db));assert.equal(scope.unregistered.length,2057);
const predicted=profile('journal',()=>A.predictAccepted327(base,groups,1,null));
assert.equal(predicted.students[15].name,'test15');assert.equal(base.students[15].name,undefined);
