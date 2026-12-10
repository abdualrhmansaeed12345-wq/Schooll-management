'use strict';
const crypto=require('node:crypto');
const {fixture,copy}=require('../Inventory495/harness.cjs');
const Decision=require('../../Resources/Raw/request-decision406-core.js'),Data=require('../../Resources/Raw/data-requests.js'),Portal=require('../../Resources/Raw/portal-core.js');
const Delta=require('../../Resources/Raw/operation-delta250.js'),Batch=require('../../Resources/Raw/operation-batch305.js');
function file(kind,mime,bytes,ext){
 const body=Buffer.from(bytes),proofId='PROOF-'+crypto.createHash('sha256').update(body).digest('hex');
 return {kind,mime,proofId,name:kind+'.'+ext,proofData:'data:'+mime+';base64,'+body.toString('base64')};
}
const photo=file('studentPhoto','image/png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'),'png'),birth=file('birthCertificate','application/pdf','%PDF-1.4 synthetic','pdf'),parentId=file('guardianId','application/pdf','%PDF-1.4 synthetic guardian','pdf');
function scenario({field='attachments',large=false,closed=false,mismatch=false}={}){
 const {db,actor}=fixture();
 const pupil=db.students[0];pupil.guardianId='G717';pupil.phone='777777771';
 db.guardians=[{id:'G717',name:'ولي الطالب',active:true}];
 db.users.push({id:'P717',role:'parent',active:true,username:'p717',guardianId:'G717'});
 const id='REQUEST717',r={id,kind:'data',yearId:db.settings.academicYearId,targetType:'student',targetId:pupil.id,studentId:pupil.id,userId:'P717',fieldCode:field,status:'pending',attachments:[photo,birth,parentId].map(({proofId,name,kind})=>({proofId,name,kind}))};
 if(field==='fullAddress')r.addressValues={country:'بلد توثيق',governorate:'محافظة توثيق',district:'مديرية توثيق',subdistrict:'مركز توثيق',residence:'حي المدرسة',street:'شارع المدرسة',address:'العنوان الرسمي'};
 if(field==='surname')r.requestedValue='المدرسي';
 if(field==='phone'){r.previousValue=pupil.phone;r.requestedValue='777777779';}
 db.v12.dataChangeRequests=[r];db.v12.tenant={...db.v12.tenant,schoolId:db.settings.schoolCode};
 if(large){const pad='x'.repeat(7000);for(let n=0;n<340;n++)db.users.push({id:'U717-'+n,role:'teacher',active:true,username:'t717-'+n,permissions:{history:pad}});}
 const before=copy(db),plan=Decision.prepare(db,actor,'data',id,true,{admin:()=>true,portal:Portal,data:Data});Decision.apply(db,plan);
 if(closed)before.years.find(y=>String(y.id)===String(before.settings.academicYearId)).closed=true;
 if(mismatch)before.students[0].guardianId='another-guardian';
 return {before,db,id,pupil,actor,changes:Delta.diff(before,db).filter(c=>c.path[0]!=='years'&&c.path.at(-1)!=='guardianId'),decision:plan.request};
}
function cases(){
 return ['attachments','old-request-only','phone','fullAddress','wrong-guardian','closed-year'].map((mode,i)=>{
  const {before,db,changes}=scenario({field:['phone','fullAddress'].includes(mode)?mode:'attachments',large:mode==='attachments',closed:mode==='closed-year',mismatch:mode==='wrong-guardian'});
  const selected=mode==='old-request-only'?changes.filter(c=>c.path[0]==='v12'):changes,groups=Batch.batches(selected,db);
  const operations=groups.map((group,j)=>{const payload={changes:group},wire=JSON.stringify(payload);return {operationId:'OP-APPROVAL717-'+i+'-'+j,entityType:'v12',entityId:'dataChangeRequests',action:'Update',baseRevision:0,createdAt:'2026-12-04T00:00:00Z',payload,payloadJson:wire,payloadHash:crypto.createHash('sha256').update(wire).digest('hex')};});
  return {name:'student-doc-'+mode,accepted:!['closed-year','wrong-guardian'].includes(mode),operations,verifyTables:[['v12','dataChangeRequests'],['students']],input:{before,after:Delta.apply(before,changes),changes:selected}};
 });
}
module.exports={scenario,photo,birth,parentId,cases,Delta,Batch};
if(require.main===module)require('node:fs').writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:cases()}));
