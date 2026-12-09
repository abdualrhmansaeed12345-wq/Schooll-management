'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const engine = name => require('../../Resources/Raw/' + name + '.js');
const Setup = engine('school-setup-core'), Workspace = engine('workspace-core'), Profile = engine('sync-profile-core');
const Branch = engine('branches250-core'), Structure = engine('academic-structure292-core'), Academic = engine('academic-core');
const Import = engine('student-import-core'), Geography = engine('student-import-geography528-core'), Students = engine('student-management292-core');
const Attachments = engine('student-attachments292-core'), GradeImport = engine('grade-import-core332'), Policy = engine('grade-policy-core'), Grades = engine('grade-workflow-core');
const Closing = engine('year-closing292-core'), ERP = engine('erp-core'), Finance = engine('finance-core'), Fees = engine('fee-settings292-core');
const Accounts = engine('accounting-v56-core'), Ledger = engine('ledger250-core');
const financeModule=require('./finance.cjs');
const staffModule=require('./staff.cjs'), operations=require('./operations.cjs');
const {yearRoll}=require('./attendance.cjs');
const wizard = require('../Sync445/year-creation-ui-fixture.cjs');
const schoolId = 'SCH-QASIXYRS', schoolName = 'مدرسة الآفاق التجريبية';
const RealDate=Date;
function simulatedClock(iso) {
    const offset=RealDate.parse(iso+'T10:00:00Z')-RealDate.now();
    global.Date=class extends RealDate {
        constructor(...args){ super(...(args.length?args:[RealDate.now()+offset])); }
        static now(){return RealDate.now()+offset;}
    };
}
const genderName = {boys:'بنين',girls:'بنات'};
const same = (x,y) => String(x) === String(y);
const token = () => 'Q9' + crypto.randomBytes(13).toString('hex') + 'a!';
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value), {mode:0o600});
function periods(start) {
    return {start:start+'-09-01',end:(start+1)+'-08-31',term1Start:start+'-09-01',term1End:start+'-12-31',term2Start:(start+1)+'-01-01',term2End:(start+1)+'-05-31'};
}
function simulatedYear(start) {
    const {start:from,end:to,term1Start,term1End,term2Start,term2End} = periods(start);
    return {v1393tNewYearName:start+' / '+(start+1),v1393tNewYearStart:from,v1393tNewYearEnd:to,
        v1393tTerm1Start:term1Start,v1393tTerm1End:term1End,v1393tTerm2Start:term2Start,v1393tTerm2End:term2End};
}
async function school(output) {
    const pw = token(), username = 'schooladmin', security = token();
    Setup.ownerCredentials(username,pw,pw);
    const actor = {id:'ADM',username,name:'مدير مدرسة الآفاق التجريبية',role:'admin',active:true};
    await Workspace.securePassword(actor,pw,crypto.webcrypto);
    assert(await Workspace.verifyPassword(actor,pw,crypto.webcrypto));
    const d = {settings:{schoolName:Setup.schoolName(schoolName),academicYearId:1,baseCurrency:'YER',currency:'YER',timezone:'Asia/Aden',
        localSetupOwnerId:actor.id,localSetupPending:true,firstRunCompleted:true,firstRunSchoolSetupCompleted:true,dataModeChosen:true,
        academicBoundariesVersion:1,passMark:50,studentNumbering:{prefix:'QA',digits:5,start:1},...periods(2023)},
        users:[actor],years:[{id:1,name:'2023 / 2024',...periods(2023),active:true,status:'active',gradePolicy:{assessmentPolicy:Policy.validate(Policy.defaults())}}],
        classes:[],subjects:[],students:[],guardians:[],enrollments:[],classSubjects:[],classCurricula:[],staff:[],terms:[],grades:[],monthlyAssessments:[],v12:{}};
    Profile.apply(d,{schoolId,endpoint:'',token:security},false);
    assert(Setup.localOwnerAllowed(d,actor,false));
    write(path.join(output,'credentials.json'),{Username:username,Password:pw,SecurityCode:security});
    ERP.init(d); Accounts.init(d); Ledger.init(d); Closing.migrate(d); Students.ensure(d,actor);
    const branches = {};
    for (const key of Object.keys(genderName)) branches[key] = Branch.save(d,actor,{name:'فرع '+genderName[key],code:key.toUpperCase(),gender:key,classCapacity:65}).id;
    const profile = {name:schoolName,schoolName,configured:true,educationGender:'mixed',educationLayout306:'branches',
        genderPolicy404:{boysBranchId:branches.boys,girlsBranchId:branches.girls,autoCreateSections:false}};
    d.settings.schoolProfile = profile; d.v12.schoolProfile = {...profile};
    Structure.init(d);
    for (const k of Object.keys(branches)) Structure.applyGradeRange376(d,actor,{yearId:1,branchId:branches[k],minGrade:1,maxGrade:12,capacity:65,section:'أ'});
    Structure.saveTermPair(d,actor,{yearId:1,firstStart:d.years[0].term1Start,firstEnd:d.years[0].term1End,secondStart:d.years[0].term2Start,secondEnd:d.years[0].term2End});
    for(const [name,code] of [['اللغة العربية','AR'],['الرياضيات','MA']]) Structure.saveSubject(d,actor,{name,code});
    for(const cl of d.classes) Academic.setCurriculum(d,cl.id,d.subjects.map(s=>({subjectId:s.id,weeklyPeriods:4})));
    return {d,branches};
}
function studentBody(entry) {
    const names = entry.sex==='boys'?['أيمن','سليم','مازن','نبيل','سامر','زياد','عمر','ياسر']:['ريم','أروى','سارة','ليان','هند','مريم','رنا','أمل'];
    const i=entry.no, family=Math.floor((i-1)/2)+1, prefix=names[(i-1)%names.length];
    return {name:prefix+' سالم ناصر تجريبي'+i,studentNo:'QA'+String(i).padStart(5,'0'),gender:entry.sex==='boys'?'male':'female',
        guardianName:'سالم ناصر عائلة تجريبية'+family,guardianPhone:'000'+String(family).padStart(6,'0'),
        birthCertificateNo:'TEST-B-'+i,country:'اليمن',governorate:'محافظة تجريبية',directorate:'مديرية تجريبية'};
}
function intakePlan(pilot) {
    let n=0;const roster=[];
    for(const sex of ['boys','girls']) for(let grade=1;grade<=12;grade++){
        const count=pilot?2:[44,43,43,43,43,44,40,40,40,40,40,40][grade-1];
        for(let i=0;i<count;i++)roster.push({no:++n,sex,grade,start:1,returner:grade===2&&i===0,repeater:grade===4&&i===0});
    }
    for(let y=2;y<=6;y++)for(const sex of ['boys','girls'])for(let j=0;j<(pilot?1:30);j++)roster.push({no:++n,sex,grade:1,start:y});
    return roster;
}
async function enroll(d,rows,year,branches,out) {
    const classes=d.classes.filter(c=>same(c.yearId,year)&&c.active!==false&&!c.archived);
    const inputs=rows.map(e=>{
        const cl=classes.find(c=>same(c.branchId,branches[e.sex])&&Number(c.gradeOrder||c.order)===e.currentGrade);
        assert(cl,'Section for '+e.sex+' grade '+e.currentGrade+' year '+year);
        return {...studentBody(e),classId:cl.id,classOrder:e.currentGrade};
    });
    const before={...d}, result=await Import.prepare(d,inputs,{mode:'existing',duplicates:'update',actor:d.users[0],registrationDate:periods(2022+year).start},{yield:()=>Promise.resolve()});
    assert.equal(result.stats.invalid,0,JSON.stringify(result.preview.filter(x=>x.error).slice(0,2)));
    assert.equal(result.stats.added+result.stats.updated,rows.length);
    for(const k of ['students','guardians','studentGuardians292','enrollments','countries','governorates','directorates','uzlas']) d[k]=result[k];
    if (result.genderStructure404) throw Error('Unexpected automatic section creation');
    const witness=Geography.make(before,d,d.users[0]);if(witness)d.v12.operationLedger.push(witness);
    write(path.join(out,'intake-'+year+'.json'),inputs);
    return inputs;
}
async function grade(db, cohort, year, out) {
    const academic=2022+year, actor=db.users[0];
    const students=new Map(db.students.map(s=>[s.studentNo,s]));
    const inputFile=fs.openSync(path.join(out,'grades-'+year+'.jsonl'),'w',0o600);
    try {
        for(const term of [1,2])for(const [mode,ordinal] of [...(process.env.SCHOOL_COMPLETE_ACADEMICS==='1'?Policy.termMonths406(db,year,term===1?'الفصل الأول':'الفصل الثاني').map((_,n)=>['monthly',n+1]):[['monthly',1],['monthly',2]]),['term',0]]){
            const input=[];
            for(const e of cohort)for(const subject of db.subjects){
                const body=studentBody(e),p=students.get(body.studentNo);assert(p);
                const fail=e.repeater&&year===1, points=fail?5:26+(e.no%12);
                const values=mode==='monthly'?{practical:points,assignments:fail?3:15+(e.no%5),oral:fail?3:14+(e.no%6),attendanceScore:fail?5:18}:{termExam:fail?4:22+(e.no%8)};
                input.push({studentNo:body.studentNo,name:p.name,subject:subject.name,gradeOrder:e.currentGrade,term:String(term),mode,monthNumber:ordinal||'',values});
            }
            for(const row of input)fs.writeSync(inputFile,JSON.stringify(row)+'\n');
            const plan=await GradeImport.prepare(db,actor,input,{months:{'الفصل الأول':Policy.termMonths406(db,year,'الفصل الأول'),'الفصل الثاني':Policy.termMonths406(db,year,'الفصل الثاني')}}, {yield:()=>Promise.resolve()});
            assert.equal(plan.stats.invalid,0,JSON.stringify(plan.preview.filter(x=>x.error).slice(0,2)));
            assert.equal(plan.changes.length,input.length);
            const at=(term===1?academic+'-12-25':(academic+1)+'-05-25')+'T10:00:00.000Z';
            const chosen=plan.changes.map(c=>{assert(c.priorId==null);const g={...c.grade,id:'GRADE-IMPORT332-'+crypto.randomUUID(),createdAt:at,updatedAt:at};db[c.table].push(g);return g;});
            const batch=await Grades.prepareImportedBatch390(db,actor,chosen,{id:()=> 'GRADE-IMPORT387-'+crypto.randomUUID(),batchId:'GW336-IMPORT387-'+crypto.randomUUID(),at,
                yieldUi:()=>Promise.resolve()});
            db.monthlyAssessments=batch.monthlyAssessments;db.grades=batch.grades;db.v12=batch.v12;
        }
    } finally {fs.closeSync(inputFile);}
    const issues=Policy.readiness(db,year);
    assert.equal(issues.length,0,JSON.stringify(issues.slice(0,2)));
}
function addMedia(db, cohort, folder, year) {
    const byCode=new Map(db.students.map(s=>[s.studentNo,s])),review=[];
    for(const entry of cohort){
        const s=byCode.get(studentBody(entry).studentNo);
        for(const typeId of ['studentPhoto','birthCertificate','guardianId']){
            const bytes=fs.readFileSync(path.join(folder,s.studentNo+'-'+typeId+'.png'));
            const file={name:s.studentNo+'.png',mime:'image/png',size:bytes.length,data:'data:image/png;base64,'+bytes.toString('base64')};
            const row=Attachments.create(db,db.users[0],{studentId:s.id,typeId,yearId:year,ownerId:typeId==='guardianId'?s.guardianId:s.id,
                administrationOnly700:typeId==='guardianId'},file,periods(2022+year).start+'T09:00:00Z');
            if(row.status==='pending_review')review.push(row.id);
        }
    }
    for(let i=0;i<review.length;i+=100)Attachments.reviewMany645(db,db.users[0],review.slice(i,i+100),'approved','مطابقة وثائق الاختبار',periods(2022+year).start+'T10:00:00Z');
}
function activeRows(roster,y) {
    return roster.filter(e=>e.start<=y && !(e.returner&&(y===2||y===3))).map(e=>({...e,currentGrade:e.grade+y-e.start-(e.repeater&&y>1?1:0)})).filter(e=>e.currentGrade<=12);
}
async function main() {
    const [dir,media,flag]=process.argv.slice(2);if(!dir||!media)throw Error('Usage: node school.cjs NEW_OUT MEDIA [--pilot]');
    const output=path.resolve(dir),pilot=flag==='--pilot',resume=process.argv.includes('--resume');if(!resume)fs.mkdirSync(output,{mode:0o700});
    const checkpoint=path.join(output,'in-progress.json'),prior=resume?JSON.parse(fs.readFileSync(checkpoint,'utf8')):null;
    simulatedClock('2023-09-01');
    const roster=intakePlan(pilot);const initial=prior?{d:prior.d,branches:prior.branches}:await school(output);let d=initial.d;
    const logo='data:image/png;base64,'+fs.readFileSync(path.join(media,'school.png')).toString('base64');
    d.settings.schoolLogo=logo;d.settings.schoolProfile.logo=logo;d.v12.schoolProfile.logo=logo;
    const stats=prior?.stats||[],funds=prior?.funds||financeModule.initialize(d),staffRoles=prior?.staffRoles||await staffModule.staff(d,initial.branches,funds),resources=prior?.resources||operations.initialize(d);
    for(let year=prior?.year||1;year<=6;year++){
        const start=2022+year,cohort=activeRows(roster,year),newRows=cohort.filter(e=>e.start===year);
        simulatedClock(start+'-10-10');
        console.log('Year',year,'intake',cohort.length);
        if(!prior||year!==prior.year){
        await enroll(d,cohort,year,initial.branches,output);
        addMedia(d,newRows,path.resolve(media),year);
        if(process.env.SCHOOL_COMPLETE_ACADEMICS==='1'){
            const ids=new Map(d.students.map(s=>[s.studentNo,s.id]));
            for(const e of newRows){
                const id=ids.get(studentBody(e).studentNo);
                Students.saveHealth(d,d.users[0],id,{medicalNotes:'بيان صحي تجريبي للاختبار',allergies:e.no%11===0?'حساسية تجريبية مسجلة':'',emergencyContact:studentBody(e).guardianPhone});
                Students.addNote(d,d.users[0],id,{yearId:year,category:'behavior',body:'ملاحظة تربوية تجريبية عند التسجيل',confidential:e.no%7===0});
            }
        }
        if(year===4)for(const row of cohort.filter(e=>e.returner)){
            const number=studentBody(row).studentNo,student=d.students.find(s=>s.studentNo===number);
            for(const [name,type] of [['external2','previousCertificate'],['external3','previousCertificate'],['return','transferLetter']]){
                const bytes=fs.readFileSync(path.join(media,number+'-'+name+'.png'));
                const file={name:number+'-'+name+'.png',mime:'image/png',size:bytes.length,data:'data:image/png;base64,'+bytes.toString('base64')};
                const input={studentId:student.id,typeId:type,yearId:year,administrationOnly700:true};
                const previous=d.studentAttachments292.find(a=>same(a.studentId,student.id)&&a.typeId===type&&a.current!==false);
                const doc=previous?Attachments.replace(d,d.users[0],previous.id,{...input,reason:'تحديث كشف المدرسة الخارجية للسنة التالية مع حفظ الكشف السابق'},file):
                    Attachments.create(d,d.users[0],input,file);
                if(doc.status==='pending_review')Attachments.reviewMany645(d,d.users[0],[doc.id],'approved','مطابقة وثيقة المدرسة الخارجية التجريبية');
            }
        }
        await staffModule.accounts(d,year===1?staffRoles:[],output,funds);
        if(process.env.SCHOOL_RESUMABLE==='1'){
            write(checkpoint+'.tmp',{d,stats,year,branches:initial.branches,funds,staffRoles,resources});
            fs.renameSync(checkpoint+'.tmp',checkpoint);
        }
        }
        console.log('Year',year,'billing and collections');
        const financeTotals={...financeModule.year(d,year,funds,cohort),...staffModule.payroll(d,year,funds),...operations.annual(d,year,resources,funds)};
        if(process.env.SCHOOL_COMPLETE_ACADEMICS==='1'){
            const teachers=d.staff.filter(s=>s.type==='معلم');
            for(const [index,c] of d.classes.filter(c=>same(c.yearId,year)&&c.active!==false).entries()){
                const branch=teachers.filter(t=>same(t.branchId,c.branchId));
                for(const [i,subject] of d.subjects.entries())Academic.assign(d,c.id,[subject.id],branch[(i+index)%branch.length].id);
            }
            const schedule=Academic.generateAll(d);financeTotals.generatedLessons=schedule.added;financeTotals.timetableIssues=schedule.issues.length;
        }
        console.log('Year',year,'attendance');
        Object.assign(financeTotals,yearRoll(d,d.classes.filter(c=>same(c.yearId,year)&&c.active!==false),year,start));
        console.log('Year',year,'grade import and review');
        if(process.env.SCHOOL_COMPLETE_ACADEMICS==='1')for(const term of ['الفصل الأول','الفصل الثاني']){
            const monthlyPeriods=Policy.termMonths406(d,year,term).length;
            Policy.installScope326(d,year,{term},{...Policy.policy(d,year,{term}),monthlyPeriods},d.users[0]);
        }
        await grade(d,cohort,year,output);
        const byCode=new Map(d.students.map(s=>[s.studentNo,s]));
        const grad=cohort.filter(e=>e.currentGrade===12),outbound=cohort.filter(e=>e.returner&&year===1);
        for(const e of [...grad,...outbound]){
            const status=e.currentGrade===12?'graduated':'transferred_out';
            Students.transition(d,d.users[0],byCode.get(studentBody(e).studentNo).id,{status,yearId:year,reason:'اعتماد '+(status==='graduated'?'تخرج':'نقل خارجي')+' في المدرسة التجريبية',documentNo:'TEST-'+year+'-'+e.no,effectiveDate:(start+1)+'-06-01'});
        }
        const yearStats={...financeTotals,year:start+' / '+(start+1),enrolled:cohort.length,new:newRows.length,graduate:grad.length,departed:outbound.length,
            returned:cohort.filter(e=>year===4&&e.returner).length,bySex:{}};
        for(const key of Object.keys(genderName))yearStats.bySex[key]={enrolled:cohort.filter(e=>e.sex===key).length,
            graduates:grad.filter(e=>e.sex===key).length,grades:Array.from({length:12},(_,n)=>cohort.filter(e=>e.sex===key&&e.currentGrade===n+1).length)};
        stats.push(yearStats);
        console.log('Year',year,'opening target and closing source');
        const ready=await engine('close-readiness268').pendingAsync378(d,{yearId:year,from:d.years.find(y=>same(y.id,year)).start,to:d.years.find(y=>same(y.id,year)).end},{});
        assert.equal(ready.length,0,JSON.stringify(ready).slice(0,3500));
        const created=await wizard.create(d,{copyStructure449:true,sourceYearId:year,formValues:simulatedYear(start+1),
            reviewedStudents:cohort.map(e=>({studentId:byCode.get(studentBody(e).studentNo).id,action:'auto',note:'مراجعة نهاية السنة التجريبية'}))});
        d=created.after;
        const destination=d.settings.academicYearId;
        assert.equal(Number(destination),year+1);
        if(year<6)Academic.copyYear(d,year,destination,true);
        const review=Closing.preview(d,d.users[0],{fromYearId:year,toYearId:destination});
        assert.equal(review.issues.length,0,JSON.stringify(review.issues.slice(0,4)));
        Closing.commit(d,d.users[0],{fromYearId:year,toYearId:destination,previewSignature:review.signature,policy:review.policy});
        assert(Closing.closed(d,year));
        Object.assign(yearStats,financeModule.distribute(d,year,funds));
        write(path.join(output,'annual-stats.json'),stats);
        if(process.env.SCHOOL_CHECKPOINT_DIR)write(path.join(process.env.SCHOOL_CHECKPOINT_DIR,'school-year-'+year+'.json'),d);
    }
    for(const e of roster.filter(e=>e.returner)){
        const s=d.students.find(s=>s.studentNo===studentBody(e).studentNo);
        assert.deepEqual(d.enrollments.filter(x=>same(x.studentId,s.id)).map(x=>Number(x.yearId)).sort(),[1,4,5,6]);
    }
    assert.equal(new Set(d.students.map(s=>s.studentNo)).size,roster.length);
    assert.equal(d.studentAttachments292.length,roster.length*3+6);
    assert.equal(d.v12.yearClosings.filter(x=>x.status==='posted').length,6);
    write(path.join(output,'school.json'),d);
    console.log('Completed',d.students.length,'permanent files and',d.enrollments.length,'enrollments');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
