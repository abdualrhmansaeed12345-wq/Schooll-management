'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const Q=require('../Sync445/year-fixture.cjs'), Certificate=require('../../Resources/Raw/certificate-core.js');
const ui=fs.readFileSync(require.resolve('../../Resources/Raw/student-management292.js'),'utf8');
const overview=ui.split('\n').find(line=>line.includes("if (tab === 'overview')"));
test('student overview uses selected year certificate percentage and leaves absent result blank',()=>{
 const db=Q.fixture(), student=db.students.find(x=>x.id==='S1');
 let selected=1;
 const c=vm.createContext({w:{SchoolCertificateCore:Certificate},D:()=>db,yearId:()=>selected,rows:()=>[],metricCard:(label,value)=>label+': '+value,profileOperation:()=>false,tab:'overview',student,klass:{id:'C1'},esc:String,financial:false,dataList:()=>'',enrollment:null,yearName:()=>'',branch:null,guardian:null,name:()=>'',C:{attachmentState:()=>({}),studentNumber:()=>'',statusLabel:()=>''}});
 const render=()=>vm.runInContext('(function(){'+overview+'})()',c);
 assert.match(render(),/المعدل السنوي: 84\.4%/);
 selected=2;c.klass=null;assert.match(render(),/المعدل السنوي: —/);
 selected=1;db.settings.academicYearId=2;c.klass={id:'C1'};assert.match(render(),/المعدل السنوي: 84\.4%/);
});
