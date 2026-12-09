'use strict';
const assert=require('assert/strict');
const H=require('./ui-periods-harness.cjs');
function initialDb448(){return H.seed448(H.context448());}
async function calendar448(current,count=6,values={}){
 const days=current.v12?.schoolCalendar?.weekDays||H.context448().SchoolAcademicCore.days.slice(0,5);
 const harness=H.harness448({database:current,weekDays:days,values:{lessonsPerDay:count,weeklyPeriods:count*days.length,...values}});
 const result=await harness.save();
 assert.equal(result.error,null,'Calendar handler threw: '+result.error);
 assert.equal(result.saveCount,1,'Calendar did not commit: '+result.notifications.join(' | '));
 assert.equal(result.after.lessonPeriods.length,count,'Calendar must commit its matching period rows');
 return result.after;
}
function curriculum448(current,entries=[{subjectId:'SUB1',weeklyPeriods:6},{subjectId:'SUB2',weeklyPeriods:4}],classId='C1'){
 const ctx=H.context448(),after=H.copy(current);
 ctx.SchoolAcademicCore.setCurriculum(after,classId,entries);return after;
}
function packet448(before,after,name){return H.packet448(H.context448(),before,after,name);}
function currentSeventh448(current){
 const after=H.copy(current),ctx=H.context448(),slot=ctx.SchoolAcademicCore.slots(after)[6];assert(slot,'Requires eight-period school');
 after.timetable.push({id:'SYNTHETIC-HTTP-LESSON7',yearId:after.settings.academicYearId,classId:'C1',subjectId:'SUB1',staffId:'TEACHER1',day:after.v12.schoolCalendar.weekDays[0],period:7,start:slot.start,end:slot.end});
 return after;
}
module.exports={initialDb448,calendar448,curriculum448,packet448,currentSeventh448};
