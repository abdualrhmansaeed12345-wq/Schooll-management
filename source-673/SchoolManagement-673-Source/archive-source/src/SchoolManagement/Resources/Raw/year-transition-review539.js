(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolYearTransitionReview539=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
const text=v=>String(v??''),same=(a,b)=>text(a)===text(b),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],active=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.archivedAt&&!['deleted','archived','stopped','cancelled'].includes(text(x.status).toLowerCase());
const gender=x=>/female|girl|بنات|أنث|بنت/i.test(text(x))?'girls':/male|boys|boy|بنين|ذكر|ولد/i.test(text(x))?'boys':'mixed';
function review(db,yearId=db?.settings?.academicYearId){
 const findings=[],add=(type,record,description)=>findings.push({type,record:text(record),description:text(description)}),y=text(yearId),current=rows(db,'years').find(r=>same(r.id,y));
 const branchMap=new Map();for(const b of rows(db,'branches').concat(rows(db?.v12,'branches250')))if(b?.id!=null)branchMap.set(text(b.id),b);const branches=[...branchMap.values()];
 const currentPolicy=db?.v12?.schoolProfile?.genderPolicy404||db?.settings?.schoolProfile?.genderPolicy404||{};
 const schoolProfile={...(db?.settings?.schoolProfile||{}),...(db?.v12?.schoolProfile||{})};
 if(!y||!current)add('سنة',y||'—','السنة المحددة غير موجودة؛ راجع إعدادات السنة قبل أي ترحيل.');
 if(db?.settings?.schoolProfile?.genderPolicy404&&db?.v12?.schoolProfile?.genderPolicy404&&JSON.stringify(db.settings.schoolProfile.genderPolicy404)!==JSON.stringify(db.v12.schoolProfile.genderPolicy404))add('سياسة',y,'نسختا سياسة الطلاب في الإعدادات وv12 مختلفتان؛ تحقق من المزامنة قبل إعادة إنشاء السنة.');
 if(schoolProfile.educationGender==='mixed'&&schoolProfile.educationLayout306==='separate')for(const [field,wanted,label]of [['boysBranchId','boys','البنين'],['girlsBranchId','girls','البنات']]){
  const selected=text(currentPolicy[field]);const valid=branches.filter(b=>active(b)&&gender(b.gender)===wanted);
  if(!selected)add('سياسة',label,'لم يُحفظ معرف فرع '+label+' في genderPolicy404.'+field+'؛ الاختيار الظاهر لا يكفي.');
  else if(valid.filter(b=>same(b.id,selected)).length!==1)add('سياسة',label,'معرف الفرع '+selected+' لا يطابق فرع '+label+' فعالًا واحدًا في البيانات المحفوظة؛ يجب اعتماد تعريف الفرع ثم السياسة قبل الانتقال.');
  // A saved, active and gender-compatible branch is valid. Do not raise a\n  // diagnostic for it merely because synchronization may be pending. Actual\n  // server receipt readiness is verified by the separate sync/ACK guard.
 }
 const all=rows(db,'classes').filter(active),scoped=all.filter(c=>same(c.yearId||c.academicYearId,y)),currentRows=scoped.length?scoped:all.filter(c=>!c.yearId&&!c.academicYearId),seen=new Map();
 const gradeMap=new Map(rows(db,'gradeLevels292').map(g=>[text(g.id),g]));
 for(const cls of currentRows){const grade=gradeMap.get(text(cls.gradeLevelId)),gradeKey=grade?(grade.officialGradeCode489||[grade.studyTypeId,grade.order].join(':')):(cls.gradeOrder||cls.gradeLevelId||''),key=[y,cls.branchId||'',gradeKey,cls.section||'',gender(cls.gender)].join('|');
  if(seen.has(key))add('تكرار',cls.name||cls.id,'فصلان في السنة والفرع والصف والشعبة نفسها ('+seen.get(key)+' و'+text(cls.id)+'). لم يتم حذف أي سجل.');else seen.set(key,text(cls.id));
 }
 // Index once per review; preserve the first matching user, exactly like Array.find.
 const managers=new Map();for(const user of rows(db,'users')){const id=text(user?.id);if(user&&!managers.has(id))managers.set(id,user);}
 const membershipsByStaff=new Map();for(const entry of rows(db,'staffYears'))if(active(entry)){const id=text(entry.staffId);let years=membershipsByStaff.get(id);if(!years)membershipsByStaff.set(id,years=new Set());years.add(text(entry.yearId||entry.academicYearId));}
 for(const branch of branches.filter(active)){
  if(!branch.managerUserId)continue;
  const manager=managers.get(text(branch.managerUserId));
  if(!active(manager))add('مدير فرع',branch.name||branch.id,'حساب مدير الفرع غير موجود أو موقوف؛ لا يُعاد إنشاؤه آليًا.');
  else if(manager.isFullAdmin===true&&!(branch.isMain===true&&manager.mainBranchAdmin680===true&&same(manager.branchId,branch.id))||text(manager.username).toLowerCase()==='admin'||manager.branchId&&!same(manager.branchId,branch.id))add('مدير فرع',branch.name||branch.id,'ربط الحساب بالفرع أو صلاحياته لا يطابق تعيين المدير؛ يلزم مراجعة المستخدم '+text(manager.id)+'.');
  else {add('مدير فرع',branch.name||branch.id,'تعيين الحساب '+text(manager.id)+' قائم؛ لا تنسخ بيانات الدخول أو تغير دور المستخدم عند الانتقال.');
   const staffId=manager.staffId||manager.teacherId||manager.employeeId;const memberships=membershipsByStaff.get(text(staffId));
   if(staffId&&memberships?.size&&!memberships.has(y))add('كادر مدير فرع',branch.name||branch.id,'الحساب مرتبط بالفرع، لكن الموظف '+text(staffId)+' ليس ضمن كادر السنة المحددة؛ راجع تخصيص الموظف دون تغيير الحساب.');
  }
 }
 return findings;
}
function classesForCurrentYear(db,yearId=db?.settings?.academicYearId){const all=rows(db,'classes').filter(active),year=text(yearId);if(!year)return all;const scoped=all.filter(c=>same(c.yearId||c.academicYearId,year));if(scoped.length)return scoped;if(rows(db,'years').find(x=>same(x.id,year))?.structureMode449==='manual')return [];return all.filter(c=>!c.yearId&&!c.academicYearId);}
return {review,classesForCurrentYear};
});
