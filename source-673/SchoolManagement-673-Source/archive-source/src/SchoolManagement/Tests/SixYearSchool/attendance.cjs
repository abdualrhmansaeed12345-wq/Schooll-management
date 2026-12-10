'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raw = path.resolve(__dirname,'../../Resources/Raw');
const Attendance = require(path.join(raw,'attendance-core.js'));
const Portal = require(path.join(raw,'portal-core.js'));
const Academic = require(path.join(raw,'academic-core.js'));

// Use the active screen's record/finalize handlers. The date and class selectors
// stand in for the operator; all attendance checks and mutations are original.
const screen = fs.readFileSync(path.join(raw,'attendance-ui.js'),'utf8');
function handler(start,end) {
    const left = screen.indexOf(start), right = screen.indexOf(end,left);
    if(left<0||right<0)throw Error('Attendance screen changed.');
    return screen.slice(left,right);
}
const record = screen.match(/^function record\(id,status,note\).*$/m)?.[0];
const finalize = handler('function finalize(confirm=false)', '\nfunction ');
const evaluate=new vm.Script(record+'\n'+finalize+'\n;({record,finalize})');
function takeAttendance(db, cls, date, roster) {
    const actor=db.users[0];
    roster=roster||Attendance.students(db,actor,cls.id);
    const allowed=Object.freeze(roster.slice());
    const year=Portal.year(db);
    if (!allowed.length || date<year.start || date>year.end || Portal.yearClosed(db,year.id))throw Error('Invalid roll date or scope.');
    const context={D:()=>db,U:()=>actor,A:{...Attendance,students:(data,user,id)=>{
        if(data!==db||user!==actor||id!==cls.id)throw Error('Changed attendance scope');
        return allowed;
    }},C:Portal,rows:key=>db[key]||[],selection:()=>cls.id,today:()=>date,canFinalize:()=>Attendance.admin(actor),
        assertDate:()=>{if(db.settings.academicYearId!==year.id)throw Error('Changed year');},
        w:{SchoolAcademicCore:Academic},records:cid=>(db.attendance||[]).filter(r=>Portal.inYear(db,r)&&String(r.classId)===String(cid)&&r.date===date),
        saveAttendance479:mutate=>mutate()};
    const actions=evaluate.runInNewContext(context);
    allowed.forEach((student,index)=>actions.record(student.id,index===0&&date.endsWith('03')?'غائب':index===1&&date.endsWith('07')?'متأخر':'حاضر',''));
    actions.finalize(true);
}
// Each date starts empty. Historical rows are disjoint by year/date. The form's
// same class-day dataset and the school's full leave ledger still govern every mark.
function yearRoll(db,classes,year,start) {
    if([...(db.attendance||[]),...(db.attendanceLocks||[]),...(db.grades||[]),...(db.monthlyAssessments||[])].some(r=>String(r.yearId)===String(year)))
        throw Error('Annual roll requires a new year before grades are collected.');
    const roll=classes.map(cls=>({cls,roster:Attendance.students(db,db.users[0],cls.id)}));
    const present=new Set();for(const {roster} of roll)for(const s of roster){if(present.has(String(s.id)))throw Error('Ambiguous annual roll');present.add(String(s.id));}
    const dayLabels=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    const norm=s=>s.normalize('NFKD').replace(/[\u064b-\u065f]/g,'').replace(/[أإآ]/g,'ا');
    const operating=new Set(Academic.calendar(db).weekDays.map(norm)),dates=[];
    for(let ms=Date.parse(start+'-09-01T00:00:00Z');ms<=Date.parse((start+1)+'-05-31T00:00:00Z');ms+=86400000){
        const date=new Date(ms);if(operating.has(norm(dayLabels[date.getUTCDay()])))dates.push(date.toISOString().slice(0,10));
    }
    if(dates.length<150)throw Error('Invalid teaching calendar');
    db.attendance??=[];db.attendanceLocks??=[];
    const scope={...db,grades:[],monthlyAssessments:[]};
    for(const date of dates)for(const {cls,roster} of roll){
        scope.attendance=[];scope.attendanceLocks=[];takeAttendance(scope,cls,date,roster);
        if(scope.attendanceLocks.length!==1)throw Error('Day not finalized');
        db.attendance.push(...scope.attendance);db.attendanceLocks.push(scope.attendanceLocks[0]);
    }
    if(process.env.SCHOOL_COMPLETE_ACADEMICS==='1'){
        const staffTime=require(path.join(raw,'staff-attendance-v56-core.js'));
        staffTime.init(db);
        if(db.staffAttendance.some(x=>String(x.yearId)===String(year)))throw Error('Duplicate annual staff attendance');
        const roster=staffTime.roster532(db);
        for(const [day,date] of dates.entries()){
            const slate={...db,staffAttendance:[],staffAttendanceDays:[],staffDeductions:[]};
            const at=date+'T13:30:00.000Z';
            for(const [i,s] of roster.entries()){
                const status=day%41===0&&i===3?'غائب':day%23===0&&i===5?'متأخر':'حاضر';
                staffTime.upsert(slate,db.users[0],{staffId:s.id,date,status,checkIn:status==='متأخر'?'07:52':'07:30',checkOut:'13:30'},at);
            }
            staffTime.finalizeDay(slate,db.users[0],date,{at,rosterPolicy532:1});
            db.staffAttendance.push(...slate.staffAttendance);db.staffAttendanceDays.push(...slate.staffAttendanceDays);db.staffDeductions.push(...slate.staffDeductions);
        }
    }
    return {teachingDays:dates.length,studentAttendanceDays:present.size*dates.length,classRolls:dates.length*roll.length};
}
module.exports={takeAttendance,yearRoll};
