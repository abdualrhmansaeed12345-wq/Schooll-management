(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolCertificateCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),name=x=>x?.fullName||x?.name||'',round=n=>Math.round(n*100)/100;
const portraitCore599=()=>typeof module==='object'&&module.exports?require('./student-attachments292-core.js'):globalThis.SchoolStudentAttachments292;
const gradeCore=()=>typeof module==='object'&&module.exports?require('./grade-policy-core.js'):globalThis.SchoolGradePolicyCore;
const scopedRows=(d,k,scope)=>gradeCore()?.readRows377?.(d,k,scope)||rows(d,k).filter(row=>Object.keys(scope).every(key=>same(row[key],scope[key])));
const number=v=>v===null||v===undefined||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null;
function stage(c={}){const text=[c.stage,c.stageName,c.level,c.name].join(' '),n=Number(c.gradeOrder||c.order||c.grade);return /ثانوي|secondary|high/i.test(text)||n>=10?'secondary':/إعدادي|اعدادي|متوسط|السابع|الثامن|التاسع|preparatory|middle/i.test(text)||n>=7?'preparatory':'primary';}
function students(d,y){const es=scopedRows(d,'enrollments',{yearId:y}).filter(e=>same(e.yearId,y)&&!['excluded','notCopied','غير منسوخ'].includes(e.status)),ids=new Set(es.map(e=>String(e.studentId)));scopedRows(d,'academicHistory',{yearId:y}).filter(h=>same(h.yearId,y)).forEach(h=>ids.add(String(h.studentId)));if(!es.length&&!d.settings?.strictAcademicBoundaries&&same(y,d.settings?.academicYearId))rows(d,'students').forEach(s=>ids.add(String(s.id)));return rows(d,'students').filter(s=>ids.has(String(s.id)));}
function studentEligible380(d,s,y){
 const qualifies=e=>same(e.yearId,y)&&!['excluded','notCopied','غير منسوخ'].includes(e.status);
 if(scopedRows(d,'enrollments',{studentId:s.id,yearId:y}).some(e=>same(e.studentId,s.id)&&qualifies(e)))return true;
 if(scopedRows(d,'academicHistory',{studentId:s.id,yearId:y}).some(h=>same(h.studentId,s.id)&&same(h.yearId,y)))return true;
 return !d.settings?.strictAcademicBoundaries&&same(y,d.settings?.academicYearId)&&!scopedRows(d,'enrollments',{yearId:y}).some(qualifies);
}
function classFor(d,s,y){const e=scopedRows(d,'enrollments',{studentId:s.id,yearId:y}).find(e=>same(e.studentId,s.id)&&same(e.yearId,y)),h=scopedRows(d,'academicHistory',{studentId:s.id,yearId:y}).find(h=>same(h.studentId,s.id)&&same(h.yearId,y));return e?.classId||h?.classId||(same(y,d.settings?.academicYearId)?s.classId:'');}
function gradePolicy(d,yearId){const s=d.settings||{},year=rows(d,'years').find(x=>same(x.id,yearId));return {...s,...(year?.gradePolicy||{})};}
function profile(d,blank=false){if(blank)return {};const s=d.settings||{},p={...s.schoolProfile,...d.v12?.schoolProfile};const geo=(table,id)=>name(rows(d,table).find(x=>same(x.id,id)));return {...p,name:s.schoolName||p.name||'',country:p.countryName||geo('countries',p.countryId)||'',ministry:p.ministry||p.header||'',governorate:p.governorateName||geo('governorates',p.governorateId),directorate:p.directorateName||geo('directorates',p.directorateId),logo:p.logo||s.schoolLogo||s.logo||'',code:p.schoolCode||s.schoolCode||'',printFooterText:s.printFooterText||'',printFooterEnabled:s.printFooterEnabled!==false,dateFormat:s.dateFormat||'yyyy-MM-dd'};}
// Text remains in the original profile/settings fields. This optional object
// contains presentation only, so older clients and saved documents keep working.
const headerFonts709=Object.freeze({
 tahoma:Object.freeze({label:'Tahoma',css:'Tahoma,Arial,sans-serif'}),
 arial:Object.freeze({label:'Arial',css:'Arial,Tahoma,sans-serif'}),
 naskh:Object.freeze({label:'نسخ عربي',css:'"Noto Naskh Arabic","Traditional Arabic",serif'}),
 serif:Object.freeze({label:'Times New Roman',css:'"Times New Roman","Noto Naskh Arabic",serif'})
});
function validateHeaderLayout709(value){
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(!object(value)||value.version!==1||Object.keys(value).sort().join('|')!=='below|left|right|version')throw Error('تنسيق الترويسة غير صالح.');
 for(const side of ['right','left','below']){
  const lines=value[side];
  if(!Array.isArray(lines)||lines.length>16)throw Error('الترويسة تقبل تنسيق 16 سطراً في كل موضع.');
  for(const line of lines)if(!object(line)||Object.keys(line).sort().join('|')!=='bold|font|size'||typeof line.font!=='string'||!Object.hasOwn(headerFonts709,line.font)||!Number.isInteger(line.size)||line.size<8||line.size>20||typeof line.bold!=='boolean')throw Error('اختر خطاً معتمداً وحجماً من 8 إلى 20 ونوعاً صحيحاً لكل سطر.');
 }
 return value;
}
function headerStyle709(value={}){
 return {font:Object.hasOwn(headerFonts709,value?.font)?value.font:'tahoma',size:Number.isInteger(value?.size)&&value.size>=8&&value.size<=20?value.size:8,bold:value?.bold===true};
}
function headerModel709(d){
 const s=d?.settings||{},p=profile(d||{}),layout=p.printHeaderLayout709;
 const text=value=>String(value??'').trim();
 const right=text(p.printHeaderRight)||[p.country,p.ministry,p.educationOffice,p.governorate,p.directorate].filter(Boolean).join('\n');
 const left=text(p.printHeaderLeft)||[s.schoolAddress||p.address,s.schoolPhone||p.phone].filter(Boolean).join('\n');
 const logo=text(s.schoolLogo||s.logo||p.logo),validLogo=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$|^https?:\/\/[^\s<>"']+$/i.test(logo)?logo:'';
 return {enabled:(s.printHeaderEnabled??s.officialPrintHeader)!==false,name:text(p.name),logo:validLogo,right,left,below:text(s.printHeaderText),styles:Object.fromEntries(['right','left','below'].map(side=>[side,layout?.version===1&&Array.isArray(layout[side])?layout[side].slice(0,16).map(headerStyle709):[]]))};
}
function headerLines709(model,side){
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=String(model?.[side]||'');if(!text)return '';
 if(!model.styles?.[side]?.length)return '<div class="school-header-line709" style="font-family:Tahoma,Arial,sans-serif;font-size:8pt;font-weight:400">'+escape(text).replace(/\r?\n/g,'<br>')+'</div>';
 return text.split(/\r?\n/).map((line,index)=>{
  const style=headerStyle709(model.styles?.[side]?.[index]);
  return '<div class="school-header-line709" style="font-family:'+escape(headerFonts709[style.font].css)+';font-size:'+style.size+'pt;font-weight:'+(style.bold?'700':'400')+'">'+(escape(line)||'&#160;')+'</div>';
 }).join('');
}
function headerCss709(){return '.school-header-line709{margin:0;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere;color:inherit}.school-header-block709{min-width:0}.school-header-below709{text-align:center;margin-top:1mm}';}
function subjectList(d,cid,y){const cfg=scopedRows(d,'classCurricula',{classId:cid,yearId:y}).filter(x=>same(x.classId,cid)&&same(x.yearId,y)&&x.active!==false);let source=cfg.length?cfg:scopedRows(d,'classSubjects',{classId:cid}).filter(x=>same(x.classId,cid)&&(same(x.yearId,y)||!x.yearId&&same(y,d.settings?.academicYearId))&&x.active!==false);const preferred=Array.isArray(d.settings?.certificateSettings292?.subjectOrder)?d.settings.certificateSettings292.subjectOrder.map(String):[],order=new Map(preferred.map((id,i)=>[id,i+1]));const seen=new Set();return source.filter(x=>{if(seen.has(String(x.subjectId)))return false;seen.add(String(x.subjectId));return true;}).sort((a,b)=>(order.get(String(a.subjectId))||10000+Number(a.order||a.sortOrder)||10000)-(order.get(String(b.subjectId))||10000+Number(b.order||b.sortOrder)||10000)).map(x=>({id:x.subjectId,name:name(rows(d,'subjects').find(s=>same(s.id,x.subjectId)))||x.subjectName||'',staffId:x.staffId||x.teacherId}));}
function termMaximum(d,y,scope={}){const value=Number(gradeCore()?.policy?.(d,y,scope)?.termTotal);return Number.isFinite(value)&&value>0?value:50;}
function termValue(d,g){if(!g)return null;const P=gradeCore(),configured=P?.policy?.(d,g.yearId,g);if(configured?.strictWorkflow){const parts=P.termParts(d,g);return parts.complete&&P.approved(d,g,'term')?parts.total:null;}const total=number(g.total);if(total!==null)return total>=0&&total<=termMaximum(d,g.yearId,g)?total:null;if(number(g.termExam)===null)return null;const parts=['homework','monitoring','attendanceScore','monthlyTest','termExam'].map(k=>number(g[k]));const n=parts.reduce((a,b)=>a+(b||0),0);return n>=0&&n<=termMaximum(d,g.yearId,g)?round(n):null;}
function term(d,s,cid,y,subject,term,resolve){const g=scopedRows(d,'grades',{studentId:s.id,subjectId:subject,yearId:y}).filter(g=>same(g.studentId,s.id)&&same(g.subjectId,subject)&&same(g.yearId,y)&&(!g.classId||same(g.classId,cid))&&g.term===term&&g.active!==false&&!g.deletedAt).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0];const value=termValue(d,g);if(value===null)return null;if(resolve&&!gradeCore()?.policy?.(d,y,g)?.strictWorkflow&&number(g.termExam)!==null){const values=resolve(s.id,cid,subject,y),v=number(term==='الفصل الأول'?values?.t1:values?.t2);if(v!==null&&v>=0&&v<=termMaximum(d,y,{classId:cid,subjectId:subject,term}))return v;}return value;}
function attendance(d,s,y){const records=new Map();scopedRows(d,'attendance',{studentId:s.id,yearId:y}).filter(a=>same(a.studentId,s.id)&&same(a.yearId,y)&&a.date).sort((a,b)=>String(a.updatedAt||'').localeCompare(String(b.updatedAt||''))).forEach(a=>records.set(a.date,a));const list=[...records.values()],present=list.filter(a=>['حاضر','متأخر'].includes(a.status)).length,absent=list.filter(a=>['غائب','بعذر','غائب بعذر'].includes(a.status)).length;return {days:present+absent,present,absent,percent:present+absent?round(100*present/(present+absent)):null};}
function model(d,id,y,options={}){const P=gradeCore();return P?.withReadScope377?P.withReadScope377(d,()=>buildModel377(d,id,y,options)):buildModel377(d,id,y,options);}
function historicalPrintModel(d,id,y,options={}){
 if(same(y,d.settings?.academicYearId)||!rows(d,'years').some(row=>same(row.id,y)))throw Error('نسخة النتيجة التاريخية متاحة لسنة سابقة محددة فقط.');
 const m=model(d,id,y,options),H=typeof module==='object'&&module.exports?require('./academic-history292-core.js'):globalThis.SchoolAcademicHistory292Core;
 const historical=scopedRows(d,'academicHistory',{studentId:id,yearId:y,classId:m.classId}).find(row=>same(row.studentId,id)&&same(row.yearId,y)&&same(row.classId,m.classId));
 const withheld=row=>!!row&&(row.active===false||row.deletedAt||row.cancelledAt||row.approved===false||row.published===false||/draft|pending|submitted|returned|cancelled|مسودة|مسوده|بانتظار|مرسل|معاد|ملغ/.test(String(row.approvalStatus||row.workflowStatus||row.status||'').toLowerCase()));
 if(historical?.subjects?.length&&(withheld(historical)||historical.subjects.some(subject=>withheld(subject)||[subject.t1,subject.t2,...(subject.terms||[])].some(value=>value&&typeof value==='object'&&withheld(value)))))throw Error('السجل التاريخي يتضمن نتيجة غير معتمدة؛ لا يمكن طباعة نسخة معتمدة منه.');
 const group=H?.build?.(d,id)?.years.find(row=>same(row.id,y))?.classes.find(row=>same(row.classId,m.classId));
 if(!m.complete||!group||!['passed','failed'].includes(group.annualResultCode)||!m.subjects.length)throw Error('لا توجد نتيجة سنوية مكتملة ومعتمدة لهذه السنة.');
 const terms=['term1','term2'].map(key=>new Map((group.terms.find(term=>term.key===key)?.rows||[]).map(row=>[String(row.subjectId),row])));
 for(const subject of m.subjects){
  if(Math.abs(subject.t1+subject.t2-subject.total)>.01)throw Error('درجات السجل التاريخي لا تطابق مجموع الفصلين.');
  for(let i=0;i<2;i++){const row=terms[i].get(String(subject.id)),value=i===0?subject.t1:subject.t2;if(!row||row.approvalStatus!=='approved'||row.final===null||Math.abs(Number(row.final)-value)>.01)throw Error('الطباعة التاريخية تحتاج درجات معتمدة مطابقة في كلا الفصلين.');}
 }
 return {...m,historicalPrint:true,reference:'',certificateNumber:'',issuedAt:'',verificationUrl:'',certificateSettings:{...m.certificateSettings,qrEnabled:false}};
}
function annualSummary(d,id,y,classId){
 const empty={avg:0,percent:null,count:0,failed:0,complete:false,result:'غير مكتمل',subjects:[],classId:classId??'',yearId:y};
 if(id==null||String(id).trim()===''||y==null||String(y).trim()==='')return empty;
 const student=scopedRows(d,'students',{id}).find(s=>same(s.id,id));
 if(!student||!studentEligible380(d,student,y))return empty;
 const cid=classFor(d,student,y);if(classId!=null&&String(classId)!==''&&!same(cid,classId))return empty;
 const m=model(d,id,y,{includeAttendance:false}),pass=number(gradePolicy(d,y).passMark)??50;
 const subjects=m.subjects.map(x=>({...x,subjectId:x.id,subjectName:x.name,complete:x.total!==null,pass:x.percent!==null&&x.percent>=pass}));
 return {avg:m.percent??0,percent:m.percent,count:subjects.length,failed:subjects.filter(x=>x.complete&&!x.pass).length,complete:m.complete,result:m.result,subjects,classId:m.classId,yearId:y};
}
function buildModel377(d,id,y,options={}){const blank=!!options.blank,year=rows(d,'years').find(x=>same(x.id,y))||{},s=blank?{}:scopedRows(d,'students',{id}).find(s=>same(s.id,id)&&studentEligible380(d,s,y));if(!s)throw Error('الطالب غير مسجل في السنة المحددة.');const cid=blank?'':classFor(d,s,y),c=rows(d,'classes').find(c=>same(c.id,cid))||{},history=options.excludeHistoryScope?undefined:scopedRows(d,'academicHistory',{studentId:id,yearId:y,classId:cid}).find(h=>same(h.studentId,id)&&same(h.yearId,y)&&same(h.classId,cid)),archived=!same(y,d.settings?.academicYearId),useHistory=history?.subjects?.length&&(archived||!rows(d,'grades').some(g=>same(g.studentId,id)&&same(g.yearId,y))),kind=options.stage&&options.stage!=='auto'?options.stage:stage(c),termMax=termMaximum(d,y),annualMax=round(termMax*2);let subjects=options.identityOnly?[]:blank?Array.from({length:kind==='primary'?10:12},()=>({name:'',t1:null,t2:null,total:null})):useHistory?history.subjects.map(x=>({id:x.subjectId,name:x.subjectName||name(rows(d,'subjects').find(s=>same(s.id,x.subjectId))),t1:number(x.t1),t2:number(x.t2),total:number(x.total),maximum:number(x.maximum??history.maximum)??annualMax,term1Maximum:number(x.term1Maximum),term2Maximum:number(x.term2Maximum)})):subjectList(d,cid,y).map(x=>{const t1=term(d,s,cid,y,x.id,'الفصل الأول',options.resolve),t2=term(d,s,cid,y,x.id,'الفصل الثاني',options.resolve);const term1Maximum=termMaximum(d,y,{classId:cid,subjectId:x.id,term:'الفصل الأول'}),term2Maximum=termMaximum(d,y,{classId:cid,subjectId:x.id,term:'الفصل الثاني'});return {...x,t1,t2,term1Maximum,term2Maximum,maximum:round(term1Maximum+term2Maximum),total:t1===null||t2===null?null:round(t1+t2)};});
 if(useHistory&&!options.identityOnly){const recorded=subjects;const configured=subjectList(d,cid,y);subjects=configured.map(c=>recorded.find(r=>same(r.id,c.id))||{...c,t1:null,t2:null,total:null}).concat(recorded.filter(r=>!configured.some(c=>same(c.id,r.id))));}
 subjects=subjects.map(x=>{const maximum=Number(x.maximum)>0?Number(x.maximum):annualMax,first=Number(x.term1Maximum)>0?Number(x.term1Maximum):maximum/2,second=Number(x.term2Maximum)>0?Number(x.term2Maximum):maximum/2,t1=x.t1!==null&&x.t1>=0&&x.t1<=first?x.t1:null,t2=x.t2!==null&&x.t2>=0&&x.t2<=second?x.t2:null,total=t1!==null&&t2!==null&&x.total!==null&&x.total>=0&&x.total<=maximum?x.total:null;return {...x,maximum,termMaximum:first,term1Maximum:first,term2Maximum:second,t1,t2,total,percent:total===null?null:round(total/maximum*100)};});
 const complete=!blank&&subjects.length>0&&subjects.every(x=>x.total!==null),total=complete?round(subjects.reduce((n,x)=>n+x.total,0)):null,maximum=round(subjects.reduce((n,x)=>n+x.maximum,0)),percent=complete&&maximum>0?round(total/maximum*100):null,policy=gradePolicy(d,y),pass=number(policy.passMark)??50,failed=subjects.filter(x=>x.percent!==null&&x.percent<pass).length,p=profile(d,blank),guardian=rows(d,'guardians').find(g=>same(g.id,s.guardianId));
 return {blank,stage:kind,student:{...s,name:name(s),number:s.studentNo||s.code||'',gender:({male:'ذكر',female:'أنثى'})[s.gender]||s.gender||'',nationality:s.nationality||'',birthPlace:s.birthPlace||s.birthLocation||'',photo:blank?'':(options.photoActor599?(portraitCore599()?.displayPhoto599(d,s,options.photoActor599)??(s.photo||s.photoData||'')):(s.photo||s.photoData||''))},profile:p,classId:cid,className:blank?'':c.name||history?.className||'',section:blank?'':c.section||c.sectionName||s.section||'',yearId:y,yearName:blank?'':year.name||history?.yearName||'',subjects,termMaximum:termMax,annualMaximum:annualMax,maximum,complete,total,percent,result:blank?'':!complete?'غير مكتمل':failed?'راسب':'ناجح',rating:percent===null?'':percent>=(number(policy.gradeExcellent)??90)?'ممتاز':percent>=(number(policy.gradeVeryGood)??80)?'جيد جداً':percent>=(number(policy.gradeGood)??65)?'جيد':percent>=pass?'مقبول':'ضعيف',attendance:blank||options.identityOnly||options.includeAttendance===false?{}:attendance(d,s,y),guardian:blank?'':name(guardian)||s.guardianName||'',teacherName:blank?'':options.teacherName||'',teacherNote:blank?'':options.teacherNote||'',parentNote:blank?'':options.parentNote||'',issuedAt:blank?'':options.issuedAt||'',reference:blank?'':String(options.reference||[p.code,y,s.studentNo||s.code||s.id].filter(Boolean).join('-')),principalName:blank?'':p.principalName||'',examHead:blank?'':p.examHeadName||'',educationDirector:blank?'':p.educationDirectorName||'',certificateType:'annual',term:'annual',certificateSettings:{...(d.settings?.certificateSettings292||{})}};
}
const units=['صفر','واحدة','اثنتان','ثلاث','أربع','خمس','ست','سبع','ثمان','تسع'],teens=['عشر','إحدى عشرة','اثنتا عشرة','ثلاث عشرة','أربع عشرة','خمس عشرة','ست عشرة','سبع عشرة','ثماني عشرة','تسع عشرة'],tens=['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'],hundreds=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
function integerWords(n){if(n<10)return units[n];if(n<20)return teens[n-10];if(n<100)return(n%10?units[n%10]+' و':'')+tens[Math.floor(n/10)];if(n<1000)return hundreds[Math.floor(n/100)]+(n%100?' و'+integerWords(n%100):'');if(n<1000000){const k=Math.floor(n/1000);return(k===1?'ألف':k===2?'ألفان':integerWords(k)+' ألف')+(n%1000?' و'+integerWords(n%1000):'');}return String(n);}
function words(value){const n=number(value);if(n===null)return '';if(n<0)return 'سالب '+words(-n);const parts=String(round(n)).split('.');return integerWords(Number(parts[0]))+(parts[1]?' فاصلة '+[...parts[1]].map(x=>units[Number(x)]).join(' '):'');}
return {rows,same,name,number,stage,students,classFor,profile,headerFonts709,validateHeaderLayout709,headerStyle709,headerModel709,headerLines709,headerCss709,gradePolicy,subjectList,termMaximum,model,historicalPrintModel,annualSummary,attendance,words};
});
