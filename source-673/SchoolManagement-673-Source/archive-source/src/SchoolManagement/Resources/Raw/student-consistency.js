(function (w) {
'use strict';

const studentSnapshots = new Map();
const guardianSnapshots = new Map();
let databaseRef = null;
let reconciling = false;
let reconcileDatabase403 = null;
function write403(object,field,value){w.SchoolLocalCheckpoint403?.recordWrite(reconcileDatabase403,object,field);object[field]=value;}

const text = value => String(value == null ? '' : value).trim().replace(/\s+/g, ' ');
const key = value => String(value == null ? '' : value);
const rows = (db, name) => Array.isArray(db && db[name]) ? db[name] : [];
const now = () => new Date().toISOString();

function studentSnapshot(row) {
  return {
    name: text(row && row.name), fullName: text(row && row.fullName), classId: key(row && row.classId),
    guardianId: key(row && row.guardianId), phone: text(row && row.phone), studentNo: text(row && (row.studentNo || row.code)),
    status: text(row && row.status), birthDate: text(row && row.birthDate), gender: text(row && row.gender)
  };
}

function guardianSnapshot(row) {
  return {
    name: text(row && row.name), fullName: text(row && row.fullName), phone: text(row && (row.phone || row.mobile)),
    altPhone: text(row && row.altPhone), relation: text(row && row.relation), nationalId: text(row && row.nationalId)
  };
}

function changed(a, b) {
  if (!a || !b) return true;
  return Object.keys(b).some(name => a[name] !== b[name]);
}

function canonicalName(row, before) {
  const name = text(row && row.name), fullName = text(row && row.fullName);
  if (!before) return fullName || name;
  const nameChanged = name !== before.name, fullChanged = fullName !== before.fullName;
  if (nameChanged && !fullChanged) return name || fullName;
  if (fullChanged && !nameChanged) return fullName || name;
  if (nameChanged && fullChanged && name === fullName) return name;
  return fullName || name;
}

function setName(row, value) {
  if (!row || !value) return false;
  let didChange = false;
  if (text(row.name) !== value) { write403(row, 'name', value); didChange = true; }
  if (text(row.fullName) !== value) { write403(row, 'fullName', value); didChange = true; }
  return didChange;
}

function nextId(list) {
  if (typeof w.schoolV6NextId === 'function') {
    try { return w.schoolV6NextId(list); } catch (_) {}
  }
  return list.reduce((max, row) => Math.max(max, Number(row && row.id) || 0), 0) + 1;
}

function activeYearId(db) {
  return db && db.settings && db.settings.academicYearId || (rows(db, 'years').find(year => year && year.active && !year.archived) || {}).id || '';
}

function updateEnrollment(db, student, before) {
  const yearId = activeYearId(db), classId = student.classId;
  // Reconciliation never registers a student in a new year or changes portal records.
  if (!yearId || !classId || !before || before.classId === key(classId) || db.settings?.portalScoped === true) return false;
  const list = rows(db, 'enrollments');
  let enrollment = list.find(row => key(row.studentId) === key(student.id) && key(row.yearId) === key(yearId));
  if (!enrollment) return false;
  if (key(enrollment.classId) === key(classId)) return false;
  write403(enrollment, 'classId', classId);
  write403(enrollment, 'updatedAt', now());
  return true;
}

function historicalScope452(db) {
  const proof = w.SchoolHistoricalImport452Core?.consistencyScope452?.(db);
  if (!proof) return null;
  // A historical import cannot absorb a previous unsaved identity edit. Its
  // canonical effects have already been checked by the shared import engine.
  if (databaseRef !== db) throw Error('احفظ بيانات الطلاب وأولياء الأمور قبل اعتماد النتائج التاريخية.');
  for (const [table, snapshots, snapshot] of [['students', studentSnapshots, studentSnapshot], ['guardians', guardianSnapshots, guardianSnapshot]]) {
    for (const pair of proof[table]) {
      const previous = snapshots.get(key(pair.id));
      if (pair.before === null ? !!previous : !previous || changed(previous, snapshot(pair.before)))
        throw Error('يوجد تعديل غير محفوظ على طالب أو ولي أمر في الكشف؛ احفظه أولًا ثم أعد المعاينة.');
    }
  }
  return Object.fromEntries(Object.entries(proof).map(([table, pairs]) => [table, new Set(pairs.filter(pair => pair.owned).map(pair => key(pair.id)))]));
}

function reconcile(database) {
  const db = database || w.db;
  if (!db || reconciling) return { students: 0, guardians: 0, related: 0 };
  const historical = historicalScope452(db);
  reconciling = true;reconcileDatabase403=db;
  try {
    if (databaseRef !== db) {
      databaseRef = db;
      studentSnapshots.clear();
      guardianSnapshots.clear();
    }
    write403(db, 'students', rows(db, 'students'));
    write403(db, 'guardians', rows(db, 'guardians'));
    write403(db, 'users', rows(db, 'users'));
    write403(db, 'enrollments', rows(db, 'enrollments'));

    const guardianChanges = new Set();
    const guardianById = new Map();
    db.guardians.forEach(guardian => {
      if (historical?.guardians.has(key(guardian.id))) { guardianById.set(key(guardian.id), guardian); return; }
      const id = key(guardian.id), before = guardianSnapshots.get(id), name = canonicalName(guardian, before);
      if (setName(guardian, name) || changed(before, guardianSnapshot(guardian))) guardianChanges.add(id);
      guardianById.set(id, guardian);
    });

    const changes = new Map();
    db.students.forEach(student => {
      if (historical?.students.has(key(student.id))) return;
      const id = key(student.id), before = studentSnapshots.get(id), originalName = text(student.name), originalFullName = text(student.fullName), name = canonicalName(student, before);
      let didChange = setName(student, name) || changed(before, studentSnapshot(student));
      const guardian = guardianById.get(key(student.guardianId));
      if (guardian) {
        const guardianName = text(guardian.fullName || guardian.name), guardianPhone = text(guardian.phone || guardian.mobile), relation = text(student.guardianRelation || guardian.relation);
        if (text(student.guardianName) !== guardianName) { write403(student, 'guardianName', guardianName); didChange = true; }
        if (text(student.guardianPhone) !== guardianPhone) { write403(student, 'guardianPhone', guardianPhone); didChange = true; }
        if (relation && text(student.guardianRelation) !== relation) { write403(student, 'guardianRelation', relation); didChange = true; }
        if (guardianChanges.has(key(guardian.id))) didChange = true;
      }
      if (updateEnrollment(db, student, before)) didChange = true;
      if (didChange) changes.set(id, { student, guardian, before, name, originalName, originalFullName });
    });

    // Reuse the same ordered child lists for guardian accounts and records.
    // Rebuild on every reconciliation so in-place edits and deletes are visible.
    const childrenByGuardian = new Map();
    db.students.forEach(student => { const id = key(student.guardianId), list = childrenByGuardian.get(id) || []; list.push(student); childrenByGuardian.set(id, list); });
    db.users.forEach(user => {
      if (historical?.users.has(key(user.id))) return;
      if (user.studentId != null) {
        const change = changes.get(key(user.studentId)), student = change && change.student;
        if (student) {
          const name = change.name;
          write403(user, 'name', name); write403(user, 'fullName', name);
          if (Object.prototype.hasOwnProperty.call(user, 'displayName')) write403(user, 'displayName', name);
          write403(user, 'classId', student.classId || '');
          write403(user, 'guardianId', student.guardianId || '');
          if (Object.prototype.hasOwnProperty.call(user, 'phone')) write403(user, 'phone', student.phone || '');
          write403(student, 'userId', user.id);
        }
      }
      if (user.guardianId != null && user.studentId == null) {
        const guardian = guardianById.get(key(user.guardianId));
        if (guardian) {
          const name = text(guardian.fullName || guardian.name);
          write403(user, 'name', name); write403(user, 'fullName', name);
          if (Object.prototype.hasOwnProperty.call(user, 'displayName')) write403(user, 'displayName', name);
          write403(user, 'phone', guardian.phone || guardian.mobile || '');
          write403(user, 'studentIds', (childrenByGuardian.get(key(guardian.id)) || []).map(student => student.id));
          write403(guardian, 'userId', user.id);
        }
      }
    });

    db.guardians.forEach(guardian => {
      if (historical?.guardians.has(key(guardian.id))) return;
      const children = childrenByGuardian.get(key(guardian.id)) || [];
      if (Array.isArray(guardian.studentIds)) write403(guardian, 'studentIds', children.map(student => student.id));
      if (Array.isArray(guardian.childrenIds)) write403(guardian, 'childrenIds', children.map(student => student.id));
      if (Array.isArray(guardian.childNames)) write403(guardian, 'childNames', children.map(student => text(student.fullName || student.name)));
    });

    // Only the live student/guardian profiles and their linked accounts above
    // share current identity aliases. Other collections are independent records:
    // resolve their studentId for display; never rewrite a saved operation image.
    const related = 0;
    studentSnapshots.clear();
    db.students.forEach(student => studentSnapshots.set(key(student.id), studentSnapshot(student)));
    guardianSnapshots.clear();
    db.guardians.forEach(guardian => guardianSnapshots.set(key(guardian.id), guardianSnapshot(guardian)));
    return { students: changes.size, guardians: guardianChanges.size, related };
  } finally {
    reconciling = false;reconcileDatabase403=null;
  }
}

function capture(database) {
  const db = database || w.db;
  if (!db) return;
  databaseRef = db;
  studentSnapshots.clear(); rows(db, 'students').forEach(row => studentSnapshots.set(key(row.id), studentSnapshot(row)));
  guardianSnapshots.clear(); rows(db, 'guardians').forEach(row => guardianSnapshots.set(key(row.id), guardianSnapshot(row)));
}

function checkpoint403(){const originalDatabase=databaseRef,students=new Map(studentSnapshots),guardians=new Map(guardianSnapshots);return()=>{databaseRef=originalDatabase;studentSnapshots.clear();for(const [id,row]of students)studentSnapshots.set(id,row);guardianSnapshots.clear();for(const [id,row]of guardians)guardianSnapshots.set(id,row);};}
// The year replayer may receive the same alias materialization that the real
// persister performs after the business action. Derive it through this exact
// routine, in a small detached identity view, and accept only matching fields.
function materializeYearAliases529(expected,actual){
 const fields={students:['id','name','fullName','classId','guardianId','phone','guardianName','guardianPhone','guardianRelation','studentNo','code','status','birthDate','gender','userId'],guardians:['id','name','fullName','phone','mobile','relation','userId','studentIds','childrenIds','childNames'],users:['id','name','fullName','displayName','studentId','guardianId','classId','phone','studentIds','role']};
 const allowed={students:['name','fullName','guardianName','guardianPhone','guardianRelation','userId'],guardians:['name','fullName','studentIds','childrenIds','childNames','userId'],users:['name','fullName','displayName','classId','guardianId','phone','studentIds']};
 const view={settings:{...expected.settings},enrollments:[]},clone=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const [table,keys]of Object.entries(fields))view[table]=rows(expected,table).map(row=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)&&row[k]!==undefined).map(k=>[k,clone(row[k])])));
 const undo=checkpoint403();try{reconcile(view);}finally{undo();}
 for(const [table,keys]of Object.entries(allowed)){
  const incoming=new Map(rows(actual,table).map(row=>[key(row.id),row])),canonical=new Map(view[table].map(row=>[key(row.id),row]));
  for(const row of rows(expected,table)){const next=incoming.get(key(row.id)),derived=canonical.get(key(row.id));if(!next||!derived)continue;for(const field of keys)if(Object.hasOwn(derived,field)&&Object.hasOwn(next,field)&&!equal(row[field],derived[field])&&equal(next[field],derived[field]))row[field]=clone(derived[field]);}
 }
 return expected;
}
w.SchoolStudentConsistency = { reconcile, capture, checkpoint403, materializeYearAliases529 };
capture(w.db);
})(window);
