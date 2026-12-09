(function (root) {
'use strict';
const D = root.SchoolDelta250;
const rows = (db, key) => Array.isArray(db?.[key]) ? db[key] : [];
const text = value => String(value ?? ''), same = (a, b) => text(a) === text(b);
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const helper = () => root.SchoolGenderClasses257;
const tables = ['gradeLevels292', 'classes', 'classCurricula'];
const auditTables = ['academicStructureAudit292', 'operationLedger'];
const profile = db => ({...db.settings?.schoolProfile, ...db.v12?.schoolProfile});

// Reconstruct only the new policy-created definitions. Existing students,
// enrollments, subjects and financial records are never copied or changed here.
// The augmented before image is internal to this validation call; SQL still
// commits the original wire delta against its original revision and identity.
function prepare(input) {
    const before = input.before, after = input.after;
    const actor = rows(before, 'users').find(user => same(user.id, input.actor?.id));
    if (!actor) throw Error('حساب منفذ سياسة الطلاب غير موجود.');
    input={...input,actor};
    if(input.yearCreationAfter389 || input.yearLifecycleAfter391 || input.compactYearCreation389) return {input, gradeCreated:false};
    const oldClasses = new Map(rows(before, 'classes').map(row => [text(row.id), row]));
    const created = rows(after, 'classes').filter(row => !oldClasses.has(text(row.id)) &&
        text(row.id).startsWith('CLASS-GENDER404-'));
    if (!created.length) return {input, gradeCreated: false};
    if (!helper()?.planIntake || !helper()?.applyIntakePlan) throw Error('حارس سياسة الطلاب غير جاهز.');

    const work = {...before, settings: {...before.settings}, v12: {...before.v12}};
    // A prior local settings save can share an offline delta with the first
    // intake. The independent metadata guard still validates that settings edit.
    if (after.settings && Object.hasOwn(after.settings, 'schoolProfile')) work.settings.schoolProfile = after.settings.schoolProfile;
    if (after.v12 && Object.hasOwn(after.v12, 'schoolProfile')) work.v12.schoolProfile = after.v12.schoolProfile;
    const introduced = Object.fromEntries(tables.map(key => [key, new Map()]));
    const introducedAudits = Object.fromEntries(auditTables.map(key => [key, new Map()]));
    const expectedIds = new Set();
    for (const target of created.slice().sort((a, b) => text(a.createdAt).localeCompare(text(b.createdAt)) || text(a.id).localeCompare(text(b.id)))) {
        if (!target.genderPolicySourceClassId404 || !Number.isFinite(Date.parse(target.createdAt)))
            throw Error('شعبة سياسة الطلاب تحتاج مصدرها وتاريخ إنشائها.');
        const plan = helper().planIntake(work, target.genderPolicySourceClassId404, target.gender, {
            actor, yearId: target.yearId || target.academicYearId, allowCreate: true, at: target.createdAt
        });
        if (!same(plan.target.id, target.id) || !plan.additions.classes.length || !D.equal(plan.target, target))
            throw Error('الشعبة الجديدة لا تطابق خطة سياسة الطلاب المعتمدة.');
        const counts = Object.fromEntries(auditTables.map(key => [key, rows(work.v12, key).length]));
        helper().applyIntakePlan(work, plan, actor);
        for (const key of tables) for (const row of plan.additions[key]) {
            if (introduced[key].has(text(row.id))) throw Error('تعريف سياسة الطلاب مكرر.');
            introduced[key].set(text(row.id), row);
        }
        for (const key of auditTables) for (const row of rows(work.v12, key).slice(counts[key])) {
            if (introducedAudits[key].has(text(row.id))) throw Error('تدقيق سياسة الطلاب مكرر.');
            introducedAudits[key].set(text(row.id), row);
        }
        expectedIds.add(text(target.id));
    }
    for (const key of tables) {
        const actual = new Map();
        for (const row of rows(after, key)) {
            if (actual.has(text(row.id))) throw Error('معرف التعريف الأكاديمي مكرر.');
            actual.set(text(row.id), row);
        }
        for (const [id, expected] of introduced[key]) if (!D.equal(expected, actual.get(id)))
            throw Error('تعريف الشعبة أو الصف أو موادها لا يطابق خطة سياسة الطلاب.');
    }
    for (const key of auditTables) {
        const actual = new Map();
        for (const row of rows(after.v12, key)) {
            if (actual.has(text(row.id))) throw Error('معرف التدقيق مكرر.');
            actual.set(text(row.id), row);
        }
        for (const [id, expected] of introducedAudits[key]) if (!D.equal(expected, actual.get(id)))
            throw Error('إنشاء الشعب يحتاج تدقيق الخطة المطابق دون تغيير.');
    }
    if (expectedIds.size !== created.length) throw Error('خطة إنشاء الشعب غير مكتملة.');
    work.settings = before.settings;
    if (before.v12 && Object.hasOwn(before.v12, 'schoolProfile')) work.v12.schoolProfile = before.v12.schoolProfile;
    else delete work.v12.schoolProfile;
    // Re-diff just these small definition/audit collections so an initial empty
    // collection and a sequence of individual row deltas use the same contract.
    const verifiedPaths = new Set(tables.concat(auditTables.map(key => 'v12.' + key)));
    const changes = (input.changes || []).filter(change => !verifiedPaths.has(
        change.path?.[0] === 'v12' ? 'v12.' + change.path?.[1] : change.path?.[0]));
    const oldDefinitions = {}, newDefinitions = {};
    for (const key of tables) {
        oldDefinitions[key] = rows(work, key); newDefinitions[key] = rows(after, key);
    }
    oldDefinitions.v12 = {}; newDefinitions.v12 = {};
    for (const key of auditTables) {
        oldDefinitions.v12[key] = rows(work.v12, key); newDefinitions.v12[key] = rows(after.v12, key);
    }
    changes.push(...D.diff(oldDefinitions, newDefinitions));
    return {input: {...input, before: work, actor, changes}, gradeCreated: introduced.gradeLevels292.size > 0};
}

function validateCorrections526({before,after,actor}){
 const D=root.SchoolDelta250,G=helper(),prior=rows(before.v12,'operationLedger'),next=rows(after.v12,'operationLedger');
 // Identical verified lazy pages are already proven equal by the shared delta engine.
 if(D.equal(prior,next))return;
 const old=new Map(prior.map(a=>[text(a.id),a])),nextById=new Map();
 for(const a of next){const id=text(a.id);if(!nextById.has(id))nextById.set(id,[]);nextById.get(id).push(a);}
 for(const audit of old.values())if(audit.kind==='studentGender526'&&!(nextById.get(text(audit.id))||[]).some(a=>D.operationEqual(a,audit)))throw Error('تدقيق تصحيح الجنس السابق ثابت ولا يحذف.');
 const fresh=next.filter(a=>a.kind==='studentGender526'&&!old.has(text(a.id)));if(!fresh.length)return;
 const work={...before,students:rows(before,'students').map(s=>({...s})),enrollments:rows(before,'enrollments').map(e=>({...e})),v12:{...before.v12,operationLedger:rows(before.v12,'operationLedger').slice()}},ids=new Set();
 for(const audit of fresh){
  const expected=G.correctStudent526(work,actor,{studentId:audit.studentId,gender:audit.after?.student?.gender,classId:audit.after?.enrollment?.classId,yearId:audit.yearId,reason:audit.reason,id:audit.id,at:audit.at});
  if(!D.operationEqual(expected,audit))throw Error('تصحيح الجنس أو قيده لا يطابق التدقيق والمنفذ الأصلي.');ids.add(text(audit.studentId));
 }
 for(const table of ['students','enrollments'])for(const row of rows(work,table).filter(r=>ids.has(text(table==='students'?r.id:r.studentId))))if(!rows(after,table).some(a=>same(a.id,row.id)&&D.operationEqual(a,row)))throw Error('تصحيح الجنس والشعبة لا يغيّر هوية الطالب أو أي قيد تاريخي.');
}
function validateIntakes(input) {
    validateCorrections526(input);
    const before = input.before, after = input.after, actor = input.actor;
    const p = profile(after);
    // Schools that have never configured a gender policy retain their existing
    // admission contract. Configured restrictions apply only to new/current
    // intakes, never to printing or unchanged historical enrollments.
    if (!p.genderPolicy404 && !['boys', 'girls'].includes(p.educationGender) &&
        !['classes', 'separate'].includes(p.educationLayout306)) return;
    const G = helper(); if (!G) throw Error('حارس سياسة الطلاب غير جاهز.');
    const studentMap = new Map(rows(after, 'students').map(row => [text(row.id), row]));
    const oldEnrollments = new Map(rows(before, 'enrollments').map(row => [text(row.id), row]));
    const checked = new Set();
    const verify = (student, classId, yearId) => {
        if (!student || !classId || !yearId) return;
        const key = JSON.stringify([student.id, classId, yearId]); if (checked.has(key)) return;
        checked.add(key);
        if (!same(G.resolve(after, classId, student.gender || student.sex, {actor, yearId}), classId))
            throw Error('قيد الطالب لا يطابق شعبة الجنس المحددة في سياسة الطلاب.');
    };
    for (const enrollment of rows(after, 'enrollments')) {
        const old = oldEnrollments.get(text(enrollment.id));
        if (enrollment.active === false || enrollment.deletedAt ||
            old && same(old.studentId, enrollment.studentId) && same(old.classId, enrollment.classId) && same(old.yearId, enrollment.yearId)) continue;
        verify(studentMap.get(text(enrollment.studentId)), enrollment.classId, enrollment.yearId);
    }
    const oldStudents = new Map(rows(before, 'students').map(row => [text(row.id), row]));
    for (const student of rows(after, 'students')) {
        const old = oldStudents.get(text(student.id));
        if (old && same(old.gender || old.sex, student.gender || student.sex) && same(old.classId, student.classId)) continue;
        if ((student.active === false || student.deletedAt) && old && same(old.classId, student.classId)) continue;
        const enrollment = rows(after, 'enrollments').find(row => same(row.studentId, student.id) && same(row.yearId, after.settings?.academicYearId) && row.active !== false && !row.deletedAt);
        if (enrollment) verify(student, enrollment.classId, enrollment.yearId);
        else if (old && !same(old.classId, student.classId)) throw Error('تغيير فصل الطالب يحتاج قيداً في السنة الحالية؛ لا تنقل مرجع قيده التاريخي وحده.');
        else if (!old) {
            const clazz = rows(after, 'classes').find(row => same(row.id, student.classId));
            if (clazz) verify(student, clazz.id, clazz.yearId || clazz.academicYearId || after.settings?.academicYearId);
        }
    }
}

function project(db, out) {
    const p = profile(db), policy = p.genderPolicy404;
    if (!policy && !p.educationGender && !p.educationLayout306) return;
    const years = new Set(rows(out, 'years').map(row => text(row.id)));
    // An authorized branch manager may legitimately have no copied classes
    // yet in a new/manual academic year. The office projection already limits
    // v12.branches250 to that user's active assigned branch; reuse only those
    // proven-visible definitions, never the complete school's branch list.
    const declared = new Set(rows(db, 'branches').concat(rows(db.v12, 'branches250'))
        .filter(row => row && row.active !== false && !row.deletedAt && !row.archivedAt)
        .map(row => text(row.id)).filter(Boolean));
    const visibleClasses = rows(out, 'classes').map(row => text(row.branchId)).filter(Boolean);
    const scopedAssignments = rows(out.v12, 'branches250')
        .filter(row => row && row.active !== false && !row.deletedAt && !row.archivedAt)
        .map(row => text(row.id)).filter(id => declared.has(id));
    const branches = new Set([...visibleClasses, ...scopedAssignments]);
    const publicProfile = {};
    for (const key of ['educationGender', 'educationLayout306']) if (Object.hasOwn(p, key)) publicProfile[key] = copy(p[key]);
    if (policy) publicProfile.genderPolicy404 = {
        version: 1, autoCreateSections: out.settings?.officeScoped === true && policy.autoCreateSections === true,
        boysBranchId: branches.has(text(policy.boysBranchId)) ? policy.boysBranchId : '',
        girlsBranchId: branches.has(text(policy.girlsBranchId)) ? policy.girlsBranchId : '',
        rules: rows(policy, 'rules').filter(rule => years.has(text(rule.yearId)) &&
            (!rule.branchId || branches.has(text(rule.branchId)))).map(rule => ({
                yearId: rule.yearId, branchId: rule.branchId || '', gradeOrder: rule.gradeOrder ?? null, mode: rule.mode
            }))
    };
    const branchFields = ['id', 'name', 'gender', 'active', 'status', 'deletedAt', 'archivedAt'];
    const byId = new Map(rows(db, 'branches').concat(rows(db.v12, 'branches250')).map(row => [text(row.id), row]));
    out.branches = [...byId.values()].filter(row => branches.has(text(row.id))).map(row =>
        Object.fromEntries(branchFields.filter(key => Object.hasOwn(row, key)).map(key => [key, copy(row[key])])));
    out.settings = {...out.settings, schoolProfile: publicProfile};
}

root.SchoolNativeGender404 = {prepare, validateIntakes, project};
})(typeof window === 'undefined' ? globalThis : window);
