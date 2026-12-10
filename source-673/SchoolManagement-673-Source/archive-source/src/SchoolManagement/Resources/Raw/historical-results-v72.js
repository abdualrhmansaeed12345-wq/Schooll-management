(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SchoolHistoricalResultsV72=api;
})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const digits=v=>String(v??'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
const text=(row,i)=>String(row?.[i]??'').trim();
const norm=v=>digits(v).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ـ\u064B-\u065F]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
// A row serial (م) is not a permanent academic record number. Only an
// explicitly labelled column may supply the shared academic identity.
const academicColumn561=header=>header.findIndex(v=>/(رقم.*السجل.*الاكاديمي|الرقم.*الاكاديمي|academic.*(record|number|id))/i.test(norm(v)));
function rowNumber561(header,line){const col=academicColumn561(header);if(col<0)return text(line,0);const value=digits(text(line,col)).replace(/\s+/g,'');if(!value)throw Error('رقم السجل الأكاديمي الموحد فارغ في كشف النتائج.');if(!/^[A-Za-z0-9_-]{1,75}$/.test(value))throw Error('رقم السجل الأكاديمي الموحد غير صالح؛ استخدم رقمًا أو أحرفًا وأرقامًا دون مسافات.');return 'ACAD:'+value;}
const score=v=>{const s=digits(v).replace(/[٬,\s]/g,'').replace('٫','.').trim();if(!s)return null;const n=Number(s);return Number.isFinite(n)?n:null;};
const same=(a,b)=>String(a??'')===String(b??'');
const classNames={'1':'الأول الابتدائي','2':'الثاني الابتدائي','3':'الثالث الابتدائي','4':'الرابع الابتدائي','5':'الخامس الابتدائي','6':'السادس الابتدائي','7':'السابع','8':'الثامن','9':'التاسع'};
function classOrder(value){const v=norm(value),words=['الاول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع'];const ix=words.findIndex(word=>v.includes(word));return ix<0?0:ix+1+(/ثانوي/.test(v)?9:0);}
function findClass(classes,name){const target=norm(name).replace(/^الصف\s+/,'');if(!target)return null;const list=(classes||[]).filter(x=>x&&!x.deletedAt);const exact=list.find(x=>norm(x.name||x.title).replace(/^الصف\s+/,'')===target);if(exact)return exact;const order=classOrder(name);if(!order)return null;const sameGrade=list.filter(x=>Number(x.gradeOrder||0)===order||!x.gradeOrder&&classOrder(x.name||x.title)===order);return sameGrade.length===1?sameGrade[0]:null;}
function reportClasses(classes){return(Array.isArray(classes)?classes:[]).filter(c=>c&&(!c.deletedAt||c.archived||c.historicalOnly)).slice().sort((a,b)=>(Number(a.gradeOrder||a.order)||classOrder(a.name)||999)-(Number(b.gradeOrder||b.order)||classOrder(b.name)||999)||Number(a.active===false)-Number(b.active===false)||String(a.name||'').localeCompare(String(b.name||''),'ar'));}
function parseFlat(sheet,rows,hi,nameCol,totalCol,resultCol,notesCol,selectedTerm){
 const header=rows[hi]||[],groups=new Map();
 for(let c=nameCol+1;c<totalCol;c++){
  const label=String(header[c]??'').replace(/ـ/g,'').trim(),m=label.match(/^(.+?)\s*[-–—]\s*(محصلة|نهاية الفصل|المجموع)/);
  if(!m)continue;
  const subject=m[1].trim(),key=norm(subject),part=norm(m[2]),entry=groups.get(key)||{name:subject,cols:{}};
  if(part.includes('محصل'))entry.cols.assessment=c;else if(part.includes('نهايه الفصل'))entry.cols.final=c;else if(part.includes('مجموع'))entry.cols.total=c;
  groups.set(key,entry);
 }
 const subjects=[...groups.values()].filter(x=>x.cols.total!=null||x.cols.assessment!=null&&x.cols.final!=null);
 if(!subjects.length)return null;
 const students=[];
 for(let r=hi+1;r<rows.length;r++){
  const line=rows[r]||[],name=text(line,nameCol);
  if(!name||/^(?:مجموع|اجمالي|عدد|رئيس|مسؤول|مدير|الناجح|الراسب)/.test(norm(name)))continue;
  const grades=subjects.map(s=>{const a=score(line[s.cols.assessment]),f=score(line[s.cols.final]),raw=score(line[s.cols.total]);return{subject:s.name,assessment:a==null?'':a,final:f==null?'':f,total:(raw==null||raw===0&&a==null&&f==null)?(a==null&&f==null?'':(a||0)+(f||0)):raw};});
  if(grades.every(g=>g.total===''))continue;
  students.push({number:rowNumber561(header,line),name,grades,total:score(line[totalCol])??grades.reduce((n,g)=>n+(Number(g.total)||0),0),result:resultCol<0?'':text(line,resultCol),notes:notesCol<0?'':text(line,notesCol)});
 }
 if(!students.length)return null;
 const top=rows.slice(0,hi).flat().map(x=>String(x??'')).join(' '),year=digits(top).match(/(?:19|20)\d{2}\s*[\/\-]\s*(?:19|20)\d{2}/);
 const title=top.match(/كشف\s*نتيجة\s*([^—–\-]+)/),rawClass=String(sheet.name||'').trim(),className=classNames[digits(rawClass)]||title?.[1]?.trim()||rawClass;
 return{name:sheet.name||className,className,academicYear:year?.[0]?.replace('-', ' / ')||'',subjects,students,annual:false,selectedTerm};
}
function parse(sheet,selectedTerm='الفصل الأول'){
 const rows=Array.isArray(sheet?.rows)?sheet.rows:[],hi=rows.findIndex((row,i)=>i<30&&row?.some(c=>/اسم\s*الطالب|اسم\s*الطالبه/.test(norm(c))));
 if(hi<0||hi+1>=rows.length)return null;
 const h=rows[hi]||[],sub=rows[hi+1]||[],limits=rows[hi+2]||[];
 const nameCol=h.findIndex(c=>/اسم\s*الطالب|اسم\s*الطالبه/.test(norm(c))),totalCol=h.findIndex(c=>/المجموع\s*الكلي|المجموع\s*العام|الاجمالي/.test(norm(c)));
 if(nameCol<0||totalCol<=nameCol)return null;
 const flat=parseFlat(sheet,rows,hi,nameCol,totalCol,h.findIndex(c=>/النتيجه/.test(norm(c))),h.findIndex(c=>/ملاحظات/.test(norm(c))),selectedTerm);
 if(flat)return flat;
 const resultCol=h.findIndex(c=>/النتيجه/.test(norm(c))),notesCol=h.findIndex(c=>/ملاحظات/.test(norm(c)));
 const starts=[];
 for(let c=nameCol+1;c<totalCol;c++){
  const label=text(h,c);
  if(!label||/السري|الرقم|مجموع|نتيجه|ملاحظات/.test(norm(label)))continue;
  starts.push({name:label,start:c});
 }
 if(!starts.length)return null;
 const subjects=[];
 for(let k=0;k<starts.length;k++){
  const x=starts[k],end=k+1<starts.length?starts[k+1].start:totalCol,cols={};
  for(let c=x.start;c<end;c++){
   const part=norm(text(sub,c));
   if(/الفصل الاول/.test(part))cols.first=c;
   else if(/الفصل الثاني/.test(part))cols.second=c;
   else if(/محصل/.test(part))cols.assessment=c;
   else if(/نهايه الفصل/.test(part))cols.final=c;
   else if(/مجموع/.test(part))cols.total=c;
  }
  if(cols.first!=null||cols.second!=null){if(cols.first==null||cols.second==null)continue;subjects.push({name:x.name,cols,annual:true});}
  else if(cols.total!=null)subjects.push({name:x.name,cols,annual:false});
 }
 if(!subjects.length)return null;
 const students=[],annual=subjects.some(x=>x.annual),selectedSecond=/الثاني/.test(selectedTerm);
 const dataStart=limits.some(c=>score(c)!=null)?hi+3:hi+2;
 for(let r=dataStart;r<rows.length;r++){
  const line=rows[r]||[],name=text(line,nameCol);
  if(!name||/^(?:مجموع|اجمالي|عدد|رئيس|مسؤول|مدير|الناجح|الراسب)/.test(norm(name)))continue;
  const grades=subjects.map(s=>{
   const c=s.cols;
   if(s.annual){const v=score(text(line,selectedSecond?c.second:c.first));return{subject:s.name,assessment:'',final:'',total:v==null?'':v};}
   const a=c.assessment==null?null:score(text(line,c.assessment)),f=c.final==null?null:score(text(line,c.final)),raw=score(text(line,c.total));
   const sum=raw!=null?raw:a==null&&f==null?null:(a||0)+(f||0);
   return{subject:s.name,assessment:a==null?'':a,final:f==null?'':f,total:sum==null?'':sum};
  });
  if(grades.every(g=>g.total===''))continue;
  const rawTotal=annual?null:score(text(line,totalCol));
  students.push({number:rowNumber561(h,line),name,grades,total:rawTotal??grades.reduce((n,g)=>n+(Number(g.total)||0),0),result:resultCol<0?'':text(line,resultCol),notes:notesCol<0?'':text(line,notesCol)});
 }
 if(!students.length)return null;
 const top=rows.slice(0,hi).flat().map(x=>String(x??'')).filter(Boolean),classText=top.find(x=>/الصف\s*[:：]/.test(x))||'',yearText=top.find(x=>/للعام\s*الدراسي\s*[:：]/.test(x))||'';
 const className=classText.match(/الصف\s*[:：]\s*([^\n]+)/)?.[1]?.trim()||String(sheet.name||'').trim();
 const academicYear=yearText.match(/للعام\s*الدراسي\s*[:：]\s*([^\n]+)/)?.[1]?.trim()||'';
 return{name:sheet.name||className,className,academicYear,subjects,students,annual,selectedTerm};
}
function audit(sheets){let inconsistent=0;for(const sheet of Array.isArray(sheets)?sheets:[])for(const student of sheet.students||[])for(const grade of student.grades||[]){const a=score(grade.assessment),f=score(grade.final),total=score(grade.total);if(a!=null&&f!=null&&total!=null&&Math.abs(a+f-total)>0.000001)inconsistent++;}return{inconsistent};}
function officialTermValue(grades,studentId,classId,subjectId,yearId,term){const g=(Array.isArray(grades)?grades:[]).find(x=>x.imported&&same(x.studentId,studentId)&&same(x.classId,classId)&&same(x.subjectId,subjectId)&&same(x.yearId,yearId)&&same(x.term,term));if(!g)return null;const total=score(g.importedTotal??g.total);return{coursework:score(g.assessment),exam:score(g.termExam),total,complete:total!=null,imported:true};}
function history(grades,subjects,studentId,yearId,classId,passMark=50){
 const list=(Array.isArray(grades)?grades:[]).filter(g=>same(g.studentId,studentId)&&same(g.yearId,yearId)&&same(g.classId,classId));
 const by=new Map();
 for(const g of list){
  const id=String(g.subjectId??'');
  if(!id)continue;
  if(!by.has(id)){const subject=(subjects||[]).find(x=>same(x.id,g.subjectId));by.set(id,{subjectId:g.subjectId,subjectName:subject?.name||id,t1:null,t2:null,total:null});}
  const item=by.get(id),v=score(g.importedTotal??g.total??g.score);
  if(/الثاني/.test(String(g.term)))item.t2=v;else if(/الأول|الاول/.test(String(g.term)))item.t1=v;
 }
 const result=[...by.values()].map(x=>({...x,total:x.t1!=null&&x.t2!=null?x.t1+x.t2:null})).sort((a,b)=>a.subjectName.localeCompare(b.subjectName,'ar'));
 const complete=result.length>0&&result.every(x=>x.total!=null),average=complete?result.reduce((n,x)=>n+x.total,0)/result.length:null;
 return{subjects:result,complete,average,failed:complete?result.some(x=>x.total<passMark):false};
}
return{parse,history,classOrder,findClass,officialTermValue,reportClasses,audit};
});
