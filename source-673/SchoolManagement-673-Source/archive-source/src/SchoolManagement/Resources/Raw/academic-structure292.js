(function (w, d) {
    'use strict';
    if (w.SchoolAcademicStructure292) return;
    const C = () => w.SchoolAcademicStructure292Core;
    let readDatabase452 = null;
    const D = () => readDatabase452 || w.db || {};
    // Render structural defaults on a detached view. Event-driven writes and
    // grade-range previews retain the actual workspace and its identity guards.
    function readOnly452(action) {
        return function (...args) {
            if (readDatabase452) return action.apply(this, args);
            if (typeof C()?.readProjection452 !== 'function') throw Error('تعذر تجهيز عرض الهيكل الأكاديمي؛ أعد فتح التطبيق.');
            readDatabase452 = C().readProjection452(w.db || {});
            try { return action.apply(this, args); }
            finally { readDatabase452 = null; }
        };
    }
    const U = () => w.currentUser || {};
    const rows = key => Array.isArray(D()[key]) ? D()[key] : [];
    const same = (a, b) => a != null && b != null && String(a) === String(b);
    const active = row => !!row && row.active !== false && !row.deletedAt && !['archived', 'deleted', 'مؤرشف', 'محذوف'].includes(String(row.status || '').toLowerCase());
    const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const clone = value => w.SchoolLazyMedia723?.enabled() ? w.SchoolLazyMedia723.cloneJson(value) : typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
    const state = { tab: 'grades', yearId: '', branchId: '' };let rangePreview376=null;
    const name = row => row && (row.name || row.fullName || row.title) || '—';
    const branches = () => (D().v12 && Array.isArray(D().v12.branches250) ? D().v12.branches250 : rows('branches')).filter(active);
    const branchName = id => name(branches().find(x => same(x.id, id))) || 'كل المدرسة';
    const yearName = id => name(rows('years').find(x => same(x.id, id)));
    const stageName = id => name(rows('academicStages292').find(x => same(x.id, id)));
    const staffName = id => name(rows('staff').find(x => same(x.id, id)));
    const subjectName = id => name(rows('subjects').find(x => same(x.id, id)));
    const gradeName = id => name(rows('gradeLevels292').find(x => same(x.id, id)));
    const className = id => name(rows('classes').find(x => same(x.id, id)));
    const statusLabel = value => ({ active: 'نشط', stopped: 'موقوف', archived: 'مؤرشف', future: 'مستقبلي', open: 'مفتوح', review: 'مراجعة', closed: 'مقفل', assigned: 'مسند', vacant: 'بلا معلم' }[value] || value || 'نشط');
    function option(list, selected, placeholder, label = name) {
        return '<option value="">' + esc(placeholder || 'اختر') + '</option>' + list.map(x => '<option value="' + esc(x.id) + '" ' + (same(x.id, selected) ? 'selected' : '') + '>' + esc(label(x)) + '</option>').join('');
    }
    function snapshot() { return w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(D()):clone(D()); }
    function restore(value) { const db = D(); for (const key of Object.keys(db)) delete db[key]; Object.assign(db, value); }
    function notify(message) { if (typeof w.toast === 'function') w.toast(message); else w.alert(message); }
    function persist(label, before) {
        try {
            if (typeof w.saveDb !== 'function' || w.saveDb(label) === false) throw Error('تعذر حفظ الهيكل الأكاديمي على الجهاز.');
            w.SchoolOfficeSync?.saved?.();
            return true;
        } catch (error) { restore(before); throw error; }
    }
    function modal(title, html) {
        if (typeof w.showModal === 'function') return w.showModal(title, '<div class="as292-modal">' + html + '</div>');
        notify('تعذر فتح نموذج ' + title + '.');
    }
    function closeModal() { w.closeModal?.(); }
    function selectedYear() {
        const available = rows('years').filter(x => !x.deletedAt);
        if (!state.yearId || !available.some(x => same(x.id, state.yearId))) state.yearId = String(D().settings?.academicYearId || available.find(x => x.active)?.id || available[0]?.id || '');
        return state.yearId;
    }
    function inScope(row) {
        return (!state.yearId || same(row.yearId || row.academicYearId, state.yearId)) && (!state.branchId || same(row.branchId || '', state.branchId));
    }
    function editable() { return !C().closed(D(), selectedYear()); }
    function readonlyCell() { return '<span class="as292-readonly">للقراءة فقط</span>'; }
    function pageTable(headings, body, columns) {
        return '<div class="as292-table"><table><thead><tr>' + headings.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + (body || '<tr><td colspan="' + columns + '">لا توجد بيانات مطابقة.</td></tr>') + '</tbody></table></div>';
    }
    function filters() {
        return '<div class="as292-filters"><label>السنة الدراسية<select data-as292-filter="year">' + option(rows('years').filter(x => !x.deletedAt), state.yearId, 'اختر السنة') + '</select></label><label>الفرع<select data-as292-filter="branch"><option value="">كل الفروع</option>' + branches().map(x => '<option value="' + esc(x.id) + '" ' + (same(x.id, state.branchId) ? 'selected' : '') + '>' + esc(name(x)) + '</option>').join('') + '</select></label></div>';
    }
    function tabs() {
        const data = [['grades', 'المراحل والصفوف'], ['classes', 'الشعب والقاعات'], ['terms', 'الفصول الدراسية'], ['curriculum', 'المواد والمعلمون'], ['prepare489', 'تهيئة السنة الجديدة'], ['shared489', 'مخزون كتب الصف']];
        return '<nav class="as292-tabs" aria-label="أقسام الهيكل الأكاديمي">' + data.map(([key, label]) => '<button type="button" data-as292-tab="' + key + '" aria-selected="' + (state.tab === key) + '">' + label + '</button>').join('') + '</nav>';
    }
    function summary() {
        const grades = rows('gradeLevels292').filter(x => active(x) && inScope(x)), classes = rows('classes').filter(x => active(x) && inScope(x));
        const terms = rows('terms').filter(x => active(x) && (!state.yearId || same(x.yearId || x.academicYearId, state.yearId)));
        const students = classes.reduce((total, clazz) => total + C().enrollmentCount(D(), clazz.id, clazz.yearId), 0);
        return '<div class="as292-summary"><article><b>' + grades.length + '</b><span>صف</span></article><article><b>' + classes.length + '</b><span>شعبة</span></article><article><b>' + students + '</b><span>طالب مقيد</span></article><article><b>' + terms.length + '</b><span>فصل دراسي</span></article></div>';
    }
    function issues() {
        const list = C().diagnostics(D(), state.yearId, state.branchId);
        if (!list.length) return '<div class="as292-ok">✓ الهيكل الحالي متسق مع السعة والمواد والقاعة.</div>';
        return '<details class="as292-warnings"><summary>' + list.length + ' ملاحظة تحتاج معالجة</summary><ul>' + list.map(x => '<li>' + esc(x.message) + '</li>').join('') + '</ul></details>';
    }
    function gradesPanel() {
        const canEdit = editable();
        const stages = rows('academicStages292').filter(active).sort((a, b) => Number(a.order) - Number(b.order));
        const grades = rows('gradeLevels292').filter(x => !x.deletedAt && inScope(x)).sort((a, b) => Number(a.order) - Number(b.order));
        const stageCards = stages.map(x => '<article><b>' + esc(x.name) + '</b><span>الترتيب ' + esc(x.minGrade) + ' — ' + esc(x.maxGrade) + '</span><small>' + grades.filter(g => same(g.studyTypeId, x.id)).length + ' صف</small></article>').join('');
        const body = grades.map(x => {
            const count = rows('classes').filter(c => active(c) && same(c.gradeLevelId, x.id)).length;
            return '<tr><td>' + esc(x.order) + '</td><td><b>' + esc(x.name) + '</b><small>' + esc(x.officialGradeCode489||'غير مربوط بالدليل') + ' · ' + esc(stageName(x.studyTypeId)) + '</small></td><td>' + esc(yearName(x.yearId)) + '</td><td>' + esc(branchName(x.branchId)) + '</td><td>' + esc(x.passMark) + '% / ' + esc(x.maxFailedSubjects || 0) + ' مواد</td><td>' + esc(gradeName(x.nextGradeLevelId) || 'نهاية المرحلة') + '</td><td>' + count + '</td><td>' + (canEdit ? '<button data-as292-edit-grade="' + esc(x.id) + '">تعديل</button> <button data-as292-archive-grade="' + esc(x.id) + '">أرشفة</button> <button data-as292-delete-grade="' + esc(x.id) + '">حذف</button>' : readonlyCell()) + '</td></tr>';
        }).join('');
        return (canEdit ? '<div class="as292-actions"><button type="button" data-as292-open-stage>إدارة المراحل</button><button type="button" class="primary" data-as292-grade-range376>تجهيز صفوف المدرسة (مثلاً الأول إلى السادس)</button><button type="button" data-as292-add-grade>＋ إضافة صف</button></div>' : '') + '<div class="as292-stage-grid">' + stageCards + '</div>' + pageTable(['الترتيب', 'الصف / المرحلة', 'السنة', 'الفرع', 'قاعدة النجاح', 'الصف التالي', 'الشعب', 'الإجراء'], body, 8);
    }
    function classesPanel() {
        const canEdit = editable(),genderScope404=w.SchoolGenderClasses257?.readScope(D(),{yearId:state.yearId});
        const classes = rows('classes').filter(x => !x.deletedAt && inScope(x)).sort((a, b) => Number(a.gradeOrder) - Number(b.gradeOrder) || String(a.section).localeCompare(String(b.section), 'ar'));
        const body = classes.map(x => {
            const count = C().enrollmentCount(D(), x.id, x.yearId), room = rows('schoolRooms').find(r => same(r.id, x.roomId)),policy404=w.SchoolGenderClasses257?.effective(D(),x,{scope:genderScope404,yearId:x.yearId}),gender404=policy404?.gender||x.gender;
            return '<tr><td><b>' + esc(x.name) + '</b><small>' + esc(gradeName(x.gradeLevelId)) + ' — ' + esc(x.section) + '</small></td><td>' + esc(yearName(x.yearId)) + '</td><td>' + esc(branchName(x.branchId)) + '</td><td>' + esc(gender404 === 'girls' ? 'بنات' : gender404 === 'boys' ? 'بنين' : gender404 === 'conflict' ? 'راجع سياسة الصف / الفرع' : policy404&&policy404.layout!=='shared' ? 'مطلوب تحديد شعبة بنين أو بنات' : 'مختلط') + '</td><td><b class="' + (count > Number(x.capacity) ? 'as292-danger' : '') + '">' + count + '</b> / ' + esc(x.capacity) + '</td><td>' + esc(name(room) || x.room || '—') + '</td><td>' + esc(staffName(x.advisorStaffId || x.headStaffId)) + '<small>المشرف: ' + esc(staffName(x.supervisorStaffId)) + '</small></td><td><span class="as292-status ' + esc(x.status) + '">' + esc(statusLabel(x.status)) + '</span></td><td>' + (canEdit ? '<button data-as292-edit-class="' + esc(x.id) + '">تعديل</button> <button data-as292-class-curriculum="' + esc(x.id) + '">المواد</button> <button data-as292-archive-class="' + esc(x.id) + '">أرشفة</button> <button data-as292-delete-class="' + esc(x.id) + '">حذف</button>' : readonlyCell()) + '</td></tr>';
        }).join('');
        return '<div class="as292-actions">' + (canEdit ? '<button type="button" class="primary" data-as292-add-class>＋ إضافة شعبة</button>' : '') + '<button type="button" data-as292-open-building>القاعات والأدوار</button></div>' + pageTable(['الشعبة', 'السنة', 'الفرع', 'الجنس', 'الطلاب / السعة', 'القاعة', 'المربي / المشرف', 'الحالة', 'الإجراء'], body, 9);
    }
    function termsPanel() {
        const canEdit = editable();
        const terms = rows('terms').filter(x => !x.deletedAt && (!state.yearId || same(x.yearId || x.academicYearId, state.yearId))).sort((a, b) => Number(a.order) - Number(b.order));
        const body = terms.map(x => '<tr><td>' + esc(x.order) + '</td><td><b>' + esc(x.name) + '</b></td><td>' + esc(yearName(x.yearId)) + '</td><td>' + esc(x.start) + '</td><td>' + esc(x.end) + '</td><td><span class="as292-status ' + esc(x.status) + '">' + esc(statusLabel(x.status)) + '</span></td><td>' + (canEdit ? '<button data-as292-edit-term="' + esc(x.id) + '">تعديل</button>' : readonlyCell()) + '</td></tr>').join('');
        return (canEdit ? '<div class="as292-actions"><button type="button" class="primary" data-as292-settings-terms502>إعدادات الفصل الأول والثاني والدوام</button><button type="button" data-as292-add-term>＋ إضافة فصل دراسي</button></div>' : '') + pageTable(['الترتيب', 'الفصل', 'السنة', 'البداية', 'النهاية', 'الحالة', 'الإجراء'], body, 7);
    }
    function curriculumPanel() {
        const canEdit = editable();
        const classes = rows('classes').filter(x => active(x) && inScope(x));
        const classIds = new Set(classes.map(x => String(x.id)));
        const assignments = rows('classSubjects').filter(x => active(x) && classIds.has(String(x.classId))).sort((a, b) => className(a.classId).localeCompare(className(b.classId), 'ar') || subjectName(a.subjectId).localeCompare(subjectName(b.subjectId), 'ar'));
        const body = assignments.map(x => '<tr><td>' + esc(className(x.classId)) + '</td><td>' + esc(subjectName(x.subjectId)) + '</td><td>' + esc(staffName(x.staffId || x.teacherId)) + '</td><td>' + esc(x.weeklyPeriods) + '</td><td><span class="as292-status ' + esc(x.status) + '">' + esc(statusLabel(x.status)) + '</span></td><td>' + (canEdit ? '<button data-as292-edit-assignment="' + esc(x.id) + '">تعديل</button>' : readonlyCell()) + '</td></tr>').join('');
        const subjects = rows('subjects').filter(active).map(x => '<span class="as292-subject"><b>' + esc(x.name) + '</b><small>' + esc(x.code || '') + '</small>' + (canEdit ? '<button data-as292-edit-subject="' + esc(x.id) + '">تعديل</button>' : '') + '</span>').join('');
        return (canEdit ? '<div class="as292-actions"><button type="button" data-as292-add-subject>＋ مادة</button><button type="button" class="primary" data-as292-add-assignment>＋ توزيع مادة ومعلم</button></div>' : '') + '<div class="as292-subjects">' + (subjects || '<p>لا توجد مواد بعد.</p>') + '</div>' + pageTable(['الشعبة', 'المادة', 'المعلم', 'الحصص أسبوعيًا', 'الحالة', 'الإجراء'], body, 6);
    }
    
    let preview489=null,mutation489Busy=false;
    function structureSignature489(){return JSON.stringify([rangeSignature376(),D().subjects,D().classSubjects,D().classCurricula,D().staff,D().staffYears,D().schoolBooks,D().bookPurchases,D().bookDistributions,D().invoices,D().settings?.curriculumConfiguredScopes,U()]);}
    function officialSelect489(row){return '<label>الصف الرسمي<select name="officialGradeCode489" data-as489-official><option value="">تعريف سابق غير مربوط</option>'+C().OFFICIAL_GRADES489.map(g=>'<option value="'+esc(g.code)+'" '+(g.code===row.officialGradeCode489?'selected':'')+'>'+esc(g.name)+' — '+esc(g.code)+'</option>').join('')+'</select><small>رمز داخلي ثابت للصف، مستقل عن الجنس والشعبة.</small></label>';}
    function preparePanel489(){
        if(!editable())return '<p>اختر السنة الجديدة المفتوحة من أعلى الصفحة لتهيئة صفوفها.</p>';
        const sourceYears=rows('years').filter(y=>!y.deletedAt&&!same(y.id,state.yearId)),target=rows('years').find(y=>same(y.id,state.yearId)),source=sourceYears.filter(y=>String(y.start||'')<String(target?.start||'')).sort((a,b)=>String(b.start).localeCompare(String(a.start)))[0];
        const grades=rows('gradeLevels292').filter(g=>active(g)&&same(g.yearId,source?.id||state.yearId)&&(!state.branchId||same(g.branchId,state.branchId))),last=Math.max(1,...grades.map(g=>Number(g.order)||0));
        return '<h2>تهيئة صفوف السنة الجديدة</h2><p>اختر السنة المصدر ونطاق الصفوف ثم عاين الشعب والمواد والمعلمين. تُستخدم معرفات جديدة للسنة المستهدفة مع حفظ الصفوف الموجودة. يلي ذلك إقفال السنة السابقة ومعاينة الترحيل من شاشة السنوات.</p><form data-as292-form="prepare489"><input type="hidden" name="yearId" value="'+esc(state.yearId)+'"><div class="as292-form-grid"><label>نسخ من سنة<select name="sourceYearId">'+option(sourceYears,source?.id,'تجهيز جديد دون نسخ')+'</select></label><label>الفرع<select name="branchId" '+(branches().length?'required':'')+'>'+option(branches(),state.branchId,branches().length?'اختر الفرع':'كل المدرسة')+'</select></label><label>من الصف<input type="number" name="minGrade" min="1" max="12" value="1" required></label><label>إلى الصف<input type="number" name="maxGrade" min="1" max="12" value="'+esc(Math.min(12,last>1?last:6))+'" required></label><label>الشعب الجديدة عند عدم وجود مصدر<input name="sections" value="أ" maxlength="300" required><small>افصل أسماء الشعب بفاصلة: أ، ب، ج</small></label><label>سعة الشعبة الجديدة<input name="capacity" type="number" min="1" max="5000" value="'+esc(D().settings?.classCapacity||35)+'" required></label><label class="as292-check"><input name="copySubjects" type="checkbox" checked> نسخ المواد والحصص</label><label class="as292-check"><input name="copyTeachers" type="checkbox" checked> نسخ المعلمين الفعالين</label></div><p class="as292-form-error" role="alert"></p><div data-as489-preview role="status" aria-live="polite"></div><div class="as292-actions"><button type="button" data-as489-preview>معاينة التهيئة</button><button type="submit" class="primary" disabled>اعتماد تهيئة السنة</button><button type="button" data-as489-promotion>معاينة الترفيع والتسجيل</button><button type="button" data-as489-close-year>معاينة إقفال السنة والترحيل</button><button type="button" data-as489-retry>تأكيد حفظ العملية المعلقة</button></div></form>';
    }
    function sharedPanel489(){
        const E=w.SchoolErpCore;try{E.requireRight(D(),U(),'books','view');}catch(error){return '<p class="as292-warnings">عرض مخزون الكتب يحتاج صلاحية عرض الكتب.</p>';}
        const books=rows('schoolBooks').filter(b=>active(b)&&E?.gradeCode489(D(),b.classId)),classes=rows('classes').filter(c=>active(c)&&same(c.yearId||c.academicYearId,state.yearId)&&(!state.branchId||same(c.branchId,state.branchId)));
        const catalog=books.filter(b=>b.sharedStock489===true&&b.sharedClassIds489?.some(id=>classes.some(c=>same(c.id,id)))).map(b=>'<tr><td>'+esc(b.name)+'</td><td>'+esc(b.id)+'</td><td>'+esc(C().officialGrade489(b.sharedGradeCode489)?.name)+'</td><td>'+esc(subjectName(b.subjectId))+'</td><td>'+esc(b.sharedClassIds489.filter(id=>classes.some(c=>same(c.id,id))).length)+'</td></tr>').join('');
        return '<h2>كتاب واحد لشعب الصف</h2><p>اختر صنف المخزون والطبعة المعتمدة لربط شعب الصف في السنة والفرع المعروضين. يستهلك البنون والبنات من رصيد الصنف نفسه. يحتفظ كل صنف سابق بكمياته وفواتيره وحركاته؛ الربط يحدد الصنف المعروض للعمليات القادمة.</p>'+(!editable()?'<p>السنة مقفلة للقراءة فقط.</p>':'<form data-as292-form="shared489"><input type="hidden" name="yearId" value="'+esc(state.yearId)+'"><input type="hidden" name="branchId" value="'+esc(state.branchId)+'"><div class="as292-form-grid"><label>صنف الكتاب / الطبعة<select name="bookId" required>'+option(books,'','اختر الصنف الموجود في المخزون',b=>b.name+' — '+subjectName(b.subjectId)+' — '+(C().officialGrade489(E.gradeCode489(D(),b.classId))?.name||'')+' — '+b.id)+'</select></label></div><p class="as292-form-error" role="alert"></p><div data-as489-preview role="status" aria-live="polite"></div><div class="as292-actions"><button type="button" data-as489-preview>معاينة الشعب والرصيد</button><button type="submit" class="primary" disabled>اعتماد ربط الكتاب</button><button type="button" data-as489-retry>تأكيد حفظ العملية المعلقة</button></div></form>')+pageTable(['الكتاب / الطبعة','معرف الصنف','الصف الرسمي','المادة','الشعب المرتبطة'],catalog,5);
    }
    function read489(form){
        const data=formData(form);
        if(form.dataset.as292Form==='prepare489'){data.copySubjects=form.elements.copySubjects.checked;data.copyTeachers=form.elements.copyTeachers.checked;}
        else {const E=w.SchoolErpCore,book=rows('schoolBooks').find(b=>same(b.id,data.bookId));data.officialGradeCode489=E.gradeCode489(D(),book?.classId);data.classIds=rows('classes').filter(c=>active(c)&&same(c.yearId||c.academicYearId,data.yearId)&&(!data.branchId||same(c.branchId,data.branchId))&&E.gradeCode489(D(),c)===data.officialGradeCode489).map(c=>c.id);}
        return data;
    }
    function invalidate489(form){preview489=null;const submit=form?.querySelector('button[type="submit"]');if(submit)submit.disabled=true;const output=form?.querySelector('div[data-as489-preview]');if(output)output.textContent='أعد المعاينة بعد تغيير الاختيارات.';}
    function previewForm489(form){
        if(!form||mutation489Busy)return;invalidate489(form);
        try{
            if(typeof form.reportValidity==='function'&&!form.reportValidity())return;
            const data=read489(form),kind=form.dataset.as292Form,stats=kind==='prepare489'?C().previewStructure489(D(),U(),data):w.SchoolErpCore.linkSharedBook489(snapshot(),U(),data);
            preview489={database:D(),actor:U(),kind,data:JSON.stringify(data),signature:structureSignature489()};
            const output=form.querySelector('div[data-as489-preview]');
            if(kind==='prepare489')output.innerHTML='<p>'+stats.addedGrades+' صف جديد · '+stats.linkedGrades+' صف سيربط بالدليل · '+stats.addedClasses+' شعبة جديدة · '+stats.keptClasses+' شعبة موجودة · '+stats.addedSubjects+' توزيع مادة · '+stats.copiedTeachers+' إسناد معلم.</p>'+pageTable(['الصف','الرمز الداخلي','الجنس','الشعبة'],stats.classes.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.officialGradeCode489)+'</td><td>'+esc({boys:'بنين',girls:'بنات',mixed:'مختلط'}[c.gender]||c.gender)+'</td><td>'+esc(c.section)+'</td></tr>').join(''),4);
            else {const E=w.SchoolErpCore,book=rows('schoolBooks').find(b=>same(b.id,stats.bookId));output.innerHTML='<p><b>'+esc(book?.name)+'</b> — '+esc(C().officialGrade489(stats.officialGradeCode489)?.name)+' — '+stats.classIds.length+' شعبة ستستخدم الصنف '+esc(stats.bookId)+'.</p>'+pageTable(['المخزن','الكمية المتاحة'],rows('schoolWarehouses').filter(active).map(wh=>'<tr><td>'+esc(wh.name)+'</td><td>'+esc(E.stock(D(),book.id,wh.id))+'</td></tr>').join(''),2);}
            form.querySelector('.as292-form-error').textContent='';form.querySelector('button[type="submit"]').disabled=false;
        }catch(error){form.querySelector('.as292-form-error').textContent=error.message;}
    }
    async function submit489(form){
        if(mutation489Busy)return false;
        try{
            const data=read489(form),kind=form.dataset.as292Form,p=preview489;
            const reviewed=()=>p&&p.database===D()&&p.actor===U()&&p.kind===kind&&p.data===JSON.stringify(data)&&p.signature===structureSignature489();
            if(!reviewed())throw Error('تغيرت البيانات أو الاختيارات؛ أعد المعاينة قبل الحفظ.');
            const runner=w.SchoolYearClosing292?.runLocalMutation477;if(typeof runner!=='function')throw Error('خدمة تأكيد الحفظ غير متاحة؛ أعد فتح التطبيق.');
            mutation489Busy=true;form.querySelector('button[type="submit"]').disabled=true;
            const ok=await runner({action:'manageSettings',label:kind==='prepare489'?'تهيئة هيكل السنة الجديدة':'ربط مخزون الكتاب بشعب الصف',mutate:(db,user)=>{if(!reviewed())throw Error('تغيرت البيانات؛ أعد المعاينة.');return kind==='prepare489'?C().applyStructure489(db,user,data):w.SchoolErpCore.linkSharedBook489(db,user,data);},complete:()=>{preview489=null;show(kind);notify(kind==='prepare489'?'تم حفظ تهيئة السنة. راجع الشعب ثم عاين إقفال السنة السابقة.':'تم حفظ ربط الكتاب والمخزون المشترك.');}});
            if(!ok&&form.isConnected)form.querySelector('.as292-form-error').textContent='لم يكتمل التأكيد. راجع رسالة الحفظ، واستخدم تأكيد حفظ العملية المعلقة إذا لم يصل التأكيد المحلي.';
            return ok;
        }catch(error){form.querySelector('.as292-form-error').textContent=error.message;return false;}
        finally{mutation489Busy=false;}
    }
    function prepareYear489(yearId){state.yearId=String(yearId||D().settings?.academicYearId||'');preview489=null;return show('prepare489');}

    function show(tab) {
        if (!C().allowed(D(), U(), 'manageSettings')) { w.setContent?.('الهيكل الأكاديمي', '<section class="as292-page"><div class="as292-warnings">إدارة الصفوف والشعب متاحة لمدير المدرسة أو الدور المخول فقط.</div></section>'); return false; }
        if (tab) state.tab = tab;
        selectedYear();
        const panel = state.tab === 'prepare489' ? preparePanel489() : state.tab === 'shared489' ? sharedPanel489() : state.tab === 'classes' ? classesPanel() : state.tab === 'terms' ? termsPanel() : state.tab === 'curriculum' ? curriculumPanel() : gradesPanel();
        const locked = C().closed(D(), state.yearId);
        const html = '<section class="as292-page"><header class="as292-hero"><div><small>إعدادات المدرسة</small><h1>المراحل والصفوف والشعب والفصول</h1><p>تعريف واحد مرتبط بالسنة والفرع، ويستخدمه التسجيل والترفيع والمواد والمعلمون والمزامنة.</p></div><div class="as292-lock ' + (locked ? 'locked' : '') + '">' + (locked ? '🔒 السنة للقراءة فقط' : '✓ السنة قابلة للإعداد') + '</div></header>' + filters() + summary() + issues() + tabs() + '<section class="as292-panel">' + panel + '</section></section>';
        w.closeDrawer?.(); w.setContent?.('الهيكل الأكاديمي', html); return true;
    }

    function rangeSignature376(){return JSON.stringify([D().settings?.academicYearId,D().settings?.closedYearIds,D().years,D().classes,D().gradeLevels292,D().academicStages292,D().v12?.branches250,D().v12?.yearClosings,(D().students||[]).map(s=>[s.id,s.classId,s.classroomId,s.active]),D().enrollments]);}
    function openGradeRange376(){const offered=rows('gradeLevels292').filter(g=>active(g)&&same(g.yearId,selectedYear())&&same(g.branchId||'',state.branchId)&&Number(g.order)>0),range=offered.length?{minGrade:Math.min(...offered.map(g=>Number(g.order))),maxGrade:Math.max(...offered.map(g=>Number(g.order)))}:null;rangePreview376=null;modal('تجهيز صفوف المدرسة','<form data-as292-form="range376"><input type="hidden" name="yearId" value="'+esc(selectedYear())+'"><div class="as292-form-grid"><label>نطاق المدرسة<select id="asRangePreset376"><option value="6">الأول إلى السادس — ابتدائي</option><option value="9">الأول إلى التاسع — أساسي</option><option value="12">الأول إلى الثالث الثانوي</option><option value="custom">نطاق أختاره</option></select></label><label>الفرع<select name="branchId" '+(branches().length?'required':'')+'>'+option(branches(),state.branchId,branches().length?'اختر الفرع':'كل المدرسة')+'</select></label><label>من الصف<input name="minGrade" type="number" min="1" max="12" required value="'+esc(range?.minGrade||1)+'"></label><label>إلى الصف<input name="maxGrade" type="number" min="1" max="12" required value="'+esc(range?.maxGrade||6)+'"></label><label>رمز الشعبة الجديدة<input name="section" maxlength="30" value="أ" required></label><label>سعة الشعبة الجديدة<input name="capacity" type="number" min="1" max="5000" value="'+esc(Number(D().settings?.classCapacity)||35)+'" required></label></div><p>تُحفظ الصفوف والشعب الموجودة داخل النطاق. يُضاف الناقص، وتؤرشف الصفوف والشعب الفارغة خارجه. الفصل الذي فيه طلاب يمنع تضييق النطاق. تبقى البيانات التاريخية ومعرفاتها محفوظة.</p><p class="as292-form-error" role="alert"></p><p id="asRangePreview376" role="status"></p><div class="as292-actions"><button type="button" data-as292-close>إلغاء</button><button type="button" data-as292-preview-range376>معاينة الصفوف</button><button type="submit" class="primary" id="asRangeConfirm376" disabled>تأكيد تجهيز الصفوف</button></div></form>');const f=d.querySelector('[data-as292-form="range376"]'),preset=d.getElementById('asRangePreset376');preset.value=range?(range.minGrade===1&&[6,9,12].includes(range.maxGrade)?String(range.maxGrade):'custom'):'6';const reset=()=>{rangePreview376=null;d.getElementById('asRangeConfirm376').disabled=true;d.getElementById('asRangePreview376').textContent='أعد المعاينة بعد تغيير النطاق.';};f.addEventListener('input',reset);f.addEventListener('change',reset);preset.onchange=()=>{if(preset.value!=='custom'){f.elements.minGrade.value=1;f.elements.maxGrade.value=preset.value;}reset();};}
    function previewGradeRange376(){const f=d.querySelector('[data-as292-form="range376"]');if(!f)return;rangePreview376=null;d.getElementById('asRangeConfirm376').disabled=true;try{const data=formData(f),stats=C().previewGradeRange376(D(),U(),data);rangePreview376={db:D(),userId:U().id,data:JSON.stringify(data),signature:rangeSignature376()};d.getElementById('asRangePreview376').textContent=stats.addedGrades+' صف جديد · '+stats.keptGrades+' صف محفوظ · '+stats.addedClasses+' شعبة جديدة · '+stats.archivedClasses+' شعبة فارغة ستؤرشف · '+stats.archivedGrades+' صف سيؤرشف.';f.querySelector('.as292-form-error').textContent='';d.getElementById('asRangeConfirm376').disabled=false;}catch(error){f.querySelector('.as292-form-error').textContent=error.message;}}

    function openGrade(idValue) {
        const row = rows('gradeLevels292').find(x => same(x.id, idValue)) || { id: '', yearId: selectedYear(), branchId: state.branchId, studyTypeId: '', order: 1, passMark: D().settings?.passMark ?? 50, maxFailedSubjects: 0, passRule: 'allSubjects', status: 'active' };
        const sameScope = rows('gradeLevels292').filter(x => active(x) && !same(x.id, row.id) && same(x.yearId, row.yearId) && same(x.branchId || '', row.branchId || '')).sort((a, b) => Number(a.order) - Number(b.order));
        modal(row.id ? 'تعديل الصف' : 'إضافة صف', '<form data-as292-form="grade"><input type="hidden" name="id" value="' + esc(row.id) + '"><div class="as292-form-grid"><label>السنة<select name="yearId" required>' + option(rows('years').filter(x => !x.deletedAt), row.yearId, 'اختر السنة') + '</select></label><label>الفرع<select name="branchId" ' + (branches().length ? 'required' : '') + '>' + option(branches(), row.branchId, branches().length ? 'اختر الفرع' : 'كل المدرسة') + '</select></label><label>المرحلة<select name="studyTypeId" required>' + option(rows('academicStages292').filter(active), row.studyTypeId, 'اختر المرحلة') + '</select></label>' + officialSelect489(row) + '<label>اسم الصف<input name="name" required maxlength="120" value="' + esc(row.name || '') + '" placeholder="مثال: الصف الأول"></label><label>ترتيب الصف<input name="order" type="number" min="0" max="30" required value="' + esc(row.order) + '"></label><label>درجة النجاح %<input name="passMark" type="number" min="0" max="100" step="0.01" required value="' + esc(row.passMark) + '"></label><label>أقصى مواد رسوب مسموحة<input name="maxFailedSubjects" type="number" min="0" max="99" required value="' + esc(row.maxFailedSubjects || 0) + '"></label><label>قاعدة النجاح<select name="passRule"><option value="allSubjects" ' + (row.passRule !== 'average' ? 'selected' : '') + '>النجاح في كل مادة</option><option value="average" ' + (row.passRule === 'average' ? 'selected' : '') + '>المعدل العام مع حد المواد</option></select></label><label>الصف السابق<select name="previousGradeLevelId">' + option(sameScope.filter(x => Number(x.order) < Number(row.order)), row.previousGradeLevelId, 'لا يوجد') + '</select></label><label>الصف التالي<select name="nextGradeLevelId">' + option(sameScope.filter(x => Number(x.order) > Number(row.order)), row.nextGradeLevelId, 'نهاية المرحلة') + '</select></label><label>الحالة<select name="status"><option value="active" ' + (row.status !== 'stopped' && row.status !== 'archived' ? 'selected' : '') + '>نشط</option><option value="stopped" ' + (row.status === 'stopped' ? 'selected' : '') + '>موقوف</option><option value="archived" ' + (row.status === 'archived' ? 'selected' : '') + '>مؤرشف</option></select></label></div>' + formActions() + '</form>');
    }
    function openClass(idValue) {
        const row = rows('classes').find(x => same(x.id, idValue)) || { id: '', gradeLevelId: '', section: '', capacity: Number(D().settings?.classCapacity)||35, gender: 'mixed', status: 'active' };
        const grades = rows('gradeLevels292').filter(x => active(x) && (!state.yearId || same(x.yearId, state.yearId)) && (!state.branchId || same(x.branchId || '', state.branchId))).sort((a, b) => Number(a.order) - Number(b.order));
        const rooms = rows('schoolRooms').filter(active), staff = rows('staff').filter(active);
        modal(row.id ? 'تعديل الشعبة' : 'إضافة شعبة', '<form data-as292-form="class"><input type="hidden" name="id" value="' + esc(row.id) + '"><div class="as292-form-grid"><label>الصف<select name="gradeLevelId" required>' + option(grades, row.gradeLevelId, 'اختر الصف', x => x.name + ' — ' + branchName(x.branchId)) + '</select></label><label>رمز / اسم الشعبة<input name="section" required maxlength="30" value="' + esc(row.section || '') + '"></label><label>الاسم الظاهر<input name="name" maxlength="140" value="' + esc(row.name || '') + '" placeholder="يُنشأ من الصف والشعبة تلقائيًا"></label><label>الجنس<select name="gender"><option value="mixed" ' + (row.gender === 'mixed' || !row.gender ? 'selected' : '') + '>مختلط</option><option value="boys" ' + (row.gender === 'boys' ? 'selected' : '') + '>بنين</option><option value="girls" ' + (row.gender === 'girls' ? 'selected' : '') + '>بنات</option></select></label><label>الحد الأعلى للطلاب<input name="capacity" type="number" min="1" max="5000" required value="' + esc(row.capacity || 35) + '"></label><label>القاعة<select name="roomId">' + option(rooms, row.roomId, 'بدون قاعة', x => x.name + (x.capacity ? ' — سعة ' + x.capacity : '')) + '</select></label><label>مربي الصف<select name="advisorStaffId">' + option(staff, row.advisorStaffId || row.headStaffId, 'غير معين') + '</select></label><label>مشرف الصف<select name="supervisorStaffId">' + option(staff, row.supervisorStaffId, 'غير معين') + '</select></label><label>الحالة<select name="status"><option value="active" ' + (row.status !== 'stopped' && row.status !== 'archived' ? 'selected' : '') + '>نشطة</option><option value="stopped" ' + (row.status === 'stopped' ? 'selected' : '') + '>موقوفة</option><option value="archived" ' + (row.status === 'archived' ? 'selected' : '') + '>مؤرشفة</option></select></label></div>' + formActions() + '</form>');
        bindClassGender404(row,grades);
    }
    function bindClassGender404(row,grades){
        const form=d.querySelector('[data-as292-form="class"]'),G=w.SchoolGenderClasses257;if(!form||!G)return;const gradePicker=form.elements.gradeLevelId,picker=form.elements.gender;
        const refresh=readOnly452(()=>{const grade=grades.find(g=>same(g.id,gradePicker.value));if(!grade)return;const p=G.effective(D(),{gradeLevelId:grade.id,gradeOrder:grade.order,branchId:grade.branchId||'',yearId:grade.yearId,studyTypeId:grade.studyTypeId,gender:'mixed'},{yearId:grade.yearId}),prior=picker.value;
            let choices=p.gender==='boys'?['boys']:p.gender==='girls'?['girls']:p.layout==='shared'?['mixed','boys','girls']:['boys','girls'];if(row.id&&same(grade.id,row.gradeLevelId)&&!choices.includes(row.gender||'mixed'))choices.push(row.gender||'mixed');
            picker.innerHTML=choices.map(value=>'<option value="'+value+'">'+({boys:'بنين',girls:'بنات',mixed:'مختلط'})[value]+'</option>').join('');picker.value=choices.includes(prior)?prior:choices[0];});gradePicker.addEventListener('change',refresh);refresh();
    }
    function openTerm(idValue) {
        const row = rows('terms').find(x => same(x.id, idValue)) || { id: '', yearId: selectedYear(), name: '', order: rows('terms').filter(x => same(x.yearId, selectedYear())).length + 1, start: '', end: '', status: 'future' };
        modal(row.id ? 'تعديل الفصل الدراسي' : 'إضافة فصل دراسي', '<form data-as292-form="term"><input type="hidden" name="id" value="' + esc(row.id) + '"><div class="as292-form-grid"><label>السنة<select name="yearId" required>' + option(rows('years').filter(x => !x.deletedAt), row.yearId, 'اختر السنة') + '</select></label><label>اسم الفصل<input name="name" required value="' + esc(row.name || '') + '" placeholder="الفصل الأول"></label><label>الترتيب<input name="order" type="number" min="1" max="4" required value="' + esc(row.order) + '"></label><label>البداية<input name="start" type="date" required value="' + esc(row.start || '') + '"></label><label>النهاية<input name="end" type="date" required value="' + esc(row.end || '') + '"></label><label>الحالة<select name="status"><option value="future">مستقبلي</option><option value="open">مفتوح</option><option value="review">مراجعة</option><option value="closed">مقفل</option><option value="archived">مؤرشف</option></select></label></div>' + formActions() + '</form>'); const form = d.querySelector('[data-as292-form="term"]'); if (form) form.status.value = row.status || 'future';
    }
    function openSubject(idValue) {
        const row = rows('subjects').find(x => same(x.id, idValue)) || { id: '', name: '', code: '', maxGrade: 100, active: true };
        modal(row.id ? 'تعديل المادة' : 'إضافة مادة', '<form data-as292-form="subject"><input type="hidden" name="id" value="' + esc(row.id) + '"><div class="as292-form-grid"><label>اسم المادة<input name="name" required maxlength="120" value="' + esc(row.name || '') + '"></label><label>الرمز<input name="code" required maxlength="30" value="' + esc(row.code || '') + '"></label><label>الدرجة القصوى<input name="maxGrade" type="number" min="1" max="1000" value="' + esc(row.maxGrade || 100) + '"></label><label class="as292-check"><input name="active" type="checkbox" ' + (row.active !== false ? 'checked' : '') + '> مادة فعالة</label></div>' + formActions() + '</form>');
    }
    function openAssignment(idValue, classId) {
        const row = rows('classSubjects').find(x => same(x.id, idValue)) || { id: '', classId: classId || '', subjectId: '', staffId: '', weeklyPeriods: 2 };
        const classes = rows('classes').filter(x => active(x) && inScope(x)), subjects = rows('subjects').filter(active), staff = rows('staff').filter(active);
        modal(row.id ? 'تعديل توزيع المادة' : 'توزيع مادة ومعلم', '<form data-as292-form="assignment"><input type="hidden" name="id" value="' + esc(row.id) + '"><div class="as292-form-grid"><label>الشعبة<select name="classId" required>' + option(classes, row.classId, 'اختر الشعبة') + '</select></label><label>المادة<select name="subjectId" required>' + option(subjects, row.subjectId, 'اختر المادة') + '</select></label><label>المعلم<select name="staffId">' + option(staff, row.staffId || row.teacherId, 'شاغر بلا معلم') + '</select></label><label>الحصص أسبوعيًا<input name="weeklyPeriods" type="number" min="1" max="30" required value="' + esc(row.weeklyPeriods || 2) + '"></label></div>' + formActions() + '</form>');
    }
    function formActions() { return '<p class="as292-form-error" role="alert"></p><div class="as292-actions"><button type="button" data-as292-close>إلغاء</button><button type="submit" class="primary">حفظ</button></div>'; }
    function formData(form) {
        const result = Object.fromEntries(new FormData(form));
        if (form.matches('[data-as292-form="subject"]')) result.active = form.elements.active.checked;
        return result;
    }
    function submit(event) {
        const form = event.target.closest('[data-as292-form]'); if (!form) return;
        event.preventDefault();if(['prepare489','shared489'].includes(form.dataset.as292Form))return submit489(form); const before = snapshot(), data = formData(form), kind = form.dataset.as292Form;
        try {
            if(kind==='range376'&&(!rangePreview376||rangePreview376.db!==D()||!same(rangePreview376.userId,U().id)||rangePreview376.data!==JSON.stringify(data)||rangePreview376.signature!==rangeSignature376()))throw Error('تغيرت البيانات أو نطاق الصفوف؛ أعد المعاينة قبل الحفظ.');
            const method = { range376:'applyGradeRange376', grade: 'saveGrade', class: 'saveClass', term: 'saveTerm', subject: 'saveSubject', assignment: 'saveAssignment' }[kind];
            const row = C()[method](D(), U(), data);
            persist('حفظ ' + ({ range376:'صفوف المدرسة', grade: 'صف', class: 'شعبة', term: 'فصل دراسي', subject: 'مادة', assignment: 'توزيع مادة ومعلم' }[kind]), before);
            closeModal(); rangePreview376=null;show(kind === 'range376'||kind === 'grade' ? 'grades' : kind === 'class' ? 'classes' : kind === 'term' ? 'terms' : 'curriculum'); notify('تم الحفظ ومنع التكرار بنجاح.'); return row;
        } catch (error) { restore(before); const box = form.querySelector('.as292-form-error'); if (box) box.textContent = error.message; else notify(error.message); }
    }
    function click(event) {
        const button = event.target.closest('[data-as489-promotion],[data-as489-preview],[data-as489-close-year],[data-as489-retry],[data-as292-grade-range376],[data-as292-preview-range376],[data-as292-tab],[data-as292-add-grade],[data-as292-edit-grade],[data-as292-archive-grade],[data-as292-delete-grade],[data-as292-add-class],[data-as292-edit-class],[data-as292-archive-class],[data-as292-delete-class],[data-as292-settings-terms502],[data-as292-add-term],[data-as292-edit-term],[data-as292-add-subject],[data-as292-edit-subject],[data-as292-add-assignment],[data-as292-edit-assignment],[data-as292-class-curriculum],[data-as292-open-stage],[data-as292-open-building],[data-as292-close]');
        if (!button) return; event.preventDefault();
        if (button.dataset.as292Tab) return show(button.dataset.as292Tab);
        if (button.hasAttribute('data-as292-close')) return closeModal();
        if (button.hasAttribute('data-as489-preview'))return previewForm489(button.closest('form'));
        if (button.hasAttribute('data-as489-close-year'))return w.SchoolYearClosing292?.open?.();
        if(button.hasAttribute('data-as489-promotion'))return w.SchoolYearRegistration292?.openPromotion489?.(state.yearId);
        if (button.hasAttribute('data-as489-retry'))return w.SchoolYearClosing292?.retryLocal477?.();
        if (!editable() && !button.hasAttribute('data-as292-open-building')) return notify('السنة الدراسية مقفلة؛ الهيكل الأكاديمي فيها للقراءة فقط.');
        if (button.hasAttribute('data-as292-open-stage')) return w.go?.('studyTypes250');
        if (button.hasAttribute('data-as292-open-building')) return w.SchoolStructureV55?.show?.();
        if(button.hasAttribute('data-as292-grade-range376'))return openGradeRange376();
        if(button.hasAttribute('data-as292-preview-range376'))return previewGradeRange376();
        if (button.hasAttribute('data-as292-add-grade')) return openGrade('');
        if (button.dataset.as292EditGrade) return openGrade(button.dataset.as292EditGrade);
        if (button.hasAttribute('data-as292-add-class')) return openClass('');
        if (button.dataset.as292EditClass) return openClass(button.dataset.as292EditClass);
        if (button.hasAttribute('data-as292-settings-terms502')) return w.SchoolSettings.show('calendar');
        if (button.hasAttribute('data-as292-add-term')) return openTerm('');
        if (button.dataset.as292EditTerm) return openTerm(button.dataset.as292EditTerm);
        if (button.hasAttribute('data-as292-add-subject')) return openSubject('');
        if (button.dataset.as292EditSubject) return openSubject(button.dataset.as292EditSubject);
        if (button.hasAttribute('data-as292-add-assignment')) return openAssignment('', '');
        if (button.dataset.as292EditAssignment) return openAssignment(button.dataset.as292EditAssignment, '');
        if (button.dataset.as292ClassCurriculum) { state.tab = 'curriculum'; show(); return openAssignment('', button.dataset.as292ClassCurriculum); }
        const before = snapshot();
        try {
            if (button.dataset.as292DeleteGrade || button.dataset.as292DeleteClass) {
                const reason = w.prompt?.('سبب الحذف؟ سيختفي التعريف من القوائم مع بقاء السجل والتاريخ للتقارير. لا يمكن حذف صف به شعب فعالة أو شعبة بها طلاب مقيدون.', '') || '';
                if (!reason.trim()) return;
                C().deleteDefinition306(D(), U(), button.dataset.as292DeleteGrade ? 'gradeLevels292' : 'classes', button.dataset.as292DeleteGrade || button.dataset.as292DeleteClass, reason);
            }
            else if (button.dataset.as292ArchiveClass) C().archiveClass(D(), U(), button.dataset.as292ArchiveClass);
            else if (button.dataset.as292ArchiveGrade) C().archiveGrade(D(), U(), button.dataset.as292ArchiveGrade);
            else return;
            persist('أرشفة من الهيكل الأكاديمي', before); show(); notify('تمت الأرشفة مع الحفاظ على السجلات التاريخية.');
        } catch (error) { restore(before); notify(error.message); }
    }
    function change(event) {
        const official=event.target.closest('[data-as489-official]');
        if(official){const form=official.closest('form'),grade=C().officialGrade489(official.value);if(grade){form.elements.order.value=grade.order;form.elements.studyTypeId.value=grade.stageId;if(!form.elements.id.value)form.elements.name.value=grade.name;}return;}
        const form=event.target.closest('[data-as292-form="prepare489"],[data-as292-form="shared489"]');if(form){invalidate489(form);return;}
        const filter = event.target.closest('[data-as292-filter]'); if (!filter) return;
        if (filter.dataset.as292Filter === 'year') state.yearId = filter.value;
        else state.branchId = filter.value;
        show();
    }
    show = readOnly452(show);
    openGradeRange376 = readOnly452(openGradeRange376);
    openGrade = readOnly452(openGrade);
    openClass = readOnly452(openClass);
    openTerm = readOnly452(openTerm);
    openSubject = readOnly452(openSubject);
    openAssignment = readOnly452(openAssignment);
    function sortAcademicSelects709(root = d) {
        if (!C()?.sortClasses709 || !root?.querySelectorAll) return;
        const candidates = [...(root.matches?.('select') ? [root] : []), ...root.querySelectorAll('select')];
        const classes = new Map(rows('classes').map(x => [String(x.id), x])), grades = new Map(rows('gradeLevels292').map(x => [String(x.id), x]));
        for (const select of candidates) {
            const field = [select.id, select.name, ...Object.values(select.dataset || {})].join(' ');
            if (!/class|grade|صف|فصل|شعب/i.test(field)) continue;
            const lookup = /grade/i.test(field) && !/class/i.test(field) ? grades : classes;
            const chosen = new Set([...select.selectedOptions]);
            for (const container of [select, ...select.querySelectorAll('optgroup')]) {
                const children = [...container.children], options = children.filter(x => x.tagName === 'OPTION' && x.value && lookup.has(String(x.value)));
                if (options.length < 2) continue;
                const ordered = options.slice().sort((a, b) => C().compareAcademic709(D(), lookup.get(String(a.value)), lookup.get(String(b.value))));
                if (ordered.every((option, index) => option === options[index])) continue;
                const set = new Set(options); let offset = 0;
                container.append(...children.map(child => set.has(child) ? ordered[offset++] : child));
            }
            for (const option of select.options) option.selected = chosen.has(option);
        }
    }
    function installAcademicSelectOrder709() {
        d.addEventListener('focusin', event => { const select = event.target.closest?.('select'); if (select) sortAcademicSelects709(select); }, true);
        if (typeof MutationObserver !== 'function' || !d.body) return;
        let queued = false;
        const refresh = () => { queued = false; sortAcademicSelects709(d); };
        new MutationObserver(records => {
            if (queued || !records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches?.('select,option,optgroup') || node.querySelector?.('select'))))) return;
            queued = true; (w.requestAnimationFrame || (callback => setTimeout(callback, 0)))(refresh);
        }).observe(d.body, { childList: true, subtree: true });
        sortAcademicSelects709(d);
    }
    function install() {
        if (!w.db || !C()) return;
        if (w.SchoolClassStudyTypes250) {
            w.SchoolClassStudyTypes250.show = show;
            w.SchoolClassStudyTypes250.open = openClass;
            w.SchoolClassStudyTypes250.remove = id => w.SchoolStructureV55?.deleteClass?.(id);
        }
        w.showClassesV2 = show; w.openClassV2 = openClass;
    }
    installAcademicSelectOrder709();
    d.addEventListener('submit', submit, true);
    d.addEventListener('click', click, true);
    d.addEventListener('change', change, true);
    d.addEventListener('input',event=>{const form=event.target.closest?.('[data-as292-form="prepare489"],[data-as292-form="shared489"]');if(form)invalidate489(form);},true);
    w.SchoolAcademicStructure292 = { sortAcademicSelects709, prepareYear489, show, openGrade, openClass, openTerm, openSubject, openAssignment, install, state };
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => setTimeout(install, 0), { once: true }); else setTimeout(install, 0);
    setTimeout(install, 800);
})(window, document);
