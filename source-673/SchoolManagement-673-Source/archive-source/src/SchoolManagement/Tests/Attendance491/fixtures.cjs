'use strict';
const fs=require('node:fs'),path=require('node:path'),H=require('../AcademicOperations479/attendance-host.cjs'),N=require('../SyncPeriods448/ui-periods-harness.cjs');
const copy=H.copy,DAY='2026-11-02';
function setup({period=false,role='admin',count=2,...options}={}){
 const h=H.setup({period,role:role==='classHead'?'classHead':'admin',...options});
 if(role==='teacher'){h.db.settings.attendancePolicy.mode='teacher';h.db.users.push({id:'TEACHER491',username:'teacher491',name:'Synthetic Attendance Teacher',role:'teacher',staffId:'TEACH479',active:true});h.c.currentUser=h.db.users.at(-1);}
 for(let i=3;i<=count;i++){const student=copy(h.db.students.find(s=>s.id==='S1'));student.id='S'+i;student.name='Synthetic pupil '+i;h.db.students.push(student);const enrollment=copy(h.db.enrollments.find(e=>e.studentId==='S1'&&e.yearId===1));enrollment.id='EN491-'+i;enrollment.studentId=student.id;h.db.enrollments.push(enrollment);}
 h.c.SchoolAttendance.markup();return h;
}
function server(){const c=N.context448();c.SchoolPortalCore.today=()=>DAY;return c;}
function apply(c,db,u,op,offline=false){return copy(c.SchoolNativeApi337.portal({database:copy(db),actor:copy(u),operation:copy(op),serverDate362:DAY,attendanceLeaseVerified362:offline}).database);}
function project(c,db,u){return copy(c.SchoolNativeApi337.project({database:copy(db),actor:copy(u)}));}
function validate(c,before,after){return N.validate448(c,{...N.packet448(c,before,after,'ATT491'),actor:copy(before.users.find(u=>u.id==='ADM'))});}
function excuse(db){const e={id:'EXCUSE491',studentId:'S1',classId:'C1',yearId:1,date:DAY,status:'غائب بعذر',excused:true,locked:true,leaveRequestId:'REQ491',note:'سبب معتمد محفوظ',recordedByName:'Synthetic administrator',updatedBy:'ADM',updatedAt:'2026-11-02T06:00:00.000Z',source:'approved-leave'};db.attendance.push(e);return copy(e);}
module.exports={setup,server,apply,project,validate,copy,excuse,DAY};
