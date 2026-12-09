(function(root){'use strict';
const D=root.SchoolDelta250,E=root.SchoolErpCore,rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x));
function batch443(changed,old,after,actor,work){
 // Replay one original, uniform Cartesian delivery through the SAME core.
 // Legacy IDs, returns, gifts, partial matrices and mixed clocks stay below.
 if(changed.length<2)return null;
 const first=changed[0][1],stamp=first.decisionAt392,fields=['yearId','classId','warehouseId','updatedBy','decisionAt392','updatedAt'];
 if(typeof stamp!=='string'||stamp!==first.updatedAt||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(stamp)||!Number.isFinite(Date.parse(stamp))||new Date(stamp).toISOString()!==stamp||!rows(after,'years').some(y=>same(y.id,first.yearId)))return null;
 const students=new Map(),books=new Map(),pairs=new Set();
 for(const [id,row]of changed){
  if(old.has(id)||row.received!==true||row.updatedBy!==actor.id||row.freeDelivery===true||row.freeReason||Object.keys(row).some(k=>k.startsWith('gift'))||fields.some(k=>row[k]!==first[k])||id.length>200||!/^(?:[A-Za-z0-9_-]|%[0-9A-F]{2})+$/.test(id)||id!=='BOOK-'+row.yearId+'-'+row.classId+'-'+row.studentId+'-'+row.bookId)return null;
  const sid=String(row.studentId),bid=String(row.bookId),pair=JSON.stringify([sid,bid]);
  if(students.has(sid)&&students.get(sid)!==row.studentId||books.has(bid)&&books.get(bid)!==row.bookId||pairs.has(pair))return null;
  students.set(sid,row.studentId);books.set(bid,row.bookId);pairs.add(pair);
 }
 if(pairs.size!==students.size*books.size)return null;
 if(rows(work,'bookDistributions').some(row=>same(row.yearId,first.yearId)&&same(row.classId,first.classId)&&pairs.has(JSON.stringify([String(row.studentId),String(row.bookId)]))))return null;
 work.settings.academicYearId=first.yearId;
 const RealDate=root.Date;let result;
 try{
  root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};
  result=E.distributeBatch(work,actor,{classId:first.classId,studentIds:[...students.values()],bookIds:[...books.values()],warehouseId:first.warehouseId,received:true});
 }finally{root.Date=RealDate;}
 if(result.changedCount!==changed.length||result.records.length!==changed.length)throw Error('دفعة توزيع الكتب لا تطابق صفوف التسليم الأصلية.');
 return new Map(result.records.map(row=>[String(row.id),row]));
}
function replay392({before,after,actor,changes}){
 if(!changes.some(c=>c.path?.[0]==='bookDistributions'))return {entries:[],lines:[]};
 const old=new Map(rows(before,'bookDistributions').map(r=>[String(r.id),r])),next=new Map(rows(after,'bookDistributions').map(r=>[String(r.id),r]));
 if(next.size!==rows(after,'bookDistributions').length)throw Error('معرف توزيع الكتاب مكرر.');
 const work={...after,settings:{...after.settings},v12:{...after.v12,journalEntries:copy(rows(before.v12,'journalEntries')),journalLines:copy(rows(before.v12,'journalLines'))},bookDistributions:copy(rows(before,'bookDistributions'))};
 for(const [id,value]of old)if(!next.has(id))throw Error('لا تحذف سجل توزيع الكتاب التاريخي؛ استخدم إجراء الاسترجاع المتحقق.');
 const changed=[...next].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).filter(([id,value])=>!D.equal(old.get(id),value)),batched=batch443(changed,old,after,actor,work);
 for(const [id,value]of changed){
  // Historic distribution IDs include numeric SQLite IDs. Replay below still
  // proves the immutable pupil/book/year pair, actor, entitlement and stock.
  if(id.length>200||!/^(?:[A-Za-z0-9_-]|%[0-9A-F]{2})+$/.test(id)||typeof value.received!=='boolean'||!same(value.updatedBy,actor.id)||!Number.isFinite(Date.parse(value.updatedAt)))throw Error('منفذ أو هوية توزيع الكتاب غير صالح.');
  if(!rows(after,'years').some(y=>same(y.id,value.yearId)))throw Error('سنة توزيع الكتاب غير موجودة.');
  work.settings.academicYearId=value.yearId;
  const RealDate=root.Date,stamp=value.decisionAt392||value.updatedAt;
  if(!Number.isFinite(Date.parse(stamp))||value.freeDelivery===true&&!value.decisionAt392)throw Error('وقت قرار التسليم المجاني مفقود أو غير صالح.');
  let expected;if(batched)expected=batched.get(id);else try{
   root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};
   expected=E.distribute(work,actor,{id:value.id,classId:value.classId,studentId:value.studentId,bookId:value.bookId,warehouseId:value.warehouseId,received:value.received,freeDelivery:value.freeDelivery===true,freeReason:value.freeReason});
  }finally{root.Date=RealDate;}
  // The core itself checks entitlement, stock, count locks, warehouse rights,
  // immutable pair IDs and year locks. Compare every field, including history.
  const journalKey=value.received?'giftJournalId392':'giftReturnJournalId392';
  if(expected[journalKey]&&expected[journalKey]!==old.get(id)?.[journalKey]){
   const journal=work.v12.journalEntries.find(j=>same(j.id,expected[journalKey])),actual=rows(after.v12,'journalEntries').filter(j=>j.sourceType===journal.sourceType&&same(j.sourceId,journal.sourceId));
   if(actual.length!==1||!same(actual[0].id,value[journalKey]))throw Error('سند الكتاب المجاني بلا قيد مرتبط متحقق.');
   const strip=(row,keys)=>Object.fromEntries(Object.entries(row).filter(([key])=>!keys.includes(key)));
   if(!D.equal(strip(journal,['id']),strip(actual[0],['id'])))throw Error('قيد الكتاب المجاني لا يطابق التكلفة والمنفذ والتاريخ: '+[...new Set([...Object.keys(journal),...Object.keys(actual[0])])].filter(k=>k!=='id'&&!D.equal(journal[k],actual[0][k])).join(','));
   const lines=work.v12.journalLines.filter(l=>same(l.journalId,journal.id)),actualLines=rows(after.v12,'journalLines').filter(l=>same(l.journalId,actual[0].id));
   if(!D.equal(lines.map(l=>strip(l,['id','journalId'])),actualLines.map(l=>strip(l,['id','journalId']))))throw Error('سطور قيد الكتاب المجاني لا تطابق تكلفة المخزون.');
   expected[journalKey]=value[journalKey];
  }
  if(!value.decisionAt392)delete expected.decisionAt392;
  const businessRow=r=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='updatedAt'));
  if(!D.equal(businessRow(expected),businessRow(value)))throw Error('توزيع الكتاب لا يطابق الطالب والفاتورة والمخزون والمنفذ.');
 }
 const oldJournalIds=new Set(rows(before.v12,'journalEntries').map(j=>String(j.id))),entries=work.v12.journalEntries.filter(j=>!oldJournalIds.has(String(j.id))),ids=new Set(entries.map(j=>String(j.id)));
 return {entries,lines:work.v12.journalLines.filter(l=>ids.has(String(l.journalId)))};
}
// This planner runs only after the original stock/entitlement replay succeeds.
// A retry or another book from the same pupil/batch updates the same notice.
function deliveryNotices451(input){
 const {before,after,actor,changes}=input;if(!changes.some(c=>c.path?.[0]==='bookDistributions'))return [];
 const C=root.SchoolPortalCore,R=root.SchoolRolePermissions292Core,old=new Map(rows(before,'bookDistributions').map(row=>[String(row.id),row])),groups=new Map(),accounts=Array.isArray(input.liveNotificationAccounts451)?input.liveNotificationAccounts451:rows(after,'users');
 for(const row of rows(after,'bookDistributions')){
  const prior=old.get(String(row.id));if(prior&&prior.received===row.received||row.deletedAt||row.active===false)continue;
  const key=JSON.stringify([row.yearId,row.classId,row.studentId,row.decisionAt392||row.updatedAt].map(value=>String(value??'')));groups.set(key,row);
 }
 if(!groups.size)return [];const students=new Map(rows(after,'students').map(row=>[String(row.id),row])),existing=new Map(rows(after.v12,'notifications').map(row=>[String(row.id),row])),books=new Map(rows(after,'schoolBooks').map(row=>[String(row.id),row])),byStudent=new Map(),result=[];
 const touchedStudents=new Set([...groups.values()].map(row=>String(row.studentId)));
 for(const row of rows(after,'bookDistributions')){if(!touchedStudents.has(String(row.studentId)))continue;const key=JSON.stringify([String(row.yearId),String(row.classId),String(row.studentId)]);if(!byStudent.has(key))byStudent.set(key,[]);byStudent.get(key).push(row);}
 const curricula=new Map(),parents=new Map(),pupils=new Map(),links=new Map(),enrollments=new Map(),familyViews=new Map(),append=(map,id,row)=>{id=String(id??'');if(!id)return;if(!map.has(id))map.set(id,[]);map.get(id).push(row);};
 for(const user of accounts){if(user.active===false||user.deletedAt||['deleted','disabled'].includes(user.accountStatus))continue;const role=C.profileRole(user);if(role==='parent')append(parents,user.guardianId,user);else if(role==='student')append(pupils,user.studentId,user);}
 for(const table of ['guardianLinks','studentGuardians292'])for(const row of rows(after,table))if(row.active!==false&&!row.deletedAt)append(links,row.studentId,{...row,_table451:table});
 for(const row of rows(after,'enrollments'))append(enrollments,row.studentId,row);
 for(const [key,row]of groups){
  const student=students.get(String(row.studentId));if(!student||student.active===false||student.deletedAt)continue;
  const sid=String(student.id);if(!familyViews.has(sid)){const related=links.get(sid)||[],guardians=new Set([String(student.guardianId||''),...related.map(link=>String(link.guardianId||''))]),members=new Map((pupils.get(sid)||[]).map(user=>[String(user.id),user]));for(const guardian of guardians)for(const user of parents.get(guardian)||[])members.set(String(user.id),user);familyViews.set(sid,{...after,students:[student],users:[...members.values()],enrollments:enrollments.get(sid)||[],guardianLinks:related.filter(link=>link._table451==='guardianLinks'),studentGuardians292:related.filter(link=>link._table451==='studentGuardians292')});}
  const view=familyViews.get(sid),family=new Set(C.familyRecipients402(view,student).map(String)),record={yearId:row.yearId,classId:row.classId,studentId:row.studentId};
  const recipients=rows(view,'users').filter(user=>family.has(String(user.id))&&!same(user.id,actor.id)&&!user.deletedAt&&['parent','student'].includes(C.profileRole(user))&&C.can(view,user,'notifications','view')&&C.addressed(view,user,{...record,recipients:[user.id]},student)&&(!R||R.recordAllowed(view,user,{...record,recipientUserId:user.id},{module:'notifications',dataType:'communication'}))).map(user=>user.id);
  if(!recipients.length)continue;
  const curriculumKey=JSON.stringify([String(row.yearId),String(row.classId)]);if(!curricula.has(curriculumKey))curricula.set(curriculumKey,E.curriculumBooks({...after,settings:{...after.settings,academicYearId:row.yearId}},row.classId));
  const deliveries=byStudent.get(JSON.stringify([String(row.yearId),String(row.classId),String(row.studentId)]))||[],received=new Map();
  for(const delivery of deliveries)if(delivery.received===true&&!delivery.deletedAt&&delivery.active!==false)received.set(String(delivery.bookId),books.get(String(delivery.bookId))?.name||delivery.bookName||String(delivery.bookId));
  const remaining=curricula.get(curriculumKey).filter(book=>!received.has(String(book.id))),title='تحديث تسليم الكتب — '+(student.fullName||student.name||row.studentName||'الطالب'),message=title+'\nالكتب المستلمة ('+received.size+'): '+([...received.values()].join('، ')||'لم يستلم كتبًا بعد')+'\nالكتب المتبقية ('+remaining.length+'): '+(remaining.map(book=>book.name||String(book.id)).join('، ')||'اكتمل تسليم الكتب المحددة للمنهج'),id='BOOK-N451-'+encodeURIComponent(key),prior=existing.get(id);
  if(prior&&(prior.type!=='book_delivery451'||!same(prior.studentId,row.studentId)||!same(prior.yearId,row.yearId)||!same(prior.classId,row.classId)))throw Error('هوية إشعار الكتب مستخدمة لعملية أخرى.');
  result.push({...prior,id,title,message,body:message,type:'book_delivery451',sourceType:'bookDistributions',sourceId:prior?.sourceId||row.id,targetRoute:'notificationsV12',...record,recipients,public:false,active:true,sound:true,createdBy:prior?.createdBy||actor.id,createdAt:prior?.createdAt||row.decisionAt392||row.updatedAt,updatedAt:row.decisionAt392||row.updatedAt});
 }
 return result;
}
function validate(input){
 replay392(input);const planned=deliveryNotices451(input);if(!planned.length)return;
 input.after.v12=input.after.v12||{};const list=input.after.v12.notifications=rows(input.after.v12,'notifications'),positions=new Map(list.map((row,index)=>[String(row.id),index]));
 for(const row of planned){const index=positions.get(String(row.id));if(index==null){positions.set(String(row.id),list.length);list.push(row);}else list[index]=row;}
}
root.SchoolNativeBooks350={validate,replay392,deliveryNotices451};
})(globalThis);
