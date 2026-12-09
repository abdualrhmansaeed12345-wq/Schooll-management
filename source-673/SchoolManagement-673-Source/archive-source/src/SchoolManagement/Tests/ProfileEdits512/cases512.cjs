'use strict';
// Only synthetic fixtures. Accepted cases come from the real form and exact
// index persistence/audit/usage chain, then use its original emitted delta.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {root,harness,fixture,copy,F,addIssuedBook512,addLegacyAttendance512}=require('./fixture.cjs');
const fields=(h,values)=>{for(const [id,value]of Object.entries(values))h.document.getElementById(id).value=value;};
const protectedTables=['invoices','financialVouchers','payments','grades','monthlyAssessments','academicHistory','yearSnapshots'];
async function cases(){
 const result=[];
 async function student(name,patch,setup=()=>{}){const data=fixture();setup(data);const h=harness({data,originalPersist:true}),before=copy(data);h.openStudent();fields(h,patch);await h.submitStudent();if(h.writes.length!==1)throw Error(name+': '+JSON.stringify(h.events.map(x=>x.slice(0,2))));const after=h.writes[0];result.push({name,accepted:true,entityType:'students',entityId:'S1',expected:[{collection:'students',id:'S1',field:'name',value:after.students[0].name},{collection:'students',id:'S1',field:'phone',value:after.students[0].phone??null}],protectedTables:[...protectedTables,...['bookDistributions','attendance'].filter(key=>data[key]?.length)],input:{before,after,actor:copy(before.users[0]),changes:F.D.diff(before,after),compactValidation350:true}});}
 async function staff(name,patch,setup=()=>{}){const data=fixture();setup(data);const h=harness({data,originalPersist:true}),before=copy(data);h.openStaff();fields(h,patch);if(!await h.saveStaff()||h.writes.length!==1)throw Error(name+': '+JSON.stringify(h.events.map(x=>x.slice(0,2))));const after=h.writes[0];result.push({name,accepted:true,entityType:'staff',entityId:'STAFF509',expected:[{collection:'staff',id:'STAFF509',field:'type',value:after.staff[0].type},{collection:'staff',id:'STAFF509',field:'jobTitle',value:after.staff[0].jobTitle},{collection:'teachers',id:'STAFF509',field:'jobTitle',value:after.staff[0].jobTitle}],protectedTables,input:{before,after,actor:copy(before.users[0]),changes:F.D.diff(before,after),compactValidation350:true}});}
 await student('student rename retains financial, issued books, attendance and approved grade originals',{sm292FullName:'Synthetic corrected pupil512'},d=>{addIssuedBook512(d);addLegacyAttendance512(d);});
 await student('student phone edit retains same stable identity',{sm292Phone:'000512'});
 await student('student profile with legacy female encoding',{sm292FullName:'Synthetic corrected girl512'},d=>{d.settings.schoolProfile={educationGender:'girls'};d.students[0].gender='female';d.students[0].sex='female';});
 await student('student birth date correction',{sm292Birth:'2011-02-03'});
 await staff('staff name and profession with legacy teacher type',{staffName:'Synthetic corrected employee512',staffSpecialty:'Synthetic revised profession512'},d=>{d.staff[0].type='teacher';d.teachers[0].type='teacher';});
 await staff('staff profession with legacy Arabic type',{staffSpecialty:'Synthetic revised Arabic profession512'},d=>{d.staff[0].type='مدرس';d.teachers[0].type='مدرس';});
 await staff('staff salary profile remains separate from posted salary history',{staffSalary:'1200'});
 await staff('staff inactive location retained during profile edit',{staffPhone:'000512'},d=>{Object.assign(d.staff[0],{countryId:'OLD-COUNTRY512',country:'Synthetic retained country'});d.countries=[{id:'OLD-COUNTRY512',name:'Synthetic retained country',active:false}];});
 for(const [name,patch]of [['posted invoice identity tampering',d=>d.invoices[0].studentName='Synthetic rewritten history512'],['approved grade name tampering',d=>d.grades[0].studentName='Synthetic rewritten history512'],['staff type still requires valid academic dependencies',d=>d.staff[0].type='سائق'],['mixed student profile and unbalanced ledger',d=>{d.students[0].phone='000512';d.v12.journalLines[0].debit=Number(d.v12.journalLines[0].debit||0)+1;}]]){const h=harness({originalPersist:true}),before=copy(h.data),after=copy(before);patch(after);result.push({name,accepted:false,entityType:'staff',entityId:'STAFF509',input:{before,after,actor:copy(before.users[0]),changes:F.D.diff(before,after),compactValidation350:true}});}
 const paths=['Resources/Raw/v60-system.js','Resources/Raw/staff-record-form.js','Resources/Raw/student-management292-core.js','Resources/Raw/student-management292.js','Resources/Raw/student-consistency.js','Tests/ProfileEdits512/persist-source512.json','Tests/ProfileEdits512/fixture.cjs','Tests/ProfileEdits512/cases512.cjs'];
 const sourceFiles=paths.map(file=>({path:file,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')}));
 return{format:'synthetic-profile-native512',syntheticOnly:true,sourceFiles,caseCounts:{accepted:result.filter(x=>x.accepted).length,rejected:result.filter(x=>!x.accepted).length},cases:result};
}
module.exports={cases};
if(require.main===module)cases().then(data=>{const json=JSON.stringify(data);if(process.argv[2])fs.writeFileSync(process.argv[2],json);else process.stdout.write(json);}).catch(error=>{console.error(error);process.exitCode=1;});
