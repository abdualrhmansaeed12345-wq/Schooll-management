(function(root){'use strict';
const text=x=>String(x??''),same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:(d[k]=[]),active=x=>x&&x.active!==false&&!x.deletedAt&&!x.archived;
const norm=x=>text(x).normalize('NFKD').replace(/\p{M}+/gu,'').replace(/ـ/g,'').replace(/[إأآٱ]/g,'ا').replace(/[ىۍې]/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'').trim();
const specs={QURAN:['القرآن الكريم',3,['القران الكريم','القرآن','قران']],ISL:['التربية الإسلامية',2,['التربية الاسلامية','التربيه الاسلاميه','الاسلامية','الإسلامية']],AR:['اللغة العربية',6,['اللغة العربيه','العربية','العربيه']],SCI:['العلوم',4,['علوم']],SOC:['الاجتماعيات',3,['الدراسات الاجتماعية','الدراسات الاجتماعيه','اجتماعيات']],MATH:['الرياضيات',5,['الرياضيات','رياضيات']],EN:['اللغة الإنجليزية',4,['اللغة الانجليزية','الإنجليزية','الانجليزية','English']],CHEM:['الكيمياء',3,['كيمياء']],PHY:['الفيزياء',3,['فيزياء']],BIO:['الأحياء',3,['الاحياء','أحياء']],CIV:['المجتمع المدني',2,['التربية المدنية','التربيه المدنيه','مدنية','مدنيه']],GEO:['الجغرافيا',2,['جغرافيا']],HIST:['التاريخ',2,['تاريخ']]};
const yearOf=data=>{const years=rows(data,'years');return years.find(y=>same(y.id,data.settings?.academicYearId))||years.find(y=>y.active!==false&&!y.archived)||years[0];};
function gradeOf(c){const direct=Number(c?.gradeOrder??c?.order??c?.grade);if(Number.isInteger(direct)&&direct>=1&&direct<=12)return direct;const value=norm([c?.name,c?.gradeName,c?.gradeKey,c?.stage].filter(Boolean).join(' '));for(const[grade,names]of [[12,['الثالثالثانوي','ثالثثانوي','الثانيعشر','12']],[11,['الثانيالثانوي','ثانيثانوي','الحاديعشر','11','اوليعشر']],[10,['الاولالثانوي','الاولثانوي','اولثانوي','10']],[9,['التاسع','9']],[8,['الثامن','8']],[7,['السابع','7']],[6,['السادس','6']],[5,['الخامس','5']],[4,['الرابع','4']],[3,['الثالث','3']],[2,['الثاني','2']],[1,['الاول','1']]])if(names.some(n=>value.includes(n)))return grade;return 0;}
// Suggested periods only; callers still save through the original guarded form.
function fitPeriods526(values,capacity){
 const weights=values.map(v=>Math.max(1,Number(v)||1)),limit=Math.floor(Number(capacity)),sum=weights.reduce((n,v)=>n+v,0);
 if(!Number.isFinite(limit)||limit<weights.length)return null;if(sum<=limit)return weights;
 const remaining=limit-weights.length,excess=sum-weights.length,parts=weights.map((v,index)=>{const exact=excess?(v-1)*remaining/excess:0;return{index,value:1+Math.floor(exact),fraction:exact-Math.floor(exact)};});
 let available=limit-parts.reduce((n,p)=>n+p.value,0);for(const p of [...parts].sort((a,b)=>b.fraction-a.fraction||a.index-b.index)){if(available--<=0)break;p.value++;}return parts.map(p=>p.value);
}
function ensureCurriculum(data,classroom,{id,now}={}){
 const year=yearOf(data);if(!classroom||!year||(classroom.yearId!=null||classroom.academicYearId!=null)&&!same(classroom.yearId||classroom.academicYearId,year.id))return{changed:false,entries:[]};
 const list=rows(data,'classCurricula'),current=list.filter(e=>same(e.classId,classroom.id)&&same(e.yearId,year.id)&&active(e)),entries=current.slice();if(data.settings?.curriculumConfiguredScopes?.includes(String(year.id)+'|'+String(classroom.id)))return{changed:false,entries};
 const common=['QURAN','ISL','AR','SCI','SOC','MATH'],secondary=['QURAN','ISL','AR','MATH','EN','PHY','CHEM','BIO'],grade=gradeOf(classroom),codes=grade>=1&&grade<=3?common.filter(code=>code!=='SOC'):grade>=4&&grade<=6?common:grade>=7&&grade<=9?[...common,'EN']:grade>=10&&grade<=12?[...secondary,...(grade===10?['CIV','GEO','HIST']:[])]:[];let changed=false;
 const subjects=rows(data,'subjects'),missing=codes.filter(code=>{const[name,,aliases]=specs[code],subject=subjects.find(s=>norm(s.code||s.subjectCode||s.key||'')===norm(code)||[name,...aliases].map(norm).includes(norm(s.name||s.fullName)));return !subject||!current.some(e=>same(e.subjectId,subject.id));});
 const capacity=root.SchoolAcademicCore?.calendar(data).weeklyPeriods||Number(data.settings?.weeklyPeriods)||Number(data.settings?.lessonCount||8)*5,used=current.reduce((n,e)=>n+Number(e.weeklyPeriods||0),0),proposed=fitPeriods526(missing.map(code=>specs[code][1]),capacity-used);
 if(!proposed)return{changed:false,entries,needsPeriodReview526:true};const quotas=new Map(missing.map((code,i)=>[code,proposed[i]]));
 for(const code of missing){const[name,,aliases]=specs[code],periods=quotas.get(code);let subject=subjects.find(s=>norm(s.code||s.subjectCode||s.key||'')===norm(code)||[name,...aliases].map(norm).includes(norm(s.name||s.fullName)));
  if(!subject){subject={id:id(subjects,'SUB-'+code),code,subjectCode:code,name,fullName:name,weeklyPeriods:periods,active:true,standardSubject:true,autoCurriculum:true,createdAt:now(),updatedAt:now()};subjects.push(subject);changed=true;}
  if(current.some(e=>same(e.subjectId,subject.id)))continue;
  const entry={id:id(list,'CUR'),classId:classroom.id,yearId:year.id,subjectId:subject.id,weeklyPeriods:periods,active:true,standardAutoAssigned:true,createdAt:now(),updatedAt:now()};list.push(entry);entries.push(entry);changed=true;
 }
 return{changed,entries};
}
function ensureBooksForClass(data,classId,{id,now,erp=root.SchoolErpCore}={}){
 if(!data)return{changed:false,created:0};const classroom=rows(data,'classes').find(c=>same(c.id,classId)),years=rows(data,'years'),year=years.find(y=>same(y.id,data.settings?.academicYearId))||years.find(y=>y.active!==false&&!y.archived)||years[0];
 if(!classroom||!year||(classroom.yearId!=null||classroom.academicYearId!=null)&&!same(classroom.yearId||classroom.academicYearId,year.id))return{changed:false,created:0};
 const entries=rows(data,'classCurricula').filter(e=>same(e.classId,classroom.id)&&same(e.yearId,year.id)&&active(e)),books=rows(data,'schoolBooks');let created=0;
 for(const entry of entries){const subject=rows(data,'subjects').find(s=>same(s.id,entry.subjectId));if(!active(subject)||(books.some(b=>same(b.classId,classroom.id)&&same(b.subjectId,subject.id)&&!b.deletedAt)||erp?.curriculumBooks?.(data,classroom.id).some(b=>same(b.subjectId,subject.id))))continue;
  const basePrice=Number(subject.bookPrice||data.settings?.defaultBookPrice||0)||0,record={id:id(books,'BOOK'),code:'AUTO-'+String(gradeOf(classroom)||classroom.id)+'-'+(subject.code||subject.subjectCode||subject.id),name:'كتاب '+text(subject.name||subject.fullName||'مادة')+' — '+text(classroom.name||'الفصل'),classId:classroom.id,subjectId:subject.id,basePrice,price:basePrice,active:true,autoCreated:true,curriculumId:entry.id,createdAt:now(),updatedAt:now()};
  const rule=erp?.priceRuleForBook?.(data,record);if(rule){record.price=erp.bookPrice(data,record);record.priceRuleId=rule.id;}books.push(record);created++;
 }
 return{changed:created>0,created};
}
root.SchoolCurriculumBooksCore389={gradeOf,fitPeriods526,ensureCurriculum,ensureBooksForClass};
})(typeof window==='undefined'?globalThis:window);
