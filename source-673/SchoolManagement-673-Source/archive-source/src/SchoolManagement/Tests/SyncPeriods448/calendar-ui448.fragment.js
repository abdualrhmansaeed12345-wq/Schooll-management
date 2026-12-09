// Plan calendar changes before touching the local database or its sync snapshot.
function calendarPlan448(db,input,weekDays){
 const C=w.SchoolAcademicCore,integer=(value,min,max,label)=>{const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)throw Error(label+' يجب أن يكون عددًا صحيحًا من '+min+' إلى '+max+'.');return n;};
 if(!C?.slots)throw Error('خدمة أوقات الحصص غير متاحة. أعد فتح التطبيق وحاول مجددًا.');
 const count=integer(input.lessonsPerDay,1,12,'عدد الحصص اليومية'),duration=integer(input.lessonMinutes,5,180,'مدة الحصة'),
  breakAfter=integer(input.breakAfter,1,count,'موعد الاستراحة'),breakMinutes=integer(input.breakMinutes,0,120,'مدة الاستراحة'),
  weeklyPeriods=integer(input.weeklyPeriods,1,84,'الحصص الأسبوعية'),maxSubjectPerDay=integer(input.maxSubjectPerDay,1,count,'الحد اليومي للمادة');
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.dayStart))throw Error('حدد وقت بداية اليوم الدراسي بصورة صحيحة.');
 if(!weekDays.length||new Set(weekDays).size!==weekDays.length||weekDays.some(day=>!C.days.includes(day)))throw Error('حدد أيام الدراسة بصورة صحيحة.');
 if(weeklyPeriods>count*weekDays.length)throw Error('الحد الأسبوعي يتجاوز سعة أيام الدراسة ('+(count*weekDays.length)+' حصة).');
 const changes={weeklyPeriods,maxSubjectPerDay,lessonCount:count,schoolDayStart:input.dayStart,lessonDurationMinutes:duration,periodDuration:duration,classDuration:duration,breakAfterPeriod:breakAfter,breakMinutes};
 const calendar={...(db.v12?.schoolCalendar||{}),weekDays:weekDays.slice(),dayStart:input.dayStart,lessonsPerDay:count,lessonMinutes:duration,breakAfter,breakMinutes};
 const view={...db,settings:{...db.settings,...changes},v12:{...db.v12,schoolCalendar:calendar}},slots=C.slots(view);
 if(slots.some(row=>Number(row.end.split(':')[0])>=24))throw Error('الحصص تتجاوز نهاية اليوم؛ عدّل وقت البداية أو المدة أو عدد الحصص.');
 const current=(db.timetable||[]).filter(row=>C.inYear(row,db.settings?.academicYearId)),conflicts=new Map(),weekly=new Map(),daily=new Map();
 const add=(row,reason)=>{if(!conflicts.has(row))conflicts.set(row,reason);};
 for(const row of current){
  if(!weekDays.includes(row.day))add(row,'اليوم خارج أيام الدراسة المحددة');
  if(!Number.isInteger(Number(row.period))||Number(row.period)<1||Number(row.period)>count)add(row,'رقم الحصة خارج العدد اليومي الجديد');
  const classKey=String(row.classId),dayKey=JSON.stringify([classKey,row.day,String(row.subjectId)]);
  if(!weekly.has(classKey))weekly.set(classKey,[]);weekly.get(classKey).push(row);
  if(!daily.has(dayKey))daily.set(dayKey,[]);daily.get(dayKey).push(row);
 }
 for(const list of weekly.values())if(list.length>weeklyPeriods)for(const row of list)add(row,'جدول الفصل يتجاوز الحد الأسبوعي الجديد');
 for(const list of daily.values())if(list.length>maxSubjectPerDay)for(const row of list)add(row,'حصص المادة في اليوم تتجاوز الحد الجديد');
 if(conflicts.size){
  const names=new Map((db.classes||[]).map(row=>[String(row.id),row.name||row.id]));
  const details=[...conflicts].slice(0,10).map(([row,reason])=>(names.get(String(row.classId))||row.classId)+'، '+row.day+'، الحصة '+row.period+' ('+reason+')').join('؛ ');
  throw Error('لم تُحفظ الإعدادات. عدّل الحصص المتعارضة في جدول السنة الحالية ثم أعد الحفظ: '+details+(conflicts.size>10?'؛ و'+(conflicts.size-10)+' حصص أخرى.':'.'));
 }
 return {changes,calendar,periods:slots.map(row=>({id:row.period,number:row.period,start:row.start,end:row.end,duration}))};
}
function bindCalendar448(){
 const count=$('cfg_lessonsPerDay'),weekly=$('cfg_weeklyPeriods');if(!count||!weekly)return;
 const days=()=>d.querySelectorAll('[data-cfg-day]:checked').length;
 let capacity=Number(count.value)*days();
 const update=()=>{const next=Number(count.value)*days();if(!Number.isInteger(next)||next<1||next>84)return;if(Number(weekly.value)===capacity)weekly.value=String(next);weekly.max=String(next);capacity=next;};
 count.addEventListener('input',update);d.querySelectorAll('[data-cfg-day]').forEach(field=>field.addEventListener('change',update));
}
