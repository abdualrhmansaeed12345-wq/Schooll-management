'use strict';
const fs=require('node:fs'),path=require('node:path');
const dest=process.argv[2];
fs.mkdirSync(dest,{recursive:true});
const raw=path.resolve(__dirname,'../../Resources/Raw'),html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const start=html.indexOf('function nextId(list){return window.SchoolRecordIds302.next(list||[])}',html.indexOf('window.v134NativeWorkbookStatus=function'));
const end=html.indexOf('function v134PrepareResults(w)',start);
if(start<0||end<start)throw Error('Could not locate workbook render and commit functions');
fs.copyFileSync(path.join(raw,'guardian-provision292.js'),path.join(dest,'contacts.js'));
fs.writeFileSync(path.join(dest,'staff.js'),html.slice(start,end));
fs.writeFileSync(path.join(dest,'index.html'),`<!DOCTYPE html><meta charset="utf-8">
<script src="contacts.js"></script><script src="staff.js"></script><script>
const db={staff:[],teachers:[],users:[],students:Array.from({length:8000},(_,i)=>({id:'S'+i}))};
const D=()=>db,$=()=>null,save=()=>{},norm=v=>String(v||'').trim().toLowerCase();
let message='';const say=value=>{message=value};
window.SchoolRecordIds302={next:rows=>rows.length+1};
function run(records){v134PrepareStaff({sheets:[{name:'معلمون',rows:records}]});v134CommitStaffImport();}
function check(condition,label){if(!condition)throw Error(label);}
(async()=>{
 let result;
 try{
  const headers=['name','emergency phone','phone','employee no'];
  run([headers,['A','777111222','777000333','E1'],['B','777111222','٠٠٠','E2']]);
  check(db.staff.length===2&&db.teachers.length===2&&db.staff[1].phone==='','wrong contact or mirror');
  run([headers,['A','','','E1'],['B','','+967777000333','E2']]);
  check(/الصف 3/.test(message)&&db.staff[1].phone==='','duplicate preflight');
  run([headers,['A','','','E1'],['B','','777222333','E2']]);
  check(db.staff.length===2&&db.staff[0].phone==='777000333'&&db.teachers.length===2&&db.teachers[1].phone==='777222333','retry');
  result='PASS staff contact import, rejected row and corrected retry with 8000 student records; mirrors=2';
 }catch(error){result='FAIL '+error.message}
 document.body.textContent=result;await fetch('/result',{method:'POST',body:result});
})();
</script><body></body>`.replace('<script>\nconst db','<body><script>\nconst db'));
