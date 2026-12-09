'use strict';
const fs=require('node:fs');
const {base,request,H,D}=require('../Regression452/HistoricalBackend/fixtures.cjs');
const cases=[];
for(const second of [false,true]){
 let db=base();
 db.settings.schoolCode=db.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 db.v12.accounts=[{id:'QA693ACCOUNT',name:'Synthetic section account',level:5,active:true}];
 db.users[0].username='registrationadmin510';
 for(const gender of ['boys','girls'])db.classes.push({id:gender,name:'الصف الرابع',gradeOrder:4,section:'أ',yearId:'Y2026',active:true,gender,branchId:'BR-'+gender});
 for(let term=1;term<=(second?2:1);term++){
  const r=request(db,{commandId:'HIST452-NETWORK693-'+term,term:term===1?'الفصل الأول':'الفصل الثاني',names:['Synthetic boy one family']});
  r.sheets[0].templateClassId='boys';r.sheets[0].chartAccountId='QA693ACCOUNT';
  const girls=structuredClone(r.sheets[0]);girls.templateClassId='girls';girls.name='ورقة البنات';girls.students[0].name='Synthetic girl two family';r.sheets.push(girls);
  const after=H.prepare(db,db.users[0],r).after;
  if(term===(second?2:1))cases.push({name:'both buildings semester '+term,accepted:true,input:{before:db,after,changes:D.diff(db,after)},verifyTables:['classes','enrollments','grades','historicalResultImports','academicHistory','invoices'].map(k=>[k])});
  db=after;
 }
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
